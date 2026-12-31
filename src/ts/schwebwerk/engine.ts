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
  /** Side-chain levels from the live keyboard and particles to Wave Starter. */
  keys: number;
  particles: number;
  listen: Listen;
  /** Which voice keeps its pitch while the others move: the lowest, or the one held longest. */
  stays: 'lowest' | 'eldest';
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

export function engineModule() {
  /** The first PARTIALS of a voice listen; TONES can sound. */
  const VOICES = 20, PARTIALS = 12, TONES = 24, BLOCK = 64, HANDS = 3, PARTICLES = 2, MAX_PARTICLE_VOICES = 6;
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
    keys: 0, particles: 0, imprint: 0, trace: 0.32, displace: 0, ripple: 0, after: 0, bow: false, listen: 'all', stays: 'lowest', attend: 'strongest', spectrum: Array.from({ length: PARTIALS }, (_, i) => i + 1),
    tilt: 1, attack: 0.03, decay: 0, release: 0.5, width: 0.6, outside: 0.5,
    motion: 0, company: 0, companyLevel: 0.5, spacing: 1, anchor: 440, level: 1,
    even: 0, terrain: 0, orbit: 5, past: 0.3, folds: 1, lean: 0.8, drift: 0.25, ground: 0.3, memory: 0,
  };
  /** Landscape: ROW rows per octave from LOW Hz, one column every STRIDE blocks. */
  const ROW = 36, ROWS = 360, LOW = 20, STRIDE = 8, COLUMNS = 1024, ORBIT = 256;
  /** Lookahead of the limiter in blocks (~4 ms), the length of its delay line, and the output scale. */
  const AHEAD = 3, LINE = (AHEAD + 1) * BLOCK, OUT = 0.16;
  /** Blocks in which a voice is faded out when a new note needs its place (4 ms). */
  const CUT = 3;
  /** Heard strength of a mid-register note, to which the others are brought closer. */
  const EVEN = 0.8;
  /** Precomputed golden-angle initial phases keep the crest factor of a chord low with zero noteOn cos/sin cost. */
  const START_C = Float64Array.from({ length: TONES }, (_, p) => Math.cos(2.399963 * (p + 1) * (p + 2)));
  const START_S = Float64Array.from({ length: TONES }, (_, p) => Math.sin(2.399963 * (p + 1) * (p + 2)));
  /** Precomputed bit-reversal indices for the exact in-place ORBIT-point Radix-2 FFT. */
  const BIT_REV = new Uint16Array(ORBIT);
  {
    const bits = Math.round(Math.log2(ORBIT));
    for (let i = 0; i < ORBIT; i++) {
      let r = 0, x = i;
      for (let b = 0; b < bits; b++) { r = (r << 1) | (x & 1); x >>= 1; }
      BIT_REV[i] = r;
    }
  }
  /** Ear sensitivity (A curve), 1 at 1 kHz. */
  const ear = (f: number) => {
    const q = f * f;
    return (1.2589 * 148693636 * q * q) / ((q + 424.36) * Math.sqrt((q + 11599.29) * (q + 544496.41)) * (q + 148693636));
  };
  /** No partial is raised more than this (11 dB). */
  const MOST = 3.6;
  /** A ripple runs over this many partials per second and has faded to a third after SETTLE seconds. */
  const RUN = 30, SETTLE = 0.3;
  /** Long memory of the landscape: seconds of sounding until a pitch is learned, and until it is forgotten. */
  const LEARN = 5, FORGET = 150;
  const wrap = (x: number) => x - Math.round(x);
  /** One resonance on the pitch axis: 1 at its centre, `wide` in octaves. */
  const bump = (octaves: number, wide: number) => Math.exp(-0.5 * (octaves / wide) ** 2);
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
    rise = 0;            // first stage of the envelope: rounds its corner at the start
    level = 0;           // attack/release envelope
    at = 0;              // Hz, `home` without steps
    wire = 0;            // Timbre Gradient: share of the plucked, buzzing colour ...
    shine = 0;           // ... and of the vowel colour, both 0..1
    gain = 1;            // evens out how loud different registers and colours are heard
    turn0 = 0;           // stereo angle now
    cut = 0;             // blocks left of the fade that makes room for `next`
    next: { id: number; played: number; velocity: number; hand: number; gate: number; company: boolean; open: boolean } | null = null;
    quiet = true;
    ownZeroed = true;
    age = 0;
    rate = 0;            // beat rate wanted right now
    ratio = 1;
    attending = -1;      // partial index
    heard = 0;           // signed Hz on that partial
    angle = 0;           // position within that beat, cycles; 0 = swell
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
    readonly amp = new Float64Array(TONES);
    readonly was = new Float64Array(TONES);
    /** Left minus right, halved. */
    readonly side = new Float64Array(TONES);
    readonly sideWas = new Float64Array(TONES);
    /** Colour from the landscape: goal and present value, for both. */
    readonly mid1 = new Float64Array(TONES);
    readonly side1 = new Float64Array(TONES);
    readonly mid0 = new Float64Array(TONES);
    readonly side0 = new Float64Array(TONES);
    readonly c = new Float64Array(TONES).fill(1);
    readonly s = new Float64Array(TONES);
    readonly fp = new Float64Array(TONES);  // Hz that dc and ds stand for
    readonly dc = new Float64Array(TONES);
    readonly ds = new Float64Array(TONES);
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
    /** Cosine and sine of the stereo angle at the start and the end of the block. */
    readonly th = new Float64Array(4);
    constructor(readonly slot: number) {}
    get hz() { return this.at * Math.exp(this.cents * 5.776226504666211e-4); } // 2 ^ (cents / 1200)
  }

  /** The sound of one hand, its pulse and its motion control. */
  class Hand {
    params: Params;
    /** Beat clock in cycles of the requested beat. */
    pulse = 0;
    motion = 0;
    /** Where the Timbre Gradient of the Live Room stands now. Open notes follow, released ones keep their colour. */
    wire = 0;
    shine = 0;
    aperture = PARTIALS;
    brightness = 0;
    /** Level of the output at the start and the end of the block. */
    was = 0;
    now = 0;
    readonly tilt = new Float64Array(TONES);
    /** Partial frequencies as they are now, and which partials exist (0..1): another material glides in. */
    readonly spec = new Float64Array(TONES);
    readonly there = new Float64Array(TONES);
    /** Fade of each partial per block, and the width of the capture range relative to a partial. */
    readonly fade = new Float64Array(PARTIALS).fill(1);
    range = 0;
    releaseTrace = 0;
    kAttack = 0;
    kRelease = 0;
    kFastRelease = 0;
    kStrike = 0;
    hasUpperTones = false;
    /** Extra slope of the landscape's colour, and the level that keeps it as strong as the plain one. */
    readonly shade = new Float64Array(TONES);
    /** Limiter: gain each finished block needs, the lowest of them over time, and the gain at both ends of the block going out. */
    readonly need = new Float64Array(AHEAD).fill(1);
    readonly goals = new Float64Array(AHEAD - 1).fill(1);
    limiter0 = 1;
    limiter = 1;
    constructor(params: Partial<Params>, private readonly dt: number) { this.params = { ...DEFAULTS, ...params }; this.set({}); this.glide(1); }
    glide(k: number) {
      const goal = this.params.spectrum;
      let upper = false;
      for (let p = 0; p < TONES; p++) {
        const r = goal[p] ?? 0;
        if (r > 0) this.spec[p] = this.there[p] < 1e-4 || Math.abs(r - this.spec[p]) < 1e-7 ? r : this.spec[p] + k * (r - this.spec[p]);
        const t = (r > 0 ? 1 : 0) - this.there[p];
        this.there[p] = Math.abs(t) < 1e-4 ? (r > 0 ? 1 : 0) : this.there[p] + k * t;
        if (p >= PARTIALS && this.there[p] > 0) upper = true;
      }
      this.hasUpperTones = upper;
    }
    set(p: Partial<Params>) {
      this.params = { ...this.params, ...p };
      const { decay, reach, attack, release } = this.params;
      this.releaseTrace = 1 - Math.exp(-this.dt / Math.max(0.012, this.params.trace));
      this.kAttack = 1 - Math.exp(-this.dt / (Math.max(0.002, attack) / 5));
      this.kRelease = 1 - Math.exp(-this.dt / (Math.max(0.002, release) / 5));
      this.kFastRelease = 1 - Math.exp(-this.dt / (Math.min(0.04, Math.max(0.002, release)) / 5));
      this.kStrike = 1 - Math.exp((-3 * this.dt) / Math.max(0.006, attack));
      this.range = 2 ** (reach / 1200) - 1;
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

  class Engine {
    readonly voices = Array.from({ length: VOICES }, (_, i) => new Voice(i));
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
    private readonly fftRe = new Float64Array(ORBIT);
    private readonly fftIm = new Float64Array(ORBIT);
    private readonly cosine = Float64Array.from({ length: ORBIT }, (_, i) => Math.cos((TAU * i) / ORBIT));
    private readonly sine = Float64Array.from({ length: ORBIT }, (_, i) => Math.sin((TAU * i) / ORBIT));
    private readonly order: Voice[] = new Array(VOICES);
    /** Own output of every voice; the extra slot stays 0 and stands for "no fixed voice". */
    private readonly own = new Float64Array((VOICES + 1) * BLOCK);
    private readonly bow = new Float64Array(BLOCK);
    private readonly sum = new Float64Array(BLOCK);
    private readonly sums = new Float64Array(HANDS * BLOCK);
    /** Mixed output, with the lookahead of the limiter behind it. */
    private readonly mixL = new Float64Array(HANDS * LINE);
    private readonly mixR = new Float64Array(HANDS * LINE);
    private readonly z = new Float64Array(BLOCK);
    /** Two pre-mix control inputs. They never reach the output mixer. */
    private readonly peers = new Float64Array(BLOCK);
    private readonly field = new Float32Array(PARTIALS);
    private keyPeak = 0;
    private keyEnvelope = 0;
    private particlePeak = 0;
    private particleEnvelope = 0;
    setField(weights: Float32Array) { this.field.set(weights); }
    private readonly ext = new Float64Array(BLOCK);
    private readonly x = new Float64Array(BLOCK);
    private readonly y = new Float64Array(BLOCK);
    private readonly low = new Int32Array(HANDS + 1);
    private readonly pole: number;
    private readonly fine: number;
    private readonly smooth: number;
    private readonly lifting: number;
    private readonly attackTrace: number;
    private readonly habituation: number;
    private readonly homeFast: number;
    private readonly homeSlow: number;
    private readonly keepRipple: number;
    private readonly invTauDt: number;
    private readonly invCorner2: number;
    private readonly inv24Sq: number;
    private readonly tauInvSr: number;
    private readonly dt: number;
    private readonly viewContacts = Array.from({ length: VOICES }, () => new Array<number>(PARTIALS).fill(0));
    private readonly viewLevels = Array.from({ length: VOICES }, () => new Array<number>(PARTIALS).fill(1));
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
      this.habituation = 1 - Math.exp(-this.dt / 0.55);
      this.lifting = 1 - Math.exp(-this.dt / 0.12);
      this.homeFast = Math.exp(-this.dt / 0.2);
      this.homeSlow = Math.exp(-this.dt / 1.2);
      this.keepRipple = Math.exp(-this.dt / SETTLE);
      this.invTauDt = 1 / (TAU * this.dt);
      this.invCorner2 = 1 / (CORNER * CORNER);
      this.inv24Sq = 1 / (24 * 24);
      this.tauInvSr = TAU / sr;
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
      if (!sounding) { h.glide(1); if (h.params.bow) h.now = h.was = 0; }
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
      for (let y = Math.max(0, Math.ceil(row - 5)); y <= row + 5 && y < ROWS; y++) worn[y] += learn * Math.max(0, height * Math.exp(-0.5 * ((y - row) / 1.5) ** 2) - worn[y]);
    }
    /** The open lines of the tuning, in Hz: the relief of a landscape in which nobody has played yet. */
    setGround(lines: readonly number[]) {
      this.ground.fill(0);
      for (const hz of lines) if (hz > 0) this.ridge(this.ground, 0, Math.log2(hz / LOW) * ROW, 1);
    }
    private ridge(to: Float32Array, at: number, row: number, height: number) {
      for (let y = Math.max(0, Math.ceil(row - 5)); y <= row + 5 && y < ROWS; y++) to[at + y] = Math.min(1.5, to[at + y] + height * Math.exp(-0.5 * ((y - row) / 1.5) ** 2));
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
      v.age = 0; v.attending = -1; v.heard = 0; v.cents = 0; v.rise = v.level = 0; v.turn0 = -1;
      v.mask.fill(1);
      v.was.fill(0); v.amp.fill(0); v.side.fill(0); v.sideWas.fill(0); v.lift.fill(1);
      // Golden-angle start phases keep the crest factor of a chord low.
      v.c.set(START_C); v.s.set(START_S);
      v.quiet = false;
      v.ownZeroed = false;
      this.resetEar(v);
      v.ring.fill(velocity); v.strike = 0;
      this.colour(v, true);
    }

    /** One revolution around the voice's place in the landscape, both ears in opposite directions, turned into levels of its partials. */
    private colour(v: Voice, first = false) {
      const hand = this.hands[v.hand], q = hand.params, { mid1, side1 } = v;
      let mix = 0;
      if (q.terrain > 0) {
        const { fftRe, fftIm, land, ground, worn, cosine, sine } = this, now = this.blocks / this.stride;
        const force = Math.sqrt(Math.min(1, first ? 1 : v.level * Math.max(v.ring[0], v.strike)));
        const ry = (q.orbit * ROW * (0.7 + 0.3 * force)) / 12, rx = q.past / (this.stride * this.dt);
        const yc = Math.log2(v.hz / LOW) * ROW - q.lean * ry, turn = q.drift * 0.35 * v.age * ORBIT, apart = (q.width * 0.6 * ORBIT) / TAU, folds = Math.round(q.folds);
        const maskOrbit = ORBIT - 1, colsMask = COLUMNS - 1;
        for (let j = 0; j < ORBIT; j++) {
          const xL = Math.max(0, now - rx * (1 - cosine[j]) - 1);
          const yL = yc + ry * sine[Math.round(folds * j + turn) & maskOrbit];
          let hL = 0;
          if (yL >= 0 && yL < ROWS - 1) {
            const x0 = xL | 0, y0 = yL | 0, tx = xL - x0, ty = yL - y0, a = (x0 & colsMask) * ROWS + y0, b = ((x0 + 1) & colsMask) * ROWS + y0;
            const p = land[a] + (land[b] - land[a]) * tx, r = land[a + 1] + (land[b + 1] - land[a + 1]) * tx;
            hL = p + (r - p) * ty + q.ground * (ground[y0] + (ground[y0 + 1] - ground[y0]) * ty) + q.memory * (worn[y0] + (worn[y0 + 1] - worn[y0]) * ty);
          }
          const xR = Math.max(0, now - rx * (1 + cosine[j]) - 1);
          const yR = yc + ry * sine[Math.round(folds * j + turn + apart) & maskOrbit];
          let hR = 0;
          if (yR >= 0 && yR < ROWS - 1) {
            const x0 = xR | 0, y0 = yR | 0, tx = xR - x0, ty = yR - y0, a = (x0 & colsMask) * ROWS + y0, b = ((x0 + 1) & colsMask) * ROWS + y0;
            const p = land[a] + (land[b] - land[a]) * tx, r = land[a + 1] + (land[b + 1] - land[a + 1]) * tx;
            hR = p + (r - p) * ty + q.ground * (ground[y0] + (ground[y0 + 1] - ground[y0]) * ty) + q.memory * (worn[y0] + (worn[y0 + 1] - worn[y0]) * ty);
          }
          const rev = BIT_REV[j];
          fftRe[rev] = hL;
          fftIm[rev] = hR;
        }
        // Single exact 256-point Radix-2 FFT computes BOTH ears simultaneously via conjugate symmetry.
        for (let size = 2; size <= ORBIT; size <<= 1) {
          const half = size >> 1, step = ORBIT / size;
          for (let i = 0; i < ORBIT; i += size) {
            for (let j = 0, w = 0; j < half; j++, w += step) {
              const wr = cosine[w], wi = -sine[w];
              const p = i + j, qIdx = p + half;
              const tr = fftRe[qIdx] * wr - fftIm[qIdx] * wi;
              const ti = fftRe[qIdx] * wi + fftIm[qIdx] * wr;
              fftRe[qIdx] = fftRe[p] - tr;
              fftIm[qIdx] = fftIm[p] - ti;
              fftRe[p] += tr;
              fftIm[p] += ti;
            }
          }
        }
        // Each ear keeps a fundamental the ear can hold on to.
        let sl = 0, sr = 0;
        for (let k = 1; k <= TONES; k++) {
          const nk = ORBIT - k;
          const lc = 0.5 * (fftRe[k] + fftRe[nk]), ls = 0.5 * (fftIm[nk] - fftIm[k]);
          const rc = 0.5 * (fftIm[k] + fftIm[nk]), rs = 0.5 * (fftRe[k] - fftRe[nk]);
          const l = Math.sqrt(lc * lc + ls * ls), r = Math.sqrt(rc * rc + rs * rs);
          mid1[k - 1] = l; side1[k - 1] = r;
          if (k > 1) { sl += l * l; sr += r * r; }
        }
        mid1[0] = Math.max(mid1[0], 0.5 * Math.sqrt(sl)); side1[0] = Math.max(side1[0], 0.5 * Math.sqrt(sr));
        const el = Math.sqrt(sl + mid1[0] ** 2), er = Math.sqrt(sr + side1[0] ** 2);
        // An orbit over empty ground falls back to the plain tone.
        mix = (q.terrain * (el + er)) / (el + er + 0.02 * ORBIT);
        const invEl = 1 / (el + 1e-9), invEr = 1 / (er + 1e-9);
        for (let k = 0; k < TONES; k++) {
          const l = mid1[k] * invEl, r = side1[k] * invEr, g = mix * hand.shade[k];
          mid1[k] = ((l + r) * 0.5) * g; side1[k] = ((l - r) * 0.5) * g;
        }
      } else { mid1.fill(0); side1.fill(0); }
      if (first) { v.wire = hand.wire; v.shine = hand.shine; }
      else if (v.gate) { v.wire += 0.5775 * (hand.wire - v.wire); v.shine += 0.5775 * (hand.shine - v.shine); }
      const tinted = !q.bow && v.wire + v.shine > 1e-4, { weigh } = this;
      if (tinted) this.tint(v, hand);
      let loud = 0, plain = 0, tint = 0;
      const limitTones = hand.hasUpperTones || mix > 0 ? TONES : PARTIALS;
      // Low strings of an instrument carry relatively more overtones; without them they are felt rather than heard.
      const rich = q.even * Math.max(0, Math.min(0.6, 0.3 * Math.log2(330 / v.hz)));
      const oneMinusMix = 1 - mix;
      for (let k = 0; k < limitTones; k++) {
        const more = rich > 0 ? (k + 1) ** rich : 1;
        mid1[k] = (mid1[k] + oneMinusMix * hand.tilt[k]) * more; side1[k] *= more;
        const f = v.hz * hand.spec[k] * hand.there[k], e = f > 0 ? ear(f) : 0;
        if (tinted) {
          // Heard strength as the note rings now, without and with the gradient.
          const now = (mid1[k] * e * v.ring[k < PARTIALS ? k : PARTIALS - 1]) ** 2;
          plain += now; tint += now * weigh[k] * weigh[k];
        }
        loud += (mid1[k] * e) ** 2; if (k < PARTIALS) v.ear2[k] = e * e;
      }
      if (limitTones < TONES) { mid1.fill(0, limitTones); side1.fill(0, limitTones); }
      // The gradient changes the colour, not how loud the note is, wherever X stands.
      if (tinted) { const same = tint > 0 ? Math.min(4, Math.sqrt(plain / tint)) : 1; for (let k = 0; k < limitTones; k++) { mid1[k] *= weigh[k] * same; side1[k] *= weigh[k] * same; } }
      // Low notes are heard much more softly at the same level: most of that is given back.
      const want = q.even <= 0 ? 1 : Math.max(0.25, Math.min(3.4, (EVEN / (Math.sqrt(loud) + 1e-6)) ** (0.85 * q.even)));
      v.gain += (first ? 1 : 0.36) * (want - v.gain);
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
      const logHz = Math.log2(v.hz);
      const top = logHz + Math.log2(last), f1 = Math.min(Math.log2((560 + 420 * shine) * (1 + 0.7 * open)), top - 1.6), f2 = Math.min(Math.log2((1600 + 1300 * shine) * (1 + 0.8 * open)), top - 0.4);
      const limitTones = hand.hasUpperTones || hand.params.terrain > 0 ? TONES : PARTIALS;
      for (let k = 0; k < limitTones; k++) {
        const r = hand.spec[k];
        if (!(r > 0)) { weigh[k] = 1; continue; }
        const at = Math.log2(r), f = logHz + at;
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
      const { dt, order, low, pole, fine, smooth, lifting, attackTrace, habituation, invTauDt, invCorner2, inv24Sq, tauInvSr } = this;
      this.blocks++;
      this.keyEnvelope += (this.keyPeak > this.keyEnvelope ? attackTrace : smooth) * (this.keyPeak - this.keyEnvelope);
      this.keyPeak = 0;
      this.particleEnvelope += (this.particlePeak > this.particleEnvelope ? attackTrace : smooth) * (this.particlePeak - this.particleEnvelope);
      this.particlePeak = 0;
      const column = this.blocks % this.stride === 0 ? ((this.blocks / this.stride) % COLUMNS) * ROWS : -1;
      if (column >= 0) { this.land.fill(0, column, column + ROWS); for (let y = 0; y < ROWS; y++) this.worn[y] *= this.forget; }
      for (let h = 0; h < HANDS; h++) {
        const a = this.hands[h];
        a.glide(0.0975); a.pulse += a.beat * dt; a.was = a.now;
        a.now += 0.19 * ((a.params.bow ? 0 : a.params.level) - a.now);
        // A solo wave is playable along X too. Tilt around the lower partials
        // while the same gesture moves shared components from bloom to carve.
        if (h === 0) a.brightness += attackTrace * (Math.abs(a.params.imprint) * a.motion - a.brightness);
        if (a.params.bow) {
          if (a.now < 1e-8) a.now = 0;
          // The existing X gradient focuses a broad bow down to a single line.
          a.aperture += attackTrace * (PARTIALS - (PARTIALS - 1) * a.motion - a.aperture);
        }
      }
      let live = 0;
      this.rest++;
      for (let i = 0; i < VOICES; i++) {
        const v = this.voices[i];
        if (v.next && v.cut <= 0) this.begin(v, v.next);
        if (v.quiet) continue;
        this.rest = 0;
        // 5 ms: a pointer moves in steps, a pitch must not.
        if (Math.abs(v.home - v.at) < 1e-6 * v.home) v.at = v.home; else v.at += 0.225 * (v.home - v.at);
        // One voice per block: the load stays even.
        if ((this.blocks + i) % VOICES === 0) this.colour(v);
        let k = live++;
        while (k > 0 && order[k - 1].at > v.at) { order[k] = order[k - 1]; k--; }
        order[k] = v;
      }
      // One note is the musician's fixed point, unless the reference is a recording.
      for (let h = 0; h < HANDS; h++) { const q = this.hands[h].params; low[h] = q.listen === 'outside' ? -1 : this.fixed(live, q.listen === 'own' ? h : -1, q.stays === 'eldest'); }
      const invBlock = 1 / BLOCK, srNyqHi = 0.45 * this.sr, invNyqSpan = 1 / (0.05 * this.sr);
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
        v.ratio = fixed || q.bow ? 1 : q.pattern[rank++ % q.pattern.length] ?? 1;
        v.rate = hand.beat * v.ratio;
        v.age += dt;
        if (v.left > 0 && (v.left -= dt) <= 0) { v.left = 0; v.gate = false; }
        const f = v.hz;
        const listens = !q.bow && (q.ears || q.imprint !== 0 || q.focus > 0);
        let best = -1, bestW = 0, sum = 0, push = 0, peak = 0;
        if (listens) {
          const ageReady = v.age > 3 * this.lag, hasImprint = q.imprint !== 0;
          const vAx = v.ax, vAy = v.ay, vPx = v.px, vPy = v.py, vFx = v.fx, vFy = v.fy;
          const vWide = v.wide, vTurn = v.turn, vPower = v.power, vFturn = v.fturn, vFpower = v.fpower;
          const vBeat = v.beat, vOther = v.other, vLift = v.lift, vAmp = v.amp;
          const hSpec = hand.spec, hThere = hand.there, hRange = hand.range;
          for (let p = 0; p < PARTIALS; p++) {
            const r = hThere[p] > 0 ? hSpec[p] : 0;
            // Listen: four gentle low-pass poles behind the demodulator (unrolled into scalar registers).
            let x = vAx[p] * invBlock, y = vAy[p] * invBlock;
            vAx[p] = 0; vAy[p] = 0;
            const o = p << 2;
            const lx = vPx[o + 3], ly = vPy[o + 3];
            let px0 = vPx[o], py0 = vPy[o];
            px0 += pole * (x - px0); py0 += pole * (y - py0);
            let px1 = vPx[o + 1], py1 = vPy[o + 1];
            px1 += pole * (px0 - px1); py1 += pole * (py0 - py1);
            let px2 = vPx[o + 2], py2 = vPy[o + 2];
            px2 += pole * (px1 - px2); py2 += pole * (py1 - py2);
            let px3 = lx + pole * (px2 - lx), py3 = ly + pole * (py2 - ly);
            if (Math.abs(px3) + Math.abs(py3) < 1e-30) {
              px0 = px1 = px2 = px3 = py0 = py1 = py2 = py3 = 0; // silence must not end in very slow tiny numbers
            }
            vPx[o] = px0; vPx[o + 1] = px1; vPx[o + 2] = px2; vPx[o + 3] = px3;
            vPy[o] = py0; vPy[o + 1] = py1; vPy[o + 2] = py2; vPy[o + 3] = py3;
            x = px3; y = py3;
            vWide[p] += smooth * (px1 * px1 + py1 * py1 - vWide[p]);
            vTurn[p] += smooth * (y * lx - x * ly - vTurn[p]);
            const pw = vPower[p] += smooth * (x * x + y * y - vPower[p]);
            const other = 2 * Math.sqrt(pw);
            vOther[p] = other;
            const coarse = pw > 1e-12 ? (vTurn[p] / pw) * invTauDt : 0;
            const g = p << 1;
            const gx = vFx[g + 1], gy = vFy[g + 1];
            let a = vFx[g] + fine * (x - vFx[g]), b = vFy[g] + fine * (y - vFy[g]);
            vFx[g] = a; vFy[g] = b;
            a = gx + fine * (a - gx); b = gy + fine * (b - gy);
            vFx[g + 1] = a; vFy[g + 1] = b;
            vFturn[p] += smooth * (b * gx - a * gy - vFturn[p]);
            const fpw = vFpower[p] += smooth * (a * a + b * b - vFpower[p]);
            const near = Math.max(0, Math.min(1, (13 - Math.abs(coarse)) * 0.25));
            const beat = fpw > 1e-13 ? coarse + near * ((vFturn[p] / fpw) * invTauDt - coarse) : coarse;
            vBeat[p] = beat;
            const mine = vAmp[p];
            // Reach counts from the PLAYED pitch.
            const away = (beat + (f - v.at) * r) / (v.at * r * hRange + 1e-9), away2 = away * away, fast2 = beat * beat * inv24Sq;
            const inside = Math.max(0, 1 - away2 * away2 * away2) * Math.max(0, 1 - fast2 * fast2);
            const cTerm = 1 + coarse * coarse * invCorner2;
            const clear = (pw * cTerm * cTerm) / (vWide[p] + 1e-15);
            const trust = Math.max(0, Math.min(1, (clear - 0.45) * 3.3333333333333335));
            const heard = r > 0 && other > 6e-4 && mine > 6e-5 && ageReady ? inside * trust : 0;
            const want = 1 + 3 * q.focus * heard * Math.min(1, other / (mine + 1e-9));
            vLift[p] += lifting * (want - vLift[p]);
            if (hasImprint) {
              const energy = 4 * (x * x + y * y);
              const match = r > 0 ? Math.max(fieldDepth * this.field[p], inside * trust * energy / (energy + 0.0036)) : 0;
              const fresh = match * (1 - 0.55 * v.familiar[p]);
              v.familiar[p] += habituation * (match - v.familiar[p]);
              const before = v.contact[p];
              v.contact[p] += (fresh > before ? attackTrace : hand.releaseTrace) * (fresh - before);
              if (q.ripple > 0 && v.contact[p] > before) this.push(v, p, imprint * (v.contact[p] - before));
              const missing = q.after > 0 ? q.after * Math.max(0, v.familiar[p] - match) : 0;
              v.relief[p] = imprint * (v.contact[p] - missing);
              if (v.relief[p] > peak) peak = v.relief[p];
            }
            if (!heard) continue;
            const w = heard * mine * other * (p === v.attending ? 1.6 : 1);
            const e = (beat - this.target(v, p)) / r;
            sum += w; push += w * e;
            if (w > bestW) { bestW = w; best = p; }
          }
        }
        v.attending = best;
        v.heard = best < 0 ? 0 : v.beat[best];
        if (best >= 0) v.angle = this.phase(v, best);
        if (fixed || !q.ears || q.pull <= 0) v.cents *= this.homeFast;
        else if (best < 0) {
          // Another voice stopped: go home. A recording fades by nature: keep what was found.
          if (q.listen !== 'outside') v.cents *= this.homeSlow;
        }
        else {
          const e = q.attend === 'every' ? push / sum : (v.beat[best] - this.target(v, best)) / hand.spec[best];
          const speed = 7 * q.pull * q.pull;
          const step = (1200 / Math.LN2) * (e / f) * speed * dt;
          const cap = 400 * dt; // no faster than 400 cents per second
          v.cents += Math.max(-cap, Math.min(cap, step));
        }
        v.cents = Math.max(-q.leash, Math.min(q.leash, v.cents));

        // Emit (using precomputed Hand envelope coefficients — zero Math.exp per block!)
        const k0 = v.gate ? hand.kAttack : v.fast ? hand.kFastRelease : hand.kRelease;
        v.rise += k0 * ((v.gate ? 1 : 0) - v.rise);
        v.level += k0 * (v.rise - v.level);
        const rise = v.strike > 0 ? hand.kStrike : 0;
        if (v.cut > 0) v.cut--;
        const env = v.level * v.gain * (v.next ? 0.5 - 0.5 * Math.cos((Math.PI * v.cut) / CUT) : 1);
        let loud = 0;
        const now = v.hz;
        const shaped = !q.bow && q.imprint !== 0;
        if (shaped) this.shape(v, q, peak);
        const activeTones = hand.hasUpperTones || q.terrain > 0 ? TONES : PARTIALS;
        for (let p = 0; p < activeTones; p++) {
          const r = hand.spec[p], fp = now * r;
          if (p < PARTIALS) {
            if (!shaped && !q.bow && v.mask[p] !== 1) {
              v.mask[p] += attackTrace * (1 - v.mask[p]);
              if (Math.abs(1 - v.mask[p]) < 1e-6) v.mask[p] = 1;
            }
            v.ring[p] *= hand.fade[p];
            if (rise) v.ring[p] += rise * (v.strike - v.ring[p]);
          }
          v.mid0[p] += 0.0975 * (v.mid1[p] - v.mid0[p]); v.side0[p] += 0.0975 * (v.side1[p] - v.side0[p]);
          v.was[p] = v.amp[p]; v.sideWas[p] = v.side[p];
          const g = hand.there[p] > 0 ? (p < PARTIALS ? v.ring[p] * v.lift[p] * v.mask[p] : v.ring[PARTIALS - 1]) * env * hand.there[p] * Math.max(0, Math.min(1, (srNyqHi - fp) * invNyqSpan)) : 0;
          const gain = q.bow ? g * Math.max(0, Math.min(1, hand.aperture - p))
            : hand.brightness > 0.00001 ? g * (1 + hand.brightness * (1.55 * p / (p + 4) - 0.38)) : g;
          v.amp[p] = v.mid0[p] * gain; v.side[p] = v.side0[p] * gain;
          if (p >= PARTIALS && v.amp[p] < 2e-5) v.amp[p] = v.side[p] = 0; // far below hearing: not worth computing
          loud += v.amp[p];
          if (v.amp[p] === 0 && v.was[p] === 0) continue;
          if (Math.abs(fp - v.fp[p]) > 1e-7 * fp) { v.fp[p] = fp; const w = fp * tauInvSr; v.dc[p] = Math.cos(w); v.ds[p] = Math.sin(w); }
          const m = 1.5 - 0.5 * (v.c[p] * v.c[p] + v.s[p] * v.s[p]); // keep the rotor on the unit circle
          v.c[p] *= m; v.s[p] *= m;
        }
        if (activeTones < TONES) {
          for (let p = activeTones; p < TONES; p++) { v.was[p] = v.amp[p]; v.sideWas[p] = v.side[p]; v.amp[p] = 0; v.side[p] = 0; }
        }
        if (rise && Math.abs(v.ring[PARTIALS - 1] - v.strike) < 0.03 * v.strike) v.strike = 0;
        // The lowest voice stands in the middle. Who that is can change at any time: glide there.
        const th = fixed ? 0 : (Math.PI / 4) * q.width;
        if (v.turn0 < 0) { v.turn0 = th; v.th[0] = v.th[2] = Math.cos(th); v.th[1] = v.th[3] = Math.sin(th); }
        else if (Math.abs(th - v.turn0) > 1e-6) {
          v.turn0 += 0.0396 * (th - v.turn0);
          v.th[0] = v.th[2]; v.th[1] = v.th[3]; v.th[2] = Math.cos(v.turn0); v.th[3] = Math.sin(v.turn0);
        } else {
          v.th[0] = v.th[2]; v.th[1] = v.th[3];
        }
        if (!q.bow && column >= 0) { const h = Math.min(1, 1.4 * v.level * v.ring[0]); if (h > 0.01) { const row = Math.log2(now / LOW) * ROW; this.ridge(this.land, column, row, h); this.wear(row, h); } }
        if (loud < 5e-5 && v.age > 0.1 && !v.next && (!v.gate || q.decay > 0)) { v.quiet = true; v.gate = false; }
      }
    }
    /** A contact strikes the row of partials. Spread over three, so that it runs instead of ringing between neighbours. */
    private push(v: Voice, p: number, x: number) {
      v.crest[p] += x; v.rippling = true;
      if (p > 0) v.crest[p - 1] += 0.5 * x;
      if (p < PARTIALS - 1) v.crest[p + 1] += 0.5 * x;
    }
    /** Levels of the partials from their relief: which come forward, which step back, and where the difference goes. */
    private shape(v: Voice, q: Params, peak: number) {
      const { dt, heardPower, open, given, passed, keepRipple } = this, { crest, swing, relief, mask } = v;
      if (v.rippling) {
        // A wave on a row of twelve with free ends. RUN * dt stays below 0.05, far from its limit of 1.
        const pull = RUN * RUN * dt;
        let most = 0;
        for (let p = 0; p < PARTIALS; p++) swing[p] = keepRipple * (swing[p] + pull * ((p ? crest[p - 1] : crest[p]) - 2 * crest[p] + (p < PARTIALS - 1 ? crest[p + 1] : crest[p])));
        for (let p = 0; p < PARTIALS; p++) { crest[p] = Math.max(-1.5, Math.min(1.5, keepRipple * crest[p] + dt * swing[p])); most = Math.max(most, Math.abs(crest[p]), Math.abs(swing[p]) / RUN); }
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
        if (v.rippling && q.ripple > 0) goal *= Math.exp(1.7 * q.ripple * crest[p]);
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
      sum.fill(0); sums.fill(0); this.bow.fill(0);
      for (let k = 0; k < VOICES; k++) {
        const v = voices[k], o = k * BLOCK;
        if (v.quiet) {
          if (!v.ownZeroed) { own.fill(0, o, o + BLOCK); v.ownZeroed = true; }
          continue;
        }
        v.ownZeroed = false;
        const hand = hands[v.hand], q = hand.params, silent = q.bow && hand.was === 0;
        const listens = !q.bow && (q.ears || q.imprint !== 0 || q.focus > 0);
        const activeTones = hand.hasUpperTones || q.terrain > 0 ? TONES : PARTIALS;
        const X = this.x, Y = this.y, Z = this.z;
        X.fill(0); Y.fill(0); Z.fill(0);
        for (let p = 0; p < activeTones; p++) {
          const was = v.was[p], step = (v.amp[p] - was) / BLOCK;
          if (was === 0 && step === 0) continue;
          const dc = v.dc[p], ds = v.ds[p], b0 = v.sideWas[p], turn = (v.side[p] - b0) / BLOCK;
          let c = v.c[p], s = v.s[p], a = was + step * start, b = b0 + turn * start;
          if (silent) for (let i = 0; i < count; i++) {
            const t = c * dc - s * ds;
            s = c * ds + s * dc; c = t; a += step;
            this.bow[i] += a * c;
          }
          else if (p >= PARTIALS) for (let i = 0; i < count; i++) {
            const t = c * dc - s * ds;
            s = c * ds + s * dc; c = t; a += step; b += turn;
            X[i] += a * c; Z[i] += b * c;
          }
          else if (b0 !== 0 || turn !== 0) for (let i = 0; i < count; i++) {
            const t = c * dc - s * ds;
            s = c * ds + s * dc; c = t; a += step; b += turn;
            X[i] += a * c; Y[i] += a * s; Z[i] += b * c;
          }
          else for (let i = 0; i < count; i++) {
            const t = c * dc - s * ds;
            s = c * ds + s * dc; c = t; a += step;
            X[i] += a * c; Y[i] += a * s;
          }
          if (p >= PARTIALS || !listens) { v.c[p] = c; v.s[p] = s; } // listeners advance below
        }
        if (silent) continue;
        const m = (split ? v.hand : 0) * LINE + line, h = v.hand * BLOCK, th = v.th;
        const g0 = hand.was, dg = (hand.now - g0) / BLOCK, dx = (th[2] - th[0]) / BLOCK, dy = (th[3] - th[1]) / BLOCK;
        let g = g0 + dg * start, tx = th[0] + dx * start, ty = th[1] + dy * start;
        for (let i = 0; i < count; i++) {
          const x = X[i], y = Y[i];
          g += dg; tx += dx; ty += dy;
          own[o + i] = x;
          if (q.bow) this.bow[i] += x;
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
        const q = hands[v.hand].params;
        if (q.bow || (!q.ears && q.imprint === 0 && q.focus === 0)) continue;
        const listen = q.listen, X = this.x, o = k * BLOCK;
        if (listen === 'outside') X.set(ext);
        else if (listen === 'lowest') { const r = v.ref === k || v.ref < 0 ? VOICES * BLOCK : v.ref * BLOCK; for (let i = 0; i < count; i++) X[i] = own[r + i]; }
        else if (listen === 'own') { const h = v.hand * BLOCK; for (let i = 0; i < count; i++) X[i] = sums[h + i] - own[o + i]; }
        else if (listen === 'other') {
          const h = v.hand * BLOCK;
          for (let i = 0; i < count; i++) X[i] = sum[i] - sums[h + i] + (q.imprint ? this.bow[i] : 0);
        }
        else for (let i = 0; i < count; i++) X[i] = sum[i] - own[o + i] + ext[i] + (q.imprint ? this.bow[i] : 0);
        if (room && v.hand === 0) for (let i = 0; i < count; i++) X[i] += this.peers[i];
        for (let p = 0; p < PARTIALS; p++) {
          if (v.was[p] === 0 && v.amp[p] === 0) continue;
          const dc = v.dc[p], ds = v.ds[p];
          let c = v.c[p], s = v.s[p], ax = v.ax[p], ay = v.ay[p];
          if (!(count & 1)) {
            // Two samples at a time: beats live within a few Hz of the partial, half the rate is plenty.
            const ec = dc * dc - ds * ds, es = 2 * dc * ds;
            for (let i = 0; i < count; i += 2) {
              const t = c * ec - s * es;
              s = c * es + s * ec; c = t;
              const x = X[i] + X[i + 1];
              ax += x * c; ay -= x * s;
            }
          } else for (let i = 0; i < count; i++) {
            const t = c * dc - s * ds;
            s = c * ds + s * dc; c = t;
            const x = X[i];
            ax += x * c; ay -= x * s;
          }
          v.c[p] = c; v.s[p] = s; v.ax[p] = ax; v.ay[p] = ay;
        }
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
      const out: VoiceView[] = [];
      for (let i = 0; i < VOICES; i++) {
        const v = this.voices[i];
        if (v.quiet) continue;
        const p = v.attending, a = p < 0 ? 0 : v.amp[p], b = p < 0 ? 0 : v.other[p];
        const q = this.hands[v.hand].params;
        const room = v.hand === 0 && !q.bow && (q.keys || q.particles)
          ? { keys: this.keyEnvelope, particles: this.particleEnvelope, imprint: q.imprint * (1 - 2 * this.hands[0].motion) } : undefined;
        let contacts: number[] | undefined, levels: number[] | undefined;
        if (q.imprint) {
          contacts = this.viewContacts[i]; levels = this.viewLevels[i];
          for (let j = 0; j < PARTIALS; j++) { contacts[j] = v.contact[j]; levels[j] = v.mask[j]; }
        }
        out.push({ room, bow: q.bow, contacts, levels, slot: v.slot, id: v.id, hand: v.hand, company: v.company, home: v.home, cents: v.cents, level: v.level, fixed: v.heldLowest, attending: p, heard: v.heard, angle: v.angle, depth: a && b ? Math.min(a, b) / Math.max(a, b) : 0, age: v.age });
      }
      return out;
    }
  }
  return { VOICES, PARTIALS, TONES, BLOCK, HANDS, PARTICLES, ROW, LOW, SPLIT_HZ, DEFAULTS, wish, Voice, Hand, Engine };
}

export const { VOICES, PARTIALS, TONES, BLOCK, HANDS, PARTICLES, ROW, LOW, SPLIT_HZ, DEFAULTS, wish, Voice, Engine } = engineModule();
export type Voice = InstanceType<typeof Voice>;
export type Engine = InstanceType<typeof Engine>;
