import { Exchange } from './exchange';
import { Memory, type Imprint } from './memory';
// Afferent — the two clocks are independent. Graph state changes only at ticks.
// The instrument equations and all constants are design choices, not animal data.
export const lanes = 8,
  sites = 13,
  cells = lanes * sites,
  modes = 9;
export type Condition =
  | 'network'
  | 'isolate'
  | 'direct'
  | 'shuffle'
  | 'open'
  | 'fixed'
  | 'replay'
  | 'still'
  | 'single'
  | 'forget';
export type Params = {
  hz: number;
  step: number;
  hold: number;
  link: number;
  decay: number;
  stiffness: number;
  sense: number;
  memory: number;
  follow: number;
  flux: number;
  resonanceOnly: boolean;
};
export const initial: Params = {
  hz: 98,
  step: 46,
  hold: 6,
  link: 0.62,
  decay: 1.75,
  stiffness: 0.0016,
  sense: 0.48,
  memory: 0,
  follow: 0,
  flux: 0,
  resonanceOnly: false,
};
export type Touch = { time: number; cell: number; force: number; goal?: number };
export const ratios = [1, 3 / 2, 9 / 8, 7 / 4, 4 / 3, 2, 5 / 4, 9 / 4];
export const permutation = [7, 2, 10, 5, 0, 9, 3, 12, 6, 1, 11, 4, 8];
export function shape(site: number, m: number) {
  return Math.sin((Math.PI * m * (site + 0.5)) / sites);
}
export function duration(p: Params, sr: number) {
  return Math.round((p.step * sr) / 1000);
}
export class Field {
  left = new Uint8Array(cells);
  fire = new Float64Array(cells);
  pending = new Float64Array(cells);
  total = 0;
  touch(cell: number, force: number) {
    this.pending[cell] = Math.max(this.pending[cell], force);
  }
  advance(p: Params, mode: Condition, load: Float64Array) {
    // Simultaneous update. Max (rather than sum) avoids amplitude growth at collisions.
    for (let i = 0; i < cells; i++) {
      const j = i % sites,
        a = this.fire[i];
      if (!a || mode === 'direct') continue;
      const travel = 0.75 * a + 0.232;
      if (j > 0) this.touch(i - 1, travel);
      if (j < sites - 1) this.touch(i + 1, travel);
      if (j === 0 && mode !== 'isolate') this.touch((i + sites) % cells, p.link * (0.8 + 0.2 * a));
    }
    for (let i = 0; i < cells; i++) {
      const drive = this.pending[i];
      const threshold = 0.5 + (mode === 'open' ? 0 : p.sense * load[i]);
      const fires = !this.left[i] && drive >= threshold;
      this.fire[i] = fires ? drive : 0;
      if (fires) {
        this.total++;
        this.left[i] = p.hold;
      } else if (this.left[i]) this.left[i]--;
      this.pending[i] = 0;
    }
  }
}

export class Body {
  exchange = new Exchange(modes);
  phase = new Float64Array(lanes * modes);
  anticipate(from: number, to: number, samples: number, depth: number) {
    this.exchange.start(from, to, sites, samples, depth, this.phase, this.phi, this.gain);
  }
  re = new Float64Array(lanes * modes);
  im = new Float64Array(lanes * modes);
  cos = new Float64Array(lanes * modes);
  sin = new Float64Array(lanes * modes);
  gain = new Float64Array(lanes * modes);
  pickup = new Float64Array(modes);
  phi = new Float64Array(sites * modes);
  panL = new Float64Array(lanes);
  panR = new Float64Array(lanes);
  load = new Float64Array(cells);
  constructor(p: Params, sr: number, frequencies?: readonly number[]) {
    for (let j = 0; j < sites; j++)
      for (let m = 1; m <= modes; m++) this.phi[j * modes + m - 1] = shape(j, m);
    for (let a = 0; a < lanes; a++) {
      const pan = 0.5 + 0.4 * Math.sin((a * 2 * Math.PI) / lanes - 1.1);
      this.panL[a] = Math.sqrt(1 - pan);
      this.panR[a] = Math.sqrt(pan);
      for (let m = 1; m <= modes; m++) {
        const f =
          (frequencies?.[a] ?? p.hz * ratios[a]) *
          m *
          Math.sqrt((1 + p.stiffness * m * m) / (1 + p.stiffness));
        const w = (2 * Math.PI * f) / sr,
          k = a * modes + m - 1;
        const r = Math.exp((-Math.log(1000) * (1 + 0.083 * m * m)) / (p.decay * sr));
        this.phase[k] = w;
        this.cos[k] = r * Math.cos(w);
        this.sin[k] = r * Math.sin(w);
        this.gain[k] = Math.max(0, Math.min(1, (0.45 - f / sr) / 0.06)) / Math.sqrt(m);
        this.pickup[m - 1] = Math.sin(Math.PI * 0.237 * m);
      }
    }
  }
  strike(i: number, v: number, shuffle: boolean) {
    const j = i % sites,
      idx = Math.floor(i / sites) * modes;
    const pos = shuffle ? permutation[j] : j;
    for (let m = 0; m < modes; m++) this.re[idx + m] += v * this.gain[idx + m] * this.phi[pos * modes + m];
  }
  // Estimate local vibration from modal quadratures. Positive energy can only inhibit.
  sampleLoad() {
    for (let i = 0; i < cells; i++) {
      const idx = Math.floor(i / sites) * modes;
      let energy = 0;
      for (let m = 0; m < modes; m++) {
        const k = idx + m;
        energy += this.phi[(i % sites) * modes + m] ** 2 * (this.re[k] ** 2 + this.im[k] ** 2);
      }
      this.load[i] = energy / (1 + energy);
    }
  }
  run(l: Float32Array, r: Float32Array, from: number, to: number) {
    for (let n = from; n < to; n++) {
      if (this.exchange.remaining) this.exchange.advance(this.re, this.im);
      let left = 0,
        right = 0;
      for (let a = 0; a < lanes; a++) {
        let sound = 0;
        for (let m = 0; m < modes; m++) {
          const k = a * modes + m,
            x = this.re[k],
            y = this.im[k];
          this.re[k] = x * this.cos[k] - y * this.sin[k];
          this.im[k] = x * this.sin[k] + y * this.cos[k];
          sound += this.im[k] * this.pickup[m];
        }
        left += sound * this.panL[a];
        right += sound * this.panR[a];
      }
      l[n] = left * 0.0625;
      r[n] = right * 0.0625;
    }
  }
}

// In the permutation control the reference body drives the sensors, while a
// separate readout replays precisely those strikes with permuted positions.
export class Instrument {
  field = new Field();
  memory?: Memory;
  observeContact?: (tick: number, cell: number) => void;
  contact(cell: number, v: number) {
    this.observeContact?.(this.tick, cell);
    this.memory?.contact(cell);
    this.field.touch(cell, v);
  }
  body: Body;
  output: Body;
  hop: number;
  remain = 0;
  tick = 0;
  plan = new Map<number, Touch[]>();
  p: Params;
  mode: Condition;
  constructor(p: Params, sr: number, mode: Condition, events: Touch[], seed?: Imprint) {
    this.p = p;
    if (p.memory && mode !== 'forget')
      this.memory = new Memory(sites, cells, Math.round(750 / p.step), mode !== 'single', p.follow, seed);
    this.mode = mode;
    this.hop = duration(p, sr);
    this.body = new Body(p, sr);
    this.output = mode === 'shuffle' || mode === 'replay' ? new Body(p, sr) : this.body;
    for (const event of events) {
      const n = Math.round((event.time * sr) / this.hop);
      if (!this.plan.has(n)) this.plan.set(n, []);
      this.plan.get(n)!.push(event);
    }
  }
  step() {
    if (this.mode !== 'open') this.body.sampleLoad();
    this.plan.get(this.tick)?.forEach((e) => {
      let cell = e.cell;
      if (e.goal !== undefined) {
        // The request specifies direction, not a lane sequence. Local unavailability
        // can redirect a request. Sensor touches bypass the allocator entirely.
        let best = -Infinity;
        for (let a = 0; a < lanes; a++) {
          const i = a * sites + (e.cell % sites);
          const busy = this.field.left[i] || this.field.pending[i] ? 3 : this.body.load[i] * this.p.sense;
          const score = Math.cos(2 * Math.PI * (a / lanes - e.goal)) - (this.mode === 'fixed' ? 0 : busy);
          if (score > best) {
            best = score;
            cell = i;
          }
        }
      }
      this.contact(cell, e.force);
    });
    this.memory?.prepare(this.tick, this.field, this.p.resonanceOnly);
    this.field.advance(this.p, this.mode, this.body.load);
    for (let i = 0; i < cells; i++) {
      const v = this.field.fire[i];
      if (!v) continue;
      this.body.strike(i, v, false);
      if (this.output !== this.body) this.output.strike(i, v, this.mode === 'shuffle');
    }
    this.memory?.finish(this.tick, this.field, this.p.memory);
    const mem = this.memory;
    if (mem && mem.proposal >= 0 && this.p.flux && this.mode !== 'still') {
      const to = mem.proposal,
        from = mem.from[to],
        samples = (mem.due[to] - this.tick) * this.hop;
      const depth = this.p.flux * mem.strength[to];
      this.body.anticipate(from, to, samples, depth);
      if (this.body !== this.output) this.output.anticipate(from, to, samples, depth);
    }
    this.tick++;
  }
  run(l: Float32Array, r: Float32Array, onTick?: () => void) {
    let i = 0;
    while (i < l.length) {
      if (!this.remain) {
        this.step();
        onTick?.();
        this.remain = this.hop;
      }
      const end = Math.min(l.length, i + this.remain);
      this.body.run(l, r, i, end);
      if (this.output !== this.body) this.output.run(l, r, i, end);
      this.remain -= end - i;
      i = end;
    }
  }
}
