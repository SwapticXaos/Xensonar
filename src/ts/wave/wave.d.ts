/* WAVE-TS-02: Compile-time contract registry for all Wave Editor (W01) and
   Spectral Paint global subsystem boundaries. Zero runtime bytes in index.html.
   Every interface mirrors the live runtime exports in src/post-oct/015*.js. */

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

export interface WaveSelection {
  readonly start: SampleIndex;
  readonly end: SampleIndex;
}

export interface WaveViewport {
  readonly start: SampleIndex;
  readonly end: SampleIndex;
}

export interface WaveDocument extends WaveDocumentSummary {
  readonly revision: number;
  readonly selection: WaveSelection;
  readonly viewport: WaveViewport;
  readonly history?: { readonly undo: readonly unknown[]; readonly redo: readonly unknown[] };
}

export interface WaveLoudnessReport {
  readonly integratedLufs: Decibels;
  readonly truePeakDbtp: Decibels;
  readonly samplePeakDb: Decibels;
  readonly rmsDb: Decibels;
}

export interface WaveCoreApi {
  readonly version: string;
  readonly operationTypes: readonly string[];
  create(source: Record<string, unknown>): WaveDocument;
  createDocument(source: Record<string, unknown>): WaveDocument;
  edit(doc: WaveDocument, operation: Record<string, unknown>): WaveDocument;
  applyEdit(doc: WaveDocument, operation: Record<string, unknown>): WaveDocument;
  undo(doc: WaveDocument): WaveDocument;
  redo(doc: WaveDocument): WaveDocument;
  setSelection(doc: WaveDocument, start: SampleIndex, end: SampleIndex): WaveDocument;
  setViewport(doc: WaveDocument, start: SampleIndex, end: SampleIndex): WaveDocument;
  materialize(doc: WaveDocument, priorSource?: unknown): { readonly source: Record<string, unknown> };
  encodeWav(channels: readonly Float32Array[], sampleRate: SampleRateHz, options?: Record<string, unknown>): ArrayBuffer;
  exportWav(doc: WaveDocument, options?: Record<string, unknown>): Blob;
  commitRender(
    doc: WaveDocument,
    channels: readonly Float32Array[],
    range: WaveSelection,
    options?: Record<string, unknown>
  ): WaveDocument;
  loudness(channels: readonly Float32Array[], sampleRate: SampleRateHz): WaveLoudnessReport;
  zeroCrossing(channel: Float32Array, index: SampleIndex, radius?: SampleCount): SampleIndex;
  encodeProject(doc: WaveDocument): ArrayBuffer;
  decodeProject(buffer: ArrayBuffer): WaveDocument;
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

export interface WaveDspApi {
  readonly version: string;
  readonly capabilities: WaveDspCapabilities;
  getRegistry(): Record<string, unknown>;
  render(request: Record<string, unknown>): Promise<Record<string, unknown>>;
  cancel(jobId: string): void;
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

export interface SpectralPaintLayerFields {
  readonly gain: Float32Array;
  readonly morphX: Float32Array;
  readonly morphY: Float32Array;
  readonly [fieldName: string]: Float32Array | undefined;
}

export interface SpectralPaintLayer {
  readonly id: string;
  readonly name: string;
  readonly visible: boolean;
  readonly solo: boolean;
  readonly muted?: boolean;
  readonly opacity: NormalizedUnit | number;
  readonly blendMode: string;
  readonly color: string;
  readonly offsetCols?: GridColumnIndex | number;
  readonly offsetRows?: GridRowIndex | number;
  readonly fields: SpectralPaintLayerFields;
}

export interface SpectralLayersApi {
  readonly ROWS: number;
  readonly BLEND_MODES: readonly string[];
  createEmptyFields(cols: number): SpectralPaintLayerFields;
  createLayer(cols: number, opts?: Record<string, unknown>): SpectralPaintLayer;
  duplicateLayer(layer: SpectralPaintLayer): SpectralPaintLayer;
  effectiveLayers(layers: readonly SpectralPaintLayer[]): SpectralPaintLayer[];
  compositeLayers(
    layers: readonly SpectralPaintLayer[],
    cols: number,
    out?: SpectralPaintLayerFields
  ): SpectralPaintLayerFields;
  compositeLayersColumns(
    layers: readonly SpectralPaintLayer[],
    cols: number,
    colStart: GridColumnIndex | number,
    colEnd: GridColumnIndex | number,
    out?: SpectralPaintLayerFields
  ): SpectralPaintLayerFields;
}

export interface MaterialGraphDirtySpan {
  readonly startCol: GridColumnIndex | number;
  readonly endCol: GridColumnIndex | number;
}

export interface MaterialStoreApi {
  computeClipKey(clip: unknown): string;
  quickAudioFingerprint(channels: readonly Float32Array[], sampleRate: SampleRateHz | number): string;
  saveClipDraft(key: string, payload: unknown): Promise<void>;
  loadClipDraft(key: string): Promise<unknown>;
  loadVerifiedClipDraft(key: string, expectedFingerprint: string): Promise<unknown>;
  deleteClipDraft(key: string): Promise<void>;
  hasClipDraftSync(key: string): boolean;
  saveRecipe(recipe: Record<string, unknown>): Promise<unknown>;
  loadRecipe(id: string): Promise<unknown>;
  deleteRecipe(id: string): Promise<void>;
  listRecipes(): Promise<unknown[]>;
  subscribe(listener: () => void): () => void;
}

export interface WaveContractsRuntimeApi {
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
