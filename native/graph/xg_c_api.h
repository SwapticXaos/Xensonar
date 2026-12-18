#ifndef XG_C_API_H
#define XG_C_API_H

/* CORE-ABI-01: Stable, JUCE-free, exception-free C ABI for the XenSonar C++20 audio core (libxg).
 * Single-engine boundary shared by Desktop, WebAssembly (wasm32), CLAP/VST3/AU plugins, and CLI tools. */

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#if defined(__EMSCRIPTEN__)
  #include <emscripten/emscripten.h>
  #define XG_API EMSCRIPTEN_KEEPALIVE
#elif defined(_WIN32) || defined(__CYGWIN__)
  #if defined(XG_BUILD_SHARED)
    #define XG_API __declspec(dllexport)
  #elif defined(XG_USE_SHARED)
    #define XG_API __declspec(dllimport)
  #else
    #define XG_API
  #endif
#elif defined(__GNUC__) || defined(__clang__)
  #define XG_API __attribute__((visibility("default")))
#else
  #define XG_API
#endif

#define XG_C_API_VERSION 1u

enum xg_status_t {
    XG_OK                  =  0,
    XG_ERR_INVALID_ARG     = -1,
    XG_ERR_OUT_OF_RANGE    = -2,
    XG_ERR_BUFFER_TOO_SMALL = -3,
    XG_ERR_PARSE           = -4,
    XG_ERR_CANCELLED       = -5,
    XG_ERR_INTERNAL        = -6
};

enum xg_capability_bits_t {
    XG_CAP_LIVE_GRAPH      = 1u << 0,
    XG_CAP_NATIVE_WORKLETS = 1u << 1,
    XG_CAP_PSYLAB          = 1u << 2,
    XG_CAP_STRETCH         = 1u << 3,
    XG_CAP_MORPH           = 1u << 4,
    XG_CAP_SPECTROGRAM     = 1u << 5,
    XG_CAP_SIMD_FFT        = 1u << 6,
    XG_CAP_MYZEL           = 1u << 7
};

enum xg_param_curve_t {
    XG_CURVE_LINEAR = 0,
    XG_CURVE_EXP    = 1,
    XG_CURVE_CUBE   = 2
};

enum xg_stretch_flags_t {
    XG_STRETCH_STN        = 1u << 0,
    XG_STRETCH_FORMANT    = 1u << 1,
    XG_STRETCH_TRANSIENTS = 1u << 2
};

typedef struct xg_engine_s xg_engine_t;
typedef struct xg_psylab_s xg_psylab_t;
typedef struct xg_myzel_s  xg_myzel_t;

typedef struct xg_psylab_param_info_t {
    uint32_t    index;
    const char* key;
    const char* name;
    const char* group;
    const char* unit;
    double      min_val;
    double      max_val;
    double      default_val;
    uint32_t    curve; /* xg_param_curve_t */
} xg_psylab_param_info_t;

typedef xg_psylab_param_info_t xg_myzel_param_info_t;

typedef struct xg_stretch_params_t {
    double   sample_rate;
    double   time_ratio;
    double   pitch_ratio;
    double   sensitivity;
    uint32_t flags; /* xg_stretch_flags_t bitmask */
} xg_stretch_params_t;

typedef struct xg_pcm_buffer_t {
    float**  channels;     /* array of num_channels pointers, each num_frames floats */
    float*   storage;      /* contiguous backing storage owned by this buffer */
    uint32_t num_channels;
    uint32_t num_frames;
    int32_t  status;       /* xg_status_t */
} xg_pcm_buffer_t;

typedef struct xg_u8_buffer_t {
    uint8_t* data;
    size_t   size;
    uint32_t width;
    uint32_t height;
    int32_t  status;       /* xg_status_t */
} xg_u8_buffer_t;

/* ------------------------------------------------------------------ Discovery */

XG_API uint32_t    xg_api_version(void);
XG_API uint32_t    xg_engine_capabilities(void);
XG_API uint32_t    xg_native_worklet_count(void);
XG_API const char* xg_native_worklet_name(uint32_t index);

/* ------------------------------------------------------------------ Live Graph Engine */

XG_API xg_engine_t* xg_engine_create(double sample_rate, int32_t channels);
XG_API void         xg_engine_destroy(xg_engine_t* eng);
XG_API int32_t      xg_engine_submit_json(xg_engine_t* eng, const char* json_utf8, size_t len);
XG_API void         xg_engine_collect(xg_engine_t* eng);
XG_API void         xg_engine_render_planar(xg_engine_t* eng,
                                            float* const* out_channels,
                                            int32_t num_channels,
                                            int32_t num_frames);
XG_API double       xg_engine_sample_rate(const xg_engine_t* eng);
XG_API uint64_t     xg_engine_frames_rendered(const xg_engine_t* eng);

/* ------------------------------------------------------------------ PsyLab Direct Instrument / FX */

XG_API uint32_t     xg_psylab_param_count(void);
XG_API int32_t      xg_psylab_param_info(uint32_t index, xg_psylab_param_info_t* out_info);

XG_API xg_psylab_t* xg_psylab_create(double sample_rate, int32_t enable_fx_in);
XG_API void         xg_psylab_destroy(xg_psylab_t* inst);
XG_API void         xg_psylab_reset(xg_psylab_t* inst);

/* RT-safe (zero heap allocation after create): */
XG_API int32_t      xg_psylab_set_param(xg_psylab_t* inst, uint32_t index, double value);
XG_API double       xg_psylab_get_param(const xg_psylab_t* inst, uint32_t index);
XG_API void         xg_psylab_note_on_hz(xg_psylab_t* inst, int32_t note_id, double hz, double velocity);
XG_API void         xg_psylab_note_off(xg_psylab_t* inst, int32_t note_id, int32_t fast_release);
XG_API void         xg_psylab_note_bend_hz(xg_psylab_t* inst, int32_t note_id, double hz);
XG_API void         xg_psylab_all_notes_off(xg_psylab_t* inst);
XG_API int32_t      xg_psylab_set_resonators_hz(xg_psylab_t* inst, const double* freqs_hz, uint32_t count);
XG_API void         xg_psylab_process_stereo(xg_psylab_t* inst,
                                             const float* in_l,
                                             const float* in_r,
                                             float* out_l,
                                             float* out_r,
                                             uint32_t num_frames);

/* Portable binary preset / DAW project state serialization: */
XG_API size_t       xg_psylab_state_byte_size(void);
XG_API int32_t      xg_psylab_save_state(const xg_psylab_t* inst,
                                         void* out_buf,
                                         size_t buf_size,
                                         size_t* out_written);
XG_API int32_t      xg_psylab_load_state(xg_psylab_t* inst,
                                         const void* data,
                                         size_t data_size);

/* ------------------------------------------------------------------ Myzel-G Spatial Organ / Cosmos */

XG_API uint32_t     xg_myzel_param_count(void);
XG_API int32_t      xg_myzel_param_info(uint32_t index, xg_myzel_param_info_t* out_info);
XG_API uint32_t     xg_myzel_organ_kind_count(void);
XG_API const char*  xg_myzel_organ_kind_name(uint32_t kind_index);

XG_API xg_myzel_t*  xg_myzel_create(double sample_rate);
XG_API void         xg_myzel_destroy(xg_myzel_t* inst);
XG_API void         xg_myzel_reset(xg_myzel_t* inst);

/* RT-safe (zero heap allocation after create): */
XG_API int32_t      xg_myzel_set_param(xg_myzel_t* inst, uint32_t index, double value);
XG_API double       xg_myzel_get_param(const xg_myzel_t* inst, uint32_t index);
XG_API int32_t      xg_myzel_set_stage(xg_myzel_t* inst,
                                       uint32_t slot,
                                       int32_t kind_index,
                                       double strength,
                                       double x,
                                       double y);
XG_API void         xg_myzel_note_on_hz(xg_myzel_t* inst, double hz, double velocity);
XG_API void         xg_myzel_note_bend_hz(xg_myzel_t* inst, double hz);
XG_API void         xg_myzel_note_off(xg_myzel_t* inst);
XG_API void         xg_myzel_process_stereo(xg_myzel_t* inst,
                                            float* out_l,
                                            float* out_r,
                                            uint32_t num_frames);

XG_API size_t       xg_myzel_state_byte_size(void);
XG_API int32_t      xg_myzel_save_state(const xg_myzel_t* inst,
                                        void* out_buf,
                                        size_t buf_size,
                                        size_t* out_written);
XG_API int32_t      xg_myzel_load_state(xg_myzel_t* inst,
                                        const void* data,
                                        size_t data_size);

/* ------------------------------------------------------------------ Offline DSP Kernels */

XG_API int32_t      xg_dsp_stretch_hybrid(const float* const* in_channels,
                                          uint32_t num_channels,
                                          uint32_t num_frames,
                                          const xg_stretch_params_t* params,
                                          xg_pcm_buffer_t* out_buf);

XG_API int32_t      xg_dsp_morph_xmrp_v1(const void* xmrp_data,
                                         size_t xmrp_size,
                                         xg_pcm_buffer_t* out_buf);

XG_API int32_t      xg_dsp_spectrogram_xspc_v1(const void* xspc_data,
                                               size_t xspc_size,
                                               xg_u8_buffer_t* out_buf);

XG_API void         xg_pcm_buffer_free(xg_pcm_buffer_t* buf);
XG_API void         xg_u8_buffer_free(xg_u8_buffer_t* buf);

#ifdef __cplusplus
}
#endif

#endif /* XG_C_API_H */
