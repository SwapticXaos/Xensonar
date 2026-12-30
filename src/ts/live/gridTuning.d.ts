/* The tunings of the main grid (src/runtime/01_instrument_state.js): built in, and the player's own in localStorage
   "xensonar:grid-tuning-library:v2". Zero runtime bytes. */

export interface GridTuning {
  /** "custom:…" for the player's own. */
  id: string;
  label: string;
  /** Equal or custom divisions of the octave (edo, cdo, cji) or of the tritave 3:1 (edt, cdt). */
  family: 'edo' | 'edt' | 'cdo' | 'cdt' | 'cji' | string;
  periodFamily: 'octave' | 'tritave' | string;
  divisionKind: 'equal' | 'custom' | 'ratio' | string;
  /** Tones per period. */
  steps: number;
  /** How a mode is laid onto it: the church modes by nearest pitch, or the modes of the Bohlen-Pierce scale. */
  defaultModePolicy: 'church_projection' | 'bp_native' | string;
  hotkeyCycleEligible: boolean;
  description: string;
  /** Missing = as `periodFamily` says. */
  periodCents?: number;
  /** Ascending from 0. Missing = equal steps. */
  stepCents?: number[];
  /** Exact ratios of single steps: "407.8" (cents as stored) → "81/64". */
  stepRatios?: Record<string, string>;
  builtIn: boolean;
  updatedAt?: number;
}

/** Which steps of a tuning a mode uses. */
export interface GridMode {
  value: string;
  label: string;
  /** Out of 12 semitones, or out of 13 steps for the Bohlen-Pierce modes ("bp_…"). Missing for the player's own. */
  steps?: number[];
  /* The player's own modes (src/post-oct/038-xen-grid-modes.js) are pitches, so they fit every tuning. */
  user?: boolean;
  /** Within `period`, ascending. */
  cents?: readonly number[];
  /** Cents */
  period?: number;
}

/** An overtone the player can mix into the drone. */
export interface OvertoneRatio {
  ratio: number;
  cents: number;
  label: string;
}
