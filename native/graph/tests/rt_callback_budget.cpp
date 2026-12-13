#include "xg_engine.h"
#include "xg_script.h"
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

namespace
{
void check (bool cond, const char* msg)
{
    if (! cond)
    {
        std::fprintf (stderr, "FAIL: %s\n", msg);
        std::exit (1);
    }
}

void renderQuanta (xg::Engine& eng, int quanta)
{
    float ch0[xg::kQuantum] {};
    float ch1[xg::kQuantum] {};
    float* out[2] = { ch0, ch1 };
    for (int q = 0; q < quanta; ++q)
        eng.renderQuantum (out, 2);
}

void testPcmPoolSteadyStateAndRecovery()
{
    xg::Engine eng (48000.0, 2);
    std::string err;
    check (eng.post (R"([
        ["create", 10, "oscillator", {"type":"sine","frequency":440}],
        ["create", 11, "streamout", {}],
        ["prop", 11, "active", true],
        ["connect", 10, 11, 0, 0],
        ["start", 10, 0, null, null]
    ])", &err), "setup streamout graph");

    // 1. Steady-state roundtrip: 40 chunks (40 * 8 = 320 quanta), recycling every 4 quanta.
    int receivedPcm = 0;
    int overflowMsgs = 0;
    bool sawNonZero = false;
    for (int step = 0; step < 80; ++step)
    {
        renderQuanta (eng, 4);
        auto evs = eng.takeEvents();
        for (auto& e : evs)
        {
            if (e.kind == xg::OutEvent::Kind::Pcm)
            {
                check (e.data.size() == (size_t) xg::StreamOutNode::kChunk * 2, "pcm chunk has expected interleaved stereo size");
                for (float v : e.data)
                {
                    check (std::isfinite (v), "pcm sample is finite");
                    if (std::fabs (v) > 1e-4f) sawNonZero = true;
                }
                eng.recyclePcm (std::move (e.data));
                ++receivedPcm;
            }
            else if (e.kind == xg::OutEvent::Kind::Message && e.text.find ("pcmoverflow") != std::string::npos)
            {
                ++overflowMsgs;
            }
        }
        eng.collect();
    }
    const int quantaPerChunk = xg::StreamOutNode::kChunk / xg::kQuantum;
    check (receivedPcm == (80 * 4) / quantaPerChunk, "all steady-state PCM chunks delivered");
    check (sawNonZero, "PCM chunks contain active audio signal");
    check (eng.droppedPcmChunks() == 0, "zero PCM chunks dropped in steady state");
    check (overflowMsgs == 0, "zero pcmoverflow messages in steady state");

    // 2. Consumer stall: add a short BufferSource so we also verify Ended is never dropped under PCM backpressure.
    auto shortBuf = std::make_shared<xg::BufferData>();
    shortBuf->sampleRate = 48000.0;
    shortBuf->length = 256;
    shortBuf->channels.assign (1, std::vector<float> (256, 0.25f));
    eng.uploadBuffer (100, shortBuf);
    check (eng.post (R"([
        ["create", 12, "buffersource", {}],
        ["prop", 12, "buffer", 100],
        ["connect", 12, 0, 0, 0],
        ["start", 12, 0, null, null]
    ])", &err), "start short buffer source during stall");

    // Stall consumer for 600 quanta (= 75 PCM chunks > 24 pending cap & 31 pool slots).
    renderQuanta (eng, 600);
    const uint64_t dropsAfterStall = eng.droppedPcmChunks();
    check (dropsAfterStall > 0, "stalled consumer drops excess PCM chunks explicitly");

    auto stalledEvs = eng.takeEvents();
    int stalledPcm = 0;
    int stalledOverflow = 0;
    bool sawEnded = false;
    for (auto& e : stalledEvs)
    {
        if (e.kind == xg::OutEvent::Kind::Pcm)
        {
            ++stalledPcm;
            eng.recyclePcm (std::move (e.data));
        }
        else if (e.kind == xg::OutEvent::Kind::Message && e.text.find ("pcmoverflow") != std::string::npos)
        {
            ++stalledOverflow;
        }
        else if (e.kind == xg::OutEvent::Kind::Ended && e.node == 12)
        {
            sawEnded = true;
        }
    }
    check (stalledPcm <= 24, "pending PCM queue stays bounded at <= 24 chunks");
    check (stalledOverflow >= 1, "stalled consumer emits explicit pcmoverflow error message");
    check (sawEnded, "protocol-critical Ended event is preserved during PCM backpressure");
    eng.collect();

    // 3. Recovery: steady-state streaming resumes cleanly with zero additional drops.
    int recoveredPcm = 0;
    for (int step = 0; step < 32; ++step)
    {
        renderQuanta (eng, 4);
        auto evs = eng.takeEvents();
        for (auto& e : evs)
        {
            if (e.kind == xg::OutEvent::Kind::Pcm)
            {
                eng.recyclePcm (std::move (e.data));
                ++recoveredPcm;
            }
        }
        eng.collect();
    }
    check (recoveredPcm == (32 * 4) / quantaPerChunk, "streaming recovers cleanly after recycling chunks");
    check (eng.droppedPcmChunks() == dropsAfterStall, "no further PCM drops after consumer resumes");
}

void testFixedBlobSlotsAndSustainedChurn()
{
    xg::Engine eng (48000.0, 2);

    // 1. Fixed 64-slot audioBlobSlots: upload 200 orphan blobs, verify bounded slots & eviction via retirement ring.
    const int kTotalBlobs = 200;
    std::vector<uint8_t> payload (4096, 0x5A);
    for (int id = 1; id <= kTotalBlobs; ++id)
    {
        payload[0] = static_cast<uint8_t> (id & 0xFF);
        eng.uploadBlob (id, payload.data(), payload.size());
        if ((id & 7) == 0)
        {
            check (eng.post ("[]"), "flush staged blobs");
            renderQuanta (eng, 1);
            eng.collect();
        }
    }
    check (eng.post ("[]"), "flush final staged blobs");
    renderQuanta (eng, 2);
    eng.collect();

    const uint64_t expectedEvictions = static_cast<uint64_t> (kTotalBlobs - (int) xg::Context::kMaxAudioBlobs);
    check (eng.context().blobEvictions == expectedEvictions, "fixed 64-slot table evicts oldest orphan blobs cleanly");

    // Oldest evicted blobs should be gone; newest 64 should still be present and intact.
    for (int id = 1; id <= kTotalBlobs - (int) xg::Context::kMaxAudioBlobs; ++id)
    {
        auto b = eng.context().takeBlob (id);
        check (b.data() == nullptr && b.size() == 0, "evicted orphan blob is no longer resident");
    }
    for (int id = kTotalBlobs - (int) xg::Context::kMaxAudioBlobs + 1; id <= kTotalBlobs; ++id)
    {
        auto b = eng.context().takeBlob (id);
        check (b.data() != nullptr && b.size() == payload.size(), "retained recent blob is intact");
        check (b.data()[0] == static_cast<uint8_t> (id & 0xFF), "retained blob payload matches");
    }
    eng.collect();

    // 2. Sustained 500-cycle create/buffer/wave/start/stop/release churn with zero leftover nodes.
    std::string err;
    for (int i = 0; i < 500; ++i)
    {
        const int baseId = 1000 + i * 4;
        auto buf = std::make_shared<xg::BufferData>();
        buf->sampleRate = 48000.0;
        buf->length = 128;
        buf->channels.assign (1, std::vector<float> (128, 0.1f));
        eng.uploadBuffer (baseId + 3, buf);

        std::string batch = "["
            "[\"wave\"," + std::to_string (baseId + 2) + ",[0,0],[0,1],false],"
            "[\"create\"," + std::to_string (baseId) + ",\"oscillator\",{}],"
            "[\"prop\"," + std::to_string (baseId) + ",\"periodicWave\"," + std::to_string (baseId + 2) + "],"
            "[\"create\"," + std::to_string (baseId + 1) + ",\"buffersource\",{}],"
            "[\"prop\"," + std::to_string (baseId + 1) + ",\"buffer\"," + std::to_string (baseId + 3) + "],"
            "[\"connect\"," + std::to_string (baseId) + ",0,0,0],"
            "[\"connect\"," + std::to_string (baseId + 1) + ",0,0,0],"
            "[\"start\"," + std::to_string (baseId) + ",0,null,null],"
            "[\"stop\"," + std::to_string (baseId) + ",0.001],"
            "[\"start\"," + std::to_string (baseId + 1) + ",0,null,null],"
            "[\"release\"," + std::to_string (baseId) + "],"
            "[\"release\"," + std::to_string (baseId + 1) + "],"
            "[\"release\"," + std::to_string (baseId + 2) + "],"
            "[\"release\"," + std::to_string (baseId + 3) + "]"
            "]";
        check (eng.post (batch, &err), "churn cycle post succeeds");
        if ((i & 7) == 7)
        {
            renderQuanta (eng, 2);
            (void) eng.takeEvents();
            eng.collect();
        }
    }
    // Drain remaining short nodes & GC cycles.
    for (int i = 0; i < 64; ++i)
    {
        renderQuanta (eng, 2);
        (void) eng.takeEvents();
        eng.collect();
    }
    for (int i = 0; i < 500; ++i)
    {
        const int baseId = 1000 + i * 4;
        check (eng.context().node (baseId) == nullptr, "churned oscillator node collected");
        check (eng.context().node (baseId + 1) == nullptr, "churned buffersource node collected");
    }
    check (eng.context().node (0) != nullptr, "destination node remains intact");
}

void testBinaryFloat32Curves()
{
    xg::Engine eng (48000.0, 2);
    // Pack a buffer with 16 padding floats before a 300-float ramp [0.25 .. 0.75] and 8 trailing floats
    std::vector<float> packed (16 + 300 + 8, -99.0f);
    for (size_t i = 0; i < 300; ++i)
        packed[16 + i] = 0.25f + 0.5f * ((float) i / 299.0f);

    // 1. setValueCurve via $f32blob with non-zero byteOffset (64 bytes = 16 floats) and exact length 300
    eng.uploadBlob (701, packed.data(), packed.size() * sizeof (float));
    std::string err;
    check (eng.post (R"([
        ["create", 20, "constant", {"offset":0}],
        ["connect", 20, 0, 0, 0],
        ["start", 20, 0, null, null],
        ["param", 20, "offset", "setValueCurve", {"$f32blob":701,"byteOffset":64,"length":300}, 0, 0.01]
    ])", &err), "post binary setValueCurve succeeds");

    // Verify the curve blob was consumed & released on the message thread (never pushed to audioBlobSlots)
    float ch0[xg::kQuantum] {};
    float ch1[xg::kQuantum] {};
    float* out[2] = { ch0, ch1 };
    eng.renderQuantum (out, 2);
    check (eng.context().takeBlob (701).data() == nullptr, "setValueCurve blob released immediately on message thread");
    check (std::fabs (ch0[0] - 0.25f) < 1e-3f, "setValueCurve starts at sliced offset value 0.25");
    check (ch0[xg::kQuantum - 1] > ch0[0] && ch0[xg::kQuantum - 1] < 0.75f, "setValueCurve ramps monotonically");

    // Render past curve duration (0.01s = 480 frames = 4 quanta) and verify final value 0.75
    for (int q = 0; q < 5; ++q) eng.renderQuantum (out, 2);
    check (std::fabs (ch0[xg::kQuantum - 1] - 0.75f) < 1e-3f, "setValueCurve reaches exact end value 0.75");

    // 2. WaveShaper curve via $f32blob (constant +0.6 transfer curve) with non-zero byteOffset
    std::vector<float> shaperPacked (4 + 256, 0.0f);
    for (size_t i = 0; i < 256; ++i) shaperPacked[4 + i] = 0.6f;
    eng.uploadBlob (702, shaperPacked.data(), shaperPacked.size() * sizeof (float));
    check (eng.post (R"([
        ["create", 21, "waveshaper", {}],
        ["prop", 21, "curve", {"$f32blob":702,"byteOffset":16,"length":256}],
        ["disconnect", 20, 0, 0, 0],
        ["connect", 20, 21, 0, 0],
        ["connect", 21, 0, 0, 0]
    ])", &err), "post binary waveshaper curve succeeds");
    eng.renderQuantum (out, 2);
    check (eng.context().takeBlob (702).data() == nullptr, "waveshaper curve blob released immediately on message thread");
    check (std::fabs (ch0[0] - 0.6f) < 1e-3f, "waveshaper applies binary Float32 curve accurately");

    // 3. Invalid/unaligned byteOffset is safely rejected as empty curve without crash
    eng.uploadBlob (703, shaperPacked.data(), shaperPacked.size() * sizeof (float));
    check (eng.post (R"([
        ["prop", 21, "curve", {"$f32blob":703,"byteOffset":3,"length":10}]
    ])", &err), "unaligned offset handled safely");
    eng.renderQuantum (out, 2);
    eng.collect();
}
}

int main()
{
    testPcmPoolSteadyStateAndRecovery();
    testFixedBlobSlotsAndSustainedChurn();
    testBinaryFloat32Curves();
    std::printf ("rt_callback_budget: PASS\n");
    return 0;
}
