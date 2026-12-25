/* End-to-end freshness through the real wire decoder and xnc_submit, with injected clocks (no sleeps). */
#define _GNU_SOURCE
#include "../xnc.h"
#include "../xnc_wire.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int fails;
#define CHECK(c, ...) do { if (c) printf("  ok   "); else { printf("  FAIL "); fails++; } printf(__VA_ARGS__); printf("\n"); } while (0)

static void rec(uint8_t out[32], uint32_t op, uint32_t preset, uint32_t token, int wall, uint32_t birth_lo, uint32_t age_ms) {
  uint32_t w[8] = { op | (wall ? XNC_META_WALL_BIRTH : 0) | (preset << 16), token, wall ? birth_lo : 0, age_ms, 0, 0, 0, 1u };
  float f = 440.0f, p = 0.4f, z = 0.0f; memcpy(&w[4], &f, 4); memcpy(&w[5], &p, 4); memcpy(&w[6], &z, 4);
  memcpy(out, w, 32);
}
static int ingest(xnc_engine *e, const uint8_t r[32], uint64_t now_ns, uint32_t wall_lo) {
  xnc_cmd c; uint32_t id = 0;
  xnc_wire_kind k = xnc_wire_decode(r, now_ns, wall_lo, xnc_epoch(e), &c, &id);
  if (k != XNC_WIRE_CMD) return 100 + (int)k;
  /* xnc_submit judges age against the REAL monotonic clock: align the injected `now` with it */
  return xnc_submit(e, &c);
}

int main(void) {
  static float tab[XNC_MAX_PRESETS * XNC_MAX_TONES * XNC_TONE_STRIDE]; static int32_t tc[XNC_MAX_PRESETS];
  for (int i = 0; i < 4; i++) tc[i] = 1;
  xnc_config cfg = { .sample_rate = 48000, .block = 128, .lead_blocks = 2, .foundation_enabled = false };
  xnc_engine *e = xnc_create(&cfg, tab, tc, 4);
  uint8_t r[32]; uint64_t now = xnc_now_ns(); uint32_t wall = 1000000;

  printf("sender-side staleness\n");
  rec(r, XNC_OP_PLAYER, 1, 1, 0, 0, 90);
  CHECK(ingest(e, r, now, wall) == XNC_E_STALE, "legacy record reporting 90 ms age -> STALE at ingress");
  rec(r, XNC_OP_PLAYER, 1, 2, 1, wall - 90, 90);
  CHECK(ingest(e, r, now, wall) == XNC_E_STALE, "wall-birth record, 90 ms old at the sender -> STALE");

  printf("freshness LOST IN TRANSPORT (fresh at the sender)\n");
  rec(r, XNC_OP_PLAYER, 1, 3, 1, wall - 100, 0);
  CHECK(ingest(e, r, now, wall) == XNC_E_STALE, "sender age 0, but born 100 ms before arrival (WS/bridge/UDP stall) -> STALE");
  rec(r, XNC_OP_PLAYER, 1, 4, 1, wall - 41, 0);
  CHECK(ingest(e, r, now, wall) == XNC_E_STALE, "41 ms in transit -> STALE (limit 40 ms)");
  rec(r, XNC_OP_PLAYER, 1, 5, 1, wall - 12, 3);
  CHECK(ingest(e, r, now, wall) == XNC_OK, "12 ms in transit, age counted once (not 12 + 3) -> accepted");
  rec(r, XNC_OP_PLAYER, 1, 6, 1, wall, 0);
  CHECK(ingest(e, r, now, wall) == XNC_OK, "fresh -> accepted");

  printf("clock edge cases\n");
  rec(r, XNC_OP_PLAYER, 1, 7, 1, 0xFFFFFFF0u, 0);
  CHECK(ingest(e, r, now, 0x00000005u) == XNC_OK, "32-bit wall clock wrap: 21 ms elapsed across the wrap -> accepted");
  rec(r, XNC_OP_PLAYER, 1, 8, 1, 0xFFFFFFF0u, 0);
  CHECK(ingest(e, r, now, 0x00000040u) == XNC_E_STALE, "the same across the wrap with 80 ms elapsed -> STALE");
  rec(r, XNC_OP_PLAYER, 1, 9, 1, wall + 3, 0);
  CHECK(ingest(e, r, now, wall) == XNC_OK, "birth 3 ms in the future (clock granularity) -> accepted");
  rec(r, XNC_OP_PLAYER, 1, 10, 1, wall + 500, 0);
  CHECK(ingest(e, r, now, wall) == XNC_E_STALE, "birth 500 ms in the future (clock jump / garbage) -> rejected, never played early/late");

  printf("documented limits and non-gesture records\n");
  rec(r, XNC_OP_PLAYER, 1, 11, 0, 0, 0);
  CHECK(ingest(e, r, now, wall) == XNC_OK, "LEGACY record without wall birth: transport time is invisible and it is accepted (known limit; new clients set bit 8)");
  rec(r, XNC_OP_RELEASE, 0, 12, 1, wall - 500, 0);
  CHECK(ingest(e, r, now, wall) == XNC_OK, "a RELEASE is never rejected for age: a late key-up must still stop the note");
  rec(r, XNC_OP_PANIC, 0, 0, 0, 0, 0);
  CHECK(ingest(e, r, now, wall) == 100 + XNC_WIRE_PANIC, "panic is decoded as panic");
  { uint32_t before = xnc_epoch(e); xnc_cmd p; memset(&p, 0, sizeof p); p.meta = XNC_OP_PANIC; int pr = xnc_submit(e, &p);
    CHECK(pr == XNC_OK && xnc_epoch(e) == before + 1, "panic through xnc_submit bumps the epoch (no queue, cannot be starved)"); }
  rec(r, 99, 1, 13, 0, 0, 0);
  CHECK(ingest(e, r, now, wall) == XNC_E_BAD, "unknown op -> BAD");
  rec(r, XNC_OP_PLAYER, 9, 14, 0, 0, 0);
  CHECK(ingest(e, r, now, wall) == XNC_E_BAD, "preset outside the bank -> BAD");

  xnc_stats s; xnc_get_stats(e, &s);
  CHECK(s.rej_stale == 6, "6 stale gestures counted, none queued for later replay (%llu)", (unsigned long long)s.rej_stale);
  xnc_destroy(e);
  printf(fails ? "%d FAILED\n" : "wire/freshness tests passed\n", fails);
  return fails != 0;
}
