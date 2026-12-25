/*
 * Drives the REAL PipeWire process path (process_core in xnc_backend_pw.c) without a PipeWire daemon.
 * Build: gcc -DXNC_PIPEWIRE $(pkg-config --cflags libpipewire-0.3) tests/xnc_pw_process_test.c ... (make test-pw)
 */
#define _GNU_SOURCE
#include "../xnc_backend_pw.c"

static int fails;
#define CHECK(c, ...) do { if (c) printf("  ok   "); else { printf("  FAIL "); fails++; } printf(__VA_ARGS__); printf("\n"); } while (0)
#define SR 48000u
#define P128 2666667ull

static int renders; static int last_n;
static void fake_render(void *u, float *l, float *r, int n) { (void)u; renders++; last_n = n; for (int i = 0; i < n; i++) { l[i] = 0.25f; r[i] = -0.25f; } }
static float BL[8192], BR[8192];

static struct pwd *mk(xnc_pw_cfg *cfg, xnc_pw_live *lv, int64_t start_at_ms) {
  static struct pwd d; memset(&d, 0, sizeof d); memset(lv, 0, sizeof *lv);
  memset(cfg, 0, sizeof *cfg); cfg->sample_rate = (int)SR; cfg->quantum = 128; cfg->render = fake_render; cfg->live = lv; cfg->start_at_ms = start_at_ms;
  d.cfg = cfg; d.playback = 1; renders = 0; last_n = 0; return &d;
}
static uint64_t L(_Atomic uint64_t *x) { return atomic_load(x); }

int main(void) {
  xnc_pw_cfg cfg; xnc_pw_live lv; struct pwd *d;

  printf("audio is produced when the timeline is unusable\n");
  d = mk(&cfg, &lv, 0);
  process_core(d, 1000000000ull, 128, 1, 10000, SR, BL, BR);
  renders = 0; BL[0] = 0;
  process_core(d, 1000000000ull + P128, 480, 0, 0, 0, BL, BR); /* what on_process passes for an invalid position: last-good/configured n, untrusted */
  CHECK(renders == 1 && last_n == 480 && BL[0] == 0.25f, "untrusted timing: render ran (%d frames), output written", last_n);
  CHECK(L(&lv.invalid_positions) == 1 && L(&lv.no_buffer) == 0, "counted as an invalid position, NOT as a missing buffer");

  printf("recovery after 3 s without usable position\n");
  d = mk(&cfg, &lv, 0);
  process_core(d, 1000000000ull, 128, 1, 10000, SR, BL, BR);
  for (int i = 1; i <= 5; i++) process_core(d, 1000000000ull + (uint64_t)i * P128, 128, 0, 0, 0, BL, BR);
  process_core(d, 4000000000ull, 128, 1, 10000 + 3 * SR, SR, BL, BR);             /* position valid again, 3 s later */
  process_core(d, 4000000000ull + P128, 128, 1, 10000 + 3 * SR + 128, SR, BL, BR);
  CHECK(renders == 8 && L(&lv.skipped_cycles) == 0 && L(&lv.late_intervals) == 0 && L(&lv.timeline_resets) == 0,
        "8 of 8 callbacks rendered; skipped %llu late %llu resets %llu: recovery only re-anchors", (unsigned long long)L(&lv.skipped_cycles), (unsigned long long)L(&lv.late_intervals), (unsigned long long)L(&lv.timeline_resets));
  CHECK(L(&lv.invalid_positions) == 5, "the 5 untrusted callbacks stay visible as invalid_positions (%llu): an interval containing them is not clean evidence", (unsigned long long)L(&lv.invalid_positions));

  printf("rate metadata missing but duration usable\n");
  d = mk(&cfg, &lv, 0);
  process_core(d, 1000000000ull, 128, 0, 10000, 0, BL, BR);
  CHECK(renders == 1 && L(&lv.invalid_positions) == 1, "rendered, timing flagged");

  printf("no output buffer: the one case where audio cannot be produced\n");
  d = mk(&cfg, &lv, 0);
  process_core(d, 1000000000ull, 128, 1, 10000, SR, BL, BR);
  process_core(d, 1000000000ull + P128, 128, 1, 10128, SR, NULL, NULL);
  process_core(d, 1000000000ull + 2 * P128, 128, 1, 10256, SR, BL, BR);
  CHECK(renders == 2 && L(&lv.no_buffer) == 1, "render skipped exactly once and counted on its own (%llu)", (unsigned long long)L(&lv.no_buffer));
  CHECK(L(&lv.skipped_cycles) == 0 && L(&lv.timeline_resets) == 0, "the gap after a missing buffer is re-anchored, not sized as skipped cycles");

  printf("normal operation, NO measurement window (start far in the future)\n");
  d = mk(&cfg, &lv, INT64_MAX);
  process_core(d, 1000000000ull, 128, 1, 10000, SR, BL, BR);
  process_core(d, 1000000000ull + 3 * P128, 128, 1, 10000 + 3 * 128, SR, BL, BR); /* two cycles missed */
  CHECK(L(&lv.skipped_cycles) == 2 && L(&lv.late_intervals) == 1, "live counters report the deadline problem without any window (skipped %llu, late %llu)", (unsigned long long)L(&lv.skipped_cycles), (unsigned long long)L(&lv.late_intervals));
  CHECK(d->r.skipped_cycles == 0 && d->r.measured_callbacks == 0, "the optional test report stays untouched outside its window");

  printf("pause/resume (state change) invalidates the reference\n");
  d = mk(&cfg, &lv, 0);
  process_core(d, 1000000000ull, 128, 1, 10000, SR, BL, BR);
  atomic_store(&d->resync, 1);
  process_core(d, 2000000000ull, 128, 1, 10000 + SR, SR, BL, BR);
  process_core(d, 2000000000ull + P128, 128, 1, 10000 + SR + 128, SR, BL, BR);
  CHECK(L(&lv.timeline_resets) == 1 && L(&lv.skipped_cycles) == 0 && L(&lv.late_intervals) == 0, "one reset recorded, no false 375-cycle skip (resets %llu skipped %llu)", (unsigned long long)L(&lv.timeline_resets), (unsigned long long)L(&lv.skipped_cycles));

  printf("audio production does not depend on the diagnostics sink\n");
  d = mk(&cfg, &lv, 0); cfg.live = NULL;
  process_core(d, 1000000000ull, 128, 1, 10000, SR, BL, BR); process_core(d, 1000000000ull + 4 * P128, 128, 0, 0, 0, BL, BR);
  CHECK(renders == 2, "no live struct: both callbacks still render");

  printf(fails ? "%d FAILED\n" : "pipewire process-path tests passed\n", fails);
  return fails != 0;
}
