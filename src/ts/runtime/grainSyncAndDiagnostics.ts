/**
 * TS-MOD-39: Grain Sync, Granular Planner, Micro-Cut Safety, Local-Field Sampling & Diagnostics ZIP
 *
 * Recombines the pure DSP/scheduling/diagnostic kernel from:
 *   - src/runtime/instrument/05_timing_and_admission.js
 *       (`zx`, `gne`, `bne`, `yne`, `Sne`, `vne`)
 *   - src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js
 *       (`__xenLiveTempoWarpSame`, `__xenAlignGrainSource`, `$P`, `One`, `i6`, `_ne`, `zne`,
 *        `s6`, `qF`, `QF`, `jne`, `Gne`, `jx`, `UF`, `i4`, `M1`, `Hne`, `zd`, `Vne`, `Wne`,
 *        `KF`, `qne`, `l6`, `XP`, `Une`, `u6`, `d6`, `m6`, `nc`, `Pre`, `_r`, `Si`, `u4`,
 *        `Ire`, `Ere`, `Fre`)
 *
 * Also deduplicates the three identical 160-sample Hann windows (`$P`, `s6`, `vne`) into a single
 * shared `GRAIN_HANN_WINDOW_160` Float32Array.
 *
 * Zero DOM/window mutations; compiled into the unified `__XenCore` bundle as
 * `__XenTs_grainSyncAndDiagnostics`.
 */

import { clampNum, clampNumLo } from '../core/numeric';

/* ============================================================================
 * Live Tempo-Map Warp Equality (`__xenLiveTempoWarpSame`)
 * ========================================================================== */

export interface LiveTempoWarpLike {
  key?: unknown;
  anchorBeat?: unknown;
  t0?: unknown;
  k?: unknown;
  f?: unknown;
  to?: unknown;
  b0?: unknown;
}

/** Legacy `__xenLiveTempoWarpSame` */
export function isLiveTempoWarpSame(
  a: LiveTempoWarpLike | null | undefined,
  b: LiveTempoWarpLike | null | undefined
): boolean {
  return (
    a === b ||
    (!!a &&
      !!b &&
      a.key === b.key &&
      a.anchorBeat === b.anchorBeat &&
      a.t0 === b.t0 &&
      a.k === b.k &&
      a.f === b.f &&
      a.to === b.to &&
      a.b0 === b.b0)
  );
}

/* ============================================================================
 * Shared 160-Sample Grain Hann Window (`$P`, `s6`, `vne`)
 * ========================================================================== */

export const GRAIN_HANN_WINDOW_160: Float32Array = (() => {
  const win = new Float32Array(160);
  for (let i = 1; i < 159; i++) {
    win[i] = Math.max(0, 0.5 - 0.5 * Math.cos(Math.PI * 2 * (i / 159)));
  }
  return win;
})();

/* ============================================================================
 * Deterministic Grain Dither (`zx`, `gne`, `bne`, `yne`, `Sne`)
 * ========================================================================== */

export type GrainQualityMode = 'fragment' | 'base' | string;
export type GrainPlaybackMode = 'grainy' | 'elastic' | string;
export type PlaybackRatePolicy = 'bounded' | 'open-musical';

export interface GrainTuningOptions {
  grainTimeDitherMs?: number;
  grainSourceDitherMs?: number;
  grainWindowScale?: number;
  grainSpacingScale?: number;
  jitterScale?: number;
  maxGrains?: number;
  microCutSafety?: boolean;
  microCutSearchRadiusMs?: number;
  sourceStartGuardMs?: number;
  sourceDurationScale?: number;
}

/** Legacy `zx` */
export function pseudoRandomSigned(seed: number): number {
  if (!Number.isFinite(seed)) return 0;
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return (x - Math.floor(x)) * 2 - 1;
}

/** Legacy `gne` */
export function computeGrainJitterSeed(args: {
  eventStartSec: number;
  sourceStartSec: number;
  playbackRate: number;
  quality?: GrainQualityMode;
  salt?: number;
}): number {
  const qualityBias = args.quality === 'fragment' ? 19.371 : 7.113;
  return (
    args.eventStartSec * 997.173 +
    args.sourceStartSec * 733.971 +
    args.playbackRate * 113.147 +
    qualityBias +
    (args.salt ?? 0)
  );
}

/** Legacy `bne` */
export function computeGrainTimeDitherSec(args: {
  seed: number;
  index: number;
  scheduleSpacingSec: number;
  grainDurationSec: number;
  tuning?: GrainTuningOptions | null;
}): number {
  const maxDitherSec = clampNumLo((args.tuning?.grainTimeDitherMs ?? 0) / 1e3, 0, 0.006);
  if (maxDitherSec <= 5e-5) return 0;
  const bound = Math.min(
    maxDitherSec,
    Math.max(0, args.scheduleSpacingSec * 0.24),
    Math.max(0, args.grainDurationSec * 0.035)
  );
  if (bound <= 5e-5) return 0;
  const a = pseudoRandomSigned(args.seed + args.index * 1.61803398875 + 0.211);
  const b = pseudoRandomSigned(args.seed + args.index * 2.41421356237 + 3.719);
  return (a * 0.68 + b * 0.32) * bound;
}

/** Legacy `yne` */
export function computeGrainSourceDitherSec(args: {
  seed: number;
  index: number;
  searchRadiusSec?: number;
  sourceGrainDurationSec: number;
  tuning?: GrainTuningOptions | null;
}): number {
  const maxDitherSec = clampNumLo((args.tuning?.grainSourceDitherMs ?? 0) / 1e3, 0, 0.012);
  if (maxDitherSec <= 5e-5) return 0;
  const radiusCap = Number.isFinite(args.searchRadiusSec ?? NaN)
    ? Math.max(0, Number(args.searchRadiusSec)) * 0.72
    : maxDitherSec;
  const bound = Math.min(maxDitherSec, radiusCap, Math.max(0, args.sourceGrainDurationSec * 0.08));
  if (bound <= 5e-5) return 0;
  const a = pseudoRandomSigned(args.seed + args.index * 1.32471795724 + 11.17);
  const b = pseudoRandomSigned(args.seed + args.index * 2.2360679775 + 5.03);
  return (a * 0.74 + b * 0.26) * bound;
}

/** Legacy `Sne` */
export function applyGrainTimeDither(args: {
  baseWhenSec: number;
  eventStartSec: number;
  eventEndSec: number;
  seed: number;
  index: number;
  scheduleSpacingSec: number;
  grainDurationSec: number;
  tuning?: GrainTuningOptions | null;
}): number {
  const dither = computeGrainTimeDitherSec({
    seed: args.seed,
    index: args.index,
    scheduleSpacingSec: args.scheduleSpacingSec,
    grainDurationSec: args.grainDurationSec,
    tuning: args.tuning,
  });
  return Math.abs(dither) <= 5e-5
    ? args.baseWhenSec
    : clampNumLo(
        args.baseWhenSec + dither,
        args.eventStartSec,
        Math.max(args.eventStartSec, args.eventEndSec - 0.004)
      );
}

/* ============================================================================
 * Waveform Grain Source Alignment (`__xenAlignGrainSource`)
 * ========================================================================== */

export interface AudioBufferLike {
  readonly sampleRate: number;
  readonly length: number;
  readonly duration: number;
  readonly numberOfChannels: number;
  getChannelData(channel: number): Float32Array;
}

/** Legacy `__xenAlignGrainSource` */
export function alignGrainSourcePosition(
  buffer: AudioBufferLike,
  desiredSec: number,
  referenceSec: number,
  maxStartSec: number,
  sourceSpanSec: number
): number {
  if (!buffer || typeof buffer.getChannelData !== 'function') return desiredSec;
  const rate = buffer.sampleRate;
  let pcm = buffer.getChannelData(0);
  const stride = Math.max(1, Math.floor(rate / 6000));
  const count = Math.min(96, Math.floor((sourceSpanSec * rate) / (2 * stride)));
  const reference = Math.round(referenceSec * rate);
  if (count < 8 || reference < 0 || reference + (count - 1) * stride >= pcm.length) {
    return desiredSec;
  }
  const desired = Math.round(desiredSec * rate);
  const radius = Math.round(0.024 * rate);
  const lo = Math.max(0, desired - radius);
  const hi = Math.min(Math.floor(maxStartSec * rate), desired + radius);
  if (hi <= lo) return Math.max(0, Math.min(maxStartSec, desiredSec));

  let energy = 0;
  for (let k = 0; k < count; k++) {
    const x = pcm[reference + k * stride];
    energy += x * x;
  }
  if (buffer.numberOfChannels > 1) {
    const right = buffer.getChannelData(1);
    let rightEnergy = 0;
    for (let k = 0; k < count; k++) {
      const x = right[reference + k * stride];
      rightEnergy += x * x;
    }
    if (rightEnergy > energy) {
      pcm = right;
      energy = rightEnergy;
    }
  }
  if (energy < 1e-10) return desiredSec;

  let best = Math.max(lo, Math.min(hi, desired));
  let bestScore = -Infinity;
  const score = (start: number): number => {
    let dot = 0;
    let power = 0;
    for (let k = 0; k < count; k++) {
      const y = pcm[start + k * stride];
      dot += pcm[reference + k * stride] * y;
      power += y * y;
    }
    return (
      dot / Math.sqrt(Math.max(1e-20, energy * power)) -
      (0.002 * Math.abs(start - desired)) / Math.max(1, radius)
    );
  };

  for (let start = lo; start <= hi; start += stride) {
    const value = score(start);
    if (value > bestScore) {
      bestScore = value;
      best = start;
    }
  }
  const fineLo = Math.max(lo, best - stride);
  const fineHi = Math.min(hi, best + stride);
  for (let start = fineLo; start <= fineHi; start++) {
    const value = score(start);
    if (value > bestScore) {
      bestScore = value;
      best = start;
    }
  }
  return best / rate;
}

/* ============================================================================
 * Playback Rate Policy & Elastic Pitch (`qF`, `QF`, `jne`, `Gne`, `jx`, `UF`)
 * ========================================================================== */

export const BOUNDED_MIN_RATE = 0.16;
export const BOUNDED_MAX_RATE = 9.5;
export const OPEN_MUSICAL_MIN_RATE = 1 / 256;
export const OPEN_MUSICAL_MAX_RATE = 256;

/** Legacy `jx` */
export function clampPlaybackRateByPolicy(
  rate: number,
  policy?: PlaybackRatePolicy | string
): number {
  const safe = Number.isFinite(rate) && rate > 0 ? rate : 1;
  return policy === 'open-musical'
    ? clampNumLo(safe, OPEN_MUSICAL_MIN_RATE, OPEN_MUSICAL_MAX_RATE)
    : clampNumLo(safe, BOUNDED_MIN_RATE, BOUNDED_MAX_RATE);
}

export interface ElasticPitchRateInput {
  anchorHz: number;
  targetHz: number;
  ratePolicy?: PlaybackRatePolicy | string;
  minRate?: number;
  maxRate?: number;
}

export interface ElasticPitchRateResult {
  targetHz: number;
  anchorHz: number;
  desiredRate: number;
  playbackRate: number;
  elasticRate: number;
  effectiveHz: number;
  saturated: boolean;
}

/** Legacy `UF` */
export function resolveElasticPitchRate(args: ElasticPitchRateInput): ElasticPitchRateResult {
  const anchorHz = Math.max(1, Number.isFinite(args.anchorHz) ? args.anchorHz : 55);
  const targetHz = Math.max(1, Number.isFinite(args.targetHz) ? args.targetHz : anchorHz);
  const desiredRate = targetHz / anchorHz;
  const policy = args.ratePolicy ?? 'bounded';
  const playbackRate =
    policy === 'open-musical'
      ? clampPlaybackRateByPolicy(desiredRate, policy)
      : clampNumLo(desiredRate, args.minRate ?? 0.125, args.maxRate ?? 8);
  const elasticRate =
    policy === 'open-musical'
      ? clampPlaybackRateByPolicy(playbackRate, policy)
      : clampNumLo(playbackRate, BOUNDED_MIN_RATE, BOUNDED_MAX_RATE);
  const effectiveHz = anchorHz * elasticRate;
  const saturated =
    Math.abs(elasticRate - desiredRate) > Math.max(0.015, Math.abs(desiredRate) * 0.015);
  return {
    targetHz,
    anchorHz,
    desiredRate,
    playbackRate,
    elasticRate,
    effectiveHz,
    saturated,
  };
}

/* ============================================================================
 * Streaming Grain Geometry & Step Solver (`One`, `i6`, `_ne`, `zne`)
 * ========================================================================== */

export interface GrainGeometry {
  safeRate: number;
  grainDurOut: number;
  grainSpacing: number;
  jitterRatio: number;
}

/** Legacy `One` */
export function computeStreamingGrainGeometry(args: {
  playbackRate: number;
  nominalDur: number;
  quality?: GrainQualityMode;
  mode?: GrainPlaybackMode;
  tuning?: GrainTuningOptions | null;
}): GrainGeometry {
  const safeRate = clampNumLo(args.playbackRate, BOUNDED_MIN_RATE, BOUNDED_MAX_RATE);
  const octaves = Math.abs(Math.log2(Math.max(1e-4, safeRate)));
  const isFragmentOrGrainy = args.quality === 'fragment' || args.mode === 'grainy';
  const baseDur = args.mode === 'grainy' ? 0.052 : isFragmentOrGrainy ? 0.078 : 0.104;
  const octaveSlope = args.mode === 'grainy' ? 0.0105 : isFragmentOrGrainy ? 0.009 : 0.007;
  const highOctaveBonus =
    octaves > 1.25 ? (octaves - 1.25) * (isFragmentOrGrainy ? 0.006 : 0.004) : 0;
  const windowScale = clampNumLo(args.tuning?.grainWindowScale ?? 1, 0.48, 1.8);
  const spacingScale = clampNumLo(args.tuning?.grainSpacingScale ?? 1, 0.25, 2.4);
  const jitterScale = clampNumLo(args.tuning?.jitterScale ?? 1, 0, 3.5);
  const grainDurOut = clampNumLo(
    (baseDur -
      octaves * octaveSlope +
      highOctaveBonus +
      args.nominalDur * (args.mode === 'grainy' ? 0.052 : isFragmentOrGrainy ? 0.092 : 0.104)) *
      windowScale,
    (args.mode === 'grainy' ? 0.032 : isFragmentOrGrainy ? 0.05 : 0.07) * Math.min(1, windowScale),
    (args.mode === 'grainy' ? 0.118 : isFragmentOrGrainy ? 0.165 : 0.19) * Math.max(1, windowScale)
  );
  const overlap = args.mode === 'grainy' ? 0.76 : 0.5;
  const rawSpacing = Math.max(
    args.mode === 'grainy' ? 0.008 : 0.004,
    grainDurOut * (1 - overlap) * spacingScale
  );
  const grainSpacing =
    args.mode === 'grainy'
      ? rawSpacing
      : grainDurOut / Math.max(2, Math.ceil(grainDurOut / rawSpacing));
  const jitterRatio = (args.mode === 'grainy' ? 0.018 : isFragmentOrGrainy ? 0.008 : 0.003) * jitterScale;
  return { safeRate, grainDurOut, grainSpacing, jitterRatio };
}

export interface StreamingGrainPlanInput {
  noteStart: number;
  noteDuration: number;
  safeOffsetSec: number;
  sliceDurationSec: number;
  bufferDuration: number;
  basePlaybackRate: number;
  pitchCurves: ReadonlyArray<ArrayLike<number>>;
  sourcePositionAt?: ((whenSec: number) => number) | null;
  holdExactRate?: boolean;
  quality?: GrainQualityMode;
  mode?: GrainPlaybackMode;
  tuning?: GrainTuningOptions | null;
}

export interface StreamingGrainPlan {
  noteStart: number;
  noteDuration: number;
  safeOffsetSec: number;
  sliceDurationSec: number;
  sourceStart: number;
  sourceEnd: number;
  grainDurOut: number;
  grainSpacing: number;
  jitterRatio: number;
  maxGrains: number;
  scheduleSpacing: number;
  basePlaybackRate: number;
  pitchCurves: ReadonlyArray<ArrayLike<number>>;
  sourcePositionAt: ((whenSec: number) => number) | null;
  holdExactRate: boolean;
  mode: GrainPlaybackMode | undefined;
  tuning: GrainTuningOptions | null;
}

export interface StreamingGrainStep {
  index: number;
  when: number;
  elasticRate: number;
  srcStart: number;
  bufferDurationArg: number;
  actualGrainOut: number;
}

/** Legacy `i6` */
export function createStreamingGrainPlan(args: StreamingGrainPlanInput): StreamingGrainPlan {
  const { grainDurOut, grainSpacing, jitterRatio } = computeStreamingGrainGeometry({
    playbackRate: 1,
    nominalDur: args.noteDuration,
    quality: args.quality,
    mode: args.mode,
    tuning: args.tuning,
  });
  const maxGrains = Math.max(1, Math.round(args.tuning?.maxGrains ?? 64));
  return {
    noteStart: args.noteStart,
    noteDuration: args.noteDuration,
    safeOffsetSec: args.safeOffsetSec,
    sliceDurationSec: args.sliceDurationSec,
    sourceStart: args.safeOffsetSec,
    sourceEnd: Math.min(args.bufferDuration, args.safeOffsetSec + args.sliceDurationSec),
    grainDurOut,
    grainSpacing,
    jitterRatio,
    maxGrains,
    scheduleSpacing: Math.max(grainSpacing, 0.12 / maxGrains),
    basePlaybackRate: args.basePlaybackRate,
    pitchCurves: args.pitchCurves,
    sourcePositionAt: args.sourcePositionAt ?? null,
    holdExactRate: args.holdExactRate === true,
    mode: args.mode,
    tuning: args.tuning ?? null,
  };
}

/** Legacy `_ne` */
export function solveStreamingGrainStep(
  plan: StreamingGrainPlan,
  index: number,
  out: StreamingGrainStep,
  findSafeCut?: (requestedSec: number, minSec: number, maxSec: number, radiusSec: number) => number
): boolean {
  const when = plan.noteStart + index * plan.scheduleSpacing;
  if (when >= plan.noteStart + plan.noteDuration - 0.003) return false;
  const progress = clampNumLo((when - plan.noteStart) / plan.noteDuration, 0, 1);
  let semitones = 0;
  for (const curve of plan.pitchCurves) {
    const pos = progress * (curve.length - 1);
    const idx = Math.floor(pos);
    semitones += curve[idx] + (curve[Math.min(idx + 1, curve.length - 1)] - curve[idx]) * (pos - idx);
  }
  const requestedRate = plan.basePlaybackRate * Math.pow(2, semitones / 12);
  const elasticRate =
    plan.holdExactRate === true
      ? Math.max(OPEN_MUSICAL_MIN_RATE, Math.min(OPEN_MUSICAL_MAX_RATE, requestedRate))
      : clampNumLo(requestedRate, BOUNDED_MIN_RATE, BOUNDED_MAX_RATE);
  const grainOut = Math.min(plan.grainDurOut, plan.noteStart + plan.noteDuration - when);
  const sourceSpan = grainOut * elasticRate;
  const maxStart = Math.max(plan.sourceStart, plan.sourceEnd - sourceSpan);
  const jitter =
    plan.mode === 'grainy' ? Math.sin(index * 1.618) * plan.grainDurOut * plan.jitterRatio : 0;
  const requestedStart = clampNumLo(
    plan.sourcePositionAt
      ? plan.sourcePositionAt(when)
      : plan.safeOffsetSec + plan.sliceDurationSec * progress + jitter,
    plan.sourceStart,
    maxStart
  );
  const srcStart =
    plan.tuning?.microCutSafety && plan.mode === 'grainy' && findSafeCut
      ? findSafeCut(
          requestedStart,
          plan.sourceStart,
          maxStart,
          (plan.tuning.microCutSearchRadiusMs ?? 4) / 1e3
        )
      : requestedStart;
  out.index = index;
  out.when = when;
  out.elasticRate = elasticRate;
  out.srcStart = srcStart;
  out.bufferDurationArg = Math.max(0, Math.min(plan.sourceEnd - srcStart, sourceSpan));
  out.actualGrainOut = Math.min(grainOut, out.bufferDurationArg / elasticRate);
  return out.actualGrainOut >= 0.003;
}

/** Legacy `zne` */
export function fillStreamingGrainEnvelope(
  target: Float32Array,
  step: Pick<StreamingGrainStep, 'when' | 'actualGrainOut'>,
  plan: Pick<StreamingGrainPlan, 'scheduleSpacing' | 'grainDurOut' | 'noteStart' | 'noteDuration'>,
  gain: number,
  attackSec: number,
  releaseSec: number,
  fadeAt: (progress: number) => number
): void {
  const lastIdx = GRAIN_HANN_WINDOW_160.length - 1;
  const overlapGain = Math.min(1, (2 * plan.scheduleSpacing) / plan.grainDurOut);
  const safeAttack = Math.max(0.003, attackSec);
  const safeRelease = Math.max(0.006, releaseSec);
  const elapsed = step.when - plan.noteStart;
  for (let i = 0; i <= lastIdx; i++) {
    const t = elapsed + (i / lastIdx) * step.actualGrainOut;
    const edgeEnv = Math.min(1, t / safeAttack, (plan.noteDuration - t) / safeRelease);
    target[i] =
      GRAIN_HANN_WINDOW_160[i] * overlapGain * gain * Math.max(0, edgeEnv) * fadeAt(t / plan.noteDuration);
  }
}

/* ============================================================================
 * Micro-Cut Zero-Crossing Safety (`i4`, `M1`, `Hne`, `zd`, `Vne`, `Wne`, `KF`)
 * ========================================================================== */

export interface MicroCutEnvelope {
  sampleRate: number;
  durationSec: number;
  hopSamples: number;
  ampAbs: Float32Array;
  slopeAbs: Float32Array;
  energy: Float32Array;
  peakAbs: Float32Array;
}

const microCutEnvelopeCache = new WeakMap<AudioBufferLike, MicroCutEnvelope>();

/** Legacy `M1` */
export function sampleBufferMonoAt(buffer: AudioBufferLike, sampleIndex: number): number {
  const channels = Math.max(1, buffer.numberOfChannels || 1);
  const idx = Math.max(0, Math.min(buffer.length - 1, sampleIndex));
  let sum = 0;
  for (let ch = 0; ch < channels; ch += 1) {
    sum += buffer.getChannelData(ch)[idx] ?? 0;
  }
  return sum / channels;
}

/** Legacy `Hne` */
export function analyzeBufferMicroCutEnvelope(buffer: AudioBufferLike): MicroCutEnvelope {
  const cached = microCutEnvelopeCache.get(buffer);
  if (cached) return cached;
  const sampleRate = Math.max(1, buffer.sampleRate || 44100);
  const hopSamples = Math.max(24, Math.min(128, Math.round(sampleRate * 0.0012)));
  const hopCount = Math.max(1, Math.ceil(buffer.length / hopSamples));
  const ampAbs = new Float32Array(hopCount);
  const slopeAbs = new Float32Array(hopCount);
  const energy = new Float32Array(hopCount);
  const peakAbs = new Float32Array(hopCount);
  const channels = Math.max(1, buffer.numberOfChannels || 1);
  let prevMono = 0;
  for (let h = 0; h < hopCount; h += 1) {
    const center = Math.min(buffer.length - 1, h * hopSamples);
    let monoSum = 0;
    let sqSum = 0;
    let sampleCount = 0;
    let maxPeak = 0;
    const halfWin = Math.max(12, Math.min(96, Math.floor(hopSamples * 0.85)));
    const startIdx = Math.max(0, center - halfWin);
    const endIdx = Math.min(buffer.length - 1, center + halfWin);
    for (let ch = 0; ch < channels; ch += 1) {
      const data = buffer.getChannelData(ch);
      monoSum += data[center] ?? 0;
      for (let i = startIdx; i <= endIdx; i += 1) {
        const s = data[i] ?? 0;
        const abs = Math.abs(s);
        sqSum += s * s;
        maxPeak = Math.max(maxPeak, abs);
        sampleCount += 1;
      }
    }
    monoSum /= channels;
    ampAbs[h] = Math.abs(monoSum);
    slopeAbs[h] = Math.abs(monoSum - prevMono);
    energy[h] = Math.sqrt(sqSum / Math.max(1, sampleCount));
    peakAbs[h] = maxPeak;
    prevMono = monoSum;
  }
  const envelope: MicroCutEnvelope = {
    sampleRate,
    durationSec: buffer.duration,
    hopSamples,
    ampAbs,
    slopeAbs,
    energy,
    peakAbs,
  };
  microCutEnvelopeCache.set(buffer, envelope);
  return envelope;
}

/** Legacy `zd` */
export function scoreProximityToZero(value: number, scale: number): number {
  return 1 - clampNumLo(Math.abs(value) / Math.max(1e-4, scale), 0, 1);
}

/** Legacy `Vne` */
export function scoreMicroCutCoarseHop(
  envelope: MicroCutEnvelope,
  hopIndex: number,
  targetHop: number,
  radiusHops: number
): number {
  const distNorm = Math.abs(hopIndex - targetHop) / Math.max(1, radiusHops);
  const ampScore = scoreProximityToZero(envelope.ampAbs[hopIndex] ?? 0, 0.055);
  const energyScore = scoreProximityToZero(envelope.energy[hopIndex] ?? 0, 0.13);
  const peakScore = scoreProximityToZero(envelope.peakAbs[hopIndex] ?? 0, 0.24);
  const slopeScore = scoreProximityToZero(envelope.slopeAbs[hopIndex] ?? 0, 0.08);
  const distScore = 1 - clampNumLo(distNorm, 0, 1);
  return (
    ampScore * 0.34 +
    energyScore * 0.21 +
    peakScore * 0.12 +
    slopeScore * 0.18 +
    distScore * 0.15
  );
}

/** Legacy `Wne` */
export function scoreMicroCutFineSample(
  buffer: AudioBufferLike,
  sampleIndex: number,
  targetSample: number,
  radiusSamples: number
): number {
  const curr = sampleBufferMonoAt(buffer, sampleIndex);
  const prev = sampleBufferMonoAt(buffer, Math.max(0, sampleIndex - 1));
  const next = sampleBufferMonoAt(buffer, Math.min(buffer.length - 1, sampleIndex + 1));
  const slope = Math.abs(next - prev) * 0.5;
  const halfWin = Math.max(6, Math.min(96, Math.round(buffer.sampleRate * 75e-5)));
  let sqSum = 0;
  let peak = 0;
  let count = 0;
  const startIdx = Math.max(0, sampleIndex - halfWin);
  const endIdx = Math.min(buffer.length - 1, sampleIndex + halfWin);
  const step = Math.max(1, Math.floor(halfWin / 12));
  for (let i = startIdx; i <= endIdx; i += step) {
    const s = sampleBufferMonoAt(buffer, i);
    sqSum += s * s;
    peak = Math.max(peak, Math.abs(s));
    count += 1;
  }
  const zeroCrossBonus = (prev <= 0 && next >= 0) || (prev >= 0 && next <= 0) ? 0.16 : 0;
  const distNorm = Math.abs(sampleIndex - targetSample) / Math.max(1, radiusSamples);
  return (
    scoreProximityToZero(curr, 0.035) * 0.31 +
    scoreProximityToZero(Math.sqrt(sqSum / Math.max(1, count)), 0.12) * 0.18 +
    scoreProximityToZero(peak, 0.22) * 0.11 +
    scoreProximityToZero(slope, 0.055) * 0.19 +
    (1 - clampNumLo(distNorm, 0, 1)) * 0.15 +
    zeroCrossBonus
  );
}

/** Legacy `KF` */
export function findSafeMicroCutSec(args: {
  buffer: AudioBufferLike;
  requestedSec: number;
  minSec: number;
  maxSec: number;
  searchRadiusSec?: number;
}): number {
  const buffer = args.buffer;
  const minSec = clampNumLo(args.minSec, 0, Math.max(0, buffer.duration - 0.001));
  const maxSec = clampNumLo(args.maxSec, minSec, Math.max(minSec, buffer.duration - 0.001));
  const requestedSec = clampNumLo(args.requestedSec, minSec, maxSec);
  const radiusSec = clampNumLo(args.searchRadiusSec ?? 0.005, 0, 0.014);
  if (radiusSec <= 5e-4 || maxSec - minSec <= 5e-4) return requestedSec;

  const envelope = analyzeBufferMicroCutEnvelope(buffer);
  const hopSec = envelope.hopSamples / envelope.sampleRate;
  const targetHop = Math.round(requestedSec / hopSec);
  const hopLo = Math.max(0, Math.floor(Math.max(minSec, requestedSec - radiusSec) / hopSec));
  const hopHi = Math.min(
    envelope.ampAbs.length - 1,
    Math.ceil(Math.min(maxSec, requestedSec + radiusSec) / hopSec)
  );
  if (hopHi <= hopLo) return requestedSec;

  let bestHop = targetHop;
  let bestCoarseScore = -Infinity;
  const radiusHops = Math.max(1, Math.ceil(radiusSec / hopSec));
  for (let h = hopLo; h <= hopHi; h += 1) {
    const score = scoreMicroCutCoarseHop(envelope, h, targetHop, radiusHops);
    if (score > bestCoarseScore) {
      bestCoarseScore = score;
      bestHop = h;
    }
  }

  const sampleRate = Math.max(1, buffer.sampleRate || 44100);
  const targetSample = Math.round(requestedSec * sampleRate);
  const bestHopSample = bestHop * envelope.hopSamples;
  const minSample = Math.max(0, Math.ceil(minSec * sampleRate));
  const maxSample = Math.min(buffer.length - 2, Math.floor(maxSec * sampleRate));
  const fineRadius = Math.max(
    16,
    Math.min(Math.round(radiusSec * sampleRate), Math.round(sampleRate * 0.0045))
  );
  const fineLo = Math.max(minSample, bestHopSample - fineRadius);
  const fineHi = Math.min(maxSample, bestHopSample + fineRadius);
  if (fineHi <= fineLo) return clampNumLo(bestHop * hopSec, minSec, maxSec);

  let bestSample = Math.max(fineLo, Math.min(fineHi, bestHopSample));
  let bestFineScore = -Infinity;
  const fineStride = Math.max(1, Math.floor(sampleRate / 12e3));
  for (let s = fineLo; s <= fineHi; s += fineStride) {
    const score = scoreMicroCutFineSample(buffer, s, targetSample, Math.max(1, fineRadius));
    if (score > bestFineScore) {
      bestFineScore = score;
      bestSample = s;
    }
  }
  return clampNumLo(bestSample / sampleRate, minSec, maxSec);
}

/* ============================================================================
 * Elastic / Fragment Granular Sequence Planner (`qne`, `l6`, `XP`)
 * ========================================================================== */

/** Legacy `qne` */
export function applySourceStartGuardSec(args: {
  noteStart: number;
  noteEnd: number;
  nominalDur: number;
  scheduleSpacing: number;
  index: number;
  tuning?: GrainTuningOptions | null;
}): number {
  const baseWhen = args.noteStart + Math.min(args.nominalDur, args.index * args.scheduleSpacing);
  const guardSec = clampNumLo((args.tuning?.sourceStartGuardMs ?? 0) / 1e3, 0, 0.008);
  if (guardSec <= 2e-4 || args.index !== 0) return baseWhen;
  const guarded = baseWhen + Math.min(guardSec, Math.max(0, args.scheduleSpacing * 0.45));
  return Math.min(guarded, args.noteEnd - 0.004);
}

/** Legacy `l6` */
export function computeGranularGeometry(
  playbackRate: number,
  nominalDur: number,
  quality?: GrainQualityMode,
  tuning?: GrainTuningOptions | null,
  ratePolicy: PlaybackRatePolicy | string = 'bounded'
): GrainGeometry {
  const safeRate = clampPlaybackRateByPolicy(playbackRate, ratePolicy);
  const octaves = Math.abs(Math.log2(Math.max(1e-4, safeRate)));
  const isFragment = quality === 'fragment';
  const baseDur = isFragment ? 0.078 : 0.104;
  const octaveSlope = isFragment ? 0.009 : 0.007;
  const highOctaveBonus = octaves > 1.25 ? (octaves - 1.25) * (isFragment ? 0.006 : 0.004) : 0;
  const windowScale = clampNumLo(tuning?.grainWindowScale ?? 1, 0.48, 1.8);
  const spacingScale = clampNumLo(tuning?.grainSpacingScale ?? 1, 0.25, 2.4);
  const jitterScale = clampNumLo(tuning?.jitterScale ?? 1, 0, 3.5);
  const grainDurOut = clampNumLo(
    (baseDur - octaves * octaveSlope + highOctaveBonus + nominalDur * (isFragment ? 0.092 : 0.104)) *
      windowScale,
    (isFragment ? 0.05 : 0.07) * Math.min(1, windowScale),
    (isFragment ? 0.165 : 0.19) * Math.max(1, windowScale)
  );
  const overlap = clampNumLo(isFragment ? 0.885 : 0.905, 0.82, 0.95);
  const grainSpacing = Math.max(0.003, grainDurOut * (1 - overlap) * spacingScale);
  const jitterRatio = (isFragment ? 0.008 : 0.003) * jitterScale;
  return { safeRate, grainDurOut, grainSpacing, jitterRatio };
}

export interface PlannedGrain {
  index: number;
  when: number;
  srcStart: number;
  actualGrainOut: number;
  bufferDurationArg: number;
}

export interface GranularSequencePlanInput {
  buffer: AudioBufferLike;
  currentTime: number;
  noteStart: number;
  noteEnd: number;
  nominalDur: number;
  safeOffsetSec: number;
  sliceDurationSec: number;
  playbackRate: number;
  quality?: GrainQualityMode;
  tuning?: GrainTuningOptions | null;
  minimumScheduleLeadSec?: number;
  ratePolicy?: PlaybackRatePolicy | string;
  sourceEndSec?: number | null;
}

export interface GranularSequencePlan {
  safeRate: number;
  grainDurOut: number;
  grainSpacing: number;
  jitterRatio: number;
  rawGrainCount: number;
  maxGrains: number;
  grainCount: number;
  scheduleSpacing: number;
  usableSlice: number;
  srcGrainDur: number;
  sourceStartSec: number;
  sourceEndSec: number;
  lateSkippedGrains: number;
  grains: PlannedGrain[];
}

/** Legacy `XP` */
export function planGranularSequence(args: GranularSequencePlanInput): GranularSequencePlan {
  const {
    buffer,
    noteStart,
    noteEnd,
    nominalDur,
    safeOffsetSec,
    sliceDurationSec,
    playbackRate,
    quality,
  } = args;
  const { safeRate, grainDurOut, grainSpacing, jitterRatio } = computeGranularGeometry(
    playbackRate,
    nominalDur,
    quality,
    args.tuning,
    args.ratePolicy ?? 'bounded'
  );
  const rawGrainCount = Math.max(1, Math.ceil(Math.max(0.001, nominalDur) / grainSpacing));
  const maxGrains = Math.max(1, Math.round(args.tuning?.maxGrains ?? rawGrainCount));
  const targetGrains = Math.min(rawGrainCount, maxGrains);
  const sourceEnd =
    typeof args.sourceEndSec === 'number' && Number.isFinite(args.sourceEndSec)
      ? Math.max(
          safeOffsetSec,
          Math.min(buffer.duration, args.sourceEndSec) -
            (Number.isFinite(buffer.sampleRate) && buffer.sampleRate > 0 ? 1 / buffer.sampleRate : 0)
        )
      : buffer.duration;
  const scheduleSpacing =
    rawGrainCount > maxGrains
      ? Math.max(0.003, Math.max(0.001, nominalDur) / Math.max(1, targetGrains))
      : grainSpacing;
  const sourceDurScale = clampNumLo(args.tuning?.sourceDurationScale ?? 1, 0.45, 2.4);
  const usableSlice = Math.max(
    0.008,
    Math.min(sliceDurationSec * sourceDurScale, Math.max(0.008, sourceEnd - safeOffsetSec))
  );
  const srcGrainDur = Math.max(0.012, Math.min(usableSlice, grainDurOut * safeRate * 1.18));
  const maxSrcStart = Math.max(safeOffsetSec, safeOffsetSec + usableSlice - srcGrainDur);
  const srcTravel = Math.max(0, maxSrcStart - safeOffsetSec);
  const minLead = Math.max(0, Math.min(0.032, args.minimumScheduleLeadSec ?? 0));
  const microCutRadiusSec =
    (args.tuning?.microCutSearchRadiusMs ?? (quality === 'fragment' ? 4 : 6)) / 1e3;
  const seed = computeGrainJitterSeed({
    eventStartSec: noteStart,
    sourceStartSec: safeOffsetSec,
    playbackRate: safeRate,
    quality,
  });

  const grains: PlannedGrain[] = [];
  let lateSkippedGrains = 0;

  for (let i = 0; i < targetGrains; i += 1) {
    const progress = targetGrains <= 1 ? 0 : i / Math.max(1, targetGrains - 1);
    const guardedWhen = applySourceStartGuardSec({
      noteStart,
      noteEnd,
      nominalDur,
      scheduleSpacing,
      index: i,
      tuning: args.tuning,
    });
    const when = applyGrainTimeDither({
      baseWhenSec: guardedWhen,
      eventStartSec: noteStart,
      eventEndSec: noteEnd,
      seed,
      index: i,
      scheduleSpacingSec: scheduleSpacing,
      grainDurationSec: grainDurOut,
      tuning: args.tuning,
    });
    if (when >= noteEnd - 0.003) break;
    if (minLead > 0 && when < args.currentTime + minLead) {
      lateSkippedGrains += 1;
      continue;
    }
    const sourceDither = computeGrainSourceDitherSec({
      seed,
      index: i,
      searchRadiusSec: microCutRadiusSec,
      sourceGrainDurationSec: srcGrainDur,
      tuning: args.tuning,
    });
    const jitter = Math.sin((i + 1) * 1.618 + seed * 37e-5) * srcGrainDur * jitterRatio;
    const rawSrcStart = clampNumLo(
      safeOffsetSec + srcTravel * progress + jitter + sourceDither,
      safeOffsetSec,
      maxSrcStart
    );
    const srcStart = args.tuning?.microCutSafety
      ? findSafeMicroCutSec({
          buffer,
          requestedSec: rawSrcStart,
          minSec: safeOffsetSec,
          maxSec: maxSrcStart,
          searchRadiusSec: microCutRadiusSec,
        })
      : rawSrcStart;
    const requestedOut = Math.max(0.012, Math.min(grainDurOut, noteEnd - when));
    const actualGrainOut =
      args.sourceEndSec == null
        ? requestedOut
        : Math.min(requestedOut, Math.max(0, (sourceEnd - srcStart) / safeRate));
    const bufferDurationArg =
      args.sourceEndSec == null
        ? Math.max(0.012, Math.min(buffer.duration - srcStart, actualGrainOut * safeRate * 1.1))
        : Math.min(Math.max(0, sourceEnd - srcStart), actualGrainOut * safeRate * 1.1);
    if (actualGrainOut < 0.003) continue;
    grains.push({ index: i, when, srcStart, actualGrainOut, bufferDurationArg });
  }

  return {
    safeRate,
    grainDurOut,
    grainSpacing,
    jitterRatio,
    rawGrainCount,
    maxGrains,
    grainCount: grains.length,
    scheduleSpacing,
    usableSlice,
    srcGrainDur,
    sourceStartSec: safeOffsetSec,
    sourceEndSec: Math.min(sourceEnd, safeOffsetSec + usableSlice),
    lateSkippedGrains,
    grains,
  };
}

/* ============================================================================
 * Local-Field Curve Sampling (`Une`, `u6`, `d6`, `m6`)
 * ========================================================================== */

export interface LocalFieldRangeLike {
  range: {
    startRatio: number;
    endRatio: number;
  };
}

/** Legacy `Une` */
export function sampleCurveLinear(curve: ArrayLike<number>, indexFloat: number): number {
  if (!curve.length) return 0;
  const clamped = clampNumLo(indexFloat, 0, Math.max(0, curve.length - 1));
  const lo = Math.floor(clamped);
  const hi = Math.min(curve.length - 1, lo + 1);
  const frac = clamped - lo;
  return (curve[lo] ?? 0) * (1 - frac) + (curve[hi] ?? 0) * frac;
}

/** Legacy `u6` */
export function sampleLocalFieldCurveClamped(
  field: LocalFieldRangeLike,
  progress: number,
  curve: ArrayLike<number>
): number {
  if (!curve.length) return 0;
  const t = clampNumLo(progress, 0, 1);
  const start = clampNumLo(field.range.startRatio, 0, 1);
  const end = clampNumLo(field.range.endRatio, 0, 1);
  if (t <= start) return curve[0] ?? 0;
  if (t >= end) return curve[curve.length - 1] ?? 0;
  const span = Math.max(1e-4, end - start);
  const local = clampNumLo((t - start) / span, 0, 1);
  return sampleCurveLinear(curve, local * Math.max(0, curve.length - 1));
}

/** Legacy `d6` */
export function sampleCurveUnitLinear(curve: ArrayLike<number>, progress: number): number {
  const len = curve.length;
  if (!len) return 0;
  const pos = clampNum(progress, 0, 1) * Math.max(0, len - 1);
  const lo = Math.floor(pos);
  const hi = Math.min(len - 1, lo + 1);
  const frac = pos - lo;
  const a = Number(curve[lo] ?? 0);
  const b = Number(curve[hi] ?? a);
  return a + (b - a) * frac;
}

/** Legacy `m6` */
export function sampleLocalFieldCurveMasked(
  field: LocalFieldRangeLike,
  curve: ArrayLike<number>,
  progress: number
): number {
  const t = clampNum(progress, 0, 1);
  const start = clampNum(field.range.startRatio, 0, 1);
  const end = clampNum(field.range.endRatio, 0, 1);
  if (t < start || t > end) return 0;
  const local = clampNum((t - start) / Math.max(1e-4, end - start), 0, 1);
  return sampleCurveUnitLinear(curve, local);
}

/* ============================================================================
 * Runtime Diagnostics Sanitizer & Stored ZIP Writer (`nc`, `Pre`..`Fre`)
 * ========================================================================== */

/** Legacy `nc` */
export function sanitizeDiagnosticValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[depth-limit]';
  if (
    value == null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (value instanceof Error) {
    return { name: value.name, message: value.message, stack: value.stack ?? null };
  }
  if (value instanceof ArrayBuffer) {
    return { arrayBufferBytes: value.byteLength };
  }
  if (ArrayBuffer.isView(value)) {
    return {
      typedArray: value.constructor?.name ?? 'view',
      byteLength: value.byteLength,
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 64).map((item) => sanitizeDiagnosticValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>).slice(0, 64)) {
      try {
        out[k] = sanitizeDiagnosticValue(v, depth + 1);
      } catch {
        out[k] = '[unserializable]';
      }
    }
    return out;
  }
  return String(value);
}

/** Legacy `Pre` */
export function crc32Uint8(bytes: Uint8Array): number {
  let crc = 4294967295;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (3988292384 & -(crc & 1));
    }
  }
  return (crc ^ 4294967295) >>> 0;
}

/** Legacy `_r` */
export function writeUint16LE(view: DataView, offset: number, value: number): void {
  view.setUint16(offset, value & 65535, true);
}

/** Legacy `Si` */
export function writeUint32LE(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value >>> 0, true);
}

/** Legacy `u4` */
export function concatUint8Arrays(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

/** Legacy `Ire` */
export function encodeDosDateTime(date: Date = new Date()): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  return {
    time:
      ((date.getHours() & 31) << 11) |
      ((date.getMinutes() & 63) << 5) |
      (Math.floor(date.getSeconds() / 2) & 31),
    date:
      (((year - 1980) & 127) << 9) |
      (((date.getMonth() + 1) & 15) << 5) |
      (date.getDate() & 31),
  };
}

export interface StoredZipFileEntry {
  name: string;
  text: string;
}

/** Legacy `Ere` */
export function buildStoredZipArchive(
  files: readonly StoredZipFileEntry[],
  now?: Date
): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;
  const dos = encodeDosDateTime(now);

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.text);
    const crc = crc32Uint8(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    writeUint32LE(lv, 0, 67324752);
    writeUint16LE(lv, 4, 20);
    writeUint16LE(lv, 6, 2048);
    writeUint16LE(lv, 8, 0);
    writeUint16LE(lv, 10, dos.time);
    writeUint16LE(lv, 12, dos.date);
    writeUint32LE(lv, 14, crc);
    writeUint32LE(lv, 18, dataBytes.length);
    writeUint32LE(lv, 22, dataBytes.length);
    writeUint16LE(lv, 26, nameBytes.length);
    writeUint16LE(lv, 28, 0);
    localHeader.set(nameBytes, 30);
    localParts.push(localHeader, dataBytes);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    writeUint32LE(cv, 0, 33639248);
    writeUint16LE(cv, 4, 20);
    writeUint16LE(cv, 6, 20);
    writeUint16LE(cv, 8, 2048);
    writeUint16LE(cv, 10, 0);
    writeUint16LE(cv, 12, dos.time);
    writeUint16LE(cv, 14, dos.date);
    writeUint32LE(cv, 16, crc);
    writeUint32LE(cv, 20, dataBytes.length);
    writeUint32LE(cv, 24, dataBytes.length);
    writeUint16LE(cv, 28, nameBytes.length);
    writeUint16LE(cv, 30, 0);
    writeUint16LE(cv, 32, 0);
    writeUint16LE(cv, 34, 0);
    writeUint16LE(cv, 36, 0);
    writeUint32LE(cv, 38, 0);
    writeUint32LE(cv, 42, localOffset);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);

    localOffset += localHeader.byteLength + dataBytes.byteLength;
  }

  const centralDir = concatUint8Arrays(centralParts);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  writeUint32LE(ev, 0, 101010256);
  writeUint16LE(ev, 4, 0);
  writeUint16LE(ev, 6, 0);
  writeUint16LE(ev, 8, files.length);
  writeUint16LE(ev, 10, files.length);
  writeUint32LE(ev, 12, centralDir.byteLength);
  writeUint32LE(ev, 16, localOffset);
  writeUint16LE(ev, 20, 0);

  return concatUint8Arrays([...localParts, centralDir, eocd]);
}

export interface DiagnosticEventLike {
  seq: number;
  iso: string;
  perfMs: number;
  area: string;
  event: string;
  detail?: unknown;
}

/** Legacy `Fre` */
export function formatDiagnosticEventLog(events: readonly DiagnosticEventLike[]): string {
  return (
    events
      .map((ev) => {
        const detailSuffix = ev.detail === undefined ? '' : ` ${JSON.stringify(ev.detail)}`;
        return `${String(ev.seq).padStart(4, '0')} ${ev.iso} +${ev.perfMs.toFixed(3)}ms [${ev.area}] ${ev.event}${detailSuffix}`;
      })
      .join('\n') + '\n'
  );
}
