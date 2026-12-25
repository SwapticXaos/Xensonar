/*
 * xnc_wire.h — the 32-byte command record as it arrives over UDP, decoded into an xnc_cmd.
 * Pure, allocation-free, no clock access: `now_ns` (CLOCK_MONOTONIC) and `now_wall_ms_lo`
 * (CLOCK_REALTIME milliseconds, low 32 bits) are injected so freshness is unit-testable.
 *
 * Record (little-endian):
 *   u32 meta   op:8 | bit8 = "word2 carries the input's wall-clock birth" | preset:16<<16
 *   u32 token  (bit 30 = SECONDARY namespace; for op=6 this is RFL generation)
 *   u32 word2  legacy clients: ignored. bit8 set: CLOCK_REALTIME ms (low 32) at which the INPUT happened
 *   u32 age_ms age of the input when the sender serialised it (legacy freshness, blind to transport)
 *   f32 freq   f32 peak   f32 pan   u32 flags
 * op=6 RFL compact state: freq=playbackRate, peak=gain, pan=leadSec, flags=sourceFrame, meta bit9=gate.
 *
 * FRESHNESS: the native birth time is derived from the INPUT, never from the arrival of the datagram.
 *   - bit8 set:   age = now_wall - birth (covers browser -> WebSocket -> bridge -> UDP -> daemon).
 *                 Elapsed beyond 40 ms, or a birth further than 5 ms in the future, is rejected
 *                 (age forced to 1 s; xnc_submit then refuses it as STALE).
 *   - bit8 clear: only age_ms is known. Transport time is UNDETECTABLE and must not be called fresh.
 * A stale action is never played late; it is dropped here or in xnc_submit / the lane drain.
 */
#ifndef XNC_WIRE_H
#define XNC_WIRE_H
#include "xnc.h"
#include <string.h>

#define XNC_META_WALL_BIRTH 0x100u
#define XNC_WIRE_BYTES 32

#if defined(__BYTE_ORDER__) && __BYTE_ORDER__ != __ORDER_LITTLE_ENDIAN__
#error "xnc wire format is little-endian; add byte swapping for this target"
#endif

typedef enum { XNC_WIRE_CMD = 0, XNC_WIRE_PANIC, XNC_WIRE_DIAG } xnc_wire_kind;

static inline xnc_wire_kind xnc_wire_decode(const uint8_t rec[XNC_WIRE_BYTES], uint64_t now_ns, uint32_t now_wall_ms_lo,
                                            uint32_t epoch, xnc_cmd *c, uint32_t *diag_id) {
  uint32_t w[8];
  memcpy(w, rec, XNC_WIRE_BYTES);
  int op = (int)(w[0] & 0xff);
  if (op == XNC_OP_PANIC) return XNC_WIRE_PANIC;
  if (op == XNC_OP_DIAG) { *diag_id = w[1]; return XNC_WIRE_DIAG; }
  memset(c, 0, sizeof *c);
  c->meta = w[0]; c->token = w[1]; c->epoch = epoch; /* the daemon stamps its own session epoch */
  uint64_t age_ms = w[3];
  if (w[0] & XNC_META_WALL_BIRTH) {
    uint32_t elapsed = now_wall_ms_lo - w[2]; /* modulo 2^32: survives wraparound */
    if (elapsed <= (uint32_t)XNC_MAX_AGE_MS) age_ms = elapsed > age_ms ? elapsed : age_ms;
    else if (elapsed >= UINT32_MAX - 5u) { /* up to 5 ms "in the future": clock granularity, keep sender age */ }
    else age_ms = 1000;                     /* stalled in transit or nonsense birth: reject as stale */
  }
  uint64_t age_ns = age_ms * 1000000ull;
  c->born_ns = now_ns > age_ns ? now_ns - age_ns : 0;
  memcpy(&c->freq, &w[4], 4); memcpy(&c->peak, &w[5], 4); memcpy(&c->pan, &w[6], 4);
  c->flags = w[7];
  return XNC_WIRE_CMD;
}
#endif
