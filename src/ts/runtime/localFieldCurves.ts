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

export type LocalFieldInterpreterKind = 'dynamic-fade' | 'pitch-elastic';

export interface LocalFieldTargetSlots {
  'dynamic-fade'?: LocalFieldTargetSlot;
  'pitch-elastic'?: LocalFieldTargetSlot;
}

export interface LocalFieldState {
  id: string;
  geometryKind: 'linear-strip';
  interpreterKind: LocalFieldInterpreterKind;
  enabled: boolean;
  bypassed: boolean;
  referenceLevel: number;
  range: LocalFieldRange;
  edgeHandles: LocalFieldEdgeHandles;
  baseCurve: { kind: 'linear' | 'smooth' };
  deformation: LocalFieldDeformation;
  targetSlots?: LocalFieldTargetSlots;
}

export interface LocalFieldPlot {
  base: number[];
  resolved: number[];
  polylineX: number[];
  polylineY: number[];
}

export interface LocalFieldBrushStroke {
  focusRatio: number;
  focusValue: number;
  radiusPx: number;
  intensity: number;
  hardness: number;
  fluidity: number;
  deltaValue: number;
  deltaRatio?: number;
  plotWidth: number;
  plotHeight: number;
}

/** Legacy `Dx` */
export function createDefaultLocalField(idOverride?: string): LocalFieldState {
  const resolution = DEFAULT_LOCAL_FIELD_RESOLUTION;
  const dynamicSlot = createDefaultTargetSlot(resolution);
  const pitchSlot = createDefaultTargetSlot(resolution);
  const id =
    idOverride ??
    (typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `local-field-${Date.now()}`);
  return {
    id,
    geometryKind: 'linear-strip',
    interpreterKind: 'dynamic-fade',
    enabled: true,
    bypassed: false,
    referenceLevel: 0,
    range: { ...DEFAULT_LOCAL_FIELD_RANGE },
    edgeHandles: { ...dynamicSlot.edgeHandles },
    baseCurve: { kind: 'linear' },
    deformation: {
      ...dynamicSlot.deformation,
      curve: [...dynamicSlot.deformation.curve],
      interior: [...dynamicSlot.deformation.interior],
      xOffsets: [...dynamicSlot.deformation.xOffsets],
    },
    targetSlots: {
      'dynamic-fade': dynamicSlot,
      'pitch-elastic': pitchSlot,
    },
  };
}

/** Legacy `lh` */
export function cloneLocalField(field: LocalFieldState): LocalFieldState {
  return {
    ...field,
    range: { ...field.range },
    edgeHandles: { ...field.edgeHandles },
    baseCurve: { ...field.baseCurve },
    deformation: {
      ...field.deformation,
      curve: [...field.deformation.curve],
      interior: [...field.deformation.interior],
      xOffsets: [...field.deformation.xOffsets],
    },
    targetSlots: field.targetSlots
      ? {
          'dynamic-fade': field.targetSlots['dynamic-fade']
            ? cloneTargetSlot(field.targetSlots['dynamic-fade'])
            : undefined,
          'pitch-elastic': field.targetSlots['pitch-elastic']
            ? cloneTargetSlot(field.targetSlots['pitch-elastic'])
            : undefined,
        }
      : undefined,
  };
}

/** Legacy `ai` / `Zr` */
export function sanitizeLocalField(
  fieldInput: Partial<LocalFieldState> | null | undefined
): LocalFieldState {
  const source = fieldInput
    ? cloneLocalField(fieldInput as LocalFieldState)
    : createDefaultLocalField();
  const interpreterKind: LocalFieldInterpreterKind =
    source.interpreterKind === 'pitch-elastic' ? 'pitch-elastic' : 'dynamic-fade';
  const resolution = Math.max(
    MIN_LOCAL_FIELD_RESOLUTION,
    Math.min(
      MAX_LOCAL_FIELD_RESOLUTION,
      Math.round(source.deformation?.resolution || DEFAULT_LOCAL_FIELD_RESOLUTION)
    )
  );
  let startRatio = clamp01(source.range?.startRatio ?? DEFAULT_LOCAL_FIELD_RANGE.startRatio);
  let endRatio = clamp01(source.range?.endRatio ?? DEFAULT_LOCAL_FIELD_RANGE.endRatio);
  if (endRatio < startRatio + 0.05) {
    const mid = (startRatio + endRatio) * 0.5;
    startRatio = clamp01(mid - 0.025);
    endRatio = clamp01(mid + 0.025);
    if (endRatio < startRatio + 0.05) {
      startRatio = clamp01(Math.min(startRatio, 0.95));
      endRatio = clamp01(Math.max(endRatio, startRatio + 0.05));
    }
  }
  const curveSource =
    Array.isArray(source.deformation?.curve) && source.deformation.curve.length
      ? source.deformation.curve
      : legacyResolveLocalFieldCurve(source, resolution);
  const curve = resampleCurve(curveSource, resolution);
  curve[0] = clampSigned(curve[0] ?? source.edgeHandles?.left ?? 0);
  curve[curve.length - 1] = clampSigned(curve[curve.length - 1] ?? source.edgeHandles?.right ?? 0);
  const activeSlot = sanitizeTargetSlot(
    {
      edgeHandles: {
        left: clampSigned(source.edgeHandles?.left ?? curve[0] ?? 0),
        right: clampSigned(source.edgeHandles?.right ?? curve[curve.length - 1] ?? 0),
      },
      deformation: {
        resolution,
        curve,
        interior: [...curve],
        xOffsets: new Array(resolution).fill(0),
        smoothing: clamp(
          Number.isFinite(source.deformation?.smoothing)
            ? Number(source.deformation?.smoothing)
            : 0.42,
          0,
          1
        ),
        seed: Number.isFinite(source.deformation?.seed)
          ? Number(source.deformation?.seed)
          : undefined,
      },
    },
    resolution
  );
  const slots = source.targetSlots ?? {};
  const dynamicSlot = sanitizeTargetSlot(
    interpreterKind === 'dynamic-fade' ? activeSlot : slots['dynamic-fade'],
    resolution
  );
  const pitchSlot = sanitizeTargetSlot(
    interpreterKind === 'pitch-elastic' ? activeSlot : slots['pitch-elastic'],
    resolution
  );
  const selectedSlot = interpreterKind === 'pitch-elastic' ? pitchSlot : dynamicSlot;
  const sanitized: LocalFieldState = {
    id: source.id || createDefaultLocalField().id,
    geometryKind: 'linear-strip',
    interpreterKind,
    enabled: source.enabled !== false,
    bypassed: !!source.bypassed,
    referenceLevel: 0,
    range: { startRatio, endRatio },
    edgeHandles: { ...selectedSlot.edgeHandles },
    baseCurve: { kind: source.baseCurve?.kind === 'smooth' ? 'smooth' : 'linear' },
    deformation: {
      ...selectedSlot.deformation,
      curve: [...selectedSlot.deformation.curve],
      interior: [...selectedSlot.deformation.interior],
      xOffsets: [...selectedSlot.deformation.xOffsets],
    },
    targetSlots: {
      'dynamic-fade': dynamicSlot,
      'pitch-elastic': pitchSlot,
    },
  };
  syncEdgeHandles(sanitized);
  return sanitized;
}

/** Legacy `H5` */
export function setLocalFieldEdgeHandle(
  fieldInput: Partial<LocalFieldState> | null | undefined,
  side: 'left' | 'right',
  value: number
): LocalFieldState {
  const sanitized = sanitizeLocalField(fieldInput);
  const next = cloneLocalField(sanitized);
  const nextLeft = clampSigned(side === 'left' ? value : next.edgeHandles.left);
  const nextRight = clampSigned(side === 'right' ? value : next.edgeHandles.right);
  next.deformation.curve = rebaseCurveBetweenHandles(
    next.deformation.curve,
    next.edgeHandles.left,
    next.edgeHandles.right,
    nextLeft,
    nextRight
  );
  next.deformation.interior = [...next.deformation.curve];
  next.edgeHandles = { left: nextLeft, right: nextRight };
  return sanitizeLocalField(next);
}

/** Legacy `Yf` / `$p` */
export function switchLocalFieldInterpreter(
  fieldInput: Partial<LocalFieldState> | null | undefined,
  targetInterpreter: LocalFieldInterpreterKind
): LocalFieldState {
  const sanitized = sanitizeLocalField(fieldInput);
  if (sanitized.interpreterKind === targetInterpreter) return sanitized;
  const resolution = sanitized.deformation.resolution;
  const currentInterpreter: LocalFieldInterpreterKind =
    sanitized.interpreterKind === 'pitch-elastic' ? 'pitch-elastic' : 'dynamic-fade';
  const savedCurrent = sanitizeTargetSlot(
    { edgeHandles: sanitized.edgeHandles, deformation: sanitized.deformation },
    resolution
  );
  const loadedTarget = sanitizeTargetSlot(sanitized.targetSlots?.[targetInterpreter], resolution);
  const next = cloneLocalField(sanitized);
  next.targetSlots = {
    ...(sanitized.targetSlots ?? {}),
    [currentInterpreter]: savedCurrent,
    [targetInterpreter]: loadedTarget,
  };
  next.interpreterKind = targetInterpreter;
  next.edgeHandles = { ...loadedTarget.edgeHandles };
  next.deformation = {
    ...loadedTarget.deformation,
    curve: [...loadedTarget.deformation.curve],
    interior: [...loadedTarget.deformation.interior],
    xOffsets: [...loadedTarget.deformation.xOffsets],
  };
  return sanitizeLocalField(next);
}

/** Legacy `V5` */
export function resetLocalFieldTargetSlot(
  fieldInput: Partial<LocalFieldState> | null | undefined,
  targetInterpreter: LocalFieldInterpreterKind
): LocalFieldState {
  const sanitized = sanitizeLocalField(fieldInput);
  const resolution = sanitized.deformation.resolution;
  const defaults = createDefaultLocalField();
  const resetSlot = sanitizeTargetSlot(defaults.targetSlots?.[targetInterpreter], resolution);
  const next = cloneLocalField(sanitized);
  next.targetSlots = { ...(sanitized.targetSlots ?? {}), [targetInterpreter]: resetSlot };
  if (sanitized.interpreterKind === targetInterpreter) {
    next.edgeHandles = { ...resetSlot.edgeHandles };
    next.deformation = {
      ...resetSlot.deformation,
      curve: [...resetSlot.deformation.curve],
      interior: [...resetSlot.deformation.interior],
      xOffsets: [...resetSlot.deformation.xOffsets],
    };
  }
  return sanitizeLocalField(next);
}

/** Legacy `gc` */
export function resolveLocalFieldPlot(
  fieldInput: LocalFieldState,
  sampleCount = fieldInput.deformation.resolution
): LocalFieldPlot {
  const sanitized = sanitizeLocalField(fieldInput);
  const count = Math.max(
    MIN_LOCAL_FIELD_RESOLUTION,
    Math.min(
      MAX_LOCAL_FIELD_RESOLUTION,
      Math.round(sampleCount || sanitized.deformation.resolution || DEFAULT_LOCAL_FIELD_RESOLUTION)
    )
  );
  const resolved = resampleCurve(sanitized.deformation.curve, count);
  const base = createLinearCurve(resolved[0] ?? 0, resolved[resolved.length - 1] ?? 0, count);
  const polylineX = new Array(count)
    .fill(0)
    .map((_, index) => (count <= 1 ? 0 : index / Math.max(1, count - 1)));
  const polylineY = [...resolved];
  return { base, resolved, polylineX, polylineY };
}

/** Legacy `dee` */
export function resolveLocalFieldPlotForInterpreter(
  fieldInput: Partial<LocalFieldState> | null | undefined,
  interpreterKind: LocalFieldInterpreterKind,
  sampleCount?: number
): LocalFieldPlot {
  const switched = switchLocalFieldInterpreter(fieldInput, interpreterKind);
  return resolveLocalFieldPlot(switched, sampleCount);
}

/** Legacy `W5` */
export function paintLocalFieldSegment(
  fieldInput: Partial<LocalFieldState> | null | undefined,
  fromIndex: number,
  toIndex: number,
  fromValue: number,
  toValue: number
): LocalFieldState {
  const sanitized = sanitizeLocalField(fieldInput);
  const next = cloneLocalField(sanitized);
  const length = next.deformation.curve.length;
  const start = clamp(Math.round(fromIndex), 0, Math.max(0, length - 1));
  const end = clamp(Math.round(toIndex), 0, Math.max(0, length - 1));
  const steps = Math.max(1, Math.abs(end - start));
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const index = Math.round(start + (end - start) * t);
    const val = clampSigned(fromValue + (toValue - fromValue) * t);
    next.deformation.curve[index] = val;
  }
  next.deformation.interior = [...next.deformation.curve];
  syncEdgeHandles(next);
  return sanitizeLocalField(next);
}

/** Legacy `mee` */
export function applyLocalFieldBrushDeformation(
  fieldInput: Partial<LocalFieldState> | null | undefined,
  _tool: unknown,
  stroke: LocalFieldBrushStroke
): LocalFieldState {
  const sanitized = sanitizeLocalField(fieldInput);
  const next = cloneLocalField(sanitized);
  const original = [...next.deformation.curve];
  const count = original.length;
  const focusRatio = clamp01(stroke.focusRatio);
  const focusValue = clampSigned(stroke.focusValue);
  const radiusPx = clamp(
    stroke.radiusPx,
    12,
    Math.max(12, Math.max(stroke.plotWidth, stroke.plotHeight))
  );
  const intensity = clamp(stroke.intensity, 0.02, 1);
  const hardness = clamp(stroke.hardness, 0, 1);
  const fluidity = clamp(stroke.fluidity, 0, 1);
  const deltaValue = clamp(stroke.deltaValue, -2, 2);
  const deltaIndices =
    clamp(Number.isFinite(stroke.deltaRatio) ? Number(stroke.deltaRatio) : 0, -1, 1) *
    Math.max(1, count - 1);
  const plotWidth = Math.max(1, stroke.plotWidth);
  const plotHeight = Math.max(1, stroke.plotHeight);
  const focusX = focusRatio * plotWidth;
  const focusY = projectY(focusValue, plotHeight);
  const falloffPower = 1.35 + hardness * 4.4;
  const verticalUpdated = [...original];
  const weights = new Array<number>(count).fill(0);
  const verticalSpan = Math.max(radiusPx * 1.18, plotHeight * (0.16 + fluidity * 0.12));

  for (let index = 0; index < count; index += 1) {
    const xPx = (index / Math.max(1, count - 1)) * plotWidth;
    const yPx = projectY(original[index] ?? 0, plotHeight);
    const distX = Math.abs(xPx - focusX) / Math.max(1, radiusPx);
    if (distX > 1) continue;
    const distY = Math.abs(yPx - focusY) / Math.max(1, verticalSpan);
    const dist = clamp(distX * 0.82 + Math.min(1, distY) * 0.18, 0, 1);
    const baseWeight = Math.pow(1 - dist, falloffPower);
    const coreBoost = hardness > 0.7 && distX < 0.24 ? (hardness - 0.7) * 0.28 : 0;
    const weight = clamp(baseWeight + coreBoost, 0, 1);
    weights[index] = weight;
    verticalUpdated[index] = clampSigned((original[index] ?? 0) + deltaValue * intensity * weight);
  }

  const horizontalShift = new Array<number>(count).fill(0);
  const shiftGain = 1.65 + (1 - fluidity) * 2.15 + hardness * 0.95;
  for (let index = 0; index < count; index += 1) {
    const weight = weights[index] ?? 0;
    if (weight <= 1e-4) continue;
    horizontalShift[index] = deltaIndices * weight * shiftGain * intensity;
  }

  if (fluidity > 0.26) {
    const passes = fluidity > 0.68 ? 2 : 1;
    const blend = fluidity * 0.38;
    for (let pass = 0; pass < passes; pass += 1) {
      const source = [...horizontalShift];
      for (let index = 1; index < count - 1; index += 1) {
        const avg = ((source[index - 1] ?? 0) + (source[index + 1] ?? 0)) * 0.5;
        horizontalShift[index] = (source[index] ?? 0) * (1 - blend) + avg * blend;
      }
    }
  }

  const warped = [...verticalUpdated];
  const snapBias = clamp((1 - fluidity) * 0.82 + hardness * 0.28, 0, 1);
  for (let index = 0; index < count; index += 1) {
    const srcPos = clamp(index - (horizontalShift[index] ?? 0), 0, count - 1);
    const lo = Math.floor(srcPos);
    const hi = Math.min(count - 1, lo + 1);
    const frac = srcPos - lo;
    const linear = (verticalUpdated[lo] ?? 0) * (1 - frac) + (verticalUpdated[hi] ?? 0) * frac;
    const nearest = verticalUpdated[Math.round(srcPos)] ?? linear;
    warped[index] = clampSigned(linear * (1 - snapBias) + nearest * snapBias);
  }

  for (let index = 0; index < count; index += 1) {
    const shiftNorm = clamp(Math.abs(horizontalShift[index] ?? 0) / 3.8, 0, 1);
    const mix = clamp(Math.max(weights[index] ?? 0, shiftNorm) * (0.45 + intensity * 0.7), 0, 1);
    verticalUpdated[index] = clampSigned(
      (verticalUpdated[index] ?? 0) * (1 - mix) + (warped[index] ?? 0) * mix
    );
  }

  const smoothed = applyFluidSmoothing(verticalUpdated, fluidity, hardness);
  next.deformation.curve = smoothed;
  next.deformation.interior = [...smoothed];
  next.deformation.xOffsets = horizontalShift.map((shift, index) =>
    index === 0 || index === count - 1 ? 0 : clamp(shift / Math.max(1, count - 1), -0.42, 0.42)
  );
  syncEdgeHandles(next);
  return sanitizeLocalField(next);
}

/** Legacy `IF` */
export function localFieldVolumeGain(value: number): number {
  const signed = clampSigned(value);
  return clamp(1 + signed * 0.95, 0, 2);
}

/** Legacy `vS` */
export function localFieldPitchSemitones(value: number): number {
  return clampSigned(value) * 12;
}

