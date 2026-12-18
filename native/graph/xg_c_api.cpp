// CORE-ABI-01: Implementation of the stable C ABI (xg_c_api.h) over libxg.
#include "xg_c_api.h"
#include "xg_engine.h"
#include "xg_morph.h"
#include "xg_native_worklets.h"
#include "xg_spectrogram.h"
#include "xg_stretch.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>
#include <memory>
#include <new>
#include <string>
#include <vector>

namespace
{
constexpr uint32_t kPsyParamCount = 56;
constexpr uint32_t kPsyMaxResonators = 8;

constexpr const char* kNativeWorkletNames[] = {
    "xensonar-raw-resident-v1",
    "xen-drum-voices",
    "xen-bass-voices",
    "xensonar-eq-live-v2",
    "xensonar-particle-resident-v1",
    "xen-nodal-hold-pcm-nh01",
    "xen-lane-time-pitch-v1",
    "xen-material-phase-v1",
    "xensonar-myzel-g",
    "xen-psylab-v1",
    "xensonar-master-pcm-v2",
    "xensonar-stems-pcm-v1",
    "xen-mt-capture"
};

constexpr uint32_t kNativeWorkletCount =
    static_cast<uint32_t> (sizeof (kNativeWorkletNames) / sizeof (kNativeWorkletNames[0]));

// Exact mirror of PARAMS in src/post-oct/034-xen-room-psylab.js and kRangeLo/Hi/Def in xg_native_psylab.cpp.
constexpr std::array<xg_psylab_param_info_t, kPsyParamCount> kPsyParams = {{
    {  0, "ratioB",       "B ratio",                "Hydra",   "x",  0.125,    16.0,     2.0,  XG_CURVE_EXP    },
    {  1, "ratioC",       "C ratio",                "Hydra",   "x",  0.125,    16.0,     3.5,  XG_CURVE_EXP    },
    {  2, "fmAB",         "B -> A",                 "Hydra",   "",   0.0,       8.0,     1.2,  XG_CURVE_LINEAR },
    {  3, "fmBC",         "C -> B",                 "Hydra",   "",   0.0,       8.0,     0.8,  XG_CURVE_LINEAR },
    {  4, "fmCA",         "A -> C ring",            "Hydra",   "",   0.0,       4.0,     0.3,  XG_CURVE_LINEAR },
    {  5, "selfFb",       "A feedback",             "Hydra",   "",   0.0,       2.0,     0.0,  XG_CURVE_LINEAR },
    {  6, "opMix",        "B in mix",               "Hydra",   "",   0.0,       1.0,     0.2,  XG_CURVE_LINEAR },
    {  7, "detune",       "Stereo detune",          "Hydra",   "ct", 0.0,      60.0,     8.0,  XG_CURVE_LINEAR },
    {  8, "shepMix",      "Staircase mix",          "Escher",  "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    {  9, "shepRate",     "Rise / fall",            "Escher",  "/s", -1.0,      1.0,     0.0,  XG_CURVE_CUBE   },
    { 10, "shepInterval", "Stack interval",         "Escher",  "x",  1.2,       4.0,     2.0,  XG_CURVE_EXP    },
    { 11, "fold",         "Fold",                   "Shape",   "",   0.0,       1.0,     0.15, XG_CURVE_LINEAR },
    { 12, "cutoff",       "Cutoff",                 "Shape",   "Hz", 30.0,  20000.0, 20000.0,  XG_CURVE_EXP    },
    { 13, "reso",         "Resonance",              "Shape",   "",   0.0,       1.0,     0.1,  XG_CURVE_LINEAR },
    { 14, "morph",        "LP / BP / HP",           "Shape",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 15, "crush",        "Dust",                   "Shape",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 16, "attack",       "Attack",                 "Env",     "s",  0.001,     4.0,     0.02, XG_CURVE_EXP    },
    { 17, "release",      "Release",                "Env",     "s",  0.02,     12.0,     1.2,  XG_CURVE_EXP    },
    { 18, "glide",        "Glide",                  "Env",     "s",  0.0,       2.0,     0.04, XG_CURVE_LINEAR },
    { 19, "shiftHz",      "Shift",                  "Spiral",  "Hz", -400.0,  400.0,     0.0,  XG_CURVE_CUBE   },
    { 20, "shiftMix",     "Shift mix",              "Spiral",  "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 21, "delayTime",    "Echo time",              "Spiral",  "s",  0.01,      2.0,     0.38, XG_CURVE_EXP    },
    { 22, "delayFb",      "Echo feedback",          "Spiral",  "",   0.0,       1.05,    0.45, XG_CURVE_LINEAR },
    { 23, "delayMix",     "Echo mix",               "Spiral",  "",   0.0,       1.0,     0.3,  XG_CURVE_LINEAR },
    { 24, "loopShift",    "Spiral shift in loop",   "Spiral",  "Hz", -60.0,    60.0,     0.0,  XG_CURVE_CUBE   },
    { 25, "spread",       "Ping-pong",              "Spiral",  "",   0.0,       1.0,     0.35, XG_CURVE_LINEAR },
    { 26, "resMix",       "Crystal mix",            "Crystal", "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 27, "resQ",         "Crystal ring",           "Crystal", "Q",  5.0,     600.0,    80.0,  XG_CURVE_EXP    },
    { 28, "chaosRate",    "Chaos speed",            "Chaos",   "",   0.02,     30.0,     0.4,  XG_CURVE_EXP    },
    { 29, "cFold",        "Chaos -> Fold",          "Chaos",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 30, "cFm",          "Chaos -> FM",            "Chaos",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 31, "cShift",       "Chaos -> Shift",         "Chaos",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 32, "cDelay",       "Chaos -> Echo time",     "Chaos",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 33, "cPan",         "Chaos -> Pan",           "Chaos",   "",   0.0,       1.0,     0.2,  XG_CURVE_LINEAR },
    { 34, "cCut",         "Chaos -> Cutoff",        "Chaos",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 35, "drive",        "Drive",                  "Out",     "",   0.0,       1.0,     0.1,  XG_CURVE_LINEAR },
    { 36, "level",        "Level",                  "Out",     "",   0.0,       1.0,     0.7,  XG_CURVE_LINEAR },
    { 37, "macro",        "Pad Y",                  "Out",     "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 38, "macroDepth",   "Pad Y depth",            "Out",     "",   0.0,       1.0,     0.6,  XG_CURVE_LINEAR },
    { 39, "waveMorph",    "Wave character",         "Organic", "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 40, "subMix",       "Sub -1 oct",             "Organic", "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 41, "ringMix",      "Ring mod (A*B)",         "Organic", "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 42, "noiseMix",     "Breath / Noise",         "Organic", "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 43, "noiseTone",    "Noise color",            "Organic", "",   0.0,       1.0,     0.55, XG_CURVE_LINEAR },
    { 44, "noiseBurst",   "Breath -> Burst",        "Organic", "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 45, "sustain",      "Sustain",                "Env",     "",   0.0,       1.0,     1.0,  XG_CURVE_LINEAR },
    { 46, "modDecay",     "Decay / Pluck",          "ModEnv",  "s",  0.01,      6.0,     0.35, XG_CURVE_EXP    },
    { 47, "envFm",        "Env -> FM & Fold",       "ModEnv",  "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 48, "envCut",       "Env -> Cutoff",          "ModEnv",  "",   -1.0,      1.0,     0.0,  XG_CURVE_CUBE   },
    { 49, "envPitch",     "Env -> Pitch zap",       "ModEnv",  "st", -24.0,    24.0,     0.0,  XG_CURVE_CUBE   },
    { 50, "keyTrack",     "Filter keytrack",        "Shape",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 51, "formantMix",   "Vocal mix",              "Space",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 52, "vowel",        "Vowel (U-O-A-E-I)",      "Space",   "",   0.0,       1.0,     0.5,  XG_CURVE_LINEAR },
    { 53, "echoDamp",     "Echo damping",           "Spiral",  "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 54, "spaceMix",     "Space cloud",            "Space",   "",   0.0,       1.0,     0.0,  XG_CURVE_LINEAR },
    { 55, "macroCut",     "Pad Y -> Cut/Vowel",     "Out",     "",   -1.0,      1.0,     0.0,  XG_CURVE_CUBE   }
}};

constexpr uint32_t kMyzelParamCount = 28;
constexpr uint32_t kMyzelMaxStages = 3;
constexpr uint32_t kMyzelOrganKindCount = 11;

constexpr const char* kMyzelOrganKinds[kMyzelOrganKindCount] = {
    "resonator", "formant_filter", "spectral_tilt", "wavefolder", "sub_harmonic",
    "shimmer_delay", "comb_filter", "grain_blur", "drive", "chorus", "bitcrusher"
};

// Exact mirror of NativeMyzelGProcessor::kParamNames and defaults in xg_native_myzel.cpp.
constexpr std::array<xg_myzel_param_info_t, kMyzelParamCount> kMyzelParams = {{
    {  0, "active",             "Active",               "Voice",  "",   0.0,    1.0,   0.0,  XG_CURVE_LINEAR },
    {  1, "root",               "Root frequency",       "Pitch",  "Hz", 35.0, 8000.0, 165.0, XG_CURVE_EXP    },
    {  2, "frequency",          "Frequency",            "Pitch",  "Hz", 35.0, 8000.0, 220.0, XG_CURVE_EXP    },
    {  3, "neighbourFrequency", "Neighbour frequency",  "Pitch",  "Hz", 35.0, 8000.0, 220.0, XG_CURVE_EXP    },
    {  4, "presence",           "Presence",             "Tone",   "",   0.0,    1.0,   0.5,  XG_CURVE_LINEAR },
    {  5, "neighbour",          "Neighbour blend",      "Tone",   "",   0.0,    1.0,   0.0,  XG_CURVE_LINEAR },
    {  6, "motion",             "Motion",               "Tone",   "",   0.0,    1.0,   0.0,  XG_CURVE_LINEAR },
    {  7, "brightness",         "Brightness",           "Tone",   "",   0.0,    1.0,   0.6,  XG_CURVE_LINEAR },
    {  8, "tension",            "Tension",              "Tone",   "",   0.0,    1.0,   0.3,  XG_CURVE_LINEAR },
    {  9, "body",               "Body",                 "Tone",   "",   0.0,    1.0,   0.6,  XG_CURVE_LINEAR },
    { 10, "level",              "Level",                "Out",    "",   0.0,    1.0,   0.7,  XG_CURVE_LINEAR },
    { 11, "pan",                "Pan",                  "Out",    "",  -1.0,    1.0,   0.0,  XG_CURVE_LINEAR },
    { 12, "roughness",          "Roughness",            "Tone",   "",   0.0,    1.0,   0.0,  XG_CURVE_LINEAR },
    { 13, "rootLevel",          "Root level",           "Mix",    "",   0.0,    1.0,   0.62, XG_CURVE_LINEAR },
    { 14, "ballLevel",          "Ball level",           "Mix",    "",   0.0,    1.0,   0.34, XG_CURVE_LINEAR },
    { 15, "nodeLevel",          "Node level",           "Mix",    "",   0.0,    1.0,   0.78, XG_CURVE_LINEAR },
    { 16, "ballToneLevel",      "Ball tone level",      "Mix",    "",   0.0,    1.0,   1.0,  XG_CURVE_LINEAR },
    { 17, "ballToneHz",         "Ball tone frequency",  "Pitch",  "Hz", 0.0,  8000.0,  0.0,  XG_CURVE_LINEAR },
    { 18, "ballToneGate",       "Ball tone gate",       "Voice",  "",   0.0,    1.0,   1.0,  XG_CURVE_LINEAR },
    { 19, "density",            "Density",              "Space",  "",   0.0,    1.0,   0.3,  XG_CURVE_LINEAR },
    { 20, "spread",             "Spread",               "Space",  "",   0.0,    1.0,   0.4,  XG_CURVE_LINEAR },
    { 21, "hollow",             "Hollow",               "Space",  "",   0.0,    1.0,   0.4,  XG_CURVE_LINEAR },
    { 22, "bloom",              "Bloom",                "Space",  "",   0.0,    1.0,   0.4,  XG_CURVE_LINEAR },
    { 23, "openness",           "Openness",             "Space",  "",   0.0,    1.0,   0.5,  XG_CURVE_LINEAR },
    { 24, "retention",          "Retention",            "Space",  "",   0.0,    1.0,   0.5,  XG_CURVE_LINEAR },
    { 25, "gesture",            "Gesture",              "Space",  "",   0.0,    1.0,   0.5,  XG_CURVE_LINEAR },
    { 26, "webLevel",           "Cosmos web level",     "Cosmos", "",   0.0,    1.0,   0.0,  XG_CURVE_LINEAR },
    { 27, "toneMetal",          "Tone metal",           "Tone",   "",   0.0,    1.0,   0.0,  XG_CURVE_LINEAR }
}};

// Fixed-size portable binary snapshot for Myzel-G:
// [0..3]     magic "XMYZ"
// [4..7]     uint32 version (1)
// [8..11]    uint32 param_count (28)
// [12..15]   uint32 stage_count (3)
// [16..239]  28 * double params (LE)
// [240..335] 3 * (int32 kind + pad32 + 3 * double {strength, x, y}) = 3 * 32 = 96 bytes
// [336..339] uint32 FNV-1a checksum of bytes [0..335]
constexpr size_t kMyzelStateBytes = 16 + kMyzelParamCount * sizeof (double) + kMyzelMaxStages * 32 + 4;

// Fixed-size portable binary snapshot:
// [0..3]   magic "XPSY"
// [4..7]   uint32 version (1)
// [8..11]  uint32 flags (bit 0 = fx_in)
// [12..15] uint32 res_count (0..8)
// [16..463]   56 * double params (LE)
// [464..527]   8 * double resonator Hz (LE)
// [528..531]  uint32 FNV-1a checksum of bytes [0..527]
constexpr size_t kPsyStateBytes = 16 + kPsyParamCount * sizeof (double) + kPsyMaxResonators * sizeof (double) + 4;

inline void writeU32LE (uint8_t* p, uint32_t v) noexcept
{
    p[0] = static_cast<uint8_t> (v & 0xFFu);
    p[1] = static_cast<uint8_t> ((v >> 8) & 0xFFu);
    p[2] = static_cast<uint8_t> ((v >> 16) & 0xFFu);
    p[3] = static_cast<uint8_t> ((v >> 24) & 0xFFu);
}

inline uint32_t readU32LE (const uint8_t* p) noexcept
{
    return static_cast<uint32_t> (p[0])
        | (static_cast<uint32_t> (p[1]) << 8)
        | (static_cast<uint32_t> (p[2]) << 16)
        | (static_cast<uint32_t> (p[3]) << 24);
}

inline void writeF64LE (uint8_t* p, double v) noexcept
{
    uint64_t bits = 0;
    std::memcpy (&bits, &v, sizeof (bits));
    for (int i = 0; i < 8; ++i)
        p[i] = static_cast<uint8_t> ((bits >> (8 * i)) & 0xFFu);
}

inline double readF64LE (const uint8_t* p) noexcept
{
    uint64_t bits = 0;
    for (int i = 0; i < 8; ++i)
        bits |= (static_cast<uint64_t> (p[i]) << (8 * i));
    double v = 0.0;
    std::memcpy (&v, &bits, sizeof (v));
    return v;
}

inline uint32_t fnv1a32 (const uint8_t* data, size_t len) noexcept
{
    uint32_t h = 2166136261u;
    for (size_t i = 0; i < len; ++i)
    {
        h ^= data[i];
        h *= 16777619u;
    }
    return h;
}

xg::JVal makeStr (const char* s)
{
    xg::JVal v;
    v.t = xg::JVal::T::Str;
    v.s = s;
    return v;
}

xg::JVal makeNum (double n)
{
    xg::JVal v;
    v.t = xg::JVal::T::Num;
    v.n = n;
    return v;
}

xg::JVal makeBool (bool b)
{
    xg::JVal v;
    v.t = xg::JVal::T::Bool;
    v.n = b ? 1.0 : 0.0;
    return v;
}

int32_t packPcmChannels (const std::vector<std::vector<float>>& chans, xg_pcm_buffer_t* out)
{
    if (! out) return XG_ERR_INVALID_ARG;
    std::memset (out, 0, sizeof (*out));
    const uint32_t nCh = static_cast<uint32_t> (chans.size());
    const uint32_t nFr = (nCh > 0) ? static_cast<uint32_t> (chans[0].size()) : 0u;
    if (nCh == 0 || nFr == 0)
    {
        out->status = XG_OK;
        return XG_OK;
    }
    const size_t total = static_cast<size_t> (nCh) * static_cast<size_t> (nFr);
    float* storage = new (std::nothrow) float[total];
    float** ptrs = new (std::nothrow) float*[nCh];
    if (! storage || ! ptrs)
    {
        delete[] storage;
        delete[] ptrs;
        out->status = XG_ERR_INTERNAL;
        return XG_ERR_INTERNAL;
    }
    for (uint32_t c = 0; c < nCh; ++c)
    {
        ptrs[c] = storage + static_cast<size_t> (c) * nFr;
        const size_t copyN = std::min<size_t> (nFr, chans[c].size());
        if (copyN > 0)
            std::memcpy (ptrs[c], chans[c].data(), copyN * sizeof (float));
        if (copyN < nFr)
            std::memset (ptrs[c] + copyN, 0, (nFr - copyN) * sizeof (float));
    }
    out->channels = ptrs;
    out->storage = storage;
    out->num_channels = nCh;
    out->num_frames = nFr;
    out->status = XG_OK;
    return XG_OK;
}
} // namespace

struct xg_engine_s
{
    std::unique_ptr<xg::Engine> engine;
};

struct xg_psylab_s
{
    double sampleRate = 48000.0;
    bool fxIn = false;
    std::unique_ptr<xg::Context> ctx;
    std::unique_ptr<xg::NativeWorkletProcessor> proc;

    // Pre-allocated quantum buses and arbitrary-block-size ring adapter (zero allocation in process)
    xg::Bus inBus;
    xg::Bus outBus;
    xg::WorkletIO io;
    uint32_t outCursor = xg::kQuantum; // kQuantum means empty -> render next quantum immediately
    uint32_t inFill = 0;
    uint64_t renderedFrames = 0;

    // Shadow state for lock-free getter & portable DAW state serialization
    std::array<double, kPsyParamCount> params {};
    std::array<double, kPsyMaxResonators> resHz {};
    uint32_t resCount = 0;

    // Pre-allocated JVal message templates for zero-allocation RT calls into NativeWorkletProcessor
    xg::JVal msgParam;
    xg::JVal msgNoteOn;
    xg::JVal msgNoteOff;
    xg::JVal msgBend;
    xg::JVal msgAllOff;
    xg::JVal msgRes;

    xg_psylab_s (double sr, bool enableFx)
        : sampleRate (sr > 0.0 ? sr : 48000.0), fxIn (enableFx)
    {
        for (uint32_t i = 0; i < kPsyParamCount; ++i)
            params[i] = kPsyParams[i].default_val;

        inBus.setChannels (2);
        inBus.zero();
        outBus.setChannels (2);
        outBus.zero();

        io.inputs.push_back (&inBus);
        io.outputs.push_back (&outBus);
        io.outUsed.push_back (1);

        // Pre-build reusable JVal payloads so audio-thread setters perform zero heap allocations.
        msgParam.t = xg::JVal::T::Obj;
        msgParam.o.reserve (3);
        msgParam.o.push_back ({ "t", makeStr ("p") });
        msgParam.o.push_back ({ "i", makeNum (0.0) });
        msgParam.o.push_back ({ "v", makeNum (0.0) });

        msgNoteOn.t = xg::JVal::T::Obj;
        msgNoteOn.o.reserve (4);
        msgNoteOn.o.push_back ({ "t", makeStr ("on") });
        msgNoteOn.o.push_back ({ "id", makeNum (0.0) });
        msgNoteOn.o.push_back ({ "hz", makeNum (440.0) });
        msgNoteOn.o.push_back ({ "vel", makeNum (1.0) });

        msgNoteOff.t = xg::JVal::T::Obj;
        msgNoteOff.o.reserve (3);
        msgNoteOff.o.push_back ({ "t", makeStr ("off") });
        msgNoteOff.o.push_back ({ "id", makeNum (0.0) });
        msgNoteOff.o.push_back ({ "fast", makeBool (false) });

        msgBend.t = xg::JVal::T::Obj;
        msgBend.o.reserve (3);
        msgBend.o.push_back ({ "t", makeStr ("bend") });
        msgBend.o.push_back ({ "id", makeNum (0.0) });
        msgBend.o.push_back ({ "hz", makeNum (440.0) });

        msgAllOff.t = xg::JVal::T::Obj;
        msgAllOff.o.reserve (1);
        msgAllOff.o.push_back ({ "t", makeStr ("alloff") });

        msgRes.t = xg::JVal::T::Obj;
        msgRes.o.reserve (2);
        msgRes.o.push_back ({ "t", makeStr ("res") });
        xg::JVal resArr;
        resArr.t = xg::JVal::T::Arr;
        resArr.a.reserve (kPsyMaxResonators);
        msgRes.o.push_back ({ "hz", std::move (resArr) });

        rebuildProcessor();
    }

    void rebuildProcessor()
    {
        ctx = std::make_unique<xg::Context> (sampleRate, 2);
        const std::string opts = fxIn ? "{\"fxIn\":true}" : "{}";
        proc = xg::createPsyLabProcessor (*ctx, 1, opts);
        if (proc) proc->onStart();
        outCursor = xg::kQuantum;
        inFill = 0;
        renderedFrames = 0;
        inBus.zero();
        outBus.zero();
        // Re-apply current shadow parameters and resonators
        if (proc)
        {
            for (uint32_t i = 0; i < kPsyParamCount; ++i)
            {
                msgParam.o[1].second.n = static_cast<double> (i);
                msgParam.o[2].second.n = params[i];
                proc->portMessageParsed (msgParam, renderedFrames);
            }
            if (resCount > 0)
            {
                auto& arr = msgRes.o[1].second.a;
                arr.clear();
                for (uint32_t i = 0; i < resCount; ++i)
                    arr.push_back (makeNum (resHz[i]));
                proc->portMessageParsed (msgRes, renderedFrames);
            }
        }
    }

    void renderOneQuantum (bool inputActive) noexcept
    {
        inBus.silent = ! inputActive;
        outBus.zero();
        if (proc)
            proc->process (io, renderedFrames);
        renderedFrames += static_cast<uint64_t> (xg::kQuantum);
        outCursor = 0;
    }
};

struct xg_myzel_s
{
    struct StageConfig
    {
        int32_t kind = -1; // -1 = bypassed, 0..10 = kMyzelOrganKinds[kind]
        double strength = 0.0;
        double x = 0.5;
        double y = 0.5;
    };

    double sampleRate = 48000.0;
    std::unique_ptr<xg::Context> ctx;
    std::unique_ptr<xg::NativeWorkletProcessor> proc;

    xg::Bus outBus;
    xg::WorkletIO io;
    uint32_t outCursor = xg::kQuantum;
    uint64_t renderedFrames = 0;

    std::array<double, kMyzelParamCount> params {};
    std::array<StageConfig, kMyzelMaxStages> stages {};

    // Pre-allocated single-parameter JVal objects (one per param key -> zero allocation on set_param!)
    std::array<xg::JVal, kMyzelParamCount> msgSingleParam;
    xg::JVal msgNoteOn;
    xg::JVal msgNoteBend;
    xg::JVal msgNoteOff;
    xg::JVal msgStages;

    explicit xg_myzel_s (double sr)
        : sampleRate (sr > 0.0 ? sr : 48000.0)
    {
        for (uint32_t i = 0; i < kMyzelParamCount; ++i)
        {
            params[i] = kMyzelParams[i].default_val;
            msgSingleParam[i].t = xg::JVal::T::Obj;
            msgSingleParam[i].o.reserve (1);
            msgSingleParam[i].o.push_back ({ kMyzelParams[i].key, makeNum (params[i]) });
        }

        // Default musical stage 0: resonator at moderate strength so Myzel-G sounds rich out of the box
        stages[0] = { 0, 0.35, 0.5, 0.5 };
        stages[1] = { -1, 0.0, 0.5, 0.5 };
        stages[2] = { -1, 0.0, 0.5, 0.5 };

        msgNoteOn.t = xg::JVal::T::Obj;
        msgNoteOn.o.reserve (5);
        msgNoteOn.o.push_back ({ "active", makeNum (1.0) });
        msgNoteOn.o.push_back ({ "frequency", makeNum (220.0) });
        msgNoteOn.o.push_back ({ "ballToneHz", makeNum (220.0) });
        msgNoteOn.o.push_back ({ "ballToneGate", makeNum (1.0) });
        msgNoteOn.o.push_back ({ "presence", makeNum (0.7) });

        msgNoteBend.t = xg::JVal::T::Obj;
        msgNoteBend.o.reserve (2);
        msgNoteBend.o.push_back ({ "frequency", makeNum (220.0) });
        msgNoteBend.o.push_back ({ "ballToneHz", makeNum (220.0) });

        msgNoteOff.t = xg::JVal::T::Obj;
        msgNoteOff.o.reserve (2);
        msgNoteOff.o.push_back ({ "active", makeNum (0.0) });
        msgNoteOff.o.push_back ({ "ballToneGate", makeNum (0.0) });

        msgStages.t = xg::JVal::T::Obj;
        msgStages.o.reserve (1);
        xg::JVal stArr;
        stArr.t = xg::JVal::T::Arr;
        stArr.a.reserve (kMyzelMaxStages);
        msgStages.o.push_back ({ "stages", std::move (stArr) });

        outBus.setChannels (2);
        outBus.zero();
        io.outputs.push_back (&outBus);
        io.outUsed.push_back (1);

        rebuildProcessor();
    }

    void pushStages()
    {
        if (! proc) return;
        auto& arr = msgStages.o[0].second.a;
        arr.clear();
        for (uint32_t s = 0; s < kMyzelMaxStages; ++s)
        {
            const auto& st = stages[s];
            if (st.kind < 0 || st.kind >= static_cast<int32_t> (kMyzelOrganKindCount)) continue;
            xg::JVal obj;
            obj.t = xg::JVal::T::Obj;
            obj.o.reserve (6);
            obj.o.push_back ({ "id", makeStr (s == 0 ? "s0" : (s == 1 ? "s1" : "s2")) });
            obj.o.push_back ({ "type", makeStr (kMyzelOrganKinds[st.kind]) });
            obj.o.push_back ({ "frequency", makeNum (params[2]) });
            obj.o.push_back ({ "strength", makeNum (st.strength) });
            obj.o.push_back ({ "x", makeNum (st.x) });
            obj.o.push_back ({ "y", makeNum (st.y) });
            arr.push_back (std::move (obj));
        }
        proc->portMessageParsed (msgStages, renderedFrames);
    }

    void rebuildProcessor()
    {
        ctx = std::make_unique<xg::Context> (sampleRate, 2);
        proc = xg::createMyzelGProcessor (*ctx, 2, "{}");
        if (proc) proc->onStart();
        outCursor = xg::kQuantum;
        renderedFrames = 0;
        outBus.zero();
        if (proc)
        {
            for (uint32_t i = 0; i < kMyzelParamCount; ++i)
            {
                msgSingleParam[i].o[0].second.n = params[i];
                proc->portMessageParsed (msgSingleParam[i], renderedFrames);
            }
            pushStages();
        }
    }

    void renderOneQuantum() noexcept
    {
        outBus.zero();
        if (proc)
            proc->process (io, renderedFrames);
        renderedFrames += static_cast<uint64_t> (xg::kQuantum);
        outCursor = 0;
    }
};

extern "C" {

/* ------------------------------------------------------------------ Discovery */

XG_API uint32_t xg_api_version(void)
{
    return XG_C_API_VERSION;
}

XG_API uint32_t xg_engine_capabilities(void)
{
    uint32_t caps = XG_CAP_LIVE_GRAPH
                  | XG_CAP_NATIVE_WORKLETS
                  | XG_CAP_PSYLAB
                  | XG_CAP_STRETCH
                  | XG_CAP_MORPH
                  | XG_CAP_SPECTROGRAM
                  | XG_CAP_MYZEL;
#if !defined(XG_FFT_FORCE_REFERENCE)
    caps |= XG_CAP_SIMD_FFT;
#endif
    return caps;
}

XG_API uint32_t xg_native_worklet_count(void)
{
    return kNativeWorkletCount;
}

XG_API const char* xg_native_worklet_name(uint32_t index)
{
    if (index >= kNativeWorkletCount) return nullptr;
    return kNativeWorkletNames[index];
}

/* ------------------------------------------------------------------ Live Graph Engine */

XG_API xg_engine_t* xg_engine_create(double sample_rate, int32_t channels)
{
    if (! (sample_rate > 0.0) || channels < 1 || channels > xg::kMaxChannels)
        return nullptr;
    try
    {
        auto* h = new xg_engine_s();
        h->engine = std::make_unique<xg::Engine> (sample_rate, static_cast<int> (channels));
        return h;
    }
    catch (...)
    {
        return nullptr;
    }
}

XG_API void xg_engine_destroy(xg_engine_t* eng)
{
    if (! eng) return;
    try { delete eng; } catch (...) {}
}

XG_API int32_t xg_engine_submit_json(xg_engine_t* eng, const char* json_utf8, size_t len)
{
    if (! eng || ! eng->engine || ! json_utf8 || len == 0)
        return XG_ERR_INVALID_ARG;
    try
    {
        std::string payload (json_utf8, len);
        std::string err;
        return eng->engine->post (payload, &err) ? XG_OK : XG_ERR_PARSE;
    }
    catch (...)
    {
        return XG_ERR_INTERNAL;
    }
}

XG_API void xg_engine_collect(xg_engine_t* eng)
{
    if (! eng || ! eng->engine) return;
    try { eng->engine->collect(); } catch (...) {}
}

XG_API void xg_engine_render_planar(xg_engine_t* eng,
                                    float* const* out_channels,
                                    int32_t num_channels,
                                    int32_t num_frames)
{
    if (! eng || ! eng->engine || ! out_channels || num_channels < 1 || num_frames <= 0)
        return;
    try
    {
        eng->engine->render (out_channels, static_cast<int> (num_channels), static_cast<int> (num_frames));
    }
    catch (...) {}
}

XG_API double xg_engine_sample_rate(const xg_engine_t* eng)
{
    return (eng && eng->engine) ? eng->engine->sampleRate() : 0.0;
}

XG_API uint64_t xg_engine_frames_rendered(const xg_engine_t* eng)
{
    return (eng && eng->engine) ? eng->engine->framesRendered() : 0u;
}

/* ------------------------------------------------------------------ PsyLab Direct Instrument / FX */

XG_API uint32_t xg_psylab_param_count(void)
{
    return kPsyParamCount;
}

XG_API int32_t xg_psylab_param_info(uint32_t index, xg_psylab_param_info_t* out_info)
{
    if (! out_info) return XG_ERR_INVALID_ARG;
    if (index >= kPsyParamCount) return XG_ERR_OUT_OF_RANGE;
    *out_info = kPsyParams[index];
    return XG_OK;
}

XG_API xg_psylab_t* xg_psylab_create(double sample_rate, int32_t enable_fx_in)
{
    if (! (sample_rate >= 8000.0 && sample_rate <= 384000.0))
        return nullptr;
    try
    {
        auto* inst = new xg_psylab_s (sample_rate, enable_fx_in != 0);
        if (! inst->proc)
        {
            delete inst;
            return nullptr;
        }
        return inst;
    }
    catch (...)
    {
        return nullptr;
    }
}

XG_API void xg_psylab_destroy(xg_psylab_t* inst)
{
    if (! inst) return;
    try { delete inst; } catch (...) {}
}

XG_API void xg_psylab_reset(xg_psylab_t* inst)
{
    if (! inst) return;
    try { inst->rebuildProcessor(); } catch (...) {}
}

XG_API int32_t xg_psylab_set_param(xg_psylab_t* inst, uint32_t index, double value)
{
    if (! inst || ! inst->proc) return XG_ERR_INVALID_ARG;
    if (index >= kPsyParamCount) return XG_ERR_OUT_OF_RANGE;
    if (! std::isfinite (value)) return XG_ERR_INVALID_ARG;

    const auto& info = kPsyParams[index];
    const double clamped = std::clamp (value, info.min_val, info.max_val);
    inst->params[index] = clamped;
    inst->msgParam.o[1].second.n = static_cast<double> (index);
    inst->msgParam.o[2].second.n = clamped;
    inst->proc->portMessageParsed (inst->msgParam, inst->renderedFrames);
    return XG_OK;
}

XG_API double xg_psylab_get_param(const xg_psylab_t* inst, uint32_t index)
{
    if (! inst || index >= kPsyParamCount) return 0.0;
    return inst->params[index];
}

XG_API void xg_psylab_note_on_hz(xg_psylab_t* inst, int32_t note_id, double hz, double velocity)
{
    if (! inst || ! inst->proc || ! std::isfinite (hz) || hz <= 0.0) return;
    const double v = std::isfinite (velocity) ? std::clamp (velocity, 0.0, 1.0) : 1.0;
    inst->msgNoteOn.o[1].second.n = static_cast<double> (note_id);
    inst->msgNoteOn.o[2].second.n = hz;
    inst->msgNoteOn.o[3].second.n = v;
    inst->proc->portMessageParsed (inst->msgNoteOn, inst->renderedFrames);
}

XG_API void xg_psylab_note_off(xg_psylab_t* inst, int32_t note_id, int32_t fast_release)
{
    if (! inst || ! inst->proc) return;
    inst->msgNoteOff.o[1].second.n = static_cast<double> (note_id);
    inst->msgNoteOff.o[2].second.n = fast_release ? 1.0 : 0.0;
    inst->proc->portMessageParsed (inst->msgNoteOff, inst->renderedFrames);
}

XG_API void xg_psylab_note_bend_hz(xg_psylab_t* inst, int32_t note_id, double hz)
{
    if (! inst || ! inst->proc || ! std::isfinite (hz) || hz <= 0.0) return;
    inst->msgBend.o[1].second.n = static_cast<double> (note_id);
    inst->msgBend.o[2].second.n = hz;
    inst->proc->portMessageParsed (inst->msgBend, inst->renderedFrames);
}

XG_API void xg_psylab_all_notes_off(xg_psylab_t* inst)
{
    if (! inst || ! inst->proc) return;
    inst->proc->portMessageParsed (inst->msgAllOff, inst->renderedFrames);
}

XG_API int32_t xg_psylab_set_resonators_hz(xg_psylab_t* inst, const double* freqs_hz, uint32_t count)
{
    if (! inst || ! inst->proc) return XG_ERR_INVALID_ARG;
    if (count > 0 && ! freqs_hz) return XG_ERR_INVALID_ARG;
    const uint32_t n = std::min (count, kPsyMaxResonators);
    auto& arr = inst->msgRes.o[1].second.a;
    arr.clear(); // capacity remains >= kPsyMaxResonators (zero reallocation)
    inst->resCount = 0;
    for (uint32_t i = 0; i < n; ++i)
    {
        const double f = freqs_hz[i];
        if (std::isfinite (f) && f >= 20.0 && f <= inst->sampleRate * 0.45)
        {
            inst->resHz[inst->resCount++] = f;
            arr.push_back (makeNum (f));
        }
    }
    inst->proc->portMessageParsed (inst->msgRes, inst->renderedFrames);
    return XG_OK;
}

XG_API void xg_psylab_process_stereo(xg_psylab_t* inst,
                                     const float* in_l,
                                     const float* in_r,
                                     float* out_l,
                                     float* out_r,
                                     uint32_t num_frames)
{
    if (! inst || ! inst->proc || ! out_l || num_frames == 0) return;
    const bool hasInput = inst->fxIn && (in_l != nullptr || in_r != nullptr);
    const float* srcL = in_l ? in_l : in_r;
    const float* srcR = in_r ? in_r : in_l;

    uint32_t done = 0;
    while (done < num_frames)
    {
        if (! hasInput)
        {
            // Zero-extra-latency path for instrument playback on any DAW block size.
            if (inst->outCursor >= static_cast<uint32_t> (xg::kQuantum))
            {
                inst->inBus.zero();
                inst->renderOneQuantum (false);
            }
            const uint32_t avail = static_cast<uint32_t> (xg::kQuantum) - inst->outCursor;
            const uint32_t chunk = std::min (num_frames - done, avail);
            const float* qL = inst->outBus.ch (0) + inst->outCursor;
            const float* qR = inst->outBus.ch (1) + inst->outCursor;
            std::memcpy (out_l + done, qL, chunk * sizeof (float));
            if (out_r)
                std::memcpy (out_r + done, qR, chunk * sizeof (float));
            inst->outCursor += chunk;
            done += chunk;
        }
        else
        {
            // FX-in path: fill 128-frame input quantum and drain stereo output continuously.
            const uint32_t space = static_cast<uint32_t> (xg::kQuantum) - inst->inFill;
            const uint32_t chunk = std::min (num_frames - done, space);
            float* dstInL = inst->inBus.ch (0) + inst->inFill;
            float* dstInR = inst->inBus.ch (1) + inst->inFill;
            std::memcpy (dstInL, srcL + done, chunk * sizeof (float));
            std::memcpy (dstInR, srcR + done, chunk * sizeof (float));

            // Emit previously rendered output samples aligned to this chunk
            if (inst->outCursor < static_cast<uint32_t> (xg::kQuantum))
            {
                const uint32_t outAvail = static_cast<uint32_t> (xg::kQuantum) - inst->outCursor;
                const uint32_t copyOut = std::min (chunk, outAvail);
                std::memcpy (out_l + done, inst->outBus.ch (0) + inst->outCursor, copyOut * sizeof (float));
                if (out_r)
                    std::memcpy (out_r + done, inst->outBus.ch (1) + inst->outCursor, copyOut * sizeof (float));
                if (copyOut < chunk)
                {
                    std::memset (out_l + done + copyOut, 0, (chunk - copyOut) * sizeof (float));
                    if (out_r)
                        std::memset (out_r + done + copyOut, 0, (chunk - copyOut) * sizeof (float));
                }
                inst->outCursor += copyOut;
            }
            else
            {
                std::memset (out_l + done, 0, chunk * sizeof (float));
                if (out_r)
                    std::memset (out_r + done, 0, chunk * sizeof (float));
            }

            inst->inFill += chunk;
            if (inst->inFill >= static_cast<uint32_t> (xg::kQuantum))
            {
                inst->renderOneQuantum (true);
                inst->inFill = 0;
            }
            done += chunk;
        }
    }
}

XG_API size_t xg_psylab_state_byte_size(void)
{
    return kPsyStateBytes;
}

XG_API int32_t xg_psylab_save_state(const xg_psylab_t* inst,
                                    void* out_buf,
                                    size_t buf_size,
                                    size_t* out_written)
{
    if (out_written) *out_written = 0;
    if (! inst || ! out_buf) return XG_ERR_INVALID_ARG;
    if (buf_size < kPsyStateBytes) return XG_ERR_BUFFER_TOO_SMALL;

    auto* dst = static_cast<uint8_t*> (out_buf);
    std::memset (dst, 0, kPsyStateBytes);
    dst[0] = 'X'; dst[1] = 'P'; dst[2] = 'S'; dst[3] = 'Y';
    writeU32LE (dst + 4, 1u);
    writeU32LE (dst + 8, inst->fxIn ? 1u : 0u);
    writeU32LE (dst + 12, inst->resCount);

    size_t off = 16;
    for (uint32_t i = 0; i < kPsyParamCount; ++i)
    {
        writeF64LE (dst + off, inst->params[i]);
        off += 8;
    }
    for (uint32_t i = 0; i < kPsyMaxResonators; ++i)
    {
        writeF64LE (dst + off, i < inst->resCount ? inst->resHz[i] : 0.0);
        off += 8;
    }
    writeU32LE (dst + off, fnv1a32 (dst, off));
    if (out_written) *out_written = kPsyStateBytes;
    return XG_OK;
}

XG_API int32_t xg_psylab_load_state(xg_psylab_t* inst,
                                    const void* data,
                                    size_t data_size)
{
    if (! inst || ! data) return XG_ERR_INVALID_ARG;
    if (data_size < kPsyStateBytes) return XG_ERR_PARSE;

    const auto* src = static_cast<const uint8_t*> (data);
    if (src[0] != 'X' || src[1] != 'P' || src[2] != 'S' || src[3] != 'Y')
        return XG_ERR_PARSE;
    const uint32_t ver = readU32LE (src + 4);
    if (ver != 1u) return XG_ERR_PARSE;

    const size_t checksumOff = kPsyStateBytes - 4;
    const uint32_t expectedCrc = readU32LE (src + checksumOff);
    if (fnv1a32 (src, checksumOff) != expectedCrc)
        return XG_ERR_PARSE;

    const uint32_t resCount = std::min (readU32LE (src + 12), kPsyMaxResonators);
    size_t off = 16;
    for (uint32_t i = 0; i < kPsyParamCount; ++i)
    {
        const double v = readF64LE (src + off);
        off += 8;
        if (std::isfinite (v))
            xg_psylab_set_param (inst, i, v);
    }

    double resBuf[kPsyMaxResonators] {};
    for (uint32_t i = 0; i < kPsyMaxResonators; ++i)
    {
        resBuf[i] = readF64LE (src + off);
        off += 8;
    }
    xg_psylab_set_resonators_hz (inst, resBuf, resCount);
    return XG_OK;
}

/* ------------------------------------------------------------------ Myzel-G Spatial Organ / Cosmos */

XG_API uint32_t xg_myzel_param_count(void)
{
    return kMyzelParamCount;
}

XG_API int32_t xg_myzel_param_info(uint32_t index, xg_myzel_param_info_t* out_info)
{
    if (! out_info) return XG_ERR_INVALID_ARG;
    if (index >= kMyzelParamCount) return XG_ERR_OUT_OF_RANGE;
    *out_info = kMyzelParams[index];
    return XG_OK;
}

XG_API uint32_t xg_myzel_organ_kind_count(void)
{
    return kMyzelOrganKindCount;
}

XG_API const char* xg_myzel_organ_kind_name(uint32_t kind_index)
{
    if (kind_index >= kMyzelOrganKindCount) return nullptr;
    return kMyzelOrganKinds[kind_index];
}

XG_API xg_myzel_t* xg_myzel_create(double sample_rate)
{
    if (! (sample_rate >= 8000.0 && sample_rate <= 384000.0))
        return nullptr;
    try
    {
        auto* inst = new xg_myzel_s (sample_rate);
        if (! inst->proc)
        {
            delete inst;
            return nullptr;
        }
        return inst;
    }
    catch (...)
    {
        return nullptr;
    }
}

XG_API void xg_myzel_destroy(xg_myzel_t* inst)
{
    if (! inst) return;
    try { delete inst; } catch (...) {}
}

XG_API void xg_myzel_reset(xg_myzel_t* inst)
{
    if (! inst) return;
    try { inst->rebuildProcessor(); } catch (...) {}
}

XG_API int32_t xg_myzel_set_param(xg_myzel_t* inst, uint32_t index, double value)
{
    if (! inst || ! inst->proc) return XG_ERR_INVALID_ARG;
    if (index >= kMyzelParamCount) return XG_ERR_OUT_OF_RANGE;
    if (! std::isfinite (value)) return XG_ERR_INVALID_ARG;
    const auto& info = kMyzelParams[index];
    const double clamped = std::clamp (value, info.min_val, info.max_val);
    inst->params[index] = clamped;
    inst->msgSingleParam[index].o[0].second.n = clamped;
    inst->proc->portMessageParsed (inst->msgSingleParam[index], inst->renderedFrames);
    return XG_OK;
}

XG_API double xg_myzel_get_param(const xg_myzel_t* inst, uint32_t index)
{
    if (! inst || index >= kMyzelParamCount) return 0.0;
    return inst->params[index];
}

XG_API int32_t xg_myzel_set_stage(xg_myzel_t* inst,
                                  uint32_t slot,
                                  int32_t kind_index,
                                  double strength,
                                  double x,
                                  double y)
{
    if (! inst || ! inst->proc) return XG_ERR_INVALID_ARG;
    if (slot >= kMyzelMaxStages) return XG_ERR_OUT_OF_RANGE;
    if (kind_index < -1 || kind_index >= static_cast<int32_t> (kMyzelOrganKindCount))
        return XG_ERR_OUT_OF_RANGE;
    inst->stages[slot].kind = kind_index;
    inst->stages[slot].strength = std::isfinite (strength) ? std::clamp (strength, 0.0, 1.0) : 0.0;
    inst->stages[slot].x = std::isfinite (x) ? std::clamp (x, 0.0, 1.0) : 0.5;
    inst->stages[slot].y = std::isfinite (y) ? std::clamp (y, 0.0, 1.0) : 0.5;
    try { inst->pushStages(); } catch (...) { return XG_ERR_INTERNAL; }
    return XG_OK;
}

XG_API void xg_myzel_note_on_hz(xg_myzel_t* inst, double hz, double velocity)
{
    if (! inst || ! inst->proc || ! std::isfinite (hz) || hz <= 0.0) return;
    const double f = std::clamp (hz, 35.0, 8000.0);
    const double v = std::isfinite (velocity) ? std::clamp (velocity, 0.05, 1.0) : 0.8;
    inst->params[0] = 1.0; // active
    inst->params[2] = f;   // frequency
    inst->params[17] = f;  // ballToneHz
    inst->params[18] = 1.0;// ballToneGate
    inst->params[4] = std::max (inst->params[4], 0.35 + 0.65 * v);
    inst->msgNoteOn.o[0].second.n = 1.0;
    inst->msgNoteOn.o[1].second.n = f;
    inst->msgNoteOn.o[2].second.n = f;
    inst->msgNoteOn.o[3].second.n = 1.0;
    inst->msgNoteOn.o[4].second.n = inst->params[4];
    inst->proc->portMessageParsed (inst->msgNoteOn, inst->renderedFrames);
}

XG_API void xg_myzel_note_bend_hz(xg_myzel_t* inst, double hz)
{
    if (! inst || ! inst->proc || ! std::isfinite (hz) || hz <= 0.0) return;
    const double f = std::clamp (hz, 35.0, 8000.0);
    inst->params[2] = f;
    inst->params[17] = f;
    inst->msgNoteBend.o[0].second.n = f;
    inst->msgNoteBend.o[1].second.n = f;
    inst->proc->portMessageParsed (inst->msgNoteBend, inst->renderedFrames);
}

XG_API void xg_myzel_note_off(xg_myzel_t* inst)
{
    if (! inst || ! inst->proc) return;
    inst->params[0] = 0.0;
    inst->params[18] = 0.0;
    inst->proc->portMessageParsed (inst->msgNoteOff, inst->renderedFrames);
}

XG_API void xg_myzel_process_stereo(xg_myzel_t* inst,
                                    float* out_l,
                                    float* out_r,
                                    uint32_t num_frames)
{
    if (! inst || ! inst->proc || ! out_l || num_frames == 0u) return;
    uint32_t done = 0u;
    while (done < num_frames)
    {
        if (inst->outCursor >= static_cast<uint32_t> (xg::kQuantum))
            inst->renderOneQuantum();
        const uint32_t avail = static_cast<uint32_t> (xg::kQuantum) - inst->outCursor;
        const uint32_t chunk = std::min (num_frames - done, avail);
        std::memcpy (out_l + done, inst->outBus.ch (0) + inst->outCursor, chunk * sizeof (float));
        if (out_r)
            std::memcpy (out_r + done, inst->outBus.ch (1) + inst->outCursor, chunk * sizeof (float));
        inst->outCursor += chunk;
        done += chunk;
    }
}

XG_API size_t xg_myzel_state_byte_size(void)
{
    return kMyzelStateBytes;
}

XG_API int32_t xg_myzel_save_state(const xg_myzel_t* inst,
                                   void* out_buf,
                                   size_t buf_size,
                                   size_t* out_written)
{
    if (out_written) *out_written = 0;
    if (! inst || ! out_buf) return XG_ERR_INVALID_ARG;
    if (buf_size < kMyzelStateBytes) return XG_ERR_BUFFER_TOO_SMALL;

    auto* dst = static_cast<uint8_t*> (out_buf);
    std::memset (dst, 0, kMyzelStateBytes);
    dst[0] = 'X'; dst[1] = 'M'; dst[2] = 'Y'; dst[3] = 'Z';
    writeU32LE (dst + 4, 1u);
    writeU32LE (dst + 8, kMyzelParamCount);
    writeU32LE (dst + 12, kMyzelMaxStages);

    size_t off = 16;
    for (uint32_t i = 0; i < kMyzelParamCount; ++i)
    {
        writeF64LE (dst + off, inst->params[i]);
        off += 8;
    }
    for (uint32_t s = 0; s < kMyzelMaxStages; ++s)
    {
        writeU32LE (dst + off, static_cast<uint32_t> (inst->stages[s].kind));
        writeU32LE (dst + off + 4, 0u);
        writeF64LE (dst + off + 8, inst->stages[s].strength);
        writeF64LE (dst + off + 16, inst->stages[s].x);
        writeF64LE (dst + off + 24, inst->stages[s].y);
        off += 32;
    }
    writeU32LE (dst + off, fnv1a32 (dst, off));
    if (out_written) *out_written = kMyzelStateBytes;
    return XG_OK;
}

XG_API int32_t xg_myzel_load_state(xg_myzel_t* inst,
                                   const void* data,
                                   size_t data_size)
{
    if (! inst || ! data) return XG_ERR_INVALID_ARG;
    if (data_size < kMyzelStateBytes) return XG_ERR_PARSE;
    const auto* src = static_cast<const uint8_t*> (data);
    if (src[0] != 'X' || src[1] != 'M' || src[2] != 'Y' || src[3] != 'Z') return XG_ERR_PARSE;
    if (readU32LE (src + 4) != 1u) return XG_ERR_PARSE;

    const size_t checksumOff = kMyzelStateBytes - 4;
    if (fnv1a32 (src, checksumOff) != readU32LE (src + checksumOff))
        return XG_ERR_PARSE;

    size_t off = 16;
    for (uint32_t i = 0; i < kMyzelParamCount; ++i)
    {
        const double v = readF64LE (src + off);
        off += 8;
        if (std::isfinite (v))
            xg_myzel_set_param (inst, i, v);
    }
    for (uint32_t s = 0; s < kMyzelMaxStages; ++s)
    {
        const int32_t kind = static_cast<int32_t> (readU32LE (src + off));
        const double strength = readF64LE (src + off + 8);
        const double x = readF64LE (src + off + 16);
        const double y = readF64LE (src + off + 24);
        off += 32;
        if (kind >= -1 && kind < static_cast<int32_t> (kMyzelOrganKindCount))
            xg_myzel_set_stage (inst, s, kind, strength, x, y);
    }
    return XG_OK;
}

/* ------------------------------------------------------------------ Offline DSP Kernels */

XG_API int32_t xg_dsp_stretch_hybrid(const float* const* in_channels,
                                     uint32_t num_channels,
                                     uint32_t num_frames,
                                     const xg_stretch_params_t* params,
                                     xg_pcm_buffer_t* out_buf)
{
    if (! out_buf) return XG_ERR_INVALID_ARG;
    std::memset (out_buf, 0, sizeof (*out_buf));
    if (! in_channels || num_channels == 0 || num_channels > 8 || num_frames == 0 || ! params)
    {
        out_buf->status = XG_ERR_INVALID_ARG;
        return XG_ERR_INVALID_ARG;
    }
    if (! (params->sample_rate >= 8000.0 && params->sample_rate <= 384000.0)
        || ! (params->time_ratio > 0.0)
        || ! (params->pitch_ratio > 0.0))
    {
        out_buf->status = XG_ERR_INVALID_ARG;
        return XG_ERR_INVALID_ARG;
    }
    try
    {
        std::vector<std::vector<float>> input (num_channels);
        for (uint32_t c = 0; c < num_channels; ++c)
        {
            if (! in_channels[c])
            {
                out_buf->status = XG_ERR_INVALID_ARG;
                return XG_ERR_INVALID_ARG;
            }
            input[c].assign (in_channels[c], in_channels[c] + num_frames);
        }
        xg::StretchOptions opts;
        opts.time = params->time_ratio;
        opts.pitch = params->pitch_ratio;
        opts.sensitivity = params->sensitivity > 0.0 ? params->sensitivity : 1.0;
        opts.stn = (params->flags & XG_STRETCH_STN) != 0;
        opts.formant = (params->flags & XG_STRETCH_FORMANT) != 0;
        opts.transients = (params->flags & XG_STRETCH_TRANSIENTS) != 0;

        auto res = xg::stretchHybrid (input, params->sample_rate, opts);
        if (res.cancelled)
        {
            out_buf->status = XG_ERR_CANCELLED;
            return XG_ERR_CANCELLED;
        }
        return packPcmChannels (res.channels, out_buf);
    }
    catch (...)
    {
        out_buf->status = XG_ERR_INTERNAL;
        return XG_ERR_INTERNAL;
    }
}

XG_API int32_t xg_dsp_morph_xmrp_v1(const void* xmrp_data,
                                    size_t xmrp_size,
                                    xg_pcm_buffer_t* out_buf)
{
    if (! out_buf) return XG_ERR_INVALID_ARG;
    std::memset (out_buf, 0, sizeof (*out_buf));
    if (! xmrp_data || xmrp_size == 0)
    {
        out_buf->status = XG_ERR_INVALID_ARG;
        return XG_ERR_INVALID_ARG;
    }
    try
    {
        xg::MorphRequest req;
        std::string err;
        if (! xg::parseMorphPayload (xmrp_data, xmrp_size, req, err))
        {
            out_buf->status = XG_ERR_PARSE;
            return XG_ERR_PARSE;
        }
        auto res = xg::renderMorph2D (req);
        if (res.cancelled)
        {
            out_buf->status = XG_ERR_CANCELLED;
            return XG_ERR_CANCELLED;
        }
        return packPcmChannels (res.channels, out_buf);
    }
    catch (...)
    {
        out_buf->status = XG_ERR_INTERNAL;
        return XG_ERR_INTERNAL;
    }
}

XG_API int32_t xg_dsp_spectrogram_xspc_v1(const void* xspc_data,
                                          size_t xspc_size,
                                          xg_u8_buffer_t* out_buf)
{
    if (! out_buf) return XG_ERR_INVALID_ARG;
    std::memset (out_buf, 0, sizeof (*out_buf));
    if (! xspc_data || xspc_size == 0)
    {
        out_buf->status = XG_ERR_INVALID_ARG;
        return XG_ERR_INVALID_ARG;
    }
    try
    {
        xg::SpectrogramRequest req;
        std::string err;
        if (! xg::parseSpectrogramPayload (xspc_data, xspc_size, req, err))
        {
            out_buf->status = XG_ERR_PARSE;
            return XG_ERR_PARSE;
        }
        auto res = xg::computeSpectrogramNative (req);
        if (res.cancelled)
        {
            out_buf->status = XG_ERR_CANCELLED;
            return XG_ERR_CANCELLED;
        }
        if (! res.ok)
        {
            out_buf->status = XG_ERR_INTERNAL;
            return XG_ERR_INTERNAL;
        }
        if (! res.levels.empty())
        {
            auto* mem = new (std::nothrow) uint8_t[res.levels.size()];
            if (! mem)
            {
                out_buf->status = XG_ERR_INTERNAL;
                return XG_ERR_INTERNAL;
            }
            std::memcpy (mem, res.levels.data(), res.levels.size());
            out_buf->data = mem;
            out_buf->size = res.levels.size();
        }
        out_buf->width = req.width;
        out_buf->height = req.height;
        out_buf->status = XG_OK;
        return XG_OK;
    }
    catch (...)
    {
        out_buf->status = XG_ERR_INTERNAL;
        return XG_ERR_INTERNAL;
    }
}

XG_API void xg_pcm_buffer_free(xg_pcm_buffer_t* buf)
{
    if (! buf) return;
    delete[] buf->channels;
    delete[] buf->storage;
    std::memset (buf, 0, sizeof (*buf));
}

XG_API void xg_u8_buffer_free(xg_u8_buffer_t* buf)
{
    if (! buf) return;
    delete[] buf->data;
    std::memset (buf, 0, sizeof (*buf));
}

} // extern "C"
