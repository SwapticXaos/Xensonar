// Native C++20 AudioWorklet capture processors (zero JSC / zero GC overhead on the real-time audio thread):
//  - "xensonar-master-pcm-v2" : Master PCM recorder (8192-frame interleaved stereo Float32 + clock gap/timeline tracking)
//  - "xensonar-stems-pcm-v1"  : Multi-stem synchronized recorder (N stereo inputs, 8192-frame chunks + per-stem peaks)
//  - "xen-mt-capture"         : Multitrack / Line-In stereo capture (4096-frame planar stereo Float32)
//
// All three speak the exact tagged-JSON wire protocol expected by native_audio_shim.js and the JS recorder
// controllers (03_pcm_master_recorder.js, 036-xen-stem-recorder.js, 033-xen-multitrack-shared.js), and run
// identically on Linux, macOS, and Windows (even when XG_HAVE_JSC == 0).
#include "xg_native_worklets.h"
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <limits>
#include <string>
#include <vector>

namespace xg
{
namespace
{
std::string encodeB64 (const uint8_t* data, size_t len)
{
    static constexpr char kEnc[65] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string out;
    out.resize (((len + 2) / 3) * 4);
    size_t i = 0, o = 0;
    for (; i + 2 < len; i += 3)
    {
        const uint32_t v = ((uint32_t) data[i] << 16) | ((uint32_t) data[i + 1] << 8) | (uint32_t) data[i + 2];
        out[o++] = kEnc[(v >> 18) & 63];
        out[o++] = kEnc[(v >> 12) & 63];
        out[o++] = kEnc[(v >> 6) & 63];
        out[o++] = kEnc[v & 63];
    }
    if (i < len)
    {
        const bool two = i + 1 < len;
        const uint32_t v = ((uint32_t) data[i] << 16) | (two ? ((uint32_t) data[i + 1] << 8) : 0u);
        out[o++] = kEnc[(v >> 18) & 63];
        out[o++] = kEnc[(v >> 12) & 63];
        out[o++] = two ? kEnc[(v >> 6) & 63] : '=';
        out[o++] = '=';
    }
    return out;
}

double extractTaggedNum (const JVal* v, double fallback)
{
    if (! v) return fallback;
    if (v->isNum() || v->isBool()) return v->n;
    if (v->isObj() && v->strFieldEq ("\x01t", "number"))
    {
        const std::string s = v->strField ("v");
        if (s == "Infinity") return std::numeric_limits<double>::infinity();
        if (s == "-Infinity") return -std::numeric_limits<double>::infinity();
        if (s == "NaN") return std::numeric_limits<double>::quiet_NaN();
    }
    return fallback;
}

std::string fmtOptInt64 (bool has, int64_t v)
{
    return has ? std::to_string (v) : std::string ("null");
}

std::string fmtOptDouble (bool has, double v)
{
    return has ? workletFmtNum (v) : std::string ("null");
}

// ------------------------------------------------------------------ xensonar-master-pcm-v2

class NativeMasterPcmCaptureProcessor final : public NativeWorkletProcessor
{
public:
    static constexpr int kFramesPerChunk = 8192;

    NativeMasterPcmCaptureProcessor (Context& c, int nid, const std::string&)
        : ctx (c), nodeId (nid), block ((size_t) kFramesPerChunk * 2, 0.0f)
    {
        gaps.reserve (16);
        timelineEvents.reserve (64);
    }

    void portMessage (const std::string& json, uint64_t frame) override
    {
        JVal msg;
        if (parseWorkletJsonVal (json, msg) && msg.isObj())
            portMessageParsed (msg, frame);
    }

    void portMessageParsed (const JVal& msg, uint64_t) override
    {
        const std::string kind = msg.strField ("kind");
        if (kind == "recycle") return; // C++ owns a fixed preallocated buffer; never exhausts a JS pool
        if (kind == "start")
        {
            if (! hasFirstFrame)
            {
                const double sf = extractTaggedNum (msg.field ("startFrame"), 0.0);
                startFrame = std::isfinite (sf) ? std::max (0.0, std::round (sf)) : 0.0;
                running = true;
            }
            return;
        }
        if (kind == "stopAt")
        {
            if (running)
                endFrame = extractTaggedNum (msg.field ("frame"), std::numeric_limits<double>::infinity());
            return;
        }
        if (kind != "stop" || ! running) return;
        running = false;
        emitChunk();
        emitDone();
    }

    int process (WorkletIO& io, uint64_t frame) override
    {
        if (! running) return 1;
        const Bus* in = (! io.inputs.empty()) ? io.inputs[0] : nullptr;
        const float* left = (in && ! in->silent && in->channels > 0) ? in->ch (0) : nullptr;
        const float* right = (in && ! in->silent && in->channels > 1) ? in->ch (1) : left;
        const int64_t frames = kQuantum;

        const int64_t cf = (int64_t) frame;
        const int64_t now = ! hasClockFrame ? cf : std::max (cf, clockFrame + clockLength);
        hasClockFrame = true;
        clockFrame = now;
        clockLength = frames;

        const int64_t sf = (int64_t) startFrame;
        if (now + frames <= sf) return 1;
        const int64_t beginFrame = std::max (now, sf);
        if (! hasFirstFrame)
        {
            hasFirstFrame = true;
            firstFrame = beginFrame;
        }
        if (hasExpectedFrame && expectedFrame != (double) beginFrame)
        {
            ++frameGaps;
            const double minGap = std::min (expectedFrame, (double) beginFrame);
            if (! hasFirstGapFrame)
            {
                hasFirstGapFrame = true;
                firstGapFrame = minGap;
            }
            const double delta = (double) beginFrame - expectedFrame;
            if (gaps.size() < 16)
                gaps.push_back ({ expectedFrame, (double) beginFrame, delta });
            if (delta > 0.0) missingFrames += delta;
            else overlapFrames -= delta;
            if (timelineEvents.size() < 4096)
                timelineEvents.push_back ({ capturedFrames, delta, (double) beginFrame });
            else
                timelineOverflow = true;
        }
        hasExpectedFrame = true;
        expectedFrame = std::min ((double) (now + frames), endFrame);

        const int startIdx = (int) (beginFrame - now);
        for (int i = startIdx; i < (int) frames; ++i)
        {
            if ((double) (now + i) >= endFrame)
            {
                running = false;
                emitChunk();
                emitDone();
                return 1;
            }
            const float l = (left && std::isfinite (left[i])) ? left[i] : 0.0f;
            const float r = (right && std::isfinite (right[i])) ? right[i] : 0.0f;
            const size_t at = (size_t) position * 2;
            block[at] = l;
            block[at + 1] = r;
            ++capturedFrames;
            if (++position == kFramesPerChunk) emitChunk();
        }
        return 1;
    }

private:
    struct GapRecord { double expected, actual, delta; };
    struct TimelineEvent { int64_t sampleIndex; double delta, actualFrame; };

    void appendGapsJson (std::string& s) const
    {
        s += '[';
        for (size_t i = 0; i < gaps.size(); ++i)
        {
            if (i) s += ',';
            s += "{\"expected\":";
            s += workletFmtNum (gaps[i].expected);
            s += ",\"actual\":";
            s += workletFmtNum (gaps[i].actual);
            s += ",\"delta\":";
            s += workletFmtNum (gaps[i].delta);
            s += '}';
        }
        s += ']';
    }

    void emitChunk()
    {
        if (position <= 0) return;
        if (position < kFramesPerChunk)
            std::fill (block.begin() + static_cast<std::ptrdiff_t> (position) * 2, block.end(), 0.0f);

        std::string payload;
        payload.reserve ((size_t) kFramesPerChunk * 11 + 512);
        payload += "{\"kind\":\"chunk\",\"frames\":";
        payload += std::to_string (position);
        payload += ",\"firstFrame\":";
        payload += fmtOptInt64 (hasFirstFrame, firstFrame);
        payload += ",\"lastFrame\":";
        payload += fmtOptDouble (hasExpectedFrame, expectedFrame);
        payload += ",\"frameGaps\":";
        payload += std::to_string (frameGaps);
        payload += ",\"firstGapFrame\":";
        payload += fmtOptDouble (hasFirstGapFrame, firstGapFrame);
        payload += ",\"gaps\":";
        appendGapsJson (payload);
        payload += ",\"missingFrames\":";
        payload += workletFmtNum (missingFrames);
        payload += ",\"overlapFrames\":";
        payload += workletFmtNum (overlapFrames);
        payload += ",\"data\":{\"\\u0001t\":\"ArrayBuffer\",\"b\":\"";
        payload += encodeB64 (reinterpret_cast<const uint8_t*> (block.data()), block.size() * sizeof (float));
        payload += "\"}}";
        emitWorkletMsg (ctx, nodeId, payload);
        position = 0;
    }

    void emitDone()
    {
        std::string payload;
        payload.reserve (512 + timelineEvents.size() * 64);
        payload += "{\"kind\":\"done\",\"firstFrame\":";
        payload += fmtOptInt64 (hasFirstFrame, firstFrame);
        payload += ",\"lastFrame\":";
        payload += fmtOptDouble (hasExpectedFrame, expectedFrame);
        payload += ",\"frameGaps\":";
        payload += std::to_string (frameGaps);
        payload += ",\"firstGapFrame\":";
        payload += fmtOptDouble (hasFirstGapFrame, firstGapFrame);
        payload += ",\"gaps\":";
        appendGapsJson (payload);
        payload += ",\"missingFrames\":";
        payload += workletFmtNum (missingFrames);
        payload += ",\"overlapFrames\":";
        payload += workletFmtNum (overlapFrames);
        payload += ",\"timelineEvents\":[";
        for (size_t i = 0; i < timelineEvents.size(); ++i)
        {
            if (i) payload += ',';
            payload += "{\"sampleIndex\":";
            payload += std::to_string (timelineEvents[i].sampleIndex);
            payload += ",\"delta\":";
            payload += workletFmtNum (timelineEvents[i].delta);
            payload += ",\"actualFrame\":";
            payload += workletFmtNum (timelineEvents[i].actualFrame);
            payload += '}';
        }
        payload += "],\"timelineOverflow\":";
        payload += timelineOverflow ? "true}" : "false}";
        emitWorkletMsg (ctx, nodeId, payload);
    }

    Context& ctx;
    int nodeId = 0;
    std::vector<float> block;
    int position = 0;
    double startFrame = 0.0;
    double endFrame = std::numeric_limits<double>::infinity();
    bool running = false;
    bool hasClockFrame = false;
    int64_t clockFrame = 0;
    int64_t clockLength = 0;
    bool hasFirstFrame = false;
    int64_t firstFrame = 0;
    bool hasExpectedFrame = false;
    double expectedFrame = 0.0;
    int64_t frameGaps = 0;
    double missingFrames = 0.0;
    double overlapFrames = 0.0;
    bool hasFirstGapFrame = false;
    double firstGapFrame = 0.0;
    std::vector<GapRecord> gaps;
    std::vector<TimelineEvent> timelineEvents;
    bool timelineOverflow = false;
    int64_t capturedFrames = 0;
};

// ------------------------------------------------------------------ xensonar-stems-pcm-v1

class NativeStemsCaptureProcessor final : public NativeWorkletProcessor
{
public:
    static constexpr int kFramesPerChunk = 8192;

    NativeStemsCaptureProcessor (Context& c, int nid, const std::string& optionsJson)
        : ctx (c), nodeId (nid)
    {
        int stems = 1;
        double mf = std::numeric_limits<double>::infinity();
        JVal opts;
        if (parseWorkletJsonVal (optionsJson, opts) && opts.isObj())
        {
            if (const JVal* po = opts.field ("processorOptions"); po && po->isObj())
            {
                const double s = po->numField ("stems", 1.0);
                if (std::isfinite (s)) stems = std::max (1, std::min (64, (int) s));
                const double m = extractTaggedNum (po->field ("maxFrames"), 0.0);
                if (m > 0.0) mf = m;
            }
        }
        numStems = stems;
        maxFrames = mf;
        blocks.assign ((size_t) numStems, std::vector<float> ((size_t) kFramesPerChunk * 2, 0.0f));
        peaks.assign ((size_t) numStems, 0.0f);
    }

    void portMessage (const std::string& json, uint64_t frame) override
    {
        JVal msg;
        if (parseWorkletJsonVal (json, msg) && msg.isObj())
            portMessageParsed (msg, frame);
    }

    void portMessageParsed (const JVal& msg, uint64_t) override
    {
        const std::string kind = msg.strField ("kind");
        if (kind == "recycle") return;
        if (kind == "start")
        {
            if (first < 0 && ! running)
            {
                const double sf = extractTaggedNum (msg.field ("startFrame"), 0.0);
                startFrame = std::isfinite (sf) ? std::max (0.0, std::floor (sf)) : 0.0;
                running = true;
            }
            return;
        }
        if (kind == "stopAt")
        {
            if (running)
                endFrame = extractTaggedNum (msg.field ("frame"), std::numeric_limits<double>::infinity());
            return;
        }
        if (kind == "stop")
        {
            if (running) finish ("stop");
            return;
        }
        if (kind == "dispose")
        {
            running = false;
            dead = true;
        }
    }

    int process (WorkletIO& io, uint64_t frame) override
    {
        if (dead) return 0;
        if (! running) return 1;
        const int64_t cf = (int64_t) frame;
        const int64_t frames = kQuantum;
        const int64_t sf = (int64_t) startFrame;
        if (cf + frames <= sf) return 1;
        const int64_t begin = cf > sf ? cf : sf;
        const int i0 = (int) (begin - cf);
        if (first < 0) first = begin;
        if (expected >= 0 && expected != begin)
        {
            ++gaps;
            if (begin > expected) missing += (begin - expected);
        }

        for (int i = i0; i < (int) frames; ++i)
        {
            if ((double) (cf + i) >= endFrame || (double) captured >= maxFrames)
            {
                finish ((double) captured >= maxFrames ? "limit" : "stopAt");
                return 1;
            }
            const size_t at = (size_t) pos * 2;
            for (int s = 0; s < numStems; ++s)
            {
                const Bus* inp = ((size_t) s < io.inputs.size()) ? io.inputs[(size_t) s] : nullptr;
                const float* L = (inp && ! inp->silent && inp->channels > 0) ? inp->ch (0) : nullptr;
                const float* R = (inp && ! inp->silent && inp->channels > 1) ? inp->ch (1) : L;
                float l = L ? L[i] : 0.0f;
                float r = R ? R[i] : 0.0f;
                if (std::isnan (l)) l = 0.0f;
                if (std::isnan (r)) r = 0.0f;
                auto& blk = blocks[(size_t) s];
                blk[at] = l;
                blk[at + 1] = r;
                const float al = l < 0.0f ? -l : l;
                const float ar = r < 0.0f ? -r : r;
                const float pk = al > ar ? al : ar;
                if (pk > peaks[(size_t) s]) peaks[(size_t) s] = pk;
            }
            ++pos;
            ++captured;
            if (pos == kFramesPerChunk) emitChunks();
        }
        expected = cf + frames;
        return 1;
    }

private:
    void emitChunks()
    {
        if (pos <= 0) return;
        for (int s = 0; s < numStems; ++s)
        {
            auto& blk = blocks[(size_t) s];
            if (pos < kFramesPerChunk)
                std::fill (blk.begin() + static_cast<std::ptrdiff_t> (pos) * 2, blk.end(), 0.0f);
            std::string payload;
            payload.reserve ((size_t) kFramesPerChunk * 11 + 128);
            payload += "{\"kind\":\"chunk\",\"stem\":";
            payload += std::to_string (s);
            payload += ",\"frames\":";
            payload += std::to_string (pos);
            payload += ",\"data\":{\"\\u0001t\":\"ArrayBuffer\",\"b\":\"";
            payload += encodeB64 (reinterpret_cast<const uint8_t*> (blk.data()), blk.size() * sizeof (float));
            payload += "\"}}";
            emitWorkletMsg (ctx, nodeId, payload);
        }
        pos = 0;
    }

    void finish (const char* reason)
    {
        running = false;
        emitChunks();
        std::string payload;
        payload.reserve (256 + (size_t) numStems * 24);
        payload += "{\"kind\":\"done\",\"reason\":\"";
        payload += reason;
        payload += "\",\"first\":";
        payload += std::to_string (first);
        payload += ",\"frames\":";
        payload += std::to_string (captured);
        payload += ",\"gaps\":";
        payload += std::to_string (gaps);
        payload += ",\"missing\":";
        payload += std::to_string (missing);
        payload += ",\"peaks\":[";
        for (int s = 0; s < numStems; ++s)
        {
            if (s) payload += ',';
            payload += workletFmtNum ((double) peaks[(size_t) s]);
        }
        payload += "]}";
        emitWorkletMsg (ctx, nodeId, payload);
    }

    Context& ctx;
    int nodeId = 0;
    int numStems = 1;
    double maxFrames = std::numeric_limits<double>::infinity();
    std::vector<std::vector<float>> blocks;
    std::vector<float> peaks;
    int pos = 0;
    bool running = false;
    double startFrame = 0.0;
    double endFrame = std::numeric_limits<double>::infinity();
    int64_t captured = 0;
    int64_t first = -1;
    int64_t expected = -1;
    int64_t gaps = 0;
    int64_t missing = 0;
    bool dead = false;
};

// ------------------------------------------------------------------ xen-mt-capture

class NativeMultitrackCaptureProcessor final : public NativeWorkletProcessor
{
public:
    static constexpr int kCap = 4096;

    NativeMultitrackCaptureProcessor (Context& c, int nid, const std::string&)
        : ctx (c), nodeId (nid), L ((size_t) kCap, 0.0f), R ((size_t) kCap, 0.0f)
    {
    }

    void portMessage (const std::string& json, uint64_t) override
    {
        JVal v;
        if (! parseWorkletJsonVal (json, v)) return;
        if ((v.isStr() && v.s == "stop") || (v.isObj() && v.strFieldEq ("kind", "stop")))
            stopNow();
    }

    void portMessageParsed (const JVal& msg, uint64_t) override
    {
        if ((msg.isStr() && msg.s == "stop") || (msg.isObj() && msg.strFieldEq ("kind", "stop")))
            stopNow();
    }

    int process (WorkletIO& io, uint64_t frame) override
    {
        if (! run) return 0;
        const Bus* in = (! io.inputs.empty()) ? io.inputs[0] : nullptr;
        const float* l = (in && ! in->silent && in->channels > 0) ? in->ch (0) : nullptr;
        const float* r = (in && ! in->silent && in->channels > 1) ? in->ch (1) : l;
        const int len = kQuantum;
        if (n + len > kCap) flush();
        if (startFrame < 0) startFrame = (int64_t) frame;
        if (l)
        {
            std::memcpy (L.data() + n, l, (size_t) len * sizeof (float));
            std::memcpy (R.data() + n, r, (size_t) len * sizeof (float));
        }
        else
        {
            std::fill (L.begin() + n, L.begin() + n + len, 0.0f);
            std::fill (R.begin() + n, R.begin() + n + len, 0.0f);
        }
        n += len;
        if (n >= kCap) flush();
        return 1;
    }

private:
    void stopNow()
    {
        if (! run) return;
        flush();
        run = false;
        emitWorkletMsg (ctx, nodeId, "{\"kind\":\"done\"}");
    }

    void flush()
    {
        if (n <= 0) return;
        const size_t bytes = (size_t) n * sizeof (float);
        std::string payload;
        payload.reserve (bytes * 3 + 128);
        payload += "{\"kind\":\"chunk\",\"frame\":";
        payload += std::to_string (startFrame);
        payload += ",\"l\":{\"\\u0001t\":\"Float32Array\",\"b\":\"";
        payload += encodeB64 (reinterpret_cast<const uint8_t*> (L.data()), bytes);
        payload += "\"},\"r\":{\"\\u0001t\":\"Float32Array\",\"b\":\"";
        payload += encodeB64 (reinterpret_cast<const uint8_t*> (R.data()), bytes);
        payload += "\"}}";
        emitWorkletMsg (ctx, nodeId, payload);
        n = 0;
        startFrame = -1;
    }

    Context& ctx;
    int nodeId = 0;
    std::vector<float> L;
    std::vector<float> R;
    int n = 0;
    int64_t startFrame = -1;
    bool run = true;
};
} // namespace

std::unique_ptr<NativeWorkletProcessor> createMasterPcmCaptureProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson)
{
    return std::make_unique<NativeMasterPcmCaptureProcessor> (ctx, nodeId, optionsJson);
}

std::unique_ptr<NativeWorkletProcessor> createStemsCaptureProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson)
{
    return std::make_unique<NativeStemsCaptureProcessor> (ctx, nodeId, optionsJson);
}

std::unique_ptr<NativeWorkletProcessor> createMultitrackCaptureProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson)
{
    return std::make_unique<NativeMultitrackCaptureProcessor> (ctx, nodeId, optionsJson);
}
} // namespace xg
