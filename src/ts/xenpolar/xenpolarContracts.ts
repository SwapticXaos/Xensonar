/* XENPOLAR-TS-01: Semantic unit types, microtonal geometry invariants, and runtime
   validators for the XenSonar XenPolar / Variante Room (js-020d-xen-room-xenpolar).
   Imports shared physical units from ../core/units (BDAR-D1).
   Compiled by tools/ts_module.cjs into __XenTs_xenpolarContracts (also published as
   globalThis.__XenPolarContracts). Zone: COLD/WARM (zero audio-thread allocations). */

import type {
  AudioSeconds,
  Cents,
  FrequencyHz,
  NormalizedUnit,
  PitchRatio,
  TempoBpm,
  XenBranded,
} from '../core/units';

export type { AudioSeconds, Cents, FrequencyHz, NormalizedUnit, PitchRatio, TempoBpm };

export type PolarStepIndex = XenBranded<number, 'polarStepIndex'>;
export type PolarCanvasX = XenBranded<number, 'polarCanvasX'>;
export type PolarCanvasY = XenBranded<number, 'polarCanvasY'>;
export type PolarAgentId = XenBranded<number, 'polarAgentId'>;

export type PolarTuningId = 'ji' | '12edo' | '19edo' | '31edo' | 'bp';
export type PolarModeId =
  | 'chromatic'
  | 'ionian'
  | 'dorian'
  | 'ukr_dorian'
  | 'phrygian'
  | 'lydian'
  | 'mixolydian'
  | 'aeolian'
  | 'locrian'
  | 'bp_lambda'
  | 'bp_major'
  | 'bp_minor';
export type PolarFalloffKind = 'abrupt' | 'linear' | 'bell' | 'late' | 'exp';
export type PolarPerspective = 'natural' | 'linear';
export type PolarPulseMode = 'line' | 'ring';

export const XENPOLAR_CONTRACTS_VERSION = 'xenpolar-contracts-v1';
export const XENPOLAR_WIDTH = 1100;
export const XENPOLAR_HEIGHT = 580;
export const XENPOLAR_BP_STEPS = 13;
export const XENPOLAR_BP_BASE = 3;
export const XENPOLAR_MIN_VISIBLE_HZ = 55 as FrequencyHz;
export const XENPOLAR_MAX_VISIBLE_HZ = 1760 as FrequencyHz;
export const XENPOLAR_MIN_DENSITY = 8;
export const XENPOLAR_MAX_DENSITY = 48;

export const XENPOLAR_TUNINGS: readonly PolarTuningId[] = ['ji', '12edo', '19edo', '31edo', 'bp'];
export const XENPOLAR_MODES: readonly PolarModeId[] = [
  'chromatic',
  'ionian',
  'dorian',
  'ukr_dorian',
  'phrygian',
  'lydian',
  'mixolydian',
  'aeolian',
  'locrian',
  'bp_lambda',
  'bp_major',
  'bp_minor',
];
export const XENPOLAR_FALLOFFS: readonly PolarFalloffKind[] = [
  'abrupt',
  'linear',
  'bell',
  'late',
  'exp',
];
export const XENPOLAR_PERSPECTIVES: readonly PolarPerspective[] = ['natural', 'linear'];

const TUNING_SET = new Set<string>(XENPOLAR_TUNINGS);
const MODE_SET = new Set<string>(XENPOLAR_MODES);
const FALLOFF_SET = new Set<string>(XENPOLAR_FALLOFFS);
const PERSPECTIVE_SET = new Set<string>(XENPOLAR_PERSPECTIVES);

const isFin = Number.isFinite;
const clamp = (v: number, lo: number, hi: number, fb: number): number => {
  const f = isFin(fb) ? Math.max(lo, Math.min(hi, fb)) : lo;
  return isFin(v) ? Math.max(lo, Math.min(hi, v)) : f;
};

export const asFrequencyHz = (v: number, fb = 220): FrequencyHz =>
  (isFin(v) && v > 0 ? v : isFin(fb) && fb > 0 ? fb : 220) as FrequencyHz;
export const asCents = (v: number, fb = 0): Cents => (isFin(v) ? v : isFin(fb) ? fb : 0) as Cents;
export const asPitchRatio = (v: number, fb = 1): PitchRatio =>
  (isFin(v) && v > 0 ? v : isFin(fb) && fb > 0 ? fb : 1) as PitchRatio;
export const asAudioSeconds = (v: number, fb = 0): AudioSeconds =>
  (isFin(v) ? Math.max(0, v) : Math.max(0, fb)) as AudioSeconds;
export const asTempoBpm = (v: number, fb = 104): TempoBpm => clamp(v, 20, 360, fb) as TempoBpm;
export const asNormalizedUnit = (v: number): NormalizedUnit => clamp(v, 0, 1, 0) as NormalizedUnit;
export const asPolarStepIndex = (v: number): PolarStepIndex =>
  (isFin(v) ? Math.trunc(v) : 0) as PolarStepIndex;
export const asPolarCanvasX = (v: number): PolarCanvasX =>
  clamp(v, 0, XENPOLAR_WIDTH, XENPOLAR_WIDTH * 0.5) as PolarCanvasX;
export const asPolarCanvasY = (v: number): PolarCanvasY =>
  clamp(v, 0, XENPOLAR_HEIGHT, XENPOLAR_HEIGHT * 0.5) as PolarCanvasY;
export const asPolarAgentId = (v: number): PolarAgentId =>
  (isFin(v) ? Math.max(0, Math.trunc(v)) : 0) as PolarAgentId;

export const getStepsPerOctave = (tuning: PolarTuningId): number => {
  if (tuning === '19edo') return 19;
  if (tuning === '31edo') return 31;
  if (tuning === 'bp') return XENPOLAR_BP_STEPS;
  return 12;
};

export const getVisibleOctaves = (tuning: PolarTuningId): number => (tuning === 'bp' ? 3 : 4);

export const yFromVisibleFrequency = (freq: FrequencyHz): PolarCanvasY => {
  const n = (freq - XENPOLAR_MIN_VISIBLE_HZ) / (XENPOLAR_MAX_VISIBLE_HZ - XENPOLAR_MIN_VISIBLE_HZ);
  return clamp((1 - n) * XENPOLAR_HEIGHT, 0, XENPOLAR_HEIGHT, XENPOLAR_HEIGHT * 0.5) as PolarCanvasY;
};

export const visibleFrequencyFromY = (y: PolarCanvasY): FrequencyHz => {
  const n = 1 - clamp(y, 0, XENPOLAR_HEIGHT, XENPOLAR_HEIGHT * 0.5) / XENPOLAR_HEIGHT;
  return (XENPOLAR_MIN_VISIBLE_HZ +
    n * (XENPOLAR_MAX_VISIBLE_HZ - XENPOLAR_MIN_VISIBLE_HZ)) as FrequencyHz;
};

export const quantizeAudioTime = (
  audioTime: AudioSeconds,
  bpm: TempoBpm,
  quantizeOn: boolean
): AudioSeconds => {
  if (!quantizeOn || !isFin(audioTime)) return asAudioSeconds(audioTime);
  const safeBpm = asTempoBpm(bpm, 104);
  const grid = 60 / safeBpm / 4;
  return (Math.ceil(Math.max(0, audioTime) / grid) * grid) as AudioSeconds;
};

export const evaluateFalloff = (
  kind: PolarFalloffKind,
  normalized: NormalizedUnit
): NormalizedUnit => {
  const t = clamp(normalized, 0, 1, 0);
  if (kind === 'abrupt') return (t > 0.82 ? 1 : 0) as NormalizedUnit;
  if (kind === 'linear') return t as NormalizedUnit;
  if (kind === 'bell') {
    const x = (t - 0.5) / 0.28;
    return Math.exp(-(x * x)) as NormalizedUnit;
  }
  if (kind === 'late') return Math.pow(t, 3.2) as NormalizedUnit;
  return (1 - Math.exp(-4 * t)) as NormalizedUnit;
};

export interface ValidationResult {
  readonly ok: boolean;
  readonly reason?: string;
}

export interface PolarParamsContract {
  readonly tuning: PolarTuningId;
  readonly mode: PolarModeId;
  readonly tonicHz: FrequencyHz;
  readonly masterVolume: NormalizedUnit;
  readonly quantizeOn: boolean;
  readonly quantizeBpm: TempoBpm;
  readonly density: number;
  readonly rippleFalloff: PolarFalloffKind;
  readonly gridPerspective: PolarPerspective;
  readonly echoFeedback?: NormalizedUnit;
  readonly echoMix?: NormalizedUnit;
}

export interface PolarGridLineContract {
  readonly id: string;
  readonly label: string;
  readonly freq: FrequencyHz;
  readonly y: PolarCanvasY;
  readonly stepIndex: PolarStepIndex;
  readonly muted: boolean;
  readonly offset: number;
}

export interface PolarAgentContract {
  readonly id: PolarAgentId;
  readonly step: PolarStepIndex;
  readonly ratio: PitchRatio;
  readonly cents: Cents;
  readonly x: PolarCanvasX;
  readonly y: PolarCanvasY;
  readonly energy: NormalizedUnit;
  readonly enabled: boolean;
}

export function validatePolarParams(params: unknown): ValidationResult {
  if (!params || typeof params !== 'object') return { ok: false, reason: 'params must be an object' };
  const p = params as Record<string, unknown>;
  if (typeof p.tuning !== 'string' || !TUNING_SET.has(p.tuning))
    return { ok: false, reason: 'invalid tuning id' };
  if (typeof p.mode !== 'string' || !MODE_SET.has(p.mode))
    return { ok: false, reason: 'invalid mode id' };
  const tonic = Number(p.tonicHz);
  if (!isFin(tonic) || tonic < 20 || tonic > 4000)
    return { ok: false, reason: 'tonicHz must be finite in [20, 4000]' };
  const vol = Number(p.masterVolume);
  if (!isFin(vol) || vol < 0 || vol > 1.5)
    return { ok: false, reason: 'masterVolume must be finite in [0, 1.5]' };
  const bpm = Number(p.quantizeBpm);
  if (!isFin(bpm) || bpm < 20 || bpm > 360)
    return { ok: false, reason: 'quantizeBpm must be finite in [20, 360]' };
  const density = Number(p.density);
  if (!isFin(density) || density < XENPOLAR_MIN_DENSITY || density > XENPOLAR_MAX_DENSITY)
    return { ok: false, reason: 'density must be in [8, 48]' };
  if (typeof p.rippleFalloff !== 'string' || !FALLOFF_SET.has(p.rippleFalloff))
    return { ok: false, reason: 'invalid rippleFalloff kind' };
  if (typeof p.gridPerspective !== 'string' || !PERSPECTIVE_SET.has(p.gridPerspective))
    return { ok: false, reason: 'invalid gridPerspective' };
  if (p.echoFeedback !== undefined) {
    const fb = Number(p.echoFeedback);
    if (!isFin(fb) || fb < 0 || fb > 0.98)
      return { ok: false, reason: 'echoFeedback must be in [0, 0.98]' };
  }
  if (p.echoMix !== undefined) {
    const mx = Number(p.echoMix);
    if (!isFin(mx) || mx < 0 || mx > 1) return { ok: false, reason: 'echoMix must be in [0, 1]' };
  }
  return { ok: true };
}

export function validatePolarGridLine(line: unknown): ValidationResult {
  if (!line || typeof line !== 'object') return { ok: false, reason: 'gridLine must be an object' };
  const l = line as Record<string, unknown>;
  if (typeof l.id !== 'string' || !l.id.trim()) return { ok: false, reason: 'gridLine.id required' };
  const freq = Number(l.freq);
  if (!isFin(freq) || freq < XENPOLAR_MIN_VISIBLE_HZ || freq > XENPOLAR_MAX_VISIBLE_HZ)
    return { ok: false, reason: 'gridLine.freq out of visible bounds [55, 1760]' };
  const y = Number(l.y);
  if (!isFin(y) || y < 0 || y > XENPOLAR_HEIGHT)
    return { ok: false, reason: 'gridLine.y out of canvas bounds [0, 580]' };
  if (!isFin(Number(l.stepIndex))) return { ok: false, reason: 'gridLine.stepIndex must be finite' };
  if (!isFin(Number(l.offset))) return { ok: false, reason: 'gridLine.offset must be finite' };
  return { ok: true };
}

export function validatePolarAgent(agent: unknown): ValidationResult {
  if (!agent || typeof agent !== 'object') return { ok: false, reason: 'agent must be an object' };
  const a = agent as Record<string, unknown>;
  if (!isFin(Number(a.id))) return { ok: false, reason: 'agent.id must be finite' };
  if (!isFin(Number(a.step))) return { ok: false, reason: 'agent.step must be finite' };
  const ratio = Number(a.ratio);
  if (!isFin(ratio) || ratio <= 0) return { ok: false, reason: 'agent.ratio must be > 0' };
  if (!isFin(Number(a.cents))) return { ok: false, reason: 'agent.cents must be finite' };
  if (!isFin(Number(a.x)) || !isFin(Number(a.y)))
    return { ok: false, reason: 'agent coordinates must be finite' };
  const energy = Number(a.energy);
  if (!isFin(energy) || energy < 0 || energy > 4)
    return { ok: false, reason: 'agent.energy must be finite in [0, 4]' };
  return { ok: true };
}

export const XENPOLAR_CONTRACTS_API = Object.freeze({
  version: XENPOLAR_CONTRACTS_VERSION,
  XENPOLAR_WIDTH,
  XENPOLAR_HEIGHT,
  XENPOLAR_BP_STEPS,
  XENPOLAR_BP_BASE,
  XENPOLAR_MIN_VISIBLE_HZ,
  XENPOLAR_MAX_VISIBLE_HZ,
  XENPOLAR_MIN_DENSITY,
  XENPOLAR_MAX_DENSITY,
  XENPOLAR_TUNINGS,
  XENPOLAR_MODES,
  XENPOLAR_FALLOFFS,
  XENPOLAR_PERSPECTIVES,
  asFrequencyHz,
  asCents,
  asPitchRatio,
  asAudioSeconds,
  asTempoBpm,
  asNormalizedUnit,
  asPolarStepIndex,
  asPolarCanvasX,
  asPolarCanvasY,
  asPolarAgentId,
  getStepsPerOctave,
  getVisibleOctaves,
  yFromVisibleFrequency,
  visibleFrequencyFromY,
  quantizeAudioTime,
  evaluateFalloff,
  validatePolarParams,
  validatePolarGridLine,
  validatePolarAgent,
});

(globalThis as Record<string, unknown>).__XenPolarContracts = XENPOLAR_CONTRACTS_API;
