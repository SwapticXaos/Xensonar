/* Nodal instrument and plan (src/nodal/01_instrument_model.js). Zero runtime bytes.

   NodalInstrument   what the player builds: named nodes on a field, their couplings and one material. Saved, exported.
     └─ compile() →  NodalPlan: what the synthesis kernel runs. Nodes became programs, couplings became matrices.
   `normalize()` is the only way to an instrument, `compile()` the only way to a plan; both results are frozen. */

import type { LocalFieldState } from '../runtime/localFieldCurves';

export type NodalRole = 'sub' | 'resonator' | 'formant' | 'fold' | 'drive' | 'tilt';
export type NodalExcitationKind = 'impulse' | 'tone' | 'breath';
export type NodalWave = 'sine' | 'triangle' | 'saw' | 'hollow' | 'pulse';

export interface NodalNode {
  id: string;
  label: string;
  role: NodalRole;
  /** Place on the field, 0…1. x = brightness, y = decay time. */
  x: number;
  y: number;
  /** Pitch relative to the played note; `cents` fine tunes it. */
  ratio: number;
  cents: number;
  /** Reach of the coupling: two nodes are coupled where their circles overlap. */
  radius: number;
  strength: number;
  excitation: number;
  /** How much of this node is heard. */
  pickup: number;
  muted: boolean;
  /* Version 2 only. 'inherit' = as set for the whole instrument. */
  excitationKind?: NodalExcitationKind | 'inherit';
  wave?: NodalWave | 'inherit';
  excitationSeed?: number;
  /** The ratio as the player typed it. */
  ratioText?: string;
}

/** A pair of node ids, sorted. */
export type NodalEdge = [string, string];

export interface NodalMaterial {
  wave: NodalWave;
  richness: number;
  body: number;
  stretch: number;
  balance: number;
  damping: number;
  natural: number;
  follow: number;
  register: number;
  width: number;
  /* Missing = 0. */
  tone?: number;
  resonance?: number;
  envMod?: number;
  drive?: number;
  motion?: number;
  space?: number;
}

export interface NodalArticulation {
  attackSec: number;
  releaseSec: number;
  durationSec: number;
  /** Drawn curves over the length of the note. */
  volumeEnvelope: LocalFieldState | null;
  pitchEnvelope: LocalFieldState | null;
}

export interface NodalInstrument {
  schema: 'xensonar.nodal-instrument';
  schemaVersion: number;
  kernelVersion: string;
  name: string;
  referenceHz: number;
  seed: number;
  nodes: NodalNode[];
  /** Pairs that must not be coupled although they overlap. */
  blockedEdges: NodalEdge[];
  excitation: { kind: NodalExcitationKind; level: number };
  coupling: number;
  articulation: NodalArticulation;
  /* Version 2. */
  material: NodalMaterial;
  /** Pairs coupled with the opposite sign. */
  edgePolarities: NodalEdge[];
  previewRatios: string[];
  /** Never there: couplings follow from places and radii, see NodalPlan.edges. The report of the Live Room asks for it. */
  edges?: undefined;
}
