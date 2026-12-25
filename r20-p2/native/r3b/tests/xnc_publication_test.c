/*
 * Publication/continuity probe for the lane slot ring.
 * The main thread plays the device: it calls xnc_render() with a callback larger than
 * the lane block, paced at real time. A lane thread publishes blocks concurrently.
 *   - built with -fsanitize=thread it detects unsynchronized payload access
 *   - without TSan it reports how many player frames the mixer had to replace by silence
 * Usage: xnc_publication_test presets.bin [callback_frames] [seconds]
 */
#define _GNU_SOURCE
#include "../xnc.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static float *tab; static int32_t *tc; static int np;
static void load(const char *p) {
  FILE *f = fopen(p, "rb"); uint32_t h[4];
  if (!f || fread(h, 4, 4, f) != 4) { fprintf(stderr, "presets\n"); exit(2); }
  np = (int)h[1]; tc = malloc(np * 4); tab = malloc((size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE * 4);
  if (fread(tc, 4, np, f) != (size_t)np || fread(tab, 4, (size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE, f) != (size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE) exit(2);
  fclose(f);
}
static void add_ns(struct timespec *t, long ns) { t->tv_nsec += ns; while (t->tv_nsec >= 1000000000L) { t->tv_nsec -= 1000000000L; t->tv_sec++; } }

int main(int argc, char **argv) {
  load(argc > 1 ? argv[1] : "presets.bin");
  int cb = argc > 2 ? atoi(argv[2]) : 1024; double secs = argc > 3 ? atof(argv[3]) : 2.0;
  xnc_config c = { .sample_rate = 48000, .block = 128, .lead_blocks = 2, .foundation_enabled = false };
  xnc_engine *e = xnc_create(&c, tab, tc, np);
  if (!e) { fprintf(stderr, "create failed\n"); return 2; }
  xnc_lanes_start(e, 0);
  float *L = calloc(cb, 4), *R = calloc(cb, 4);
  long period = (long)((double)cb * 1e9 / 48000);
  int calls = (int)(secs * 48000 / cb);
  struct timespec next; clock_gettime(CLOCK_MONOTONIC, &next);
  uint32_t tok = 0;
  for (int i = 0; i < calls; i++) {
    if (i % 4 == 0) {  /* keep a sustained voice population so every block is non-silent */
      xnc_cmd cmd = { 0 }; cmd.meta = 1u | (2u << 16); cmd.token = ++tok; cmd.epoch = xnc_epoch(e);
      cmd.born_ns = xnc_now_ns(); cmd.freq = 220.0f + (float)(i % 12) * 20.0f; cmd.peak = 0.3f; cmd.flags = 1;
      xnc_submit(e, &cmd);
    }
    add_ns(&next, period);
    clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &next, NULL);
    xnc_render(e, L, R, cb);
  }
  xnc_lanes_stop(e);
  xnc_stats s; xnc_get_stats(e, &s);
  double miss = 100.0 * (double)s.player_frames_missed / (double)s.frames_mixed;
  printf("{\"callback\":%d,\"frames\":%llu,\"player_missing\":%llu,\"missing_pct\":%.2f,\"blocks\":%llu,\"skips\":%llu}\n", cb,
    (unsigned long long)s.frames_mixed, (unsigned long long)s.player_frames_missed, miss, (unsigned long long)s.player_blocks_published, (unsigned long long)s.player_lane_skips);
  xnc_destroy(e); free(tab); free(tc); free(L); free(R);
  return 0;
}
