/* CORE-ABI-01 / WASM-01: WebAssembly linear-memory bridge over xg_c_api.h.
 * Exposes flat allocation helpers plus the exact same C++20 PsyLab / Stretch / Morph / Spectrogram
 * core to WebAssembly hosts (Browser main thread, Web Workers, AudioWorklet). */

#include "xg_c_api.h"
#include <cstdlib>
#include <cstring>

extern "C" {

XG_API void* xg_wasm_alloc(size_t bytes)
{
    return bytes > 0 ? std::malloc (bytes) : nullptr;
}

XG_API void xg_wasm_free(void* ptr)
{
    std::free (ptr);
}

/* Flat planar stereo stretch helper friendly to JS/WASM linear memory without double-indirection structs.
 * Writes output pointer/channels/frames into out_meta[3] = { ptr_as_u32, num_channels, num_frames }.
 * Caller frees the returned float* via xg_wasm_free(). */
XG_API int32_t xg_wasm_stretch_flat(const float* planar_in,
                                    uint32_t num_channels,
                                    uint32_t num_frames,
                                    double sample_rate,
                                    double time_ratio,
                                    double pitch_ratio,
                                    double sensitivity,
                                    uint32_t flags,
                                    float** out_planar,
                                    uint32_t* out_frames)
{
    if (! planar_in || ! out_planar || ! out_frames || num_channels == 0 || num_channels > 8 || num_frames == 0)
        return XG_ERR_INVALID_ARG;
    *out_planar = nullptr;
    *out_frames = 0u;

    const float* chPtrs[8] {};
    for (uint32_t c = 0; c < num_channels; ++c)
        chPtrs[c] = planar_in + static_cast<size_t> (c) * num_frames;

    xg_stretch_params_t p {};
    p.sample_rate = sample_rate;
    p.time_ratio = time_ratio;
    p.pitch_ratio = pitch_ratio;
    p.sensitivity = sensitivity;
    p.flags = flags;

    xg_pcm_buffer_t res {};
    const int32_t rc = xg_dsp_stretch_hybrid (chPtrs, num_channels, num_frames, &p, &res);
    if (rc != XG_OK)
    {
        xg_pcm_buffer_free (&res);
        return rc;
    }

    const size_t totalFloats = static_cast<size_t> (res.num_channels) * static_cast<size_t> (res.num_frames);
    float* flat = totalFloats > 0 ? static_cast<float*> (std::malloc (totalFloats * sizeof (float))) : nullptr;
    if (totalFloats > 0 && ! flat)
    {
        xg_pcm_buffer_free (&res);
        return XG_ERR_INTERNAL;
    }
    if (totalFloats > 0)
        std::memcpy (flat, res.storage, totalFloats * sizeof (float));

    *out_planar = flat;
    *out_frames = res.num_frames;
    xg_pcm_buffer_free (&res);
    return XG_OK;
}

} // extern "C"
