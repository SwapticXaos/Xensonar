#include "xg_morph.h"
#include "xg_fft.h"
#include "xg_offline_pool.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <limits>
#include <unordered_map>
#include <utility>
#include <vector>

namespace xg
{
namespace
{

constexpr double kPi      = 3.14159265358979323846;
constexpr double kTau     = 2.0 * kPi;
constexpr double kInvTau  = 1.0 / kTau;
constexpr int    kRows    = kMorphRows;
constexpr double kMinHz   = 30.0;
constexpr int    kTaper   = 2;
constexpr int    kLobe    = 4;
constexpr double kBassFc  = 400.0;
constexpr double kBassW   = 300.0;
constexpr double kHighFc  = 4500.0;
constexpr double kHighW   = 2000.0;
constexpr double kMaxBandSec = 60.0;

inline double clampD (double x, double a, double b) noexcept { return ! std::isfinite (x) ? a : (x < a ? a : (x > b ? b : x)); }
inline int    clampI (int x, int a, int b) noexcept { return x < a ? a : (x > b ? b : x); }
inline double wrapRad (double x) noexcept { return x - kTau * std::round (x * kInvTau); }

inline double hashU (int m, int k, int c) noexcept
{
    // Match the JS hash's modulo-2^32 arithmetic, including the STN seed c = 31.
    uint32_t h = static_cast<uint32_t> (m) * 73856093u
               ^ static_cast<uint32_t> (k) * 19349663u
               ^ static_cast<uint32_t> (c) * 83492791u;
    h = (h ^ (h >> 15)) * 2246822507u;
    h = (h ^ (h >> 13)) * 3266489909u;
    return static_cast<double> (h ^ (h >> 16)) / 4294967296.0;
}

inline size_t fid (MorphFieldId id) noexcept { return static_cast<size_t> (id); }

inline float fieldDefault (MorphFieldId id) noexcept
{
    return id == MorphFieldId::Gain ? 1.0f : 0.0f;
}

inline double maxHzFor (double sr) noexcept
{
    return std::min (20000.0, sr * 0.5 * 0.98);
}

inline double hzToU (double hz, double sr) noexcept
{
    return std::log (hz / kMinHz) / std::log (maxHzFor (sr) / kMinHz);
}

// P15.2: Uses shared immutable xg::FftPlan from xg_fft.h.

struct Axis
{
    double top = 0.0;
    double span = 1.0;
    double binHz = 1.0;
    int    envW = 2;
    std::vector<double> u, row, rowF, rowKfFrac;
    std::vector<int>    rowIdx, row0, row1, rowK0;

    Axis (int N, double sr)
    {
        const int K = N / 2 + 1;
        top = maxHzFor (sr);
        span = std::log (top / kMinHz);
        binHz = sr / static_cast<double> (N);
        u.resize (static_cast<size_t> (K));
        row.resize (static_cast<size_t> (K));
        rowF.resize (static_cast<size_t> (K));
        rowIdx.resize (static_cast<size_t> (K));
        row0.resize (static_cast<size_t> (K));
        row1.resize (static_cast<size_t> (K));
        for (int k = 0; k < K; ++k)
        {
            u[static_cast<size_t> (k)] = k > 0 ? std::log (static_cast<double> (k) * binHz / kMinHz) / span
                                               : -std::numeric_limits<double>::infinity();
            const double rp = clampD (u[static_cast<size_t> (k)], 0.0, 1.0) * static_cast<double> (kRows - 1);
            const int r0 = static_cast<int> (rp);
            row[static_cast<size_t> (k)] = rp;
            rowIdx[static_cast<size_t> (k)] = static_cast<int> (std::lround (rp));
            row0[static_cast<size_t> (k)] = r0;
            row1[static_cast<size_t> (k)] = r0 < kRows - 1 ? r0 + 1 : r0;
            rowF[static_cast<size_t> (k)] = rp - static_cast<double> (r0);
        }
        rowK0.resize (kRows);
        rowKfFrac.resize (kRows);
        for (int r = 0; r < kRows; ++r)
        {
            const double kf = kMinHz * std::exp (static_cast<double> (r) / static_cast<double> (kRows - 1) * span) / binHz;
            const int k0 = static_cast<int> (std::floor (kf));
            rowK0[static_cast<size_t> (r)] = k0;
            rowKfFrac[static_cast<size_t> (r)] = kf - static_cast<double> (k0);
        }
        envW = std::max (2, static_cast<int> (std::lround (static_cast<double> (kRows - 1) * (std::log (2.0) / 6.0) / span)));
    }
};

struct Layout
{
    int a = 0, b = 0, first = 0, frames = 0, inFirst = 0, inLast = 0;
};

bool validMorphRange (int a, int b, int excerptStart) noexcept
{
    constexpr int64_t padding = 32768; // Covers both supplemental STFT bands and their end windows.
    constexpr int64_t min = INT32_MIN + padding, max = INT32_MAX - padding;
    return a >= min && b <= max && b > a && (int64_t) b - a <= 48000 * 600
        && (int64_t) a - excerptStart >= min && (int64_t) b - excerptStart <= max;
}

Layout makeLayout (int a, int b, int N, int HOP) noexcept
{
    Layout l;
    l.a = a;
    l.b = b;
    l.first = a - N;
    l.frames = static_cast<int> (std::ceil (static_cast<double> (b - l.first) / static_cast<double> (HOP))) + 1;
    l.inFirst = static_cast<int> (std::ceil (static_cast<double> (a - l.first) / static_cast<double> (HOP)));
    l.inLast = static_cast<int> (std::floor (static_cast<double> (b - N - l.first) / static_cast<double> (HOP)));
    return l;
}

inline double taperOf (const Layout& lay, int m) noexcept
{
    if (m < lay.inFirst || m > lay.inLast) return 0.0;
    const int d = std::min (m - lay.inFirst + 1, lay.inLast - m + 1);
    return clampD (static_cast<double> (d) / static_cast<double> (kTaper + 1), 0.0, 1.0);
}

struct Analysis
{
    int N = 2048;
    int HOP = 512;
    int K = 1025;
    int channels = 1;
    double sampleRate = 48000.0;
    Layout lay;
    std::vector<double> win;
    FftPlan fftPlan;
    Axis ax;
    struct ChanSpec { std::vector<float> re, im; };
    std::vector<ChanSpec> spec;
    int excerptStart = 0;
    const std::vector<std::vector<float>>* excerpt = nullptr;

    Analysis (int n, int hop, double sr, int c, Layout l)
        : N (n), HOP (hop), K (n / 2 + 1), channels (c), sampleRate (sr), lay (l),
          win (static_cast<size_t> (n)), fftPlan (n), ax (n, sr), spec (static_cast<size_t> (c))
    {
        for (int i = 0; i < N; ++i)
            win[static_cast<size_t> (i)] = 0.5 - 0.5 * std::cos (kTau * static_cast<double> (i) / static_cast<double> (N));
        const size_t total = static_cast<size_t> (lay.frames) * static_cast<size_t> (K);
        for (int ch = 0; ch < channels; ++ch)
        {
            spec[static_cast<size_t> (ch)].re.resize (total, 0.0f);
            spec[static_cast<size_t> (ch)].im.resize (total, 0.0f);
        }
    }
};

Analysis analyzeParallel (const std::vector<std::vector<float>>& excerpt, int excerptStart,
                          double sr, int a, int b, int N, int HOP)
{
    const int C = std::min (2, static_cast<int> (excerpt.size()));
    const Layout lay = makeLayout (a, b, N, HOP);
    Analysis an (N, HOP, sr, C, lay);
    an.excerptStart = excerptStart;
    an.excerpt = &excerpt;

    const int M = lay.frames;
    const int K = an.K;
    const int len = static_cast<int> (excerpt[0].size());
    const float* L = excerpt[0].data();
    const float* R = (C > 1 && excerpt[1].size() == excerpt[0].size()) ? excerpt[1].data() : nullptr;

    auto runChunk = [&] (int mStart, int mEnd)
    {
        std::vector<double> re (static_cast<size_t> (N));
        std::vector<double> im (static_cast<size_t> (N));
        float* lRe = an.spec[0].re.data();
        float* lIm = an.spec[0].im.data();
        float* rRe = R ? an.spec[1].re.data() : nullptr;
        float* rIm = R ? an.spec[1].im.data() : nullptr;
        const double* w = an.win.data();

        for (int m = mStart; m < mEnd; ++m)
        {
            const int s0 = lay.first + m * HOP - excerptStart;
            for (int i = 0; i < N; ++i)
            {
                const int t = s0 + i;
                const bool ok = (t >= 0 && t < len);
                re[static_cast<size_t> (i)] = ok ? static_cast<double> (L[t]) * w[i] : 0.0;
                im[static_cast<size_t> (i)] = (ok && R) ? static_cast<double> (R[t]) * w[i] : 0.0;
            }
            an.fftPlan.run (re.data(), im.data());
            const size_t o = static_cast<size_t> (m) * static_cast<size_t> (K);
            for (int k = 0; k < K; ++k)
            {
                const int j = (N - k) & (N - 1);
                const double zr = re[static_cast<size_t> (k)], zi = im[static_cast<size_t> (k)];
                const double wr = re[static_cast<size_t> (j)], wi = im[static_cast<size_t> (j)];
                lRe[o + static_cast<size_t> (k)] = static_cast<float> ((zr + wr) * 0.5);
                lIm[o + static_cast<size_t> (k)] = static_cast<float> ((zi - wi) * 0.5);
                if (R)
                {
                    rRe[o + static_cast<size_t> (k)] = static_cast<float> ((zi + wi) * 0.5);
                    rIm[o + static_cast<size_t> (k)] = static_cast<float> (-(zr - wr) * 0.5);
                }
            }
        }
    };

    const size_t poolLimit = OfflinePool::global().concurrencyLimit();
    const int threads = (M >= 48 && poolLimit > 1)
        ? static_cast<int> (std::min<size_t> (poolLimit, static_cast<size_t> (M / 24)))
        : 1;
    const int step = (M + threads - 1) / threads;
    const int numChunks = (M + step - 1) / step;
    OfflinePool::global().parallelFor (numChunks, OfflinePriority::Export,
                                       [&] (int t)
                                       {
                                           const int s = t * step;
                                           const int e = std::min (M, s + step);
                                           if (s < e) runChunk (s, e);
                                       });
    return an;
}

std::vector<uint8_t> computeFrameRise (const Analysis& an)
{
    const int M = an.lay.frames;
    const int K = an.K;
    const int C = an.channels;
    std::vector<double> E (static_cast<size_t> (M), 0.0);
    double mx = 0.0;
    for (int m = 0; m < M; ++m)
    {
        const size_t o = static_cast<size_t> (m) * static_cast<size_t> (K);
        double e = 0.0;
        for (int c = 0; c < C; ++c)
        {
            const float* r = an.spec[static_cast<size_t> (c)].re.data();
            const float* im = an.spec[static_cast<size_t> (c)].im.data();
            for (int k = 1; k < K; ++k)
            {
                const double rv = r[o + static_cast<size_t> (k)];
                const double iv = im[o + static_cast<size_t> (k)];
                e += (rv * rv + iv * iv) * static_cast<double> (k);
            }
        }
        E[static_cast<size_t> (m)] = e;
        if (e > mx) mx = e;
    }
    std::vector<uint8_t> R (static_cast<size_t> (M), 0);
    for (int m = 4; m < M; ++m)
    {
        const bool up = (E[static_cast<size_t> (m)] > 4.0 * E[static_cast<size_t> (m - 4)] && E[static_cast<size_t> (m)] > mx * 1e-8);
        R[static_cast<size_t> (m)] = (up && (E[static_cast<size_t> (m)] > 2.5 * E[static_cast<size_t> (m - 1)]
                                             || (R[static_cast<size_t> (m - 1)] && E[static_cast<size_t> (m)] >= E[static_cast<size_t> (m - 1)])))
                                     ? 1u : 0u;
    }
    return R;
}

struct EnvScratch
{
    std::array<double, kRows> raw{};
    std::array<double, kRows> tmp{};
    std::array<double, kRows + 1> cs{};
    std::array<int, kRows> dq{};

    void compute (const double* mag, int K, const Axis& ax, double* out) noexcept
    {
        raw.fill (-1e9);
        for (int k = 1; k < K - 1; ++k)
        {
            const double uk = ax.u[static_cast<size_t> (k)];
            if (uk < 0.0 || uk > 1.0) continue;
            const int r = ax.rowIdx[static_cast<size_t> (k)];
            if (mag[k] > raw[static_cast<size_t> (r)])
                raw[static_cast<size_t> (r)] = mag[k];
        }
        for (int r = 0; r < kRows; ++r)
        {
            const int k0 = ax.rowK0[static_cast<size_t> (r)];
            if (k0 >= 1 && k0 < K - 1)
            {
                const double fr = ax.rowKfFrac[static_cast<size_t> (r)];
                const double v = mag[k0] * (1.0 - fr) + mag[k0 + 1] * fr;
                if (v > raw[static_cast<size_t> (r)])
                    raw[static_cast<size_t> (r)] = v;
            }
            const double rv = raw[static_cast<size_t> (r)];
            raw[static_cast<size_t> (r)] = std::log (rv > 1e-9 ? rv : 1e-9);
        }
        const int w = ax.envW;
        int head = 0, tail = 0;
        for (int j = 0; j <= w && j < kRows; ++j)
        {
            const double v = raw[static_cast<size_t> (j)];
            while (tail > head && raw[static_cast<size_t> (dq[static_cast<size_t> (tail - 1)])] <= v) --tail;
            dq[static_cast<size_t> (tail++)] = j;
        }
        for (int r = 0; r < kRows; ++r)
        {
            const int add = r + w;
            if (add > w && add < kRows)
            {
                const double v = raw[static_cast<size_t> (add)];
                while (tail > head && raw[static_cast<size_t> (dq[static_cast<size_t> (tail - 1)])] <= v) --tail;
                dq[static_cast<size_t> (tail++)] = add;
            }
            if (dq[static_cast<size_t> (head)] < r - w) ++head;
            tmp[static_cast<size_t> (r)] = raw[static_cast<size_t> (dq[static_cast<size_t> (head)])];
        }
        cs[0] = 0.0;
        for (int r = 0; r < kRows; ++r)
            cs[static_cast<size_t> (r + 1)] = cs[static_cast<size_t> (r)] + tmp[static_cast<size_t> (r)];
        for (int r = 0; r < kRows; ++r)
        {
            const int lo = r > w ? r - w : 0;
            const int hi = r + w < kRows - 1 ? r + w : kRows - 1;
            out[r] = (cs[static_cast<size_t> (hi + 1)] - cs[static_cast<size_t> (lo)]) / static_cast<double> (hi - lo + 1);
        }
    }
};

using FieldTable = std::array<std::vector<std::vector<float>>, kMorphFieldCount>;

inline bool hasField (const FieldTable& f, MorphFieldId id) noexcept
{
    const auto& v = f[fid (id)];
    return ! v.empty() && ! v[0].empty();
}

inline bool colActive (const std::vector<float>& arr, int m, float def) noexcept
{
    const size_t o = static_cast<size_t> (m) * kRows;
    const float* p = arr.data() + o;
    for (int r = 0; r < kRows; ++r)
        if (p[r] != def)
            return true;
    return false;
}

struct BandFilter
{
    std::vector<double> H;
    std::vector<float>  beta; // empty for diff passes
    double fc = 0.0;
    bool active = false;
};

struct PassParams
{
    MorphOptions opts;
    BandFilter hp;       // low-band cutout on 2048 main
    BandFilter lp;       // high-band cutout on 2048 main
    BandFilter diffBand; // 8192 low differential pass
    BandFilter diffHigh; // 512 high differential pass
    const std::vector<uint8_t>* externalRise = nullptr;
    std::function<bool (int c, int f8, int j8)> resetRef;
    std::function<double (int m)> tauOf;
    std::function<bool()> shouldCancel;
};

struct LayerState
{
    std::vector<int>     ovm, src, sf, lk, rz;
    std::vector<uint8_t> warped, was;
    std::vector<double>  ovp, ph, mag, om, yr, yi, de, dt, prevDt, ge, os, ks, rf;
    std::vector<double>  argNow, argPrev, lp, off;
    int haveNow = -1, havePrev = -1, lastM = -2;

    explicit LayerState (int K)
        : ovm (static_cast<size_t> (K), -9), src (static_cast<size_t> (K), -1), sf (static_cast<size_t> (K), 0),
          lk (static_cast<size_t> (K), 0), rz (static_cast<size_t> (K), -1000000000),
          warped (static_cast<size_t> (K), 0), was (static_cast<size_t> (K), 0),
          ovp (static_cast<size_t> (K), 0.0), ph (static_cast<size_t> (K), 0.0), mag (static_cast<size_t> (K), 0.0),
          om (static_cast<size_t> (K), 0.0), yr (static_cast<size_t> (K), 0.0), yi (static_cast<size_t> (K), 0.0),
          de (static_cast<size_t> (K), 0.0), dt (static_cast<size_t> (K), 0.0), prevDt (static_cast<size_t> (K), 0.0),
          ge (static_cast<size_t> (K), 1.0), os (static_cast<size_t> (K), 0.0), ks (static_cast<size_t> (K), 0.0),
          rf (static_cast<size_t> (K), 0.0), argNow (static_cast<size_t> (K), 0.0), argPrev (static_cast<size_t> (K), 0.0),
          lp (static_cast<size_t> (K), 0.0), off (static_cast<size_t> (K), 0.0)
    {}
};

// A small render-pass-local phase cache, indexed by source frame and frequency bin.
// The source spectrum is immutable while its frame index is valid. Virtual frame
// indices can be recycled during compaction, so invalidate the cache at that point.
#ifndef XG_MORPH_FORCE_UNCACHED_PHASE
struct SourcePhaseCache
{
    static constexpr int rows = 8;
    int bins;
    std::vector<int> frameTags;
    std::vector<double> values;
    explicit SourcePhaseCache (int k) : bins (k) {}
    void invalidate() noexcept { std::fill (frameTags.begin(), frameTags.end(), -1); }
    double get (int frame, int bin, const float* re, const float* im, size_t index)
    {
        if (frameTags.empty())
        {
            frameTags.assign (static_cast<size_t> (rows) * static_cast<size_t> (bins), -1);
            values.resize (frameTags.size());
        }
        const size_t slot = static_cast<size_t> (frame & (rows - 1)) * static_cast<size_t> (bins) + static_cast<size_t> (bin);
        if (frameTags[slot] != frame)
        {
            values[slot] = std::atan2 (static_cast<double> (im[index]), static_cast<double> (re[index]));
            frameTags[slot] = frame;
        }
        return values[slot];
    }
};
#endif

// Source-frame envelopes depend only on the immutable spectrum and Axis, not
// on a warp, output frame, or lift layer. Keep a bounded, per-channel cache
// in addition to the per-warp map; the latter still covers collisions.
#ifndef XG_MORPH_FORCE_UNCACHED_ENVELOPE
struct SourceEnvelopeCache
{
    static constexpr int rows = 64;
    struct Entry { int frame = -1; std::array<double, kRows> envelope{}; };
    std::vector<Entry> entries;
    void invalidate() noexcept { for (auto& e : entries) e.frame = -1; }
    const double* find (int f) const noexcept
    {
        if (entries.empty()) return nullptr;
        const auto& e = entries[static_cast<size_t> (f & (rows - 1))];
        return e.frame == f ? e.envelope.data() : nullptr;
    }
    void store (int f, const double* v)
    {
        if (entries.empty()) entries.resize (rows);
        auto& e = entries[static_cast<size_t> (f & (rows - 1))];
        std::copy_n (v, kRows, e.envelope.data());
        e.frame = f;
    }
};
#endif

MorphResult renderCorePass (const Analysis& an, const FieldTable& fields, const PassParams& pp)
{
    const int N = an.N;
    const int HOP = an.HOP;
    const int K = an.K;
    const int C = an.channels;
    const int M = an.lay.frames;
    const int len = an.lay.b - an.lay.a;
    const double sr = an.sampleRate;
    const Axis& ax = an.ax;

    MorphResult result;
    result.channels.assign (static_cast<size_t> (C), std::vector<float> (static_cast<size_t> (len), 0.0f));

    std::vector<uint8_t> localRise;
    const std::vector<uint8_t>* RISE = nullptr;
    if (pp.opts.onsetReset)
    {
        if (pp.externalRise != nullptr)
            RISE = pp.externalRise;
        else
        {
            localRise = computeFrameRise (an);
            RISE = &localRise;
        }
    }

    const int KL = pp.diffBand.active ? std::min (K, static_cast<int> (pp.diffBand.H.size()) + 16) : K;
    const int PK = pp.diffBand.active ? std::min (K, 4 * KL) : K;

    const bool useExc = (an.excerpt != nullptr && pp.opts.exactTime);
    const int QS = std::max (1, HOP / 8);
    const double cen0 = static_cast<double> (an.lay.first) + static_cast<double> (N) * 0.5;
    const int VK = PK;
    const int VMAX = useExc ? (std::max (16, std::min (1024, static_cast<int> (4000000 / std::max (1, VK * C)))) & ~1) : 0;
    const int VBUD = 32; // 4x JS original budget in native C++20 for silky Swirl/Radial/Expand/Pinch
    const int HQ = HOP / QS;

    std::vector<std::vector<float>> VRE (static_cast<size_t> (C));
    std::vector<std::vector<float>> VIM (static_cast<size_t> (C));
    if (VMAX > 0)
    {
        for (int c = 0; c < C; ++c)
        {
            VRE[static_cast<size_t> (c)].resize (static_cast<size_t> (VMAX) * static_cast<size_t> (VK), 0.0f);
            VIM[static_cast<size_t> (c)].resize (static_cast<size_t> (VMAX) * static_cast<size_t> (VK), 0.0f);
        }
    }
    std::vector<int> vReal (static_cast<size_t> (VMAX), 0);
    std::vector<int64_t> vKey (static_cast<size_t> (VMAX), 0);
    std::unordered_map<int64_t, int> vmap;
    vmap.reserve (static_cast<size_t> (VMAX * 2 + 16));
    std::vector<int64_t> vFrameKeys;
    vFrameKeys.reserve (64);
    int vUsed = 0, vNew = 0, vLastId = -1;
    bool haveVLast = false;
    int64_t vLastKey = 0;

    std::vector<double> fftRe (static_cast<size_t> (N));
    std::vector<double> fftIm (static_cast<size_t> (N));

    auto vAnalyse = [&] (double pos, int v)
    {
        const auto& ch = *an.excerpt;
        const float* L0 = ch[0].data();
        const float* R0 = (C > 1 && ch[1].size() == ch[0].size()) ? ch[1].data() : nullptr;
        const int len0 = static_cast<int> (ch[0].size());
        const int s0 = static_cast<int> (std::llround (pos - static_cast<double> (N) * 0.5)) - an.excerptStart;
        const double* w = an.win.data();
        for (int i = 0; i < N; ++i)
        {
            const int t = s0 + i;
            const bool ok = (t >= 0 && t < len0);
            fftRe[static_cast<size_t> (i)] = ok ? static_cast<double> (L0[t]) * w[i] : 0.0;
            fftIm[static_cast<size_t> (i)] = (ok && R0) ? static_cast<double> (R0[t]) * w[i] : 0.0;
        }
        an.fftPlan.run (fftRe.data(), fftIm.data());
        const size_t o = static_cast<size_t> (v) * static_cast<size_t> (VK);
        for (int k = 0; k < VK; ++k)
        {
            const int j = (N - k) & (N - 1);
            const double zr = fftRe[static_cast<size_t> (k)], zi = fftIm[static_cast<size_t> (k)];
            const double wr = fftRe[static_cast<size_t> (j)], wi = fftIm[static_cast<size_t> (j)];
            VRE[0][o + static_cast<size_t> (k)] = static_cast<float> ((zr + wr) * 0.5);
            VIM[0][o + static_cast<size_t> (k)] = static_cast<float> ((zi - wi) * 0.5);
            if (R0)
            {
                VRE[1][o + static_cast<size_t> (k)] = static_cast<float> ((zi + wi) * 0.5);
                VIM[1][o + static_cast<size_t> (k)] = static_cast<float> (-(zr - wr) * 0.5);
            }
        }
        vReal[static_cast<size_t> (v)] = clampI (static_cast<int> (std::lround ((pos - cen0) / static_cast<double> (HOP))), 0, M - 1);
    };

    auto pairA = [&] (int f) -> int
    {
        if (f < M) return f;
        auto it = vmap.find (vKey[static_cast<size_t> (f - M)] - HQ);
        return it != vmap.end() ? f : vReal[static_cast<size_t> (f - M)];
    };
    auto pairB = [&] (int f) -> int
    {
        if (f < M) return f - 1;
        auto it = vmap.find (vKey[static_cast<size_t> (f - M)] - HQ);
        return it != vmap.end() ? (M + it->second) : (vReal[static_cast<size_t> (f - M)] - 1);
    };
    auto realOf = [&] (int f) -> int
    {
        return f < M ? f : vReal[static_cast<size_t> (f - M)];
    };
    auto srcFrame = [&] (double pos) -> int
    {
        const double fi = (pos - cen0) / static_cast<double> (HOP);
        const int ri = clampI (static_cast<int> (std::lround (fi)), 0, M - 1);
        if (VMAX <= 0 || std::abs (fi - std::round (fi)) * static_cast<double> (HOP) < static_cast<double> (QS) * 0.5)
            return ri;
        const int64_t key = static_cast<int64_t> (std::llround (pos / static_cast<double> (QS)));
        if (haveVLast && key == vLastKey) return vLastId;
        int v = -1;
        auto it = vmap.find (key);
        if (it != vmap.end())
        {
            v = it->second;
        }
        else
        {
            if (vUsed + 1 > VMAX || vNew >= VBUD)
            {
                bool found = false;
                int64_t bk = 0;
                double bd = std::abs (fi - std::round (fi)) * static_cast<double> (HOP) / static_cast<double> (QS);
                for (int64_t q : vFrameKeys)
                {
                    const double d = static_cast<double> (std::abs (q - key));
                    if (d < bd) { bd = d; bk = q; found = true; }
                }
                return found ? (M + vmap[bk]) : ri;
            }
            v = vUsed++;
            vNew++;
            vAnalyse (static_cast<double> (key) * static_cast<double> (QS), v);
            vKey[static_cast<size_t> (v)] = key;
            vmap[key] = v;
        }
        if (std::find (vFrameKeys.begin(), vFrameKeys.end(), key) == vFrameKeys.end())
            vFrameKeys.push_back (key);
        haveVLast = true;
        vLastKey = key;
        vLastId = M + v;
        return vLastId;
    };

    const int NH = N / HOP + 1;
    const bool LOCK = (RISE != nullptr && pp.opts.attackLock);
    const bool ipd = (pp.opts.ipdLock && C == 2);
    const bool useStn = (pp.opts.stn && N <= 2048);
    const bool useFormant = pp.opts.formantLock;
    const bool crossFuse = pp.opts.crossFuse;

    std::vector<std::vector<double>> acc (static_cast<size_t> (C), std::vector<double> (static_cast<size_t> (len), 0.0));
    std::vector<double> wsum (static_cast<size_t> (len), 0.0);

    std::vector<LayerState> st;
    st.reserve (static_cast<size_t> (C));
    for (int c = 0; c < C; ++c) st.emplace_back (K);

    // Default neutral fields if gain/dy are omitted
    std::vector<float> defaultGain;
    std::vector<float> defaultZero;
    const size_t gridSize = static_cast<size_t> (M) * kRows;
    if (! hasField (fields, MorphFieldId::Gain))
        defaultGain.assign (gridSize, 1.0f);
    if (! hasField (fields, MorphFieldId::Dy))
        defaultZero.assign (gridSize, 0.0f);

    struct LiftSlot
    {
        MorphFieldId lxId, lyId, lgId;
        std::vector<LayerState> st;
    };
    static constexpr std::array<std::array<MorphFieldId, 3>, 4> kLiftIds {{
        {{ MorphFieldId::Lx,  MorphFieldId::Ly,  MorphFieldId::Lg  }},
        {{ MorphFieldId::Lx1, MorphFieldId::Ly1, MorphFieldId::Lg1 }},
        {{ MorphFieldId::Lx2, MorphFieldId::Ly2, MorphFieldId::Lg2 }},
        {{ MorphFieldId::Lx3, MorphFieldId::Ly3, MorphFieldId::Lg3 }},
    }};
    std::vector<LiftSlot> activeLifts;
    for (const auto& ids : kLiftIds)
    {
        if (! hasField (fields, ids[2])) continue;
        LiftSlot ls;
        ls.lxId = ids[0];
        ls.lyId = ids[1];
        ls.lgId = ids[2];
        ls.st.reserve (static_cast<size_t> (C));
        for (int c = 0; c < C; ++c) ls.st.emplace_back (K);
        activeLifts.push_back (std::move (ls));
    }

    EnvScratch envScratch;
    std::vector<double> stnPref (useStn ? static_cast<size_t> (K + 1) : 0, 0.0);
    std::vector<double> fmMag (useFormant ? static_cast<size_t> (K) : 0, 0.0);
    std::array<double, kRows> fmEnv{};
    std::vector<double> fuseBgMag (crossFuse ? static_cast<size_t> (K) : 0, 0.0);
    std::vector<double> fuseLyMag (crossFuse ? static_cast<size_t> (K) : 0, 0.0);
    std::array<double, kRows> fuseBgEnv{}, fuseLyEnv{};

    // P14b: Reusable per-pass scratch buffers hoisted out of warpLayer frame loop.
    std::vector<int> scratchPeaks;
    scratchPeaks.reserve (64);
    std::vector<int> scratchBound;
    scratchBound.reserve (64);
    std::vector<int> scratchCorr, scratchJp0, scratchFp0;
    std::vector<double> scratchPh0;
    std::unordered_map<int, std::pair<int, int>> scratchRegions;
    std::unordered_map<int, std::array<double, kRows>> scratchFmCache;

    auto envAt = [&] (const double* rows, int k) noexcept -> double
    {
        const double f = ax.rowF[static_cast<size_t> (k)];
        return rows[ax.row0[static_cast<size_t> (k)]] * (1.0 - f) + rows[ax.row1[static_cast<size_t> (k)]] * f;
    };

    auto phases = [&] (LayerState& S, const Analysis::ChanSpec& s, int m)
    {
        if (S.haveNow == m) return;
        if (S.haveNow == m - 1 && m > 0)
        {
            std::swap (S.argPrev, S.argNow);
            S.havePrev = m - 1;
        }
        else if (m > 0 && S.havePrev != m - 1)
        {
            const size_t o = static_cast<size_t> (m - 1) * static_cast<size_t> (K);
            for (int k = 0; k < PK; ++k)
                S.argPrev[static_cast<size_t> (k)] = std::atan2 (static_cast<double> (s.im[o + static_cast<size_t> (k)]),
                                                                 static_cast<double> (s.re[o + static_cast<size_t> (k)]));
            S.havePrev = m - 1;
        }
        const size_t o = static_cast<size_t> (m) * static_cast<size_t> (K);
        for (int k = 0; k < PK; ++k)
            S.argNow[static_cast<size_t> (k)] = std::atan2 (static_cast<double> (s.im[o + static_cast<size_t> (k)]),
                                                            static_cast<double> (s.re[o + static_cast<size_t> (k)]));
        S.haveNow = m;
    };

#ifndef XG_MORPH_FORCE_UNCACHED_PHASE
    std::array<SourcePhaseCache, 2> phaseCache { SourcePhaseCache (K), SourcePhaseCache (K) };
    auto sourcePhase = [&] (int c, int f, int j, const float* re, const float* im, size_t idx) -> double
    {
        return phaseCache[static_cast<size_t> (c)].get (f, j, re, im, idx);
    };
#else
    auto sourcePhase = [] (int, int, int, const float* re, const float* im, size_t idx) -> double
    {
        return std::atan2 (static_cast<double> (im[idx]), static_cast<double> (re[idx]));
    };
#endif

#ifndef XG_MORPH_FORCE_UNCACHED_ENVELOPE
    std::array<SourceEnvelopeCache, 2> envelopeCache;
#endif

    auto warpLayer = [&] (std::vector<LayerState>& SS, int c, int m, double tau, size_t fo, size_t mo,
                          const std::vector<float>& g, const std::vector<float>* dyPtr,
                          const std::vector<float>* dxPtr, const std::vector<float>* lvPtr,
                          bool mask, const std::vector<float>* pinPtr) -> bool
    {
        const auto& s = an.spec[static_cast<size_t> (c)];
        LayerState& S = SS[static_cast<size_t> (c)];
        bool fe = false;
        if (S.lastM != m - 1)
        {
            std::fill (S.warped.begin(), S.warped.end(), uint8_t (0));
            std::fill (S.prevDt.begin(), S.prevDt.end(), 0.0);
        }
        else
        {
            S.prevDt = S.dt;
        }
        S.lastM = m;

        const bool gAct = tau > 0.0 && (colActive (g, m, mask ? 0.0f : 1.0f) || (lvPtr != nullptr && colActive (*lvPtr, m, 0.0f)));
        const bool dyAct = tau > 0.0 && dyPtr != nullptr && colActive (*dyPtr, m, 0.0f);
        const bool dxAct = tau > 0.0 && dxPtr != nullptr && colActive (*dxPtr, m, 0.0f);
        const bool pinAct = ! mask && tau > 0.0 && pinPtr != nullptr && colActive (*pinPtr, m, 0.0f);

        auto geAt = [&] (int k) noexcept -> double
        {
            const double fr = ax.rowF[static_cast<size_t> (k)];
            const int r0 = ax.row0[static_cast<size_t> (k)];
            const int r1 = ax.row1[static_cast<size_t> (k)];
            const double gv = static_cast<double> (g[fo + static_cast<size_t> (r0)]) * (1.0 - fr)
                            + static_cast<double> (g[fo + static_cast<size_t> (r1)]) * fr;
            if (mask) return gv * tau;
            double ge = 1.0 + (gv - 1.0) * tau;
            if (lvPtr != nullptr)
            {
                const double lv = static_cast<double> ((*lvPtr)[fo + static_cast<size_t> (r0)]) * (1.0 - fr)
                                + static_cast<double> ((*lvPtr)[fo + static_cast<size_t> (r1)]) * fr;
                ge *= 1.0 - lv * tau;
            }
            return ge < 0.0 ? 0.0 : ge;
        };

        const float* vr = VMAX > 0 ? VRE[static_cast<size_t> (c)].data() : nullptr;
        const float* vi = VMAX > 0 ? VIM[static_cast<size_t> (c)].data() : nullptr;

        auto argAt = [&] (int f, int j) -> double
        {
            if (f >= M)
            {
                if (j >= VK) return 0.0;
                const size_t idx = static_cast<size_t> (f - M) * static_cast<size_t> (VK) + static_cast<size_t> (j);
                return sourcePhase (c, f, j, vr, vi, idx);
            }
            if (j >= PK)
            {
                const size_t idx = static_cast<size_t> (f) * static_cast<size_t> (K) + static_cast<size_t> (j);
                return sourcePhase (c, f, j, s.re.data(), s.im.data(), idx);
            }
            if (f == m) return S.argNow[static_cast<size_t> (j)];
            if (f == m - 1) return S.argPrev[static_cast<size_t> (j)];
            const size_t idx = static_cast<size_t> (f) * static_cast<size_t> (K) + static_cast<size_t> (j);
            return sourcePhase (c, f, j, s.re.data(), s.im.data(), idx);
        };
        auto magAt = [&] (int f, int j) noexcept -> double
        {
            if (f >= M)
            {
                if (j >= VK) return 0.0;
                const size_t idx = static_cast<size_t> (f - M) * static_cast<size_t> (VK) + static_cast<size_t> (j);
                const double rv = vr[idx], iv = vi[idx];
                return std::sqrt (rv * rv + iv * iv);
            }
            const size_t idx = static_cast<size_t> (f) * static_cast<size_t> (K) + static_cast<size_t> (j);
            const double rv = s.re[idx], iv = s.im[idx];
            return std::sqrt (rv * rv + iv * iv);
        };

        S.was = S.warped;
        std::fill (S.warped.begin(), S.warped.end(), uint8_t (0));
        bool anyWarped = false, anyPitchWarp = false, anyTimeStretch = false;

        if (! dyAct && ! dxAct)
        {
            if (! gAct)
            {
                for (int k = 0; k < KL; ++k)
                {
                    S.dt[static_cast<size_t> (k)] = 0.0;
                    S.yr[static_cast<size_t> (k)] = static_cast<double> (s.re[mo + static_cast<size_t> (k)]);
                    S.yi[static_cast<size_t> (k)] = static_cast<double> (s.im[mo + static_cast<size_t> (k)]);
                }
            }
            else
            {
                fe = true;
                for (int k = 0; k < KL; ++k)
                {
                    S.dt[static_cast<size_t> (k)] = 0.0;
                    const double ge = geAt (k);
                    S.yr[static_cast<size_t> (k)] = static_cast<double> (s.re[mo + static_cast<size_t> (k)]) * ge;
                    S.yi[static_cast<size_t> (k)] = static_cast<double> (s.im[mo + static_cast<size_t> (k)]) * ge;
                }
            }
        }
        else
        {
            for (int k = 0; k < KL; ++k)
            {
                const size_t ku = static_cast<size_t> (k);
                double ge = 1.0, de = 0.0, dt = 0.0;
                if (tau > 0.0)
                {
                    const int r0 = ax.row0[ku], r1 = ax.row1[ku];
                    const double fr = ax.rowF[ku], omfr = 1.0 - fr;
                    if (gAct) ge = geAt (k);
                    if (ax.u[ku] >= 0.0)
                    {
                        if (dyAct) de = (static_cast<double> ((*dyPtr)[fo + static_cast<size_t> (r0)]) * omfr
                                       + static_cast<double> ((*dyPtr)[fo + static_cast<size_t> (r1)]) * fr) * tau;
                        if (dxAct) dt = (static_cast<double> ((*dxPtr)[fo + static_cast<size_t> (r0)]) * omfr
                                       + static_cast<double> ((*dxPtr)[fo + static_cast<size_t> (r1)]) * fr) * tau;
                        if (pinAct)
                        {
                            const double pv = clampD (static_cast<double> ((*pinPtr)[fo + static_cast<size_t> (r0)]) * omfr
                                                    + static_cast<double> ((*pinPtr)[fo + static_cast<size_t> (r1)]) * fr, 0.0, 1.0);
                            if (pv > 0.0) { const double keep = 1.0 - pv; de *= keep; dt *= keep; }
                        }
                    }
                }
                if (! std::isfinite (de)) de = 0.0;
                if (! std::isfinite (dt)) dt = 0.0;
                if (! std::isfinite (ge)) ge = 1.0;
                S.de[ku] = de;
                S.dt[ku] = dt;
                S.ge[ku] = ge;
                if (ge != 1.0) fe = true;
                if (std::abs (de) < 1e-6 && std::abs (dt) < 1e-3)
                {
                    S.yr[ku] = static_cast<double> (s.re[mo + ku]) * ge;
                    S.yi[ku] = static_cast<double> (s.im[mo + ku]) * ge;
                    continue;
                }
                if (std::abs (de) > 1e-4) anyPitchWarp = true;
                if (std::abs (dt) >= 1e-3 && S.was[ku] && std::abs (dt - S.prevDt[ku]) > 0.05) anyTimeStretch = true;

                const double ks = static_cast<double> (k) * std::exp (-de * ax.span);
                int sf = m;
                if (std::abs (dt) < 1e-3)
                {
                    sf = m;
                    if (LOCK) { S.lp[ku] = cen0 + static_cast<double> (m * HOP); S.off[ku] = 0.0; S.lk[ku] = 0; }
                }
                else
                {
                    double ps = clampD (cen0 + (static_cast<double> (m) - dt) * static_cast<double> (HOP),
                                        cen0, cen0 + static_cast<double> ((M - 1) * HOP));
                    if (LOCK)
                    {
                        if (! S.was[ku]) { S.off[ku] = 0.0; S.lk[ku] = 0; }
                        else if (S.lk[ku] > 0)
                        {
                            S.lk[ku]--;
                            const double u = S.lp[ku] + static_cast<double> (HOP);
                            S.off[ku] = u - ps;
                            ps = u;
                        }
                        else
                        {
                            const double u0 = std::max (S.lp[ku], ps + S.off[ku]);
                            const int fi = clampI (static_cast<int> (std::lround ((u0 - cen0) / static_cast<double> (HOP))), 0, M - 1);
                            if ((*RISE)[static_cast<size_t> (fi)] && fi > S.rz[ku] + NH)
                            {
                                S.rz[ku] = fi;
                                S.lk[ku] = NH - 1;
                                const double u = S.lp[ku] + static_cast<double> (HOP);
                                S.off[ku] = u - ps;
                                ps = u;
                            }
                            else if (S.off[ku] != 0.0)
                            {
                                ps = clampD (u0, cen0, cen0 + static_cast<double> ((M - 1) * HOP));
                                S.off[ku] *= 0.7;
                                if (std::abs (S.off[ku]) < static_cast<double> (QS) * 0.25) S.off[ku] = 0.0;
                            }
                        }
                        S.lp[ku] = ps;
                    }
                    sf = srcFrame (ps);
                }

                S.warped[ku] = 1u;
                anyWarped = true;
                S.sf[ku] = sf;
                S.ks[ku] = ks;
                phases (S, s, m);
                fe = true;
                if (! std::isfinite (ks) || ks < 1.0 || ks >= static_cast<double> (K - 2))
                {
                    S.mag[ku] = 0.0;
                    S.om[ku] = kTau * static_cast<double> (k) / static_cast<double> (N);
                    S.src[ku] = -1;
                    continue;
                }
                const int j0 = static_cast<int> (ks);
                const double fr = ks - static_cast<double> (j0);
                S.mag[ku] = (magAt (sf, j0) * (1.0 - fr) + magAt (sf, j0 + 1) * fr) * ge;
                const int j = static_cast<int> (std::lround (ks));
                double omega = kTau * static_cast<double> (j) / static_cast<double> (N);
                {
                    const int fa = pairA (sf), fb = pairB (sf);
                    if (fb >= 0)
                        omega += wrapRad (argAt (fa, j) - argAt (fb, j) - static_cast<double> (HOP) * kTau * static_cast<double> (j) / static_cast<double> (N)) / static_cast<double> (HOP);
                }
                S.om[ku] = omega * (static_cast<double> (k) / ks);
                S.os[ku] = omega;
                S.src[ku] = j;
            }
        }

        if (anyWarped)
        {
            auto& peaks = scratchPeaks;
            auto& bound = scratchBound;
            auto& corr = scratchCorr;
            auto& jp0 = scratchJp0;
            auto& fp0 = scratchFp0;
            auto& ph0 = scratchPh0;
            auto& regions = scratchRegions;
            peaks.clear();
            bound.clear();
            corr.clear();
            jp0.clear();
            fp0.clear();
            ph0.clear();
            regions.clear();

            int k = 0;
            while (k < KL)
            {
                if (! S.warped[static_cast<size_t> (k)]) { ++k; continue; }
                int e = k;
                while (e + 1 < KL && S.warped[static_cast<size_t> (e + 1)]
                       && std::abs (S.dt[static_cast<size_t> (e + 1)] - S.dt[static_cast<size_t> (e)]) < 1.5)
                {
                    const double jump = std::abs (S.de[static_cast<size_t> (e + 1)] - S.de[static_cast<size_t> (e)]);
                    if (jump > 0.004 && ((e > k && std::abs (S.de[static_cast<size_t> (e)] - S.de[static_cast<size_t> (e - 1)]) < 0.001)
                                         || (e + 2 < K && std::abs (S.de[static_cast<size_t> (e + 2)] - S.de[static_cast<size_t> (e + 1)]) < 0.001)))
                        break;
                    ++e;
                }

                peaks.clear();
                auto realPeak = [&] (int q) -> bool
                {
                    const size_t qu = static_cast<size_t> (q);
                    int j = S.src[qu];
                    if (j < 0) return true;
                    const int f = S.sf[qu];
                    const double nextKs = (q + 1 <= e) ? S.ks[static_cast<size_t> (q + 1)] : (S.ks[qu] + 1.0);
                    const double prevKs = (q - 1 >= k) ? S.ks[static_cast<size_t> (q - 1)] : (S.ks[qu] - 1.0);
                    const int h = std::max (1, static_cast<int> (std::ceil (std::abs (nextKs - prevKs) * 0.5)));
                    for (int d = -h; d <= h; ++d)
                    {
                        const int jj = S.src[qu] + d;
                        if (jj >= 1 && jj < K - 1 && magAt (f, jj) > magAt (f, j)) j = jj;
                    }
                    const double v = magAt (f, j);
                    double top = v;
                    for (int d = -6; d <= 6; ++d)
                    {
                        if (d == 0) continue;
                        const int jj = j + d;
                        if (jj < 1 || jj >= K - 1) continue;
                        const double w = magAt (f, jj);
                        if (std::abs (d) <= 2 && w > v) return false;
                        if (w > top) top = w;
                    }
                    if (v < top * 0.1) return false;
                    if (j != S.src[qu])
                    {
                        S.src[qu] = j;
                        double om = kTau * static_cast<double> (j) / static_cast<double> (N);
                        const int fa = pairA (f), fb = pairB (f);
                        if (fb >= 0)
                            om += wrapRad (argAt (fa, j) - argAt (fb, j) - static_cast<double> (HOP) * kTau * static_cast<double> (j) / static_cast<double> (N)) / static_cast<double> (HOP);
                        S.os[qu] = om;
                        S.om[qu] = om * (static_cast<double> (q) / std::max (1e-9, S.ks[qu]));
                    }
                    return true;
                };

                for (int q = k; q <= e; ++q)
                {
                    const size_t qu = static_cast<size_t> (q);
                    const double lv = q > k ? S.mag[static_cast<size_t> (q - 1)] : -1.0;
                    const double rv = q < e ? S.mag[static_cast<size_t> (q + 1)] : -1.0;
                    if (S.mag[qu] > 0.0 && S.mag[qu] >= lv && S.mag[qu] > rv && realPeak (q))
                        peaks.push_back (q);
                }

                auto prevPhase = [&] (int q) noexcept -> double
                {
                    const size_t qu = static_cast<size_t> (q);
                    return S.was[qu] ? S.ph[qu] : (m > 0 ? S.argPrev[qu] : 0.0);
                };
                auto advance = [&] (int q) -> double
                {
                    const size_t qu = static_cast<size_t> (q);
                    if (m > 0) return wrapRad (prevPhase (q) + static_cast<double> (HOP) * S.om[qu]);
                    return S.src[qu] >= 0 ? argAt (S.sf[qu], S.src[qu]) : 0.0;
                };

                if (peaks.empty())
                {
                    for (int q = k; q <= e; ++q)
                    {
                        const size_t qu = static_cast<size_t> (q);
                        S.ph[qu] = advance (q);
                        S.rf[qu] = S.om[qu] * sr * kInvTau;
                    }
                }
                else
                {
                    bound.clear();
                    for (size_t i = 0; i + 1 < peaks.size(); ++i)
                    {
                        int lo = peaks[i];
                        for (int t = peaks[i]; t <= peaks[i + 1]; ++t)
                            if (S.mag[static_cast<size_t> (t)] < S.mag[static_cast<size_t> (lo)]) lo = t;
                        bound.push_back (lo);
                    }

                    for (int p : peaks)
                    {
                        const size_t pu = static_cast<size_t> (p);
                        const double bs = S.os[pu] * static_cast<double> (N) * kInvTau;
                        if (S.src[pu] >= 0 && bs > 0.0 && bs * ax.binHz > kMinHz)
                        {
                            double kt = -1.0;
                            double bd = 1e9;
                            const int qLo = std::max (k, p - 3);
                            const int qHi = std::min (e, p + 3);
                            for (int q = qLo; q < qHi; ++q)
                            {
                                const double a0 = S.ks[static_cast<size_t> (q)] - bs;
                                const double a1 = S.ks[static_cast<size_t> (q + 1)] - bs;
                                if (a0 == 0.0 || a0 * a1 < 0.0 || a1 == 0.0)
                                {
                                    const double t = (a1 == a0) ? static_cast<double> (q) : (static_cast<double> (q) + a0 / (a0 - a1));
                                    const double d = std::abs (t - static_cast<double> (p));
                                    if (d < bd && d <= 1.5) { bd = d; kt = t; }
                                }
                            }
                            if (kt > 0.0)
                            {
                                S.om[pu] = kTau * kt / static_cast<double> (N);
                            }
                            else
                            {
                                const double us = std::log (bs * ax.binHz / kMinHz) / ax.span;
                                double ut = us + S.de[pu];
                                for (int it = 0; it < 24; ++it)
                                {
                                    const double kb = clampD (std::exp (ut * ax.span) * kMinHz / ax.binHz, 0.0, static_cast<double> (K) - 1.001);
                                    const int k0 = static_cast<int> (kb);
                                    const double f = kb - static_cast<double> (k0);
                                    const double nu = us + S.de[static_cast<size_t> (k0)] * (1.0 - f) + S.de[static_cast<size_t> (k0 + 1)] * f;
                                    if (std::abs (nu - ut) < 1e-7) { ut = nu; break; }
                                    ut = nu;
                                }
                                S.om[pu] = kTau * std::exp (ut * ax.span) * kMinHz / ax.binHz / static_cast<double> (N);
                            }
                        }
                        S.ph[pu] = advance (p);
                        if (RISE != nullptr && S.src[pu] >= 0)
                        {
                            const int f = S.sf[pu];
                            const int fr = realOf (f);
                            const int j = S.src[pu];
                            const bool doReset = pp.resetRef
                                ? pp.resetRef (c, fr, j)
                                : (fr >= 4 && (*RISE)[static_cast<size_t> (fr)] && magAt (fr, j) > 2.0 * magAt (fr - 4, j));
                            if (doReset)
                                S.ph[pu] = argAt (f, j);
                        }
                    }

                    regions.clear();
                    auto srcRegion = [&] (int p, int j, int f) -> std::pair<int, int>
                    {
                        auto it = regions.find (p);
                        if (it != regions.end()) return it->second;
                        int lo = j, hi = j;
                        while (lo > 1 && magAt (f, lo - 1) <= magAt (f, lo)) --lo;
                        while (hi < K - 2 && magAt (f, hi + 1) <= magAt (f, hi)) ++hi;
                        auto r = std::make_pair (lo, hi);
                        regions[p] = r;
                        return r;
                    };

                    corr.resize (peaks.size());
                    ph0.resize (peaks.size());
                    jp0.resize (peaks.size());
                    fp0.resize (peaks.size());
                    for (size_t i = 0; i < peaks.size(); ++i)
                    {
                        const int p = peaks[i];
                        const size_t pu = static_cast<size_t> (p);
                        int c0 = 0;
                        if (S.src[pu] >= 0)
                        {
                            const double kt = S.om[pu] * static_cast<double> (N) * kInvTau;
                            const double bs = S.os[pu] * static_cast<double> (N) * kInvTau;
                            if (kt > 0.0 && bs > 0.0)
                            {
                                const int cand = static_cast<int> (std::lround (static_cast<double> (p) + bs - static_cast<double> (S.src[pu]) - kt));
                                if (std::abs (cand) <= kLobe) c0 = cand;
                            }
                        }
                        corr[i] = c0;
                        ph0[i] = S.ph[pu];
                        jp0[i] = S.src[pu];
                        fp0[i] = S.sf[pu];
                    }

                    size_t pi = 0;
                    for (int q = k; q <= e; ++q)
                    {
                        const size_t qu = static_cast<size_t> (q);
                        while (pi < bound.size() && q > bound[pi]) ++pi;
                        const int p = peaks[pi];
                        const int jp = jp0[pi], fp = fp0[pi], cr = corr[pi];
                        S.rf[qu] = S.om[static_cast<size_t> (p)] * sr * kInvTau;
                        if (jp < 0)
                        {
                            if (q != p) S.ph[qu] = advance (q);
                            continue;
                        }
                        const int js = jp + (q - p) + cr;
                        if (std::abs (q - p) > kLobe)
                        {
                            const auto rg = srcRegion (p, jp, fp);
                            if (js < rg.first || js > rg.second)
                            {
                                S.ph[qu] = advance (q);
                                continue;
                            }
                        }
                        if (js < 1 || js >= K - 1)
                        {
                            S.mag[qu] = 0.0;
                            S.ph[qu] = ph0[pi];
                            S.src[qu] = -1;
                            continue;
                        }
                        S.mag[qu] = magAt (fp, js) * S.ge[qu];
                        S.src[qu] = js;
                        S.sf[qu] = fp;
                        if (q != p)
                            S.ph[qu] = ph0[pi] + (argAt (fp, js) - argAt (fp, jp));
                        else if (cr != 0)
                        {
                            S.ovm[qu] = m;
                            S.ovp[qu] = ph0[pi] + (argAt (fp, js) - argAt (fp, jp));
                        }
                    }
                }
                k = e + 1;
            }

            // MORPH-FORMANT-01: source-frame-accurate formant lock (supports vertical AND diagonal Chaos-Stern morphs)
            if (useFormant && anyPitchWarp)
            {
                bool haveSelf = false;
                auto& fmCache = scratchFmCache;
                fmCache.clear();
                auto envFor = [&] (int sf) -> const double*
                {
#ifndef XG_MORPH_FORCE_UNCACHED_ENVELOPE
                    auto& cache = envelopeCache[static_cast<size_t> (c)];
                    if (const double* cached = cache.find (sf)) return cached;
#endif
                    if (sf == m)
                    {
                        if (! haveSelf)
                        {
                            for (int j = 0; j < K; ++j) fmMag[static_cast<size_t> (j)] = magAt (m, j);
                            envScratch.compute (fmMag.data(), K, ax, fmEnv.data());
                            haveSelf = true;
#ifndef XG_MORPH_FORCE_UNCACHED_ENVELOPE
                            cache.store (m, fmEnv.data());
#endif
                        }
                        return fmEnv.data();
                    }
                    auto it = fmCache.find (sf);
                    if (it != fmCache.end()) return it->second.data();
                    for (int j = 0; j < K; ++j) fmMag[static_cast<size_t> (j)] = magAt (sf, j);
                    auto& arr = fmCache[sf];
                    envScratch.compute (fmMag.data(), K, ax, arr.data());
#ifndef XG_MORPH_FORCE_UNCACHED_ENVELOPE
                    cache.store (sf, arr.data());
#endif
                    return arr.data();
                };
                for (int q = 1; q < KL - 1; ++q)
                {
                    const size_t qu = static_cast<size_t> (q);
                    if (! S.warped[qu] || std::abs (S.de[qu]) < 1e-4 || S.src[qu] < 1 || S.src[qu] >= K - 1) continue;
                    const double* eF = envFor (S.sf[qu]);
                    const double eSrc = envAt (eF, S.src[qu]);
                    const double eDst = envAt (eF, q);
                    S.mag[qu] *= std::exp (clampD ((eDst - eSrc) * 0.9, -1.85, 1.85));
                }
            }

            // MORPH-STN-01: broadband noise stochastic phase decorrelation during active time-stretching
            if (useStn && anyTimeStretch)
            {
                stnPref[0] = 0.0;
                for (int q = 0; q < KL; ++q)
                {
                    const double mv = S.mag[static_cast<size_t> (q)];
                    stnPref[static_cast<size_t> (q + 1)] = stnPref[static_cast<size_t> (q)] + mv * mv;
                }
                for (int q = 2; q < KL - 2; ++q)
                {
                    const size_t qu = static_cast<size_t> (q);
                    if (! S.warped[qu] || ! S.was[qu] || S.lk[qu] > 0) continue;
                    if (RISE != nullptr)
                    {
                        const int fr = realOf (S.sf[qu]);
                        if ((*RISE)[static_cast<size_t> (fr)] || fr <= S.rz[qu] + NH) continue;
                    }
                    const double ddt = std::abs (S.dt[qu] - S.prevDt[qu]);
                    if (ddt <= 0.05) continue;
                    const double dev = clampD ((ddt - 0.05) * 1.6, 0.0, 1.0);
                    const int qLo = q > 6 ? q - 6 : 1;
                    const int qHi = q < KL - 7 ? q + 6 : KL - 2;
                    const int cnt = qHi - qLo + 1;
                    const double meanP = (stnPref[static_cast<size_t> (qHi + 1)] - stnPref[static_cast<size_t> (qLo)]) / static_cast<double> (cnt);
                    double maxP = 0.0;
                    for (int u = qLo; u <= qHi; ++u)
                    {
                        const double p = S.mag[static_cast<size_t> (u)] * S.mag[static_cast<size_t> (u)];
                        if (p > maxP) maxP = p;
                    }
                    const double crest = maxP / (meanP + 1e-30);
                    const double tonal = clampD ((crest - 3.6) / 2.0, 0.0, 1.0);
                    const double nMix = (1.0 - tonal) * dev;
                    if (nMix > 0.03)
                    {
                        const double jtr = (hashU (m, q, 31) - 0.5) * kTau * nMix;
                        const double basePh = (S.ovm[qu] == m) ? S.ovp[qu] : S.ph[qu];
                        S.ovm[qu] = m;
                        S.ovp[qu] = basePh + jtr;
                    }
                }
            }

            // Stereo IPD lock for coupled L+R morphs
            if (ipd && c == 1 && SS[0].lastM == m)
            {
                LayerState& SL = SS[0];
                const auto& sl = an.spec[0];
                const float* vrL = VMAX > 0 ? VRE[0].data() : nullptr;
                const float* viL = VMAX > 0 ? VIM[0].data() : nullptr;
                auto argL = [&] (int f, int j) -> double
                {
                    if (f >= M)
                    {
                        if (j >= VK) return 0.0;
                        const size_t idx = static_cast<size_t> (f - M) * static_cast<size_t> (VK) + static_cast<size_t> (j);
                        return sourcePhase (0, f, j, vrL, viL, idx);
                    }
                    if (j >= PK)
                    {
                        const size_t idx = static_cast<size_t> (f) * static_cast<size_t> (K) + static_cast<size_t> (j);
                        return sourcePhase (0, f, j, sl.re.data(), sl.im.data(), idx);
                    }
                    if (f == m) return SL.argNow[static_cast<size_t> (j)];
                    if (f == m - 1) return SL.argPrev[static_cast<size_t> (j)];
                    const size_t idx = static_cast<size_t> (f) * static_cast<size_t> (K) + static_cast<size_t> (j);
                    return sourcePhase (0, f, j, sl.re.data(), sl.im.data(), idx);
                };
                for (int q = 0; q < KL; ++q)
                {
                    const size_t qu = static_cast<size_t> (q);
                    if (S.warped[qu] && SL.warped[qu]
                        && std::abs (S.de[qu] - SL.de[qu]) < 1e-7
                        && std::abs (S.dt[qu] - SL.dt[qu]) < 1e-6
                        && S.src[qu] >= 0)
                    {
                        if (SL.haveNow != m) phases (SL, sl, m);
                        const double d = argAt (S.sf[qu], S.src[qu]) - argL (S.sf[qu], S.src[qu]);
                        S.ph[qu] = SL.ph[qu] + d;
                        if (SL.ovm[qu] == m) { S.ovm[qu] = m; S.ovp[qu] = SL.ovp[qu] + d; }
                        else S.ovm[qu] = -9;
                    }
                }
            }

            for (int q = 0; q < KL; ++q)
            {
                const size_t qu = static_cast<size_t> (q);
                if (S.warped[qu])
                {
                    const double ph = (S.ovm[qu] == m) ? S.ovp[qu] : S.ph[qu];
                    S.yr[qu] = S.mag[qu] * std::cos (ph);
                    S.yi[qu] = S.mag[qu] * std::sin (ph);
                }
            }
        }
        return fe;
    };

    auto fuseLayer = [&] (LayerState& S, const LayerState& Lc)
    {
        bool hasOverlap = false;
        for (int k = 1; k < KL - 1; ++k)
        {
            const size_t ku = static_cast<size_t> (k);
            const double mb = std::hypot (S.yr[ku], S.yi[ku]);
            const double ml = std::hypot (Lc.yr[ku], Lc.yi[ku]);
            fuseBgMag[ku] = mb;
            fuseLyMag[ku] = ml;
            if (mb > 1e-5 && ml > 1e-5) hasOverlap = true;
        }
        if (! hasOverlap)
        {
            for (int k = 0; k < KL; ++k) { S.yr[static_cast<size_t> (k)] += Lc.yr[static_cast<size_t> (k)]; S.yi[static_cast<size_t> (k)] += Lc.yi[static_cast<size_t> (k)]; }
            return;
        }
        fuseBgMag[0] = 0.0; fuseBgMag[static_cast<size_t> (K - 1)] = 0.0;
        fuseLyMag[0] = 0.0; fuseLyMag[static_cast<size_t> (K - 1)] = 0.0;
        for (int k = KL; k < K; ++k) { fuseBgMag[static_cast<size_t> (k)] = 0.0; fuseLyMag[static_cast<size_t> (k)] = 0.0; }
        envScratch.compute (fuseBgMag.data(), K, ax, fuseBgEnv.data());
        envScratch.compute (fuseLyMag.data(), K, ax, fuseLyEnv.data());
        S.yr[0] += Lc.yr[0];
        S.yi[0] += Lc.yi[0];
        for (int k = 1; k < KL - 1; ++k)
        {
            const size_t ku = static_cast<size_t> (k);
            const double mb = fuseBgMag[ku], ml = fuseLyMag[ku];
            if (mb <= 1e-5 || ml <= 1e-5) { S.yr[ku] += Lc.yr[ku]; S.yi[ku] += Lc.yi[ku]; continue; }
            const double ov = clampD (std::min (mb, ml) / std::max (mb, ml), 0.0, 1.0) * 0.72;
            const double eb = envAt (fuseBgEnv.data(), k);
            const double el = envAt (fuseLyEnv.data(), k);
            const double de = (el - eb) * ov;
            const double gb = std::exp (clampD (de, -1.4, 1.4));
            const double gl = std::exp (clampD (-de, -1.4, 1.4));
            const double br = S.yr[ku] * gb, bi = S.yi[ku] * gb;
            const double lr = Lc.yr[ku] * gl, li = Lc.yi[ku] * gl;
            const double eOrig = mb * mb + ml * ml;
            const double sr_ = br + lr, si_ = bi + li;
            const double eNew = sr_ * sr_ + si_ * si_;
            const double norm = eNew > 1e-18 ? std::min (1.5, std::sqrt (eOrig / eNew)) : 1.0;
            S.yr[ku] = sr_ * norm;
            S.yi[ku] = si_ * norm;
        }
        if (KL == K) { S.yr[static_cast<size_t> (K - 1)] += Lc.yr[static_cast<size_t> (K - 1)]; S.yi[static_cast<size_t> (K - 1)] += Lc.yi[static_cast<size_t> (K - 1)]; }
    };

    const bool hasGain = hasField (fields, MorphFieldId::Gain);
    const bool hasDy   = hasField (fields, MorphFieldId::Dy);
    const bool hasDx   = hasField (fields, MorphFieldId::Dx);
    const bool hasLv   = hasField (fields, MorphFieldId::Lv);
    const bool hasPin  = hasField (fields, MorphFieldId::Pin);

    const double invN = 1.0 / static_cast<double> (N);
    const double* winPtr = an.win.data();

    for (int m = 0; m < M; ++m)
    {
        if ((m & 31) == 0 && pp.shouldCancel && pp.shouldCancel())
        {
            result.cancelled = true;
            return result;
        }

        const double tau = pp.tauOf ? std::min (taperOf (an.lay, m), pp.tauOf (m)) : taperOf (an.lay, m);
        const size_t fo = static_cast<size_t> (m) * kRows;
        const size_t mo = static_cast<size_t> (m) * static_cast<size_t> (K);

        if (VMAX > 0 && vUsed > VMAX - 2 * VBUD - 2)
        {
#ifndef XG_MORPH_FORCE_UNCACHED_PHASE
            for (auto& cache : phaseCache) cache.invalidate();
#endif
#ifndef XG_MORPH_FORCE_UNCACHED_ENVELOPE
            for (auto& cache : envelopeCache) cache.invalidate();
#endif
            std::vector<std::pair<int64_t, int>> keep;
            keep.reserve (vFrameKeys.size());
            for (int64_t q : vFrameKeys)
            {
                auto it = vmap.find (q);
                if (it != vmap.end()) keep.emplace_back (q, it->second);
            }
            // Sort by ascending source slot index so `to <= from` holds for every in-place memmove
            // and an earlier write never clobbers a slot that a later iteration still needs to read.
            std::sort (keep.begin(), keep.end(),
                       [] (const std::pair<int64_t, int>& a, const std::pair<int64_t, int>& b) noexcept
                       { return a.second < b.second; });
            vmap.clear();
            vUsed = 0;
            for (const auto& kv : keep)
            {
                const int from = kv.second;
                const int to = vUsed++;
                if (from != to)
                {
                    for (int c = 0; c < C; ++c)
                    {
                        std::memmove (VRE[static_cast<size_t> (c)].data() + static_cast<size_t> (to) * static_cast<size_t> (VK),
                                      VRE[static_cast<size_t> (c)].data() + static_cast<size_t> (from) * static_cast<size_t> (VK),
                                      static_cast<size_t> (VK) * sizeof (float));
                        std::memmove (VIM[static_cast<size_t> (c)].data() + static_cast<size_t> (to) * static_cast<size_t> (VK),
                                      VIM[static_cast<size_t> (c)].data() + static_cast<size_t> (from) * static_cast<size_t> (VK),
                                      static_cast<size_t> (VK) * sizeof (float));
                    }
                    vReal[static_cast<size_t> (to)] = vReal[static_cast<size_t> (from)];
                }
                vKey[static_cast<size_t> (to)] = kv.first;
                vmap[kv.first] = to;
            }
        }
        haveVLast = false;
        vNew = 0;
        vFrameKeys.clear();

        for (int c = 0; c < C; ++c)
        {
            const size_t cu = static_cast<size_t> (c);
            LayerState& S = st[cu];
            const std::vector<float>& gVec = hasGain ? fields[fid (MorphFieldId::Gain)][cu] : defaultGain;
            const std::vector<float>* dyVec = hasDy ? &fields[fid (MorphFieldId::Dy)][cu] : &defaultZero;
            const std::vector<float>* dxVec = hasDx ? &fields[fid (MorphFieldId::Dx)][cu] : nullptr;
            const std::vector<float>* lvVec = hasLv ? &fields[fid (MorphFieldId::Lv)][cu] : nullptr;
            const std::vector<float>* pinVec = hasPin ? &fields[fid (MorphFieldId::Pin)][cu] : nullptr;

            warpLayer (st, c, m, tau, fo, mo, gVec, dyVec, dxVec, lvVec, false, pinVec);

            for (auto& lf : activeLifts)
            {
                const auto& lgVec = fields[fid (lf.lgId)][cu];
                if (tau > 0.0 && colActive (lgVec, m, 0.0f))
                {
                    const std::vector<float>* lyVec = hasField (fields, lf.lyId) ? &fields[fid (lf.lyId)][cu] : nullptr;
                    const std::vector<float>* lxVec = hasField (fields, lf.lxId) ? &fields[fid (lf.lxId)][cu] : nullptr;
                    warpLayer (lf.st, c, m, tau, fo, mo, lgVec, lyVec, lxVec, nullptr, true, nullptr);
                    const LayerState& Lc = lf.st[cu];
                    if (crossFuse)
                        fuseLayer (S, Lc);
                    else
                        for (int k = 0; k < KL; ++k) { S.yr[static_cast<size_t> (k)] += Lc.yr[static_cast<size_t> (k)]; S.yi[static_cast<size_t> (k)] += Lc.yi[static_cast<size_t> (k)]; }
                }
            }

            auto warpedState = [&] (int k) noexcept -> const LayerState*
            {
                const size_t ku = static_cast<size_t> (k);
                if (S.warped[ku]) return &S;
                for (const auto& lf : activeLifts)
                {
                    const LayerState& Lc = lf.st[cu];
                    if (Lc.lastM == m && Lc.warped[ku]) return &Lc;
                }
                return nullptr;
            };
            auto bandLo = [&] (const std::vector<double>& H, double fc, int k) noexcept -> double
            {
                const LayerState* B = warpedState (k);
                return B != nullptr ? (B->rf[static_cast<size_t> (k)] < fc ? 1.0 : 0.0) : H[static_cast<size_t> (k)];
            };
            auto bandHi = [&] (const std::vector<double>& H, double fc, int k) noexcept -> double
            {
                const LayerState* B = warpedState (k);
                return B != nullptr ? (B->rf[static_cast<size_t> (k)] >= fc ? 1.0 : 0.0) : H[static_cast<size_t> (k)];
            };

            const auto& sp = an.spec[cu];
            if (pp.hp.active && pp.hp.beta[static_cast<size_t> (m)] > 0.0f)
            {
                const double b = static_cast<double> (pp.hp.beta[static_cast<size_t> (m)]);
                const int hLen = static_cast<int> (pp.hp.H.size());
                for (int k = 0; k < hLen; ++k)
                {
                    const size_t ku = static_cast<size_t> (k);
                    const double w = bandLo (pp.hp.H, pp.hp.fc, k) * b;
                    const double h = pp.hp.H[ku] * b;
                    if (w == 0.0 && h == 0.0) continue;
                    S.yr[ku] -= S.yr[ku] * w - static_cast<double> (sp.re[mo + ku]) * h;
                    S.yi[ku] -= S.yi[ku] * w - static_cast<double> (sp.im[mo + ku]) * h;
                }
            }
            if (pp.lp.active && pp.lp.beta[static_cast<size_t> (m)] > 0.0f)
            {
                const double b = static_cast<double> (pp.lp.beta[static_cast<size_t> (m)]);
                for (int k = 0; k < K; ++k)
                {
                    const size_t ku = static_cast<size_t> (k);
                    const double w = bandHi (pp.lp.H, pp.lp.fc, k) * b;
                    const double h = pp.lp.H[ku] * b;
                    if (w == 0.0 && h == 0.0) continue;
                    S.yr[ku] -= S.yr[ku] * w - static_cast<double> (sp.re[mo + ku]) * h;
                    S.yi[ku] -= S.yi[ku] * w - static_cast<double> (sp.im[mo + ku]) * h;
                }
            }
            if (pp.diffBand.active)
            {
                const int hLen = static_cast<int> (pp.diffBand.H.size());
                for (int k = 0; k < K; ++k)
                {
                    const size_t ku = static_cast<size_t> (k);
                    if (k >= hLen) { S.yr[ku] = 0.0; S.yi[ku] = 0.0; continue; }
                    const double w = bandLo (pp.diffBand.H, pp.diffBand.fc, k);
                    const double h = pp.diffBand.H[ku];
                    S.yr[ku] = S.yr[ku] * w - static_cast<double> (sp.re[mo + ku]) * h;
                    S.yi[ku] = S.yi[ku] * w - static_cast<double> (sp.im[mo + ku]) * h;
                }
                S.yi[0] = 0.0;
                continue;
            }
            if (pp.diffHigh.active)
            {
                for (int k = 0; k < K; ++k)
                {
                    const size_t ku = static_cast<size_t> (k);
                    const double w = bandHi (pp.diffHigh.H, pp.diffHigh.fc, k);
                    const double h = pp.diffHigh.H[ku];
                    if (w == 0.0 && h == 0.0) { S.yr[ku] = 0.0; S.yi[ku] = 0.0; continue; }
                    S.yr[ku] = S.yr[ku] * w - static_cast<double> (sp.re[mo + ku]) * h;
                    S.yi[ku] = S.yi[ku] * w - static_cast<double> (sp.im[mo + ku]) * h;
                }
                S.yi[0] = 0.0;
                S.yi[static_cast<size_t> (K - 1)] = 0.0;
                continue;
            }
            S.yi[0] = 0.0;
            S.yi[static_cast<size_t> (K - 1)] = 0.0;
        }

        const LayerState& YL = st[0];
        const LayerState* YR = C > 1 ? &st[1] : nullptr;
        for (int k = 0; k < K; ++k)
        {
            const size_t ku = static_cast<size_t> (k);
            const double lr = YL.yr[ku], li = YL.yi[ku];
            const double rr = YR ? YR->yr[ku] : 0.0;
            const double ri = YR ? YR->yi[ku] : 0.0;
            fftRe[ku] = lr - ri;
            fftIm[ku] = -(li + rr);
            if (k > 0 && k < N / 2)
            {
                const size_t mir = static_cast<size_t> (N - k);
                fftRe[mir] = lr + ri;
                fftIm[mir] = -(rr - li);
            }
        }
        an.fftPlan.run (fftRe.data(), fftIm.data());

        const int s0 = an.lay.first + m * HOP - an.lay.a;
        const int iLo = std::max (0, -s0);
        const int iHi = std::min (N, len - s0);
        double* a0 = acc[0].data();
        double* a1 = C > 1 ? acc[1].data() : nullptr;
        for (int i = iLo; i < iHi; ++i)
        {
            const int t = s0 + i;
            const double w = winPtr[i];
            const double wn = w * invN;
            a0[t] += fftRe[static_cast<size_t> (i)] * wn;
            if (a1) a1[t] += -fftIm[static_cast<size_t> (i)] * wn;
            wsum[static_cast<size_t> (t)] += w * w;
        }
    }

    float peak = 0.0f;
    uint32_t nonFinite = 0;
    for (int c = 0; c < C; ++c)
    {
        const double* a = acc[static_cast<size_t> (c)].data();
        float* y = result.channels[static_cast<size_t> (c)].data();
        for (int t = 0; t < len; ++t)
        {
            double v = wsum[static_cast<size_t> (t)] > 1e-12 ? (a[t] / wsum[static_cast<size_t> (t)]) : 0.0;
            if (! std::isfinite (v)) { v = 0.0; ++nonFinite; }
            const float fv = static_cast<float> (v);
            y[t] = fv;
            const float av = fv < 0.0f ? -fv : fv;
            if (av > peak) peak = av;
        }
    }
    result.peak = peak;
    result.nonFinite = nonFinite;
    return result;
}

template <typename T>
inline T readLE (const uint8_t* p) noexcept
{
    T v{};
    std::memcpy (&v, p, sizeof (T));
    return v;
}

} // namespace

bool parseMorphPayload (const void* data, size_t size, MorphRequest& out, std::string& errorOut)
{
    constexpr size_t kHeaderBytes = 48;
    if (data == nullptr || size < kHeaderBytes)
    {
        errorOut = "truncated XMRP header";
        return false;
    }
    const auto* p = static_cast<const uint8_t*> (data);
    if (p[0] != 'X' || p[1] != 'M' || p[2] != 'R' || p[3] != 'P')
    {
        errorOut = "invalid XMRP magic";
        return false;
    }
    const uint32_t version    = readLE<uint32_t> (p + 4);
    const uint32_t flags      = readLE<uint32_t> (p + 8);
    const uint32_t channels   = readLE<uint32_t> (p + 12);
    const double   sampleRate = readLE<double>   (p + 16);
    const int32_t  exStart    = readLE<int32_t>  (p + 24);
    const int32_t  exLen      = readLE<int32_t>  (p + 28);
    const int32_t  a          = readLE<int32_t>  (p + 32);
    const int32_t  b          = readLE<int32_t>  (p + 36);
    const uint32_t frames     = readLE<uint32_t> (p + 40);
    const uint32_t fieldCount = readLE<uint32_t> (p + 44);

    if (version != 1u) { errorOut = "unsupported XMRP version"; return false; }
    if (channels < 1u || channels > 2u) { errorOut = "unsupported channel count"; return false; }
    if (! std::isfinite (sampleRate) || sampleRate < 8000.0 || sampleRate > 384000.0) { errorOut = "invalid sampleRate"; return false; }
    if (exLen <= 0 || exLen > 48000 * 600) { errorOut = "invalid excerpt length"; return false; }
    if (! validMorphRange (a, b, exStart)) { errorOut = "invalid session range"; return false; }
    const Layout expectLay = makeLayout (a, b, 2048, 512);
    if (frames != static_cast<uint32_t> (expectLay.frames)) { errorOut = "frame count mismatch"; return false; }
    if (fieldCount > kMorphFieldCount) { errorOut = "too many morph fields"; return false; }

    const uint64_t exSamples = static_cast<uint64_t> (channels) * static_cast<uint64_t> (exLen);
    const uint64_t exBytes = exSamples * sizeof (float);
    const uint64_t perFieldSamples = static_cast<uint64_t> (channels) * static_cast<uint64_t> (frames) * static_cast<uint64_t> (kRows);
    const uint64_t perFieldBytes = sizeof (uint32_t) + perFieldSamples * sizeof (float);
    const uint64_t expectedBytes = kHeaderBytes + exBytes + static_cast<uint64_t> (fieldCount) * perFieldBytes;
    if (expectedBytes > static_cast<uint64_t> (size))
    {
        errorOut = "truncated XMRP body";
        return false;
    }

    out = MorphRequest{};
    out.sampleRate = sampleRate;
    out.channels = static_cast<int> (channels);
    out.excerptStart = exStart;
    out.a = a;
    out.b = b;
    out.frames = static_cast<int> (frames);
    out.opts.ipdLock     = (flags & (1u << 0)) != 0u;
    out.opts.stn         = (flags & (1u << 1)) != 0u;
    out.opts.formantLock = (flags & (1u << 2)) != 0u;
    out.opts.crossFuse   = (flags & (1u << 3)) != 0u;
    out.opts.bass        = (flags & (1u << 4)) != 0u;
    out.opts.highBand    = (flags & (1u << 5)) != 0u;
    out.opts.onsetReset  = (flags & (1u << 6)) != 0u;
    out.opts.attackLock  = (flags & (1u << 7)) != 0u;
    out.opts.exactTime   = (flags & (1u << 8)) != 0u;

    size_t cursor = kHeaderBytes;
    out.excerpt.resize (channels);
    for (uint32_t c = 0; c < channels; ++c)
    {
        out.excerpt[c].resize (static_cast<size_t> (exLen));
        std::memcpy (out.excerpt[c].data(), p + cursor, static_cast<size_t> (exLen) * sizeof (float));
        cursor += static_cast<size_t> (exLen) * sizeof (float);
    }

    const size_t chFieldFloats = static_cast<size_t> (frames) * static_cast<size_t> (kRows);
    const size_t chFieldBytes = chFieldFloats * sizeof (float);
    for (uint32_t f = 0; f < fieldCount; ++f)
    {
        const uint32_t id = readLE<uint32_t> (p + cursor);
        cursor += sizeof (uint32_t);
        if (id >= kMorphFieldCount) { errorOut = "invalid morph field id"; return false; }
        auto& dst = out.fields[id];
        dst.resize (channels);
        for (uint32_t c = 0; c < channels; ++c)
        {
            dst[c].resize (chFieldFloats);
            std::memcpy (dst[c].data(), p + cursor, chFieldBytes);
            cursor += chFieldBytes;
        }
    }
    return true;
}

MorphResult renderMorph2D (const MorphRequest& req, const std::function<bool()>& shouldCancel)
{
    constexpr int N = 2048;
    constexpr int HOP = 512;
    const int C = std::min (2, std::max (1, req.channels));
    const double sr = req.sampleRate;
    if (! validMorphRange (req.a, req.b, req.excerptStart)
        || ! std::isfinite (sr) || sr < 8000.0 || sr > 384000.0
        || req.excerpt.size() < static_cast<size_t> (C) || req.excerpt[0].empty()
        || (C == 2 && req.excerpt[1].size() != req.excerpt[0].size()))
    {
        MorphResult empty;
        empty.channels.assign (static_cast<size_t> (C), {});
        return empty;
    }

    const int len = req.b - req.a;
    // 1. Multi-core parallel 2048 STFT analysis + onset curve
    const Analysis an2 = analyzeParallel (req.excerpt, req.excerptStart, sr, req.a, req.b, N, HOP);
    const int M = an2.lay.frames;
    const int K = an2.K;
    const size_t minFieldLen = static_cast<size_t> (M) * static_cast<size_t> (kRows);
    for (size_t id = 0; id < req.fields.size(); ++id)
    {
        if (req.fields[id].empty()) continue;
        if (req.fields[id].size() < static_cast<size_t> (C))
        {
            MorphResult empty;
            empty.channels.assign (static_cast<size_t> (C), {});
            return empty;
        }
        for (int c = 0; c < C; ++c)
        {
            if (req.fields[id][static_cast<size_t> (c)].size() < minFieldLen)
            {
                MorphResult empty;
                empty.channels.assign (static_cast<size_t> (C), {});
                return empty;
            }
        }
    }
    std::vector<uint8_t> rise2;
    if (req.opts.onsetReset)
        rise2 = computeFrameRise (an2);

    auto cOf2048 = [&] (int m) noexcept -> int { return an2.lay.first + m * HOP + N / 2; };

    // 2. Check whether 8192-sample Bass pass (<400 Hz) activates
    bool doBass = false;
    int aBass = 0, bBass = 0;
    constexpr int N8 = 4 * N;
    constexpr int shift6 = (N8 - N) / 2 / HOP;
    if (req.opts.bass)
    {
        static constexpr std::array<MorphFieldId, 14> kWarpIds {{
            MorphFieldId::Dy, MorphFieldId::Dx,
            MorphFieldId::Lx, MorphFieldId::Ly, MorphFieldId::Lg,
            MorphFieldId::Lx1, MorphFieldId::Ly1, MorphFieldId::Lg1,
            MorphFieldId::Lx2, MorphFieldId::Ly2, MorphFieldId::Lg2,
            MorphFieldId::Lx3, MorphFieldId::Ly3, MorphFieldId::Lg3,
        }};
        int m0 = -1, m1 = -1;
        for (int m = 0; m < M; ++m)
        {
            if (taperOf (an2.lay, m) <= 0.0) continue;
            bool on = false;
            for (MorphFieldId id : kWarpIds)
            {
                if (! hasField (req.fields, id)) continue;
                for (int c = 0; c < C; ++c)
                    if (colActive (req.fields[fid (id)][static_cast<size_t> (c)], m, 0.0f)) { on = true; break; }
                if (on) break;
            }
            if (on) { if (m0 < 0) m0 = m; m1 = m; }
        }
        if (m0 >= 0)
        {
            aBass = std::max (req.a, req.a + HOP * static_cast<int> (std::floor (static_cast<double> (cOf2048 (m0) - 2 * N8 - req.a) / static_cast<double> (HOP))));
            bBass = std::min (req.b, cOf2048 (m1) + 2 * N8);
            const int maxSamples = static_cast<int> (std::lround (kMaxBandSec * sr));
            if (bBass - aBass > maxSamples) bBass = aBass + maxSamples;
            if (bBass - aBass >= 2 * N8) doBass = true;
        }
    }

    // 3. Check whether 512-sample High Transient pass (>4500 Hz, 10.6 ms time res) activates
    bool doHigh = false;
    int aHigh = 0, bHigh = 0;
    constexpr int N5 = N >> 2;
    constexpr int H5 = HOP >> 2;
    if (req.opts.highBand && sr >= 22050.0)
    {
        static constexpr std::array<MorphFieldId, 5> kTimeIds {{
            MorphFieldId::Dx, MorphFieldId::Lx, MorphFieldId::Lx1, MorphFieldId::Lx2, MorphFieldId::Lx3
        }};
        const int rMin = clampI (static_cast<int> (std::floor (hzToU (3200.0, sr) * static_cast<double> (kRows - 1))), 0, kRows - 1);
        auto actHi = [&] (const std::vector<float>& arr, int m) noexcept -> bool
        {
            const float* p = arr.data() + static_cast<size_t> (m) * kRows;
            for (int r = rMin; r < kRows; ++r)
                if (p[r] != 0.0f) return true;
            return false;
        };
        int m0 = -1, m1 = -1;
        for (int m = 0; m < M; ++m)
        {
            if (taperOf (an2.lay, m) <= 0.0) continue;
            bool on = false;
            for (MorphFieldId id : kTimeIds)
            {
                if (! hasField (req.fields, id)) continue;
                for (int c = 0; c < C; ++c)
                    if (actHi (req.fields[fid (id)][static_cast<size_t> (c)], m)) { on = true; break; }
                if (on) break;
            }
            if (on) { if (m0 < 0) m0 = m; m1 = m; }
        }
        if (m0 >= 0)
        {
            aHigh = std::max (req.a, req.a + HOP * static_cast<int> (std::floor (static_cast<double> (cOf2048 (m0) - 2 * N - req.a) / static_cast<double> (HOP))));
            bHigh = std::min (req.b, cOf2048 (m1) + 2 * N);
            const int maxSamples = static_cast<int> (std::lround (kMaxBandSec * sr));
            if (bHigh - aHigh > maxSamples) bHigh = aHigh + maxSamples;
            if (bHigh - aHigh >= 2 * N) doHigh = true;
        }
    }

    auto lowW = [&] (int n, int k) noexcept -> double
    {
        const double f = static_cast<double> (k) * sr / static_cast<double> (n);
        const double lo = kBassFc - kBassW * 0.5;
        const double hi = kBassFc + kBassW * 0.5;
        return f <= lo ? 1.0 : (f >= hi ? 0.0 : (0.5 + 0.5 * std::cos (kPi * (f - lo) / (hi - lo))));
    };
    auto hiW = [&] (int n, int k) noexcept -> double
    {
        const double f = static_cast<double> (k) * sr / static_cast<double> (n);
        const double lo = kHighFc - kHighW * 0.5;
        const double hi = kHighFc + kHighW * 0.5;
        return f <= lo ? 0.0 : (f >= hi ? 1.0 : (0.5 - 0.5 * std::cos (kPi * (f - lo) / (hi - lo))));
    };

    // 4. Prepare Bass (8192) & High (512) filters for main 2048 pass AND launch Bass + High passes in PARALLEL!
    PassParams mainPP;
    mainPP.opts = req.opts;
    mainPP.opts.bass = false;
    mainPP.opts.highBand = false;
    mainPP.externalRise = req.opts.onsetReset ? &rise2 : nullptr;
    mainPP.shouldCancel = shouldCancel;

    auto& pool = OfflinePool::global();
    OfflinePool::Subtask<MorphResult> bassFuture;
    if (doBass)
    {
        const Layout lay8 = makeLayout (aBass, bBass, N8, HOP);
        const int M8 = lay8.frames;
        // These maps are copied into asynchronous passes. Capture only grid offsets,
        // never the entire request (PCM and fields) or the full STFT analysis.
        const int colOffset = (aBass - req.a) / HOP - shift6;
        auto colOf8 = [colOffset] (int m8) noexcept -> int { return m8 + colOffset; };

        const int k2 = std::min (N / 2 + 1, static_cast<int> (std::ceil ((kBassFc + kBassW * 0.5 + 150.0) * static_cast<double> (N) / sr)) + 1);
        mainPP.hp.active = true;
        mainPP.hp.fc = kBassFc;
        mainPP.hp.H.resize (static_cast<size_t> (k2));
        for (int k = 0; k < k2; ++k) mainPP.hp.H[static_cast<size_t> (k)] = lowW (N, k);
        mainPP.hp.beta.assign (static_cast<size_t> (M), 0.0f);
        for (int m8 = 0; m8 < M8; ++m8)
        {
            const int m = colOf8 (m8);
            if (m >= 0 && m < M) mainPP.hp.beta[static_cast<size_t> (m)] = static_cast<float> (taperOf (lay8, m8));
        }

        bassFuture = pool.submitSubtask<MorphResult> (OfflinePriority::Export, [&, aBass, bBass, lay8, M8, colOf8] () -> MorphResult
        {
            const Analysis an8 = analyzeParallel (req.excerpt, req.excerptStart, sr, aBass, bBass, N8, HOP);
            FieldTable f8;
            for (size_t id = 0; id < kMorphFieldCount; ++id)
            {
                const auto fidEnum = static_cast<MorphFieldId> (id);
                if (! hasField (req.fields, fidEnum)) continue;
                f8[id].resize (static_cast<size_t> (C));
                const float def = fieldDefault (fidEnum);
                for (int c = 0; c < C; ++c)
                {
                    auto& dst = f8[id][static_cast<size_t> (c)];
                    dst.assign (static_cast<size_t> (M8) * kRows, def);
                    const auto& src = req.fields[id][static_cast<size_t> (c)];
                    for (int m8 = 0; m8 < M8; ++m8)
                    {
                        const int m = colOf8 (m8);
                        if (m >= 0 && m < M)
                            std::memcpy (dst.data() + static_cast<size_t> (m8) * kRows,
                                         src.data() + static_cast<size_t> (m) * kRows,
                                         static_cast<size_t> (kRows) * sizeof (float));
                    }
                }
            }
            const int k8 = std::min (N8 / 2 + 1, static_cast<int> (std::ceil ((kBassFc + kBassW * 0.5 + 150.0) * static_cast<double> (N8) / sr)) + 1);
            PassParams bp;
            bp.opts = req.opts;
            bp.opts.bass = false;
            bp.opts.highBand = false;
            bp.diffBand.active = true;
            bp.diffBand.fc = kBassFc;
            bp.diffBand.H.resize (static_cast<size_t> (k8));
            for (int k = 0; k < k8; ++k) bp.diffBand.H[static_cast<size_t> (k)] = lowW (N8, k);

            std::vector<uint8_t> rise8;
            if (req.opts.onsetReset)
            {
                rise8.assign (static_cast<size_t> (M8), 0u);
                for (int m8 = 0; m8 < M8; ++m8)
                {
                    const int m = colOf8 (m8) + shift6;
                    if (m >= 0 && m < M) rise8[static_cast<size_t> (m8)] = rise2[static_cast<size_t> (m)];
                }
                bp.externalRise = &rise8;
                const double ratio = static_cast<double> (N) / static_cast<double> (N8);
                bp.resetRef = [&, colOf8, ratio] (int c, int f8Idx, int j8) -> bool
                {
                    const int m = colOf8 (f8Idx);
                    const int j = static_cast<int> (std::lround (static_cast<double> (j8) * ratio));
                    if (m < 4 || m >= M || j < 1 || j >= K - 1) return false;
                    if (! rise2[static_cast<size_t> (m)]) return false;
                    const auto& sp = an2.spec[static_cast<size_t> (c)];
                    const size_t o1 = static_cast<size_t> (m) * static_cast<size_t> (K) + static_cast<size_t> (j);
                    const size_t o0 = static_cast<size_t> (m - 4) * static_cast<size_t> (K) + static_cast<size_t> (j);
                    return std::hypot (static_cast<double> (sp.re[o1]), static_cast<double> (sp.im[o1]))
                         > 2.0 * std::hypot (static_cast<double> (sp.re[o0]), static_cast<double> (sp.im[o0]));
                };
            }
            bp.tauOf = [&, colOf8] (int m8) -> double
            {
                const int m = colOf8 (m8);
                return (m >= 0 && m < M) ? taperOf (an2.lay, m) : 0.0;
            };
            bp.shouldCancel = shouldCancel;
            return renderCorePass (an8, f8, bp);
        }, shouldCancel);
    }

    OfflinePool::Subtask<MorphResult> highFuture;
    if (doHigh)
    {
        const Layout lay5 = makeLayout (aHigh, bHigh, N5, H5);
        const int M5 = lay5.frames;
        const double scale = static_cast<double> (HOP) / static_cast<double> (H5);
        auto mfOf = [highFirst = lay5.first, mainFirst = an2.lay.first] (int m5) noexcept -> double
        {
            return (static_cast<double> (highFirst + m5 * H5) + static_cast<double> (N5) * 0.5
                    - (static_cast<double> (mainFirst) + static_cast<double> (N) * 0.5)) / static_cast<double> (HOP);
        };

        mainPP.lp.active = true;
        mainPP.lp.fc = kHighFc;
        mainPP.lp.H.resize (static_cast<size_t> (K));
        for (int k = 0; k < K; ++k) mainPP.lp.H[static_cast<size_t> (k)] = hiW (N, k);
        mainPP.lp.beta.assign (static_cast<size_t> (M), 0.0f);
        for (int m = 0; m < M; ++m)
        {
            const double cPos = static_cast<double> (cOf2048 (m));
            const int m5 = static_cast<int> (std::lround ((cPos - (static_cast<double> (lay5.first) + static_cast<double> (N5) * 0.5)) / static_cast<double> (H5)));
            if (m5 >= 0 && m5 < M5) mainPP.lp.beta[static_cast<size_t> (m)] = static_cast<float> (taperOf (lay5, m5));
        }

        highFuture = pool.submitSubtask<MorphResult> (OfflinePriority::Export, [&, aHigh, bHigh, M5, scale, mfOf] () -> MorphResult
        {
            const Analysis an5 = analyzeParallel (req.excerpt, req.excerptStart, sr, aHigh, bHigh, N5, H5);
            FieldTable f5;
            auto isTimeId = [] (MorphFieldId id) noexcept -> bool
            {
                return id == MorphFieldId::Dx || id == MorphFieldId::Lx || id == MorphFieldId::Lx1
                    || id == MorphFieldId::Lx2 || id == MorphFieldId::Lx3;
            };
            for (size_t id = 0; id < kMorphFieldCount; ++id)
            {
                const auto fidEnum = static_cast<MorphFieldId> (id);
                if (! hasField (req.fields, fidEnum)) continue;
                f5[id].resize (static_cast<size_t> (C));
                const float sc = isTimeId (fidEnum) ? static_cast<float> (scale) : 1.0f;
                const float def = fieldDefault (fidEnum);
                for (int c = 0; c < C; ++c)
                {
                    auto& dst = f5[id][static_cast<size_t> (c)];
                    dst.assign (static_cast<size_t> (M5) * kRows, def);
                    const auto& src = req.fields[id][static_cast<size_t> (c)];
                    for (int m5 = 0; m5 < M5; ++m5)
                    {
                        const double mf = mfOf (m5);
                        const int mA = static_cast<int> (std::floor (mf));
                        const int mB = mA + 1;
                        const float fr = static_cast<float> (mf - static_cast<double> (mA));
                        if (mA < 0 || mA >= M) continue;
                        float* oD = dst.data() + static_cast<size_t> (m5) * kRows;
                        const float* oA = src.data() + static_cast<size_t> (mA) * kRows;
                        if (fr < 1e-4f || mB >= M)
                        {
                            for (int r = 0; r < kRows; ++r) oD[r] = oA[r] * sc;
                        }
                        else
                        {
                            const float* oB = src.data() + static_cast<size_t> (mB) * kRows;
                            const float om = 1.0f - fr;
                            for (int r = 0; r < kRows; ++r) oD[r] = (oA[r] * om + oB[r] * fr) * sc;
                        }
                    }
                }
            }
            const int K5 = N5 / 2 + 1;
            PassParams hp;
            hp.opts = req.opts;
            hp.opts.bass = false;
            hp.opts.highBand = false;
            hp.diffHigh.active = true;
            hp.diffHigh.fc = kHighFc;
            hp.diffHigh.H.resize (static_cast<size_t> (K5));
            for (int k = 0; k < K5; ++k) hp.diffHigh.H[static_cast<size_t> (k)] = hiW (N5, k);
            hp.tauOf = [&, mfOf] (int m5) -> double
            {
                const int m = static_cast<int> (std::lround (mfOf (m5)));
                return (m >= 0 && m < M) ? taperOf (an2.lay, m) : 0.0;
            };
            hp.shouldCancel = shouldCancel;
            return renderCorePass (an5, f5, hp);
        }, shouldCancel);
    }

    // 5. Execute main 2048 pass concurrently with Bass & High threads
    MorphResult mainRes = renderCorePass (an2, req.fields, mainPP);

    MorphResult bassRes, highRes;
    if (doBass) bassRes = bassFuture.get();
    if (doHigh) highRes = highFuture.get();

    if (mainRes.cancelled || bassRes.cancelled || highRes.cancelled)
    {
        mainRes.cancelled = true;
        return mainRes;
    }

    // 6. Sum differential Bass (8192) & High (512) passes onto main (2048) output
    if (doBass || doHigh)
    {
        float peak = 0.0f;
        uint32_t nonFinite = mainRes.nonFinite + bassRes.nonFinite + highRes.nonFinite;
        for (int c = 0; c < C; ++c)
        {
            float* y = mainRes.channels[static_cast<size_t> (c)].data();
            if (doBass)
            {
                const int off = aBass - req.a;
                const auto& d = bassRes.channels[static_cast<size_t> (c)];
                for (size_t t = 0; t < d.size(); ++t)
                {
                    const float v = y[static_cast<size_t> (off) + t] + d[t];
                    if (std::isfinite (v)) y[static_cast<size_t> (off) + t] = v;
                    else ++nonFinite;
                }
            }
            if (doHigh)
            {
                const int off = aHigh - req.a;
                const auto& d = highRes.channels[static_cast<size_t> (c)];
                for (size_t t = 0; t < d.size(); ++t)
                {
                    const float v = y[static_cast<size_t> (off) + t] + d[t];
                    if (std::isfinite (v)) y[static_cast<size_t> (off) + t] = v;
                    else ++nonFinite;
                }
            }
            for (int t = 0; t < len; ++t)
            {
                const float av = y[t] < 0.0f ? -y[t] : y[t];
                if (av > peak) peak = av;
            }
        }
        mainRes.peak = peak;
        mainRes.nonFinite = nonFinite;
    }

    return mainRes;
}

} // namespace xg
