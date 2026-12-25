import type { WaveDecayPreset } from '../domain/instrumentData';
import type { DirectedPulse, NexusRipple } from '../domain/runtimeTypes';
import type { ResonanceNexusRuntimeRefs } from './resonanceNexusRuntimeRefs';

export type ResonanceWaveLaunchDirection = NonNullable<NexusRipple['direction']>;

export type ResonanceWaveLaunchArgs = {
  refs: ResonanceNexusRuntimeRefs;
  waveRadius: number | undefined;
  waveDecay: WaveDecayPreset | undefined;
  baseWaveMaxRadius: number;
  clampValue: (value: number, min: number, max: number) => number;
};

export type ResonanceRippleLaunchArgs = ResonanceWaveLaunchArgs & {
  direction?: ResonanceWaveLaunchDirection;
};

export type ResonanceSectorPulseLaunchArgs = ResonanceWaveLaunchArgs & {
  direction: ResonanceWaveLaunchDirection;
  maxSectorPulses?: number;
};

export type ResonanceWaveLaunchResult = {
  cursorX: number;
  cursorY: number;
  isSector: boolean;
  direction?: ResonanceWaveLaunchDirection;
};

/** Bounds secondary field work; this is not a calibrated DSP safety budget.
 * Separate slots preserve directed launches during ring saturation. Existing
 * waves keep their lifetimes; rejected field launches are never retained.
 * The current cursor payload remains available for direct attack/hold handling.
 */
export const RESONANCE_FIELD_WAVE_CAPACITY = { ripples: 32, sectorPulses: 18 } as const;

const resolveWaveLaunchMaxRadius = ({
  waveRadius,
  baseWaveMaxRadius,
  clampValue,
}: Pick<ResonanceWaveLaunchArgs, 'waveRadius' | 'baseWaveMaxRadius' | 'clampValue'>) => (
  baseWaveMaxRadius * clampValue(waveRadius ?? 1, 0.35, 2.2)
);

const getVisualLaunchNowMs = () =>
  typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();

export const pushResonanceRippleLaunch = ({
  refs,
  waveRadius,
  waveDecay,
  baseWaveMaxRadius,
  clampValue,
  direction,
}: ResonanceRippleLaunchArgs): ResonanceWaveLaunchResult => {
  if (refs.ripples.length >= RESONANCE_FIELD_WAVE_CAPACITY.ripples) {
    return { cursorX: refs.cursorX, cursorY: refs.cursorY, isSector: false, direction };
  }
  const launchedAtMs = getVisualLaunchNowMs();
  const ripple: NexusRipple = {
    x: refs.cursorX,
    y: refs.cursorY,
    radius: 0,
    life: 1,
    maxRadius: resolveWaveLaunchMaxRadius({ waveRadius, baseWaveMaxRadius, clampValue }),
    decay: waveDecay ?? 'linear',
    direction,
    hitAgents: [],
    launchedAtMs,
    timeLocked: true,
    displayRadius: 0,
    displayPrevRadius: 0,
  };
  refs.ripples.push(ripple);
  return {
    cursorX: refs.cursorX,
    cursorY: refs.cursorY,
    isSector: false,
    direction,
  };
};

export const pushResonanceSectorPulseLaunch = ({
  refs,
  waveRadius,
  waveDecay,
  baseWaveMaxRadius,
  clampValue,
  direction,
  maxSectorPulses = RESONANCE_FIELD_WAVE_CAPACITY.sectorPulses,
}: ResonanceSectorPulseLaunchArgs): ResonanceWaveLaunchResult => {
  // An optional caller limit may reduce, never expand, the fixed field budget.
  const capacity = Number.isNaN(maxSectorPulses)
    ? RESONANCE_FIELD_WAVE_CAPACITY.sectorPulses
    : Math.max(0, Math.min(RESONANCE_FIELD_WAVE_CAPACITY.sectorPulses, Math.floor(maxSectorPulses)));
  if (refs.sectorPulses.length >= capacity) {
    return { cursorX: refs.cursorX, cursorY: refs.cursorY, isSector: true, direction };
  }
  const launchedAtMs = getVisualLaunchNowMs();
  const pulse: DirectedPulse = {
    x: refs.cursorX,
    y: refs.cursorY,
    radius: 0,
    life: 1,
    maxRadius: resolveWaveLaunchMaxRadius({ waveRadius, baseWaveMaxRadius, clampValue }),
    decay: waveDecay ?? 'linear',
    direction,
    hitAgents: [],
    launchedAtMs,
    timeLocked: true,
    displayRadius: 0,
    displayPrevRadius: 0,
  };
  refs.sectorPulses.push(pulse);
  return {
    cursorX: refs.cursorX,
    cursorY: refs.cursorY,
    isSector: true,
    direction,
  };
};
