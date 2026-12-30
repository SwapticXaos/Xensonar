/* Song parts: the coloured strip above the Wave Editor's overview. Zero runtime bytes.
     src/rooms/00_song_parts.js        finds them             `__xenSongParts`
     src/rooms/00_song_parts_edit.js   lets the player edit   `__xenSongPartsEdit`
     src/rooms/02_lab_meter_and_parts.js  draws them          `__XenSongPartsStrip`

   recording → SongAnalysis (stored per song) → PartDraft[] (the working copy, stored as soon as it is edited)
             → ShownPart[] (derived again from the draft and the grid every time) → strip, clip in Multitrack, loop mask

   A letter says what KIND of part it is: all A sound alike. Name and colour belong to the kind, not to the single part.
   Inside a part, `cuts` make sections (A1a, A1b …). All times are seconds of the recording.
   `SongPartRecord` (partReturn.ts) is the same part, read-only and with fewer guarantees. */

import type { Verdict } from './partRelations';
import type { createTonalMap } from './tonalMap';
import type { GridFit, OnsetCurve } from './meterReading';
import type { SecondsRange } from './editorAndPaint';
import type { PartTonalRoot, PartTonalScale, PartTonalTuning } from './partReturn';

type TonalMap = ReturnType<typeof createTonalMap>;
/** Strength of the twelve pitch classes, twelve values per `hopSec`. */
export type ChromaTimeline = ReturnType<TonalMap['timeline']>;
/** Key of a stretch, estimated from the chroma of the full mix. */
export type KeyReading = NonNullable<ReturnType<TonalMap['range']>>;

/* --- The grid --- */

/** Bar lines and counts of the song, as they were played: they follow the tempo. */
export interface SongGrid {
  bars: number[];
  /** The counts. */
  segments: number[];
  /** Usual length of a bar. */
  barSec: number;
  segmentsPerBar: number;
  /** The song changes its metre: `bars` and `segments` are the only truth then. */
  mixed?: boolean;
}

/** 'count' = counts of the Taktometer, 'beat' = beats of the analysis. 'segment' is the older word for 'count'. */
export type SnapMode = 'bar' | 'beat' | 'count' | 'off' | string;

/** Whole bars from bar line to bar line: what loops when the part is clicked. */
export interface LoopStretch {
  loopStartSec: number;
  loopEndSec: number;
  bars: number;
  /** bars × segmentsPerBar */
  segments: number;
  segmentsPerBar: number;
  /** null = no metre: one bar, one count. */
  bpm: number | null;
}

/* --- The parts --- */

/** A return that changed (A′): what it goes back to and what is different. */
export interface PartRelationLink extends Verdict {
  /** `id` of the part it was compared with. */
  to: number | string;
  /** The player has decided. */
  byUser?: boolean;
}

/** What is stored of a part, and all an edit has to state. Everything else follows from it and the grid. */
export interface PartDraft {
  startSec: number;
  endSec: number;
  /** The kind: "A", "B" … */
  label: string;
  segmentsPerBar?: number;
  groups?: number[] | null;
  /** Boundaries of the sections inside. */
  cuts?: number[];
  edited?: boolean;
  /** Exact copies made with Duplicate share it. */
  dupGroup?: string;
  /** Number from the analysis, kept through every edit. A copy has none. */
  id?: number | string;
  relation?: PartRelationLink;
}

/** A section inside a part; `tag` "A2b". */
export interface PartSection extends LoopStretch {
  startSec: number;
  endSec: number;
  tag?: string;
  /** "b" */
  subLetter?: string;
  /** The colour of the part, its hue turned. */
  shade?: string;
}

/** A part with everything that follows from the grid. */
export interface SongPart extends PartDraft, LoopStretch {
  segmentsPerBar: number;
  index: number;
  color: string;
  colorIndex: number;
  /** null = the part has no sections. */
  subParts?: PartSection[] | null;
  /** This part has another metre than the song. */
  ownMeter?: boolean;
  parent?: undefined;
}

/** What a part is called: "A2", "A2*" (exact copy), "B2′" (changed return), "Verse 2" (the kind has a name). */
export interface PartLabel {
  label: string;
  /** Name of the kind: "Verse". */
  name?: string;
  tag?: string;
  /** 2 for the second A of `repeats`. */
  occ?: number;
  repeats?: number;
  isDuplicate?: boolean;
  mark?: '′';
}

/** A part among the others: `tagParts` has counted the repetitions. This is what the strip draws and every edit works on. */
export interface ShownPart extends SongPart, PartLabel {
  label: string;
  tag: string;
  occ: number;
  repeats: number;
  isDuplicate: boolean;
  /** Colour of the edge; null when the kind occurs once. */
  occColor: string | null;
}

/** A section as the strip offers it for a click, with what it takes over from its part. */
export interface ShownSection extends PartSection, PartLabel {
  label: string;
  tag?: string;
  parent: ShownPart;
  shade: string;
  groups?: number[] | null;
  ownMeter?: undefined;
  edited?: undefined;
}

/** Whatever was clicked in the strip (part, section, stretch of one metre): it becomes mask, view and Taktometer. */
export interface LoopChoice extends LoopStretch {
  label: string;
  startSec: number;
  endSec: number;
}

/** Name and colour the player gave to a letter. */
export interface PartKind {
  name?: string;
  color?: string;
}
export type PartKinds = Record<string, PartKind>;

/** The working copy of a song as it is stored, after the first edit until "Reset to analysis". */
export interface StoredEdit {
  /** ms, `Date.now()` */
  savedAt: number;
  parts: PartDraft[];
}

/** The part, and the section in it, that a mask lies in. */
export interface PartHit {
  part: ShownPart;
  sub: PartSection | null;
  subIndex: number;
}

/* --- The analysis --- */

export interface SongRefusal {
  ok: false;
  reason: string;
}

interface AnalyzedSong {
  ok: true;
  durationSec: number;
  segmentsPerBar: number;
  parts: SongPart[];
  /** Tempo of the whole song before the bars were found. */
  tempo?: TempoEstimate | null;
  keyChroma?: ChromaTimeline;
  /** Only a stretch from here on was analysed. */
  offsetSec?: number;
  /** ms, `Date.now()`; set when it was stored. */
  analyzedAt?: number;
  /** Not analysed: the clip brought its parts along from the Multitrack. */
  fromMultitrack?: boolean;
  /** How different the bars before and after each bar line are. Not stored. */
  novelty?: number[];
  debug?: any;
  sections?: undefined;
}

export interface MeteredSong extends AnalyzedSong {
  rhythmic: true;
  bpm: number;
  grid: SongGrid | null;
  groups?: number[] | null;
  tatumsPerBar?: number;
  barCount?: number;
  beats?: number;
  reason?: undefined;
}

/** Drone, texture, effect or less than two bars: one part, one count. */
export interface UnmeteredSong extends AnalyzedSong {
  rhythmic: false;
  bpm: null;
  reason: string;
  grid?: null;
  groups?: undefined;
}

export type SongAnalysis = MeteredSong | UnmeteredSong;

/** Answer to "Subdivide by analysis": only boundaries inside the stretch. */
export interface PartSections {
  ok: true;
  rhythmic: boolean;
  durationSec: number;
  sections: number[];
  offsetSec?: number;
  segmentsPerBar?: number;
  bpm?: number;
  parts?: undefined;
  grid?: undefined;
}

export type SongAnswer = SongAnalysis | PartSections | SongRefusal;

/** Fine settings for finding sections; `{}` = the usual ones. */
export interface SectionSettings {
  kernelSec?: number;
  minSec?: number;
  minRel?: number;
  prominence?: number;
  /* Weight of the three cues: sound and chords, loudness, key. */
  wTimbre?: number;
  wLoud?: number;
  wTonal?: number;
}

/** The message to the worker: a copy with about 11 kHz is enough. */
export interface SongRequest {
  samples: Float32Array;
  sampleRate: number;
  debug?: boolean;
  /** Shortest main part, in seconds. */
  mainMinSec?: number | null;
  /** Set = answer with `PartSections`. */
  sections?: SectionSettings | null;
}

export interface TempoEstimate {
  /** Seconds per tatum. */
  T: number;
  contrast: number;
  acf: number;
  fit?: number;
  /** Share of the windows that agree, 0…1. */
  support: number;
  windows: number;
  /** Most windows have no beat. */
  pulse?: false;
  /** Weak in every window, but the same through the whole song. */
  steady?: true;
}

/** One stretch of 16 s, listened to on its own, and the pulse found in it. */
export interface TempoWindow {
  F: OnsetCurve;
  w0: number;
  w1: number;
}
export interface MeasuredWindow extends TempoWindow {
  T: number;
  contrast: number;
  acf: number;
  fit: GridFit['f'];
}

/** Spectrum of one moment: 13 values of timbre (MFCC), then 12 of harmony (chroma). */
export interface SpectralFrame {
  t: number;
  v: Float64Array;
}

/* --- Pitch lines: root, tuning and scale of one part, on request --- */

interface PitchLinesOf {
  startSec: number;
  endSec: number;
  /** At most two minutes from the middle were analysed. */
  fromSec: number;
  toSec: number;
  analyzedAt?: number;
}
export interface PitchLinesFound extends PitchLinesOf {
  ok: true;
  note: null;
  root: PartTonalRoot;
  tuning: PartTonalTuning;
  concertA: number | null;
  scale: PartTonalScale | null;
  degrees: any;
  degreeCount: number | null;
  bpm: number | null;
}
export interface PitchLinesUnclear extends PitchLinesOf {
  ok: false;
  note: string;
  root?: null;
  tuning?: null;
  scale?: null;
  concertA?: null;
  bpm?: number | null;
}
export type PitchLines = PitchLinesFound | PitchLinesUnclear;

/** What the analysis (src/post-oct/015b, on another thread) answers about the pitches of a stretch. */
export interface TonalAnswer {
  /** `none`: pitches were found, but no grid fits them. The likeliest tuning comes first. */
  tonal?: {
    none?: boolean;
    root: PartTonalRoot;
    tuning: PartTonalTuning[];
    concertA: number | null;
    scale?: { name: string; confidence: number; alternatives?: Array<{ name: string; rootHz: number }> } | null;
    degrees: any;
    degreeCount: number | null;
  } | null;
  /** Why there are none. */
  tonalNote?: string;
  bpm?: { bpm: number } | null;
}

/* --- Moving, copying and deleting parts together with their audio --- */

export type ReorderOperation = 'swap' | 'insert-before' | 'insert-after';

/** A part's block on the page, in pixels. */
export interface PartBlock {
  index: number;
  left: number;
  right: number;
}

/** Where a dragged part would land. */
export interface ReorderTarget {
  operation: ReorderOperation;
  targetIndex: number;
  /** Old indices in their new order. */
  order: number[];
  /** Nothing would change. */
  noop: boolean;
  /** Pixels on the page. */
  insertX: number;
  leftNeighborIndex: number | null;
  rightNeighborIndex: number | null;
}

/** Where a stretch of the old audio goes in the new one. */
export interface PartSlice {
  oldIndex: number;
  newIndex?: number;
  srcStartSec: number;
  srcEndSec: number;
  dstStartSec: number;
  dstEndSec: number;
  durationSec: number;
  shiftSec: number;
  isClone?: boolean;
}

/** The song after an edit of its audio: parts, bar lines and chroma have moved along. */
export interface RearrangePlan {
  slices: PartSlice[];
  parts: ShownPart[];
  durationSec: number;
  grid: SongGrid | null;
  keyChroma: ChromaTimeline | null;
}
export interface DuplicatePlan extends RearrangePlan {
  insertedIndex: number;
  dupGroup: string;
  srcStartSec: number;
  srcEndSec: number;
}
export interface DeletePlan extends RearrangePlan {
  /** Part to select afterwards. */
  focusIndex: number;
  remStartSec: number;
  remEndSec: number;
}

/** The place where two pieces of audio meet that were not neighbours. In frames. */
export interface Seam {
  seam: number;
  prevSrcEnd: number;
  prevLen: number;
  currSrcStart: number;
  currLen: number;
  /** Length of the crossfade; null = chosen by the material. */
  targetMs?: number | null;
}

/** Undo brings back audio AND strip: the strip as it was at one revision of the document. */
export interface PartsSnapshot {
  result: SongAnalysis | null;
  parts?: ShownPart[];
  kinds?: PartKinds;
}

/** What the room is asked when a part is dropped, copied or deleted. */
export interface PartAudioRequest {
  index: number;
  parts: ShownPart[];
  result: SongAnalysis | null;
}
export interface ReorderRequest {
  draggedIndex: number;
  targetIndex: number;
  operation: ReorderOperation;
  order: number[];
  parts: ShownPart[];
  result: SongAnalysis | null;
}
/** A line of text for the strip, a refusal, or false = nothing happened. `samePcm`: the audio stayed as it was. */
export type PartAudioAnswer =
  | string
  | false
  | { error: string; samePcm?: undefined; msg?: undefined; result?: undefined }
  | { samePcm: true; result: SongAnalysis; parts: ShownPart[]; msg: string; error?: undefined };

/* --- Parts that travel with a clip --- */

/** Short form for the Multitrack: s…e = start and end, l = tag, n = name, c = colour, o = colour of the edge. */
export interface TravellingSection {
  s: number;
  e: number;
  l: string;
  n?: string;
  c: string;
}
export interface TravellingPart extends TravellingSection {
  o?: string;
  subs: TravellingSection[];
}
export interface TravellingParts {
  v: 1;
  durationSec: number;
  parts: TravellingPart[];
}

/** The parts of a clip that is open in the Wave Editor, with the place of the clip in the Multitrack. */
export interface IncomingParts extends TravellingParts {
  bpm: number;
  startBeat?: number;
  beatsPerBar?: number;
}

/** What a sent sound is called and which two colours its tile gets. */
export interface PartTitle {
  tag: string | undefined;
  main: string;
  sub: string;
  name: string;
}

/* --- What the strip is just doing --- */

/** A boundary of a part (`i`) under the pointer, or a section boundary (`k`) inside it. */
export interface BoundaryDrag {
  i: number;
  t: number;
}
export interface CutDrag extends BoundaryDrag {
  k: number;
}
/** A whole part under the pointer. `target` null = outside the strip, dropping it does nothing. */
export interface PartDrag {
  draggedIndex: number;
  pointerX: number;
  pointerY: number;
  target: ReorderTarget | null;
  stripRect: { left: number; top: number; width: number; height: number };
}
/** The menu of part `i`, opened at second `t`. The rest is what was typed into it so far. */
export interface PartMenu {
  i: number;
  t: number;
  x: number;
  y: number;
  /** "Subdivide at bar": number of the bar, and whether the list of bars is open. */
  bar?: number;
  barPick?: boolean;
  every?: string;
  even?: string;
  name?: string;
}
/** Extras of a button in the part menu or the Taktometer; `id` is what the tests look for. */
export interface MenuButton {
  id?: string;
  title?: string;
  disabled?: boolean;
  className?: string;
  primary?: boolean;
}
/** "Key & scale" on its way through the parts. */
export interface PitchLineRun {
  i: number;
  n: number;
  label: string;
  pct: number;
}

/* --- Dragging the purple loop mask --- */

/** One gesture on the mask, from press to release. */
export interface MaskGesture {
  mode: 'new' | 'move' | 'resize-start' | 'resize-end';
  /** Where the pointer went down. */
  anchorTime?: number;
  /** The mask before the gesture. */
  originalMask?: SecondsRange | null;
  state?: MaskGestureState;
}
/** The same for any window on a waveform: `startSec`, `durationSec` = the window as it was when the pointer went down. */
export interface WindowGesture extends MaskGesture, SecondsRange {
  anchorTime: number;
}
/** A press on one of the two waveforms of the room. It moves something only from 4 px on: `activated`. */
export interface WaveformPress extends WindowGesture {
  target: 'overview' | 'detail';
  pointerId: number;
  clientX: number;
  activated: boolean;
  finished?: boolean;
  /** Esc, blur or pointercancel: everything goes back. */
  cancelled?: boolean;
}
/** Kept for the length of the gesture, so that the size of a bar does not change under the hand. */
export interface MaskGestureState {
  /** The Taktometer at the beginning; a cancelled gesture puts it back. */
  meta0?: Partial<TaktometerSettings>;
  meterRuns?: import('./meterMap').Run[];
  /** Last count handed to the Taktometer. */
  countKey?: string | null;
  patched?: boolean;
}
/** What a gesture on the mask has to know about the room; to cancel it, `onMetaPatch` is enough. */
export interface MaskGestureContext {
  source?: import('../forge/materialIntake').IntakeSource | null;
  /** Length of the recording, seconds. */
  total?: number;
  /** The Taktometer as it is now. */
  exportMeta?: Partial<TaktometerSettings> | null;
  onMetaPatch?: ((patch: any) => void) | null;
}
export type TaktometerSettings = import('./meterReading').TaktometerPatch;

/** Bar and count as the Taktometer shows them now, in seconds. */
export interface TaktometerUnits {
  /** Counts per bar. */
  S: number;
  bars: number;
  barSec: number;
  segSec: number;
}

/** A reading of the analysis, drawn on the Taktometer before it is applied. */
export interface TaktPreview {
  segments: number;
  segmentsPerBar: number;
  groups: number[] | null;
  label: string;
}
