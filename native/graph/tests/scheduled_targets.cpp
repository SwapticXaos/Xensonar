// Exercise the actual command queue and rendered samples, including queue pressure.
#include "xg_engine.h"
#include "xg_native_worklets.h"
#include <cstdio>

namespace
{
bool checkEnvelope (const char* first, const char* second, bool pressure = false)
{
    xg::Engine engine (48000, 1);
    float samples[xg::kQuantum] {};
    float* out[] = { samples };
    if (! engine.post (R"([["create",1,"constant",{"offset":0}],["connect",1,0,0,0],["start",1,0]])")) return false;
    engine.renderQuantum (out, 1);
    if (pressure)
    {
        for (int i = 0; i < 32; ++i)
            if (! engine.post (R"([["stamp",128],["analyse",2]])")) return false;
        if (engine.droppedControlBatches() == 0) return false;
    }
    const auto dropped = engine.droppedControlBatches();
    if (! engine.post (first) || ! engine.post (second) || engine.droppedControlBatches() != dropped) return false;
    // 48 kHz: attack at 20 ms, release at 40 ms, time constant 1 ms.
    for (int block = 1; block <= 20; ++block)
    {
        engine.renderQuantum (out, 1);
        for (int i = 0; i < xg::kQuantum; ++i)
        {
            const int frame = block * xg::kQuantum + i;
            if (frame == 1440 && ! (samples[i] > 0.99f)) return false;
            if ((frame == 480 || frame == 2400) && ! (std::abs (samples[i]) < 0.01f)) return false;
        }
    }
    return true;
}
struct WorkletProbeState
{
    std::vector<std::string> messages;
    std::vector<std::vector<float>> params;
    std::string name;
};

class WorkletProbe final : public xg::ScriptHost
{
public:
    explicit WorkletProbe (WorkletProbeState& state) : result (state) {}

    bool evaluate (const std::string&, std::string&) override { return true; }
    void* construct (int, const std::string& name, const std::string&, std::string&) override
    {
        result.name = name;
        return this;
    }

    int process (void*, xg::WorkletIO& io, std::string&) override
    {
        result.params.clear();
        for (const auto& param : io.params)
            result.params.emplace_back (param.values, param.values + param.count);
        return 1;
    }

    void message (void*, const std::string& json) override { result.messages.push_back (json); }
    void destroy (void*) override {}
    void setTime (uint64_t) override {}

private:
    WorkletProbeState& result;
};

bool checkWorkletCommands()
{
    WorkletProbeState probe;
    xg::Engine engine (48000, 1);
    engine.context().scriptFactory = [&] (xg::Context&) { return std::make_unique<WorkletProbe> (probe); };
    if (! engine.post (R"([["create",1,"worklet",{"spec":"{\"name\":\"probe\",\"numberOfInputs\":0,\"numberOfOutputs\":1,\"params\":[[\"a\",0.5,0,1,\"a-rate\"],[\"k\",0.25,0,1,\"k-rate\"]]}"}],["connect",1,0,0,0]])"))
        return false;

    float samples[xg::kQuantum] {};
    float* out[] = { samples };
    engine.renderQuantum (out, 1);
    if (probe.name != "probe" || probe.params != std::vector<std::vector<float>> { { 0.5f }, { 0.25f } })
        return false;

    if (! engine.post (R"([["port",1,"{\"type\":\"state\",\"program\":1}"]])")
        || ! engine.post (R"([["port",1,"{\"type\":\"state\",\"program\":2}"]])")
        || ! engine.post (R"([["port",1,"{\"type\":\"reset\"}"]])")
        || ! engine.post (R"([["port",1,"{\"type\":\"state\",\"program\":3}"]])")
        || ! engine.post (R"([["port",1,"{\"type\":\"state\",\"program\":4}"]])")
        || ! engine.post (R"([["param",1,"a","linearRamp",1,0.008,0.5,0.0026666666666666666],
                                ["param",1,"k","linearRamp",1,0.008,0.25,0.0026666666666666666]])"))
        return false;

    // Render a partial host block. The worklet must still see one whole quantum.
    engine.render (out, 1, 7);
    return probe.messages == std::vector<std::string> {
               R"({"type":"state","program":2})", R"({"type":"reset"})", R"({"type":"state","program":4})" }
        && probe.params.size() == 2 && probe.params[0].size() == xg::kQuantum
        && probe.params[0].front() < probe.params[0].back() && probe.params[1].size() == 1;
}

bool checkRflTimingParity()
{
    const double sr = 48000.0;
    auto findOnsets = [sr] (const std::vector<float>& pcm, double minGapMs = 10.0)
    {
        std::vector<double> out;
        const size_t gap = (size_t) std::llround (minGapMs * sr / 1000.0);
        size_t silent = gap;
        for (size_t i = 0; i < pcm.size(); ++i)
        {
            if (std::abs (pcm[i]) > 0.02f)
            {
                if (silent >= gap) out.push_back ((double) i * 1000.0 / sr);
                silent = 0;
            }
            else
            {
                ++silent;
            }
        }
        return out;
    };
    auto noteJson = [] (int id, double startSec, double durSec, double freq, bool cancelZero = false)
    {
        char buf[1024];
        std::snprintf (buf, sizeof (buf),
            R"(["create",%d,"gain",{}],["param",%d,"gain","cancel",%.6f],["param",%d,"gain","setValueAtTime",0.0001,%.6f],)"
            R"(["param",%d,"gain","linearRamp",0.8,%.6f,null,null],["param",%d,"gain","setValueAtTime",0.8,%.6f],)"
            R"(["param",%d,"gain","expRamp",0.0001,%.6f,null,null],["connect",%d,0,0,0],)"
            R"(["create",%d,"oscillator",{}],["param",%d,"frequency","setValueAtTime",%.2f,%.6f],)"
            R"(["connect",%d,%d,0,0],["start",%d,%.6f],["stop",%d,%.6f])",
            id, id, cancelZero ? 0.0 : startSec, id, startSec,
            id, startSec + 0.002, id, startSec + durSec,
            id, startSec + durSec + 0.004, id,
            id + 1, id + 1, freq, startSec,
            id + 1, id, id + 1, startSec, id + 1, startSec + durSec + 0.006);
        return std::string (buf);
    };
    auto renderBatches = [sr] (const std::vector<std::pair<size_t, std::string>>& batches, double totalSec)
    {
        xg::Engine engine (sr, 1);
        const size_t total = (size_t) std::llround (totalSec * sr);
        std::vector<float> pcm (total, 0.0f);
        size_t nextBatch = 0;
        float q[xg::kQuantum] {};
        float* ptrs[] = { q };
        for (size_t done = 0; done < total; done += xg::kQuantum)
        {
            while (nextBatch < batches.size() && batches[nextBatch].first < done + xg::kQuantum)
            {
                if (! engine.post (batches[nextBatch].second)) return std::vector<float>();
                ++nextBatch;
            }
            engine.renderQuantum (ptrs, 1);
            const size_t n = std::min ((size_t) xg::kQuantum, total - done);
            std::copy_n (q, n, pcm.begin() + (std::ptrdiff_t) done);
            engine.collect();
        }
        return pcm;
    };

    // 1. After a 75ms hitch, RFL notes at stamp+45ms (now+30ms) and stamp+85ms (now+70ms) must keep exact grid timing.
    {
        const auto pcm = renderBatches ({
            { (size_t) (0.475 * sr), R"([["stamp",19200],["create",99,"gain",{}]])" },
            { (size_t) (0.515 * sr), std::string (R"([["stamp",24000],)") + noteJson (10, 0.545, 0.010, 440.0) + "," + noteJson (20, 0.585, 0.010, 880.0) + "]" }
        }, 0.75);
        const auto onsets = findOnsets (pcm, 15.0);
        if (onsets.size() != 2 || std::abs (onsets[0] - 545.0) > 1.0 || std::abs (onsets[1] - 585.0) > 1.0)
            return false;
    }

    // 2. A 90ms late batch whose notes are still 10ms and 30ms in the future must NOT shift Note 1 behind Note 2.
    {
        const auto pcm = renderBatches ({
            { (size_t) (0.290 * sr), std::string (R"([["stamp",9600],)") + noteJson (10, 0.300, 0.004, 440.0) + "," + noteJson (20, 0.320, 0.004, 880.0) + "]" }
        }, 0.55);
        const auto onsets = findOnsets (pcm, 5.0);
        if (onsets.size() != 2 || std::abs (onsets[0] - 300.0) > 1.0 || std::abs (onsets[1] - 320.0) > 1.0)
            return false;
    }

    // 3. A slightly overdue lookahead note (10ms past now on a 60ms-late batch) must play at now (~258.7ms), NOT +60ms (310ms).
    {
        const auto pcm = renderBatches ({
            { (size_t) (0.260 * sr), std::string (R"([["stamp",9600],)") + noteJson (10, 0.250, 0.010, 440.0) + "]" }
        }, 0.45);
        const auto onsets = findOnsets (pcm, 15.0);
        if (onsets.size() != 1 || onsets[0] > 263.0 || onsets[0] < 256.0)
            return false;
    }

    // 4. cancelScheduledValues(0) before a future note must never poison liveShift.
    {
        const auto pcm = renderBatches ({
            { (size_t) (0.250 * sr), std::string (R"([["stamp",9600],)") + noteJson (10, 0.300, 0.010, 440.0, true) + "]" }
        }, 0.55);
        const auto onsets = findOnsets (pcm, 15.0);
        if (onsets.size() != 1 || std::abs (onsets[0] - 300.0) > 1.0)
            return false;
    }

    // 5. Live overdue note after a 100ms hitch starts immediately at now (~322.7ms) with full 20ms duration intact.
    {
        const auto pcm = renderBatches ({
            { (size_t) (0.200 * sr), R"([["stamp",4800],["create",99,"gain",{}]])" },
            { (size_t) (0.325 * sr), std::string (R"([["stamp",14400],)") + noteJson (10, 0.303, 0.020, 440.0) + "]" }
        }, 0.55);
        const auto onsets = findOnsets (pcm, 15.0);
        double lastNzMs = 0.0;
        for (size_t i = pcm.size(); i-- > 0;)
            if (std::abs (pcm[i]) > 0.02f) { lastNzMs = (double) i * 1000.0 / sr; break; }
        if (onsets.size() != 1 || onsets[0] > 327.0 || (lastNzMs - onsets[0]) < 19.0)
            return false;
    }
    return true;
}

}

int main()
{
    if (! checkWorkletCommands()) { std::puts ("worklet parameter shape or port order changed"); return 1; }
    if (! checkRflTimingParity()) { std::puts ("RFL/lookahead timing shifted or overdue rescue broken"); return 1; }
    const char* attack = R"([["stamp",128],["param",1,"offset","setTarget",1,0.02,0.001]])";
    const char* release = R"([["stamp",128],["param",1,"offset","setTarget",0,0.04,0.001]])";
    if (! checkEnvelope (attack, release)) { std::puts ("scheduled targets collapsed"); return 1; }
    if (! checkEnvelope (attack, release, true)) { std::puts ("scheduled targets dropped"); return 1; }
    if (! checkEnvelope (R"([["param",1,"offset","setTarget",1,0.02,0.001]])",
                         R"([["param",1,"offset","setTarget",0,0.04,0.001]])"))
        { std::puts ("offline targets collapsed"); return 1; }
    // The queued batch was stamped after the 15 ms lookahead boundary; preserve the shim's decision.
    if (! checkEnvelope (R"([["stamp",480],["param",1,"offset","setTarget",1,0.02,0.001,true]])", release, true))
        { std::puts ("scheduled marker lost"); return 1; }
    xg::Engine engine (48000, 1);
    if (xg::parseWorkletJson ("{\"type\":\"state\\")) { std::puts ("accepted truncated worklet"); return 1; }
    if (engine.post ("[[\"param\",1,\"off\\")) { std::puts ("accepted truncated input"); return 1; }
}
