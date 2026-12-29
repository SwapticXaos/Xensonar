/* State of the master recorder (src/audio/03_recorder.js). Zero runtime bytes. */

/** One take at a time. Short takes lie in memory, long ones on disk. */
export interface RecorderState {
  isRecording: boolean;
  durationMs: number;
  hasTake: boolean;
  /** The take outgrew memory and continues on disk. */
  spilledToDisk: boolean;
  /** The take is a long session: it is played, cut and exported from disk, part by part. */
  longSessionTake?: boolean;
  filenameBase: string;
  exportStatus: string;
  exportMessage: string;
  /** Tempo at the start of the recording. */
  liveBpm: number | null;
}
