/* Effects of the drum bus in the Live Room (`__f48GetDrumRack`, src/rhythm/02_bass_and_rack.js). Zero runtime bytes.

     input ─ dry ─ sum ─ (punch) ─ postBus ─ (room, echo) ─ pan ─ level → bus
       └ phaser ┘                    hall ───────────────────┘

   A branch in brackets exists only while it is needed: it is built when its control leaves 0, faded, and removed. */

import type { LiveBassParams, LiveDrumParams } from './liveState';

/** Everything the rack remembers across sessions. The bass voice is saved with it. */
export type RackParams = Pick<
  LiveBassParams,
  | 'bassVoice'
  | 'bassVoiceRecipe'
  | 'bassVoiceUserId'
  | 'bassVoiceUserName'
  | 'bassResonance'
  | 'bassEnvelope'
  | 'bassDecay'
  | 'bassSub'
> &
  Pick<
    LiveDrumParams,
    | 'drumPhaser'
    | 'drumPhaserRate'
    | 'drumPhaserDepth'
    | 'drumDistance'
    | 'drumPan'
    | 'drumDecay'
    | 'drumVolume'
    | 'drumGlue'
    | 'drumDrive'
    | 'drumBoom'
    | EchoControl
  >;

export type EchoControl =
  | 'drumEcho'
  | 'drumEchoLanes'
  | 'drumEchoMode'
  | 'drumEchoNum'
  | 'drumEchoDen'
  | 'drumEchoMarker'
  | 'drumEchoFeel'
  | 'drumEchoWarp'
  | 'drumEchoMs'
  | 'drumEchoPolyL'
  | 'drumEchoPolyR'
  | 'drumEchoCross'
  | 'drumEchoFeedback'
  | 'drumEchoTone'
  | 'drumEchoSpread';

/** Echo played by hand: 'throw' = full send, 'spin' = the repeats hardly fade. null = as set. */
export type EchoGesture = 'throw' | 'spin' | null;

/** Segments of the beat that is playing, as the echo sees them. */
export interface EchoGrid {
  seg: number;
  /** Borders of the segments in a bar, 0 … 1; `seg + 1` of them. */
  cuts: number[];
  /** A marker has been moved: the segments are not equally long. */
  shifted: boolean;
}

/** Times of the echo in seconds. */
export interface EchoTimes {
  /** Period of each side, limited to the length of the delay line. */
  left: number;
  right: number;
  /** First repeat, shifted by "Feel"; the loop keeps the period. */
  firstLeft: number;
  firstRight: number;
  feel: number;
  warp: number;
  base: number;
  bar: number;
  ratioOfBar: number;
  beats: number;
  /** The wanted time was too long. */
  clamped: boolean;
}

/** Branch that is there only while it is heard. */
export interface RackBranch {
  /** Where it takes its signal and the node it goes into. */
  source: AudioNode;
  first: AudioNode;
  nodes: AudioNode[];
  lfo?: OscillatorNode;
}

export interface PhaserBranch extends RackBranch {
  wet: GainNode;
  lfo: OscillatorNode;
  depth: GainNode;
  filters: BiquadFilterNode[];
}

/** Boom, drive and glue: one chain with a parallel compressor. */
export interface PunchBranch extends RackBranch {
  hpf: BiquadFilterNode;
  boom: BiquadFilterNode;
  preDrive: GainNode;
  shaper: WaveShaperNode;
  postDrive: GainNode;
  warmth: BiquadFilterNode;
  glueDry: GainNode;
  comp: DynamicsCompressorNode;
  glueWet: GainNode;
  out: GainNode;
}

/** Distance: duller, quieter, two early reflections. */
export interface RoomBranch extends RackBranch {
  first: BiquadFilterNode;
  direct: GainNode;
  reflections: GainNode;
}

/** Way from one repeat to the next: filter, saturation, back to the own side or over to the other. */
export interface EchoHop {
  hp: BiquadFilterNode;
  lp: BiquadFilterNode;
  shape: WaveShaperNode;
  self: GainNode;
  cross: GainNode;
}

export interface EchoBranch {
  /** Input for single hits, when only some lanes echo. */
  tap: GainNode;
  /** true = the whole drum bus feeds the echo. */
  fromBus: boolean;
  send: GainNode;
  inR: GainNode;
  firstL: DelayNode;
  firstR: DelayNode;
  delayL: DelayNode;
  delayR: DelayNode;
  nodeL: GainNode;
  nodeR: GainNode;
  /** Time each line is on its way to. */
  targets: Map<DelayNode, number>;
  a: EchoHop;
  b: EchoHop;
  outLL: GainNode;
  outRR: GainNode;
  outLR: GainNode;
  outRL: GainNode;
  ret: GainNode;
  nodes: AudioNode[];
}

/** The long hall for single hits. */
export interface HallBranch {
  input: GainNode;
  nodes: AudioNode[];
}

/** One per audio context and bus; lives until the context is closed. */
export interface DrumRack {
  ctx: BaseAudioContext;
  input: GainNode;
  /** The tempo or the markers of the beat have changed. */
  retimeEcho(): void;
  /** Input of the hall; built on first use. */
  hallTap(): GainNode | null;
  /** Input of the echo for a stem that holds only the lanes that echo. */
  echoInput(): GainNode | null;
  /** Input of the echo for one hit. null = the bus already feeds it, or this lane does not echo. */
  echoTapFor(lane: string): GainNode | null;
  previewEcho(patch: Partial<RackParams>): void;
  throwEcho(gesture: EchoGesture | string): void;
  update(params: RackParams): void;
  /** From the first call on the rack keeps the volume of the drums. */
  setVolume(volume: number): void;
  diagnostics(): Record<string, unknown>;
  dispose(): void;
}
