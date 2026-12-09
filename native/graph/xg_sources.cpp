// Scheduled sources (Blink's AudioScheduledSourceHandler), GainNode, OscillatorNode with band-limited PeriodicWave
// tables (Blink's PeriodicWaveHandler and the x86 oscillator kernels), ConstantSourceNode.
#include "xg_nodes.h"
#include <complex>
#include <mutex>
#include <numbers>

namespace xg
{
// ------------------------------------------------------------------ scheduling

size_t timeToSampleFrameUp (double time, double sr)
{
    double f = std::round (time * sr * 1024.0) / 1024.0;
    f = std::ceil (f);
    return f >= 1.8e19 ? (size_t) -1 : (size_t) f;
}

void ScheduledSource::start (double when, double, double, bool)
{
    if (state != State::Unscheduled || ! (when >= 0)) return;
    startTime = std::max (when, currentTime());
    state = State::Scheduled;
    ctx.startedSource (this);
}

void ScheduledSource::stop (double when)
{
    if (state == State::Unscheduled || ! (when >= 0)) return;
    endTime = std::max (0.0, when);
}

void ScheduledSource::finish()
{
    if (state == State::Finished) return;
    state = State::Finished;
    ctx.finishedSource (this);
    ctx.emit ({ OutEvent::Kind::Ended, id, {} });
}

void ScheduledSource::handleStoppable()
{
    if (endTime >= 0 && (state == State::Playing || state == State::Scheduled) && currentTime() >= endTime) finish();
}

ScheduledSource::Info ScheduledSource::updateSchedulingInfo (Bus& out)
{
    Info info;
    const double sr = sampleRate();
    const size_t qs = frame(), qe = qs + kQuantum;
    const size_t startFrame = timeToSampleFrameUp (startTime, sr);
    const size_t endFrame = endTime < 0 ? 0 : timeToSampleFrameUp (endTime, sr);
    if (endTime >= 0 && endFrame <= qs) finish();
    if (state == State::Unscheduled || state == State::Finished || startFrame >= qe)
    {
        out.zero();
        return info;
    }
    if (state == State::Scheduled)
    {
        state = State::Playing;
        info.startFrameOffset = startTime * sr - (double) startFrame;
    }
    info.offset = startFrame > qs ? startFrame - qs : 0;
    info.offset = std::min (info.offset, (size_t) kQuantum);
    info.frames = kQuantum - info.offset;
    if (! info.frames) { out.zero(); return info; }
    for (int c = 0; c < out.channels; ++c) std::fill (out.ch (c), out.ch (c) + info.offset, 0.0f);
    if (endTime >= 0 && endFrame >= qs && endFrame <= qe)
    {
        if (endFrame < qe)
        {
            const size_t zs = endFrame - qs, nz = kQuantum - zs;
            info.frames = nz > info.frames ? 0 : info.frames - nz;
            for (int c = 0; c < out.channels; ++c) std::fill (out.ch (c) + zs, out.ch (c) + kQuantum, 0.0f);
        }
        finish();
    }
    return info;
}

// ------------------------------------------------------------------ gain

GainNode::GainNode (Context& c) : Node (c, 1, 1)
{
    type = "gain";
    gain = &addParam (std::make_unique<Param> ("gain", 1.0f, -3.4028235e38f, 3.4028235e38f, true));
}

void GainNode::process()
{
    Bus& out = outputs[0];
    const Bus& in = inputBus[0];
    out.setChannels (in.channels);
    if (! inputConnected (0)) { out.zero(); return; }
    if (gain->isAudioRate() && gain->hasSampleAccurateValues (frame(), sampleRate()))
    {
        float g[kQuantum];
        gain->compute (g, kQuantum, frame(), sampleRate(), true, ctx.quantum);
        if (in.silent) { out.zero(); return; }
        for (int c = 0; c < in.channels; ++c)
        {
            const float* s = in.ch (c); float* d = out.ch (c);
            for (int i = 0; i < kQuantum; ++i) d[i] = s[i] * g[i];
        }
        out.silent = false;
    }
    else
    {
        const float g = gain->finalValue (frame(), sampleRate(), ctx.quantum);
        if (g == 0 || in.silent) { out.zero(); return; }
        for (int c = 0; c < in.channels; ++c)
        {
            const float* s = in.ch (c); float* d = out.ch (c);
            for (int i = 0; i < kQuantum; ++i) d[i] = s[i] * g;
        }
        out.silent = false;
    }
}

void GainNode::processParamsOnly()
{
    float g[kQuantum];
    gain->sampleAccurateValues (g, frame(), sampleRate(), ctx.quantum);
}

// ------------------------------------------------------------------ periodic wave

namespace
{
constexpr unsigned kOctaveBands = 3;
constexpr float kCentsPerOctave = 1200;
constexpr float kCentsPerRange = kCentsPerOctave / kOctaveBands;

unsigned waveSizeFor (float sr) { return sr <= 24000 ? 2048u : sr <= 88200 ? 4096u : 16384u; }

// inverse real DFT of a half spectrum (Σ a_k cos + b_k sin), double precision radix-2
void inverseHalfSpectrum (const std::vector<double>& a, const std::vector<double>& b, unsigned n, std::vector<double>& out)
{
    std::vector<std::complex<double>> x (n);
    for (unsigned k = 1; k < n / 2; ++k) x[k] = { a[k], -b[k] };
    // bit reversal
    for (unsigned i = 1, j = 0; i < n; ++i)
    {
        unsigned bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) std::swap (x[i], x[j]);
    }
    for (unsigned len = 2; len <= n; len <<= 1)
    {
        const double ang = 2 * std::numbers::pi / len;                       // +: inverse transform
        const std::complex<double> wl (std::cos (ang), std::sin (ang));
        for (unsigned i = 0; i < n; i += len)
        {
            std::complex<double> w (1, 0);
            for (unsigned j = 0; j < len / 2; ++j)
            {
                const auto u = x[i + j], v = x[i + j + len / 2] * w;
                x[i + j] = u + v; x[i + j + len / 2] = u - v;
                w *= wl;
            }
        }
    }
    out.resize (n);
    for (unsigned i = 0; i < n; ++i) out[i] = x[i].real();
}
}

std::shared_ptr<PeriodicWaveTables> PeriodicWaveTables::create (float sr, const std::vector<float>& real,
                                                                const std::vector<float>& imag, bool disableNormalization)
{
    auto w = std::make_shared<PeriodicWaveTables>();
    w->size = waveSizeFor (sr);
    w->ranges = (unsigned) std::lround (kOctaveBands * std::log2 ((float) w->size));
    w->lowestFundamental = sr / (float) w->size;
    w->rateScale = (float) w->size / sr;
    const unsigned half = w->size / 2;
    const unsigned components = std::min ((unsigned) std::min (real.size(), imag.size()), half);
    // Blink's tables are the inverse FFT of (N·a, −N·b) with FFTFrame's scaling, which equals 2·Σ(a cos + b sin);
    // then ×0.5 unless normalised to the peak of the first table.
    float scale = 0.5f;
    std::vector<double> a (half, 0.0), b (half, 0.0), x;
    w->tables.resize (w->ranges);
    for (unsigned r = 0; r < w->ranges; ++r)
    {
        const float centsToCull = (float) r * kCentsPerRange;
        const float cullingScale = (float) std::pow (2, -centsToCull / kCentsPerOctave);
        const unsigned partials = (unsigned) (cullingScale * (float) half);
        std::fill (a.begin(), a.end(), 0.0); std::fill (b.begin(), b.end(), 0.0);
        const unsigned lim = std::min (components, partials + 1);
        for (unsigned k = 1; k < lim; ++k) { a[k] = (double) ((float) w->size * real[k]); b[k] = (double) ((float) w->size * imag[k]); }
        inverseHalfSpectrum (a, b, w->size, x);
        auto& t = w->tables[r];
        t.resize (w->size);
        for (unsigned i = 0; i < w->size; ++i) t[i] = (float) (2.0 * x[i] / (double) w->size);
        if (! disableNormalization && r == 0)
        {
            float m = 0;
            for (float v : t) m = std::max (m, std::fabs (v));
            if (m != 0) scale = 1.0f / m;
        }
        for (float& v : t) v *= scale;
    }
    return w;
}

std::shared_ptr<const PeriodicWaveTables> PeriodicWaveTables::basic (float sr, int shape)
{
    static std::mutex m;
    static std::map<std::pair<int, int>, std::shared_ptr<const PeriodicWaveTables>> cache;
    std::lock_guard<std::mutex> lock (m);
    auto key = std::make_pair ((int) sr, shape);
    if (auto it = cache.find (key); it != cache.end()) return it->second;
    const unsigned half = waveSizeFor (sr) / 2;
    std::vector<float> real (half, 0.0f), imag (half, 0.0f);
    for (unsigned n = 1; n < half; ++n)
    {
        const float pf = 2 / ((float) n * std::numbers::pi_v<float>);
        float b = 0;
        switch (shape)
        {
            case 0: b = n == 1 ? 1.0f : 0.0f; break;                                         // sine
            case 1: b = (n & 1) ? 2 * pf : 0; break;                                         // square
            case 2: b = pf * ((n & 1) ? 1 : -1); break;                                       // sawtooth
            case 3: b = (n & 1) ? 2 * (pf * pf) * ((((n - 1) >> 1) & 1) ? -1 : 1) : 0; break; // triangle
        }
        imag[n] = b;
    }
    auto w = create (sr, real, imag, false);
    cache[key] = w;
    return w;
}

void PeriodicWaveTables::prewarm (float sr)
{
    for (int shape = 0; shape < 4; ++shape)
        (void) basic (sr, shape);
}

void PeriodicWaveTables::waveData (float f, const float*& lower, const float*& higher, float& factor) const
{
    f = std::fabs (f);
    const float ratio = f > 0 ? f / lowestFundamental : 0.5f;
    const float cents = std::log2 (ratio) * kCentsPerOctave;
    const float range = std::clamp (1 + cents / kCentsPerRange, 0.0f, (float) (ranges - 1));
    const unsigned i1 = (unsigned) range;
    const unsigned i2 = i1 < ranges - 1 ? i1 + 1 : i1;
    lower = tables[i2].data();
    higher = tables[i1].data();
    factor = range - (float) i1;
}

void PeriodicWaveTables::waveData4 (const float* f, const float** lower, const float** higher, float* factor) const
{
    // x86 path of Blink: ratio and pitch range with float division
    for (int k = 0; k < 4; ++k)
    {
        const float fr = std::fabs (f[k]);
        const float ratio = fr > 0 ? fr / lowestFundamental : 0.5f;
        const float cents = std::log2 (ratio) * kCentsPerOctave;
        float range = 1.0f + cents / kCentsPerRange;
        range = std::min (std::max (range, 0.0f), (float) (ranges - 1));
        const int i1 = (int) range;
        const int i2 = (int) std::min ((float) (i1 + 1), (float) (ranges - 1));
        factor[k] = range - (float) i1;
        lower[k] = tables[(size_t) i2].data();
        higher[k] = tables[(size_t) i1].data();
    }
}

// ------------------------------------------------------------------ oscillator

namespace
{
constexpr float kInterpolate2Point = 0.3f;
constexpr float kInterpolate3Point = 0.16f;

float doInterpolation (double vri, float incr, unsigned mask, float tableFactor, const float* lower, const float* higher)
{
    double sl = 0, sh = 0;
    unsigned r0 = (unsigned) vri;
    if (incr >= kInterpolate2Point)
    {
        const double f = (double) ((float) vri - (float) r0);
        unsigned r2 = (r0 + 1) & mask;
        r0 &= mask;
        sh = (1 - f) * higher[r0] + f * higher[r2];
        sl = (1 - f) * lower[r0] + f * lower[r2];
    }
    else if (incr >= kInterpolate3Point)
    {
        unsigned ri[3];
        for (int k = -1; k <= 1; ++k) ri[k + 1] = (r0 + (unsigned) k) & mask;
        const double t = vri - r0;
        const double a[3] = { 0.5 * t * (t - 1), 1 - t * t, 0.5 * t * (t + 1) };
        for (int k = 0; k < 3; ++k) { sl += a[k] * lower[ri[k]]; sh += a[k] * higher[ri[k]]; }
    }
    else
    {
        unsigned ri[5];
        for (int k = -2; k <= 2; ++k) ri[k + 2] = (r0 + (unsigned) k) & mask;
        const double t = vri - r0, t2 = t * t;
        const double a[5] = { t * (t2 - 1) * (t - 2) / 24, -t * (t - 1) * (t2 - 4) / 6, (t2 - 1) * (t2 - 4) / 4,
                              -t * (t + 1) * (t2 - 4) / 6, t * (t2 - 1) * (t + 2) / 24 };
        for (int k = 0; k < 5; ++k) { sl += a[k] * lower[ri[k]]; sh += a[k] * higher[ri[k]]; }
    }
    return (1 - tableFactor) * (float) sh + tableFactor * (float) sl;
}

inline float wrapF (float x, float size, float inv)
{
    const float r = x * inv;
    int f = (int) r;                                           // _mm_cvttps_epi32
    if (r < (float) f) f -= 1;
    return x - (float) f * size;
}

inline double wrapD (double x, double size, double inv)
{
    const double r = x * inv;
    int f = (int) r;
    if (r < (double) f) f -= 1;
    return x - (double) f * size;
}
}

OscillatorNode::OscillatorNode (Context& c) : ScheduledSource (c, 0, 1)
{
    type = "oscillator";
    frequency = &addParam (std::make_unique<Param> ("frequency", 440.0f, -(float) c.sampleRate / 2, (float) c.sampleRate / 2, true));
    detune = &addParam (std::make_unique<Param> ("detune", 0.0f, -153600.0f, 153600.0f, true));
    wave = PeriodicWaveTables::basic ((float) c.sampleRate, 0);
}

bool OscillatorNode::setProp (const std::string& name, Value& v)
{
    if (name == "type")
    {
        if (v.object)
        {
            wave = std::static_pointer_cast<const PeriodicWaveTables> (v.object);
            return true;
        }
        const int shape = v.str == "square" ? 1 : v.str == "sawtooth" ? 2 : v.str == "triangle" ? 3 : v.str == "sine" ? 0 : -1;
        if (shape >= 0) wave = PeriodicWaveTables::basic ((float) sampleRate(), shape);
        return true;
    }
    if (name == "periodicWave")
    {
        if (auto w = ctx.wave ((int) v.num)) wave = w;
        return true;
    }
    return Node::setProp (name, v);
}

bool OscillatorNode::phaseIncrements()
{
    bool sampleAccurate = false, freqChanges = false;
    float finalScale = wave->rateScale;
    if (frequency->isAudioRate() && frequency->hasSampleAccurateValues (frame(), sampleRate()))
    {
        sampleAccurate = freqChanges = true;
        frequency->compute (incs, kQuantum, frame(), sampleRate(), true, ctx.quantum);
    }
    else
    {
        kFrequency = frequency->finalValue (frame(), sampleRate(), ctx.quantum);
        finalScale *= kFrequency;
    }

    if (detune->isAudioRate() && detune->hasSampleAccurateValues (frame(), sampleRate()))
    {
        sampleAccurate = true;
        float* dv = freqChanges ? detunes : incs;
        detune->compute (dv, kQuantum, frame(), sampleRate(), true, ctx.quantum);
        const float k = (float) (1.0 / 1200);
        for (int i = 0; i < kQuantum; ++i) dv[i] = std::exp2 (dv[i] * k);
        if (freqChanges) for (int i = 0; i < kQuantum; ++i) incs[i] = dv[i] * incs[i];
    }
    else
    {
        kDetune = detune->finalValue (frame(), sampleRate(), ctx.quantum);
        finalScale *= std::exp2 (kDetune / 1200);
    }

    if (sampleAccurate)
    {
        const float nyq = (float) sampleRate() / 2;
        for (int i = 0; i < kQuantum; ++i)
        {
            float f = incs[i];
            f = std::isnan (f) ? nyq : std::clamp (f, -nyq, nyq);
            incs[i] = f * finalScale;
        }
    }
    return sampleAccurate;
}

void OscillatorNode::process()
{
    Bus& out = outputs[0];
    out.setChannels (1);
    if (! wave) { out.zero(); return; }
    const Info info = updateSchedulingInfo (out);
    if (! info.frames) { out.zero(); return; }

    const unsigned size = wave->size;
    const double inv = 1.0 / size;
    const unsigned mask = size - 1;
    double vri = virtualReadIndex;
    const float rateScale = wave->rateScale;
    const bool sampleAccurate = phaseIncrements();
    float frequencyValue = 0;
    if (! sampleAccurate)
    {
        frequencyValue = kFrequency;                           // Blink calls FinalValue() again: same quantum, same value
        frequencyValue *= std::exp2 (kDetune / 1200);
        const float nyq = (float) sampleRate() / 2;
        frequencyValue = std::isnan (frequencyValue) ? nyq : std::clamp (frequencyValue, -nyq, nyq);
    }
    size_t di = info.offset;
    unsigned n = (unsigned) info.frames;
    if (info.startFrameOffset > 0)
    {
        ++di; --n;
        vri += (1 - info.startFrameOffset) * frequencyValue * rateScale;
    }
    else if (info.startFrameOffset < 0)
        vri = -info.startFrameOffset * frequencyValue * rateScale;

    float* dst = out.ch (0) + di;
    if (sampleAccurate)
    {
        // ProcessARateVector + ProcessARateScalar
        const float invRate = 1 / rateScale;
        unsigned k = 0;
        const unsigned loops = n / 4;
        const float* inc = incs;                               // Blink indexes the increments from 0, not from `di`
        for (unsigned l = 0; l < loops; ++l, k += 4)
        {
            bool big = true;
            float fr[4];
            for (int m = 0; m < 4; ++m) { big = big && std::fabs (inc[k + (unsigned) m]) >= kInterpolate2Point; fr[m] = invRate * inc[k + (unsigned) m]; }
            const float* lo[4]; const float* hi[4]; float tf[4];
            wave->waveData4 (fr, lo, hi, tf);
            if (big)
            {
                double sum[4];
                sum[0] = inc[k];
                for (int m = 1; m < 4; ++m) sum[m] = sum[m - 1] + inc[k + (unsigned) m];
                double ri[4] = { vri, vri + sum[0], vri + sum[1], vri + sum[2] };
                for (double& r : ri) r = wrapD (r, size, inv);
                for (int m = 0; m < 4; ++m)
                {
                    unsigned r0 = (unsigned) (int) ri[m];
                    const float fac = (float) ri[m] - (float) (int) r0;
                    unsigned r1 = (r0 + 1) & mask;
                    r0 &= mask;
                    const float sh = hi[m][r0] + fac * (hi[m][r1] - hi[m][r0]);
                    const float sl = lo[m][r0] + fac * (lo[m][r1] - lo[m][r0]);
                    dst[k + (unsigned) m] = sh + tf[m] * (sl - sh);
                }
                vri += sum[3];
                vri -= std::floor (vri * inv) * size;
            }
            else
                for (int m = 0; m < 4; ++m)
                {
                    dst[k + (unsigned) m] = doInterpolation (vri, std::fabs (inc[k + (unsigned) m]), mask, tf[m], lo[m], hi[m]);
                    vri += inc[k + (unsigned) m];
                    vri -= std::floor (vri * inv) * size;
                }
        }
        for (unsigned m = k; m < n; ++m)
        {
            const float incr = inc[m];
            const float* lo; const float* hi; float tf;
            wave->waveData (invRate * incr, lo, hi, tf);
            dst[m] = doInterpolation (vri, std::fabs (incr), mask, tf, lo, hi);
            vri += incr;
            vri -= std::floor (vri * inv) * size;
        }
    }
    else
    {
        const float* lo; const float* hi; float tf;
        wave->waveData (frequencyValue, lo, hi, tf);
        const float incr = frequencyValue * rateScale;
        if (incr >= kInterpolate2Point)
        {
            // ProcessKRateVector (SSE2: float virtual index) then the scalar tail
            const float fsize = (float) size, finv = 1.0f / (float) size;
            float v[4] = { (float) vri, (float) (vri + incr), (float) (vri + 2 * incr), (float) (vri + 3 * incr) };
            for (float& x : v) x = wrapF (x, fsize, finv);
            const float vinc = 4 * incr;
            unsigned k = 0;
            for (unsigned l = 0; l < n / 4; ++l, k += 4)
            {
                for (int m = 0; m < 4; ++m)
                {
                    const unsigned r0 = (unsigned) (int) v[m] & mask, r1 = (r0 + 1) & mask;
                    const float fac = v[m] - (float) (int) ((unsigned) (int) v[m] & mask);
                    const float sh = hi[r0] + fac * (hi[r1] - hi[r0]);
                    const float sl = lo[r0] + fac * (lo[r1] - lo[r0]);
                    dst[k + (unsigned) m] = sh + tf * (sl - sh);
                }
                for (float& x : v) x = wrapF (x + vinc, fsize, finv);
            }
            double vi = vri + (double) k * incr;
            vi -= std::floor (vi * inv) * size;
            for (unsigned m = k; m < n; ++m)
            {
                unsigned r0 = (unsigned) vi;
                const float fac = (float) vi - (float) r0;
                r0 &= mask;
                const unsigned r1 = (r0 + 1) & mask;
                const float sh = hi[r0] + fac * (hi[r1] - hi[r0]);
                const float sl = lo[r0] + fac * (lo[r1] - lo[r0]);
                dst[m] = sh + tf * (sl - sh);
                vi += incr;
                vi -= std::floor (vi * inv) * size;
            }
            vri += (double) n * incr;
            vri -= std::floor (vri * inv) * size;
        }
        else
            for (unsigned m = 0; m < n; ++m)
            {
                dst[m] = doInterpolation (vri, std::fabs (incr), mask, tf, lo, hi);
                vri += incr;
                vri -= std::floor (vri * inv) * size;
            }
    }
    virtualReadIndex = vri;
    out.silent = false;
}

// ------------------------------------------------------------------ constant source

ConstantSourceNode::ConstantSourceNode (Context& c) : ScheduledSource (c, 0, 1)
{
    type = "constant";
    offset = &addParam (std::make_unique<Param> ("offset", 1.0f, -3.4028235e38f, 3.4028235e38f, true));
}

void ConstantSourceNode::process()
{
    Bus& out = outputs[0];
    out.setChannels (1);
    const Info info = updateSchedulingInfo (out);
    if (! info.frames) { out.zero(); return; }
    float* d = out.ch (0);
    if (offset->isAudioRate() && offset->hasSampleAccurateValues (frame(), sampleRate()))
    {
        float v[kQuantum];
        offset->compute (v, kQuantum, frame(), sampleRate(), true, ctx.quantum);
        for (size_t i = info.offset; i < info.offset + info.frames; ++i) d[i] = v[i];
    }
    else
    {
        const float v = offset->finalValue (frame(), sampleRate(), ctx.quantum);
        for (size_t i = info.offset; i < info.offset + info.frames; ++i) d[i] = v;
    }
    out.silent = false;
}
}
