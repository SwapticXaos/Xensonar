/**
 * Curated Musical Palettes & Built-in Expressive Demo Phrases for Critical Resonance
 */

import type { HopfFieldParams } from './hopfField';
import type { TuningId } from './tunings';

export interface MusicalPalette {
  readonly id: string;
  readonly name: string;
  readonly subtitle: string;
  readonly accent: string;
  readonly tuning: TuningId;
  readonly rootHz: number;
  readonly minHz: number;
  readonly maxHz: number;
  readonly snap: number;
  readonly residualBalance: number;
  readonly hopf: HopfFieldParams;
  /** Demo phrase: [timeSec, ratioOrSemitoneMul, velocity, brightness, optional withholdFlag] */
  readonly demoNotes: readonly {
    readonly timeSec: number;
    readonly ratio: number;
    readonly force: number;
    readonly brightness: number;
    readonly withhold?: boolean;
  }[];
}

export const MUSICAL_PALETTES: readonly MusicalPalette[] = Object.freeze([
  {
    id: 'bronze-gong',
    name: 'Bronze-Gong',
    subtitle: '7-Limit JI · Konsonanz-Lock & Rauheits-Schwebung',
    accent: '#e8a856',
    tuning: 'ji7',
    rootHz: 98,
    minHz: 73.5,
    maxHz: 588,
    snap: 0.85,
    residualBalance: 0.14,
    hopf: {
      agency: 0.62,
      coupling: 0.74,
      stiffness: 0.28,
      decaySec: 3.4,
      brightness: 0.56,
      spread: 0.76,
      nonlinear: true,
    },
    demoNotes: [
      { timeSec: 0.05, ratio: 1, force: 0.92, brightness: 0.45 },
      { timeSec: 0.48, ratio: 3 / 2, force: 0.82, brightness: 0.58 },
      { timeSec: 0.94, ratio: 7 / 4, force: 0.86, brightness: 0.7 },
      { timeSec: 1.55, ratio: 9 / 8, force: 0.78, brightness: 0.78 }, // creates rich roughness against 1/1 & 7/4!
      { timeSec: 2.25, ratio: 5 / 4, force: 0.85, brightness: 0.52 },
      { timeSec: 2.9, ratio: 3 / 2, force: 0.9, brightness: 0.62 },
      { timeSec: 3.55, ratio: 2, force: 0.8, brightness: 0.72 },
      { timeSec: 4.3, ratio: 7 / 4, force: 0.7, brightness: 0.65, withhold: true }, // Ghost pause!
    ],
  },
  {
    id: 'glass-31',
    name: 'Glasharmonika',
    subtitle: '31-EDO · Feine Terzen & aktive Cochlea-Blüte',
    accent: '#63d2ff',
    tuning: 'edo31',
    rootHz: 146.83,
    minHz: 110,
    maxHz: 880,
    snap: 0.72,
    residualBalance: 0.12,
    hopf: {
      agency: 0.68,
      coupling: 0.6,
      stiffness: 0.08,
      decaySec: 2.9,
      brightness: 0.66,
      spread: 0.8,
      nonlinear: true,
    },
    demoNotes: [
      { timeSec: 0.05, ratio: 1, force: 0.82, brightness: 0.55 },
      { timeSec: 0.42, ratio: Math.pow(2, 10 / 31), force: 0.78, brightness: 0.64 },
      { timeSec: 0.82, ratio: Math.pow(2, 18 / 31), force: 0.85, brightness: 0.72 },
      { timeSec: 1.32, ratio: Math.pow(2, 25 / 31), force: 0.8, brightness: 0.78 },
      { timeSec: 1.88, ratio: Math.pow(2, 18 / 31), force: 0.74, brightness: 0.6 },
      { timeSec: 2.38, ratio: Math.pow(2, 10 / 31), force: 0.76, brightness: 0.55 },
      { timeSec: 2.92, ratio: Math.pow(2, 31 / 31), force: 0.88, brightness: 0.82 },
    ],
  },
  {
    id: 'tritave-wire',
    name: 'Tritave-Draht',
    subtitle: 'Bohlen–Pierce 3:1 · Ungerade Obertonwelt',
    accent: '#c084fc',
    tuning: 'bp13',
    rootHz: 110,
    minHz: 82,
    maxHz: 740,
    snap: 0.88,
    residualBalance: 0.2,
    hopf: {
      agency: 0.71,
      coupling: 0.68,
      stiffness: 0.42,
      decaySec: 2.7,
      brightness: 0.64,
      spread: 0.74,
      nonlinear: true,
    },
    demoNotes: [
      { timeSec: 0.05, ratio: 1, force: 0.9, brightness: 0.5 },
      { timeSec: 0.5, ratio: Math.pow(3, 4 / 13), force: 0.82, brightness: 0.62 },
      { timeSec: 0.98, ratio: Math.pow(3, 7 / 13), force: 0.88, brightness: 0.7 },
      { timeSec: 1.52, ratio: Math.pow(3, 10 / 13), force: 0.84, brightness: 0.76 },
      { timeSec: 2.15, ratio: 3, force: 0.86, brightness: 0.68 },
      { timeSec: 2.85, ratio: Math.pow(3, 7 / 13), force: 0.75, brightness: 0.54 },
    ],
  },
  {
    id: 'bowed-plate',
    name: 'Streichplatte',
    subtitle: '19-EDO · Superkritische Hopf-Stimme & Multiphonics',
    accent: '#fb7185',
    tuning: 'edo19',
    rootHz: 123.47,
    minHz: 92,
    maxHz: 740,
    snap: 0.45,
    residualBalance: 0.18,
    hopf: {
      agency: 0.84,
      coupling: 0.82,
      stiffness: 0.52,
      decaySec: 3.6,
      brightness: 0.62,
      spread: 0.84,
      nonlinear: true,
    },
    demoNotes: [
      { timeSec: 0.05, ratio: 1, force: 0.84, brightness: 0.42 },
      { timeSec: 0.62, ratio: Math.pow(2, 11 / 19), force: 0.8, brightness: 0.58 },
      { timeSec: 1.28, ratio: Math.pow(2, 12 / 19), force: 0.76, brightness: 0.74 }, // deliberate 19-EDO comma tension!
      { timeSec: 2.05, ratio: Math.pow(2, 17 / 19), force: 0.82, brightness: 0.68 },
      { timeSec: 2.85, ratio: 2, force: 0.78, brightness: 0.52 },
      { timeSec: 3.45, ratio: Math.pow(2, 11 / 19), force: 0.7, brightness: 0.46 },
    ],
  },
  {
    id: 'ghost-mirror',
    name: 'Geisterspiegel',
    subtitle: '7-Limit JI · Spektrales Efferenz-Nachbild',
    accent: '#5eead4',
    tuning: 'ji7',
    rootHz: 130.81,
    minHz: 98,
    maxHz: 784,
    snap: 0.85,
    residualBalance: 0.76,
    hopf: {
      agency: 0.66,
      coupling: 0.6,
      stiffness: 0.16,
      decaySec: 2.3,
      brightness: 0.6,
      spread: 0.78,
      nonlinear: true,
    },
    demoNotes: [
      // Phrase 1 (learns expectation)
      { timeSec: 0.05, ratio: 1, force: 0.9, brightness: 0.55 },
      { timeSec: 0.38, ratio: 5 / 4, force: 0.85, brightness: 0.62 },
      { timeSec: 0.71, ratio: 3 / 2, force: 0.88, brightness: 0.7 },
      // Phrase 2 (reinforces expectation)
      { timeSec: 1.25, ratio: 1, force: 0.9, brightness: 0.55 },
      { timeSec: 1.58, ratio: 5 / 4, force: 0.85, brightness: 0.62 },
      { timeSec: 1.91, ratio: 3 / 2, force: 0.88, brightness: 0.7 },
      // Phrase 3 (withholds 3/2 -> Ghost Afterimage blooms in the silence, then novel 7/4 enters!)
      { timeSec: 2.55, ratio: 1, force: 0.9, brightness: 0.55 },
      { timeSec: 2.88, ratio: 5 / 4, force: 0.85, brightness: 0.62 },
      { timeSec: 3.21, ratio: 3 / 2, force: 0, brightness: 0.7, withhold: true },
      { timeSec: 3.85, ratio: 7 / 4, force: 0.92, brightness: 0.84 },
    ],
  },
]);
