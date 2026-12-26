/* TS-MOD-44: World v1 notes and favourites round-trip.
     1. export      builds `version: 1` world snapshots and human-readable world summaries
     2. matching    identifies worlds by explicit id or by `(gridTuning, baseFreq, quantize*)` tolerance
     3. notes       stable note key derivation, JSON parse/stringify round-trip, immutable read/write/delete
     4. favourites  JSON parse/stringify round-trip, deduplicated prepend (capped at 24), removal by `exportedAt`

   Persistence keys (unchanged):
     - `xensonar.worldNotes.v1`
     - `xensonar.worldFavorites.v1`

   Production source: `rae`, `aae`, `JF`, `M6`, `w6`, `oae`, `iae`, `R6`, `sae`, `lae`, `ZF`, `yae`, `Sae`, `g4`, `vae`, `Aae`
     (`src/runtime/instrument/06_rooms_and_lifecycle.js`).
   Zone: COLD (UI preset shelf & localStorage persistence; no DOM, no audio nodes). */

export const WORLD_EXPORT_VERSION = 1 as const;
export const WORLD_NOTES_STORAGE_KEY = 'xensonar.worldNotes.v1' as const;
export const WORLD_FAVORITES_STORAGE_KEY = 'xensonar.worldFavorites.v1' as const;
export const MAX_WORLD_FAVORITES = 24;

export interface WorldProfileSnapshot {
  intensity?: string;
  [key: string]: unknown;
}

export interface WorldIdentity {
  id?: string | null;
  label?: string | null;
  baseFreq: number;
  gridTuning: string;
  quantizeOn?: boolean;
  quantizeBpm?: number;
  quantizeSubdivision?: string;
}

export interface WorldDescriptor extends WorldIdentity {
  id: string;
  label: string;
  description: string;
  quantizeOn: boolean;
  quantizeBpm: number;
  quantizeSubdivision: string;
  tags: readonly string[];
  profile: WorldProfileSnapshot;
  mood?: unknown;
}

export interface WorldExportV1 {
  version: typeof WORLD_EXPORT_VERSION;
  id: string;
  label: string;
  description: string;
  baseFreq: number;
  gridTuning: string;
  quantizeOn: boolean;
  quantizeBpm: number;
  quantizeSubdivision: string;
  tags: string[];
  profile: WorldProfileSnapshot;
  mood: unknown;
  exportedAt: string;
}

export type WorldNotesMap = Record<string, string>;

/** Formats the one-line summary shown in World shelf cards. */
export function formatWorldSummary(world: {
  baseFreq: number;
  gridTuning?: string;
  quantizeOn?: boolean;
  quantizeSubdivision?: string;
  profile?: WorldProfileSnapshot;
}): string {
  const parts: string[] = [];
  if (Number.isFinite(world.baseFreq)) parts.push(`${world.baseFreq.toFixed(2)} Hz`);
  if (world.gridTuning) parts.push(world.gridTuning.toUpperCase());
  parts.push(world.quantizeOn ? `1/${world.quantizeSubdivision} groove` : 'Free time');
  if (world.profile?.intensity) parts.push(`Intensity: ${world.profile.intensity}`);
  return parts.join(' \u00B7 ');
}

/** Builds a `version: 1` exportable World snapshot with shallow-copied `tags` and `profile`. */
export function buildWorldExportV1(world: WorldDescriptor, exportedAt?: string): WorldExportV1 {
  return {
    version: WORLD_EXPORT_VERSION,
    id: world.id,
    label: world.label,
    description: world.description,
    baseFreq: world.baseFreq,
    gridTuning: world.gridTuning,
    quantizeOn: world.quantizeOn,
    quantizeBpm: world.quantizeBpm,
    quantizeSubdivision: world.quantizeSubdivision,
    tags: [...world.tags],
    profile: { ...world.profile },
    mood: world.mood ?? undefined,
    exportedAt: exportedAt ?? new Date().toISOString(),
  };
}

/**
 * Matches two World descriptors. When both carry non-empty IDs, matches strictly by `id`;
 * otherwise compares tuning, base frequency (`<= 0.01 Hz`), quantize state, subdivision, and BPM (`<= 0.5`).
 */
export function worldsMatch(a: WorldIdentity, b: WorldIdentity): boolean {
  if (a.id != null && a.id !== '' && b.id != null && b.id !== '') {
    return a.id === b.id;
  }
  return !(
    a.gridTuning !== b.gridTuning ||
    Math.abs(a.baseFreq - b.baseFreq) > 0.01 ||
    a.quantizeOn !== b.quantizeOn ||
    a.quantizeSubdivision !== b.quantizeSubdivision ||
    Math.abs((a.quantizeBpm ?? 0) - (b.quantizeBpm ?? 0)) > 0.5
  );
}

/* ============================================================================
 * Notes (xensonar.worldNotes.v1)
 * ========================================================================== */

/** Derives the canonical note map key (`id:*` > `label:*` > `grid:<tuning>:<baseFreq>`). */
export function getWorldNoteKey(world: Pick<WorldIdentity, 'id' | 'label' | 'gridTuning' | 'baseFreq'>): string {
  if (world.id) return `id:${world.id}`;
  if (world.label) return `label:${world.label}`;
  return `grid:${world.gridTuning}:${world.baseFreq.toFixed(4)}`;
}

/** Parses stored JSON for `xensonar.worldNotes.v1`, recovering safely to `{}` on invalid input. */
export function parseWorldNotesJson(raw: string | null | undefined): WorldNotesMap {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as WorldNotesMap;
  } catch {
    return {};
  }
}

/** Serializes a World notes map to JSON, falling back to `"{}"` on serialization failure. */
export function stringifyWorldNotes(notes: WorldNotesMap): string {
  try {
    return JSON.stringify(notes);
  } catch {
    return '{}';
  }
}

/** Reads the note text stored for `world` from `notes`, or `""` when absent. */
export function readWorldNoteFromMap(
  notes: WorldNotesMap,
  world: Pick<WorldIdentity, 'id' | 'label' | 'gridTuning' | 'baseFreq'> | null | undefined,
): string {
  if (!world) return '';
  return notes[getWorldNoteKey(world)] ?? '';
}

/**
 * Returns an updated notes map for `world`: whitespace-only notes remove the key;
 * non-empty notes preserve the user's exact text under `getWorldNoteKey(world)`.
 */
export function updateWorldNoteInMap(
  notes: WorldNotesMap,
  world: Pick<WorldIdentity, 'id' | 'label' | 'gridTuning' | 'baseFreq'> | null | undefined,
  text: string,
): WorldNotesMap {
  if (!world) return notes;
  const key = getWorldNoteKey(world);
  if (!text.trim()) {
    const next: WorldNotesMap = { ...notes };
    delete next[key];
    return next;
  }
  return { ...notes, [key]: text };
}

/* ============================================================================
 * Favourites (xensonar.worldFavorites.v1)
 * ========================================================================== */

/** Parses stored JSON for `xensonar.worldFavorites.v1`, recovering safely to `[]` on invalid input. */
export function parseWorldFavoritesJson(raw: string | null | undefined): WorldExportV1[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WorldExportV1[]) : [];
  } catch {
    return [];
  }
}

/** Serializes a World favourites list to JSON, falling back to `"[]"` on serialization failure. */
export function stringifyWorldFavorites(favorites: readonly WorldExportV1[]): string {
  try {
    return JSON.stringify(favorites);
  } catch {
    return '[]';
  }
}

/** Checks whether `world` already matches an entry in `favorites` via `worldsMatch`. */
export function isWorldFavorited(favorites: readonly WorldExportV1[], world: WorldIdentity): boolean {
  return favorites.some((entry) => worldsMatch(entry, world));
}

/**
 * Prepends a `version: 1` export of `world` to `favorites` unless an equivalent entry already exists
 * (matching non-empty `id`, or matching tuning, quantize state/subdivision, and `< 1e-4` freq/bpm diff),
 * capping the list at `MAX_WORLD_FAVORITES` (24).
 */
export function addWorldFavorite(
  favorites: readonly WorldExportV1[],
  world: WorldDescriptor,
  exportedAt?: string,
): WorldExportV1[] {
  const entry = buildWorldExportV1(world, exportedAt);
  const exists = favorites.some((existing) =>
    existing.id && entry.id && existing.id === entry.id
      ? true
      : existing.gridTuning === entry.gridTuning &&
        Math.abs(existing.baseFreq - entry.baseFreq) < 1e-4 &&
        existing.quantizeOn === entry.quantizeOn &&
        existing.quantizeSubdivision === entry.quantizeSubdivision &&
        Math.abs(existing.quantizeBpm - entry.quantizeBpm) < 1e-4,
  );
  if (exists) return favorites as WorldExportV1[];
  return [entry, ...favorites].slice(0, MAX_WORLD_FAVORITES);
}

/** Removes the favourite matching `target.exportedAt` (returns the input list unchanged if `exportedAt` is missing). */
export function removeWorldFavorite(
  favorites: readonly WorldExportV1[],
  target: Pick<Partial<WorldExportV1>, 'exportedAt'>,
): WorldExportV1[] {
  if (!target.exportedAt) return favorites as WorldExportV1[];
  return favorites.filter((entry) => entry.exportedAt !== target.exportedAt);
}
