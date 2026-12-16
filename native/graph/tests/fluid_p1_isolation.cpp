// FLUID-04 / FLUID-05 / FLUID-06 native engine isolation tests:
//  1. Causal backlog bypass for independent live musical batches (FLUID-04a)
//  2. Live quantum command budget pacing for massive structural bursts (FLUID-04b)
//  3. Pure resource maintenance batches never poison timeShift/maxLateMs (FLUID-04c)
//  4. Off-message-thread ConvolverNode::prepare with generation cancellation & clean shutdown (FLUID-05)
//  5. Off-audio-thread pre-construction of native C++ worklets with audio-thread onStart() (FLUID-06)
#include "xg_engine.h"
#include "xg_native_worklets.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <string>
#include <thread>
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

void renderOne (xg::Engine& eng, float* ch0, float* ch1 = nullptr)
{
    float scratch[xg::kQuantum] {};
    float* out[2] = { ch0, ch1 ? ch1 : scratch };
    eng.renderQuantum (out, ch1 ? 2 : 1);
}

void testCausalBacklogBypass()
{
    xg::Engine eng (48000.0, 1);
    float out[xg::kQuantum] {};

    // Create already-live constant source node 10 at offset 0.
    check (eng.post (R"([["create",10,"constant",{"offset":0}],["connect",10,0,0,0],["start",10,0]])"),
           "setup live node 10");
    renderOne (eng, out);
    eng.collect();
    check (std::fabs (out[0]) < 1e-6f, "node 10 starts silent");

    // Fill the structural portion of toAudio (kRing - 1 - kLiveHeadroom = 1983) plus 20 structural
    // batches that spill into backlog touching nodes 5000..5019, leaving 64 headroom slots reserved.
    for (int i = 0; i < 1983; ++i)
    {
        const int id = 1000 + i;
        check (eng.post ("[[\"create\"," + std::to_string (id) + ",\"gain\",{}]]"), "fill structural ring");
    }
    for (int i = 0; i < 20; ++i)
    {
        const int id = 5000 + i;
        check (eng.post ("[[\"create\"," + std::to_string (id) + ",\"constant\",{\"offset\":0.1}]]"), "push backlog batch");
    }
    check (eng.bypassedBacklogBatches() == 0, "no bypass yet");

    // 1. Live musical batch on ALREADY-LIVE node 10 (untouched by backlog) MUST bypass backlog into reserved headroom!
    check (eng.post (R"([["param",10,"offset","setValueAtTime",0.75,0]])"), "post independent live musical batch");
    check (eng.bypassedBacklogBatches() == 1, "independent live musical batch bypassed structural backlog");

    // 2. Musical batch targeting node 5005 (currently waiting in backlog) MUST NOT bypass (causality preserved)!
    check (eng.post (R"([["param",5005,"offset","setValueAtTime",0.9,0]])"), "post dependent musical batch on backlogged node");
    check (eng.bypassedBacklogBatches() == 1, "dependent musical batch stayed strictly ordered behind backlog");

    // Render all batches cleanly and verify both node 10 and backlogged node 5005 applied accurately.
    eng.setLiveMode (true);
    renderOne (eng, out);
    check (eng.quantumDeferredBatches() >= 1, "liveMode paces huge ring burst across quanta");
    for (int q = 0; q < 20; ++q) { renderOne (eng, out); eng.collect(); }
    check (std::fabs (out[0] - 0.75f) < 1e-4f, "live node 10 outputs 0.75 after bypass");
    check (eng.context().node (5005) != nullptr, "backlogged node 5005 created cleanly");
    check (eng.context().node (5019) != nullptr, "all 20 structural backlog nodes applied losslessly");
}

void testLiveQuantumBudgetingAndTimeShiftIsolation()
{
    xg::Engine eng (48000.0, 1);
    eng.setLiveMode (true);
    float out[xg::kQuantum] {};

    // 1. Pure resource maintenance arriving late must NOT inflate timeShift or maxLateMs.
    for (int q = 0; q < 20; ++q) renderOne (eng, out); // ~53 ms elapsed
    check (eng.post (R"([["stamp",128],["release",9999]])"), "post late pure release batch");
    renderOne (eng, out);
    check (eng.timeShiftMs() == 0.0, "pure release batch does not raise timeShift");
    check (eng.peekMaxLateMs() == 0.0, "pure release batch does not raise maxLateMs");

    // 2. Massive structural burst (40 batches * 16 creates = 640 commands > 256 live budget)
    // must be paced across multiple quanta rather than stalling a single callback.
    const uint64_t deferredBefore = eng.quantumDeferredBatches();
    for (int b = 0; b < 40; ++b)
    {
        std::string js = "[";
        for (int k = 0; k < 16; ++k)
        {
            if (k > 0) js += ",";
            js += "[\"create\"," + std::to_string (2000 + b * 16 + k) + ",\"gain\",{}]";
        }
        js += "]";
        check (eng.post (js), "post structural burst batch");
    }
    renderOne (eng, out);
    check (eng.quantumDeferredBatches() > deferredBefore, "structural burst paced across quanta in live mode");
    check (eng.context().node (2000) != nullptr, "first structural batch applied immediately");
    check (eng.context().node (2000 + 39 * 16 + 15) == nullptr, "final structural batch deferred to later quantum");

    for (int q = 0; q < 10; ++q) { renderOne (eng, out); eng.collect(); }
    check (eng.context().node (2000 + 39 * 16 + 15) != nullptr, "all deferred structural batches complete losslessly");
}

void testAsyncConvolverPrepareAndCancellation()
{
    float out[xg::kQuantum] {};
    {
        xg::Engine eng (48000.0, 1);
        eng.setAsyncConvolverPrepare (true);

        // Two large IRs (> kAsyncConvolverMinFrames = 2048):
        // IR 101: impulse 1.0 at sample 0 -> normalized scale gives strong output.
        // IR 102: impulse 1.0 delayed by 64 samples (sample 0..63 = 0, sample 64 = 1.0) -> distinct signature!
        auto ir1 = std::make_shared<xg::BufferData>();
        ir1->sampleRate = 48000.0;
        ir1->length = 16384;
        ir1->channels.assign (1, std::vector<float> (16384, 0.0f));
        ir1->channels[0][0] = 1.0f;

        auto ir2 = std::make_shared<xg::BufferData>();
        ir2->sampleRate = 48000.0;
        ir2->length = 16384;
        ir2->channels.assign (1, std::vector<float> (16384, 0.0f));
        ir2->channels[0][64] = 1.0f;

        // Small IR 103 (<= 2048 frames -> synchronous fast path): negative impulse -1.0 at sample 0
        auto ir3 = std::make_shared<xg::BufferData>();
        ir3->sampleRate = 48000.0;
        ir3->length = 64;
        ir3->channels.assign (1, std::vector<float> (64, 0.0f));
        ir3->channels[0][0] = -1.0f;

        eng.uploadBuffer (101, ir1);
        eng.uploadBuffer (102, ir2);
        eng.uploadBuffer (103, ir3);

        // Constant 1.0 -> Convolver (disableNormalization=true for exact impulse amplitude) -> Destination
        check (eng.post (R"([
            ["create", 1, "constant", {"offset": 1.0}],
            ["create", 2, "convolver", {"disableNormalization": true}],
            ["connect", 1, 2, 0, 0],
            ["connect", 2, 0, 0, 0],
            ["start", 1, 0]
        ])"), "setup convolver graph");

        // Rapidly assign IR 101 then immediately supersede with IR 102
        check (eng.post (R"([["prop", 2, "buffer", 101]])"), "assign large IR 101");
        check (eng.post (R"([["prop", 2, "buffer", 102]])"), "supersede with large IR 102");
        check (eng.asyncConvolverJobs() == 2, "both large IRs scheduled on background worker");

        // Poll collect() + render until IR 102 swaps in (outputs ~1.0 at end of quantum)
        bool gotIr2 = false;
        for (int attempt = 0; attempt < 500; ++attempt)
        {
            eng.collect();
            renderOne (eng, out);
            if (std::fabs (out[xg::kQuantum - 1] - 1.0f) < 1e-3f)
            {
                gotIr2 = true;
                break;
            }
            std::this_thread::sleep_for (std::chrono::milliseconds (2));
        }
        check (gotIr2, "async convolver kernel prepared off message thread and swapped cleanly");
        check (eng.asyncConvolverCancelled() >= 1, "superseded IR 101 job was cancelled/discarded");

        // Switch from large IR 101 -> immediate small sync IR 103: sync IR3 (-1.0) must win even if worker finishes IR101 later.
        check (eng.post (R"([["prop", 2, "buffer", 101]])"), "schedule large IR 101");
        check (eng.post (R"([["prop", 2, "buffer", 103]])"), "immediately override with sync small IR 103");
        for (int i = 0; i < 40; ++i)
        {
            eng.collect();
            renderOne (eng, out);
            std::this_thread::sleep_for (std::chrono::milliseconds (2));
        }
        check (std::fabs (out[xg::kQuantum - 1] - (-1.0f)) < 1e-3f, "synchronous small IR supersedes earlier in-flight async IR");

        // Schedule another large IR and immediately destroy Engine to verify clean worker shutdown with zero hang/UAF.
        check (eng.post (R"([["prop", 2, "buffer", 101]])"), "schedule large IR right before destructor");
    }
    // Reaching here proves ~Engine() cleanly stopped and joined the convolver worker thread.
}

void testOffAudioThreadNativeWorkletPrebuild()
{
    xg::Engine eng (48000.0, 2);
    float l[xg::kQuantum] {}, r[xg::kQuantum] {};

    const char* createBatch = R"([
        ["create", 30, "worklet", {"spec": "{\"name\":\"xensonar-myzel-g\",\"numberOfInputs\":0,\"numberOfOutputs\":1,\"outputChannelCount\":[2],\"params\":[],\"parameterData\":{},\"processorOptions\":\"{}\"}"}],
        ["create", 31, "worklet", {"spec": "{\"name\":\"xen-psylab-v1\",\"numberOfInputs\":0,\"numberOfOutputs\":1,\"outputChannelCount\":[2],\"params\":[],\"parameterData\":{},\"processorOptions\":\"{}\"}"}],
        ["connect", 30, 0, 0, 0],
        ["connect", 31, 0, 0, 0]
    ])";
    check (eng.post (createBatch), "create native myzel-g and psylab worklets");

    // Both native worklets MUST be pre-constructed on the message thread BEFORE any audio quantum runs!
    check (eng.prebuiltNativeWorklets() == 2, "native worklets prebuilt off the audio thread in Engine::post");

    // Crucially, NativeMyzelGProcessor must NOT emit myzel-ready on the message thread during construction!
    check (eng.takeEvents().empty(), "no audio-thread events emitted during message-thread worklet prebuild");

    // First audio quantum transitions Pending -> Running and emits myzel-ready safely on the audio thread via onStart().
    renderOne (eng, l, r);
    auto evs = eng.takeEvents();
    bool sawMyzelReady = false;
    for (const auto& e : evs)
        if (e.node == 30 && e.text.find ("myzel-ready") != std::string::npos)
            sawMyzelReady = true;
    check (sawMyzelReady, "myzel-ready emitted on audio thread via onStart() on first quantum");

    // Clean teardown
    check (eng.post (R"([["disconnect",30,-1,-1,-1],["disconnect",31,-1,-1,-1],["release",30],["release",31]])"), "release worklets");
    renderOne (eng, l, r);
    eng.collect();
}

void testBoundedCoalescingAndWorkerBusy()
{
    xg::Engine eng (48000.0, 2);
    eng.setLiveMode (true);
    eng.setAsyncConvolverPrepare (true);
    float l[xg::kQuantum] {}, r[xg::kQuantum] {};

    // Create a live gain node (id 10) fed by a constant source (id 9) with value 1.0.
    check (eng.post (R"([
        ["create", 9, "constant", {"offset": 1.0}],
        ["create", 10, "gain", {"gain": 0.1}],
        ["connect", 9, 10, 0, 0],
        ["connect", 10, 0, 0, 0],
        ["start", 9, 0]
    ])"), "setup live gain graph");
    renderOne (eng, l, r);
    eng.collect();

    // Queue: (1) continuous gain=0.8 in Quantum 1, (2) a massive 300-command structural burst that
    // exceeds kLiveQuantumCmdBudget (256), and (3) a later continuous gain=0.25 deferred to Quantum 2+.
    check (eng.post (R"([["param", 10, "gain", "set", 0.8]])"), "q1 gain 0.8");
    std::string burst = "[";
    for (int i = 0; i < 300; ++i)
    {
        if (i > 0) burst += ",";
        burst += "[\"create\"," + std::to_string (200 + i) + ",\"gain\",{\"gain\":0.5}]";
    }
    burst += "]";
    check (eng.post (burst), "structural burst > 256 cmds");
    // Queue another structural batch so the budget cap splits before the final param batch.
    check (eng.post (R"([["create", 600, "gain", {"gain": 0.5}]])"), "deferred structural batch");
    check (eng.post (R"([["param", 10, "gain", "set", 0.25]])"), "q2 gain 0.25");

    // Quantum 1 MUST apply gain=0.8 (must NOT be prematurely skipped by the deferred gain=0.25!).
    renderOne (eng, l, r);
    check (std::fabs (l[xg::kQuantum - 1] - 0.8f) < 0.02f, "quantum 1 applies 0.8 without premature skip from deferred quantum 2");
    check (eng.quantumDeferredBatches() >= 1, "structural burst paced across quanta");

    // Subsequent quanta drain the remaining batches and reach gain=0.25 cleanly.
    for (int q = 0; q < 4; ++q)
    {
        renderOne (eng, l, r);
        eng.collect();
    }
    check (std::fabs (l[xg::kQuantum - 1] - 0.25f) < 0.02f, "deferred quantum applies final 0.25 gain cleanly");

    // Verify isAsyncWorkerBusy() transitions false cleanly after beginAsyncShutdown().
    check (! eng.isAsyncWorkerBusy(), "worker idle before large IR");
    auto ir = std::make_shared<xg::BufferData>();
    ir->sampleRate = 48000.0;
    ir->length = 8192;
    ir->channels.assign (2, std::vector<float> (8192, 0.0f));
    ir->channels[0][0] = 0.5f;
    ir->channels[1][0] = 0.5f;
    eng.uploadBuffer (77, std::move (ir));
    check (eng.post (R"([["create", 70, "convolver", {"disableNormalization": true}],["prop", 70, "buffer", 77]])"), "schedule async IR");
    eng.beginAsyncShutdown();
    for (int tries = 0; tries < 200 && eng.isAsyncWorkerBusy(); ++tries)
        std::this_thread::sleep_for (std::chrono::milliseconds (5));
    check (! eng.isAsyncWorkerBusy(), "isAsyncWorkerBusy clears to false after beginAsyncShutdown so live reap never blocks");
}
} // namespace

int main()
{
    testCausalBacklogBypass();
    testLiveQuantumBudgetingAndTimeShiftIsolation();
    testAsyncConvolverPrepareAndCancellation();
    testOffAudioThreadNativeWorkletPrebuild();
    testBoundedCoalescingAndWorkerBusy();
    std::puts ("fluid_p1_isolation: PASS");
    return 0;
}
