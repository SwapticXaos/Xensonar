/* Shaping a held note with the pointer (src/audio/avalanche.js): X is the timbre, Y the depth of an equalizer that was
   dragged onto the lane. Zero runtime bytes. */

import type { EqDefinition } from './equalizer';

/** Equalizer that was dragged onto a lane. */
export interface HoldEqAssignment {
  /** Instrument whose equalizer it is. */
  sourceKey: string;
  label: string;
  /** Copy, used only when that equalizer no longer exists. */
  definition: EqDefinition;
}

export interface HoldControlLane {
  /** Pointer position 0…1; null = follows the note as it was started. */
  u?: number | null;
  /** Width of the playing field; set together with `u`. */
  width: number;
  /** Blend between the two curves of the equalizer; null = as set in the editor. */
  morph?: number | null;
  /** First the drag brings the equalizer in, then it blends its curves. */
  entryPhase?: 'entry' | 'morph';
  /** −1…1: way into the equalizer, up or down. */
  entrySigned?: number;
  /** 0…1: how much of the equalizer is heard. */
  eqDepth?: number;
  eqTouched?: boolean;
  /** Key of the equalizer gesture in progress. */
  eqGesture?: string | null;
  /** Held keys with the start of their gesture. */
  held?: Map<string, number>;
  marker?: HTMLElement | null;
  assignment?: HoldEqAssignment | null;
  lastEditorCfg?: any;
  /** Tells the held notes about a new timbre position. */
  changed?(u: number, width: number): void;
}

/** Lane at the start of a drag. */
export interface HoldDragStart {
  u: number;
  morph: number | null | undefined;
  pointerY: number;
  height: number;
  /** Way in pixels until the equalizer is fully in. */
  span: number;
  signed: number;
  entryMorph: number;
  morphAnchorY: number;
  morphAnchor: number;
}

export interface HoldDrag {
  names: string[];
  stage: HTMLElement;
  x: number;
  y: number;
  width: number;
  height: number;
  starts: Record<string, HoldDragStart>;
  /** Events already handled; the field and the window both report them. */
  seen: WeakSet<object>;
  /** Newest position per lane, sent once per frame. */
  pendingTimbres: Map<string, [u: number, width: number]>;
  frame: number | null;
}

/** Way of a lane into one output, with or without the equalizer. */
export interface HoldPath {
  input: GainNode;
  dry: GainNode;
  /** Created with the equalizer. */
  wet: GainNode | null;
  eq: any;
  eqEnabled?: boolean;
  destination: AudioNode;
  dispose(): void;
}

/** Lanes of one audio context. */
export interface HoldRouting {
  ctx: BaseAudioContext;
  id: number;
  lanes: Record<string, {
    routes: Map<AudioNode, HoldPath>;
    ownedInputs: WeakSet<AudioNode>;
    /** Too many outputs; further ones go past the equalizer. */
    limitReached?: boolean;
  }>;
}
