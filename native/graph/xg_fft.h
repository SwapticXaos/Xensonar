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
//    Callers own their own non-overlapping scratch buffers (re[N], im[N]).

#include <cmath>
#include <cstddef>
#include <utility>
#include <vector>

// SSE2 is a baseline capability on 64-bit x86. AVX is selected at runtime
// on compilers supporting isolated target functions (no global -mavx flags).
#if (defined(__x86_64__) || defined(_M_X64)) && !defined(_M_ARM64EC)
 #include <immintrin.h>
 #define XG_FFT_HAS_SSE2 1
 #if (defined(__GNUC__) || defined(__clang__)) && !defined(_MSC_VER)
  #define XG_FFT_HAS_AVX_DISPATCH 1
 #endif
#endif

namespace xg
{
// An immutable per-plan choice. Reference remains independently callable for
// A/B verification and on any unsupported architecture.
enum class FftBackend { Auto, Reference, SSE2, AVX };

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

    explicit FftPlan (int size, FftBackend requested = FftBackend::Auto) : n (size)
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
            // The same bit-reversal permutation in O(N), not O(N log N).
            rev[static_cast<size_t> (i)] = i == 0 ? 0
                : (rev[static_cast<size_t> (i >> 1)] >> 1) | ((i & 1) << (log2n - 1));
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
        backend_ = selectBackend (requested);
        // Keep the original root table, and pack the strided roots of the
        // smaller stages once. The final stage already uses contiguous roots.
        // Overhead < N doubles total, no extra scratch per forward().
        if (backend_ != FftBackend::Reference && half > 2)
        {
            packedCos.resize (static_cast<size_t> (half - 2));
            packedSin.resize (static_cast<size_t> (half - 2));
            for (int h = 2; h < half; h <<= 1)
            {
                const int step = n / (h * 2);
                for (int j = 0; j < h; ++j)
                {
                    packedCos[static_cast<size_t> (h - 2 + j)] = cosT[static_cast<size_t> (j * step)];
                    packedSin[static_cast<size_t> (h - 2 + j)] = sinT[static_cast<size_t> (j * step)];
                }
            }
        }
    }

    FftBackend backend() const noexcept { return backend_; }

    static bool supportsBackend (FftBackend backend) noexcept
    {
        if (backend == FftBackend::Auto || backend == FftBackend::Reference) return true;
       #if defined(XG_FFT_HAS_SSE2)
        if (backend == FftBackend::SSE2) return true;
       #endif
       #if defined(XG_FFT_HAS_AVX_DISPATCH)
        if (backend == FftBackend::AVX)
        {
            static const bool avx = __builtin_cpu_supports ("avx") != 0;
            return avx;
        }
       #endif
        return false;
    }

    bool valid() const noexcept { return n >= 2 && static_cast<int> (rev.size()) == n; }

    void forwardReference (double* re, double* im) const noexcept
    {
        if (n < 2) return;
        permute (re, im);
        scalarStages (re, im, n);
    }

    void forward (double* re, double* im) const noexcept
    {
        if (n < 2) return;
        if (backend_ == FftBackend::Reference)
        {
            forwardReference (re, im);
            return;
        }
        permute (re, im);
        // Half=1: scalar butterflies, identical arithmetic to reference.
        scalarStages (re, im, 2);
       #if defined(XG_FFT_HAS_AVX_DISPATCH)
        if (backend_ == FftBackend::AVX) { avxStages (re, im); return; }
       #endif
       #if defined(XG_FFT_HAS_SSE2)
        sseStages (re, im);
       #endif
    }

    void run (double* re, double* im) const noexcept { forward (re, im); }

private:
    FftBackend backend_ = FftBackend::Reference;
    std::vector<double> packedCos, packedSin;

    static FftBackend selectBackend (FftBackend requested) noexcept
    {
       #ifdef XG_FFT_FORCE_REFERENCE
        (void) requested;
        return FftBackend::Reference;
       #else
        if (requested != FftBackend::Auto)
            return supportsBackend (requested) ? requested : FftBackend::Reference;
        if (supportsBackend (FftBackend::AVX)) return FftBackend::AVX;
        if (supportsBackend (FftBackend::SSE2)) return FftBackend::SSE2;
        return FftBackend::Reference;
       #endif
    }

    void permute (double* re, double* im) const noexcept
    {
        for (int i = 0; i < n; ++i)
        {
            const int j = rev[static_cast<size_t> (i)];
            if (j > i)
            {
                std::swap (re[i], re[j]);
                std::swap (im[i], im[j]);
            }
        }
    }

    void scalarStages (double* re, double* im, int lastSize) const noexcept
    {
        for (int size = 2; size <= lastSize; size <<= 1)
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
            if (size == lastSize) break;
        }
    }

   #if defined(XG_FFT_HAS_SSE2)
    const double* stageCos (int half) const noexcept
    {
        return half == n / 2 ? cosT.data() : packedCos.data() + (half - 2);
    }
    const double* stageSin (int half) const noexcept
    {
        return half == n / 2 ? sinT.data() : packedSin.data() + (half - 2);
    }

    // Unaligned loads deliberately support every existing caller's vector.
    // Do not fuse multiply/add: match the reference butterfly arithmetic.
    void sseStages (double* re, double* im) const noexcept
    {
        for (int size = 4; size <= n; size <<= 1)
        {
            const int h = size >> 1;
            const double* wr = stageCos (h);
            const double* wi = stageSin (h);
            for (int s = 0; s < n; s += size)
                for (int j = 0; j < h; j += 2)
                {
                    const int a = s + j, b = a + h;
                    const auto r = _mm_loadu_pd (re+b), i = _mm_loadu_pd (im+b);
                    const auto c = _mm_loadu_pd (wr+j), w = _mm_loadu_pd (wi+j);
                    const auto xr = _mm_sub_pd (_mm_mul_pd (r,c), _mm_mul_pd (i,w));
                    const auto xi = _mm_add_pd (_mm_mul_pd (r,w), _mm_mul_pd (i,c));
                    const auto ar = _mm_loadu_pd (re+a), ai = _mm_loadu_pd (im+a);
                    _mm_storeu_pd (re+b,_mm_sub_pd (ar,xr));
                    _mm_storeu_pd (im+b,_mm_sub_pd (ai,xi));
                    _mm_storeu_pd (re+a,_mm_add_pd (ar,xr));
                    _mm_storeu_pd (im+a,_mm_add_pd (ai,xi));
                }
            if (size == n) break;
        }
    }
   #endif

   #if defined(XG_FFT_HAS_AVX_DISPATCH)
    __attribute__((target("avx,no-fma")))
    void avxStages (double* re, double* im) const noexcept
    {
        if (n >= 4)
        {
            const auto c = _mm_loadu_pd (stageCos (2)), w = _mm_loadu_pd (stageSin (2));
            for (int a = 0; a < n; a += 4)
            {
                const int b = a + 2;
                const auto r = _mm_loadu_pd (re+b), i = _mm_loadu_pd (im+b);
                const auto xr = _mm_sub_pd (_mm_mul_pd (r,c), _mm_mul_pd (i,w));
                const auto xi = _mm_add_pd (_mm_mul_pd (r,w), _mm_mul_pd (i,c));
                const auto ar = _mm_loadu_pd (re+a), ai = _mm_loadu_pd (im+a);
                _mm_storeu_pd (re+b,_mm_sub_pd (ar,xr));
                _mm_storeu_pd (im+b,_mm_sub_pd (ai,xi));
                _mm_storeu_pd (re+a,_mm_add_pd (ar,xr));
                _mm_storeu_pd (im+a,_mm_add_pd (ai,xi));
            }
        }
        for (int size = 8; size <= n; size <<= 1)
        {
            const int h = size >> 1;
            const double* wr = stageCos (h);
            const double* wi = stageSin (h);
            for (int s = 0; s < n; s += size)
                for (int j = 0; j < h; j += 4)
                {
                    const int a = s + j, b = a + h;
                    const auto r = _mm256_loadu_pd (re+b), i = _mm256_loadu_pd (im+b);
                    const auto c = _mm256_loadu_pd (wr+j), w = _mm256_loadu_pd (wi+j);
                    const auto xr = _mm256_sub_pd (_mm256_mul_pd (r,c), _mm256_mul_pd (i,w));
                    const auto xi = _mm256_add_pd (_mm256_mul_pd (r,w), _mm256_mul_pd (i,c));
                    const auto ar = _mm256_loadu_pd (re+a), ai = _mm256_loadu_pd (im+a);
                    _mm256_storeu_pd (re+b,_mm256_sub_pd (ar,xr));
                    _mm256_storeu_pd (im+b,_mm256_sub_pd (ai,xi));
                    _mm256_storeu_pd (re+a,_mm256_add_pd (ar,xr));
                    _mm256_storeu_pd (im+a,_mm256_add_pd (ai,xi));
                }
            if (size == n) break;
        }
    }
   #endif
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

#undef XG_FFT_HAS_SSE2
#undef XG_FFT_HAS_AVX_DISPATCH
