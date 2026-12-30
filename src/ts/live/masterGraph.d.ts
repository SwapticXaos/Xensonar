/* The effects behind the Live Room and what steers them (src/runtime/01_instrument_state.js builds and sets them,
   src/runtime/instrument/01_voice_gradients_and_effects.js runs them on a timer). Zero runtime bytes.

   Collective Memory   listens to the whole mix for some seconds (ListeningFrame → ListeningMemory) and tunes one echo per source to it
   Live Mastering      four buses, one per role; keeps them in balance
   Myzel Post-FX       one shared echo that gives room to the source in focus
   Drive               saturation; the same setting for the drone and for the send of the other sources

   Unless noted, values are 0…1, frequencies Hz and times seconds. `parked` = disconnected while it is not needed, to save CPU. */

/* --- Collective Memory --- */

/** An analyser with its buffers. */
export interface ListeningProbe {
  analyser: AnalyserNode;
  freqData: Uint8Array<ArrayBuffer>;
  timeData: Uint8Array<ArrayBuffer>;
  prevFreqData: Float32Array;
}

/** A partial that sticks out. */
export interface SpectralPeak {
  freq: number;
  amp: number;
}

/** What was heard at one moment. */
export interface ListeningFrame {
  time: number;
  energy: number;
  brightness: number;
  /** How many partials sound. */
  density: number;
  /** How much changes. */
  motion: number;
  /* Shares of the energy; together 1. */
  low: number;
  mid: number;
  high: number;
  spectralCentroidHz: number;
  /** Fundamental that explains the peaks best, 55…440. */
  harmonicRootHz: number;
  /** How well it explains them. */
  harmonicClarity: number;
  /** Distance of the peaks from simple ratios. */
  intervalTension: number;
  rootSpread: number;
}

/** Average of the last seconds; the newest counts most. */
export interface ListeningMemory extends ListeningFrame {
  /** How much the frames differ. */
  contrast: number;
  windowSeconds: number;
}

export interface MemoryEchoOptions {
  name: string;
  destination: AudioNode;
  /** 0…1.5 */
  sendLevel?: number;
  baseWet?: number;
  /** How far the echo moves to where the mix is empty. */
  complementarity?: number;
}

export interface MemoryEcho {
  name: string;
  input: GainNode;
  output: AudioNode;
  setSendLevel(level: number): void;
  setWet(wet: number): void;
  /** Tunes the echo to what was heard. */
  updateFromMemory(memory: ListeningMemory, time?: number): void;
  disconnect(): void;
}

/* --- Psychedelic Spiral and the phaser of the held Enter key --- */

export interface SpiralSettings {
  enabled: boolean;
  drive: number;
  color: number;
  motion: number;
  feedback: number;
  /** Length and level of the echoes. */
  bloom: number;
  mix: number;
  stereoWidth: number;
  /** 0…1.5 */
  outputGain: number;
}

/** Phaser and crossed echoes. */
export interface PsychedelicSpiral {
  input: GainNode;
  setOptions(change: Partial<SpiralSettings>): void;
  connect(target: AudioNode): void;
  destroy(): void;
}

export interface HoldPhaserSettings {
  enabled: boolean;
  bpm: number;
  depth: number;
  color: number;
  /** Tremolo. */
  flicker: number;
  mix: number;
  bassMotion: number;
  /** 0…1.5 */
  outputGain: number;
}

/** Phaser and tremolo in tempo, one lane for the waves and one for the bass. */
export interface HoldPhaser {
  waveInput: GainNode;
  bassInput: GainNode;
  output: GainNode;
  setOptions(settings: HoldPhaserSettings, time?: number): void;
  disconnect(): void;
}

/* --- Live Mastering --- */

export type MasterRole = 'main' | 'drone' | 'rhythm' | 'space';

/** One entry per role. */
export type PerRole<T> = Record<MasterRole, T>;

export interface MasterBuses {
  inputs: PerRole<GainNode>;
  /** Behind the input; other effects are inserted here. */
  splices: PerRole<GainNode>;
  analyzers: PerRole<AnalyserNode>;
  scratch: PerRole<Float32Array<ArrayBuffer>>;
  lowShelves: PerRole<BiquadFilterNode>;
  midPeaks: PerRole<BiquadFilterNode>;
  highShelves: PerRole<BiquadFilterNode>;
  roleGains: PerRole<GainNode>;
  eqParked: PerRole<boolean>;
  eqParkTimer: ReturnType<typeof setTimeout> | 0;
  glue: DynamicsCompressorNode;
  /** All roles but the drums. */
  musicPremaster: GainNode;
  premaster: GainNode;
  telemetry: MasterBalance;
}

/** Shares of the four roles, for display and for the Myzel Post-FX. */
export interface MasterBalance extends PerRole<number> {
  density: number;
  /** Gain of the final output. */
  trim: number;
}

export interface MasteringSettings {
  strength: number;
  glue: number;
  air: number;
}

/* --- Myzel Post-FX --- */

export type MyzelSource = 'particles' | 'drone' | 'waves' | 'myzel' | 'forge';
export type MyzelFocus = 'master' | 'particles' | 'drone' | 'waves' | 'forge';

export interface MyzelFxSettings {
  enabled: boolean;
  focusGroup: MyzelFocus;
  depth: number;
  parallel: number;
  sourceLevels: Record<MyzelSource, number>;
  liveMasterShares: PerRole<number>;
}

/** Targets for the nodes, computed from the settings. */
export interface MyzelFxPlan {
  particlesSend: number;
  droneSend: number;
  wavesSend: number;
  myzelSend: number;
  forgeSend: number;
  highpassHz: number;
  lowpassHz: number;
  colorHz: number;
  /** dB */
  colorGain: number;
  delaySec: number;
  feedbackGain: number;
  wetGain: number;
  outputGain: number;
  curveAmount: number;
  telemetry: MyzelFxTelemetry;
}

export interface MyzelFxTelemetry {
  focusLabel: string;
  totalSend: number;
  weights: Record<MyzelSource, number>;
  colorHz: number;
  spaceMs: number;
}

export interface MyzelFxNodes {
  destination: AudioNode;
  parked: boolean;
  parkTimer?: ReturnType<typeof setTimeout>;
  /** They stay the same objects while the rest is parked, so sources need not be connected again. */
  inputs: Record<MyzelSource, GainNode>;
  merge: GainNode;
  highpass: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  color: BiquadFilterNode;
  shaper: WaveShaperNode;
  delay: DelayNode;
  feedback: GainNode;
  wet: GainNode;
  output: GainNode;
  telemetry: MyzelFxTelemetry;
}

/** Last targets of one effect, so that only changes are sent to the audio thread. */
export interface MyzelFxWrites {
  context: BaseAudioContext | undefined;
  /** In the order of `targets`. */
  params: AudioParam[];
  targets: Float64Array;
  curveAmount: number;
  lastTime: number;
  /** Something went wrong with the clock: send everything from now on. */
  fullWrites: boolean;
}

/* --- Drive --- */

export interface DriveSettings {
  enabled: boolean;
  amount: number;
  /** Dark to bright. */
  tone: number;
  mix: number;
  output: number;
  /* What the Myzel and the bodies of Room III add. */
  myzelGate: number;
  shimmer: number;
  bodyCoupling: number;
  bodyFlux: number;
  bodyTension: number;
  bodyRoughness: number;
  resonanceFocus: number;
}

/** Drive as a send effect. The drone has its own: `DroneDriveNodes` in liveState.d.ts. */
export interface TransientDriveNodes {
  input: GainNode;
  output: GainNode;
  tightHP: BiquadFilterNode;
  preGain: GainNode;
  shaper: WaveShaperNode;
  dcBlock: BiquadFilterNode;
  tone: BiquadFilterNode;
  presence: BiquadFilterNode;
  outputGain: GainNode;
  /* Curve the shaper has now. */
  curveAmount: number;
  curveAsymmetry: number;
}

/** What was last asked of a parameter (`Io`, `wo`), so that the same request is not sent again. */
export interface ParamRequest {
  kind: string;
  value: number;
  timeConstant: number;
  at: number;
}
