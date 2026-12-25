/*
 * XNC — Xensonar Native Core · Sovereign Output Owner
 * ---------------------------------------------------------------------------
 * Three failure domains, one hard-realtime mixer that waits for nobody:
 *
 *   FOUNDATION  rendered INLINE in the device callback (beat, material loop, RFL loop,
 *               drone, optional streamed stem). Pure function of the frame counter:
 *               bounded cost, no locks, no dependency on any other thread.
 *   PLAYER      own thread, resident voice engine, publishes fixed-size blocks into a
 *               slot ring (seqlock). Block ready -> mixed. Not ready -> SILENCE.
 *   SECONDARY   same mechanism, own thread, own ring: fails independently of PLAYER.
 *
 *   "Logical priority is not temporal isolation" — here a late lane cannot make the
 *   callback late, because the callback never calls into a lane. It only reads
 *   memory that a lane may or may not have finished writing.
 *
 * Rules enforced by construction:
 *   - xnc_render() has no syscalls except clock_gettime(CLOCK_MONOTONIC) (vDSO), no locks, no
 *     allocation, no waiting, no logging. tests/check_owner_path.py verifies this on the compiled object:
 *     built with -DXNC_NO_INLINE_LANES (the production daemons), no path from xnc_render reaches a lane.
 *   - A lane that fell behind SKIPS ahead (drops its own time). There is no catch-up.
 *   - Commands are bounded SPSC rings; stale commands are dropped, never replayed.
 */
#ifndef XNC_H
#define XNC_H

#include <stdatomic.h>
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ---- ABI shared with src/implant/xrgAbi.ts (same 8-word record, same preset table) */
#define XNC_REC_WORDS 8
enum { XNC_OP_PLAYER = 1, XNC_OP_SECONDARY = 2, XNC_OP_RELEASE = 3, XNC_OP_PANIC = 4, XNC_OP_DIAG = 5, XNC_OP_RFL_CONTROL = 6 };
#define XNC_MAX_TONES 8
#define XNC_TONE_STRIDE 12
#define XNC_MAX_PRESETS 64

/* ---- fixed limits (all storage allocated once in xnc_create) */
#define XNC_MAX_BLOCK 512          /* lane block size upper bound (frames) */
#define XNC_SLOTS 64               /* block slots per lane ring (xnc_slotring.h); covers callbacks up to SLOTS*B/2 frames */
#define XNC_CTL_CAP 32             /* per-lane RESERVED control ring (RELEASE). Attacks can never consume it. */
#define XNC_PENDING_REL 16         /* key-up-before-attack race table per lane (bounded, 64 ms expiry) */
#define XNC_CMD_CAP 128            /* command ring per lane, power of two */
#define XNC_PLAYER_SOUNDING 64
#define XNC_PLAYER_POOL 88         /* 64 audible + 24 steal fades */
#define XNC_SECONDARY_SOUNDING 24
#define XNC_SECONDARY_POOL 32
#define XNC_MAX_ACTIONS_PER_BLOCK 8
#define XNC_MAX_TONES_PER_BLOCK 48
#define XNC_MAX_AGE_MS 40
#define XNC_SHED_AGE_MS 8
#define XNC_STEM_RING 16384        /* frames, power of two */
/* Token bit 30 marks a SECONDARY voice so XNC_OP_RELEASE is routed to the lane that owns it.
 * Clients must issue player tokens < 2^30 and OR this bit into secondary tokens. */
#define XNC_TOKEN_SECONDARY 0x40000000u

typedef struct {
  uint32_t meta;  /* op:8 | reserved:8 | preset:16 */
  uint32_t token;
  uint32_t epoch;
  uint64_t born_ns; /* CLOCK_MONOTONIC of the physical input (arrival - reported age) */
  float freq, peak, pan;
  uint32_t flags; /* gesture:8 | maxTones:8 | hold:1<<16 */
} xnc_cmd;

typedef struct {
  int sample_rate;
  int block;        /* lane block frames, 32..XNC_MAX_BLOCK */
  int lead_blocks;  /* 2..XNC_SLOTS-2: blocks of slack the lane has to finish. Action->audible <= lead*block */
  int max_age_ms;   /* 0 = XNC_MAX_AGE_MS */
  bool foundation_enabled;
  /* Control experiment ONLY: render the lanes synchronously inside xnc_render() (what a single-callback
   * governor like XRG does). Same voice code, same limits, no isolation. Never for production. */
  bool inline_lanes;
  /* >0: Foundation renders a continuous test tone (0.2 * sin) instead of the musical loops. Same inline,
   * frame-counter-pure code path; makes glitches detectable sample-exactly by an outside observer. */
  float foundation_tone_hz;
  /* CLOCK_THREAD_CPUTIME_ID is a real syscall on Linux (not vDSO). Off by default; test harnesses only. */
  bool measure_cpu;
  /* Optional RESIDENT foundation asset (interleaved stereo float, sample_rate, loaded cold before
   * xnc_create; caller keeps it alive). When set, the foundation plays this loop instead of the
   * synthetic beat/material/RFL: still inline in the device callback, still a pure function of the
   * frame counter, no browser/stream dependency. Tone mode (foundation_tone_hz) takes precedence. */
  const float *foundation_asset;
  uint32_t foundation_asset_frames;
  float foundation_asset_gain;       /* 0 = 1.0 */

  /* Optional resident Root-Follow material. The asset is loaded cold and rendered by a dedicated
   * granular OLA worker. The device callback only reads its bounded publication ring. */
  const float *rfl_asset;
  uint32_t rfl_asset_frames;
  uint32_t rfl_loop_start_frame;
  uint32_t rfl_loop_end_frame;       /* exclusive; 0 = rfl_asset_frames */
  float rfl_transport_rate;          /* source timeline frames per output frame; 0 = 1.0 */
  float rfl_default_gain;
} xnc_config;

/* Cold-path helper (never call from the audio callback): loads a 16/24-bit PCM or 32-bit float WAV,
 * mono or stereo, at exactly `sample_rate`, max 120 s. Returns interleaved stereo floats (malloc'd)
 * and sets *frames, or NULL with a short reason in *err. No resampling. */
float *xnc_load_wav_stereo(const char *path, int sample_rate, uint32_t *frames, const char **err);
/* Cold path. Seam quality of a looped asset: (|first-last| jump) / (RMS first difference). ~1 = inaudible
 * seam, >> 4 = the wrap will click (and be mistaken for a dropout in a listening test). */
float xnc_asset_seam_ratio(const float *stereo, uint32_t frames);
/* Cold path. Makes the asset a seamless loop in place: equal-power crossfades the last `xfade` frames into
 * the start and shortens the loop by `xfade`. Returns the new length (unchanged if xfade is unusable). */
uint32_t xnc_asset_make_loop(float *stereo, uint32_t frames, uint32_t xfade);

typedef struct xnc_engine xnc_engine;

/* Preset table exactly as produced by src/implant/xrgPresets.ts (presets.bin). */
xnc_engine *xnc_create(const xnc_config *cfg, const float *table, const int32_t *tone_counts, int preset_count);
void xnc_destroy(xnc_engine *e);

/* Lanes. Optional real-time priority is requested best-effort (SCHED_FIFO), never required. */
int xnc_lanes_start(xnc_engine *e, int lane_rt_priority);
void xnc_lanes_stop(xnc_engine *e);

/* THE hard-realtime entry point. Call from the device callback. `frames` may vary. */
void xnc_render(xnc_engine *e, float *left, float *right, int frames);

/* Control plane (single ingress thread). Returns 0 ok, <0 rejected (never blocks). */
/* XNC_E_FULL     attack ring full (local rejection, never retried by the core)
 * XNC_E_CTL_FULL reserved control ring full: the RELEASE was NOT admitted. The voice then ends at its own
 *                 hold limit (8 s) or by panic; the client may resend (a duplicate release is harmless). */
enum { XNC_OK = 0, XNC_E_FULL = -1, XNC_E_STALE = -2, XNC_E_BAD = -3, XNC_E_CTL_FULL = -4 };
int xnc_submit(xnc_engine *e, const xnc_cmd *c);
uint32_t xnc_panic(xnc_engine *e);
uint32_t xnc_epoch(const xnc_engine *e);

/* Optional streamed foundation stem (e.g. Material PCM from the browser). Producer side may
 * fail/stall; only that stem goes silent. Returns frames accepted (drops the rest: no backlog). */
int xnc_stem_push(xnc_engine *e, const float *l, const float *r, int frames);

/* Resident RFL control plane. Latest-wins: no event backlog and no catch-up.
 * source_frame is the desired source phase at owner-frame now + lead_sec*sample_rate. */
typedef struct {
  uint32_t generation;
  uint32_t source_frame;
  float playback_rate;
  float gain;
  float lead_sec;
  int gate;
} xnc_rfl_control_state;
int xnc_submit_rfl_control(xnc_engine *e, const xnc_rfl_control_state *state);

/* ---- observability (relaxed atomics; class D, never a prerequisite) */
typedef struct {
  uint64_t callbacks, frames_mixed;
  uint64_t cb_wall_ns_max, cb_cpu_ns_max, cb_cpu_ns_sum;
  uint64_t player_frames_missed, secondary_frames_missed;
  uint64_t player_blocks_published, secondary_blocks_published;
  uint64_t player_lane_skips, secondary_lane_skips;
  uint64_t stem_frames_underrun;
  uint64_t accepted, rej_full, rej_stale, rej_bad, rej_epoch, shed;
  uint64_t tones_admitted, detail_dropped, steal_secondary, steal_tail, steal_partial, rej_pool;
  uint64_t sec_admitted, sec_rejected;
  uint64_t age_ns_max, age_ns_sum, age_count;
  uint32_t player_sounding, secondary_sounding;
  uint64_t rfl_frames_missed, rfl_blocks_published, rfl_lane_skips, rfl_controls, rfl_controls_applied, rfl_grain_starts;
  uint32_t rfl_active;
  /* control plane + publication (appended; older fields keep their meaning) */
  uint64_t ctl_accepted, ctl_rejected_full, release_hits, release_pending, release_pending_used;
  uint64_t pub_busy, pub_expired;         /* blocks a lane dropped because its slot was not free / had to be reclaimed */
  uint64_t panics;
} xnc_stats;
void xnc_get_stats(const xnc_engine *e, xnc_stats *out);

/* ---- test hooks (no effect unless set) */
typedef struct {
  float *foundation_l, *foundation_r; /* foundation-only tap */
  float *player_l, *player_r;         /* player lane contribution actually mixed */
  float *secondary_l, *secondary_r;
  float *rfl_l, *rfl_r;
  float *stem_l, *stem_r;             /* streamed stem contribution */
  size_t capacity;                    /* frames available in each tap */
  size_t written;
} xnc_tap;
void xnc_set_tap(xnc_engine *e, xnc_tap *tap);
/* Fault injection inside a lane thread: stall (sleep) or burn (spin per block). lane 0=player 1=secondary */
void xnc_debug_stall(xnc_engine *e, int lane, int ms);
void xnc_debug_burn_per_block(xnc_engine *e, int lane, int micros);
void xnc_debug_kill_lane(xnc_engine *e, int lane);
/* Freeze the lane thread for `ms` while it OWNS a slot in WRITING (adversarial: producer stuck mid-publish). */
void xnc_debug_freeze_in_write(xnc_engine *e, int lane, int ms);
void xnc_debug_stall_rfl(xnc_engine *e, int ms);
uint64_t xnc_frame(const xnc_engine *e);
uint64_t xnc_now_ns(void);

#ifdef __cplusplus
}
#endif
#endif
