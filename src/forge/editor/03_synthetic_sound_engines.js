/**
 * Spectral Forge — Synthetic Sound Engines, Surface Descriptors, and Donor Atlas Matcher
 *
 * Part of js-010-main-bundle. Houses five self-contained mathematical & DSP subsystems:
 *   1. Formant Vowel Wavetable Voice Synthesizer (`A3e`, `x3e`, `M3e`):
 *      Band-limited harmonic cosine wavetables (1024 samples/MIDI note, <= 128 partials)
 *      shaped by a 5-vowel formant triangle (`Vk`), presence tilt, vibrato/humanize LFOs,
 *      and an Xorshift32 glottal breathiness band-pass noise generator.
 *   2. 2D Spectral Surface Descriptor Extractor (`w3e`, `LB`):
 *      Computes density, contrast, vertical spectral centroid, horizontality (vertical vs.
 *      horizontal gradient ratio), edge density, 16-bin Shannon amplitude entropy, grain
 *      texture, register span, and top-5 transient onset positions.
 *   3. Spectral Column Peak Picker (`E3e`, `I3e`, `Uf`, `o_`, `FE`):
 *      Extracts prominent log-frequency peaks per column using parabolic sub-bin refinement
 *      (`__forgePeakRow`), minimum log-Hz separation, and voice-budget capping.
 *   4. Spectral Synthesis Profile & Post-Processing Pipeline (`D3e`, `z3e`, `j3e`, `G3e`,
 *      `H3e`, `V3e`, `oK`, `iK`, `jM`, `DB`):
 *      Maps surface descriptors into harmonic series + timbre flavor, applies dynamic
 *      column-contrast shaping, multi-tap stereo density shadow delays, and parabolic
 *      transient accent envelopes while preserving peak headroom (`rK` / `aK`).
 *   5. Carrier-to-Donor Anchor Matcher & Atlas Cell Builder (`J3e`, `NB`, `lK`):
 *      Groups timbre atoms by `(register, phase, regime)`, builds trimmed-mean envelopes,
 *      quantifies sequence recoverability / prosodic trace / pitch-leakage risk, applies
 *      de-identifying spectral smoothing so timbre transfers without donor melody leakage,
 *      and matches carrier anchors against donor atlas cells.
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
function A3e(e) {
  const t = Math.max(0, e / v3e - 1);
  const n = Math.floor(t);
  const r = t - n;
  return (a_[n] ?? 5e-5) * (1 - r) + (a_[n + 1] ?? 5e-5) * r;
}

/**
 * Piecewise-linear formant frequency warper: maps target frequency `e` from the
 * morphed vowel + semitone formantShift back into the reference `/a/` formant coordinates.
 */
function x3e(e, t) {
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

  /** Lazily builds and caches the band-limited 1024-sample wavetable for integer MIDI note `d`. */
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
  function c(d, p) {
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
 * 2. 2D Spectral Surface Descriptor Extractor
 * ========================================================================== */

const ts = (e) => (Number.isFinite(e) ? (e < 0 ? 0 : e > 1 ? 1 : e) : 0);
const Md = (e) => _n(ts(e));
const Qf = (e) => Math.round(ts(e) * 1e3);

const Wk = {
  hasMaterial: !1,
  density: 0,
  contrast: 0,
  vertCenter: 0.5,
  horizontality: 0.5,
  edgeDensity: 0,
  entropy: 0,
  grainTexture: 0,
  registerSpan: 0,
  transientPositions: [],
  spectralStructureKey: "spektral-synthese-structure-empty",
  descriptorKey: "spektral-synthese-descriptor-empty-v2",
};

/** Hashes downsampled column-energy & centroid pairs (4..16 buckets) into a structural key. */
function w3e(e, t, n) {
  const r = e.length;
  if (r < 1) return "spektral-synthese-structure-empty";
  const a = Math.min(16, Math.max(4, r));
  const o = ["spektral-synthese-structure-v2", String(r), String(a)];

  for (let i = 0; i < a; i += 1) {
    const s = Math.floor((i / a) * r);
    const l = Math.max(s + 1, Math.floor(((i + 1) / a) * r));
    let c = 0;
    let d = 0;
    let p = 0;
    for (let b = s; b < Math.min(r, l); b += 1) {
      const g = e[b] ?? 0;
      c += g;
      if (n[b]) {
        d += t[b] ?? 0.5;
        p += 1;
      }
    }
    const f = Math.max(1, l - s);
    o.push(`${Math.round((c / f) * 31)}:${Math.round((p > 0 ? d / p : 0.5) * 31)}`);
  }
  return da(o.join("|"));
}

/**
 * Analyzes a 2D spectral canvas (`e.width × e.height`) into normalized psychoacoustic
 * descriptors (density, contrast, centroid, horizontality, edge density, Shannon entropy,
 * grain texture, register span, and top-5 transient timestamps).
 */
function LB(e) {
  if (!e || e.width < 1 || e.height < 1) return Wk;

  const t = e.width;
  const n = e.height;
  const r = Math.max(1, n - 1);

  // Pass 1: find global floor & peak to establish adaptive noise gate
  let a = 1;
  let o = 0;
  for (let le = 0; le < t; le += 1) {
    for (let Ae = 0; Ae < n; Ae += 1) {
      const ce = ts(e.get(le, Ae));
      a = Math.min(a, ce);
      o = Math.max(o, ce);
    }
  }
  const i = Math.max(0, o - a);
  if (i <= 0.008 && o <= 0.018) return Wk;

  const s = a > 0.002 ? a : 0;
  const l = Math.max(s + 0.006, s + i * 0.035, 0.01);
  const c = Math.max(1e-6, 1 - s);
  const d = Math.max(1, n * 0.12);

  const p = new Float32Array(t);  // Normalized column density
  const f = new Float32Array(t);  // Raw column energy sum
  const b = new Float32Array(t);  // Column vertical centroid [0=bottom, 1=top]
  const g = new Float32Array(t);  // Column vertical spread (std dev / 0.12)
  const y = new Float32Array(t);  // Weighted grain sum
  const x = new Float32Array(t);  // Grain weight denominator
  const A = new Uint8Array(t);    // Active column mask
  const M = new Float64Array(16); // 16-bin amplitude histogram for Shannon entropy

  let v = 0; // Active cell count
  let w = 0; // Total normalized energy
  let R = 0; // Sum of all pixel values
  let k = 0; // Sum of squared pixel values
  let I = 0; // Sum of horizontal gradient magnitudes |dx|
  let E = 0; // Sum of vertical gradient magnitudes |dy|
  let F = 0; // Sum of max(|dx|, |dy|)
  let L = 0; // Gradient sample count

  // Pass 2: accumulate per-column moments, grain texture, histogram, and 2D gradients
  for (let le = 0; le < t; le += 1) {
    let Ae = 0;
    let ce = 0;
    let ge = 0;
    let Ce = 0;
    let Re = 0;

    for (let se = 0; se < n; se += 1) {
      const xe = ts(e.get(le, se));
      R += xe;
      k += xe * xe;
      if (xe <= l) continue;

      const Be = ts((xe - s) / c);
      if (Be <= 1e-6) continue;

      const Ie = (n - 1 - se) / r;
      Ae += Be;
      w += Be;
      v += 1;
      ce += Be * Ie;
      ge += Be * Ie * Ie;

      const Qe = ts(e.getGrain(le, se));
      Ce += Qe * Be;
      Re += Be;
      M[Math.min(M.length - 1, Math.floor(Be * M.length))] += Be;

      const Ne = le < t - 1 ? ts(e.get(le + 1, se)) : xe;
      const Ue = se < n - 1 ? ts(e.get(le, se + 1)) : xe;
      const Ye = ts((Ne - s) / c);
      const Ve = ts((Ue - s) / c);
      const tt = Math.abs(Ye - Be);
      const dt = Math.abs(Ve - Be);
      I += tt;
      E += dt;
      F += Math.max(tt, dt);
      L += 1;
    }

    f[le] = Ae;
    if (Ae > 1e-6) {
      A[le] = 1;
      p[le] = Math.min(1, Ae / d);
      const se = ce / Ae;
      b[le] = se;
      g[le] = ts(Math.sqrt(Math.max(0, ge / Ae - se * se)) / 0.12);
      y[le] = Ce;
      x[le] = Re;
    } else {
      b[le] = 0.5;
    }
  }

  if (v < 1 || w <= 1e-6) {
    return {
      ...Wk,
      spectralStructureKey: da(["spektral-synthese-structure-v2-empty", t, n, Qf(s), Qf(o)].join("|")),
      descriptorKey: da(["spektral-synthese-descriptor-v2-empty", t, n, Qf(s), Qf(o)].join("|")),
    };
  }

  // Pass 3: aggregate global moments, transient jumps, and Shannon entropy
  let B = 0;
  let O = 0;
  let T = 0;
  let _ = 0;
  let G = 0;
  let j = 0;
  for (let le = 0; le < t; le += 1) {
    if (A[le]) {
      B += 1;
      O += p[le];
      T += b[le];
      _ += g[le];
      G += y[le];
      j += x[le];
    }
  }

  const N = Math.max(1, B);
  const W = O / N;
  const V = T / N;
  const U = R / Math.max(1, t * n);
  const H = Math.max(0, k / Math.max(1, t * n) - U * U);

  let q = 0;
  let K = 0;
  let Y = 0;
  let J = 0;
  let Z = 0;
  let te = 1;
  let X = 0;
  const Q = [];

  for (let le = 0; le < t; le += 1) Z = Math.max(Z, f[le] ?? 0);
  const ne = Math.max(0.018, Z * 0.12);

  for (let le = 0; le < t; le += 1) {
    const Ae = A[le] ? p[le] : 0;
    const ce = f[le] ?? 0;
    if (A[le]) {
      const ge = b[le];
      q += (Ae - W) ** 2;
      te = Math.min(te, ge);
      X = Math.max(X, ge);
    }
    if (le > 0) {
      const ge = Math.abs(Ae - J);
      K += ge;
      Y += 1;
      const Ce = Math.abs(ce - (f[le - 1] ?? 0));
      const Re = Ce / Math.max(1e-6, Math.max(ce, f[le - 1] ?? 0));
      if (Ce > ne && Re > 0.22) {
        Q.push({ ratio: le / Math.max(1, t - 1), diff: Ce * Re });
      }
    }
    J = Ae;
  }

  Q.sort((le, Ae) => Ae.diff - le.diff);
  const ee = Q.slice(0, 5)
    .map((le) => _n(ts(le.ratio)))
    .sort((le, Ae) => le - Ae);

  let ie = 0;
  if (w > 1e-9) {
    for (let le = 0; le < M.length; le += 1) {
      const Ae = M[le] / w;
      if (Ae > 1e-12) ie -= Ae * Math.log2(Ae);
    }
    ie /= Math.log2(M.length);
  }

  const de = I + E;
  const oe = de > 1e-9 ? E / de : 0.5;
  const ue = L > 0 ? F / L : 0;
  const fe = w3e(p, b, A);

  const he = {
    hasMaterial: !0,
    density: Md(B / Math.max(1, t)),
    contrast: Md(Math.max(Math.sqrt(q / N) * 2.4, Math.sqrt(H) * 3.2)),
    vertCenter: Md(V),
    horizontality: Md(oe),
    edgeDensity: Md(Math.max(Y > 0 ? (K / Y) * 3.2 : 0, ue * 3)),
    entropy: Md(Math.max(ie * 0.82, (_ / N) * 0.32)),
    grainTexture: Md(j > 1e-6 ? G / j : 0),
    registerSpan: Md((X - te) / 0.85),
    transientPositions: ee,
    spectralStructureKey: fe,
  };

  const re = da(
    [
      "spektral-synthese-descriptor-v2",
      t,
      n,
      Qf(s),
      Qf(o),
      B,
      v,
      he.density,
      he.contrast,
      he.vertCenter,
      he.horizontality,
      he.edgeDensity,
      he.entropy,
      he.grainTexture,
      he.registerSpan,
      he.transientPositions.join(","),
      he.spectralStructureKey,
    ].join("|")
  );

  return { ...he, descriptorKey: re };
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

function wi(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}

/** One-pole exponential smoothing coefficient for time constant `e` (ms) at rate `t` (Hz). */
function Uf(e, t) {
  return e <= 0 ? 1 : 1 - Math.exp(-1 / Math.max(1, t * Math.max(0.001, e / 1e3)));
}

/** Deterministic FNV-1a 32-bit hash mapped into [-1, 1] for reproducible stochastic jitter. */
function o_(e, t, n) {
  let r = 2166136261;
  const a = `${e}|${t}|${n}`;
  for (let o = 0; o < a.length; o += 1) {
    r ^= a.charCodeAt(o);
    r = Math.imul(r, 16777619) >>> 0;
  }
  return (r / 4294967295) * 2 - 1;
}

function I3e(e, t, n) {
  return Math.log2(YU(e, t));
}

/**
 * Picks up to `e.maxVoices` prominent spectral peaks in column `e.x`:
 *   - Uses exact carrier peaks when `e.exactCarrier` is attached.
 *   - Otherwise finds local maxima + plateau-sampled detail bins, refines frequency with
 *     parabolic sub-bin interpolation (`__forgePeakRow`), and enforces minimum log-Hz spacing.
 */
function E3e(e) {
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
    const x = wi(t.get(n, y), 0, 1);
    d += x;
    if (x > o) p += 1;

    const A = y > 0 ? wi(t.get(n, y - 1), 0, 1) : 0;
    const M = y < a - 1 ? wi(t.get(n, y + 1), 0, 1) : 0;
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
        energy: wi(x + Math.max(0, v) * (0.7 + r * 0.8) + (k ? 0.04 : 0), 0, 1),
        grain: wi(t.getGrain(n, y), 0, 1),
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
function i_(e, t) {
  const n = new AudioBuffer({ numberOfChannels: 1, length: e.length, sampleRate: t });
  n.getChannelData(0).set(e);
  return n;
}

/** Builds the cache key for direct spectral reader renders (`vocal`, `fm`, `acid`, etc.). */
function FE(e, t = LB(e.spectralData)) {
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
 * 4. Spectral Synthesis Profile Derivation & Audio Post-Processing Pipeline
 * ========================================================================== */

/** Classifies surface descriptors into a harmonic partial series family. */
function F3e(e) {
  if (e.density < 0.18 && e.entropy < 0.3) return "octave";
  if (e.vertCenter < 0.28) return "lower";
  if (e.vertCenter > 0.72) return "upper";
  if (e.edgeDensity > 0.52 && e.horizontality < 0.42) return "numPrime";
  if (e.density > 0.55 && e.horizontality > 0.62 && e.entropy < 0.42) return "numEven";
  if (e.density < 0.26 && e.registerSpan > 0.44) return "numFibo";
  if (e.entropy > 0.66 && e.density < 0.5) return "inharmonic";
  return "natural";
}

/** Classifies surface descriptors into a timbral synthesis flavor. */
function T3e(e) {
  if (e.edgeDensity > 0.58) return "bell";
  if (e.contrast > 0.64) return "bright";
  if (e.entropy > 0.55 && e.edgeDensity > 0.34) return "metallic";
  if (e.density > 0.52 && e.horizontality > 0.58 && e.entropy < 0.42) return "warm";
  if (e.entropy > 0.46 && e.horizontality > 0.5) return "chorus";
  if (e.entropy > 0.48) return "scatter";
  return "resonator";
}

function L3e(e) {
  if (e.horizontality > 0.58) return "phaseUp";
  if (e.vertCenter < 0.32) return "phaseDown";
  return "phaseFull";
}

function B3e(e, t) {
  if (t === "numPrime") return "prime-skeleton";
  if (t === "numFibo") return "fibonacci-shell";
  if (e.vertCenter < 0.32 || t === "lower" || t === "under") return "undertone-mirror";
  return "overtone-ribbon";
}

/** Derives a complete Spectral Synthesis profile from a 2D surface descriptor. */
function D3e(e) {
  const t = F3e(e);
  const n = T3e(e);
  const r = L3e(e);
  const a = Math.max(3, Math.min(16, 3 + Math.round(e.density * 11 + e.registerSpan * 2)));
  const o = _n(Math.max(0, Math.min(0.78, e.entropy * 0.5 + e.edgeDensity * 0.14 + e.density * 0.12)));
  const i = _n(Math.max(0, Math.min(1, 0.48 + (0.5 - e.vertCenter) * 0.62 + e.contrast * 0.16)));

  return {
    id: `spektral-synthese-derived-${e.descriptorKey}`,
    label: "Spectral Synthesis",
    seriesType: t,
    phase: r,
    count: a,
    carrierReading: B3e(e, t),
    timbreFlavor: n,
    swarmDispersion: o,
    formantFocus: i,
    summary: [
      "Spectral Synthesis",
      `Density ${e.density.toFixed(2)}`,
      `Contrast ${e.contrast.toFixed(2)}`,
      `Edge ${e.edgeDensity.toFixed(2)}`,
      `Texture ${a} Partials`,
      `Series ${t}`,
      `Flavor ${n}`,
    ].join(" · "),
  };
}

const N3e = "spektral-stochastic-v1-seed-visible-contract";
const O3e = { enabled: !1, seed: "xensonar-spektral-off", amount: 0, target: "phase" };

function BB(e) {
  if (!e || !e.enabled) return O3e;
  const t = String(e.seed ?? "").trim() || "xensonar-spektral-seed";
  const n = Math.max(0, Math.min(1, Number.isFinite(e.amount) ? e.amount : 0));
  return { enabled: n > 0, seed: t, amount: _n(n), target: e.target ?? "phase" };
}

function nK(e) {
  const t = BB(e);
  return da([N3e, t.enabled ? "on" : "off", t.seed, t.amount, t.target ?? "phase"].join("|"));
}

const s_ = "spektral-render-modifiers-v1-descriptor-body";
const _3e = {
  maxVoiceCount: 16,
  minAttackMs: 4,
  maxAttackMs: 128,
  minReleaseMs: 48,
  maxReleaseMs: 620,
};
const es = (e, t, n) => (Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t);
const fp = (e) => es(e, 0, 1);
const qs = (e) => _n(e);

function l_(e) {
  return da(
    [
      e.policyVersion,
      e.hasMaterial ? "material" : "silent",
      e.voiceCountBias,
      e.gainSpread,
      e.gainExponent,
      e.columnContrastAmount,
      e.attackMs,
      e.releaseMs,
      e.accentAmount,
      e.accentWidthMs,
      e.densitySpreadStrength,
      e.densityShadowLayers,
      e.densityShadowGain,
      e.swarmExtra,
      e.registerTilt,
      e.stochasticKey,
      e.stochasticEnabled ? "stochastic-on" : "stochastic-off",
      e.stochasticAmount,
      e.stochasticTarget,
    ].join("|")
  );
}

/** Computes render-time envelope, contrast, density-shadow, and accent modifiers from descriptors. */
function z3e(e) {
  const t = e.descriptor;
  const n = { ..._3e, ...(e.limits ?? {}) };
  const r = BB(e.stochastic);
  const a = nK(r);

  if (!t.hasMaterial) {
    const L = {
      policyVersion: s_,
      hasMaterial: !1,
      voiceCountBias: 0,
      gainSpread: 1,
      gainExponent: 1,
      columnContrastAmount: 0,
      attackMs: n.maxAttackMs,
      releaseMs: n.minReleaseMs,
      accentAmount: 0,
      accentWidthMs: 0,
      densitySpreadStrength: 0,
      densityShadowLayers: 0,
      densityShadowGain: 0,
      swarmExtra: 0,
      registerTilt: 0,
      stochasticKey: a,
      stochasticEnabled: !1,
      stochasticAmount: 0,
      stochasticTarget: r.target ?? "phase",
    };
    return { ...L, modifierKey: l_(L) };
  }

  const o = fp(t.density);
  const i = fp(t.contrast);
  const s = fp(t.edgeDensity);
  const l = fp(t.entropy);
  const c = fp(t.horizontality);
  const d = fp(t.registerSpan);
  const p = fp(t.vertCenter);

  const f = Math.round(es((o - 0.22) * 8 + d * 2, -2, 6));
  const b = qs(1 + i * 1.55);
  const g = qs(es(0.82 + i * 1.88, 0.72, 2.7));
  const y = qs(es((i - 0.1) / 0.76, 0, 1));
  const x = qs(es(n.maxAttackMs - s * (n.maxAttackMs - n.minAttackMs), n.minAttackMs, n.maxAttackMs));
  const A = qs(es(n.minReleaseMs + c * (n.maxReleaseMs - n.minReleaseMs), n.minReleaseMs, n.maxReleaseMs));
  const M = qs(es(s * (0.12 + i * 0.34), 0, 0.36));
  const v = qs(es(10 + (1 - s) * 40 + c * 18, 8, 68));
  const w = qs(es((o - 0.2) / 0.74, 0, 1));
  const R = w > 0.78 ? 3 : w > 0.42 ? 2 : w > 0.08 ? 1 : 0;
  const k = qs(es(0.018 + w * 0.074 + l * 0.016, 0, 0.12));
  const I = qs(es(l * 0.28 + s * 0.06 + o * 0.04, 0, 0.42));
  const E = qs(es((p - 0.5) * 1.4, -0.7, 0.7));

  const F = {
    policyVersion: s_,
    hasMaterial: !0,
    voiceCountBias: f,
    gainSpread: b,
    gainExponent: g,
    columnContrastAmount: y,
    attackMs: x,
    releaseMs: A,
    accentAmount: M,
    accentWidthMs: v,
    densitySpreadStrength: w,
    densityShadowLayers: R,
    densityShadowGain: k,
    swarmExtra: I,
    registerTilt: E,
    stochasticKey: a,
    stochasticEnabled: r.enabled,
    stochasticAmount: r.amount,
    stochasticTarget: r.target ?? "phase",
  };
  return { ...F, modifierKey: l_(F) };
}

const c_ = (e, t, n) => (Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t);

function j3e(e, t) {
  if (!t.hasMaterial) return e;
  const n = Math.max(3, Math.min(16, e.count + t.voiceCountBias));
  const r = c_((e.swarmDispersion ?? 0) + t.swarmExtra * 0.38, 0, 0.92);
  const a = c_((e.formantFocus ?? 0.5) + t.registerTilt * 0.18, 0, 1);
  return {
    ...e,
    count: n,
    swarmDispersion: r,
    formantFocus: a,
    summary: `${e.summary} · spread ${t.gainSpread.toFixed(2)} · attack ${t.attackMs.toFixed(0)}ms`,
  };
}

/** Measures the maximum absolute sample peak across all channels of AudioBuffer `e`. */
function aK(e) {
  let t = 0;
  for (let n = 0; n < e.numberOfChannels; n += 1) {
    const r = e.getChannelData(n);
    for (let a = 0; a < r.length; a += 1) {
      t = Math.max(t, Math.abs(r[a] ?? 0));
    }
  }
  return t;
}

/** Scales AudioBuffer `e` down only if its current peak exceeds target ceiling `t`. */
function rK(e, t) {
  if (t <= 1e-6) return;
  const n = Array.from({ length: e.numberOfChannels }, (_, i) => e.getChannelData(i));
  let r = 0;
  for (const o of n) {
    for (let i = 0; i < o.length; i += 1) {
      r = Math.max(r, Math.abs(o[i] ?? 0));
    }
  }
  if (r <= t) return;
  const a = t / r;
  for (const o of n) {
    for (let i = 0; i < o.length; i += 1) {
      o[i] = (o[i] ?? 0) * a;
    }
  }
}

/** Post-FX stage 1: expands/compresses time-domain envelope following spectral column energy contrast. */
function G3e(e, t, n) {
  if (!t || t.width < 2 || t.height < 1) return;
  const r = n.columnContrastAmount;
  if (r <= 0.02) return;

  const a = t.width;
  const o = t.height;
  const i = new Float32Array(a);
  let s = 0;
  let l = 0;
  for (let x = 0; x < a; x += 1) {
    let A = 0;
    for (let M = 0; M < o; M += 1) A += Math.max(0, t.get(x, M));
    i[x] = A;
    s = Math.max(s, A);
    l += A;
  }
  if (s <= 1e-9) return;

  const c = l / a / s;
  for (let x = 0; x < a; x += 1) i[x] = Math.max(0, Math.min(1, i[x] / s));

  const d = Array.from({ length: e.numberOfChannels }, (_, A) => e.getChannelData(A));
  const p = aK(e);
  const f = 0.12 + (n.gainSpread - 1) * 0.42;
  const b = n.gainExponent;
  const g = Math.max(1, e.length);
  const y = Math.max(0.12, 1 - Math.min(0.92, c));

  for (let x = 0; x < g; x += 1) {
    const A = (x / Math.max(1, g - 1)) * (a - 1);
    const M = Math.max(0, Math.min(a - 1, Math.floor(A)));
    const v = Math.max(0, Math.min(a - 1, M + 1));
    const w = A - M;
    const R = i[M] ?? 0;
    const k = i[v] ?? R;
    const I = R + (k - R) * w;
    const E = Math.pow(I, b);
    const F = Math.pow(c, b);
    const L = (E - F) / y;
    const B = Math.max(0.42, Math.min(1.42, 1 + L * f * r));
    if (Math.abs(B - 1) < 0.003) continue;
    for (const O of d) {
      O[x] = Math.max(-1, Math.min(1, (O[x] ?? 0) * B));
    }
  }
  rK(e, p);
}

/** Post-FX stage 2: adds 1–3 short stereo cross-fed micro-delay shadow taps for dense canvases. */
function H3e(e, t, n) {
  const r = n.densitySpreadStrength;
  if (r <= 0.035 || e.length < 8 || e.numberOfChannels < 1) return;
  const a = aK(e);
  if (a <= 1e-6) return;

  const o = Array.from({ length: e.numberOfChannels }, (_, A) => e.getChannelData(A));
  const i = o.map((x) => new Float32Array(x));
  const s = e.sampleRate;
  const l = n.densityShadowLayers;
  if (l < 1) return;

  const c = Math.max(0, Math.min(1, t.entropy));
  const d = Math.max(0, Math.min(1, t.registerSpan));
  const p = Math.max(0, Math.min(1, t.horizontality));
  const f = 5.5 + r * 10.5;
  const b = 4 + c * 9 + d * 7.5;
  const g = n.densityShadowGain;
  const y = o.length > 1 ? (0.012 + c * 0.026 + (1 - p) * 0.018) * r : 0;

  for (let x = 0; x < l; x += 1) {
    const A = (x + 1) / l;
    const M = Math.max(1, Math.round(((f + b * A) * s) / 1e3));
    const v = g * (1 - x * 0.23);
    const w = x % 2 === 0 ? 1 : -1;

    for (let R = M; R < e.length; R += 1) {
      const k = R - M;
      for (let I = 0; I < o.length; I += 1) {
        const E = i[I][k] ?? 0;
        const F = i.length > 1 ? (i[(I + 1) % i.length][k] ?? 0) : 0;
        const L = E * v + F * y * w;
        o[I][R] = Math.max(-1, Math.min(1, (o[I][R] ?? 0) + L));
      }
    }
  }
  rK(e, a);
}

/** Post-FX stage 3: applies quadratic-bell transient gain boosts at detected onset positions. */
function V3e(e, t, n) {
  if (n.accentAmount <= 0.005 || t.transientPositions.length < 1) return;
  const r = Math.max(48, Math.round((e.sampleRate * n.accentWidthMs) / 1e3));
  const a = n.accentAmount;
  if (a <= 0.005) return;

  const o = Array.from({ length: e.numberOfChannels }, (_, s) => e.getChannelData(s));
  for (const i of t.transientPositions) {
    const s = Math.round(i * Math.max(1, e.length - 1));
    const l = Math.max(0, s - r);
    const c = Math.min(e.length - 1, s + r);
    for (let d = l; d <= c; d += 1) {
      const p = Math.abs(d - s) / r;
      const f = a * (1 - p) * (1 - p);
      if (f <= 0) continue;
      for (const b of o) {
        b[d] = Math.max(-1, Math.min(1, (b[d] ?? 0) * (1 + f)));
      }
    }
  }
}

/** Resolves the shared render state (descriptor + stochastic + variant + modifiers + derivedProfile). */
function oK(e) {
  const t = LB(e.spectralData);
  const n = BB(e.stochastic);
  const r = nK(n);
  const a = e.bodyVariant ?? null;
  const o = D3e(t);
  const i = a?.profileTransform?.(o, t) ?? o;
  const s = z3e({ descriptor: t, stochastic: n });
  const l = a?.modifiersTransform?.(s, t, i) ?? s;
  return {
    descriptor: t,
    stochastic: n,
    stochasticKey: r,
    variant: a,
    modifiers: l,
    derivedProfile: j3e(i, l),
  };
}

function iK(e) {
  const { descriptor: t, stochasticKey: n, modifiers: r, derivedProfile: a, variant: o } = e;
  return [
    "spektral-synthese-route-v6-shared-render-state",
    t.descriptorKey,
    t.spectralStructureKey,
    t.hasMaterial ? "material" : "silent",
    n,
    r.policyVersion,
    r.modifierKey,
    t.density,
    t.contrast,
    t.vertCenter,
    t.horizontality,
    t.edgeDensity,
    t.entropy,
    t.grainTexture,
    t.registerSpan,
    t.transientPositions.join(","),
    a.seriesType,
    a.phase,
    a.count,
    a.timbreFlavor ?? "plain",
    a.swarmDispersion ?? 0,
    a.formantFocus ?? 0,
    r.voiceCountBias,
    r.gainSpread,
    r.gainExponent,
    r.attackMs,
    r.releaseMs,
    r.accentAmount,
    r.densitySpreadStrength,
    r.swarmExtra,
    r.registerTilt,
    ...(o?.identityParts ?? []).map((i) => String(i ?? "")),
  ].map(String);
}

function jM(e, t, n) {
  return da(iK(oK({ spectralData: e, stochastic: t, bodyVariant: n })).join("|"));
}

/** Full Spectral Synthesis render entry point: base render (`BR`) + 3 post-FX stages + identity summary. */
async function DB(e) {
  const { descriptor: t, stochastic: n, stochasticKey: r, variant: a, modifiers: o, derivedProfile: i } = oK(e);
  const s = await BR({ ...e, derivedProfile: i });
  G3e(s.buffer, e.spectralData, o);
  H3e(s.buffer, t, o);
  V3e(s.buffer, t, o);

  const l = a?.label ?? "Spectral Synthesis";
  const c = a?.presetPrefix ?? "spektral-synthese";
  const d = (a?.identityParts ?? []).map((p) => String(p ?? "")).join("|");

  return {
    buffer: s.buffer,
    summary: {
      ...s.summary,
      presetId: `${c}×${t.descriptorKey}`,
      carrierReading: `${s.summary.carrierReading} · ${l}`,
      directEngineKey: da(
        [
          s.summary.directEngineKey,
          "spektral-synthese-audio-identity-v7-shared-render-state",
          l,
          d,
          ...iK({ descriptor: t, stochasticKey: r, modifiers: o, derivedProfile: i, variant: a }),
          n.enabled ? "stochastic-on" : "stochastic-off",
          n.target ?? "phase",
          n.amount,
        ].join("|")
      ),
    },
  };
}

/* ============================================================================
 * 5. Carrier-to-Donor Anchor Matcher (`NB`)
 * ========================================================================== */

const W3e = { maxCellsPerAnchor: 3, minScore: 0.24 };

function q3e(e, t, n) {
  return Math.max(t, Math.min(n, e));
}

function Q3e(e) {
  return e < 220 ? "low" : e < 1760 ? "mid" : "high";
}

function U3e(e) {
  switch (e.regime) {
    case "transient":
      return ["attack", "sustain", "release"];
    case "noise":
      return ["release", "sustain", "attack"];
    case "cluster":
      return ["sustain", "attack", "release"];
    case "tonal":
    default:
      return ["sustain", "release", "attack"];
  }
}

function K3e(e, t) {
  if (e === t) return 1;
  if ((e === "tonal" && t === "cluster") || (e === "cluster" && t === "tonal")) return 0.78;
  if ((e === "noise" && t === "cluster") || (e === "cluster" && t === "noise")) return 0.62;
  if ((e === "transient" && t === "tonal") || (e === "tonal" && t === "transient")) return 0.58;
  return 0.42;
}

function $3e(e, t) {
  const n = e.indexOf(t);
  return n < 0 ? 0.3 : n === 0 ? 1 : n === 1 ? 0.78 : 0.56;
}

function X3e(e, t) {
  const n = Q3e(e);
  if (n === t) return 1;
  if ((n === "mid" && t === "low") || (n === "mid" && t === "high")) return 0.74;
  return 0.46;
}

function Y3e(e, t) {
  const n = Math.max(0, Math.min(1, e.bandwidthBins / 24));
  const r = t.meanResidualBands.length > 0 ? (t.meanResidualBands[0] ?? 0) : 0.5;
  const a = t.regime === "cluster" || t.regime === "noise" ? 1 : 0;
  return 1 - Math.min(1, Math.abs(n - (0.5 * r + 0.5 * a)));
}

/** Scores compatibility of carrier anchor `e` against donor atlas cell `t`, penalizing pitch/prosody leakage. */
function J3e(e, t) {
  const n = U3e(e);
  const r = X3e(e.centerHz, t.register);
  const a = $3e(n, t.phase);
  const o = K3e(e.regime, t.regime);
  const i = 0.45 + e.energy * 0.55;
  const s = Y3e(e, t);
  const l = 1 - t.pitchLeakRisk;
  const c = 1 - q3e(t.sequenceRecoverability * 0.46 + t.prosodicTrace * 0.34 + t.cellEntanglement * 0.2, 0, 1);
  return (r * 0.2 + a * 0.16 + o * 0.2 + i * 0.08 + s * 0.1 + t.stability * 0.1 + l * 0.08 + c * 0.08) * t.quality;
}

/** Binds every carrier skeleton anchor to its top <= 3 donor atlas cells with normalized weights. */
function NB(e, t, n) {
  const r = { ...W3e };
  const a = [];
  for (const o of e.anchorsByTime) {
    for (const i of o) {
      const s = t.cells
        .map((d) => ({ cell: d, score: J3e(i, d) }))
        .filter((d) => d.score >= r.minScore)
        .sort((d, p) => p.score - d.score)
        .slice(0, r.maxCellsPerAnchor);
      if (!s.length) continue;

      const l = s.reduce((d, p) => d + p.score, 0) || 1;
      const c = s[0].cell;
      a.push({
        carrierAnchorId: i.id,
        donorCellIds: s.map((d) => d.cell.id),
        weights: new Float32Array(s.map((d) => d.score / l)),
        confidence: Math.min(1, l / Math.max(1, s.length)),
        dominantRegister: c.register,
        dominantPhase: c.phase,
        dominantRegime: c.regime,
      });
    }
  }
  return a;
}

/* xen-lazy:lab */

/* ============================================================================
 * 6. Donor Atlas Cell Builder & Leakage-Suppression Engine (`lK`)
 *    Groups donor timbre atoms by (register, phase, regime), computes trimmed
 *    envelopes, quantifies sequence/prosodic leakage, and de-identifies cells.
 * ========================================================================== */

const Z3e = {
  minMembersPerCell: 3,
  maxPitchLeakRisk: 0.92,
  maxSequenceRecoverability: 0.9,
  maxProsodicTrace: 0.88,
  trimRatio: 0.18,
};

function Ur(e, t = 0, n = 1) {
  return Math.max(t, Math.min(n, e));
}

/** Peak-normalizes a non-negative envelope vector to max = 1 (returns copy). */
function Fy(e) {
  let t = 0;
  for (let r = 0; r < e.length; r += 1) t = Math.max(t, e[r] ?? 0);
  if (t <= 1e-6) return e.slice();
  const n = e.slice();
  for (let r = 0; r < n.length; r += 1) n[r] /= t;
  return n;
}

/** Triangular-window 1D smoothing filter of half-width `t` bins. */
function TE(e, t) {
  if (t <= 0) return e.slice();
  const n = new Float32Array(e.length);
  for (let r = 0; r < e.length; r += 1) {
    let a = 0;
    let o = 0;
    for (let i = -t; i <= t; i += 1) {
      const s = r + i;
      if (s < 0 || s >= e.length) continue;
      const l = t + 1 - Math.abs(i);
      a += (e[s] ?? 0) * l;
      o += l;
    }
    n[r] = o > 0 ? a / o : (e[r] ?? 0);
  }
  return n;
}

function e8e(e) {
  if (!e.length) return 0;
  let t = 0;
  for (let n = 0; n < e.length; n += 1) t += e[n] ?? 0;
  return t / e.length;
}

/** Element-wise trimmed mean across an array of equal-length vectors (drops `t` outliers on each tail). */
function nA(e, t) {
  if (!e.length) return new Float32Array(0);
  const n = e[0].length;
  const r = new Float32Array(n);
  const a = Math.max(0, Math.floor(e.length * t));
  for (let o = 0; o < n; o += 1) {
    const i = e.map((p) => p[o] ?? 0).sort((p, f) => p - f);
    const s = Math.min(a, Math.max(0, i.length - 1));
    const l = Math.max(s + 1, i.length - a);
    let c = 0;
    let d = 0;
    for (let p = s; p < l; p += 1) {
      c += i[p] ?? 0;
      d += 1;
    }
    r[o] = d > 0 ? c / d : (i[Math.floor(i.length * 0.5)] ?? 0);
  }
  return r;
}

function ca(e) {
  return e.length ? e.reduce((t, n) => t + n, 0) / e.length : 0;
}

/** Element-wise arithmetic mean of equal-length Float32Arrays. */
function Op(e) {
  if (!e.length) return new Float32Array(0);
  const t = e[0].length;
  const n = new Float32Array(t);
  for (const r of e) {
    for (let a = 0; a < t; a += 1) n[a] += r[a] ?? 0;
  }
  for (let r = 0; r < t; r += 1) n[r] /= e.length;
  return n;
}

function t8e(e, t, n, r, a) {
  if (!a.length) return null;
  return {
    cellId: e,
    register: t,
    phase: n,
    regime: r,
    meanOrderedness: ca(a.map((o) => o.orderedness)),
    meanPartialWeights: Op(a.map((o) => o.partialWeights)),
    meanSpectralSlope: ca(a.map((o) => o.spectralSlope)),
    meanOddEvenBalance: ca(a.map((o) => o.oddEvenBalance)),
    meanInharmonicSpread: ca(a.map((o) => o.inharmonicSpread)),
  };
}

function n8e(e, t, n, r, a) {
  if (!a.length) return null;
  return {
    cellId: e,
    register: t,
    phase: n,
    regime: r,
    meanResonanceStrength: ca(a.map((o) => o.resonanceStrength)),
    meanBodyCentroid: ca(a.map((o) => o.bodyCentroid)),
    meanResonanceSharpness: ca(a.map((o) => o.resonanceSharpness)),
    meanResonanceProfile: Op(a.map((o) => o.resonanceProfile)),
    meanPeakCenters: Op(a.map((o) => o.peakCenters)),
    meanPeakWeights: Op(a.map((o) => o.peakWeights)),
    meanPeakWidths: Op(a.map((o) => o.peakWidths)),
  };
}

function r8e(e, t, n, r, a) {
  if (!a.length) return null;
  return {
    cellId: e,
    register: t,
    phase: n,
    regime: r,
    meanResidualStrength: ca(a.map((o) => o.residualStrength)),
    meanNoiseColorCentroid: ca(a.map((o) => o.noiseColorCentroid)),
    meanResidualFlatness: ca(a.map((o) => o.residualFlatness)),
    meanResidualProfile: Op(a.map((o) => o.residualProfile)),
  };
}

function a8e(e, t, n, r, a, o, i, s) {
  if (!a.length) return null;
  const l = ca(a.map((y) => y.pitchLeakRisk));
  const c = ca(a.map((y) => y.prosodicLeakRisk));
  const d = ca(a.map((y) => y.resonanceLeakRisk));
  const p = ca(a.map((y) => y.articulationLeakRisk));
  const f = Ur(c * 0.5 + i * 0.32 + o * 0.18);
  const b = Ur(ca(a.map((y) => y.overallLeakRisk)) * 0.52 + o * 0.18 + i * 0.16 + s * 0.14);
  const g = Ur(ca(a.map((y) => y.recommendedSuppression)) * 0.55 + b * 0.25 + f * 0.2);
  return {
    cellId: e,
    register: t,
    phase: n,
    regime: r,
    meanPitchLeakRisk: l,
    meanProsodicLeakRisk: f,
    meanResonanceLeakRisk: d,
    meanArticulationLeakRisk: p,
    meanOverallLeakRisk: b,
    meanRecommendedSuppression: g,
  };
}

function o8e(e, t, n, r, a) {
  if (!a.length) return null;
  return {
    cellId: e,
    register: t,
    phase: n,
    regime: r,
    meanTransientStrength: ca(a.map((o) => o.transientStrength)),
    meanOnsetSharpness: ca(a.map((o) => o.onsetSharpness)),
    meanOnsetSpread: ca(a.map((o) => o.onsetSpread)),
    meanDecayTightness: ca(a.map((o) => o.decayTightness)),
    meanTransientProfile: Op(a.map((o) => o.transientProfile)),
  };
}

/** Mean squared error between member envelopes `e` and their cell centroid `t`. */
function u_(e, t) {
  if (!e.length || !t.length) return 0;
  let n = 0;
  let r = 0;
  for (const a of e) {
    for (let o = 0; o < t.length; o += 1) {
      const i = (a[o] ?? 0) - (t[o] ?? 0);
      n += i * i;
      r += 1;
    }
  }
  return r > 0 ? n / r : 0;
}

/** Measures temporal locality (`cellEntanglement`) and frame adjacency (`sequenceRecoverability`). */
function i8e(e, t) {
  const n = Math.max(1, t);
  const r = e.map((f) => f.frameIndex).sort((f, b) => f - b);
  const a = Array.from(new Set(r));
  const o = a.length > 1 ? (a[a.length - 1] - a[0]) / Math.max(1, n - 1) : 0;
  const i = a.length / n;
  let s = 0;
  if (a.length > 1) {
    let f = 0;
    for (let b = 1; b < a.length; b += 1) {
      const g = a[b] - a[b - 1];
      f += Ur(1 - (g - 1) / 6);
    }
    s = f / Math.max(1, a.length - 1);
  }
  const l = Ur(o * 1.6);
  const c = Ur(i * 8);
  const d = Ur(0.52 * (1 - l) + 0.28 * (1 - c) + 0.2 * s);
  const p = Ur(0.5 * s + 0.3 * (1 - l) + 0.2 * (1 - c));
  return {
    uniqueFrameCount: a.length,
    frameSpan: o,
    coverage: i,
    adjacency: s,
    cellEntanglement: d,
    sequenceRecoverability: p,
  };
}

/** Detects smooth monotonic pitch contours across adjacent member frames (`prosodicTrace`). */
function s8e(e) {
  if (e.length < 2) return 0;
  const t = e.slice().sort((d, p) => d.frameIndex - p.frameIndex);
  const n = [];
  const r = [];
  for (let d = 1; d < t.length; d += 1) {
    const p = t[d - 1];
    const f = t[d];
    const b = f.frameIndex - p.frameIndex;
    if (b <= 0 || b > 3) continue;
    const g = Math.log2(Math.max(1e-6, f.centerHz) / Math.max(1e-6, p.centerHz));
    n.push(g);
    r.push(g === 0 ? 0 : g > 0 ? 1 : -1);
  }
  if (!n.length) return 0;

  const a = n.reduce((d, p) => d + Math.abs(p), 0) / n.length;
  let o = 0;
  if (n.length > 1) {
    for (let d = 1; d < n.length; d += 1) {
      const p = n[d] - n[d - 1];
      o += p * p;
    }
    o /= n.length - 1;
  }
  const i = Math.abs(r.reduce((d, p) => d + p, 0)) / n.length;
  const s = n.length / Math.max(1, t.length - 1);
  const l = Ur(1 - a * 10);
  const c = Ur(1 - o * 180);
  return Ur(0.34 * s + 0.34 * i + 0.18 * l + 0.14 * c);
}

/** Estimates pitch-leakage risk from spectral peakiness, variance, sequence recoverability, and prosody. */
function l8e(e, t, n, r) {
  if (!e.length) return 1;
  let a = 0;
  let o = 0;
  for (let c = 0; c < e.length; c += 1) {
    const d = e[c] ?? 0;
    a = Math.max(a, d);
    o += d;
  }
  const i = o / e.length;
  const s = a - i;
  return Ur(0.38 * Ur(s) + 0.18 * Ur(t * 4) + 0.24 * n + 0.2 * r);
}

/** De-identifies a cell's spectral envelope by blending smoothed spectral & formant shapes toward mean. */
function c8e(e, t, n, r, a) {
  const o = 2 + Math.round(n * 3 + r * 2);
  const i = TE(e, o);
  const s = TE(t, 2 + Math.round(r * 3));
  const l = Ur(0.48 + n * 0.22 + r * 0.18 + a * 0.12);
  const c = new Float32Array(e.length);
  const d = e8e(i);
  const p = Ur(0.22 + n * 0.28 + r * 0.28 + a * 0.14, 0.18, 0.86);
  for (let f = 0; f < c.length; f += 1) {
    const g = ((e[f] ?? 0) * (1 - l) + (i[f] ?? 0) * l) * 0.68 + (s[f] ?? 0) * 0.32;
    c[f] = d + (g - d) * (1 - p);
  }
  return Fy(c);
}

function u8e(e, t, n) {
  return Fy(TE(e, 2 + Math.round(n * 2 + t * 1.5)));
}

/** Attenuates low-order donor phrasing modulation channels proportionally to leakage risk. */
function d8e(e, t, n, r) {
  const a = e.slice();
  const o = Ur(0.35 * t + 0.45 * n + 0.2 * r);
  if (a.length > 0) a[0] *= 1 - o * 0.75;
  if (a.length > 1) a[1] *= 1 - o * 0.62;
  if (a.length > 2) a[2] *= 0.92 + (1 - o) * 0.08;
  if (a.length > 3) a[3] = Ur(a[3] * 0.55 + (1 - r) * 0.45);
  return a;
}

function m8e(e, t, n, r) {
  const a = 1 - Ur(e * 4 + t * 3);
  const o = Ur((n - 1) / 6);
  return Ur(a * 0.56 + o * 0.26 + (1 - r) * 0.18);
}

function p8e(e, t, n, r, a, o) {
  const i = e.length > 0 ? e.reduce((l, c) => l + c.quality, 0) / e.length : 0;
  const s = 1 - (n * 0.4 + r * 0.3 + a * 0.2 + o * 0.1);
  return Ur(i * 0.58 + t * 0.27 + s * 0.15);
}

/**
 * Builds the donor timbre atlas from extracted timbre tensor `e`, grouping atoms by
 * `register:phase:regime`, rejecting leaky clusters, and ranking cells by `quality * stability`.
 */
function lK(e, t) {
  const n = { ...Z3e };
  const r = new Map();
  const a = new Map();
  const o = new Map();
  const i = new Map();
  const s = new Map();
  const l = new Map();

  const bucketByCell = (items, map) => {
    for (const d of items ?? []) {
      const p = `${d.register}:${d.phase}:${d.regime}`;
      const f = map.get(p);
      if (f) f.push(d);
      else map.set(p, [d]);
    }
  };

  bucketByCell(e.atoms, r);
  bucketByCell(e.orderedFrames, a);
  bucketByCell(e.resonanceFrames, o);
  bucketByCell(e.residualFrames, i);
  bucketByCell(e.transientFrames, s);
  bucketByCell(e.leakAuditFrames, l);

  const c = [];
  for (const [d, p] of r.entries()) {
    if (p.length < n.minMembersPerCell) continue;
    const [f, b, g] = d.split(":");
    const y = i8e(p, e.sourceFrameCount);
    const x = s8e(p);
    const A = Fy(nA(p.map((W) => W.relativeSpectralEnvelope), n.trimRatio));
    const M = Fy(nA(p.map((W) => W.formantEnvelope), n.trimRatio));
    const v = c8e(A, M, y.sequenceRecoverability, x, y.cellEntanglement);
    const w = u8e(M, y.sequenceRecoverability, x);
    const R = Fy(nA(p.map((W) => W.residualBands), n.trimRatio));
    const k = nA(p.map((W) => W.modulationProfile), n.trimRatio);
    const I = d8e(k, y.sequenceRecoverability, x, y.cellEntanglement);
    const E = u_(p.map((W) => W.relativeSpectralEnvelope), v);
    const F = u_(p.map((W) => W.modulationProfile), I);
    const L = l8e(v, E, y.sequenceRecoverability, x);

    if (
      L > n.maxPitchLeakRisk ||
      y.sequenceRecoverability > n.maxSequenceRecoverability ||
      x > n.maxProsodicTrace
    ) {
      continue;
    }

    const B = m8e(E, F, p.length, y.cellEntanglement);
    const O = p8e(p, B, L, y.sequenceRecoverability, x, y.cellEntanglement);
    const cellId = `atlas-${f}-${b}-${g}`;
    const T = t8e(cellId, f, b, g, a.get(d) ?? []);
    const _ = n8e(cellId, f, b, g, o.get(d) ?? []);
    const G = r8e(cellId, f, b, g, i.get(d) ?? []);
    const j = o8e(cellId, f, b, g, s.get(d) ?? []);
    const N = a8e(cellId, f, b, g, l.get(d) ?? [], y.sequenceRecoverability, x, y.cellEntanglement);

    c.push({
      id: cellId,
      register: f,
      phase: b,
      regime: g,
      meanRelativeSpectralEnvelope: v,
      meanResidualBands: R,
      meanFormantEnvelope: w,
      meanModulationProfile: I,
      memberAtomIds: p.map((W) => W.id),
      memberCount: p.length,
      stability: B,
      pitchLeakRisk: L,
      sequenceRecoverability: y.sequenceRecoverability,
      prosodicTrace: x,
      cellEntanglement: y.cellEntanglement,
      quality: O,
      orderedModel: T,
      resonanceModel: _,
      residualModel: G,
      transientModel: j,
      leakAuditModel: N,
    });
  }

  c.sort((d, p) => p.quality * p.stability - d.quality * d.stability);
  return { cells: c, registerBoundariesHz: e.registerBoundariesHz.slice() };
}