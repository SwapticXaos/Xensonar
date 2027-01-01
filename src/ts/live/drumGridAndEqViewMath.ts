/**
 * Live Room — Compact Drum Grid Layout, Preview Marker, Sample Slots,
 * Legacy 3-Band EQ Acoustic View, Per-Hit Mutation & Playlist State Math.
 *
 * Strictly typed, zero-DOM, zero-WebAudio mathematical core extracted from
 * `src/rhythm/01_compact_drum_grid.js`.
 * Compiled into `js-010-main-bundle` (`__XenCore`) as `__XenTs_drumGridAndEqViewMath`.
 */

import type { DrumLaneEqConfig, DrumLaneEqV1 } from '../runtime/drumEqAndBeatLibrary';
import type { DrumSampleSlot } from './drumMachine';

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

// ---------------------------------------------------------------------------
// 1. Constants & Grid Timing / Layout Math
// ---------------------------------------------------------------------------

export const DRUM_LABEL_WIDTH_PX = 88;

export const DRUM_SAMPLE_LANES = [
  'sample1',
  'sample2',
  'sample3',
  'sample4',
  'sample5',
  'sample6'
] as const;

export const DRUM_LANE_NAMES: Readonly<Record<string, string>> = Object.freeze({
  kick: 'Kick',
  snare: 'Snare',
  hatClosed: 'Hi-hat',
  hatOpen: 'Open hat',
  clap: 'Clap',
  perc: 'Percussion',
  sample1: 'Sample A',
  sample2: 'Sample B',
  sample3: 'Sample C',
  sample4: 'Sample D',
  sample5: 'Sample E',
  sample6: 'Sample F'
});

export const DRUM_LANE_COLORS: Readonly<Record<string, string>> = Object.freeze({
  sample1: '#2dd4bf',
  sample2: '#14b8a6',
  sample3: '#0d9488',
  sample4: '#38bdf8',
  sample5: '#818cf8',
  sample6: '#a78bfa'
});

export function computeDrumGridColumnTemplate(
  bars: number,
  segmentsPerBar: number,
  normalizedMarkers: readonly number[],
  labelWidthPx = DRUM_LABEL_WIDTH_PX
): string {
  const b = Math.max(1, bars || 1);
  const seg = Math.max(1, segmentsPerBar || 16);
  const cuts = [0, ...normalizedMarkers, 1];
  const cols = Array.from(
    { length: b * seg },
    (_, i) => `${Math.max(0.00001, cuts[(i % seg) + 1] - cuts[i % seg]) * 1000}fr`
  );
  return `${labelWidthPx}px ${cols.join(' ')}`;
}

/**
 * Resolves which step sounds at normalized pattern phase `ratio` (`0..1`),
 * accounting for non-uniform shuffle segment markers. Returns `-1` for non-finite input.
 */
export function computeDrumPreviewMarkerIndex(
  ratio: number,
  bars: number,
  segmentsPerBar: number,
  normalizedMarkers: readonly number[]
): number {
  const count = Math.max(1, Math.round(bars || 1));
  const segments = Math.max(1, Math.round(segmentsPerBar || 16));
  if (!Number.isFinite(ratio)) return -1;
  const wrapped = ratio < 0 ? ((ratio % 1) + 1) % 1 : ratio % 1;
  let position = wrapped * count;
  if (Math.abs(position - Math.round(position)) < 1e-9) {
    position = Math.round(position) % count;
  }
  const bar = Math.min(count - 1, Math.floor(position));
  const local = position - bar;
  const cuts = [0, ...normalizedMarkers, 1];
  for (let step = 0; step < segments; step++) {
    if (local < cuts[step + 1] - 1e-10) return bar * segments + step;
  }
  return bar * segments + segments - 1;
}

// ---------------------------------------------------------------------------
// 2. Sample Slot Normalization & Lane Initialization
// ---------------------------------------------------------------------------

export function normalizeDrumSampleSlots(
  input: unknown,
  normalizeEq: (raw: unknown) => DrumLaneEqConfig
): Record<string, DrumSampleSlot> {
  const source =
    input && typeof input === 'object' ? (input as Record<string, Record<string, unknown>>) : {};
  const out: Record<string, DrumSampleSlot> = {};
  for (const lane of DRUM_SAMPLE_LANES) {
    const row = source[lane] && typeof source[lane] === 'object' ? source[lane] : {};
    out[lane] = {
      id: typeof row.id === 'string' ? row.id.slice(0, 160) : '',
      name: typeof row.name === 'string' ? row.name.slice(0, 140) : '',
      volume: clamp(Number.isFinite(row.volume) ? Number(row.volume) : 1, 0, 2),
      pan: clamp(Number.isFinite(row.pan) ? Number(row.pan) : 0, -1, 1),
      muted: row.muted === true,
      eq: normalizeEq(row.eq)
    };
  }
  return out;
}

export interface SampleLaneGridLike {
  stepCount: number;
  laneOrder: string[];
  laneSteps: Record<string, number[]>;
  sampleSlots?: Record<string, DrumSampleSlot>;
}

export function ensureDrumSampleLanes<G extends SampleLaneGridLike>(
  grid: G,
  normalizeEq: (raw: unknown) => DrumLaneEqConfig
): G & { sampleSlots: Record<string, DrumSampleSlot> } {
  grid.sampleSlots = normalizeDrumSampleSlots(grid.sampleSlots, normalizeEq);
  for (const lane of DRUM_SAMPLE_LANES) {
    if (!grid.laneOrder.includes(lane)) grid.laneOrder.push(lane);
    if (!grid.laneSteps[lane]) grid.laneSteps[lane] = Array<number>(grid.stepCount).fill(0);
  }
  return grid as G & { sampleSlots: Record<string, DrumSampleSlot> };
}

// ---------------------------------------------------------------------------
// 3. Legacy 3-Band Drum Lane EQ Curve & Biquad Magnitude Response View
// ---------------------------------------------------------------------------

export function buildLegacyDrumEqCurve(eq: Pick<DrumLaneEqV1, 'lowDb' | 'midDb' | 'highDb'>): number[] {
  const normDb = (db: number): number => (db < 0 ? db / 36 : db / 12);
  const points: ReadonlyArray<readonly [number, number]> = [
    [0, normDb(eq.lowDb)],
    [Math.log(160 / 20) / Math.log(1000), normDb(eq.lowDb)],
    [Math.log(1000 / 20) / Math.log(1000), normDb(eq.midDb)],
    [Math.log(5000 / 20) / Math.log(1000), normDb(eq.highDb)],
    [1, normDb(eq.highDb)]
  ];
  return Array.from({ length: 360 }, (_, i) => {
    const x = i / 359;
    let n = 0;
    while (n < points.length - 2 && x > points[n + 1][0]) n++;
    const [x0, y0] = points[n];
    const [x1, y1] = points[n + 1];
    return clamp(y0 + (y1 - y0) * clamp((x - x0) / Math.max(1e-8, x1 - x0), 0, 1), -1, 1);
  });
}

export interface LegacyEqAnchor {
  readonly x: number;
  readonly goal: number;
  readonly actual: number;
}

export interface LegacyEqResponseView {
  readonly cfg: { readonly bands: number; readonly mode: 'raster'; readonly high: 12; readonly low: -36 };
  readonly plan: { readonly anchors: LegacyEqAnchor[] };
  readonly profile: { readonly x: number[]; readonly db: number[] };
  readonly sampleRate: number;
  readonly color: '#63ded9';
}

export type BiquadFiveCoeffs = readonly [number, number, number, number, number];

export function buildLegacyDrumEqResponseView(
  eq: DrumLaneEqV1,
  isActive: boolean,
  sampleRate: number,
  computeCoeffs: (type: 'low' | 'peak' | 'high', hz: number, db: number, sr: number) => BiquadFiveCoeffs
): LegacyEqResponseView {
  const sr = clamp(Number(sampleRate) || 48000, 8000, 192000);
  const bandsSpec: ReadonlyArray<readonly ['low' | 'peak' | 'high', number, number]> = [
    ['low', 160, eq.lowDb],
    ['peak', 1000, eq.midDb],
    ['high', 5000, eq.highDb]
  ];
  const coefficients: BiquadFiveCoeffs[] = isActive
    ? bandsSpec.filter(([, , db]) => Math.abs(db) > 1e-6).map(([t, hz, db]) => computeCoeffs(t, hz, db, sr))
    : [];

  const response = (hz: number): number => {
    const w = (2 * Math.PI * hz) / sr;
    const c1 = Math.cos(w);
    const s1 = Math.sin(w);
    const c2 = Math.cos(2 * w);
    const s2 = Math.sin(2 * w);
    return coefficients.reduce((db, [b0, b1, b2, a1, a2]) => {
      const nr = b0 + b1 * c1 + b2 * c2;
      const ni = -b1 * s1 - b2 * s2;
      const dr = 1 + a1 * c1 + a2 * c2;
      const di = -a1 * s1 - a2 * s2;
      return db + 10 * Math.log10(Math.max(1e-12, (nr * nr + ni * ni) / Math.max(1e-12, dr * dr + di * di)));
    }, 0);
  };

  const xs = Array.from({ length: 180 }, (_, i) => i / 179);
  const top = Math.min(20000, sr * 0.45);
  const profile = {
    x: xs,
    db: xs.map((x) => response(Math.min(top, 20 * Math.pow(1000, x))))
  };
  const goals = [eq.lowDb, eq.midDb, eq.highDb];
  const anchors: LegacyEqAnchor[] = [160, 1000, 5000].map((hz, i) => ({
    x: Math.log(hz / 20) / Math.log(1000),
    goal: goals[i],
    actual: response(hz)
  }));
  return {
    cfg: { bands: 12, mode: 'raster', high: 12, low: -36 },
    plan: { anchors },
    profile,
    sampleRate: sr,
    color: '#63ded9'
  };
}

// ---------------------------------------------------------------------------
// 4. Per-Hit Visual Offset & Field Mutation Contract
// ---------------------------------------------------------------------------

export interface MutableHitProgramLike {
  value: number;
  microOffsetRatio: number;
  probability: number;
  decayLock: number;
  toneLock: number;
  ratchet: number;
  flam: number;
  hall: number;
  layers: import("../runtime/drumEqAndBeatLibrary").DrumStepLayer[];
}

export interface HitMutableGridLike<P extends MutableHitProgramLike> {
  laneSteps: Record<string, number[]>;
  stepPrograms: Record<string, Record<number, P>>;
}

export function computeDrumHitVisualOffset(
  stepVelocity: number,
  microOffsetRatio: number
): number {
  if (!(stepVelocity > 0)) return 0;
  return clamp(microOffsetRatio || 0, -0.45, 0.45);
}

export function applyDrumHitField<P extends MutableHitProgramLike>(
  next: HitMutableGridLike<P>,
  lane: string,
  index: number,
  field: string,
  value: number,
  ensureProgram: (
    existing: P | undefined,
    lane: string,
    index: number,
    base: number
  ) => P
): boolean {
  const base = next.laneSteps[lane]?.[index] || 0;
  const p = ensureProgram(next.stepPrograms?.[lane]?.[index], lane, index, base);
  if (field === 'velocity') {
    const v = clamp(value, 0, 1.25);
    next.laneSteps[lane][index] = v;
    p.value = v;
  } else if (field === 'offset') {
    p.microOffsetRatio = clamp(value, -0.45, 0.45);
  } else if (field === 'pan') {
    const baseLayer = p.layers[0] ?? { id: "layer-1", active: true, levelScale: 1, decayScale: 1, gradient: 0 };
    p.layers = [{ ...baseLayer, panOffset: clamp(value, -1, 1) }, ...p.layers.slice(1)];
  } else if (field === 'probability') {
    p.probability = clamp(value, 0, 1);
  } else if (field === 'decay') {
    p.decayLock = clamp(value, 0.2, 2);
  } else if (field === 'tone') {
    p.toneLock = clamp(value, 0, 1);
  } else if (field === 'ratchet') {
    p.ratchet = clamp(Math.round(value), 1, 4);
  } else if (field === 'flam') {
    p.flam = clamp(value, 0, 1);
  } else if (field === 'hall') {
    p.hall = clamp(value, 0, 1);
  } else {
    return false;
  }
  next.stepPrograms[lane] = { ...(next.stepPrograms[lane] || {}), [index]: p };
  return true;
}

// ---------------------------------------------------------------------------
// 5. Drum Pattern Playlist & Bass Clip Library Normalization
// ---------------------------------------------------------------------------

export interface DrumPlaylistState {
  readonly orderedIds: string[];
  readonly hiddenIds: string[];
  readonly aliases: Record<string, string>;
}

export const EMPTY_DRUM_PLAYLIST_STATE: Readonly<DrumPlaylistState> = Object.freeze({
  orderedIds: [],
  hiddenIds: [],
  aliases: {}
});

export function sanitizeDrumPlaylistState(raw: unknown): DrumPlaylistState {
  if (!raw || typeof raw !== 'object') {
    return { orderedIds: [], hiddenIds: [], aliases: {} };
  }
  const obj = raw as Record<string, unknown>;
  const aliases: Record<string, string> = {};
  if (obj.aliases && typeof obj.aliases === 'object') {
    for (const [k, v] of Object.entries(obj.aliases as Record<string, unknown>)) {
      if (typeof k === 'string' && typeof v === 'string') aliases[k] = v;
    }
  }
  return {
    orderedIds: Array.isArray(obj.orderedIds)
      ? obj.orderedIds.filter((t): t is string => typeof t === 'string')
      : [],
    hiddenIds: Array.isArray(obj.hiddenIds)
      ? obj.hiddenIds.filter((t): t is string => typeof t === 'string')
      : [],
    aliases
  };
}

export interface DrumPlaylistEntryLike {
  readonly id: string;
  readonly kind: 'preset' | 'exported';
  readonly value: string;
  readonly name: string;
  readonly bars?: number;
  readonly drumKit?: string;
  readonly laneKitOverrides?: Record<string, string | undefined>;
}

export function resolveDrumPlaylistEntries<E extends DrumPlaylistEntryLike>(
  allEntries: readonly E[],
  state: DrumPlaylistState
): E[] {
  const byId = new Map<string, E>(allEntries.map((item) => [item.id, item]));
  const ordered = [
    ...state.orderedIds.filter((id) => byId.has(id)),
    ...allEntries.map((item) => item.id).filter((id) => !state.orderedIds.includes(id))
  ];
  const hidden = new Set(state.hiddenIds);
  const out: E[] = [];
  for (const id of ordered) {
    const item = byId.get(id);
    if (!item || hidden.has(item.id)) continue;
    const alias = state.aliases[item.id]?.trim();
    out.push(alias ? { ...item, name: alias } : item);
  }
  return out;
}

export function resolveActiveDrumPlaylistId(params: {
  readonly drumConfigMode?: string;
  readonly drumConfigId?: string;
  readonly drumPattern?: string;
}): string {
  return params.drumConfigMode === 'exported' && params.drumConfigId
    ? `exported:${params.drumConfigId}`
    : `preset:${params.drumPattern ?? ''}`;
}

export function stepDrumPlaylistEntry<E extends DrumPlaylistEntryLike>(
  visibleEntries: readonly E[],
  activeId: string,
  direction: number
): E | null {
  if (!visibleEntries.length) return null;
  const currentIdx = Math.max(
    0,
    visibleEntries.findIndex((item) => item.id === activeId)
  );
  const nextIdx = (currentIdx + direction + visibleEntries.length) % visibleEntries.length;
  return visibleEntries[nextIdx] ?? null;
}

export function dedupeNonEmptyStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (v && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

export interface BassClipLike {
  readonly id: string;
}

export interface NormalizedBassClipLibrary<C extends BassClipLike> {
  readonly clips: C[];
  readonly order: string[];
}

export function normalizeBassClipLibraryState<C extends BassClipLike>(
  raw: unknown,
  hydrateClip: (rawClip: Record<string, unknown>) => C
): NormalizedBassClipLibrary<C> {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const rawClips = Array.isArray(obj.clips) ? obj.clips : [];
  const clips: C[] = [];
  for (const item of rawClips) {
    if (item && typeof item === 'object' && typeof (item as Record<string, unknown>).id === 'string') {
      clips.push(hydrateClip(item as Record<string, unknown>));
    }
  }
  const validIds = new Set(clips.map((c) => c.id));
  const rawOrder = Array.isArray(obj.order) ? obj.order : [];
  const order = [
    ...rawOrder.filter((id): id is string => typeof id === 'string' && validIds.has(id)),
    ...clips.map((c) => c.id).filter((id) => !rawOrder.includes(id))
  ];
  return { clips, order };
}
