/* The Entrophon lane of the Live Room (src/audio/entrophon/02_worklet_and_voice_backend.js). Zero runtime bytes. */

export type EntrophonSubmission = 'submitted' | 'ingress-full';

/** Counted on the audio path without drawing; `…SinceFlush` is what the next report to the trace contains. */
export interface EntrophonAttackCounters {
  submittedAttacks: number;
  submittedSinceFlush: number;
  failedSubmissions: number;
  failedSinceFlush: number;
  legacyBypasses: number;
  bypassesSinceFlush: number;
  lastBypassReason: string | null;
  lastSoundId: string | null;
  lastSubmissionOutcome: EntrophonSubmission | null;
  /** Flushed to the trace, not yet shown. */
  uiPendingOutcome?: EntrophonSubmission | null;
  dirty: boolean;
}

/** What the display shows. */
export interface EntrophonLaneStatus {
  enabled: boolean;
  state: string;
  ownsLane: boolean;
  sampleRate: number;
  transport: string | null;
  submittedAttacks: number;
  failedSubmissions: number;
  legacyBypasses: number;
  lastBypassReason: string | null;
  lastSoundId: string | null;
  lastError: string | null;
}
