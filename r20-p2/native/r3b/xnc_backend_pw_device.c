/*
 * Product PipeWire backend for Xensonar AudioHost.
 *
 * This is deliberately a managed pw_stream, not the laboratory pw_filter backend.
 * Device choice and routing belong to PipeWire/WirePlumber: the application asks for
 * the current default playback device exactly like an ordinary media application.
 * No ALSA node name, card id, pw-link call or machine-specific sink is embedded here.
 *
 * Audio ownership remains unchanged: xnc_render() is still the one Xensonar deadline
 * owner. The managed stream only replaces the brittle graph-wiring layer.
 */
#ifdef XNC_PIPEWIRE
#define _GNU_SOURCE
#include "xnc_backend.h"

#include <pipewire/pipewire.h>
#include <spa/param/audio/format-utils.h>
#include <sched.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define XNC_DEVICE_MAX_QUANTUM 8192

struct devd {
  const xnc_pw_cfg *cfg;
  xnc_pw_result r;
  struct pw_main_loop *loop;
  struct pw_stream *stream;
  struct spa_source *timer;
  float scratch_l[XNC_DEVICE_MAX_QUANTUM];
  float scratch_r[XNC_DEVICE_MAX_QUANTUM];
  uint64_t last_cb_ns;
  int checked_sched;
};

static uint64_t mono_ns(void) {
  struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t);
  return (uint64_t)t.tv_sec * 1000000000ull + (uint64_t)t.tv_nsec;
}
static int64_t real_ms(void) {
  struct timespec t; clock_gettime(CLOCK_REALTIME, &t);
  return (int64_t)t.tv_sec * 1000 + t.tv_nsec / 1000000;
}
static void live_add(_Atomic uint64_t *c, uint64_t n) {
  if (n) atomic_fetch_add_explicit(c, n, memory_order_relaxed);
}

static void on_process(void *ud) {
  struct devd *d = ud;
  const uint64_t t0 = mono_ns();
  struct pw_buffer *pb = pw_stream_dequeue_buffer(d->stream);
  if (!pb || !pb->buffer || pb->buffer->n_datas < 1 || !pb->buffer->datas[0].data) {
    d->r.no_buffer++;
    if (d->cfg->live) live_add(&d->cfg->live->no_buffer, 1);
    if (pb) pw_stream_queue_buffer(d->stream, pb);
    return;
  }

  struct spa_data *sd = &pb->buffer->datas[0];
  const uint32_t stride = 2u * (uint32_t)sizeof(float);
  uint32_t n = sd->maxsize / stride;
  if (pb->requested > 0 && pb->requested < n) n = pb->requested;
  if (n > XNC_DEVICE_MAX_QUANTUM) n = XNC_DEVICE_MAX_QUANTUM;
  if (n == 0) {
    d->r.no_buffer++;
    if (d->cfg->live) live_add(&d->cfg->live->no_buffer, 1);
    pw_stream_queue_buffer(d->stream, pb);
    return;
  }

  /* AUDIO FIRST. No routing lookup, allocation, logging or session-manager call on this path. */
  d->cfg->render(d->cfg->user, d->scratch_l, d->scratch_r, (int)n);
  float *dst = (float *)sd->data;
  for (uint32_t i = 0; i < n; i++) {
    dst[2u*i] = d->scratch_l[i];
    dst[2u*i + 1u] = d->scratch_r[i];
  }
  sd->chunk->offset = 0;
  sd->chunk->stride = (int32_t)stride;
  sd->chunk->size = n * stride;
  pw_stream_queue_buffer(d->stream, pb);

  /* Diagnostics only after the audio buffer has been produced. */
  const uint64_t t1 = mono_ns();
  d->r.callbacks++;
  if (d->cfg->live) {
    live_add(&d->cfg->live->callbacks, 1);
    atomic_store_explicit(&d->cfg->live->quantum_frames, n, memory_order_relaxed);
    atomic_store_explicit(&d->cfg->live->rate_matches, 1u, memory_order_relaxed);
    atomic_store_explicit(&d->cfg->live->device_connected, 1u, memory_order_relaxed);
  }
  if (!d->checked_sched) {
    d->checked_sched = 1;
    struct sched_param sp; memset(&sp, 0, sizeof sp);
    d->r.sched_policy = sched_getscheduler(0); sched_getparam(0, &sp); d->r.sched_prio = sp.sched_priority;
  }
  const uint64_t budget = (uint64_t)n * 1000000000ull / (uint64_t)d->cfg->sample_rate;
  const uint64_t cb_ns = t1 - t0;
  if (cb_ns > d->r.cb_ns_max) d->r.cb_ns_max = cb_ns;
  d->r.cb_ns_sum += cb_ns;
  if (cb_ns > budget && d->cfg->live) live_add(&d->cfg->live->over_budget, 1);
  if (d->last_cb_ns) {
    const uint64_t interval = t0 - d->last_cb_ns;
    if (interval > d->r.interval_ns_max) d->r.interval_ns_max = interval;
    if (interval > budget + budget / 2u) {
      d->r.late_intervals++;
      if (d->cfg->live) live_add(&d->cfg->live->late_intervals, 1);
    }
  }
  d->last_cb_ns = t0;
  if (d->r.quantum_min == 0 || n < d->r.quantum_min) d->r.quantum_min = n;
  if (n > d->r.quantum_max) d->r.quantum_max = n;
}

static void on_state(void *ud, enum pw_stream_state old, enum pw_stream_state st, const char *error) {
  struct devd *d = ud;
  (void)old;
  if (getenv("XNC_PW_TRACE"))
    fprintf(stderr, "[%s] managed device stream -> %s\n", d->cfg->node_name, pw_stream_state_as_string(st));
  if (st == PW_STREAM_STATE_STREAMING && d->cfg->live)
    atomic_store_explicit(&d->cfg->live->device_connected, 1u, memory_order_relaxed);
  if (st == PW_STREAM_STATE_ERROR || st == PW_STREAM_STATE_UNCONNECTED) {
    if (st == PW_STREAM_STATE_ERROR) {
      fprintf(stderr, "PipeWire device stream error: %s\n", error ? error : "unknown");
      d->r.stream_error = 1;
    }
    if (d->cfg->live) atomic_store_explicit(&d->cfg->live->device_connected, 0u, memory_order_relaxed);
    if (st == PW_STREAM_STATE_ERROR) pw_main_loop_quit(d->loop);
  }
}

static const struct pw_stream_events events = {
  PW_VERSION_STREAM_EVENTS,
  .state_changed = on_state,
  .process = on_process,
};
static void on_timer(void *ud, uint64_t expirations) { (void)expirations; pw_main_loop_quit(((struct devd *)ud)->loop); }
static void on_signal(void *ud, int sig) { (void)sig; pw_main_loop_quit(((struct devd *)ud)->loop); }

int xnc_pw_device_run(const xnc_pw_cfg *cfg, xnc_pw_result *out) {
  if (!cfg || !cfg->render || cfg->sample_rate <= 0) return -1;
  struct devd d; memset(&d, 0, sizeof d); d.cfg = cfg;
  pw_init(NULL, NULL);
  d.loop = pw_main_loop_new(NULL);
  if (!d.loop) { d.r.stream_error = 1; goto done; }
  struct pw_loop *loop = pw_main_loop_get_loop(d.loop);
  pw_loop_add_signal(loop, SIGINT, on_signal, &d);
  pw_loop_add_signal(loop, SIGTERM, on_signal, &d);

  char latency[32]; snprintf(latency, sizeof latency, "%d/%d", cfg->quantum, cfg->sample_rate);
  struct pw_properties *props = pw_properties_new(
      PW_KEY_MEDIA_TYPE, "Audio",
      PW_KEY_MEDIA_CATEGORY, "Playback",
      PW_KEY_MEDIA_ROLE, "Music",
      PW_KEY_APP_NAME, "Xensonar AudioHost",
      PW_KEY_NODE_NAME, cfg->node_name ? cfg->node_name : "xensonar-audiohost",
      PW_KEY_NODE_DESCRIPTION, "Xensonar AudioHost",
      PW_KEY_NODE_LATENCY, latency,
      PW_KEY_NODE_ALWAYS_PROCESS, "true",
      NULL);

  d.stream = pw_stream_new_simple(loop, "Xensonar AudioHost", props, &events, &d);
  if (!d.stream) { d.r.stream_error = 1; goto done; }

  uint8_t podbuf[1024];
  struct spa_pod_builder b = SPA_POD_BUILDER_INIT(podbuf, sizeof podbuf);
  struct spa_audio_info_raw info; memset(&info, 0, sizeof info);
  info.format = SPA_AUDIO_FORMAT_F32;
  info.rate = (uint32_t)cfg->sample_rate;
  info.channels = 2;
  info.position[0] = SPA_AUDIO_CHANNEL_FL;
  info.position[1] = SPA_AUDIO_CHANNEL_FR;
  const struct spa_pod *params[1];
  params[0] = spa_format_audio_raw_build(&b, SPA_PARAM_EnumFormat, &info);

  enum pw_stream_flags flags = PW_STREAM_FLAG_MAP_BUFFERS | PW_STREAM_FLAG_RT_PROCESS;
  if (cfg->autoconnect) flags = (enum pw_stream_flags)(flags | PW_STREAM_FLAG_AUTOCONNECT);
  if (pw_stream_connect(d.stream, PW_DIRECTION_OUTPUT, PW_ID_ANY, flags, params, 1) < 0) {
    d.r.stream_error = 1; goto done;
  }

  if (cfg->end_at_ms > 0) {
    int64_t ms = cfg->end_at_ms - real_ms(); if (ms < 1) ms = 1;
    d.timer = pw_loop_add_timer(loop, on_timer, &d);
    struct timespec v = { (time_t)(ms / 1000), (long)((ms % 1000) * 1000000L) };
    pw_loop_update_timer(loop, d.timer, &v, NULL, false);
  }
  pw_main_loop_run(d.loop);

done:
  if (d.stream) pw_stream_destroy(d.stream);
  if (d.loop) pw_main_loop_destroy(d.loop);
  pw_deinit();
  if (out) *out = d.r;
  return d.r.stream_error ? -1 : 0;
}
#endif
