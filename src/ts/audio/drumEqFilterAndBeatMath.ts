/**
 * Drum EQ Filter Curve, Beat Library Import & Material Loop Playback Plan Math
 *
 * Pure, zero-DOM, zero-WebAudio logic extracted from:
 *   - src/audio/01a_drum_eq_and_beat_library.js
 *       (static EQ cleaner config, Drum EQ biquad bus filter-chain & topology builder,
 *        biquad magnitude response curve math, atomic Drum Config import batch planner,
 *        Material Loop playback plan `zfe`, C1 smoothstep crossfade curves `LRF53`,
 *        next-room-bar alignment `LRF55`, preflight loop offset math, and live phase observers)
 *
 * Complements `src/ts/runtime/drumEqAndBeatLibrary.ts` (TS-MOD-40).
 * Keeps `__f52DrumBiquadKernel` standalone in 01a for Blob Worker `.toString()` serialization
 * and `__xenMaterialLoopPhaseSec` standalone in 01a for `tests/hard_vinyl_settlement.test.cjs`.
 *
 * Compiled into the unified `__XenCore` bundle as `__XenTs_drumEqFilterAndBeatMath`.
 */

import { clampFinite } from '../core/numeric';
import type {
  BiquadCoefficients,
  DrumLaneEqConfig,
  DrumLaneEqV2,
  StaticEqFilterSpec,
} from '../runtime/drumEqAndBeatLibrary';
import {
  computeInterpretedMaterialBars,
  resolveTimeModeMultiplier,
} from '../runtime/drumEqAndBeatLibrary';

/* ============================================================================
 * 1. Drum EQ Static Cleaner, Biquad Bus Chain & Filter-Curve Mathematics
 * ========================================================================== */

export const MIN_DRUM_EQ_SAMPLE_RATE = 8000;
export const MAX_DRUM_EQ_SAMPLE_RATE = 192000;
export const DEFAULT_DRUM_EQ_SAMPLE_RATE = 48000;

export interface StaticDrumEqCleanerConfig {
  a: number[];
  b: number[];
  morph: 0;
  enabled: boolean;
  bands: number;
  mode: 'raster';
  low: -36;
  high: 12;
  manualCenters: never[];
}

export interface DrumEqBusFilterNodeSpec {
  type: 'lowshelf' | 'peaking' | 'highshelf';
  hz: number;
  gain: number;
  q: number | null;
}

export interface DrumEqBusFilterChain {
  topology: string;
  filters: DrumEqBusFilterNodeSpec[];
}

/** Clamps a sample rate into `[8000, 192000]` Hz (default `48000`). */
export function clampDrumEqSampleRate(rate: unknown): number {
  return Math.max(
    MIN_DRUM_EQ_SAMPLE_RATE,
    Math.min(MAX_DRUM_EQ_SAMPLE_RATE, Number(rate) || DEFAULT_DRUM_EQ_SAMPLE_RATE)
  );
}

/** Builds the canonical static raster EQ cleaner config for a normalized v2 Drum Lane EQ. */
export function buildStaticDrumEqCleanerConfig(eq: DrumLaneEqV2): StaticDrumEqCleanerConfig {
  return {
    a: eq.curve,
    b: eq.curve,
    morph: 0,
    enabled: eq.enabled,
    bands: eq.bands,
    mode: 'raster',
    low: -36,
    high: 12,
    manualCenters: [],
  };
}

/**
 * Resolves the live/offline WebAudio BiquadFilter chain & topology key for a normalized Drum Lane EQ.
 * - `drum-lane-eq-v2`: keeps active peaking bands (`|gain| > 1e-6`).
 * - `drum-lane-eq-v1`: canonical 3-band shelf/peak stack (160 Hz, 1000 Hz Q=1, 5000 Hz).
 */
export function buildDrumEqBusFilterChain(
  eq: DrumLaneEqConfig,
  staticFilters: readonly StaticEqFilterSpec[] = []
): DrumEqBusFilterChain {
  const filters: DrumEqBusFilterNodeSpec[] =
    eq.schema === 'drum-lane-eq-v2'
      ? staticFilters
          .filter((f) => Math.abs(f.gain) > 1e-6)
          .map((f) => ({ type: 'peaking' as const, hz: f.frequency, gain: f.gain, q: f.q }))
      : [
          { type: 'lowshelf', hz: 160, gain: eq.lowDb, q: null },
          { type: 'peaking', hz: 1000, gain: eq.midDb, q: 1 },
          { type: 'highshelf', hz: 5000, gain: eq.highDb, q: null },
        ];
  return {
    topology: `${eq.schema}:${filters.length}`,
    filters,
  };
}

/** Clamps a BiquadFilter node's frequency and Q targets safely below Nyquist (`0.47 * sampleRate`). */
export function clampDrumEqFilterTarget(
  spec: DrumEqBusFilterNodeSpec,
  sampleRate: number
): { hz: number; q: number | null; gain: number } {
  const safeRate = clampDrumEqSampleRate(sampleRate);
  const maxHz = safeRate * 0.47;
  return {
    hz: Math.min(maxHz, spec.hz),
    q: spec.q !== null && spec.q !== undefined ? Math.max(0.1, Math.min(40, spec.q || 1)) : null,
    gain: spec.gain,
  };
}

/**
 * Evaluates the exact magnitude response (in dB) of a single normalized RBJ biquad
 * `[b0, b1, b2, a1, a2]` at frequency `freqHz` for `sampleRate`.
 */
export function evaluateBiquadMagnitudeDb(
  coeffs: BiquadCoefficients,
  freqHz: number,
  sampleRate: number
): number {
  const [b0, b1, b2, a1, a2] = coeffs;
  const safeRate = clampDrumEqSampleRate(sampleRate);
  const clampedFreq = Math.max(1, Math.min(safeRate * 0.499, Number.isFinite(freqHz) ? freqHz : 1));
  const w = (2 * Math.PI * clampedFreq) / safeRate;
  const cos1 = Math.cos(w);
  const sin1 = Math.sin(w);
  const cos2 = 2 * cos1 * cos1 - 1;
  const sin2 = 2 * sin1 * cos1;

  const numRe = b0 + b1 * cos1 + b2 * cos2;
  const numIm = -(b1 * sin1 + b2 * sin2);
  const denRe = 1 + a1 * cos1 + a2 * cos2;
  const denIm = -(a1 * sin1 + a2 * sin2);

  const numMagSq = numRe * numRe + numIm * numIm;
  const denMagSq = Math.max(1e-24, denRe * denRe + denIm * denIm);
  const magSq = Math.max(1e-24, numMagSq / denMagSq);
  return 10 * Math.log10(magSq);
}

/**
 * Evaluates the cascaded magnitude response (in dB) of a bank of biquad sections
 * across a frequency grid.
 */
export function evaluateDrumEqResponseCurveDb(
  banks: readonly BiquadCoefficients[],
  frequenciesHz: readonly number[],
  sampleRate: number
): Float32Array {
  const out = new Float32Array(frequenciesHz.length);
  for (let i = 0; i < frequenciesHz.length; i += 1) {
    let totalDb = 0;
    const freq = frequenciesHz[i] ?? 20;
    for (let b = 0; b < banks.length; b += 1) {
      totalDb += evaluateBiquadMagnitudeDb(banks[b], freq, sampleRate);
    }
    out[i] = totalDb;
  }
  return out;
}

/* ============================================================================
 * 2. Beat / Drum Config Library Import Reconciliation (`Sfe`)
 * ========================================================================== */

export type DrumConfigImportMode = 'merge' | 'differential' | 'replace';

export interface DrumConfigImportRowLike {
  id: string;
  name?: string;
  presetSource?: string;
  sourceWorkspace?: string;
  [key: string]: unknown;
}

export interface DrumConfigImportPlan<T extends DrumConfigImportRowLike> {
  deletes: string[];
  puts: T[];
  nextEntries: T[];
  importedCount: number;
  skippedCount: number;
  replacedCount: number;
  dedupedCount: number;
}

/**
 * Computes the complete atomic IDB mutation plan (`deletes`, `puts`, `nextEntries`, counts)
 * for importing a Drum Configuration package in `merge`, `differential`, or `replace` mode.
 */
export function planDrumConfigImportBatch<T extends DrumConfigImportRowLike>(args: {
  mode: DrumConfigImportMode;
  payloadEntries: readonly T[];
  existingEntries: readonly T[];
  normalizeMatchName: (row: T) => string;
  cloneEntry: (row: T) => T;
}): DrumConfigImportPlan<T> {
  const { mode, payloadEntries, existingEntries, normalizeMatchName, cloneEntry } = args;
  const records = mode === 'replace' ? [] : existingEntries;
  const byId = new Map<string, T>(records.map((row) => [row.id, row]));
  const byName = new Map<string, T>(records.map((row) => [normalizeMatchName(row), row]));
  const deletes = mode === 'replace' ? existingEntries.map((row) => row.id) : [];
  const puts: T[] = [];
  let importedCount = 0;
  let skippedCount = 0;
  let replacedCount = 0;

  for (const item of payloadEntries) {
    const byIdentity = byId.get(item.id) ?? null;
    if (mode === 'merge' && byIdentity) {
      skippedCount += 1;
      continue;
    }
    const matched =
      mode === 'differential' ? (byIdentity ?? byName.get(normalizeMatchName(item)) ?? null) : null;
    const row = cloneEntry({
      ...item,
      id: matched?.id ?? item.id,
      sourceWorkspace: item.sourceWorkspace ?? 'workspace-package',
    });
    if (matched) replacedCount += 1;
    puts.push(row);
    byId.set(row.id, row);
    byName.set(normalizeMatchName(row), row);
    importedCount += 1;
  }

  return {
    deletes,
    puts,
    nextEntries: [...byId.values()],
    importedCount,
    skippedCount,
    replacedCount,
    dedupedCount: 0,
  };
}

/* ============================================================================
 * 3. LRF5.3 Smoothstep Curves, LRF5.5 Next Room Bar & Loop Playback Plan (`zfe`)
 * ========================================================================== */

/** 33-point C1 smoothstep fade-in curve (`u^2 * (3 - 2u)`). */
export const LRF53_CURVE_UP: Float32Array = Float32Array.from({ length: 33 }, (_, i) => {
  const u = i / 32;
  return u * u * (3 - 2 * u);
});

/** Exact complementary 33-point C1 smoothstep fade-out curve (`1 - LRF53_CURVE_UP`). */
export const LRF53_CURVE_DOWN: Float32Array = Float32Array.from(LRF53_CURVE_UP, (x) => 1 - x);

export interface SharedGridClockSnapshot {
  audioNowSec: number;
  quantizeStepSec: number;
  anchorSec: number;
  bpm?: number;
  [key: string]: unknown;
}

export interface MaterialLoopPlanEntryLike {
  bars?: number;
  loopStartSec?: number | null;
  loopEndSec?: number | null;
}

export interface MaterialLoopPlanInput {
  sharedTime: SharedGridClockSnapshot;
  entry: MaterialLoopPlanEntryLike | null | undefined;
  bufferDurationSec: number;
  bpm: number;
  timeMode: string;
  volume: number;
  syncToBeat: boolean;
  stepsPerBar?: number;
  alignBar?: (atSec: number, barDurationSec: number, bpm: number) => number;
  formatBars?: (raw: unknown) => string;
}

export interface MaterialLoopPlanResult {
  sharedTime: SharedGridClockSnapshot;
  barDurationSec: number;
  interpretedBars: number;
  desiredLoopDurationSec: number;
  loopStartSec: number;
  loopEndSec: number;
  sourceDurationSec: number;
  playbackRate: number;
  supported: boolean;
  unsupportedReason: string | null;
  requiredRate: number;
  gainValue: number;
  startAtSec: number;
  syncToBeat: boolean;
}

/**
 * Computes the complete musical & AudioContext scheduling plan for a Material Track loop (`zfe`).
 * Preserves whole-bar vs fractional-bar semantics byte-for-byte.
 */
export function computeMaterialLoopPlaybackPlan(
  input: MaterialLoopPlanInput
): MaterialLoopPlanResult {
  const stepsPerBar = input.stepsPerBar ?? 16;
  const { sharedTime, entry, bpm, timeMode, syncToBeat } = input;
  const barDurationSec = sharedTime.quantizeStepSec * stepsPerBar;
  const rawBars = entry?.bars;
  const fractional = typeof rawBars === 'number' && Number.isFinite(rawBars) && rawBars > 0 && rawBars < 1;

  const interpretedBars = fractional
    ? rawBars * resolveTimeModeMultiplier(timeMode)
    : computeInterpretedMaterialBars(entry ?? undefined, timeMode);
  const desiredLoopDurationSec = fractional
    ? barDurationSec * interpretedBars
    : Math.max(0.25, barDurationSec * interpretedBars);
  const safeBufferDuration = Math.max(
    0.01,
    Number.isFinite(input.bufferDurationSec) ? input.bufferDurationSec : 0.01
  );
  const loopStartSec = Math.max(0, Math.min(safeBufferDuration - 0.01, entry?.loopStartSec ?? 0));
  const loopEndSec = Math.max(
    loopStartSec + 0.01,
    Math.min(safeBufferDuration, entry?.loopEndSec ?? safeBufferDuration)
  );
  const sourceDurationSec = Math.max(0.01, loopEndSec - loopStartSec);
  const requiredRate = sourceDurationSec / desiredLoopDurationSec;
  const supported =
    !fractional ||
    (Number.isFinite(requiredRate) &&
      requiredRate >= 0.125 &&
      requiredRate <= 8 &&
      desiredLoopDurationSec >= 0.01);
  const formattedBars = input.formatBars ? input.formatBars(rawBars) : String(rawBars ?? 1);
  const unsupportedReason = supported
    ? null
    : `Material Track: ${formattedBars} bars needs ${Number.isFinite(requiredRate) ? requiredRate.toFixed(3) : 'invalid'}× playback at ${(desiredLoopDurationSec * 1e3).toFixed(2)} ms; safe native range is 0.125–8× and >=10 ms`;
  const playbackRate = clampFinite(requiredRate, 0.125, 8);
  const gainValue = Math.max(1e-4, input.volume);
  const startAtSec = syncToBeat
    ? input.alignBar
      ? input.alignBar(sharedTime.audioNowSec + 1e-6, barDurationSec, bpm)
      : sharedTime.anchorSec +
        Math.max(1, Math.ceil((sharedTime.audioNowSec + 1e-6 - sharedTime.anchorSec) / barDurationSec - 1e-10)) *
          barDurationSec
    : sharedTime.audioNowSec + 0.01;

  return {
    sharedTime,
    barDurationSec,
    interpretedBars,
    desiredLoopDurationSec,
    loopStartSec,
    loopEndSec,
    sourceDurationSec,
    playbackRate,
    supported,
    unsupportedReason,
    requiredRate,
    gainValue,
    startAtSec,
    syncToBeat,
  };
}

/**
 * Computes the next schedulable live-room bar boundary (`LRF5.5`) respecting the preparation lead window.
 */
export function computeNextRoomBarBoundary(args: {
  barDurationSec?: number;
  anchorSec?: number;
  nowSec: number;
  minLeadSec?: number;
  mappedAlignBar?: ((earliestSec: number, barDurationSec: number) => number) | null;
}): number | null {
  const step = args.barDurationSec;
  const anchor = args.anchorSec ?? 0;
  const now = args.nowSec;
  if (
    step === undefined ||
    !Number.isFinite(step) ||
    !(step > 0) ||
    !Number.isFinite(anchor) ||
    !Number.isFinite(now)
  ) {
    return null;
  }
  const earliest = now + Math.max(0.035, args.minLeadSec ?? 0.08);
  if (args.mappedAlignBar) {
    return args.mappedAlignBar(earliest, step);
  }
  const barIndex = Math.max(1, Math.ceil((earliest - anchor) / step - 1e-10));
  return anchor + barIndex * step;
}

/**
 * Computes the preflight start time and wrapped loop offset so an incoming candidate
 * pre-rolls cleanly up to `startAtSec` without audible clicks.
 */
export function computePreflightLoopOffset(args: {
  hasOld: boolean;
  nowSec: number;
  startAtSec: number;
  offsetSec: number;
  loopStartSec: number;
  sourceDurationSec: number;
  playbackRate: number;
}): { preflightAt: number; preflightOffset: number } {
  const { hasOld, nowSec, startAtSec, offsetSec, loopStartSec, sourceDurationSec, playbackRate } =
    args;
  const preflightAt = hasOld ? Math.max(nowSec + 0.012, startAtSec - 0.25) : startAtSec;
  const preflightOffset =
    preflightAt < startAtSec
      ? loopStartSec +
        ((((offsetSec - loopStartSec - (startAtSec - preflightAt) * playbackRate) %
          sourceDurationSec) +
          sourceDurationSec) %
          sourceDurationSec)
      : offsetSec;
  return { preflightAt, preflightOffset };
}

export interface MaterialTimelineLike {
  entryId: string;
  playbackRate: number;
  duration: number;
  bpm: number;
}

/** Determines whether an ATT/rephase restart can reuse the previous musical origin without waiting for a bar. */
export function shouldPreserveMaterialPhase(
  previousTimeline: MaterialTimelineLike | null | undefined,
  next: {
    entryId: string;
    sameContext: boolean;
    playbackRate: number;
    duration: number;
    bpm: number;
  }
): boolean {
  if (!previousTimeline || !next.sameContext) return false;
  return (
    previousTimeline.entryId === next.entryId &&
    Math.abs(previousTimeline.playbackRate - next.playbackRate) < 1e-6 &&
    Math.abs(previousTimeline.duration - next.duration) < 1e-6 &&
    previousTimeline.bpm === next.bpm
  );
}

/* ============================================================================
 * 4. Passive Live WebAudio Phase Observers (`MIX-PHASE-01` & `MIX-PHASE-02`)
 * ========================================================================== */

export type MaterialLivePhaseSnapshot =
  | { state: 'idle'; progress01: 0; bars: number }
  | { state: 'armed'; progress01: 0; bars: number; waitSec: number }
  | { state: 'playing'; progress01: number; bars: number; loopBeats: number };

/** Pure phase progress calculation for Material Track live voices (`__XenMaterialLivePhase.read`). */
export function computeMaterialLivePhaseSnapshot(args: {
  running: boolean;
  muted: boolean;
  nowSec: number;
  startAtSec: number;
  originSec: number;
  durationSec: number;
  bars: number;
  bpm: number;
  attBeats?: number;
  warpedElapsedSec?: number | null;
}): MaterialLivePhaseSnapshot {
  const bars = args.bars || 1;
  if (!args.running || args.muted) {
    return { state: 'idle', progress01: 0, bars };
  }
  if (args.nowSec < args.startAtSec) {
    return { state: 'armed', progress01: 0, bars, waitSec: args.startAtSec - args.nowSec };
  }
  const dur = Math.max(1e-4, args.durationSec || 1);
  const bpm = Math.max(40, args.bpm || 120);
  const elapsed =
    args.warpedElapsedSec !== null && args.warpedElapsedSec !== undefined
      ? args.warpedElapsedSec
      : args.nowSec - args.originSec;
  const shift = -(Number.isFinite(args.attBeats ?? NaN) ? (args.attBeats ?? 0) : 0) * (60 / bpm);
  const raw = elapsed + shift;
  const pos = ((raw % dur) + dur) % dur;
  return {
    state: 'playing',
    progress01: Math.max(0, Math.min(1, pos / dur)),
    bars,
    loopBeats: (dur * bpm) / 60,
  };
}

export type RflLivePhaseSnapshot =
  | { state: 'idle'; progress01: 0; bars: number; rawBars: number | null }
  | { state: 'armed'; progress01: 0; bars: number; rawBars: number | null; waitSec: number }
  | {
      state: 'playing';
      progress01: number;
      bars: number;
      rawBars: number | null;
      durationSec: number;
      entryId: string | null;
    };

/** Pure phase progress calculation for Root Follow Loop live transport (`__XenRflLivePhase.read`). */
export function computeRflLivePhaseSnapshot(args: {
  running: boolean;
  nowSec: number;
  anchorSec: number;
  durationSec: number;
  bars?: number;
  rawBars?: number | null;
  bpm?: number;
  entryId?: string | null;
  warpedElapsedSec?: number | null;
}): RflLivePhaseSnapshot {
  const bars = args.bars || 1;
  const rawBars = args.rawBars || null;
  if (!args.running || !Number.isFinite(args.anchorSec) || !(args.durationSec > 0)) {
    return { state: 'idle', progress01: 0, bars, rawBars };
  }
  if (args.nowSec < args.anchorSec) {
    return {
      state: 'armed',
      progress01: 0,
      bars,
      rawBars,
      waitSec: args.anchorSec - args.nowSec,
    };
  }
  const dur = Math.max(1e-4, args.durationSec);
  const elapsed =
    args.warpedElapsedSec !== null && args.warpedElapsedSec !== undefined
      ? args.warpedElapsedSec
      : args.nowSec - args.anchorSec;
  const pos = ((elapsed % dur) + dur) % dur;
  return {
    state: 'playing',
    progress01: Math.max(0, Math.min(1, pos / dur)),
    bars,
    rawBars,
    durationSec: dur,
    entryId: args.entryId || null,
  };
}
