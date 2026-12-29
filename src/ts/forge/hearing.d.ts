/* The figure as sound: what Play, the automatic preview and the export of the Spectral Forge have in common
   (src/forge_and_melodic/10_audition_and_persistence.js). Zero runtime bytes.

   HearingRoute    which of the ways of listening is chosen (`__f333Route`)
   HearingRequest  the figure and the settings, a private copy
   HearingContext  the same settings, checked and completed (`IB`)
   key             text of everything that can be heard → AudioBuffer; only in memory, at most 16 or 192 MB, the longest
                   unused goes first; all are dropped when the player returns to the Live Room
   HearingJob      a sound that is being calculated. Whoever wants the same one joins; Stop cancels it for all. */

import type { JobControl } from '../runtime/job';
import type { ProjectSnapshot } from './projectSnapshot';

export type HearingRoute =
  /** The drawn lines, played by a plain oscillator. */
  | 'carrier'
  /** An instrument that was chosen for the figure (`carrierIntegralSelection.machineId`). */
  | 'hearing'
  /** Figure with the timbre of the donor. */
  | 'donor'
  /** … through the material pilot or a phrase transfer. */
  | 'hybrid'
  /** A donor is wanted, but not prepared yet. Never heard. */
  | 'donor-pending'
  /** The loaded recording itself. */
  | 'reference'
  /** The recording, formed by the drawing. */
  | 'body';

export interface HearingRequest {
  projectName: string;
  snapshot: ProjectSnapshot & Record<string, any>;
  machineId: string;
  previewBpm?: number;
  /** 0…1 */
  previewGain?: number;
  previewPitchSemitones?: number;
  loopPreview: boolean;
  maxPreviewDurationSec?: number;
  renderDurationSec?: number;
  /** `right-override`: the settings beside the figure count, not those saved in it. */
  valueSource?: 'right-override' | string;
  selectionOverride?: any;
  synthLabOverride?: any;
  harmonicXploreOverride?: any;
  /** Material of a passage transfer, added once it is known. */
  transferPassage?: any;
  onRenderProgress?: ProgressListener;
  onAudioPosition?(position: number): void;
  onAudioEnd?(): void;
  [detail: string]: any;
}
/** 0…1; it never goes back. */
export type ProgressListener = (progress: number) => void;

export interface HearingContext {
  machine: any;
  machineId: string;
  valueSource: string;
  valueSourceLabel: string;
  auditionSelection: any;
  bodySourceMode: string;
  carrierIntegralParams: any;
  /** Identifies the settings of the instrument (`paramsHash`) and the way it takes. */
  routeSignature: { machineId: any; bodySourceMode: any; antiBurstStrategy: any; rootFollowRoute: any; materialRoute: any; paramsHash: string };
  synthLab: any;
  harmonicXplore: any;
  previewBpm: number;
  previewGain: number;
  /** 1 = as drawn. */
  previewPitchRatio: number;
  loopPreview: boolean;
  /** Full length of the figure. */
  durationSec: number;
  previewDurationSec: number;
}

export interface RenderedHearing {
  /** Shared with the cache: read only. */
  buffer: AudioBuffer;
  cacheKey: string;
  cacheHit: boolean;
  context: HearingContext;
}

export interface HearingJob {
  /** Stop counts up; a job of an older epoch is void. */
  epoch: number;
  progress: number;
  listeners: Set<ProgressListener>;
  promise: Promise<RenderedHearing>;
  abortController: AbortController | null;
}

export interface SynthesisControl extends JobControl {
  preparedDonorKey?: string;
  rawRenderer?: any;
  /** For a miniature: keeps nothing. */
  transient?: boolean;
}

/** What the current way of listening sounds like: `buffer`, or `blob` for a donor when no buffer was asked for. */
export interface CurrentSound {
  buffer?: AudioBuffer;
  blob?: Blob;
  /** Seconds */
  duration: number;
  route: HearingRoute;
  /** The same before the transport volume; for asking whether there is a signal at all. */
  signalBuffer?: AudioBuffer;
  [detail: string]: any;
}

export interface HearingOptions {
  /** Always a buffer, never a file. */
  flacBuffer?: boolean;
  audioMode?: 'body' | string;
  onProgress?: ProgressListener;
  onEncodeProgress?: ProgressListener;
  /** 0…1 */
  fromPosition?: number;
  onPosition?(position: number): void;
  onEnd?(): void;
  isCurrent?(): boolean;
  state?: Xen.ForgeWorkspace;
  [detail: string]: any;
}

/** Remembers whether the sound for exactly these inputs lies ready; compared by identity. */
export interface ReadyMemo {
  inputs: unknown[];
  key: string;
  buffer: AudioBuffer | undefined;
  ready: boolean;
}

/** One line of a figure where it crosses a column of the grid. */
export interface CarrierPeak {
  id: string;
  voiceId: string;
  trackId: string;
  hz: number;
  energy: number;
  logHz: number;
  /** Row of the grid, with fraction. */
  bin: number;
  grain: number;
}

/** Transport controls of the Forge; they belong to no project. */
export interface ForgeMaster {
  /** Semitones −12…12 */
  readonly tuning: number;
  /** Percent, 0…400 */
  readonly volume: number;
  readonly revision: number;
}
