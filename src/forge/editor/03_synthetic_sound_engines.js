/**
 * Spectral Forge — vocal wavetable voice, Spectral Synthesis binding, column peak picker, donor atlas binding
 *
 * Part of js-010-main-bundle.
 *   1. Formant vowel wavetable voice (`A3e`, `x3e`, `M3e`): band-limited harmonic wavetables shaped by a 5-vowel formant
 *      triangle, vibrato/humanize LFOs and breath noise. These three are sent to a Worker as text
 *      (src/forge/99_forge_engines_init.js), so they may only use names that exist there.
 *   2. Spectral Synthesis (`LB`, `jM`, `DB`): typed in src/ts/forge/spektralSynthese.ts.
 *   3. Spectral column peak picker (`E3e`, `I3e`, `Uf`, `o_`, `FE`): prominent log-frequency peaks per column.
 *   4. Donor timbre atlas and binding (`lK`, `NB`): typed in src/ts/forge/donorTimbreAtlas.ts.
 */

/* ============================================================================
 * 1. Formant Vowel Wavetable Voice Synthesizer (Cecilia / Vocal Reader)
 * ========================================================================== */

/** Reference fundamental (Hz) and 40-harmonic rolloff template of the vocal source. */
const v3e = 199.834572;
const a_ = [
  0.0533437, 0.1280363, 0.7784623, 0.5341669, 0.0620899, 0.1369675, 0.2177907, 0.1049711,
  0.0172901, 0.0059834, 0.0045256, 0.0039858, 0.0036316, 0.0035388, 0.003048, 0.0029331,
  0.0024074, 0.0025647, 0.0024391, 0.0020912, 0.0018565, 0.0022511, 0.0020288, 0.0018316,
  0.0016913, 0.0015208, 0.0014905, 0.0014174, 0.0015873, 0.0016795, 0.0014376, 0.0012828,
  9072e-7, 8462e-7, 8299e-7, 8723e-7, 8148e-7, 175e-6, 0, 0,
];
const Kc = 1024;
const xd = Math.PI * 2;

/** Five vowel formant anchor triplets [F1, F2, F3] in Hz (/a/, /e/, /i/, /o/, /u/). */
const Vk = [
  [650, 1400, 2600],
  [450, 1900, 2800],
  [300, 2300, 3e3],
  [450, 900, 2500],
  [300, 700, 2400],
];

/** Evaluates the reference vocal spectral envelope at frequency `e` (Hz) via linear interpolation. */
function A3e(/** @type {number} */ e) {
  const t = Math.max(0, e / v3e - 1);
  const n = Math.floor(t);
  const r = t - n;
  return (a_[n] ?? 5e-5) * (1 - r) + (a_[n + 1] ?? 5e-5) * r;
}

/**
 * Piecewise-linear formant frequency warper: maps target frequency `e` from the
 * morphed vowel + semitone formantShift back into the reference `/a/` formant coordinates.
 */
function x3e(/** @type {number} */ e, t) {
  const n = Math.min(3, Math.floor(t.vowel));
  const r = t.vowel - n;
  const a = Math.pow(2, t.formantShift / 12);
  const o = [0, ...Vk[n].map((c, d) => (c * (1 - r) + Vk[n + 1][d] * r) * a), 7200 * a];
  const i = [0, ...Vk[0], 7200];
  let s = 0;
  while (s < o.length - 2 && e > o[s + 1]) s++;
  const l = (e - o[s]) / (o[s + 1] - o[s]);
  return i[s] + l * (i[s + 1] - i[s]);
}

/**
 * Creates a multi-voice band-limited formant vowel wavetable sample generator.
 * @param {object} e - Vocal reader settings (vowel, formantShift, presence, humanize, vibratoCents, vibratoHz, breath)
 * @param {number} t - Sample rate in Hz
 * @param {number} n - Voice slot count
 * @returns {(voiceIndex: number, freqHz: number, timeSec: number) => number}
 */
function M3e(e, t, n) {
  const r = new Map();
  const a = new Float64Array(n); // Per-voice wavetable phase in [0, Kc)
  const o = new Uint32Array(n);  // Per-voice Xorshift32 PRNG state for breath noise
  const i = new Float64Array(n); // Breath band-pass upper one-pole state (~3000 Hz)
  const s = new Float64Array(n); // Breath band-pass lower one-pole state (~650 Hz)

  /* SPEED2: each harmonic has the same cosine values in every adjacent note table.
     Run-local, at most 128×1024 Float64 values. */
  const __fSpeed2Cosines = new Map();
  const __fSpeed2BreathHigh = 1 - Math.exp((-xd * 3e3) / t);
  const __fSpeed2BreathLow = 1 - Math.exp((-xd * 650) / t);

  // Stagger initial phases by the golden ratio conjugate to prevent coherent onset spikes
  for (let d = 0; d < n; d++) {
    a[d] = ((d * 0.61803398875) % 1) * Kc;
    o[d] = 2654435769 ^ ((d + 1) * 1234567);
  }

  /** Lazily builds and caches the band-limited 1024-sample wavetable for integer MIDI note `d`. @param {number} d */
  function l(d) {
    const p = r.get(d);
    if (p) return p;
    const f = 440 * Math.pow(2, (d - 69) / 12);
    const b = new Float32Array(Kc);
    const g = Math.min(128, Math.floor((t * 0.45) / (f * Math.pow(2, 1 / 12))));

    for (let y = 1; y <= g; y++) {
      const x = y * f;
      const A = A3e(x3e(x, e)) * Math.pow(Math.max(0.25, x / 700), (e.presence - 0.5) * 1.4);
      const M = -y * 0.37 + Math.sin(y * 0.81) * 0.18;
      let cosines = __fSpeed2Cosines.get(y);
      if (!cosines) {
        cosines = Float64Array.from({ length: Kc }, (_, v) => Math.cos((xd * y * v) / Kc + M));
        __fSpeed2Cosines.set(y, cosines);
      }
      for (let v = 0; v < Kc; v++) {
        b[v] += A * cosines[v];
      }
    }
    for (let y = 0; y < Kc; y++) b[y] *= 0.72;
    r.set(d, b);
    return b;
  }

  /** Linearly interpolates wavetable `d` at fractional index `p`. */
  function c(d, /** @type {number} */ p) {
    const f = Math.floor(p);
    const b = p - f;
    return d[f] * (1 - b) + d[(f + 1) % Kc] * b;
  }

  return (d, p, f) => {
    const b = e.humanize * (4 * Math.sin(xd * 0.71 * f + d * 1.7) + 2 * Math.sin(xd * 1.13 * f + d * 0.9));
    const g = 1 - Math.exp(-f / 0.12);
    const y = e.vibratoCents * g * Math.sin(xd * e.vibratoHz * f + d * 0.43);
    const x = Math.max(16, Math.min(t * 0.4, p * Math.pow(2, (y + b) / 1200)));
    const A = 69 + 12 * Math.log2(x / 440);
    const M = Math.floor(A);
    const v = A - M;

    a[d] = (a[d] + (x * Kc) / t) % Kc;
    const w = a[d];
    const R = c(l(M), w) * (1 - v) + c(l(M + 1), w) * v;

    // Xorshift32 glottal breath noise shaped by a 650–3000 Hz one-pole bandpass and pitch-synchronous gate
    let k = o[d];
    k ^= k << 13;
    k ^= k >>> 17;
    k ^= k << 5;
    o[d] = k >>> 0;
    const I = (o[d] / 4294967295) * 2 - 1;
    i[d] += (I - i[d]) * __fSpeed2BreathHigh;
    s[d] += (i[d] - s[d]) * __fSpeed2BreathLow;

    const E = 0.2 + 0.8 * Math.pow(Math.max(0, Math.sin((xd * w) / Kc)), 2);
    const F = (i[d] - s[d]) * E * e.breath * 0.55;
    const L = 1 + e.humanize * 0.025 * Math.sin(xd * 2.37 * f + d);
    return R * L + F;
  };
}

/* ============================================================================
 * 2. Spectral Synthesis: surface descriptor, profile, envelope passes, cache key
 *    TS-MOD-27 -> src/ts/forge/spektralSynthese.ts
 * ========================================================================== */

const { computeSpektralSyntheseDescriptor: LB, buildSpektralSyntheseParamsHash: jM } = __XenTs_spektralSynthese;
/** Renders the painted surface through the HarmonicXplorE engine (`BR`) and shapes the result. */
function DB(e) {
  return __XenTs_spektralSynthese.renderSpektralSynthese(e, BR);
}

/* ============================================================================
 * 3. Spectral Column Peak Picker & Cache-Key Helpers
 * ========================================================================== */

const R3e = "bpt35-root-relative-restore";
const k3e = 48e3;
const P3e = 0.46;

function C3e(e) {
  return e.timbre ?? (e.fm ? "fm" : "acid");
}


/** One-pole exponential smoothing coefficient for time constant `e` (ms) at rate `t` (Hz). */
function Uf(/** @type {number | import('../../ts/core/units').Milliseconds} */ e, /** @type {number} */ t) {
  return e <= 0 ? 1 : 1 - Math.exp(-1 / Math.max(1, t * Math.max(0.001, e / 1e3)));
}

/** Deterministic FNV-1a 32-bit hash mapped into [-1, 1] for reproducible stochastic jitter. */
function o_(/** @type {string} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  let r = 2166136261;
  const a = `${e}|${t}|${n}`;
  for (let o = 0; o < a.length; o += 1) {
    r ^= a.charCodeAt(o);
    r = Math.imul(r, 16777619) >>> 0;
  }
  return (r / 4294967295) * 2 - 1;
}

function I3e(/** @type {number} */ e, /** @type {number} */ t, n) {
  return Math.log2(YU(e, t));
}

/**
 * Picks up to `e.maxVoices` prominent spectral peaks in column `e.x`:
 *   - Uses exact carrier peaks when `e.exactCarrier` is attached.
 *   - Otherwise finds local maxima + plateau-sampled detail bins, refines frequency with
 *     parabolic sub-bin interpolation (`__forgePeakRow`), and enforces minimum log-Hz spacing.
 */
function E3e(/** @type {Xen.Props<'spectralData'>} */ e) {
  if (e.exactCarrier) {
    const peaks = __f333CarrierColumn(
      e.exactCarrier,
      e.x,
      e.spectralData.width,
      e.spectralData.height
    )
      .sort((a, b) => b.energy - a.energy)
      .slice(0, e.maxVoices);
    return {
      peaks,
      energy: peaks.reduce((sum, p) => sum + p.energy, 0),
      activeBinRatio: peaks.length / e.spectralData.height,
    };
  }

  const { spectralData: t, x: n, detailBoost: r } = e;
  const a = t.height;
  const o = 0.01 - r * 0.003;
  const i = 0.024 - r * 0.01;
  const s = 0.012 - r * 0.005;
  const l = 0.055 - r * 0.018;
  const c = [];
  let d = 0;
  let p = 0;

  for (let y = 0; y < a; y += 1) {
    const x = clampFinite(t.get(n, y), 0, 1);
    d += x;
    if (x > o) p += 1;

    const A = y > 0 ? clampFinite(t.get(n, y - 1), 0, 1) : 0;
    const M = y < a - 1 ? clampFinite(t.get(n, y + 1), 0, 1) : 0;
    const v = x - 0.5 * (A + M);
    const w = x >= A && x >= M;
    const R = w && x > o && v > s;
    const k =
      r > 0.38 &&
      x > l &&
      Math.abs(M - A) < 0.02 + r * 0.018 &&
      y % Math.max(2, Math.round(5 - r * 2)) === 0;

    if ((w && x > i) || R || k) {
      c.push({
        logHz: I3e(__forgePeakRow(y, x, A, M), a, e.baseHz),
        energy: clampFinite(x + Math.max(0, v) * (0.7 + r * 0.8) + (k ? 0.04 : 0), 0, 1),
        grain: clampFinite(t.getGrain(n, y), 0, 1),
      });
    }
  }

  c.sort((y, x) => x.energy - y.energy);
  const f = [];
  const b = 0.075 - r * 0.025;
  const g = Math.max(e.maxVoices, Math.min(a, e.maxVoices * 2));

  for (const y of c) {
    if (f.length >= e.maxVoices) break;
    if (!f.some((x) => Math.abs(x.logHz - y.logHz) < b)) f.push(y);
  }
  for (const y of c) {
    if (f.length >= g) break;
    if (!f.includes(y)) f.push(y);
  }
  f.length = Math.min(f.length, e.maxVoices);

  return {
    peaks: f,
    energy: d,
    activeBinRatio: p / Math.max(1, a),
  };
}

/** Wraps a mono Float32Array in a 1-channel Web Audio AudioBuffer. */
function i_(/** @type {Float32Array} */ e, /** @type {number} */ t) {
  const n = new AudioBuffer({ numberOfChannels: 1, length: e.length, sampleRate: t });
  n.getChannelData(0).set(e);
  return n;
}

/** Builds the cache key for direct spectral reader renders (`vocal`, `fm`, `acid`, etc.). */
function FE(/** @type {Xen.Props<'spectralData'>} */ e, t = LB(e.spectralData)) {
  const timbre = e.timbre ?? "acid";
  return da(
    [
      e.timbre === "vocal" ? "cecilia-c1-reference-voice" : R3e,
      t.descriptorKey,
      t.spectralStructureKey,
      t.hasMaterial ? "material" : "silent",
      Math.round(e.durationSec * 1e3),
      Math.round(e.sampleRate),
      Math.round(e.baseHz * 100),
      Math.round(e.gain * 1e3),
      e.maxVoices,
      timbre,
      ...(e.readerSettings?.[timbre] ? [JSON.stringify(xR(timbre, e.readerSettings))] : []),
    ].join("|")
  );
}

/* ============================================================================
 * 4. Donor timbre atlas and carrier-to-donor binding
 *    TS-MOD-28 -> src/ts/forge/donorTimbreAtlas.ts
 * ========================================================================== */

/* xen-lazy:lab */
const { averageVector: e8e, buildDonorTimbreAtlas: lK, bindAnchorsToAtlas: NB } = __XenTs_donorTimbreAtlas;
