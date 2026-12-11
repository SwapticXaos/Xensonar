#pragma once
// MORPH-CPP-01 · Native C++20 multi-core 2D Spectral Phase-Warp / Chaos-Stern Morph engine.
// Mirrors src/post-oct/015d-xen-wave-spaint-core-w01.js (N=2048 Mid + parallel N=8192 Bass +
// parallel N=512 High Transients, Laroche-Dolson peak locking, MORPH-ROOT-01 local root-finding,
// MORPH-SHIFT-01 lobe re-anchoring, MORPH-TIME-01 exact fractional virtual frames, MORPH-LOCK-01
// attack lock, MORPH-ONSET-01 attack reset, source-frame MORPH-FORMANT-01, MORPH-STN-01 noise
// decorrelation, MORPH-CROSS-01 4-layer Pass/Fuse crossing Space-Lift, MORPH-PIN-01, stereo IPD).

#include <array>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace xg
{

enum class MorphFieldId : uint32_t
{
    Gain = 0,
    Dy   = 1,
    Dx   = 2,
    Lx   = 3,
    Ly   = 4,
    Lg   = 5,
    Lx1  = 6,
    Ly1  = 7,
    Lg1  = 8,
    Lx2  = 9,
    Ly2  = 10,
    Lg2  = 11,
    Lx3  = 12,
    Ly3  = 13,
    Lg3  = 14,
    Lv   = 15,
    Pin  = 16,
    Count = 17
};

constexpr size_t kMorphFieldCount = static_cast<size_t> (MorphFieldId::Count);
constexpr int    kMorphRows       = 512;

struct MorphOptions
{
    bool ipdLock     = true;
    bool stn         = true;
    bool formantLock = false;
    bool crossFuse   = false;
    bool bass        = true;
    bool highBand    = true;
    bool onsetReset  = true;
    bool attackLock  = true;
    bool exactTime   = true;
};

struct MorphRequest
{
    double sampleRate   = 48000.0;
    int    channels     = 1;        // 1 or 2
    int    excerptStart = 0;        // absolute sample index of excerpt[c][0]
    int    a            = 0;        // session start (absolute sample)
    int    b            = 0;        // session end (absolute sample, exclusive)
    int    frames       = 0;        // expected 2048-grid frame count M
    MorphOptions opts;
    std::vector<std::vector<float>> excerpt;                                 // [c][excerptLen]
    std::array<std::vector<std::vector<float>>, kMorphFieldCount> fields;    // [fieldId][c][M * 512] (empty if absent)
};

struct MorphResult
{
    std::vector<std::vector<float>> channels;   // [c][b - a]
    float    peak      = 0.0f;
    uint32_t nonFinite = 0;
    bool     cancelled = false;
};

/// Parses the compact little-endian XMRP v1 binary payload sent to POST /__xen_dsp_morph.
bool parseMorphPayload (const void* data, size_t size, MorphRequest& out, std::string& errorOut);

/// Executes the multi-core 3-band 2D Spectral Phase-Warp render.
MorphResult renderMorph2D (const MorphRequest& req, const std::function<bool()>& shouldCancel = {});

} // namespace xg
