import type { WaveOvertoneWaveform, WaveSoundPreset } from '../domain/instrumentData';
import type { Room3ExciterProfile } from '../../resonance/modalBody';
import type { ActiveWaveOvertone } from '../rooms/resonanceRuntimeMath';
import { buildWaveStarterPresetToneSpecs } from './waveStarterPresetTonePlan';
import { resolveWaveStarterBodyExciterPlan } from './waveStarterBodyExciterPlan';
import { resolveWaveStarterOvertonePlaybackPlan, type WaveStarterOvertoneMode } from './waveStarterOvertonePlaybackPlan';
import { resolveWaveStarterSwellReinforcementPlan } from './waveStarterSwellReinforcementPlan';

export type WaveStarterHarmonicToneRequest = {
  toneFreq: number;
  delay: number;
  duration: number;
  waveform: OscillatorType;
  gain: number;
  resonance: number;
  cutoffHz: number;
  prominence: number;
};

export type ResolvedWaveStarterHarmonicPlaybackPlan = {
  tones: readonly WaveStarterHarmonicToneRequest[];
  overtoneArp: null | {
    baseFreq: number;
    volume: number;
    activeMix: readonly ActiveWaveOvertone[];
    isSector: boolean;
  };
  bodyExciter: {
    profile: Room3ExciterProfile;
    freq: number;
    gain: number;
    options: { voiceBudget: number; bodyScale: number };
  };
};

export type WaveStarterHarmonicPlaybackCallbacks = {
  playGradientTone: (tone: WaveStarterHarmonicToneRequest) => boolean;
  triggerBodyExciter: (
    profile: Room3ExciterProfile,
    freq: number,
    gain: number,
    options: { voiceBudget: number; bodyScale: number },
  ) => void;
  enqueueOvertoneArp: (baseFreq: number, volume: number, activeMix: ActiveWaveOvertone[], isSector: boolean) => void;
};

export type ResolveWaveStarterHarmonicPlaybackPlanArgs = {
  preset: WaveSoundPreset;
  freq: number;
  volume: number;
  runtimeVolume: number;
  isSector: boolean;
  transientBodyScale: number;
  gradientAmount: number;
  swellBlend: number;
  overtonesEnabled: boolean;
  overtoneAmounts: Partial<Record<string, number>>;
  overtoneWaveform: WaveOvertoneWaveform;
  overtoneMode: WaveStarterOvertoneMode;
  overtoneGlobalLevel: number;
};

export type PlayWaveStarterHarmonicPlaybackPlansArgs = ResolveWaveStarterHarmonicPlaybackPlanArgs & {
  callbacks: WaveStarterHarmonicPlaybackCallbacks;
};

/**
 * Product-side musical compiler shared by every WaveStarter executor.
 * It resolves which harmonic voices belong to one UI attack but deliberately
 * does not allocate WebAudio nodes or choose a backend.
 */
export function resolveWaveStarterHarmonicPlaybackPlan({
  preset,
  freq,
  volume,
  runtimeVolume,
  isSector,
  transientBodyScale,
  gradientAmount,
  swellBlend,
  overtonesEnabled,
  overtoneAmounts,
  overtoneWaveform,
  overtoneMode,
  overtoneGlobalLevel,
}: ResolveWaveStarterHarmonicPlaybackPlanArgs): ResolvedWaveStarterHarmonicPlaybackPlan {
  const tones: WaveStarterHarmonicToneRequest[] = buildWaveStarterPresetToneSpecs(preset, { isSector }).map((tone) => ({
    toneFreq: freq * tone.freqMul,
    delay: tone.delay,
    duration: tone.duration,
    waveform: tone.waveform,
    gain: volume * tone.gainMul,
    resonance: tone.resonance,
    cutoffHz: tone.cutoffHz,
    prominence: tone.prominence,
  }));

  const overtonePlan = resolveWaveStarterOvertonePlaybackPlan({
    baseFreq: freq,
    baseVolume: volume,
    isSector,
    enabled: overtonesEnabled,
    overtoneAmounts,
    waveform: overtoneWaveform,
    mode: overtoneMode,
    globalLevel: overtoneGlobalLevel,
  });
  tones.push(...overtonePlan.directTones);

  const swellReinforcement = resolveWaveStarterSwellReinforcementPlan({
    baseFreq: freq,
    runtimeVolume,
    isSector,
    preset,
    swellBlend,
  });
  if (swellReinforcement) tones.push(swellReinforcement);

  const bodyExciterPlan = resolveWaveStarterBodyExciterPlan({
    preset,
    freq,
    volume,
    isSector,
    transientBodyScale,
    gradientAmount,
  });

  return {
    tones,
    overtoneArp: overtonePlan.enqueueArp && overtoneMode !== 'direct' && overtonePlan.activeMix.length > 0
      ? { baseFreq: freq, volume, activeMix: overtonePlan.activeMix, isSector }
      : null,
    bodyExciter: {
      profile: bodyExciterPlan.profile,
      freq: bodyExciterPlan.freq,
      gain: bodyExciterPlan.gain,
      options: {
        voiceBudget: bodyExciterPlan.voiceBudget,
        bodyScale: bodyExciterPlan.bodyScale,
      },
    },
  };
}

export function playWaveStarterHarmonicPlaybackPlans(args: PlayWaveStarterHarmonicPlaybackPlansArgs): void {
  const plan = resolveWaveStarterHarmonicPlaybackPlan(args);
  let startedToneCount = 0;

  for (const tone of plan.tones) {
    if (args.callbacks.playGradientTone(tone)) startedToneCount += 1;
  }

  if (startedToneCount <= 0) return;

  if (plan.overtoneArp) {
    args.callbacks.enqueueOvertoneArp(
      plan.overtoneArp.baseFreq,
      plan.overtoneArp.volume,
      [...plan.overtoneArp.activeMix],
      plan.overtoneArp.isSector,
    );
  }

  args.callbacks.triggerBodyExciter(
    plan.bodyExciter.profile,
    plan.bodyExciter.freq,
    plan.bodyExciter.gain,
    plan.bodyExciter.options,
  );
}
