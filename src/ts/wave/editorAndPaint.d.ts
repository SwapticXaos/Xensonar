/* The Wave Editor, Spectral Paint and the room that opens them. Zero runtime bytes.

   Import Audio (rooms/02c2, 02d)
     └─ WaveEditorOptions ──────► Wave Editor (015d-xen-wave-ui-*)     owns the document, undo, the effect chain
          └─ sendBridge               └─ paint ──► Spectral Paint (015d-xen-wave-spaint-*)   owns brushes, layers, preview
                                           ed ◄──┘
   The two classes live in separate script blocks and know each other only through the handles below.
   A handle lists what the OTHER side uses; everything else is private to its class. */

import type { CarrierController } from '../forge/materialIntake';
import type { MaskGesture, SnapMode, SongGrid } from './songParts';
import type { WaveDocument, WaveSelection } from './wave';
import type {
  CanvasGeometry,
  PaintSession,
  SpectralAnalysis,
  SpectralLayout
} from './spectralPaint';

/** A stretch of the shown band as fractions 0…1 of the log frequency axis. */
export interface FrequencyView {
  lo: number;
  hi: number;
}

// ---------------------------------------------------------------------------
// What the room gives the editor
// ---------------------------------------------------------------------------

export interface SecondsRange {
  startSec: number;
  durationSec: number;
}

/** Where a sound may be sent; `scope` = 'mask' or the whole file. */
export interface SendBridgeState {
  hasSource: boolean;
  hasMask: boolean;
  maskStartSec: number;
  maskSec: number;
  sourceSec: number;
  busy: boolean;
  micBusy: boolean;
  carrierBusy: boolean;
  carrierStatus: CarrierController['status'];
  carrierSettings: CarrierController['settings'];
  title: string;
  placeholder: string;
  maskBars: number;
  maxPinkBars: number;
  capabilities: Record<'stableLoop' | 'pinkTrack' | 'rootFollow' | 'saveSample' | 'donorLibrary' | 'carrier', boolean>;
}

/** 'full' = the whole recording, anything else = the mask. */
export type SendScope = 'full' | 'mask' | undefined;

export interface SendBridge {
  getState(): SendBridgeState | null;
  getTitle(): string;
  setTitle(title: any): void;
  sendStableLoop(scope?: SendScope): any;
  sendPinkTrack(scope?: SendScope): any;
  sendRootFollow(scope?: SendScope): any;
  saveAsSample(scope?: SendScope): any;
  addToDonorLibrary(scope?: SendScope): any;
  transformToCarrier(scope?: SendScope): any;
  cancelCarrier(): void;
  updateCarrierSettings(patch: Partial<CarrierController['settings']>): void;
  subscribe(listener: () => void): () => void;
}

export interface PreviewCue {
  get(): number | null;
  set(sec: number): void;
  clear(): void;
  inside(sec: number, range: SecondsRange): boolean;
  /** Seconds from the start of the mask; null = the cue lies elsewhere. */
  offsetIn(range: SecondsRange | null | undefined): number | null;
  /** The same for the next Play, which uses the cue up. */
  take(range: SecondsRange | null | undefined): number | undefined;
  subscribe(listener: () => void): () => void;
}

export interface WaveEditorOptions {
  source: any;
  /** What the room has selected: the visible window and the mask inside it. */
  selection: any;
  detailCanvas: HTMLCanvasElement;
  overviewCanvas?: HTMLCanvasElement | null;
  meterCanvas?: HTMLCanvasElement | null;
  sendBridge?: SendBridge;
  previewCue?: Pick<PreviewCue, 'get' | 'set' | 'clear' | 'inside'>;
  onCommit?(...result: any[]): any;
  onSelection?(...selection: any[]): any;
  onViewChange?(): void;
  onLoopPlay?(range: SecondsRange | null): any;
  stopSourcePreview?(...reason: any[]): any;
  /* Mask gestures run the room's own code, so both views behave the same. */
  onMaskGestureStart?(): void;
  onMaskGestureEnd?(mode: any): void;
  /** `drag`: a MaskGesture, built up in steps by the editor. */
  snapMask?(range: SecondsRange, drag: any): SecondsRange;
  snapMaskCancel?(drag: any): void;
  maskHit?(sec: number, mask: SecondsRange, view: SecondsRange, secPerPx: number): MaskGesture['mode'];
  /** `drag`: a WindowGesture. */
  maskRange?(sec: number, drag: any): SecondsRange;
  /** Meter of the Taktometer, for rhythmic brushes. */
  meterInfo?(): any;
  structureGrid?(): { snap: SnapMode; grid: SongGrid | null };
}

// ---------------------------------------------------------------------------
// The effect chain
// ---------------------------------------------------------------------------

/** One effect of the chain. Plug-ins carry their own state besides `params`. */
export interface WaveEffectNode {
  id: string;
  type: string;
  enabled: boolean;
  bypass?: boolean;
  version: number;
  params: Record<string, any>;
  /** One lane per parameter: points over time. */
  automation: Record<string, any>;
  /** What the modulation lane of a parameter was built from. */
  modConfig?: Record<string, any>;
  targetRange: WaveSelection;
  /** 'all' or the index of one channel. */
  channels: any;
  /* Equalizer: key of its curve in the shared equalizer store. */
  eqSourceKey?: string;
  /* Plug-in (VST3 / LV2 / AU). */
  vstStageKey?: string;
  vstStateB64?: string;
  vstStateRev?: number;
  pluginId?: string;
  pluginName?: string;
  pluginVendor?: string;
  pluginFormat?: string;
  /* Noise reduction: the learned profile. */
  noiseProfile?: any;
}

// ---------------------------------------------------------------------------
// Elements that carry a little state
// ---------------------------------------------------------------------------

/** Remembers what was drawn last, so that a frame without a change writes nothing. */
export interface LoopClockElement extends HTMLSpanElement {
  __lastLabel?: string;
  __tx?: number;
  __ty?: number;
  __ph?: number;
}

/** The send menu: `_refs` = the parts syncSendPopover() fills. */
export interface SendPopover extends HTMLDivElement {
  _refs?: Record<string, any>;
}

/** A control that shows the value of the object it belongs to. */
export type SyncedElement<Element extends HTMLElement, Value = any> = Element & { sync(value?: Value): void };

/** The map of the Live Grid: `update(null)` clears it. */
export type GridMapElement = HTMLDivElement & { update(result: any): void };

// ---------------------------------------------------------------------------
// What each side uses of the other
// ---------------------------------------------------------------------------

/** The Wave Editor as Spectral Paint sees it. */
export interface WaveEditorHandle {
  readonly options: WaveEditorOptions;
  /** The open document; null while the editor is closed. */
  doc: WaveDocument;
  source: any;
  enabled: boolean;
  bypass: boolean;
  /** 'all' or the index of one channel. */
  channel: any;
  activeWorkspace: 'project' | 'scratch' | string;
  freqView?: FrequencyView;
  maskVertical: { top: number; bottom: number };
  goldenMoveArmed: boolean;
  pointerOwnsKeys: boolean;
  nodes: WaveEffectNode[];
  committedAsset: any;
  audioContext: AudioContext | null;
  scratchContext: any;
  projectContext: any;
  scratchPeakAsset: any;
  scratchStampMeta: any;
  /* Elements */
  overlay: HTMLElement;
  dialog: HTMLElement;
  scratchCanvas: HTMLCanvasElement;
  keysOn?: any;
  tailSelect?: any;
  undoApplyButton?: any;
  redoButton?: any;
  /** Gain the spectrum was last drawn with. */
  lastSpectralGain?: any;
  /* Live Grid: Spectral Paint builds these controls, the editor's structure ribbon reads them. */
  gridStatusBadge?: any;
  gridStrength?: any;
  gridMapMode?: any;
  gridVoicing?: any;
  gridRootSource?: any;
  gridXenTimbre?: any;
  gridFormant?: any;
  gridPreviewButton?: any;
  gridApplyButton?: any;
  gridApplyElement?: any;
  refreshGridStatus?(): void;
  setStatus(text: any): void;
  setViewMode(mode: any): void;
  currentNode(): WaveEffectNode | undefined;
  serializeFxChainForRecipe(): any;
  restoreFxChainFromRecipe(chain: any, options?: Record<string, any>): number;
  activePortableFxCount(): number;
  offlineDSPNodes(list?: any[]): any[];
  applyChain(): Promise<void>;
  stopAudio(options?: Record<string, any>): void;
  ensureAudioContext(): any;
  publish(next: WaveDocument, message: any, options?: Record<string, any>): any;
  refreshPlayingSpectralPreview(): boolean;
  syncStructureRibbon(refreshPlan?: boolean): void;
  buildStructureRibbon(): any;
  changeWorkspace(which: any): boolean;
  closeMenu(): void;
  canUndoDocument(): boolean;
  drawEditOverlay(context: CanvasRenderingContext2D, view: any, width: any, height: any): void;
  /* Scratchpad */
  drawScratchpad(): void;
  loadScratchAudio(channels: any, sampleRate: any, options?: Record<string, any>): any;
  ensureScratchSelection(): boolean;
  restoreSavedAudioScratchpad(): boolean;
  syncScratchStampUI(): void;
}

/** Fade curve or equalizer of the editor, shown by a component of the room in `host`. */
export interface FadeCurveBinding {
  key: string;
  title: string;
  host: Element;
  read(points: number): number[];
  capture(...args: any[]): any;
  undo(...args: any[]): any;
  canUndo: any;
  expand?: any;
  commit(curve: number[], message?: string): any;
}
export interface OfflineEqBinding {
  key: string;
  host: Element;
  close(): void;
}

/** The Wave Editor as the room sees it that opened it: `getEditor(canvas)`, one editor per lower waveform. */
export interface RoomWaveEditor extends WaveEditorHandle {
  paint: (SpectralPaintHandle & {
    importRecipeJson?(recipe: any, options?: Record<string, any>): any;
    tryAutoRestoreClipDraft?(): any;
  }) | null;
  /** Set while the editor itself plays. */
  audioNode: AudioBufferSourceNode | null;
  open(): void;
  /** New properties from the room; same object as for `attach`. */
  update(options: WaveEditorOptions): void;
  hasUnsavedWork(): boolean;
  /** Says that effects have to be applied first. */
  warnUnappliedFx?(what: string): void;
  playFromSec(seconds: number): boolean;
  seekToSec(seconds: number): boolean;
  /** From / to in frames. */
  preview(what: string, stretch?: { from?: number; to?: number }): Promise<any>;
  /* The room's own loop playback, shown by the editor's button and clock. */
  setLoopPlaying?(playing: boolean): void;
  setLoopClock?(seconds: number | null): void;
  nativeMorphBinding?(): FadeCurveBinding | null;
  offlineEqBinding?(): OfflineEqBinding | null;
}

/** `__XenWaveUIW01`: all open editors. */
export interface WaveUiApi {
  attach(options: WaveEditorOptions): () => void;
  getEditor(canvas: HTMLCanvasElement | null | undefined): RoomWaveEditor | undefined;
  open(canvas: HTMLCanvasElement): void;
  /** Is the editor of this canvas open? Then it draws, not the room. */
  enabled(canvas: HTMLCanvasElement | null | undefined): boolean;
  anyOpen(): boolean;
  anyPlaying(): boolean;
  /** An edit is being computed in slices: autosaves wait. */
  anyEditing(): boolean;
  stopAllAudio(): void;
  setAwake(awake: boolean): void;
  /** false = nothing drawn, the caller draws the mono picture. */
  drawStereo(context: CanvasRenderingContext2D, asset: any, view: SecondsRange, width: number, height: number, gain?: number): boolean;
  drawEditSelection(context: CanvasRenderingContext2D, canvas: HTMLCanvasElement | null, view: SecondsRange, width: number, height: number): void;
  peaks(...args: any[]): any;
  /** "2:33.4" */
  clockLabel(seconds: number | null): string;
  parseInterval(...args: any[]): any;
  viewMode(): string;
  spectralProfile(): any;
  editorOpenPref(): boolean;
  version: string;
}

/** Spectral Paint as the Wave Editor sees it. */
export interface SpectralPaintHandle {
  /** Painted, not yet applied to the document. */
  dirty: boolean;
  bypassPreview: boolean;
  tool: string;
  session: PaintSession | null;
  stamp: SpectralStamp | null;
  stampLib: any[];
  redoStack: any[];
  _spaceHeld: boolean;
  _ovGeo?: CanvasGeometry | null;
  /* Elements */
  bar: any;
  toolsEl: any;
  layersDock: any;
  donorPickerBtn: any;
  stampPerspBtn: any;
  stampPerspPopover: any;
  donorPopover: any;
  loupePopover: any;
  mount(): void;
  unmount(): void;
  dispose(): void;
  sync(): void;
  requestDraw(): void;
  docChanged(): void;
  onChainChanged(): void;
  listenKeys(on: any): void;
  setTool(tool: any): void;
  notice(text: any, ms?: number): void;
  painting(): boolean;
  handleKey(event: any): boolean;
  pointerDown(event: any): boolean;
  contextMenu(event: any): boolean;
  updateCursorImmediate(geometry?: CanvasGeometry | null, forceLens?: boolean): void;
  syncMorphStarCursor(): void;
  closeDonorPopover(): void;
  closeStampPerspective(): void;
  closeLoupePopover(): void;
  /* Undo and apply */
  undo(): boolean;
  redo(): boolean;
  canUndo(): boolean;
  apply(): Promise<boolean>;
  discard(message?: any): void;
  /* Preview */
  ensureRendered(): Promise<boolean>;
  needsRender(): boolean;
  hasPreview(): boolean;
  previewChannels(): Float32Array[] | null;
  previewRevision(): any;
  playPreviewBuffer(channels: any, sampleRate: any, onEnded: any, original?: any): Promise<any>;
  softStopPreviewNode(node: any): void;
  stopGridPreview(abortJob?: boolean): void;
  stopDonorPreview(): void;
  loupeStop(fade?: number): void;
  /* Workspace and scratchpad */
  saveWorkspaceState(): any;
  restoreWorkspaceState(state: any): void;
  flushAutoSaveDraft(): Promise<any>;
  exportRecipeJson(): string | null;
  syncStampFromPad(): boolean;
  sendStampToScratchpad(): boolean;
  captureStampFromScratchpad(): Promise<boolean>;
  bindScratchCanvas(canvas: any): void;
  spawnCoreWorker(body: any): any;
}

/** A picture to stamp: from the Forge library, the Atlas or captured here. Row 0 is the highest frequency. */
export interface SpectralStamp {
  id: string;
  name: string;
  category?: string;
  kind: 'atlas' | 'capture' | string;
  color: string;
  width: number;
  height: number;
  data: Float32Array;
  grainData: Float32Array;
  /** Level that counts as 1 in `data`. */
  ref: number;
  /** Rows of the log axis one picture row covers; null = the whole height spans 20 Hz … 20 kHz. */
  uPerRow: number | null;
  /** Natural place on the axis; null = where the pointer is. */
  natU: number | null;
  /** The sound it was captured from, for playing it as a timbre. */
  timbre?: any;
  timbreResolved?: any;
  /* The picture drawn at the pointer, kept while its settings are the same. */
  ghost?: any;
  ghostSoft?: any;
  ghostWarpKey?: any;
  sr?: number;
}

// ---------------------------------------------------------------------------
// The spectral core (worker and page run the same code)
// ---------------------------------------------------------------------------

export interface SpectralExcerpt {
  start: number;
  channels: Float32Array[];
}

/** `__XenSpectralPaintCore`: frames of N samples every HOP samples, drawn on ROWS rows of a log axis. */
export interface SpectralCoreApi {
  readonly N: number;
  readonly HOP: number;
  /** Bins per frame, N/2 + 1. */
  readonly K: number;
  readonly ROWS: number;
  readonly MIN_HZ: number;
  readonly TAPER: number;
  /** Fields of the picked-up areas that float at the same time. */
  readonly LIFT_SLOTS: readonly (readonly string[])[];
  /** Neutral value of every field. */
  readonly FIELD_DEFAULTS: Readonly<Record<string, number>>;
  maxHz(sampleRate: number): number;
  axis(sampleRate: number): any;
  uToHz(u: number, sampleRate: number): number;
  hzToU(hz: number, sampleRate: number): number;
  layout(a: number, b: number): SpectralLayout;
  taper(layout: SpectralLayout, frame: number): number;
  frameCentre(layout: SpectralLayout, frame: number): number;
  analyze(excerpt: SpectralExcerpt, sampleRate: number, a: number, b: number): SpectralAnalysis;
  createFields(analysis: any, names?: string[]): any;
  render(analysis: any, fields: any, options?: Record<string, any>): any;
  partials(analysis: any, options?: Record<string, any>): any;
  prepDonor(excerpt: SpectralExcerpt, sampleRate: number, band?: FrequencyView | null, options?: Record<string, any> | null): any;
  extractRegion(excerpt: SpectralExcerpt, sampleRate: number, a: number, b: number, region: any, options?: Record<string, any>): any;
  extractMono(left: Float32Array, right: Float32Array): any;
  envRows(magnitudes: any, axis: any, out: Float64Array): Float64Array;
  skeleton(tracks: any, frames: number, options?: { maxNotes?: number; minRel?: number }): any;
  quickTonalEstimate(analysis: any, period?: number): any;
  retuneFields(analysis: any, grid: any, options?: Record<string, any>): any;
  retuneRange(excerpt: SpectralExcerpt, sampleRate: number, a: number, b: number, grid: any, options?: Record<string, any>): any;
}
