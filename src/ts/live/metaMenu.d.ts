/* Meta menu: dragging tiles, sessions and library rows, and listening to them
   (src/mix/03_meta_menu__after_v2-session-store.js, src/mix/03_session_auditions.js). Zero runtime bytes. */

import type { LibraryRef } from './quickRack';

/* --- Dragging --- */

/** From the pointer going down to letting go (src/mix/03c_quick_dock_and_mute_controls.js). */
export interface DragSession {
  /** Row or tile that was grabbed, and the window it is in. */
  source: HTMLElement;
  modal: HTMLElement;
  /** `kind: 'session'` = a saved session. */
  entry: LibraryRef;
  /** Where it would go now. */
  metaTarget?: LaneDrop | null;
  [detail: string]: any;
}

export type OrderOperation = 'swap' | 'insert-before' | 'insert-after';

/** A row on the screen. */
export interface RowGeometry {
  id: string;
  top: number;
  bottom: number;
  row: HTMLElement;
}

/** New place in a list of the same kind: swap with a row, or go between two. */
export interface OrderTarget {
  draggedId: string;
  targetId: string;
  operation: OrderOperation;
  /** The order that is on the screen. */
  visibleIds: string[];
  list: HTMLElement;
  /** Only for `swap`. */
  swapRow: HTMLElement | null;
  /** Rows above and below the gap; none for `swap`. */
  neighbors: HTMLElement[];
  before: RowGeometry | null;
  after: RowGeometry | null;
  /** Height of the insertion line on the screen. */
  yLine: number | null;
}

export interface LibraryOrderTarget extends OrderTarget {
  kind: string;
  rows: HTMLElement[];
}

/** New place on the board of a session. */
export interface LaneDrop {
  column: HTMLElement;
  /** Tile it goes in front of; null = to the end. */
  beforeId: string | null;
  kind: string;
  /** Set = it cannot go there. */
  invalidReason: string | null | undefined;
  /** A library row over the lane of another kind. */
  blockedCrossLane: boolean;
  /** With Shift: the two tiles change lanes. */
  swapWith: { kind: string; id: string } | null;
  /** Material → Root Follow Loop: the loop is copied, the tile stays. */
  copy: boolean;
}

/** Row of a library in the menu. */
export interface LibraryRow {
  kind: string;
  id: string;
  name: string;
  bars: number | null;
}

/* --- Listening --- */

/** One preview, as its library sees it. */
export interface AuditionTask {
  /** Aborted when another preview starts or the player stops. */
  signal: AbortSignal;
  isCurrent(): boolean;
  playing(): void;
  failed(error: any): void;
}

export type StopAudition = () => void;

/** What is listened to: an entry of a library, or a bass clip that is still being edited. */
export interface AuditionItem extends LibraryRef {
  previewClip?: any;
}

/** A library whose entries can be listened to. */
export interface AuditionProvider {
  available?(entry: AuditionItem): boolean;
  /** Returns how to stop it. `finished` = it has ended by itself. */
  start(entry: AuditionItem, finished: () => void, task: AuditionTask): StopAudition | null | Promise<StopAudition | null | undefined>;
  /** true = it calls `task.playing` itself; otherwise it counts as playing once `start` has returned. */
  managesPhase?: boolean;
}

export interface AuditionStatus {
  phase: 'idle' | 'preparing' | 'playing' | 'failed' | string;
  /** Kind and id, separated by \0. */
  key: string | null;
  error: string | null;
}

export interface AuditionSession {
  key: string;
  controller: AbortController;
  stop: StopAudition | null;
}

/** A pattern as sound. */
export interface RenderedRhythm {
  buffer: AudioBuffer;
  bpm: number;
  bars: number;
  beatsPerBar: number;
  name: string;
  /** Settings it was rendered with; only for drums. */
  params?: any;
}

/** What the Live Room lends to other rooms: its patterns, and how they become sound. */
export interface RhythmSources {
  list(): { drums: { id: string; name: string }[]; bass: { id: string; name: string }[] };
  renderDrum(id: string, options?: { bpm?: number }): Promise<RenderedRhythm>;
  /** `previewClip` = this bass clip instead of a saved one. */
  renderBass(id: string, options?: { bpm?: number; previewClip?: any; name?: string }): Promise<RenderedRhythm>;
}

/* --- Period Workbench --- */

/** A pitch step as a line that can be dragged. */
export interface PeriodMarker {
  index: number;
  id: string;
  cents: number;
  /** "3/2"; empty = no pure interval. */
  ratio: string | null | undefined;
  y: number;
}
