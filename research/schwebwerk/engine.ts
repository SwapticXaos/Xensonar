/**
 * Schwebwerk: polyphony in which a voice controls what it HEARS, not what it emits.
 *
 * Every voice listens to the rest of the sound through narrow channels placed on its
 * own partials. Another sound close to such a partial makes the channel output turn in
 * the complex plane: speed = beat rate, direction = who is higher. The voice moves its
 * own pitch until the beat it hears has the requested rate. No voice is told a ratio,
 * a scale, or the frequency of another voice.
 *
 * DOM-free. The worklet, the tests and the offline renders all run this file.
 */
export const VOICES = 8;
export const PARTIALS = 12;
export const BLOCK = 32;
const POLES = 4;
/** Corner of each listening pole, Hz. */
const CORNER = 26;
/** Second, narrower stage: takes over once the coarse one has a beat below ~10 Hz. */
const FINE = 8;
const TAU = 2 * Math.PI;
/** Below this requested rate (Hz) rest is the only equilibrium; above it, two appear. */
export const SPLIT_HZ = 0.3;

export type Listen = 'all' | 'lowest' | 'outside';
export type Attend = 'strongest' | 'every';
export interface Params {
  /** Requested beat rate in Hz. 0 asks for stillness. */
  beat: number;
  /** Multipliers of `beat` for the 1st, 2nd, 3rd ... voice above the lowest one. */
  pattern: readonly number[];
  /** false = every voice returns to the played pitch: a plain synthesizer, for comparison. */
  ears: boolean;
  /** How fast a voice follows its ear, 0..1. */
  pull: number;
  /** Largest departure from the played pitch, in cents. */
  leash: number;
  /** Capture range around each partial, in cents from the played pitch (beats above 24 Hz are not heard as beats). */
  reach: number;
  /** Lock the PHASE of the beats to the pulse, 0..1. */
  sync: number;
  /** Raise partials that are heard beating, 0..1. */
  focus: number;
  listen: Listen;
  attend: Attend;
  /** Partial frequencies relative to the played pitch. */
  spectrum: readonly number[];
  /** Partial n starts at amplitude (n+1)^-tilt. */
  tilt: number;
  attack: number;
  /** Seconds to -60 dB for the first partial; 0 = sustained. */
  decay: number;
  release: number;
  /** Phase offset between the two output channels, 0..1. */
  width: number;
  /** Level at which the outside recording is audible. The voices hear it regardless. */
  outside: number;
}
export const DEFAULTS: Params = {
  beat: 0, pattern: [1], ears: true, pull: 0.6, leash: 40, reach: 35, sync: 0, focus: 0.3,
  listen: 'all', attend: 'strongest', spectrum: Array.from({ length: PARTIALS }, (_, i) => i + 1),
  tilt: 1, attack: 0.03, decay: 0, release: 0.5, width: 0.6, outside: 0.5,
};
const wrap = (x: number) => x - Math.round(x);
/** Where a voice wants its beat to be, given where the beat is now. The tiny offset
    stops two exactly equal voices from balancing forever on the unstable middle. */
export const wish = (heard: number, rate: number) => rate * Math.tanh((heard + 0.02) / SPLIT_HZ);

export class Voice {
  id = -1;
  home = 0;            // Hz, what the musician asked for
  cents = 0;           // departure the voice has chosen
  gate = false;
  level = 0;           // attack/release envelope
  quiet = true;
  age = 0;
  rate = 0;            // beat rate wanted right now
  ratio = 1;
  attending = -1;      // partial index
  heard = 0;           // signed Hz on that partial
  angle = 0;           // position within that beat, cycles; 0 = swell
  heldLowest = false;
  readonly ring = new Float64Array(PARTIALS);
  readonly lift = new Float64Array(PARTIALS).fill(1);
  readonly amp = new Float64Array(PARTIALS);
  readonly was = new Float64Array(PARTIALS);
  readonly c = new Float64Array(PARTIALS).fill(1);
  readonly s = new Float64Array(PARTIALS);
  readonly dc = new Float64Array(PARTIALS);
  readonly ds = new Float64Array(PARTIALS);
  readonly ax = new Float64Array(PARTIALS);
  readonly ay = new Float64Array(PARTIALS);
  readonly px = new Float64Array(PARTIALS * POLES);
  readonly py = new Float64Array(PARTIALS * POLES);
  readonly fx = new Float64Array(PARTIALS * 2);
  readonly fy = new Float64Array(PARTIALS * 2);
  readonly fturn = new Float64Array(PARTIALS);
  readonly fpower = new Float64Array(PARTIALS);
  readonly turn = new Float64Array(PARTIALS);
  readonly power = new Float64Array(PARTIALS);
  readonly wide = new Float64Array(PARTIALS);
  readonly beat = new Float64Array(PARTIALS);
  readonly other = new Float64Array(PARTIALS);
  readonly thL = new Float64Array(2);
  readonly thR = new Float64Array(2);
  get hz() { return this.home * 2 ** (this.cents / 1200); }
}

export class Engine {
  readonly voices = Array.from({ length: VOICES }, () => new Voice());
  params: Params;
  /** Beat clock in cycles of `params.beat`. */
  pulse = 0;
  private outside: Float32Array | null = null;
  private outsideAt = 0;
  private n = 0;
  private limiter = 1;
  private readonly own = new Float64Array(VOICES);
  private readonly pole: number;
  private readonly fine: number;
  private readonly smooth: number;
  private readonly dt: number;
  /** Delay of the listening channel, seconds. Compensated in the phase lock. */
  readonly lag: number;

  constructor(readonly sr: number, params: Partial<Params> = {}) {
    this.params = { ...DEFAULTS, ...params };
    this.dt = BLOCK / sr;
    const tc = 1 / (TAU * CORNER);
    this.pole = 1 - Math.exp(-this.dt / tc);
    this.fine = 1 - Math.exp(-this.dt * TAU * FINE);
    this.smooth = 1 - Math.exp(-this.dt / 0.07);
    this.lag = POLES * tc;
  }
  set(p: Partial<Params>) { this.params = { ...this.params, ...p }; }
  /** A looped mono recording the voices can hear. Nobody analyses it beforehand. */
  setOutside(x: Float32Array | null) { this.outside = x && x.length ? x : null; this.outsideAt = 0; }
  get hasOutside() { return this.outside !== null; }

  noteOn(id: number, hz: number, velocity = 0.8) {
    if (!(hz > 15 && hz < this.sr * 0.4)) return;
    let v = this.voices.find((x) => x.id === id && !x.quiet)
      ?? this.voices.find((x) => x.quiet)
      ?? [...this.voices].sort((a, b) => Number(a.gate) - Number(b.gate) || a.level - b.level || b.age - a.age)[0];
    v.id = id; v.home = hz; v.gate = true; v.age = 0; v.attending = -1; v.heard = 0; v.cents = 0;
    if (v.quiet) {
      v.level = 0; v.was.fill(0); v.lift.fill(1);
      // Golden-angle start phases keep the crest factor of a chord low.
      for (let p = 0; p < PARTIALS; p++) { const a = 2.399963 * (p + 1) * (p + 2); v.c[p] = Math.cos(a); v.s[p] = Math.sin(a); }
    }
    v.quiet = false;
    v.px.fill(0); v.py.fill(0); v.fx.fill(0); v.fy.fill(0); v.fturn.fill(0); v.fpower.fill(0); v.turn.fill(0); v.power.fill(0); v.wide.fill(0); v.beat.fill(0); v.other.fill(0); v.ax.fill(0); v.ay.fill(0);
    const sp = this.params.spectrum;
    for (let p = 0; p < PARTIALS; p++) v.ring[p] = p < sp.length ? velocity * (p + 1) ** -this.params.tilt : 0;
    this.n = 0;
  }
  noteOff(id: number) { for (const v of this.voices) if (v.id === id) v.gate = false; }
  /** Moves the played pitch without a new attack. */
  bend(id: number, hz: number) { for (const v of this.voices) if (v.id === id && v.gate && hz > 15) v.home = hz; }
  allOff() { for (const v of this.voices) v.gate = false; }

  private control() {
    const { params: q, dt } = this;
    this.pulse += q.beat * dt;
    const live = this.voices.filter((v) => !v.quiet).sort((a, b) => a.home - b.home);
    // The lowest note is the musician's fixed point, unless the reference is a recording.
    const fixed = q.listen === 'outside' ? null : live.find((v) => v.gate) ?? live[0];
    let rank = 0;
    for (const v of live) {
      v.heldLowest = v === fixed;
      v.ratio = v === fixed ? 1 : q.pattern[rank++ % q.pattern.length] ?? 1;
      v.rate = q.beat * v.ratio;
      v.age += dt;
      const f = v.hz;
      let best = -1, bestW = 0, sum = 0, push = 0;
      for (let p = 0; p < PARTIALS; p++) {
        const r = q.spectrum[p] ?? 0, fp = f * r;
        // Listen: four gentle low-pass poles behind the demodulator.
        let x = v.ax[p] / BLOCK, y = v.ay[p] / BLOCK;
        v.ax[p] = v.ay[p] = 0;
        const o = p * POLES, lx = v.px[o + 3], ly = v.py[o + 3];
        for (let k = 0; k < POLES; k++) {
          x = v.px[o + k] += this.pole * (x - v.px[o + k]);
          y = v.py[o + k] += this.pole * (y - v.py[o + k]);
        }
        const mx = v.px[o + 1], my = v.py[o + 1];
        v.wide[p] += this.smooth * (mx * mx + my * my - v.wide[p]);
        v.turn[p] += this.smooth * (y * lx - x * ly - v.turn[p]);
        v.power[p] += this.smooth * (x * x + y * y - v.power[p]);
        const other = 2 * Math.sqrt(v.power[p]);
        v.other[p] = other;
        const coarse = v.power[p] > 1e-12 ? v.turn[p] / v.power[p] / (TAU * dt) : 0;
        const g = p * 2, gx = v.fx[g + 1], gy = v.fy[g + 1];
        let a = x, b = y;
        for (let k = 0; k < 2; k++) { a = v.fx[g + k] += this.fine * (a - v.fx[g + k]); b = v.fy[g + k] += this.fine * (b - v.fy[g + k]); }
        v.fturn[p] += this.smooth * (b * gx - a * gy - v.fturn[p]);
        v.fpower[p] += this.smooth * (a * a + b * b - v.fpower[p]);
        const near = Math.max(0, Math.min(1, (13 - Math.abs(coarse)) / 4));
        const beat = v.fpower[p] > 1e-13 ? coarse + near * (v.fturn[p] / v.fpower[p] / (TAU * dt) - coarse) : coarse;
        v.beat[p] = beat;
        const mine = v.amp[p];
        // Reach counts from the PLAYED pitch. Measured from where the voice is now, a target
        // that was too far away would come into reach as soon as the voice leaned towards it.
        const away = (beat + (f - v.home) * r) / (v.home * r * (2 ** (q.reach / 1200) - 1) + 1e-9);
        const inside = Math.max(0, 1 - away ** 6) * Math.max(0, 1 - (beat / 24) ** 4);
        // Would a single tone at that rate explain the energy two poles earlier? If not, this
        // is leakage from a neighbour outside the channel, and the ear must not follow it.
        const clear = (v.power[p] * (1 + (coarse / CORNER) ** 2) ** 2) / (v.wide[p] + 1e-15);
        const trust = Math.max(0, Math.min(1, (clear - 0.45) / 0.3));
        const heard = r > 0 && other > 6e-4 && mine > 6e-5 && v.age > 3 * this.lag ? inside * trust : 0;
        const want = 1 + 3 * q.focus * heard * Math.min(1, other / (mine + 1e-9));
        v.lift[p] += (1 - Math.exp(-dt / 0.12)) * (want - v.lift[p]);
        if (!heard) continue;
        // Audible depth of a beat between amplitudes a and b goes with their product.
        const w = heard * mine * other * (p === v.attending ? 1.6 : 1);
        const e = (beat - this.target(v, p)) / r;
        sum += w; push += w * e;
        if (w > bestW) { bestW = w; best = p; }
      }
      v.attending = best;
      v.heard = best < 0 ? 0 : v.beat[best];
      if (best >= 0) v.angle = this.phase(v, best);
      if (v === fixed || !q.ears || q.pull <= 0) v.cents *= Math.exp(-dt / 0.2);
      else if (best < 0) {
        // Another voice stopped: go home. A recording fades by nature: keep what was found.
        if (q.listen !== 'outside') v.cents *= Math.exp(-dt / 1.2);
      }
      else {
        const e = q.attend === 'every' ? push / sum : (v.beat[best] - this.target(v, best)) / q.spectrum[best];
        const speed = 7 * q.pull * q.pull;
        const step = (1200 / Math.LN2) * (e / f) * speed * dt;
        const cap = 400 * dt; // no faster than 400 cents per second
        v.cents += Math.max(-cap, Math.min(cap, step));
      }
      v.cents = Math.max(-q.leash, Math.min(q.leash, v.cents));

      // Emit
      v.level += (1 - Math.exp(-dt / (v.gate ? Math.max(0.002, q.attack) / 3 : q.release / 4))) * ((v.gate ? 1 : 0) - v.level);
      let loud = 0;
      const now = v.hz;
      for (let p = 0; p < PARTIALS; p++) {
        const r = q.spectrum[p] ?? 0, fp = now * r;
        if (q.decay > 0) v.ring[p] *= Math.exp((-6.9078 * dt * (1 + 0.22 * p)) / q.decay);
        v.was[p] = v.amp[p];
        v.amp[p] = r > 0 ? v.ring[p] * v.level * v.lift[p] * Math.max(0, Math.min(1, (0.45 * this.sr - fp) / (0.05 * this.sr))) : 0;
        loud += v.amp[p];
        const w = (TAU * fp) / this.sr;
        v.dc[p] = Math.cos(w); v.ds[p] = Math.sin(w);
        const m = 1.5 - 0.5 * (v.c[p] ** 2 + v.s[p] ** 2); // keep the rotor on the unit circle
        v.c[p] *= m; v.s[p] *= m;
      }
      const th = v === fixed ? 0 : (Math.PI / 4) * q.width;
      v.thL[0] = Math.cos(th); v.thL[1] = Math.sin(th);
      v.thR[0] = Math.cos(th); v.thR[1] = -Math.sin(th);
      if (loud < 1e-5 && v.age > 0.1) { v.quiet = true; v.gate = false; v.amp.fill(0); v.was.fill(0); }
    }
  }
  private phase(v: Voice, p: number) {
    const o = p * POLES + 3;
    return wrap(Math.atan2(v.py[o], v.px[o]) / TAU + v.beat[p] * this.lag);
  }
  /** Requested signed beat for partial p, bent slightly while the phase lock catches up. */
  private target(v: Voice, p: number) {
    const heard = v.beat[p], want = wish(heard, v.rate);
    const s = this.params.sync;
    if (s <= 0 || v.rate <= SPLIT_HZ || Math.abs(Math.abs(heard) - v.rate) > 0.8 * v.rate + 0.4) return want;
    return want + s * 1.4 * wrap(Math.sign(heard) * this.pulse * v.ratio - this.phase(v, p));
  }

  render(L: Float32Array, R: Float32Array, from = 0, to = L.length) {
    const { voices, own, params: q } = this;
    let low = -1;
    for (let i = from; i < to; i++) {
      if (this.n <= 0) { this.control(); this.n = BLOCK; low = -1; }
      if (low < 0) { low = voices.findIndex((v) => v.heldLowest && !v.quiet); if (low < 0) low = VOICES; }
      const mix = 1 - (this.n - 1) / BLOCK;
      this.n--;
      let l = 0, r = 0, sum = 0;
      for (let k = 0; k < VOICES; k++) {
        const v = voices[k];
        own[k] = 0;
        if (v.quiet) continue;
        let x = 0, y = 0;
        for (let p = 0; p < PARTIALS; p++) {
          const c = v.c[p] * v.dc[p] - v.s[p] * v.ds[p], s = v.c[p] * v.ds[p] + v.s[p] * v.dc[p];
          v.c[p] = c; v.s[p] = s;
          const a = v.was[p] + (v.amp[p] - v.was[p]) * mix;
          x += a * c; y += a * s;
        }
        own[k] = x; sum += x;
        l += x * v.thL[0] - y * v.thL[1];
        r += x * v.thR[0] - y * v.thR[1];
      }
      let ext = 0;
      if (this.outside) { ext = this.outside[this.outsideAt]; if (++this.outsideAt >= this.outside.length) this.outsideAt = 0; }
      for (let k = 0; k < VOICES; k++) {
        const v = voices[k];
        if (v.quiet) continue;
        const x = q.listen === 'outside' ? ext : q.listen === 'lowest' ? (k === low || low === VOICES ? 0 : own[low]) : sum - own[k] + ext;
        for (let p = 0; p < PARTIALS; p++) { v.ax[p] += x * v.c[p]; v.ay[p] -= x * v.s[p]; }
      }
      l = (l + ext * q.outside) * 0.16; r = (r + ext * q.outside) * 0.16;
      // Peak limiter without waveshaping: distortion would add beats nobody asked for.
      const peak = Math.max(Math.abs(l), Math.abs(r)) * this.limiter;
      if (peak > 0.89) this.limiter *= 0.89 / peak; else this.limiter += (1 - this.limiter) * 2e-5;
      L[i] = l * this.limiter; R[i] = r * this.limiter;
    }
  }
}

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
