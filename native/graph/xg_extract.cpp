#include "xg_extract.h"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstring>
#include <future>
#include <limits>
#include <thread>

namespace xg
{
namespace
{

constexpr double kPi    = 3.1415926535897932384626433832795;
constexpr double kTau   = 6.2831853071795864769252867665590;
constexpr double kMinHz = 30.0;
constexpr int    kMaskRows = 1024;

inline double maxHzForSr (double sr)
{
    return std::min (20000.0, sr * 0.5 * 0.98);
}

inline double clampD (double v, double lo, double hi)
{
    return v < lo ? lo : (v > hi ? hi : v);
}

inline float clampF (float v, float lo, float hi)
{
    return v < lo ? lo : (v > hi ? hi : v);
}

inline int clampI (int v, int lo, int hi)
{
    return v < lo ? lo : (v > hi ? hi : v);
}

inline uint32_t readU32LE (const uint8_t* p)
{
    uint32_t v = 0;
    std::memcpy (&v, p, sizeof (v));
    return v;
}

inline int32_t readI32LE (const uint8_t* p)
{
    int32_t v = 0;
    std::memcpy (&v, p, sizeof (v));
    return v;
}

inline float readF32LE (const uint8_t* p)
{
    float v = 0.0f;
    std::memcpy (&v, p, sizeof (v));
    return v;
}

inline double readF64LE (const uint8_t* p)
{
    double v = 0.0;
    std::memcpy (&v, p, sizeof (v));
    return v;
}

// Self-contained radix-2 iterative Cooley-Tukey FFT (float64 precision, thread-local reusable).
struct FftPlan
{
    int N = 0;
    int log2N = 0;
    std::vector<int>    bitrev;
    std::vector<double> cosT;
    std::vector<double> sinT;
    std::vector<double> win;

    explicit FftPlan (int n) : N (n)
    {
        log2N = 0;
        for (int t = n; t > 1; t >>= 1) ++log2N;
        bitrev.resize ((size_t) N);
        for (int i = 0; i < N; ++i)
        {
            int r = 0;
            for (int b = 0; b < log2N; ++b)
                r |= ((i >> b) & 1) << (log2N - 1 - b);
            bitrev[(size_t) i] = r;
        }
        cosT.resize ((size_t) (N / 2));
        sinT.resize ((size_t) (N / 2));
        for (int i = 0; i < N / 2; ++i)
        {
            const double ang = -kTau * (double) i / (double) N;
            cosT[(size_t) i] = std::cos (ang);
            sinT[(size_t) i] = std::sin (ang);
        }
        win.resize ((size_t) N);
        for (int i = 0; i < N; ++i)
            win[(size_t) i] = 0.5 - 0.5 * std::cos (kTau * (double) i / (double) N);
    }

    void fft (double* re, double* im) const
    {
        for (int i = 0; i < N; ++i)
        {
            const int j = bitrev[(size_t) i];
            if (j > i)
            {
                std::swap (re[i], re[j]);
                std::swap (im[i], im[j]);
            }
        }
        for (int len = 2; len <= N; len <<= 1)
        {
            const int half = len >> 1;
            const int step = N / len;
            for (int i = 0; i < N; i += len)
            {
                for (int j = 0; j < half; ++j)
                {
                    const double wr = cosT[(size_t) (j * step)];
                    const double wi = sinT[(size_t) (j * step)];
                    const int u = i + j;
                    const int v = u + half;
                    const double tr = re[v] * wr - im[v] * wi;
                    const double ti = re[v] * wi + im[v] * wr;
                    re[v] = re[u] - tr;
                    im[v] = im[u] - ti;
                    re[u] += tr;
                    im[u] += ti;
                }
            }
        }
    }

    void ifft (double* re, double* im) const
    {
        for (int i = 0; i < N; ++i) im[i] = -im[i];
        fft (re, im);
        const double invN = 1.0 / (double) N;
        for (int i = 0; i < N; ++i)
        {
            re[i] *= invN;
            im[i] = -im[i] * invN;
        }
    }
};

struct MaskGrid
{
    int    M        = 0;
    int    R        = kMaskRows;
    int    hop      = 256;
    int    first    = 0;     // sample centre of column m is first + m * hop
    float  minU     = 0.0f;
    float  maxU     = 1.0f;
    std::vector<float> data; // [m * R + r]

    float sampleBilinear (double sampleCenter, double u, bool keepSub, bool keepTop) const
    {
        if (M <= 0 || R <= 0) return 0.0f;
        if (u < 0.0)
        {
            if (! keepSub) return 0.0f;
            u = 0.0;
        }
        else if (u > 1.0)
        {
            if (! keepTop) return 0.0f;
            u = 1.0;
        }

        const double mf = clampD ((sampleCenter - (double) first) / (double) hop, 0.0, (double) (M - 1));
        const double rf = clampD (u * (double) (R - 1), 0.0, (double) (R - 1));
        const int m0 = (int) std::floor (mf);
        const int m1 = std::min (M - 1, m0 + 1);
        const float tm = (float) (mf - (double) m0);

        const int r0 = (int) std::floor (rf);
        const int r1 = std::min (R - 1, r0 + 1);
        const float tr = (float) (rf - (double) r0);

        const float v00 = data[(size_t) m0 * (size_t) R + (size_t) r0];
        const float v01 = data[(size_t) m0 * (size_t) R + (size_t) r1];
        const float v10 = data[(size_t) m1 * (size_t) R + (size_t) r0];
        const float v11 = data[(size_t) m1 * (size_t) R + (size_t) r1];

        const float v0 = v00 + (v01 - v00) * tr;
        const float v1 = v10 + (v11 - v10) * tr;
        return v0 + (v1 - v0) * tm;
    }
};

MaskGrid buildMask (const ExtractRequest& req)
{
    MaskGrid g;
    const int len = req.b - req.a;
    // Use 256-sample time resolution for clips up to 15 s (<= 23 MB), 512 for longer clips up to 30 s.
    g.hop = (len <= 720000) ? 256 : 512;
    const int padSamples = 4096;
    g.first = req.a - padSamples;
    const int endCenter = req.b + padSamples;
    g.M = std::max (2, (endCenter - g.first + g.hop - 1) / g.hop + 1);
    g.R = kMaskRows;
    g.data.assign ((size_t) g.M * (size_t) g.R, 0.0f);

    if (req.opts.isLasso && req.points.size() >= 3)
    {
        float minU = 1.0f, maxU = 0.0f;
        std::vector<std::pair<double, double>> pts;
        pts.reserve (req.points.size());
        for (const auto& pt : req.points)
        {
            const float u = clampF (pt.second, 0.0f, 1.0f);
            if (u < minU) minU = u;
            if (u > maxU) maxU = u;
            const double col = ((double) pt.first - (double) g.first) / (double) g.hop;
            const double row = (double) u * (double) (g.R - 1);
            pts.emplace_back (col, row);
        }
        g.minU = minU;
        g.maxU = maxU;

        const size_t P = pts.size();
        std::vector<double> ys;
        ys.reserve (16);
        for (int m = 0; m < g.M; ++m)
        {
            const double xm = (double) m + 1e-4;
            ys.clear();
            for (size_t i = 0, j = P - 1; i < P; j = i++)
            {
                const double x0 = pts[j].first, y0 = pts[j].second;
                const double x1 = pts[i].first, y1 = pts[i].second;
                if ((x0 <= xm && x1 > xm) || (x1 <= xm && x0 > xm))
                    ys.push_back (y0 + (xm - x0) / (x1 - x0) * (y1 - y0));
            }
            if (ys.size() >= 2)
            {
                std::sort (ys.begin(), ys.end());
                const size_t rowOff = (size_t) m * (size_t) g.R;
                for (size_t i = 0; i + 1 < ys.size(); i += 2)
                {
                    const int r0 = clampI ((int) std::floor (ys[i]), 0, g.R - 1);
                    const int r1 = clampI ((int) std::ceil (ys[i + 1]), 0, g.R - 1);
                    for (int r = r0; r <= r1; ++r)
                        g.data[rowOff + (size_t) r] = 1.0f;
                }
            }
        }
        // Trace polygon boundary so razor-thin strokes around narrow partials never drop out.
        for (size_t i = 0, j = P - 1; i < P; j = i++)
        {
            const double x0 = pts[j].first, y0 = pts[j].second;
            const double x1 = pts[i].first, y1 = pts[i].second;
            const int steps = std::max (1, (int) std::ceil (std::hypot (x1 - x0, y1 - y0) * 2.0));
            for (int s = 0; s <= steps; ++s)
            {
                const double t = (double) s / (double) steps;
                const int cm = clampI ((int) std::lround (x0 + (x1 - x0) * t), 0, g.M - 1);
                const int rm = clampI ((int) std::lround (y0 + (y1 - y0) * t), 0, g.R - 1);
                const size_t o = (size_t) cm * (size_t) g.R;
                g.data[o + (size_t) rm] = 1.0f;
                if (rm > 0) g.data[o + (size_t) (rm - 1)] = 1.0f;
                if (rm + 1 < g.R) g.data[o + (size_t) (rm + 1)] = 1.0f;
            }
        }
    }
    else
    {
        g.minU = clampF (std::min (req.u0, req.u1), 0.0f, 1.0f);
        g.maxU = clampF (std::max (req.u0, req.u1), 0.0f, 1.0f);
        const int r0 = clampI ((int) std::floor ((double) g.minU * (double) (g.R - 1)), 0, g.R - 1);
        const int r1 = clampI ((int) std::ceil  ((double) g.maxU * (double) (g.R - 1)), 0, g.R - 1);
        for (int m = 0; m < g.M; ++m)
        {
            const int center = g.first + m * g.hop;
            if (center < req.a - g.hop || center > req.b + g.hop)
                continue;
            const size_t o = (size_t) m * (size_t) g.R;
            for (int r = r0; r <= r1; ++r)
                g.data[o + (size_t) r] = 1.0f;
        }
    }

    // Separable 2-pass running-sum Gaussian-like feather scaled to 1024-row & mask-hop resolution.
    const float soft = clampF (req.opts.soft, 0.0f, 1.0f);
    if (soft > 0.01f)
    {
        const int radR = std::max (1, (int) std::lround ((double) soft * 28.0)); // 2x of 512-row rad=14
        const double hopScale = 512.0 / (double) g.hop;
        const int maxColRad = std::max (1, (int) std::floor ((double) g.M / 8.0));
        const int radC = std::max (1, (int) std::lround ((double) soft * std::min (4.0 * hopScale, (double) maxColRad)));
        std::vector<float> tmp ((size_t) g.M * (size_t) g.R);
        std::vector<double> pref ((size_t) std::max (g.R, g.M) + 1);

        for (int pass = 0; pass < 2; ++pass)
        {
            for (int m = 0; m < g.M; ++m)
            {
                const size_t o = (size_t) m * (size_t) g.R;
                pref[0] = 0.0;
                for (int r = 0; r < g.R; ++r)
                    pref[(size_t) (r + 1)] = pref[(size_t) r] + (double) g.data[o + (size_t) r];
                for (int r = 0; r < g.R; ++r)
                {
                    const int lo = r > radR ? r - radR : 0;
                    const int hi = r + radR < g.R - 1 ? r + radR : g.R - 1;
                    tmp[o + (size_t) r] = (float) ((pref[(size_t) (hi + 1)] - pref[(size_t) lo]) / (double) (hi - lo + 1));
                }
            }
            for (int r = 0; r < g.R; ++r)
            {
                pref[0] = 0.0;
                for (int m = 0; m < g.M; ++m)
                    pref[(size_t) (m + 1)] = pref[(size_t) m] + (double) tmp[(size_t) m * (size_t) g.R + (size_t) r];
                for (int m = 0; m < g.M; ++m)
                {
                    const int lo = m > radC ? m - radC : 0;
                    const int hi = m + radC < g.M - 1 ? m + radC : g.M - 1;
                    g.data[(size_t) m * (size_t) g.R + (size_t) r] =
                        (float) ((pref[(size_t) (hi + 1)] - pref[(size_t) lo]) / (double) (hi - lo + 1));
                }
            }
        }
    }

    return g;
}

// Raised cosine smoothstep 0 -> 1 across [lo, hi]
inline double smoothUp (double f, double lo, double hi)
{
    if (f <= lo) return 0.0;
    if (f >= hi) return 1.0;
    const double t = (f - lo) / (hi - lo);
    return 0.5 - 0.5 * std::cos (kPi * t);
}

enum class BandKind { Full, Bass, Mid, High };

inline double bandWeight (BandKind kind, double hz)
{
    if (kind == BandKind::Full) return 1.0;
    const double wLow  = 1.0 - smoothUp (hz, 280.0, 520.0);
    const double wHigh = smoothUp (hz, 3600.0, 5400.0);
    if (kind == BandKind::Bass) return wLow;
    if (kind == BandKind::High) return wHigh;
    return std::max (0.0, 1.0 - wLow - wHigh);
}

struct BandOutput
{
    std::vector<std::vector<double>> channels; // [C][len]
    bool cancelled = false;
};

BandOutput processBand (const ExtractRequest& req, const MaskGrid& mask,
                        int N, int HOP, BandKind kind,
                        const std::function<bool()>& shouldCancel)
{
    BandOutput out;
    const int C = req.channels;
    const int len = req.b - req.a;
    out.channels.assign ((size_t) C, std::vector<double> ((size_t) len, 0.0));
    std::vector<double> wsum ((size_t) len, 0.0);

    const FftPlan plan (N);
    const int K = N / 2 + 1;
    const double sr = req.sampleRate;
    const double topHz = maxHzForSr (sr);
    const double logSpan = std::log (topHz / kMinHz);
    const double binHz = sr / (double) N;

    std::vector<double> binU ((size_t) K);
    std::vector<double> bWeight ((size_t) K);
    binU[0] = -1e9;
    bWeight[0] = bandWeight (kind, 0.0);
    for (int k = 1; k < K; ++k)
    {
        const double hz = (double) k * binHz;
        binU[(size_t) k] = std::log (hz / kMinHz) / logSpan;
        bWeight[(size_t) k] = bandWeight (kind, hz);
    }

    // Check if this band has any active bins at all (quick skip if sampleRate is very low)
    bool anyActive = false;
    for (int k = 0; k < K; ++k)
    {
        if (bWeight[(size_t) k] > 1e-9) { anyActive = true; break; }
    }
    if (! anyActive) return out;

    const bool keepSub = (mask.minU <= 0.015f);
    const bool keepTop = (mask.maxU >= 0.985f);

    const int first = req.a - N;
    const int numFrames = (req.b - first + HOP - 1) / HOP + 1;
    const int exStart = req.excerptStart;
    const int exLen = (int) req.excerpt[0].size();

    std::vector<double> re ((size_t) N);
    std::vector<double> im ((size_t) N);
    std::vector<double> ylR ((size_t) K), ylI ((size_t) K);
    std::vector<double> yrR ((size_t) K), yrI ((size_t) K);

    for (int m = 0; m < numFrames; ++m)
    {
        if ((m & 15) == 0 && shouldCancel && shouldCancel())
        {
            out.cancelled = true;
            return out;
        }

        const int frameStart = first + m * HOP;
        const double center = (double) frameStart + 0.5 * (double) N;

        // Pack L + i*R into one complex FFT (dual-channel real FFT trick, identical to spaint-core)
        const float* ex0 = req.excerpt[0].data();
        const float* ex1 = (C > 1) ? req.excerpt[1].data() : nullptr;
        for (int i = 0; i < N; ++i)
        {
            const int idx = frameStart + i - exStart;
            const double w = plan.win[(size_t) i];
            if (idx >= 0 && idx < exLen)
            {
                re[(size_t) i] = (double) ex0[idx] * w;
                im[(size_t) i] = ex1 ? (double) ex1[idx] * w : 0.0;
            }
            else
            {
                re[(size_t) i] = 0.0;
                im[(size_t) i] = 0.0;
            }
        }

        plan.fft (re.data(), im.data());

        // Unpack L and R spectra & multiply by band crossover * bilinear supersampled mask
        {
            const double m0 = keepSub ? (double) mask.sampleBilinear (center, 0.0, true, keepTop) : 0.0;
            const double g0 = bWeight[0] * m0;
            ylR[0] = re[0] * g0;
            ylI[0] = 0.0;
            if (C > 1) { yrR[0] = im[0] * g0; yrI[0] = 0.0; }

            const double mNyq = keepTop ? (double) mask.sampleBilinear (center, 1.0, keepSub, true) : 0.0;
            const double gNyq = bWeight[(size_t) (K - 1)] * mNyq;
            ylR[(size_t) (K - 1)] = re[(size_t) (K - 1)] * gNyq;
            ylI[(size_t) (K - 1)] = 0.0;
            if (C > 1) { yrR[(size_t) (K - 1)] = im[(size_t) (K - 1)] * gNyq; yrI[(size_t) (K - 1)] = 0.0; }
        }

        for (int k = 1; k < K - 1; ++k)
        {
            const double bw = bWeight[(size_t) k];
            if (bw <= 1e-9)
            {
                ylR[(size_t) k] = 0.0; ylI[(size_t) k] = 0.0;
                if (C > 1) { yrR[(size_t) k] = 0.0; yrI[(size_t) k] = 0.0; }
                continue;
            }
            const double mw = (double) mask.sampleBilinear (center, binU[(size_t) k], keepSub, keepTop);
            const double g = bw * mw;
            if (C == 1)
            {
                ylR[(size_t) k] = re[(size_t) k] * g;
                ylI[(size_t) k] = im[(size_t) k] * g;
            }
            else
            {
                const int nk = N - k;
                const double ar = re[(size_t) k], ai = im[(size_t) k];
                const double br = re[(size_t) nk], bi = im[(size_t) nk];
                const double lr = 0.5 * (ar + br);
                const double li = 0.5 * (ai - bi);
                const double rr = 0.5 * (ai + bi);
                const double ri = 0.5 * (br - ar);
                ylR[(size_t) k] = lr * g;
                ylI[(size_t) k] = li * g;
                yrR[(size_t) k] = rr * g;
                yrI[(size_t) k] = ri * g;
            }
        }

        // Pack L + i*R back into conjugate-combined spectrum for single IFFT
        re[0] = ylR[0];
        im[0] = (C > 1) ? yrR[0] : 0.0;
        re[(size_t) (K - 1)] = ylR[(size_t) (K - 1)];
        im[(size_t) (K - 1)] = (C > 1) ? yrR[(size_t) (K - 1)] : 0.0;
        for (int k = 1; k < K - 1; ++k)
        {
            const double lr = ylR[(size_t) k], li = ylI[(size_t) k];
            const double rr = (C > 1) ? yrR[(size_t) k] : 0.0;
            const double ri = (C > 1) ? yrI[(size_t) k] : 0.0;
            // Z[k] = L[k] + i * R[k]
            re[(size_t) k] = lr - ri;
            im[(size_t) k] = li + rr;
            // Z[N-k] = conj(L[k]) + i * conj(R[k])
            const int nk = N - k;
            re[(size_t) nk] = lr + ri;
            im[(size_t) nk] = -li + rr;
        }

        plan.ifft (re.data(), im.data());

        // Overlap-add into [0, len)
        const int start = frameStart - req.a;
        const int iLo = std::max (0, -start);
        const int iHi = std::min (N, len - start);
        double* a0 = out.channels[0].data();
        double* a1 = (C > 1) ? out.channels[1].data() : nullptr;
        for (int i = iLo; i < iHi; ++i)
        {
            const int t = start + i;
            const double w = plan.win[(size_t) i];
            a0[t] += re[(size_t) i] * w;
            if (a1) a1[t] += im[(size_t) i] * w;
            wsum[(size_t) t] += w * w;
        }
    }

    // Normalize by Σw² for exact COLA reconstruction
    for (int c = 0; c < C; ++c)
    {
        double* ch = out.channels[(size_t) c].data();
        for (int t = 0; t < len; ++t)
        {
            const double ws = wsum[(size_t) t];
            ch[t] = (ws > 1e-12) ? (ch[t] / ws) : 0.0;
        }
    }

    return out;
}

} // namespace

bool parseExtractPayload (const void* data, size_t size, ExtractRequest& out, std::string& errorOut)
{
    constexpr size_t kHeaderSize = 56;
    if (data == nullptr || size < kHeaderSize)
    {
        errorOut = "payload too small for XEXT header";
        return false;
    }
    const auto* p = static_cast<const uint8_t*> (data);
    if (std::memcmp (p, "XEXT", 4) != 0)
    {
        errorOut = "invalid XEXT magic";
        return false;
    }
    const uint32_t version = readU32LE (p + 4);
    if (version != 1)
    {
        errorOut = "unsupported XEXT version";
        return false;
    }
    const uint32_t flags      = readU32LE (p + 8);
    const uint32_t channels   = readU32LE (p + 12);
    const double   sampleRate = readF64LE (p + 16);
    const int32_t  exStart    = readI32LE (p + 24);
    const int32_t  exLen      = readI32LE (p + 28);
    const int32_t  a          = readI32LE (p + 32);
    const int32_t  b          = readI32LE (p + 36);
    const float    soft       = readF32LE (p + 40);
    const float    u0         = readF32LE (p + 44);
    const float    u1         = readF32LE (p + 48);
    const uint32_t pointCount = readU32LE (p + 52);

    if (channels < 1 || channels > 2)
    {
        errorOut = "channels must be 1 or 2";
        return false;
    }
    if (! std::isfinite (sampleRate) || sampleRate < 8000.0 || sampleRate > 384000.0)
    {
        errorOut = "invalid sampleRate";
        return false;
    }
    if (exLen <= 0 || exLen > 60 * 384000)
    {
        errorOut = "invalid excerptLen";
        return false;
    }
    if (a < 0 || b <= a || (b - a) > 60 * 384000)
    {
        errorOut = "invalid range [a, b)";
        return false;
    }
    if (pointCount > 65536)
    {
        errorOut = "too many lasso points";
        return false;
    }

    const size_t pcmBytes   = (size_t) channels * (size_t) exLen * sizeof (float);
    const size_t pointBytes = (size_t) pointCount * 2 * sizeof (float);
    if (size < kHeaderSize + pcmBytes + pointBytes)
    {
        errorOut = "truncated XEXT payload";
        return false;
    }

    out = ExtractRequest {};
    out.sampleRate     = sampleRate;
    out.channels       = (int) channels;
    out.excerptStart   = exStart;
    out.a              = a;
    out.b              = b;
    out.u0             = clampF (std::isfinite (u0) ? u0 : 0.0f, 0.0f, 1.0f);
    out.u1             = clampF (std::isfinite (u1) ? u1 : 1.0f, 0.0f, 1.0f);
    out.opts.mono      = (flags & (1u << 0)) != 0;
    out.opts.normalize = (flags & (1u << 1)) != 0;
    out.opts.isLasso   = (flags & (1u << 2)) != 0;
    out.opts.threeBand = (flags & (1u << 3)) != 0;
    out.opts.edgeFade  = (flags & (1u << 4)) == 0; // bit4 = noFade
    out.opts.soft      = clampF (std::isfinite (soft) ? soft : 0.25f, 0.0f, 1.0f);

    const uint8_t* cursor = p + kHeaderSize;
    out.excerpt.assign ((size_t) channels, std::vector<float> ((size_t) exLen));
    for (uint32_t c = 0; c < channels; ++c)
    {
        std::memcpy (out.excerpt[c].data(), cursor, (size_t) exLen * sizeof (float));
        cursor += (size_t) exLen * sizeof (float);
    }

    out.points.reserve (pointCount);
    for (uint32_t i = 0; i < pointCount; ++i)
    {
        const float fr = readF32LE (cursor);
        const float uu = readF32LE (cursor + 4);
        cursor += 8;
        out.points.emplace_back (fr, uu);
    }

    return true;
}

ExtractResult extractRegion3Band (const ExtractRequest& req, const std::function<bool()>& shouldCancel)
{
    ExtractResult res;
    if (req.channels < 1 || req.channels > 2 || req.excerpt.size() < (size_t) req.channels || req.b <= req.a)
    {
        res.empty = true;
        return res;
    }

    const int len = req.b - req.a;
    const int C   = req.channels;
    const MaskGrid mask = buildMask (req);

    if (shouldCancel && shouldCancel())
    {
        res.cancelled = true;
        return res;
    }

    std::vector<std::vector<double>> sum ((size_t) C, std::vector<double> ((size_t) len, 0.0));

    if (req.opts.threeBand)
    {
        // Launch all 3 multi-resolution bands concurrently across CPU cores.
        auto fBass = std::async (std::launch::async, [&] { return processBand (req, mask, 8192, 1024, BandKind::Bass, shouldCancel); });
        auto fHigh = std::async (std::launch::async, [&] { return processBand (req, mask,  512,  128, BandKind::High, shouldCancel); });
        BandOutput mid  = processBand (req, mask, 4096, 512, BandKind::Mid, shouldCancel);
        BandOutput bass = fBass.get();
        BandOutput high = fHigh.get();

        if (mid.cancelled || bass.cancelled || high.cancelled)
        {
            res.cancelled = true;
            return res;
        }
        for (int c = 0; c < C; ++c)
        {
            double* dst = sum[(size_t) c].data();
            const double* b0 = bass.channels[(size_t) c].data();
            const double* b1 = mid.channels[(size_t) c].data();
            const double* b2 = high.channels[(size_t) c].data();
            for (int t = 0; t < len; ++t)
                dst[t] = b0[t] + b1[t] + b2[t];
        }
    }
    else
    {
        BandOutput full = processBand (req, mask, 4096, 512, BandKind::Full, shouldCancel);
        if (full.cancelled)
        {
            res.cancelled = true;
            return res;
        }
        sum = std::move (full.channels);
    }

    // Convert to float32 + clean ~6 ms cosine edge fade
    std::vector<std::vector<float>> out ((size_t) C, std::vector<float> ((size_t) len, 0.0f));
    for (int c = 0; c < C; ++c)
    {
        for (int t = 0; t < len; ++t)
        {
            const double v = sum[(size_t) c][(size_t) t];
            out[(size_t) c][(size_t) t] = std::isfinite (v) ? (float) v : 0.0f;
        }
    }

    if (req.opts.edgeFade)
    {
        const int fade = std::min (len / 4, std::max (16, (int) std::lround (req.sampleRate * 0.006)));
        for (int c = 0; c < C; ++c)
        {
            float* ch = out[(size_t) c].data();
            for (int i = 0; i < fade; ++i)
            {
                const float g = (float) (0.5 - 0.5 * std::cos (kPi * (double) i / (double) fade));
                ch[i] *= g;
                ch[len - 1 - i] *= g;
            }
        }
    }

    if (req.opts.mono && C > 1)
    {
        std::vector<float> mono ((size_t) len);
        const float* L = out[0].data();
        const float* R = out[1].data();
        for (int i = 0; i < len; ++i)
            mono[(size_t) i] = 0.5f * (L[i] + R[i]);
        out.clear();
        out.push_back (std::move (mono));
    }

    float peak = 0.0f;
    for (const auto& ch : out)
        for (float v : ch)
            peak = std::max (peak, std::abs (v));

    if (peak < 1e-6f)
    {
        res.empty = true;
        res.peak = 0.0f;
        res.gain = 0.0f;
        return res;
    }

    float gain = 1.0f;
    if (req.opts.normalize)
    {
        if (peak < 0.72f)      gain = std::min (16.0f, 0.72f / peak);
        else if (peak > 0.94f) gain = 0.92f / peak;
        if (std::abs (gain - 1.0f) > 1e-4f)
        {
            for (auto& ch : out)
                for (float& v : ch)
                    v *= gain;
        }
    }

    res.channels = std::move (out);
    res.peak     = peak * gain;
    res.gain     = gain;
    res.empty    = false;
    return res;
}

} // namespace xg
