/* PSYLAB-TS-01: Semantic unit types, runtime validators, and explicit subsystem
   contracts for the XenSonar Psy Lab (Room IV / AudioWorklet xen-psylab-v1).
   Compiled by tools/ts_module.cjs into __XenTs_psylabContracts (also published as
   globalThis.__XenPsyLabContracts). Zone: COLD/WARM (zero audio-thread allocations). */

declare const __psyUnitBrand: unique symbol;

export type FrequencyHz = number & { readonly [__psyUnitBrand]: 'frequencyHz' };
export type Cents = number & { readonly [__psyUnitBrand]: 'cents' };
export type AudioSeconds = number & { readonly [__psyUnitBrand]: 'seconds' };
export type Milliseconds = number & { readonly [__psyUnitBrand]: 'milliseconds' };
export type NormalizedUnit = number & { readonly [__psyUnitBrand]: 'normalized01' };
export type BipolarUnit = number & { readonly [__psyUnitBrand]: 'bipolar11' };
export type MidiVelocity = number & { readonly [__psyUnitBrand]: 'midiVelocity' };
export type TempoBpm = number & { readonly [__psyUnitBrand]: 'tempoBpm' };
export type SampleRateHz = number & { readonly [__psyUnitBrand]: 'sampleRateHz' };
export type PsyParamIndex = number & { readonly [__psyUnitBrand]: 'psyParamIndex' };
export type PsyPatchId = string & { readonly [__psyUnitBrand]: 'psyPatchId' };

export const PSY_PARAM_COUNT = 56;
export const PSY_MAX_VOICES = 6;
export const PSY_MAX_RESONATORS = 8;
export const PSY_STORE_KEY = 'xensonar.psylab.instruments.v1';
export const PSY_FORMAT = 'xensonar.psylab';
export const PSY_VERSION = 1;
export const PSY_CONTRACTS_VERSION = 'psylab-contracts-v1';

const isFin = Number.isFinite;
const clamp = (v: number, lo: number, hi: number, fb: number): number => {
  const f = isFin(fb) ? Math.max(lo, Math.min(hi, fb)) : lo;
  return isFin(v) ? Math.max(lo, Math.min(hi, v)) : f;
};
const inRange = (v: unknown, lo: number, hi: number): boolean => {
  const n = Number(v);
  return isFin(n) && n >= lo && n <= hi;
};

export const asFrequencyHz = (v: number, fb = 220): FrequencyHz =>
  (isFin(v) && v > 0 ? v : isFin(fb) && fb > 0 ? fb : 220) as FrequencyHz;
export const asCents = (v: number, fb = 0): Cents =>
  (isFin(v) ? v : isFin(fb) ? fb : 0) as Cents;
export const asAudioSeconds = (v: number, fb = 0): AudioSeconds =>
  (isFin(v) ? Math.max(0, v) : Math.max(0, fb)) as AudioSeconds;
export const asMilliseconds = (v: number, fb = 0): Milliseconds =>
  (isFin(v) ? Math.max(0, v) : Math.max(0, fb)) as Milliseconds;
export const asNormalizedUnit = (v: number): NormalizedUnit => clamp(v, 0, 1, 0) as NormalizedUnit;
export const asBipolarUnit = (v: number): BipolarUnit => clamp(v, -1, 1, 0) as BipolarUnit;
export const asMidiVelocity = (v: number, fb = 0.8): MidiVelocity => clamp(v, 0, 1, fb) as MidiVelocity;
export const asTempoBpm = (v: number, fb = 108): TempoBpm => clamp(v, 20, 400, fb) as TempoBpm;
export const asSampleRateHz = (v: number, fb = 48000): SampleRateHz => {
  const f = isFin(fb) && fb >= 8000 && fb <= 384000 ? fb : 48000;
  return (isFin(v) && v >= 8000 && v <= 384000 ? v : f) as SampleRateHz;
};
export const asPsyParamIndex = (i: number): PsyParamIndex =>
  (isFin(i) ? Math.max(0, Math.min(PSY_PARAM_COUNT - 1, Math.floor(i))) : 0) as PsyParamIndex;
export const asPsyPatchId = (id: string): PsyPatchId =>
  ((typeof id === 'string' && id.trim()) || 'factory:Liquid Bell') as PsyPatchId;

export const centsToRatio = (cents: Cents): number => Math.pow(2, (isFin(cents) ? cents : 0) / 1200);
export const ratioToCents = (ratio: number): Cents =>
  (!isFin(ratio) || ratio <= 0 ? 0 : 1200 * Math.log2(ratio)) as Cents;
export const msToSeconds = (ms: Milliseconds): AudioSeconds =>
  ((isFin(ms) ? Math.max(0, ms) : 0) * 0.001) as AudioSeconds;
export const secondsToMs = (sec: AudioSeconds): Milliseconds =>
  ((isFin(sec) ? Math.max(0, sec) : 0) * 1000) as Milliseconds;
export const clampGateDurationMs = (ms: Milliseconds): Milliseconds =>
  clamp(ms, 35, 2500, 180) as Milliseconds;

export interface PsyValidationResult {
  readonly ok: boolean;
  readonly reason: string | null;
}

export interface PsyRangeBounds {
  readonly lo: readonly number[];
  readonly hi: readonly number[];
}

export interface PsyVoiceTrigger {
  readonly lane: string;
  readonly keyId: string;
  readonly patchId: PsyPatchId;
  readonly hz: FrequencyHz;
  readonly velocity: MidiVelocity;
  readonly macro?: NormalizedUnit;
}

export interface PsyBounceRequest {
  readonly durationSec: AudioSeconds;
  readonly sampleRate: SampleRateHz;
  readonly params: readonly number[];
  readonly resonatorsHz: readonly FrequencyHz[];
}

const OK: PsyValidationResult = Object.freeze({ ok: true, reason: null });
const fail = (reason: string): PsyValidationResult => Object.freeze({ ok: false, reason });
const nonEmpty = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;

export function validatePsyParamArray(params: unknown, ranges?: PsyRangeBounds): PsyValidationResult {
  if (!Array.isArray(params) || params.length !== PSY_PARAM_COUNT) {
    return fail(`params must have length ${PSY_PARAM_COUNT}`);
  }
  for (let i = 0; i < PSY_PARAM_COUNT; i++) {
    const v = params[i];
    if (typeof v !== 'number' || !isFin(v)) return fail(`param[${i}] non-finite`);
    if (ranges && i < ranges.lo.length && i < ranges.hi.length) {
      if (v < ranges.lo[i] - 1e-9 || v > ranges.hi[i] + 1e-9) {
        return fail(`param[${i}] out of bounds`);
      }
    }
  }
  return OK;
}

export function validatePsyPatch(patch: unknown, ranges?: PsyRangeBounds): PsyValidationResult {
  if (!patch || typeof patch !== 'object') return fail('patch must be object');
  const p = patch as Record<string, unknown>;
  if (!nonEmpty(p.id) || !nonEmpty(p.name)) return fail('patch requires id and name');
  return validatePsyParamArray(p.params, ranges);
}

export function validatePsyMetroConfig(metro: unknown): PsyValidationResult {
  if (!metro || typeof metro !== 'object') return fail('metro must be object');
  const m = metro as Record<string, unknown>;
  if (!inRange(m.bpm, 20, 400)) return fail('metro bpm out of [20,400]');
  if (!inRange(m.beats, 0.5, 64)) return fail('metro beats out of [0.5,64]');
  if (!inRange(m.vol, 0, 1)) return fail('metro vol out of [0,1]');
  return OK;
}

export function validatePsyVoiceTrigger(trigger: unknown): PsyValidationResult {
  if (!trigger || typeof trigger !== 'object') return fail('trigger must be object');
  const t = trigger as Record<string, unknown>;
  if (!nonEmpty(t.lane) || !nonEmpty(t.keyId)) return fail('trigger requires lane and keyId');
  const hz = Number(t.hz);
  if (!isFin(hz) || hz <= 0 || hz > 24000) return fail('trigger hz out of (0,24000]');
  if (!inRange(t.velocity, 0, 1)) return fail('trigger velocity out of [0,1]');
  if (t.macro !== undefined && !inRange(t.macro, 0, 1)) return fail('trigger macro out of [0,1]');
  return OK;
}

export function validatePsyBounceRequest(req: unknown): PsyValidationResult {
  if (!req || typeof req !== 'object') return fail('bounce must be object');
  const r = req as Record<string, unknown>;
  if (!inRange(r.durationSec, 0.5, 120)) return fail('bounce durationSec out of [0.5,120]');
  if (!inRange(r.sampleRate, 8000, 384000)) return fail('bounce sampleRate out of [8000,384000]');
  const pv = validatePsyParamArray(r.params);
  if (!pv.ok) return pv;
  if (!Array.isArray(r.resonatorsHz) || !r.resonatorsHz.length || r.resonatorsHz.length > PSY_MAX_RESONATORS) {
    return fail(`bounce resonatorsHz requires 1..${PSY_MAX_RESONATORS} entries`);
  }
  for (let i = 0; i < r.resonatorsHz.length; i++) {
    const hz = Number(r.resonatorsHz[i]);
    if (!isFin(hz) || hz <= 0) return fail(`resonator[${i}] <= 0`);
  }
  return OK;
}

const api = Object.freeze({
  version: PSY_CONTRACTS_VERSION,
  PSY_PARAM_COUNT,
  PSY_MAX_VOICES,
  PSY_MAX_RESONATORS,
  PSY_STORE_KEY,
  PSY_FORMAT,
  PSY_VERSION,
  asFrequencyHz,
  asCents,
  asAudioSeconds,
  asMilliseconds,
  asNormalizedUnit,
  asBipolarUnit,
  asMidiVelocity,
  asTempoBpm,
  asSampleRateHz,
  asPsyParamIndex,
  asPsyPatchId,
  centsToRatio,
  ratioToCents,
  msToSeconds,
  secondsToMs,
  clampGateDurationMs,
  validatePsyParamArray,
  validatePsyPatch,
  validatePsyMetroConfig,
  validatePsyVoiceTrigger,
  validatePsyBounceRequest,
});

if (typeof globalThis !== 'undefined') {
  (globalThis as Record<string, unknown>).__XenPsyLabContracts = api;
}

export default api;
