// Buffers and periodic waves can outlive their JS handles while a source is playing.
#include "xg_engine.h"
#include <cstdio>

int main()
{
    xg::Engine engine (48000, 1);
    auto& ctx = engine.context();
    auto data = std::make_shared<xg::BufferData>();
    data->sampleRate = 48000;
    data->length = 512;
    data->channels.emplace_back (512, 0.25f);
    engine.uploadBuffer (1, data);
    std::weak_ptr<const xg::BufferData> buffer = data;
    data.reset();
    if (! engine.post (R"([["wave",2,[0,0],[0,1],false],
                           ["create",3,"buffersource",{}],["prop",3,"buffer",1],
                           ["connect",3,0,0,0],["start",3,0],
                           ["create",4,"oscillator",{}],["prop",4,"periodicWave",2]])"))
        return 1;
    engine.applyPending();
    engine.collect();
    std::weak_ptr<const xg::PeriodicWaveTables> wave = ctx.wave (2);
    if (wave.expired() || buffer.expired()) return 1;

    if (! engine.post (R"([["release",1],["release",2]])")) return 1;
    float samples[xg::kQuantum] {};
    float* out[] = { samples };
    engine.renderQuantum (out, 1);
    engine.collect();
    if (ctx.buffer (1) || ctx.wave (2)) { std::puts ("resource IDs retained"); return 1; }
    if (buffer.expired() || wave.expired()) { std::puts ("active resource lost"); return 1; }
    for (float sample : samples)
        if (sample != 0.25f) { std::puts ("playing buffer interrupted"); return 1; }

    if (! engine.post (R"([["disconnect",3,-1,-1,-1],["release",3],["release",4]])")) return 1;
    engine.renderQuantum (out, 1);
    engine.collect();
    if (! buffer.expired() || ! wave.expired()) { std::puts ("unused resources leaked"); return 1; }

    // With no source attached, the final references must return with the spent batch.
    if (! engine.post (R"([["buffer",5,48000,2,[[1,0]]],["wave",6,[0,0],[0,1],false]])")) return 1;
    engine.applyPending();
    engine.collect();
    buffer = ctx.buffer (5);
    wave = ctx.wave (6);
    if (! engine.post (R"([["release",5],["release",6]])")) return 1;
    engine.applyPending();
    if (buffer.expired() || wave.expired()) { std::puts ("freed on audio thread"); return 1; }
    engine.collect();
    if (! buffer.expired() || ! wave.expired()) { std::puts ("spent batch leaked"); return 1; }
}
