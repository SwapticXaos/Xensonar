/* Local states of the Forge rooms (src/rooms/02*.js, 04*.js). Zero runtime bytes. */

/** Song parts of one recording: 'ready' waits for a click, 'done' shows `result`. */
export interface SongPartsState {
  /** The recording `result` belongs to; another one on screen means the result is out of date. */
  asset: any;
  status: string;
  result: any;
  error: string;
  /** The result came from storage, not from an analysis now. */
  stored?: boolean;
}

/** Bringing back what was open when the page was closed. */
export interface RestorationState {
  key: string | null;
  status: 'loading' | string;
  error: any;
}

/** Progress of one way of listening while it is prepared. */
export interface HearingPreparation {
  optionId: string | null;
  phase: string;
  /** 0…1 */
  progress: number;
  cacheHit: true | null;
}

/** Pitch and time under the pointer; shared without drawing the canvas again. */
export interface HoverReadout {
  freq: number;
  time: number;
  note: string;
}
export interface HoverBus {
  current: HoverReadout | null;
  listeners: Set<(readout: HoverReadout | null) => void>;
}

/** Sound that is playing in the dual donor bench. A higher `token` makes everything started earlier void. */
export interface DonorPreview {
  ctx: AudioContext | null;
  node: AudioBufferSourceNode | null;
  gain: GainNode | null;
  token: number;
}
/** One value for each of the two donors. */
export interface DonorPair<Value> {
  A: Value;
  B: Value;
}
