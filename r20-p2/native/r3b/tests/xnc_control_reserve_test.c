/*
 * Smart-Merge regression: attack traffic may not consume the RELEASE reserve.
 * This is an admission/control-plane test, intentionally run with lane threads stopped
 * so the SPSC queues cannot drain underneath the assertions.
 */
#include "../xnc.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static float *tab; static int32_t *tc; static int np;
static void load(const char *p) {
  FILE *f = fopen(p, "rb"); uint32_t h[4];
  if (!f || fread(h, 4, 4, f) != 4) { fprintf(stderr, "presets\n"); exit(2); }
  np = (int)h[1];
  tc = malloc((size_t)np * sizeof *tc);
  tab = malloc((size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE * sizeof *tab);
  if (!tc || !tab || fread(tc, 4, np, f) != (size_t)np ||
      fread(tab, 4, (size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE, f) !=
        (size_t)np * XNC_MAX_TONES * XNC_TONE_STRIDE) {
    fprintf(stderr, "preset payload\n"); exit(2);
  }
  fclose(f);
}

static xnc_cmd attack(int secondary, uint32_t token) {
  xnc_cmd c; memset(&c, 0, sizeof c);
  c.meta = (uint32_t)(secondary ? XNC_OP_SECONDARY : XNC_OP_PLAYER); /* preset 0 */
  c.token = secondary ? (token | XNC_TOKEN_SECONDARY) : token;
  c.born_ns = xnc_now_ns();
  c.freq = 220.0f; c.peak = 0.25f; c.flags = 1u | (1u << 16); /* held */
  return c;
}

static xnc_cmd release_cmd(uint32_t token) {
  xnc_cmd c; memset(&c, 0, sizeof c);
  c.meta = XNC_OP_RELEASE; c.token = token;
  return c;
}

static int exercise_lane(int secondary) {
  xnc_config cfg = { .sample_rate = 48000, .block = 128, .lead_blocks = 2, .foundation_enabled = false };
  xnc_engine *e = xnc_create(&cfg, tab, tc, np);
  if (!e) return 100;
  const int attack_cap = XNC_CMD_CAP - XNC_CONTROL_RESERVE;
  uint32_t base = secondary ? XNC_TOKEN_SECONDARY : 0u;

  for (int i = 0; i < attack_cap; i++) {
    xnc_cmd c = attack(secondary, (uint32_t)i + 1u);
    if (xnc_submit(e, &c) != XNC_OK) { fprintf(stderr, "attack %d rejected early lane=%d\n", i, secondary); return 1; }
  }
  xnc_cmd overflow = attack(secondary, 9000u);
  if (xnc_submit(e, &overflow) != XNC_E_FULL) { fprintf(stderr, "attack consumed control reserve lane=%d\n", secondary); return 2; }

  /* All eight reserved records remain available to RELEASE even though attacks are FULL. */
  for (int i = 0; i < XNC_CONTROL_RESERVE; i++) {
    xnc_cmd r = release_cmd(base | ((uint32_t)i + 1u));
    if (xnc_submit(e, &r) != XNC_OK) { fprintf(stderr, "release reserve unavailable i=%d lane=%d\n", i, secondary); return 3; }
  }
  xnc_cmd exhausted = release_cmd(base | 99u);
  if (xnc_submit(e, &exhausted) != XNC_E_FULL) { fprintf(stderr, "control queue not bounded lane=%d\n", secondary); return 4; }

  xnc_stats s; xnc_get_stats(e, &s);
  if (s.release_rej_full != 1) { fprintf(stderr, "release full counter=%llu lane=%d\n", (unsigned long long)s.release_rej_full, secondary); return 5; }
  xnc_destroy(e);
  return 0;
}

static int verify_token_routes_to_secondary(void) {
  xnc_config cfg = { .sample_rate = 48000, .block = 128, .lead_blocks = 2, .foundation_enabled = false };
  xnc_engine *e = xnc_create(&cfg, tab, tc, np); if (!e) return 100;
  const int attack_cap = XNC_CMD_CAP - XNC_CONTROL_RESERVE;
  for (int i = 0; i < attack_cap; i++) {
    xnc_cmd c = attack(1, (uint32_t)i + 1u);
    if (xnc_submit(e, &c) != XNC_OK) return 6;
  }
  for (int i = 0; i < XNC_CONTROL_RESERVE; i++) {
    xnc_cmd r = release_cmd(XNC_TOKEN_SECONDARY | ((uint32_t)i + 1u));
    if (xnc_submit(e, &r) != XNC_OK) return 7;
  }
  xnc_cmd sec_full = release_cmd(XNC_TOKEN_SECONDARY | 77u);
  xnc_cmd player_free = release_cmd(77u);
  int a = xnc_submit(e, &sec_full), b = xnc_submit(e, &player_free);
  xnc_destroy(e);
  if (a != XNC_E_FULL || b != XNC_OK) {
    fprintf(stderr, "token lane routing wrong: secondary=%d player=%d\n", a, b); return 8;
  }
  return 0;
}

int main(int argc, char **argv) {
  load(argc > 1 ? argv[1] : "presets.bin");
  int r = exercise_lane(0); if (!r) r = exercise_lane(1); if (!r) r = verify_token_routes_to_secondary();
  free(tab); free(tc);
  if (r) return r;
  puts("control reserve + token lane routing: PASS");
  return 0;
}
