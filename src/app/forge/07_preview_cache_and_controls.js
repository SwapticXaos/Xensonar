/**
 * Spectral Forge — Audition Preview Cache & Playback Transport Controls
 *
 * Part of js-010-main-bundle. Manages cached Forge audio previews, abortable
 * render queues, and audition transport play/stop/loop state.
 */

/* SPEED2: prepare the fixed offline waveform mix once; preserve sum/product order and keep live L0 untouched. */ function __fSpeed2OfflineWaveform(
  /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ mix
) {
  const total = mix.sine + mix.sawtooth + mix.square + mix.triangle;
  if (total < 0.001) return () => 0;
  const inverse = 1 / total,
    sine = mix.sine * inverse,
    saw = mix.sawtooth * inverse,
    square = mix.square * inverse,
    triangle = mix.triangle * inverse,
    hasSine = mix.sine > 0,
    hasSaw = mix.sawtooth > 0,
    hasSquare = mix.square > 0,
    hasTriangle = mix.triangle > 0;
  return (/** @type {number} */ phase) => {
    let value = 0;
    const sin = hasSine || hasSquare ? Math.sin(phase) : 0;
    hasSine && (value += sine * sin);
    hasSaw && (value += saw * mNe(phase));
    hasSquare && (value += square * (sin >= 0 ? 1 : -1));
    hasTriangle && (value += triangle * lx(phase));
    return value;
  };
}
const JNe = 16,
  ZNe = 32,
  e5e = 24,
  t5e = 64,
  n5e = 32768;
function r5e() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function a5e(e) {
  let t = -1,
    n = 0;
  const r = (/** @type {number} */ a, o = {}) => {
    if (!e) return;
    const i = Math.max(0, Math.min(1, a)),
      s = r5e();
    (o.force || i >= 1 || i - t >= 0.0125 || s - n >= 90) && ((t = i), (n = s), e(i));
  };
  return {
    emit: r,
    mapPhase: (/** @type {number} */ a, /** @type {number} */ o) => (i) => {
      r(a + Math.max(0, Math.min(1, i)) * (o - a));
    }
  };
}
function Hf() {
  const e = globalThis.scheduler;
  return typeof e?.yield == "function" ? e.yield() : new Promise((t) => setTimeout(t, 0));
}
class o5e {
  constructor(t) {
    this.getAudioContext = t;
  }
  getContext() {
    return this.getAudioContext();
  }
  async renderToBuffer(/** @type {Xen.SpectralGrid} */ t, /** @type {string} */ n, /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ r, a, o) {
    const /** @type {AudioContext} */ i = this.getContext(),
      s = i.sampleRate,
      l = Math.max(0.005, o?.durationSec ?? Ar),
      c = Math.round(l * s),
      /** @type {AudioBuffer} */ d = i.createBuffer(1, c, s),
      p = d.getChannelData(0),
      f = t.width,
      b = t.height,
      g = c / f,
      y = a5e(a);
    y.emit(0.01, { force: !0 });
    const x = y.mapPhase(0.02, 0.9);
    (n === "additive"
      ? await this.renderAdditive(t, p, c, f, b, g, s, r, x)
      : n === "granular"
        ? await this.renderGranular(t, p, c, f, b, g, s, r, x)
        : n === "glyph"
          ? await this.renderGlyph(t, p, c, f, b, g, s, r, x)
          : await this.renderIFFT(t, p, c, f, b, g, s, x),
      y.emit(0.9, { force: !0 }));
    let A = 0;
    const M = n5e;
    for (let v = 0; v < c; v++)
      ((A = Math.max(A, Math.abs(p[v]))),
        v > 0 && v % M === 0 && (y.emit(0.9 + (v / c) * 0.045), await Hf()));
    if ((y.emit(0.945, { force: !0 }), A > 0)) {
      const v = 0.8 / A;
      for (let w = 0; w < c; w++)
        ((p[w] *= v), w > 0 && w % M === 0 && (y.emit(0.945 + (w / c) * 0.05), await Hf()));
    }
    return (
      y.emit(1, { force: !0 }),
      typeof globalThis.__xenSealAudioBuffer === "function" &&
        globalThis.__xenSealAudioBuffer(d, 1),
      d
    );
  }
  async renderAdditive(/** @type {Xen.SpectralGrid} */ t, /** @type {Float32Array} */ n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, /** @type {number} */ i, /** @type {number} */ s, /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ l, c) {
    const d = JNe,
      p = new Float32Array(o),
      __fSpeed2Wave = __fSpeed2OfflineWaveform(l);
    for (let f = 0; f < o; f += d) {
      const b = Math.min(f + d, o);
      for (let g = f; g < b; g++) {
        const y = hs(g, o);
        if (y < 20 || y > 2e4) continue;
        let x = !1;
        for (let v = 0; v < a; v++)
          if (t.get(v, g) > 0.001) {
            x = !0;
            break;
          }
        if (!x) continue;
        const A = (2 * Math.PI * y) / s;
        let M = p[g];
        for (let v = 0; v < r; v++) {
          const w = (v / r) * a,
            R = Math.floor(w),
            k = Math.min(R + 1, a - 1),
            I = w - R,
            E = t.get(R, g),
            F = t.get(k, g),
            L = E + (F - E) * I;
          (L > 0.001 && (n[v] += __fSpeed2Wave(M) * L * 0.02), (M += A));
        }
        p[g] = M % (2 * Math.PI);
      }
      (c && c(b / o), await Hf());
    }
  }
  async renderGranular(/** @type {Xen.SpectralGrid} */ t, /** @type {Float32Array} */ n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, /** @type {number} */ i, /** @type {number} */ s, /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ l, c) {
    const d = ZNe,
      __fSpeed2Wave = __fSpeed2OfflineWaveform(l);
    for (let p = 0; p < a; p += d) {
      const f = Math.min(p + d, a);
      for (let b = p; b < f; b++) {
        const g = Math.round((b / a) * r);
        for (let y = 0; y < o; y++) {
          const x = t.get(b, y);
          if (x < 0.01) continue;
          const A = hs(y, o);
          if (A < 20 || A > 2e4) continue;
          const M = t.getGrain(b, y),
            v = 0.001 + M * M * 0.149,
            w = Math.max(4, Math.round(v * s)),
            R = Math.max(1, Math.round(1 + M * 2));
          for (let k = 0; k < R; k++) {
            const I = Math.round(Math.random() * i),
              E = g + I,
              F = Math.random() * 2 * Math.PI,
              L = (2 * Math.PI * A) / s,
              B = M < 0.3 ? 1 + (Math.random() - 0.5) * 0.1 * (1 - M * 3) : 1;
            for (let O = 0; O < w; O++) {
              const T = E + O;
              if (T < 0 || T >= r) continue;
              const _ = 0.5 * (1 - Math.cos((2 * Math.PI * O) / w)),
                G = F + L * O * B;
              n[T] += (__fSpeed2Wave(G) * x * _ * 0.015) / R;
            }
          }
        }
      }
      c && (c(f / a), await Hf());
    }
  }
  async renderGlyph(/** @type {Xen.SpectralGrid} */ t, /** @type {Float32Array} */ n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, /** @type {number} */ i, /** @type {number} */ s, /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ l, c) {
    const __fSpeed2Wave = __fSpeed2OfflineWaveform(l),
      d = e5e,
      p = 5,
      f = new Float32Array(o),
      b = new Float32Array(a);
    for (let g = 0; g < a; g++) {
      let y = 0;
      for (let x = 0; x < o; x++) y += t.get(g, x);
      b[g] = y / Math.max(1, o);
    }
    for (let g = 0; g < a; g += d) {
      const y = Math.min(g + d, a);
      for (let x = g; x < y; x++) {
        const A = Math.round((x / a) * r),
          M = x > 0 ? b[x - 1] : 0,
          v = x < a - 1 ? b[x + 1] : 0,
          w = Math.max(0, b[x] - Math.max(M, v) * 0.82),
          R = [];
        for (let k = 1; k < o - 1; k++) {
          const I = t.get(x, k);
          if (I < 0.05) continue;
          const E = t.get(x, k - 1),
            F = t.get(x, k + 1);
          I < E || I < F || R.push({ y: k, amp: I + w * 0.55 + t.getGrain(x, k) * 0.06 });
        }
        if ((R.sort((k, I) => I.amp - k.amp), (R.length = Math.min(p, R.length)), !!R.length))
          for (let k = 0; k < R.length; k++) {
            const I = R[k].y,
              E = t.get(x, I),
              F = hs(I, o);
            if (F < 20 || F > 18e3) continue;
            const L = t.getGrain(x, I),
              B = 0.014 + L * L * 0.18 + w * 0.06,
              O = Math.max(8, Math.round(B * s)),
              T = A + Math.round((k / Math.max(1, R.length)) * i * 0.55),
              _ = (2 * Math.PI * F) / s;
            let G = f[I] || Math.random() * Math.PI * 2;
            const j = Math.min(1, E * (0.75 + w * 1.4)),
              N = 0.014 + E * 0.055;
            for (let W = 0; W < O; W++) {
              const V = T + W;
              if (V < 0 || V >= r) break;
              const U = W / Math.max(1, O - 1),
                H = Math.sin(Math.min(1, U) * Math.PI) * Math.exp(-U * (2.8 - L * 1.1)),
                q = Math.sin(U * Math.PI * (1.5 + L * 2.4)) * 0.12 * j;
              ((n[V] += __fSpeed2Wave(G + q) * H * N * (1 - k * 0.12)), (G += _ * (1 + w * 0.015)));
            }
            f[I] = G % (2 * Math.PI);
          }
      }
      (c && c(y / a), await Hf());
    }
  }
  async renderIFFT(/** @type {Xen.SpectralGrid} */ t, /** @type {Float32Array} */ n, /** @type {number} */ r, /** @type {number} */ a, /** @type {number} */ o, /** @type {number} */ i, /** @type {number} */ s, l) {
    const d = new Float32Array(2048);
    for (let p = 0; p < 2048; p++) d[p] = 0.5 * (1 - Math.cos((2 * Math.PI * p) / 2047));
    for (let p = 0; p < a; p++) {
      const f = new Float32Array(2048),
        b = new Float32Array(2048);
      for (let x = 0; x < o; x++) {
        const A = t.get(p, x);
        if (A < 0.001) continue;
        const M = hs(x, o),
          v = Math.round((M / s) * 2048);
        if (v > 0 && v < 2048 / 2) {
          const w = Math.random() * 2 * Math.PI;
          ((f[v] += A * Math.cos(w)),
            (b[v] += A * Math.sin(w)),
            (f[2048 - v] = f[v]),
            (b[2048 - v] = -b[v]));
        }
      }
      const g = this.idft(f, b, 2048),
        y = Math.round(p * i);
      for (let x = 0; x < 2048 && y + x < r; x++) n[y + x] += g[x] * d[x] * 0.5;
      l && p % t5e === 0 && (l(p / a), await Hf());
    }
  }
  idft(/** @type {Float32Array} */ t, /** @type {Float32Array} */ n, /** @type {number} */ r) {
    const a = new Float32Array(r),
      o = [];
    for (let i = 0; i < r; i++) (Math.abs(t[i]) > 1e-4 || Math.abs(n[i]) > 1e-4) && o.push(i);
    for (let i = 0; i < r; i++) {
      let s = 0;
      for (const l of o) {
        const c = (2 * Math.PI * l * i) / r;
        s += t[l] * Math.cos(c) - n[l] * Math.sin(c);
      }
      a[i] = s / r;
    }
    return a;
  }
}
function i5e(/** @type {number} */ e) {
  return Math.max(0, Math.min(1, e));
}
function Ad(/** @type {Float32Array | undefined} */ e, /** @type {number} */ t) {
  return e && e.length === t ? e : new Float32Array(t);
}
function s5e(/** @type {Float32Array} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = Math.max(1, t * n),
    a = new Float32Array(Math.max(0, t)),
    o = new Float32Array(Math.max(0, n)),
    i = 0.0025;
  let s = 0,
    l = 0,
    c = 0,
    d = 0,
    p = 0;
  const f = Math.max(1, Math.floor(t / 2));
  for (let I = 0; I < n; I += 1)
    for (let E = 0; E < t; E += 1) {
      const F = I * t + E,
        L = Math.max(0, e[F] ?? 0);
      (L > i && (s += 1),
        (l += L),
        (a[E] += L),
        (o[I] += L),
        (c = Math.max(c, L)),
        E < f ? (d += L) : (p += L));
    }
  let b = 0,
    g = 0,
    /** @type {number | null} */ y = null,
    /** @type {number | null} */ x = null,
    A = 0;
  const M = i * Math.max(1, n * 0.35);
  for (let I = 0; I < t; I += 1) {
    const E = a[I] ?? 0;
    ((A = Math.max(A, E)), E > M && ((b += 1), (g += E), y === null && (y = I), (x = I)));
  }
  let v = 0;
  const w = i * Math.max(1, t * 0.35);
  for (let I = 0; I < n; I += 1) (o[I] ?? 0) > w && (v += 1);
  const R = l / r,
    k = (d - p) / Math.max(1e-6, d + p);
  return {
    activeCellCount: s,
    totalPaintedEnergy: l,
    meanPaintedEnergy: R,
    maxPaintedEnergy: c,
    activeCoverageRatio: s / r,
    earlyEnergy: d,
    lateEnergy: p,
    earlyLateEnergySkew: k,
    timeEnergy: a,
    bandEnergy: o,
    activeColumnCount: b,
    activeBandCount: v,
    firstActiveColumn: y,
    lastActiveColumn: x,
    activeDurationRatio: t > 0 ? b / t : 0,
    maxColumnEnergy: A,
    meanActiveColumnEnergy: b > 0 ? g / b : 0
  };
}
function l5e(e, t, n, r, a, /** @type {Float32Array} */ o) {
  let i = 0,
    s = 0,
    l = 0,
    c = 0,
    d = 0,
    p = 0;
  for (let R = 0; R < o.length; R += 1) {
    const k = Math.max(0, o[R] ?? 0);
    k <= 0.0025 ||
      ((i += 1),
      (s += (e[R] ?? 0) * k),
      (l += (t[R] ?? 0) * k),
      (c += (n[R] ?? 0) * k),
      (d += (r[R] ?? 0) * k),
      (p += (a[R] ?? 0) * k));
  }
  const f = Math.max(
      1e-6,
      Array.from(o).reduce((R, k) => R + Math.max(0, k), 0)
    ),
    b = s / f,
    g = l / f,
    y = c / f,
    x = d / f,
    A = p / f;
  let /** @type {any} */ M = "none",
    /** @type {any} */ v = 0;
  const w = [
    ["body", g],
    ["air", y],
    ["impact", x],
    ["trace", A]
  ];
  for (const [R, k] of w) k > v && ((M = R), (v = k));
  return {
    meanSourceWeight: i ? b : 0,
    meanBody: i ? g : 0,
    meanAir: i ? y : 0,
    meanImpact: i ? x : 0,
    meanTrace: i ? A : 0,
    dominantLayer: M
  };
}
function c5e(/** @type {Float32Array} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = new Float32Array(e.length);
  if (!t || !n) return r;
  for (let a = 0; a < n; a += 1)
    for (let o = 0; o < t; o += 1) {
      let i = 0,
        s = 0;
      for (let l = Math.max(0, a - 1); l <= Math.min(n - 1, a + 1); l += 1)
        for (let c = Math.max(0, o - 1); c <= Math.min(t - 1, o + 1); c += 1)
          ((i += Math.max(0, e[l * t + c] ?? 0)), (s += 1));
      r[a * t + o] = s ? i5e(i / s) : 0;
    }
  return r;
}
function ev(/** @type {Xen.SpectralGrid} */ e, /** @type {xDe=} */ t) {
  const n = e.width,
    r = e.height,
    a = n * r,
    o = e.data,
    i = o,
    s = Ad(t?.bodyMass, a),
    l = s.length === a ? s : o,
    c = c5e(o, n, r),
    d = Ad(t?.sourceTime, a),
    p = Ad(t?.sourceBand, a),
    f = Ad(t?.sourceWeight, a),
    b = Ad(t?.bodyBias, a),
    g = Ad(t?.airBias, a),
    y = Ad(t?.impactBias, a),
    x = Ad(t?.traceBias, a);
  return {
    presence: {
      width: n,
      height: r,
      energy: o,
      paintedPresence: i,
      thickness: l,
      density: c,
      stats: s5e(o, n, r)
    },
    interpretation: {
      width: n,
      height: r,
      sourceTime: d,
      sourceBand: p,
      sourceWeight: f,
      bodyBias: b,
      airBias: g,
      impactBias: y,
      traceBias: x,
      stats: l5e(f, b, g, y, x, i)
    }
  };
}
class u5e {
  constructor(t) {
    this.getAudioContext = t;
  }
  getContext() {
    return this.getAudioContext();
  }
  renderForge3BodyPreviewToBuffer(/** @type {Xen.SourceAsset} */ t, /** @type {Xen.SpectralGrid} */ n, /** @type {xDe} */ r, /** @type {number} */ a) {
    const /** @type {AudioContext} */ o = this.getContext(),
      i = t.sampleRate,
      s = Math.max(1, Math.round(Math.max(0.05, a) * i)),
      /** @type {AudioBuffer} */ l = o.createBuffer(1, s, i),
      c = l.getChannelData(0),
      d = Math.max(0, Math.floor(t.importStartSec * i)),
      p = Math.max(
        1,
        Math.min(t.monoSamples.length - d, Math.floor(Math.max(0.05, t.importDurationSec) * i))
      ),
      f = t.monoSamples.subarray(d, d + p),
      b = ev(n, r),
      { presence: g, interpretation: y } = b,
      x = g.width,
      A = g.height,
      M = s / Math.max(1, x),
      v = (/** @type {number} */ R) => 0.5 - 0.5 * Math.cos(Math.PI * 2 * Math.max(0, Math.min(1, R)));
    for (let R = 0; R < x; R++) {
      let k = 0,
        I = 0,
        E = R / Math.max(1, x - 1),
        F = 0.5,
        L = 0.4,
        B = 0.3,
        O = 0.15,
        T = 0.12;
      for (let Q = 0; Q < A; Q++) {
        const ne = Q * x + R,
          ee = g.energy[ne] ?? 0;
        if (ee <= 5e-4) continue;
        const ie = y.sourceWeight[ne] ?? 0,
          de = ee * (0.25 + ie * 0.75);
        ((k += ee),
          (I += de),
          (E += (y.sourceTime[ne] ?? 0) * de),
          (F += (y.sourceBand[ne] ?? 0) * de),
          (L += (y.bodyBias[ne] ?? 0) * de),
          (B += (y.airBias[ne] ?? 0) * de),
          (O += (y.impactBias[ne] ?? 0) * de),
          (T += (y.traceBias[ne] ?? 0) * de));
      }
      const _ = k / Math.max(1, A * 0.12),
        G = Math.max(0, Math.min(1, _ * 5.2));
      if (G < 0.002) continue;
      I > 1e-6 &&
        ((E /= 1 + I),
        (F /= 0.5 + I),
        (L /= 0.4 + I),
        (B /= 0.3 + I),
        (O /= 0.15 + I),
        (T /= 0.12 + I));
      const j = 0.018 + L * 0.06 + O * 0.012 + T * 0.02,
        N = Math.max(48, Math.min(Math.round(j * i), Math.round(M * 2.6))),
        W = Math.round((R + 0.5) * M),
        V = Math.max(0, W - Math.floor(N / 2)),
        U = Math.round(Math.max(0, Math.min(p - 1, E * (p - 1)))),
        H = Math.max(0, Math.min(p - N - 1, U - Math.floor(N / 2))),
        q = Math.max(0, Math.min(1, 1 - F)),
        K = Math.max(0, Math.min(1, L - B * 0.3)),
        Y = Math.max(0, Math.min(1, B)),
        J = Math.max(0, Math.min(1, O)),
        Z = Math.max(0, Math.min(1, T));
      let te = 0,
        X = 0;
      for (let Q = 0; Q < N; Q++) {
        const ne = V + Q,
          ee = H + Q;
        if (ne >= s || ee >= p) break;
        const ie = f[ee] ?? 0;
        X = X + (ie - X) * (0.08 + K * 0.18);
        const de = ie - te;
        te = ie;
        const ue =
            X * (0.7 + K * 0.6) +
            ie * 0.18 +
            de * (0.25 + Y * 0.85 + q * 0.35 + J * 0.25) +
            de * Z * 0.15,
          fe = v(Q / Math.max(1, N - 1));
        c[ne] += ue * fe * G * 0.55;
      }
    }
    let w = 0;
    for (let R = 0; R < s; R++) w = Math.max(w, Math.abs(c[R]));
    if (w > 1e-4) {
      const R = 0.9 / w;
      for (let k = 0; k < s; k++) c[k] *= R;
    }
    return (
      typeof globalThis.__xenSealAudioBuffer === "function" &&
        globalThis.__xenSealAudioBuffer(l, 1),
      l
    );
  }
  renderForge3BodyDrivenPreviewToBuffer(/** @type {Xen.SourceAsset} */ t, n, r) {
    const /** @type {AudioContext} */ a = this.getContext(),
      o = t.sampleRate,
      i = Math.max(1, Math.round(Math.max(0.05, r) * o)),
      /** @type {AudioBuffer} */ s = a.createBuffer(1, i, o),
      l = s.getChannelData(0),
      c = Math.max(1, n.width || 1),
      d = Math.max(1, n.height || 1),
      p = i / Math.max(1, c),
      f = Math.max(0, Math.floor(t.importStartSec * o)),
      b = Math.max(
        1,
        Math.min(t.monoSamples.length - f, Math.floor(Math.max(0.05, t.importDurationSec) * o))
      ),
      g = t.monoSamples.subarray(f, f + b),
      y = (/** @type {number} */ A) => 0.5 - 0.5 * Math.cos(Math.PI * 2 * Math.max(0, Math.min(1, A)));
    for (let A = 0; A < c; A++) {
      let M = 0,
        v = 0,
        w = A / Math.max(1, c - 1),
        R = 0.5,
        k = 0.45,
        I = 0.2,
        E = 0.12,
        F = 0.08;
      for (let J = 0; J < d; J++) {
        const Z = J * c + A,
          te = n.bodyMass[Z] ?? 0,
          X = n.sourceWeight[Z] ?? 0,
          Q = Math.max(te, X * 0.6);
        if (Q <= 0.02) continue;
        const ne = Q * (0.2 + X * 0.8);
        ((M += Q),
          (v += ne),
          (w += (n.sourceTime[Z] ?? 0) * ne),
          (R += (n.sourceBand[Z] ?? 0) * ne),
          (k += (n.bodyBias[Z] ?? 0) * ne),
          (I += (n.airBias[Z] ?? 0) * ne),
          (E += (n.impactBias[Z] ?? 0) * ne),
          (F += (n.traceBias[Z] ?? 0) * ne));
      }
      const L = M / Math.max(1, d * 0.18),
        B = Math.max(0, Math.min(1, L * 3.4));
      if (B < 0.012) continue;
      v > 1e-6 &&
        ((w /= 1 + v),
        (R /= 0.5 + v),
        (k /= 0.45 + v),
        (I /= 0.2 + v),
        (E /= 0.12 + v),
        (F /= 0.08 + v));
      const O = 0.024 + k * 0.05 + I * 0.02 + E * 0.014 + F * 0.015,
        T = Math.max(64, Math.min(Math.round(O * o), Math.round(p * 3.2))),
        _ = Math.round((A + 0.5) * p),
        G = Math.max(0, _ - Math.floor(T / 2)),
        j = Math.round(Math.max(0, Math.min(b - 1, w * (b - 1)))),
        N = Math.max(0, Math.min(b - T - 1, j - Math.floor(T / 2))),
        W = Math.max(0, Math.min(1, 1 - R)),
        V = Math.max(0, Math.min(1, k - I * 0.18)),
        U = Math.max(0, Math.min(1, I)),
        H = Math.max(0, Math.min(1, E)),
        q = Math.max(0, Math.min(1, F));
      let K = 0,
        Y = 0;
      for (let J = 0; J < T; J++) {
        const Z = G + J,
          te = N + J;
        if (Z >= i || te >= b) break;
        const X = g[te] ?? 0;
        Y = Y + (X - Y) * (0.06 + V * 0.22);
        const Q = X - K;
        K = X;
        let ne = Y * (0.72 + V * 0.55);
        ((ne += X * (0.12 + W * 0.16)),
          (ne += Q * (0.18 + U * 0.7 + H * 0.35)),
          (ne += (Math.random() * 2 - 1) * U * 0.06),
          (ne += Q * q * 0.12));
        const ee = y(J / Math.max(1, T - 1));
        l[Z] += ne * ee * B * 0.7;
      }
    }
    let x = 0;
    for (let A = 0; A < i; A++) x = Math.max(x, Math.abs(l[A]));
    if (x > 1e-4) {
      const A = 0.9 / x;
      for (let M = 0; M < i; M++) l[M] *= A;
    }
    return (
      typeof globalThis.__xenSealAudioBuffer === "function" &&
        globalThis.__xenSealAudioBuffer(s, 1),
      s
    );
  }
}
const kU = "spectral-forge-preview-render-cache-7.5.157-content-addressed-serial-after-paint",
  PU = 8,
  S0 = new Map(),
  J1 = new Map(),
  Vf = new Map();
function WO(/** @type {Float32Array} */ e) {
  const t = new Uint32Array(e.buffer, e.byteOffset, Math.floor(e.byteLength / 4));
  let n = 2166136261 ^ (e.length >>> 0);
  for (let r = 0; r < t.length; r += 1) ((n ^= t[r]), (n = Math.imul(n, 16777619) >>> 0));
  return `${e.length}:${n.toString(36)}`;
}
function d5e(/** @type {Xen.SpectralGrid} */ e) {
  return [e.width, e.height, WO(e.data), WO(e.grainData)].join(":");
}
function IU(/** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ e) {
  return [
    `sine=${Math.round((e.sine ?? 0) * 1e4)}`,
    `triangle=${Math.round((e.triangle ?? 0) * 1e4)}`,
    `sawtooth=${Math.round((e.sawtooth ?? 0) * 1e4)}`,
    `square=${Math.round((e.square ?? 0) * 1e4)}`
  ].join(",");
}
function m5e(/** @type {Xen.Props<'spectralData' | 'waveformMix'>} */ e) {
  return [
    kU,
    d5e(e.spectralData),
    e.synthMode,
    IU(e.waveformMix),
    Math.round(e.durationSec * 1e3),
    Math.round(e.sampleRate)
  ].join("|");
}
function p5e(/** @type {Xen.Props<'waveformMix'>} */ e) {
  return [
    kU,
    "lineage",
    e.synthMode,
    IU(e.waveformMix),
    Math.round(e.durationSec * 1e3),
    Math.round(e.sampleRate)
  ].join("|");
}
function __xenPreviewBufBytes(/** @type {AudioBuffer | null | undefined} */ b) {
  return (b?.length ?? 0) * (b?.numberOfChannels ?? 1) * 4;
}
function __xenTrimLineageMap(m, max = 6) {
  for (; m.size > max;) {
    const k = m.keys().next().value;
    if (k == null) break;
    m.delete(k);
  }
}
function qO(e, t) {
  if (t && typeof globalThis.__xenSealAudioBuffer === "function")
    globalThis.__xenSealAudioBuffer(t, 1);
  S0.delete(e);
  S0.set(e, t);
  let bytes = 0;
  for (const b of new Set(S0.values())) bytes += __xenPreviewBufBytes(b);
  while (S0.size > 1 && (S0.size > PU || bytes > 64 * 1024 * 1024)) {
    const n = S0.keys().next().value;
    if (!n) break;
    S0.delete(n);
    bytes = 0;
    for (const b of new Set(S0.values())) bytes += __xenPreviewBufBytes(b);
  }
  return t;
}
function h5e(/** @type {string} */ e) {
  return S0.has(e);
}
async function EU(/** @type {Xen.Props<'spectralData'>} */ e) {
  const t = S0.get(e.key);
  if (t) {
    const prev = Vf.get(e.lineageKey),
      snap =
        prev &&
        prev.key === e.key &&
        prev.snapshot &&
        prev.snapshot.width === e.spectralData.width &&
        prev.snapshot.height === e.spectralData.height
          ? prev.snapshot
          : rh(e.spectralData);
    return (
      S0.delete(e.key),
      S0.set(e.key, t),
      Vf.delete(e.lineageKey),
      Vf.set(e.lineageKey, { key: e.key, snapshot: snap, buffer: t }),
      __xenTrimLineageMap(Vf, 6),
      { buffer: t, cacheHit: !0, partialRender: !1, reusedFraction: 1 }
    );
  }
  const n = J1.get(e.key);
  if (n) return { buffer: await n, cacheHit: !0, partialRender: !1, reusedFraction: 1 };
  const r = Vf.get(e.lineageKey),
    a = PR({
      spectralData: e.spectralData,
      previousSnapshot: r?.snapshot,
      durationSec: e.durationSec,
      guardSec: e.guardSec,
      maxRenderFraction: e.maxRenderFraction
    });
  if (r && a.plan.mode === "unchanged")
    return (
      qO(e.key, r.buffer),
      Vf.delete(e.lineageKey),
      Vf.set(e.lineageKey, { key: e.key, snapshot: a.snapshot, buffer: r.buffer }),
      { buffer: r.buffer, cacheHit: !0, partialRender: !1, reusedFraction: 1 }
    );
  let o = !1,
    i = 0;
  const s = (async () => {
    let c;
    if (r && a.plan.mode === "partial" && a.cropped) {
      const d = await e.renderWindow(a.cropped, a.plan.segmentDurationSec, a.plan);
      ((c = kR({
        previous: r.buffer,
        replacement: d,
        plan: a.plan,
        fullWidth: e.spectralData.width
      })),
        (o = !0),
        (i = Math.max(0, 1 - a.plan.renderFraction)));
    } else c = await e.renderFull();
    (qO(e.key, c),
      Vf.delete(e.lineageKey),
      Vf.set(e.lineageKey, { key: e.key, snapshot: a.snapshot ?? rh(e.spectralData), buffer: c }),
      __xenTrimLineageMap(Vf, 6));
    return c;
  })().finally(() => {
    J1.get(e.key) === s && J1.delete(e.key);
  });
  return (J1.set(e.key, s), { buffer: await s, cacheHit: !1, partialRender: o, reusedFraction: i });
}
async function f5e(e) {
  return EU(e);
} /* Preview-owned idle suspension. Rendering creates buffers even while suspended;
   only audible starts claim/resume this context. Never closes or touches Live Room. */
function __xenForgePreviewIdle(owner) {
  if (owner.__previewIdle) return owner.__previewIdle;
  /** @type {Record<string, any>} */
  const idle = {
    timer: null,
    version: 0,
    suspendJob: null,
    pending: 0,
    busy: () =>
      !!(
        owner.isPlaying === true ||
        owner.playing === true ||
        owner.__previewColumns?.size ||
        owner.__f333NavigatorPreviewActive ||
        idle.pending
      ),
    claim() {
      idle.version++;
      if (idle.timer !== null) {
        clearTimeout(idle.timer);
        idle.timer = null;
      }
    },
    schedule() {
      if (idle.timer !== null) {
        clearTimeout(idle.timer);
        idle.timer = null;
      }
      const ctx = owner.ctx,
        version = idle.version;
      if (!ctx || ctx.state !== "running" || idle.busy() || idle.suspendJob) return;
      idle.timer = setTimeout(async () => {
        idle.timer = null;
        if (ctx !== owner.ctx || version !== idle.version || ctx.state !== "running" || idle.busy())
          return;
        let job;
        try {
          job = ctx.suspend();
          idle.suspendJob = job;
          await job;
        } catch {
        } finally {
          if (idle.suspendJob === job) idle.suspendJob = null;
        }
      }, 1200);
    },
    async ready(/** @type {AudioContext} */ ctx, isCurrent = () => true) {
      idle.claim();
      idle.pending++;
      try {
        // A resume issued before a pending suspend settles can be overtaken by it.
        const job = idle.suspendJob;
        if (job)
          try {
            await job;
          } catch {}
        if (ctx !== owner.ctx || !isCurrent()) return false;
        if (ctx.state !== "running") await ctx.resume();
        return ctx === owner.ctx && isCurrent();
      } finally {
        idle.pending--;
        idle.schedule();
      }
    }
  };
  return (owner.__previewIdle = idle);
}
globalThis.__xenCreateForgePreviewAudioContext = function __xenCreateForgePreviewAudioContext() {
  const isElectron = globalThis.__xenDesktopRuntime === "electron";
  const cfgSec = Math.max(
    Number(globalThis.__xenWebAudioBuffer?.activeLatencySec) || 0,
    Number(globalThis.__xenWebAudioBuffer?.latencySec) || 0
  );
  const hint =
    isElectron || (Number.isFinite(cfgSec) && cfgSec > 0)
      ? Math.max(0.15, Math.min(0.25, cfgSec || 0.15))
      : "playback";
  let /** @type {AudioContext} */ ctx;
  try {
    ctx = isElectron
      ? new AudioContext({ latencyHint: hint })
      : new AudioContext({ latencyHint: "playback", sampleRate: 44100 });
  } catch {
    try {
      ctx = new AudioContext({ latencyHint: "playback" });
    } catch {
      ctx = new AudioContext();
    }
  }
  if (isElectron) ctx.__xenSkipDesktopTap = !0;
  return ctx;
};
class g5e {
  /** @type {AudioContext | null} */
  ctx = null;
  /** @type {AudioBufferSourceNode | null} */
  currentSource = null;
  isPlaying = !1;
  /** The Navigator plays its selection through this player. */
  __f333NavigatorPreviewActive = !1;
  /** @type {import('../../ts/forge/forgeState').ForgePreviewSession | null} */
  __f340PreviewSession = null;
  startTime = 0;
  startOffset = 0;
  /** @type {((seconds: number) => void) | null} */
  onPositionUpdate = null;
  /** @type {number | null} */
  animFrameId = null;
  /** @type {AudioBuffer | null} */
  renderedBuffer = null;
  /** @type {string | null} */
  renderedBufferCacheKey = null;
  playToken = 0;
  /** @type {(() => void) | null} */
  currentBufferCleanup = null;
  /** @type {(() => void) | null} */
  donorPreviewOnStop = null;
  /** @type {any[]} */
  guideNodes = [];
  /** @type {(() => void) | null} */
  rootFollowPreviewCleanup = null;
  carrierDonorBodyRenderer = new YNe(() => this.getContext());
  spectralBufferRenderer = new o5e(() => this.getContext());
  forge3BodyRenderer = new u5e(() => this.getContext());
  constructor() {}
  getContext() {
    if (!this.ctx || this.ctx.state === "closed") {
      this.ctx = globalThis.__xenCreateForgePreviewAudioContext();
    }
    __xenForgePreviewIdle(this).schedule();
    return this.ctx;
  }
  async renderToBuffer(/** @type {Xen.SpectralGrid | ph} */ t, /** @type {string} */ n, /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ r, a, o) {
    const i = await this.spectralBufferRenderer.renderToBuffer(t, n, r, a, o);
    return ((this.renderedBuffer = i), (this.renderedBufferCacheKey = null), i);
  }
  async playBufferInternal(/** @type {AudioBuffer} */ t, /** @type {number} */ n, /** @type {number} */ r, a, o, i) {
    if (i?.isCurrent && !i.isCurrent()) return !1;
    this.stop(!!i?.__f340PreserveSession);
    const s = this.playToken,
      l = this.getContext();
    if (
      !(await __xenForgePreviewIdle(this).ready(
        l,
        () => this.playToken === s && (!i?.isCurrent || i.isCurrent())
      ))
    )
      return !1;
    this.onPositionUpdate = a || null;
    const c = l.createBufferSource();
    c.buffer = t;
    const d = l.createGain();
    const __f340Volume = Math.max(0, Math.min(1, i?.volume ?? i?.beatGuide?.previewVolume ?? 1));
    const __f357Ramp = !!i?.__f340PreserveSession || r > 0;
    d.gain.setValueAtTime(__f357Ramp ? 0 : __f340Volume, l.currentTime);
    __f357Ramp && d.gain.linearRampToValueAtTime(__f340Volume, l.currentTime + 0.006);
    (c.connect(d),
      d.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(l) || l.destination));
    const p = () => {
      c.onended = null;
      try {
        c.disconnect();
      } catch {}
      try {
        d.disconnect();
      } catch {}
      this.currentBufferCleanup === p && (this.currentBufferCleanup = null);
    };
    this.currentBufferCleanup = p;
    this.__f340OutputGain = d;
    const f = Math.max(0.05, i?.playbackRate ?? 1),
      b = !!i?.loopPreview;
    (c.playbackRate.setValueAtTime(f, l.currentTime),
      (c.loop = b),
      (c.loopStart = 0),
      (c.loopEnd = n),
      (this.startOffset = Math.max(0, Math.min(n, r * n))),
      (this.startTime = Ii(l)),
      (this.isPlaying = !0),
      (this.currentSource = c),
      (this.__f340PreviewSession = {
        buffer: t,
        duration: n,
        onPosition: a,
        onEnd: o,
        options: i
      }));
    const g = i?.lifecycleMode ?? "audio-engine-buffer";
    b3({ mode: g, durationSec: n, playbackRate: f, loopPreview: b });
    const y = ++this.playToken,
      x = {
        startTimeSec: this.startTime,
        startOffsetSec: this.startOffset,
        durationSec: n,
        playbackRate: f,
        loop: b
      };
    this.onPositionUpdate?.(r);
    if (y !== this.playToken || (i?.isCurrent && !i.isCurrent())) {
      if (y === this.playToken) this.stop();
      return !1;
    }
    try {
      c.start(0, this.startOffset);
    } catch (M) {
      throw (this.stop(), M);
    }
    (i?.beatGuide?.beatGuideAudible &&
      this.scheduleBeatGuide(
        l,
        this.startTime,
        this.startOffset,
        i.beatGuide.bars ?? 4,
        i.beatGuide.guideSegments ?? 4,
        i.beatGuide.guideMarkers ?? yu(4),
        Math.max(0.05, i.beatGuide.loopDurationSec ?? n / f),
        b,
        Math.max(0, Math.min(1, i.beatGuide.beatGuideVolume ?? 0.35))
      ),
      (c.onended = () => {
        y === this.playToken &&
          ((this.isPlaying = !1),
          G2("spectral-forge-preview-source-ended"),
          this.animFrameId &&
            (cancelAnimationFrame(this.animFrameId), S3("spectral-forge-preview-raf-ended")),
          (this.animFrameId = null),
          this.onPositionUpdate?.(1),
          (this.currentSource = null),
          p(),
          this.stopBeatGuide(),
          __xenForgePreviewIdle(this).schedule(),
          o?.());
      }));
    const __vc = globalThis.__XenVisualClock,
      __vclk = __vc ? __vc.create(l, this.startTime) : null;
    const __clkStartPerf = performance.now() * 0.001;
    let __clkLastPerf = __clkStartPerf,
      __clkSmooth = 0,
      __clkRate = 1;
    /** @param {number} rafMs */ const A = (rafMs) => {
      if (!this.isPlaying || y !== this.playToken) return;
      let smooth;
      if (__vc && __vclk) {
        smooth =
          typeof __vc.stepAudible === "function"
            ? __vc.stepAudible(__vclk, l, this.startTime, rafMs)
            : __vc.step(__vclk, l, this.startTime, rafMs);
      } else {
        const ctxElapsed = Math.max(0, Ii(l) - this.startTime),
          perfNow = (Number.isFinite(rafMs) ? rafMs : performance.now()) * 0.001;
        smooth = ctxElapsed;
        if (l.state === "running") {
          const dt = Math.max(0, Math.min(0.1, perfNow - __clkLastPerf));
          __clkLastPerf = perfNow;
          let next = __clkSmooth + dt * __clkRate;
          const err = ctxElapsed - next;
          if (err > 0.35 || err < -1.5) {
            next = ctxElapsed;
            __clkRate = 1;
          } else if (err < -0.04) {
            __clkRate = Math.max(0.25, Math.min(0.95, 1 + err * 2));
            next = Math.max(__clkSmooth, __clkSmooth + dt * __clkRate);
          } else if (err > 0.04) {
            __clkRate = Math.max(1.02, Math.min(1.4, 1 + err * 1.2));
            next = Math.max(__clkSmooth, __clkSmooth + dt * __clkRate);
          } else {
            __clkRate = 1;
          }
          __clkSmooth = next;
          smooth = next;
        } else {
          __clkLastPerf = perfNow;
          __clkSmooth = ctxElapsed;
          __clkRate = 1;
        }
      }
      const M = RY(x, this.startTime + smooth);
      (this.onPositionUpdate?.(M),
        !(!b && M >= 1) && (this.animFrameId = requestAnimationFrame(A)));
    };
    return ((this.animFrameId = requestAnimationFrame(A)), y3({ mode: g, loopPreview: b }), !0);
  }
  async seekNormalized(/** @type {number} */ position) {
    const session = this.__f340PreviewSession;
    if (!this.isPlaying || !this.currentSource || !session || !Number.isFinite(position))
      return false;
    const frames = Math.max(
      2,
      session.buffer?.length ||
        Math.round(session.buffer.duration * (session.buffer.sampleRate || 44100))
    );
    const at = Math.max(0, Math.min(1 - 1 / frames, position));
    return this.playBufferInternal(
      session.buffer,
      session.duration,
      at,
      session.onPosition,
      session.onEnd,
      { ...session.options, __f340PreserveSession: true }
    );
  }
  buildPreviewCacheKey(/** @type {Xen.SpectralGrid} */ t, n, r) {
    const a = this.getContext();
    return m5e({
      spectralData: t,
      synthMode: n,
      waveformMix: r,
      sampleRate: a.sampleRate,
      durationSec: Ar
    });
  }
  buildPreviewLineageKey(/** @type {Xen.SpectralGrid} */ t, n, r) {
    const a = this.getContext();
    return p5e({ synthMode: n, waveformMix: r, sampleRate: a.sampleRate, durationSec: Ar });
  }
  hasPreviewBufferFor(t, n, r) {
    const a = this.buildPreviewCacheKey(t, n, r);
    return (!!this.renderedBuffer && this.renderedBufferCacheKey === a) || h5e(a);
  }
  async prewarmPreviewRender(t, n, r, a) {
    const o = this.buildPreviewCacheKey(t, n, r);
    if (this.renderedBuffer && this.renderedBufferCacheKey === o)
      return (a?.(1), { cacheHit: !0, cacheKey: o, rendered: !1 });
    const i = await f5e({
      key: o,
      lineageKey: this.buildPreviewLineageKey(t, n, r),
      spectralData: t,
      durationSec: Ar,
      guardSec: 0.22,
      renderFull: () => this.spectralBufferRenderer.renderToBuffer(t, n, r, a),
      renderWindow: (s, l) =>
        this.spectralBufferRenderer.renderToBuffer(s, n, r, a, { durationSec: l })
    });
    return (
      (this.renderedBuffer = i.buffer),
      (this.renderedBufferCacheKey = o),
      { cacheHit: i.cacheHit, cacheKey: o, rendered: !i.cacheHit }
    );
  }
  async play(/** @type {Xen.SpectralGrid} */ t, n, r, a = 0, o, i, s, l) {
    this.stop();
    const c = this.playToken,
      d = this.buildPreviewCacheKey(t, n, r);
    let p = this.renderedBuffer,
      f = !!p && this.renderedBufferCacheKey === d;
    if (!f || !p) {
      const b = await EU({
        key: d,
        lineageKey: this.buildPreviewLineageKey(t, n, r),
        spectralData: t,
        durationSec: Ar,
        guardSec: 0.22,
        renderFull: () => this.spectralBufferRenderer.renderToBuffer(t, n, r, s),
        renderWindow: (g, y) =>
          this.spectralBufferRenderer.renderToBuffer(g, n, r, s, { durationSec: y })
      });
      ((p = b.buffer),
        (f = b.cacheHit),
        (this.renderedBuffer = p),
        (this.renderedBufferCacheKey = d));
    } else s?.(1);
    return c !== this.playToken
      ? { cacheHit: f, cacheKey: d }
      : (await this.playBufferInternal(/** @type {AudioBuffer} */ (p), Ar, a, o, i, {
          playbackRate: Math.max(0.05, l?.playbackRate ?? 1),
          loopPreview: !!l?.loopPreview,
          beatGuide: l,
          lifecycleMode: f ? "spectral-data-cached-preview" : "spectral-data-rendered-preview",
          volume: l?.previewVolume
        }),
        { cacheHit: f, cacheKey: d });
  }
  async playSourceAsset(/** @type {Xen.SourceAsset} */ t, n = "window", r = 0, a, o) {
    const i = this.getContext(),
      s = t.sampleRate,
      l = n === "full" ? 0 : t.importStartSec,
      c = n === "full" ? Math.max(0.05, t.originalDuration) : Math.max(0.05, t.importDurationSec),
      d = Math.max(0, Math.floor(l * s)),
      p = Math.max(1, Math.min(t.monoSamples.length - d, Math.floor(c * s))),
      f = i.createBuffer(1, p, s);
    (f.copyToChannel(Float32Array.from(t.monoSamples.subarray(d, d + p)), 0, 0),
      await this.playBufferInternal(f, p / s, r, a, o, {
        playbackRate: 1,
        loopPreview: !1,
        lifecycleMode: `source-asset-${n}`
      }));
  }
  renderForge3BodyPreviewToBuffer(t, /** @type {Xen.SpectralGrid} */ n, /** @type {xDe} */ r, /** @type {number} */ a) {
    return this.forge3BodyRenderer.renderForge3BodyPreviewToBuffer(t, n, r, a);
  }
  renderCarrierDonorV2TextureOverlayToBuffer(t, n, r, /** @type {Xen.SourceAsset} */ a, /** @type {number} */ o, /** @type {import('../../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ i) {
    return this.carrierDonorBodyRenderer.renderCarrierDonorV2TextureOverlayToBuffer(
      t,
      n,
      r,
      a,
      o,
      i
    );
  }
  renderFromMediatedAudioBodyToBuffer(t, n) {
    return this.carrierDonorBodyRenderer.renderFromMediatedAudioBodyToBuffer(t, n);
  }
  renderCarrierDonorV2PreviewToBuffer(t, n, r, /** @type {number} */ a, /** @type {import('../../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ o) {
    return this.carrierDonorBodyRenderer.renderCarrierDonorV2PreviewToBuffer(t, n, r, a, o);
  }
  async renderDonorBodyToBuffer(/** @type {Xen.SpectralGrid} */ t, /** @type {import('../../ts/forge/forgeState').ForgeSource | null} */ n, /** @type {number} */ r, a = () => !1, /** @type {(import('../../ts/forge/forgeState').ForgeFigure | null)=} */ o, i, workbench) {
    return this.carrierDonorBodyRenderer.renderDonorBodyToBuffer(t, n, r, a, o, i, workbench);
  }
  async renderDonorProofToBuffer(/** @type {Xen.SourceAsset} */ t, /** @type {import('../../ts/forge/forgeState').ForgeFigure} */ n, /** @type {string} */ r, a = () => !1, o) {
    return this.carrierDonorBodyRenderer.renderDonorProofToBuffer(t, n, r, a, o);
  }
  async playDonorProofPreview(t, /** @type {import('../../ts/forge/forgeState').ForgeFigure} */ n, /** @type {string} */ r, a, o = () => !1, i) {
    this.stop();
    const s = this.playToken,
      l = this.getContext();
    if (!(await __xenForgePreviewIdle(this).ready(l, () => this.playToken === s && !o())))
      return !1;
    const c = i?.cacheKey
      ? await DO(
          i.cacheKey,
          (d) => this.renderDonorProofToBuffer(t, n, r, o, d),
          i.onRenderProgress
        )
      : {
          buffer: await this.renderDonorProofToBuffer(t, n, r, o, i?.onRenderProgress),
          cacheHit: !1
        };
    return this.playToken !== s || o()
      ? !1
      : (i?.onPrepared?.(c.cacheHit),
        this.playBufferInternal(c.buffer, c.buffer.duration, 0, void 0, a, {
          lifecycleMode: `donor-proof-${r}`,
          volume: 1,
          loopPreview: !1
        }));
  }
  async playDonorBodyPreview(/** @type {Xen.SpectralGrid} */ t, /** @type {import('../../ts/forge/forgeState').ForgeSource} */ n, /** @type {number} */ r, a, o) {
    this.stop();
    const i = this.playToken,
      s = this.getContext();
    const l = () => this.playToken !== i || !!o?.isCancelled?.();
    if (!(await __xenForgePreviewIdle(this).ready(s, () => !l()))) return !1;
    try {
      const c =
        o?.cacheKey && o?.lineageKey
          ? await fU({
              key: o.cacheKey,
              lineageKey: o.lineageKey,
              spectralData: t,
              durationSec: r,
              renderFull: (f) =>
                this.renderDonorBodyToBuffer(t, n, r, l, o?.preparedModel, f, o?.workbench),
              renderWindow: (f, b, g) =>
                this.renderDonorBodyToBuffer(f, n, b, l, o?.preparedModel, g, o?.workbench),
              onProgress: o.onRenderProgress,
              guardSec: 0.2
            })
          : o?.cacheKey
            ? await DO(
                o.cacheKey,
                (f) => this.renderDonorBodyToBuffer(t, n, r, l, o?.preparedModel, f, o?.workbench),
                o.onRenderProgress
              )
            : {
                buffer: await this.renderDonorBodyToBuffer(
                  t,
                  n,
                  r,
                  l,
                  o?.preparedModel,
                  o?.onRenderProgress,
                  o?.workbench
                ),
                cacheHit: !1
              };
      if (l()) return !1;
      o?.onPrepared?.(c.cacheHit);
      const d = () => {
        (this.donorPreviewOnStop === d && (this.donorPreviewOnStop = null), a?.());
      };
      return (await this.playBufferInternal(c.buffer, r, o?.fromPosition ?? 0, o?.onPosition, d, {
        lifecycleMode: "donor-projection",
        volume: 1,
        loopPreview: o?.loopPreview
      }))
        ? ((this.donorPreviewOnStop = d), !0)
        : !1;
    } catch (c) {
      if (l() || (c instanceof Error && c.name === "AbortError")) return !1;
      throw c;
    }
  }
  async renderCarrierDonorV2CompositeToBuffer(
    /** @type {Xen.SpectralGrid} */ t,
    /** @type {string} */ n,
    /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ r,
    a,
    o,
    i,
    s,
    l,
    /** @type {Xen.SourceAsset | null} */ c,
    /** @type {import('../../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ d,
    /** @type {number} */ p,
    f = "synthetic_pigment"
  ) {
    const b = this.getContext(),
      g = Math.max(1, Math.round(Math.max(0.05, p) * b.sampleRate));
    if (f === "timbre_projection") {
      if (!c) throw new Error("Donor projection requires an extracted audio sample.");
      return this.renderDonorBodyToBuffer(t, /** @type {any} */ (c), p);
    }
    const y = this.renderedBuffer,
      x = await this.renderToBuffer(t, n, r);
    this.renderedBuffer = y;
    const A = fNe(this.getContext(), x, g),
      M = this.renderCarrierDonorV2PreviewToBuffer(a, o, i, p, d),
      v = 0.54 + d.detail.verticalFidelity * 0.16 + d.detail.sparseRespect * 0.08,
      w =
        0.14 +
        d.detail.anchorFocus * 0.12 +
        d.detail.polyAnchorBlend * 0.08 +
        d.detail.resonanceLoad * 0.06 +
        d.detail.residualLoad * 0.04,
      R = [
        { buffer: A, gain: v },
        { buffer: M, gain: w }
      ];
    if (YLe(f) && c && s && l && l.allocations.length > 0) {
      const k = this.renderCarrierDonorV2TextureOverlayToBuffer(a, l, s, c, p, d),
        I =
          0.16 +
          d.detail.resonanceLoad * 0.12 +
          d.detail.residualLoad * 0.14 +
          d.detail.transientLoad * 0.1 +
          d.detail.microModulationLoad * 0.06;
      R.push({ buffer: k, gain: I });
    }
    return gNe(this.getContext(), R, 0.95);
  }
  async playCarrierDonorV2Preview(
    /** @type {Xen.SpectralGrid} */ t,
    /** @type {string} */ n,
    /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ r,
    a,
    o,
    i,
    s,
    l,
    /** @type {Xen.SourceAsset | null} */ c,
    /** @type {import('../../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ d,
    /** @type {number} */ p,
    f = "synthetic_pigment",
    b = 0,
    g,
    y
  ) {
    this.stop();
    const x = this.playToken,
      A = await this.renderCarrierDonorV2CompositeToBuffer(t, n, r, a, o, i, s, l, c, d, p, f);
    x === this.playToken &&
      (await this.playBufferInternal(A, A.length / A.sampleRate, b, g, y, {
        playbackRate: 1,
        loopPreview: !1,
        lifecycleMode: `carrier-donor-v2-${f}`
      }));
  }
  async playRenderedAudioBufferPreview(t, n) {
    await this.playBufferInternal(
      t,
      t.length / Math.max(1, t.sampleRate),
      n.fromPosition ?? 0,
      n.onPosition,
      n.onEnd,
      {
        playbackRate: Math.max(0.05, n.playbackRate ?? 1),
        loopPreview: !!n.loopPreview,
        lifecycleMode: n.lifecycleMode,
        volume: n.volume
      }
    );
  }
  async playRootFollowSynthPreview(t, n) {
    this.stop();
    const __previewToken = this.playToken,
      r = this.getContext();
    if (!(await __xenForgePreviewIdle(this).ready(r, () => this.playToken === __previewToken)))
      return false;
    const a = Math.max(0.25, n.durationSec || 1),
      o = Math.max(0.25, Math.min(a, n.previewDurationSec ?? a)),
      i = Math.max(
        20,
        Math.min(12e3, n.rootHz ?? t.synthPattern?.baseHz ?? t.synthPatch?.baseHz ?? 110)
      ),
      s = r.createGain();
    (s.gain.setValueAtTime(Math.max(0, Math.min(1, n.volume ?? 0.72)), r.currentTime),
      s.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(r) || r.destination));
    const l = new Set(),
      c = new Map(),
      /** @type {Record<string, any>} */ d = {
        cacheRef: { current: new Map() },
        gainRef: { current: s },
        tokenRef: { current: 0 },
        timerRef: { current: null },
        activeNodesRef: { current: l },
        activeSynthVoicesRef: { current: c }
      },
      p = {
        volumeRef: { current: Math.max(0, Math.min(1, n.volume ?? 0.72)) },
        getRhythmBusRef: { current: () => r.destination },
        ensureMyzelPostFxRouterRef: { current: () => {} },
        getForgeSendRef: { current: () => null },
        getCurrentRootHzRef: { current: () => i },
        granulationModeRef: { current: "flowing" },
        granularSettingsRef: { current: Dse("flowing") }
      },
      f = {
        id: "carrier-integral-audition-" + Date.now().toString(36),
        name: n.label ?? "Preview Carrier Integral",
        role: "loop",
        bpm: Math.max(1, n.bpm || 108),
        bars: Math.max(1, Math.round(n.bars || 4)),
        guideSegments: 4,
        guideMarkers: yu(4),
        loopStartSec: 0,
        loopEndSec: a,
        rootHz: i,
        sourceVersion: "spectralforge-carrier-integral-audition-v1",
        renderMode: "carrier-integral-root-follow-preview",
        durationSec: a,
        intendedLoopDurationSec: a,
        blob: new Blob([], { type: "audio/wav" }),
        blobUrl: "",
        createdAt: Date.now()
      },
      b = ++this.playToken;
    ((this.isPlaying = !0),
      (this.currentSource = null),
      (this.onPositionUpdate = n.onPosition ?? null),
      (this.startOffset = 0),
      (this.startTime = Ii(r)),
      this.onPositionUpdate?.(0));
    const g = !!n.loopPreview,
      y = g ? a : o;
    (b3({
      mode: "carrier-integral-root-follow-preview",
      durationSec: y,
      playbackRate: 1,
      loopPreview: g
    }),
      y3({ mode: "carrier-integral-root-follow-preview", loopPreview: g }));
    let x = r.currentTime + 0.026,
      A = x,
      /** @type {number | null} */ M = null,
      v = !1,
      w = !1;
    const R = () => {
      if (!w) {
        ((w = !0),
          d.timerRef.current !== null &&
            (window.clearInterval(d.timerRef.current), (d.timerRef.current = null)),
          l.forEach((E) => {
            if (E instanceof AudioScheduledSourceNode)
              try {
                E.stop();
              } catch {}
            try {
              E.disconnect();
            } catch {}
          }),
          l.clear(),
          c.clear());
        try {
          s.disconnect();
        } catch {}
        G2("carrier-integral-root-follow-preview-ended");
      }
    };
    this.rootFollowPreviewCleanup = R;
    const k = async () => {
      if (
        !(v || b !== this.playToken || !this.isPlaying) &&
        !(!g && r.currentTime >= x + o + 0.1)
      ) {
        v = !0;
        try {
          const E = await renderRflSynth({
            ctx: r,
            entry: f,
            entryConfig: t,
            quantizeBpm: f.bpm,
            refs: /** @type {any} */ (d),
            dynamicRefs: /** @type {any} */ (p),
            transportAnchor: x,
            nextSliceStart: A,
            sessionAnchorHz: M
          });
          ((A = E.nextSliceStart), (M = E.sessionAnchorHz));
        } finally {
          v = !1;
        }
      }
    };
    if (
      (await $V(r, t, d),
      w ||
        b !== this.playToken ||
        !this.isPlaying ||
        ((x = r.currentTime + 0.026),
        (this.startTime = x),
        (A = x),
        await k(),
        w || b !== this.playToken || !this.isPlaying))
    )
      return;
    d.timerRef.current = window.setInterval(() => {
      k().catch((E) => {
        console.warn("[xensonar][carrier-integral-audition]", E);
      });
    }, 24);
    const __rfVc = globalThis.__XenVisualClock,
      __rfVclk = __rfVc ? __rfVc.create(r, x) : null;
    const I = (/** @type {number} */ rafMs) => {
      if (b !== this.playToken || !this.isPlaying) return;
      const E =
          __rfVc && __rfVclk
            ? typeof __rfVc.stepAudible === "function"
              ? __rfVc.stepAudible(__rfVclk, r, x, rafMs)
              : __rfVc.step(__rfVclk, r, x, rafMs)
            : Math.max(0, r.currentTime - x),
        F = g ? (E % y) / y : Math.max(0, Math.min(1, E / o));
      if ((this.onPositionUpdate?.(F), !g && F >= 1)) {
        (this.stop(), n.onEnd?.());
        return;
      }
      this.animFrameId = requestAnimationFrame(I);
    };
    this.animFrameId = requestAnimationFrame(I);
  }
  async exportMediatedAudioBodyWAV(t, n) {
    const r = this.renderFromMediatedAudioBodyToBuffer(t, n);
    return this.encodeWAV(r.getChannelData(0), r.sampleRate);
  }
  async playFromMediatedAudioBody(t, n) {
    const r = this.renderFromMediatedAudioBodyToBuffer(t, n);
    await this.playBufferInternal(
      r,
      r.length / r.sampleRate,
      n.fromPosition ?? 0,
      n.onPosition,
      n.onEnd,
      {
        playbackRate: 1,
        loopPreview: !1,
        lifecycleMode: n.renderMode ?? "mediated-audio-body-preview"
      }
    );
  }
  renderForge3BodyDrivenPreviewToBuffer(t, n, r) {
    return this.forge3BodyRenderer.renderForge3BodyDrivenPreviewToBuffer(t, n, r);
  }
  async exportForge3BodyPreviewWAV(t, n, r, a) {
    const /** @type {AudioBuffer} */ o = this.renderForge3BodyPreviewToBuffer(t, n, r, a);
    return this.encodeWAV(o.getChannelData(0), o.sampleRate);
  }
  async exportForge3BodyDrivenPreviewWAV(t, n, r) {
    const /** @type {AudioBuffer} */ a = this.renderForge3BodyDrivenPreviewToBuffer(t, n, r);
    return this.encodeWAV(a.getChannelData(0), a.sampleRate);
  }
  async playForge3BodyPreview(t, n, r, a, o = 0, i, s) {
    const l = this.renderForge3BodyPreviewToBuffer(t, n, r, a);
    await this.playBufferInternal(l, l.length / l.sampleRate, o, i, s, {
      playbackRate: 1,
      loopPreview: !1,
      lifecycleMode: "forge3-body-preview"
    });
  }
  async playForge3BodyDrivenPreview(t, n, r, a = 0, o, i) {
    const s = this.renderForge3BodyDrivenPreviewToBuffer(t, n, r);
    await this.playBufferInternal(s, s.length / s.sampleRate, a, o, i, {
      playbackRate: 1,
      loopPreview: !1,
      lifecycleMode: "forge3-body-driven-preview"
    });
  }
  stop(preserveSession = false) {
    this.playToken++;
    const t = preserveSession ? null : this.donorPreviewOnStop;
    if (!preserveSession) {
      this.donorPreviewOnStop = null;
      this.__f340PreviewSession = null;
    }
    if (t)
      try {
        t();
      } catch {}
    if (this.rootFollowPreviewCleanup) {
      const n = this.rootFollowPreviewCleanup;
      ((this.rootFollowPreviewCleanup = null), n());
    }
    if ((this.stopBeatGuide(), this.currentSource)) {
      const __f340Old = this.currentSource,
        __f340Cleanup = this.currentBufferCleanup;
      /* PREVIEW-CLICK-01: every stop of a playing buffer ends with a short ramp (a source cut mid-waveform is a click). */
      if (this.__f340OutputGain?.gain && this.ctx) {
        try {
          const __f340Now = this.ctx.currentTime,
            __f340Gain = this.__f340OutputGain.gain;
          __f340Gain.cancelScheduledValues(__f340Now);
          __f340Gain.setValueAtTime(__f340Gain.value, __f340Now);
          __f340Gain.linearRampToValueAtTime(0, __f340Now + 0.006);
          __f340Old.onended = __f340Cleanup;
          __f340Old.stop(__f340Now + 0.008);
          this.currentBufferCleanup = null;
        } catch {
          try {
            __f340Old.stop();
          } catch {}
          __f340Cleanup?.();
          this.currentBufferCleanup = null;
        }
      } else {
        try {
          __f340Old.stop();
        } catch {}
      }
      (G2("spectral-forge-preview-source-stopped"), (this.currentSource = null));
    }
    (this.currentBufferCleanup?.(),
      (this.onPositionUpdate = null),
      (this.isPlaying = !1),
      this.animFrameId &&
        (cancelAnimationFrame(this.animFrameId),
        S3("spectral-forge-preview-raf-cancelled"),
        (this.animFrameId = null)));
    __xenForgePreviewIdle(this).schedule();
  }
  invalidateBuffer() {
    ((this.renderedBuffer = null), (this.renderedBufferCacheKey = null));
  }
  stopBeatGuide() {
    for (const t of this.guideNodes) {
      try {
        t.disconnect();
      } catch {}
      if ("stop" in t && typeof t.stop == "function")
        try {
          t.stop();
        } catch {}
    }
    this.guideNodes = [];
  }
  scheduleBeatGuide(/** @type {AudioContext} */ t, /** @type {number} */ n, /** @type {number} */ r, a, o, i, /** @type {number} */ s, /** @type {boolean} */ l, /** @type {number} */ c) {
    (this.stopBeatGuide(), (this.guideNodes = pNe(t, n, r, a, o, i, s, l, c)));
  }
  async previewColumn(/** @type {Xen.SpectralGrid} */ t, /** @type {number} */ n, /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ r, a = 200) {
    const __previewToken = this.playToken,
      o = this.getContext();
    if (!(await __xenForgePreviewIdle(this).ready(o, () => this.playToken === __previewToken)))
      return false;
    const i = t.height,
      s = o.currentTime,
      l = a / 1e3,
      c = o.sampleRate,
      d = Math.round(l * c),
      p = o.createBuffer(1, d, c),
      f = p.getChannelData(0),
      b = [];
    for (let y = 0; y < i; y++) {
      const x = t.get(n, y);
      if (x < 0.02) continue;
      const A = hs(y, i);
      if (!(A < 20 || A > 2e4) && (b.push({ freq: A, amp: x }), b.length >= 64)) break;
    }
    for (const y of b) {
      const x = (2 * Math.PI * y.freq) / c;
      let A = 0;
      for (let M = 0; M < d; M++) {
        const v = 1 - M / d;
        ((f[M] += L0(A, r) * y.amp * 0.03 * v), (A += x));
      }
    }
    const g = o.createBufferSource();
    g.buffer = p;
    const __columns = this.__previewColumns ?? (this.__previewColumns = new Set());
    __columns.add(g);
    g.onended = () => {
      try {
        g.disconnect();
      } catch {}
      __columns.delete(g);
      __xenForgePreviewIdle(this).schedule();
    };
    try {
      (g.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(o) || o.destination),
        g.start(s),
        g.stop(s + l + 0.05));
    } catch (error) {
      /** @type {any} */ (g.onended)();
      throw error;
    }
  }
  async exportWAV(/** @type {Xen.SpectralGrid} */ t, n, /** @type {import('../../ts/forge/forgeStateReducers').ForgeWaveformMix} */ r, a) {
    const /** @type {AudioBuffer} */ o = await this.renderToBuffer(t, n, r, a),
      i = o.getChannelData(0);
    return this.encodeWAV(i, o.sampleRate);
  }
  encodeSamplesToWAV(/** @type {Float32Array} */ t, /** @type {number} */ n) {
    return this.encodeWAV(t, n);
  }
  encodeWAV(/** @type {Float32Array} */ t, /** @type {number} */ n) {
    return hNe(t, n);
  }
}
const xt = new g5e(),
  FU = "carrier-integral-rendered-preview-cache-7.5.161-inflight-after-paint-truth",
  tv = 12,
  D0 = new Map(),
  Gk = new Map(),
  Iy = new Map(),
  Dp = new Map(),
  Hk = new Map(),
  Wf = new Map(),
  qf = new Map();
function b5e(e) {
  const t = Iy.get(e);
  if (t) return t;
  const n = {
    key: e,
    cacheHits: 0,
    inflightHits: 0,
    rendersStarted: 0,
    rendersCompleted: 0,
    renderErrors: 0,
    lastRenderStartedAt: null,
    lastRenderCompletedAt: null,
    lastCacheHitAt: null
  };
  return (Iy.set(e, n), n);
}
function y5e() {
  for (; Iy.size > tv * 2;) {
    const e = Iy.keys().next().value;
    if (!e) break;
    Iy.delete(e);
  }
}
function ER(e) {
  const t = e.spectralSnapshot,
    n = typeof t?.length == "number" ? t.length : 0;
  if (!n) return "empty";
  const r = new Uint32Array(t.buffer, t.byteOffset, Math.floor(t.byteLength / 4));
  let a = 2166136261 ^ (n >>> 0);
  for (let o = 0; o < r.length; o += 1) ((a ^= r[o]), (a = Math.imul(a, 16777619) >>> 0));
  return `${n}:${a.toString(36)}`;
}
function nv(e) {
  return [
    FU,
    e.machineId,
    ER(e.snapshot),
    e.snapshot.synthMode,
    Ti(e.snapshot.waveformMix),
    Math.round(e.durationSec * 1e3),
    Math.round(e.previewBpm * 10),
    Math.round((e.previewPitchSemitones ?? 0) * 100),
    e.synthLab?.presetId ?? "no-synth-lab",
    e.synthLab ? Ti(e.synthLab.paramsPatch ?? {}) : "{}",
    e.paramsHash ?? "no-params"
  ].join("|");
}
function rv(e) {
  return [
    FU,
    "lineage",
    e.machineId,
    e.snapshot.synthMode,
    Ti(e.snapshot.waveformMix),
    Math.round(e.durationSec * 1e3),
    Math.round(e.previewBpm * 10),
    Math.round((e.previewPitchSemitones ?? 0) * 100),
    e.synthLab?.presetId ?? "no-synth-lab",
    e.synthLab ? Ti(e.synthLab.paramsPatch ?? {}) : "{}",
    e.lineageParamsHash ?? e.paramsHash ?? "no-params"
  ].join("|");
}
function QO() {
  let bytes = 0;
  for (const b of new Set(D0.values())) bytes += __xenPreviewBufBytes(b);
  while (D0.size > 1 && (D0.size > 12 || bytes > 64 * 1024 * 1024)) {
    const key = D0.keys().next().value;
    if (key == null) break;
    D0.delete(key);
    bytes = 0;
    for (const b of new Set(D0.values())) bytes += __xenPreviewBufBytes(b);
  }
  __xenTrimLineageMap(Wf, 6);
}
function UO() {
  let bytes = 0;
  for (const v of new Set(Dp.values())) bytes += __xenPreviewBufBytes(v?.buffer);
  while (Dp.size > 1 && (Dp.size > tv || bytes > 64 * 1024 * 1024)) {
    const e = Dp.keys().next().value;
    if (!e) break;
    Dp.delete(e);
    bytes = 0;
    for (const v of new Set(Dp.values())) bytes += __xenPreviewBufBytes(v?.buffer);
  }
  __xenTrimLineageMap(qf, 6);
}
async function RB(/** @type {Xen.Props<'spectralData'>} */ e) {
  const t = b5e(e.key),
    n = D0.get(e.key);
  if (n) {
    const prev = Wf.get(e.lineageKey),
      snap =
        prev &&
        prev.key === e.key &&
        prev.snapshot &&
        prev.snapshot.width === e.spectralData.width &&
        prev.snapshot.height === e.spectralData.height
          ? prev.snapshot
          : rh(e.spectralData);
    return (
      D0.delete(e.key),
      D0.set(e.key, n),
      Wf.delete(e.lineageKey),
      Wf.set(e.lineageKey, { key: e.key, snapshot: snap, buffer: n }),
      __xenTrimLineageMap(Wf, 6),
      (t.cacheHits += 1),
      (t.lastCacheHitAt = clockMs()),
      { buffer: n, cacheHit: !0, partialRender: !1, reusedFraction: 1 }
    );
  }
  const r = Gk.get(e.key);
  if (r)
    return (
      (t.inflightHits += 1),
      { buffer: await r, cacheHit: !0, partialRender: !1, reusedFraction: 1 }
    );
  const a = Wf.get(e.lineageKey),
    o = PR({
      spectralData: e.spectralData,
      previousSnapshot: a?.snapshot,
      durationSec: e.durationSec,
      guardSec: e.guardSec,
      maxRenderFraction: e.maxRenderFraction
    });
  if (a && o.plan.mode === "unchanged")
    return (
      D0.delete(e.key),
      D0.set(e.key, a.buffer),
      Wf.delete(e.lineageKey),
      Wf.set(e.lineageKey, { key: e.key, snapshot: o.snapshot, buffer: a.buffer }),
      QO(),
      (t.cacheHits += 1),
      (t.lastCacheHitAt = clockMs()),
      { buffer: a.buffer, cacheHit: !0, partialRender: !1, reusedFraction: 1 }
    );
  ((t.rendersStarted += 1), (t.lastRenderStartedAt = clockMs()));
  let i = !1,
    s = 0;
  const l = Promise.resolve()
    .then(async () => {
      let c;
      if (a && o.plan.mode === "partial" && o.cropped) {
        const d = await e.renderWindow(o.cropped, o.plan.segmentDurationSec, o.plan);
        ((c = kR({
          previous: a.buffer,
          replacement: d,
          plan: o.plan,
          fullWidth: e.spectralData.width
        })),
          (i = !0),
          (s = Math.max(0, 1 - o.plan.renderFraction)));
      } else c = await e.renderFull();
      ((t.rendersCompleted += 1),
        (t.lastRenderCompletedAt = clockMs()),
        D0.delete(e.key),
        D0.set(e.key, c),
        Wf.delete(e.lineageKey),
        Wf.set(e.lineageKey, { key: e.key, snapshot: o.snapshot, buffer: c }),
        QO());
      return (y5e(), c);
    })
    .catch((c) => {
      throw ((t.renderErrors += 1), c);
    })
    .finally(() => Gk.delete(e.key));
  return (Gk.set(e.key, l), { buffer: await l, cacheHit: !1, partialRender: i, reusedFraction: s });
}
async function TU(/** @type {Xen.Props<'spectralData'>} */ e) {
  if (Dp.has(e.key)) {
    const s = Dp.get(e.key),
      prev = qf.get(e.lineageKey),
      snap =
        prev &&
        prev.key === e.key &&
        prev.snapshot &&
        prev.snapshot.width === e.spectralData.width &&
        prev.snapshot.height === e.spectralData.height
          ? prev.snapshot
          : rh(e.spectralData);
    return (
      Dp.delete(e.key),
      Dp.set(e.key, s),
      qf.delete(e.lineageKey),
      qf.set(e.lineageKey, { key: e.key, snapshot: snap, value: s }),
      __xenTrimLineageMap(qf, 6),
      { value: s, cacheHit: !0, partialRender: !1, reusedFraction: 1 }
    );
  }
  const t = Hk.get(e.key);
  if (t) return { value: await t, cacheHit: !0, partialRender: !1, reusedFraction: 1 };
  const n = qf.get(e.lineageKey),
    r = PR({
      spectralData: e.spectralData,
      previousSnapshot: n?.snapshot,
      durationSec: e.durationSec,
      guardSec: e.guardSec,
      maxRenderFraction: e.maxRenderFraction
    });
  if (n && r.plan.mode === "unchanged")
    return (
      Dp.delete(e.key),
      Dp.set(e.key, n.value),
      qf.delete(e.lineageKey),
      qf.set(e.lineageKey, { key: e.key, snapshot: r.snapshot, value: n.value }),
      UO(),
      { value: n.value, cacheHit: !0, partialRender: !1, reusedFraction: 1 }
    );
  let a = !1,
    o = 0;
  const i = Promise.resolve()
    .then(async () => {
      let s;
      if (n && r.plan.mode === "partial" && r.cropped) {
        const l = await e.renderWindow(r.cropped, r.plan.segmentDurationSec, r.plan),
          c = kR({
            previous: n.value.buffer,
            replacement: l.buffer,
            plan: r.plan,
            fullWidth: e.spectralData.width
          });
        ((s = { ...n.value, buffer: c }), (a = !0), (o = Math.max(0, 1 - r.plan.renderFraction)));
      } else s = await e.renderFull();
      (Dp.delete(e.key),
        Dp.set(e.key, s),
        qf.delete(e.lineageKey),
        qf.set(e.lineageKey, { key: e.key, snapshot: r.snapshot, value: s }),
        UO());
      return s;
    })
    .finally(() => Hk.delete(e.key));
  return (Hk.set(e.key, i), { value: await i, cacheHit: !1, partialRender: a, reusedFraction: o });
}
async function __f352LegacyPlayDonor(/** @type {Xen.SpectralGrid} */ grid, /** @type {number} */ durationSec, options = {}) {
  Vt.stop();
  const donor = Vt.getSnapshot();
  const workbench = options.draft?.config;
  if ((!workbench && !donor.selected) || !donor.source || !donor.model) {
    throw Error("Please extract a timbre and select a donor first.");
  }
  const state = pe.getState();
  const keyFields = {
    sourceRevision: donor.sourceRevision,
    renderMethod: donor.model.renderMethod ?? "spectral",
    registerPolicy: donor.model.bodyV3?.registerPolicy ?? "resonance",
    durationSec
  };
  const draftKey = workbench
    ? JSON.stringify(["workshop", __F341Workbench.fingerprint(workbench)])
    : "";
  const cacheKey =
    draftKey +
    pU({
      ...keyFields,
      spectralSignature: ER(state.createProjectSnapshot()),
      tuning: __f3565PitchSemis()
    });
  const lineageKey = draftKey + hU(keyFields);
  const ticket = Vt.beginRender();
  Vt.setPlaybackStopHandler(() => xt.stop());
  const current = () => Vt.getSnapshot().generation === ticket;
  const done = () => {
    if (current()) {
      Vt.finish(ticket);
      options.onEnd?.();
    }
  };
  try {
    const played = await xt.playDonorBodyPreview(
      __f3565PitchGrid(grid, __f3565PitchRatio()),
      donor.source,
      durationSec,
      done,
      {
        ...options,
        preparedModel: donor.model,
        workbench,
        cacheKey,
        lineageKey,
        isCancelled: () => !current(),
        onRenderProgress: (progress) => Vt.reportRenderProgress(ticket, progress),
        onPrepared: workbench
          ? undefined
          : (hit) => Vt.markFigurePrepared(ticket, state.renderVersion, cacheKey, hit)
      }
    );
    if (played && current()) Vt.markPlaying(ticket);
    else done();
    return played && current();
  } catch (error) {
    if (current()) Vt.failPlayback(ticket, error);
    throw error;
  }
}
async function __f352LegacyExportDonor(/** @type {Xen.SpectralGrid} */ e, /** @type {number} */ t, returnPcmBuffer = false) {
  const n = Vt.getSnapshot();
  if (!n.selected || !n.source || !n.model?.hybrid)
    throw new Error(
      "This donor is not ready. Extract timbre from a sound body no longer than 8 seconds."
    );
  const r = pe.getState(),
    a = pU({
      sourceRevision: n.sourceRevision,
      renderMethod: n.model.renderMethod ?? "spectral",
      registerPolicy: n.model.bodyV3?.registerPolicy ?? "resonance",
      spectralSignature: ER(r.createProjectSnapshot()),
      tuning: __f3565PitchSemis(),
      durationSec: t
    }),
    o = hU({
      sourceRevision: n.sourceRevision,
      renderMethod: n.model.renderMethod ?? "spectral",
      registerPolicy: n.model.bodyV3?.registerPolicy ?? "resonance",
      durationSec: t
    }),
    i = () => {
      const c = pe.getState(),
        d = Vt.getSnapshot();
      return (
        c.renderVersion === r.renderVersion &&
        c.spectralData === r.spectralData &&
        c.materialExport.bars === r.materialExport.bars &&
        c.materialExport.bpm === r.materialExport.bpm &&
        c.materialExport.beatsPerBar === r.materialExport.beatsPerBar &&
        d.selected &&
        d.source === n.source &&
        d.model === n.model
      );
    },
    { buffer: s } = await fU({
      key: a,
      lineageKey: o,
      spectralData: e,
      durationSec: t,
      renderFull: (c) =>
        xt.renderDonorBodyToBuffer(
          __f3565PitchGrid(e, __f3565PitchRatio()),
          n.source,
          t,
          () => !i(),
          n.model,
          c
        ),
      renderWindow: (c, d, p) =>
        xt.renderDonorBodyToBuffer(
          __f3565PitchGrid(c, __f3565PitchRatio()),
          n.source,
          d,
          () => !i(),
          n.model,
          p
        ),
      guardSec: 0.2
    });
  if (!i()) throw new DOMException("Figure or donor changed during export.", "AbortError");
  const l = Vt.getSnapshot();
  if (!l.selected || l.source !== n.source || l.model !== n.model)
    throw new DOMException("Donor material changed during export.", "AbortError");
  return returnPcmBuffer ? s : xt.encodeSamplesToWAV(s.getChannelData(0), s.sampleRate);
}
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function XO(/** @type {Xen.SourceAsset | null} */ e) {
  return e ? `${e.fileName}:${e.importStartSec}:${e.importDurationSec}:${e.sampleRate}` : null;
}
function FR(/** @type {Xen.SpectralGrid} */ e, /** @type {xDe} */ t, /** @type {Xen.SourceAsset | null} */ n) {
  const r = e.width,
    a = e.height,
    o = ev(e, t);
  return {
    id: `body_source_${Date.now()}`,
    resolution: { width: r, height: a },
    shapeMask: o.presence.energy,
    materialMass: t?.bodyMass ?? o.presence.energy,
    provenance: {
      sourceTime: o.interpretation.sourceTime,
      sourceBand: o.interpretation.sourceBand,
      sourceWeight: o.interpretation.sourceWeight,
      sourceId: XO(n)
    },
    materialCharacter: {
      bodyBias: o.interpretation.bodyBias,
      airBias: o.interpretation.airBias,
      impactBias: o.interpretation.impactBias,
      traceBias: o.interpretation.traceBias
    },
    grain: e.grainData,
    state: { visibility: "active", audibility: "active", origin: "source_first" },
    derivation: { sourceAssetId: XO(n), pipelineVersion: "v1_presence_interpretation_bridge" }
  };
}
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const CB = {
  brush: "workbench_only",
  erase: "workbench_only",
  hardBrush: "workbench_plus_body",
  line: "workbench_only",
  harmonicBrush: "workbench_only",
  noiseBrush: "workbench_only",
  spray: "workbench_only",
  formant: "workbench_only",
  stamp: "workbench_plus_body",
  morph: "workbench_plus_body",
  smudge: "workbench_only",
  dodgeBurn: "workbench_only",
  blurSharpen: "workbench_only",
  delaySmear: "workbench_only",
  threshold: "workbench_only",
  sourceTrace: "workbench_plus_body"
};
/* xen-lazy:lab */

/* xen-lazy:lab */
function kB(/** @type {number} */ e) {
  if (e < 0.5) {
    const n = e * 2;
    return [Math.round(255 * (1 - n)), Math.round(80 * n), Math.round(40 * n)];
  }
  const t = (e - 0.5) * 2;
  return [0, Math.round(80 + 120 * t), Math.round(40 + 215 * t)];
}
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
/** @type {Uint8Array | null} */
__F33NativeFrame._kBLut = null;
function __F33NativeFrame(e, region, rgbaOut) {
  const /** @type {CanvasRenderingContext2D} */ t = e.canvas.getContext("2d");
  if (!t) return;
  const cw = e.canvas.width,
    ch = e.canvas.height;
  const left = region?.left ?? 0,
    top = region?.top ?? 0,
    right = region?.right ?? cw,
    bottom = region?.bottom ?? ch;
  const width = right - left,
    height = bottom - top;
  if (width <= 0 || height <= 0) return;
  let a = e.canvas.__f33Scratch;
  if (!a || a.width !== width || a.height !== height)
    a = e.canvas.__f33Scratch = t.createImageData(width, height);
  const o = a.data,
    { offsetX: i, offsetY: s, zoomX: l, zoomY: c } = e.viewPort,
    d = e.colorLut;
  const invL = 1 / l,
    invC = 1 / c,
    showG = !!e.showGrain,
    f3Lens = e.variant === "forge3" && e.forge3Lens !== "hear" ? e.forge3Lens : null,
    f3 = f3Lens ? e.forge3Field : null;
  const kl = showG
    ? __F33NativeFrame._kBLut ||
      (__F33NativeFrame._kBLut = (() => {
        const u = new Uint8Array(256 * 3);
        for (let q = 0; q < 256; q++) {
          const r = q / 255;
          if (r < 0.5) {
            const n = r * 2;
            u[q * 3] = Math.round(255 * (1 - n));
            u[q * 3 + 1] = Math.round(80 * n);
            u[q * 3 + 2] = Math.round(40 * n);
          } else {
            const t2 = (r - 0.5) * 2;
            u[q * 3] = 0;
            u[q * 3 + 1] = Math.round(80 + 120 * t2);
            u[q * 3 + 2] = Math.round(40 + 215 * t2);
          }
        }
        return u;
      })())
    : null;
  const mirror = rgbaOut && rgbaOut.length >= cw * ch * 4 ? rgbaOut : null;
  for (let p = top; p < bottom; p++) {
    const f = Math.floor(p * invC + s),
      rowBase = (p - top) * width,
      mRowBase = mirror ? p * cw : 0;
    for (let b = left; b < right; b++) {
      const g = Math.floor(b * invL + i),
        y = e.spectralData.get(g, f),
        x = ((y * 255 + 0.5) | 0) * 3,
        A = (rowBase + b - left) * 4;
      let M = d[x],
        v = d[x + 1],
        w = d[x + 2];
      if (showG && y > 0.01) {
        const R = e.spectralData.getGrain(g, f),
          gi = (R <= 0 ? 0 : R >= 1 ? 255 : (R * 255 + 0.5) | 0) * 3;
        M = (M * 0.6 + /** @type {Uint8Array} */ (kl)[gi] * 0.4 + 0.5) | 0;
        v = (v * 0.6 + /** @type {Uint8Array} */ (kl)[gi + 1] * 0.4 + 0.5) | 0;
        w = (w * 0.6 + /** @type {Uint8Array} */ (kl)[gi + 2] * 0.4 + 0.5) | 0;
      }
      if (f3 && g >= 0 && g < f3.width && f >= 0 && f < f3.height) {
        const R = f * f3.width + g,
          k = f3.sourceWeight[R] ?? 0,
          I = f3.sourceTime[R] ?? 0,
          E = f3.sourceBand[R] ?? 0,
          F = f3.bodyBias[R] ?? 0,
          L = f3.airBias[R] ?? 0,
          B = f3.impactBias[R] ?? 0,
          O = f3.traceBias[R] ?? 0,
          T = e.activeVisibilityMask?.[R] ?? 0,
          _ = e.traceVisibilityMask?.[R] ?? 0;
        let G = M,
          j = v,
          N = w,
          W = 0;
        if (T > 0.003) {
          if (f3Lens === "body") {
            let V = "body",
              U = F;
            (L > U && ((V = "air"), (U = L)),
              B > U && ((V = "impact"), (U = B)),
              O > U && ((V = "trace"), (U = O)),
              V === "body"
                ? ((G = 250), (j = 170), (N = 80))
                : V === "air"
                  ? ((G = 80), (j = 220), (N = 245))
                  : V === "impact"
                    ? ((G = 240), (j = 110), (N = 200))
                    : ((G = 120), (j = 245), (N = 150)),
              (W = Math.min(0.72, 0.15 + U * 0.45 + k * 0.12)));
          } else
            f3Lens === "source" &&
              ((G = Math.round(40 + I * 215)),
              (j = Math.round(50 + k * 205)),
              (N = Math.round(40 + (1 - E) * 150 + O * 65)),
              (W = Math.min(0.7, 0.16 + k * 0.34 + O * 0.2)));
          ((M = Math.round(M * (1 - W) + G * W)),
            (v = Math.round(v * (1 - W) + j * W)),
            (w = Math.round(w * (1 - W) + N * W)));
        } else if (e.showTraceLayer && _ > 0.02) {
          if (f3Lens === "body") {
            let U = "body",
              H = F;
            (L > H && ((U = "air"), (H = L)),
              B > H && ((U = "impact"), (H = B)),
              O > H && ((U = "trace"), (H = O)),
              U === "body"
                ? ((G = 176), (j = 118), (N = 60))
                : U === "air"
                  ? ((G = 70), (j = 160), (N = 186))
                  : U === "impact"
                    ? ((G = 176), (j = 92), (N = 150))
                    : ((G = 88), (j = 176), (N = 108)));
          } else
            f3Lens === "source" &&
              ((G = Math.round(28 + I * 90)),
              (j = Math.round(34 + k * 95)),
              (N = Math.round(28 + (1 - E) * 80 + O * 30)));
          const V = Math.min(0.28, 0.06 + _ * 0.22);
          ((M = Math.round(M * (1 - V) + G * V)),
            (v = Math.round(v * (1 - V) + j * V)),
            (w = Math.round(w * (1 - V) + N * V)));
        }
      }
      o[A] = M;
      o[A + 1] = v;
      o[A + 2] = w;
      o[A + 3] = 255;
      if (mirror) {
        const D = (mRowBase + b) * 4;
        mirror[D] = M;
        mirror[D + 1] = v;
        mirror[D + 2] = w;
        mirror[D + 3] = 255;
      }
    }
  }
  t.putImageData(a, left, top);
}
