/* How an Emilia instrument sounds: the part it adds to a Nodal plan. Zero runtime bytes.

     compileEmiliaNetworkColor (src/forge/emilia/03_network_color.js)   nodes → EmiliaWeave
     compileEmiliaHXSource     (src/forge/emilia/05_hx_reciprocal.js)   shape of the whole network → HxSource
     createEmiliaWeaveVoice    (src/nodal/02_synthesis_kernel.js)       plays it

   Every node is a small synth of its own (WeaveSource); links carry its sound into its neighbours. The HX oscillators feed all
   nodes, and the sum of the nodes modulates the HX oscillators again. All values are fixed when the instrument is compiled. */

/** Six kinds of spectrum, mixed by the position of the node: reed, vocal, spectral, struck, bowed, hollow. Sum = 1. */
type SpectrumMix = number[];

/** A partial beside the harmonic series, for metallic sounds. */
export interface NonharmonicPartial {
  /** Relative to the pitch of the node. */
  ratio: number;
  gain: number;
  /** Seconds. */
  decay: number;
  phase: number;
}

/** One node. */
export interface WeaveSource {
  x: number;
  y: number;
  family: SpectrumMix;
  /** Level of 32 harmonics. */
  partials: number[];
  /** Eight of them. */
  nonharmonic: NonharmonicPartial[];
  /** Hz of three resonances (a vowel). */
  formants: number[];
  phaseShape: number;
  fm: number;
  /** How much duller the sound becomes after its attack. */
  spectralDecay: number;
  formantMix: number;
  combMix: number;
  combFeedback: number;
  /** Length of the comb relative to one period. */
  combRatio: number;
  /** Seconds until the attack colour has gone. */
  pulseDecay: number;
  /** Level after the attack. */
  sustain: number;
  breath: number;
  dampingHz: number;
  /** How strongly the neighbours change it. */
  networkDepth: number;
  pickup: number;
  level: number;
  /** Weighted direction to its neighbours, and the sum of the weights. */
  neighborhood: { dx: number; dy: number; degree: number };
}

/** Oscillator of the excitation. */
export interface HxOperator {
  type: string;
  ratio: number;
  gain: number;
  /** Cents. */
  detune: number;
}

/** The excitation all nodes share: two neighbouring series of HarmonicXplorE, mixed by `blend`. */
export interface HxSource {
  version: 1;
  source: 'harmonic-xplore-direct-carrier';
  configHashes: string[];
  series: string[];
  blend: number;
  operators: HxOperator[];
  /** How much of the body returns to the oscillators, and how far it bends their phase. */
  feedback: number;
  phaseReturn: number;
  foldDrive: number;
  foldMix: number;
  asymmetry: number;
  /** How much of the fundamental is taken out again. */
  rootReject: number;
  bodyFeed: number;
}

/** Sliders of the Emilia editor, 0…1, `tone` −1…1. null = an instrument from before they existed. */
export interface EmiliaCharacter {
  width: number;
  grit: number;
  core: number;
  tone: number;
  resonance: number;
  motion: number;
  space: number;
}

export interface EmiliaWeave {
  /** The compiler writes 4; the kernel still plays 2 and 3. */
  version: number;
  /** In the order of the nodes of the plan. */
  sources: WeaveSource[];
  /** Per node: the nodes it hears. */
  links: { node: number; weight: number }[][];
  /** Order in which the nodes are computed; an earlier one is heard without delay. */
  order: number[];
  centerX: number;
  centerY: number;
  spread: number;
  /** −1 = tall, 1 = wide. */
  anisotropy: number;
  character: EmiliaCharacter | null;
  hxSource?: HxSource | null;
}

/** Computed once per plan and sample rate, shared by its voices, never written. */
export interface WeaveCoefficients {
  /** 3 formants × 4 per node. */
  coeff: Float64Array;
  combDamping: Float64Array;
  combWetAmount: Float64Array;
  linkTotal: Float64Array;
  transientStep: Float64Array;
  /* 8 per node. */
  metalStartR: Float64Array;
  metalStartI: Float64Array;
  metalDecay: Float64Array;
}

/** Wavetables of one node in six bandwidths (1, 2, 4 … 32 harmonics): during the attack, and after it. */
export interface WeaveTables {
  attack: Float32Array[];
  settled: Float32Array[];
}
