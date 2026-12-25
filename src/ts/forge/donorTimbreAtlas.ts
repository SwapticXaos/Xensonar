/* TS-MOD-28: donor timbre atlas and carrier binding.
   Donor atoms are grouped by register, phase and regime. Each group becomes a cell: trimmed mean envelopes, smoothed so that
   the donor's melody and phrasing cannot be recovered from them, plus a rating of what could still leak. The binding step
   gives every carrier anchor its best cells.

   Originals (origin/reference/ts-400.2, src/features/l3lab/spectralForge/):
     donorV2/buildDonorTimbreAtlas.ts, bindingV2/buildAnchorBindingPreview.ts, types/carrierDonorV2Types.ts
   Production source: src/forge/editor/03_synthetic_sound_engines.js (`lK`, `NB`, `e8e` and their private helpers).
   Zone: COLD (analysis on demand; no DOM, no timers). */

import { clampNumLo, meanOf } from '../core/numeric';

export type AnchorRegime = 'tonal' | 'cluster' | 'noise' | 'transient';
export type DonorPhase = 'attack' | 'sustain' | 'release';
export type DonorRegister = 'low' | 'mid' | 'high';

export interface CellPlace {
  register: DonorRegister;
  phase: DonorPhase;
  regime: AnchorRegime;
}

export interface CarrierAnchor {
  id: string;
  centerHz: number;
  bandwidthBins: number;
  energy: number;
  regime: AnchorRegime;
}

export interface CarrierSkeleton {
  anchorsByTime: readonly (readonly CarrierAnchor[])[];
}

export interface DonorTimbreAtom extends CellPlace {
  id: string;
  frameIndex: number;
  centerHz: number;
  relativeSpectralEnvelope: Float32Array;
  residualBands: Float32Array;
  formantEnvelope: Float32Array;
  modulationProfile: Float32Array;
  quality: number;
}

export interface OrderedFrame extends CellPlace {
  orderedness: number;
  partialWeights: Float32Array;
  spectralSlope: number;
  oddEvenBalance: number;
  inharmonicSpread: number;
}

export interface ResonanceFrame extends CellPlace {
  resonanceStrength: number;
  bodyCentroid: number;
  resonanceSharpness: number;
  resonanceProfile: Float32Array;
  peakCenters: Float32Array;
  peakWeights: Float32Array;
  peakWidths: Float32Array;
}

export interface ResidualFrame extends CellPlace {
  residualStrength: number;
  noiseColorCentroid: number;
  residualFlatness: number;
  residualProfile: Float32Array;
}

export interface TransientFrame extends CellPlace {
  transientStrength: number;
  onsetSharpness: number;
  onsetSpread: number;
  decayTightness: number;
  transientProfile: Float32Array;
}

export interface LeakAuditFrame extends CellPlace {
  pitchLeakRisk: number;
  prosodicLeakRisk: number;
  resonanceLeakRisk: number;
  articulationLeakRisk: number;
  overallLeakRisk: number;
  recommendedSuppression: number;
}

export interface TimbreTensor {
  sourceFrameCount: number;
  registerBoundariesHz: readonly number[];
  atoms: readonly DonorTimbreAtom[];
  orderedFrames?: readonly OrderedFrame[];
  resonanceFrames?: readonly ResonanceFrame[];
  residualFrames?: readonly ResidualFrame[];
  transientFrames?: readonly TransientFrame[];
  leakAuditFrames?: readonly LeakAuditFrame[];
}

export type DonorTimbreCell = ReturnType<typeof buildCell>;
export interface DonorTimbreAtlas {
  cells: DonorTimbreCell[];
  registerBoundariesHz: number[];
}

export interface AnchorBinding {
  carrierAnchorId: string;
  donorCellIds: string[];
  weights: Float32Array;
  confidence: number;
  dominantRegister: DonorRegister;
  dominantPhase: DonorPhase;
  dominantRegime: AnchorRegime;
}

const MAX_CELLS_PER_ANCHOR = 3;
const MIN_BINDING_SCORE = 0.24;
const MIN_MEMBERS_PER_CELL = 3;
const MAX_PITCH_LEAK_RISK = 0.92;
const MAX_SEQUENCE_RECOVERABILITY = 0.9;
const MAX_PROSODIC_TRACE = 0.88;
const TRIM_RATIO = 0.18;

const unit = (value: number): number => clampNumLo(value, 0, 1);

/* ---- vectors ---- */

/** Mean of a vector; missing entries count as 0. */
export function averageVector(values: ArrayLike<number>): number {
  if (!values.length) return 0;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i] ?? 0;
  return sum / values.length;
}

function normalizePeak(values: Float32Array): Float32Array {
  let max = 0;
  for (let i = 0; i < values.length; i += 1) max = Math.max(max, values[i]);
  const out = values.slice();
  if (max > 1e-6) for (let i = 0; i < out.length; i += 1) out[i] /= max;
  return out;
}

/** Triangular smoothing over ±radius bins. */
function smooth(values: Float32Array, radius: number): Float32Array {
  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i += 1) {
    let weighted = 0;
    let weights = 0;
    for (let at = Math.max(0, i - radius); at <= Math.min(values.length - 1, i + radius); at += 1) {
      const weight = radius + 1 - Math.abs(at - i);
      weighted += values[at] * weight;
      weights += weight;
    }
    out[i] = weighted / weights;
  }
  return out;
}

/** Mean per bin without the highest and lowest TRIM_RATIO of the members. */
function trimmedMean(vectors: readonly Float32Array[]): Float32Array {
  const out = new Float32Array(vectors[0].length);
  const trim = Math.floor(vectors.length * TRIM_RATIO);
  const column = new Float64Array(vectors.length);
  for (let i = 0; i < out.length; i += 1) {
    for (let v = 0; v < vectors.length; v += 1) column[v] = vectors[v][i] ?? 0;
    column.sort();
    let sum = 0;
    for (let v = trim; v < column.length - trim; v += 1) sum += column[v];
    out[i] = sum / (column.length - 2 * trim);
  }
  return out;
}

function meanVector(vectors: readonly Float32Array[]): Float32Array {
  const out = new Float32Array(vectors[0].length);
  for (const vector of vectors) for (let i = 0; i < out.length; i += 1) out[i] += vector[i] ?? 0;
  for (let i = 0; i < out.length; i += 1) out[i] /= vectors.length;
  return out;
}

function varianceAround(vectors: readonly Float32Array[], center: Float32Array): number {
  if (!center.length) return 0;
  let sum = 0;
  for (const vector of vectors)
    for (let i = 0; i < center.length; i += 1) {
      const diff = (vector[i] ?? 0) - center[i];
      sum += diff * diff;
    }
  return sum / (vectors.length * center.length);
}

/* ---- what could still be recovered from a cell ---- */

function measureFrames(atoms: readonly DonorTimbreAtom[], sourceFrameCount: number) {
  const frameCount = Math.max(1, sourceFrameCount);
  const frames = Array.from(new Set(atoms.map((atom) => atom.frameIndex))).sort((a, b) => a - b);
  const steps = frames.length - 1;
  let adjacency = 0;
  for (let i = 1; i < frames.length; i += 1) adjacency += unit(1 - (frames[i] - frames[i - 1] - 1) / 6);
  if (steps > 0) adjacency /= steps;
  const span = steps > 0 ? (frames[steps] - frames[0]) / Math.max(1, frameCount - 1) : 0;
  const tight = 1 - unit(span * 1.6);
  const rare = 1 - unit((frames.length / frameCount) * 8);
  return {
    cellEntanglement: unit(0.52 * tight + 0.28 * rare + 0.2 * adjacency),
    sequenceRecoverability: unit(0.5 * adjacency + 0.3 * tight + 0.2 * rare),
  };
}

/** High when neighbouring frames form a smooth, one-directional pitch line. */
function measureProsody(atoms: readonly DonorTimbreAtom[]): number {
  const sorted = atoms.slice().sort((a, b) => a.frameIndex - b.frameIndex);
  const steps: number[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    const gap = sorted[i].frameIndex - sorted[i - 1].frameIndex;
    if (gap > 0 && gap <= 3)
      steps.push(Math.log2(Math.max(1e-6, sorted[i].centerHz) / Math.max(1e-6, sorted[i - 1].centerHz)));
  }
  if (!steps.length) return 0;
  let bend = 0;
  for (let i = 1; i < steps.length; i += 1) bend += (steps[i] - steps[i - 1]) * (steps[i] - steps[i - 1]);
  if (steps.length > 1) bend /= steps.length - 1;
  const direction = Math.abs(steps.reduce((sum, step) => sum + Math.sign(step), 0)) / steps.length;
  return unit(
    0.34 * (steps.length / (sorted.length - 1)) +
      0.34 * direction +
      0.18 * unit(1 - meanOf(steps.map(Math.abs)) * 10) +
      0.14 * unit(1 - bend * 180)
  );
}

/* ---- cells ---- */

type CellHead = CellPlace & { cellId: string };

/** Averages the named fields of all frames; `null` if the cell has none. */
function summarize<F, R>(frames: readonly F[] | undefined, build: (mean: Reader<F>, vector: VectorReader<F>) => R): R | null {
  if (!frames?.length) return null;
  return build(
    (pick) => meanOf(frames.map(pick)),
    (pick) => meanVector(frames.map(pick))
  );
}
type Reader<F> = (pick: (frame: F) => number) => number;
type VectorReader<F> = (pick: (frame: F) => Float32Array) => Float32Array;

function groupByCell<T extends CellPlace>(items: readonly T[] | undefined): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items ?? []) {
    const key = `${item.register}-${item.phase}-${item.regime}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

interface CellFrames {
  ordered?: readonly OrderedFrame[];
  resonance?: readonly ResonanceFrame[];
  residual?: readonly ResidualFrame[];
  transient?: readonly TransientFrame[];
  leakAudit?: readonly LeakAuditFrame[];
}

function buildCell(id: string, atoms: readonly DonorTimbreAtom[], sourceFrameCount: number, frames: CellFrames) {
  const { register, phase, regime } = atoms[0];
  const { cellEntanglement: entangled, sequenceRecoverability: sequence } = measureFrames(atoms, sourceFrameCount);
  const prosody = measureProsody(atoms);

  // Envelope: blend towards its own smoothed shape, add smoothed formants, then flatten peaks.
  const rawEnvelope = normalizePeak(trimmedMean(atoms.map((atom) => atom.relativeSpectralEnvelope)));
  const rawFormants = normalizePeak(trimmedMean(atoms.map((atom) => atom.formantEnvelope)));
  const broad = smooth(rawEnvelope, 2 + Math.round(sequence * 3 + prosody * 2));
  const broadFormants = smooth(rawFormants, 2 + Math.round(prosody * 3));
  const blend = unit(0.48 + sequence * 0.22 + prosody * 0.18 + entangled * 0.12);
  const flatten = clampNumLo(0.22 + sequence * 0.28 + prosody * 0.28 + entangled * 0.14, 0.18, 0.86);
  const level = averageVector(broad);
  const envelope = normalizePeak(
    rawEnvelope.map((value, i) => {
      const mixed = (value * (1 - blend) + broad[i] * blend) * 0.68 + (broadFormants[i] ?? 0) * 0.32;
      return level + (mixed - level) * (1 - flatten);
    })
  );

  // Modulation: the slow channels carry the donor's phrasing and are damped most.
  const modulation = trimmedMean(atoms.map((atom) => atom.modulationProfile));
  const damping = unit(0.35 * sequence + 0.45 * prosody + 0.2 * entangled);
  if (modulation.length > 0) modulation[0] *= 1 - damping * 0.75;
  if (modulation.length > 1) modulation[1] *= 1 - damping * 0.62;
  if (modulation.length > 2) modulation[2] *= 0.92 + (1 - damping) * 0.08;
  if (modulation.length > 3) modulation[3] = unit(modulation[3] * 0.55 + (1 - entangled) * 0.45);

  const envelopeVariance = varianceAround(atoms.map((atom) => atom.relativeSpectralEnvelope), envelope);
  const modulationVariance = varianceAround(atoms.map((atom) => atom.modulationProfile), modulation);
  let peak = 0;
  for (const value of envelope) peak = Math.max(peak, value);
  const pitchLeakRisk = envelope.length
    ? unit(0.38 * unit(peak - averageVector(envelope)) + 0.18 * unit(envelopeVariance * 4) + 0.24 * sequence + 0.2 * prosody)
    : 1;
  const stability = unit(
    (1 - unit(envelopeVariance * 4 + modulationVariance * 3)) * 0.56 +
      unit((atoms.length - 1) / 6) * 0.26 +
      (1 - entangled) * 0.18
  );
  const purity = 1 - (pitchLeakRisk * 0.4 + sequence * 0.3 + prosody * 0.2 + entangled * 0.1);
  const head: CellHead = { cellId: id, register, phase, regime };

  return {
    id,
    register,
    phase,
    regime,
    meanRelativeSpectralEnvelope: envelope,
    meanResidualBands: normalizePeak(trimmedMean(atoms.map((atom) => atom.residualBands))),
    meanFormantEnvelope: normalizePeak(smooth(rawFormants, 2 + Math.round(prosody * 2 + sequence * 1.5))),
    meanModulationProfile: modulation,
    memberAtomIds: atoms.map((atom) => atom.id),
    memberCount: atoms.length,
    stability,
    pitchLeakRisk,
    sequenceRecoverability: sequence,
    prosodicTrace: prosody,
    cellEntanglement: entangled,
    quality: unit(meanOf(atoms.map((atom) => atom.quality)) * 0.58 + stability * 0.27 + purity * 0.15),
    orderedModel: summarize(frames.ordered, (mean, vector) => ({
      ...head,
      meanOrderedness: mean((f) => f.orderedness),
      meanPartialWeights: vector((f) => f.partialWeights),
      meanSpectralSlope: mean((f) => f.spectralSlope),
      meanOddEvenBalance: mean((f) => f.oddEvenBalance),
      meanInharmonicSpread: mean((f) => f.inharmonicSpread),
    })),
    resonanceModel: summarize(frames.resonance, (mean, vector) => ({
      ...head,
      meanResonanceStrength: mean((f) => f.resonanceStrength),
      meanBodyCentroid: mean((f) => f.bodyCentroid),
      meanResonanceSharpness: mean((f) => f.resonanceSharpness),
      meanResonanceProfile: vector((f) => f.resonanceProfile),
      meanPeakCenters: vector((f) => f.peakCenters),
      meanPeakWeights: vector((f) => f.peakWeights),
      meanPeakWidths: vector((f) => f.peakWidths),
    })),
    residualModel: summarize(frames.residual, (mean, vector) => ({
      ...head,
      meanResidualStrength: mean((f) => f.residualStrength),
      meanNoiseColorCentroid: mean((f) => f.noiseColorCentroid),
      meanResidualFlatness: mean((f) => f.residualFlatness),
      meanResidualProfile: vector((f) => f.residualProfile),
    })),
    transientModel: summarize(frames.transient, (mean, vector) => ({
      ...head,
      meanTransientStrength: mean((f) => f.transientStrength),
      meanOnsetSharpness: mean((f) => f.onsetSharpness),
      meanOnsetSpread: mean((f) => f.onsetSpread),
      meanDecayTightness: mean((f) => f.decayTightness),
      meanTransientProfile: vector((f) => f.transientProfile),
    })),
    leakAuditModel: summarize(frames.leakAudit, (mean) => {
      const prosodic = unit(mean((f) => f.prosodicLeakRisk) * 0.5 + prosody * 0.32 + sequence * 0.18);
      const overall = unit(mean((f) => f.overallLeakRisk) * 0.52 + sequence * 0.18 + prosody * 0.16 + entangled * 0.14);
      return {
        ...head,
        meanPitchLeakRisk: mean((f) => f.pitchLeakRisk),
        meanProsodicLeakRisk: prosodic,
        meanResonanceLeakRisk: mean((f) => f.resonanceLeakRisk),
        meanArticulationLeakRisk: mean((f) => f.articulationLeakRisk),
        meanOverallLeakRisk: overall,
        meanRecommendedSuppression: unit(mean((f) => f.recommendedSuppression) * 0.55 + overall * 0.25 + prosodic * 0.2),
      };
    }),
  };
}

/** Best cells first. Groups that are too small or still reveal the donor's line are left out. */
export function buildDonorTimbreAtlas(tensor: TimbreTensor): DonorTimbreAtlas {
  const ordered = groupByCell(tensor.orderedFrames);
  const resonance = groupByCell(tensor.resonanceFrames);
  const residual = groupByCell(tensor.residualFrames);
  const transient = groupByCell(tensor.transientFrames);
  const leakAudit = groupByCell(tensor.leakAuditFrames);
  const cells: DonorTimbreCell[] = [];
  for (const [key, atoms] of groupByCell(tensor.atoms)) {
    if (atoms.length < MIN_MEMBERS_PER_CELL) continue;
    const cell = buildCell(`atlas-${key}`, atoms, tensor.sourceFrameCount, {
      ordered: ordered.get(key),
      resonance: resonance.get(key),
      residual: residual.get(key),
      transient: transient.get(key),
      leakAudit: leakAudit.get(key),
    });
    if (
      cell.pitchLeakRisk <= MAX_PITCH_LEAK_RISK &&
      cell.sequenceRecoverability <= MAX_SEQUENCE_RECOVERABILITY &&
      cell.prosodicTrace <= MAX_PROSODIC_TRACE
    )
      cells.push(cell);
  }
  cells.sort((a, b) => b.quality * b.stability - a.quality * a.stability);
  return { cells, registerBoundariesHz: tensor.registerBoundariesHz.slice() };
}

/* ---- binding ---- */

const PREFERRED_PHASES: Record<AnchorRegime, readonly DonorPhase[]> = {
  transient: ['attack', 'sustain', 'release'],
  noise: ['release', 'sustain', 'attack'],
  cluster: ['sustain', 'attack', 'release'],
  tonal: ['sustain', 'release', 'attack'],
};
const PHASE_SCORES = [1, 0.78, 0.56] as const;
const REGIME_SCORES: Record<string, number> = { 'cluster-tonal': 0.78, 'cluster-noise': 0.62, 'tonal-transient': 0.58 };

function scoreRegime(a: AnchorRegime, b: AnchorRegime): number {
  if (a === b) return 1;
  return REGIME_SCORES[a < b ? `${a}-${b}` : `${b}-${a}`] ?? 0.42;
}

function scoreRegister(centerHz: number, register: DonorRegister): number {
  const wanted = centerHz < 220 ? 'low' : centerHz < 1760 ? 'mid' : 'high';
  if (wanted === register) return 1;
  return wanted === 'mid' ? 0.74 : 0.46;
}

function scoreCell(anchor: CarrierAnchor, cell: DonorTimbreCell): number {
  const phases = PREFERRED_PHASES[anchor.regime] ?? PREFERRED_PHASES.tonal;
  const rough = cell.regime === 'cluster' || cell.regime === 'noise' ? 1 : 0;
  const body = cell.meanResidualBands.length > 0 ? cell.meanResidualBands[0] : 0.5;
  const bandwidth = 1 - Math.min(1, Math.abs(unit(anchor.bandwidthBins / 24) - (0.5 * body + 0.5 * rough)));
  const traces = unit(cell.sequenceRecoverability * 0.46 + cell.prosodicTrace * 0.34 + cell.cellEntanglement * 0.2);
  return (
    (scoreRegister(anchor.centerHz, cell.register) * 0.2 +
      (PHASE_SCORES[phases.indexOf(cell.phase)] ?? 0.3) * 0.16 +
      scoreRegime(anchor.regime, cell.regime) * 0.2 +
      (0.45 + anchor.energy * 0.55) * 0.08 +
      bandwidth * 0.1 +
      cell.stability * 0.1 +
      (1 - cell.pitchLeakRisk) * 0.08 +
      (1 - traces) * 0.08) *
    cell.quality
  );
}

/** Up to three atlas cells per carrier anchor, with weights that sum to 1. Anchors without a good match are skipped. */
export function bindAnchorsToAtlas(skeleton: CarrierSkeleton, atlas: Pick<DonorTimbreAtlas, 'cells'>): AnchorBinding[] {
  const bindings: AnchorBinding[] = [];
  for (const anchors of skeleton.anchorsByTime)
    for (const anchor of anchors) {
      const best = atlas.cells
        .map((cell) => ({ cell, score: scoreCell(anchor, cell) }))
        .filter((entry) => entry.score >= MIN_BINDING_SCORE)
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_CELLS_PER_ANCHOR);
      if (!best.length) continue;
      const total = best.reduce((sum, entry) => sum + entry.score, 0);
      const { cell } = best[0];
      bindings.push({
        carrierAnchorId: anchor.id,
        donorCellIds: best.map((entry) => entry.cell.id),
        weights: new Float32Array(best.map((entry) => entry.score / total)),
        confidence: Math.min(1, total / best.length),
        dominantRegister: cell.register,
        dominantPhase: cell.phase,
        dominantRegime: cell.regime,
      });
    }
  return bindings;
}
