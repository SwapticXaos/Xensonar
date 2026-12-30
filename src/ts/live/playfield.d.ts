/* The playfield of the Live Room and what a finger or mouse does on it. Zero runtime bytes.
   Handlers: `due` in src/rhythm/02b_room_shell_and_playfield_handlers.js. Height is pitch (`yFromFreq`), width is timbre.

     pointer moves   → updateFocusCursor (at once) and, once per picture, commitResonanceCursorY → drone, bass and loop follow
     pointer presses → commitResonanceCursorY → spawnNexusRipple → a LiveWave on the field, and the Wave Starter sounds
                       → the wave reaches particles → every hit becomes a ParticleHit (particleVoice.d.ts)

   First come the others who may own a press: a held note that is being morphed (`__XenAvalanche`), the bass triangles at the
   right edge (`__XenBassGridPointer`), the grid triangles at the left edge (`__XenGridHandles`). Only then the field sounds. */

import type { Ref, SetState } from '../runtime/react';
import type { TopologyCursor } from '../runtime/room3TopologyEngine';
import type { ResidentNode } from '../nodal/residentNodeTuning';
import type { SharedState } from '../runtime/props';

/** Size and place on screen, in CSS pixels. The field itself counts in its own, fixed pixels. */
export interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}
/** Remembered so that a mouse move does not make the browser lay out the page. Void after scrolling or a new size. */
export interface CachedRect {
  rect: DOMRect | null;
  epoch: number;
  at: number;
  observed: boolean;
}

/** A line of the pitch grid that can be grabbed at its triangle. */
export interface GrabbableLine {
  freq: number;
  /** Step of the tuning; undefined = no triangle. */
  stepIndex?: number;
}

/** Everything the playfield handlers take from the Live Room. */
export interface PlayfieldStage
  extends Pick<SharedState, 'nexusParamsRef' | 'updateNParams' | 'nexusRefs'> {
  /** null before the first gesture on the page. */
  audioCtx: AudioContext | null;
  ensureAudioReady(): Promise<unknown>;
  /** The Live Room is switched on. */
  nexusActive: boolean;
  /** Fixed size of the field in its own pixels. */
  gameWidth: number;
  gameHeight: number;
  yFromFreq(hz: number): number;
  getVisibleGridLines(): GrabbableLine[];

  updateFocusCursor(x: number, y: number, source?: string): void;
  /** Moves the ball and everything that follows it. Returns the y it snapped to. */
  commitResonanceCursorY(y: number, options?: { primeSource?: string; pointerMotion?: boolean }): number;
  /** Starts a wave at the cursor, or at `at`, and lets the Wave Starter sound. */
  spawnNexusRipple(hz?: number, at?: { x: number; y: number }): void;
  /** Root Follow is heard only while the pointer is on the field. */
  setPlayfieldCursorInside: SetState<boolean>;

  /* Triangle being dragged: up and down detunes its step, a click without movement mutes it. */
  activeGridDragStepRef: Ref<number | null>;
  activeGridDragStartYRef: Ref<number | null>;
  activeGridDragBaseOffsetRef: Ref<number>;
  activeGridDragMovedRef: Ref<boolean>;
  setManualGridStepOffset(step: number, offset: number): void;
  toggleManualGridStepMute(step: number): void;
  [own: string]: any;
}

// ---------------------------------------------------------------------------
// Residents of the Art Installation: the same field, but the sound sources stand on it and stay
// ---------------------------------------------------------------------------

/** A sound source on the field. Pitch and scale: ResidentNode. x and y in field pixels. */
export interface Resident extends ResidentNode {
  /** 0…1, excited and fading; also the size of the drawn node. */
  energy: number;
  /** For residents placed by hand only. */
  customResidentSound?: string;
  customResidentElasticPitch?: boolean;
  /** Its settings as a node of a Nodal instrument. */
  nodalDesign?: import('../nodal/installation').NodalNodeDesign;
}

/** Runtime of the installation field; `cursor` is the oscillator ball. */
export interface ResidentField {
  nodes: Resident[];
  cursor: TopologyCursor;
  [own: string]: any;
}
/** Node under the finger, and where it was grabbed; `nodeIndex` null = none. */
export interface ResidentDrag {
  nodeIndex: number | null;
  offsetX: number;
  offsetY: number;
}

/** How the residents sound and who may excite them. */
export interface InstallationFieldConfig {
  residentsEnabled: boolean;
  /** 0…1 */
  residentVolume: number;
  /** Tuning ('ji', 'bp', …) and the scale in it. */
  residentSystem: string;
  residentMode: string;
  residentSound: string;
  /** Pitch gives way when the node is pulled. */
  residentElasticPitch: boolean;
  /** What the wandering particles are drawn to. */
  nomadAttractors: { cursor: boolean; oscillatorBall: boolean };
  residentWaveExcitation: { sonarWaves: boolean };
  residentBallCoupling: { oscillatorBall: boolean };
}
/** A saved arrangement of residents. Storage 'xensonar.resident.constellations.v1', at most 12, read by `Ede`. */
export interface ResidentConstellation {
  id: string;
  name: string;
  /** Date.now() */
  createdAt: number;
  config: Omit<InstallationFieldConfig, 'nomadAttractors' | 'residentWaveExcitation' | 'residentBallCoupling'>;
  nodes: Resident[];
  /** Nodal settings of the whole instrument, checked by the Nodal model. */
  nodalInstrument?: any;
}
/** Result of reading constellations from a backup file. */
export interface ConstellationImport {
  present: boolean;
  importedCount: number;
  skippedCount: number;
  replacedCount: number;
}

/** The residents seen from the Live Room, in its pixels: they lie behind the field and can be moved there. */
export interface ResidentFieldView {
  width: number;
  height: number;
  entities: Array<{
    id: string;
    kind: 'ji-node' | 'oscillator-ball';
    position: { x: number; y: number };
    label?: string;
    energy?: number;
    ratio?: number;
    muted?: boolean;
    velocity?: { x: number; y: number };
  }>;
}
/** Field of the installation → size of the view. */
export interface FieldScale {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
}
