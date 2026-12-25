/**
 * TS-MOD-16: Local-Field Curve Geometry, Resampling, Edge Re-Anchoring & Target Slots
 *
 * BDAR evolutionary recombination of:
 *   - Donor A (origin/reference/ts-400.2):
 *       src/features/l3lab/canonicalForge/localField.ts
 *   - Functional carrier B (main):
 *       src/runtime/instrument/03_selection_and_recording_tools.js
 *       (`IP`, `SS`, `RF`, `CF`, `Qr`, `To`, `pn`, `iee`, `G0`, `EP`, `hw`,
 *        `see`, `FP`, `lee`, `kF`, `cee`, `uee`, `PF`, `TP`, `LP`, `A0`)
 *
 * Pure curve-deformation geometry, monotonic x-offset warping, fluid smoothing,
 * plot metrics, and target-slot normalization for the Local-Field editor.
 *
 * Zero DOM/window globals; compiled to `__XenTs_localFieldCurves`.
 */

import type { BipolarUnit, NormalizedUnit } from '../core/units';

export interface LocalFieldRange {
  startRatio: NormalizedUnit | number;
  endRatio: NormalizedUnit | number;
}

export interface LocalFieldEdgeHandles {
  left: BipolarUnit | number;
  right: BipolarUnit | number;
}

export interface LocalFieldDrawPoint {
  ratio: NormalizedUnit | number;
  value: BipolarUnit | number;
}

export interface LocalFieldDeformation {
  resolution: number;
  curve: number[];
  interior: number[];
  xOffsets: number[];
  smoothing: NormalizedUnit | number;
  seed?: number;
}

export interface LocalFieldTargetSlot {
  edgeHandles: LocalFieldEdgeHandles;
  deformation: LocalFieldDeformation;
}

export interface LegacyLocalFieldInput {
  edgeHandles?: Partial<LocalFieldEdgeHandles>;
  baseCurve?: { kind?: string };
  deformation?: Partial<LocalFieldDeformation>;
}

export interface LocalFieldPlotCanvasLike {
  width: number;
  height: number;
}

export interface LocalFieldPlotMetrics {
  padX: number;
  padY: number;
  usableW: number;
  usableH: number;
  midY: number;
  ampH: number;
}

export const DEFAULT_LOCAL_FIELD_RANGE: LocalFieldRange = {
  startRatio: 0.18,
  endRatio: 0.82,
};
export const DEFAULT_LOCAL_FIELD_RESOLUTION = 360;
export const MIN_LOCAL_FIELD_RESOLUTION = 64;
export const MAX_LOCAL_FIELD_RESOLUTION = 512;

/** Legacy `Qr` */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Legacy `To` */
export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

/** Legacy `pn` */
export function clampSigned(value: number): number {
  return clamp(Number.isFinite(value) ? value : 0, -1, 1);
}

/** Legacy `iee` */
export function smoothstep(t: number): number {
  const safe = clamp01(t);
  return safe * safe * (3 - 2 * safe);
}

/** Legacy `G0` */
export function createLinearCurve(leftY: number, rightY: number, count: number): number[] {
  if (count <= 1) return [clampSigned(leftY)];
  return new Array(count).fill(0).map((_, index) => {
    const t = index / Math.max(1, count - 1);
    return clampSigned(leftY + (rightY - leftY) * t);
  });
}

/** Legacy `EP` */
export function sampleLinear(source: readonly number[], position: number): number {
  const count = source.length;
  if (!count) return 0;
  const safePos = clamp(position, 0, Math.max(0, count - 1));
  const floorIndex = Math.floor(safePos);
  const ceilIndex = Math.min(count - 1, floorIndex + 1);
  const mix = safePos - floorIndex;
  return (source[floorIndex] ?? 0) * (1 - mix) + (source[ceilIndex] ?? 0) * mix;
}

/** Legacy `hw` */
export function resampleCurve(source: readonly number[], targetCount: number): number[] {
  const count = Math.max(2, targetCount);
  if (!source.length) return createLinearCurve(0, 0, count);
  if (source.length === count) return source.map((value) => clampSigned(value));
  return new Array(count).fill(0).map((_, index) => {
    const t = count <= 1 ? 0 : index / Math.max(1, count - 1);
    const position = t * Math.max(0, source.length - 1);
    return clampSigned(sampleLinear(source, position));
  });
}

/** Legacy `see` */
export function normalizeDrawPoints(points: readonly LocalFieldDrawPoint[]): LocalFieldDrawPoint[] {
  if (points.length <= 1) {
    return points.map((point) => ({
      ratio: clamp01(point.ratio),
      value: clampSigned(point.value),
    }));
  }
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  if (!firstPoint || !lastPoint) return [];
  const oriented = firstPoint.ratio <= lastPoint.ratio ? [...points] : [...points].reverse();
  const deduped: LocalFieldDrawPoint[] = [];
  for (const point of oriented) {
    const normalizedPoint: LocalFieldDrawPoint = {
      ratio: clamp01(point.ratio),
      value: clampSigned(point.value),
    };
    const last = deduped[deduped.length - 1];
    if (last && Math.abs(last.ratio - normalizedPoint.ratio) < 5e-4) {
      deduped[deduped.length - 1] = normalizedPoint;
    } else {
      deduped.push(normalizedPoint);
    }
  }
  return deduped;
}

/** Legacy `FP` */
export function projectY(value: number, plotHeight: number): number {
  return ((1 - clampSigned(value)) / 2) * plotHeight;
}

/** Legacy `lee` */
export function legacyResolveLocalFieldCurve(
  fieldInput: LegacyLocalFieldInput,
  sampleCount: number
): number[] {
  const count = Math.max(
    MIN_LOCAL_FIELD_RESOLUTION,
    Math.min(MAX_LOCAL_FIELD_RESOLUTION, Math.round(sampleCount || DEFAULT_LOCAL_FIELD_RESOLUTION))
  );
  const edgeHandles = fieldInput.edgeHandles ?? { left: 0, right: 0 };
  const baseCurveKind = fieldInput.baseCurve?.kind === 'linear' ? 'linear' : 'smooth';
  const deformation: Partial<LocalFieldDeformation> = fieldInput.deformation ?? {
    resolution: count,
    interior: [],
    xOffsets: [],
  };
  const resolution = Math.max(2, Math.round(deformation.resolution || count));
  const interior = new Array(resolution)
    .fill(0)
    .map((_, index) =>
      index === 0 || index === resolution - 1 ? 0 : clampSigned(deformation.interior?.[index] ?? 0)
    );
  const xOffsets = new Array(resolution).fill(0).map((_, index) => {
    if (index === 0 || index === resolution - 1) return 0;
    const rawOffset = deformation.xOffsets?.[index];
    return clamp(Number.isFinite(rawOffset) ? Number(rawOffset) : 0, -0.42, 0.42);
  });
  const uniformX = new Array(count)
    .fill(0)
    .map((_, index) => (count <= 1 ? 0 : index / Math.max(1, count - 1)));
  const base = uniformX.map((t) => {
    const mix = baseCurveKind === 'smooth' ? smoothstep(t) : t;
    return clampSigned(
      (edgeHandles.left ?? 0) + ((edgeHandles.right ?? 0) - (edgeHandles.left ?? 0)) * mix
    );
  });
  const yDeformation = uniformX.map((t, index) => {
    if (index === 0 || index === count - 1) return 0;
    const sourceIndex = t * Math.max(1, resolution - 1);
    return clampSigned(sampleLinear(interior, sourceIndex));
  });
  const rawX = uniformX.map((t, index) => {
    if (index === 0) return 0;
    if (index === count - 1) return 1;
    const sourceIndex = t * Math.max(1, resolution - 1);
    return clamp01(t + sampleLinear(xOffsets, sourceIndex));
  });
  const minGap = 1 / Math.max(4096, count * 64);
  const polylineX = [...rawX];
  polylineX[0] = 0;
  polylineX[count - 1] = 1;
  for (let index = 1; index < count - 1; index += 1) {
    polylineX[index] = Math.max(polylineX[index] ?? 0, (polylineX[index - 1] ?? 0) + minGap);
  }
  polylineX[count - 1] = 1;
  for (let index = count - 2; index >= 1; index -= 1) {
    polylineX[index] = Math.min(polylineX[index] ?? 1, (polylineX[index + 1] ?? 1) - minGap);
  }
  const polylineY = base.map((value, index) => {
    if (index === 0) return clampSigned(edgeHandles.left ?? 0);
    if (index === count - 1) return clampSigned(edgeHandles.right ?? 0);
    return clampSigned(value + (yDeformation[index] ?? 0));
  });
  const resolved = new Array(count).fill(0).map((_, index) => {
    const x = uniformX[index] ?? 0;
    let segment = 0;
    while (segment < polylineX.length - 2 && x > (polylineX[segment + 1] ?? 1)) {
      segment += 1;
    }
    const x0 = polylineX[segment] ?? 0;
    const x1 = polylineX[Math.min(polylineX.length - 1, segment + 1)] ?? x0;
    const y0 = polylineY[segment] ?? 0;
    const y1 = polylineY[Math.min(polylineY.length - 1, segment + 1)] ?? y0;
    const span = Math.max(1e-6, x1 - x0);
    const mix = clamp01((x - x0) / span);
    return clampSigned(y0 + (y1 - y0) * mix);
  });
  return resampleCurve(resolved, count);
}

/** Legacy `kF` */
export function syncEdgeHandles(field: {
  edgeHandles: LocalFieldEdgeHandles;
  deformation: { curve: readonly number[] };
}): void {
  const curve = field.deformation.curve;
  field.edgeHandles.left = clampSigned(curve[0] ?? 0);
  field.edgeHandles.right = clampSigned(curve[curve.length - 1] ?? 0);
}

/** Legacy `cee` */
export function rebaseCurveBetweenHandles(
  curve: readonly number[],
  previousLeft: number,
  previousRight: number,
  nextLeft: number,
  nextRight: number
): number[] {
  const count = curve.length;
  if (!count) return [];
  const previousBase = createLinearCurve(previousLeft, previousRight, count);
  const nextBase = createLinearCurve(nextLeft, nextRight, count);
  const rebased = new Array(count).fill(0).map((_, index) => {
    const deviation = (curve[index] ?? 0) - (previousBase[index] ?? 0);
    return clampSigned((nextBase[index] ?? 0) + deviation);
  });
  rebased[0] = clampSigned(nextLeft);
  rebased[count - 1] = clampSigned(nextRight);
  return rebased;
}

/** Legacy `uee` */
export function applyFluidSmoothing(
  input: readonly number[],
  fluidity: number,
  hardness: number
): number[] {
  if (fluidity <= 0) return input.map((value) => clampSigned(value));
  const output = [...input];
  const blend = fluidity * 0.32 * (1 - hardness * 0.42);
  const loops = fluidity > 0.66 ? 2 : 1;
  for (let pass = 0; pass < loops; pass += 1) {
    const source = [...output];
    for (let index = 1; index < output.length - 1; index += 1) {
      const neighborAverage = ((source[index - 1] ?? 0) + (source[index + 1] ?? 0)) * 0.5;
      output[index] = clampSigned((source[index] ?? 0) * (1 - blend) + neighborAverage * blend);
    }
  }
  return output.map((value) => clampSigned(value));
}

/** Legacy `PF` */
export function getLocalFieldCanvasMetrics(canvas: LocalFieldPlotCanvasLike): LocalFieldPlotMetrics {
  const usableW = Math.max(1, canvas.width - 36);
  const usableH = Math.max(1, canvas.height - 32);
  const midY = 16 + usableH * 0.5;
  const ampH = usableH * 0.5;
  return { padX: 18, padY: 16, usableW, usableH, midY, ampH };
}

/** Legacy `TP` */
export function cloneTargetSlot(slot: LocalFieldTargetSlot): LocalFieldTargetSlot {
  return {
    edgeHandles: { ...slot.edgeHandles },
    deformation: {
      ...slot.deformation,
      curve: [...slot.deformation.curve],
      interior: [...slot.deformation.interior],
      xOffsets: [...slot.deformation.xOffsets],
    },
  };
}

/** Legacy `LP` */
export function createDefaultTargetSlot(
  resolution = DEFAULT_LOCAL_FIELD_RESOLUTION
): LocalFieldTargetSlot {
  const curve = createLinearCurve(0, 0, resolution);
  return {
    edgeHandles: { left: 0, right: 0 },
    deformation: {
      resolution,
      curve,
      interior: [...curve],
      xOffsets: new Array(resolution).fill(0),
      smoothing: 0.42,
    },
  };
}

/** Legacy `A0` */
export function sanitizeTargetSlot(
  slotInput: Partial<LocalFieldTargetSlot> | null | undefined,
  resolution: number
): LocalFieldTargetSlot {
  const slot = slotInput
    ? cloneTargetSlot(slotInput as LocalFieldTargetSlot)
    : createDefaultTargetSlot(resolution);
  const curveSource =
    Array.isArray(slot.deformation?.curve) && slot.deformation.curve.length
      ? slot.deformation.curve
      : createLinearCurve(slot.edgeHandles?.left ?? 0, slot.edgeHandles?.right ?? 0, resolution);
  const curve = resampleCurve(curveSource, resolution);
  curve[0] = clampSigned(curve[0] ?? slot.edgeHandles?.left ?? 0);
  curve[curve.length - 1] = clampSigned(curve[curve.length - 1] ?? slot.edgeHandles?.right ?? 0);
  return {
    edgeHandles: {
      left: clampSigned(curve[0] ?? 0),
      right: clampSigned(curve[curve.length - 1] ?? 0),
    },
    deformation: {
      resolution,
      curve,
      interior: [...curve],
      xOffsets: new Array(resolution).fill(0),
      smoothing: clamp(
        Number.isFinite(slot.deformation?.smoothing) ? Number(slot.deformation?.smoothing) : 0.42,
        0,
        1
      ),
      seed: Number.isFinite(slot.deformation?.seed) ? Number(slot.deformation?.seed) : undefined,
    },
  };
}
