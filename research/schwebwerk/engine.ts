/** The engine itself moved into the app: src/ts/schwebwerk/engine.ts. The experiments run that same code. Here: test material and offline rendering. */
import { BLOCK, Engine, PARTIALS, type Params } from '../../src/ts/schwebwerk/engine';
export * from '../../src/ts/schwebwerk/engine';
const TAU = 2 * Math.PI;
/* ---------- material ---------- */
export const SPECTRA: Record<string, readonly number[]> = {
  Harmonic: Array.from({ length: PARTIALS }, (_, i) => i + 1),
  'Odd only': Array.from({ length: PARTIALS }, (_, i) => 2 * i + 1),
  // Partials n^log2(2.1): the spectrum whose consonant "octave" is 2.1:1.
  'Stretched 2.1': Array.from({ length: PARTIALS }, (_, i) => (i + 1) ** Math.log2(2.1)),
  // Transverse modes of a uniform free bar (Euler-Bernoulli), as in metallophones.
  'Free bar': [1, 2.7565, 5.4039, 8.933, 13.344, 18.638],
};
/** Test recording with partials that are in no table: a struck, slightly irregular plate. */
export function bell(sr: number, seconds = 6, base = 211.3) {
  const ratios = [1, 1.183, 1.506, 2.003, 2.514, 2.662, 3.011, 4.166, 5.433];
  const x = new Float32Array(Math.round(sr * seconds));
  ratios.forEach((r, k) => {
    const a = 0.32 / (1 + 0.35 * k), d = 5.5 / (1 + 0.3 * k), w = (TAU * base * r) / sr;
    for (let i = 0; i < x.length; i++) x[i] += a * Math.min(1, i / (0.004 * sr)) * Math.exp((-3 * i) / sr / d) * Math.sin(w * i + k * 1.7);
  });
  const fade = Math.round(0.05 * sr);
  for (let i = 0; i < fade; i++) x[x.length - 1 - i] *= i / fade;
  return { audio: x, partials: ratios.map((r) => r * base) };
}
export interface Event { at: number; id: number; hz?: number; velocity?: number; set?: Partial<Params> }
export interface Trace { t: number; hz: number[]; heard: number[]; attending: number[]; cents: number[] }
/** Deterministic offline performance. `hz` missing = note off. */
export function perform(events: readonly Event[], seconds: number, sr: number, params: Partial<Params> = {}, outside: Float32Array | null = null, traceEvery = 0.02) {
  const e = new Engine(sr, params);
  e.setOutside(outside);
  const n = Math.round(seconds * sr), L = new Float32Array(n), R = new Float32Array(n), trace: Trace[] = [];
  const todo = [...events].sort((a, b) => a.at - b.at);
  let next = 0;
  for (let i = 0; i < n; i += BLOCK) {
    while (todo.length && todo[0].at * sr <= i) {
      const v = todo.shift()!;
      if (v.set) e.set(v.set); else if (v.hz) e.noteOn(v.id, v.hz, v.velocity); else e.noteOff(v.id);
    }
    e.render(L, R, i, Math.min(n, i + BLOCK));
    if (i / sr >= next) {
      next += traceEvery;
      const vs = e.voices.filter((v) => !v.quiet).sort((a, b) => a.home - b.home);
      trace.push({ t: i / sr, hz: vs.map((v) => v.hz), heard: vs.map((v) => v.heard), attending: vs.map((v) => v.attending), cents: vs.map((v) => v.cents) });
    }
  }
  return { L, R, trace, engine: e };
}
