/* Structures of the recorders (src/audio/03*, src/post-oct/036-xen-stem-recorder.js). Zero runtime bytes. */

import type { LongTakeWriter } from '../runtime/longRecording';

/** Loop-Rec tells the player what it does. */
export interface RecorderPhase {
  readonly phase: string;
  readonly message: string;
}

/** One Loop-Rec take, from the click to the finished loop. Filled step by step; `committed` = belongs to the session. */
export interface LoopTake {
  /** What the Live Room provides: ready(), params(), anchor(), patch(). */
  owner: any;
  epoch: any;
  session: string | null;
  ownerKey?: string | null;
  traceId: string;
  /** Lane nodes that are connected to `bus`. */
  wired: Set<GainNode>;
  /* While recording */
  ctx: AudioContext;
  bus: GainNode;
  rec: any;
  witness?: any;
  witnessResult?: any;
  bpm: number;
  /** Seconds per bar. */
  bar: number;
  anchor: number;
  start: number;
  startFrame: number;
  end: number;
  endFrame: number;
  bars: number;
  onstate: () => void;
  limitTimer?: ReturnType<typeof setTimeout>;
  startTimer?: ReturnType<typeof setTimeout>;
  /* Afterwards */
  id: string;
  name: string;
  blob: Blob;
  duration: number;
  captureIntegrity?: any;
  /** Original samples, kept when the timeline had to be repaired. */
  rawCaptureBlob?: Blob;
  entry?: import('./materialLibrary').MaterialEntry;
  committed?: boolean;
}

/** Where a lane of the Live Room can be recorded. */
export interface LaneTap {
  ctx: BaseAudioContext;
  node: GainNode;
  kind: string;
  /** Synth, for the stems by instrument. */
  family: string;
  destination: AudioNode;
}

/** Long recordings leave memory once they pass the threshold. */
export interface PcmSpilloverOptions {
  thresholdFrames: number;
  createSink(sampleRate: number): Promise<LongTakeWriter>;
  onSpilloverStart?(): void;
  onSpilloverComplete?(sink: LongTakeWriter): void;
  onSpilloverError?(error: any): void;
}

export interface StemTap {
  id: string;
  name: string;
  node?: AudioNode;
  /** Which part of the mix it is; without it the tap reads `node`. */
  part?: any;
  /** Only for checking, not one of the user's stems. */
  diagnostic?: boolean;
  [detail: string]: any;
}

/** One stem recording from the first block to the finished files. */
export interface StemRecording {
  ctx: BaseAudioContext;
  node: AudioWorkletNode;
  taps: StemTap[];
  sinks: LongTakeWriter[];
  connected: { from: AudioNode; to: AudioNode; input: number }[];
  peaks: Float32Array | null;
  /** Last message of the worklet: frames and peaks per stem. */
  done: any;
  doneP?: Promise<any>;
  startedAt: number;
  bpm: number | null;
  name: string;
  silent: string[];
  error: any;
  sent: any[];
  finishing: Promise<any> | null;
  keep: boolean;
  forTake: boolean;
  /** Inverter used to subtract the taps from the sum. */
  neg?: any;
  unwatch?(): void;
  onState?: (...args: any[]) => void;
}
