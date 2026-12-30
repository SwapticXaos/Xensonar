/* The note grid of the Melodic Loop under the hand. Zero runtime bytes.
     src/rooms/04b_…  `wx`          where is the pointer?      GridPointer
     src/rooms/06_…   `DUe`         press, drag, release       ComposerDrag
     src/rooms/canonical.js         Mark / Copy / Erase / Paste NoteStamp
     src/rooms/05b_…  `f`           what is heard meanwhile    NoteAudition

   A press looks up the GridPointer and decides once which ComposerDrag it starts; until the release every movement is
   read by that drag. A drag changes the composer again and again, but only its first step can be undone. */

import type { PartRange, Props } from '../runtime/props';
import type { ComposerNote } from './composer';
import type { TimeGuideMarker } from '../runtime/melodicLoopDomain';
import type { SetState } from '../runtime/react';

/** Units and pixels of the visible part of the grid. */
export interface GridGeometry {
  canvas: HTMLCanvasElement;
  totalSteps: number;
  visibleSteps: number;
  /** Unit at the left edge. */
  scrollStart: number;
  /** Width of the pitch names on the left, height of the ruler above. */
  gutterW: number;
  headerH: number;
  /** Pixels per unit. */
  cellW: number;
  lineLayout: any;
}

/** A note as it is drawn. The outer `handleW` pixels on both sides change its length. */
export interface NoteBox {
  x: number;
  y: number;
  w: number;
  noteH: number;
  handleW: number;
  hitPadY: number;
}

/** What lies under the pointer. Exactly one of header, grid and gutter is true. */
export interface GridPointer {
  /** Pixels of the canvas, not of the screen. */
  x: number;
  y: number;
  /** Nearest row, counted from the first pitch line. */
  channelIndex: number;
  /** Time in units, and the same rounded to the grid. */
  rawUnit: number;
  gridUnit: number;
  inHeader: boolean;
  inGrid: boolean;
  inGutter: boolean;
  /** On the small triangle that mutes a pitch line (click) or tunes it (drag). */
  inLineGrab: boolean;
  lineY: number;
  headerGuide: TimeGuideMarker | null;
  note: ComposerNote | null;
  noteRect: NoteBox | null;
  /** All notes on this cell; Ctrl+click goes through them. */
  cellNotes: ComposerNote[];
  geometry: GridGeometry;
}

/** Rectangle over notes: units and rows. */
export interface NoteRectangle {
  startUnit: number;
  endUnit: number;
  startChannelIndex: number;
  endChannelIndex: number;
}

/* --- Drags --- */

/** Retunes one pitch line. A press without movement mutes it instead. */
export interface LineDrag {
  type: 'line-drag';
  originPitchIndex: number;
  pointerStartX: number;
  pointerStartY: number;
  moved: boolean;
  /** Cents before the drag. */
  offsetCents: number;
}
/** Moves a segment guide: in every bar, or this one marker alone (cutting material). */
export interface GuideDrag {
  type: 'guide-drag';
  pointerStartX: number;
  guideGroupIndex: number;
  guideId: string;
  guideRepeatPerBar: boolean;
  guideStartBeat: number;
}
/** Draws a rectangle. */
export interface BoxDrag {
  type: 'box-select';
  boxAnchorStep: number;
  boxAnchorStepIndex: number;
  /** Started by Mark, Copy or Erase: the release does it. Otherwise the rectangle only selects. */
  clipCapture?: boolean;
  lastBox?: NoteRectangle;
}
/** Alt held: places a note on every new cell. */
export interface PaintDrag {
  type: 'paint';
  paintTrackId: string;
  lastPaintSignature: string;
}
/** Moves or stretches one note. A note without an anchor yet takes its whole figure along. */
export interface NoteDrag {
  type: 'note-move' | 'note-resize-start' | 'note-resize-end';
  noteId: string;
  startStep?: number;
  lengthSteps?: number;
  originStep: number;
  /** Distance from the start of the note to the pointer. */
  grabOffsetUnits?: number;
  anchorStartUnit?: number;
  anchorEndUnit?: number;
  /** The note was sent here and has no fixed pitch yet; the release anchors it. */
  pitchAnchorOnly?: boolean;
  /** Track or pending group that moves with it. */
  pitchAnchorTrackId?: string;
  /** Note id → rows above the grabbed note. */
  pitchAnchorOffsets?: Record<string, number>;
  pitchTimeFigure?: PendingFigure | null;
}
/** Notes that wait for their anchor, at the moment of the press. Keeps their timing free of rounding. */
export interface PendingFigure {
  pointerClientX: number;
  /** Pixels of the screen per unit. */
  pixelPerUnit: number;
  /** Note id → start in units. */
  starts: Record<string, number>;
  minStart: number;
  maxEnd: number;
  /** Track or pending group. */
  trackId: string;
}
/** Moves all marked notes together. */
export interface GroupDrag {
  type: 'group-move';
  noteId: string;
  /** The note that was grabbed; it alone snaps to the grid. */
  lead: string;
  /** Note id → start and row at the press. */
  starts: Record<string, { s: number; c: number }>;
  minS: number;
  maxE: number;
  minC: number;
  maxC: number;
  /** Unit and row of the pointer at the press. */
  raw: number;
  ch: number;
  /** Shift so far: units and rows. */
  dU: number;
  dC: number;
  moved: boolean;
  lastPreviewC?: number;
}
export type ComposerDrag = LineDrag | GuideDrag | BoxDrag | PaintDrag | NoteDrag | GroupDrag;

/** Drag in the overview beside the grid: the window moves or gets another size. */
export interface TimeWindowDrag {
  mode: 'move' | 'resize-start' | 'resize-end' | string;
  pointerStartX: number;
  startUnit: number;
  endUnit: number;
  visibleUnits: number;
  totalUnits: number;
  rectLeft: number;
  rectWidth: number;
}
/** The same for the pitch lines. */
export interface PitchWindowDrag {
  mode: 'move' | 'resize-start' | 'resize-end' | string;
  pointerStartY: number;
  startLine: number;
  endLine: number;
  visibleLines: number;
  totalLines: number;
  rectTop: number;
  rectHeight: number;
}

/* --- Mark, Copy, Erase, Paste --- */

/** Tool that is on. `select` is Copy. */
export type NoteClipMode = 'off' | 'mark' | 'select' | 'erase' | 'paste';
/** 'h' = time, 'v' = pitch. */
export type StampAxis = 'h' | 'v';

/** Notes that were copied; all positions count from the first start and the lowest row. */
export interface NoteStamp {
  notes: Array<{ note: ComposerNote; dStart: number; dChan: number; dur: number }>;
  /** Units from the first start to the last end. */
  span: number;
  /** Rows between lowest and highest. */
  maxRel: number;
}
/** Where the stamp would land: first unit and lowest row. */
export interface StampPlace {
  start: number;
  base: number;
}
/** What the buttons show. A new object after every change. */
export interface NoteClipSnapshot {
  mode: NoteClipMode;
  /** Notes in the stamp. */
  count: number;
  marked: number;
  ghost: StampPlace | null;
}
/** `skipped`: notes of an imported material body, which stay where they are. */
export interface NoteClipResult {
  count: number;
  skipped?: number;
}

/* Repeated stretching in pitch starts from the original pitches each time, or the rounding to the lines would add up. */
export interface StampStretch {
  /** Rows before the first stretch. */
  d: number[];
  mid: number;
  factor: number;
  /** Rows after the last one; other rows = the stamp was changed in between, start anew. */
  res: number[];
}
export interface MarkStretch {
  ids: string[];
  /** Note id → cents before the first stretch. */
  p: Record<string, number>;
  mid: number;
  factor: number;
  /** Note id → row after the last one. */
  res: Record<string, number>;
}

/** The composer as the tools change it; bound anew at every drawing. */
export type NoteClipHost = Props<'loopComposer' | 'mutateLoopComposer'> & {
  selectedLoopNoteIds?: string[];
  setSelectedLoopNoteIds: SetState<string[]>;
  setStatus?(message: string): void;
};

/* --- Sound during a gesture --- */

/** One tone to hear. The same tone again within 80 ms is left out. */
export interface NoteAudition {
  trackId: string;
  channelIndex: number;
  /** Sound and length are taken from it; null = first note of the track, else a plain one. */
  note?: ComposerNote | null;
  /** While dragging: once per row, at most every 70 ms. */
  onlyOnChange?: boolean;
  statusLabel?: string;
}

/** Peaks of a sample, drawn into its note. */
export interface SamplePeaks {
  peaks: ArrayLike<number>;
  durationSec: number;
}
/** Place of such a drawing, in pixels. */
export interface SampleNoteDrawing {
  x: number;
  y: number;
  width: number;
  height: number;
  fadeInWidth: number;
  fadeOutWidth: number;
  preview: SamplePeaks | null | undefined;
  note: ComposerNote;
  muted: boolean;
}

/* --- Drum Computer below the grid --- */

/** What was hit: a step of a lane, or the marker between two segments. */
export type DrumHit =
  | { kind: 'step'; laneId: string; step: number }
  | { kind: 'marker'; markerIndex: number; localRatio: number };
/** Painting repeats the value of the first cell. */
export type DrumDrag =
  | { mode: 'paint'; laneId: string; value: number; lastStep: number | undefined }
  | { mode: 'marker'; markerIndex: number; startClientX: number; moved: boolean };
export interface DrumWindowDrag {
  mode: 'pan' | 'start' | 'end';
  startClientX: number;
  startViewport: PartRange;
}

