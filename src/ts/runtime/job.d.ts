/* Structures of longer work: render, analysis, compile (src/runtime, src/forge, src/rooms). Zero runtime bytes. */

/** How the caller follows a job and stops it. */
export interface JobControl {
  signal?: AbortSignal;
  /** Throws as soon as the result is no longer wanted. */
  check?(...args: any[]): void;
  onProgress?(...progress: any[]): void;
  /** Lower runs first. */
  priority?: number;
}

/** Work for a worker of its own, with a fallback on the page. */
export interface OfflineJob extends JobControl {
  script: any;
  /** The message to the worker, or a function that builds it. */
  payload: any;
  transfer?: Transferable[] | ((payload: any) => Transferable[]);
  options?: JobControl & { [setting: string]: any };
  decode?(message: any): any;
  fallback?(...args: any[]): any;
  label?: string;
}

/** Playfield notes over a duration, compiled by the Fractalia and Emilia engines. */
export interface FieldCompileRequest extends JobControl {
  grid?: any;
  tracks?: any[];
  durationSec?: number;
  instrument?: any;
  resolution?: string;
  captureResolution?: string;
  diagnostics?: Record<string, any>;
  [detail: string]: any;
}
