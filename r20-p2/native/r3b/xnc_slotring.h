/*
 * xnc_slotring.h — bounded, block-level publication of a dynamic lane's audio to the deadline owner.
 *
 * WHY THIS REPLACES THE ATOMIC-FLOAT SEQLOCK
 *   The previous scheme made every payload sample an atomic and validated the copy with a sequence
 *   recheck. That is well-defined, but it lets producer and consumer touch the SAME payload at the same
 *   time and pays an atomic access per sample. Here a slot is OWNED by exactly one side at any moment,
 *   so the payload is ordinary memory and is race-free by construction under the C11 memory model:
 *
 *        EMPTY --(producer CAS)--> WRITING --(producer release-store)--> READY
 *        READY --(consumer CAS)--> READING --(consumer release-store)--> EMPTY | READY
 *
 *   ctl = (block_index << 2) | state, one 64-bit atomic per slot.
 *   - The producer only writes payload while it holds WRITING; it publishes with a release store.
 *   - The consumer only reads payload while it holds READING (acquired by a CAS that succeeds only on
 *     exactly READY + the block it wants); it returns the slot with a release store.
 *   - A READY block that the mixer has already passed ("past") may be reclaimed by the producer, so a
 *     block nobody read can never wedge the ring. A block the mixer still needs is never reclaimed.
 *
 * REALTIME PROPERTIES OF THE CONSUMER (device thread)
 *   - xnc_ring_take() does at most ONE load and ONE compare-exchange. No loop, no retry, no wait.
 *   - A slot that is not READY for exactly the wanted block is a MISS: that span is silence.
 *   - A block is never started in the middle (offset > 0 without a successful earlier part). Half a
 *     block would be a click; silence is the defined degradation.
 *   - A miss is entered/left through a 32-frame ramp (smooth=1), so local omission does not click.
 *   - The producer is never waited for, whatever state it is in (even frozen in WRITING).
 *
 * PRODUCER (lane thread, not realtime): xnc_ring_begin() is one CAS; BUSY means "drop this block".
 * No retry loop exists on either side. Capacity is XNC_SLOTS blocks; see xnc_ring_max_callback().
 */
#ifndef XNC_SLOTRING_H
#define XNC_SLOTRING_H

#include <stdatomic.h>
#include <stdint.h>
#include <string.h>

#ifndef XNC_MAX_BLOCK
#define XNC_MAX_BLOCK 512
#endif
#ifndef XNC_SLOTS
#define XNC_SLOTS 64
#endif
#define XNC_FADE_FRAMES 32

enum { XNC_SLOT_EMPTY = 0, XNC_SLOT_WRITING = 1, XNC_SLOT_READY = 2, XNC_SLOT_READING = 3 };

typedef struct {
  _Atomic uint64_t ctl;
  float l[XNC_MAX_BLOCK], r[XNC_MAX_BLOCK]; /* plain memory: exclusively owned via ctl */
} xnc_slot;

typedef struct {
  xnc_slot slot[XNC_SLOTS];
  /* ---- consumer-private (device thread only; never touched by the producer) */
  uint64_t rd_block;   /* block of the last successful read */
  int prev_ok, smooth, fade_out, fade_in;
  float last_l, last_r;
} xnc_slotring;

static inline uint64_t xnc_ctl(uint64_t block, unsigned st) { return (block << 2) | st; }

static inline void xnc_ring_init(xnc_slotring *rg, int smooth) {
  memset(rg, 0, sizeof *rg);
  for (int i = 0; i < XNC_SLOTS; i++) atomic_store_explicit(&rg->slot[i].ctl, xnc_ctl(0, XNC_SLOT_EMPTY), memory_order_relaxed);
  rg->rd_block = UINT64_MAX;
  rg->smooth = smooth;
}

/* Largest callback (frames) whose NEXT callback the lane can still cover completely:
 * needs 2*cb + (lead-2)*B <= SLOTS*B (4096 frames for B=128, lead=2). Above this the lane can only cover part
 * of each callback (the owner renders in chunks of at most 4096 frames and refreshes the lane's horizon per
 * chunk, so roughly the first chunk is covered) and the rest is silence. Degradation only: never a wait,
 * never a read of a slot under write, never wrong audio. The foundation is unaffected at any size. */
static inline uint32_t xnc_ring_max_callback(int B, int lead) {
  return (uint32_t)(((uint64_t)XNC_SLOTS * (uint64_t)B - (uint64_t)(lead - 2) * (uint64_t)B) / 2);
}

/* ---------------------------------------------------------------- producer */
/* Returns the slot (now WRITING, owned by the caller) or NULL (BUSY: drop the block, do not retry).
 * `mix_frame` is the mixer position the producer last observed (only grows); a READY block entirely
 * before it is no longer wanted and may be overwritten (*expired set). */
static inline xnc_slot *xnc_ring_begin(xnc_slotring *rg, uint64_t block, uint64_t mix_frame, int B, int *expired) {
  xnc_slot *s = &rg->slot[block % XNC_SLOTS];
  uint64_t cur = atomic_load_explicit(&s->ctl, memory_order_acquire);
  unsigned st = (unsigned)(cur & 3u);
  if (st == XNC_SLOT_WRITING || st == XNC_SLOT_READING) return NULL;
  if (st == XNC_SLOT_READY) {
    if (((cur >> 2) + 1) * (uint64_t)B > mix_frame) return NULL; /* the mixer may still need it */
    if (expired) *expired = 1;
  }
  if (!atomic_compare_exchange_strong_explicit(&s->ctl, &cur, xnc_ctl(block, XNC_SLOT_WRITING), memory_order_acq_rel, memory_order_acquire))
    return NULL;
  return s;
}

static inline void xnc_ring_commit(xnc_slot *s, uint64_t block) {
  atomic_store_explicit(&s->ctl, xnc_ctl(block, XNC_SLOT_READY), memory_order_release);
}

/* ---------------------------------------------------------------- consumer (device thread) */
static inline int xnc_ring_take(xnc_slotring *rg, uint64_t block, int B, int off, int take, float *ol, float *orr) {
  if (off > 0 && rg->rd_block != block) return 0; /* never start a block mid-way */
  xnc_slot *s = &rg->slot[block % XNC_SLOTS];
  uint64_t expect = xnc_ctl(block, XNC_SLOT_READY);
  if (!atomic_compare_exchange_strong_explicit(&s->ctl, &expect, xnc_ctl(block, XNC_SLOT_READING), memory_order_acq_rel, memory_order_relaxed))
    return 0;
  memcpy(ol, s->l + off, (size_t)take * sizeof(float));
  memcpy(orr, s->r + off, (size_t)take * sizeof(float));
  atomic_store_explicit(&s->ctl, xnc_ctl(block, off + take >= B ? XNC_SLOT_EMPTY : XNC_SLOT_READY), memory_order_release);
  rg->rd_block = block;
  return 1;
}

/* Fills ol/orr with `n` frames starting at stream position `pos`. Returns the number of frames that are
 * NOT published audio (silence or ramp). Bounded: at most ceil(n/B)+1 iterations, each O(B). */
static inline int xnc_ring_read(xnc_slotring *rg, uint64_t pos, int n, int B, float *ol, float *orr) {
  int missed = 0;
  for (int done = 0; done < n;) {
    uint64_t k = (pos + (uint64_t)done) / (uint64_t)B;
    int off = (int)((pos + (uint64_t)done) - k * (uint64_t)B);
    int take = B - off < n - done ? B - off : n - done;
    float *l = ol + done, *r = orr + done;
    if (xnc_ring_take(rg, k, B, off, take, l, r)) {
      if (rg->smooth && rg->fade_in < XNC_FADE_FRAMES) {
        int i = 0;
        for (; i < take && rg->fade_in < XNC_FADE_FRAMES; i++, rg->fade_in++) {
          float g = (float)(rg->fade_in + 1) / (float)XNC_FADE_FRAMES;
          l[i] *= g; r[i] *= g;
        }
        missed += i; /* ramp frames are not the published signal */
      }
      rg->last_l = l[take - 1]; rg->last_r = r[take - 1];
      rg->prev_ok = 1;
    } else {
      memset(l, 0, (size_t)take * sizeof(float));
      memset(r, 0, (size_t)take * sizeof(float));
      if (rg->smooth) {
        if (rg->prev_ok) rg->fade_out = XNC_FADE_FRAMES;           /* ok -> miss: decay the tail */
        for (int i = 0; i < take && rg->fade_out > 0; i++, rg->fade_out--) {
          float g = (float)(rg->fade_out - 1) / (float)XNC_FADE_FRAMES;
          l[i] = rg->last_l * g; r[i] = rg->last_r * g;
        }
        rg->fade_in = 0;
      }
      rg->prev_ok = 0;
      missed += take;
    }
    done += take;
  }
  return missed;
}

#endif
