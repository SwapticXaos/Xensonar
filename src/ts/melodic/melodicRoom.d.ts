/* The Melodic Loop as a room: what plays, what is saved, what comes in and goes out. Zero runtime bytes.
     src/rooms/03_…, 03b_…   previews, projects, samples, export
     src/rooms/05b_…, 06b_…  events from other rooms, the state itself

   Only one thing sounds in this room. Every new preview therefore stops the others first (`Jd`), and every preview that
   needs time to be prepared looks afterwards whether it is still wanted. */

import type { PatternLinksMap, PatternVariantsMap } from '../runtime/melodicWorkspaceArchive';
import type { DrawnGainProfile, DrawnWarpProfile } from '../runtime/props';
import type { Ref, SetState } from '../runtime/react';
import type { SampleMetadataProjection } from '../runtime/melodicSampleMath';
import type { SpectralFeatureBundle } from '../runtime/spectralGridRaster';
import type { SecondsRange } from '../wave/editorAndPaint';
import type { MaterialExport, SourceAsset, SpectralGrid } from '../forge/forgeWorkspace';
import type { CarrierProjectionModeId } from '../forge/carrierOutputRouting';
import type { IntakeShipment } from '../forge/materialIntake';
import type { MaterialPackage } from '../live/materialLibrary';
import type { LoopComposer } from './composer';

/* --- Previews of the recording --- */

/** The source that is sounding. Its number goes up with every stop: a preview that finds another number than the one it
    began with was replaced while it was being prepared, and gives up. */
export interface PreviewSourceRef extends Ref<AudioBufferSourceNode | null> {
  __xenPreviewEpoch?: number;
}

/** Loop preview: the selected part of the source, over and over. */
export interface LoopPreviewRefs {
  selectionLoopPreviewCtxRef: Ref<AudioContext | null>;
  selectionLoopPreviewSourceRef: PreviewSourceRef;
  selectionLoopPreviewGainRef: Ref<GainNode | null>;
  /** Clock of the context when it began, and seconds of one round. */
  selectionLoopPreviewStartTimeRef: Ref<number>;
  selectionLoopPreviewDurationRef: Ref<number>;
  /** Next frame of the playhead. */
  selectionLoopPreviewAnimationRef: Ref<number | null>;
}
export interface LoopPreviewDisplay {
  setSelectionLoopPreviewPlaying(playing: boolean): void;
  /** Seconds of the source; null = not playing. */
  setSelectionLoopPreviewPlayheadSec(sec: number | null): void;
}

/** What the source audition plays once: the whole recording, or the selection as it was edited. */
export type SourceAuditionMode = 'sourceFull' | 'sourceWindow' | string;
export interface SourceAuditionRefs {
  sourceAuditionCtxRef: Ref<AudioContext | null>;
  sourceAuditionSourceRef: PreviewSourceRef;
  sourceAuditionGainRef: Ref<GainNode | null>;
  sourceAuditionStartTimeRef: Ref<number>;
  sourceAuditionDurationRef: Ref<number>;
  sourceAuditionAnimationRef: Ref<number | null>;
  sourceAuditionModeRef: Ref<SourceAuditionMode | null>;
}

/** What both previews are made from. The spectral layer is mixed in by `auditionBlendAmount`, unless `auditionView` is 'none'. */
export interface PreviewSound {
  bundle: AnalysisBundle | null;
  auditionView: string;
  audioEngine: any;
  synthMode: any;
  auditionBlendAmount: number;
  destructiveAudioProfile: DrawnGainProfile | null;
  warpAudioProfile: DrawnWarpProfile | null;
}
export interface LoopPreviewRequest extends PreviewSound, LoopPreviewDisplay {
  /** `isDetail`: the fine selection inside the first one. */
  effectiveLoopPreviewSelection: SecondsRange & { isDetail?: boolean };
  /** 0…1, how well the end fits the beginning. */
  selectionSeamScore: number;
  stopAllForge2Preview(message?: string): void;
  sourceViewOptions: any;
}
export interface SourceAuditionRequest extends PreviewSound {
  selectionStartSec: number;
  selectionDurationSec: number;
  /** 0…1 */
  setPlayheadPosition(position: number): void;
  setIsPlaying(playing: boolean): void;
}
/** Everything `i9e` builds the preview actions of the room from. */
export type PreviewSetup = LoopPreviewRefs &
  SourceAuditionRefs &
  LoopPreviewRequest &
  SourceAuditionRequest & {
    previewAudioRef: Ref<HTMLAudioElement | null>;
    selectionLoopPreviewPlaying: boolean;
  };

/** Stops and shows the playback of the room. Other rooms that take over pass empty functions. */
export interface PlaybackControls {
  stopPreviewAudio(): void;
  stopSelectionLoopPreview(): void;
  stopSourceAuditionPreview?(resetPlayhead?: boolean): void;
  setIsPlaying(playing: boolean): void;
  setPlayheadPosition(position: number): void;
  /** Position in units; null = none. */
  setClipPreviewStep(unit: number | null): void;
  setStatus(message: string): void;
}

/** Which tracks play along: those switched on, or those on screen as well. */
export type TracksAlong = 'none' | 'visible' | 'enabled';
/** Drums of a preview: a preset, or the pattern of the Drum Computer (`useCustom`). */
export interface GrooveSettings {
  drumPattern: string;
  drumKit: string;
  bassPattern?: string;
  barsInterpretation?: any;
  drumLaneKitOverrides: Record<string, any>;
  drumLaneSettings: Record<string, any>;
  [detail: string]: any;
}

/* --- Projects --- */

/** A saved project: the loop, its patterns A/B/C per track, and which of them follow A.
    The same shape as `MelodicProject` of the workspace import. */
export interface MelodicProject {
  id: string;
  name: string;
  composer: LoopComposer;
  patternVariants: PatternVariantsMap;
  patternLinks: PatternLinksMap;
  /** 'browserLocal' or 'importedPackage'. */
  origin?: string;
  sourcePackageId?: string | null;
  syncState?: string;
  contentHash?: string | null;
  [detail: string]: any;
}
/** Entry of the list: a saved project or a built-in one. */
export interface ProjectChoice {
  id: string;
  name: string;
  builtIn?: boolean;
  project: MelodicProject;
}

/** The patterns that are not on screen. They exist twice: in the refs for the audio and the actions, and in React. */
export interface PatternStores {
  variants: PatternVariantsMap;
  links: PatternLinksMap;
}
export interface PatternStoreRefs {
  loopPatternVariantsRef: Ref<PatternVariantsMap>;
  loopPatternLinksRef: Ref<PatternLinksMap>;
  setLoopPatternVariants: SetState<PatternVariantsMap>;
  setLoopPatternLinks: SetState<PatternLinksMap>;
}

/** Everything one undo step gives back. */
export interface ComposerUndoStep {
  composer: LoopComposer;
  patternVariants: PatternVariantsMap;
  patternLinks: PatternLinksMap;
  selectedMelodicProjectId: string;
}

/** What the Save dialog asks for. */
export interface ProjectSaveWish {
  mode: 'new' | 'update' | string;
  name: string;
}
/** `current` = the project that is replaced. A reason is shown to the player as it stands. */
export type ProjectSaveChoice =
  | { ok: false; reason: string }
  | { ok: true; name: string; current: MelodicProject | null | undefined };

/** State and setters the project actions work on (`Z9e`). */
export interface ProjectDesk extends PatternStoreRefs {
  melodicProjectChoices: ProjectChoice[];
  savedMelodicProjects: MelodicProject[];
  setSavedMelodicProjects: SetState<MelodicProject[]>;
  /** Empty = the loop belongs to no saved project. */
  selectedMelodicProjectId: string;
  setSelectedMelodicProjectId(id: string): void;
  melodicSampleEntries: MelodicSample[];
  setMelodicSampleEntries: SetState<MelodicSample[]>;
  setLoopComposer(composer: LoopComposer): void;
  setSelectedLoopNoteIds: SetState<string[]>;
  pushLoopComposerUndo(step: ComposerUndoStep): void;
  /** Writes the pattern on screen back into the stores and returns them. */
  syncVisiblePatternStores(): PatternStores;
  setActiveWorkspace(id: string): void;
  applyLogicView(id: string): void;
}

/* --- Samples --- */

/** A sample of the database without its sound. */
export type MelodicSample = SampleMetadataProjection;
/** Texts for the status line, and whether the selected track takes the sample at once (yes unless false). */
export interface SampleArrival {
  successStatus?: string;
  failureStatus?: string;
  assignToSelectedTrack?: boolean;
}
export interface SampleDesk {
  melodicSampleEntries: MelodicSample[];
  setMelodicSampleEntries: SetState<MelodicSample[]>;
}

/* --- Recording → picture --- */

/** The recording taken apart into layers (energy, attack, harmonics, noise …). A "view" is one of them. */
export type AnalysisBundle = SpectralFeatureBundle<any>;
/** Id of a layer; 'none' for no second one. */
export type SourceView = string;

/** Tempo and bars found for the selection. `candidates`: the same loop read with other numbers of bars. */
export interface LoopSuggestion {
  bpm: number;
  bars: number;
  startSec: number;
  durationSec: number;
  /** 0…1 */
  confidence: number;
  candidates: Array<{ bars: number; durationSec: number; fitScore?: number }>;
}

/** A picture that waits for "Import": how it will be laid over the grid. */
export interface PendingImage {
  file: File;
  image: HTMLImageElement;
  fitMode: string;
  shiftX: number;
  shiftY: number;
  contrast: number;
  readMode: string;
}

/** What `e9e` needs to turn a recording or an image into the picture of this room. */
export interface SourceDesk {
  rawSourceAsset: SourceAsset | null;
  setRawSourceAsset(asset: SourceAsset | null): void;
  /** The part of it that was read into the picture. */
  setSourceAsset(asset: SourceAsset | null): void;
  bundle: AnalysisBundle | null;
  setBundle(bundle: AnalysisBundle | null): void;
  sourceView: SourceView;
  setSourceView(view: SourceView): void;
  /** Mixed over the first by `viewBlend`, 0…1. */
  secondaryView: SourceView | null;
  setSecondaryView(view: SourceView): void;
  viewBlend: number;
  setViewBlend(amount: number): void;
  sourceViews: ReadonlyArray<{ id: SourceView; label: string }>;
  spectralData: SpectralGrid;
  setSpectralData(grid: SpectralGrid): void;
  updateProxyBaselineSnapshot(grid: SpectralGrid | null): void;
  setRevision: SetState<number>;
  setDetailOffset(offset: number): void;
  pushUndo(): void;

  selectionStartSec: number;
  setSelectionStartSec(sec: number): void;
  selectionDurationSec: number;
  setSelectionDurationSec(sec: number): void;
  /** The selection was moved, but the picture still shows the old one. */
  setSelectionDirty(dirty: boolean): void;
  setDetailSelectionStartSec(sec: number): void;
  setDetailSelectionDurationSec(sec: number): void;
  setDetailSelectionDirty(dirty: boolean): void;
  setDetailViewportStartSec(sec: number): void;
  setDetailViewportDurationSec(sec: number): void;
  loopDurationSec: number;

  estimateLoopAutocorrect(asset: SourceAsset, startSec: number, durationSec: number): LoopSuggestion;
  setLastAutoCorrect(suggestion: LoopSuggestion | null): void;
  setMaterialExport: SetState<MaterialExport>;
  pendingImageImport: PendingImage | null;
  setPendingImageImport(image: PendingImage | null): void;
  setSourcePreviewMode(mode: SourceAuditionMode): void;
  stopAllForge2Preview(message?: string): void;
  setBusy(busy: boolean): void;
  setStatus(message: string): void;
}
export interface SelectionOptions {
  preserveDetailSelection?: boolean;
  resetDetailViewport?: boolean;
}

/* --- To the Live Room --- */

/** Where the sound is taken from: the recording itself, or the picture played by the synthesis. */
export type TransferMode = 'source-direct' | string;
/** What `_qe` needs to render the room and hand it to the library. */
export interface MaterialSender {
  materialExport: MaterialExport;
  spectralData: SpectralGrid;
  rawSourceAsset: SourceAsset | null;
  selectionStartSec: number;
  selectionDurationSec: number;
  synthMode: any;
  waveformMix: any;
  sourceView: SourceView;
  activeWorkspace: string;
  destructiveAudioProfile: DrawnGainProfile | null;
  warpAudioProfile: DrawnWarpProfile | null;
  invalidateAudioBuffer(): void;
  createTransferMetadata(request: any): any;
  activeHandoffProfile: any;
  selectedAdapterName: string;
  /** Names this app as the maker of the material. */
  producer: { producerId: string; producerName: string; version: string; family: string; notes: string | undefined };
  registerExternalMaterialPackage(material: MaterialPackage): void;
  setBusy(busy: boolean): void;
  setStatus(message: string): void;
}

/** A finished sound from outside, before it becomes a MaterialPackage (`WLe`). */
export interface ExternalSound {
  name: string;
  blob: Blob;
  bpm?: number;
  bars: number;
  beatsPerBar?: number;
  loopStartSec?: number;
  loopEndSec: number;
  intendedLoopDurationSec?: number;
  segmentsPerBar?: number;
  markers16?: number[];
  rootHz?: number | null;
  sourceDevice?: string;
  sourceVersion?: string;
  renderMode?: string;
  notes?: string;
  [detail: string]: any;
}

/* --- Events from Import Audio --- */

/** With a `requestId` the sender waits for a SampleReply. */
export type SampleRequest = IntakeShipment & { requestId?: string };
/** The same with a finished file instead of a mask. */
export interface SampleFileRequest {
  requestId?: string;
  blob: Blob;
  name?: string;
}
export interface SampleReply {
  requestId: string;
  ok: boolean;
  sampleId?: string;
  name?: string;
  error?: string;
}

/* --- A material becomes a track --- */

export type ImportMode = CarrierProjectionModeId;
/** Can a material be played in that way? 'grained' needs its audio, the others the voices of its figure. */
export interface ImportModeStatus {
  mode: ImportMode;
  kind: 'raw-audio' | 'structured-carrier';
  ready: boolean;
  /** Why not. */
  reason?: string;
}
/** A material in the import list (`Eje`). It can come in as audio, as a figure, both, or not at all. */
export interface ImportChoice {
  id: string;
  name: string;
  bars: number;
  bpm: number;
  role?: string;
  renderMode?: string;
  /** Column of the list; 'audio-paint' = comes from a figure of the Forge. */
  lane: 'audio-paint' | string;
  laneLabel: string;
  /** At least one of the two ways is open. */
  transferReady: boolean;
  rawAudioReady: boolean;
  rawAudioReason?: string;
  structuredCarrierModesReady: boolean;
  structuredCarrierModesReason?: string;
  /** The checked import report of its figure; the unchecked one is kept so that it can be repaired. */
  audioPaintDetail: any;
  audioPaintRepairDetail: any;
  audioPaintValidation: any;
  canRebuildAudioPaint: boolean;
  canEditAudioPaint: boolean;
  disabledReason?: string;
}

/* --- State of the room --- */

/** Position of the running loop. It changes with every frame, so it bypasses React: whoever draws it subscribes. */
export interface PlayheadBus {
  /** Units; null = nothing plays. */
  step: number | null;
  set(unit: number | null): void;
  subscribe(listener: (unit: number | null) => void): () => void;
}

/** What was found again when the room opened: the saved session, or the defaults. */
export interface RoomSession {
  rawSourceAsset: SourceAsset | null;
  sourceAsset: SourceAsset | null;
  bundle: AnalysisBundle | null;
  spectralData: SpectralGrid;
  sourceView: SourceView;
  secondaryView: SourceView;
  viewBlend: number;
  sourcePreviewMode: SourceAuditionMode;
  auditionView: SourceView;
  auditionBlendAmount: number;
  selectedProjectId: string | null;

  /** Seconds. The detail selection is the finer one inside the first. */
  selectionStartSec: number;
  selectionDurationSec: number;
  selectionDirty: boolean;
  detailSelectionStartSec: number;
  detailSelectionDurationSec: number;
  detailSelectionDirty: boolean;
  detailViewportStartSec: number;
  detailViewportDurationSec: number;
  detailZoom: number;
  detailOffset: number;

  loopComposer: LoopComposer;
  loopPatternVariants: PatternVariantsMap;
  loopPatternLinks: PatternLinksMap;
  selectedMelodicProjectId: string;
  selectedLoopNoteIds: string[];
  autoZoomOnDenseOverlap: boolean;
  /** Only notes of the selected track can be touched. */
  lockTrackEditing: boolean;
  /** Shift+click sets a chord: its voicing, delay between its notes in units, and loudness from note to note. */
  chordVoicing: string;
  chordStrumSteps: number;
  chordVelocitySlope: number;
  [setting: string]: any;
}
