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
}

int main()
{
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
