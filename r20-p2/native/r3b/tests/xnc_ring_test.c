/*
 * Adversarial tests for xnc_slotring.h (the exact code the engine uses).
 *
 *   make test    -> functional result
 *   make tsan    -> same program under ThreadSanitizer: any producer/consumer overlap on a payload is a
 *                   reported data race (the slot payload is PLAIN memory owned by one side at a time)
 *
 * Content integrity: every published sample is a pure function of (block, index, channel). A torn or
 * wrongly recycled read would yield a value that does not match. The "poison" producer writes garbage
 * into a slot it owns, freezes, then completes - no garbage may ever reach the consumer.
 */
#define _GNU_SOURCE
#include "../xnc_slotring.h"
#include <math.h>
#include <pthread.h>
#include <stdio.h>
#include <stdlib.h>
#include <time.h>

static int fails;
#define CHECK(c, ...) do { if (c) printf("  ok   "); else { printf("  FAIL "); fails++; } printf(__VA_ARGS__); printf("\n"); } while (0)
#define B 128
#define POISON -777.0f

static float pat(uint64_t k, int i, int ch) { return (float)((k * 131u + (uint64_t)i * 7u + (uint64_t)ch * 3u) % 2001u) / 1000.0f - 1.0f; }
static uint64_t now_ns(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (uint64_t)t.tv_sec * 1000000000ull + (uint64_t)t.tv_nsec; }
static void sleep_us(long us) { struct timespec t = { 0, us * 1000 }; nanosleep(&t, NULL); }

typedef struct {
  xnc_slotring *rg; _Atomic uint64_t *mix; _Atomic int stop; uint64_t cb;
  uint64_t published, busy, expired; int poison_ms; uint64_t max_begin_ns;
} prod_t;

/* Producer: as fast as it can, like a lane that never sleeps. Publishes the next callback's span. */
static void *producer(void *a) {
  prod_t *p = a; uint64_t next = 0; int first = 1;
  while (!atomic_load_explicit(&p->stop, memory_order_relaxed)) {
    uint64_t mf = atomic_load_explicit(p->mix, memory_order_acquire);
    uint64_t horizon = mf + 2 * p->cb, limit = (mf / B + XNC_SLOTS) * (uint64_t)B;
    if (horizon > limit) horizon = limit;
    uint64_t safe = (mf + p->cb + B - 1) / B;
    if (first || next * B < mf) { next = safe; first = 0; }
    if (next * B >= horizon) { sleep_us(20); continue; }
    int expired = 0; uint64_t t0 = now_ns();
    xnc_slot *s = xnc_ring_begin(p->rg, next, mf, B, &expired);
    uint64_t dt = now_ns() - t0; if (dt > p->max_begin_ns) p->max_begin_ns = dt;
    if (!s) { p->busy++; next++; continue; }
    if (expired) p->expired++;
    if (p->poison_ms > 0 && (next % 97) == 0) { /* stuck mid-publish while OWNING the slot, payload garbage */
      for (int i = 0; i < B; i++) { s->l[i] = POISON; s->r[i] = POISON; }
      sleep_us(p->poison_ms * 1000L);
    }
    for (int i = 0; i < B; i++) { s->l[i] = pat(next, i, 0); s->r[i] = pat(next, i, 1); }
    xnc_ring_commit(s, next);
    p->published++; next++;
  }
  return NULL;
}

typedef struct { uint64_t frames, played, missed, bad, poison_seen, max_read_ns; } run_t;

/* The "device": reads callbacks of `cb` frames, paced, and verifies every frame it accepts. */
static run_t drive(int cb, double seconds, int poison_ms, int speed) { /* speed 1 = real time, 16 = consumer 16x faster */
  xnc_slotring *rg = aligned_alloc(64, (sizeof *rg + 63) & ~(size_t)63);
  xnc_ring_init(rg, 0); /* exact payload, no ramps: integrity is checked sample for sample */
  _Atomic uint64_t mix; atomic_store(&mix, 0);
  prod_t p = { .rg = rg, .mix = &mix, .cb = (uint64_t)cb, .poison_ms = poison_ms }; atomic_store(&p.stop, 0);
  pthread_t th; pthread_create(&th, NULL, producer, &p);
  float *l = calloc((size_t)cb, 4), *r = calloc((size_t)cb, 4);
  run_t out; memset(&out, 0, sizeof out);
  uint64_t pos = 0; int calls = (int)(seconds * 48000.0 / cb);
  struct timespec next; clock_gettime(CLOCK_MONOTONIC, &next);
  long period = (long)((double)cb * 1e9 / 48000.0 / (double)(speed > 0 ? speed : 1));
  for (int c = 0; c < calls; c++) {
    if (speed > 0) { next.tv_nsec += period; while (next.tv_nsec >= 1000000000L) { next.tv_nsec -= 1000000000L; next.tv_sec++; } clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &next, NULL); }
    atomic_store_explicit(&mix, pos, memory_order_release);
    uint64_t t0 = now_ns();
    int miss = xnc_ring_read(rg, pos, cb, B, l, r);
    uint64_t dt = now_ns() - t0; if (dt > out.max_read_ns) out.max_read_ns = dt;
    out.missed += (uint64_t)miss; out.frames += (uint64_t)cb;
    for (int i = 0; i < cb; i++) {
      if (l[i] == POISON || r[i] == POISON) out.poison_seen++;
      if (l[i] == 0.0f && r[i] == 0.0f) continue; /* silence (pattern values are never exactly 0 pair) */
      uint64_t k = (pos + (uint64_t)i) / B; int off = (int)((pos + (uint64_t)i) % B);
      if (l[i] != pat(k, off, 0) || r[i] != pat(k, off, 1)) out.bad++; else out.played++;
    }
    pos += (uint64_t)cb;
  }
  atomic_store(&p.stop, 1); pthread_join(th, NULL);
  out.frames = out.frames ? out.frames : 1;
  printf("        published %llu busy %llu expired-reclaimed %llu | producer begin() max %.1f us | consumer read max %.1f us\n",
    (unsigned long long)p.published, (unsigned long long)p.busy, (unsigned long long)p.expired, p.max_begin_ns / 1e3, out.max_read_ns / 1e3);
  free(l); free(r); free(rg);
  return out;
}

static int ramp_test(void) {
  /* miss boundaries are smooth: a 440 Hz sine, block 3 and 7 missing, max adjacent step stays small */
  xnc_slotring *rg = aligned_alloc(64, (sizeof *rg + 63) & ~(size_t)63); xnc_ring_init(rg, 1);
  const int N = 16; float out[N * B], unused[N * B];
  for (uint64_t k = 0; k < N; k++) {
    if (k == 3 || k == 7) continue;
    int ex = 0; xnc_slot *s = xnc_ring_begin(rg, k, 0, B, &ex);
    for (int i = 0; i < B; i++) { float v = 0.5f * sinf(6.2831853f * 440.0f * (float)(k * B + (uint64_t)i) / 48000.0f); s->l[i] = v; s->r[i] = v; }
    xnc_ring_commit(s, k);
  }
  xnc_ring_read(rg, 0, N * B, B, out, unused);
  float worst = 0; for (int i = 1; i < N * B; i++) { float d = fabsf(out[i] - out[i - 1]); if (d > worst) worst = d; }
  xnc_ring_init(rg, 0);
  for (uint64_t k = 0; k < N; k++) {
    if (k == 3 || k == 7) continue;
    int ex = 0; xnc_slot *s = xnc_ring_begin(rg, k, 0, B, &ex);
    for (int i = 0; i < B; i++) { float v = 0.5f * sinf(6.2831853f * 440.0f * (float)(k * B + (uint64_t)i) / 48000.0f); s->l[i] = v; s->r[i] = v; }
    xnc_ring_commit(s, k);
  }
  xnc_ring_read(rg, 0, N * B, B, out, unused);
  float hard = 0; for (int i = 1; i < N * B; i++) { float d = fabsf(out[i] - out[i - 1]); if (d > hard) hard = d; }
  CHECK(worst < 0.05f && hard > 0.25f, "a missing block is entered/left through a 32-frame ramp: max step %.3f (hard cut would be %.3f; sine's own step %.3f)", worst, hard, 0.5f * 6.2831853f * 440.0f / 48000.0f);
  free(rg); return 0;
}

int main(void) {
  printf("ownership lifecycle\n");
  xnc_slotring *rg = aligned_alloc(64, (sizeof *rg + 63) & ~(size_t)63); xnc_ring_init(rg, 0);
  int ex = 0; xnc_slot *w = xnc_ring_begin(rg, 5, 0, B, &ex);
  CHECK(w && (atomic_load(&w->ctl) & 3) == XNC_SLOT_WRITING, "EMPTY -> WRITING by the producer");
  float l[B], r[B];
  CHECK(xnc_ring_take(rg, 5, B, 0, B, l, r) == 0, "consumer never reads a slot in WRITING (miss, no wait)");
  CHECK(xnc_ring_begin(rg, 5 + XNC_SLOTS, 0, B, &ex) == NULL, "producer never takes a slot that is WRITING");
  for (int i = 0; i < B; i++) { w->l[i] = 1; w->r[i] = 2; }
  xnc_ring_commit(w, 5);
  CHECK((atomic_load(&rg->slot[5].ctl) & 3) == XNC_SLOT_READY, "WRITING -> READY (release store)");
  CHECK(xnc_ring_begin(rg, 5 + XNC_SLOTS, 5 * B, B, &ex) == NULL, "READY block the mixer still needs is never reclaimed (mixer at its start)");
  CHECK(xnc_ring_take(rg, 4, B, 0, B, l, r) == 0 && xnc_ring_take(rg, 5, B, 64, 64, l, r) == 0, "wrong block, or a block started mid-way, is silence");
  CHECK(xnc_ring_take(rg, 5, B, 0, 64, l, r) == 1 && l[0] == 1 && r[63] == 2 && (atomic_load(&rg->slot[5].ctl) & 3) == XNC_SLOT_READY, "first half read: READY -> READING -> READY (block straddles callbacks)");
  CHECK(xnc_ring_take(rg, 5, B, 64, 64, l, r) == 1 && (atomic_load(&rg->slot[5].ctl) & 3) == XNC_SLOT_EMPTY, "second half read: slot returns to EMPTY");
  w = xnc_ring_begin(rg, 6, 0, B, &ex); xnc_ring_commit(w, 6);
  ex = 0; xnc_slot *re = xnc_ring_begin(rg, 6 + XNC_SLOTS, 7 * B, B, &ex);
  CHECK(re && ex, "a READY block entirely behind the mixer is reclaimed (nobody can wedge the ring)");
  free(rg);

  printf("concurrent producer at full speed vs paced consumer, one line per callback size\n");
  int sizes[] = { 128, 480, 512, 1024, 2048, 4096 };
  for (unsigned i = 0; i < sizeof sizes / sizeof *sizes; i++) {
    printf("  callback %d\n", sizes[i]);
    run_t o = drive(sizes[i], 1.2, 0, 1);
    double pct = 100.0 * (double)o.missed / (double)o.frames;
    CHECK(o.bad == 0 && o.poison_seen == 0, "no torn/recycled sample: %llu accepted samples exact, %llu wrong", (unsigned long long)o.played, (unsigned long long)o.bad);
    CHECK(o.max_read_ns < 2000000, "consumer read bounded: worst call %.1f us for %d frames", o.max_read_ns / 1e3, sizes[i]);
    CHECK(pct < 10.0, "lane covers the callback: %.2f %% not published audio (startup included)", pct);
  }
  printf("  callback 8192 (beyond xnc_ring_max_callback = %u): defined degradation\n", xnc_ring_max_callback(B, 2));
  { run_t o = drive(8192, 1.2, 0, 1);
    CHECK(o.bad == 0 && o.poison_seen == 0 && (double)o.missed / (double)o.frames > 0.9, "all silence, never wrong audio or a wait: %.1f %% missed, %llu bad", 100.0 * (double)o.missed / (double)o.frames, (unsigned long long)o.bad);
    CHECK(o.max_read_ns < 4000000, "consumer still bounded: %.1f us", o.max_read_ns / 1e3); }

  printf("producer frozen while it OWNS a slot (garbage payload, 150 ms), consumer at 480 and unpaced\n");
  { run_t o = drive(480, 1.5, 150, 1);
    CHECK(o.poison_seen == 0 && o.bad == 0, "poison never observed, %llu accepted samples exact", (unsigned long long)o.played);
    CHECK(o.max_read_ns < 2000000, "consumer never waited for the frozen producer: worst call %.1f us", o.max_read_ns / 1e3); }
  { run_t o = drive(128, 12.0, 0, 16);
    CHECK(o.bad == 0 && o.poison_seen == 0 && o.played > 1000, "consumer at 16x real time vs unthrottled producer (max slot churn): %llu exact, %llu wrong", (unsigned long long)o.played, (unsigned long long)o.bad); }
  { run_t o = drive(480, 10.0, 40, 8);
    CHECK(o.bad == 0 && o.poison_seen == 0, "8x consumer + poisoning producer: %llu exact, %llu wrong, %llu poison", (unsigned long long)o.played, (unsigned long long)o.bad, (unsigned long long)o.poison_seen); }

  ramp_test();
  printf(fails ? "%d FAILED\n" : "ring tests passed\n", fails);
  return fails != 0;
}
