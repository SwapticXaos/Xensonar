/* The last stretch of every lane: source → pitch → gain → pan → EQ → bus
   (src/audio/01a_drum_eq_and_beat_library.js, __xenMaterialLaneChain). Zero runtime bytes. */

export interface LaneChainParts {
  source: AudioNode;
  pitchNode?: AudioWorkletNode | null;
  gain: GainNode;
  /** −1 left … 1 right */
  panValue?: number;
  onPan?: any;
  /** Which stored equalizer belongs to this lane. */
  eqKey?: string;
  /** Connects the finished lane to its bus. */
  route(output: AudioNode): any;
}
