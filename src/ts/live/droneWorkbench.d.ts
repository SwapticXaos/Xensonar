/* The two drones with a sound of their own, "dark_sub" and "ethereal_halo" (src/rhythm/03_live_drum_bodies.js,
   `__xenRefucktor…`). Zero runtime bytes.

     DroneVoice → WorkbenchFx (drive, flanger, wobble, rhythm) → DroneEcho → master → compressor → volume of the drone

   While one of them plays, the other drone voice of the room is silent behind a closed gate and unhooked. */

/** Two oscillators a fifth apart, filter, slow vibrato. */
export interface DroneVoice {
  root: OscillatorNode;
  upper: OscillatorNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  lfo: OscillatorNode;
  lfoGain: GainNode;
  /** Fades out within half a second and ends the oscillators. */
  stop(): void;
}

export interface DroneEcho {
  input: GainNode;
  output: GainNode;
  wet: GainNode;
  dry: GainNode;
  feedback: GainNode;
}

/** Effects of the workbench with what was set last, so that a control that rests writes nothing. */
export interface WorkbenchFx {
  ctx: BaseAudioContext;
  input: GainNode;
  /* Drive */
  dry: GainNode;
  pre: GainNode;
  crusher: WaveShaperNode;
  tone: BiquadFilterNode;
  wet: GainNode;
  output: GainNode;
  /** Opens and closes with the rhythm. */
  mute: GainNode;
  /* Wobble: oscillator → curve → shape of the step → depth → cutoff of the voice */
  wobbleOsc: OscillatorNode;
  wobbleShaper: WaveShaperNode;
  stepShape: GainNode;
  wobbleDepth: GainNode;
  /** Filter of the voice the wobble is connected to at the moment. */
  wobbleTarget?: BiquadFilterNode | null;
  flangerDry: GainNode;
  flangerDelay: DelayNode;
  flangerWet: GainNode;
  flangerFeedback: GainNode;
  flangerLfo: OscillatorNode;
  flangerMod: GainNode;
  /* Last values that were set; null = never */
  shape: string | null;
  /** Hz */
  rate: number | null;
  depth: number | null;
  drive: number | null;
  flangerAmount: number | null;
  /* Rhythm: a timer keeps 230 ms of steps ahead. null = no rhythm is running */
  patternTimer: ReturnType<typeof setInterval> | null;
  /** Seconds up to which the steps are placed. */
  patternUntil: number;
  patternStep: number;
  /** Where the gate stands at the end of the last step, 0.0001 or 1. */
  patternLastValue: number;
  /** Rhythm, tempo and shapes as text: a new one starts from the first step. */
  patternKey: string | null;
  patternMode?: string;
  patternBpm?: number;
  patternStepsRef?: number[];
  patternShapesRef?: number[];
  patternHasShapes?: boolean;
}

export interface DroneSubmix {
  ctx: BaseAudioContext;
  echo: DroneEcho;
  master: GainNode;
  compressor: DynamicsCompressorNode;
  output: GainNode;
  fx: WorkbenchFx;
}

/** What the drone keeps on the graph of the room; missing or null = it does not play. */
export interface DroneWorkbenchState {
  __xenRefucktorVoice?: DroneVoice | null;
  __xenRefucktorSubmix?: DroneSubmix | null;
  __xenRefucktorPreset?: string | null;
  __xenRefucktorContext?: BaseAudioContext;
  /** Pitch that was set last, Hz. */
  __xenRefucktorHz?: number;
  /** Pitch it is to have, after grid and cursor. */
  __xenRefucktorTargetHz?: number;
  /** Notes of the room's grid between 27.5 and 110 Hz. */
  __xenRefucktorSnapNotes?: number[];
  /** The gate of the other drone voice and the bus it is unhooked from while closed. */
  __xenLegacyDroneGate?: GainNode | null;
  __xenLegacyDroneGateParkedBus?: AudioNode | null;
}

/** Character of the first drone voice, one per preset (`Ix`). A "Span" is what the control adds at its end. */
export interface DroneCharacter {
  oscA: OscillatorType;
  oscB: OscillatorType;
  /** The timbre control blends the waveforms instead of leaving `oscA` as it is. */
  colourMorph?: boolean;
  filterType: BiquadFilterType;
  cutoffBase: number;
  cutoffSpan: number;
  timbreCutoffOctaves?: number;
  qBase: number;
  qSpan: number;
  gainA: number;
  gainASpan: number;
  gainBBase: number;
  gainBProfile: number;
  lfoBase: number;
  lfoSpan: number;
  /** Second oscillator relative to the first. */
  overtoneRatio: number;
  overtoneDriftCents: number;
  /** Missing = 5 Hz and 50 cents. */
  vibratoRateHz?: number;
  vibratoCents?: number;
}

/** Memory of one AudioParam: a write that would change nothing is left out (`__xenParamTarget`). */
export interface ParamWrites {
  /** Time of the picture the calls below belong to. */
  frame: CSSNumberish | null;
  /** Calls in this picture and in the last. */
  k: number;
  pn: number;
  /** Something changed in this picture: from here on everything is written. */
  dirty: boolean;
  /** Pairs [target, time constant] of up to four calls. */
  cur: Float64Array;
  prev: Float64Array;
  /** What the param is really on its way to. */
  eT: number;
  eC: number;
}
