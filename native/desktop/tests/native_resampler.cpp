// Configure the desktop with -DBUILD_TESTING=ON, then run CTest.
#include "../Source/NativeResampler.h"
#include <iostream>
#include <limits>
#include <stdexcept>

namespace
{
    struct Signal
    {
        int position = 0;
        void render (float* const* out, int channels, int count)
        {
            for (int ch = 0; ch < channels; ++ch)
                for (int i = 0; i < count; ++i)
                    out[ch][i] = (float) (((position + i) * (ch + 1)) % 997) / 997.0f;
            position += count;
        }
    };
}

int main()
{
    Signal source, reference;
    NativeResampler resampler;
    juce::WindowedSincInterpolator interp[2];

    for (double ratio : { 1.0, 4.0, 16.0, 44100.0 / 48000.0, 48000.0 / 44100.0, 0.125, 1.0, 2.0 })
    {
        for (int n : { 1, 23, 128, 4096, 8193, 257 })
        {
            juce::AudioBuffer<float> actual (2, n), expected (2, n);
            resampler.render (source, ratio, actual.getArrayOfWritePointers(), n);
            if (ratio == 1.0)
            {
                for (auto& channel : interp) channel.reset();
                reference.render (expected.getArrayOfWritePointers(), 2, n);
            }
            else
            {
                // A single call with an oversized linear input is the oracle.
                const int start = reference.position;
                const int size = (int) std::ceil (n * ratio) + 32;
                juce::AudioBuffer<float> input (2, size);
                reference.render (input.getArrayOfWritePointers(), 2, size);
                for (int ch = 0; ch < 2; ++ch)
                    reference.position = start + interp[ch].process (ratio, input.getReadPointer (ch),
                                                                      expected.getWritePointer (ch), n);
            }
            for (int ch = 0; ch < 2; ++ch)
                for (int i = 0; i < n; ++i)
                    if (actual.getSample (ch, i) != expected.getSample (ch, i))
                        throw std::runtime_error ("resampler discontinuity");
        }
    }
    for (double invalid : { 0.0, -1.0, std::numeric_limits<double>::infinity(),
                             std::numeric_limits<double>::quiet_NaN(), 1.e20 })
    {
        juce::AudioBuffer<float> out (2, 128);
        const int position = source.position;
        resampler.render (source, invalid, out.getArrayOfWritePointers(), 128);
        if (source.position != position || out.getMagnitude (0, 128) != 0.0f)
            throw std::runtime_error ("invalid ratio advanced the source or produced audio");
    }
    std::cout << "Native resampler matches unchunked JUCE, 48 stereo blocks\n";
}
