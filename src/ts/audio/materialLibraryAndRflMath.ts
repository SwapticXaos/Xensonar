/**
 * Material Library, Loop-Trim & Root-Follow-Loop (RFL) Bank Math
 *
 * Pure, zero-DOM, zero-WebAudio logic extracted from:
 *   - src/audio/01b_material_library_and_rfl_bank.js
 *       (fractional audio material bar spans, hot-catalog culling & blob-URL retention,
 *        durable commit verification, import batch reconciliation, metadata patch validation,
 *        reorder timestamp assignment, direct loop-upload metadata, and RFL bank reducers)
 *   - src/audio/01a_drum_eq_and_beat_library.js
 *       (loop natural region & whole-bar trim math, material loop selection reconciliation,
 *        and bounded LRU AudioBuffer cache budget eviction)
 *
 * Compiled into the unified `__XenCore` bundle as `__XenTs_materialLibraryAndRflMath`.
 */

import type {
  RootFollowBankState,
  RootFollowEntryConfig,
} from '../runtime/rflBankAndMaterialSelection';
import {
  DEFAULT_RFL_ENTRY_CONFIG,
  areRootFollowEntryConfigsEqual,
  clampLoopUploadMultiplier,
  normalizeRootFollowEntryConfig,
  stripAudioFileExtensionForTitle,
} from '../runtime/rflBankAndMaterialSelection';

/* ============================================================================
 * 1. Fractional Audio Material Bar Span Math (FMB01 / LONG-BARS-01 / FMB05)
 * ========================================================================== */

/** Single global ceiling for bar counts across drum patterns, melodic loops, and loop metadata. */
export const MAX_PATTERN_BARS = 64;

/** Smallest supported fractional audio material bar span (1/64 bar). */
export const MIN_AUDIO_MATERIAL_BARS = 1 / 64;

export type AudioMaterialBarsParseResult =
  | { ok: true; bars: number }
  | { ok: false; reason: string };

/** Clamps a numeric audio material bar span into `[1/64, max]` (non-finite / <= 0 -> 1). */
export function clampAudioMaterialBars(value: unknown, max: number = MAX_PATTERN_BARS): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(MIN_AUDIO_MATERIAL_BARS, n)) : 1;
}

/** Parses `"3/4"` or a decimal string into a validated fractional bar span. */
export function parseAudioMaterialBars(
  value: unknown,
  max: number = MAX_PATTERN_BARS
): AudioMaterialBarsParseResult {
  const source = String(value ?? '').trim();
  const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(source);
  const raw = fraction
    ? Number(fraction[1]) / Number(fraction[2])
    : source !== ''
      ? Number(source)
      : NaN;
  if (
    !Number.isFinite(raw) ||
    raw <= 0 ||
    raw < MIN_AUDIO_MATERIAL_BARS ||
    raw > max ||
    (fraction !== null && (!Number(fraction[2]) || Number(fraction[2]) > 64))
  ) {
    return { ok: false, reason: 'Enter a positive bar span between 1/64 and ' + max };
  }
  return { ok: true, bars: raw };
}

/** Inverse fractional bar stepper (`1/64 .. 1/2 .. 1 .. max`). */
export function stepAudioMaterialBars(
  value: unknown,
  direction: number,
  max: number = MAX_PATTERN_BARS
): number {
  const n = clampAudioMaterialBars(value, max);
  if (direction > 0) {
    if (n >= 1) return Math.min(max, Math.floor(n + 1e-10) + 1);
    const d = Math.max(2, Math.min(64, Math.round(1 / n)));
    return d <= 2 ? 1 : 1 / (d - 1);
  }
  if (direction < 0) {
    if (n > 1) return Math.max(1, Math.ceil(n - 1e-10) - 1);
    if (n === 1) return 0.5;
    const d = Math.max(2, Math.min(64, Math.round(1 / n)));
    return 1 / Math.min(64, d + 1);
  }
  return n;
}

/** Formats a bar span as integer, reduced fraction (`1/4`, `3/8`), or compact decimal. */
export function formatAudioMaterialBars(raw: unknown): string {
  const n = clampAudioMaterialBars(raw);
  if (Number.isInteger(n)) return String(n);
  for (let denom = 2; denom <= 64; denom += 1) {
    const numer = Math.round(n * denom);
    if (numer > 0 && Math.abs(n - numer / denom) < 1e-11) {
      let a = numer;
      let b = denom;
      while (b) {
        const r = a % b;
        a = b;
        b = r;
      }
      return `${numer / a}/${denom / a}`;
    }
  }
  return String(Number(n.toPrecision(12)));
}

/* ============================================================================
 * 2. Hot Catalog Culling, Durable Verification & Batch Reconciliation
 * ========================================================================== */

export const HOT_MATERIAL_CATALOG_LIMIT = 48;

export interface MaterialCatalogEntryLike {
  id: string;
  createdAt: number;
  sessionTake?: boolean;
  blobUrl?: string | null;
}

/**
 * Sorts material entries newest-first and retains the hot window (`limit`) plus
 * session takes, active RFL bank members, and archive-pinned entries.
 */
export function pruneHotMaterialCatalog<T extends MaterialCatalogEntryLike>(
  entries: readonly T[],
  referencedIds: ReadonlySet<string>,
  pinnedIds: ReadonlySet<string>,
  limit: number = HOT_MATERIAL_CATALOG_LIMIT
): T[] {
  const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt);
  return sorted.filter(
    (entry, index) =>
      Boolean(entry.sessionTake) ||
      index < limit ||
      referencedIds.has(entry.id) ||
      pinnedIds.has(entry.id)
  );
}

/** Computes all stale `blobUrl`s from `previous` and `incoming` that are not retained in `kept`. */
export function collectRevocableMaterialBlobUrls(
  kept: readonly { blobUrl?: string | null }[],
  previous: readonly { blobUrl?: string | null }[],
  incoming: readonly { blobUrl?: string | null }[]
): string[] {
  const keptUrls = new Set<string>();
  for (const row of kept) {
    if (row.blobUrl) keptUrls.add(row.blobUrl);
  }
  const revocable: string[] = [];
  for (const row of previous) {
    if (row.blobUrl && !keptUrls.has(row.blobUrl)) revocable.push(row.blobUrl);
  }
  for (const row of incoming) {
    if (row.blobUrl && !keptUrls.has(row.blobUrl)) revocable.push(row.blobUrl);
  }
  return revocable;
}

export interface DurableMaterialCommitEntryLike {
  workspaceOrigin?: string;
  renderMode?: string;
  audioPaintImportDetailJson?: unknown;
  rawAudioUnavailable?: boolean;
  blob?: { size: number } | null;
}

/**
 * Verifies post-commit IDB readback invariants for durable Material publication.
 * Returns `null` on success or the exact diagnostic error message on violation.
 */
export function verifyDurableMaterialCommit(
  entry: DurableMaterialCommitEntryLike,
  stored: DurableMaterialCommitEntryLike | null | undefined
): string | null {
  if (!stored?.blob || stored.blob.size <= 44) {
    return 'Exported audio snapshot was not retained.';
  }
  const carrierShapeRequired =
    entry.workspaceOrigin === 'spectralforge-carrier-integral' ||
    entry.renderMode === 'carrier-integral-melodic-pink-export';
  if (
    carrierShapeRequired &&
    (!entry.audioPaintImportDetailJson || typeof entry.audioPaintImportDetailJson !== 'string')
  ) {
    return 'Carrier shape metadata missing from outgoing Material; no Pink handoff.';
  }
  if (
    typeof entry.audioPaintImportDetailJson === 'string' &&
    entry.audioPaintImportDetailJson.length > 0 &&
    (typeof stored.audioPaintImportDetailJson !== 'string' ||
      stored.audioPaintImportDetailJson !== entry.audioPaintImportDetailJson)
  ) {
    return 'Carrier shape metadata did not survive the durable Material commit unchanged; no Pink handoff.';
  }
  if (entry.rawAudioUnavailable === true && stored.rawAudioUnavailable !== true) {
    return 'Raw Audio availability metadata lost on durable Material commit.';
  }
  return null;
}

export interface MaterialImportBatchPlan<T extends { id: string }> {
  mode?: string;
  deletions?: readonly string[];
  upserts?: readonly T[];
}

export interface MaterialImportBatchResult<T extends { id: string }> {
  deleteIds: string[];
  upserts: T[];
  removedIds: string[];
  published: T[];
}

/** Plans an atomic material import batch (deduplicated last-write-wins upserts + published list). */
export function planMaterialImportBatch<T extends { id: string }>(
  plan: MaterialImportBatchPlan<T>,
  previous: readonly T[]
): MaterialImportBatchResult<T> {
  const deleteIdSet = new Set<string>(plan.deletions ?? []);
  const lastById = new Map<string, T>();
  for (const entry of plan.upserts ?? []) {
    lastById.set(entry.id, entry);
  }
  const upserts = [...lastById.values()].reverse();
  const isReplace = plan.mode === 'replace';
  const removedIds = isReplace ? previous.map((entry) => entry.id) : [...deleteIdSet];
  const changed = new Set<string>([...deleteIdSet, ...upserts.map((entry) => entry.id)]);
  const published = isReplace
    ? upserts
    : [...upserts, ...previous.filter((row) => !changed.has(row.id))];
  return {
    deleteIds: [...deleteIdSet],
    upserts,
    removedIds,
    published,
  };
}

export interface MaterialMetadataPatchTarget {
  name: string;
  role: string;
  rootFollowPreferred?: boolean;
  rootHz?: number | null;
}

export interface MaterialMetadataPatchInput {
  name?: unknown;
  role?: string;
  rootFollowPreferred?: boolean;
  rootHz?: number | null;
}

export interface ResolvedMaterialMetadataPatch {
  name: string;
  role: string;
  rootFollowPreferred: boolean | undefined;
  rootHz: number | null | undefined;
}

/**
 * Validates and resolves an incremental metadata patch for a saved Material entry.
 * Throws if `name` is explicitly provided but blank or exceeds 100 characters.
 */
export function resolveMaterialMetadataPatch(
  old: MaterialMetadataPatchTarget,
  patch: MaterialMetadataPatchInput
): ResolvedMaterialMetadataPatch {
  const wantsName = Object.prototype.hasOwnProperty.call(patch, 'name');
  const proposed = wantsName ? String(patch.name ?? '').trim() : old.name;
  if (wantsName && (!proposed || proposed.length > 100)) {
    throw new Error('Material name must contain 1–100 characters.');
  }
  const rootHz =
    patch.rootHz === null
      ? null
      : typeof patch.rootHz === 'number' && Number.isFinite(patch.rootHz)
        ? patch.rootHz
        : old.rootHz;
  return {
    name: proposed,
    role: patch.role ?? old.role,
    rootFollowPreferred: patch.rootFollowPreferred ?? old.rootFollowPreferred,
    rootHz,
  };
}

/** Checks whether normalized updated metadata actually differs from `old`. */
export function hasMaterialMetadataChanged(
  old: MaterialMetadataPatchTarget,
  updated: MaterialMetadataPatchTarget
): boolean {
  return (
    updated.name !== old.name ||
    updated.role !== old.role ||
    updated.rootFollowPreferred !== old.rootFollowPreferred ||
    updated.rootHz !== old.rootHz
  );
}

export interface MaterialReorderPlan<T extends { id: string; createdAt: number }> {
  uniqueIds: string[];
  reordered: T[];
  fallbackEntry: T | null;
  missingFirstId: boolean;
}

/**
 * Computes timestamp-reassigned entries that persist an explicit display order
 * (highest `createdAt` assigned to first ID in `orderedIds`).
 */
export function planMaterialReorderTimestamps<T extends { id: string; createdAt: number }>(
  orderedIds: readonly string[],
  catalog: readonly T[]
): MaterialReorderPlan<T> {
  const uniqueIds = orderedIds.filter((id, index, list) => Boolean(id) && list.indexOf(id) === index);
  const matched: T[] = [];
  for (const id of uniqueIds) {
    const found = catalog.find((item) => item.id === id);
    if (found) matched.push(found);
  }
  if (matched.length !== uniqueIds.length || matched.length < 2) {
    const fallbackEntry = matched[0] ?? null;
    return {
      uniqueIds,
      reordered: [],
      fallbackEntry,
      missingFirstId: !fallbackEntry && Boolean(uniqueIds[0]),
    };
  }
  const descendingTimestamps = matched.map((item) => item.createdAt).sort((a, b) => b - a);
  const reordered = matched.map((item, index) => ({
    ...item,
    createdAt: descendingTimestamps[index] ?? item.createdAt,
  }));
  return {
    uniqueIds,
    reordered,
    fallbackEntry: null,
    missingFirstId: false,
  };
}

/** Builds pure MaterialRender metadata for a direct Material Track or Root Follow loop upload. */
export function buildDirectLoopUploadMeta(args: {
  fileName: string;
  bars: unknown;
  durationSec: number;
  target: 'material' | 'root-follow';
  rootHz?: number | null;
}) {
  const bars = clampAudioMaterialBars(args.bars, MAX_PATTERN_BARS);
  const durationSec = Math.max(0.05, Number.isFinite(args.durationSec) ? args.durationSec : 0.05);
  const isRootFollow = args.target === 'root-follow';
  const name = stripAudioFileExtensionForTitle(args.fileName);
  return {
    name,
    role: 'loop' as const,
    bpm: 108,
    bars,
    guideSegments: clampLoopUploadMultiplier(bars),
    guideMarkers: [0.25, 0.5, 0.75],
    loopStartSec: 0,
    loopEndSec: durationSec,
    rootHz: Number.isFinite(args.rootHz ?? NaN) ? (args.rootHz ?? null) : null,
    sourceVersion: 'xensonar-direct-loop-upload-v1',
    renderMode: isRootFollow ? 'direct-root-follow-loop-upload' : 'direct-material-loop-upload',
    durationSec,
    intendedLoopDurationSec: durationSec,
    workspaceOrigin: 'haupttraum-direct-upload',
    routeSummary: isRootFollow
      ? 'Direct loop upload from Root Follow Manager: the audio file remains loop material and is placed in the live-controllable Root Follow bank.'
      : 'Direct loop upload from Material Track Manager: the audio file is saved as a stable Material Track loop without a SpectralForge detour.',
    stabilizeBy:
      'Bars were set manually during upload; Xensonar interprets the audio duration against this bar count.',
    rootFollowPreferred: isRootFollow,
  };
}

/* ============================================================================
 * 3. Loop-Trim, Selection Reconciliation & Bounded AudioBuffer LRU Cache
 * ========================================================================== */

export interface MaterialNaturalRegion {
  start: number;
  end: number;
}

export interface MaterialBarTrimSpec {
  bars: number;
  front: number;
  back: number;
}

export interface MaterialTrimEntryLike {
  bars?: number;
  loopStartSec?: number | null;
  loopEndSec?: number | null;
}

/**
 * Computes a material take's clamped natural loop region (`[start, end]` within `[0, duration]`).
 * Matches the clamping invariant of `zfe` so a running phase player preserves its exact playback rate.
 */
export function computeMaterialNaturalRegion(
  entry: { loopStartSec?: number | null; loopEndSec?: number | null } | null | undefined,
  durationSec: number
): MaterialNaturalRegion {
  const dur = Math.max(0.01, Number.isFinite(durationSec) ? durationSec : 0.01);
  const start = Math.max(0, Math.min(dur - 0.01, entry?.loopStartSec ?? 0));
  const end = Math.max(start + 0.01, Math.min(dur, entry?.loopEndSec ?? dur));
  return { start, end };
}

/**
 * Applies a whole-bar trim (`front`/`back` <= 0) onto a material entry without re-rendering PCM.
 * One source bar = `(natural.end - natural.start) / roundedBars`.
 */
export function applyWholeBarMaterialTrim<T extends MaterialTrimEntryLike>(
  entry: T,
  trim: MaterialBarTrimSpec,
  natural: MaterialNaturalRegion
): T {
  const bars = Math.max(1, Math.round(Number(entry.bars) || 1));
  const barSec = (natural.end - natural.start) / bars;
  return {
    ...entry,
    bars: trim.bars,
    loopStartSec: natural.start - trim.front * barSec,
    loopEndSec: natural.end + trim.back * barSec,
  };
}

export interface ReconcileMaterialSelectionInput {
  entries: readonly { id: string }[];
  currentId: string;
  currentActive: boolean;
  pendingRegisteredId?: string;
  preserveCurrentId?: boolean;
}

export interface ReconcileMaterialSelectionResult {
  patch: { materialLoopId: string; materialLoopActive: boolean } | null;
  clearPendingRegisteredId: boolean;
}

/** Reconciles the selected Material Track loop ID against the current catalog (`Kfe`). */
export function reconcileMaterialLoopSelection(
  input: ReconcileMaterialSelectionInput
): ReconcileMaterialSelectionResult {
  const { entries, currentId, currentActive, pendingRegisteredId, preserveCurrentId } = input;
  if (preserveCurrentId && !pendingRegisteredId) {
    return { patch: null, clearPendingRegisteredId: false };
  }
  if (!entries.length) {
    return currentId
      ? { patch: { materialLoopId: '', materialLoopActive: false }, clearPendingRegisteredId: true }
      : { patch: null, clearPendingRegisteredId: true };
  }
  if (currentId && entries.some((item) => item.id === currentId)) {
    return { patch: null, clearPendingRegisteredId: false };
  }
  const pendingHit = pendingRegisteredId
    ? (entries.find((item) => item.id === pendingRegisteredId)?.id ?? '')
    : '';
  return {
    patch: {
      materialLoopId: pendingHit || entries[0].id,
      materialLoopActive: currentActive || Boolean(pendingHit),
    },
    clearPendingRegisteredId: Boolean(pendingHit),
  };
}

export interface AudioBufferBudgetLike {
  length?: number;
  numberOfChannels?: number;
}

/**
 * Inserts/promotes `key` in an LRU `Map` and evicts oldest entries until both
 * `maxCount` and `maxBytes` (4 bytes per float sample per channel) are satisfied.
 */
export function enforceAudioBufferCacheBudget<T extends AudioBufferBudgetLike>(
  cache: Map<string, T> | null | undefined,
  key: string,
  buffer: T | null | undefined,
  maxCount: number = 16,
  maxBytes: number = 128 * 1024 * 1024
): T | null | undefined {
  if (!cache || !buffer) return buffer;
  cache.delete(key);
  cache.set(key, buffer);
  let bytes = 0;
  for (const b of cache.values()) {
    bytes += (b?.length ?? 0) * (b?.numberOfChannels ?? 1) * 4;
  }
  if (cache.size <= maxCount && bytes <= maxBytes) return buffer;
  for (const [oldKey, oldBuf] of cache) {
    if (oldKey === key) continue;
    if (cache.size <= maxCount && bytes <= maxBytes) break;
    cache.delete(oldKey);
    bytes -= (oldBuf?.length ?? 0) * (oldBuf?.numberOfChannels ?? 1) * 4;
  }
  return buffer;
}

/* ============================================================================
 * 4. Root-Follow-Loop (RFL) Bank Pure Reducers & Ordering Views (`cge`)
 * ========================================================================== */

function sameRflBankFields(
  prev: RootFollowBankState,
  memberIds: readonly string[],
  orderedIds: readonly string[],
  aliases: Readonly<Record<string, string>>,
  entryConfigs: Readonly<Record<string, RootFollowEntryConfig>>
): boolean {
  if (
    memberIds.length !== prev.memberIds.length ||
    !memberIds.every((id, idx) => id === prev.memberIds[idx]) ||
    orderedIds.length !== prev.orderedIds.length ||
    !orderedIds.every((id, idx) => id === prev.orderedIds[idx])
  ) {
    return false;
  }
  const aliasEntries = Object.entries(aliases);
  if (
    aliasEntries.length !== Object.keys(prev.aliases).length ||
    !aliasEntries.every(([id, label]) => prev.aliases[id] === label)
  ) {
    return false;
  }
  const configEntries = Object.entries(entryConfigs);
  if (
    configEntries.length !== Object.keys(prev.entryConfigs).length ||
    !configEntries.every(([id, cfg]) => {
      const existing = prev.entryConfigs[id];
      return existing ? areRootFollowEntryConfigsEqual(existing, cfg) : false;
    })
  ) {
    return false;
  }
  return true;
}

/**
 * Reconciles a Root Follow bank with `rootFollowPreferred` material entries.
 * Returns `bank` unchanged by reference when no membership, order, alias, or config changed.
 */
export function syncRflBankWithPreferredMaterials(
  bank: RootFollowBankState,
  materials: readonly { id: string; rootFollowPreferred?: boolean }[]
): RootFollowBankState {
  const preferredIds = materials.filter((item) => item.rootFollowPreferred).map((item) => item.id);
  const memberIds = Array.from(new Set([...bank.memberIds, ...preferredIds]));
  const keptOrdered = bank.orderedIds.filter((id) => memberIds.includes(id));
  const missingOrdered = memberIds.filter((id) => !keptOrdered.includes(id));
  const orderedIds = [...keptOrdered, ...missingOrdered];
  const aliases = Object.fromEntries(
    Object.entries(bank.aliases).filter(([id]) => memberIds.includes(id))
  );
  const entryConfigs = Object.fromEntries(
    memberIds.map((id) => [id, bank.entryConfigs[id] ?? DEFAULT_RFL_ENTRY_CONFIG])
  );
  return sameRflBankFields(bank, memberIds, orderedIds, aliases, entryConfigs)
    ? bank
    : { ...bank, memberIds, orderedIds, aliases, entryConfigs };
}

/** Applies a `rootFollowBankMembership` add/update/remove mutation immutably. */
export function applyRflBankMembershipChange(
  bank: RootFollowBankState,
  args: {
    entryId: string;
    enabled?: boolean;
    config?: Partial<RootFollowEntryConfig> | null;
  }
): RootFollowBankState {
  const { entryId } = args;
  if (!entryId) return bank;
  const enabled = args.enabled !== false;
  const configPatch = args.config ?? null;
  const isMember = bank.memberIds.includes(entryId);
  const prevConfig = bank.entryConfigs[entryId] ?? DEFAULT_RFL_ENTRY_CONFIG;
  const nextConfig = configPatch
    ? normalizeRootFollowEntryConfig({ ...prevConfig, ...configPatch })
    : prevConfig;

  const memberIds = enabled
    ? isMember
      ? bank.memberIds
      : [...bank.memberIds, entryId]
    : bank.memberIds.filter((id) => id !== entryId);
  const orderedIds = enabled
    ? isMember
      ? bank.orderedIds
      : [...bank.orderedIds.filter((id) => id !== entryId), entryId]
    : bank.orderedIds.filter((id) => id !== entryId);
  const aliases = enabled
    ? bank.aliases
    : Object.fromEntries(Object.entries(bank.aliases).filter(([id]) => id !== entryId));
  const entryConfigs = enabled
    ? { ...bank.entryConfigs, [entryId]: nextConfig }
    : Object.fromEntries(Object.entries(bank.entryConfigs).filter(([id]) => id !== entryId));

  return sameRflBankFields(bank, memberIds, orderedIds, aliases, entryConfigs)
    ? bank
    : { ...bank, memberIds, orderedIds, aliases, entryConfigs };
}

/** Formats user status copy for a Root Follow bank membership event. */
export function formatRflMembershipStatus(args: {
  enabled: boolean;
  activate?: boolean;
  sourceKind?: string | null;
}): string {
  if (!args.enabled) return 'Loop removed from Root Follow.';
  if (args.sourceKind === 'synth') return 'Synth loop prepared for Root Follow.';
  return args.activate ? 'Loop loaded as Root Follow.' : 'Loop assigned to Root Follow.';
}

/** Resolves ordered Root Follow bank entries with custom bank aliases applied. */
export function resolveOrderedRflBankEntries<T extends { id: string; name: string }>(
  bank: Pick<RootFollowBankState, 'memberIds' | 'orderedIds' | 'aliases'>,
  entryById: ReadonlyMap<string, T>
): T[] {
  if (bank.memberIds.length === 0) return [];
  const baseOrder = bank.orderedIds.length
    ? bank.orderedIds.filter((id) => bank.memberIds.includes(id))
    : bank.memberIds;
  const fullOrder = [...baseOrder, ...bank.memberIds.filter((id) => !baseOrder.includes(id))];
  const out: T[] = [];
  for (const id of fullOrder) {
    const entry = entryById.get(id);
    if (!entry) continue;
    const alias = bank.aliases[entry.id]?.trim();
    out.push(alias ? { ...entry, name: alias } : entry);
  }
  return out;
}

/** Removes an entry cleanly from all Root Follow bank collections. */
export function removeRflBankMember(
  bank: RootFollowBankState,
  entryId: string
): RootFollowBankState {
  return {
    ...bank,
    memberIds: bank.memberIds.filter((id) => id !== entryId),
    orderedIds: bank.orderedIds.filter((id) => id !== entryId),
    aliases: Object.fromEntries(Object.entries(bank.aliases).filter(([id]) => id !== entryId)),
    entryConfigs: Object.fromEntries(
      Object.entries(bank.entryConfigs).filter(([id]) => id !== entryId)
    ),
  };
}

/** Appends a member to the Root Follow bank (or moves it to end on upload). */
export function addRflBankMember(
  bank: RootFollowBankState,
  entryId: string,
  moveExistingToEnd: boolean = false
): { bank: RootFollowBankState; added: boolean } {
  const alreadyMember = bank.memberIds.includes(entryId);
  if (alreadyMember && !moveExistingToEnd) {
    return { bank, added: false };
  }
  return {
    added: !alreadyMember,
    bank: {
      ...bank,
      memberIds: alreadyMember ? bank.memberIds : [...bank.memberIds, entryId],
      orderedIds: [...bank.orderedIds.filter((id) => id !== entryId), entryId],
      entryConfigs: {
        ...bank.entryConfigs,
        [entryId]: bank.entryConfigs[entryId] ?? DEFAULT_RFL_ENTRY_CONFIG,
      },
    },
  };
}

/** Updates or clears a Root Follow bank display alias. */
export function setRflBankAlias(
  bank: RootFollowBankState,
  entryId: string,
  draftName: string,
  canonicalName: string
): { bank: RootFollowBankState; displayName: string } {
  const trimmed = draftName.trim();
  const nextAliases = { ...bank.aliases };
  if (!trimmed || trimmed === canonicalName) {
    delete nextAliases[entryId];
  } else {
    nextAliases[entryId] = trimmed;
  }
  return {
    bank: { ...bank, aliases: nextAliases },
    displayName: trimmed || canonicalName,
  };
}

/** Computes the next clamped index when browsing Root Follow entries by `direction`. */
export function computeRflBrowseIndex(
  entries: readonly { id: string }[],
  managedIndex: number,
  activeId: string,
  direction: number
): number {
  if (!entries.length) return -1;
  const base = managedIndex >= 0 ? managedIndex : Math.max(0, entries.findIndex((e) => e.id === activeId));
  return Math.max(0, Math.min(entries.length - 1, base + direction));
}

/** Filters visible drag-and-drop IDs down to unique members currently present in the RFL bank. */
export function filterValidRflDropOrder(
  visibleOrderIds: readonly string[],
  bankEntries: readonly { id: string }[],
  draggedId: string,
  targetId: string
): string[] | null {
  const validIds = new Set(bankEntries.map((item) => item.id));
  const filtered = visibleOrderIds.filter(
    (id, index, list) => Boolean(id) && list.indexOf(id) === index && validIds.has(id)
  );
  if (filtered.indexOf(targetId) < 0 || !filtered.includes(draggedId)) return null;
  return filtered;
}
