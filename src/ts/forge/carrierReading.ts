/* TS-MOD-30: shared vocabulary of the painted carrier: anchors, material, layers, and the curves a voice carries.
   Used by the window plans (carrierWindowPlans.ts) and by the note projection (carrierNoteProjection.ts).

   Originals (origin/reference/ts-400.2, src/features/l3lab/spectralForge/rootFollow/): buildV2RootFollowEvent.ts,
   buildV2IntervalWindowBodyPlan.ts, buildBranchB573SynthWindowBodyPlan.ts. Each had its own copy of these helpers.
   Zone: COLD (on demand; no DOM, no timers). */

import { clampFinite } from '../core/numeric';
import type { LocalFieldDeformation, LocalFieldState, LocalFieldTargetSlot } from '../runtime/localFieldCurves';
import type { AnchorBinding, AnchorRegime, CarrierAnchor, DonorTimbreAtlas, DonorTimbreCell } from './donorTimbreAtlas';

export const CARRIER_LAYERS = ['ordered', 'body', 'residual', 'transient'] as const;
export type CarrierLayer = (typeof CARRIER_LAYERS)[number];
export type LayerScores = Record<CarrierLayer, number>;

export interface PaintedAnchor extends CarrierAnchor {
  timeIndex: number;
  centerBin: number;
  ridgeness: number;
  continuity: number;
  clusterId?: string | null;
}

export interface PaintedSkeleton {
  width: number;
  height: number;
  anchorsByTime: readonly (readonly PaintedAnchor[])[];
}

export interface MaterialCell {
  id: string;
  kind: 'ordered' | 'resonant' | 'residual' | 'transient' | 'mixed';
  residualStrength?: number;
  transientStrength?: number;
}

export interface MaterialAllocation {
  timeIndex: number;
  cellIds: readonly string[];
  weights: ArrayLike<number>;
}

/** How strongly the analysed audio material wants each layer. */
export interface MaterialReading {
  roleWeights?: LayerScores;
  donorMaterialLoad?: number;
  carrierRespect: number;
  transientPulse: number;
  residualDust: number;
  releaseBias: number;
  bodyContinuity: number;
}

export interface CarrierSources {
  skeleton: PaintedSkeleton;
  bindingPreview: readonly Pick<AnchorBinding, 'carrierAnchorId' | 'donorCellIds' | 'weights'>[];
  donorAtlas: Pick<DonorTimbreAtlas, 'cells'> | null | undefined;
  materialField: { cells: readonly MaterialCell[] } | null | undefined;
  materialAllocationPreview: { allocations: readonly MaterialAllocation[] } | null | undefined;
  materialInterpretationProfile?: { carrierReading: MaterialReading } | null;
}

/** The sources with every lookup done once. */
export interface CarrierScene {
  width: number;
  height: number;
  columns: readonly (readonly PaintedAnchor[])[];
  donorsOf(anchor: PaintedAnchor): readonly WeightedCell<DonorTimbreCell>[];
  isBound(anchor: PaintedAnchor): boolean;
  /** Material cells of a picture column; `allocated` counts entries whose cell is unknown as well. */
  materialAt(timeIndex: number): { allocated: number; cells: readonly WeightedCell<MaterialCell>[] };
  reading: MaterialReading | null;
}

export interface WeightedCell<T> {
  cell: T;
  weight: number;
}

const MIN_WEIGHT = 0.001;
const MIN_ANCHOR_ENERGY = 0.003;
const NO_MATERIAL = { allocated: 0, cells: [] as WeightedCell<MaterialCell>[] };

export const LAYER_OF_REGIME: Record<AnchorRegime, CarrierLayer> = {
  tonal: 'ordered',
  cluster: 'body',
  noise: 'residual',
  transient: 'transient',
};

export const LAYER_OF_MATERIAL: Record<MaterialCell['kind'], CarrierLayer> = {
  ordered: 'ordered',
  resonant: 'body',
  residual: 'residual',
  transient: 'transient',
  mixed: 'body',
};

export const noScores = (): LayerScores => ({ ordered: 0, body: 0, residual: 0, transient: 0 });

/** Pairs cell ids with their weights; drops weights that are too small and cells that do not exist. */
function weighCells<T>(ids: readonly string[], weights: ArrayLike<number>, cells: ReadonlyMap<string, T>) {
  const known: WeightedCell<T>[] = [];
  let allocated = 0;
  ids.forEach((id, index) => {
    const weight = weights[index] ?? 0;
    if (!(weight > MIN_WEIGHT)) return;
    allocated += 1;
    const cell = cells.get(id);
    if (cell) known.push({ cell, weight });
  });
  return { allocated, cells: known };
}

export function readScene(sources: CarrierSources): CarrierScene {
  const { skeleton } = sources;
  const donorCells = new Map((sources.donorAtlas?.cells ?? []).map((cell) => [cell.id, cell] as const));
  const donorsByAnchor = new Map(
    sources.bindingPreview.map(
      (binding) => [binding.carrierAnchorId, weighCells(binding.donorCellIds, binding.weights, donorCells).cells] as const
    )
  );
  const materialCells = new Map((sources.materialField?.cells ?? []).map((cell) => [cell.id, cell] as const));
  const materialByTime = new Map(
    (sources.materialAllocationPreview?.allocations ?? []).map(
      (entry) => [entry.timeIndex, weighCells(entry.cellIds, entry.weights, materialCells)] as const
    )
  );
  const audible = (anchor: PaintedAnchor) =>
    anchor.energy > MIN_ANCHOR_ENERGY && Number.isFinite(anchor.centerHz) && anchor.centerHz > 20;
  const width = Math.max(1, skeleton.width || 1);
  return {
    width,
    height: Math.max(1, skeleton.height || 1),
    columns: Array.from({ length: width }, (_, timeIndex) => (skeleton.anchorsByTime[timeIndex] ?? []).filter(audible)),
    donorsOf: (anchor) => donorsByAnchor.get(anchor.id) ?? [],
    isBound: (anchor) => donorsByAnchor.has(anchor.id),
    materialAt: (timeIndex) => materialByTime.get(timeIndex) ?? NO_MATERIAL,
    reading: sources.materialInterpretationProfile?.carrierReading ?? null,
  };
}

/** Adds the layer wishes of the analysed audio, limited to `min..max`. */
export function addReading(scores: LayerScores, reading: MaterialReading | null, min: number, max: number): void {
  const roles = reading?.roleWeights;
  if (!roles) return;
  const influence = clampFinite(reading.donorMaterialLoad ?? 0.35, min, max);
  for (const layer of CARRIER_LAYERS) scores[layer] += roles[layer] * influence;
}

/** The layer an anchor plays in: its own regime, unless material, donor or reading weigh more than its energy. */
export function layerOfAnchor(scene: CarrierScene, anchor: PaintedAnchor): { layer: CarrierLayer; weight: number } {
  const scores = noScores();
  for (const { cell, weight } of scene.materialAt(anchor.timeIndex).cells) scores[LAYER_OF_MATERIAL[cell.kind]] += weight;
  for (const { cell, weight } of scene.donorsOf(anchor)) scores[LAYER_OF_REGIME[cell.regime]] += weight * 0.7;
  addReading(scores, scene.reading, 0.12, 0.62);

  let layer = LAYER_OF_REGIME[anchor.regime];
  let weight = Math.max(0.01, anchor.energy);
  if (scene.reading?.roleWeights) weight += (scene.reading.carrierRespect ?? 0) * 0.06;
  for (const candidate of CARRIER_LAYERS)
    if (scores[candidate] > weight) {
      layer = candidate;
      weight = scores[candidate];
    }
  return { layer, weight: clampFinite(weight, 0.01, 1) };
}

/* ---- numbers and curves ---- */

export function weightedMean<T>(items: readonly T[], weight: (item: T) => number, value: (item: T) => number, fallback = 0): number {
  let sum = 0;
  let total = 0;
  for (const item of items) {
    const w = weight(item);
    sum += value(item) * w;
    total += w;
  }
  return total > 1e-6 ? sum / total : fallback;
}

export const sumOf = <T>(items: readonly T[], value: (item: T) => number): number =>
  items.reduce((sum, item) => sum + value(item), 0);

/** Energy-weighted character of the anchors of one picture column. */
export function columnCharacter(anchors: readonly PaintedAnchor[]) {
  const mean = (value: (anchor: PaintedAnchor) => number) => weightedMean(anchors, (anchor) => anchor.energy, value);
  return {
    meanEnergy: sumOf(anchors, (anchor) => anchor.energy) / anchors.length,
    continuity: mean((anchor) => anchor.continuity),
    roughness: mean((anchor) => 1 - anchor.ridgeness),
    transientness: mean((anchor) => (anchor.regime === 'transient' ? 1 : 0)),
  };
}

/** Linear resampling, limited to -1..1. */
export function resampleCurve(values: readonly number[], count: number): number[] {
  const last = values.length - 1;
  if (last < 0) return new Array<number>(count).fill(0);
  if (values.length === count) return values.map((value) => clampFinite(value, -1, 1));
  return Array.from({ length: count }, (_, index) => {
    const at = (index / (count - 1)) * last;
    const left = Math.floor(at);
    const mix = at - left;
    return clampFinite(values[left] * (1 - mix) + values[Math.min(last, left + 1)] * mix, -1, 1);
  });
}

/** Values relative to their maximum, 0..1. */
export function relativeToPeak(values: readonly number[]): number[] {
  const peak = Math.max(1e-4, ...values);
  return values.map((value) => clampFinite(value / peak, 0, 1));
}

/** A LocalField with one curve for dynamics and one for pitch. Every deformation owns its arrays, because editors change them. */
export function curveField(id: string, dynamics: readonly number[], pitch: readonly number[], smoothing: number): LocalFieldState {
  const deformation = (curve: readonly number[]): LocalFieldDeformation => ({
    resolution: curve.length,
    curve: [...curve],
    interior: [...curve],
    xOffsets: new Array<number>(curve.length).fill(0),
    smoothing,
  });
  const edges = (curve: readonly number[]) => ({ left: curve[0], right: curve[curve.length - 1] });
  const slot = (curve: readonly number[]): LocalFieldTargetSlot => ({ edgeHandles: edges(curve), deformation: deformation(curve) });
  return {
    id,
    geometryKind: 'linear-strip',
    interpreterKind: 'dynamic-fade',
    enabled: true,
    bypassed: false,
    referenceLevel: 0,
    range: { startRatio: 0, endRatio: 1 },
    edgeHandles: edges(dynamics),
    baseCurve: { kind: 'smooth' },
    deformation: deformation(dynamics),
    targetSlots: { 'dynamic-fade': slot(dynamics), 'pitch-elastic': slot(pitch) },
  };
}
