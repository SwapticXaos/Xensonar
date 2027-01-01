/* Pure melodic composer timeline, viewport, duration & note pitch/timing math.
 * Extracted from src/forge_and_melodic/03_timeline_and_transport_ui.js.
 * Zero DOM, zero WebAudio, zero `any`. */

export interface ComposerZoomAndScroll {
  readonly zoom: number;
  readonly scrollX: number;
}

export interface DrumViewportRange {
  readonly startRatio: number;
  readonly endRatio: number;
}

export interface DrumViewportRangeInput {
  readonly startRatio?: number;
  readonly endRatio?: number;
}

export interface ComposerTimingLike {
  readonly stepsPerBar: number;
  readonly bars: number;
  readonly beatsPerBar?: number;
}

export interface RenderDurationRequestLike {
  readonly composer: {
    readonly bars?: number;
    readonly beatsPerBar?: number;
  };
  readonly bpm: number;
  readonly noteId?: string | null;
  readonly trackIds: readonly string[];
  readonly bars?: number;
  readonly drumCycleBars?: number;
  readonly drumPattern?: unknown;
  readonly drumKit?: unknown;
  readonly customDrumPattern?: {
    readonly useCustom?: boolean;
    readonly bars?: number;
  } | null;
}

export interface NotePitchLineInput {
  readonly lineId?: string | null;
  readonly channelIndex?: number;
  readonly stepId?: string | null;
}

export interface NoteTimingInput {
  readonly startBeat?: number;
  readonly endBeat?: number;
  readonly startUnit?: number;
  readonly startStep?: number;
  readonly durationUnits?: number;
  readonly lengthSteps?: number;
  readonly fadeInUnits?: number;
  readonly fadeInSteps?: number;
  readonly fadeOutUnits?: number;
  readonly fadeOutSteps?: number;
  readonly carrierRelativeSemitones?: number;
}

export interface PitchLineLike {
  readonly hz?: number;
  readonly offsetCents?: number;
}

export interface PitchStepLike {
  readonly ratio?: number;
  readonly offsetCents?: number;
}

export interface ComposerPitchSpaceLike {
  readonly baseHz?: number;
  readonly repetitionModel?: string | null;
  readonly pitchLines?: readonly PitchLineLike[] | null;
  readonly pitchSteps: readonly PitchStepLike[];
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function joinNonEmptyLabels(
  parts: ReadonlyArray<string | null | undefined>,
): string {
  const out: string[] = [];
  for (let i = 0; i < parts.length; i += 1) {
    const trimmed = parts[i]?.trim();
    if (trimmed) out.push(trimmed);
  }
  return out.join(' · ');
}

export function computeComposerZoomAndScroll(
  totalUnits: number,
  targetStart: number,
  targetSpan: number,
): ComposerZoomAndScroll {
  const minSpan = Math.min(totalUnits, 8);
  const span = Math.max(minSpan, Math.min(totalUnits, targetSpan));
  const maxStart = Math.max(0, totalUnits - span);
  const start = Math.max(0, Math.min(maxStart, targetStart));
  const zoom = Math.min(12, Math.max(1, totalUnits / Math.max(minSpan || 1, span)));
  const scrollX = maxStart > 0 ? clamp01(start / maxStart) : 0;
  return { zoom, scrollX };
}

export function computeMinDrumViewportSpan(stepCount: number): number {
  return Math.max(0.035, Math.min(1, 10 / Math.max(1, stepCount)));
}

export function clampDrumViewportRange(
  range: DrumViewportRangeInput | null | undefined,
  stepCount: number,
): DrumViewportRange {
  const minSpan = computeMinDrumViewportSpan(stepCount);
  if (!range) return { startRatio: 0, endRatio: 1 };
  let start = clamp01(Number.isFinite(range.startRatio) ? (range.startRatio as number) : 0);
  let end = clamp01(Number.isFinite(range.endRatio) ? (range.endRatio as number) : 1);
  if (end - start < minSpan) {
    const mid = (start + end) * 0.5;
    start = mid - minSpan * 0.5;
    end = mid + minSpan * 0.5;
  }
  if (start < 0) {
    end = Math.min(1, end - start);
    start = 0;
  }
  if (end > 1) {
    start = Math.max(0, start - (end - 1));
    end = 1;
  }
  if (end - start < minSpan) {
    end = Math.min(1, start + minSpan);
    start = Math.max(0, end - minSpan);
  }
  return { startRatio: start, endRatio: end };
}

export function computeCompositionTotalUnits(composer: Pick<ComposerTimingLike, 'stepsPerBar' | 'bars'>): number {
  return Math.max(1, composer.stepsPerBar * Math.max(1, composer.bars));
}

export function computeUnitsPerBeat(composer: Pick<ComposerTimingLike, 'stepsPerBar' | 'beatsPerBar'>): number {
  return Math.max(0.25, Math.max(1, composer.stepsPerBar) / Math.max(1, composer.beatsPerBar || 4));
}

export function computeRepetitionFactor(repetitionModel?: string | null): number {
  return repetitionModel === 'tritave' ? 3 : 2;
}

export function computeBarDurationSec(beatsPerBar: number | undefined, bpm: number): number {
  return (Math.max(1, beatsPerBar || 4) * 60) / Math.max(40, bpm);
}

export function computeMelodyDurationSec(
  bars: number | undefined,
  beatsPerBar: number | undefined,
  bpm: number,
): number {
  return Math.max(0.25, Math.max(1, bars || 1) * computeBarDurationSec(beatsPerBar, bpm));
}

export function hasActiveDrums(
  req: Pick<RenderDurationRequestLike, 'customDrumPattern' | 'drumPattern' | 'drumKit'>,
): boolean {
  return !!(req.customDrumPattern?.useCustom || (req.drumPattern && req.drumKit));
}

export function computeDrumCycleBars(
  req: Pick<RenderDurationRequestLike, 'customDrumPattern' | 'drumCycleBars' | 'bars' | 'composer'>,
): number {
  return req.customDrumPattern?.bars
    ? Math.max(1, req.customDrumPattern.bars)
    : Math.max(1, req.drumCycleBars || req.bars || req.composer.bars || 1);
}

export function computeDrumLoopDurationSec(req: RenderDurationRequestLike): number {
  return hasActiveDrums(req)
    ? Math.max(0.25, computeDrumCycleBars(req) * computeBarDurationSec(req.composer.beatsPerBar, req.bpm))
    : 0;
}

export function computeRenderTotalDurationSec(req: RenderDurationRequestLike): number {
  const melodySec =
    req.noteId || req.trackIds.length
      ? computeMelodyDurationSec(req.composer.bars, req.composer.beatsPerBar, req.bpm)
      : 0;
  const drumSec = computeDrumLoopDurationSec(req);
  const baseSec = Math.max(
    0.25,
    Math.max(1, req.bars || req.composer.bars || 1) *
      computeBarDurationSec(req.composer.beatsPerBar, req.bpm),
  );
  return Math.max(melodySec, drumSec, baseSec);
}

export function resolveNotePitchLineIndex(
  pitchCount: number,
  note: NotePitchLineInput,
): number {
  const maxIdx = pitchCount - 1;
  if (typeof note.lineId === 'string') {
    const match = /line-(\d+)/.exec(note.lineId);
    if (match) return Math.max(0, Math.min(maxIdx, Number(match[1])));
  }
  if (Number.isFinite(note.channelIndex)) {
    return Math.max(0, Math.min(maxIdx, note.channelIndex as number));
  }
  const stepMatch = typeof note.stepId === 'string' ? /step-(\d+)/.exec(note.stepId) : null;
  const stepIdx = stepMatch ? Number(stepMatch[1]) : 0;
  return Math.max(0, Math.min(maxIdx, stepIdx));
}

export function resolveNoteStartUnits(unitsPerBeat: number, note: NoteTimingInput): number {
  if (Number.isFinite(note.startBeat)) {
    return Math.max(0, Number(note.startBeat)) * unitsPerBeat;
  }
  if (Number.isFinite(note.startUnit)) {
    return Math.max(0, note.startUnit as number);
  }
  return Math.max(0, note.startStep ?? 0);
}

export function resolveNoteDurationUnits(unitsPerBeat: number, note: NoteTimingInput): number {
  const floor = Number.isFinite(note.carrierRelativeSemitones) ? 1e-9 : 0.125;
  if (Number.isFinite(note.startBeat) && Number.isFinite(note.endBeat)) {
    return Math.max(floor, (Number(note.endBeat) - Number(note.startBeat)) * unitsPerBeat);
  }
  if (Number.isFinite(note.durationUnits)) {
    return Math.max(floor, note.durationUnits as number);
  }
  return Math.max(floor, note.lengthSteps ?? 1);
}

export function resolveNoteFadeInUnits(note: NoteTimingInput): number {
  return Number.isFinite(note.fadeInUnits)
    ? Math.max(0, note.fadeInUnits as number)
    : Math.max(0, note.fadeInSteps ?? 0);
}

export function resolveNoteFadeOutUnits(note: NoteTimingInput): number {
  return Number.isFinite(note.fadeOutUnits)
    ? Math.max(0, note.fadeOutUnits as number)
    : Math.max(0, note.fadeOutSteps ?? 0);
}

export function computeNoteFrequencyHz(
  composer: ComposerPitchSpaceLike,
  note: NotePitchLineInput & Pick<NoteTimingInput, 'carrierRelativeSemitones'>,
  octaveBias: number,
  globalOctaveOffset: number,
): number {
  const pitchCount = composer.pitchLines?.length || composer.pitchSteps.length;
  const lineIdx = resolveNotePitchLineIndex(pitchCount, note);
  const line = composer.pitchLines?.[lineIdx];
  const step = composer.pitchSteps[lineIdx] ?? composer.pitchSteps[0];
  const baseHz = Math.max(
    30,
    Math.min(1200, Number.isFinite(composer.baseHz) ? (composer.baseHz as number) : 220),
  );
  const rawHz = line?.hz ?? baseHz * (step?.ratio ?? 1);
  const offsetOct = (line?.offsetCents ?? step?.offsetCents ?? 0) / 1200;
  const totalOctShift = globalOctaveOffset + octaveBias;
  const relSemis = Number.isFinite(note.carrierRelativeSemitones)
    ? (note.carrierRelativeSemitones as number) / 12
    : 0;
  return (
    rawHz *
    Math.pow(computeRepetitionFactor(composer.repetitionModel), totalOctShift) *
    Math.pow(2, offsetOct + relSemis)
  );
}
