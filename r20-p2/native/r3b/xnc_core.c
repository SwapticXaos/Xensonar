/* XNC core — see xnc.h for the contract. C11, no dependencies beyond libc/libm/pthread. */
#define _GNU_SOURCE
#include "xnc.h"
#include "xnc_slotring.h"
#include "xnc_rfl.h"

#include <math.h>
#include <pthread.h>
#include <sched.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>
#include <sys/syscall.h>
#include <time.h>
#include <unistd.h>

#define XNC_MAX_CB 4096      /* mixer chunk (larger callbacks are processed in chunks) */
#define STEM_MAX_LAG 4096    /* producer may not run more than this ahead of the mixer */
#define P_MAX XNC_PLAYER_POOL
#define SINE_SIZE 4096
#define TWO_PI 6.283185307179586

typedef _Atomic uint64_t au64;
typedef _Atomic uint32_t au32;
#define RLX memory_order_relaxed
#define ADD(x, n) atomic_fetch_add_explicit(&(x), (n), RLX)
#define INC(x) ADD(x, 1)
#define GET(x) atomic_load_explicit(&(x), RLX)
static inline void maxu(au64 *x, uint64_t v) { if (v > atomic_load_explicit(x, RLX)) atomic_store_explicit(x, v, RLX); }

static float SINE[SINE_SIZE + 1];
static pthread_once_t sine_once = PTHREAD_ONCE_INIT;
static void sine_init(void) { for (int i = 0; i <= SINE_SIZE; i++) SINE[i] = (float)sin(TWO_PI * i / SINE_SIZE); }

uint64_t xnc_now_ns(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return (uint64_t)t.tv_sec * 1000000000ull + (uint64_t)t.tv_nsec; }
static uint64_t cpu_ns(void) { struct timespec t; clock_gettime(CLOCK_THREAD_CPUTIME_ID, &t); return (uint64_t)t.tv_sec * 1000000000ull + (uint64_t)t.tv_nsec; }
static void sleep_ns(uint64_t ns) { struct timespec t = { (time_t)(ns / 1000000000ull), (long)(ns % 1000000000ull) }; nanosleep(&t, NULL); }

/* ====================================================================== FOUNDATION */
typedef struct { const float *buf; int len, pos; float gain; } hit_t;
typedef struct {
  int sr, step_frames, to_next, step_idx;
  float *kick, *snare, *hat, *matL, *matR, *rflL, *rflR;
  int klen, slen, hlen, mlen, rlen, mpos, rpos;
  hit_t hits[16];
  int nhits;
  double ph1, ph2, tph, tinc;
  const float *asset; uint32_t asset_frames, asset_pos; float asset_gain;
} found_t;

static uint32_t lcg(uint32_t *s) { *s = *s * 1664525u + 1013904223u; return *s; }
static double rnd01(uint32_t *s) { return lcg(s) / 4294967296.0; }
static double m2f(double m) { return 440.0 * pow(2.0, (m - 69.0) / 12.0); }

static void found_init(found_t *f, int sr, float tone_hz, int synthetic) {
  memset(f, 0, sizeof *f);
  f->sr = sr;
  f->tinc = tone_hz > 0 ? TWO_PI * tone_hz / sr : 0;
  if (!synthetic) return; /* a resident asset or a test tone replaces the demo loops: do not build (and lock) ~3 MB of them */
  double step_s = 60.0 / 112.0 / 4.0;
  f->step_frames = (int)lround(step_s * sr);
  f->to_next = 0;
  uint32_t s = 11;
  f->klen = (int)(0.45 * sr); f->slen = (int)(0.25 * sr); f->hlen = (int)(0.06 * sr);
  f->kick = calloc(f->klen, sizeof(float)); f->snare = calloc(f->slen, sizeof(float)); f->hat = calloc(f->hlen, sizeof(float));
  double ph = 0;
  for (int i = 0; i < f->klen; i++) {
    double t = (double)i / sr, fr = 45 + 75 * exp(-t / 0.045);
    ph += TWO_PI * fr / sr;
    f->kick[i] = (float)(0.95 * sin(ph) * exp(-t / 0.16) + (t < 0.004 ? 0.3 * (1 - t / 0.004) : 0));
  }
  double hp = 0, last = 0;
  for (int i = 0; i < f->slen; i++) {
    double t = (double)i / sr, n = rnd01(&s) * 2 - 1;
    hp = 0.85 * (hp + n - last); last = n;
    f->snare[i] = (float)(0.55 * hp * exp(-t / 0.07) + 0.35 * sin(TWO_PI * 185 * t) * exp(-t / 0.09));
  }
  hp = 0; last = 0;
  for (int i = 0; i < f->hlen; i++) {
    double t = (double)i / sr, n = rnd01(&s) * 2 - 1;
    hp = 0.6 * (hp + n - last); last = n;
    f->hat[i] = (float)(0.3 * hp * exp(-t / 0.012));
  }
  static const int dorian[7] = { 0, 2, 3, 5, 7, 9, 10 };
  f->mlen = 4 * sr;
  f->matL = calloc(f->mlen, sizeof(float)); f->matR = calloc(f->mlen, sizeof(float));
  s = 23; double lp = 0;
  for (int i = 0; i < f->mlen; i++) { lp += 0.06 * (rnd01(&s) * 2 - 1 - lp); f->matL[i] = f->matR[i] = (float)(lp * 0.05); }
  for (int g = 0; g < 320; g++) {
    int start = (int)(rnd01(&s) * f->mlen), dur = (int)((0.04 + rnd01(&s) * 0.1) * sr);
    double fr = m2f(62 + dorian[(int)(rnd01(&s) * 7)] + 12 * (int)(rnd01(&s) * 2)), amp = 0.035 + rnd01(&s) * 0.03, pan = rnd01(&s);
    for (int k = 0; k < dur; k++) {
      double w = 0.5 - 0.5 * cos(TWO_PI * k / dur), v = amp * w * sin(TWO_PI * fr * k / sr);
      int idx = (start + k) % f->mlen;
      f->matL[idx] += (float)(v * (1 - pan)); f->matR[idx] += (float)(v * pan);
    }
  }
  f->rlen = (int)lround(step_s * 32 * sr);
  f->rflL = calloc(f->rlen, sizeof(float)); f->rflR = calloc(f->rlen, sizeof(float));
  static const int pat[16] = { 0, 4, 7, 9, 11, 9, 7, 4, 2, 5, 9, 11, 14, 11, 9, 5 };
  for (int n = 0; n < 16; n++) {
    int start = (int)(n * 2 * step_s * sr), dur = (int)(0.35 * sr);
    double fr = m2f(62 + dorian[pat[n] % 7] + 12 * (pat[n] / 7));
    for (int k = 0; k < dur; k++) {
      double tt = (double)k / sr, phz = fmod(fr * tt, 1.0), tri = phz < 0.5 ? 4 * phz - 1 : 3 - 4 * phz;
      double v = 0.12 * tri * exp(-tt / 0.12) * (k < 64 ? k / 64.0 : 1.0);
      int idx = (start + k) % f->rlen;
      f->rflL[idx] += (float)(v * (n % 2 ? 0.7 : 1)); f->rflR[idx] += (float)(v * (n % 2 ? 1 : 0.7));
    }
  }
  int d = (int)(3 * step_s * sr);
  for (int pass = 0; pass < 2; pass++)
    for (int i = 0; i < f->rlen; i++) { int j = (i - d + f->rlen) % f->rlen; f->rflL[i] += 0.3f * f->rflR[j]; f->rflR[i] += 0.3f * f->rflL[j]; }
}

static void found_free(found_t *f) { free(f->kick); /* all NULL when the demo loops were never built */ free(f->snare); free(f->hat); free(f->matL); free(f->matR); free(f->rflL); free(f->rflR); }

static void found_hit(found_t *f, const float *b, int len, float g) {
  if (f->nhits == 16) { memmove(&f->hits[0], &f->hits[1], 15 * sizeof(hit_t)); f->nhits = 15; } /* deterministic: drop oldest */
  f->hits[f->nhits++] = (hit_t){ b, len, 0, g };
}

static void found_step(found_t *f) {
  int s = f->step_idx++ & 15;
  if (s == 0 || s == 8 || s == 10) found_hit(f, f->kick, f->klen, 0.75f);
  if (s == 4 || s == 12) found_hit(f, f->snare, f->slen, 0.55f);
  if (s % 2 == 0 || s == 7 || s == 15) found_hit(f, f->hat, f->hlen, (s % 4 == 2) ? 0.5f : 0.3f);
}

static void found_render(found_t *f, float *L, float *R, int n) {
  if (f->tinc > 0 && !f->asset) { /* test tone only: a pure function of the frame counter */
    for (int i = 0; i < n; i++) { float t = (float)(0.2 * sin(f->tph)); f->tph += f->tinc; if (f->tph >= TWO_PI) f->tph -= TWO_PI; L[i] = R[i] = t; }
    return;
  }
  if (f->asset && f->tinc <= 0) { /* resident loop: bounded copy, wraps, never waits */
    for (int i = 0; i < n; i++) {
      const float *x = f->asset + 2u * f->asset_pos;
      L[i] = x[0] * f->asset_gain; R[i] = x[1] * f->asset_gain;
      if (++f->asset_pos == f->asset_frames) f->asset_pos = 0;
    }
    return;
  }
  const double i1 = TWO_PI * 55.0 / f->sr, i2 = TWO_PI * 82.5 / f->sr;
  for (int i = 0; i < n; i++) {
    if (f->to_next == 0) { found_step(f); f->to_next = f->step_frames; }
    f->to_next--;
    float l = f->matL[f->mpos] * 0.9f + f->rflL[f->rpos] * 0.8f;
    float r = f->matR[f->mpos] * 0.9f + f->rflR[f->rpos] * 0.8f;
    if (++f->mpos == f->mlen) f->mpos = 0;
    if (++f->rpos == f->rlen) f->rpos = 0;
    float dr = (float)(0.10 * sin(f->ph1) + 0.07 * sin(f->ph2));
    f->ph1 += i1; if (f->ph1 >= TWO_PI) f->ph1 -= TWO_PI;
    f->ph2 += i2; if (f->ph2 >= TWO_PI) f->ph2 -= TWO_PI;
    l += dr; r += dr;
    for (int h = 0; h < f->nhits;) {
      hit_t *ht = &f->hits[h];
      float v = ht->buf[ht->pos] * ht->gain;
      l += v; r += v;
      if (++ht->pos >= ht->len) { f->hits[h] = f->hits[--f->nhits]; continue; }
      h++;
    }
    L[i] = l * 0.7f; R[i] = r * 0.7f;
    if (f->tinc > 0) { /* test-tone mode: overrides the musical foundation, still a pure function of the frame counter */
      float t = (float)(0.2 * sin(f->tph));
      f->tph += f->tinc; if (f->tph >= TWO_PI) f->tph -= TWO_PI;
      L[i] = R[i] = t;
    }
  }
}

/* ====================================================================== STREAMED STEM */
typedef struct { float l[XNC_STEM_RING], r[XNC_STEM_RING]; au64 head, tail; _Atomic int active; } stem_t;

/* ====================================================================== LANES */
typedef struct { uint32_t token, epoch; uint64_t born_ns; } xnc_ctl_rec; /* RELEASE record (reserved control ring) */
enum { S_FREE = 0, S_WAIT, S_RUN, S_REL, S_FADE };
#define ENV_FLOOR 1e-4
#define DENORM 1e-15

typedef struct lane {
  struct xnc_engine *e;
  int id, cls, cap, pool, block;
  pthread_t th;
  _Atomic int run, started, kill;
  _Atomic int stall_ms, burn_us, freeze_ms;
  xnc_slotring ring;                       /* block-level ownership; see xnc_slotring.h */
  xnc_cmd cmds[XNC_CMD_CAP];               /* attack ring (single producer: the ingress thread) */
  au32 cw, cr;
  xnc_ctl_rec ctl[XNC_CTL_CAP];            /* RESERVED control ring: attacks cannot consume this capacity */
  au32 ctw, ctr;
  uint32_t pr_tok[XNC_PENDING_REL]; uint64_t pr_ns[XNC_PENDING_REL]; int pr_head; /* lane-thread private */
  uint64_t now_ns;
  uint32_t epoch;
  /* voices (struct of arrays) */
  int8_t state[P_MAX], rank[P_MAX], wave[P_MAX], atk[P_MAX], filt[P_MAX];
  uint32_t token[P_MAX], vepoch[P_MAX];
  int32_t delay[P_MAX], age[P_MAX], dur[P_MAX], relfr[P_MAX];
  double phase[P_MAX], inc[P_MAX], env[P_MAX], atkinc[P_MAX], decmul[P_MAX], sus[P_MAX], reldec[P_MAX];
  double gain[P_MAX], panl[P_MAX], panr[P_MAX], a1[P_MAX], a2[P_MAX], a3[P_MAX], ic1[P_MAX], ic2[P_MAX];
  int free_stack[P_MAX], free_top, sounding, fading, tone_budget;
  int steal_fade, panic_fade;
  double hg, atk_c, rel_c;
  float osc[XNC_MAX_BLOCK], mixl[XNC_MAX_BLOCK], mixr[XNC_MAX_BLOCK], outl[XNC_MAX_BLOCK], outr[XNC_MAX_BLOCK];
  /* counters */
  au64 blocks_published, skips, missed, admitted, tones_admitted, detail_dropped, steal_sec, steal_tail, steal_partial;
  au64 rej_pool, rej_stale, rej_epoch, rej_bad, shed, age_max, age_sum, age_cnt;
  au64 rel_hits, rel_pending, rel_pending_used, pub_busy, pub_expired;
  au32 sounding_pub;
  uint64_t inl_next;
} lane_t;

struct xnc_engine {
  xnc_config cfg;
  const float *table;
  const int32_t *tone_counts;
  int preset_count, sr, max_age_ms;
  found_t found;
  stem_t *stem;
  lane_t *lane[2];
  xnc_rfl_lane *rfl;
  au64 mix_frame, cb_frames;
  uint64_t cur;
  au32 epoch;
  xnc_tap *tap;
  int lane_prio;
  /* ingress counters */
  au64 in_ok, in_full, in_stale, in_bad, ctl_ok, ctl_full, panics;
  /* mixer stats */
  au64 callbacks, frames_mixed, cb_wall_max, cb_cpu_max, cb_cpu_sum, stem_under;
  float fl[XNC_MAX_CB], fr[XNC_MAX_CB], sl[XNC_MAX_CB], sr_[XNC_MAX_CB];
  float pl[XNC_MAX_CB], pr[XNC_MAX_CB], ql[XNC_MAX_CB], qr[XNC_MAX_CB];
  float rl[XNC_MAX_CB], rr[XNC_MAX_CB];
};

static void vp_reset(lane_t *L) {
  memset(L->state, 0, sizeof L->state);
  L->free_top = 0;
  for (int v = L->pool - 1; v >= 0; v--) L->free_stack[L->free_top++] = v;
  L->sounding = L->fading = 0;
}

static void begin_fade(lane_t *L, int v, int frames) {
  int st = L->state[v];
  if (st == S_FREE || st == S_FADE) return;
  L->sounding--;
  if (st == S_WAIT || L->env[v] <= 0) { L->state[v] = S_FREE; L->free_stack[L->free_top++] = v; return; }
  L->state[v] = S_FADE; L->reldec[v] = L->env[v] / frames; L->fading++;
}
static void end_voice(lane_t *L, int v, int st) {
  if (st == S_FADE) L->fading--; else L->sounding--;
  L->state[v] = S_FREE; L->free_stack[L->free_top++] = v;
}

/* Steal rule (same or lower priority only): secondary voice > quiet/releasing tail (< -12 dB) >
 * older partial (rank>0, only for a new fundamental). Fundamentals of sounding actions never. */
static int alloc_slot(lane_t *L, int rank) {
  if (L->sounding < L->cap) return L->free_top > 0 ? L->free_stack[--L->free_top] : -1;
  int best = -1; double bs = -1;
  for (int v = 0; v < L->pool; v++) {
    int st = L->state[v]; if (st == S_FREE || st == S_FADE) continue;
    double env = L->env[v], score;
    if (L->cls == 2) score = 3000 + (1 - env) * 100;
    else if (st == S_REL || st == S_WAIT || env < 0.25) score = 2000 + (1 - env) * 100;
    else if (rank == 0 && L->rank[v] > 0) { double a = L->age[v] / (double)L->e->sr; score = 1000 + L->rank[v] * 10 + (a < 4 ? a : 4) * 5; }
    else continue;
    if (score > bs) { bs = score; best = v; }
  }
  if (best < 0 || L->free_top == 0) return -1;
  if (L->cls == 2 || bs >= 3000) INC(L->steal_sec); else if (bs >= 2000) INC(L->steal_tail); else INC(L->steal_partial);
  begin_fade(L, best, L->steal_fade);
  return L->free_stack[--L->free_top];
}

static void init_voice(lane_t *L, int v, int preset, int rank, uint32_t token, float freq, float peak, float pan, int hold) {
  const float *T = L->e->table + ((size_t)preset * XNC_MAX_TONES + rank) * XNC_TONE_STRIDE;
  double sr = L->e->sr, nyq = sr * 0.45;
  double f = freq * T[0]; if (f > nyq) f = nyq; if (f < 5) f = 5;
  double cutoff = T[2]; if (!(cutoff > 20)) cutoff = 20; if (cutoff > nyq) cutoff = nyq;
  double q = T[3] > 0.3 ? T[3] : 0.3, sus = T[8] > 0 ? T[8] : 0;
  int atk_fr = (int)fmax(1, lround(T[7] * sr)), rel_fr = (int)fmax(16, lround(T[9] * sr));
  int dur_fr = (int)fmax(atk_fr + rel_fr + 1, lround(T[5] * sr));
  if (hold && sus > 0) dur_fr = (int)fmax(dur_fr, lround(8.0 * sr));
  int delay_fr = (int)fmax(0, lround(T[4] * sr)), wave = (int)T[6];
  double decmul = sus > 0 ? exp(-1.0 / (sr * 0.08)) : exp(log(0.001) / fmax(1, dur_fr - atk_fr));
  double g = tan(M_PI * cutoff / sr), k = 1 / q, a1 = 1 / (1 + g * (g + k));
  int filtered = !((wave == 0 && q <= 1 && f < cutoff * 0.35) || cutoff >= nyq * 0.98);
  double p = pan; if (rank > 0) p += ((rank & 1) ? 1 : -1) * T[11];
  if (p < -1) p = -1; else if (p > 1) p = 1;
  double ang = (p + 1) * 0.25 * M_PI;
  L->state[v] = delay_fr > 0 ? S_WAIT : S_RUN; L->rank[v] = (int8_t)rank; L->wave[v] = (int8_t)wave; L->filt[v] = (int8_t)filtered; L->atk[v] = 1;
  L->token[v] = token; L->vepoch[v] = L->epoch; L->delay[v] = delay_fr; L->age[v] = 0; L->dur[v] = dur_fr; L->relfr[v] = rel_fr;
  L->phase[v] = 0; L->inc[v] = f / sr; L->env[v] = 0; L->atkinc[v] = 1.0 / atk_fr; L->decmul[v] = decmul; L->sus[v] = sus; L->reldec[v] = 0;
  L->gain[v] = peak * T[1]; L->panl[v] = cos(ang); L->panr[v] = sin(ang);
  L->a1[v] = a1; L->a2[v] = g * a1; L->a3[v] = g * g * a1; L->ic1[v] = L->ic2[v] = 0;
  L->sounding++;
}

/* Returns the number of voices of `token` that exist in this lane (waiting, running or already
 * releasing). 0 means obsolete/unknown: nothing to release. A voice that was stolen (fading) is gone. */
static int release_token(lane_t *L, uint32_t token) {
  int found = 0;
  for (int v = 0; v < L->pool; v++) {
    if (L->token[v] != token || L->sus[v] <= 0) continue;
    int st = L->state[v];
    if (st == S_WAIT) { end_voice(L, v, S_WAIT); found++; }
    else if (st == S_RUN) { L->state[v] = S_REL; L->reldec[v] = L->env[v] / L->relfr[v]; found++; }
    else if (st == S_REL) found++;
  }
  return found;
}

/* The control ring and the attack ring are independent queues, so a key-up can be drained before the
 * attack it belongs to (attack deferred by the tone budget, or queued behind older attacks). Remember
 * such a release for 64 ms; spawn() consumes it and starts the voice un-held. Bounded: 16 entries. */
#define XNC_PENDING_NS 64000000ull
static void remember_release(lane_t *L, uint32_t token, uint64_t now) {
  L->pr_tok[L->pr_head] = token; L->pr_ns[L->pr_head] = now; L->pr_head = (L->pr_head + 1) % XNC_PENDING_REL;
  INC(L->rel_pending);
}
static int consume_release(lane_t *L, uint32_t token, uint64_t now) {
  for (int i = 0; i < XNC_PENDING_REL; i++) {
    if (L->pr_tok[i] == token && L->pr_ns[i] && now - L->pr_ns[i] <= XNC_PENDING_NS) {
      L->pr_ns[i] = 0; INC(L->rel_pending_used); return 1;
    }
  }
  return 0;
}

/* 1 admitted, 0 rejected, -1 defer to next block */
static int spawn(lane_t *L, const xnc_cmd *c, int actions) {
  int preset = (c->meta >> 16) & 0xffff;
  float pan = c->pan;
  if (preset >= L->e->preset_count || !(c->freq >= 10 && c->freq <= 20000) || !(c->peak > 0 && c->peak <= 2)) { INC(L->rej_bad); return 0; }
  if (!(pan >= -1 && pan <= 1)) pan = 0;
  int want = L->e->tone_counts[preset], mx = (c->flags >> 8) & 0xff;
  if (mx > 0 && mx < want) want = mx;
  if (want <= 0) { INC(L->rej_bad); return 0; }
  if (L->cls == 2 && GET(L->e->lane[0]->sounding_pub) >= 40) { INC(L->rej_pool); return 0; } /* class C yields to player load */
  if (L->tone_budget < want && actions > 0) return -1;
  int hold = (c->flags >> 16) & 1, admitted = 0;
  int early_release = hold && consume_release(L, c->token, L->now_ns); /* its key-up overtook the attack */
  for (int j = 0; j < want && L->tone_budget > 0; j++) {
    int s = alloc_slot(L, j); if (s < 0) break;
    init_voice(L, s, preset, j, c->token, c->freq, c->peak, pan, hold);
    admitted++; L->tone_budget--;
  }
  if (!admitted) { INC(L->rej_pool); return 0; }
  if (early_release) release_token(L, c->token); /* key-up already happened: release at once, never a held note */
  ADD(L->tones_admitted, admitted);
  if (admitted < want) ADD(L->detail_dropped, want - admitted);
  INC(L->admitted);
  return 1;
}

/* RELEASE records first, from their own reserved ring. At most XNC_CTL_CAP per block, each O(pool). */
static void drain_ctl(lane_t *L, uint64_t now) {
  uint32_t r = atomic_load_explicit(&L->ctr, RLX), w = atomic_load_explicit(&L->ctw, memory_order_acquire);
  uint32_t cur_epoch = atomic_load_explicit(&L->e->epoch, RLX);
  for (int n = 0; r != w && n < XNC_CTL_CAP; n++, r++) {
    const xnc_ctl_rec *c = &L->ctl[r & (XNC_CTL_CAP - 1)];
    if (c->epoch != cur_epoch) { INC(L->rej_epoch); continue; } /* old session: its voices were already faded */
    if (release_token(L, c->token) > 0) INC(L->rel_hits); else remember_release(L, c->token, now);
  }
  atomic_store_explicit(&L->ctr, r, memory_order_release);
}

static void drain(lane_t *L, uint64_t now) {
  L->now_ns = now;
  drain_ctl(L, now);
  uint32_t r = atomic_load_explicit(&L->cr, RLX), w = atomic_load_explicit(&L->cw, memory_order_acquire);
  L->tone_budget = XNC_MAX_TONES_PER_BLOCK;
  int examined = 0, actions = 0;
  uint64_t max_age = (uint64_t)L->e->max_age_ms * 1000000ull, shed_age = (uint64_t)XNC_SHED_AGE_MS * 1000000ull;
  uint32_t cur_epoch = atomic_load_explicit(&L->e->epoch, RLX);
  while (r != w && examined < 64) {
    const xnc_cmd *c = &L->cmds[r & (XNC_CMD_CAP - 1)];
    examined++;
    if (c->epoch != cur_epoch) { INC(L->rej_epoch); r++; continue; }
    uint64_t age = now > c->born_ns ? now - c->born_ns : 0;
    if (age > max_age) { INC(L->rej_stale); r++; continue; }               /* now or never */
    if (age > shed_age && (uint32_t)(w - r) > (uint32_t)(XNC_MAX_ACTIONS_PER_BLOCK - actions)) { INC(L->shed); r++; continue; } /* newest first under backlog */
    if (actions >= XNC_MAX_ACTIONS_PER_BLOCK) break;
    int res = spawn(L, c, actions);
    if (res < 0) break;
    if (res > 0 && L->cls == 1) { maxu(&L->age_max, age); ADD(L->age_sum, age); INC(L->age_cnt); }
    actions++; r++;
  }
  atomic_store_explicit(&L->cr, r, memory_order_release);
}

static void render_voice(lane_t *L, int v, int cn) {
  int st = L->state[v], i0 = 0;
  if (st == S_WAIT) {
    int d = L->delay[v];
    if (d >= cn) { L->delay[v] = d - cn; return; }
    i0 = d; L->delay[v] = 0; st = S_RUN;
  }
  float *osc = L->osc;
  double phase = L->phase[v], inc = L->inc[v];
  int wave = L->wave[v];
  if (wave == 0) {
    for (int i = i0; i < cn; i++) { double x = phase * SINE_SIZE; int k = (int)x; osc[i] = SINE[k] + (SINE[k + 1] - SINE[k]) * (float)(x - k); phase += inc; if (phase >= 1) phase -= 1; }
  } else if (wave == 2) {
    for (int i = i0; i < cn; i++) {
      double s = 2 * phase - 1;
      if (phase < inc) { double t = phase / inc; s -= t + t - t * t - 1; } else if (phase > 1 - inc) { double t = (phase - 1) / inc; s -= t * t + t + t + 1; }
      osc[i] = (float)s; phase += inc; if (phase >= 1) phase -= 1;
    }
  } else if (wave == 3) {
    for (int i = i0; i < cn; i++) {
      double s = phase < 0.5 ? 1 : -1;
      if (phase < inc) { double t = phase / inc; s += t + t - t * t - 1; } else if (phase > 1 - inc) { double t = (phase - 1) / inc; s += t * t + t + t + 1; }
      double p2 = phase + 0.5; if (p2 >= 1) p2 -= 1;
      if (p2 < inc) { double t = p2 / inc; s -= t + t - t * t - 1; } else if (p2 > 1 - inc) { double t = (p2 - 1) / inc; s -= t * t + t + t + 1; }
      osc[i] = (float)s; phase += inc; if (phase >= 1) phase -= 1;
    }
  } else {
    for (int i = i0; i < cn; i++) { osc[i] = (float)(phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase); phase += inc; if (phase >= 1) phase -= 1; }
  }
  double env = L->env[v], atkinc = L->atkinc[v], decmul = L->decmul[v], sus = L->sus[v], reldec = L->reldec[v];
  int atk = L->atk[v], age = L->age[v], relfr = L->relfr[v], relstart = L->dur[v] - relfr, ended = 0, i = i0;
  double gl = L->panl[v] * L->gain[v], gr = L->panr[v] * L->gain[v];
  float *ML = L->mixl, *MR = L->mixr;
  double a1 = L->a1[v], a2 = L->a2[v], a3 = L->a3[v], ic1 = L->ic1[v], ic2 = L->ic2[v];
  int filt = L->filt[v];
  for (; i < cn; i++) {
    if (st == S_RUN) {
      if (atk) { env += atkinc; if (env >= 1) { env = 1; atk = 0; } }
      else { env = sus + (env - sus) * decmul; if (sus == 0 && env < ENV_FLOOR) { ended = 1; break; } }
      if (age >= relstart) { st = S_REL; reldec = env / relfr; }
    } else { env -= reldec; if (env <= 0) { env = 0; ended = 1; break; } }
    age++;
    double y;
    if (filt) {
      double v3 = osc[i] - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; y = v2 * env;
    } else y = osc[i] * env;
    ML[i] += (float)(y * gl); MR[i] += (float)(y * gr);
  }
  if (ended) { end_voice(L, v, st); return; }
  if (ic1 < DENORM && ic1 > -DENORM) ic1 = 0;
  if (ic2 < DENORM && ic2 > -DENORM) ic2 = 0;
  L->state[v] = (int8_t)st; L->phase[v] = phase; L->env[v] = env; L->atk[v] = (int8_t)atk; L->reldec[v] = reldec; L->age[v] = age; L->ic1[v] = ic1; L->ic2[v] = ic2;
}

static void lane_render(lane_t *L, uint64_t start) {
  int B = L->block;
  uint32_t ep = atomic_load_explicit(&L->e->epoch, RLX);
  if (ep != L->epoch) {
    L->epoch = ep;
    for (int v = 0; v < L->pool; v++) if (L->state[v] >= S_WAIT && L->state[v] <= S_REL && L->vepoch[v] != ep) begin_fade(L, v, L->panic_fade);
  }
  drain(L, xnc_now_ns());
  memset(L->mixl, 0, B * sizeof(float)); memset(L->mixr, 0, B * sizeof(float));
  double w = 0;
  for (int v = 0; v < L->pool; v++) if (L->state[v] >= S_RUN) w += L->gain[v] * L->env[v];
  for (int v = 0; v < L->pool; v++) if (L->state[v] != S_FREE) render_voice(L, v, B);
  double target = w > 2.0 ? sqrt(2.0 / w) : 1.0, g0 = L->hg;
  double g1 = g0 + (target - g0) * (target < g0 ? L->atk_c : L->rel_c), dg = (g1 - g0) / B, g = g0;
  L->hg = g1;
  for (int i = 0; i < B; i++) {
    g += dg;
    float l = (float)(L->mixl[i] * g), r = (float)(L->mixr[i] * g);
    L->outl[i] = (l == l && l <= 8 && l >= -8) ? l : 0.0f; L->outr[i] = (r == r && r <= 8 && r >= -8) ? r : 0.0f;
  }
  atomic_store_explicit(&L->sounding_pub, (uint32_t)L->sounding, RLX);
  /* Publish: one CAS. BUSY = the block is dropped (local omission); there is no retry and no waiting. */
  int expired = 0;
  xnc_slot *s = xnc_ring_begin(&L->ring, start / B, atomic_load_explicit(&L->e->mix_frame, memory_order_acquire), B, &expired);
  if (!s) { INC(L->pub_busy); return; }
  if (expired) INC(L->pub_expired);
  int fz = atomic_exchange_explicit(&L->freeze_ms, 0, RLX);
  if (fz > 0) sleep_ns((uint64_t)fz * 1000000ull);     /* test hook: producer stuck while it owns the slot */
  memcpy(s->l, L->outl, (size_t)B * sizeof(float)); memcpy(s->r, L->outr, (size_t)B * sizeof(float));
  xnc_ring_commit(s, start / B);
  INC(L->blocks_published);
}

static void *lane_main(void *arg) {
  lane_t *L = arg; struct xnc_engine *e = L->e;
  int B = L->block, lead = e->cfg.lead_blocks;
  /* Lanes must never be able to out-prioritise the device thread. */
  struct sched_param sp = { .sched_priority = e->lane_prio };
  if (e->lane_prio <= 0 || pthread_setschedparam(pthread_self(), SCHED_FIFO, &sp) != 0) setpriority(PRIO_PROCESS, (id_t)syscall(SYS_gettid), 10);
  uint64_t next = 0; int init = 0;
  while (atomic_load_explicit(&L->run, RLX)) {
    if (atomic_load_explicit(&L->kill, RLX)) break;
    int st = atomic_exchange_explicit(&L->stall_ms, 0, RLX);
    if (st > 0) { sleep_ns((uint64_t)st * 1000000ull); continue; }
    uint64_t mf = atomic_load_explicit(&e->mix_frame, memory_order_acquire), cb = atomic_load_explicit(&e->cb_frames, RLX);
    if (cb == 0) { sleep_ns(100000); continue; }
    /* The device reads [mf, mf+cb) NOW. What must already be published is the NEXT callback's span
     * [mf+cb, mf+2cb) plus (lead-2) blocks of slack. (cb == B, lead 2  ->  horizon = mf + 2B.) */
    uint64_t horizon = mf + 2 * cb + (uint64_t)(lead - 2) * B, safe = (mf + cb + B - 1) / B;
    /* Reuse bound: block k lives in slot k % XNC_SLOTS and the mixer may still need any block >= mf/B,
     * so k stays below mf/B + XNC_SLOTS. (xnc_ring_begin enforces the same rule per slot; this cap only
     * avoids pointless attempts.) A callback above xnc_ring_max_callback() can therefore only lose
     * player audio (silence) - the owner never waits and never reads a slot under write. */
    uint64_t slot_limit = (mf / B + XNC_SLOTS) * (uint64_t)B;
    if (horizon > slot_limit) horizon = slot_limit;
    if (!init) { next = safe; init = 1; }
    else if (next * B < mf) { ADD(L->skips, safe - next); next = safe; } /* behind: drop own time, never catch up */
    int did = 0;
    while (did < 2 && next * B < horizon) {
      lane_render(L, next * B); next++; did++;
      int burn = atomic_load_explicit(&L->burn_us, RLX);
      if (burn > 0) { uint64_t t1 = xnc_now_ns() + (uint64_t)burn * 1000ull; while (xnc_now_ns() < t1) { } }
    }
    if (!did) sleep_ns(100000);
  }
  atomic_store_explicit(&L->run, 0, RLX);
  return NULL;
}

/* Mixer-side read of a lane: bounded, never waits. Returns frames that were not published audio. */
static int lane_read(lane_t *L, uint64_t pos, int n, float *ol, float *orr) {
  return xnc_ring_read(&L->ring, pos, n, L->block, ol, orr);
}

/* ====================================================================== ENGINE */
xnc_engine *xnc_create(const xnc_config *cfg, const float *table, const int32_t *tc, int count) {
  pthread_once(&sine_once, sine_init);
#ifdef XNC_NO_INLINE_LANES
  if (cfg && cfg->inline_lanes) return NULL; /* production build: no code path runs a lane inside the device callback */
#endif
  if (!cfg || cfg->block < 32 || cfg->block > XNC_MAX_BLOCK || cfg->lead_blocks < 2 || cfg->lead_blocks > XNC_SLOTS - 2 || count <= 0 || count > XNC_MAX_PRESETS) return NULL;
  xnc_engine *e = aligned_alloc(64, (sizeof *e + 63) & ~(size_t)63);
  if (!e) return NULL;
  memset(e, 0, sizeof *e);
  e->cfg = *cfg; e->sr = cfg->sample_rate; e->table = table; e->tone_counts = tc; e->preset_count = count;
  e->max_age_ms = cfg->max_age_ms > 0 ? cfg->max_age_ms : XNC_MAX_AGE_MS;
  atomic_store(&e->epoch, 1);
  if (cfg->foundation_enabled) {
    found_init(&e->found, e->sr, cfg->foundation_tone_hz, !(cfg->foundation_asset && cfg->foundation_asset_frames > 0) && cfg->foundation_tone_hz <= 0);
    if (cfg->foundation_asset && cfg->foundation_asset_frames > 0) {
      e->found.asset = cfg->foundation_asset; e->found.asset_frames = cfg->foundation_asset_frames;
      e->found.asset_gain = cfg->foundation_asset_gain > 0 ? cfg->foundation_asset_gain : 1.0f;
    }
  }
  e->stem = calloc(1, sizeof(stem_t));
  for (int i = 0; i < 2; i++) {
    lane_t *L = aligned_alloc(64, (sizeof(lane_t) + 63) & ~(size_t)63);
    memset(L, 0, sizeof *L);
    L->e = e; L->id = i; L->cls = i == 0 ? 1 : 2; L->block = cfg->block;
    L->cap = i == 0 ? XNC_PLAYER_SOUNDING : XNC_SECONDARY_SOUNDING; L->pool = i == 0 ? XNC_PLAYER_POOL : XNC_SECONDARY_POOL;
    L->epoch = 1; L->hg = 1;
    L->steal_fade = (int)fmax(8, lround(0.004 * e->sr)); L->panic_fade = (int)fmax(8, lround(0.012 * e->sr));
    L->atk_c = 1 - exp(-(double)L->block / (e->sr * 0.008)); L->rel_c = 1 - exp(-(double)L->block / (e->sr * 0.2));
    xnc_ring_init(&L->ring, 1);
    vp_reset(L);
    e->lane[i] = L;
  }
  if (cfg->rfl_asset && cfg->rfl_asset_frames > 0) {
    xnc_rfl_cfg rc = {
      .sample_rate = e->sr, .block = cfg->block, .lead_blocks = cfg->lead_blocks,
      .asset = cfg->rfl_asset, .asset_frames = cfg->rfl_asset_frames,
      .loop_start_frame = cfg->rfl_loop_start_frame, .loop_end_frame = cfg->rfl_loop_end_frame,
      .transport_rate = cfg->rfl_transport_rate > 0 ? cfg->rfl_transport_rate : 1.0f,
      .default_gain = cfg->rfl_default_gain > 0 ? cfg->rfl_default_gain : 0.08f,
      .mix_frame = &e->mix_frame, .cb_frames = &e->cb_frames,
    };
    e->rfl = xnc_rfl_create(&rc);
    if (!e->rfl) { free(e->stem); free(e->lane[0]); free(e->lane[1]); if (e->cfg.foundation_enabled) found_free(&e->found); free(e); return NULL; }
  }
  return e;
}

void xnc_destroy(xnc_engine *e) {
  if (!e) return;
  xnc_lanes_stop(e);
  if (e->cfg.foundation_enabled) found_free(&e->found);
  xnc_rfl_destroy(e->rfl); free(e->stem); free(e->lane[0]); free(e->lane[1]); free(e);
}

int xnc_lanes_start(xnc_engine *e, int prio) {
  e->lane_prio = prio;
  for (int i = 0; i < 2; i++) {
    lane_t *L = e->lane[i];
    if (atomic_load(&L->started)) continue;
#ifndef XNC_NO_INLINE_LANES
    if (e->cfg.inline_lanes) { atomic_store(&L->started, 1); continue; }
#endif
    atomic_store(&L->run, 1); atomic_store(&L->kill, 0);
    /* Small explicit stack: a default 8 MB stack per thread would alone exceed a typical 8 MB RLIMIT_MEMLOCK
     * once the owner locks its memory, and lane_main's frames are tiny (all state lives in lane_t). */
    pthread_attr_t at; pthread_attr_init(&at); pthread_attr_setstacksize(&at, 512 * 1024);
    int rc = pthread_create(&L->th, &at, lane_main, L);
    pthread_attr_destroy(&at);
    if (rc != 0) { atomic_store(&L->run, 0); return -1; }
    atomic_store(&L->started, 1);
  }
  if (e->rfl && xnc_rfl_start(e->rfl, prio) != 0) {
    for (int i = 0; i < 2; i++) {
      lane_t *L = e->lane[i];
      if (!atomic_load(&L->started)) continue;
#ifndef XNC_NO_INLINE_LANES
      if (e->cfg.inline_lanes) { atomic_store(&L->started, 0); continue; }
#endif
      atomic_store(&L->run, 0); atomic_store(&L->kill, 1); pthread_join(L->th, NULL); atomic_store(&L->started, 0);
    }
    return -1;
  }
  return 0;
}

void xnc_lanes_stop(xnc_engine *e) {
  if (e->rfl) xnc_rfl_stop(e->rfl);
  for (int i = 0; i < 2; i++) {
    lane_t *L = e->lane[i];
    if (!atomic_load(&L->started)) continue;
#ifndef XNC_NO_INLINE_LANES
    if (e->cfg.inline_lanes) { atomic_store(&L->started, 0); continue; }
#endif
    atomic_store(&L->run, 0); atomic_store(&L->kill, 1);
    pthread_join(L->th, NULL);
    atomic_store(&L->started, 0);
  }
}

/* Output safety limiter. Transparent up to -1 dBFS so a resident bed recorded at a normal level is
 * reproduced unchanged; above the knee it saturates smoothly and stays strictly below 1.0. */
#define XNC_CLIP_KNEE 0.891f
static inline float clip(float x) {
  if (!(x <= 8.0f && x >= -8.0f)) return 0.0f; /* NaN/Inf/garbage never reaches the device */
  float a = fabsf(x);
  if (a < XNC_CLIP_KNEE) return x;
  float y = XNC_CLIP_KNEE + (1.0f - XNC_CLIP_KNEE) * tanhf((a - XNC_CLIP_KNEE) / (1.0f - XNC_CLIP_KNEE));
  return x < 0 ? -y : y;
}

static void render_chunk(xnc_engine *e, float *L, float *R, int n) {
  uint64_t cur = e->cur;
  atomic_store_explicit(&e->mix_frame, cur, memory_order_release);
  if (e->cfg.foundation_enabled) found_render(&e->found, e->fl, e->fr, n); else { memset(e->fl, 0, n * sizeof(float)); memset(e->fr, 0, n * sizeof(float)); }
  /* streamed stem: consumes what is there, silence for the rest, never waits, never catches up */
  memset(e->sl, 0, n * sizeof(float)); memset(e->sr_, 0, n * sizeof(float));
  stem_t *st = e->stem;
  if (atomic_load_explicit(&st->active, RLX)) {
    uint64_t h = atomic_load_explicit(&st->head, memory_order_acquire), t = atomic_load_explicit(&st->tail, RLX);
    int avail = (int)(h - t), take = avail < n ? avail : n;
    for (int i = 0; i < take; i++) { e->sl[i] = st->l[(t + i) & (XNC_STEM_RING - 1)]; e->sr_[i] = st->r[(t + i) & (XNC_STEM_RING - 1)]; }
    atomic_store_explicit(&st->tail, t + take, memory_order_release);
    if (take < n) ADD(e->stem_under, n - take);
  }
  int m0 = 0, m1 = 0;
  lane_t *P = e->lane[0], *S = e->lane[1];
#ifndef XNC_NO_INLINE_LANES
  if (e->cfg.inline_lanes) {
    for (int li = 0; li < 2; li++) {
      lane_t *X = e->lane[li];
      if (!atomic_load_explicit(&X->started, RLX)) continue;
      while (X->inl_next * X->block < cur + n) {
        int st = atomic_exchange_explicit(&X->stall_ms, 0, RLX);
        if (st > 0) sleep_ns((uint64_t)st * 1000000ull); /* a stalled lane now blocks the device thread */
        lane_render(X, X->inl_next * X->block); X->inl_next++;
        int burn = atomic_load_explicit(&X->burn_us, RLX);
        if (burn > 0) { uint64_t t1 = xnc_now_ns() + (uint64_t)burn * 1000ull; while (xnc_now_ns() < t1) { } }
      }
    }
  }
#endif
  if (atomic_load_explicit(&P->started, RLX)) { m0 = lane_read(P, cur, n, e->pl, e->pr); ADD(P->missed, m0); } else { memset(e->pl, 0, n * sizeof(float)); memset(e->pr, 0, n * sizeof(float)); }
  if (atomic_load_explicit(&S->started, RLX)) { m1 = lane_read(S, cur, n, e->ql, e->qr); ADD(S->missed, m1); } else { memset(e->ql, 0, n * sizeof(float)); memset(e->qr, 0, n * sizeof(float)); }
  if (e->rfl) xnc_rfl_read(e->rfl, cur, n, e->rl, e->rr);
  else { memset(e->rl, 0, n * sizeof(float)); memset(e->rr, 0, n * sizeof(float)); }
  for (int i = 0; i < n; i++) {
    L[i] = clip(e->fl[i] + e->sl[i] + e->rl[i] + e->pl[i] + e->ql[i]);
    R[i] = clip(e->fr[i] + e->sr_[i] + e->rr[i] + e->pr[i] + e->qr[i]);
  }
  xnc_tap *t = e->tap;
  if (t && t->written + n <= t->capacity) {
    size_t w = t->written;
    if (t->foundation_l) { memcpy(t->foundation_l + w, e->fl, n * sizeof(float)); memcpy(t->foundation_r + w, e->fr, n * sizeof(float)); }
    if (t->player_l) { memcpy(t->player_l + w, e->pl, n * sizeof(float)); memcpy(t->player_r + w, e->pr, n * sizeof(float)); }
    if (t->secondary_l) { memcpy(t->secondary_l + w, e->ql, n * sizeof(float)); memcpy(t->secondary_r + w, e->qr, n * sizeof(float)); }
    if (t->rfl_l) { memcpy(t->rfl_l + w, e->rl, n * sizeof(float)); memcpy(t->rfl_r + w, e->rr, n * sizeof(float)); }
    if (t->stem_l) { memcpy(t->stem_l + w, e->sl, n * sizeof(float)); memcpy(t->stem_r + w, e->sr_, n * sizeof(float)); }
    t->written += n;
  }
  e->cur = cur + n;
}

void xnc_render(xnc_engine *e, float *L, float *R, int frames) {
  uint64_t w0 = xnc_now_ns(), c0 = e->cfg.measure_cpu ? cpu_ns() : 0;
  atomic_store_explicit(&e->cb_frames, (uint64_t)frames, RLX);
  for (int done = 0; done < frames;) {
    int n = frames - done < XNC_MAX_CB ? frames - done : XNC_MAX_CB;
    render_chunk(e, L + done, R + done, n);
    done += n;
  }
  uint64_t dc = e->cfg.measure_cpu ? cpu_ns() - c0 : 0, dw = xnc_now_ns() - w0;
  INC(e->callbacks); ADD(e->frames_mixed, (uint64_t)frames); ADD(e->cb_cpu_sum, dc);
  maxu(&e->cb_cpu_max, dc); maxu(&e->cb_wall_max, dw);
}

/* ====================================================================== CONTROL PLANE */
uint32_t xnc_epoch(const xnc_engine *e) { return atomic_load_explicit(&((xnc_engine *)e)->epoch, RLX); }
uint32_t xnc_panic(xnc_engine *e) {
  uint32_t ep = atomic_fetch_add_explicit(&e->epoch, 1, memory_order_acq_rel) + 1;
  if (e->rfl) xnc_rfl_panic(e->rfl);
  return ep;
}

int xnc_submit(xnc_engine *e, const xnc_cmd *c) {
  int op = c->meta & 0xff;
  if (op == XNC_OP_PANIC) { xnc_panic(e); INC(e->panics); return XNC_OK; } /* an atomic epoch bump: no queue, cannot starve */
  if (op == XNC_OP_RFL_CONTROL) {
    if (!e->rfl) { INC(e->in_bad); return XNC_E_BAD; }
    uint64_t now = xnc_now_ns();
    if (now > c->born_ns && now - c->born_ns > (uint64_t)e->max_age_ms * 1000000ull) { INC(e->in_stale); return XNC_E_STALE; }
    xnc_rfl_control_state st = { .generation = c->token, .source_frame = c->flags, .playback_rate = c->freq, .gain = c->peak, .lead_sec = c->pan, .gate = (c->meta & 0x200u) != 0 };
    return xnc_submit_rfl_control(e, &st);
  }
  if (op != XNC_OP_PLAYER && op != XNC_OP_SECONDARY && op != XNC_OP_RELEASE) { INC(e->in_bad); return XNC_E_BAD; }
  /* Voices live in exactly one lane. XNC_TOKEN_SECONDARY in the token names the owner of a voice. */
  int lane = op == XNC_OP_SECONDARY || (op == XNC_OP_RELEASE && (c->token & XNC_TOKEN_SECONDARY)) ? 1 : 0;
  lane_t *L = e->lane[lane];
  if (op == XNC_OP_RELEASE) { /* reserved ring: independent of how many attacks are queued */
    uint32_t w = atomic_load_explicit(&L->ctw, RLX), r = atomic_load_explicit(&L->ctr, memory_order_acquire);
    if ((uint32_t)(w - r) >= XNC_CTL_CAP) { INC(e->ctl_full); return XNC_E_CTL_FULL; }
    L->ctl[w & (XNC_CTL_CAP - 1)] = (xnc_ctl_rec){ c->token, c->epoch, c->born_ns };
    atomic_store_explicit(&L->ctw, w + 1, memory_order_release);
    INC(e->ctl_ok);
    return XNC_OK;
  }
  int preset = (c->meta >> 16) & 0xffff;
  if (preset >= e->preset_count || !(c->freq >= 10 && c->freq <= 20000) || !(c->peak > 0 && c->peak <= 2)) { INC(e->in_bad); return XNC_E_BAD; }
  uint64_t now = xnc_now_ns();
  if (now > c->born_ns && now - c->born_ns > (uint64_t)e->max_age_ms * 1000000ull) { INC(e->in_stale); return XNC_E_STALE; }
  uint32_t w = atomic_load_explicit(&L->cw, RLX), r = atomic_load_explicit(&L->cr, memory_order_acquire);
  if ((uint32_t)(w - r) >= XNC_CMD_CAP) { INC(e->in_full); return XNC_E_FULL; }
  L->cmds[w & (XNC_CMD_CAP - 1)] = *c;
  atomic_store_explicit(&L->cw, w + 1, memory_order_release);
  INC(e->in_ok);
  return XNC_OK;
}

int xnc_submit_rfl_control(xnc_engine *e, const xnc_rfl_control_state *state) {
  if (!e || !e->rfl || !state) return XNC_E_BAD;
  xnc_rfl_control c = { .generation = state->generation, .source_frame = state->source_frame,
    .playback_rate = state->playback_rate, .gain = state->gain, .lead_sec = state->lead_sec, .gate = state->gate };
  return xnc_rfl_submit(e->rfl, &c) == 0 ? XNC_OK : XNC_E_BAD;
}

int xnc_stem_push(xnc_engine *e, const float *l, const float *r, int frames) {
  stem_t *s = e->stem;
  uint64_t h = atomic_load_explicit(&s->head, RLX), t = atomic_load_explicit(&s->tail, memory_order_acquire);
  int fill = (int)(h - t), room = STEM_MAX_LAG - fill; if (room < 0) room = 0;
  int take = frames < room ? frames : room;
  for (int i = 0; i < take; i++) { s->l[(h + i) & (XNC_STEM_RING - 1)] = l[i]; s->r[(h + i) & (XNC_STEM_RING - 1)] = r[i]; }
  atomic_store_explicit(&s->head, h + take, memory_order_release);
  atomic_store_explicit(&s->active, 1, RLX);
  return take;
}

void xnc_get_stats(const xnc_engine *e, xnc_stats *o) {
  memset(o, 0, sizeof *o);
  o->callbacks = GET(e->callbacks); o->frames_mixed = GET(e->frames_mixed);
  o->cb_wall_ns_max = GET(e->cb_wall_max); o->cb_cpu_ns_max = GET(e->cb_cpu_max); o->cb_cpu_ns_sum = GET(e->cb_cpu_sum);
  o->stem_frames_underrun = GET(e->stem_under);
  o->accepted = GET(e->in_ok); o->rej_full = GET(e->in_full); o->rej_stale = GET(e->in_stale); o->rej_bad = GET(e->in_bad);
  const lane_t *P = e->lane[0], *S = e->lane[1];
  o->player_frames_missed = GET(P->missed); o->secondary_frames_missed = GET(S->missed);
  o->player_blocks_published = GET(P->blocks_published); o->secondary_blocks_published = GET(S->blocks_published);
  o->player_lane_skips = GET(P->skips); o->secondary_lane_skips = GET(S->skips);
  o->rej_stale += GET(P->rej_stale) + GET(S->rej_stale); o->rej_epoch = GET(P->rej_epoch) + GET(S->rej_epoch);
  o->shed = GET(P->shed) + GET(S->shed); o->rej_bad += GET(P->rej_bad) + GET(S->rej_bad);
  o->tones_admitted = GET(P->tones_admitted) + GET(S->tones_admitted); o->detail_dropped = GET(P->detail_dropped);
  o->steal_secondary = GET(P->steal_sec); o->steal_tail = GET(P->steal_tail); o->steal_partial = GET(P->steal_partial);
  o->rej_pool = GET(P->rej_pool); o->sec_admitted = GET(S->admitted); o->sec_rejected = GET(S->rej_pool);
  o->age_ns_max = GET(P->age_max); o->age_ns_sum = GET(P->age_sum); o->age_count = GET(P->age_cnt);
  o->player_sounding = GET(P->sounding_pub); o->secondary_sounding = GET(S->sounding_pub);
  if (e->rfl) {
    xnc_rfl_stats rs; xnc_rfl_get_stats(e->rfl, &rs);
    o->rfl_frames_missed = rs.frames_missed; o->rfl_blocks_published = rs.blocks_published; o->rfl_lane_skips = rs.lane_skips;
    o->rfl_controls = rs.controls_published; o->rfl_controls_applied = rs.controls_applied; o->rfl_grain_starts = rs.grain_starts; o->rfl_active = rs.active;
  }
  o->ctl_accepted = GET(e->ctl_ok); o->ctl_rejected_full = GET(e->ctl_full); o->panics = GET(e->panics);
  o->release_hits = GET(P->rel_hits) + GET(S->rel_hits);
  o->release_pending = GET(P->rel_pending) + GET(S->rel_pending); o->release_pending_used = GET(P->rel_pending_used) + GET(S->rel_pending_used);
  o->pub_busy = GET(P->pub_busy) + GET(S->pub_busy); o->pub_expired = GET(P->pub_expired) + GET(S->pub_expired);
}

void xnc_set_tap(xnc_engine *e, xnc_tap *t) { e->tap = t; }
void xnc_debug_stall(xnc_engine *e, int lane, int ms) { atomic_store(&e->lane[lane]->stall_ms, ms); }
void xnc_debug_burn_per_block(xnc_engine *e, int lane, int us) { atomic_store(&e->lane[lane]->burn_us, us); }
void xnc_debug_kill_lane(xnc_engine *e, int lane) { atomic_store(&e->lane[lane]->kill, 1); }
void xnc_debug_freeze_in_write(xnc_engine *e, int lane, int ms) { atomic_store(&e->lane[lane]->freeze_ms, ms); }
void xnc_debug_stall_rfl(xnc_engine *e, int ms) { if (e->rfl) xnc_rfl_debug_stall(e->rfl, ms); }
uint64_t xnc_frame(const xnc_engine *e) { return atomic_load_explicit(&((xnc_engine *)e)->mix_frame, RLX); }

/* ====================================================================== COLD ASSET LOADER */
static uint32_t rd32(const uint8_t *p) { return (uint32_t)p[0] | (uint32_t)p[1] << 8 | (uint32_t)p[2] << 16 | (uint32_t)p[3] << 24; }
static uint16_t rd16(const uint8_t *p) { return (uint16_t)(p[0] | p[1] << 8); }

float *xnc_load_wav_stereo(const char *path, int sample_rate, uint32_t *frames, const char **err) {
  *frames = 0; *err = NULL;
  FILE *f = fopen(path, "rb");
  if (!f) { *err = "cannot open"; return NULL; }
  uint8_t h[12];
  if (fread(h, 1, 12, f) != 12 || memcmp(h, "RIFF", 4) || memcmp(h + 8, "WAVE", 4)) { fclose(f); *err = "not RIFF/WAVE"; return NULL; }
  int fmt = 0, ch = 0, bits = 0; uint32_t rate = 0; int have_fmt = 0;
  float *out = NULL;
  for (;;) {
    uint8_t c[8];
    if (fread(c, 1, 8, f) != 8) { *err = have_fmt ? "no data chunk" : "no fmt chunk"; break; }
    uint32_t len = rd32(c + 4);
    if (!memcmp(c, "fmt ", 4)) {
      uint8_t b[40]; if (len < 16 || len > sizeof b || fread(b, 1, len, f) != len) { *err = "bad fmt"; break; }
      fmt = rd16(b); ch = rd16(b + 2); rate = rd32(b + 4); bits = rd16(b + 14);
      if (fmt == 0xFFFE && len >= 26) fmt = rd16(b + 24); /* WAVE_FORMAT_EXTENSIBLE: subformat GUID starts with the tag */
      have_fmt = 1;
    } else if (!memcmp(c, "data", 4)) {
      if (!have_fmt) { *err = "data before fmt"; break; }
      if ((int)rate != sample_rate) { *err = "sample rate mismatch (no resampling)"; break; }
      if (ch < 1 || ch > 2) { *err = "only mono/stereo"; break; }
      int bps = bits / 8;
      if (!((fmt == 1 && (bits == 16 || bits == 24)) || (fmt == 3 && bits == 32))) { *err = "only PCM16/24 or float32"; break; }
      uint64_t n = len / (uint64_t)(bps * ch);
      if (n == 0 || n > (uint64_t)sample_rate * 120) { *err = "length 0 or > 120 s"; break; }
      uint8_t *raw = malloc(len); out = malloc(n * 2 * sizeof(float));
      if (!raw || !out || fread(raw, 1, len, f) != len) { free(raw); free(out); out = NULL; *err = "short read"; break; }
      for (uint64_t i = 0; i < n; i++) for (int k = 0; k < 2; k++) {
        const uint8_t *p = raw + (i * ch + (k < ch ? k : 0)) * bps;
        float v;
        if (fmt == 3) { uint32_t u = rd32(p); memcpy(&v, &u, 4); }
        else if (bits == 16) v = (float)(int16_t)rd16(p) / 32768.0f;
        else { int32_t x = (int32_t)((uint32_t)p[0] << 8 | (uint32_t)p[1] << 16 | (uint32_t)p[2] << 24) >> 8; v = (float)x / 8388608.0f; }
        out[2 * i + k] = (v == v && v <= 4.0f && v >= -4.0f) ? v : 0.0f;
      }
      free(raw); *frames = (uint32_t)n; break;
    } else {
      if (fseek(f, (long)len + (len & 1), SEEK_CUR)) { *err = "bad chunk"; break; }
    }
  }
  fclose(f);
  return out;
}

/* ====================================================================== COLD ASSET HELPERS */
float xnc_asset_seam_ratio(const float *a, uint32_t n) {
  if (!a || n < 64) return 0.0f;
  double jump = 0, acc = 0;
  for (int c = 0; c < 2; c++) { double j = fabs((double)a[c] - (double)a[2 * (size_t)(n - 1) + c]); if (j > jump) jump = j; }
  for (uint32_t i = 1; i < n; i++) for (int c = 0; c < 2; c++) { double d = (double)a[2 * (size_t)i + c] - (double)a[2 * (size_t)(i - 1) + c]; acc += d * d; }
  double rms = sqrt(acc / (2.0 * (double)(n - 1)));
  return rms > 1e-9 ? (float)(jump / rms) : (jump > 1e-6 ? 1e6f : 0.0f);
}

uint32_t xnc_asset_make_loop(float *a, uint32_t n, uint32_t xfade) {
  if (!a || xfade < 16 || xfade * 4 > n) return n; /* unusable: keep the asset as is */
  uint32_t len = n - xfade;
  for (uint32_t i = 0; i < xfade; i++) {
    double t = (double)i / (double)xfade, wi = sin(M_PI_2 * t), wo = cos(M_PI_2 * t); /* equal power */
    for (int c = 0; c < 2; c++)
      a[2 * (size_t)i + c] = (float)(wi * a[2 * (size_t)i + c] + wo * a[2 * ((size_t)len + i) + c]);
  }
  return len; /* a[len-1] -> a[0] now continues the original signal (a[0] == old a[len]) */
}
