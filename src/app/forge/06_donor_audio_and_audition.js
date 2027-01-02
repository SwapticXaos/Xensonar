/**
 * Spectral Forge — Donor Audio Loading, Analysis Cache & Direct Audition
 *
 * Part of js-010-main-bundle. Loads donor audio buffers from the library or disk,
 * triggers donor timbre analysis, and drives isolated donor audition playback.
 */

function bU(/** @type {number} */ e, /** @type {number} */ t) {
  const n = Float64Array.from(
      { length: t + 1 },
      (o, i) => 1 - Math.exp((-2 * Math.PI * Math.min(e * 0.48, 40 * (e / 80) ** (i / t))) / e)
    ),
    r = (/** @type {number} */ o, /** @type {number} */ i) => (n[o] * n[i]) / (3 * (n[o] + n[i] - n[o] * n[i]));
  return {
    poles: n,
    coefficientsFor: (o) => {
      const i = new Float64Array(n.length);
      for (let l = 0; l < t; l++) {
        const c = r(l + 1, l + 1) + r(l, l) - 2 * r(l, l + 1),
          d = Math.max(0, Number.isFinite(o[l]) ? o[l] : 0) / Math.sqrt(Math.max(1e-12, c));
        ((i[l] -= d), (i[l + 1] += d));
      }
      let s = 0;
      for (let l = 0; l < n.length; l++)
        for (let c = 0; c < n.length; c++) s += i[l] * i[c] * r(l, c);
      if (s > 1e-12) {
        const l = 1 / Math.sqrt(s);
        for (let c = 0; c < i.length; c++) i[c] *= l;
      }
      return i;
    }
  };
}
function yU(/** @type {number} */ e, t) {
  const n = Math.min(4096, Math.max(512, 2 ** Math.ceil(Math.log2(e * 0.04)))),
    r = n / 2;
  let a = (119225033 ^ Math.imul(t + 1, 2654435769)) >>> 0;
  const o = () => ((a ^= a << 13), (a ^= a >>> 17), (a ^= a << 5), (a >>> 0) / 4294967296),
    i = Float64Array.from(
      { length: n / 2 + 1 },
      (p, f) => Math.log(Math.max(40, (f * e) / n) / 40) / Math.log((e * 0.48) / 40)
    );
  function s(p, f, b) {
    const g = new Float64Array(n),
      y = new Float64Array(n),
      x = (v, /** @type {number} */ w) => {
        const R = Math.max(0, Math.min(v.length - 1, w * v.length - 0.5)),
          k = Math.floor(R),
          I = R - k;
        return (v[k] ?? 0) * (1 - I) + (v[Math.min(v.length - 1, k + 1)] ?? 0) * I;
      };
    for (let v = 1; v < n / 2; v++) {
      const w =
          (x(p, i[v]) * (1 - b) + x(f, i[v]) * b) *
          Math.max(0, Math.min(1, (e * 0.48 - (v * e) / n) / (e * 0.025))),
        R = o() * 2 * Math.PI;
      ((g[v] = w * Math.cos(R)), (y[v] = w * Math.sin(R)), (g[n - v] = g[v]), (y[n - v] = -y[v]));
    }
    const fft = globalThis.__XenFFT;
    if (!fft || typeof fft.fft !== "function") {
      throw new Error("Canonical __XenFFT primitive is not available.");
    }
    fft.fft(g, y, true, false);
    let A = 0;
    for (let v = 0; v < n; v++) A += g[v] * g[v];
    const M = Math.sqrt(A / n) || 1;
    return Float32Array.from(g, (v) => v / M);
  }
  let l = null,
    /** @type {Float32Array | null} */ c = null,
    d = 0;
  return {
    reset() {
      ((l = c = null), (d = 0));
    },
    read(p, f, b) {
      (l || (l = s(p, f, b)), c || (c = s(p, f, b)));
      const g = (Math.PI * 0.5 * d) / r,
        y = l[d + r] * Math.cos(g) + c[d] * Math.sin(g);
      return (++d >= r && ((l = c), (c = null), (d = 0)), y);
    }
  };
}
const Js = 2048;
let LNe;
function BNe(maxH = 128) {
  const cap = Math.max(128, Math.min(256, maxH));
  if (!LNe || LNe.sine.length < cap)
    LNe = {
      sine: Array.from({ length: cap }, (e, t) =>
        Float32Array.from({ length: Js }, (n, r) => Math.sin((2 * Math.PI * (t + 1) * r) / Js))
      ),
      cosine: Array.from({ length: cap }, (e, t) =>
        Float32Array.from({ length: Js }, (n, r) => Math.cos((2 * Math.PI * (t + 1) * r) / Js))
      )
    };
  return LNe;
}
const Jl = (/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) => Math.max(t, Math.min(n, Number.isFinite(e) ? e : 0)),
  DNe = (e, /** @type {number} */ t) => {
    const n = t * Math.max(0, e.length - 1),
      r = Math.floor(n),
      a = e[r] ?? 0,
      o = e[Math.min(e.length - 1, r + 1)] ?? a;
    return a + (o - a) * (n - r);
  },
  X1 = (e, t) => {
    const n = t * Js,
      r = Math.floor(n),
      a = n - r;
    return e[r] + (e[r + 1] - e[r]) * a;
  };
function NO(e, t, /** @type {number} */ n) {
  const r = e.formantEnvelope;
  if (!r?.length || !(t.formantMaxHz > t.formantMinHz)) return 1;
  const a = Jl(
      (Math.log(Math.max(t.formantMinHz, n) / t.formantMinHz) /
        Math.log(t.formantMaxHz / t.formantMinHz)) *
        r.length -
        0.5,
      0,
      r.length - 1
    ),
    o = Math.floor(a),
    i = a - o,
    s = r[o] ?? 1,
    l = r[Math.min(r.length - 1, o + 1)] ?? s;
  return Math.max(0.008, s + (l - s) * i);
}
function ONe(e, t, /** @type {number} */ n, /** @type {number} */ r) {
  const a = new Float32Array(Js + 1),
    o = e.f0Hz > 0 ? e.f0Hz : t.referenceHz,
    i =
      t.registerPolicy === "partials" ? 0 : Jl(0.72 + t.voiceIdentityConfidence * 0.24, 0.72, 0.96),
    maxP = Math.min(256, e.harmonicAmplitudes.length),
    s = BNe(maxP);
  for (let d = 1; d <= maxP; d++) {
    const p = e.harmonicAmplitudes[d - 1] ?? 0;
    if (p < 1e-7) continue;
    const f = Math.max(1, o * d),
      b = Math.max(1, r * d),
      g = NO(e, t, f),
      y = NO(e, t, b),
      x = Jl(y / Math.max(0.008, g), 1 / 16, 16),
      A = Jl((n * 0.46 - b) / (n * 0.025), 0, 1),
      M = p * Math.exp(Math.log(x) * i) * A,
      v = e.harmonicPhases[d - 1] ?? 0,
      w = Math.cos(v) * M,
      R = Math.sin(v) * M,
      k = s.sine[d - 1],
      I = s.cosine[d - 1];
    for (let E = 0; E < Js; E++) a[E] += w * k[E] + R * I[E];
  }
  let l = 0;
  for (let d = 0; d < Js; d++) l += a[d] * a[d];
  const c = Math.sqrt(l / Js) || 1;
  for (let d = 0; d < Js; d++) a[d] /= c;
  return ((a[Js] = a[0]), a);
}
function _Ne(e, /** @type {number} */ t, /** @type {boolean} */ n) {
  let r = t;
  if (!n && r > e.attackEndSec) {
    const o = Math.max(e.frameHopSec, e.sustainEndSec - e.sustainStartSec),
      i = (((r - e.attackEndSec) % (2 * o)) + 2 * o) % (2 * o);
    r = e.sustainStartSec + o - Math.abs(i - o);
  }
  const a = e.frameHopSec > 0 ? r / e.frameHopSec : 0;
  return Math.max(0, Math.min(e.frames.length - 1, a));
}
function zNe(e) {
  return !!e && e.frames.length > 0 && e.referenceHz >= 35 && e.voicedFrameRatio >= 0.3;
}
async function SU(e, t, /** @type {number} */ n, r, a = {}) {
  const o = Math.max(1, Math.round(n * r)),
    i = new Float32Array(o),
    s = e.bands.map((R, k) => (k * 0.173) % 1),
    l = e.bands.map(() => -1),
    c = e.bands.map(() => 0),
    nb = Math.max(8, t.frames[0]?.noiseBands?.length || 8),
    d = bU(n, nb),
    p = t.frames.map((R) => d.coefficientsFor(R.noiseBands)),
    f = e.bands.map(() => new Float64Array(d.poles.length)),
    b = e.bands.map((R, k) => yU(n, k)),
    g = t.analysisRevision === "donor-f2-spectrum-residual-1",
    y = new Map(),
    x = (/** @type {number} */ R, /** @type {number} */ k) => {
      const I = `${R}:${k}`;
      let E = y.get(I);
      if (!E) {
        const F = 440 * 2 ** ((k / 4 - 69) / 12);
        ((E = ONe(t.frames[R], t, n, F)),
          y.set(I, E),
          y.size > 384 && y.delete(y.keys().next().value));
      }
      return E;
    },
    A = e.bands.map(() => ({
      frameIndex: -1,
      nextFrameIndex: -1,
      key: NaN,
      a: null,
      b: null,
      c: null,
      d: null
    })),
    M = 1 - Math.exp(-1 / (n * 0.0025));
  let v = 119225033,
    w = 0;
  a.onProgress?.(0.02);
  for (let R = 0; R < o; R += 4096) {
    if (a.isCancelled?.()) throw new DOMException("Donor preview cancelled.", "AbortError");
    const k = Math.min(o, R + 4096);
    for (let I = R; I < k; I++) {
      const E = I / Math.max(1, o - 1),
        F = I / n;
      let L = 0;
      for (let O = 0; O < e.bands.length; O++) {
        const T = e.bands[O],
          _ = Math.min(T.gainCurve.length - 1, Math.round(E * Math.max(0, T.gainCurve.length - 1)));
        if (!((T.gainCurve[_] ?? 0) > 0)) {
          ((l[O] = -1), (c[O] = 0), f[O].fill(0), b[O].reset());
          continue;
        }
        l[O] < 0 ? ((l[O] = 0), (s[O] = (O * 0.173) % 1)) : l[O]++;
        const j = a.sourceTimeline ? F : l[O] / n,
          N = _Ne(t, j, !!a.sourceTimeline),
          W = Math.floor(N),
          V = Math.min(t.frames.length - 1, W + 1),
          U = N - W,
          H = t.frames[W],
          q = t.frames[V],
          K = E * Math.max(0, T.centerRatioCurve.length - 1),
          Y = Math.floor(K),
          J = Math.min(T.centerRatioCurve.length - 1, Y + 1),
          Z = T.gainCurve[Y] > 0 && T.gainCurve[J] > 0,
          te = Math.max(1e-9, T.centerRatioCurve[Z ? Y : _]),
          X = Math.max(1e-9, T.centerRatioCurve[Z ? J : _]),
          Q = te * (X / te) ** (K - Y) * e.rootReferenceHz;
        if (!Number.isFinite(Q) || Q < 18 || Q >= n * 0.46) continue;
        s[O] = (s[O] + Q / n) % 1;
        const ne = H.relativeLevel + (q.relativeLevel - H.relativeLevel) * U,
          ee = Jl(DNe(T.gainCurve, E), 0, 1) * (a.sourceTimeline ? ne : 1);
        c[O] += (ee - c[O]) * M;
        const ie = (12 * Math.log2(Q / 440) + 69) * 4,
          de = Math.floor(ie),
          oe = ie - de,
          ue = A[O];
        (ue.frameIndex !== W || ue.nextFrameIndex !== V || ue.key !== de) &&
          ((ue.a = x(W, de)),
          (ue.b = x(W, de + 1)),
          (ue.c = x(V, de)),
          (ue.d = x(V, de + 1)),
          (ue.frameIndex = W),
          (ue.nextFrameIndex = V),
          (ue.key = de));
        const fe = X1(ue.a, s[O]),
          he = X1(ue.b, s[O]),
          re = X1(ue.c, s[O]),
          le = X1(ue.d, s[O]),
          Ae = fe + (he - fe) * oe,
          ce = re + (le - re) * oe,
          ge = Ae + (ce - Ae) * U;
        ((v ^= v << 13), (v ^= v >>> 17), (v ^= v << 5));
        const Ce = (v >>> 0) / 2147483648 - 1;
        let Re = 0;
        if (g && H.residualSpectrum?.length && q.residualSpectrum?.length) {
          if (
            ((Re = b[O].read(H.residualSpectrum, q.residualSpectrum, U)), t.residualPulse?.length)
          ) {
            const Ne = s[O] * t.residualPulse.length,
              Ue = Math.floor(Ne),
              Ye = Ne - Ue;
            Re *=
              t.residualPulse[Ue] * (1 - Ye) +
              t.residualPulse[(Ue + 1) % t.residualPulse.length] * Ye;
          }
        } else
          for (let Ne = 0; Ne < d.poles.length; Ne++) {
            f[O][Ne] += d.poles[Ne] * (Ce - f[O][Ne]);
            const Ue = p[W][Ne] + (p[V][Ne] - p[W][Ne]) * U;
            Re += f[O][Ne] * Ue;
          }
        const se = Jl(H.aperiodicity + (q.aperiodicity - H.aperiodicity) * U, 0, 1),
          xe = E * Math.max(0, T.gainCurve.length - 1),
          Be = Math.min(0.5, (0.004 * (T.gainCurve.length - 1)) / r),
          Ie =
            _ === 0 || !(T.gainCurve[_ - 1] > 0)
              ? Jl((xe - _ + 0.5) / Math.max(1e-6, Be), 0, 1)
              : 1,
          Qe =
            _ === T.gainCurve.length - 1 || !(T.gainCurve[_ + 1] > 0)
              ? Jl((_ + 0.5 - xe) / Math.max(1e-6, Be), 0, 1)
              : 1;
        L += (ge * Math.sqrt(1 - se) + Re * Math.sqrt(se)) * c[O] * Math.min(Ie, Qe);
      }
      const B = Math.min(1, I / Math.max(1, n * 0.004), (o - 1 - I) / Math.max(1, n * 0.004));
      ((i[I] = L * 0.42 * B), (w = Math.max(w, Math.abs(i[I]))));
    }
    (a.onProgress?.(Math.min(0.98, k / Math.max(1, o))), await yieldTask());
  }
  if ((a.onProgress?.(1), w > 0.9)) {
    const R = 0.9 / w;
    for (let k = 0; k < i.length; k++) i[k] *= R;
  }
  return i;
}
function vU(e, t = 1) {
  const n = e.frames;
  return {
    rootReferenceHz: 1,
    bands: [
      {
        centerRatioCurve: n.map((r) => (r.f0Hz || e.referenceHz) * t),
        gainCurve: n.map((r) => (r.f0Hz > 0 ? 0.72 : 0))
      }
    ]
  };
}
async function jNe(e, /** @type {number} */ t, n = 1, r = () => !1, a) {
  const o = await SU(vU(e, n), e, t, e.eventDurationSec, {
    sourceTimeline: !0,
    isCancelled: r,
    onProgress: a
  });
  let i = 0,
    s = 0;
  for (const f of o) ((i += f * f), (s = Math.max(s, Math.abs(f))));
  const l = Math.sqrt(i / Math.max(1, o.length)),
    c = Jl(e.sourceRms, 0, 0.45),
    d = Jl(c / Math.max(1e-9, l), 0.25, 4),
    p = Math.min(d, s > 0 ? 0.9 / s : 1);
  if (Math.abs(p - 1) > 1e-6) for (let f = 0; f < o.length; f++) o[f] *= p;
  return o;
}
const OO = (/** @type {Float32Array} */ e) => Math.sqrt(e.reduce((t, n) => t + n * n, 0) / Math.max(1, e.length));
function GNe(/** @type {Float32Array} */ e, t) {
  const n = Math.min(e.length, t.length),
    r = Math.min(2048, Math.max(256, 2 ** Math.floor(Math.log2(Math.max(256, n / 4))))),
    a = Math.max(128, Math.floor(r / 2));
  let o = 0,
    i = 0,
    s = 0;
  for (let d = 0; d + r <= n; d += a) {
    const p = new Float32Array(r),
      f = new Float32Array(r);
    for (let v = 0; v < r; v++) {
      const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * v) / Math.max(1, r - 1));
      ((p[v] = e[d + v] * w), (f[v] = t[d + v] * w));
    }
    const b = ah(p),
      g = ah(f);
    let y = 0,
      x = 0,
      A = 0,
      M = 0;
    for (let v = 1; v < b.length; v++) {
      const w = b[v],
        R = g[v];
      ((y += w * R), (x += w * w), (A += R * R));
      const k = 20 * Math.log10((R + 1e-8) / (w + 1e-8));
      M += Math.min(60, Math.abs(k));
    }
    ((o += y / Math.sqrt(Math.max(1e-20, x * A))), (i += M / Math.max(1, b.length - 1)), s++);
  }
  const l = OO(e),
    c = OO(t);
  return {
    spectralSimilarity: s ? o / s : 0,
    logSpectralErrorDb: s ? i / s : 60,
    levelErrorDb: 20 * Math.log10((c + 1e-9) / (l + 1e-9)),
    comparedFrames: s
  };
}
function HNe(e, /** @type {number} */ t) {
  const n = e.marks;
  if (n.length < 4) return e.referenceHz;
  let r = 0,
    a = n.length - 1;
  for (; r + 1 < a;) {
    const s = (r + a) >>> 1;
    n[s] < t ? (r = s) : (a = s);
  }
  const o = Math.max(0, r - 1),
    i = Math.min(n.length - 1, r + 2);
  return (e.sampleRate * (i - o)) / Math.max(1, n[i] - n[o]);
}
async function VNe(...args) {
  return __ForgeF33.prepareDonorHybrid(...args);
}
async function AU(...args) {
  const pcm = await __ForgeF33.renderDonorHybrid(...args);
  __ForgeF33.captureDonorMaterialPlan(pcm, !!args[4]?.sourceTimeline, args[4]?.onProgress);
  return pcm;
}
const zO = 64,
  Y1 = (/** @type {number} */ e) => (Number.isFinite(e) ? e : 0),
  _k = (e) => {
    const t = Math.sqrt(e.reduce((n, r) => n + r * r, 0)) || 1;
    return e.map((n) => n / t);
  };
async function KNe(/** @type {Float32Array[]} */ e, /** @type {number} */ t, n = 0, r = e[0]?.length ?? 0, isCancelled = () => false) {
  if (isCancelled()) throw new DOMException("Donor analysis cancelled.", "AbortError");
  if (!Number.isFinite(t) || t < 8e3 || t > 192e3 || !e.length)
    throw new Error("Invalid donor audio.");
  if (
    ((n = Math.max(0, Math.floor(Y1(n)))),
    (r = Math.max(0, Math.min(Math.floor(Y1(r)), ...e.map((L) => L.length - n)))),
    r < 128)
  )
    throw new Error("Donor selection is too short.");
  const a = await TNe(e, t, n, r, isCancelled);
  if (isCancelled()) throw new DOMException("Donor analysis cancelled.", "AbortError");
  const hiDesk = !!(typeof globalThis < "u" && globalThis.__XenDesktop?.isDesktop),
    zP = hiDesk ? 128 : zO,
    envB = hiDesk ? 48 : 24,
    resB = hiDesk ? 24 : 12,
    modCap = hiDesk ? 48 : 24;
  ((n += Math.round(a.eventStartSec * t)),
    (r = Math.min(r - Math.round(a.eventStartSec * t), Math.round(a.eventDurationSec * t))));
  const o = [e[a.sourceChannelIndex]],
    i = Math.min(
      hiDesk ? 32768 : 16384,
      Math.max(4096, 2 ** Math.ceil(Math.log2(t * (hiDesk ? 0.24 : 0.12))))
    ),
    s = Math.min(hiDesk ? 64 : 28, Math.max(1, Math.ceil(r / (i / 2)))),
    l = new Set();
  for (let L = 0; L < s; L++) l.add(Math.round((L / Math.max(1, s - 1)) * Math.max(0, r - i)));
  for (const L of [0.025, 0.06, 0.12]) L * t + i < r && l.add(Math.round(L * t));
  const c = [],
    d = new Float32Array(i);
  let p = 0;
  for (const L of [...l].sort((B, O) => B - O)) {
    if (isCancelled()) throw new DOMException("Donor analysis cancelled.", "AbortError");
    const B = Math.min(i, r - L);
    for (const O of o) {
      let T = 0;
      for (let oe = 0; oe < B; oe++) T += Y1(O[n + L + oe]);
      T /= B;
      const _ = new Float32Array(B);
      for (let oe = 0; oe < i; oe++) {
        const ue = oe < B ? Y1(O[n + L + oe]) - T : 0;
        (oe < B && (_[oe] = ue),
          (d[oe] = ue * (0.5 - 0.5 * Math.cos((2 * Math.PI * oe) / Math.max(1, B - 1)))));
      }
      const G = ah(d),
        j = Float64Array.from(G, (oe) => oe * oe);
      let N = 0,
        W = 0,
        V = 0;
      for (let oe = 1; oe < G.length; oe++)
        ((N += j[oe]), (W += j[oe] * oe), (V += Math.log(j[oe] + 1e-24)));
      if (N < 1e-12) continue;
      const H = Math.exp(V / (G.length - 1)) / (N / (G.length - 1)) < 0.25 ? cx(_, t) : { hz: 0 },
        q = new Uint8Array(G.length),
        K = new Array(zP).fill(0);
      let Y = 0;
      if (H.hz > 0)
        for (let oe = 1; oe <= zP; oe++) {
          const ue = Math.round((H.hz * oe * i) / t);
          if (ue + 2 >= G.length) break;
          let fe = Math.max(1, ue - 2);
          for (let ge = fe + 1; ge <= ue + 2; ge++) G[ge] > G[fe] && (fe = ge);
          if (fe < 1 || fe + 1 >= G.length) continue;
          const he = Math.log(G[fe - 1] + 1e-20),
            re = Math.log(G[fe] + 1e-20),
            le = Math.log(G[fe + 1] + 1e-20),
            Ae = Math.max(-0.5, Math.min(0.5, (0.5 * (he - le)) / (he - 2 * re + le || 1))),
            ce = ((fe + Ae) * t) / i;
          if (!(Math.abs(ce - H.hz * oe) > Math.max((t / i) * 0.22, H.hz * oe * 0.006))) {
            for (let ge = Math.max(1, fe - 2); ge <= Math.min(G.length - 1, fe + 2); ge++)
              q[ge] || ((K[oe - 1] += j[ge]), (Y += j[ge]), (q[ge] = 1));
            K[oe - 1] = Math.sqrt(K[oe - 1]);
          }
        }
      const J = [];
      for (let oe = 3; oe < G.length - 4; oe++) {
        if (G[oe] <= G[oe - 1] || G[oe] < G[oe + 1]) continue;
        let ue = 0,
          fe = 0;
        for (let ge = Math.max(1, oe - 9); ge <= Math.min(G.length - 1, oe + 9); ge++)
          Math.abs(ge - oe) >= 4 && ((ue += j[ge]), fe++);
        const he = j[oe - 2] + j[oe - 1] + j[oe] + j[oe + 1] + j[oe + 2];
        if (he / N < 0.008 || j[oe] < (12 * ue) / Math.max(1, fe)) continue;
        const re = Math.log(G[oe - 1] + 1e-20),
          le = Math.log(G[oe] + 1e-20),
          Ae = Math.log(G[oe + 1] + 1e-20),
          ce = Math.max(-0.5, Math.min(0.5, (0.5 * (re - Ae)) / (re - 2 * le + Ae || 1)));
        J.push({ bin: oe, hz: ((oe + ce) * t) / i, power: he });
      }
      J.sort((oe, ue) => ue.power - oe.power);
      const Z = J.slice(0, modCap),
        te = Z.reduce((oe, ue) => oe + ue.power, 0),
        X = H.hz > 0 && Y / N > 0.5 && Y >= te * 0.94;
      let Q = 0;
      const ne = [];
      let ee = X ? H.hz : 0;
      if (!X && (q.fill(0), (Y = 0), K.fill(0), te / N > 0.55 && Z.length)) {
        ee = Math.min(...Z.filter((oe) => oe.power >= Z[0].power * 0.04).map((oe) => oe.hz));
        for (const oe of Z) {
          let ue = 0;
          for (let fe = oe.bin - 2; fe <= oe.bin + 2; fe++) q[fe] || ((ue += j[fe]), (q[fe] = 1));
          ((Q += ue), ne.push({ ratio: oe.hz / ee, amplitude: Math.sqrt(ue / N) }));
        }
      }
      const ie = new Array(envB).fill(0),
        de = new Array(resB).fill(0);
      for (let oe = 1; oe < G.length; oe++) {
        const ue = (oe * t) / i,
          fe = Math.max(
            0,
            Math.min(
              envB - 1,
              Math.floor((Math.log(Math.max(40, ue) / 40) / Math.log(t / 80)) * envB)
            )
          );
        ((ie[fe] += j[oe] / N),
          q[oe] || (de[Math.min(resB - 1, Math.floor((fe * resB) / envB))] += j[oe] / N));
      }
      for (let oe = 0; oe < envB; oe++) {
        const ue = Math.max(
          1,
          ((40 * (t / 80) ** ((oe + 1) / envB) - 40 * (t / 80) ** (oe / envB)) * i) / t
        );
        ie[oe] = Math.sqrt(ie[oe] / ue);
      }
      if (X) {
        const oe = Math.max(...K);
        for (let ue = 0; ue < envB; ue++) {
          const fe = 40 * (t / 80) ** ((ue + 0.5) / envB);
          let he = 0,
            re = 0;
          for (let le = 1; le <= K.length; le++) {
            if (K[le - 1] < oe * 0.015) continue;
            const Ae = Math.log2(fe / (H.hz * le)),
              ce = Math.exp(-0.5 * (Ae / 0.65) ** 2);
            ((he += (K[le - 1] / Math.sqrt(N)) * ce), (re += ce));
          }
          ie[ue] = re > 1e-8 ? he / re : 0;
        }
      }
      c.push({
        partials: _k(K),
        modes: ne,
        envelope: ie,
        residual: de,
        noise: Math.max(0, 1 - (Y + Q) / N),
        modal: Math.min(1, Q / N),
        hz: ee,
        brightness: W / N / (G.length - 1),
        power: N,
        offset: L / t
      });
    }
    ++p % 3 === 0 && (await yieldTask());
  }
  if (!c.length) throw new Error("The donor selection contains no usable audio signal.");
  const f = Math.max(...c.map((L) => L.power)),
    b = c.filter((L) => L.power > f * 1e-4),
    g = b[0].offset,
    y = a.onsetEvidence?.kind === "transient" ? b.filter((L) => L.offset <= g + a.attackEndSec) : b,
    x = b.filter((L) => L.offset > g + (a.attackEndSec ?? 0)),
    A = (L, /** @type {string} */ B) => {
      const O = new Array(L[0][B].length).fill(0);
      let T = 0;
      for (const _ of L) {
        const G = Math.sqrt(_.power / f);
        T += G;
        for (let j = 0; j < O.length; j++) O[j] += _[B][j] ** 2 * G;
      }
      return O.map((_) => Math.sqrt(_ / Math.max(1e-12, T)));
    },
    M = x.length ? x : b,
    v = (L, /** @type {string} */ B) =>
      L.reduce((O, T) => O + T[B] * Math.sqrt(T.power), 0) /
      L.reduce((O, T) => O + Math.sqrt(T.power), 0),
    w = b.filter((L) => L.hz > 0),
    R = w.length ? Math.exp(w.reduce((L, B) => L + Math.log(B.hz), 0) / w.length) : 220,
    k = [];
  for (const L of b)
    for (const B of L.modes) {
      const O = k.find((_) => Math.abs(Math.log2(_.ratio / B.ratio)) < 0.025),
        T = B.amplitude ** 2;
      O
        ? ((O.ratio = (O.ratio * O.power + B.ratio * T) / (O.power + T)), (O.power += T), O.count++)
        : k.push({ ratio: B.ratio, power: T, count: 1 });
    }
  k.sort((L, B) => B.power - L.power);
  const I = k.slice(0, modCap),
    E = Math.sqrt(I.reduce((L, B) => L + B.power, 0)) || 1,
    F = {
      version: "donor-projection-v2",
      partials: _k(A(M, "partials")),
      attackPartials: _k(A(y, "partials")),
      attackDurationSec: a.attackEndSec ?? 0,
      attackNoiseAmount: v(y, "noise"),
      noiseAmount: v(M, "noise"),
      noiseBrightness: v(b, "brightness"),
      modalAmount: v(b, "modal"),
      modalPartials: I.map((L) => ({ ratio: L.ratio, amplitude: Math.sqrt(L.power) / E })),
      analyzedFrames: b.length,
      pitchedFrames: b.filter((L) => L.hz > 0 && !L.modes.length).length,
      spectralEnvelope: A(b, "envelope"),
      residualBands: A(b, "residual"),
      referenceHz: R,
      envelopeMaxHz: t / 2,
      bodyV3: a,
      hiResDesktop: hiDesk
    };
  return (
    (a.legacyProjectionFingerprint = MB(F)),
    (F.hybrid = await VNe(o[0].subarray(n, n + r), t, a, F.modalAmount ?? 0, F.referenceHz)),
    (F.renderMethod = "hybrid"),
    F
  );
}
const xU = 64,
  Qd = 2048,
  ig = (/** @type {number} */ e) => (Number.isFinite(e) ? e : 0),
  Pd = (/** @type {number} */ e) => Math.max(0, Math.min(1, ig(e)));
function wB(/** @type {import('../../ts/forge/forgeState').ForgeFigure} */ e) {
  const t = e.bodyV3,
    n =
      t?.frames
        .filter((l) => l.f0Hz > 0)
        .map((l) => Math.log2(l.f0Hz))
        .sort((l, c) => l - c) ?? [],
    r =
      n.length > 2
        ? n[Math.floor((n.length - 1) * 0.9)] - n[Math.floor((n.length - 1) * 0.1)]
        : 1 / 0,
    o =
      (!!t &&
        (t.meanHarmonicAlignment ?? 0) >= 0.82 &&
        r < 0.35 &&
        t.voicedFrameRatio >= 0.65 &&
        t.meanPitchConfidence >= 0.78 &&
        t.unexplainedEnergyRatio < 0.32) ||
      (e.modalAmount ?? 0) < 0.5,
    s = !!t && t.voiceIdentityConfidence >= 0.62 && t.meanPitchConfidence >= 0.72 ? 0.68 : 0.42;
  return zNe(t) && t.unexplainedEnergyRatio < s && o && t.legacyProjectionFingerprint === MB(e);
}
function MU(e) {
  return (
    e.renderMethod === "hybrid" && !!e.hybrid && e.bodyV3?.legacyProjectionFingerprint === MB(e)
  );
}
const jk = new WeakMap();
let $Ne = 1;
const jO = new WeakMap();
function __f353PrepareDonorBase(/** @type {Xen.SourceAsset} */ e, /** @type {(() => boolean) | null} */ isCancelled = null) {
  const t = e.leftSamples?.length ? e.leftSamples : e.monoSamples,
    n = e.channelCount > 1 && e.rightSamples?.length ? e.rightSamples : null;
  let r = jO.get(t);
  r || ((r = new Map()), jO.set(t, r));
  const a = Math.round(e.importStartSec * e.sampleRate),
    o = Math.round(e.importDurationSec * e.sampleRate);
  n && !jk.has(n) && jk.set(n, $Ne++);
  const i = `v18-f350-full-source-atlas:${typeof globalThis < "u" && globalThis.__XenDesktop?.isDesktop ? "hires" : "std"}:${e.sampleRate}:${a}:${o}:${n ? jk.get(n) : 0}`,
    s = r.get(i);
  if (s && !isCancelled) return s;
  const l = KNe(n ? [t, n] : [t], e.sampleRate, a, o, isCancelled ?? undefined).then(async (c) => {
    if (isCancelled?.()) throw new DOMException("Donor analysis cancelled.", "AbortError");
    const d = c.bodyV3;
    __F341Workbench.bindBody(c.hybrid, d, e);
    const fullSource = (d.sourceChannelIndex === 1 && n ? n : t).subarray(
      a,
      Math.min(t.length, a + o)
    );
    c.hybrid.sourceGrains = await __F350Donor.prepare(fullSource, e.sampleRate, {
      isCancelled: isCancelled ?? (() => false)
    });
    if (isCancelled?.()) throw new DOMException("Donor analysis cancelled.", "AbortError");
    if (!d) throw new Error("Donor sound body missing. Please extract the timbre again.");
    const p = await wU(c, e.sampleRate, 1, isCancelled ?? (() => false));
    if (isCancelled?.()) throw new DOMException("Donor analysis cancelled.", "AbortError");
    const f = a + Math.round(d.eventStartSec * e.sampleRate),
      g = (d.sourceChannelIndex === 1 && n ? n : t).slice(f, f + p.length),
      y = GNe(g, p);
    return (
      (d.reconstructionSimilarity = y.spectralSimilarity),
      (d.reconstructionLogErrorDb = y.logSpectralErrorDb),
      c
    );
  });
  if (isCancelled) return l;
  return (
    r.set(i, l),
    r.size > 2 && r.delete(r.keys().next().value),
    l.catch(() => {
      r.get(i) === l && r.delete(i);
    }),
    l
  );
}
async function wU(e, /** @type {number} */ t, n = 1, r = () => !1, a) {
  const o = e.bodyV3;
  if (!o) throw new Error("Donor sound body missing. Please extract the timbre again.");
  if (MU(e)) {
    const p = vU(o, n);
    ((p.bands[0].centerRatioCurve = o.frames.map(
      (x) => HNe(e.hybrid, x.timeSec * e.hybrid.sampleRate) * n
    )),
      (p.bands[0].gainCurve = o.frames.map(() => 0.72)),
      e.hybrid.kind !== "periodic" &&
        (p.bands[0].centerRatioCurve = o.frames.map(() => e.hybrid.referenceHz * n)));
    const f = await AU(p, e.hybrid, t, o.eventDurationSec, {
      registerPolicy: o.registerPolicy,
      sourceTimeline: !0,
      referenceTranspose: n,
      isCancelled: r,
      onProgress: a
    });
    let b = 0,
      g = 0;
    for (const x of f) ((b += x * x), (g = Math.max(g, Math.abs(x))));
    const y = Math.min(
      o.sourceRms / Math.max(1e-9, Math.sqrt(b / f.length)),
      0.9 / Math.max(1e-9, g)
    );
    for (let x = 0; x < f.length; x++) f[x] *= y;
    return f;
  }
  if (wB(e)) return jNe(o, t, n, r, a);
  const i = {
      rootReferenceHz: 1,
      bands: [
        {
          centerRatioCurve: o.frames.map(() => e.referenceHz * n),
          gainCurve: o.frames.map((p) => p.relativeLevel * 0.72)
        }
      ]
    },
    s = await CU(i, e, t, o.eventDurationSec, r, a);
  let l = 0,
    c = 0;
  for (const p of s) ((l += p * p), (c = Math.max(c, Math.abs(p))));
  const d = Math.min(
    4,
    Math.max(0.25, o.sourceRms / Math.max(1e-9, Math.sqrt(l / Math.max(1, s.length)))),
    c > 0 ? 0.9 / c : 1
  );
  for (let p = 0; p < s.length; p++) s[p] *= d;
  return s;
}
function GO(e, /** @type {number} */ t) {
  const nb = Math.max(1, e.spectralEnvelope?.length || 24),
    n = Math.max(
      0,
      Math.min(nb - 1, (Math.log(Math.max(40, t) / 40) / Math.log(e.envelopeMaxHz / 40)) * nb - 0.5)
    ),
    r = Math.round(n);
  let a = 0,
    o = 0;
  for (let i = Math.max(0, r - 2); i <= Math.min(nb - 1, r + 2); i++) {
    const s = Math.exp(-0.5 * ((n - i) / 1.1) ** 2);
    ((a += (e.spectralEnvelope[i] ?? 0) * s), (o += s));
  }
  return a / Math.max(1e-9, o);
}
const RU = Array.from({ length: 128 }, (e, t) =>
  Float32Array.from({ length: Qd }, (n, r) => Math.sin((2 * Math.PI * (t + 1) * r) / Qd))
);
function HO(e, /** @type {number} */ t, /** @type {number} */ n) {
  const pLim = Math.min(128, e.partials?.length || xU),
    r = (n * 0.46) / (t * 1.0594630943592953),
    a = e.partials.slice(0, pLim).map((s, l) => {
      const c = GO(e, e.referenceHz * (l + 1)),
        d = GO(e, t * (l + 1)),
        p = Math.max(0.25, Math.min(4, (d + 0.002) / (c + 0.002)));
      return ig(s) * p;
    }),
    o = Math.sqrt(a.reduce((s, l) => s + l * l, 0)) || 1,
    i = new Float32Array(Qd + 1);
  for (let s = 1; s <= a.length; s++) {
    const l = (a[s - 1] / o) * Pd((r - s) / Math.max(1, r * 0.045));
    if (!(Math.abs(l) < 1e-9)) for (let c = 0; c < Qd; c++) i[c] += l * RU[s - 1][c];
  }
  return ((i[Qd] = i[0]), i);
}
function qb(/** @type {Float32Array} */ e, t) {
  const n = t * Qd,
    r = Math.floor(n);
  return e[r] + (e[r + 1] - e[r]) * (n - r);
}
function VO(e, /** @type {number} */ t) {
  const n = t * Math.max(0, e.length - 1),
    r = Math.floor(n),
    a = ig(e[r] ?? 0);
  return a + (ig(e[Math.min(r + 1, e.length - 1)] ?? a) - a) * (n - r);
}
async function CU(e, t, /** @type {number} */ n, r, a = () => !1, o, workbench) {
  if (!Number.isFinite(r) || r <= 0 || r > 180 || !Number.isFinite(n) || n < 8e3 || n > 192e3)
    throw new Error("Donor projection: invalid or excessive render duration (max. 180 s).");
  const i = () => {
    if (a()) throw new DOMException("Donor preview cancelled.", "AbortError");
  };
  i();
  const s = t.bodyV3;
  if (MU(t))
    return AU(e, t.hybrid, n, r, {
      registerPolicy: s?.registerPolicy,
      isCancelled: a,
      onProgress: o,
      workbench
    });
  if (wB(t)) return SU(e, s, n, r, { isCancelled: a, onProgress: o });
  const c = new Float32Array(Math.round(n * r));
  o?.(0.02);
  const d = new Map();
  let p = 128,
    f = -128;
  for (const V of e.bands)
    for (let U = 0; U < V.centerRatioCurve.length; U++) {
      if (!(V.gainCurve[U] > 0)) continue;
      const H = V.centerRatioCurve[U] * e.rootReferenceHz;
      if (!Number.isFinite(H) || H < 18) continue;
      const q = Math.min(H, n * 0.45),
        K = Math.floor(12 * Math.log2(q / 440) + 69);
      ((p = Math.min(p, K)), (f = Math.max(f, K + 1)));
    }
  for (let V = p; V <= f; V++)
    (i(),
      d.set(V, HO(t, 440 * 2 ** ((V - 69) / 12), n)),
      (V - p) % 4 === 3 && (await yieldTask()),
      o?.(0.04 + 0.12 * ((V - p + 1) / Math.max(1, f - p + 1))));
  const b = t.attackPartials ? { ...t, partials: t.attackPartials } : t,
    g = new Map();
  for (const V of d.keys())
    (i(),
      g.set(V, HO(b, 440 * 2 ** ((V - 69) / 12), n)),
      V % 4 === 0 && (await yieldTask()),
      o?.(0.16 + 0.1 * ((V - p + 1) / Math.max(1, f - p + 1))));
  const y = (t.modalPartials ?? [])
      .filter(
        (V) =>
          Number.isFinite(V.ratio) && V.ratio > 0 && Number.isFinite(V.amplitude) && V.amplitude > 0
      )
      .slice(0, 48),
    x = e.bands.map((V, U) => y.map((H, q) => ((U + 1) * (q + 1) * 0.61803398875) % 1)),
    A = new Float32Array(Qd + 1);
  (A.set(RU[0]), (A[Qd] = A[0]));
  const M = e.bands.map(() => -1),
    v = e.bands.map((V, U) => (U * 0.61803398875) % 1),
    rbN = Math.max(12, t.residualBands?.length || 12),
    w = bU(n, rbN),
    R = e.bands.map(() => new Float64Array(w.poles.length)),
    k = w.coefficientsFor(t.residualBands);
  let I = 1203466;
  const E = y.length ? Pd(t.modalAmount ?? 0) : 0,
    F =
      E < 0.1 && s?.analysisRevision === "donor-f2-spectrum-residual-1" && s.voicedFrameRatio < 0.3
        ? s.frames.filter((V) => V.residualSpectrum?.length)
        : [],
    rSpecLen = F[0]?.residualSpectrum?.length || 96,
    L = F.length
      ? Array.from({ length: rSpecLen }, (V, U) => {
          let H = 0,
            q = 0;
          for (const K of F) {
            const Y = K.relativeLevel ** 2;
            ((H += (K.residualSpectrum[U] ?? 0) ** 2 * Y), (q += Y));
          }
          return Math.sqrt(H / Math.max(1e-12, q));
        })
      : null,
    B = e.bands.map((V, U) => yU(n, U)),
    O = Math.sqrt(E),
    T = Math.min(1 - E, Pd(t.noiseAmount)),
    _ = Math.min(1 - E, Pd(t.attackNoiseAmount ?? t.noiseAmount)),
    G = Math.max(0.008, Math.min(0.25, ig(t.attackDurationSec ?? 0.045))),
    j = e.bands.map(() => 0),
    N = 1 - Math.exp(-1 / (n * 0.002));
  let W = 0;
  for (let V = 0; V < c.length; V += 4096) {
    i();
    const U = Math.min(c.length, V + 4096);
    for (let H = V; H < U; H++) {
      const q = H / Math.max(1, c.length - 1);
      let K = 0;
      for (let J = 0; J < e.bands.length; J++) {
        const Z = e.bands[J],
          te = Math.min(Z.gainCurve.length - 1, Math.round(q * (Z.gainCurve.length - 1))),
          X = (Z.gainCurve[te] ?? 0) > 0,
          Q = X ? Pd(VO(Z.gainCurve, q)) : 0;
        if (((j[J] += (Q - j[J]) * N), !X)) {
          ((j[J] = 0), (M[J] = -1), B[J].reset());
          continue;
        }
        M[J]++;
        const ne = q * Math.max(0, Z.gainCurve.length - 1),
          ee = Math.floor(ne),
          ie = Math.min(Z.gainCurve.length - 1, ee + 1),
          de = Z.gainCurve[ee] > 0 && Z.gainCurve[ie] > 0,
          oe = ig((de ? VO(Z.centerRatioCurve, q) : Z.centerRatioCurve[te]) * e.rootReferenceHz);
        if (oe < 18 || oe >= n * 0.45) continue;
        v[J] = (v[J] + oe / n) % 1;
        const ue = 12 * Math.log2(oe / 440) + 69,
          fe = Math.floor(ue),
          he = ue - fe,
          re = qb(d.get(fe), v[J]) * (1 - he) + qb(d.get(fe + 1), v[J]) * he,
          le = Math.max(0, 1 - M[J] / (n * G)),
          Ae = le > 0 ? qb(g.get(fe), v[J]) * (1 - he) + qb(g.get(fe + 1), v[J]) * he : 0,
          ce = re * (1 - le) + Ae * le,
          ge = T * (1 - le) + _ * le,
          Ce = Math.sqrt(ge),
          Re = Math.sqrt(Math.max(0, 1 - E - ge));
        let se = 0;
        for (let Ye = 0; Ye < y.length; Ye++) {
          const Ve = oe * y[Ye].ratio;
          if (Ve >= n * 0.46) continue;
          x[J][Ye] = (x[J][Ye] + Ve / n) % 1;
          const tt = Pd((n * 0.46 - Ve) / (n * 0.025));
          se += qb(A, x[J][Ye]) * y[Ye].amplitude * tt;
        }
        ((I ^= I << 13), (I ^= I >>> 17), (I ^= I << 5));
        const xe = (I >>> 0) / 2147483648 - 1;
        let Be = 0;
        if (L) Be = B[J].read(L, L, 0);
        else
          for (let Ye = 0; Ye < w.poles.length; Ye++)
            ((R[J][Ye] += w.poles[Ye] * (xe - R[J][Ye])), (Be += R[J][Ye] * k[Ye]));
        const Ie = q * (Z.gainCurve.length - 1),
          Qe = Math.min(0.5, (0.004 * (Z.gainCurve.length - 1)) / r),
          Ne =
            te === 0 || !(Z.gainCurve[te - 1] > 0) ? Pd((Ie - te + 0.5) / Math.max(1e-6, Qe)) : 1,
          Ue =
            te === Z.gainCurve.length - 1 || !(Z.gainCurve[te + 1] > 0)
              ? Pd((te + 0.5 - Ie) / Math.max(1e-6, Qe))
              : 1;
        K += (ce * Re + se * O + Be * Ce * Math.SQRT1_2) * j[J] * Math.min(Ne, Ue);
      }
      const Y = Math.min(1, H / (n * 0.004), (c.length - 1 - H) / (n * 0.004));
      ((c[H] = K * 0.65 * Y), (W = Math.max(W, Math.abs(c[H]))));
    }
    (o?.(0.26 + 0.72 * (U / Math.max(1, c.length))), await yieldTask());
  }
  if ((o?.(1), W > 0.9)) {
    const V = 0.9 / W;
    for (let U = 0; U < c.length; U++) c[U] *= V;
  }
  return c;
}
class YNe {
  constructor(t) {
    this.getAudioContext = t;
  }
  getContext() {
    return this.getAudioContext();
  }
  hash01(/** @type {number} */ t) {
    const n = Math.sin(t * 12.9898 + 78.233) * 43758.5453123;
    return n - Math.floor(n);
  }
  renderCarrierDonorV2TextureOverlayToBuffer(t, n, r, /** @type {Xen.SourceAsset} */ a, o, /** @type {import('../../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ i) {
    const /** @type {AudioContext} */ s = this.getContext(),
      l = s.sampleRate,
      c = Math.max(1, Math.round(Math.max(0.05, o) * l)),
      /** @type {AudioBuffer} */ d = s.createBuffer(1, c, l),
      p = d.getChannelData(0),
      f = Math.max(1, t.width || 1),
      b = c / f,
      g = new Map(n.allocations.map((E) => [E.timeIndex, E])),
      y = new Map(r.cells.map((E) => [E.id, E])),
      x = a.sampleRate,
      A = Math.max(0, Math.floor(a.importStartSec * x)),
      M = Math.max(
        1,
        Math.min(a.monoSamples.length - A, Math.floor(Math.max(0.05, a.importDurationSec) * x))
      ),
      v = a.monoSamples.subarray(A, A + M),
      w = i.detail,
      R = (/** @type {number} */ E) => 0.5 - 0.5 * Math.cos(Math.PI * 2 * Math.max(0, Math.min(1, E))),
      k = (E) => {
        switch (E) {
          case "low":
            return 140;
          case "high":
            return 1600;
          case "mid":
          default:
            return 520;
        }
      },
      I = (/** @type {number} */ E) => {
        if (M <= 1) return 0;
        const F = Math.max(0, Math.min(M - 1, E)),
          L = Math.floor(F),
          B = Math.min(M - 1, L + 1),
          O = F - L,
          T = v[L] ?? 0,
          _ = v[B] ?? 0;
        return T + (_ - T) * O;
      };
    for (let E = 0; E < f; E += 1) {
      const F = g.get(E),
        L = t.anchorsByTime[E] ?? [];
      if (!F || !L.length) continue;
      const B = L.reduce((j, N) => j + Math.max(0, N.energy), 0) / Math.max(1, L.length),
        O = L.reduce((j, N) => j + Math.max(0, N.continuity), 0) / Math.max(1, L.length),
        T = Math.max(
          0.04,
          Math.min(1, B * (1.6 + w.anchorFocus * 0.45) + O * (0.18 + w.continuityFidelity * 0.1))
        ),
        _ = Math.round((E + 0.5) * b),
        G = Math.max(
          0.12,
          Math.min(
            1,
            w.resonanceLoad * 0.34 +
              w.residualLoad * 0.28 +
              w.transientLoad * 0.18 +
              w.microModulationLoad * 0.2
          )
        );
      for (let j = 0; j < F.cellIds.length; j += 1) {
        const N = F.cellIds[j],
          W = y.get(N),
          V = F.weights[j] ?? 0;
        if (!W || V <= 5e-4) continue;
        const U = Math.max(
            0,
            Math.min(
              1,
              W.sequenceRecoverability * (0.28 + w.sequenceDecoupling * 0.34) +
                W.prosodicTrace * (0.24 + w.prosodySuppression * 0.42) +
                W.cellEntanglement * (0.18 + w.cellDisentanglement * 0.26) +
                W.sequenceRecoverability * w.orderednessPenalty * 0.12
            )
          ),
          H = Math.max(0, 1 - U),
          q = 0.72 + w.bandwidthSpread * 1.4 + w.zoneCoupling * 0.28,
          K =
            W.kind === "transient"
              ? 0.014
              : W.kind === "residual"
                ? 0.034
                : W.kind === "resonant"
                  ? 0.05
                  : W.kind === "ordered"
                    ? 0.028
                    : 0.026,
          Y = Math.max(0.01, K * (0.8 + H * 0.55 + G * 0.95) * q),
          J = Math.max(
            28,
            Math.min(Math.round(Y * l), Math.round(b * (1.55 + w.zoneCoupling * 2.2)))
          ),
          Z =
            W.kind === "residual" ? 4 : W.kind === "transient" ? 3 : W.kind === "resonant" ? 4 : 3,
          te = Math.max(2, Math.min(9, Math.round(Z + G * 3.6 + w.zoneCoupling * 2.2))),
          X = L.reduce((ue, fe) => ue + fe.centerBin, 0) / Math.max(1, L.length),
          Q = Math.max(0.05, Math.min(1, 1 - X / Math.max(1, t.height - 1))),
          ne = Math.max(
            0,
            Math.min(
              1,
              (W.resonanceProfile[Math.floor(W.resonanceProfile.length * 0.68)] ?? 0.2) *
                (0.45 + w.resonanceLoad * 1.15)
            )
          ),
          ee = Math.max(
            0,
            Math.min(
              1,
              (W.residualProfile[Math.floor(W.residualProfile.length * 0.5)] ?? 0.15) *
                (0.38 + w.residualLoad * 1.25)
            )
          ),
          ie = Math.max(
            0,
            Math.min(1, (W.transientProfile[0] ?? 0.12) * (0.42 + w.transientLoad * 1.18))
          ),
          de = Math.max(0, Math.min(1, w.microModulationLoad * (0.35 + ne * 0.22 + ee * 0.18))),
          oe = k(W.register);
        for (let ue = 0; ue < te; ue += 1) {
          const fe = (E + 1) * 971 + (j + 1) * 311 + (ue + 1) * 17,
            he = this.hash01(fe + 0.123),
            re = this.hash01(fe + 0.731),
            le = this.hash01(fe + 1.217),
            Ae = this.hash01(fe + 2.019),
            ce = L[Math.min(L.length - 1, Math.floor(Ae * L.length))] ?? L[0],
            ge = Math.max(28, Math.min(14e3, ce.centerHz)),
            Ce = Math.max(
              0.28,
              Math.min(
                4.5,
                (ge / Math.max(60, oe)) * (0.82 + w.inharmonicFreedom * 0.85 + le * 0.12)
              )
            ),
            Re = (x / l) * Ce,
            se = Math.max(12, Math.round(J * Re)),
            xe = Math.round(he * Math.max(0, M - 1)),
            Be = Math.max(0, Math.min(Math.max(0, M - se - 1), xe - Math.floor(se / 2))),
            Ie = Math.round((re - 0.5) * J * (0.9 + w.zoneCoupling * 0.8)),
            Qe = Math.max(0, Math.min(c - 1, _ - Math.floor(J / 2) + Ie)),
            Ne = le * Math.PI * 2;
          let Ue = 0,
            Ye = 0,
            Ve = 0;
          for (let tt = 0; tt < J; tt += 1) {
            const dt = Qe + tt;
            if (dt >= c) break;
            const gt = Be + tt * Re,
              Ge = I(gt),
              Te = Math.abs(Ge);
            Ve += (Te - Ve) * (0.03 + H * 0.04 + ne * 0.02);
            const rt = 0.028 + ne * 0.15 + H * 0.05;
            Ue += (Ge - Ue) * rt;
            const lt = Ge - Ye;
            Ye = Ge;
            const ut = dt / l,
              at = R(tt / Math.max(1, J - 1)),
              qe = Math.exp(-tt / Math.max(10, J * (0.16 + ie * 0.24))),
              mt = 2 * Math.PI * ge * ut + Ne,
              It = L0(mt + Ue * (0.18 + ne * 0.42), {
                sine: 1,
                sawtooth: 0.12 + Q * 0.16 + ne * 0.18,
                triangle: 0.26 + w.verticalFidelity * 0.16,
                square: 0.05 + ie * 0.18
              }),
              Ct = lx(
                2 * Math.PI * ge * (1.7 + w.inharmonicFreedom * 0.95 + Ae * 0.28) * ut + lt * 0.08
              ),
              St = Ge * (0.16 + G * 0.44 + H * 0.12),
              At = It * (0.18 + Ve * 1.15 + Math.tanh(Ue * 2.8) * 0.2),
              Et = lt * (0.38 + ee * 1.2) + (Math.random() * 2 - 1) * ee * 0.045,
              Se = sx(2 * Math.PI * ge * (1.18 + ie * 0.72) * ut + Ne) * Math.tanh(lt * 3.8) * qe,
              be = Ct * (0.04 + de * 0.2 + ne * 0.08);
            let ve = 0;
            switch (W.kind) {
              case "resonant":
                ((ve += St * 0.26),
                  (ve += At * (0.74 + ne * 0.36)),
                  (ve += be * 0.5),
                  (ve += Et * 0.18));
                break;
              case "residual":
                ((ve += St * 0.22),
                  (ve += Et * (0.82 + ee * 0.44)),
                  (ve += At * 0.22),
                  (ve += Se * 0.16));
                break;
              case "transient":
                ((ve += St * 0.18),
                  (ve += Se * (0.88 + ie * 0.52)),
                  (ve += Et * 0.26),
                  (ve += At * 0.14));
                break;
              case "ordered":
                ((ve += St * 0.24),
                  (ve += At * (0.56 + ne * 0.24)),
                  (ve += be * 0.32),
                  (ve += Se * 0.12));
                break;
              case "mixed":
              default:
                ((ve += St * 0.24),
                  (ve += At * 0.34),
                  (ve += Et * 0.3),
                  (ve += Se * 0.18),
                  (ve += be * 0.18));
                break;
            }
            const Je = V * T * (0.22 + G * 0.58 + H * 0.14);
            p[dt] += ve * at * Je;
          }
        }
      }
    }
    return e0(d, 0.92);
  }
  renderSourceFirstBodyToBuffer(t, /** @type {Xen.SourceAsset} */ n, r) {
    const /** @type {AudioContext} */ a = this.getContext(),
      o = n.sampleRate,
      i = Math.max(1, Math.round(Math.max(0.05, r) * o)),
      /** @type {AudioBuffer} */ s = a.createBuffer(1, i, o),
      l = s.getChannelData(0),
      c = Math.max(1, t.resolution.width || 1),
      d = Math.max(1, t.resolution.height || 1),
      p = i / Math.max(1, c),
      f = Math.max(0, Math.floor(n.importStartSec * o)),
      b = Math.max(
        1,
        Math.min(n.monoSamples.length - f, Math.floor(Math.max(0.05, n.importDurationSec) * o))
      ),
      g = n.monoSamples.subarray(f, f + b),
      y = t.shapeMask,
      x = t.materialMass,
      A = t.provenance.sourceTime,
      M = t.provenance.sourceBand,
      v = t.provenance.sourceWeight,
      w = t.materialCharacter.bodyBias,
      R = t.materialCharacter.airBias,
      k = t.materialCharacter.impactBias,
      I = t.materialCharacter.traceBias,
      E = (/** @type {number} */ F) => 0.5 - 0.5 * Math.cos(Math.PI * 2 * Math.max(0, Math.min(1, F)));
    for (let F = 0; F < c; F++) {
      let L = 0,
        B = 0,
        O = F / Math.max(1, c - 1),
        T = 0.5,
        _ = 0.45,
        G = 0.2,
        j = 0.12,
        N = 0.08;
      for (let de = 0; de < d; de++) {
        const oe = de * c + F,
          ue = y[oe] ?? 0,
          fe = x[oe] ?? 0,
          he = v[oe] ?? 0,
          re = Math.max(fe, he * 0.6, ue * 0.32);
        if (re <= 0.02) continue;
        const le = re * (0.18 + he * 0.72 + ue * 0.1);
        ((L += re),
          (B += le),
          (O += (A[oe] ?? 0) * le),
          (T += (M[oe] ?? 0) * le),
          (_ += (w[oe] ?? 0) * le),
          (G += (R[oe] ?? 0) * le),
          (j += (k[oe] ?? 0) * le),
          (N += (I[oe] ?? 0) * le));
      }
      const W = L / Math.max(1, d * 0.18),
        V = Math.max(0, Math.min(1, W * 3.2));
      if (V < 0.012) continue;
      B > 1e-6 &&
        ((O /= 1 + B),
        (T /= 0.5 + B),
        (_ /= 0.45 + B),
        (G /= 0.2 + B),
        (j /= 0.12 + B),
        (N /= 0.08 + B));
      const U = 0.022 + _ * 0.048 + G * 0.018 + j * 0.014 + N * 0.014,
        H = Math.max(64, Math.min(Math.round(U * o), Math.round(p * 3.4))),
        q = Math.round((F + 0.5) * p),
        K = Math.max(0, q - Math.floor(H / 2)),
        Y = Math.round(Math.max(0, Math.min(b - 1, O * (b - 1)))),
        J = Math.max(0, Math.min(b - H - 1, Y - Math.floor(H / 2))),
        Z = Math.max(0, Math.min(1, 1 - T)),
        te = Math.max(0, Math.min(1, _ - G * 0.18)),
        X = Math.max(0, Math.min(1, G)),
        Q = Math.max(0, Math.min(1, j)),
        ne = Math.max(0, Math.min(1, N));
      let ee = 0,
        ie = 0;
      for (let de = 0; de < H; de++) {
        const oe = K + de,
          ue = J + de;
        if (oe >= i || ue >= b) break;
        const fe = g[ue] ?? 0;
        ie = ie + (fe - ie) * (0.06 + te * 0.22);
        const he = fe - ee;
        ee = fe;
        let re = ie * (0.72 + te * 0.55);
        ((re += fe * (0.12 + Z * 0.16)),
          (re += he * (0.18 + X * 0.7 + Q * 0.35)),
          (re += (Math.random() * 2 - 1) * X * 0.06),
          (re += he * ne * 0.12));
        const le = E(de / Math.max(1, H - 1));
        l[oe] += re * le * V * 0.7;
      }
    }
    return e0(s);
  }
  renderFormFirstBodyToBuffer(t, n, /** @type {Xen.SourceAsset | null | undefined} */ r) {
    const /** @type {AudioContext} */ a = this.getContext(),
      o = a.sampleRate,
      i = Math.max(1, Math.round(Math.max(0.05, n) * o)),
      /** @type {AudioBuffer} */ s = a.createBuffer(1, i, o),
      l = s.getChannelData(0),
      c = Math.max(1, t.resolution.width || 1),
      d = Math.max(1, t.resolution.height || 1),
      p = i / Math.max(1, c),
      f = t.shapeMask,
      b = t.materialMass,
      g = t.grain,
      y = t.materialCharacter.bodyBias,
      x = t.materialCharacter.airBias,
      A = t.materialCharacter.impactBias,
      M = t.materialCharacter.traceBias,
      v = t.provenance.sourceBand,
      w = r ? Math.max(0, Math.floor(r.importStartSec * r.sampleRate)) : 0,
      R = r
        ? Math.max(
            1,
            Math.min(
              r.monoSamples.length - w,
              Math.floor(Math.max(0.05, r.importDurationSec) * r.sampleRate)
            )
          )
        : 0,
      k = r ? r.monoSamples.subarray(w, w + R) : null,
      I = k?.length ?? 0,
      E = r?.sampleRate ?? o,
      F = (/** @type {number} */ B) => 0.5 - 0.5 * Math.cos(Math.PI * 2 * Math.max(0, Math.min(1, B))),
      L = (/** @type {number} */ B) => {
        if (!k || I <= 1) return 0;
        const O = Math.max(0, Math.min(I - 1, B)),
          T = Math.floor(O),
          _ = Math.min(I - 1, T + 1),
          G = O - T,
          j = k[T] ?? 0,
          N = k[_] ?? 0;
        return j + (N - j) * G;
      };
    for (let B = 0; B < c; B++) {
      let O = 0,
        T = 0,
        _ = d * 0.55,
        G = 0.45,
        j = 0.4,
        N = 0.24,
        W = 0.16,
        V = 0.08;
      for (let ue = 0; ue < d; ue++) {
        const fe = ue * c + B,
          he = f[fe] ?? 0,
          re = b[fe] ?? 0,
          le = Math.max(he * 0.72 + re * 0.48, re * 0.64);
        if (le <= 0.01) continue;
        const Ae = g?.[fe] ?? 0.5,
          ce = y[fe] ?? he * 0.45,
          ge = x[fe] ?? le * 0.16,
          Ce = A[fe] ?? le * 0.12,
          Re = M[fe] ?? le * 0.06,
          se = v[fe] ?? (d <= 1 ? 0.5 : ue / Math.max(1, d - 1)),
          xe = le * (0.4 + Ae * 0.35 + Ce * 0.25);
        ((O += le),
          (T += xe),
          (_ += (ue * 0.75 + se * (d - 1) * 0.25) * xe),
          (G += Ae * xe),
          (j += ce * xe),
          (N += ge * xe),
          (W += Ce * xe),
          (V += Re * xe));
      }
      const U = Math.max(0, Math.min(1, (O / Math.max(1, d * 0.16)) * 3.4));
      if (U < 0.01) continue;
      T > 1e-6 &&
        ((_ /= d * 0.55 + T),
        (G /= 0.45 + T),
        (j /= 0.4 + T),
        (N /= 0.24 + T),
        (W /= 0.16 + T),
        (V /= 0.08 + T));
      const H = Math.max(0, Math.min(d - 1, Math.round(_))),
        q = Math.max(30, Math.min(12e3, hs(H, d))),
        K = 0.018 + G * 0.075 + N * 0.018 + V * 0.012,
        Y = Math.max(64, Math.min(Math.round(K * o), Math.round(p * 3.2))),
        J = Math.round((B + 0.5) * p),
        Z = Math.max(0, J - Math.floor(Y / 2));
      if (k && I > 1) {
        const fe = (c <= 1 ? 0.5 : B / Math.max(1, c - 1)) * Math.max(0, I - 1),
          he = Math.max(16, Math.round(Y * (E / o))),
          re = Math.max(0, Math.min(Math.max(0, I - he - 1), fe - Math.floor(he / 2))),
          le = he / Math.max(1, Y),
          Ae = Math.max(0, Math.min(1, j - N * 0.12)),
          ce = Math.max(0, Math.min(1, N)),
          ge = Math.max(0, Math.min(1, W)),
          Ce = Math.max(0, Math.min(1, V)),
          Re = 1 - H / Math.max(1, d - 1);
        let se = 0,
          xe = 0;
        for (let Be = 0; Be < Y; Be++) {
          const Ie = Z + Be;
          if (Ie >= i) break;
          const Qe = re + Be * le,
            Ne = L(Qe);
          xe = xe + (Ne - xe) * (0.045 + Ae * 0.18 + (1 - G) * 0.05);
          const Ue = Ne - se;
          se = Ne;
          let Ye = xe * (0.7 + Ae * 0.5);
          ((Ye += Ne * (0.12 + Re * 0.18)),
            (Ye += Ue * (0.12 + ce * 0.55 + ge * 0.25)),
            (Ye += Ue * Ce * 0.1),
            (Ye += (Math.random() * 2 - 1) * ce * 0.035));
          const Ve = F(Be / Math.max(1, Y - 1));
          l[Ie] += Ye * Ve * U * 0.78;
        }
        continue;
      }
      const te = q * (1.25 + j * 0.8 + V * 0.45),
        X = q * (1.98 + N * 0.7),
        Q = 0.1 + W * 0.28 + V * 0.08,
        ne = Math.max(0, Math.min(1, N * 0.7 + (1 - G) * 0.22)),
        ee = Math.max(0, Math.min(1, 0.4 + j * 0.85)),
        ie = Math.max(0, Math.min(1, 0.15 + G * 0.3 + V * 0.22)),
        de = Math.max(0, Math.min(1, 0.04 + N * 0.22)),
        oe = Math.max(0, Math.min(1, 0.12 + W * 0.45));
      for (let ue = 0; ue < Y; ue++) {
        const fe = Z + ue;
        if (fe >= i) break;
        const he = ue / o,
          re = F(ue / Math.max(1, Y - 1)),
          le = Math.sin(2 * Math.PI * q * he * (0.5 + V * 0.4)),
          Ae = Math.sin(2 * Math.PI * q * he + le * Q),
          ce = lx(2 * Math.PI * te * he),
          ge = Math.sin(2 * Math.PI * X * he + Math.sin(2 * Math.PI * q * he) * 0.18),
          Ce =
            sx(2 * Math.PI * q * (1.5 + W * 1.25) * he) *
            Math.exp(-ue / Math.max(8, Y * (0.12 + W * 0.18))),
          Re = (Math.random() * 2 - 1) * ne;
        let se = Ae * ee;
        ((se += ce * ie),
          (se += ge * de),
          (se += Ce * oe),
          (se += Re * 0.18),
          (l[fe] += se * re * U * 0.38));
      }
    }
    return e0(s);
  }
  blendBodyBuffers(/** @type {AudioBuffer} */ t, /** @type {AudioBuffer} */ n, /** @type {number} */ r) {
    const a = Math.max(0, Math.min(1, r)),
      /** @type {AudioContext} */ o = this.getContext(),
      i = t.sampleRate,
      s = Math.min(t.length, n.length),
      /** @type {AudioBuffer} */ l = o.createBuffer(1, s, i),
      c = l.getChannelData(0),
      d = t.getChannelData(0),
      p = n.getChannelData(0);
    for (let f = 0; f < s; f++) c[f] = d[f] * (1 - a) + p[f] * a;
    return e0(l);
  }
  renderFromMediatedAudioBodyToBuffer(t, n) {
    const r = n.sourceAsset ?? null,
      a = n.loopDurationSec;
    switch (t.state.origin) {
      case "form_first":
        return this.renderFormFirstBodyToBuffer(t, a, n.donorSourceAsset ?? null);
      case "hybrid": {
        const o = this.renderFormFirstBodyToBuffer(t, a, n.donorSourceAsset ?? null);
        if (!r) return o;
        const i = this.renderSourceFirstBodyToBuffer(t, r, a);
        return this.blendBodyBuffers(i, o, 0.35);
      }
      case "source_first":
      default:
        if (!r)
          throw new Error(
            "renderFromMediatedAudioBodyToBuffer requires sourceAsset for source-first body rendering"
          );
        return this.renderSourceFirstBodyToBuffer(t, r, a);
    }
  }
  renderCarrierDonorV2PreviewToBuffer(t, n, r, a, /** @type {import('../../ts/runtime/carrierBodyProfiles').TransferProfileResult} */ o) {
    const /** @type {AudioContext} */ i = this.getContext(),
      s = i.sampleRate,
      l = Math.max(1, Math.round(Math.max(0.05, a) * s)),
      /** @type {AudioBuffer} */ c = i.createBuffer(1, l, s),
      d = c.getChannelData(0),
      p = Math.max(1, t.width || 1),
      f = Math.max(1, t.height || 1),
      b = l / Math.max(1, p),
      g = new Map(r.cells.map((j) => [j.id, j])),
      y = new Map(n.map((j) => [j.carrierAnchorId, j])),
      x = { tonal: 1.7, cluster: 1.4, noise: 1.1, transient: 0.76 },
      A = o.detail,
      M = Math.max(
        0.05,
        Math.min(
          1,
          A.resonanceLoad * 0.32 +
            A.residualLoad * 0.24 +
            A.transientLoad * 0.2 +
            A.microModulationLoad * 0.12 +
            0.12
        )
      ),
      v = Math.max(
        6,
        Math.min(
          20,
          Math.round(6 + A.verticalFidelity * 4 + A.polyAnchorBlend * 5 + A.resonanceLoad * 2)
        )
      ),
      w = Math.max(4, Math.min(7, Math.round(4 + A.zoneCoupling * 2 + A.resonanceLoad * 2))),
      R = (/** @type {number} */ j) => (Number.isFinite(j) ? Math.max(0, Math.min(1, j)) : 0),
      k = (j) => {
        const N = j.reduce((W, V) => W + Math.max(0, V), 0);
        return N <= 1e-9 ? j.map(() => 0) : j.map((W) => Math.max(0, W) / N);
      },
      I = (j) => {
        if (!j || !j.length) return [];
        let N = 0;
        for (let W = 0; W < j.length; W += 1) N += Math.max(0, j[W] ?? 0);
        return N <= 1e-9 ? Array.from(j, () => 0) : Array.from(j, (W) => Math.max(0, W) / N);
      },
      E = [
        { label: "1/1", ratio: 1, numerator: 1, denominator: 1, complexity: 0.08 },
        { label: "16/15", ratio: 16 / 15, numerator: 16, denominator: 15, complexity: 0.44 },
        { label: "10/9", ratio: 10 / 9, numerator: 10, denominator: 9, complexity: 0.38 },
        { label: "9/8", ratio: 9 / 8, numerator: 9, denominator: 8, complexity: 0.32 },
        { label: "8/7", ratio: 8 / 7, numerator: 8, denominator: 7, complexity: 0.48 },
        { label: "7/6", ratio: 7 / 6, numerator: 7, denominator: 6, complexity: 0.4 },
        { label: "6/5", ratio: 6 / 5, numerator: 6, denominator: 5, complexity: 0.28 },
        { label: "5/4", ratio: 5 / 4, numerator: 5, denominator: 4, complexity: 0.22 },
        { label: "9/7", ratio: 9 / 7, numerator: 9, denominator: 7, complexity: 0.52 },
        { label: "4/3", ratio: 4 / 3, numerator: 4, denominator: 3, complexity: 0.18 },
        { label: "11/8", ratio: 11 / 8, numerator: 11, denominator: 8, complexity: 0.58 },
        { label: "7/5", ratio: 7 / 5, numerator: 7, denominator: 5, complexity: 0.5 },
        { label: "10/7", ratio: 10 / 7, numerator: 10, denominator: 7, complexity: 0.56 },
        { label: "3/2", ratio: 3 / 2, numerator: 3, denominator: 2, complexity: 0.14 },
        { label: "14/9", ratio: 14 / 9, numerator: 14, denominator: 9, complexity: 0.54 },
        { label: "8/5", ratio: 8 / 5, numerator: 8, denominator: 5, complexity: 0.24 },
        { label: "5/3", ratio: 5 / 3, numerator: 5, denominator: 3, complexity: 0.26 },
        { label: "12/7", ratio: 12 / 7, numerator: 12, denominator: 7, complexity: 0.5 },
        { label: "7/4", ratio: 7 / 4, numerator: 7, denominator: 4, complexity: 0.42 },
        { label: "9/5", ratio: 9 / 5, numerator: 9, denominator: 5, complexity: 0.46 },
        { label: "15/8", ratio: 15 / 8, numerator: 15, denominator: 8, complexity: 0.36 },
        { label: "2/1", ratio: 2, numerator: 2, denominator: 1, complexity: 0.1 }
      ],
      F = (/** @type {number} */ j, /** @type {number} */ N) => 1200 * Math.log2(Math.max(1e-9, j) / Math.max(1e-9, N)),
      L = (/** @type {number} */ j, N) => {
        if (!Number.isFinite(j) || !Number.isFinite(N) || j <= 0 || N <= 0) return null;
        const W = Math.min(j, N),
          V = Math.max(j, N);
        if (W <= 1e-6) return null;
        let H = V / W,
          q = 1;
        for (; H > 2.0001;) ((H /= 2), (q *= 2));
        for (; H < 0.9999;) ((H *= 2), (q /= 2));
        let K = null;
        for (const Y of E) {
          const J = F(H, Y.ratio),
            Z = Math.abs(J),
            te = 15 + Y.complexity * 12;
          if (Z > te) continue;
          const X = Math.pow(Math.max(0, 1 - Z / te), 1.6) * (1 - Y.complexity * 0.18);
          (!K || X > K.score) &&
            (K = { interval: Y, score: X, centsError: J, foldedRatio: H, octaveFactor: q });
        }
        return K && K.score > 0.08 ? K : null;
      },
      B = (/** @type {number} */ j, N, /** @type {number} */ W) => {
        const V = [],
          U =
            N.regime === "tonal"
              ? 1
              : N.regime === "cluster"
                ? 0.78
                : N.regime === "transient"
                  ? 0.38
                  : 0.26,
          H =
            Math.max(0, N.energy) *
            U *
            (0.055 + A.resonanceLoad * 0.035 + A.anchorFocus * 0.025 + W * 0.04);
        if (H <= 0.004) return V;
        const q = [
          { ratio: 2, weight: 0.42 },
          { ratio: 3, weight: 0.31 },
          { ratio: 4, weight: 0.24 },
          { ratio: 5, weight: 0.21 },
          { ratio: 6, weight: 0.15 },
          { ratio: 7, weight: 0.14 },
          { ratio: 8, weight: 0.1 },
          { ratio: 9, weight: 0.08 },
          { ratio: 11, weight: 0.055 },
          { ratio: 13, weight: 0.043 }
        ];
        for (const K of q) {
          const Y = j * K.ratio;
          Y < 28 ||
            Y > 16e3 ||
            V.push({
              freq: Y,
              gain: H * K.weight * (1 + W * 0.32),
              brightness: R(Math.log2(K.ratio) / 4)
            });
        }
        return V;
      },
      O = (j, N) => {
        const W = [],
          V = [];
        let U = 0;
        const H = Math.max(1e-6, j.centerHz),
          q = N.filter((K) => K.id !== j.id && K.energy > 0.015 && K.centerHz > 12)
            .sort(
              (K, Y) => Math.abs(Math.log2(K.centerHz / H)) - Math.abs(Math.log2(Y.centerHz / H))
            )
            .slice(0, 5);
        for (const K of q) {
          const Y = L(H, K.centerHz);
          if (!Y) continue;
          const J = Math.min(H, K.centerHz),
            Z = Math.max(H, K.centerHz),
            te = 0.82 + Y.interval.complexity * 0.34,
            X = R(
              Math.sqrt(Math.max(0, j.energy) * Math.max(0, K.energy)) *
                Y.score *
                (0.62 + A.polyAnchorBlend * 0.28 + A.zoneCoupling * 0.18)
            );
          if (X <= 0.025) continue;
          U += X * te;
          const Q = X * 0.23;
          W.push({ freq: K.centerHz, gain: Q, brightness: R(Math.log2(Math.max(1, Z / J)) / 2) });
          const ne = J * Y.interval.numerator * Math.max(1, Math.round(Y.octaveFactor));
          ne >= 28 &&
            ne <= 16e3 &&
            W.push({
              freq: ne,
              gain: X * 0.18 * te,
              brightness: R(Math.log2(Math.max(1, ne / J)) / 5)
            });
          const ee = Math.max(1, Math.round(Y.octaveFactor)),
            ie =
              ((J * (Y.interval.numerator + Y.interval.denominator)) / Y.interval.denominator) * ee;
          ie >= 28 &&
            ie <= 16e3 &&
            W.push({
              freq: ie,
              gain: X * 0.12 * (0.72 + Y.interval.complexity * 0.4),
              brightness: R(Y.interval.complexity + 0.22)
            });
          const de = Z - J;
          de >= 28 &&
            de <= 6e3 &&
            V.push({ freq: de, gain: X * 0.22, width: 0.28 + Y.interval.complexity * 0.18 });
          const oe = Z + J;
          oe >= 50 &&
            oe <= 16e3 &&
            V.push({ freq: oe, gain: X * 0.13 * te, width: 0.16 + Y.interval.complexity * 0.12 });
        }
        return { ordered: W, resonance: V, relationEnergy: R(U) };
      },
      T = (j) => {
        const N = j.leakAuditModel?.meanOverallLeakRisk,
          W = j.leakAuditModel?.meanRecommendedSuppression ?? 0,
          V =
            j.sequenceRecoverability * (0.28 + A.sequenceDecoupling * 0.34) +
            j.prosodicTrace * (0.24 + A.prosodySuppression * 0.42) +
            j.cellEntanglement * (0.18 + A.cellDisentanglement * 0.26) +
            j.sequenceRecoverability * A.orderednessPenalty * 0.12;
        return R(Math.max(N ?? 0, V * 0.85, W * 0.92));
      },
      _ = (j, /** @type {number} */ N, /** @type {number} */ W, V) => {
        const U = I(j.orderedModel?.meanPartialWeights ?? null),
          H = U.length ? U : I(j.meanRelativeSpectralEnvelope),
          q = j.orderedModel?.meanOddEvenBalance ?? 0,
          K = j.orderedModel?.meanInharmonicSpread ?? 0.18,
          Y = j.orderedModel?.meanOrderedness ?? 0.24,
          J = j.orderedModel?.meanSpectralSlope ?? -0.65,
          Z = [];
        for (let te = 0; te < Math.min(v, H.length); te += 1) {
          const X = te + 1;
          let Q = H[te] ?? 0;
          if (Q <= 0.003) continue;
          const ee = X % 2 === 1 ? 1 + Math.max(0, q) * 0.42 : 1 + Math.max(0, -q) * 0.42,
            ie = Math.exp(Math.min(0, J) * te * 0.06),
            de = 1 + K * A.inharmonicFreedom * (0.012 * X),
            oe = 1 + (X - 1) * 0.0015 * A.microModulationLoad,
            ue = Math.max(24, Math.min(16e3, N * X * de * oe)),
            fe = Q * ee * ie * V * (0.18 + Y * 0.48 + W * 0.24 + M * 0.32);
          Z.push({ freq: ue, gain: fe, brightness: R(X / Math.max(1, H.length - 1)) });
        }
        return (Z.sort((te, X) => X.gain - te.gain), Z.slice(0, v));
      },
      G = (j, /** @type {number} */ N, /** @type {number} */ W, V) => {
        const U = j.resonanceModel?.meanPeakCenters ?? null,
          H = I(j.resonanceModel?.meanPeakWeights ?? null),
          q = j.resonanceModel?.meanPeakWidths ?? null,
          K = j.resonanceModel?.meanBodyCentroid ?? 0.5,
          Y = j.resonanceModel?.meanResonanceSharpness ?? 0.25,
          J = j.resonanceModel?.meanResonanceStrength ?? 0.18,
          Z = [];
        if (!U || !U.length) return Z;
        for (let te = 0; te < Math.min(w, U.length); te += 1) {
          const X = U[te] ?? 0.5,
            Q = q?.[te] ?? 0.2,
            ne = H[te] ?? 0;
          if (ne <= 0.002) continue;
          const ee = (X - K) * (1.1 + A.bandwidthSpread * 1.25),
            ie = Math.max(0.35, Math.min(5.5, 2 ** ee)),
            de = Math.max(24, Math.min(16e3, N * ie)),
            oe = ne * V * (0.12 + J * 0.48 + Y * 0.2 + W * 0.1 + A.resonanceLoad * 0.34);
          Z.push({ freq: de, gain: oe, width: Q });
        }
        return (Z.sort((te, X) => X.gain - te.gain), Z.slice(0, w));
      };
    for (let j = 0; j < p; j += 1) {
      const N = t.anchorsByTime[j] ?? [];
      if (!N.length) continue;
      const W = Math.round((j + 0.5) * b);
      for (const V of N) {
        const U = y.get(V.id);
        if (!U) continue;
        const H = U.donorCellIds
          .map((Te, rt) => {
            const lt = g.get(Te),
              ut = U.weights[rt] ?? 0;
            return lt ? { cell: lt, weight: ut } : null;
          })
          .filter((Te) => !!Te && Te.weight > 0.001);
        if (!H.length) continue;
        const q = (b / s) * x[V.regime] + Math.max(0, V.bandwidthBins * 0.0014),
          K = Math.max(96, Math.min(Math.round(q * s), Math.round(b * 5.2))),
          Y = Math.max(0, W - Math.floor(K / 2)),
          J = Math.max(26, Math.min(14e3, V.centerHz)),
          Z = [],
          te = [],
          X = O(V, N);
        (Z.push(...X.ordered), te.push(...X.resonance));
        let Q = 0,
          ne = 0,
          ee = 0,
          ie = 0.5,
          de = 0,
          oe = 0,
          ue = 0.5,
          fe = 0.5,
          he = 0,
          re = 0,
          le = 0;
        for (const { cell: Te, weight: rt } of H) {
          const lt = T(Te),
            ut = Math.max(0.05, 1 - lt);
          ((le += ut * rt),
            (re += (Te.orderedModel?.meanOrderedness ?? 0) * rt * ut),
            (Q += (Te.resonanceModel?.meanBodyCentroid ?? 0.5) * rt),
            (ne += (Te.resonanceModel?.meanResonanceSharpness ?? 0.25) * rt),
            (ee += (Te.residualModel?.meanResidualStrength ?? 0.12) * rt * ut),
            (ie += ((Te.residualModel?.meanNoiseColorCentroid ?? 0.5) - 0.5) * rt),
            (de += (Te.transientModel?.meanTransientStrength ?? 0.08) * rt * ut),
            (oe += (Te.transientModel?.meanOnsetSharpness ?? 0.2) * rt),
            (ue += ((Te.transientModel?.meanOnsetSpread ?? 0.5) - 0.5) * rt),
            (fe += ((Te.transientModel?.meanDecayTightness ?? 0.5) - 0.5) * rt),
            (he += (Te.meanModulationProfile[1] ?? 0.08) * rt * ut),
            Z.push(..._(Te, J, ut, rt)),
            te.push(...G(Te, J, ut, rt)));
        }
        (Z.push(...B(J, V, X.relationEnergy)),
          Z.length || Z.push({ freq: J, gain: 1, brightness: 0.1 }),
          Z.sort((Te, rt) => rt.gain - Te.gain),
          te.sort((Te, rt) => rt.gain - Te.gain));
        const Ae = Z.slice(0, v),
          ce = te.slice(0, w),
          ge = k(Ae.map((Te) => Te.gain)),
          Ce = k(ce.map((Te) => Te.gain));
        for (let Te = 0; Te < Ae.length; Te += 1) Ae[Te].gain = ge[Te] ?? 0;
        for (let Te = 0; Te < ce.length; Te += 1) ce[Te].gain = Ce[Te] ?? 0;
        const Re = Math.max(
            0.08,
            Math.min(
              0.76,
              V.energy * (0.28 + A.anchorFocus * 0.32) +
                re * 0.32 +
                M * 0.08 +
                X.relationEnergy * 0.08
            )
          ),
          se = Math.max(
            0.04,
            Math.min(
              0.72,
              A.resonanceLoad * (0.18 + ne * 0.34 + le * 0.18) + X.relationEnergy * 0.14
            )
          ),
          xe = Math.max(0.01, Math.min(0.55, ee * (0.08 + A.residualLoad * 0.58))),
          Be = Math.max(0.01, Math.min(0.62, de * (0.1 + A.transientLoad * 0.62))),
          Ie = Math.max(
            0.01,
            Math.min(0.48, he * (0.08 + A.microModulationLoad * 0.32) + X.relationEnergy * 0.12)
          ),
          Qe = Math.max(0.04, Math.min(1, V.energy * (0.96 + A.anchorFocus * 0.86))),
          Ne = R(0.35 + Q * 0.85 + (1 - V.centerBin / Math.max(1, f - 1)) * 0.22),
          Ue = R(0.5 + ie * 0.8),
          Ye = Math.max(8, K * (0.04 + oe * 0.12 + A.transientLoad * 0.06)),
          Ve = Math.max(12, K * (0.18 + (1 - R(fe)) * 0.25 + ue * 0.08)),
          tt = Ae.map((Te, rt) => ((j * 0.173 + rt * 0.211) % 1) * Math.PI * 2),
          dt = ce.map((Te, rt) => ((j * 0.089 + rt * 0.157) % 1) * Math.PI * 2);
        let gt = 0,
          Ge = 0;
        for (let Te = 0; Te < K; Te += 1) {
          const rt = Y + Te;
          if (rt >= l) break;
          const lt = Te / s,
            ut = Te / Math.max(1, K - 1),
            at = 0.5 - 0.5 * Math.cos(Math.PI * 2 * ut),
            qe = Math.exp(-Te / Ye),
            mt = Math.exp(-Te / Ve);
          let It = 0;
          for (let Oe = 0; Oe < Ae.length; Oe += 1) {
            const Xe = Ae[Oe],
              it = tt[Oe],
              Ze =
                Math.sin(2 * Math.PI * (0.7 + Oe * 0.29) * lt + it) *
                Ie *
                (0.08 + Xe.brightness * 0.12),
              st = {
                sine: 1,
                sawtooth: 0.08 + Xe.brightness * 0.42 + A.resonanceLoad * 0.18,
                square: 0.02 + Be * 0.12,
                triangle: 0.28 + Re * 0.26
              };
            It += L0(2 * Math.PI * Xe.freq * lt + it + Ze, st) * Xe.gain;
          }
          let Ct = 0;
          for (let Oe = 0; Oe < ce.length; Oe += 1) {
            const Xe = ce[Oe],
              it = dt[Oe],
              Ze = Math.max(0.04, Xe.width),
              st = 1 - Ze * (0.08 + A.bandwidthSpread * 0.1),
              ht = 1 + Ze * (0.08 + A.bandwidthSpread * 0.1);
            ((Ct += Math.sin(2 * Math.PI * Xe.freq * st * lt + it) * Xe.gain * 0.62),
              (Ct += lx(2 * Math.PI * Xe.freq * ht * lt + it * 0.73) * Xe.gain * 0.38));
          }
          const St = Math.random() * 2 - 1;
          gt += (St - gt) * (0.02 + Ue * 0.16);
          const At = St - gt;
          Ge += (At - Ge) * (0.08 + (1 - Ue) * 0.22);
          const Et = gt * (1 - Ue) + Ge * Ue,
            Se =
              sx(2 * Math.PI * J * (1.3 + A.transientLoad * 1.4) * lt) *
              qe *
              (0.45 + oe * 0.35 + ue * 0.12),
            be = Math.sin(2 * Math.PI * J * (1.95 + Ne * 0.7) * lt) * Ie * mt;
          let ve = 0;
          ((ve += It * Re), (ve += Ct * se), (ve += Et * xe * 0.42), (ve += Se * Be), (ve += be));
          const Je = 0.34 + A.bandwidthSpread * 0.16 + A.zoneCoupling * 0.06;
          d[rt] += ve * at * Qe * Je;
        }
      }
    }
    return e0(c);
  }
  async renderDonorBodyToBuffer(/** @type {Xen.SpectralGrid} */ t, /** @type {import('../../ts/forge/forgeState').ForgeSource | null} */ n, /** @type {number} */ r, a = () => !1, /** @type {import('../../ts/forge/forgeState').ForgeFigure | undefined | null} */ o, i, workbench) {
    const /** @type {AudioContext} */ s = this.getContext();
    i?.(0.02);
    const l = o ?? (await kE(n));
    if ((i?.(0.06), a())) throw new DOMException("Donor preview cancelled.", "AbortError");
    const d = __ForgeF33.buildCarrierSupportPlan(t, r);
    if ((d.droppedAnchorCount ?? 0) > 0)
      throw new Error(
        "Carrier projection dropped spectral components; render aborted instead of silently compressing."
      );
    const progress = (b) => i?.(0.08 + b * 0.92);
    if (i?.__forgeF321RenderKey)
      Object.defineProperty(progress, "__forgeF321RenderKey", { value: i.__forgeF321RenderKey });
    i?.(0.08);
    const p = await CU(d, l, s.sampleRate, r, a, progress, workbench),
      /** @type {AudioBuffer} */ f = s.createBuffer(1, p.length, s.sampleRate);
    return (f.getChannelData(0).set(p), i?.(1), f);
  }
  async renderDonorProofToBuffer(/** @type {Xen.SourceAsset} */ t, /** @type {import('../../ts/forge/forgeState').ForgeFigure} */ n, /** @type {string} */ r, a = () => !1, o) {
    const i = n.bodyV3;
    if (!i) throw new Error("Donor sound body missing. Please extract the timbre again.");
    const /** @type {AudioContext} */ s = this.getContext();
    if ((o?.(0.02), r === "original")) {
      const d =
          i.sourceChannelIndex === 1 && t.rightSamples?.length
            ? t.rightSamples
            : t.leftSamples?.length
              ? t.leftSamples
              : t.monoSamples,
        p = Math.round(
          (t.importStartSec +
            (__F341Workbench.getConfig().params.materialPilot ? 0 : i.eventStartSec)) *
            t.sampleRate
        ),
        f = Math.max(
          1,
          Math.min(
            d.length - p,
            Math.round(
              (__F341Workbench.getConfig().params.materialPilot
                ? t.importDurationSec
                : i.eventDurationSec) * t.sampleRate
            )
          )
        ),
        /** @type {AudioBuffer} */ b = s.createBuffer(
          1,
          Math.max(1, Math.round((f / t.sampleRate) * s.sampleRate)),
          s.sampleRate
        ),
        g = b.getChannelData(0);
      for (let y = 0; y < g.length; y++) {
        const x = (y * t.sampleRate) / s.sampleRate,
          A = Math.floor(x),
          M = x - A,
          v = d[p + A] ?? 0,
          w = d[Math.min(d.length - 1, p + A + 1)] ?? v;
        g[y] = v + (w - v) * M;
      }
      return (o?.(1), b);
    }
    const l = await wU(n, s.sampleRate, r === "transposed" ? 2 ** (7 / 12) : 1, a, (d) =>
        o?.(0.04 + d * 0.96)
      ),
      /** @type {AudioBuffer} */ c = s.createBuffer(1, l.length, s.sampleRate);
    return (c.getChannelData(0).set(l), o?.(1), c);
  }
}
