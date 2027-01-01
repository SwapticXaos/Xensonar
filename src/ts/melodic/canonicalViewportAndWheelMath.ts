/**
 * Canonical Melodic Room — Pure Overview Viewport Drag, Wheel Zoom/Pan & Stamp Hotkey Math.
 * Zero DOM, zero WebAudio, zero Canvas2D, zero `any`.
 * Compiled into `js-018-xen-room-canonical` and exposed as `__XenTs_canonicalViewportAndWheelMath`.
 */

import type { PitchWindowDrag, TimeWindowDrag } from './composerGestures';

export interface ComposerWheelUpdate {
  readonly axis: 'y' | 'x-zoom' | 'x-pan';
  readonly zoom?: number;
  readonly scrollX?: number;
  readonly zoomY?: number;
  readonly scrollY?: number;
}

export type StampKeyAction =
  | { readonly kind: 'escape' }
  | { readonly kind: 'phase-selecting' }
  | { readonly kind: 'phase-stamping' }
  | { readonly kind: 'rotate'; readonly delta: number }
  | { readonly kind: 'scale-x'; readonly sign: 1 | -1; readonly key: string }
  | { readonly kind: 'scale-y'; readonly sign: 1 | -1; readonly key: string };

function clampUnit(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function createHorizontalOverviewDrag(
  mode: string,
  pointerX: number,
  scrollStart: number,
  scrollEnd: number,
  visibleSteps: number,
  totalSteps: number,
  rectLeft: number,
  rectWidth: number
): TimeWindowDrag {
  return {
    mode: mode as TimeWindowDrag['mode'],
    pointerStartX: pointerX,
    startUnit: scrollStart,
    endUnit: scrollEnd,
    visibleUnits: visibleSteps,
    totalUnits: totalSteps,
    rectLeft,
    rectWidth: Math.max(1, rectWidth),
  };
}

export function createHorizontalOverviewJump(
  pointerX: number,
  visibleSteps: number,
  totalSteps: number,
  rectLeft: number,
  rectWidth: number
): TimeWindowDrag {
  const safeWidth = Math.max(1, rectWidth);
  const ratio = clampUnit((pointerX - rectLeft) / safeWidth);
  const maxStart = Math.max(0, totalSteps - visibleSteps);
  const startUnit = Math.max(0, Math.min(maxStart, ratio * totalSteps - visibleSteps * 0.5));
  return {
    mode: 'move',
    pointerStartX: pointerX,
    startUnit,
    endUnit: startUnit + visibleSteps,
    visibleUnits: visibleSteps,
    totalUnits: totalSteps,
    rectLeft,
    rectWidth: safeWidth,
  };
}

export function createVerticalOverviewDrag(
  mode: string,
  pointerY: number,
  scrollStart: number,
  scrollEnd: number,
  visibleLines: number,
  totalLines: number,
  rectTop: number,
  rectHeight: number
): PitchWindowDrag {
  return {
    mode: mode as PitchWindowDrag['mode'],
    pointerStartY: pointerY,
    startLine: scrollStart,
    endLine: scrollEnd,
    visibleLines,
    totalLines,
    rectTop,
    rectHeight: Math.max(1, rectHeight),
  };
}

export function createVerticalOverviewJump(
  pointerY: number,
  visibleLines: number,
  totalLines: number,
  rectTop: number,
  rectHeight: number
): PitchWindowDrag {
  const safeHeight = Math.max(1, rectHeight);
  const ratio = clampUnit((pointerY - rectTop) / safeHeight);
  const target = ratio * totalLines - visibleLines * 0.5;
  const startLine = Math.max(0, Math.min(Math.max(0, totalLines - visibleLines), target));
  return {
    mode: 'move',
    pointerStartY: pointerY,
    startLine,
    endLine: startLine + visibleLines,
    visibleLines,
    totalLines,
    rectTop,
    rectHeight: safeHeight,
  };
}

export function computeLoopComposerWheelAnchors(
  clientX: number,
  clientY: number,
  rectLeft: number,
  rectTop: number,
  rectWidth: number,
  rectHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  gutterW: number,
  cellW: number,
  scrollStartX: number,
  bodyTop: number,
  bodyBottom: number,
  scrollStartY: number,
  visibleLinesY: number
): {
  readonly anchorNormX: number;
  readonly anchorUnitX: number;
  readonly anchorNormY: number;
  readonly anchorLineY: number;
} {
  const px = ((clientX - rectLeft) / Math.max(1, rectWidth)) * canvasWidth;
  const py = ((clientY - rectTop) / Math.max(1, rectHeight)) * canvasHeight;
  const anchorNormX = clampUnit((px - gutterW) / Math.max(1, canvasWidth - gutterW));
  const anchorUnitX = scrollStartX + Math.max(0, px - gutterW) / Math.max(1, cellW);
  const anchorNormY = clampUnit((py - bodyTop) / Math.max(1, bodyBottom - bodyTop));
  const anchorLineY = scrollStartY + anchorNormY * Math.max(1, visibleLinesY - 1);
  return { anchorNormX, anchorUnitX, anchorNormY, anchorLineY };
}

export function computeLoopComposerWheelUpdate(
  shiftKey: boolean,
  deltaX: number,
  deltaY: number,
  currentZoom: number,
  currentScrollX: number,
  currentZoomY: number,
  totalUnits: number,
  totalLines: number,
  minVisibleLines: number,
  cellW: number,
  anchorNormX: number,
  anchorUnitX: number,
  anchorNormY: number,
  anchorLineY: number
): ComposerWheelUpdate {
  const zoomFactor = deltaY < 0 ? 1.11 : 1 / 1.11;
  if (shiftKey) {
    const safeLines = Math.max(1, totalLines);
    const zoomY = Math.min(12, Math.max(1, (currentZoomY || 1) * zoomFactor));
    const visible = Math.max(minVisibleLines, Math.min(safeLines, Math.round(safeLines / Math.max(1, zoomY))));
    const maxStart = Math.max(0, safeLines - visible);
    const nextStart = Math.max(0, Math.min(maxStart, anchorLineY - visible * anchorNormY));
    return {
      axis: 'y',
      zoomY,
      scrollY: maxStart > 0 ? clampUnit(nextStart / maxStart) : 0,
    };
  }
  if (Math.abs(deltaY) >= Math.abs(deltaX || 0)) {
    const zoom = Math.min(12, Math.max(1, currentZoom * zoomFactor));
    const visible = Math.max(8, Math.min(totalUnits, totalUnits / Math.max(1, zoom)));
    const maxStart = Math.max(0, totalUnits - visible);
    const nextStart = Math.max(0, Math.min(maxStart, anchorUnitX - visible * anchorNormX));
    return {
      axis: 'x-zoom',
      zoom,
      scrollX: maxStart > 0 ? clampUnit(nextStart / maxStart) : 0,
    };
  }
  const visible = Math.max(8, Math.min(totalUnits, totalUnits / Math.max(1, currentZoom)));
  const maxStart = Math.max(0, totalUnits - visible);
  const curStart = Math.round(clampUnit(currentScrollX) * maxStart);
  const nextStart = Math.max(0, Math.min(maxStart, curStart + deltaX / Math.max(18, cellW)));
  return {
    axis: 'x-pan',
    scrollX: maxStart > 0 ? clampUnit(nextStart / maxStart) : 0,
  };
}

export function isStampTransformHotkey(key: string, code: string): boolean {
  const k = key.toLowerCase();
  return (
    k === 'escape' ||
    k === 'enter' ||
    k === 'r' ||
    k === 'arrowright' ||
    k === 'arrowleft' ||
    k === 'arrowup' ||
    k === 'arrowdown' ||
    code === 'KeyQ' ||
    code === 'KeyE' ||
    k === 'q' ||
    k === 'e'
  );
}

export function computeStampKeyAction(key: string, code: string, hasStampData: boolean): StampKeyAction | null {
  const k = key.toLowerCase();
  if (k === 'escape') return { kind: 'escape' };
  if (k === 'r') return { kind: 'phase-selecting' };
  if (k === 'enter' && hasStampData) return { kind: 'phase-stamping' };
  if (code === 'KeyQ' || k === 'q') return { kind: 'rotate', delta: -Math.PI / 32 };
  if (code === 'KeyE' || k === 'e') return { kind: 'rotate', delta: Math.PI / 32 };
  if (k === 'arrowright') return { kind: 'scale-x', sign: 1, key: k };
  if (k === 'arrowleft') return { kind: 'scale-x', sign: -1, key: k };
  if (k === 'arrowup') return { kind: 'scale-y', sign: 1, key: k };
  if (k === 'arrowdown') return { kind: 'scale-y', sign: -1, key: k };
  return null;
}

export function clampStampScale(v: number): number {
  return Math.max(0.2, Math.min(4, v));
}

export function computeStampWheelScale(currentScale: number, deltaY: number): number {
  const factor = deltaY < 0 ? 1.085 : 1 / 1.085;
  return clampStampScale(currentScale * factor);
}
