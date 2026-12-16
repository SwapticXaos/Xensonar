// Native C++ AudioWorklet processor for "xensonar-myzel-g" (Myzel G2 spatial organ + Cosmos Web synth).
// Bit-faithful, zero-GC port of createMyzelGDSP + XensonarMyzelGProcessor (src/audio/09_myzel_g_dsp.js).
#include "xg_native_worklets.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <limits>
#include <string>
#include <vector>

namespace xg
{
namespace
{
constexpr double kTau = 6.283185307179586476925286766559;
constexpr double kPi = 3.1415926535897932384626433832795;
constexpr double kSqrt1_2 = 0.70710678118654752440084436210485;

inline double clampVal (double v, double lo = 0.0, double hi = 1.0)
{
    return std::max (lo, std::min (hi, std::isfinite (v) ? v : lo));
}

inline double jsRound (double x)
{
    return std::floor (x + 0.5);
}

inline double optNumField (const JVal& obj, const char* key, double fallback)
{
    const JVal* f = obj.field (key);
    if (! f || f->isNull()) return fallback;
    if (f->isNum() || f->isBool()) return std::isfinite (f->n) ? f->n : std::numeric_limits<double>::quiet_NaN();
    return std::numeric_limits<double>::quiet_NaN();
}

inline double finiteArrNum (const JVal* arr, size_t idx, double fallback)
{
    if (! arr || ! arr->isArr() || idx >= arr->a.size()) return fallback;
    const JVal& v = arr->a[idx];
    if ((v.isNum() || v.isBool()) && std::isfinite (v.n)) return v.n;
    return fallback;
}

inline double finiteFieldNum (const JVal& obj, const char* key, double fallback)
{
    const JVal* f = obj.field (key);
    if (! f || f->isNull()) return fallback;
    if ((f->isNum() || f->isBool()) && std::isfinite (f->n)) return f->n;
    return fallback;
}

inline bool jvalToIdString (const JVal* v, std::string& out)
{
    if (! v || v->isNull()) return false;
    if (v->isStr()) { out = v->s; return true; }
    if (v->isNum()) { out = workletFmtNum (v->n); return true; }
    if (v->isBool()) { out = (v->n != 0.0) ? "true" : "false"; return true; }
    return false;
}

class NativeMyzelGProcessor final : public NativeWorkletProcessor
{
public:
    static constexpr int kTableSize = 4096;
    static constexpr int kNodes = 12;
    static constexpr int kRetiring = 3;
    static constexpr int kPartials = 10;
    static constexpr int kBodySize = 4096;
    static constexpr int kBodyMask = kBodySize - 1;
    static constexpr int kWeb = 16;
    static constexpr int kWP = 4;

    enum OrganKind : int8_t
    {
        kKindNone = -1,
        kResonator = 0,
        kFormantFilter = 1,
        kSpectralTilt = 2,
        kWavefolder = 3,
        kSubHarmonic = 4,
        kShimmerDelay = 5,
        kCombFilter = 6,
        kGrainBlur = 7,
        kDrive = 8,
        kChorus = 9,
        kBitcrusher = 10,
        kKindCount = 11
    };

    static constexpr const char* kKindNames[kKindCount] = {
        "resonator", "formant_filter", "spectral_tilt", "wavefolder", "sub_harmonic",
        "shimmer_delay", "comb_filter", "grain_blur", "drive", "chorus", "bitcrusher"
    };

    static OrganKind parseKind (const std::string& s)
    {
        for (int i = 0; i < kKindCount; ++i)
            if (s == kKindNames[i]) return (OrganKind) i;
        return kKindNone;
    }

    enum ParamIdx : int
    {
        P_Active = 0, P_Root, P_Frequency, P_NeighbourFrequency, P_Presence, P_Neighbour, P_Motion,
        P_Brightness, P_Tension, P_Body, P_Level, P_Pan, P_Roughness, P_RootLevel, P_BallLevel,
        P_NodeLevel, P_BallToneLevel, P_BallToneHz, P_BallToneGate, P_Density, P_Spread, P_Hollow,
        P_Bloom, P_Openness, P_Retention, P_Gesture, P_WebLevel, P_ToneMetal,
        P_Count
    };

    static constexpr const char* kParamNames[P_Count] = {
        "active", "root", "frequency", "neighbourFrequency", "presence", "neighbour", "motion",
        "brightness", "tension", "body", "level", "pan", "roughness", "rootLevel", "ballLevel",
        "nodeLevel", "ballToneLevel", "ballToneHz", "ballToneGate", "density", "spread", "hollow",
        "bloom", "openness", "retention", "gesture", "webLevel", "toneMetal"
    };

    enum CosmosIdx : int
    {
        C_RootScale = 0, C_ChordRatio, C_SpectralTilt, C_HarmonicWarp, C_OddBias, C_FormantA,
        C_FormantB, C_FormantSharpness, C_PulseRate, C_PulseDepth, C_FlutterRate, C_FlutterDepth,
        C_StereoWidth, C_BodyFreqA, C_BodyFreqB, C_BodyFeedback, C_BodyMix, C_DetuneCents,
        C_Count
    };

    struct ChannelState
    {
        std::vector<float> ring;
        double low = 0.0, env = 0.0, held = 0.0, hold = 0.0, subphase = 0.0;
        std::array<double, 12> filter {};
        double dcX = 0.0, dcY = 0.0, aa1 = 0.0, aa2 = 0.0, previous = 0.0;
    };

    struct Organ
    {
        std::string id;
        OrganKind type = kKindNone;
        double hz = 220.0, targetHz = 220.0;
        double power = 0.0, goal = 0.0;
        double x = 0.5, y = 0.5, targetX = 0.5, targetY = 0.5;
        double memory = 1.7, coupling = 0.0;
        double partnerA = 0.0, partnerB = 0.0;
        int cursor = 0;
        int64_t lastFrame = 0;
        ChannelState channels[2];
        std::array<double, 24> coeff {};

        OrganKind preparedType = kKindNone;
        double preparedHz = 0.0, preparedY = 0.0, preparedCoupling = 0.0;
        double preparedA = 0.0, preparedB = 0.0, preparedVowel = 0.0;
    };

    NativeMyzelGProcessor (Context& c, int nid, const std::string& /*optionsJson*/)
        : ctx (c), nodeId (nid)
    {
        rate = std::max (8000.0, std::min (192000.0, std::isfinite (c.sampleRate) ? c.sampleRate : 48000.0));
        lag = (int) std::ceil (rate * 0.34) + 4;
        for (int i = 0; i <= kTableSize; ++i)
            sine[(size_t) i] = std::sin ((double) i / (double) kTableSize * kTau);

        for (auto& n : nodes) initOrgan (n);
        for (auto& n : retiring) initOrgan (n);
        route.fill (-1);
        wanted.fill (-1);

        defaults = {
            0.0, 165.0, 220.0, 220.0, 0.5, 0.0, 0.0,
            0.6, 0.3, 0.6, 0.7, 0.0, 0.0, 0.62, 0.34,
            0.78, 1.0, 0.0, 1.0, 0.3, 0.4, 0.4,
            0.4, 0.5, 0.5, 0.5, 0.0, 0.0
        };
        params = defaults;
        smooth = defaults;

        voicePanL.fill (1.0);
        voicePanR.fill (1.0);
        cosmosGoal = {
            1.0, 1.5, 0.0, 1.0, 0.0, 2.5,
            6.5, 0.5, 1.2, 0.0, 8.0, 0.0,
            0.35, 220.0, 330.0, 0.0, 0.0, 0.0
        };
        cosmosSmooth = cosmosGoal;

        controlStep = 1.0 - std::exp (-1.0 / (rate * 0.045));
        gainStep = 1.0 - std::exp (-1.0 / (rate * 0.065));
        lowCoefficient = 1.0 - std::exp (-kTau * 850.0 / rate);
        fadeStep = 1.0 / (rate * 0.14);

        webTick = std::max (32, (int) jsRound (rate * 0.0025));
        webTickSec = (double) webTick / rate;
        webRing = (int) std::ceil (1.9 / webTickSec) + 2;

        webRadius.fill (0.3);
        webPanL.fill (kSqrt1_2);
        webPanR.fill (kSqrt1_2);
        webPanGoalL.fill (kSqrt1_2);
        webPanGoalR.fill (kSqrt1_2);
        webDecay.fill (0.99);
        webRe.fill (1.0);
        webCos.fill (1.0);
        webPending.assign ((size_t) (kWeb * webRing), 0.0f);

        for (int q = 1; q <= 16; ++q)
        {
            for (int p = q; p < 2 * q && p <= 32; ++p)
            {
                int a = p, b = q;
                while (b) { int t = a % b; a = b; b = t; }
                if (a != 1) continue;
                webRatios.push_back (1200.0 * std::log2 ((double) p / (double) q));
                webRatioValues.push_back (1.0 / (1.0 + std::log2 ((double) (p * q)) / 2.6));
            }
        }
    }

    void onStart() override
    {
        emitWorkletMsg (ctx, nodeId, "{\"type\":\"myzel-ready\",\"version\":\"G2\"}");
    }

    void portMessage (const std::string& json, uint64_t frame) override
    {
        JVal msg;
        if (! parseWorkletJsonVal (json, msg) || ! msg.isObj()) return;
        portMessageParsed (msg, frame);
    }

    void portMessageParsed (const JVal& msg, uint64_t /*frame*/) override
    {
        if (! msg.isObj()) return;
        if (const std::string* type = msg.strFieldPtr ("type"))
        {
            if (*type == "dispose") { running = false; return; }
            if (*type == "inspect") { emitSnapshot(); return; }
        }
        controls (msg);
    }

    int process (WorkletIO& io, uint64_t /*frame*/) override
    {
        if (! running) return 0;
        if (io.outputs.empty() || ! io.outputs[0]) return 1;
        Bus& outBus = *io.outputs[0];
        const int chCountTotal = outBus.channels;
        const int count = kQuantum;
        if (chCountTotal <= 0) return 1;

        if (quietReset && params[P_Active] == 0.0 && smooth[P_Active] < 0.00001
            && routeLength == 0 && retiringLength == 0 && ! pending)
        {
            if (smooth[P_Active] != 0.0)
                for (int i = 0; i < count; ++i)
                    smooth[P_Active] += (params[P_Active] - smooth[P_Active]) * controlStep;
            outBus.zero();
            return 1;
        }

        settleRetiring();
        if (pending && fade >= 1.0) commitRoute();
        if (routeLength && preparedStepFrames != count)
        {
            preparedStepFrames = count;
            preparedRouteStep = 1.0 - std::exp (-(double) count / (rate * 0.065));
        }
        for (int k = 0; k < routeLength; ++k)
        {
            Organ& n = nodes[(size_t) route[(size_t) k]];
            n.hz += (n.targetHz - n.hz) * preparedRouteStep;
            n.x += (n.targetX - n.x) * preparedRouteStep;
            n.y += (n.targetY - n.y) * preparedRouteStep;
            prepare (n);
        }
        for (int k = 0; k < retiringLength; ++k)
            prepare (retiring[(size_t) k]);

        sourceCoefficients (count);

        int movingCount = 0;
        for (int k = 0; k < P_Count; ++k)
        {
            const double val = smooth[(size_t) k];
            const double nextVal = val + (params[(size_t) k] - val) * controlStep;
            if (std::memcmp (&nextVal, &val, sizeof (double)) != 0)
                movingKeys[(size_t) movingCount++] = k;
        }

        for (int v = 0; v < 4; ++v)
        {
            sourceEnabled[(size_t) v] = 0;
            for (int k = 0; k < kPartials; ++k)
            {
                const int idx = v * kPartials + k;
                if (energies[(size_t) idx] != 0.0 || goals[(size_t) idx] != 0.0)
                {
                    sourceEnabled[(size_t) v] = 1;
                    break;
                }
            }
        }

        const bool useCosmos = webLive && (params[P_WebLevel] > 0.0 || smooth[P_WebLevel] > 1e-7);
        const bool cosmosBodyActive = useCosmos && (params[P_RootLevel] + params[P_BallLevel] + params[P_NodeLevel]) > 0.01;
        if (cosmosBodyActive)
        {
            const double targetDelayL = clampVal (rate / std::max (40.0, cosmosSmooth[C_BodyFreqA]), 12.0, (double) (kBodySize - 8));
            const double targetDelayR = clampVal (rate / std::max (40.0, cosmosSmooth[C_BodyFreqB]), 12.0, (double) (kBodySize - 8));
            bodyDelaySmoothL += (targetDelayL - bodyDelaySmoothL) * 0.14;
            bodyDelaySmoothR += (targetDelayR - bodyDelaySmoothR) * 0.14;
        }
        const int dIntL = (int) bodyDelaySmoothL;
        const int dIntR = (int) bodyDelaySmoothR;
        const double bodyDamp = clampVal (0.32 + 0.48 * smooth[P_Brightness], 0.15, 0.88);
        const double bodyFb = cosmosBodyActive ? cosmosSmooth[C_BodyFeedback] * clampVal (smooth[P_WebLevel] / 0.7, 0.0, 1.0) : 0.0;
        const double bodyCross = cosmosBodyActive ? 0.22 * clampVal (cosmosSmooth[C_StereoWidth], 0.0, 1.0) : 0.0;
        const double bodyMix = cosmosBodyActive ? cosmosSmooth[C_BodyMix] * clampVal (smooth[P_WebLevel] / 0.7, 0.0, 1.0) : 0.0;

        const int chCount = std::min (2, chCountTotal);
        float* outL = outBus.ch (0);
        float* outR = chCount > 1 ? outBus.ch (1) : nullptr;
        bool anyNonZero = false;

        for (int i = 0; i < count; ++i)
        {
            for (int k = 0; k < movingCount; ++k)
            {
                const int idx = movingKeys[(size_t) k];
                smooth[(size_t) idx] += (params[(size_t) idx] - smooth[(size_t) idx]) * controlStep;
            }
            if (smooth[P_Active] < 0.00001 && params[P_Active] == 0.0)
            {
                if (! quietReset) { reset(); quietReset = true; }
                for (int ch = 0; ch < chCountTotal; ++ch) outBus.ch (ch)[i] = 0.0f;
                continue;
            }
            quietReset = false;

            double x = 0.0, srcL = 0.0, srcR = 0.0;
            for (int v = 0; v < 4; ++v)
            {
                phases[(size_t) v] += increments[(size_t) v];
                if (phases[(size_t) v] >= 1.0) phases[(size_t) v] -= std::floor (phases[(size_t) v]);
                if (! sourceEnabled[(size_t) v]) continue;
                double vSum = 0.0;
                if (toneMetalUsed && v > 1)
                {
                    const int base = (v - 2) * kPartials;
                    for (int k = 0; k < kPartials; ++k)
                    {
                        const int idx = v * kPartials + k;
                        const int j = base + k;
                        const double re = toneRe[(size_t) j];
                        const double im = toneIm[(size_t) j];
                        energies[(size_t) idx] += (goals[(size_t) idx] - energies[(size_t) idx]) * gainStep;
                        toneRe[(size_t) j] = re * toneCos[(size_t) j] - im * toneSin[(size_t) j];
                        const double next = re * toneSin[(size_t) j] + im * toneCos[(size_t) j];
                        toneIm[(size_t) j] = next;
                        vSum += next * energies[(size_t) idx];
                    }
                }
                else
                {
                    for (int k = 0; k < kPartials; ++k)
                    {
                        const int idx = v * kPartials + k;
                        energies[(size_t) idx] += (goals[(size_t) idx] - energies[(size_t) idx]) * gainStep;
                        vSum += fastSin (phases[(size_t) v] * (double) (k + 1) + (double) v * 0.17) * energies[(size_t) idx];
                    }
                }
                x += vSum;
                if (cosmosBodyActive)
                {
                    srcL += vSum * voicePanL[(size_t) v];
                    srcR += vSum * voicePanR[(size_t) v];
                }
            }

            double webL = cosmosBodyActive ? srcL : x;
            double webR = cosmosBodyActive ? srcR : x;
            if ((webLive || webAwakeCount > 0) && useCosmos)
            {
                if (--webCountdown <= 0) { webStep(); webCountdown = webTick; }
                double l = 0.0, r = 0.0;
                for (int n = 0; n < webVoices; ++n)
                {
                    const int wi = webAwakeList[(size_t) n];
                    const double g = webAmp[(size_t) wi];
                    webEnv[(size_t) wi] += (g - webEnv[(size_t) wi]) * (g > webEnv[(size_t) wi] ? webAttack : webRelease);
                    double v = 0.0;
                    for (int k = 0; k < kWP; ++k)
                    {
                        const int j = wi * kWP + k;
                        const double re = webRe[(size_t) j];
                        const double im = webIm[(size_t) j];
                        const double cs = webCos[(size_t) j];
                        const double sn = webSin[(size_t) j];
                        webRe[(size_t) j] = re * cs - im * sn;
                        const double next = re * sn + im * cs;
                        webIm[(size_t) j] = next;
                        v += next * webPart[(size_t) j];
                    }
                    v *= webEnv[(size_t) wi];
                    l += v * webPanL[(size_t) wi];
                    r += v * webPanR[(size_t) wi];
                }
                const double gain = smooth[P_WebLevel] * 0.22;
                webL += l * gain;
                webR += r * gain;
            }

            if (cosmosBodyActive)
            {
                const double tapL = (double) bodyRingL[(size_t) ((bodyCursor - dIntL) & kBodyMask)];
                const double tapR = (double) bodyRingR[(size_t) ((bodyCursor - dIntR) & kBodyMask)];
                bodyLowL += (tapL - bodyLowL) * bodyDamp;
                bodyLowR += (tapR - bodyLowR) * bodyDamp;
                const double inL = webL + (bodyLowL * (1.0 - bodyCross) + bodyLowR * bodyCross) * bodyFb;
                const double inR = webR + (bodyLowR * (1.0 - bodyCross) - bodyLowL * bodyCross) * bodyFb;
                bodyRingL[(size_t) bodyCursor] = (float) (inL / (1.0 + std::fabs (inL) * 0.35));
                bodyRingR[(size_t) bodyCursor] = (float) (inR / (1.0 + std::fabs (inR) * 0.35));
                bodyCursor = (bodyCursor + 1) & kBodyMask;
                webL = webL * (1.0 - bodyMix * 0.35) + bodyLowL * bodyMix;
                webR = webR * (1.0 - bodyMix * 0.35) + bodyLowR * bodyMix;
            }

            for (int j = 0; j < routeLength; ++j)
            {
                Organ& n = nodes[(size_t) route[(size_t) j]];
                n.power += (n.goal - n.power) * gainStep;
            }
            fade = std::min (1.0, fade + fadeStep);
            const double f = fade * fade * (3.0 - 2.0 * fade);

            double rawOutL = 0.0, rawOutR = 0.0;
            for (int ch = 0; ch < chCount; ++ch)
            {
                const double inp = ch ? webR : webL;
                double y = inp;
                for (int j = 0; j < routeLength; ++j)
                    y = effect (y, nodes[(size_t) route[(size_t) j]], ch);
                if (fade < 1.0)
                {
                    double old = inp;
                    for (int j = 0; j < retiringLength; ++j)
                        old = effect (old, retiring[(size_t) j], ch);
                    y = old * (1.0 - f) + y * f;
                }
                double* dc = ch ? rightStates.data() : leftStates.data();
                const double value = y - dc[0] + 0.996 * dc[1];
                dc[0] = y;
                dc[1] = value;
                if (ch == 0) rawOutL = value;
                else rawOutR = value;
            }

            if (cosmosBodyActive && chCount == 2)
            {
                const double cMix = clampVal (smooth[P_WebLevel] / 0.7, 0.0, 1.0);
                const double wScale = cosmosSmooth[C_StereoWidth];
                const double mid = (rawOutL + rawOutR) * 0.5;
                const double side = ((rawOutL - rawOutR) * 0.5 + (bodyLowL - bodyLowR) * 0.24) * wScale;
                rawOutL = rawOutL * (1.0 - cMix) + (mid + side) * cMix;
                rawOutR = rawOutR * (1.0 - cMix) + (mid - side) * cMix;
            }

            const double panL = smooth[P_Pan] > 0.0 ? 1.0 - smooth[P_Pan] * 0.55 : 1.0;
            const double outLv = rawOutL * smooth[P_Active] * smooth[P_Level] * panL * 0.82;
            const float sL = std::isfinite (outLv) ? (float) std::tanh (outLv) : 0.0f;
            outL[i] = sL;
            if (sL != 0.0f) anyNonZero = true;

            if (outR)
            {
                const double panR = smooth[P_Pan] < 0.0 ? 1.0 + smooth[P_Pan] * 0.55 : 1.0;
                const double outRv = rawOutR * smooth[P_Active] * smooth[P_Level] * panR * 0.82;
                const float sR = std::isfinite (outRv) ? (float) std::tanh (outRv) : 0.0f;
                outR[i] = sR;
                if (sR != 0.0f) anyNonZero = true;
            }
            for (int ch = 2; ch < chCountTotal; ++ch) outBus.ch (ch)[i] = 0.0f;

            for (int j = 0; j < routeLength; ++j)
            {
                Organ& n = nodes[(size_t) route[(size_t) j]];
                n.cursor = (n.cursor + 1) % lag;
                n.lastFrame = clock;
            }
            if (fade < 1.0)
            {
                for (int j = 0; j < retiringLength; ++j)
                {
                    retiring[(size_t) j].cursor = (retiring[(size_t) j].cursor + 1) % lag;
                    retiring[(size_t) j].lastFrame = clock;
                }
            }
            ++clock;
        }

        outBus.silent = ! anyNonZero;

        if (! audibleConfirmed && anyNonZero)
        {
            for (int ch = 0; ch < chCount && ! audibleConfirmed; ++ch)
            {
                const float* samples = outBus.ch (ch);
                for (int i = 0; i < count; ++i)
                {
                    if (std::isfinite (samples[i]) && std::fabs (samples[i]) > 1e-5f)
                    {
                        audibleConfirmed = true;
                        emitWorkletMsg (ctx, nodeId, "{\"type\":\"myzel-audible\"}");
                        break;
                    }
                }
            }
        }

        return 1;
    }

private:
    void initOrgan (Organ& n)
    {
        n.channels[0].ring.assign ((size_t) lag, 0.0f);
        n.channels[1].ring.assign ((size_t) lag, 0.0f);
    }

    inline double fastSin (double phase) const
    {
        double frac = phase - std::floor (phase);
        if (! (frac >= 0.0 && frac < 1.0)) frac = 0.0;
        const double p = frac * (double) kTableSize;
        const int i = (int) p;
        return sine[(size_t) i] + (sine[(size_t) (i + 1)] - sine[(size_t) i]) * (p - (double) i);
    }

    double webAffinity (double ratio) const
    {
        if (! (ratio > 0.0) || ! std::isfinite (ratio)) return 0.0;
        double cents = 1200.0 * std::log2 (ratio);
        cents -= 1200.0 * std::floor (cents / 1200.0);
        double best = 0.0;
        for (size_t i = 0; i < webRatios.size(); ++i)
        {
            const double d = std::min (std::fabs (cents - webRatios[i]), std::fabs (cents - 1200.0 - webRatios[i]));
            if (d <= 14.0 && webRatioValues[i] > best) best = webRatioValues[i];
        }
        return best;
    }

    void webClear()
    {
        webAmp.fill (0.0);
        webEnv.fill (0.0);
        webTouch.fill (0.0);
        webGlow.fill (0.0);
        webKick.fill (0.0);
        webRing2.fill (0.0);
        webRang.fill (-1e9);
        std::fill (webPending.begin(), webPending.end(), 0.0f);
        webAwake.fill (0);
        webAwakeCount = 0;
        webVoices = 0;
        webQueued = 0;
        webCountdown = 0;
        webTickIndex = 0;
        webGateBefore = 0.0;
        webBallHz = 0.0;
        webSympClock = 0.0;
        webInc = webIncGoal;
        bodyRingL.fill (0.0f);
        bodyRingR.fill (0.0f);
        bodyCursor = 0;
        bodyLowL = 0.0;
        bodyLowR = 0.0;
    }

    void webConfigure (const JVal& p)
    {
        const JVal* idsVal = p.field ("ids");
        const int count = (idsVal && idsVal->isArr()) ? std::min (kWeb, (int) idsVal->a.size()) : 0;
        webSx = clampVal (finiteFieldNum (p, "sx", 1.0), 0.1, 20.0);
        webSy = clampVal (finiteFieldNum (p, "sy", 1.0), 0.1, 20.0);
        webTaken.fill (0);
        webSlot.fill (-1);
        webFresh.fill (0);

        std::string tmpId;
        for (int i = 0; i < count; ++i)
        {
            tmpId.clear();
            if (! jvalToIdString (&idsVal->a[(size_t) i], tmpId)) tmpId = "undefined";
            if (tmpId.size() > 160) tmpId.resize (160);
            int slot = -1;
            for (int j = 0; j < kWeb; ++j)
                if (webIds[(size_t) j] == tmpId) { slot = j; break; }
            if (slot >= 0 && ! webTaken[(size_t) slot])
            {
                webTaken[(size_t) slot] = 1;
                webSlot[(size_t) i] = (int8_t) slot;
            }
        }
        for (int i = 0; i < count; ++i)
        {
            if (webSlot[(size_t) i] >= 0) continue;
            int slot = -1;
            double quiet = std::numeric_limits<double>::infinity();
            for (int j = 0; j < kWeb; ++j)
            {
                if (! webTaken[(size_t) j])
                {
                    const double loud = webIds[(size_t) j].empty() ? -1.0 : (webEnv[(size_t) j] + webAmp[(size_t) j]);
                    if (loud < quiet) { quiet = loud; slot = j; }
                }
            }
            if (slot < 0) continue;
            tmpId.clear();
            if (! jvalToIdString (&idsVal->a[(size_t) i], tmpId)) tmpId = "undefined";
            if (tmpId.size() > 160) tmpId.resize (160);
            webTaken[(size_t) slot] = 1;
            webSlot[(size_t) i] = (int8_t) slot;
            webIds[(size_t) slot] = tmpId;
            webTouch[(size_t) slot] = 0.0;
            webAmp[(size_t) slot] = 0.0;
            webFresh[(size_t) slot] = 1;
        }

        const double metal = clampVal (finiteFieldNum (p, "metal", 0.0));
        const double hollow = clampVal (finiteFieldNum (p, "hollow", 0.5));
        const double roll = 0.18 + 0.55 * clampVal (finiteFieldNum (p, "bright", 0.5));
        const double cents = clampVal (finiteFieldNum (p, "detuneCents", 0.0), 0.0, 30.0);

        for (int j = 0; j < kWeb; ++j)
        {
            if (! webTaken[(size_t) j])
            {
                webOn[(size_t) j] = 0;
                webGlow[(size_t) j] = 0.0;
                webKick[(size_t) j] = 0.0;
            }
        }

        const JVal* fArr = p.field ("f");
        const JVal* detuneArr = p.field ("detune");
        const JVal* panArr = p.field ("pan");
        const JVal* typesArr = p.field ("types");
        const JVal* xArr = p.field ("X");
        const JVal* yArr = p.field ("Y");
        const JVal* radArr = p.field ("radius");
        const JVal* tauArr = p.field ("tau");

        static constexpr double kWebBar[kWP] = { 1.0, 2.756, 5.404, 8.933 };

        for (int i = 0; i < count; ++i)
        {
            const int j = webSlot[(size_t) i];
            if (j < 0) continue;
            const double base = clampVal (finiteArrNum (fArr, (size_t) i, 220.0), 20.0, 4000.0);
            const double hz = base * std::pow (2.0, clampVal (finiteArrNum (detuneArr, (size_t) i, 0.0), -1.0, 1.0) * cents / 1200.0);
            const double pan = clampVal (finiteArrNum (panArr, (size_t) i, 0.0), -1.0, 1.0);
            const double angle = (pan + 1.0) * kPi / 4.0;
            const int tCode = (int) jsRound (clampVal (finiteArrNum (typesArr, (size_t) i, 1.0), 0.0, 4.0));

            webOn[(size_t) j] = 1;
            webBase[(size_t) j] = base;
            webX[(size_t) j] = finiteArrNum (xArr, (size_t) i, 0.5);
            webY[(size_t) j] = finiteArrNum (yArr, (size_t) i, 0.5);
            webRadius[(size_t) j] = std::max (0.02, finiteArrNum (radArr, (size_t) i, 0.3));
            webPanGoalL[(size_t) j] = std::cos (angle);
            webPanGoalR[(size_t) j] = std::sin (angle);
            if (webFresh[(size_t) j] && webEnv[(size_t) j] < 1e-4)
            {
                webPanL[(size_t) j] = webPanGoalL[(size_t) j];
                webPanR[(size_t) j] = webPanGoalR[(size_t) j];
            }
            webDecay[(size_t) j] = std::exp (-webTickSec / clampVal (finiteArrNum (tauArr, (size_t) i, 1.0), 0.08, 8.0));

            double norm = 0.0;
            for (int k = 0; k < kWP; ++k)
            {
                const int h = k + 1;
                const double ratio = (double) h + metal * (kWebBar[k] - (double) h);
                const double roleShape =
                    tCode == 0 ? (k == 0 ? 1.45 : k == 1 ? 0.85 : 0.35 / (double) (k + 1)) :
                    tCode == 1 ? ((k & 1) ? 0.22 * (1.0 - hollow) : 1.25) :
                    tCode == 2 ? (0.45 + (double) k * 0.35) :
                    tCode == 3 ? (k == 0 ? 0.7 : k >= 2 ? 1.25 : 0.55) :
                    ((k == 0 || k == 2) ? 1.2 : 0.65);
                const double amp = std::pow (roll, (double) k) * ((k & 1) ? 1.0 - 0.85 * hollow : 1.0)
                                 * roleShape * (hz * ratio < rate * 0.45 ? 1.0 : 0.0);
                webIncGoal[(size_t) (j * kWP + k)] = hz * ratio / rate;
                webPart[(size_t) (j * kWP + k)] = amp;
                norm += amp;
            }
            const double invNorm = std::max (1e-9, norm);
            for (int k = 0; k < kWP; ++k)
            {
                const size_t idx = (size_t) (j * kWP + k);
                webPart[idx] /= invNorm;
                if (webFresh[(size_t) j] || webEnv[(size_t) j] + webAmp[(size_t) j] < 1e-4)
                    webInc[idx] = webIncGoal[idx];
            }
        }

        webLinks = 0;
        const JVal* linksVal = p.field ("links");
        if (linksVal && linksVal->isArr())
        {
            const size_t len = linksVal->a.size();
            for (size_t k = 0; k + 4 < len && webLinks + 2 <= (int) webFrom.size(); k += 5)
            {
                const int ai = (linksVal->a[k].isNum() && std::isfinite (linksVal->a[k].n)) ? (int) linksVal->a[k].n : -1;
                const int bi = (linksVal->a[k + 1].isNum() && std::isfinite (linksVal->a[k + 1].n)) ? (int) linksVal->a[k + 1].n : -1;
                const int a = (ai >= 0 && ai < kWeb) ? webSlot[(size_t) ai] : -1;
                const int b = (bi >= 0 && bi < kWeb) ? webSlot[(size_t) bi] : -1;
                if (a < 0 || b < 0 || a == b) continue;
                const int delay = std::max (1, (int) jsRound (clampVal (finiteArrNum (linksVal, k + 2, 0.1), 0.005, 1.85) / webTickSec));
                webFrom[(size_t) webLinks] = (int8_t) a;
                webTo[(size_t) webLinks] = (int8_t) b;
                webGain[(size_t) webLinks] = clampVal (finiteArrNum (linksVal, k + 3, 0.0), 0.0, 0.95);
                webDelay[(size_t) webLinks++] = delay;
                webFrom[(size_t) webLinks] = (int8_t) b;
                webTo[(size_t) webLinks] = (int8_t) a;
                webGain[(size_t) webLinks] = clampVal (finiteArrNum (linksVal, k + 4, 0.0), 0.0, 0.95);
                webDelay[(size_t) webLinks++] = delay;
            }
        }

        webAttack = 1.0 - std::exp (-1.0 / (rate * clampVal (finiteFieldNum (p, "attack", 0.04), 0.002, 1.0)));
        webRelease = 1.0 - std::exp (-1.0 / (rate * 0.035));
        webSympathy = clampVal (finiteFieldNum (p, "sympathy", 0.6));
        webGlowAmt = clampVal (finiteFieldNum (p, "glow", 0.3));

        cosmosGoal[C_RootScale] = clampVal (finiteFieldNum (p, "rootScale", 1.0), 0.25, 4.0);
        cosmosGoal[C_ChordRatio] = clampVal (finiteFieldNum (p, "chordRatio", 1.5), 0.25, 4.0);
        cosmosGoal[C_SpectralTilt] = clampVal (finiteFieldNum (p, "spectralTilt", 0.0), -2.0, 2.0);
        cosmosGoal[C_HarmonicWarp] = clampVal (finiteFieldNum (p, "harmonicWarp", 1.0), 0.65, 1.6);
        cosmosGoal[C_OddBias] = clampVal (finiteFieldNum (p, "oddBias", 0.0), -1.0, 1.0);
        cosmosGoal[C_FormantA] = clampVal (finiteFieldNum (p, "formantA", 2.5), 1.0, 6.0);
        cosmosGoal[C_FormantB] = clampVal (finiteFieldNum (p, "formantB", 6.5), 3.5, 10.0);
        cosmosGoal[C_FormantSharpness] = clampVal (finiteFieldNum (p, "formantSharpness", 0.5), 0.1, 2.0);
        cosmosGoal[C_PulseRate] = clampVal (finiteFieldNum (p, "pulseRate", 1.2), 0.2, 6.0);
        cosmosGoal[C_PulseDepth] = clampVal (finiteFieldNum (p, "pulseDepth", 0.0), 0.0, 0.95);
        cosmosGoal[C_FlutterRate] = clampVal (finiteFieldNum (p, "flutterRate", 8.0), 4.0, 20.0);
        cosmosGoal[C_FlutterDepth] = clampVal (finiteFieldNum (p, "flutterDepth", 0.0), 0.0, 0.95);
        cosmosGoal[C_StereoWidth] = clampVal (finiteFieldNum (p, "stereoWidth", 0.35), 0.0, 1.6);
        cosmosGoal[C_BodyFreqA] = clampVal (finiteFieldNum (p, "bodyFreqA", 220.0), 40.0, 1800.0);
        cosmosGoal[C_BodyFreqB] = clampVal (finiteFieldNum (p, "bodyFreqB", 330.0), 40.0, 2200.0);
        cosmosGoal[C_BodyFeedback] = clampVal (finiteFieldNum (p, "bodyFeedback", 0.0), -0.82, 0.82);
        cosmosGoal[C_BodyMix] = clampVal (finiteFieldNum (p, "bodyMix", 0.0), 0.0, 0.6);
        cosmosGoal[C_DetuneCents] = cents;

        if (quietReset)
        {
            cosmosSmooth = cosmosGoal;
            bodyDelaySmoothL = clampVal (rate / cosmosSmooth[C_BodyFreqA], 12.0, (double) (kBodySize - 8));
            bodyDelaySmoothR = clampVal (rate / cosmosSmooth[C_BodyFreqB], 12.0, (double) (kBodySize - 8));
        }
        webLive = count > 0;
    }

    void webBall (const JVal& data)
    {
        if (! webLive) return;
        const double couple = clampVal (optNumField (data, "webCouple", 1.0));
        const double gesture = clampVal (params[P_Gesture]);
        const double rawBallU = optNumField (data, "ballU", 0.5);
        const double rawBallV = optNumField (data, "ballV", 0.5);
        const double bx = clampVal (rawBallU) * webSx;
        const double by = clampVal (rawBallV) * webSy;

        int bestNode = -1;
        double bestTouch = 0.0;
        for (int i = 0; i < kWeb; ++i)
        {
            if (! webOn[(size_t) i]) continue;
            const double d = std::hypot (bx - webX[(size_t) i], by - webY[(size_t) i]) / webRadius[(size_t) i];
            const double touch = std::exp (-d * d * 1.4);
            if (touch > bestTouch) { bestTouch = touch; bestNode = i; }
            if (webTouch[(size_t) i] >= 0.0 && touch > 0.5)
            {
                webKick[(size_t) i] += couple * (0.4 + 0.6 * gesture) * 0.8;
                webTouch[(size_t) i] = -1.0;
            }
            else if (webTouch[(size_t) i] < 0.0 && touch < 0.2)
            {
                webTouch[(size_t) i] = 0.0;
            }
            webGlow[(size_t) i] = touch > 0.08 ? touch * couple * webGlowAmt * (0.3 + 0.7 * gesture) : 0.0;
        }

        const bool mainActive = (params[P_RootLevel] + params[P_BallLevel] + params[P_NodeLevel]) > 0.01;
        if (mainActive && couple > 0.0 && params[P_Motion] > 0.03 && bestNode >= 0 && bestTouch > 0.04
            && rawBallU > 0.02 && rawBallU < 0.98)
        {
            webSympClock += 0.03 * cosmosSmooth[C_PulseRate];
            if (webSympClock >= 1.0)
            {
                webSympClock -= std::floor (webSympClock);
                webKick[(size_t) bestNode] = std::min (1.0,
                    webKick[(size_t) bestNode] + couple * (0.14 + 0.26 * cosmosSmooth[C_PulseDepth]) * std::sqrt (bestTouch));
            }
        }

        const double hz = params[P_BallToneHz];
        const double gate = clampVal (params[P_BallToneGate]);
        if (hz > 0.0 && (gate > webGateBefore + 0.25 || (hz != webBallHz && gate > 0.5)))
        {
            for (int i = 0; i < kWeb; ++i)
            {
                if (! webOn[(size_t) i] || (double) webTickIndex - webRang[(size_t) i] < 0.3 / webTickSec) continue;
                const double a = webAffinity (hz / webBase[(size_t) i]);
                if (a > 0.45)
                {
                    webRing2[(size_t) i] += webSympathy * a * 0.22 * couple * clampVal (params[P_BallToneLevel]);
                    webRang[(size_t) i] = (double) webTickIndex;
                }
            }
        }
        webGateBefore = gate;
        webBallHz = hz;
    }

    void webStep()
    {
        const int at = webTickIndex % webRing;
        webAwakeCount = 0;
        for (int i = 0; i < kWeb; ++i)
        {
            const size_t idx = (size_t) (i * webRing + at);
            double kick = (double) webPending[idx];
            if (kick != 0.0) { webPending[idx] = 0.0f; --webQueued; }
            kick += webKick[(size_t) i];
            webKick[(size_t) i] = 0.0;
            if (webRing2[(size_t) i] > 0.0)
            {
                webAmp[(size_t) i] = std::min (1.25, webAmp[(size_t) i] + webRing2[(size_t) i]);
                webRing2[(size_t) i] = 0.0;
            }
            if (kick > 0.002)
            {
                webAmp[(size_t) i] = std::min (1.25, webAmp[(size_t) i] + kick);
                for (int k = 0; k < webLinks; ++k)
                {
                    if (webFrom[(size_t) k] == i)
                    {
                        const double pass = kick * webGain[(size_t) k];
                        if (pass > 0.003)
                        {
                            const size_t to = (size_t) (webTo[(size_t) k] * webRing + (webTickIndex + webDelay[(size_t) k]) % webRing);
                            if (webPending[to] == 0.0f) ++webQueued;
                            webPending[to] = (float) ((double) webPending[to] + pass);
                        }
                    }
                }
            }
            webAmp[(size_t) i] *= webDecay[(size_t) i];
            if (webOn[(size_t) i] && webAmp[(size_t) i] < webGlow[(size_t) i]) webAmp[(size_t) i] = webGlow[(size_t) i];
            if (webAmp[(size_t) i] < 1e-4 && webEnv[(size_t) i] < 1e-4)
            {
                webAmp[(size_t) i] = 0.0;
                webEnv[(size_t) i] = 0.0;
                webAwake[(size_t) i] = 0;
            }
            else
            {
                webAwake[(size_t) i] = 1;
                webAwakeList[(size_t) webAwakeCount++] = (int8_t) i;
            }
            webPanL[(size_t) i] += (webPanGoalL[(size_t) i] - webPanL[(size_t) i]) * 0.12;
            webPanR[(size_t) i] += (webPanGoalR[(size_t) i] - webPanR[(size_t) i]) * 0.12;
            if (webAwake[(size_t) i])
            {
                for (int k = 0; k < kWP; ++k)
                {
                    const size_t j = (size_t) (i * kWP + k);
                    webInc[j] += (webIncGoal[j] - webInc[j]) * 0.12;
                    const double angle = kTau * webInc[j];
                    const double re = webRe[j], im = webIm[j];
                    const double norm = 1.5 - 0.5 * (re * re + im * im);
                    webCos[j] = std::cos (angle);
                    webSin[j] = std::sin (angle);
                    webRe[j] = re * norm;
                    webIm[j] = im * norm;
                }
            }
        }
        webVoices = webAwakeCount;
        if (webQueued > 0 && ! webAwakeCount) webAwakeCount = 1;
        ++webTickIndex;
    }

    void clearNode (Organ& n)
    {
        n.preparedType = kKindNone;
        n.cursor = 0;
        n.power = 0.0;
        n.goal = 0.0;
        n.hz = 220.0;
        n.targetHz = 220.0;
        n.x = 0.5;
        n.y = 0.5;
        n.targetX = 0.5;
        n.targetY = 0.5;
        n.memory = 1.7;
        n.coupling = 0.0;
        n.partnerA = 0.0;
        n.partnerB = 0.0;
        n.lastFrame = clock;
        for (int c = 0; c < 2; ++c)
        {
            auto& ch = n.channels[c];
            std::fill (ch.ring.begin(), ch.ring.end(), 0.0f);
            ch.filter.fill (0.0);
            ch.low = 0.0; ch.env = 0.0; ch.held = 0.0; ch.hold = 0.0;
            ch.subphase = 0.0; ch.dcX = 0.0; ch.dcY = 0.0;
            ch.aa1 = 0.0; ch.aa2 = 0.0; ch.previous = 0.0;
        }
    }

    void reset()
    {
        quietReset = true;
        for (auto& n : nodes) { clearNode (n); n.id.clear(); n.type = kKindNone; n.goal = 0.0; }
        for (auto& n : retiring) clearNode (n);
        route.fill (-1);
        wanted.fill (-1);
        routeLength = 0;
        wantedLength = 0;
        retiringLength = 0;
        pending = false;
        fade = 1.0;
        clock = 0;
        phases.fill (0.0);
        energies.fill (0.0);
        goals.fill (0.0);
        leftStates.fill (0.0);
        rightStates.fill (0.0);
        webClear();
        toneMetalUsed = false;
        cosmosPulsePhase = 0.0;
        cosmosFlutterPhase = 0.0;
    }

    void copyNode (Organ& to, const Organ& from)
    {
        to.preparedType = kKindNone;
        to.id = from.id;
        to.type = from.type;
        to.hz = from.hz;
        to.targetHz = from.targetHz;
        to.power = from.power;
        to.goal = from.goal;
        to.x = from.x;
        to.y = from.y;
        to.targetX = from.targetX;
        to.targetY = from.targetY;
        to.memory = from.memory;
        to.coupling = from.coupling;
        to.partnerA = from.partnerA;
        to.partnerB = from.partnerB;
        to.cursor = from.cursor;
        to.lastFrame = from.lastFrame;
        to.coeff = from.coeff;
        for (int k = 0; k < 2; ++k)
        {
            auto& a = to.channels[k];
            const auto& b = from.channels[k];
            std::memcpy (a.ring.data(), b.ring.data(), sizeof (float) * (size_t) lag);
            a.filter = b.filter;
            a.low = b.low; a.env = b.env; a.held = b.held; a.hold = b.hold;
            a.subphase = b.subphase; a.dcX = b.dcX; a.dcY = b.dcY;
            a.aa1 = b.aa1; a.aa2 = b.aa2; a.previous = b.previous;
        }
    }

    void coefficient (double freq, double q, std::array<double, 24>& out, int offset) const
    {
        const double g = std::tan (kPi * clampVal (freq, 25.0, rate * 0.34) / rate);
        const double k = 1.0 / clampVal (q, 0.7, 20.0);
        const double a = 1.0 / (1.0 + g * (g + k));
        out[(size_t) offset] = a;
        out[(size_t) (offset + 1)] = g * a;
        out[(size_t) (offset + 2)] = g * g * a;
        out[(size_t) (offset + 3)] = k;
    }

    void prepare (Organ& n) const
    {
        if (n.type == kResonator)
        {
            const double hz = n.hz;
            const double spread = 0.025 + n.coupling * 0.16;
            const double pa = n.partnerA, pb = n.partnerB;
            if (n.preparedType == n.type && n.preparedHz == hz && n.preparedY == n.y
                && n.preparedCoupling == n.coupling && n.preparedA == pa && n.preparedB == pb)
                return;
            for (int j = 0; j < 3; ++j)
            {
                const double mult = (j == 0) ? 1.0 : (j == 1) ? (pa > 0.0 ? pa : 2.0 + spread) : (pb > 0.0 ? pb : 3.0 - spread * 0.5);
                coefficient (hz * mult, 4.5 + n.y * 6.0 + (double) j, n.coeff, j * 4);
            }
            n.preparedType = n.type;
            n.preparedHz = hz;
            n.preparedY = n.y;
            n.preparedCoupling = n.coupling;
            n.preparedA = pa;
            n.preparedB = pb;
        }
        else if (n.type == kFormantFilter)
        {
            const double vowel = clampVal (n.x * 0.65 + smooth[P_Brightness] * 0.2 + smooth[P_Hollow] * 0.15);
            if (n.preparedType == n.type && n.preparedVowel == vowel) return;
            coefficient (290.0 + vowel * 520.0, 3.6, n.coeff, 12);
            coefficient (920.0 + vowel * 1080.0, 4.5, n.coeff, 16);
            coefficient (2240.0 + vowel * 720.0, 5.2, n.coeff, 20);
            n.preparedType = n.type;
            n.preparedVowel = vowel;
        }
    }

    inline double band (double x, const Organ& n, ChannelState& ch, int index, int offset) const
    {
        const auto& a = n.coeff;
        const int k = index * 2;
        const double v3 = x - ch.filter[(size_t) (k + 1)];
        const double v1 = a[(size_t) offset] * ch.filter[(size_t) k] + a[(size_t) (offset + 1)] * v3;
        const double v2 = ch.filter[(size_t) (k + 1)] + a[(size_t) (offset + 1)] * ch.filter[(size_t) k] + a[(size_t) (offset + 2)] * v3;
        ch.filter[(size_t) k] = 2.0 * v1 - ch.filter[(size_t) k];
        ch.filter[(size_t) (k + 1)] = 2.0 * v2 - ch.filter[(size_t) (k + 1)];
        return v1 * a[(size_t) (offset + 3)];
    }

    void reclaim (int index)
    {
        Organ& n = nodes[(size_t) index];
        const double age = std::max (0.0, (double) (clock - n.lastFrame)) / rate;
        if (age > 0.035)
        {
            const double keep = std::exp (-age / std::max (0.2, n.memory));
            for (int c = 0; c < 2; ++c)
            {
                auto& ch = n.channels[c];
                for (int i = 0; i < lag; ++i) ch.ring[(size_t) i] = (float) ((double) ch.ring[(size_t) i] * keep);
                for (double& fv : ch.filter) fv *= keep;
                ch.low *= keep;
                ch.env *= keep;
                ch.held *= keep;
            }
        }
        n.lastFrame = clock;
    }

    void settleRetiring()
    {
        if (fade < 1.0 || ! retiringLength) return;
        for (int i = 0; i < retiringLength; ++i)
        {
            const Organ& old = retiring[(size_t) i];
            bool used = false;
            for (int j = 0; j < routeLength; ++j)
                if (nodes[(size_t) route[(size_t) j]].id == old.id) used = true;
            if (! used)
            {
                for (auto& n : nodes)
                {
                    if (n.id == old.id) { copyNode (n, old); break; }
                }
            }
        }
        retiringLength = 0;
    }

    void commitRoute()
    {
        settleRetiring();
        retiringLength = routeLength;
        for (int i = 0; i < routeLength; ++i) copyNode (retiring[(size_t) i], nodes[(size_t) route[(size_t) i]]);
        for (int i = 0; i < wantedLength; ++i)
        {
            const int idx = wanted[(size_t) i];
            bool existed = false;
            for (int j = 0; j < routeLength; ++j) if (route[(size_t) j] == idx) existed = true;
            if (! existed) reclaim (idx);
        }
        route = wanted;
        routeLength = wantedLength;
        fade = retiringLength ? 0.0 : 1.0;
        pending = false;
    }

    void controls (const JVal& data)
    {
        if (! data.isObj()) return;
        if (const JVal* rv = data.field ("reset"); rv && rv->isBool() && rv->n != 0.0)
        {
            reset();
            params = defaults;
            smooth = defaults;
        }
        for (int k = 0; k < P_Count; ++k)
        {
            if (const JVal* f = data.field (kParamNames[k]))
            {
                const double raw = (f->isNum() || f->isBool()) ? f->n : std::numeric_limits<double>::quiet_NaN();
                if (k == P_Root || k == P_Frequency || k == P_NeighbourFrequency)
                    params[(size_t) k] = clampVal (raw, 35.0, 8000.0);
                else if (k == P_BallToneHz)
                    params[(size_t) k] = clampVal (raw, 0.0, 8000.0);
                else if (k == P_Pan)
                    params[(size_t) k] = clampVal (raw, -1.0, 1.0);
                else
                    params[(size_t) k] = clampVal (raw);
            }
        }

        if (const JVal* stagesVal = data.field ("stages"); stagesVal && stagesVal->isArr())
        {
            wanted.fill (-1);
            wantedLength = 0;
            const int nStages = std::min (3, (int) stagesVal->a.size());
            for (int i = 0; i < nStages; ++i)
            {
                const JVal& spec = stagesVal->a[(size_t) i];
                if (! spec.isObj()) continue;
                const std::string* typeStr = spec.strFieldPtr ("type");
                if (! typeStr) continue;
                const OrganKind kind = parseKind (*typeStr);
                if (kind == kKindNone) continue;

                std::string id;
                if (! jvalToIdString (spec.field ("id"), id))
                    if (! jvalToIdString (spec.field ("key"), id))
                        id = *typeStr + ":" + std::to_string (i);
                if (id.size() > 160) id.resize (160);

                int index = -1;
                for (int j = 0; j < kNodes; ++j) if (nodes[(size_t) j].id == id) { index = j; break; }
                if (index < 0)
                    for (int j = 0; j < kNodes; ++j) if (nodes[(size_t) j].id.empty()) { index = j; break; }
                if (index < 0)
                {
                    int64_t oldest = std::numeric_limits<int64_t>::max();
                    for (int j = 0; j < kNodes; ++j)
                    {
                        bool used = false;
                        for (int k = 0; k < routeLength; ++k) if (route[(size_t) k] == j) used = true;
                        for (int k = 0; k < wantedLength; ++k) if (wanted[(size_t) k] == j) used = true;
                        if (! used && nodes[(size_t) j].lastFrame < oldest)
                        {
                            oldest = nodes[(size_t) j].lastFrame;
                            index = j;
                        }
                    }
                }
                if (index < 0) continue;

                Organ& n = nodes[(size_t) index];
                if (n.id == id && n.type != kind)
                {
                    if (fade < 1.0) { wanted[(size_t) wantedLength++] = (int8_t) index; continue; }
                    bool activeRole = false;
                    for (int j = 0; j < routeLength; ++j) if (route[(size_t) j] == index) activeRole = true;
                    if (activeRole)
                    {
                        settleRetiring();
                        retiringLength = routeLength;
                        for (int j = 0; j < routeLength; ++j) copyNode (retiring[(size_t) j], nodes[(size_t) route[(size_t) j]]);
                        fade = 0.0;
                    }
                }
                if (n.id != id || n.type != kind) { clearNode (n); n.id = id; n.type = kind; }

                n.targetHz = clampVal (optNumField (spec, "frequency", params[P_Frequency]), 35.0, 8000.0);
                n.goal = clampVal (optNumField (spec, "strength", 0.0));
                n.targetX = clampVal (optNumField (spec, "x", 0.5));
                n.targetY = clampVal (optNumField (spec, "y", 0.5));
                n.memory = clampVal (optNumField (spec, "memory", 0.28 + n.targetY * 2.8), 0.2, 5.0);
                n.coupling = clampVal (optNumField (spec, "coupling", params[P_Density]));
                n.partnerA = clampVal (optNumField (spec, "partnerA", 0.0), 0.0, 8.0);
                n.partnerB = clampVal (optNumField (spec, "partnerB", 0.0), 0.0, 8.0);

                bool duplicate = false;
                for (int k = 0; k < wantedLength; ++k) if (wanted[(size_t) k] == index) duplicate = true;
                if (! duplicate) wanted[(size_t) wantedLength++] = (int8_t) index;
            }
            pending = (wantedLength != routeLength);
            for (int i = 0; i < wantedLength; ++i) if (wanted[(size_t) i] != route[(size_t) i]) pending = true;
            if (pending && fade >= 1.0) commitRoute();
        }

        if (const JVal* webVal = data.field ("web"); webVal && webVal->isObj())
            webConfigure (*webVal);
        webBall (data);

        if (quietReset && params[P_Active] > 0.0)
        {
            for (int k = 0; k < P_Count; ++k)
                if (k != P_Active) smooth[(size_t) k] = params[(size_t) k];
            cosmosSmooth = cosmosGoal;
            bodyDelaySmoothL = clampVal (rate / cosmosSmooth[C_BodyFreqA], 12.0, (double) (kBodySize - 8));
            bodyDelaySmoothR = clampVal (rate / cosmosSmooth[C_BodyFreqB], 12.0, (double) (kBodySize - 8));
        }
    }

    inline double readDelay (const ChannelState& ch, const Organ& n, double delay) const
    {
        const double at = std::fmod ((double) n.cursor - clampVal (delay, 1.0, (double) (lag - 3)) + (double) lag, (double) lag);
        const int i = (int) std::floor (at);
        const double f = at - (double) i;
        return (double) ch.ring[(size_t) i] * (1.0 - f) + (double) ch.ring[(size_t) ((i + 1) % lag)] * f;
    }

    double effect (double x, Organ& n, int channel)
    {
        ChannelState& ch = n.channels[channel];
        const double amount = n.power;
        const int pos = n.cursor;
        double wet = x;
        if (amount < 0.00001) { ch.ring[(size_t) pos] = (float) x; return x; }

        switch (n.type)
        {
            case kResonator:
            {
                double modes = 0.0;
                for (int j = 0; j < 3; ++j)
                    modes += band (x, n, ch, j, j * 4) * (j == 0 ? 1.5 : j == 1 ? 0.75 : 0.4);
                wet = x * 0.40 + modes * 2.1;
                break;
            }
            case kFormantFilter:
            {
                double vowels = 0.0;
                for (int j = 0; j < 3; ++j)
                    vowels += band (x, n, ch, j + 3, 12 + j * 4) * (j == 0 ? 1.4 : j == 1 ? 1.0 : 0.6);
                wet = x * 0.25 + vowels * 2.4;
                break;
            }
            case kSpectralTilt:
                ch.low += (x - ch.low) * lowCoefficient;
                wet = x + (n.x - 0.5) * 1.7 * (x - 2.0 * ch.low);
                break;
            case kWavefolder:
            case kDrive:
            {
                const double push = 1.0 + amount * (n.type == kWavefolder ? 11.0 : 9.0) * (0.55 + smooth[P_Gesture] * 0.65);
                const double middle = (ch.previous + x) * 0.5;
                ch.previous = x;
                for (int j = 0; j < 2; ++j)
                {
                    const double inp = j ? x : middle;
                    const double shaped = (n.type == kWavefolder)
                        ? fastSin (inp * push / kTau) * 0.52
                        : std::tanh (inp * push) * 0.48;
                    ch.aa1 += (shaped - ch.aa1) * 0.72;
                    ch.aa2 += (ch.aa1 - ch.aa2) * 0.72;
                }
                wet = ch.aa2;
                break;
            }
            case kSubHarmonic:
                ch.env += (std::fabs (x) - ch.env) * 0.002;
                ch.subphase = std::fmod (ch.subphase + n.hz * 0.5 / rate, 1.0);
                wet = x + fastSin (ch.subphase) * std::min (0.24, ch.env * 2.4);
                break;
            case kShimmerDelay:
            {
                const double period = 0.065 + n.y * 0.09;
                const double p = std::fmod ((double) clock / rate / period, 1.0);
                const double p2 = std::fmod (p + 0.5, 1.0);
                const double one = readDelay (ch, n, rate * (0.012 + period * (1.0 - p)));
                const double two = readDelay (ch, n, rate * (0.012 + period * (1.0 - p2)));
                const double shimmer = one * (0.5 - 0.5 * fastSin (p + 0.25)) + two * (0.5 - 0.5 * fastSin (p2 + 0.25));
                ch.low += (x - ch.low) * 0.60;
                ch.ring[(size_t) pos] = (float) std::tanh (ch.low + shimmer * (0.12 + amount * 0.20));
                wet = x * 0.8 + shimmer * 0.62;
                return x + (wet - x) * amount;
            }
            case kCombFilter:
            {
                const double echo = readDelay (ch, n, rate / clampVal (n.hz, 35.0, 8000.0));
                ch.ring[(size_t) pos] = (float) std::tanh (x + echo * (0.22 + amount * 0.35));
                wet = x * 0.7 + echo * 0.68;
                return x + (wet - x) * amount;
            }
            case kGrainBlur:
            {
                const double period = 0.045 + n.y * 0.065;
                const double p = std::fmod ((double) clock / rate / period, 1.0);
                const double p2 = std::fmod (p + 0.5, 1.0);
                const double speed = 0.28 + smooth[P_Spread] * 0.46;
                const double base = 0.018 + n.y * 0.1;
                const double one = readDelay (ch, n, rate * (base + p * period * speed));
                const double two = readDelay (ch, n, rate * (base + p2 * period * speed));
                wet = x * 0.58 + (one * (0.5 - 0.5 * fastSin (p + 0.25)) + two * (0.5 - 0.5 * fastSin (p2 + 0.25))) * 0.70;
                break;
            }
            case kChorus:
            {
                const double depth = 0.002 + n.y * 0.004;
                const double seconds = 0.019 + fastSin ((double) clock / rate * (0.13 + n.x * 0.4) + (double) channel * 0.27) * depth;
                wet = x * 0.75 + readDelay (ch, n, rate * seconds) * 0.48;
                break;
            }
            case kBitcrusher:
                if (ch.hold-- <= 0.0)
                {
                    const double levels = std::pow (2.0, 13.0 - jsRound (amount * 8.0));
                    ch.held = jsRound (x * levels) / levels;
                    ch.hold = 1.0 + jsRound (amount * amount * 14.0);
                }
                wet = ch.held;
                break;
            default:
                break;
        }
        ch.ring[(size_t) pos] = (float) x;
        return clampVal (x + (wet - x) * amount, -1.3, 1.3);
    }

    void sourceCoefficients (int blockFrames)
    {
        const bool cosmosActive = webLive && (params[P_WebLevel] > 0.0 || smooth[P_WebLevel] > 1e-7);
        const double cosmosAmt = cosmosActive ? clampVal (smooth[P_WebLevel] / 0.7, 0.0, 1.4) : 0.0;
        const double cMix = std::min (1.0, cosmosAmt);
        if (cosmosActive)
        {
            const double cStep = 1.0 - std::exp (-(double) blockFrames / (rate * 0.11));
            for (int i = 0; i < C_Count; ++i)
                cosmosSmooth[(size_t) i] += (cosmosGoal[(size_t) i] - cosmosSmooth[(size_t) i]) * cStep;
            cosmosPulsePhase = std::fmod (cosmosPulsePhase + (double) blockFrames / rate * cosmosSmooth[C_PulseRate], 1.0);
            cosmosFlutterPhase = std::fmod (cosmosFlutterPhase + (double) blockFrames / rate * cosmosSmooth[C_FlutterRate], 1.0);
            const double wPan = clampVal (cosmosSmooth[C_StereoWidth] * cMix, 0.0, 1.2);
            voicePanL[0] = 1.0 + wPan * 0.35; voicePanR[0] = 1.0 - wPan * 0.35;
            voicePanL[1] = 1.0 - wPan * 0.45; voicePanR[1] = 1.0 + wPan * 0.45;
            voicePanL[2] = 1.0 + wPan * 0.52; voicePanR[2] = 1.0 - wPan * 0.52;
            voicePanL[3] = 1.0 - wPan * 0.52; voicePanR[3] = 1.0 + wPan * 0.52;
        }
        else
        {
            voicePanL.fill (1.0);
            voicePanR.fill (1.0);
        }

        const double base0 = params[P_BallToneHz] > 0.0 ? params[P_BallToneHz] : smooth[P_Root];
        const double scale0 = cosmosActive ? 1.0 + (cosmosSmooth[C_RootScale] - 1.0) * cMix : 1.0;
        const double scale1 = cosmosActive ? 1.0 + (cosmosSmooth[C_RootScale] * cosmosSmooth[C_ChordRatio] - 1.0) * cMix : 1.0;
        frequencies[0] = clampVal (base0 * scale0, 30.0, 4800.0);
        frequencies[1] = clampVal (smooth[P_Root] * scale1, 30.0, 4800.0);
        frequencies[2] = smooth[P_Frequency];
        frequencies[3] = smooth[P_NeighbourFrequency];
        gains[0] = smooth[P_RootLevel] * 0.21 * smooth[P_BallToneGate] * smooth[P_BallToneLevel];
        gains[1] = smooth[P_BallLevel] * (0.04 + smooth[P_Gesture] * 0.46) * (0.25 + smooth[P_Presence] * 0.75) * smooth[P_BallToneLevel];
        gains[2] = smooth[P_NodeLevel] * smooth[P_Presence] * (0.08 + smooth[P_Gesture] * 0.34);
        gains[3] = smooth[P_NodeLevel] * smooth[P_Neighbour] * (0.04 + smooth[P_Gesture] * 0.19) * (0.35 + smooth[P_Density] * 0.65);

        if (cosmosActive)
        {
            for (int v = 0; v < 4; ++v)
            {
                const double pRaw = 0.5 + 0.5 * fastSin (cosmosPulsePhase + (double) v * 0.19);
                const double pShaped = pRaw * pRaw * (1.8 - 0.8 * pRaw);
                const double fWave = fastSin (cosmosFlutterPhase + (double) v * 0.29);
                const double pMod = 1.0 + cosmosSmooth[C_PulseDepth] * cMix * ((pShaped - 0.42) * 1.65);
                const double fMod = 1.0 + cosmosSmooth[C_FlutterDepth] * cMix * fWave * 0.65;
                gains[(size_t) v] *= clampVal (pMod * fMod, 0.06, 2.35);
            }
        }

        const double openness = clampVal (smooth[P_Brightness] * 0.30 + smooth[P_Openness] * 0.7);
        const double window = 1.1 + openness * 5.0 + smooth[P_Density] * 2.0 + (1.0 - smooth[P_Body]) * 0.8;
        const double centre = 1.5 + smooth[P_Bloom] * 6.5 + smooth[P_Motion] * 1.5 + smooth[P_Tension] * 0.8;
        if (shapeWindow != window || shapeCentre != centre || shapeHollow != smooth[P_Hollow]
            || shapeRoughness != smooth[P_Roughness] || shapeBody != smooth[P_Body]
            || shapeSpread != smooth[P_Spread] || shapeBloom != smooth[P_Bloom])
        {
            for (int k = 0; k < kPartials; ++k)
            {
                const int h = k + 1;
                const int odd = h & 1;
                sourceHollow[(size_t) k] = odd ? 1.0 + 0.55 * smooth[P_Hollow] + smooth[P_Roughness] * 0.22 : 1.0 - 0.85 * smooth[P_Hollow];
                sourceBody[(size_t) k] = std::exp (-(double) k / window) / (1.0 + (double) k * (0.13 + smooth[P_Body] * 0.18));
                const double d = ((double) h - centre) / (1.3 + smooth[P_Spread] * 2.0);
                sourceFocus[(size_t) k] = std::exp (-(d * d)) * (0.15 + smooth[P_Bloom] * 0.65);
            }
            shapeWindow = window;
            shapeCentre = centre;
            shapeHollow = smooth[P_Hollow];
            shapeRoughness = smooth[P_Roughness];
            shapeBody = smooth[P_Body];
            shapeSpread = smooth[P_Spread];
            shapeBloom = smooth[P_Bloom];
        }

        if (! toneMetalUsed && (params[P_ToneMetal] > 0.0 || cosmosActive))
        {
            toneMetalUsed = true;
            for (int v = 2; v < 4; ++v)
            {
                for (int k = 0; k < kPartials; ++k)
                {
                    const double p = phases[(size_t) v] * (double) (k + 1);
                    const double a = kTau * (p - std::floor (p) + (double) v * 0.17);
                    const size_t j = (size_t) ((v - 2) * kPartials + k);
                    toneRe[j] = std::cos (a);
                    toneIm[j] = std::sin (a);
                }
            }
        }
        if (toneMetalUsed)
        {
            static constexpr double kToneBar[kPartials] = {
                1.0, 2.756, 5.404, 8.933, 13.344, 18.638, 24.814, 31.873, 39.814, 48.637
            };
            const double warp = cosmosActive ? 1.0 + (cosmosSmooth[C_HarmonicWarp] - 1.0) * cMix : 1.0;
            for (int k = 0; k < kPartials; ++k)
            {
                const double h = (double) (k + 1);
                const double bar = h + smooth[P_ToneMetal] * (kToneBar[k] - h);
                toneRatio[(size_t) k] = cosmosActive ? bar * (1.0 + (0.45 * (std::pow (h, warp) / h - 1.0)) * cMix) : bar;
                for (int v = 2; v < 4; ++v)
                {
                    const size_t j = (size_t) ((v - 2) * kPartials + k);
                    const double a = kTau * clampVal (frequencies[(size_t) v] * toneRatio[(size_t) k], 20.0, rate * 0.46) / rate;
                    const double re = toneRe[j], im = toneIm[j];
                    const double norm = 1.5 - 0.5 * (re * re + im * im);
                    toneCos[j] = std::cos (a);
                    toneSin[j] = std::sin (a);
                    toneRe[j] = re * norm;
                    toneIm[j] = im * norm;
                }
            }
        }

        const double tiltExp = cosmosActive ? cosmosSmooth[C_SpectralTilt] * 1.12 * cMix : 0.0;
        const double oddB = cosmosActive ? cosmosSmooth[C_OddBias] * cMix : 0.0;
        const double fA = cosmosSmooth[C_FormantA], fB = cosmosSmooth[C_FormantB], fSharp = cosmosSmooth[C_FormantSharpness];
        const double fWidthA = std::max (0.26, 0.95 / std::max (0.2, fSharp));
        const double fWidthB = std::max (0.32, 1.15 / std::max (0.2, fSharp));

        for (int v = 0; v < 4; ++v)
        {
            increments[(size_t) v] = frequencies[(size_t) v] / rate;
            double norm = 0.0;
            for (int k = 0; k < kPartials; ++k)
            {
                const int h = k + 1;
                const size_t j = (size_t) (v * kPartials + k);
                const double hollow = sourceHollow[(size_t) k];
                const double body = sourceBody[(size_t) k];
                const double focus = sourceFocus[(size_t) k];
                const double sheen = 0.65 + 0.35 * fastSin ((double) clock / rate * (0.11 + (double) v * 0.03)
                                                            + ((double) k / (double) kPartials) * (0.3 + smooth[P_Density] * 0.4));
                const double r = (toneMetalUsed && v > 1) ? toneRatio[(size_t) k] : (double) h;
                const double mask = clampVal ((rate * 0.43 - frequencies[(size_t) v] * r) / (rate * 0.08));
                double energy = (body * hollow + focus) * sheen * mask * (v == 0 ? (k == 0 ? 1.25 : 0.55) : 1.0);
                if (cosmosActive)
                {
                    const double oddShape = (h & 1)
                        ? (1.0 + std::max (0.0, oddB) * 1.5) * (1.0 - std::max (0.0, -oddB) * 0.72)
                        : (1.0 - std::max (0.0, oddB) * 0.94) * (1.0 + std::max (0.0, -oddB) * 1.55);
                    const double dA = ((double) h - fA) / fWidthA;
                    const double dB = ((double) h - fB) / fWidthB;
                    const double peakA = std::exp (-(dA * dA)) * (0.45 + 1.85 * fSharp);
                    const double peakB = std::exp (-(dB * dB)) * (0.40 + 1.75 * fSharp);
                    const double cosmosSpec = (0.03 + peakA + peakB) * oddShape * std::pow ((double) h, tiltExp);
                    energy = energy * (1.0 - 0.90 * cMix) + (0.18 + 0.82 * body) * cosmosSpec * sheen * mask * (0.90 * cMix);
                }
                goals[j] = energy;
                norm += energy;
            }
            const double tiltBoost = cosmosActive ? std::pow (1.36, std::fabs (tiltExp) * 0.48) : 1.0;
            const double scale = gains[(size_t) v] * tiltBoost / std::max (1.0, norm * 0.65);
            for (int k = 0; k < kPartials; ++k) goals[(size_t) (v * kPartials + k)] *= scale;
        }
    }

    void emitSnapshot()
    {
        std::string s = "{\"type\":\"state\",\"state\":{\"version\":\"G2\",\"frame\":" + std::to_string (clock) + ",\"route\":[";
        for (int i = 0; i < routeLength; ++i)
        {
            if (i > 0) s += ',';
            s += "\"" + workletJsonEscape (nodes[(size_t) route[(size_t) i]].id) + "\"";
        }
        s += "],\"nodes\":[";
        bool firstNode = true;
        for (const auto& n : nodes)
        {
            if (n.id.empty()) continue;
            if (! firstNode) s += ',';
            firstNode = false;
            double eSum = 0.0;
            for (float v : n.channels[0].ring) eSum += (double) v * (double) v;
            s += "{\"id\":\"" + workletJsonEscape (n.id)
               + "\",\"type\":\"" + (n.type >= 0 && n.type < kKindCount ? kKindNames[n.type] : "")
               + "\",\"hz\":" + workletFmtNum (n.hz)
               + ",\"lastFrame\":" + std::to_string (n.lastFrame)
               + ",\"storedEnergy\":" + workletFmtNum (eSum / (double) lag) + "}";
        }
        s += "],\"fade\":" + workletFmtNum (fade) + ",\"sourceFrequencies\":[";
        for (int i = 0; i < 4; ++i) { if (i > 0) s += ','; s += workletFmtNum (frequencies[(size_t) i]); }
        s += "],\"sourceGains\":[";
        for (int i = 0; i < 4; ++i) { if (i > 0) s += ','; s += workletFmtNum (gains[(size_t) i]); }
        s += "],\"memoryBytes\":" + std::to_string ((int64_t) 15 * lag * 2 * 4);
        s += ",\"web\":{\"live\":";
        s += webLive ? "true" : "false";
        s += ",\"awake\":" + std::to_string (webAwakeCount)
           + ",\"links\":" + std::to_string (webLinks) + ",\"ids\":[";
        for (int i = 0; i < kWeb; ++i) { if (i > 0) s += ','; s += "\"" + workletJsonEscape (webIds[(size_t) i]) + "\""; }
        s += "],\"on\":[";
        for (int i = 0; i < kWeb; ++i) { if (i > 0) s += ','; s += std::to_string ((int) webOn[(size_t) i]); }
        s += "],\"amp\":[";
        for (int i = 0; i < kWeb; ++i) { if (i > 0) s += ','; s += workletFmtNum (webAmp[(size_t) i]); }
        s += "],\"env\":[";
        for (int i = 0; i < kWeb; ++i) { if (i > 0) s += ','; s += workletFmtNum (webEnv[(size_t) i]); }
        s += "],\"queued\":" + std::to_string (webQueued) + "}}}";
        emitWorkletMsg (ctx, nodeId, s);
    }

    Context& ctx;
    int nodeId = 0;
    bool running = true;
    bool audibleConfirmed = false;

    double rate = 48000.0;
    int lag = 16324;
    std::array<double, kTableSize + 1> sine {};

    std::array<Organ, kNodes> nodes {};
    std::array<Organ, kRetiring> retiring {};
    std::array<int8_t, 3> route {};
    std::array<int8_t, 3> wanted {};
    int routeLength = 0, wantedLength = 0, retiringLength = 0;
    bool pending = false;
    double fade = 1.0;
    int64_t clock = 0;
    bool quietReset = true;

    std::array<double, P_Count> params {}, defaults {}, smooth {};
    std::array<int, P_Count> movingKeys {};
    std::array<uint8_t, 4> sourceEnabled {};
    std::array<double, 4> frequencies {}, gains {}, phases {}, increments {};
    std::array<double, kPartials * 4> energies {}, goals {};
    std::array<double, kPartials> sourceHollow {}, sourceBody {}, sourceFocus {};

    std::array<double, kPartials> toneRatio {};
    std::array<double, kPartials * 2> toneRe {}, toneIm {}, toneCos {}, toneSin {};
    std::array<double, 4> voicePanL {}, voicePanR {};
    bool toneMetalUsed = false;
    double cosmosPulsePhase = 0.0, cosmosFlutterPhase = 0.0;

    std::array<double, C_Count> cosmosGoal {}, cosmosSmooth {};
    std::array<float, kBodySize> bodyRingL {}, bodyRingR {};
    int bodyCursor = 0;
    double bodyLowL = 0.0, bodyLowR = 0.0;
    double bodyDelaySmoothL = 200.0, bodyDelaySmoothR = 150.0;

    double shapeWindow = std::numeric_limits<double>::quiet_NaN();
    double shapeCentre = std::numeric_limits<double>::quiet_NaN();
    double shapeHollow = std::numeric_limits<double>::quiet_NaN();
    double shapeRoughness = std::numeric_limits<double>::quiet_NaN();
    double shapeBody = std::numeric_limits<double>::quiet_NaN();
    double shapeSpread = std::numeric_limits<double>::quiet_NaN();
    double shapeBloom = std::numeric_limits<double>::quiet_NaN();

    int preparedStepFrames = -1;
    double preparedRouteStep = 0.0;
    std::array<double, 2> leftStates {}, rightStates {};

    double controlStep = 0.0, gainStep = 0.0, lowCoefficient = 0.0, fadeStep = 0.0;

    int webTick = 120;
    double webTickSec = 0.0025;
    int webRing = 762;
    std::array<std::string, kWeb> webIds {};
    std::array<uint8_t, kWeb> webOn {}, webFresh {}, webAwake {}, webTaken {};
    std::array<int8_t, kWeb> webAwakeList {}, webSlot {};
    std::array<double, kWeb> webBase {}, webX {}, webY {}, webRadius {};
    std::array<double, kWeb> webPanL {}, webPanR {}, webPanGoalL {}, webPanGoalR {}, webDecay {};
    std::array<double, kWeb> webAmp {}, webEnv {}, webTouch {}, webGlow {}, webKick {}, webRing2 {}, webRang {};
    std::array<double, kWeb * kWP> webRe {}, webIm {}, webCos {}, webSin {}, webInc {}, webIncGoal {}, webPart {};
    std::vector<float> webPending;
    std::array<int8_t, kWeb * 4> webFrom {}, webTo {};
    std::array<double, kWeb * 4> webGain {};
    std::array<int, kWeb * 4> webDelay {};
    std::vector<double> webRatios, webRatioValues;

    int webLinks = 0, webQueued = 0, webAwakeCount = 0, webVoices = 0, webCountdown = 0, webTickIndex = 0;
    bool webLive = false;
    double webSx = 1.0, webSy = 1.0, webAttack = 1.0, webRelease = 1.0;
    double webGateBefore = 0.0, webBallHz = 0.0, webSympClock = 0.0;
    double webSympathy = 0.6, webGlowAmt = 0.3;
};
} // namespace

std::unique_ptr<NativeWorkletProcessor> createMyzelGProcessor (
    Context& ctx, int nodeId, const std::string& optionsJson)
{
    return std::make_unique<NativeMyzelGProcessor> (ctx, nodeId, optionsJson);
}
} // namespace xg
