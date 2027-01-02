/**
 * Schwebwerk: polyphony in which a voice controls what it HEARS, not what it emits.
 *
 * Every voice listens to the rest of the sound through narrow channels placed on its
 * own partials. Another sound close to such a partial makes the channel output turn in
 * the complex plane: speed = beat rate, direction = who is higher. The voice moves its
 * own pitch until the beat it hears has the requested rate. No voice is told a ratio,
 * a scale, or the frequency of another voice.
 *
 * Terrain: the colour of a voice can come from its surroundings. Everything that sounds
 * leaves a trace in a landscape of time and pitch, the lines of the tuning stand in it as
 * faint ridges, and a voice circles its own place there. One revolution is one waveform;
 * its harmonics become the levels of the voice's partials, wherever those partials lie.
 * This is Gahjer (Material Forge) with the playing itself in place of the drawing.
 *
 * Three hands (Wave Starter, Keyboard, Particles) play ONE engine, each with its own
 * sound and its own output, so notes of different hands can hear each other.
 *
 * `engineModule` holds everything the audio thread needs and refers to nothing outside
 * itself: the worklet is made from its source text. The app, the research experiments
 * in research/schwebwerk and all tests run this same code.
 */
/** 'all' = every voice, 'lowest' = only the lowest note, 'own' = only this hand, 'outside' = only the recording. */
export type Listen = 'all' | 'lowest' | 'own' | 'other' | 'outside';
export type Attend = 'strongest' | 'every';
export interface Params {
  /** Requested beat rate in Hz. 0 asks for stillness. */
  beat: number;
  /** Multipliers of `beat` for the 1st, 2nd, 3rd ... voice above the lowest one. */
  pattern: ArrayLike<number>;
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
  /** Negative carves out common partials, positive brings them forward. */
  imprint: number;
  /** Decay time of the partial traces, in seconds. */
  trace: number;
  /** 0..1: what is taken from a partial moves on to its open neighbours, and what comes forward is taken from them.
      At 1 the heard strength of the note stays the same. */
  displace: number;
  /** A new contact sends a crest (or a trough) along the row of partials, 0..1. */
  ripple: number;
  /** A contact that lasted and ends leaves its opposite behind for about a second, 0..1. */
  after: number;
  /** A silent exciter. Only imprint listeners receive it. */
  bow: boolean;
  /** Lane gain, applied to the output after the voices interact. */
  audible: number;
  /** Side-chain levels from the live keyboard and particles to Wave Starter. */
  keys: number;
  particles: number;
  listen: Listen;
  /** Which voice keeps its pitch while the others move: the lowest, or the one held longest. */
  stays: 'lowest' | 'eldest';
  attend: Attend;
  /** Partial frequencies relative to the played pitch. */
  spectrum: ArrayLike<number>;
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
  /** Evens out how loud low and high notes are HEARD: level, and more overtones for low notes, 0..1. */
  even: number;
  /** Share of the colour that comes from the landscape, 0..1. */
  terrain: number;
  /** Half height of the orbit, semitones. */
  orbit: number;
  /** Half width of the orbit, seconds. It ends at the present. */
  past: number;
  /** Up-and-down swings per revolution. */
  folds: number;
  /** Centre of the orbit below (+) or above (-) the voice, in orbit heights. */
  lean: number;
  /** Revolving of the orbit against its own swing, 0..1. */
  drift: number;
  /** Height of the tuning's own lines in the landscape, 0..1. */
  ground: number;
  /** Height of the pitches that were played over the last minutes, 0..1. */
  memory: number;
}
export interface VoiceView { slot: number; id: number; hand: number; company: boolean; home: number; cents: number; level: number; fixed: boolean; attending: number; heard: number; angle: number; depth: number; age: number; bow: boolean; contacts?: number[]; levels?: number[]; room?: { keys: number; particles: number; imprint: number } }

/** The loops of native/dsp/schwebwerk_simd.cpp. Addresses are byte offsets into `memory`. */
interface NativeLoops {
  memory: WebAssembly.Memory;
  arena(): number;
  args(): number;
  tones(voice: number, x: number, y: number, z: number, start: number, count: number, keep: number): void;
  spread(x: number, y: number, z: number, own: number, sum: number, more: number, left: number, right: number, count: number): void;
  gather(x: number, a: number, minus: number, c: number, d: number, e: number, count: number): void;
  hear(voice: number, x: number, count: number): void;
}
type Take = (length: number) => Float64Array;

/** `simd`: the loops over every sample as compiled code. Without it the same loops run in JavaScript. */
export function engineModule(simd?: WebAssembly.Module | null) {
  /** The first PARTIALS of a voice listen; TONES can sound. */
  const VOICES = 20, PARTIALS = 12, TONES = 24, BLOCK = 32, HANDS = 3, PARTICLES = 2, MAX_PARTICLE_VOICES = 6;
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
    keys: 0, particles: 0, imprint: 0, trace: 0.32, displace: 0, ripple: 0, after: 0, bow: false, audible: 1, listen: 'all', stays: 'lowest', attend: 'strongest', spectrum: Array.from({ length: PARTIALS }, (_, i) => i + 1),
    tilt: 1, attack: 0.03, decay: 0, release: 0.5, width: 0.6, outside: 0.5,
    motion: 0, company: 0, companyLevel: 0.5, spacing: 1, anchor: 440, level: 1,
    even: 0, terrain: 0, orbit: 5, past: 0.3, folds: 1, lean: 0.8, drift: 0.25, ground: 0.3, memory: 0,
  };
  /** Landscape: ROW rows per octave from LOW Hz, one column every STRIDE blocks. */
  const ROW = 36, ROWS = 360, LOW = 20, STRIDE = 16, COLUMNS = 1024, ORBIT = 256;
  /** Lookahead of the limiter in blocks (2.7 ms), the length of its delay line, and the output scale. */
  const AHEAD = 4, LINE = (AHEAD + 1) * BLOCK, OUT = 0.16;
  /** Blocks in which a voice is faded out when a new note needs its place (4 ms). */
  const CUT = 6;
  /** Heard strength of a mid-register note, to which the others are brought closer. */
  const EVEN = 0.8;
  /** Ear sensitivity (A curve), 1 at 1 kHz. */
  const ear = (f: number) => {
    const q = f * f;
    return (1.2589 * 148693636 * q * q) / ((q + 424.36) * Math.sqrt((q + 11599.29) * (q + 544496.41)) * (q + 148693636));
  };
  /** No partial is raised more than this (11 dB). */
  const MOST = 3.6;
  /** A ripple runs over this many partials per second and has faded to a third after SETTLE seconds. */
  const RUN = 26, SETTLE = 0.44;
  /** Long memory of the landscape: seconds of sounding until a pitch is learned, and until it is forgotten. */
  const LEARN = 2.6, FORGET = 150;
  /** Start value of every field that will hold a fraction. To the browser a plain 0 is an integer; the first fraction written to such a
      field changes the kind of the object, and everything compiled for it is thrown away (see Settings). Minus zero is not an integer. */
  const ZERO = -0;
  const wrap = (x: number) => x - Math.round(x);
  /** One resonance on the pitch axis: 1 at its centre, `wide` in octaves. */
  const bump = (octaves: number, wide: number) => Math.exp(-0.5 * (octaves / wide) ** 2);
  /** Where a voice wants its beat to be, given where the beat is now. The tiny offset
      stops two exactly equal voices from balancing forever on the unstable middle. */
  const wish = (heard: number, rate: number) => rate * Math.tanh((heard + 0.02) / SPLIT_HZ);

  /** The settings of a hand as the audio thread reads them. One object for life, and every number in it starts as a fraction: an object
      whose shape or kind of number changes with the sound makes the browser throw away the whole compiled engine, which then runs
      several times slower for some 20 blocks. That was audible as a scratch whenever a sound was changed. */
  class Settings implements Params {
    beat = 0.5; pattern = new Float64Array(1); ears = true; pull = 0.5; leash = 0.5; reach = 0.5; sync = 0.5; focus = 0.5;
    imprint = 0.5; trace = 0.5; displace = 0.5; ripple = 0.5; after = 0.5; bow = false; audible = 0.5; keys = 0.5; particles = 0.5;
    listen = DEFAULTS.listen; stays = DEFAULTS.stays; attend = DEFAULTS.attend; spectrum = new Float64Array(TONES);
    tilt = 0.5; attack = 0.5; decay = 0.5; release = 0.5; width = 0.5; outside = 0.5; motion = 0.5; company = 0.5; companyLevel = 0.5;
    spacing = 0.5; anchor = 0.5; level = 0.5; even = 0.5; terrain = 0.5; orbit = 0.5; past = 0.5; folds = 0.5; lean = 0.5; drift = 0.5;
    ground = 0.5; memory = 0.5;
    constructor(p: Partial<Params>) { this.take(DEFAULTS); this.take(p); }
    take(p: Partial<Params>) {
      const to = this as unknown as Record<string, unknown>, from = p as Record<string, unknown>;
      for (const key in from) if (key !== 'pattern' && key !== 'spectrum' && from[key] !== undefined && key in to) to[key] = from[key];
      if (p.pattern) this.pattern = Float64Array.from(p.pattern);
      if (p.spectrum) for (let k = 0; k < TONES; k++) this.spectrum[k] = p.spectrum[k] ?? 0;
    }
  }

  class Voice {
    id = -1;
    hand = 0;
    company = false;     // added by the sound, not played: never the fixed point
    played = ZERO;          // Hz, as it came from the key or the pointer
    home = ZERO;            // Hz, what the musician asked for
    cents = ZERO;           // departure the voice has chosen
    gate = false;
    strike = ZERO;          // velocity of a repeated strike that is still building up
    left = ZERO;            // seconds until the gate closes by itself; 0 = held
    fast = false;        // short release
    rise = ZERO;            // first stage of the envelope: rounds its corner at the start
    level = ZERO;           // attack/release envelope
    at = ZERO;              // Hz, `home` without steps
    sweep = ZERO;           // 0..1: smooth measure of pitch-sweep motion (activates fast bow contact)
    wire = ZERO;            // Timbre Gradient: share of the plucked, buzzing colour ...
    shine = ZERO;           // ... and of the vowel colour, both 0..1
    gain = ZERO;            // evens out how loud different registers and colours are heard
    turn0 = ZERO;           // stereo angle now
    cut = 0;             // blocks left of the fade that makes room for `next`
    next: { id: number; played: number; velocity: number; hand: number; gate: number; company: boolean; open: boolean } | null = null;
    quiet = true;
    age = ZERO;
    rate = ZERO;            // beat rate wanted right now
    ratio = ZERO;
    attending = -1;      // partial index
    heard = ZERO;           // signed Hz on that partial
    angle = ZERO;           // position within that beat, cycles; 0 = swell
    ref = -1;            // slot of the voice this one takes as fixed
    heldLowest = false;
    readonly ring = new Float64Array(PARTIALS);
    readonly contact = new Float64Array(PARTIALS);
    readonly familiar = new Float64Array(PARTIALS);
    readonly mask = new Float64Array(PARTIALS).fill(1);
    /** What each partial is asked to do: above 0 come forward, below 0 step back. */
    readonly relief = new Float64Array(PARTIALS);
    /** The ripple: its height at each partial and how fast that changes. */
    readonly crest = new Float64Array(PARTIALS);
    readonly swing = new Float64Array(PARTIALS);
    rippling = false;
    /** Sensitivity of the ear at each partial, squared. */
    readonly ear2 = new Float64Array(PARTIALS);
    readonly lift = new Float64Array(PARTIALS).fill(1);
    /** One spare slot at the end of these: a silent tone that completes the last pair (see voicePair). The compiled loops find them one
        behind the other, in this order, from `place` on. */
    readonly amp: Float64Array;
    readonly was: Float64Array;
    /** Left minus right, halved. */
    readonly side: Float64Array;
    readonly sideWas: Float64Array;
    readonly c: Float64Array;
    readonly s: Float64Array;
    readonly dc: Float64Array;
    readonly ds: Float64Array;
    readonly ax: Float64Array;
    readonly ay: Float64Array;
    readonly place: number;
    /** Colour from the landscape: goal and present value, for both. */
    readonly mid1 = new Float64Array(TONES);
    readonly side1 = new Float64Array(TONES);
    readonly mid0 = new Float64Array(TONES);
    readonly side0 = new Float64Array(TONES);
    readonly fp = new Float64Array(TONES);  // Hz that dc and ds stand for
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
    /** Cosine and sine of the stereo angle at the start and the end of the block. */
    readonly th = new Float64Array(4);
    constructor(readonly slot: number, take: Take = (length) => new Float64Array(length)) {
      this.gain = this.ratio = 1;
      const row = TONES + 2;
      this.amp = take(row); this.was = take(row); this.side = take(row); this.sideWas = take(row);
      this.c = take(row).fill(1); this.s = take(row); this.dc = take(row); this.ds = take(row);
      this.ax = take(PARTIALS); this.ay = take(PARTIALS);
      this.place = this.amp.byteOffset;
    }
    get hz() { return this.at * Math.exp(this.cents * 5.776226504666211e-4); } // 2 ^ (cents / 1200)
  }

  /** The sound of one hand, its pulse and its motion control. */
  class Hand {
    readonly params: Settings;
    /** Beat clock in cycles of the requested beat. */
    pulse = ZERO;
    motion = ZERO;
    /** Where the Timbre Gradient of the Live Room stands now. Open notes follow, released ones keep their colour. */
    wire = ZERO;
    shine = ZERO;
    aperture = ZERO;
    brightness = ZERO;
    /** Level of the output at the start and the end of the block. */
    was = ZERO;
    now = ZERO;
    readonly tilt = new Float64Array(TONES);
    /** Partial frequencies as they are now, and which partials exist (0..1): another material glides in. */
    readonly spec = new Float64Array(TONES);
    readonly there = new Float64Array(TONES);
    /** Fade of each partial per block, and the width of the capture range relative to a partial. */
    readonly fade = new Float64Array(PARTIALS).fill(1);
    range = ZERO;
    sweepRatio = ZERO;
    sweepCents = ZERO;
    releaseTrace = ZERO;
    /** Extra slope of the landscape's colour, and the level that keeps it as strong as the plain one. */
    readonly shade = new Float64Array(TONES);
    /** Limiter: gain each finished block needs, the lowest of them over time, and the gain at both ends of the block going out. */
    readonly need = new Float64Array(AHEAD).fill(1);
    readonly goals = new Float64Array(AHEAD - 1).fill(1);
    limiter0 = ZERO;
    limiter = ZERO;
    constructor(params: Partial<Params>, private readonly dt: number) { this.params = new Settings(params); this.aperture = PARTIALS; this.limiter0 = this.limiter = 1; this.set({}); this.glide(1); }
    glide(k: number) {
      const goal = this.params.spectrum;
      for (let p = 0; p < TONES; p++) {
        const r = goal[p];
        if (r > 0) this.spec[p] = this.there[p] < 1e-4 || Math.abs(r - this.spec[p]) < 1e-7 ? r : this.spec[p] + k * (r - this.spec[p]);
        const t = (r > 0 ? 1 : 0) - this.there[p];
        this.there[p] = Math.abs(t) < 1e-4 ? (r > 0 ? 1 : 0) : this.there[p] + k * t;
      }
    }
    set(p: Partial<Params>) {
      this.params.take(p);
      const { decay, reach } = this.params;
      this.releaseTrace = 1 - Math.exp(-this.dt / Math.max(0.012, this.params.trace));
      this.range = 2 ** (reach / 1200) - 1;
      const sweepWindow = Math.max(30, reach);
      this.sweepRatio = 2 ** (sweepWindow / 1200);
      this.sweepCents = 1200 / sweepWindow;
      let sum = 0;
      for (let k = 0; k < PARTIALS; k++) { this.fade[k] = decay > 0 ? Math.exp((-6.9078 * this.dt * (1 + 0.22 * k)) / decay) : 1; this.tilt[k] = (k + 1) ** -this.params.tilt; sum += this.tilt[k] ** 2; }
      for (let k = 0; k < TONES; k++) this.shade[k] = Math.sqrt(sum) * (k + 1) ** (-0.6 * (this.params.tilt - 0.8));
    }
    get beat() { return this.params.beat + this.motion * this.params.motion; }
    home(hz: number, company: boolean) {
      const q = this.params, x = company ? hz * 2 ** (q.company / 1200) : hz;
      return q.spacing === 1 ? x : q.anchor * (x / q.anchor) ** q.spacing;
    }
  }

  /* Inner loops. Each is a function of its own, always called with the same kinds of arrays: whatever else is used for the first time,
     these stay compiled. Two tones per loop, because every step of a rotor waits for the one before; the sums are still built tone by
     tone, so the result is the same to the last bit. */
  /** The tones p and q of a voice, with the sine beside it (for the stereo angle) and the side signal. The listening advances the rotors. */
  function voicePair(v: Voice, p: number, q: number, start: number, count: number, X: Float64Array, Y: Float64Array, Z: Float64Array) {
    const { amp, was, side, sideWas, dc, ds } = v, a1 = (amp[p] - was[p]) / BLOCK, b1 = (side[p] - sideWas[p]) / BLOCK, a2 = (amp[q] - was[q]) / BLOCK, b2 = (side[q] - sideWas[q]) / BLOCK;
    const dcp = dc[p], dsp = ds[p], dcq = dc[q], dsq = ds[q];
    let cp = v.c[p], sp = v.s[p], cq = v.c[q], sq = v.s[q], ap = was[p] + a1 * start, bp = sideWas[p] + b1 * start, aq = was[q] + a2 * start, bq = sideWas[q] + b2 * start;
    for (let i = 0; i < count; i++) {
      const t = cp * dcp - sp * dsp, u = cq * dcq - sq * dsq;
      sp = cp * dsp + sp * dcp; cp = t; sq = cq * dsq + sq * dcq; cq = u;
      ap += a1; bp += b1; aq += a2; bq += b2;
      X[i] = X[i] + ap * cp + aq * cq; Y[i] = Y[i] + ap * sp + aq * sq; Z[i] = Z[i] + bp * cp + bq * cq;
    }
  }
  /** The same without a side signal. */
  function voicePairMono(v: Voice, p: number, q: number, start: number, count: number, X: Float64Array, Y: Float64Array) {
    const { amp, was, dc, ds } = v, a1 = (amp[p] - was[p]) / BLOCK, a2 = (amp[q] - was[q]) / BLOCK;
    const dcp = dc[p], dsp = ds[p], dcq = dc[q], dsq = ds[q];
    let cp = v.c[p], sp = v.s[p], cq = v.c[q], sq = v.s[q], ap = was[p] + a1 * start, aq = was[q] + a2 * start;
    for (let i = 0; i < count; i++) {
      const t = cp * dcp - sp * dsp, u = cq * dcq - sq * dsq;
      sp = cp * dsp + sp * dcp; cp = t; sq = cq * dsq + sq * dcq; cq = u;
      ap += a1; aq += a2;
      X[i] = X[i] + ap * cp + aq * cq; Y[i] = Y[i] + ap * sp + aq * sq;
    }
  }
  /** Tones nobody listens with: the upper ones, and those of a silent bow. Advances their rotors. */
  function airPair(v: Voice, p: number, q: number, start: number, count: number, X: Float64Array, Z: Float64Array) {
    const { amp, was, side, sideWas, dc, ds } = v, a1 = (amp[p] - was[p]) / BLOCK, b1 = (side[p] - sideWas[p]) / BLOCK, a2 = (amp[q] - was[q]) / BLOCK, b2 = (side[q] - sideWas[q]) / BLOCK;
    const dcp = dc[p], dsp = ds[p], dcq = dc[q], dsq = ds[q];
    let cp = v.c[p], sp = v.s[p], cq = v.c[q], sq = v.s[q], ap = was[p] + a1 * start, bp = sideWas[p] + b1 * start, aq = was[q] + a2 * start, bq = sideWas[q] + b2 * start;
    for (let i = 0; i < count; i++) {
      const t = cp * dcp - sp * dsp, u = cq * dcq - sq * dsq;
      sp = cp * dsp + sp * dcp; cp = t; sq = cq * dsq + sq * dcq; cq = u;
      ap += a1; bp += b1; aq += a2; bq += b2;
      X[i] = X[i] + ap * cp + aq * cq; Z[i] = Z[i] + bp * cp + bq * cq;
    }
    v.c[p] = cp; v.s[p] = sp; v.c[q] = cq; v.s[q] = sq;
  }
  /** Listening: what sounds at the tones p and q, turned down to 0 Hz. Two samples at a time: beats live within a few Hz of the
      partial, half the rate is plenty. */
  function hearPair(v: Voice, p: number, q: number, count: number, X: Float64Array) {
    const dcp = v.dc[p], dsp = v.ds[p], dcq = v.dc[q], dsq = v.ds[q], ecp = dcp * dcp - dsp * dsp, esp = 2 * dcp * dsp, ecq = dcq * dcq - dsq * dsq, esq = 2 * dcq * dsq;
    let cp = v.c[p], sp = v.s[p], cq = v.c[q], sq = v.s[q], ap = v.ax[p], bp = v.ay[p], aq = v.ax[q], bq = v.ay[q];
    for (let i = 0; i < count; i += 2) {
      const t = cp * ecp - sp * esp, u = cq * ecq - sq * esq, x = X[i] + X[i + 1];
      sp = cp * esp + sp * ecp; cp = t; sq = cq * esq + sq * ecq; cq = u;
      ap += x * cp; bp -= x * sp; aq += x * cq; bq -= x * sq;
    }
    v.c[p] = cp; v.s[p] = sp; v.ax[p] = ap; v.ay[p] = bp; v.c[q] = cq; v.s[q] = sq; v.ax[q] = aq; v.ay[q] = bq;
  }
  /** Advances a rotor without using it. */
  function turnOn(v: Voice, p: number, count: number) {
    const dc = v.dc[p], ds = v.ds[p];
    let c = v.c[p], s = v.s[p];
    for (let i = 0; i < count; i++) { const t = c * dc - s * ds; s = c * ds + s * dc; c = t; }
    v.c[p] = c; v.s[p] = s;
  }
  function hearOne(v: Voice, p: number, count: number, X: Float64Array) {
    const dc = v.dc[p], ds = v.ds[p];
    let c = v.c[p], s = v.s[p], ax = v.ax[p], ay = v.ay[p];
    if (!(count & 1)) {
      const ec = dc * dc - ds * ds, es = 2 * dc * ds;
      for (let i = 0; i < count; i += 2) {
        const t = c * ec - s * es, x = X[i] + X[i + 1];
        s = c * es + s * ec; c = t;
        ax += x * c; ay -= x * s;
      }
    } else for (let i = 0; i < count; i++) {
      const t = c * dc - s * ds, x = X[i];
      s = c * ds + s * dc; c = t;
      ax += x * c; ay -= x * s;
    }
    v.c[p] = c; v.s[p] = s; v.ax[p] = ax; v.ay[p] = ay;
  }

  function connect(): NativeLoops | null {
    if (!simd) return null;
    try { return new WebAssembly.Instance(simd, {}).exports as unknown as NativeLoops; } catch { return null; }
  }
  class Engine {
    private readonly native: NativeLoops | null = connect();
    private readonly args = this.native ? new Float64Array(this.native.memory.buffer, this.native.args(), 8) : new Float64Array(8);
    private taken = this.native ? this.native.arena() : 0;
    /** Buffers the compiled loops work on lie in their memory. */
    private take(length: number) {
      if (!this.native) return new Float64Array(length);
      const at = this.taken;
      this.taken += length * 8;
      return new Float64Array(this.native.memory.buffer, at, length);
    }
    readonly voices = Array.from({ length: VOICES }, (_, i) => new Voice(i, (length) => this.take(length)));
    readonly hands: Hand[];
    private outside: Float32Array | null = null;
    private outsideAt = 0;
    private n = 0;
    private blocks = 0;
    private readonly stride: number;
    private silentSamples = 0;
    private readonly land = new Float32Array(COLUMNS * ROWS);
    private readonly ground = new Float32Array(ROWS);
    /** Pitches of the last minutes. Has no time axis: it is a second ground, laid by playing. */
    readonly worn = new Float32Array(ROWS);
    private readonly forget: number;
    private readonly learn: number;
    private readonly heardPower = new Float64Array(PARTIALS);
    private readonly open = new Float64Array(PARTIALS);
    private readonly given = new Float64Array(PARTIALS);
    private readonly weigh = new Float64Array(TONES);
    private readonly passed = new Float64Array(PARTIALS);
    private readonly re = new Float64Array(ORBIT);
    private readonly im = new Float64Array(ORBIT);
    private readonly cosine = Float64Array.from({ length: ORBIT }, (_, i) => Math.cos((TAU * i) / ORBIT));
    private readonly sine = Float64Array.from({ length: ORBIT }, (_, i) => Math.sin((TAU * i) / ORBIT));
    private readonly bitRev = Uint16Array.from({ length: ORBIT }, (_, i) => {
      let x = i, r = 0;
      for (let b = 0; b < 8; b++) { r = (r << 1) | (x & 1); x >>= 1; }
      return r;
    });
    private readonly order: Voice[] = new Array(VOICES);
    private readonly sweepHz = new Float64Array(VOICES * PARTIALS);
    private readonly sweepStrength = new Float64Array(VOICES * PARTIALS);
    private readonly sweepOf = new Int32Array(VOICES * PARTIALS);
    /** Partials of gliding voices in this block, sorted by pitch. */
    private sweeps = 0;
    /** Strongest relief of the voice at hand. */
    private peak = ZERO;
    /** Own output of every voice; the extra slot stays 0 and stands for "no fixed voice". */
    private readonly own = this.take((VOICES + 1) * BLOCK);
    private readonly bow = this.take(BLOCK);
    private readonly sum = this.take(BLOCK);
    private readonly sums = this.take(HANDS * BLOCK);
    /** Mixed output, with the lookahead of the limiter behind it. */
    private readonly mixL = this.take(HANDS * LINE);
    private readonly mixR = this.take(HANDS * LINE);
    private readonly z = this.take(BLOCK);
    /** Tones of the voice at hand that sound, lower and upper ones. */
    private readonly lower = new Int32Array(PARTIALS + 1);
    private readonly upper = new Int32Array(TONES - PARTIALS + 1);
    /** Two pre-mix control inputs. They never reach the output mixer. */
    private readonly peers = this.take(BLOCK);
    private readonly field = new Float32Array(PARTIALS);
    private keyPeak = ZERO;
    private keyEnvelope = ZERO;
    private particlePeak = ZERO;
    private particleEnvelope = ZERO;
    setField(weights: Float32Array) { this.field.set(weights); }
    private readonly ext = this.take(BLOCK);
    private readonly x = this.take(BLOCK);
    private readonly y = this.take(BLOCK);
    private readonly low = new Int32Array(HANDS + 1);
    private readonly pole: number;
    private readonly fine: number;
    private readonly smooth: number;
    private readonly lifting: number;
    private readonly attackTrace: number;
    private readonly habituationUp: number;
    private readonly habituationDown: number;
    private readonly sweepDecay: number;
    private readonly dt: number;
    /** Delay of the listening channel, seconds. Compensated in the phase lock. */
    readonly lag: number;

    constructor(readonly sr: number, params: Partial<Params> = {}) {
      this.hands = Array.from({ length: HANDS }, () => new Hand(params, BLOCK / sr));
      for (let i = 0; i < VOICES; i++) this.order[i] = this.voices[i];
      this.dt = BLOCK / sr;
      // Preserve the full six-second orbit at high sample rates too.
      this.stride = Math.max(STRIDE, Math.ceil(6 / ((COLUMNS - 2) * this.dt)));
      this.forget = Math.exp((-this.stride * this.dt) / FORGET);
      this.learn = 1 - Math.exp((-this.stride * this.dt) / LEARN);
      this.attackTrace = 1 - Math.exp(-this.dt / 0.012);
      this.habituationUp = 1 - Math.exp(-this.dt / 0.55);
      this.habituationDown = 1 - Math.exp(-this.dt / 1.35);
      this.sweepDecay = 1 - Math.exp(-this.dt / 0.045);
      this.lifting = 1 - Math.exp(-this.dt / 0.12);
      const tc = 1 / (TAU * CORNER);
      this.pole = 1 - Math.exp(-this.dt / tc);
      this.fine = 1 - Math.exp(-this.dt * TAU * FINE);
      this.smooth = 1 - Math.exp(-this.dt / 0.07);
      this.lag = POLES * tc;
    }
    /** Changes a hand's sound. Sounding voices follow at once. */
    set(p: Partial<Params>, hand = 0) {
      const h = this.hands[hand];
      const clearTrace = h.params.imprint && p.imprint === 0;
      // A hand changing roles must not inherit the previous listener's filters.
      if (p.bow && !h.params.bow) for (const v of this.voices) if (v.hand === hand) {
        this.resetEar(v);
        v.mask.fill(1); v.lift.fill(1);
      }
      h.set(p);
      if (clearTrace) for (const v of this.voices) if (v.hand === hand) { v.contact.fill(0); v.familiar.fill(0); v.relief.fill(0); v.crest.fill(0); v.swing.fill(0); v.rippling = false; }
      let sounding = false;
      for (const v of this.voices) if (!v.quiet && v.hand === hand) sounding = true;
      if (!sounding) { h.glide(1); if (h.params.bow || h.params.level === 0 || h.params.audible === 0) h.now = h.was = 0; }
      for (const v of this.voices) if (!v.quiet && v.hand === hand) v.home = h.home(v.played, v.company);
    }
    /** Nothing sounds, and nothing is left in the delay line of the limiter. */
    get idle() { return this.rest > AHEAD + 1; }
    private rest = AHEAD + 2;
    /** Keep terrain time moving while the worklet skips the oscillators. */
    advanceSilence(samples: number) {
      this.keyPeak = this.keyEnvelope = this.particlePeak = this.particleEnvelope = 0;
      this.silentSamples += samples;
      const count = Math.floor(this.silentSamples / BLOCK);
      this.silentSamples -= count * BLOCK;
      const first = Math.floor(this.blocks / this.stride);
      this.blocks += count;
      const last = Math.floor(this.blocks / this.stride);
      for (let col = Math.max(first + 1, last - COLUMNS + 1); col <= last; col++) {
        const offset = (col % COLUMNS) * ROWS;
        this.land.fill(0, offset, offset + ROWS);
      }
      if (last > first) { const k = this.forget ** (last - first); for (let y = 0; y < ROWS; y++) this.worn[y] *= k; }
    }
    /** A pitch wears itself in while it sounds, the more slowly the better it is known. Stray notes hardly do. */
    private wear(row: number, height: number) {
      const { worn, learn } = this;
      const h2 = height * height;
      this.wearRidge(worn, row, h2, learn);
      // Include a harmonic ridge at the octave so memorized phrases colour upper partials too.
      this.wearRidge(worn, row + ROW, 0.42 * h2, learn);
    }
    private wearRidge(worn: Float32Array, row: number, height: number, learn: number) {
      for (let y = Math.max(0, Math.ceil(row - 4)); y <= row + 4 && y < ROWS; y++) {
        worn[y] += learn * Math.max(0, height * Math.exp(-0.5 * ((y - row) / 0.95) ** 2) - worn[y]);
      }
    }
    /** The open lines of the tuning, in Hz: the relief of a landscape in which nobody has played yet. */
    setGround(lines: readonly number[]) {
      this.ground.fill(0);
      for (const hz of lines) if (hz > 0) this.ridge(this.ground, 0, Math.log2(hz / LOW) * ROW, 1);
    }
    private ridge(to: Float32Array, at: number, row: number, height: number) {
      for (let y = Math.max(0, Math.ceil(row - 4)); y <= row + 4 && y < ROWS; y++) {
        to[at + y] = Math.min(1.5, to[at + y] + height * Math.exp(-0.5 * ((y - row) / 0.95) ** 2));
      }
    }
    get pulse() { return this.hands[0].pulse; }
    /** A looped mono recording the voices can hear. Nobody analyses it beforehand. */
    setOutside(x: Float32Array | null) { this.outside = x && x.length ? x : null; this.outsideAt = 0; }
    get hasOutside() { return this.outside !== null; }

    /** `gate` > 0 closes the note by itself after that many seconds. */
    noteOn(id: number, hz: number, velocity = 0.8, hand = 0, gate = 0) {
      const q = this.hands[hand].params;
      this.start(id, hz, velocity, hand, gate, false);
      // Particle notes come without company: they are many, short, and must leave room for the hands.
      if (!q.bow && q.company && q.companyLevel > 0 && hand !== PARTICLES) this.start(id, hz, velocity * q.companyLevel, hand, gate, true);
    }
    private start(id: number, played: number, velocity: number, hand: number, gate: number, company: boolean) {
      const hz = this.hands[hand].home(played, company);
      if (!(hz > 15 && hz < this.sr * 0.4)) return;
      let v = this.slotFor(id, hand, company);
      if (!v) return;
      this.rest = 0;
      if (!v.quiet && !v.next && v.id === id && v.company === company) {
        if (Math.abs(Math.log2(hz / v.home)) < 0.04) {
          // Struck again: the voice keeps its place and goes on listening from there.
          v.played = played; v.home = hz; v.gate = true; v.fast = false; v.left = gate > 0 ? gate : 0; v.strike = velocity;
          return;
        }
        // The same key at another pitch is another note: the old one rings out.
        v.gate = false; v.id = -1;
        v = this.slotFor(id, hand, company);
        if (!v) return;
      }
      const note = { id, played, velocity, hand, gate, company, open: true };
      if (v.quiet) this.begin(v, note);
      else { v.next = note; v.cut ||= CUT; } // taken from a sounding voice: that one fades first
    }
    private resetEar(v: Voice) {
      v.contact.fill(0); v.familiar.fill(0); v.relief.fill(0); v.crest.fill(0); v.swing.fill(0); v.rippling = false;
      v.px.fill(0); v.py.fill(0); v.fx.fill(0); v.fy.fill(0); v.fturn.fill(0); v.fpower.fill(0); v.turn.fill(0); v.power.fill(0); v.wide.fill(0); v.beat.fill(0); v.other.fill(0); v.ax.fill(0); v.ay.fill(0);
    }
    private begin(v: Voice, note: NonNullable<Voice['next']>) {
      const { id, played, velocity, hand, gate, company, open } = note;
      v.next = null; v.cut = 0;
      v.id = id; v.hand = hand; v.company = company; v.played = played; v.gate = open; v.left = gate > 0 ? gate : 0; v.fast = false;
      v.home = v.at = this.hands[hand].home(played, company);
      v.sweep = 0;
      v.age = 0; v.attending = -1; v.heard = 0; v.cents = 0; v.rise = v.level = 0; v.turn0 = -1;
      v.mask.fill(1);
      v.was.fill(0); v.amp.fill(0); v.side.fill(0); v.sideWas.fill(0); v.lift.fill(1);
      // Golden-angle start phases keep the crest factor of a chord low.
      for (let p = 0; p < TONES; p++) { const a = 2.399963 * (p + 1) * (p + 2); v.c[p] = Math.cos(a); v.s[p] = Math.sin(a); }
      v.quiet = false;
      this.resetEar(v);
      v.ring.fill(velocity); v.strike = 0;
      this.colour(v, true);
    }

    /** One revolution around the voice's place in the landscape, both ears in opposite directions, turned into levels of its partials. */
    private colour(v: Voice, first = false) {
      const hand = this.hands[v.hand], q = hand.params, { mid1, side1 } = v;
      let mix = 0;
      if (q.terrain > 0) {
        const { re, im, land, ground, worn, cosine, sine, bitRev } = this, now = this.blocks / this.stride;
        const force = Math.sqrt(Math.min(1, first ? 1 : v.level * Math.max(v.ring[0], v.strike)));
        const ry = (q.orbit * ROW * (0.7 + 0.3 * force)) / 12, rx = q.past / (this.stride * this.dt);
        const yc = Math.log2(v.hz / LOW) * ROW - q.lean * ry, turn = q.drift * 0.35 * v.age * ORBIT, apart = (q.width * 0.6 * ORBIT) / TAU, folds = Math.round(q.folds);
        // Everything here is positive or checked to be: |0 stands for floor, and COLUMNS is a power of two.
        const { ground: share, memory } = q, newest = now - 1;
        for (let e = 0; e < 2; e++) {
          const to = e ? im : re, half = turn + e * apart + 0.5;
          for (let j = 0; j < ORBIT; j++) {
            const back = newest - rx * (e ? 1 + cosine[j] : 1 - cosine[j]), x = back > 0 ? back : 0, y = yc + ry * sine[((folds * j + half) | 0) & (ORBIT - 1)];
            let h = 0;
            if (y >= 0 && y < ROWS - 1) {
              const x0 = x | 0, y0 = y | 0, tx = x - x0, ty = y - y0, a = (x0 & (COLUMNS - 1)) * ROWS + y0, b = ((x0 + 1) & (COLUMNS - 1)) * ROWS + y0;
              const p = land[a] + (land[b] - land[a]) * tx, r = land[a + 1] + (land[b + 1] - land[a + 1]) * tx;
              h = p + (r - p) * ty + share * (ground[y0] + (ground[y0 + 1] - ground[y0]) * ty);
              if (memory !== 0) h += memory * (worn[y0] + (worn[y0 + 1] - worn[y0]) * ty);
            }
            to[bitRev[j]] = h;
          }
        }
        // Single 256-point Radix-2 Cooley-Tukey FFT computes both real ears packed into re + i*im.
        for (let size = 2; size <= ORBIT; size <<= 1) {
          const half = size >> 1, step = ORBIT / size;
          for (let i = 0; i < ORBIT; i += size) {
            for (let j = 0, w = 0; j < half; j++, w += step) {
              const u = i + j, t = u + half, wr = cosine[w], wi = -sine[w];
              const tr = re[t] * wr - im[t] * wi, ti = re[t] * wi + im[t] * wr;
              re[t] = re[u] - tr; im[t] = im[u] - ti;
              re[u] += tr; im[u] += ti;
            }
          }
        }
        // Unpack Hermitian-symmetric spectra L[k] and R[k] for k = 1..TONES.
        let sl = 0, sr = 0;
        for (let k = 1; k <= TONES; k++) {
          const nk = ORBIT - k, a = re[k], b = im[k], c = re[nk], d = im[nk];
          const lc = 0.5 * (a + c), ls = 0.5 * (b - d), rc = 0.5 * (b + d), rs = 0.5 * (c - a);
          const l = Math.sqrt(lc * lc + ls * ls), r = Math.sqrt(rc * rc + rs * rs);
          mid1[k - 1] = l; side1[k - 1] = r;
          if (k > 1) { sl += l * l; sr += r * r; }
        }
        mid1[0] = Math.max(mid1[0], 0.5 * Math.sqrt(sl)); side1[0] = Math.max(side1[0], 0.5 * Math.sqrt(sr));
        const el = Math.sqrt(sl + mid1[0] ** 2), er = Math.sqrt(sr + side1[0] ** 2);
        // An orbit over empty ground falls back to the plain tone.
        mix = (q.terrain * (el + er)) / (el + er + 0.02 * ORBIT);
        for (let k = 0; k < TONES; k++) {
          const l = mid1[k] / (el + 1e-9), r = side1[k] / (er + 1e-9), g = mix * hand.shade[k];
          mid1[k] = ((l + r) / 2) * g; side1[k] = ((l - r) / 2) * g;
        }
      } else { mid1.fill(0); side1.fill(0); }
      if (first) { v.wire = hand.wire; v.shine = hand.shine; }
      else if (v.gate) { v.wire += 0.35 * (hand.wire - v.wire); v.shine += 0.35 * (hand.shine - v.shine); }
      const tinted = !q.bow && v.wire + v.shine > 1e-4, { weigh } = this;
      if (tinted) this.tint(v, hand);
      let loud = 0, plain = 0, tint = 0;
      // Low strings of an instrument carry relatively more overtones; without them they are felt rather than heard.
      const rich = q.even * Math.max(0, Math.min(0.6, 0.3 * Math.log2(330 / v.hz)));
      for (let k = 0; k < TONES; k++) {
        const more = rich > 0 ? (k + 1) ** rich : 1;
        mid1[k] = (mid1[k] + (1 - mix) * hand.tilt[k]) * more; side1[k] *= more;
        const f = v.hz * hand.spec[k] * hand.there[k], e = f > 0 ? ear(f) : 0;
        if (tinted) {
          // Heard strength as the note rings now, without and with the gradient.
          const now = (mid1[k] * e * v.ring[Math.min(k, PARTIALS - 1)]) ** 2;
          plain += now; tint += now * weigh[k] * weigh[k];
        }
        loud += (mid1[k] * e) ** 2; if (k < PARTIALS) v.ear2[k] = e * e;
      }
      // The gradient changes the colour, not how loud the note is, wherever X stands.
      if (tinted) { const same = tint > 0 ? Math.min(4, Math.sqrt(plain / tint)) : 1; for (let k = 0; k < TONES; k++) { mid1[k] *= weigh[k] * same; side1[k] *= weigh[k] * same; } }
      // Low notes are heard much more softly at the same level: most of that is given back.
      const want = q.even <= 0 ? 1 : Math.max(0.25, Math.min(3.4, (EVEN / (Math.sqrt(loud) + 1e-6)) ** (0.85 * q.even)));
      v.gain += (first ? 1 : 0.2) * (want - v.gain);
      if (first) { v.mid0.set(mid1); v.side0.set(side1); }
    }
    /** The two poles of the Live Room's Timbre Gradient, as levels of the partials. Wire: a flat bridge, whose crest runs
        down the overtones while the string sounds. Shine: two vowel resonances at fixed pitches that open after the attack. */
    private tint(v: Voice, hand: Hand) {
      const { wire, shine } = v, { weigh } = this, open = 1 - Math.exp(-v.age / 0.18);
      const crest = Math.min(Math.log2(3.2 + 13 * Math.exp(-v.age / 0.7) + 0.8 * Math.sin(1.9 * v.age)), Math.max(1, Math.log2(4200 / v.hz)));
      let last = 1;
      for (let k = 1; k < TONES; k++) if (hand.there[k] > 0.5) last = hand.spec[k];
      // A low note has no overtones where the vowel would be: there the resonances move down into its range.
      const top = Math.log2(v.hz * last), f1 = Math.min(Math.log2((560 + 420 * shine) * (1 + 0.7 * open)), top - 1.6), f2 = Math.min(Math.log2((1600 + 1300 * shine) * (1 + 0.8 * open)), top - 0.4);
      for (let k = 0; k < TONES; k++) {
        const r = hand.spec[k];
        if (!(r > 0)) { weigh[k] = 1; continue; }
        const at = Math.log2(r), f = Math.log2(v.hz) + at;
        const string = (2 ** (0.6 * at) * (k ? 0.8 + 2.4 * bump(at - crest, 0.38) : 0.55)) / (1 + 2 ** (3 * (f - 12.4)));
        const vowel = 0.13 + 2.6 * bump(f - f1, 0.24) + 2 ** (0.5 * at) * 1.9 * bump(f - f2, 0.26);
        weigh[k] = string ** wire * vowel ** shine;
      }
    }
    private slotFor(id: number, hand: number, company: boolean): Voice | null {
      // Evaluate reservations too. A burst of note-ons may arrive during the same cut.
      let free: Voice | null = null, victim: Voice | null = null, particle: Voice | null = null;
      let particles = 0, worst = Infinity, weakest = Infinity;
      const priority = (h: number, extra: boolean) => h === PARTICLES ? 1 : extra ? 2 : this.hands[h].params.bow ? 3 : 4;
      const incoming = priority(hand, company);
      for (const v of this.voices) {
        if (v.quiet) { free ??= v; continue; }
        const n = v.next ?? v;
        if (n.id === id && n.company === company && n.hand === hand) return v;
        const held = v.next ? v.next.open : v.gate;
        const rank = held ? priority(n.hand, n.company) : 0;
        // Prefer releasing voices, then quiet or old ones. Protect a pending
        // attack against other notes of its rank while its predecessor fades.
        const cost = rank * 4 + (v.next ? 2 : v.level - Math.min(1, v.age * 0.001));
        if (n.hand === PARTICLES) {
          particles++;
          if (cost < weakest) { weakest = cost; particle = v; }
        }
        if (rank <= incoming && cost < worst) { worst = cost; victim = v; }
      }
      return hand === PARTICLES && particles >= MAX_PARTICLE_VOICES ? particle : free ?? victim;
    }
    noteOff(id: number, fast = false) { for (const v of this.voices) { if (v.id === id && !v.quiet) { v.gate = false; v.fast ||= fast; } if (v.next?.id === id) v.next.open = false; } }
    /** Moves the played pitch without a new attack. */
    bend(id: number, hz: number) {
      if (hz > 15) for (const v of this.voices) if (v.next?.id === id) v.next.played = hz; else if (v.id === id && v.gate) { v.played = hz; v.home = this.hands[v.hand].home(hz, v.company); }
    }
    allOff(hand = -1, fast = false) { for (const v of this.voices) { if (hand < 0 || v.hand === hand) { v.gate = false; v.fast ||= fast; } if (v.next && (hand < 0 || v.next.hand === hand)) v.next.open = false; } }

    /** Slot of the note a hand takes as fixed. Particles and company carry a chord only when nothing else sounds. */
    private fixed(live: number, hand: number, eldest: boolean) {
      let best = -1, rank = 9, age = -1;
      for (let i = 0; i < live; i++) {
        const v = this.order[i];
        if (this.hands[v.hand].params.bow || (hand >= 0 && v.hand !== hand)) continue;
        const r = (v.gate ? 0 : 4) + (v.company ? 2 : 0) + (hand < 0 && v.hand === PARTICLES ? 1 : 0);
        if (r < rank || (eldest && r === rank && v.age > age)) { rank = r; best = v.slot; age = v.age; }
      }
      return best;
    }

    private control() {
      const { dt, order, low } = this;
      this.blocks++;
      this.keyEnvelope += (this.keyPeak > this.keyEnvelope ? this.attackTrace : this.smooth) * (this.keyPeak - this.keyEnvelope);
      this.keyPeak = 0;
      this.particleEnvelope += (this.particlePeak > this.particleEnvelope ? this.attackTrace : this.smooth) * (this.particlePeak - this.particleEnvelope);
      this.particlePeak = 0;
      const column = this.blocks % this.stride === 0 ? ((this.blocks / this.stride) % COLUMNS) * ROWS : -1;
      if (column >= 0) { this.land.fill(0, column, column + ROWS); for (let y = 0; y < ROWS; y++) this.worn[y] *= this.forget; }
      let matchSweeps = false;
      for (let h = 0; h < HANDS; h++) {
        const a = this.hands[h], q = a.params;
        if (!q.bow && q.imprint !== 0 && q.listen !== 'outside') matchSweeps = true;
        a.glide(0.05); a.pulse += a.beat * dt; a.was = a.now;
        const target = a.params.bow ? 0 : a.params.level * Math.max(0, a.params.audible);
        a.now += 0.1 * (target - a.now);
        if (target === 0 && a.now < 1e-5) a.now = 0;
        // A solo wave is playable along X too. Tilt around the lower partials
        // while the same gesture moves shared components from bloom to carve.
        if (h === 0) a.brightness += this.attackTrace * (Math.abs(a.params.imprint) * a.motion - a.brightness);
        if (a.params.bow) {
          // The existing X gradient focuses a broad bow down to a single line.
          a.aperture += this.attackTrace * (PARTIALS - (PARTIALS - 1) * a.motion - a.aperture);
        } else {
          a.aperture += this.attackTrace * (PARTIALS - a.aperture);
        }
      }
      let live = 0;
      this.sweeps = 0;
      this.rest++;
      for (let i = 0; i < VOICES; i++) {
        const v = this.voices[i];
        if (v.next && v.cut <= 0) this.begin(v, v.next);
        if (v.quiet) continue;
        this.rest = 0;
        // 5 ms: a pointer moves in steps, a pitch must not.
        const before = v.at;
        if (Math.abs(v.home - before) < 1e-6 * v.home) v.at = v.home; else v.at += 0.12 * (v.home - before);
        const speedOct = before > 0 && before !== v.at ? Math.abs(Math.log2(v.at / before)) / dt : 0;
        const speed = Math.max(0, Math.min(1, (speedOct - 0.12) / 0.35));
        v.sweep += (speed > v.sweep ? this.attackTrace : this.sweepDecay) * (speed - v.sweep);
        if (matchSweeps && v.sweep >= 0.04 && v.level >= 0.02) this.glides(v);
        // One voice per block: the load stays even.
        if ((this.blocks + i) % VOICES === 0) this.colour(v);
        let k = live++;
        while (k > 0 && order[k - 1].at > v.at) { order[k] = order[k - 1]; k--; }
        order[k] = v;
      }
      // One note is the musician's fixed point, unless the reference is a recording.
      for (let h = 0; h < HANDS; h++) { const q = this.hands[h].params; low[h] = q.listen === 'outside' ? -1 : this.fixed(live, q.listen === 'own' ? h : -1, q.stays === 'eldest'); }
      let rank = 0;
      for (let i = 0; i < live; i++) {
        const v = order[i], hand = this.hands[v.hand], q = hand.params;
        v.ref = q.bow ? -1 : low[v.hand];
        const fixed = v.ref === v.slot;
        // Wave Starter's horizontal gradient can turn resonance into its negative.
        const imprint = v.hand === 0 ? q.imprint * (1 - 2 * hand.motion) : q.imprint;
        const fieldDepth = v.hand === 0 && (q.listen === 'all' || q.listen === 'other')
          ? q.particles * this.particleEnvelope / (this.particleEnvelope + 0.025) : 0;
        v.heldLowest = fixed;
        v.ratio = fixed || q.bow ? 1 : q.pattern.length ? q.pattern[rank++ % q.pattern.length] : 1;
        v.rate = hand.beat * v.ratio;
        v.age += dt;
        if (v.left > 0 && (v.left -= dt) <= 0) { v.left = 0; v.gate = false; }
        const f = v.hz;
        this.peak = 0;
        if (q.bow) this.settle(v, hand, q, f, fixed, -1, 0);
        else this.hear(v, hand, q, f, fixed, imprint, fieldDepth);
        this.emit(v, hand, q, fixed, column);
      }
    }
    /** Enters the partials of a gliding voice into the sorted table. */
    private glides(v: Voice) {
      const hand = this.hands[v.hand], hz = v.hz, limit = Math.min(PARTIALS, Math.ceil(hand.aperture)), { sweepHz, sweepStrength, sweepOf } = this;
      for (let k = 0; k < limit; k++) {
        if (hand.spec[k] <= 0 || hand.there[k] <= 0) continue;
        const at = hz * hand.spec[k];
        let i = this.sweeps++;
        while (i > 0 && sweepHz[i - 1] > at) { sweepHz[i] = sweepHz[i - 1]; sweepStrength[i] = sweepStrength[i - 1]; sweepOf[i] = sweepOf[i - 1]; i--; }
        sweepHz[i] = at; sweepOf[i] = v.slot;
        sweepStrength[i] = Math.min(1, v.level * v.ring[k] * 1.4) * Math.min(1, hand.aperture - k) * v.sweep;
      }
    }
    /** How strongly a gliding partial of another voice touches the pitch fp right now, 0..1. */
    private met(v: Voice, hand: Hand, q: Params, fp: number) {
      const { sweepHz, sweepStrength, sweepOf, sweeps } = this, lo = fp / hand.sweepRatio, hi = fp * hand.sweepRatio;
      let from = 0, to = sweeps, direct = 0;
      while (from < to) { const mid = (from + to) >> 1; if (sweepHz[mid] <= lo) from = mid + 1; else to = mid; }
      for (let k = from; k < sweeps && sweepHz[k] < hi; k++) {
        const strength = sweepStrength[k], u = sweepOf[k], own = this.voices[u].hand === v.hand;
        if (strength <= direct || u === v.slot || (q.listen === 'own' && !own) || (q.listen === 'other' && own) || (q.listen === 'lowest' && u !== v.ref)) continue;
        const dist = hand.sweepCents * Math.log2(sweepHz[k] / fp);
        direct = Math.max(direct, (1 - dist * dist) ** 2 * strength);
      }
      return direct;
    }
    /** What a voice hears at each of its partials, which beat it attends to, and where that draws its pitch. */
    private hear(v: Voice, hand: Hand, q: Params, f: number, fixed: boolean, imprint: number, fieldDepth: number) {
      const { px, py, fx, fy, ax, ay } = v, { pole, fine, smooth } = this, cycle = TAU * this.dt;
      let best = -1, bestW = 0, sum = 0, push = 0;
      for (let p = 0; p < PARTIALS; p++) {
        const r = hand.spec[p] * (hand.there[p] > 0 ? 1 : 0);
        // Listen: four gentle low-pass poles behind the demodulator.
        const o = p * POLES, lx = px[o + 3], ly = py[o + 3];
        const x0 = px[o] += pole * (ax[p] / BLOCK - px[o]), y0 = py[o] += pole * (ay[p] / BLOCK - py[o]);
        const mx = px[o + 1] += pole * (x0 - px[o + 1]), my = py[o + 1] += pole * (y0 - py[o + 1]);
        const x2 = px[o + 2] += pole * (mx - px[o + 2]), y2 = py[o + 2] += pole * (my - py[o + 2]);
        const x = px[o + 3] += pole * (x2 - px[o + 3]), y = py[o + 3] += pole * (y2 - py[o + 3]);
        ax[p] = ay[p] = 0;
        v.wide[p] += smooth * (mx * mx + my * my - v.wide[p]);
        v.turn[p] += smooth * (y * lx - x * ly - v.turn[p]);
        const power = v.power[p] += smooth * (x * x + y * y - v.power[p]);
        const other = v.other[p] = 2 * Math.sqrt(power);
        const coarse = power > 1e-12 ? v.turn[p] / power / cycle : 0;
        const g = p * 2, gx = fx[g + 1], gy = fy[g + 1];
        const a0 = fx[g] += fine * (x - fx[g]), b0 = fy[g] += fine * (y - fy[g]);
        const a = fx[g + 1] += fine * (a0 - gx), b = fy[g + 1] += fine * (b0 - gy);
        v.fturn[p] += smooth * (b * gx - a * gy - v.fturn[p]);
        v.fpower[p] += smooth * (a * a + b * b - v.fpower[p]);
        const near = Math.max(0, Math.min(1, (13 - Math.abs(coarse)) / 4));
        const beat = v.fpower[p] > 1e-13 ? coarse + near * (v.fturn[p] / v.fpower[p] / cycle - coarse) : coarse;
        v.beat[p] = beat;
        const mine = v.amp[p];
        // Reach counts from the PLAYED pitch. Measured from where the voice is now, a target
        // that was too far away would come into reach as soon as the voice leaned towards it.
        const away = (beat + (f - v.at) * r) / (v.at * r * hand.range + 1e-9), away2 = away * away, fast2 = (beat / 24) * (beat / 24);
        const inside = Math.max(0, 1 - away2 * away2 * away2) * Math.max(0, 1 - fast2 * fast2);
        // Would a single tone at that rate explain the energy two poles earlier? If not, this
        // is leakage from a neighbour outside the channel, and the ear must not follow it.
        const slope = coarse / CORNER, loss = 1 + slope * slope, clear = (power * loss * loss) / (v.wide[p] + 1e-15);
        const trust = Math.max(0, Math.min(1, (clear - 0.45) / 0.3));
        const heard = r > 0 && other > 6e-4 && mine > 6e-5 && v.age > 3 * this.lag ? inside * trust : 0;
        const want = 1 + 3 * q.focus * heard * Math.min(1, other / (mine + 1e-9));
        v.lift[p] += this.lifting * (want - v.lift[p]);
        // A moving bow paints the actual partials of a held note. Measure
        // absolute input, independent of the gain we're about to change.
        // Repeated contact adapts, a new crossing gets the full accent.
        if (q.imprint !== 0) this.touch(v, hand, q, p, r > 0 ? f * r : 0, inside * trust, 4 * (x * x + y * y), imprint, fieldDepth);
        if (!heard) continue;
        // Audible depth of a beat between amplitudes a and b goes with their product.
        const w = heard * mine * other * (p === v.attending ? 1.6 : 1);
        const e = (beat - this.target(v, p)) / r;
        sum += w; push += w * e;
        if (w > bestW) { bestW = w; best = p; }
      }
      // Silence must not end in very slow tiny numbers.
      for (let o = 3; o < PARTIALS * POLES; o += POLES) if (Math.abs(px[o]) + Math.abs(py[o]) < 1e-30) px[o - 3] = px[o - 2] = px[o - 1] = px[o] = py[o - 3] = py[o - 2] = py[o - 1] = py[o] = 0;
      this.settle(v, hand, q, f, fixed, best, best < 0 ? 0 : push / sum);
    }
    /** Draws the pitch of a voice towards the beat it attends to, or home. `all`: what every audible beat together asks for. */
    private settle(v: Voice, hand: Hand, q: Params, f: number, fixed: boolean, best: number, all: number) {
      const { dt } = this;
      v.attending = best;
      v.heard = best < 0 ? 0 : v.beat[best];
      if (best >= 0) v.angle = this.phase(v, best);
      if (fixed || !q.ears || q.pull <= 0) v.cents *= Math.exp(-dt / 0.2);
      else if (best < 0) {
        // Another voice stopped: go home. A recording fades by nature: keep what was found.
        if (q.listen !== 'outside') v.cents *= Math.exp(-dt / 1.2);
      }
      else {
        const e = q.attend === 'every' ? all : (v.beat[best] - this.target(v, best)) / hand.spec[best];
        const speed = 7 * q.pull * q.pull;
        const step = (1200 / Math.LN2) * (e / f) * speed * dt;
        const cap = 400 * dt; // no faster than 400 cents per second
        v.cents += Math.max(-cap, Math.min(cap, step));
      }
      v.cents = Math.max(-q.leash, Math.min(q.leash, v.cents));
    }
    /** One partial of a voice is touched, or misses what it was used to. `tonal`: how surely a partial of another voice is meant. */
    private touch(v: Voice, hand: Hand, q: Params, p: number, fp: number, tonal: number, energy: number, imprint: number, fieldDepth: number) {
      // A noisy impact may have no stable pitch. Its real amplitude gates
      // the measured spatial field while tonal matches keep their own detail.
      const direct = fp > 0 && this.sweeps > 0 && q.listen !== 'outside' ? this.met(v, hand, q, fp) : 0;
      const match = fp > 0 ? Math.max(fieldDepth * this.field[p], direct, tonal * energy / (energy + 0.0036)) : 0;
      const fresh = match * (1 - 0.55 * v.familiar[p]);
      // Asymmetric habituation: builds at 0.55 s so short touches leave no afterimage,
      // decays slower (0.95 s) so normal 0.85-1.5 s musical releases still sing back.
      v.familiar[p] += (match > v.familiar[p] ? this.habituationUp : this.habituationDown) * (match - v.familiar[p]);
      const before = v.contact[p];
      v.contact[p] += (fresh > before ? this.attackTrace : hand.releaseTrace) * (fresh - before);
      if (q.ripple > 0 && v.contact[p] > before) this.push(v, p, imprint * (v.contact[p] - before));
      // What was there long enough to be expected and is now missing. Mature threshold
      // keeps brief touches clean while giving sustained releases a vivid rebound.
      const mature = Math.max(0, (v.familiar[p] - 0.22) / 0.78);
      const drop = Math.max(0, v.familiar[p] - match);
      const missing = q.after > 0 ? q.after * Math.min(1.25, 1.45 * drop * mature) : 0;
      v.relief[p] = imprint * (v.contact[p] - missing);
      this.peak = Math.max(this.peak, v.relief[p]);
    }
    /** Envelope, levels and rotors of a voice for the block to come. */
    private emit(v: Voice, hand: Hand, q: Params, fixed: boolean, column: number) {
      const { dt } = this;
      const fall = v.fast ? Math.min(0.04, q.release) : q.release, k0 = 1 - Math.exp(-dt / (v.gate ? Math.max(0.002, q.attack) / 5 : fall / 5));
      v.rise += k0 * ((v.gate ? 1 : 0) - v.rise);
      v.level += k0 * (v.rise - v.level);
      const rise = v.strike > 0 ? 1 - Math.exp((-3 * dt) / Math.max(0.006, q.attack)) : 0;
      if (v.cut > 0) v.cut--;
      const env = v.level * v.gain * (v.next ? 0.5 - 0.5 * Math.cos((Math.PI * v.cut) / CUT) : 1);
      let loud = 0;
      const now = v.hz;
      const shaped = !q.bow && q.imprint !== 0;
      if (shaped) this.shape(v, q, this.peak);
      for (let p = 0; p < TONES; p++) {
        const r = hand.spec[p];
        // Subtle pitch micro-shimmer follows the overtone ripple crest so the wave stays audible in dense mixes.
        const shimmer = p < PARTIALS && v.rippling && q.ripple > 0 ? 1 + 0.0026 * q.ripple * v.crest[p] : 1;
        const fp = now * r * shimmer;
        if (p < PARTIALS) {
          if (!shaped && !q.bow && v.mask[p] !== 1) {
            v.mask[p] += this.attackTrace * (1 - v.mask[p]);
            if (Math.abs(1 - v.mask[p]) < 1e-6) v.mask[p] = 1;
          }
          v.ring[p] *= hand.fade[p];
          if (rise) v.ring[p] += rise * (v.strike - v.ring[p]);
        }
        v.mid0[p] += 0.05 * (v.mid1[p] - v.mid0[p]); v.side0[p] += 0.05 * (v.side1[p] - v.side0[p]);
        v.was[p] = v.amp[p]; v.sideWas[p] = v.side[p];
        const g = hand.there[p] > 0 ? (p < PARTIALS ? v.ring[p] * v.lift[p] * v.mask[p] : v.ring[PARTIALS - 1]) * env * hand.there[p] * Math.max(0, Math.min(1, (0.45 * this.sr - fp) / (0.05 * this.sr))) : 0;
        const gain = q.bow ? g * Math.max(0, Math.min(1, hand.aperture - p))
          : hand.brightness > 0.00001 ? g * (1 + hand.brightness * (1.55 * p / (p + 4) - 0.38)) : g;
        v.amp[p] = v.mid0[p] * gain; v.side[p] = v.side0[p] * gain;
        if (p >= PARTIALS && v.amp[p] < 2e-5) v.amp[p] = v.side[p] = 0; // far below hearing: not worth computing
        loud += v.amp[p];
        if (v.amp[p] === 0 && v.was[p] === 0) continue;
        if (fp !== v.fp[p]) { v.fp[p] = fp; const w = (TAU * fp) / this.sr; v.dc[p] = Math.cos(w); v.ds[p] = Math.sin(w); }
        const m = 1.5 - 0.5 * (v.c[p] * v.c[p] + v.s[p] * v.s[p]); // keep the rotor on the unit circle
        v.c[p] *= m; v.s[p] *= m;
      }
      if (rise && Math.abs(v.ring[PARTIALS - 1] - v.strike) < 0.03 * v.strike) v.strike = 0;
      // The lowest voice stands in the middle. Who that is can change at any time: glide there.
      const th = fixed ? 0 : (Math.PI / 4) * q.width;
      if (v.turn0 < 0) { v.turn0 = th; v.th[2] = Math.cos(th); v.th[3] = Math.sin(th); }
      v.turn0 += 0.02 * (th - v.turn0);
      v.th[0] = v.th[2]; v.th[1] = v.th[3]; v.th[2] = Math.cos(v.turn0); v.th[3] = Math.sin(v.turn0);
      if (!q.bow && column >= 0) {
        const h = Math.min(1, 1.4 * v.level * v.ring[0]);
        if (h > 0.01) {
          const row = Math.log2(now / LOW) * ROW;
          // Write fundamental + 2nd & 3rd overtone ridges so terrain orbits excite upper partials (6..24).
          this.ridge(this.land, column, row, h);
          this.ridge(this.land, column, row + ROW, 0.45 * h);
          this.ridge(this.land, column, row + 1.5849625 * ROW, 0.25 * h);
          this.wear(row, h);
        }
      }
      if (loud < 5e-5 && v.age > 0.1 && !v.next && (!v.gate || q.decay > 0)) { v.quiet = true; v.gate = false; }
    }
    /** A contact strikes the row of partials. Spread over three, so that it runs instead of ringing between neighbours. */
    private push(v: Voice, p: number, x: number) {
      v.crest[p] += x; v.rippling = true;
      if (p > 0) v.crest[p - 1] += 0.5 * x;
      if (p < PARTIALS - 1) v.crest[p + 1] += 0.5 * x;
    }
    /** Levels of the partials from their relief: which come forward, which step back, and where the difference goes. */
    private shape(v: Voice, q: Params, peak: number) {
      const { dt, heardPower, open, given, passed } = this, { crest, swing, relief, mask } = v;
      if (v.rippling) {
        // A wave on a row of twelve with free ends. RUN * dt stays below 0.03, far from its limit of 1.
        const keep = Math.exp(-dt / SETTLE), pull = RUN * RUN * dt;
        let most = 0;
        for (let p = 0; p < PARTIALS; p++) swing[p] = keep * (swing[p] + pull * ((p ? crest[p - 1] : crest[p]) - 2 * crest[p] + (p < PARTIALS - 1 ? crest[p + 1] : crest[p])));
        for (let p = 0; p < PARTIALS; p++) { crest[p] = Math.max(-1.5, Math.min(1.5, keep * crest[p] + dt * swing[p])); most = Math.max(most, Math.abs(crest[p]), Math.abs(swing[p]) / RUN); }
        if (most < 1e-4) { crest.fill(0); swing.fill(0); v.rippling = false; }
      }
      const d = q.displace;
      let whole = 0, left = 0, carry = 0;
      if (d > 0) {
        // Each partial gives up part of its heard power. It passes partials that are closed themselves and stays at
        // the next open ones, half of it upwards and half downwards.
        for (let p = 0; p < PARTIALS; p++) {
          const s = Math.max(0, Math.min(1, 1 - 0.9 * (peak - Math.max(0, relief[p])) + 0.97 * Math.min(0, relief[p])));
          const e = (v.mid0[p] * v.ring[p] * v.lift[p]) ** 2 * v.ear2[p];
          whole += heardPower[p] = e; open[p] = e > 0 ? s ** 6 : 0; given[p] = e * s * s;
        }
        for (let p = 0; p < PARTIALS; p++) { const e = heardPower[p], kept = given[p], got = carry * open[p]; carry += (e - kept) / 2 - got; passed[p] = got; }
        for (let p = PARTIALS - 1; p >= 0; p--) { const lost = heardPower[p] - given[p], got = carry * open[p]; carry += lost / 2 - got; given[p] += passed[p] + got; }
      }
      for (let p = 0; p < PARTIALS; p++) {
        const forward = Math.max(0, relief[p]), back = Math.min(0, relief[p]);
        let goal = Math.max(0, 1 + 3.2 * forward - 0.9 * peak + 0.97 * back);
        if (d > 0 && heardPower[p] > 0) goal += d * (Math.min(MOST, Math.sqrt(given[p] / heardPower[p])) - goal);
        if (v.rippling && q.ripple > 0) goal *= Math.exp((1.95 + 0.08 * p) * q.ripple * crest[p]);
        open[p] = goal; left += goal * goal * heardPower[p];
      }
      // The rest that found no open partial, and what the ripple added or took, is shared by all.
      const even = d > 0 && left > 0 ? (whole / left) ** (d / 2) : 1;
      for (let p = 0; p < PARTIALS; p++) mask[p] += this.attackTrace * (Math.min(MOST, open[p] * even) - mask[p]);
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
    renderHands(outs: readonly Float32Array[], from = 0, to = outs[0].length, inputs?: readonly Float32Array[][]) {
      for (let i = from; i < to;) {
        if (this.n <= 0) { this.limit(); this.control(); this.n = BLOCK; }
        const count = Math.min(this.n, to - i);
        this.run(outs, i, count, inputs);
        this.n -= count; i += count;
      }
    }
    /** Looks at the block that was finished last. Its peak goes out AHEAD - 1 blocks later; by then the gain has glided to what it needs.
        Without waveshaping: distortion would add beats nobody asked for. Every hand has its own, so none pushes another down. */
    private limit() {
      for (let h = 0; h < HANDS; h++) {
        const q = this.hands[h], { need, goals } = q, o = h * LINE + (AHEAD - 1) * BLOCK;
        let top = 0;
        for (let i = o; i < o + BLOCK; i++) top = Math.max(top, Math.abs(this.mixL[i]), Math.abs(this.mixR[i]));
        need.copyWithin(0, 1); need[AHEAD - 1] = Math.min(1, 0.89 / (top * OUT + 1e-9));
        const before = goals[AHEAD - 2];
        goals.copyWithin(0, 1);
        let least = before + (1 - before) * 0.002, sum = 0;
        for (let i = 0; i < AHEAD; i++) least = Math.min(least, need[i]);
        goals[AHEAD - 2] = least;
        for (let i = 0; i < AHEAD - 1; i++) sum += goals[i];
        q.limiter0 = q.limiter; q.limiter = sum / (AHEAD - 1);
      }
    }
    /** `count` samples with fixed control values: sound first, voice by voice, then listening. */
    private run(outs: readonly Float32Array[], at: number, count: number, inputs?: readonly Float32Array[][]) {
      const { voices, own, sum, sums, mixL, mixR, hands, ext } = this, split = outs.length >= HANDS * 2, pairs = split ? HANDS : 1;
      const start = BLOCK - this.n, line = LINE - BLOCK + start;
      // The compiled loops take samples in pairs.
      const native = count & 1 ? null : this.native, X = this.x, Y = this.y, Z = this.z, args = this.args;
      sum.fill(0); sums.fill(0); this.bow.fill(0);
      for (let k = 0; k < VOICES; k++) {
        const v = voices[k], o = k * BLOCK;
        if (v.quiet) { own.fill(0, o, o + BLOCK); continue; }
        const hand = hands[v.hand], silent = hand.params.bow && hand.was === 0;
        X.fill(0); Y.fill(0); Z.fill(0);
        if (native) {
          native.tones(v.place, (silent ? this.bow : X).byteOffset, Y.byteOffset, Z.byteOffset, start, count, hand.params.bow ? 1 : 0);
          if (silent) continue;
          const th = v.th, m = ((split ? v.hand : 0) * LINE + line) * 8, bow = hand.params.bow;
          args[1] = (hand.now - hand.was) / BLOCK; args[0] = hand.was + args[1] * start;
          args[3] = (th[2] - th[0]) / BLOCK; args[2] = th[0] + args[3] * start;
          args[5] = (th[3] - th[1]) / BLOCK; args[4] = th[1] + args[5] * start;
          native.spread(X.byteOffset, Y.byteOffset, Z.byteOffset, own.byteOffset + o * 8, (bow ? this.bow : sum).byteOffset, bow ? 0 : sums.byteOffset + v.hand * BLOCK * 8, mixL.byteOffset + m, mixR.byteOffset + m, count);
          continue;
        }
        let low = 0, high = 0, wide = false;
        for (let p = 0; p < TONES; p++) {
          if (v.was[p] === 0 && v.amp[p] === 0) continue;
          if (p < PARTIALS) { this.lower[low++] = p; if (v.sideWas[p] !== 0 || v.side[p] !== 0) wide = true; }
          else this.upper[high++] = p;
        }
        if (low & 1) this.lower[low] = TONES;
        if (high & 1) this.upper[high] = TONES;
        if (silent) for (let j = 0; j < low; j += 2) airPair(v, this.lower[j], this.lower[j + 1], start, count, this.bow, Z);
        else if (wide) for (let j = 0; j < low; j += 2) voicePair(v, this.lower[j], this.lower[j + 1], start, count, X, Y, Z);
        else for (let j = 0; j < low; j += 2) voicePairMono(v, this.lower[j], this.lower[j + 1], start, count, X, Y);
        // Nobody listens with the partials of a bow: they are advanced here.
        if (hand.params.bow && !silent) for (let j = 0; j < low; j++) turnOn(v, this.lower[j], count);
        for (let j = 0; j < high; j += 2) airPair(v, this.upper[j], this.upper[j + 1], start, count, silent ? this.bow : X, Z);
        if (silent) continue;
        const m = (split ? v.hand : 0) * LINE + line, h = v.hand * BLOCK, th = v.th;
        const g0 = hand.was, dg = (hand.now - g0) / BLOCK, dx = (th[2] - th[0]) / BLOCK, dy = (th[3] - th[1]) / BLOCK;
        let g = g0 + dg * start, tx = th[0] + dx * start, ty = th[1] + dy * start;
        for (let i = 0; i < count; i++) {
          const x = X[i], y = Y[i];
          g += dg; tx += dx; ty += dy;
          own[o + i] = x;
          if (hand.params.bow) this.bow[i] += x;
          else { sum[i] += x; sums[h + i] += x; }
          mixL[m + i] += g * (x * tx - y * ty + Z[i]); mixR[m + i] += g * (x * tx + y * ty - Z[i]);
        }
      }
      const wave = hands[0].params;
      const room = !wave.bow && (wave.listen === 'all' || wave.listen === 'other') && (wave.keys || wave.particles);
      if (room) {
        const keys = inputs?.[0]?.[0], particles = inputs?.[1]?.[0];
        for (let i = 0; i < count; i++) {
          const key = keys ? keys[at + i] : 0, dust = particles ? particles[at + i] : 0;
          // Internal Schwebwerk voices are already present at oscillator level.
          // Bring external post-EQ sound into that range, once, for analysis only.
          this.peers[i] = (wave.keys * key + wave.particles * dust) / OUT;
          this.keyPeak = Math.max(this.keyPeak, Math.abs(key), OUT * Math.abs(sums[BLOCK + i]));
          this.particlePeak = Math.max(this.particlePeak, Math.abs(dust), OUT * Math.abs(sums[PARTICLES * BLOCK + i]));
        }
      }
      ext.fill(0);
      if (this.outside) {
        const level = hands[0].params.outside;
        for (let i = 0; i < count; i++) {
          const x = ext[i] = this.outside[this.outsideAt];
          if (++this.outsideAt >= this.outside.length) this.outsideAt = 0;
          mixL[line + i] += x * level; mixR[line + i] += x * level;
        }
      }
      for (let k = 0; k < VOICES; k++) {
        const v = voices[k];
        if (v.quiet) continue;
        const q = hands[v.hand].params, listen = q.listen, o = k * BLOCK;
        if (q.bow) continue;
        if (native) {
          const none = own.byteOffset + VOICES * BLOCK * 8, mine = own.byteOffset + o * 8, all = sum.byteOffset, same = sums.byteOffset + v.hand * BLOCK * 8;
          const bows = q.imprint ? this.bow.byteOffset : none, near = room && v.hand === 0 ? this.peers.byteOffset : none;
          if (listen === 'outside') native.gather(X.byteOffset, ext.byteOffset, none, none, none, near, count);
          else if (listen === 'lowest') native.gather(X.byteOffset, v.ref === k || v.ref < 0 ? none : own.byteOffset + v.ref * BLOCK * 8, none, none, none, near, count);
          else if (listen === 'own') native.gather(X.byteOffset, same, mine, none, none, near, count);
          else if (listen === 'other') native.gather(X.byteOffset, all, same, bows, none, near, count);
          else native.gather(X.byteOffset, all, mine, ext.byteOffset, bows, near, count);
          native.hear(v.place, X.byteOffset, count);
          continue;
        }
        if (listen === 'outside') X.set(ext);
        else if (listen === 'lowest') { const r = v.ref === k || v.ref < 0 ? VOICES * BLOCK : v.ref * BLOCK; for (let i = 0; i < count; i++) X[i] = own[r + i]; }
        else if (listen === 'own') { const h = v.hand * BLOCK; for (let i = 0; i < count; i++) X[i] = sums[h + i] - own[o + i]; }
        else if (listen === 'other') {
          const h = v.hand * BLOCK;
          for (let i = 0; i < count; i++) X[i] = sum[i] - sums[h + i] + (q.imprint ? this.bow[i] : 0);
        }
        else for (let i = 0; i < count; i++) X[i] = sum[i] - own[o + i] + ext[i] + (q.imprint ? this.bow[i] : 0);
        if (room && v.hand === 0) for (let i = 0; i < count; i++) X[i] += this.peers[i];
        let waits = -1;
        for (let p = 0; p < PARTIALS; p++) {
          if (v.was[p] === 0 && v.amp[p] === 0) continue;
          if (count & 1) hearOne(v, p, count, X);
          else if (waits < 0) waits = p;
          else { hearPair(v, waits, p, count, X); waits = -1; }
        }
        if (waits >= 0) hearOne(v, waits, count, X);
      }
      for (let h = 0; h < pairs; h++) {
        const q = hands[h], m = h * LINE + start, l = outs[h * 2], r = outs[h * 2 + 1];
        const g0 = q.limiter0, dg = (q.limiter - g0) / BLOCK;
        for (let i = 0; i < count; i++) { const g = OUT * (g0 + dg * (start + i + 1)); l[at + i] = mixL[m + i] * g; r[at + i] = mixR[m + i] * g; }
      }
      if (start + count === BLOCK) for (let h = 0; h < pairs; h++) {
        const o = h * LINE;
        mixL.copyWithin(o, o + BLOCK, o + LINE); mixR.copyWithin(o, o + BLOCK, o + LINE);
        mixL.fill(0, o + LINE - BLOCK, o + LINE); mixR.fill(0, o + LINE - BLOCK, o + LINE);
      }
    }
    view(): VoiceView[] {
      return this.voices.filter((v) => !v.quiet).map((v) => {
        const p = v.attending, a = p < 0 ? 0 : v.amp[p], b = p < 0 ? 0 : v.other[p];
        const q = this.hands[v.hand].params;
        const room = v.hand === 0 && !q.bow && (q.keys || q.particles)
          ? { keys: this.keyEnvelope, particles: this.particleEnvelope, imprint: q.imprint * (1 - 2 * this.hands[0].motion) } : undefined;
        return { room, bow: q.bow, contacts: q.imprint ? Array.from(v.contact) : undefined, levels: q.imprint ? Array.from(v.mask) : undefined, slot: v.slot, id: v.id, hand: v.hand, company: v.company, home: v.home, cents: v.cents, level: v.level, fixed: v.heldLowest, attending: p, heard: v.heard, angle: v.angle, depth: a && b ? Math.min(a, b) / Math.max(a, b) : 0, age: v.age };
      });
    }
  }
  /** Plays everything the engine can do once, unheard, on an engine of its own. The browser translates a function into fast code only
      after it has run for a while, and starts over when something happens in it for the first time. Without this, the first notes of a
      concert, and the first use of every feature, take up to six times as long as all later ones, and that is longer than there is.
      `step` is one block: little enough to run beside sounding voices. */
  const PASSES = 6, SCENE = 30;
  class Rehearsal {
    private readonly engine: Engine;
    private readonly outs = Array.from({ length: HANDS * 2 }, () => new Float32Array(BLOCK));
    private readonly inputs = [[new Float32Array(BLOCK)], [new Float32Array(BLOCK)]];
    private readonly outside = new Float32Array(3 * BLOCK);
    private at = 0;
    private readonly scenes: Partial<Params>[] = [
      { listen: 'all', imprint: 0, terrain: 0, pattern: [1, 1.5, 2], beat: 1.5, sync: 0.5, company: 1207.5, decay: 0 },
      { listen: 'all', imprint: 0.7, ripple: 0.6, after: 0.5, displace: 0.6, keys: 0.5, particles: 0.5, decay: 2.5, motion: 1.5, company: 0 },
      { listen: 'other', imprint: -0.7, ripple: 0, after: 0.8, displace: 0, attend: 'every' },
      { listen: 'lowest', imprint: 0.5, displace: 0.9, stays: 'eldest', attend: 'strongest', spacing: 1.05, motion: 0 },
      { listen: 'own', terrain: 0.9, memory: 0.5, folds: 3, imprint: 0, pattern: [1], stays: 'lowest', spacing: 1, spectrum: [1, 2.7565, 5.4039, 8.933, 13.344, 18.638] },
      { bow: true, imprint: 0.5, listen: 'all', terrain: 0, spectrum: DEFAULTS.spectrum },
      { bow: false, listen: 'outside', imprint: 0.4, even: 1 },
      { listen: 'all', imprint: 0, ears: false, width: 0, audible: 0, even: 0 },
      { ears: true, terrain: 0.5, width: 0.6, audible: 1, imprint: 0.3, ripple: 0.4 },
    ];
    constructor(sr: number) {
      this.engine = new Engine(sr);
      this.engine.setGround([110, 165, 220, 330, 440]);
      for (let i = 0; i < this.outside.length; i++) this.outside[i] = 0.2 * Math.sin(0.06 * i);
      for (let i = 0; i < BLOCK; i++) this.inputs[0][0][i] = this.inputs[1][0][i] = 0.1 * Math.sin(0.06 * i);
    }
    get done() { return this.at >= PASSES * SCENE * this.scenes.length; }
    step() {
      const e = this.engine, scene = Math.floor(this.at / SCENE), t = this.at++ % SCENE, hand = scene % HANDS, note = scene * 4;
      if (t === 0) {
        const s = this.scenes[scene % this.scenes.length];
        // Every other scene gives the hands different roles, as two players with two sounds would.
        for (let h = 0; h < HANDS; h++) e.set(h === 0 || scene & 1 ? s : this.scenes[(scene + 4 * h) % this.scenes.length], h);
        e.setOutside(s.listen === 'outside' ? this.outside : null);
        for (const h of e.hands) { h.motion = scene & 1 ? 0.7 : 0; h.wire = scene & 2 ? 0.6 : 0; h.shine = scene & 4 ? 0.6 : 0; }
      }
      if (t % 7 === 0) e.noteOn(note + (t / 7) % 4, 110 * 2 ** (((scene * 5 + t) % 24) / 12), 0.7, (hand + t / 7) % HANDS, t === 14 ? 0.01 : 0);
      if (t === 9) e.noteOn(note, 110 * 2 ** (((scene * 5) % 24) / 12), 0.8, hand); // struck again
      if (t > 10) e.bend(note + 1, 165 * 2 ** ((scene % 5) / 12 + t / 400));
      if (t === 20) e.noteOff(note + 1, (scene & 1) === 1);
      if (t === 24) { e.noteOff(note); e.setField(this.outside.subarray(0, PARTIALS)); }
      if (t === SCENE - 1 && scene % 9 === 8) { e.allOff(-1, true); e.advanceSilence(BLOCK * STRIDE); }
      e.renderHands(this.outs, 0, BLOCK, this.inputs);
    }
  }
  return { VOICES, PARTIALS, TONES, BLOCK, HANDS, PARTICLES, ROW, LOW, SPLIT_HZ, DEFAULTS, wish, Voice, Hand, Engine, Rehearsal };
}

/** Without the compiled loops: for the editor, which only reads constants, and for tests. */
export const { VOICES, PARTIALS, TONES, BLOCK, HANDS, PARTICLES, ROW, LOW, SPLIT_HZ, DEFAULTS, wish, Voice, Engine } = engineModule();
export type Voice = InstanceType<typeof Voice>;
export type Engine = InstanceType<typeof Engine>;
