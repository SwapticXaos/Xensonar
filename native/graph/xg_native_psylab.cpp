// Native C++ AudioWorklet processor for "xen-psylab-v1" (Psychedelic Lab polyphonic synth & FX processor).
// Bit-faithful, zero-GC port of XenPsyLabProcessor (src/post-oct/034-xen-room-psylab.js).
#include "xg_native_worklets.h"
#include "xg_json.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <limits>
#include <string>
#include <vector>

namespace xg
{
namespace
{
constexpr double kPi = 3.1415926535897932384626433832795;
constexpr int kTS = 4096;
constexpr int kNV = 6;
constexpr int kNP = 6;
constexpr int kNPar = 56;
constexpr int kNRes = 8;
constexpr int kBlock = 128;
constexpr int kHSize = 34;

constexpr std::array<double, kNPar> kRangeLo = {
    0.125, 0.125, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, -1.0, 1.2,
    0.0, 30.0, 0.0, 0.0, 0.0,
    0.001, 0.02, 0.0,
    -400.0, 0.0, 0.01, 0.0, 0.0, -60.0, 0.0,
    0.0, 5.0,
    0.02, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
    0.0, 0.01, 0.0, -1.0, -24.0,
    0.0, 0.0, 0.0, 0.0, 0.0, -1.0
};

constexpr std::array<double, kNPar> kRangeHi = {
    16.0, 16.0, 8.0, 8.0, 4.0, 2.0, 1.0, 60.0,
    1.0, 1.0, 4.0,
    1.0, 20000.0, 1.0, 1.0, 1.0,
    4.0, 12.0, 2.0,
    400.0, 1.0, 2.0, 1.05, 1.0, 60.0, 1.0,
    1.0, 600.0,
    30.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
    1.0, 1.0, 1.0, 1.0,
    1.0, 1.0, 1.0, 1.0, 1.0, 1.0,
    1.0, 6.0, 1.0, 1.0, 24.0,
    1.0, 1.0, 1.0, 1.0, 1.0, 1.0
};

constexpr std::array<double, kNPar> kRangeDef = {
    2.0, 3.5, 1.2, 0.8, 0.3, 0.0, 0.2, 8.0,
    0.0, 0.0, 2.0,
    0.15, 20000.0, 0.1, 0.0, 0.0,
    0.02, 1.2, 0.04,
    0.0, 0.0, 0.38, 0.45, 0.3, 0.0, 0.35,
    0.0, 80.0,
    0.4, 0.0, 0.0, 0.0, 0.0, 0.2, 0.0,
    0.1, 0.7, 0.0, 0.6,
    0.0, 0.0, 0.0, 0.0, 0.55, 0.0,
    1.0, 0.35, 0.0, 0.0, 0.0,
    0.0, 0.0, 0.5, 0.0, 0.0, 0.0
};

// Hilbert pair (two 4-section allpass chains, 90 degrees apart), coefficients squared
constexpr std::array<double, 4> kHA = {
    0.6923878 * 0.6923878,
    0.9360654322959 * 0.9360654322959,
    0.9882295226860 * 0.9882295226860,
    0.9987488452737 * 0.9987488452737
};

constexpr std::array<double, 4> kHB = {
    0.4021921162426 * 0.4021921162426,
    0.8561710882420 * 0.8561710882420,
    0.9722909545651 * 0.9722909545651,
    0.9952884791278 * 0.9952884791278
};

// Vocal formant centers (U, O, A, E, I) in Hz
constexpr std::array<double, 5> kVF1 = { 320.0, 450.0, 730.0, 530.0, 270.0 };
constexpr std::array<double, 5> kVF2 = { 800.0, 820.0, 1090.0, 1840.0, 2290.0 };
constexpr std::array<double, 5> kVF3 = { 2240.0, 2400.0, 2440.0, 2480.0, 3010.0 };

struct PsyTables
{
    std::array<float, kTS + 2> sinTab {};
    std::array<float, kTS + 2> r0 {};
    std::array<float, kTS + 2> r1 {};
    std::array<float, kTS + 2> r2 {};
    std::array<float, kTS + 2> r3 {};

    static std::array<float, kTS + 2> mkRich (int M)
    {
        std::array<float, kTS + 2> t {};
        double pk = 0.0;
        for (int i = 0; i < kTS; ++i)
        {
            double s = 0.0;
            for (int h = 1; h <= M; ++h)
            {
                const double x = kPi * (double) h / (double) (M + 1);
                const double sig = std::sin (x) / x;
                s += (sig / (double) h) * std::sin (2.0 * kPi * (double) h * (double) i / (double) kTS);
            }
            t[i] = static_cast<float> (s);
            const double a = s < 0.0 ? -s : s;
            if (a > pk) pk = a;
        }
        const double g = pk > 1e-6 ? 1.0 / pk : 1.0;
        for (int i = 0; i < kTS; ++i)
            t[i] = static_cast<float> ((double) t[i] * g);
        t[kTS] = t[0];
        t[kTS + 1] = t[1];
        return t;
    }

    PsyTables()
    {
        for (int i = 0; i < kTS + 2; ++i)
            sinTab[i] = static_cast<float> (std::sin (2.0 * kPi * (double) i / (double) kTS));
        r0 = mkRich (16);
        r1 = mkRich (8);
        r2 = mkRich (4);
        r3 = mkRich (2);
    }
};

const PsyTables& psyTables()
{
    static const PsyTables tables;
    return tables;
}

inline double wrap01 (double x)
{
    if (! std::isfinite (x)) return 0.0;
    x -= std::floor (x);
    if (x >= 1.0 || x < 0.0) x = 0.0;
    return x;
}

inline double jsRound (double x)
{
    return std::floor (x + 0.5);
}

inline double toJsNum (const JVal* v)
{
    if (! v) return std::numeric_limits<double>::quiet_NaN();
    if (v->isNum() || v->isBool()) return v->n;
    if (v->isNull()) return 0.0;
    if (v->isStr())
    {
        if (v->s.empty()) return 0.0;
        char* end = nullptr;
        const double d = xg::json::parseDoubleC (v->s.c_str(), &end);
        if (end != v->s.c_str()) return d;
    }
    return std::numeric_limits<double>::quiet_NaN();
}

inline bool isTruthy (const JVal* v)
{
    if (! v || v->isNull()) return false;
    if (v->isBool()) return v->n != 0.0;
    if (v->isNum()) return v->n != 0.0 && ! std::isnan (v->n);
    if (v->isStr()) return ! v->s.empty();
    return true;
}

class NativePsyLabProcessor final : public NativeWorkletProcessor
{
public:
    NativePsyLabProcessor (Context& ctxIn, int nodeIdIn, const std::string& optionsJson)
        : tables (psyTables())
    {
        (void) nodeIdIn;
        sr = ctxIn.sampleRate > 0.0 ? ctxIn.sampleRate : 48000.0;
        isr = 1.0 / sr;
        lo = kRangeLo;
        hi = kRangeHi;
        target = kRangeDef;
        cur = kRangeDef;

        vId.fill (-1.0);
        for (int j = 0; j < kNP; ++j)
            shU[j] = (double) j / (double) kNP;

        bL.assign (kBlock, 0.0f);
        bR.assign (kBlock, 0.0f);

        st[7] = -1.0;
        st[8] = 2463534242.0;
        st[10] = 220.0;

        lz = { 0.1, 0.0, 20.0 };

        int size = 1;
        while ((double) size < sr * 2.7) size <<= 1;
        dSize = size;
        dMask = size - 1;
        dL.assign ((size_t) size, 0.0f);
        dR.assign ((size_t) size, 0.0f);
        dW = 0;

        const double sc = sr / 44100.0;
        spAL1.assign ((size_t) std::max (16, (int) jsRound (347.0 * sc)), 0.0f);
        spAL2.assign ((size_t) std::max (16, (int) jsRound (773.0 * sc)), 0.0f);
        spAR1.assign ((size_t) std::max (16, (int) jsRound (419.0 * sc)), 0.0f);
        spAR2.assign ((size_t) std::max (16, (int) jsRound (881.0 * sc)), 0.0f);
        spTL.assign ((size_t) std::max (32, (int) jsRound (2689.0 * sc)), 0.0f);
        spTR.assign ((size_t) std::max (32, (int) jsRound (3491.0 * sc)), 0.0f);

        sleepBlocks = (int) std::ceil (sr * 1.5 / (double) kBlock);

        // Parse processorOptions (wrapped in { processorOptions: ... } or bare object)
        JVal root;
        if (! optionsJson.empty() && parseWorkletJsonVal (optionsJson, root) && root.isObj())
        {
            const JVal* opt = root.field ("processorOptions");
            const JVal& o = (opt && opt->isObj()) ? *opt : root;

            if (const JVal* params = o.field ("params"); params && params->isArr())
            {
                const size_t cnt = std::min ((size_t) kNPar, params->a.size());
                for (size_t i = 0; i < cnt; ++i)
                {
                    const double v = toJsNum (&params->a[i]);
                    if (v == v)
                    {
                        const double c = v < lo[i] ? lo[i] : (v > hi[i] ? hi[i] : v);
                        target[i] = c;
                        cur[i] = c;
                    }
                }
            }
            if (const JVal* res = o.field ("res"); res && res->isArr())
                setRes (*res);

            if (const JVal* fx = o.field ("fxIn"); fx && fx->isBool() && fx->n != 0.0)
                fxIn = true;

            if (const JVal* scArr = o.field ("script"); scArr && scArr->isArr())
            {
                script.reserve (scArr->a.size());
                for (const auto& item : scArr->a)
                {
                    if (! item.isObj()) continue;
                    const double f = toJsNum (item.field ("f"));
                    const JVal* m = item.field ("m");
                    if (std::isfinite (f) && m && m->isObj())
                        script.push_back (ScriptEvent { f, *m });
                }
                std::stable_sort (script.begin(), script.end(),
                    [] (const ScriptEvent& a, const ScriptEvent& b) { return a.f < b.f; });
            }
        }

        // Initial echo delay cursor uses post-options cur[21]
        st[5] = cur[21] * sr;
    }

    void portMessage (const std::string& json, uint64_t frame) override
    {
        (void) frame;
        JVal msg;
        if (parseWorkletJsonVal (json, msg) && msg.isObj())
            handle (msg);
    }

    void portMessageParsed (const JVal& msg, uint64_t frame) override
    {
        (void) frame;
        if (msg.isObj())
            handle (msg);
    }

    int process (WorkletIO& io, uint64_t frame) override
    {
        if (dead) return 0;
        if (io.outputs.empty() || ! io.outputs[0] || io.outputs[0]->channels < 1) return 1;
        Bus& out = *io.outputs[0];
        const int n = kQuantum;

        while (scriptAt < script.size() && script[scriptAt].f < (double) (frame + (uint64_t) n))
        {
            handle (script[scriptAt].m);
            ++scriptAt;
        }

        const Bus* fin = (fxIn && ! io.inputs.empty() && io.inputs[0] && io.inputs[0]->channels >= 1)
            ? io.inputs[0] : nullptr;
        const bool finActive = fin != nullptr && ! fin->silent;
        if (finActive)
        {
            const float* a = fin->ch (0);
            const float* b = fin->channels > 1 ? fin->ch (1) : nullptr;
            for (int i = 0; i < n; i += 4)
            {
                const double x = a[i];
                const double y = b ? (double) b[i] : 0.0;
                if (x > 1e-6 || x < -1e-6 || y > 1e-6 || y < -1e-6)
                {
                    quiet = 0;
                    break;
                }
            }
        }

        if (active == 0 && quiet >= sleepBlocks)
        {
            out.zero();
            return 1;
        }

        if ((int) bL.size() < n)
        {
            bL.resize ((size_t) n, 0.0f);
            bR.resize ((size_t) n, 0.0f);
        }

        control (n);
        voices (n);
        if (finActive)
        {
            const float* a = fin->ch (0);
            const float* b = fin->channels > 1 ? fin->ch (1) : a;
            for (int i = 0; i < n; ++i)
            {
                bL[i] = static_cast<float> ((double) bL[i] + (double) a[i]);
                bR[i] = static_cast<float> ((double) bR[i] + (double) b[i]);
            }
        }
        shape (n);
        formant (n);
        crystal (n);
        shifter (n);
        echo (n);
        space (n);

        float* oL = out.ch (0);
        float* oR = out.channels > 1 ? out.ch (1) : oL;
        const double peak = output (n, oL, oR);
        out.silent = (peak == 0.0);
        return 1;
    }

private:
    struct ScriptEvent
    {
        double f = 0.0;
        JVal m;
    };

    void setRes (const JVal& list)
    {
        int n = 0;
        for (size_t i = 0; i < list.a.size() && n < kNRes; ++i)
        {
            const double hz = toJsNum (&list.a[i]);
            if (hz > 20.0 && hz < sr * 0.45)
                rHz[n++] = hz;
        }
        rN = n;
        rDirty = true;
    }

    void handle (const JVal& m)
    {
        const std::string* tp = m.strFieldPtr ("t");
        if (! tp) return;
        const std::string& t = *tp;
        if (t == "p")
        {
            const double idxD = toJsNum (m.field ("i"));
            const int i = std::isfinite (idxD) ? static_cast<int> (static_cast<int32_t> (idxD)) : 0;
            if (i >= 0 && i < kNPar)
            {
                const double v = toJsNum (m.field ("v"));
                if (v == v)
                    target[i] = v < lo[i] ? lo[i] : (v > hi[i] ? hi[i] : v);
            }
        }
        else if (t == "all")
        {
            const JVal* a = m.field ("v");
            if (a && a->isArr())
            {
                const size_t cnt = std::min ((size_t) kNPar, a->a.size());
                for (size_t i = 0; i < cnt; ++i)
                {
                    const double v = toJsNum (&a->a[i]);
                    if (v == v)
                        target[i] = v < lo[i] ? lo[i] : (v > hi[i] ? hi[i] : v);
                }
            }
        }
        else if (t == "on")
        {
            const double id = toJsNum (m.field ("id"));
            const double hz = toJsNum (m.field ("hz"));
            const JVal* velField = m.field ("vel");
            const double vel = velField ? toJsNum (velField) : 1.0;
            noteOn (id, hz, vel);
        }
        else if (t == "off")
        {
            const double id = toJsNum (m.field ("id"));
            const bool fast = isTruthy (m.field ("fast"));
            for (int v = 0; v < kNV; ++v)
            {
                if (vAct[v] && vId[v] == id)
                {
                    vGate[v] = 0;
                    if (fast) vFast[v] = 1;
                }
            }
        }
        else if (t == "bend")
        {
            const double hz = toJsNum (m.field ("hz"));
            if (hz > 0.0)
            {
                const double id = toJsNum (m.field ("id"));
                const double clamped = hz < 8.0 ? 8.0 : (hz > sr * 0.45 ? sr * 0.45 : hz);
                for (int v = 0; v < kNV; ++v)
                    if (vAct[v] && vId[v] == id)
                        vHz[v] = clamped;
            }
        }
        else if (t == "alloff")
        {
            for (int v = 0; v < kNV; ++v)
                vGate[v] = 0;
        }
        else if (t == "res")
        {
            const JVal* hzArr = m.field ("hz");
            if (hzArr && hzArr->isArr())
                setRes (*hzArr);
        }
        else if (t == "dispose")
        {
            dead = true;
        }
    }

    void noteOn (double id, double hz, double vel)
    {
        if (! (hz > 0.0)) return;
        hz = hz < 8.0 ? 8.0 : (hz > sr * 0.45 ? sr * 0.45 : hz);
        int v = -1;
        for (int i = 0; i < kNV; ++i)
            if (vAct[i] && vId[i] == id) { v = i; break; }
        if (v < 0)
            for (int i = 0; i < kNV; ++i)
                if (! vAct[i]) { v = i; break; }
        if (v < 0)
        {
            double best = std::numeric_limits<double>::infinity();
            for (int i = 0; i < kNV; ++i)
            {
                const double score = vAge[i] + (vGate[i] ? 1e12 : 0.0);
                if (score < best) { best = score; v = i; }
            }
        }
        const bool fresh = ! vAct[v];
        if (! fresh)
        {
            st[14] += vLastL[v];
            st[15] += vLastR[v];
        }
        else
        {
            ++active;
        }
        vF[v] = hz;
        vEnv[v] = 0.0;
        vPrev[v] = 0.0;
        vNSt[v] = 0.0;
        vLastL[v] = 0.0;
        vLastR[v] = 0.0;
        for (int k = 0; k < 5; ++k) vPh[v * 5 + k] = 0.0;
        for (int k = 0; k < kNP * 2; ++k) vSh[v * kNP * 2 + k] = 0.0;
        vAct[v] = 1;
        vGate[v] = 1;
        vFast[v] = 0;
        vStage[v] = 0;
        vMod[v] = 1.0;
        vZap[v] = 1.0;
        vId[v] = id;
        vHz[v] = hz;
        vVel[v] = vel < 0.0 ? 0.0 : (vel > 1.0 ? 1.0 : vel);
        vAge[v] = ++clock;
        vPan[v] = std::fmod ((double) v * 0.6180339887, 1.0) * 2.0 - 1.0;
        quiet = 0;
    }

    void control (int n)
    {
        const double pk = 1.0 - std::exp (-(double) n * isr / 0.02);
        for (int i = 0; i < kNPar; ++i)
            cur[i] += (target[i] - cur[i]) * pk;

        double dt = cur[28] * (double) n * isr;
        int steps = 1;
        while (dt / (double) steps > 0.006) ++steps;
        const double h = dt / (double) steps;
        double x = lz[0], y = lz[1], z = lz[2];
        for (int s = 0; s < steps; ++s)
        {
            const double dx = 10.0 * (y - x);
            const double dy = x * (28.0 - z) - y;
            const double dz = x * y - 2.6666666667 * z;
            x += dx * h;
            y += dy * h;
            z += dz * h;
        }
        if (! (x * x + y * y + z * z < 1e6)) { x = 0.1; y = 0.0; z = 20.0; }
        lz[0] = x;
        lz[1] = y;
        lz[2] = z;

        const double mk = 1.0 - std::exp (-(double) n * isr / 0.03);
        mod[0] += (x * 0.05 - mod[0]) * mk;
        mod[1] += (y * 0.037 - mod[1]) * mk;
        mod[2] += ((z - 25.0) * 0.05 - mod[2]) * mk;
        mod[3] = cur[37] * cur[38];
    }

    void voices (int n)
    {
        const float* SIN = tables.sinTab.data();
        const double m0 = mod[0], m1 = mod[1], macro = mod[3];
        double baseFold = cur[11] + cur[29] * m0 * 0.6 + macro * 0.5;
        baseFold = baseFold < 0.0 ? 0.0 : (baseFold > 1.0 ? 1.0 : baseFold);
        double fmScale = 1.0 + cur[30] * m1 * 1.2 + macro * 1.5;
        if (fmScale < 0.0) fmScale = 0.0;

        const double baseAB = cur[2] * fmScale * 0.159154943;
        const double baseBC = cur[3] * fmScale * 0.159154943;
        const double iCA = cur[4] * 0.159154943;
        const double iSelf = cur[5] * 0.159154943;
        const double rB = cur[0], rC = cur[1], opMix = cur[6], det = cur[7] * 0.00028881;

        const double wm = cur[39];
        const bool hasWm = wm > 0.0005;
        const double subMix = cur[40];
        const bool hasSub = subMix > 0.0005;
        const double ringMix = cur[41];
        const bool hasRing = ringMix > 0.0005;
        const double noiseMix = cur[42];
        const bool hasNoise = noiseMix > 0.0005;
        const double noiseBurst = cur[44];
        const double noiseK = hasNoise ? 1.0 - std::exp (-6.283185307 * (350.0 * std::pow (36.0, cur[43])) * isr) : 0.0;

        const double sus = cur[45];
        const bool hasSus = sus < 0.999;
        const double modDec = cur[46];
        const double decK = 1.0 - std::exp (-isr / modDec);
        const double zapTau = modDec * 0.28 < 0.004 ? 0.004 : modDec * 0.28;
        const double zapK = 1.0 - std::exp (-isr / zapTau);
        const double envFm = cur[47];
        const bool hasEnvFm = envFm > 0.0005;
        const double envPitch = cur[49];
        const bool hasPitch = envPitch > 0.01 || envPitch < -0.01;

        const double atkK = 1.0 - std::exp (-isr / cur[16]);
        const double relK = 1.0 - std::exp (-isr / cur[17]);
        const double fastK = 1.0 - std::exp (-isr / 0.045);
        const double gk = cur[18] < 0.001 ? 1.0 : 1.0 - std::exp (-isr / cur[18]);

        // Shepard stack positions for this block
        const double shepMix = cur[8];
        const bool shepOn = shepMix > 0.0005;
        if (shepOn)
        {
            const double du = cur[9] * (double) n * isr / (double) kNP;
            const double lnI = std::log (cur[10]);
            double sum = 0.0;
            for (int j = 0; j < kNP; ++j)
            {
                double uu = wrap01 (shU[j] + du);
                shU[j] = uu;
                shR[j] = std::exp (lnI * (double) kNP * (uu - 0.5));
                const double w = 0.5 - 0.5 * std::cos (6.283185307 * uu);
                shW[j] = w;
                sum += w;
            }
            const double norm = sum > 1e-6 ? 1.6 / sum : 0.0;
            for (int j = 0; j < kNP; ++j) shW[j] *= norm;
        }

        // Click decay accumulator from stolen voices
        double cL = st[14], cR = st[15];
        if (cL > 1e-6 || cL < -1e-6 || cR > 1e-6 || cR < -1e-6)
        {
            const double clkDec = std::exp (-isr / 0.0028);
            for (int i = 0; i < n; ++i)
            {
                cL *= clkDec;
                cR *= clkDec;
                bL[i] = static_cast<float> (cL);
                bR[i] = static_cast<float> (cR);
            }
            st[14] = (cL < 1e-6 && cL > -1e-6) ? 0.0 : cL;
            st[15] = (cR < 1e-6 && cR > -1e-6) ? 0.0 : cR;
        }
        else
        {
            std::memset (bL.data(), 0, (size_t) n * sizeof (float));
            std::memset (bR.data(), 0, (size_t) n * sizeof (float));
        }

        const double panMod = cur[33] * m1;
        double peakMod = 0.0, hzSum = 0.0;
        int hzCnt = 0;
        // Exact JS int32 ToInt32 conversion for initial 2463534242 -> -1831433054
        int32_t rng = static_cast<int32_t> (static_cast<int64_t> (st[8]));

        for (int v = 0; v < kNV; ++v)
        {
            if (! vAct[v]) continue;
            const int q = v * 5;
            double pa = vPh[q], pr = vPh[q + 1], pb = vPh[q + 2], pc = vPh[q + 3], ps = vPh[q + 4];
            double prev = vPrev[v], f = vF[v], env = vEnv[v], modE = vMod[v], zapE = vZap[v], nst = vNSt[v];
            uint8_t stage = vStage[v];
            const double ft = vHz[v];
            const uint8_t gate = vGate[v];
            const double vel = vVel[v];
            const double rk = (vFast[v] && fastK > relK) ? fastK : relK;

            double pan = vPan[v] * 0.55 + panMod * ((v & 1) ? -1.0 : 1.0);
            pan = pan < -1.0 ? -1.0 : (pan > 1.0 ? 1.0 : pan);
            const double gl = std::cos ((pan + 1.0) * 0.7853981634) * vel * 0.26;
            const double gr = std::sin ((pan + 1.0) * 0.7853981634) * vel * 0.26;
            const int so = v * kNP * 2;

            double pMul = 1.0, pStep = 1.0;
            if (hasPitch && zapE > 1e-5)
            {
                const double zEnd = zapE * std::exp (-(double) n * isr / zapTau);
                pMul = std::pow (2.0, envPitch * zapE * 0.083333333333);
                const double pEnd = std::pow (2.0, envPitch * zEnd * 0.083333333333);
                pStep = std::pow (pEnd / pMul, 1.0 / (double) n);
            }
            const double blkInc = f * pMul * isr;
            const float* rich = blkInc < 0.028 ? tables.r0.data()
                              : blkInc < 0.056 ? tables.r1.data()
                              : blkInc < 0.112 ? tables.r2.data()
                              : blkInc < 0.225 ? tables.r3.data()
                                               : SIN;

            const double fmMul = hasEnvFm ? (1.0 - envFm * 0.82 + envFm * 1.45 * modE) : 1.0;
            const double iAB = baseAB * fmMul;
            const double iBC = baseBC * fmMul;
            double fold = hasEnvFm ? baseFold + envFm * modE * 0.45 : baseFold;
            if (fold > 1.0) fold = 1.0;
            const double foldG = (1.0 + fold * 7.0) * 0.25;
            const double foldMix = fold * 5.0 > 1.0 ? 1.0 : fold * 5.0;

            double sL = 0.0, sR = 0.0;
            for (int i = 0; i < n; ++i)
            {
                f += (ft - f) * gk;
                pMul *= pStep;
                const double inc = f * pMul * isr;

                // C <- A, B <- C
                pc = wrap01 (pc + inc * rC);
                double p = wrap01 (pc + iCA * prev);
                double x = p * kTS;
                int k = static_cast<int> (x);
                const double cOut = inc * rC < 0.47
                    ? (double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k)
                    : 0.0;

                pb = wrap01 (pb + inc * rB);
                p = wrap01 (pb + iBC * cOut);
                x = p * kTS;
                k = static_cast<int> (x);
                const double bOut = inc * rB < 0.47
                    ? (double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k)
                    : 0.0;

                const double pm = iAB * bOut + iSelf * prev;

                // A, twice (left / right slightly detuned)
                pa = wrap01 (pa + inc * (1.0 + det));
                pr = wrap01 (pr + inc * (1.0 - det));

                p = wrap01 (pa + pm);
                x = p * kTS;
                k = static_cast<int> (x);
                double aL = (double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k);
                if (hasWm)
                    aL += (((double) rich[k] + ((double) rich[k + 1] - (double) rich[k]) * (x - (double) k)) - aL) * wm;

                p = wrap01 (pr + pm);
                x = p * kTS;
                k = static_cast<int> (x);
                double aR = (double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k);
                if (hasWm)
                    aR += (((double) rich[k] + ((double) rich[k + 1] - (double) rich[k]) * (x - (double) k)) - aR) * wm;

                if (shepOn)
                {
                    double sL2 = 0.0, sR2 = 0.0;
                    for (int j = 0; j < kNP; ++j)
                    {
                        const double fi = inc * shR[j];
                        if (fi > 0.47 || fi < 0.00018) continue;
                        const double w = shW[j];
                        const int s2 = so + j * 2;
                        double ph = wrap01 (vSh[s2] + fi * (1.0 + det));
                        vSh[s2] = ph;
                        p = wrap01 (ph + pm);
                        x = p * kTS;
                        k = static_cast<int> (x);
                        sL2 += w * ((double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k));

                        ph = wrap01 (vSh[s2 + 1] + fi * (1.0 - det));
                        vSh[s2 + 1] = ph;
                        p = wrap01 (ph + pm);
                        x = p * kTS;
                        k = static_cast<int> (x);
                        sR2 += w * ((double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k));
                    }
                    aL += (sL2 - aL) * shepMix;
                    aR += (sR2 - aR) * shepMix;
                }

                prev = (aL + aR) * 0.5;
                double yL = aL + (bOut - aL) * opMix;
                double yR = aR + (bOut - aR) * opMix;

                if (hasRing)
                {
                    yL += (aL * bOut - yL) * ringMix;
                    yR += (aR * bOut - yR) * ringMix;
                }

                if (hasSub)
                {
                    ps = wrap01 (ps + inc * 0.5);
                    x = ps * kTS;
                    k = static_cast<int> (x);
                    const double sv = ((double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k)) * subMix * 0.65;
                    yL += sv;
                    yR += sv;
                }

                if (foldMix > 0.0)
                {
                    p = wrap01 (yL * foldG);
                    x = p * kTS;
                    k = static_cast<int> (x);
                    yL += (((double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k)) - yL) * foldMix;

                    p = wrap01 (yR * foldG);
                    x = p * kTS;
                    k = static_cast<int> (x);
                    yR += (((double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k)) - yR) * foldMix;
                }

                if (hasNoise)
                {
                    uint32_t u = static_cast<uint32_t> (rng);
                    u ^= u << 13;
                    u ^= u >> 17;
                    u ^= u << 5;
                    rng = static_cast<int32_t> (u);
                    const double wn = (double) rng * 4.656612875245797e-10;
                    nst += (wn - nst) * noiseK;
                    const double nEnv = (1.0 - noiseBurst) + noiseBurst * modE * modE;
                    const double nv = nst * noiseMix * nEnv * 0.75;
                    yL += nv;
                    yR += nv;
                }

                if (gate)
                {
                    if (! hasSus)
                    {
                        env += (1.0 - env) * atkK;
                    }
                    else if (stage == 0)
                    {
                        env += (1.0 - env) * atkK;
                        if (env >= 0.992) stage = 1;
                    }
                    else
                    {
                        env += (sus - env) * decK;
                    }
                }
                else
                {
                    env -= env * rk;
                }

                if (modE > 1e-6) modE -= modE * decK; else modE = 0.0;
                if (zapE > 1e-6) zapE -= zapE * zapK; else zapE = 0.0;

                sL = yL * env * gl;
                sR = yR * env * gr;
                bL[i] = static_cast<float> ((double) bL[i] + sL);
                bR[i] = static_cast<float> ((double) bR[i] + sR);
            }

            vPh[q] = pa;
            vPh[q + 1] = pr;
            vPh[q + 2] = pb;
            vPh[q + 3] = pc;
            vPh[q + 4] = ps;
            vPrev[v] = prev;
            vF[v] = f;
            vEnv[v] = env;
            vMod[v] = modE;
            vZap[v] = zapE;
            vNSt[v] = nst;
            vStage[v] = stage;
            vLastL[v] = sL;
            vLastR[v] = sR;

            const double mEff = modE * (gate ? 1.0 : env);
            if (mEff > peakMod) peakMod = mEff;
            hzSum += f;
            ++hzCnt;
            if (! gate && env < 2e-5)
            {
                vAct[v] = 0;
                vId[v] = -1.0;
                vLastL[v] = 0.0;
                vLastR[v] = 0.0;
                --active;
            }
        }

        st[8] = (double) rng;
        st[9] += (peakMod - st[9]) * (1.0 - std::exp (-(double) n * isr / 0.012));
        if (hzCnt > 0) st[10] = hzSum / (double) hzCnt;
    }

    void shape (int n)
    {
        const double m2 = mod[2], macro = mod[3];
        // Dust (sample and hold)
        if (cur[15] > 0.002)
        {
            const double period = 1.0 + cur[15] * cur[15] * 60.0;
            double ph = st[0], hl = st[1], hr = st[2];
            for (int i = 0; i < n; ++i)
            {
                ph += 1.0;
                if (ph >= period)
                {
                    ph -= period;
                    hl = bL[i];
                    hr = bR[i];
                }
                bL[i] = static_cast<float> (hl);
                bR[i] = static_cast<float> (hr);
            }
            st[0] = ph;
            st[1] = hl;
            st[2] = hr;
        }

        // Morphing state variable filter (TPT) with keytracking, mod envelope & Pad Y routing
        double fc = cur[12] * std::pow (2.0, cur[34] * m2 * 3.0 + cur[55] * macro * 3.0 + cur[48] * st[9] * 4.0);
        if (cur[50] > 0.001 && st[10] > 20.0)
            fc *= std::pow (st[10] / 220.0, cur[50]);
        fc = fc < 25.0 ? 25.0 : (fc > sr * 0.45 ? sr * 0.45 : fc);

        if (fc < 19000.0 || cur[14] > 0.001 || cur[13] > 0.12)
        {
            const double g = std::tan (kPi * fc * isr);
            const double kq = 1.0 / (0.5 + cur[13] * cur[13] * 24.5);
            const double a1 = 1.0 / (1.0 + g * (g + kq));
            const double a2 = g * a1;
            const double a3 = g * a2;
            const double mo = cur[14];
            const double wl = mo < 0.5 ? 1.0 - mo * 2.0 : 0.0;
            const double wb = mo < 0.5 ? mo * 2.0 : 2.0 - mo * 2.0;
            const double wh = mo < 0.5 ? 0.0 : mo * 2.0 - 1.0;

            for (int c = 0; c < 2; ++c)
            {
                float* b = c ? bR.data() : bL.data();
                double i1 = svf[c * 2], i2 = svf[c * 2 + 1];
                for (int i = 0; i < n; ++i)
                {
                    const double x = b[i];
                    const double v3 = x - i2;
                    const double v1 = a1 * i1 + a2 * v3;
                    const double v2 = i2 + a2 * i1 + a3 * v3;
                    i1 = 2.0 * v1 - i1;
                    i2 = 2.0 * v2 - i2;
                    b[i] = static_cast<float> (wl * v2 + wb * v1 + wh * (x - kq * v1 - v2));
                }
                svf[c * 2] = (i1 < 1e-20 && i1 > -1e-20) ? 0.0 : i1;
                svf[c * 2 + 1] = (i2 < 1e-20 && i2 > -1e-20) ? 0.0 : i2;
            }
        }
    }

    void formant (int n)
    {
        const double mix = cur[51];
        if (mix <= 0.001) return;

        double vow = cur[52] + cur[55] * mod[3] * 0.45 + cur[34] * mod[1] * 0.3;
        vow = vow < 0.0 ? 0.0 : (vow > 1.0 ? 1.0 : vow);
        const double pos = vow * 4.0;
        int idx = static_cast<int> (pos);
        if (idx > 3) idx = 3;
        const double fr = pos - (double) idx;
        const double maxF = sr * 0.42;

        double f1 = kVF1[idx] + (kVF1[idx + 1] - kVF1[idx]) * fr; if (f1 > maxF) f1 = maxF;
        double f2 = kVF2[idx] + (kVF2[idx + 1] - kVF2[idx]) * fr; if (f2 > maxF) f2 = maxF;
        double f3 = kVF3[idx] + (kVF3[idx + 1] - kVF3[idx]) * fr; if (f3 > maxF) f3 = maxF;

        const double kq1 = 0.18, kq2 = 0.10, kq3 = 0.085;
        const double g1 = std::tan (kPi * f1 * isr), a11 = 1.0 / (1.0 + g1 * (g1 + kq1)), a12 = g1 * a11, a13 = g1 * a12;
        const double g2 = std::tan (kPi * f2 * isr), a21 = 1.0 / (1.0 + g2 * (g2 + kq2)), a22 = g2 * a21, a23 = g2 * a22;
        const double g3 = std::tan (kPi * f3 * isr), a31 = 1.0 / (1.0 + g3 * (g3 + kq3)), a32 = g3 * a31, a33 = g3 * a32;

        const double w1 = kq1 * 0.85, w2 = kq2 * 2.2, w3 = kq3 * 2.4;
        for (int c = 0; c < 2; ++c)
        {
            float* b = c ? bR.data() : bL.data();
            const int o = c * 6;
            double s11 = fmS[o], s12 = fmS[o + 1];
            double s21 = fmS[o + 2], s22 = fmS[o + 3];
            double s31 = fmS[o + 4], s32 = fmS[o + 5];
            for (int i = 0; i < n; ++i)
            {
                const double x = b[i];
                const double v13 = x - s12, v11 = a11 * s11 + a12 * v13, v12 = s12 + a12 * s11 + a13 * v13;
                s11 = 2.0 * v11 - s11; s12 = 2.0 * v12 - s12;
                const double v23 = x - s22, v21 = a21 * s21 + a22 * v23, v22 = s22 + a22 * s21 + a23 * v23;
                s21 = 2.0 * v21 - s21; s22 = 2.0 * v22 - s22;
                const double v33 = x - s32, v31 = a31 * s31 + a32 * v33, v32 = s32 + a32 * s31 + a33 * v33;
                s31 = 2.0 * v31 - s31; s32 = 2.0 * v32 - s32;
                const double wet = v11 * w1 + v21 * w2 + v31 * w3;
                b[i] = static_cast<float> (x + (wet - x) * mix);
            }
            fmS[o]     = (s11 < 1e-20 && s11 > -1e-20) ? 0.0 : s11;
            fmS[o + 1] = (s12 < 1e-20 && s12 > -1e-20) ? 0.0 : s12;
            fmS[o + 2] = (s21 < 1e-20 && s21 > -1e-20) ? 0.0 : s21;
            fmS[o + 3] = (s22 < 1e-20 && s22 > -1e-20) ? 0.0 : s22;
            fmS[o + 4] = (s31 < 1e-20 && s31 > -1e-20) ? 0.0 : s31;
            fmS[o + 5] = (s32 < 1e-20 && s32 > -1e-20) ? 0.0 : s32;
        }
    }

    void crystal (int n)
    {
        if (cur[26] > 0.001 && rN > 0)
        {
            if (rDirty || st[7] != cur[27])
            {
                st[7] = cur[27];
                rDirty = false;
                for (int r = 0; r < rN; ++r)
                {
                    const double w = 6.283185307 * rHz[r] * isr;
                    const double R = std::exp (-w / (2.0 * st[7]));
                    rA1[r] = 2.0 * R * std::cos (w);
                    rA2[r] = R * R;
                    rG[r] = (1.0 - R * R) * 0.5;
                }
            }
            const double mix = cur[26];
            const double comp = 1.4 / std::sqrt ((double) rN);
            for (int r = 0; r < rN; ++r)
            {
                const double a1 = rA1[r], a2 = rA2[r], g = rG[r] * comp * mix;
                const double toL = (r & 1) ? 0.35 : 1.0;
                const double toR = (r & 1) ? 1.0 : 0.35;
                double y1 = rY[r * 2], y2 = rY[r * 2 + 1];
                for (int i = 0; i < n; ++i)
                {
                    const double x = ((double) bL[i] + (double) bR[i]) * 0.5;
                    const double y = x + a1 * y1 - a2 * y2;
                    y2 = y1;
                    y1 = y;
                    bL[i] = static_cast<float> ((double) bL[i] + y * g * toL);
                    bR[i] = static_cast<float> ((double) bR[i] + y * g * toR);
                }
                rY[r * 2]     = (y1 < 1e-20 && y1 > -1e-20) ? 0.0 : y1;
                rY[r * 2 + 1] = (y2 < 1e-20 && y2 > -1e-20) ? 0.0 : y2;
            }
        }
    }

    void shifter (int n)
    {
        if (cur[20] > 0.001)
        {
            const float* SIN = tables.sinTab.data();
            const double hz = cur[19] + cur[31] * mod[0] * 220.0;
            const double inc = hz * isr;
            const double mix = cur[20];
            double ph = st[3];
            for (int i = 0; i < n; ++i)
            {
                ph = wrap01 (ph + inc);
                double x = ph * kTS;
                int k = static_cast<int> (x);
                const double sn = (double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k);
                const double p = wrap01 (ph + 0.25);
                x = p * kTS;
                k = static_cast<int> (x);
                const double cs = (double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k);
                for (int c = 0; c < 2; ++c)
                {
                    float* b = c ? bR.data() : bL.data();
                    const int o = c * kHSize;
                    const double inp = b[i];
                    double v = inp;
                    for (int s = 0; s < 4; ++s)
                    {
                        const int q = o + s * 4;
                        const double y = kHA[s] * (v + H[q + 3]) - H[q + 1];
                        H[q + 1] = H[q];
                        H[q] = v;
                        H[q + 3] = H[q + 2];
                        H[q + 2] = y;
                        v = y;
                    }
                    const double I = H[o + 32];
                    H[o + 32] = v;
                    v = inp;
                    for (int s = 0; s < 4; ++s)
                    {
                        const int q = o + 16 + s * 4;
                        const double y = kHB[s] * (v + H[q + 3]) - H[q + 1];
                        H[q + 1] = H[q];
                        H[q] = v;
                        H[q + 3] = H[q + 2];
                        H[q + 2] = y;
                        v = y;
                    }
                    b[i] = static_cast<float> (inp + ((I * cs - v * sn) - inp) * mix);
                }
            }
            st[3] = ph;
        }
    }

    void echo (int n)
    {
        const float* SIN = tables.sinTab.data();
        const int mask = dMask;
        const int size = dSize;
        const double fb = cur[22], mix = cur[23], cross = cur[25] * 0.5, rightRatio = 1.0 + cur[25] * 0.5;
        double targetD = cur[21] * (1.0 + cur[32] * mod[2] * 0.35) * sr;
        const double maxD = (double) (dSize - 4) / rightRatio;
        targetD = targetD < 8.0 ? 8.0 : (targetD > maxD ? maxD : targetD);

        const double inc = cur[24] * isr;
        const bool spin = inc != 0.0;
        const double damp = cur[53];
        const bool hasDamp = damp > 0.001;
        const double dampK = hasDamp
            ? 1.0 - std::exp (-6.283185307 * (18000.0 * std::pow (700.0 / 18000.0, damp)) * isr)
            : 1.0;

        int w = dW;
        double dCur = st[5], ph = st[4], edL = st[11], edR = st[12];
        for (int i = 0; i < n; ++i)
        {
            dCur += (targetD - dCur) * 0.00025;
            double pos = (double) w - dCur + (double) size;
            int i0Raw = static_cast<int> (pos);
            double fr = pos - (double) i0Raw;
            int i0 = i0Raw & mask;
            const double eL = (double) dL[i0] + ((double) dL[(i0 + 1) & mask] - (double) dL[i0]) * fr;

            pos = (double) w - dCur * rightRatio + (double) size;
            i0Raw = static_cast<int> (pos);
            fr = pos - (double) i0Raw;
            i0 = i0Raw & mask;
            const double eR = (double) dR[i0] + ((double) dR[(i0 + 1) & mask] - (double) dR[i0]) * fr;

            double fL = eL + (eR - eL) * cross;
            double fR = eR + (eL - eR) * cross;

            if (spin)
            {
                ph = wrap01 (ph + inc);
                double x = ph * kTS;
                int k = static_cast<int> (x);
                const double sn = (double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k);
                const double p = wrap01 (ph + 0.25);
                x = p * kTS;
                k = static_cast<int> (x);
                const double cs = (double) SIN[k] + ((double) SIN[k + 1] - (double) SIN[k]) * (x - (double) k);
                for (int c = 0; c < 2; ++c)
                {
                    const int o = (2 + c) * kHSize;
                    const double inp = c ? fR : fL;
                    double v = inp;
                    for (int s = 0; s < 4; ++s)
                    {
                        const int q = o + s * 4;
                        const double y = kHA[s] * (v + H[q + 3]) - H[q + 1];
                        H[q + 1] = H[q];
                        H[q] = v;
                        H[q + 3] = H[q + 2];
                        H[q + 2] = y;
                        v = y;
                    }
                    const double I = H[o + 32];
                    H[o + 32] = v;
                    v = inp;
                    for (int s = 0; s < 4; ++s)
                    {
                        const int q = o + 16 + s * 4;
                        const double y = kHB[s] * (v + H[q + 3]) - H[q + 1];
                        H[q + 1] = H[q];
                        H[q] = v;
                        H[q + 3] = H[q + 2];
                        H[q + 2] = y;
                        v = y;
                    }
                    if (c) fR = I * cs + v * sn;
                    else fL = I * cs - v * sn;
                }
            }

            if (hasDamp)
            {
                edL += (fL - edL) * dampK;
                edR += (fR - edR) * dampK;
                fL = edL;
                fR = edR;
            }

            fL *= fb;
            fR *= fb;
            fL = fL > 3.0 ? 1.0 : (fL < -3.0 ? -1.0 : fL * (27.0 + fL * fL) / (27.0 + 9.0 * fL * fL));
            fR = fR > 3.0 ? 1.0 : (fR < -3.0 ? -1.0 : fR * (27.0 + fR * fR) / (27.0 + 9.0 * fR * fR));
            dL[w] = static_cast<float> ((double) bL[i] + fL);
            dR[w] = static_cast<float> ((double) bR[i] + fR);
            w = (w + 1) & mask;
            bL[i] = static_cast<float> ((double) bL[i] + eL * mix);
            bR[i] = static_cast<float> ((double) bR[i] + eR * mix);
        }

        dW = w;
        st[5] = dCur;
        st[4] = ph;
        st[11] = (edL < 1e-20 && edL > -1e-20) ? 0.0 : edL;
        st[12] = (edR < 1e-20 && edR > -1e-20) ? 0.0 : edR;
    }

    void space (int n)
    {
        const double spMix = cur[54];
        if (spMix <= 0.001)
        {
            if (st[13] != 0.0)
            {
                std::fill (spAL1.begin(), spAL1.end(), 0.0f);
                std::fill (spAL2.begin(), spAL2.end(), 0.0f);
                std::fill (spAR1.begin(), spAR1.end(), 0.0f);
                std::fill (spAR2.begin(), spAR2.end(), 0.0f);
                std::fill (spTL.begin(), spTL.end(), 0.0f);
                std::fill (spTR.begin(), spTR.end(), 0.0f);
                spLp.fill (0.0);
                st[13] = 0.0;
            }
            return;
        }
        st[13] = 1.0;

        const int lAL1 = (int) spAL1.size(), lAL2 = (int) spAL2.size();
        const int lAR1 = (int) spAR1.size(), lAR2 = (int) spAR2.size();
        const int lTL = (int) spTL.size(), lTR = (int) spTR.size();
        int p0 = (int) spPos[0], p1 = (int) spPos[1], p2 = (int) spPos[2];
        int p3 = (int) spPos[3], p4 = (int) spPos[4], p5 = (int) spPos[5];
        double lpL = spLp[0], lpR = spLp[1];

        const double g = 0.54;
        const double fb = 0.30 + spMix * 0.54;
        const double wet = spMix * 0.75;
        const double dk = 1.0 - std::exp (-6.283185307 * 4200.0 * isr);

        for (int i = 0; i < n; ++i)
        {
            double xL = bL[i], xR = bR[i];
            double d = spAL1[p0], w = xL + g * d; spAL1[p0] = static_cast<float> (w); xL = d - g * w; if (++p0 >= lAL1) p0 = 0;
            d = spAL2[p1]; w = xL + g * d; spAL2[p1] = static_cast<float> (w); xL = d - g * w; if (++p1 >= lAL2) p1 = 0;
            d = spAR1[p2]; w = xR + g * d; spAR1[p2] = static_cast<float> (w); xR = d - g * w; if (++p2 >= lAR1) p2 = 0;
            d = spAR2[p3]; w = xR + g * d; spAR2[p3] = static_cast<float> (w); xR = d - g * w; if (++p3 >= lAR2) p3 = 0;

            const double oL = spTL[p4], oR = spTR[p5];
            lpL += (oL - lpL) * dk;
            lpR += (oR - lpR) * dk;
            spTL[p4] = static_cast<float> (xL + lpR * fb);
            spTR[p5] = static_cast<float> (xR - lpL * fb);
            if (++p4 >= lTL) p4 = 0;
            if (++p5 >= lTR) p5 = 0;

            bL[i] = static_cast<float> ((double) bL[i] + lpL * wet);
            bR[i] = static_cast<float> ((double) bR[i] + lpR * wet);
        }

        spPos[0] = p0; spPos[1] = p1; spPos[2] = p2;
        spPos[3] = p3; spPos[4] = p4; spPos[5] = p5;
        spLp[0] = (lpL < 1e-20 && lpL > -1e-20) ? 0.0 : lpL;
        spLp[1] = (lpR < 1e-20 && lpR > -1e-20) ? 0.0 : lpR;
    }

    void clearDelayAndFilterMemories (bool clearVoicePrevAndNoise)
    {
        svf.fill (0.0);
        fmS.fill (0.0);
        rY.fill (0.0);
        H.fill (0.0);
        std::fill (dL.begin(), dL.end(), 0.0f);
        std::fill (dR.begin(), dR.end(), 0.0f);
        std::fill (spAL1.begin(), spAL1.end(), 0.0f);
        std::fill (spAL2.begin(), spAL2.end(), 0.0f);
        std::fill (spAR1.begin(), spAR1.end(), 0.0f);
        std::fill (spAR2.begin(), spAR2.end(), 0.0f);
        std::fill (spTL.begin(), spTL.end(), 0.0f);
        std::fill (spTR.begin(), spTR.end(), 0.0f);
        spLp.fill (0.0);
        dc.fill (0.0);
        if (clearVoicePrevAndNoise)
        {
            vPrev.fill (0.0);
            vNSt.fill (0.0);
        }
        vLastL.fill (0.0);
        vLastR.fill (0.0);
        st[11] = 0.0;
        st[12] = 0.0;
        st[13] = 0.0;
        st[14] = 0.0;
        st[15] = 0.0;
    }

    double output (int n, float* oL, float* oR)
    {
        const double dg = 1.0 + cur[35] * 7.0;
        const double lvl = cur[36] / (1.0 + cur[35] * 0.6);
        double peak = 0.0;
        double x1 = dc[0], y1 = dc[1], x2 = dc[2], y2 = dc[3];

        for (int i = 0; i < n; ++i)
        {
            double x = bL[i];
            double y = x - x1 + 0.9995 * y1;
            x1 = x;
            y1 = y;
            double a = y * dg;
            a = a > 3.0 ? 1.0 : (a < -3.0 ? -1.0 : a * (27.0 + a * a) / (27.0 + 9.0 * a * a));
            a *= lvl;
            oL[i] = static_cast<float> (a);
            if (a > peak) peak = a;
            else if (-a > peak) peak = -a;

            x = bR[i];
            y = x - x2 + 0.9995 * y2;
            x2 = x;
            y2 = y;
            a = y * dg;
            a = a > 3.0 ? 1.0 : (a < -3.0 ? -1.0 : a * (27.0 + a * a) / (27.0 + 9.0 * a * a));
            a *= lvl;
            if (oR != oL) oR[i] = static_cast<float> (a);
            if (a > peak) peak = a;
            else if (-a > peak) peak = -a;
        }

        dc[0] = x1;
        dc[1] = (y1 < 1e-20 && y1 > -1e-20) ? 0.0 : y1;
        dc[2] = x2;
        dc[3] = (y2 < 1e-20 && y2 > -1e-20) ? 0.0 : y2;

        if (! (peak <= 1.5) || ! (y1 == y1) || ! (y2 == y2))
        {
            for (int i = 0; i < n; ++i)
            {
                oL[i] = 0.0f;
                if (oR != oL) oR[i] = 0.0f;
            }
            clearDelayAndFilterMemories (true);
            peak = 0.0;
        }

        st[6] = peak;
        quiet = (active == 0 && peak < 1e-5) ? quiet + 1 : 0;
        if (active == 0 && quiet == sleepBlocks)
            clearDelayAndFilterMemories (false);
        return peak;
    }

    const PsyTables& tables;
    double sr = 48000.0;
    double isr = 1.0 / 48000.0;
    bool dead = false;
    bool fxIn = false;

    std::array<double, kNPar> lo {};
    std::array<double, kNPar> hi {};
    std::array<double, kNPar> target {};
    std::array<double, kNPar> cur {};

    std::array<uint8_t, kNV> vAct {};
    std::array<uint8_t, kNV> vGate {};
    std::array<uint8_t, kNV> vFast {};
    std::array<uint8_t, kNV> vStage {};
    std::array<double, kNV> vId {};
    std::array<double, kNV> vAge {};
    std::array<double, kNV> vHz {};
    std::array<double, kNV> vF {};
    std::array<double, kNV> vVel {};
    std::array<double, kNV> vEnv {};
    std::array<double, kNV> vMod {};
    std::array<double, kNV> vZap {};
    std::array<double, kNV> vPan {};
    std::array<double, kNV * 5> vPh {};
    std::array<double, kNV> vPrev {};
    std::array<double, kNV> vNSt {};
    std::array<double, kNV * kNP * 2> vSh {};
    std::array<double, kNV> vLastL {};
    std::array<double, kNV> vLastR {};

    int active = 0;
    double clock = 0.0;

    std::array<double, kNP> shU {};
    std::array<double, kNP> shR {};
    std::array<double, kNP> shW {};

    std::vector<float> bL;
    std::vector<float> bR;

    std::array<double, 4> svf {};
    std::array<double, 12> fmS {};
    std::array<double, 16> st {};

    std::array<double, kNRes> rHz {};
    std::array<double, kNRes> rA1 {};
    std::array<double, kNRes> rA2 {};
    std::array<double, kNRes> rG {};
    std::array<double, kNRes * 2> rY {};
    int rN = 0;
    bool rDirty = true;

    std::array<double, kHSize * 4> H {};

    int dSize = 0;
    int dMask = 0;
    std::vector<float> dL;
    std::vector<float> dR;
    int dW = 0;

    std::vector<float> spAL1;
    std::vector<float> spAL2;
    std::vector<float> spAR1;
    std::vector<float> spAR2;
    std::vector<float> spTL;
    std::vector<float> spTR;
    std::array<double, 6> spPos {};
    std::array<double, 2> spLp {};

    std::array<double, 4> dc {};
    std::array<double, 3> lz {};
    std::array<double, 4> mod {};

    int quiet = 0;
    int sleepBlocks = 0;

    std::vector<ScriptEvent> script;
    size_t scriptAt = 0;
};
} // namespace

std::unique_ptr<NativeWorkletProcessor> createPsyLabProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson)
{
    return std::make_unique<NativePsyLabProcessor> (ctx, nodeId, optionsJson);
}
} // namespace xg
