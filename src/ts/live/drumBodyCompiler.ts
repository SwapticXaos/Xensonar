/**
 * Live Room — Pure Drum Body Recipe Compiler, PCM Metrics/Hashing & Grid Offset Arithmetic.
 *
 * Strictly typed, zero-DOM core extracted from `src/rhythm/04c_drum_scheduler_and_transport.js`.
 * Compiled into `js-010-main-bundle` as `__XenTs_drumBodyCompiler`.
 */

import type { BeatDrumStyle } from '../runtime/drumEqAndBeatLibrary';
import type {
  DrumEnvelope,
  DrumKitCharacter,
  DrumRecipe,
  DrumRecipeBase,
  DrumRecipeRequest,
  ExtendedDrumSpec
} from './drumBodies';

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// ---------------------------------------------------------------------------
// 1. Drum Style Normalization & Recipe Compilation
// ---------------------------------------------------------------------------

export const DRUM_PCM_COMPILER_VERSION = 1;
export const DEFAULT_TAIL_MARGIN_SEC = 0.5;

export const DRUM_BODY_NOTES: readonly string[] = Object.freeze([
  'pan is post-body and intentionally excluded from pcmBodyKey',
  'swing is already timing semantics and does not affect DrumMachine.trigger body rendering',
  'hat choke is cross-event runtime state and intentionally excluded from pcmBodyKey',
  'level remains in pcmBodyKey because current nonlinear voices can change timbre with input level'
]);

const round12 = (x: number): number => Number(x.toFixed(12));

export function normalizeDrumStyle(style: BeatDrumStyle): BeatDrumStyle {
  return {
    edge: clamp(style.edge, 0, 1),
    softness: clamp(style.softness, 0, 1),
    air: clamp(style.air, 0, 1),
    snap: clamp(style.snap, 0, 1),
    swing: clamp(style.swing, 0, 1),
    pan: clamp(style.pan, -1, 1),
    decayScale: clamp(style.decayScale, 0.25, 2),
    chokeGroup: style.chokeGroup === 'hat' ? 'hat' : 'none'
  };
}

export function buildDrumPcmBodyKey(
  contractVersion: number | string,
  voice: string,
  kit: string,
  level: number,
  style: BeatDrumStyle
): string {
  return JSON.stringify([
    contractVersion,
    voice,
    kit,
    round12(level),
    round12(style.edge),
    round12(style.softness),
    round12(style.air),
    round12(style.snap),
    round12(style.decayScale)
  ]);
}

export function createDrumEnvelope(
  peakGain: number,
  attackSec: number,
  targetTimeConstantSec: number
): DrumEnvelope {
  return {
    initialGain: 1e-4,
    peakGain: Math.max(2e-4, peakGain),
    attackSec: Math.max(0.0012, attackSec),
    targetGain: 1e-4,
    targetTimeConstantSec: Math.max(0.004, targetTimeConstantSec)
  };
}

export function buildDrumRecipeBase(
  contractVersion: number | string,
  voice: string,
  kit: string,
  level: number,
  style: BeatDrumStyle
): DrumRecipeBase {
  const needsNoise = voice !== 'perc';
  const runtimeInteraction =
    style.chokeGroup !== 'hat'
      ? 'none'
      : voice === 'hat_open'
        ? 'register-open-hat'
        : voice === 'hat_closed'
          ? 'choke-current-open-hat'
          : 'none';
  return {
    contractVersion,
    voice,
    kit,
    level,
    style,
    pan: style.pan,
    bodyChannelLayout: 'mono-pre-pan',
    sourceNoise: needsNoise ? 'machine-shared-noise-table-v1' : 'none',
    noiseStartsAtOffsetZero: needsNoise,
    runtimeInteraction,
    runtimeChokeReleaseSec: runtimeInteraction === 'choke-current-open-hat' ? 0.01 : null,
    get pcmBodyKey(): string {
      return buildDrumPcmBodyKey(contractVersion, voice, kit, level, style);
    },
    pcmBodyFinite: true,
    exactPcmCacheRequiresSampleRate: true,
    exactPcmCacheRequiresNoiseTableIdentity: needsNoise,
    notes: DRUM_BODY_NOTES
  };
}

/**
 * Compiles a drum hit request (voice, kit, style, level) into a deterministic
 * synthesis recipe. Returns `null` when the hit level is effectively silent.
 */
export function compileDrumRecipe(
  req: DrumRecipeRequest,
  kitCharacters: Readonly<Record<string, DrumKitCharacter>>,
  contractVersion: number | string,
  resolveExtendedSpec?: (
    kit: string,
    voice: string,
    style: BeatDrumStyle,
    level: number
  ) => ExtendedDrumSpec | null | undefined
): DrumRecipe | null {
  const style = normalizeDrumStyle(req.style);
  const level = clamp(req.level, 0, 1.5);
  if (level <= 1e-4) return null;

  const kitChar = kitCharacters[req.kit];
  const base = buildDrumRecipeBase(contractVersion, req.voice, req.kit, level, style);
  const extended = resolveExtendedSpec?.(req.kit, req.voice, style, level);
  if (extended) {
    return { ...base, kind: 'extended', xenSpec: extended };
  }

  if (req.voice === 'kick') {
    const driveAmount = kitChar.kickDrive * lerp(0.78, 1.22, style.edge);
    const decaySec =
      kitChar.kickDecay *
      style.decayScale *
      lerp(1.18, 0.84, style.snap) *
      lerp(1.16, 0.9, 1 - style.softness);
    return {
      ...base,
      kind: 'kick',
      bodyOsc: {
        wave: kitChar.kickOsc,
        frequencyStartHz: kitChar.kickPitchStart,
        frequencyEndHz: kitChar.kickPitchEnd,
        gainStart: level,
        gainEnd: 1e-4,
        decaySec,
        stopSec: decaySec + 0.02
      },
      click: {
        highpassHz: kitChar.kickClickHz + driveAmount * 180 + style.air * 720,
        gainStart: level * lerp(0.08, 0.22, style.snap),
        gainEnd: 1e-4,
        decaySec: lerp(0.024, 0.012, style.snap),
        stopSec: 0.02
      },
      driveAmount,
      lowpass: {
        startHz: kitChar.kickPitchStart * lerp(5.4, 6.8, style.air),
        endHz: Math.max(140, kitChar.kickPitchEnd * lerp(6.2, 7.6, style.air)),
        sweepSec: decaySec
      }
    };
  }

  if (req.voice === 'snare') {
    const freqDecaySec = lerp(0.08, 0.13, style.softness) * style.decayScale;
    const gainDecaySec = lerp(0.08, 0.14, style.softness) * style.decayScale;
    const noiseDecaySec = lerp(0.21, 0.12, style.snap) * style.decayScale;
    const outDecaySec = lerp(0.28, 0.18, style.snap) * style.decayScale;
    return {
      ...base,
      kind: 'snare',
      bodyOsc: {
        wave: kitChar.snareOsc,
        frequencyStartHz: kitChar.snareToneHz * lerp(0.92, 1.12, style.snap),
        frequencyEndHz: kitChar.snareToneHz * lerp(0.5, 0.72, style.softness),
        frequencyDecaySec: freqDecaySec,
        gainStart: level * lerp(0.18, 0.34, style.snap),
        gainEnd: 1e-4,
        gainDecaySec,
        stopSec: 0.16
      },
      noise: {
        bandpassHz: kitChar.snareNoiseHz * lerp(0.82, 1.18, style.air),
        bandpassQ: 0.7 + kitChar.noiseColor * 0.75 + style.snap * 0.3,
        highpassHz: 1100 + kitChar.noiseColor * 700 + style.air * 1200,
        gainStart: level * lerp(0.42, 0.78, style.edge),
        gainEnd: 1e-4,
        gainDecaySec: noiseDecaySec,
        stopSec: 0.2
      },
      driveAmount: lerp(1.05, 2.1, (style.edge + style.snap) * 0.5),
      outputGain: { start: 1, end: 1e-4, decaySec: outDecaySec }
    };
  }

  if (req.voice === 'hat_closed' || req.voice === 'hat_open') {
    const open = req.voice === 'hat_open';
    const centerHz = kitChar.hatHz * lerp(0.78, 1.14, style.air) * (open ? 0.92 : 0.84);
    const sourceStopSec = open ? 0.14 : 0.065;
    return {
      ...base,
      kind: 'hat',
      open,
      filters: {
        highpassHz: centerHz * lerp(0.5, 0.7, style.air),
        bandpassHz: centerHz,
        bandpassQ: lerp(0.55, 0.95, style.edge) * (open ? 0.9 : 1),
        lowpassHz: Math.min(12000, centerHz * lerp(0.95, 1.32, style.air) * (open ? 1.12 : 1)),
        lowpassQ: 0.25 + style.edge * 0.12
      },
      noiseGain: kitChar.hatNoiseMix,
      metallic: {
        waveA: kitChar.hatOscA,
        waveB: kitChar.hatOscB,
        frequencyAHz: centerHz * 0.43,
        frequencyBHz: centerHz * 0.57,
        envelope: createDrumEnvelope(
          level * lerp(0.04, 0.12, style.edge) * kitChar.hatMetalMix,
          lerp(0.0032, 0.0012, style.snap),
          (open ? lerp(0.042, 0.02, style.snap) : lerp(0.026, 0.012, style.snap)) * style.decayScale
        )
      },
      driveAmount: lerp(0.72, 1.8, style.edge),
      outputEnvelope: createDrumEnvelope(
        level * (open ? 0.2 : 0.15) * lerp(0.85, 1.12, style.air),
        lerp(0.0034, 0.0012, 1 - style.softness),
        (open
          ? kitChar.hatDecay * lerp(1.18, 0.76, style.snap)
          : kitChar.hatDecay * lerp(0.92, 0.55, style.snap)) * style.decayScale
      ),
      sourceStopSec
    };
  }

  if (req.voice === 'clap') {
    const bursts = Array.from({ length: kitChar.clapBursts }, (_unused, idx) => {
      const offsetSec = idx * kitChar.clapSpacing;
      return Object.freeze({
        offsetSec,
        highpassHz: kitChar.snareNoiseHz * 0.75 + idx * 120 + style.air * 300,
        envelope: createDrumEnvelope(
          level * Math.max(0.04, 0.12 - idx * 0.024) * lerp(0.9, 1.15, style.snap),
          lerp(0.0022, 0.0012, style.snap),
          lerp(0.034, 0.018, style.snap) * style.decayScale
        ),
        sourceStopSec: offsetSec + 0.08
      });
    });
    return { ...base, kind: 'clap', bursts };
  }

  const sweepSec = lerp(kitChar.percDecay, kitChar.percDecay * 0.7, style.snap) * style.decayScale;
  return {
    ...base,
    kind: 'perc',
    oscillator: {
      wave: kitChar.percOsc,
      frequencyStartHz: 280 * kitChar.percRatio,
      frequencyEndHz: 180 * kitChar.percRatio,
      sweepSec,
      stopSec: kitChar.percDecay * style.decayScale + 0.02
    },
    bandpass: {
      frequencyHz: 520 * kitChar.percRatio * lerp(0.88, 1.2, style.air),
      q: 3.8 + style.edge * 1.4
    },
    gain: {
      start: level * lerp(0.18, 0.28, style.snap),
      end: 1e-4,
      decaySec:
        lerp(kitChar.percDecay * 1.2, kitChar.percDecay * 0.82, style.snap) * style.decayScale
    }
  };
}

// ---------------------------------------------------------------------------
// 2. Stop Time, Drive Curve, Noise Table FNV-1a Identity & PCM Metrics
// ---------------------------------------------------------------------------

export function getDrumRecipeStopSec(recipe: DrumRecipe): number {
  switch (recipe.kind) {
    case 'kick':
      return Math.max(recipe.bodyOsc.stopSec, recipe.click.stopSec);
    case 'snare':
      return Math.max(recipe.bodyOsc.stopSec, recipe.noise.stopSec);
    case 'hat':
      return recipe.sourceStopSec;
    case 'clap':
      return recipe.bursts.reduce((acc, burst) => Math.max(acc, burst.sourceStopSec), 0);
    case 'perc':
      return recipe.oscillator.stopSec;
    case 'extended':
      return recipe.xenSpec.durationSec;
  }
}

export function getDrumRecipeRenderDurationSec(
  recipe: DrumRecipe,
  tailMarginSec: number = DEFAULT_TAIL_MARGIN_SEC
): number {
  return getDrumRecipeStopSec(recipe) + Math.max(0.1, tailMarginSec);
}

export function buildDriveCurve(driveAmount: number): Float32Array {
  const drive = clamp(driveAmount, 0.5, 8);
  const length = 1024;
  const curve = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * drive);
  }
  return curve;
}

export function hashFloat32Fnv1a32(data: Float32Array): string {
  let hash = 2166136261;
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function formatNoiseTableIdentity(noiseTable: Float32Array | null | undefined): string {
  return noiseTable ? `fnv1a32:${hashFloat32Fnv1a32(noiseTable)}:${noiseTable.length}` : 'none';
}

export function buildDrumPcmCacheKey(
  recipe: DrumRecipe,
  sampleRate: number,
  noiseTable: Float32Array | undefined,
  compilerVersion: number = DRUM_PCM_COMPILER_VERSION
): string {
  const noiseId = recipe.exactPcmCacheRequiresNoiseTableIdentity
    ? formatNoiseTableIdentity(noiseTable)
    : 'not-required';
  return `drum-pcm-v${compilerVersion}:${sampleRate}:${noiseId}:${recipe.pcmBodyKey}`;
}

export interface CompiledBodyMetrics {
  readonly peak: number;
  readonly rms: number;
  readonly tailPeak: number;
}

export function measureCompiledBodyMetrics(
  samples: Float32Array,
  sourceStopFrame: number
): CompiledBodyMetrics {
  let peak = 0;
  let sumSq = 0;
  let tailPeak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const abs = Math.abs(samples[i]);
    if (abs > peak) peak = abs;
    if (i >= sourceStopFrame && abs > tailPeak) tailPeak = abs;
    sumSq += samples[i] * samples[i];
  }
  return {
    peak,
    rms: Math.sqrt(sumSq / Math.max(1, samples.length)),
    tailPeak
  };
}

// ---------------------------------------------------------------------------
// 3. Grid Offset & Global Cents-Shift Arithmetic
// ---------------------------------------------------------------------------

export function clampGridOffsetValue(value: number): number {
  return clamp(value, -50, 50);
}

export function computeGridShiftCents(
  stepCount: number,
  offsets: readonly number[] | null | undefined
): number {
  if (!stepCount) return 0;
  let total = 0;
  for (let i = 0; i < stepCount; i += 1) {
    total += offsets?.[i] ?? 0;
  }
  return (total / stepCount) * 10;
}

export function shiftGridOffsetsToTargetCents(
  stepCount: number,
  offsets: readonly number[] | null | undefined,
  targetCents: number
): number[] {
  const values = Array.from({ length: stepCount }, (_u, i) =>
    clampGridOffsetValue(offsets?.[i] ?? 0)
  );
  if (!Number.isFinite(targetCents) || !stepCount) return values;
  let low = -Infinity;
  let high = Infinity;
  for (let i = 0; i < values.length; i += 1) {
    low = Math.max(low, -50 - values[i]);
    high = Math.min(high, 50 - values[i]);
  }
  const currentCents = computeGridShiftCents(stepCount, values);
  const delta = clamp((targetCents - currentCents) / 10, low, high);
  return values.map((value) => clampGridOffsetValue(value + delta));
}

export function toggleGridMutedStep(step: number, currentMutes: readonly number[]): number[] {
  return currentMutes.includes(step)
    ? currentMutes.filter((existing) => existing !== step)
    : [...currentMutes, step];
}

export function updateGridStepOffset(
  stepCount: number,
  offsets: readonly number[] | null | undefined,
  stepIndex: number,
  offsetValue: number
): number[] {
  const next = [...(offsets ?? Array.from({ length: stepCount }, () => 0))];
  next[stepIndex] = clampGridOffsetValue(offsetValue);
  return next;
}
