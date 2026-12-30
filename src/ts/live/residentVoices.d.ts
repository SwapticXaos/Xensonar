/* Voices that live inside an audio worklet instead of being built from nodes, so a busy page cannot make them stutter
   (src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js). Zero runtime bytes.

   RawResident (class `a6`)     one Root Follow loop: its samples go to the worklet once, then only LoopGrainProgram changes
   ParticleResident (`Are`)     short oscillator tones of the particles: reserve → VoiceTicket → submit(ParticleVoice)

   Both borrow memory from one budget (`Yj`, 32 MB). When a loop or a tone cannot run there, the caller builds nodes as before. */

import type { RootFollowRefs } from './rootFollowLoop';
import type { GranularWorkletTuning } from '../runtime/granularBridgeMath';
import type { LiveTempoWarpLike } from '../runtime/grainSyncAndDiagnostics';

/** Memory taken from the budget. */
export interface MemoryLease {
  /** Gives it back; calling it again does nothing. */
  release(): void;
}

/* --- Root Follow loop --- */

/** How the worklet cuts the loop into grains. Times on the audio clock, seconds. */
export interface LoopGrainProgram {
  /** Tempo changes during the run; null = steady. */
  warp: LiveTempoWarpLike | null;
  /** "fragment" needs a LoopSampleMap. */
  mode?: 'base' | 'fragment' | string;
  /** When the loop would have begun at position 0. */
  transportAnchorSec: number;
  desiredLoopDurationSec: number;
  /* Part of the material that is played. */
  loopStartSec: number;
  loopEndSec: number;
  stepSec: number;
  windowSec: number;
  /** Pitch to follow. */
  rawTargetHz: number;
  /** Pitch of the material; null = unknown, then it is played relative to the pitch at the start (`sessionAnchorHz`). */
  entryRootHz: number | null;
  sessionAnchorHz: number | null;
  /** Where the glide to `rawTargetHz` is. */
  smoothedRootHz: number | null;
  tuning: GranularWorkletTuning;
}

/** Where the material can be cut without a click; computed in a worker. Arrays own their memory, so they can be handed over. */
export interface LoopSampleMap {
  version: number;
  sourceId: number;
  /** Sample rate */
  sr: number;
  /** Samples */
  n: number;
  duration: number;
  /** Samples per entry of `amp`, `slope`, `energy` and `peak`. */
  hop: number;
  /** One value per sample. */
  base: Float64Array;
  /** 1 = crosses zero here. */
  cross: Uint8Array;
  amp: Float32Array;
  slope: Float32Array;
  energy: Float32Array;
  peak: Float32Array;
}

export interface LoopResidentSource {
  ctx: AudioContext;
  refs: RootFollowRefs;
  buffer: AudioBuffer;
  entryId: string;
  /** false: the settings ask for something the worklet cannot do. */
  eligible: boolean;
}

/** Sends the samples ahead, before the loop starts. */
export interface LoopPreload extends LoopResidentSource {
  mode: LoopGrainProgram['mode'];
}

export interface LoopWindowRequest extends LoopResidentSource {
  destination: AudioNode;
  /** Start of the first grain. */
  firstWindowSec: number;
  program: LoopGrainProgram;
}

/** Where the worklet stopped, for the caller to go on. */
export interface LoopHandback {
  nextSliceStart: number;
  materialSmoothedRootHz: number | null;
  sessionAnchorHz: number | null;
}

/** "arming" and "owned": the worklet plays. "draining": it finishes the last grains. */
export type LoopResidentState = 'preparing' | 'ready' | 'arming' | 'owned' | 'draining' | 'stopped' | 'fault';

export interface LoopResidentStatus {
  state: LoopResidentState;
  /** Why it stopped or failed, as a code. */
  reason: string | null;
  session: number;
  asset: string | null;
  /** Run of the loop (`refs.tokenRef`). */
  token: number | null;
}

/** For the diagnosis file; the last 64. */
export interface LoopResidentEvent extends LoopResidentStatus {
  kind: 'attempt' | 'state';
  entryId: string;
  mode: LoopGrainProgram['mode'] | null;
}

/* --- Particle tones --- */

export interface VoiceFilter {
  type: 'lowpass' | 'highpass' | 'bandpass';
  /** Hz */
  frequency: number;
  q: number;
}

/** Times on the audio clock, seconds. */
export interface VoiceEnvelope {
  start: number;
  peakAt: number;
  releaseAt: number;
  /** When the level has reached `floor`. */
  floorAt: number;
  stop: number;
  floor: number;
  peak: number;
  /** "target" falls with `timeConstant`, "exponential" reaches `floor` at `floorAt`. */
  mode: 'target' | 'exponential';
  timeConstant?: number;
}

export interface ParticleVoice {
  /** Hz */
  frequency: number;
  /** Without "custom". */
  type: OscillatorType;
  /** One to three. */
  filters: VoiceFilter[];
  envelope: VoiceEnvelope;
}

/** A place for one voice, to be used (`submit`) or given back (`cancel`). */
export interface VoiceTicket {
  id: number;
  bridge: ParticleResident;
  /** The voice is written into it and it goes to the worklet; it comes back later. */
  buffer: ArrayBuffer;
  /** Number of filters. */
  cost: number;
}

export interface ParticleResident {
  submit(ticket: VoiceTicket, voice: ParticleVoice, destinations: AudioNode[], release: () => void): boolean;
  cancel(ticket: VoiceTicket): void;
  /** Ends a voice early. */
  cut(id: number): void;
}

/** A voice that is reserved or sounds. */
export interface VoiceClaim {
  id: number;
  cost: number;
  /** Outputs of the worklet it uses, one bit each. */
  mask: number;
  /** The worklet has read it. */
  consumed: boolean;
  /** Date.now() by which that must have happened. */
  deadline: number;
  /** Audio clock */
  stop: number;
  release(): void;
}

/** What went wrong in the worker. */
export interface WorkerFailure {
  kind: string;
  message: string | null;
  filename: string | null;
  line: number | null;
  column: number | null;
}
