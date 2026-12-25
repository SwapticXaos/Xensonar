/* Device backends. The core never sees a device: a backend only calls xnc_render() from its callback. */
#ifndef XNC_BACKEND_H
#define XNC_BACKEND_H
#include "xnc.h"

typedef struct {
  int frames;       /* callback size (may differ from the lane block) */
  int sample_rate;
  double seconds;
  int rt_priority;  /* best-effort SCHED_FIFO for the device thread; 0 = don't try */
} xnc_sim_cfg;

typedef struct {
  uint64_t periods;
  uint64_t deadline_misses;  /* callback wall time (start->end) exceeded one period */
  uint64_t late_wakes;       /* thread woke > half a period late (scheduler, not core) */
  uint64_t wake_late_ns_max;
  uint64_t cb_wall_ns_max;
  int rt_granted;
} xnc_sim_result;

/* Simulated device: absolute-deadline timer thread == the hardware clock. Blocking. */
int xnc_sim_run(xnc_engine *e, const xnc_sim_cfg *cfg, volatile int *stop, xnc_sim_result *out);

#ifdef XNC_PIPEWIRE
/* Passive live counters for a control-thread diagnostic snapshot. Never read the
 * non-atomic xnc_pw_result while a PipeWire callback is modifying it. */
typedef struct {
  _Atomic uint64_t callbacks;
  _Atomic uint64_t skipped_cycles;
  _Atomic uint64_t late_intervals;
  _Atomic uint64_t over_budget;
  _Atomic uint32_t quantum_frames;
  _Atomic uint32_t rate_matches;
  _Atomic uint64_t invalid_positions;
  _Atomic uint64_t timeline_resets;
  _Atomic uint64_t no_buffer;
  _Atomic uint32_t device_connected; /* managed device stream reached PAUSED/STREAMING */
} xnc_pw_live;

typedef void (*xnc_pw_render_fn)(void *user, float *l, float *r, int frames);
typedef void (*xnc_pw_capture_fn)(void *user, const float *l, const float *r, int frames, int measuring);
typedef struct {
  const char *node_name;
  int sample_rate, quantum;
  int autoconnect;
  int64_t start_at_ms, end_at_ms;
  xnc_pw_render_fn render;
  xnc_pw_capture_fn capture;
  xnc_pw_live *live;
  void *user;
} xnc_pw_cfg;
typedef struct {
  uint64_t callbacks, measured_callbacks, no_buffer;
  uint64_t skipped_cycles, skipped_frames;
  uint64_t late_intervals;
  uint64_t invalid_positions, timeline_resets;
  uint64_t interval_ns_max, cb_ns_max, cb_ns_sum;
  uint32_t quantum_min, quantum_max;
  int sched_policy, sched_prio;
  int stream_error;
} xnc_pw_result;

/* Product backend: managed playback stream. Session manager owns device selection/routing.
 * No machine-specific sink names and no external pw-link step. */
int xnc_pw_device_run(const xnc_pw_cfg *cfg, xnc_pw_result *out);

/* Laboratory graph backend retained for timing/probe experiments. It exposes DSP ports and
 * can intentionally be left unlinked; do not use it as the product playback default. */
int xnc_pw_filter_run(const xnc_pw_cfg *cfg, xnc_pw_result *out);

/* Backward-compatible name used by the existing pwtool experiments. */
static inline int xnc_pw_run(const xnc_pw_cfg *cfg, xnc_pw_result *out) { return xnc_pw_filter_run(cfg, out); }
#endif
#endif
