#include "xg_spectrogram.h"
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstring>
#include <future>
#include <thread>

namespace xg
{
namespace
{
constexpr double kPi = 3.14159265358979323846;
constexpr double kMinHz = 30.0;

template <typename T>
T readLE (const uint8_t* p)
{
    T v {};
    std::memcpy (&v, p, sizeof (T));
    return v;
}

bool isPowerOfTwo (int n)
{
    return n > 0 && (n & (n - 1)) == 0;
}

struct FftPlan
{
    int n = 4096;
    int log2n = 12;
    std::vector<uint16_t> rev;
    std::vector<double> cosT;
    std::vector<double> sinT;
    std::vector<double> hann;

    explicit FftPlan (int size) : n (size)
    {
        log2n = 0;
        for (int t = n; t > 1; t >>= 1) ++log2n;
        rev.resize ((size_t) n);
        for (int i = 0; i < n; ++i)
        {
            uint16_t r = 0;
            for (int b = 0; b < log2n; ++b)
                r |= (uint16_t) (((i >> b) & 1) << (log2n - 1 - b));
            rev[(size_t) i] = r;
        }
        const int half = n >> 1;
        cosT.resize ((size_t) half);
        sinT.resize ((size_t) half);
        for (int i = 0; i < half; ++i)
        {
            const double ang = -2.0 * kPi * (double) i / (double) n;
            cosT[(size_t) i] = std::cos (ang);
            sinT[(size_t) i] = std::sin (ang);
        }
        hann.resize ((size_t) n);
        for (int i = 0; i < n; ++i)
            hann[(size_t) i] = 0.5 - 0.5 * std::cos (2.0 * kPi * (double) i / (double) (n - 1));
    }

    void forward (double* re, double* im) const noexcept
    {
        for (int i = 0; i < n; ++i)
        {
            const int j = (int) rev[(size_t) i];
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
                for (int k = 0; k < half; ++k)
                {
                    const double c = cosT[(size_t) (k * step)];
                    const double sn = sinT[(size_t) (k * step)];
                    const int a = s + k;
                    const int b = a + half;
                    const double tr = re[b] * c - im[b] * sn;
                    const double ti = re[b] * sn + im[b] * c;
                    re[b] = re[a] - tr;
                    im[b] = im[a] - ti;
                    re[a] += tr;
                    im[a] += ti;
                }
            }
        }
    }
};

struct RowMap
{
    std::vector<int32_t> lo;
    std::vector<int32_t> hi;
    std::vector<float> frac;
    std::vector<uint8_t> mode;
};

RowMap buildRowMap (int laneH, int fftSize, double sr, double vlo, double vhi)
{
    RowMap m;
    m.lo.resize ((size_t) laneH);
    m.hi.resize ((size_t) laneH);
    m.frac.resize ((size_t) laneH, 0.0f);
    m.mode.resize ((size_t) laneH, 0);

    const int half = fftSize >> 1;
    const double maxHz = std::min (20000.0, sr * 0.5 * 0.98);
    const double binHz = sr / (double) fftSize;
    const double ratio = std::max (1.0001, maxHz / kMinHz);
    const auto freqAt = [&] (double y) {
        return kMinHz * std::pow (ratio, vlo + (vhi - vlo) * (1.0 - y / (double) laneH));
    };

    for (int y = 0; y < laneH; ++y)
    {
        const double fTop = freqAt ((double) y);
        const double fBot = freqAt ((double) (y + 1));
        const double fMid = freqAt ((double) y + 0.5);
        const int b0 = (int) std::floor (fBot / binHz);
        const int b1 = (int) std::ceil (fTop / binHz);
        if (b1 - b0 > 2)
        {
            m.mode[(size_t) y] = 1;
            m.lo[(size_t) y] = std::clamp (b0, 0, half);
            m.hi[(size_t) y] = std::clamp (b1, 0, half);
        }
        else
        {
            const double b = fMid / binHz;
            const int fl = (int) std::floor (b);
            m.lo[(size_t) y] = std::clamp (fl, 0, half - 1);
            m.hi[(size_t) y] = m.lo[(size_t) y] + 1;
            m.frac[(size_t) y] = (float) (b - (double) fl);
        }
    }
    return m;
}

inline void fillLaneColumn (uint8_t* levels, int width, int laneH, const RowMap& m,
                            int topRow, int x, const float* pw) noexcept
{
    for (int y = 0; y < laneH; ++y)
    {
        float p = 0.0f;
        if (m.mode[(size_t) y])
        {
            const int b0 = m.lo[(size_t) y];
            const int b1 = m.hi[(size_t) y];
            for (int b = b0; b <= b1; ++b) p += pw[b];
            p /= (float) (b1 - b0 + 1);
        }
        else
        {
            const float fr = m.frac[(size_t) y];
            p = pw[m.lo[(size_t) y]] * (1.0f - fr) + pw[m.hi[(size_t) y]] * fr;
        }
        const double db = p > 1e-14f ? 10.0 * std::log10 ((double) p) : -140.0;
        const int q = (int) std::llround ((db + 127.5) * 2.0);
        levels[(size_t) (topRow + y) * (size_t) width + (size_t) x] = (uint8_t) std::clamp (q, 0, 255);
    }
}
} // namespace

bool parseSpectrogramPayload (const void* data, size_t size, SpectrogramRequest& out, std::string& error)
{
    constexpr size_t kHeaderBytes = 64;
    if (! data || size < kHeaderBytes)
    {
        error = "spectrogram payload too small";
        return false;
    }
    const auto* p = static_cast<const uint8_t*> (data);
    if (std::memcmp (p, "XSPC", 4) != 0)
    {
        error = "bad spectrogram magic";
        return false;
    }
    const uint32_t version = readLE<uint32_t> (p + 4);
    if (version != 1)
    {
        error = "unsupported spectrogram version";
        return false;
    }
    const uint32_t flags = readLE<uint32_t> (p + 8);
    const uint32_t channels = readLE<uint32_t> (p + 12);
    const uint32_t fftSize = readLE<uint32_t> (p + 16);
    const double sr = readLE<double> (p + 20);
    const int32_t pcmOffset = readLE<int32_t> (p + 28);
    const int32_t pcmLen = readLE<int32_t> (p + 32);
    const int32_t start = readLE<int32_t> (p + 36);
    const int32_t span = readLE<int32_t> (p + 40);
    const uint32_t width = readLE<uint32_t> (p + 44);
    const uint32_t height = readLE<uint32_t> (p + 48);
    const uint32_t laneH = readLE<uint32_t> (p + 52);
    const float vlo = readLE<float> (p + 56);
    const float vhi = readLE<float> (p + 60);

    if (channels < 1 || channels > 2)
    {
        error = "invalid channel count";
        return false;
    }
    if (fftSize < 1024 || fftSize > 8192 || ! isPowerOfTwo ((int) fftSize))
    {
        error = "invalid fftSize";
        return false;
    }
    if (! std::isfinite (sr) || sr < 8000.0 || sr > 384000.0)
    {
        error = "invalid sampleRate";
        return false;
    }
    if (width < 1 || width > 8192 || height < 1 || height > 4096 || laneH < 1 || laneH > height / channels)
    {
        error = "invalid spectrogram dimensions";
        return false;
    }
    if (span < 1 || pcmLen < 0)
    {
        error = "invalid span or pcmLen";
        return false;
    }
    const bool packed = (flags & 1u) != 0;
    if (packed && (uint64_t) pcmLen != (uint64_t) width * (uint64_t) fftSize)
    {
        error = "packed pcmLen mismatch";
        return false;
    }

    const uint64_t expectedPcmBytes = (uint64_t) channels * (uint64_t) pcmLen * sizeof (float);
    if (size != kHeaderBytes + expectedPcmBytes)
    {
        error = "spectrogram payload byte length mismatch";
        return false;
    }

    out.flags = flags;
    out.channels = (int) channels;
    out.fftSize = (int) fftSize;
    out.sampleRate = sr;
    out.pcmOffset = pcmOffset;
    out.pcmLen = pcmLen;
    out.start = start;
    out.span = span;
    out.width = width;
    out.height = height;
    out.laneH = laneH;
    out.vlo = std::clamp (std::isfinite (vlo) ? vlo : 0.0f, 0.0f, 1.0f);
    out.vhi = std::clamp (std::isfinite (vhi) ? vhi : 1.0f, 0.0f, 1.0f);
    if (out.vhi - out.vlo < 0.01f) { out.vlo = 0.0f; out.vhi = 1.0f; }

    out.pcm.resize (channels);
    const auto* fptr = reinterpret_cast<const float*> (p + kHeaderBytes);
    for (uint32_t c = 0; c < channels; ++c)
    {
        out.pcm[c].resize ((size_t) pcmLen);
        if (pcmLen > 0)
            std::memcpy (out.pcm[c].data(), fptr + (size_t) c * (size_t) pcmLen, (size_t) pcmLen * sizeof (float));
    }
    return true;
}

SpectrogramResult computeSpectrogramNative (
    const SpectrogramRequest& req,
    const std::function<bool()>& isCancelled)
{
    SpectrogramResult res;
    if (req.channels < 1 || req.channels > 2
        || req.width < 1 || req.width > 8192 || req.height < 1 || req.height > 4096
        || req.laneH < 1 || req.laneH > req.height / req.channels
        || req.fftSize < 1024 || req.fftSize > 8192 || ! isPowerOfTwo (req.fftSize)
        || ! std::isfinite (req.sampleRate) || req.sampleRate < 8000 || req.sampleRate > 384000
        || ! std::isfinite (req.vlo) || ! std::isfinite (req.vhi)
        || req.vlo < 0 || req.vhi > 1 || req.vlo >= req.vhi
        || req.span < 1 || req.pcmLen < 0
        || ((req.flags & 1u) != 0 && (uint64_t) req.pcmLen != (uint64_t) req.width * req.fftSize)
        || req.pcm.size() < (size_t) req.channels
        || std::any_of (req.pcm.begin(), req.pcm.begin() + req.channels, [&] (const auto& channel)
                       { return channel.size() < (size_t) req.pcmLen; }))
    {
        res.error = "invalid spectrogram request";
        return res;
    }

    const int N = req.fftSize;
    const int half = N >> 1;
    const int W = (int) req.width;
    const int H = (int) req.height;
    const int laneH = (int) req.laneH;
    const bool stereo = req.channels == 2;
    const bool packed = (req.flags & 1u) != 0;

    if (isCancelled && isCancelled())
    {
        res.cancelled = true;
        return res;
    }
    res.levels.assign ((size_t) W * (size_t) H, 0);

    const FftPlan plan (N);
    const RowMap rmap = buildRowMap (laneH, N, req.sampleRate, (double) req.vlo, (double) req.vhi);
    const double quarter = (double) N * 0.25;
    const double norm = 1.0 / (quarter * quarter);
    const double pairNorm = norm * 0.25;

    const float* ch0 = req.pcm.size() > 0 ? req.pcm[0].data() : nullptr;
    const float* ch1 = (stereo && req.pcm.size() > 1) ? req.pcm[1].data() : nullptr;
    const int pcmLen = req.pcmLen;

    const unsigned hw = std::max (1u, std::thread::hardware_concurrency());
    const int numWorkers = std::min ({ (int) hw, 8, std::max (1, W / 64) });
    std::atomic<bool> cancelled { false };

    auto worker = [&] (int xBegin, int xEnd) {
        std::vector<double> re ((size_t) N, 0.0);
        std::vector<double> im ((size_t) N, 0.0);
        std::vector<float> pwL ((size_t) (half + 1), 0.0f);
        std::vector<float> pwR ((size_t) (half + 1), 0.0f);
        const double* w = plan.hann.data();

        for (int x = xBegin; x < xEnd; ++x)
        {
            if (((x - xBegin) & 7) == 0 && isCancelled && isCancelled())
            {
                cancelled.store (true, std::memory_order_relaxed);
                return;
            }
            if (cancelled.load (std::memory_order_relaxed)) return;

            int64_t s0 = 0;
            if (packed)
            {
                s0 = x * N;
            }
            else
            {
                const int64_t centre = (int64_t) std::llround ((double) req.start + ((double) x + 0.5) / (double) W * (double) req.span);
                s0 = centre - half - (int64_t) req.pcmOffset;
            }

            if (stereo)
            {
                for (int i = 0; i < N; ++i)
                {
                    const int64_t j = s0 + i;
                    const double wi = w[i];
                    if (j >= 0 && j < pcmLen)
                    {
                        const float lv = ch0 ? ch0[j] : 0.0f;
                        const float rv = ch1 ? ch1[j] : 0.0f;
                        re[(size_t) i] = (std::isfinite (lv) ? (double) lv : 0.0) * wi;
                        im[(size_t) i] = (std::isfinite (rv) ? (double) rv : 0.0) * wi;
                    }
                    else
                    {
                        re[(size_t) i] = 0.0;
                        im[(size_t) i] = 0.0;
                    }
                }
                plan.forward (re.data(), im.data());
                pwL[0] = (float) (re[0] * re[0] * norm);
                pwR[0] = (float) (im[0] * im[0] * norm);
                for (int k = 1; k < half; ++k)
                {
                    const int nk = N - k;
                    const double rk = re[(size_t) k], ik = im[(size_t) k];
                    const double rn = re[(size_t) nk], in_ = im[(size_t) nk];
                    const double lr = rk + rn, li = ik - in_;
                    const double rr = ik + in_, ri = rn - rk;
                    pwL[(size_t) k] = (float) ((lr * lr + li * li) * pairNorm);
                    pwR[(size_t) k] = (float) ((rr * rr + ri * ri) * pairNorm);
                }
                pwL[(size_t) half] = (float) (re[(size_t) half] * re[(size_t) half] * norm);
                pwR[(size_t) half] = (float) (im[(size_t) half] * im[(size_t) half] * norm);

                fillLaneColumn (res.levels.data(), W, laneH, rmap, 0, x, pwL.data());
                fillLaneColumn (res.levels.data(), W, laneH, rmap, laneH, x, pwR.data());
            }
            else
            {
                for (int i = 0; i < N; ++i)
                {
                    const int64_t j = s0 + i;
                    if (j >= 0 && j < pcmLen)
                    {
                        const float lv = ch0 ? ch0[j] : 0.0f;
                        re[(size_t) i] = (std::isfinite (lv) ? (double) lv : 0.0) * w[i];
                    }
                    else
                    {
                        re[(size_t) i] = 0.0;
                    }
                    im[(size_t) i] = 0.0;
                }
                plan.forward (re.data(), im.data());
                for (int k = 0; k <= half; ++k)
                    pwL[(size_t) k] = (float) ((re[(size_t) k] * re[(size_t) k] + im[(size_t) k] * im[(size_t) k]) * norm);
                fillLaneColumn (res.levels.data(), W, laneH, rmap, 0, x, pwL.data());
            }
        }
    };

    if (numWorkers <= 1)
    {
        worker (0, W);
    }
    else
    {
        std::vector<std::future<void>> futs;
        futs.reserve ((size_t) numWorkers);
        const int chunk = (W + numWorkers - 1) / numWorkers;
        for (int t = 0; t < numWorkers; ++t)
        {
            const int x0 = t * chunk;
            const int x1 = std::min (W, x0 + chunk);
            if (x0 >= x1) break;
            futs.push_back (std::async (std::launch::async, worker, x0, x1));
        }
        for (auto& f : futs) f.get();
    }

    if (cancelled.load (std::memory_order_relaxed))
    {
        res.cancelled = true;
        res.levels.clear();
        return res;
    }

    res.ok = true;
    return res;
}
} // namespace xg
