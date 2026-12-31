/**
 * Live Room — Pure Drone Modulation Solver, Particle/Wave Physics, Display-Radius Smoothing,
 * Backing-Store Sizing & Offscreen Grid Cache Hashing.
 *
 * Strictly typed, zero-DOM core extracted from `src/rhythm/03b_drum_agents_and_canvas_ui.js`.
 * Compiled into `js-010-main-bundle` as `__XenTs_fieldAgentPhysics`.
 */

import type { DroneCharacter } from './droneWorkbench';

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
const finiteOr = (x: number | null | undefined, fallback: number): number =>
  typeof x === 'number' && Number.isFinite(x) ? x : fallback;

// ---------------------------------------------------------------------------
// 1. Physics & Display Smoothing Constants
// ---------------------------------------------------------------------------

export interface FieldAgentPhysicsConfig {
  readonly maxImpactRipples: number;
  readonly maxAgentSpeed: number;
  readonly hitCooldownMs: number;
  readonly shellThicknessPx: number;
  readonly impactRippleMaxRadius: number;
  readonly impactRippleMinLife: number;
  readonly impactRippleRadiusStep: number;
  readonly impactRippleLifeStep: number;
  readonly historyLimit: number;
  readonly edgeMarginPx: number;
  readonly edgePush: number;
  readonly randomDrift: number;
  readonly attractorRadiusPx: number;
  readonly attractorStrength: number;
}

export const FIELD_AGENT_PHYSICS: FieldAgentPhysicsConfig = Object.freeze({
  maxImpactRipples: 260,
  maxAgentSpeed: 2.5,
  hitCooldownMs: 400,
  shellThicknessPx: 8,
  impactRippleMaxRadius: 64,
  impactRippleMinLife: 0.02,
  impactRippleRadiusStep: 1.85,
  impactRippleLifeStep: 0.046,
  historyLimit: 25,
  edgeMarginPx: 50,
  edgePush: 0.1,
  randomDrift: 0.15,
  attractorRadiusPx: 250,
  attractorStrength: 0.04
});

export interface WaveDisplaySmoothingConfig {
  readonly nominalFrameMs: number;
  readonly presentationHalfLifeMs: number;
  readonly maxCatchupFramesPerFrame: number;
  readonly softLagPx: number;
  readonly hardLagPx: number;
}

export const WAVE_DISPLAY_SMOOTHING: WaveDisplaySmoothingConfig = Object.freeze({
  nominalFrameMs: 1000 / 60,
  presentationHalfLifeMs: 42,
  maxCatchupFramesPerFrame: 3.4,
  softLagPx: 18,
  hardLagPx: 54
});

// ---------------------------------------------------------------------------
// 2. Drone Frame Modulation Solver
// ---------------------------------------------------------------------------

export interface MyceliumDroneModLike {
  readonly filterBias: number;
  readonly vibratoBias: number;
  readonly formantCenterHz: number;
  readonly formantQ: number;
  readonly formantWet: number;
}

export interface MyzelLayerModLike {
  readonly lowpassHz: number;
  readonly shimmer: number;
  readonly baseHz: number;
}

export interface Room3TimbreLike {
  readonly air: number;
  readonly resonanceFocus: number;
  readonly damping: number;
  readonly bodyMix: number;
  readonly inharmonicity: number;
  readonly partialGroups: { readonly formant: number };
}

export interface DroneFrameTargetsInput {
  readonly preset: DroneCharacter;
  readonly droneTimbre: number;
  readonly droneVibrato: number;
  readonly cursorX: number;
  readonly cursorY: number;
  readonly fieldWidth: number;
  readonly fieldHeight: number;
  readonly timeSec: number;
  readonly wobble: number;
  readonly wobblePhase: number;
  readonly droneVolume: number;
  readonly myceliumMod: MyceliumDroneModLike;
  readonly myzelMod: MyzelLayerModLike | null;
  readonly myzelGate: number;
  readonly room3Timbre: Room3TimbreLike | null;
  readonly blendMyzelFreq: (baseHz: number, myzelBaseHz: number, amount: number) => number;
}

export interface DroneFrameTargets {
  readonly baseFreqHz: number;
  readonly targetFreqHz: number;
  readonly cutoffHz: number;
  readonly qValue: number;
  readonly gainA: number;
  readonly oscBDetuneCents: number;
  readonly gainB: number;
  readonly lfoFreqHz: number;
  readonly lfoGain: number;
  readonly nextWobble: number;
  readonly nextWobblePhase: number;
  readonly muted: boolean;
  readonly formantWet: number;
}

/**
 * Computes all oscillator, filter, gain, LFO, and formant modulation targets for one Live Room
 * drone frame without touching WebAudio nodes directly.
 */
export function computeDroneFrameTargets(input: DroneFrameTargetsInput): DroneFrameTargets {
  const {
    preset,
    droneTimbre,
    droneVibrato,
    cursorX,
    cursorY,
    fieldWidth,
    fieldHeight,
    timeSec,
    myceliumMod,
    myzelMod,
    myzelGate,
    room3Timbre,
    droneVolume,
    blendMyzelFreq
  } = input;

  const timbre = clamp(droneTimbre, 0, 1);
  const timbreCurve = Math.pow(timbre, 1.15);
  const overtoneCents = Math.log2(preset.overtoneRatio) * 1200;
  const baseFreqHz = 55 + (1 - cursorY / fieldHeight) * 385;

  const myzelCutoffMul = myzelMod
    ? clamp(0.88 + (myzelMod.lowpassHz / 3200) * 0.28 + myzelGate * 0.12 + myzelMod.shimmer * 1.5, 0.78, 1.45)
    : 1;
  const myzelGainMul = myzelMod ? 1 + myzelGate * 0.06 + myzelMod.shimmer * 0.55 : 1;
  const blendedFreqHz = myzelMod
    ? blendMyzelFreq(
        baseFreqHz,
        myzelMod.baseHz,
        clamp(0.08 + myzelGate * 0.12 + myzelMod.shimmer * 0.22, 0, 0.32)
      )
    : baseFreqHz;

  const room3CutoffMul = room3Timbre
    ? clamp(0.92 + room3Timbre.air * 0.16 + room3Timbre.resonanceFocus * 0.14 - room3Timbre.damping * 0.08, 0.82, 1.34)
    : 1;

  const baseCutoffHz =
    (preset.cutoffBase + (cursorX / fieldWidth) * preset.cutoffSpan) *
    (1 + myceliumMod.filterBias) *
    myzelCutoffMul *
    room3CutoffMul *
    Math.pow(2, (timbre - 0.5) * (preset.timbreCutoffOctaves ?? 0));

  const nextWobble = input.wobble * 0.975;
  const nextWobblePhase = input.wobblePhase + 0.15 + nextWobble * 0.25;
  const wobbleSine = Math.sin(nextWobblePhase) * nextWobble;

  const vibratoAmt = clamp((droneVibrato || 0) + myceliumMod.vibratoBias, 0, 1);
  const vibratoMul = Math.pow(
    2,
    (Math.sin(timeSec * (preset.vibratoRateHz ?? 5) * Math.PI * 2) *
      (preset.vibratoCents ?? 50) *
      vibratoAmt) /
      1200
  );
  const targetFreqHz = (blendedFreqHz + wobbleSine * 4) * vibratoMul;
  const muted = droneVolume <= 5e-4;

  const cutoffHz = baseCutoffHz + wobbleSine * 800;
  const qValue = preset.qBase + timbre * preset.qSpan + (room3Timbre?.resonanceFocus ?? 0) * 0.9;
  const gainA = muted
    ? 1e-4
    : (preset.gainA + timbre * preset.gainASpan + wobbleSine * 0.015) *
      myzelGainMul *
      (1 + (room3Timbre?.bodyMix ?? 0) * 0.06);
  const oscBDetuneCents =
    overtoneCents + timbreCurve * preset.overtoneDriftCents + (room3Timbre?.inharmonicity ?? 0) * 22;
  const gainB = muted
    ? 1e-4
    : (preset.gainBBase + timbreCurve * preset.gainBProfile) *
      (1 + myzelGate * 0.08 + (room3Timbre?.partialGroups.formant ?? 0) * 0.04);

  return {
    baseFreqHz,
    targetFreqHz,
    cutoffHz,
    qValue,
    gainA,
    oscBDetuneCents,
    gainB,
    lfoFreqHz: preset.lfoBase + timbre * preset.lfoSpan,
    lfoGain: 2 + timbre * 10,
    nextWobble,
    nextWobblePhase,
    muted,
    formantWet: muted ? 0 : myceliumMod.formantWet
  };
}

// ---------------------------------------------------------------------------
// 3. Nomad Attractors & Particle Excitation
// ---------------------------------------------------------------------------

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface FieldAttractor extends Point2D {
  readonly weight: number;
}

export interface FieldAttractorInput {
  readonly active: boolean;
  readonly config: {
    readonly nomadAttractors: {
      readonly cursor?: boolean;
      readonly oscillatorBall?: boolean;
    };
  };
  readonly cursor: Point2D;
  readonly oscillatorBall?: Point2D | null;
}

export function resolveFieldAttractors(input: FieldAttractorInput): FieldAttractor[] {
  const { active, config, cursor, oscillatorBall } = input;
  if (!active) return [{ x: cursor.x, y: cursor.y, weight: 1 }];
  const list: FieldAttractor[] = [];
  if (config.nomadAttractors.cursor) {
    list.push({ x: cursor.x, y: cursor.y, weight: 1 });
  }
  if (config.nomadAttractors.oscillatorBall && oscillatorBall) {
    list.push({ x: oscillatorBall.x, y: oscillatorBall.y, weight: 1.2 });
  }
  return list;
}

export interface ParticleExcitationResult {
  readonly excitation: number;
  readonly volume: number;
}

export function computeParticleExcitation(
  agentVolume: number | undefined,
  waveGain: number,
  particleVolume: number
): ParticleExcitationResult {
  const excitation = (agentVolume ?? 1) * Math.pow(waveGain, 2.2);
  return {
    excitation,
    volume: particleVolume * excitation
  };
}

// ---------------------------------------------------------------------------
// 4. Wave & Impact-Ripple Motion, Display Radius Smoothing & Trail
// ---------------------------------------------------------------------------

export interface FieldWaveMutable {
  radius: number;
  prevRadius?: number;
  maxRadius: number;
  life: number;
}

export interface ImpactRippleMutable {
  radius: number;
  life: number;
}

/**
 * Advances and compacts a live wave array (`ripples` or `sectorPulses`) in-place without
 * allocating a replacement array.
 */
export function advanceWaveListInPlace<T extends FieldWaveMutable>(
  waves: T[],
  deltaRadius: number,
  minLife: number
): void {
  if (!waves.length) return;
  let writeIdx = 0;
  for (let i = 0; i < waves.length; i += 1) {
    const wave = waves[i];
    if (wave.life > minLife && wave.radius <= wave.maxRadius + 16) {
      const prev = wave.radius;
      wave.prevRadius = prev;
      wave.radius = Math.min(wave.maxRadius + 16, prev + deltaRadius);
      wave.life = Math.max(0, 1 - wave.radius / Math.max(1, wave.maxRadius));
      waves[writeIdx++] = wave;
    }
  }
  waves.length = writeIdx;
}

/**
 * Advances and compacts impact ripples in-place without allocation.
 */
export function advanceImpactRipplesInPlace<T extends ImpactRippleMutable>(
  impactRipples: T[],
  motionScale: number,
  physics: FieldAgentPhysicsConfig = FIELD_AGENT_PHYSICS
): void {
  if (!impactRipples.length) return;
  let writeIdx = 0;
  for (let i = 0; i < impactRipples.length; i += 1) {
    const ripple = impactRipples[i];
    if (ripple.life > physics.impactRippleMinLife && ripple.radius < physics.impactRippleMaxRadius) {
      ripple.radius += physics.impactRippleRadiusStep * motionScale;
      ripple.life -= physics.impactRippleLifeStep * motionScale;
      impactRipples[writeIdx++] = ripple;
    }
  }
  impactRipples.length = writeIdx;
}

export interface WaveDisplayRadiusInput {
  readonly rawFrameMs: number;
  readonly displayRadius: number | undefined;
  readonly previousTruthRadius: number;
  readonly truthRadius: number;
  readonly maxRadius: number;
  readonly baseWaveSpeed: number;
}

/**
 * Smoothly trails the true wave radius for visual presentation, capping lag at 54 px.
 */
export function computeWaveDisplayRadius(
  input: WaveDisplayRadiusInput,
  cfg: WaveDisplaySmoothingConfig = WAVE_DISPLAY_SMOOTHING
): number {
  const frameMs = clamp(finiteOr(input.rawFrameMs, cfg.nominalFrameMs), 0, 96);
  const current = clamp(
    finiteOr(input.displayRadius, input.previousTruthRadius),
    0,
    input.maxRadius + 16
  );
  const truth = clamp(input.truthRadius, 0, input.maxRadius + 16);
  if (truth <= current) return truth;

  const alpha = 1 - Math.pow(0.5, frameMs / cfg.presentationHalfLifeMs);
  const smoothed = current + (truth - current) * clamp(alpha, 0, 1);
  const catchupFrames = clamp(frameMs / cfg.nominalFrameMs, 1, cfg.maxCatchupFramesPerFrame);
  const maxStep = Math.max(
    input.baseWaveSpeed,
    input.baseWaveSpeed * catchupFrames + cfg.softLagPx * 0.06
  );
  let next = Math.min(truth, Math.min(smoothed, current + maxStep));
  if (truth - next > cfg.hardLagPx) {
    next = truth - cfg.hardLagPx;
  }
  return clamp(next, 0, input.maxRadius + 16);
}

/**
 * Computes the ghost trail ring radius between two display frames (returns null for steps < 5.5 px).
 */
export function computeWaveTrailRadius(
  prevRadius: number | null | undefined,
  currentRadius: number
): number | null {
  if (!Number.isFinite(prevRadius ?? NaN)) return null;
  const prev = prevRadius as number;
  const delta = currentRadius - prev;
  return delta < 5.5 ? null : prev + delta * 0.52;
}

export function resolveSectorDirectionAngleRad(direction: string): number {
  if (direction === 'right') return 0;
  if (direction === 'up') return -Math.PI / 2;
  if (direction === 'left') return Math.PI;
  return Math.PI / 2;
}

// ---------------------------------------------------------------------------
// 5. Canvas Backing-Store Sizing & Offscreen Grid Row Fingerprinting
// ---------------------------------------------------------------------------

export interface CanvasBackingSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Computes the capped backing-store pixel dimensions for the Live Room logical canvas
 * while preserving sharpness when CSS height stretches vertically (`UI-LIQUID-01`).
 */
export function computeLiveCanvasBackingSize(
  rectWidth: number,
  rectHeight: number,
  dpr: number,
  logicalWidth: number,
  logicalHeight: number
): CanvasBackingSize | null {
  if (!(rectWidth > 0)) return null;
  const safeDpr = dpr > 0 ? dpr : 1;
  const scaleX = Math.max(0.5, Math.min(1, (rectWidth * safeDpr) / logicalWidth));
  const width = Math.max(1, Math.round(logicalWidth * scaleX));
  const aspectDelta = Math.abs(rectHeight / Math.max(1, rectWidth) - logicalHeight / logicalWidth);
  const height =
    aspectDelta < 0.01 || !(rectHeight > 0)
      ? Math.max(1, Math.round((width * logicalHeight) / logicalWidth))
      : Math.max(
          1,
          Math.round(logicalHeight * Math.max(0.5, Math.min(2, (rectHeight * safeDpr) / logicalHeight)))
        );
  return { width, height };
}

export interface GridRowLike {
  readonly freq: number;
  readonly label?: string;
  readonly manualMuted?: boolean;
  readonly modeMuted?: boolean;
  readonly stepIndex?: number;
}

export interface BassGridRowLike {
  readonly freq: number;
  readonly muted?: boolean;
}

export function findClosestGridSnapFreq(
  rows: readonly GridRowLike[],
  cursorY: number,
  yOfFreq: (hz: number) => number,
  cursorSnapAll: boolean
): number | null {
  let bestFreq: number | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!cursorSnapAll && (row.manualMuted || row.modeMuted)) continue;
    const dist = Math.abs(yOfFreq(row.freq) - cursorY);
    if (dist < bestDist) {
      bestDist = dist;
      bestFreq = row.freq;
    }
  }
  return bestFreq;
}

export interface GridRowsFingerprint {
  readonly logicalH: number;
  readonly h1: number;
  readonly h2: number;
}

export function hashGridRows(
  rows: readonly GridRowLike[],
  yOfFreq: (hz: number) => number,
  ysOut: Float64Array,
  minHeight: number
): GridRowsFingerprint {
  let maxY = minHeight;
  let h1 = 2166136261;
  let h2 = 5381;
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const y = yOfFreq(row.freq);
    ysOut[i] = y;
    if (y + 20 > maxY) maxY = y + 20;
    const qy = Math.round(y * 4);
    const mBits =
      (row.manualMuted ? 1 : 0) |
      (row.modeMuted ? 2 : 0) |
      ((row.stepIndex !== undefined ? row.stepIndex + 1 : 0) << 2);
    const lbl = row.label || '';
    const ll = lbl.length;
    h1 = Math.imul(h1 ^ (qy + ((mBits << 16) | ll)), 16777619);
    h2 = ((h2 << 5) + h2 + qy + (ll ? lbl.charCodeAt(0) + lbl.charCodeAt(ll - 1) * 31 : 0)) | 0;
  }
  return {
    logicalH: Math.max(minHeight, Math.ceil(maxY)),
    h1,
    h2
  };
}

export interface BassGridRowsFingerprint {
  readonly count: number;
  readonly h1: number;
  readonly h2: number;
}

export function hashBassGridRows(
  rows: readonly BassGridRowLike[],
  yOfFreq: (hz: number) => number,
  fieldHeight: number
): BassGridRowsFingerprint {
  let h1 = 2166136261;
  let h2 = 5381;
  let count = 0;
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const by = yOfFreq(row.freq);
    if (!Number.isFinite(by) || by < 6 || by > fieldHeight - 6) continue;
    const qy = Math.round(by * 4);
    const mutedBit = row.muted ? 1 : 0;
    h1 = Math.imul(h1 ^ ((qy << 1) | mutedBit), 16777619);
    h2 = ((h2 << 5) + h2 + qy + mutedBit * 97) | 0;
    count += 1;
  }
  return { count, h1, h2 };
}
