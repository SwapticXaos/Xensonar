// Motor-conditioned, onset-aligned impulse responses. Each observation is one
// bounded window, with a possible mixture of sources but a single command.
// The learner only receives two actuator gains and a mono sensor trace.
import { Body, initial } from './model';
export type Command = readonly [number, number] | null;
export type Monitor = 'input' | 'adaptive' | 'average' | 'highpass';
export const secondsPerHit = 0.56;
export const command = (x: number): Command => [Math.cos((x * Math.PI) / 2), Math.sin((x * Math.PI) / 2)];
export function magnitude(x: Float32Array) {
  let sum = 0;
  for (const sample of x) sum += sample * sample;
  return Math.sqrt(sum / x.length);
}
export function db(ratio: number) {
  return 20 * Math.log10(Math.max(1e-8, ratio));
}
export class Residual {
  a: Float64Array;
  b: Float64Array;
  average: Float64Array;
  count = 0;
  constructor(
    readonly sr: number,
    readonly rate = 0.55,
  ) {
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1 || !Number.isFinite(sr) || sr < 8000 || sr > 192000)
      throw RangeError('Invalid rate');
    const n = Math.round(sr * secondsPerHit);
    this.a = new Float64Array(n);
    this.b = new Float64Array(n);
    this.average = new Float64Array(n);
  }
  clear() {
    this.a.fill(0);
    this.b.fill(0);
    this.average.fill(0);
    this.count = 0;
  }
  hear(u: Command, input: Float32Array, learn: boolean, depth = 1, align = false) {
    const [a, b] = u ?? [0, 0],
      norm = a * a + b * b;
    if (
      input.length !== this.a.length ||
      !Number.isFinite(norm) ||
      norm > 4 ||
      !(depth >= 0 && depth <= 1) ||
      !input.every(Number.isFinite)
    )
      throw RangeError('Invalid observation');
    // Frozen, offline comparison only. Consult the start of this observation.
    // No access to the delay applied by the stimulus generator.
    const lag = align && !learn && norm > 0 ? this.latency(a, b, input) : 0;
    const adaptive = new Float32Array(input.length),
      average = new Float32Array(input.length),
      highpass = new Float32Array(input.length);
    // Baselines receive precisely the same audio, onsets and learning windows.
    // The global template gets no command identity. The highpass has no memory across hits.
    const pole = Math.exp((-2 * Math.PI * 180) / this.sr);
    let low = 0;
    for (let i = 0; i < input.length; i++) {
      const j = i - lag;
      const y = input[i],
        estimate = j < 0 ? 0 : a * this.a[j] + b * this.b[j],
        error = y - estimate;
      adaptive[i] = y - depth * estimate;
      average[i] = y - depth * this.average[i];
      low += (1 - pole) * (y - low);
      highpass[i] = y - depth * low;
      if (learn) {
        if (norm > 1e-8) {
          const step = (this.rate * error) / norm;
          this.a[i] += a * step;
          this.b[i] += b * step;
        }
        this.average[i] += this.rate * (y - this.average[i]);
      }
    }
    if (learn && norm > 1e-8) this.count++;
    return { input, adaptive, average, highpass, lag };
  }
  private latency(a: number, b: number, x: Float32Array) {
    const n = Math.round(this.sr * 0.012),
      max = Math.round(this.sr * 0.005);
    const ref = new Float64Array(n);
    let power = 0;
    for (let i = 0; i < n; i++) {
      ref[i] = a * this.a[i] + b * this.b[i];
      power += ref[i] ** 2;
    }
    if (power < 1e-10) return 0;
    let best = 0,
      score = 0.8;
    for (let j = 0; j <= max; j++) {
      let dot = 0,
        energy = 0;
      for (let i = 0; i < n; i++) {
        dot += ref[i] * x[i + j];
        energy += x[i + j] ** 2;
      }
      const correlation = dot / Math.sqrt(power * energy + 1e-20);
      if (correlation > score) {
        score = correlation;
        best = j;
      }
    }
    return best;
  }
}
function impact(sr: number, hz: number, site: number, stiffness: number) {
  const n = Math.round(sr * secondsPerHit);
  const x = new Float32Array(n);
  const body = new Body({ ...initial, hz, decay: 1.55, stiffness }, sr);
  body.strike(site, 1, false);
  body.run(x, new Float32Array(n), 0, n);
  for (let i = 0; i < n; i++) x[i] *= Math.min(1, (n - 1 - i) / (0.055 * sr));
  const gain = 0.048 / magnitude(x);
  for (let i = 0; i < n; i++) x[i] *= gain;
  return x;
}
export function materials(sr: number) {
  return {
    a: impact(sr, 164.5, 2, 0.001),
    b: impact(sr, 246, 5, 0.003),
    guest: impact(sr, 164.5 * 2 ** (77.42 / 1200), 2, 0.001),
  };
}
export type Bank = ReturnType<typeof materials>;
export function mix(bank: Bank, position: number, guest = 0) {
  const [a, b] = command(position)!;
  return bank.a.map((v, i) => a * v + b * bank.b[i] + guest * bank.guest[i]);
}
export type Cue = 'a' | 'b' | 'middle' | 'outside' | 'swap' | 'veil' | 'absent';
export const cues: Cue[] = ['a', 'b', 'middle', 'outside', 'swap', 'veil', 'absent'];
export function stimulus(bank: Bank, c: Cue): { u: Command; input: Float32Array } {
  switch (c) {
    case 'outside':
      return { u: null, input: bank.a };
    case 'swap':
      return { u: command(1), input: bank.a };
    case 'veil':
      return { u: command(0), input: mix(bank, 0, 0.32) };
    case 'absent':
      return { u: command(0), input: new Float32Array(bank.a.length) };
    case 'middle':
      return { u: command(0.5), input: mix(bank, 0.5) };
    case 'b':
      return { u: command(1), input: bank.b };
    default:
      return { u: command(0), input: bank.a };
  }
}
export function observe(model: Residual, bank: Bank, c: Cue, learn = false, depth = 1) {
  const { u, input } = stimulus(bank, c);
  return model.hear(u, input, learn, depth);
}
export const training: Cue[] = Array.from({ length: 6 }, () => ['a', 'b'] as Cue[]).flat();
export function teach(model: Residual, bank: Bank) {
  model.clear();
  return training.map((c) => observe(model, bank, c, true));
}
type Hit = ReturnType<typeof observe>;
export function sequence(hits: Hit[], monitor: Monitor, sr: number) {
  const stride = hits[0].input.length + Math.round(sr * 0.1);
  const samples = new Float32Array(stride * hits.length);
  hits.forEach((hit, j) => samples.set(hit[monitor], stride * j));
  return samples;
}
export function blindPair(sr: number, bank: Bank, order: Cue[]) {
  const model = new Residual(sr);
  teach(model, bank);
  const hits = order.map((c) => observe(model, bank, c));
  const pair = [sequence(hits, 'adaptive', sr), sequence(hits, 'average', sr)];
  const rms = pair.map(magnitude);
  let target = 0.065;
  pair.forEach((x, i) => {
    for (const sample of x) if (sample) target = Math.min(target, (0.8 * rms[i]) / Math.abs(sample));
  });
  return pair.map((x, i) => x.map((v) => (v * target) / rms[i]));
}
export const demo: Cue[] = ['a', 'a', 'a', 'a', 'a', 'a', 'veil', 'outside', 'absent'];
export function demoRun(bank: Bank, sr: number) {
  const m = new Residual(sr);
  return demo.map((c, i) => observe(m, bank, c, i < 6));
}
export function delayInput(x: Float32Array, sr: number, ms: number) {
  const n = Math.round((sr * ms) / 1000);
  return x.map((_, i) => x[i - n] ?? 0);
}
