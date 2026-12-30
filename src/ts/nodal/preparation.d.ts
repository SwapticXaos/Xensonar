/* Computing ahead for Nodal, so that neither the page nor the audio thread has to do it when a note starts. Zero runtime bytes.

     instrument ──(worker, src/nodal/03_preparation_worker.js)──▶ plan + PitchPacket ──▶ processor
     more pitches: the coordinator asks the same worker; the grid preparation (src/instruments/07_pitch_preparation.js)
     hands them out in batches of 16.

   Prepared or not, a note sounds the same: an unprepared pitch is computed by the processor when the note starts. */

import type { NodalInstrument } from './instrument';
import type { NodalPlan, NodalVoice, NodalVoiceOptions } from './nodalPlan';

type Coefficients = Float64Array | Int8Array;

/** Everything of a voice that depends on the instrument and the sample rate, but not on the pitch. Shared, never written.
    Lists have one entry per node or per mode (three per node). */
export interface VoiceTemplate {
  lp: number;
  initialNoise: Uint32Array;
  initialPhase: Float64Array;
  initialR: Float64Array;
  initialI: Float64Array;

  /* Kernel 'coupled-modal-v1' */
  damping?: Float64Array;
  timbreStep?: Float64Array;
  initialModeR?: Float64Array;
  initialModeI?: Float64Array;
  nonlinearDrive?: Float64Array;
  sourceNoiseStep?: Float64Array;

  /* Kernel 'coupled-modal-v2' */
  rateLaws?: ExcitationLaws;
  damp?: Float64Array;
  oneMinusDamp?: Float64Array;
  pickupNorm?: number;
  glideStep?: number;
  registerGain?: number;
  anchoredLog?: Float64Array;
  hasDryImpulse?: boolean;
  /** 0 = tone, 1 = breath, 2 = impulse. */
  dryKind?: Int8Array;
  dryExcitation?: Float64Array;
  dryPickup?: Float64Array;
  dryPosition?: Float64Array;
  dryNoiseStep?: Float64Array;
  toneDrive?: Float64Array;
  impulseDrive?: Float64Array;
  breathDrive?: Float64Array;
  pickup?: Float64Array;
  sidePickup?: Float64Array;
  bandWeight?: Float64Array;
}

/** How an impulse and the dry sound decay, sample by sample; the same for all instruments at one sample rate. */
export interface ExcitationLaws {
  rate: number;
  impulse: Float64Array;
  dry: Float64Array;
}

/** 'dynamic' = up to 64 pitches of moving roots, 'grid' = up to 2048 pitches of the grid. */
export type PitchBank = 'dynamic' | 'grid';

/** Coefficients of up to 64 pitches, on their way to the processor. */
export interface PitchPacket {
  /** Missing = 'dynamic'. */
  bank?: 'grid';
  /** Comes once, with the instrument. */
  template?: VoiceTemplate | null;
  pitches: PreparedPitch[];
  /** Grid only: pitches the grid no longer has. */
  removeFrequencies?: number[];
}

export interface PreparedPitch {
  hz: number;
  /** Version 1: six lists, version 2: seven; the order is the one of `rememberPitch` in the kernel. */
  arrays: Coefficients[];
}

/** What the kernel remembers per instrument and sample rate. */
export interface PitchFamily {
  entries: Map<number, Coefficients[]>;
  gridEntries?: Map<number, Coefficients[]>;
  /** Voice that never sounds; it computes the coefficients. */
  builder: KernelVoice | null;
  template: VoiceTemplate | null;
}

/** A voice of 'coupled-modal-v1' or '-v2': can be reset and used again. */
export interface ReusableVoice extends NodalVoice {
  reset(options?: NodalVoiceOptions): void | boolean;
}

/** … that computes, instead of playing stored PCM. */
export interface KernelVoice extends ReusableVoice {
  /** What other voices of the same instrument can take over from it. */
  getTemplate(): VoiceTemplate;
  /** Keeps the coefficients of its current pitch. */
  rememberPitch(bank: PitchBank): void;
  snapshot(): any;
}

/* --- The worker --- */

/** Loudness and pitch curves of an instrument, already sampled; the worker cannot read the drawn ones. */
export interface SampledContours {
  volumeCurve: number[] | null;
  pitchCurve: number[] | null;
}

export type ToPreparation =
  | { type: 'prepare'; id: number; instrument: NodalInstrument; sampleRate: number; contours: SampledContours }
  /** `planId` = id of the 'prepare' job that made the plan. */
  | { type: 'pitches'; id: number; planId: number; frequencies: number[]; sampleRate: number; bank?: PitchBank }
  | { type: 'forget'; planId: number };

export type FromPreparation =
  | { id: number; type?: undefined; plan: NodalPlan; prepared: PitchPacket | null; error?: undefined }
  | { id: number; type: 'pitches'; plan?: undefined; prepared: PitchPacket | null; error?: undefined }
  | { id: number; type?: undefined; plan?: undefined; prepared?: undefined; error: string };

export interface PreparationJob {
  type: 'prepare' | 'pitches';
  resolve(result: any): void;
  reject(error: unknown): void;
  timer: ReturnType<typeof setTimeout>;
}

/** An instrument the worker has compiled and keeps under `workerPlanId`. */
export interface PreparedInstrument {
  plan: NodalPlan;
  prepared: PitchPacket | null;
  workerPlanId: number;
}

/** The page's side of the worker. A job that is not answered in time (12 s, pitches 5 s) fails. */
export interface PreparationCoordinator {
  prepare(instrument: NodalInstrument, sampleRate: number, contours: SampledContours): Promise<PreparedInstrument>;
  prepareFrequencies(planId: number, frequencies: number[], sampleRate: number, bank?: PitchBank): Promise<PitchPacket | null>;
  prepareGridFrequencies(planId: number, frequencies: number[], sampleRate: number): Promise<PitchPacket | null>;
  forget(planId: number | null | undefined): void;
  dispose(): void;
}

/* --- Pitches of the grid, batch by batch --- */

/** Works for any synth: `Packet` is what its worker returns. */
export interface PitchPreparationSource<Packet> {
  prepare(batch: number[]): Packet | Promise<Packet>;
  /** false = not accepted. */
  install(packet: Packet, batch: number[]): boolean | void;
  /** Pitches that are no longer wanted. */
  prune?(frequencies: number[]): void;
  isCurrent?(): boolean;
  capacity?: number;
  batchSize?: number;
  pauseMs?: number;
  schedule?: typeof setTimeout;
  cancel?: typeof clearTimeout;
}

export interface PitchPreparation {
  /** The complete list of wanted pitches; replaces the one before. */
  update(frequencies: number[]): boolean;
  /** These first; changes nothing about what is wanted. */
  prioritize(frequencies: number[]): boolean;
  /** Settles when all wanted pitches are installed; fails when the list changes meanwhile. */
  whenReady(): Promise<void>;
  /** Is wanted. */
  covers(hz: number): boolean;
  /** Is installed. */
  has(hz: number): boolean;
  dispose(): void;
  snapshot(): PitchPreparationReport;
}

export interface PitchPreparationReport {
  generation: number;
  desired: number;
  resident: number;
  missing: number;
  inflight: boolean;
  disposed: boolean;
  error: string | null;
  jobs: number;
  submitted: number;
  stale: number;
  phase: 'disposed' | 'failed' | 'preparing' | 'pending' | 'submitted';
}

/* --- One sound, rendered to memory by a worker (`nodalPreviewWorkerEntry`) --- */

export interface RenderRequest {
  plan: NodalPlan;
  options: NodalVoiceOptions;
  sampleRate: number;
  /** Only the first frames of a held note, instead of a whole note. */
  holdAttackFrames?: number;
}

export interface RenderedByWorker {
  type: 'rendered';
  pcm?: Float32Array;
  left?: Float32Array;
  right?: Float32Array | null;
  /** Never sent, although `render()` returns it and two receivers in the player ask for it. */
  sampleRate?: undefined;
  message?: undefined;
}

export type RenderAnswer =
  | RenderedByWorker
  | { type: 'error'; message: string };

/** Result of `render()`. Kernel version 2 renders stereo; `pcm` is then the mono mix of the two. */
export type RenderedNote = { pcm: Float32Array; sampleRate: number; snapshot: any } & (
  | { left: Float32Array; right: Float32Array }
  | { left?: undefined; right?: undefined }
);
