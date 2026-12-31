/**
 * Wave Editor Spectral Paint — Pure Stroke Geometry, Morph/Lift Math & Overlay/Live Rasterizers.
 *
 * Strictly typed, zero-DOM mathematical & pixel-buffer core extracted from
 * `src/post-oct/015d-xen-wave-spaint-strokes-and-overlay-w01.js`. Compiled into
 * `js-015d2-xen-chunk-wave-spaint` as `__XenTs_spectralPaintStrokeAndOverlay`.
 */

import type { SpectralLayout } from './spectralPaint';

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));

const LOG20 = 20 * Math.LOG10E;
const LOG40 = 40 * Math.LOG10E;

const LIFT_OVERLAY_COLORS: readonly (readonly [number, number, number])[] = [
  [103, 232, 249],
  [244, 114, 182],
  [251, 191, 36],
  [52, 211, 153]
];

let sharedPow10Lvl: Float32Array | null = null;
function getPow10Lvl(): Float32Array {
  if (!sharedPow10Lvl) {
    const tbl = new Float32Array(256);
    for (let i = 0; i < 256; i++) tbl[i] = Math.pow(10, i / 20);
    sharedPow10Lvl = tbl;
  }
  return sharedPow10Lvl;
}

// ---------------------------------------------------------------------------
// 1. Clone-Lasso Polygon Metrics, Feathered Mask & Zero-Alloc Bilinear Sampler
// ---------------------------------------------------------------------------

export interface LassoTracePoint {
  readonly x: number;
  readonly y: number;
  readonly frame: number;
  readonly u: number;
}

export interface LassoPolygonPoint {
  readonly frame: number;
  readonly u: number;
}

export interface LassoPolygonMetrics {
  readonly screenArea: number;
  readonly cf: number;
  readonly cu: number;
  readonly f0: number;
  readonly f1: number;
  readonly u0: number;
  readonly u1: number;
  readonly pts: LassoPolygonPoint[];
}

export function computeLassoPolygonMetrics(
  pts: readonly LassoTracePoint[]
): LassoPolygonMetrics {
  const n = pts.length;
  let screenArea = 0;
  let A = 0;
  let cf = 0;
  let cu = 0;
  let f0 = Infinity;
  let f1 = -Infinity;
  let u0 = Infinity;
  let u1 = -Infinity;
  const outPts: LassoPolygonPoint[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    screenArea += a.x * b.y - b.x * a.y;
    const cr = a.frame * b.u - b.frame * a.u;
    A += cr;
    cf += (a.frame + b.frame) * cr;
    cu += (a.u + b.u) * cr;
    if (a.frame < f0) f0 = a.frame;
    if (a.frame > f1) f1 = a.frame;
    if (a.u < u0) u0 = a.u;
    if (a.u > u1) u1 = a.u;
    outPts[i] = { frame: a.frame, u: a.u };
  }

  screenArea = Math.abs(screenArea) / 2;
  if (Math.abs(A) > 1e-12) {
    cf /= 3 * A;
    cu /= 3 * A;
  } else if (n > 0) {
    let sumF = 0;
    let sumU = 0;
    for (let i = 0; i < n; i++) {
      sumF += pts[i].frame;
      sumU += pts[i].u;
    }
    cf = sumF / n;
    cu = sumU / n;
  } else {
    cf = 0;
    cu = 0;
  }

  return { screenArea, cf, cu, f0, f1, u0, u1, pts: outPts };
}

export interface CloneLassoMaskOptions {
  readonly pts: readonly LassoPolygonPoint[];
  readonly chans: readonly number[];
  readonly gainChannels: readonly Float32Array[];
  readonly rows: number;
  readonly hop: number;
  readonly coreN: number;
  readonly layFirst: number;
  readonly layFrames: number;
  readonly framesPerPx: number;
  readonly uPerPx: number;
  readonly hardness: number;
  readonly profile: string;
}

export interface CloneLassoMaskResult {
  readonly c0: number;
  readonly r0: number;
  readonly w: number;
  readonly h: number;
  readonly mask: Float32Array[];
}

/**
 * Rasterizes a traced clone-lasso polygon into feathered per-channel weights over
 * session STFT cells, modulated by the background gain field so erased spots stay erased.
 */
export function buildCloneLassoMask(
  opts: CloneLassoMaskOptions
): CloneLassoMaskResult | null {
  const {
    pts,
    chans,
    gainChannels,
    rows: R,
    hop: HOP,
    coreN,
    layFirst,
    layFrames: M,
    framesPerPx,
    uPerPx,
    hardness,
    profile
  } = opts;
  const n = pts.length;
  if (n < 3) return null;

  const colOrigin = layFirst + coreN / 2;
  const pcC = new Float64Array(n);
  const pcR = new Float64Array(n);
  let minC = Infinity;
  let maxC = -Infinity;
  let minR = Infinity;
  let maxR = -Infinity;

  for (let i = 0; i < n; i++) {
    const qc = (pts[i].frame - colOrigin) / HOP;
    const qr = pts[i].u * (R - 1);
    pcC[i] = qc;
    pcR[i] = qr;
    if (qc < minC) minC = qc;
    if (qc > maxC) maxC = qc;
    if (qr < minR) minR = qr;
    if (qr > maxR) maxR = qr;
  }

  const c0 = Math.max(0, Math.floor(minC));
  const c1 = Math.min(M - 1, Math.ceil(maxC));
  const r0 = Math.max(0, Math.floor(minR));
  const r1 = Math.min(R - 1, Math.ceil(maxR));
  if (c0 > c1 || r0 > r1) return null;

  const sx = HOP / framesPerPx;
  const sy = 1 / ((R - 1) * uPerPx);
  const feather = 2 + (1 - (profile === 'hard' ? 1 : hardness)) * 18;
  const w = c1 - c0 + 1;
  const h = r1 - r0 + 1;

  const pxX = new Float64Array(n);
  const pxY = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    pxX[i] = pcC[i] * sx;
    pxY[i] = pcR[i] * sy;
  }

  const base = new Float32Array(w * h);
  for (let c = c0; c <= c1; c++) {
    const x = c * sx;
    const colBase = (c - c0) * h;
    for (let r = r0; r <= r1; r++) {
      const y = r * sy;
      let inside = false;
      let d2 = Infinity;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const xi = pxX[i];
        const yi = pxY[i];
        const xj = pxX[j];
        const yj = pxY[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
          inside = !inside;
        }
        const ex = xi - xj;
        const ey = yi - yj;
        const L2 = ex * ex + ey * ey;
        const t = L2 > 0 ? clamp(((x - xj) * ex + (y - yj) * ey) / L2, 0, 1) : 0;
        const dx = xj + t * ex - x;
        const dy = yj + t * ey - y;
        const dd = dx * dx + dy * dy;
        if (dd < d2) d2 = dd;
      }
      if (!inside) continue;
      const t = Math.min(1, Math.sqrt(d2) / feather);
      base[colBase + (r - r0)] = t * t * (3 - 2 * t);
    }
  }

  const mask: Float32Array[] = chans.map((ch) => {
    const m = new Float32Array(w * h);
    const gainCh = gainChannels[ch];
    for (let c = c0; c <= c1; c++) {
      const colBase = (c - c0) * h;
      const fieldCol = c * R;
      for (let r = r0; r <= r1; r++) {
        const idx = colBase + (r - r0);
        const bv = base[idx];
        if (bv) m[idx] = bv * Math.max(0, gainCh[fieldCol + r]);
      }
    }
    return m;
  });

  return { c0, r0, w, h, mask };
}

/** Zero-allocation bilinear sample from a column-major Float32Array mask of size (w × h). */
export function sampleBilinearMask(
  mask: Float32Array,
  w: number,
  h: number,
  x: number,
  y: number
): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const omx = 1 - fx;
  const omy = 1 - fy;
  const k00 = omx * omy;
  const k10 = fx * omy;
  const k01 = omx * fy;
  const k11 = fx * fy;
  let v = 0;
  if (xi >= 0 && xi < w) {
    const row0 = xi * h;
    if (yi >= 0 && yi < h && k00 > 0) v += k00 * mask[row0 + yi];
    if (yi + 1 >= 0 && yi + 1 < h && k01 > 0) v += k01 * mask[row0 + yi + 1];
  }
  if (xi + 1 >= 0 && xi + 1 < w) {
    const row1 = (xi + 1) * h;
    if (yi >= 0 && yi < h && k10 > 0) v += k10 * mask[row1 + yi];
    if (yi + 1 >= 0 && yi + 1 < h && k11 > 0) v += k11 * mask[row1 + yi + 1];
  }
  return v;
}

// ---------------------------------------------------------------------------
// 2. Chaos-Stern Warp Shape & Elastic Rubber-Band Space-Lift Geometry
// ---------------------------------------------------------------------------

export interface StarWarpShapeOptions {
  readonly mode: string;
  readonly col: number;
  readonly row: number;
  readonly rc: number;
  readonly rr: number;
  readonly inner: number;
  readonly dc: number;
  readonly dr: number;
  readonly rows: number;
  readonly frames: number;
  readonly intensity: number;
  readonly kernFn: (d: number, inner: number) => number;
}

export interface StarWarpShapeResult {
  readonly c0: number;
  readonly c1: number;
  readonly r0: number;
  readonly r1: number;
  readonly field: 'dy' | 'dx';
  readonly key: string;
  at(c: number, r: number): number;
}

/**
 * Computes the incremental displacement shape for Radial or Tempo Chaos-Stern warps.
 * Radial spreads/contracts log-frequency above & below the pivot; Tempo uses a monotone
 * piecewise-linear time map so frames are never read backwards.
 */
export function computeStarWarpShape(opts: StarWarpShapeOptions): StarWarpShapeResult {
  const { mode, col, row, rc, rr, inner, dc, dr, rows: R, frames: M, intensity: I, kernFn } = opts;

  if (mode === 'radial') {
    const a = clamp((4 * I * dr) / (R - 1), -1.2, 1.2);
    const bal = clamp(dc / (2 * rc), -0.9, 0.9);
    const aU = a * (1 + bal);
    const aL = a * (1 - bal);
    const up = row / (R - 1);
    const kU = 1 - Math.exp(-aU);
    const kL = 1 - Math.exp(-aL);
    const c0 = Math.max(0, Math.floor(col - rc));
    const c1 = Math.min(M - 1, Math.ceil(col + rc));
    return {
      c0,
      c1,
      r0: 0,
      r1: R - 1,
      field: 'dy',
      key: aU.toFixed(4) + '|' + aL.toFixed(4),
      at(c: number, r: number): number {
        const wt = kernFn(Math.abs(c - col) / rc, inner);
        if (!wt) return 0;
        const u = r / (R - 1);
        return wt * (u - up) * (u > up ? kU : kL);
      }
    };
  }

  const sF = Math.exp(clamp((1.1 * I * dc) / rc, -1.1, 1.1));
  const W = 2 * rc;
  const W1 = sF >= 1 ? W / 2 : (sF * W) / 2;
  const outer = (W - W1 / sF) / (W - W1);
  const mapDelta = (d: number): number => {
    const x = Math.abs(d);
    const t = x <= W1 ? x / sF : W1 / sF + (x - W1) * outer;
    return d < 0 ? -t : t;
  };
  const c0 = Math.max(0, Math.floor(col - W));
  const c1 = Math.min(M - 1, Math.ceil(col + W));
  const r0 = Math.max(0, Math.floor(row - rr));
  const r1 = Math.min(R - 1, Math.ceil(row + rr));

  return {
    c0,
    c1,
    r0,
    r1,
    field: 'dx',
    key: sF.toFixed(4),
    at(c: number, r: number): number {
      const wr = kernFn(Math.abs(r - row) / rr, inner);
      if (!wr) return 0;
      const d = c - col;
      if (Math.abs(d) >= W) return 0;
      return wr * (d - mapDelta(d));
    }
  };
}

export interface ElasticLiftPlanOptions {
  readonly col: number;
  readonly row: number;
  readonly rc: number;
  readonly r0: number;
  readonly r1: number;
  readonly dc: number;
  readonly dr: number;
  readonly sx: number;
  readonly sy: number;
  readonly kx: number;
  readonly ky: number;
  readonly rows: number;
  readonly frames: number;
  readonly tipKernFn: (d: number) => number;
}

export interface ElasticLiftPlan {
  readonly a: number;
  readonly bR: number;
  readonly ct0: number;
  readonly t0: number;
  readonly t1: number;
  readonly q0: number;
  readonly q1: number;
  phi(tc: number): number;
  tInv(tc: number, r: number): number;
}

/**
 * Builds the elastic rubber-band coordinate inverse (`tInv`), flank curve (`phi`),
 * and target cell bounding box (`t0..t1`, `q0..q1`) for Space-Lift Morph drags.
 */
export function computeElasticLiftPlan(opts: ElasticLiftPlanOptions): ElasticLiftPlan {
  const {
    col: lCol,
    row: lRow,
    rc: Rc,
    r0,
    r1,
    dc,
    dr,
    sx,
    sy,
    kx: lKx,
    ky: lKy,
    rows: R,
    frames: M,
    tipKernFn
  } = opts;

  const a = lCol - Rc;
  const bR = lCol + Rc;
  const maxD = 0.85 * Rc;
  const maxH = 0.4 * Rc;
  const invSx = 1 / Math.max(1e-9, sx);
  const del = (r: number): number => clamp(dc + lKx * (r - lRow), -maxD, maxD);
  const ct0 = lCol + del(lRow);

  const tInv = (tc: number, r: number): number => {
    if (tc <= a || tc >= bR) return tc;
    const d = del(r);
    const h = Math.min(maxH, 0.9 * (Rc - Math.abs(d)) * invSx);
    const s1 = lCol - h;
    const t1 = lCol + d - sx * h;
    const s2 = lCol + h;
    const t2 = lCol + d + sx * h;
    if (tc <= t1) return a + ((tc - a) * (s1 - a)) / Math.max(1e-9, t1 - a);
    if (tc <= t2) return s1 + ((tc - t1) * (s2 - s1)) / Math.max(1e-9, t2 - t1);
    return s2 + ((tc - t2) * (bR - s2)) / Math.max(1e-9, bR - t2);
  };

  const phi = (tc: number): number =>
    tc <= a || tc >= bR
      ? 0
      : tipKernFn(
          tc < ct0
            ? (ct0 - tc) / Math.max(1e-6, ct0 - a)
            : (tc - ct0) / Math.max(1e-6, bR - ct0)
        );

  const t0 = Math.max(0, Math.floor(a) - 1);
  const t1 = Math.min(M - 1, Math.ceil(bR) + 1);
  let qa = Infinity;
  let qb = -Infinity;
  const rowEnds = [r0, r1];
  const xEnds = [a - ct0, bR - ct0];
  for (let ri = 0; ri < 2; ri++) {
    const r = rowEnds[ri];
    for (let f = 0; f <= 1; f++) {
      for (let xi = 0; xi < 2; xi++) {
        const v = lRow + (r - lRow) * (1 + (sy - 1) * f) + f * (dr + lKy * xEnds[xi]);
        if (v < qa) qa = v;
        if (v > qb) qb = v;
      }
    }
  }
  const q0 = Math.max(0, Math.floor(qa) - 1);
  const q1 = Math.min(R - 1, Math.ceil(qb) + 1);

  return { a, bR, ct0, t0, t1, q0, q1, phi, tInv };
}

// ---------------------------------------------------------------------------
// 3. Spectral Edit Overlay Pixel Rasterizers (Zero-DOM Uint8ClampedArray)
// ---------------------------------------------------------------------------

export type FieldPlanes = Record<string, Float32Array[] | undefined>;

export interface LayerOverlayEntry {
  readonly fields: FieldPlanes | null | undefined;
  readonly rgb: readonly [number, number, number];
  readonly opacity: number;
  readonly offsetCols: number;
  readonly offsetRows: number;
}

export interface RasterizeLayerColorOverlayOptions {
  readonly px: Uint8ClampedArray;
  readonly layers: readonly LayerOverlayEntry[];
  readonly ch: number;
  readonly c0: number;
  readonly c1: number;
  readonly r0: number;
  readonly r1: number;
  readonly rows: number;
  readonly frames: number;
  readonly liftSlots: readonly (readonly string[])[];
}

/**
 * Alpha-over composites all effective spectral layers in their signature palette colors
 * into the target RGBA pixel strip `px` (`(c1-c0+1) × (r1-r0+1) × 4`).
 */
export function rasterizeLayerColorOverlay(
  opts: RasterizeLayerColorOverlayOptions
): void {
  const { px, layers, ch, c0, c1, r0, r1, rows: R, frames: M, liftSlots } = opts;
  const w = c1 - c0 + 1;
  px.fill(0);

  for (let li = 0; li < layers.length; li++) {
    const layer = layers[li];
    const LF = layer.fields;
    if (!LF) continue;
    const rgb = layer.rgb;
    const alpha = clamp(layer.opacity, 0, 1);
    const offC = layer.offsetCols | 0;
    const offR = layer.offsetRows | 0;

    const G = LF.gain?.[ch];
    const D = LF.dy?.[ch];
    const X = LF.dx?.[ch];
    const AD = LF.add?.[ch];
    const LVF = LF.lv?.[ch];
    const PINF = LF.pin?.[ch];
    const BL = LF.blur?.[ch];
    const GT = LF.gate?.[ch];
    const SM = LF.smear?.[ch];
    const DG = LF.dodge?.[ch];
    const PH = LF.phase?.[ch];
    const WD = LF.width?.[ch];
    const FZ = LF.freeze?.[ch];

    const names = Object.keys(LF);
    const FXS: Float32Array[] = [];
    const DNS: Float32Array[] = [];
    for (let ni = 0; ni < names.length; ni++) {
      const name = names[ni];
      const plane = LF[name]?.[ch];
      if (!plane) continue;
      if (name.startsWith('fx:')) FXS.push(plane);
      else if (name.startsWith('dn:')) DNS.push(plane);
    }
    const LGS: Float32Array[] = [];
    for (let si = 0; si < liftSlots.length; si++) {
      const lgName = liftSlots[si][2];
      const lgPlane = lgName ? LF[lgName]?.[ch] : undefined;
      if (lgPlane) LGS.push(lgPlane);
    }

    for (let c = c0; c <= c1; c++) {
      const sc = c - offC;
      if (sc < 0 || sc >= M) continue;
      const soff = sc * R;
      const cOff = c - c0;
      for (let r = r0; r <= r1; r++) {
        const sr2 = r - offR;
        if (sr2 < 0 || sr2 >= R) continue;
        const i = soff + sr2;
        let str = 0;
        if (G) {
          const gv = G[i] * (LVF ? 1 - LVF[i] : 1);
          if (gv > 1.001) str = Math.max(str, Math.min(1, Math.log2(gv) / 2.5));
          else if (gv < 0.999) str = Math.max(str, 1 - gv);
        }
        if (D || X) {
          const mv = Math.min(
            1,
            (D ? (Math.abs(D[i]) * R) / 20 : 0) + (X ? Math.abs(X[i]) / 8 : 0)
          );
          if (mv > 0.02) str = Math.max(str, mv);
        }
        if (AD && AD[i] > 1e-4) str = Math.max(str, Math.min(1, 0.35 + AD[i]));
        if (PINF && PINF[i] > 0.02) str = Math.max(str, PINF[i]);
        for (let k = 0; k < LGS.length; k++) if (LGS[k][i] > 0.02) str = Math.max(str, LGS[k][i]);
        for (let k = 0; k < FXS.length; k++) if (FXS[k][i] > 1e-3) str = Math.max(str, FXS[k][i]);
        for (let k = 0; k < DNS.length; k++) if (DNS[k][i] > 1e-3) str = Math.max(str, DNS[k][i]);
        if (BL && BL[i]) str = Math.max(str, Math.abs(BL[i]));
        if (DG && DG[i]) str = Math.max(str, Math.abs(DG[i]));
        if (SM && SM[i]) str = Math.max(str, SM[i]);
        if (GT && GT[i]) str = Math.max(str, Math.abs(GT[i]));
        if (PH && PH[i]) str = Math.max(str, Math.abs(PH[i]));
        if (WD && WD[i]) str = Math.max(str, Math.abs(WD[i]));
        if (FZ && FZ[i]) str = Math.max(str, FZ[i]);
        if (!(str > 1e-3)) continue;

        const sa = clamp(str * alpha * 0.72, 0, 0.86);
        const o = ((r1 - r) * w + cOff) * 4;
        const da = px[o + 3] / 255;
        const outA = sa + da * (1 - sa);
        if (outA > 1e-5) {
          const invOut = 1 / outA;
          const keepDa = da * (1 - sa);
          px[o] = (rgb[0] * sa + px[o] * keepDa) * invOut;
          px[o + 1] = (rgb[1] * sa + px[o + 1] * keepDa) * invOut;
          px[o + 2] = (rgb[2] * sa + px[o + 2] * keepDa) * invOut;
          px[o + 3] = outA * 255;
        }
      }
    }
  }
}

export interface RasterizeCompositeFieldOverlayOptions {
  readonly px: Uint8ClampedArray;
  readonly fields: FieldPlanes;
  readonly ch: number;
  readonly c0: number;
  readonly c1: number;
  readonly r0: number;
  readonly r1: number;
  readonly rows: number;
  readonly fxNames: readonly string[];
  readonly dnNames: readonly string[];
  readonly liftSlots: readonly (readonly string[])[];
}

/**
 * Overwrites every RGBA pixel in `px` with the standard edit-type tint color
 * (crossing lift slots, pin shield, morph, FX, donor, additive, gain, blur, dodge,
 * smear, gate, phase, width, freeze).
 */
export function rasterizeCompositeFieldOverlay(
  opts: RasterizeCompositeFieldOverlayOptions
): void {
  const { px, fields: F, ch, c0, c1, r0, r1, rows: R, fxNames, dnNames, liftSlots } = opts;
  const w = c1 - c0 + 1;
  const G = F.gain?.[ch];
  const D = F.dy?.[ch];
  const X = F.dx?.[ch];
  if (!G || !D || !X) {
    px.fill(0);
    return;
  }

  const FXS: Float32Array[] = [];
  for (let i = 0; i < fxNames.length; i++) {
    const plane = F[fxNames[i]]?.[ch];
    if (plane) FXS.push(plane);
  }
  const DNS: Float32Array[] = [];
  for (let i = 0; i < dnNames.length; i++) {
    const plane = F[dnNames[i]]?.[ch];
    if (plane) DNS.push(plane);
  }

  const AD = F.add?.[ch];
  const BL = F.blur?.[ch];
  const GT = F.gate?.[ch];
  const SM = F.smear?.[ch];
  const DG = F.dodge?.[ch];
  const PH = F.phase?.[ch];
  const WD = F.width?.[ch];
  const FZ = F.freeze?.[ch];
  const LVF = F.lv?.[ch];
  const PINF = F.pin?.[ch];

  const LGS: { plane: Float32Array; color: readonly [number, number, number] }[] = [];
  for (let si = 0; si < liftSlots.length; si++) {
    const lgName = liftSlots[si][2];
    const plane = lgName ? F[lgName]?.[ch] : undefined;
    if (plane) {
      LGS.push({
        plane,
        color: LIFT_OVERLAY_COLORS[si % LIFT_OVERLAY_COLORS.length]
      });
    }
  }

  for (let c = c0; c <= c1; c++) {
    const fieldCol = c * R;
    const cOff = c - c0;
    for (let r = r0; r <= r1; r++) {
      const i = fieldCol + r;
      const o = ((r1 - r) * w + cOff) * 4;
      const gain = G[i] * (LVF ? 1 - LVF[i] : 1);
      const moved = Math.min(1, (Math.abs(D[i]) * R) / 20 + Math.abs(X[i]) / 8);

      let lifted = 0;
      let lc = LIFT_OVERLAY_COLORS[0];
      for (let li = 0; li < LGS.length; li++) {
        const lv = LGS[li].plane[i];
        if (lv > lifted) {
          lifted = lv;
          lc = LGS[li].color;
        }
      }

      const pinned = PINF ? PINF[i] : 0;
      let fxv = 0;
      for (let k = 0; k < FXS.length; k++) if (FXS[k][i] > fxv) fxv = FXS[k][i];
      let dnv = 0;
      for (let k = 0; k < DNS.length; k++) if (DNS[k][i] > dnv) dnv = DNS[k][i];

      let cr = 0;
      let cg = 0;
      let cb = 0;
      let a = 0;

      if (lifted > 0.02) {
        cr = lc[0];
        cg = lc[1];
        cb = lc[2];
        a = Math.min(1, lifted) * 0.7;
      } else if (pinned > 0.02) {
        cr = 99;
        cg = 102;
        cb = 241;
        a = Math.min(1, pinned) * 0.55;
      } else if (moved > 0.02) {
        cr = 192;
        cg = 132;
        cb = 252;
        a = moved * 0.75;
      } else if (fxv > 1e-3) {
        cr = 251;
        cg = 113;
        cb = 60;
        a = fxv * 0.7;
      } else if (dnv > 1e-3) {
        cr = 244;
        cg = 114;
        cb = 208;
        a = dnv * 0.7;
      } else if (AD && AD[i] > 1e-4) {
        cr = 255;
        cg = 196;
        cb = 92;
        a = Math.min(1, 0.35 + AD[i]) * 0.7;
      } else if (gain > 1.001) {
        const t = Math.min(1, Math.log2(gain) / 2.5);
        cr = 255;
        cg = 226;
        cb = 150;
        a = t * 0.6;
      } else if (gain < 0.999) {
        cr = 244;
        cg = 63;
        cb = 94;
        a = (1 - gain) * 0.55;
      } else if (BL && BL[i]) {
        cr = 125;
        cg = 211;
        cb = 252;
        a = Math.abs(BL[i]) * 0.6;
      } else if (DG && DG[i]) {
        const pos = DG[i] > 0;
        cr = pos ? 254 : 146;
        cg = pos ? 240 : 94;
        cb = pos ? 138 : 62;
        a = Math.abs(DG[i]) * 0.6;
      } else if (SM && SM[i]) {
        cr = 244;
        cg = 114;
        cb = 182;
        a = SM[i] * 0.6;
      } else if (GT && GT[i]) {
        cr = 148;
        cg = 163;
        cb = 184;
        a = Math.abs(GT[i]) * 0.6;
      } else if (PH && PH[i]) {
        const pos = PH[i] > 0;
        cr = pos ? 45 : 251;
        cg = pos ? 212 : 146;
        cb = pos ? 191 : 60;
        a = Math.abs(PH[i]) * 0.6;
      } else if (WD && WD[i]) {
        const pos = WD[i] > 0;
        cr = pos ? 74 : 226;
        cg = pos ? 222 : 232;
        cb = pos ? 128 : 240;
        a = Math.abs(WD[i]) * 0.6;
      } else if (FZ && FZ[i]) {
        cr = 224;
        cg = 242;
        cb = 254;
        a = FZ[i] * 0.7;
      }

      px[o] = cr;
      px[o + 1] = cg;
      px[o + 2] = cb;
      px[o + 3] = a * 255;
    }
  }
}

// ---------------------------------------------------------------------------
// 4. Live Warped Spectrogram Preview Engine (Zero-DOM Uint32Array Strip)
// ---------------------------------------------------------------------------

export interface LivePreviewYTable {
  readonly key: string;
  readonly uY: Float32Array;
  readonly r0Y: Int32Array;
  readonly r1Y: Int32Array;
  readonly rfY: Float32Array;
  readonly omrfY: Float32Array;
  readonly densY: Float32Array;
}

export function buildLivePreviewYTable(
  laneH: number,
  fLo: number,
  fHi: number,
  rows: number,
  sr: number,
  coreN: number,
  minHz: number,
  maxHz: number,
  uToHz: (u: number, sr: number) => number
): LivePreviewYTable {
  const key = `${laneH}|${fLo}|${fHi}|${sr}`;
  const fw = fHi - fLo;
  const uY = new Float32Array(laneH);
  const r0Y = new Int32Array(laneH);
  const r1Y = new Int32Array(laneH);
  const rfY = new Float32Array(laneH);
  const omrfY = new Float32Array(laneH);
  const densY = new Float32Array(laneH);
  const L = Math.log(maxHz / minHz);
  const binHz = sr / coreN;

  for (let y = 0; y < laneH; y++) {
    const u = fLo + fw * (1 - (y + 0.5) / laneH);
    const rowF = clamp(u, 0, 1) * (rows - 1);
    const r0 = rowF | 0;
    const r1 = Math.min(rows - 1, r0 + 1);
    const rf = rowF - r0;
    uY[y] = u;
    r0Y[y] = r0;
    r1Y[y] = r1;
    rfY[y] = rf;
    omrfY[y] = 1 - rf;
    densY[y] = 0.125 * Math.sqrt(Math.min(1, ((rows - 1) * binHz) / (uToHz(u, sr) * L)));
  }

  return { key, uY, r0Y, r1Y, rfY, omrfY, densY };
}

export interface LivePreviewFxLaneEntry {
  readonly A: Float32Array;
  readonly lv: Uint8Array | null;
}

export interface LivePreviewLiftLaneEntry {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly gain: Float32Array;
}

export interface RenderLiveSpectrogramStripOptions {
  readonly px: Uint32Array;
  readonly lut: Uint32Array;
  readonly baseLevels: Uint8Array;
  readonly fields: FieldPlanes;
  readonly yTable: LivePreviewYTable;
  readonly lay: SpectralLayout;
  readonly rows: number;
  readonly hop: number;
  readonly coreN: number;
  readonly taperFn: (lay: SpectralLayout, col: number) => number;
  readonly W: number;
  readonly x0: number;
  readonly ux0: number;
  readonly ux1: number;
  readonly rw: number;
  readonly lanes: number;
  readonly channelCount: number;
  readonly laneH: number;
  readonly viewStart: number;
  readonly span: number;
  readonly fLo: number;
  readonly fHi: number;
  readonly laneFx: readonly (readonly LivePreviewFxLaneEntry[])[];
  readonly laneDn: readonly (readonly Float32Array[])[];
  readonly laneLift: readonly (readonly LivePreviewLiftLaneEntry[])[] | null;
}

/**
 * Renders the warped live-preview spectrogram strip `[ux0..ux1)` into the packed
 * RGBA `Uint32Array` buffer `px` using bilinear field interpolation, Space-Lift
 * power summation, additive synthesis density, wet FX blend, and donor glow.
 */
export function renderLiveSpectrogramStrip(
  opts: RenderLiveSpectrogramStripOptions
): void {
  const {
    px,
    lut,
    baseLevels: lv,
    fields: F,
    yTable,
    lay,
    rows: R,
    hop: HOP,
    coreN,
    taperFn,
    W,
    x0,
    ux0,
    ux1,
    rw,
    lanes,
    channelCount: C,
    laneH,
    viewStart,
    span,
    fLo,
    fHi,
    laneFx,
    laneDn,
    laneLift
  } = opts;

  const M = lay.frames;
  const fw = fHi - fLo;
  const invFw = 1 / Math.max(1e-9, fw);
  const invSpanW = W / span;
  const bg = lut[0];
  const { uY, r0Y, r1Y, rfY, omrfY, densY } = yTable;
  const pow10Lvl = getPow10Lvl();

  const hasAdd = !!F.add;
  const hasDodge = !!F.dodge;
  const hasGate = !!F.gate;
  const hasLv = !!F.lv;
  const hasPin = !!F.pin;
  const hasFx = lanes > 0 && laneFx[0].length > 0;
  const hasDn = lanes > 0 && laneDn[0].length > 0;

  for (let x = ux0; x < ux1; x++) {
    const fpos = viewStart + ((x + 0.5) / W) * span;
    const colF = (fpos - (lay.first + coreN / 2)) / HOP;
    const c0 = clamp(Math.floor(colF), 0, M - 1);
    const c1 = Math.min(M - 1, c0 + 1);
    const cf = clamp(colF - c0, 0, 1);
    const tau = taperFn(lay, clamp(Math.round(colF), 0, M - 1));
    const a = c0 * R;
    const b = c1 * R;
    const omcf = 1 - cf;
    const xOff = x - x0;

    for (let ln = 0; ln < lanes; ln++) {
      const ch = Math.min(ln, C - 1);
      const G = F.gain?.[ch];
      const DY = F.dy?.[ch];
      const DX = F.dx?.[ch];
      if (!G || !DY || !DX) continue;

      const AD = hasAdd ? F.add?.[ch] ?? null : null;
      const DG = hasDodge ? F.dodge?.[ch] ?? null : null;
      const GT = hasGate ? F.gate?.[ch] ?? null : null;
      const LVF = hasLv ? F.lv?.[ch] ?? null : null;
      const PF = hasPin ? F.pin?.[ch] ?? null : null;
      const FXS = laneFx[ln];
      const DNS = laneDn[ln];
      const lnBase = ln * laneH;
      const lifts = laneLift ? laneLift[ln] : null;

      for (let y = 0; y < laneH; y++) {
        const r0 = r0Y[y];
        const r1 = r1Y[y];
        const rf = rfY[y];
        const omrf = omrfY[y];
        const a0 = a + r0;
        const a1 = a + r1;
        const b0 = b + r0;
        const b1 = b + r1;

        const gVal = (G[a0] * omrf + G[a1] * rf) * omcf + (G[b0] * omrf + G[b1] * rf) * cf;
        let dyVal = (DY[a0] * omrf + DY[a1] * rf) * omcf + (DY[b0] * omrf + DY[b1] * rf) * cf;
        let dxVal = (DX[a0] * omrf + DX[a1] * rf) * omcf + (DX[b0] * omrf + DX[b1] * rf) * cf;

        if (PF && tau > 0) {
          const pv = clamp(
            ((PF[a0] * omrf + PF[a1] * rf) * omcf + (PF[b0] * omrf + PF[b1] * rf) * cf) * tau,
            0,
            1
          );
          if (pv > 0) {
            const keep = 1 - pv;
            dyVal *= keep;
            dxVal *= keep;
          }
        }

        const lvVal = LVF
          ? (LVF[a0] * omrf + LVF[a1] * rf) * omcf + (LVF[b0] * omrf + LVF[b1] * rf) * cf
          : 0;
        const gain = (1 + (gVal - 1) * tau) * (1 - lvVal * tau);
        const us = uY[y] - dyVal * tau;
        const fs = fpos - dxVal * tau * HOP;
        const xs = ((fs - viewStart) * invSpanW) | 0;
        const ys = ((1 - (us - fLo) * invFw) * laneH) | 0;

        let level = 0;
        if (xs >= 0 && xs < W && ys >= 0 && ys < laneH) {
          level = lv[(lnBase + ys) * W + xs];
          if (level && gain !== 1) {
            level = gain <= 1e-6 ? 0 : clamp(Math.round(level + LOG40 * Math.log(gain)), 1, 255);
          }
        }

        if (tau > 0 && level) {
          if (DG) {
            const d =
              ((DG[a0] * omrf + DG[a1] * rf) * omcf + (DG[b0] * omrf + DG[b1] * rf) * cf) * tau;
            if (d) {
              level = clamp(
                Math.round(level + 24 * d * clamp((level - 100) / 140, 0, 1)),
                1,
                255
              );
            }
          }
          if (GT) {
            const g =
              ((GT[a0] * omrf + GT[a1] * rf) * omcf + (GT[b0] * omrf + GT[b1] * rf) * cf) * tau;
            if (g && level < 220 - 2 * (60 - 50 * Math.abs(g))) {
              level =
                g > 0
                  ? g >= 0.999
                    ? 0
                    : clamp(Math.round(level + LOG40 * Math.log(1 - g)), 1, 255)
                  : clamp(Math.round(level + LOG40 * Math.log(1 - 3 * g)), 1, 255);
            }
          }
        }

        if (lifts && tau > 0) {
          for (let li = 0; li < lifts.length; li++) {
            const lift = lifts[li];
            const LG = lift.gain;
            const lgv =
              ((LG[a0] * omrf + LG[a1] * rf) * omcf + (LG[b0] * omrf + LG[b1] * rf) * cf) * tau;
            if (lgv > 1e-3) {
              const LX = lift.x;
              const LY = lift.y;
              const lxv =
                ((LX[a0] * omrf + LX[a1] * rf) * omcf + (LX[b0] * omrf + LX[b1] * rf) * cf) * tau;
              const lyv =
                ((LY[a0] * omrf + LY[a1] * rf) * omcf + (LY[b0] * omrf + LY[b1] * rf) * cf) * tau;
              const xs2 = ((fpos - lxv * HOP - viewStart) * invSpanW) | 0;
              const ys2 = ((1 - (uY[y] - lyv - fLo) * invFw) * laneH) | 0;
              if (xs2 >= 0 && xs2 < W && ys2 >= 0 && ys2 < laneH) {
                let l2 = lv[(lnBase + ys2) * W + xs2];
                if (l2) {
                  l2 = l2 + LOG40 * Math.log(lgv);
                  if (l2 > 0) {
                    const l2i = l2 >= 255 ? 255 : (l2 + 0.5) | 0;
                    level = level
                      ? clamp(Math.round(LOG20 * Math.log(pow10Lvl[level] + pow10Lvl[l2i])), 1, 255)
                      : clamp(l2i, 1, 255);
                  }
                }
              }
            }
          }
        }

        if (AD && tau > 0) {
          const ad =
            ((AD[a0] * omrf + AD[a1] * rf) * omcf + (AD[b0] * omrf + AD[b1] * rf) * cf) * tau;
          if (ad > 1e-4) {
            const la = 2 * (LOG20 * Math.log(ad * densY[y]) + 127.5);
            if (la > 0) {
              const lai = la >= 255 ? 255 : (la + 0.5) | 0;
              level = level
                ? clamp(Math.round(LOG20 * Math.log(pow10Lvl[level] + pow10Lvl[lai])), 1, 255)
                : clamp(lai, 1, 255);
            }
          }
        }

        let fxTint = 0;
        if (hasFx && tau > 0) {
          const pxIdx = (lnBase + y) * W + x;
          for (let fi = 0; fi < FXS.length; fi++) {
            const fx = FXS[fi];
            const FA = fx.A;
            const fv = Math.min(
              1,
              ((FA[a0] * omrf + FA[a1] * rf) * omcf + (FA[b0] * omrf + FA[b1] * rf) * cf) * tau
            );
            if (fv <= 1e-3) continue;
            if (fv > fxTint) fxTint = fv;
            if (fx.lv) {
              const wl = fx.lv[pxIdx];
              level = clamp(Math.round(level + (wl - level) * fv), 0, 255);
            }
          }
        }

        let col = level ? lut[level] : bg;
        if (fxTint > 1e-3) {
          const t = 0.28 * fxTint;
          const r = col & 255;
          const g = (col >> 8) & 255;
          const b_ = (col >> 16) & 255;
          col =
            ((255 << 24) |
              (Math.round(b_ + (60 - b_) * t) << 16) |
              (Math.round(g + (113 - g) * t) << 8) |
              Math.round(r + (251 - r) * t)) >>>
            0;
        }
        if (hasDn && tau > 0) {
          let dv = 0;
          for (let di = 0; di < DNS.length; di++) {
            const DA = DNS[di];
            const v_ = (DA[a0] * omrf + DA[a1] * rf) * omcf + (DA[b0] * omrf + DA[b1] * rf) * cf;
            if (v_ > dv) dv = v_;
          }
          dv = Math.min(1, dv * tau);
          if (dv > 1e-3) {
            const t = 0.5 * dv;
            const r = col & 255;
            const g = (col >> 8) & 255;
            const b_ = (col >> 16) & 255;
            col =
              ((255 << 24) |
                (Math.round(b_ + (208 - b_) * t) << 16) |
                (Math.round(g + (114 - g) * t) << 8) |
                Math.round(r + (244 - r) * t)) >>>
              0;
          }
        }

        px[(lnBase + y) * rw + xOff] = col;
      }
    }
  }
}
