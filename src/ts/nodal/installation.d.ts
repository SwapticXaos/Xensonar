/* Nodal in the Art Installation: the residents on the field ARE the instrument (src/nodal/05_installation_bridge.js), and the
   ball plays the grid of the Main Room (src/nodal/13_installation_ball_grid.js). Zero runtime bytes.

     residents (InstallationNode[]) ── capture() ─► NodalInstrument ── restore() / replace() ─► residents

   One bridge per field. The one of the open room is also what the Melodic Loop and the library manager play through. */

import type { LiveParams } from '../live/liveState';
import type { Resident } from '../live/playfield';
import type { Ref } from '../runtime/react';
import type { GridLine } from './surface';
import type { LibraryEntry, LibrarySave } from './library';
import type { NodalArticulation, NodalEdge, NodalExcitationKind, NodalInstrument, NodalNode } from './instrument';
import type { NodalPlan, NodalVoiceOptions } from './nodalPlan';
import type { NoteHandle, NoteRequest, PlayerSnapshot, VoiceTicket } from './player';

/** What the sound designer has set for a resident; missing = derived from its place and pitch on the field. */
export type NodalNodeDesign = Partial<
  Pick<NodalNode, 'role' | 'ratio' | 'cents' | 'radius' | 'strength' | 'excitation' | 'pickup'> & {
    /** Read, but nothing writes them: the place on the field decides. */
    x: number;
    y: number;
  }
>;

/** A resident of the field. x and y in field pixels. */
export interface InstallationNode extends Resident {
  /* Nodes of very old arrangements */
  id?: string;
  myzelEffectModuleType?: string;
  myzelEffectStrength?: number;
  myzelAuraRadius?: number;
}

export interface InstallationField {
  nodes: InstallationNode[];
  /** Set while the room is open. */
  nodalBackend?: InstallationBridge;
  [own: string]: any;
}

/** Settings of the whole instrument that have no place on the field. */
export interface InstallationOptions {
  seed: number;
  excitation: NodalExcitationKind;
  level: number;
  coupling: number;
  blockedEdges?: NodalEdge[];
  articulation?: Partial<NodalArticulation>;
  referenceHz?: number;
  name?: string;
}

/** Audio of the Live Room, lent to the bridge. */
export interface InstallationAudio {
  room?: string;
  ensureReady(): Promise<unknown>;
  getContext(): AudioContext | null;
  getOutput(context: BaseAudioContext): AudioNode;
  /** `cost` voices of the app at once, or none. */
  acquire(cost: number): VoiceTicket | null;
}

/** New with every drawing of the room. */
export interface InstallationConfig {
  /** Size of the field. */
  width: number;
  height: number;
  referenceHz: number;
  name?: string;
  room?: string;
  audio?: InstallationAudio;
}

/** A resident whose effect module is no Nodal role: it became a resonator. */
export interface InstallationDiagnostic {
  nodeId: string;
  legacyModule: string;
  mappedRole: string;
}

/** Handle of a sound that was rendered first and then played once. */
export interface PreviewHandle {
  started: Promise<void>;
  noteOff(): void;
  offlinePreview: true;
  peak: number;
  sampleRate: number;
  /** Behind the source, for the drawing. */
  analyser: AnalyserNode;
  durationSec: number;
}

export interface InstallationBridge {
  /** The field as an instrument; throws when the field is no valid one. */
  capture(): NodalInstrument;
  compile(): NodalPlan;
  setOptions(patch: Partial<InstallationOptions>): NodalInstrument;
  patchNode(id: string, patch: NodalNodeDesign): NodalInstrument;
  /** Renders in a worker and plays the result; does not need `prepareAudio`. */
  preview(instrument: NodalInstrument, note?: NodalVoiceOptions): Promise<Readonly<PreviewHandle>>;
  stopPreview(): void;
  /** Gets a player and prepares the instrument there; `noteOn` needs this to have finished. */
  prepareAudio(instrument?: NodalInstrument): Promise<NodalInstrument>;
  noteOn(instrument?: NodalInstrument | null, note?: NoteRequest, startSec?: number): NoteHandle | null;
  /** Residents of the same id take over the design; none is added or removed. */
  restore(instrument: unknown): NodalInstrument;
  /** The instrument's nodes become the residents. */
  replace(instrument: unknown): NodalInstrument;
  save(options?: LibrarySave): LibraryEntry;
  /** Adds the instrument to a constellation that is about to be saved. */
  checkpoint(entry: any): any;
  configure(config: InstallationConfig): void;
  stop(): void;
  dispose(): void;
  status(): { revision: number; error: string | null; diagnostics: InstallationDiagnostic[]; audio: PlayerSnapshot | null };

  /* For the Melodic Loop, which has players of its own */
  ensureAudio(): Promise<AudioContext>;
  getOutput(context: BaseAudioContext): AudioNode;
  acquireVoice(cost: number): VoiceTicket | null;
  render(note: NodalVoiceOptions, sampleRate: number): { pcm: Float32Array; left?: Float32Array; right?: Float32Array };
}

/** Page → preview worker. With `holdAttackFrames` only the start of a held note is wanted, that many samples. */
export interface PreviewJob {
  plan: NodalPlan;
  options: NodalVoiceOptions;
  sampleRate: number;
  holdAttackFrames?: number;
}

/** `left` and `right` only for version 2; `pcm` is missing for a held attack. */
export interface RenderedPreview {
  type?: 'rendered';
  pcm: Float32Array;
  left?: Float32Array;
  right?: Float32Array;
}

/* --- The ball on the grid --- */

export interface GridRow extends GridLine {
  id: string;
  label: string;
  /** Step of the scale: the same in every octave. */
  stepIndex: number;
}

/** A sounding line. y = height on the field, 0 top … 1 bottom. */
export interface BallLine {
  id: string;
  freq: number;
  y: number;
}

/** Mixer of the installation, as far as the ball needs it. */
export interface BallMix {
  /** 'grid' = the ball strikes the lines it crosses. */
  ballToneMode?: string;
  rootLevel?: number;
  ballToneLevel?: number;
  [level: string]: any;
}

/** Memory between two calls of `control`; begins as {}. Times in seconds of the AudioContext. */
export interface BallToneState {
  previousY?: number;
  time?: number;
  /** The lines `previousY` belongs to; null = the ball does not play the grid. */
  grid?: readonly BallLine[] | null;
  /** -Infinity = no stroke rings. */
  lastHit?: number;
  lastLine?: BallLine | null;
  frequency?: number;
}

/** The Main Room owns the grid; the other rooms read and change it through this (bound in src/app/forge/01_room_shell.js). */
export interface GridBinding {
  paramsRef: Ref<LiveParams>;
  updateParams(patch: Partial<LiveParams>): void;
  changeTuning(id: string): void;
  changeMode(id: string): void;
  shiftGridOffsets(cents: number): void;
  mixRef: Ref<BallMix | null | undefined>;
  /** 'installation' = the Art Installation is shown. */
  modeRef: Ref<string>;
  /** All lines, also the muted ones. */
  rows(): GridRow[];
  toggleMute(step: number): void;
  setOffset(step: number, value: number): void;
  /** First line under the keys. */
  windowOffsetRef: Ref<number>;
  keyboardMirrorRef?: Ref<boolean>;
  shiftWindow(direction: number): void;
  resetWindow(): void;
}
