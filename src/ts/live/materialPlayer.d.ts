/* The Material Track while it sounds (src/audio/01a_drum_eq_and_beat_library.js, 01c_rfl_preview_and_parallel_runtime.js).

     MaterialPlan      how the loop has to run for this tempo
     MaterialPlayerRefs   what sounds now
     MaterialHandoff   the next loop, prepared, until its bar begins

   Zero runtime bytes. */

import type { MaterialEntry } from './materialLibrary';

/** How a material runs in the present tempo. */
export interface MaterialPlan {
  sharedTime: { audioNowSec: number; anchorSec: number; quantizeStepSec: number; [own: string]: any };
  barDurationSec: number;
  /** Bars it occupies in the time mode in use. */
  interpretedBars: number;
  desiredLoopDurationSec: number;
  loopStartSec: number;
  loopEndSec: number;
  sourceDurationSec: number;
  playbackRate: number;
  /** false: the material would have to run too slow or too fast; `unsupportedReason` says why. */
  supported: boolean;
  unsupportedReason: string | null;
  requiredRate: number;
  gainValue: number;
  startAtSec: number;
  syncToBeat: boolean;
}

/** Where a playing loop is on the audio clock. */
export interface MaterialTimeline {
  entryId: string;
  ctx: BaseAudioContext;
  bpm: number;
  playbackRate: number;
  /** Seconds. */
  duration: number;
  /** Time at which the loop would have begun at position 0. */
  originSec: number;
  bars: number;
  /** Bars cut off or added at the front and back. */
  front: number;
  back: number;
  startAtSec: number;
  offsetSec: number;
}

/** What a trim may change on a running player without building a new one. */
export interface MaterialCrop {
  player: any;
  ctx: BaseAudioContext;
  entryId: string;
  buffer: AudioBuffer;
  bpm: number;
  timeMode: string;
  syncToBeat: boolean;
  attApplied: number;
  playbackRate: number;
  loopStartSec: number;
  loopEndSec: number;
}

/** Level node of a loop; it carries the loop's timeline. */
export type MaterialGainNode = GainNode & {
  __xenMaterialTimeline?: MaterialTimeline;
  __xenMaterialCrop?: MaterialCrop;
  __xenEQDevice?: { dispose(): void; [own: string]: any } | null;
  __f49StartAt?: number;
  [own: string]: any;
};

export type MaterialSourceNode = AudioBufferSourceNode & { [own: string]: any };

export interface MaterialPlayerRefs {
  sourceRef: { current: MaterialSourceNode | null };
  gainRef: { current: MaterialGainNode | null };
  pitchRef?: { current: any } | null;
  panRef?: { current: any } | null;
  /** Counts every start; an older start gives up when it changed. */
  tokenRef: { current: number };
  /** Decoded audio by material. */
  cacheRef: { current: Map<string, AudioBuffer> };
  /** Material whose volume, pan and pitch apply. */
  __xenMaterialVoiceId?: string;
  /** The Material Track itself, not a layer. */
  __xenMaterialPrimary?: boolean;
  __xenMaterialTimeline?: MaterialTimeline | null;
  __f35639MaterialVolume?: number;
  __xenLRF5Pending?: MaterialHandoff | null;
  __xenLRF5ActiveId?: string;
  [own: string]: any;
}

/** Next loop, waiting for its bar. */
export interface MaterialHandoff {
  refs: MaterialPlayerRefs;
  timer: ReturnType<typeof setTimeout> | null;
  cancelled: boolean;
  entryId: string;
  /** Takes back the fade-out of the loop that sounds now. */
  restoreOld: (() => void) | null;
  releaseProbe(): void;
}

export interface MaterialStart {
  ctx: AudioContext;
  entry: MaterialEntry;
  quantizeBpm: number;
  timeMode: string;
  volume: number;
  syncToBeat: boolean;
  refs: MaterialPlayerRefs;
  /** The same loop was edited: go on at the matching place. */
  liveBarEdit?: boolean;
  /** Without the worklet player. */
  forceNativePhase?: boolean;
  getRhythmBus(ctx: BaseAudioContext): AudioNode;
  ensureMyzelPostFxRouter(ctx: BaseAudioContext): any;
  getForgeSend(): AudioNode | null | undefined;
  [own: string]: any;
}

/** Loop as the displays see it. */
export interface SoundingMaterial {
  ctx: BaseAudioContext;
  gain: GainNode;
  originSec: number;
  startAtSec: number;
  /** Seconds. */
  duration: number;
  bars: number;
  bpm: number;
}

/** The same for the Root Follow Loop. */
export interface SoundingRootFollow {
  /** Run of the loop. */
  token: number;
  ctx: BaseAudioContext;
  anchorSec: number;
  durationSec: number;
  /** Bars in the time mode in use, and as written. */
  bars: number;
  rawBars: number;
  bpm: number;
  entryId: string;
}

/** Layer that plays beside the Material Track. */
export interface MaterialLayer {
  ctx: BaseAudioContext;
  bpm: number;
  timeMode: string;
  syncToBeat: boolean;
  att: number;
  /** Versions of the edit and of the pitch variant that sound now. */
  editRevision: number;
  pitchVersion: any;
  refs: MaterialPlayerRefs;
}

/** A loop at another pitch and the same length, rendered in advance (`__XenMaterialPitchVariants`). */
export interface PitchVariant {
  status: 'idle' | 'pending' | 'ready' | 'failed';
  buffer: AudioBuffer | null;
  /** All variants of the same recording, by pitch and loop range. */
  map: Map<string, PitchVariant>;
  key: string;
}

/** The recording that plays under an id. */
export interface PitchSource {
  ctx: WeakRef<BaseAudioContext>;
  buffer: WeakRef<AudioBuffer>;
  entry: Partial<MaterialEntry> | null | undefined;
}

/** A loop on its way to a new place against the beat (Nudge). Reported by the voice, read by the display. */
export interface NudgeMotion {
  live: boolean;
  /** Still on its way. */
  active: boolean;
  /** Beats, with the sign of the Nudge reversed: above 0 = ahead of the beat. */
  phase: number;
  target: number;
  /** Speed while it catches up; 1 = normal. */
  rate: number;
  acceleration: number;
  feel: 'soft' | 'hard';
  /** Time of the audio context at which this was true. */
  audioTime: number;
  curve: NudgeCurve | null;
}

/** `phase` as a polynomial of u = elapsed / duration: c0 + c1·u + … + c5·u⁵. Times in seconds. */
export interface NudgeCurve {
  c0: number;
  c1: number;
  c2: number;
  c3: number;
  c4: number;
  c5: number;
  duration: number;
  elapsed: number;
  /** Seconds per beat. */
  beat: number;
  /** Phase on arrival. */
  end: number;
}
