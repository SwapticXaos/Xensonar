/**
 * Multitrack Room — Pure Viewport Rail, Snap, Automation, Clip Edit & Crossfade Math
 *
 * Extracted from `src/post-oct/032-xen-room-multitrack.js` and `src/post-oct/032b-xen-room-multitrack-ui-panels.js`.
 * Zero DOM, zero Canvas2D, zero WebAudio, zero `any`.
 */

export interface RailAxisView {
  readonly start: number;
  readonly visible: number;
  readonly total: number;
  readonly minVisible: number;
}

export interface RailViewportUpdate {
  readonly start: number;
  readonly visible: number;
}

export interface RailThumbPercent {
  readonly offsetPct: number;
  readonly sizePct: number;
}

export interface AutomationSpecLike {
  readonly min: number;
  readonly max: number;
  readonly log?: boolean;
}

export interface AutomationAxisMapper {
  yOf(value: number): number;
  vOf(y: number): number;
}

export interface AutomationPointLike {
  readonly b: number;
  readonly v: number;
}

export interface ClipSpanLike {
  readonly startBeat: number;
  readonly lenBeats: number;
}

export interface ClipGroupBounds {
  readonly a: number;
  readonly b: number;
}

export interface ClipWarpPatch {
  readonly stretch: number | undefined;
  readonly lenBeats: number;
  readonly inBeat: number;
  readonly repeats: undefined;
}

export interface SplittableClipBase {
  readonly id: string;
  readonly startBeat: number;
  readonly inBeat: number;
  readonly lenBeats: number;
  readonly fadeIn?: number;
  readonly fadeOut?: number;
}

export interface CrossfadeCandidate {
  readonly id: string;
  readonly startBeat: number;
  readonly lenBeats: number;
}

export interface CrossfadePatchEntry {
  fadeIn?: number;
  fadeInShape?: 'eq';
  fadeOut?: number;
  fadeOutShape?: 'eq';
}

export interface CrossfadeResult {
  readonly patches: Record<string, CrossfadePatchEntry>;
  readonly count: number;
  readonly capped: boolean;
}

export interface ClipLoudnessGainResult {
  readonly silent?: boolean;
  readonly gain?: number;
  readonly from?: number;
  readonly capped?: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Computes the normalized overview-rail view window for a vertical (tracks) or horizontal (beats) axis.
 */
export function computeRailAxisView(
  scrollPos: number,
  viewportSize: number,
  itemSize: number,
  totalItems: number
): RailAxisView {
  const total = Math.max(1, totalItems);
  const visible = Math.min(total, viewportSize / itemSize);
  const start = Math.min(Math.max(0, total - visible), scrollPos / itemSize);
  return { start, visible, total, minVisible: Math.min(1, total) };
}

/**
 * Converts a rail view window into `{ offsetPct, sizePct }` percentages (`0..100`).
 */
export function computeRailThumbPercent(view: Pick<RailAxisView, 'start' | 'visible' | 'total'>): RailThumbPercent {
  const offsetPct = (view.start / view.total) * 100;
  const sizePct = Math.min(100 - offsetPct, (view.visible / view.total) * 100);
  return { offsetPct, sizePct };
}

/**
 * Computes the next rail viewport for keyboard navigation (`Arrow*`, `Shift+Arrow*`, `+`/`-`, `Home`/`End`).
 * Returns `null` when the key is not handled (or `'fit'` for `Enter`).
 */
export function stepRailViewportByKey(
  view: RailAxisView,
  key: string,
  shiftKey: boolean,
  unit: number,
  axis: 'x' | 'y'
): RailViewportUpdate | 'fit' | null {
  const back = axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
  const fwd = axis === 'x' ? 'ArrowRight' : 'ArrowDown';
  if ((key === back || key === fwd) && !shiftKey) {
    return {
      start: clamp(view.start + (key === fwd ? unit : -unit), 0, Math.max(0, view.total - view.visible)),
      visible: view.visible,
    };
  }
  if (key === '+' || key === '=' || (shiftKey && key === back)) {
    const vis = Math.max(view.minVisible, view.visible / 1.25);
    return { start: view.start + (view.visible - vis) / 2, visible: vis };
  }
  if (key === '-' || key === '_' || (shiftKey && key === fwd)) {
    const vis = Math.min(view.total, view.visible * 1.25);
    return {
      start: clamp(view.start - (vis - view.visible) / 2, 0, Math.max(0, view.total - vis)),
      visible: vis,
    };
  }
  if (key === 'Home') return { start: 0, visible: view.visible };
  if (key === 'End') return { start: Math.max(0, view.total - view.visible), visible: view.visible };
  if (key === 'Enter') return 'fit';
  return null;
}

/**
 * Computes pointer-anchored exponential horizontal zoom from a wheel delta.
 */
export function computeWheelZoomViewport(
  view: RailAxisView,
  pointerFrac: number,
  deltaY: number
): RailViewportUpdate {
  const f = clamp(pointerFrac, 0, 1);
  const anchor = view.start + f * view.visible;
  const visible = clamp(view.visible * Math.exp(deltaY * 0.0015), view.minVisible, view.total);
  return {
    start: clamp(anchor - f * visible, 0, Math.max(0, view.total - visible)),
    visible,
  };
}

/**
 * Snaps a beat position to `1 / gridDiv` when snap is enabled, otherwise rounds to 1/1000 beat.
 */
export function snapMultitrackBeat(beat: number, snapOn: boolean, gridDiv: number): number {
  const step = 1 / gridDiv;
  return snapOn ? Math.round(beat / step) * step : Math.round(beat * 1000) / 1000;
}

/**
 * Applies grid snapping with an 8-pixel bar-line magnetic pull.
 */
export function magnetizeBeatToBar(
  beat: number,
  snapOn: boolean,
  gridDiv: number,
  beatsPerBar: number,
  ppb: number
): number {
  const snapped = snapMultitrackBeat(beat, snapOn, gridDiv);
  const bar = Math.round(beat / beatsPerBar) * beatsPerBar;
  return Math.abs(bar - beat) * ppb <= 8 ? Math.max(0, bar) : snapped;
}

/**
 * Creates a linear or logarithmic value <-> Y-pixel mapper for a Multitrack automation lane.
 */
export function createAutomationAxisMapper(
  spec: AutomationSpecLike,
  height: number,
  pad = 9
): AutomationAxisMapper {
  const lo = spec.log ? Math.log(spec.min) : spec.min;
  const hi = spec.log ? Math.log(spec.max) : spec.max;
  const usable = height - 2 * pad;
  return {
    yOf(value: number): number {
      const clamped = clamp(value, spec.min, spec.max);
      const scaled = spec.log ? Math.log(clamped) : clamped;
      return pad + (1 - (scaled - lo) / (hi - lo)) * usable;
    },
    vOf(y: number): number {
      const f = clamp(1 - (y - pad) / usable, 0, 1);
      const x = lo + f * (hi - lo);
      return clamp(spec.log ? Math.exp(x) : x, spec.min, spec.max);
    },
  };
}

/**
 * Finds the index of the nearest automation breakpoint within `maxDistPx` pixels, or `-1`.
 */
export function findNearestAutomationPoint(
  points: readonly AutomationPointLike[],
  x: number,
  y: number,
  ppb: number,
  yOf: (value: number) => number,
  maxDistPx = 12
): number {
  let best = -1;
  let bestDist = maxDistPx;
  for (let i = 0; i < points.length; i++) {
    const d = Math.hypot(points[i].b * ppb - x, yOf(points[i].v) - y);
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

/**
 * Computes `[a, b]` start/end beat bounds across a group of selected clips.
 */
export function computeClipGroupBounds(clips: readonly ClipSpanLike[]): ClipGroupBounds {
  let a = Infinity;
  let b = 0;
  for (const c of clips) {
    if (c.startBeat < a) a = c.startBeat;
    const end = c.startBeat + c.lenBeats;
    if (end > b) b = end;
  }
  return { a: a === Infinity ? 0 : a, b };
}

/**
 * Scales clip stretch, length, and in-point together so changing warp speed preserves clip content.
 */
export function computeClipWarpPatch(
  currentStretch: number | undefined,
  currentLenBeats: number,
  currentInBeat: number,
  nextStretch: number
): ClipWarpPatch {
  const cur = currentStretch && currentStretch > 0 ? currentStretch : 1;
  const next = clamp(nextStretch, 0.05, 20);
  const f = next / cur;
  return {
    stretch: Math.abs(next - 1) < 1e-9 ? undefined : next,
    lenBeats: Math.max(1 / 64, currentLenBeats * f),
    inBeat: currentInBeat * f,
    repeats: undefined,
  };
}

/**
 * Splits a fixed-length clip at `atBeat` into `{ left, right }`, or returns `null` if `atBeat` is outside the clip.
 */
export function buildClipSplitPair<T extends SplittableClipBase>(
  clip: T,
  atBeat: number,
  newId: string
): { readonly left: T; readonly right: T } | null {
  if (!(atBeat > clip.startBeat + 1e-9 && atBeat < clip.startBeat + clip.lenBeats - 1e-9)) {
    return null;
  }
  const offset = atBeat - clip.startBeat;
  return {
    left: { ...clip, lenBeats: offset, fadeOut: 0 },
    right: {
      ...clip,
      id: newId,
      startBeat: atBeat,
      inBeat: clip.inBeat + offset,
      lenBeats: clip.startBeat + clip.lenBeats - atBeat,
      fadeIn: 0,
    },
  };
}

/**
 * Computes equal-power crossfade patches for every partial neighbour overlap of `target` on its track.
 */
export function computeTrackCrossfadePatches(
  target: CrossfadeCandidate,
  trackClips: readonly CrossfadeCandidate[]
): CrossfadeResult {
  const patches: Record<string, CrossfadePatchEntry> = {};
  const a0 = target.startBeat;
  const a1 = a0 + target.lenBeats;
  let count = 0;
  let capped = false;
  for (const other of trackClips) {
    if (other.id === target.id) continue;
    const b0 = other.startBeat;
    const b1 = b0 + other.lenBeats;
    const ov = Math.min(a1, b1) - Math.max(a0, b0);
    if (!(ov > 1e-6)) continue;
    if ((b0 >= a0 && b1 <= a1) || (a0 >= b0 && a1 <= b1)) continue;
    const first = b0 < a0 ? other : target;
    const second = first === other ? target : other;
    const r = Math.round(ov * 1000) / 1000;
    if (ov > first.lenBeats / 2 + 1e-9 || ov > second.lenBeats / 2 + 1e-9) capped = true;
    patches[first.id] = { ...(patches[first.id] ?? {}), fadeOut: r, fadeOutShape: 'eq' };
    patches[second.id] = { ...(patches[second.id] ?? {}), fadeIn: r, fadeInShape: 'eq' };
    count += 1;
  }
  return { patches, count, capped };
}

/**
 * Converts an ITU-R BS.1770 integrated loudness measurement into a clamped `[0, 2]` (+6 dB) clip gain.
 */
export function computeClipLoudnessGain(
  integratedLufs: number,
  targetLufs = -18
): ClipLoudnessGainResult {
  if (!Number.isFinite(integratedLufs)) return { silent: true };
  const want = Math.pow(10, (targetLufs - integratedLufs) / 20);
  const gain = clamp(want, 0, 2);
  return {
    gain: Math.round(gain * 1000) / 1000,
    from: integratedLufs,
    capped: want > 2,
  };
}

/**
 * Formats the clip warp/pitch/granular summary badge for the Multitrack selection inspector.
 */
export function formatClipWarpSummary(
  stretch: number | undefined,
  reverse: boolean | undefined,
  warpMode: string | undefined,
  pitchCents: number,
  voiceState: string | undefined
): string {
  const st = stretch && stretch > 0 ? stretch : 1;
  const parts: string[] = [];
  if (Math.abs(st - 1) > 1e-9) {
    parts.push((st > 1 ? 'stretched' : 'compressed') + ' \u00D7' + Math.round(st * 1000) / 1000);
  }
  if (reverse) parts.push('reversed');
  if (warpMode === 'grain') parts.push('pitch kept');
  if (Math.abs(pitchCents) >= 0.5) {
    parts.push((pitchCents > 0 ? '+' : '') + Math.round(pitchCents) + ' ct');
  }
  if (voiceState === 'granular') parts.push('granular ready');
  else if (voiceState) parts.push(voiceState);
  return parts.join(' \u00B7 ');
}

/**
 * Maps a track FX low-cut / high-cut frequency pair to normalized `0..1` logarithmic slider positions.
 */
export function computeTrackFxFilterSliderPos(
  lowCutHz: number,
  highCutHz: number
): { readonly lowCutPos: number; readonly highCutPos: number } {
  const ln100 = Math.log(100);
  return {
    lowCutPos: lowCutHz > 0 ? Math.log(lowCutHz / 20) / ln100 : 0,
    highCutPos: Math.log(highCutHz / 200) / ln100,
  };
}

/**
 * Maps a `0..1` slider position to low-cut Hz (`0` = off below `0.004`, otherwise `20..2000 Hz`).
 */
export function fxSliderToLowCutHz(v: number): number {
  return v <= 0.004 ? 0 : Math.round(20 * Math.pow(100, v));
}

/**
 * Maps a `0..1` slider position to high-cut Hz (`20000` = off at/above `0.996`, otherwise `200..20000 Hz`).
 */
export function fxSliderToHighCutHz(v: number): number {
  return v >= 0.996 ? 20000 : Math.round(200 * Math.pow(100, v));
}
