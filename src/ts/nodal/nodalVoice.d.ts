/* Structures of the Nodal audio runtime (src/nodal/04_audio_runtime.js, inside the worklet). Zero runtime bytes. */

import type { NodalPlan, NodalVoice } from './nodalPlan';

/** Two seconds of a held note, recorded so that it can be played back cheaply. */
export interface NodalHoldCapture {
  token: any;
  planId: any;
  left: Float32Array;
  right: Float32Array;
  frames: number;
  invalid: boolean;
}

/** One of the fixed voice slots of the worklet. A free slot is null in `slots`; its record is reused. */
export interface NodalVoiceRecord {
  id: any;
  planId?: any;
  plan: NodalPlan;
  voice: NodalVoice;
  pooled: any;
  /** Share of the voice budget this note uses. */
  cost: number;
  start: number;
  rendered: boolean;
  releaseAtFrame: number | null;
  quietTailBlocks: number;
  /** 0 = left, 1 = right, 2 = both. */
  lane: number;
  holdPCM?: boolean;
  holdPCMId?: any;
  holdClock?: any;
  g3?: NodalHoldCapture | null;
  [detail: string]: any;
}
