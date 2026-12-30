/**
 * TS-MOD-41: Material Selection Helpers, Root-Follow Bank & Synth/Formant Schema Normalization
 *
 * Recombines the pure material-selection, Root-Follow bank normalization, synth pattern/patch
 * schema, carrier integral timbre, formant window plan, and legacy Nodal fallback logic from:
 *   - src/audio/01b_material_library_and_rfl_bank.js
 *       (`p0e`, `h0e`, `g0e`, `b0e`, `y0e`, `S0e`, `pV`, `hV`, `eg`, `A0e`, `x0e`, `M0e`, `fV`,
 *        `w0e`, `R0e`, `gV`, `bV`, `I0e`, `m3`, `V0e`, `W0e`, `Q0e`, `$0e`, `X0e`, `XT`, `vV`,
 *        `Y0e`, `Zf`, `Wt`, `J0e`, `Z0e`, `ege`, `tge`, `__xenRflEntBankClean`,
 *        `__xenRflNodalBankClean`, `nge`, `AV`, `rge`, `Nd`, `age`, `oge`, `tg`, `BI`, `YT`,
 *        `HS`, `p3`, `Gp`, `xV`, `sge`, `lge`, `__mlRflLegacyNodalFallback`)
 *
 * Note: `__xenPitchIdentity` and `__xenRflPitchLabel` stay standalone in 01b for
 * `tests/rfl_pitch_identity.test.cjs` (which slices between `function __xenPitchIdentity(` and
 * `function tg(`); this module also exports the typed `normalizePitchIdentityRecord` used by `tg`.
 *
 * Zero DOM/window mutations; compiled into the unified `__XenCore` bundle as
 * `__XenTs_rflBankAndMaterialSelection`.
 */

/* ============================================================================
 * Material Track Origin, Selection & Browser Navigation (`p0e`..`Q0e`)
 * ========================================================================== */

export type MaterialWorkspaceOrigin =
  | 'wave-material'
  | 'microtonal-logic'
  | 'legacy-forge'
  | 'external'
  | 'forge-workshop';

export interface MaterialEntryLike {
  id: string;
  name: string;
  role?: string;
  bars?: number;
  workspaceOrigin?: string;
  renderMode?: string;
  rootFollowPreferred?: boolean;
  preferredMyzelGroup?: string | null;
  blob?: { size: number } | null;
  [key: string]: unknown;
}

/** Legacy `p0e` */
export function isValidMaterialWorkspaceOrigin(value: unknown): value is MaterialWorkspaceOrigin {
  return (
    value === 'wave-material' ||
    value === 'microtonal-logic' ||
    value === 'legacy-forge' ||
    value === 'external' ||
    value === 'forge-workshop'
  );
}

/** Legacy `h0e` */
export function inferMaterialWorkspaceOrigin(
  entry: { workspaceOrigin?: unknown; renderMode?: string } | null | undefined
): MaterialWorkspaceOrigin | undefined {
  if (!entry) return undefined;
  if (isValidMaterialWorkspaceOrigin(entry.workspaceOrigin)) return entry.workspaceOrigin;
  if (entry.renderMode?.includes('microtonal-logic')) return 'microtonal-logic';
  if (entry.renderMode?.includes('wave-material')) return 'wave-material';
  if (entry.renderMode?.includes('legacy')) return 'legacy-forge';
  return undefined;
}

/** Legacy `g0e` */
export function resolveMaterialPreferredMyzelGroup(
  entry: { preferredMyzelGroup?: string | null } | null | undefined,
  handoffProfile: { preferredMyzelGroup?: string | null } | null | undefined,
  validGroups: readonly { id: string }[]
): string | null {
  if (entry?.preferredMyzelGroup && validGroups.some((g) => g.id === entry.preferredMyzelGroup)) {
    return entry.preferredMyzelGroup;
  }
  return handoffProfile?.preferredMyzelGroup ?? null;
}

/** Legacy `b0e` */
export function findMaterialEntryIndex(entries: readonly { id: string }[], id: string): number {
  return id ? entries.findIndex((e) => e.id === id) : -1;
}

/** Legacy `y0e` */
export function resolveInitialMaterialManageId(args: {
  requestedId?: string | null;
  activeId?: string | null;
  entries: readonly { id: string }[];
}): string {
  return args.requestedId ?? args.activeId ?? args.entries[0]?.id ?? '';
}

/** Legacy `S0e` */
export function selectFallbackMaterialEntry<T>(entries: readonly T[], index: number): T | null {
  return (
    entries[Math.min(Math.max(index, 0), Math.max(0, entries.length - 1))] ??
    entries[index - 1] ??
    null
  );
}

/** Legacy `pV` */
export function computeUmlautBrowseIndex(args: {
  entries: readonly { id: string }[];
  currentId: string;
  browseArmed: boolean;
  key: string;
  directCount: number;
}): number {
  const { entries, currentId, browseArmed, key, directCount } = args;
  const currentIdx = entries.findIndex((item) => item.id === currentId);
  const lastIdx = entries.length - 1;
  if (lastIdx < directCount) return -1;
  if (!browseArmed || currentIdx < 0 || currentIdx < directCount) {
    return Math.min(key === 'ö' ? directCount : directCount + 1, lastIdx);
  }
  return key === 'ö' ? Math.max(0, currentIdx - 1) : Math.min(lastIdx, currentIdx + 1);
}

/** Legacy `hV` */
export function isRootFollowDedicatedMaterial(entry: {
  role?: string;
  rootFollowPreferred?: boolean;
  workspaceOrigin?: string;
  renderMode?: string;
}): boolean {
  if (entry.role !== 'loop' || !entry.rootFollowPreferred) return false;
  return (
    entry.workspaceOrigin === 'spectral-forge-cut-root-follow' ||
    entry.renderMode === 'raw-root-follow-loop-selection' ||
    entry.renderMode === 'direct-root-follow-loop-upload'
  );
}

/** Legacy `eg` */
export function isMaterialTrackLoopEntry(entry: {
  role?: string;
  rootFollowPreferred?: boolean;
  workspaceOrigin?: string;
  renderMode?: string;
}): boolean {
  return entry.role === 'loop' && !isRootFollowDedicatedMaterial(entry);
}

/** Legacy `A0e` */
export function formatMaterialSourceLabel(source: string): string {
  return source === 'hotkey'
    ? 'Hotkey'
    : source === 'browser'
      ? 'Material Track browser'
      : 'Material Track';
}

/** Legacy `x0e` */
export function formatMaterialActiveStatus(name: string, bars: number, source: string): string {
  return `${formatMaterialSourceLabel(source)}: ${name} · ${bars} bars active.`;
}

/** Legacy `M0e` */
export function formatMaterialHotkeyToggleStatus(active: boolean): string {
  return active
    ? 'Material Track activated by hotkey.'
    : 'Material Track deactivated by hotkey.';
}

/** Legacy `fV` */
export function formatMaterialManageStatus(name: string, index: number, total: number): string {
  return `Manage: ${name} · position ${index + 1} of ${total}.`;
}

/** Legacy `w0e` */
export function formatMaterialDeletedStatus(name: string): string {
  return `Material Track deleted: ${name}`;
}

/** Legacy `R0e` */
export function formatMaterialRenamedStatus(name: string): string {
  return `Material Track renamed: ${name}`;
}

/** Legacy `gV` */
export function formatMaterialPlaylistMovedStatus(
  name: string,
  position: number,
  total: number
): string {
  return `Moved in the playlist: ${name} · position ${position} of ${total}.`;
}

/** Legacy `bV` */
export function findMaterialEntryWithIndex<T extends { id: string }>(
  entries: readonly T[],
  id: string
): { entry: T; index: number } | null {
  if (!id) return null;
  const entry = entries.find((item) => item.id === id) ?? null;
  if (!entry) return null;
  const index = entries.findIndex((item) => item.id === entry.id);
  return index >= 0 ? { entry, index } : null;
}

/** Legacy `I0e` */
export function stepMaterialManageCursor<T extends { id: string }>(args: {
  entries: readonly T[];
  managedIndex: number;
  activeId: string;
  direction: number;
}): { entry: T; index: number } | null {
  const { entries, managedIndex, activeId, direction } = args;
  if (entries.length === 0) return null;
  const base = managedIndex >= 0 ? managedIndex : entries.findIndex((item) => item.id === activeId);
  const current = base >= 0 ? base : 0;
  const nextIdx = Math.min(entries.length - 1, Math.max(0, current + direction));
  const entry = entries[nextIdx];
  return entry ? { entry, index: nextIdx } : null;
}

/** Legacy `m3` */
export function getMaterialEntryName(entry: { name?: string } | null | undefined): string {
  return entry?.name ?? '';
}

/** Legacy `V0e` */
export function resolveMaterialMyzelHandoffTarget(args: {
  followForgeHandoff: boolean;
  materialLoopActive: boolean;
  effectiveLoopMyzelGroup: string | null;
  currentGroup: string;
}): string | null {
  const { followForgeHandoff, materialLoopActive, effectiveLoopMyzelGroup, currentGroup } = args;
  return !followForgeHandoff ||
    !materialLoopActive ||
    !effectiveLoopMyzelGroup ||
    currentGroup === effectiveLoopMyzelGroup
    ? null
    : effectiveLoopMyzelGroup;
}

/** Legacy `W0e` */
export function stripAudioFileExtensionForTitle(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, '').trim() || 'Loop Upload';
}

/** Legacy `Q0e` */
export function clampLoopUploadMultiplier(value: number): number {
  return Math.max(1, Math.min(16, Math.round(value) || 1));
}

/* ============================================================================
 * Root-Follow Bank, Synth Pattern, Integral Timbre & Formant Window Plan
 * ========================================================================== */

export type RenderSourceKind =
  | 'synth-live'
  | 'synth-frozen-sample'
  | 'material-import'
  | 'sample-block';

export const RENDER_SOURCE_KINDS: readonly RenderSourceKind[] = [
  'synth-live',
  'synth-frozen-sample',
  'material-import',
  'sample-block',
];

export const RFL_BANK_SCHEMA_VERSION = 3 as const;
export const RFL_BANK_STORAGE_KEY = 'xensonar-root-follow-loop-bank-v1' as const;

export interface RflPitchIdentity {
  version: 1;
  reference: 'main' | 'nested' | 'free' | 'unknown';
  tuningId: string | null;
  pitchConstraint: 'continuous' | 'discrete' | 'unknown';
}

export interface RflSynthTrack {
  id: string;
  label: string;
  color: string;
  instrumentRole: 'bass' | 'companion' | 'aux' | 'texture';
  instrumentPreset: string | null;
  patternPresetId: string | null;
  enabled: boolean;
  volume: number;
  pan: number;
}

export interface CarrierIntegralOscillator {
  type: 'sine' | 'square' | 'sawtooth' | 'triangle';
  gain: number;
  freqMul: number;
  detune: number;
}

export interface CarrierIntegralTimbre {
  schemaVersion: 'carrier-integral-timbre-v1';
  presetId: string;
  paramsHash: string;
  oscillators: CarrierIntegralOscillator[];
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

export interface RflCarrierTransfer {
  version: 1;
  instrumentPolicy?: 'track';
  mode: 'last-hearing' | 'scattered' | 'monotone' | 'grained' | null;
  materialId: string | null;
  projectId: string | null;
  revision: number | null;
  sourceVoiceId: string | null;
  geometryVersion: 1 | null;
  fallbackKind: 'basic-synth' | 'native-compatible' | null;
}

export interface RflSynthNote {
  id: string;
  carrierGeometryVersion: 1 | null;
  trackId: string;
  startBeat: number;
  durationBeats: number;
  gridStepOffset: number;
  channelIndex: number;
  octaveOffset: number;
  velocity: number;
  gate: number;
  lineId: string | null;
  lineHz: number | null;
  instrumentPresetOverride: string | null;
  compiledGainCurve: number[] | null;
  compiledPitchSemitones: number[] | null;
  panOverride: number | null;
  carrierIntegralTimbre: CarrierIntegralTimbre | null;
  materialPitchMode: string | null;
  noteClass: 'standard' | 'material-base' | 'material-fragment' | 'carrier-field' | 'carrier-fragment';
  renderSourceKind: RenderSourceKind;
  sourceMaterialId: string | null;
  carrierTransfer: RflCarrierTransfer | null;
  anchorHz: number | null;
  sourceTempoBpm: number | null;
  sourceLoopDurationSec: number | null;
  sampleOffsetSec: number | null;
  samplePlaybackDurationSec: number | null;
  fadeInBeats: number;
  fadeOutBeats: number;
  localField: Record<string, unknown> | null;
  spectralWindowMeta: Record<string, unknown> | null;
}

export interface RflSynthPattern {
  bars: number;
  beatsPerBar: number;
  stepsPerBar: number;
  segmentCount: number;
  baseHz: number;
  tuning: string;
  repetitionModel: string;
  activeTrackIds: string[];
  tracks: RflSynthTrack[];
  notes: RflSynthNote[];
  nodalInstruments?: Record<string, unknown>;
  entrophonInstruments?: Record<string, unknown>;
}

export interface RflTrackPatch {
  id: string;
  instrumentPreset: string | null;
  patternPresetId: string | null;
  enabled: boolean;
  volume: number;
  pan: number;
}

export interface RflSynthPatch {
  compositionPresetId: string;
  baseHz: number;
  tuning: string;
  repetitionModel: string;
  trackPatches: RflTrackPatch[];
  carrierIntegralTimbre: CarrierIntegralTimbre | null;
}

export interface RflFormantWindowBand {
  id: string;
  role: 'body-band' | 'surface-band' | 'residual-band' | 'transient-dust' | 'core-line';
  centerRatioCurve: number[];
  bandwidthRatioCurve: number[];
  gainCurve: number[];
  confidenceCurve: number[] | undefined;
  roughnessCurve: number[] | undefined;
}

export interface RflFormantWindowPlan {
  schemaVersion: 'root-follow-formant-window-plan-v1';
  sourceMachineId: string;
  sourceSchemaVersion: string;
  curveResolution: number;
  maxBands: number;
  rootReferenceHz: number;
  durationBeats: number;
  bands: RflFormantWindowBand[];
  roughnessCurve: number[];
  transientDustCurve: number[];
  residualEnergyCurve: number[];
  summary: {
    inputEnergy: number;
    retainedLineEnergy: number;
    textureEnergy: number;
    transientEnergy: number;
    rawMaxSliceGain: number;
    maxSliceGain: number;
    safeGainCeiling: number;
    gainCeilingScaleCount: number;
    bandCount: number;
    curveResolution: number;
    estimatedAutomationCurves: number;
    emptySliceCount: number;
    opposingTrackPairCount: number;
    maxResidualSlice: number;
    maxRoughnessSlice: number;
    maxTransientDustSlice: number;
  };
}

export interface RootFollowEntryConfig {
  sourceKind: 'synth' | 'material';
  carrierGeometryVersion?: 1;
  pitchIdentity?: RflPitchIdentity;
  renderMode: 'flowing' | 'grainy' | 'direct';
  anchorGridStep: number | null;
  synthPattern: RflSynthPattern | null;
  synthPatch: RflSynthPatch | null;
  formantWindowPlan: RflFormantWindowPlan | null;
}

export interface RootFollowBankState {
  schemaVersion: 3;
  memberIds: string[];
  orderedIds: string[];
  aliases: Record<string, string>;
  entryConfigs: Record<string, RootFollowEntryConfig>;
}

export const DEFAULT_RFL_ENTRY_CONFIG: RootFollowEntryConfig = {
  sourceKind: 'material',
  renderMode: 'flowing',
  anchorGridStep: null,
  synthPattern: null,
  synthPatch: null,
  formantWindowPlan: null,
};

/** Legacy `X0e` */
export function normalizeRenderSourceKind(value: unknown): RenderSourceKind | null {
  return typeof value === 'string' && (RENDER_SOURCE_KINDS as readonly string[]).includes(value)
    ? (value as RenderSourceKind)
    : null;
}

/** Legacy `XT` */
export function inferNoteRenderSourceKind(args: {
  renderSourceKind?: unknown;
  noteClass?: unknown;
  presetId?: unknown;
}): RenderSourceKind {
  const explicit = normalizeRenderSourceKind(args.renderSourceKind);
  if (explicit) return explicit;
  if (args.noteClass === 'material-base' || args.noteClass === 'material-fragment') {
    return 'material-import';
  }
  if (typeof args.presetId === 'string' && args.presetId.startsWith('sample:')) {
    return 'sample-block';
  }
  return 'synth-live';
}

/** Legacy `vV` */
export function isSampleBackedRenderSource(kind: unknown): boolean {
  return kind === 'material-import' || kind === 'sample-block' || kind === 'synth-frozen-sample';
}

/** Legacy `Wt` */
export function clampFiniteBounded(
  value: unknown,
  fallback: number,
  min = -Infinity,
  max = Infinity
): number {
  return Number.isFinite((value ?? NaN) as number)
    ? Math.max(min, Math.min(max, Number(value)))
    : fallback;
}

/** Legacy `J0e` & `p3` */
export function filterStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

/** Legacy `Z0e` */
export function normalizeRflSynthTrack(raw: unknown): RflSynthTrack | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string') return null;
  const role: RflSynthTrack['instrumentRole'] =
    t.instrumentRole === 'bass' ||
    t.instrumentRole === 'companion' ||
    t.instrumentRole === 'aux' ||
    t.instrumentRole === 'texture'
      ? t.instrumentRole
      : 'aux';
  return {
    id: t.id,
    label: typeof t.label === 'string' ? t.label : t.id,
    color: typeof t.color === 'string' ? t.color : '#c084fc',
    instrumentRole: role,
    instrumentPreset: typeof t.instrumentPreset === 'string' ? t.instrumentPreset : null,
    patternPresetId: typeof t.patternPresetId === 'string' ? t.patternPresetId : null,
    enabled: t.enabled !== false,
    volume: clampFiniteBounded(t.volume, 0.8, 0, 1),
    pan: clampFiniteBounded(t.pan, 0, -1, 1),
  };
}

/** Legacy `AV` */
export function normalizeCarrierIntegralTimbre(raw: unknown): CarrierIntegralTimbre | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (t.schemaVersion !== 'carrier-integral-timbre-v1') return null;
  const oscillators: CarrierIntegralOscillator[] = [];
  if (Array.isArray(t.oscillators)) {
    for (const item of t.oscillators) {
      if (!item || typeof item !== 'object') continue;
      const o = item as Record<string, unknown>;
      const type: CarrierIntegralOscillator['type'] =
        o.type === 'sine' || o.type === 'square' || o.type === 'sawtooth' || o.type === 'triangle'
          ? o.type
          : 'sine';
      const gain = clampFiniteBounded(o.gain, 0.1, 0, 1);
      if (gain <= 1e-4) continue;
      oscillators.push({
        type,
        gain,
        freqMul: clampFiniteBounded(o.freqMul, 1, 0.125, 8),
        detune: clampFiniteBounded(o.detune, 0, -1200, 1200),
      });
      if (oscillators.length >= 6) break;
    }
  }
  const filterType: CarrierIntegralTimbre['filterType'] =
    t.filterType === 'lowpass' || t.filterType === 'highpass' || t.filterType === 'bandpass'
      ? t.filterType
      : 'bandpass';
  return {
    schemaVersion: 'carrier-integral-timbre-v1',
    presetId: typeof t.presetId === 'string' ? t.presetId : 'neutral-body',
    paramsHash: typeof t.paramsHash === 'string' ? t.paramsHash : 'unknown',
    oscillators,
    filterType,
    filterFrequency: clampFiniteBounded(t.filterFrequency, 1650, 160, 7200),
    filterQ: clampFiniteBounded(t.filterQ, 0.9, 0.1, 8),
    attackScale: clampFiniteBounded(t.attackScale, 0.08, 0.005, 0.6),
    releaseScale: clampFiniteBounded(t.releaseScale, 0.42, 0.04, 1.4),
    transientGain: clampFiniteBounded(t.transientGain, 0.1, 0, 0.45),
    panSpread: clampFiniteBounded(t.panSpread, 0.14, 0, 0.65),
    drive: clampFiniteBounded(t.drive, 0.18, 0, 1),
    outputGain: clampFiniteBounded(t.outputGain, 0.82, 0.18, 1),
  };
}

/** Legacy `ege` */
export function normalizeRflSynthNote(
  raw: unknown,
  trackPresetId: string | null = null
): RflSynthNote | null {
  if (!raw || typeof raw !== 'object') return null;
  const n = raw as Record<string, unknown>;
  if (typeof n.id !== 'string' || typeof n.trackId !== 'string') return null;
  const noteClass: RflSynthNote['noteClass'] =
    n.noteClass === 'material-base' ||
    n.noteClass === 'material-fragment' ||
    n.noteClass === 'carrier-field' ||
    n.noteClass === 'carrier-fragment'
      ? n.noteClass
      : 'standard';
  const presetOverride =
    typeof n.instrumentPresetOverride === 'string' ? n.instrumentPresetOverride : null;
  const durationBeats = clampFiniteBounded(
    n.durationBeats,
    0.25,
    n.carrierGeometryVersion === 1 ? 1e-9 : 0.0625
  );
  const ct =
    n.carrierTransfer && typeof n.carrierTransfer === 'object'
      ? (n.carrierTransfer as Record<string, unknown>)
      : null;
  return {
    id: n.id,
    carrierGeometryVersion: n.carrierGeometryVersion === 1 ? 1 : null,
    trackId: n.trackId,
    startBeat: clampFiniteBounded(n.startBeat, 0, 0),
    durationBeats,
    gridStepOffset: Math.round(clampFiniteBounded(n.gridStepOffset, 0)),
    channelIndex: Math.round(clampFiniteBounded(n.channelIndex, 0, 0)),
    octaveOffset: Math.round(clampFiniteBounded(n.octaveOffset, 0)),
    velocity: clampFiniteBounded(n.velocity, 0.8, 0, 1),
    gate: clampFiniteBounded(n.gate, 1, 0, 1.5),
    lineId: typeof n.lineId === 'string' ? n.lineId : null,
    lineHz: Number.isFinite((n.lineHz ?? NaN) as number) ? Math.max(1, Number(n.lineHz)) : null,
    instrumentPresetOverride: presetOverride,
    compiledGainCurve: Array.isArray(n.compiledGainCurve)
      ? n.compiledGainCurve.slice(0, 512).map((v) => clampFiniteBounded(v, 1, 0, 4))
      : null,
    compiledPitchSemitones: Array.isArray(n.compiledPitchSemitones)
      ? n.compiledPitchSemitones.slice(0, 512).map((v) => clampFiniteBounded(v, 0, -48, 48))
      : null,
    panOverride: Number.isFinite(n.panOverride as number)
      ? clampFiniteBounded(n.panOverride, 0, -1, 1)
      : null,
    carrierIntegralTimbre: normalizeCarrierIntegralTimbre(n.carrierIntegralTimbre),
    materialPitchMode: typeof n.materialPitchMode === 'string' ? n.materialPitchMode : null,
    noteClass,
    renderSourceKind: inferNoteRenderSourceKind({
      renderSourceKind: n.renderSourceKind,
      noteClass,
      presetId: presetOverride ?? trackPresetId,
    }),
    sourceMaterialId: typeof n.sourceMaterialId === 'string' ? n.sourceMaterialId : null,
    carrierTransfer:
      ct && ct.version === 1
        ? {
            version: 1,
            ...(ct.instrumentPolicy === 'track' ? { instrumentPolicy: 'track' as const } : {}),
            mode:
              typeof ct.mode === 'string' &&
              ['last-hearing', 'scattered', 'monotone', 'grained'].includes(ct.mode)
                ? (ct.mode as RflCarrierTransfer['mode'])
                : null,
            materialId: typeof ct.materialId === 'string' ? ct.materialId : null,
            projectId: typeof ct.projectId === 'string' ? ct.projectId : null,
            revision: typeof ct.revision === 'number' && Number.isFinite(ct.revision) ? ct.revision : null,
            sourceVoiceId: typeof ct.sourceVoiceId === 'string' ? ct.sourceVoiceId : null,
            geometryVersion: ct.geometryVersion === 1 ? 1 : null,
            fallbackKind:
              typeof ct.fallbackKind === 'string' &&
              ['basic-synth', 'native-compatible'].includes(ct.fallbackKind)
                ? (ct.fallbackKind as RflCarrierTransfer['fallbackKind'])
                : null,
          }
        : null,
    anchorHz: Number.isFinite((n.anchorHz ?? NaN) as number) ? Math.max(1, Number(n.anchorHz)) : null,
    sourceTempoBpm: Number.isFinite((n.sourceTempoBpm ?? NaN) as number)
      ? Math.max(1, Number(n.sourceTempoBpm))
      : null,
    sourceLoopDurationSec: Number.isFinite((n.sourceLoopDurationSec ?? NaN) as number)
      ? Math.max(0.005, Number(n.sourceLoopDurationSec))
      : null,
    sampleOffsetSec: Number.isFinite((n.sampleOffsetSec ?? NaN) as number)
      ? Math.max(0, Number(n.sampleOffsetSec))
      : null,
    samplePlaybackDurationSec: Number.isFinite((n.samplePlaybackDurationSec ?? NaN) as number)
      ? Math.max(0.005, Number(n.samplePlaybackDurationSec))
      : null,
    fadeInBeats: clampFiniteBounded(n.fadeInBeats, 0, 0, durationBeats),
    fadeOutBeats: clampFiniteBounded(n.fadeOutBeats, 0, 0, durationBeats),
    localField:
      n.localField && typeof n.localField === 'object'
        ? (n.localField as Record<string, unknown>)
        : null,
    spectralWindowMeta:
      n.spectralWindowMeta && typeof n.spectralWindowMeta === 'object'
        ? (n.spectralWindowMeta as Record<string, unknown>)
        : null,
  };
}

/** Unified sanitizer for legacy `__xenRflEntBankClean` & `__xenRflNodalBankClean` */
export function sanitizeRflPrefixedInstrumentBank(
  bank: unknown,
  prefix: 'entrophon:' | 'nodal:',
  fieldName: 'entrophonInstruments' | 'nodalInstruments'
): Record<string, Record<string, unknown>> {
  if (!bank || typeof bank !== 'object' || Array.isArray(bank)) return {};
  const out: Record<string, unknown> = {};
  let count = 0;
  for (const [k, v] of Object.entries(bank as Record<string, unknown>)) {
    if (
      typeof k !== 'string' ||
      !k.startsWith(prefix) ||
      k.length > 220 ||
      !v ||
      typeof v !== 'object'
    ) {
      continue;
    }
    if (++count > 48) break;
    out[k] = JSON.parse(JSON.stringify(v));
  }
  return count ? { [fieldName]: out } : {};
}

/** Legacy `tge` */
export function normalizeRflSynthPattern(raw: unknown): RflSynthPattern | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const tracks = Array.isArray(t.tracks)
    ? t.tracks.map(normalizeRflSynthTrack).filter((item): item is RflSynthTrack => item !== null)
    : [];
  const presetByTrack = new Map<string, string | null>(
    tracks.map((track) => [track.id, track.instrumentPreset])
  );
  return {
    bars: Math.max(1, Math.round(clampFiniteBounded(t.bars, 1, 1))),
    beatsPerBar: Math.max(1, clampFiniteBounded(t.beatsPerBar, 4, 1)),
    stepsPerBar: Math.max(1, Math.round(clampFiniteBounded(t.stepsPerBar, 16, 1))),
    segmentCount: Math.max(1, Math.round(clampFiniteBounded(t.segmentCount, 4, 1))),
    baseHz: Math.max(1, clampFiniteBounded(t.baseHz, 220, 1)),
    tuning: typeof t.tuning === 'string' ? t.tuning : '12edo',
    repetitionModel: typeof t.repetitionModel === 'string' ? t.repetitionModel : 'octave',
    activeTrackIds: Array.from(new Set(filterStringArray(t.activeTrackIds))),
    tracks,
    notes: Array.isArray(t.notes)
      ? t.notes
          .map((item) => {
            const obj = item && typeof item === 'object' ? (item as Record<string, unknown>) : null;
            const trackPreset =
              typeof obj?.trackId === 'string' ? (presetByTrack.get(obj.trackId) ?? null) : null;
            return normalizeRflSynthNote(item, trackPreset);
          })
          .filter((item): item is RflSynthNote => item !== null)
      : [],
    ...sanitizeRflPrefixedInstrumentBank(t.nodalInstruments, 'nodal:', 'nodalInstruments'),
    ...sanitizeRflPrefixedInstrumentBank(
      t.entrophonInstruments,
      'entrophon:',
      'entrophonInstruments'
    ),
  };
}

/** Legacy `nge` */
export function normalizeRflTrackPatch(raw: unknown): RflTrackPatch | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string') return null;
  return {
    id: t.id,
    instrumentPreset: typeof t.instrumentPreset === 'string' ? t.instrumentPreset : null,
    patternPresetId: typeof t.patternPresetId === 'string' ? t.patternPresetId : null,
    enabled: t.enabled !== false,
    volume: clampFiniteBounded(t.volume, 0.8, 0, 1),
    pan: clampFiniteBounded(t.pan, 0, -1, 1),
  };
}

/** Legacy `rge` */
export function normalizeRflSynthPatch(raw: unknown): RflSynthPatch | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  return {
    compositionPresetId: typeof t.compositionPresetId === 'string' ? t.compositionPresetId : 'jazz',
    baseHz: Math.max(1, clampFiniteBounded(t.baseHz, 220, 1)),
    tuning: typeof t.tuning === 'string' ? t.tuning : '12edo',
    repetitionModel: typeof t.repetitionModel === 'string' ? t.repetitionModel : 'octave',
    trackPatches: Array.isArray(t.trackPatches)
      ? t.trackPatches
          .map(normalizeRflTrackPatch)
          .filter((item): item is RflTrackPatch => item !== null)
      : [],
    carrierIntegralTimbre: normalizeCarrierIntegralTimbre(t.carrierIntegralTimbre ?? null),
  };
}

/** Legacy `Nd` */
export function normalizeFormantCurve(
  raw: unknown,
  fallbackLength = 64,
  min = -Infinity,
  max = Infinity
): number[] {
  const src: unknown[] = Array.isArray(raw)
    ? raw
    : ArrayBuffer.isView(raw)
      ? Array.from(raw as unknown as ArrayLike<number>)
      : [];
  const mapped = src
    .map((v) => clampFiniteBounded(v, 0, min, max))
    .filter((v) => Number.isFinite(v));
  return mapped.length
    ? mapped.slice(0, 512)
    : new Array<number>(Math.max(2, Math.min(512, Math.round(fallbackLength || 64)))).fill(0);
}

/** Legacy `age` */
export function normalizeFormantWindowBand(
  raw: unknown,
  curveResolution: number
): RflFormantWindowBand | null {
  if (!raw || typeof raw !== 'object') return null;
  const n = raw as Record<string, unknown>;
  const role: RflFormantWindowBand['role'] =
    n.role === 'body-band' ||
    n.role === 'surface-band' ||
    n.role === 'residual-band' ||
    n.role === 'transient-dust'
      ? n.role
      : 'core-line';
  return {
    id: typeof n.id === 'string' && n.id.trim() ? n.id : `root-follow-formant-band-${role}`,
    role,
    centerRatioCurve: normalizeFormantCurve(n.centerRatioCurve, curveResolution, 0.03125, 96),
    bandwidthRatioCurve: normalizeFormantCurve(n.bandwidthRatioCurve, curveResolution, 0.001, 16),
    gainCurve: normalizeFormantCurve(n.gainCurve, curveResolution, 0, 1),
    confidenceCurve:
      Array.isArray(n.confidenceCurve) || ArrayBuffer.isView(n.confidenceCurve)
        ? normalizeFormantCurve(n.confidenceCurve, curveResolution, 0, 1)
        : undefined,
    roughnessCurve:
      Array.isArray(n.roughnessCurve) || ArrayBuffer.isView(n.roughnessCurve)
        ? normalizeFormantCurve(n.roughnessCurve, curveResolution, 0, 1)
        : undefined,
  };
}

/** Legacy `oge` */
export function normalizeFormantWindowPlan(raw: unknown): RflFormantWindowPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  if (t.schemaVersion !== 'root-follow-formant-window-plan-v1') return null;
  const curveResolution = Math.max(
    2,
    Math.min(512, Math.round(clampFiniteBounded(t.curveResolution, 64, 2, 512)))
  );
  const maxBands = Math.max(1, Math.min(32, Math.round(clampFiniteBounded(t.maxBands, 8, 1, 32))));
  const bands = Array.isArray(t.bands)
    ? t.bands
        .map((band) => normalizeFormantWindowBand(band, curveResolution))
        .filter((band): band is RflFormantWindowBand => band !== null)
        .slice(0, maxBands)
    : [];
  const s = (t.summary && typeof t.summary === 'object' ? t.summary : {}) as Record<string, unknown>;
  return {
    schemaVersion: 'root-follow-formant-window-plan-v1',
    sourceMachineId:
      typeof t.sourceMachineId === 'string' ? t.sourceMachineId : 'unknown-formant-machine',
    sourceSchemaVersion:
      typeof t.sourceSchemaVersion === 'string' ? t.sourceSchemaVersion : 'unknown-source-schema',
    curveResolution,
    maxBands,
    rootReferenceHz: clampFiniteBounded(t.rootReferenceHz, 110, 1, 48e3),
    durationBeats: clampFiniteBounded(t.durationBeats, 4, 0.0625, 512),
    bands,
    roughnessCurve: normalizeFormantCurve(t.roughnessCurve, curveResolution, 0, 1),
    transientDustCurve: normalizeFormantCurve(t.transientDustCurve, curveResolution, 0, 1),
    residualEnergyCurve: normalizeFormantCurve(t.residualEnergyCurve, curveResolution, 0, 1),
    summary: {
      inputEnergy: clampFiniteBounded(s.inputEnergy, 0, 0),
      retainedLineEnergy: clampFiniteBounded(s.retainedLineEnergy, 0, 0),
      textureEnergy: clampFiniteBounded(s.textureEnergy, 0, 0),
      transientEnergy: clampFiniteBounded(s.transientEnergy, 0, 0),
      rawMaxSliceGain: clampFiniteBounded(s.rawMaxSliceGain, 0, 0),
      maxSliceGain: clampFiniteBounded(s.maxSliceGain, 0, 0),
      safeGainCeiling: clampFiniteBounded(s.safeGainCeiling, 0.86, 0, 4),
      gainCeilingScaleCount: Math.round(clampFiniteBounded(s.gainCeilingScaleCount, 0, 0)),
      bandCount: Math.round(clampFiniteBounded(s.bandCount, bands.length, 0)),
      curveResolution: Math.round(clampFiniteBounded(s.curveResolution, curveResolution, 2, 512)),
      estimatedAutomationCurves: Math.round(
        clampFiniteBounded(s.estimatedAutomationCurves, bands.length * 3 + 3, 0)
      ),
      emptySliceCount: Math.round(clampFiniteBounded(s.emptySliceCount, 0, 0)),
      opposingTrackPairCount: Math.round(clampFiniteBounded(s.opposingTrackPairCount, 0, 0)),
      maxResidualSlice: clampFiniteBounded(s.maxResidualSlice, 0, 0),
      maxRoughnessSlice: clampFiniteBounded(s.maxRoughnessSlice, 0, 0),
      maxTransientDustSlice: clampFiniteBounded(s.maxTransientDustSlice, 0, 0),
    },
  };
}

/** Shared typed equivalent of `__xenPitchIdentity` */
export function normalizePitchIdentityRecord(value: unknown): RflPitchIdentity | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (
    v.version !== 1 ||
    typeof v.reference !== 'string' ||
    !['main', 'nested', 'free', 'unknown'].includes(v.reference)
  ) {
    return null;
  }
  if (
    v.reference === 'nested' &&
    (typeof v.tuningId !== 'string' || !v.tuningId || v.tuningId.length > 160)
  ) {
    return null;
  }
  const pitchConstraint: RflPitchIdentity['pitchConstraint'] =
    v.pitchConstraint === 'continuous' || v.pitchConstraint === 'discrete'
      ? v.pitchConstraint
      : 'unknown';
  return {
    version: 1,
    reference: v.reference as RflPitchIdentity['reference'],
    tuningId: v.reference === 'nested' ? (v.tuningId as string) : null,
    pitchConstraint,
  };
}

/** Legacy `tg` */
export function normalizeRootFollowEntryConfig(raw: unknown): RootFollowEntryConfig {
  const t = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const sourceKind: 'synth' | 'material' = t.sourceKind === 'synth' ? 'synth' : 'material';
  const rawMode =
    t.renderMode === 'grainy' ? 'grainy' : t.renderMode === 'direct' ? 'direct' : 'flowing';
  const synthPattern = normalizeRflSynthPattern(t.synthPattern ?? null);
  const synthPatch = normalizeRflSynthPatch(t.synthPatch ?? null);
  const formantWindowPlan = normalizeFormantWindowPlan(t.formantWindowPlan ?? null);
  const pitchIdentity = normalizePitchIdentityRecord(t.pitchIdentity);
  return {
    sourceKind,
    ...(t.carrierGeometryVersion === 1 ? { carrierGeometryVersion: 1 as const } : {}),
    ...(pitchIdentity ? { pitchIdentity } : {}),
    renderMode: sourceKind === 'synth' ? 'direct' : rawMode === 'direct' ? 'flowing' : rawMode,
    anchorGridStep: Number.isFinite((t.anchorGridStep ?? NaN) as number)
      ? Math.round(Number(t.anchorGridStep))
      : null,
    synthPattern: sourceKind === 'synth' ? synthPattern : null,
    synthPatch: sourceKind === 'synth' ? synthPatch : null,
    formantWindowPlan,
  };
}

/** Legacy `BI` */
export function areRootFollowEntryConfigsEqual(a: unknown, b: unknown): boolean {
  return (
    JSON.stringify(normalizeRootFollowEntryConfig(a)) ===
    JSON.stringify(normalizeRootFollowEntryConfig(b))
  );
}

/** Legacy `YT` */
export function createEmptyRootFollowBank(): RootFollowBankState {
  return {
    schemaVersion: RFL_BANK_SCHEMA_VERSION,
    memberIds: [],
    orderedIds: [],
    aliases: {},
    entryConfigs: {},
  };
}

/** Legacy `Gp` */
export function normalizeRootFollowBank(raw: unknown): RootFollowBankState {
  const t = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawOrdered = filterStringArray(t.orderedIds);
  const rawMembers = filterStringArray(t.memberIds);
  const sourceMembers = rawMembers.length ? rawMembers : rawOrdered;
  const orderedIds = Array.from(new Set(rawOrdered.filter((id) => sourceMembers.includes(id))));
  const memberIds = Array.from(new Set(sourceMembers));
  const aliases =
    t.aliases && typeof t.aliases === 'object'
      ? Object.fromEntries(
          Object.entries(t.aliases as Record<string, unknown>).filter(
            (pair): pair is [string, string] =>
              typeof pair[0] === 'string' && typeof pair[1] === 'string'
          )
        )
      : {};
  const rawConfigs =
    t.entryConfigs && typeof t.entryConfigs === 'object'
      ? (t.entryConfigs as Record<string, unknown>)
      : {};
  const entryConfigs = Object.fromEntries(
    memberIds.map((id) => [id, normalizeRootFollowEntryConfig(rawConfigs[id] ?? DEFAULT_RFL_ENTRY_CONFIG)])
  );
  return {
    schemaVersion: RFL_BANK_SCHEMA_VERSION,
    memberIds,
    orderedIds,
    aliases,
    entryConfigs,
  };
}

/** Legacy `xV` */
export function mergeRootFollowBankWithDefaults(
  partial: Record<string, unknown> | null | undefined
): RootFollowBankState {
  return normalizeRootFollowBank({ ...createEmptyRootFollowBank(), ...(partial ?? {}) });
}

/** Legacy `sge` */
export function remapRootFollowBankIds(args: {
  bank: RootFollowBankState;
  idMap: Map<string, string>;
  validIds?: Iterable<string> | null;
}): RootFollowBankState {
  const validSet = args.validIds ? new Set(args.validIds) : null;
  const remap = (id: string) => args.idMap.get(id) ?? id;
  const memberIds = Array.from(
    new Set(args.bank.memberIds.map(remap).filter((id) => !validSet || validSet.has(id)))
  );
  const orderedIds = Array.from(
    new Set(
      args.bank.orderedIds
        .map(remap)
        .filter((id) => memberIds.includes(id) && (!validSet || validSet.has(id)))
    )
  );
  const aliases = Object.fromEntries(
    Object.entries(args.bank.aliases)
      .map(([k, v]) => [remap(k), v] as const)
      .filter(
        ([k, v]) =>
          typeof k === 'string' &&
          typeof v === 'string' &&
          memberIds.includes(k) &&
          (!validSet || validSet.has(k))
      )
  );
  const entryConfigs = Object.fromEntries(
    Object.entries(args.bank.entryConfigs)
      .map(([k, v]) => [remap(k), normalizeRootFollowEntryConfig(v)] as const)
      .filter(([k]) => memberIds.includes(k) && (!validSet || validSet.has(k)))
  );
  return {
    schemaVersion: RFL_BANK_SCHEMA_VERSION,
    memberIds,
    orderedIds,
    aliases,
    entryConfigs,
  };
}

/** Legacy `lge` */
export function areRootFollowBanksEqual(a: RootFollowBankState, b: RootFollowBankState): boolean {
  return (
    a.memberIds.length === b.memberIds.length &&
    a.memberIds.every((id, idx) => id === b.memberIds[idx]) &&
    a.orderedIds.length === b.orderedIds.length &&
    a.orderedIds.every((id, idx) => id === b.orderedIds[idx]) &&
    Object.keys(a.aliases).length === Object.keys(b.aliases).length &&
    Object.entries(a.aliases).every(([k, v]) => b.aliases[k] === v) &&
    Object.keys(a.entryConfigs).length === Object.keys(b.entryConfigs).length &&
    Object.entries(a.entryConfigs).every(([k, v]) => {
      const other = b.entryConfigs[k];
      return other ? areRootFollowEntryConfigsEqual(other, v) : false;
    })
  );
}

/** Legacy `__mlRflLegacyNodalFallback` */
export function resolveLegacyNodalRflFallback(
  entry: { blob?: { size: number } | null } | null | undefined,
  config: RootFollowEntryConfig | null | undefined,
  hasNodalInstrument: (id: string, bank: Record<string, unknown> | undefined) => unknown,
  hasEntrophonInstrument: (id: string, bank: Record<string, unknown> | undefined) => unknown
): RootFollowEntryConfig | null | undefined {
  if (config?.sourceKind !== 'synth' || !entry?.blob || !(entry.blob.size > 44)) return config;
  const pattern = config.synthPattern;
  const unsupported = (id: unknown): boolean =>
    typeof id === 'string' &&
    ((id.startsWith('nodal:') && !hasNodalInstrument(id, pattern?.nodalInstruments)) ||
      (id.startsWith('entrophon:') && !hasEntrophonInstrument(id, pattern?.entrophonInstruments)));
  if (
    !pattern?.tracks?.some((track) => unsupported(track.instrumentPreset)) &&
    !pattern?.notes?.some((note) => unsupported(note.instrumentPresetOverride))
  ) {
    return config;
  }
  return {
    ...config,
    sourceKind: 'material',
    renderMode: 'flowing',
    anchorGridStep: null,
    synthPattern: null,
    synthPatch: null,
    formantWindowPlan: null,
  };
}
