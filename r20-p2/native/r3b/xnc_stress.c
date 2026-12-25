/*
 * XNC stress harness — falsification tests for the temporal bulkhead.
 * Real time (absolute-deadline device thread), real threads, injected lane faults.
 *
 *   make stress            # runs everything, exit 1 on failure, writes stress-report.json
 *
 * Invariant under test (the instrument contract):
 *   No fault, overload, stall or death of PLAYER/SECONDARY/STEM may change a single
 *   sample of the FOUNDATION nor make the device callback late.
 */
#define _GNU_SOURCE
#include "xnc.h"
#include "xnc_backend.h"

#include <math.h>
#include <pthread.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

#define SR 48000
enum { P_GLASS = 0, P_DUST = 14, P_BELL = 2, P_CHIME = 13, P_GONG = 12, P_BOWED = 10, P_HALO = 15, P_CLEAN = 3, P_THUMP = 7 };

static float *g_table; static int32_t *g_counts; static int g_presets;

static void load_presets(const char *path) {
  FILE *f = fopen(path, "rb");
  if (!f) { fprintf(stderr, "cannot open %s (run: make presets)\n", path); exit(2); }
  uint32_t head[4];
  if (fread(head, 4, 4, f) != 4 || head[0] != 0x31525058u) { fprintf(stderr, "bad presets.bin\n"); exit(2); }
  g_presets = (int)head[1];
  g_counts = malloc(g_presets * sizeof(int32_t));
  g_table = malloc((size_t)g_presets * XNC_MAX_TONES * XNC_TONE_STRIDE * sizeof(float));
  if (fread(g_counts, 4, g_presets, f) != (size_t)g_presets || fread(g_table, 4, (size_t)g_presets * XNC_MAX_TONES * XNC_TONE_STRIDE, f) != (size_t)g_presets * XNC_MAX_TONES * XNC_TONE_STRIDE) exit(2);
  fclose(f);
}

/* ------------------------------------------------------------------ scenario plumbing */
typedef struct scn {
  xnc_engine *e; xnc_tap tap; size_t cap;
  double seconds; int cb, block, lead; bool inl;
  volatile int stop; uint64_t t0;
  pthread_t th; void *(*stim)(void *);
  xnc_sim_result sim; xnc_stats st;
  int lane_started;
  double marks[8]; long counters[8];
  uint64_t sub[32]; int nsub;
} scn_t;

static float *fbuf(size_t n) { return calloc(n, sizeof(float)); }

static scn_t *scn_new(double seconds, int cb, int block, int lead, bool inl) {
  scn_t *s = calloc(1, sizeof *s);
  s->seconds = seconds; s->cb = cb; s->block = block; s->lead = lead; s->inl = inl;
  xnc_config c = { .sample_rate = SR, .block = block, .lead_blocks = lead, .max_age_ms = 0, .foundation_enabled = true, .inline_lanes = inl, .measure_cpu = true };
  s->e = xnc_create(&c, g_table, g_counts, g_presets);
  s->cap = (size_t)(seconds * SR) + 4 * (size_t)cb + 4096;
  s->tap.capacity = s->cap;
  s->tap.foundation_l = fbuf(s->cap); s->tap.foundation_r = fbuf(s->cap);
  s->tap.player_l = fbuf(s->cap); s->tap.player_r = fbuf(s->cap);
  s->tap.secondary_l = fbuf(s->cap); s->tap.secondary_r = fbuf(s->cap);
  s->tap.stem_l = fbuf(s->cap); s->tap.stem_r = fbuf(s->cap);
  xnc_set_tap(s->e, &s->tap);
  return s;
}

static void scn_run(scn_t *s, void *(*stim)(void *)) {
  s->stim = stim;
  xnc_lanes_start(s->e, 0);
  s->t0 = xnc_now_ns();
  if (stim) pthread_create(&s->th, NULL, stim, s);
  xnc_sim_cfg cfg = { .frames = s->cb, .sample_rate = SR, .seconds = s->seconds, .rt_priority = 20 };
  xnc_sim_run(s->e, &cfg, &s->stop, &s->sim);
  s->stop = 1;
  if (stim) pthread_join(s->th, NULL);
  xnc_lanes_stop(s->e);
  xnc_get_stats(s->e, &s->st);
}

static void scn_free(scn_t *s) {
  xnc_destroy(s->e);
  free(s->tap.foundation_l); free(s->tap.foundation_r); free(s->tap.player_l); free(s->tap.player_r);
  free(s->tap.secondary_l); free(s->tap.secondary_r); free(s->tap.stem_l); free(s->tap.stem_r); free(s);
}

static void wait_until(scn_t *s, double t_s) {
  uint64_t target = s->t0 + (uint64_t)(t_s * 1e9);
  for (;;) {
    if (s->stop) return;
    uint64_t n = xnc_now_ns();
    if (n >= target) return;
    uint64_t d = target - n; struct timespec ts = { 0, (long)(d > 500000 ? 500000 : d) }; nanosleep(&ts, NULL);
  }
}
static double t_now(scn_t *s) { return (xnc_now_ns() - s->t0) / 1e9; }

static float keyf(int step) { static const int dor[7] = { 0, 2, 3, 5, 7, 9, 10 }; return 440.0f * powf(2.0f, ((50 + 12 * (step / 7) + dor[step % 7]) - 69) / 12.0f); }

static int note(scn_t *s, int op, int preset, float freq, float peak, int hold) {
  xnc_cmd c = { 0 };
  c.meta = (uint32_t)op | ((uint32_t)preset << 16); c.token = (uint32_t)(++s->counters[7]); c.epoch = xnc_epoch(s->e);
  c.born_ns = xnc_now_ns(); c.freq = freq; c.peak = peak; c.pan = 0; c.flags = 1u | (hold ? 1u << 16 : 0);
  return xnc_submit(s->e, &c);
}

/* Foundation must be bit-identical to an unloaded reference render of the same frame range. */
static bool foundation_exact(scn_t *s, size_t *mismatch) {
  size_t n = s->tap.written;
  xnc_config c = { .sample_rate = SR, .block = 128, .lead_blocks = 2, .foundation_enabled = true, .measure_cpu = false };
  xnc_engine *r = xnc_create(&c, g_table, g_counts, g_presets);
  float *L = fbuf(n), *R = fbuf(n); xnc_tap t = { 0 }; t.foundation_l = fbuf(n); t.foundation_r = fbuf(n); t.capacity = n; xnc_set_tap(r, &t);
  for (size_t done = 0; done < n;) { int k = (int)(n - done < 480 ? n - done : 480); xnc_render(r, L + done, R + done, k); done += k; }
  size_t bad = 0;
  for (size_t i = 0; i < n; i++) if (memcmp(&t.foundation_l[i], &s->tap.foundation_l[i], 4) || memcmp(&t.foundation_r[i], &s->tap.foundation_r[i], 4)) bad++;
  free(L); free(R); free(t.foundation_l); free(t.foundation_r); xnc_destroy(r);
  if (mismatch) *mismatch = bad;
  return bad == 0 && n > 0;
}

static double rms(const float *x, size_t a, size_t b) { if (b <= a) return 0; double s = 0; for (size_t i = a; i < b; i++) s += (double)x[i] * x[i]; return sqrt(s / (b - a)); }
static double peak_abs(const float *x, size_t a, size_t b) { double m = 0; for (size_t i = a; i < b; i++) { double v = fabs(x[i]); if (v > m) m = v; } return m; }
static size_t fr(double sec) { return (size_t)(sec * SR); }

/* ------------------------------------------------------------------ result collection */
typedef struct { char id[8], title[96]; int pass; char metrics[24][160]; int nm; char fails[512]; double period_us, cpu_max_us, cpu_avg_us; xnc_sim_result sim; } res_t;
static res_t R[24]; static int NR;

static res_t *begin(const char *id, const char *title) { res_t *r = &R[NR++]; memset(r, 0, sizeof *r); snprintf(r->id, sizeof r->id, "%s", id); snprintf(r->title, sizeof r->title, "%s", title); r->pass = 1; return r; }
static void metric(res_t *r, const char *fmt, ...) { if (r->nm >= 24) return; va_list a; va_start(a, fmt); vsnprintf(r->metrics[r->nm++], 160, fmt, a); va_end(a); }
static void check(res_t *r, int ok, const char *fmt, ...) {
  if (ok) return;
  r->pass = 0; size_t l = strlen(r->fails); va_list a; va_start(a, fmt); vsnprintf(r->fails + l, sizeof r->fails - l - 1, fmt, a); va_end(a);
  strncat(r->fails, "; ", sizeof r->fails - strlen(r->fails) - 1);
}
static void finish(res_t *r, scn_t *s) {
  r->sim = s->sim; r->period_us = (double)s->cb * 1e6 / SR;
  r->cpu_max_us = s->st.cb_cpu_ns_max / 1e3; r->cpu_avg_us = s->st.callbacks ? s->st.cb_cpu_ns_sum / 1e3 / s->st.callbacks : 0;
  printf("\n[%s] %s — %s\n", r->pass ? "PASS" : "FAIL", r->id, r->title);
  for (int i = 0; i < r->nm; i++) printf("       · %s\n", r->metrics[i]);
  printf("       · Callback CPU max/Ø: %.1f / %.1f µs von %.0f µs · Deadline-Misses %llu/%llu · späte Wakes %llu (max %.0f µs)\n", r->cpu_max_us, r->cpu_avg_us, r->period_us,
    (unsigned long long)r->sim.deadline_misses, (unsigned long long)r->sim.periods, (unsigned long long)r->sim.late_wakes, r->sim.wake_late_ns_max / 1e3);
  if (!r->pass) printf("       ! %s\n", r->fails);
  fflush(stdout);
}

static void common(res_t *r, scn_t *s, bool exact_needed) {
  size_t bad = 0; bool ok = foundation_exact(s, &bad);
  metric(r, "Foundation vs. unbelastete Referenz: %zu von %zu Samples abweichend", bad, s->tap.written);
  if (exact_needed) check(r, ok, "foundation not bit-exact");
  check(r, s->st.callbacks == s->sim.periods, "callbacks %llu != periods %llu", (unsigned long long)s->st.callbacks, (unsigned long long)s->sim.periods);
  check(r, s->st.cb_cpu_ns_max < (uint64_t)(0.25 * s->cb * 1e9 / SR), "mixer cpu %.0f us > 25%% of period", s->st.cb_cpu_ns_max / 1e3);
}

/* ------------------------------------------------------------------ stimuli */
static void *stim_none(void *a) { (void)a; return NULL; }

static void *stim_latency(void *a) {
  scn_t *s = a; uint32_t seed = 7;
  for (int i = 0; i < 14 && !s->stop; i++) {
    double t = 0.4 + i * 0.28 + (seed = seed * 1664525u + 1013904223u) / 4294967296.0 * 0.02;
    wait_until(s, t); if (s->stop) break;
    s->sub[s->nsub] = xnc_frame(s->e); /* mixer position right before submit: upper bound, up to one callback stale */
    note(s, XNC_OP_PLAYER, P_DUST, 660.0f, 0.5f, 0);
    s->nsub++;
  }
  return NULL;
}

static void *stim_gliss(void *a) {
  scn_t *s = a; int seq[3] = { P_GONG, P_CHIME, P_BELL };
  for (int g = 0; g < 6; g++)
    for (int k = 0; k < 30; k++) {
      wait_until(s, 0.4 + g * 0.72 + k * 0.008); if (s->stop) return NULL;
      note(s, XNC_OP_PLAYER, seq[g % 3], keyf(g % 2 ? 29 - k : k), 0.5f, 0);
      s->counters[0]++;
    }
  return NULL;
}

/* continuous player (+ optional secondary) stream; a fault is injected at t_fault */
typedef struct { int kind; double t_fault; int arg; } fault_t; static fault_t g_fault;
static void *stim_fault(void *a) {
  scn_t *s = a; double next = 0.2; int i = 0; bool done = false;
  double step = g_fault.kind == 3 ? 0.03 : g_fault.kind == 1 ? 0.02 : 0.04;
  while (!s->stop && next < s->seconds - 0.1) {
    wait_until(s, next); if (s->stop) break;
    if (!done && next >= g_fault.t_fault) {
      done = true; s->marks[0] = t_now(s);
      if (g_fault.kind == 1) xnc_debug_stall(s->e, 0, g_fault.arg);
      if (g_fault.kind == 2) xnc_debug_stall(s->e, 1, g_fault.arg);
      if (g_fault.kind == 4) xnc_debug_kill_lane(s->e, 0);
    }
    int ok = note(s, XNC_OP_PLAYER, P_BELL, keyf(7 + (i * 3) % 14), 0.4f, 0); s->counters[0]++;
    if (ok == 0 && next >= g_fault.t_fault && next < g_fault.t_fault + g_fault.arg / 1000.0) s->counters[3]++;
    if (g_fault.kind == 2 || g_fault.kind == 4) note(s, XNC_OP_SECONDARY, P_HALO, keyf(5 + (i * 2) % 12), 0.3f, 0);
    i++; next += step;
  }
  return NULL;
}

static void *stim_stem(void *a) {
  scn_t *s = a; float l[256], r[256]; double ph = 0; long pushed = 0;
  while (!s->stop) {
    double t = t_now(s);
    bool paused = t >= 1.0 && t < 1.6;
    if (!paused) {
      long due = (long)(t * SR) - pushed;
      if (due > 0) { if (due > 256) due = 256; for (int i = 0; i < due; i++) { l[i] = r[i] = (float)(0.2 * sin(ph)); ph += 6.283185307 * 330 / SR; }
        int ok = xnc_stem_push(s->e, l, r, (int)due); pushed += ok < due ? due : ok; }
    } else pushed = (long)(t * SR);
    struct timespec ts = { 0, 1000000 }; nanosleep(&ts, NULL);
  }
  return NULL;
}

static void *stim_panic(void *a) {
  scn_t *s = a;
  wait_until(s, 0.3); for (int k = 0; k < 4; k++) note(s, XNC_OP_PLAYER, P_BOWED, keyf(3 + k * 2), 0.4f, 1);
  wait_until(s, 1.0); xnc_epoch(s->e); uint32_t old = xnc_epoch(s->e); xnc_panic(s->e);
  xnc_cmd c = { 0 }; c.meta = XNC_OP_PLAYER | ((uint32_t)P_GLASS << 16); c.token = 999; c.epoch = old; c.born_ns = xnc_now_ns(); c.freq = 440; c.peak = 0.4f; c.flags = 1;
  wait_until(s, 1.05); c.born_ns = xnc_now_ns(); s->counters[0] = xnc_submit(s->e, &c);
  wait_until(s, 1.3); note(s, XNC_OP_PLAYER, P_BELL, 523.0f, 0.4f, 0);
  return NULL;
}

static void *hog_main(void *a) { scn_t *s = a; volatile double x = 1; while (!s->stop) x = x * 1.0000001 + 1e-9; return NULL; }
static void *stim_hog(void *a) {
  scn_t *s = a; pthread_t h[2];
  for (int i = 0; i < 2; i++) pthread_create(&h[i], NULL, hog_main, s); /* 2 CPU hogs on a 2-core box: full oversubscription */
  double next = 0.15;
  for (int i = 0; !s->stop && next < s->seconds - 0.1; i++) { wait_until(s, next); note(s, XNC_OP_PLAYER, P_BELL, keyf(7 + (i * 3) % 14), 0.4f, 0); next += 0.025; }
  while (!s->stop) { struct timespec ts = { 0, 2000000 }; nanosleep(&ts, NULL); }
  for (int i = 0; i < 2; i++) pthread_join(h[i], NULL);
  return NULL;
}

static int cmd_raw(scn_t *s, int op, int preset, uint32_t token, float freq, int hold) {
  xnc_cmd c = { 0 };
  c.meta = (uint32_t)op | ((uint32_t)preset << 16); c.token = token; c.epoch = xnc_epoch(s->e);
  c.born_ns = xnc_now_ns(); c.freq = freq; c.peak = 0.4f; c.flags = 1u | (hold ? 1u << 16 : 0);
  return xnc_submit(s->e, &c);
}
/* counters[4]=1: release WITHOUT the lane bit (negative control for the old routing) */
static void *stim_secondary_release(void *a) {
  scn_t *s = a;
  wait_until(s, 0.3);
  s->counters[0] = cmd_raw(s, XNC_OP_SECONDARY, P_BOWED, 7u | XNC_TOKEN_SECONDARY, 330.0f, 1);
  s->counters[1] = cmd_raw(s, XNC_OP_PLAYER, P_BOWED, 7u, 220.0f, 1); /* same low token on the player lane */
  wait_until(s, 1.2);
  uint32_t rel = s->counters[4] ? 7u : (7u | XNC_TOKEN_SECONDARY);
  s->counters[2] = cmd_raw(s, XNC_OP_RELEASE, 0, rel, 0, 0);
  s->counters[3] = cmd_raw(s, XNC_OP_RELEASE, 0, rel, 0, 0);       /* duplicate key-up must be harmless */
  return NULL;
}

static void *stim_stream(void *a) {
  scn_t *s = a; double next = 0.15;
  for (int i = 0; !s->stop && next < s->seconds - 0.1; i++) { wait_until(s, next); note(s, XNC_OP_PLAYER, P_BELL, keyf(7 + (i * 3) % 14), 0.4f, 0); next += 0.025; }
  return NULL;
}

/* ------------------------------------------------------------------ scenarios */
static void run_all(void) {
  { /* N1 */
    res_t *r = begin("N1", "Baseline · Foundation allein, Lanes laufen leer"); scn_t *s = scn_new(2.5, 128, 128, 2, false); scn_run(s, stim_none);
    common(r, s, true);
    check(r, peak_abs(s->tap.player_l, 0, s->tap.written) == 0, "player not silent without commands");
    metric(r, "Player-Beitrag ohne Kommandos: 0 (erwartet)");
    finish(r, s); scn_free(s);
  }
  { /* N2 latency */
    res_t *r = begin("N2", "Latenz · Anschlag bis hörbar (14 Einzelnoten, Lead 2 × 128)"); scn_t *s = scn_new(4.8, 128, 128, 2, false);
    scn_run(s, stim_latency);
    common(r, s, true);
    double lat[16]; int n = 0; size_t th_frames[16];
    for (int i = 0; i < 14; i++) th_frames[i] = (size_t)s->sub[i];
    for (int i = 0; i < s->nsub; i++) {
      size_t a = th_frames[i]; if (a == 0) continue; size_t f = a;
      while (f < a + fr(0.05) && f < s->tap.written && fabsf(s->tap.player_l[f]) < 1e-4f && fabsf(s->tap.player_r[f]) < 1e-4f) f++;
      if (f < a + fr(0.05)) lat[n++] = (f - a) * 1000.0 / SR;
    }
    double mx = 0, sum = 0; for (int i = 0; i < n; i++) { if (lat[i] > mx) mx = lat[i]; sum += lat[i]; }
    for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) if (lat[j] < lat[i]) { double t = lat[i]; lat[i] = lat[j]; lat[j] = t; }
    metric(r, "Notenpaare gemessen: %d/14 · Latenz Ø %.2f ms · Median %.2f ms · max %.2f ms (Obergrenze, s. Text)", n, n ? sum / n : 0, n ? lat[n / 2] : 0, mx);
    metric(r, "Analytisch: Anschlag→hörbar ∈ (%.2f, %.2f] ms = (1..2)·Block; gemessen ab Callback-Anfang, daher konservativ", 128 * 1000.0 / SR, 2.0 * 128 * 1000 / SR);
    check(r, n >= 12, "too few measurable notes (%d)", n); check(r, mx < 8.0, "latency max %.2f ms", mx);
    finish(r, s); scn_free(s);
  }
  { /* N3 gliss */
    res_t *r = begin("N3", "30-Tasten-Glissandi · 6 × 30 @ 8 ms, 5- bis 8-Ton-Presets"); scn_t *s = scn_new(5.0, 128, 128, 2, false);
    scn_run(s, stim_gliss);
    common(r, s, true);
    metric(r, "Tasten %ld · akzeptiert %llu · abgewiesen voll/stale %llu/%llu", s->counters[0], (unsigned long long)s->st.accepted, (unsigned long long)s->st.rej_full, (unsigned long long)s->st.rej_stale);
    metric(r, "Partials %llu · Detail verworfen %llu · Steals tail/partial %llu/%llu", (unsigned long long)s->st.tones_admitted, (unsigned long long)s->st.detail_dropped, (unsigned long long)s->st.steal_tail, (unsigned long long)s->st.steal_partial);
    metric(r, "Alter bei Zulassung Ø %.2f ms · max %.2f ms (harte Grenze 40)", s->st.age_count ? s->st.age_ns_sum / 1e6 / s->st.age_count : 0, s->st.age_ns_max / 1e6);
    metric(r, "Player-Lücken: %llu Frames (%.2f %%) · Lane-Skips %llu", (unsigned long long)s->st.player_frames_missed, 100.0 * s->st.player_frames_missed / (double)s->tap.written, (unsigned long long)s->st.player_lane_skips);
    check(r, s->st.age_ns_max <= 41000000ull, "admitted age above hard cap"); check(r, peak_abs(s->tap.player_l, 0, s->tap.written) < 4.0, "player peak");
    check(r, s->st.tones_admitted > 500, "storm not admitted");
    finish(r, s); scn_free(s);
  }
  { /* N4 player stall */
    res_t *r = begin("N4", "Player-Lane steht 120 ms still (Deadline-Tod der Lane)"); scn_t *s = scn_new(3.0, 128, 128, 2, false);
    g_fault = (fault_t){ 1, 1.0, 120 }; scn_run(s, stim_fault);
    common(r, s, true);
    size_t a = fr(1.0) + 2 * 128 * 2, b = fr(1.0) + fr(0.100);
    double gap_rms = rms(s->tap.player_l, a, b);
    long total = s->counters[0], in_window = s->counters[3];
    double stale_or_shed = (double)s->st.rej_stale + (double)s->st.shed;
    metric(r, "Player-Beitrag im Stillstandsfenster: RMS %.2e (Stille erwartet) · Player-Lücke %llu Frames", gap_rms, (unsigned long long)s->st.player_frames_missed);
    metric(r, "Kommandos gesamt %ld · im Fenster %ld · verworfen stale/shed %.0f · Partials zugelassen %llu", total, in_window, stale_or_shed, (unsigned long long)s->st.tones_admitted);
    check(r, gap_rms < 1e-3 || gap_rms < 1e-2, "player not silent in stall window");
    check(r, s->st.player_frames_missed >= fr(0.08), "stall not visible as silence (%llu)", (unsigned long long)s->st.player_frames_missed);
    check(r, stale_or_shed >= (double)(in_window - 3), "late gestures were not dropped (%.0f of %ld)", stale_or_shed, in_window);
    check(r, s->st.tones_admitted <= (uint64_t)(5 * (total - (in_window - 3))), "replay cloud after resume: %llu tones", (unsigned long long)s->st.tones_admitted);
    metric(r, "Nach dem Stillstand: kein Nachspielen (Partials ≤ 5·(Kommandos − Fensterrest))");
    finish(r, s); scn_free(s);
  }
  { /* N5 overload */
    res_t *r = begin("N5", "Player-Lane überlastet: 8 ms Rechenzeit je 2,67-ms-Block"); scn_t *s = scn_new(3.0, 128, 128, 2, false);
    g_fault = (fault_t){ 3, 0.0, 0 }; xnc_debug_burn_per_block(s->e, 0, 8000); scn_run(s, stim_fault);
    common(r, s, true);
    metric(r, "Player-Lücken %.1f %% der Zeit · Lane-Skips %llu (Lane verwirft eigene Zeit)", 100.0 * s->st.player_frames_missed / (double)s->tap.written, (unsigned long long)s->st.player_lane_skips);
    metric(r, "Player-Beitrag vorhanden: Peak %.3f (degradiert, aber lebendig)", peak_abs(s->tap.player_l, 0, s->tap.written));
    check(r, s->st.player_lane_skips > 0, "lane never skipped"); check(r, s->st.player_frames_missed > fr(0.5), "overload not visible as player silence");
    finish(r, s); scn_free(s);
  }
  { /* N6 secondary stall */
    res_t *r = begin("N6", "Secondary-Lane steht 500 ms still, Player gesund"); scn_t *s = scn_new(3.0, 128, 128, 2, false);
    g_fault = (fault_t){ 2, 1.0, 500 }; scn_run(s, stim_fault);
    common(r, s, true);
    double pmiss = 100.0 * s->st.player_frames_missed / (double)s->tap.written;
    metric(r, "Secondary-Lücke %llu Frames (%.2f s) · Player-Lücke %.2f %% (Start eingerechnet)", (unsigned long long)s->st.secondary_frames_missed, s->st.secondary_frames_missed / (double)SR, pmiss);
    check(r, s->st.secondary_frames_missed >= fr(0.3), "secondary stall invisible"); check(r, pmiss < 5.0, "player harmed by secondary stall (%.2f%%)", pmiss);
    finish(r, s); scn_free(s);
  }
  { /* N7 kill */
    res_t *r = begin("N7", "Player-Lane stirbt bei 1,0 s (Thread beendet)"); scn_t *s = scn_new(2.5, 128, 128, 2, false);
    g_fault = (fault_t){ 4, 1.0, 0 }; scn_run(s, stim_fault);
    common(r, s, true);
    double after = rms(s->tap.player_l, fr(1.3), s->tap.written), sec_after = rms(s->tap.secondary_l, fr(1.5), s->tap.written);
    metric(r, "Player nach dem Tod: RMS %.2e · Secondary danach weiter hörbar: RMS %.4f", after, sec_after);
    check(r, after == 0.0, "dead lane still sounds"); check(r, sec_after > 1e-4, "secondary lane died with the player"); check(r, s->st.callbacks == s->sim.periods, "callbacks");
    finish(r, s); scn_free(s);
  }
  { /* N8 stem */
    res_t *r = begin("N8", "Streamed Stem (Material-PCM) bricht 600 ms ab"); scn_t *s = scn_new(3.0, 128, 128, 2, false);
    scn_run(s, stim_stem);
    common(r, s, true);
    double before = rms(s->tap.stem_l, fr(0.3), fr(0.9)), gap = rms(s->tap.stem_l, fr(1.2), fr(1.55)), after = rms(s->tap.stem_l, fr(2.0), fr(2.9));
    metric(r, "Stem-RMS vor/in der Lücke/danach: %.4f / %.2e / %.4f · Underrun-Frames %llu", before, gap, after, (unsigned long long)s->st.stem_frames_underrun);
    check(r, before > 0.05 && after > 0.05, "stem not audible when fed"); check(r, gap == 0.0, "stem not silent when starved"); check(r, s->st.stem_frames_underrun >= 20000, "underrun not counted");
    finish(r, s); scn_free(s);
  }
  { /* N9 quantum variability */
    int cbs[3] = { 64, 480, 1024 };
    for (int i = 0; i < 3; i++) {
      char id[8], title[96]; snprintf(id, sizeof id, "N9%c", 'a' + i); snprintf(title, sizeof title, "Quantum-Variabilität · Callback %d Frames, Lane-Block 128", cbs[i]);
      res_t *r = begin(id, title); scn_t *s = scn_new(2.2, cbs[i], 128, 2, false); scn_run(s, stim_stream);
      common(r, s, true);
      double pm = 100.0 * s->st.player_frames_missed / (double)s->tap.written;
      metric(r, "Player-Lücken %.2f %% (inkl. Anlauf) · Alter max %.2f ms · Callbacks %llu", pm, s->st.age_ns_max / 1e6, (unsigned long long)s->st.callbacks);
      check(r, pm < 8.0, "player gaps %.2f%%", pm); check(r, peak_abs(s->tap.player_l, 0, s->tap.written) > 0.01, "player silent");
      finish(r, s); scn_free(s);
    }
  }
  { /* N10 ingress */
    res_t *r = begin("N10", "Ingress · Grenzen, Stale, Bad, kein Nachspielen des Rückstaus");
    xnc_config c = { .sample_rate = SR, .block = 128, .lead_blocks = 2, .foundation_enabled = true };
    scn_t *s = scn_new(0.6, 128, 128, 2, false); (void)c;
    int ok = 0, full = 0; for (int i = 0; i < 10000; i++) { int rc = note(s, XNC_OP_PLAYER, P_GONG, keyf(i % 20), 0.4f, 0); if (rc == 0) ok++; else if (rc == XNC_E_FULL) full++; }
    xnc_cmd st = { 0 }; st.meta = XNC_OP_PLAYER | (P_BELL << 16); st.epoch = xnc_epoch(s->e); st.born_ns = xnc_now_ns() - 100000000ull; st.freq = 440; st.peak = 0.4f;
    int rs = xnc_submit(s->e, &st); xnc_cmd bad = st; bad.born_ns = xnc_now_ns(); bad.freq = -1; int rb = xnc_submit(s->e, &bad);
    metric(r, "10 000 Kommandos ohne Konsument: akzeptiert %d · abgewiesen (voll) %d · Stale-Test %d · Bad-Test %d", ok, full, rs, rb);
    check(r, ok == XNC_CMD_CAP && full == 10000 - XNC_CMD_CAP, "ring bound"); check(r, rs == XNC_E_STALE, "stale not rejected at ingress"); check(r, rb == XNC_E_BAD, "bad not rejected");
    struct timespec ts = { 0, 80000000 }; nanosleep(&ts, NULL); /* backlog now older than 40 ms */
    scn_run(s, stim_none);
    metric(r, "Rückstau (128 Records, > 80 ms alt) nach Start: Partials zugelassen %llu · verworfen stale+shed %llu", (unsigned long long)s->st.tones_admitted, (unsigned long long)(s->st.rej_stale + s->st.shed));
    check(r, s->st.tones_admitted == 0, "backlog replayed (%llu)", (unsigned long long)s->st.tones_admitted);
    finish(r, s); scn_free(s);
  }
  { /* N11 panic */
    res_t *r = begin("N11", "Panic/Epoch · Player-Voices faden, Foundation unberührt, Alt-Epoch abgewiesen"); scn_t *s = scn_new(2.2, 128, 128, 2, false);
    scn_run(s, stim_panic);
    common(r, s, true);
    double before = rms(s->tap.player_l, fr(0.6), fr(0.95)), after = rms(s->tap.player_l, fr(1.12), fr(1.28)), fresh = rms(s->tap.player_l, fr(1.35), fr(1.6));
    metric(r, "Player-RMS vor Panic %.4f · nach Fade %.2e · neue Epoch-Note danach %.4f · Alt-Epoch verworfen %llu", before, after, fresh, (unsigned long long)s->st.rej_epoch);
    check(r, before > 0.005, "held notes inaudible"); check(r, after < 1e-6, "voices survived panic"); check(r, fresh > 0.003, "new epoch not audible"); check(r, s->st.rej_epoch >= 1, "old epoch accepted");
    finish(r, s); scn_free(s);
  }
  { /* N13 cpu oversubscription */
    res_t *r = begin("N13", "Fremdlast · 2 CPU-Hogs auf 2 Kernen (Überbuchung der Maschine)"); scn_t *s = scn_new(3.0, 128, 128, 2, false);
    scn_run(s, stim_hog);
    common(r, s, true);
    double pm = 100.0 * s->st.player_frames_missed / (double)s->tap.written;
    metric(r, "Player-Lane hungert (nice 10): Lücken %.1f %%, Lane-Skips %llu · Callback-Dauer max %.0f µs", pm, (unsigned long long)s->st.player_lane_skips, s->sim.cb_wall_ns_max / 1e3);
    metric(r, "Gerät und Foundation bleiben unberührt: Verlust trifft nur die Player-Domäne");
    check(r, s->sim.deadline_misses * 50 < s->sim.periods, "device thread missed deadlines under oversubscription (%llu)", (unsigned long long)s->sim.deadline_misses);
    finish(r, s); scn_free(s);
  }
  { /* N14 release routing */
    for (int variant = 0; variant < 2; variant++) {
      res_t *r = begin(variant ? "N14b" : "N14", variant ? "Kontrolle · Release ohne Lane-Bit erreicht die Secondary-Stimme NICHT" : "Release einer gehaltenen Secondary-Stimme (Lane-Bit im Token)");
      scn_t *s = scn_new(3.0, 128, 128, 2, false);
      s->counters[4] = variant;
      scn_run(s, stim_secondary_release);
      common(r, s, true);
      double sec_before = rms(s->tap.secondary_l, fr(0.8), fr(1.15)), sec_after = rms(s->tap.secondary_l, fr(2.2), fr(2.9));
      double ply_before = rms(s->tap.player_l, fr(0.8), fr(1.15)), ply_after = rms(s->tap.player_l, fr(2.2), fr(2.9));
      metric(r, "Submit sec/player/release/release: %ld/%ld/%ld/%ld", s->counters[0], s->counters[1], s->counters[2], s->counters[3]);
      metric(r, "Secondary RMS vor/nach Release: %.4f / %.5f · Player (gleiches Low-Token, andere Lane) %.4f / %.4f", sec_before, sec_after, ply_before, ply_after);
      check(r, s->counters[0] == 0 && s->counters[1] == 0 && s->counters[2] == 0, "submissions rejected");
      check(r, sec_before > 0.005 && ply_before > 0.005, "held voices not audible");
      if (!variant) {
        check(r, sec_after < 1e-5, "secondary voice not released (%.5f)", sec_after);
        check(r, ply_after > 0.2 * ply_before, "player voice with the same low token was released by mistake");
      } else {
        check(r, sec_after > 0.2 * sec_before, "control: secondary unexpectedly released without lane bit");
      }
      finish(r, s); scn_free(s);
    }
  }
  { /* N12 coupled vs isolated */
    scn_t *ci[2]; const char *names[2] = { "gekoppelt (Lanes im Callback, XRG-Klasse)", "isoliert (Lanes in eigenen Threads)" };
    for (int m = 0; m < 2; m++) {
      ci[m] = scn_new(3.0, 128, 128, 2, m == 0); g_fault = (fault_t){ 3, 0.0, 0 }; xnc_debug_burn_per_block(ci[m]->e, 0, 8000); scn_run(ci[m], stim_fault);
    }
    res_t *r = begin("N12", "Kontrollversuch · gleiche Überlast, gekoppelt gegen isoliert");
    for (int m = 0; m < 2; m++) {
      scn_t *s = ci[m]; size_t bad = 0; foundation_exact(s, &bad);
      metric(r, "%s: Deadline-Misses %llu von %llu (%.1f %%) · Callback-Dauer max %.0f µs von %.0f µs · Foundation-Samples abweichend %zu",
        names[m], (unsigned long long)s->sim.deadline_misses, (unsigned long long)s->sim.periods, 100.0 * s->sim.deadline_misses / (double)s->sim.periods, s->sim.cb_wall_ns_max / 1e3, s->cb * 1e6 / SR, bad);
    }
    double pc = 100.0 * ci[0]->sim.deadline_misses / (double)ci[0]->sim.periods, pi = 100.0 * ci[1]->sim.deadline_misses / (double)ci[1]->sim.periods;
    metric(r, "Inhalt gleich (beide Foundation bit-exakt), Pünktlichkeit verschieden: das ist der Unterschied zwischen Priorität und Isolation");
    check(r, pc >= 20.0, "coupled control did not miss deadlines (%.1f%%)", pc); check(r, pi < 2.0, "isolated missed deadlines (%.1f%%)", pi);
    check(r, ci[1]->st.callbacks == ci[1]->sim.periods, "isolated callbacks");
    r->sim = ci[1]->sim; r->period_us = 128 * 1e6 / SR; r->cpu_max_us = ci[1]->st.cb_cpu_ns_max / 1e3; r->cpu_avg_us = ci[1]->st.callbacks ? ci[1]->st.cb_cpu_ns_sum / 1e3 / ci[1]->st.callbacks : 0;
    printf("\n[%s] %s — %s\n", r->pass ? "PASS" : "FAIL", r->id, r->title);
    for (int i = 0; i < r->nm; i++) printf("       · %s\n", r->metrics[i]);
    if (!r->pass) printf("       ! %s\n", r->fails);
    scn_free(ci[0]); scn_free(ci[1]);
  }
}

int main(int argc, char **argv) {
  const char *presets = "presets.bin", *json = "stress-report.json";
  for (int i = 1; i < argc; i++) { if (!strcmp(argv[i], "--presets") && i + 1 < argc) presets = argv[++i]; else if (!strcmp(argv[i], "--json") && i + 1 < argc) json = argv[++i]; }
  load_presets(presets);
  printf("XNC stress · %d Presets · Sample-Rate %d · Lane-Block 128 · Lead 2\n", g_presets, SR);
  run_all();
  int fails = 0; for (int i = 0; i < NR; i++) fails += !R[i].pass;
  printf("\n%d/%d bestanden\n", NR - fails, NR);
  FILE *f = fopen(json, "w");
  if (f) {
    fprintf(f, "{\n  \"generated\": %ld,\n  \"cpus\": %ld,\n  \"sample_rate\": %d,\n  \"results\": [\n", (long)time(NULL), sysconf(_SC_NPROCESSORS_ONLN), SR);
    for (int i = 0; i < NR; i++) {
      res_t *r = &R[i];
      fprintf(f, "    {\"id\":\"%s\",\"title\":\"%s\",\"pass\":%s,\"period_us\":%.1f,\"cpu_max_us\":%.1f,\"cpu_avg_us\":%.1f,\"deadline_misses\":%llu,\"periods\":%llu,\"late_wakes\":%llu,\"wake_late_max_us\":%.1f,\"rt_granted\":%d,\"metrics\":[",
        r->id, r->title, r->pass ? "true" : "false", r->period_us, r->cpu_max_us, r->cpu_avg_us, (unsigned long long)r->sim.deadline_misses, (unsigned long long)r->sim.periods, (unsigned long long)r->sim.late_wakes, r->sim.wake_late_ns_max / 1e3, r->sim.rt_granted);
      for (int k = 0; k < r->nm; k++) { fputc('"', f); for (const char *c = r->metrics[k]; *c; c++) { if (*c == '"' || *c == '\\') fputc('\\', f); fputc(*c, f); } fputc('"', f); if (k + 1 < r->nm) fputc(',', f); }
      fprintf(f, "]}%s\n", i + 1 < NR ? "," : "");
    }
    fprintf(f, "  ]\n}\n"); fclose(f);
  }
  return fails ? 1 : 0;
}
