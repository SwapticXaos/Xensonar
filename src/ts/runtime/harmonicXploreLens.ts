/**
 * TS-MOD-17: HarmonicXplorE Series Lens, Register Folding & Render Config
 *
 * BDAR evolutionary recombination of:
 *   - Donor A (origin/reference/ts-400.2):
 *       src/features/l3lab/spectralForge/integral/carrierIntegralHarmonicXploreLens.ts
 *       src/features/l3lab/spectralForge/integral/carrierIntegralHarmonicXploreRenderConfig.ts
 *   - Functional carrier B (main):
 *       src/app/forge/04_profiles_and_body_models.js
 *       (`JBe`, `ZBe`, `eDe`, `ZQ`, `SB`, `tDe`, `mc`, `eU`, `cu`, `nDe`, `rDe`,
 *        `vB`, `wR`, `aDe`, `oDe`, `iDe`, `sDe`, `oi`, `tU`, `NM`, `lDe`, `cDe`,
 *        `uDe`, `dDe`, `RR`, `mDe`, `pDe`, `nU`, `rU`)
 *
 * Preserves main's English UI profile labels/summaries and exact register-fold,
 * partial-weight, wave-mix, oscillator-bank interleaving, and hash31 identity.
 *
 * Zero DOM/window globals; compiled to `__XenTs_harmonicXploreLens`.
 */

import type { Cents, NormalizedUnit } from '../core/units';

export type HarmonicXploreSeriesType =
  | 'singular'
  | 'natural'
  | 'octave'
  | 'numOdd'
  | 'numEven'
  | 'numPrime'
  | 'numFibo'
  | 'upper'
  | 'lower'
  | 'under'
  | 'inharmonic';

export type HarmonicXplorePhase = 'phaseFull' | 'phaseUp' | 'phaseDown';

export type HarmonicXploreTimbreFlavor =
  | 'plain'
  | 'resonator'
  | 'scatter'
  | 'formant'
  | 'metallic'
  | 'warm'
  | 'bell'
  | 'chorus'
  | 'bright';

export type HarmonicXploreRegisterFold = 'compact' | 'balanced' | 'open';
export type HarmonicXploreDetailMode = 'balanced' | 'dense';
export type HarmonicXploreSelectionSource = 'default' | 'user' | 'project' | 'legacy-migration';
export type HarmonicXploreOscillatorType = 'sine' | 'triangle' | 'sawtooth' | 'square';

export interface HarmonicXploreProfile {
  id: string;
  label: string;
  seriesType: HarmonicXploreSeriesType;
  phase: HarmonicXplorePhase;
  count: number;
  carrierReading: 'overtone-ribbon' | 'prime-skeleton' | 'fibonacci-shell' | 'undertone-mirror';
  timbreFlavor?: HarmonicXploreTimbreFlavor;
  swarmDispersion?: number;
  formantFocus?: number;
  summary: string;
}

export interface HarmonicXploreSelection {
  version: 'carrier-integral-harmonic-xplore-v1';
  profileId: string;
  seriesType: HarmonicXploreSeriesType;
  phase: HarmonicXplorePhase;
  count: number;
  rolloff: number;
  registerFold: HarmonicXploreRegisterFold;
  detailDensity: NormalizedUnit | number;
  detailMode: HarmonicXploreDetailMode;
  updatedAt: number | null;
  source: HarmonicXploreSelectionSource;
}

export interface HarmonicXploreSelectionPatch {
  profileId?: string;
  seriesType?: HarmonicXploreSeriesType;
  phase?: HarmonicXplorePhase;
  count?: number;
  rolloff?: number;
  registerFold?: HarmonicXploreRegisterFold;
  detailDensity?: number;
  detailMode?: HarmonicXploreDetailMode | 'stamp-dense';
  updatedAt?: number | null;
  source?: HarmonicXploreSelectionSource;
}

export interface HarmonicXploreWaveMix {
  sine: number;
  triangle: number;
  sawtooth: number;
  square: number;
}

export interface HarmonicXploreSynthLabParamsLike extends HarmonicXploreWaveMix {
  outputGain: number;
  overtone: number;
  drive: number;
  detuneCents: Cents | number;
}

export interface HarmonicXplorePartial {
  index: number;
  rawRatio: number;
  renderRatio: number;
  foldOctaves: number;
  gain: number;
  phaseOffset: number;
  detune: Cents | number;
  waveMix: HarmonicXploreWaveMix;
  dominantType: HarmonicXploreOscillatorType;
}

export interface HarmonicXploreWaveOscillator {
  type: HarmonicXploreOscillatorType;
  gain: number;
  freqMul: number;
  detune: Cents | number;
}

export interface HarmonicXploreRenderConfig {
  version: 'carrier-integral-harmonic-xplore-render-config-v1';
  configHash: string;
  timbrePresetId: string;
  harmonicProfileId: string;
  seriesType: HarmonicXploreSeriesType;
  phase: HarmonicXplorePhase;
  count: number;
  rolloff: number;
  registerFold: HarmonicXploreRegisterFold;
  detailDensity: number;
  detailMode: HarmonicXploreDetailMode;
  rawSeries: number[];
  renderSeries: number[];
  partials: HarmonicXplorePartial[];
  estimatedVoiceCost: number;
}

function clampFinite(value: number, min: number, max: number): number {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
}

function round3(value: number): number {
  return Math.round(value * 1e3) / 1e3;
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`)
    .join(',')}}`;
}

function hash31(input: string): string {
  let acc = 0;
  for (let i = 0; i < input.length; i += 1) {
    acc = (acc * 31 + input.charCodeAt(i)) >>> 0;
  }
  return acc.toString(36);
}

function isPrime(value: number): boolean {
  if (!Number.isFinite(value) || value < 2) return false;
  for (let divisor = 2; divisor <= Math.sqrt(value); divisor += 1) {
    if (value % divisor === 0) return false;
  }
  return true;
}

function generatePrimes(count: number): number[] {
  const result: number[] = [];
  let candidate = 2;
  while (result.length < count) {
    if (isPrime(candidate)) result.push(candidate);
    candidate += 1;
  }
  return result;
}

function generateFibonacci(count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [1];
  const result = [1, 2];
  while (result.length < count) {
    result.push((result[result.length - 1] ?? 0) + (result[result.length - 2] ?? 0));
  }
  return result;
}

/** Legacy `ZQ`: builds signed/unsigned partial ratio series for HarmonicXplorE. */
export function buildHarmonicXploreSeries(
  count: number,
  seriesType: string,
  phase: HarmonicXplorePhase | string = 'phaseFull'
): number[] {
  const safeCount = Math.max(1, Math.min(32, Math.floor(count || 1)));
  let series: number[];
  switch (seriesType) {
    case 'singular':
      series = [1];
      break;
    case 'octave':
      series = Array.from({ length: safeCount }, (_, i) => 2 ** i);
      break;
    case 'numOdd':
      series = Array.from({ length: safeCount }, (_, i) => 2 * i + 1);
      break;
    case 'numEven':
      series = Array.from({ length: safeCount }, (_, i) => 2 * (i + 1));
      break;
    case 'numPrime':
      series = generatePrimes(safeCount);
      break;
    case 'numFibo':
      series = generateFibonacci(safeCount);
      break;
    case 'upper':
      series = Array.from({ length: safeCount }, (_, i) => i + 2);
      break;
    case 'lower':
      series = Array.from({ length: safeCount }, (_, i) => 1 / (i + 2));
      break;
    case 'under':
      series = Array.from({ length: safeCount }, (_, i) => 1 / (i + 1));
      break;
    case 'inharmonic':
      series = Array.from({ length: safeCount }, (_, i) => Math.pow(i + 1, 1.41421356237));
      break;
    case 'natural':
    default:
      series = Array.from({ length: safeCount }, (_, i) => i + 1);
      break;
  }
  return phase === 'phaseDown' ? series.map((v) => -Math.abs(v)) : series.map((v) => Math.abs(v));
}

/** Legacy `SB`: canonical HarmonicXplorE profile catalog (exact main English copy). */
export const HARMONIC_XPLORE_PROFILES: HarmonicXploreProfile[] = [
  {
    id: 'harmonic-xplore-natural-ribbon',
    label: 'Natur',
    seriesType: 'natural',
    phase: 'phaseUp',
    count: 8,
    carrierReading: 'overtone-ribbon',
    summary:
      'HarmonicXplorE: natural harmonic series as a carrier band with freely adjustable partial count.',
  },
  {
    id: 'harmonic-xplore-prime-spine',
    label: 'Prim',
    seriesType: 'numPrime',
    phase: 'phaseUp',
    count: 8,
    carrierReading: 'prime-skeleton',
    summary:
      'HarmonicXplorE: prime numbers as an angular ratio body; high primes are register-folded rather than clipped.',
  },
  {
    id: 'harmonic-xplore-resonator-body',
    label: 'Resonator',
    seriesType: 'numOdd',
    phase: 'phaseUp',
    count: 10,
    carrierReading: 'prime-skeleton',
    timbreFlavor: 'resonator',
    formantFocus: 0.48,
    summary: 'HarmonicXplorE: hollow odd-harmonic resonance body with a gentle formant contour.',
  },
  {
    id: 'harmonic-xplore-scatter-body',
    label: 'Scatter',
    seriesType: 'numPrime',
    phase: 'phaseUp',
    count: 10,
    carrierReading: 'prime-skeleton',
    timbreFlavor: 'scatter',
    swarmDispersion: 0.62,
    summary: 'HarmonicXplorE: deterministic swarm spread in tuning and phase.',
  },
  {
    id: 'harmonic-xplore-metallic-inharmonic',
    label: 'Metallic',
    seriesType: 'inharmonic',
    phase: 'phaseUp',
    count: 12,
    carrierReading: 'fibonacci-shell',
    timbreFlavor: 'metallic',
    swarmDispersion: 0.24,
    formantFocus: 0.22,
    summary: 'HarmonicXplorE: inharmonic spread for bell-like, clanging bodies.',
  },
  {
    id: 'harmonic-xplore-fibonacci-shell',
    label: 'Fibonacci',
    seriesType: 'numFibo',
    phase: 'phaseUp',
    count: 8,
    carrierReading: 'fibonacci-shell',
    summary:
      'HarmonicXplorE: Fibonacci ratios as an organic growth figure with adjustable partial count.',
  },
  {
    id: 'harmonic-xplore-undertone-mirror',
    label: 'Unterton',
    seriesType: 'under',
    phase: 'phaseFull',
    count: 8,
    carrierReading: 'undertone-mirror',
    summary:
      'HarmonicXplorE: subharmonic series for sub/counter bodies without overriding the host grid.',
  },
  {
    id: 'harmonic-xplore-gerade-halo',
    label: 'Straight',
    seriesType: 'numEven',
    phase: 'phaseUp',
    count: 9,
    carrierReading: 'overtone-ribbon',
    timbreFlavor: 'warm',
    summary:
      'HarmonicXplorE: even harmonics as a warm, flute-like body — the fundamental is absent and the fifth dominates.',
  },
  {
    id: 'harmonic-xplore-oktave-turm',
    label: 'Octave',
    seriesType: 'octave',
    phase: 'phaseUp',
    count: 7,
    carrierReading: 'overtone-ribbon',
    timbreFlavor: 'bell',
    summary:
      'HarmonicXplorE: pure octave ladder as a crystalline bell body with steep partial decay.',
  },
  {
    id: 'harmonic-xplore-chorus-raum',
    label: 'Choir',
    seriesType: 'natural',
    phase: 'phaseUp',
    count: 10,
    carrierReading: 'overtone-ribbon',
    timbreFlavor: 'chorus',
    swarmDispersion: 0.38,
    summary:
      'HarmonicXplorE: natural series as a deterministic choir ensemble — soft beating width, broad stereo space.',
  },
  {
    id: 'harmonic-xplore-upper-krone',
    label: 'Crown',
    seriesType: 'upper',
    phase: 'phaseUp',
    count: 9,
    carrierReading: 'prime-skeleton',
    timbreFlavor: 'bright',
    summary:
      'HarmonicXplorE: overtone crown starting from the second partial — bright, buzzy body without a fundamental.',
  },
  {
    id: 'harmonic-xplore-tief-spiegel',
    label: 'Tief',
    seriesType: 'lower',
    phase: 'phaseUp',
    count: 6,
    carrierReading: 'undertone-mirror',
    timbreFlavor: 'resonator',
    formantFocus: 0.62,
    summary:
      'HarmonicXplorE: sub-register mirror — reciprocal frequency ratios below the baseline with a formant contour.',
  },
];

const PROFILE_BY_ID = new Map<string, HarmonicXploreProfile>(
  HARMONIC_XPLORE_PROFILES.map((profile) => [profile.id, profile])
);
const PROFILE_ID_SET = new Set<string>(HARMONIC_XPLORE_PROFILES.map((profile) => profile.id));

export const DEFAULT_HARMONIC_XPLORE_SELECTION: HarmonicXploreSelection = {
  version: 'carrier-integral-harmonic-xplore-v1',
  profileId: 'harmonic-xplore-natural-ribbon',
  seriesType: 'natural',
  phase: 'phaseUp',
  count: 8,
  rolloff: 0.82,
  registerFold: 'balanced',
  detailDensity: 0.62,
  detailMode: 'balanced',
  updatedAt: null,
  source: 'default',
};

/** Legacy `mc` */
export function resolveHarmonicXploreProfile(
  presetId: string | null | undefined
): HarmonicXploreProfile | null {
  return typeof presetId === 'string' ? (PROFILE_BY_ID.get(presetId) ?? null) : null;
}

/** Legacy `eU` */
export function buildHarmonicXploreDescriptor(
  presetId: string | null | undefined
): string | null {
  const profile = resolveHarmonicXploreProfile(presetId);
  if (!profile) return null;
  const series = buildHarmonicXploreSeries(profile.count, profile.seriesType, profile.phase).map(
    (v) => round3(v)
  );
  const hash = hash31(stableJson({ id: profile.id, series }));
  return `${profile.carrierReading} · ${profile.seriesType}/${profile.phase} · ${series.join(' : ')} · ${hash}`;
}

/** Legacy `vB` */
export function isHarmonicXploreProfileId(value: unknown): value is string {
  return typeof value === 'string' && PROFILE_ID_SET.has(value);
}

/** Legacy `wR` */
export function createDefaultHarmonicXploreSelection(): HarmonicXploreSelection {
  return { ...DEFAULT_HARMONIC_XPLORE_SELECTION };
}

function normalizeRegisterFold(
  value: unknown,
  fallback: HarmonicXploreRegisterFold
): HarmonicXploreRegisterFold {
  return value === 'compact' || value === 'balanced' || value === 'open' ? value : fallback;
}

function normalizeDetailMode(
  value: unknown,
  fallback: HarmonicXploreDetailMode
): HarmonicXploreDetailMode {
  return value === 'balanced' || value === 'dense'
    ? value
    : value === 'stamp-dense'
      ? 'dense'
      : fallback;
}

function normalizePhase(value: unknown, fallback: HarmonicXplorePhase): HarmonicXplorePhase {
  return value === 'phaseFull' || value === 'phaseUp' || value === 'phaseDown' ? value : fallback;
}

function normalizeSeriesType(
  value: unknown,
  fallback: HarmonicXploreSeriesType
): HarmonicXploreSeriesType {
  return value === 'singular' ||
    value === 'natural' ||
    value === 'octave' ||
    value === 'numOdd' ||
    value === 'numEven' ||
    value === 'numPrime' ||
    value === 'numFibo' ||
    value === 'upper' ||
    value === 'lower' ||
    value === 'under' ||
    value === 'inharmonic'
    ? value
    : fallback;
}

/** Legacy `oi` */
export function sanitizeHarmonicXploreSelection(
  input: HarmonicXploreSelectionPatch | null | undefined,
  fallback?: HarmonicXploreSelection
): HarmonicXploreSelection {
  const base = fallback ?? createDefaultHarmonicXploreSelection();
  const profileId = isHarmonicXploreProfileId(input?.profileId) ? input.profileId : base.profileId;
  const profile = resolveHarmonicXploreProfile(profileId) ?? resolveHarmonicXploreProfile(base.profileId);
  const seriesType = normalizeSeriesType(input?.seriesType, profile?.seriesType ?? base.seriesType);
  const phase = normalizePhase(input?.phase, profile?.phase ?? base.phase);
  return {
    version: 'carrier-integral-harmonic-xplore-v1',
    profileId: profile?.id ?? base.profileId,
    seriesType,
    phase,
    count: Math.max(1, Math.min(32, Math.round(Number(input?.count ?? base.count ?? profile?.count ?? 8)))),
    rolloff: clampFinite(Number(input?.rolloff ?? base.rolloff ?? 0.82), 0.35, 2.25),
    registerFold: normalizeRegisterFold(input?.registerFold, base.registerFold ?? 'balanced'),
    detailDensity: clampFinite(Number(input?.detailDensity ?? base.detailDensity ?? 0.62), 0.2, 1),
    detailMode: normalizeDetailMode(input?.detailMode, base.detailMode ?? 'balanced'),
    updatedAt: typeof input?.updatedAt === 'number' ? input.updatedAt : base.updatedAt,
    source: input?.source ?? base.source ?? 'default',
  };
}

/** Legacy `tU` */
export function patchHarmonicXploreSelection(
  current: HarmonicXploreSelection,
  patch: HarmonicXploreSelectionPatch,
  nowMs: number = Date.now()
): HarmonicXploreSelection {
  const profile = isHarmonicXploreProfileId(patch.profileId)
    ? resolveHarmonicXploreProfile(patch.profileId)
    : null;
  return sanitizeHarmonicXploreSelection(
    {
      ...current,
      ...patch,
      seriesType: patch.seriesType ?? profile?.seriesType ?? current.seriesType,
      phase: patch.phase ?? profile?.phase ?? current.phase,
      updatedAt: nowMs,
      source: patch.source ?? 'user',
    },
    current
  );
}

/** Legacy `NM` */
export function migrateLegacyHarmonicXploreSelection(
  synthLab: { presetId?: string | null } | null | undefined,
  fallback?: HarmonicXploreSelection
): HarmonicXploreSelection {
  const presetId = synthLab?.presetId;
  if (isHarmonicXploreProfileId(presetId)) {
    const profile = resolveHarmonicXploreProfile(presetId);
    if (profile) {
      return sanitizeHarmonicXploreSelection(
        {
          profileId: profile.id,
          seriesType: profile.seriesType,
          phase: profile.phase,
          count: profile.count,
          source: 'legacy-migration',
        },
        fallback
      );
    }
  }
  return sanitizeHarmonicXploreSelection(null, fallback);
}

function registerFoldBounds(fold: HarmonicXploreRegisterFold): { min: number; max: number } {
  switch (fold) {
    case 'compact':
      return { min: 0.25, max: 6 };
    case 'open':
      return { min: 0.125, max: 16 };
    case 'balanced':
    default:
      return { min: 0.125, max: 12 };
  }
}

function foldRatioToRegister(
  rawRatio: number,
  fold: HarmonicXploreRegisterFold
): { rawRatio: number; renderRatio: number; foldOctaves: number; phaseOffset: number } {
  const { min, max } = registerFoldBounds(fold);
  const phaseOffset = rawRatio < 0 ? Math.PI : 0;
  let renderRatio = Math.abs(Number.isFinite(rawRatio) && rawRatio !== 0 ? rawRatio : 1);
  let foldOctaves = 0;
  while (renderRatio > max) {
    renderRatio /= 2;
    foldOctaves += 1;
  }
  while (renderRatio < min) {
    renderRatio *= 2;
    foldOctaves -= 1;
  }
  return { rawRatio, renderRatio, foldOctaves, phaseOffset };
}

function normalizeWaveMix(params: HarmonicXploreWaveMix): HarmonicXploreWaveMix {
  const total = Math.max(0.001, params.sine + params.triangle + params.sawtooth + params.square);
  return {
    sine: params.sine / total,
    triangle: params.triangle / total,
    sawtooth: params.sawtooth / total,
    square: params.square / total,
  };
}

function dominantOscillatorType(waveMix: HarmonicXploreWaveMix): HarmonicXploreOscillatorType {
  const ranked: Array<[HarmonicXploreOscillatorType, number]> = [
    ['sine', waveMix.sine],
    ['triangle', waveMix.triangle],
    ['sawtooth', waveMix.sawtooth],
    ['square', waveMix.square],
  ];
  ranked.sort((a, b) => b[1] - a[1]);
  return ranked[0]?.[0] ?? 'sine';
}

/** Legacy `RR` (receives already-resolved SynthLab params so this module has zero runtime coupling). */
export function buildHarmonicXploreRenderConfig(
  args: {
    synthLab: { presetId: string };
    harmonicXplore?: HarmonicXploreSelectionPatch | null;
    carrierVoiceCount?: number;
  },
  resolvedParams: HarmonicXploreSynthLabParamsLike
): HarmonicXploreRenderConfig {
  const selection = sanitizeHarmonicXploreSelection(args.harmonicXplore);
  const rawSeries = buildHarmonicXploreSeries(
    selection.count,
    selection.seriesType,
    selection.phase
  );
  const effectiveDetailDensity = clampFinite(
    selection.detailMode === 'dense'
      ? Math.max(selection.detailDensity, 0.86)
      : selection.detailDensity,
    0.2,
    1
  );
  const waveMix = normalizeWaveMix(resolvedParams);
  const dominantType = dominantOscillatorType(waveMix);
  const folded = rawSeries.map((ratio) => foldRatioToRegister(ratio, selection.registerFold));
  const rolloff = clampFinite(selection.rolloff, 0.35, 2.25);
  const weights = folded.map((entry, index) => {
    const decay = 1 / Math.pow(index + 1, rolloff);
    const subLift = entry.renderRatio < 1 ? 1.18 : 1;
    const highTrim = entry.renderRatio > 10 ? 0.88 : 1;
    return decay * subLift * highTrim;
  });
  const weightSum = Math.max(
    0.001,
    weights.reduce((acc, value) => acc + value, 0)
  );
  const gainScale =
    resolvedParams.outputGain *
    (0.78 + resolvedParams.overtone * 0.18) *
    (1 + resolvedParams.drive * 0.2);

  const partials: HarmonicXplorePartial[] = folded.map((entry, index) => ({
    index,
    rawRatio: round3(entry.rawRatio),
    renderRatio: round3(entry.renderRatio),
    foldOctaves: entry.foldOctaves,
    gain: clampFinite(((weights[index] ?? 0) / weightSum) * gainScale, 0.002, 0.36),
    phaseOffset: entry.phaseOffset,
    detune: clampFinite(
      (selection.phase === 'phaseDown' ? -1 : 1) *
        resolvedParams.detuneCents *
        (index / Math.max(1, folded.length - 1)) *
        0.62,
      -120,
      120
    ),
    waveMix,
    dominantType,
  }));

  const hashPayload = {
    version: 'carrier-integral-harmonic-xplore-render-config-v1',
    timbrePresetId: args.synthLab.presetId,
    params: resolvedParams,
    harmonicXplore: selection,
    partials: partials.map((p) => ({
      rawRatio: p.rawRatio,
      renderRatio: p.renderRatio,
      gain: round3(p.gain),
      detune: round3(p.detune),
      waveMix: p.waveMix,
      dominantType: p.dominantType,
    })),
  };

  return {
    version: 'carrier-integral-harmonic-xplore-render-config-v1',
    configHash: hash31(stableJson(hashPayload)),
    timbrePresetId: args.synthLab.presetId,
    harmonicProfileId: selection.profileId,
    seriesType: selection.seriesType,
    phase: selection.phase,
    count: selection.count,
    rolloff: selection.rolloff,
    registerFold: selection.registerFold,
    detailDensity: effectiveDetailDensity,
    detailMode: selection.detailMode,
    rawSeries: rawSeries.map((v) => round3(v)),
    renderSeries: partials.map((p) => p.renderRatio),
    partials,
    estimatedVoiceCost: Math.max(1, Math.round((args.carrierVoiceCount ?? 6) * partials.length)),
  };
}

const WAVE_SPECS: ReadonlyArray<
  readonly [HarmonicXploreOscillatorType, keyof HarmonicXploreWaveMix, number, number]
> = [
  ['sine', 'sine', 1, 0],
  ['triangle', 'triangle', 0.96, -1.5],
  ['sawtooth', 'sawtooth', 0.82, 2],
  ['square', 'square', 0.78, -2.25],
];

function expandPartialOscillators(partial: HarmonicXplorePartial): HarmonicXploreWaveOscillator[] {
  const candidates = WAVE_SPECS.map(([type, key, gainMul, detuneOffset]) => {
    const amount = clampFinite(partial.waveMix[key], 0, 1);
    return {
      type,
      amount,
      oscillator: {
        type,
        gain: partial.gain * amount * gainMul,
        freqMul: partial.renderRatio,
        detune: partial.detune + detuneOffset * amount,
      },
    };
  }).filter((item) => item.amount > 1e-4 && item.oscillator.gain > 8e-4);

  if (candidates.length === 0) {
    return [
      {
        type: partial.dominantType,
        gain: partial.gain,
        freqMul: partial.renderRatio,
        detune: partial.detune,
      },
    ];
  }
  const sumGain = Math.max(
    0.001,
    candidates.reduce((acc, item) => acc + item.oscillator.gain, 0)
  );
  return candidates.map((item) => ({
    ...item.oscillator,
    gain: item.oscillator.gain * (partial.gain / sumGain),
  }));
}

/** Legacy `nU`: builds capped interleaved oscillator bank from HarmonicXplorE partials. */
export function buildHarmonicXploreWaveOscillatorBank(
  partials: readonly HarmonicXplorePartial[],
  maxOscillators = 32
): HarmonicXploreWaveOscillator[] {
  const limit = Math.max(1, Math.min(32, Math.round(maxOscillators)));
  const buckets = partials.map((partial) =>
    expandPartialOscillators(partial).sort(
      (a, b) => clampFinite(b.gain, 0, 1) - clampFinite(a.gain, 0, 1)
    )
  );
  const out: HarmonicXploreWaveOscillator[] = [];
  for (const bucket of buckets) {
    const first = bucket[0];
    if (first) {
      out.push(first);
      if (out.length >= limit) return out;
    }
  }
  for (let rank = 1; out.length < limit; rank += 1) {
    let added = false;
    for (const bucket of buckets) {
      const next = bucket[rank];
      if (next) {
        out.push(next);
        added = true;
        if (out.length >= limit) return out;
      }
    }
    if (!added) break;
  }
  return out;
}

/** Legacy `rU`: concise UI summary for active HarmonicXplorE selection. */
export function formatHarmonicXploreSummary(
  selectionInput: HarmonicXploreSelectionPatch | null | undefined
): string {
  const selection = sanitizeHarmonicXploreSelection(selectionInput);
  const profile = resolveHarmonicXploreProfile(selection.profileId);
  const detailText =
    selection.detailMode === 'dense' ? 'dense' : `Details ${round3(selection.detailDensity)}`;
  return `${profile?.label ?? selection.seriesType} · ${selection.count} Harmonics · ${selection.registerFold} · ${detailText} · Roll-off ${round3(selection.rolloff)}`;
}
