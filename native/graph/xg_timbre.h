#pragma once
// TIMBRE-CPP-01 · Native C++20 multi-core Hi-Res Donor Body V3 Timbre Analyzer.
// Upgrades Spectral Forge "Extract Timbre" (analyzeDonorBodyV3 + donorSpectralEvidence) on Desktop:
//   - Parallelizes frame analysis across hardware CPU cores via std::async.
//   - Desktop Hi-Res specs: up to 480 frames (6 ms hop), 256 harmonic partials,
//     192 pitch-decoupled formant bands up to 16 kHz, 192 log-spaced residual spectrum bands,
//     16 noise bands, 32-bin pitch-synchronous residual pulse, 8x zero-padded FFT up to 131072
//     for spectral peak extraction (up to 96 peaks up to 20 kHz) + 256-harmonic comb f0 refinement.

#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace xg
{

struct TimbreRequest
{
    double sampleRate = 48000.0;
    int    channels   = 1;     // 1 or 2
    int    start      = 0;     // offset within excerpt[c]
    int    length     = 0;     // samples to analyze
    bool   hiRes      = true;  // true = Desktop Hi-Res, false = Standard
    std::vector<std::vector<float>> excerpt; // [c][excerptLen]
};

struct TimbreResult
{
    std::string json;       // Compact JSON matching analyzeDonorBodyV3 schema
    std::string error;
    int         frameCount  = 0;
    double      referenceHz = 0.0;
    bool        ok          = false;
    bool        cancelled   = false;
};

/// Parses little-endian XTMB v1 binary payload for POST /__xen_dsp_timbre.
bool parseTimbrePayload (const void* data, size_t size, TimbreRequest& out, std::string& errorOut);

/// Executes multi-core C++20 Donor Body V3 timbre analysis and serializes compact JSON.
TimbreResult analyzeDonorBodyNative (const TimbreRequest& req, const std::function<bool()>& shouldCancel = {});

} // namespace xg
