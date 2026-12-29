/* The C11 sound core in its AudioWorklet, as the page sees it. Notes are records of 64 words; the page first reserves a
   place, then writes the record, then submits it. Zero runtime bytes. */

import type { EntrophonRecord } from './scheduledTone';

/** Places in the core: at most 64 notes, limited by render cost and voices. */
export interface CoreReservations {
  readonly unitLimit: number;
  readonly voiceLimit: number;
  usedUnits: number;
  usedVoices: number;
  count: number;
  /** Per place: 0 free, 1 reserved, 2 submitted. */
  states: Uint8Array;
  tokens: Uint32Array;
  frames: Float64Array;
  /** Place of a token, -1 = none. */
  find(token: number): number;
  fits(units: number, voices: number): boolean;
}

/** Carries records to the worklet: shared memory where the browser allows it, messages otherwise. */
export interface CoreTransport {
  readonly kind: string;
  readonly capacityRecords: number;
  readonly availableRecords: number;
  readonly peakInFlightRecords: number;
  trySend(record: Uint32Array): boolean;
  destroy(): void;
}

/** One core. Profile 0 plays tone plans; profile 1 plays Entrophon and the classic Wave Starter and can hold keys. */
export interface CoreHost {
  readonly context: AudioContext;
  destination: AudioNode;
  readonly profile: number;
  /** There from `createNode` to `destroy`, otherwise null. */
  node: AudioWorkletNode;
  diagnosticOwner: string | undefined;
  onFault: ((error: any) => void) | null;

  /** Session of the worklet; every note belongs to one, notes of an older one are dropped. */
  readonly epoch: number;
  readonly canSubmit: boolean;
  readonly transportKind: string | null;
  writer: CoreTransport | null;
  reservations: CoreReservations;
  /** Reserved, not submitted yet. */
  building: number;
  /* Limit per render quantum */
  admissionQuantum: number;
  quantumBuilds: number;

  /* The classic Wave Starter inside this core */
  waveReady?: boolean;
  waveNoiseReady?: boolean;
  waveNoiseBuffer?: AudioBuffer;
  waveMainDestination?: AudioNode;
  waveBodyDestination?: AudioNode;

  createNode(init: CoreInit): Promise<boolean>;
  currentContextFrame(): number;
  observeInputAge(ms: number): void;
  tryReserveAttack(token: number, frame: number, units: number, voices: number): boolean;
  reservedFrame(token: number): number;
  cancelUnsubmitted(token: number): void;
  onFinished(token: number, done: () => void): void;
  trySubmitRecord(record: Uint32Array): boolean;
  trySubmitTonePlan(record: Uint32Array): boolean;
  /** Connects the sends on demand; -1 = more than the core has outputs for. */
  resolveAuxRouteMask(targets: Iterable<AudioNode | null | undefined>): number;
  syncDirectMirrorTargets(targets: Iterable<AudioNode | null | undefined>): void;
  mute(): void;
  unmute(): void;
  cutLiveNotes(): boolean;
  panic(): void;
  destroy(): void;
  diagnosticSnapshot(): any;
}

export interface CoreInit {
  wasmBytes?: ArrayBuffer;
  compiledModule?: WebAssembly.Module;
  waveBank?: any;
  waveTanh?: any;
  waveNoise?: Float32Array;
}

/** The core of an audio context and who owns the notes. Held keys have copies with a host of their own per lane. */
export interface CoreRoute {
  host: CoreHost | null;
  ready: boolean;
  /** From then on nobody else plays these notes, even if the core fails. */
  owned: boolean;
  failedAfterOwnership: boolean;
  /** Next token. */
  token: number;
  encoder: { encode(note: EntrophonRecord): Uint32Array };
  waveEncoder: any;
  waveEnabled: boolean;
  submitted: number;
  failed: number;
  legacyFallbacks: number;
  lastLegacyFallbackReason: string | null;
  routeSnapshotTimer: number | null;
  routeSnapshotDirty: boolean;
  updateUi?(patch: any): void;
}

/** Place for a note that is about to be written. */
export interface CoreReservation {
  route: CoreRoute;
  host: CoreHost;
  token: number;
  frame: number;
  epoch: number;
}

/** Answer of the shadow worklet (src/audio/04_wave_worklet.js). It carries the counters of the report that changed;
    the page checks each one, because an older worklet may leave some out. */
export interface CoreReply extends Partial<import('../runtime/waveStarterReport').WaveStarterReport> {
  /** e.g. `wave-starter-shadow-ready`, `…-intent-ack`, `…-rejected`. */
  type?: string;
  /** Why something was rejected. */
  reason?: string;
  /** Number of the attack it answers. */
  sequence?: number;
  acceptedIntentCount?: number;
  /** Audio time in the worklet. */
  workletTimeSec?: number;
}
