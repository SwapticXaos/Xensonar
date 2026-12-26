/* TS-MOD-45: Playfield loudness/decay/hue modulators, LRU-cached microtonal scale grid &
 *            keyboard pitch resolver, waveshaper/wavefolder transfer curves & audio tap forensics.
 *
 * Historical donors (origin/reference/ts-400.2):
 *   - src/features/soundLibrary/audioTapDiagnostics.ts
 *   - src/features/resonance/psychedelicSpiralDevice.ts
 *   - src/features/xensonar/input/resonanceKeyboardPitchLane.ts
 * Production carrier: src/runtime/instrument/01_voice_gradients_and_effects.js
 *   (preserves GRID-SHIFT-KBD-01 unshifted key-pair anchoring, extended multi-period keyboard
 *    descending resolution, binary-search Y snapping, and exact curve sample counts/normalizations).
 * Zone: HOT-safe pure runtime module (zero DOM, zero React, zero global window.* writes). */

import { clampNum, clampUnit, lerpNum } from '../core/numeric';

/* ============================================================================
 * 1. Playfield Loudness, Voice Decay & Scale Degree Hue (legacy `iZ`, `Ex`, `bj`)
 * ========================================================================== */

export type PlayfieldLoudnessMode = 'none' | 'left_quiet_right_loud' | 'left_loud_right_quiet' | string;
export type VoiceDecayProfile = 'abrupt' | 'linear' | 'bellcurve' | 'exponential' | 'late_falloff' | string;

/** Legacy `iZ` */
export function computePlayfieldLoudnessMultiplier(
  x: number,
  enabled: boolean,
  mode: PlayfieldLoudnessMode,
  playfieldWidth: number,
  smoothstepFn: (t: number) => number
): number {
  if (!enabled || mode === 'none') return 1;
  const shaped = smoothstepFn(clampNum(x / playfieldWidth, 0, 1));
  if (mode === 'left_quiet_right_loud') return lerpNum(0.55, 1.35, shaped);
  if (mode === 'left_loud_right_quiet') return lerpNum(1.35, 0.55, shaped);
  return 1;
}

/** Legacy `Ex` */
export function evaluateVoiceDecayProfile(progress: number, profile: VoiceDecayProfile): number {
  const t = clampNum(progress, 0, 1);
  if (profile === 'abrupt') return 1;
  if (profile === 'linear') return Math.max(0.04, 1 - t);
  if (profile === 'bellcurve') return Math.max(0.02, Math.exp(-Math.pow(t * 3.6, 2)));
  if (profile === 'exponential') return Math.max(0.02, Math.exp(-t * 5.2));
  if (profile === 'late_falloff') {
    return t < 0.65 ? 1 - t * 0.18 : Math.max(0.02, 0.88 - Math.pow((t - 0.65) / 0.35, 1.35));
  }
  return 1;
}

/** Legacy `bj` */
export function mapScaleDegreeToHue(
  tuningId: string,
  degreeIndex: number,
  degreeCount: number
): number | null {
  if (degreeCount <= 0) return 0;
  if (tuningId === 'bp') {
    if (degreeIndex === degreeCount - 1) return null;
    const span = Math.max(1, degreeCount - 1);
    return clampNum(degreeIndex / Math.max(1, span - 1), 0, 1) * 270;
  }
  return clampNum(degreeIndex / Math.max(1, degreeCount - 1), 0, 1) * 270;
}

/* ============================================================================
 * 2. Microtonal Scale Grid & Keyboard Pitch Resolver (LRU-Cached)
 *    (legacy `sZ`, `I5`, `yj`, `Sj`, `RA`, `Fx`, `lZ`, `__xenKeyPairs`, `uw`, `wF`, `cZ`, `uZ`)
 * ========================================================================== */

/* Worked example — "Which frequency does a muted or offset step produce?"
 *   Base 220 Hz, 12-EDO (period 2) or JI (1/1, 5/4, 3/2) or Bohlen-Pierce tritave (period 3):
 *   - Muting degree `d` (`mutedIndices.includes(d)`) omits every period repetition of `d` from
 *     the grid (`computeGridFrequencies`) and keyboard pairs (`computeKeyboardKeyPairs`): it
 *     yields silence/absence, never a substitute pitch.
 *   - Offsetting degree `d` by `k` (10-cent steps) multiplies its resolved pitch by
 *     `2^((k * 10) / 1200)` (e.g. JI 3/2 = 330 Hz with `k = -2` -> `330 * 2^(-20/1200) ≈ 326.2097 Hz`).
 *   - `GRID-SHIFT-KBD-01`: keyboard key pairs anchor on the UNSHIFTED frequency before applying
 *     offsets, so shifting a root step across a viewport edge retunes key 0 without collapsing keys.
 *   - Unknowns preserved: a scale grid alone determines no song form, meter, or recorded tonal center. */

export const SCALE_GRID_LRU_CAPACITY = 64;

export interface JiRatioDegree {
  ratio: number;
}

export interface ScaleGridResolverDeps {
  getFrequencyRange: (baseFreq: number) => { min: number; max: number };
  jiRatios: readonly JiRatioDegree[];
  getScaleCents: (tuningId: string) => readonly number[];
  getScalePeriod: (tuningId: string) => number;
}

export interface PlayfieldYMapperDeps extends ScaleGridResolverDeps {
  yToFreq: (y: number) => number;
  freqToY: (hz: number) => number;
  playfieldHeight: number;
}

/** Legacy `I5` */
export function encodeDegreeIndexList(values: readonly number[], includeZero = true): string {
  if (!values.length) return '';
  return includeZero
    ? values.join(',')
    : values
        .map((val, idx) => (val ? `${idx}:${val}` : ''))
        .filter(Boolean)
        .join(',');
}

/** Legacy `yj` */
export function buildScaleGridCacheKey(
  baseFreq: number,
  tuningId: string,
  mutedIndices: readonly number[],
  centStepOffsets: readonly number[],
  kind: string
): string {
  return `${kind}|${tuningId}|${baseFreq.toFixed(6)}|m:${encodeDegreeIndexList(mutedIndices)}|o:${encodeDegreeIndexList(centStepOffsets, false)}`;
}

/** Legacy `Sj` */
export function lruMapGet<T>(cache: Map<string, T>, key: string): T | null {
  const hit = cache.get(key);
  if (!hit) return null;
  cache.delete(key);
  cache.set(key, hit);
  return hit;
}

/** Legacy `RA` */
export function lruMapSet<T>(
  cache: Map<string, T>,
  key: string,
  value: T,
  capacity: number = SCALE_GRID_LRU_CAPACITY
): T {
  cache.set(key, value);
  if (cache.size <= capacity) return value;
  const oldestKey = cache.keys().next().value;
  if (oldestKey !== undefined) {
    cache.delete(oldestKey);
  }
  return value;
}

/** Legacy `Fx` */
export function computeGridFrequencies(
  baseFreq: number,
  tuningId: string,
  mutedIndices: readonly number[] = [],
  centStepOffsets: readonly number[] = [],
  deps: ScaleGridResolverDeps,
  cache?: Map<string, number[]>
): number[] {
  const key = cache
    ? buildScaleGridCacheKey(baseFreq, tuningId, mutedIndices, centStepOffsets, 'grid')
    : '';
  if (cache) {
    const hit = lruMapGet(cache, key);
    if (hit) return hit;
  }

  const freqs: number[] = [];
  const muted = new Set(mutedIndices);
  const { min, max } = deps.getFrequencyRange(baseFreq);

  if (tuningId === 'ji') {
    const octaves = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
    for (const oct of octaves) {
      deps.jiRatios.forEach((entry, idx) => {
        if (muted.has(idx)) return;
        const offsetCents = (centStepOffsets[idx] ?? 0) * 10;
        const hz = baseFreq * entry.ratio * Math.pow(2, oct) * Math.pow(2, offsetCents / 1200);
        if (hz >= min && hz <= max) freqs.push(hz);
      });
    }
    const sorted = [...new Set(freqs.map((hz) => Number(hz.toFixed(4))))].sort((a, b) => a - b);
    return cache ? lruMapSet(cache, key, sorted) : sorted;
  }

  const centsList = deps.getScaleCents(tuningId);
  const period = deps.getScalePeriod(tuningId);
  if (!centsList.length || !Number.isFinite(period) || period <= 1) {
    return cache ? lruMapSet(cache, key, []) : [];
  }

  const minPeriod =
    Math.floor(Math.log(Math.max(min, 1e-4) / Math.max(baseFreq, 1e-4)) / Math.log(period)) - 2;
  const maxPeriod =
    Math.ceil(Math.log(Math.max(max, 1e-4) / Math.max(baseFreq, 1e-4)) / Math.log(period)) + 2;

  for (let pIdx = minPeriod; pIdx <= maxPeriod; pIdx += 1) {
    const periodMul = Math.pow(period, pIdx);
    centsList.forEach((cents, idx) => {
      if (muted.has(idx)) return;
      const offsetCents = (centStepOffsets[idx] ?? 0) * 10;
      const hz = baseFreq * Math.pow(2, (cents + offsetCents) / 1200) * periodMul;
      if (hz >= min && hz <= max) freqs.push(hz);
    });
  }

  const sorted = [...new Set(freqs.map((hz) => Number(hz.toFixed(4))))].sort((a, b) => a - b);
  return cache ? lruMapSet(cache, key, sorted) : sorted;
}

/** Legacy `lZ`: binary search snap of playfield Y to active grid line */
export function snapPlayfieldYToGrid(
  y: number,
  baseFreq: number,
  tuningId: string,
  mutedIndices: readonly number[] = [],
  centStepOffsets: readonly number[] = [],
  deps: PlayfieldYMapperDeps,
  gridCache?: Map<string, number[]>
): number {
  const targetHz = deps.yToFreq(y);
  const grid = computeGridFrequencies(baseFreq, tuningId, mutedIndices, centStepOffsets, deps, gridCache);
  if (!grid.length) return clampNum(y, 0, deps.playfieldHeight);
  if (!Number.isFinite(targetHz)) return deps.freqToY(grid[0]);

  let lo = 0;
  let hi = grid.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (grid[mid] < targetHz) lo = mid + 1;
    else hi = mid;
  }
  const below = grid[Math.max(0, lo - 1)];
  const above = grid[Math.min(lo, grid.length - 1)];
  return deps.freqToY(targetHz - below <= above - targetHz ? below : above);
}

/**
 * Legacy `__xenKeyPairs` (GRID-SHIFT-KBD-01):
 * Keys belong to scale steps; offsets retune a key without re-cutting the unshifted anchor window.
 */
export function computeKeyboardKeyPairs(
  baseFreq: number,
  tuningId: string,
  mutedIndices: readonly number[] = [],
  centStepOffsets: readonly number[] = [],
  deps: ScaleGridResolverDeps
): Array<[number, number]> {
  const muted = new Set(mutedIndices);
  const { min, max } = deps.getFrequencyRange(baseFreq);
  const out = new Map<number, number>();

  const put = (unshiftedHz: number, degreeIdx: number) => {
    if (unshiftedHz < min || unshiftedHz > max) return;
    const key = Number(unshiftedHz.toFixed(4));
    if (!out.has(key)) {
      const shiftedHz = unshiftedHz * Math.pow(2, ((centStepOffsets[degreeIdx] ?? 0) * 10) / 1200);
      out.set(key, Number(shiftedHz.toFixed(4)));
    }
  };

  if (tuningId === 'ji') {
    for (let oct = -4; oct <= 4; oct++) {
      deps.jiRatios.forEach((entry, idx) => {
        if (!muted.has(idx)) put(baseFreq * entry.ratio * Math.pow(2, oct), idx);
      });
    }
  } else {
    const centsList = deps.getScaleCents(tuningId);
    const period = deps.getScalePeriod(tuningId);
    if (!centsList.length || !Number.isFinite(period) || period <= 1) return [];
    const minPeriod =
      Math.floor(Math.log(Math.max(min, 1e-4) / Math.max(baseFreq, 1e-4)) / Math.log(period)) - 2;
    const maxPeriod =
      Math.ceil(Math.log(Math.max(max, 1e-4) / Math.max(baseFreq, 1e-4)) / Math.log(period)) + 2;
    for (let pIdx = minPeriod; pIdx <= maxPeriod; pIdx++) {
      const periodMul = Math.pow(period, pIdx);
      centsList.forEach((cents, idx) => {
        if (!muted.has(idx)) put(baseFreq * Math.pow(2, cents / 1200) * periodMul, idx);
      });
    }
  }

  return [...out].sort((a, b) => a[0] - b[0]);
}

/** Legacy `uw`: descending keyboard note frequencies starting from root anchor downward */
export function computeDescendingKeyboardNotes(
  baseFreq: number,
  tuningId: string,
  mutedIndices: readonly number[] = [],
  centStepOffsets: readonly number[] = [],
  deps: ScaleGridResolverDeps,
  cache?: Map<string, number[]>
): number[] {
  const key = cache
    ? buildScaleGridCacheKey(baseFreq, tuningId, mutedIndices, centStepOffsets, 'keyboard')
    : '';
  if (cache) {
    const hit = lruMapGet(cache, key);
    if (hit) return hit;
  }

  const pairs = computeKeyboardKeyPairs(baseFreq, tuningId, mutedIndices, centStepOffsets, deps);
  let anchorIdx = -1;
  for (let i = pairs.length - 1; i >= 0; i -= 1) {
    if (pairs[i][0] <= baseFreq * 1.001) {
      anchorIdx = i;
      break;
    }
  }
  if (anchorIdx === -1) anchorIdx = pairs.length - 1;
  const descending = pairs
    .slice(0, anchorIdx + 1)
    .reverse()
    .map((pair) => pair[1]);
  return cache ? lruMapSet(cache, key, descending) : descending;
}

/** Legacy `wF`: period-extended descending keyboard frequency lookup */
export function resolveExtendedKeyboardFrequency(
  baseFreq: number,
  tuningId: string,
  keyIndex: number,
  transposeSteps: number,
  mutedIndices: readonly number[] = [],
  centStepOffsets: readonly number[] = [],
  deps: ScaleGridResolverDeps,
  keyboardCache?: Map<string, number[]>
): number | null {
  const notes = computeDescendingKeyboardNotes(
    baseFreq,
    tuningId,
    mutedIndices,
    centStepOffsets,
    deps,
    keyboardCache
  );
  if (!notes.length) return null;
  const index = Math.max(0, Math.round(keyIndex) + transposeSteps);
  if (index < notes.length) return notes[index];

  const period = deps.getScalePeriod(tuningId);
  const needed = index - notes.length;
  if (!Number.isFinite(period) || period <= 1) return null;

  let count = 0;
  let last = notes[notes.length - 1];
  for (let octave = 1; octave < 20; octave++) {
    const divisor = Math.pow(period, octave);
    const extended = notes
      .map((hz) => hz / divisor)
      .filter((hz) => Number.isFinite(hz) && hz > 0 && hz < last * (1 - 1e-9))
      .sort((a, b) => b - a);
    for (const hz of extended) {
      if (hz >= last * (1 - 1e-9)) continue;
      if (count === needed) return hz;
      count++;
      last = hz;
    }
  }
  return null;
}

/** Legacy `cZ` */
export function clampKeyboardNoteIndex(
  baseFreq: number,
  tuningId: string,
  keyIndex: number,
  transposeSteps: number,
  mutedIndices: readonly number[] = [],
  centStepOffsets: readonly number[] = [],
  deps: ScaleGridResolverDeps,
  keyboardCache?: Map<string, number[]>
): number {
  const notes = computeDescendingKeyboardNotes(
    baseFreq,
    tuningId,
    mutedIndices,
    centStepOffsets,
    deps,
    keyboardCache
  );
  if (!notes.length) return 0;
  const baseIdx = Number.isFinite(keyIndex) ? Math.round(keyIndex) : 0;
  const offset = Number.isFinite(transposeSteps) ? transposeSteps : 0;
  return Math.max(0, Math.min(baseIdx + offset, notes.length - 1));
}

/** Legacy `uZ`: steps playfield Y coordinate by `stepDelta` scale degrees along `Fx` */
export function stepPlayfieldYByDegrees(
  y: number,
  stepDelta: number,
  baseFreq: number,
  tuningId: string,
  mutedIndices: readonly number[] = [],
  centStepOffsets: readonly number[] = [],
  deps: PlayfieldYMapperDeps,
  gridCache?: Map<string, number[]>
): number {
  const currentHz = deps.yToFreq(y);
  const grid = computeGridFrequencies(baseFreq, tuningId, mutedIndices, centStepOffsets, deps, gridCache);
  if (!grid.length) return y;
  let nearestIdx = 0;
  let nearestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < grid.length; i += 1) {
    const dist = Math.abs(grid[i] - currentHz);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestIdx = i;
    }
  }
  return deps.freqToY(grid[clampNum(nearestIdx + stepDelta, 0, grid.length - 1)]);
}

/* ============================================================================
 * 3. Waveshaper & Wavefolder Transfer Curves (legacy `RP`, `Tx`, `yZ`, `SZ`, `BZ`, `DZ`, `bZ`)
 * ========================================================================== */

/** Legacy `RP`: normalized soft-clipper `tanh(k * x) / tanh(k)` over 2048 samples */
export function makeSoftClipperCurve(drive = 1.6): Float32Array {
  const k = Math.max(1e-4, drive <= 1 ? 1 + drive * 12 : drive);
  const norm = Math.tanh(k);
  const curve = new Float32Array(2048);
  for (let i = 0; i < 2048; i += 1) {
    const x = (i / 2047) * 2 - 1;
    curve[i] = Math.tanh(k * x) / norm;
  }
  return curve;
}

/** Legacy `Tx`: harmonic sine wavefolder curve over 4096 samples */
export function makeHarmonicWavefolderCurve(amount = 0.35): Float32Array {
  const gain = 1.2 + amount * 18;
  const foldDepth = 0.08 + amount * 0.32;
  const foldFreq = 2.2 + amount * 3.8;
  const norm = Math.tanh(gain * (1 + foldDepth));
  const curve = new Float32Array(4096);
  for (let i = 0; i < 4096; i += 1) {
    const x = (i / 4095) * 2 - 1;
    const folded = x + Math.sin(x * Math.PI * foldFreq) * foldDepth;
    curve[i] = clampNum(Math.tanh(gain * folded) / norm, -1, 1);
  }
  return curve;
}

/** Legacy `yZ`: asymmetric cubic-tanh + sine wavefolder for PsychedelicSpiral (`vZ`) */
export function makePsychedelicSpiralCurve(
  drive: number,
  color: number,
  length = 4096
): Float32Array {
  const curve = new Float32Array(length);
  const gain = lerpNum(1.5, 10.5, drive);
  const asymBias = lerpNum(0.02, 0.22, drive);
  const foldMix = lerpNum(0, 0.12, color);
  for (let i = 0; i < length; i += 1) {
    const x = (i / (length - 1)) * 2 - 1;
    const biased = x + asymBias * (1 - x * x);
    const sat = Math.tanh(biased * gain + 0.45 * drive * Math.pow(biased, 3));
    const folded = sat + foldMix * Math.sin(sat * Math.PI * (1.4 + drive * 3.8));
    curve[i] = clampNum(folded / (1 + drive * 0.55), -1, 1);
  }
  return curve;
}

/** Legacy `SZ`: gentle `tanh(x * 1.35)` output clipper curve */
export function makeSpiralOutputClipperCurve(length = 2048): Float32Array {
  const curve = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 1.35);
  }
  return curve;
}

/** Legacy `BZ`: clamped cubic smoothstep on [0..1] */
export function smoothstepUnit(value: number): number {
  const t = clampUnit(value);
  return t * t * (3 - 2 * t);
}

/** Legacy `DZ`: `tanh(x * max(0.01, drive))` curve */
export function makeTanhDriveCurve(drive: number, length = 2048): Float32Array {
  const curve = new Float32Array(length);
  const k = Math.max(0.01, drive);
  for (let i = 0; i < length; i += 1) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * k);
  }
  return curve;
}

export interface PsychedelicSpiralParams {
  enabled: boolean;
  drive: number;
  color: number;
  motion: number;
  feedback: number;
  bloom: number;
  mix: number;
  stereoWidth: number;
  outputGain: number;
}

/** Legacy `bZ` */
export const DEFAULT_PSYCHEDELIC_SPIRAL_PARAMS: Readonly<PsychedelicSpiralParams> = {
  enabled: true,
  drive: 0.42,
  color: 0.55,
  motion: 0.58,
  feedback: 0.34,
  bloom: 0.48,
  mix: 0.42,
  stereoWidth: 0.78,
  outputGain: 0.92,
};

/* ============================================================================
 * 4. Audio Tap Peak/RMS Forensics (legacy `pZ`, `hZ`, `fZ`, `gZ`, `vj`)
 * ========================================================================== */

export type AudioTapPoint = 'pre_fx' | 'post_fx' | 'monitor';

export interface AudioTapSnapshot {
  tap: AudioTapPoint;
  activeVoices: number;
  timestampSec: number;
  rms: number;
  peak: number;
}

export interface AudioTapStateLike {
  latestTapSnapshots: readonly AudioTapSnapshot[];
  [key: string]: unknown;
}

export interface AudioTapMonitorSummary {
  taps: Record<AudioTapPoint, AudioTapSnapshot | null>;
  diagnosis: string;
  hottestTap: AudioTapPoint | null;
}

/** Legacy `pZ` */
export function analyseTapMeter(
  analyser: { getByteTimeDomainData: (buf: Uint8Array) => void },
  scratch: Uint8Array
): { rms: number; peak: number } {
  analyser.getByteTimeDomainData(scratch);
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < scratch.length; i += 1) {
    const sample = (scratch[i] - 128) / 128;
    sumSq += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  return { rms: Math.sqrt(sumSq / Math.max(1, scratch.length)), peak };
}

/** Legacy `hZ` */
export function createAudioTapSnapshot(
  tap: AudioTapPoint,
  analyser: { getByteTimeDomainData: (buf: Uint8Array) => void } | null | undefined,
  scratch: Uint8Array | null | undefined,
  timestampSec: number,
  activeVoices: number
): AudioTapSnapshot | null {
  if (!analyser || !scratch) return null;
  const { rms, peak } = analyseTapMeter(analyser, scratch);
  return { tap, activeVoices, timestampSec, rms, peak };
}

/** Legacy `fZ` */
export function pushAudioTapSnapshot<TState extends AudioTapStateLike>(
  state: TState,
  snapshot: AudioTapSnapshot,
  maxSnapshots = 24
): TState {
  return {
    ...state,
    latestTapSnapshots: [...state.latestTapSnapshots, snapshot].slice(-maxSnapshots),
  };
}

/** Legacy `gZ` */
export function latestTapSnapshotsByPoint(
  snapshots: readonly AudioTapSnapshot[]
): Record<AudioTapPoint, AudioTapSnapshot | null> {
  const reversed = [...snapshots].reverse();
  return {
    pre_fx: reversed.find((s) => s.tap === 'pre_fx') ?? null,
    post_fx: reversed.find((s) => s.tap === 'post_fx') ?? null,
    monitor: reversed.find((s) => s.tap === 'monitor') ?? null,
  };
}

/** Legacy `vj` */
export function diagnoseAudioTapBottleneck(state: AudioTapStateLike): AudioTapMonitorSummary {
  const taps = latestTapSnapshotsByPoint(state.latestTapSnapshots);
  const tapKeys: AudioTapPoint[] = ['pre_fx', 'post_fx', 'monitor'];
  const hottestTap =
    tapKeys
      .filter((key) => taps[key])
      .sort((a, b) => (taps[b]?.peak ?? 0) - (taps[a]?.peak ?? 0))[0] ?? null;

  const pre = taps.pre_fx;
  const post = taps.post_fx;
  const mon = taps.monitor;

  let diagnosis = 'No clear bottleneck visible.';
  if (pre && post && mon) {
    if (mon.peak > post.peak + 0.06 || mon.rms > post.rms + 0.04) {
      diagnosis = 'Monitor is less stable than Post-FX. This points to the output stage or monitoring.';
    } else if (post.peak > pre.peak + 0.06 || post.rms > pre.rms + 0.04) {
      diagnosis = 'Post-FX is less stable than Pre-FX. This points to the limiter, clipping, or master stage.';
    } else if (pre.peak > 0.92 || (pre.activeVoices >= 4 && pre.rms > 0.18)) {
      diagnosis =
        'Heavy load is already present before FX. Likely event bursts or voice churn rather than purely a final-stage problem.';
    }
  }
  return { taps, diagnosis, hottestTap };
}
