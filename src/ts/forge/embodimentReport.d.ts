/* Report on a sound that was made from a painted figure and a donor ("Carrier/Donor V2"). Zero runtime bytes.
   Written by `NU` in src/rooms/lab.js, shown by the Forge and handed on with the material.

     painting (presence)  →  skeleton (anchors: where a voice begins)  →  binding (which donor cell each anchor gets)  →  audio

   Every step can lose something. The report says how much of the painted time each step still covers. */

import type { AnchorBinding, AnchorRegime } from './donorTimbreAtlas';
import type { projectCarrierToNotes } from './carrierNoteProjection';

/** The notes made for Root Follow, in numbers. */
export type RootFollowPlanSummary = ReturnType<typeof projectCarrierToNotes>['summary'];

/** What the donor gives: its body along the figure, colour for a synthesis, or its raw sound as a texture. */
export type DonorUse = 'timbre_projection' | 'synthetic_pigment' | 'raw_texture_overlay';

/** Measured on the first channel. */
export interface AudioStats {
  durationSec: number;
  peak: number;
  rms: number;
  meanAbs: number;
  zeroCrossingRate: number;
  /** Loudest 18 ms. */
  envelopePeak: number;
}

/** Musical length of the result, and which rooms can take it. */
export interface MaterialPassport {
  renderMode: 'carrier_donor_v2' | string;
  bars: number;
  bpm: number;
  beatsPerBar: number;
  durationSec: number;
  donorUseMode: DonorUse | string;
  rootFollowEligibility: { canSend: boolean; mode: string; reason: string };
  materialspurEligibility: { canSend: boolean; mode: string; reason: string };
}

/** Columns of the picture in which something happens. */
export interface ColumnCoverage {
  /** First and last column; null = nowhere. */
  first: number | null;
  last: number | null;
  count: number;
  /** Share of all columns, 0…1. */
  ratio: number;
  /** −1 = only in the second half, 1 = only in the first. */
  skew: number;
}
/** Statistics of a painting (`ev(...).presence.stats`), as far as the report reads them. */
export interface PresenceField {
  width: number;
  stats: {
    activeCellCount: number;
    activeColumnCount: number;
    activeDurationRatio: number;
    earlyLateEnergySkew: number;
    firstActiveColumn: number | null;
    lastActiveColumn: number | null;
    maxColumnEnergy: number;
    meanActiveColumnEnergy: number;
    [detail: string]: any;
  };
}
export type BoundAnchor = Pick<AnchorBinding, 'carrierAnchorId'> & { confidence?: number };

/** The three coverages side by side. `…LossRatio` = lost from one step to the next, 0…1. */
export interface FieldCoverage {
  width: number;
  presenceActiveColumnRatio: number;
  skeletonActiveColumnRatio: number;
  bindingActiveColumnRatio: number;
  presenceToSkeletonLossRatio: number;
  skeletonToBindingLossRatio: number;
  earlyLatePresenceSkew: number;
  earlyLateSkeletonSkew: number;
  earlyLateBindingSkew: number;
  fieldCellCount: number;
  [detail: string]: any;
}

/** Couplings of anchors in neighbouring columns: one voice that goes on. */
export interface SkeletonLinks {
  links: ReadonlyArray<{ continuityScore: number; deltaBins: number }>;
}
export interface SkeletonSummary {
  anchorCount: number;
  peakPolyphony: number;
  meanAnchorsPerFrame: number;
  meanAnchorEnergy: number;
  strongestAnchorHz: number | null;
  regimeCounts: Record<AnchorRegime, number>;
}

/** What `NU` writes the report from. A summary is null when that step was not part of the way to the sound. */
export interface ReportSources {
  sourceSignature: string;
  loopMetadata: MaterialPassport;
  audioStats: AudioStats;
  carrierSummary: SkeletonSummary | null;
  continuitySummary: any;
  donorSummary: any;
  donorAtlasSummary: { cellCount: number; [detail: string]: any } | null;
  gestaltFieldSummary: any;
  materialFieldSummary: any;
  bindingSummary: { bindingCount: number; meanConfidence: number; [detail: string]: any } | null;
  materialAllocationSummary: { allocationCount: number; meanLeakRisk: number; [detail: string]: any } | null;
  transferProfile: any;
  fieldCoverageContract: FieldCoverage;
  /** null = the sound goes to Root Follow as audio, not as notes. */
  rootFollowPlan: RootFollowPlanSummary | null;
}

/** A line of the report. */
export interface ReportCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
  severity: 'info' | 'warn' | 'fail';
}

/** A saved audio selection in the Donor Library. */
export interface SavedDonor {
  id: string;
  name: string;
  /** File it was cut from. */
  sourceLabel: string;
  selectionStartSec: number;
  selectionDurationSec: number;
  tags?: string[];
  favorite?: boolean;
  [detail: string]: any;
}

/** Edited part of the drawing: a circle or a box, in columns and rows. */
export interface DrawnRegion {
  reason?: string;
  x?: number;
  y?: number;
  radius?: number;
  x0?: number;
  x1?: number;
  y0?: number;
  y1?: number;
}
