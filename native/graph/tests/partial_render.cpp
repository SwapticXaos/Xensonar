#include "xg_engine.h"
#include <cstdio>

int main()
{
    xg::Engine engine (48000, 2);
    if (! engine.post (R"([["create",1,"constant",{"offset":0.5}],["connect",1,0,0,0],["start",1,0]])"))
        return 1;
    // Consume a mono prefix, then read the remaining stereo frames across a quantum boundary.
    float samples[xg::kMaxChannels + 1][xg::kQuantum] {};
    float* out[xg::kMaxChannels + 1];
    for (int c = 0; c <= xg::kMaxChannels; ++c) out[c] = samples[c];
    engine.render (out, 1, 7);
    engine.render (out, 2, xg::kQuantum);
    for (int c = 0; c < 2; ++c)
        for (auto v : samples[c])
            if (v != 0.5f) { std::puts ("partial stereo quantum corrupted"); return 1; }

    // Surplus host channels are silent even when the host exceeds the graph channel limit.
    for (auto& ch : samples)
        for (auto& v : ch) v = -1;
    engine.render (out, xg::kMaxChannels + 1, xg::kQuantum);
    for (int c = 0; c <= xg::kMaxChannels; ++c)
        for (auto v : samples[c])
            if (v != (c < 2 ? 0.5f : 0.0f)) return 1;
}
