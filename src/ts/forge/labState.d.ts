/* Local states of the Forge rooms (src/rooms/02*.js, 04*.js). Zero runtime bytes. */

import type { SongAnalysis } from '../wave/songParts';
import type { SourceAsset } from './forgeWorkspace';

/** Song parts of one recording: 'ready' waits for a click, 'done' shows `result`. */
export interface SongPartsState {
  /** The recording `result` belongs to; another one on screen means the result is out of date. */
  asset: SourceAsset | null;
  status: 'idle' | 'ready' | 'running' | 'done' | 'error';
  result: SongAnalysis | null;
  error: string;
  /** The result came from storage, not from an analysis now. */
  stored?: boolean;
}

/** Bringing back what was open when the page was closed. */
export interface RestorationState {
  key: string | null;
  status: 'loading' | string;
  error: any;
}

/** Asks another part of the page for something: whoever takes it sets `handled`, then calls one of the two. */
export interface RoomRequest {
  handled?: boolean;
  resolve?(value?: any): void;
  reject?(error?: any): void;
}

/** Audio for the Wave Editor of the Forge, from the Multitrack or a library. */
export interface EditorFileRequest extends RoomRequest {
  file: File;
  claimed?: boolean;
  /** Ask before unsaved work is replaced. */
  confirmUnsaved?: boolean;
  scrollToEditor?: boolean;
  /** Set = a clip of the Multitrack that wants to go back. */
  roundTripToken?: string;
  /** Layers and effects the clip was made with. */
  materialRecipeJson?: string | Record<string, any>;
  /** Aborts the handoff while queued, decoding, or attaching to the Wave Editor. */
  signal?: AbortSignal | null;
}

/** Another room sent the player here: scroll to `target`, once per `token`. */
export interface EntryScrollIntent {
  token: string;
  reason: string;
  target: string;
}
/** What scrolls: an element of the page, or null = the window. */
export interface Scroller {
  element: HTMLElement | null;
  kind: 'spectral-root' | 'scrollable-parent' | 'window';
}

/** Progress of one way of listening while it is prepared. */
export interface HearingPreparation {
  optionId: string | null;
  phase: string;
  /** 0…1 */
  progress: number;
  cacheHit: true | null;
}

/** Pitch and time under the pointer; shared without drawing the canvas again. */
export interface HoverReadout {
  freq: number;
  time: number;
  note: string;
}
export interface HoverBus {
  current: HoverReadout | null;
  listeners: Set<(readout: HoverReadout | null) => void>;
}

/** Sound that is playing in the dual donor bench. A higher `token` makes everything started earlier void. */
export interface DonorPreview {
  ctx: AudioContext | null;
  node: AudioBufferSourceNode | null;
  gain: GainNode | null;
  token: number;
}
/** One value for each of the two donors. */
export interface DonorPair<Value> {
  A: Value;
  B: Value;
}

/** Cursor of the brush: the ellipse it paints with. Up to a certain size the system draws it (`hw`, an image in `css`),
    larger ones are drawn into a canvas that follows the pointer (`sprite`). CSS pixels. */
export interface BrushCursor {
  mode: 'hw' | 'sprite' | string;
  css: string;
  /** Side of the square around it, and its middle. */
  size: number;
  half: number;
  /** Equal keys look alike. */
  key: string;
  rx: number;
  ry: number;
  eraseMode: boolean;
  hideEllipse: boolean;
  showGrain: boolean;
  grainSize: number;
}
