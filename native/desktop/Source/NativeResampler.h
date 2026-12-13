#pragma once

#include <juce_audio_basics/juce_audio_basics.h>
#include <algorithm>
#include <cmath>
#include <cstring>

// One per native context. Device blocks may be larger than the fixed input
// buffer after conversion (e.g. 4096 frames at 48 kHz from a 192 kHz context).
// Keep the graph's partial quantum in Engine::render on both paths.
class NativeResampler
{
public:
    template <typename Engine>
    void render (Engine& engine, double ratio, float* const* output, int frames)
    {
        if (frames <= 0) return;
        if (! std::isfinite (ratio) || ratio <= 0.0 || ratio >= capacity - 2)
        {
            for (int ch = 0; ch < 2; ++ch) std::fill_n (output[ch], frames, 0.0f);
            return;
        }
        if (std::abs (ratio - 1.0) < 1e-9)
        {
            // Device switched to the context rate. Drain prefetched samples
            // before bypassing the interpolators, including for short blocks.
            const int copied = std::min (frames, available);
            if (copied > 0)
            {
                for (int ch = 0; ch < 2; ++ch)
                    std::copy_n (input[ch], copied, output[ch]);
                consume (copied);
            }
            if (previousRatio != 1.0)
                for (auto& channel : interp) channel.reset();
            previousRatio = 1.0;
            float* dst[2] = { output[0] + copied, output[1] + copied };
            if (frames > copied) engine.render (dst, 2, frames - copied);
            return;
        }

        // The first sample still advances by the previous block's ratio.
        // Leave headroom for that step as well as fractional phase.
        for (int done = 0; done < frames;)
        {
            const int margin = 2 + (int) std::ceil (std::max (0.0, previousRatio - ratio));
            const int count = (int) std::min ((double) (frames - done), (capacity - margin) / ratio);
            if (count <= 0)  // invalid device configuration
            {
                for (int ch = 0; ch < 2; ++ch)
                    std::fill_n (output[ch] + done, frames - done, 0.0f);
                return;
            }
            const int need = std::min (capacity, (int) std::ceil (count * ratio) + margin);
            if (available < need)
            {
                float* dst[2] = { input[0] + available, input[1] + available };
                engine.render (dst, 2, need - available);
                available = need;
            }
            const int used = interp[0].process (ratio, input[0], output[0] + done, count, available, 0);
            const int right = interp[1].process (ratio, input[1], output[1] + done, count, available, 0);
            if (used < 0 || used > available || right != used)
            {
                for (int ch = 0; ch < 2; ++ch)
                    std::fill_n (output[ch] + done, frames - done, 0.0f);
                for (auto& channel : interp) channel.reset();
                available = 0;
                previousRatio = 1.0;
                return;
            }
            consume (used);
            previousRatio = ratio;
            done += count;
        }
    }

private:
    void consume (int n)
    {
        available -= n;
        for (auto& channel : input)
            std::memmove (channel, channel + n, sizeof (float) * (size_t) available);
    }

    static constexpr int capacity = 8192;
    float input[2][capacity] {};
    int available = 0;
    double previousRatio = 1.0;
    juce::WindowedSincInterpolator interp[2];
};
