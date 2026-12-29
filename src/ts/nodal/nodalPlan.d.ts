/* What the Nodal synthesis kernel runs (src/nodal/02_synthesis_kernel.js). Zero runtime bytes.

   NodalPlan         the compiled instrument: every node a program, every coupling part of three matrices. Frozen, shared.
   NodalVoiceOptions what one played note adds to the plan.
   NodalVoice        one sounding note: `process()` fills a block until `ended`.
   The instrument a plan comes from: instrument.d.ts. The voice slots of the worklet: nodalVoice.d.ts. */

import type { EmiliaWeave } from './emiliaWeave';
import type { NodalArticulation, NodalExcitationKind, NodalMaterial, NodalRole, NodalWave } from './instrument';

/** One node, ready to sound. Order = order of the matrices. */
export interface NodalProgram {
  id: string;
  role: NodalRole;
  /** Pitch relative to the note, cents included. */
  ratio: number;
  /** Its three modes, one per band. */
  partials: number[];
  /** Level of each mode, `pickup` included. */
  output: number[];
  brightness: number;
  decaySec: number;
  strength: number;
  excitation: number;

  /* Version 2. */
  pickup: number;
  x: number;
  kind: NodalExcitationKind;
  wave: NodalWave;
  excitationSeed: number;
  /** How strongly its wave drives each mode. */
  modeColor: number[];
  bank: WaveBank;
}

/** A wave in six bandwidths (1, 2, 4 … 32 harmonics), 1025 samples each. Lists of numbers as the compiler makes them,
    Float32Arrays in a plan that has gone through the worker. */
export type WaveBank = (number[] | Float32Array)[] & {
  /** Level of the 32 harmonics; only the compiler has it. */
  harmonics?: number[];
};

/** A coupling between the nodes `a` and `b` (places in `nodes`). */
export interface NodalCoupling {
  a: number;
  b: number;
  weight: number;
  /** Version 2: -1 couples with the opposite sign. */
  polarity: number;
}

/** The modes of one band after coupling. All lists have one entry per mode; `vectors` is a square matrix, row by row. */
export interface NodalBand {
  frequencies: number[];
  vectors: number[];
  pickup: number[];
  decayRates: number[];
  /** Version 2: how the three kinds of excitation (tone, impulse, breath) reach each mode. */
  drives: number[][];
  side: number[];
}

export interface NodalPlan {
  schema: 'xensonar.nodal-plan';
  schemaVersion: number;
  kernelVersion: string;
  /** Two plans with the same key sound the same. */
  key: string;
  nodes: NodalProgram[];
  edges: NodalCoupling[];
  /** Fundamental, second and third modes. */
  bands: NodalBand[];
  seed: number;
  excitation: { kind: NodalExcitationKind; level: number };
  articulation: NodalArticulation & { volumeCurve: number[] | null; pitchCurve: number[] | null };
  /** Places in `nodes` that fold or drive; only version 1 uses them. */
  nonlinearNodes: number[];
  /** Share of the voice budget one note uses. */
  cost: number;
  tailCost?: number;
  /** No node that sounds. */
  silent: boolean;

  /* Version 2. */
  referenceHz: number;
  material: NodalMaterial;
  bandWeights: number[];
  tailSec: number;

  /** Emilia instruments (src/forge/emilia/03_network_color.js): their own voice, see emiliaWeave.d.ts. */
  emiliaWeave?: EmiliaWeave;
  /* Earlier versions of Emilia. The kernel still reads these five, but nothing in the app writes them any more. */
  emiliaMaterial?: any;
  emiliaExcitation?: any;
  emiliaModeDrive?: any;
  emiliaInputDrive?: any;
  emiliaFixedModes?: any;
  rootReferenceHz?: number;
  supportField?: any;
}

/** What one note adds. Missing values come from the plan. */
export interface NodalVoiceOptions {
  frequency?: number;
  velocity?: number;
  gain?: number;
  expression?: number;
  seed?: number;
  /** A held note sounds until `noteOff()`; any other ends after `durationSec`. */
  held?: boolean;
  durationSec?: number;
  attackSec?: number;
  releaseSec?: number;
  volumeCurve?: number[] | null;
  pitchCurve?: number[] | null;
  offlineDurationSec?: number;
  nodalTimbreEnabled?: boolean;
  nodalTimbreX?: number;
  nodalHoldIntervalMs?: number;
  nodalPcmHandoverFrames?: number;
  holdPitchRatio?: number;
}

/** Settings of the last stage of a voice: filter, drive, motion, space. All zero = the stage is left out. */
export interface SculptSettings {
  /** −1…1: dark … bright. */
  tone?: number;
  resonance?: number;
  /** How far the attack opens the filter. */
  envMod?: number;
  drive?: number;
  motion?: number;
  space?: number;
  /** Shortens the attack that `envMod` follows, and dulls the space. */
  damping?: number;
  /** How much the nodes themselves fold and drive. */
  organFold?: number;
  organDrive?: number;
}

/** One sounding note. */
export interface NodalVoice {
  /** Fills `count` samples from `start`; false = the note has ended. */
  process(left: Float32Array, right?: Float32Array, start?: number, count?: number, add?: boolean): boolean;
  noteOff(releaseSec?: number): void;
  setFrequency(hz: number): boolean;
  readonly ended: boolean;
  /** Not every kernel tells these apart. */
  readonly released?: boolean;
  readonly dryEnded?: boolean;
  readonly tailPeak?: number;
  /** Only voices that can be reused. */
  reset?(options?: NodalVoiceOptions): void | boolean;
  snapshot?(): any;
  [detail: string]: any;
}
