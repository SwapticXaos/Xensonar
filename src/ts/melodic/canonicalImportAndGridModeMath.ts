/**
 * Canonical Room — Pure Import, Sample Rack Geometry, Input Parsing & Grid Mode Math
 *
 * Extracted from `src/rooms/02_canonical_import_and_compose_dialogs.js`.
 * Zero DOM, zero WebAudio, zero `any`.
 */

import type { PitchLineLike } from '../runtime/melodicLoopDomain';

export interface AnchoredMenuGeometryInput {
  readonly anchorX: number;
  readonly anchorY: number;
  readonly menuWidth: number;
  readonly menuHeight: number;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly margin?: number;
}

export interface AnchoredMenuPosition {
  readonly left: number;
  readonly top: number;
}

export interface SampleEnvelopeMetadata {
  readonly fixedTarget: 'dynamic-fade' | 'pitch-elastic';
  readonly title: string;
  readonly description: string;
  readonly statusDescription: string;
}

export interface SampleTimingLike {
  readonly durationSec: number;
  readonly playbackDurationSec?: number | null;
  readonly tempoPitchLinked?: boolean;
}

export interface BoxRectLike {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

export interface ComposePatchbayLayout {
  readonly safe: boolean;
  readonly viewBox: string;
  readonly trunkPath: string;
  readonly presetPath: string;
  readonly sockets: readonly [readonly [number, number], readonly [number, number], readonly [number, number]];
}

export interface GridModeOptionLike {
  readonly value: string;
  readonly label?: string;
}

export function clampNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/**
 * Computes viewport-clamped floating context menu coordinates, preferring below the anchor,
 * falling back above it, and centering vertically if neither side has enough room.
 */
export function computeAnchoredMenuPosition({
  anchorX,
  anchorY,
  menuWidth,
  menuHeight,
  viewportWidth,
  viewportHeight,
  margin = 16,
}: AnchoredMenuGeometryInput): AnchoredMenuPosition {
  const safeW = Math.max(viewportWidth, margin * 2 + 1);
  const safeH = Math.max(viewportHeight, margin * 2 + 1);
  const clampedW = Math.max(1, Math.min(menuWidth, safeW - margin * 2));
  const clampedH = Math.max(1, Math.min(menuHeight, safeH - margin * 2));
  const left = clampNumber(anchorX, margin, Math.max(margin, safeW - clampedW - margin));
  const spaceBelow = safeH - anchorY - margin;
  const spaceAbove = anchorY - margin;
  const maxTop = Math.max(margin, safeH - clampedH - margin);
  if (clampedH <= spaceBelow) {
    return { left, top: clampNumber(anchorY, margin, maxTop) };
  }
  if (clampedH <= spaceAbove) {
    return { left, top: clampNumber(anchorY - clampedH, margin, maxTop) };
  }
  return { left, top: clampNumber(anchorY - clampedH / 2, margin, maxTop) };
}

/**
 * Default context menu coordinates for a given viewport size (or SSR fallback).
 */
export function computeDefaultMenuPosition(
  innerWidth: number | null,
  innerHeight: number | null
): { readonly x: number; readonly y: number } {
  if (innerWidth == null || innerHeight == null) return { x: 260, y: 120 };
  return {
    x: Math.max(80, Math.round(innerWidth * 0.5 - 180)),
    y: Math.max(80, Math.round(innerHeight * 0.18)),
  };
}

/**
 * Normalizes localized decimal strings (trims whitespace and turns decimal commas into dots).
 */
export function normalizeDecimalInput(raw: string): string {
  return raw.trim().replace(',', '.');
}

/**
 * Parses a positive number input: returns `null` when blank, the finite positive value when valid,
 * or `undefined` when non-empty but invalid.
 */
export function parsePositiveNumberOrNull(raw: string): number | null | undefined {
  const trimmed = normalizeDecimalInput(raw);
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num > 0 ? num : undefined;
}

/**
 * Parses a sample playback duration in seconds (> 0.01 s), returning `null` if invalid.
 */
export function parseSampleDurationSec(raw: string): number | null {
  const num = Number(normalizeDecimalInput(raw));
  return Number.isFinite(num) && num > 0.01 ? num : null;
}

/**
 * Returns fixed editor copy and target identifiers for sample-attached volume or pitch envelopes.
 */
export function describeSampleEnvelopeKind(kind: string): SampleEnvelopeMetadata {
  if (kind === 'volume') {
    return {
      fixedTarget: 'dynamic-fade',
      title: 'Sample Envelope \u00B7 Volume',
      description:
        'This curve is attached directly to the sample and therefore behaves the same in every project as long as this exact sample is used.',
      statusDescription:
        'The volume envelope multiplies with any block-specific volume fields. Outside the active regions, the sample remains unchanged.',
    };
  }
  return {
    fixedTarget: 'pitch-elastic',
    title: 'Sample Envelope \u00B7 Pitch',
    description:
      'This pitch envelope is attached directly to the sample. It is useful for reusable glissandi, vibrato, or characteristic pitch movements of the sound body itself.',
    statusDescription:
      "The pitch envelope is added to any block-specific pitch fields. This keeps the sample's library character separate from project-specific added gestures.",
  };
}

/**
 * Effective playback duration of a melodic sample in seconds (clamped >= 0.02 s).
 */
export function getSamplePlaybackDurationSec(sample: SampleTimingLike): number {
  return Math.max(0.02, sample.playbackDurationSec ?? sample.durationSec);
}

/**
 * Short tempo-mode label for sample metadata tooltips and context menus.
 */
export function formatSampleTempoSummary(sample: SampleTimingLike): string {
  return sample.tempoPitchLinked
    ? 'Pitch/tempo linked'
    : `Free tempo \u00B7 ${getSamplePlaybackDurationSec(sample).toFixed(2)} s`;
}

/**
 * One-line sample metadata summary combining caller-formatted pitch label and duration/tempo.
 */
export function formatSampleMetaLine(sample: SampleTimingLike, pitchLabel: string): string {
  const freePart = sample.tempoPitchLinked
    ? ''
    : ` \u00B7 tempo free ${getSamplePlaybackDurationSec(sample).toFixed(2)} s`;
  return `${pitchLabel} \u00B7 ${sample.durationSec.toFixed(2)} s${freePart}`;
}

/**
 * Formatted two-decimal playback duration string for sample editor draft inputs.
 */
export function formatSampleDurationInput(sample: SampleTimingLike): string {
  return getSamplePlaybackDurationSec(sample).toFixed(2);
}

/**
 * Computes the seven mirrored SVG light-ray paths connecting the Sample Database trigger
 * button to the expanded sample rack panel.
 */
export function computeSampleRackRays(
  buttonRect: BoxRectLike,
  rackRect: BoxRectLike,
  viewportWidth: number
): string[] {
  if (
    viewportWidth < 600 ||
    buttonRect.width < 2 ||
    rackRect.width < 2 ||
    rackRect.top <= buttonRect.bottom + 6
  ) {
    return [];
  }
  const origin = buttonRect.left + buttonRect.width / 2;
  const target = Math.max(rackRect.left + 32, Math.min(rackRect.right - 32, origin));
  const y0 = buttonRect.bottom + 2;
  const y1 = rackRect.top + 1;
  const fanStep = Math.min(31, Math.max(9, (rackRect.width - 70) / 6));
  const originStep = Math.min(16, buttonRect.width / 8);
  const offsets = [-3, -2, -1, 0, 1, 2, 3];
  return offsets.map(
    (i) =>
      `M ${(origin + i * originStep).toFixed(1)} ${y0.toFixed(1)} L ${(target + i * fanStep).toFixed(1)} ${y1.toFixed(1)}`
  );
}

/**
 * Computes the diagonal cross-patchbay SVG wire paths and socket coordinates between
 * Upload, Presets, and Compose ports; reports `safe: false` when controls wrap or collide.
 */
export function computeComposePatchbayGeometry(
  frameRect: BoxRectLike,
  uploadRect: BoxRectLike,
  presetRect: BoxRectLike,
  composeRect: BoxRectLike
): ComposePatchbayLayout | null {
  const ux = uploadRect.right - frameRect.left;
  const uy = (uploadRect.top + uploadRect.bottom) / 2 - frameRect.top;
  const px = presetRect.left - frameRect.left;
  const py = (presetRect.top + presetRect.bottom) / 2 - frameRect.top;
  const cx = composeRect.left - frameRect.left;
  const cy = (composeRect.top + composeRect.bottom) / 2 - frameRect.top;
  const gap = Math.min(px, cx) - ux;
  const half = (cy - py) / 2;
  const jy = (py + cy) / 2;
  const safe =
    gap >= 38 &&
    half >= 11 &&
    jy > uy + 5 &&
    uy >= py - 12 &&
    uy <= py + 14 &&
    uploadRect.width > 15 &&
    presetRect.width > 15 &&
    composeRect.width > 15;
  if (!safe) return null;
  const crossX = ux + gap * 0.6;
  const rightRun = gap * 0.28;
  const steepness = half / rightRun;
  const leftX = crossX - (jy - uy) / steepness;
  const topX = crossX + (jy - py) / steepness;
  const lowX = crossX + (cy - jy) / steepness;
  if (leftX < ux + 3 || Math.max(topX, lowX) > Math.min(px, cx) - 2) return null;
  return {
    safe: true,
    viewBox: `0 0 ${frameRect.width} ${frameRect.height}`,
    trunkPath: `M ${ux} ${uy} H ${leftX} L ${crossX} ${jy} L ${lowX} ${cy} H ${cx}`,
    presetPath: `M ${crossX} ${jy} L ${topX} ${py} H ${px}`,
    sockets: [
      [ux, uy],
      [px, py],
      [cx, cy],
    ],
  };
}

/**
 * Deduplicates grid mode options and restricts unknown tunings to `"chromatic"`.
 */
export function filterGridModeOptions<T extends GridModeOptionLike>(
  modes: readonly T[],
  isKnownTuning: boolean
): T[] {
  const seen = new Set<string>();
  return modes.filter((mode) => {
    if (seen.has(mode.value) || (!isKnownTuning && mode.value !== 'chromatic')) return false;
    seen.add(mode.value);
    return true;
  });
}

/**
 * Maps a pitch line's `presetIndex` (or fallback array index) into a canonical scale degree `[0, count)`.
 */
export function resolveGridLineDegree(
  line: PitchLineLike,
  index: number,
  tuningStepCount: number
): number {
  const count = Math.max(1, tuningStepCount);
  const preset =
    typeof line.presetIndex === 'number' && Number.isFinite(line.presetIndex)
      ? line.presetIndex
      : index;
  return ((Math.round(preset) % count) + count) % count;
}

/**
 * Identifies the active named grid mode whose mute mask matches every pitch line, or `"custom"`.
 */
export function detectActiveGridMode(
  pitchLines: readonly PitchLineLike[],
  options: readonly GridModeOptionLike[],
  tuningStepCount: number,
  getMutedDegrees: (modeValue: string) => readonly number[]
): string {
  for (const mode of options) {
    const muted = new Set<number>(getMutedDegrees(mode.value));
    if (
      pitchLines.every(
        (line, index) => !!line.muted === muted.has(resolveGridLineDegree(line, index, tuningStepCount))
      )
    ) {
      return mode.value;
    }
  }
  return 'custom';
}

/**
 * Returns a new pitchLines array with `muted` flags set according to a mode's muted-degree list.
 */
export function applyGridModeToPitchLines<T extends PitchLineLike>(
  pitchLines: readonly T[],
  mutedDegrees: readonly number[],
  tuningStepCount: number
): T[] {
  const muted = new Set<number>(mutedDegrees);
  return pitchLines.map((line, index) => ({
    ...line,
    muted: muted.has(resolveGridLineDegree(line, index, tuningStepCount)),
  }));
}
