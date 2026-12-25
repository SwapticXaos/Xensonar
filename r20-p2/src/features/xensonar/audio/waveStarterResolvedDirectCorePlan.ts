import { TONE_PLAN_MAX_TONES } from '../browserImplant/protocol/tonePlanRecord';
import { DRONE_JI_OVERTONES, type WaveOvertoneWaveform, type WaveSoundPreset } from '../domain/instrumentData';
import type { WaveTimbreGradientState } from '../rooms/resonanceRuntimeMath';
import { resolveWaveStarterGradientToneShape } from './waveStarterGradientToneShape';
import { getWaveStarterPresetRenderDemand } from './waveStarterPresetTonePlan';
import {
  resolveWaveStarterHarmonicPlaybackPlan,
  type WaveStarterHarmonicToneRequest,
} from './waveStarterHarmonicPlaybackOrchestrator';
import type { WaveStarterOvertoneMode } from './waveStarterOvertonePlaybackPlan';

export type ResolvedWaveStarterDirectCoreTone = {
  frequencyHz: number;
  gain: number;
  delaySec: number;
  durationSec: number;
  waveform: OscillatorType;
  resonance: number;
  cutoffHz: number;
  prominence: number;
};

export type ResolvedWaveStarterDirectCorePlan = {
  presetId: WaveSoundPreset;
  playbackFreqHz: number;
  productVolume: number;
  tones: readonly ResolvedWaveStarterDirectCoreTone[];
};

export type WaveStarterDirectCorePlanInput = {
  presetId: WaveSoundPreset;
  playbackFreqHz: number;
  productVolume: number;
  runtimeVolume: number;
  isSector: boolean;
  waveGradient: WaveTimbreGradientState;
  swellBlend: number;
  overtonesEnabled: boolean;
  overtoneAmounts: Partial<Record<string, number>>;
  overtoneWaveform: WaveOvertoneWaveform;
  overtoneMode: WaveStarterOvertoneMode;
  overtoneGlobalLevel: number;
};

export type WaveStarterDirectCorePlanRejectReason =
  | 'custom-gradient-graph'
  | 'overtone-arp'
  | 'tone-capacity';

export type WaveStarterDirectCorePlanAssessment =
  | { ok: true; toneCount: number }
  | { ok: false; reason: WaveStarterDirectCorePlanRejectReason; toneCount: number };

export type ResolveWaveStarterDirectCorePlanResult =
  | { ok: true; plan: ResolvedWaveStarterDirectCorePlan }
  | { ok: false; reason: WaveStarterDirectCorePlanRejectReason };

/** Cheap admission metadata: no TonePlan arrays, sorting or WebAudio work. */
export function assessWaveStarterDirectCorePlan(
  args: WaveStarterDirectCorePlanInput,
): WaveStarterDirectCorePlanAssessment {
  if (args.waveGradient.amount > 0.018) {
    return { ok: false, reason: 'custom-gradient-graph', toneCount: 0 };
  }

  let activeOvertoneCount = 0;
  if (args.overtonesEnabled) {
    for (const node of DRONE_JI_OVERTONES) {
      const amount = Number(args.overtoneAmounts[node.label] ?? 0);
      if (Number.isFinite(amount) && amount > 0.001) activeOvertoneCount += 1;
    }
  }
  if (activeOvertoneCount > 0 && args.overtoneMode !== 'direct') {
    return { ok: false, reason: 'overtone-arp', toneCount: 0 };
  }

  const baseToneCount = getWaveStarterPresetRenderDemand(args.presetId)?.voices ?? 0;
  const directOvertoneCount = args.overtoneMode === 'direct' ? activeOvertoneCount : 0;
  const swellToneCount = args.swellBlend > 0.02 ? 1 : 0;
  const toneCount = baseToneCount + directOvertoneCount + swellToneCount;
  if (toneCount < 1 || toneCount > TONE_PLAN_MAX_TONES) {
    return { ok: false, reason: 'tone-capacity', toneCount };
  }
  return { ok: true, toneCount };
}

function shapeCoreTone(
  tone: WaveStarterHarmonicToneRequest,
  waveGradient: WaveTimbreGradientState,
): ResolvedWaveStarterDirectCoreTone {
  const shape = resolveWaveStarterGradientToneShape({
    waveGradient,
    duration: tone.duration,
    gain: tone.gain,
    resonance: tone.resonance,
    cutoffHz: tone.cutoffHz,
  });
  return {
    frequencyHz: tone.toneFreq,
    gain: shape.shapedVolume,
    delaySec: tone.delay,
    durationSec: shape.gradientDuration,
    waveform: tone.waveform,
    resonance: shape.shapedResonance,
    cutoffHz: shape.shapedCutoff,
    prominence: tone.prominence,
  };
}

/**
 * Compile the already-resolved Xensonar musical attack into the bounded tone
 * vocabulary shared by C11/native core renderers. This is valid only while the
 * Legacy custom gradient-colour graph and deferred overtone ARP are not needed.
 */
export function resolveWaveStarterDirectCorePlan(
  args: WaveStarterDirectCorePlanInput,
): ResolveWaveStarterDirectCorePlanResult {
  const assessment = assessWaveStarterDirectCorePlan(args);
  if (!assessment.ok) return { ok: false, reason: assessment.reason };

  const harmonic = resolveWaveStarterHarmonicPlaybackPlan({
    preset: args.presetId,
    freq: args.playbackFreqHz,
    volume: args.productVolume,
    runtimeVolume: args.runtimeVolume,
    isSector: args.isSector,
    transientBodyScale: 1,
    gradientAmount: args.waveGradient.amount,
    swellBlend: args.swellBlend,
    overtonesEnabled: args.overtonesEnabled,
    overtoneAmounts: args.overtoneAmounts,
    overtoneWaveform: args.overtoneWaveform,
    overtoneMode: args.overtoneMode,
    overtoneGlobalLevel: args.overtoneGlobalLevel,
  });

  // Direct overtones fit the same bounded record. ARP/hybrid scheduling is a
  // separate time-domain contract and stays on Legacy until it has an explicit
  // backend command rather than being silently dropped.
  if (harmonic.overtoneArp) return { ok: false, reason: 'overtone-arp' };

  const tones = harmonic.tones.map((tone) => shapeCoreTone(tone, args.waveGradient));
  if (tones.length < 1 || tones.length > TONE_PLAN_MAX_TONES) {
    return { ok: false, reason: 'tone-capacity' };
  }

  return {
    ok: true,
    plan: {
      presetId: args.presetId,
      playbackFreqHz: args.playbackFreqHz,
      productVolume: args.productVolume,
      tones,
    },
  };
}
