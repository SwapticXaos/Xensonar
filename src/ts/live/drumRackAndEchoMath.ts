/**
 * Live Room — Drum Rack Echo Timing, Beat Grid Transforms, Waveshaper Curve,
 * Hall Reverb Impulse & Rack Parameter Sanitization.
 *
 * Strictly typed, zero-DOM, zero-WebAudio mathematical core extracted from
 * `src/rhythm/02_bass_and_rack.js`.
 * Compiled into `js-010-main-bundle` (`__XenCore`) as `__XenTs_drumRackAndEchoMath`.
 */

import type { EchoGrid, EchoTimes, RackParams } from './drumRack';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------------------
// 1. Drum Echo Lane Bitmask, Grid, Timing & Tuplet Math
// ---------------------------------------------------------------------------

export const DRUM_ECHO_LANE_ORDER = [
  'kick',
  'snare',
  'hatClosed',
  'hatOpen',
  'clap',
  'perc',
  'sample1',
  'sample2',
  'sample3',
  'sample4',
  'sample5',
  'sample6'
] as const;

export const DRUM_ECHO_LANE_ALL = (1 << DRUM_ECHO_LANE_ORDER.length) - 1;

export const DRUM_ECHO_LANE_ALIAS: Readonly<Record<string, string>> = Object.freeze({
  hat_closed: 'hatClosed',
  hat_open: 'hatOpen'
});

export const DRUM_ECHO_INT_LIMITS: Readonly<Record<string, readonly [number, number]>> = Object.freeze({
  drumEchoLanes: [0, 4095],
  drumEchoMarker: [1, 256],
  drumEchoMode: [0, 2],
  drumEchoNum: [1, 64],
  drumEchoDen: [1, 128],
  drumEchoPolyL: [1, 16],
  drumEchoPolyR: [1, 16]
});

export const DRUM_ECHO_LEGACY_DIVISIONS: ReadonlyArray<readonly [number, number]> = Object.freeze([
  [1, 16],
  [1, 12],
  [1, 8],
  [1, 6],
  [3, 16],
  [1, 4],
  [3, 8],
  [1, 2]
]);

export const DRUM_ECHO_MAX_SEC = 3.9;
export const DRUM_MIX_REFERENCE = 0.52;

export const DRUM_RACK_DEFAULTS: Readonly<RackParams> = Object.freeze({
  bassVoice: 'classic',
  bassResonance: 0,
  bassEnvelope: 1,
  bassDecay: 1,
  bassSub: 1,
  bassVoiceRecipe: null,
  bassVoiceUserId: '',
  bassVoiceUserName: '',
  drumPhaser: 0,
  drumPhaserRate: 0.28,
  drumPhaserDepth: 0.55,
  drumDistance: 0,
  drumPan: 0,
  drumDecay: 1,
  drumVolume: DRUM_MIX_REFERENCE,
  drumGlue: 0,
  drumDrive: 0,
  drumBoom: 0,
  drumEcho: 0,
  drumEchoLanes: 4095,
  drumEchoMode: 0,
  drumEchoNum: 3,
  drumEchoDen: 16,
  drumEchoMarker: 3,
  drumEchoFeel: 0,
  drumEchoWarp: 1,
  drumEchoMs: 375,
  drumEchoPolyL: 1,
  drumEchoPolyR: 1,
  drumEchoCross: 1,
  drumEchoFeedback: 0.45,
  drumEchoTone: 0.45,
  drumEchoSpread: 0.6
});

export function computeDrumEchoLaneBit(lane: string): number {
  const canonical = DRUM_ECHO_LANE_ALIAS[lane] || lane;
  const idx = (DRUM_ECHO_LANE_ORDER as readonly string[]).indexOf(canonical);
  return idx < 0 ? 0 : 1 << idx;
}

export function computeGcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function buildEvenEchoGrid(seg = 16): EchoGrid {
  const count = Math.max(1, Math.min(256, Math.round(seg || 16)));
  return {
    seg: count,
    cuts: Array.from({ length: count + 1 }, (_, i) => i / count),
    shifted: false
  };
}

export function buildEchoGridFromMarkers(
  segmentsPerBar: number,
  normalizedMarkers: readonly number[]
): EchoGrid {
  const seg = Math.max(1, Math.min(256, Math.round(segmentsPerBar || 16)));
  const cuts = [0, ...normalizedMarkers, 1];
  const shifted = cuts.some((c, i) => Math.abs(c - i / seg) > 1e-4);
  return { seg, cuts, shifted };
}

export function computeDrumEchoMarkerRatio(k: number, grid: EchoGrid): number {
  const kk = Math.max(1, Math.min(grid.seg * 2, Math.round(k || 1)));
  return Math.floor(kk / grid.seg) + grid.cuts[kk % grid.seg];
}

export function computeDrumEchoTimes(
  params: Partial<RackParams> | null | undefined,
  stepSec: number,
  grid: EchoGrid
): EchoTimes {
  const p = params || {};
  const bar = stepSec * 16;
  const mode = p.drumEchoMode ?? 0;
  const num = p.drumEchoNum ?? 3;
  const den = p.drumEchoDen ?? 16;
  const l = p.drumEchoPolyL ?? 1;
  const r = p.drumEchoPolyR ?? 1;
  const ratio = mode === 2 ? computeDrumEchoMarkerRatio(p.drumEchoMarker ?? 3, grid) : num / den;
  const warp = mode === 1 ? 1 : clamp(p.drumEchoWarp ?? 1, 0.25, 4);
  const base = mode === 1 ? (p.drumEchoMs ?? 375) / 1000 : bar * ratio * warp;
  const feel = (clamp(p.drumEchoFeel ?? 0, -1, 1) * bar) / 32;
  const left = clamp(base, 0.005, DRUM_ECHO_MAX_SEC);
  const rawRight = (left * l) / r;
  const right = clamp(rawRight, 0.005, DRUM_ECHO_MAX_SEC);
  const firstLeft = clamp(left + feel, 0.005, DRUM_ECHO_MAX_SEC);
  const firstRight = clamp(right + feel, 0.005, DRUM_ECHO_MAX_SEC);
  return {
    left,
    right,
    firstLeft,
    firstRight,
    feel,
    warp,
    base,
    bar,
    ratioOfBar: base / bar,
    beats: base / (bar / 4),
    clamped: base > DRUM_ECHO_MAX_SEC || rawRight > DRUM_ECHO_MAX_SEC
  };
}

export interface NearestMarkerResult {
  readonly k: number;
  readonly seg: number;
  readonly error: number;
}

export function findNearestDrumEchoMarker(
  sec: number,
  stepSec: number,
  grid: EchoGrid
): NearestMarkerResult {
  const x = sec / (stepSec * 16);
  let best = 1;
  let err = Infinity;
  for (let k = 1; k <= grid.seg * 2; k++) {
    const e = Math.abs(computeDrumEchoMarkerRatio(k, grid) - x);
    if (e < err) {
      err = e;
      best = k;
    }
  }
  return { k: best, seg: grid.seg, error: err / Math.max(1e-6, x) };
}

export interface NearestFractionResult {
  readonly num: number;
  readonly den: number;
  readonly error: number;
}

export function findNearestDrumEchoFraction(
  sec: number,
  stepSec: number,
  maxDen = 32
): NearestFractionResult {
  const x = sec / (stepSec * 16);
  let bestNum = 1;
  let bestDen = 16;
  let err = Infinity;
  for (let d = 1; d <= maxDen; d++) {
    const n = Math.max(1, Math.round(x * d));
    const e = Math.abs(n / d - x) / x;
    if (e < err - 1e-9) {
      err = e;
      bestNum = n;
      bestDen = d;
    }
  }
  const g = computeGcd(bestNum, bestDen);
  return { num: bestNum / g, den: bestDen / g, error: err };
}

const TUPLET_DIVISORS: ReadonlyArray<readonly [number, string]> = Object.freeze([
  [3, 'triplet'],
  [5, 'quintuplet'],
  [7, 'septuplet'],
  [9, 'nonuplet'],
  [11, '11-tuplet'],
  [13, '13-tuplet']
]);

export function formatDrumEchoTupletName(num: number, den: number): string {
  if (den <= 0) return '';
  const pow2 = (n: number): boolean => n > 0 && (n & (n - 1)) === 0;
  const g = computeGcd(num, den);
  const n = num / g;
  const d = den / g;
  if (pow2(d)) {
    return n === 1
      ? 'straight'
      : n === 3
        ? 'dotted'
        : n === 7
          ? 'double-dotted'
          : `odd ${n}/${d}`;
  }
  for (const [k, name] of TUPLET_DIVISORS) {
    if (d % k === 0 && pow2(d / k)) {
      return name + (n > 1 ? ` ×${n}` : '');
    }
  }
  return 'free ratio';
}

// ---------------------------------------------------------------------------
// 2. Rack Parameter Sanitization & Legacy Migration
// ---------------------------------------------------------------------------

const RACK_FLOAT_LIMITS: Readonly<Record<string, readonly [number, number]>> = Object.freeze({
  drumEchoWarp: [0.25, 4],
  drumEchoFeel: [-1, 1],
  drumEchoMs: [10, 3900],
  drumEchoFeedback: [0, 0.92],
  drumPhaserRate: [0.05, 2],
  bassDecay: [0.25, 2],
  drumDecay: [0.25, 2],
  bassEnvelope: [0, 2],
  bassSub: [0, 1.5],
  drumPan: [-1, 1]
});

export function sanitizeDrumRackParams(
  value: Record<string, unknown> | null | undefined,
  knownBassVoices: Readonly<Record<string, unknown>>,
  cleanBassRecipe: (raw: unknown) => RackParams['bassVoiceRecipe']
): RackParams {
  const v = value && typeof value === 'object' ? value : {};
  const cleanedRecipe = v.bassVoice === 'custom' ? cleanBassRecipe(v.bassVoiceRecipe) : null;
  const bassVoice =
    v.bassVoice === 'custom' && cleanedRecipe
      ? 'custom'
      : typeof v.bassVoice === 'string' && Object.prototype.hasOwnProperty.call(knownBassVoices, v.bassVoice)
        ? v.bassVoice
        : 'classic';

  const out: Record<string, unknown> = {
    ...DRUM_RACK_DEFAULTS,
    bassVoice,
    bassVoiceRecipe: bassVoice === 'custom' ? cleanedRecipe : null,
    bassVoiceUserId:
      bassVoice === 'custom' && typeof v.bassVoiceUserId === 'string'
        ? v.bassVoiceUserId.slice(0, 95)
        : '',
    bassVoiceUserName:
      bassVoice === 'custom' && typeof v.bassVoiceUserName === 'string'
        ? v.bassVoiceUserName.slice(0, 60)
        : ''
  };

  for (const [key, fallback] of Object.entries(DRUM_RACK_DEFAULTS)) {
    if (
      key === 'bassVoice' ||
      key === 'bassVoiceRecipe' ||
      key === 'bassVoiceUserId' ||
      key === 'bassVoiceUserName'
    ) {
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(DRUM_ECHO_INT_LIMITS, key)) {
      const [lo, hi] = DRUM_ECHO_INT_LIMITS[key];
      let raw = v[key];
      if (
        !Number.isFinite(raw) &&
        (key === 'drumEchoNum' || key === 'drumEchoDen') &&
        Number.isFinite(v.drumEchoDivision)
      ) {
        const legacy =
          DRUM_ECHO_LEGACY_DIVISIONS[clamp(Math.round(Number(v.drumEchoDivision)), 0, 7)];
        raw = key === 'drumEchoNum' ? legacy[0] : legacy[1];
      }
      out[key] = Number.isFinite(raw) ? clamp(Math.round(Number(raw)), lo, hi) : fallback;
      continue;
    }
    const [lo, hi] = RACK_FLOAT_LIMITS[key] ?? [0, 1];
    out[key] = Number.isFinite(v[key]) ? clamp(Number(v[key]), lo, hi) : fallback;
  }

  return out as unknown as RackParams;
}

// ---------------------------------------------------------------------------
// 3. Drum Bus Waveshaper Curve & Deterministic Hall Reverb IR
// ---------------------------------------------------------------------------

export function buildDrumBusDriveCurve(length = 1024): Float32Array {
  const n = Math.max(2, Math.round(length));
  const c = new Float32Array(n);
  const norm = Math.tanh(1.21);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * 1.15 + 0.06 * x * x) / norm;
  }
  return c;
}

export interface DrumHallImpulse {
  readonly length: number;
  readonly channels: readonly [Float32Array, Float32Array];
}

/**
 * DRUM-HALL-01: Deterministic 7.2 s Park-Miller stereo hall impulse response.
 */
export function generateDrumHallImpulseChannels(
  sampleRate: number,
  durationSec = 7.2
): DrumHallImpulse {
  const sr = Math.max(8000, Number(sampleRate) || 48000);
  const len = Math.max(16, Math.round(sr * durationSec));
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  const pair: [Float32Array, Float32Array] = [left, right];
  for (let c = 0; c < 2; c++) {
    const d = pair[c];
    let seed = c ? 7919 : 104729;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      const t = i / sr;
      const n = seed / 1073741823.5 - 1;
      d[i] = n * Math.exp(-t * 0.96) * (t < 0.012 ? t / 0.012 : 1) * (1 - 0.35 * Math.exp(-t * 3));
    }
  }
  return { length: len, channels: pair };
}

// ---------------------------------------------------------------------------
// 4. Drum Beat Grid Transformations (Double / Humanize / Ghost / Rotate / etc.)
// ---------------------------------------------------------------------------

export interface MutableStepProgramLike {
  stepIndex?: number;
  value?: number;
  microOffsetRatio: number;
  decayLock?: number;
  toneLock?: number;
  layers?: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface MutableBeatGridLike {
  bars: number;
  segmentsPerBar: number;
  stepCount: number;
  laneOrder: string[];
  laneSteps: Record<string, number[]>;
  stepPrograms?: Record<string, Record<number, MutableStepProgramLike>>;
  useCustom?: boolean;
  [key: string]: unknown;
}

export type BeatTransformKind =
  | 'double'
  | 'humanize'
  | 'ghost'
  | 'left'
  | 'right'
  | 'sparse'
  | 'pulse'
  | 'backbeat';

export interface TransformBeatOptions {
  readonly defaultLaneOrder: readonly string[];
  readonly maxBars: number;
  readonly ensureProgram: (
    existing: MutableStepProgramLike | undefined,
    lane: string,
    stepIndex: number,
    value: number
  ) => MutableStepProgramLike;
  readonly random?: () => number;
}

/**
 * Mutates a cloned beat grid according to `kind` while migrating per-step
 * programs alongside doubled or rotated hits.
 */
export function transformDrumBeatGrid<G extends MutableBeatGridLike>(
  next: G,
  kind: BeatTransformKind | string,
  opts: TransformBeatOptions
): G {
  const steps = next.stepCount;
  const seg = next.segmentsPerBar || 16;
  const lanes = next.laneOrder && next.laneOrder.length ? next.laneOrder : [...opts.defaultLaneOrder];
  const rand = opts.random ?? Math.random;

  if (kind === 'double') {
    const curBars = Math.max(1, next.bars || 1);
    const maxBars = opts.maxBars > 0 ? opts.maxBars : 8;
    if (curBars >= maxBars) return next;
    const newBars = Math.min(maxBars, curBars * 2);
    const newSteps = newBars * seg;
    next.bars = newBars;
    next.stepCount = newSteps;
    for (const lane of lanes) {
      const src = next.laneSteps[lane] || [];
      next.laneSteps[lane] = Array.from({ length: newSteps }, (_, i) => src[i % steps] || 0);
    }
    const nextProgs: Record<string, Record<number, MutableStepProgramLike>> = {};
    const prevProgs: Record<string, Record<number, MutableStepProgramLike>> | undefined = next.stepPrograms;
    if (prevProgs) {
      for (const lane of Object.keys(prevProgs)) {
        const src: Record<number, MutableStepProgramLike> = prevProgs[lane] || {};
        const out: Record<number, MutableStepProgramLike> = {};
        for (let rep = 0; rep * steps < newSteps; rep++) {
          for (const [idx, prog] of Object.entries(src)) {
            const t = rep * steps + Number(idx);
            if (t < newSteps && (next.laneSteps[lane]?.[t] || 0) > 0) {
              out[t] = {
                ...prog,
                stepIndex: t,
                layers: (prog.layers || []).map((l) => ({ ...l }))
              };
            }
          }
        }
        if (Object.keys(out).length) nextProgs[lane] = out;
      }
    }
    next.stepPrograms = nextProgs;
    next.useCustom = true;
    return next;
  }

  if (kind === 'humanize') {
    next.stepPrograms = next.stepPrograms || {};
    for (const lane of lanes) {
      const src = next.laneSteps[lane] || [];
      const progs: Record<number, MutableStepProgramLike> = { ...(next.stepPrograms[lane] || {}) };
      const isKick = lane === 'kick';
      const isHat = lane === 'hatClosed' || lane === 'hatOpen';
      for (let i = 0; i < steps; i++) {
        const v = src[i] || 0;
        if (v <= 0) continue;
        const isDownbeat = i % seg === 0;
        const velJitter =
          isDownbeat && isKick ? 1 : 1 + (rand() * 2 - 1) * (isHat ? 0.16 : 0.11);
        const nv = clamp(Math.round(v * velJitter * 100) / 100, 0.18, 1.2);
        src[i] = nv;
        const p = opts.ensureProgram(progs[i], lane, i, nv);
        const maxShift = isDownbeat && isKick ? 0.012 : isHat ? 0.065 : 0.045;
        p.value = nv;
        p.microOffsetRatio = clamp(
          Math.round((p.microOffsetRatio + (rand() * 2 - 1) * maxShift) * 100) / 100,
          -0.45,
          0.45
        );
        progs[i] = p;
      }
      next.laneSteps[lane] = src;
      next.stepPrograms[lane] = progs;
    }
    next.useCustom = true;
    return next;
  }

  if (kind === 'ghost') {
    const sn = next.laneSteps.snare || Array<number>(steps).fill(0);
    const kk = next.laneSteps.kick || [];
    const ghosts = [
      Math.round((seg * 3) / 16),
      Math.round((seg * 7) / 16),
      Math.round((seg * 9) / 16),
      Math.round((seg * 15) / 16)
    ];
    next.stepPrograms = next.stepPrograms || {};
    const snProgs: Record<number, MutableStepProgramLike> = { ...(next.stepPrograms.snare || {}) };
    for (let bar = 0; bar < Math.max(1, next.bars || 1); bar++) {
      for (const g of ghosts) {
        const i = bar * seg + clamp(g, 0, seg - 1);
        if (i < steps && !(sn[i] > 0) && !(kk[i] > 0)) {
          const v = Math.round((0.26 + rand() * 0.1) * 100) / 100;
          sn[i] = v;
          const p = opts.ensureProgram(snProgs[i], 'snare', i, v);
          p.value = v;
          p.decayLock = 0.65;
          p.toneLock = 0.72;
          snProgs[i] = p;
        }
      }
    }
    next.laneSteps.snare = sn;
    next.stepPrograms.snare = snProgs;
    next.useCustom = true;
    return next;
  }

  for (const lane of lanes) {
    const source = next.laneSteps[lane] || [];
    next.laneSteps[lane] = Array.from({ length: steps }, (_, i) => {
      if (kind === 'right' || kind === 'left') {
        return source[(i + (kind === 'right' ? -1 : 1) + steps) % steps] || 0;
      }
      if (kind === 'sparse') return i % 2 === 0 ? source[i] || 0 : 0;
      if (kind === 'pulse' && (lane === 'hatClosed' || lane === 'hatOpen')) {
        return lane === 'hatClosed' && i % 2 === 0 ? 0.65 : 0;
      }
      if (kind === 'backbeat' && (lane === 'snare' || lane === 'clap')) {
        return lane === 'snare' && i % seg === Math.floor(seg / 2) ? 0.85 : 0;
      }
      return source[i] || 0;
    });
  }

  const prevRotProgs: Record<string, Record<number, MutableStepProgramLike>> | undefined = next.stepPrograms;
  if (prevRotProgs) {
    for (const lane of Object.keys(prevRotProgs)) {
      const source: Record<number, MutableStepProgramLike> = prevRotProgs[lane] || {};
      const programs: Record<number, MutableStepProgramLike> = {};
      for (const [index, program] of Object.entries(source)) {
        const target =
          kind === 'left' || kind === 'right'
            ? (Number(index) + (kind === 'right' ? 1 : -1) + steps) % steps
            : Number(index);
        if ((next.laneSteps[lane]?.[target] || 0) > 0) {
          programs[target] = { ...program, stepIndex: target };
        }
      }
      prevRotProgs[lane] = programs;
    }
  }
  next.useCustom = true;
  return next;
}
