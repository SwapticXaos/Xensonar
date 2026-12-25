/**
 * TS-MOD-21: Canonical Spectral Forge Carrier-Donor Macro Profiles, Machine
 * Parameter Normalization, Synthetic Pigment Stub, Reader Settings, Synth-Lab
 * Timbre Body & Brush Tool Profile Domain.
 *
 * Pure, DOM-free, zero-global TypeScript module compiled to
 * `globalThis.__XenTs_carrierBodyProfiles` by `tools/build.cjs`.
 * Preserves 100% bit-exact parity with `src/app/forge/04_profiles_and_body_models.js`.
 */

import type { Cents, Decibels, FrequencyHz, Milliseconds, NormalizedUnit } from '../core/units';

export type DonorUseMode = 'timbre_projection' | 'synthetic_pigment' | 'raw_texture_overlay';

export type TransferMacroPresetId =
  | 'custom'
  | 'carrier_strict'
  | 'resonant_voice'
  | 'noisy_cluster'
  | 'experimental_loose';

export interface TransferMacroAxes {
  carrierFidelity: NormalizedUnit | number;
  donorLoad: NormalizedUnit | number;
  materialFocus: NormalizedUnit | number;
  leakProtection: NormalizedUnit | number;
}

export interface TransferProfileDetail {
  verticalFidelity: number;
  continuityFidelity: number;
  sparseRespect: number;
  anchorFocus: number;
  resonanceLoad: number;
  residualLoad: number;
  transientLoad: number;
  microModulationLoad: number;
  bandwidthSpread: number;
  inharmonicFreedom: number;
  zoneCoupling: number;
  polyAnchorBlend: number;
  prosodySuppression: number;
  sequenceDecoupling: number;
  cellDisentanglement: number;
  orderednessPenalty: number;
}

export interface TransferProfileResult {
  presetId: TransferMacroPresetId;
  macro: TransferMacroAxes;
  detail: TransferProfileDetail;
}

export type CarrierSafetyMode = 'ausgewogen' | 'frei' | 'streng';

export interface CarrierMachineParams {
  maxVoices: number;
  maxLines: number;
  maxWindows: number;
  minVoiceDurationBeats: number;
  fadeInBeats: number;
  fadeOutBeats: number;
  densityCompression: number;
  energyThreshold: number;
  clusterMergeStrength: number;
  microOffsetStrength: number;
  localFieldDepth: number;
  stretchElasticity: number;
  headroomDb: Decibels | number;
  safetyMode: CarrierSafetyMode;
}

export type ReaderBranchKind = 'fm' | 'acid' | 'vocal';

export interface ReaderSettings {
  maxVoices: number;
  attackMs: Milliseconds | number;
  releaseMs: Milliseconds | number;
  glideMs: Milliseconds | number;
  outputGain: number;
  vowel: number;
  formantShift: number;
  breath: number;
  presence: number;
  vibratoCents: Cents | number;
  vibratoHz: FrequencyHz | number;
  humanize: number;
  fmDepth: number;
  acidColor: number;
  [key: string]: number;
}

export interface SynthLabParams {
  sine: number;
  triangle: number;
  sawtooth: number;
  square: number;
  sub: number;
  overtone: number;
  detuneCents: Cents | number;
  harmonicSpread: number;
  filterFrequency: FrequencyHz | number;
  filterQ: number;
  attackScale: number;
  releaseScale: number;
  transientGain: number;
  panSpread: number;
  drive: number;
  outputGain: number;
}

export type SynthLabParamKey = keyof SynthLabParams;

export interface SynthLabPreset {
  id: string;
  label: string;
  params: SynthLabParams;
  summary: string;
}

export interface SynthLabState {
  version: 'carrier-integral-synth-lab-v1';
  presetId: string;
  paramsPatch: Partial<SynthLabParams>;
  readerSettings?: Partial<Record<ReaderBranchKind, Partial<ReaderSettings>>>;
  updatedAt: number | null;
  source: string;
}

export interface SynthLabOscillatorSpec {
  type: 'sine' | 'triangle' | 'sawtooth' | 'square';
  gain: number;
  freqMul: number;
  detune: number;
}

export interface SynthLabTimbreProfile {
  schemaVersion: 'carrier-integral-timbre-v1';
  presetId: string;
  paramsHash: string;
  oscillators: SynthLabOscillatorSpec[];
  filterType: 'lowpass' | 'highpass' | 'bandpass';
  filterFrequency: number;
  filterQ: number;
  attackScale: number;
  releaseScale: number;
  transientGain: number;
  panSpread: number;
  drive: number;
  outputGain: number;
}

export interface BrushToolProfile {
  brushSize: number;
  intensity: number;
  hardness: number;
  numHarmonics: number;
  harmonicDecay: number;
  formantVowel: string;
  sprayDensity: number;
  eraseMode: boolean;
  grainSize: number;
  morphMode: string;
}

export type ForgeBrushToolId =
  | 'brush'
  | 'hardBrush'
  | 'line'
  | 'harmonicBrush'
  | 'noiseBrush'
  | 'spray'
  | 'formant'
  | 'stamp'
  | 'morph'
  | 'smudge'
  | 'dodgeBurn'
  | 'blurSharpen'
  | 'delaySmear'
  | 'threshold'
  | 'sourceTrace';

export const DEFAULT_DONOR_USE_MODE: DonorUseMode = 'timbre_projection';

export const DONOR_USE_MODE_LABELS: Record<DonorUseMode, string> = {
  timbre_projection: 'Donor Projection',
  synthetic_pigment: 'Synthetic Pigment',
  raw_texture_overlay: 'Raw Texture Layer',
};

export function isRawTextureOverlayMode(mode: unknown): boolean {
  return mode === 'raw_texture_overlay';
}

export const DEFAULT_TRANSFER_MACRO_AXES: TransferMacroAxes = {
  carrierFidelity: 0.72,
  donorLoad: 0.45,
  materialFocus: 0.5,
  leakProtection: 0.68,
};

export const TRANSFER_MACRO_PRESETS: Record<TransferMacroPresetId, TransferMacroAxes> = {
  custom: { ...DEFAULT_TRANSFER_MACRO_AXES },
  carrier_strict: {
    carrierFidelity: 0.86,
    donorLoad: 0.34,
    materialFocus: 0.44,
    leakProtection: 0.82,
  },
  resonant_voice: {
    carrierFidelity: 0.8,
    donorLoad: 0.52,
    materialFocus: 0.28,
    leakProtection: 0.86,
  },
  noisy_cluster: {
    carrierFidelity: 0.58,
    donorLoad: 0.72,
    materialFocus: 0.78,
    leakProtection: 0.48,
  },
  experimental_loose: {
    carrierFidelity: 0.42,
    donorLoad: 0.84,
    materialFocus: 0.63,
    leakProtection: 0.18,
  },
};

export function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sampleCurveLinear(samples: ArrayLike<number>, index: number): number {
  if (!samples.length) return 0;
  const clamped = Math.max(0, Math.min(samples.length - 1, index));
  const lo = Math.floor(clamped);
  const hi = Math.min(samples.length - 1, lo + 1);
  const frac = clamped - lo;
  const v0 = samples[lo] ?? 0;
  const v1 = samples[hi] ?? v0;
  return v0 * (1 - frac) + v1 * frac;
}

export function resampleUnitCurve(samples: readonly number[], targetLength: number): number[] {
  const norm = samples.length ? samples.map((v) => clampUnit(v)) : [0, 1];
  return targetLength <= 1
    ? [norm[0] ?? 0]
    : norm.length === targetLength
      ? norm
      : new Array(targetLength).fill(0).map((_, idx) => {
          const pos = (idx / Math.max(1, targetLength - 1)) * Math.max(0, norm.length - 1);
          return sampleCurveLinear(norm, pos);
        });
}

export function triangularWindow(center: number, width: number, value: number): number {
  return width <= 0 ? 0 : clampUnit(1 - Math.abs(value - center) / width);
}

export function sanitizeTransferMacroAxes(axes: Partial<TransferMacroAxes>): TransferMacroAxes {
  return {
    carrierFidelity: clampUnit(axes.carrierFidelity ?? DEFAULT_TRANSFER_MACRO_AXES.carrierFidelity),
    donorLoad: clampUnit(axes.donorLoad ?? DEFAULT_TRANSFER_MACRO_AXES.donorLoad),
    materialFocus: clampUnit(axes.materialFocus ?? DEFAULT_TRANSFER_MACRO_AXES.materialFocus),
    leakProtection: clampUnit(axes.leakProtection ?? DEFAULT_TRANSFER_MACRO_AXES.leakProtection),
  };
}

export function getTransferMacroPreset(presetId: TransferMacroPresetId): TransferMacroAxes {
  return { ...TRANSFER_MACRO_PRESETS[presetId] };
}

export function projectTransferProfileDetail(
  a: number,
  o: number,
  i: number,
  s: number
): TransferProfileDetail {
  const l = triangularWindow(0.2, 0.28, i);
  const c = triangularWindow(0.5, 0.24, i);
  const d = triangularWindow(0.78, 0.26, i);
  const p = clampUnit((i - 0.52) / 0.48);
  const f = clampUnit((0.6 - i) / 0.6);
  return {
    verticalFidelity: clampUnit(0.18 + 0.82 * a),
    continuityFidelity: clampUnit(0.12 + 0.88 * Math.pow(a, 0.85)),
    sparseRespect: clampUnit(0.16 + 0.84 * a),
    anchorFocus: clampUnit(0.22 + 0.78 * a * (1 - o * 0.18)),
    resonanceLoad: clampUnit(o * (0.25 + 0.75 * l)),
    residualLoad: clampUnit(o * (0.2 + 0.8 * d)),
    transientLoad: clampUnit(o * (0.18 + 0.82 * p)),
    microModulationLoad: clampUnit(o * (0.2 + 0.45 * c + 0.2 * l) * (1 - s * 0.35)),
    bandwidthSpread: clampUnit(0.16 + o * 0.44 + d * 0.22 + (1 - a) * 0.18),
    inharmonicFreedom: clampUnit(0.12 + d * 0.38 + p * 0.18 + (1 - a) * 0.2 + c * 0.12),
    zoneCoupling: clampUnit(0.14 + (1 - a) * 0.28 + o * 0.22 + c * 0.18 + d * 0.12),
    polyAnchorBlend: clampUnit(0.2 + a * 0.42 + o * 0.12 + c * 0.16 + d * 0.08),
    prosodySuppression: clampUnit(0.08 + 0.92 * s),
    sequenceDecoupling: clampUnit(0.1 + 0.9 * Math.pow(s, 0.85)),
    cellDisentanglement: clampUnit(0.06 + 0.94 * s),
    orderednessPenalty: clampUnit(0.08 + s * (0.58 + 0.22 * f + 0.12 * o)),
  };
}

export function resolveTransferProfile<TCurve>(
  input:
    | {
        presetId?: TransferMacroPresetId;
        macro?: Partial<TransferMacroAxes>;
        curves?: Partial<Record<keyof TransferMacroAxes, TCurve>>;
      }
    | null
    | undefined,
  sampleDeformedCurve: (curve: TCurve, value: number) => number,
  createDefaultCurves: () => Record<keyof TransferMacroAxes, TCurve>
): TransferProfileResult {
  const presetId: TransferMacroPresetId = input?.presetId ?? 'carrier_strict';
  const macro = sanitizeTransferMacroAxes({
    ...getTransferMacroPreset(presetId),
    ...(input?.macro ?? {}),
  });
  const curves = { ...createDefaultCurves(), ...(input?.curves ?? {}) };
  const a = sampleDeformedCurve(curves.carrierFidelity, macro.carrierFidelity);
  const o = sampleDeformedCurve(curves.donorLoad, macro.donorLoad);
  const i = sampleDeformedCurve(curves.materialFocus, macro.materialFocus);
  const s = sampleDeformedCurve(curves.leakProtection, macro.leakProtection);
  return {
    presetId,
    macro,
    detail: projectTransferProfileDetail(a, o, i, s),
  };
}

export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

export function fnv1aHash36(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function djb31Hash36(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

export function round3(value: number): number {
  return Math.round(value * 1e3) / 1e3;
}

export function formatFixed4(value: number | null | undefined): string {
  return Number(value || 0).toFixed(4);
}

export const DEFAULT_MACHINE_PARAMS: CarrierMachineParams = {
  maxVoices: 96,
  maxLines: 96,
  maxWindows: 32,
  minVoiceDurationBeats: 0.18,
  fadeInBeats: 0.035,
  fadeOutBeats: 0.08,
  densityCompression: 0.35,
  energyThreshold: 0.08,
  clusterMergeStrength: 0.42,
  microOffsetStrength: 0.18,
  localFieldDepth: 0.52,
  stretchElasticity: 0.5,
  headroomDb: -7,
  safetyMode: 'ausgewogen',
};

export function withDefaultMachineParams(
  patch?: Partial<CarrierMachineParams>
): CarrierMachineParams {
  return { ...DEFAULT_MACHINE_PARAMS, ...patch };
}

export function clampRange(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
}

export function clampRoundedInt(value: number, min: number, max: number): number {
  return Math.round(clampRange(value, min, max));
}

export function clampUnitStrict(value: number): number {
  return clampRange(value, 0, 1);
}

export function sanitizeMachineParams(raw: Record<string, any>): CarrierMachineParams {
  return {
    maxVoices: clampRoundedInt(raw.maxVoices, 1, 512),
    maxLines: clampRoundedInt(raw.maxLines, 1, 512),
    maxWindows: clampRoundedInt(raw.maxWindows, 1, 256),
    minVoiceDurationBeats: clampRange(raw.minVoiceDurationBeats, 0, 8),
    fadeInBeats: clampRange(raw.fadeInBeats, 0, 4),
    fadeOutBeats: clampRange(raw.fadeOutBeats, 0, 4),
    densityCompression: clampUnitStrict(raw.densityCompression),
    energyThreshold: clampUnitStrict(raw.energyThreshold),
    clusterMergeStrength: clampUnitStrict(raw.clusterMergeStrength),
    microOffsetStrength: clampUnitStrict(raw.microOffsetStrength),
    localFieldDepth: clampUnitStrict(raw.localFieldDepth),
    stretchElasticity: clampUnitStrict(raw.stretchElasticity),
    headroomDb: clampRange(raw.headroomDb, -36, 3),
    safetyMode:
      raw.safetyMode === 'frei' || raw.safetyMode === 'streng' ? raw.safetyMode : 'ausgewogen',
  };
}

export function hashMachineParams(params: CarrierMachineParams): string {
  const joined = [
    params.maxVoices,
    params.maxLines,
    params.maxWindows,
    round3(params.minVoiceDurationBeats),
    round3(params.fadeInBeats),
    round3(params.fadeOutBeats),
    round3(params.densityCompression),
    round3(params.energyThreshold),
    round3(params.clusterMergeStrength),
    round3(params.microOffsetStrength),
    round3(params.localFieldDepth),
    round3(params.stretchElasticity),
    round3(params.headroomDb),
    params.safetyMode,
  ].join('|');
  return djb31Hash36(joined);
}

export function buildNeutralPigmentDonorStub() {
  const registers = ['low', 'mid', 'high'] as const;
  const phases = ['attack', 'sustain', 'release'] as const;
  const regimes = ['tonal', 'cluster', 'noise', 'transient'] as const;
  const baseHz = { low: 110, mid: 440, high: 1760 } as const;
  const atoms: Array<{
    id: string;
    anchorId: string;
    frameIndex: number;
    centerHz: number;
    transientValue: number;
    register: (typeof registers)[number];
    phase: (typeof phases)[number];
    regime: (typeof regimes)[number];
    relativeSpectralEnvelope: Float32Array;
    residualBands: Float32Array;
    formantEnvelope: Float32Array;
    modulationProfile: Float32Array;
    quality: number;
  }> = [];
  const anchors: Array<{
    id: string;
    frameIndex: number;
    centerBin: number;
    centerHz: number;
    bandwidthBins: number;
    bandwidthHz: number;
    energy: number;
    regime: (typeof regimes)[number];
    phase: (typeof phases)[number];
    register: (typeof registers)[number];
  }> = [];
  let frameIndex = 0;

  const makeBand = (
    kind: 'envelope' | 'residual' | 'formant' | 'modulation',
    regime: (typeof regimes)[number],
    phase: (typeof phases)[number],
    register: (typeof registers)[number],
    variant: number
  ): Float32Array => {
    const out = new Float32Array(32);
    const center = register === 'low' ? 0.22 : register === 'mid' ? 0.48 : 0.74;
    const width =
      regime === 'tonal' ? 0.16 : regime === 'cluster' ? 0.24 : regime === 'noise' ? 0.36 : 0.12;
    const shift = phase === 'attack' ? 0.12 : phase === 'release' ? -0.08 : 0;
    for (let bin = 0; bin < 32; bin += 1) {
      const u = bin / 31;
      const dist = Math.abs(
        u - Math.min(0.95, Math.max(0.05, center + shift * 0.18 + (variant - 1) * 0.025))
      );
      const tri = Math.max(0, 1 - dist / Math.max(0.08, width));
      const ripple = 0.08 * Math.sin((bin + 1) * (variant + 1) * 0.73);
      if (kind === 'envelope') {
        out[bin] = Math.max(0.04, tri * (regime === 'noise' ? 0.55 : 0.86) + 0.08 + ripple);
      } else if (kind === 'residual') {
        out[bin] = Math.max(
          0.03,
          (regime === 'noise' ? 0.54 : regime === 'transient' ? 0.32 : 0.14) +
            tri * 0.16 +
            ripple * 0.35
        );
      } else if (kind === 'formant') {
        out[bin] = Math.max(
          0.03,
          tri * (regime === 'cluster' ? 0.56 : 0.42) + 0.08 + ripple * 0.25
        );
      } else {
        out[bin] = Math.max(
          0.02,
          (phase === 'attack' ? 0.44 : phase === 'release' ? 0.18 : 0.26) * tri +
            0.04 +
            ripple * 0.2
        );
      }
    }
    return out;
  };

  for (const register of registers) {
    for (const phase of phases) {
      for (const regime of regimes) {
        for (let variant = 0; variant < 3; variant += 1) {
          const id = `neutral-${register}-${phase}-${regime}-${variant}`;
          const centerHz = baseHz[register] * (1 + (variant - 1) * 0.035);
          anchors.push({
            id: `anchor-${id}`,
            frameIndex,
            centerBin: Math.max(
              1,
              Math.min(511, Math.round(Math.log2(Math.max(20, centerHz) / 27.5) * 36 + 24))
            ),
            centerHz,
            bandwidthBins: regime === 'noise' ? 28 : regime === 'cluster' ? 18 : 8,
            bandwidthHz: Math.max(
              40,
              centerHz * (regime === 'noise' ? 0.42 : regime === 'cluster' ? 0.24 : 0.08)
            ),
            energy: phase === 'attack' ? 0.72 : phase === 'release' ? 0.44 : 0.6,
            regime,
            phase,
            register,
          });
          atoms.push({
            id,
            anchorId: `anchor-${id}`,
            frameIndex,
            centerHz,
            transientValue: phase === 'attack' || regime === 'transient' ? 0.58 : 0.18,
            register,
            phase,
            regime,
            relativeSpectralEnvelope: makeBand('envelope', regime, phase, register, variant),
            residualBands: makeBand('residual', regime, phase, register, variant),
            formantEnvelope: makeBand('formant', regime, phase, register, variant),
            modulationProfile: makeBand('modulation', regime, phase, register, variant),
            quality: 0.72,
          });
          frameIndex += 1;
        }
      }
    }
  }

  return {
    anchors,
    tensor: {
      atoms,
      registerBoundariesHz: [220, 1760],
      sourceFrameCount: Math.max(1, frameIndex),
      orderedFrames: [],
      orderedSummary: null,
      resonanceFrames: [],
      resonanceSummary: null,
      residualFrames: [],
      residualSummary: null,
      transientFrames: [],
      transientSummary: null,
      leakAuditFrames: [],
      leakAuditSummary: null,
    },
  };
}

export const READER_PARAM_RANGES: Record<string, [number, number]> = {
  maxVoices: [1, 20],
  attackMs: [2, 240],
  releaseMs: [8, 300],
  glideMs: [0, 180],
  outputGain: [0, 1.5],
  vowel: [0, 4],
  formantShift: [-10, 10],
  breath: [0, 1],
  presence: [0, 1],
  vibratoCents: [0, 120],
  vibratoHz: [2, 8],
  humanize: [0, 1],
  fmDepth: [0, 4],
  acidColor: [0, 2],
};

export function resolveReaderBranchKind(machineId: string): ReaderBranchKind | null {
  return machineId === 'branch-a-line-traffic'
    ? 'fm'
    : machineId === 'branch-b573-synth-window'
      ? 'acid'
      : machineId === 'branch-c-interval-body'
        ? 'vocal'
        : null;
}

export function resolveReaderSettings(
  branch: ReaderBranchKind,
  settingsMap?: Record<string, Record<string, unknown>> | null
): ReaderSettings {
  const out: ReaderSettings = {
    maxVoices: branch === 'fm' ? 12 : branch === 'acid' ? 14 : 16,
    attackMs: 14,
    releaseMs: 72,
    glideMs: 14,
    outputGain: 1,
    vowel: 0,
    formantShift: 0,
    breath: 0.06,
    presence: 0.5,
    vibratoCents: 45,
    vibratoHz: 5,
    humanize: 0.22,
    fmDepth: 1,
    acidColor: 1,
  };
  for (const key of Object.keys(READER_PARAM_RANGES)) {
    const raw = settingsMap?.[branch]?.[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      const [lo, hi] = READER_PARAM_RANGES[key];
      out[key] = Math.min(hi, Math.max(lo, raw));
    }
  }
  out.maxVoices = Math.round(out.maxVoices);
  return out;
}

export function sanitizeReaderSettingsMap(
  raw?: Record<string, any> | null
): Partial<Record<ReaderBranchKind, Partial<ReaderSettings>>> {
  const out: Partial<Record<ReaderBranchKind, Partial<ReaderSettings>>> = {};
  for (const branch of ['fm', 'acid', 'vocal'] as const) {
    if (!raw?.[branch] || typeof raw[branch] !== 'object') continue;
    const resolved = resolveReaderSettings(branch, raw);
    const cleaned: Partial<ReaderSettings> = {};
    for (const key of Object.keys(READER_PARAM_RANGES)) {
      if (typeof raw[branch]?.[key] === 'number' && Number.isFinite(raw[branch]?.[key])) {
        cleaned[key] = resolved[key];
      }
    }
    out[branch] = cleaned;
  }
  return out;
}

export const DEFAULT_SYNTH_LAB_PARAMS: SynthLabParams = {
  sine: 0.48,
  triangle: 0.34,
  sawtooth: 0.14,
  square: 0.04,
  sub: 0.12,
  overtone: 0.16,
  detuneCents: 5,
  harmonicSpread: 0.18,
  filterFrequency: 1650,
  filterQ: 0.9,
  attackScale: 0.08,
  releaseScale: 0.42,
  transientGain: 0.1,
  panSpread: 0.14,
  drive: 0.18,
  outputGain: 0.82,
};

export const SYNTH_LAB_PRESETS: SynthLabPreset[] = [
  {
    id: 'neutral-body',
    label: 'Base Body',
    params: DEFAULT_SYNTH_LAB_PARAMS,
    summary: 'Balanced base color without a strong register or filter bias.',
  },
  {
    id: 'saw-square-body',
    label: 'Saw/Square',
    params: {
      sine: 0.22,
      triangle: 0.16,
      sawtooth: 0.46,
      square: 0.28,
      sub: 0.22,
      overtone: 0.26,
      detuneCents: 9,
      harmonicSpread: 0.34,
      filterFrequency: 1150,
      filterQ: 2.2,
      attackScale: 0.025,
      releaseScale: 0.24,
      transientGain: 0.2,
      panSpread: 0.08,
      drive: 0.48,
      outputGain: 0.74,
    },
    summary:
      'Angular saw/square body for direct Carrier contours; not a Pure Dieter darkpsy mode.',
  },
  {
    id: 'glass-air',
    label: 'Glass/Air',
    params: {
      sine: 0.62,
      triangle: 0.42,
      sawtooth: 0.03,
      square: 0,
      sub: 0.02,
      overtone: 0.3,
      detuneCents: 7,
      harmonicSpread: 0.26,
      filterFrequency: 3100,
      filterQ: 0.65,
      attackScale: 0.11,
      releaseScale: 0.58,
      transientGain: 0.05,
      panSpread: 0.24,
      drive: 0.05,
      outputGain: 0.78,
    },
    summary: 'Brighter, glassy timbre for window and interval bodies.',
  },
  {
    id: 'soft-sub-body',
    label: 'Sub Body',
    params: {
      sine: 0.72,
      triangle: 0.24,
      sawtooth: 0.04,
      square: 0,
      sub: 0.34,
      overtone: 0.08,
      detuneCents: 2,
      harmonicSpread: 0.08,
      filterFrequency: 820,
      filterQ: 0.75,
      attackScale: 0.16,
      releaseScale: 0.72,
      transientGain: 0.04,
      panSpread: 0.08,
      drive: 0.12,
      outputGain: 0.86,
    },
    summary: 'Calm, deep synthetic body for longer Carrier and undertone fields.',
  },
];

const SYNTH_LAB_PRESET_MAP = new Map<string, SynthLabPreset>(
  SYNTH_LAB_PRESETS.map((preset) => [preset.id, preset])
);

export function hashSynthLabParams(params: SynthLabParams): string {
  const joined = [
    params.sine,
    params.triangle,
    params.sawtooth,
    params.square,
    params.sub,
    params.overtone,
    params.detuneCents,
    params.harmonicSpread,
    params.filterFrequency,
    params.filterQ,
    params.attackScale,
    params.releaseScale,
    params.transientGain,
    params.panSpread,
    params.drive,
    params.outputGain,
  ]
    .map((v) => round3(v))
    .join('|');
  return djb31Hash36(joined);
}

export function sanitizeSynthLabParams(raw?: Partial<SynthLabParams> | null): SynthLabParams {
  const merged = { ...DEFAULT_SYNTH_LAB_PARAMS, ...(raw ?? {}) };
  return {
    sine: clampRange(merged.sine, 0, 1),
    triangle: clampRange(merged.triangle, 0, 1),
    sawtooth: clampRange(merged.sawtooth, 0, 1),
    square: clampRange(merged.square, 0, 1),
    sub: clampRange(merged.sub, 0, 1),
    overtone: clampRange(merged.overtone, 0, 1),
    detuneCents: clampRange(merged.detuneCents, -48, 48),
    harmonicSpread: clampRange(merged.harmonicSpread, 0, 1),
    filterFrequency: clampRange(merged.filterFrequency, 160, 7200),
    filterQ: clampRange(merged.filterQ, 0.1, 8),
    attackScale: clampRange(merged.attackScale, 0.005, 0.6),
    releaseScale: clampRange(merged.releaseScale, 0.04, 1.4),
    transientGain: clampRange(merged.transientGain, 0, 0.45),
    panSpread: clampRange(merged.panSpread, 0, 0.65),
    drive: clampRange(merged.drive, 0, 1),
    outputGain: clampRange(merged.outputGain, 0.18, 1),
  };
}

export function createDefaultSynthLabState(): SynthLabState {
  return {
    version: 'carrier-integral-synth-lab-v1',
    presetId: 'neutral-body',
    paramsPatch: {},
    updatedAt: null,
    source: 'default',
  };
}

export function sanitizeSynthLabState(
  raw?: Partial<SynthLabState> | null,
  fallback?: SynthLabState
): SynthLabState {
  const base = fallback ?? createDefaultSynthLabState();
  return {
    version: 'carrier-integral-synth-lab-v1',
    presetId:
      typeof raw?.presetId === 'string' && SYNTH_LAB_PRESET_MAP.has(raw.presetId)
        ? raw.presetId
        : base.presetId,
    paramsPatch: { ...(raw?.paramsPatch ?? base.paramsPatch ?? {}) },
    readerSettings: sanitizeReaderSettingsMap(raw?.readerSettings ?? base.readerSettings),
    updatedAt: typeof raw?.updatedAt === 'number' ? raw.updatedAt : base.updatedAt,
    source: raw?.source ?? base.source,
  };
}

export function resolveSynthLabParams(state: Pick<SynthLabState, 'presetId' | 'paramsPatch'>): SynthLabParams {
  const preset = SYNTH_LAB_PRESET_MAP.get(state.presetId) ?? SYNTH_LAB_PRESETS[0];
  return sanitizeSynthLabParams({ ...preset.params, ...state.paramsPatch });
}

export function buildSynthLabTimbreProfile(
  state: Pick<SynthLabState, 'presetId' | 'paramsPatch'>
): SynthLabTimbreProfile {
  const p = resolveSynthLabParams(state);
  const waveSum = Math.max(0.001, p.sine + p.triangle + p.sawtooth + p.square);
  const driveGain = 1 + p.drive * 0.42;
  const oscillators: SynthLabOscillatorSpec[] = (
    [
      { type: 'sine', gain: (p.sine / waveSum) * 0.34 * p.outputGain * driveGain, freqMul: 1, detune: 0 },
      {
        type: 'triangle',
        gain: (p.triangle / waveSum) * 0.3 * p.outputGain * driveGain,
        freqMul: 1,
        detune: -p.detuneCents * 0.22,
      },
      {
        type: 'sawtooth',
        gain: (p.sawtooth / waveSum) * 0.28 * p.outputGain * driveGain,
        freqMul: 1,
        detune: p.detuneCents,
      },
      {
        type: 'square',
        gain: (p.square / waveSum) * 0.24 * p.outputGain * driveGain,
        freqMul: 1,
        detune: -p.detuneCents,
      },
      { type: 'sine', gain: p.sub * 0.18 * p.outputGain, freqMul: 0.5, detune: 0 },
      {
        type: 'sine',
        gain: p.overtone * 0.16 * p.outputGain,
        freqMul: 2 + p.harmonicSpread * 1.5,
        detune: p.detuneCents * 0.5,
      },
    ] as SynthLabOscillatorSpec[]
  )
    .filter((osc) => osc.gain > 0.003)
    .slice(0, 6);

  return {
    schemaVersion: 'carrier-integral-timbre-v1',
    presetId: state.presetId,
    paramsHash: hashSynthLabParams(p),
    oscillators,
    filterType:
      p.filterFrequency < 950 ? 'lowpass' : p.filterFrequency > 2400 ? 'highpass' : 'bandpass',
    filterFrequency: p.filterFrequency,
    filterQ: p.filterQ,
    attackScale: p.attackScale,
    releaseScale: p.releaseScale,
    transientGain: p.transientGain,
    panSpread: p.panSpread,
    drive: p.drive,
    outputGain: p.outputGain,
  };
}

export function isSynthLabParamExtreme(key: SynthLabParamKey, value: number): boolean {
  switch (key) {
    case 'sine':
    case 'triangle':
    case 'sawtooth':
    case 'square':
    case 'sub':
    case 'overtone':
      return false;
    case 'detuneCents':
      return Math.abs(value) >= 30;
    case 'harmonicSpread':
      return value >= 0.9;
    case 'filterFrequency':
      return value <= 220 || value >= 6800;
    case 'filterQ':
      return value >= 5.8;
    case 'attackScale':
      return value <= 0.01 || value >= 0.52;
    case 'releaseScale':
      return value >= 1.24;
    case 'transientGain':
      return value >= 0.38;
    case 'panSpread':
      return value >= 0.58;
    case 'drive':
      return value >= 0.86;
    case 'outputGain':
      return value >= 0.98;
  }
}

export function createBaseBrushProfile(): BrushToolProfile {
  return {
    brushSize: 6,
    intensity: 0.4,
    hardness: 0.3,
    numHarmonics: 5,
    harmonicDecay: 0.6,
    formantVowel: 'a',
    sprayDensity: 0.3,
    eraseMode: false,
    grainSize: 0.5,
    morphMode: 'push',
  };
}

export function createDefaultBrushProfile(tool: ForgeBrushToolId | string): BrushToolProfile {
  const base = createBaseBrushProfile();
  switch (tool) {
    case 'harmonicBrush':
      return {
        ...base,
        brushSize: 2,
        intensity: 0.55,
        hardness: 0.45,
        numHarmonics: 5,
        harmonicDecay: 0.58,
      };
    case 'noiseBrush':
      return { ...base, brushSize: 10, intensity: 0.28, hardness: 0.2, grainSize: 0.18 };
    case 'spray':
      return { ...base, brushSize: 18, intensity: 0.3, sprayDensity: 0.3, grainSize: 0.32 };
    case 'formant':
      return { ...base, brushSize: 12, intensity: 0.45, formantVowel: 'a' };
    case 'stamp':
      return { ...base, brushSize: 24, intensity: 0.5 };
    case 'morph':
      return {
        ...base,
        brushSize: 80,
        intensity: 0.8,
        hardness: 0.2,
        grainSize: 0.5,
        morphMode: 'push',
      };
    case 'hardBrush':
      return { ...base, brushSize: 5, intensity: 0.48, hardness: 1 };
    case 'line':
      return { ...base, brushSize: 4, intensity: 0.42, hardness: 0.55 };
    case 'smudge':
      return { ...base, brushSize: 18, intensity: 0.45, hardness: 0.38, grainSize: 0.5 };
    case 'dodgeBurn':
      return { ...base, brushSize: 14, intensity: 0.32, hardness: 0.45, grainSize: 0.5 };
    case 'blurSharpen':
      return { ...base, brushSize: 16, intensity: 0.35, hardness: 0.4, grainSize: 0.5 };
    case 'delaySmear':
      return { ...base, brushSize: 12, intensity: 0.36, hardness: 0.42, grainSize: 0.55 };
    case 'threshold':
      return { ...base, brushSize: 18, intensity: 0.35, hardness: 0.65, grainSize: 0.5 };
    case 'sourceTrace':
      return { ...base, brushSize: 26, intensity: 0.42, hardness: 0.5, grainSize: 0.52 };
    case 'brush':
    default:
      return base;
  }
}

export function createDefaultBrushProfiles(): Record<ForgeBrushToolId, BrushToolProfile> {
  return {
    brush: createDefaultBrushProfile('brush'),
    hardBrush: createDefaultBrushProfile('hardBrush'),
    line: createDefaultBrushProfile('line'),
    harmonicBrush: createDefaultBrushProfile('harmonicBrush'),
    noiseBrush: createDefaultBrushProfile('noiseBrush'),
    spray: createDefaultBrushProfile('spray'),
    formant: createDefaultBrushProfile('formant'),
    stamp: createDefaultBrushProfile('stamp'),
    morph: createDefaultBrushProfile('morph'),
    smudge: createDefaultBrushProfile('smudge'),
    dodgeBurn: createDefaultBrushProfile('dodgeBurn'),
    blurSharpen: createDefaultBrushProfile('blurSharpen'),
    delaySmear: createDefaultBrushProfile('delaySmear'),
    threshold: createDefaultBrushProfile('threshold'),
    sourceTrace: createDefaultBrushProfile('sourceTrace'),
  };
}

export function mergeBrushProfile(
  tool: ForgeBrushToolId | string,
  patch?: Partial<BrushToolProfile> | null
): BrushToolProfile {
  return { ...createDefaultBrushProfile(tool), ...(patch ?? {}) };
}

export function normalizeBrushProfiles(
  raw?: Partial<Record<ForgeBrushToolId, Partial<BrushToolProfile>>> | null
): Record<ForgeBrushToolId, BrushToolProfile> {
  const defaults = createDefaultBrushProfiles();
  return {
    brush: mergeBrushProfile('brush', raw?.brush ?? defaults.brush),
    hardBrush: mergeBrushProfile('hardBrush', raw?.hardBrush ?? defaults.hardBrush),
    line: mergeBrushProfile('line', raw?.line ?? defaults.line),
    harmonicBrush: mergeBrushProfile('harmonicBrush', raw?.harmonicBrush ?? defaults.harmonicBrush),
    noiseBrush: mergeBrushProfile('noiseBrush', raw?.noiseBrush ?? defaults.noiseBrush),
    spray: mergeBrushProfile('spray', raw?.spray ?? defaults.spray),
    formant: mergeBrushProfile('formant', raw?.formant ?? defaults.formant),
    stamp: mergeBrushProfile('stamp', raw?.stamp ?? defaults.stamp),
    morph: mergeBrushProfile('morph', raw?.morph ?? defaults.morph),
    smudge: mergeBrushProfile('smudge', raw?.smudge ?? defaults.smudge),
    dodgeBurn: mergeBrushProfile('dodgeBurn', raw?.dodgeBurn ?? defaults.dodgeBurn),
    blurSharpen: mergeBrushProfile('blurSharpen', raw?.blurSharpen ?? defaults.blurSharpen),
    delaySmear: mergeBrushProfile('delaySmear', raw?.delaySmear ?? defaults.delaySmear),
    threshold: mergeBrushProfile('threshold', raw?.threshold ?? defaults.threshold),
    sourceTrace: mergeBrushProfile('sourceTrace', raw?.sourceTrace ?? defaults.sourceTrace),
  };
}

/* ============================================================================
 * TS-MOD-25: Carrier-Donor V2 Freshness DAG, Render Eligibility, State Reducers
 * & Body-Source Model Catalog (extracted from 04_profiles_and_body_models.js)
 * ========================================================================== */

export type V2FreshnessStatus = 'missing' | 'building' | 'ready' | 'dirty' | 'error';

export interface V2FreshnessFingerprint {
  key: string;
  updatedAt: number;
}

export interface V2StageMeta {
  status: V2FreshnessStatus;
  fingerprint: V2FreshnessFingerprint | null;
  reason: string;
  lastError: string | null;
}

export interface V2RenderEligibility {
  canPreviewV2: boolean;
  reason: string;
}

export interface V2FreshnessState {
  carrierInput: V2FreshnessFingerprint | null;
  donorInput: V2FreshnessFingerprint | null;
  skeletonMeta: V2StageMeta;
  continuityMeta: V2StageMeta;
  donorAnalysisMeta: V2StageMeta;
  donorAtlasMeta: V2StageMeta;
  bindingMeta: V2StageMeta;
  gestaltFieldMeta: V2StageMeta;
  materialFieldMeta: V2StageMeta;
  materialAllocationMeta: V2StageMeta;
  renderEligibility: V2RenderEligibility;
}

export type V2StageId =
  | 'skeleton'
  | 'continuity'
  | 'donorAnalysis'
  | 'donorAtlas'
  | 'binding'
  | 'gestaltField'
  | 'materialField'
  | 'materialAllocation';

export type V2DependencyNodeId = 'carrierInput' | 'donorInput' | 'transferProfile' | V2StageId;

export type V2FreshnessMetaKey =
  | 'skeletonMeta'
  | 'continuityMeta'
  | 'donorAnalysisMeta'
  | 'donorAtlasMeta'
  | 'bindingMeta'
  | 'gestaltFieldMeta'
  | 'materialFieldMeta'
  | 'materialAllocationMeta';

export interface CarrierDonorV2StateLike {
  skeleton: unknown;
  summary: unknown;
  continuityGraph: unknown;
  continuitySummary: unknown;
  donorAnchors: unknown[];
  donorTensor: unknown;
  donorSummary: unknown;
  donorAtlas: unknown;
  donorAtlasSummary: unknown;
  gestaltField: unknown;
  gestaltFieldSummary: unknown;
  materialField: unknown;
  materialFieldSummary: unknown;
  materialAllocationPreview: unknown;
  materialAllocationSummary: unknown;
  bindingPreview: unknown[];
  bindingSummary: unknown;
  overlayVisible: boolean;
  continuityOverlayVisible: boolean;
  bindingOverlayVisible: boolean;
  busy: string;
  transferPresetId: TransferMacroPresetId | string;
  transferMacroAxes: TransferMacroAxes;
  transferProfile: unknown;
  donorUseMode: DonorUseMode | string;
  freshness: V2FreshnessState;
  [key: string]: unknown;
}

export function createMissingFreshnessMeta(reason = ''): V2StageMeta {
  return { status: 'missing', fingerprint: null, reason, lastError: null };
}

export function createInitialFreshnessState(): V2FreshnessState {
  return {
    carrierInput: null,
    donorInput: null,
    skeletonMeta: createMissingFreshnessMeta('No carrier skeleton available yet.'),
    continuityMeta: createMissingFreshnessMeta('No continuity analysis available yet.'),
    donorAnalysisMeta: createMissingFreshnessMeta('No donor analysis available yet.'),
    donorAtlasMeta: createMissingFreshnessMeta('No donor atlas available yet.'),
    bindingMeta: createMissingFreshnessMeta('No binding preview available yet.'),
    gestaltFieldMeta: createMissingFreshnessMeta('No Gestalt field available yet.'),
    materialFieldMeta: createMissingFreshnessMeta('No material field available yet.'),
    materialAllocationMeta: createMissingFreshnessMeta('No material allocation available yet.'),
    renderEligibility: { canPreviewV2: false, reason: 'V2 preview not ready yet.' },
  };
}

export function formatFreshnessReason(meta: V2StageMeta, fallback: string): string {
  return meta.status === 'building'
    ? 'V2 derivations are currently being updated.'
    : meta.status === 'dirty'
      ? 'V2 derivations are updated automatically.'
      : meta.status === 'error'
        ? meta.lastError || meta.reason || 'V2 derivation failed.'
        : meta.reason || fallback;
}

export function evaluateV2RenderEligibility(
  state: Pick<CarrierDonorV2StateLike, 'freshness' | 'donorUseMode' | 'busy'>
): V2RenderEligibility {
  const f = state.freshness;
  const isRaw = state.donorUseMode === 'raw_texture_overlay';
  const errMeta =
    [
      f.skeletonMeta,
      f.continuityMeta,
      f.gestaltFieldMeta,
      f.donorAnalysisMeta,
      f.donorAtlasMeta,
      isRaw ? f.materialFieldMeta : null,
      isRaw ? f.materialAllocationMeta : null,
      f.bindingMeta,
    ].find((m) => m?.status === 'error') ?? null;

  if (errMeta) {
    return { canPreviewV2: false, reason: errMeta.lastError || errMeta.reason || 'V2 derivation failed.' };
  }
  if (state.busy !== 'none') {
    return { canPreviewV2: false, reason: 'v2 derivations are currently being updated.' };
  }
  if (f.continuityMeta.status === 'dirty' || f.continuityMeta.status === 'building') {
    return {
      canPreviewV2: false,
      reason: formatFreshnessReason(f.continuityMeta, 'Continuity analysis is being updated.'),
    };
  }

  const required: Array<{ meta: V2StageMeta; fallback: string }> = [
    { meta: f.skeletonMeta, fallback: 'Carrier analysis is not available yet.' },
    { meta: f.gestaltFieldMeta, fallback: 'Carrier analysis is not available yet.' },
    { meta: f.donorAnalysisMeta, fallback: 'Donor atlas is not available yet.' },
    { meta: f.donorAtlasMeta, fallback: 'Donor atlas is not available yet.' },
    { meta: f.bindingMeta, fallback: 'Synthetic mapping is not available yet.' },
  ];
  if (isRaw) {
    required.push(
      {
        meta: f.materialFieldMeta,
        fallback: 'Raw Texture Layer also requires the donor material field.',
      },
      {
        meta: f.materialAllocationMeta,
        fallback: 'Raw Texture Layer also requires material allocation.',
      }
    );
  }
  const notReady = required.find(({ meta }) => meta.status !== 'ready');
  return notReady
    ? { canPreviewV2: false, reason: formatFreshnessReason(notReady.meta, notReady.fallback) }
    : {
        canPreviewV2: true,
        reason: isRaw
          ? 'V2 preview ready · Raw Texture Layer is explicitly active.'
          : state.donorUseMode === 'timbre_projection'
            ? 'Donor Projection ready.'
            : 'V2 preview ready · synthetic pigment without Raw Texture Layer.',
      };
}

export const V2_FRESHNESS_META_KEYS: Record<V2StageId, V2FreshnessMetaKey> = {
  skeleton: 'skeletonMeta',
  continuity: 'continuityMeta',
  donorAnalysis: 'donorAnalysisMeta',
  donorAtlas: 'donorAtlasMeta',
  binding: 'bindingMeta',
  gestaltField: 'gestaltFieldMeta',
  materialField: 'materialFieldMeta',
  materialAllocation: 'materialAllocationMeta',
};

export const V2_FRESHNESS_DEPS: Readonly<Record<V2DependencyNodeId, readonly V2StageId[]>> =
  Object.freeze({
    carrierInput: ['skeleton', 'continuity'],
    donorInput: ['donorAnalysis'],
    transferProfile: ['materialAllocation'],
    skeleton: ['binding', 'gestaltField'],
    continuity: [],
    donorAnalysis: ['donorAtlas'],
    donorAtlas: ['binding', 'materialField'],
    binding: [],
    gestaltField: ['materialAllocation'],
    materialField: ['materialAllocation'],
    materialAllocation: [],
  });

export function collectDependentV2Stages(root: V2DependencyNodeId): V2StageId[] {
  const result: V2StageId[] = [];
  const seen = new Set<V2StageId>();
  const queue: V2DependencyNodeId[] = [root];
  while (queue.length) {
    const current = queue.shift()!;
    for (const next of V2_FRESHNESS_DEPS[current]) {
      if (!seen.has(next)) {
        seen.add(next);
        result.push(next);
        queue.push(next);
      }
    }
  }
  return result;
}

export function hasV2StageOutput(state: CarrierDonorV2StateLike, stage: V2StageId): boolean {
  switch (stage) {
    case 'skeleton':
      return !!state.skeleton;
    case 'continuity':
      return !!state.continuityGraph;
    case 'donorAnalysis':
      return !!state.donorTensor;
    case 'donorAtlas':
      return !!state.donorAtlas;
    case 'binding':
      return state.bindingPreview.length > 0;
    case 'gestaltField':
      return !!state.gestaltField;
    case 'materialField':
      return !!state.materialField;
    case 'materialAllocation':
      return !!state.materialAllocationPreview;
  }
}

export function invalidateV2Stages(
  state: CarrierDonorV2StateLike,
  root: V2DependencyNodeId,
  reasons: Partial<Record<V2StageId, string>>
): V2FreshnessState {
  const next: V2FreshnessState = { ...state.freshness };
  for (const stage of collectDependentV2Stages(root)) {
    const metaKey = V2_FRESHNESS_META_KEYS[stage];
    const prev = next[metaKey];
    next[metaKey] = {
      ...prev,
      status: hasV2StageOutput(state, stage) ? 'dirty' : 'missing',
      reason: reasons[stage] ?? prev.reason,
      lastError: null,
    };
  }
  return next;
}

export function refreshV2Eligibility<T extends CarrierDonorV2StateLike>(state: T): T {
  state.freshness.renderEligibility = evaluateV2RenderEligibility(state);
  return state;
}

export function markCarrierV2Dirty<T extends CarrierDonorV2StateLike>(
  state: T,
  carrierInput: V2FreshnessFingerprint | null,
  reason = 'Workbench has changed.'
): T {
  const invalidated = invalidateV2Stages(state, 'carrierInput', {
    skeleton: reason,
    continuity: state.continuityGraph
      ? 'Continuity is no longer synchronized with the Carrier skeleton.'
      : 'No continuity analysis available yet.',
    binding: 'Mapping must be recalculated after the carrier changes.',
    gestaltField: state.gestaltField
      ? 'Gestalt field is no longer synchronized with the carrier skeleton.'
      : 'No Gestalt field available yet.',
    materialAllocation: state.materialAllocationPreview
      ? 'Material allocation must be recalculated after the carrier changes.'
      : 'No material allocation available yet.',
  });
  return refreshV2Eligibility({ ...state, freshness: { ...invalidated, carrierInput } });
}

export function markDonorV2Dirty<T extends CarrierDonorV2StateLike>(
  state: T,
  donorInput: V2FreshnessFingerprint | null,
  reason = 'Donor source has changed.'
): T {
  const invalidated = invalidateV2Stages(state, 'donorInput', {
    donorAnalysis: reason,
    donorAtlas: state.donorAtlas
      ? 'Atlas must be regenerated after changing the donor.'
      : 'No donor atlas available yet.',
    binding: 'Mapping must be regenerated after changing the donor.',
    materialField: state.materialField
      ? 'Material field is no longer synchronized with the donor atlas.'
      : 'No material field available yet.',
    materialAllocation: state.materialAllocationPreview
      ? 'Material allocation must be regenerated after changing the donor.'
      : 'No material allocation available yet.',
  });
  return refreshV2Eligibility({ ...state, freshness: { ...invalidated, donorInput } });
}

export function beginCarrierSkeletonBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  carrierInput: V2FreshnessFingerprint | null
): T {
  return refreshV2Eligibility({
    ...state,
    busy: 'carrier',
    freshness: {
      ...state.freshness,
      carrierInput,
      skeletonMeta: {
        ...state.freshness.skeletonMeta,
        status: 'building',
        reason: 'Calculating carrier skeleton …',
        lastError: null,
      },
      continuityMeta: {
        ...state.freshness.continuityMeta,
        status: 'building',
        reason: 'Calculating continuity graph …',
        lastError: null,
      },
    },
  });
}

export function finishCarrierSkeletonBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  carrierInput: V2FreshnessFingerprint | null,
  skeleton: unknown,
  summary: unknown,
  continuityGraph: unknown,
  continuitySummary: unknown
): T {
  return refreshV2Eligibility({
    ...state,
    skeleton,
    summary,
    continuityGraph,
    continuitySummary,
    gestaltField: null,
    gestaltFieldSummary: null,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    overlayVisible: state.overlayVisible,
    continuityOverlayVisible: state.continuityOverlayVisible,
    busy: 'none',
    freshness: {
      ...state.freshness,
      carrierInput,
      skeletonMeta: {
        status: 'ready',
        fingerprint: carrierInput,
        reason: 'Carrier skeleton is up to date.',
        lastError: null,
      },
      continuityMeta: continuityGraph
        ? {
            status: 'ready',
            fingerprint: carrierInput,
            reason: 'Continuity graph is current.',
            lastError: null,
          }
        : {
            status: 'missing',
            fingerprint: null,
            reason: 'No continuity graph available.',
            lastError: null,
          },
      bindingMeta: {
        ...state.freshness.bindingMeta,
        status: state.donorAtlas ? 'dirty' : 'missing',
        reason: state.donorAtlas
          ? 'Binding must be recalculated after a new carrier analysis.'
          : 'Binding not possible yet: Donor Atlas missing.',
        lastError: null,
      },
      gestaltFieldMeta: {
        status: 'missing',
        fingerprint: null,
        reason: 'Shape field must be rebuilt from the new carrier skeleton.',
        lastError: null,
      },
      materialAllocationMeta: {
        status: 'missing',
        fingerprint: null,
        reason: 'Material allocation requires a current shape field.',
        lastError: null,
      },
    },
  });
}

export function failCarrierSkeletonBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  error: string | null
): T {
  return refreshV2Eligibility({
    ...state,
    busy: 'none',
    freshness: {
      ...state.freshness,
      skeletonMeta: {
        ...state.freshness.skeletonMeta,
        status: 'error',
        reason: 'Carrier skeleton could not be calculated.',
        lastError: error,
      },
      continuityMeta: {
        ...state.freshness.continuityMeta,
        status: 'error',
        reason: 'Continuity graph could not be calculated.',
        lastError: error,
      },
    },
  });
}

export function beginDonorAnalysisBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  donorInput: V2FreshnessFingerprint | null
): T {
  return refreshV2Eligibility({
    ...state,
    busy: 'donor',
    freshness: {
      ...state.freshness,
      donorInput,
      donorAnalysisMeta: {
        ...state.freshness.donorAnalysisMeta,
        status: 'building',
        reason: 'Calculating donor analysis …',
        lastError: null,
      },
    },
  });
}

export function finishDonorAnalysisBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  donorInput: V2FreshnessFingerprint | null,
  donorAnchors: unknown[],
  donorTensor: unknown,
  donorSummary: unknown
): T {
  return refreshV2Eligibility({
    ...state,
    donorAnchors,
    donorTensor,
    donorSummary,
    donorAtlas: null,
    donorAtlasSummary: null,
    materialField: null,
    materialFieldSummary: null,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    bindingPreview: [],
    bindingSummary: null,
    bindingOverlayVisible: false,
    busy: 'none',
    freshness: {
      ...state.freshness,
      donorInput,
      donorAnalysisMeta: {
        status: 'ready',
        fingerprint: donorInput,
        reason: 'Donor analysis is up to date.',
        lastError: null,
      },
      donorAtlasMeta: {
        status: 'missing',
        fingerprint: null,
        reason: 'Atlas must be rebuilt from the new donor analysis.',
        lastError: null,
      },
      materialFieldMeta: {
        status: 'missing',
        fingerprint: null,
        reason: 'Material field requires a current donor atlas.',
        lastError: null,
      },
      materialAllocationMeta: {
        status: 'missing',
        fingerprint: null,
        reason: 'Material allocation requires a current material field.',
        lastError: null,
      },
      bindingMeta: {
        status: 'missing',
        fingerprint: null,
        reason: 'Binding requires a current donor atlas.',
        lastError: null,
      },
    },
  });
}

export function failDonorAnalysisBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  error: string | null
): T {
  return refreshV2Eligibility({
    ...state,
    busy: 'none',
    freshness: {
      ...state.freshness,
      donorAnalysisMeta: {
        ...state.freshness.donorAnalysisMeta,
        status: 'error',
        reason: 'Donor analysis could not be calculated.',
        lastError: error,
      },
    },
  });
}

export function beginDonorAtlasBuild<T extends CarrierDonorV2StateLike>(state: T): T {
  return refreshV2Eligibility({
    ...state,
    busy: 'donor',
    freshness: {
      ...state.freshness,
      donorAtlasMeta: {
        ...state.freshness.donorAtlasMeta,
        status: 'building',
        reason: 'Building donor atlas …',
        lastError: null,
      },
    },
  });
}

export function finishDonorAtlasBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  donorAtlas: unknown,
  donorAtlasSummary: unknown
): T {
  const fp = state.freshness.donorInput;
  return refreshV2Eligibility({
    ...state,
    donorAtlas,
    donorAtlasSummary,
    materialField: null,
    materialFieldSummary: null,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    bindingPreview: [],
    bindingSummary: null,
    bindingOverlayVisible: false,
    busy: 'none',
    freshness: {
      ...state.freshness,
      donorAtlasMeta: {
        status: 'ready',
        fingerprint: fp,
        reason: 'Donor atlas is up to date.',
        lastError: null,
      },
      materialFieldMeta: {
        status: 'missing',
        fingerprint: null,
        reason: 'Material field must be built from the current donor atlas.',
        lastError: null,
      },
      materialAllocationMeta: {
        status: 'missing',
        fingerprint: null,
        reason: 'Material allocation requires a current material field.',
        lastError: null,
      },
      bindingMeta: {
        status: state.skeleton ? 'dirty' : 'missing',
        fingerprint: null,
        reason: state.skeleton
          ? 'Binding must be recalculated on the current atlas.'
          : 'Binding not possible yet: Carrier Skeleton missing.',
        lastError: null,
      },
    },
  });
}

export function failDonorAtlasBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  error: string | null
): T {
  return refreshV2Eligibility({
    ...state,
    busy: 'none',
    freshness: {
      ...state.freshness,
      donorAtlasMeta: {
        ...state.freshness.donorAtlasMeta,
        status: 'error',
        reason: 'Donor atlas could not be built.',
        lastError: error,
      },
    },
  });
}

export function beginGestaltFieldBuild<T extends CarrierDonorV2StateLike>(state: T): T {
  return refreshV2Eligibility({
    ...state,
    freshness: {
      ...state.freshness,
      gestaltFieldMeta: {
        ...state.freshness.gestaltFieldMeta,
        status: 'building',
        reason: 'Building shape field …',
        lastError: null,
      },
    },
  });
}

export function finishGestaltFieldBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  gestaltField: unknown,
  gestaltFieldSummary: unknown
): T {
  const fp = state.freshness.skeletonMeta.fingerprint;
  return refreshV2Eligibility({
    ...state,
    gestaltField,
    gestaltFieldSummary,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    freshness: {
      ...state.freshness,
      gestaltFieldMeta: {
        status: 'ready',
        fingerprint: fp,
        reason: 'Figure field is up to date.',
        lastError: null,
      },
      materialAllocationMeta: {
        status: state.materialField ? 'dirty' : 'missing',
        fingerprint: null,
        reason: state.materialField
          ? 'Material Allocation must be recalculated with the current shape field.'
          : 'Material Allocation requires a material field.',
        lastError: null,
      },
    },
  });
}

export function failGestaltFieldBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  error: string | null
): T {
  return refreshV2Eligibility({
    ...state,
    freshness: {
      ...state.freshness,
      gestaltFieldMeta: {
        ...state.freshness.gestaltFieldMeta,
        status: 'error',
        reason: 'Shape field could not be built.',
        lastError: error,
      },
    },
  });
}

export function beginMaterialFieldBuild<T extends CarrierDonorV2StateLike>(state: T): T {
  return refreshV2Eligibility({
    ...state,
    freshness: {
      ...state.freshness,
      materialFieldMeta: {
        ...state.freshness.materialFieldMeta,
        status: 'building',
        reason: 'Building material field …',
        lastError: null,
      },
    },
  });
}

export function finishMaterialFieldBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  materialField: unknown,
  materialFieldSummary: unknown
): T {
  const fp = state.freshness.donorAtlasMeta.fingerprint;
  return refreshV2Eligibility({
    ...state,
    materialField,
    materialFieldSummary,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    freshness: {
      ...state.freshness,
      materialFieldMeta: {
        status: 'ready',
        fingerprint: fp,
        reason: 'Material field is up to date.',
        lastError: null,
      },
      materialAllocationMeta: {
        status: state.gestaltField ? 'dirty' : 'missing',
        fingerprint: null,
        reason: state.gestaltField
          ? 'Material Allocation must be recalculated with the current material field.'
          : 'Material Allocation requires a shape field.',
        lastError: null,
      },
    },
  });
}

export function failMaterialFieldBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  error: string | null
): T {
  return refreshV2Eligibility({
    ...state,
    freshness: {
      ...state.freshness,
      materialFieldMeta: {
        ...state.freshness.materialFieldMeta,
        status: 'error',
        reason: 'Material field could not be built.',
        lastError: error,
      },
    },
  });
}

export function beginMaterialAllocationBuild<T extends CarrierDonorV2StateLike>(state: T): T {
  return refreshV2Eligibility({
    ...state,
    freshness: {
      ...state.freshness,
      materialAllocationMeta: {
        ...state.freshness.materialAllocationMeta,
        status: 'building',
        reason: 'Calculating material allocation …',
        lastError: null,
      },
    },
  });
}

export function finishMaterialAllocationBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  materialAllocationPreview: unknown,
  materialAllocationSummary: unknown,
  nowMs: number = Date.now()
): T {
  const gf = state.freshness.gestaltFieldMeta.fingerprint;
  const mf = state.freshness.materialFieldMeta.fingerprint;
  const fp: V2FreshnessFingerprint | null =
    gf && mf ? { key: `materialAllocation:${gf.key}:${mf.key}`, updatedAt: nowMs } : null;
  return refreshV2Eligibility({
    ...state,
    materialAllocationPreview,
    materialAllocationSummary,
    freshness: {
      ...state.freshness,
      materialAllocationMeta: {
        status: 'ready',
        fingerprint: fp,
        reason: 'Material allocation is up to date.',
        lastError: null,
      },
    },
  });
}

export function failMaterialAllocationBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  error: string | null
): T {
  return refreshV2Eligibility({
    ...state,
    freshness: {
      ...state.freshness,
      materialAllocationMeta: {
        ...state.freshness.materialAllocationMeta,
        status: 'error',
        reason: 'Material allocation could not be calculated.',
        lastError: error,
      },
    },
  });
}

export function beginBindingBuild<T extends CarrierDonorV2StateLike>(state: T): T {
  return refreshV2Eligibility({
    ...state,
    busy: 'binding',
    freshness: {
      ...state.freshness,
      bindingMeta: {
        ...state.freshness.bindingMeta,
        status: 'building',
        reason: 'Calculating binding preview …',
        lastError: null,
      },
    },
  });
}

export function finishBindingBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  bindingPreview: unknown[],
  bindingSummary: unknown,
  nowMs: number = Date.now()
): T {
  const sk = state.freshness.skeletonMeta.fingerprint;
  const da = state.freshness.donorAtlasMeta.fingerprint;
  const fp: V2FreshnessFingerprint | null =
    sk && da ? { key: `binding:${sk.key}:${da.key}`, updatedAt: nowMs } : null;
  return refreshV2Eligibility({
    ...state,
    bindingPreview,
    bindingSummary,
    bindingOverlayVisible: state.bindingOverlayVisible,
    busy: 'none',
    freshness: {
      ...state.freshness,
      bindingMeta: {
        status: 'ready',
        fingerprint: fp,
        reason: 'Binding preview is up to date.',
        lastError: null,
      },
    },
  });
}

export function failBindingBuild<T extends CarrierDonorV2StateLike>(
  state: T,
  error: string | null
): T {
  return refreshV2Eligibility({
    ...state,
    busy: 'none',
    freshness: {
      ...state.freshness,
      bindingMeta: {
        ...state.freshness.bindingMeta,
        status: 'error',
        reason: 'Binding preview could not be calculated.',
        lastError: error,
      },
    },
  });
}

export function recomputeV2Eligibility<T extends CarrierDonorV2StateLike>(state: T): T {
  return refreshV2Eligibility({ ...state, freshness: { ...state.freshness } });
}

export function applyV2TransferPreset<T extends CarrierDonorV2StateLike>(
  state: T,
  presetId: TransferMacroPresetId,
  resolveProfileFn: (arg: { presetId: TransferMacroPresetId; macro: TransferMacroAxes }) => unknown
): T {
  const macro = getTransferMacroPreset(presetId);
  return refreshV2Eligibility({
    ...state,
    transferPresetId: presetId,
    transferMacroAxes: macro,
    transferProfile: resolveProfileFn({ presetId, macro }),
    freshness: invalidateV2Stages(state, 'transferProfile', {
      materialAllocation:
        'Material allocation is automatically rebuilt using the new transfer profile.',
    }),
  });
}

export function applyV2TransferMacroAxes<T extends CarrierDonorV2StateLike>(
  state: T,
  patch: Partial<TransferMacroAxes>,
  resolveProfileFn: (arg: { presetId: 'custom'; macro: TransferMacroAxes }) => unknown
): T {
  const macro = sanitizeTransferMacroAxes({ ...state.transferMacroAxes, ...patch });
  return refreshV2Eligibility({
    ...state,
    transferPresetId: 'custom',
    transferMacroAxes: macro,
    transferProfile: resolveProfileFn({ presetId: 'custom', macro }),
    freshness: invalidateV2Stages(state, 'transferProfile', {
      materialAllocation:
        'Material allocation is automatically rebuilt using the new transfer values.',
    }),
  });
}

export function setV2DonorUseMode<T extends CarrierDonorV2StateLike>(
  state: T,
  donorUseMode: DonorUseMode | string
): T {
  return refreshV2Eligibility({ ...state, donorUseMode });
}

export type BodySourceMode =
  | 'raw_oscillator'
  | 'neutral_pigment'
  | 'audio_donor'
  | 'legacy_direct'
  | 'harmonic_xplore'
  | 'spektral_synthese';

export interface BodySourceModelSpec {
  mode: BodySourceMode;
  label: string;
  role: string;
  requiresAudioDonor: boolean;
  providesSyntheticPigment: boolean;
  providesDonorTensor: boolean;
  mayRenderAudioBody: boolean;
  isFallback: boolean;
  summary: string;
  guardrail: string;
}

export const BODY_SOURCE_MODELS: Record<BodySourceMode, BodySourceModelSpec> = {
  raw_oscillator: {
    mode: 'raw_oscillator',
    label: 'Raw Oscillator',
    role: 'direct-synth-source',
    requiresAudioDonor: false,
    providesSyntheticPigment: false,
    providesDonorTensor: false,
    mayRenderAudioBody: false,
    isFallback: false,
    summary:
      'Deliberately donorless abstract synth/darkpsy body for direct listening-mode send paths.',
    guardrail:
      'Raw Oscillator is neither neutral_pigment nor audio_donor; omitting timbre extraction is an aesthetic choice here.',
  },
  neutral_pigment: {
    mode: 'neutral_pigment',
    label: 'Neutral-Pigment',
    role: 'neutral-synthetic-pigment',
    requiresAudioDonor: false,
    providesSyntheticPigment: true,
    providesDonorTensor: true,
    mayRenderAudioBody: false,
    isFallback: false,
    summary:
      'Synthetic donor/pigment stub from Branch B: carrier readings can be prepared without claiming real timbre extraction.',
    guardrail:
      'Neutral Pigment must not replace Raw Oscillator and must not be labeled as genuine audio-donor analysis.',
  },
  audio_donor: {
    mode: 'audio_donor',
    label: 'Audio-Donor',
    role: 'audio-donor-analysis',
    requiresAudioDonor: true,
    providesSyntheticPigment: false,
    providesDonorTensor: true,
    mayRenderAudioBody: true,
    isFallback: false,
    summary:
      'Rudimentary donor-informed V2 path; it may become more timbrally developed later but remains optional for now.',
    guardrail:
      'Audio Donor must not silently become a prerequisite for every Carrier interpretation.',
  },
  legacy_direct: {
    mode: 'legacy_direct',
    label: '5.69 Legacy',
    role: 'legacy-direct-source',
    requiresAudioDonor: false,
    providesSyntheticPigment: false,
    providesDonorTensor: false,
    mayRenderAudioBody: false,
    isFallback: true,
    summary: 'Preserved 5.69 direct reading / Legacy Supernote as an explicit compatibility body.',
    guardrail:
      'Legacy Direct remains limited to 5.69 compatibility and must be labeled neither as active Antonia nor as Raw Oscillator.',
  },
  harmonic_xplore: {
    mode: 'harmonic_xplore',
    label: 'HarmonicXplorE Direct',
    role: 'harmonic-xplore-source',
    requiresAudioDonor: false,
    providesSyntheticPigment: false,
    providesDonorTensor: false,
    mayRenderAudioBody: true,
    isFallback: false,
    summary:
      'Alien ratio/geometry sound body: HarmonicXplorE may sound distinctly different as its own carrier-timbre renderer.',
    guardrail:
      'HarmonicXplorE Direct may reshape the legacy Synth Lab, but must not change Main Room, Wave Starter, or burst parameters, nor claim audio truth for mPRG.',
  },
  spektral_synthese: {
    mode: 'spektral_synthese',
    label: 'Spectral Synthesis',
    role: 'spektral-synthese-source',
    requiresAudioDonor: false,
    providesSyntheticPigment: false,
    providesDonorTensor: false,
    mayRenderAudioBody: true,
    isFallback: false,
    summary:
      'Descriptor-informed image body: density, contrast, center of mass, and edges modulate an HX-compatible direct body.',
    guardrail:
      'Spectral Synthesis is an explicit interpretation; it must not silently become the HarmonicXplorE default or a Pure Dieter replacement.',
  },
};

export function resolveBodySourceModel(mode: string): BodySourceModelSpec {
  return (BODY_SOURCE_MODELS as Record<string, BodySourceModelSpec>)[mode] ?? BODY_SOURCE_MODELS.raw_oscillator;
}

