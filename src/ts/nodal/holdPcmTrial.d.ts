/* A trial, only with ?xenNodalHoldPCM=1 in the address: held keys from a sound rendered once (src/nodal/12_surface_runtime.js,
   `__XenNodalHoldPCM`). Zero runtime bytes.

     play() ── not rendered yet → false, the note takes the normal way; a worker renders it for the next time
            └─ rendered         → 'trigger' to the AudioWorklet, which plays every step from memory

   The normal way (`pcm-hold-…` in playerMessages.d.ts) came later and does the same within the player. */

import type { NodalInstrument } from './instrument';
import type { NodalVoiceOptions } from './nodalPlan';

/** 'wave:<key>' or 'keyboard:<key>': one held key, one voice. */
type HeldKey = string;
/** Names instrument, pitch, volume and length. */
type SoundId = string;

/* --- Page → AudioWorklet. All times in frames of the AudioContext. --- */

export type ToHoldReader =
  | { type: 'template'; id: SoundId; left: Float32Array; right: Float32Array; frames: number }
  /** One step: plays `interval` frames and ends with a short fade. */
  | { type: 'trigger'; key: HeldKey; id: SoundId; frame: number; interval: number }
  | { type: 'release'; key: HeldKey; frame: number; releaseFrames: number }
  | { type: 'release-all'; frame: number; releaseFrames: number }
  /** Without `key`: everything. */
  | { type: 'stop'; key?: HeldKey }
  | { type: 'stats' };

export type FromHoldReader =
  | { type: 'template-ready'; id: SoundId }
  /** Thrown out for a newer one: at most 8 sounds, 16 MB. */
  | { type: 'template-evicted'; id: SoundId }
  | { type: 'no-template'; id: SoundId }
  | { type: 'voice-limit'; key: HeldKey }
  | { type: 'stats'; counts: Record<string, number>; voices: number; templates: number; bytes: number };

/** A sound in the AudioWorklet. */
export interface HoldTemplate {
  left: Float32Array;
  right: Float32Array;
  frames: number;
  bytes: number;
}

/** A step or key-up that is not due yet, in order of `frame`. */
export type HoldReaderEvent =
  | { type: 'trigger'; key: HeldKey; id: SoundId; frame: number; interval: number }
  | { type: 'release'; key: HeldKey; frame: number; releaseFrames: number };

/** A key that sounds. */
export interface HoldReaderVoice {
  tpl: HoldTemplate;
  pos: number;
  /** End of the step; Infinity after key-up. */
  gateFrame: number;
  fade: number;
  /** Infinity = the key is down. */
  releaseFrame: number;
  releaseLength: number;
  releaseLevel: number;
}

/* --- Page --- */

/** A sound as the page knows it. `ready` = the AudioWorklet has it. */
export interface HoldSound {
  id: SoundId;
  /** Counts up when everything is thrown away; an older result is ignored. */
  generation: number;
  ready: boolean;
  phase: 'rendering' | 'transferring';
  bytes: number;
  releaseSec?: number;
}

export interface HoldRenderJob {
  id: SoundId;
  item: HoldSound;
  generation: number;
  instrument: NodalInstrument;
  options: NodalVoiceOptions;
}

export interface ToHoldRenderer {
  id: SoundId;
  instrument: NodalInstrument;
  options: NodalVoiceOptions;
  sampleRate: number;
}

export interface FromHoldRenderer {
  id: SoundId;
  /** Then nothing else is there. */
  error?: string;
  left: Float32Array;
  /** Mono: the same memory as `left`. */
  right: Float32Array;
  releaseSec: number;
}

/** One AudioContext with its AudioWorklet and its worker. */
export interface HoldDevice {
  ctx: BaseAudioContext;
  node: AudioWorkletNode | null;
  /** Settles when node and worker exist. */
  promise: Promise<boolean> | null;
  moduleLoaded: boolean;
  worker: Worker | null;
  workerURL: string | null;
  moduleURL: string | null;
  entries: Map<SoundId, HoldSound>;
  /** Not used. */
  renders: Map<unknown, unknown>;
  /** One job per held key; a newer one replaces it. */
  queue: Map<HeldKey, HoldRenderJob>;
  /** The job in the worker. */
  inflight: SoundId | null;
  /** What the two outputs are connected to. */
  routes: Record<string, AudioNode[]>;
  heldKeys: Map<HeldKey, { epoch: number; releaseSec: number }>;
  /* Newest key press per key, and newest one that has ended: later steps of it are ignored. */
  seenEpochs: Map<HeldKey, number>;
  releasedEpochs: Map<HeldKey, number>;
  generation: number;
  disposed: boolean;
}

/** Handle of a key that plays from memory. The fields of a player's handle that it lacks are named, so that both can be
    asked the same questions. */
export interface NodalHoldPcmHandle {
  id: string;
  isHoldPCM: true;
  /** The key is already up: nothing sounds. */
  isSuppressed?: boolean;
  noteOff(): void;
  isHoldClock?: undefined;
  backend?: undefined;
  runtimeBackend?: undefined;
  cut?: undefined;
  setTimbreX?: undefined;
}
