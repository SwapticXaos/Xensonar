/* Structures of Spectral Paint (src/post-oct/015d-xen-wave-spaint-*.js). Zero runtime bytes.

   How they relate
     SpectralPaint (class)  one per Wave Editor
       └─ PaintSession      one compute window of the open document: excerpt, layers, analysis, preview
            ├─ layers       SpectralPaintLayer[] (wave.d.ts); every layer owns its edit fields
            └─ analysis     SpectralAnalysis from the worker
       └─ PaintStroke       only while a pointer is down (or one step of undo is being built)
   Coordinates: `frame` = sample of the document, `col` = STFT frame of the session, `u` = 0…1 on the log
   frequency axis, `row` = one of ROWS lines on that axis. */

import type { SpectralPaintLayer, SpectralPaintLayerFields, WaveDocument } from './wave';

/** Which STFT frames cover the window a…b. Edits act on inFirst…inLast only. */
export interface SpectralLayout {
  readonly a: number;
  readonly b: number;
  readonly first: number;
  readonly frames: number;
  readonly inFirst: number;
  readonly inLast: number;
}

/** One channel, frames × bins, row by row. */
export interface ComplexSpectrum {
  re: Float32Array;
  im: Float32Array;
}

export interface SpectralAnalysis {
  readonly lay: SpectralLayout;
  readonly spec: ComplexSpectrum[];
  readonly channels: number;
  readonly sampleRate: number;
  [part: string]: any;
}

/** Edit fields as the core reads them: per name one map (frames × ROWS) for every channel. Lift slots: lx/ly/lg, lx1/ly1/lg1 … */
export interface WarpFields {
  [name: string]: Float32Array[];
}

/** A run of columns whose picture or composite is out of date; null = nothing. */
export interface ColumnSpan {
  c0: number;
  c1: number;
}

/** Cells touched so far, inclusive. Empty = c0 Infinity, c1 -1. */
export interface CellBox extends ColumnSpan {
  r0: number;
  r1: number;
}

/** Where the overlay sits on the page; measured once and reused while the pointer moves. */
export interface CanvasGeometry {
  at: number;
  canvas: HTMLCanvasElement;
  parent: HTMLElement;
  cw: number;
  ch: number;
  sl: number;
  st: number;
  rect: DOMRect;
  ovLeft: number;
  ovTop: number;
}

export interface PointerPoint {
  x: number;
  y: number;
  u: number;
  /** Outside 0…1 when the pointer has left the lane. */
  uRaw: number;
  frame: number;
  frameRaw: number;
}

/** Where the pointer rests while nothing is drawn, in client pixels. */
export interface HoverPoint {
  x: number;
  y: number;
  shift: boolean;
  alt: boolean;
}

/** What a stroke needs of a pointer event; also made by hand for strokes that were held back. */
export interface StrokePoint {
  clientX: number;
  clientY: number;
  altKey: boolean;
  shiftKey: boolean;
  pointerId: number;
  button?: number;
  pressure?: number;
  tiltX?: number;
  tiltY?: number;
  pointerType?: string;
}

/** Channel 0 = left / mono, 1 = right. */
export type PaintLane = number;

/** Clone: distance from the painted cell to its source. */
export interface CloneOffset {
  frame: number;
  u: number;
}

/** Clone with a traced shape: the copy moves as one piece. */
export interface LassoStroke {
  key: string;
  prev: CellBox | null;
  mask: { c0: number; r0: number; w: number; h: number; mask: Float32Array[] } | null;
}

/** Morph + Space: the area under the brush is taken out and moves with the pointer. */
export interface LiftStroke extends CellBox {
  col: number;
  row: number;
  rc: number;
  rr: number;
  w: number;
  h: number;
  /** One mask per painted channel. */
  mask: Float32Array[];
  slot: any;
  copy: boolean;
  sx: number;
  sy: number;
  kx: number;
  ky: number;
  t: number;
  prev: CellBox | null;
  key: string;
}

/** Morph around one centre (radial modes). `space` = the picked-up area floats in its own slots. */
export interface StarStroke {
  mode: string;
  space: boolean;
  col: number;
  row: number;
  rc: number;
  rr: number;
  inner: number;
  prev: (CellBox & { field: string }) | null;
  key: string;
  [slotOrRange: string]: any;
}

/** One gesture = one undo step. `base` keeps the columns as they were before the first touch. */
export interface PaintStroke {
  /** Pointer id; negative for strokes made by a command. */
  id: number;
  tool: string;
  chans: PaintLane[];
  base: Map<number, any>;
  weight: Map<number, any>;
  box: CellBox;
  alt: boolean;
  shift: boolean;
  /* The rest exists for pointer strokes only. */
  t0: number;
  geo: CanvasGeometry | null;
  start: PointerPoint;
  last: PointerPoint;
  lane: PaintLane;
  pressure?: number;
  tilt?: number | null;
  lastTick?: number;
  g?: any;
  off?: CloneOffset | null;
  off0?: CloneOffset | null;
  lasso?: LassoStroke;
  lift?: LiftStroke;
  star?: StarStroke;
  pinPaint?: boolean;
  liftAborted?: boolean;
  clippedEdge?: boolean;
}

export interface PaintRenderReport {
  plan?: any;
  peak?: number;
  nonFinite?: number;
  elapsedMs?: number;
}

/** Swallows the click that ends a Space drag. */
export interface SpaceClickGuard {
  fn: ((event: Event) => void) | null;
  upFn: ((event?: Event) => void) | null;
  tid: number;
}

/** The compute window that is being painted. */
export interface PaintSession {
  readonly id: number;
  doc: WaveDocument;
  readonly sr: number;
  readonly a: number;
  readonly b: number;
  readonly lay: SpectralLayout;
  /** Channels, 1 or 2. */
  readonly C: number;
  /** The fields of the active layer. */
  fields: SpectralPaintLayerFields;
  layers: SpectralPaintLayer[];
  activeLayerId: string | null;
  /** Composite of all layers, valid for compKey / compStructKey. */
  compFields: SpectralPaintLayerFields | null;
  compKey: string;
  compStructKey: string;
  compDirty: ColumnSpan | null;
  baseAsset: any;
  excerpt: { start: number; channels: Float32Array[] };
  analysis?: SpectralAnalysis | null;
  preview: Float32Array[] | null;
  work: Float32Array[] | null;
  asset: any;
  vis: any[];
  visDirty: CellBox | null;
  liveDirty?: ColumnSpan | null;
  version: number;
  renderedVersion: number;
  renderCache: Map<string, any>;
  /** Column where time 0 of a donor lies, per donor slot. */
  donorAnchor?: Record<string, number>;
  [workerState: string]: any;
}

// ---------------------------------------------------------------------------
// Harmony map: notes found in the picture and where they are moved to
// ---------------------------------------------------------------------------

/** One sung or played line, followed from frame m0 to m1. */
export interface HarmonyVoiceSeed {
  id: number;
  /** Observed frequencies in Hz. */
  fs: number[];
  m0: number;
  m1: number;
  lastF: number;
  anchorF: number;
  amp: number;
  frames: Set<number>;
  obs: Map<number, any>;
  obsW: Map<number, any>;
}

/** The same line after the pitch passes. */
export interface HarmonyVoice extends HarmonyVoiceSeed {
  /** Median frequency in Hz. */
  med: number;
  /** Pitch class in cents, in the target scale and in the source scale. */
  pc: number;
  pcSrc: number;
  /** Vibrato width in cents. */
  vibCt: number;
  f0At: Float32Array;
  envAt: Float32Array;
  fStart: number;
  fEnd: number;
  corrections: Float32Array;
  mean: number;
}

/** Weighted centre of a group of pitch classes. */
export interface PitchCluster {
  c: number;
  w: number;
}
