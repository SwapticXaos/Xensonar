/* Inside the Nodal processor (src/nodal/04_audio_runtime.js, in the audio thread). Zero runtime bytes.

   PlanBank       an installed instrument with its voices, built in advance
   VoiceSlot      one of the fixed slots (32 for the player's instruments); a free slot is null in `slots`, its record is reused
     ├─ voice     what fills the block: a kernel voice, or a reader of stored PCM
     ├─ holdClock a held key that repeats by itself, on audio frames
     ├─ holdRetrigger … or one repetition that the page has ordered
     └─ g3        a recording of the note for later
   Nothing is allocated while sound is computed. Frames count from the start of the AudioContext (`currentFrame`). */

import type { TempoWarp } from '../live/holdGesture';
import type { NodalPlan, NodalVoice, NodalVoiceOptions } from './nodalPlan';
import type { HoldPcmIdentity } from './playerMessages';
import type { ReusableVoice } from './preparation';

/* --- Installed instruments --- */

/** A voice of the pool. `busy` = belongs to a slot. */
export interface PooledVoice {
  voice: ReusableVoice;
  busy: boolean;
}

export interface PlanBank {
  plan: NodalPlan;
  pool: PooledVoice[];
  /** false = a new voice is built for every note (Emilia instruments of version 1). */
  reusable: boolean;
  /** The pool is not complete yet; until then no note of this instrument starts. */
  building: boolean;
  /** Size of the pool: as many voices as the budget allows at once. */
  target: number;
  prepared: boolean;
}

/* --- Stored PCM --- */

export interface StoredPcm {
  pcmId: number;
  planId: string;
  left: Float32Array;
  /** null = mono. */
  right: Float32Array | null;
  bytes: number;
}

/** Attack of a held key; may only replace a note with the same identity. */
export interface HoldPcm extends StoredPcm {
  renderIdentity: Readonly<HoldPcmIdentity>;
}

/** A held note, recorded while it plays, so that it can be played back cheaply. */
export interface NodalHoldCapture {
  token: number;
  planId: string;
  left: Float32Array;
  right: Float32Array;
  /** Filled so far. */
  frames: number;
  /** The note was changed while it played (pitch, key up) or did not fit: throw the recording away. */
  invalid: boolean;
}

/* --- Held keys --- */

/** The tempo map of the page, plus what the processor computes once from it. */
export interface HoldWarp extends TempoWarp {
  /** Start frame for which `sb`, the beat of that frame, was computed. */
  s0?: number;
  sb?: number;
}

/** Grid of a held key: step i lies on frame start + i · interval, or on the gliding beat if `warp` is set. */
export interface HoldTimeline {
  /** Frame of step 0. */
  start: number;
  /** Frames per step. */
  interval: number;
  /** Next step that has not sounded. */
  index: number;
  warp: HoldWarp | null;
}

/** What `step()` needs to know the frame of a step. */
export interface HoldStepGrid extends Omit<HoldTimeline, 'index'> {
  pattern: number[];
  /** Shift of each step as a share of a step. */
  slotMicrotiming?: number[] | null;
}

/** A held key that repeats by itself. */
export interface HoldClockState extends HoldTimeline, HoldStepGrid {
  /** 1 = sounds, 0 = silent. */
  pattern: number[];
  slotMicrotiming: number[] | null;
  options: NodalVoiceOptions;
  /** Per step, if pitch or volume differ between steps. */
  stepOptions: NodalVoiceOptions[] | null;
  /** Prepared attack to play from now on; null = compute it live. */
  pcmId: number | null;
  /** Its reader, made when the message came, taken over at the next step. */
  nextPcmVoice?: ReusableVoice | null;
  nextPcmId?: number | null;
  /** A step is sounding: from `attackFrame` to `endFrame`. */
  sounding: boolean;
  attackFrame: number;
  endFrame: number;
}

/** The three functions of the clock, shared with the C11 worklet (`xenHoldClockSource`). */
export interface HoldClockRules {
  /** null = not a valid clock; otherwise the volumes and shifts of the steps. */
  check(config: import('../live/holdGesture').HoldClock | null | undefined): { gains: number[] | null; micros: number[] | null } | null;
  time<Timeline extends HoldTimeline>(old: Timeline, config: import('../live/holdGesture').HoldClock, rate: number, now: number, first?: number): Timeline;
  time(old: null, config: import('../live/holdGesture').HoldClock, rate: number, now: number, first: number): HoldTimeline;
  step(clock: HoldStepGrid, step: number): number;
}

/** One repetition, ordered by the page. The last order wins. */
export interface HoldRetrigger {
  /** Frame of the attack. */
  at: number;
  options: NodalVoiceOptions;
  pcmHoldId: number | null;
}

/* --- Voice slots --- */

/** The record of a slot. While the slot is free `voice` and `plan` are null. */
export interface NodalVoiceRecord {
  id: string | null;
  planId?: string;
  plan: NodalPlan | null;
  voice: NodalVoice | null;
  /** Where the voice came from; null for PCM and for voices built for this note alone. */
  pooled: PooledVoice | null;
  /** Share of the voice budget this note uses now. */
  cost: number;
  /** First frame. */
  start: number;
  /** Has sounded. A note that is stopped before that ends without a fade. */
  rendered: boolean;
  /** Key up came before the first sound: play 25 ms, then release. */
  releaseAtFrame: number | null;
  /** Blocks in a row in which the tail was inaudible (below -90 dB). */
  quietTailBlocks: number;

  /** Output of the node: 0 = wave, 1 = particles, 2 = keyboard. */
  lane: number;
  /** Lane whose pan it follows. */
  mixLane?: string;
  agentIndex?: number | null;
  /* Pan as a 2 x 2 matrix: left = A·l + B·r, right = C·l + D·r. `cur…` moves to `pan…` within `panRamp` frames. */
  panA: number;
  panB: number;
  panC: number;
  panD: number;
  curA: number;
  curB: number;
  curC: number;
  curD: number;
  panRamp: number;

  /* Phaser of a held key: the pointer moves `target`, 0.5 = dry. */
  nodalColorEnabled: boolean;
  nodalColorTarget: number;
  nodalColorCurrent: number;
  /** Four stages, two channels, last input and output of each. */
  nodalPhaseState: Float32Array;
  /** The state is all zero. */
  nodalPhaseClean: boolean;

  /** Plays stored PCM of any kind. */
  pcmPoc: boolean;
  /** … namely the prepared attack of a held key: `holdPCMId`, made for `holdPCMFrequency`. */
  holdPCM: boolean;
  holdPCMId: number | null;
  holdPCMFrequency: number | null | undefined;
  /** Key press this note belongs to; messages about another press are ignored. */
  holdEpoch: number | null;
  holdClock: HoldClockState | null;
  holdRetrigger: HoldRetrigger | null;

  /* Crossfade into a repetition: 128 frames from `holdFadeAt`. The old sound is in the two buffers, which begin at
     frame `holdFadeOrigin`. */
  holdFadeActive: boolean;
  holdFadeOrigin: number;
  holdFadeAt: number;
  holdFadeFrames: number;
  holdOldL: Float32Array;
  holdOldR: Float32Array;

  g3: NodalHoldCapture | null;
}

/** A slot in use. */
export interface VoiceSlot extends NodalVoiceRecord {
  id: string;
  plan: NodalPlan;
  voice: NodalVoice;
}

/** … of a held key: its voice can start again. */
export interface HeldSlot extends VoiceSlot {
  voice: ReusableVoice;
}

/** … that repeats by its own clock. */
export interface ClockedSlot extends HeldSlot {
  holdClock: HoldClockState;
}

/** Test recorder: blocks of 2048 frames of the keyboard output. */
export interface TestRecorder {
  enabled: boolean;
  /** Filled in this block. */
  pos: number;
  /** Frame of its first sample. */
  frame: number;
  frames: number;
  limit: number;
  l: Float32Array;
  r: Float32Array;
}

/** Limits given to the processor when it is made. */
export interface ProcessorPolicy {
  maxCost?: number;
  maxVoices?: number;
  /** Price of a note whose key is up, as a share of the full price. */
  tailCostScale?: number;
  /** Second output for the particles, third for the keyboard. */
  separateLanes?: boolean;
  separateKeyboard?: boolean;
}
