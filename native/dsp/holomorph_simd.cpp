// HOLO-SIMD-01: the per-sample loops of the Holomorph synthesizer (src/holomorph/02_kernel.js) as wasm32 SIMD128, two f64 lanes.
// Same formulas and the same contract as the four functions in `plainLoops` of that file, which stay as the fallback.
// Freestanding, no libc, no allocation. Embedded by tools/native/build_holomorph_wasm.sh.
#include <wasm_simd128.h>
#define EXPORT(name) extern "C" __attribute__((export_name(name), visibility("default")))

static constexpr int MAX = 128, LAYERS = 7;
// layer signals, then: weave source of the root (x, y), noise, bare circle (x, y), mix (left, right)
alignas(16) static double zx[LAYERS][MAX], zy[LAYERS][MAX], weaveX[MAX], weaveY[MAX], noise[MAX], coreX[MAX], coreY[MAX], mixL[MAX], mixR[MAX];
alignas(16) static double P[16];

EXPORT("zx") double* _zx() { return zx[0]; }
EXPORT("zy") double* _zy() { return zy[0]; }
EXPORT("weave") double* _weave() { return weaveX; }
EXPORT("noise") double* _noise() { return noise; }
EXPORT("mixL") double* _mixL() { return mixL; }
EXPORT("mixR") double* _mixR() { return mixR; }
EXPORT("args") double* _args() { return P; }

using V = v128_t;
static inline V add(V a, V b) { return wasm_f64x2_add(a, b); }
static inline V sub(V a, V b) { return wasm_f64x2_sub(a, b); }
static inline V mul(V a, V b) { return wasm_f64x2_mul(a, b); }
static inline V all(double a) { return wasm_f64x2_splat(a); }

struct C { double x, y; };
static inline C turn(C a, C b) { return { a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x }; }

// Turns (P0, P1) by the step (P2, P3), which itself turns by (P4, P5) before every sample. layer = LAYERS writes the weave source.
// The last point goes back to P0, P1.
EXPORT("circle") void circle(int layer, int n) {
  double* X = layer < LAYERS ? zx[layer] : weaveX; double* Y = layer < LAYERS ? zy[layer] : weaveY;
  C z = { P[0], P[1] }, w = { P[2], P[3] }; const C b = { P[4], P[5] };
  // four starting points, and for each of them the turn of four samples at once
  C at[4], far[4], ahead[8];
  for (int i = 0; i < 8; i++) { w = turn(w, b); ahead[i] = w; }
  for (int i = 0; i < 4; i++) {
    z = turn(z, ahead[i]); at[i] = z;
    C f = ahead[i + 1]; for (int k = 2; k <= 4; k++) if (i + k < 8) f = turn(f, ahead[i + k]);
    far[i] = f;
  }
  C b2 = turn(b, b), b4 = turn(b2, b2), b8 = turn(b4, b4), b16 = turn(b8, b8);
  V ax = wasm_f64x2_make(at[0].x, at[1].x), ay = wasm_f64x2_make(at[0].y, at[1].y), cx = wasm_f64x2_make(at[2].x, at[3].x), cy = wasm_f64x2_make(at[2].y, at[3].y);
  V fx = wasm_f64x2_make(far[0].x, far[1].x), fy = wasm_f64x2_make(far[0].y, far[1].y), gx = wasm_f64x2_make(far[2].x, far[3].x), gy = wasm_f64x2_make(far[2].y, far[3].y);
  const V bx = all(b16.x), by = all(b16.y);
  for (int i = 0; i < n; i += 4) {
    wasm_v128_store(X + i, ax); wasm_v128_store(Y + i, ay); wasm_v128_store(X + i + 2, cx); wasm_v128_store(Y + i + 2, cy);
    V t = sub(mul(ax, fx), mul(ay, fy)); ay = add(mul(ax, fy), mul(ay, fx)); ax = t;
    t = sub(mul(cx, gx), mul(cy, gy)); cy = add(mul(cx, gy), mul(cy, gx)); cx = t;
    t = sub(mul(fx, bx), mul(fy, by)); fy = add(mul(fx, by), mul(fy, bx)); fx = t;
    t = sub(mul(gx, bx), mul(gy, by)); gy = add(mul(gx, by), mul(gy, bx)); gx = t;
  }
  P[0] = X[n - 1]; P[1] = Y[n - 1];
}

// The root below itself: two maps of degree 2 or 3 with the poles P0…P3 moving by P4…P7 per sample; the bare circle goes to core.
EXPORT("abyss") void abyss(int three, int n) {
  const V one = all(1);
  V at = wasm_f64x2_make(1, 2);
  for (int i = 0; i < n; i += 2) {
    V x = wasm_v128_load(zx[0] + i), y = wasm_v128_load(zy[0] + i), cx = x, cy = y;
    for (int s = 0; s < 2; s++) {
      const V px = add(all(P[s * 2]), mul(all(P[4 + s * 2]), at)), py = add(all(P[s * 2 + 1]), mul(all(P[5 + s * 2]), at));
      const V dx = sub(x, px), dy = sub(y, py), xx = mul(dx, dx), yy = mul(dy, dy), xy = mul(dx, dy), iv = wasm_f64x2_div(one, add(xx, yy));
      const V ur = mul(sub(xx, yy), iv), ui = mul(add(xy, xy), iv), qx = mul(cx, cx), qy = mul(cy, cy), qxy = mul(cx, cy), sx = sub(qx, qy), sy = add(qxy, qxy);
      if (three) {
        const V ex = add(x, px), ey = add(y, py), ee = mul(ex, ex), ff = mul(ey, ey), ef = mul(ex, ey), jv = wasm_f64x2_div(one, add(ee, ff));
        const V vr = mul(sub(ee, ff), jv), vi = mul(add(ef, ef), jv), cr = sub(mul(ur, vr), mul(ui, vi)), ci = add(mul(ur, vi), mul(ui, vr));
        const V t = add(mul(cr, x), mul(ci, y)); y = sub(mul(ci, x), mul(cr, y)); x = t;
        const V u = sub(mul(sx, cx), mul(sy, cy)); cy = add(mul(sx, cy), mul(sy, cx)); cx = u;
      } else { x = ur; y = ui; cx = sx; cy = sy; }
    }
    wasm_v128_store(zx[0] + i, x); wasm_v128_store(zy[0] + i, y); wasm_v128_store(coreX + i, cx); wasm_v128_store(coreY + i, cy);
    at = add(at, all(2));
  }
}

// One orbit step: poles P0…P3 moving by P4…P7. parent = layer whose signal shifts the poles by P8 (LAYERS = weave source, -1 = none).
template <bool WOVEN, bool AIR> static void orbit(double* X, double* Y, const double* wx, const double* wy, int n) {
  const V ax = all(P[0]), ay = all(P[1]), bx = all(P[2]), by = all(P[3]), rax = all(P[4]), ray = all(P[5]), rbx = all(P[6]), rby = all(P[7]), rw = all(P[8]), one = all(1);
  V at = wasm_f64x2_make(1, 2);
  for (int i = 0; i < n; i += 2) {
    const V x = wasm_v128_load(X + i), y = wasm_v128_load(Y + i);
    V dx = sub(x, add(ax, mul(rax, at))), dy = sub(y, add(ay, mul(ray, at)));
    if (WOVEN) { dx = sub(dx, mul(rw, wasm_v128_load(wx + i))); dy = sub(dy, mul(rw, wasm_v128_load(wy + i))); }
    if (AIR) { const V a = wasm_v128_load(noise + i); dx = add(dx, a); dy = sub(dy, a); }
    const V ex = sub(x, add(bx, mul(rbx, at))), ey = sub(y, add(by, mul(rby, at)));
    const V wr = add(mul(dx, ex), mul(dy, ey)), wi = sub(mul(dy, ex), mul(dx, ey)), rr = mul(wr, wr), ii = mul(wi, wi), ri = mul(wr, wi);
    const V iv = wasm_f64x2_div(one, add(rr, ii)), cr = mul(sub(rr, ii), iv), ci = mul(add(ri, ri), iv);
    wasm_v128_store(X + i, sub(mul(x, cr), mul(y, ci))); wasm_v128_store(Y + i, add(mul(x, ci), mul(y, cr)));
    at = add(at, all(2));
  }
}
EXPORT("fold") void fold(int layer, int parent, int air, int n) {
  double *X = zx[layer], *Y = zy[layer];
  const double *wx = parent < 0 ? nullptr : parent < LAYERS ? zx[parent] : weaveX, *wy = parent < 0 ? nullptr : parent < LAYERS ? zy[parent] : weaveY;
  if (wx) { if (air) orbit<true, true>(X, Y, wx, wy, n); else orbit<true, false>(X, Y, wx, wy, n); }
  else if (air) orbit<false, true>(X, Y, wx, wy, n); else orbit<false, false>(X, Y, wx, wy, n);
}

// Adds a layer to both channels: gains P0, P1 moving by P2, P3; P4 = its level, P5 = level of the bare circle. Last sample → P0, P1.
EXPORT("mix") void mix(int layer, int n) {
  const V g = all(P[0]), h = all(P[1]), dg = all(P[2]), dh = all(P[3]), own = all(P[4]), bare = all(P[5]);
  const bool core = P[5] > 0;
  V at = wasm_f64x2_make(1, 2), x = all(0), y = x;
  for (int i = 0; i < n; i += 2) {
    x = mul(wasm_v128_load(zx[layer] + i), own); y = mul(wasm_v128_load(zy[layer] + i), own);
    if (core) { x = add(x, mul(wasm_v128_load(coreX + i), bare)); y = add(y, mul(wasm_v128_load(coreY + i), bare)); }
    x = mul(x, add(g, mul(dg, at))); y = mul(y, add(h, mul(dh, at)));
    wasm_v128_store(mixL + i, add(wasm_v128_load(mixL + i), sub(x, y))); wasm_v128_store(mixR + i, add(wasm_v128_load(mixR + i), add(x, y)));
    at = add(at, all(2));
  }
  P[0] = wasm_f64x2_extract_lane(x, 1); P[1] = wasm_f64x2_extract_lane(y, 1);
}
