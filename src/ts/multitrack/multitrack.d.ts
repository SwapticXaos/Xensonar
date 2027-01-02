/* MULTITRACK-TS-02: Compile-time global interface registry for the XenSonar
   Multitrack subsystem (033-xen-multitrack-shared.js + js-020b-xen-room-multitrack).
   Zero bytes emitted into index.html. */

import type {
  AudioSeconds,
  BeatDuration,
  BeatPosition,
  Cents,
  ClipId,
  Decibels,
  Milliseconds,
  MultitrackChannelIntegrity,
  MultitrackValidationResult,
  NormalizedUnit,
  SampleCount,
  SampleIndex,
  SampleRateHz,
  StereoPan,
  TempoBpm,
  TrackId,
} from './multitrackContracts';

export type MultitrackClipFit = 'tempo' | 'natural' | 'bpm';
export type MultitrackWarpMode = 'grain' | 'synth';
export type MultitrackFadeShape = 'eq' | 's';

export interface MultitrackClipSynthRef {
  readonly kind: 'drum' | 'bass';
  readonly id: string;
  readonly name: string;
}

/** Song parts carried by a clip that came from the Wave Editor: s…e = start and end in seconds, l = letter, n = name, c = colour, o = colour of the edge. */
export interface MultitrackSongParts {
  readonly v: 1;
  readonly durationSec: number;
  readonly parts: readonly { readonly s: number; readonly e: number; readonly l: string; readonly n?: string; readonly c: any; readonly o?: any; readonly subs?: any }[];
}

export interface MultitrackClip {
  readonly id: ClipId | string;
  readonly materialId: string;
  readonly startBeat: BeatPosition | number;
  readonly inBeat: BeatPosition | number;
  readonly lenBeats?: BeatDuration | number;
  readonly repeats?: number;
  readonly gain: number;
  readonly fadeIn: BeatDuration | number;
  readonly fadeOut: BeatDuration | number;
  readonly fadeInShape?: MultitrackFadeShape;
  readonly fadeOutShape?: MultitrackFadeShape;
  readonly muted: boolean;
  readonly fit: MultitrackClipFit;
  readonly sourceBpm?: TempoBpm | number;
  readonly stretch?: number;
  readonly warp?: MultitrackWarpMode;
  readonly pitch?: Cents | number;
  readonly reverse?: boolean;
  readonly synth?: MultitrackClipSynthRef;
  readonly songParts?: MultitrackSongParts;
}

export interface MultitrackTrackFx {
  readonly lowCut: number;
  readonly highCut: number;
  readonly drive: NormalizedUnit | number;
  readonly echoBeats: BeatDuration | number;
  readonly echoFb: NormalizedUnit | number;
  readonly echoMix: NormalizedUnit | number;
  readonly reverb: NormalizedUnit | number;
  readonly spiral: NormalizedUnit | number;
  readonly psy: NormalizedUnit | number;
}

export interface MultitrackAutoPoint {
  readonly b: BeatPosition | number;
  readonly v: number;
}

export interface MultitrackTrack {
  readonly id: TrackId | string;
  readonly name: string;
  readonly volume: number;
  readonly pan: StereoPan | number;
  readonly mute: boolean;
  readonly solo: boolean;
  readonly pitch: Cents | number;
  readonly frozenBy?: string;
  readonly bounceOf?: string;
  readonly fx?: MultitrackTrackFx;
  readonly eq?: Record<string, unknown>;
  readonly auto?: Record<string, MultitrackAutoPoint[]>;
  readonly clips: MultitrackClip[];
}

export interface MultitrackSpiralConfig {
  readonly drive: NormalizedUnit | number;
  readonly color: NormalizedUnit | number;
  readonly motion: NormalizedUnit | number;
  readonly feedback: NormalizedUnit | number;
}

export interface MultitrackPsySendConfig {
  readonly patch: string;
  readonly res: 'grid' | 'fixed';
}

export interface MultitrackMasterStrip {
  readonly on: boolean;
  readonly glue: NormalizedUnit | number;
  readonly tape: NormalizedUnit | number;
  readonly air: Decibels | number;
  readonly ceil: Decibels | number;
}

export interface MultitrackMarker {
  readonly id: string;
  readonly beat: BeatPosition | number;
  readonly name: string;
  readonly color?: string;
}

export interface MultitrackProject {
  readonly format: 'xensonar.multitrack';
  readonly version: number;
  readonly id: string;
  readonly name: string;
  readonly bpm: TempoBpm | number;
  readonly beatsPerBar: number;
  readonly grid: { readonly div: number; readonly snap: boolean };
  readonly zoom: number;
  readonly trackHeight: number;
  readonly loop: {
    readonly on: boolean;
    readonly start: BeatPosition | number;
    readonly end: BeatPosition | number;
  };
  readonly master: {
    readonly volume: number;
    readonly reverbSize?: AudioSeconds | number;
    readonly strip?: MultitrackMasterStrip;
    readonly spiral?: MultitrackSpiralConfig;
    readonly psy?: MultitrackPsySendConfig;
  };
  readonly markers?: MultitrackMarker[];
  readonly tracks: MultitrackTrack[];
  readonly updatedAt: number;
}

export interface MultitrackInboxItem {
  readonly id?: string;
  readonly at?: number;
  readonly materialId: string;
  readonly name?: string;
  readonly origin?: string;
  readonly sourceBpm?: TempoBpm | number | null;
  readonly tempoSource?: 'known' | 'detected' | 'none';
  readonly tempoConfidence?: NormalizedUnit | number;
  readonly offsetSec?: AudioSeconds | number;
  readonly startBeat?: BeatPosition | number;
  readonly fit?: MultitrackClipFit;
  readonly synth?: MultitrackClipSynthRef;
  readonly songParts?: Record<string, unknown>;
}

export interface MultitrackTempoEstimate {
  readonly bpm: number | null;
  readonly confidence: number;
  readonly offsetSec: number;
}

export interface MultitrackInboxApi {
  db(): Promise<IDBDatabase>;
  add(item: MultitrackInboxItem, opts?: { quiet?: boolean }): Promise<number>;
  take(): Promise<MultitrackInboxItem[]>;
  count(): Promise<number>;
  send(opts: {
    channels: readonly Float32Array[];
    sampleRate: SampleRateHz | number;
    name?: string;
    origin?: string;
    bpm?: number | null;
    startBeat?: number;
    bars?: number | null;
    enqueue?: boolean;
    synth?: MultitrackClipSynthRef | null;
    songParts?: Record<string, unknown> | null;
  }): Promise<{ entry: { id: string }; sourceBpm: number | null; detected: MultitrackTempoEstimate }>;
  sendBlob(opts: {
    blob: Blob;
    name?: string;
    origin?: string;
    bpm?: number | null;
    enqueue?: boolean;
    startBeat?: number;
    bars?: number | null;
    synth?: MultitrackClipSynthRef | null;
    songParts?: Record<string, unknown> | null;
  }): Promise<{ entry: { id: string }; sourceBpm: number | null; detected: MultitrackTempoEstimate }>;
  detectTempo(monoSamples: Float32Array, sampleRate: SampleRateHz | number): MultitrackTempoEstimate;
  usage(materialId: string): Promise<{ clips: number; inbox: number }>;
}

export interface MultitrackRoundTripStatus {
  readonly active: boolean;
  readonly phase: 'idle' | 'opening' | 'editing' | 'saving';
  readonly clipId: string | null;
  readonly trackId: string | null;
  readonly label: string;
  readonly error: string;
}

export interface MultitrackRoundTripApi {
  status(): MultitrackRoundTripStatus;
  pending(): boolean;
  bound(editor: unknown): boolean;
  draftScope(editor: unknown): string[] | null;
  bind(editor: unknown, token: string): boolean;
  open(file: Blob, meta: Record<string, unknown>): Promise<boolean>;
  apply(editor: unknown): Promise<{ materialId: string; clipId: string; linkedLayers: number; linkedFx: number }>;
  cancel(reason?: string, token?: string | null): boolean;
  takeReceipt(): Record<string, unknown> | null;
  takeError(): string;
  clipIdentity(clip: unknown): string;
  /** The parts of the clip that is open in the Wave Editor, with its place on the time line. */
  incomingSongParts(): import('../wave/songParts').IncomingParts | null;
}

export interface AudioCaptureHandle {
  readonly ctx: AudioContext;
  readonly stream: MediaStream;
  readonly mode: 'worklet' | 'script';
  readonly tap?: { sp: ChannelSplitterNode; a: AnalyserNode; b: AnalyserNode; buf: Float32Array };
}

export interface AudioCaptureApi {
  attach(ctx: AudioContext, stream: MediaStream): Promise<AudioCaptureHandle>;
  finish(handle: AudioCaptureHandle): Promise<{
    channels: [Float32Array, Float32Array];
    first: number;
    sampleRate: number;
  }>;
  constraints(deviceId?: string): MediaStreamConstraints;
}

export interface ViewportRailView {
  readonly start: number;
  readonly visible: number;
  readonly total: number;
  readonly minVisible?: number;
}

export interface ViewportRailDragState {
  readonly mode: 'move' | 'resize-start' | 'resize-end';
  readonly y0: number;
  readonly start: number;
  readonly visible: number;
  readonly total: number;
  readonly minVisible: number;
  readonly h: number;
}

export interface ViewportRailApi {
  begin(rect: DOMRect | { width: number; height: number; left: number; top: number }, mode: 'move' | 'resize-start' | 'resize-end', client: number, view: ViewportRailView, axis?: 'x' | 'y'): ViewportRailDragState;
  jump(rect: DOMRect | { width: number; height: number; left: number; top: number }, client: number, view: ViewportRailView, axis?: 'x' | 'y'): { start: number; visible: number };
  move(state: ViewportRailDragState, client: number): { start: number; visible: number };
}

export interface MultitrackNodeFxApi {
  readonly buildSpiralBus: (ctx: BaseAudioContext, cfg: MultitrackSpiralConfig, bpm: number, dest: AudioNode) => unknown;
  readonly spiralOf: (raw: unknown) => MultitrackSpiralConfig;
  readonly SPIRAL_DEF: MultitrackSpiralConfig;
  readonly buildMasterStrip: (ctx: BaseAudioContext, cfg: MultitrackMasterStrip, dest: AudioNode) => unknown;
  readonly masterStripOf: (raw: unknown) => MultitrackMasterStrip;
  readonly MASTER_STRIP_DEF: MultitrackMasterStrip;
}

export interface MultitrackRoomModule {
  readonly XenMultitrackRoom: (props?: Record<string, unknown>) => unknown;
  readonly NodeFx: MultitrackNodeFxApi;
}

export interface MultitrackContractsApi {
  readonly version: string;
  readonly MT_DB_NAME: string;
  readonly MT_STORE_NAME: string;
  readonly MT_CURRENT_KEY: string;
  readonly MT_INBOX_KEY: string;
  readonly MT_FORMAT: string;
  readonly MT_VERSION: number;
  readonly MT_MAX_TRACKS: number;
  readonly MT_MAX_CLIPS: number;
  asBeatPosition(value: number, fallback?: number): BeatPosition;
  asBeatDuration(value: number, fallback?: number): BeatDuration;
  asAudioSeconds(value: number, fallback?: number): AudioSeconds;
  asMilliseconds(value: number, fallback?: number): Milliseconds;
  asSampleIndex(value: number, fallback?: number): SampleIndex;
  asSampleCount(value: number, fallback?: number): SampleCount;
  asSampleRateHz(value: number, fallback?: number): SampleRateHz;
  asTempoBpm(value: number, fallback?: number): TempoBpm;
  asDecibels(value: number, minDb?: number, maxDb?: number): Decibels;
  asStereoPan(value: number): StereoPan;
  asNormalizedUnit(value: number): NormalizedUnit;
  asCents(value: number): Cents;
  asTrackId(id: string): TrackId;
  asClipId(id: string): ClipId;
  beatsToSeconds(beats: BeatPosition | BeatDuration, bpm: TempoBpm): AudioSeconds;
  secondsToBeats(sec: AudioSeconds, bpm: TempoBpm): BeatDuration;
  secondsToSamples(sec: AudioSeconds, sampleRate: SampleRateHz): SampleIndex;
  samplesToSeconds(samples: SampleIndex | SampleCount, sampleRate: SampleRateHz): AudioSeconds;
  dbToLinear(db: Decibels): number;
  linearToDb(gain: number): Decibels;
  isFloat32Channel(value: unknown): value is Float32Array;
  assertStereoChannels(channels: readonly Float32Array[], expectedFrames?: SampleCount): MultitrackChannelIntegrity;
  validateMultitrackClip(clip: unknown): MultitrackValidationResult;
  validateMultitrackTrack(track: unknown): MultitrackValidationResult;
  validateMultitrackProject(project: unknown): MultitrackValidationResult;
  validateInboxItem(item: unknown): MultitrackValidationResult;
}

declare global {
  interface Window {
    __XenMultitrackContracts?: MultitrackContractsApi;
    __XenMultitrackInbox?: MultitrackInboxApi;
    __XenMultitrackRoundTrip?: MultitrackRoundTripApi;
    __XenAudioCapture?: AudioCaptureApi;
  }
  var __XenMultitrackContracts: MultitrackContractsApi | undefined;
  var __XenRoomBus: {
    publish?: (topic: string, payload?: any) => void;
    deliver?: (topic: string, payload: any, opts?: any) => Promise<boolean>;
  } | undefined;
  var __XenIDB: {
    /** `version` undefined = open it as it is. */
    open: (name: string, version: number | undefined, opts?: any) => Promise<IDBDatabase>;
    tx: (db: IDBDatabase, store: string | string[], mode: IDBTransactionMode, run: (...args: any[]) => any, opts?: any) => Promise<any>;
  };
  var __xenMeterAnalysis: { analyze?: (asset: any, startSec: number, windowSec: number) => any } | undefined;
  var __xenLoadDeferred: ((name: string) => any) | undefined;
  var __XenAudioDecode: { decode?: (blob: Blob, opts?: any) => Promise<AudioBuffer> } | undefined;
  var qT: string | number;
  var __registerDurableMaterial: (pkg: any, opts?: any) => Promise<{ id: string }>;
  var __xenRecorderFloatWav: (left: Float32Array, right: Float32Array, sampleRate: number) => Promise<Blob>;
  var __XenWaveCoreW01: { encodeWav?: (doc: any, opts?: any) => Uint8Array<ArrayBuffer> } | undefined;
  var __xenSongPartsExport: ((asset: any, durationSec: number) => any) | undefined;
  var __XenMaterialStore: { saveMaterialLink?: (payload: any) => Promise<any> } | undefined;
  var __xenAddWorkletModule: (ctx: AudioContext, code: string) => Promise<void>;
}

/** A clip edge, fade handle or whole clip under the pointer. `base` is the project before the drag: every step is computed from it. */
export interface MultitrackClipDrag {
  readonly id: string;
  /** Track the clip came from. */
  readonly from: string;
  /** Left / right edge, stretch left / right, fade in / out. */
  readonly mode: 'move' | 'l' | 'r' | 'sl' | 'sr' | 'fi' | 'fo';
  readonly x: number;
  readonly start: number;
  readonly len: number;
  readonly inBeat: number;
  readonly fi: number;
  readonly fo: number;
  readonly copy: boolean;
  readonly base: MultitrackProject;
  /** Clips of the group that move together. */
  readonly gids: string[] | null;
  moved: boolean;
  target: string;
  /** Animation frame that will apply `pending`; 0 = none. */
  raf: number;
  pending: { x: number; y: number } | null;
  lastKey: string;
  /** Id of the copy. */
  cid?: string;
  /** Group copy: old id → new id. */
  cmap?: Record<string, string>;
  /** Beats the group was moved by. */
  dd?: number;
}
