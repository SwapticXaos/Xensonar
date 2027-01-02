/* Import Audio: where a recording comes in, gets its loop mask and is sent on. Zero runtime bytes.
     src/rooms/02c_lab_raw_audio_and_intake.js   microphone, the hook that owns everything (`lGe`)
     src/rooms/02c2_…, 02d_…                     the two waveforms and the controls around them
     src/forge/ui/03_method_selection.js         the targets a loop can be sent to

   SourceAdapter ─► IntakeSource ─► IntakeSelection (view + purple mask) ─► IntakeTarget
   The room can be left at any time: `IntakeState` is what is found again. */

import type { SecondsRange } from '../wave/editorAndPaint';
import type { LoopRepair, RepairCandidate, TaktometerPatch } from '../wave/meterReading';
import type { LoopChoice } from '../wave/songParts';
import type { SourceAsset } from './forgeWorkspace';

/** A recording as the room shows it; the samples are in `sourceAsset`. Seconds of the whole recording. */
export interface IntakeSource {
  id: string;
  label: string;
  kind?: string;
  durationSec: number;
  sampleRate?: number;
  channelCount?: number;
  waveformPreview?: Float32Array | null;
  sourceAsset: SourceAsset;
  /** The file it was read from. */
  nativeAsset?: File;
  [detail: string]: any;
}

/** Two windows on the source: the magnified view, and inside it the purple loop mask. */
export interface IntakeSelection {
  detailViewport: SecondsRange;
  fineLoopRange: SecondsRange;
}

/** How the loop is heard when the Forge reads it into the picture. */
export type IntakeReadMode = 'hybrid' | string;

/** What was open when the room was left, per place of use (`persistenceKey`). */
export interface IntakeState {
  source: IntakeSource | null;
  selection: IntakeSelection | null;
  sourceAdapterId?: string;
  readMode?: IntakeReadMode;
  repairResult?: LoopCorrection | null;
  status?: string;
  /** Title for the next thing that is sent. */
  exportTitle?: string;
}

/** Result of "Correct loop". The older tempo repair (`Y6e`) has no `meterAnalysis`. */
export type LoopCorrection = LoopRepair | TempoRepair;
export interface TempoRepair {
  primary: TempoRepairCandidate;
  candidates: TempoRepairCandidate[];
  meterAnalysis?: undefined;
}
type TempoRepairCandidate = Omit<RepairCandidate, 'segments' | 'segmentsPerBar' | 'method'>;

/** State before the correction, for its own undo. */
export interface BeforeRepair {
  selection: IntakeSelection;
  repairResult: LoopCorrection | null;
}

/** Undo step of the mask: the mask and what the Taktometer showed with it. */
export interface MaskUndoStep {
  sel: IntakeSelection;
  meter: Partial<TaktometerPatch>;
}

/** A place recordings come from. Without `loadFromFile` it is only a label with the reason why. */
export interface SourceAdapter {
  id: string;
  label: string;
  canImportFile?: boolean;
  loadFromFile?(file: File): Promise<IntakeSource>;
  unavailableReason?: string;
}

/** A loop on its way out of the room. */
export interface IntakeShipment {
  source: IntakeSource;
  selection: IntakeSelection;
  readMode: IntakeReadMode;
  repairResult: LoopCorrection | null;
  /** The whole recording instead of the mask; `meterScale` = how many times longer it is. */
  fullTrack?: boolean;
  meterScale?: number;
  exportTitle?: string | null;
}

/** A place a loop can be sent to. */
export interface IntakeTarget {
  id: string;
  label: string;
  acceptsRawLoop?: boolean;
  acceptsAnalysisMeta?: boolean;
  acceptsSpectralProjection?: boolean;
  commitLoop(shipment: IntakeShipment): Promise<any>;
}

/** Why something is sent: `fromUser` = a click, not a leftover event. `selection` replaces the mask. */
export interface SendIntent {
  fromUser?: boolean;
  sourceId?: string;
  selection?: IntakeSelection | null;
  meterScale?: number;
}

/** An entry of the donor library, opened here as a source or applied to the painted figure. */
export interface IntakeLibraryEntry extends Pick<IntakeState, 'readMode' | 'sourceAdapterId'> {
  id: string;
  name?: string;
  source: IntakeSource;
  selection: IntakeSelection;
  /** A hybrid that is already prepared must not be thrown away. */
  __keepPreparedHybrid?: boolean;
  [detail: string]: any;
}

/** What the Wave Editor gives back: the edited recording and where the mask lies in it. */
export interface EditedSource {
  source: IntakeSource;
  selection: IntakeSelection;
}

/** The hook `lGe`: state of the room and everything that may change it. An action answers false when nothing happened. */
export interface MaterialIntake {
  source: IntakeSource | null;
  selection: IntakeSelection | null;
  repairResult: LoopCorrection | null;
  hasRepairUndo: boolean;
  /** The line of text under the waveforms. */
  status: string;
  busy: boolean;
  previewPlaying: boolean;
  readMode: IntakeReadMode;
  sourceAdapterId: string;
  activeSourceAdapter: SourceAdapter | null;
  setSourceAdapterId(id: string): void;
  setReadMode(mode: IntakeReadMode): void;
  loadSourceFromFile(
    file: File,
    options?: { fromEditor?: boolean; signal?: AbortSignal | null; isStillValid?: (() => boolean) | null }
  ): Promise<boolean>;
  setDetailViewport(range: SecondsRange): void;
  setFineLoopRange(range: SecondsRange): void;
  setWaveSelection(selection: IntakeSelection | null): void;
  fitViewportToFineLoop(): boolean;
  /* The mask */
  pushMaskUndo(): void;
  repairLoop(): Promise<boolean>;
  undoRepairLoop(): boolean;
  clearRepairUndo(): void;
  applyRepairCandidate(candidate: SecondsRange): boolean;
  applyMeterRange(range: SecondsRange, message?: string): boolean;
  selectSongPart(part: LoopChoice): boolean;
  /* Listening */
  togglePreview(range?: SecondsRange | null): Promise<boolean>;
  playOverviewFrom(seconds: number): Promise<boolean>;
  restartPreviewWithRange(range: SecondsRange, offsetSec?: number): Promise<boolean>;
  scrubPreviewAt(seconds: number, range?: SecondsRange): Promise<boolean>;
  updateActivePreviewRange(range: SecondsRange): boolean;
  stopWaveSourcePreview(): void;
  /* Sending */
  commitToTarget(): Promise<boolean>;
  sendRawToAdapter(
    target: IntakeTarget | null | undefined,
    texts?: { success: string; failure: string } | null,
    title?: string | null,
    intent?: SendIntent | null
  ): Promise<boolean>;
  sendRawToTarget(title?: string | null, intent?: SendIntent | null): Promise<boolean>;
  loadLibraryEntry(entry: IntakeLibraryEntry, apply?: boolean, ticket?: number | null): Promise<boolean>;
  commitWaveDocument(result: EditedSource): boolean;
}

/* --- Microphone --- */

export interface MicState {
  phase: 'idle' | 'requesting' | 'recording' | 'processing' | 'failed' | string;
  message: string;
  seconds: number;
}
export interface MicCapture {
  start(): Promise<void>;
  /** Keeps the recording … */
  stop(): void;
  /** … or throws it away. */
  cancel(): void;
  dispose(): void;
}

/* --- Audio to Carrier: pitch lines from a recording become the painted figure --- */

/** Filters of the pitch detection, as the player sets them. */
export interface CarrierFilters {
  /** Notes at the same time. */
  voices: number;
  /** 0…1 */
  strictness: number;
  noiseDb: number;
  minimumMs: number;
  register: 'standard' | 'deep' | 'high' | string;
}
export interface ExtractedNote {
  id: string;
  startSec: number;
  endSec: number;
  pitchHz: number;
}
/** Answer of the pitch detection. */
export interface CarrierExtraction {
  durationSec: number;
  notes: ExtractedNote[];
  settings: CarrierFilters & { minHz: number; maxHz: number };
}
export interface CarrierController {
  status: { phase: 'idle' | 'analyzing' | 'failed' | string; progress: number; message: string };
  settings: CarrierFilters;
  busy: boolean;
  cancel(): void;
  /** Without a range: the mask. Answers false when it was superseded or failed. */
  transform(range?: SecondsRange | null): Promise<boolean>;
  updateSettings(patch: Partial<CarrierFilters>): void;
  /** Called when the detection failed: the filter panel opens. */
  setOnFail(handler: (() => void) | null): void;
}

/* --- From the chunk `forge-hearing-ui` --- */

/** Plays a stretch of the recording as a loop, without a click at the seam (`Id`). */
export interface RawLoopPlayer {
  isPlaying(): boolean;
  playLoop(asset: SourceAsset, range: SecondsRange, offsetSec?: number): Promise<any>;
  playOnceFrom(asset: SourceAsset, seconds: number): Promise<any>;
  /** Follows a moving mask; false when nothing is playing. */
  updateLoopRangeLive(range: SecondsRange): boolean;
  /** Takes over a changed volume of the recording. */
  setRawGainLive(): void;
  /** Seconds of the recording at the moment of the frame. */
  getPlaybackPositionSec(frameTime?: number): number | null;
  refreshLoopAssetLive?(asset: SourceAsset, baseAsset: SourceAsset): boolean;
  stop(): void;
}

/** Which library entry is the active donor, and which step is running. */
export interface DonorRoutingState {
  phase: 'idle' | 'applying' | 'preview-loading' | string;
  activeId: string | null;
  sourceRevision: number;
  /** Chosen in the list, not yet applied. */
  draftId: string;
  message: string;
}

/** Owner of the donor choice (`__ForgeDonorRoutingF317`). Every `begin…` returns a ticket; a later one makes it void. */
export interface DonorRouting {
  version: string;
  subscribe(listener: () => void): () => void;
  getSnapshot(): DonorRoutingState;
  activeId(): string | null;
  lastId(): string | null;
  setDraft(id: string): void;
  beginRead(phase: string): number;
  finishRead(ticket: number): void;
  begin(id: string): number;
  current(ticket: number | null): boolean;
  invoke<Result>(ticket: number, work: () => Result | Promise<Result>): Promise<Result>;
  /** The donor is prepared: from now on it is the active one. */
  applied(ticket: number, id: string): boolean;
  failed(ticket: number | null, error: any): void;
  cancel(): void;
  /** Throws when figure or listening mode change while the export renders. */
  guardExport<Result>(render: () => Promise<Result>): Promise<Result>;
}

/** Tempo from the loudness curve alone, without counting. */
export interface TempoGuess {
  bpm: number;
  confidence: number;
  downbeatOffset: number;
  onsets: any;
  tempoStability: number;
}

/** Names the rooms take from the chunk; the unnamed rest are components. */
export interface HearingUiChunk {
  Id: RawLoopPlayer;
  /** Intake states of this session by place of use. */
  ZK: Map<string, IntakeState>;
  __ForgeDonorRoutingF317: DonorRouting;
  /** Tempo of a stretch, from its loudness curve. */
  Q6e(asset: SourceAsset): any;
  n$(curve: any, startSec: number, endSec: number, minBpm: number, maxBpm: number): TempoGuess;
  /** Puts both ends of a loop on quiet places; `U6e` finds one near a sample. */
  H_(asset: SourceAsset, startSec: number, durationSec: number): SecondsRange;
  U6e(samples: Float32Array, index: number, radius: number): number;
  /** Length of view and mask for a new recording, seconds. */
  J6e: number;
  Z6e: number;
  /** Sources: file, external device. */
  rVe: SourceAdapter;
  aVe: SourceAdapter;
  /** Targets: workbench, Live Room, Root Follow, Melodic Loop. */
  oVe: IntakeTarget;
  iVe: IntakeTarget;
  sVe: IntakeTarget;
  lVe: IntakeTarget;
  [component: string]: any;
}
