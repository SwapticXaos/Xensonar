/* The Nodal player: what the app holds in its hand to play Nodal instruments (src/nodal/04b_live_player_and_admission.js).
   Zero runtime bytes.

   createPlayer(context, destination, admission, policy) → NodalPlayer: one AudioWorkletNode with up to 32 voices
     prepare(instrument) → PreparedPlan  compiled (by a worker), installed, ready to sound
     noteOn(instrument, NoteRequest)     → NoteHandle, or null: a note that cannot start now is dropped, never queued
       ├─ ActiveNote                     its entry until the processor reports the end
       └─ three ways to stored PCM       the note costs less if exactly this note has been rendered before

   A note needs three permissions, in this order: the limits of this player, the ledger that all players of an AudioContext
   share (CapacityLedger), and a ticket of the app (PlayerAdmission). All three are given back when the voice has ended.
   Messages to and from the processor: playerMessages.d.ts. */

import type { HoldClock } from '../live/holdGesture';
import type { NodalInstrument } from './instrument';
import type { NodalAdmissionTicket } from './nodal';
import type { HoldPcmIdentity, LanePlacement } from './playerMessages';
import type { NodalPlan, NodalVoiceOptions } from './nodalPlan';
import type { PitchPreparation, PitchPreparationReport } from './preparation';

type Timer = ReturnType<typeof setTimeout>;

/* --- Permission to sound --- */

/** Permission for one voice. Whoever gets it must release it. */
export interface VoiceTicket {
  release(): void;
  /** The voice has become cheaper; false = refused. Not every giver can do that. */
  reduce?(cost: number): boolean | undefined;
}

/** What the app decides for a player. */
export interface PlayerAdmission {
  /** null = the app has no voice left. */
  acquire(cost: number, lane?: string): VoiceTicket | null;
  /** The voice is over and its ticket has been released. */
  onEnded?(voiceId: string): void;
  onError?(error: Error): void;
}

export interface PlayerPolicy {
  /** Budget of this player in cost units; an instrument costs 1 to about 13. */
  maxCost?: number;
  maxVoices?: number;
  /** Price of a compiled instrument; missing = the one written in the plan. */
  costForPlan?(plan: NodalPlan, sampleRate: number): number;
  /** … once its key is up. */
  tailCostForPlan?(plan: NodalPlan, sampleRate: number): number;
  tailCostScale?: number;
  /** Tails are never ended to make room for a new note. */
  preserveTails?: boolean;
  /** Compile outside the audio thread and build the voices one by one. */
  prepareOnControl?: boolean;
  /** Outputs of their own for particles and keyboard, connected with `route()` instead of `destination`. */
  separateLanes?: boolean;
  separateKeyboard?: boolean;
  /** Take part in the shared ledger of the AudioContext. 'primary' (the loop's own playback) has 2 units reserved. */
  sharedCapacity?: boolean;
  priority?: 'primary' | 'secondary';
  /** Every new instrument is played once unheard, so that the first real notes meet fast code. */
  rehearse?: boolean;
}

/** Budget shared by all players of one AudioContext. */
export interface CapacityLedger {
  register(priority?: 'primary' | 'secondary'): CapacityOwner;
  snapshot(): {
    activeCost: number;
    activeVoices: number;
    maxCost: number;
    maxVoices: number;
    primaryOwners: number;
    primaryReserve: number;
    players: number;
    rejected: number;
  };
}

export interface CapacityOwner {
  primary: boolean;
  /** Largest price among its instruments: this much stays reserved for a primary player. */
  demand: number;
  require(cost: number): void;
  acquire(cost: number): (VoiceTicket & { reduce(cost: number): boolean }) | null;
  dispose(): void;
}

/* --- Instruments --- */

/** An instrument in this player. The same record as long as it is installed: comparing it tells whether it still is. */
export interface PreparedPlan {
  /** 'plan-7' */
  id: string;
  plan: NodalPlan;
  /** The processor has built its voices. */
  ready: boolean;
  promise: Promise<PreparedPlan>;
  /** Under this number the preparation worker keeps the plan; missing without a worker. */
  workerPlanId?: number;
  /** Pitches of moving roots that are installed; the oldest of 64 goes first. */
  dynamicInstalled: Map<number, true>;
  /** Wanted moving pitches per lane, 'wave' or 'particle'. */
  frequencyFamilies?: Map<string, number[]>;
  frequencyState?: FrequencyState;
  gridPreparation?: PitchPreparation | null;
}

/** Preparing pitches that move with the cursor: at most one job at a time, always for the newest wish. */
export interface FrequencyState {
  /** Counts up with every new wish; answers to an older one are thrown away. */
  generation: number;
  inflight: boolean;
  latest: number[] | null;
  installed: Map<number, true>;
  timer: Timer | null;
  /** The worker failed for this wish: do not ask again. */
  failedGeneration: number;
}

/** Waiting for the processor to answer 'ready'. */
export interface PendingPlan {
  /** `plan.key` */
  key: string;
  timer: Timer;
  resolve(): void;
  reject(error: unknown): void;
}

/* --- Notes --- */

/** What a caller asks for. Missing values come from the instrument. */
export interface NoteRequest
  extends Pick<
    NodalVoiceOptions,
    | 'frequency'
    | 'velocity'
    | 'gain'
    | 'seed'
    | 'held'
    | 'durationSec'
    | 'attackSec'
    | 'releaseSec'
    | 'volumeCurve'
    | 'pitchCurve'
    | 'nodalTimbreEnabled'
    | 'nodalTimbreX'
    | 'nodalHoldIntervalMs'
  > {
  /** Voice budget, output and pan: see NoteMessage. */
  admissionLane?: string;
  routeLane?: string;
  mixLane?: string;
  agentIndex?: number | null;
  /** First stroke of a newly pressed key. */
  firstHit?: boolean;
  /** Fill in `started`, and give the player up if the processor does not answer within 1.2 s. */
  confirmStart?: boolean;
  /** Mark of the audio probe. */
  traceId?: any;

  /* A held key. All its notes share one voice as long as key and gesture stay the same. */
  nodalHoldKeyId?: string | null;
  /** Start of the key press, ms. */
  nodalHoldGestureEpochMs?: number;
  /** The processor repeats the note by itself. */
  nodalHoldClock?: HoldClock | null;

  /* Stored PCM */
  /** This note may be played from memory … */
  pcmG2?: boolean;
  /** … 'pcm' = only from memory, 'dsp' = never. */
  pcmG2Mode?: 'auto' | 'dsp' | 'pcm';
  /** … and may be recorded for the next time. */
  pcmG3Capture?: boolean;
  /** Never use a prepared attack. */
  forceLiveDSP?: boolean;
  pcmPoc?: boolean;
}

/** A note that has been sent to the processor. */
export interface NoteHandle {
  id: string;
  isHoldPCM?: undefined;
  /** Repeats by its own clock. */
  isHoldClock: boolean;
  backend: 'pcm' | 'dsp';
  /** What plays it now; null = it has ended. */
  runtimeBackend(): 'hold-pcm' | 'g2-pcm' | 'poc-pcm' | 'live-dsp' | null;
  /** Settles when the processor has accepted the note; null unless `confirmStart` was set. */
  started: Promise<void> | null;
  /** Key up. */
  noteOff(): void;
  /** End within 128 frames; false = has already ended. */
  cut(): boolean;
  /** false = this note cannot change its pitch (it plays from memory, or has ended). */
  setFrequency(hz: number): boolean;
  /** Colour of the phaser, 0…1; only for held keys. */
  setTimbreX(x: number): boolean;
}

/** A note of this player, from sending it until 'ended' or 'rejected'. */
export interface ActiveNote {
  ticket: NodalAdmissionTicket;
  lane: string;
  traceId: any;
  startSec: number;
  planId: string;
  cost: number;
  /** Rings on by itself after key up (kernel version 2). */
  natural: boolean;
  /** Seconds; Infinity for a held note. */
  gateEnd: number;
  releasing: boolean;
  cutRequested?: boolean;

  /* Which way it took. */
  pcmCostMode?: 'legacy' | 'pcm-aware';
  /** Units it costs less because it plays from memory. */
  pcmAdmissionSavings?: number;
  /** Prepared attack it plays now; in use as long as the note holds it. */
  holdPcmEntry?: HoldPcmEntry | null;
  g2Entry?: StoredNote;
  g2Chosen?: boolean;
  g2Hit?: boolean;
  g2Missed?: boolean;
  g2Bypassed?: boolean;
  /** Render this note for the next time, once it has ended. */
  g2Candidate?: StoredNoteJob;

  /** What the clock in the processor was last told; an equal wish is not sent again. */
  lastClockControl?: SentClock;
}

/** The voice of a held key; its key is '<lane>:<keyId>'. */
export interface HeldVoice {
  id: string;
  epoch: number;
  planId: string;
  handle: NoteHandle;
}

/** Copy of everything a 'hold-clock-update' would change. */
export interface SentClock
  extends Pick<NodalVoiceOptions, 'volumeCurve' | 'pitchCurve' | 'attackSec' | 'releaseSec'> {
  interval: number;
  /** Version of the tempo map, 0 without one. */
  warpV: number;
  pattern: number[];
  pitchRatios: number[] | null;
  slotVolumes: number[] | null;
  slotMicrotiming: number[] | null;
  frequency: number;
  velocity: number;
  gain: number;
  duration: number;
  seed: number;
  pcmId: number | null;
}

/** Waiting for 'started' (only notes with `confirmStart`). */
export interface PendingStart {
  timer: Timer;
  resolve(): void;
  reject(error: unknown): void;
}

/* --- Stored PCM: attacks of held keys --- */

/** One attack to render. `key` names instrument, sample rate and every property of the tone. */
export interface HoldPcmJob extends HoldPcmIdentity {
  key: string;
  planId: string;
  /** `plan.key` */
  planKey: string;
  plan: NodalPlan;
  durationSec: number;
  /** 'hint' = a neighbouring pitch that may be played next; any played tone goes first. */
  priority?: 'hint' | 'live';
  /** Was interrupted; its answer no longer counts. */
  abandoned?: boolean;
}

/** An attack that is installed in the processor. */
export interface HoldPcmEntry extends HoldPcmJob {
  id: number;
  bytes: number;
  /** Notes that play it; only unused ones are thrown out, the longest unused first. */
  uses: number;
  /** ms, `Date.now()` */
  touched: number;
}

/** The one attack that is being made: first rendered (`renderTimer`), then installed (`installId`, `timer`). */
export interface HoldPcmBusy {
  job: HoldPcmJob;
  renderTimer?: Timer;
  installId?: number;
  timer?: Timer;
  bytes?: number;
}

/* --- Stored PCM: whole short notes --- */

export interface StoredNoteJob {
  key: string;
  planKey: string;
  planId: string;
  plan: NodalPlan;
  frequency: number;
  options: NodalVoiceOptions;
}

/** A note in the memory of the processor. */
export interface StoredNote {
  id: number;
  key: string;
  planId: string;
  frequency: number;
  frames: number;
  bytes: number;
  uses: number;
  touched: number;
  /** Recorded from a playing note; missing = rendered by the worker. */
  origin?: 'live-dsp-capture';
}

/** Waiting for 'pcm-g2-ready' or 'pcm-poc-ready'. */
export interface PendingInstall {
  id: number;
  timer: Timer;
  resolve(value?: unknown): void;
  reject(error: unknown): void;
}

/** The note that is being recorded. */
export interface PendingCapture {
  token: number;
  timer: Timer;
  planId: string;
  planKey: string;
  /** Key it will be stored under. */
  key: string;
  frequency: number;
}

/** A page-side worker and the URL of its code. */
export interface SpawnedWorker {
  worker: Worker;
  url: string;
  revoke?(): void;
}

/* --- The player --- */

/** State of a player for diagnostics. */
export interface PlayerSnapshot {
  outputLanes: number;
  readyPlans: number;
  activeVoices: number;
  activeCost: number;
  maxCost: number;
  maxVoices: number;
  disposed: boolean;
  submitted: number;
  accepted: number;
  ended: number;
  rejected: number;
  /** Refused by the player: the permission that was missing. Refused by the processor: 'worklet:<reason>'. */
  rejectReasons: Record<string, number>;
  sharedCapacity: ReturnType<CapacityLedger['snapshot']> | null;
  gridPreparation: ({ planId: string } & PitchPreparationReport)[];
  [detail: string]: any;
}

export interface NodalPlayer {
  /** Compile and install; the instrument must come from `normalize()`. Notes need this to have finished. */
  prepare(instrument: NodalInstrument): Promise<PreparedPlan>;
  isPrepared(instrument: NodalInstrument): boolean;
  /** Id of the installed plan; the same for two instruments that sound the same. */
  preparedProgramId(instrument: NodalInstrument): string | null;
  /** Keep it installed although nothing plays it; `unpin` as often as `pin`. */
  pin(instrument: NodalInstrument): boolean;
  unpin(instrument: NodalInstrument): boolean;

  noteOn(instrument: NodalInstrument, options?: NoteRequest, startSec?: number): NoteHandle | null;
  /** Key up for good: late repetitions of this press are ignored from now on. */
  endHoldGesture(lane: string, keyId: string, epochMs: number): boolean;
  /** Cut all notes of a lane; returns how many. */
  stopLane(lane: string): number;
  stop(): void;
  dispose(): void;

  /* Prepare pitches; false = not possible now, notes sound all the same. */
  prepareFrequencies(instrument: NodalInstrument, frequencies: number[], family?: string): boolean;
  prepareGridFrequencies(instrument: NodalInstrument, frequencies: number[]): boolean;
  /** … and wait until they are installed. */
  warmFrequencies(instrument: NodalInstrument, frequencies: number[]): Promise<void>;
  hasPreparedFrequencies(instrument: NodalInstrument, frequencies: number[]): boolean | undefined;
  /** Render the attacks of the 16 pitches nearest to `anchor`; returns how many were asked for. */
  warmHoldPitches(
    instrument: NodalInstrument,
    frequencies: number[],
    tone?: { anchor?: number; velocity?: number; gain?: number; seed?: number }
  ): number;

  /** Connect the output of a lane, `aux` = effects that get the same signal. */
  route(lane: string, main: AudioNode, aux?: (AudioNode | null | undefined)[]): boolean;
  placement(state: LanePlacement): void;

  snapshot(): PlayerSnapshot;
  requestDiagnostics(): Promise<any>;
  holdPcmStatus(): any;
  pcmG2Status(): any;
  pcmG2Available(instrument: NodalInstrument, options: NoteRequest): boolean;
  pcmG2Clear(): boolean;
  pcmG2Problems(): string[];
  pcmG3Status(): any;
  pcmG3Problems(): string[];
  preparePcmPoc(instrument: NodalInstrument, options?: NoteRequest): Promise<any>;
  pcmPocStatus(): any;
}

/** `__XenNodalLive` */
export interface NodalLive {
  createPlayer(
    context: BaseAudioContext,
    destination: AudioNode,
    admission: PlayerAdmission,
    policy?: PlayerPolicy
  ): Promise<NodalPlayer>;
  diagnostics(): Promise<any[]>;
}
