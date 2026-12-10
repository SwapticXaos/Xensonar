// Native C++ AudioWorklet processors:
//  - "xensonar-raw-resident-v1" (RawResidentProcessor: Root-Follow-Loop flowing + fragment grain engine)
//  - "xen-drum-voices" (DrumVoices: resident drum buffer playback, timeline envelope, low-pass, stereo panner, hat choke)
//
// Both speak the exact same tagged-JSON + binary blob MessagePort wire format as native_audio_shim.js and
// produce the exact same DSP math as src/audio/rfl/01_resident_worklet.js and src/audio/07b_live_voice_host.js,
// without touching JavaScriptCore or triggering GC pauses on the real-time audio thread.
#include "xg_native_worklets.h"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <limits>
#include <unordered_map>
#include <vector>

namespace xg
{
namespace
{
constexpr double kPi = 3.14159265358979323846;

// ------------------------------------------------------------------ compact JSON + tagged binary reader

struct JReader
{
    const char* p;
    const char* end;
    bool ok = true;

    void ws() { while (p < end && (*p == ' ' || *p == '\n' || *p == '\r' || *p == '\t')) ++p; }
    bool lit (const char* w) { size_t n = std::strlen (w); if ((size_t) (end - p) >= n && ! std::memcmp (p, w, n)) { p += n; return true; } return false; }

    std::string str()
    {
        std::string r;
        ++p;
        const char* start = p;
        while (p < end && *p != '"' && *p != '\\') ++p;
        if (p < end && *p == '"') { r.assign (start, (size_t) (p - start)); ++p; return r; }
        r.reserve ((size_t) (p - start) + 32);
        r.append (start, (size_t) (p - start));
        while (p < end && *p != '"')
        {
            if (*p == '\\' && p + 1 < end)
            {
                ++p;
                switch (*p)
                {
                    case 'n': r += '\n'; break;
                    case 't': r += '\t'; break;
                    case 'r': r += '\r'; break;
                    case 'b': r += '\b'; break;
                    case 'f': r += '\f'; break;
                    case 'u':
                    {
                        if (end - p < 5) { ok = false; return r; }
                        char hex[5] = { p[1], p[2], p[3], p[4], '\0' };
                        unsigned cp = (unsigned) std::strtoul (hex, nullptr, 16);
                        p += 4;
                        if (cp < 0x80) r += (char) cp;
                        else if (cp < 0x800) { r += (char) (0xC0 | (cp >> 6)); r += (char) (0x80 | (cp & 63)); }
                        else { r += (char) (0xE0 | (cp >> 12)); r += (char) (0x80 | ((cp >> 6) & 63)); r += (char) (0x80 | (cp & 63)); }
                        break;
                    }
                    default: r += *p;
                }
                ++p;
            }
            else
            {
                const char* span = p;
                while (p < end && *p != '"' && *p != '\\') ++p;
                r.append (span, (size_t) (p - span));
            }
        }
        if (p < end) ++p; else ok = false;
        return r;
    }

    JVal value()
    {
        JVal j;
        ws();
        if (p >= end) { ok = false; return j; }
        const char c = *p;
        if (c == '[')
        {
            j.t = JVal::T::Arr;
            ++p; ws();
            if (p < end && *p == ']') { ++p; return j; }
            while (ok)
            {
                j.a.push_back (value());
                ws();
                if (p < end && *p == ',') { ++p; continue; }
                if (p < end && *p == ']') { ++p; break; }
                ok = false;
            }
        }
        else if (c == '{')
        {
            j.t = JVal::T::Obj;
            ++p; ws();
            if (p < end && *p == '}') { ++p; return j; }
            while (ok)
            {
                ws();
                if (p >= end || *p != '"') { ok = false; break; }
                std::string k = str();
                ws();
                if (p >= end || *p != ':') { ok = false; break; }
                ++p;
                j.o.emplace_back (std::move (k), value());
                ws();
                if (p < end && *p == ',') { ++p; continue; }
                if (p < end && *p == '}') { ++p; break; }
                ok = false;
            }
        }
        else if (c == '"') { j.t = JVal::T::Str; j.s = str(); }
        else if (lit ("true")) { j.t = JVal::T::Bool; j.n = 1.0; }
        else if (lit ("false")) { j.t = JVal::T::Bool; j.n = 0.0; }
        else if (lit ("null")) { j.t = JVal::T::Null; }
        else
        {
            char* e = nullptr;
            j.n = std::strtod (p, &e);
            if (e == p) ok = false;
            else { j.t = JVal::T::Num; p = e; }
        }
        return j;
    }
};

bool parseJson (const std::string& text, JVal& out)
{
    JReader r { text.data(), text.data() + text.size() };
    out = r.value();
    return r.ok;
}

std::vector<uint8_t> decodeBase64 (const std::string& s)
{
    static const auto table = [] {
        std::array<int8_t, 256> t {};
        t.fill (-1);
        const char* a = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        for (int i = 0; i < 64; ++i) t[(unsigned char) a[i]] = (int8_t) i;
        return t;
    }();
    std::vector<uint8_t> out;
    out.reserve (s.size() * 3 / 4);
    int val = 0, bits = -8;
    for (unsigned char c : s)
    {
        const int8_t d = table[c];
        if (d < 0) continue;
        val = (val << 6) + d;
        bits += 6;
        if (bits >= 0) { out.push_back ((uint8_t) ((val >> bits) & 0xff)); bits -= 8; }
    }
    return out;
}

// Decode a tagged binary field ({"\u0001t":"Float32Array","ref":N} or {"\u0001t":"Float32Array","b":"..."})
template <typename Elem>
bool decodeTaggedArray (Context& ctx, const JVal* v, const char* expectedTag, std::vector<Elem>& out)
{
    if (! v || ! v->isObj()) return false;
    const JVal* tag = v->field ("\x01t");
    if (! tag || ! tag->isStr() || tag->s != expectedTag) return false;
    if (const JVal* ref = v->field ("ref"); ref && ref->isNum())
    {
        auto b = ctx.takeBlob ((int) ref->n);
        if (! b.data || (b.size % sizeof (Elem)) != 0)
        {
            delete[] b.data;
            return false;
        }
        out.resize (b.size / sizeof (Elem));
        if (b.size > 0) std::memcpy (out.data(), b.data, b.size);
        delete[] b.data;
        return true;
    }
    if (const JVal* b64 = v->field ("b"); b64 && b64->isStr())
    {
        auto bytes = decodeBase64 (b64->s);
        if ((bytes.size() % sizeof (Elem)) != 0) return false;
        out.resize (bytes.size() / sizeof (Elem));
        if (! bytes.empty()) std::memcpy (out.data(), bytes.data(), bytes.size());
        return true;
    }
    return false;
}

std::string jsonEscape (const std::string& s)
{
    std::string out;
    out.reserve (s.size() + 8);
    for (char c : s)
    {
        if (c == '"' || c == '\\') out += '\\';
        out += (c == '\n' || c == '\r') ? ' ' : c;
    }
    return out;
}

std::string fmtNum (double v)
{
    if (! std::isfinite (v)) return "null";
    char buf[48];
    std::snprintf (buf, sizeof (buf), "%.17g", v);
    return buf;
}

void emitWorkletMsg (Context& ctx, int nodeId, const std::string& payloadJson)
{
    OutEvent e { OutEvent::Kind::Message };
    e.node = nodeId;
    e.text = "{\"k\":\"m\",\"d\":" + payloadJson + "}";
    ctx.emit (std::move (e));
}

// ==================================================================
// 1. NativeRflProcessor ("xensonar-raw-resident-v1")
// ==================================================================

class NativeRflProcessor final : public NativeWorkletProcessor
{
public:
    static constexpr size_t kMaxPcmFrames = 4194304;
    static constexpr size_t kMaxCutFrames = 1048576;
    static constexpr int kMaxGrains = 1024;
    static constexpr int kMaxWindowsPerQuantum = 8;
    static constexpr double kLookaheadSec = 0.02;

    NativeRflProcessor (Context& c, int nid, const std::string& optionsJson)
        : ctx (c), nodeId (nid), sampleRate (c.sampleRate)
    {
        for (int t = 1; t < 159; ++t)
            hann[t] = (float) std::max (0.0, 0.5 - 0.5 * std::cos (2.0 * kPi * ((double) t / 159.0)));
        hann[0] = 0.0f;
        hann[159] = 0.0f;

        JVal root;
        if (parseJson (optionsJson, root))
        {
            const JVal* po = root.field ("processorOptions");
            if (po && po->isObj())
            {
                session = po->numField ("session", 0.0);
                asset = po->strField ("asset");
                token = po->numField ("token", 0.0);
                sourceId = po->numField ("sourceId", 0.0);
            }
        }
    }

    void portMessage (const std::string& json, uint64_t frame) override
    {
        if (stopped) return;
        JVal r;
        if (! parseJson (json, r) || ! r.isObj()) return;
        portMessageParsed (r, frame);
    }

    void portMessageParsed (const JVal& r, uint64_t frame) override
    {
        if (stopped || ! r.isObj()) return;
        if (r.numField ("session") != session || ! r.strFieldEq ("asset", asset)
            || r.numField ("token") != token || r.numField ("sourceId") != sourceId)
            return;

        const std::string* typePtr = r.strFieldPtr ("type");
        if (! typePtr) return;
        const std::string& type = *typePtr;
        if (type == "stop")
        {
            stopped = true;
            ready = false;
            coreStop();
            emitWorkletMsg (ctx, nodeId, baseIdentity ("released") + "}");
            return;
        }
        if (type == "load" && ! ready)
        {
            const double sr = r.numField ("sampleRate", 0.0);
            const JVal* chArr = r.field ("channels");
            if (! chArr || ! chArr->isArr() || chArr->a.size() < 1 || chArr->a.size() > 2
                || ! std::isfinite (sr) || sr < 8000.0 || sr > 192000.0)
                return;
            std::vector<float> ch0, ch1;
            if (! decodeTaggedArray (ctx, &chArr->a[0], "Float32Array", ch0)) return;
            if (ch0.size() < 2 || ch0.size() > kMaxPcmFrames) return;
            const size_t nCh = chArr->a.size();
            if (nCh == 2)
            {
                if (! decodeTaggedArray (ctx, &chArr->a[1], "Float32Array", ch1) || ch1.size() != ch0.size())
                    return;
            }
            CutMap cm;
            bool hasMap = false;
            const JVal* mapVal = r.field ("map");
            if (mapVal && ! mapVal->isNull())
            {
                if (! parseCutMap (mapVal, sr, ch0.size(), (int) sourceId, cm)) return;
                hasMap = true;
            }
            coreLoad (std::move (ch0), std::move (ch1), nCh == 2, sr, hasMap ? &cm : nullptr);
            ready = true;
            emitWorkletMsg (ctx, nodeId,
                baseIdentity ("ready")
                + ",\"sampleRate\":" + fmtNum (sr)
                + ",\"frameCount\":" + std::to_string (left.size())
                + ",\"channelCount\":" + std::to_string (nCh) + "}");
        }
        else if (type == "arm" && ready && ! hasProgram)
        {
            Program p;
            const double fw = r.numField ("firstWindowSec");
            const double nowSec = (double) frame / sampleRate;
            if (! parseProgram (r.field ("program"), p)
                || (p.fragment && ! hasCutMap)
                || p.loopEndSec > (double) left.size() / sourceSampleRate
                || ! std::isfinite (fw) || fw < nowSec)
            {
                emitWorkletMsg (ctx, nodeId, baseIdentity ("fault") + ",\"reason\":\"late-or-invalid-arm\"}");
                return;
            }
            sequence = r.numField ("sequence", 0.0);
            coreArm (p, fw);
            emitWorkletMsg (ctx, nodeId, baseIdentity ("owned") + ",\"firstWindowSec\":" + fmtNum (fw) + "}");
        }
        else if (type == "state" && ready && generating)
        {
            const double seq = r.numField ("sequence", -1.0);
            if (! (seq > sequence)) return;
            Program p;
            if (! parseProgram (r.field ("program"), p)
                || (p.fragment && ! hasCutMap)
                || p.loopEndSec > (double) left.size() / sourceSampleRate)
                return;
            sequence = seq;
            coreUpdate (p);
        }
        else if (type == "drain" && ready && hasProgram)
        {
            generating = false;
            emitWorkletMsg (ctx, nodeId,
                baseIdentity ("drained")
                + ",\"nextWindowSec\":" + fmtNum (nextWindowSec)
                + ",\"smoothedRootHz\":" + (hasSmoothedRootHz ? fmtNum (smoothedRootHz) : "null")
                + ",\"sessionAnchorHz\":" + (hasSessionAnchorHz ? fmtNum (sessionAnchorHz) : "null") + "}");
        }
    }

    int process (WorkletIO& io, uint64_t frame) override
    {
        if (stopped) return 0;
        if (io.outputs.empty() || ! io.outputs[0]) return 1;
        Bus& out = *io.outputs[0];
        const int frames = kQuantum;
        const int nch = out.channels;
        for (int c = 0; c < nch; ++c) std::memset (out.ch (c), 0, sizeof (float) * (size_t) frames);

        const uint64_t rf = hasLastFrame ? std::max (frame, lastFrame + lastLength) : frame;
        hasLastFrame = true;
        lastFrame = rf;
        lastLength = (uint64_t) frames;

        float* outL = nch > 0 ? out.ch (0) : nullptr;
        float* outR = nch > 1 ? out.ch (1) : nullptr;
        coreRender ((double) rf, outL, outR, frames);

        uint32_t nonZero = 0;
        for (int c = 0; c < nch; ++c)
        {
            const float* src = out.ch (c);
            for (int k = 0; k < frames; ++k)
            {
                uint32_t bits = 0;
                std::memcpy (&bits, src + k, sizeof (bits));
                nonZero |= (bits & 0x7fffffffu);
            }
        }
        out.silent = (nonZero == 0);

        if (! fault.empty() && ! faultSent)
        {
            faultSent = true;
            emitWorkletMsg (ctx, nodeId, baseIdentity ("fault") + ",\"reason\":\"" + jsonEscape (fault) + "\"}");
        }
        if (hasProgram && ! generating && poolCount == 0 && ! tailEnded)
        {
            tailEnded = true;
            coreStop();
            emitWorkletMsg (ctx, nodeId, baseIdentity ("tail-ended") + "}");
            stopped = true;
            return 0;
        }
        return 1;
    }

private:
    struct CutMap
    {
        double sr = 48000.0, duration = 0.0;
        size_t n = 0;
        int hop = 58;
        std::vector<double> base;
        std::vector<uint8_t> cross;
        std::vector<float> amp, slope, energy, peak;
    };

    struct Warp
    {
        bool active = false;
        double t0 = 0, t1 = 0, b0 = 0, b1 = 0, f = 120, to = 120, k = 0, anchorBeat = 0, key = 120;
    };

    struct Tuning
    {
        double maxGrains = 8;
        double grainWindowScale = 1.0, grainSpacingScale = 1.0, jitterScale = 1.0, sourceDurationScale = 1.0;
        double sourceStartGuardMs = 0.0, grainTimeDitherMs = 0.0, grainSourceDitherMs = 0.0, microCutSearchRadiusMs = 6.0;
        bool microCutSafety = false;
    };

    struct Program
    {
        bool fragment = false;
        double transportAnchorSec = 0, desiredLoopDurationSec = 1, loopStartSec = 0, loopEndSec = 1;
        double stepSec = 0.02, windowSec = 0.05, rawTargetHz = 110;
        bool hasEntryRootHz = false, hasSessionAnchorHz = false, hasSmoothedRootHz = false;
        double entryRootHz = 0, sessionAnchorHz = 0, smoothedRootHz = 0;
        Tuning tuning;
        Warp warp;
    };

    static double clampD (double v, double lo, double hi) { return std::max (lo, std::min (hi, v)); }
    static double wrapD (double v, double m) { double e = std::fmod (v, m); return e < 0.0 ? e + m : e; }
    static double unitG (double t, double n) { return 1.0 - clampD (std::fabs (t) / std::max (1e-4, n), 0.0, 1.0); }
    static double dither (double t)
    {
        if (! std::isfinite (t)) return 0.0;
        const double n = std::sin (t * 12.9898 + 78.233) * 43758.5453123;
        return (n - std::floor (n)) * 2.0 - 1.0;
    }
    static double liveTempoElapsed (const Warp& w, double t)
    {
        const double b = t < w.t0
            ? w.b0 + (t - w.t0) * w.f / 60.0
            : t < w.t1
                ? (w.k == 0.0 ? w.b0 + (t - w.t0) * w.f / 60.0 : w.b0 + w.f / w.k * (std::exp (w.k * (t - w.t0) / 60.0) - 1.0))
                : w.b1 + (t - w.t1) * w.to / 60.0;
        return (b - w.anchorBeat) * 60.0 / w.key;
    }

    std::string baseIdentity (const char* type) const
    {
        return std::string ("{\"type\":\"") + type
            + "\",\"session\":" + fmtNum (session)
            + ",\"asset\":\"" + jsonEscape (asset)
            + "\",\"token\":" + fmtNum (token)
            + ",\"sourceId\":" + fmtNum (sourceId);
    }

    bool parseCutMap (const JVal* m, double sr, size_t frames, int sid, CutMap& out)
    {
        if (! m || ! m->isObj()) return false;
        if (m->numField ("version") != 1.0 || m->numField ("sourceId") != (double) sid || sid < 1
            || frames < 2 || frames > kMaxCutFrames || sr < 8000.0 || sr > 192000.0
            || m->numField ("sr") != sr || m->numField ("n") != (double) frames)
            return false;
        const int expectedHop = std::max (24, std::min (128, (int) std::llround (sr * 0.0012)));
        if ((int) m->numField ("hop", 0.0) != expectedHop) return false;
        const size_t o = (frames + (size_t) expectedHop - 1) / (size_t) expectedHop;
        out.sr = sr;
        out.n = frames;
        out.duration = (double) frames / sr;
        out.hop = expectedHop;
        if (! decodeTaggedArray (ctx, m->field ("base"), "Float64Array", out.base) || out.base.size() != frames) return false;
        if (! decodeTaggedArray (ctx, m->field ("cross"), "Uint8Array", out.cross) || out.cross.size() != frames) return false;
        if (! decodeTaggedArray (ctx, m->field ("amp"), "Float32Array", out.amp) || out.amp.size() != o) return false;
        if (! decodeTaggedArray (ctx, m->field ("slope"), "Float32Array", out.slope) || out.slope.size() != o) return false;
        if (! decodeTaggedArray (ctx, m->field ("energy"), "Float32Array", out.energy) || out.energy.size() != o) return false;
        if (! decodeTaggedArray (ctx, m->field ("peak"), "Float32Array", out.peak) || out.peak.size() != o) return false;
        return true;
    }

    bool parseProgram (const JVal* v, Program& p) const
    {
        if (! v || ! v->isObj()) return false;
        const JVal* t = v->field ("tuning");
        if (! t || ! t->isObj()) return false;
        const JVal* modeV = v->field ("mode");
        if (modeV && ! modeV->isNull())
        {
            if (! modeV->isStr() || (modeV->s != "base" && modeV->s != "fragment")) return false;
            p.fragment = (modeV->s == "fragment");
        }
        p.transportAnchorSec = v->numField ("transportAnchorSec");
        p.desiredLoopDurationSec = v->numField ("desiredLoopDurationSec");
        p.loopStartSec = v->numField ("loopStartSec");
        p.loopEndSec = v->numField ("loopEndSec");
        p.stepSec = v->numField ("stepSec");
        p.windowSec = v->numField ("windowSec");
        p.rawTargetHz = v->numField ("rawTargetHz");
        if (! std::isfinite (p.transportAnchorSec) || ! std::isfinite (p.desiredLoopDurationSec) || p.desiredLoopDurationSec < 0.25
            || ! std::isfinite (p.loopStartSec) || p.loopStartSec < 0.0 || ! std::isfinite (p.loopEndSec) || p.loopEndSec <= p.loopStartSec
            || ! std::isfinite (p.stepSec) || p.stepSec < 0.008 || p.stepSec > 0.056
            || ! std::isfinite (p.windowSec) || p.windowSec < 0.024 || p.windowSec > 0.12
            || ! std::isfinite (p.rawTargetHz))
            return false;

        auto optNum = [] (const JVal* f, bool& has, double& val) -> bool {
            if (! f || f->isNull()) { has = false; val = 0.0; return true; }
            if (f->isNum() && std::isfinite (f->n)) { has = true; val = f->n; return true; }
            return false;
        };
        if (! optNum (v->field ("entryRootHz"), p.hasEntryRootHz, p.entryRootHz)) return false;
        if (! optNum (v->field ("sessionAnchorHz"), p.hasSessionAnchorHz, p.sessionAnchorHz)) return false;
        if (! optNum (v->field ("smoothedRootHz"), p.hasSmoothedRootHz, p.smoothedRootHz)) return false;

        auto& tn = p.tuning;
        tn.microCutSafety = t->field ("microCutSafety") ? t->field ("microCutSafety")->boolean() : false;
        if (! p.fragment && tn.microCutSafety) return false;
        tn.maxGrains = t->numField ("maxGrains");
        tn.grainWindowScale = t->numField ("grainWindowScale");
        tn.grainSpacingScale = t->numField ("grainSpacingScale");
        tn.jitterScale = t->numField ("jitterScale");
        tn.sourceDurationScale = t->numField ("sourceDurationScale");
        tn.sourceStartGuardMs = t->numField ("sourceStartGuardMs");
        tn.grainTimeDitherMs = t->numField ("grainTimeDitherMs");
        tn.grainSourceDitherMs = t->numField ("grainSourceDitherMs");
        tn.microCutSearchRadiusMs = t->numField ("microCutSearchRadiusMs");

        const double maxAllowedGrains = std::max (5.0, std::round ((p.fragment ? 480.0 : 400.0) * std::max (0.008, p.stepSec)));
        if (! std::isfinite (tn.maxGrains) || tn.maxGrains < 1.0 || tn.maxGrains > maxAllowedGrains
            || ! std::isfinite (tn.grainWindowScale) || tn.grainWindowScale < 0.72 || tn.grainWindowScale > 1.48
            || ! std::isfinite (tn.grainSpacingScale) || tn.grainSpacingScale < 0.52 || tn.grainSpacingScale > 2.2
            || ! std::isfinite (tn.jitterScale) || tn.jitterScale < 0.0 || tn.jitterScale > 3.5
            || ! std::isfinite (tn.sourceDurationScale) || tn.sourceDurationScale < 0.5 || tn.sourceDurationScale > 1.85
            || ! std::isfinite (tn.sourceStartGuardMs) || ! std::isfinite (tn.grainTimeDitherMs)
            || ! std::isfinite (tn.grainSourceDitherMs) || ! std::isfinite (tn.microCutSearchRadiusMs))
            return false;

        if (const JVal* w = v->field ("warp"); w && w->isObj())
        {
            p.warp.active = true;
            p.warp.t0 = w->numField ("t0", 0.0);
            p.warp.t1 = w->numField ("t1", 0.0);
            p.warp.b0 = w->numField ("b0", 0.0);
            p.warp.b1 = w->numField ("b1", 0.0);
            p.warp.f = w->numField ("f", 120.0);
            p.warp.to = w->numField ("to", 120.0);
            p.warp.k = w->numField ("k", 0.0);
            p.warp.anchorBeat = w->numField ("anchorBeat", 0.0);
            p.warp.key = w->numField ("key", 120.0);
        }
        return true;
    }

    double chooseCut (double targetSec, double loSec, double hiSec, double radiusSec) const
    {
        const CutMap& cm = cutMap;
        loSec = clampD (loSec, 0.0, std::max (0.0, cm.duration - 0.001));
        hiSec = clampD (hiSec, loSec, std::max (loSec, cm.duration - 0.001));
        targetSec = clampD (targetSec, loSec, hiSec);
        radiusSec = clampD (radiusSec, 0.0, 0.014);
        if (radiusSec <= 5e-4 || hiSec - loSec <= 5e-4) return targetSec;

        const double o = (double) cm.hop / cm.sr;
        const int a = (int) std::llround (targetSec / o);
        const int u = std::max (0, (int) std::floor (std::max (loSec, targetSec - radiusSec) / o));
        const int c = std::min ((int) cm.amp.size() - 1, (int) std::ceil (std::min (hiSec, targetSec + radiusSec) / o));
        if (c <= u) return targetSec;

        int h = a;
        double best = -std::numeric_limits<double>::infinity();
        const double w = std::max (1.0, std::ceil (radiusSec / o));
        for (int l = u; l <= c; ++l)
        {
            const double f = unitG ((double) cm.amp[(size_t) l], 0.055) * 0.34
                           + unitG ((double) cm.energy[(size_t) l], 0.13) * 0.21
                           + unitG ((double) cm.peak[(size_t) l], 0.24) * 0.12
                           + unitG ((double) cm.slope[(size_t) l], 0.08) * 0.18
                           + (1.0 - clampD (std::fabs ((double) (l - a)) / std::max (1.0, w), 0.0, 1.0)) * 0.15;
            if (f > best) { best = f; h = l; }
        }
        const int R = (int) std::llround (targetSec * cm.sr);
        const int d = h * cm.hop;
        const int A = std::max (0, (int) std::ceil (loSec * cm.sr));
        const int b = std::min ((int) cm.n - 2, (int) std::floor (hiSec * cm.sr));
        const int p = std::max (16, std::min ((int) std::llround (radiusSec * cm.sr), (int) std::llround (cm.sr * 0.0045)));
        const int g = std::max (A, d - p);
        const int M = std::min (b, d + p);
        if (M <= g) return clampD ((double) h * o, loSec, hiSec);

        int x = std::max (g, std::min (M, d));
        best = -std::numeric_limits<double>::infinity();
        const int stride = std::max (1, (int) std::floor (cm.sr / 12000.0));
        for (int l = g; l <= M; l += stride)
        {
            const double f = cm.base[(size_t) l]
                           + (1.0 - clampD (std::fabs ((double) (l - R)) / (double) std::max (1, p), 0.0, 1.0)) * 0.15
                           + (cm.cross[(size_t) l] ? 0.16 : 0.0);
            if (f > best) { best = f; x = l; }
        }
        return clampD ((double) x / cm.sr, loSec, hiSec);
    }

    void coreLoad (std::vector<float> ch0, std::vector<float> ch1, bool isStereo, double sr, CutMap* cm)
    {
        coreStop();
        left = std::move (ch0);
        right = isStereo ? std::move (ch1) : std::vector<float>();
        stereo = isStereo;
        sourceSampleRate = sr;
        if (cm) { cutMap = std::move (*cm); hasCutMap = true; }
        if (stereo && ! left.empty() && right.size() == left.size())
        {
            auto peak = [] (const std::vector<float>& c) {
                const size_t len = c.size(), step = std::max<size_t> (1, len / 65536);
                float m = 0.0f;
                for (size_t k = 0; k < len; k += step) { const float a = std::fabs (c[k]); if (a > m) m = a; }
                return m;
            };
            const float pl = peak (left), pr = peak (right);
            if (pr < 1e-5f && pl > 1e-4f) { right.clear(); stereo = false; }
            else if (pl < 1e-5f && pr > 1e-4f) { left = std::move (right); right.clear(); stereo = false; }
        }
    }

    void coreArm (const Program& p, double fw)
    {
        program = p;
        hasProgram = true;
        nextWindowSec = fw;
        latticeOriginSec = fw;
        ordinal = 0;
        hasSmoothedRootHz = p.hasSmoothedRootHz;
        smoothedRootHz = p.smoothedRootHz;
        hasSessionAnchorHz = p.hasSessionAnchorHz;
        sessionAnchorHz = p.sessionAnchorHz;
        generating = true;
        fault.clear();
    }

    void coreUpdate (const Program& p)
    {
        const bool gridChanged = ! hasProgram || p.stepSec != program.stepSec || p.transportAnchorSec != program.transportAnchorSec;
        program = p;
        hasProgram = true;
        if (gridChanged)
        {
            ordinal = std::max<int64_t> (0, (int64_t) std::ceil ((nextWindowSec - p.transportAnchorSec) / p.stepSec - 1e-9));
            latticeOriginSec = p.transportAnchorSec;
            nextWindowSec = latticeOriginSec + (double) ordinal * p.stepSec;
        }
    }

    void coreStop()
    {
        generating = false;
        poolCount = 0;
        left.clear();
        right.clear();
        stereo = false;
        hasProgram = false;
        hasCutMap = false;
        cutMap = {};
    }

    void expirePool (double nowSec)
    {
        int w = 0;
        for (int s = 0; s < poolCount; ++s)
        {
            if (poolWhen[s] + poolDur[s] <= nowSec) continue;
            if (w != s)
            {
                poolWhen[w] = poolWhen[s];
                poolDur[w] = poolDur[s];
                poolStartFrame[w] = poolStartFrame[s];
                poolStopFrame[w] = poolStopFrame[s];
                poolSourceFrame[w] = poolSourceFrame[s];
                poolSourceStep[w] = poolSourceStep[s];
                poolWindowStep[w] = poolWindowStep[s];
                poolSourceLimit[w] = poolSourceLimit[s];
            }
            ++w;
        }
        poolCount = w;
    }

    bool planSlice (double winStart, double winDur, double srcStart, double srcDur, double rate, bool frag)
    {
        const auto& h = program.tuning;
        const double m = std::fabs (std::log2 (std::max (1e-4, rate)));
        const double w = clampD (h.grainWindowScale, 0.48, 1.8);
        const double R = clampD (((frag ? 0.078 : 0.104) - m * (frag ? 0.009 : 0.007)
                                  + (m > 1.25 ? (m - 1.25) * (frag ? 0.006 : 0.004) : 0.0)
                                  + winDur * (frag ? 0.092 : 0.104)) * w,
                                 (frag ? 0.05 : 0.07) * std::min (1.0, w),
                                 (frag ? 0.165 : 0.19) * std::max (1.0, w));
        const double d = std::max (0.003, R * (1.0 - (frag ? 0.885 : 0.905)) * clampD (h.grainSpacingScale, 0.25, 2.4));
        const int A = std::max (1, (int) std::ceil (std::max (0.001, winDur) / d));
        const int b = std::max (1, (int) std::llround (h.maxGrains));
        const int p = std::min (A, b);
        if (poolCount + p > kMaxGrains) { fault = "pool-capacity"; generating = false; return false; }

        const double sourceEnd = std::min ((double) left.size() / sourceSampleRate, program.loopEndSec);
        const double g = A > b ? std::max (0.003, std::max (0.001, winDur) / (double) std::max (1, p)) : d;
        const double M = sourceEnd;
        const double x = std::max (0.008, std::min (srcDur * clampD (h.sourceDurationScale, 0.45, 2.4), std::max (0.008, M - srcStart)));
        const double l = std::max (0.012, std::min (x, R * rate * 1.18));
        const double f = std::max (srcStart, srcStart + x - l);
        const double W = std::max (0.0, f - srcStart);
        const double y = winStart * 997.173 + srcStart * 733.971 + rate * 113.147 + (frag ? 19.371 : 7.113);
        const double z = clampD (h.grainTimeDitherMs / 1000.0, 0.0, 0.006);
        const double N = std::min ({ z, std::max (0.0, g * 0.24), std::max (0.0, R * 0.035) });
        const double k = clampD (h.grainSourceDitherMs / 1000.0, 0.0, 0.012);
        const double L = h.microCutSearchRadiusMs / 1000.0;
        const double X = std::min ({ k, std::isfinite (L) ? std::max (0.0, L) * 0.72 : k, std::max (0.0, l * 0.08) });
        const double Z = (frag ? 0.008 : 0.003) * clampD (h.jitterScale, 0.0, 3.5);
        const double H = winStart + winDur;
        const int srcLim = std::min ((int) left.size() - 1, (int) std::ceil (sourceEnd * sourceSampleRate) - 1);
        const double pitch = (double) (float) rate;
        const double jGuard = clampD (h.sourceStartGuardMs / 1000.0, 0.0, 0.008);

        for (int F = 0; F < p; ++F)
        {
            double when = winStart + std::min (winDur, (double) F * g);
            if (F == 0 && jGuard > 2e-4) when = std::min (when + std::min (jGuard, std::max (0.0, g * 0.45)), H - 0.004);
            const double U = (z <= 5e-5 || N <= 5e-5) ? 0.0
                : (dither (y + (double) F * 1.61803398875 + 0.211) * 0.68 + dither (y + (double) F * 2.41421356237 + 3.719) * 0.32) * N;
            if (std::fabs (U) > 5e-5) when = clampD (when + U, winStart, std::max (winStart, H - 0.004));
            if (when >= H - 0.003) break;

            const double sd = (k <= 5e-5 || X <= 5e-5) ? 0.0
                : (dither (y + (double) F * 1.32471795724 + 11.17) * 0.74 + dither (y + (double) F * 2.2360679775 + 5.03) * 0.26) * X;
            const double tt = std::sin (((double) F + 1.0) * 1.618 + y * 37e-5) * l * Z;
            const double V = clampD (srcStart + W * (p <= 1 ? 0.0 : (double) F / (double) std::max (1, p - 1)) + tt + sd, srcStart, f);
            const double K = (frag && h.microCutSafety) ? chooseCut (V, srcStart, f, L) : V;
            const double Y = std::min (std::max (0.012, std::min (R, H - when)), std::max (0.0, (M - K) / rate));
            if (Y < 0.003) continue;

            const int v = poolCount++;
            const double sDur = std::min (M - K, Y * rate);
            poolWhen[v] = when;
            poolDur[v] = Y;
            poolSourceLimit[v] = srcLim;
            poolStartFrame[v] = when * sampleRate;
            poolSourceFrame[v] = (pitch == 1.0) ? std::round (K * sourceSampleRate) : K * sourceSampleRate;
            poolSourceStep[v] = pitch * sourceSampleRate / sampleRate;
            poolWindowStep[v] = 159.0 / (Y * sampleRate);
            poolStopFrame[v] = std::min ({
                std::ceil ((when + Y) * sampleRate),
                std::ceil ((when + sDur / pitch) * sampleRate),
                std::ceil (poolStartFrame[v] + ((double) (srcLim + 1) - poolSourceFrame[v]) / poolSourceStep[v])
            });
        }
        return true;
    }

    bool planWindow (double n)
    {
        if (! hasProgram || left.empty()) return false;
        const auto& e = program;
        const double elapsed = e.warp.active ? liveTempoElapsed (e.warp, n) : (n - e.transportAnchorSec);
        const double r = wrapD (elapsed, e.desiredLoopDurationSec);
        const double o = e.fragment ? std::min (e.windowSec, e.desiredLoopDurationSec)
                                    : std::min (e.windowSec, std::max (0.001, e.desiredLoopDurationSec - r));
        if (o <= 0.006) return true;

        const double a = clampD (std::isfinite (e.rawTargetHz) ? e.rawTargetHz : 110.0, 27.5, 3520.0);
        const double u = hasSmoothedRootHz ? clampD (smoothedRootHz, 27.5, 3520.0) : a;
        const double c = clampD (1.0 - std::exp (-std::max (0.001, e.stepSec) / 0.032), 0.08, 0.82);
        const double h = u + (a - u) * c;
        const double m = e.hasEntryRootHz ? std::max (1.0, e.entryRootHz)
                       : hasSessionAnchorHz ? std::max (1.0, sessionAnchorHz)
                       : std::max (1.0, h);
        const double w = clampD (clampD (h / m, 0.125, 8.0), 0.16, 9.5);
        if (e.fragment && ! hasCutMap) { fault = "missing-cut-map"; generating = false; return false; }

        const double d = std::max (0.01, e.loopEndSec - e.loopStartSec);
        if (e.fragment)
        {
            const double A = std::min (o, std::max (0.006, e.desiredLoopDurationSec - r));
            const int b = (o - A > 0.006) ? 2 : 1;
            if (poolCount + b * std::max (1, (int) std::llround (e.tuning.maxGrains)) > kMaxGrains)
            {
                fault = "pool-capacity";
                generating = false;
                return false;
            }
            double p = o, g = n, M = r;
            while (p > 0.006)
            {
                const double x = std::min (p, std::max (0.006, e.desiredLoopDurationSec - M));
                const double l = clampD (M / e.desiredLoopDurationSec, 0.0, 1.0);
                const double f = e.loopStartSec + d * l;
                const double W = std::max (0.008, std::min (std::max (0.008, d - d * l), d * (x / e.desiredLoopDurationSec)));
                planSlice (g, x, f, W, w, true);
                p -= x; g += x; M = 0.0;
            }
        }
        else
        {
            const double A = std::max (e.loopStartSec, std::min (e.loopEndSec - 0.02, e.loopStartSec + d * clampD (r / e.desiredLoopDurationSec, 0.0, 1.0)));
            const double b = std::min (d, std::max (0.018, d * (o / e.desiredLoopDurationSec) + 0.012));
            if (! planSlice (n, o, A, b, w, false)) return false;
        }
        smoothedRootHz = h; hasSmoothedRootHz = true;
        sessionAnchorHz = m; hasSessionAnchorHz = true;
        return true;
    }

    void coreRender (double frame, float* outL, float* outR, int frames)
    {
        if (frames <= 0 || left.empty() || ! hasProgram || ! outL) return;
        const double now = frame / sampleRate;
        expirePool (now);
        if (generating)
        {
            if (nextWindowSec < now)
            {
                const int64_t next = std::max (ordinal, (int64_t) std::ceil ((now - latticeOriginSec) / program.stepSec - 1e-9));
                ordinal = next;
                nextWindowSec = latticeOriginSec + (double) ordinal * program.stepSec;
            }
            const double horizon = now + std::max (kLookaheadSec, (double) frames / sampleRate);
            for (int planned = 0; nextWindowSec < horizon && planned < kMaxWindowsPerQuantum; ++planned)
            {
                if (! planWindow (nextWindowSec)) break;
                ++ordinal;
                nextWindowSec = latticeOriginSec + (double) ordinal * program.stepSec;
            }
        }
        const float* lSrc = left.data();
        const float* rSrc = (stereo && ! right.empty()) ? right.data() : nullptr;
        const bool isStereo = (outR != nullptr && rSrc != nullptr);

        for (int slot = 0; slot < poolCount; ++slot)
        {
            const int first = std::max (0, (int) (std::ceil (poolStartFrame[slot]) - frame));
            const int last = std::min (frames, (int) (poolStopFrame[slot] - frame));
            if (last <= first) continue;

            const double start = poolStartFrame[slot], source = poolSourceFrame[slot];
            const double sourceStep = poolSourceStep[slot], windowStep = poolWindowStep[slot];
            const int limit = poolSourceLimit[slot];

            if (isStereo)
            {
                for (int i = first; i < last; ++i)
                {
                    const double elapsed = frame + (double) i - start;
                    const double position = source + elapsed * sourceStep;
                    const int index = (int) position;
                    if (index < 0 || index > limit) continue;
                    const double fraction = position - (double) index;
                    const double phase = elapsed * windowStep;
                    const int wi = (int) phase;
                    const float env = (wi < 0 || wi >= 159) ? 0.0f
                        : (float) ((double) hann[wi] + ((double) hann[wi + 1] - (double) hann[wi]) * (phase - (double) wi));
                    const int next = index < limit ? index + 1 : index;
                    const float lv = (float) ((double) lSrc[index] + ((double) lSrc[next] - (double) lSrc[index]) * fraction);
                    const float rv = (float) ((double) rSrc[index] + ((double) rSrc[next] - (double) rSrc[index]) * fraction);
                    outL[i] += lv * env;
                    outR[i] += rv * env;
                }
            }
            else
            {
                for (int i = first; i < last; ++i)
                {
                    const double elapsed = frame + (double) i - start;
                    const double position = source + elapsed * sourceStep;
                    const int index = (int) position;
                    if (index < 0 || index > limit) continue;
                    const double fraction = position - (double) index;
                    const double phase = elapsed * windowStep;
                    const int wi = (int) phase;
                    const float env = (wi < 0 || wi >= 159) ? 0.0f
                        : (float) ((double) hann[wi] + ((double) hann[wi + 1] - (double) hann[wi]) * (phase - (double) wi));
                    const int next = index < limit ? index + 1 : index;
                    const float val = (float) ((double) lSrc[index] + ((double) lSrc[next] - (double) lSrc[index]) * fraction) * env;
                    outL[i] += val;
                    if (outR) outR[i] += val;
                }
            }
        }
    }

    Context& ctx;
    int nodeId = 0;
    double sampleRate = 48000.0;
    double session = 0.0, token = 0.0, sourceId = 0.0;
    std::string asset;

    bool ready = false, stopped = false, faultSent = false, tailEnded = false;
    double sequence = 0.0;
    bool hasLastFrame = false;
    uint64_t lastFrame = 0, lastLength = 0;

    std::vector<float> left, right;
    bool stereo = false;
    double sourceSampleRate = 48000.0;
    CutMap cutMap;
    bool hasCutMap = false;
    Program program;
    bool hasProgram = false, generating = false;
    double nextWindowSec = 0.0, latticeOriginSec = 0.0;
    int64_t ordinal = 0;
    bool hasSmoothedRootHz = false, hasSessionAnchorHz = false;
    double smoothedRootHz = 0.0, sessionAnchorHz = 0.0;
    std::string fault;

    float hann[160] {};
    int poolCount = 0;
    double poolWhen[kMaxGrains] {}, poolDur[kMaxGrains] {};
    double poolStartFrame[kMaxGrains] {}, poolStopFrame[kMaxGrains] {};
    double poolSourceFrame[kMaxGrains] {}, poolSourceStep[kMaxGrains] {}, poolWindowStep[kMaxGrains] {};
    int poolSourceLimit[kMaxGrains] {};
};

// ==================================================================
// 2. NativeDrumVoicesProcessor ("xen-drum-voices")
// ==================================================================

class NativeDrumVoicesProcessor final : public NativeWorkletProcessor
{
public:
    NativeDrumVoicesProcessor (Context& c, int nid, const std::string& optionsJson)
        : ctx (c), nodeId (nid), sr (c.sampleRate)
    {
        JVal root;
        if (parseJson (optionsJson, root))
            outputsN = std::max (1, (int) root.numField ("numberOfOutputs", 16.0));
        voices.reserve (64);
    }

    void portMessage (const std::string& json, uint64_t frame) override
    {
        if (dead) return;
        JVal m;
        if (! parseJson (json, m) || ! m.isObj()) return;
        portMessageParsed (m, frame);
    }

    void portMessageParsed (const JVal& m, uint64_t) override
    {
        if (dead || ! m.isObj()) return;
        const std::string* tPtr = m.strFieldPtr ("t");
        if (! tPtr) return;
        const std::string& t = *tPtr;
        if (t == "hit")
            handleHit (m);
        else if (t == "buf")
        {
            const int id = (int) m.numField ("id", -1.0);
            const JVal* chArr = m.field ("ch");
            if (id < 0 || ! chArr || ! chArr->isArr() || chArr->a.empty()) return;
            auto buf = std::make_shared<DrumBuf>();
            if (! decodeTaggedArray (ctx, &chArr->a[0], "Float32Array", buf->c0) || buf->c0.empty()) return;
            if (chArr->a.size() > 1)
            {
                if (! decodeTaggedArray (ctx, &chArr->a[1], "Float32Array", buf->c1) || buf->c1.size() != buf->c0.size())
                    buf->c1.clear();
            }
            buffers[id] = std::move (buf);
        }
        else if (t == "drop")
            buffers.erase ((int) m.numField ("id", -1.0));
        else if (t == "choke")
            handleChoke (m.numField ("at", 0.0));
        else if (t == "sync")
            emitWorkletMsg (ctx, nodeId, "{\"t\":\"sync\",\"id\":" + fmtNum (m.numField ("id", 0.0)) + "}");
        else if (t == "dispose")
        {
            dead = true;
            voices.clear();
            buffers.clear();
            openHatId = 0;
        }
    }

    int process (WorkletIO& io, uint64_t frame) override
    {
        if (dead) return 0;
        const int n = kQuantum;
        const int64_t f0 = hasClock ? std::max<int64_t> ((int64_t) frame, clock + clockLen) : (int64_t) frame;
        hasClock = true;
        clock = f0;
        clockLen = n;

        const size_t nOut = io.outputs.size();
        for (size_t o = 0; o < nOut; ++o)
        {
            if (o < io.outUsed.size() && ! io.outUsed[o]) { io.outputs[o]->silent = true; continue; }
            io.outputs[o]->zero();
        }
        if (voices.empty()) return 1;

        for (auto& v : voices)
        {
            if (v.done || v.outIdx < 0 || (size_t) v.outIdx >= nOut || v.start >= f0 + n) continue;
            if ((size_t) v.outIdx < io.outUsed.size() && ! io.outUsed[(size_t) v.outIdx])
            {
                // Keep lifecycle advancing even if output is momentarily disconnected
                if (f0 + n >= v.stop || v.read0 + (double) (f0 + n - v.start) >= (double) v.buf->c0.size()) v.done = true;
                continue;
            }
            Bus& out = *io.outputs[(size_t) v.outIdx];
            float* L = out.ch (0);
            float* R = out.channels > 1 ? out.ch (1) : L;
            const float* c0 = v.buf->c0.data();
            const float* c1 = v.buf->c1.empty() ? nullptr : v.buf->c1.data();
            const int len = (int) v.buf->c0.size();
            const int maxIdx = len - 1;
            out.silent = false;

            int k = (int) std::max<int64_t> (0, v.start - f0);
            for (; k < n; ++k)
            {
                const int64_t f = f0 + k;
                if (v.tail > 0)
                {
                    const float a = v.lp.step1 (0.0f);
                    const float b = c1 ? v.lp.step2 (0.0f) : a;
                    if (c1)
                    {
                        if (v.pan <= 0.0) { L[k] += (float) (a + b * v.gl); R[k] += (float) (b * v.gr); }
                        else { L[k] += (float) (a * v.gl); R[k] += (float) (b + a * v.gr); }
                    }
                    else { L[k] += (float) (a * v.gl); R[k] += (float) (a * v.gr); }
                    if (std::fabs (a) + std::fabs (b) < 1e-6f) ++v.quiet; else v.quiet = 0;
                    if (--v.tail == 0 || v.quiet > 256) { v.done = true; break; }
                    continue;
                }
                const double idx = v.read0 + (double) (f - v.start);
                if ((v.hasStop && f >= v.stop) || idx >= (double) len)
                {
                    if (v.hasLp && v.tail == 0 && (! c1 || k < n))
                    {
                        v.tail = c1 ? (n - k) : (int) std::ceil (0.5 * sr);
                        v.quiet = 0;
                        --k;
                        continue;
                    }
                    v.done = true;
                    break;
                }
                const int r = (int) std::floor (idx);
                const float fr = (float) (idx - (double) r);
                const int r2 = (r + 1 < len) ? (r + 1) : r;
                float a = 0.0f, b = 0.0f;
                if (fr == 0.0f) { a = c0[r]; if (c1) b = c1[r]; }
                else if (r == r2 && r >= 1) { a = c0[r] + (c0[r] - c0[r - 1]) * fr; if (c1) b = c1[r] + (c1[r] - c1[r - 1]) * fr; }
                else
                {
                    const int ri = std::min (r2, maxIdx);
                    a = (1.0f - fr) * c0[r] + fr * c0[ri];
                    if (c1) b = (1.0f - fr) * c1[r] + fr * c1[ri];
                }
                if (v.hasGain) { const float g = v.gain.at (f, k == 0, sr); a *= g; if (c1) b *= g; }
                if (v.hasLp) { a = v.lp.step1 (a); if (c1) b = v.lp.step2 (b); }
                if (c1)
                {
                    if (v.pan <= 0.0) { L[k] += (float) (a + b * v.gl); R[k] += (float) (b * v.gr); }
                    else { L[k] += (float) (a * v.gl); R[k] += (float) (b + a * v.gr); }
                }
                else { L[k] += (float) (a * v.gl); R[k] += (float) (a * v.gr); }
            }
            if (v.done && v.uid == openHatId) openHatId = 0;
        }

        size_t w = 0;
        for (size_t i = 0; i < voices.size(); ++i)
            if (! voices[i].done)
            {
                if (w != i) voices[w] = std::move (voices[i]);
                ++w;
            }
        voices.resize (w);
        return 1;
    }

private:
    struct DrumBuf { std::vector<float> c0, c1; };

    struct TlEvent { int k = 0; double t = 0.0; int64_t f = 0; float v = 1.0f; double tau = 0.0; };
    struct Timeline
    {
        float def = 1.0f, last = 1.0f;
        int p = -1, seg = -2;
        double mul = 1.0, acc = 0.0;
        float c = 0.0f;
        std::vector<TlEvent> ev;

        void add (TlEvent e, double sr)
        {
            e.f = (int64_t) std::ceil (e.t * sr);
            size_t i = ev.size();
            while (i > 0 && ev[i - 1].t > e.t) --i;
            ev.insert (ev.begin() + (std::ptrdiff_t) i, e);
        }
        void cancel (double t)
        {
            size_t i = ev.size();
            while (i > 0 && ev[i - 1].t >= t) --i;
            if (i < ev.size()) { ev.resize (i); if (p >= (int) i) p = (int) i - 1; seg = -2; }
        }
        float at (int64_t f, bool qStart, double sr)
        {
            const double t = (double) f / sr;
            while (p + 1 < (int) ev.size() && ev[(size_t) (p + 1)].f <= f) ++p;
            const TlEvent* pe = p >= 0 ? &ev[(size_t) p] : nullptr;
            const TlEvent* nx = (p + 1 < (int) ev.size()) ? &ev[(size_t) (p + 1)] : nullptr;
            float v = def;
            if (nx && (nx->k == 1 || nx->k == 2))
            {
                const double T0 = pe ? pe->t : 0.0;
                const float V0 = pe ? (pe->k == 3 ? last : pe->v) : def;
                const double T1 = nx->t;
                const float V1 = nx->v;
                if (nx->k == 1)
                {
                    const float k = (T1 - T0 <= 1.1754943508222875e-38) ? 0.0f : (float) (1.0 / (T1 - T0));
                    v = V0 + ((float) ((t - T0) * k)) * (V1 - V0);
                }
                else if (V0 * V1 <= 0.0f || T0 >= T1) v = V0;
                else
                {
                    if (seg != p + 1 || qStart)
                    {
                        seg = p + 1;
                        mul = std::pow ((double) V1 / (double) V0, 1.0 / ((T1 - T0) * sr));
                        acc = (double) V0 * std::pow ((double) V1 / (double) V0, (t - T0) / (T1 - T0));
                    }
                    v = (float) acc;
                    acc *= mul;
                }
            }
            else if (pe && pe->k == 3)
            {
                if (t > pe->t + 10.0 * pe->tau) v = pe->v;
                else if (seg != p)
                {
                    seg = p;
                    c = (float) (1.0 - std::exp (-1.0 / (sr * pe->tau)));
                    v = (float) ((double) pe->v + ((double) last - (double) pe->v) * std::exp (-(t - pe->t) / pe->tau));
                }
                else v = last + (pe->v - last) * c;
            }
            else v = pe ? pe->v : def;
            last = v;
            return v;
        }
    };

    struct Lowpass
    {
        double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
        float x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        float u1 = 0, u2 = 0, z1 = 0, z2 = 0;
        void init (float hz, float q, double sr)
        {
            const double cutoff = std::max (0.0, std::min (1.0, (double) hz / (sr * 0.5)));
            if (cutoff == 1.0) { b0 = 1; b1 = b2 = a1 = a2 = 0; return; }
            if (! (cutoff > 0.0)) { b0 = b1 = b2 = a1 = a2 = 0; return; }
            const double res = std::pow (10.0, (double) q / 20.0);
            const double th = kPi * cutoff, alpha = std::sin (th) / (2.0 * res), cw = std::cos (th);
            const double beta = (1.0 - cw) * 0.5, ia = 1.0 / (1.0 + alpha);
            b0 = beta * ia; b1 = 2.0 * beta * ia; b2 = beta * ia; a1 = -2.0 * cw * ia; a2 = (1.0 - alpha) * ia;
        }
        float step1 (float x) { const float y = (float) (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2); x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }
        float step2 (float x) { const float y = (float) (b0 * x + b1 * u1 + b2 * u2 - a1 * z1 - a2 * z2); u2 = u1; u1 = x; z2 = z1; z1 = y; return y; }
    };

    struct Voice
    {
        uint64_t uid = 0;
        std::shared_ptr<DrumBuf> buf;
        int outIdx = 0;
        int64_t start = 0, stop = 0;
        bool hasStop = false, hasGain = false, hasLp = false, done = false;
        double read0 = 0.0, pan = 0.0, gl = 1.0, gr = 1.0;
        int tail = 0, quiet = 0;
        Timeline gain;
        Lowpass lp;
    };

    int64_t frameUp (double t) const { return (int64_t) std::ceil (std::round (t * sr * 1024.0) / 1024.0); }

    void handleChoke (double at)
    {
        if (openHatId == 0) return;
        for (auto& v : voices)
            if (v.uid == openHatId && ! v.done && v.hasGain)
            {
                v.gain.cancel (at);
                v.gain.add ({ 3, at, 0, 1e-4f, 0.01 }, sr);
                return;
            }
    }

    void handleHit (const JVal& m)
    {
        const int bid = (int) m.numField ("b", -1.0);
        const int outIdx = (int) m.numField ("o", -1.0);
        auto it = buffers.find (bid);
        if (it == buffers.end() || outIdx < 0 || outIdx >= outputsN) return;

        const double s = m.numField ("s", 0.0);
        const double exact = s * sr;
        int64_t start = frameUp (s);
        double read0 = std::max (0.0, (double) start - exact);
        if (hasClock && start < clock + clockLen) { start = clock + clockLen; read0 = 0.0; }

        Voice v;
        v.uid = ++nextUid;
        v.buf = it->second;
        v.outIdx = outIdx;
        v.start = start;
        v.read0 = read0;
        const double e = m.numField ("e", 0.0);
        if (e > 0.0) { v.hasStop = true; v.stop = frameUp (e); }
        v.pan = std::max (-1.0, std::min (1.0, m.numField ("p", 0.0)));
        const double pr = (v.pan * 0.5 + 0.5) * kPi * 0.5;
        const double pr2 = (v.pan <= 0.0 ? v.pan + 1.0 : v.pan) * kPi * 0.5;
        const bool isStereo = ! v.buf->c1.empty();
        v.gl = std::cos (isStereo ? pr2 : pr);
        v.gr = std::sin (isStereo ? pr2 : pr);

        if (const JVal* g = m.field ("g"); g && g->isArr())
        {
            v.hasGain = true;
            v.gain.ev.reserve (g->a.size());
            for (const auto& ev : g->a)
            {
                if (! ev.isArr() || ev.a.size() < 3) continue;
                TlEvent te;
                te.k = (int) ev.a[0].num (0.0);
                te.t = ev.a[1].num (0.0);
                te.f = (int64_t) std::ceil (te.t * sr);
                te.v = (float) ev.a[2].num (1.0);
                te.tau = ev.a.size() > 3 ? ev.a[3].num (0.0) : 0.0;
                v.gain.ev.push_back (te);
            }
        }
        const double f = m.numField ("f", 0.0);
        if (f > 0.0) { v.hasLp = true; v.lp.init ((float) f, 1.0f, sr); }
        if (m.field ("ck") && m.field ("ck")->boolean()) handleChoke (s);
        if (m.field ("oh") && m.field ("oh")->boolean()) openHatId = v.uid;
        if (voices.size() >= 512) voices.erase (voices.begin());
        voices.push_back (std::move (v));
    }

    Context& ctx;
    int nodeId = 0;
    double sr = 48000.0;
    int outputsN = 16;
    bool dead = false, hasClock = false;
    int64_t clock = -1, clockLen = 0;
    uint64_t nextUid = 0, openHatId = 0;
    std::unordered_map<int, std::shared_ptr<DrumBuf>> buffers;
    std::vector<Voice> voices;
};

// ==================================================================
// 3. NativeBassVoicesProcessor ("xen-bass-voices")
// ==================================================================

class NativeBassVoicesProcessor final : public NativeWorkletProcessor
{
public:
    NativeBassVoicesProcessor (Context& c, int nid, const std::string&)
        : ctx (c), nodeId (nid), sr (c.sampleRate)
    {
        voices.reserve (32);
    }

    void portMessage (const std::string& json, uint64_t frame) override
    {
        JVal m;
        if (! parseJson (json, m) || ! m.isObj()) return;
        portMessageParsed (m, frame);
    }

    void portMessageParsed (const JVal& m, uint64_t) override
    {
        if (! m.isObj()) return;
        const std::string* tPtr = m.strFieldPtr ("t");
        if (! tPtr) return;
        const std::string& t = *tPtr;
        if (t == "tables")
        {
            const JVal* tabs = m.field ("tables");
            if (! tabs || ! tabs->isObj()) return;
            tables.clear();
            for (const auto& [shape, sv] : tabs->o)
            {
                if (! sv.isObj()) continue;
                auto wt = std::make_shared<WaveTable>();
                wt->size = (int) sv.numField ("size", 0.0);
                wt->ranges = (int) sv.numField ("ranges", 0.0);
                wt->lowest = (float) sv.numField ("lowest", 1.0);
                wt->rateScale = (float) sv.numField ("rateScale", 1.0);
                const JVal* arr = sv.field ("t");
                if (wt->size <= 0 || (wt->size & (wt->size - 1)) != 0 || wt->ranges <= 0 || ! arr || ! arr->isArr())
                    continue;
                wt->t.resize (arr->a.size());
                bool ok = true;
                for (size_t r = 0; r < arr->a.size(); ++r)
                {
                    if (! decodeTaggedArray (ctx, &arr->a[r], "Float32Array", wt->t[r]) || (int) wt->t[r].size() < wt->size)
                    { ok = false; break; }
                }
                if (ok && (int) wt->t.size() >= wt->ranges)
                    tables[shape] = std::move (wt);
            }
        }
        else if (t == "note")
        {
            handleNote (m);
        }
        else if (t == "sync")
        {
            emitWorkletMsg (ctx, nodeId, "{\"t\":\"sync\",\"id\":" + fmtNum (m.numField ("id", 0.0)) + "}");
        }
        else if (t == "cancel")
        {
            const double id = m.numField ("id", -1.0);
            const double at = m.numField ("at", 0.0);
            const int64_t cancelFrame = (int64_t) std::ceil (at * sr);
            for (auto& v : voices)
                if (v.id == id) v.cancelAt = cancelFrame;
        }
        else if (t == "dispose")
        {
            dead = true;
            voices.clear();
        }
    }

    int process (WorkletIO& io, uint64_t frame) override
    {
        if (dead) return 0;
        const int n = kQuantum;
        const int64_t f0 = hasClock ? std::max<int64_t> ((int64_t) frame, clock + clockLen) : (int64_t) frame;
        hasClock = true;
        clock = f0;
        clockLen = n;

        Bus* out0Bus = (! io.outputs.empty() && io.outputs[0]) ? io.outputs[0] : nullptr;
        Bus* out1Bus = (io.outputs.size() > 1 && io.outputs[1] && (io.outUsed.size() <= 1 || io.outUsed[1])) ? io.outputs[1] : nullptr;
        if (out0Bus) out0Bus->zero();
        if (out1Bus) out1Bus->zero();
        if (! out0Bus || voices.empty() || tables.empty()) return 1;

        float* out0 = out0Bus->ch (0);
        float* out1 = out1Bus ? out1Bus->ch (0) : nullptr;
        const float* detVals = nullptr;
        size_t detCount = 0;
        for (const auto& p : io.params)
            if (p.name && *p.name == "detune") { detVals = p.values; detCount = p.count; break; }

        bool wrote0 = false, wrote1 = false;
        for (auto& v : voices)
        {
            if (v.done || v.start >= f0 + n) continue;
            const int q0 = v.start > f0 ? (int) (v.start - f0) : 0;
            const bool hasFm = v.fmHz > 0.0f && v.hasFmOsc;
            if (hasFm)
            {
                for (int k = 0; k < q0; ++k) fmBuf[k] = 0.0f;
                for (int k = q0; k < n; ++k)
                {
                    const int64_t f = f0 + k;
                    if (f < v.stop)
                    {
                        const int kk = k - q0;
                        const float d = v.hasFixed ? v.fixed : (detVals ? (detCount > 1 ? detVals[kk] : detVals[0]) : 0.0f);
                        if (d != v.detune) { v.detune = d; v.scale = (float) std::pow (2.0, (double) (float) (d / 1200.0f)); }
                        const float mhz = v.fmOsc.freq.at (f - q0, k == q0, sr);
                        fmBuf[k] = (float) (oscSample (v.fmOsc, (float) (mhz * v.scale)) * v.fmHz);
                    }
                    else fmBuf[k] = 0.0f;
                }
            }
            for (int k = q0; k < n; ++k)
            {
                const int64_t f = f0 + k;
                if (f >= v.end || f >= v.cancelAt) { v.done = true; break; }
                float x = 0.0f;
                if (f < v.stop)
                {
                    const int kk = k - q0;
                    const float d = v.hasFixed ? v.fixed : (detVals ? (detCount > 1 ? detVals[kk] : detVals[0]) : 0.0f);
                    if (d != v.detune) { v.detune = d; v.scale = (float) std::pow (2.0, (double) (float) (d / 1200.0f)); }
                    const float scale = v.scale;
                    const float fmAdd = hasFm ? fmBuf[kk] : 0.0f;
                    for (auto& o : v.osc)
                    {
                        const float hz = o.freq.at (f - q0, k == q0, sr);
                        const float effHz = (hasFm && o.fmTarget) ? (float) ((float) (hz + fmAdd) * scale) : (float) (hz * scale);
                        o.y = oscSample (o, effHz);
                    }
                    for (const auto& o : v.osc)
                        x = (float) (x + (o.w == 1.0f ? o.y : (float) (o.y * o.w)));
                }
                float s = (float) (x * v.mix);
                if (v.curve)
                {
                    const float* c = v.curve->data();
                    const float vi = std::max (0.0f, std::min (1023.0f, (float) ((float) (s + 1.0f) * 511.5f)));
                    const int i1 = std::min (1023, (int) vi);
                    const int i2 = std::min (1023, i1 + 1);
                    s = (float) (c[i1] + (float) ((float) (vi - (float) i1) * (float) (c[i2] - c[i1])));
                }
                const float hz = v.freq.at (f, k == 0, sr);
                const float q = v.q.at (f, k == 0, sr);
                if (hz != v.lastHz || q != v.lastQ) { updateBq (v.bq, hz, q, v.ftype, sr); v.lastHz = hz; v.lastQ = q; }
                auto& b = v.bq;
                float y = (float) (b.b0 * s + b.b1 * b.x1 + b.b2 * b.x2 - b.a1 * b.y1 - b.a2 * b.y2);
                b.x2 = b.x1; b.x1 = s; b.y2 = b.y1; b.y1 = y;
                if (v.hasBq2)
                {
                    auto& c = v.bq2;
                    const float y2 = (float) (b.b0 * y + b.b1 * c.x1 + b.b2 * c.x2 - b.a1 * c.y1 - b.a2 * c.y2);
                    c.x2 = c.x1; c.x1 = y; c.y2 = c.y1; c.y1 = y2;
                    y = y2;
                }
                const float g = v.gain.at (f, k == 0, sr);
                const float o = (float) (y * g);
                if (o != 0.0f)
                {
                    out0[k] += o; wrote0 = true;
                    if (v.send && out1) { out1[k] += o; wrote1 = true; }
                }
            }
        }
        if (wrote0) out0Bus->silent = false;
        if (wrote1 && out1Bus) out1Bus->silent = false;

        size_t w = 0;
        for (size_t i = 0; i < voices.size(); ++i)
            if (! voices[i].done)
            {
                if (w != i) voices[w] = std::move (voices[i]);
                ++w;
            }
        voices.resize (w);
        return 1;
    }

private:
    struct WaveTable
    {
        int size = 4096, ranges = 36;
        float lowest = 11.71875f, rateScale = 0.08533333f;
        std::vector<std::vector<float>> t;
    };

    struct TlEvent { int k = 0; double t = 0.0; int64_t f = 0; float v = 1.0f; double tau = 0.0; };
    struct Timeline
    {
        float def = 1.0f, last = 1.0f;
        int p = -1, seg = -2;
        double mul = 1.0, acc = 0.0;
        float c = 0.0f;
        std::vector<TlEvent> ev;

        void init (float d, const JVal* arr, double sr)
        {
            def = d; last = d; p = -1; seg = -2;
            ev.clear();
            if (! arr || ! arr->isArr()) return;
            ev.reserve (arr->a.size());
            for (const auto& item : arr->a)
            {
                if (! item.isArr() || item.a.size() < 3) continue;
                TlEvent e;
                e.k = (int) item.a[0].num (0.0);
                e.t = item.a[1].num (0.0);
                e.f = (int64_t) std::ceil (e.t * sr);
                e.v = (float) item.a[2].num (d);
                e.tau = item.a.size() > 3 ? item.a[3].num (0.0) : 0.0;
                ev.push_back (e);
            }
        }
        float at (int64_t f, bool qStart, double sr)
        {
            const double t = (double) f / sr;
            while (p + 1 < (int) ev.size() && ev[(size_t) (p + 1)].f <= f) ++p;
            const TlEvent* pe = p >= 0 ? &ev[(size_t) p] : nullptr;
            const TlEvent* nx = (p + 1 < (int) ev.size()) ? &ev[(size_t) (p + 1)] : nullptr;
            float v = def;
            if (nx && (nx->k == 1 || nx->k == 2))
            {
                const double T0 = pe ? pe->t : 0.0;
                const float V0 = pe ? (pe->k == 3 ? last : pe->v) : def;
                const double T1 = nx->t;
                const float V1 = nx->v;
                if (nx->k == 1)
                {
                    const float k = (T1 - T0 <= 1.1754943508222875e-38) ? 0.0f : (float) (1.0 / (T1 - T0));
                    v = V0 + ((float) ((t - T0) * k)) * (V1 - V0);
                }
                else if (V0 * V1 <= 0.0f || T0 >= T1) v = V0;
                else
                {
                    if (seg != p + 1 || qStart)
                    {
                        seg = p + 1;
                        mul = std::pow ((double) V1 / (double) V0, 1.0 / ((T1 - T0) * sr));
                        acc = (double) V0 * std::pow ((double) V1 / (double) V0, (t - T0) / (T1 - T0));
                    }
                    v = (float) acc;
                    acc *= mul;
                }
            }
            else if (pe && pe->k == 3)
            {
                if (t > pe->t + 10.0 * pe->tau) v = pe->v;
                else if (seg != p)
                {
                    seg = p;
                    c = (float) (1.0 - std::exp (-1.0 / (sr * pe->tau)));
                    v = (float) ((double) pe->v + ((double) last - (double) pe->v) * std::exp (-(t - pe->t) / pe->tau));
                }
                else v = last + (pe->v - last) * c;
            }
            else v = pe ? pe->v : def;
            last = v;
            return v;
        }
    };

    struct Osc
    {
        std::shared_ptr<WaveTable> tab;
        float w = 1.0f, y = 0.0f, hz = std::numeric_limits<float>::quiet_NaN(), incr = 0.0f, tf = 0.0f;
        double vri = 0.0;
        const float* hi = nullptr;
        const float* lo = nullptr;
        bool fmTarget = false;
        Timeline freq;
    };

    struct Bq { double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0; float x1 = 0, x2 = 0, y1 = 0, y2 = 0; double qIn = std::numeric_limits<double>::quiet_NaN(), res = 1.0; };
    struct BqState { float x1 = 0, x2 = 0, y1 = 0, y2 = 0; };

    enum class FType { Lowpass, Bandpass, Notch };

    struct Voice
    {
        double id = 0.0;
        int64_t start = 0, stop = 0, end = 0, cancelAt = std::numeric_limits<int64_t>::max();
        bool send = false, hasFixed = false, hasFmOsc = false, hasBq2 = false, done = false;
        float fixed = 0.0f, fmHz = 0.0f, detune = std::numeric_limits<float>::quiet_NaN(), scale = 1.0f, mix = 1.0f;
        float lastHz = std::numeric_limits<float>::quiet_NaN(), lastQ = std::numeric_limits<float>::quiet_NaN();
        std::vector<Osc> osc;
        Osc fmOsc;
        std::shared_ptr<std::array<float, 1024>> curve;
        Timeline freq, q, gain;
        FType ftype = FType::Lowpass;
        Bq bq;
        BqState bq2;
    };

    static void updateBq (Bq& o, float cutoffHz, float q, FType ftype, double sr)
    {
        if (ftype == FType::Lowpass)
        {
            const double cutoff = std::max (0.0, std::min (1.0, (double) cutoffHz / (sr * 0.5)));
            if (cutoff == 1.0) { o.b0 = 1; o.b1 = o.b2 = o.a1 = o.a2 = 0; return; }
            if (! (cutoff > 0.0)) { o.b0 = o.b1 = o.b2 = o.a1 = o.a2 = 0; return; }
            if (o.qIn != (double) q) { o.qIn = (double) q; o.res = std::pow (10.0, (double) q / 20.0); }
            const double th = kPi * cutoff, alpha = std::sin (th) / (2.0 * o.res), cw = std::cos (th);
            const double beta = (1.0 - cw) * 0.5, ia = 1.0 / (1.0 + alpha);
            o.b0 = beta * ia; o.b1 = 2.0 * beta * ia; o.b2 = beta * ia; o.a1 = -2.0 * cw * ia; o.a2 = (1.0 - alpha) * ia;
            return;
        }
        const double cutoff = std::max (1e-4, std::min (0.999, (double) cutoffHz / (sr * 0.5)));
        const double th = kPi * cutoff, cw = std::cos (th), Q = std::max (0.1, (double) q);
        const double alpha = std::sin (th) / (2.0 * Q), ia = 1.0 / (1.0 + alpha);
        if (ftype == FType::Bandpass)
        {
            o.b0 = alpha * ia; o.b1 = 0.0; o.b2 = -alpha * ia; o.a1 = -2.0 * cw * ia; o.a2 = (1.0 - alpha) * ia;
            return;
        }
        o.b0 = ia; o.b1 = -2.0 * cw * ia; o.b2 = ia; o.a1 = -2.0 * cw * ia; o.a2 = (1.0 - alpha) * ia;
    }

    float oscSample (Osc& o, float hz) const
    {
        const WaveTable* tab = o.tab.get();
        if (! tab || tab->t.empty()) return 0.0f;
        const int size = tab->size, mask = size - 1;
        if (hz != o.hz || ! o.hi)
        {
            const float nyq = (float) (sr * 0.5);
            const float fq = std::max (-nyq, std::min (nyq, hz));
            o.hz = hz;
            o.incr = (float) (fq * tab->rateScale);
            const float ratio = fq != 0.0f ? (float) (std::fabs (fq) / tab->lowest) : 0.5f;
            const float cents = (float) ((float) std::log2 ((double) ratio) * 1200.0f);
            const float pr = std::max (0.0f, std::min ((float) (tab->ranges - 1), (float) (1.0f + (float) (cents / 400.0f))));
            const int i1 = (int) pr;
            o.hi = tab->t[(size_t) i1].data();
            o.lo = tab->t[(size_t) (i1 < tab->ranges - 1 ? i1 + 1 : i1)].data();
            o.tf = (float) (pr - (float) i1);
        }
        const int r0 = (int) std::floor (o.vri);
        const float fr = (float) ((float) o.vri - (float) r0);
        const int a = r0 & mask, b = (r0 + 1) & mask;
        const float sh = (float) (o.hi[a] + (float) (fr * (float) (o.hi[b] - o.hi[a])));
        const float sl = (float) (o.lo[a] + (float) (fr * (float) (o.lo[b] - o.lo[a])));
        const float y = (float) (sh + o.tf * (float) (sl - sh));
        double vri = o.vri + (double) o.incr;
        vri -= std::floor (vri / (double) size) * (double) size;
        o.vri = vri;
        return y;
    }

    std::shared_ptr<std::array<float, 1024>> curveFor (double grit)
    {
        if (auto it = curves.find (grit); it != curves.end()) return it->second;
        if (curves.size() > 64) curves.erase (curves.begin());
        auto c = std::make_shared<std::array<float, 1024>>();
        const double r = 0.65 + grit * 2.6;
        for (int a = 0; a < 1024; ++a)
        {
            const double o = (double) a / 1023.0 * 2.0 - 1.0;
            (*c)[(size_t) a] = (float) std::tanh (o * r);
        }
        curves[grit] = c;
        return c;
    }

    int64_t frameUp (double sec) const { return (int64_t) std::ceil (sec * sr - 1e-9); }

    bool makeOsc (const JVal& ov, Osc& out) const
    {
        auto it = tables.find (ov.strField ("type"));
        if (it == tables.end()) return false;
        out.tab = it->second;
        out.w = (float) ov.numField ("w", 1.0);
        out.fmTarget = ov.field ("fmTarget") && ov.field ("fmTarget")->boolean();
        out.freq.init (440.0f, ov.field ("freq"), sr);
        return true;
    }

    void handleNote (const JVal& m)
    {
        if (tables.empty()) return;
        const double at = m.numField ("at", 0.0);
        const double stopSec = m.numField ("stop", at);
        int64_t start = frameUp (at);
        if (at * sr - (double) start > 0.0) start += 1;
        if (hasClock && start < clock + clockLen) start = clock + clockLen;
        const int64_t stop = frameUp (stopSec);
        const double rawTail = m.numField ("tailSec", 0.15);
        const double tailSec = (std::isfinite (rawTail) && rawTail > 0.15) ? rawTail : 0.15;

        Voice v;
        v.id = m.numField ("id", 0.0);
        v.start = start;
        v.stop = stop;
        v.end = stop + (int64_t) std::ceil (tailSec * sr);
        v.send = m.field ("send") && m.field ("send")->boolean();
        if (const JVal* df = m.field ("detuneFixed"); df && df->isNum() && std::isfinite (df->n))
        { v.hasFixed = true; v.fixed = (float) df->n; }
        const double fmHz = m.numField ("fmHz", 0.0);
        if (std::isfinite (fmHz) && fmHz > 0.0) v.fmHz = (float) fmHz;
        if (const JVal* fmo = m.field ("fmOsc"); fmo && fmo->isObj())
            v.hasFmOsc = makeOsc (*fmo, v.fmOsc);

        if (const JVal* oscArr = m.field ("osc"); oscArr && oscArr->isArr())
        {
            v.osc.reserve (oscArr->a.size());
            for (const auto& ov : oscArr->a)
            {
                if (! ov.isObj()) continue;
                Osc o;
                if (makeOsc (ov, o)) v.osc.push_back (std::move (o));
            }
        }
        v.mix = (float) m.numField ("mix", 1.0);
        if (const JVal* gr = m.field ("grit"); gr && gr->isNum() && std::isfinite (gr->n))
            v.curve = curveFor (gr->n);
        v.freq.init (350.0f, m.field ("filterFreq"), sr);
        v.q.init (1.0f, m.field ("filterQ"), sr);
        v.gain.init (1.0f, m.field ("gain"), sr);
        const std::string ft = m.strField ("ftype");
        v.ftype = ft == "bandpass" ? FType::Bandpass : ft == "notch" ? FType::Notch : FType::Lowpass;
        v.hasBq2 = (int) m.numField ("poles", 2.0) == 4;

        if (voices.size() >= 512) voices.erase (voices.begin());
        voices.push_back (std::move (v));
    }

    Context& ctx;
    int nodeId = 0;
    double sr = 48000.0;
    bool dead = false, hasClock = false;
    int64_t clock = -1, clockLen = 0;
    std::array<float, kQuantum> fmBuf {};
    std::unordered_map<std::string, std::shared_ptr<WaveTable>> tables;
    std::unordered_map<double, std::shared_ptr<std::array<float, 1024>>> curves;
    std::vector<Voice> voices;
};

// ==================================================================
// 4. NativeEqLiveProcessor ("xensonar-eq-live-v2")
// ==================================================================

class NativeEqLiveProcessor final : public NativeWorkletProcessor
{
public:
    NativeEqLiveProcessor (Context& c, int nid, const std::string& optionsJson)
        : ctx (c), nodeId (nid), sr (c.sampleRate)
    {
        warmFrames = (int) std::llround (sr * 0.025);
        fadeFrames = (int) std::llround (sr * 0.025);
        transitionWarm = warmFrames;
        transitionFade = fadeFrames;
        reportAt = (uint64_t) std::llround (sr);

        JVal root;
        if (parseJson (optionsJson, root))
        {
            const JVal* po = root.field ("processorOptions");
            if (po && po->isObj())
            {
                if (const JVal* dt = po->field ("deferTransitions"); dt && dt->isBool())
                    deferred = dt->boolean();
                if (const JVal* init = po->field ("initial"); init && init->isObj())
                {
                    Plan p;
                    if (parsePlan (*init, p))
                    {
                        loadBank (banks[0], p);
                        revision = p.revision;
                        stats.applied++;
                    }
                }
            }
        }
    }

    ~NativeEqLiveProcessor() override
    {
        unqueue();
        release (0, 0);
    }

    void portMessage (const std::string& json, uint64_t frame) override
    {
        JVal m;
        if (! parseJson (json, m) || ! m.isObj()) return;
        portMessageParsed (m, frame);
    }

    void portMessageParsed (const JVal& m, uint64_t frame) override
    {
        if (! m.isObj()) return;
        const std::string* kindPtr = m.strFieldPtr ("kind");
        if (! kindPtr) return;
        const std::string& kind = *kindPtr;
        if (kind == "dispose")
        {
            dead = true;
            hasPending = false;
            unqueue();
            release (frame, 0);
            return;
        }
        if (kind != "plan") return;
        Plan p;
        if (! parsePlan (m, p) || p.revision <= revision) return;
        revision = p.revision;
        if (phase == 0 && samePlan (banks[active], p))
        {
            if (hasPending) stats.coalesced++;
            hasPending = false;
            unqueue();
            stats.unchanged++;
            return;
        }
        if (hasPending) stats.coalesced++;
        pending = p;
        hasPending = true;
        enqueue();
    }

    int process (WorkletIO& io, uint64_t frame) override
    {
        if (dead) return 0;
        if (io.outputs.empty() || ! io.outputs[0]) return 1;
        Bus& out = *io.outputs[0];
        const Bus* in = (! io.inputs.empty() && io.inputs[0]) ? io.inputs[0] : nullptr;
        const int n = kQuantum;
        const int nCh = out.channels;

        if (hasExpected && frame != expected)
        {
            stats.frameGaps++;
            if (deferred && frame > expected)
            {
                auto& sc = sched();
                sc.notBefore = std::max (sc.notBefore, frame + (uint64_t) std::ceil (sr * 0.1));
            }
        }
        hasExpected = true;
        expected = frame + (uint64_t) n;

        bool inputActive = false;
        if (in && ! in->silent)
        {
            for (int ch = 0; ch < in->channels && ! inputActive; ++ch)
            {
                const float* src = in->ch (ch);
                for (int i = 0; i < n; ++i)
                    if (src[i] != 0.0f) { inputActive = true; break; }
            }
        }

        if (sleeping && ! inputActive)
        {
            if (hasPending)
            {
                loadBank (banks[active], pending);
                hasPending = false;
                unqueue();
                stats.applied++;
            }
            out.zero();
            stats.frames += (uint64_t) n;
            stats.filters = 0;
            stats.sleeping = true;
            if (stats.frames >= reportAt) { reportAt = stats.frames + (uint64_t) std::llround (sr); emitStats(); }
            return 1;
        }

        sleeping = false;
        stats.sleeping = false;
        double blockPeak = 0.0;

        if (phase == 0 && hasPending)
        {
            if (samePlan (banks[active], pending))
            {
                hasPending = false;
                unqueue();
                stats.unchanged++;
            }
            else if (take (frame))
            {
                const Plan m = pending;
                hasPending = false;
                nextBank = 1 - active;
                loadBank (banks[nextBank], m);
                phase = 1;
                elapsed = 0;
                stats.applied++;
                transitionWarm = m.intent == Intent::Morph ? (int) std::llround (sr * 0.012)
                               : (m.intent == Intent::Paint || m.intent == Intent::Settle) ? (int) std::llround (sr * 0.025)
                               : warmFrames;
                transitionFade = m.intent == Intent::Morph ? (int) std::llround (sr * 0.020)
                               : (m.intent == Intent::Paint || m.intent == Intent::Settle) ? (int) std::llround (sr * 0.025)
                               : fadeFrames;
            }
            else stats.deferredQuanta++;
        }

        Bank& a = banks[active];
        Bank* b = phase ? &banks[nextBank] : nullptr;
        double inPk = stats.inputPeak, outPk = stats.outputPeak, pk = stats.peak;
        uint64_t inOver = 0, outOver = 0, bad = 0;

        if (! b && a.count == 0 && a.gain == 1.0)
        {
            for (int ch = 0; ch < nCh; ++ch)
            {
                const float* src = (in && ! in->silent) ? in->ch (ch < in->channels ? ch : 0) : nullptr;
                float* dst = out.ch (ch);
                if (! src) { std::memset (dst, 0, sizeof (float) * (size_t) n); continue; }
                for (int i = 0; i < n; ++i)
                {
                    const double raw = (double) src[i];
                    const double val = (raw - raw == 0.0) ? raw : 0.0;
                    dst[i] = (float) val;
                    const double mag = val < 0.0 ? -val : val;
                    if (mag > inPk) inPk = mag;
                    if (mag > outPk) outPk = mag;
                    if (mag > 1.0) { inOver++; outOver++; }
                    if (mag > pk) pk = mag;
                    if (mag > blockPeak) blockPeak = mag;
                }
            }
        }
        else if (! b)
        {
            const double* c = a.c.data();
            double* z = a.z.data();
            const int count = a.count;
            const double gain = a.gain;
            for (int ch = 0; ch < nCh; ++ch)
            {
                const float* src = (in && ! in->silent) ? in->ch (ch < in->channels ? ch : 0) : nullptr;
                float* dst = out.ch (ch);
                const int base = (ch & 1) * 48;
                for (int i = 0; i < n; ++i)
                {
                    const double raw = src ? (double) src[i] : 0.0;
                    const double safe = (raw - raw == 0.0) ? raw : 0.0;
                    const double inMag = safe < 0.0 ? -safe : safe;
                    if (inMag > inPk) inPk = inMag;
                    if (inMag > 1.0) inOver++;
                    double v = safe * gain;
                    for (int j = 0, s = base, k = 0; j < count; ++j, s += 2, k += 5)
                    {
                        const double y = c[k] * v + z[s];
                        z[s] = c[k + 1] * v - c[k + 3] * y + z[s + 1];
                        z[s + 1] = c[k + 2] * v - c[k + 4] * y;
                        v = y;
                    }
                    if (v - v != 0.0) { a.z.fill (0.0); bad++; v = 0.0; }
                    dst[i] = (float) v;
                    const double mag = v < 0.0 ? -v : v;
                    if (mag > outPk) outPk = mag;
                    if (mag > 1.0) outOver++;
                    if (mag > pk) pk = mag;
                    if (mag > blockPeak) blockPeak = mag;
                }
            }
        }
        else
        {
            const double* ca = a.c.data(); double* za = a.z.data(); const int na = a.count; const double ga = a.gain;
            const double* cb = b->c.data(); double* zb = b->z.data(); const int nb = b->count; const double gb = b->gain;
            for (int i = 0; i < n; ++i)
            {
                const double mix = (phase == 2 && transitionFade > 0) ? std::min (1.0, (double) elapsed / (double) transitionFade) : (phase == 2 ? 1.0 : 0.0);
                for (int ch = 0; ch < nCh; ++ch)
                {
                    const float* src = (in && ! in->silent) ? in->ch (ch < in->channels ? ch : 0) : nullptr;
                    const double raw = src ? (double) src[i] : 0.0;
                    const double x = (raw - raw == 0.0) ? raw : 0.0;
                    const double inMag = x < 0.0 ? -x : x;
                    if (inMag > inPk) inPk = inMag;
                    if (inMag > 1.0) inOver++;
                    const int base = (ch & 1) * 48;
                    double oldV = x * ga;
                    for (int j = 0, s = base, k = 0; j < na; ++j, s += 2, k += 5)
                    {
                        const double y = ca[k] * oldV + za[s];
                        za[s] = ca[k + 1] * oldV - ca[k + 3] * y + za[s + 1];
                        za[s + 1] = ca[k + 2] * oldV - ca[k + 4] * y;
                        oldV = y;
                    }
                    if (oldV - oldV != 0.0) { a.z.fill (0.0); bad++; oldV = 0.0; }
                    double freshV = x * gb;
                    for (int j = 0, s = base, k = 0; j < nb; ++j, s += 2, k += 5)
                    {
                        const double y = cb[k] * freshV + zb[s];
                        zb[s] = cb[k + 1] * freshV - cb[k + 3] * y + zb[s + 1];
                        zb[s + 1] = cb[k + 2] * freshV - cb[k + 4] * y;
                        freshV = y;
                    }
                    if (freshV - freshV != 0.0) { b->z.fill (0.0); bad++; freshV = 0.0; }
                    const double val = oldV + (freshV - oldV) * mix;
                    out.ch (ch)[i] = (float) val;
                    const double mag = val < 0.0 ? -val : val;
                    if (mag > outPk) outPk = mag;
                    if (mag > 1.0) outOver++;
                    if (mag > pk) pk = mag;
                    if (mag > blockPeak) blockPeak = mag;
                }
                if (phase)
                {
                    stats.dualFrames++;
                    elapsed++;
                    if (phase == 1 && elapsed >= transitionWarm) { phase = 2; elapsed = 0; }
                }
            }
        }

        out.silent = (blockPeak == 0.0);
        if (inPk > stats.inputPeak) stats.inputPeak = inPk;
        if (outPk > stats.outputPeak) stats.outputPeak = outPk;
        if (pk > stats.peak) stats.peak = pk;
        stats.inputOverUnity += inOver;
        stats.outputOverUnity += outOver;
        stats.nonfinite += bad;

        if (phase == 2 && elapsed >= transitionFade)
        {
            active = nextBank;
            nextBank = -1;
            phase = 0;
            elapsed = 0;
            release (frame, (uint64_t) n);
        }
        quietFrames = (! inputActive && blockPeak < 1e-12 && phase == 0) ? quietFrames + (uint64_t) n : 0;
        if (quietFrames >= (uint64_t) std::llround (sr))
        {
            banks[0].z.fill (0.0);
            banks[1].z.fill (0.0);
            sleeping = true;
        }
        stats.filters = a.count + (b ? b->count : 0);
        stats.frames += (uint64_t) n;
        if (stats.frames >= reportAt)
        {
            reportAt = stats.frames + (uint64_t) std::llround (sr);
            emitStats();
        }
        return 1;
    }

private:
    enum class Intent { Default, Morph, Paint, Settle };

    struct Bank
    {
        std::array<double, 120> c {};
        std::array<double, 96> z {};
        int count = 0;
        double gain = 1.0;
    };

    struct Plan
    {
        int64_t revision = -1;
        int count = 0;
        double gain = 1.0;
        std::array<double, 120> c {};
        Intent intent = Intent::Default;
    };

    struct Stats
    {
        uint64_t applied = 0, coalesced = 0, frameGaps = 0, nonfinite = 0;
        double peak = 0.0, inputPeak = 0.0, outputPeak = 0.0;
        uint64_t inputOverUnity = 0, outputOverUnity = 0;
        int filters = 0;
        uint64_t dualFrames = 0, frames = 0, unchanged = 0, deferredQuanta = 0;
        bool sleeping = false;
    };

    struct EqScheduler
    {
        NativeEqLiveProcessor* first = nullptr;
        NativeEqLiveProcessor* last = nullptr;
        NativeEqLiveProcessor* owner = nullptr;
        uint64_t notBefore = 0;
    };

    static std::unordered_map<Context*, EqScheduler>& schedMap()
    {
        static std::unordered_map<Context*, EqScheduler> map;
        return map;
    }
    EqScheduler& sched() { return schedMap()[&ctx]; }

    void enqueue()
    {
        if (! deferred || waiting || dead) return;
        waiting = true;
        waitNext = nullptr;
        auto& sc = sched();
        if (sc.last) sc.last->waitNext = this;
        else sc.first = this;
        sc.last = this;
    }
    void unqueue()
    {
        if (! waiting) return;
        auto& sc = sched();
        NativeEqLiveProcessor* prev = nullptr;
        NativeEqLiveProcessor* node = sc.first;
        while (node && node != this) { prev = node; node = node->waitNext; }
        if (node)
        {
            if (prev) prev->waitNext = node->waitNext;
            else sc.first = node->waitNext;
            if (sc.last == node) sc.last = prev;
        }
        waiting = false;
        waitNext = nullptr;
    }
    bool take (uint64_t frame)
    {
        if (! deferred) return true;
        auto& sc = sched();
        if (sc.owner || sc.first != this || frame < sc.notBefore) return false;
        unqueue();
        sc.owner = this;
        return true;
    }
    void release (uint64_t frame, uint64_t n)
    {
        auto it = schedMap().find (&ctx);
        if (it == schedMap().end()) return;
        auto& sc = it->second;
        if (sc.owner != this) return;
        sc.owner = nullptr;
        sc.notBefore = std::max (sc.notBefore, frame + n + (uint64_t) std::ceil (sr * 0.008));
        if (! sc.first && ! sc.owner) schedMap().erase (it);
    }

    bool parsePlan (const JVal& m, Plan& out)
    {
        const double revD = m.numField ("revision", std::numeric_limits<double>::quiet_NaN());
        const double cntD = m.numField ("count", std::numeric_limits<double>::quiet_NaN());
        const double gain = m.numField ("gain", std::numeric_limits<double>::quiet_NaN());
        if (! std::isfinite (revD) || std::floor (revD) != revD
            || ! std::isfinite (cntD) || std::floor (cntD) != cntD || cntD < 0.0 || cntD > 24.0
            || ! std::isfinite (gain) || gain < 0.0)
            return false;
        const JVal* cv = m.field ("coefficients");
        if (! cv) return false;
        std::vector<double> coeffs;
        if (cv->isArr())
        {
            if (cv->a.size() != 120) return false;
            coeffs.resize (120);
            for (size_t i = 0; i < 120; ++i) coeffs[i] = cv->a[i].num (0.0);
        }
        else if (! decodeTaggedArray (ctx, cv, "Float64Array", coeffs) || coeffs.size() != 120)
            return false;

        const int count = (int) cntD;
        for (int i = 0; i < count * 5; ++i)
            if (! std::isfinite (coeffs[(size_t) i])) return false;
        for (int i = 0; i < count; ++i)
        {
            const double a1 = coeffs[(size_t) (i * 5 + 3)];
            const double a2 = coeffs[(size_t) (i * 5 + 4)];
            if (std::fabs (a2) >= 1.0 || 1.0 + a1 + a2 <= 0.0 || 1.0 - a1 + a2 <= 0.0) return false;
        }
        out.revision = (int64_t) revD;
        out.count = count;
        out.gain = gain;
        std::copy (coeffs.begin(), coeffs.end(), out.c.begin());
        const std::string intent = m.strField ("intent");
        out.intent = intent == "morph" ? Intent::Morph
                   : intent == "paint" ? Intent::Paint
                   : intent == "settle" ? Intent::Settle
                   : Intent::Default;
        return true;
    }

    static bool samePlan (const Bank& bank, const Plan& m)
    {
        if (bank.count != m.count || bank.gain != m.gain) return false;
        for (int i = 0; i < m.count * 5; ++i)
            if (bank.c[(size_t) i] != m.c[(size_t) i]) return false;
        return true;
    }
    static void loadBank (Bank& bank, const Plan& m)
    {
        bank.c = m.c;
        bank.z.fill (0.0);
        bank.count = m.count;
        bank.gain = m.gain;
    }
    void emitStats()
    {
        emitWorkletMsg (ctx, nodeId,
            std::string ("{\"kind\":\"stats\"")
            + ",\"applied\":" + std::to_string (stats.applied)
            + ",\"coalesced\":" + std::to_string (stats.coalesced)
            + ",\"frameGaps\":" + std::to_string (stats.frameGaps)
            + ",\"nonfinite\":" + std::to_string (stats.nonfinite)
            + ",\"peak\":" + fmtNum (stats.peak)
            + ",\"inputPeak\":" + fmtNum (stats.inputPeak)
            + ",\"outputPeak\":" + fmtNum (stats.outputPeak)
            + ",\"inputOverUnity\":" + std::to_string (stats.inputOverUnity)
            + ",\"outputOverUnity\":" + std::to_string (stats.outputOverUnity)
            + ",\"filters\":" + std::to_string (stats.filters)
            + ",\"dualFrames\":" + std::to_string (stats.dualFrames)
            + ",\"frames\":" + std::to_string (stats.frames)
            + ",\"unchanged\":" + std::to_string (stats.unchanged)
            + ",\"deferredQuanta\":" + std::to_string (stats.deferredQuanta)
            + ",\"sleeping\":" + (stats.sleeping ? "true" : "false") + "}");
    }

    Context& ctx;
    int nodeId = 0;
    double sr = 48000.0;
    std::array<Bank, 2> banks;
    int active = 0, nextBank = -1, phase = 0, elapsed = 0;
    int warmFrames = 1200, fadeFrames = 1200, transitionWarm = 1200, transitionFade = 1200;
    int64_t revision = -1;
    bool hasExpected = false, dead = false, sleeping = false, deferred = false, waiting = false, hasPending = false;
    uint64_t expected = 0, quietFrames = 0, reportAt = 48000;
    NativeEqLiveProcessor* waitNext = nullptr;
    Plan pending;
    Stats stats;
};
} // namespace

bool isNativeWorkletName (const std::string& name)
{
    return name == "xensonar-raw-resident-v1"
        || name == "xen-drum-voices"
        || name == "xen-bass-voices"
        || name == "xensonar-eq-live-v2";
}

std::shared_ptr<const JVal> parseWorkletJson (const std::string& json)
{
    auto v = std::make_shared<JVal>();
    if (! parseJson (json, *v) || ! v->isObj()) return nullptr;
    return v;
}

std::unique_ptr<NativeWorkletProcessor> createNativeWorkletProcessor (
    Context& ctx, int nodeId, const std::string& name, const std::string& optionsJson)
{
    if (name == "xensonar-raw-resident-v1")
        return std::make_unique<NativeRflProcessor> (ctx, nodeId, optionsJson);
    if (name == "xen-drum-voices")
        return std::make_unique<NativeDrumVoicesProcessor> (ctx, nodeId, optionsJson);
    if (name == "xen-bass-voices")
        return std::make_unique<NativeBassVoicesProcessor> (ctx, nodeId, optionsJson);
    if (name == "xensonar-eq-live-v2")
        return std::make_unique<NativeEqLiveProcessor> (ctx, nodeId, optionsJson);
    return nullptr;
}
} // namespace xg
