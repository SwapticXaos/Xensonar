// From native/graph, on Linux:
// g++ -std=c++20 -pthread -O1 -fsanitize=address,undefined -fno-sanitize-recover=all tests/offline_kernels.cpp xg_{extract,morph,spectrogram,stretch,timbre}.cpp -o /tmp/xg-offline && /tmp/xg-offline
#ifdef NDEBUG
#undef NDEBUG // Keep the numeric checks active in Release CTest runs.
#endif
#include "../xg_extract.h"
#include "../xg_fft.h"
#include "../xg_offline_pool.h"
#include "../xg_morph.h"
#include "../xg_spectrogram.h"
#include "../xg_stretch.h"
#include "../xg_timbre.h"

#include <algorithm>
#include <atomic>
#include <cassert>
#include <cmath>
#include <iostream>
#include <iterator>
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

// Synthetic vowel-like harmonic stack. Formant lock should restore energy
// around 2.5 kHz instead of translating the entire envelope with pitch.
void stretchFormants()
{
    constexpr int sr = 48000, count = 57600, fftSize = 8192;
    constexpr double pi = std::numbers::pi;
    std::vector<float> src (count, 0.0f);
    for (int h = 1; h < 80; ++h)
    {
        const double hz = h * 120.0;
        const auto bell = [&] (double f, double bw)
        {
            const double x = (hz - f) / bw;
            return std::exp (-0.5 * x * x);
        };
        const double amplitude = (bell (720, 120) + bell (1180, 150) + bell (2500, 220))
                               / std::pow (static_cast<double> (h), 0.35);
        for (int i = 0; i < count; ++i)
            src[i] += static_cast<float> (amplitude * std::sin (2 * pi * hz * i / sr + h * 0.73));
    }
    const auto peak = std::abs (*std::max_element (src.begin(), src.end(),
        [] (float a, float b) { return std::abs (a) < std::abs (b); }));
    for (int i = 0; i < count; ++i)
    {
        const double fade = std::sin (0.5 * pi * std::min (1.0, std::min (i, count - 1 - i) / 1440.0));
        src[i] *= static_cast<float> (0.65 * fade * fade / peak);
    }
    auto upperBand = [&] (const std::vector<float>& x)
    {
        std::vector<double> re (fftSize), im (fftSize, 0.0);
        for (int i = 0; i < fftSize; ++i)
            re[i] = x[x.size() / 2 - fftSize / 2 + i] * (0.5 - 0.5 * std::cos (2 * pi * i / fftSize));
        const xg::FftPlan plan (fftSize);
        plan.run (re.data(), im.data());
        double total = 0.0, band = 0.0;
        for (int k = 1; k < fftSize / 2; ++k)
        {
            const double power = re[k] * re[k] + im[k] * im[k];
            total += power;
            const double hz = static_cast<double> (k) * sr / fftSize;
            if (hz >= 2150 && hz <= 2850) band += power;
        }
        return 10 * std::log10 (band / total);
    };

    auto& pool = xg::OfflinePool::global();
    const auto previousLimit = pool.concurrencyLimit();
    pool.setConcurrencyLimit (1);
    xg::StretchOptions opt;
    opt.pitch = 1.25;
    const auto off = xg::stretchHybrid ({src, src}, sr, opt);
    opt.formant = true;
    const auto one = xg::stretchHybrid ({src, src}, sr, opt);
    pool.setConcurrencyLimit (4);
    const auto four = xg::stretchHybrid ({src, src}, sr, opt);
    pool.setConcurrencyLimit (previousLimit);
    assert (!one.cancelled && one.channels.size() == 2 && one.channels[0].size() == src.size());
    assert (one.channels == four.channels && one.onsets == four.onsets);
    assert (one.channels[0] == one.channels[1]);
    assert (std::all_of (one.channels[0].begin(), one.channels[0].end(),
                         [] (float v) { return std::isfinite (v); }));
    const double original = upperBand (src);
    const double uncorrected = upperBand (off.channels[0]);
    const double corrected = upperBand (one.channels[0]);
    std::cout << "Upper formant relative power (dB): " << original << " / "
              << uncorrected << " / " << corrected << '\n';
    assert (std::abs (corrected - original) < std::abs (uncorrected - original));
    assert (corrected > original - 8.0);
}

// Exercise attack placement in the PCM returned by the native entry point.
// Uneven spacing exposes proportional timing drift when the gaps are stretched.
void stretchTransients()
{
    constexpr int sampleRate = 48000, count = 57600;
    constexpr int attacks[] { 6720, 11520, 24480, 33120, 51840 };
    std::vector<float> input (count, 0.0f);
    std::mt19937 random (16713);
    for (int attack : attacks)
    {
        for (int i = 0; i < 384; ++i)
        {
            const double noise = 2.0 * random() / std::mt19937::max() - 1.0;
            input[attack + i] = static_cast<float> (0.18 * noise * std::exp (-i / 80.0));
        }
        input[attack] = 0.55f;
    }

    for (double ratio : { 0.65, 1.5 })
    {
        xg::StretchOptions opt;
        opt.time = ratio;
        const auto result = xg::stretchHybrid ({ input }, sampleRate, opt);
        assert (!result.cancelled && result.channels.size() == 1);
        assert (result.channels[0].size() == static_cast<size_t> (std::lround (count * ratio)));
        assert (result.onsets.size() == std::size (attacks));
        int worstOffset = 0;
        const auto& output = result.channels[0];
        for (int attack : attacks)
        {
            const int expected = static_cast<int> (std::lround (attack * ratio));
            const int start = expected - 900;
            const auto peak = std::max_element (output.begin() + start, output.begin() + expected + 900,
                [] (float a, float b) { return std::abs (a) < std::abs (b); });
            const int offset = std::abs (static_cast<int> (peak - output.begin()) - expected);
            worstOffset = std::max (worstOffset, offset);
            assert (std::abs (*peak) > 0.1f);
        }
        std::cout << "Stretch attack peak offset in samples (" << ratio << "x): " << worstOffset << std::endl;
        assert (worstOffset <= 192); // 4 ms at 48 kHz
    }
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
    stretchFormants();
    stretchTransients();
    extract();
    timbre();
    std::cout << "Offline kernel checks passed\n";
}
