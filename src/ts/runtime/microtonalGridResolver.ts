/* TS-MOD-45: Microtonal scale grid & keyboard frequency resolution (EDO, JI, Bohlen-Pierce tritave).
     1. step       resolves a single scale degree to either an audible shifted Hz or explicit silence (`muted`)
     2. grid       builds sorted visible grid lines in `[min, max]` for JI ratios or cents + period ratios (`2` octave, `3` tritave, etc.)
     3. keyboard   GRID-SHIFT-KBD-01: anchors and ranges keys by UNSHIFTED step frequency so boundary shifts retune keys without collapsing the window
     4. navigation binary-search snap, scale-degree stepping, and downward period extension past the visible range

   Readability Pilot — "Which frequency would a muted or offset step produce?"
     - A muted degree produces explicit silence (`audible: false, reason: 'muted', hz: null`) and is omitted from
       visible grid lines and keyboard windows, while its underlying geometric `unshiftedHz` remains inspectable.
     - A per-degree offset `k` shifts the degree by `k * 10` cents (`2^((k * 10) / 1200)`).
       * In `buildVisibleGridFrequencies`, a shifted frequency that crosses `maxFreq` or `minFreq` leaves the visible band.
       * In `buildUnshiftedAnchorKeyPairs` (GRID-SHIFT-KBD-01), the key stays anchored to the unshifted step inside `[minFreq, maxFreq]`
         and plays the shifted pitch even when the shift crosses the upper or lower boundary.
     - Unknowns stay explicit: this module resolves frequencies ONLY from a supplied tuning specification (`baseFreq`, `spec`,
       `mutedSteps`, `stepOffsets`). A recording buffer alone does not establish a performance tuning or muted-step state.

   Production source: `sZ`, `y1`, `P5`, `I5`, `yj`, `Sj`, `RA`, `Fx`, `lZ`, `__xenKeyPairs`, `uw`, `wF`, `cZ`, `uZ`
     (`src/runtime/instrument/01_voice_gradients_and_effects.js`).
   Zone: HOT-safe (pure arithmetic + bounded 64-entry LRU cache; no DOM, no audio nodes). */

import { clampNum } from '../core/numeric';

export const GRID_CACHE_MAX_ENTRIES = 64;
export const GRID_OFFSET_UNIT_CENTS = 10;
export const GRID_RANGE_OCTAVES = 3;
export const KEYBOARD_ROOT_ANCHOR_TOLERANCE = 1.001;
export const MAX_KEYBOARD_EXTENSION_PERIODS = 20;
export const BOHLEN_PIERCE_TRITAVE_RATIO = 3;

/** Canonical 12-degree Just Intonation ratios (`fc` in `src/runtime/01_instrument_state.js`). */
export const CANONICAL_JI_RATIOS: readonly number[] = Object.freeze([
  1 / 1,
  9 / 8,
  6 / 5,
  5 / 4,
  4 / 3,
  11 / 8,
  3 / 2,
  8 / 5,
  13 / 8,
  5 / 3,
  7 / 4,
  15 / 8,
]);

export interface GridFrequencyRange {
  readonly min: number;
  readonly max: number;
}

export interface JiTuningSpec {
  readonly mode: 'ji';
  readonly ratios: readonly number[];
  readonly periodRatio?: number;
  readonly minPeriodIndex?: number;
  readonly maxPeriodIndex?: number;
}

export interface CentsTuningSpec {
  readonly mode: 'cents';
  readonly stepCents: readonly number[];
  readonly periodRatio: number;
}

export type GridTuningSpec = JiTuningSpec | CentsTuningSpec;

export type UnshiftedAnchorKeyPair = readonly [unshiftedHz: number, playedHz: number];

export interface ResolveGridStepInput {
  baseFreq: number;
  spec: GridTuningSpec;
  degreeIndex: number;
  periodIndex?: number;
  mutedSteps?: readonly number[];
  stepOffsets?: readonly number[];
  range?: GridFrequencyRange;
}

export interface AudibleGridStepResolution {
  readonly audible: true;
  readonly hz: number;
  readonly unshiftedHz: number;
  readonly degreeIndex: number;
  readonly periodIndex: number;
  readonly offsetSteps: number;
  readonly offsetCents: number;
  readonly inRangeByUnshifted: boolean;
  readonly inRangeByShifted: boolean;
}

export interface MutedGridStepResolution {
  readonly audible: false;
  readonly reason: 'muted';
  readonly hz: null;
  readonly unshiftedHz: number;
  readonly degreeIndex: number;
  readonly periodIndex: number;
  readonly offsetSteps: number;
  readonly offsetCents: number;
  readonly inRangeByUnshifted: boolean;
  readonly inRangeByShifted: boolean;
}

export type GridStepResolution = AudibleGridStepResolution | MutedGridStepResolution;

export interface BuildGridInput {
  baseFreq: number;
  spec: GridTuningSpec;
  range?: GridFrequencyRange;
  mutedSteps?: readonly number[];
  stepOffsets?: readonly number[];
}

export interface ResolveKeyboardNoteInput {
  notes: readonly number[];
  periodRatio: number;
  windowOffset: number;
  keyIndex: number;
}

/* ============================================================================
 * 1. Tuning Spec Helpers & Bounded LRU Cache
 * ========================================================================== */

/** Builds an equal-division tuning spec (e.g. `12` in `2` for 12-EDO, `13` in `3` for Bohlen-Pierce tritave). */
export function buildEqualDivisionTuningSpec(divisions: number, periodRatio = 2): CentsTuningSpec {
  const safeDivisions = Math.max(1, Math.round(divisions));
  const periodCents = 1200 * Math.log2(periodRatio);
  const stepCents: number[] = [];
  for (let i = 0; i < safeDivisions; i += 1) {
    stepCents.push((i / safeDivisions) * periodCents);
  }
  return { mode: 'cents', stepCents, periodRatio };
}

/** Computes the default 3-octave visible grid range `[baseFreq / 2^octaves, baseFreq]`. */
export function computeGridFrequencyRange(baseFreq: number, octaves = GRID_RANGE_OCTAVES): GridFrequencyRange {
  return { min: baseFreq / Math.pow(2, octaves), max: baseFreq };
}

/** Encodes a muted-step or offset array into a deterministic cache key segment (`I5`). */
export function formatGridCacheSegment(values: readonly number[], includeAll = true): string {
  if (!values.length) return '';
  if (includeAll) return values.join(',');
  return values
    .map((val, index) => (val ? `${index}:${val}` : ''))
    .filter(Boolean)
    .join(',');
}

/** Builds the canonical cache key for grid or keyboard frequency tables (`yj`). */
export function buildGridCacheKey(
  kind: string,
  tuningId: string,
  baseFreq: number,
  mutedSteps: readonly number[] = [],
  stepOffsets: readonly number[] = [],
): string {
  return `${kind}|${tuningId}|${baseFreq.toFixed(6)}|m:${formatGridCacheSegment(mutedSteps, true)}|o:${formatGridCacheSegment(stepOffsets, false)}`;
}

/** Reads and refreshes MRU position in a Map-backed LRU cache (`Sj`). */
export function lruGet<V>(cache: Map<string, V>, key: string): V | null {
  const hit = cache.get(key);
  if (hit === undefined) return null;
  cache.delete(key);
  cache.set(key, hit);
  return hit;
}

/** Writes `value` into a Map-backed LRU cache and evicts the oldest key beyond `maxEntries` (`RA`). */
export function lruSet<V>(cache: Map<string, V>, key: string, value: V, maxEntries = GRID_CACHE_MAX_ENTRIES): V {
  cache.set(key, value);
  if (cache.size <= maxEntries) return value;
  const oldest = cache.keys().next().value;
  if (oldest !== undefined) cache.delete(oldest);
  return value;
}

/* ============================================================================
 * 2. Single-Step Pitch & Silence Resolution (Readability Pilot Entry Point)
 * ========================================================================== */

/**
 * Resolves a single scale step `(degreeIndex, periodIndex)` to either an audible frequency (`hz`)
 * or explicit silence (`audible: false, reason: 'muted', hz: null`).
 *
 * Always reports both `inRangeByUnshifted` (used by keyboard key anchoring) and `inRangeByShifted`
 * (used by visible grid lines) so boundary shifts across `min` or `max` are transparent.
 */
export function resolveGridStep(input: ResolveGridStepInput): GridStepResolution {
  const { baseFreq, spec, degreeIndex, periodIndex = 0, mutedSteps = [], stepOffsets = [] } = input;
  const range = input.range ?? computeGridFrequencyRange(baseFreq);
  const offsetSteps = stepOffsets[degreeIndex] ?? 0;
  const offsetCents = offsetSteps * GRID_OFFSET_UNIT_CENTS;

  let unshiftedHz: number;
  let shiftedHz: number;

  if (spec.mode === 'ji') {
    const ratio = spec.ratios[degreeIndex];
    const period = spec.periodRatio ?? 2;
    if (!Number.isFinite(ratio) || ratio <= 0) {
      throw new RangeError(`Invalid JI degreeIndex ${degreeIndex} for ${spec.ratios.length}-ratio scale`);
    }
    const periodMul = Math.pow(period, periodIndex);
    unshiftedHz = baseFreq * ratio * periodMul;
    shiftedHz = unshiftedHz * Math.pow(2, offsetCents / 1200);
  } else {
    const cents = spec.stepCents[degreeIndex];
    if (!Number.isFinite(cents)) {
      throw new RangeError(`Invalid cents degreeIndex ${degreeIndex} for ${spec.stepCents.length}-step scale`);
    }
    const periodMul = Math.pow(spec.periodRatio, periodIndex);
    unshiftedHz = baseFreq * Math.pow(2, cents / 1200) * periodMul;
    shiftedHz = baseFreq * Math.pow(2, (cents + offsetCents) / 1200) * periodMul;
  }

  const inRangeByUnshifted = unshiftedHz >= range.min && unshiftedHz <= range.max;
  const inRangeByShifted = shiftedHz >= range.min && shiftedHz <= range.max;

  if (mutedSteps.includes(degreeIndex)) {
    return {
      audible: false,
      reason: 'muted',
      hz: null,
      unshiftedHz,
      degreeIndex,
      periodIndex,
      offsetSteps,
      offsetCents,
      inRangeByUnshifted,
      inRangeByShifted,
    };
  }

  return {
    audible: true,
    hz: shiftedHz,
    unshiftedHz,
    degreeIndex,
    periodIndex,
    offsetSteps,
    offsetCents,
    inRangeByUnshifted,
    inRangeByShifted,
  };
}

/* ============================================================================
 * 3. Visible Grid & Keyboard Window Builders
 * ========================================================================== */

function computeCentsPeriodBounds(baseFreq: number, range: GridFrequencyRange, periodRatio: number): {
  minPeriod: number;
  maxPeriod: number;
} {
  const logPeriod = Math.log(periodRatio);
  const safeBase = Math.max(baseFreq, 1e-4);
  const minPeriod = Math.floor(Math.log(Math.max(range.min, 1e-4) / safeBase) / logPeriod) - 2;
  const maxPeriod = Math.ceil(Math.log(Math.max(range.max, 1e-4) / safeBase) / logPeriod) + 2;
  return { minPeriod, maxPeriod };
}

/**
 * Generates sorted unique visible grid frequencies (rounded to 4 decimals) within `range` (`Fx`).
 * Muted degrees are excluded; active degrees are included when their shifted frequency lies in `[min, max]`.
 */
export function buildVisibleGridFrequencies(input: BuildGridInput): number[] {
  const { baseFreq, spec, mutedSteps = [], stepOffsets = [] } = input;
  const range = input.range ?? computeGridFrequencyRange(baseFreq);
  const mutedSet = new Set(mutedSteps);
  const freqs: number[] = [];

  if (spec.mode === 'ji') {
    const periodRatio = spec.periodRatio ?? 2;
    const minP = spec.minPeriodIndex ?? -4;
    const maxP = spec.maxPeriodIndex ?? 4;
    for (let p = minP; p <= maxP; p += 1) {
      const periodMul = Math.pow(periodRatio, p);
      for (let deg = 0; deg < spec.ratios.length; deg += 1) {
        if (mutedSet.has(deg)) continue;
        const offsetCents = (stepOffsets[deg] ?? 0) * GRID_OFFSET_UNIT_CENTS;
        const hz = baseFreq * spec.ratios[deg] * periodMul * Math.pow(2, offsetCents / 1200);
        if (hz >= range.min && hz <= range.max) freqs.push(hz);
      }
    }
    return [...new Set(freqs.map((hz) => Number(hz.toFixed(4))))].sort((a, b) => a - b);
  }

  if (!spec.stepCents.length || !Number.isFinite(spec.periodRatio) || spec.periodRatio <= 1) return [];
  const { minPeriod, maxPeriod } = computeCentsPeriodBounds(baseFreq, range, spec.periodRatio);
  for (let p = minPeriod; p <= maxPeriod; p += 1) {
    const periodMul = Math.pow(spec.periodRatio, p);
    for (let deg = 0; deg < spec.stepCents.length; deg += 1) {
      if (mutedSet.has(deg)) continue;
      const offsetCents = (stepOffsets[deg] ?? 0) * GRID_OFFSET_UNIT_CENTS;
      const hz = baseFreq * Math.pow(2, (spec.stepCents[deg] + offsetCents) / 1200) * periodMul;
      if (hz >= range.min && hz <= range.max) freqs.push(hz);
    }
  }
  return [...new Set(freqs.map((hz) => Number(hz.toFixed(4))))].sort((a, b) => a - b);
}

/**
 * GRID-SHIFT-KBD-01 (`__xenKeyPairs`): builds sorted `[unshiftedHz, playedHz]` pairs.
 * Range membership and anchor deduplication use the UNSHIFTED step frequency `v0`,
 * while the played pitch applies the degree's 10-cent offset so boundary shifts never
 * shorten or collapse the keyboard window.
 */
export function buildUnshiftedAnchorKeyPairs(input: BuildGridInput): UnshiftedAnchorKeyPair[] {
  const { baseFreq, spec, mutedSteps = [], stepOffsets = [] } = input;
  const range = input.range ?? computeGridFrequencyRange(baseFreq);
  const mutedSet = new Set(mutedSteps);
  const out = new Map<number, number>();

  const put = (unshiftedHz: number, degreeIndex: number): void => {
    if (unshiftedHz < range.min || unshiftedHz > range.max) return;
    const key = Number(unshiftedHz.toFixed(4));
    if (!out.has(key)) {
      const offsetCents = (stepOffsets[degreeIndex] ?? 0) * GRID_OFFSET_UNIT_CENTS;
      out.set(key, Number((unshiftedHz * Math.pow(2, offsetCents / 1200)).toFixed(4)));
    }
  };

  if (spec.mode === 'ji') {
    const periodRatio = spec.periodRatio ?? 2;
    const minP = spec.minPeriodIndex ?? -4;
    const maxP = spec.maxPeriodIndex ?? 4;
    for (let p = minP; p <= maxP; p += 1) {
      const periodMul = Math.pow(periodRatio, p);
      for (let deg = 0; deg < spec.ratios.length; deg += 1) {
        if (!mutedSet.has(deg)) put(baseFreq * spec.ratios[deg] * periodMul, deg);
      }
    }
  } else {
    if (!spec.stepCents.length || !Number.isFinite(spec.periodRatio) || spec.periodRatio <= 1) return [];
    const { minPeriod, maxPeriod } = computeCentsPeriodBounds(baseFreq, range, spec.periodRatio);
    for (let p = minPeriod; p <= maxPeriod; p += 1) {
      const periodMul = Math.pow(spec.periodRatio, p);
      for (let deg = 0; deg < spec.stepCents.length; deg += 1) {
        if (!mutedSet.has(deg)) put(baseFreq * Math.pow(2, spec.stepCents[deg] / 1200) * periodMul, deg);
      }
    }
  }

  return [...out].sort((a, b) => a[0] - b[0]);
}

/**
 * Selects the descending keyboard pitch sequence starting at the highest unshifted anchor
 * `<= baseFreq * 1.001` downward (`uw`).
 */
export function buildKeyboardFrequenciesFromPairs(
  baseFreq: number,
  keyPairs: readonly UnshiftedAnchorKeyPair[],
): number[] {
  if (!keyPairs.length) return [];
  let anchorIndex = -1;
  for (let i = keyPairs.length - 1; i >= 0; i -= 1) {
    if (keyPairs[i][0] <= baseFreq * KEYBOARD_ROOT_ANCHOR_TOLERANCE) {
      anchorIndex = i;
      break;
    }
  }
  if (anchorIndex === -1) anchorIndex = keyPairs.length - 1;
  return keyPairs
    .slice(0, anchorIndex + 1)
    .reverse()
    .map((pair) => pair[1]);
}

/**
 * Resolves the frequency for keyboard position `windowOffset + keyIndex` (`wF`).
 * When `index >= notes.length`, continues downward through successive period divisions
 * (`periodRatio^k`, e.g. octaves `2^k` or Bohlen-Pierce tritaves `3^k`) instead of clamping
 * to the lowest visible note.
 */
export function resolveKeyboardNoteFrequency(input: ResolveKeyboardNoteInput): number | null {
  const { notes, periodRatio, windowOffset, keyIndex } = input;
  if (!notes.length) return null;
  const index = Math.max(0, Math.round(windowOffset) + keyIndex);
  if (index < notes.length) return notes[index];
  if (!Number.isFinite(periodRatio) || periodRatio <= 1) return null;

  const needed = index - notes.length;
  let count = 0;
  let last = notes[notes.length - 1];

  for (let period = 1; period < MAX_KEYBOARD_EXTENSION_PERIODS; period += 1) {
    const divisor = Math.pow(periodRatio, period);
    const extended = notes
      .map((hz) => hz / divisor)
      .filter((hz) => Number.isFinite(hz) && hz > 0 && hz < last * (1 - 1e-9))
      .sort((a, b) => b - a);
    for (const hz of extended) {
      if (hz >= last * (1 - 1e-9)) continue;
      if (count === needed) return hz;
      count += 1;
      last = hz;
    }
  }
  return null;
}

/** Clamps keyboard index `round(windowOffset) + keyIndex` into `[0..noteCount - 1]` (`cZ`). */
export function resolveKeyboardIndex(noteCount: number, windowOffset: number, keyIndex: number): number {
  if (noteCount <= 0) return 0;
  const safeOffset = Number.isFinite(windowOffset) ? Math.round(windowOffset) : 0;
  const safeKey = Number.isFinite(keyIndex) ? keyIndex : 0;
  return Math.max(0, Math.min(safeOffset + safeKey, noteCount - 1));
}

/* ============================================================================
 * 4. Snap & Scale-Degree Stepping
 * ========================================================================== */

/** Finds the nearest frequency in an ascending grid via binary search (`lZ` core). */
export function findNearestGridFrequency(targetHz: number, sortedFrequencies: readonly number[]): number | null {
  if (!sortedFrequencies.length) return null;
  if (!Number.isFinite(targetHz)) return sortedFrequencies[0];

  let lo = 0;
  let hi = sortedFrequencies.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedFrequencies[mid] < targetHz) lo = mid + 1;
    else hi = mid;
  }
  const below = sortedFrequencies[Math.max(0, lo - 1)];
  const above = sortedFrequencies[Math.min(lo, sortedFrequencies.length - 1)];
  return targetHz - below <= above - targetHz ? below : above;
}

/** Steps `deltaSteps` degrees from the grid line nearest `targetHz` (`uZ` core). */
export function stepGridFrequency(
  targetHz: number,
  deltaSteps: number,
  sortedFrequencies: readonly number[],
): number | null {
  if (!sortedFrequencies.length) return null;
  let nearestIndex = 0;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (let i = 0; i < sortedFrequencies.length; i += 1) {
    const diff = Math.abs(sortedFrequencies[i] - targetHz);
    if (diff < bestDiff) {
      bestDiff = diff;
      nearestIndex = i;
    }
  }
  return sortedFrequencies[clampNum(nearestIndex + deltaSteps, 0, sortedFrequencies.length - 1)];
}
