/**
 * TS-MOD-38: Melodic Pattern Variants, Workspace Archive Manifest & Bass-Clip Library Merge
 *
 * BDAR evolutionary recombination of:
 *   - Donor A (origin/reference/ts-400.2):
 *       src/features/l3lab/canonicalForge/melodicWorkspaceArchiveManifest.ts
 *       src/features/l3lab/canonicalForge/melodicWorkspaceArchiveTypes.ts
 *   - Functional carrier B (main):
 *       src/app/forge/02b_workspace_pattern_and_bass_tools.js
 *       (pattern variants/links `Wd`, `Bi`, `Di`, `dR`, `eB`, `mR`, `tB`, `nB`,
 *        `rB`, `aB`, `O7`, `KS`, `_7`, `hO`, `kM`; archive manifest `V7`, `W7`,
 *        `yt`, `Vb`, `Rk`, `$Ee`, `Xo`, `Ck`, `Bn`; browser storage package
 *        `Q7`, `U7`, `XEe`; RFL bank merge `fO`; bass-clip library `rFe`, `aFe`,
 *        `b0`, `W1`, `q1`, `gO`, `oFe`, `iFe`)
 *
 * Uses direct ES imports from `./workspacePackageCodec` via the unified __XenCore bundle.
 * Zero DOM/window mutations; compiled to `__XenTs_melodicWorkspaceArchive`.
 */

import {
  findPackageSectionPayload,
  hashStringFnv1a,
  isRecordObject,
} from './workspacePackageCodec';

export type PatternPresetId = 'patternA' | 'patternB' | 'patternC';
export type PatternLinkTarget = PatternPresetId;
export type PatternLinksForTrack = Record<PatternPresetId, PatternLinkTarget>;
export type PatternLinksMap = Record<string, PatternLinksForTrack>;

export interface MelodicNoteRecord {
  id?: string;
  trackId?: string;
  [key: string]: unknown;
}

export interface MelodicTrackRecord {
  id: string;
  enabled?: boolean;
  patternPresetId?: PatternPresetId;
  [key: string]: unknown;
}

export interface MelodicComposerLike {
  tracks: MelodicTrackRecord[];
  notes: MelodicNoteRecord[];
  selectedTrackId?: string;
  selectedNoteId?: string | null;
  activeTrackIds?: string[];
  [key: string]: unknown;
}

export type PatternVariantsForTrack = Record<PatternPresetId, MelodicNoteRecord[]>;
export type PatternVariantsMap = Record<string, PatternVariantsForTrack>;

export const MELODIC_LOOP_PROJECTS_STORAGE_KEY = 'xensonar-melodic-loop-projects-v1' as const;
export const BUILTIN_RANDOM_DEMO_PRESET_ID = 'builtin-random-demo-preset' as const;
export const BUILTIN_RANDOM_DEMO_PRESET_NAME = 'Random Demo Preset' as const;
export const PATTERN_PRESET_IDS: readonly PatternPresetId[] = ['patternA', 'patternB', 'patternC'];

/** Legacy `Wd` */
export function cloneMelodicNoteList<T extends Record<string, unknown>>(notes: readonly T[]): T[] {
  return notes.map((note) => ({ ...note }));
}

/** Legacy `Bi` */
export function clonePatternVariants(
  variants: Record<string, Partial<Record<PatternPresetId, readonly MelodicNoteRecord[]>>>
): PatternVariantsMap {
  return Object.fromEntries(
    Object.entries(variants).map(([trackId, byPreset]) => [
      trackId,
      Object.fromEntries(
        PATTERN_PRESET_IDS.map((presetId) => [presetId, cloneMelodicNoteList(byPreset[presetId] ?? [])])
      ) as PatternVariantsForTrack,
    ])
  );
}

/** Legacy `Di` */
export function clonePatternLinks(
  links: Record<string, Partial<PatternLinksForTrack>>
): PatternLinksMap {
  return Object.fromEntries(
    Object.entries(links).map(([trackId, byPreset]) => [
      trackId,
      {
        patternA: byPreset.patternA ?? 'patternA',
        patternB: byPreset.patternB ?? 'patternA',
        patternC: byPreset.patternC ?? 'patternA',
      },
    ])
  );
}

/** Legacy `dR` */
export function sortNotesByOrder<C, N>(
  composer: C,
  notes: readonly N[],
  orderKey: (composer: C, note: N) => number
): N[] {
  return [...notes].sort((a, b) => orderKey(composer, a) - orderKey(composer, b));
}

/** Legacy `eB` */
export function createIndependentPatternLinks(): PatternLinksForTrack {
  return { patternA: 'patternA', patternB: 'patternB', patternC: 'patternC' };
}

/** Legacy `mR` */
export function createLinkedToAPatternLinks(): PatternLinksForTrack {
  return { patternA: 'patternA', patternB: 'patternA', patternC: 'patternA' };
}

/** Legacy `tB` */
export function createIndependentPatternLinksMap(trackIds: readonly string[]): PatternLinksMap {
  return Object.fromEntries(trackIds.map((id) => [id, createIndependentPatternLinks()]));
}

/** Legacy `nB` */
export function createLinkedToAPatternLinksMap(trackIds: readonly string[]): PatternLinksMap {
  return Object.fromEntries(trackIds.map((id) => [id, createLinkedToAPatternLinks()]));
}

/** Legacy `rB` */
export function buildPatternVariantsFromPresetBuilder<C extends MelodicComposerLike>(
  composer: C,
  buildPresetNotes: (trackId: string, presetId: PatternPresetId, composer: C) => MelodicNoteRecord[],
  orderKey: (composer: any, note: MelodicNoteRecord) => number
): PatternVariantsMap {
  return Object.fromEntries(
    composer.tracks.map((track) => [
      track.id,
      Object.fromEntries(
        PATTERN_PRESET_IDS.map((presetId) => [
          presetId,
          sortNotesByOrder(composer, buildPresetNotes(track.id, presetId, composer), orderKey),
        ])
      ) as PatternVariantsForTrack,
    ])
  );
}

/** Legacy `aB` */
export function buildUniformPatternVariantsFromComposer<C extends MelodicComposerLike>(
  composer: C,
  orderKey: (composer: any, note: MelodicNoteRecord) => number
): PatternVariantsMap {
  return Object.fromEntries(
    composer.tracks.map((track) => {
      const sorted = sortNotesByOrder(
        composer,
        composer.notes.filter((note) => note.trackId === track.id),
        orderKey
      );
      return [
        track.id,
        {
          patternA: cloneMelodicNoteList(sorted),
          patternB: cloneMelodicNoteList(sorted),
          patternC: cloneMelodicNoteList(sorted),
        },
      ];
    })
  );
}

/** Legacy `O7` */
export function resolveEffectivePatternPresetId(
  links: PatternLinksMap,
  trackId: string,
  presetId: PatternPresetId
): PatternPresetId {
  return links[trackId]?.[presetId] ?? presetId;
}

/** Legacy `KS` */
export function resolveTrackPatternNotes(
  variants: PatternVariantsMap,
  links: PatternLinksMap,
  trackId: string,
  presetId: PatternPresetId
): MelodicNoteRecord[] {
  const effective = resolveEffectivePatternPresetId(links, trackId, presetId);
  return cloneMelodicNoteList(variants[trackId]?.[effective] ?? variants[trackId]?.[presetId] ?? []);
}

/** Legacy `_7` */
export function applyPatternVariantsToComposer<C extends MelodicComposerLike>(
  composer: C,
  variants: PatternVariantsMap,
  links: PatternLinksMap,
  cloneComposer: (c: C) => C,
  orderKey: (composer: any, note: MelodicNoteRecord) => number
): C {
  const next = cloneComposer(composer);
  const collected = next.tracks.flatMap((track) =>
    resolveTrackPatternNotes(variants, links, track.id, track.patternPresetId ?? 'patternA')
  );
  next.notes = sortNotesByOrder(next, collected, orderKey);
  next.selectedNoteId =
    next.notes.find((note) => note.trackId === next.selectedTrackId)?.id ??
    next.notes[0]?.id ??
    null;
  next.activeTrackIds = next.tracks.filter((track) => track.enabled).map((track) => track.id);
  return next;
}

/** Legacy `hO` */
export function serializeTrackNotes<C>(
  composer: C,
  notes: readonly MelodicNoteRecord[],
  orderKey: (composer: any, note: MelodicNoteRecord) => number
): string {
  return JSON.stringify(sortNotesByOrder(composer, notes, orderKey));
}

/** Legacy `kM` */
export function syncEditedPatternVariants<C extends MelodicComposerLike>(
  args: {
    previousComposer: C;
    nextComposer: C;
    variants: PatternVariantsMap;
    links: PatternLinksMap;
  },
  orderKey: (composer: any, note: MelodicNoteRecord) => number
): { variants: PatternVariantsMap; links: PatternLinksMap } {
  const { previousComposer, nextComposer, variants, links } = args;
  const nextVariants = clonePatternVariants(variants);
  const nextLinks = clonePatternLinks(links);

  nextComposer.tracks.forEach((track) => {
    const trackId = track.id;
    const presetId: PatternPresetId = track.patternPresetId ?? 'patternA';
    const prevTrackNotes = previousComposer.notes.filter((n) => n.trackId === trackId);
    const nextTrackNotes = nextComposer.notes.filter((n) => n.trackId === trackId);
    const changed =
      serializeTrackNotes(previousComposer, prevTrackNotes, orderKey) !==
      serializeTrackNotes(nextComposer, nextTrackNotes, orderKey);

    nextVariants[trackId] = nextVariants[trackId] ?? { patternA: [], patternB: [], patternC: [] };
    nextLinks[trackId] = nextLinks[trackId] ?? createLinkedToAPatternLinks();

    if (changed && presetId !== 'patternA' && nextLinks[trackId][presetId] !== presetId) {
      const patternASnapshot = cloneMelodicNoteList(nextVariants[trackId].patternA ?? []);
      (['patternB', 'patternC'] as const).forEach((slot) => {
        if (slot !== presetId && nextLinks[trackId][slot] === 'patternA') {
          nextLinks[trackId][slot] = slot;
          nextVariants[trackId][slot] = cloneMelodicNoteList(patternASnapshot);
        }
      });
      nextLinks[trackId][presetId] = presetId;
    }

    PATTERN_PRESET_IDS.forEach((slot) => {
      if ((nextLinks[trackId]?.[slot] ?? slot) === presetId) {
        nextVariants[trackId][slot] = cloneMelodicNoteList(nextTrackNotes);
      }
    });
  });

  return { variants: nextVariants, links: nextLinks };
}

/* ============================================================================
 * Workspace Archive Manifest & Section Aliases (melodicWorkspaceArchiveManifest.ts)
 * ========================================================================== */

export const MELODIC_WORKSPACE_ARCHIVE_FORMAT = 'xensonar-melodic-workspace' as const;
export const MELODIC_WORKSPACE_ARCHIVE_VERSION = 1 as const;

export const WORKSPACE_ARCHIVE_SECTION_KINDS = {
  workspace: 'melodic-workspace',
  savedProjects: 'saved-projects',
  sampleLibrary: 'sample-library',
  gridLibrary: 'grid-library',
  customRasterPresetLibrary: 'custom-raster-preset-library',
  customRasterPresets: 'custom-raster-presets',
  materialLibrary: 'material-library',
  rootFollowBank: 'root-follow-bank',
  bassClipLibrary: 'bass-clip-library',
  bassPatternLibrary: 'bass-pattern-library',
  bassPatterns: 'bass-patterns',
  drumConfigLibrary: 'drum-config-library',
  spectralForgeProjectLibrary: 'spectral-forge-project-library',
  spectralForgeCustomStampLibrary: 'spectral-forge-custom-stamp-library',
  syntheticForgeSavedWorkspaceLibrary: 'synthetic-forge-workspace-project-library',
  syntheticForgeCurrentWorkspace: 'synthetic-forge-current-workspace',
  spectralForgeSavedWorkspaceLibraryLegacy: 'spectral-forge-workspace-project-library',
  spectralForgeCurrentWorkspaceLegacy: 'spectral-forge-current-workspace',
  residentConstellationLibrary: 'resident-constellation-library',
  browserLocalStorage: 'browser-local-storage',
} as const;

export type WorkspaceArchiveSectionKind =
  (typeof WORKSPACE_ARCHIVE_SECTION_KINDS)[keyof typeof WORKSPACE_ARCHIVE_SECTION_KINDS];

export const WORKSPACE_ARCHIVE_SECTION_ALIASES = {
  gridLibrary: [
    WORKSPACE_ARCHIVE_SECTION_KINDS.gridLibrary,
    WORKSPACE_ARCHIVE_SECTION_KINDS.customRasterPresetLibrary,
    WORKSPACE_ARCHIVE_SECTION_KINDS.customRasterPresets,
  ],
  bassClipLibrary: [
    WORKSPACE_ARCHIVE_SECTION_KINDS.bassClipLibrary,
    WORKSPACE_ARCHIVE_SECTION_KINDS.bassPatternLibrary,
    WORKSPACE_ARCHIVE_SECTION_KINDS.bassPatterns,
  ],
  syntheticForgeSavedWorkspaces: [
    WORKSPACE_ARCHIVE_SECTION_KINDS.syntheticForgeSavedWorkspaceLibrary,
    WORKSPACE_ARCHIVE_SECTION_KINDS.spectralForgeSavedWorkspaceLibraryLegacy,
  ],
  syntheticForgeCurrentWorkspace: [
    WORKSPACE_ARCHIVE_SECTION_KINDS.syntheticForgeCurrentWorkspace,
    WORKSPACE_ARCHIVE_SECTION_KINDS.spectralForgeCurrentWorkspaceLegacy,
  ],
  residentConstellations: [WORKSPACE_ARCHIVE_SECTION_KINDS.residentConstellationLibrary],
} as const;

export const WORKSPACE_ARCHIVE_TOP_LEVEL_ALIASES = {
  customRasterPresetLibrary: [
    'gridLibrary',
    'customRasterPresets',
    'customRasterPresetLibrary',
    'customRasterPresetLibraryV1',
  ],
  bassClipLibrary: [
    'bassClipLibrary',
    'bassPatternLibrary',
    'bassPatterns',
    'bassPatternLibraryV1',
  ],
  residentConstellations: ['residentConstellations', 'room3ResidentConstellations'],
} as const;

const OPTIONAL_SECTION_KINDS = new Set<string>([
  WORKSPACE_ARCHIVE_SECTION_KINDS.gridLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.customRasterPresetLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.customRasterPresets,
  WORKSPACE_ARCHIVE_SECTION_KINDS.materialLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.rootFollowBank,
  WORKSPACE_ARCHIVE_SECTION_KINDS.bassClipLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.bassPatternLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.bassPatterns,
  WORKSPACE_ARCHIVE_SECTION_KINDS.drumConfigLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.spectralForgeProjectLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.spectralForgeCustomStampLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.residentConstellationLibrary,
  WORKSPACE_ARCHIVE_SECTION_KINDS.browserLocalStorage,
]);

/** Legacy `$Ee` */
export function isOptionalWorkspaceArchiveSectionKind(kind: string): boolean {
  return OPTIONAL_SECTION_KINDS.has(kind);
}

/** Legacy `Xo` */
export function findWorkspaceArchiveSectionPayload(
  pkg: unknown,
  kinds: readonly string[]
): unknown {
  for (const kind of kinds) {
    const payload = findPackageSectionPayload(pkg, kind);
    if (payload != null) return payload;
  }
  return null;
}

/** Legacy `Ck` */
export function findWorkspaceArchiveTopLevelField(
  pkg: unknown,
  keys: readonly string[]
): unknown {
  if (typeof pkg !== 'object' || pkg === null) return null;
  const record = pkg as Record<string, unknown>;
  for (const key of keys) {
    if (record[key] != null) return record[key];
  }
  return null;
}

/** Legacy `Bn` */
export function createWorkspaceArchiveSection<T>(
  kind: string,
  payload: T,
  summary?: string
): { kind: string; payload: T; summary: string | undefined } {
  return { kind, payload, summary };
}

/* ============================================================================
 * Browser LocalStorage Archive Package Codec (Q7 / U7 / XEe)
 * ========================================================================== */

export interface BrowserStorageKeySpec {
  key: string;
  label: string;
  since?: number;
}

export interface BrowserStorageEntry {
  key: string;
  value: string;
  label: string;
}

export interface BrowserStoragePackage {
  schemaVersion: 1 | 2;
  entries: BrowserStorageEntry[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Legacy `Q7` */
export function snapshotBrowserLocalStoragePackage(
  storage: StorageLike | null,
  specs: readonly BrowserStorageKeySpec[]
): BrowserStoragePackage {
  const entries: BrowserStorageEntry[] = [];
  if (!storage) return { schemaVersion: 2, entries };
  for (const spec of specs) {
    try {
      const value = storage.getItem(spec.key);
      if (value != null) entries.push({ key: spec.key, value, label: spec.label });
    } catch {}
  }
  return { schemaVersion: 2, entries };
}

/** Legacy `U7` */
export function normalizeBrowserLocalStoragePackage(
  raw: unknown,
  specs: readonly BrowserStorageKeySpec[]
): BrowserStoragePackage | null {
  if (!isRecordObject(raw)) return null;
  const schemaVersion: 1 | 2 = raw.schemaVersion === 2 ? 2 : 1;
  const entries: BrowserStorageEntry[] = Array.isArray(raw.entries)
    ? raw.entries
        .filter(isRecordObject)
        .map((item) => {
          const key = typeof item.key === 'string' ? item.key : '';
          const value = typeof item.value === 'string' ? item.value : '';
          const label = typeof item.label === 'string' ? item.label : key;
          return key && specs.some((s) => s.key === key) ? { key, value, label } : null;
        })
        .filter((item): item is BrowserStorageEntry => item !== null)
    : [];
  return { schemaVersion, entries };
}

/** Legacy `XEe` */
export function restoreBrowserLocalStoragePackage(args: {
  storage: StorageLike | null;
  specs: readonly BrowserStorageKeySpec[];
  payload: unknown;
  mode: 'merge' | 'replace' | 'differential';
}): { present: boolean; importedCount: number; skippedCount: number; replacedCount: number } {
  const normalized = normalizeBrowserLocalStoragePackage(args.payload, args.specs);
  const result = { present: !!normalized, importedCount: 0, skippedCount: 0, replacedCount: 0 };
  if (!args.storage || !normalized) return result;

  const allowedKeys = new Set(args.specs.map((s) => s.key));
  if (args.mode === 'replace') {
    for (const key of allowedKeys) {
      try {
        const since = args.specs.find((s) => s.key === key)?.since ?? 1;
        if (normalized.schemaVersion >= since) args.storage.removeItem(key);
      } catch {}
    }
  }
  for (const entry of normalized.entries) {
    if (!allowedKeys.has(entry.key)) continue;
    try {
      const existed = args.storage.getItem(entry.key) != null;
      if (args.mode === 'merge' && existed) {
        result.skippedCount += 1;
        continue;
      }
      args.storage.setItem(entry.key, entry.value);
      if (existed) result.replacedCount += 1;
      result.importedCount += 1;
    } catch {}
  }
  return result;
}

/* ============================================================================
 * Root-Follow Bank Merge (fO) & Bass-Clip Library Dedupe/Merge (b0 / W1 / q1 / iFe)
 * ========================================================================== */

export interface RootFollowBankStateLike {
  memberIds: string[];
  orderedIds: string[];
  aliases: Record<string, string>;
  entryConfigs: Record<string, unknown>;
}

/** Legacy `fO` */
export function mergeRootFollowBankImport<B extends RootFollowBankStateLike>(
  args: {
    current: unknown;
    imported: unknown;
    mode: 'merge' | 'replace' | 'differential';
  },
  normalizeBank: (raw: unknown) => B,
  normalizeEntryConfig: (cfg: unknown) => unknown
): B {
  const current = normalizeBank(args.current);
  const imported = normalizeBank(args.imported);
  if (args.mode === 'replace') return imported;

  const memberIds = [...current.memberIds];
  for (const id of imported.memberIds) {
    if (!memberIds.includes(id)) memberIds.push(id);
  }
  const orderedIds = [...current.orderedIds.filter((id) => memberIds.includes(id))];
  for (const id of imported.orderedIds) {
    if (memberIds.includes(id) && !orderedIds.includes(id)) orderedIds.push(id);
  }
  const aliases = { ...current.aliases };
  const entryConfigs = { ...current.entryConfigs };
  for (const id of imported.memberIds) {
    if ((args.mode === 'differential' || !(id in aliases)) && typeof imported.aliases[id] === 'string') {
      aliases[id] = imported.aliases[id];
    }
    if (args.mode === 'differential' || !(id in entryConfigs)) {
      entryConfigs[id] = normalizeEntryConfig(imported.entryConfigs[id]);
    }
  }
  return normalizeBank({ memberIds, orderedIds, aliases, entryConfigs });
}

export interface BassClipSegmentMarkerLike {
  step: number;
  kind: string;
  locked?: boolean;
}

export interface BassClipEventLike {
  startStep: number;
  durationSteps: number;
  ratioFromRoot: number;
  centsFromRoot?: number | null;
  octave: number;
  velocity: number;
  accent: number;
  ghost?: boolean;
  tie?: boolean;
  glide?: unknown;
  source?: unknown;
}

export interface BassClipRecordLike {
  id: string;
  name: string;
  stepCount: number;
  bars: number;
  stepsPerBar: number;
  segmentCount: number;
  segmentMarkers: BassClipSegmentMarkerLike[];
  pitchSnapMode?: string | null;
  pitchGuideKind?: string | null;
  generatorMeta: {
    kind: string;
    presetId?: string | null;
    style?: string | null;
    flavor?: string | null;
    rootBinding?: string | null;
    timingKind?: string | null;
  };
  timbre?: unknown;
  tuning?: unknown;
  events: BassClipEventLike[];
  [key: string]: unknown;
}

export interface BassClipLibraryState<T extends BassClipRecordLike = BassClipRecordLike> {
  clips: T[];
  order: string[];
}

/** Legacy `rFe` */
export function normalizeBassClipMatchName(name: string | null | undefined): string {
  return (name ?? '').trim().toLocaleLowerCase();
}

/** Legacy `aFe` */
export function createBassClipImportId(suffix: string): string {
  return `bass-clip-import-${Date.now().toString(36)}-${suffix}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Legacy `b0` */
export function normalizeBassClipLibraryState<T extends BassClipRecordLike>(
  raw: unknown,
  normalizeClip: (clip: unknown) => T
): BassClipLibraryState<T> {
  const record = isRecordObject(raw) ? raw : {};
  const clips = (Array.isArray(record.clips) ? record.clips : [])
    .filter((item) => isRecordObject(item) && typeof item.id === 'string')
    .map((item) => normalizeClip(item));
  const idSet = new Set(clips.map((c) => c.id));
  const rawOrder = Array.isArray(record.order) ? record.order : [];
  const order = [
    ...rawOrder.filter((id): id is string => typeof id === 'string' && idSet.has(id)),
    ...clips.map((c) => c.id).filter((id) => !rawOrder.includes(id)),
  ];
  return { clips, order };
}

/** Legacy `W1` */
export function computeBassClipContentHash<T extends BassClipRecordLike>(
  clip: unknown,
  normalizeClip: (raw: unknown) => T,
  cleanTimbre: (t: unknown) => unknown,
  cleanTuning: (t: unknown) => unknown
): string {
  const c = normalizeClip(clip);
  const canonical = {
    name: c.name,
    stepCount: c.stepCount,
    bars: c.bars,
    stepsPerBar: c.stepsPerBar,
    segmentCount: c.segmentCount,
    segmentMarkers: c.segmentMarkers.map(({ step, kind, locked }) => ({
      step: Number(step.toFixed(4)),
      kind,
      locked: locked === true,
    })),
    pitchSnapMode: c.pitchSnapMode ?? null,
    pitchGuideKind: c.pitchGuideKind ?? null,
    generatorMeta: c.generatorMeta,
    timbre: c.timbre ? cleanTimbre(c.timbre) : null,
    tuning: cleanTuning(c.tuning),
    events: c.events.map((ev) => ({
      startStep: Number(ev.startStep.toFixed(4)),
      durationSteps: Number(ev.durationSteps.toFixed(4)),
      ratioFromRoot: Number(ev.ratioFromRoot.toFixed(8)),
      centsFromRoot: ev.centsFromRoot == null ? null : Number(ev.centsFromRoot.toFixed(4)),
      octave: ev.octave,
      velocity: Number(ev.velocity.toFixed(4)),
      accent: Number(ev.accent.toFixed(4)),
      ghost: ev.ghost === true,
      tie: ev.tie === true,
      glide: ev.glide ?? null,
      source: ev.source ?? null,
    })),
  };
  return hashStringFnv1a(JSON.stringify(canonical));
}

/** Legacy `q1` */
export function computeBassClipMatchKey<T extends BassClipRecordLike>(
  clip: unknown,
  normalizeClip: (raw: unknown) => T,
  cleanTimbre: (t: unknown) => unknown,
  cleanTuning: (t: unknown) => unknown
): string {
  const c = normalizeClip(clip);
  const meta = c.generatorMeta;
  return [
    normalizeBassClipMatchName(c.name),
    meta.kind,
    meta.presetId ?? '',
    meta.style ?? '',
    meta.flavor ?? '',
    meta.rootBinding ?? '',
    meta.timingKind ?? '',
    String(c.bars),
    String(c.stepsPerBar),
    String(c.segmentCount),
    c.pitchSnapMode ?? '',
    c.pitchGuideKind ?? '',
    JSON.stringify(c.timbre ? cleanTimbre(c.timbre) : null),
    JSON.stringify(cleanTuning(c.tuning)),
  ].join('|');
}

/** Legacy `gO` */
export function reidBassClip<T extends BassClipRecordLike>(
  clip: T,
  id: string,
  normalizeClip: (raw: unknown) => T
): T {
  return normalizeClip({ ...clip, id });
}

/** Legacy `oFe` */
export function normalizeBassClipImportPackage<T extends BassClipRecordLike>(
  raw: unknown,
  normalizeClip: (clip: unknown) => T
): { schemaVersion: 1; clips: T[]; order: string[] } | null {
  if (!isRecordObject(raw)) return null;
  const state = normalizeBassClipLibraryState(raw, normalizeClip);
  return { schemaVersion: 1, clips: state.clips, order: state.order };
}

/** Legacy `iFe` */
export function mergeBassClipLibraryImport<T extends BassClipRecordLike>(
  args: {
    current: unknown;
    imported: unknown;
    mode: 'merge' | 'replace' | 'differential';
  },
  deps: {
    normalizeClip: (raw: unknown) => T;
    cleanTimbre: (t: unknown) => unknown;
    cleanTuning: (t: unknown) => unknown;
    makeImportId?: (suffix: string) => string;
  }
): {
  state: BassClipLibraryState<T>;
  importedCount: number;
  skippedCount: number;
  replacedCount: number;
  dedupedCount: number;
} {
  const { normalizeClip, cleanTimbre, cleanTuning } = deps;
  const makeId = deps.makeImportId ?? createBassClipImportId;
  const contentHash = (c: T) => computeBassClipContentHash(c, normalizeClip, cleanTimbre, cleanTuning);
  const matchKey = (c: T) => computeBassClipMatchKey(c, normalizeClip, cleanTimbre, cleanTuning);

  const current = normalizeBassClipLibraryState(args.current, normalizeClip);
  const imported = normalizeBassClipLibraryState(args.imported, normalizeClip);
  if (args.mode === 'replace') {
    const replaced = normalizeBassClipLibraryState(imported, normalizeClip);
    return {
      state: replaced,
      importedCount: replaced.clips.length,
      skippedCount: 0,
      replacedCount: current.clips.length ? replaced.clips.length : 0,
      dedupedCount: 0,
    };
  }

  const clips = [...current.clips];
  const order = [...current.order.filter((id) => clips.some((c) => c.id === id))];
  const byId = new Map<string, T>(clips.map((c) => [c.id, c]));
  const byHash = new Map<string, T>(clips.map((c) => [contentHash(c), c]));
  const byKey = new Map<string, T>(clips.map((c) => [matchKey(c), c]));

  let importedCount = 0;
  let skippedCount = 0;
  let replacedCount = 0;
  let dedupedCount = 0;

  for (const id of imported.order) {
    const rawClip = imported.clips.find((c) => c.id === id);
    if (!rawClip) continue;
    const clip = normalizeClip(rawClip);
    const hash = contentHash(clip);
    const existingByHash = byHash.get(hash) ?? null;
    if (existingByHash) {
      if (!order.includes(existingByHash.id)) order.push(existingByHash.id);
      skippedCount += 1;
      continue;
    }
    const key = matchKey(clip);
    const existingByKey = args.mode === 'differential' ? (byKey.get(key) ?? null) : null;
    if (existingByKey) {
      const idx = clips.findIndex((c) => c.id === existingByKey.id);
      const updated = reidBassClip(clip, existingByKey.id, normalizeClip);
      if (idx >= 0) clips[idx] = updated;
      byId.set(updated.id, updated);
      byHash.set(contentHash(updated), updated);
      byKey.set(matchKey(updated), updated);
      if (!order.includes(updated.id)) order.push(updated.id);
      replacedCount += 1;
      importedCount += 1;
      continue;
    }
    let nextId = clip.id;
    if (!nextId || byId.has(nextId)) nextId = makeId(importedCount.toString(36));
    const inserted = reidBassClip(clip, nextId, normalizeClip);
    clips.push(inserted);
    byId.set(inserted.id, inserted);
    byHash.set(contentHash(inserted), inserted);
    byKey.set(matchKey(inserted), inserted);
    order.push(inserted.id);
    importedCount += 1;
  }

  const seen = new Set<string>();
  const dedupedOrder = order.filter((id) => {
    if (!clips.some((c) => c.id === id)) return false;
    if (seen.has(id)) {
      dedupedCount += 1;
      return false;
    }
    seen.add(id);
    return true;
  });

  return {
    state: normalizeBassClipLibraryState({ clips, order: dedupedOrder }, normalizeClip),
    importedCount,
    skippedCount,
    replacedCount,
    dedupedCount,
  };
}
