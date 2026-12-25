/* Synthetic PipeWire clock sequences against the exact continuity code used by the backend. */
#include "../xnc_timing.h"
#include <stdio.h>
static int fails;
#define CHECK(c, ...) do { if (c) printf("  ok   "); else { printf("  FAIL "); fails++; } printf(__VA_ARGS__); printf("\n"); } while (0)
#define SR 48000u
#define P128 2666667ull /* ns per 128 frames */
typedef struct { uint64_t late, skipped, resets; } sum_t;
static void feed(xnc_timing *t, sum_t *s, uint64_t t0, uint64_t ticks, uint32_t rate) {
  xnc_timing_delta d = xnc_timing_observe(t, t0, 128, ticks, rate, SR);
  s->late += d.late; s->skipped += d.skipped_cycles; s->resets += d.resets;
}
int main(void) {
  xnc_timing t = { 0 }; sum_t s = { 0 };
  for (int i = 0; i < 100; i++) feed(&t, &s, 1000000000ull + i * P128, 5000 + (uint64_t)i * 128, SR);
  CHECK(s.late == 0 && s.skipped == 0 && s.resets == 0, "100 regular cycles: late %llu skipped %llu resets %llu", (unsigned long long)s.late, (unsigned long long)s.skipped, (unsigned long long)s.resets);

  t = (xnc_timing){ 0 }; s = (sum_t){ 0 };
  feed(&t, &s, 0 + 10 * P128, 0, SR); feed(&t, &s, 10 * P128 + 3 * P128, 3 * 128, SR); /* two cycles missed */
  CHECK(s.skipped == 2 && s.late == 1 && s.resets == 0, "genuine 2-cycle miss in normal operation: skipped %llu late %llu", (unsigned long long)s.skipped, (unsigned long long)s.late);

  /* invalid position for 3 s (paused driver, no io_position), then valid again */
  t = (xnc_timing){ 0 }; s = (sum_t){ 0 };
  feed(&t, &s, 1000000000ull, 1000, SR);
  xnc_timing_invalidate(&t);                                       /* backend: pos == NULL / state change */
  feed(&t, &s, 4000000000ull, 1000 + 3 * SR, SR);                  /* recovery: must only re-anchor */
  feed(&t, &s, 4000000000ull + P128, 1000 + 3 * SR + 128, SR);
  CHECK(s.skipped == 0 && s.late == 0 && s.resets == 0, "recovery after 3 s without position: no false giant skip/late (%llu/%llu)", (unsigned long long)s.skipped, (unsigned long long)s.late);

  /* same 3-s hole WITHOUT invalidate (e.g. suspend not reported): classified as reset, not 1125 cycles */
  t = (xnc_timing){ 0 }; s = (sum_t){ 0 };
  feed(&t, &s, 1000000000ull, 1000, SR); feed(&t, &s, 4000000000ull, 1000 + 3 * SR, SR);
  CHECK(s.resets == 1 && s.skipped == 0, "unreported 3-s jump: 1 reset, 0 skipped cycles (was ~1125 before)");

  t = (xnc_timing){ 0 }; s = (sum_t){ 0 };
  feed(&t, &s, P128, 10000, SR); feed(&t, &s, 2 * P128, 500, SR);  /* position backwards: driver change */
  feed(&t, &s, 3 * P128, 628, SR);
  CHECK(s.resets == 1 && s.skipped == 0, "backwards position: reset, then clean re-anchor");

  t = (xnc_timing){ 0 }; s = (sum_t){ 0 };
  feed(&t, &s, P128, 1000, SR); feed(&t, &s, 2 * P128, 1128, 44100);
  CHECK(s.resets == 1 && s.skipped == 0, "rate change 48k -> 44.1k: reset, no cycle arithmetic across clocks");
  printf(fails ? "%d FAILED\n" : "timing tests passed\n", fails);
  return fails != 0;
}
