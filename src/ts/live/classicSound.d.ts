/* A Classic sound as values (src/audio/05c_classic_sounds.js). Zero runtime bytes. */

/** How far a value goes when the field makes the sound bright / hard, relative to the value: [0.5, 0] = half as much again when bright. */
export type Move = [bright: number, hard: number];
export type ClassicWave = 'sine' | 'triangle' | 'square' | 'sawtooth';

/** One partial. */
export interface ClassicTone {
  /** To the played note. */
  ratio: number;
  /** Added in Hz: beats against its neighbours, the same at every pitch. */
  beat: number;
  level: number;
  /** Seconds after the note. */
  delay: number;
  length: number;
  wave: ClassicWave;
  /** Resonance and cutoff of its low-pass. */
  q: number;
  cutoff: number;
  /** Importance when voices are short; the first tone has 1. */
  weight: number;
  move?: { ratio?: Move; beat?: Move; level?: Move; length?: Move; q?: Move; cutoff?: Move };
  /** Particles: another waveform where the field is brighter / harder than `above` (0…1). */
  turn?: { wave: ClassicWave; axis: 'bright' | 'hard'; above: number };
}

/** The body that is hit at the start. */
export interface ClassicStrike {
  level: number;
  length: number;
  attack: number;
  q: number;
  /** Band in Hz. */
  low: number;
  high: number;
  noise: number;
  /** More noise when hard. */
  noiseHard: number;
  voices: { type: ClassicWave; ratio: number; gain: number; detune: number; delay: number; brighter: number }[];
  move?: { length?: Move; attack?: Move; q?: Move; low?: Move; high?: Move };
}

export interface ClassicRecipe {
  tones: ClassicTone[];
  strike: ClassicStrike;
}
