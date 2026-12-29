/* Master recorder: the take and what is done with it (src/audio/03_recorder.js; its panel: src/runtime/instrument/09a_*, 09c_*).
   Zero runtime bytes. Takes on disk: longRecording.d.ts. */

import type { SongPartRecord } from '../wave/partReturn';

/** One take at a time. Short takes lie in memory, long ones on disk. */
export interface RecorderState {
  isRecording: boolean;
  durationMs: number;
  hasTake: boolean;
  /** The take outgrew memory and continues on disk. */
  spilledToDisk: boolean;
  /** The take is a long session: it is played, cut and exported from disk, part by part. */
  longSessionTake?: boolean;
  /** Which take on disk. */
  longTakeId?: string | null;
  /* From the time when long takes were exported in parts; written, no longer read. */
  longSessionParts?: number;
  longSessionPartIndex?: number;
  filenameBase: string;
  exportStatus: string;
  exportMessage: string;
  /** Tempo at the start of the recording. */
  liveBpm: number | null;
}

export type TakeSource = 'with_drums' | 'without_drums' | string;

/** Mark set while recording (F9, the logo or the edge of the window). */
export interface RecordingMarker {
  id: string;
  /** From the start of the take. */
  timeMs: number;
  /** The same moment as performance.now() and Date.now(), for comparing with other logs. */
  perfMs: number;
  epochMs: number;
  usedInCrop: boolean;
}

/** Section of the take, from its start. */
export interface TakeRange {
  startMs: number;
  endMs: number;
}

/** Section that was kept, with a name. Only the checked ones are exported or sent. */
export interface SavedCrop extends TakeRange {
  id: string;
  label: string;
  checked: boolean;
}

/** `off` until an analysis found a pulse. */
export type TakeSnap = 'off' | 'bar' | 'beat' | 'count';

/** Tempo, bars and song parts of the take. All times count from the start of the take, in seconds. */
export interface TakeAnalysis {
  analyzed: true;
  /** No clear pulse: no grid, and snapping stays off. */
  rhythmic: boolean;
  bpm: number | null;
  countsPerBar: number | null;
  /** Start of the first bar. */
  gridOriginSec: number;
  /** 0…1 */
  confidence: number;
  grid: TakeGrid | null;
  parts: SongPartRecord[];
  barCount: number;
  /** Why there is no pulse. */
  reason: string | null;
}
export interface TakeGrid {
  bars: number[];
  /** Counts within the bars. */
  segments: number[];
  [detail: string]: any;
}

/** What goes into a file or to another room. */
export interface TakeExport {
  buffer: AudioBuffer;
  /** `null` = the whole take. */
  range?: TakeRange | null;
  filenameBase: string;
  sourceMode: TakeSource;
  markers: RecordingMarker[];
  /** The take was replaced meanwhile. */
  cancelled?(): boolean;
}
export type TakeTarget = 'editor' | 'multitrack' | 'material';
export interface TakeSend extends TakeExport {
  target?: TakeTarget;
  meterMeta?: { bpm?: number; countsPerBar?: number } | null;
  labelOverride?: string | null;
  /** Several are sent in a row: stay in this room. */
  skipNavigate?: boolean;
}

/** Playback of a take on disk: read in pieces of a few seconds and lined up on the audio clock. */
export interface TakePlayerState {
  playing: boolean;
  /** Started, but the first piece is not read yet. */
  buffering: boolean;
  muted: boolean;
  /** 0…1 */
  volume: number;
  durationMs: number;
  positionMs: number;
  looping: boolean;
  loopRange: TakeRange | null;
}
export interface TakePlayerOptions {
  getAudioContext(): Promise<AudioContext> | AudioContext;
  /** Samples from `first` up to, not including, `last`: left and right in turn. */
  readFrames(take: import('./longRecording').LongTake, first: number, last: number): Promise<Float32Array>;
  onStateChange?(state: TakePlayerState): void;
  onPlayheadMs?(ms: number): void;
  onError?(error: unknown): void;
  /** Length of a piece. */
  chunkSec?: number;
  /** How far ahead pieces are lined up. */
  lookaheadSec?: number;
  maxQueuedSources?: number;
}
/** Everything in milliseconds; what is missing or `null` means: from where it stands, to the end. */
export interface TakePlayRequest {
  meta?: import('./longRecording').LongTake | null;
  startMs?: number | null;
  rangeStartMs?: number | null;
  endMs?: number | null;
  /** Only with a range. */
  loop?: boolean;
}
