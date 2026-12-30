/** Short example phrases. Pitches are written in steps of the scene's own tuning. */
import { SPECTRA, type Event, type Params } from './engine';
export interface Tuning { name: string; steps: number; period: number }
export const TUNINGS: Tuning[] = [
  { name: '12 equal', steps: 12, period: 2 }, { name: '19 equal', steps: 19, period: 2 }, { name: '31 equal', steps: 31, period: 2 },
  { name: '5 equal', steps: 5, period: 2 }, { name: '7 equal', steps: 7, period: 2 }, { name: 'Bohlen–Pierce', steps: 13, period: 3 }, { name: 'No steps', steps: 0, period: 2 },
];
export interface Scene { name: string; hint: string; tuning: number; spectrum: string; bell?: boolean; params: Partial<Params>; events: Event[]; length: number }
export const BASE = 110;
const at = (s: number, n = 12, p = 2) => BASE * p ** (s / n);
/** Chords held for `each` seconds; their upper notes arrive one after another. */
function chords(list: number[][], each: number, steps = 12, period = 2, spread = 0.05): Event[] {
  return list.flatMap((c, i) => c.flatMap((s, k) => [
    { at: i * each + k * spread, id: 1000 + i * 10 + k, hz: at(s, steps, period), velocity: 0.75 },
    { at: (i + 1) * each - 0.25, id: 1000 + i * 10 + k },
  ]));
}
const base: Partial<Params> = { beat: 0, pattern: [1], pull: 0.6, leash: 40, reach: 35, sync: 0, focus: 0.3, listen: 'all', attend: 'strongest', tilt: 1, attack: 0.05, decay: 0, release: 0.6, width: 0.6, outside: 0.6 };
const progression = [[0, 7, 10, 15], [-4, 8, 15, 19], [3, 10, 15, 19], [-2, 10, 14, 17]];
export const SCENES: Scene[] = [
  {
    name: 'Coming to rest', tuning: 0, spectrum: 'Harmonic', length: 16,
    hint: 'Each chord starts in 12 equal. After 1.4 seconds the ears open and the shimmer stops by itself.',
    params: { ...base, tilt: 0.85 },
    events: [...chords(progression, 4), ...progression.flatMap((_, i) => [{ at: i * 4, id: 0, set: { pull: 0 } }, { at: i * 4 + 1.4, id: 0, set: { pull: 0.6 } }])],
  },
  {
    name: 'Chord as rhythm', tuning: 0, spectrum: 'Harmonic', length: 32,
    hint: 'Nothing is struck. The third swells twice and the fifth three times per second because of where they chose to sit.',
    params: { ...base, beat: 1, pattern: [2, 3], sync: 1, focus: 1, listen: 'lowest', tilt: 0.7, attack: 0.4, release: 1.2 },
    events: chords([[0, 16, 19], [-4, 12, 15], [3, 19, 22], [-2, 14, 17]], 8),
  },
  {
    name: 'Breathing pairs', tuning: 3, spectrum: 'Free bar', length: 10.8,
    hint: 'Every note is played by two voices. After about half a second each pair breathes six times per second, low or high.',
    params: { ...base, beat: 6, pull: 0.65, tilt: 0.9, attack: 0.004, decay: 4, release: 0.5, focus: 0.2 },
    events: [0, 2, 3, 5, 8, 7, 5, 3, 10, 8, 7, 3].flatMap((s, i) => [0, 1].flatMap((k) => [
      { at: i * 0.9, id: 2000 + i * 2 + k, hz: at(s + 5, 5) * (k ? 1.004 : 1), velocity: 0.7 }, { at: i * 0.9 + 1.5, id: 2000 + i * 2 + k }])),
  },
  {
    name: 'Tune to the bell', tuning: 0, spectrum: 'Harmonic', bell: true, length: 12,
    hint: 'A bell whose partials are in no table. The voices find them by ear, then keep two beats per second away.',
    params: { ...base, listen: 'outside', pull: 0.7, leash: 60, reach: 55, outside: 0.9, tilt: 1.2, attack: 0.25, release: 1 },
    events: [{ at: 0, id: 0, set: { beat: 0 } }, ...[[11.3, 0], [14.3, 0.2], [17, 0.4], [23.3, 0.6]].flatMap(([s, d], k) => [{ at: d, id: 3000 + k, hz: at(s), velocity: 0.55 }, { at: 11.4, id: 3000 + k }]), { at: 6, id: 0, set: { beat: 2 } }],
  },
  {
    name: 'Stretched world', tuning: 0, spectrum: 'Stretched 2.1', length: 12,
    hint: 'The partials are stretched, so the resting octave is too: about 1284 cents, found by ear.',
    params: { ...base, leash: 100, reach: 90, tilt: 1.1, attack: 0.02, decay: 6 },
    events: chords([[0, 12], [5, 17], [3, 15], [-2, 10]], 3),
  },
];
export { SPECTRA };
