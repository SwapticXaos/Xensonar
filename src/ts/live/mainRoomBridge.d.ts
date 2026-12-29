/* The way from a session into the Live Room and back (`__XenMainRoomSessionBridge`,
   src/mix/03_meta_menu__before_v2-session-store.js). Zero runtime bytes. */

import type { LiveParams } from './liveState';
import type { EqDefinition } from './equalizer';

/** Everything the player has set in the Live Room. Optional in a session. */
export interface RoomSnapshot {
  version: 1;
  nParamsUI: Partial<LiveParams> & {
    /** Only in old sessions; today in `wave`. */
    waveSoundPreset?: string;
  };
  wave?: RoomWave;
  /** Lane ("bass:clip:…", "wave:instrument") → equalizer; `__avalancheBindings` holds the hold assignments. */
  eq?: Record<string, EqDefinition> & { __avalancheBindings?: any };
  pan?: Record<string, number> | null;
  octaves?: Record<string, number> | null;
  /** 'bass' = the bass has a pitch grid of its own. */
  bassGridSource?: 'main' | 'main-grid' | 'bass' | null;
}

/** Sound of the wave starter; lives beside `LiveParams`. */
export interface RoomWave {
  preset: string | null;
  enabled: boolean;
  volume: number;
}

/** What the open Live Room hands over, so that a session can read and set it. */
export interface RoomOwner {
  nParamsUI: LiveParams;
  updateNParams: (patch: Partial<LiveParams>) => void;
  /** Latest values, ahead of the next drawing. */
  getSongParams?: () => LiveParams;
  getSongWave?: () => RoomWave;
  waveSoundPreset?: string | null;
  waveSoundEnabled?: boolean;
  waveSoundVolume?: number;
  setWaveSoundPreset?: (preset: string) => void;
  setWaveSoundEnabled?: (enabled: boolean) => void;
  setWaveSoundVolume?: (volume: number) => void;
  getSongDroneVolume?: () => number;
  setSongDroneVolume?: (volume: number) => void;
}
