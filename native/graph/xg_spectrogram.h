#pragma once
// Native C++20 multi-core spectrogram engine for the XenSonar Desktop Wave Editor.
// Computes Hann-windowed dual-real stereo FFTs across hardware CPU threads with bit-faithful
// log-frequency row mapping and 0.5 dB level quantization matching src/post-oct/015d-xen-wave-spectral-w01.js.
#include <cstddef>
#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace xg
{
struct SpectrogramRequest
{
    uint32_t flags = 0;          // bit 0: 1 = packed per-column windows (pcmLen == width * fftSize), 0 = contiguous slice
    int channels = 1;            // 1 or 2
    int fftSize = 4096;          // power of 2 in [1024, 8192]
    double sampleRate = 48000.0;
    int32_t pcmOffset = 0;       // song frame index of sample 0 (when flags & 1 == 0)
    int32_t pcmLen = 0;          // frames per channel in payload
    int32_t start = 0;           // song frame at x = 0
    int32_t span = 1;            // song frames across width
    uint32_t width = 1;
    uint32_t height = 1;
    uint32_t laneH = 1;
    float vlo = 0.0f;
    float vhi = 1.0f;
    std::vector<std::vector<float>> pcm;
};

struct SpectrogramResult
{
    std::vector<uint8_t> levels; // width * height bytes (0.5 dB quantized, row-major)
    bool cancelled = false;
    bool ok = false;
    std::string error;
};

// Parse binary XSPC v1 payload (64-byte LE header + planar Float32 PCM).
bool parseSpectrogramPayload (const void* data, size_t size, SpectrogramRequest& out, std::string& error);

// Compute spectrogram across available CPU cores.
SpectrogramResult computeSpectrogramNative (
    const SpectrogramRequest& req,
    const std::function<bool()>& isCancelled = {});
} // namespace xg
