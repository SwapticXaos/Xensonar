/* Entrophon notes in the Root Follow Loop (src/audio/rfl/04_entrophon_direct.js): rendered in a worker, kept by shape and
   frequency, played as one buffer source per note. Zero runtime bytes. */

/** Everything except the frequency that changes the rendered sound. */
export interface NoteShape {
  /** The options as text; first key of the cache. */
  key: string;
  options: {
    velocity: number;
    durationSec: number;
    attackSec: number;
    releaseSec: number;
    volumeCurve: any;
    pitchCurve: any;
  };
}

export interface RenderedNote {
  buffer: AudioBuffer;
  bytes: number;
  /** `performance.now()` of the last use; the oldest goes first. */
  used: number;
}

export interface RenderJob {
  /** Shape and frequency. */
  key: string;
  presetId: string;
  instrument: any;
  shape: NoteShape;
  hz: number;
}

/** Note that sounds and follows the root. */
export interface FollowingNote {
  src: AudioBufferSourceNode;
  /** Frequency at root ratio 1. */
  base: number;
  /** Frequency of the buffer. */
  renderedHz: number;
  ratio: number;
  end: number;
}

/** One per running Root Follow Loop. */
export interface NoteRenderSession {
  ctx: BaseAudioContext;
  bus: AudioNode;
  /** Shape → frequency → note. */
  cache: Map<string, Map<number, RenderedNote>>;
  queue: RenderJob[];
  queued: Set<string>;
  busy: boolean;
  worker: { send(message: any): Promise<any>; dispose(): void } | null;
  /** Start of the worker. */
  init: Promise<any> | null;
  disposed: boolean;
  bytes: number;
  voices: FollowingNote[];
}
