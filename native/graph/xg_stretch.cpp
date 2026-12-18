#include "xg_stretch.h"
#include "xg_fft.h"
#include "xg_offline_pool.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <limits>
#include <numeric>
#include <utility>
#include <vector>

namespace xg
{
namespace
{

struct StretchCancelled {};

void checkCancellation (const std::function<bool()>& shouldCancel)
{
    if (shouldCancel && shouldCancel()) throw StretchCancelled {};
}

constexpr double kPi  = 3.14159265358979323846;
constexpr double kTau = 2.0 * kPi;

inline double clampD (double x, double a, double b) noexcept { return x < a ? a : (x > b ? b : x); }
inline double wrapRad (double x) noexcept { return x - kTau * std::round (x / kTau); }

int nextPow2 (int x) noexcept
{
    int n = 1;
    while (n < x) n <<= 1;
    return n;
}

// P15.2: Uses shared immutable xg::FftPlan from xg_fft.h.

double besselI0 (double x) noexcept
{
    double s = 1.0, t = 1.0;
    for (int k = 1; k < 40; ++k)
    {
        const double r = x / (2.0 * static_cast<double> (k));
        t *= r * r;
        s += t;
        if (t < 1e-14 * s) break;
    }
    return s;
}

std::vector<double> kaiserWin (int n, double beta)
{
    std::vector<double> w (n);
    const double d = besselI0 (beta);
    for (int i = 0; i < n; ++i)
    {
        const double r = 2.0 * static_cast<double> (i) / static_cast<double> (n - 1) - 1.0;
        w[i] = besselI0 (beta * std::sqrt (std::max (0.0, 1.0 - r * r))) / d;
    }
    return w;
}

std::vector<double> lowpassKernel (double fc, double sr, double transHz)
{
    const double A = 90.0;
    const double beta = 0.1102 * (A - 8.7);
    const double dw = kTau * transHz / sr;
    int taps = static_cast<int> (std::ceil ((A - 8.0) / (2.285 * dw))) | 1;
    taps = std::max (31, taps);
    const auto w = kaiserWin (taps, beta);
    std::vector<double> h (taps);
    const double c = 0.5 * static_cast<double> (taps - 1);
    const double f = fc / sr;
    double sum = 0.0;
    for (int i = 0; i < taps; ++i)
    {
        const double x = static_cast<double> (i) - c;
        const double s = (x == 0.0) ? 2.0 * f : std::sin (kTau * f * x) / (kPi * x);
        h[i] = s * w[i];
        sum += h[i];
    }
    for (double& v : h) v /= sum;
    return h;
}

// P14b: Per-job immutable FFT of a crossover lowpass kernel (computed once per band, shared across channels).
struct KernelFft
{
    int taps = 0;
    int center = 0;
    int block = 0;
    int n = 0;
    FftPlan plan;
    std::vector<double> Hr;
    std::vector<double> Hi;
};

KernelFft prepareKernelFft (const std::vector<double>& h)
{
    KernelFft k;
    k.taps = static_cast<int> (h.size());
    k.center = (k.taps - 1) / 2;
    k.block = std::max (4096, nextPow2 (k.taps));
    k.n = nextPow2 (k.block + k.taps - 1);
    k.plan = FftPlan (k.n);
    k.Hr.assign (static_cast<size_t> (k.n), 0.0);
    k.Hi.assign (static_cast<size_t> (k.n), 0.0);
    for (int i = 0; i < k.taps; ++i) k.Hr[static_cast<size_t> (i)] = h[static_cast<size_t> (i)];
    k.plan.run (k.Hr.data(), k.Hi.data());
    return k;
}

std::vector<float> convolveZeroPhase (const std::vector<float>& x, const KernelFft& kfft,
                                     const std::function<bool()>& shouldCancel)
{
    const int L = static_cast<int> (x.size());
    const int taps = kfft.taps;
    const int c = kfft.center;
    const int B = kfft.block;
    const int n = kfft.n;
    const auto& plan = kfft.plan;
    const auto& Hr = kfft.Hr;
    const auto& Hi = kfft.Hi;

    std::vector<double> out (static_cast<size_t> (L + taps), 0.0);
    std::vector<double> re (static_cast<size_t> (n)), im (static_cast<size_t> (n));
    const double invN = 1.0 / static_cast<double> (n);
    for (int s = 0; s < L; s += B)
    {
        checkCancellation (shouldCancel);
        std::fill (re.begin(), re.end(), 0.0);
        std::fill (im.begin(), im.end(), 0.0);
        const int e = std::min (L, s + B);
        for (int i = s; i < e; ++i) re[static_cast<size_t> (i - s)] = static_cast<double> (x[static_cast<size_t> (i)]);
        plan.run (re.data(), im.data());
        for (int k = 0; k < n; ++k)
        {
            const double r = re[static_cast<size_t> (k)] * Hr[static_cast<size_t> (k)]
                           - im[static_cast<size_t> (k)] * Hi[static_cast<size_t> (k)];
            const double ii = re[static_cast<size_t> (k)] * Hi[static_cast<size_t> (k)]
                            + im[static_cast<size_t> (k)] * Hr[static_cast<size_t> (k)];
            re[static_cast<size_t> (k)] = r;
            im[static_cast<size_t> (k)] = -ii;
        }
        plan.run (re.data(), im.data());
        const int lim = std::min (n, e - s + taps - 1);
        for (int i = 0; i < lim && s + i < static_cast<int> (out.size()); ++i)
            out[static_cast<size_t> (s + i)] += re[static_cast<size_t> (i)] * invN;
    }
    std::vector<float> y (static_cast<size_t> (L));
    for (int i = 0; i < L; ++i) y[static_cast<size_t> (i)] = static_cast<float> (out[static_cast<size_t> (i + c)]);
    return y;
}

int ringExtent (const std::vector<double>& h)
{
    double tot = 0.0;
    for (double v : h) tot += v * v;
    const int m = (static_cast<int> (h.size()) - 1) >> 1;
    double acc = 0.0;
    for (int d = m; d >= 0; --d)
    {
        acc += h[m - d] * h[m - d] + (d ? h[m + d] * h[m + d] : 0.0);
        if (acc > tot * 1e-6) return d;
    }
    return 0;
}

std::vector<int> detectOnsets (const std::vector<std::vector<float>>& chs, double sr, double sensitivity,
                               const std::function<bool()>& shouldCancel)
{
    const int L = static_cast<int> (chs[0].size());
    const int C = static_cast<int> (chs.size());
    const int N = nextPow2 (static_cast<int> (std::round (1024.0 * sr / 48000.0)));
    const int H = N / 4;
    const int K = N / 2 + 1;
    const int M = std::max (1, L / H + 1);
    const FftPlan plan (N);

    std::vector<double> w (N);
    for (int i = 0; i < N; ++i) w[i] = 0.5 - 0.5 * std::cos (kTau * i / N);
    std::vector<double> wk (K);
    for (int k = 0; k < K; ++k) wk[k] = std::sqrt (static_cast<double> (k) / std::max (1, K - 1));

    std::vector<double> re (N), im (N), prev (K, 0.0), cur (K, 0.0), of (M, 0.0), eng (M, 0.0), ew (M, 0.0);
    const double invC = 1.0 / static_cast<double> (C);
    for (int m = 0; m < M; ++m)
    {
        checkCancellation (shouldCancel);
        const int s0 = m * H - N / 2;
        std::fill (re.begin(), re.end(), 0.0);
        std::fill (im.begin(), im.end(), 0.0);
        for (int i = 0; i < N; ++i)
        {
            const int t = s0 + i;
            if (t < 0 || t >= L) continue;
            double v = 0.0;
            for (int c = 0; c < C; ++c) v += chs[c][t];
            re[i] = v * invC * w[i];
        }
        plan.run (re.data(), im.data());
        double f = 0.0, e = 0.0, eh = 0.0;
        for (int k = 1; k < K; ++k)
        {
            const double mg = std::hypot (re[k], im[k]);
            const double p = mg * mg;
            e += p;
            eh += p * wk[k];
            cur[k] = std::log1p (1000.0 * mg / N);
            const double d = cur[k] - prev[k];
            if (d > 0.0) f += d * wk[k];
        }
        of[m] = f;
        eng[m] = e;
        ew[m] = eh;
        prev = cur;
    }

    auto sorted = of;
    std::sort (sorted.begin(), sorted.end());
    const double ref = sorted[static_cast<size_t> (std::floor (sorted.size() * 0.98))] > 0.0
                       ? sorted[static_cast<size_t> (std::floor (sorted.size() * 0.98))] : 1.0;
    double emax = 1e-20;
    for (double v : eng) if (v > emax) emax = v;

    const int W = std::max (2, static_cast<int> (std::round (0.15 * sr / H)));
    const int gap = static_cast<int> (std::round (0.045 * sr / H));
    struct On { int t; double strength; };
    std::vector<On> out;
    int last = -100000000;
    std::vector<double> winBuf;
    winBuf.reserve (2 * W + 2);

    for (int m = 1; m < M - 1; ++m)
    {
        const double v = of[m];
        if (!(v > 0.0)) continue;
        bool isMax = true;
        for (int d = -3; d <= 3; ++d)
        {
            const int j = m + d;
            if (d && j >= 0 && j < M && of[j] > v) { isMax = false; break; }
        }
        if (!isMax) continue;
        winBuf.clear();
        for (int j = std::max (0, m - W); j <= std::min (M - 1, m + W); ++j) winBuf.push_back (of[j]);
        std::nth_element (winBuf.begin(), winBuf.begin() + winBuf.size() / 2, winBuf.end());
        const double med = winBuf[winBuf.size() / 2];
        if (v < med * 1.5 / sensitivity + 0.12 * ref / sensitivity) continue;
        if (eng[m] < emax * 1e-6) continue;
        double after = 0.0, before = 0.0;
        int nb = 0;
        for (int d = 0; d <= 2; ++d) if (m + d < M) after = std::max (after, ew[m + d]);
        for (int d = 3; d <= 6; ++d) if (m - d >= 0) { before += ew[m - d]; ++nb; }
        if (nb && after < 2.0 * (before / nb) / sensitivity) continue;
        if (m - last < gap)
        {
            if (!out.empty() && v > out.back().strength) { out.back() = { m * H, v / ref }; last = m; }
            continue;
        }
        out.push_back ({ m * H, v / ref });
        last = m;
    }

    auto mono = [&] (int t) -> double
    {
        if (t < 0 || t >= L) return 0.0;
        double v = 0.0;
        for (int c = 0; c < C; ++c) v += chs[c][t];
        return v;
    };
    auto dd = [&] (int t) -> double { return mono (t) - mono (t - 1); };

    // P14c: Precompute prefix sums of dd(i)^2 over [0, L] so every blockE(t, n) query is O(1).
    std::vector<double> dd2Pref;
    if (! out.empty())
    {
        dd2Pref.resize (static_cast<size_t> (L + 2), 0.0);
        double prevMono = 0.0;
        double acc = 0.0;
        for (int i = 0; i < L; ++i)
        {
            double mVal = 0.0;
            for (int c = 0; c < C; ++c) mVal += chs[c][i];
            const double d = mVal - prevMono;
            acc += d * d;
            dd2Pref[static_cast<size_t> (i + 1)] = acc;
            prevMono = mVal;
        }
        // i == L: mono(L) == 0, so dd(L) = -mono(L - 1)
        acc += prevMono * prevMono;
        dd2Pref[static_cast<size_t> (L + 1)] = acc;
    }
    auto blockE = [&] (int t, int n) -> double
    {
        if (dd2Pref.empty() || n <= 0) return 0.0;
        const int a = std::clamp (t, 0, L + 1);
        const int b = std::clamp (t + n, 0, L + 1);
        if (b <= a) return 0.0;
        const double diff = dd2Pref[static_cast<size_t> (b)] - dd2Pref[static_cast<size_t> (a)];
        return diff > 0.0 ? diff : 0.0;
    };
    auto steepest = [&] (int lo, int hi, int step, int len, int back) -> int
    {
        int best = lo;
        double bv = -1.0;
        for (int t = lo; t <= hi; t += step)
        {
            const double a = blockE (t, len);
            const double b = blockE (t - back, back) / static_cast<double> (back) * static_cast<double> (len);
            const double r = a / (b + 1e-12 * len + 1e-3 * a);
            if (r > bv) { bv = r; best = t; }
        }
        return best;
    };

    std::vector<int> result;
    result.reserve (out.size());
    for (const auto& o : out)
    {
        const int t0 = o.t;
        int t = steepest (std::max (1, t0 - N / 2), std::min (L - 32, t0 + N / 2), 32, 32, 256);
        t = steepest (std::max (1, t - 32), std::min (L - 16, t + 32), 4, 16, 128);
        double mx = 0.0;
        for (int i = t; i < t + 16; ++i) mx = std::max (mx, std::abs (dd (i)));
        int f = t;
        for (int i = t - 4; i < t + 16; ++i) if (std::abs (dd (i)) >= 0.25 * mx) { f = i; break; }
        result.push_back (std::max (0, std::min (L - 1, f)));
    }
    return result;
}

struct Knot { double x, y; };

std::vector<Knot> buildMap (int L, double factor, const std::vector<int>& onsets, double sr,
                            double preSec, double postSec, const std::vector<int>& anchors)
{
    std::vector<int> cuts;
    for (int v : anchors) if (v > 0 && v < L) cuts.push_back (v);
    std::sort (cuts.begin(), cuts.end());
    cuts.erase (std::unique (cuts.begin(), cuts.end()), cuts.end());
    if (!cuts.empty())
    {
        std::vector<int> edges;
        edges.push_back (0);
        for (int v : cuts) edges.push_back (v);
        edges.push_back (L);
        std::vector<Knot> knots;
        for (size_t i = 0; i + 1 < edges.size(); ++i)
        {
            const int a = edges[i], b = edges[i + 1];
            if (b <= a) continue;
            std::vector<int> subOns;
            for (int t : onsets) if (t >= a && t < b) subOns.push_back (t - a);
            const auto sub = buildMap (b - a, factor, subOns, sr, preSec, postSec, {});
            for (const auto& k : sub)
            {
                const Knot shifted { k.x + a, k.y + a * factor };
                if (knots.empty() || shifted.x > knots.back().x) knots.push_back (shifted);
            }
        }
        return knots;
    }

    const double out = L * factor;
    if (std::abs (factor - 1.0) < 1e-9 || onsets.empty())
        return { { 0.0, 0.0 }, { static_cast<double> (L), out } };

    // Keep each detected attack at its proportional output position. Between
    // adjacent attacks, reserve a gap in both source and output so the map
    // stays strictly increasing even under strong compression.
    auto attacks = onsets;
    std::sort (attacks.begin(), attacks.end());
    attacks.erase (std::unique (attacks.begin(), attacks.end()), attacks.end());
    const double reserve = 0.45 * std::min (1.0, factor);
    const double pre = preSec * sr, post = postSec * sr;
    std::vector<Knot> knots { { 0.0, 0.0 } };
    knots.reserve (2 * attacks.size() + 2);
    for (size_t i = 0; i < attacks.size(); ++i)
    {
        const double t = attacks[i];
        const double prev = i == 0 ? 0.0 : attacks[i - 1];
        const double next = i + 1 == attacks.size() ? L : attacks[i + 1];
        const double before = std::min (pre, (t - prev) * reserve);
        const double after = std::min (post, (next - t) * reserve);
        const double target = t * factor;
        if (t > 0.0) knots.push_back ({ t - before, target - before });
        knots.push_back ({ t + after, target + after });
    }
    knots.push_back ({ static_cast<double> (L), out });
    return knots;
}

double evalInverseMap (const std::vector<Knot>& knots, double y) noexcept
{
    const size_t n = knots.size();
    if (y <= knots.front().y) return knots.front().x + (y - knots.front().y);
    if (y >= knots.back().y)  return knots.back().x  + (y - knots.back().y);
    size_t lo = 0, hi = n - 1;
    while (hi - lo > 1)
    {
        const size_t mid = (lo + hi) >> 1;
        if (knots[mid].y <= y) lo = mid; else hi = mid;
    }
    const auto& k0 = knots[lo];
    const auto& k1 = knots[hi];
    return k1.y > k0.y ? k0.x + (y - k0.y) * (k1.x - k0.x) / (k1.y - k0.y) : k0.x;
}

inline double hashRad (int j, int k) noexcept
{
    uint32_t h = static_cast<uint32_t> (j + 1) * 374761393u + static_cast<uint32_t> (k + 1) * 668265263u;
    h = (h ^ (h >> 13)) * 1274126177u;
    h = h ^ (h >> 16);
    return static_cast<double> (h) / 4294967296.0 * kTau - kPi;
}

struct FrameSpec
{
    std::vector<std::vector<double>> cr, ci;
    std::vector<double> fr, fi, fp;
    int at = std::numeric_limits<int>::min();

    FrameSpec (int C, int K)
        : cr (C, std::vector<double> (K, 0.0)), ci (C, std::vector<double> (K, 0.0)),
          fr (K, 0.0), fi (K, 0.0), fp (K, 0.0) {}
};

std::vector<std::vector<float>> stretchBand (const std::vector<std::vector<float>>& xs,
                                             int N, int Hs,
                                             const std::vector<Knot>& knots,
                                             int outLen,
                                             const std::vector<int>& onsets,
                                             double zonePre, double zonePost,
                                             double zoneFade, double zoneLead,
                                             bool stn, const std::function<bool()>& shouldCancel)
{
    const int C = static_cast<int> (xs.size());
    const int L = static_cast<int> (xs[0].size());
    const int K = N / 2 + 1;
    const FftPlan plan (N);

    std::vector<double> w (N);
    for (int i = 0; i < N; ++i) w[i] = 0.5 - 0.5 * std::cos (kTau * i / N);
    std::vector<std::vector<double>> acc (C, std::vector<double> (outLen, 0.0));
    std::vector<double> wsum (outLen, 0.0);
    std::vector<double> re (N), im (N);

    FrameSpec A (C, K), B (C, K), Pv (C, K), Rp (C, K), Rq (C, K);

    const double LEAD = std::max (0.0, std::min (std::round (zoneLead), std::round (zonePre - zoneFade * 0.5)));
    const double FADE = std::max (16.0, std::min (static_cast<double> (N) / 8.0, std::round (zoneFade)));
    double cutLo = -1e9, cutHi = 1e9;
    auto segW = [&] (int i) noexcept -> double
    {
        double v = 1.0;
        if (i < cutLo + FADE * 0.5)
        {
            const double u = (i - (cutLo - FADE * 0.5)) / FADE;
            v = u <= 0.0 ? 0.0 : 0.5 - 0.5 * std::cos (kPi * u);
        }
        if (i > cutHi - FADE * 0.5)
        {
            const double u = ((cutHi + FADE * 0.5) - i) / FADE;
            v *= u <= 0.0 ? 0.0 : 0.5 - 0.5 * std::cos (kPi * u);
        }
        return v;
    };
    auto cutNow = [&] () noexcept { return cutLo > -1e8 || cutHi < 1e8; };

    auto analyse = [&] (FrameSpec& S, int pos)
    {
        std::fill (re.begin(), re.end(), 0.0);
        std::fill (im.begin(), im.end(), 0.0);
        const int s0 = pos - N / 2;
        const int i0 = std::max (0, -s0);
        const int i1 = std::min (N, L - s0);
        const bool seg = cutNow();
        const float* x0 = xs[0].data();
        const float* x1 = C > 1 ? xs[1].data() : nullptr;
        for (int i = i0; i < i1; ++i)
        {
            const int t = s0 + i;
            const double ww = seg ? w[i] * segW (i) : w[i];
            re[i] = x0[t] * ww;
            if (x1) im[i] = x1[t] * ww;
        }
        plan.run (re.data(), im.data());
        for (int k = 0; k < K; ++k)
        {
            const int j = (N - k) & (N - 1);
            const double zr = re[k], zi = im[k], vr = re[j], vi = im[j];
            const double lr = 0.5 * (zr + vr), li = 0.5 * (zi - vi);
            S.cr[0][k] = lr;
            S.ci[0][k] = li;
            if (C > 1)
            {
                const double rr = 0.5 * (zi + vi), ri = -0.5 * (zr - vr);
                S.cr[1][k] = rr;
                S.ci[1][k] = ri;
                const double sr_ = lr + rr, si = li + ri;
                const double sp = sr_ * sr_ + si * si;
                const double pl = lr * lr + li * li;
                const double pr = rr * rr + ri * ri;
                if (sp >= 0.125 * (pl + pr)) { S.fr[k] = sr_; S.fi[k] = si; S.fp[k] = sp; }
                else if (pl >= pr)           { S.fr[k] = lr;  S.fi[k] = li; S.fp[k] = pl; }
                else                         { S.fr[k] = rr;  S.fi[k] = ri; S.fp[k] = pr; }
            }
            else
            {
                S.fr[k] = lr;
                S.fi[k] = li;
                S.fp[k] = lr * lr + li * li;
            }
        }
        S.at = pos;
    };

    std::vector<double> Dc (K, 0.0), D (K, 0.0);
    std::vector<uint8_t> rise (K, 0);
    std::vector<int> peakOf (K, 0), peaks (K, 0);
    const bool useStn = stn && N <= 2048;
    std::vector<double> pref (useStn ? K + 1 : 0, 0.0);

    bool first = true;
    size_t onIdx = 0;
    const int firstC = -N / 2;
    const int frames = static_cast<int> (std::ceil (static_cast<double> (outLen + N) / Hs)) + 1;
    const double invN = 1.0 / static_cast<double> (N);

    for (int j = 0; j < frames; ++j)
    {
        checkCancellation (shouldCancel);
        const int c = firstC + j * Hs;
        const int a = static_cast<int> (std::round (evalInverseMap (knots, c)));
        cutLo = -1e9;
        cutHi = 1e9;
        if (!onsets.empty())
        {
            const auto it = std::upper_bound (onsets.begin(), onsets.end(), a);
            const size_t lo = static_cast<size_t> (it - onsets.begin());
            if (lo < onsets.size() && onsets[lo] - LEAD - a < N * 0.5 + FADE * 0.5 && onsets[lo] - a > zonePre)
                cutHi = onsets[lo] - LEAD - (a - N * 0.5);
            if (lo > 0 && a - onsets[lo - 1] < N * 0.5 + FADE * 0.5 && a - onsets[lo - 1] > zonePost)
                cutLo = onsets[lo - 1] - (a - N * 0.5);
        }

        const bool rate1 = !first && Pv.at == a - Hs;
        const double stretchDev = (!first && !rate1)
                                  ? clampD (std::abs (static_cast<double> (a - Pv.at) / Hs - 1.0) * 1.5, 0.0, 1.0)
                                  : 0.0;
        if (!rate1 && !first)
        {
            const double lo0 = cutLo, hi0 = cutHi;
            cutLo = lo0 > -1e8 ? lo0 + Hs : lo0;
            cutHi = hi0 < 1e8 ? hi0 + Hs : hi0;
            analyse (B, a - Hs);
            cutLo = lo0;
            cutHi = hi0;
        }
        const bool cut = cutNow();
        analyse (A, a);

        if (first) std::fill (D.begin(), D.end(), 0.0);
        else if (rate1) D = Dc;
        else
        {
            for (int k = 0; k < K; ++k)
            {
                const double xr = Pv.fr[k] * B.fr[k] + Pv.fi[k] * B.fi[k];
                const double xi = Pv.fi[k] * B.fr[k] - Pv.fr[k] * B.fi[k];
                D[k] = Dc[k] + std::atan2 (xi, xr);
            }
        }
        first = false;

        int reset = -1;
        while (onIdx < onsets.size() && onsets[onIdx] - zonePre <= a)
        {
            reset = onsets[onIdx];
            ++onIdx;
        }
        if (reset >= 0)
        {
            const double lo0 = cutLo, hi0 = cutHi;
            cutLo = -1e9; cutHi = 1e9;
            analyse (Rp, reset + N / 4);
            analyse (Rq, reset - N / 2 - Hs);
            cutLo = lo0; cutHi = hi0;
        }

        const auto& M = A.fp;
        int np = 0;
        double top = 0.0;
        for (int k = 0; k < K; ++k) if (M[k] > top) top = M[k];
        const double floor = top * 1e-12;
        for (int k = 1; k < K - 1; ++k)
            if (M[k] > floor && M[k] > M[k - 1] && M[k] >= M[k + 1]) peaks[np++] = k;
        if (np == 0)
        {
            for (int k = 0; k < K; ++k) peakOf[k] = k;
        }
        else
        {
            int k = 0;
            for (int i = 0; i < np; ++i)
            {
                int end = K - 1;
                if (i + 1 < np)
                {
                    const int p = peaks[i], q = peaks[i + 1];
                    end = p;
                    for (int t = p; t <= q; ++t) if (M[t] < M[end]) end = t;
                }
                for (; k <= end; ++k) peakOf[k] = peaks[i];
            }
        }

        if (reset >= 0)
            for (int k = 0; k < K; ++k) rise[k] = (Rp.fp[k] > 4.0 * Rq.fp[k] + 1e-24) ? 1 : 0;

        const bool doStn = useStn && stretchDev > 1e-3 && reset < 0 && top > 1e-24;
        if (doStn)
        {
            pref[0] = 0.0;
            for (int k = 0; k < K; ++k) pref[k + 1] = pref[k] + M[k];
        }

        int lastP = -1;
        double cs = 1.0, sn = 0.0, baseD = 0.0;
        for (int k = 0; k < K; ++k)
        {
            const int p = peakOf[k];
            if (p != lastP)
            {
                lastP = p;
                baseD = (reset >= 0 && rise[p]) ? 0.0 : wrapRad (D[p]);
                cs = std::cos (baseD);
                sn = std::sin (baseD);
                Dc[p] = baseD;
            }
            Dc[k] = Dc[p];
            double cRot = cs, sRot = sn;
            if (doStn && k > 1 && k < K - 2)
            {
                const int kLo = k > 6 ? k - 6 : 1;
                const int kHi = k < K - 7 ? k + 6 : K - 2;
                const double meanP = (pref[kHi + 1] - pref[kLo]) / static_cast<double> (kHi - kLo + 1);
                double maxP = 0.0;
                for (int u = kLo; u <= kHi; ++u) if (M[u] > maxP) maxP = M[u];
                const double tonal = clampD ((maxP / (meanP + 1e-30) - 3.6) / 2.0, 0.0, 1.0);
                const double nMix = (1.0 - tonal) * stretchDev;
                if (nMix > 0.02)
                {
                    const double d = baseD + nMix * hashRad (j, k);
                    cRot = std::cos (d);
                    sRot = std::sin (d);
                }
            }
            const bool edge = (k == 0 || k == N / 2);
            const double lr = A.cr[0][k], li = A.ci[0][k];
            const double yl_r = lr * cRot - li * sRot;
            const double yl_i = edge ? 0.0 : lr * sRot + li * cRot;
            double yr_r = 0.0, yr_i = 0.0;
            if (C > 1)
            {
                const double rr = A.cr[1][k], ri = A.ci[1][k];
                yr_r = rr * cRot - ri * sRot;
                yr_i = edge ? 0.0 : rr * sRot + ri * cRot;
            }
            re[k] = yl_r - yr_i;
            im[k] = -(yl_i + yr_r);
            if (k > 0 && k < N / 2)
            {
                re[N - k] = yl_r + yr_i;
                im[N - k] = -(yr_r - yl_i);
            }
        }
        plan.run (re.data(), im.data());
        const int s0 = c - N / 2;
        const int i0 = std::max (0, -s0);
        const int i1 = std::min (N, outLen - s0);
        for (int i = i0; i < i1; ++i)
        {
            const int t = s0 + i;
            const double ww = cut ? w[i] * segW (i) : w[i];
            acc[0][t] += re[i] * invN * ww;
            if (C > 1) acc[1][t] += -im[i] * invN * ww;
            wsum[t] += ww * ww;
        }
        std::swap (Pv, A);
    }

    std::vector<std::vector<float>> out (C, std::vector<float> (outLen, 0.0f));
    for (int c = 0; c < C; ++c)
        for (int t = 0; t < outLen; ++t)
            out[c][t] = wsum[t] > 1e-9 ? static_cast<float> (acc[c][t] / wsum[t]) : 0.0f;
    return out;
}

// P14b: Per-job immutable polyphase Kaiser-Bessel sinc table (computed once per step, shared across channels).
struct SincTable
{
    static constexpr int kPhases = 512;
    int half = 0;
    int span = 0;
    std::vector<double> tab;
};

SincTable prepareSincTable (double step)
{
    SincTable st;
    const double cut = std::min (1.0, 1.0 / step) * 0.97;
    st.half = static_cast<int> (std::ceil (32.0 / cut));
    constexpr int PH = SincTable::kPhases;
    constexpr double beta = 9.0;
    st.span = 2 * st.half + 1;
    const double i0Beta = besselI0 (beta);
    st.tab.resize (static_cast<size_t> (st.span) * static_cast<size_t> (PH + 1));
    for (int ph = 0; ph <= PH; ++ph)
    {
        for (int k = -st.half; k <= st.half; ++k)
        {
           #if ! defined(XG_SINC_FORCE_UNPAIRED_TABLE)
            // Reflection (ph,k) -> (PH-ph,1-k) negates d exactly on this
            // power-of-two phase grid. Reuse the even Kaiser window term,
            // but evaluate each signed sinc formula independently as before.
            const int mirrorPhase = PH - ph;
            const int mirrorK = 1 - k;
            const bool paired = mirrorK >= -st.half && mirrorK <= st.half;
            if (paired && (mirrorPhase < ph || (mirrorPhase == ph && mirrorK < k)))
                continue;
           #endif
            const double d = static_cast<double> (k) - static_cast<double> (ph) / PH;
            const double u = d / (st.half + 1);
            const double win = std::abs (u) >= 1.0 ? 0.0 : besselI0 (beta * std::sqrt (1.0 - u * u)) / i0Beta;
            const double s = (d == 0.0) ? cut : std::sin (kPi * cut * d) / (kPi * d);
            st.tab[static_cast<size_t> (ph * st.span + k + st.half)] = s * win;
           #if ! defined(XG_SINC_FORCE_UNPAIRED_TABLE)
            if (paired)
            {
                const double md = static_cast<double> (mirrorK) - static_cast<double> (mirrorPhase) / PH;
                const double ms = (md == 0.0) ? cut : std::sin (kPi * cut * md) / (kPi * md);
                st.tab[static_cast<size_t> (mirrorPhase * st.span + mirrorK + st.half)] = ms * win;
            }
           #endif
        }
    }
    return st;
}

#if defined(XG_SINC_FORCE_SCALAR_RENDER)
std::vector<float> resampleSinc (const std::vector<float>& x, double step, int outLen,
                                 const SincTable& st,
                                 const std::function<bool()>& shouldCancel)
{
    constexpr int PH = SincTable::kPhases;
    const int half = st.half;
    const int span = st.span;
    const auto& tab = st.tab;
    const int L = static_cast<int> (x.size());
    std::vector<float> y (static_cast<size_t> (outLen), 0.0f);
    for (int n = 0; n < outLen; ++n)
    {
        if ((n % 1024) == 0) checkCancellation (shouldCancel);
        const double pos = n * step;
        const int i = static_cast<int> (std::floor (pos));
        const double fr = pos - i;
        const double f = fr * PH;
        const int p0 = static_cast<int> (std::floor (f));
        const double pf = f - p0;
        const int o0 = p0 * span;
        const int o1 = std::min (PH, p0 + 1) * span;
        double v = 0.0;
        for (int k = -half; k <= half; ++k)
        {
            const int t = i - k;
            if (t < 0 || t >= L) continue;
            const int idx = -k + half;
            v += x[static_cast<size_t> (t)]
               * (tab[static_cast<size_t> (o0 + idx)] * (1.0 - pf) + tab[static_cast<size_t> (o1 + idx)] * pf);
        }
        y[static_cast<size_t> (n)] = static_cast<float> (v);
    }
    return y;
}

#endif

std::vector<std::vector<float>> resampleSincChannels (const std::vector<std::vector<float>>& xs,
                                                        double step, int outLen,
                                                        const SincTable& st,
                                                        const std::function<bool()>& shouldCancel)
{
    const int C = static_cast<int> (xs.size());
    std::vector<std::vector<float>> out (static_cast<size_t> (C));
   #if defined(XG_SINC_FORCE_SCALAR_RENDER)
    for (int c = 0; c < C; ++c)
        out[c] = resampleSinc (xs[c], step, outLen, st, shouldCancel);
   #else
    constexpr int PH = SincTable::kPhases;
    const int half = st.half;
    const int span = st.span;
    const auto& tab = st.tab;
    const int L = static_cast<int> (xs[0].size());
    const float* x0 = xs[0].data();
    const float* x1 = C > 1 ? xs[1].data() : nullptr;
    for (auto& ch : out) ch.resize (static_cast<size_t> (outLen), 0.0f);
    float* y0 = out[0].data();
    float* y1 = C > 1 ? out[1].data() : nullptr;

    // Output samples have no dependency on one another. Each range owns
    // disjoint samples in both channels; each tap sum keeps its old order.
    // Interpolate the identical coefficient once for both stereo channels.
    auto renderRange = [&] (int begin, int end)
    {
        for (int n = begin; n < end; ++n)
        {
            if ((n % 1024) == 0) checkCancellation (shouldCancel);
            const double pos = n * step;
            const int i = static_cast<int> (std::floor (pos));
            const double fr = pos - i;
            const double f = fr * PH;
            const int p0 = static_cast<int> (std::floor (f));
            const double pf = f - p0;
            const int o0 = p0 * span;
            const int o1 = std::min (PH, p0 + 1) * span;
            double v0 = 0.0, v1 = 0.0;
            // Equivalent bounds to the original per-tap skip test.
            const int first = std::max (-half, i - (L - 1));
            const int last = std::min (half, i);
            for (int k = first; k <= last; ++k)
            {
                const int t = i - k;
                const int idx = -k + half;
                const double weight = tab[static_cast<size_t> (o0 + idx)] * (1.0 - pf)
                                    + tab[static_cast<size_t> (o1 + idx)] * pf;
                v0 += x0[t] * weight;
                if (x1) v1 += x1[t] * weight;
            }
            y0[n] = static_cast<float> (v0);
            if (y1) y1[n] = static_cast<float> (v1);
        }
    };
    auto& pool = OfflinePool::global();
    const int workers = static_cast<int> (pool.concurrencyLimit());
    const int blocks = (outLen + 1023) / 1024;
    const int chunkLen = 1024 * std::clamp ((blocks + 2 * workers - 1) / (2 * workers), 1, 8);
    if (workers > 1 && outLen >= 4096)
    {
        const int chunks = (outLen + chunkLen - 1) / chunkLen;
        pool.parallelFor (chunks, OfflinePriority::Export,
            [&] (int chunk)
            {
                renderRange (chunk * chunkLen, std::min (outLen, (chunk + 1) * chunkLen));
            }, shouldCancel);
    }
    else
    {
        pool.parallelFor (1, OfflinePriority::Export,
            [&] (int) { renderRange (0, outLen); }, shouldCancel);
    }
    checkCancellation (shouldCancel);
   #endif
    return out;
}

std::vector<std::vector<float>> preserveFormants (const std::vector<std::vector<float>>& shifted,
                                                  const std::vector<std::vector<float>>& orig,
                                                  double sr, double time, double pitch,
                                                  const std::function<bool()>& shouldCancel)
{
    const int C = static_cast<int> (shifted.size());
    const int outLen = static_cast<int> (shifted[0].size());
    const int inLen = static_cast<int> (orig[0].size());
    const int N = nextPow2 (static_cast<int> (std::round (2048.0 * sr / 48000.0)));
    const int H = N >> 2;
    const int K = (N >> 1) + 1;
    // Large transpositions can exhaust the regular envelope correction.
    // Open attenuation gradually. Keep boost conservative on upward shifts
    // until the pitch ratio exceeds 1.5, where the target bands are farther away.
    constexpr double baseLogGain = 2.07, extraLogGain = 0.92;
    const double logPitch = std::log (pitch);
    const double attenuationLimit = baseLogGain
        + std::clamp (4.0 * (std::abs (logPitch) - std::log (1.25)), 0.0, extraLogGain);
    const double boostLimit = logPitch > 0.0
        ? baseLogGain + std::clamp (8.0 * (logPitch - std::log (1.5)), 0.0, extraLogGain)
        : attenuationLimit;
    constexpr int R = 256;
    const double minHz = 60.0;
    const double maxHz = std::min (16000.0, sr * 0.46);
    const double span = std::log (maxHz / minHz);
    const double binHz = sr / N;
    const int maxEnvWidth = std::max (2, static_cast<int> (std::round ((R - 1) * (std::log (2.0) / 5.0) / span)));
    // Keep the original proportional smoothing at low frequencies, but
    // limit the growth of its Hz bandwidth at higher formants. A two-row
    // floor avoids collapsing onto individual FFT bins. Both envelopes use
    // the same resolution and retain the existing gain and RMS limits.
    std::vector<int> envWidth (R);
    for (int r = 0; r < R; ++r)
    {
        const double hz = minHz * std::exp (static_cast<double> (r) / (R - 1) * span);
        const int radius = static_cast<int> (std::round ((R - 1) * std::log1p (220.0 / hz) / span));
        envWidth[r] = std::clamp (radius, 2, maxEnvWidth);
    }
    const FftPlan plan (N);

    std::vector<double> w (N);
    for (int i = 0; i < N; ++i) w[i] = 0.5 - 0.5 * std::cos (kTau * i / N);
    std::vector<int> row0 (K), row1 (K), rowIdx (K), rk0 (R);
    std::vector<double> rowF (K), rkf (R), bandW (K);
    for (int k = 0; k < K; ++k)
    {
        const double hz = k * binHz;
        const double u = hz >= minHz ? std::log (hz / minHz) / span : -1.0;
        const double rp = clampD (u, 0.0, 1.0) * (R - 1);
        const int r0 = static_cast<int> (rp);
        rowIdx[k] = static_cast<int> (std::round (rp));
        row0[k] = r0;
        row1[k] = r0 < R - 1 ? r0 + 1 : r0;
        rowF[k] = rp - r0;
        bandW[k] = clampD ((hz - 60.0) / 35.0, 0.0, 1.0) * clampD ((maxHz - hz) / (maxHz * 0.12), 0.0, 1.0);
    }
    for (int r = 0; r < R; ++r)
    {
        const double kf = minHz * std::exp (static_cast<double> (r) / (R - 1) * span) / binHz;
        rk0[r] = static_cast<int> (std::floor (kf));
        rkf[r] = kf - rk0[r];
    }

    std::vector<std::vector<double>> acc (C, std::vector<double> (outLen, 0.0));
    std::vector<double> wsum (outLen, 0.0);
    const int frames = static_cast<int> (std::ceil (static_cast<double> (outLen + N) / H)) + 1;
    const int firstC = -N / 2;
    const double invN = 1.0 / static_cast<double> (N);

    // Each output sample belongs to exactly one chunk. Recompute the few
    // overlapping boundary frames, then add only to that chunk's sample range.
    // That keeps the original ascending frame summation order for every
    // sample, without atomics, separate full-length accumulators, or a reduce.
    auto renderRange = [&] (int outBegin, int outEnd, int frameBegin, int frameEnd)
    {
        std::vector<double> raw (R), tmp (R), cs (R + 1);
        auto envOf = [&] (const std::vector<double>& mag, std::vector<double>& out)
        {
            std::fill (raw.begin(), raw.end(), -1e9);
            for (int k = 1; k < K - 1; ++k)
            {
                const double hz = k * binHz;
                if (hz < minHz || hz > maxHz) continue;
                if (mag[k] > raw[rowIdx[k]]) raw[rowIdx[k]] = mag[k];
            }
            for (int r = 0; r < R; ++r)
            {
                const int k0 = rk0[r];
                if (k0 >= 1 && k0 < K - 1)
                {
                    const double v = mag[k0] * (1.0 - rkf[r]) + mag[k0 + 1] * rkf[r];
                    if (v > raw[r]) raw[r] = v;
                }
                raw[r] = std::log (raw[r] > 1e-9 ? raw[r] : 1e-9);
            }
            // Monotonic deque computes the exact sliding maximum over [r - envWidth[r], r + envWidth[r]]
            // in O(R) because both lo(r) and hi(r) are monotonically non-decreasing in r.
            int dqHead = 0, dqTail = 0;
            int dqIdx[256];
            int pushed = 0;
            for (int r = 0; r < R; ++r)
            {
                const int lo = std::max (0, r - envWidth[r]);
                const int hi = std::min (R - 1, r + envWidth[r]);
                while (pushed <= hi)
                {
                    const double v = raw[pushed];
                    while (dqTail > dqHead && raw[dqIdx[dqTail - 1]] <= v) --dqTail;
                    dqIdx[dqTail++] = pushed++;
                }
                while (dqHead < dqTail && dqIdx[dqHead] < lo) ++dqHead;
                tmp[r] = raw[dqIdx[dqHead]];
            }
            cs[0] = 0.0;
            for (int r = 0; r < R; ++r) cs[r + 1] = cs[r] + tmp[r];
            for (int r = 0; r < R; ++r)
            {
                const int lo = std::max (0, r - envWidth[r]);
                const int hi = std::min (R - 1, r + envWidth[r]);
                out[r] = (cs[hi + 1] - cs[lo]) / static_cast<double> (hi - lo + 1);
            }
        };

        std::vector<double> re (N), im (N), magS (K), magO (K), envS (R), envO (R);
        std::vector<double> lR (K), lI (K), rR (K), rI (K);
        for (int f = frameBegin; f < frameEnd; ++f)
        {
            checkCancellation (shouldCancel);
            const int c = firstC + f * H;
            const int s0 = c - N / 2;
            const int co = static_cast<int> (std::round (c / std::max (1e-6, time)));
            const int so = co - N / 2;
            std::fill (re.begin(), re.end(), 0.0);
            std::fill (im.begin(), im.end(), 0.0);
            const int o0 = std::max (0, -so), o1 = std::min (N, inLen - so);
            for (int i = o0; i < o1; ++i)
            {
                re[i] = orig[0][so + i] * w[i];
                if (C > 1) im[i] = orig[1][so + i] * w[i];
            }
            plan.run (re.data(), im.data());
            double eO = 0.0;
            for (int k = 0; k < K; ++k)
            {
                const int j = (N - k) & (N - 1);
                const double lr = 0.5 * (re[k] + re[j]), li = 0.5 * (im[k] - im[j]);
                double p = lr * lr + li * li;
                if (C > 1)
                {
                    const double rr = 0.5 * (im[k] + im[j]), ri = -0.5 * (re[k] - re[j]);
                    p = 0.5 * (p + rr * rr + ri * ri);
                }
                magO[k] = std::sqrt (p);
                eO += p;
            }

            std::fill (re.begin(), re.end(), 0.0);
            std::fill (im.begin(), im.end(), 0.0);
            const int i0 = std::max (0, -s0), i1 = std::min (N, outLen - s0);
            for (int i = i0; i < i1; ++i)
            {
                re[i] = shifted[0][s0 + i] * w[i];
                if (C > 1) im[i] = shifted[1][s0 + i] * w[i];
            }
            plan.run (re.data(), im.data());
            double eS = 0.0;
            for (int k = 0; k < K; ++k)
            {
                const int j = (N - k) & (N - 1);
                lR[k] = 0.5 * (re[k] + re[j]);
                lI[k] = 0.5 * (im[k] - im[j]);
                double p = lR[k] * lR[k] + lI[k] * lI[k];
                if (C > 1)
                {
                    rR[k] = 0.5 * (im[k] + im[j]);
                    rI[k] = -0.5 * (re[k] - re[j]);
                    p = 0.5 * (p + rR[k] * rR[k] + rI[k] * rI[k]);
                }
                magS[k] = std::sqrt (p);
                eS += p;
            }

            if (eO > 1e-14 && eS > 1e-14)
            {
                envOf (magO, envO);
                envOf (magS, envS);
                double eAfter = 0.0;
                for (int k = 1; k < K - 1; ++k)
                {
                    const double fr = rowF[k];
                    const double eo = envO[row0[k]] * (1.0 - fr) + envO[row1[k]] * fr;
                    const double es = envS[row0[k]] * (1.0 - fr) + envS[row1[k]] * fr;
                    const double g = std::exp (clampD ((eo - es) * 0.92, -attenuationLimit, boostLimit) * bandW[k]);
                    lR[k] *= g; lI[k] *= g;
                    if (C > 1) { rR[k] *= g; rI[k] *= g; }
                    eAfter += magS[k] * magS[k] * g * g;
                }
                const double rmsNorm = eAfter > 1e-14 ? clampD (std::sqrt (eS / eAfter), 0.35, 2.5) : 1.0;
                for (int k = 1; k < K - 1; ++k)
                {
                    lR[k] *= rmsNorm; lI[k] *= rmsNorm;
                    if (C > 1) { rR[k] *= rmsNorm; rI[k] *= rmsNorm; }
                }
            }

            for (int k = 0; k < K; ++k)
            {
                const double lr = lR[k], li = (k == 0 || k == N / 2) ? 0.0 : lI[k];
                const double rr = C > 1 ? rR[k] : 0.0;
                const double ri = (C > 1 && k > 0 && k < N / 2) ? rI[k] : 0.0;
                re[k] = lr - ri;
                im[k] = -(li + rr);
                if (k > 0 && k < N / 2)
                {
                    re[N - k] = lr + ri;
                    im[N - k] = -(rr - li);
                }
            }
            plan.run (re.data(), im.data());
            const int add0 = std::max (i0, outBegin - s0);
            const int add1 = std::min (i1, outEnd - s0);
            for (int i = add0; i < add1; ++i)
            {
                const int t = s0 + i;
                const double ww = w[i];
                acc[0][t] += re[i] * invN * ww;
                if (C > 1) acc[1][t] += -im[i] * invN * ww;
                wsum[t] += ww * ww;
            }
        }
    };

    auto& pool = OfflinePool::global();
   #if ! defined(XG_FORMANT_FORCE_SERIAL)
    const int hops = (outLen + H - 1) / H;
    const int workers = static_cast<int> (pool.concurrencyLimit());
    // Keep chunks short enough for the existing pool's Preview/Export policy.
    // Small ranges stay serial; larger ones use at most the existing worker cap.
    const int chunkHops = std::clamp ((hops + 2 * workers - 1) / (2 * workers), 16, 64);
    if (workers > 1 && hops >= 32)
    {
        const int chunks = (hops + chunkHops - 1) / chunkHops;
        pool.parallelFor (chunks, OfflinePriority::Export,
            [&] (int chunk)
            {
                const int outBegin = chunk * chunkHops * H;
                const int outEnd = std::min (outLen, (chunk + 1) * chunkHops * H);
                // Frame f covers [f*H - N, f*H). A frame overlaps this output
                // range iff f*H > outBegin and f*H - N < outEnd.
                const int frameBegin = outBegin / H + 1;
                const int frameEnd = std::min (frames, (outEnd + N + H - 1) / H);
                renderRange (outBegin, outEnd, frameBegin, frameEnd);
            }, shouldCancel);
    }
    else
   #endif
    {
        // Preserve the original serial arithmetic for short jobs, one worker
        // or an explicitly forced serial reference, still under the pool cap.
        pool.parallelFor (1, OfflinePriority::Export,
            [&] (int) { renderRange (0, outLen, 0, frames); }, shouldCancel);
    }
    checkCancellation (shouldCancel);

    std::vector<std::vector<float>> out (C, std::vector<float> (outLen, 0.0f));
    for (int c = 0; c < C; ++c)
        for (int t = 0; t < outLen; ++t)
            out[c][t] = wsum[t] > 1e-9 ? static_cast<float> (acc[c][t] / wsum[t]) : 0.0f;
    return out;
}

} // namespace

StretchResult stretchHybrid (const std::vector<std::vector<float>>& inputChannels,
                             double sampleRate,
                             const StretchOptions& opts,
                             const std::function<bool()>& shouldCancel)
try
{
    checkCancellation (shouldCancel);
    StretchResult res;
    if (inputChannels.empty() || inputChannels.front().empty()
        || ! std::isfinite (sampleRate) || sampleRate < 8000.0 || sampleRate > 384000.0
        || ! std::isfinite (opts.time) || opts.time < 0.125 || opts.time > 8.0
        || ! std::isfinite (opts.pitch) || opts.pitch < 0.25 || opts.pitch > 4.0
        || (opts.transients && (! std::isfinite (opts.sensitivity) || opts.sensitivity <= 0.0)))
        return res;

    const size_t channels = std::min (size_t { 2 }, inputChannels.size());
    const size_t frames = inputChannels.front().size();
    // Bound the Float32 cost of each planar PCM buffer before copying or allocating it.
    constexpr size_t maxPcmBytes = 256 * 1024 * 1024;
    const size_t maxFrames = maxPcmBytes / (channels * sizeof (float));
    if (frames > maxFrames || (channels == 2 && inputChannels[1].size() != frames))
        return res;

    const double pitch = opts.pitch;
    const double q = opts.time * pitch;
    const double target = std::round (frames * opts.time);
    const double intermediate = std::round (frames * q);
    if (target > maxFrames || intermediate > maxFrames)
        return res;

    const int C = static_cast<int> (channels);
    const int L = static_cast<int> (frames);
    const int outLen = std::max (1, static_cast<int> (target));
    const int pvLen = std::max (1, static_cast<int> (intermediate));
    std::vector<std::vector<float>> xs (inputChannels.begin(), inputChannels.begin() + C);
    for (int c = 0; c < C; ++c)
        for (float& v : xs[c])
            if (! std::isfinite (v)) v = 0.0f;

    if (std::abs (q - 1.0) < 1e-12 && std::abs (pitch - 1.0) < 1e-12)
    {
        res.channels = std::move (xs);
        return res;
    }

    constexpr double kZonePre  = 0.022;
    constexpr double kZonePost = 0.035;
    constexpr double kZoneFade = 0.004;

    if (opts.transients)
        res.onsets = detectOnsets (xs, sampleRate, opts.sensitivity, shouldCancel);

    const auto knots = buildMap (L, static_cast<double> (pvLen) / static_cast<double> (L),
                                 res.onsets, sampleRate, kZonePre, kZonePost, opts.anchors);

    const double sc = sampleRate / 48000.0;
    const double nyqCap = sampleRate * 0.45;
    const double crossFc[3]    = { std::min (300.0, nyqCap * 0.25),
                                   std::min (1500.0, nyqCap * 0.55),
                                   std::min (6000.0, nyqCap) };
    const double crossTrans[3] = { std::min (160.0, crossFc[0] * 0.5),
                                   std::min (600.0, (crossFc[1] - crossFc[0]) * 0.5),
                                   std::min (2000.0, std::max (80.0, sampleRate * 0.5 - crossFc[2])) };
    const int    bandN[4]      = { nextPow2 (static_cast<int> (std::round (8192.0 * sc))),
                                   nextPow2 (static_cast<int> (std::round (4096.0 * sc))),
                                   nextPow2 (static_cast<int> (std::round (2048.0 * sc))),
                                   nextPow2 (static_cast<int> (std::round ( 512.0 * sc))) };

    std::vector<std::vector<double>> kernels (3);
    int leadExt[4] = { 0, 0, 0, 0 };
    for (int i = 0; i < 3; ++i) kernels[i] = lowpassKernel (crossFc[i], sampleRate, crossTrans[i]);
    for (int bi = 0; bi < 4; ++bi)
    {
        const int prevR = bi > 0 ? ringExtent (kernels[bi - 1]) : 0;
        const int nextR = bi < 3 ? ringExtent (kernels[bi]) : 0;
        leadExt[bi] = std::max (prevR, nextR);
    }

    // Exact complementary 4-band split (per-band immutable KernelFft reused across channels)
    std::vector<std::vector<std::vector<float>>> bands (4);
    auto rest = xs;
    for (int bi = 0; bi < 4; ++bi)
    {
        checkCancellation (shouldCancel);
        if (bi < 3)
        {
            const KernelFft kfft = prepareKernelFft (kernels[bi]);
            bands[bi].resize (C);
            for (int c = 0; c < C; ++c)
            {
                bands[bi][c] = convolveZeroPhase (rest[c], kfft, shouldCancel);
                for (int i = 0; i < L; ++i) rest[c][i] -= bands[bi][c][i];
            }
        }
        else
        {
            bands[bi] = std::move (rest);
        }
    }

    // P14a: Parallel stretching across all 4 bands via shared process-wide OfflinePool.
    std::vector<std::vector<std::vector<float>>> bandOut (4);
    OfflinePool::global().parallelFor (
        4, OfflinePriority::Export,
        [&] (int bi)
        {
            bandOut[static_cast<size_t> (bi)] = stretchBand (
                bands[bi], bandN[bi], bandN[bi] / 4, knots, pvLen,
                res.onsets, kZonePre * sampleRate, kZonePost * sampleRate,
                kZoneFade * sampleRate, static_cast<double> (leadExt[bi]), opts.stn, shouldCancel);
        },
        shouldCancel);

    // Deterministic band summation in fixed 0..3 order.
    std::vector<std::vector<float>> pv (C, std::vector<float> (pvLen, 0.0f));
    for (int bi = 0; bi < 4; ++bi)
    {
        checkCancellation (shouldCancel);
        const auto& y = bandOut[static_cast<size_t> (bi)];
        for (int c = 0; c < C; ++c)
            for (int t = 0; t < pvLen; ++t)
                pv[c][t] += y[c][t];
    }

    std::vector<std::vector<float>> out;
    if (std::abs (pitch - 1.0) < 1e-12)
    {
        out = std::move (pv);
    }
    else
    {
        const double step = static_cast<double> (pvLen) / static_cast<double> (outLen);
        const SincTable stab = prepareSincTable (step);
        out = resampleSincChannels (pv, step, outLen, stab, shouldCancel);
    }

    if (opts.formant && std::abs (pitch - 1.0) > 1e-6)
        out = preserveFormants (out, xs, sampleRate, opts.time, pitch, shouldCancel);

    checkCancellation (shouldCancel);
    res.channels = std::move (out);
    return res;
}
catch (const StretchCancelled&)
{
    StretchResult res;
    res.cancelled = true;
    return res;
}

} // namespace xg
