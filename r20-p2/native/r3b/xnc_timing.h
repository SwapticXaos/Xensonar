/*
 * Graph-timing continuity, shared by the PipeWire backend and its tests. Pure, allocation-free,
 * no syscalls: called once per process() with the callback's monotonic start and PipeWire position.
 *
 * Rules:
 *   - late:     wall interval between two valid callbacks > 1.5 periods
 *   - skipped:  graph position advanced by more than the previous duration (same rate only)
 *   - reset:    position went backwards, jumped > 1 s, wall gap > 1 s, or the rate changed.
 *               A reset is reported by itself and never sized as N skipped cycles.
 *   - invalidate(): after a callback without usable position, or a pause/state change, the
 *               reference is dropped; the next valid callback only re-anchors (no false jump).
 */
#ifndef XNC_TIMING_H
#define XNC_TIMING_H
#include <stdint.h>

typedef struct { int have; uint64_t t0, ticks; uint32_t frames, rate; } xnc_timing;

/*
 * QUESTION 1 - how many frames must this callback produce?  Independent of timing trust.
 * QUESTION 2 - is the graph timing trustworthy enough for skip/late diagnostics?  (*trusted)
 * A usable duration always wins (audio is produced even when the rate/position metadata is unusable).
 * Without one, the last good quantum (or the configured one) is used: a diagnostic uncertainty must never
 * turn into an audible dropout. 0 is returned only when no frame count can be known at all.
 */
static inline uint32_t xnc_pick_frames(uint64_t duration, uint32_t rate, int have_pos, uint32_t last_good,
                                       uint32_t cfg_quantum, uint32_t max_quantum, int *trusted) {
  int dur_ok = have_pos && duration > 0 && duration <= max_quantum;
  *trusted = dur_ok && rate != 0;
  if (dur_ok) return (uint32_t)duration;
  if (last_good > 0 && last_good <= max_quantum) return last_good;
  if (cfg_quantum > 0 && cfg_quantum <= max_quantum) return cfg_quantum;
  return 0;
}
typedef struct { uint64_t late, skipped_cycles, skipped_frames, resets, interval_ns; } xnc_timing_delta;

static inline void xnc_timing_invalidate(xnc_timing *t) { t->have = 0; }

static inline xnc_timing_delta xnc_timing_observe(xnc_timing *t, uint64_t t0, uint32_t frames, uint64_t ticks,
                                                  uint32_t rate, uint32_t sample_rate) {
  xnc_timing_delta d = { 0, 0, 0, 0, 0 };
  if (t->have && rate != t->rate) { d.resets = 1; t->have = 0; }
  if (t->have) {
    uint64_t interval = t0 >= t->t0 ? t0 - t->t0 : 0;
    uint64_t period = (uint64_t)t->frames * 1000000000ull / (uint64_t)sample_rate;
    int64_t dt = (int64_t)ticks - (int64_t)t->ticks;
    int64_t gap = dt - (int64_t)t->frames;
    if (t0 < t->t0 || dt < 0 || gap > (int64_t)sample_rate || interval > 1000000000ull) d.resets = 1;
    else {
      d.interval_ns = interval;
      if (interval * 2 > period * 3) d.late = 1;
      if (rate == sample_rate && gap > 0) {
        d.skipped_frames = (uint64_t)gap;
        d.skipped_cycles = ((uint64_t)gap + t->frames - 1) / t->frames;
      }
    }
  }
  t->have = 1; t->t0 = t0; t->ticks = ticks; t->frames = frames; t->rate = rate;
  return d;
}
#endif
