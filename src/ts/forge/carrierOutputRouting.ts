/**
 * TS-MOD-48: Carrier Output Routing, Preview Planner, Energy Descriptor & Body-Field Synthesis
 *
 * Consolidates pure routing, menu modeling, carrier oscillator/curve DSP,
 * preview cache keying, carrier energy-field seam analysis, and pitch-body
 * field synthesis from `src/forge/editor/06_output_routing.js` into a single
 * readable, strictly typed cognitive-harness module.
 *
 * Zero DOM/window globals; compiled into `__XenCore` (`__XenTs_carrierOutputRouting`).
 */

import { clampFinite, clampNumLo, clampUnit } from '../core/numeric';

export const CARRIER_OUTPUT_ROUTING_VERSION = 'carrier-output-routing-ts-mod-48' as const;
export const CARRIER_PREVIEW_CACHE_VERSION = 'material-body-preview-cache-6.9.0.17' as const;
export const CARRIER_DESCRIPTOR_PROBE_VERSION = 'carrier-descriptor-shadow-probe-3.2.91.7.5.86' as const;
export const CARRIER_DESCRIPTOR_CONTRACT_VERSION = 1 as const;

const TWO_PI = Math.PI * 2;
const ENERGY_EPS = 1e-9;

// ============================================================================
// 1. Rendered Transfer Identity & Transfer Plan
// ============================================================================

export interface RenderedTransferIdentity {
  label: string;
  slug: string;
  revision: string;
  renderSource: string;
  audioSource: string;
}

export interface RenderedTransferIdentityLookup {
  isPassageImplant: boolean;
  isForgeVoice: boolean;
  forgeVoiceShortLabel?: string;
  forgeVoiceEngine?: string;
}

export interface RenderedTransferContractBase {
  [key: string]: unknown;
}

export interface RenderedTransferPlan {
  machineId: string;
  targetId: string;
  destination: string;
  contract: RenderedTransferContractBase & {
    signalKind: 'raw-audio-body';
    defaultElasticity: 'raw-granular-elastic' | 'fixed-rendered-audio';
    allowedElasticities: ('raw-granular-elastic' | 'raw-tape-coupled')[] | ['fixed-rendered-audio'];
    defaultIsTimeElastic: boolean;
    canChooseElasticity: boolean;
    summary: string;
  };
  materialEntryKind: 'carrier-rendered-material';
  renderSource: string;
  rootFollowConfigKind: 'material-flowing' | 'none';
  melodicHandoffKind: 'raw-material' | 'none';
  usesAudioPaintImportDetail: false;
  clearsAudioPaintPendingHandoff: boolean;
  clearsRawMaterialPendingHandoff: false;
  sourceVersion: string;
  renderModePrefix: string;
  stableIdPrefix: string;
  workspaceOrigin: 'spectralforge-carrier-integral-rendered-material';
  projectionMode: 'grained';
  rootFollowMembershipConfig: 'material-flowing' | 'none';
  requiresAudibleRenderedBody: true;
  summary: string;
  guardrail: string;
}

/** Legacy `__forgeRenderedTransferIdentity`. */
export function resolveRenderedTransferIdentity(
  machineId: string,
  lookup: RenderedTransferIdentityLookup
): RenderedTransferIdentity {
  if (lookup.isPassageImplant) {
    return {
      label: 'Passage Implant',
      slug: 'rich-transfer',
      revision: 'v1',
      renderSource: 'rich-transfer-rendered-pcm',
      audioSource: 'rich-transfer-workshop-pcm',
    };
  }
  if (machineId !== 'fractalia-self-carrier' && lookup.isForgeVoice) {
    return {
      label: lookup.forgeVoiceShortLabel ?? machineId,
      slug: `forge-voice-${lookup.forgeVoiceEngine ?? 'default'}`,
      revision: 'v1',
      renderSource: 'forge-voice-rendered-pcm',
      audioSource: 'forge-voice-workshop-pcm',
    };
  }
  return {
    label: 'Fractalia',
    slug: 'fractalia',
    revision: 'f432',
    renderSource: 'fractalia-rendered-pcm',
    audioSource: 'fractalia-workshop-pcm',
  };
}

/** Legacy `__forgeRenderedTransferPlan`. */
export function buildRenderedTransferPlan(input: {
  machineId: string;
  targetId: string;
  destination: string;
  identity: RenderedTransferIdentity;
  baseContract: RenderedTransferContractBase;
}): RenderedTransferPlan {
  const { machineId, targetId, destination, identity, baseContract } = input;
  const isRoot = targetId === 'root-follow-export';
  const isPink = targetId === 'melodic-pink-export';
  const isElastic = isRoot || isPink;
  return {
    machineId,
    targetId,
    destination,
    contract: {
      ...baseContract,
      signalKind: 'raw-audio-body',
      defaultElasticity: isElastic ? 'raw-granular-elastic' : 'fixed-rendered-audio',
      allowedElasticities: isElastic
        ? ['raw-granular-elastic', 'raw-tape-coupled']
        : ['fixed-rendered-audio'],
      defaultIsTimeElastic: isElastic,
      canChooseElasticity: isElastic,
      summary: `${identity.label} is computed in the workshop and played as rendered audio.`,
    },
    materialEntryKind: 'carrier-rendered-material',
    renderSource: identity.renderSource,
    rootFollowConfigKind: isRoot ? 'material-flowing' : 'none',
    melodicHandoffKind: isPink ? 'raw-material' : 'none',
    usesAudioPaintImportDetail: false,
    clearsAudioPaintPendingHandoff: isPink,
    clearsRawMaterialPendingHandoff: false,
    sourceVersion: `xensonar-${identity.slug}-rendered-live-${identity.revision}`,
    renderModePrefix: `carrier-integral-rendered-material-${identity.slug}`,
    stableIdPrefix: `${identity.slug}-rendered-live`,
    workspaceOrigin: 'spectralforge-carrier-integral-rendered-material',
    projectionMode: 'grained',
    rootFollowMembershipConfig: isRoot ? 'material-flowing' : 'none',
    requiresAudibleRenderedBody: true,
    summary: `${identity.label} · prepared audio body for live playback`,
    guardrail: `Keep the heard donor/${identity.label} PCM. Never replace it with generic synthetic carrier events.`,
  };
}

// ============================================================================
// 2. Carrier Menu Model & Machine Classifiers
// ============================================================================

export const CARRIER_TARGET_LABELS: Readonly<Record<string, string>> = {
  'material-preview': 'Listen to Material',
  'root-follow-preview': 'Listen to Root',
  'materialspur-export': 'To Material Track',
  'root-follow-export': 'To Root Follow Loop',
  'loop-track-direct-export': 'Raw to loop track',
  'melodic-pink-export': 'Pink track',
  validation: 'Check',
  'abc-root-comparison': 'Compare A/B/C',
};

export const CARRIER_BODY_SOURCE_LABELS: Readonly<Record<string, string>> = {
  raw_oscillator: 'Raw Oscillator',
  harmonic_xplore: 'HarmonicXplorE Direct',
  spektral_synthese: 'Spectral Synthesis',
  neutral_pigment: 'Neutral-Pigment',
  audio_donor: 'Audio-Donor',
};

export const CARRIER_BODY_SOURCE_ORDER = [
  'raw_oscillator',
  'harmonic_xplore',
  'spektral_synthese',
  'neutral_pigment',
  'audio_donor',
] as const;

export const CARRIER_ABC_PALETTE_IDS = [
  'branch-a-line-traffic',
  'branch-b573-synth-window',
  'branch-c-interval-body',
] as const;

export const CARRIER_LEGACY_READING_ID_MAP: Readonly<Record<string, readonly string[]>> = {
  'line-window': ['branch-a-line-traffic'],
  'direct-body': ['raw-darkpsy-oscillator'],
  'interval-body': ['branch-c-interval-body', 'branch-b573-synth-window'],
};

export const CARRIER_REFERENCE_587_RECIPE_MAP: Readonly<Record<string, string>> = {
  'branch-a-linienkoerper': 'branch-a-line-traffic',
  'branch-b-spaltenenergie-koerper': 'branch-b573-synth-window',
  'branch-c-intervallkoerper': 'branch-c-interval-body',
};

export type CarrierMachineGroupId =
  | 'timbre-lab'
  | 'direct'
  | 'abc-carrier-readings'
  | 'render-donor';

export type CarrierSourceRole =
  | 'stage-1-reading'
  | 'integral-extension'
  | '5.87-palette';

/** Legacy `sze`. */
export function classifyCarrierMachineGroup(machineId: string): CarrierMachineGroupId {
  if (
    machineId === 'harmonic-xplore-direct-carrier' ||
    machineId === 'spektral-synthese-body'
  ) {
    return 'timbre-lab';
  }
  if (machineId === 'raw-darkpsy-oscillator') return 'direct';
  if (
    machineId === 'branch-a-line-traffic' ||
    machineId === 'branch-b573-synth-window' ||
    machineId === 'branch-c-interval-body'
  ) {
    return 'abc-carrier-readings';
  }
  return 'render-donor';
}

/** Legacy `lze`. */
export function classifyCarrierSourceRole(machineId: string): CarrierSourceRole {
  if (
    machineId === 'branch-a-line-traffic' ||
    machineId === 'branch-b573-synth-window' ||
    machineId === 'branch-c-interval-body'
  ) {
    return 'stage-1-reading';
  }
  if (
    machineId === 'raw-darkpsy-oscillator' ||
    machineId === 'harmonic-xplore-direct-carrier' ||
    machineId === 'spektral-synthese-body'
  ) {
    return 'integral-extension';
  }
  return '5.87-palette';
}

export interface CarrierMachineLike {
  id: string;
  label: string;
  shortLabel: string;
  bodySourceModes: unknown[];
  targetSupport: Record<string, unknown>;
  summary: string;
  guardrail: string;
}

export interface CarrierPresetLike {
  id: string;
  machineId: string;
}

export interface CarrierTargetContractLike {
  targetId: string;
}

/** Legacy `uze`. */
export function buildCarrierTargetItems<TContract extends CarrierTargetContractLike>(
  contracts: readonly TContract[]
): Array<{ targetId: string; label: string; contract: TContract | null }> {
  const byId = new Map(contracts.map((c) => [c.targetId, c]));
  return Object.keys(CARRIER_TARGET_LABELS).map((targetId) => ({
    targetId,
    label: CARRIER_TARGET_LABELS[targetId]!,
    contract: byId.get(targetId) ?? null,
  }));
}

/** Legacy `cze`. */
export function buildCarrierBodySourceItems(
  describeMode: (mode: string) => { summary: string; guardrail: string }
): Array<{ mode: string; label: string; summary: string; guardrail: string }> {
  return CARRIER_BODY_SOURCE_ORDER.map((mode) => {
    const info = describeMode(mode);
    return {
      mode,
      label: CARRIER_BODY_SOURCE_LABELS[mode] ?? 'Archive Source',
      summary: info.summary,
      guardrail: info.guardrail,
    };
  });
}

/** Legacy `TK`: constructs the unified carrier integral menu model. */
export function buildCarrierMenuModel<
  TMachine extends CarrierMachineLike,
  TPreset extends CarrierPresetLike,
  TContract extends CarrierTargetContractLike,
>(input: {
  machines: readonly TMachine[];
  presets: readonly TPreset[];
  describeBodySource: (mode: string) => { summary: string; guardrail: string };
  resolveTargetContracts: (machineId: string) => readonly TContract[];
}) {
  const presetsByMachine = Object.fromEntries(
    input.machines.map((m) => [m.id, input.presets.filter((p) => p.machineId === m.id)])
  );
  const targetItemsByMachine = Object.fromEntries(
    input.machines.map((m) => [m.id, buildCarrierTargetItems(input.resolveTargetContracts(m.id))])
  );
  return {
    version: 'carrier-integral-menu-model-v1' as const,
    machineItems: input.machines.map((m) => ({
      id: m.id,
      label: m.label,
      shortLabel: m.shortLabel,
      groupId: classifyCarrierMachineGroup(m.id),
      sourceRole: classifyCarrierSourceRole(m.id),
      bodySourceModes: m.bodySourceModes,
      targetIds: Object.entries(m.targetSupport)
        .filter(([, supported]) => Boolean(supported))
        .map(([targetId]) => targetId),
      presetIds: presetsByMachine[m.id]!.map((p) => p.id),
      summary: m.summary,
      guardrail: m.guardrail,
    })),
    bodySourceItems: buildCarrierBodySourceItems(input.describeBodySource),
    targetItemsByMachine,
    presetsByMachine,
    abcPaletteMachineIds: [...CARRIER_ABC_PALETTE_IDS],
    legacyAReadingIdMap: {
      'line-window': [...CARRIER_LEGACY_READING_ID_MAP['line-window']!],
      'direct-body': [...CARRIER_LEGACY_READING_ID_MAP['direct-body']!],
      'interval-body': [...CARRIER_LEGACY_READING_ID_MAP['interval-body']!],
    },
    reference587RecipeMap: { ...CARRIER_REFERENCE_587_RECIPE_MAP },
  };
}

// ============================================================================
// 3. Preview Plan, Gain, Duration, Cache Key & Artifact Summary
// ============================================================================

const CARRIER_DISPLAY_LABELS: Readonly<Record<string, string>> = {
  'harmonic-xplore-direct-carrier': 'HarmonicXplorE',
  'spektral-synthese-body': 'Spectral Synthesis',
  'raw-darkpsy-oscillator': 'Pure Dieter',
  'branch-a-line-traffic': 'Antonia',
  'branch-b573-synth-window': 'Bert',
  'branch-c-interval-body': 'Cecilia',
};

/** Legacy `Mze`: resolves the human-facing machine name. */
export function resolveCarrierMachineLabel(
  machineId: string,
  resolveFallbackShortLabel: (id: string) => string
): string {
  return CARRIER_DISPLAY_LABELS[machineId] ?? resolveFallbackShortLabel(machineId);
}

/** Legacy `wze`: computes machine-calibrated preview gain in `[0.04, 1]`. */
export function computeCarrierPreviewGain(machineId: string, previewVolume: number): number {
  const scale =
    machineId === 'raw-darkpsy-oscillator'
      ? 0.16
      : machineId === 'harmonic-xplore-direct-carrier'
        ? 0.64
        : 0.92;
  return clampNumLo(previewVolume * scale, 0.04, 1);
}

/** Legacy `Rze`: computes preview duration in seconds from bar count and BPM (4 beats/bar). */
export function computeCarrierDurationSec(bars: number | undefined, bpm: number | undefined): number {
  const safeBars = Math.max(1, Math.round(bars || 1));
  const safeBpm = Math.max(1, bpm || 108);
  return Math.max(0.25, safeBars * 4 * (60 / safeBpm));
}

/** Legacy `Cze`: resolves positive integer source bar count from a Forge snapshot. */
export function resolveMaterialSourceBars(snapshot: { materialExport: { bars?: number } }): number {
  return Math.max(1, Math.round(snapshot.materialExport.bars || 1));
}

/** Legacy `kze`: formats a deterministic base-36 timestamped material entry stable ID. */
export function formatMaterialStableId(input: {
  stableIdPrefix: string;
  targetId: string;
  timestampMs?: number;
}): string {
  const ts = typeof input.timestampMs === 'number' ? input.timestampMs : Date.now();
  return `${input.stableIdPrefix}-${input.targetId}-${Math.max(0, Math.round(ts)).toString(36)}`;
}

export interface MaterialPreviewCacheKeyInput {
  machineId: string;
  targetId: string;
  entryId: string;
  snapshotName?: string;
  bars?: number;
  bpm?: number;
  previewVolume: number;
  previewPitchSemitones: number;
  valueSource: string;
  synthLabFingerprint?: unknown;
  selectionFingerprint?: unknown;
}

/** Legacy `vze`: builds a deterministic content-addressed preview cache key. */
export function buildMaterialPreviewCacheKey(
  input: MaterialPreviewCacheKeyInput,
  helpers: {
    canonicalizeJson: (value: unknown) => string;
    hashText: (text: string) => string;
    normalizeScalar: (value: number) => number | string;
  }
): string {
  const payload = {
    version: CARRIER_PREVIEW_CACHE_VERSION,
    machineId: input.machineId,
    targetId: input.targetId,
    entryId: input.entryId,
    snapshotName: input.snapshotName ?? '',
    bars: Math.max(1, Math.round(input.bars || 1)),
    bpm: Math.max(1, Math.round(input.bpm || 1)),
    previewVolume: helpers.normalizeScalar(input.previewVolume),
    previewPitchSemitones: helpers.normalizeScalar(input.previewPitchSemitones),
    valueSource: input.valueSource,
    synthLabFingerprint: input.synthLabFingerprint ?? null,
    selectionFingerprint: input.selectionFingerprint ?? null,
  };
  return `material-body-preview:${input.machineId}:${input.targetId}:${helpers.hashText(
    helpers.canonicalizeJson(payload)
  )}`;
}

/** Legacy `Ize`: projects a carrier transfer artifact into a summary receipt. */
export function buildCarrierArtifactSummary(input: {
  materialEntryStableId: string;
  targetName: string;
  entryId: string;
  machineId: string;
  machineLabel: string;
  sourceBars: number;
  previewBpm: number;
  durationSec: number;
  targetId: string;
  renderAudioIdentityKey: unknown;
  renderAudioIdentitySource: unknown;
  transferPlan: {
    usesAudioPaintImportDetail?: boolean;
    projectionMode: string;
  };
  artifact: {
    baseHz: number;
    config?: { synthPatch?: { carrierIntegralTimbre?: unknown } } | null;
    reason: string;
    noteCount: number;
    trackCount: number;
    branchALineTrafficCount: number;
    b573WindowCount: number;
    intervalWindowCount: number;
  };
}) {
  const includeConfig = Boolean(input.transferPlan.usesAudioPaintImportDetail);
  return {
    entryId: input.materialEntryStableId,
    materialName: input.targetName,
    carrierProjectId: input.entryId,
    machineId: input.machineId,
    prism: input.machineLabel,
    bars: input.sourceBars,
    bpm: input.previewBpm,
    rootHz: input.artifact.baseHz,
    durationSec: input.durationSec,
    config: includeConfig ? (input.artifact.config ?? null) : null,
    carrierIntegralTimbre: includeConfig
      ? (input.artifact.config?.synthPatch?.carrierIntegralTimbre ?? null)
      : null,
    projectionMode: input.transferPlan.projectionMode,
    targetId: input.targetId,
    planReason: input.artifact.reason,
    noteCount: input.artifact.noteCount,
    trackCount: input.artifact.trackCount,
    branchALineTrafficCount: input.artifact.branchALineTrafficCount,
    b573WindowCount: input.artifact.b573WindowCount,
    intervalWindowCount: input.artifact.intervalWindowCount,
    renderAudioIdentityKey: input.renderAudioIdentityKey,
    renderAudioIdentitySource: input.renderAudioIdentitySource,
  };
}

// ============================================================================
// 4. Carrier Oscillator, Curve & Audio-Buffer DSP Primitives
// ============================================================================

export interface CarrierOscillatorSpec {
  type: 'sine' | 'sawtooth' | 'square' | 'triangle' | string;
  gain: number;
  freqMul: number;
  detune: number;
}

export const DEFAULT_CARRIER_OSCILLATORS: readonly CarrierOscillatorSpec[] = [
  { type: 'sawtooth', gain: 0.28, freqMul: 1, detune: 0 },
  { type: 'triangle', gain: 0.12, freqMul: 2, detune: -7 },
  { type: 'sine', gain: 0.08, freqMul: 0.5, detune: 4 },
];

/** Legacy `hze`: returns custom timbre oscillators or the 3-voice default stack. */
export function resolveCarrierOscillators(
  timbre: { oscillators?: CarrierOscillatorSpec[] } | null | undefined
): readonly CarrierOscillatorSpec[] {
  return timbre?.oscillators?.length ? timbre.oscillators : DEFAULT_CARRIER_OSCILLATORS;
}

/** Legacy `dze`: normalized tanh soft-clipper with drive in `[0, 1]`. */
export function softClipDrive(sample: number, drive: number): number {
  const gain = 1 + clampFinite(drive, 0, 1) * 2.4;
  return Math.tanh(sample * gain) / Math.tanh(gain);
}

/** Legacy `mze`: evaluates one carrier oscillator waveform at phase (radians). */
export function sampleCarrierOscillator(type: string, phaseRad: number): number {
  const cycle = (((phaseRad / TWO_PI) % 1) + 1) % 1;
  switch (type) {
    case 'square':
      return cycle < 0.5 ? 1 : -1;
    case 'sawtooth':
      return 2 * cycle - 1;
    case 'triangle':
      return 1 - 4 * Math.abs(cycle - 0.5);
    case 'sine':
    default:
      return Math.sin(phaseRad);
  }
}

/** Legacy `fze`: resolves a note's fundamental Hz from lineHz, anchorHz, or baseHz + semitone offset. */
export function resolveCarrierNoteHz(
  config: { synthPattern?: { baseHz?: number }; synthPatch?: { baseHz?: number } },
  note: {
    lineHz?: number;
    anchorHz?: number;
    channelIndex?: number;
    octaveOffset?: number;
  }
): number {
  if (Number.isFinite(note.lineHz ?? NaN) && (note.lineHz ?? 0) > 0) return Number(note.lineHz);
  if (Number.isFinite(note.anchorHz ?? NaN) && (note.anchorHz ?? 0) > 0) {
    return Number(note.anchorHz);
  }
  const baseHz = Math.max(1, config.synthPattern?.baseHz ?? config.synthPatch?.baseHz ?? 110);
  return clampFinite(
    baseHz * Math.pow(2, ((note.channelIndex || 0) + (note.octaveOffset || 0) * 12) / 12),
    1,
    16000
  );
}

/** Legacy `NE`: linear lookup on a normalized `[0, 1]` curve. */
export function sampleNormalizedCurve(
  curve: ArrayLike<number> | null | undefined,
  ratio: number
): number {
  if (!curve?.length) return 0;
  const pos = clampFinite(ratio, 0, 1) * Math.max(0, curve.length - 1);
  const i0 = Math.floor(pos);
  const i1 = Math.min(curve.length - 1, i0 + 1);
  const frac = pos - i0;
  return Number(curve[i0] ?? 0) * (1 - frac) + Number(curve[i1] ?? 0) * frac;
}

/** Legacy `I_`: linear lookup on a `[0, 1]` curve with explicit endpoint short-circuits. */
export function sampleClampedNormalizedCurve(curve: ArrayLike<number>, ratio: number): number {
  if (!curve.length) return 0;
  const last = Math.max(0, curve.length - 1);
  if (last <= 0 || ratio <= 0) return curve[0] ?? 0;
  if (ratio >= 1) return curve[last] ?? 0;
  const pos = ratio * last;
  const i0 = clampNumLo(Math.floor(pos), 0, last);
  const i1 = clampNumLo(i0 + 1, 0, last);
  const frac = pos - i0;
  const v0 = curve[i0] ?? 0;
  const v1 = curve[i1] ?? v0;
  return v0 + (v1 - v0) * frac;
}

/** Legacy `Uze`: linear interpolation at a fractional sample index. */
export function sampleBufferLinear(samples: ArrayLike<number>, index: number): number {
  if (index <= 0) return samples[0] ?? 0;
  const last = Math.max(0, samples.length - 1);
  if (index >= last) return samples[last] ?? 0;
  const i0 = Math.floor(index);
  const i1 = Math.min(last, i0 + 1);
  const frac = index - i0;
  const v0 = samples[i0] ?? 0;
  const v1 = samples[i1] ?? v0;
  return v0 + (v1 - v0) * frac;
}

export interface AudioBufferLike {
  numberOfChannels: number;
  getChannelData: (channel: number) => ArrayLike<number>;
}

/** Legacy `DK`: measures global peak and RMS across all channels of an AudioBuffer. */
export function measureAudioBufferLevels(buffer: AudioBufferLike): { peak: number; rms: number } {
  let peak = 0;
  let sumSq = 0;
  let count = 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i += 1) {
      const amp = Math.abs(data[i] ?? 0);
      if (amp > peak) peak = amp;
      sumSq += amp * amp;
      count += 1;
    }
  }
  return { peak, rms: count ? Math.sqrt(sumSq / count) : 0 };
}

// ============================================================================
// 5. Carrier Descriptor Energy-Field & Seam Analysis
// ============================================================================

export interface CarrierEnergyField {
  energy: number[][];
  columnCount: number;
  rowCount: number;
}

export interface CarrierColumnMeasure {
  timeRatio: number;
  centroid: number | null;
  spread: number | null;
  meanEnergy: number;
  peakEnergy: number;
  lowBandEnergy: number;
  midBandEnergy: number;
  highBandEnergy: number;
}

export interface CarrierSeamMeasure {
  centroidDelta: number | null;
  meanEnergyDelta: number;
  spreadDelta: number | null;
  centroidSlopeMismatch: number | null;
}

export interface CarrierDescriptorHints {
  centroidPathLengthNorm: number;
  spreadVariance: number;
  emptinessRatio: number;
}

export interface SpectralGridReaderLike {
  width: number;
  height: number;
  get: (x: number, y: number) => number;
}

function clampNonNegativeInt(value: number, fallback: number): number {
  const rounded = Math.round(Number.isFinite(value) ? value : fallback);
  return Math.max(0, rounded);
}

function computeBandEnergy(
  column: readonly number[],
  startRatio: number,
  endRatio: number,
  globalMax: number
): number {
  if (column.length === 0 || globalMax <= ENERGY_EPS) return 0;
  const start = clampNumLo(Math.floor(column.length * startRatio), 0, column.length);
  const end = clampNumLo(Math.ceil(column.length * endRatio), start + 1, column.length);
  let sum = 0;
  for (let i = start; i < end; i += 1) sum += column[i] ?? 0;
  return clampUnit(sum / Math.max(1, end - start) / globalMax);
}

function absNullableDelta(a: number | null, b: number | null): number | null {
  return a === null || b === null ? null : clampUnit(Math.abs(a - b));
}

function centroidSlope(
  a: CarrierColumnMeasure | undefined,
  b: CarrierColumnMeasure | undefined
): number | null {
  if (!a || !b || a.centroid === null || b.centroid === null) return null;
  return b.centroid - a.centroid;
}

/** Legacy `Fze`. */
export function validateCarrierEnergyField(field: CarrierEnergyField): void {
  const cols = clampNonNegativeInt(field.columnCount, field.energy.length);
  const rows = clampNonNegativeInt(field.rowCount, field.energy[0]?.length ?? 0);
  if (cols !== field.energy.length) {
    throw new Error(
      `CarrierEnergyField columnCount mismatch: expected ${cols}, got ${field.energy.length}`
    );
  }
  for (let c = 0; c < field.energy.length; c += 1) {
    const col = field.energy[c]!;
    if (col.length !== rows) {
      throw new Error(
        `CarrierEnergyField rowCount mismatch at column ${c}: expected ${rows}, got ${col.length}`
      );
    }
    for (let r = 0; r < col.length; r += 1) {
      const val = col[r]!;
      if (!Number.isFinite(val) || val < 0) {
        throw new Error(`CarrierEnergyField invalid energy at ${c}/${r}: ${val}`);
      }
    }
  }
}

/** Legacy `Tze`. */
export function extractCarrierEnergyField(spectralData: SpectralGridReaderLike): CarrierEnergyField {
  const columnCount = clampNonNegativeInt(spectralData.width, 0);
  const rowCount = clampNonNegativeInt(spectralData.height, 0);
  const energy: number[][] = [];
  for (let x = 0; x < columnCount; x += 1) {
    const col: number[] = [];
    for (let y = 0; y < rowCount; y += 1) {
      const val = spectralData.get(x, y);
      if (!Number.isFinite(val) || val < 0) {
        throw new Error(`SpectralData invalid carrier energy at ${x}/${y}: ${val}`);
      }
      col.push(val);
    }
    energy.push(col);
  }
  return { energy, columnCount, rowCount };
}

/** Legacy `Bze`: computes per-column spectral statistics, seam continuity, and optional hints. */
export function analyzeCarrierEnergyField(
  field: CarrierEnergyField,
  options: { includeHints?: boolean } = {}
) {
  validateCarrierEnergyField(field);
  const { energy, columnCount, rowCount } = field;
  let globalEnergyMax = 0;
  for (const col of energy) {
    for (const val of col) {
      if (val > globalEnergyMax) globalEnergyMax = val;
    }
  }

  const columns: CarrierColumnMeasure[] = energy.map((column, colIdx) => {
    const timeRatio = columnCount <= 1 ? 0 : clampUnit(colIdx / Math.max(1, columnCount - 1));
    if (rowCount <= 0 || globalEnergyMax <= ENERGY_EPS) {
      return {
        timeRatio,
        centroid: null,
        spread: null,
        meanEnergy: 0,
        peakEnergy: 0,
        lowBandEnergy: 0,
        midBandEnergy: 0,
        highBandEnergy: 0,
      };
    }
    let sum = 0;
    let peak = 0;
    let weighted = 0;
    for (let r = 0; r < rowCount; r += 1) {
      const val = column[r] ?? 0;
      sum += val;
      weighted += val * r;
      if (val > peak) peak = val;
    }
    const meanEnergy = clampUnit(sum / Math.max(1, rowCount) / globalEnergyMax);
    const peakEnergy = clampUnit(peak / globalEnergyMax);
    const centroid = sum > ENERGY_EPS ? clampUnit(weighted / sum / Math.max(1, rowCount - 1)) : null;
    let spread: number | null = null;
    if (centroid !== null) {
      const centroidRow = centroid * Math.max(1, rowCount - 1);
      const normCenter = rowCount <= 1 ? 0 : centroidRow / Math.max(1, rowCount - 1);
      let variance = 0;
      for (let r = 0; r < rowCount; r += 1) {
        const val = column[r] ?? 0;
        const normRow = rowCount <= 1 ? 0 : r / Math.max(1, rowCount - 1);
        const diff = normRow - normCenter;
        variance += val * diff * diff;
      }
      spread = clampUnit(Math.sqrt(variance / Math.max(ENERGY_EPS, sum)) / 0.5);
    }
    return {
      timeRatio,
      centroid,
      spread,
      meanEnergy,
      peakEnergy,
      lowBandEnergy: computeBandEnergy(column, 0, 0.25, globalEnergyMax),
      midBandEnergy: computeBandEnergy(column, 0.25, 0.75, globalEnergyMax),
      highBandEnergy: computeBandEnergy(column, 0.75, 1, globalEnergyMax),
    };
  });

  const seamMeasure: CarrierSeamMeasure =
    columns.length === 0
      ? {
          centroidDelta: null,
          meanEnergyDelta: 0,
          spreadDelta: null,
          centroidSlopeMismatch: null,
        }
      : (() => {
          const first = columns[0]!;
          const last = columns[columns.length - 1]!;
          const startSlope = centroidSlope(columns[0], columns[1]);
          const endSlope = centroidSlope(columns[columns.length - 2], columns[columns.length - 1]);
          return {
            centroidDelta: absNullableDelta(first.centroid, last.centroid),
            meanEnergyDelta: clampUnit(Math.abs(first.meanEnergy - last.meanEnergy)),
            spreadDelta: absNullableDelta(first.spread, last.spread),
            centroidSlopeMismatch:
              startSlope === null || endSlope === null
                ? null
                : clampUnit(Math.abs(startSlope - endSlope)),
          };
        })();

  let hints: CarrierDescriptorHints | null = null;
  if (options.includeHints !== false) {
    if (columns.length === 0) {
      hints = { centroidPathLengthNorm: 0, spreadVariance: 0, emptinessRatio: 0 };
    } else {
      let emptyCount = 0;
      let pathDeltaSum = 0;
      let pathSteps = 0;
      let spreadSum = 0;
      let spreadCount = 0;
      for (let i = 0; i < columns.length; i += 1) {
        const cur = columns[i]!;
        if (cur.centroid === null) emptyCount += 1;
        if (cur.spread !== null) {
          spreadSum += cur.spread;
          spreadCount += 1;
        }
        if (i > 0) {
          const prev = columns[i - 1]!;
          if (prev.centroid !== null && cur.centroid !== null) {
            pathDeltaSum += Math.abs(cur.centroid - prev.centroid);
            pathSteps += 1;
          }
        }
      }
      const spreadMean = spreadCount > 0 ? spreadSum / spreadCount : 0;
      let spreadVar = 0;
      if (spreadCount > 0) {
        for (const col of columns) {
          if (col.spread !== null) {
            const diff = col.spread - spreadMean;
            spreadVar += diff * diff;
          }
        }
        spreadVar /= spreadCount;
      }
      hints = {
        centroidPathLengthNorm: clampUnit(pathDeltaSum / Math.max(1, pathSteps)),
        spreadVariance: clampUnit(spreadVar),
        emptinessRatio: clampUnit(emptyCount / Math.max(1, columns.length)),
      };
    }
  }

  return {
    contractVersion: CARRIER_DESCRIPTOR_CONTRACT_VERSION,
    measure: { columns, globalEnergyMax, seamMeasure },
    hints,
  };
}

/** Legacy `Lze`. */
export function analyzeSpectralCarrierDescriptor(
  spectralData: SpectralGridReaderLike,
  options: { includeHints?: boolean } = {}
) {
  return analyzeCarrierEnergyField(extractCarrierEnergyField(spectralData), options);
}

/** Legacy `jze`: constructs a non-intrusive shadow descriptor report for diagnostics. */
export function buildCarrierDescriptorShadowReport(input: {
  spectralData: SpectralGridReaderLike;
  source?: string;
  projectName: string;
  machineId: string;
  targetId: string;
  targetLabel: string;
  renderSource: string;
  melodicHandoffKind: string;
  generatedAtIso?: string;
}) {
  const analysis = analyzeSpectralCarrierDescriptor(input.spectralData, { includeHints: true });
  const cols = analysis.measure.columns;
  const emptyColumnCount = cols.filter((c) => c.centroid === null).length;
  const sampleIndices =
    cols.length === 0
      ? []
      : [...new Set([0, Math.floor((cols.length - 1) / 2), cols.length - 1])].sort(
          (a, b) => a - b
        );
  return {
    version: CARRIER_DESCRIPTOR_PROBE_VERSION,
    reportKind: 'xensonar-carrier-descriptor-shadow-report' as const,
    generatedAtIso: input.generatedAtIso ?? new Date().toISOString(),
    source: input.source ?? 'carrier-integral-transfer-execution-context',
    projectName: input.projectName,
    machineId: input.machineId,
    targetId: input.targetId,
    targetLabel: input.targetLabel,
    renderSource: input.renderSource,
    melodicHandoffKind: input.melodicHandoffKind,
    dimensions: { columnCount: cols.length, rowCount: input.spectralData.height },
    globalEnergyMax: analysis.measure.globalEnergyMax,
    seamMeasure: analysis.measure.seamMeasure,
    hints: analysis.hints,
    emptyColumnCount,
    nonEmptyColumnCount: cols.length - emptyColumnCount,
    columnSamples: sampleIndices.map((index) => ({ index, ...cols[index]! })),
    guardrails: [
      'shadow-report-only',
      'descriptor-does-not-select-renderer',
      'descriptor-does-not-change-root-follow',
      'descriptor-does-not-change-melodic-loop',
      'descriptor-does-not-change-pinkspur-granular-contract',
    ],
  };
}

// ============================================================================
// 6. Carrier Projection Modes & Pitch-Body Field Synthesis
// ============================================================================

export type CarrierProjectionModeId = 'last-hearing' | 'grained' | 'scattered' | 'monotone';

export interface CarrierProjectionModeOption {
  readonly id: CarrierProjectionModeId;
  readonly label: string;
  readonly description: string;
  readonly enabled: true;
}

/** Legacy `VM`: canonical projection modes for carrier-to-melodic transfer. */
export const CARRIER_PROJECTION_MODES: readonly CarrierProjectionModeOption[] = [
  {
    id: 'last-hearing',
    label: 'Fretless Field',
    description:
      'structured carrier field clip: polyphonic, glissando/vibrato-capable, not Raw Audio',
    enabled: true,
  },
  {
    id: 'grained',
    label: 'Raw Audio',
    description:
      'rendered carrier sound body as audio material in the pink sample/material track',
    enabled: true,
  },
  {
    id: 'scattered',
    label: 'scattered',
    description: 'polyphonic grid projection · each carrier voice keeps its own pitch path',
    enabled: true,
  },
  {
    id: 'monotone',
    label: 'monotone',
    description: 'anchor body with a pitch curve such as 5.115',
    enabled: true,
  },
];

/** Legacy `qB`: normalizes legacy and canonical carrier projection mode names. */
export function normalizeCarrierProjectionMode(mode: string | null | undefined): CarrierProjectionModeId {
  if (
    mode === 'last-hearing' ||
    mode === 'grained' ||
    mode === 'scattered' ||
    mode === 'monotone'
  ) {
    return mode;
  }
  if (mode === 'anchor-body') return 'monotone';
  if (mode === 'experimental-frequency-projection') return 'scattered';
  return 'last-hearing';
}

/** Legacy `QB`: falls back to `glassPad` when a preset is empty or sample-backed. */
export function normalizeCarrierInstrumentPreset(preset: string | null | undefined): string {
  return preset && !preset.startsWith('sample:') ? preset : 'glassPad';
}

/** Legacy `lje`: picks the first enabled instrument preset from a carrier synth config. */
export function resolveCarrierConfigInstrumentPreset(config: {
  synthPattern?: { tracks?: Array<{ enabled?: boolean; instrumentPreset?: string }> };
  synthPatch?: { trackPatches?: Array<{ enabled?: boolean; instrumentPreset?: string }> };
}): string {
  const fromPattern = config.synthPattern?.tracks?.find((t) => t.enabled !== false)?.instrumentPreset;
  const fromPatch = config.synthPatch?.trackPatches?.find((t) => t.enabled !== false)?.instrumentPreset;
  return normalizeCarrierInstrumentPreset(fromPattern ?? fromPatch ?? 'glassPad');
}

/** Legacy `HK`: clamps a pitch-line index to the available line list. */
export function clampPitchLineIndex(
  host: { pitchLines: { length: number } },
  index: number
): number {
  return clampNumLo(Math.round(index), 0, Math.max(0, host.pitchLines.length - 1));
}

/** Legacy `OE`: clamps a finite scalar into `[-1, 1]`, mapping non-finite values to `0`. */
export function clampSignedUnit(value: number): number {
  return clampNumLo(Number.isFinite(value) ? value : 0, -1, 1);
}

export interface CarrierBodyFieldNote {
  startBeat: number;
  durationBeats: number;
  gate?: number;
  lineHz?: number;
  octaveOffset?: number;
  velocity?: number;
}

export interface CarrierBodyFieldPattern {
  baseHz?: number;
  repetitionModel?: string;
  notes: readonly CarrierBodyFieldNote[];
}

/** Legacy `cje`: computes a note's gated end beat. */
export function computeNoteEndBeat(note: Pick<CarrierBodyFieldNote, 'startBeat' | 'durationBeats' | 'gate'>): number {
  return (
    note.startBeat +
    Math.max(0.0625, note.durationBeats) * clampNumLo(note.gate || 1, 0.05, 2)
  );
}

/** Legacy `UB`: computes a note's frequency respecting octave vs tritave repetition. */
export function computeNoteHarmonicHz(
  pattern: Pick<CarrierBodyFieldPattern, 'baseHz' | 'repetitionModel'>,
  note: Pick<CarrierBodyFieldNote, 'lineHz' | 'octaveOffset'>
): number {
  const ratio = pattern.repetitionModel === 'tritave' ? 3 : 2;
  const baseHz = Number.isFinite(note.lineHz ?? NaN)
    ? Number(note.lineHz)
    : Math.max(1, pattern.baseHz || 220);
  const oct = Number.isFinite(note.octaveOffset ?? NaN) ? Number(note.octaveOffset) : 0;
  return clampNumLo(baseHz * Math.pow(ratio, oct), 1, 12000);
}

/** Legacy `T_`: wraps a 1D curve into a local-field deformation target slot. */
export function buildFieldSlotCurve(samples: readonly number[]) {
  const resolution = clampNumLo(Math.round(samples.length || 360), 64, 512);
  const curve = new Array<number>(resolution).fill(0).map((_, i) =>
    clampSignedUnit(samples[Math.min(samples.length - 1, i)] ?? 0)
  );
  return {
    edgeHandles: { left: curve[0] ?? 0, right: curve[curve.length - 1] ?? 0 },
    deformation: {
      resolution,
      curve,
      interior: [...curve],
      xOffsets: new Array<number>(resolution).fill(0),
      smoothing: 0.34,
    },
  };
}

/** Legacy `uje`: synthesizes a 360-point pitch-elastic + dynamic-fade local field from pattern notes. */
export function synthesizeCarrierBodyField(
  pattern: CarrierBodyFieldPattern,
  totalBeats: number,
  nowMs: number = Date.now()
) {
  const baseHz = Math.max(1, pattern.baseHz || 220);
  const activeNotes = pattern.notes.filter((n) => n.durationBeats > 0);
  const semitoneTrack = new Array<number>(360).fill(0);
  const densityTrack = new Array<number>(360).fill(0);
  let heldSemitones = 0;

  for (let i = 0; i < 360; i += 1) {
    const beat = (i / 359) * Math.max(1e-4, totalBeats);
    const sounding = activeNotes.filter((n) => beat >= n.startBeat && beat <= computeNoteEndBeat(n));
    if (sounding.length > 0) {
      let weightedSemi = 0;
      let weightSum = 0;
      let velSum = 0;
      for (const note of sounding) {
        const hz = computeNoteHarmonicHz(pattern, note);
        const semi = 12 * Math.log2(hz / baseHz);
        const vel = clampNumLo(note.velocity || 0.8, 0.05, 1);
        weightedSemi += semi * vel;
        weightSum += vel;
        velSum += vel;
      }
      heldSemitones = weightSum > 0 ? weightedSemi / weightSum : heldSemitones;
      densityTrack[i] = Math.min(1, velSum / Math.max(1, sounding.length));
    } else {
      densityTrack[i] = 0;
    }
    semitoneTrack[i] = heldSemitones;
  }

  const maxAbsSemi = semitoneTrack.reduce((acc, v) => Math.max(acc, Math.abs(v)), 0);
  const semiNorm = Math.max(1, maxAbsSemi, 12);
  const pitchCurve = semitoneTrack.map((v) => clampSignedUnit(v / semiNorm));
  const peakDensity = densityTrack.reduce((acc, v) => Math.max(acc, v), 0);
  const dynamicCurve = densityTrack.map((v) => {
    const norm = peakDensity > 0 ? v / peakDensity : 0.5;
    return clampSignedUnit(norm * 1.55 - 0.72);
  });

  const dynamicSlot = buildFieldSlotCurve(dynamicCurve);
  const pitchSlot = buildFieldSlotCurve(pitchCurve);

  return {
    id: `carrier-integral-body-field-${nowMs}`,
    geometryKind: 'linear-strip' as const,
    interpreterKind: 'pitch-elastic' as const,
    enabled: true,
    bypassed: false,
    referenceLevel: 0,
    range: { startRatio: 0, endRatio: 1 },
    edgeHandles: { ...pitchSlot.edgeHandles },
    baseCurve: { kind: 'smooth' as const },
    deformation: {
      ...pitchSlot.deformation,
      curve: [...pitchSlot.deformation.curve],
      interior: [...pitchSlot.deformation.interior],
      xOffsets: [...pitchSlot.deformation.xOffsets],
    },
    targetSlots: {
      'dynamic-fade': dynamicSlot,
      'pitch-elastic': pitchSlot,
    },
  };
}
