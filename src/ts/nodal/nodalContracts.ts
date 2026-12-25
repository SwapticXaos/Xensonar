/* NODAL-TS-01: Semantic unit types, modal/Scala pitch math, and explicit boundary
   validators for XenSonar Nodal Center & Myzel (Room III / AudioWorklet
   xensonar-nodal-instrument-v1, admission gate, resident tuning, and Scala grids).
   Zone: COLD/WARM (zero audio-thread allocations). */

declare const __nodalUnitBrand: unique symbol;

export type FrequencyHz = number & { readonly [__nodalUnitBrand]: 'frequencyHz' };
export type Cents = number & { readonly [__nodalUnitBrand]: 'cents' };
export type PitchRatio = number & { readonly [__nodalUnitBrand]: 'pitchRatio' };
export type AudioSeconds = number & { readonly [__nodalUnitBrand]: 'audioSeconds' };
export type SampleRateHz = number & { readonly [__nodalUnitBrand]: 'sampleRateHz' };
export type NormalizedUnit = number & { readonly [__nodalUnitBrand]: 'normalized01' };
export type BipolarUnit = number & { readonly [__nodalUnitBrand]: 'bipolar11' };
export type DspCostUnits = number & { readonly [__nodalUnitBrand]: 'dspCostUnits' };
export type NodeId = string & { readonly [__nodalUnitBrand]: 'nodeId' };

export const NODAL_CONTRACTS_VERSION = 'nodal-contracts-v1';
export const NODAL_WORKLET_NAME = 'xensonar-nodal-instrument-v1';
export const NODAL_MIN_HZ = 20;
export const NODAL_MAX_HZ = 20000;
export const NODAL_MAX_NODES = 64;
export const NODAL_MAX_VOICES = 32;
export const NODAL_MIN_PERIOD_CENTS = 50;
export const NODAL_MAX_PERIOD_CENTS = 4800;

const isFin = Number.isFinite;
const clamp = (v: number, lo: number, hi: number, fb: number): number =>
  isFin(v) ? Math.max(lo, Math.min(hi, v)) : fb;
const inRange = (v: unknown, lo: number, hi: number): boolean => {
  const n = Number(v);
  return isFin(n) && n >= lo && n <= hi;
};
const nonEmpty = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;

export const asFrequencyHz = (v: number, fb = 220): FrequencyHz =>
  clamp(v, NODAL_MIN_HZ, NODAL_MAX_HZ, fb) as FrequencyHz;
export const asCents = (v: number, fb = 0): Cents => (isFin(v) ? v : fb) as Cents;
export const asPitchRatio = (v: number): PitchRatio =>
  (isFin(v) && v > 0 ? v : 1) as PitchRatio;
export const asAudioSeconds = (v: number): AudioSeconds =>
  (isFin(v) ? Math.max(0, v) : 0) as AudioSeconds;
export const asSampleRateHz = (v: number, fb = 48000): SampleRateHz => {
  const f = isFin(fb) && fb >= 8000 && fb <= 384000 ? fb : 48000;
  return (isFin(v) && v >= 8000 && v <= 384000 ? v : f) as SampleRateHz;
};
export const asNormalizedUnit = (v: number): NormalizedUnit => clamp(v, 0, 1, 0) as NormalizedUnit;
export const asBipolarUnit = (v: number): BipolarUnit => clamp(v, -1, 1, 0) as BipolarUnit;
export const asDspCostUnits = (v: number): DspCostUnits =>
  (isFin(v) && v > 0 ? v : 1) as DspCostUnits;
export const asNodeId = (id: string): NodeId => (nonEmpty(id) ? id.trim() : 'node-0') as NodeId;

export const centsToRatio = (cents: Cents): PitchRatio =>
  Math.pow(2, (isFin(cents) ? cents : 0) / 1200) as PitchRatio;

export const ratioToCents = (ratio: PitchRatio): Cents =>
  (!isFin(ratio) || ratio <= 0 ? 0 : 1200 * Math.log2(ratio)) as Cents;

export const modalFrequencyHz = (rootHz: FrequencyHz, partialRatio: PitchRatio): FrequencyHz =>
  clamp(rootHz * (isFin(partialRatio) && partialRatio > 0 ? partialRatio : 1), NODAL_MIN_HZ, NODAL_MAX_HZ, 220) as FrequencyHz;

/** Wraps cents into [0, periodCents) supporting non-octave periods (e.g. Bohlen-Pierce tritave 3/1). */
export const periodWrapCents = (cents: Cents, periodCents: Cents): Cents => {
  const p = clamp(periodCents, NODAL_MIN_PERIOD_CENTS, NODAL_MAX_PERIOD_CENTS, 1200);
  const c = isFin(cents) ? cents : 0;
  return (((c % p) + p) % p) as Cents;
};

export interface NodalValidationResult {
  readonly ok: boolean;
  readonly reason: string | null;
}

const OK: NodalValidationResult = Object.freeze({ ok: true, reason: null });
const fail = (reason: string): NodalValidationResult => Object.freeze({ ok: false, reason });

/** Validates admission-gate inputs matching createNodalAdmissionGate() in 04b_live_player_and_admission.js. */
export function validateNodalAdmissionRequest(req: unknown): NodalValidationResult {
  if (!req || typeof req !== 'object') return fail('admission req must be object');
  const r = req as Record<string, unknown>;
  const av = Number(r.activeVoices);
  const mv = Number(r.maxVoices);
  const ac = Number(r.activeCost);
  const mc = Number(r.maxCost);
  const cost = Number(r.cost);
  if (!isFin(av) || av < 0 || !isFin(mv) || mv < 1) return fail('invalid voice counts');
  if (!isFin(ac) || ac < 0 || !isFin(mc) || mc <= 0) return fail('invalid cost bounds');
  if (!isFin(cost) || cost <= 0) return fail('cost must be > 0');
  if (av >= mv || ac + cost > mc + 1e-9) return fail('dsp-budget');
  return OK;
}

export function validateNodalNodeSpec(node: unknown): NodalValidationResult {
  if (!node || typeof node !== 'object') return fail('node must be object');
  const n = node as Record<string, unknown>;
  if (!inRange(n.hz ?? n.frequency, NODAL_MIN_HZ, NODAL_MAX_HZ)) return fail('node hz out of [20,20000]');
  if (n.decaySec !== undefined && !inRange(n.decaySec, 0.005, 60)) return fail('node decaySec out of [0.005,60]');
  if (n.gain !== undefined && !inRange(n.gain, 0, 2)) return fail('node gain out of [0,2]');
  return OK;
}

export function validateScalaGridSpec(grid: unknown): NodalValidationResult {
  if (!grid || typeof grid !== 'object') return fail('scala grid must be object');
  const g = grid as Record<string, unknown>;
  if (!inRange(g.periodCents, NODAL_MIN_PERIOD_CENTS, NODAL_MAX_PERIOD_CENTS)) {
    return fail('periodCents out of [50,4800]');
  }
  if (!Array.isArray(g.stepCents) || g.stepCents.length < 1 || g.stepCents.length > 256) {
    return fail('stepCents must have 1..256 entries');
  }
  const period = Number(g.periodCents);
  for (let i = 0; i < g.stepCents.length; i++) {
    const c = Number(g.stepCents[i]);
    if (!isFin(c) || c < 0 || c >= period) return fail(`stepCents[${i}] out of [0,period)`);
    if (i > 0 && c < Number(g.stepCents[i - 1])) return fail(`stepCents[${i}] unsorted`);
  }
  return OK;
}

export function validateNodalPreparedPlan(plan: unknown): NodalValidationResult {
  if (!plan || typeof plan !== 'object') return fail('plan must be object');
  const p = plan as Record<string, unknown>;
  if (!Array.isArray(p.nodes) || !p.nodes.length || p.nodes.length > NODAL_MAX_NODES) {
    return fail(`plan requires 1..${NODAL_MAX_NODES} nodes`);
  }
  for (let i = 0; i < p.nodes.length; i++) {
    const nv = validateNodalNodeSpec(p.nodes[i]);
    if (!nv.ok) return fail(`plan nodes[${i}]: ${nv.reason}`);
  }
  return OK;
}

const api = Object.freeze({
  version: NODAL_CONTRACTS_VERSION,
  NODAL_WORKLET_NAME,
  NODAL_MIN_HZ,
  NODAL_MAX_HZ,
  NODAL_MAX_NODES,
  NODAL_MAX_VOICES,
  NODAL_MIN_PERIOD_CENTS,
  NODAL_MAX_PERIOD_CENTS,
  asFrequencyHz,
  asCents,
  asPitchRatio,
  asAudioSeconds,
  asSampleRateHz,
  asNormalizedUnit,
  asBipolarUnit,
  asDspCostUnits,
  asNodeId,
  centsToRatio,
  ratioToCents,
  modalFrequencyHz,
  periodWrapCents,
  validateNodalAdmissionRequest,
  validateNodalNodeSpec,
  validateScalaGridSpec,
  validateNodalPreparedPlan,
});

if (typeof globalThis !== 'undefined') {
  (globalThis as Record<string, unknown>).__XenNodalContracts = api;
}

export default api;
