/*
 * xnc_pwtool — the four roles of the PipeWire experiments (each one process = one PipeWire client):
 *
 *   owner        the XNC engine (foundation inline + isolated lanes; --inline = coupled control; --no-foundation = sidecar)
 *   foundation   stand-in for "Chrome's stream": a plain continuous 440 Hz client that does nothing else
 *   hog          a client that overruns its cycle on purpose and emits silence (a late/overloaded player process)
 *   probe        capture client on the sink monitor; sample-exact glitch detector for the 440 Hz test tone
 *
 * All roles print one JSON line at exit. Measurement window = [--start-at, --end-at] (CLOCK_REALTIME ms).
 */
#define _GNU_SOURCE
#include "xnc.h"
#include "xnc_backend.h"

#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/mman.h>
#include <time.h>

#ifndef XNC_PIPEWIRE
int main(void) { fprintf(stderr, "build with: make pw\n"); return 2; }
#else
#define TONE_HZ 440.0f

static void burn_us(int us) { uint64_t t1 = xnc_now_ns() + (uint64_t)us * 1000ull; while (xnc_now_ns() < t1) { } }

typedef struct { double ph, inc; int burn; } tone_t;
static void render_tone(void *u, float *l, float *r, int n) {
  tone_t *t = u;
  for (int i = 0; i < n; i++) { float v = (float)(0.2 * sin(t->ph)); t->ph += t->inc; if (t->ph >= 6.283185307179586) t->ph -= 6.283185307179586; l[i] = r[i] = v; }
  if (t->burn > 0) burn_us(t->burn);
}
static void render_hog(void *u, float *l, float *r, int n) { tone_t *t = u; memset(l, 0, n * sizeof(float)); memset(r, 0, n * sizeof(float)); if (t->burn > 0) burn_us(t->burn); }
static void render_owner(void *u, float *l, float *r, int n) { xnc_render((xnc_engine *)u, l, r, n); }

typedef struct {
  double c, w; float x1, x2; int n, since, zeros;
  uint64_t samples, glitch_events, glitch_samples, dropout_events, zero_run_max, calls, measured_since_reset;
  float resid_max; int primed;
} probe_t;
static void capture_probe(void *u, const float *lch, const float *rch, int frames, int measuring) {
  (void)rch;
  probe_t *p = u;
  if (!measuring) { p->primed = 0; return; }
  for (int i = 0; i < frames; i++) {
    float x = lch[i];
    if (p->primed >= 2) {
      p->samples++;
      float r = x - (float)p->c * p->x1 + p->x2; float a = fabsf(r);
      if (a > p->resid_max) p->resid_max = a;
      if (a > 0.01f) { p->glitch_samples++; if (p->since > 64) p->glitch_events++; p->since = 0; } else if (p->since < 1000000) p->since++;
      if (fabsf(x) < 1e-9f) { if (++p->zeros == 16) p->dropout_events++; if ((uint64_t)p->zeros > p->zero_run_max) p->zero_run_max = (uint64_t)p->zeros; } else p->zeros = 0;
    } else p->primed++;
    p->x2 = p->x1; p->x1 = x;
  }
}

static int64_t arg_i(int argc, char **argv, const char *k, int64_t d) { for (int i = 1; i + 1 < argc; i++) if (!strcmp(argv[i], k)) return atoll(argv[i + 1]); return d; }
static const char *arg_s(int argc, char **argv, const char *k, const char *d) { for (int i = 1; i + 1 < argc; i++) if (!strcmp(argv[i], k)) return argv[i + 1]; return d; }
static int has(int argc, char **argv, const char *k) { for (int i = 1; i < argc; i++) if (!strcmp(argv[i], k)) return 1; return 0; }

static void print_pw(const char *role, const char *name, const xnc_pw_result *r, int sr) {
  printf("{\"role\":\"%s\",\"node\":\"%s\",\"callbacks\":%llu,\"measured\":%llu,\"no_buffer\":%llu,\"skipped_cycles\":%llu,\"skipped_frames\":%llu,\"late_intervals\":%llu,"
         "\"timeline_resets\":%llu,\"invalid_positions\":%llu,\"interval_ms_max\":%.3f,\"cb_us_max\":%.1f,\"cb_us_avg\":%.1f,\"quantum_min\":%u,\"quantum_max\":%u,\"period_us\":%.1f,\"sched_policy\":%d,\"sched_prio\":%d,\"stream_error\":%d",
         role, name, (unsigned long long)r->callbacks, (unsigned long long)r->measured_callbacks, (unsigned long long)r->no_buffer, (unsigned long long)r->skipped_cycles, (unsigned long long)r->skipped_frames,
         (unsigned long long)r->late_intervals, (unsigned long long)r->timeline_resets, (unsigned long long)r->invalid_positions, r->interval_ns_max / 1e6, r->cb_ns_max / 1e3, r->measured_callbacks ? r->cb_ns_sum / 1e3 / r->measured_callbacks : 0.0, r->quantum_min, r->quantum_max,
         r->quantum_max ? r->quantum_max * 1e6 / sr : 0.0, r->sched_policy, r->sched_prio, r->stream_error);
}

int main(int argc, char **argv) {
  if (argc < 2) { fprintf(stderr, "usage: xnc_pwtool owner|foundation|hog|probe [--name N] [--quantum Q] [--start-at MS] [--end-at MS] ...\n"); return 2; }
  const char *role = argv[1];
  int sr = 48000, quantum = (int)arg_i(argc, argv, "--quantum", 128);
  const char *name = arg_s(argc, argv, "--name", role);
  int burn = (int)arg_i(argc, argv, "--burn-us", 0);
  xnc_pw_cfg cfg = { .node_name = name, .sample_rate = sr, .quantum = quantum, .start_at_ms = arg_i(argc, argv, "--start-at", 0), .end_at_ms = arg_i(argc, argv, "--end-at", 0) };
  if (has(argc, argv, "--mlock")) mlockall(MCL_CURRENT | MCL_FUTURE); /* best effort: page faults are latency spikes */
  xnc_pw_result r; int rc;

  if (!strcmp(role, "foundation") || !strcmp(role, "hog")) {
    tone_t t = { 0, 6.283185307179586 * TONE_HZ / sr, burn };
    cfg.render = !strcmp(role, "hog") ? render_hog : render_tone; cfg.user = &t;
    rc = xnc_pw_run(&cfg, &r); print_pw(role, name, &r, sr); printf("}\n"); return rc ? 1 : 0;
  }
  if (!strcmp(role, "probe")) {
    probe_t p; memset(&p, 0, sizeof p); p.w = 6.283185307179586 * TONE_HZ / sr; p.c = 2 * cos(p.w); p.since = 1000000;
    cfg.capture = capture_probe; cfg.user = &p;
    rc = xnc_pw_run(&cfg, &r); print_pw(role, name, &r, sr);
    printf(",\"samples\":%llu,\"glitch_events\":%llu,\"glitch_samples\":%llu,\"dropout_events\":%llu,\"zero_run_max\":%llu,\"resid_max\":%.6f}\n",
      (unsigned long long)p.samples, (unsigned long long)p.glitch_events, (unsigned long long)p.glitch_samples, (unsigned long long)p.dropout_events, (unsigned long long)p.zero_run_max, p.resid_max);
    return rc ? 1 : 0;
  }
  if (!strcmp(role, "owner")) {
    const char *presets = arg_s(argc, argv, "--presets", "presets.bin");
    FILE *f = fopen(presets, "rb"); uint32_t head[4];
    if (!f || fread(head, 4, 4, f) != 4 || head[0] != 0x31525058u) { fprintf(stderr, "presets.bin missing\n"); return 2; }
    int n = (int)head[1]; int32_t *tc = malloc((size_t)n * 4); float *tab = malloc((size_t)n * XNC_MAX_TONES * XNC_TONE_STRIDE * 4);
    if (fread(tc, 4, (size_t)n, f) != (size_t)n || fread(tab, 4, (size_t)n * XNC_MAX_TONES * XNC_TONE_STRIDE, f) != (size_t)n * XNC_MAX_TONES * XNC_TONE_STRIDE) return 2;
    fclose(f);
    float *asset = NULL; uint32_t asset_frames = 0; const char *wav = arg_s(argc, argv, "--foundation-wav", NULL);
    if (wav) { const char *why = NULL; asset = xnc_load_wav_stereo(wav, sr, &asset_frames, &why); if (!asset) { fprintf(stderr, "asset %s: %s\n", wav, why); return 2; } }
    xnc_config c = { .foundation_asset = asset, .foundation_asset_frames = asset_frames, .sample_rate = sr, .block = (int)arg_i(argc, argv, "--block", 128), .lead_blocks = (int)arg_i(argc, argv, "--lead", 2), .foundation_enabled = !has(argc, argv, "--no-foundation"),
                     .inline_lanes = has(argc, argv, "--inline"), .foundation_tone_hz = (float)arg_i(argc, argv, "--tone", 0) };
    xnc_engine *e = xnc_create(&c, tab, tc, n);
    if (!e) return 2;
    if (burn > 0) xnc_debug_burn_per_block(e, 0, burn);
    xnc_lanes_start(e, 0);
    cfg.render = render_owner; cfg.user = e;
    rc = xnc_pw_run(&cfg, &r);
    xnc_lanes_stop(e);
    xnc_stats s; xnc_get_stats(e, &s);
    print_pw(role, name, &r, sr);
    printf(",\"inline\":%d,\"foundation\":%d,\"mixer_wall_us_max\":%.1f,\"player_frames_missed\":%llu,\"player_lane_skips\":%llu,\"player_blocks\":%llu}\n", c.inline_lanes, c.foundation_enabled,
      s.cb_wall_ns_max / 1e3, (unsigned long long)s.player_frames_missed, (unsigned long long)s.player_lane_skips, (unsigned long long)s.player_blocks_published);
    xnc_destroy(e); free(asset); return rc ? 1 : 0;
  }
  fprintf(stderr, "unknown role %s\n", role); return 2;
}
#endif
