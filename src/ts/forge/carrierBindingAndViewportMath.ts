/**
 * Pure, DOM-free Forge Carrier-Donor Binding, Continuity Graph, Anchor Slot Allocation,
 * Material Field Rasterization, Viewport Projection & Time-Window Math.
 *
 * Compiled into `js-019-xen-room-lab` (`__XenTs_carrierBindingAndViewportMath`).
 * Preserves exact behavioral parity with `src/rooms/02b2_lab_canvas_viewport_and_renderer.js`.
 */

import type {
  AnchorBinding,
  AnchorRegime,
  CarrierAnchor,
  DonorPhase,
  DonorRegister,
  DonorTimbreAtlas,
  DonorTimbreCell,
} from './donorTimbreAtlas';
import type {
  AnchorLink,
  AnchorSlot,
  AnchorSlots,
  BindingCell,
  BindingCells,
  CellAllocation,
  CellAllocations,
  CellKind,
  SlotAnchor,
} from './carrierBinding';
import type { ForgeViewportState } from './forgeStateReducers';
import type { TransferProfileResult } from '../runtime/carrierBodyProfiles';

export interface ViewportSize {
  width: number;
  height: number;
}

export interface TimeWindow {
  startSec: number;
  durationSec: number;
}

export interface ContinuityConfig {
  maxDeltaBins: number;
  maxBandwidthRatio: number;
  minScore: number;
  maxLinksPerAnchor: number;
}

export interface ContinuityAnchor {
  id: string;
  centerBin: number;
  energy: number;
  bandwidthBins: number;
  regime: AnchorRegime;
}

export interface ContinuitySkeleton {
  anchorsByTime: readonly (readonly ContinuityAnchor[] | undefined)[];
}

export interface ContinuityLink extends AnchorLink {
  deltaBins: number;
}

export interface AnchorContinuityGraph {
  links: ContinuityLink[];
}

export interface CarrierSkeletonWithAnchors {
  anchorsByTime: readonly (readonly CarrierAnchor[])[];
}

export interface AnchorBindingSummary {
  bindingCount: number;
  meanConfidence: number;
  meanCellsPerBinding: number;
  strongestCarrierHz: number | null;
  dominantRegisterCounts: Record<DonorRegister, number>;
  dominantPhaseCounts: Record<DonorPhase, number>;
  dominantRegimeCounts: Record<AnchorRegime, number>;
}

export interface AnchorSlotsSkeletonInput {
  width: number;
  height: number;
  durationSec: number;
  anchorsByTime: readonly (readonly SlotAnchor[] | undefined)[];
}

export interface AnchorSlotsSummary {
  slotCount: number;
  peakPolyphony: number;
  meanAnchorsPerSlot: number;
  meanDensity: number;
  sparseSlotRatio: number;
  denseSlotRatio: number;
}

export interface CellAllocationsSummary {
  allocationCount: number;
  meanConfidence: number;
  meanLeakRisk: number;
  meanCellsPerAllocation: number;
}

export interface BindingCellsSummary {
  cellCount: number;
  kindCounts: Record<CellKind, number>;
  meanSequenceRecoverability: number;
  meanProsodicTrace: number;
  meanCellEntanglement: number;
  meanOrderedStrength: number;
  strongOrderedRatio: number;
  meanResonanceStrength: number;
  strongResonantRatio: number;
  meanResonanceSharpness: number;
  meanResidualStrength: number;
  strongResidualRatio: number;
  meanResidualFlatness: number;
  meanNoiseColorCentroid: number;
  meanTransientStrength: number;
  strongTransientRatio: number;
  meanOnsetSharpness: number;
  meanOnsetSpread: number;
  meanDecayTightness: number;
  meanOverallLeakRisk: number;
  highLeakRatio: number;
  meanRecommendedSuppression: number;
}

export interface MaterialFieldLayerWeights {
  ordered: number;
  body: number;
  residual: number;
  transient: number;
}

export interface MaterialFieldBuildInput {
  width: number;
  height: number;
  durationSec: number;
  sourceSignature: string;
  presenceEnergy: ArrayLike<number>;
  anchorsByTime: readonly (readonly SlotAnchor[])[];
  materialFieldCells?: readonly BindingCell[];
  allocations?: readonly CellAllocation[];
}

export interface CarrierDonorMaterialField {
  width: number;
  height: number;
  durationSec: number;
  carrierTrace: Float32Array;
  orderedField: Float32Array;
  bodyField: Float32Array;
  residualField: Float32Array;
  transientField: Float32Array;
  compositeField: Float32Array;
  builtFromSignature: string;
}

export const DEFAULT_CONTINUITY_CONFIG: Readonly<ContinuityConfig> = Object.freeze({
  maxDeltaBins: 18,
  maxBandwidthRatio: 3.2,
  minScore: 0.32,
  maxLinksPerAnchor: 2,
});

export function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

export function meanNumbers(values: readonly number[]): number {
  if (!values.length) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i];
  return sum / values.length;
}

function meanArrayLike(values: ArrayLike<number> | null | undefined): number {
  if (!values || !values.length) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i] ?? 0;
  return sum / values.length;
}

/* ---- Viewport Projection ---- */

export function clampForgeHorizontalViewport(
  view: ForgeViewportState,
  canvasWidth: number,
  spectralWidth: number
): ForgeViewportState {
  const width = Math.max(1, canvasWidth);
  const spectral = Math.max(1, spectralWidth);
  const span = Number.isFinite(view.spanX)
    ? Math.max(0.005, Math.min(1, view.autoFitX ? 1 : (view.spanX as number)))
    : null;
  const zoom = span
    ? width / (spectral * span)
    : Math.max(Number.isFinite(view.zoomX) && view.zoomX > 0 ? view.zoomX : 1, width / spectral);
  const offset = span ? (view.startX || 0) * spectral : view.offsetX || 0;
  return {
    ...view,
    zoomX: zoom,
    offsetX: Math.max(0, Math.min(offset, Math.max(0, spectral - width / zoom))),
  };
}

export function resizeForgeViewportProjection(
  view: ForgeViewportState,
  previous: ViewportSize | null | undefined,
  size: ViewportSize | null | undefined,
  spectralWidth: number,
  spectralHeight: number
): ForgeViewportState {
  if (!size || size.width <= 0 || size.height <= 0) return view;
  let next: ForgeViewportState = { ...view };
  if (Number.isFinite(view.spanX) || view.autoFitX) {
    const span = view.autoFitX ? 1 : Math.max(0.005, Math.min(1, view.spanX || 1));
    const start = Math.max(0, Math.min(1 - span, view.startX || 0));
    next = {
      ...next,
      zoomX: size.width / (spectralWidth * span),
      offsetX: start * spectralWidth,
      spanX: span,
      startX: start,
      autoFitX: span >= 0.999999,
    };
  } else if (previous && previous.width > 0) {
    next.zoomX = Math.max(0.001, (view.zoomX * size.width) / previous.width);
  } else {
    next = {
      ...next,
      zoomX: size.width / spectralWidth,
      offsetX: 0,
      spanX: 1,
      startX: 0,
      autoFitX: true,
    };
  }
  if (view.autoFitY) {
    next = { ...next, zoomY: size.height / spectralHeight, offsetY: 0 };
  } else if (previous && previous.height > 0 && previous.height !== size.height) {
    next.zoomY = Math.max(0.001, (view.zoomY * size.height) / previous.height);
  } else if (
    (!previous || !previous.height) &&
    Math.abs((view.zoomY || 1) - 1) < 0.001 &&
    Math.abs(view.offsetY || 0) < 0.001
  ) {
    next.zoomY = size.height / spectralHeight;
  }
  return clampForgeHorizontalViewport(next, size.width, spectralWidth);
}

/* ---- Time Window Interval Math ---- */

export function clampTimeWindow(
  startSec: number,
  durationSec: number,
  totalDurationSec: number,
  minDurationSec = 0.05
): TimeWindow {
  const total = Math.max(minDurationSec, totalDurationSec || minDurationSec);
  const clampedDuration = Math.max(minDurationSec, Math.min(durationSec, total));
  return {
    startSec: Math.max(0, Math.min(total - clampedDuration, startSec)),
    durationSec: clampedDuration,
  };
}

export function expandTimeWindow(
  startSec: number,
  durationSec: number,
  totalDurationSec: number,
  factor = 2.2
): TimeWindow {
  const expanded = Math.max(0.15, Math.min(totalDurationSec, durationSec * factor));
  const center = startSec + durationSec * 0.5;
  return clampTimeWindow(center - expanded * 0.5, expanded, totalDurationSec, 0.15);
}

export function timeWindowEnd(win: TimeWindow): number {
  return win.startSec + win.durationSec;
}

export function intersectTimeWindows(a: TimeWindow, b: TimeWindow): TimeWindow | null {
  const start = Math.max(a.startSec, b.startSec);
  const end = Math.min(timeWindowEnd(a), timeWindowEnd(b));
  return end <= start ? null : { startSec: start, durationSec: end - start };
}

export function isTimeWindowContained(inner: TimeWindow, outer: TimeWindow): boolean {
  return inner.startSec >= outer.startSec && timeWindowEnd(inner) <= timeWindowEnd(outer);
}

/* ---- Anchor Binding Summary & Continuity Graph ---- */

export function summarizeAnchorBindings(
  skeleton: CarrierSkeletonWithAnchors,
  bindings: readonly AnchorBinding[]
): AnchorBindingSummary {
  const count = bindings.length;
  const meanConfidence =
    count > 0 ? bindings.reduce((acc, item) => acc + item.confidence, 0) / count : 0;
  const meanCellsPerBinding =
    count > 0 ? bindings.reduce((acc, item) => acc + item.donorCellIds.length, 0) / count : 0;
  const anchorById = new Map<string, CarrierAnchor>();
  for (const frame of skeleton.anchorsByTime) {
    for (const anchor of frame) anchorById.set(anchor.id, anchor);
  }
  let strongestCarrierHz: number | null = null;
  let bestConfidence = -1;
  const dominantRegisterCounts: Record<DonorRegister, number> = { low: 0, mid: 0, high: 0 };
  const dominantPhaseCounts: Record<DonorPhase, number> = { attack: 0, sustain: 0, release: 0 };
  const dominantRegimeCounts: Record<AnchorRegime, number> = {
    tonal: 0,
    cluster: 0,
    noise: 0,
    transient: 0,
  };
  for (const binding of bindings) {
    dominantRegisterCounts[binding.dominantRegister] += 1;
    dominantPhaseCounts[binding.dominantPhase] += 1;
    dominantRegimeCounts[binding.dominantRegime] += 1;
    if (binding.confidence > bestConfidence) {
      bestConfidence = binding.confidence;
      strongestCarrierHz = anchorById.get(binding.carrierAnchorId)?.centerHz ?? null;
    }
  }
  return {
    bindingCount: count,
    meanConfidence,
    meanCellsPerBinding,
    strongestCarrierHz,
    dominantRegisterCounts,
    dominantPhaseCounts,
    dominantRegimeCounts,
  };
}

export function scoreAnchorContinuity(
  from: ContinuityAnchor,
  to: ContinuityAnchor,
  config: ContinuityConfig = DEFAULT_CONTINUITY_CONFIG
): number {
  const deltaBins = Math.abs(to.centerBin - from.centerBin);
  if (deltaBins > config.maxDeltaBins) return 0;
  const binScore = Math.max(0, 1 - deltaBins / config.maxDeltaBins);
  const energyScore =
    1 -
    Math.min(
      1,
      Math.abs(from.energy - to.energy) / Math.max(0.001, Math.max(from.energy, to.energy))
    );
  const bwA = Math.max(1, from.bandwidthBins);
  const bwB = Math.max(1, to.bandwidthBins);
  const bwRatio = Math.max(bwA, bwB) / Math.min(bwA, bwB);
  if (bwRatio > config.maxBandwidthRatio) return 0;
  const bwScore = Math.max(0, 1 - (bwRatio - 1) / Math.max(0.001, config.maxBandwidthRatio - 1));
  const regimeScore =
    from.regime === to.regime
      ? 1
      : (from.regime === 'tonal' && to.regime === 'cluster') ||
          (from.regime === 'cluster' && to.regime === 'tonal')
        ? 0.74
        : (from.regime === 'transient' && to.regime === 'tonal') ||
            (from.regime === 'tonal' && to.regime === 'transient')
          ? 0.56
          : 0.4;
  return binScore * 0.42 + energyScore * 0.16 + bwScore * 0.18 + regimeScore * 0.24;
}

export function buildAnchorContinuityGraph(
  skeleton: ContinuitySkeleton,
  config?: Partial<ContinuityConfig>
): AnchorContinuityGraph {
  const opts: ContinuityConfig = { ...DEFAULT_CONTINUITY_CONFIG, ...(config ?? {}) };
  const links: ContinuityLink[] = [];
  for (let frameIdx = 0; frameIdx < skeleton.anchorsByTime.length - 1; frameIdx += 1) {
    const current = skeleton.anchorsByTime[frameIdx] ?? [];
    const next = skeleton.anchorsByTime[frameIdx + 1] ?? [];
    for (const from of current) {
      const candidates = next
        .map((to) => ({
          fromAnchorId: from.id,
          toAnchorId: to.id,
          continuityScore: scoreAnchorContinuity(from, to, opts),
          deltaBins: Math.abs(to.centerBin - from.centerBin),
        }))
        .filter((link) => link.continuityScore >= opts.minScore)
        .sort((a, b) => b.continuityScore - a.continuityScore || a.deltaBins - b.deltaBins)
        .slice(0, opts.maxLinksPerAnchor);
      links.push(...candidates);
    }
  }
  return { links };
}

/* ---- Anchor Slots & Summary ---- */

function sumContinuityByAnchor(
  graph: { links: readonly AnchorLink[] } | null | undefined
): Map<string, number> {
  const totals = new Map<string, number>();
  if (!graph) return totals;
  for (const link of graph.links) {
    totals.set(link.fromAnchorId, (totals.get(link.fromAnchorId) ?? 0) + link.continuityScore);
    totals.set(link.toAnchorId, (totals.get(link.toAnchorId) ?? 0) + link.continuityScore);
  }
  return totals;
}

function cloneSlotAnchor(anchor: SlotAnchor): SlotAnchor {
  return {
    id: anchor.id,
    timeIndex: anchor.timeIndex,
    centerBin: anchor.centerBin,
    centerHz: anchor.centerHz,
    energy: anchor.energy,
    bandwidthBins: anchor.bandwidthBins,
    regime: anchor.regime,
    clusterId: anchor.clusterId,
  };
}

function computeSlotDensity(anchors: readonly SlotAnchor[]): number {
  if (!anchors.length) return 0;
  const count = anchors.length;
  const energySum = anchors.reduce((acc, item) => acc + Math.max(0, item.energy), 0);
  const meanBw = anchors.reduce((acc, item) => acc + Math.max(0, item.bandwidthBins), 0) / count;
  const raw = count * 0.45 + Math.min(2, energySum) * 0.35 + Math.min(6, meanBw) * 0.2;
  return clampUnit(raw / 3);
}

function computeSlotEnergy(anchors: readonly SlotAnchor[]): number {
  return anchors.reduce((acc, item) => acc + Math.max(0, item.energy), 0);
}

function computeSlotContinuityStrength(
  anchors: readonly SlotAnchor[],
  scores: ReadonlyMap<string, number>
): number {
  if (!anchors.length) return 0;
  return anchors.reduce((acc, item) => acc + (scores.get(item.id) ?? 0), 0) / anchors.length;
}

export function buildAnchorSlots(
  skeleton: AnchorSlotsSkeletonInput,
  graph: { links: readonly AnchorLink[] } | null | undefined
): AnchorSlots {
  const scores = sumContinuityByAnchor(graph);
  const slots: AnchorSlot[] = skeleton.anchorsByTime.map((frame, timeIndex) => {
    const anchors = frame ?? [];
    return {
      timeIndex,
      anchors: anchors.map(cloneSlotAnchor),
      density: computeSlotDensity(anchors),
      totalEnergy: computeSlotEnergy(anchors),
      continuityStrength: computeSlotContinuityStrength(anchors, scores),
    };
  });
  return {
    width: skeleton.width,
    height: skeleton.height,
    durationSec: skeleton.durationSec,
    slots,
  };
}

export function summarizeAnchorSlots(anchorSlots: AnchorSlots): AnchorSlotsSummary {
  const count = anchorSlots.slots.length;
  if (!count) {
    return {
      slotCount: 0,
      peakPolyphony: 0,
      meanAnchorsPerSlot: 0,
      meanDensity: 0,
      sparseSlotRatio: 0,
      denseSlotRatio: 0,
    };
  }
  let peakPolyphony = 0;
  let anchorSum = 0;
  let densitySum = 0;
  let sparseCount = 0;
  let denseCount = 0;
  for (const slot of anchorSlots.slots) {
    const n = slot.anchors.length;
    if (n > peakPolyphony) peakPolyphony = n;
    anchorSum += n;
    densitySum += slot.density;
    if (slot.density < 0.25) sparseCount += 1;
    if (slot.density > 0.66) denseCount += 1;
  }
  return {
    slotCount: count,
    peakPolyphony,
    meanAnchorsPerSlot: anchorSum / count,
    meanDensity: densitySum / count,
    sparseSlotRatio: sparseCount / count,
    denseSlotRatio: denseCount / count,
  };
}

/* ---- Binding Cell Scoring & Allocation ---- */

function dominantSlotRegime(slot: AnchorSlot): AnchorRegime {
  if (!slot.anchors.length) return 'noise';
  const weights: Record<AnchorRegime, number> = {
    tonal: 0,
    cluster: 0,
    noise: 0,
    transient: 0,
  };
  for (const anchor of slot.anchors) weights[anchor.regime] += anchor.energy || 1;
  const entries = Object.entries(weights) as [AnchorRegime, number][];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0]?.[0] ?? 'noise';
}

function scoreRegimeTransferFit(
  slotRegime: AnchorRegime,
  cell: BindingCell,
  profile: TransferProfileResult
): number {
  const focus = profile.detail.anchorFocus;
  const freedom = profile.detail.inharmonicFreedom;
  if (slotRegime === cell.regime) return 0.85 + focus * 0.15;
  if (
    (slotRegime === 'cluster' && cell.regime === 'noise') ||
    (slotRegime === 'noise' && cell.regime === 'cluster')
  ) {
    return 0.55 + freedom * 0.25;
  }
  if (
    (slotRegime === 'tonal' && cell.kind === 'ordered') ||
    (slotRegime === 'transient' && cell.kind === 'transient')
  ) {
    return 0.65 + focus * 0.2;
  }
  return 0.2 + freedom * 0.2;
}

function scoreDensityTransferFit(
  density: number,
  cell: BindingCell,
  profile: TransferProfileResult
): number {
  switch (cell.kind) {
    case 'transient':
      return density < 0.3 + profile.detail.bandwidthSpread * 0.3
        ? 1
        : 0.45 + profile.detail.transientLoad * 0.2;
    case 'residual':
      return density > 0.25
        ? 0.65 + profile.detail.residualLoad * 0.3
        : 0.45 + profile.detail.bandwidthSpread * 0.2;
    case 'resonant':
      return density > 0.15
        ? 0.55 + profile.detail.resonanceLoad * 0.35
        : 0.45 + profile.detail.anchorFocus * 0.15;
    case 'ordered':
      return density < 0.75
        ? 0.45 + (1 - profile.detail.orderednessPenalty) * 0.4
        : 0.35 + profile.detail.zoneCoupling * 0.15;
    case 'mixed':
    default:
      return 0.4 + profile.detail.zoneCoupling * 0.2 + profile.detail.inharmonicFreedom * 0.15;
  }
}

function computeCellLeakPenalty(
  cell: BindingCell,
  profile: TransferProfileResult
): number {
  const trace =
    cell.sequenceRecoverability * (0.25 + profile.detail.sequenceDecoupling * 0.55) +
    cell.prosodicTrace * (0.2 + profile.detail.prosodySuppression * 0.65) +
    cell.cellEntanglement * (0.1 + profile.detail.cellDisentanglement * 0.55);
  const leak =
    (cell.overallLeakRisk ?? 0) * (0.45 + profile.detail.orderednessPenalty * 0.35) +
    (cell.recommendedSuppression ?? 0) * (0.25 + profile.detail.prosodySuppression * 0.35);
  return clampUnit((trace / 1.75) * 0.45 + leak * 0.55);
}

function scoreSlotCellBinding(
  slot: AnchorSlot,
  slotRegime: AnchorRegime,
  cell: BindingCell,
  profile: TransferProfileResult
): number {
  const regimeFit = scoreRegimeTransferFit(slotRegime, cell, profile);
  const densityFit = scoreDensityTransferFit(slot.density, cell, profile);
  const energyTerm = clampUnit(slot.totalEnergy / Math.max(1, slot.anchors.length));
  const continuityTerm = clampUnit(slot.continuityStrength);
  const score =
    regimeFit * 0.35 +
    densityFit * 0.25 +
    energyTerm * 0.2 +
    continuityTerm * (0.08 + profile.detail.continuityFidelity * 0.08) +
    clampUnit(slot.anchors.length / 6) * (0.06 + profile.detail.polyAnchorBlend * 0.12) -
    computeCellLeakPenalty(cell, profile) * (0.18 + profile.detail.orderednessPenalty * 0.32);
  return Math.max(0, score);
}

function normalizeWeights(scores: readonly number[]): Float32Array {
  const sum = scores.reduce((acc, value) => acc + value, 0);
  if (sum <= 0) return new Float32Array(scores.length);
  const out = new Float32Array(scores.length);
  for (let i = 0; i < scores.length; i += 1) out[i] = scores[i] / sum;
  return out;
}

export function allocateBindingCellsToSlots(
  anchorSlots: AnchorSlots,
  bindingCells: BindingCells,
  profile: TransferProfileResult
): CellAllocations {
  const allocations: CellAllocation[] = [];
  for (const slot of anchorSlots.slots) {
    if (!slot.anchors.length || !bindingCells.cells.length) continue;
    const regime = dominantSlotRegime(slot);
    const ranked = bindingCells.cells
      .map((cell) => ({ cell, score: scoreSlotCellBinding(slot, regime, cell, profile) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    if (!ranked.length) continue;
    const weights = normalizeWeights(ranked.map((entry) => entry.score));
    const leakRisk = meanNumbers(ranked.map((entry) => computeCellLeakPenalty(entry.cell, profile)));
    const confidence = meanNumbers(ranked.map((entry) => entry.score));
    allocations.push({
      timeIndex: slot.timeIndex,
      anchorIds: slot.anchors.map((anchor) => anchor.id),
      cellIds: ranked.map((entry) => entry.cell.id),
      weights,
      confidence,
      leakRisk,
    });
  }
  return { allocations };
}

export function summarizeCellAllocations(allocations: CellAllocations): CellAllocationsSummary {
  const count = allocations.allocations.length;
  if (!count) {
    return {
      allocationCount: 0,
      meanConfidence: 0,
      meanLeakRisk: 0,
      meanCellsPerAllocation: 0,
    };
  }
  const meanConfidence =
    allocations.allocations.reduce((acc, item) => acc + item.confidence, 0) / count;
  const meanLeakRisk =
    allocations.allocations.reduce((acc, item) => acc + item.leakRisk, 0) / count;
  const meanCellsPerAllocation =
    allocations.allocations.reduce((acc, item) => acc + item.cellIds.length, 0) / count;
  return {
    allocationCount: count,
    meanConfidence,
    meanLeakRisk,
    meanCellsPerAllocation,
  };
}

/* ---- Donor Atlas -> Binding Cells ---- */

export function classifyDonorCellKind(cell: DonorTimbreCell): CellKind {
  const residualScore = cell.residualModel
    ? Math.max(
        0,
        cell.residualModel.meanResidualStrength *
          (0.55 + cell.residualModel.meanResidualFlatness * 0.45)
      )
    : meanArrayLike(cell.meanResidualBands);
  const resonantScore = cell.resonanceModel
    ? Math.max(
        0,
        cell.resonanceModel.meanResonanceStrength *
          (0.6 + cell.resonanceModel.meanResonanceSharpness * 0.4)
      )
    : meanArrayLike(cell.meanFormantEnvelope);
  const transientScore = cell.transientModel
    ? Math.max(
        0,
        cell.transientModel.meanTransientStrength *
          (0.5 +
            cell.transientModel.meanOnsetSharpness * 0.3 +
            cell.transientModel.meanDecayTightness * 0.2)
      )
    : meanArrayLike(cell.meanModulationProfile);
  const orderedScore = cell.orderedModel
    ? Math.max(
        0,
        cell.orderedModel.meanOrderedness * (1 - cell.orderedModel.meanInharmonicSpread * 0.6)
      )
    : meanArrayLike(cell.meanRelativeSpectralEnvelope);
  const suppression = cell.leakAuditModel
    ? Math.max(
        cell.leakAuditModel.meanRecommendedSuppression,
        cell.leakAuditModel.meanOverallLeakRisk * 0.85
      )
    : cell.prosodicTrace * 0.45 + cell.sequenceRecoverability * 0.35 + cell.cellEntanglement * 0.2;

  const ranked: [CellKind, number][] = [
    ['ordered', Math.max(0, orderedScore - suppression)],
    ['resonant', resonantScore],
    ['residual', residualScore],
    ['transient', transientScore],
  ];
  ranked.sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  if (!top) return 'mixed';
  const [topKind, topScore] = top;
  const secondScore = ranked[1]?.[1] ?? 0;
  return topScore <= 0.05 || Math.abs(topScore - secondScore) < 0.05 ? 'mixed' : topKind;
}

function projectDonorCellToBindingCell(cell: DonorTimbreCell): BindingCell {
  return {
    id: cell.id,
    register: cell.register,
    regime: cell.regime,
    kind: classifyDonorCellKind(cell),
    relativeEnvelope: cell.meanRelativeSpectralEnvelope,
    residualProfile: cell.meanResidualBands,
    resonanceProfile: cell.meanFormantEnvelope,
    transientProfile: cell.meanModulationProfile,
    sequenceRecoverability: cell.sequenceRecoverability,
    prosodicTrace: cell.prosodicTrace,
    cellEntanglement: cell.cellEntanglement,
    orderedStrength: cell.orderedModel?.meanOrderedness,
    orderedInharmonicSpread: cell.orderedModel?.meanInharmonicSpread,
    orderedPartialWeights: cell.orderedModel?.meanPartialWeights,
    orderedSpectralSlope: cell.orderedModel?.meanSpectralSlope,
    orderedOddEvenBalance: cell.orderedModel?.meanOddEvenBalance,
    resonanceStrength: cell.resonanceModel?.meanResonanceStrength,
    resonanceSharpness: cell.resonanceModel?.meanResonanceSharpness,
    resonancePeakCenters: cell.resonanceModel?.meanPeakCenters,
    resonancePeakWeights: cell.resonanceModel?.meanPeakWeights,
    resonancePeakWidths: cell.resonanceModel?.meanPeakWidths,
    resonanceBodyCentroid: cell.resonanceModel?.meanBodyCentroid,
    residualStrength: cell.residualModel?.meanResidualStrength,
    residualFlatness: cell.residualModel?.meanResidualFlatness,
    noiseColorCentroid: cell.residualModel?.meanNoiseColorCentroid,
    transientStrength: cell.transientModel?.meanTransientStrength,
    onsetSharpness: cell.transientModel?.meanOnsetSharpness,
    onsetSpread: cell.transientModel?.meanOnsetSpread,
    decayTightness: cell.transientModel?.meanDecayTightness,
    overallLeakRisk: cell.leakAuditModel?.meanOverallLeakRisk,
    recommendedSuppression: cell.leakAuditModel?.meanRecommendedSuppression,
  };
}

export function buildBindingCellsFromAtlas(atlas: Pick<DonorTimbreAtlas, 'cells'>): BindingCells {
  return { cells: atlas.cells.map(projectDonorCellToBindingCell) };
}

export function summarizeBindingCells(bindingCells: BindingCells): BindingCellsSummary {
  const kindCounts: Record<CellKind, number> = {
    ordered: 0,
    resonant: 0,
    residual: 0,
    transient: 0,
    mixed: 0,
  };
  const count = bindingCells.cells.length;
  if (!count) {
    return {
      cellCount: 0,
      kindCounts,
      meanSequenceRecoverability: 0,
      meanProsodicTrace: 0,
      meanCellEntanglement: 0,
      meanOrderedStrength: 0,
      strongOrderedRatio: 0,
      meanResonanceStrength: 0,
      strongResonantRatio: 0,
      meanResonanceSharpness: 0,
      meanResidualStrength: 0,
      strongResidualRatio: 0,
      meanResidualFlatness: 0,
      meanNoiseColorCentroid: 0,
      meanTransientStrength: 0,
      strongTransientRatio: 0,
      meanOnsetSharpness: 0,
      meanOnsetSpread: 0,
      meanDecayTightness: 0,
      meanOverallLeakRisk: 0,
      highLeakRatio: 0,
      meanRecommendedSuppression: 0,
    };
  }
  let seqSum = 0;
  let prosodySum = 0;
  let entangleSum = 0;
  let orderedSum = 0;
  let strongOrdered = 0;
  let resSum = 0;
  let strongRes = 0;
  let resSharpSum = 0;
  let residSum = 0;
  let strongResid = 0;
  let residFlatSum = 0;
  let noiseColorSum = 0;
  let transSum = 0;
  let strongTrans = 0;
  let onsetSharpSum = 0;
  let onsetSpreadSum = 0;
  let decayTightSum = 0;
  let leakSum = 0;
  let highLeak = 0;
  let suppressSum = 0;

  for (const cell of bindingCells.cells) {
    kindCounts[cell.kind] += 1;
    seqSum += cell.sequenceRecoverability;
    prosodySum += cell.prosodicTrace;
    entangleSum += cell.cellEntanglement;
    const ord = cell.orderedStrength ?? 0;
    orderedSum += ord;
    if (ord > 0.55) strongOrdered += 1;
    const res = cell.resonanceStrength ?? 0;
    resSum += res;
    if (res > 0.48) strongRes += 1;
    resSharpSum += cell.resonanceSharpness ?? 0;
    const resid = cell.residualStrength ?? 0;
    residSum += resid;
    if (resid > 0.48) strongResid += 1;
    residFlatSum += cell.residualFlatness ?? 0;
    noiseColorSum += cell.noiseColorCentroid ?? 0;
    const trans = cell.transientStrength ?? 0;
    transSum += trans;
    if (trans > 0.48) strongTrans += 1;
    onsetSharpSum += cell.onsetSharpness ?? 0;
    onsetSpreadSum += cell.onsetSpread ?? 0;
    decayTightSum += cell.decayTightness ?? 0;
    const leak = cell.overallLeakRisk ?? 0;
    leakSum += leak;
    if (leak > 0.58) highLeak += 1;
    suppressSum += cell.recommendedSuppression ?? 0;
  }

  return {
    cellCount: count,
    kindCounts,
    meanSequenceRecoverability: seqSum / count,
    meanProsodicTrace: prosodySum / count,
    meanCellEntanglement: entangleSum / count,
    meanOrderedStrength: orderedSum / count,
    strongOrderedRatio: strongOrdered / count,
    meanResonanceStrength: resSum / count,
    strongResonantRatio: strongRes / count,
    meanResonanceSharpness: resSharpSum / count,
    meanResidualStrength: residSum / count,
    strongResidualRatio: strongResid / count,
    meanResidualFlatness: residFlatSum / count,
    meanNoiseColorCentroid: noiseColorSum / count,
    meanTransientStrength: transSum / count,
    strongTransientRatio: strongTrans / count,
    meanOnsetSharpness: onsetSharpSum / count,
    meanOnsetSpread: onsetSpreadSum / count,
    meanDecayTightness: decayTightSum / count,
    meanOverallLeakRisk: leakSum / count,
    highLeakRatio: highLeak / count,
    meanRecommendedSuppression: suppressSum / count,
  };
}

/* ---- Material Field Rasterization ---- */

export function splatVerticalKernel(
  target: Float32Array,
  width: number,
  height: number,
  timeIndex: number,
  centerBin: number,
  radius: number,
  weight: number
): void {
  const x = Math.max(0, Math.min(width - 1, Math.round(timeIndex)));
  const yCenter = Math.max(0, Math.min(height - 1, Math.round(centerBin)));
  const r = Math.max(0, Math.min(height, Math.round(radius)));
  const amp = Math.max(0, weight);
  if (amp <= 0) return;
  const yStart = Math.max(0, yCenter - r);
  const yEnd = Math.min(height - 1, yCenter + r);
  for (let y = yStart; y <= yEnd; y += 1) {
    const dist = Math.abs(y - yCenter);
    const falloff = r <= 0 ? 1 : 1 - dist / Math.max(1, r + 1);
    const idx = y * width + x;
    target[idx] = clampUnit((target[idx] ?? 0) + amp * falloff);
  }
}

export function normalizeFieldInPlace(field: Float32Array): Float32Array {
  let max = 0;
  for (let i = 0; i < field.length; i += 1) {
    const v = field[i] ?? 0;
    if (v > max) max = v;
  }
  if (max <= 1e-6) return field;
  for (let i = 0; i < field.length; i += 1) {
    field[i] = clampUnit((field[i] ?? 0) / max);
  }
  return field;
}

function computeCellFieldWeights(
  cell: BindingCell | undefined,
  weight: number
): MaterialFieldLayerWeights {
  if (!cell) {
    return {
      ordered: weight * 0.2,
      body: weight * 0.28,
      residual: weight * 0.22,
      transient: weight * 0.12,
    };
  }
  const ordered = Math.max(
    cell.kind === 'ordered' ? 0.72 : 0,
    cell.orderedStrength ?? 0,
    cell.regime === 'tonal' ? 0.42 : 0
  );
  const body = Math.max(
    cell.kind === 'resonant' ? 0.72 : 0,
    cell.resonanceStrength ?? 0,
    cell.resonanceSharpness ? cell.resonanceSharpness * 0.55 : 0
  );
  const residual = Math.max(
    cell.kind === 'residual' ? 0.78 : 0,
    cell.residualStrength ?? 0,
    cell.regime === 'noise' ? 0.52 : 0
  );
  const transient = Math.max(
    cell.kind === 'transient' ? 0.82 : 0,
    cell.transientStrength ?? 0,
    cell.regime === 'transient' ? 0.56 : 0
  );
  const mixedBias = cell.kind === 'mixed' ? 0.24 : 0;
  return {
    ordered: weight * clampUnit(ordered + mixedBias),
    body: weight * clampUnit(body + mixedBias),
    residual: weight * clampUnit(residual + mixedBias),
    transient: weight * clampUnit(transient + mixedBias),
  };
}

function computeRegimeFallbackWeights(
  anchor: Pick<SlotAnchor, 'regime'>
): MaterialFieldLayerWeights {
  switch (anchor.regime) {
    case 'tonal':
      return { ordered: 0.74, body: 0.28, residual: 0.08, transient: 0.08 };
    case 'cluster':
      return { ordered: 0.22, body: 0.48, residual: 0.36, transient: 0.16 };
    case 'noise':
      return { ordered: 0.08, body: 0.22, residual: 0.72, transient: 0.18 };
    case 'transient':
      return { ordered: 0.12, body: 0.18, residual: 0.24, transient: 0.78 };
    default:
      return { ordered: 0.25, body: 0.3, residual: 0.25, transient: 0.15 };
  }
}

export function buildCarrierDonorMaterialField(
  input: MaterialFieldBuildInput
): CarrierDonorMaterialField {
  const width = Math.max(1, input.width || 1);
  const height = Math.max(1, input.height || 1);
  const size = width * height;
  const carrierTrace = new Float32Array(size);
  const orderedField = new Float32Array(size);
  const bodyField = new Float32Array(size);
  const residualField = new Float32Array(size);
  const transientField = new Float32Array(size);
  const compositeField = new Float32Array(size);

  const traceLen = Math.min(size, input.presenceEnergy.length);
  for (let i = 0; i < traceLen; i += 1) {
    carrierTrace[i] = clampUnit(input.presenceEnergy[i] ?? 0);
  }

  const cellMap = new Map<string, BindingCell>(
    (input.materialFieldCells ?? []).map((cell) => [cell.id, cell])
  );
  const allocationMap = new Map<number, CellAllocation>(
    (input.allocations ?? []).map((alloc) => [alloc.timeIndex, alloc])
  );

  for (const frame of input.anchorsByTime) {
    for (const anchor of frame) {
      const alloc = allocationMap.get(anchor.timeIndex);
      const radius = Math.max(1, Math.min(height / 4, Math.ceil(anchor.bandwidthBins * 0.75 + 1)));
      const energy = clampUnit(anchor.energy);
      let ordered = 0;
      let body = 0;
      let residual = 0;
      let transient = 0;

      if (alloc && alloc.cellIds.length) {
        for (let i = 0; i < alloc.cellIds.length; i += 1) {
          const cell = cellMap.get(alloc.cellIds[i]);
          const w = alloc.weights[i] ?? 0;
          const contributions = computeCellFieldWeights(cell, w);
          ordered += contributions.ordered;
          body += contributions.body;
          residual += contributions.residual;
          transient += contributions.transient;
        }
      } else {
        const fallback = computeRegimeFallbackWeights(anchor);
        ordered = fallback.ordered;
        body = fallback.body;
        residual = fallback.residual;
        transient = fallback.transient;
      }

      const scale = alloc ? 0.78 + alloc.confidence * 0.34 : 0.72;
      splatVerticalKernel(orderedField, width, height, anchor.timeIndex, anchor.centerBin, radius, energy * ordered * scale);
      splatVerticalKernel(bodyField, width, height, anchor.timeIndex, anchor.centerBin, radius + 1, energy * body * scale);
      splatVerticalKernel(
        residualField,
        width,
        height,
        anchor.timeIndex,
        anchor.centerBin,
        radius + 2,
        energy * residual * (0.72 + (alloc?.leakRisk ?? 0) * 0.18)
      );
      splatVerticalKernel(
        transientField,
        width,
        height,
        anchor.timeIndex,
        anchor.centerBin,
        Math.max(1, Math.floor(radius * 0.6)),
        energy * transient * scale
      );
    }
  }

  normalizeFieldInPlace(carrierTrace);
  normalizeFieldInPlace(orderedField);
  normalizeFieldInPlace(bodyField);
  normalizeFieldInPlace(residualField);
  normalizeFieldInPlace(transientField);

  for (let i = 0; i < size; i += 1) {
    compositeField[i] = clampUnit(
      carrierTrace[i] * 0.28 +
        orderedField[i] * 0.28 +
        bodyField[i] * 0.26 +
        residualField[i] * 0.2 +
        transientField[i] * 0.24
    );
  }
  normalizeFieldInPlace(compositeField);

  return {
    width,
    height,
    durationSec: input.durationSec,
    carrierTrace,
    orderedField,
    bodyField,
    residualField,
    transientField,
    compositeField,
    builtFromSignature: `carrier-donor-v2:${input.sourceSignature}`,
  };
}
