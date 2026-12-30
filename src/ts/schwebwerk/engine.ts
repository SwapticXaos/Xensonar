/**
 * Schwebwerk: polyphony in which a voice controls what it HEARS, not what it emits.
 *
 * Every voice listens to the rest of the sound through narrow channels placed on its
 * own partials. Another sound close to such a partial makes the channel output turn in
 * the complex plane: speed = beat rate, direction = who is higher. The voice moves its
 * own pitch until the beat it hears has the requested rate. No voice is told a ratio,
 * a scale, or the frequency of another voice.
 *
 * Three hands (Wave Starter, Keyboard, Particles) play ONE engine, each with its own
 * sound and its own output, so notes of different hands can hear each other.
 *
 * `engineModule` holds everything the audio thread needs and refers to nothing outside
 * itself: the worklet is made from its source text. The app, the research experiments
 * in research/schwebwerk and all tests run this same code.
 */
/** 'all' = every voice, 'lowest' = only the lowest note, 'own' = only this hand, 'outside' = only the recording. */
export type Listen = 'all' | 'lowest' | 'own' | 'outside';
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
  /** Hz added to `beat` when the hand's motion control is fully open. */
  motion: number;
  /** A second voice for every note, this many cents away, which finds its own place. 0 = none. */
  company: number;
  companyLevel: number;
  /** Played distances from `anchor` are multiplied by this (1 = as played). */
  spacing: number;
  anchor: number;
  level: number;
}
export interface VoiceView { slot: number; id: number; hand: number; company: boolean; home: number; cents: number; level: number; fixed: boolean; attending: number; heard: number; angle: number; depth: number }

export function engineModule() {
  const VOICES = 16, PARTIALS = 12, BLOCK = 32, HANDS = 3, PARTICLES = 2, MAX_PARTICLE_VOICES = 6;
  const POLES = 4;
  /** Corner of each listening pole, Hz. */
  const CORNER = 26;
  /** Second, narrower stage: takes over once the coarse one has a beat below ~10 Hz. */
  const FINE = 8;
  const TAU = 2 * Math.PI;
  /** Below this requested rate (Hz) rest is the only equilibrium; above it, two appear. */
  const SPLIT_HZ = 0.3;
  const DEFAULTS: Params = {
    beat: 0, pattern: [1], ears: true, pull: 0.6, leash: 40, reach: 35, sync: 0, focus: 0.3,
    listen: 'all', attend: 'strongest', spectrum: Array.from({ length: PARTIALS }, (_, i) => i + 1),
    tilt: 1, attack: 0.03, decay: 0, release: 0.5, width: 0.6, outside: 0.5,
    motion: 0, company: 0, companyLevel: 0.5, spacing: 1, anchor: 440, level: 1,
  };
  const wrap = (x: number) => x - Math.round(x);
  /** Where a voice wants its beat to be, given where the beat is now. The tiny offset
      stops two exactly equal voices from balancing forever on the unstable middle. */
  const wish = (heard: number, rate: number) => rate * Math.tanh((heard + 0.02) / SPLIT_HZ);

  class Voice {
    id = -1;
    hand = 0;
    company = false;     // added by the sound, not played: never the fixed point
    played = 0;          // Hz, as it came from the key or the pointer
    home = 0;            // Hz, what the musician asked for
    cents = 0;           // departure the voice has chosen
    gate = false;
    strike = 0;          // velocity of a repeated strike that is still building up
    left = 0;            // seconds until the gate closes by itself; 0 = held
    fast = false;        // short release
    level = 0;           // attack/release envelope
    quiet = true;
    age = 0;
    rate = 0;            // beat rate wanted right now
    ratio = 1;
    attending = -1;      // partial index
    heard = 0;           // signed Hz on that partial
    angle = 0;           // position within that beat, cycles; 0 = swell
    ref = -1;            // slot of the voice this one takes as fixed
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
    constructor(readonly slot: number) {}
    get hz() { return this.home * 2 ** (this.cents / 1200); }
  }

  /** The sound of one hand, its pulse and its motion control. */
  class Hand {
    params: Params;
    /** Beat clock in cycles of the requested beat. */
    pulse = 0;
    motion = 0;
    readonly tilt = new Float64Array(PARTIALS);
    constructor(params: Partial<Params>) { this.params = { ...DEFAULTS, ...params }; this.set({}); }
    set(p: Partial<Params>) {
      this.params = { ...this.params, ...p };
      for (let k = 0; k < PARTIALS; k++) this.tilt[k] = (k + 1) ** -this.params.tilt;
    }
    get beat() { return this.params.beat + this.motion * this.params.motion; }
    home(hz: number, company: boolean) {
      const q = this.params, x = company ? hz * 2 ** (q.company / 1200) : hz;
      return q.spacing === 1 ? x : q.anchor * (x / q.anchor) ** q.spacing;
    }
  }

  class Engine {
    readonly voices = Array.from({ length: VOICES }, (_, i) => new Voice(i));
    readonly hands: Hand[];
    private outside: Float32Array | null = null;
    private outsideAt = 0;
    private n = 0;
    private limiter = 1;
    private readonly order: Voice[] = new Array(VOICES);
    /** Own output of every voice; the extra slot stays 0 and stands for "no fixed voice". */
    private readonly own = new Float64Array((VOICES + 1) * BLOCK);
    private readonly sum = new Float64Array(BLOCK);
    private readonly sums = new Float64Array(HANDS * BLOCK);
    private readonly mixL = new Float64Array(HANDS * BLOCK);
    private readonly mixR = new Float64Array(HANDS * BLOCK);
    private readonly ext = new Float64Array(BLOCK);
    private readonly x = new Float64Array(BLOCK);
    private readonly y = new Float64Array(BLOCK);
    private readonly low = new Int32Array(HANDS + 1);
    private readonly pole: number;
    private readonly fine: number;
    private readonly smooth: number;
    private readonly dt: number;
    /** Delay of the listening channel, seconds. Compensated in the phase lock. */
    readonly lag: number;

    constructor(readonly sr: number, params: Partial<Params> = {}) {
      this.hands = Array.from({ length: HANDS }, () => new Hand(params));
      for (let i = 0; i < VOICES; i++) this.order[i] = this.voices[i];
      this.dt = BLOCK / sr;
      const tc = 1 / (TAU * CORNER);
      this.pole = 1 - Math.exp(-this.dt / tc);
      this.fine = 1 - Math.exp(-this.dt * TAU * FINE);
      this.smooth = 1 - Math.exp(-this.dt / 0.07);
      this.lag = POLES * tc;
    }
    /** Changes a hand's sound. Sounding voices follow at once. */
    set(p: Partial<Params>, hand = 0) {
      const h = this.hands[hand];
      h.set(p);
      for (const v of this.voices) if (!v.quiet && v.hand === hand) v.home = h.home(v.played, v.company);
    }
    get idle() { for (let i = 0; i < VOICES; i++) if (!this.voices[i].quiet) return false; return true; }
    get pulse() { return this.hands[0].pulse; }
    /** A looped mono recording the voices can hear. Nobody analyses it beforehand. */
    setOutside(x: Float32Array | null) { this.outside = x && x.length ? x : null; this.outsideAt = 0; }
    get hasOutside() { return this.outside !== null; }

    /** `gate` > 0 closes the note by itself after that many seconds. */
    noteOn(id: number, hz: number, velocity = 0.8, hand = 0, gate = 0) {
      const q = this.hands[hand].params;
      this.start(id, hz, velocity, hand, gate, false);
      // Particle notes come without company: they are many, short, and must leave room for the hands.
      if (q.company && q.companyLevel > 0 && hand !== PARTICLES) this.start(id, hz, velocity * q.companyLevel, hand, gate, true);
    }
    private start(id: number, played: number, velocity: number, hand: number, gate: number, company: boolean) {
      const hz = this.hands[hand].home(played, company);
      if (!(hz > 15 && hz < this.sr * 0.4)) return;
      const v = this.slotFor(id, hand, company);
      if (!v.quiet && v.id === id && v.hand === hand && v.company === company) {
        // Struck again: the voice keeps its place and goes on listening from there.
        if (Math.abs(Math.log2(hz / v.home)) > 0.04) { v.cents = 0; v.age = 0; }
        v.played = played; v.home = hz; v.gate = true; v.fast = false; v.left = gate > 0 ? gate : 0; v.strike = velocity;
        return;
      }
      v.id = id; v.hand = hand; v.company = company; v.played = played; v.home = hz; v.gate = true; v.left = gate > 0 ? gate : 0; v.fast = false;
      v.age = 0; v.attending = -1; v.heard = 0; v.cents = 0;
      if (v.quiet) {
        v.level = 0; v.was.fill(0); v.lift.fill(1);
        // Golden-angle start phases keep the crest factor of a chord low.
        for (let p = 0; p < PARTIALS; p++) { const a = 2.399963 * (p + 1) * (p + 2); v.c[p] = Math.cos(a); v.s[p] = Math.sin(a); }
      }
      v.quiet = false;
      v.px.fill(0); v.py.fill(0); v.fx.fill(0); v.fy.fill(0); v.fturn.fill(0); v.fpower.fill(0); v.turn.fill(0); v.power.fill(0); v.wide.fill(0); v.beat.fill(0); v.other.fill(0); v.ax.fill(0); v.ay.fill(0);
      v.ring.fill(velocity); v.strike = 0;
      this.n = 0;
    }
    private slotFor(id: number, hand: number, company: boolean): Voice {
      let free: Voice | null = null, worst: Voice | null = null, worstParticle: Voice | null = null, particles = 0;
      // Closed before open, company before played, quiet before loud, old before young.
      const before = (a: Voice, b: Voice) => Number(a.gate) - Number(b.gate) || Number(b.company) - Number(a.company) || a.level - b.level || b.age - a.age;
      for (const v of this.voices) {
        if (v.quiet) { free ??= v; continue; }
        if (v.id === id && v.company === company) return v;
        if (v.hand === PARTICLES) { particles++; if (!worstParticle || before(v, worstParticle) < 0) worstParticle = v; }
        if (!worst || before(v, worst) < 0) worst = v;
      }
      if (hand === PARTICLES && worstParticle && particles >= MAX_PARTICLE_VOICES) return worstParticle;
      // A played hand takes from the particles first.
      return free ?? (particles > 0 ? worstParticle : worst) ?? this.voices[0];
    }
    noteOff(id: number, fast = false) { for (const v of this.voices) if (v.id === id && !v.quiet) { v.gate = false; v.fast ||= fast; } }
    /** Moves the played pitch without a new attack. */
    bend(id: number, hz: number) {
      if (hz > 15) for (const v of this.voices) if (v.id === id && v.gate) { v.played = hz; v.home = this.hands[v.hand].home(hz, v.company); }
    }
    allOff(hand = -1, fast = false) { for (const v of this.voices) if (hand < 0 || v.hand === hand) { v.gate = false; v.fast ||= fast; } }

    /** Slot of the lowest note a listener takes as fixed. Particles and company carry a chord only when nothing else sounds. */
    private lowest(live: number, hand: number) {
      let best = -1, rank = 9;
      for (let i = 0; i < live; i++) {
        const v = this.order[i];
        if (hand >= 0 && v.hand !== hand) continue;
        const r = (v.gate ? 0 : 4) + (v.company ? 2 : 0) + (hand < 0 && v.hand === PARTICLES ? 1 : 0);
        if (r < rank) { rank = r; best = v.slot; }
      }
      return best;
    }

    private control() {
      const { dt, order, low } = this;
      for (let h = 0; h < HANDS; h++) this.hands[h].pulse += this.hands[h].beat * dt;
      let live = 0;
      for (let i = 0; i < VOICES; i++) {
        const v = this.voices[i];
        if (v.quiet) continue;
        let k = live++;
        while (k > 0 && order[k - 1].home > v.home) { order[k] = order[k - 1]; k--; }
        order[k] = v;
      }
      // The lowest note is the musician's fixed point, unless the reference is a recording.
      for (let h = -1; h < HANDS; h++) low[h + 1] = this.lowest(live, h);
      let rank = 0;
      for (let i = 0; i < live; i++) {
        const v = order[i], hand = this.hands[v.hand], q = hand.params;
        v.ref = q.listen === 'outside' ? -1 : q.listen === 'own' ? low[v.hand + 1] : low[0];
        const fixed = v.ref === v.slot;
        v.heldLowest = fixed;
        v.ratio = fixed ? 1 : q.pattern[rank++ % q.pattern.length] ?? 1;
        v.rate = hand.beat * v.ratio;
        v.age += dt;
        if (v.left > 0 && (v.left -= dt) <= 0) { v.left = 0; v.gate = false; }
        const f = v.hz;
        let best = -1, bestW = 0, sum = 0, push = 0;
        for (let p = 0; p < PARTIALS; p++) {
          const r = q.spectrum[p] ?? 0;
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
        if (fixed || !q.ears || q.pull <= 0) v.cents *= Math.exp(-dt / 0.2);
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
        const fall = v.fast ? Math.min(0.04, q.release) : q.release;
        v.level += (1 - Math.exp(-dt / (v.gate ? Math.max(0.002, q.attack) / 3 : fall / 4))) * ((v.gate ? 1 : 0) - v.level);
        const rise = v.strike > 0 ? 1 - Math.exp((-3 * dt) / Math.max(0.002, q.attack)) : 0;
        let loud = 0;
        const now = v.hz;
        for (let p = 0; p < PARTIALS; p++) {
          const r = q.spectrum[p] ?? 0, fp = now * r;
          if (q.decay > 0) v.ring[p] *= Math.exp((-6.9078 * dt * (1 + 0.22 * p)) / q.decay);
          if (rise) v.ring[p] += rise * (v.strike - v.ring[p]);
          v.was[p] = v.amp[p];
          v.amp[p] = r > 0 ? v.ring[p] * hand.tilt[p] * v.level * v.lift[p] * Math.max(0, Math.min(1, (0.45 * this.sr - fp) / (0.05 * this.sr))) : 0;
          loud += v.amp[p];
          const w = (TAU * fp) / this.sr;
          v.dc[p] = Math.cos(w); v.ds[p] = Math.sin(w);
          const m = 1.5 - 0.5 * (v.c[p] ** 2 + v.s[p] ** 2); // keep the rotor on the unit circle
          v.c[p] *= m; v.s[p] *= m;
        }
        if (rise && Math.abs(v.ring[PARTIALS - 1] - v.strike) < 0.03 * v.strike) v.strike = 0;
        const th = fixed ? 0 : (Math.PI / 4) * q.width;
        v.thL[0] = Math.cos(th); v.thL[1] = Math.sin(th);
        v.thR[0] = Math.cos(th); v.thR[1] = -Math.sin(th);
        if (loud < 5e-5 && v.age > 0.1) { v.quiet = true; v.gate = false; v.amp.fill(0); v.was.fill(0); }
      }
    }
    private phase(v: Voice, p: number) {
      const o = p * POLES + 3;
      return wrap(Math.atan2(v.py[o], v.px[o]) / TAU + v.beat[p] * this.lag);
    }
    /** Requested signed beat for partial p, bent slightly while the phase lock catches up. */
    private target(v: Voice, p: number) {
      const heard = v.beat[p], want = wish(heard, v.rate), hand = this.hands[v.hand];
      const s = hand.params.sync;
      if (s <= 0 || v.rate <= SPLIT_HZ || Math.abs(Math.abs(heard) - v.rate) > 0.8 * v.rate + 0.4) return want;
      return want + s * 1.4 * wrap(Math.sign(heard) * hand.pulse * v.ratio - this.phase(v, p));
    }

    render(L: Float32Array, R: Float32Array, from = 0, to = L.length) { this.renderHands([L, R], from, to); }
    /** `outs` = left and right of hand 0, 1, 2. With a single pair, every hand is mixed into it. */
    renderHands(outs: readonly Float32Array[], from = 0, to = outs[0].length) {
      for (let i = from; i < to;) {
        if (this.n <= 0) { this.control(); this.n = BLOCK; }
        const count = Math.min(this.n, to - i);
        this.run(outs, i, count);
        this.n -= count; i += count;
      }
    }
    /** `count` samples with fixed control values: sound first, voice by voice, then listening. */
    private run(outs: readonly Float32Array[], at: number, count: number) {
      const { voices, own, sum, sums, mixL, mixR, hands, ext } = this, split = outs.length >= HANDS * 2, pairs = split ? HANDS : 1;
      const start = BLOCK - this.n;
      sum.fill(0); sums.fill(0); mixL.fill(0); mixR.fill(0);
      for (let k = 0; k < VOICES; k++) {
        const v = voices[k], o = k * BLOCK;
        if (v.quiet) { own.fill(0, o, o + BLOCK); continue; }
        const X = this.x, Y = this.y;
        X.fill(0); Y.fill(0);
        for (let p = 0; p < PARTIALS; p++) {
          const was = v.was[p], step = (v.amp[p] - was) / BLOCK;
          if (was === 0 && step === 0) continue;
          const dc = v.dc[p], ds = v.ds[p];
          let c = v.c[p], s = v.s[p], a = was + step * start;
          for (let i = 0; i < count; i++) {
            const t = c * dc - s * ds;
            s = c * ds + s * dc; c = t; a += step;
            X[i] += a * c; Y[i] += a * s;
          }
        }
        const g = hands[v.hand].params.level, m = (split ? v.hand : 0) * BLOCK, h = v.hand * BLOCK;
        const lc = g * v.thL[0], ls = g * v.thL[1], rc = g * v.thR[0], rs = g * v.thR[1];
        for (let i = 0; i < count; i++) {
          const x = X[i], y = Y[i];
          own[o + i] = x; sum[i] += x; sums[h + i] += x;
          mixL[m + i] += x * lc - y * ls; mixR[m + i] += x * rc - y * rs;
        }
      }
      ext.fill(0);
      if (this.outside) {
        const level = hands[0].params.outside;
        for (let i = 0; i < count; i++) {
          const x = ext[i] = this.outside[this.outsideAt];
          if (++this.outsideAt >= this.outside.length) this.outsideAt = 0;
          mixL[i] += x * level; mixR[i] += x * level;
        }
      }
      for (let k = 0; k < VOICES; k++) {
        const v = voices[k];
        if (v.quiet) continue;
        const listen = hands[v.hand].params.listen, X = this.x, o = k * BLOCK;
        if (listen === 'outside') X.set(ext);
        else if (listen === 'lowest') { const r = v.ref === k || v.ref < 0 ? VOICES * BLOCK : v.ref * BLOCK; for (let i = 0; i < count; i++) X[i] = own[r + i]; }
        else if (listen === 'own') { const h = v.hand * BLOCK; for (let i = 0; i < count; i++) X[i] = sums[h + i] - own[o + i]; }
        else for (let i = 0; i < count; i++) X[i] = sum[i] - own[o + i] + ext[i];
        for (let p = 0; p < PARTIALS; p++) {
          if (v.was[p] === 0 && v.amp[p] === 0) continue;
          const dc = v.dc[p], ds = v.ds[p];
          let c = v.c[p], s = v.s[p], ax = v.ax[p], ay = v.ay[p];
          for (let i = 0; i < count; i++) {
            const t = c * dc - s * ds;
            s = c * ds + s * dc; c = t;
            const x = X[i];
            ax += x * c; ay -= x * s;
          }
          v.c[p] = c; v.s[p] = s; v.ax[p] = ax; v.ay[p] = ay;
        }
      }
      for (let i = 0; i < count; i++) {
        let l = 0, r = 0, top = 0;
        for (let h = 0; h < pairs; h++) {
          const a = mixL[h * BLOCK + i], b = mixR[h * BLOCK + i];
          l += a; r += b; top = Math.max(top, Math.abs(a), Math.abs(b));
        }
        // Peak limiter without waveshaping: distortion would add beats nobody asked for.
        // One gain for all hands, so they keep their balance; hands can cancel in the sum, so each counts too.
        const peak = Math.max(top, Math.abs(l), Math.abs(r)) * 0.16 * this.limiter;
        if (peak > 0.89) this.limiter *= 0.89 / peak; else this.limiter += (1 - this.limiter) * 2e-5;
        const g = 0.16 * this.limiter;
        for (let h = 0; h < pairs; h++) { outs[h * 2][at + i] = mixL[h * BLOCK + i] * g; outs[h * 2 + 1][at + i] = mixR[h * BLOCK + i] * g; }
      }
    }
    view(): VoiceView[] {
      return this.voices.filter((v) => !v.quiet).map((v) => {
        const p = v.attending, a = p < 0 ? 0 : v.amp[p], b = p < 0 ? 0 : v.other[p];
        return { slot: v.slot, id: v.id, hand: v.hand, company: v.company, home: v.home, cents: v.cents, level: v.level, fixed: v.heldLowest, attending: p, heard: v.heard, angle: v.angle, depth: a && b ? Math.min(a, b) / Math.max(a, b) : 0 };
      });
    }
  }
  return { VOICES, PARTIALS, BLOCK, HANDS, PARTICLES, SPLIT_HZ, DEFAULTS, wish, Voice, Hand, Engine };
}

export const { VOICES, PARTIALS, BLOCK, HANDS, PARTICLES, SPLIT_HZ, DEFAULTS, wish, Voice, Engine } = engineModule();
export type Voice = InstanceType<typeof Voice>;
export type Engine = InstanceType<typeof Engine>;
