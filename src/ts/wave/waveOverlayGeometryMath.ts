/* Pure hit-testing, resize geometry, overlay bounds, spectral/waveform ghost slicing,
 * and FX automation range rebasing for the Wave Editor UI
 * (src/post-oct/015d-xen-wave-ui-overlays-and-edits-w01.js).
 * Zero DOM, zero WebAudio, zero Canvas2D, zero `any`. */

export type WaveformChannelHit = 'L' | 'R' | null;
export type MeterPointerRegion = 'resize-left' | 'resize-right' | 'move' | null;
export type DetailSelectionRegion = 'resize-left' | 'resize-right' | 'move' | 'select';

export interface FrameRange {
  readonly start: number;
  readonly end: number;
}

export interface VerticalMaskBounds {
  readonly top: number;
  readonly bottom: number;
}

export interface OverviewHeightBounds {
  defaultH: number;
  minH: number;
  maxH: number;
}

export interface OverviewResizeResult {
  overviewScale: number | null;
  cssHeight: string;
  bitmapHeight: number;
}

export interface SelectionOverlayBounds {
  x: number;
  end: number;
  y: number;
  laneH: number;
}

export interface SpectralGhostSlice {
  srcX: number;
  srcY: number;
  srcW: number;
  srcH: number;
  dstX: number;
  dstY: number;
  dstW: number;
  dstH: number;
}

export interface GoldenInsertEdgeState {
  edgeSec: number;
  edgeVisible: boolean;
  edgeX: number;
  edgeRatio: number;
  blocked: boolean;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

export function hitTestWaveformChannel(
  x: number,
  y: number,
  rectWidth: number,
  rectHeight: number,
  channelCount: number,
  spaceHeld: boolean,
  isOverview: boolean,
  frames: number,
  viewport: FrameRange,
  selection: FrameRange
): WaveformChannelHit {
  if (channelCount !== 2 || spaceHeld || !(rectWidth > 0) || !(rectHeight > 0)) return null;
  const half = rectHeight / 2;
  const band = Math.min(25, Math.max(12, half - 1));
  const ch: WaveformChannelHit = y < band ? 'L' : y >= half && y < half + band ? 'R' : null;
  if (x < 18 || x > 48 || !ch) return null;
  if (isOverview) {
    const scale = rectWidth / Math.max(1, frames);
    if (Math.abs(x - viewport.start * scale) < 12 || Math.abs(x - viewport.end * scale) < 12) return null;
  } else {
    const span = Math.max(1, viewport.end - viewport.start);
    const startX = ((selection.start - viewport.start) / span) * rectWidth;
    const endX = ((selection.end - viewport.start) / span) * rectWidth;
    if (Math.abs(x - startX) < 10 || Math.abs(x - endX) < 10) return null;
  }
  return ch;
}

export function computeDetailBitmapHeight(
  cssHeight: number,
  canvasWidth: number,
  rectWidth: number
): { pxCss: number; pixels: number } {
  const pxCss = Math.round(clamp(cssHeight, 124, 900));
  const pixels = Math.max(124, Math.round((pxCss * canvasWidth) / Math.max(1, rectWidth)));
  return { pxCss, pixels };
}

export function computeOverviewHeightBounds(
  rectWidth: number | null | undefined,
  baseCanvasWidth = 1200
): OverviewHeightBounds {
  const baseW = baseCanvasWidth || 1200;
  const defaultH =
    typeof rectWidth === 'number' && rectWidth > 10
      ? Math.max(48, Math.round(rectWidth * (102 / baseW)))
      : 102;
  const minH = Math.max(24, Math.round(defaultH / 3));
  return { defaultH, minH, maxH: defaultH };
}

export function computeOverviewEdgeZone(rectHeight?: number): number {
  return Math.min(10, Math.max(7, Math.round((rectHeight || 34) * 0.28)));
}

export function isNearOverviewBottomEdge(clientY: number, rectBottom: number, rectHeight?: number): boolean {
  const zone = computeOverviewEdgeZone(rectHeight);
  return clientY >= rectBottom - zone && clientY <= rectBottom + 3;
}

export function computeOverviewResizeResult(
  pendingCssHeight: number,
  defaultH: number,
  canvasWidth: number,
  rectWidth: number
): OverviewResizeResult {
  const scale = clamp(pendingCssHeight / Math.max(1, defaultH), 1 / 3, 1);
  if (scale >= 0.99) {
    return { overviewScale: null, cssHeight: '', bitmapHeight: 102 };
  }
  const pixels = Math.max(32, Math.round((pendingCssHeight * canvasWidth) / Math.max(1, rectWidth)));
  return {
    overviewScale: Math.round(scale * 1000) / 1000,
    cssHeight: `${pendingCssHeight}px`,
    bitmapHeight: pixels
  };
}

export function hitTestMeterSelectionRegion(
  x: number,
  rectWidth: number,
  viewport: FrameRange,
  selection: FrameRange
): MeterPointerRegion {
  if (!(rectWidth > 0) || selection.end <= selection.start) return null;
  const span = Math.max(1, viewport.end - viewport.start);
  const rawLeft = ((selection.start - viewport.start) / span) * rectWidth;
  const rawRight = ((selection.end - viewport.start) / span) * rectWidth;
  if (rawRight < 0 || rawLeft > rectWidth) return null;
  const left = clamp(rawLeft, 0, rectWidth);
  const right = clamp(rawRight, 0, rectWidth);
  const w = Math.max(0, right - left);
  const edge = Math.min(11, Math.max(6, w * 0.18));
  const dl = Math.abs(x - left);
  const dr = Math.abs(x - right);
  if (x >= left - 4 && x <= left + edge && (dl <= dr || x < left)) return 'resize-left';
  if (x >= right - edge && x <= right + 4) return 'resize-right';
  if (x >= left - 2 && x <= right + 2) return 'move';
  return null;
}

export function hitTestDetailSelectionRegion(
  x: number,
  y: number,
  rectWidth: number,
  rectHeight: number,
  viewport: FrameRange,
  selection: FrameRange,
  vertical: VerticalMaskBounds | null | undefined,
  hostMaskHit: string | null | undefined,
  useHostHit: boolean
): DetailSelectionRegion {
  if (!(rectWidth > 0) || !(rectHeight > 0) || selection.end <= selection.start) return 'select';
  const bounds = vertical || { top: 0, bottom: 1 };
  const laneTop = rectHeight * bounds.top;
  const laneBottom = rectHeight * bounds.bottom;
  const span = Math.max(1, viewport.end - viewport.start);
  const rawLeft = ((selection.start - viewport.start) / span) * rectWidth;
  const rawRight = ((selection.end - viewport.start) / span) * rectWidth;
  if (rawRight < 0 || rawLeft > rectWidth) return 'select';

  if (useHostHit && y >= 0 && y <= rectHeight) {
    if (hostMaskHit === 'resize-start') return 'resize-left';
    if (hostMaskHit === 'resize-end') return 'resize-right';
  }

  const left = clamp(rawLeft, 0, rectWidth);
  const right = clamp(rawRight, 0, rectWidth);
  const dl = Math.abs(x - left);
  const dr = Math.abs(x - right);
  if (!useHostHit && Math.min(dl, dr) <= 9 && y >= 0 && y <= rectHeight) {
    return dr < dl || (dr === dl && x >= right) ? 'resize-right' : 'resize-left';
  }
  if (y < laneTop || y > laneBottom) return 'select';
  if (x > left && x < right && Math.abs(y - laneTop) <= Math.max(5, Math.min(8, rectHeight * 0.07))) {
    return 'move';
  }
  return 'select';
}

export function computeSelectionOverlayBounds(
  selStartSec: number,
  selEndSec: number,
  viewStartSec: number,
  viewDurationSec: number,
  width: number,
  height: number,
  vertical?: VerticalMaskBounds | null
): SelectionOverlayBounds | null {
  if (!(viewDurationSec > 0) || selEndSec < viewStartSec || selStartSec > viewStartSec + viewDurationSec) {
    return null;
  }
  const bounds = vertical || { top: 0, bottom: 1 };
  return {
    x: clamp(((selStartSec - viewStartSec) / viewDurationSec) * width, 0, width),
    end: clamp(((selEndSec - viewStartSec) / viewDurationSec) * width, 0, width),
    y: height * bounds.top,
    laneH: height * (bounds.bottom - bounds.top)
  };
}

export function resolveGhostChannelIndices(mode: string, channelCount: number): number[] {
  if (mode === 'all') {
    const out: number[] = [];
    for (let i = 0; i < channelCount; i += 1) out.push(i);
    return out;
  }
  return [mode === 'R' ? 1 : 0];
}

export function computeSpectralGhostSlices(
  sourceStart: number,
  frames: number,
  sampleRate: number,
  snapshotWidth: number,
  snapshotHeight: number,
  snapshotStartSec: number,
  snapshotDurationSec: number,
  dstX: number,
  dstEnd: number,
  dstY: number,
  laneH: number,
  channelCount: number,
  fromIndices: readonly number[],
  toIndices: readonly number[]
): SpectralGhostSlice[] {
  if (!(snapshotDurationSec > 0) || !(sampleRate > 0) || !toIndices.length || !fromIndices.length) {
    return [];
  }
  const sx = ((sourceStart / sampleRate - snapshotStartSec) / snapshotDurationSec) * snapshotWidth;
  const sW = (frames / sampleRate / snapshotDurationSec) * snapshotWidth;
  const cx0 = Math.max(0, sx);
  const cx1 = Math.min(snapshotWidth, sx + sW);
  if (cx1 - cx0 < 1 || sW <= 0) return [];
  const stereoSrc = channelCount === 2;
  const stereoLanes = channelCount === 2 && toIndices.length === 2;
  const dstSpan = dstEnd - dstX;
  const slices: SpectralGhostSlice[] = [];

  for (let k = 0; k < toIndices.length; k += 1) {
    const c = fromIndices.length === toIndices.length ? fromIndices[k] : fromIndices[0];
    const srcY = stereoSrc ? (c * snapshotHeight) / 2 : 0;
    const srcH = stereoSrc ? snapshotHeight / 2 : snapshotHeight;
    const dY = stereoLanes ? dstY + (k * laneH) / 2 : dstY;
    const dH = stereoLanes ? laneH / 2 : laneH;
    slices.push({
      srcX: cx0,
      srcY,
      srcW: cx1 - cx0,
      srcH,
      dstX: dstX + ((cx0 - sx) / sW) * dstSpan,
      dstY: dY,
      dstW: ((cx1 - cx0) / sW) * dstSpan,
      dstH: dH
    });
  }
  return slices;
}

export function sampleWaveformGhostColumn(
  channel: Float32Array,
  sourceStart: number,
  frames: number,
  col: number,
  columns: number
): { min: number; max: number } {
  const safeCols = Math.max(1, columns);
  const lo = Math.floor((frames * col) / safeCols);
  const hi = Math.max(lo + 1, Math.ceil((frames * (col + 1)) / safeCols));
  const step = Math.max(1, Math.floor((hi - lo) / 8));
  let min = 0;
  let max = 0;
  for (let j = lo; j < hi; j += step) {
    const v = channel[sourceStart + j] || 0;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

export function computeGoldenInsertEdgeState(
  mode: string,
  selStartSec: number,
  selEndSec: number,
  selStartFrame: number,
  selEndFrame: number,
  viewStartSec: number,
  viewDurationSec: number,
  width: number,
  gestureActive: boolean,
  gestureSourceStart?: number | null,
  gestureSourceEnd?: number | null
): GoldenInsertEdgeState {
  const isRight = mode === 'insert-right';
  const edgeSec = isRight ? selEndSec : selStartSec;
  const edgeVisible = edgeSec >= viewStartSec && edgeSec <= viewStartSec + viewDurationSec;
  const edgeRatio = viewDurationSec > 0 ? (edgeSec - viewStartSec) / viewDurationSec : 0;
  const edgeX = clamp(edgeRatio * width, 1, Math.max(1, width - 1));
  const edgeFrame = isRight ? selEndFrame : selStartFrame;
  const blocked = Boolean(
    gestureActive &&
      typeof gestureSourceStart === 'number' &&
      typeof gestureSourceEnd === 'number' &&
      edgeFrame > gestureSourceStart &&
      edgeFrame < gestureSourceEnd
  );
  return { edgeSec, edgeVisible, edgeX, edgeRatio, blocked };
}

export function remapAutomationPointsToRange<T extends { readonly frame: number }>(
  points: readonly T[],
  oldStart: number,
  oldEnd: number,
  newStart: number,
  newEnd: number
): T[] {
  const oldSpan = Math.max(1, oldEnd - oldStart - 1);
  const newSpan = Math.max(1, newEnd - newStart - 1);
  return points.map((point) => ({
    ...point,
    frame: Math.round(newStart + clamp((point.frame - oldStart) / oldSpan, 0, 1) * newSpan)
  }));
}
