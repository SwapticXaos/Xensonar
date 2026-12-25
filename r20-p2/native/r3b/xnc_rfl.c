#define _GNU_SOURCE
#include "xnc_rfl.h"

#include <errno.h>
#include <math.h>
#include <pthread.h>
#include <sched.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>
#include <sys/syscall.h>
#include <time.h>
#include <unistd.h>

#define RFL_MAX_GRAINS 12
#define RFL_MIN_RATE 0.125f
#define RFL_MAX_RATE 8.0f

typedef _Atomic uint64_t au64;
typedef _Atomic uint32_t au32;

static inline uint64_t mono_ns(void) {
  struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t);
  return (uint64_t)t.tv_sec * 1000000000ull + (uint64_t)t.tv_nsec;
}
static void sleep_ns(uint64_t ns) {
  struct timespec t = { (time_t)(ns / 1000000000ull), (long)(ns % 1000000000ull) };
  while (nanosleep(&t, &t) && errno == EINTR) {}
}
static inline uint32_t fbits(float x) { uint32_t u; memcpy(&u, &x, 4); return u; }
static inline float frombits(uint32_t u) { float x; memcpy(&x, &u, 4); return x; }
static inline void inc64(au64 *a) { atomic_fetch_add_explicit(a, 1, memory_order_relaxed); }
static inline void add64(au64 *a, uint64_t n) { if (n) atomic_fetch_add_explicit(a, n, memory_order_relaxed); }

typedef struct {
  int active;
  int age;
  int len;
  double src;
  double rate;
} rfl_grain;

struct xnc_rfl_lane {
  xnc_rfl_cfg cfg;
  pthread_t th;
  _Atomic int run, started;
  _Atomic int stall_ms;
  xnc_slotring ring;

  /* Latest-wins control mailbox. Payload fields are atomic and ctrl_seq is an odd/even
   * publication marker: odd means a writer is publishing, even means committed. A reader
   * performs one bounded snapshot attempt; on overlap it keeps the previous committed state
   * for this block instead of spinning or waiting. */
  au64 ctrl_seq;
  au32 ctrl_generation, ctrl_source_frame, ctrl_rate_bits, ctrl_gain_bits, ctrl_lead_bits, ctrl_gate;
  uint64_t applied_seq;
  uint32_t generation;
  double anchor_out_frame;
  double anchor_source_frame;
  float target_rate, smooth_rate, target_gain, smooth_gain;
  int gate;

  int grain_len, hop;
  float *window;                 /* Hann table, allocated once on the cold path */
  float rate_alpha, gain_alpha;  /* block-rate smoothing coefficients, precomputed */
  uint64_t next_grain_frame;
  rfl_grain grain[RFL_MAX_GRAINS];
  int grain_cursor;
  float out_l[XNC_MAX_BLOCK], out_r[XNC_MAX_BLOCK];

  au64 blocks_published, missed, skips, pub_busy, pub_expired;
  au64 controls_published, controls_applied, controls_superseded, grain_starts;
};

static inline double wrap_source(const xnc_rfl_lane *r, double p) {
  const double a = (double)r->cfg.loop_start_frame;
  const double b = (double)r->cfg.loop_end_frame;
  const double len = b - a;
  if (!(len > 1.0)) return a;
  double x = fmod(p - a, len);
  if (x < 0) x += len;
  return a + x;
}

static inline void read_source_wrapped(const xnc_rfl_lane *r, double p, float *l, float *rr) {
  /* Grain state keeps p inside [loop_start, loop_end), so the sample hotpath needs no fmod/floor. */
  uint32_t i0 = (uint32_t)p;
  uint32_t i1 = i0 + 1;
  if (i1 >= r->cfg.loop_end_frame) i1 = r->cfg.loop_start_frame;
  float f = (float)(p - (double)i0);
  const float *x0 = r->cfg.asset + (size_t)i0 * 2u;
  const float *x1 = r->cfg.asset + (size_t)i1 * 2u;
  *l = x0[0] + (x1[0] - x0[0]) * f;
  *rr = x0[1] + (x1[1] - x0[1]) * f;
}

static void reset_lattice(xnc_rfl_lane *r, uint64_t frame) {
  memset(r->grain, 0, sizeof r->grain);
  r->grain_cursor = 0;
  r->next_grain_frame = frame;
}

static int load_control(xnc_rfl_lane *r, uint64_t owner_frame) {
  uint64_t s1 = atomic_load_explicit(&r->ctrl_seq, memory_order_acquire);
  /* Odd means the single ingress writer is publishing. Never spin: retain the previous state
   * for this block and try the latest committed state on the next block. */
  if (s1 & 1u) { inc64(&r->controls_superseded); return 0; }
  if (s1 == 0 || s1 == r->applied_seq) return 0;
  uint32_t gen = atomic_load_explicit(&r->ctrl_generation, memory_order_relaxed);
  uint32_t src = atomic_load_explicit(&r->ctrl_source_frame, memory_order_relaxed);
  float rate = frombits(atomic_load_explicit(&r->ctrl_rate_bits, memory_order_relaxed));
  float gain = frombits(atomic_load_explicit(&r->ctrl_gain_bits, memory_order_relaxed));
  float lead = frombits(atomic_load_explicit(&r->ctrl_lead_bits, memory_order_relaxed));
  int gate = (int)atomic_load_explicit(&r->ctrl_gate, memory_order_relaxed);
  uint64_t s2 = atomic_load_explicit(&r->ctrl_seq, memory_order_acquire);
  if (s1 != s2 || (s2 & 1u)) { inc64(&r->controls_superseded); return 0; }

  if (!(rate >= RFL_MIN_RATE && rate <= RFL_MAX_RATE)) rate = 1.0f;
  if (!(gain >= 0.0f && gain <= 1.5f)) gain = r->cfg.default_gain > 0 ? r->cfg.default_gain : 0.08f;
  if (!(lead >= 0.0f && lead <= 0.5f)) lead = 0.0f;
  if (src < r->cfg.loop_start_frame || src >= r->cfg.loop_end_frame) src = r->cfg.loop_start_frame;

  const int new_generation = gen != r->generation;
  r->generation = gen;
  r->target_rate = rate;
  r->target_gain = gate ? gain : 0.0f;
  r->gate = gate;
  /* A control message describes the desired source phase at a future owner-frame.
   * New grains adopt the new anchor; existing grains finish naturally under the Hann overlap.
   * This is a crossfade-by-lattice, not a hard playhead reset. */
  r->anchor_out_frame = (double)owner_frame + (double)lead * (double)r->cfg.sample_rate;
  r->anchor_source_frame = (double)src;
  if (new_generation) reset_lattice(r, owner_frame);
  r->applied_seq = s1;
  inc64(&r->controls_applied);
  return 1;
}

static void start_grain(xnc_rfl_lane *r, uint64_t onset_frame) {
  rfl_grain *g = &r->grain[r->grain_cursor++ % RFL_MAX_GRAINS];
  const double half = 0.5 * (double)(r->grain_len - 1);
  const double transport_rate = r->cfg.transport_rate > 0.0f ? (double)r->cfg.transport_rate : 1.0;
  const double transport_at_onset = r->anchor_source_frame + ((double)onset_frame - r->anchor_out_frame) * transport_rate;
  const double rate = r->smooth_rate;
  /* Source centre follows the musical transport rate while in-grain traversal follows pitch rate.
   * Keeping these rates separate preserves loop duration when source duration != desired duration. */
  g->src = wrap_source(r, transport_at_onset + half * transport_rate - half * rate);
  g->rate = rate;
  g->age = 0;
  g->len = r->grain_len;
  g->active = 1;
  inc64(&r->grain_starts);
}

static void render_block(xnc_rfl_lane *r, uint64_t start) {
  const int B = r->cfg.block;
  load_control(r, start);
  /* 30 ms pitch smoothing and 18 ms gain smoothing at block rate. Existing grains keep
   * their launch rate, providing an additional overlap-domain interpolation. */
  r->smooth_rate += (r->target_rate - r->smooth_rate) * r->rate_alpha;
  r->smooth_gain += (r->target_gain - r->smooth_gain) * r->gain_alpha;

  memset(r->out_l, 0, (size_t)B * sizeof(float));
  memset(r->out_r, 0, (size_t)B * sizeof(float));

  /* Once the lane is fully gated, stop doing granular work. A cheap zero block is still published,
   * so intentional silence is not misclassified as a late lane by the owner. */
  if (!r->gate && r->smooth_gain < 1e-5f) {
    for (int k = 0; k < RFL_MAX_GRAINS; k++) r->grain[k].active = 0;
    r->next_grain_frame = start;
    goto publish;
  }

  /* Absolute lattice: scheduling is tied to the owner timeline, never to control-message cadence. */
  while (r->next_grain_frame < start) r->next_grain_frame += (uint64_t)r->hop;
  for (int i = 0; i < B; i++) {
    uint64_t frame = start + (uint64_t)i;
    if (frame >= r->next_grain_frame) {
      start_grain(r, r->next_grain_frame);
      r->next_grain_frame += (uint64_t)r->hop;
    }
    double al = 0, ar = 0, nw = 0;
    for (int k = 0; k < RFL_MAX_GRAINS; k++) {
      rfl_grain *g = &r->grain[k];
      if (!g->active) continue;
      if (g->age >= g->len) { g->active = 0; continue; }
      const double w = r->window[g->age];
      float sl, sr; read_source_wrapped(r, g->src, &sl, &sr);
      al += (double)sl * w; ar += (double)sr * w; nw += w;
      g->src += g->rate;
      const double lo = (double)r->cfg.loop_start_frame, hi = (double)r->cfg.loop_end_frame;
      if (g->src >= hi) g->src -= (hi - lo); /* rate <= 8 frames/sample, loop is >= 64 frames */
      else if (g->src < lo) g->src += (hi - lo);
      g->age++;
    }
    if (nw > 1e-9) {
      r->out_l[i] = (float)(al / nw * r->smooth_gain);
      r->out_r[i] = (float)(ar / nw * r->smooth_gain);
    }
  }

publish:
  int expired = 0;
  uint64_t block = start / (uint64_t)B;
  uint64_t mix = atomic_load_explicit(r->cfg.mix_frame, memory_order_acquire);
  xnc_slot *s = xnc_ring_begin(&r->ring, block, mix, B, &expired);
  if (!s) { inc64(&r->pub_busy); return; }
  if (expired) inc64(&r->pub_expired);
  memcpy(s->l, r->out_l, (size_t)B * sizeof(float));
  memcpy(s->r, r->out_r, (size_t)B * sizeof(float));
  xnc_ring_commit(s, block);
  inc64(&r->blocks_published);
}

static void *rfl_main(void *arg) {
  xnc_rfl_lane *r = arg;
  struct sched_param sp = { .sched_priority = 0 };
  (void)sp;
  setpriority(PRIO_PROCESS, (id_t)syscall(SYS_gettid), 10);
  uint64_t next = 0; int init = 0;
  while (atomic_load_explicit(&r->run, memory_order_relaxed)) {
    int st = atomic_exchange_explicit(&r->stall_ms, 0, memory_order_relaxed);
    if (st > 0) { sleep_ns((uint64_t)st * 1000000ull); continue; }
    uint64_t mf = atomic_load_explicit(r->cfg.mix_frame, memory_order_acquire);
    uint64_t cb = atomic_load_explicit(r->cfg.cb_frames, memory_order_relaxed);
    if (cb == 0) { sleep_ns(100000); continue; }
    int B = r->cfg.block, lead = r->cfg.lead_blocks;
    uint64_t horizon = mf + 2 * cb + (uint64_t)(lead - 2) * (uint64_t)B;
    uint64_t safe = (mf + cb + (uint64_t)B - 1) / (uint64_t)B;
    uint64_t slot_limit = (mf / (uint64_t)B + XNC_SLOTS) * (uint64_t)B;
    if (horizon > slot_limit) horizon = slot_limit;
    if (!init) { next = safe; reset_lattice(r, next * (uint64_t)B); init = 1; }
    else if (next * (uint64_t)B < mf) {
      uint64_t old = next; next = safe; add64(&r->skips, next > old ? next - old : 0);
      /* A late committed lane drops its own elapsed work. Rebuild the lattice at the current time;
       * never catch up old grains. */
      reset_lattice(r, next * (uint64_t)B);
    }
    int did = 0;
    while (did < 2 && next * (uint64_t)B < horizon) {
      render_block(r, next * (uint64_t)B); next++; did++;
    }
    if (!did) sleep_ns(100000);
  }
  atomic_store_explicit(&r->run, 0, memory_order_relaxed);
  return NULL;
}

xnc_rfl_lane *xnc_rfl_create(const xnc_rfl_cfg *cfg) {
  if (!cfg || !cfg->asset || cfg->asset_frames < 128 || cfg->sample_rate <= 0 ||
      cfg->block < 32 || cfg->block > XNC_MAX_BLOCK || !cfg->mix_frame || !cfg->cb_frames) return NULL;
  xnc_rfl_lane *r = aligned_alloc(64, (sizeof(*r) + 63u) & ~(size_t)63u);
  if (!r) return NULL;
  memset(r, 0, sizeof *r);
  r->cfg = *cfg;
  if (r->cfg.loop_end_frame == 0 || r->cfg.loop_end_frame > r->cfg.asset_frames) r->cfg.loop_end_frame = r->cfg.asset_frames;
  if (r->cfg.loop_start_frame + 64 >= r->cfg.loop_end_frame) { free(r); return NULL; }
  r->grain_len = (int)lround(0.100 * cfg->sample_rate);   /* 100 ms flowing grain */
  r->hop = (int)lround(0.016 * cfg->sample_rate);         /* 16 ms absolute OLA lattice */
  if (r->grain_len < 256) r->grain_len = 256;
  if (r->hop < 64) r->hop = 64;
  r->window = malloc((size_t)r->grain_len * sizeof(float));
  if (!r->window) { free(r); return NULL; }
  for (int i = 0; i < r->grain_len; i++) r->window[i] = (float)(0.5 - 0.5 * cos(2.0 * M_PI * (double)i / (double)(r->grain_len - 1)));
  r->rate_alpha = (float)(1.0 - exp(-(double)cfg->block / ((double)cfg->sample_rate * 0.030)));
  r->gain_alpha = (float)(1.0 - exp(-(double)cfg->block / ((double)cfg->sample_rate * 0.018)));
  r->target_rate = r->smooth_rate = 1.0f;
  r->target_gain = 0.0f; r->smooth_gain = 0.0f;
  r->anchor_source_frame = r->cfg.loop_start_frame;
  xnc_ring_init(&r->ring, 1);
  return r;
}

void xnc_rfl_destroy(xnc_rfl_lane *r) { if (!r) return; xnc_rfl_stop(r); free(r->window); free(r); }

int xnc_rfl_start(xnc_rfl_lane *r, int rt_priority) {
  (void)rt_priority;
  if (!r) return 0;
  if (atomic_load_explicit(&r->started, memory_order_relaxed)) return 0;
  atomic_store(&r->run, 1);
  pthread_attr_t at; pthread_attr_init(&at); pthread_attr_setstacksize(&at, 512 * 1024);
  int rc = pthread_create(&r->th, &at, rfl_main, r);
  pthread_attr_destroy(&at);
  if (rc != 0) { atomic_store(&r->run, 0); return -1; }
  atomic_store(&r->started, 1);
  return 0;
}

void xnc_rfl_stop(xnc_rfl_lane *r) {
  if (!r || !atomic_load(&r->started)) return;
  atomic_store(&r->run, 0); pthread_join(r->th, NULL); atomic_store(&r->started, 0);
}

int xnc_rfl_submit(xnc_rfl_lane *r, const xnc_rfl_control *c) {
  if (!r || !c || !(c->playback_rate >= RFL_MIN_RATE && c->playback_rate <= RFL_MAX_RATE) ||
      !(c->gain >= 0.0f && c->gain <= 1.5f) || !(c->lead_sec >= 0.0f && c->lead_sec <= 0.5f)) return -1;
  /* Bounded odd/even mailbox publication. One ingress writer; no queue and no retry loop. */
  atomic_fetch_add_explicit(&r->ctrl_seq, 1, memory_order_acq_rel); /* odd: in progress */
  atomic_store_explicit(&r->ctrl_generation, c->generation, memory_order_relaxed);
  atomic_store_explicit(&r->ctrl_source_frame, c->source_frame, memory_order_relaxed);
  atomic_store_explicit(&r->ctrl_rate_bits, fbits(c->playback_rate), memory_order_relaxed);
  atomic_store_explicit(&r->ctrl_gain_bits, fbits(c->gain), memory_order_relaxed);
  atomic_store_explicit(&r->ctrl_lead_bits, fbits(c->lead_sec), memory_order_relaxed);
  atomic_store_explicit(&r->ctrl_gate, c->gate ? 1u : 0u, memory_order_relaxed);
  atomic_fetch_add_explicit(&r->ctrl_seq, 1, memory_order_release); /* even: committed */
  inc64(&r->controls_published);
  return 0;
}

int xnc_rfl_read(xnc_rfl_lane *r, uint64_t pos, int frames, float *l, float *rr) {
  if (!r || !atomic_load_explicit(&r->started, memory_order_relaxed)) {
    memset(l, 0, (size_t)frames * sizeof(float)); memset(rr, 0, (size_t)frames * sizeof(float)); return frames;
  }
  int m = xnc_ring_read(&r->ring, pos, frames, r->cfg.block, l, rr);
  add64(&r->missed, (uint64_t)m);
  return m;
}

void xnc_rfl_get_stats(const xnc_rfl_lane *r, xnc_rfl_stats *o) {
  memset(o, 0, sizeof *o); if (!r) return;
  o->blocks_published = atomic_load_explicit(&r->blocks_published, memory_order_relaxed);
  o->frames_missed = atomic_load_explicit(&r->missed, memory_order_relaxed);
  o->lane_skips = atomic_load_explicit(&r->skips, memory_order_relaxed);
  o->pub_busy = atomic_load_explicit(&r->pub_busy, memory_order_relaxed);
  o->pub_expired = atomic_load_explicit(&r->pub_expired, memory_order_relaxed);
  o->controls_published = atomic_load_explicit(&r->controls_published, memory_order_relaxed);
  o->controls_applied = atomic_load_explicit(&r->controls_applied, memory_order_relaxed);
  o->controls_superseded = atomic_load_explicit(&r->controls_superseded, memory_order_relaxed);
  o->grain_starts = atomic_load_explicit(&r->grain_starts, memory_order_relaxed);
  o->active = atomic_load_explicit(&r->started, memory_order_relaxed) ? 1u : 0u;
}

void xnc_rfl_panic(xnc_rfl_lane *r) {
  if (!r) return;
  xnc_rfl_control c = { .generation = r->generation + 1u, .source_frame = r->cfg.loop_start_frame,
    .playback_rate = 1.0f, .gain = 0.0f, .lead_sec = 0.0f, .gate = 0 };
  (void)xnc_rfl_submit(r, &c);
}
void xnc_rfl_debug_stall(xnc_rfl_lane *r, int ms) { if (r) atomic_store(&r->stall_ms, ms); }
