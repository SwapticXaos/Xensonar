/* Structures of the shared Drum Machine (src/rhythm, src/audio/01a_drum_eq_and_beat_library.js). Zero runtime bytes.

   DrumSelection  what is chosen: kit, pattern, tempo. Read-only for everyone but the selection bridge.
   DrumEdit       what the player changed on top of it; null as long as the pattern is untouched. */

import type { DrumStepProgramsMap } from '../runtime/drumEqAndBeatLibrary';

/** Step grid of one pattern: in the Live Room the shared beat, in the Melodic Loop the Drum Computer.
    A step list belongs to one lane (kick, snare …). */
export interface DrumGrid {
  bars: number;
  segmentsPerBar: number;
  /** Where the segments of a bar begin, 0…1. */
  segmentMarkers: number[];
  stepCount: number;
  laneOrder: string[];
  /** Velocity per step, 0 = silent. */
  laneSteps: Record<string, number[]>;
  /** What a single step does beyond its velocity. */
  stepPrograms: DrumStepProgramsMap;
  /** Own samples in place of a lane's sound. */
  sampleSlots?: any;
  /** false = the preset `presetSource` plays as it is; true = the player has changed something. */
  useCustom?: boolean;
  presetSource?: any;
  [setting: string]: any;
}

export interface DrumSelection {
  kit: any;
  pattern: any;
  bpm: number;
  active: boolean;
  mode: string;
  drumStyle: any;
  exported: any;
  configId: string | null;
  presetId?: string | null;
  laneKitOverrides: Record<string, any>;
  laneSettings: Record<string, any>;
  [setting: string]: any;
}

export interface DrumEdit {
  grid: DrumGrid;
  kit: any;
  drumStyle: any;
  laneKitOverrides: Record<string, any>;
  laneSettings: Record<string, any>;
  __xenNewPatternDraft?: any;
  [setting: string]: any;
}

/** One undo step per drag, however many cells it touches. */
export interface DrumEditGesture {
  before: DrumEdit | null;
  recorded: boolean;
}
