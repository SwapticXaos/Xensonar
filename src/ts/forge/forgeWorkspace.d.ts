/* The store of the Spectral Forge (src/app/forge/05_forge_state_and_analysis.js, `pe`). Zero runtime bytes.

   ForgeWorkspace = the picture on the canvas and everything next to it.
     Draw       spectralData, tool, stamp, undo
     Listen     renderVersion counts every change of the picture: a render started for an older one is dropped
     Donor      carrierDonorV2 (analysis of a second sound), embodiment
     Send       materialExport (what leaves the Forge), sourceAsset (what came in) */

import type {
  BrushToolProfile,
  DonorUseMode,
  SynthLabState,
  TransferProfileResult,
  V2FreshnessState,
} from '../runtime/carrierBodyProfiles';
import type { HarmonicXploreSelection } from '../runtime/harmonicXploreLens';
import type { ForgeViewportState, ForgeWaveformMix, MaterialExportState } from './forgeStateReducers';
import type { HistoryStep, HistoryUsage, ProjectSnapshot } from './projectSnapshot';

/** A small store: read with `getState`, change with `setState` (a patch, not a whole state), listen with `subscribe`. */
export interface Store<State> {
  /** As a hook: draws again when the selected part changes. */
  (): State;
  <Part>(select: (state: State) => Part): Part;
  getState(): State;
  setState(patch: StorePatch<State>, replace?: boolean): void;
  subscribe(listener: () => void): () => void;
}
export type StorePatch<State> = Partial<State> | ((state: State) => Partial<State>);
export type StoreSet<State> = (patch: StorePatch<State>, replace?: boolean) => void;

/** The picture: one intensity 0…1 per cell, `width` columns of time × `height` rows on a log frequency axis (class `ph`). */
export interface SpectralGrid {
  width: number;
  height: number;
  data: Float32Array;
  /** Grain of the brush per cell, 0.5 = none. */
  grainData: Float32Array;
  /** Cents the whole carrier is shifted by. */
  carrierDetune?: number;
  melodicCarrier?: any;
  get(x: number, y: number): number;
  set(x: number, y: number, value: number): void;
  getGrain(x: number, y: number): number;
  setGrain(x: number, y: number, value: number): void;
  getColumn(x: number, out?: Float32Array): Float32Array;
  clear(): void;
  cloneData(): any;
  restoreData(snapshot: any): void;
  [operation: string]: any;
}

/** One analysis step of the donor: what is ready, for which input, and why not. */
export interface CarrierDonorState {
  skeleton: any;
  summary: any;
  continuityGraph: any;
  continuitySummary: any;
  donorAnchors: any[];
  donorTensor: any;
  donorSummary: any;
  donorAtlas: any;
  donorAtlasSummary: any;
  gestaltField: any;
  gestaltFieldSummary: any;
  materialField: any;
  materialFieldSummary: any;
  materialAllocationPreview: any;
  materialAllocationSummary: any;
  bindingPreview: any[];
  bindingSummary: any;
  overlayVisible: boolean;
  continuityOverlayVisible: boolean;
  bindingOverlayVisible: boolean;
  /** Name of the step that is running, 'none' when idle. */
  busy: string;
  transferPresetId: string;
  transferMacroAxes: TransferProfileResult['macro'];
  transferProfile: TransferProfileResult;
  donorUseMode: DonorUseMode;
  freshness: V2FreshnessState;
}

export interface CarrierIntegralSelection {
  version: string;
  machineId: string;
  bodySourceMode: string;
  presetId: string | null;
  paramsPatch: Record<string, any>;
  updatedAt: any;
  source: string;
}

/** What is sent when the figure leaves the Forge: name, length, meter and how it loops. */
export interface MaterialExport extends MaterialExportState {
  name: string;
  role: string;
  bpm: number;
  bars: number;
  beatsPerBar: number;
  guideSegments: number;
  /** Fractions 0…1 of the loop. */
  guideMarkers: number[];
  beatGuideAudible: boolean;
  beatGuideVolume: number;
  loopPreview: boolean;
  transferMode?: string;
  [detail: string]: any;
}

/** Progress of the listening mode that is being prepared elsewhere on the page. */
export interface HearingTransportBridge {
  requestKey: any;
  optionId: string | null;
  machineId: string | null;
  phase: string;
  progress: number;
  loopPreview: boolean;
  updatedAt: number;
}

/** A recording with its samples in memory. While only its reference is known it is a `LiteSourceAsset`. */
export interface SourceAsset {
  kind?: string;
  label?: string;
  fileName?: string;
  sampleRate: number;
  channelCount: number;
  /** Seconds of the whole recording; `importStartSec … + importDurationSec` is the part in use. */
  originalDuration: number;
  importStartSec: number;
  importDurationSec: number;
  monoSamples: Float32Array;
  /* Missing for mono recordings of older saves. */
  leftSamples?: Float32Array;
  rightSamples?: Float32Array;
  midSamples?: Float32Array;
  sideSamples?: Float32Array;
  waveformPreview?: Float32Array;
  stereoWidthPreview?: Float32Array;
  analysisCache?: any;
  [detail: string]: any;
}

export interface ForgeStampState {
  stampData: any;
  stampScaleX: number;
  stampScaleY: number;
  /** Radians. */
  stampRotation: number;
  stampFlipX: boolean;
  stampFlipY: boolean;
  stampPhase: 'idle' | string;
  stampSelStart: any;
}

export interface ForgeWorkspaceState extends ForgeStampState {
  spectralData: SpectralGrid;
  melodicCarrier: any;
  activeTool: string;
  /** Settings of the active tool; `toolProfiles` keeps those of the others. */
  toolSettings: BrushToolProfile;
  toolProfiles: Record<string, BrushToolProfile>;
  undoStack: HistoryStep[];
  redoStack: HistoryStep[];
  lineStart: any;
  lastCommitDomain: string;
  forge3EditTarget: string;

  viewPort: ForgeViewportState;
  colorMapName: string;
  showGrainLayer: boolean;
  logScale: boolean;

  renderVersion: number;
  audioBufferDirty: boolean;
  isPlaying: boolean;
  /** 0…1 of the figure. */
  playheadPosition: number;
  showPlayheadMarker: boolean;
  synthMode: string;
  waveformMix: ForgeWaveformMix;
  basisHearingTransportBridge: HearingTransportBridge;

  carrierIntegralSelection: CarrierIntegralSelection;
  carrierIntegralSynthLab: SynthLabState;
  carrierIntegralHarmonicXplore: HarmonicXploreSelection;

  carrierDonorV2: CarrierDonorState;
  activeMediatedBody: any;
  spectralEmbodimentSourceAsset: SourceAsset | null;
  embodimentField: any;
  embodimentStatus: string;
  embodimentMessage: string;
  embodimentLayersVisibility: Record<string, boolean>;
  embodimentPipelineState: { stage: string; freshness: string; message: string; lastUpdatedAt: any };

  sourceAsset: SourceAsset | null;
  sourceAssetContext: string;
  sourcePreviewMode: string;
  materialExport: MaterialExport;
}

/** Every change goes through one of these. */
export interface ForgeWorkspaceActions {
  pushUndo(): void;
  undo(): void;
  redo(): void;
  getHistoryUsage(): HistoryUsage;
  clearCanvas(): void;
  resetForgeMainPath(): void;
  createProjectSnapshot(): ProjectSnapshot;
  /** Checks the snapshot first and throws when it does not fit; the open figure then stays. */
  loadProjectSnapshot(snapshot: unknown): void;
  applyHarmonizer(mode: any, options?: any): void;

  setActiveTool(toolId: string): void;
  updateToolSettings(patch: Partial<BrushToolProfile>): void;
  toggleEraseMode(): void;
  setLineStart(point: any): void;
  setLastCommitDomain(domain: string): void;
  setForge3EditTarget(target: string): void;

  setStampData(stamp: any): void;
  setStampScale(scaleX: number, scaleY: number): void;
  adjustStampScale(dx: number, dy: number): void;
  rotateStamp(deltaRad: number): void;
  setStampRotation(radians: number): void;
  toggleStampFlipX(): void;
  toggleStampFlipY(): void;
  resetStampTransform(): void;
  setStampPhase(phase: string): void;
  setStampSelStart(point: any): void;

  setViewPort(patch: Partial<ForgeViewportState>): void;
  setColorMapName(name: string): void;
  setShowGrainLayer(visible: boolean): void;
  setLogScale(log: boolean): void;

  /** The picture has changed. `brushEdit` limits what has to be rendered again. */
  triggerRender(brushEdit?: any): void;
  setAudioBufferDirty(dirty: boolean): void;
  setIsPlaying(playing: boolean): void;
  setPlayheadPosition(position: number): void;
  setShowPlayheadMarker(visible: boolean): void;
  setSynthMode(mode: string): void;
  setWaveformMix(patch: Partial<ForgeWaveformMix>): void;
  setBasisHearingTransportBridge(
    patch: Partial<HearingTransportBridge> | ((current: HearingTransportBridge) => Partial<HearingTransportBridge>)
  ): void;

  setCarrierIntegralSelection(patch: any): void;
  resetCarrierIntegralSelection(): void;
  setCarrierIntegralSynthLab(patch: any): void;
  resetCarrierIntegralSynthLab(): void;
  setCarrierIntegralHarmonicXplore(patch: any): void;
  resetCarrierIntegralHarmonicXplore(): void;

  setSourceAsset(asset: SourceAsset | null, context?: string): void;
  setSourcePreviewMode(mode: string): void;
  updateMaterialExport(patch: Partial<MaterialExport>): void;
  setGuideMarker(index: number, value: number): void;

  /* Donor analysis: begin / finish / fail per step, markDirty when an input changed. */
  setCarrierDonorV2Patch(patch: Partial<CarrierDonorState>): void;
  resetCarrierDonorV2State(): void;
  markCarrierV2Dirty(input: any, reason?: string): void;
  markDonorV2Dirty(input: any, reason?: string): void;
  beginCarrierSkeletonBuild(input: any): void;
  finishCarrierSkeletonBuild(input: any, skeleton: any, summary: any, graph: any, graphSummary: any): void;
  failCarrierSkeletonBuild(error: any): void;
  beginDonorAnalysisBuild(input: any): void;
  finishDonorAnalysisBuild(input: any, anchors: any, tensor: any, summary: any): void;
  failDonorAnalysisBuild(error: any): void;
  beginDonorAtlasBuild(): void;
  finishDonorAtlasBuild(atlas: any, summary: any): void;
  failDonorAtlasBuild(error: any): void;
  beginGestaltFieldBuild(): void;
  finishGestaltFieldBuild(field: any, summary: any): void;
  failGestaltFieldBuild(error: any): void;
  beginMaterialFieldBuild(): void;
  finishMaterialFieldBuild(field: any, summary: any): void;
  failMaterialFieldBuild(error: any): void;
  beginMaterialAllocationBuild(): void;
  finishMaterialAllocationBuild(preview: any, summary: any): void;
  failMaterialAllocationBuild(error: any): void;
  beginBindingBuild(): void;
  finishBindingBuild(preview: any, summary: any): void;
  failBindingBuild(error: any): void;
  recomputeCarrierDonorV2Eligibility(): void;
  setCarrierDonorTransferPreset(presetId: string): void;
  setCarrierDonorTransferMacroAxes(patch: any): void;
  setCarrierDonorV2DonorUseMode(mode: DonorUseMode): void;

  setActiveMediatedBody(body: any): void;
  setSpectralEmbodimentSourceAsset(asset: SourceAsset | null): void;
  setEmbodimentField(field: any, message?: string, layers?: any): void;
  setEmbodimentStatus(status: string, message?: string): void;
  setEmbodimentLayersVisibility(patch: Record<string, boolean>): void;
  setEmbodimentPipelineState(patch: Partial<ForgeWorkspaceState['embodimentPipelineState']>): void;
  clearEmbodimentField(): void;
  resetEmbodimentPipeline(): void;
}

export type ForgeWorkspace = ForgeWorkspaceState & ForgeWorkspaceActions;
export type ForgeStore = Store<ForgeWorkspace>;
