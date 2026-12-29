/* Nodal notes of the Melodic Loop (src/nodal/06_melodic_bridge.js, 08_melodic_live_transport.js). Zero runtime bytes.

   A loop is rendered; a single note that is only auditioned is played live, through a player of its track:
     MelodicPlayRequest → sources (MelodicSource by preset) → TransportEvent[] → NodalPlayer.noteOn() */

import type { ComposerNote, ComposerTrack, LoopComposer } from '../melodic/composer';
import type { NodalInstrument } from './instrument';
import type { NodalPlan } from './nodalPlan';
import type { NodalPlayer } from './player';

/** What the Melodic Loop asks to be played or rendered. */
export interface MelodicPlayRequest {
  composer: LoopComposer;
  /** Only this note: an audition. */
  noteId?: string | null;
  /** Otherwise the notes of these tracks. */
  trackIds: string[];
  loop?: boolean;
  /** Only the drums. */
  drumPreviewOnly?: boolean;
  /** Drums are heard along with it. */
  drumMonitorEnabled?: boolean;
  signal?: AbortSignal;

  /** Number of this playback: a newer one makes everything that still carries an older number stop. */
  onToken?(token: number): void;
  onPhase?(phase: 'preparing' | 'playing' | 'failed'): void;
  onPlaybackError?(error: any): void;
  /** Position in steps; null = stopped. */
  onPlayhead?(step: number | null): void;
  onComposerPlayhead?(step: number | null): void;
  /** Position in the loop, 0…1. */
  onGlobalPlayheadRatio?(ratio: number): void;
  onEnded?(): void;
  /* Drums and render settings; nothing here reads them. */
  [own: string]: any;
}

/** An instrument of the loop, ready to be played. By preset, 'nodal:…'. */
export interface MelodicSource {
  kind: 'nodal';
  instrument: NodalInstrument;
  plan: NodalPlan;
}

/** One note on the time line of the playback; `at` in seconds from the start of the loop. */
export interface TransportEvent {
  at: number;
  note: ComposerNote;
  track: ComposerTrack;
  source: MelodicSource;
  player: NodalPlayer;
}

/** Sounds that belong to a song, by preset. */
export type NodalInstrumentBank = Record<string, NodalInstrument>;
