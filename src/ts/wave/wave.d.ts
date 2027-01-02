/* WAVE-TS-02: Compile-time contract registry for all Wave Editor (W01) and
   Spectral Paint global subsystem boundaries. Zero runtime bytes in index.html.
   Every interface mirrors the live runtime exports in src/post-oct/015*.js.
   `node tools/typecheck_app.cjs` compares them with every call; positions and frames may be plain numbers there. */

import type {
  AudioSeconds,
  BipolarUnit,
  Decibels,
  FrequencyHz,
  GridColumnIndex,
  GridRowIndex,
  Milliseconds,
  NormalizedUnit,
  SampleCount,
  SampleIndex,
  SampleRateHz,
  WaveChannelIntegrity,
  WaveDocumentSummary,
  WaveDocumentValidation,
  WaveSampleRange,
  WaveTimeRange,
  WaveTransferEnvelope,
  WaveTransferEnvelopeInput,
} from './waveContracts';

// ============================================================================
// Layer 1: Core PCM & Document Engine (__XenWaveCoreW01)
// ============================================================================

/** Samples of the document, `end` not included. */
export interface WaveSelection {
  start: number;
  end: number;
}

export type WaveViewport = WaveSelection;

/** State of a document next to its audio, kept on both sides of an undo step. */
export interface WaveHistoryMark {
  frames: number;
  selection: WaveSelection;
  viewport: WaveViewport;
  markers: number[];
  channelCount: number;
}

/** Audio one step replaced in one channel. `segments` when it is only parts of the channel. */
export interface WavePatch {
  channel: number;
  before?: Float32Array | null;
  after?: Float32Array | null;
  segments?: any[];
}

/** One undo step. It keeps ONE side of the audio (`stored`); the other one is in the document at that moment. */
export interface WaveHistoryEntry {
  label: string;
  before: WaveHistoryMark;
  after: WaveHistoryMark;
  patches: WavePatch[];
  start?: number;
  remove?: number;
  insert?: number;
  stored?: 'before' | 'after';
  sparse?: boolean;
  permutation?: boolean;
  gain?: any;
  beforeStateId?: string;
  afterStateId?: string;
  [detail: string]: any;
}

export interface WaveHistory {
  past: WaveHistoryEntry[];
  future: WaveHistoryEntry[];
  bytes: number;
  maxBytes: number;
  maxSteps: number;
  /** Steps lost to the limits. */
  dropped: number;
  lastWarning?: string | null;
}

/** The open audio. Every edit returns a NEW document with `revision` + 1; the samples in `channels` are read-only by contract. */
export interface WaveDocument {
  id: string;
  label: string;
  /** Name of a saved project, when there is one. */
  name?: string;
  sampleRate: number;
  /** One or two arrays of `frames` samples. */
  channels: Float32Array[];
  frames: number;
  revision: number;
  /** Changes with the audio only, comes back with undo. */
  audioStateId?: string;
  original: { channels: Float32Array[]; sampleRate: number };
  selection: WaveSelection;
  viewport: WaveViewport;
  markers: number[];
  history: WaveHistory;
  lastOperation: string | null;
  restoreWarning?: string;
}

/** Audio cut out of a document. */
export interface WaveClipboard {
  version?: string;
  channels: Float32Array[];
  sampleRate: number;
  frames: number;
  sourceDocumentId?: string;
}

/** Result of `loudness`. Values are -Infinity for silence; `shortTermMax` is null below 3 s. */
export interface WaveLoudnessReport {
  readonly frames: number;
  readonly duration: number;
  readonly integrated: number;
  readonly momentaryMax: number;
  readonly shortTermMax: number | null;
  readonly range: number;
  readonly samplePeak: number;
  readonly samplePeakDb: number;
  readonly truePeak: number;
  readonly truePeakDb: number;
  readonly correlation: number | null;
  readonly gated: boolean;
}

/** What WAV export reads. A full document fits as well. */
export interface WavePcmSource {
  readonly channels: readonly Float32Array[];
  readonly sampleRate: number;
  readonly frames: number;
  readonly selection?: { readonly start: number; readonly end: number };
}

export interface WaveWavOptions {
  readonly format?: 'pcm16' | 'pcm24' | 'float32';
  readonly dither?: boolean;
  readonly range?: { readonly start: number; readonly end: number };
}

/** A finished render. It is refused when id or revision no longer match the document. */
export interface WaveRenderResult {
  readonly documentId: string;
  readonly revision: number;
  readonly channels: readonly Float32Array[];
  readonly [field: string]: any;
}

export interface WaveCoreApi {
  readonly version: string;
  readonly operationTypes: readonly string[];
  create(source: Record<string, any>, options?: Record<string, any>): WaveDocument;
  createDocument(source: Record<string, any>, options?: Record<string, any>): WaveDocument;
  edit(doc: WaveDocument, operation: Record<string, any>): WaveDocument;
  applyEdit(doc: WaveDocument, operation: Record<string, any>): WaveDocument;
  undo(doc: WaveDocument): WaveDocument;
  redo(doc: WaveDocument): WaveDocument;
  limitHistory(doc: WaveDocument, steps: number): WaveDocument;
  setSelection(doc: WaveDocument, start: number | WaveSelection, end?: number): WaveDocument;
  setViewport(doc: WaveDocument, start: number | WaveSelection, end?: number): WaveDocument;
  /** The document as a recording of Import Audio again; the mask is put where it lies now. */
  materialize(doc: WaveDocument, priorSource?: unknown): import('../forge/materialIntake').EditedSource & { readonly [field: string]: any };
  encodeWav(source: WavePcmSource, options?: WaveWavOptions): ArrayBuffer;
  exportWav(source: WavePcmSource, options?: WaveWavOptions): Blob;
  commitRender(doc: WaveDocument, result: WaveRenderResult, options?: Record<string, any>): WaveDocument;
  loudness(
    channels: Float32Array | readonly Float32Array[],
    sampleRate: SampleRateHz | number,
    range?: { readonly start: number; readonly end: number } | null
  ): WaveLoudnessReport;
  zeroCrossing(channels: Float32Array | readonly Float32Array[], at: SampleIndex | number, radius?: SampleCount | number): number;
  encodeProject(doc: WaveDocument): ArrayBuffer;
  decodeProject(input: ArrayBuffer): WaveDocument;
  /** Further exports that have no contract yet. */
  readonly [name: string]: any;
}

// ============================================================================
// Layer 2: Offline DSP Engines (__XenWaveModW01, __XenWaveDSPW01, __XenStretch)
// ============================================================================

export interface WaveModParamMeta {
  readonly min?: number;
  readonly max?: number;
  readonly default?: number;
  readonly scale?: 'linear' | 'log';
  readonly log?: boolean;
}

export interface WaveModAutomationPoint {
  readonly frame: SampleIndex;
  readonly value: number;
}

export interface WaveModAutomationLane {
  readonly interpolation: 'linear' | 'hold';
  readonly points: WaveModAutomationPoint[];
}

export interface WaveModAnalyzeOptions {
  readonly steps?: number;
  readonly smoothMs?: Milliseconds | number;
}

export interface WaveModLfoOptions {
  readonly steps?: number;
  readonly shape?: 'sine' | 'triangle' | 'sawDown' | 'sawUp' | 'step';
  readonly cycles?: number;
  readonly phaseDeg?: number;
}

export interface WaveModCarrierGrid {
  readonly width: number;
  readonly height: number;
  readonly data?: Float32Array;
  get?(x: number, y: number): number;
}

export interface WaveModBuildOptions {
  readonly basePoints?: readonly WaveModAutomationPoint[] | null;
  readonly baseValue?: number;
  readonly signal: Float32Array | readonly number[];
  readonly meta?: WaveModParamMeta;
  readonly range?: { readonly start: SampleIndex | number; readonly end: SampleIndex | number };
  readonly depth?: number;
  readonly mode?: 'replace' | 'add';
  readonly bipolar?: boolean;
  readonly invert?: boolean;
  readonly interpolation?: 'linear' | 'hold';
}

export interface WaveModApi {
  readonly version: 'wave-mod-w01';
  paramNorm(value: number, meta?: WaveModParamMeta): NormalizedUnit | number;
  paramDenorm(norm: NormalizedUnit | number, meta?: WaveModParamMeta): number;
  analyzeEnvelope(
    channels: readonly Float32Array[],
    start: SampleIndex | number,
    end: SampleIndex | number,
    sampleRate: SampleRateHz | number,
    options?: WaveModAnalyzeOptions
  ): Float32Array;
  analyzeBrightness(
    channels: readonly Float32Array[],
    start: SampleIndex | number,
    end: SampleIndex | number,
    sampleRate: SampleRateHz | number,
    options?: WaveModAnalyzeOptions
  ): Float32Array;
  generateLfo(options?: WaveModLfoOptions): Float32Array;
  extractCarrierContour(
    spectralData: WaveModCarrierGrid | null | undefined,
    options?: { readonly steps?: number; readonly read?: 'pitch' | 'energy' }
  ): { readonly signal: Float32Array; readonly hasSignal: boolean };
  buildAutomationPoints(options: WaveModBuildOptions): WaveModAutomationLane;
}

export interface WaveDspCapabilities {
  readonly worker: boolean;
  readonly stereo: boolean;
  readonly automation: boolean;
  readonly tailModes: readonly ('truncate' | 'overlay' | 'extend')[];
  readonly pitchShift: boolean;
  readonly timeStretch: boolean;
  readonly noiseReduction: boolean;
  readonly declip: boolean;
  readonly declick: boolean;
  readonly dehum: boolean;
  readonly vstPlugin: boolean;
}

export interface WaveRenderProgress {
  readonly jobId: string;
  readonly documentId?: string;
  readonly revision?: number;
  readonly progress: number;
}

export interface WaveRenderOptions {
  signal?: AbortSignal;
  onProgress?: (progress: WaveRenderProgress) => void;
  legacyCopyPath?: boolean;
  [option: string]: any;
}

export interface WaveRenderPlanApi {
  planWaveRenderStages: typeof import('./waveRenderPlan').planWaveRenderStages;
  areExclusiveTransferChannels: typeof import('./waveRenderPlan').areExclusiveTransferChannels;
  materializePrivateChannels: typeof import('./waveRenderPlan').materializePrivateChannels;
  prepareWorkerChannels: typeof import('./waveRenderPlan').prepareWorkerChannels;
  computeRenderMetrics: typeof import('./waveRenderPlan').computeRenderMetrics;
}

export interface WaveDspApi {
  readonly version: string;
  readonly capabilities: WaveDspCapabilities;
  getRegistry(): Record<string, any>;
  readonly registry?: Record<string, any>;
  /** Choices of a node parameter that depend on the other parameters. */
  graphOptions(type: string, key: string): any;
  render(
    request: Record<string, any>,
    options?: WaveRenderOptions
  ): Promise<WaveRenderResult>;
  cancel(jobId: string): boolean;
  cancelDocument(docId: string): void;
  dispose(): void;
}

export interface WaveStretchResult {
  readonly channels: Float32Array[];
  readonly onsets: readonly { readonly t: AudioSeconds | number; readonly strength: number }[];
  readonly map?: unknown;
  readonly engine: 'native-cpp' | 'js-worker' | 'js';
}

// ============================================================================
// Layer 3 & 4: Spectrogram, Spectral Paint, Layers, Graph & Material Store
// ============================================================================

/** One array per channel for every field: `gain`, `dy`, `dx` always, others when a tool first needs them. */
export interface SpectralPaintLayerFields {
  gain: Float32Array[];
  dy: Float32Array[];
  dx: Float32Array[];
  [fieldName: string]: Float32Array[];
}

export interface SpectralPaintLayer {
  id: string;
  name: string;
  color: string;
  visible: boolean;
  solo: boolean;
  locked: boolean;
  opacity: NormalizedUnit | number;
  blendMode: string;
  offsetCols: GridColumnIndex | number;
  offsetRows: GridRowIndex | number;
  fields: SpectralPaintLayerFields;
  rev: number;
  strokeCount: number;
}

export interface SpectralPaintLayerSpec extends Partial<Omit<SpectralPaintLayer, 'fields' | 'rev'>> {
  colorIndex?: number;
  frames?: number;
  C?: number;
  fields?: SpectralPaintLayerFields | null;
  rows?: number;
}

export interface SpectralLayersApi {
  readonly ROWS: number;
  readonly BLEND_MODES: readonly (readonly string[])[];
  createEmptyFields(frames: number, channelCount: number, rows?: number): SpectralPaintLayerFields;
  createLayer(spec: SpectralPaintLayerSpec): SpectralPaintLayer;
  duplicateLayer(
    layer: SpectralPaintLayer,
    options?: { id?: string; name?: string; color?: string; colorIndex?: number }
  ): SpectralPaintLayer;
  effectiveLayers(layers: readonly SpectralPaintLayer[]): SpectralPaintLayer[];
  compositeLayers(
    layers: readonly SpectralPaintLayer[],
    frames: number,
    channelCount: number,
    defaults?: Readonly<Record<string, any>>,
    options?: { rows?: number }
  ): SpectralPaintLayerFields;
  /** Refreshes only the columns c0..c1 of `dst`. */
  compositeLayersColumns(
    layers: readonly SpectralPaintLayer[],
    frames: number,
    channelCount: number,
    defaults: Readonly<Record<string, any>> | undefined,
    options: { rows?: number; c0: number; c1: number; dst: SpectralPaintLayerFields }
  ): any;
  /** Further exports that have no contract yet. */
  readonly [name: string]: any;
}

export interface MaterialGraphDirtySpan {
  readonly startCol: GridColumnIndex | number;
  readonly endCol: GridColumnIndex | number;
}

export interface MaterialClipDraft {
  clipKey: string;
  recipeJson: string;
  [field: string]: any;
}

export interface MaterialStoreApi {
  /** Digest of the audio itself: `clip:v2:<sha-256>`. */
  computeClipKey(clip: {
    scope?: unknown;
    sourceAssetId?: string;
    docName?: string;
    sampleRate?: number;
    frames?: number;
    channels?: readonly Float32Array[];
  }): Promise<any>;
  quickAudioFingerprint(channels: readonly Float32Array[]): string;
  /** Null when key or recipe are missing. */
  saveClipDraft(entry: MaterialClipDraft): Promise<MaterialClipDraft | null>;
  loadClipDraft(clipKey: string): Promise<MaterialClipDraft | null>;
  /** Null for keys that are not a digest of the audio. */
  loadVerifiedClipDraft(clipKey: string): Promise<MaterialClipDraft | null>;
  deleteClipDraft(clipKey: string): Promise<boolean>;
  hasClipDraftSync(clipKey: string): boolean;
  saveRecipe(recipe: Record<string, any>): Promise<any>;
  loadRecipe(id: string): Promise<any>;
  deleteRecipe(id: string): Promise<boolean>;
  listRecipes(): Promise<any[]>;
  subscribe(listener: (...event: any[]) => void): () => void;
  /** Further exports that have no contract yet. */
  readonly [name: string]: any;
}

export interface WaveContractsRuntimeApi {
  createAnalogy: typeof import('./analogy').createAnalogy;
  readonly version: string;
  asAudioSeconds(value: number, fallback?: number): AudioSeconds;
  asMilliseconds(value: number, fallback?: number): Milliseconds;
  asSampleIndex(value: number, fallback?: number): SampleIndex;
  asSampleCount(value: number, fallback?: number): SampleCount;
  asSampleRateHz(value: number, fallback?: number): SampleRateHz;
  asFrequencyHz(value: number, fallback?: number): FrequencyHz;
  asDecibels(value: number, minDb?: number, maxDb?: number): Decibels;
  asNormalizedUnit(value: number): NormalizedUnit;
  asBipolarUnit(value: number): BipolarUnit;
  secondsToSamples(sec: AudioSeconds, sampleRate: SampleRateHz): SampleIndex;
  samplesToSeconds(samples: SampleIndex | SampleCount, sampleRate: SampleRateHz): AudioSeconds;
  msToSeconds(ms: Milliseconds): AudioSeconds;
  secondsToMs(sec: AudioSeconds): Milliseconds;
  clampSampleRange(start: SampleIndex, end: SampleIndex, totalFrames: SampleCount): WaveSampleRange;
  normalizeTimeRange(
    startSec: AudioSeconds,
    endSec: AudioSeconds,
    sampleRate: SampleRateHz,
    totalFrames: SampleCount
  ): WaveSampleRange;
  toWaveTimeRange(range: WaveSampleRange, sampleRate: SampleRateHz): WaveTimeRange;
  assertWaveChannelIntegrity(channels: readonly Float32Array[], expectedFrames?: SampleCount): WaveChannelIntegrity;
  validateWaveDocument(doc: unknown): WaveDocumentValidation;
  createWaveTransferEnvelope(input: WaveTransferEnvelopeInput): WaveTransferEnvelope;
}

declare global {
  interface Window {
    __XenWaveContracts?: WaveContractsRuntimeApi;
    __XenWaveCoreW01?: WaveCoreApi;
    __XenWaveModW01?: WaveModApi;
    __XenWaveDSPW01?: WaveDspApi;
    __XenSpectralLayers?: SpectralLayersApi;
    __XenMaterialStore?: MaterialStoreApi;
    __XenStretchAsync?: (
      channels: readonly Float32Array[],
      sr: SampleRateHz | number,
      opts?: Record<string, unknown>
    ) => Promise<WaveStretchResult>;
  }
  var __XenWaveContracts: WaveContractsRuntimeApi | undefined;
  var __XenWaveCoreW01: WaveCoreApi | undefined;
  var __XenWaveModW01: WaveModApi | undefined;
  var __XenWaveDSPW01: WaveDspApi | undefined;
  var __XenSpectralLayers: SpectralLayersApi | undefined;
  var __XenMaterialStore: MaterialStoreApi | undefined;
}
