/* What the Nodal player on the page and the processor in the audio thread say to each other. Zero runtime bytes.

     player     src/nodal/04b_live_player_and_admission.js     sends ToProcessor
     processor  src/nodal/04_audio_runtime.js                  answers with FromProcessor

   1. An instrument becomes playable      plan → (stage-needed → stage)… → ready
   2. A note                              note → started | rejected;  later cost, ended
      While it sounds                     frequency, release, cut, placement
      A held key that repeats             hold-clock-update | hold-retrigger, nodal-hold-x
   3. Attacks that need not be computed   pcm-hold-…  held keys   (rendered by a worker)
                                          pcm-g2-…    short notes (stored renders)
                                          pcm-g3-…    … recorded from the note itself while it plays
   4. Only on demand                      diagnostic, c2-… (test recorder)

   A plan is named 'plan-7', a voice 'voice-8': both count with the same counter of their player. Stored PCM has numbers.
   Times are seconds of the AudioContext, unless a field says frames. Arrays are transferred: the sender loses them. */

import type { HoldClock } from '../live/holdGesture';
import type { NodalPlan, NodalVoiceOptions } from './nodalPlan';
import type { PitchPacket } from './preparation';

type PlanId = string;
type VoiceId = string;
/** Number of a stored piece of PCM. Each of the three stores counts for itself. */
type PcmId = number;

/** Stereo PCM; `right` null = mono. */
interface StereoPcm {
  left: Float32Array;
  right: Float32Array | null;
}

/** The tone a prepared attack was rendered with. It may only stand in for a note that is exactly the same. */
export interface HoldPcmIdentity {
  frequency: number;
  velocity: number;
  gain: number;
  seed: number;
  durationSec?: number | null;
  held?: boolean | null;
}

/** Pan per lane, −1…1: 'keyboard', 'wave', 'particle', 'resident', and on top of it 'particle:<index>' for one particle. */
export type LanePlacement = Readonly<Record<string, number>>;

/* --- 1. Instruments --- */

type InstrumentMessage =
  /** Install an instrument. `paced`: its voices are built one by one, each on request. `share`: the rehearsal processor may take the
      installed plan under this name, once; it sends the name as `like` instead of a plan of its own. */
  | { type: 'plan'; id: PlanId; plan: NodalPlan; paced: boolean; prepared?: PitchPacket | null; share?: string; like?: undefined }
  | { type: 'plan'; id: PlanId; plan?: undefined; paced: boolean; prepared?: undefined; share?: undefined; like: string }
  /** Build one more voice of it (answer to 'stage-needed'). */
  | { type: 'stage'; id: PlanId }
  /** Coefficients for more pitches, or only the pitches to compute them for (no worker available). */
  | { type: 'pitches'; id: PlanId; prepared?: PitchPacket | null; frequencies?: number[] }
  /** Forget the instrument and all PCM made from it. */
  | { type: 'forget'; id: PlanId };

/* --- 2. Notes --- */

/** Start a note. At most one of the three PCM ids is set; without one the note is computed live. */
export interface NoteMessage {
  type: 'note';
  id: VoiceId;
  planId: PlanId;
  startSec: number;
  /** First stroke of a newly pressed key: may still start 350 ms late instead of 8 ms. */
  firstHit?: boolean;
  options: NodalVoiceOptions;

  pcmPocId?: PcmId | null;
  pcmG2Id?: PcmId | null;
  pcmHoldId?: PcmId | null;
  /** 'pcm-aware': a stored note costs 1 instead of the full price of its instrument. */
  pcmAdmissionPolicy?: 'legacy' | 'pcm-aware';
  /** Could have been stored PCM, but there was none; only counted. */
  pcmG2Candidate?: boolean;
  /** Record this note into the buffers of 'pcm-g3-arm' with the same token. */
  pcmG3CaptureToken?: number | null;

  /** Voice budget: 'particle' or 'wave' (which includes the keyboard). */
  lane?: string;
  /** Output of the node. */
  routeLane?: string;
  /** Lane whose pan it follows. */
  mixLane?: string;
  /** Particle 0…31 with a pan of its own. */
  agentIndex?: number | null;

  /** Start of the key press in ms; later messages about this key must name the same one. null = not a held key. */
  holdEpoch?: number | null;
  holdClock?: HoldClock | null;
}

type NoteMessages =
  | NoteMessage
  | { type: 'frequency'; id: VoiceId; frequency: number }
  /** Key up: the note fades with its own release. */
  | { type: 'release'; id: VoiceId }
  /** End within 128 frames, whatever its release. */
  | { type: 'cut'; id: VoiceId }
  /** The same, but only for a note that is already released: its tail makes room. */
  | { type: 'retire'; id: VoiceId }
  /** All notes. */
  | { type: 'stop' }
  /** A note was refused for lack of budget: for half a second inaudible tails end early. */
  | { type: 'reclaim-pressure'; cost: number }
  | { type: 'placement'; state?: LanePlacement | null };

/** Options of a held key: the player always names pitch and volume. */
export type KeyTone = NodalVoiceOptions & { frequency: number; gain: number };

interface HeldKeyChange {
  id: VoiceId;
  holdEpoch: number;
  options: NodalVoiceOptions;
  /** Prepared attack for these options; null = compute it live. */
  pcmHoldId?: PcmId | null;
}

type HeldKeyMessages =
  /** New pattern, tempo or tone for a key that repeats by its own clock. Not answered. */
  | (HeldKeyChange & { type: 'hold-clock-update'; holdClock: HoldClock })
  /** One repetition of a key without a clock. Answer: hold-retrigger-queued or -rejected. */
  | (HeldKeyChange & { type: 'hold-retrigger'; startSec: number })
  /** Position of the pointer while the key is held, 0…1: colour of the phaser. */
  | { type: 'nodal-hold-x'; id: VoiceId; holdEpoch: number; x: number };

/* --- 3. Stored PCM --- */

type PcmMessages =
  /* Held keys: at most 24 attacks, 12 MB. Answer: pcm-hold-ready or -error. */
  | (StereoPcm & {
      type: 'pcm-hold-install';
      pcmId: PcmId;
      planId: PlanId;
      renderIdentity: HoldPcmIdentity;
      /** The player has already looked at every sample. */
      hostValidated?: boolean;
    })
  | { type: 'pcm-hold-remove'; pcmId: PcmId }
  /* Short notes: at most 6, 2 MB. Answer: pcm-g2-ready or -error. */
  | (StereoPcm & { type: 'pcm-g2-install'; pcmId: PcmId; planId: PlanId })
  | { type: 'pcm-g2-remove'; pcmId: PcmId }
  | { type: 'pcm-g2-clear' }
  /* Two empty buffers in which the next note with this token is recorded.
     Answer: pcm-g3-armed, then pcm-g3-captured when the note has ended, or pcm-g3-failed. */
  | { type: 'pcm-g3-arm'; token: number; planId: PlanId; left: Float32Array; right: Float32Array }
  | { type: 'pcm-g3-disarm'; token: number }
  /* The first trial with a single stored note. Nothing in the app starts it any more. */
  | (StereoPcm & { type: 'pcm-poc-install'; pcmId: PcmId; planId: PlanId })
  | { type: 'pcm-poc-clear' };

/* --- 4. On demand --- */

export type ToProcessor =
  | InstrumentMessage
  | NoteMessages
  | HeldKeyMessages
  | PcmMessages
  | { type: 'diagnostic'; requestId: number }
  /** Test recorder: what leaves the keyboard output, for at most 32 seconds. */
  | { type: 'c2-capture-control'; enabled: boolean; maxSeconds?: number }
  /** End for good; `process()` returns false afterwards. */
  | { type: 'dispose' };

/** Counters of the processor. "Rendered" does not mean "heard". */
export interface ProcessorMetrics {
  accepted: number;
  renderStarted: number;
  ended: number;
  rejected: number;
  processBlocks: number;
  /** Blocks with at least one voice. */
  activeBlocks: number;
  renderedVoiceFrames: number;
  peakVoices: number;
  /* Held keys with a clock: frames copied straight, frames with the short fade before the next step, and how often a
     live voice was replaced by a prepared attack. */
  holdDirectFrames: number;
  holdGatedFrames: number;
  holdReaderSwaps: number;
}

export interface ProcessorSnapshot extends ProcessorMetrics {
  rejectReasons: Record<string, number>;
  activeCost: number;
  activeVoices: number;
  maxCost: number;
  maxVoices: number;
  frame: number;
  sampleRate: number;
  plans: number;
  [counter: string]: any;
}

export type FromProcessor =
  /* Instruments */
  | { type: 'stage-needed'; id: PlanId }
  | { type: 'ready'; id: PlanId }

  /* Notes */
  /** Accepted, not yet audible: the start may lie in the future. */
  | { type: 'started'; id: VoiceId; backend: 'pcm' | 'dsp' }
  /** Not accepted: 'late', 'voice capacity', 'plan missing', 'too far ahead' … The player drops it, it is never repeated. */
  | { type: 'rejected'; id: VoiceId; reason: string; message?: undefined }
  /** The voice has become cheaper (only its tail is left, or it now plays a prepared attack). */
  | { type: 'cost'; id: VoiceId; cost: number }
  /** The slot is free: only now the player gives its ticket back. */
  | { type: 'ended'; id: VoiceId }
  | { type: 'hold-retrigger-queued'; id: VoiceId }
  | { type: 'hold-retrigger-rejected'; id: VoiceId; reason: string }
  /** An instrument or a voice failed. `id` is missing when the message that failed had none. */
  | { type: 'error'; id?: PlanId | VoiceId; message: string; reason?: undefined }

  /* Stored PCM */
  | { type: 'pcm-hold-ready'; pcmId: PcmId }
  | { type: 'pcm-hold-error'; pcmId: PcmId; message: string }
  | { type: 'pcm-g2-ready'; pcmId: PcmId; bytes: number }
  | { type: 'pcm-g2-error'; pcmId: PcmId; message: string }
  | { type: 'pcm-g3-armed'; token: number }
  | CapturedNote
  | { type: 'pcm-g3-failed'; token: number; reason: string }
  | { type: 'pcm-poc-ready'; pcmId: PcmId }
  /** The player listens for it, but the processor reports this case as 'error' without an id. */
  | { type: 'pcm-poc-error'; pcmId: PcmId; message?: string }

  /* On demand */
  | { type: 'diagnostic'; requestId: number; snapshot: ProcessorSnapshot }
  | { type: 'c2-capture-status'; status: 'started' | 'stopped'; frames?: number }
  | { type: 'c2-nodal-audio'; frame: number; rate: number; left: Float32Array; right: Float32Array }
  | { type: 'c2-hold-clock-tick'; id: VoiceId; frame: number; index: number }
  | { type: 'c2-hold-reset-executed'; id: VoiceId; frame: number; scheduledFrame: number };

/** A note recorded while it played, before pan and effects. The buffers are the ones of 'pcm-g3-arm'; only the first
    `frames` are filled. */
export interface CapturedNote {
  type: 'pcm-g3-captured';
  token: number;
  planId: PlanId;
  frames: number;
  sampleRate: number;
  left: Float32Array;
  right: Float32Array;
}
