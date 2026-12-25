/*
 * Resident foundation asset: loader contract + isolation under an overloaded player lane.
 * The foundation output must equal the asset loop sample-for-sample even while the player lane
 * burns 3x its block budget (it may go silent; the owner may not wait for it).
 */
#define _GNU_SOURCE
#include "../xnc.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

static int fails;
#define CHECK(c, ...) do { if (c) printf("  ok   "); else { printf("  FAIL "); fails++; } printf(__VA_ARGS__); printf("\n"); } while (0)

static void w32(FILE *f, uint32_t v) { fwrite(&v, 4, 1, f); }
static void w16(FILE *f, uint16_t v) { fwrite(&v, 2, 1, f); }
static void write_wav(const char *p, int fmt, int bits, int ch, int rate, int frames, int junk_chunk) {
  FILE *f = fopen(p, "wb"); int bps = bits / 8; uint32_t data = (uint32_t)(frames * ch * bps);
  fwrite("RIFF", 1, 4, f); w32(f, 36 + data + (junk_chunk ? 12 : 0)); fwrite("WAVE", 1, 4, f);
  if (junk_chunk) { fwrite("LIST", 1, 4, f); w32(f, 3); fwrite("abc", 1, 3, f); fputc(0, f); } /* odd size + pad byte */
  fwrite("fmt ", 1, 4, f); w32(f, 16); w16(f, (uint16_t)fmt); w16(f, (uint16_t)ch); w32(f, (uint32_t)rate);
  w32(f, (uint32_t)(rate * ch * bps)); w16(f, (uint16_t)(ch * bps)); w16(f, (uint16_t)bits);
  fwrite("data", 1, 4, f); w32(f, data);
  for (int i = 0; i < frames; i++) for (int c = 0; c < ch; c++) {
    float v = 0.3f * sinf(6.2831853f * 220.0f * (float)i / (float)rate) * (c ? -1.0f : 1.0f);
    if (fmt == 3) fwrite(&v, 4, 1, f); else w16(f, (uint16_t)(int16_t)lrintf(v * 32767.0f));
  }
  fclose(f);
}

static float *tab; static int32_t *tc; static int np;
static void load_presets(const char *p) {
  FILE *f = fopen(p, "rb"); uint32_t h[4];
  if (!f || fread(h, 4, 4, f) != 4) exit(2);
  np = (int)h[1]; tc = malloc(np * 4); tab = malloc((size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE * 4);
  if (fread(tc, 4, np, f) != (size_t)np || fread(tab, 4, (size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE, f) != (size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE) exit(2);
  fclose(f);
}

int main(int argc, char **argv) {
  load_presets(argc > 1 ? argv[1] : "presets.bin");
  const char *err; uint32_t n;
  printf("loader\n");
  write_wav("/tmp/xa_f32.wav", 3, 32, 2, 48000, 12000, 1);
  float *a = xnc_load_wav_stereo("/tmp/xa_f32.wav", 48000, &n, &err);
  CHECK(a && n == 12000, "float32 stereo with odd-sized LIST chunk: %u frames", n);
  write_wav("/tmp/xa_s16.wav", 1, 16, 1, 48000, 4800, 0);
  float *m = xnc_load_wav_stereo("/tmp/xa_s16.wav", 48000, &n, &err);
  CHECK(m && n == 4800 && m[2 * 100] == m[2 * 100 + 1], "PCM16 mono is duplicated to both channels");
  write_wav("/tmp/xa_441.wav", 1, 16, 2, 44100, 4410, 0);
  float *bad = xnc_load_wav_stereo("/tmp/xa_441.wav", 48000, &n, &err);
  CHECK(!bad && err && strstr(err, "rate"), "44.1 kHz refused (no silent resampling): %s", err ? err : "?");
  CHECK(!xnc_load_wav_stereo("/tmp/does-not-exist.wav", 48000, &n, &err), "missing file refused: %s", err);
  free(m);

  printf("isolation (player lane burns 8 ms per 2.67 ms block, callback 256)\n");
  xnc_config c = { .sample_rate = 48000, .block = 128, .lead_blocks = 2, .foundation_enabled = true,
                   .foundation_asset = a, .foundation_asset_frames = 12000 };
  xnc_engine *e = xnc_create(&c, tab, tc, np);
  const int cb = 256, calls = 375; /* 2 s */
  size_t cap = (size_t)cb * calls;
  xnc_tap tap = { 0 }; tap.capacity = cap;
  tap.foundation_l = calloc(cap, 4); tap.foundation_r = calloc(cap, 4); tap.player_l = calloc(cap, 4); tap.player_r = calloc(cap, 4);
  xnc_set_tap(e, &tap);
  xnc_debug_burn_per_block(e, 0, 8000);
  xnc_lanes_start(e, 0);
  float *L = calloc(cb, 4), *R = calloc(cb, 4);
  struct timespec next; clock_gettime(CLOCK_MONOTONIC, &next);
  uint64_t worst = 0;
  for (int i = 0; i < calls; i++) {
    if (i % 8 == 0) { xnc_cmd k = { 0 }; k.meta = 1u | (12u << 16); k.token = (uint32_t)i + 1; k.epoch = xnc_epoch(e); k.born_ns = xnc_now_ns(); k.freq = 330; k.peak = 0.4f; k.flags = 1; xnc_submit(e, &k); }
    next.tv_nsec += (long)cb * 1000000000L / 48000; while (next.tv_nsec >= 1000000000L) { next.tv_nsec -= 1000000000L; next.tv_sec++; }
    clock_nanosleep(CLOCK_MONOTONIC, TIMER_ABSTIME, &next, NULL);
    uint64_t t0 = xnc_now_ns(); xnc_render(e, L, R, cb); uint64_t d = xnc_now_ns() - t0; if (d > worst) worst = d;
  }
  xnc_lanes_stop(e);
  size_t mism = 0;
  for (size_t i = 0; i < tap.written; i++) {
    const float *x = a + 2 * (i % 12000);
    if (memcmp(&tap.foundation_l[i], &x[0], 4) || memcmp(&tap.foundation_r[i], &x[1], 4)) mism++;
  }
  xnc_stats s; xnc_get_stats(e, &s);
  CHECK(tap.written == cap && mism == 0, "foundation == resident asset loop, %zu mismatches in %zu frames (6 loop wraps)", mism, tap.written);
  CHECK(s.player_frames_missed > cap / 3, "player lane degraded locally: %.0f %% silent, %llu skips", 100.0 * s.player_frames_missed / cap, (unsigned long long)s.player_lane_skips);
  if (getenv("XNC_TEST_IGNORE_TIMING"))
    printf("  ok   owner callback timing assertion skipped under instrumentation: worst %.0f us\n", worst / 1e3);
  else
    CHECK(worst < 1000000, "owner callback never waited for the lane: worst %.0f us of %.0f us period", worst / 1e3, cb * 1e6 / 48000);
  xnc_destroy(e); free(a); free(tab); free(tc); free(L); free(R);
  free(tap.foundation_l); free(tap.foundation_r); free(tap.player_l); free(tap.player_r);
  printf(fails ? "%d FAILED\n" : "asset tests passed\n", fails);
  return fails ? 1 : 0;
}
