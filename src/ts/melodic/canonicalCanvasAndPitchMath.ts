/**
 * Pure, DOM-free Canonical Melodic Room Pitch, Color, Envelope, Drag-Match,
 * Peak Extraction, Drum Randomization, Overview Viewport & Pending-Figure Math.
 *
 * Compiled into `js-018-xen-room-canonical` (`__XenTs_canonicalCanvasAndPitchMath`).
 * Preserves exact behavioral parity with:
 *   - `src/rooms/04b_canonical_pitch_and_fragment_panels.js`
 *   - `src/rooms/05b_canonical_melodic_canvas_and_editor.js`
 *   - `src/rooms/06_canonical_room_controller.js`
 */

export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

export interface PitchLineLike {
  hz?: number;
  offsetCents?: number;
}

export interface PitchStepLike {
  ratio?: number;
  offsetCents?: number;
}

export interface PitchComposerLike {
  baseHz?: number;
  repetitionModel?: string;
  pitchLines?: readonly (PitchLineLike | null | undefined)[];
  pitchSteps: readonly (PitchStepLike | null | undefined)[];
}

export interface MaterialPitchNoteLike {
  materialPitchMode?: string;
  anchorHz?: number | null;
  pendingPitchAnchor?: boolean;
}

export interface MaterialPitchStatus {
  effectiveHz: number;
  sourceFixed: boolean;
  rawAnchorPosition: boolean;
}

export interface AudioPaintDetailLike {
  bpm?: number;
  bars?: number;
  prism?: unknown;
  carrierProjectId?: string;
  materialName?: string;
  machineId?: string;
}

export interface AudioPaintEntryLike {
  name?: string;
  audioPaintRepairDetail?: AudioPaintDetailLike | null;
  audioPaintDetail?: AudioPaintDetailLike | null;
}

export interface AudioPaintProjectLike {
  id: string;
  name: string;
  carrierIntegral?: {
    machineId?: string;
  } | null;
}

export interface AudioPaintProjectMatch<TProject extends AudioPaintProjectLike> {
  project: TProject;
  machineId: string | null;
  detail: AudioPaintDetailLike | null;
}

export interface RawMelodicImportInput {
  entryId?: string;
  anchorHz?: unknown;
  source?: string;
}

export interface RawMelodicImportNormalized {
  entryId: string;
  anchorHz: number;
  source: string;
}

export interface TimeGuideLike {
  beat: number;
  kind: string;
  muted?: boolean;
}

export interface SampleNotePreviewLike {
  peaks?: ArrayLike<number> | null;
  durationSec: number;
}

export interface SampleNoteEnvelopeNoteLike {
  sampleOffsetSec?: number | null;
  samplePlaybackDurationSec?: number | null;
  velocity?: number | null;
}

export interface SampleNoteEnvelopeInput {
  preview?: SampleNotePreviewLike | null;
  note: SampleNoteEnvelopeNoteLike;
  progress: number;
  fadeInRatio: number;
  fadeOutRatio: number;
}

export interface DragMatchNoteLike {
  id: string;
}

export interface DragPitchMatchResult {
  matchedNoteIds: Set<string>;
  matchedLineIndices: Set<number>;
  draggedIds: Set<string>;
}

export interface OverviewTimeDragLike {
  mode: string;
  pointerStartX: number;
  startUnit: number;
  endUnit: number;
  visibleUnits: number;
  totalUnits: number;
  rectWidth: number;
}

export interface OverviewPitchDragLike {
  mode: string;
  pointerStartY: number;
  startLine: number;
  endLine: number;
  visibleLines: number;
  totalLines: number;
  rectHeight: number;
}

export interface CarrierTransferLike {
  mode?: string;
  materialId?: string;
  projectId?: string;
  revision?: unknown;
}

export interface PendingTimeNoteLike {
  id: string;
  trackId: string;
  startUnit: number;
  durationUnits: number;
  pendingPitchAnchor?: boolean;
  pendingGroup?: string;
  carrierTransfer?: CarrierTransferLike | null;
}

export interface PendingTimeFigure {
  pointerClientX: number;
  pixelPerUnit: number;
  starts: Record<string, number>;
  minStart: number;
  maxEnd: number;
  trackId: string;
}

export interface PendingTimeGuideMarker {
  id: string;
  beat: number;
}

export interface PendingTimeComposerLike {
  bars: number;
  stepsPerBar?: number;
  beatsPerBar?: number;
  segmentCount?: number;
  timeGuideMarkers?: readonly PendingTimeGuideMarker[];
  notes: readonly PendingTimeNoteLike[];
}

export interface ScatteredPendingTimeShiftResult {
  shift: number;
  changed: number;
  bars: number;
  expandedTimeGuideMarkers: PendingTimeGuideMarker[] | null;
  updatedStarts: Record<string, number>;
}

const TRITAVE_CENTS = 1200 * Math.log2(3);

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/* ---- Color Conversions ---- */

export function hsvToHex(hsv: HsvColor): string {
  const h = ((hsv.h % 360) + 360) % 360;
  const c = hsv.v * hsv.s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = hsv.v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const toByte = (v: number): string =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

export function hexToHsv(hex: string): HsvColor {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return { h: 188, s: 0.85, v: 0.88 };
  const raw = match[1];
  const r = parseInt(raw.slice(0, 2), 16) / 255;
  const g = parseInt(raw.slice(2, 4), 16) / 255;
  const b = parseInt(raw.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta > 1e-4) {
    if (max === r) h = 60 * (((g - b) / delta) % 6);
    else if (max === g) h = 60 * ((b - r) / delta + 2);
    else h = 60 * ((r - g) / delta + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max <= 0 ? 0 : delta / max, v: max };
}

/* ---- Carrier & Audio-Paint Metadata ---- */

export function formatCarrierMachineName(machineId: string): string {
  switch (machineId) {
    case 'raw-darkpsy-oscillator':
      return 'Pure Dieter';
    case 'branch-a-line-traffic':
      return 'Antonia';
    case 'branch-b573-synth-window':
      return 'Bert';
    case 'branch-c-interval-body':
      return 'Cecilia';
    default:
      return machineId;
  }
}

export function normalizeAudioPaintPrefix(name: string | null | undefined): string {
  return String(name || '').split('·')[0]?.trim().toLowerCase() ?? '';
}

export function matchAudioPaintProject<TProject extends AudioPaintProjectLike>(
  entry: AudioPaintEntryLike,
  projects: readonly TProject[],
  validMachineIds: ReadonlySet<string>
): AudioPaintProjectMatch<TProject> | null {
  const detail = entry.audioPaintRepairDetail ?? entry.audioPaintDetail ?? null;
  const direct = detail?.carrierProjectId
    ? (projects.find((project) => project.id === detail.carrierProjectId) ?? null)
    : null;
  const prefix = normalizeAudioPaintPrefix(detail?.materialName ?? entry.name);
  const matched =
    direct ??
    projects
      .slice()
      .sort((a, b) => b.name.length - a.name.length)
      .find((project) => {
        const candidate = project.name.trim().toLowerCase();
        return candidate.length > 0 && (prefix === candidate || prefix.startsWith(candidate));
      }) ??
    null;
  if (!matched) return null;
  const validateMachine = (candidate: unknown): string | null => {
    const id = typeof candidate === 'string' ? candidate : '';
    return validMachineIds.has(id) ? id : null;
  };
  const machineId =
    validateMachine(detail?.machineId) ?? validateMachine(matched.carrierIntegral?.machineId);
  return { project: matched, machineId, detail };
}

export function normalizeRawMelodicImport(
  payload: RawMelodicImportInput | null | undefined
): RawMelodicImportNormalized | null {
  const entryId = payload?.entryId?.trim();
  if (!entryId) return null;
  const parsedHz = Number(payload?.anchorHz);
  return {
    entryId,
    anchorHz: Number.isFinite(parsedHz) && parsedHz > 0 ? parsedHz : 55,
    source: payload?.source ?? 'spectral-forge-raw-audio',
  };
}

export function formatExactHzText(hz: number): string {
  return Number.isFinite(hz) && hz > 0 ? String(Number(hz.toPrecision(13))) : '';
}

/* ---- Pitch Resolution & Guide Snapping ---- */

export function computeComposerNoteEffectiveHz(
  composer: PitchComposerLike,
  channelIndex: number,
  octaveShift: number
): number {
  const line = composer.pitchLines?.[channelIndex];
  const step = composer.pitchSteps[channelIndex] ?? composer.pitchSteps[0];
  const baseHz = Math.max(
    30,
    Math.min(1200, Number.isFinite(composer.baseHz) ? (composer.baseHz as number) : 220)
  );
  const lineHz = line?.hz ?? baseHz * (step?.ratio ?? 1);
  const offsetOctaves = (line?.offsetCents ?? step?.offsetCents ?? 0) / 1200;
  const repetition = composer.repetitionModel === 'tritave' ? 3 : 2;
  return Math.max(1, lineHz * Math.pow(repetition, octaveShift) * Math.pow(2, offsetOctaves));
}

export function resolveMaterialNotePitchStatus(
  composer: PitchComposerLike,
  note: MaterialPitchNoteLike,
  channelIndex: number,
  octaveShift: number,
  isMaterialNote: boolean
): MaterialPitchStatus | null {
  if (!isMaterialNote) return null;
  const effectiveHz = computeComposerNoteEffectiveHz(composer, channelIndex, octaveShift);
  const sourceFixed = note.materialPitchMode === 'source-fixed';
  const anchorHz = sourceFixed
    ? effectiveHz
    : Number.isFinite(note.anchorHz)
      ? Math.max(1, Number(note.anchorHz))
      : effectiveHz;
  const ratio = effectiveHz / Math.max(1, anchorHz);
  const centsError = sourceFixed
    ? Number.POSITIVE_INFINITY
    : Math.abs(1200 * Math.log2(Math.max(1e-6, ratio)));
  return {
    effectiveHz,
    sourceFixed,
    rawAnchorPosition: !sourceFixed && note.pendingPitchAnchor !== true && centsError <= 6,
  };
}

export function snapUnitToGuideMarkers(
  rawUnit: number,
  totalSteps: number,
  unitsPerBeat: number,
  cellWidth: number,
  guides: readonly TimeGuideLike[]
): number {
  let snapped = rawUnit;
  let bestDist = Infinity;
  const safeCellWidth = Math.max(1, cellWidth);
  for (const guide of guides) {
    if (guide.muted) continue;
    const unit = guide.beat * unitsPerBeat;
    const threshold = (guide.kind === 'bar' ? 14 : 10) / safeCellWidth;
    const dist = Math.abs(rawUnit - unit);
    if (dist <= threshold && dist < bestDist) {
      snapped = unit;
      bestDist = dist;
    }
  }
  return Math.max(0, Math.min(totalSteps, snapped));
}

/* ---- Sample Note Envelope, Peaks & Drag Pitch Matching ---- */

export function sampleNoteEnvelopeAmplitude(input: SampleNoteEnvelopeInput): number {
  const progress = clamp01(input.progress);
  let peakLevel = 0.72;
  const peaks = input.preview?.peaks;
  if (peaks && peaks.length) {
    const duration = Math.max(0.001, input.preview?.durationSec ?? 0.001);
    const rawOffset = input.note.sampleOffsetSec;
    const offset = Math.max(0, Math.min(duration, Number.isFinite(rawOffset ?? NaN) ? Number(rawOffset) : 0));
    const available = Math.max(0.001, duration - offset);
    const rawPlayDur = input.note.samplePlaybackDurationSec;
    const playDur = Number.isFinite(rawPlayDur ?? NaN) ? Math.max(0.001, Number(rawPlayDur)) : available;
    const span = Math.min(available, playDur);
    const normPos = clamp01((offset + progress * span) / duration);
    const index = Math.max(0, Math.min(peaks.length - 1, Math.round(normPos * Math.max(0, peaks.length - 1))));
    peakLevel = Math.pow(clamp01(peaks[index] ?? 0), 0.62);
  }
  const rawVel = input.note.velocity;
  const velocity = clamp01(Number.isFinite(rawVel ?? NaN) ? Number(rawVel) : 0.72);
  const fadeIn = input.fadeInRatio > 0 ? Math.min(1, progress / input.fadeInRatio) : 1;
  const fadeOut = input.fadeOutRatio > 0 ? Math.min(1, (1 - progress) / input.fadeOutRatio) : 1;
  return clamp01(peakLevel * velocity * fadeIn * fadeOut);
}

export function computeDragPitchMatches<TNote extends DragMatchNoteLike>(
  composerNotes: readonly TNote[],
  visibleNotes: readonly TNote[],
  draggedNoteIds: readonly string[] | null | undefined,
  repetitionModel: string | undefined,
  resolveHz: (note: TNote) => number,
  resolveChannel: (note: TNote) => number
): DragPitchMatchResult {
  const matchedNoteIds = new Set<string>();
  const matchedLineIndices = new Set<number>();
  const draggedIds = new Set<string>(Array.isArray(draggedNoteIds) ? draggedNoteIds : []);
  if (!draggedIds.size) return { matchedNoteIds, matchedLineIndices, draggedIds };

  const draggedHzs: number[] = [];
  for (const note of composerNotes) {
    if (!draggedIds.has(note.id)) continue;
    const hz = resolveHz(note);
    if (Number.isFinite(hz) && hz > 0) draggedHzs.push(hz);
  }
  if (!draggedHzs.length) return { matchedNoteIds, matchedLineIndices, draggedIds };

  const isTritave = repetitionModel === 'tritave';
  const tolCents = 12;
  const isMatch = (hzA: number, hzB: number): boolean => {
    if (!(hzA > 0 && hzB > 0)) return false;
    const diffCents = 1200 * Math.log2(hzB / hzA);
    const modOct = ((diffCents % 1200) + 1200) % 1200;
    if (Math.min(modOct, 1200 - modOct) <= tolCents) return true;
    if (isTritave) {
      const modTri = ((diffCents % TRITAVE_CENTS) + TRITAVE_CENTS) % TRITAVE_CENTS;
      if (Math.min(modTri, TRITAVE_CENTS - modTri) <= tolCents) return true;
    }
    return false;
  };

  for (const note of visibleNotes) {
    if (draggedIds.has(note.id)) continue;
    const hz = resolveHz(note);
    if (draggedHzs.some((dragHz) => isMatch(dragHz, hz))) {
      matchedNoteIds.add(note.id);
      const ch = resolveChannel(note);
      if (ch >= 0) matchedLineIndices.add(ch);
    }
  }
  return { matchedNoteIds, matchedLineIndices, draggedIds };
}

export function extractChannelPeaks(
  channels: readonly ArrayLike<number>[],
  length: number,
  bucketCount = 192
): Float32Array {
  const bins = Math.max(24, Math.min(512, Math.round(bucketCount)));
  const peaks = new Float32Array(bins);
  const channelCount = Math.max(1, channels.length);
  const frameCount = Math.max(1, length);
  const invChannels = 1 / channelCount;

  for (let i = 0; i < bins; i += 1) {
    const start = Math.floor((i / bins) * frameCount);
    const end = Math.max(start + 1, Math.min(frameCount, Math.floor(((i + 1) / bins) * frameCount)));
    let peak = 0;
    for (let sampleIdx = start; sampleIdx < end; sampleIdx += 1) {
      let sum = 0;
      for (let c = 0; c < channelCount; c += 1) {
        sum += Math.abs(channels[c]?.[sampleIdx] ?? 0);
      }
      const avg = sum * invChannels;
      if (avg > peak) peak = avg;
    }
    peaks[i] = clamp01(peak);
  }
  return peaks;
}

/* ---- History, Undo Domain & Drum Randomizer ---- */

export function pushBoundedHistory<T>(stack: readonly T[], entry: T, maxHistory: number): T[] {
  const next = [...stack, entry];
  if (next.length > maxHistory) next.shift();
  return next;
}

export function resolveActiveUndoDomain(state: {
  activeWorkspace: string;
  logicView: string;
}): 'loop-composer' | 'spectral' {
  return state.activeWorkspace === 'microtonal-logic' && state.logicView === 'melodic'
    ? 'loop-composer'
    : 'spectral';
}

export function randomizeDrumLaneSteps(
  laneOrder: readonly string[],
  laneSteps: Readonly<Record<string, readonly number[]>>,
  segmentsPerBar: number,
  rand: () => number = Math.random
): Record<string, number[]> {
  const next: Record<string, number[]> = {};
  for (const laneId of laneOrder) {
    const source = laneSteps[laneId] ?? [];
    next[laneId] = source.map((_, stepIndex) => {
      const stepInBar = stepIndex % segmentsPerBar;
      const ratio = segmentsPerBar > 1 ? stepInBar / segmentsPerBar : 0;
      const onDownbeat = ratio < 0.05 || Math.abs(ratio - 0.5) < 0.08;
      const onBackbeat = Math.min(Math.abs(ratio - 0.25), Math.abs(ratio - 0.75)) < 0.08;
      const probability =
        laneId === 'kick'
          ? onDownbeat
            ? 0.42
            : 0.12
          : laneId === 'snare'
            ? onBackbeat
              ? 0.5
              : 0.08
            : laneId === 'hatClosed'
              ? 0.36
              : laneId === 'hatOpen' || laneId === 'clap'
                ? 0.08
                : 0.14;
      if (rand() > probability) return 0;
      if (rand() > 0.74) return 1;
      return rand() > 0.45 ? 0.86 : 0.62;
    });
  }
  return next;
}

/* ---- Overview Viewport & Scattered Pending-Time Figure ---- */

export function computeComposerZoomScroll(
  totalSteps: number,
  currentZoom: number,
  factor: number,
  centerUnit: number
): { zoom: number; scrollX: number } {
  const zoom = Math.max(1, Math.min(12, currentZoom * factor));
  const visible = Math.max(8, Math.min(totalSteps, totalSteps / Math.max(1, zoom)));
  const maxScroll = Math.max(0, totalSteps - visible);
  const start = Math.max(0, Math.min(maxScroll, centerUnit - visible * 0.5));
  return { zoom, scrollX: maxScroll > 0 ? clamp01(start / maxScroll) : 0 };
}

export function computeOverviewTimeDrag(
  drag: OverviewTimeDragLike,
  clientX: number
): { startUnit: number; visibleUnits: number } {
  const deltaUnits = ((clientX - drag.pointerStartX) / Math.max(1, drag.rectWidth)) * drag.totalUnits;
  if (drag.mode === 'move') {
    return { startUnit: drag.startUnit + deltaUnits, visibleUnits: drag.visibleUnits };
  }
  if (drag.mode === 'resize-start') {
    const start = Math.max(0, Math.min(drag.endUnit - 8, drag.startUnit + deltaUnits));
    return { startUnit: start, visibleUnits: drag.endUnit - start };
  }
  const end = Math.max(drag.startUnit + 8, Math.min(drag.totalUnits, drag.endUnit + deltaUnits));
  return { startUnit: drag.startUnit, visibleUnits: end - drag.startUnit };
}

export function computeOverviewPitchDrag(
  drag: OverviewPitchDragLike,
  clientY: number
): { startLine: number; visibleLines: number } {
  const deltaLines = ((clientY - drag.pointerStartY) / Math.max(1, drag.rectHeight)) * drag.totalLines;
  if (drag.mode === 'move') {
    return { startLine: drag.startLine - deltaLines, visibleLines: drag.visibleLines };
  }
  if (drag.mode === 'resize-start') {
    const end = Math.max(drag.startLine + 8, Math.min(drag.totalLines, drag.endLine - deltaLines));
    return { startLine: drag.startLine, visibleLines: end - drag.startLine };
  }
  const start = Math.max(0, Math.min(drag.endLine - 8, drag.startLine - deltaLines));
  return { startLine: start, visibleLines: drag.endLine - start };
}

function buildPendingFigureBounds(
  notes: readonly PendingTimeNoteLike[],
  pointerClientX: number,
  pixelPerUnit: number,
  trackId: string
): PendingTimeFigure {
  const starts: Record<string, number> = Object.create(null);
  let minStart = Infinity;
  let maxEnd = -Infinity;
  for (const note of notes) {
    starts[note.id] = note.startUnit;
    if (note.startUnit < minStart) minStart = note.startUnit;
    const end = note.startUnit + note.durationUnits;
    if (end > maxEnd) maxEnd = end;
  }
  return { pointerClientX, pixelPerUnit, starts, minStart, maxEnd, trackId };
}

export function captureScatteredPendingTimeFigure(
  notes: readonly PendingTimeNoteLike[],
  selected: PendingTimeNoteLike | null | undefined,
  pointerClientX: number,
  pixelPerUnit: number
): PendingTimeFigure | null {
  if (
    selected?.pendingPitchAnchor &&
    selected.pendingGroup &&
    Number.isFinite(pixelPerUnit) &&
    pixelPerUnit > 0 &&
    Number.isFinite(pointerClientX)
  ) {
    const group = notes.filter(
      (n) =>
        n.pendingPitchAnchor === true &&
        n.pendingGroup === selected.pendingGroup &&
        Number.isFinite(n.startUnit) &&
        Number.isFinite(n.durationUnits) &&
        n.durationUnits > 0
    );
    if (!group.some((n) => n.id === selected.id)) return null;
    return buildPendingFigureBounds(group, pointerClientX, pixelPerUnit, selected.pendingGroup);
  }

  if (
    !selected?.pendingPitchAnchor ||
    selected.carrierTransfer?.mode !== 'scattered' ||
    !Number.isFinite(selected.startUnit) ||
    !Number.isFinite(selected.durationUnits) ||
    selected.durationUnits <= 0 ||
    !Number.isFinite(pixelPerUnit) ||
    pixelPerUnit <= 0 ||
    !Number.isFinite(pointerClientX)
  ) {
    return null;
  }

  const source = selected.carrierTransfer;
  const siblings = notes.filter(
    (note) =>
      note.pendingPitchAnchor === true &&
      note.trackId === selected.trackId &&
      note.carrierTransfer?.mode === 'scattered' &&
      note.carrierTransfer?.materialId === source.materialId &&
      note.carrierTransfer?.projectId === source.projectId &&
      note.carrierTransfer?.revision === source.revision &&
      Number.isFinite(note.startUnit) &&
      Number.isFinite(note.durationUnits) &&
      note.durationUnits > 0
  );
  if (!siblings.some((note) => note.id === selected.id)) return null;
  return buildPendingFigureBounds(siblings, pointerClientX, pixelPerUnit, selected.trackId);
}

export function computeScatteredPendingTimeShift<TMarker extends PendingTimeGuideMarker, N extends PendingTimeNoteLike>(
  composer: Omit<PendingTimeComposerLike, "notes"> & { notes: readonly N[] },
  figure: PendingTimeFigure | null | undefined,
  clientX: number,
  maxPatternBars: number,
  groupKeyOf: (note: N) => string | undefined,
  buildGuideMarkers: (bars: number, beatsPerBar: number, segmentCount: number) => TMarker[]
): {
  shift: number;
  changed: number;
  bars: number;
  expandedTimeGuideMarkers: TMarker[] | null;
  updatedStarts: Record<string, number>;
} | null {
  if (
    !figure ||
    !Number.isFinite(clientX) ||
    !Number.isFinite(figure.pixelPerUnit) ||
    figure.pixelPerUnit <= 0
  ) {
    return null;
  }
  const perBar = Math.max(1, composer.stepsPerBar || 16);
  const capUnits = maxPatternBars * perBar;
  const wanted = (clientX - figure.pointerClientX) / figure.pixelPerUnit;
  const offset = Math.max(-figure.minStart, Math.min(capUnits - figure.maxEnd, wanted));
  if (!Number.isFinite(offset)) return null;

  const end = figure.maxEnd + offset;
  const neededBars = Math.max(1, Math.min(maxPatternBars, Math.ceil((end - 1e-8) / perBar)));
  let bars = composer.bars;
  let expandedTimeGuideMarkers: TMarker[] | null = null;
  if (neededBars > composer.bars) {
    const oldBars = composer.bars;
    const beatsPerBar = Math.max(1, composer.beatsPerBar || 4);
    const oldEndBeat = oldBars * beatsPerBar;
    const segCount = Math.max(1, composer.segmentCount || 4);
    const existing: TMarker[] =
      Array.isArray(composer.timeGuideMarkers) && composer.timeGuideMarkers.length
        ? (composer.timeGuideMarkers as TMarker[])
        : buildGuideMarkers(oldBars, beatsPerBar, segCount);
    const existingIds = new Set(existing.map((marker) => marker.id));
    const appended = buildGuideMarkers(neededBars, beatsPerBar, segCount).filter(
      (marker) => marker.beat > oldEndBeat + 1e-8 && !existingIds.has(marker.id)
    );
    expandedTimeGuideMarkers = [...existing, ...appended];
    bars = neededBars;
  }

  const updatedStarts: Record<string, number> = Object.create(null);
  let changed = 0;
  for (const note of composer.notes) {
    if (
      !note.pendingPitchAnchor ||
      groupKeyOf(note) !== figure.trackId ||
      !Object.prototype.hasOwnProperty.call(figure.starts, note.id)
    ) {
      continue;
    }
    updatedStarts[note.id] = Math.max(0, figure.starts[note.id] + offset);
    changed += 1;
  }
  return { shift: offset, changed, bars, expandedTimeGuideMarkers, updatedStarts };
}
