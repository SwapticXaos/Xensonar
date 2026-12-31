/**
 * Wave Editor Spectral Paint — Pure Timbre DNA, Stamp Perspective Warp, Stamp↔PCM & Loupe Loop.
 *
 * Strictly typed, zero-DOM mathematical & signal-processing core extracted from
 * `src/post-oct/015d-xen-wave-spaint-w01.js`. Compiled into `js-015d2-xen-chunk-wave-spaint`
 * as `__XenTs_spectralPaintWarpAndTimbre`.
 */

import type { ComplexSpectrum, SpectralAnalysis } from './spectralPaint';

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));

// ---------------------------------------------------------------------------
// Shared spectral core contract (subset consumed by timbre / stamp PCM helpers)
// ---------------------------------------------------------------------------

export interface SpectralAxisLike {
  readonly binHz: number;
}

export interface SpectralCoreLike {
  readonly N: number;
  readonly HOP: number;
  readonly K: number;
  readonly ROWS: number;
  readonly MIN_HZ: number;
  maxHz(sr: number): number;
  hzToU(hz: number, sr: number): number;
  uToHz(u: number, sr: number): number;
  axis(sr: number): SpectralAxisLike;
  analyze(
    excerpt: { start: number; channels: Float32Array[] },
    sampleRate: number,
    a: number,
    b: number
  ): SpectralAnalysis;
  createFields(
    an: SpectralAnalysis,
    names?: readonly string[]
  ): Record<string, Float32Array[]>;
  render(
    an: SpectralAnalysis,
    fields: Record<string, Float32Array[]>,
    opts?: { ipdLock?: boolean; engine?: string }
  ): { channels: Float32Array[]; peak?: number; nonFinite?: number };
}

// ---------------------------------------------------------------------------
// 1. Timbre DNA Peak Resolution & Clean Spectral Profile Extraction
// ---------------------------------------------------------------------------

export interface TimbrePeak {
  readonly y: number;
  readonly a: number;
}

export interface ResolvedTimbrePeaks {
  readonly peaks: TimbrePeak[];
  readonly noiseProf: Float32Array;
}

export interface CleanTimbreProfile {
  readonly prof: Float32Array;
  readonly breathProf: Float32Array | null;
  readonly breathPct: number;
  readonly refY: number;
  readonly rpsr: number;
  readonly uRow: number;
  readonly grain: number;
  readonly peaks: [number, number][];
  readonly tonality: number;
  readonly broadband: boolean;
}

/**
 * Resolves sub-bin spectral peaks directly from the complex STFT spectrum before log-grid sampling.
 * Sampling a Hann lobe on the log grid first can split a single off-bin tone into two peaks and
 * quantize every harmonic to a different frequency error.
 */
export function resolveTimbrePeaks(
  spec: ComplexSpectrum,
  frames: readonly number[],
  core: SpectralCoreLike,
  sr: number,
  H: number,
  topRow: number
): ResolvedTimbrePeaks | null {
  const K = core.K;
  const R = core.ROWS;
  const binHz = sr / core.N;
  const avg = new Float64Array(K);
  if (!frames.length) return null;
  for (const m of frames) {
    const o = m * K;
    for (let k = 1; k < K - 1; k++) avg[k] += Math.hypot(spec.re[o + k], spec.im[o + k]);
  }
  for (let k = 1; k < K - 1; k++) avg[k] /= frames.length;
  const candidates: { k: number; y: number; a: number }[] = [];
  for (let k = 2; k < K - 2; k++) {
    const v = avg[k];
    if (!(v > 0 && v >= avg[k - 1] && v > avg[k + 1])) continue;
    const l = Math.log(Math.max(1e-20, avg[k - 1]));
    const c = Math.log(v);
    const r = Math.log(Math.max(1e-20, avg[k + 1]));
    const d = l - 2 * c + r;
    if (!(d < 0)) continue;
    const delta = clamp((0.5 * (l - r)) / d, -0.5, 0.5);
    const hz = (k + delta) * binHz;
    const y = topRow - core.hzToU(hz, sr) * (R - 1);
    if (y < 0 || y > H - 1) continue;
    // A resolved partial must stand above its neighbouring continuum, measured
    // outside the Hann main lobe. Do not invent tonal lines from broadband noise.
    const floor: number[] = [];
    for (let j = Math.max(1, k - 6); j <= Math.min(K - 2, k + 6); j++) {
      if (Math.abs(j - k) >= 3) floor.push(avg[j]);
    }
    floor.sort((a, b) => a - b);
    if (v < 3 * Math.max(1e-20, floor[Math.floor(floor.length / 2)] || 0)) continue;
    candidates.push({ k, y, a: Math.exp(c - 0.25 * (l - r) * delta) });
  }
  const max = candidates.reduce((a, p) => Math.max(a, p.a), 0);
  if (!(max > 1e-12)) return null;
  const peaks = candidates
    .filter((p) => p.a >= max * 0.055)
    .sort((a, b) => b.a - a.a)
    .slice(0, 24);
  if (!peaks.length) return null;
  const residual = avg.slice();
  for (const p of peaks) {
    for (let k = Math.max(0, p.k - 3); k <= Math.min(K - 1, p.k + 3); k++) residual[k] = 0;
  }
  const noiseProf = new Float32Array(H);
  for (let y = 0; y < H; y++) {
    const hz = core.uToHz((topRow - y) / (R - 1), sr);
    const x = hz / binHz;
    const k = Math.floor(x);
    const f = x - k;
    if (k >= 1 && k < K - 1) noiseProf[y] = residual[k] * (1 - f) + residual[k + 1] * f;
  }
  return { peaks: peaks.map((p) => ({ y: p.y, a: p.a / max })), noiseProf };
}

/**
 * Separates a vertical spectral profile into a clean sparse harmonic-partial profile and an
 * optional breath/noise residual layer, rejecting broadband floor and sub-45 Hz rumble.
 */
export function buildCleanTimbreProfile(
  rawProf: Float32Array,
  H: number,
  uRow: number,
  sr: number,
  core: SpectralCoreLike,
  grainHint: number | null = null,
  resolved: ResolvedTimbrePeaks | null = null
): CleanTimbreProfile | null {
  if (!rawProf || !(H >= 4) || !core) return null;
  let mx = 0;
  for (let y = 0; y < H; y++) if (rawProf[y] > mx) mx = rawProf[y];
  if (!(mx > 1e-12)) return null;
  const norm = new Float32Array(H);
  for (let y = 0; y < H; y++) norm[y] = rawProf[y] / mx;
  const L = Math.log(core.maxHz(sr) / core.MIN_HZ);
  const rpsr = uRow * (core.ROWS - 1);
  const win = clamp(Math.round(0.025 / Math.max(1e-5, uRow)), 4, 14);
  const clean = new Float32Array(H);
  const floorArr = new Float32Array(H);
  const buf = new Float32Array(win * 2 + 1);
  let rawE = 0;
  let cleanE = 0;
  let cleanMax = 0;
  for (let y = 0; y < H; y++) {
    const v = norm[y];
    rawE += v * v;
    let bn = 0;
    for (let dy = -win; dy <= win; dy++) {
      if (Math.abs(dy) <= 1) continue;
      const yy = y + dy;
      if (yy >= 0 && yy < H) buf[bn++] = norm[yy];
    }
    let floor = 0;
    if (bn > 0) {
      const sub = buf.subarray(0, bn);
      sub.sort();
      floor = sub[Math.floor(bn * 0.22)];
    }
    floorArr[y] = floor;
    const c = Math.max(0, v - floor * 1.05);
    clean[y] = c;
    cleanE += c * c;
    if (c > cleanMax) cleanMax = c;
  }
  const tonality = clamp(cleanE / Math.max(1e-12, rawE), 0, 1);
  const makeBroadband = (): CleanTimbreProfile => {
    const bp = new Float32Array(H);
    const subRow = H === core.ROWS ? H - 1 - Math.log(65 / core.MIN_HZ) / (uRow * L) : H;
    for (let y = 0; y < H; y++) {
      const subW = y > subRow ? clamp(1 - (y - subRow) / Math.max(1, H - subRow), 0.25, 1) : 1;
      bp[y] = norm[y] * subW;
    }
    const g = grainHint != null ? clamp(grainHint, 0.06, 0.35) : 0.08;
    return {
      prof: new Float32Array(H),
      breathProf: bp,
      breathPct: 100,
      refY: Math.floor(H / 2),
      rpsr,
      uRow,
      grain: g,
      peaks: [],
      tonality: 0,
      broadband: true
    };
  };
  if (!(cleanMax > 1e-4)) return makeBroadband();
  const rawPeaks: TimbrePeak[] = resolved?.peaks?.slice() || [];
  if (!rawPeaks.length) {
    for (let y = 1; y < H - 1; y++) {
      const v = clean[y];
      if (v < cleanMax * 0.055) continue;
      const l = clean[y - 1];
      const r = clean[y + 1];
      if (v >= l && v > r) {
        const d = l - 2 * v + r;
        const off = d < 0 ? clamp((0.5 * (l - r)) / d, -0.5, 0.5) : 0;
        const pa = d < 0 ? Math.min(v * 1.2, v - 0.25 * (l - r) * off) : v;
        rawPeaks.push({ y: y + off, a: pa / cleanMax });
      }
    }
  }
  rawPeaks.sort((a, b) => b.a - a.a);
  const minGap = Math.max(2, Math.round(0.008 / Math.max(1e-5, uRow)));
  const picked: TimbrePeak[] = [];
  for (const p of rawPeaks) {
    if (picked.some((q) => Math.abs(q.y - p.y) < minGap)) continue;
    picked.push(p);
    if (picked.length >= 24) break;
  }
  if (!picked.length) return makeBroadband();

  // Harmonic-supported fundamental detection: prefer lowest peak with real 2x..6x overtone support,
  // and avoid locking onto stray sub-45 Hz rumble when a stronger musical fundamental exists.
  const tolRows = Math.max(1.8, 0.014 / Math.max(1e-5, uRow));
  const rumbleRow = H === core.ROWS ? H - 1 - Math.log(45 / core.MIN_HZ) / (uRow * L) : Infinity;
  const cands = picked.filter((p) => p.a >= 0.18);
  const pool = cands.length ? cands : [picked[0]];
  let bestCand = pool[0];
  let bestScore = -1;
  for (const cand of pool) {
    let hScore = cand.a;
    for (let h = 2; h <= 6; h++) {
      const targetY = cand.y - Math.log(h) / (uRow * L);
      let bestMatch = 0;
      for (const p of picked) {
        const err = Math.abs(p.y - targetY);
        if (err <= tolRows) {
          const m = (p.a * (1 - 0.4 * (err / tolRows))) / Math.sqrt(h);
          if (m > bestMatch) bestMatch = m;
        }
      }
      hScore += bestMatch;
    }
    const lowBonus = 1 + 0.18 * (cand.y / Math.max(1, H - 1));
    const rumblePen = cand.y > rumbleRow ? 0.45 : 1;
    const sc = hScore * lowBonus * rumblePen;
    if (sc > bestScore || (Math.abs(sc - bestScore) < 1e-6 && cand.y > bestCand.y)) {
      bestScore = sc;
      bestCand = cand;
    }
  }
  const refY = bestCand.y;

  // Sparse Gaussian partial profile: exact ZERO between partials so addEnergy() tracks pure phase-coherent sines.
  const sparse = new Float32Array(H);
  const sig = clamp(1.15 / Math.max(0.35, rpsr), 0.65, 2.2);
  const rad = Math.ceil(sig * 2.6);
  let sMax = 0;
  for (const p of picked) {
    const y0 = Math.max(0, Math.floor(p.y - rad));
    const y1 = Math.min(H - 1, Math.ceil(p.y + rad));
    for (let y = y0; y <= y1; y++) {
      const d = (y - p.y) / sig;
      const w = p.a * Math.exp(-0.5 * d * d);
      if (w > sparse[y]) sparse[y] = w;
      if (sparse[y] > sMax) sMax = sparse[y];
    }
  }
  if (sMax > 0) for (let y = 0; y < H; y++) sparse[y] /= sMax;

  // Breath / air / noise residual layer: smooth the continuum floor, gate out <3.5% noise floor so clean
  // harmonic sources stay 100% pure, suppress sub-120 Hz rumble, and carve gently around strong partials.
  const breathProf = new Float32Array(H);
  const airCutRow = H === core.ROWS ? H - 1 - Math.log(120 / core.MIN_HZ) / (uRow * L) : Infinity;
  let breathE = 0;
  let tonalE = 0;
  let breathMax = 0;
  for (let y = 0; y < H; y++) {
    tonalE += sparse[y] * sparse[y];
    let acc = 0;
    let cnt = 0;
    for (let dy = -2; dy <= 2; dy++) {
      const yy = y + dy;
      if (yy >= 0 && yy < H) {
        acc += resolved?.noiseProf ? resolved.noiseProf[yy] / mx : floorArr[yy];
        cnt++;
      }
    }
    const sm = cnt ? acc / cnt : 0;
    const gated = Math.max(0, sm - 0.035);
    if (gated <= 0) continue;
    const lowTaper =
      y > airCutRow ? clamp(1 - (y - airCutRow) / Math.max(1, H - airCutRow), 0, 1) : 1;
    const peakCarve = 1 - 0.78 * sparse[y];
    const bv = clamp(gated * 0.72 * lowTaper * peakCarve, 0, 0.55);
    breathProf[y] = bv;
    breathE += bv * bv;
    if (bv > breathMax) breathMax = bv;
  }
  const hasBreath = breathMax > 0.018;
  const breathPct = hasBreath
    ? Math.round(
        clamp(Math.sqrt(breathE) / Math.max(1e-6, Math.sqrt(tonalE) + Math.sqrt(breathE)), 0, 1) *
          100
      )
    : 0;
  picked.sort((a, b) => b.y - a.y);
  const peaks: [number, number][] = picked.map((p) => [refY - p.y, p.a]);
  const baseGrain = clamp(0.95 + 0.045 * Math.sqrt(tonality), 0.95, 0.995);
  const grain =
    grainHint != null && grainHint < 0.45
      ? clamp(0.5 * grainHint + 0.5 * baseGrain, 0.65, 0.94)
      : baseGrain;
  return {
    prof: sparse,
    breathProf: hasBreath ? breathProf : null,
    breathPct,
    refY,
    rpsr,
    uRow,
    grain,
    peaks,
    tonality,
    broadband: false
  };
}

// ---------------------------------------------------------------------------
// 2. Stamp Perspective & Curvature Warp (Homography + 160x160 Inverse LUT)
// ---------------------------------------------------------------------------

export type WarpCornerKey = 'A' | 'B' | 'C' | 'D';
export type WarpBendMode = 'arch' | 'bulge' | 'wave';

export interface WarpPoint {
  x: number;
  y: number;
}

export interface StampWarp {
  A: WarpPoint;
  B: WarpPoint;
  C: WarpPoint;
  D: WarpPoint;
  bendH: number;
  bendV: number;
  bendSkew: number;
  bendMode: WarpBendMode;
  attrX: number;
  attrY: number;
  attrPull: number;
}

export interface StampWarpPatch {
  A?: Partial<WarpPoint>;
  B?: Partial<WarpPoint>;
  C?: Partial<WarpPoint>;
  D?: Partial<WarpPoint>;
  bendH?: number;
  bendV?: number;
  bendSkew?: number;
  bendMode?: string;
  attrX?: number;
  attrY?: number;
  attrPull?: number;
}

export interface WarpLookupOutput {
  u: number;
  v: number;
}

export interface CompiledStampWarp {
  readonly identity: boolean;
  readonly key: string;
  readonly warp: StampWarp;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  forward(u: number, v: number, out: WarpPoint): WarpPoint;
  lookup(nx: number, ny: number, out: WarpLookupOutput): number;
  readonly outline: [number, number][];
}

export const WARP_CORNERS: readonly WarpCornerKey[] = ['A', 'B', 'C', 'D'];

export const WARP_MODES: readonly (readonly [WarpBendMode, string, string])[] = [
  ['arch', 'Arch', 'Parallel bend: opposite edges curve in the same direction'],
  ['bulge', 'Lens', 'Symmetric bulge / pinch: opposite edges bow outward or inward'],
  ['wave', 'S-Wave', 'Inflected S-curve bend across the span']
];

export function defaultStampWarp(): StampWarp {
  return {
    A: { x: 0, y: 0 },
    B: { x: 1, y: 0 },
    C: { x: 0, y: 1 },
    D: { x: 1, y: 1 },
    bendH: 0,
    bendV: 0,
    bendSkew: 0,
    bendMode: 'arch',
    attrX: 0.5,
    attrY: 0.5,
    attrPull: 0
  };
}

export function normalizeStampWarp(raw?: StampWarpPatch | null): StampWarp {
  const d = defaultStampWarp();
  if (!raw || typeof raw !== 'object') return d;
  const pt = (p: Partial<WarpPoint> | undefined, def: WarpPoint): WarpPoint => ({
    x: typeof p?.x === 'number' && Number.isFinite(p.x) ? clamp(p.x, -0.35, 1.35) : def.x,
    y: typeof p?.y === 'number' && Number.isFinite(p.y) ? clamp(p.y, -0.35, 1.35) : def.y
  });
  const modeMatch = WARP_MODES.find((m) => m[0] === raw.bendMode);
  return {
    A: pt(raw.A, d.A),
    B: pt(raw.B, d.B),
    C: pt(raw.C, d.C),
    D: pt(raw.D, d.D),
    bendH: typeof raw.bendH === 'number' && Number.isFinite(raw.bendH) ? clamp(raw.bendH, -1, 1) : 0,
    bendV: typeof raw.bendV === 'number' && Number.isFinite(raw.bendV) ? clamp(raw.bendV, -1, 1) : 0,
    bendSkew:
      typeof raw.bendSkew === 'number' && Number.isFinite(raw.bendSkew)
        ? clamp(raw.bendSkew, -1, 1)
        : 0,
    bendMode: modeMatch ? modeMatch[0] : 'arch',
    attrX:
      typeof raw.attrX === 'number' && Number.isFinite(raw.attrX)
        ? clamp(raw.attrX, -0.15, 1.15)
        : 0.5,
    attrY:
      typeof raw.attrY === 'number' && Number.isFinite(raw.attrY)
        ? clamp(raw.attrY, -0.15, 1.15)
        : 0.5,
    attrPull:
      typeof raw.attrPull === 'number' && Number.isFinite(raw.attrPull)
        ? clamp(raw.attrPull, -1, 1)
        : 0
  };
}

export function mirrorStampWarpData(
  raw: StampWarpPatch | null | undefined,
  axis: 'h' | 'x' | 'v' | 'y' | string
): StampWarp {
  const w = normalizeStampWarp(raw);
  if (axis === 'h' || axis === 'x') {
    return normalizeStampWarp({
      ...w,
      A: { x: 1 - w.A.x, y: w.A.y },
      B: { x: 1 - w.B.x, y: w.B.y },
      C: { x: 1 - w.C.x, y: w.C.y },
      D: { x: 1 - w.D.x, y: w.D.y },
      bendH: -w.bendH,
      bendV: -w.bendV,
      attrX: 1 - w.attrX,
      attrY: w.attrY
    });
  }
  return normalizeStampWarp({
    ...w,
    A: { x: w.A.x, y: 1 - w.A.y },
    B: { x: w.B.x, y: 1 - w.B.y },
    C: { x: w.C.x, y: 1 - w.C.y },
    D: { x: w.D.x, y: 1 - w.D.y },
    bendH: -w.bendH,
    bendV: -w.bendV,
    attrX: w.attrX,
    attrY: 1 - w.attrY
  });
}

export function isStampWarpIdentity(w: StampWarp | null | undefined): boolean {
  if (!w) return true;
  const e = 1e-4;
  return (
    Math.abs(w.A.x) < e &&
    Math.abs(w.A.y) < e &&
    Math.abs(w.B.x - 1) < e &&
    Math.abs(w.B.y) < e &&
    Math.abs(w.C.x) < e &&
    Math.abs(w.C.y - 1) < e &&
    Math.abs(w.D.x - 1) < e &&
    Math.abs(w.D.y - 1) < e &&
    Math.abs(w.bendH) < e &&
    Math.abs(w.bendV) < e &&
    Math.abs(w.attrPull) < e
  );
}

export function stampWarpKey(w: StampWarp): string {
  const r = (v: number) => Math.round(v * 1000);
  return `${r(w.A.x)},${r(w.A.y)}|${r(w.B.x)},${r(w.B.y)}|${r(w.C.x)},${r(w.C.y)}|${r(w.D.x)},${r(w.D.y)}|${r(w.bendH)},${r(w.bendV)},${r(w.bendSkew)},${w.bendMode}|${r(w.attrX)},${r(w.attrY)},${r(w.attrPull)}`;
}

/**
 * Compiles a persistent stampWarp into a fast forward evaluator, curved outline, and 160x160
 * inverse LUT (O(1) sampling for audio resynthesis and ghost overlay).
 */
export function compileStampWarp(raw?: StampWarpPatch | null): CompiledStampWarp {
  const w = normalizeStampWarp(raw);
  const key = stampWarpKey(w);
  if (isStampWarpIdentity(w)) {
    const forward = (u: number, v: number, out: WarpPoint): WarpPoint => {
      out.x = u - 0.5;
      out.y = v - 0.5;
      return out;
    };
    return {
      identity: true,
      key,
      warp: w,
      minX: -0.5,
      maxX: 0.5,
      minY: -0.5,
      maxY: 0.5,
      forward,
      lookup: (nx: number, ny: number, out: WarpLookupOutput): number => {
        const u = nx + 0.5;
        const v = ny + 0.5;
        if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
        out.u = u;
        out.v = v;
        return 1;
      },
      outline: [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.5],
        [-0.5, 0.5]
      ]
    };
  }
  // Projective 3x3 homography from unit square (0,0)->A, (1,0)->B, (1,1)->D, (0,1)->C
  // (falls back to bilinear if quad is concave/crossed).
  const x0 = w.A.x;
  const y0 = w.A.y;
  const x1 = w.B.x;
  const y1 = w.B.y;
  const x2 = w.D.x;
  const y2 = w.D.y;
  const x3 = w.C.x;
  const y3 = w.C.y;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  let useProj = false;
  let ha = 0;
  let hb = 0;
  const hc = x0;
  let hd = 0;
  let he = 0;
  const hf = y0;
  let hg = 0;
  let hh = 0;
  if (Math.abs(det) > 1e-6) {
    hg = (dx3 * dy2 - dx2 * dy3) / det;
    hh = (dx1 * dy3 - dx3 * dy1) / det;
    if (Math.min(1, 1 + hg, 1 + hh, 1 + hg + hh) > 0.12) {
      useProj = true;
      ha = x1 - x0 + hg * x1;
      hb = x3 - x0 + hh * x3;
      hd = y1 - y0 + hg * y1;
      he = y3 - y0 + hh * y3;
    }
  }
  const quadAt = (u: number, v: number, o: WarpPoint): WarpPoint => {
    if (useProj) {
      const den = hg * u + hh * v + 1;
      o.x = (ha * u + hb * v + hc) / den;
      o.y = (hd * u + he * v + hf) / den;
      return o;
    }
    const u1 = 1 - u;
    const v1 = 1 - v;
    o.x = v1 * (u1 * x0 + u * x1) + v * (u1 * x3 + u * x2);
    o.y = v1 * (u1 * y0 + u * y1) + v * (u1 * y3 + u * y2);
    return o;
  };
  const gamma = Math.pow(2, -w.bendSkew * 1.4);
  const bendH = w.bendH;
  const bendV = w.bendV;
  const mode = w.bendMode;
  const attrX = w.attrX;
  const attrY = w.attrY;
  const attrPull = w.attrPull;
  const prof = (t: number): number => {
    const ts = Math.pow(clamp(t, 0, 1), gamma);
    if (mode === 'wave') return Math.sin(TAU * ts) * Math.sin(Math.PI * ts);
    return 4 * ts * (1 - ts);
  };
  const tmp0: WarpPoint = { x: 0, y: 0 };
  const tmp1: WarpPoint = { x: 0, y: 0 };
  const forward = (u: number, v: number, out: WarpPoint): WarpPoint => {
    quadAt(u, v, out);
    let px = out.x;
    let py = out.y;
    if (Math.abs(bendH) > 1e-5) {
      quadAt(0, v, tmp0);
      quadAt(1, v, tmp1);
      const ex = tmp1.x - tmp0.x;
      const ey = tmp1.y - tmp0.y;
      const len = Math.hypot(ex, ey) || 1;
      // Normal pointing upward (-y on unwarped rect) so +bendH arches upward in frequency.
      const nx = ey / len;
      const ny = -ex / len;
      const m = mode === 'bulge' ? 1 - 2 * v : 1;
      const amt = bendH * 0.42 * len * prof(u) * m;
      px += nx * amt;
      py += ny * amt;
    }
    if (Math.abs(bendV) > 1e-5) {
      quadAt(u, 0, tmp0);
      quadAt(u, 1, tmp1);
      const ex = tmp1.x - tmp0.x;
      const ey = tmp1.y - tmp0.y;
      const len = Math.hypot(ex, ey) || 1;
      // Normal pointing rightward (+x on unwarped rect) so +bendV bows rightward in time.
      const nx = ey / len;
      const ny = -ex / len;
      const m = mode === 'bulge' ? 2 * u - 1 : 1;
      const amt = bendV * 0.42 * len * prof(v) * m;
      px += nx * amt;
      py += ny * amt;
    }
    if (Math.abs(attrPull) > 1e-5) {
      // Pin the 4 exact corners while letting edges and interior bend organically toward/away from the attractor.
      const au = Math.abs(2 * u - 1);
      const av = Math.abs(2 * v - 1);
      const u2 = au * au;
      const v2 = av * av;
      const pin = 1 - u2 * u2 * u2 * (v2 * v2 * v2);
      const dx = attrX - px;
      const dy = attrY - py;
      const d2 = dx * dx + dy * dy;
      const fall = Math.exp(-d2 / (2 * 0.36 * 0.36));
      const k = attrPull * 0.68 * fall * pin;
      px += dx * k;
      py += dy * k;
    }
    out.x = px - 0.5;
    out.y = py - 0.5;
    return out;
  };

  // Sample M x M mesh to compute exact bounds and rasterize the inverse LUT.
  const M = 28;
  const N1 = M + 1;
  const gx = new Float32Array(N1 * N1);
  const gy = new Float32Array(N1 * N1);
  const pt: WarpPoint = { x: 0, y: 0 };
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let j = 0; j <= M; j++) {
    const v = j / M;
    for (let i = 0; i <= M; i++) {
      forward(i / M, v, pt);
      const idx = j * N1 + i;
      gx[idx] = pt.x;
      gy[idx] = pt.y;
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
  }
  const S = 160;
  const spanX = Math.max(1e-4, maxX - minX);
  const spanY = Math.max(1e-4, maxY - minY);
  const padX = spanX * (2 / S);
  const padY = spanY * (2 / S);
  minX -= padX;
  maxX += padX;
  minY -= padY;
  maxY += padY;
  const invW = (S - 1) / (maxX - minX);
  const invH = (S - 1) / (maxY - minY);
  const lutU = new Float32Array(S * S).fill(-1);
  const lutV = new Float32Array(S * S).fill(-1);
  const lutM = new Float32Array(S * S);

  const rasterTri = (
    ax: number,
    ay: number,
    au: number,
    av: number,
    bx: number,
    by: number,
    bu: number,
    bv: number,
    cx: number,
    cy: number,
    cu: number,
    cv: number
  ): void => {
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) return;
    const invA = 1 / area;
    const rx0 = clamp(Math.floor(Math.min(ax, bx, cx)), 0, S - 1);
    const rx1 = clamp(Math.ceil(Math.max(ax, bx, cx)), 0, S - 1);
    const ry0 = clamp(Math.floor(Math.min(ay, by, cy)), 0, S - 1);
    const ry1 = clamp(Math.ceil(Math.max(ay, by, cy)), 0, S - 1);
    for (let y = ry0; y <= ry1; y++) {
      const py = y + 0.5;
      for (let x = rx0; x <= rx1; x++) {
        const px = x + 0.5;
        const w0 = ((bx - px) * (cy - py) - (by - py) * (cx - px)) * invA;
        if (w0 < -1e-4) continue;
        const w1 = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) * invA;
        if (w1 < -1e-4) continue;
        const w2 = 1 - w0 - w1;
        if (w2 < -1e-4) continue;
        const idx = y * S + x;
        lutU[idx] = clamp(w0 * au + w1 * bu + w2 * cu, 0, 1);
        lutV[idx] = clamp(w0 * av + w1 * bv + w2 * cv, 0, 1);
        lutM[idx] = 1;
      }
    }
  };

  for (let j = 0; j < M; j++) {
    const v0 = j / M;
    const v1 = (j + 1) / M;
    for (let i = 0; i < M; i++) {
      const u0 = i / M;
      const u1 = (i + 1) / M;
      const i00 = j * N1 + i;
      const i10 = i00 + 1;
      const i01 = i00 + N1;
      const i11 = i01 + 1;
      const ax = (gx[i00] - minX) * invW;
      const ay = (gy[i00] - minY) * invH;
      const bx = (gx[i10] - minX) * invW;
      const by = (gy[i10] - minY) * invH;
      const cx = (gx[i01] - minX) * invW;
      const cy = (gy[i01] - minY) * invH;
      const dx = (gx[i11] - minX) * invW;
      const dy = (gy[i11] - minY) * invH;
      rasterTri(ax, ay, u0, v0, bx, by, u1, v0, dx, dy, u1, v1);
      rasterTri(ax, ay, u0, v0, dx, dy, u1, v1, cx, cy, u0, v1);
    }
  }

  // 1-texel UV dilation into immediate exterior neighbors so bilinear filtering at edges never blends invalid -1.
  const dilU = new Float32Array(lutU);
  const dilV = new Float32Array(lutV);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const idx = y * S + x;
      if (lutM[idx] > 0) continue;
      let su = 0;
      let sv = 0;
      let cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= S) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= S) continue;
          const ni = ny * S + nx;
          if (lutM[ni] > 0) {
            su += lutU[ni];
            sv += lutV[ni];
            cnt++;
          }
        }
      }
      if (cnt) {
        dilU[idx] = su / cnt;
        dilV[idx] = sv / cnt;
      }
    }
  }

  const lookup = (nx: number, ny: number, out: WarpLookupOutput): number => {
    const fx = (nx - minX) * invW - 0.5;
    const fy = (ny - minY) * invH - 0.5;
    if (fx < 0 || fy < 0 || fx > S - 1 || fy > S - 1) return 0;
    const lx0 = Math.floor(fx);
    const ly0 = Math.floor(fy);
    const lx1 = Math.min(S - 1, lx0 + 1);
    const ly1 = Math.min(S - 1, ly0 + 1);
    const tx = fx - lx0;
    const ty = fy - ly0;
    const i00 = ly0 * S + lx0;
    const i10 = ly0 * S + lx1;
    const i01 = ly1 * S + lx0;
    const i11 = ly1 * S + lx1;
    const m =
      (lutM[i00] * (1 - tx) + lutM[i10] * tx) * (1 - ty) +
      (lutM[i01] * (1 - tx) + lutM[i11] * tx) * ty;
    if (m <= 1e-4) return 0;
    const w00 = (1 - tx) * (1 - ty);
    const w10 = tx * (1 - ty);
    const w01 = (1 - tx) * ty;
    const w11 = tx * ty;
    let su = 0;
    let sv = 0;
    let ws = 0;
    if (dilU[i00] >= 0) {
      su += dilU[i00] * w00;
      sv += dilV[i00] * w00;
      ws += w00;
    }
    if (dilU[i10] >= 0) {
      su += dilU[i10] * w10;
      sv += dilV[i10] * w10;
      ws += w10;
    }
    if (dilU[i01] >= 0) {
      su += dilU[i01] * w01;
      sv += dilV[i01] * w01;
      ws += w01;
    }
    if (dilU[i11] >= 0) {
      su += dilU[i11] * w11;
      sv += dilV[i11] * w11;
      ws += w11;
    }
    if (!(ws > 0)) return 0;
    out.u = clamp(su / ws, 0, 1);
    out.v = clamp(sv / ws, 0, 1);
    return m;
  };

  // Perimeter outline (AB -> BD -> DC -> CA) for exact curved ghost border rendering.
  const outline: [number, number][] = [];
  const seg = 24;
  for (let k = 0; k < seg; k++) {
    forward(k / seg, 0, pt);
    outline.push([pt.x, pt.y]);
  }
  for (let k = 0; k < seg; k++) {
    forward(1, k / seg, pt);
    outline.push([pt.x, pt.y]);
  }
  for (let k = 0; k < seg; k++) {
    forward(1 - k / seg, 1, pt);
    outline.push([pt.x, pt.y]);
  }
  for (let k = 0; k < seg; k++) {
    forward(0, 1 - k / seg, pt);
    outline.push([pt.x, pt.y]);
  }
  return { identity: false, key, warp: w, minX, maxX, minY, maxY, forward, lookup, outline };
}

// ---------------------------------------------------------------------------
// 3. Stamp ↔ PCM Round-Trip & Raised-Cosine Loupe Loop
// ---------------------------------------------------------------------------

export interface StampMotifLike {
  readonly id?: string | null;
  readonly name?: string;
  readonly color?: string;
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array | ArrayLike<number>;
  readonly grainData?: Float32Array | ArrayLike<number> | null;
  readonly ref?: number;
  readonly uPerRow?: number;
  readonly natU?: number;
}

export interface StampScratchMeta {
  readonly sourceId: string | null;
  readonly baseName: string;
  readonly color: string;
  readonly origWidth: number;
  readonly origHeight: number;
  readonly uPerRow: number;
  readonly natU: number;
  readonly r0: number;
  readonly r1: number;
  readonly padCols: number;
  readonly ref: number;
}

export interface StampPcmResult {
  readonly channels: [Float32Array];
  readonly sampleRate: number;
  readonly meta: StampScratchMeta;
}

export interface PcmToStampOptions {
  readonly start?: number;
  readonly end?: number;
  readonly name?: string;
  readonly meta?: Partial<StampScratchMeta> | null;
}

export interface CapturedStampMotif {
  readonly id: string;
  readonly name: string;
  readonly category: 'Captured';
  readonly kind: 'capture';
  readonly color: string;
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array;
  readonly grainData: Float32Array;
  readonly ref: number;
  readonly uPerRow: number;
  readonly natU: number;
}

/**
 * Synthesizes a raw UNWARPED stamp motif (independent of persistent Perspective warp and transient
 * rotate/mirror/stretch) into mono audio PCM suitable for the Audio Scratchpad, with comfortable
 * edge padding so soft-erasing, morphing, and FX tails never clip.
 */
export function stampToPcm(
  core: SpectralCoreLike | null | undefined,
  stamp: StampMotifLike | null | undefined,
  sampleRate = 48000
): StampPcmResult | null {
  if (!core || !stamp || !(stamp.width > 0 && stamp.height > 0) || !stamp.data?.length) {
    return null;
  }
  const sr = Math.max(8000, Math.round(Number(sampleRate) || 48000));
  const W = stamp.width;
  const H = stamp.height;
  const R = core.ROWS;
  const L = Math.log(core.maxHz(sr) / core.MIN_HZ);
  const uRow = stamp.uPerRow ?? Math.log(1000) / (H * L);
  const natU = clamp(stamp.natU ?? core.hzToU(Math.sqrt(20 * 20000), sr), 0.08, 0.92);
  const rpsr = uRow * (R - 1);
  const padCols = Math.max(5, Math.min(12, Math.round(W * 0.16)));
  const totalCols = W + padCols * 2;
  const totalFrames = Math.max(core.N * 2, totalCols * core.HOP + core.N);
  const zeros = new Float32Array(totalFrames);
  const an = core.analyze({ start: 0, channels: [zeros] }, sr, 0, totalFrames);
  const fields = core.createFields(an, ['gain', 'dy', 'add', 'grain']);
  const M = an.lay.frames;
  const colCtr = (totalFrames / 2 - (an.lay.first + core.N / 2)) / core.HOP;
  const rowCtr = natU * (R - 1);
  const c0 = Math.max(0, Math.floor(colCtr - W / 2));
  const c1 = Math.min(M - 1, Math.ceil(colCtr + W / 2));
  const rMin = Math.max(1, Math.floor(rowCtr - (H / 2) * rpsr));
  const rMax = Math.min(R - 2, Math.ceil(rowCtr + (H / 2) * rpsr));
  const amp = stamp.ref || 1;
  const add = fields.add[0];
  const grn = fields.grain[0];
  for (let c = c0; c <= c1; c++) {
    const px = c - colCtr + W / 2 - 0.5;
    if (px < -0.5 || px > W - 0.5) continue;
    const x0 = clamp(Math.floor(px), 0, W - 1);
    const x1 = Math.min(W - 1, x0 + 1);
    const fx = clamp(px - x0, 0, 1);
    const o = c * R;
    for (let r = rMin; r <= rMax; r++) {
      const py = -(r - rowCtr) / Math.max(1e-6, rpsr) + H / 2 - 0.5;
      if (py < -0.5 || py > H - 0.5) continue;
      const y0 = clamp(Math.floor(py), 0, H - 1);
      const y1 = Math.min(H - 1, y0 + 1);
      const fy = clamp(py - y0, 0, 1);
      const v =
        (stamp.data[y0 * W + x0] * (1 - fx) + stamp.data[y0 * W + x1] * fx) * (1 - fy) +
        (stamp.data[y1 * W + x0] * (1 - fx) + stamp.data[y1 * W + x1] * fx) * fy;
      if (!(v > 1e-5)) continue;
      add[o + r] = amp * v;
      const gr = stamp.grainData
        ? (stamp.grainData[y0 * W + x0] * (1 - fx) + stamp.grainData[y0 * W + x1] * fx) *
            (1 - fy) +
          (stamp.grainData[y1 * W + x0] * (1 - fx) + stamp.grainData[y1 * W + x1] * fx) * fy
        : 0.8;
      grn[o + r] = clamp(gr, 0, 1);
    }
  }
  const out = core.render(an, fields, { ipdLock: false, engine: 'phase-warp' });
  const pcm = out.channels[0];
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) {
    const a = Math.abs(pcm[i]);
    if (a > peak) peak = a;
  }
  if (peak > 1e-6) {
    const sc = 0.78 / peak;
    for (let i = 0; i < pcm.length; i++) pcm[i] *= sc;
  }
  const baseName = String(stamp.name || 'Stamp').replace(/\s*·\s*Scratch$/i, '');
  return {
    channels: [pcm],
    sampleRate: sr,
    meta: {
      sourceId: stamp.id || null,
      baseName,
      color: stamp.color || '#67e8f9',
      origWidth: W,
      origHeight: H,
      uPerRow: uRow,
      natU,
      r0: rMin,
      r1: rMax,
      padCols,
      ref: stamp.ref || 1
    }
  };
}

/**
 * Converts Scratchpad PCM (whole pad or purple selection) back into an unwarped Stamp motif,
 * faithfully preserving soft-erased fades down to -60 dB while trimming dead exterior silence.
 */
export function pcmToStamp(
  core: SpectralCoreLike | null | undefined,
  channels: readonly Float32Array[] | null | undefined,
  sampleRate = 48000,
  opts: PcmToStampOptions = {}
): CapturedStampMotif | null {
  if (!core || !channels?.length || !channels[0]?.length) return null;
  const sr = Math.max(8000, Math.round(Number(sampleRate) || 48000));
  const total = channels[0].length;
  const R = core.ROWS;
  const K = core.K;
  const f0 = clamp(Math.round(opts.start ?? 0), 0, Math.max(0, total - 1));
  const f1 = clamp(Math.round(opts.end ?? total), f0 + 1, total);
  if (f1 - f0 < core.HOP * 2) return null;
  const e0 = Math.max(0, f0 - core.N);
  const e1 = Math.min(total, f1 + core.N);
  const mono = new Float32Array(e1 - e0);
  const chCount = Math.min(2, channels.length);
  for (let c = 0; c < chCount; c++) {
    const ch = channels[c];
    for (let i = 0; i < mono.length; i++) mono[i] += ch[e0 + i] / chCount;
  }
  const an = core.analyze({ start: e0, channels: [mono] }, sr, f0, f1);
  const lay = an.lay;
  const ax = core.axis(sr);
  const spec = an.spec[0];
  const frames: number[] = [];
  for (let m = 0; m < lay.frames; m++) {
    const ctr = lay.first + m * core.HOP + core.N / 2;
    if (ctr >= f0 && ctr <= f1) frames.push(m);
  }
  const W0 = frames.length;
  if (W0 < 2) return null;
  const full = new Float32Array(W0 * R);
  let peak = 0;
  for (let x = 0; x < W0; x++) {
    const o = frames[x] * K;
    const mag = (k: number) => Math.hypot(spec.re[o + k], spec.im[o + k]);
    for (let r = 0; r < R; r++) {
      const hz = core.uToHz(r / (R - 1), sr);
      const kl = core.uToHz((r - 0.5) / (R - 1), sr) / ax.binHz;
      const kh = core.uToHz((r + 0.5) / (R - 1), sr) / ax.binHz;
      let v = 0;
      if (kh - kl < 1) {
        const kf = hz / ax.binHz;
        const k0 = Math.floor(kf);
        const fr = kf - k0;
        if (k0 >= 1 && k0 < K - 1) v = mag(k0) * (1 - fr) + mag(k0 + 1) * fr;
      } else {
        for (let k = Math.max(1, Math.ceil(kl)); k <= Math.min(K - 2, Math.floor(kh)); k++) {
          v = Math.max(v, mag(k));
        }
      }
      full[x * R + r] = v;
      if (v > peak) peak = v;
    }
  }
  if (peak <= 1e-9) return null;
  // Trim only pure exterior silence (< -60 dB) with a 2-cell margin so soft-erased fades stay intact.
  const thr = peak * 0.001;
  let xMin = W0 - 1;
  let xMax = 0;
  let rMin = R - 1;
  let rMax = 0;
  for (let x = 0; x < W0; x++) {
    for (let r = 0; r < R; r++) {
      if (full[x * R + r] > thr) {
        if (x < xMin) xMin = x;
        if (x > xMax) xMax = x;
        if (r < rMin) rMin = r;
        if (r > rMax) rMax = r;
      }
    }
  }
  if (xMax < xMin || rMax < rMin) return null;
  xMin = Math.max(0, xMin - 2);
  xMax = Math.min(W0 - 1, xMax + 2);
  rMin = Math.max(0, rMin - 2);
  rMax = Math.min(R - 1, rMax + 2);
  const W = Math.max(2, xMax - xMin + 1);
  const H = Math.max(2, rMax - rMin + 1);
  const data = new Float32Array(W * H);
  const grainData = new Float32Array(W * H);
  for (let x = 0; x < W; x++) {
    const sx = xMin + x;
    for (let y = 0; y < H; y++) {
      const r = rMax - y;
      const v = full[sx * R + r] / peak;
      data[y * W + x] = v;
      // Local vertical sharpness gives tonal ridges high grain (~0.92) and noisy haze softer grain (~0.45).
      const vDn = r > 0 ? full[sx * R + r - 1] / peak : 0;
      const vUp = r < R - 1 ? full[sx * R + r + 1] / peak : 0;
      const avgNbr = (vDn + vUp) * 0.5;
      const sharp = v > 1e-4 ? clamp((v - avgNbr * 0.6) / Math.max(v, 1e-4), 0, 1) : 0;
      grainData[y * W + x] = clamp(0.45 + 0.47 * sharp, 0, 1);
    }
  }
  const meta = opts.meta || null;
  const baseName = String(opts.name || meta?.baseName || 'Scratchpad').replace(
    /\s*·\s*Scratch$/i,
    ''
  );
  return {
    id: 'scratch:' + Date.now(),
    name: `${baseName} · Scratch`,
    category: 'Captured',
    kind: 'capture',
    color: meta?.color || '#c084fc',
    width: W,
    height: H,
    data,
    grainData,
    ref: peak / ((core.N / 4) * 0.125),
    uPerRow: 1 / (R - 1),
    natU: (rMin + rMax) / 2 / (R - 1)
  };
}

export const LOUPE_MS_MIN = 80;
export const LOUPE_MS_MAX = 2400;
export const LOUPE_MS_DEF = 320;
export const LOUPE_OCT_MIN = 0.15;
export const LOUPE_OCT_MAX = 6;
export const LOUPE_OCT_DEF = 1;

/**
 * Builds a click-free, zero-dropout seamlessly looping mono slice `[a, b)` via C¹ raised-cosine
 * overlap-add crossfading.
 */
export function buildLoupeLoopSamples(
  srcCh: Float32Array | null | undefined,
  a: number,
  b: number,
  sr: number
): Float32Array {
  const total = srcCh?.length || 0;
  if (!total || !srcCh) return new Float32Array(2);
  const start = clamp(Math.floor(a), 0, Math.max(0, total - 1));
  const end = clamp(Math.floor(b), start + 1, total);
  const n = Math.max(2, end - start);
  const out = new Float32Array(n);
  out.set(srcCh.subarray(start, start + n));
  const xf = Math.min(Math.round(sr * 0.045), Math.floor(n * 0.35));
  if (xf >= 8 && end + xf <= total) {
    // Fold continuation [end .. end+xf) seamlessly into head [0 .. xf) so out[n-1] flows directly into out[0].
    for (let i = 0; i < xf; i++) {
      const s = Math.sin(((i + 0.5) / xf) * (Math.PI * 0.5));
      const wHead = s * s;
      const wTail = 1 - wHead;
      out[i] = srcCh[end + i] * wTail + srcCh[start + i] * wHead;
    }
  } else if (xf >= 8 && start >= xf) {
    // Near file end: fold pre-roll [start-xf .. start) seamlessly into tail [n-xf .. n).
    for (let i = 0; i < xf; i++) {
      const s = Math.sin(((i + 0.5) / xf) * (Math.PI * 0.5));
      const wPre = s * s;
      const wEnd = 1 - wPre;
      out[n - xf + i] = srcCh[end - xf + i] * wEnd + srcCh[start - xf + i] * wPre;
    }
  } else {
    // Short file fallback: smooth C¹ raised-cosine edge tapers (never linear corners).
    const edge = Math.min(Math.max(4, xf), n >> 2);
    for (let i = 0; i < edge; i++) {
      const s = Math.sin(((i + 0.5) / edge) * (Math.PI * 0.5));
      const w = s * s;
      out[i] *= w;
      out[n - 1 - i] *= w;
    }
  }
  return out;
}
