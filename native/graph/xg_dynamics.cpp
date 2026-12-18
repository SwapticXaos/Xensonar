// DynamicsCompressorNode (Blink's DynamicsCompressorHandler + platform/audio/dynamics_compressor.cc),
// ChannelSplitter/Merger, Analyser (time-domain ring; the FFT runs in the JS shim), ConvolverNode.
#include "xg_nodes.h"
#include <complex>
#include <numbers>

namespace xg
{
// ------------------------------------------------------------------ compressor

namespace
{
constexpr float kReleaseZone1 = 0.09f, kReleaseZone2 = 0.16f, kReleaseZone3 = 0.42f, kReleaseZone4 = 0.98f;
constexpr float kABase = 0.9999999999999998f * kReleaseZone1 + 1.8432219684323923e-16f * kReleaseZone2
                         - 1.9373394351676423e-16f * kReleaseZone3 + 8.824516011816245e-18f * kReleaseZone4;
constexpr float kBBase = -1.5788320352845888f * kReleaseZone1 + 2.3305837032074286f * kReleaseZone2
                         - 0.9141194204840429f * kReleaseZone3 + 0.1623677525612032f * kReleaseZone4;
constexpr float kCBase = 0.5334142869106424f * kReleaseZone1 - 1.272736789213631f * kReleaseZone2
                         + 0.9258856042207512f * kReleaseZone3 - 0.18656310191776226f * kReleaseZone4;
constexpr float kDBase = 0.08783463138207234f * kReleaseZone1 - 0.1694162967925622f * kReleaseZone2
                         + 0.08588057951595272f * kReleaseZone3 - 0.00429891410546283f * kReleaseZone4;
constexpr float kEBase = -0.042416883008123074f * kReleaseZone1 + 0.1115693827987602f * kReleaseZone2
                         - 0.09764676325265872f * kReleaseZone3 + 0.028494263462021576f * kReleaseZone4;
constexpr float kSatReleaseTime = 0.0025f;
constexpr float kPiOverTwoFloat = std::numbers::pi_v<float> / 2;

inline float ensureFinite (float x, float d) { return std::isfinite (x) ? x : d; }
inline float dbToLinear (float db) { return std::pow (10.0f, 0.05f * db); }
inline float linearToDb (float x) { return 20 * std::log10 (x); }
inline float flushDenormalF (float x) { return std::fabs (x) < std::numeric_limits<float>::min() ? 0.0f : x; }
}

DynamicsCompressorNode::DynamicsCompressorNode (Context& c) : Node (c, 1, 1)
{
    type = "compressor";
    channelCount = 2;
    countMode = CountMode::ClampedMax;
    threshold = &addParam (std::make_unique<Param> ("threshold", -24.0f, -100.0f, 0.0f, false, true));
    knee = &addParam (std::make_unique<Param> ("knee", 30.0f, 0.0f, 40.0f, false, true));
    ratio = &addParam (std::make_unique<Param> ("ratio", 12.0f, 1.0f, 20.0f, false, true));
    attack = &addParam (std::make_unique<Param> ("attack", 0.003f, 0.0f, 1.0f, false, true));
    release = &addParam (std::make_unique<Param> ("release", 0.25f, 0.0f, 1.0f, false, true));
    meteringReleaseK = (float) (1 - std::exp (-1 / (c.sampleRate * 0.325)));
    outputs[0].setChannels (2);
}

void DynamicsCompressorNode::processParamsOnly()
{
    float t[kQuantum];
    for (Param* p : { threshold, knee, ratio, attack, release }) p->sampleAccurateValues (t, frame(), sampleRate(), ctx.quantum);
}

float DynamicsCompressorNode::kneeCurve (float x, float k) const
{
    if (x < linearThreshold) return x;
    return linearThreshold + (1 - (float) std::exp ((double) (-k * (x - linearThreshold)))) / k;
}

float DynamicsCompressorNode::saturate (float x, float k) const
{
    if (x < kneeThreshold) return kneeCurve (x, k);
    const float dbx = linearToDb (x);
    const float dby = dbYKneeThreshold + slope * (dbx - dbKneeThreshold);
    return dbToLinear (dby);
}

float DynamicsCompressorNode::kAtSlope (float desiredSlope) const
{
    const float dbx = dbThreshold + dbKnee;
    const float x = dbToLinear (dbx);
    float x2 = 1, dbx2 = 0;
    if (! (x < linearThreshold)) { x2 = (float) (x * 1.001); dbx2 = linearToDb (x2); }
    float minK = 0.1f, maxK = 10000, k = 5, s = 1;
    for (int i = 0; i < 15; ++i)
    {
        if (! (x < linearThreshold))
        {
            const float dby = linearToDb (kneeCurve (x, k)), dby2 = linearToDb (kneeCurve (x2, k));
            s = (dby2 - dby) / (dbx2 - dbx);
        }
        if (s < desiredSlope) maxK = k; else minK = k;
        k = std::sqrt (minK * maxK);
    }
    return k;
}

float DynamicsCompressorNode::updateStaticCurve (float dbT, float dbK, float r)
{
    if (dbT != dbThreshold || dbK != dbKnee || r != ratio_)
    {
        dbThreshold = dbT;
        linearThreshold = dbToLinear (dbT);
        dbKnee = dbK;
        ratio_ = r;
        slope = 1 / ratio_;
        const float k = kAtSlope (1 / ratio_);
        dbKneeThreshold = dbT + dbK;
        kneeThreshold = dbToLinear (dbKneeThreshold);
        dbYKneeThreshold = linearToDb (kneeCurve (kneeThreshold, k));
        knee_ = k;
    }
    return knee_;
}

void DynamicsCompressorNode::setPreDelayTime (float t)
{
    unsigned frames = (unsigned) (t * (float) sampleRate());
    if (frames > kMaxPreDelay - 1) frames = kMaxPreDelay - 1;
    if (lastPreDelayFrames != frames)
    {
        lastPreDelayFrames = frames;
        for (auto& b : preDelay) std::fill (std::begin (b), std::end (b), 0.0f);
        preDelayRead = 0;
        preDelayWrite = (int) frames;
    }
}

void DynamicsCompressorNode::process()
{
    const size_t fr = frame();
    const double srD = sampleRate();
    const float dbT = threshold->finalValue (fr, srD, ctx.quantum);
    const float dbK = knee->finalValue (fr, srD, ctx.quantum);
    const float r = ratio->finalValue (fr, srD, ctx.quantum);
    const float attackTime = attack->finalValue (fr, srD, ctx.quantum);
    const float releaseTime = release->finalValue (fr, srD, ctx.quantum);
    const Bus& in = inputBus[0];
    Bus& out = outputs[0];
    out.setChannels (2);
    if (in.silent)
    {
        if (silentFrames > (size_t) kMaxPreDelay && detectorAverage >= 0.999999f
            && compressorGain >= 0.999999f && std::fabs (meteringGain) <= 1e-4f)
        {
            preDelayRead = (preDelayRead + kQuantum) & kPreDelayMask;
            preDelayWrite = (preDelayWrite + kQuantum) & kPreDelayMask;
            reduction = 0.0f;
            out.zero();
            return;
        }
        silentFrames = std::min ((size_t) kMaxPreDelay + 1024, silentFrames + (size_t) kQuantum);
    }
    else
    {
        silentFrames = 0;
    }
    const float sr = (float) srD;
    const float k = updateStaticCurve (dbT, dbK, r);
    const float linearPostGain = std::pow (1 / saturate (1, k), 0.6f);
    const float attackFrames = std::max (0.001f, attackTime) * sr;
    const float releaseFrames = sr * releaseTime;
    const float satReleaseFrames = kSatReleaseTime * sr;
    const float a = releaseFrames * kABase, b = releaseFrames * kBBase, c = releaseFrames * kCBase,
                d = releaseFrames * kDBase, e = releaseFrames * kEBase;
    setPreDelayTime (0.006f);
    const int nsrc = in.channels;
    unsigned fi = 0;
    while (fi < (unsigned) kQuantum)
    {
        detectorAverage = ensureFinite (detectorAverage, 1);
        const float desiredGain = detectorAverage;
        const float scaledDesiredGain = std::asin (desiredGain) / kPiOverTwoFloat;
        float envelopeRate;
        const bool releasing = scaledDesiredGain > compressorGain;
        float dbDiff;
        if (scaledDesiredGain == 0) dbDiff = releasing ? -1 : 1;
        else dbDiff = linearToDb (compressorGain / scaledDesiredGain);
        if (releasing)
        {
            dbMaxAttackCompressionDiff = -1;
            dbDiff = ensureFinite (dbDiff, -1);
            float x = std::clamp (dbDiff, -12.0f, 0.0f);
            x = 0.25f * (x + 12);
            const float x2 = x * x, x3 = x2 * x, x4 = x2 * x2;
            const float calcReleaseFrames = a + b * x + c * x2 + d * x3 + e * x4;
            const float dbPerFrame = 5 / calcReleaseFrames;
            envelopeRate = dbToLinear (dbPerFrame);
        }
        else
        {
            dbDiff = ensureFinite (dbDiff, 1);
            if (dbMaxAttackCompressionDiff == -1 || dbMaxAttackCompressionDiff < dbDiff) dbMaxAttackCompressionDiff = dbDiff;
            const float eff = std::max (0.5f, dbMaxAttackCompressionDiff);
            const float x = 0.25f / eff;
            envelopeRate = 1 - std::pow (x, 1 / attackFrames);
        }
        int rd = preDelayRead, wr = preDelayWrite;
        float det = detectorAverage, gain = compressorGain;
        const unsigned loopFrames = std::min (32u, (unsigned) kQuantum - fi);
        for (unsigned df = 0; df < loopFrames; ++df)
        {
            float cin = 0;
            for (int j = 0; j < 2; ++j)
            {
                const float u = (nsrc > j ? in.ch (j) : in.ch (0))[fi];
                preDelay[j][wr] = u;
                const float au = u > 0 ? u : -u;
                if (cin < au) cin = au;
            }
            const float absIn = cin > 0 ? cin : -cin;
            const float shaped = saturate (absIn, k);
            const float att = absIn <= 0.0001f ? 1 : shaped / absIn;
            const float dbAtt = std::max (2.0f, -linearToDb (att));
            const float dbPerFrame = dbAtt / satReleaseFrames;
            const float satReleaseRate = dbToLinear (dbPerFrame) - 1;
            const float rate = att > det ? satReleaseRate : 1;
            det += (att - det) * rate;
            det = std::min (1.0f, det);
            det = ensureFinite (det, 1);
            if (envelopeRate < 1) gain += (scaledDesiredGain - gain) * envelopeRate;
            else { gain *= envelopeRate; gain = std::min (1.0f, gain); }
            const float postWarp = (float) std::sin ((double) (kPiOverTwoFloat * gain));
            const float total = linearPostGain * postWarp;
            const float dbReal = linearToDb (postWarp);
            if (dbReal < meteringGain) meteringGain = dbReal;
            else meteringGain += (dbReal - meteringGain) * meteringReleaseK;
            for (int j = 0; j < 2; ++j) out.ch (j)[fi] = preDelay[j][rd] * total;
            fi++;
            rd = (rd + 1) & kPreDelayMask;
            wr = (wr + 1) & kPreDelayMask;
        }
        preDelayRead = rd;
        preDelayWrite = wr;
        detectorAverage = flushDenormalF (det);
        compressorGain = flushDenormalF (gain);
    }
    reduction = meteringGain;
}

// ------------------------------------------------------------------ splitter, merger

ChannelSplitterNode::ChannelSplitterNode (Context& c, int n) : Node (c, 1, n)
{
    type = "splitter";
    channelCount = n;
    countMode = CountMode::Explicit;
    interpretation = Interp::Discrete;
}

void ChannelSplitterNode::process()
{
    const Bus& in = inputBus[0];
    for (size_t i = 0; i < outputs.size(); ++i)
    {
        Bus& o = outputs[i];
        o.setChannels (1);
        if ((int) i < in.channels && ! in.silent) { std::copy_n (in.ch ((int) i), kQuantum, o.ch (0)); o.silent = false; }
        else o.zero();
    }
}

ChannelMergerNode::ChannelMergerNode (Context& c, int n) : Node (c, n, 1)
{
    type = "merger";
    channelCount = 1;
    countMode = CountMode::Explicit;
    outputs[0].setChannels (n);
    disabled = true;   // Blink: silent mono until something is connected
}

void ChannelMergerNode::process()
{
    Bus& o = outputs[0];
    o.setChannels ((int) inputs.size());
    bool any = false;
    for (int i = 0; i < o.channels; ++i)
    {
        const Bus& in = inputBus[(size_t) i];
        if (inputConnected (i) && ! in.silent) { std::copy_n (in.ch (0), kQuantum, o.ch (i)); any = true; }
        else std::fill (o.ch (i), o.ch (i) + kQuantum, 0.0f);
    }
    o.silent = ! any;
}

// ------------------------------------------------------------------ analyser

AnalyserNode::AnalyserNode (Context& c) : Node (c, 1, 1)
{
    type = "analyser";
    channelCount = 2;
    ring.assign (kInputSize, 0.0f);
}

bool AnalyserNode::setProp (const std::string& name, Value& v)
{
    if (name == "fftSize") { fftSize = (size_t) std::clamp (v.num, 32.0, 32768.0); return true; }
    if (name == "smoothingTimeConstant" || name == "minDecibels" || name == "maxDecibels") return true;   // used in JS
    return Node::setProp (name, v);
}

void AnalyserNode::process()
{
    const Bus& in = inputBus[0];
    Bus& out = outputs[0];
    out.setChannels (in.channels);
    out.copyFrom (in, true);
    // WriteInput: down-mix to mono (speakers), append to the ring
    mono.setChannels (1);
    mono.zero();
    mono.sumFrom (in, true);
    const float* s = mono.ch (0);
    for (int i = 0; i < kQuantum; ++i) { ring[writeIndex] = s[i]; writeIndex = (writeIndex + 1) % kInputSize; }
    if (snapshotRequested)
    {
        snapshotRequested = false;
        if (ctx.events.size() < 64)
        {
            OutEvent e { OutEvent::Kind::Analyser, id, {}, std::move (pendingSnapshotBuf) };
            snapshot (e.data, fftSize);
            ctx.emit (std::move (e));
        }
    }
}

void AnalyserNode::snapshot (std::vector<float>& outData, size_t n) const
{
    outData.resize (n);
    for (size_t i = 0; i < n; ++i) outData[i] = ring[(i + writeIndex - n + kInputSize) % kInputSize];
}

// ------------------------------------------------------------------ convolver

/* Two-level uniformly partitioned convolution (exact linear convolution, no latency):
   head: blocks of 128 (FFT 256) for the first 2048 samples of the response, computed every quantum;
   tail: blocks of 2048 (FFT 4096) for the rest, computed once per 2048 input samples and read out over the
   following 16 quanta. Blink's ReverbConvolver computes the same convolution with other partitions. */
namespace
{
struct Fft
{
    unsigned n = 0;
    std::vector<std::complex<float>> tw, twInv;
    std::vector<unsigned> rev;
    explicit Fft (unsigned size) : n (size), tw (size / 2), twInv (size / 2), rev (size)
    {
        for (unsigned i = 0; i < n / 2; ++i)
        {
            tw[i] = std::polar (1.0f, (float) (-2.0 * std::numbers::pi * i / n));
            twInv[i] = std::conj (tw[i]);
        }
        unsigned bits = 0; while ((1u << bits) < n) ++bits;
        for (unsigned i = 0; i < n; ++i) { unsigned r = 0; for (unsigned b = 0; b < bits; ++b) if (i & (1u << b)) r |= 1u << (bits - 1 - b); rev[i] = r; }
    }
    void run (std::complex<float>* x, bool inverse) const
    {
        for (unsigned i = 0; i < n; ++i) if (i < rev[i]) std::swap (x[i], x[rev[i]]);
        const std::complex<float>* const twPtr = inverse ? twInv.data() : tw.data();
        for (unsigned len = 2; len <= n; len <<= 1)
        {
            const unsigned half = len >> 1;
            const unsigned step = n / len;
            for (unsigned i = 0; i < n; i += len)
                for (unsigned j = 0; j < half; ++j)
                {
                    const auto w = twPtr[j * step];
                    const auto u = x[i + j], v = x[i + j + half] * w;
                    x[i + j] = u + v; x[i + j + half] = u - v;
                }
        }
    }
};

struct Level
{
    unsigned block = 0, offset = 0;                            // partition size, first response sample
    std::vector<std::vector<std::complex<float>>> parts;       // spectra of the response partitions (size 2·block)
};
}

struct ConvolverNode::Kernel
{
    int responseChannels = 1;
    size_t length = 0;
    std::vector<Level> levels[4];                              // per response channel: head, tail
    std::shared_ptr<const Fft> fftHead, fftTail;
};

std::shared_ptr<const ConvolverNode::Kernel> makeKernel (const BufferData& ir, bool normalize)
{
    using Kernel = ConvolverNode::Kernel;
    auto k = std::make_shared<Kernel>();
    const int nch = (int) ir.channels.size();
    if ((nch != 1 && nch != 2 && nch != 4) || ir.length == 0) return nullptr;
    for (int c = 0; c < nch; ++c)
        if (ir.channels[(size_t) c].size() < ir.length) return nullptr;
    k->responseChannels = nch;
    k->length = ir.length;
    float scale = 1;
    if (normalize)
    {
        // Reverb::CalculateNormalizationScale
        float power = 0;
        for (auto& ch : ir.channels) { float p = 0; for (float v : ch) p += v * v; power += p; }
        power = std::sqrt (power / (float) (nch * (double) ir.length));
        if (! std::isfinite (power) || power < 0.000125f) power = 0.000125f;
        scale = 1 / power;
        scale *= std::pow (10.0f, -58 * 0.05f);
        if (ir.sampleRate) scale *= (float) (44100 / ir.sampleRate);
        if (nch == 4) scale *= 0.5f;
    }
    constexpr unsigned kHead = 128, kHeadSpan = 2048, kTail = 2048;
    k->fftHead = std::make_shared<Fft> (kHead * 2);
    k->fftTail = std::make_shared<Fft> (kTail * 2);
    for (int c = 0; c < nch; ++c)
    {
        const auto& h = ir.channels[(size_t) c];
        auto makeLevel = [&] (unsigned block, size_t from, size_t to, const Fft& fft)
        {
            Level L; L.block = block; L.offset = (unsigned) from;
            for (size_t p = from; p < to; p += block)
            {
                std::vector<std::complex<float>> X (block * 2);
                for (unsigned i = 0; i < block && p + i < to; ++i) X[i] = h[p + i] * scale;
                fft.run (X.data(), false);
                L.parts.push_back (std::move (X));
            }
            return L;
        };
        const size_t len = ir.length;
        k->levels[c].push_back (makeLevel (kHead, 0, std::min (len, (size_t) kHeadSpan), *k->fftHead));
        if (len > kHeadSpan) k->levels[c].push_back (makeLevel (kTail, kHeadSpan, len, *k->fftTail));
    }
    return k;
}

struct ConvolverNode::Engine
{
    struct LevelState
    {
        std::vector<std::vector<std::complex<float>>> fdl;     // spectra of past input blocks
        size_t head = 0;                                       // newest slot
        std::vector<float> prevInput, curInput;                // overlap-save input (block each)
        std::vector<float> out;                                // tail: computed block being read out
        size_t fill = 0;                                       // tail: samples collected in curInput
        size_t nextTailP = 1;                                  // tail: next amortized FDL partition (1..P-1)
        std::vector<std::complex<float>> acc, nextAcc, tmp;
    };
    std::vector<std::vector<LevelState>> conv;                 // per convolver, per level

    Engine (const Kernel& k, int convolvers)
    {
        conv.resize ((size_t) convolvers);
        for (int i = 0; i < convolvers; ++i)
        {
            const auto& levels = k.levels[std::min (i, k.responseChannels - 1)];
            for (auto& L : levels)
            {
                LevelState s;
                s.fdl.assign (L.parts.size(), std::vector<std::complex<float>> (L.block * 2));
                s.prevInput.assign (L.block, 0.0f);
                s.curInput.assign (L.block, 0.0f);
                s.out.assign (L.block, 0.0f);
                s.acc.resize (L.block * 2);
                s.nextAcc.assign (L.block * 2, std::complex<float> {});
                s.tmp.resize (L.block * 2);
                conv[(size_t) i].push_back (std::move (s));
            }
        }
    }

    // one block of overlap-save: input block -> FDL, output = last `block` samples of IFFT(Σ X_{k-p} H_p)
    static void block (const Level& L, LevelState& s, const Fft& fft, float* out)
    {
        const unsigned B = L.block;
        const size_t N = s.fdl.size();
        s.head = (s.head + N - 1) % N;
        auto& X = s.fdl[s.head];
        for (unsigned i = 0; i < B; ++i) { X[i] = s.prevInput[i]; X[B + i] = s.curInput[i]; }
        fft.run (X.data(), false);
        std::fill (s.acc.begin(), s.acc.end(), std::complex<float> {});
        for (size_t p = 0; p < L.parts.size(); ++p)
        {
            const auto& Xp = s.fdl[(s.head + p) % N];
            const auto& H = L.parts[p];
            for (unsigned i = 0; i < 2 * B; ++i) s.acc[i] += Xp[i] * H[i];
        }
        fft.run (s.acc.data(), true);
        const float inv = 1.0f / (float) (2 * B);
        for (unsigned i = 0; i < B; ++i) out[i] = s.acc[B + i].real() * inv;
        s.prevInput.swap (s.curInput);
    }

    // amortized tail completion: partitions p=1..P-1 were already accumulated into s.nextAcc across the 16 quanta
    static void finishTailBlock (const Level& L, LevelState& s, const Fft& fft, float* out)
    {
        const unsigned B = L.block;
        const size_t N = s.fdl.size();
        s.head = (s.head + N - 1) % N;
        auto& X = s.fdl[s.head];
        for (unsigned i = 0; i < B; ++i) { X[i] = s.prevInput[i]; X[B + i] = s.curInput[i]; }
        fft.run (X.data(), false);
        const auto& H0 = L.parts[0];
        for (unsigned i = 0; i < 2 * B; ++i)
        {
            s.acc[i] = X[i] * H0[i] + s.nextAcc[i];
            s.nextAcc[i] = {};
        }
        s.nextTailP = 1;
        fft.run (s.acc.data(), true);
        const float inv = 1.0f / (float) (2 * B);
        for (unsigned i = 0; i < B; ++i) out[i] = s.acc[B + i].real() * inv;
        s.prevInput.swap (s.curInput);
    }

    void process (const Kernel& k, int which, const float* in, float* out)
    {
        const auto& levels = k.levels[std::min (which, k.responseChannels - 1)];
        auto& st = conv[(size_t) which];
        // head
        {
            auto& s = st[0];
            std::copy_n (in, kQuantum, s.curInput.data());
            block (levels[0], s, *k.fftHead, out);
        }
        if (levels.size() > 1)
        {
            auto& s = st[1];
            const auto& L = levels[1];
            for (int i = 0; i < kQuantum; ++i) out[i] += s.out[s.fill + (size_t) i];
            std::copy_n (in, kQuantum, s.curInput.data() + s.fill);
            s.fill += kQuantum;
            // Amortize tail FDL partition multiply-adds (p = 1..P-1) evenly across the 16 quanta before FFT trigger.
            // Because head_next = (head + N - 1) % N, (head_next + p) % N == (head + p - 1) % N for all p >= 1.
            const size_t P = L.parts.size();
            if (P > 1)
            {
                const size_t N = s.fdl.size();
                const size_t quantaPerBlock = L.block / (size_t) kQuantum;
                const size_t quantaDone = s.fill / (size_t) kQuantum;
                const size_t targetP = 1 + ((P - 1) * quantaDone) / quantaPerBlock;
                const unsigned M = 2 * L.block;
                for (; s.nextTailP < targetP; ++s.nextTailP)
                {
                    const size_t p = s.nextTailP;
                    const auto& Xp = s.fdl[(s.head + p - 1) % N];
                    const auto& H = L.parts[p];
                    for (unsigned i = 0; i < M; ++i) s.nextAcc[i] += Xp[i] * H[i];
                }
            }
            if (s.fill == L.block)
            {
                finishTailBlock (L, s, *k.fftTail, s.out.data());
                s.fill = 0;
            }
        }
    }
};

ConvolverNode::Prepared::~Prepared() = default;

std::shared_ptr<ConvolverNode::Prepared> ConvolverNode::prepare (const BufferData* ir, bool normalize)
{
    auto p = std::make_shared<Prepared>();
    if (ir) p->kernel = makeKernel (*ir, normalize);
    if (p->kernel) p->engine = std::make_unique<Engine> (*p->kernel, std::max (p->kernel->responseChannels, 2));
    return p;
}

ConvolverNode::ConvolverNode (Context& c) : Node (c, 1, 1)
{
    type = "convolver";
    channelCount = 2;
    countMode = CountMode::ClampedMax;
    disabled = true;   // Blink: DisableOutputs() in the constructor
}

ConvolverNode::~ConvolverNode() = default;

double ConvolverNode::tailTime() const { return kernel ? (double) kernel->length / sampleRate() : 0; }

bool ConvolverNode::setProp (const std::string& name, Value& v)
{
    if (name == "kernel" && v.object)                          // the command layer prepares it from "buffer"
    {
        auto* p = static_cast<Prepared*> (v.object.get());
        std::swap (p->kernel, kernel);                         // the old kernel and state leave with the command
        std::swap (p->engine, engine);
        silentFrames = 1ull << 30;                             // fresh engine has all-zero FDL and overlap buffers
        return true;
    }
    return Node::setProp (name, v);
}

void ConvolverNode::process()
{
    const Bus& in = inputBus[0];
    Bus& out = outputs[0];
    const int respCh = kernel ? kernel->responseChannels : 1;
    const int outCh = std::clamp (std::max (in.channels, respCh), 1, 2);
    out.setChannels (outCh);
    if (! kernel || ! engine) { out.zero(); return; }
    const size_t tailFlush = kernel->length + 4096;
    if (in.silent)
    {
        if (silentFrames >= tailFlush) { out.zero(); return; }
        silentFrames += (size_t) kQuantum;
    }
    else
    {
        silentFrames = 0;
    }
    const int nin = in.channels;
    float tmpL[kQuantum], tmpR[kQuantum];
    if (nin == 2 && (respCh == 1 || respCh == 2) && outCh == 2)
    {
        engine->process (*kernel, 0, in.ch (0), out.ch (0));
        engine->process (*kernel, 1, in.ch (1), out.ch (1));
    }
    else if (nin == 1 && outCh == 2 && respCh == 2)
    {
        engine->process (*kernel, 0, in.ch (0), out.ch (0));
        engine->process (*kernel, 1, in.ch (0), out.ch (1));
    }
    else if (nin == 1 && respCh == 1 && outCh == 1)
        engine->process (*kernel, 0, in.ch (0), out.ch (0));
    else if (respCh == 4 && outCh == 2 && (nin == 1 || nin == 2))
    {
        const float* r = nin == 2 ? in.ch (1) : in.ch (0);
        engine->process (*kernel, 0, in.ch (0), out.ch (0));
        engine->process (*kernel, 1, in.ch (0), out.ch (1));
        engine->process (*kernel, 2, r, tmpL);
        engine->process (*kernel, 3, r, tmpR);
        for (int i = 0; i < kQuantum; ++i) { out.ch (0)[i] += tmpL[i]; out.ch (1)[i] += tmpR[i]; }
    }
    else out.zero();
}
}
