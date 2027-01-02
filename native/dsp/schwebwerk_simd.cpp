// AETHER-SIMD-01: the per-sample loops of Aetherloom (src/ts/schwebwerk/engine.ts) as wasm32 SIMD128, two f64 lanes.
// The engine lays its buffers into `arena` and passes their addresses; control stays in TypeScript, where the same loops remain as
// the fallback. Freestanding, no libc, no allocation. Embedded by tools/native/build_schwebwerk_wasm.sh.
#include <wasm_simd128.h>
#define EXPORT(name) extern "C" __attribute__((export_name(name), visibility("default")))

static constexpr int PARTIALS = 12, TONES = 24, ROW = 26, BLOCK = 32;
// order of a voice's block, each ROW long: see `Voice` in engine.ts
enum { AMP = 0, WAS = ROW, SIDE = 2 * ROW, SIDEWAS = 3 * ROW, COS = 4 * ROW, SIN = 5 * ROW, DC = 6 * ROW, DS = 7 * ROW, AX = 8 * ROW, AY = 8 * ROW + PARTIALS };
alignas(16) static double arena[8192];
alignas(16) static double P[8];
EXPORT("arena") double* _arena() { return arena; }
EXPORT("args") double* _args() { return P; }

using V = v128_t;
static inline V add(V a, V b) { return wasm_f64x2_add(a, b); }
static inline V sub(V a, V b) { return wasm_f64x2_sub(a, b); }
static inline V mul(V a, V b) { return wasm_f64x2_mul(a, b); }
static inline V at(const double* p) { return wasm_v128_load(p); }
static inline double both(V a) { return wasm_f64x2_extract_lane(a, 0) + wasm_f64x2_extract_lane(a, 1); }

// Rotors go back only for tones that sound: a silent one beside them keeps its place (its step may not even be set yet).
static inline void keepRotor(double* v, int p, V c, V s) {
  const V none = wasm_f64x2_splat(0), on = wasm_v128_or(wasm_f64x2_ne(at(v + AMP + p), none), wasm_f64x2_ne(at(v + WAS + p), none));
  wasm_v128_store(v + COS + p, wasm_v128_bitselect(c, at(v + COS + p), on)); wasm_v128_store(v + SIN + p, wasm_v128_bitselect(s, at(v + SIN + p), on));
}

// Two pairs of neighbouring tones at once: every step of a rotor waits for the one before.
template <bool SINE, bool STEREO> static void four(double* v, int p, int q, double* X, double* Y, double* Z, int start, int count, bool keep) {
  const V part = wasm_f64x2_splat(1.0 / BLOCK), from = wasm_f64x2_splat(start);
  const V da = mul(sub(at(v + AMP + p), at(v + WAS + p)), part), db = mul(sub(at(v + AMP + q), at(v + WAS + q)), part);
  const V ea = mul(sub(at(v + SIDE + p), at(v + SIDEWAS + p)), part), eb = mul(sub(at(v + SIDE + q), at(v + SIDEWAS + q)), part);
  const V cp = at(v + DC + p), sp = at(v + DS + p), cq = at(v + DC + q), sq = at(v + DS + q);
  V a = add(at(v + WAS + p), mul(da, from)), b = add(at(v + WAS + q), mul(db, from)), e = add(at(v + SIDEWAS + p), mul(ea, from)), f = add(at(v + SIDEWAS + q), mul(eb, from));
  V c = at(v + COS + p), s = at(v + SIN + p), d = at(v + COS + q), t = at(v + SIN + q);
  for (int i = 0; i < count; i++) {
    const V n = sub(mul(c, cp), mul(s, sp)), m = sub(mul(d, cq), mul(t, sq));
    s = add(mul(c, sp), mul(s, cp)); c = n; t = add(mul(d, sq), mul(t, cq)); d = m;
    a = add(a, da); b = add(b, db);
    X[i] += both(add(mul(a, c), mul(b, d)));
    if (SINE) Y[i] += both(add(mul(a, s), mul(b, t)));
    if (STEREO) { e = add(e, ea); f = add(f, eb); Z[i] += both(add(mul(e, c), mul(f, d))); }
  }
  if (keep) { keepRotor(v, p, c, s); keepRotor(v, q, d, t); }
}
static bool sounds(const double* v, int p) { return v[AMP + p] != 0 || v[WAS + p] != 0 || v[AMP + p + 1] != 0 || v[WAS + p + 1] != 0; }

// Adds the tones of a voice: lower ones to X, Y (sine beside it) and Z (side), upper ones to X and Z. Upper rotors advance here; lower
// ones only with `keep`, otherwise `hear` does that. The last entry of a row is a silent tone that completes an odd number of pairs.
EXPORT("tones") void tones(double* v, double* X, double* Y, double* Z, int start, int count, int keep) {
  int list[PARTIALS + 2], n = 0; bool wide = false;
  for (int p = 0; p < PARTIALS; p += 2) if (sounds(v, p)) { list[n++] = p; wide |= v[SIDE + p] != 0 || v[SIDEWAS + p] != 0 || v[SIDE + p + 1] != 0 || v[SIDEWAS + p + 1] != 0; }
  if (n & 1) list[n++] = TONES;
  for (int i = 0; i < n; i += 2) if (wide) four<true, true>(v, list[i], list[i + 1], X, Y, Z, start, count, keep); else four<true, false>(v, list[i], list[i + 1], X, Y, Z, start, count, keep);
  n = 0;
  for (int p = PARTIALS; p < TONES; p += 2) if (sounds(v, p)) list[n++] = p;
  if (n & 1) list[n++] = TONES;
  for (int i = 0; i < n; i += 2) four<false, true>(v, list[i], list[i + 1], X, Y, Z, start, count, true);
}

// The finished voice: kept in `own`, added to one or two sums (second may be null) and placed between left and right.
// P0, P1 = gain and its step per sample, P2…P5 the same for cosine and sine of the stereo angle.
EXPORT("spread") void spread(const double* X, const double* Y, const double* Z, double* own, double* sum, double* more, double* L, double* R, int count) {
  const V dg = wasm_f64x2_splat(2 * P[1]), dx = wasm_f64x2_splat(2 * P[3]), dy = wasm_f64x2_splat(2 * P[5]);
  V g = wasm_f64x2_make(P[0] + P[1], P[0] + 2 * P[1]), tx = wasm_f64x2_make(P[2] + P[3], P[2] + 2 * P[3]), ty = wasm_f64x2_make(P[4] + P[5], P[4] + 2 * P[5]);
  for (int i = 0; i < count; i += 2) {
    const V x = at(X + i), a = mul(x, tx), b = mul(at(Y + i), ty), z = at(Z + i);
    wasm_v128_store(own + i, x); wasm_v128_store(sum + i, add(at(sum + i), x));
    if (more) wasm_v128_store(more + i, add(at(more + i), x));
    wasm_v128_store(L + i, add(at(L + i), mul(g, add(sub(a, b), z)))); wasm_v128_store(R + i, add(at(R + i), mul(g, sub(add(a, b), z))));
    g = add(g, dg); tx = add(tx, dx); ty = add(ty, dy);
  }
}

// What a voice listens to: a - b + c + d + e.
EXPORT("gather") void gather(double* X, const double* a, const double* b, const double* c, const double* d, const double* e, int count) {
  for (int i = 0; i < count; i += 2) wasm_v128_store(X + i, add(add(add(sub(at(a + i), at(b + i)), at(c + i)), at(d + i)), at(e + i)));
}

// Listening: what sounds at every partial, turned down to 0 Hz, two samples at a time. Advances the rotors.
EXPORT("hear") void hear(double* v, const double* X, int count) {
  int list[PARTIALS + 2], n = 0;
  for (int p = 0; p < PARTIALS; p += 2) if (sounds(v, p)) list[n++] = p;
  if (n & 1) list[n++] = TONES;
  double spare[4] = { 0, 0, 0, 0 };
  for (int i = 0; i < n; i += 2) {
    const int p = list[i], q = list[i + 1];
    double *ap = v + AX + p, *bp = v + AY + p, *aq = q == TONES ? spare : v + AX + q, *bq = q == TONES ? spare + 2 : v + AY + q;
    const V dc = at(v + DC + p), ds = at(v + DS + p), ec = at(v + DC + q), es = at(v + DS + q), dd = mul(dc, ds), ee = mul(ec, es);
    const V cp = sub(mul(dc, dc), mul(ds, ds)), sp = add(dd, dd), cq = sub(mul(ec, ec), mul(es, es)), sq = add(ee, ee);
    V c = at(v + COS + p), s = at(v + SIN + p), d = at(v + COS + q), t = at(v + SIN + q), a = at(ap), b = at(bp), e = at(aq), f = at(bq);
    for (int k = 0; k < count; k += 2) {
      const V x = wasm_f64x2_splat(X[k] + X[k + 1]), m = sub(mul(c, cp), mul(s, sp)), o = sub(mul(d, cq), mul(t, sq));
      s = add(mul(c, sp), mul(s, cp)); c = m; t = add(mul(d, sq), mul(t, cq)); d = o;
      a = add(a, mul(x, c)); b = sub(b, mul(x, s)); e = add(e, mul(x, d)); f = sub(f, mul(x, t));
    }
    keepRotor(v, p, c, s); keepRotor(v, q, d, t);
    wasm_v128_store(ap, a); wasm_v128_store(bp, b); wasm_v128_store(aq, e); wasm_v128_store(bq, f);
  }
}
