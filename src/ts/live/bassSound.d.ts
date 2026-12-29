/* The sound of the bass, apart from its notes (src/sessions/v2-session-store.js, `__xenBass…`). Zero runtime bytes.

   BassRecipe     one voice of the synth: waves, filter, envelope
   BassUserVoice  a recipe the player has saved under a name
   BassTimbre     which voice plays and how the six controls stand; travels with clips and sessions
   BassTuning     which pitch grid the root of the bass snaps to */

export type BassWave = 'sine' | 'triangle' | 'sawtooth' | 'square';

/** What follows after `gain` is optional: without it the voice sounds as in the first version. */
export interface BassRecipe {
  wave: BassWave;
  second: BassWave | null;
  /** Frequency of the second wave relative to the first; a ratio, not cents. */
  detune: number;
  sub: number;
  color: number;
  gain: number;
  classicMode: boolean;
  /** 2 = 12 dB, 4 = 24 dB per octave. */
  poles?: 2 | 4;
  /** Missing = 'lowpass'. */
  ftype?: 'lowpass' | 'bandpass' | 'notch';
  /** Missing = 'sine'. */
  subWave?: BassWave;
  /** Attack in seconds. */
  att?: number;
  /** How far the envelope opens the filter. */
  fenv?: number;
  /** Decay of the filter as a part of the note. */
  fdec?: number;
  /** Extra resonance. */
  res?: number;
  /** The pitch starts this many times higher … */
  pdrop?: number;
  /** … and falls within this many seconds. */
  pdec?: number;
  /** Unison voices 1…3 and how far they lie apart. */
  uni?: number;
  spread?: number;
  drive?: number;
  /** Glide from note to note in seconds. */
  glide?: number;
  /** Depth of the frequency modulation. */
  fm?: number;
  /** How far the filter follows the pitch. */
  ftrack?: number;
  sus?: number;
  /** Release in seconds. */
  rel?: number;
}

/** A recipe of the factory. */
export interface BassFactoryVoice extends Omit<BassRecipe, 'second' | 'detune' | 'classicMode'> {
  label: string;
  second?: BassWave;
  detune?: number;
}

export interface BassUserVoice {
  /** Begins with "bassvoice:". */
  id: string;
  name: string;
  recipe: BassRecipe;
}

export interface BassTimbre {
  /** Name of a factory voice, or 'custom' = `bassVoiceRecipe`. */
  bassVoice: string;
  bassTone: number;
  bassGrit: number;
  bassResonance: number;
  bassEnvelope: number;
  bassDecay: number;
  bassSub: number;
  bassVoiceRecipe: BassRecipe | null;
  /** Empty = the recipe is not saved in the library. */
  bassVoiceUserId: string;
  bassVoiceUserName: string;
}

/** Pitch grid of its own for bass, drone and root follow. The degrees are counted from 0. */
export interface BassGridConfig {
  /** 'linked' = the degrees of another tuning, `linkedTuningId`. */
  sourceMode: 'derived' | 'linked';
  linkedTuningId: string;
  linkedMutedDegrees: number[];
  /** Muted on the stage of the session; stay visible in grey. */
  stageMutedDegrees: number[];
  mutedDegrees: number[];
  /** Degree → shift in cents. */
  offsetsCents: Record<string, number>;
  inheritMainMutes: boolean;
  droneEnabled: boolean;
  rflEnabled: boolean;
  /** Missing = true. */
  bassUsesGrid?: boolean;
}

/** 'original' = no grid, 'main' = the grid of the room, 'nested' = the own grid in `config`. */
export interface BassTuning {
  version: 1;
  source: 'main' | 'nested' | 'original';
  tuningId?: string;
  config?: Partial<BassGridConfig>;
}
