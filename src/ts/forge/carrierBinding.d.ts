/* How the sound of a donor is laid onto the partials of a carrier. Zero runtime bytes.

   The donor side ends in cells, the carrier side in slots (one per time column, with its anchors). The binding gives every
   slot the cells that suit it best, with a weight each. The donor's own structures: donorTimbreAtlas.ts. */

import type {
  AnchorRegime,
  CarrierAnchor,
  DonorPhase,
  DonorRegister,
  DonorTimbreAtom,
  LeakAuditFrame,
  OrderedFrame,
  ResidualFrame,
  ResonanceFrame,
  TransientFrame,
} from './donorTimbreAtlas';

/** One strong partial of the donor at one frame. */
export interface DonorAnchor {
  id: string;
  frameIndex: number;
  centerBin: number;
  centerHz: number;
  bandwidthBins: number;
  bandwidthHz: number;
  energy: number;
  regime: AnchorRegime;
  phase: DonorPhase;
  register: DonorRegister;
}

/** The sound around one donor anchor, cut out of the spectrum. */
export interface MeasuredAtom extends DonorTimbreAtom {
  anchorId: string;
  transientValue: number;
}

/** Each measurement of an atom gives one frame; `atomId` leads back to the atom. */
export type OfAtom<Frame> = Frame & { atomId: string; anchorId: string };
export interface AtomMeasurements {
  atoms: MeasuredAtom[];
  orderedFrames?: OfAtom<OrderedFrame>[];
  resonanceFrames?: OfAtom<ResonanceFrame>[];
  residualFrames?: OfAtom<ResidualFrame>[];
  transientFrames?: OfAtom<TransientFrame>[];
  leakAuditFrames?: OfAtom<LeakAuditFrame>[];
}

/** A partial of the carrier as a slot keeps it. */
export interface SlotAnchor extends CarrierAnchor {
  timeIndex: number;
  centerBin: number;
  /** Anchors that belong together as one inharmonic body. */
  clusterId: string | null;
}

/** All carrier partials of one time column. */
export interface AnchorSlot {
  timeIndex: number;
  anchors: SlotAnchor[];
  density: number;
  totalEnergy: number;
  /** How strongly the partials go on into the neighbouring columns. */
  continuityStrength: number;
}
export interface AnchorSlots {
  width: number;
  height: number;
  durationSec: number;
  slots: AnchorSlot[];
}

/** Two anchors of neighbouring columns that form one partial. */
export interface AnchorLink {
  fromAnchorId: string;
  toAnchorId: string;
  continuityScore: number;
}

/** What a donor cell is best at. */
export type CellKind = 'ordered' | 'resonant' | 'residual' | 'transient' | 'mixed';

/** A donor cell as the binding sees it: the values of its models, side by side. A model the donor lacks gives `undefined`. */
export interface BindingCell {
  id: string;
  register: DonorRegister;
  regime: AnchorRegime;
  kind: CellKind;
  relativeEnvelope: Float32Array;
  residualProfile: Float32Array;
  resonanceProfile: Float32Array;
  transientProfile: Float32Array;

  /* How much of the donor's melody and phrasing could still be heard. */
  sequenceRecoverability: number;
  prosodicTrace: number;
  cellEntanglement: number;
  overallLeakRisk?: number;
  recommendedSuppression?: number;

  orderedStrength?: number;
  orderedInharmonicSpread?: number;
  orderedPartialWeights?: Float32Array;
  orderedSpectralSlope?: number;
  orderedOddEvenBalance?: number;

  resonanceStrength?: number;
  resonanceSharpness?: number;
  resonancePeakCenters?: Float32Array;
  resonancePeakWeights?: Float32Array;
  resonancePeakWidths?: Float32Array;
  resonanceBodyCentroid?: number;

  residualStrength?: number;
  residualFlatness?: number;
  noiseColorCentroid?: number;

  transientStrength?: number;
  onsetSharpness?: number;
  onsetSpread?: number;
  decayTightness?: number;
}
export interface BindingCells {
  cells: BindingCell[];
}

/** The cells chosen for one slot. */
export interface CellAllocation {
  timeIndex: number;
  anchorIds: string[];
  cellIds: string[];
  /** One per cell; they add up to 1. */
  weights: Float32Array;
  confidence: number;
  leakRisk: number;
}
export interface CellAllocations {
  allocations: CellAllocation[];
}
