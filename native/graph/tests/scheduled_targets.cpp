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

}

int main()
{
    if (! checkWorkletCommands()) { std::puts ("worklet parameter shape or port order changed"); return 1; }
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
