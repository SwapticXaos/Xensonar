#pragma once
// XS-STRETCH-02 · Native C++20 multi-core hybrid time-stretch / pitch-shift engine.
// Mirrors src/post-oct/015c-xen-stretch-w01.js (4-band linear-phase multi-resolution,
// Laroche-Dolson identity phase locking, STN tonal/noise separation, sample-accurate
// transient segmentation, Kaiser-sinc resampler, optional formant lock) with parallel
// multi-core band execution.

#include <cstdint>
#include <vector>

namespace xg
{

struct StretchOptions
{
    double time       = 1.0;
    double pitch      = 1.0;
    bool   stn        = true;
    bool   formant    = false;
    bool   transients = true;
    double sensitivity = 1.0;
    std::vector<int> anchors;
};

struct StretchResult
{
    std::vector<std::vector<float>> channels;
    std::vector<int> onsets;
};

StretchResult stretchHybrid (const std::vector<std::vector<float>>& inputChannels,
                             double sampleRate,
                             const StretchOptions& opts = {});

} // namespace xg
