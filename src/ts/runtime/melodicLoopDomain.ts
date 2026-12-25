/**
 * TS-MOD-19: Melodic Loop Composer Domain, Pitch-Lane Viewport Math & Sample Anchor Policy
 *
 * BDAR evolutionary recombination of:
 *   - Donor A (origin/reference/ts-400.2):
 *       src/features/l3lab/canonicalForge/loopCompositionDomain.ts
 *       src/features/l3lab/canonicalForge/melodicWorkspaceArchiveTypes.ts
 *   - Functional carrier B (main):
 *       src/app/forge/02_boot_and_workspace_tools.js
 *         (`Da`, `cc`, `yu`, `nR`, `Zp`, `i7`, `s7`, `PEe`, `IEe`, `EEe`, `FEe`, `l7`, `fs`,
 *          `u7`, `DEe`, `m7`, `NL`, `OL`, `WS`, `Su`, `p7`, `wa`, `cn`, `yr`, `rR`, `aR`,
 *          `_L`, `oR`, `h7`, `f7`, `QS`, `Ra`, `b7`, `CM`, `y7`, `eh`, `S7`, `ni`, `A7`,
 *          `GL`, `VL`, `WL`, `og`, `qL`, `nl`, `Lp`, `QL`, `M7`, `C7`, `k7`, `P7`, `I7`,
 *          `ox`, and ML-SAMPLE-REV01 / SAMPLE-ANCHOR-04 pure helpers)
 *
 * Zero DOM/window globals; compiled to `__XenTs_melodicLoopDomain`.
 */

import type { AudioSeconds, Cents, FrequencyHz, PitchRatio, TempoBpm } from '../core/units';

export const MELODIC_LOOP_DOMAIN_VERSION = 'melodic-loop-domain-ts-mod-19' as const;

export const MELODIC_TRACK_IDS = {
  materialBase: 'material-base',
  carrierPink: 'carrier-integral-pink',
} as const;

export type RenderSourceKind =
  | 'synth-live'
  | 'synth-frozen-sample'
  | 'material-import'
  | 'sample-block';

export const VALID_RENDER_SOURCE_KINDS: readonly RenderSourceKind[] = [
  'synth-live',
  'synth-frozen-sample',
  'material-import',
  'sample-block',
];

export interface TimeGuideMarker {
  id: string;
  beat: number;
  kind: 'bar' | 'guide';
  repeatPerBar: boolean;
  locked: boolean;
  muted: boolean;
}

export interface PitchLineLike {
  id?: string;
  label: string;
  hz: FrequencyHz | number;
  ratio?: PitchRatio | number;
  cents: Cents | number;
  offsetCents?: Cents | number;
  muted?: boolean;
  presetIndex?: number;
}

export interface PitchStepLike {
  id: string;
  label: string;
  ratio: number;
  cents: Cents | number;
  offsetCents?: Cents | number;
  muted?: boolean;
}

export interface MelodicTrackLike {
  id: string;
  instrumentPreset?: string;
}

export interface MelodicLoopGridLike {
  bars: number;
  beatsPerBar?: number;
  stepsPerBar: number;
  segmentCount?: number;
  timeGuideMarkers?: readonly TimeGuideMarker[];
  pitchLines: readonly PitchLineLike[];
  pitchSteps: readonly PitchStepLike[];
  tracks?: readonly MelodicTrackLike[];
  zoomY?: number;
  scrollY?: number;
}

export interface MelodicNoteLike {
  id?: string;
  trackId?: string;
  lineId?: string;
  stepId?: string;
  channelIndex?: number;
  octaveOffset?: number;
  startUnit?: number;
  startStep?: number;
  startBeat?: number;
  endBeat?: number;
  durationUnits?: number;
  lengthSteps?: number;
  fadeInUnits?: number;
  fadeInSteps?: number;
  fadeOutUnits?: number;
  fadeOutSteps?: number;
  velocity?: number;
  noteClass?: string;
  instrumentPresetOverride?: string;
  renderSourceKind?: string | null;
  carrierGeometryVersion?: number;
  localField?: unknown;
  [key: string]: unknown;
}

export interface PitchLaneViewportLayout {
  bodyTop: number;
  bodyBottom: number;
  lineYs: number[];
  nearestLineIndex: (y: number) => number;
  bandTop: (index: number) => number;
  bandBottom: (index: number) => number;
}

export interface PitchLineBandRect {
  lineY: number;
  top: number;
  bottom: number;
  noteH: number;
  hitPadY: number;
  y: number;
}

export interface MelodicNoteViewport {
  gutterW: number;
  scrollStart: number;
  cellW: number;
  visibleSteps: number;
}

export interface MelodicNoteRect {
  lineIndex: number;
  x: number;
  w: number;
  y: number;
  noteH: number;
  hitPadY: number;
  lineRect: PitchLineBandRect;
  handleW: number;
}

export interface ChordPreviewRequest {
  trackId: string;
  voicing: string;
  rootChannelIndex: number;
  startUnit: number;
  durationUnits: number;
  strumUnits?: number;
}

export interface ChordPreviewSlot {
  trackId: string;
  channelIndex: number;
  startUnit: number;
  durationUnits: number;
}

export interface DrumPatternCountLike {
  laneOrder: readonly string[];
  laneSteps: Record<string, readonly number[] | undefined>;
}

export interface MovementEventLike {
  kind: string;
  energy: number;
  airborne?: boolean;
}

export interface SamplePlaybackSettings {
  schemaVersion: 2;
  pitchMode: 'granular' | 'vb-tape' | 'legacy';
  speedPitchAnchor: number;
  maxAudibleSec: number | null;
  tailEdgeHardness: number;
}

export interface SampleAudibleBudgetInput {
  nominalSec: AudioSeconds | number;
  fadeOutSec: AudioSeconds | number;
  extraSec: AudioSeconds | number;
  maxAudibleSec: number | null | undefined;
}

export interface SampleAudibleBudgetResult {
  nominalSec: number;
  fadeOutSec: number;
  endOffsetSec: number;
  capped: boolean;
}

// ============================================================================
// 1. Bar, Segment, Tempo & Time-Guide Geometry
// ============================================================================

/** Legacy `Da`: clamps bar count into `[1, maxPatternBars]`. */
export function clampPatternBars(bars: number, maxPatternBars = 32): number {
  return Math.max(1, Math.min(maxPatternBars, Math.round(bars || 1)));
}

/** Legacy `cc`: clamps bar subdivision segments into `[1, 16]`. */
export function clampSegmentCount(count: number): number {
  return Math.max(1, Math.min(16, Math.round(count || 1)));
}

/** Legacy `yu`: builds evenly spaced `(0, 1)` segment boundaries. */
export function buildUniformSegmentMarkers(segmentCount: number): number[] {
  const n = clampSegmentCount(segmentCount);
  return n <= 1 ? [] : Array.from({ length: n - 1 }, (_unused, idx) => (idx + 1) / n);
}

/** Legacy `nR`: sanitizes, sorts, and enforces minimum spacing between segment markers. */
export function normalizeSegmentMarkers(markers: readonly number[], segmentCount: number): number[] {
  const n = clampSegmentCount(segmentCount);
  if (n <= 1) return [];
  const pad = 1 / (n * 8);
  const out = Array.from({ length: n - 1 }, (_unused, idx) => {
    const fallback = (idx + 1) / n;
    const raw = markers[idx];
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : fallback;
  })
    .sort((a, b) => a - b)
    .slice();
  for (let i = 0; i < out.length; i += 1) {
    const lo = i === 0 ? pad : out[i - 1]! + pad;
    const hi = i === out.length - 1 ? 1 - pad : out[i + 1]! - pad;
    out[i] = Math.max(lo, Math.min(hi, out[i]!));
  }
  return out;
}

/** Legacy `Zp`: loop duration in seconds from bar count, tempo BPM, and beats/bar. */
export function computeLoopDurationSeconds(
  bars: number,
  bpm: TempoBpm | number,
  beatsPerBar = 4,
  maxPatternBars = 32
): number {
  const clampedBars = clampPatternBars(bars, maxPatternBars);
  const safeBpm = Math.max(1, Number.isFinite(bpm) ? bpm : 1);
  const safeBeats = Math.max(1, Math.min(16, Math.round(beatsPerBar || 4)));
  return (clampedBars * safeBeats * 60) / safeBpm;
}

/** Legacy `i7`: parses a numeric suffix after a literal prefix (e.g. `step-12` -> `12`). */
export function parsePrefixedIndex(prefix: string, id: string | null | undefined): number {
  if (!id) return -1;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`${escaped}(\\d+)`).exec(id);
  return match ? Number(match[1]) : -1;
}

/** Legacy `s7` / `Li`: steps per beat, floored at `0.25`. */
export function stepsPerBeatOf(state: { stepsPerBar: number; beatsPerBar?: number }): number {
  return Math.max(0.25, Math.max(1, state.stepsPerBar) / Math.max(1, state.beatsPerBar || 4));
}

/** Legacy `PEe` / `Mu` / `Xa`: total steps across all bars. */
export function totalLoopStepsOf(state: { stepsPerBar: number; bars: number }): number {
  return Math.max(1, state.stepsPerBar * Math.max(1, state.bars));
}

/** Legacy `IEe` / `ll`: generates bar boundaries and interior subdivision guide markers. */
export function buildTimeGuideMarkers(
  bars: number,
  beatsPerBar = 4,
  segmentCount = 4
): TimeGuideMarker[] {
  const safeBars = Math.max(1, Math.round(bars));
  const safeBeats = Math.max(1, Math.round(beatsPerBar));
  const safeSegments = Math.max(1, Math.round(segmentCount));
  const out: TimeGuideMarker[] = [];
  for (let b = 0; b <= safeBars; b += 1) {
    out.push({
      id: `bar-${b}`,
      beat: b * safeBeats,
      kind: 'bar',
      repeatPerBar: false,
      locked: true,
      muted: false,
    });
  }
  if (safeSegments <= 1) return out;
  for (let b = 0; b < safeBars; b += 1) {
    for (let seg = 1; seg < safeSegments; seg += 1) {
      const frac = seg / safeSegments;
      out.push({
        id: `guide-${b}-${seg - 1}`,
        beat: (b + frac) * safeBeats,
        kind: 'guide',
        repeatPerBar: true,
        locked: false,
        muted: false,
      });
    }
  }
  return out;
}

/** Legacy `EEe` / `qS`: infers bar subdivision segment count from state or existing guides. */
export function inferSegmentCount(state: {
  segmentCount?: number;
  bars?: number;
  timeGuideMarkers?: readonly TimeGuideMarker[];
}): number {
  if (typeof state.segmentCount === 'number' && Number.isFinite(state.segmentCount)) {
    return Math.max(1, Math.min(16, Math.round(state.segmentCount ?? 4)));
  }
  const safeBars = Math.max(1, Math.round(state.bars ?? 1));
  const guideCount = (state.timeGuideMarkers ?? []).filter((m) => m.kind === 'guide').length;
  const perBar = guideCount > 0 ? Math.round(guideCount / safeBars) : 0;
  return Math.max(1, Math.min(16, perBar + 1 || 4));
}

/** Legacy `FEe` / `aS`: formats a step offset as `bar.beat+centi` (1-indexed). */
export function formatStepPositionLabel(
  state: { stepsPerBar: number; beatsPerBar?: number },
  stepUnit: number
): string {
  const clamped = Math.max(0, stepUnit);
  const spb = stepsPerBeatOf(state);
  const totalBeats = clamped / spb;
  const bpb = Math.max(1, state.beatsPerBar || 4);
  const bar = Math.floor(totalBeats / bpb) + 1;
  const beatInBar = totalBeats - Math.floor(totalBeats / bpb) * bpb;
  const beat = Math.floor(beatInBar) + 1;
  const centi = Math.round((beatInBar - Math.floor(beatInBar)) * 100);
  return `${bar}.${String(beat).padStart(2, '0')}${centi > 0 ? `+${centi}` : ''}`;
}

/** Legacy `y7`: true if a bar marker lies strictly inside `(0, totalBeats)`. */
export function isInteriorBarGuide(
  state: { bars: number; beatsPerBar?: number },
  marker: TimeGuideMarker
): boolean {
  if (marker.kind !== 'bar') return false;
  const bpb = Math.max(1, state.beatsPerBar || 4);
  const totalBeats = Math.max(1, state.bars) * bpb;
  return marker.beat > 0.001 && marker.beat < totalBeats - 0.001;
}

/** Legacy `eh`: true if a marker is either a subdivision guide or interior bar line. */
export function isSnappableTimeGuide(
  state: { bars: number; beatsPerBar?: number },
  marker: TimeGuideMarker
): boolean {
  return marker.kind === 'guide' || isInteriorBarGuide(state, marker);
}

/** Legacy `S7`: true if a snappable marker is not muted. */
export function isActiveTimeGuide(
  state: { bars: number; beatsPerBar?: number },
  marker: TimeGuideMarker
): boolean {
  return marker.muted !== true && isSnappableTimeGuide(state, marker);
}

/** Legacy `ni`: returns existing time guides or synthesizes default bar/segment guides. */
export function resolveTimeGuideMarkers(state: {
  bars: number;
  beatsPerBar?: number;
  segmentCount?: number;
  timeGuideMarkers?: readonly TimeGuideMarker[];
}): readonly TimeGuideMarker[] {
  return state.timeGuideMarkers?.length
    ? state.timeGuideMarkers
    : buildTimeGuideMarkers(state.bars, state.beatsPerBar || 4, inferSegmentCount(state));
}

// ============================================================================
// 2. Material Track & Render Source Classification
// ============================================================================

/** Legacy `l7`: true if trackId is the base material lane or a scoped material child lane. */
export function isMaterialBaseTrackId(trackId: unknown): boolean {
  return (
    typeof trackId === 'string' &&
    (trackId === MELODIC_TRACK_IDS.materialBase ||
      trackId.startsWith(`${MELODIC_TRACK_IDS.materialBase}:`))
  );
}

/** Legacy `fs`: true if note belongs to imported audio material or a material fragment. */
export function isMaterialNote(note: MelodicNoteLike | null | undefined): boolean {
  return (
    !!note &&
    (isMaterialBaseTrackId(note.trackId) ||
      note.noteClass === 'material-base' ||
      note.noteClass === 'material-fragment')
  );
}

/** Legacy `u7`: true if note is a sliced material fragment. */
export function isMaterialFragmentNote(note: MelodicNoteLike | null | undefined): boolean {
  return note?.noteClass === 'material-fragment';
}

/** Legacy `_L`: resolves instrument preset override or parent track instrument preset. */
export function resolveNoteInstrumentPreset(
  state: { tracks?: readonly MelodicTrackLike[] },
  note: MelodicNoteLike | null | undefined
): string | undefined {
  if (!note) return undefined;
  const override =
    typeof note.instrumentPresetOverride === 'string' && note.instrumentPresetOverride.trim()
      ? note.instrumentPresetOverride
      : null;
  return override || state.tracks?.find((t) => t.id === note.trackId)?.instrumentPreset;
}

/** Legacy `oR`: extracts sample database id if the note's instrument preset is `sample:<id>`. */
export function resolveNoteSampleId(
  state: { tracks?: readonly MelodicTrackLike[] },
  note: MelodicNoteLike | null | undefined
): string | null {
  const preset = resolveNoteInstrumentPreset(state, note);
  return typeof preset !== 'string' || !preset.startsWith('sample:') ? null : preset.slice(7) || null;
}

/** Legacy `h7`: validates a render source kind string against the canonical enum. */
export function normalizeRenderSourceKind(kind: unknown): RenderSourceKind | null {
  return typeof kind === 'string' && (VALID_RENDER_SOURCE_KINDS as readonly string[]).includes(kind)
    ? (kind as RenderSourceKind)
    : null;
}

/** Legacy `f7`: determines the effective render source kind for a note. */
export function resolveNoteRenderSourceKind(
  state: { tracks?: readonly MelodicTrackLike[] },
  note: MelodicNoteLike | null | undefined
): RenderSourceKind {
  const explicit = normalizeRenderSourceKind(note?.renderSourceKind);
  if (explicit) return explicit;
  if (isMaterialNote(note)) return 'material-import';
  const preset = resolveNoteInstrumentPreset(state, note);
  return typeof preset === 'string' && preset.startsWith('sample:') ? 'sample-block' : 'synth-live';
}

// ============================================================================
// 3. Microtonal Pitch Lines, Note Normalization & Viewport Geometry
// ============================================================================

/** Legacy `DEe`: octave (2) vs Bohlen-Pierce tritave (3) period multiplier. */
export function periodFactorForFamily(family: string): 2 | 3 {
  return family === 'tritave' ? 3 : 2;
}

/** Legacy `m7`: builds centered integer period offsets (e.g. `3 -> [-1, 0, 1]`). */
export function buildCenteredPeriodOffsets(count: number): number[] {
  const n = Math.max(1, Math.round(count));
  const start = -Math.floor(n / 2);
  return Array.from({ length: n }, (_unused, idx) => start + idx);
}

/** Legacy `NL`: parses `step-<index>` ids. */
export function parseStepIdIndex(id: string | null | undefined): number {
  return parsePrefixedIndex('step-', id);
}

/** Legacy `OL`: parses `line-<index>` ids. */
export function parseLineIdIndex(id: string | null | undefined): number {
  return parsePrefixedIndex('line-', id);
}

/** Legacy `WS`: converts pitch lines into normalized pitch steps relative to clamped baseHz. */
export function buildPitchStepsFromLines(
  lines: readonly PitchLineLike[],
  baseHz: FrequencyHz | number
): PitchStepLike[] {
  const safeBase = Math.max(30, Math.min(1200, Number.isFinite(baseHz) ? baseHz : 220));
  return lines.map((line, idx) => ({
    id: `step-${idx}`,
    label: line.label,
    ratio: line.hz / safeBase,
    cents: line.cents,
    offsetCents: line.offsetCents,
    muted: line.muted,
  }));
}

/** Legacy `Su`: computes effective Hz of a pitch line including its microtonal offsetCents. */
export function effectivePitchLineHz(line: { hz: number; offsetCents?: number }): number {
  return line.hz * Math.pow(2, (line.offsetCents ?? 0) / 1200);
}

/** Legacy `p7`: sorts pitch lines high-to-low by effective Hz and reindexes `line-<n>`. */
export function sortPitchLinesDescending<T extends PitchLineLike>(lines: readonly T[]): (T & { id: string })[] {
  return [...lines]
    .sort((a, b) => effectivePitchLineHz(b) - effectivePitchLineHz(a))
    .map((line, idx) => ({ ...line, id: `line-${idx}` }));
}

/** Legacy `Ra`: total available pitch rows, floored at 1. */
export function resolvePitchLineCount(state: {
  pitchLines?: readonly unknown[];
  pitchSteps: readonly unknown[];
}): number {
  return Math.max(1, state.pitchLines?.length || state.pitchSteps.length);
}

/** Legacy `b7`: removes trailing `(xxx.xHz)` suffix from pitch line labels. */
export function stripPitchLineHzSuffix(label: string): string {
  return label.replace(/\s*\([^)]*Hz\)\s*$/i, '').trim();
}

/** Legacy `CM`: formats a pitch line label with its effective frequency in Hz. */
export function formatPitchLineLabel(line: { label: string; hz: number; offsetCents?: number }): string {
  return `${stripPitchLineHzSuffix(line.label)} (${effectivePitchLineHz(line).toFixed(1)}Hz)`;
}

/** Legacy `wa`: resolves a note's clamped pitch channel index from lineId / channelIndex / stepId. */
export function resolveNoteChannelIndex(
  state: { pitchLines: readonly unknown[]; pitchSteps: readonly unknown[] },
  note: MelodicNoteLike
): number {
  const fromLine = parseLineIdIndex(note.lineId);
  const fromChan = Number.isFinite(note.channelIndex)
    ? Number(note.channelIndex)
    : parseStepIdIndex(note.stepId);
  const raw = fromLine >= 0 ? fromLine : fromChan >= 0 ? fromChan : 0;
  const maxIdx = Math.max(0, Math.min(state.pitchLines.length || state.pitchSteps.length, state.pitchSteps.length) - 1);
  return Math.max(0, Math.min(maxIdx, raw));
}

/** Legacy `cn`: resolves a note's clamped start position in step units. */
export function resolveNoteStartUnit(
  state: { stepsPerBar: number; beatsPerBar?: number; bars: number },
  note: MelodicNoteLike
): number {
  const spb = stepsPerBeatOf(state);
  const byUnit = Number.isFinite(note.startUnit) ? Number(note.startUnit) : null;
  const byStep = Number.isFinite(note.startStep) ? Number(note.startStep) : null;
  const byBeat = Number.isFinite(note.startBeat) ? Number(note.startBeat) * spb : null;
  const resolved = byUnit ?? byStep ?? byBeat ?? 0;
  return Math.max(0, Math.min(totalLoopStepsOf(state), resolved));
}

/** Legacy `yr`: resolves a note's clamped duration in step units (preserving carrierGeometryVersion === 1 precision). */
export function resolveNoteDurationUnits(
  state: { stepsPerBar: number; beatsPerBar?: number; bars: number },
  note: MelodicNoteLike
): number {
  const minDur = note.carrierGeometryVersion === 1 ? 1e-6 : 0.125;
  const spb = stepsPerBeatOf(state);
  const byUnit = Number.isFinite(note.durationUnits) ? Number(note.durationUnits) : null;
  const byStep = Number.isFinite(note.lengthSteps) ? Number(note.lengthSteps) : null;
  const byBeats =
    Number.isFinite(note.startBeat) && Number.isFinite(note.endBeat)
      ? Math.max(minDur, (Number(note.endBeat) - Number(note.startBeat)) * spb)
      : null;
  const resolved = byUnit ?? byStep ?? byBeats ?? 1;
  return Math.max(minDur, Math.min(totalLoopStepsOf(state), resolved));
}

/** Legacy `rR`: resolves non-negative fade-in duration in step units. */
export function resolveNoteFadeInUnits(note: MelodicNoteLike): number {
  return Math.max(0, Number.isFinite(note.fadeInUnits) ? Number(note.fadeInUnits) : (note.fadeInSteps ?? 0));
}

/** Legacy `aR`: resolves non-negative fade-out duration in step units. */
export function resolveNoteFadeOutUnits(note: MelodicNoteLike): number {
  return Math.max(0, Number.isFinite(note.fadeOutUnits) ? Number(note.fadeOutUnits) : (note.fadeOutSteps ?? 0));
}

/** Legacy `QS`: normalizes all coordinate, beat, fade, and render-source fields on a Melodic note. */
export function normalizeMelodicNote<T extends MelodicNoteLike>(
  state: MelodicLoopGridLike,
  note: T,
  sanitizeLocalField?: (field: unknown) => unknown
): T {
  const channelIndex = resolveNoteChannelIndex(state, note);
  const startUnit = resolveNoteStartUnit(state, note);
  const durationUnits = resolveNoteDurationUnits(state, note);
  const fadeInUnits = resolveNoteFadeInUnits(note);
  const fadeOutUnits = resolveNoteFadeOutUnits(note);
  const spb = stepsPerBeatOf(state);
  const startBeat = startUnit / spb;
  const endBeat = (startUnit + durationUnits) / spb;
  return {
    ...note,
    channelIndex,
    octaveOffset: 0,
    lineId: state.pitchLines[channelIndex]?.id ?? `line-${channelIndex}`,
    stepId: state.pitchSteps[channelIndex]?.id ?? `step-${channelIndex}`,
    startUnit,
    startStep: Math.round(startUnit),
    durationUnits,
    lengthSteps: Math.max(1, Math.round(durationUnits)),
    startBeat,
    endBeat,
    fadeInUnits,
    fadeInSteps: Math.round(fadeInUnits),
    fadeOutUnits,
    fadeOutSteps: Math.round(fadeOutUnits),
    renderSourceKind: normalizeRenderSourceKind(note.renderSourceKind),
    localField: note.localField
      ? sanitizeLocalField
        ? sanitizeLocalField(note.localField)
        : note.localField
      : null,
  };
}

/** Legacy `VL`: computes logarithmic-Hz vertical pitch-lane positions and hit-test helpers. */
export function computePitchLaneViewportLayout(
  state: {
    pitchLines?: readonly PitchLineLike[];
    pitchSteps?: readonly PitchStepLike[];
    zoomY?: number;
    scrollY?: number;
  },
  canvasHeight: number,
  headerHeight: number
): PitchLaneViewportLayout {
  const lines: readonly PitchLineLike[] = state.pitchLines?.length
    ? state.pitchLines
    : (state.pitchSteps ?? []).map((step, idx) => ({
        id: `line-${idx}`,
        label: step.label,
        hz: 220 * Math.max(0.1, step.ratio || 1),
        ratio: step.ratio,
        cents: step.cents,
        offsetCents: step.offsetCents,
        muted: step.muted,
        presetIndex: idx,
      }));
  const bodyTop = headerHeight + 18;
  const bodyBottom = Math.max(bodyTop + 40, canvasHeight - 18);
  const bodyH = Math.max(40, bodyBottom - bodyTop);
  if (!lines.length) {
    return {
      bodyTop,
      bodyBottom,
      lineYs: [],
      nearestLineIndex: () => -1,
      bandTop: () => bodyTop,
      bandBottom: () => bodyBottom,
    };
  }
  const freqs = lines.map((line) => Math.max(1, effectivePitchLineHz(line)));
  const minLog = Math.log2(Math.min(...freqs));
  const maxLog = Math.log2(Math.max(...freqs));
  const spanLog = Math.max(1e-6, maxLog - minLog);
  const visFrac = 1 / Math.max(1, Math.min(12, state.zoomY ?? 1));
  const maxScroll = Math.max(0, 1 - visFrac);
  const scrollOffset = Math.max(0, Math.min(maxScroll, (state.scrollY ?? 0) * maxScroll));
  const lineYs = freqs.map((hz) => {
    const norm = ((Math.log2(hz) - minLog) / spanLog - scrollOffset) / Math.max(1e-6, visFrac);
    return bodyBottom - norm * bodyH;
  });
  return {
    bodyTop,
    bodyBottom,
    lineYs,
    nearestLineIndex: (y: number) => {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < lineYs.length; i += 1) {
        const dist = Math.abs(lineYs[i]! - y);
        if (dist < bestDist) {
          bestIdx = i;
          bestDist = dist;
        }
      }
      return bestIdx;
    },
    bandTop: (idx: number) => {
      const clamped = Math.max(0, Math.min(lineYs.length - 1, idx));
      const cur = lineYs[clamped]!;
      const prev = clamped > 0 ? lineYs[clamped - 1]! : bodyTop;
      return clamped > 0 ? (prev + cur) * 0.5 : bodyTop;
    },
    bandBottom: (idx: number) => {
      const clamped = Math.max(0, Math.min(lineYs.length - 1, idx));
      const cur = lineYs[clamped]!;
      const next = clamped < lineYs.length - 1 ? lineYs[clamped + 1]! : bodyBottom;
      return clamped < lineYs.length - 1 ? (cur + next) * 0.5 : bodyBottom;
    },
  };
}

/** Legacy `WL`: computes vertical note box metrics for a single pitch line index. */
export function computePitchLineBandRect(
  layout: PitchLaneViewportLayout,
  lineIndex: number
): PitchLineBandRect {
  const lineY = layout.lineYs[lineIndex] ?? layout.bodyTop;
  const top = lineIndex > 0 ? (layout.lineYs[lineIndex - 1]! + lineY) * 0.5 : layout.bodyTop;
  const bottom =
    lineIndex < layout.lineYs.length - 1
      ? (lineY + layout.lineYs[lineIndex + 1]!) * 0.5
      : layout.bodyBottom;
  const bandH = Math.max(9, bottom - top);
  const noteH = Math.max(6, Math.min(14, bandH * 0.42));
  const hitPadY = Math.max(4, Math.min(10, bandH * 0.42));
  return { lineY, top, bottom, noteH, hitPadY, y: lineY - noteH * 0.5 };
}

/** Legacy `og`: computes pixel-space rectangle and resize-handle width for a note on the canvas. */
export function computeMelodicNoteRect(
  state: MelodicLoopGridLike,
  note: MelodicNoteLike,
  layout: PitchLaneViewportLayout,
  viewport: MelodicNoteViewport
): MelodicNoteRect {
  const lineIndex = resolveNoteChannelIndex(state, note);
  const start = resolveNoteStartUnit(state, note);
  const end = start + resolveNoteDurationUnits(state, note);
  const x = viewport.gutterW + (Math.max(start, viewport.scrollStart) - viewport.scrollStart) * viewport.cellW;
  const visibleSpan =
    Math.min(end, viewport.scrollStart + viewport.visibleSteps) - Math.max(start, viewport.scrollStart);
  const w = Math.max(6, visibleSpan * viewport.cellW);
  const lineRect = computePitchLineBandRect(layout, lineIndex);
  const handleW = w >= 12 ? Math.min(12, Math.max(6, w * 0.18)) : 0;
  return {
    lineIndex,
    x,
    w,
    y: lineRect.y,
    noteH: lineRect.noteH,
    hitPadY: lineRect.hitPadY,
    lineRect,
    handleW,
  };
}

// ============================================================================
// 4. Voicing, Drum Velocity, Track Naming & Movement Mapping Helpers
// ============================================================================

/** Legacy `qL`: clamps a numeric value into `[0, 1]`. */
export function clampUnit01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Legacy `nl`: enforces minimum note duration of `0.125` step units. */
export function clampMinDurationUnits(value: number): number {
  return Math.max(0.125, Number.isFinite(value) ? value : 0.125);
}

/** Legacy `A7`: cycles compact drum step velocity (`0 -> 0.62 -> 0.86 -> 1 -> 0`). */
export function cycleDrumVelocity(velocity: number): number {
  return velocity <= 0 ? 0.62 : velocity < 0.8 ? 0.86 : velocity < 0.97 ? 1 : 0;
}

/** Legacy `GL`: counts total active (`> 0`) drum steps across all lanes. */
export function countActiveDrumSteps(pattern: DrumPatternCountLike): number {
  return pattern.laneOrder.reduce(
    (sum, lane) => sum + (pattern.laneSteps[lane] ?? []).filter((v) => v > 0).length,
    0
  );
}

/** Legacy `Lp`: canonical human-readable display label for instrument lanes. */
export function resolveTrackDisplayLabel(trackId: string, index = 0): string {
  return trackId === 'bass'
    ? 'Instrument 1'
    : trackId === 'companion'
      ? 'Instrument 2'
      : trackId === 'aux'
        ? 'Instrument 3'
        : trackId === 'texture'
          ? 'Instrument 4'
          : `Instrument ${index + 1}`;
}

/** Legacy `QL`: returns pitch-line degree offsets for a chord voicing preset. */
export function getChordVoicingIntervals(voicing: string): number[] {
  return voicing === 'quartal'
    ? [0, 3, 6]
    : voicing === 'cluster'
      ? [0, 1, 2, 4]
      : voicing === 'open5'
        ? [0, 4, 8]
        : [0, 2, 4];
}

/** Legacy `M7`: builds clamped chord preview slots with optional strum delay. */
export function buildChordPreviewSlots(
  state: { pitchLines?: readonly unknown[]; pitchSteps: readonly unknown[] },
  req: ChordPreviewRequest
): ChordPreviewSlot[] {
  const strum = Math.max(0, Math.round(req.strumUnits ?? 0));
  const maxChan = resolvePitchLineCount(state) - 1;
  return getChordVoicingIntervals(req.voicing)
    .map((offset, idx) => {
      const ch = Math.min(maxChan, req.rootChannelIndex + offset);
      return ch < 0
        ? null
        : {
            trackId: req.trackId,
            channelIndex: ch,
            startUnit: req.startUnit + idx * strum,
            durationUnits: req.durationUnits,
          };
    })
    .filter((slot): slot is ChordPreviewSlot => !!slot);
}

/** Legacy `C7`: restricts movement-session tuning modes to supported Melodic tunings. */
export function normalizeMovementTuningMode(
  mode: string
): '12edo' | '19edo' | '22edo' | 'ji' | 'bp' {
  return mode === '12edo' || mode === '19edo' || mode === '22edo' || mode === 'ji' || mode === 'bp'
    ? mode
    : 'ji';
}

/** Legacy `k7`: routes a movement event kind to its target melodic track lane. */
export function mapMovementEventToTrackId(kind: string): 'bass' | 'companion' | 'aux' {
  return kind === 'step' || kind === 'land' || kind === 'checkpoint' || kind === 'fall'
    ? 'bass'
    : kind === 'jump' || kind === 'coin' || kind === 'motion' || kind === 'turn' || kind === 'mode_shift'
      ? 'companion'
      : 'aux';
}

/** Legacy `P7`: maps movement event energy and airborne state into `[0.25, 1]`. */
export function computeMovementEventVelocity(ev: MovementEventLike): number {
  return Math.max(0.25, Math.min(1, 0.42 + ev.energy * 0.5 + (ev.airborne ? 0.08 : 0)));
}

/** Legacy `I7`: maps movement event kind and energy into `[1, 8]` step units. */
export function computeMovementEventDurationUnits(ev: MovementEventLike): number {
  const isGate =
    ev.kind === 'checkpoint' ||
    ev.kind === 'gate_unlock' ||
    ev.kind === 'sync_gate' ||
    ev.kind === 'phase_gate' ||
    ev.kind === 'tuning_crystal';
  const isShort = ev.kind === 'step' || ev.kind === 'turn' || ev.kind === 'coin';
  const base = isGate ? 5 : ev.airborne ? 3 : isShort ? 1.5 : 2.5;
  return Math.max(1, Math.min(8, base + ev.energy * 2.5));
}

/** Legacy `ox`: maps a semitone offset in `[-24, +36]` onto a descending pitch-line channel index. */
export function mapSemitoneToPitchChannelIndex(lineCount: number, semitone: number): number {
  if (lineCount <= 1) return 0;
  const norm = Math.max(0, Math.min(1, (semitone + 24) / 60));
  return Math.max(0, Math.min(lineCount - 1, Math.round((1 - norm) * (lineCount - 1))));
}

// ============================================================================
// 5. Sample Playback Settings, Anchor Rate & Audible Budget (ML-SAMPLE-REV01)
// ============================================================================

/** Legacy `__xenNormalizeSpeedPitchAnchor`: clamps speed/pitch anchor rate into `[0.25, 4]`. */
export function normalizeSpeedPitchAnchor(raw: unknown): number {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 0.25 && raw <= 4 ? raw : 1;
}

/** Legacy `__xenAnchorSliderToRate`: maps slider position `0..1000` exponentially to `0.25..4`. */
export function anchorSliderToRate(pos: number): number {
  return Math.pow(2, (Math.max(0, Math.min(1000, Number(pos) || 0)) - 500) / 250);
}

/** Legacy `__xenAnchorRateToSlider`: inverse mapping from rate `0.25..4` to slider `0..1000`. */
export function anchorRateToSlider(rate: number): number {
  return Math.round(500 + 250 * Math.log2(normalizeSpeedPitchAnchor(rate)));
}

/** Legacy `__mlNormalizeSamplePlaybackSettings`: normalizes schema v2 sample playback settings. */
export function normalizeSamplePlaybackSettings(value: unknown): SamplePlaybackSettings {
  const o =
    value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  const numeric = o.maxAudibleSec;
  return {
    schemaVersion: 2,
    pitchMode:
      o.pitchMode === 'granular' ? 'granular' : o.pitchMode === 'vb-tape' ? 'vb-tape' : 'legacy',
    speedPitchAnchor: normalizeSpeedPitchAnchor(o.speedPitchAnchor),
    maxAudibleSec:
      numeric === null || numeric === undefined
        ? null
        : typeof numeric === 'number' && Number.isFinite(numeric) && numeric >= 0.05 && numeric <= 5
          ? numeric
          : 5,
    tailEdgeHardness:
      typeof o.tailEdgeHardness === 'number' && Number.isFinite(o.tailEdgeHardness)
        ? Math.round(Math.max(0, Math.min(100, o.tailEdgeHardness)))
        : 50,
  };
}

/** Legacy `__xenSampleTailFadeSec`: computes sample tail fade from hardness (Soft 50 ms .. Hard 1 ms). */
export function computeSampleTailFadeSec(durationSec: number, hardness: number): number {
  const h = Number.isFinite(hardness) ? Math.max(0, Math.min(100, hardness)) : 50;
  return Math.min(
    Math.max(0.0005, durationSec * 0.45),
    Math.max(0.001, (50 - (49 * h) / 100) / 1000)
  );
}

/** Legacy `__xenSampleLengthSliderToSec`: logarithmic `0..1000 -> 0.05..5.0 s`. */
export function sampleLengthSliderToSec(position: number): number {
  const t = Math.max(0, Math.min(1000, Number(position) || 0)) / 1000;
  return Math.round(0.05 * Math.pow(100, t) * 1000) / 1000;
}

/** Legacy `__xenSampleSecToLengthSlider`: inverse logarithmic `0.05..5.0 s -> 0..1000`. */
export function sampleSecToLengthSlider(seconds: number): number {
  const s = Math.max(0.05, Math.min(5, Number(seconds) || 1));
  return Math.round((Math.log(s / 0.05) / Math.log(100)) * 1000);
}

/** Legacy `__mlSampleAudibleBudget`: computes capped vs uncapped sample audible end offset. */
export function computeSampleAudibleBudget({
  nominalSec,
  fadeOutSec,
  extraSec,
  maxAudibleSec,
}: SampleAudibleBudgetInput): SampleAudibleBudgetResult {
  const nominal = Math.max(0.001, nominalSec);
  const fade = Math.max(0, fadeOutSec);
  const extra = Math.max(0, extraSec);
  if (
    maxAudibleSec === null ||
    maxAudibleSec === undefined ||
    nominal + fade + extra <= maxAudibleSec
  ) {
    return {
      nominalSec: nominal,
      fadeOutSec: fade,
      endOffsetSec: nominal + fade + extra,
      capped: false,
    };
  }
  const limited = Math.max(0.001, Math.min(nominal, maxAudibleSec));
  return { nominalSec: limited, fadeOutSec: 0, endOffsetSec: limited, capped: true };
}
