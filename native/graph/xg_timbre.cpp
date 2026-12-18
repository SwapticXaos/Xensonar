#include "xg_timbre.h"
#include "xg_fft.h"
#include "xg_offline_pool.h"

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <limits>
#include <utility>

namespace xg
{
namespace
{

constexpr double kPi           = 3.1415926535897932384626433832795;
constexpr double kTau          = 6.2831853071795864769252867665590;
constexpr double kFormantMinHz = 70.0;

inline double finiteD (double v) { return std::isfinite (v) ? v : 0.0; }
inline double clampD (double v, double lo, double hi) { v = finiteD (v); return v < lo ? lo : (v > hi ? hi : v); }
inline int    clampI (int v, int lo, int hi) { return v < lo ? lo : (v > hi ? hi : v); }

inline uint32_t readU32LE (const uint8_t* p) { uint32_t v = 0; std::memcpy (&v, p, 4); return v; }
inline int32_t  readI32LE (const uint8_t* p) { int32_t  v = 0; std::memcpy (&v, p, 4); return v; }
inline double   readF64LE (const uint8_t* p) { double   v = 0; std::memcpy (&v, p, 8); return v; }

// P15.2: Thin real-input magnitude wrapper over shared immutable xg::FftPlan.
struct RealFft
{
    FftPlan plan;
    FftPlan previousPlan;
    std::vector<double> re;
    std::vector<double> im;

    void prepare (int n)
    {
        if (plan.n == n) return;
       #if ! defined(XG_TIMBRE_FORCE_SINGLE_FFT_PLAN)
        // Each worker owns two immutable plans: the active size and the
        // most recently used different size. Peak analysis and residual
        // analysis alternate between these sizes. No global cache or locks.
        if (previousPlan.n == n)
            std::swap (plan, previousPlan);
        else
        {
            previousPlan = std::move (plan);
            plan = FftPlan (n);
        }
       #else
        plan = FftPlan (n);
       #endif
        re.resize ((size_t) n);
        im.resize ((size_t) n);
    }

    // Computes magnitude spectrum of real signal `x[0..len)` zero-padded to power-of-2 `fftSize`.
    void magnitudes (const double* x, int len, int fftSize, std::vector<double>& magOut)
    {
        prepare (fftSize);
        const int N = plan.n;
        const int copyN = std::min (len, N);
        for (int i = 0; i < copyN; ++i)
        {
            re[(size_t) i] = x[i];
            im[(size_t) i] = 0.0;
        }
        for (int i = copyN; i < N; ++i)
        {
            re[(size_t) i] = 0.0;
            im[(size_t) i] = 0.0;
        }
        plan.forward (re.data(), im.data());
        const int K = N / 2 + 1;
        magOut.resize ((size_t) K);
        for (int k = 0; k < K; ++k)
            magOut[(size_t) k] = std::hypot (re[(size_t) k], im[(size_t) k]);
    }
};

struct EventSpan
{
    int start  = 0;
    int length = 0;
    int count  = 0;
};

bool selectEvent (const float* samples, double sampleRate, int start, int length, EventSpan& out, std::string& errOut)
{
    const int block  = std::max (32, (int) std::lround (sampleRate * 0.01));
    const int blocks = std::max (1, (length + block - 1) / block);
    std::vector<double> rms ((size_t) blocks, 0.0);
    double maximum = 0.0;

    for (int b = 0; b < blocks; ++b)
    {
        double power = 0.0;
        int count = 0;
        const int from = start + b * block;
        const int to   = std::min (start + length, from + block);
        for (int i = from; i < to; ++i)
        {
            const double v = finiteD ((double) samples[i]);
            power += v * v;
            ++count;
        }
        rms[(size_t) b] = std::sqrt (power / (double) std::max (1, count));
        maximum = std::max (maximum, rms[(size_t) b]);
    }
    if (maximum < 1e-7)
    {
        errOut = "The donor selection contains no usable audio signal.";
        return false;
    }

    std::vector<uint8_t> active ((size_t) blocks, 0);
    for (int b = 0; b < blocks; ++b)
        active[(size_t) b] = (rms[(size_t) b] >= maximum * 0.035) ? 1 : 0;

    for (int b = 1; b < blocks - 1; ++b)
    {
        if (active[(size_t) b]) continue;
        int left = b - 1, right = b + 1;
        while (left >= 0 && ! active[(size_t) left] && b - left <= 4) --left;
        while (right < blocks && ! active[(size_t) right] && right - b <= 4) ++right;
        if (left >= 0 && right < blocks && active[(size_t) left] && active[(size_t) right] && right - left <= 5)
            active[(size_t) b] = 1;
    }

    int bestStart = -1, bestEnd = -1, eventCount = 0;
    double bestEnergy = -1.0;
    for (int b = 0; b < blocks;)
    {
        if (! active[(size_t) b]) { ++b; continue; }
        const int first = b;
        double energy = 0.0;
        while (b < blocks && active[(size_t) b])
        {
            energy += rms[(size_t) b] * rms[(size_t) b] * (double) std::min (block, length - b * block);
            ++b;
        }
        ++eventCount;
        const int s0 = first * block;
        const int s1 = std::min (length, b * block);
        if (energy > bestEnergy)
        {
            bestEnergy = energy;
            bestStart = s0;
            bestEnd = s1;
        }
    }

    if (bestStart < 0 || bestEnd <= bestStart)
    {
        errOut = "The donor selection contains no continuous sound body.";
        return false;
    }

    out.start  = start + bestStart;
    out.length = bestEnd - bestStart;
    out.count  = eventCount;
    return true;
}

struct PitchEst
{
    double hz = 0.0;
    double confidence = 0.0;
};

PitchEst estimateFundamental (const double* samples, int len, double sampleRate, bool hiRes)
{
    const double targetRate = hiRes ? 24000.0 : 12000.0;
    const int stride = std::max (1, (int) std::floor (sampleRate / targetRate));
    const int size = len / stride;
    if (size < 8) return { 0.0, 0.0 };

    std::vector<double> pcm ((size_t) size, 0.0);
    double mean = 0.0;
    const double invStride = 1.0 / (double) stride;
    for (int i = 0; i < size; ++i)
    {
        double acc = 0.0;
        const int base = i * stride;
        for (int j = 0; j < stride; ++j)
            acc += samples[base + j];
        pcm[(size_t) i] = acc * invStride;
        mean += pcm[(size_t) i];
    }
    mean /= (double) size;
    for (int i = 0; i < size; ++i)
        pcm[(size_t) i] -= mean;

    const double rate = sampleRate / (double) stride;
    const int lo = std::max (2, (int) std::floor (rate / 2200.0));
    const int hi = std::min (size / 2, (int) std::ceil (rate / 45.0));
    if (hi <= lo) return { 0.0, 0.0 };

    // Prefix sum of squares for O(1) denominator energy per lag
    std::vector<double> sqPref ((size_t) (size + 1), 0.0);
    for (int i = 0; i < size; ++i)
        sqPref[(size_t) (i + 1)] = sqPref[(size_t) i] + pcm[(size_t) i] * pcm[(size_t) i];

    std::vector<double> corr ((size_t) (hi + 2), 0.0);
    int lag = lo - 1;
   #if ! defined(XG_TIMBRE_FORCE_SCALAR_PITCH)
    // Each lane represents a distinct lag, NOT a partial sum of one lag.
    // Preserve the original left-to-right accumulation and normalization.
    // Process the common valid prefix and then each lane's remaining samples.
    const double* p0 = pcm.data();
    for (; lag + 3 <= hi + 1 && lag + 3 < size; lag += 4)
    {
        const double* p1 = p0 + lag;
        const int common = size - lag - 3;
        double cross[4] = {};
        for (int i = 0; i < common; ++i)
        {
            const double v = p0[i];
            cross[0] += v * p1[i];
            cross[1] += v * p1[i + 1];
            cross[2] += v * p1[i + 2];
            cross[3] += v * p1[i + 3];
        }
        for (int k = 0; k < 4; ++k)
        {
            const int l = lag + k;
            const int n = size - l;
            for (int i = common; i < n; ++i)
                cross[k] += p0[i] * p1[i + k];
            const double e0 = sqPref[(size_t) n];
            const double e1 = sqPref[(size_t) size] - sqPref[(size_t) l];
            const double energy = e0 + e1;
            corr[(size_t) l] = energy > 1e-12 ? (2.0 * cross[k] / energy) : 0.0;
        }
    }
   #endif
    for (; lag <= hi + 1; ++lag)
    {
        if (lag < 1 || lag >= size) continue;
        const int n = size - lag;
        double cross = 0.0;
        const double* p0 = pcm.data();
        const double* p1 = pcm.data() + lag;
        for (int i = 0; i < n; ++i)
            cross += p0[i] * p1[i];
        const double e0 = sqPref[(size_t) n];
        const double e1 = sqPref[(size_t) size] - sqPref[(size_t) lag];
        const double energy = e0 + e1;
        corr[(size_t) lag] = energy > 1e-12 ? (2.0 * cross / energy) : 0.0;
    }

    std::vector<int> peaks;
    double maximum = 0.0;
    for (int i = lo; i <= hi; ++i)
    {
        if (corr[(size_t) i] > corr[(size_t) (i - 1)] && corr[(size_t) i] >= corr[(size_t) (i + 1)])
        {
            peaks.push_back (i);
            maximum = std::max (maximum, corr[(size_t) i]);
        }
    }
    if (maximum < 0.72 || peaks.empty())
        return { 0.0, maximum };

    const double thresh = std::max (0.72, maximum * 0.96);
    int peak = peaks[0];
    for (int p : peaks)
    {
        if (corr[(size_t) p] >= thresh) { peak = p; break; }
    }
    const double cM = corr[(size_t) (peak - 1)];
    const double c0 = corr[(size_t) peak];
    const double cP = corr[(size_t) (peak + 1)];
    const double denom = cM - 2.0 * c0 + cP;
    const double delta = clampD (0.5 * (cM - cP) / (std::abs (denom) > 1e-15 ? denom : 1.0), -0.5, 0.5);
    return { rate / ((double) peak + delta), c0 };
}

struct SpectralPeak
{
    double hz = 0.0;
    double amplitude = 0.0;
};

std::vector<SpectralPeak> measureSpectralPeaks (const double* windowed, int len, double sampleRate, bool hiRes, RealFft& fft)
{
    int size = 1;
    while (size < len) size <<= 1;
    const int padFactor = hiRes ? 8 : 4;
    const int maxFft    = hiRes ? 131072 : 65536;
    const double maxPeakHz = hiRes ? std::min (20000.0, sampleRate * 0.47) : std::min (16000.0, sampleRate * 0.46);
    const size_t maxPeaks  = hiRes ? 96u : 40u;
    size = std::min (maxFft, size * padFactor);

    std::vector<double> spectrum;
    fft.magnitudes (windowed, len, size, spectrum);
    const double binHz = sampleRate / (double) size;

    std::vector<SpectralPeak> raw;
    double maximum = 0.0;
    for (int k = 2; k < (int) spectrum.size() - 2; ++k)
    {
        const double sK = spectrum[(size_t) k];
        if (sK <= spectrum[(size_t) (k - 1)] || sK < spectrum[(size_t) (k + 1)])
            continue;
        const double a = std::log (spectrum[(size_t) (k - 1)] + 1e-20);
        const double b = std::log (sK + 1e-20);
        const double c = std::log (spectrum[(size_t) (k + 1)] + 1e-20);
        const double denom = a - 2.0 * b + c;
        const double delta = clampD (0.5 * (a - c) / (std::abs (denom) > 1e-15 ? denom : 1.0), -0.5, 0.5);
        const double hz = ((double) k + delta) * binHz;
        if (hz < 35.0 || hz > maxPeakHz) continue;
        maximum = std::max (maximum, sK);
        raw.push_back ({ hz, sK });
    }

    const double ampThresh = maximum * (hiRes ? 0.02 : 0.035);
    std::vector<SpectralPeak> filtered;
    filtered.reserve (raw.size());
    for (const auto& pk : raw)
        if (pk.amplitude >= ampThresh)
            filtered.push_back (pk);

    std::sort (filtered.begin(), filtered.end(),
               [] (const SpectralPeak& a, const SpectralPeak& b) { return a.amplitude > b.amplitude; });

    const double separationHz = (sampleRate / (double) std::max (1, len)) * (hiRes ? 0.65 : 0.8);
    std::vector<SpectralPeak> separated;
    separated.reserve (maxPeaks);
    for (const auto& pk : filtered)
    {
        bool tooClose = false;
        for (const auto& kept : separated)
        {
            if (std::abs (kept.hz - pk.hz) < separationHz) { tooClose = true; break; }
        }
        if (tooClose) continue;
        separated.push_back (pk);
        if (separated.size() >= maxPeaks) break;
    }

    if (! separated.empty())
    {
        const double scale = separated[0].amplitude > 1e-20 ? separated[0].amplitude : 1.0;
        for (auto& pk : separated) pk.amplitude /= scale;
    }
    return separated;
}

double refineFundamental (double coarseHz, const std::vector<SpectralPeak>& peaks, double resolutionHz, int maxHarmonic)
{
    if (! (coarseHz > 0.0) || peaks.empty()) return coarseHz;
    std::vector<double> candidates;
    candidates.reserve (1 + peaks.size() * 3);
    candidates.push_back (coarseHz);
    for (const auto& pk : peaks)
    {
        const int low  = std::max (1, (int) std::ceil (pk.hz / (coarseHz * 1.03)));
        const int high = std::min (maxHarmonic, (int) std::floor (pk.hz / (coarseHz * 0.97)));
        for (int h = low; h <= high; ++h)
            candidates.push_back (pk.hz / (double) h);
    }

    auto score = [&] (double f0) -> double
    {
        double sum = 0.0, weight = 0.0;
        for (const auto& pk : peaks)
        {
            const int h = (int) std::lround (pk.hz / f0);
            if (h < 1 || h > maxHarmonic) continue;
            const double tol = std::max ({ 1.2, resolutionHz * 0.08, pk.hz * 0.001 });
            const double err = (pk.hz - (double) h * f0) / tol;
            const double w = std::sqrt (pk.amplitude);
            sum += w * std::exp (-0.5 * err * err);
            weight += w;
        }
        return sum / std::max (1e-12, weight);
    };

    double best = coarseHz;
    double bestScore = score (best);
    for (double cand : candidates)
    {
        const double fit = score (cand);
        if (fit > bestScore)
        {
            best = cand;
            bestScore = fit;
        }
    }
    return best;
}

std::vector<double> buildFormantEnvelope (const std::vector<double>& harmonicAmps, double f0Hz, double maxHz, int bandCount)
{
    std::vector<double> output ((size_t) bandCount, 0.0);
    if (! (f0Hz > 0.0) || ! (maxHz > kFormantMinHz) || harmonicAmps.empty())
        return output;

    double maxAmp = 0.0;
    for (double a : harmonicAmps) maxAmp = std::max (maxAmp, a);
    const double floorVal = std::max (1e-9, maxAmp * 0.012);
    const int nH = (int) harmonicAmps.size();

    auto envelopeAt = [&] (double hz) -> double
    {
        const double pos = clampD (hz / f0Hz - 1.0, 0.0, (double) (nH - 1));
        const int idx = (int) std::floor (pos);
        const double mix = pos - (double) idx;
        const double a = std::max (floorVal, harmonicAmps[(size_t) idx]);
        const double b = std::max (floorVal, harmonicAmps[(size_t) std::min (nH - 1, idx + 1)]);
        return std::exp (std::log (a) + (std::log (b) - std::log (a)) * mix);
    };

    double maximum = 0.0;
    const double ratio = maxHz / kFormantMinHz;
    for (int band = 0; band < bandCount; ++band)
    {
        const double centerHz = kFormantMinHz * std::pow (ratio, ((double) band + 0.5) / (double) bandCount);
        const double value = envelopeAt (centerHz) * 0.6
                           + envelopeAt (centerHz - f0Hz * 0.2) * 0.2
                           + envelopeAt (centerHz + f0Hz * 0.2) * 0.2;
        output[(size_t) band] = value;
        maximum = std::max (maximum, value);
    }
    if (maximum > 1e-9)
    {
        for (double& v : output)
            v = std::max (maximum * 0.012, v) / maximum;
    }
    return output;
}

std::vector<double> buildResidualSpectrum (const std::vector<double>& spectrum, double sampleRate, int count)
{
    std::vector<double> power ((size_t) count, 0.0);
    std::vector<double> bins  ((size_t) count, 0.0);
    const double maxHz = sampleRate * 0.48;
    const double binHz = sampleRate / (double) ((spectrum.size() - 1) * 2);
    const double logDenom = std::log (maxHz / 40.0);

    for (size_t k = 1; k < spectrum.size(); ++k)
    {
        const double hz = (double) k * binHz;
        if (hz > maxHz) break;
        const double p = clampD (std::log (std::max (40.0, hz) / 40.0) / logDenom * (double) count - 0.5, 0.0, (double) (count - 1));
        const int a = (int) std::floor (p);
        const double mix = p - (double) a;
        const int b = std::min (count - 1, a + 1);
        const double pwr = spectrum[k] * spectrum[k];
        power[(size_t) a] += pwr * (1.0 - mix);
        bins[(size_t) a]  += 1.0 - mix;
        power[(size_t) b] += pwr * mix;
        bins[(size_t) b]  += mix;
    }

    std::vector<double> values ((size_t) count, 0.0);
    for (int i = 0; i < count; ++i)
        values[(size_t) i] = std::sqrt (power[(size_t) i] / std::max (1e-12, bins[(size_t) i]));

    for (int i = 0; i < count; ++i)
    {
        if (bins[(size_t) i] < 1e-6)
        {
            int a = i - 1, b = i + 1;
            while (a >= 0 && bins[(size_t) a] < 1e-6) --a;
            while (b < count && bins[(size_t) b] < 1e-6) ++b;
            if (a < 0 && b < count)        values[(size_t) i] = values[(size_t) b];
            else if (b >= count && a >= 0) values[(size_t) i] = values[(size_t) a];
            else if (a >= 0 && b < count)  values[(size_t) i] = values[(size_t) a] + (values[(size_t) b] - values[(size_t) a]) * (double) (i - a) / (double) (b - a);
        }
    }

    double maximum = 0.0;
    for (double v : values) maximum = std::max (maximum, v);
    if (maximum > 1e-20)
        for (double& v : values) v /= maximum;
    return values;
}

double spectralFlatness (const std::vector<double>& spectrum)
{
    double sum = 0.0, logSum = 0.0;
    int count = 0;
    for (size_t i = 1; i < spectrum.size(); ++i)
    {
        const double pwr = spectrum[i] * spectrum[i];
        sum += pwr;
        logSum += std::log (pwr + 1e-20);
        ++count;
    }
    return (count > 0 && sum > 1e-20) ? (std::exp (logSum / (double) count) / (sum / (double) count)) : 1.0;
}

struct AnalyzedFrame
{
    double timeSec = 0.0;
    double f0Hz = 0.0;
    double pitchConfidence = 0.0;
    double level = 0.0;
    double aperiodicity = 1.0;
    double power = 0.0;
    double unexplainedPower = 0.0;
    double alignedPower = 0.0;
    std::vector<double> harmonicAmplitudes;
    std::vector<double> harmonicPhases;
    std::vector<double> noiseBands;
    std::vector<double> formantEnvelope;
    std::vector<double> residualSpectrum;
    std::vector<SpectralPeak> spectralPeaks;
    std::vector<double> pulsePower;
    std::vector<double> pulseCount;
};

inline void appendNum (std::string& s, double v)
{
    if (! std::isfinite (v)) { s += "0"; return; }
    if (std::abs (v) < 1e-12) { s += "0"; return; }
    char buf[32];
    const int n = std::snprintf (buf, sizeof (buf), "%.6g", v);
    if (n > 0)
    {
        const size_t lim = static_cast<size_t> (n) < sizeof (buf) ? static_cast<size_t> (n) : sizeof (buf) - 1;
        for (size_t i = 0; i < lim; ++i)
            if (buf[i] == ',') buf[i] = '.';
        s.append (buf, lim);
    }
    else s += "0";
}

inline void appendNumArray (std::string& s, const std::vector<double>& arr)
{
    s.push_back ('[');
    for (size_t i = 0; i < arr.size(); ++i)
    {
        if (i) s.push_back (',');
        appendNum (s, arr[i]);
    }
    s.push_back (']');
}

} // namespace

bool parseTimbrePayload (const void* data, size_t size, TimbreRequest& out, std::string& errorOut)
{
    constexpr size_t kHeaderSize = 32;
    if (data == nullptr || size < kHeaderSize)
    {
        errorOut = "payload too small for XTMB header";
        return false;
    }
    const auto* p = static_cast<const uint8_t*> (data);
    if (std::memcmp (p, "XTMB", 4) != 0)
    {
        errorOut = "invalid XTMB magic";
        return false;
    }
    const uint32_t version    = readU32LE (p + 4);
    if (version != 1)
    {
        errorOut = "unsupported XTMB version";
        return false;
    }
    const uint32_t flags      = readU32LE (p + 8);
    const uint32_t channels   = readU32LE (p + 12);
    const double   sampleRate = readF64LE (p + 16);
    const int32_t  start      = readI32LE (p + 24);
    const int32_t  length     = readI32LE (p + 28);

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
    if (start < 0 || length < 128 || length > 60 * 384000)
    {
        errorOut = "invalid start/length";
        return false;
    }
    const size_t totalSamples = (size_t) start + (size_t) length;
    const size_t expectedPcmBytes = (size_t) channels * totalSamples * sizeof (float);
    if (size < kHeaderSize + expectedPcmBytes)
    {
        errorOut = "truncated XTMB PCM payload";
        return false;
    }

    out = TimbreRequest {};
    out.sampleRate = sampleRate;
    out.channels   = (int) channels;
    out.start      = start;
    out.length     = length;
    out.hiRes      = (flags & 1u) != 0;
    out.excerpt.assign ((size_t) channels, std::vector<float> (totalSamples));
    const uint8_t* cursor = p + kHeaderSize;
    for (uint32_t c = 0; c < channels; ++c)
    {
        std::memcpy (out.excerpt[c].data(), cursor, totalSamples * sizeof (float));
        cursor += totalSamples * sizeof (float);
    }
    return true;
}

TimbreResult analyzeDonorBodyNative (const TimbreRequest& req, const std::function<bool()>& shouldCancel)
{
    TimbreResult res;
    if (req.channels < 1 || req.channels > 2 || req.excerpt.size() < (size_t) req.channels
        || ! std::isfinite (req.sampleRate) || req.sampleRate < 8000.0 || req.sampleRate > 384000.0
        || req.start < 0 || req.length < 128 || req.length > 60 * 384000
        || req.start > INT32_MAX - req.length)
    {
        res.error = "Donor selection is too short.";
        return res;
    }

    for (int c = 0; c < req.channels; ++c)
    {
        if (req.excerpt[(size_t) c].size() < (size_t) req.start + (size_t) req.length)
        {
            res.error = "Donor selection exceeds the source.";
            return res;
        }
    }

    const int partialCount  = req.hiRes ? 256 : 128;
    const int noiseBandCnt  = req.hiRes ? 16  : 8;
    const int formantBands  = req.hiRes ? 192 : 96;
    const int residualBands = req.hiRes ? 192 : 96;
    const int pulseBins     = req.hiRes ? 32  : 16;
    const int maxFrames     = req.hiRes ? 480 : 160;
    const double hopSecPref = req.hiRes ? 0.006 : 0.0125;
    const double formantMaxHz = std::max (kFormantMinHz * 2.0,
                                          std::min (req.hiRes ? 16000.0 : 10000.0,
                                                    req.sampleRate * (req.hiRes ? 0.46 : 0.45)));

    // Pick strongest channel
    int sourceChannelIndex = 0;
    double sourceEnergy = -1.0;
    for (int c = 0; c < req.channels; ++c)
    {
        double e = 0.0;
        const auto& ch = req.excerpt[(size_t) c];
        const int endIdx = req.start + req.length;
        for (int i = req.start; i < endIdx; ++i)
        {
            const double v = finiteD ((double) ch[(size_t) i]);
            e += v * v;
        }
        if (e > sourceEnergy)
        {
            sourceEnergy = e;
            sourceChannelIndex = c;
        }
    }

    const float* source = req.excerpt[(size_t) sourceChannelIndex].data();
    EventSpan selected;
    if (! selectEvent (source, req.sampleRate, req.start, req.length, selected, res.error))
        return res;

    double selectedPower = 0.0;
    for (int i = selected.start; i < selected.start + selected.length; ++i)
    {
        const double v = finiteD ((double) source[i]);
        selectedPower += v * v;
    }
    const double sourceRms = std::sqrt (selectedPower / (double) std::max (1, selected.length));

    const int pitchWindowSize = std::min (selected.length, std::max (256, (int) std::lround (req.sampleRate * 0.05)));
    const int desiredHop      = std::max (1, (int) std::lround (req.sampleRate * hopSecPref));
    const int frameCount      = std::max (1, std::min (maxFrames, (selected.length + desiredHop - 1) / desiredHop + 1));
    const double hop          = frameCount > 1 ? (double) (selected.length - 1) / (double) (frameCount - 1) : 0.0;

    std::vector<AnalyzedFrame> frames ((size_t) frameCount);
    std::atomic<bool> cancelled { false };

    const int poolLimit = static_cast<int> (OfflinePool::global().concurrencyLimit());
    const int numWorkers = std::max (1, std::min ({ poolLimit, 8, frameCount }));

    auto workerFn = [&] (int fBegin, int fEnd)
    {
        RealFft fft;
        std::vector<double> pitchWin ((size_t) pitchWindowSize);
        std::vector<double> filtered ((size_t) pitchWindowSize);
        std::vector<double> winBuf;
        std::vector<double> winVals;
        int cachedWinSize = 0;
        double cachedWinSum = 0.0;
        std::vector<double> windowed;
        std::vector<double> residual;
        std::vector<double> windowedRes;
        std::vector<double> spectrum;
        std::vector<double> resSpectrum;

        const double sr = req.sampleRate;
        const double pole = 1.0 - std::exp (-kTau * 1500.0 / sr);
        const double logNoiseDenom = std::log (sr / 80.0);

        for (int frameIndex = fBegin; frameIndex < fEnd; ++frameIndex)
        {
            if ((frameIndex & 3) == 0 && (cancelled.load (std::memory_order_relaxed) || (shouldCancel && shouldCancel())))
            {
                cancelled.store (true, std::memory_order_relaxed);
                return;
            }

            const int center = selected.start + (int) std::lround ((double) frameIndex * hop);
            const int pitchOffset = clampI (center - pitchWindowSize / 2, selected.start, selected.start + selected.length - pitchWindowSize);
            for (int i = 0; i < pitchWindowSize; ++i)
                pitchWin[(size_t) i] = finiteD ((double) source[pitchOffset + i]);

            PitchEst coarsePitch = estimateFundamental (pitchWin.data(), pitchWindowSize, sr, req.hiRes);
            bool coarseFromFiltered = false;
            if (! (coarsePitch.hz > 0.0))
            {
                coarseFromFiltered = true;
                double a = 0.0, b = 0.0;
                for (int i = 0; i < pitchWindowSize; ++i)
                {
                    a += pole * (pitchWin[(size_t) i] - a);
                    b += pole * (a - b);
                    filtered[(size_t) i] = b;
                }
                coarsePitch = estimateFundamental (filtered.data(), pitchWindowSize, sr, req.hiRes);
            }

            const double winSec = coarsePitch.hz > 0.0 ? clampD (5.0 / coarsePitch.hz, 0.018, 0.09) : 0.035;
            const int windowSize = std::min (selected.length, std::max (128, (int) std::lround (sr * winSec)));
            const int offset = clampI (center - windowSize / 2, selected.start, selected.start + selected.length - windowSize);

            winBuf.resize ((size_t) windowSize);
            windowed.resize ((size_t) windowSize);
            residual.resize ((size_t) windowSize);
            windowedRes.resize ((size_t) windowSize);

            // P16: Reuse cached Hann window & sum when consecutive frames share windowSize.
            if (windowSize != cachedWinSize)
            {
                winVals.resize ((size_t) windowSize);
                double sum = 0.0;
                const double invDenom = 1.0 / (double) std::max (1, windowSize - 1);
                for (int i = 0; i < windowSize; ++i)
                {
                    const double w = 0.5 - 0.5 * std::cos (kTau * (double) i * invDenom);
                    winVals[(size_t) i] = w;
                    sum += w;
                }
                cachedWinSize = windowSize;
                cachedWinSum = sum;
            }
            const double windowSum = cachedWinSum;

            double mean = 0.0;
            for (int i = 0; i < windowSize; ++i)
                mean += finiteD ((double) source[offset + i]);
            mean /= (double) windowSize;

            double power = 0.0;
            for (int i = 0; i < windowSize; ++i)
            {
                const double v = finiteD ((double) source[offset + i]) - mean;
                winBuf[(size_t) i] = v;
                residual[(size_t) i] = v;
                windowed[(size_t) i] = v * winVals[(size_t) i];
                power += v * v;
            }

            const double level = std::sqrt (power / (double) windowSize);
            // P16: Reuse coarsePitch directly when autocorrelation window is identical to pitchWin.
            const bool samePitchWin = (! coarseFromFiltered && coarsePitch.hz > 0.0
                                       && windowSize == pitchWindowSize && offset == pitchOffset);
            const PitchEst refinedPitch = samePitchWin ? coarsePitch
                                                       : estimateFundamental (winBuf.data(), windowSize, sr, req.hiRes);
            const PitchEst pitch = refinedPitch.hz > 0.0 ? refinedPitch : coarsePitch;

            auto spectralPeaks = measureSpectralPeaks (windowed.data(), windowSize, sr, req.hiRes, fft);
            const double f0 = refineFundamental (pitch.hz > 0.0 ? pitch.hz : 0.0,
                                                 spectralPeaks, sr / (double) windowSize, partialCount);

            std::vector<double> amplitudes ((size_t) partialCount, 0.0);
            std::vector<double> phases ((size_t) partialCount, 0.0);
            double explainedPower = 0.0;
            double fundamentalPhase = 0.0;
            const double invWinSum = 2.0 / std::max (1e-12, windowSum);

            if (f0 > 0.0)
            {
                const double nyqLimit = sr * 0.47;
                // Independent harmonic projections can be evaluated in groups.
                // Keep each accumulator's sample order and residual subtraction's
                // harmonic order exactly as in the scalar calculation.
                int harmonic = 1;
               #if ! defined(XG_TIMBRE_FORCE_SCALAR_HARMONICS)
                for (; harmonic + 3 <= partialCount && (double) (harmonic + 3) * f0 < nyqLimit; harmonic += 4)
                {
                    double stepC[4], stepS[4];
                    double oscC[4] = { 1.0, 1.0, 1.0, 1.0 }, oscS[4] = {};
                    double sSum[4] = {}, cSum[4] = {};
                    for (int k = 0; k < 4; ++k)
                    {
                        const double omega = kTau * f0 * (double) (harmonic + k) / sr;
                        stepC[k] = std::cos (omega);
                        stepS[k] = std::sin (omega);
                    }
                    for (int i = 0; i < windowSize; ++i)
                    {
                        const double wt = windowed[(size_t) i];
                        for (int k = 0; k < 4; ++k)
                        {
                            sSum[k] += wt * oscS[k];
                            cSum[k] += wt * oscC[k];
                            const double nextC = oscC[k] * stepC[k] - oscS[k] * stepS[k];
                            oscS[k] = oscS[k] * stepC[k] + oscC[k] * stepS[k];
                            oscC[k] = nextC;
                        }
                    }
                    double amp[4], c[4], s[4];
                    for (int k = 0; k < 4; ++k)
                    {
                        const int h = harmonic + k;
                        amp[k] = std::hypot (sSum[k], cSum[k]) * invWinSum;
                        const double ph = std::atan2 (cSum[k], sSum[k]);
                        if (h == 1) fundamentalPhase = ph;
                        amplitudes[(size_t) (h - 1)] = amp[k];
                        phases[(size_t) (h - 1)] = ph - (double) h * fundamentalPhase;
                        explainedPower += 0.5 * amp[k] * amp[k] * (double) windowSize;
                        c[k] = std::cos (ph);
                        s[k] = std::sin (ph);
                    }
                    for (int i = 0; i < windowSize; ++i)
                    {
                        double component[4];
                        for (int k = 0; k < 4; ++k)
                        {
                            component[k] = amp[k] * s[k];
                            const double nextC = c[k] * stepC[k] - s[k] * stepS[k];
                            s[k] = s[k] * stepC[k] + c[k] * stepS[k];
                            c[k] = nextC;
                        }
                        double v = residual[(size_t) i];
                        for (int k = 0; k < 4; ++k)
                            v -= component[k];
                        residual[(size_t) i] = v;
                    }
                }
               #endif
                for (; harmonic <= partialCount && (double) harmonic * f0 < nyqLimit; ++harmonic)
                {
                    const double omega = kTau * f0 * (double) harmonic / sr;
                    const double stepC = std::cos (omega);
                    const double stepS = std::sin (omega);
                    double oscC = 1.0, oscS = 0.0;
                    double sSum = 0.0, cSum = 0.0;
                    for (int i = 0; i < windowSize; ++i)
                    {
                        const double wt = windowed[(size_t) i];
                        sSum += wt * oscS;
                        cSum += wt * oscC;
                        const double nextC = oscC * stepC - oscS * stepS;
                        oscS = oscS * stepC + oscC * stepS;
                        oscC = nextC;
                    }
                    const double amp = std::hypot (sSum, cSum) * invWinSum;
                    const double ph = std::atan2 (cSum, sSum);
                    if (harmonic == 1) fundamentalPhase = ph;
                    amplitudes[(size_t) (harmonic - 1)] = amp;
                    phases[(size_t) (harmonic - 1)] = ph - (double) harmonic * fundamentalPhase;
                    explainedPower += 0.5 * amp * amp * (double) windowSize;

                    double c = std::cos (ph), s = std::sin (ph);
                    for (int i = 0; i < windowSize; ++i)
                    {
                        residual[(size_t) i] -= amp * s;
                        const double nextC = c * stepC - s * stepS;
                        s = s * stepC + c * stepS;
                        c = nextC;
                    }
                }
            }

            for (int i = 0; i < windowSize; ++i)
                windowedRes[(size_t) i] = residual[(size_t) i] * winVals[(size_t) i];

            int specSize = 1;
            while (specSize < windowSize) specSize <<= 1;
            fft.magnitudes (windowed.data(), windowSize, specSize, spectrum);
            fft.magnitudes (windowedRes.data(), windowSize, specSize, resSpectrum);

            const double binHz = sr / (double) specSize;
            double harmonicPower = 0.0, agreeingPower = 0.0;
            double maxAmp = 0.0;
            for (double a : amplitudes) maxAmp = std::max (maxAmp, a);
            const double ampFloor = maxAmp * 0.08;
            const int searchRad = std::max (2, (int) std::ceil ((sr / (double) windowSize) / binHz));
            const int specN = (int) spectrum.size();

            for (int h = 1; h <= partialCount; ++h)
            {
                const double amp = amplitudes[(size_t) (h - 1)];
                if (! (amp > ampFloor)) continue;
                harmonicPower += amp * amp;
                const double expectedHz = (double) h * f0;
                const int bin = (int) std::lround (expectedHz / binHz);
                int peakBin = std::max (1, bin - searchRad);
                const int hiBin = std::min (specN - 2, bin + searchRad);
                for (int k = peakBin + 1; k <= hiBin; ++k)
                    if (spectrum[(size_t) k] > spectrum[(size_t) peakBin]) peakBin = k;
                if (peakBin < 1 || peakBin >= specN - 1) continue;
                const double a = std::log (spectrum[(size_t) (peakBin - 1)] + 1e-20);
                const double b = std::log (spectrum[(size_t) peakBin] + 1e-20);
                const double c = std::log (spectrum[(size_t) (peakBin + 1)] + 1e-20);
                const double denom = a - 2.0 * b + c;
                const double delta = clampD (0.5 * (a - c) / (std::abs (denom) > 1e-15 ? denom : 1.0), -0.5, 0.5);
                if (std::abs (((double) peakBin + delta) * binHz - expectedHz) < std::max (f0 * 0.025, (sr / (double) windowSize) * 0.15))
                    agreeingPower += amp * amp;
            }

            const double flatness = spectralFlatness (spectrum);
            const double residualRatio = clampD (1.0 - explainedPower / std::max (1e-12, power), 0.0, 1.0);
            const double aperiodicity = f0 > 0.0
                ? std::min (residualRatio, clampD ((1.0 - pitch.confidence) * 0.7 + std::sqrt (flatness) * 0.7, 0.0, 1.0))
                : 1.0;

            std::vector<double> noiseBands ((size_t) noiseBandCnt, 0.0);
            for (size_t bin = 1; bin < resSpectrum.size(); ++bin)
            {
                const double hz = (double) bin * binHz;
                const int band = clampI ((int) std::floor (std::log (std::max (40.0, hz) / 40.0) / logNoiseDenom * (double) noiseBandCnt),
                                         0, noiseBandCnt - 1);
                noiseBands[(size_t) band] += resSpectrum[bin] * resSpectrum[bin];
            }

            std::vector<double> pulseP ((size_t) pulseBins, 0.0);
            std::vector<double> pulseC ((size_t) pulseBins, 0.0);
            if (f0 > 0.0 && pitch.confidence >= 0.8 && aperiodicity > 0.015)
            {
                const double basePhase = fundamentalPhase / kTau;
                for (int i = 0; i < windowSize; ++i)
                {
                    double ph = std::fmod (f0 * (double) i / sr + basePhase, 1.0);
                    if (ph < 0.0) ph += 1.0;
                    const int bin = std::min (pulseBins - 1, (int) std::floor (ph * (double) pulseBins));
                    const double w = winVals[(size_t) i];
                    pulseP[(size_t) bin] += residual[(size_t) i] * residual[(size_t) i] * w;
                    pulseC[(size_t) bin] += w;
                }
            }

            double hNormSq = 0.0;
            for (double v : amplitudes) hNormSq += v * v;
            const double hNorm = hNormSq > 1e-24 ? std::sqrt (hNormSq) : 1.0;
            for (double& v : amplitudes) v /= hNorm;

            double nNormSq = 0.0;
            for (double v : noiseBands) nNormSq += v;
            const double nNorm = nNormSq > 1e-24 ? std::sqrt (nNormSq) : 1.0;
            for (double& v : noiseBands) v = std::sqrt (v) / nNorm;

            AnalyzedFrame& outF = frames[(size_t) frameIndex];
            outF.timeSec            = (double) (center - selected.start) / sr;
            outF.f0Hz               = f0;
            outF.pitchConfidence    = pitch.confidence;
            outF.level              = level;
            outF.aperiodicity       = aperiodicity;
            outF.power              = power;
            outF.unexplainedPower   = residualRatio * power;
            outF.alignedPower       = power * (harmonicPower > 1e-12 ? agreeingPower / harmonicPower : 0.0);
            outF.harmonicAmplitudes = std::move (amplitudes);
            outF.harmonicPhases     = std::move (phases);
            outF.noiseBands         = std::move (noiseBands);
            outF.formantEnvelope    = buildFormantEnvelope (outF.harmonicAmplitudes, f0, formantMaxHz, formantBands);
            outF.residualSpectrum   = buildResidualSpectrum (resSpectrum, sr, residualBands);
            outF.spectralPeaks      = std::move (spectralPeaks);
            outF.pulsePower         = std::move (pulseP);
            outF.pulseCount         = std::move (pulseC);
        }
    };

    const int chunk = (frameCount + numWorkers - 1) / numWorkers;
    const int numChunks = (frameCount + chunk - 1) / chunk;
    auto checkCancel = [&] () -> bool
    {
        if (cancelled.load (std::memory_order_relaxed)) return true;
        if (shouldCancel && shouldCancel())
        {
            cancelled.store (true, std::memory_order_relaxed);
            return true;
        }
        return false;
    };
    OfflinePool::global().parallelFor (numChunks, OfflinePriority::Export,
                                       [&] (int w)
                                       {
                                           const int b = w * chunk;
                                           const int e = std::min (frameCount, b + chunk);
                                           if (b < e) workerFn (b, e);
                                       },
                                       checkCancel);

    if (cancelled.load (std::memory_order_relaxed))
    {
        res.cancelled = true;
        return res;
    }

    // Aggregate global stats across frames
    double maximumLevel = 0.0, unexplained = 0.0, totalPower = 0.0, alignedPower = 0.0;
    double logF0Sum = 0.0, voicedConfSum = 0.0;
    int voicedCount = 0;
    std::vector<double> pulsePower ((size_t) pulseBins, 0.0);
    std::vector<double> pulseCount ((size_t) pulseBins, 0.0);

    for (const auto& f : frames)
    {
        maximumLevel = std::max (maximumLevel, f.level);
        unexplained += f.unexplainedPower;
        totalPower  += f.power;
        alignedPower += f.alignedPower;
        if (f.f0Hz > 0.0 && f.pitchConfidence >= 0.72)
        {
            logF0Sum += std::log (f.f0Hz);
            voicedConfSum += f.pitchConfidence;
            ++voicedCount;
        }
        for (int i = 0; i < pulseBins; ++i)
        {
            pulsePower[(size_t) i] += f.pulsePower[(size_t) i];
            pulseCount[(size_t) i] += f.pulseCount[(size_t) i];
        }
    }

    const double invMaxLevel = 1.0 / std::max (1e-9, maximumLevel);
    for (auto& f : frames) f.level *= invMaxLevel;

    const double referenceHz = voicedCount > 0 ? std::exp (logF0Sum / (double) voicedCount) : 0.0;
    const double meanPitchConfidence = voicedCount > 0 ? (voicedConfSum / (double) voicedCount) : 0.0;
    const double unexplainedEnergyRatio = unexplained / std::max (1e-12, totalPower);
    const double harmonicity = clampD (1.0 - unexplainedEnergyRatio, 0.0, 1.0);
    const double voicedFrameRatio = (double) voicedCount / (double) std::max (1, frameCount);
    const double voiceIdentityConfidence = clampD (voicedFrameRatio * 0.5 + meanPitchConfidence * 0.35 + harmonicity * 0.15, 0.0, 1.0);
    const double meanHarmonicAlignment = alignedPower / std::max (1e-12, totalPower);

    std::vector<double> pulse ((size_t) pulseBins, 0.0);
    double pulseSq = 0.0;
    for (int i = 0; i < pulseBins; ++i)
    {
        pulse[(size_t) i] = std::sqrt (pulsePower[(size_t) i] / std::max (1e-12, pulseCount[(size_t) i]));
        pulseSq += pulse[(size_t) i] * pulse[(size_t) i];
    }
    const double pulseRms = pulseSq > 1e-24 ? std::sqrt (pulseSq / (double) pulseBins) : 1.0;
    std::vector<double> residualPulse ((size_t) pulseBins, 1.0);
    double normSq = 0.0;
    for (int i = 0; i < pulseBins; ++i)
    {
        residualPulse[(size_t) i] = clampD (pulse[(size_t) i] / pulseRms, 0.45, 1.8);
        normSq += residualPulse[(size_t) i] * residualPulse[(size_t) i];
    }
    const double normPulseRms = normSq > 1e-24 ? std::sqrt (normSq / (double) pulseBins) : 1.0;
    for (double& v : residualPulse) v /= normPulseRms;

    // Serialize compact JSON
    std::string j;
    j.reserve ((size_t) frameCount * 8192);
    j += "{\"version\":\"donor-body-v3\"";
    j += ",\"eventStartSec\":";          appendNum (j, (double) (selected.start - req.start) / req.sampleRate);
    j += ",\"eventDurationSec\":";       appendNum (j, (double) selected.length / req.sampleRate);
    j += ",\"selectedStartSample\":";    j += std::to_string (selected.start);
    j += ",\"selectedLengthSamples\":";  j += std::to_string (selected.length);
    j += ",\"frameHopSec\":";            appendNum (j, hop / req.sampleRate);
    j += ",\"referenceHz\":";            appendNum (j, referenceHz);
    j += ",\"voicedFrameRatio\":";       appendNum (j, voicedFrameRatio);
    j += ",\"detectedEventCount\":";     j += std::to_string (selected.count);
    j += ",\"sourceChannelIndex\":";     j += std::to_string (sourceChannelIndex);
    j += ",\"sourceRms\":";              appendNum (j, sourceRms);
    j += ",\"unexplainedEnergyRatio\":"; appendNum (j, unexplainedEnergyRatio);
    j += ",\"formantMinHz\":";           appendNum (j, kFormantMinHz);
    j += ",\"formantMaxHz\":";           appendNum (j, formantMaxHz);
    j += ",\"formantBandCount\":";       j += std::to_string (formantBands);
    j += ",\"meanPitchConfidence\":";    appendNum (j, meanPitchConfidence);
    j += ",\"voiceIdentityConfidence\":";appendNum (j, voiceIdentityConfidence);
    j += ",\"meanHarmonicAlignment\":";  appendNum (j, meanHarmonicAlignment);
    j += ",\"analysisRevision\":";       j += req.hiRes ? "\"donor-f347-observed-entry-hires-cpp20\"" : "\"donor-f347-observed-entry\"";
    j += ",\"partialCapacity\":";        j += std::to_string (partialCount);
    j += ",\"registerPolicy\":\"resonance\"";
    j += ",\"hiResDesktop\":";           j += req.hiRes ? "true" : "false";
    j += ",\"nativeEngine\":\"cpp20-multicore\"";
    j += ",\"residualPulse\":";          appendNumArray (j, residualPulse);
    j += ",\"frames\":[";
    for (int fi = 0; fi < frameCount; ++fi)
    {
        if (fi) j.push_back (',');
        const auto& f = frames[(size_t) fi];
        j += "{\"timeSec\":";           appendNum (j, f.timeSec);
        j += ",\"f0Hz\":";              appendNum (j, f.f0Hz);
        j += ",\"pitchConfidence\":";   appendNum (j, f.pitchConfidence);
        j += ",\"relativeLevel\":";     appendNum (j, f.level);
        j += ",\"aperiodicity\":";      appendNum (j, f.aperiodicity);
        j += ",\"harmonicAmplitudes\":";appendNumArray (j, f.harmonicAmplitudes);
        j += ",\"harmonicPhases\":";    appendNumArray (j, f.harmonicPhases);
        j += ",\"noiseBands\":";        appendNumArray (j, f.noiseBands);
        j += ",\"formantEnvelope\":";   appendNumArray (j, f.formantEnvelope);
        j += ",\"residualSpectrum\":";  appendNumArray (j, f.residualSpectrum);
        j += ",\"spectralPeaks\":[";
        for (size_t pi = 0; pi < f.spectralPeaks.size(); ++pi)
        {
            if (pi) j.push_back (',');
            j += "{\"hz\":";            appendNum (j, f.spectralPeaks[pi].hz);
            j += ",\"amplitude\":";     appendNum (j, f.spectralPeaks[pi].amplitude);
            j.push_back ('}');
        }
        j += "]}";
    }
    j += "]}";

    res.json        = std::move (j);
    res.frameCount  = frameCount;
    res.referenceHz = referenceHz;
    res.ok          = true;
    return res;
}

} // namespace xg
