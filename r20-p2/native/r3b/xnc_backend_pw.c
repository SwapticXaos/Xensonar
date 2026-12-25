/*
 * PipeWire backend (pw_filter, DSP ports). The process callback is the ONLY code that touches the graph buffers;
 * it calls the configured render/capture function and nothing else that can block.
 *   Build: make xnc_pwtool  (needs libpipewire-0.3-dev)
 *
 * Why a filter and not a pw_stream: a stream is a *managed* adapter node (format negotiation, sample-format
 * conversion, ports created by a session manager) and costs an interleave copy per cycle. A filter exposes plain
 * float DSP ports that we fill in place, like a JACK client. With a session manager present, --autoconnect makes
 * WirePlumber link the output ports to the default sink.
 *
 * Measurement (inside the callback, CLOCK_MONOTONIC = vDSO, no syscalls):
 *   skipped_cycles/frames: the graph clock advanced by more than the frames this client was asked to produce,
 *                          i.e. the graph ran cycles this client did not take part in.
 *   late_intervals:        wall time between two consecutive callbacks exceeded 1.5 periods.
 */
#ifdef XNC_PIPEWIRE
#define _GNU_SOURCE
#include "xnc_backend.h"
#include "xnc_timing.h"

#include <pipewire/filter.h>
#include <pipewire/pipewire.h>
#include <sched.h>
#include <signal.h>
#include <spa/pod/builder.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

struct pwd {
  const xnc_pw_cfg *cfg; xnc_pw_result r;
  struct pw_main_loop *loop; struct pw_filter *filter; struct spa_source *timer;
  void *p0, *p1; int playback, measuring, checked;
  xnc_timing timing;
  uint32_t last_good_frames;
  _Atomic int resync;            /* set by the (non-RT) state callback, consumed in process */
};

#define MAX_QUANTUM 8192

static uint64_t mono_ns(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (uint64_t)t.tv_sec * 1000000000ull + (uint64_t)t.tv_nsec; }
static int64_t real_ms(void) { struct timespec t; clock_gettime(CLOCK_REALTIME, &t); return (int64_t)t.tv_sec * 1000 + t.tv_nsec / 1000000; }
static void live_add(_Atomic uint64_t *c, uint64_t n) { if (n) atomic_fetch_add_explicit(c, n, memory_order_relaxed); }

/*
 * DIAGNOSTICS - strictly subordinate to audio production; called only AFTER the buffer was filled.
 *
 * Timing that cannot be trusted (no usable duration/rate) is counted in `invalid_positions` and drops
 * the reference: the audio of that callback was produced anyway. The next trusted callback only
 * re-anchors, so recovery never appears as a giant skipped/late interval. A pause/state change and
 * every discontinuity classified by xnc_timing_observe() increment `timeline_resets`. The daemon
 * snapshot carries these counters (not a sticky bit), so ANY interval that contains one is recognised
 * as not comparable, however many there were before.
 *
 * Continuity is tracked ALWAYS (live counters, normal operation). The optional measurement window only
 * decides whether the same observation also enters the test report d->r.
 */
static void account(struct pwd *d, uint64_t t0, uint64_t t1, uint32_t n, int trusted, uint64_t ticks, uint32_t rate_denom) {
  xnc_pw_live *lv = d->cfg->live;
  if (!d->checked) { d->checked = 1; struct sched_param sp; d->r.sched_policy = sched_getscheduler(0); sched_getparam(0, &sp); d->r.sched_prio = sp.sched_priority; }
  const int in_window = d->measuring;
  d->r.callbacks++;
  if (lv) {
    live_add(&lv->callbacks, 1);
    atomic_store_explicit(&lv->quantum_frames, n, memory_order_relaxed);
    if (rate_denom != 0) atomic_store_explicit(&lv->rate_matches, rate_denom == (uint32_t)d->cfg->sample_rate ? 1u : 0u, memory_order_relaxed);
  }
  if (t1 - t0 > (uint64_t)n * 1000000000ull / (uint64_t)d->cfg->sample_rate && lv) live_add(&lv->over_budget, 1);
  if (in_window) {
    d->r.measured_callbacks++;
    if (d->r.quantum_min == 0 || n < d->r.quantum_min) d->r.quantum_min = n;
    if (n > d->r.quantum_max) d->r.quantum_max = n;
    uint64_t dt = t1 - t0; d->r.cb_ns_sum += dt; if (dt > d->r.cb_ns_max) d->r.cb_ns_max = dt;
  }
  if (atomic_exchange_explicit(&d->resync, 0, memory_order_relaxed)) { /* pause/resume/state change */
    xnc_timing_invalidate(&d->timing);
    if (in_window) d->r.timeline_resets++;
    if (lv) live_add(&lv->timeline_resets, 1);
  }
  if (!trusted) {
    xnc_timing_invalidate(&d->timing);
    if (in_window) d->r.invalid_positions++;
    if (lv) live_add(&lv->invalid_positions, 1);
    return;
  }
  d->last_good_frames = n;
  xnc_timing_delta td = xnc_timing_observe(&d->timing, t0, n, ticks, rate_denom, (uint32_t)d->cfg->sample_rate);
  if (in_window) d->r.timeline_resets += td.resets;
  if (lv) { live_add(&lv->late_intervals, td.late); live_add(&lv->skipped_cycles, td.skipped_cycles); live_add(&lv->timeline_resets, td.resets); }
  if (in_window) {
    if (td.interval_ns > d->r.interval_ns_max) d->r.interval_ns_max = td.interval_ns;
    d->r.late_intervals += td.late; d->r.skipped_cycles += td.skipped_cycles; d->r.skipped_frames += td.skipped_frames;
  }
}

/* The whole realtime callback, separated from PipeWire types so tests can drive the real code. */
static void process_core(struct pwd *d, uint64_t t0, uint32_t n, int trusted, uint64_t ticks, uint32_t rate_denom, float *a, float *b) {
  if (!d->measuring && real_ms() >= d->cfg->start_at_ms) d->measuring = 1;
  if (n == 0 || !a || !b) {
    /* Nothing can be written. This is a genuine production failure and is counted as one; it is not
     * hidden inside the timing diagnostics. */
    if (d->measuring) d->r.no_buffer++;  /* the test report counts inside its window; the live counter is cumulative */
    if (d->cfg->live) live_add(&d->cfg->live->no_buffer, 1);
    xnc_timing_invalidate(&d->timing);
    return;
  }
  /* 1. AUDIO FIRST. Needs only a frame count and two buffers. */
  if (d->playback) d->cfg->render(d->cfg->user, a, b, (int)n);
  else if (d->cfg->capture) d->cfg->capture(d->cfg->user, a, b, (int)n, d->measuring);
  /* 2. Diagnostics, after the audio exists. */
  account(d, t0, mono_ns(), n, trusted, ticks, rate_denom);
}

static void on_process(void *ud, struct spa_io_position *pos) {
  struct pwd *d = ud;
  uint64_t t0 = mono_ns();
  int trusted = 0;
  uint32_t rate = pos ? pos->clock.rate.denom : 0;
  uint32_t n = xnc_pick_frames(pos ? pos->clock.duration : 0, rate, pos != NULL, d->last_good_frames, (uint32_t)d->cfg->quantum, MAX_QUANTUM, &trusted);
  /* pw_filter_get_dsp_buffer() refuses a size above the real buffer (verified against the installed
   * libpipewire: 4x and 1M return NULL), so a wrong fallback frame count cannot overrun. */
  float *a = n ? pw_filter_get_dsp_buffer(d->p0, n) : NULL, *b = n ? pw_filter_get_dsp_buffer(d->p1, n) : NULL;
  process_core(d, t0, n, trusted, pos ? pos->clock.position : 0, rate, a, b);
}

static void on_state(void *ud, enum pw_filter_state old, enum pw_filter_state st, const char *err) {
  struct pwd *d = ud;
  if (st != PW_FILTER_STATE_STREAMING || old != PW_FILTER_STATE_STREAMING)
    atomic_store_explicit(&d->resync, 1, memory_order_relaxed); /* pause/resume: timing reference is invalid */
  if (getenv("XNC_PW_TRACE")) fprintf(stderr, "[%s] filter %s -> %s\n", d->cfg->node_name, pw_filter_state_as_string(old), pw_filter_state_as_string(st));
  if (st == PW_FILTER_STATE_ERROR) { fprintf(stderr, "pw filter error: %s\n", err ? err : "?"); d->r.stream_error = 1; pw_main_loop_quit(d->loop); }
}
static const struct pw_filter_events events = { PW_VERSION_FILTER_EVENTS, .state_changed = on_state, .process = on_process };
static void on_timer(void *ud, uint64_t exp) { (void)exp; pw_main_loop_quit(((struct pwd *)ud)->loop); }
static void on_signal(void *ud, int sig) { (void)sig; pw_main_loop_quit(((struct pwd *)ud)->loop); }

static void *add_port(struct pwd *d, const char *name) {
  return pw_filter_add_port(d->filter, d->playback ? PW_DIRECTION_OUTPUT : PW_DIRECTION_INPUT, PW_FILTER_PORT_FLAG_MAP_BUFFERS, 0,
      pw_properties_new(PW_KEY_FORMAT_DSP, "32 bit float mono audio", PW_KEY_PORT_NAME, name, PW_KEY_AUDIO_CHANNEL, name[strlen(name) - 1] == 'L' ? "FL" : "FR", NULL), NULL, 0);
}

int xnc_pw_filter_run(const xnc_pw_cfg *cfg, xnc_pw_result *out) {
  struct pwd d; memset(&d, 0, sizeof d);
  d.cfg = cfg; d.playback = cfg->render != NULL;
  pw_init(NULL, NULL);
  d.loop = pw_main_loop_new(NULL);
  struct pw_loop *loop = pw_main_loop_get_loop(d.loop);
  pw_loop_add_signal(loop, SIGINT, on_signal, &d); pw_loop_add_signal(loop, SIGTERM, on_signal, &d);
  char lat[32]; snprintf(lat, sizeof lat, "%d/%d", cfg->quantum, cfg->sample_rate);
  struct pw_properties *props = pw_properties_new(PW_KEY_MEDIA_TYPE, "Audio", PW_KEY_MEDIA_CATEGORY, d.playback ? "Playback" : "Capture", PW_KEY_MEDIA_ROLE, "DSP",
                                                  PW_KEY_NODE_NAME, cfg->node_name, PW_KEY_NODE_LATENCY, lat, PW_KEY_NODE_ALWAYS_PROCESS, "true", NULL);
  if (cfg->autoconnect) { pw_properties_set(props, PW_KEY_MEDIA_CLASS, d.playback ? "Stream/Output/Audio" : "Stream/Input/Audio"); pw_properties_set(props, PW_KEY_NODE_AUTOCONNECT, "true"); }
  d.filter = pw_filter_new_simple(loop, cfg->node_name, props, &events, &d);
  d.p0 = add_port(&d, d.playback ? "output_FL" : "input_FL"); d.p1 = add_port(&d, d.playback ? "output_FR" : "input_FR");
  if (!d.filter || !d.p0 || !d.p1 || pw_filter_connect(d.filter, PW_FILTER_FLAG_RT_PROCESS, NULL, 0) < 0) { d.r.stream_error = 1; goto done; }
  if (cfg->end_at_ms > 0) {
    int64_t ms = cfg->end_at_ms - real_ms(); if (ms < 1) ms = 1;
    d.timer = pw_loop_add_timer(loop, on_timer, &d);
    struct timespec v = { (time_t)(ms / 1000), (long)((ms % 1000) * 1000000L) };
    pw_loop_update_timer(loop, d.timer, &v, NULL, false);
  }
  pw_main_loop_run(d.loop);
done:
  if (d.filter) pw_filter_destroy(d.filter);
  pw_main_loop_destroy(d.loop); pw_deinit();
  if (out) *out = d.r;
  return d.r.stream_error ? -1 : 0;
}
#endif
