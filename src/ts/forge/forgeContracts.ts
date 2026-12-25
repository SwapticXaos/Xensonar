/* FORGE-TS-01: Semantic unit types, spectral pitch-axis conversions, and explicit
   boundary validators for XenSonar Spectral Forge / Material Forge (Room III,
   Donor Workshop, Rich Transfer, Dual Donor, and Hearing UI).
   Zone: COLD/WARM (zero audio-thread allocations). */

declare const __forgeUnitBrand: unique symbol;

export type FrequencyHz = number & { readonly [__forgeUnitBrand]: 'frequencyHz' };
export type AudioSeconds = number & { readonly [__forgeUnitBrand]: 'audioSeconds' };
export type Milliseconds = number & { readonly [__forgeUnitBrand]: 'milliseconds' };
export type SampleIndex = number & { readonly [__forgeUnitBrand]: 'sampleIndex' };
export type SampleCount = number & { readonly [__forgeUnitBrand]: 'sampleCount' };
export type SampleRateHz = number & { readonly [__forgeUnitBrand]: 'sampleRateHz' };
export type DetuneAmount = number & { readonly [__forgeUnitBrand]: 'detuneBipolar11' };
export type NormalizedUnit = number & { readonly [__forgeUnitBrand]: 'normalized01' };
export type GridRow = number & { readonly [__forgeUnitBrand]: 'gridRow' };
export type GridCol = number & { readonly [__forgeUnitBrand]: 'gridCol' };
export type DonorId = string & { readonly [__forgeUnitBrand]: 'donorId' };

export const FORGE_CONTRACTS_VERSION = 'forge-contracts-v1';
export const FORGE_MIN_HZ = 20;
export const FORGE_MAX_HZ = 20000;
export const FORGE_MAX_PASSAGE_SEC = 30;
export const FORGE_PHRASE_MIN_SEC = 0.025;
export const FORGE_PHRASE_MAX_SEC = 8;
export const FORGE_MIN_PASSAGE_SAMPLES = 16;
export const FORGE_PASSAGE_KINDS = Object.freeze(['donor', 'mask', 'material', 'library'] as const);
export type ForgePassageKind = (typeof FORGE_PASSAGE_KINDS)[number];
export type ForgeWorkshopMode = 'timbre' | 'phrase' | 'spectral' | 'dual';

const isFin = Number.isFinite;
const clamp = (v: number, lo: number, hi: number, fb: number): number =>
  isFin(v) ? Math.max(lo, Math.min(hi, v)) : fb;
const inRange = (v: unknown, lo: number, hi: number): boolean => {
  const n = Number(v);
  return isFin(n) && n >= lo && n <= hi;
};
const nonEmpty = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;
const nonNeg = (v: number, fb = 0): number => (isFin(v) ? Math.max(0, v) : Math.max(0, fb));

export const asFrequencyHz = (v: number, fb = 220): FrequencyHz =>
  clamp(v, FORGE_MIN_HZ, FORGE_MAX_HZ, fb) as FrequencyHz;
export const asAudioSeconds = (v: number, fb = 0): AudioSeconds => nonNeg(v, fb) as AudioSeconds;
export const asMilliseconds = (v: number, fb = 0): Milliseconds => nonNeg(v, fb) as Milliseconds;
export const asSampleIndex = (v: number): SampleIndex => Math.round(nonNeg(v)) as SampleIndex;
export const asSampleCount = (v: number): SampleCount => Math.floor(nonNeg(v)) as SampleCount;
export const asSampleRateHz = (v: number, fb = 48000): SampleRateHz => {
  const f = isFin(fb) && fb >= 8000 && fb <= 384000 ? fb : 48000;
  return (isFin(v) && v >= 8000 && v <= 384000 ? v : f) as SampleRateHz;
};
export const asDetuneAmount = (v: number): DetuneAmount => clamp(v, -1, 1, 0) as DetuneAmount;
export const asNormalizedUnit = (v: number): NormalizedUnit => clamp(v, 0, 1, 0) as NormalizedUnit;
export const asGridRow = (v: number): GridRow => Math.max(0, isFin(v) ? v : 0) as GridRow;
export const asGridCol = (v: number): GridCol => Math.max(0, isFin(v) ? v : 0) as GridCol;
export const asDonorId = (id: string): DonorId => (nonEmpty(id) ? id.trim() : 'donor-0') as DonorId;

const LOG_MIN = Math.log2(FORGE_MIN_HZ);
const LOG_SPAN = Math.log2(FORGE_MAX_HZ / FORGE_MIN_HZ);

/** Logarithmic canvas pitch-axis conversion (20 Hz..20 kHz), matching Forge spectral grid. */
export const hzToGridRow = (hz: FrequencyHz, height: number): GridRow => {
  const h = isFin(height) && height > 1 ? height : 1;
  const f = clamp(hz, FORGE_MIN_HZ, FORGE_MAX_HZ, 220);
  const norm = (Math.log2(f) - LOG_MIN) / LOG_SPAN;
  return ((1 - norm) * (h - 1)) as GridRow;
};

export const gridRowToHz = (row: GridRow, height: number): FrequencyHz => {
  const h = isFin(height) && height > 1 ? height : 1;
  const r = clamp(row, 0, h - 1, 0);
  const norm = 1 - r / (h - 1);
  return Math.pow(2, LOG_MIN + norm * LOG_SPAN) as FrequencyHz;
};

export const secondsToSamples = (sec: AudioSeconds, sr: SampleRateHz): SampleIndex =>
  Math.round(nonNeg(sec) * asSampleRateHz(sr)) as SampleIndex;

export const samplesToSeconds = (samples: SampleIndex | SampleCount, sr: SampleRateHz): AudioSeconds =>
  (nonNeg(samples) / asSampleRateHz(sr)) as AudioSeconds;

export const msToSeconds = (ms: Milliseconds): AudioSeconds => (nonNeg(ms) * 0.001) as AudioSeconds;

export interface ForgeValidationResult {
  readonly ok: boolean;
  readonly reason: string | null;
}

const OK: ForgeValidationResult = Object.freeze({ ok: true, reason: null });
const fail = (reason: string): ForgeValidationResult => Object.freeze({ ok: false, reason });

export function isFloat32Buffer(v: unknown): v is Float32Array {
  return (
    v instanceof Float32Array ||
    (ArrayBuffer.isView(v) && Object.prototype.toString.call(v) === '[object Float32Array]')
  );
}

export function validateSpectralGridBounds(grid: unknown): ForgeValidationResult {
  if (!grid || typeof grid !== 'object') return fail('grid must be object');
  const g = grid as Record<string, unknown>;
  const w = Number(g.width);
  const h = Number(g.height);
  if (!isFin(w) || w < 1 || w > 16384) return fail('grid width out of [1,16384]');
  if (!isFin(h) || h < 1 || h > 4096) return fail('grid height out of [1,4096]');
  return OK;
}

export function validatePassageDescriptor(passage: unknown, forPhrase = false): ForgeValidationResult {
  if (!passage || typeof passage !== 'object') return fail('passage must be object');
  const p = passage as Record<string, unknown>;
  if (!inRange(p.rate, 8000, 384000)) return fail('passage rate out of [8000,384000]');
  const startSec = Number(p.startSec);
  const dur = Number(p.durationSec);
  if (!isFin(startSec) || startSec < 0) return fail('passage startSec < 0');
  const minDur = forPhrase ? FORGE_PHRASE_MIN_SEC : 0.0001;
  const maxDur = forPhrase ? FORGE_PHRASE_MAX_SEC : FORGE_MAX_PASSAGE_SEC;
  if (!isFin(dur) || dur < minDur || dur > maxDur) {
    return fail(`passage durationSec out of [${minDur},${maxDur}]`);
  }
  if (!isFloat32Buffer(p.left) || p.left.length < FORGE_MIN_PASSAGE_SAMPLES) {
    return fail('passage left buffer invalid');
  }
  if (p.right !== undefined && (!isFloat32Buffer(p.right) || p.right.length !== p.left.length)) {
    return fail('passage right buffer mismatch');
  }
  return OK;
}

export function validateDualDonorRegion(region: unknown): ForgeValidationResult {
  if (!region || typeof region !== 'object') return fail('region must be object');
  const r = region as Record<string, unknown>;
  const t0 = Number(r.t0 ?? r.startNorm);
  const t1 = Number(r.t1 ?? r.endNorm);
  if (!isFin(t0) || !isFin(t1) || t0 < 0 || t1 > 1 || t1 <= t0) {
    return fail('region time bounds must satisfy 0 <= t0 < t1 <= 1');
  }
  if (r.f0 !== undefined && r.f1 !== undefined) {
    const f0 = Number(r.f0);
    const f1 = Number(r.f1);
    if (!isFin(f0) || !isFin(f1) || f0 < FORGE_MIN_HZ || f1 > FORGE_MAX_HZ || f1 <= f0) {
      return fail('region frequency bounds invalid');
    }
  }
  if (r.weight !== undefined && !inRange(r.weight, 0, 1)) return fail('region weight out of [0,1]');
  return OK;
}

export function validateRichTransferParams(params: unknown): ForgeValidationResult {
  if (!params || typeof params !== 'object') return fail('params must be object');
  const p = params as Record<string, unknown>;
  if (p.detune !== undefined && !inRange(p.detune, -1, 1)) return fail('detune out of [-1,1]');
  if (p.mix !== undefined && !inRange(p.mix, 0, 1)) return fail('mix out of [0,1]');
  if (p.gestaltMode !== undefined && typeof p.gestaltMode !== 'string') {
    return fail('gestaltMode must be string');
  }
  return OK;
}

const api = Object.freeze({
  version: FORGE_CONTRACTS_VERSION,
  FORGE_MIN_HZ,
  FORGE_MAX_HZ,
  FORGE_MAX_PASSAGE_SEC,
  FORGE_PHRASE_MIN_SEC,
  FORGE_PHRASE_MAX_SEC,
  FORGE_MIN_PASSAGE_SAMPLES,
  FORGE_PASSAGE_KINDS,
  asFrequencyHz,
  asAudioSeconds,
  asMilliseconds,
  asSampleIndex,
  asSampleCount,
  asSampleRateHz,
  asDetuneAmount,
  asNormalizedUnit,
  asGridRow,
  asGridCol,
  asDonorId,
  hzToGridRow,
  gridRowToHz,
  secondsToSamples,
  samplesToSeconds,
  msToSeconds,
  isFloat32Buffer,
  validateSpectralGridBounds,
  validatePassageDescriptor,
  validateDualDonorRegion,
  validateRichTransferParams,
});

if (typeof globalThis !== 'undefined') {
  (globalThis as Record<string, unknown>).__XenForgeContracts = api;
}

export default api;
