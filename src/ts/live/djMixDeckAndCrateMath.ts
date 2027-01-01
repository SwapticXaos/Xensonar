/* Pure deck ordering, library deduplication, bus metric resolution, bus assignment,
 * auto-fade specification, and crate filtering for the Live Room DJ Mix Stage
 * (src/ui/07b_dj_mix_stage_deck_and_api.js).
 * Zero DOM, zero WebAudio, zero Canvas2D, zero `any`. */

import type { DeckBus } from './djStage';
import type { DeskFadeUnit } from './djMixStageMath';

export interface NamedIdRecord {
  readonly id: string;
  readonly name?: string;
}

export interface AutoFadeSpec {
  ms: number;
  beats: number | null;
  label: string;
  tip: string;
}

function positiveFinite(value: number | null | undefined): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function orderActiveDeckIds(
  primaryId: string | null | undefined,
  layerIds: readonly string[],
  chronoIds: readonly string[],
  maxVoices: number
): string[] {
  const limit = Math.max(0, Math.floor(maxVoices));
  if (limit === 0) return [];
  const rawSet = new Set<string>();
  if (primaryId) rawSet.add(primaryId);
  for (const id of layerIds) {
    if (id) rawSet.add(id);
  }
  const rawActive = Array.from(rawSet).slice(0, limit);
  const rawLookup = new Set(rawActive);
  const chronoLookup = new Set(chronoIds);
  const ordered: string[] = [];
  for (const id of chronoIds) {
    if (rawLookup.has(id) && !ordered.includes(id)) ordered.push(id);
  }
  for (const id of rawActive) {
    if (!chronoLookup.has(id) && !ordered.includes(id)) ordered.push(id);
  }
  return ordered.slice(0, limit);
}

export function mergeUniqueLibraryEntries<
  A extends { readonly id?: string | null },
  B extends { readonly id?: string | null } = A,
  C extends { readonly id?: string | null } = A
>(
  libEntries: readonly A[],
  adapterEntries: readonly B[],
  rackItems: readonly C[]
): { map: Map<string, A | B | C>; all: (A | B | C)[] } {
  const map = new Map<string, A | B | C>();
  for (const e of libEntries) {
    if (e?.id) map.set(e.id, e);
  }
  for (const e of adapterEntries) {
    if (e?.id && !map.has(e.id)) map.set(e.id, e);
  }
  for (const r of rackItems) {
    if (r?.id && !map.has(r.id)) map.set(r.id, r);
  }
  return { map, all: Array.from(map.values()) };
}

export function resolveRflRawMetric(
  selectedId: string | null | undefined,
  rowBars: number | null | undefined,
  rowTimedBars: number | null | undefined,
  rowGuideSegments: number | null | undefined,
  rowBeatsPerBar: number | null | undefined,
  adapterTimedBars: number | null | undefined,
  liveEditBars: number | null | undefined,
  liveRflEntryId: string | null | undefined,
  liveRflRawBars: number | null | undefined
): { rawBars: number; segmentsPerBar: number } {
  const rBars = positiveFinite(rowBars) ?? positiveFinite(rowTimedBars);
  const liveRaw = !selectedId || liveRflEntryId === selectedId ? positiveFinite(liveRflRawBars) : null;
  const rawBars = liveRaw ?? liveEditBars ?? rBars ?? positiveFinite(adapterTimedBars) ?? 1;
  const segmentsPerBar = rowGuideSegments && rowGuideSegments > 1 ? rowGuideSegments : rowBeatsPerBar || 4;
  return { rawBars, segmentsPerBar };
}

export function resolveBassRawMetric(
  clipBars: number | null | undefined,
  clipTimedBars: number | null | undefined,
  clipSegmentCount: number | null | undefined,
  clipStepsPerBar: number | null | undefined,
  adapterTimedBars: number | null | undefined
): { rawBars: number; segmentsPerBar: number } {
  const rawBars = positiveFinite(clipBars) ?? positiveFinite(clipTimedBars) ?? positiveFinite(adapterTimedBars) ?? 1;
  const segmentsPerBar =
    clipSegmentCount && clipSegmentCount > 1
      ? clipSegmentCount
      : clipStepsPerBar
        ? Math.max(1, Math.round(clipStepsPerBar / 4))
        : 4;
  return { rawBars, segmentsPerBar };
}

export function resolveDrumRawMetric(
  liveGridBars: number | null | undefined,
  liveGridSegmentCount: number | null | undefined,
  exportedBars: number | null | undefined,
  exportedSegmentCount: number | null | undefined,
  fallbackTimedBars: number | null | undefined,
  hasLiveGrid: boolean
): { rawBars: number; segmentsPerBar: number; hasLiveBarEdit: boolean } {
  const rawBars =
    positiveFinite(liveGridBars) ?? positiveFinite(exportedBars) ?? positiveFinite(fallbackTimedBars) ?? 1;
  const segmentsPerBar =
    liveGridSegmentCount && liveGridSegmentCount > 1
      ? liveGridSegmentCount
      : exportedSegmentCount && exportedSegmentCount > 1
        ? exportedSegmentCount
        : 4;
  return { rawBars, segmentsPerBar, hasLiveBarEdit: hasLiveGrid };
}

export function resolveDeckLabel<R extends NamedIdRecord>(
  id: string,
  adapterEntries: readonly NamedIdRecord[],
  rackItems: readonly R[],
  libEntryName?: string | null,
  formatRackName?: (item: R) => string
): string {
  const fromAdapter = adapterEntries.find((r) => r.id === id);
  if (fromAdapter?.name) return fromAdapter.name;
  const fromRack = rackItems.find((r) => r.id === id);
  if (fromRack) return formatRackName ? formatRackName(fromRack) : fromRack.name || id;
  return libEntryName ?? id;
}

export function findRackSlotNumber(id: string, rackItems: readonly { readonly id: string }[]): number | null {
  const idx = rackItems.findIndex((r) => r.id === id);
  return idx >= 0 ? idx + 1 : null;
}

export function swapDeckBusesAB(
  currentBuses: Readonly<Record<string, DeckBus>>,
  deckIds: readonly string[]
): Record<string, DeckBus> {
  const next: Record<string, DeckBus> = { ...currentBuses };
  for (const id of deckIds) {
    if (next[id] === 'A') next[id] = 'B';
    else if (next[id] === 'B') next[id] = 'A';
  }
  return next;
}

export function autoAssignDeckBusesAB(
  currentBuses: Readonly<Record<string, DeckBus>>,
  deckIds: readonly string[]
): Record<string, DeckBus> {
  const next: Record<string, DeckBus> = { ...currentBuses };
  deckIds.forEach((id, idx) => {
    next[id] = idx % 2 === 0 ? 'A' : 'B';
  });
  return next;
}

export function buildVisibleEqKeys<B extends string = string>(
  visibleDecks: readonly string[],
  visibleBuses: readonly B[],
  keyFor: (kind: 'material' | B, id: string | null) => string
): string[] {
  return [...visibleDecks.map((id) => keyFor('material', id)), ...visibleBuses.map((kind) => keyFor(kind, null))];
}

export function computeAutoFadeSpec(
  fadeUnit: DeskFadeUnit | string,
  targetBus: string,
  idx: number,
  cycleA: number,
  cycleB: number,
  segmentsA: number | null | undefined,
  segmentsB: number | null | undefined,
  bpm: number,
  barsToMs: (bars: number, bpm: number) => number,
  formatBarText: (bars: number, segmentsPerBar: number) => string
): AutoFadeSpec {
  const safeIdx = Math.max(0, Math.min(2, Math.floor(idx)));
  if (fadeUnit === 'sec') {
    const secs = [2, 4, 8][safeIdx];
    return { ms: secs * 1000, beats: null, label: `${secs}s`, tip: `${secs} seconds` };
  }
  if (fadeUnit === 'cycle') {
    const mults = [0.5, 1, 2];
    const tags = ['½×', '1×', '2×'];
    const base = targetBus === 'A' ? cycleA : cycleB;
    const span = base * mults[safeIdx];
    const segs = (targetBus === 'A' ? segmentsA : segmentsB) || 4;
    return {
      ms: barsToMs(span, bpm),
      beats: span * 4,
      label: tags[safeIdx],
      tip: `${tags[safeIdx]} cycle (${formatBarText(span, segs)})`
    };
  }
  const bars = [2, 4, 8][safeIdx];
  return { ms: barsToMs(bars, bpm), beats: bars * 4, label: `${bars}B`, tip: `${bars} room bars` };
}

export function filterCrateItems<T extends { readonly id: string; readonly name: string }>(
  items: readonly T[],
  query: string
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter((r) => r.name.toLowerCase().includes(q) || r.id.toLowerCase().includes(q));
}

export function resolveSelectedBusTitle(
  kind: string,
  bassClipName: string | null | undefined,
  exportedDrumName: string | null | undefined,
  rootFollowName: string | null | undefined,
  adapterName: string | null | undefined,
  rackName: string | null | undefined,
  fallbackTitle: string | null | undefined
): string {
  if (kind === 'bass' && bassClipName) return bassClipName;
  if (kind === 'drum' && exportedDrumName) return exportedDrumName;
  if (kind === 'rootFollow' && rootFollowName) return rootFollowName;
  return adapterName ?? rackName ?? fallbackTitle ?? 'Channel';
}
