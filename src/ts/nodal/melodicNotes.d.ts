/* Nodal notes of the Melodic Loop (src/nodal/06_melodic_bridge.js, 08_melodic_live_transport.js). Zero runtime bytes.

   A loop is rendered; a single note that is only auditioned is played live, through a player of its track:
     PlayRequest (melodic/melodicRender) → sources (MelodicSource by preset) → TransportEvent[] → NodalPlayer.noteOn() */

import type { ComposerNote, ComposerTrack } from '../melodic/composer';
import type { NodalInstrument } from './instrument';
import type { NodalPlan } from './nodalPlan';
import type { NodalPlayer } from './player';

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
