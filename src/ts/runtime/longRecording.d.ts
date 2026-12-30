/* Long recordings on disk (src/audio/02b_long_master_pcm_store.js, database "xensonar-master-long-sessions-v1"). Zero runtime bytes.

   A recording is one LongTake in the store "takes" plus its samples in the store "pcm": blocks of `chunkBytes`, Float32, left and
   right in turn, under the keys "<id>-0000000", "<id>-0000001" … Every block is written together with a new LongTake, so after a
   crash everything up to the last block can still be played ("partial").
   Written by the master recorder (long sessions, and takes that outgrow memory) and by the stem recorder. */

import type { RecordingMarker, TakeSource } from './recorderState';

/** What the master recorder notes with its take. */
export interface TakeNotes {
  markers: RecordingMarker[];
  filenameBase: string;
  sourceMode: TakeSource;
  /** Tempo at the start of the recording. */
  liveBpm: number | null;
}

export interface LongTake extends Partial<TakeNotes> {
  id: string;
  schemaVersion: 2;
  format: 'float32-le-interleaved';
  channels: 2;
  sampleRate: number;
  createdAt: number;
  updatedAt: number;
  /** `recording` = begun, nothing on disk yet; `partial` = everything up to the last block; `ready` = finished properly. */
  status: 'recording' | 'partial' | 'ready';
  frames: number;
  committedFrames: number;
  /** Number of blocks. */
  parts: number;
  chunkBytes: number;
  /** The stem recorder's takes. They only live until they are handed over, and never appear in the list. */
  kind?: 'stem';
  stem?: string;
  /** Waveforms that were computed once, loudest value per column. */
  peakCache?: { width: number; values: number[] };
  stereoPeakCache?: { width: number } & StereoPeaks;
}

export interface StereoPeaks {
  left: number[];
  right: number[];
}

/** A take that is being written. */
export interface LongTakeWriter {
  id: string;
  sampleRate: number;
  /** The finished take; `null` until then. */
  meta: LongTake | null;
  /** Set by the owner; asked at every block. */
  metadata?(): Partial<TakeNotes>;
  getQueuedBytes(): number;
  /** Waits for the disk. Throws if writing has failed. */
  waitForQueueBelow(limitBytes?: number): Promise<void>;
  /** Left and right in turn. Throws if writing has failed or the disk is too slow. */
  append(samples: ArrayBuffer, frames: number): void;
  /** `partial`: only what is safely on disk counts. An empty take is removed. */
  finish(partial?: boolean): Promise<LongTake>;
  discard(): Promise<void>;
}

/** Target of a WAV that is written piece by piece. */
export interface WavSink {
  write(data: BlobPart): Promise<unknown>;
}
