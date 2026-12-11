#pragma once
// EXTRACT-CPP-01 · Native C++20 multi-core 3-Band Spectral Region Isolation engine.
// Upgrades Wave Editor "Extract Timbre" (Box, Freehand Lasso, Purple Mask) on Desktop:
//   - Band 0 (Bass < 400 Hz):  N = 8192, HOP = 1024 (5.86 Hz bins @ 48 kHz, surgical bass isolation)
//   - Band 1 (Mid 400-4.5kHz): N = 4096, HOP = 512  (11.7 Hz bins, 8x overlap)
//   - Band 2 (High > 4.5 kHz): N = 512,  HOP = 128  (10.6 ms window, crisp transient isolation)
//   - 1024-row supersampled mask with bilinear log-frequency + time interpolation & 2-pass feathering.
//   - Exact complementary crossover (wLow + wMid + wHigh === 1) => < -100 dB transparent when full-band.

#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <utility>
#include <vector>

namespace xg
{

struct ExtractOptions
{
    bool  mono      = true;
    bool  normalize = true;
    bool  isLasso   = false;
    bool  threeBand = true;
    bool  edgeFade  = true;
    float soft      = 0.25f; // 0..1 feathering
};

struct ExtractRequest
{
    double sampleRate   = 48000.0;
    int    channels     = 1;     // 1 or 2
    int    excerptStart = 0;     // absolute sample index of excerpt[c][0]
    int    a            = 0;     // absolute start sample of output
    int    b            = 0;     // absolute end sample of output (exclusive)
    float  u0           = 0.0f;  // rect min u (0 = 30 Hz, 1 = maxHz)
    float  u1           = 1.0f;  // rect max u
    ExtractOptions opts;
    std::vector<std::vector<float>>          excerpt; // [c][excerptLen]
    std::vector<std::pair<float, float>>     points;  // lasso vertices: (absSampleFrame, u)
};

struct ExtractResult
{
    std::vector<std::vector<float>> channels; // [outCh][b - a]
    float    peak      = 0.0f;
    float    gain      = 1.0f;
    bool     empty     = false;
    bool     cancelled = false;
};

/// Parses little-endian XEXT v1 binary payload for POST /__xen_dsp_extract.
bool parseExtractPayload (const void* data, size_t size, ExtractRequest& out, std::string& errorOut);

/// Executes multi-core 3-band spectral region isolation.
ExtractResult extractRegion3Band (const ExtractRequest& req, const std::function<bool()>& shouldCancel = {});

} // namespace xg
