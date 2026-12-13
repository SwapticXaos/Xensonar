#pragma once
// P15.2: Shared immutable complex radix-2 FFT plan for offline DSP kernels.
//
// Specification:
//  - Direction: Forward DFT  X[k] = sum_{j=0}^{N-1} x[j] * exp(-i * 2*pi*j*k / N)
//  - Normalization: Unnormalized forward transform (matches xg_spectrogram, xg_stretch, xg_morph, xg_extract).
//    Inverse transform divides by N via conjugate -> forward -> conjugate * (1/N).
//  - Precision: IEEE-754 float64 (double).
//  - Bit-reversal: In-place radix-2 decimation-in-time using precomputed rev[0..N-1].
//  - Ownership: Plan is strictly immutable after construction (safe to share across threads with zero locks).
//    Callers own their own scratch buffers (re[N], im[N]).

#include <cmath>
#include <cstddef>
#include <utility>
#include <vector>

namespace xg
{
class FftPlan
{
public:
    static constexpr double kPi  = 3.14159265358979323846;
    static constexpr double kTau = 2.0 * kPi;

    int n = 0;
    int log2n = 0;
    std::vector<int> rev;
    std::vector<double> cosT;
    std::vector<double> sinT;

    FftPlan() = default;

    explicit FftPlan (int size) : n (size)
    {
        if (n < 2 || (n & (n - 1)) != 0)
        {
            n = 0;
            return;
        }
        log2n = 0;
        for (int t = n; t > 1; t >>= 1) ++log2n;
        rev.resize (static_cast<size_t> (n));
        for (int i = 0; i < n; ++i)
        {
            int r = 0;
            for (int b = 0; b < log2n; ++b)
                r |= ((i >> b) & 1) << (log2n - 1 - b);
            rev[static_cast<size_t> (i)] = r;
        }
        const int half = n >> 1;
        cosT.resize (static_cast<size_t> (half));
        sinT.resize (static_cast<size_t> (half));
        for (int i = 0; i < half; ++i)
        {
            const double ang = -kTau * static_cast<double> (i) / static_cast<double> (n);
            cosT[static_cast<size_t> (i)] = std::cos (ang);
            sinT[static_cast<size_t> (i)] = std::sin (ang);
        }
    }

    bool valid() const noexcept { return n >= 2 && static_cast<int> (rev.size()) == n; }

    void forward (double* re, double* im) const noexcept
    {
        if (n < 2) return;
        for (int i = 0; i < n; ++i)
        {
            const int j = rev[static_cast<size_t> (i)];
            if (j > i)
            {
                std::swap (re[i], re[j]);
                std::swap (im[i], im[j]);
            }
        }
        for (int size = 2; size <= n; size <<= 1)
        {
            const int half = size >> 1;
            const int step = n / size;
            for (int s = 0; s < n; s += size)
            {
                for (int j = 0, k = 0; j < half; ++j, k += step)
                {
                    const int a = s + j;
                    const int b = a + half;
                    const double wr = cosT[static_cast<size_t> (k)];
                    const double wi = sinT[static_cast<size_t> (k)];
                    const double xr = re[b] * wr - im[b] * wi;
                    const double xi = re[b] * wi + im[b] * wr;
                    re[b] = re[a] - xr;
                    im[b] = im[a] - xi;
                    re[a] += xr;
                    im[a] += xi;
                }
            }
        }
    }

    void run (double* re, double* im) const noexcept { forward (re, im); }
};

// Symmetric Hann window (denominator N - 1, used by spectrogram rendering).
inline std::vector<double> makeHannSymmetric (int n)
{
    std::vector<double> w (static_cast<size_t> (n > 0 ? n : 0), 0.0);
    if (n <= 1) return w;
    const double inv = 1.0 / static_cast<double> (n - 1);
    for (int i = 0; i < n; ++i)
        w[static_cast<size_t> (i)] = 0.5 - 0.5 * std::cos (FftPlan::kTau * static_cast<double> (i) * inv);
    return w;
}

// Periodic Hann window (denominator N, used by STFT overlap-add in morph/stretch/extract).
inline std::vector<double> makeHannPeriodic (int n)
{
    std::vector<double> w (static_cast<size_t> (n > 0 ? n : 0), 0.0);
    if (n <= 0) return w;
    const double inv = 1.0 / static_cast<double> (n);
    for (int i = 0; i < n; ++i)
        w[static_cast<size_t> (i)] = 0.5 - 0.5 * std::cos (FftPlan::kTau * static_cast<double> (i) * inv);
    return w;
}
} // namespace xg
