// P14–P16 verification suite:
//  - P14a: OfflinePool bounded concurrency (1 / 2 / 8 CPUs), deadlock-free nesting,
//          Preview-over-Export priority + anti-starvation aging, early cancellation.
//  - P14b/P14c: Morph scratch hoisting & Stretch KernelFft/SincTable/prefix-sum onset exactness.
//  - P15.1: Shared strict RFC 8259 JSON parser (surrogates, \u0001t tags, limits) & split Base64 decoders.
//  - P15.2: Shared immutable FftPlan vs direct O(N^2) DFT & cross-thread spectrogram determinism.
//  - P16: Native Donor Body V3 frozen fixtures (6 signal regimes) & phasor recursion drift measurement.

#include "../xg_extract.h"
#include "../xg_fft.h"
#include "../xg_json.h"
#include "../xg_morph.h"
#include "../xg_offline_pool.h"
#include "../xg_spectrogram.h"
#include "../xg_stretch.h"
#include "../xg_timbre.h"

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <condition_variable>
#include <future>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <iostream>
#include <mutex>
#include <string>
#include <thread>
#include <utility>
#include <vector>

namespace
{
constexpr double kPi  = 3.1415926535897932384626433832795;
constexpr double kTau = 2.0 * kPi;

int gChecks = 0;

void check (bool cond, const char* msg)
{
    ++gChecks;
    if (! cond)
    {
        std::cerr << "FAIL [" << gChecks << "]: " << msg << "\n";
        std::exit (1);
    }
}

struct TestNode
{
    enum class T { Null, Num, Str, Bool, Arr, Obj };
    T t = T::Null;
    double n = 0.0;
    std::string s;
    std::vector<TestNode> a;
    std::vector<std::pair<std::string, TestNode>> o;

    const TestNode* get (const char* key) const
    {
        if (t != T::Obj) return nullptr;
        for (const auto& kv : o)
            if (kv.first == key) return &kv.second;
        return nullptr;
    }
};

std::vector<float> makeHarmonicTone (int len, double sr, double f0, double gain = 0.45)
{
    std::vector<float> pcm (static_cast<size_t> (len), 0.0f);
    for (int i = 0; i < len; ++i)
    {
        const double t = static_cast<double> (i) / sr;
        const double env = std::min (1.0, static_cast<double> (i) / (sr * 0.01))
                         * std::min (1.0, static_cast<double> (len - 1 - i) / (sr * 0.01));
        double v = 0.0;
        for (int h = 1; h <= 8; ++h)
            v += (1.0 / std::pow (static_cast<double> (h), 1.1)) * std::sin (kTau * f0 * h * t + 0.17 * h);
        pcm[static_cast<size_t> (i)] = static_cast<float> (gain * env * v * 0.55);
    }
    return pcm;
}

std::vector<float> makeTransientBurst (int len, double sr)
{
    std::vector<float> pcm (static_cast<size_t> (len), 0.0f);
    uint32_t state = 0x12345678u;
    auto nextRand = [&] () -> double
    {
        state = state * 1664525u + 1013904223u;
        return (static_cast<double> (state) / 4294967296.0) * 2.0 - 1.0;
    };
    const int hits[] = { static_cast<int> (sr * 0.04), static_cast<int> (sr * 0.18), static_cast<int> (sr * 0.32) };
    for (int h0 : hits)
    {
        for (int i = h0; i < std::min (len, h0 + static_cast<int> (sr * 0.09)); ++i)
        {
            const double dt = static_cast<double> (i - h0) / sr;
            const double env = std::exp (-dt * 42.0);
            const double body = std::sin (kTau * (180.0 + 420.0 * std::exp (-dt * 60.0)) * dt);
            const double click = (dt < 0.004) ? nextRand() * 0.9 : nextRand() * 0.12;
            pcm[static_cast<size_t> (i)] += static_cast<float> (0.45 * env * (0.7 * body + click));
        }
    }
    return pcm;
}

std::vector<float> makeDeterministicNoise (int len, double gain = 0.25)
{
    std::vector<float> pcm (static_cast<size_t> (len), 0.0f);
    uint32_t state = 0xCAFEBABEu;
    for (int i = 0; i < len; ++i)
    {
        state = state * 1664525u + 1013904223u;
        const double u = (static_cast<double> (state) / 4294967296.0) * 2.0 - 1.0;
        pcm[static_cast<size_t> (i)] = static_cast<float> (gain * u);
    }
    return pcm;
}

// ============================================================================
// P14a: Bounded concurrency, zero-deadlock nesting, priority & fairness
// ============================================================================
void testOfflinePoolIsolated()
{
    for (size_t limit : { size_t (1), size_t (2), size_t (8) })
    {
        xg::OfflinePool pool (limit);
        pool.resetStats();

        std::atomic<int> sum { 0 };
        std::atomic<int> active { 0 };
        std::atomic<int> observedPeak { 0 };
        auto bumpActive = [&] (int delta)
        {
            const int cur = active.fetch_add (delta, std::memory_order_acq_rel) + delta;
            if (delta > 0)
            {
                int prev = observedPeak.load (std::memory_order_relaxed);
                while (cur > prev && ! observedPeak.compare_exchange_weak (prev, cur, std::memory_order_relaxed)) {}
            }
        };

        std::vector<std::thread> callers;
        for (int c = 0; c < 6; ++c)
        {
            callers.emplace_back ([&, c]
            {
                const auto prio = (c % 2 == 0) ? xg::OfflinePriority::Preview : xg::OfflinePriority::Export;
                pool.parallelFor (16, prio, [&] (int i)
                {
                    bumpActive (1);
                    // 3-level nesting: parallelFor -> submitSubtask -> parallelFor (must never deadlock).
                    auto sub = pool.submitSubtask<int> (prio, [&] () -> int
                    {
                        int partial[4] {};
                        pool.parallelFor (4, prio, [&] (int j) { partial[j] = j + 1; });
                        return partial[0] + partial[1] + partial[2] + partial[3];
                    });
                    std::this_thread::sleep_for (std::chrono::microseconds (50));
                    sum.fetch_add (sub.get() + i, std::memory_order_relaxed);
                    bumpActive (-1);
                });
            });
        }
        for (auto& t : callers) t.join();

        const auto st = pool.stats();
        check (st.concurrencyLimit == limit, "P14a: pool reports configured concurrencyLimit");
        check (st.peakConcurrent <= limit, "P14a: pool peakConcurrent never exceeds concurrencyLimit");
        check (static_cast<size_t> (observedPeak.load()) <= limit, "P14a: externally observed concurrency <= limit");
        // Expected per caller: 16 * (10) + sum(0..15)=120 = 280; * 6 callers = 1680.
        check (sum.load() == 1680, "P14a: nested parallelFor + submitSubtask computed exact result");
        if (limit <= 2)
            check (st.inlineFallbacks > 0, "P14a: saturated pool records inline work-helping fallbacks");
    }

    // Priority (Preview ahead of Export backlog) + Anti-Starvation fairness (Exports still progress)
    {
        xg::OfflinePool pool (2);
        pool.resetStats();

        using namespace std::chrono_literals;
        std::mutex orderMu;
        std::condition_variable orderReady;
        std::vector<char> completionOrder;

        // Occupy both workers before queuing work, so neither queue can drain early.
        std::promise<void> startA, startB, release;
        auto released = release.get_future().share();
        auto block = [&] (std::promise<void>& started)
        {
            started.set_value();
            released.wait();
            return 1;
        };
        auto blockerA = pool.submitSubtask<int> (xg::OfflinePriority::Export, [&] { return block (startA); });
        auto blockerB = pool.submitSubtask<int> (xg::OfflinePriority::Export, [&] { return block (startB); });
        check (startA.get_future().wait_for (5s) == std::future_status::ready, "P14a: first worker started");
        check (startB.get_future().wait_for (5s) == std::future_status::ready, "P14a: second worker started");

        auto record = [&] (char kind)
        {
            {
                std::lock_guard<std::mutex> lk (orderMu);
                completionOrder.push_back (kind);
            }
            orderReady.notify_one();
            return 1;
        };
        std::vector<xg::OfflinePool::Subtask<int>> exports, previews;
        for (int i = 0; i < 6; ++i)
            exports.push_back (pool.submitSubtask<int> (xg::OfflinePriority::Export, [&] { return record ('E'); }));
        for (int i = 0; i < 6; ++i)
            previews.push_back (pool.submitSubtask<int> (xg::OfflinePriority::Preview, [&] { return record ('P'); }));

        // Drain serially to observe dispatch order. Calling get() before recording
        // all completions would allow the caller to run a task inline.
        pool.setConcurrencyLimit (1);
        release.set_value();
        check (blockerA.get() == 1 && blockerB.get() == 1, "P14a: both blockers finished");
        {
            std::unique_lock<std::mutex> lk (orderMu);
            check (orderReady.wait_for (lk, 5s, [&] { return completionOrder.size() == 12; }),
                   "P14a: workers drained both queues");
        }
        for (auto& s : previews) check (s.get() == 1, "P14a: preview subtask succeeded");
        for (auto& s : exports)  check (s.get() == 1, "P14a: export subtask succeeded");

        const auto st = pool.stats();
        check (st.previewDispatches > 0 && st.exportDispatches > 0, "P14a: both preview and export dispatches tracked");
        check (completionOrder.size() == 12, "P14a: all 12 tasks completed");
        // Preview must preempt the Export queue first, AND anti-starvation must interleave an Export before all 6 Previews finish.
        check (completionOrder[0] == 'P', "P14a: Preview preempts queued Export backlog");
        bool exportBeforeLastPreview = false;
        int seenP = 0;
        for (char c : completionOrder)
        {
            if (c == 'P') ++seenP;
            else if (seenP > 0 && seenP < 6) exportBeforeLastPreview = true;
        }
        check (exportBeforeLastPreview, "P14a: anti-starvation aging interleaves Export under continuous Preview load");
    }

    // Early cancellation
    {
        xg::OfflinePool pool (4);
        pool.resetStats();
        std::atomic<int> executed { 0 };
        pool.parallelFor (64, xg::OfflinePriority::Export,
                          [&] (int) { executed.fetch_add (1, std::memory_order_relaxed); },
                          [] () { return true; });
        const auto st = pool.stats();
        check (executed.load() == 0, "P14a: pre-cancelled parallelFor runs zero DSP chunks");
        check (st.cancelledEarly > 0, "P14a: cancelledEarly counter increments");
    }
}

void testGlobalPoolAcrossAllFiveKernels()
{
    const auto monoTone = makeHarmonicTone (16384, 48000.0, 220.0);
    const auto stereoTone = std::vector<std::vector<float>> { monoTone, makeHarmonicTone (16384, 48000.0, 220.0, 0.35) };

    for (size_t limit : { size_t (1), size_t (2), size_t (8) })
    {
        xg::OfflinePool::ScopedConcurrencyLimit guard (xg::OfflinePool::global(), limit);
        xg::OfflinePool::global().resetStats();

        std::atomic<bool> okSpec { false }, okStretch { false }, okMorph { false }, okExtract { false }, okTimbre { false };

        std::thread tSpec ([&]
        {
            xg::SpectrogramRequest req;
            req.channels = 2; req.fftSize = 1024; req.pcmLen = 16384; req.span = 16384;
            req.width = 96; req.laneH = 48; req.height = 96;
            req.pcm = stereoTone;
            const auto res = xg::computeSpectrogramNative (req);
            okSpec.store (res.ok && res.levels.size() == 96u * 96u, std::memory_order_release);
        });

        std::thread tStretch ([&]
        {
            xg::StretchOptions opts;
            opts.time = 1.2; opts.pitch = 1.15; opts.formant = true;
            const auto res = xg::stretchHybrid (stereoTone, 48000.0, opts);
            okStretch.store (! res.cancelled && res.channels.size() == 2 && ! res.channels[0].empty(), std::memory_order_release);
        });

        std::thread tMorph ([&]
        {
            xg::MorphRequest req;
            req.b = 16384; req.channels = 2; req.frames = 5 + req.b / 512;
            req.excerpt = stereoTone;
            req.opts.bass = true; req.opts.highBand = true; req.opts.formantLock = true; req.opts.stn = true;
            auto& dx = req.fields[static_cast<size_t> (xg::MorphFieldId::Dx)];
            dx.assign (2, std::vector<float> (static_cast<size_t> (req.frames * xg::kMorphRows), 0.35f));
            const auto res = xg::renderMorph2D (req);
            okMorph.store (! res.cancelled && res.nonFinite == 0 && res.channels.size() == 2, std::memory_order_release);
        });

        std::thread tExtract ([&]
        {
            xg::ExtractRequest req;
            req.channels = 2; req.opts.mono = false;
            req.b = 16384; req.excerpt = stereoTone;
            const auto res = xg::extractRegion3Band (req);
            okExtract.store (! res.cancelled && ! res.empty && res.channels.size() == 2, std::memory_order_release);
        });

        std::thread tTimbre ([&]
        {
            xg::TimbreRequest req;
            req.sampleRate = 48000.0; req.channels = 2; req.length = 12000; req.hiRes = false;
            req.excerpt = stereoTone;
            const auto res = xg::analyzeDonorBodyNative (req);
            okTimbre.store (res.ok && res.frameCount > 1 && std::abs (res.referenceHz - 220.0) < 6.0, std::memory_order_release);
        });

        tSpec.join(); tStretch.join(); tMorph.join(); tExtract.join(); tTimbre.join();

        const auto st = xg::OfflinePool::global().stats();
        check (okSpec.load() && okStretch.load() && okMorph.load() && okExtract.load() && okTimbre.load(),
               "P14a: all 5 native offline kernels succeed concurrently");
        check (st.peakConcurrent <= limit, "P14a: global OfflinePool peakConcurrent <= limit across all 5 kernels");
    }
}

// ============================================================================
// P14b / P14c: Stretch caching, prefix-sum onset equivalence, Morph determinism
// ============================================================================
void testStretchAndMorphDeterminismAndPrefixSum()
{
    const auto transientL = makeTransientBurst (24000, 48000.0);
    const auto transientR = makeTransientBurst (24000, 48000.0);
    const std::vector<std::vector<float>> chs { transientL, transientR };

    // P14c: Verify prefix-sum blockE matches direct dd(i)^2 sum bit-for-bit on steepest onset queries.
    {
        const int L = static_cast<int> (chs[0].size());
        const int C = static_cast<int> (chs.size());
        auto mono = [&] (int t) -> double
        {
            if (t < 0 || t >= L) return 0.0;
            double v = 0.0;
            for (int c = 0; c < C; ++c) v += chs[c][t];
            return v;
        };
        auto dd = [&] (int t) -> double { return mono (t) - mono (t - 1); };
        auto blockEDirect = [&] (int t, int n) -> double
        {
            double s = 0.0;
            for (int i = t; i < t + n; ++i)
            {
                const double d = dd (i);
                s += d * d;
            }
            return s;
        };

        std::vector<double> dd2Pref (static_cast<size_t> (L + 2), 0.0);
        double prevMono = 0.0, acc = 0.0;
        for (int i = 0; i < L; ++i)
        {
            double mVal = 0.0;
            for (int c = 0; c < C; ++c) mVal += chs[c][i];
            const double d = mVal - prevMono;
            acc += d * d;
            dd2Pref[static_cast<size_t> (i + 1)] = acc;
            prevMono = mVal;
        }
        acc += prevMono * prevMono;
        dd2Pref[static_cast<size_t> (L + 1)] = acc;

        auto blockEPrefix = [&] (int t, int n) -> double
        {
            if (n <= 0) return 0.0;
            const int a = std::clamp (t, 0, L + 1);
            const int b = std::clamp (t + n, 0, L + 1);
            if (b <= a) return 0.0;
            const double diff = dd2Pref[static_cast<size_t> (b)] - dd2Pref[static_cast<size_t> (a)];
            return diff > 0.0 ? diff : 0.0;
        };

        auto steepest = [&] (auto&& bE, int lo, int hi, int step, int len, int back) -> int
        {
            int best = lo;
            double bv = -1.0;
            for (int t = lo; t <= hi; t += step)
            {
                const double a = bE (t, len);
                const double b = bE (t - back, back) / static_cast<double> (back) * static_cast<double> (len);
                const double r = a / (b + 1e-12 * len + 1e-3 * a);
                if (r > bv) { bv = r; best = t; }
            }
            return best;
        };

        for (int center : { 1920, 8640, 15360, 256, L - 64 })
        {
            const int lo = std::max (1, center - 512);
            const int hi = std::min (L - 32, center + 512);
            const int tDirect = steepest (blockEDirect, lo, hi, 32, 32, 256);
            const int tPrefix = steepest (blockEPrefix, lo, hi, 32, 32, 256);
            check (tDirect == tPrefix, "P14c: coarse steepest onset matches direct reference bit-for-bit");

            const int tDirectFine = steepest (blockEDirect, std::max (1, tDirect - 32), std::min (L - 16, tDirect + 32), 4, 16, 128);
            const int tPrefixFine = steepest (blockEPrefix, std::max (1, tPrefix - 32), std::min (L - 16, tPrefix + 32), 4, 16, 128);
            check (tDirectFine == tPrefixFine, "P14c: fine steepest onset matches direct reference bit-for-bit");
        }
    }

    // P14b: Stretch determinism across limit=1 vs limit=4 and time=0.5/1.0/2.0 with pitch & formant.
    for (double timeRatio : { 0.5, 1.0, 2.0 })
    {
        xg::StretchOptions opts;
        opts.time = timeRatio;
        opts.pitch = 1.25;
        opts.formant = true;

        xg::StretchResult r1, r4;
        {
            xg::OfflinePool::ScopedConcurrencyLimit g1 (xg::OfflinePool::global(), 1);
            r1 = xg::stretchHybrid (chs, 48000.0, opts);
        }
        {
            xg::OfflinePool::ScopedConcurrencyLimit g4 (xg::OfflinePool::global(), 4);
            r4 = xg::stretchHybrid (chs, 48000.0, opts);
        }
        check (! r1.cancelled && ! r4.cancelled, "P14b: stretchHybrid succeeds at limit=1 and limit=4");
        check (r1.channels == r4.channels, "P14b: stretchHybrid output bit-identical across limit=1 vs limit=4");
        for (const auto& ch : r1.channels)
            for (float s : ch)
                check (std::isfinite (s), "P14b: stretchHybrid samples are finite");
    }

    // P14b: Morph scratch hoist determinism across limit=1 vs limit=4.
    {
        xg::MorphRequest req;
        req.b = 16384;
        req.channels = 2;
        req.frames = 5 + req.b / 512;
        req.excerpt = chs;
        req.excerpt[0].resize (16384);
        req.excerpt[1].resize (16384);
        req.opts.bass = true;
        req.opts.highBand = true;
        req.opts.formantLock = true;
        req.opts.stn = true;
        auto& dx = req.fields[static_cast<size_t> (xg::MorphFieldId::Dx)];
        dx.assign (2, std::vector<float> (static_cast<size_t> (req.frames * xg::kMorphRows), 0.42f));

        xg::MorphResult m1, m4;
        {
            xg::OfflinePool::ScopedConcurrencyLimit g1 (xg::OfflinePool::global(), 1);
            m1 = xg::renderMorph2D (req);
        }
        {
            xg::OfflinePool::ScopedConcurrencyLimit g4 (xg::OfflinePool::global(), 4);
            m4 = xg::renderMorph2D (req);
        }
        check (! m1.cancelled && ! m4.cancelled && m1.nonFinite == 0 && m4.nonFinite == 0,
               "P14b: renderMorph2D succeeds with zero non-finite values");
        check (m1.channels == m4.channels, "P14b: renderMorph2D output bit-identical across limit=1 vs limit=4");
    }
}

// ============================================================================
// P15.1: Shared strict RFC 8259 JSON parser & Base64 decoders
// ============================================================================
void testJsonAndBase64()
{
    TestNode root;
    // Valid batch with escapes, surrogate pair U+1F600 (😀), and \u0001t tag.
    const std::string validJson =
        R"({"op":"batch","tag":"\u0001t","emoji":"\uD83D\uDE00","esc":"a\nb\tc\"\\\/","arr":[1,-2.5e2,true,false,null]})";
    check (xg::json::parse (validJson, root), "P15.1: valid JSON parses");
    check (root.t == TestNode::T::Obj, "P15.1: root is object");
    check (root.get ("tag") && root.get ("tag")->s == std::string ("\x01t", 2),
           "P15.1: \\u0001t tagged string preserved verbatim");
    check (root.get ("emoji") && root.get ("emoji")->s == std::string ("\xF0\x9F\x98\x80", 4),
           "P15.1: UTF-16 surrogate pair decodes to exact 4-byte UTF-8");
    check (root.get ("esc") && root.get ("esc")->s == "a\nb\tc\"\\/", "P15.1: standard escapes decoded");
    check (root.get ("arr") && root.get ("arr")->a.size() == 5 && root.get ("arr")->a[1].n == -250.0,
           "P15.1: array & scientific notation numbers parsed");

    // Rejections required by RFC 8259 & security boundaries
    TestNode bad;
    check (! xg::json::parse (R"("\u123G")", bad), "P15.1: rejects invalid 4-hex escape");
    check (! xg::json::parse (R"("\uD800")", bad), "P15.1: rejects lone high surrogate");
    check (! xg::json::parse (R"("\uDC00")", bad), "P15.1: rejects lone low surrogate");
    check (! xg::json::parse (R"("\uD83D\u0041")", bad), "P15.1: rejects high surrogate followed by non-low surrogate");
    check (! xg::json::parse ("\"raw\nnewline\"", bad), "P15.1: rejects unescaped control character < 0x20");
    check (! xg::json::parse ("[] trailing", bad), "P15.1: rejects trailing non-whitespace garbage");
    check (! xg::json::parse ("NaN", bad), "P15.1: rejects NaN");
    check (! xg::json::parse ("0x10", bad), "P15.1: rejects hex literal");
    check (! xg::json::parse ("+1", bad), "P15.1: rejects leading plus sign");
    check (! xg::json::parse ("01", bad), "P15.1: rejects leading zero number");
    check (! xg::json::parse (".5", bad), "P15.1: rejects leading dot number");
    check (! xg::json::parse ("1e9999", bad), "P15.1: rejects infinite overflow number");

    // Depth limit > 64 rejection
    std::string deep (70, '[');
    deep.append (70, ']');
    check (! xg::json::parse (deep, bad), "P15.1: rejects nesting deeper than maxDepth=64");

    // Size limit rejection
    xg::json::ParseOptions smallOpts;
    smallOpts.maxBytes = 8;
    check (! xg::json::parse ("{\"a\":12345}", bad, smallOpts), "P15.1: rejects payload exceeding maxBytes");

    // Base64 decoders: allocating vs zero-alloc RT exact
    const std::string b64 = "SGVsbG8sIFhlbiE="; // "Hello, Xen!" (11 bytes)
    const auto decoded = xg::json::decodeBase64 (b64);
    check (decoded.size() == 11 && std::string (decoded.begin(), decoded.end()) == "Hello, Xen!",
           "P15.1: decodeBase64 decodes variable payload");

    uint8_t buf[16];
    std::fill (std::begin (buf), std::end (buf), static_cast<uint8_t> (0xAA));
    check (xg::json::decodeBase64Exact (b64, buf, 11), "P15.1: decodeBase64Exact succeeds on exact length");
    check (std::string (reinterpret_cast<char*> (buf), 11) == "Hello, Xen!", "P15.1: decodeBase64Exact bytes match");
    check (buf[11] == 0xAA, "P15.1: decodeBase64Exact does not write past expectedBytes");
    check (! xg::json::decodeBase64Exact (b64, buf, 12), "P15.1: decodeBase64Exact rejects underflow");
    std::fill (std::begin (buf), std::end (buf), static_cast<uint8_t> (0x55));
    check (! xg::json::decodeBase64Exact (b64, buf, 8), "P15.1: decodeBase64Exact rejects overflow");
    check (buf[8] == 0x55, "P15.1: decodeBase64Exact overflow leaves sentinel byte intact");
}

// ============================================================================
// P15.2: Shared immutable FftPlan vs O(N^2) DFT & spectrogram parity
// ============================================================================
void testFftPlanAndSpectrogram()
{
    for (int N : { 64, 512, 1024 })
    {
        const xg::FftPlan plan (N);
        check (plan.valid() && plan.n == N, "P15.2: FftPlan valid for power-of-two size");

        const auto verifyAgainstDft = [&] (const std::vector<double>& xRe, const std::vector<double>& xIm, const char* label)
        {
            std::vector<double> re = xRe, im = xIm;
            plan.forward (re.data(), im.data());

            double maxErr = 0.0;
            for (int k = 0; k < N; ++k)
            {
                double refRe = 0.0, refIm = 0.0;
                for (int j = 0; j < N; ++j)
                {
                    const double ang = -kTau * static_cast<double> (j * k) / static_cast<double> (N);
                    const double c = std::cos (ang), s = std::sin (ang);
                    refRe += xRe[static_cast<size_t> (j)] * c - xIm[static_cast<size_t> (j)] * s;
                    refIm += xRe[static_cast<size_t> (j)] * s + xIm[static_cast<size_t> (j)] * c;
                }
                maxErr = std::max (maxErr, std::hypot (re[static_cast<size_t> (k)] - refRe,
                                                       im[static_cast<size_t> (k)] - refIm));
            }
            check (maxErr < 1e-10, label);
        };

        std::vector<double> z (static_cast<size_t> (N), 0.0);
        // 1. Silence
        verifyAgainstDft (z, z, "P15.2: FftPlan matches DFT on silence");
        // 2. Impulse
        std::vector<double> imp = z; imp[0] = 1.0;
        verifyAgainstDft (imp, z, "P15.2: FftPlan matches DFT on impulse");
        // 3. DC
        std::vector<double> dc (static_cast<size_t> (N), 0.75);
        verifyAgainstDft (dc, z, "P15.2: FftPlan matches DFT on DC");
        // 4. Nyquist
        std::vector<double> nyq (static_cast<size_t> (N), 0.0);
        for (int i = 0; i < N; ++i) nyq[static_cast<size_t> (i)] = (i & 1) ? -1.0 : 1.0;
        verifyAgainstDft (nyq, z, "P15.2: FftPlan matches DFT on Nyquist");
        // 5. Off-bin sine
        std::vector<double> sine (static_cast<size_t> (N), 0.0);
        for (int i = 0; i < N; ++i) sine[static_cast<size_t> (i)] = std::sin (kTau * 7.37 * i / N);
        verifyAgainstDft (sine, z, "P15.2: FftPlan matches DFT on off-bin sine");
        // 6. Deterministic white noise (complex)
        std::vector<double> nRe (static_cast<size_t> (N)), nIm (static_cast<size_t> (N));
        uint32_t st = 0x99887766u + static_cast<uint32_t> (N);
        for (int i = 0; i < N; ++i)
        {
            st = st * 1664525u + 1013904223u;
            nRe[static_cast<size_t> (i)] = (static_cast<double> (st) / 4294967296.0) * 2.0 - 1.0;
            st = st * 1664525u + 1013904223u;
            nIm[static_cast<size_t> (i)] = (static_cast<double> (st) / 4294967296.0) * 2.0 - 1.0;
        }
        verifyAgainstDft (nRe, nIm, "P15.2: FftPlan matches DFT on complex white noise");
    }

    // Reject non-power-of-two
    check (! xg::FftPlan (100).valid(), "P15.2: FftPlan rejects non-power-of-two size");

    // Spectrogram determinism across limit=1 vs limit=4 and stereo lane 0 == mono
    xg::SpectrogramRequest req;
    req.channels = 2; req.fftSize = 1024; req.pcmLen = 8192; req.span = 8192;
    req.width = 64; req.laneH = 32; req.height = 64;
    req.pcm = { makeHarmonicTone (8192, 48000.0, 440.0), makeDeterministicNoise (8192, 0.2) };

    xg::SpectrogramResult s1, s4;
    {
        xg::OfflinePool::ScopedConcurrencyLimit g1 (xg::OfflinePool::global(), 1);
        s1 = xg::computeSpectrogramNative (req);
    }
    {
        xg::OfflinePool::ScopedConcurrencyLimit g4 (xg::OfflinePool::global(), 4);
        s4 = xg::computeSpectrogramNative (req);
    }
    check (s1.ok && s4.ok && s1.levels == s4.levels, "P15.2: spectrogram bit-identical across limit=1 vs limit=4");

    req.channels = 1; req.height = 32; req.pcm.resize (1);
    const auto mono = xg::computeSpectrogramNative (req);
    check (mono.ok && std::equal (mono.levels.begin(), mono.levels.end(), s1.levels.begin()),
           "P15.2: stereo spectrogram lane 0 matches mono bit-for-bit");
}

// ============================================================================
// P16: Native Donor Analysis Frozen Fixtures & Phasor Recursion Drift
// ============================================================================
void testDonorAnalysisFixturesAndPhasorDrift()
{
    constexpr double sr = 48000.0;
    constexpr int len = 24000; // 0.5 s

    // Fixture 1: Tuned 220 Hz harmonic tone
    {
        xg::TimbreRequest req;
        req.sampleRate = sr; req.channels = 1; req.length = len; req.hiRes = false;
        req.excerpt = { makeHarmonicTone (len, sr, 220.0) };
        const auto res = xg::analyzeDonorBodyNative (req);
        check (res.ok && res.frameCount > 10, "P16: tuned 220 Hz tone succeeds");
        check (std::abs (res.referenceHz - 220.0) < 2.0, "P16: tuned 220 Hz referenceHz within 2 Hz");
        TestNode doc;
        check (xg::json::parse (res.json, doc), "P16: tuned tone JSON parses strictly under xg_json");
        check (doc.get ("voicedFrameRatio") && doc.get ("voicedFrameRatio")->n > 0.85,
               "P16: tuned tone has high voicedFrameRatio");
        check (doc.get ("unexplainedEnergyRatio") && doc.get ("unexplainedEnergyRatio")->n < 0.25,
               "P16: tuned tone has low unexplainedEnergyRatio");
    }

    // Fixture 2: Microtonal off-bin 267.37 Hz tone
    {
        xg::TimbreRequest req;
        req.sampleRate = sr; req.channels = 1; req.length = len; req.hiRes = false;
        req.excerpt = { makeHarmonicTone (len, sr, 267.37) };
        const auto res = xg::analyzeDonorBodyNative (req);
        check (res.ok && res.frameCount > 10, "P16: microtonal 267.37 Hz tone succeeds");
        check (std::abs (res.referenceHz - 267.37) < 2.5, "P16: microtonal referenceHz accurate");
    }

    // Fixture 3: Percussive transient burst
    {
        xg::TimbreRequest req;
        req.sampleRate = sr; req.channels = 1; req.length = len; req.hiRes = false;
        req.excerpt = { makeTransientBurst (len, sr) };
        const auto res = xg::analyzeDonorBodyNative (req);
        check (res.ok && res.frameCount >= 1, "P16: transient burst analyzes without error");
        TestNode doc;
        check (xg::json::parse (res.json, doc), "P16: transient JSON parses strictly");
    }

    // Fixture 4: Broadband noise
    {
        xg::TimbreRequest req;
        req.sampleRate = sr; req.channels = 1; req.length = len; req.hiRes = false;
        req.excerpt = { makeDeterministicNoise (len, 0.3) };
        const auto res = xg::analyzeDonorBodyNative (req);
        check (res.ok && res.frameCount > 5, "P16: broadband noise analyzes cleanly");
        TestNode doc;
        check (xg::json::parse (res.json, doc), "P16: noise JSON parses strictly");
        check (doc.get ("voicedFrameRatio") && doc.get ("voicedFrameRatio")->n < 0.25,
               "P16: broadband noise has low voicedFrameRatio");
    }

    // Fixture 5: Silence (must reject cleanly, threshold NOT lowered)
    {
        xg::TimbreRequest req;
        req.sampleRate = sr; req.channels = 1; req.length = len; req.hiRes = false;
        req.excerpt = { std::vector<float> (static_cast<size_t> (len), 0.0f) };
        const auto res = xg::analyzeDonorBodyNative (req);
        check (! res.ok && ! res.error.empty(), "P16: silence cleanly returns error");
    }

    // Fixture 6: Unequal stereo (right channel 4x louder -> sourceChannelIndex == 1)
    {
        xg::TimbreRequest req;
        req.sampleRate = sr; req.channels = 2; req.length = len; req.hiRes = false;
        req.excerpt = { makeHarmonicTone (len, sr, 220.0, 0.1), makeHarmonicTone (len, sr, 330.0, 0.45) };
        const auto res = xg::analyzeDonorBodyNative (req);
        check (res.ok && std::abs (res.referenceHz - 330.0) < 3.0, "P16: unequal stereo tracks louder right channel (330 Hz)");
        TestNode doc;
        check (xg::json::parse (res.json, doc), "P16: unequal stereo JSON parses");
        check (doc.get ("sourceChannelIndex") && static_cast<int> (doc.get ("sourceChannelIndex")->n) == 1,
               "P16: unequal stereo selects sourceChannelIndex == 1");
    }

    // Phasor recursion drift measurement at 48 kHz (windowSize=4320) and 192 kHz (windowSize=17280)
    // Verifies float64 incremental phasor step vs direct std::cos/std::sin has negligible amplitude/phase drift.
    for (const auto& cfg : std::vector<std::pair<double, int>> { { 48000.0, 4320 }, { 192000.0, 17280 } })
    {
        const double testSr = cfg.first;
        const int winSize = cfg.second;
        double maxAmpDrift = 0.0;
        double maxRadiusDrift = 0.0;
        const double f0 = 267.37;
        for (int h : { 1, 7, 31, 64, 128, 256 })
        {
            if (h * f0 >= testSr * 0.47) continue;
            const double omega = kTau * f0 * h / testSr;
            const double stepC = std::cos (omega);
            const double stepS = std::sin (omega);
            double oc = 1.0, os = 0.0;
            for (int i = 0; i < winSize; ++i)
            {
                if (i == winSize - 1 || (i % 1024 == 0))
                {
                    const double refC = std::cos (omega * i);
                    const double refS = std::sin (omega * i);
                    maxAmpDrift = std::max (maxAmpDrift, std::hypot (oc - refC, os - refS));
                    maxRadiusDrift = std::max (maxRadiusDrift, std::abs (std::hypot (oc, os) - 1.0));
                }
                const double nc = oc * stepC - os * stepS;
                os = os * stepC + oc * stepS;
                oc = nc;
            }
        }
        check (maxAmpDrift < 1e-8 && maxRadiusDrift < 1e-10,
               "P16: float64 phasor recursion drift stays below 1e-8 across 48 kHz & 192 kHz windows");
    }
}
} // namespace

int main()
{
    testOfflinePoolIsolated();
    testGlobalPoolAcrossAllFiveKernels();
    testStretchAndMorphDeterminismAndPrefixSum();
    testJsonAndBase64();
    testFftPlanAndSpectrogram();
    testDonorAnalysisFixturesAndPhasorDrift();
    std::cout << "All " << gChecks << " P14-P16 offline budget & protocol checks passed\n";
    return 0;
}
