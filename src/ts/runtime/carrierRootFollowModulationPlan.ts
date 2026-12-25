/**
 * TS-MOD-18: Carrier-Loop-Body Curve Math & Root-Follow Modulation Plan
 *
 * BDAR evolutionary recombination of:
 *   - Donor A (origin/reference/ts-400.2):
 *       src/features/l3lab/spectralForge/integral/carrierLoopBodyCurveMath.ts
 *       src/features/l3lab/spectralForge/integral/carrierLoopBodyRootFollowModulationPlan.ts
 *   - Functional carrier B (main):
 *       src/forge/editor/04_signal_atoms_and_bodies.js (`pK`, `el`, `Kf`)
 *       src/forge/editor/05_machine_and_carrier_projection.js (`fOe`, `$b`, `gOe`, `bOe`)
 *
 * Pure control-curve statistics (non-finite safe), windowed finite mean, and
 * Root-Follow modulation plan construction & readiness diagnostics.
 *
 * Zero DOM/window globals; compiled to `__XenTs_carrierRootFollowModulationPlan`.
 */

import type { AudioSeconds, FrequencyHz, SampleRateHz } from '../core/units';

export const CARRIER_LOOP_BODY_ROOT_FOLLOW_MODULATION_PLAN_VERSION =
  'carrier-loop-body-root-follow-modulation-plan-3.2.91.6.9.166' as const;

export interface Float32ArrayStats {
  length: number;
  min: number;
  max: number;
  mean: number;
  first: number;
  last: number;
  maxAbs: number;
  containsNonFinite: boolean;
}

export type CarrierLoopBodyRootFollowAnchorPolicy =
  | 'live-root-frequency-anchor'
  | 'source-base-frequency-reference';

export type CarrierLoopBodyRootFollowPitchApplication =
  | 'detune-cents-over-live-root'
  | 'detune-cents-over-source-base';

export type CarrierLoopBodyRootFollowGainApplication =
  | 'dynamic-fade-over-carrier-loop'
  | 'preview-only-amplitude-envelope';

export type CarrierLoopBodyRootFollowDensityApplication =
  | 'density-hint-only'
  | 'future-event-density-modulator';

export type CarrierLoopBodyRootFollowPhasePolicy =
  | 'loop-normalized-phase'
  | 'root-follow-entry-phase';

export type CarrierLoopBodyRootFollowModulationReadiness =
  | 'ready-for-shadow-root-follow-modulation'
  | 'curve-body-unsafe'
  | 'empty-or-invalid-curve-body';

export interface CarrierLoopBodyCurveSetLike {
  sourceIdentity: string;
  sourceKind: string;
  durationSec: AudioSeconds | number;
  controlSampleRate: SampleRateHz | number;
  baseHz: FrequencyHz | number;
  pitchDetuneCents: ArrayLike<number>;
  gainCurve: ArrayLike<number>;
  densityCurve: ArrayLike<number>;
  roughnessCurve: ArrayLike<number>;
  presenceCurve: ArrayLike<number>;
  loopSafe: boolean;
  modulationSafe: boolean;
  warnings: readonly unknown[];
}

export interface CarrierLoopBodyRootFollowModulationAxis {
  id: 'pitch-detune-cents' | 'gain' | 'density' | 'roughness' | 'presence';
  sourceCurve:
    | 'pitchDetuneCents'
    | 'gainCurve'
    | 'densityCurve'
    | 'roughnessCurve'
    | 'presenceCurve';
  target: string;
  application: string;
  mutableByLiveRootFollow: boolean;
}

export interface CarrierLoopBodyRootFollowModulationPlan {
  version: typeof CARRIER_LOOP_BODY_ROOT_FOLLOW_MODULATION_PLAN_VERSION;
  sourceIdentity: string;
  sourceKind: string;
  durationSec: AudioSeconds | number;
  controlSampleRate: SampleRateHz | number;
  baseHz: FrequencyHz | number;
  curveLength: number;
  anchorPolicy: CarrierLoopBodyRootFollowAnchorPolicy;
  pitchApplication: CarrierLoopBodyRootFollowPitchApplication;
  gainApplication: CarrierLoopBodyRootFollowGainApplication;
  densityApplication: CarrierLoopBodyRootFollowDensityApplication;
  phasePolicy: CarrierLoopBodyRootFollowPhasePolicy;
  rootFollowPitchMode: 'relative-detune-over-live-anchor';
  preservesPaintedCarrierPitchContour: boolean;
  preservesPaintedCarrierEnergyContour: boolean;
  keepsPitchUnquantized: boolean;
  allowsLiveRootFollowBaseModulation: boolean;
  renderReady: false;
  runtimeAttached: false;
  readiness: CarrierLoopBodyRootFollowModulationReadiness;
  warnings: unknown[];
  axes: CarrierLoopBodyRootFollowModulationAxis[];
  diagnostics: {
    pitchRangeCents: number;
    gainRange: number;
    densityRange: number;
    roughnessRange: number;
    presenceRange: number;
    loopSafe: boolean;
    modulationSafe: boolean;
  };
}

/** Legacy `pK`: control-rate sample count for a duration in seconds. */
export function computeControlSampleCount(durationSec: number, controlSampleRate: number): number {
  if (
    !Number.isFinite(durationSec) ||
    !Number.isFinite(controlSampleRate) ||
    durationSec <= 0 ||
    controlSampleRate <= 0
  ) {
    return 0;
  }
  return Math.max(1, Math.ceil(durationSec * controlSampleRate));
}

/** Legacy `el`: non-finite-safe summary statistics over a numeric control curve. */
export function safeFloat32ArrayStats(curve: ArrayLike<number>): Float32ArrayStats {
  const len = curve.length;
  if (!len) {
    return {
      length: 0,
      min: 0,
      max: 0,
      mean: 0,
      first: 0,
      last: 0,
      maxAbs: 0,
      containsNonFinite: false,
    };
  }
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let maxAbs = 0;
  let containsNonFinite = false;
  for (let i = 0; i < len; i += 1) {
    const v = curve[i]!;
    if (!Number.isFinite(v)) {
      containsNonFinite = true;
      continue;
    }
    min = Math.min(min, v);
    max = Math.max(max, v);
    sum += v;
    maxAbs = Math.max(maxAbs, Math.abs(v));
  }
  if (min === Infinity || max === -Infinity) {
    min = 0;
    max = 0;
  }
  const first = Number.isFinite(curve[0]) ? Number(curve[0]) : 0;
  const last = Number.isFinite(curve[len - 1]) ? Number(curve[len - 1]) : 0;
  return {
    length: len,
    min,
    max,
    mean: sum / len,
    first,
    last,
    maxAbs,
    containsNonFinite,
  };
}

/** Legacy `Kf`: mean of finite samples inside clamped `[startIndex, endIndex)`. */
export function meanFiniteWindow(
  curve: ArrayLike<number>,
  startIndex: number,
  endIndex: number
): number {
  const start = Math.max(0, Math.min(curve.length, startIndex));
  const end = Math.max(start, Math.min(curve.length, endIndex));
  if (end <= start) return 0;
  let sum = 0;
  let count = 0;
  for (let i = start; i < end; i += 1) {
    const v = curve[i]!;
    if (Number.isFinite(v)) {
      sum += v;
      count += 1;
    }
  }
  return count > 0 ? sum / count : 0;
}

/** Legacy `$b`: finite span `max - min` of a control curve. */
export function curveRange(curve: ArrayLike<number>): number {
  const stats = safeFloat32ArrayStats(curve);
  return Number.isFinite(stats.max - stats.min) ? stats.max - stats.min : 0;
}

/** Legacy `gOe`: readiness state of a CarrierLoopBody curve set for Root-Follow modulation. */
export function resolveCarrierLoopBodyModulationReadiness(
  body: CarrierLoopBodyCurveSetLike
): CarrierLoopBodyRootFollowModulationReadiness {
  if (body.durationSec <= 0 || body.controlSampleRate <= 0 || body.pitchDetuneCents.length <= 0) {
    return 'empty-or-invalid-curve-body';
  }
  return body.modulationSafe ? 'ready-for-shadow-root-follow-modulation' : 'curve-body-unsafe';
}

/** Legacy `bOe`: builds the shadow Root-Follow modulation plan & axis diagnostics. */
export function buildCarrierLoopBodyRootFollowModulationPlan(
  body: CarrierLoopBodyCurveSetLike
): CarrierLoopBodyRootFollowModulationPlan {
  const readiness = resolveCarrierLoopBodyModulationReadiness(body);
  return {
    version: CARRIER_LOOP_BODY_ROOT_FOLLOW_MODULATION_PLAN_VERSION,
    sourceIdentity: body.sourceIdentity,
    sourceKind: body.sourceKind,
    durationSec: body.durationSec,
    controlSampleRate: body.controlSampleRate,
    baseHz: body.baseHz,
    curveLength: body.pitchDetuneCents.length,
    anchorPolicy: 'live-root-frequency-anchor',
    pitchApplication: 'detune-cents-over-live-root',
    gainApplication: 'dynamic-fade-over-carrier-loop',
    densityApplication: 'density-hint-only',
    phasePolicy: 'loop-normalized-phase',
    rootFollowPitchMode: 'relative-detune-over-live-anchor',
    preservesPaintedCarrierPitchContour: body.pitchDetuneCents.length > 0,
    preservesPaintedCarrierEnergyContour: body.gainCurve.length === body.pitchDetuneCents.length,
    keepsPitchUnquantized: true,
    allowsLiveRootFollowBaseModulation: true,
    renderReady: false,
    runtimeAttached: false,
    readiness,
    warnings: [...body.warnings],
    axes: [
      {
        id: 'pitch-detune-cents',
        sourceCurve: 'pitchDetuneCents',
        target: 'RootFollow live anchor detune',
        application:
          'Apply the painted Carrier contour as relative cents over the current Root Follow base/root frequency.',
        mutableByLiveRootFollow: true,
      },
      {
        id: 'gain',
        sourceCurve: 'gainCurve',
        target: 'RootFollow dynamic-fade',
        application:
          'Apply the painted Carrier energy contour as a loop-synchronous amplitude/dynamic body.',
        mutableByLiveRootFollow: false,
      },
      {
        id: 'density',
        sourceCurve: 'densityCurve',
        target: 'future RootFollow event-density/orchestration hint',
        application: 'Keep density as a non-rendering hint until a safe runtime adapter exists.',
        mutableByLiveRootFollow: false,
      },
      {
        id: 'roughness',
        sourceCurve: 'roughnessCurve',
        target: 'future timbre/roughness modulation hint',
        application: 'Keep roughness as a non-rendering hint until a safe timbre adapter exists.',
        mutableByLiveRootFollow: false,
      },
      {
        id: 'presence',
        sourceCurve: 'presenceCurve',
        target: 'future RootFollow focus/presence modulation hint',
        application:
          'Keep presence as a non-rendering focus hint until a safe runtime adapter exists.',
        mutableByLiveRootFollow: false,
      },
    ],
    diagnostics: {
      pitchRangeCents: curveRange(body.pitchDetuneCents),
      gainRange: curveRange(body.gainCurve),
      densityRange: curveRange(body.densityCurve),
      roughnessRange: curveRange(body.roughnessCurve),
      presenceRange: curveRange(body.presenceCurve),
      loopSafe: body.loopSafe,
      modulationSafe: body.modulationSafe,
    },
  };
}

export function isCarrierLoopBodyRootFollowModulationPlanReady(
  plan: CarrierLoopBodyRootFollowModulationPlan | null | undefined
): boolean {
  return (
    !!plan &&
    plan.readiness === 'ready-for-shadow-root-follow-modulation' &&
    plan.keepsPitchUnquantized &&
    plan.allowsLiveRootFollowBaseModulation &&
    !plan.runtimeAttached &&
    !plan.renderReady
  );
}
