// From native/graph, on Linux:
// g++ -std=c++20 -pthread -O1 -fsanitize=address,undefined -fno-sanitize-recover=all tests/offline_kernels.cpp xg_{extract,morph,spectrogram,stretch,timbre}.cpp -o /tmp/xg-offline && /tmp/xg-offline
#ifdef NDEBUG
#undef NDEBUG // Keep the numeric checks active in Release CTest runs.
#endif
#include "../xg_extract.h"
#include "../xg_morph.h"
#include "../xg_spectrogram.h"
#include "../xg_stretch.h"
#include "../xg_timbre.h"

#include <algorithm>
#include <atomic>
#include <cassert>
#include <cmath>
#include <iostream>
#include <limits>
#include <numbers>
#include <random>
#include <thread>

namespace
{
std::vector<float> tone (int count)
{
    std::vector<float> pcm (count);
    for (int i = 0; i < count; ++i)
        pcm[i] = 0.4f * std::sin (2 * std::numbers::pi * 440 * i / 48000);
    return pcm;
}

void morphNoise()
{
    // Alternating time displacement activates both extra bands and the STN
    // jitter hash. Signed products here used to overflow even for short clips.
    xg::MorphRequest req;
    req.b = 32768;
    req.frames = 5 + req.b / 512;
    req.channels = 2;
    req.excerpt.assign (2, std::vector<float> (req.b));
    std::mt19937 gen (77);
    for (auto& ch : req.excerpt)
        for (auto& x : ch) x = gen() * 1.e-10f - .2f;
    auto& dx = req.fields[static_cast<size_t> (xg::MorphFieldId::Dx)];
    dx.assign (2, std::vector<float> (req.frames * xg::kMorphRows));
    for (auto& ch : dx)
        for (int i = 0; i < req.frames; ++i)
            std::fill_n (ch.begin() + i * xg::kMorphRows, xg::kMorphRows, i % 2 ? .63f : .24f);

    const auto out = xg::renderMorph2D (req);
    assert (!out.cancelled && out.nonFinite == 0 && out.peak > 0);
    assert (out.channels.size() == 2 && out.channels[0].size() == req.excerpt[0].size());
    assert (out.channels != req.excerpt);
    assert (out.channels == xg::renderMorph2D (req).channels);
}

void spectrogram()
{
    xg::SpectrogramRequest req;
    req.channels = 2;
    req.fftSize = 1024;
    req.pcmLen = req.span = 4096;
    req.width = 128;
    req.laneH = 64;
    req.height = req.laneH * 2;
    req.pcm = { tone (req.pcmLen), std::vector<float> (req.pcmLen) };
    const auto stereo = xg::computeSpectrogramNative (req);
    assert (stereo.ok && stereo.levels.size() == req.width * req.height);
    req.channels = 1;
    req.height = req.laneH;
    const auto mono = xg::computeSpectrogramNative (req);
    assert (mono.ok && mono.levels.size() == req.width * req.height);
    assert (std::equal (mono.levels.begin(), mono.levels.end(), stereo.levels.begin()));
    assert (*std::max_element (mono.levels.begin(), mono.levels.end()) > 0);
    assert (*std::max_element (stereo.levels.begin() + mono.levels.size(), stereo.levels.end()) == 0);
    assert (xg::computeSpectrogramNative (req, [] { return true; }).cancelled);
}

void stretch()
{
    const auto src = tone (16384);
    xg::StretchOptions opts;
    opts.time = 1.25;
    opts.pitch = 1.5;
    const auto out = xg::stretchHybrid ({src}, 48000, opts);
    assert (out.channels.size() == 1 && out.channels[0].size() == 20480);
    const auto& y = out.channels[0];
    int cycles = 0;
    for (size_t i = 1; i < y.size(); ++i)
    {
        assert (std::isfinite (y[i]));
        if (i >= 4096 && i < 16384 && y[i-1] < 0 && y[i] >= 0) ++cycles;
    }
    const double hz = cycles * 48000.0 / (16384 - 4096);
    assert (std::abs (hz - 660) < 10);

    const auto cancelledBeforeStart = xg::stretchHybrid ({src}, 48000, opts, [] { return true; });
    assert (cancelledBeforeStart.cancelled && cancelledBeforeStart.channels.empty());
    std::atomic<int> checks { 0 };
    const auto cancelledDuringAnalysis = xg::stretchHybrid ({src}, 48000, opts, [&]
    {
        return ++checks >= 8;
    });
    assert (checks.load() >= 8 && cancelledDuringAnalysis.cancelled && cancelledDuringAnalysis.channels.empty());

    const auto caller = std::this_thread::get_id();
    std::atomic<bool> workerReached { false };
    const auto cancelledInWorker = xg::stretchHybrid ({src}, 48000, opts, [&]
    {
        if (std::this_thread::get_id() != caller) workerReached = true;
        return workerReached.load();
    });
    assert (workerReached && cancelledInWorker.cancelled && cancelledInWorker.channels.empty());
}

void extract()
{
    xg::ExtractRequest req;
    req.b = 16384;
    req.excerpt = { tone (req.b) };
    const auto full = xg::extractRegion3Band (req);
    assert (!full.empty && !full.cancelled && full.channels.size() == 1);
    assert (full.channels[0].size() == req.excerpt[0].size());
    assert (std::abs (full.peak - 0.72f) < 1.e-4f);
    assert (full.channels[0].front() == 0 && full.channels[0].back() == 0);
    req.opts.normalize = false;
    req.u0 = 0.8f; // Keep only high frequencies, excluding the 440 Hz tone.
    const auto high = xg::extractRegion3Band (req);
    assert (!high.cancelled && high.peak < .01f);
}

void timbre()
{
    xg::TimbreRequest req;
    req.length = 12000;
    req.excerpt = { tone (req.length) };
    const auto out = xg::analyzeDonorBodyNative (req);
    assert (out.ok && out.frameCount > 1 && !out.json.empty());
    assert (std::abs (out.referenceHz - 440) < 10);
}
void invalidRequests()
{
    xg::SpectrogramRequest spec;
    spec.channels = 2;
    spec.fftSize = 1024;
    spec.width = 8;
    spec.height = 9;
    spec.laneH = 4;
    spec.pcm = {{}, {}};
    assert (xg::computeSpectrogramNative (spec).ok);
    spec.laneH = 0x80000001u;
    assert (! xg::computeSpectrogramNative (spec).ok);
    spec.laneH = 4;
    spec.pcmLen = 1;
    assert (! xg::computeSpectrogramNative (spec).ok);

    xg::MorphRequest morph;
    morph.a = std::numeric_limits<int>::min();
    morph.b = std::numeric_limits<int>::max();
    morph.excerpt = { tone (128) };
    assert (xg::renderMorph2D (morph).channels[0].empty());

    xg::StretchOptions opts;
    opts.sensitivity = 0;
    assert (xg::stretchHybrid ({ tone (128) }, 48000, opts).channels.empty());
    opts.sensitivity = 1;
    assert (xg::stretchHybrid ({ tone (128), tone (127) }, 48000, opts).channels.empty());
    opts.time = std::numeric_limits<double>::quiet_NaN();
    assert (xg::stretchHybrid ({ tone (128) }, 48000, opts).channels.empty());

    xg::TimbreRequest donor;
    donor.channels = 2;
    donor.length = 128;
    donor.excerpt = { tone (256), tone (127) };
    assert (! xg::analyzeDonorBodyNative (donor).ok);
    donor.start = -1;
    assert (! xg::analyzeDonorBodyNative (donor).ok);
}

}

int main()
{
    invalidRequests();
    morphNoise();
    spectrogram();
    stretch();
    extract();
    timbre();
    std::cout << "Offline kernel checks passed\n";
}
