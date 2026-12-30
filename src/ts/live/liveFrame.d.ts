/* What the functions of the Live Room are given that run again and again: per drawn frame, per sound. Zero runtime bytes. */

import type { LiveGraph, LiveParams } from './liveState';

/** A step of the Live Room: what sounds (`state`) and what the player has set (`params`). The rest belongs to the function. */
export interface LiveStep {
  state: LiveGraph;
  params: LiveParams;
  [own: string]: any;
}

/** One frame of the playing field, for everything that paints on it or moves on it. */
export interface FieldFrame extends LiveStep {
  ctx: CanvasRenderingContext2D;
}

/** One update of the sound that belongs to such a frame. */
export interface SoundFrame extends LiveStep {
  ctx: AudioContext;
}

/** A sound that is put together from single audio nodes: made in `ctx`, heard through `destination`. */
export interface SoundRequest {
  ctx: AudioContext;
  destination: AudioNode;
  [own: string]: any;
}

/** A panel that shows settings of the Live Room and changes them. */
export interface LiveControls {
  params: LiveParams;
  update(patch: Partial<LiveParams>): void;
  [own: string]: any;
}
