/**
 * TS-MOD-46: Declarative Procedural Spectral Stamp Library
 *
 * Replaces 56 imperative 3-letter stamp builders (`VFe`..`WTe`), `zf`, `qTe`,
 * `QTe`, and `UTe` in `src/app/forge/03_spectral_grid_and_archives.js` with a
 * typed, declarative acoustic recipe catalog backed by `spectralGridRaster.ts`.
 *
 * Zero DOM/window globals; compiled into `__XenCore` (`__XenTs_spectralStampLibrary`).
 */

import {
  createSeededLcg,
  createSpectralRaster,
  enrichStampPreset,
  hzToSpectralRow,
  paintDiamondWash,
  paintFrequencyBandStroke,
  paintGaussianSpot,
  paintHarmonicSeriesStroke,
  paintModulatedGlissando,
  paintOddHarmonicSeriesStroke,
  paintScatterCloud,
  paintSpectralStroke,
  paintVibratoRibbon,
  stampRasterPixel,
  type SpectralRasterGrid,
  type StampPresetCategory,
  type StampPresetMetadata,
} from './spectralGridRaster';

export const SPECTRAL_STAMP_LIBRARY_VERSION = 'spectral-stamp-library-ts-mod-46' as const;
export const DEFAULT_STAMP_HEIGHT = 256;

export type StampLayerOp =
  | readonly ['harmonic', number, number, number, number, number, number, number, number]
  | readonly ['odd', number, number, number, number, number, number, number, number]
  | readonly ['band', number, number, number, number, number, number, number]
  | readonly ['gliss', number, number, number, number, number, number, number, number, number]
  | readonly ['cloud', number, number, number, number, number, number, number, number, number]
  | readonly ['stroke', number, number, number, number, number, number, number, number]
  | readonly ['spot', number, number, number, number, number, number]
  | readonly ['diamond', number, number, number, number, number, number]
  | readonly ['ribbon', number, number, number, number, number, number, number]
  | readonly ['spiral', number, number, number, number]
  | readonly ['barcode', number, number];

export interface SpectralStampRecipe {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: StampPresetCategory;
  readonly legacy?: boolean;
  readonly width: number;
  readonly initialGrain: number;
  readonly ops: readonly StampLayerOp[];
}

export interface BuiltinSpectralStampPreset extends StampPresetMetadata {
  id: string;
  name: string;
  description: string;
  category: StampPresetCategory;
  legacy?: boolean;
  stamp: SpectralRasterGrid;
}

function noteSequenceOps(
  notes: readonly number[],
  xStart: number,
  xStep: number,
  span: number,
  endMul: number | 'alt',
  partials: number,
  energy: number,
  grain: number,
  rx: number
): StampLayerOp[] {
  return notes.map((hz, i) => {
    const x0 = xStart + i * xStep;
    const mul = endMul === 'alt' ? (i % 2 ? 0.99 : 1.02) : endMul;
    return ['harmonic', x0, x0 + span, hz, hz * mul, partials, energy, grain, rx] as const;
  });
}

function fanBridgeOps(
  x0: number,
  x1: number,
  startHz: readonly number[],
  endHz: readonly number[]
): StampLayerOp[] {
  return startHz.map(
    (f0, i) =>
      ['stroke', x0, f0, x1, endHz[i]!, 1, 1.5 + i * 0.35, 0.3 - i * 0.04, 0.44] as const
  );
}

const MIRROR_WALTZ_NOTES = [174.61, 220, 261.63, 220, 293.66, 220] as const;

/** Canonical declarative recipes for all 50 primary + 6 legacy Spectral Forge stamps. */
export const BUILTIN_SPECTRAL_STAMP_RECIPES: readonly SpectralStampRecipe[] = [
  // --- Melodic ---
  {
    id: 'rising-third-call',
    name: 'Rising Third Call',
    description: 'Clear four-part call in minor-third steps.',
    category: 'melodic',
    width: 240,
    initialGrain: 0.62,
    ops: noteSequenceOps([220, 277.18, 329.63, 392], 18, 52, 34, 'alt', 4, 0.82, 0.66, 1.15),
  },
  {
    id: 'zigzag-pentatonic',
    name: 'Zigzag Pentatonic',
    description: 'Bouncing pentatonic figure with a clear zigzag structure.',
    category: 'melodic',
    width: 250,
    initialGrain: 0.6,
    ops: noteSequenceOps([196, 293.66, 220, 329.63, 246.94, 392], 14, 34, 20, 1.01, 4, 0.78, 0.62, 1),
  },
  {
    id: 'glide-call',
    name: 'Glide Call',
    description: 'Curved melodic line with a smooth pulling motion.',
    category: 'melodic',
    width: 240,
    initialGrain: 0.58,
    ops: [
      ['gliss', 18, 204, 280, 510, 18, 2.3, 0.72, 0.6, 1.8],
      ['harmonic', 18, 204, 280, 510, 4, 0.52, 0.62, 1],
    ],
  },
  {
    id: 'mirror-waltz',
    name: 'Mirror Waltz',
    description: 'Mirror-like 3/4 motif structure with an upper response figure.',
    category: 'melodic',
    width: 270,
    initialGrain: 0.6,
    ops: [
      ...noteSequenceOps(MIRROR_WALTZ_NOTES, 16, 36, 18, 1, 3, 0.74, 0.6, 0.95),
      ...noteSequenceOps(
        [...MIRROR_WALTZ_NOTES].reverse().map((hz) => hz * 1.5),
        16,
        36,
        18,
        1,
        2,
        0.33,
        0.5,
        0.85
      ),
    ],
  },
  {
    id: 'modal-lantern',
    name: 'Modal Lantern',
    description: 'Modal phrase with a warm midrange focus.',
    category: 'melodic',
    width: 255,
    initialGrain: 0.62,
    ops: noteSequenceOps([146.83, 174.61, 220, 261.63, 220, 174.61, 196], 18, 32, 22, 1.015, 4, 0.72, 0.64, 1.05),
  },
  {
    id: 'violin-bow',
    name: 'Violin Bow',
    description: 'String-like bowed sound with a resinous high-frequency component.',
    category: 'melodic',
    width: 260,
    initialGrain: 0.72,
    ops: [
      ['harmonic', 20, 232, 196, 212, 9, 0.78, 0.72, 1.05],
      ['gliss', 24, 228, 2900, 3600, 85, 3.2, 0.12, 0.38, 2.4],
      ['gliss', 24, 228, 4800, 6200, 120, 2.5, 0.08, 0.28, 2.8],
    ],
  },
  {
    id: 'clarinet-chirp',
    name: 'Clarinet Chirp',
    description: 'Reed-like figure with an odd-harmonic focus.',
    category: 'melodic',
    width: 210,
    initialGrain: 0.64,
    ops: [
      ['odd', 18, 170, 220, 260, 6, 0.84, 0.62, 1.1],
      ['band', 30, 178, 1400, 1800, 3.8, 0.18, 0.52],
    ],
  },
  {
    id: 'flute-breath',
    name: 'Flute Breath',
    description: 'Bright flute tone with air in the upper spectrum.',
    category: 'melodic',
    width: 240,
    initialGrain: 0.48,
    ops: [
      ['harmonic', 26, 210, 523.25, 546, 4, 0.56, 0.5, 0.95],
      ['cloud', 126, 6200, 62, 24, 160, 0.06, 0.06, 0.22, 1101],
      ['stroke', 30, 7800, 210, 8600, 1.2, 5.5, 0.06, 0.16],
    ],
  },
  {
    id: 'trumpet-call',
    name: 'Trumpet Call',
    description: 'Brass-like call with a compact resonance core.',
    category: 'melodic',
    width: 220,
    initialGrain: 0.66,
    ops: [
      ['harmonic', 18, 72, 233.08, 246.94, 7, 0.88, 0.64, 1.2],
      ['harmonic', 72, 168, 246.94, 246.94, 7, 0.74, 0.64, 1.15],
      ['band', 24, 170, 1200, 1500, 4.2, 0.16, 0.44],
    ],
  },

  // --- Harmonic ---
  {
    id: 'overtone-ladder',
    name: 'Overtone Ladder',
    description: 'Neutral fundamental with a clean harmonic comb.',
    category: 'harmonic',
    width: 220,
    initialGrain: 0.82,
    ops: [['harmonic', 26, 194, 110, 110, 8, 0.95, 0.86, 1.1]],
  },
  {
    id: 'open-fifth-frame',
    name: 'Open Fifth Frame',
    description: 'Open harmonic frame built from root, fifth, and octave relations.',
    category: 'harmonic',
    width: 240,
    initialGrain: 0.76,
    ops: [
      ['harmonic', 24, 204, 98, 98, 6, 0.6, 0.76, 1.1],
      ['harmonic', 24, 204, 147, 147, 5, 0.55, 0.74, 1.1],
      ['harmonic', 24, 204, 196, 196, 4, 0.45, 0.72, 1.05],
    ],
  },
  {
    id: 'suspended-cloud',
    name: 'Suspended Cloud',
    description: 'Floating harmonic surface with a soft upper haze.',
    category: 'harmonic',
    width: 260,
    initialGrain: 0.72,
    ops: [
      ['harmonic', 20, 230, 220, 233, 5, 0.48, 0.72, 1.4],
      ['harmonic', 28, 238, 293.66, 310, 4, 0.46, 0.72, 1.35],
      ['harmonic', 18, 220, 392, 380, 3, 0.32, 0.72, 1.25],
      ['cloud', 130, 2700, 58, 26, 90, 0.08, 0.38, 0.62, 304],
    ],
  },
  {
    id: 'organ-pillar',
    name: 'Organ Pillar',
    description: 'Deep pillar tone with broad harmonic stability.',
    category: 'harmonic',
    width: 220,
    initialGrain: 0.8,
    ops: [
      ['harmonic', 28, 188, 65.41, 65.41, 9, 0.86, 0.82, 1.1],
      ['harmonic', 28, 188, 130.81, 130.81, 7, 0.62, 0.8, 1.05],
    ],
  },
  {
    id: 'shepard-ramp',
    name: 'Shepard Ramp',
    description: 'Illusionsartige gestapelte Aufwaertsbewegung.',
    category: 'harmonic',
    width: 260,
    initialGrain: 0.74,
    ops: [
      ['harmonic', 20, 230, 110, 165, 5, 0.66, 0.72, 1.2],
      ['harmonic', 20, 230, 220, 330, 5, 0.58, 0.72, 1.2],
      ['harmonic', 20, 230, 440, 660, 5, 0.45, 0.72, 1.1],
    ],
  },
  {
    id: 'choir-bloom',
    name: 'Choir Bloom',
    description: 'Choir-like vocal surface with a resonant midrange opening.',
    category: 'harmonic',
    width: 250,
    initialGrain: 0.7,
    ops: [
      ['harmonic', 20, 214, 174.61, 196, 5, 0.44, 0.68, 1.25],
      ['band', 26, 210, 720, 860, 6, 0.34, 0.7],
      ['band', 34, 202, 1180, 1460, 5.5, 0.28, 0.72],
      ['cloud', 160, 3200, 50, 22, 90, 0.06, 0.24, 0.46, 1102],
    ],
  },
  {
    id: 'reed-drone',
    name: 'Reed Drone',
    description: 'Dark drone body with a reed-like odd-partial character.',
    category: 'harmonic',
    width: 260,
    initialGrain: 0.62,
    ops: [
      ['odd', 18, 236, 110, 114, 7, 0.76, 0.6, 1.2],
      ['gliss', 18, 236, 900, 1200, 30, 5, 0.12, 0.34, 2.2],
    ],
  },

  // --- Vocal ---
  {
    id: 'ah-body',
    name: 'Ah Body',
    description: 'Warm vocal-like resonance body with clear formant bands.',
    category: 'vocal',
    width: 220,
    initialGrain: 0.68,
    ops: [
      ['harmonic', 30, 180, 180, 190, 4, 0.38, 0.62, 1.1],
      ['band', 24, 188, 780, 820, 5.6, 0.55, 0.68],
      ['band', 28, 184, 1280, 1360, 4.8, 0.44, 0.7],
      ['band', 34, 176, 2550, 2700, 4.2, 0.26, 0.74],
    ],
  },
  {
    id: 'ee-beam',
    name: 'Ee Beam',
    description: 'Bright focused vocal beam with a narrow formant center.',
    category: 'vocal',
    width: 220,
    initialGrain: 0.66,
    ops: [
      ['harmonic', 28, 190, 220, 240, 4, 0.3, 0.62, 1],
      ['band', 20, 194, 380, 420, 4.6, 0.32, 0.64],
      ['band', 24, 190, 2100, 2400, 3.5, 0.5, 0.66],
      ['band', 30, 180, 3200, 3500, 3.2, 0.28, 0.68],
    ],
  },
  {
    id: 'oo-hollow',
    name: 'Oo Hollow',
    description: 'Round hollow vocal body with deep resonance.',
    category: 'vocal',
    width: 220,
    initialGrain: 0.7,
    ops: [
      ['harmonic', 26, 182, 120, 130, 4, 0.42, 0.68, 1.15],
      ['band', 24, 186, 380, 430, 6.2, 0.56, 0.72],
      ['band', 30, 176, 820, 900, 5.2, 0.34, 0.74],
    ],
  },
  {
    id: 'throat-formant',
    name: 'Throat Formant',
    description: 'Dark, rougher throat-tone body.',
    category: 'vocal',
    width: 230,
    initialGrain: 0.64,
    ops: [
      ['harmonic', 20, 196, 146, 166, 5, 0.4, 0.58, 1.1],
      ['band', 22, 192, 520, 580, 6.8, 0.62, 0.66],
      ['band', 36, 178, 1700, 1900, 3.8, 0.25, 0.6],
    ],
  },
  {
    id: 'whisper-vowel',
    name: 'Whisper Vowel',
    description: 'Breathy vocal haze with a loose formant core.',
    category: 'vocal',
    width: 230,
    initialGrain: 0.34,
    ops: [
      ['cloud', 90, 2200, 50, 34, 120, 0.12, 0.1, 0.26, 406],
      ['cloud', 148, 4100, 44, 40, 130, 0.1, 0.06, 0.22, 407],
      ['band', 42, 176, 950, 1100, 4.5, 0.2, 0.28],
    ],
  },

  // --- Attack & Pitched Decay ---
  {
    id: 'pluck-needle',
    name: 'Pluck Needle',
    description: 'Short precise attack stamp with a fast decay.',
    category: 'attack',
    width: 140,
    initialGrain: 0.38,
    ops: [
      ['harmonic', 18, 28, 440, 448, 6, 0.96, 0.34, 1.15],
      ['harmonic', 28, 78, 448, 430, 5, 0.54, 0.32, 0.95],
      ['spot', 16, 2800, 1.8, 8, 0.22, 0.2],
    ],
  },
  {
    id: 'bell-core',
    name: 'Bell Core',
    description: 'Bell-like core with an inharmonic afterglow.',
    category: 'attack',
    width: 170,
    initialGrain: 0.42,
    ops: [
      ['harmonic', 16, 34, 523.25, 530, 7, 0.92, 0.4, 1.05],
      ['gliss', 34, 118, 530, 330, 70, 2.2, 0.3, 0.32, 1.5],
      ['gliss', 30, 122, 1060, 660, 120, 2.1, 0.22, 0.3, 1.8],
    ],
  },
  {
    id: 'metal-burst',
    name: 'Metal Burst',
    description: 'Metallic spectral impulse for percussive accents.',
    category: 'attack',
    width: 180,
    initialGrain: 0.28,
    ops: [
      ['gliss', 10, 60, 1400, 900, 240, 3.2, 0.5, 0.24, 2.1],
      ['gliss', 14, 68, 2800, 1700, 420, 3.5, 0.35, 0.22, 1.8],
      ['cloud', 80, 3000, 28, 28, 110, 0.1, 0.04, 0.18, 510],
    ],
  },
  {
    id: 'click-ladder',
    name: 'Click Ladder',
    description: 'Repetitive click columns for rhythmic peaks.',
    category: 'attack',
    width: 210,
    initialGrain: 0.24,
    ops: [
      ['ribbon', 20, 188, 12, 4200, 1200, 0.22, 0.12],
      ['ribbon', 22, 192, 24, 1800, 700, 0.3, 0.18],
    ],
  },
  {
    id: 'snap-rake',
    name: 'Snap Rake',
    description: 'Scratchy attack fan with a tonal underpinning.',
    category: 'attack',
    width: 200,
    initialGrain: 0.36,
    ops: [
      ['gliss', 14, 96, 320, 1900, 35, 4.2, 0.42, 0.3, 1.4],
      ['gliss', 26, 108, 380, 2600, 44, 4.4, 0.28, 0.26, 1.2],
      ['harmonic', 18, 78, 210, 250, 4, 0.38, 0.4, 0.9],
    ],
  },
  {
    id: 'kalimba-tine',
    name: 'Kalimba Tine',
    description: 'Clear thumb-piano sound with a natural metallic decay.',
    category: 'melodic',
    width: 190,
    initialGrain: 0.36,
    ops: [
      ['harmonic', 14, 30, 392, 398, 6, 0.92, 0.28, 1],
      ['gliss', 30, 132, 760, 540, 38, 2.2, 0.18, 0.26, 1.6],
      ['gliss', 34, 138, 2140, 1180, 140, 2.8, 0.12, 0.22, 1.8],
    ],
  },
  {
    id: 'muted-piano-note',
    name: 'Muted Piano Note',
    description: 'Muted piano tone with a natural pitched decay.',
    category: 'melodic',
    width: 200,
    initialGrain: 0.34,
    ops: [
      ['harmonic', 16, 28, 261.63, 266, 7, 0.94, 0.24, 1],
      ['gliss', 28, 118, 520, 420, 18, 2.1, 0.2, 0.24, 1.5],
      ['gliss', 30, 124, 1560, 980, 60, 2.5, 0.12, 0.18, 1.4],
    ],
  },
  {
    id: 'tubular-bell',
    name: 'Tubular Bell',
    description: 'Clearly pitched bell tone with a slow metallic decay.',
    category: 'melodic',
    width: 220,
    initialGrain: 0.3,
    ops: [
      ['gliss', 16, 118, 587, 420, 80, 1.8, 0.34, 0.18, 1.8],
      ['gliss', 18, 122, 1160, 880, 120, 2.1, 0.24, 0.16, 1.8],
      ['gliss', 20, 128, 1720, 1260, 200, 2.6, 0.18, 0.14, 1.6],
    ],
  },
  {
    id: 'handpan-ding',
    name: 'Handpan Ding',
    description: 'Round metallic ding with a singing ring-out.',
    category: 'melodic',
    width: 220,
    initialGrain: 0.32,
    ops: [
      ['gliss', 12, 110, 440, 350, 48, 1.9, 0.34, 0.2, 1.7],
      ['gliss', 14, 118, 880, 660, 110, 2.2, 0.18, 0.18, 1.6],
      ['cloud', 40, 2600, 20, 18, 90, 0.06, 0.06, 0.18, 2101],
    ],
  },
  {
    id: 'tine-keys',
    name: 'Tine Keys',
    description: 'Electric-piano-like tine attack with a glassy afterglow.',
    category: 'attack',
    width: 210,
    initialGrain: 0.4,
    ops: [
      ['harmonic', 18, 36, 329.63, 336, 6, 0.82, 0.34, 1],
      ['gliss', 36, 118, 660, 520, 45, 2.4, 0.22, 0.28, 1.5],
      ['gliss', 40, 126, 1980, 1240, 110, 2.8, 0.12, 0.24, 1.8],
    ],
  },
  {
    id: 'kick-body',
    name: 'Kick Body',
    description: 'Deep kick body with a short click component.',
    category: 'attack',
    width: 170,
    initialGrain: 0.28,
    ops: [
      ['gliss', 10, 70, 110, 46, 0, 1, 0.84, 0.22, 3.8],
      ['cloud', 24, 2400, 14, 12, 70, 0.1, 0.04, 0.16, 1103],
    ],
  },
  {
    id: 'snare-dust',
    name: 'Snare Dust',
    description: 'Noisy snare body with a loose tonal center.',
    category: 'attack',
    width: 190,
    initialGrain: 0.18,
    ops: [
      ['cloud', 42, 2500, 28, 26, 180, 0.14, 0.03, 0.14, 1104],
      ['cloud', 70, 4200, 34, 32, 200, 0.12, 0.02, 0.12, 1105],
      ['harmonic', 14, 48, 180, 165, 3, 0.22, 0.2, 0.9],
    ],
  },
  {
    id: 'brushed-snare',
    name: 'Brushed Snare',
    description: 'Naturally decaying snare with a softer brush envelope.',
    category: 'attack',
    width: 210,
    initialGrain: 0.18,
    ops: [
      ['cloud', 24, 2100, 22, 24, 140, 0.14, 0.03, 0.12, 2105],
      ['cloud', 86, 4600, 60, 36, 220, 0.08, 0.02, 0.1, 2106],
      ['harmonic', 14, 42, 190, 170, 3, 0.18, 0.2, 0.9],
    ],
  },
  {
    id: 'open-hat-shimmer',
    name: 'Open Hat Shimmer',
    description: 'Decaying hi-hat fan noise with a long high-frequency tail.',
    category: 'attack',
    width: 230,
    initialGrain: 0.12,
    ops: [
      ['cloud', 26, 8200, 22, 18, 160, 0.16, 0.02, 0.1, 2102],
      ['cloud', 92, 10600, 70, 38, 280, 0.08, 0.01, 0.08, 2103],
      ['stroke', 18, 7200, 214, 12600, 1.2, 5.8, 0.07, 0.08],
    ],
  },
  {
    id: 'wood-rim-click',
    name: 'Wood Rim Click',
    description: 'Short wooden rim impulse with a small pitched residual core.',
    category: 'attack',
    width: 150,
    initialGrain: 0.22,
    ops: [
      ['cloud', 18, 3400, 10, 14, 70, 0.16, 0.03, 0.14, 2104],
      ['harmonic', 16, 34, 820, 760, 3, 0.32, 0.18, 0.8],
    ],
  },
  {
    id: 'gamelan-plate',
    name: 'Gamelan Plate',
    description: 'Inharmonic metal plate with a distant Asian character.',
    category: 'attack',
    width: 210,
    initialGrain: 0.26,
    ops: [
      ['gliss', 14, 120, 520, 360, 130, 2.1, 0.34, 0.22, 1.9],
      ['gliss', 18, 124, 910, 610, 210, 2.7, 0.26, 0.18, 1.8],
      ['gliss', 20, 130, 1480, 980, 260, 3.2, 0.18, 0.16, 1.6],
    ],
  },

  // --- Texture ---
  {
    id: 'grain-mist',
    name: 'Grain Mist',
    description: 'Airy, controlled grain cloud as layer material.',
    category: 'texture',
    width: 220,
    initialGrain: 0.45,
    ops: [
      ['cloud', 78, 5200, 36, 42, 180, 0.12, 0.08, 0.35, 610],
      ['cloud', 126, 3600, 42, 48, 220, 0.13, 0.12, 0.4, 611],
      ['cloud', 164, 7200, 28, 34, 120, 0.11, 0.06, 0.28, 612],
    ],
  },
  {
    id: 'air-band',
    name: 'Air Band',
    description: 'Fine high-frequency band for breath and shimmer.',
    category: 'texture',
    width: 240,
    initialGrain: 0.3,
    ops: [
      ['cloud', 80, 7800, 44, 16, 120, 0.08, 0.05, 0.18, 701],
      ['cloud', 158, 9200, 52, 18, 130, 0.08, 0.05, 0.16, 702],
      ['stroke', 30, 8500, 208, 9100, 1.2, 4.8, 0.09, 0.18],
    ],
  },
  {
    id: 'shimmer-rain',
    name: 'Shimmer Rain',
    description: 'Glittering pointillistic rain texture in upper registers.',
    category: 'texture',
    width: 230,
    initialGrain: 0.32,
    ops: [
      ['ribbon', 18, 210, 10, 6400, 2200, 0.14, 0.1],
      ['cloud', 118, 5000, 80, 56, 180, 0.06, 0.08, 0.2, 711],
    ],
  },
  {
    id: 'frost-noise',
    name: 'Frost Noise',
    description: 'Cold dense high-frequency texture without a clear tonal core.',
    category: 'texture',
    width: 220,
    initialGrain: 0.18,
    ops: [
      ['cloud', 108, 9800, 86, 44, 320, 0.075, 0.02, 0.11, 720],
      ['cloud', 140, 6800, 50, 34, 180, 0.05, 0.03, 0.12, 721],
    ],
  },
  {
    id: 'velvet-hiss',
    name: 'Velvet Hiss',
    description: 'Silky noise band for subtle atmosphere.',
    category: 'texture',
    width: 240,
    initialGrain: 0.26,
    ops: [
      ['stroke', 18, 1900, 220, 2400, 1.4, 8.5, 0.1, 0.2],
      ['cloud', 120, 3000, 70, 22, 180, 0.08, 0.08, 0.22, 735],
    ],
  },
  {
    id: 'cymbal-wash',
    name: 'Cymbal Wash',
    description: 'Broad high-frequency surface like a decaying cymbal.',
    category: 'texture',
    width: 240,
    initialGrain: 0.14,
    ops: [
      ['cloud', 72, 7600, 52, 34, 260, 0.09, 0.02, 0.1, 1106],
      ['cloud', 140, 10400, 68, 42, 320, 0.08, 0.01, 0.08, 1107],
      ['stroke', 24, 6400, 220, 11200, 1.2, 6.2, 0.07, 0.08],
    ],
  },

  // --- Transform ---
  {
    id: 'diamond-body',
    name: 'Diamond Body',
    description: 'Symmetrical sound body for rotation and morphing.',
    category: 'transform',
    width: 200,
    initialGrain: 0.56,
    ops: [
      ['diamond', 100, 1200, 66, 38, 1, 0.58],
      ['stroke', 38, 1200, 100, 700, 1.1, 1.7, 0.18, 0.48],
      ['stroke', 100, 700, 162, 1200, 1.1, 1.7, 0.18, 0.48],
      ['stroke', 38, 1200, 100, 2200, 1.1, 1.7, 0.18, 0.48],
      ['stroke', 100, 2200, 162, 1200, 1.1, 1.7, 0.18, 0.48],
    ],
  },
  {
    id: 'laser-zap',
    name: 'Laser Zap',
    description: 'Sci-fi spectral sweep for futuristic accents.',
    category: 'transform',
    width: 200,
    initialGrain: 0.22,
    ops: [
      ['gliss', 14, 156, 3200, 260, 220, 1.6, 0.4, 0.16, 1.6],
      ['gliss', 22, 160, 6800, 900, 480, 2.2, 0.18, 0.12, 1.2],
    ],
  },
  {
    id: 'glass-orb',
    name: 'Glass Orb',
    description: 'Glassy resonance sphere as a rotatable sound object.',
    category: 'transform',
    width: 210,
    initialGrain: 0.36,
    ops: [
      ['diamond', 106, 2100, 52, 24, 0.92, 0.34],
      ['cloud', 108, 2100, 26, 14, 90, 0.05, 0.08, 0.18, 1108],
      ['stroke', 44, 1200, 166, 3000, 0.9, 1.1, 0.09, 0.22],
      ['stroke', 44, 3000, 166, 1200, 0.9, 1.1, 0.09, 0.22],
    ],
  },
  {
    id: 'fan-bridge',
    name: 'Fan Bridge',
    description: 'Fanning bridge shape between a narrow start and broad end.',
    category: 'transform',
    width: 240,
    initialGrain: 0.52,
    ops: fanBridgeOps(26, 210, [220, 280, 360, 460], [520, 880, 1320, 1850]),
  },
  {
    id: 'cross-lattice',
    name: 'Cross Lattice',
    description: 'Crossing grid as a transformable structural building block.',
    category: 'transform',
    width: 240,
    initialGrain: 0.5,
    ops: [
      ['gliss', 20, 216, 260, 2200, 0, 1, 0.22, 0.5, 1.5],
      ['gliss', 20, 216, 2200, 260, 0, 1, 0.22, 0.5, 1.5],
      ['gliss', 20, 216, 400, 3200, 20, 3, 0.16, 0.48, 1.2],
      ['gliss', 20, 216, 3200, 400, 20, 3, 0.16, 0.48, 1.2],
    ],
  },
  {
    id: 'spiral-knot',
    name: 'Spiral Knot',
    description: 'Spiral surface for Twirl and Warp experiments.',
    category: 'transform',
    width: 260,
    initialGrain: 0.46,
    ops: [['spiral', 126, 1200, 3.4, 220]],
  },
  {
    id: 'barcode-grid',
    name: 'Barcode Grid',
    description: 'Graphic grid columns as rhythmic-spectral raw material.',
    category: 'transform',
    width: 250,
    initialGrain: 0.5,
    ops: [
      ['barcode', 880, 1700],
    ],
  },

  // --- Legacy ---
  {
    id: 'legacy-bell-constellation',
    name: 'Bell Constellation (Legacy)',
    description: 'Earlier shimmering bell arpeggio with a sweeping tail.',
    category: 'legacy',
    legacy: true,
    width: 250,
    initialGrain: 0.42,
    ops: [
      ...noteSequenceOps([440, 660, 550, 880, 740, 990], 16, 34, 16, 1.015, 6, 0.7, 0.4, 1),
      ['gliss', 22, 220, 4800, 1200, 140, 2.8, 0.14, 0.24, 1.8],
    ],
  },
  {
    id: 'legacy-dusk-organ',
    name: 'Dusk Organ (Legacy)',
    description: 'Earlier broad organ stack from the first design cycle.',
    category: 'legacy',
    legacy: true,
    width: 240,
    initialGrain: 0.74,
    ops: [
      ['harmonic', 20, 220, 82.41, 82.41, 8, 0.78, 0.72, 1.2],
      ['harmonic', 24, 214, 164.81, 164.81, 6, 0.46, 0.68, 1.2],
      ['cloud', 160, 2400, 56, 30, 80, 0.08, 0.34, 0.58, 920],
    ],
  },
  {
    id: 'legacy-vowel-sigh',
    name: 'Vowel Sigh (Legacy)',
    description: 'Older vocal-like shape with an extended tail.',
    category: 'legacy',
    legacy: true,
    width: 230,
    initialGrain: 0.63,
    ops: [
      ['harmonic', 16, 196, 180, 230, 5, 0.4, 0.58, 1.1],
      ['band', 24, 190, 700, 1000, 5.8, 0.4, 0.66],
      ['band', 26, 184, 1200, 1900, 4.6, 0.34, 0.66],
      ['gliss', 160, 220, 3800, 900, 80, 1.5, 0.1, 0.3, 2.2],
    ],
  },
  {
    id: 'legacy-marimba-glint',
    name: 'Marimba Glint (Legacy)',
    description: 'Older percussive motif stamp with a click component.',
    category: 'legacy',
    legacy: true,
    width: 180,
    initialGrain: 0.34,
    ops: [
      ['harmonic', 16, 28, 370, 380, 6, 0.92, 0.28, 1],
      ['harmonic', 28, 78, 380, 340, 5, 0.44, 0.26, 0.95],
      ['ribbon', 24, 136, 16, 4200, 900, 0.15, 0.12],
    ],
  },
  {
    id: 'legacy-mist-shimmer',
    name: 'Mist Shimmer (Legacy)',
    description: 'Older mixed texture with tonal movement.',
    category: 'legacy',
    legacy: true,
    width: 240,
    initialGrain: 0.3,
    ops: [
      ['cloud', 110, 5200, 80, 42, 260, 0.08, 0.05, 0.2, 950],
      ['gliss', 30, 214, 900, 2200, 35, 2.4, 0.12, 0.24, 2.2],
    ],
  },
  {
    id: 'legacy-aurora-stack',
    name: 'Aurora Stack (Legacy)',
    description: 'Aeltere breit gestapelte Flaechenstruktur.',
    category: 'legacy',
    legacy: true,
    width: 260,
    initialGrain: 0.56,
    ops: [
      ['harmonic', 24, 236, 140, 210, 5, 0.48, 0.52, 1.3],
      ['harmonic', 24, 236, 280, 420, 5, 0.36, 0.5, 1.2],
      ['gliss', 40, 226, 2500, 6200, 120, 2.2, 0.13, 0.36, 3.2],
    ],
  },
];

/** Evaluates one declarative recipe into a 2D spectral raster grid. */
export function renderSpectralStampRecipe(
  recipe: SpectralStampRecipe,
  height = DEFAULT_STAMP_HEIGHT
): SpectralRasterGrid {
  const raster = createSpectralRaster(recipe.width, height, recipe.initialGrain);
  for (const op of recipe.ops) {
    switch (op[0]) {
      case 'harmonic':
        paintHarmonicSeriesStroke(raster, op[1], op[2], op[3], op[4], op[5], op[6], op[7], op[8]);
        break;
      case 'odd':
        paintOddHarmonicSeriesStroke(raster, op[1], op[2], op[3], op[4], op[5], op[6], op[7], op[8]);
        break;
      case 'band':
        paintFrequencyBandStroke(raster, op[1], op[2], op[3], op[4], op[5], op[6], op[7]);
        break;
      case 'gliss':
        paintModulatedGlissando(raster, op[1], op[2], op[3], op[4], op[5], op[6], op[7], op[8], op[9]);
        break;
      case 'cloud':
        paintScatterCloud(
          raster,
          op[1],
          hzToSpectralRow(op[2], raster.height),
          op[3],
          op[4],
          op[5],
          op[6],
          op[7],
          op[8],
          op[9]
        );
        break;
      case 'stroke':
        paintSpectralStroke(
          raster,
          op[1],
          hzToSpectralRow(op[2], raster.height),
          op[3],
          hzToSpectralRow(op[4], raster.height),
          op[5],
          op[6],
          op[7],
          op[8]
        );
        break;
      case 'spot':
        paintGaussianSpot(
          raster,
          op[1],
          hzToSpectralRow(op[2], raster.height),
          op[3],
          op[4],
          op[5],
          op[6]
        );
        break;
      case 'diamond':
        paintDiamondWash(
          raster,
          op[1],
          hzToSpectralRow(op[2], raster.height),
          op[3],
          op[4],
          op[5],
          op[6]
        );
        break;
      case 'ribbon':
        paintVibratoRibbon(raster, op[1], op[2], op[3], op[4], op[5], op[6], op[7]);
        break;
      case 'spiral': {
        const [, cx, centerHz, turns, steps] = op;
        const cy = hzToSpectralRow(centerHz, raster.height);
        let prevX = cx;
        let prevY = cy;
        for (let i = 1; i <= steps; i += 1) {
          const t = i / steps;
          const angle = t * Math.PI * 2 * turns;
          const nextX = cx + Math.cos(angle) * (10 + t * 84);
          const nextY = cy + Math.sin(angle) * (8 + t * 34);
          paintSpectralStroke(raster, prevX, prevY, nextX, nextY, 0.95, 1.4, 0.2 + t * 0.12, 0.42);
          prevX = nextX;
          prevY = nextY;
        }
        break;
      }
      case 'barcode': {
        const [, seed, guideHz] = op;
        const rng = createSeededLcg(seed);
        for (let x = 16; x < 232; x += 6) {
          const span = 22 + rng() * 170;
          const yStart = 26 + rng() * 42;
          for (let dy = 0; dy < span; dy += 1) {
            stampRasterPixel(raster, x, yStart + dy, 0.22, 0.52);
            stampRasterPixel(raster, x + 1, yStart + dy, 0.15, 0.5);
          }
        }
        const guideY = hzToSpectralRow(guideHz, raster.height);
        paintSpectralStroke(raster, 14, guideY, 230, guideY, 1, 1.2, 0.12, 0.44);
        break;
      }
    }
  }
  return raster;
}

/** Clones a spectral raster grid without sharing Float32Array backing stores. */
export function cloneSpectralRaster(raster: SpectralRasterGrid): SpectralRasterGrid {
  return {
    width: raster.width,
    height: raster.height,
    data: raster.data.slice(),
    grainData: raster.grainData.slice(),
  };
}

/** Synthesizes and enriches the full built-in Spectral Forge stamp catalog (legacy `Wb`). */
export function buildBuiltinSpectralStampCatalog(
  recipes: readonly SpectralStampRecipe[] = BUILTIN_SPECTRAL_STAMP_RECIPES
): BuiltinSpectralStampPreset[] {
  return recipes.map((recipe) => {
    const seed = recipe.legacy
      ? {
          id: recipe.id,
          name: recipe.name,
          description: recipe.description,
          category: recipe.category,
          legacy: true as const,
          stamp: renderSpectralStampRecipe(recipe),
        }
      : {
          id: recipe.id,
          name: recipe.name,
          description: recipe.description,
          category: recipe.category,
          stamp: renderSpectralStampRecipe(recipe),
        };
    const enriched = enrichStampPreset(seed);
    return {
      ...enriched,
      tags: [...enriched.tags],
      recommendedRenderModes: [...enriched.recommendedRenderModes],
      stamp: cloneSpectralRaster(enriched.stamp),
    };
  });
}
