// BiquadFilterNode (Blink's BiquadFilterHandler + platform/audio/biquad.cc), DelayNode (DelayHandler + delay.cc with
// the x86 a-rate kernel), StereoPannerNode (stereo_panner.cc), WaveShaperNode with Blink's 2×/4× oversampling.
#include "xg_nodes.h"
#include <complex>
#include <limits>
#include <numbers>

namespace xg
{
namespace
{
constexpr double kPi = std::numbers::pi;

inline double flushDenormal (double x) { return std::fabs (x) < (double) std::numeric_limits<float>::min() ? 0.0 : x; }
inline double pow10f (double x) { return (double) std::exp ((float) (x * std::numbers::ln10)); }   // fdlibm::expf
}

// ------------------------------------------------------------------ biquad

BiquadFilterNode::BiquadFilterNode (Context& c) : Node (c, 1, 1)
{
    Node::type = "biquad";
    const float nyq = (float) c.sampleRate / 2;
    frequency = &addParam (std::make_unique<Param> ("frequency", 350.0f, 0.0f, nyq, true));
    Q = &addParam (std::make_unique<Param> ("Q", 1.0f, -3.4028235e38f, 3.4028235e38f, true));
    // gain's upper bound: 40·log10(FLT_MAX)
    gain = &addParam (std::make_unique<Param> ("gain", 0.0f, -3.4028235e38f, 1541.27f, true));
    detune = &addParam (std::make_unique<Param> ("detune", 0.0f, -153600.0f, 153600.0f, true));
    state.reserve (2);
    state.resize (1);
    for (int i = 0; i < kQuantum; ++i) { cf.b0[i] = 1; cf.b1[i] = cf.b2[i] = cf.a1[i] = cf.a2[i] = 0; }
}

bool BiquadFilterNode::setProp (const std::string& name, Value& v)
{
    if (name == "type")
    {
        static const std::pair<const char*, Type> names[] = {
            { "lowpass", Type::Lowpass }, { "highpass", Type::Highpass }, { "bandpass", Type::Bandpass },
            { "lowshelf", Type::Lowshelf }, { "highshelf", Type::Highshelf }, { "peaking", Type::Peaking },
            { "notch", Type::Notch }, { "allpass", Type::Allpass } };
        for (auto& [n, t] : names)
            if (v.str == n && t != filterType)
            {
                filterType = t;
                for (auto& s : state) s = {};                  // SetType resets the filter memory
                justReset = true;
            }
        return true;
    }
    return Node::setProp (name, v);
}

void BiquadFilterNode::setParams (int i, double f, double q, double g)
{
    auto set = [&] (double b0, double b1, double b2, double a0, double a1, double a2)
    {
        const double ia = 1 / a0;
        cf.b0[i] = b0 * ia; cf.b1[i] = b1 * ia; cf.b2[i] = b2 * ia; cf.a1[i] = a1 * ia; cf.a2[i] = a2 * ia;
    };
    switch (filterType)
    {
        case Type::Lowpass:
        {
            f = std::clamp (f, 0.0, 1.0);
            if (f == 1) set (1, 0, 0, 1, 0, 0);
            else if (f > 0)
            {
                const double res = pow10f (q / 20);
                const double th = kPi * f, alpha = std::sin (th) / (2 * res), cw = std::cos (th), beta = (1 - cw) / 2;
                set (beta, 2 * beta, beta, 1 + alpha, -2 * cw, 1 - alpha);
            }
            else set (0, 0, 0, 1, 0, 0);
            break;
        }
        case Type::Highpass:
        {
            f = std::clamp (f, 0.0, 1.0);
            if (f == 1) set (0, 0, 0, 1, 0, 0);
            else if (f > 0)
            {
                const double res = pow10f (q / 20);
                const double th = kPi * f, alpha = std::sin (th) / (2 * res), cw = std::cos (th), beta = (1 + cw) / 2;
                set (beta, -2 * beta, beta, 1 + alpha, -2 * cw, 1 - alpha);
            }
            else set (1, 0, 0, 1, 0, 0);
            break;
        }
        case Type::Lowshelf:
        case Type::Highshelf:
        {
            f = std::clamp (f, 0.0, 1.0);
            const double a = pow10f (g / 40);
            const bool low = filterType == Type::Lowshelf;
            if (f == 1) { if (low) set (a * a, 0, 0, 1, 0, 0); else set (1, 0, 0, 1, 0, 0); }
            else if (f > 0)
            {
                const double w0 = kPi * f, s = 1;
                const double alpha = 0.5 * std::sin (w0) * std::sqrt ((a + 1 / a) * (1 / s - 1) + 2);
                const double k = std::cos (w0), k2 = 2 * std::sqrt (a) * alpha, ap = a + 1, am = a - 1;
                if (low)
                    set (a * (ap - am * k + k2), 2 * a * (am - ap * k), a * (ap - am * k - k2),
                         ap + am * k + k2, -2 * (am + ap * k), ap + am * k - k2);
                else
                    set (a * (ap + am * k + k2), -2 * a * (am + ap * k), a * (ap + am * k - k2),
                         ap - am * k + k2, 2 * (am - ap * k), ap - am * k - k2);
            }
            else { if (low) set (1, 0, 0, 1, 0, 0); else set (a * a, 0, 0, 1, 0, 0); }
            break;
        }
        case Type::Peaking:
        {
            f = std::clamp (f, 0.0, 1.0);
            q = std::max (0.0, q);
            const double a = pow10f (g / 40);
            if (f > 0 && f < 1)
            {
                if (q > 0)
                {
                    const double w0 = kPi * f, alpha = std::sin (w0) / (2 * q), k = std::cos (w0);
                    set (1 + alpha * a, -2 * k, 1 - alpha * a, 1 + alpha / a, -2 * k, 1 - alpha / a);
                }
                else set (a * a, 0, 0, 1, 0, 0);
            }
            else set (1, 0, 0, 1, 0, 0);
            break;
        }
        case Type::Allpass:
        case Type::Notch:
        {
            f = std::clamp (f, 0.0, 1.0);
            q = std::max (0.0, q);
            const bool ap = filterType == Type::Allpass;
            if (f > 0 && f < 1)
            {
                if (q > 0)
                {
                    const double w0 = kPi * f, alpha = std::sin (w0) / (2 * q), k = std::cos (w0);
                    if (ap) set (1 - alpha, -2 * k, 1 + alpha, 1 + alpha, -2 * k, 1 - alpha);
                    else set (1, -2 * k, 1, 1 + alpha, -2 * k, 1 - alpha);
                }
                else if (ap) set (-1, 0, 0, 1, 0, 0);
                else set (0, 0, 0, 1, 0, 0);
            }
            else set (1, 0, 0, 1, 0, 0);
            break;
        }
        case Type::Bandpass:
        {
            f = std::max (0.0, f);
            q = std::max (0.0, q);
            if (f > 0 && f < 1)
            {
                const double w0 = kPi * f;
                if (q > 0)
                {
                    const double alpha = std::sin (w0) / (2 * q), k = std::cos (w0);
                    set (alpha, 0, -alpha, 1 + alpha, -2 * k, 1 - alpha);
                }
                else set (1, 0, 0, 1, 0, 0);
            }
            else set (0, 0, 0, 1, 0, 0);
            break;
        }
    }
}

namespace
{
double repeatedRootResponse (double n, double c1, double c2, double r, double logEps)
{
    return (n - 2) * std::log (std::fabs (r)) + std::log (std::fabs (c1 * (n + 1) * r * r + c2)) - logEps;
}

double rootFinder (double low, double high, double fLow, double fHigh, double logEps, double c1, double c2, double r)
{
    int side = 0;
    double root = 0;
    for (int it = 0; it < 10; ++it)
    {
        root = (fLow * high - fHigh * low) / (fLow - fHigh);
        if (std::fabs (high - low) < 0.5 * std::fabs (high + low)) break;
        const double fr = repeatedRootResponse (root, c1, c2, r, logEps);
        if (fr * fHigh > 0) { high = root; fHigh = fr; side = -1; }
        else if (fLow * fr > 0) { low = root; fLow = fr; if (side == 1) fHigh /= 2; side = 1; }
        else break;
    }
    return root;
}
}

double BiquadFilterNode::tailFrame (int i, double maxFrame) const
{
    constexpr double kMaxTailAmplitude = 1 / 32768.0;
    const double a1 = cf.a1[i], a2 = cf.a2[i], b0 = cf.b0[i], b1 = cf.b1[i], b2 = cf.b2[i];
    if (! std::isfinite (a1) || ! std::isfinite (a2) || ! std::isfinite (b0) || ! std::isfinite (b1) || ! std::isfinite (b2))
        return 0;
    double tf = 0;
    const double discrim = a1 * a1 - 4 * a2;
    if (discrim > 0)
    {
        const double rp = (-a1 + std::sqrt (discrim)) / 2, rm = (-a1 - std::sqrt (discrim)) / 2;
        const double r1 = std::fabs (rp) >= std::fabs (rm) ? rp : rm, r2 = a2 / r1;
        const double c1 = (b0 * r1 * r1 + b1 * r1 + b2) / (r2 - r1), c2 = (b0 * r2 * r2 + b1 * r2 + b2) / (r2 - r1);
        tf = std::max (0.0, 1 + std::log (kMaxTailAmplitude / (std::fabs (c1) + std::fabs (c2))) / std::log (std::fabs (r1)));
    }
    else if (discrim < 0)
    {
        const double x = -a1 / 2, y = std::sqrt (-discrim) / 2;
        const std::complex<double> r1 (x, y), r2 (x, -y);
        const double r = std::hypot (x, y);
        if (r == 1) tf = maxFrame;
        else
        {
            const double c1 = std::abs ((b0 * r1 * r1 + b1 * r1 + b2) / (r2 - r1));
            const double c2 = std::abs ((b0 * r2 * r2 + b1 * r2 + b2) / (r2 - r1));
            tf = 1 + std::log (kMaxTailAmplitude / (c1 + c2)) / std::log (r);
            if (c1 == 0 && c2 == 0) tf = 0;
        }
    }
    else
    {
        const double r = -a1 / 2;
        if (r == 0) tf = 2;
        else if (std::fabs (r) >= 1) tf = std::numeric_limits<double>::infinity();
        else
        {
            const double c1 = (b0 * r * r + b1 * r + b2) / (r * r), c2 = b1 * r + 2 * b2;
            if (c1 == 0 && c2 == 0) tf = 0;
            else
            {
                const double logR = std::log (std::fabs (r));
                const double low = std::clamp (-(1 + logR) / logR, 1.0, maxFrame - 1), high = maxFrame;
                const double logEps = std::log (kMaxTailAmplitude);
                const double fLow = repeatedRootResponse (low, c1, c2, r, logEps), fHigh = repeatedRootResponse (high, c1, c2, r, logEps);
                if (fLow <= 0) tf = 0;
                else if (fHigh >= 0) tf = high;
                else tf = rootFinder (low, high, fLow, fHigh, logEps, c1, c2, r);
            }
        }
    }
    return tf;
}

void BiquadFilterNode::processParamsOnly()
{
    float t[kQuantum];
    frequency->sampleAccurateValues (t, frame(), sampleRate(), ctx.quantum);
    Q->sampleAccurateValues (t, frame(), sampleRate(), ctx.quantum);
    gain->sampleAccurateValues (t, frame(), sampleRate(), ctx.quantum);
    detune->sampleAccurateValues (t, frame(), sampleRate(), ctx.quantum);
}

void BiquadFilterNode::process()
{
    const Bus& in = inputBus[0];
    Bus& out = outputs[0];
    if ((int) state.size() != in.channels)                     // CheckNumberOfChannelsForInput: re-initialise
    {
        state.assign ((size_t) in.channels, {});
        justReset = true;
    }
    out.setChannels (in.channels);
    const double sr = sampleRate(), nyq = 0.5 * sr;
    constexpr double kMaxTailTime = 30.0;
    auto normalize = [nyq] (float f, float d) { const double n = f / nyq; return d ? n * std::exp2 (d / 1200) : n; };

    bool dirty = false, sa = false, audioRate = false;
    const size_t fr = frame();
    if (frequency->hasSampleAccurateValues (fr, sr) || Q->hasSampleAccurateValues (fr, sr)
        || gain->hasSampleAccurateValues (fr, sr) || detune->hasSampleAccurateValues (fr, sr))
    {
        dirty = sa = true;
        audioRate = frequency->isAudioRate() || Q->isAudioRate() || gain->isAudioRate() || detune->isAudioRate();
    }
    else if (justReset)
    {
        prevF = prevQ = prevG = prevD = std::numeric_limits<float>::quiet_NaN();
        dirty = true;
        justReset = false;
    }
    else
    {
        const float f = frequency->finalValue (fr, sr, ctx.quantum), q = Q->finalValue (fr, sr, ctx.quantum);
        const float g = gain->finalValue (fr, sr, ctx.quantum), d = detune->finalValue (fr, sr, ctx.quantum);
        if (prevF != f || prevQ != q || prevG != g || prevD != d)
        {
            dirty = true;
            prevF = f; prevQ = q; prevG = g; prevD = d;
        }
    }
    if (dirty)
    {
        if (sa && audioRate)
        {
            frequency->sampleAccurateValues (fv, fr, sr, ctx.quantum);
            Q->sampleAccurateValues (qv, fr, sr, ctx.quantum);
            gain->sampleAccurateValues (gv, fr, sr, ctx.quantum);
            detune->sampleAccurateValues (dv, fr, sr, ctx.quantum);
            auto constant = [] (const float* v) { for (int i = 1; i < kQuantum; ++i) if (v[i] != v[0]) return false; return true; };
            const bool isConstant = constant (fv) && constant (qv) && constant (gv) && constant (dv);
            const int needed = isConstant ? 1 : kQuantum;
            sampleAccurate = needed > 1;
            for (int k = 0; k < needed; ++k) setParams (k, normalize (fv[k], dv[k]), qv[k], gv[k]);
            tail = std::clamp (tailFrame (needed - 1, kMaxTailTime * sr) / sr, 0.0, kMaxTailTime);
        }
        else
        {
            fv[0] = frequency->finalValue (fr, sr, ctx.quantum);
            qv[0] = Q->finalValue (fr, sr, ctx.quantum);
            gv[0] = gain->finalValue (fr, sr, ctx.quantum);
            dv[0] = detune->finalValue (fr, sr, ctx.quantum);
            sampleAccurate = false;
            setParams (0, normalize (fv[0], dv[0]), qv[0], gv[0]);
            tail = std::clamp (tailFrame (0, kMaxTailTime * sr) / sr, 0.0, kMaxTailTime);
        }
    }
    if (in.silent)
    {
        bool stateZero = true;
        for (int ch = 0; ch < in.channels; ++ch)
        {
            const auto& s = state[(size_t) ch];
            if (s.x1 != 0.0 || s.x2 != 0.0 || s.y1 != 0.0 || s.y2 != 0.0) { stateZero = false; break; }
        }
        if (stateZero) { out.zero(); return; }
    }
    for (int ch = 0; ch < in.channels; ++ch)
    {
        const float* src = in.ch (ch);
        float* dst = out.ch (ch);
        auto& s = state[(size_t) ch];
        double x1 = s.x1, x2 = s.x2, y1 = s.y1, y2 = s.y2;
        if (sampleAccurate)
            for (int k = 0; k < kQuantum; ++k)
            {
                const float x = src[k];
                const float y = (float) (cf.b0[k] * x + cf.b1[k] * x1 + cf.b2[k] * x2 - cf.a1[k] * y1 - cf.a2[k] * y2);
                dst[k] = y;
                x2 = x1; x1 = x; y2 = y1; y1 = y;
            }
        else
        {
            const double b0 = cf.b0[0], b1 = cf.b1[0], b2 = cf.b2[0], a1 = cf.a1[0], a2 = cf.a2[0];
            for (int k = 0; k < kQuantum; ++k)
            {
                const float x = src[k];
                const float y = (float) (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2);
                dst[k] = y;
                x2 = x1; x1 = x; y2 = y1; y1 = y;
            }
        }
        s.x1 = flushDenormal (x1); s.x2 = flushDenormal (x2); s.y1 = flushDenormal (y1); s.y2 = flushDenormal (y2);
    }
}

// ------------------------------------------------------------------ delay

DelayNode::DelayNode (Context& c, double maxDelayTime) : Node (c, 1, 1), maxDelay (maxDelayTime)
{
    type = "delay";
    delayTime = &addParam (std::make_unique<Param> ("delayTime", 0.0f, 0.0f, (float) maxDelayTime, true));
    // BufferLengthForDelay: one quantum + TimeToSampleFrame(max, sr, round up)
    double f = std::round (maxDelayTime * c.sampleRate * 1024.0) / 1024.0;
    length = (size_t) kQuantum + (size_t) std::ceil (f);
    // Pre-allocate stereo pool on the message thread so mono->stereo never allocates ~1 MB on the audio thread
    buffers.assign (2, std::vector<float> (length, 0.0f));
    activeChannels = 1;
    silentFrames = length;
}

void DelayNode::processParamsOnly()
{
    delayTime->sampleAccurateValues (times, frame(), sampleRate(), ctx.quantum);
}

void DelayNode::process()
{
    const Bus& in = inputBus[0];
    Bus& out = outputs[0];
    const int nch = in.channels;
    if (in.silent && silentFrames >= length && activeChannels == nch)
    {
        delayTime->sampleAccurateValues (times, frame(), sampleRate(), ctx.quantum);
        writeIndex = (writeIndex + (size_t) kQuantum) % length;
        out.setChannels (nch);
        out.zero();
        return;
    }
    if (in.silent) silentFrames = std::min (length, silentFrames + (size_t) kQuantum);
    else silentFrames = 0;
    if (activeChannels != nch)
    {
        // channel count changed: the history is carried over, mixed like a bus (Blink's CheckNumberOfChannelsForInput)
        const int oldCh = activeChannels;
        if ((int) buffers.size() < nch)
            buffers.resize ((size_t) nch, std::vector<float> (length, 0.0f));
        Bus a, b;
        a.setChannels (oldCh); b.setChannels (nch);
        for (size_t off = 0; off < length; off += kQuantum)
        {
            const size_t n = std::min ((size_t) kQuantum, length - off);
            for (int c = 0; c < oldCh; ++c) { std::fill (a.ch (c), a.ch (c) + kQuantum, 0.0f); std::copy_n (buffers[(size_t) c].data() + off, n, a.ch (c)); }
            a.silent = false;
            b.copyFrom (a, interpretation == Interp::Speakers);
            for (int c = 0; c < nch; ++c) std::copy_n (b.ch (c), n, buffers[(size_t) c].data() + off);
        }
        for (int c = nch; c < oldCh; ++c)
            std::fill (buffers[(size_t) c].begin(), buffers[(size_t) c].end(), 0.0f);
        activeChannels = nch;
    }
    out.setChannels (nch);
    const bool connected = inputConnected (0);
    const float sr = (float) sampleRate();
    const size_t len = length;
    if (delayTime->isAudioRate())
    {
        delayTime->sampleAccurateValues (times, frame(), sampleRate(), ctx.quantum);
        size_t newWrite = writeIndex;
        for (int c = 0; c < nch; ++c)
        {
            float* buf = buffers[(size_t) c].data();
            const float* src = in.ch (c);
            // CopyToCircularBuffer
            const size_t rem = len - writeIndex, first = std::min ((size_t) kQuantum, rem);
            for (size_t i = 0; i < first; ++i) buf[writeIndex + i] = connected ? src[i] : 0.0f;
            for (size_t i = first; i < (size_t) kQuantum; ++i) buf[i - rem] = connected ? src[i] : 0.0f;
            // x86 ProcessARateVector: float arithmetic, 4 at a time (128 = 32 × 4, no scalar tail)
            float* dst = out.ch (c);
            const float lenF = (float) len;
            const int lenI = (int) len;
            int w[4];
            for (int m = 0; m < 4; ++m) { w[m] = (int) writeIndex + m; if (! (w[m] < lenI)) w[m] -= lenI; }
            for (int k = 0; k < kQuantum; k += 4)
            {
                for (int m = 0; m < 4; ++m)
                {
                    const float rawDt = times[k + m];
                    const float dt = std::isfinite (rawDt) ? std::clamp (rawDt, 0.0f, (float) maxDelay) : 0.0f;
                    const float desired = dt * sr;
                    float rp = (float) w[m] + (lenF - desired);
                    if (rp >= lenF) rp -= lenF;
                    if (rp < 0.0f) rp = 0.0f;
                    int r1 = (int) rp;                         // _mm_cvttps_epi32
                    if (r1 < 0) r1 = 0;
                    else if (! (r1 < lenI)) r1 -= lenI;
                    if (r1 < 0 || r1 >= lenI) r1 = 0;
                    int r2 = r1 + 1;
                    if (! (r2 < lenI)) r2 -= lenI;
                    const float f = rp - (float) r1;
                    const float s1 = buf[r1], s2 = buf[r2];
                    dst[k + m] = s1 + f * (s2 - s1);
                    w[m] += 4;
                    if (! (w[m] < lenI)) w[m] -= lenI;
                }
            }
            newWrite = writeIndex + kQuantum;
            if (newWrite >= len) newWrite -= len;
        }
        writeIndex = newWrite;
    }
    else
    {
        const double desiredFrames0 = (double) delayTime->finalValue (frame(), sampleRate(), ctx.quantum) * sr;   // SetDelayTime
        double dtime = desiredFrames0 / sr;
        dtime = std::clamp (dtime, 0.0, maxDelay);
        const double desired = dtime * sr;
        size_t newWrite = writeIndex;
        for (int c = 0; c < nch; ++c)
        {
            float* buf = buffers[(size_t) c].data();
            const float* src = in.ch (c);
            float* dst = out.ch (c);
            size_t w = writeIndex;
            double rp = (double) w + (double) len - desired;
            if (rp >= (double) len) rp -= (double) len;
            const size_t r1 = (size_t) rp;
            const float f = (float) (rp - (double) r1);
            const size_t rem0 = len - writeIndex, first0 = std::min ((size_t) kQuantum, rem0);
            for (size_t i = 0; i < first0; ++i) buf[writeIndex + i] = connected ? src[i] : 0.0f;
            for (size_t i = first0; i < (size_t) kQuantum; ++i) buf[i - rem0] = connected ? src[i] : 0.0f;
            w += kQuantum;
            if (w >= len) w -= len;
            newWrite = w;
            for (size_t i = 0; i < (size_t) kQuantum; ++i) { size_t r = r1 + i; if (r >= len) r -= len; dst[i] = buf[r]; }
            if (f != 0)
            {
                const size_t r2 = (r1 + 1) % len;
                for (size_t i = 0; i < (size_t) kQuantum; ++i)
                {
                    size_t r = r2 + i; if (r >= len) r -= len;
                    const float t = buf[r] - dst[i];
                    dst[i] += t * f;
                }
            }
        }
        writeIndex = newWrite;
    }
}

// ------------------------------------------------------------------ stereo panner

StereoPannerNode::StereoPannerNode (Context& c) : Node (c, 1, 1)
{
    type = "stereopanner";
    channelCount = 2;
    countMode = CountMode::ClampedMax;
    pan = &addParam (std::make_unique<Param> ("pan", 0.0f, -1.0f, 1.0f, true));
    outputs[0].setChannels (2);
}

void StereoPannerNode::processParamsOnly()
{
    float t[kQuantum];
    pan->sampleAccurateValues (t, frame(), sampleRate(), ctx.quantum);
}

void StereoPannerNode::process()
{
    Bus& out = outputs[0];
    out.setChannels (2);
    if (! inputConnected (0)) { out.zero(); return; }
    const Bus& in = inputBus[0];
    const bool mono = in.channels == 1;
    const float* sl = in.ch (0);
    const float* sr = mono ? in.ch (0) : in.ch (1);
    float* dl = out.ch (0);
    float* dr = out.ch (1);
    constexpr double kPiOverTwo = std::numbers::pi / 2;
    if (pan->isAudioRate() && pan->hasSampleAccurateValues (frame(), sampleRate()))
    {
        float pv[kQuantum];
        pan->sampleAccurateValues (pv, frame(), sampleRate(), ctx.quantum);
        for (int i = 0; i < kQuantum; ++i)
        {
            const double p = std::clamp ((double) pv[i], -1.0, 1.0);
            if (mono)
            {
                const double rad = (p * 0.5 + 0.5) * kPiOverTwo;
                const double gl = std::cos (rad), gr = std::sin (rad);
                const float x = sl[i];
                dl[i] = (float) (x * gl);
                dr[i] = (float) (x * gr);
            }
            else
            {
                const double rad = (p <= 0 ? p + 1 : p) * kPiOverTwo;
                const double gl = std::cos (rad), gr = std::sin (rad);
                const float xl = sl[i], xr = sr[i];
                if (p <= 0) { dl[i] = (float) (xl + xr * gl); dr[i] = (float) (xr * gr); }
                else { dl[i] = (float) (xl * gl); dr[i] = (float) (xr + xl * gr); }
            }
        }
        return;
    }
    const float target = std::clamp (pan->finalValue (frame(), sampleRate(), ctx.quantum), -1.0f, 1.0f);
    if (mono)
    {
        const double rad = (target * 0.5 + 0.5) * kPiOverTwo;
        const float gl = (float) std::cos (rad), gr = (float) std::sin (rad);
        for (int i = 0; i < kQuantum; ++i) { const float x = sl[i]; dr[i] = x * gr; dl[i] = x * gl; }
    }
    else
    {
        const double rad = (target <= 0 ? target + 1 : target) * kPiOverTwo;
        const float gl = (float) std::cos (rad), gr = (float) std::sin (rad);
        float l[kQuantum], r[kQuantum];
        std::copy_n (sl, kQuantum, l); std::copy_n (sr, kQuantum, r);
        if (target <= 0)
            for (int i = 0; i < kQuantum; ++i) { dl[i] = l[i] + r[i] * gl; dr[i] = r[i] * gr; }
        else
            for (int i = 0; i < kQuantum; ++i) { dr[i] = r[i] + l[i] * gr; dl[i] = l[i] * gl; }
    }
}

// ------------------------------------------------------------------ up/down sampling (Blink)

namespace
{
// causal FIR with pre-sized history and pre-reversed kernel for zero-alloc SIMD-friendly convolution
void fir (const float* kr, size_t K, std::vector<float>& history, const float* in, float* out, size_t n)
{
    const size_t H = K - 1;
    if (history.size() < H + n) history.resize (H + n, 0.0f);
    float* const hist = history.data();
    std::copy_n (in, n, hist + H);
    for (size_t i = 0; i < n; ++i)
    {
        const float* const h = hist + i;
        float sum = 0;
        for (size_t j = 0; j < K; ++j) sum += h[j] * kr[j];
        out[i] = sum;
    }
    std::copy_n (hist + n, H, hist);
}

constexpr double kTwoPi = 2 * std::numbers::pi;

const std::vector<float>& upKernelRev()
{
    static const std::vector<float> kr = [] {
        const int n = 128, half = n / 2;
        std::vector<float> v ((size_t) n);
        const double alpha = 0.16, a0 = 0.5 * (1.0 - alpha), a1 = 0.5, a2 = 0.5 * alpha, sub = -0.5;
        for (int i = 0; i < n; ++i)
        {
            const double s = std::numbers::pi * (i - half - sub);
            const double sinc = ! s ? 1.0 : std::sin (s) / s;
            const double x = (i - sub) / n;
            const double window = a0 - a1 * std::cos (kTwoPi * x) + a2 * std::cos (kTwoPi * 2.0 * x);
            v[(size_t) (n - 1 - i)] = (float) (sinc * window);
        }
        return v;
    }();
    return kr;
}

const std::vector<float>& downKernelRev()
{
    static const std::vector<float> kr = [] {
        const int n = 256, half = n / 2, K = n / 2;
        std::vector<float> v ((size_t) K);
        const double alpha = 0.16, a0 = 0.5 * (1.0 - alpha), a1 = 0.5, a2 = 0.5 * alpha, scale = 0.5;
        for (int i = 1; i < n; i += 2)
        {
            const double s = scale * std::numbers::pi * (i - half);
            double sinc = ! s ? 1.0 : std::sin (s) / s;
            sinc *= scale;
            const double x = (double) i / n;
            const double window = a0 - a1 * std::cos (kTwoPi * x) + a2 * std::cos (kTwoPi * 2.0 * x);
            v[(size_t) (K - 1 - (i - 1) / 2)] = (float) (sinc * window);
        }
        return v;
    }();
    return kr;
}
}

UpSampler::UpSampler (unsigned blockSize)
{
    const auto& kr = upKernelRev();
    kernelRev = kr.data();
    kernelLen = kr.size();
    const size_t half = kernelLen / 2;
    input.assign (half + blockSize, 0.0f);
    odd.assign (blockSize, 0.0f);
    history.assign (kernelLen - 1 + blockSize, 0.0f);
}

void UpSampler::process (const float* src, float* dst, size_t frames)
{
    const size_t half = kernelLen / 2;
    std::copy_n (src, frames, input.data() + half);
    for (size_t i = 0; i < frames; ++i) dst[i * 2] = input[i];
    fir (kernelRev, kernelLen, history, src, odd.data(), frames);
    for (size_t i = 0; i < frames; ++i) dst[i * 2 + 1] = odd[i];
    std::copy_n (input.data() + frames, half, input.data());
}

void UpSampler::reset()
{
    std::fill (history.begin(), history.end(), 0.0f);
    std::fill (input.begin(), input.end(), 0.0f);
}

DownSampler::DownSampler (unsigned blockSize)
{
    const auto& kr = downKernelRev();
    kernelRev = kr.data();
    kernelLen = kr.size();
    const size_t half = 128;
    input.assign (half + blockSize, 0.0f);
    odd.assign (blockSize / 2, 0.0f);
    history.assign (kernelLen - 1 + blockSize / 2, 0.0f);
}

void DownSampler::process (const float* src, float* dst, size_t srcFrames)
{
    const size_t half = 128, dstFrames = srcFrames / 2;
    std::copy_n (src, srcFrames, input.data() + half);
    for (size_t i = 0; i < dstFrames; ++i) odd[i] = input[half - 1 + i * 2];
    fir (kernelRev, kernelLen, history, odd.data(), dst, dstFrames);
    for (size_t i = 0; i < dstFrames; ++i) dst[i] += 0.5f * input[i * 2];
    std::copy_n (input.data() + srcFrames, half, input.data());
}

void DownSampler::reset()
{
    std::fill (history.begin(), history.end(), 0.0f);
    std::fill (input.begin(), input.end(), 0.0f);
}

// ------------------------------------------------------------------ wave shaper

void WaveShaperNode::Kernel::init()
{
    if (up) return;
    t1.assign (kQuantum * 2, 0.0f);
    t2.assign (kQuantum * 4, 0.0f);
    up = std::make_unique<UpSampler> (kQuantum);
    down = std::make_unique<DownSampler> (kQuantum * 2);
    up2 = std::make_unique<UpSampler> (kQuantum * 2);
    down2 = std::make_unique<DownSampler> (kQuantum * 4);
}

void WaveShaperNode::Kernel::reset()
{
    if (! up) return;
    up->reset(); down->reset(); up2->reset(); down2->reset();
}

void WaveShaperNode::prewarmKernels()
{
    (void) upKernelRev();
    (void) downKernelRev();
}

std::shared_ptr<WaveShaperNode::PreparedKernels> WaveShaperNode::prepareOversample (int channels)
{
    auto p = std::make_shared<PreparedKernels>();
    p->kernels.resize ((size_t) std::max (2, channels));
    for (auto& k : p->kernels) k.init();
    return p;
}

WaveShaperNode::WaveShaperNode (Context& c) : Node (c, 1, 1)
{
    type = "waveshaper";
    kernels.resize (2);
    activeChannels = 1;
}

void WaveShaperNode::updateLatency()
{
    if (oversample == 1 || kernels.empty() || ! kernels[0].ready()) { latency = 0; return; }
    const auto& k = kernels[0];
    size_t frames = k.up->latencyFrames() + k.down->latencyFrames();
    if (oversample == 4) frames += (k.up2->latencyFrames() + k.down2->latencyFrames()) / 2;
    latency = (double) frames / sampleRate();
}

bool WaveShaperNode::setProp (const std::string& name, Value& v)
{
    if (name == "curve")
    {
        curve.swap (v.floats);                                 // the old curve leaves with the command
        if (curve.empty()) tail = 0;
        else
        {
            // WaveShaperCurveValue(0): a curve that is not 0 at 0 keeps sounding after the input stops
            const double vi = 0.5 * (0.0f + 1) * (double) (curve.size() - 1);
            double o;
            if (vi < 0) o = curve[0];
            else if (vi >= (double) curve.size() - 1) o = curve.back();
            else
            {
                const unsigned i1 = (unsigned) vi;
                const double f = vi - i1;
                o = (1.0 - f) * curve[i1] + f * curve[i1 + 1];
            }
            tail = o == 0 ? 0 : std::numeric_limits<double>::infinity();
        }
        if (tail != 0.0) silentQuanta = 0;
        return true;
    }
    if (name == "oversample")
    {
        oversample = v.str == "4x" ? 4 : v.str == "2x" ? 2 : 1;
        if (oversample != 1 && v.object && (kernels.empty() || ! kernels[0].ready()))
        {
            auto prepared = std::static_pointer_cast<PreparedKernels> (v.object);
            if (prepared && ! prepared->kernels.empty())
                kernels.swap (prepared->kernels);              // old uninitialized vector leaves with the command
        }
        for (auto& k : kernels)
        {
            if (oversample == 1)
            {
                k.reset();
            }
            else
            {
                k.init();
                if (oversample == 2) { k.up2->reset(); k.down2->reset(); }
            }
        }
        silentQuanta = 8;
        updateLatency();
        return true;
    }
    return Node::setProp (name, v);
}

void WaveShaperNode::curveValues (float* dst, const float* src, size_t n)
{
    const size_t L = curve.size();
    const float scale = (float) (0.5 * (double) (L - 1));
    for (size_t i = 0; i < n; ++i) vi[i] = std::clamp ((src[i] + 1.0f) * scale, 0.0f, (float) (L - 1));
    const int maxIndex = (int) L - 1;
    for (size_t k = 0; k < n; ++k)                             // x86 path: truncation, clamped lookups
    {
        const int i1 = (int) vi[k];
        idx[k] = (float) i1;
        v1[k] = curve[(size_t) std::clamp (i1, 0, maxIndex)];
        v2[k] = curve[(size_t) std::clamp (i1 + 1, 0, maxIndex)];
    }
    for (size_t k = 0; k < n; ++k)
    {
        const float f = vi[k] - idx[k];
        const float d = v2[k] - v1[k];
        dst[k] = f * d + v1[k];
    }
}

void WaveShaperNode::process()
{
    const Bus& in = inputBus[0];
    Bus& out = outputs[0];
    if (activeChannels != in.channels)
    {
        if ((int) kernels.size() < in.channels)
            kernels.resize ((size_t) in.channels);
        for (int c = 0; c < in.channels; ++c)
        {
            if (oversample != 1)
            {
                kernels[(size_t) c].init();
                kernels[(size_t) c].reset();
            }
            else
            {
                kernels[(size_t) c].reset();
            }
        }
        activeChannels = in.channels;
        silentQuanta = 8;
        updateLatency();
    }
    out.setChannels (in.channels);
    const bool connected = inputConnected (0);
    const bool inputSilent = ! connected || in.silent;
    if (inputSilent && tail == 0.0)
    {
        const int flushQuanta = oversample == 1 ? 0 : 4;
        if (silentQuanta >= flushQuanta) { out.zero(); return; }
        ++silentQuanta;
    }
    else
    {
        silentQuanta = 0;
    }
    static const float zeros[kQuantum] = {};
    for (int c = 0; c < in.channels; ++c)
    {
        const float* src = connected ? in.ch (c) : zeros;
        float* dst = out.ch (c);
        if (curve.empty()) { std::copy_n (src, kQuantum, dst); continue; }
        auto& k = kernels[(size_t) c];
        if (oversample == 1) curveValues (dst, src, kQuantum);
        else if (oversample == 2)
        {
            k.up->process (src, k.t1.data(), kQuantum);
            curveValues (k.t1.data(), k.t1.data(), kQuantum * 2);
            k.down->process (k.t1.data(), dst, kQuantum * 2);
        }
        else
        {
            k.up->process (src, k.t1.data(), kQuantum);
            k.up2->process (k.t1.data(), k.t2.data(), kQuantum * 2);
            curveValues (k.t2.data(), k.t2.data(), kQuantum * 4);
            k.down2->process (k.t2.data(), k.t1.data(), kQuantum * 4);
            k.down->process (k.t1.data(), dst, kQuantum * 2);
        }
    }
}
}
