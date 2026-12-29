/* Structures of the recorders (src/audio/03*, src/post-oct/036-xen-stem-recorder.js). Zero runtime bytes. */

/** Loop-Rec tells the player what it does. */
export interface RecorderPhase {
  readonly phase: string;
  readonly message: string;
}

/** Long recordings leave memory once they pass the threshold. */
export interface PcmSpilloverOptions {
  thresholdFrames: number;
  createSink(sampleRate: number): Promise<any>;
  onSpilloverStart?(): void;
  onSpilloverComplete?(sink?: any): void;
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
  sinks: any[];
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
