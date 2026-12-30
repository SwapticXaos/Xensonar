// Isolated Room I listening study. The cue and its continuation are prescribed,
// not inferred. No Live Room globals, no control over the user's tuning.
import { Body, initial, sites, modes } from './model';
export type Scale = { label: string; period: number; steps: number[] };
const period3 = 1200 * Math.log2(3);
export const scales: Scale[] = [
  {
    label: '31 EDO · Harmonic Minor',
    period: 1200,
    steps: [0, 5, 8, 13, 18, 21, 28].map((x) => (x * 1200) / 31),
  },
  {
    label: 'Just Intonation · Major',
    period: 1200,
    steps: [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8].map((x) => 1200 * Math.log2(x)),
  },
  {
    label: 'Bohlen-Pierce · 13 EDT',
    period: period3,
    steps: Array.from({ length: 13 }, (_, i) => (i * period3) / 13),
  },
];
export function cents(grid: Scale, n: number) {
  const k = grid.steps.length;
  if (!k || !Number.isInteger(n) || !Number.isFinite(grid.period) || grid.period <= 0)
    throw RangeError('Grid');
  const turns = Math.floor(n / k);
  return grid.steps[n - turns * k] + turns * grid.period;
}
export function project(grid: Scale, anchor: number, direction: number, interval: boolean, root = 220) {
  const pitch = (n: number) => root * 2 ** (cents(grid, n) / 1200);
  const from = pitch(anchor - 2 * direction);
  const center = pitch(anchor);
  const degree = pitch(anchor + 3 * direction);
  // Reference gesture is centred on degree zero of the first grid.
  const ratio = 2 ** (cents(scales[0], 3 * direction) / 1200);
  const target = interval ? center * ratio : degree;
  return { from, center, degree, target, delta: 1200 * Math.log2(target / degree) };
}
export type Response = 'dry' | 'shade' | 'move';
export const approach = 0.28,
  wait = 0.45,
  length = 2.4;
export function study(pitch: ReturnType<typeof project>, mode: Response, depth: number, sr: number) {
  const n = Math.round(sr * length),
    cue = Math.round(sr * approach),
    span = Math.round(sr * wait);
  const { from, center, target } = pitch;
  const body = new Body({ ...initial, decay: 3.8, stiffness: 0 }, sr, [from, center, target]);
  // One common location and gain. Spatial cues cannot reveal the condition.
  body.panL.fill(Math.SQRT1_2);
  body.panR.fill(Math.SQRT1_2);
  const l = new Float32Array(n),
    r = new Float32Array(n);
  body.strike(2, 0.65, false);
  body.run(l, r, 0, cue);
  body.strike(sites + 2, 1, false);
  const gain = Math.max(0, Math.min(1, depth));
  if (mode === 'move') body.anticipate(sites + 2, sites * 2 + 2, span, gain);
  // One extra decay coefficient per existing partial. A partial close to a
  // harmonic of the target keeps its usual decay. No gain or frequency shift.
  if (mode === 'shade' && gain)
    for (let m = 1; m <= modes; m++) {
      const f = m * center,
        harmonic = Math.max(1, Math.round(f / target));
      const distance = 1200 * Math.log2(f / (target * harmonic));
      const match = Math.exp(-0.5 * (distance / 38) ** 2);
      const decay = Math.exp((-gain * (1 - match) * Math.log(8)) / span);
      const k = modes + m - 1;
      body.cos[k] *= decay;
      body.sin[k] *= decay;
    }
  body.run(l, r, cue, cue + span);
  const targetPower = body.re
    .slice(2 * modes, 3 * modes)
    .reduce((sum, x, i) => sum + x * x + body.im[i + 2 * modes] ** 2, 0);
  if (mode === 'shade' && gain)
    for (let i = 0; i < modes; i++) {
      const k = modes + i;
      const radius = Math.hypot(body.cos[i], body.sin[i]);
      body.cos[k] = radius * Math.cos(body.phase[k]);
      body.sin[k] = radius * Math.sin(body.phase[k]);
    }
  body.run(l, r, cue + span, n);
  for (let i = 0; i < n; i++) l[i] *= Math.min(1, (n - 1 - i) / (0.12 * sr));
  return { samples: l, targetPower };
}
