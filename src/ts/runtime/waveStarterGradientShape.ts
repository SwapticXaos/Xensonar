/**
 * TS-MOD-15: Wave-Starter Gradient Tone Shape & Onset Clock Plan
 *
 * BDAR evolutionary recombination of:
 *   - Donor A (origin/reference/ts-400.2):
 *       src/features/xensonar/audio/waveStarterGradientToneShape.ts
 *   - Functional carrier B (main):
 *       src/audio/05_live_voice_runtime.js (`HW`, `lAe`, `cAe`, `uAe`)
 *
 * Pure mathematical shaping and audio-clock onset timing for Wave-Starter
 * gradient tones (duration/gain/resonance/cutoff shaping, jawari/vowel/shine
 * formant trajectories, and perf-to-audio-clock onset alignment).
 *
 * Zero DOM/window globals; compiled to `__XenTs_waveStarterGradientShape`.
 */

import type { AudioSeconds, FrequencyHz, Milliseconds, NormalizedUnit } from '../core/units';

export interface WaveTimbreGradientShapeInput {
  amount: number;
  durationMul: number;
  coreVolumeMul: number;
  coreResonanceAdd: number;
  coreCutoffMul: number;
  coreCutoffAdd: number;
  colorDelay: number;
  colorAttack: number;
  colorMix: number;
  jawariFreqStart: number;
  jawariFreqEnd: number;
  vowel1Start: number;
  vowel1End: number;
  vowel2Start: number;
  vowel2End: number;
  shineHighpassStart: number;
  shineHighpassEnd: number;
}

export interface WaveStarterGradientToneShapeArgs {
  waveGradient: WaveTimbreGradientShapeInput;
  duration: number;
  gain: number;
  resonance: number;
  cutoffHz: number;
}

export interface WaveStarterGradientToneShape {
  gradientDuration: AudioSeconds | number;
  shapedVolume: number;
  shapedResonance: number;
  shapedCutoff: FrequencyHz | number;
  useScheduledTonePath: boolean;
}

export interface WaveStarterGradientToneRenderPlanArgs {
  waveGradient: WaveTimbreGradientShapeInput;
  toneFreq: number;
  now: number;
  gradientDuration: number;
  shapedVolume: number;
  activeCount: number;
  heldLong: boolean;
  gainScale: number;
  overloadSoftening: number;
  attackSoftening?: number;
}

export interface WaveStarterGradientToneRenderPlan {
  startAt: AudioSeconds | number;
  actualDur: AudioSeconds | number;
  coreAttack: AudioSeconds | number;
  corePeakAt: AudioSeconds | number;
  colorDelay: AudioSeconds | number;
  colorPeakAt: AudioSeconds | number;
  dryDuckAt: AudioSeconds | number;
  stopAt: AudioSeconds | number;
  jawariStart: FrequencyHz | number;
  jawariEnd: FrequencyHz | number;
  jawariPeak: FrequencyHz | number;
  vowel1Start: FrequencyHz | number;
  vowel1End: FrequencyHz | number;
  vowel1Peak: FrequencyHz | number;
  vowel2Start: FrequencyHz | number;
  vowel2End: FrequencyHz | number;
  vowel2Peak: FrequencyHz | number;
  shineHpStart: FrequencyHz | number;
  shineHpEnd: FrequencyHz | number;
  masterLevel: number;
  coreLevel: number;
  colorLevel: number;
}

export interface WaveStarterToneAudioStartArgs {
  audioNowSec: number;
  requestNowMs?: number;
  requestedAtMs?: number;
  delaySec?: number;
  audioClockRunning?: boolean;
  audioStartSec?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(start: number, end: number, t: NormalizedUnit | number): number {
  return start + (end - start) * t;
}

/**
 * Legacy `HW`: shapes base duration, volume, resonance, and cutoff by the
 * active wave-timbre gradient and decides whether the lightweight scheduled
 * tone path suffices (`amount <= 0.018`).
 */
export function resolveWaveStarterGradientToneShape(
  args: WaveStarterGradientToneShapeArgs
): WaveStarterGradientToneShape {
  const gradientDuration = Math.max(0.04, args.duration * args.waveGradient.durationMul);
  const shapedVolume = args.gain * args.waveGradient.coreVolumeMul;
  const shapedResonance = Math.max(0.6, args.resonance + args.waveGradient.coreResonanceAdd);
  const shapedCutoff = clamp(
    args.cutoffHz * args.waveGradient.coreCutoffMul + args.waveGradient.coreCutoffAdd,
    260,
    7600
  );

  return {
    gradientDuration,
    shapedVolume,
    shapedResonance,
    shapedCutoff,
    useScheduledTonePath: args.waveGradient.amount <= 0.018,
  };
}

/**
 * Legacy `lAe`: computes envelope timing landmarks, pitch-tilted jawari/vowel/
 * shine filter sweeps, and overload-softened core/color levels.
 */
export function resolveWaveStarterGradientToneRenderPlan(
  args: WaveStarterGradientToneRenderPlanArgs
): WaveStarterGradientToneRenderPlan {
  const { waveGradient } = args;
  const actualDur = args.heldLong ? args.gradientDuration * 6 : args.gradientDuration;
  const attackSoftening = clamp(args.attackSoftening ?? 1, 1, 4);
  const coreAttack = Math.min(
    0.014,
    Math.max(0.001, actualDur * 0.024 * Math.min(args.overloadSoftening, 1.22) * attackSoftening)
  );
  const corePeakAt = args.now + coreAttack;
  const colorDelay = waveGradient.colorDelay + (args.activeCount >= 80 ? 8e-4 : 0);
  const colorPeakAt = args.now + colorDelay + waveGradient.colorAttack;
  const dryDuckAt = Math.min(
    args.now + Math.min(0.016, actualDur * 0.16),
    args.now + actualDur * 0.42
  );
  const stopAt = args.now + actualDur + 0.08;
  const noteTilt = Math.pow(clamp(args.toneFreq / 220, 0.5, 4), 0.08);
  const jawariStart = clamp(waveGradient.jawariFreqStart * noteTilt, 620, 3600);
  const jawariEnd = clamp(waveGradient.jawariFreqEnd * noteTilt, 780, 4600);
  const vowel1Start = clamp(waveGradient.vowel1Start * noteTilt, 360, 2300);
  const vowel1End = clamp(waveGradient.vowel1End * noteTilt, 480, 3100);
  const vowel2Start = clamp(waveGradient.vowel2Start * noteTilt, 1200, 5200);
  const vowel2End = clamp(waveGradient.vowel2End * noteTilt, 1600, 7200);
  const shineHpStart = clamp(waveGradient.shineHighpassStart * noteTilt, 1300, 6200);
  const shineHpEnd = clamp(waveGradient.shineHighpassEnd * noteTilt, 2000, 9200);
  const masterLevel = Math.max(2e-4, args.shapedVolume * args.gainScale);
  const attackLevelTrim = 1 / Math.sqrt(attackSoftening);
  const coreLevel = masterLevel * lerp(0.98, 0.78, waveGradient.amount) * attackLevelTrim;
  const colorLevel =
    (masterLevel * waveGradient.colorMix) /
    Math.max(1, args.overloadSoftening * 0.9 * Math.sqrt(attackSoftening));

  return {
    startAt: args.now,
    actualDur,
    coreAttack,
    corePeakAt,
    colorDelay,
    colorPeakAt,
    dryDuckAt,
    stopAt,
    jawariStart,
    jawariEnd,
    jawariPeak: Math.max(jawariStart * 1.02, lerp(jawariStart, jawariEnd, 0.58)),
    vowel1Start,
    vowel1End,
    vowel1Peak: Math.max(vowel1Start * 1.02, lerp(vowel1Start, vowel1End, 0.52)),
    vowel2Start,
    vowel2End,
    vowel2Peak: Math.max(vowel2Start * 1.03, lerp(vowel2Start, vowel2End, 0.62)),
    shineHpStart,
    shineHpEnd,
    masterLevel,
    coreLevel,
    colorLevel,
  };
}

/**
 * Legacy `cAe`: monotonic millisecond timestamp for onset-latency tracking.
 */
export function waveStarterNowMs(): Milliseconds | number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * Legacy `uAe`: resolves exact AudioContext start time, honoring explicit
 * `audioStartSec` (Entrophon direct-audio time) or back-dating by elapsed
 * request latency when the audio clock is running.
 */
export function resolveWaveStarterToneAudioStart(
  args: WaveStarterToneAudioStartArgs
): AudioSeconds | number {
  const delaySec = Number.isFinite(args.delaySec) ? Number(args.delaySec) : 0;
  if (Number.isFinite(args.audioStartSec)) {
    return Number(args.audioStartSec) + delaySec;
  }
  if (
    args.audioClockRunning === false ||
    args.requestedAtMs === undefined ||
    !Number.isFinite(args.requestedAtMs) ||
    !Number.isFinite(args.requestNowMs)
  ) {
    return args.audioNowSec + delaySec;
  }
  const elapsedSec = Math.max(0, (Number(args.requestNowMs) - args.requestedAtMs) / 1000);
  return args.audioNowSec - elapsedSec + delaySec;
}
