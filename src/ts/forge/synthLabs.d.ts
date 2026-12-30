/* The Synth Labs of the Material Forge: instruments that play the painted figure with their own sound.
   Zero runtime bytes; screens: src/rooms/01_lab_sub_labs.js (Fractalia, Emilia), 01b_lab_forge_voices.js (Gahjer, Holgriot, Ingor).

   Every lab works the same way: one frozen recipe is the truth. The screen shows it, a change writes a new one,
   the store saves it and tells everybody; the sound is rendered from the recipe only when it is wanted. */

import type { NodalInstrument } from '../nodal/instrument';

// ---------------------------------------------------------------------------
// Fractalia: a drawing becomes a sound colour
// ---------------------------------------------------------------------------

/** The drawing an instrument was captured from: energy per time column and frequency row (`field[column · rows + row]`). */
export interface FractaliaMaterial {
  /** 2 = an old instrument: only a `contour`. */
  version: 2 | 3;
  columns: number;
  rows: number;
  field: Float64Array;
  /** Version 2: one line, −1…1. */
  contour: number[];
  [detail: string]: any;
}

/** The Fractalia recipe. Its rules: `settings()` in src/forge/fractalia/01_core.js and 05_relational_core.js. */
export interface FractaliaRecipe {
  schema: string;
  /** "Reading": 2 = old sound, 3 = spectral, 4 = relations between the partials. */
  version: 2 | 3 | 4;
  engine: string;
  name: string;
  /** Library entry it was loaded from; null = not saved. */
  instrumentId: string | null;
  params: {
    body: 'prism' | 'reed' | 'hollow';
    /** 0…4 */
    depth: number;
    fold: number;
    motion: number;
    brightness: number;
    geometry: number;
    [setting: string]: any;
  };
  /** null = the instrument follows the drawing on screen. */
  material: FractaliaMaterial | null;
  /** Sound of the donor instead of the own synthesis (version 4 only). */
  donor?: FractaliaDonorLink;
  compilerRevision?: number;
}
export interface FractaliaDonorLink {
  /** 1 = first experiment, 2 = material relations, 3 = with recombination. */
  revision: 1 | 2 | 3;
  /** "Ecology" 0…1: how far the drawing rearranges the donor. */
  amount: number;
  reading: string;
  mode: string;
  /* From revision 2 on. */
  axis: 'energy' | 'absolute' | 'relative';
  pitchReference: 'measured' | 'neutral';
  warp: number;
  exchange: number;
  /** Seconds, 0.2…60. */
  evolutionSec: number;
  /* From revision 3 on. */
  recombine: number;
  layers: 1 | 2;
}

// ---------------------------------------------------------------------------
// Emilia: a small Nodal instrument, up to seven nodes on a field
// ---------------------------------------------------------------------------

export interface EmiliaInstrument {
  schema: string;
  version: number;
  engine: string;
  model: NodalInstrument;
  /** Sliders 0…1, `tone` −1…1. */
  character: {
    grit: number;
    core: number;
    width: number;
    tone: number;
    resonance: number;
    motion: number;
    space: number;
  };
}
export interface FieldPlace {
  x: number;
  y: number;
}
/** A node under the finger. The sound changes only when it is let go. */
export interface EmiliaNodeDrag {
  id: string;
  /** The instrument before the drag. */
  from: EmiliaInstrument;
  origin: FieldPlace;
  next: FieldPlace;
  rect: DOMRect;
  clientX: number;
  clientY: number;
  element: HTMLElement;
  /** pointerId */
  pointer: number;
}
/** What the field shows during the drag: a ghost at `from`, the node at `to`. */
export interface EmiliaDragPose {
  id: string;
  from: FieldPlace;
  to: FieldPlace;
}
export type EmiliaPreviewState = 'off' | 'loading' | 'playing' | 'error';
/** The ring that spreads from a released node waits until the new sound plays. */
export interface PendingRipple extends FieldPlace {
  timer: ReturnType<typeof setTimeout> | null;
}
/** Couplings for drawing: `a`, `b` = positions in `nodes`, `weight` 0…1. */
export interface CouplingGraph {
  nodes: ReadonlyArray<{ id: string }>;
  edges: ReadonlyArray<{ a: number; b: number; weight: number }>;
}

// ---------------------------------------------------------------------------
// Forge Voices: Gahjer ('gaia'), Holgriot ('hildegard'), Ingor ('isolde')
// ---------------------------------------------------------------------------

/** Names in the code; on screen: Gahjer, Holgriot, Ingor. */
export type ForgeVoiceEngine = 'gaia' | 'hildegard' | 'isolde';

/** Numbers of the recipe by name. Names and limits: createForgeVoiceSpec(); meaning in one line: META in the lab. */
export type ForgeVoiceParams = Record<string, number>;

/** A note of the painted figure: pitch (Hz) and loudness (0…1) as curves over its length. */
export interface FigureEvent {
  startSec: number;
  endSec: number;
  pitch: number[];
  gain: number[];
  fadeInSec?: number;
  fadeOutSec?: number;
}
/** The drawing as a height map, row 0 = 20 kHz. */
export interface FigureTerrain {
  width: number;
  height: number;
  data: Float32Array;
}

/** An order for the worker: complete, nothing else is read. */
export interface ForgeVoiceJob {
  engine: ForgeVoiceEngine;
  params: ForgeVoiceParams;
  events: FigureEvent[];
  durationSec: number;
  sampleRate: number;
  /** Tuning of the Carrier: moves the notes, not the picture. */
  pitchRatio?: number;
  /** Gahjer only. */
  terrain?: FigureTerrain;
}
/** The order while it is rendered; `frames` = length of the loop. */
export interface ForgeVoiceWork extends ForgeVoiceJob {
  frames: number;
}
/** Breath between two blocks: reports progress 0…1, throws when cancelled. */
export interface RenderBreath {
  tick(progress: number): Promise<void>;
}

/** One note while it is rendered. Times in frames from the start of the note. */
export interface VoiceEnvelope {
  /** First frame in the loop, frames held, frames with release. */
  n0: number;
  len: number;
  total: number;
  gain(frame: number): number;
  /** Natural logarithm of the pitch in Hz. */
  logHz(frame: number): number;
  peak: number;
  startSec: number;
  minHz: number;
  maxHz: number;
  sr: number;
  frames: number;
  /** The tail goes on at the start of the loop. */
  wrap: boolean;
}
/** A tone of the figure; `weight` = length × loudness. */
export interface FigureTone {
  hz: number;
  weight: number;
}

/** What the lab says about the last render. */
export interface ForgeVoiceReport {
  engine: ForgeVoiceEngine;
  notes: number;
  /** Notes left out, more than 512. */
  omitted: number;
  peak: number;
  rms: number;
  /** Safety gain in dB. */
  guardDb: number;
  roomSeconds: number;
  [detail: string]: any;
}
export interface ForgeVoiceSound {
  left: Float32Array<ArrayBuffer>;
  right: Float32Array<ArrayBuffer>;
  sampleRate: number;
  report: ForgeVoiceReport;
}
export interface RenderControl {
  /** Throws when the work is no longer wanted. */
  check?(): void;
  onProgress?(progress: number): void;
  signal?: AbortSignal | null;
  /** On the main thread: gives the page time every 14 ms. */
  cooperative?: boolean;
}

/** The figure on screen, read like the renderer reads it. */
export interface PaintedFigure {
  events: FigureEvent[];
  durationSec: number;
  grid: import('./forgeWorkspace').SpectralGrid;
  /** `renderVersion` of the drawing. */
  version?: number;
}
/** Limits of one number. */
export interface ParamRange {
  min: number;
  max: number;
  step: number;
  [detail: string]: any;
}
/** Name, label, how the value is written, what it means. */
export type VoiceControl = [name: string, label: string, format: (value: number) => string, hint: string];
