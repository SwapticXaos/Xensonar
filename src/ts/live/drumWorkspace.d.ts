/* What a session keeps of the Drum Machine (src/sessions, `__XenDrumSessionWorkspace`). Zero runtime bytes. */

import type { DrumLaneEqConfig } from '../runtime/drumEqAndBeatLibrary';
import type { DrumEdit } from './drumMachine';

export interface DrumWorkspace {
  version: 1;
  /** Kit → lane (kick, snare …) → its equalizer. */
  eqByKit: Record<string, Record<string, DrumLaneEqConfig>>;
  /** An edit that is not saved as a pattern yet, and the pattern it started from. */
  playground: { source: string; edit: Omit<DrumEdit, 'drumStyle'> } | null;
  /** What was chosen. */
  selection: DrumChoice | null;
}

export interface DrumChoice {
  kit: string;
  pattern: string;
  /** 'exported' = the saved pattern `configId`. */
  mode: 'exported' | 'preset';
  configId: string;
  /** null = the lane uses `kit`. */
  laneKitOverrides: Record<string, string | null>;
}
