/* One-shot fills: sounds of a session that a key plays once, over what is running
   (`__XenOneShotAssignments`, src/mix/03b_one_shot_assignments_and_worker.js). Zero runtime bytes. */

import type { RootFollowEntryConfig } from '../runtime/rflBankAndMaterialSelection';
import type { MaterialEntry } from './materialLibrary';

/** Up to twelve slots each. A drum pattern is always in `drum`, everything else in `melodic`. */
export interface OneShotFills {
  melodic: OneShotSlot[];
  drum: OneShotSlot[];
}

export interface OneShotSlot {
  kind: 'material' | 'rootFollow' | 'drum' | 'instrumentSample' | 'instrumentRendered' | string;
  /** Id in the library. The same sound of an instrument in a second slot gets "~2" … "~12" added. */
  id: string;
  name: string;
  playbackRole?: 'one-shot';
  /** 0…2 */
  volume: number;
  /** −1…1 */
  pan: number;
  /** Semitones −24…24; only in `melodic`. */
  pitch?: number;
  /** Set for the two instrument kinds. */
  sourceProvenance?: InstrumentSource;
  /** null = the whole sample. */
  samplePlaybackLengthSec?: number | null;
  /** Colours of the tile, "#rrggbb". */
  fillFrame?: string;
  fillPlate?: string;
}

/** The instrument a fill was taken from. */
export interface InstrumentSource {
  role: 'particle' | 'wave' | 'keyboard';
  presetId: string;
  /** kind 'instrumentSample': the recording and its SHA-256. */
  sampleId?: string;
  assetDigest?: string;
  /** kind 'instrumentRendered': what rendered it. */
  renderPresetId?: string;
  rendererId?: string;
}

/** A checked fill from an instrument. */
export interface InstrumentFill extends OneShotSlot {
  pitch: number;
  sourceProvenance: InstrumentSource;
}

/** … that plays a recording. */
export interface SampledFill extends InstrumentFill {
  sourceProvenance: InstrumentSource & { sampleId: string; assetDigest: string };
}

/** … that has to be rendered first. */
export interface RenderedFill extends InstrumentFill {
  sourceProvenance: InstrumentSource & { renderPresetId: string; rendererId: string };
}

export type FillRole = 'melodic' | 'drum';

/** Tempo of the Live Room; a fill lasts one bar of it. */
export interface FillClock {
  bpm: number;
  beatsPerBar: number;
  seconds: number;
}

/** What is stored of a fill, and how it becomes sound. */
export interface FillSource {
  playbackRole: string;
  /** Library and id it was looked up with. */
  locatorKind: string;
  id: string;
  storageFormat: 'drum-events' | 'synthetic' | 'hybrid' | 'raw-audio';
  /** Notes that are rendered, or a recording. Not set for drums. */
  playbackBackend?: 'structured-events' | 'pcm';
  config?: RootFollowEntryConfig | null;
  audio?: MaterialEntry | null;
  /** The notes are missing. */
  unsupported?: boolean;
}

/** Part of a recording that is stretched to one bar. */
export interface FillRegion {
  kind: string;
  storageFormat: string;
  buffer: AudioBuffer;
  /** Seconds. */
  start: number;
  sourceSeconds: number;
}

/** A fill, ready to play. */
export interface PreparedFill {
  kind: 'drum' | 'synthetic' | 'materialPCM' | string;
  storageFormat: string;
  buffer: AudioBuffer;
  [detail: string]: any;
}

/** Slot of the store of ready fills; its key contains tempo, pitch and version of the source. */
export interface FillPreparation {
  status: 'preparing' | 'ready';
  value: PreparedFill | null;
  promise: Promise<PreparedFill> | null;
}

/** A fill that is sounding. All times in seconds of its audio context. */
export interface FillVoice {
  done: boolean;
  /** Is being faded out because more than eight are sounding. */
  retiring?: boolean;
  nodes: AudioNode[];
  sources: AudioBufferSourceNode[];
  sessionId: string | null;
  kind: string;
  id: string;
  ctx: AudioContext;
  at: number;
  end: number;
  /** End of the sound; may lie before `end`. */
  audibleEnd: number;
  gain: GainNode;
  pan: StereoPannerNode;
  preview: boolean;
  destination: AudioNode;
  eqId: string | null;
  volume: number;
  panning: number;
}

/** Where fills go: the audio graph of the Live Room, or a preview. */
export interface FillPort {
  ctx: AudioContext;
  destination: AudioNode;
}

/* --- Worker that changes the pitch without changing the length --- */

export interface PcmRequest {
  rate: number;
  sourceRate: number;
  /** Length of the result. */
  frames: number;
  /** Factor of the frequency. */
  pitch: number;
  /** Are handed over to the worker and empty afterwards. */
  channels: Float32Array[];
  loop?: boolean;
  [detail: string]: any;
}

export interface PcmResult {
  channels: Float32Array[];
  grainCount: number;
  /** Must be called once the samples have been copied; until then the memory counts as in use. */
  release(): void;
}

export interface PcmJob {
  id: number;
  /** null = handed over. */
  args: PcmRequest | null;
  /** Reserved memory. */
  bytes: number;
  resolve(result: PcmResult): void;
  reject(error: any): void;
}
