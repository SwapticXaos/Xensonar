/* Structures of the shared Drum Machine (src/rhythm, src/audio/01a_drum_eq_and_beat_library.js). Zero runtime bytes.

   DrumSelection  what is chosen: kit, pattern, tempo. Read-only for everyone but the selection bridge.
   DrumEdit       what the player changed on top of it; null as long as the pattern is untouched. */

import type { BeatDrumStyle, DrumLaneEqConfig, DrumLaneSettingsMap, DrumStepProgramsMap } from '../runtime/drumEqAndBeatLibrary';

/** Recording on one of the lanes "sample1" … "sample6". The beat keeps only the reference, the recording lies in the library. */
export interface DrumSampleSlot {
  /** Empty = the lane is free. */
  id: string;
  name: string;
  /** 0…2 */
  volume: number;
  /** −1…1 */
  pan: number;
  muted: boolean;
  eq: DrumLaneEqConfig;
}

/** What can be set on a single hit (or on all hits of a lane). "offset" is a part of the step, −0.45…0.45. */
export type HitField = 'velocity' | 'offset' | 'pan' | 'probability' | 'decay' | 'tone' | 'ratchet' | 'flam' | 'hall';

/** A small window that hangs at a lane; null = closed. */
export interface LanePopup {
  lane: string;
  left: number;
  top: number;
}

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
  sampleSlots?: Record<string, DrumSampleSlot>;
  /** false = the preset `presetSource` plays as it is; true = the player has changed something. */
  useCustom?: boolean;
  presetSource?: string;
  [setting: string]: any;
}

/** A grid that is about to be changed: a copy of its own, with a slot for every recording. */
export interface EditableGrid extends DrumGrid {
  sampleSlots: Record<string, DrumSampleSlot>;
}

/** A saved beat as it is stored: a step grid with a kit and lane settings of its own. */
export interface SavedBeat extends DrumGrid {
  id?: string;
  name?: string;
  drumKit?: string;
  laneKitOverrides?: Record<string, string | undefined>;
  laneSettings?: DrumLaneSettingsMap;
  drumStyle?: BeatDrumStyle | null;
}

export interface DrumSelection {
  kit: string;
  pattern: string;
  bpm: number;
  active: boolean;
  mode: string;
  drumStyle: BeatDrumStyle;
  /** The saved beat, when `mode` is 'exported'. */
  exported: SavedBeat | null;
  configId: string | null;
  presetId?: string | null;
  laneKitOverrides: Record<string, string | undefined>;
  laneSettings: DrumLaneSettingsMap;
  [setting: string]: any;
}

export interface DrumEdit {
  grid: DrumGrid;
  kit: string;
  drumStyle?: BeatDrumStyle;
  laneKitOverrides: Record<string, string | undefined>;
  laneSettings: DrumLaneSettingsMap;
  /** A new pattern that has not been saved yet; stays with it through every further edit. */
  __xenNewPatternDraft?: boolean;
  [setting: string]: any;
}

/** One undo step per drag, however many cells it touches. */
export interface DrumEditGesture {
  before: DrumEdit | null;
  recorded: boolean;
}
