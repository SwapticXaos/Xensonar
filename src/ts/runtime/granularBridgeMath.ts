/**
 * TS-MOD-24: Root-Follow Granular Bridge Math, Material Audio Profiling & Tonal Anchor Helpers
 *
 * Extracted from src/runtime/instrument/11_recording_and_granular_controls.js.
 * Pure, deterministic TypeScript module (compiled standalone to __XenTs_granularBridgeMath).
 * Zero DOM/WebAudio/localStorage side effects; zero window.__* writes.
 */

import type { AudioSeconds, FrequencyHz, Milliseconds, NormalizedUnit } from '../core/units';

export type MaterialFitRoute = 'direct-root-follow-audio' | 'spectralforge-carrier-donor';
export type MaterialSourceRole =
  | 'root-follow-audio'
  | 'spectralforge-donor'
  | 'spectralforge-render'
  | 'unknown';
export type MaterialFitKind =
  | 'synthetic-smoothness'
  | 'coherent-body'
  | 'transient-texture'
  | 'articulated-fragment';

export type GranularPresetName = 'smooth' | 'flowing' | 'grainy';
export type GranularPresetId = GranularPresetName | 'custom';
export type GranularPowerMode = 'safe' | 'balanced' | 'rich' | 'edge' | 'custom';
export type GranularQualityMode = 'base' | 'fragment';

export interface RoleWeights {
  ordered: NormalizedUnit | number;
  body: NormalizedUnit | number;
  residual: NormalizedUnit | number;
  transient: NormalizedUnit | number;
}

export interface CarrierReading {
  carrierRespect: number;
  donorMaterialLoad: number;
  attackBias: number;
  releaseBias: number;
  brightnessBias: number;
  residualDust: number;
  transientPulse: number;
  bodyContinuity: number;
  roleWeights: RoleWeights;
}

export interface MaterialProfileInput {
  route?: unknown;
  sourceRole?: unknown;
  durationSec: AudioSeconds | number;
  rmsMean: number;
  rmsVariance: number;
  transientScore: number;
  brightnessScore: number;
  sustainScore: number;
}

export interface MaterialAudioProfile {
  version: 1;
  route: MaterialFitRoute;
  sourceRole: MaterialSourceRole;
  fitKind: MaterialFitKind;
  durationSec: number;
  rmsMean: number;
  rmsVariance: number;
  transientScore: number;
  brightnessScore: number;
  sustainScore: number;
  smoothness: number;
  articulation: number;
  carrierReading: CarrierReading;
  summary: string;
}

export interface PcmAnalysisOptions {
  route?: unknown;
  sourceRole?: unknown;
  startSec?: AudioSeconds | number;
  durationSec?: AudioSeconds | number;
  name?: string;
}

export interface AudioBufferLike {
  readonly numberOfChannels: number;
  readonly length: number;
  readonly sampleRate: number;
  readonly duration: number;
  getChannelData(channel: number): Float32Array;
}

export interface GranularBounds {
  readonly min: number;
  readonly max: number;
}

export interface GranularPowerPreset {
  powerMode: GranularPowerMode;
  windowMs: Milliseconds | number;
  stepMs: Milliseconds | number;
  leadMs: Milliseconds | number;
  startLeadMs: Milliseconds | number;
  microDensity: number;
  sourceSpread: number;
  jitter: number;
  maxGrainsPerWindow: number;
}

export interface GranularSettings {
  preset: GranularPresetId;
  powerMode: GranularPowerMode;
  windowMs: number;
  stepMs: number;
  leadMs: number;
  startLeadMs: number;
  qualityMode: GranularQualityMode;
  microDensity: number;
  sourceSpread: number;
  jitter: number;
  maxGrainsPerWindow: number;
}

export interface GranularWorkletTuning {
  grainWindowScale: number;
  grainSpacingScale: number;
  jitterScale: number;
  sourceDurationScale: number;
  maxGrains: number;
  microCutSafety: boolean;
  microCutSearchRadiusMs: number;
  sourceStartGuardMs: number;
  grainTimeDitherMs: number;
  grainSourceDitherMs: number;
}

export interface GranularBridgeProfile {
  version: 1;
  route: MaterialFitRoute;
  fitKind: MaterialFitKind;
  smoothness: number;
  articulation: number;
  brightness: number;
  sustain: number;
  carrierRespect: number;
  donorMaterialLoad: number;
  recommendedSettings: GranularSettings;
  summary: string;
  materialProfile: MaterialAudioProfile;
}

export interface MaterialBridgePayload {
  durationSec: number;
  rmsMean: number;
  rmsVariance: number;
  transientScore: number;
  brightnessScore: number;
  sustainScore: number;
  fitRoute: MaterialFitRoute;
  bridgeProfile: GranularBridgeProfile;
  materialProfile: MaterialAudioProfile;
  recommendedSettings: GranularSettings;
  summary: string;
}

export type TonalAnchor =
  | { mode: 'flexible' }
  | { mode: 'fixed-hz'; rootHz: FrequencyHz | number };

export function clampRange(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
}

export function clampUnit(value: number): number {
  return clampRange(value, 0, 1);
}

export function normalizeFitRoute(value: unknown): MaterialFitRoute {
  return value === 'spectralforge-carrier-donor'
    ? 'spectralforge-carrier-donor'
    : 'direct-root-follow-audio';
}

export function normalizeSourceRole(value: unknown): MaterialSourceRole {
  return value === 'root-follow-audio' ||
    value === 'spectralforge-donor' ||
    value === 'spectralforge-render' ||
    value === 'unknown'
    ? value
    : 'unknown';
}

export function normalizeRoleWeights(weights: RoleWeights): RoleWeights {
  const ordered = Math.max(0, weights.ordered);
  const body = Math.max(0, weights.body);
  const residual = Math.max(0, weights.residual);
  const transient = Math.max(0, weights.transient);
  const sum = Math.max(1e-4, ordered + body + residual + transient);
  return {
    ordered: ordered / sum,
    body: body / sum,
    residual: residual / sum,
    transient: transient / sum,
  };
}

export function buildMaterialProfile(input: MaterialProfileInput): MaterialAudioProfile {
  const route = normalizeFitRoute(input.route);
  const sourceRole = normalizeSourceRole(input.sourceRole);
  const transientScore = clampUnit(input.transientScore);
  const brightnessScore = clampUnit(input.brightnessScore);
  const sustainScore = clampUnit(input.sustainScore);
  const baseSmooth = clampUnit(1 - transientScore * 0.62 - brightnessScore * 0.22 + sustainScore * 0.18);
  const baseArtic = clampUnit(transientScore * 0.72 + brightnessScore * 0.28);
  const carrierRespect = clampUnit(
    route === 'spectralforge-carrier-donor'
      ? 0.72 + baseSmooth * 0.22 - baseArtic * 0.08
      : 0.48 + baseSmooth * 0.32
  );
  const donorMaterialLoad = clampUnit(
    route === 'spectralforge-carrier-donor'
      ? 0.38 + brightnessScore * 0.22 + transientScore * 0.18 + (1 - sustainScore) * 0.08
      : 0.58 + baseArtic * 0.28
  );
  const smoothness =
    route === 'spectralforge-carrier-donor'
      ? clampUnit(baseSmooth * 0.78 + carrierRespect * 0.22)
      : baseSmooth;
  const articulation =
    route === 'spectralforge-carrier-donor'
      ? clampUnit(baseArtic * 0.72 + donorMaterialLoad * 0.18)
      : baseArtic;
  const isArticulated = articulation > 0.68 && smoothness < 0.74;
  const fitKind: MaterialFitKind =
    route === 'spectralforge-carrier-donor'
      ? smoothness > 0.72
        ? 'synthetic-smoothness'
        : isArticulated
          ? 'articulated-fragment'
          : 'coherent-body'
      : isArticulated
        ? transientScore > 0.72
          ? 'transient-texture'
          : 'articulated-fragment'
        : smoothness > 0.78
          ? 'synthetic-smoothness'
          : 'coherent-body';

  const roleWeights = normalizeRoleWeights({
    ordered: 0.22 + smoothness * 0.48 + sustainScore * 0.18,
    body: 0.34 + sustainScore * 0.42 + carrierRespect * 0.16,
    residual: 0.16 + brightnessScore * 0.38 + (1 - sustainScore) * 0.16,
    transient: 0.12 + transientScore * 0.58 + articulation * 0.22,
  });

  const carrierReading: CarrierReading = {
    carrierRespect,
    donorMaterialLoad,
    attackBias: clampUnit(0.18 + transientScore * 0.68 + brightnessScore * 0.12),
    releaseBias: clampUnit(0.2 + sustainScore * 0.58 + smoothness * 0.22),
    brightnessBias: brightnessScore,
    residualDust: clampUnit(brightnessScore * 0.55 + (1 - sustainScore) * 0.26 + donorMaterialLoad * 0.12),
    transientPulse: clampUnit(transientScore * 0.74 + articulation * 0.2),
    bodyContinuity: clampUnit(sustainScore * 0.52 + smoothness * 0.36 + carrierRespect * 0.12),
    roleWeights,
  };

  const routeLabel =
    route === 'spectralforge-carrier-donor' ? 'SpectralForge Carrier/Donor' : 'Raw Audio Root Follow';
  const roleLabel =
    sourceRole === 'spectralforge-donor'
      ? 'Donor-Import'
      : sourceRole === 'spectralforge-render'
        ? 'rendered carrier body'
        : sourceRole === 'root-follow-audio'
          ? 'Root-Follow-Audio'
          : 'Audio-Material';
  const fitLabel =
    fitKind === 'synthetic-smoothness'
      ? 'smooth body interpretation'
      : fitKind === 'coherent-body'
        ? 'coherent body interpretation'
        : fitKind === 'transient-texture'
          ? 'Transienten-Textur-Lesart'
          : 'artikulierte Fragment-Lesart';

  return {
    version: 1,
    route,
    sourceRole,
    fitKind,
    durationSec: Math.max(0, input.durationSec),
    rmsMean: Math.max(0, input.rmsMean),
    rmsVariance: Math.max(0, input.rmsVariance),
    transientScore,
    brightnessScore,
    sustainScore,
    smoothness,
    articulation,
    carrierReading,
    summary: `${routeLabel} · ${roleLabel}: ${fitLabel} · transients ${(transientScore * 100).toFixed(0)}% · brightness ${(brightnessScore * 100).toFixed(0)}% · sustain ${(sustainScore * 100).toFixed(0)}%`,
  };
}

export function analyzeMonoPcm(
  samples: ArrayLike<number>,
  sampleRate: number,
  options: PcmAnalysisOptions = {}
): MaterialAudioProfile {
  const sr = Math.max(1, Number.isFinite(sampleRate) ? sampleRate : 44100);
  const start = Math.max(0, Math.floor(Math.max(0, options.startSec ?? 0) * sr));
  const rawEnd =
    options.durationSec && options.durationSec > 0
      ? start + Math.floor(options.durationSec * sr)
      : samples.length;
  const end = Math.max(start + 1, Math.min(samples.length, rawEnd));
  const span = Math.max(1, end - start);
  const frameLen = Math.max(512, Math.min(2048, Math.floor(sr * 0.046)));
  const hop = Math.max(256, Math.floor(frameLen / 2));
  const frameCount = Math.min(1400, Math.max(1, Math.floor((span - frameLen) / hop)));

  let prevRms = 0;
  let rmsSum = 0;
  let rmsSqSum = 0;
  let onsetSum = 0;
  let onsetCount = 0;
  let zcrSum = 0;
  let activeFrames = 0;

  for (let f = 0; f < frameCount; f += 1) {
    const offset = start + f * hop;
    let energy = 0;
    let zcr = 0;
    let prev = 0;
    for (let j = 0; j < frameLen && offset + j < end; j += 1) {
      const sample = Number(samples[offset + j] ?? 0);
      energy += sample * sample;
      if (j > 0 && Math.sign(sample) !== Math.sign(prev) && Math.abs(sample - prev) > 5e-4) {
        zcr += 1;
      }
      prev = sample;
    }
    const rms = Math.sqrt(energy / frameLen);
    rmsSum += rms;
    rmsSqSum += rms * rms;
    if (rms > 0.004) activeFrames += 1;
    const diff = Math.max(0, rms - prevRms);
    if (diff > 0.002) {
      onsetSum += diff;
      onsetCount += 1;
    }
    zcrSum += zcr / frameLen;
    prevRms = rms;
  }

  const denom = Math.max(1, frameCount);
  const rmsMean = rmsSum / denom;
  const rmsVariance = Math.max(0, rmsSqSum / denom - rmsMean * rmsMean);
  const activeRatio = activeFrames / denom;
  const transientScore = clampUnit(
    (onsetSum / Math.max(1, onsetCount) / Math.max(0.006, rmsMean)) * 0.72 +
      (Math.sqrt(rmsVariance) / Math.max(0.006, rmsMean)) * 0.18
  );
  const brightnessScore = clampUnit((zcrSum / denom) * 22);
  const sustainScore = clampUnit(activeRatio * 0.82 + (1 - transientScore) * 0.18);
  const durationSec = Math.max(0, span / sr);

  return buildMaterialProfile({
    route: options.route,
    sourceRole: options.sourceRole,
    durationSec,
    rmsMean,
    rmsVariance,
    transientScore,
    brightnessScore,
    sustainScore,
  });
}

export function analyzeAudioBuffer(
  buffer: AudioBufferLike,
  options: PcmAnalysisOptions = {}
): MaterialAudioProfile {
  const chCount = Math.max(1, Math.min(buffer.numberOfChannels, 2));
  const mono = new Float32Array(buffer.length);
  for (let ch = 0; ch < chCount; ch += 1) {
    const channelData = buffer.getChannelData(ch);
    for (let i = 0; i < buffer.length; i += 1) {
      mono[i] += (channelData[i] ?? 0) / chCount;
    }
  }
  return analyzeMonoPcm(mono, buffer.sampleRate, {
    ...options,
    durationSec: options.durationSec ?? buffer.duration,
  });
}

export const GRANULAR_BOUNDS: Record<
  | 'windowMs'
  | 'stepMs'
  | 'leadMs'
  | 'startLeadMs'
  | 'microDensity'
  | 'sourceSpread'
  | 'jitter'
  | 'maxGrainsPerWindow',
  GranularBounds
> = {
  windowMs: { min: 24, max: 120 },
  stepMs: { min: 8, max: 56 },
  leadMs: { min: 24, max: 132 },
  startLeadMs: { min: 8, max: 56 },
  microDensity: { min: 0.55, max: 1.85 },
  sourceSpread: { min: 0.58, max: 1.55 },
  jitter: { min: 0, max: 1.2 },
  maxGrainsPerWindow: { min: 6, max: 48 },
};

export const GRANULAR_PRESET_IDS: readonly GranularPresetName[] = ['smooth', 'flowing', 'grainy'];

export const GRANULAR_POWER_MODES: Record<GranularPowerMode, GranularPowerPreset> = {
  safe: {
    powerMode: 'safe',
    windowMs: 100,
    stepMs: 24,
    leadMs: 58,
    startLeadMs: 18,
    microDensity: 0.72,
    sourceSpread: 0.72,
    jitter: 0.06,
    maxGrainsPerWindow: 10,
  },
  balanced: {
    powerMode: 'balanced',
    windowMs: 104,
    stepMs: 18,
    leadMs: 64,
    startLeadMs: 18,
    microDensity: 0.92,
    sourceSpread: 0.86,
    jitter: 0.14,
    maxGrainsPerWindow: 18,
  },
  rich: {
    powerMode: 'rich',
    windowMs: 110,
    stepMs: 12,
    leadMs: 72,
    startLeadMs: 22,
    microDensity: 1.16,
    sourceSpread: 1.02,
    jitter: 0.24,
    maxGrainsPerWindow: 28,
  },
  edge: {
    powerMode: 'edge',
    windowMs: 120,
    stepMs: 8,
    leadMs: 84,
    startLeadMs: 24,
    microDensity: 1.28,
    sourceSpread: 1.18,
    jitter: 0.48,
    maxGrainsPerWindow: 34,
  },
  custom: {
    powerMode: 'custom',
    windowMs: 68,
    stepMs: 32,
    leadMs: 64,
    startLeadMs: 18,
    microDensity: 0.92,
    sourceSpread: 0.86,
    jitter: 0.14,
    maxGrainsPerWindow: 18,
  },
};

export const GRANULAR_PRESETS: Record<GranularPresetName, GranularSettings> = {
  smooth: {
    preset: 'smooth',
    powerMode: 'safe',
    windowMs: 120,
    stepMs: 20,
    leadMs: 131,
    startLeadMs: 18,
    qualityMode: 'base',
    microDensity: 1.1,
    sourceSpread: 0.9,
    jitter: 0.02,
    maxGrainsPerWindow: 24,
  },
  flowing: {
    preset: 'flowing',
    powerMode: 'balanced',
    windowMs: 110,
    stepMs: 14,
    leadMs: 131,
    startLeadMs: 18,
    qualityMode: 'fragment',
    microDensity: 1.4,
    sourceSpread: 1.2,
    jitter: 0.3,
    maxGrainsPerWindow: 30,
  },
  grainy: {
    preset: 'grainy',
    powerMode: 'rich',
    windowMs: 48,
    stepMs: 24,
    leadMs: 68,
    startLeadMs: 22,
    qualityMode: 'fragment',
    microDensity: 1.18,
    sourceSpread: 1.12,
    jitter: 0.48,
    maxGrainsPerWindow: 30,
  },
};

export const ELECTRON_FRAGMENT_PRESET: GranularSettings = {
  preset: 'custom',
  powerMode: 'custom',
  windowMs: 120,
  stepMs: 8,
  leadMs: 131,
  startLeadMs: 8,
  qualityMode: 'fragment',
  microDensity: 1.85,
  sourceSpread: 1.53,
  jitter: 0.61,
  maxGrainsPerWindow: 35,
};

export function createElectronFragmentPreset(): GranularSettings {
  return { ...ELECTRON_FRAGMENT_PRESET };
}

export function clampFallback(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, num));
}

export function clampRoundFallback(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  return Math.round(clampFallback(value, min, max, fallback));
}

export function normalizePresetId(value: unknown, fallback: GranularPresetId): GranularPresetId {
  return value === 'smooth' || value === 'flowing' || value === 'grainy' || value === 'custom'
    ? value
    : fallback;
}

export function normalizePowerMode(
  value: unknown,
  fallback: GranularPowerMode
): GranularPowerMode {
  return value === 'safe' ||
    value === 'balanced' ||
    value === 'rich' ||
    value === 'edge' ||
    value === 'custom'
    ? value
    : fallback;
}

export function clampUnitStrict(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function getGranularPresetRef(preset: GranularPresetName): GranularSettings {
  return GRANULAR_PRESETS[preset];
}

export function cloneGranularPreset(preset: GranularPresetName): GranularSettings {
  return { ...GRANULAR_PRESETS[preset] };
}

export function sanitizeGranularSettings(
  raw?: Partial<GranularSettings> | null,
  fallbackPreset: GranularPresetName = 'flowing'
): GranularSettings {
  const base = getGranularPresetRef(fallbackPreset);
  const preset = normalizePresetId(raw?.preset, base.preset);
  const powerMode = normalizePowerMode(raw?.powerMode, base.powerMode);
  return {
    preset,
    powerMode,
    windowMs: clampFallback(raw?.windowMs, GRANULAR_BOUNDS.windowMs.min, GRANULAR_BOUNDS.windowMs.max, base.windowMs),
    stepMs: clampFallback(raw?.stepMs, GRANULAR_BOUNDS.stepMs.min, GRANULAR_BOUNDS.stepMs.max, base.stepMs),
    leadMs: clampFallback(raw?.leadMs, GRANULAR_BOUNDS.leadMs.min, GRANULAR_BOUNDS.leadMs.max, base.leadMs),
    startLeadMs: clampFallback(
      raw?.startLeadMs,
      GRANULAR_BOUNDS.startLeadMs.min,
      GRANULAR_BOUNDS.startLeadMs.max,
      base.startLeadMs
    ),
    qualityMode:
      raw?.qualityMode === 'fragment'
        ? 'fragment'
        : raw?.qualityMode === 'base'
          ? 'base'
          : base.qualityMode,
    microDensity: clampFallback(
      raw?.microDensity,
      GRANULAR_BOUNDS.microDensity.min,
      GRANULAR_BOUNDS.microDensity.max,
      base.microDensity
    ),
    sourceSpread: clampFallback(
      raw?.sourceSpread,
      GRANULAR_BOUNDS.sourceSpread.min,
      GRANULAR_BOUNDS.sourceSpread.max,
      base.sourceSpread
    ),
    jitter: clampFallback(raw?.jitter, GRANULAR_BOUNDS.jitter.min, GRANULAR_BOUNDS.jitter.max, base.jitter),
    maxGrainsPerWindow: clampRoundFallback(
      raw?.maxGrainsPerWindow,
      GRANULAR_BOUNDS.maxGrainsPerWindow.min,
      GRANULAR_BOUNDS.maxGrainsPerWindow.max,
      base.maxGrainsPerWindow
    ),
  };
}

export function applyGranularPowerMode(
  settings: Partial<GranularSettings> | null | undefined,
  powerMode: GranularPowerMode,
  fallbackPreset: GranularPresetName = 'flowing'
): GranularSettings {
  const cur = sanitizeGranularSettings(settings, fallbackPreset);
  const modePreset = GRANULAR_POWER_MODES[powerMode];
  return sanitizeGranularSettings(
    { ...cur, ...modePreset, powerMode, preset: 'custom', qualityMode: cur.qualityMode },
    fallbackPreset
  );
}

export function formatGranularPresetLabel(settings: Pick<GranularSettings, 'preset'>): string {
  return settings.preset === 'smooth'
    ? 'Smooth'
    : settings.preset === 'flowing'
      ? 'Flowing'
      : settings.preset === 'grainy'
        ? 'Grainy'
        : 'Custom';
}

export function formatPowerModeLabel(mode: GranularPowerMode | string): string {
  return mode === 'safe'
    ? 'Direct'
    : mode === 'balanced'
      ? 'Live'
      : mode === 'rich'
        ? 'Body'
        : mode === 'edge'
          ? 'Kante'
          : 'Custom';
}

export function computeGranularOverlap(
  settings: Pick<GranularSettings, 'windowMs' | 'stepMs' | 'microDensity'>
): number {
  return Math.max(1, settings.windowMs / Math.max(1, settings.stepMs)) * Math.max(0.1, settings.microDensity);
}

export function computeGranularLoadIndex(settings: GranularSettings): number {
  const overlap = computeGranularOverlap(settings);
  const qualityMul = settings.qualityMode === 'fragment' ? 1.35 : 1;
  const spreadMul = 0.82 + settings.sourceSpread * 0.18;
  const budgetMul = Math.max(0.5, settings.maxGrainsPerWindow / 32);
  return overlap * qualityMul * spreadMul * budgetMul;
}

export function formatGranularLoadLabel(settings: GranularSettings): string {
  const idx = computeGranularLoadIndex(settings);
  return `${idx < 1.35 ? 'direkt' : idx < 2.4 ? 'live' : idx < 3.6 ? 'koerper' : 'kante'} · ${idx.toFixed(2)}`;
}

export function blendGranularSettings(
  a: GranularSettings,
  b: GranularSettings,
  amount = 0.62
): GranularSettings {
  const t = Math.max(0, Math.min(1, amount));
  const lerpVal = (x: number, y: number): number => x + (y - x) * t;
  return sanitizeGranularSettings(
    {
      preset: 'custom',
      powerMode: 'custom',
      qualityMode: t >= 0.5 ? b.qualityMode : a.qualityMode,
      windowMs: Math.round(lerpVal(a.windowMs, b.windowMs)),
      stepMs: Math.round(lerpVal(a.stepMs, b.stepMs)),
      leadMs: Math.round(lerpVal(a.leadMs, b.leadMs)),
      startLeadMs: Math.round(lerpVal(a.startLeadMs, b.startLeadMs)),
      microDensity: Number(lerpVal(a.microDensity, b.microDensity).toFixed(2)),
      sourceSpread: Number(lerpVal(a.sourceSpread, b.sourceSpread).toFixed(2)),
      jitter: Number(lerpVal(a.jitter, b.jitter).toFixed(3)),
      maxGrainsPerWindow: Math.round(lerpVal(a.maxGrainsPerWindow, b.maxGrainsPerWindow)),
    },
    b.qualityMode === 'fragment' ? 'grainy' : 'flowing'
  );
}

export function formatBridgeProfileSummary(payload?: MaterialBridgePayload | null): string {
  if (!payload) return '';
  const profile = payload.materialProfile;
  const reading = profile.carrierReading;
  return `${payload.fitRoute === 'spectralforge-carrier-donor' ? 'Carrier/Donor' : 'Raw Audio'}: Glätte ${(profile.smoothness * 100).toFixed(0)}% · Artikulation ${(profile.articulation * 100).toFixed(0)}% · Trägerbindung ${(reading.carrierRespect * 100).toFixed(0)}% · Donorlast ${(reading.donorMaterialLoad * 100).toFixed(0)}%`;
}

export function buildGranularWorkletTuning(settings: GranularSettings): GranularWorkletTuning {
  const winRatio = settings.windowMs / 70;
  const stepRatio = settings.stepMs / 32;
  const baseSmoothBoost =
    settings.qualityMode === 'base'
      ? Math.max(0, (settings.windowMs - 64) / 56) + Math.max(0, (0.82 - settings.sourceSpread) * 0.42)
      : 0;
  const maxAllowed = Math.max(1, Math.round(settings.maxGrainsPerWindow));
  const rateCap =
    settings.preset === 'smooth' || (settings.qualityMode === 'base' && settings.jitter < 0.04)
      ? 320
      : settings.qualityMode === 'fragment'
        ? 480
        : 400;
  const stepBudget = Math.max(5, Math.round((rateCap * Math.max(8, settings.stepMs)) / 1000));

  return {
    grainWindowScale: Math.max(0.72, Math.min(1.48, 0.9 + (winRatio - 1) * 0.28 + baseSmoothBoost * 0.1)),
    grainSpacingScale: Math.max(0.52, Math.min(2.2, stepRatio / Math.max(0.7, settings.microDensity))),
    jitterScale: Math.max(0, settings.jitter),
    sourceDurationScale: Math.max(0.5, Math.min(1.85, settings.sourceSpread)),
    maxGrains: Math.max(1, Math.min(maxAllowed, stepBudget)),
    microCutSafety: settings.qualityMode === 'fragment',
    microCutSearchRadiusMs:
      settings.qualityMode === 'fragment'
        ? Math.max(3, Math.min(6.5, 6.2 - settings.jitter * 1.2))
        : Math.max(
            4.5,
            Math.min(9.5, 6.8 + Math.max(0, settings.windowMs - 64) * 0.026 - settings.jitter * 0.65)
          ),
    sourceStartGuardMs:
      settings.qualityMode === 'fragment'
        ? Math.max(0.8, Math.min(2.2, 1.7 - settings.jitter * 0.35))
        : Math.max(
            1,
            Math.min(3.2, 1.9 + Math.max(0, settings.windowMs - 64) * 0.018 - settings.jitter * 0.45)
          ),
    grainTimeDitherMs:
      settings.qualityMode === 'fragment'
        ? Math.max(0.55, Math.min(1.8, 0.85 + settings.jitter * 0.55))
        : Math.max(0.35, Math.min(1.25, settings.preset === 'smooth' ? 0.62 : 0.48 + settings.jitter * 0.38)),
    grainSourceDitherMs:
      settings.qualityMode === 'fragment'
        ? Math.max(1.2, Math.min(4.2, 2 + settings.jitter * 1.05))
        : Math.max(0.9, Math.min(3.2, settings.preset === 'smooth' ? 1.55 : 1.25 + settings.jitter * 0.72)),
  };
}

export function deriveRecommendedSettings(profile: MaterialAudioProfile): GranularSettings {
  const s = profile.smoothness;
  const a = profile.articulation;
  const b = profile.brightnessScore;
  const sus = profile.sustainScore;
  const isSmooth = profile.fitKind === 'synthetic-smoothness';
  const useFragment =
    profile.fitKind === 'transient-texture' ||
    (profile.fitKind === 'articulated-fragment' && s < 0.72);
  const isCarrierDonor = profile.route === 'spectralforge-carrier-donor';
  const cohesion = Math.max(
    0,
    Math.min(1, s * 0.62 + sus * 0.26 + (isCarrierDonor ? profile.carrierReading.carrierRespect * 0.12 : 0.06))
  );

  return sanitizeGranularSettings(
    {
      preset: 'custom',
      powerMode: isSmooth || cohesion > 0.78 ? 'edge' : s > 0.68 || a > 0.74 ? 'rich' : 'balanced',
      qualityMode: useFragment ? 'fragment' : 'base',
      windowMs: Math.round(
        isSmooth ? 84 + cohesion * 18 - a * 5 : isCarrierDonor ? 58 + s * 34 - a * 6 : 48 + s * 38 - a * 8
      ),
      stepMs: Math.round(
        isSmooth ? 24 - cohesion * 4 + a * 2 : isCarrierDonor ? 24 - s * 5 + a * 4 : 26 - s * 7 + a * 5
      ),
      leadMs: Math.round(82 + cohesion * 36 + a * 6),
      startLeadMs: Math.round(24 + cohesion * 14 + a * 3),
      microDensity: Number((1.08 + cohesion * 0.42 + a * 0.08).toFixed(2)),
      sourceSpread: Number(
        (isSmooth
          ? 0.64 + a * 0.22 + b * 0.08
          : isCarrierDonor
            ? 0.68 + a * 0.38 + b * 0.11
            : 0.72 + a * 0.54 + b * 0.15
        ).toFixed(2)
      ),
      jitter: Number(
        (isSmooth
          ? 0.006 + a * 0.12 + b * 0.025
          : isCarrierDonor
            ? 0.014 + a * 0.3 + b * 0.045
            : 0.03 + a * 0.5 + b * 0.075
        ).toFixed(3)
      ),
      maxGrainsPerWindow: Math.round(12 + cohesion * 12 + a * 4),
    },
    useFragment ? 'grainy' : 'flowing'
  );
}

export function buildGranularBridgeProfile(profile: MaterialAudioProfile): GranularBridgeProfile {
  const recommendedSettings = deriveRecommendedSettings(profile);
  return {
    version: 1,
    route: profile.route,
    fitKind: profile.fitKind,
    smoothness: profile.smoothness,
    articulation: profile.articulation,
    brightness: profile.brightnessScore,
    sustain: profile.sustainScore,
    carrierRespect: profile.carrierReading.carrierRespect,
    donorMaterialLoad: profile.carrierReading.donorMaterialLoad,
    recommendedSettings,
    summary: profile.summary,
    materialProfile: profile,
  };
}

export function parseBridgeProfileJson(raw: unknown): MaterialBridgePayload | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, any>;
    const fitRoute: MaterialFitRoute =
      parsed.fitRoute === 'spectralforge-carrier-donor'
        ? 'spectralforge-carrier-donor'
        : 'direct-root-follow-audio';
    const baseProfile = buildMaterialProfile({
      route: fitRoute,
      sourceRole:
        fitRoute === 'spectralforge-carrier-donor' ? 'spectralforge-render' : 'root-follow-audio',
      durationSec: Number(parsed.durationSec) || 0,
      rmsMean: Number(parsed.rmsMean) || 0,
      rmsVariance: Number(parsed.rmsVariance) || 0,
      transientScore: clampUnitStrict(Number(parsed.transientScore) || 0),
      brightnessScore: clampUnitStrict(Number(parsed.brightnessScore) || 0),
      sustainScore: clampUnitStrict(Number(parsed.sustainScore) || 0),
    });
    const materialProfile: MaterialAudioProfile =
      parsed.materialProfile && typeof parsed.materialProfile === 'object'
        ? { ...baseProfile, ...parsed.materialProfile, version: 1, route: fitRoute }
        : baseProfile;
    const derivedBridge = buildGranularBridgeProfile(materialProfile);
    const recommendedSettings = sanitizeGranularSettings(
      parsed.recommendedSettings ?? derivedBridge.recommendedSettings,
      'flowing'
    );
    const bridgeProfile: GranularBridgeProfile = {
      ...derivedBridge,
      ...(parsed.bridgeProfile && typeof parsed.bridgeProfile === 'object'
        ? parsed.bridgeProfile
        : null),
      version: 1,
      route: fitRoute,
      recommendedSettings,
      materialProfile,
    };
    return {
      durationSec: Number(parsed.durationSec) || materialProfile.durationSec,
      rmsMean: Number(parsed.rmsMean) || materialProfile.rmsMean,
      rmsVariance: Number(parsed.rmsVariance) || materialProfile.rmsVariance,
      transientScore: clampUnitStrict(Number(parsed.transientScore) || materialProfile.transientScore),
      brightnessScore: clampUnitStrict(Number(parsed.brightnessScore) || materialProfile.brightnessScore),
      sustainScore: clampUnitStrict(Number(parsed.sustainScore) || materialProfile.sustainScore),
      fitRoute,
      bridgeProfile,
      materialProfile,
      recommendedSettings,
      summary: typeof parsed.summary === 'string' && parsed.summary ? parsed.summary : bridgeProfile.summary,
    };
  } catch {
    return null;
  }
}

export function wrapMaterialProfilePayload(profile: MaterialAudioProfile): MaterialBridgePayload {
  const bridgeProfile = buildGranularBridgeProfile(profile);
  return {
    durationSec: profile.durationSec,
    rmsMean: profile.rmsMean,
    rmsVariance: profile.rmsVariance,
    transientScore: profile.transientScore,
    brightnessScore: profile.brightnessScore,
    sustainScore: profile.sustainScore,
    fitRoute: profile.route,
    bridgeProfile,
    materialProfile: profile,
    recommendedSettings: bridgeProfile.recommendedSettings,
    summary: bridgeProfile.summary,
  };
}

export function analyzeAudioBufferPayload(
  buffer: AudioBufferLike,
  options: { route?: unknown; durationSec?: number; name?: string } = {}
): MaterialBridgePayload {
  const route: MaterialFitRoute =
    options.route === 'spectralforge-carrier-donor'
      ? 'spectralforge-carrier-donor'
      : 'direct-root-follow-audio';
  const profile = analyzeAudioBuffer(buffer, {
    route,
    sourceRole:
      route === 'spectralforge-carrier-donor' ? 'spectralforge-render' : 'root-follow-audio',
    durationSec: options.durationSec ?? buffer.duration,
    name: options.name,
  });
  return wrapMaterialProfilePayload(profile);
}

export function patchCustomGranularSettings(
  patch: Partial<GranularSettings>,
  current: GranularSettings
): GranularSettings {
  return sanitizeGranularSettings(
    { ...current, ...patch, preset: 'custom', powerMode: 'custom' },
    current.preset === 'grainy' ? 'grainy' : 'flowing'
  );
}

export const TONAL_ANCHOR_MODE = {
  FLEXIBLE: 'flexible',
  FIXED_HZ: 'fixed-hz',
} as const;

export const TONAL_ANCHOR_BOUNDS = {
  minHz: 1,
  maxHz: 3520,
  stepHz: 0.1,
} as const;

export function parseTonalAnchorHz(raw: unknown): number | null {
  const parsed =
    typeof raw === 'number'
      ? raw
      : typeof raw === 'string'
        ? Number.parseFloat(raw.replace(',', '.'))
        : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 ? Math.max(TONAL_ANCHOR_BOUNDS.minHz, parsed) : null;
}

export function resolveTonalAnchor(raw: unknown): TonalAnchor {
  const hz = parseTonalAnchorHz(raw);
  return hz === null
    ? { mode: TONAL_ANCHOR_MODE.FLEXIBLE }
    : { mode: TONAL_ANCHOR_MODE.FIXED_HZ, rootHz: hz };
}

export function extractTonalAnchorHz(input: { rootHz?: unknown }): number | null {
  return parseTonalAnchorHz(input.rootHz);
}

export function formatTonalAnchorHz(raw: unknown): string {
  const hz = parseTonalAnchorHz(raw);
  return hz === null ? '—' : `${hz.toFixed(1)} Hz`;
}

export function formatTonalAnchorBadge(anchor: TonalAnchor): string {
  return anchor.mode === TONAL_ANCHOR_MODE.FLEXIBLE ? 'flexibel' : formatTonalAnchorHz(anchor.rootHz);
}

export function createAudioCutUploadPayload(
  eventType: string,
  file: unknown,
  source: unknown,
  requestedAt: number = Date.now()
): { eventType: string; detail: { file: unknown; source: unknown; requestedAt: number } } {
  return { eventType, detail: { file, source, requestedAt } };
}
