/**
 * Material Forge — Carrier/Donor V2 Timbre Tensor, Leak Audit & Binding Analysis
 *
 * Part of the js-019-xen-room-lab IIFE. Owns:
 *   1. Shared Numeric & Spectral Vector Primitives (`rz`, `UE`, `p$`, `xVe`, `mVe`, `pVe`, `TVe`, `MVe`):
 *      Unified single-definition math helpers (eliminating 12 copy-pasted duplicates from
 *      previously bundled sub-analyzers).
 *   2. Donor Spectral Anchor Extraction (`vVe`):
 *      Triangular vertical smoothing, prominent peak detection, half-maximum bandwidth,
 *      regime classification (transient/cluster/noise/tonal), and register bucketing.
 *   3. Five-Axis Timbre Tensor Analyzers:
 *      - Orderedness & partial slope (`PVe` / `IVe`)
 *      - Formant body resonance peaks (`OVe` / `_Ve`)
 *      - Residual noise flatness & color centroid (`WVe` / `qVe`)
 *      - Transient onset sharpness & decay tightness (`eWe` / `tWe`)
 *      - Donor leakage risk audit (`lWe` / `cWe`)
 *   4. Carrier-to-Donor V2 Material Allocation & Export Pipeline (`IWe`, `EWe`, `kWe`, `PWe`):
 *      Builds carrier skeleton -> gestalt field -> donor tensor -> atlas -> binding ->
 *      material allocation, plus validation/WAV/Material-Track handoff.
 *   5. Forge Canvas Keyboard Shortcut Binding (`FWe`) & Spectral Buffer Clone (`LWe`).
 */

/* ============================================================================
 * 1. Shared Math & Spectral Vector Primitives (Deduplicated)
 * ========================================================================== */

function cVe(/** @type {Xen.Props<'spectralData' | 'waveformMix'>} */ e) {
  return {
    id: "melodic-loop-raw-sample-send",
    label: "Save as Sample",
    acceptsRawLoop: !0,
    acceptsAnalysisMeta: !0,
    acceptsSpectralProjection: !1,
    async commitLoop(t) {
      await eHe({
        payload: t,
        spectralData: e.spectralData,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        sourceView: e.sourceView,
        activeWorkspace: e.activeWorkspace,
        destructiveProfile: e.destructiveProfile,
        warpProfile: e.warpProfile,
      });
    },
  };
}

/** Clamps `e` into `[t, n]`. */
function rz(e, t, n) {
  return Math.max(t, Math.min(n, e));
}

/** Clamps finite `e` into `[0, 1]` (non-finite -> 0). */
function UE(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
}

/** Sums all numeric entries of a typed/plain array. */
function p$(/** @type {Float32Array} */ e) {
  let t = 0;
  for (let n = 0; n < e.length; n += 1) t += e[n] ?? 0;
  return t;
}

/** Arithmetic mean of a numeric array. */
function AVe(/** @type {Float32Array} */ e) {
  return e.length ? p$(e) / e.length : 0;
}

/** L1-normalizes a non-negative vector so its elements sum to 1. */
function xVe(/** @type {Float32Array} */ e) {
  const t = p$(e);
  if (t <= 1e-9) return new Float32Array(e.length);
  const n = new Float32Array(e.length);
  for (let r = 0; r < e.length; r += 1) n[r] = (e[r] ?? 0) / t;
  return n;
}

/** Extracts column `r` (height `n`) from a row-major `t × n` spectral matrix `e`. */
function mVe(e, t, n, r) {
  const a = new Float32Array(n);
  for (let o = 0; o < n; o += 1) a[o] = e[o * t + r] ?? 0;
  return a;
}

/** Triangular 1D smoothing filter with half-width `t` bins. */
function pVe(/** @type {Float32Array} */ e, t) {
  if (t <= 0) return e.slice();
  const n = new Float32Array(e.length);
  for (let r = 0; r < e.length; r += 1) {
    let a = 0;
    let o = 0;
    for (let i = -t; i <= t; i += 1) {
      const s = r + i;
      if (s < 0 || s >= e.length) continue;
      const l = t + 1 - Math.abs(i);
      a += e[s] * l;
      o += l;
    }
    n[r] = o > 0 ? a / o : e[r];
  }
  return n;
}

/** Linearly resamples vector `e` to length `t`. */
function MVe(e, t) {
  if (!e.length || t <= 0) return new Float32Array(t);
  const n = new Float32Array(t);
  const r = e.length - 1;
  for (let a = 0; a < t; a += 1) {
    const i = (a / (t - 1)) * r;
    const s = Math.floor(i);
    const l = Math.min(r, s + 1);
    const c = i - s;
    n[a] = (e[s] ?? 0) * (1 - c) + (e[l] ?? 0) * c;
  }
  return n;
}

/** Computes the normalized energy-weighted centroid [0..1] of vector `e`. */
function FVe(/** @type {Float32Array} */ e) {
  const t = p$(e);
  if (t <= 1e-9) return 0.5;
  let n = 0;
  for (let r = 0; r < e.length; r += 1) {
    const a = e.length === 1 ? 0.5 : r / (e.length - 1);
    n += a * (e[r] ?? 0);
  }
  return UE(n / t);
}

/** Median of numeric vector `e`. */
function TVe(/** @type {Float32Array} */ e) {
  if (!e.length) return 0;
  const t = Array.from(e).sort((r, a) => r - a);
  const n = Math.floor(t.length / 2);
  return t.length % 2 === 0 ? ((t[n - 1] ?? 0) + (t[n] ?? 0)) * 0.5 : (t[n] ?? 0);
}

/** Peak-normalizes vector `e` in place to max = 1. */
function eD(/** @type {Float32Array} */ e) {
  let t = 0;
  for (let n = 0; n < e.length; n += 1) t = Math.max(t, e[n] ?? 0);
  if (t <= 1e-6) return e;
  for (let n = 0; n < e.length; n += 1) e[n] = (e[n] ?? 0) / t;
  return e;
}

/* ============================================================================
 * 2. Donor Spectral Anchor Extraction (`vVe`)
 * ========================================================================== */

function dVe(e) {
  if (!e.analysisCache) throw new Error("Donor analysis requires analysisCache");
  return e.analysisCache;
}

/** Measures peak bandwidth in bins at 42% of peak height (min floor 0.025). */
function hVe(/** @type {Float32Array} */ e, t, n) {
  const r = Math.max(n * 0.42, 0.025);
  let a = t;
  while (a > 0 && e[a - 1] >= r) a -= 1;
  let o = t;
  while (o < e.length - 1 && e[o + 1] >= r) o += 1;
  return Math.max(1, o - a + 1);
}

/** Finds up to `t.maxAnchorsPerFrame` local spectral maxima separated by >= `minPeakDistanceBins`. */
function fVe(/** @type {Float32Array} */ e, t) {
  const n = [];
  for (let a = 1; a < e.length - 1; a += 1) {
    const o = e[a] ?? 0;
    if (o < t.minPeakAmplitude || o < (e[a - 1] ?? 0) || o < (e[a + 1] ?? 0)) continue;
    n.push({ y: a, value: o });
  }
  n.sort((a, o) => o.value - a.value);
  const r = [];
  for (const a of n) {
    if (!r.some((o) => Math.abs(o - a.y) < t.minPeakDistanceBins)) {
      r.push(a.y);
      if (r.length >= t.maxAnchorsPerFrame) break;
    }
  }
  r.sort((a, o) => a - o);
  return r;
}

/** Computes peak prominence above the 8-neighbor local floor (±4 bins). */
function gVe(/** @type {Float32Array} */ e, t, n) {
  let r = 0;
  let a = 0;
  for (let i = -4; i <= 4; i += 1) {
    if (i === 0) continue;
    const s = t + i;
    if (s < 0 || s >= e.length) continue;
    r += e[s] ?? 0;
    a += 1;
  }
  const o = a > 0 ? r / a : 0;
  return Math.max(0, n - o);
}

/** @returns {import('../ts/forge/donorTimbreAtlas').AnchorRegime} */
function bVe(e, t, n, r) {
  if (r > 0.2 && e > 0.12) return "transient";
  if (n >= 12 || (n >= 7 && e > 0.16)) return "cluster";
  if (t < 0.03 || e < 0.11) return "noise";
  return "tonal";
}

/** @returns {import('../ts/forge/donorTimbreAtlas').DonorPhase} */
function yVe(e, t) {
  const n = e[t] ?? 0;
  const r = t > 0 ? (e[t - 1] ?? 0) : n;
  const a = t < e.length - 1 ? (e[t + 1] ?? 0) : n;
  if (n > 0.56 || (n > 0.34 && n >= r && n >= a)) return "attack";
  if (t > 2 && n < r * 0.72 && n < 0.16) return "release";
  return "sustain";
}

/** @returns {import('../ts/forge/donorTimbreAtlas').DonorRegister} */
function SVe(e) {
  return e < 220 ? "low" : e < 1760 ? "mid" : "high";
}

/** Extracts all time-frequency donor anchors from an analyzed donor asset. */
/** @returns {import('../ts/forge/carrierBinding').DonorAnchor[]} */
function vVe(e, t) {
  const n = { ...uVe };
  const r = dVe(e);
  const { width: a, height: o, data: i, transientEnvelope: s } = r;
  const l = [];
  for (let d = 0; d < a; d += 1) {
    l.push(pVe(mVe(i, a, o, d), n.verticalSmoothingRadius));
  }

  const /** @type {import('../ts/forge/carrierBinding').DonorAnchor[]} */ c = [];
  for (let d = 0; d < a; d += 1) {
    const p = l[d];
    const f = fVe(p, n);
    for (let b = 0; b < f.length; b += 1) {
      const g = f[b] ?? 0;
      const y = p[g] ?? 0;
      const x = hVe(p, g, y);
      const A = gVe(p, g, y);
      const M = s[d] ?? 0;
      const v = bVe(y, A, x, M);
      const w = B0(g, o);
      const R = Math.ceil(x * 0.5);
      c.push({
        id: `donor-anchor-${d}-${b}-${g}`,
        frameIndex: d,
        centerBin: g,
        centerHz: w,
        bandwidthBins: x,
        bandwidthHz: Math.abs(B0(rz(g + R, 0, o - 1), o) - B0(rz(g - R, 0, o - 1), o)),
        energy: y,
        regime: v,
        phase: yVe(s, d),
        register: SVe(w),
      });
    }
  }
  return c;
}

/* ============================================================================
 * 3. Five-Axis Timbre Tensor Analyzers
 *    (Orderedness, Resonance, Residual Noise, Transient, Leak Audit)
 * ========================================================================== */

/** Linear regression slope of log-amplitude across partial index (spectral rolloff). */
function wVe(/** @type {Float32Array} */ e) {
  if (e.length < 2) return 0;
  let t = 0;
  let n = 0;
  let r = 0;
  let a = 0;
  let o = 0;
  for (let s = 0; s < e.length; s += 1) {
    const l = s;
    const c = Math.log(Math.max(1e-8, e[s] ?? 0));
    t += l;
    n += c;
    r += l * l;
    a += l * c;
    o += 1;
  }
  const i = o * r - t * t;
  return Math.abs(i) < 1e-9 ? 0 : (o * a - t * n) / i;
}

/** Normalized contrast between odd-indexed and even-indexed partial energies [-1..1]. */
function RVe(/** @type {Float32Array} */ e) {
  let t = 0;
  let n = 0;
  for (let a = 0; a < e.length; a += 1) {
    if (a % 2 === 0) n += e[a] ?? 0;
    else t += e[a] ?? 0;
  }
  const r = t + n;
  return r <= 1e-9 ? 0 : (t - n) / r;
}

/** Measures harmonic peak concentration vs. bin-to-bin jitter (`orderedness`). */
function CVe(/** @type {Float32Array} */ e) {
  if (!e.length) return 0;
  const t = AVe(e);
  let n = 0;
  let r = 0;
  for (let s = 0; s < e.length; s += 1) {
    const l = e[s] ?? 0;
    if (l >= t) n += l;
    else r += l;
  }
  const a = n > 0 ? (n - r) / (n + r + 1e-9) : 0;
  let o = 0;
  for (let s = 1; s < e.length; s += 1) o += Math.abs((e[s] ?? 0) - (e[s - 1] ?? 0));
  const i = UE(o / Math.max(1e-9, e.length - 1));
  return UE(a * (1 - 0.35 * i));
}

/** Mean second-difference curvature of partial envelope (`inharmonicSpread`). */
function kVe(/** @type {Float32Array} */ e) {
  if (e.length < 3) return 0;
  let t = 0;
  for (let n = 1; n < e.length - 1; n += 1) {
    const r = e[n - 1] ?? 0;
    const a = e[n] ?? 0;
    const o = e[n + 1] ?? 0;
    t += Math.abs((r + o) * 0.5 - a);
  }
  return UE(t / (e.length - 2));
}

function PVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  const t = xVe(MVe(e.relativeSpectralEnvelope, nP));
  const n = new Float32Array(nP);
  for (let r = 0; r < nP; r += 1) n[r] = r + 1;
  return {
    atomId: e.id,
    anchorId: e.anchorId,
    register: e.register,
    phase: e.phase,
    regime: e.regime,
    orderedness: CVe(t),
    partialBins: n,
    partialWeights: t,
    spectralSlope: wVe(t),
    oddEvenBalance: RVe(t),
    inharmonicSpread: kVe(t),
  };
}

function IVe(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return e.atoms.map(PVe);
}

/** Extracts top `fy` formant resonance peaks above the envelope median. */
function LVe(/** @type {Float32Array} */ e) {
  const t = TVe(e);
  const n = [];
  for (let r = 0; r < e.length; r += 1) {
    const a = r > 0 ? (e[r - 1] ?? e[r] ?? 0) : (e[r] ?? 0);
    const o = e[r] ?? 0;
    const i = r < e.length - 1 ? (e[r + 1] ?? o) : o;
    if (o < a || o < i || o <= t) continue;
    const s = Math.max(0, o - t);
    const l = t + s * 0.5;
    let c = r;
    while (c > 0 && (e[c - 1] ?? 0) >= l) c -= 1;
    let d = r;
    while (d < e.length - 1 && (e[d + 1] ?? 0) >= l) d += 1;
    n.push({ index: r, prominence: s, width: Math.max(1, d - c + 1) });
  }
  n.sort((r, a) => a.prominence - r.prominence);
  return n.slice(0, fy);
}

function BVe(/** @type {Float32Array} */ e, t) {
  if (!e.length || !t.length) return 0;
  const n = t.reduce((a, o) => a + o.prominence, 0);
  const r = p$(e);
  return r <= 1e-9 ? 0 : UE((n / r) * 1.8);
}

function DVe(e) {
  if (!e.length) return 0;
  let t = 0;
  let n = 0;
  for (const r of e) {
    const a = 1 / Math.max(1, r.width);
    t += a * r.prominence;
    n += r.prominence;
  }
  return n <= 1e-9 ? 0 : UE((t / n) * 4);
}

function NVe(e) {
  const t = new Float32Array(fy);
  const n = new Float32Array(fy);
  const r = new Float32Array(fy);
  for (let a = 0; a < fy; a += 1) {
    const o = e[a];
    if (o) {
      t[a] = o.index / (KE - 1);
      n[a] = o.prominence;
      r[a] = o.width / KE;
    }
  }
  return { centers: t, weights: xVe(n), widths: r };
}

function OVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  const t = xVe(MVe(e.formantEnvelope.length ? e.formantEnvelope : e.relativeSpectralEnvelope, KE));
  const n = LVe(t);
  const r = NVe(n);
  return {
    atomId: e.id,
    anchorId: e.anchorId,
    register: e.register,
    phase: e.phase,
    regime: e.regime,
    resonanceStrength: BVe(t, n),
    bodyCentroid: FVe(t),
    resonanceSharpness: DVe(n),
    resonanceProfile: t,
    peakCenters: r.centers,
    peakWeights: r.weights,
    peakWidths: r.widths,
  };
}

function _Ve(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return e.atoms.map(OVe);
}

/** Spectral flatness (geometric mean / arithmetic mean) of residual noise bands. */
function GVe(/** @type {Float32Array} */ e) {
  if (!e.length) return 0;
  let t = 0;
  let n = 0;
  for (let r = 0; r < e.length; r += 1) {
    const a = Math.max(1e-8, e[r] ?? 0);
    t += Math.log(a);
    n += a;
  }
  t = Math.exp(t / e.length);
  n /= e.length;
  return n <= 1e-9 ? 0 : UE(t / n);
}

function VVe(/** @type {Float32Array} */ e, t) {
  if (!e.length) return 0;
  const n = TVe(e);
  let r = 0;
  for (let o = 0; o < e.length; o += 1) {
    if ((e[o] ?? 0) > n * 1.12) r += 1;
  }
  const a = r / e.length;
  return UE(t * 0.62 + a * 0.38);
}

function WVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  const t = xVe(e.residualBands);
  const n = GVe(t);
  return {
    atomId: e.id,
    anchorId: e.anchorId,
    register: e.register,
    phase: e.phase,
    regime: e.regime,
    residualStrength: VVe(t, n),
    noiseColorCentroid: FVe(t),
    residualFlatness: n,
    residualProfile: t,
  };
}

function qVe(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return e.atoms.map(WVe);
}

function KVe(/** @type {import('../ts/forge/donorTimbreAtlas').DonorPhase} */ e) {
  switch (e) {
    case "attack":
      return 1;
    case "sustain":
      return 0.56;
    case "release":
    default:
      return 0.28;
  }
}

function $Ve(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  const t = e.modulationProfile[0] ?? e.transientValue ?? 0;
  const n = e.modulationProfile[1] ?? 0;
  const r = e.modulationProfile[2] ?? e.quality ?? 0;
  const a = e.modulationProfile[3] ?? 0;
  return xVe(new Float32Array([Math.max(0, t), Math.max(0, 1 - a), Math.max(0, n), Math.max(0, r)]));
}

function XVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e, /** @type {Float32Array} */ t) {
  const n = e.modulationProfile[0] ?? e.transientValue ?? 0;
  const r = t[1] ?? 0;
  const a = t[3] ?? 0;
  return UE(n * 0.54 + KVe(e.phase) * 0.24 + r * 0.12 + a * 0.1);
}

function YVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e, /** @type {Float32Array} */ t) {
  const n = e.modulationProfile[0] ?? e.transientValue ?? 0;
  const r = t[1] ?? 0;
  const a = e.phase === "attack" ? 1 : e.phase === "sustain" ? 0.55 : 0.25;
  return UE(n * 0.58 + r * 0.24 + a * 0.18);
}

function JVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e, /** @type {Float32Array} */ t) {
  const n = t[2] ?? 0;
  const r = e.modulationProfile[0] ?? e.transientValue ?? 0;
  return UE(n * (0.7 + r * 0.3));
}

function ZVe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e, /** @type {Float32Array} */ t) {
  const n = t[3] ?? 0;
  const r = t[1] ?? 0;
  const a = e.phase === "release" ? 0.42 : e.phase === "sustain" ? 0.68 : 0.84;
  return UE(a * (0.48 + n * 0.34 + r * 0.18));
}

function eWe(/** @type {import('../ts/forge/carrierBinding').MeasuredAtom} */ e) {
  const t = $Ve(e);
  return {
    atomId: e.id,
    anchorId: e.anchorId,
    register: e.register,
    phase: e.phase,
    regime: e.regime,
    transientStrength: XVe(e, t),
    onsetSharpness: YVe(e, t),
    onsetSpread: JVe(e, t),
    decayTightness: ZVe(e, t),
    transientProfile: t,
  };
}

function tWe(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  return e.atoms.map(eWe);
}

/** Finds a frame by its atom. @template {{ atomId: string }} Frame @param {readonly Frame[] | undefined} e */
function bA(e) {
  const /** @type {Map<string, Frame>} */ t = new Map();
  for (const n of e ?? []) t.set(n.atomId, n);
  return t;
}

function nWe(/** @type {import('../ts/forge/donorTimbreAtlas').OrderedFrame | undefined} */ e, /** @type {import('../ts/forge/donorTimbreAtlas').ResonanceFrame | undefined} */ t) {
  const n = e ? e.orderedness * (0.68 + (1 - e.inharmonicSpread) * 0.32) : 0;
  const r = t ? t.resonanceStrength * (0.3 + t.resonanceSharpness * 0.35) : 0;
  return UE(n * 0.74 + r * 0.26);
}

function rWe(/** @type {import('../ts/forge/donorTimbreAtlas').TransientFrame | undefined} */ e, /** @type {import('../ts/forge/donorTimbreAtlas').OrderedFrame | undefined} */ t, /** @type {import('../ts/forge/donorTimbreAtlas').ResidualFrame | undefined} */ n) {
  const r = e ? e.transientStrength * (0.36 + e.onsetSharpness * 0.34 + (1 - e.onsetSpread) * 0.3) : 0;
  const a = t ? t.orderedness * 0.32 : 0;
  const o = n ? n.residualFlatness * 0.18 : 0;
  return UE(r * 0.62 + a * 0.38 - o * 0.22);
}

function aWe(/** @type {import('../ts/forge/donorTimbreAtlas').ResonanceFrame | undefined} */ e) {
  return e ? UE(e.resonanceStrength * (0.45 + e.resonanceSharpness * 0.55)) : 0;
}

function oWe(/** @type {import('../ts/forge/donorTimbreAtlas').TransientFrame | undefined} */ e, /** @type {import('../ts/forge/donorTimbreAtlas').ResidualFrame | undefined} */ t) {
  const n = e ? e.transientStrength * (0.42 + e.onsetSharpness * 0.28 + e.decayTightness * 0.3) : 0;
  const r = t ? t.residualStrength * (0.18 + (1 - t.residualFlatness) * 0.24) : 0;
  return UE(n * 0.78 + r * 0.22);
}

function iWe(e, t, n, r) {
  return UE(e * 0.34 + t * 0.3 + n * 0.18 + r * 0.18);
}

function sWe(e, t, n) {
  return UE(n * 0.55 + t * 0.3 + e * 0.15);
}

function lWe(/** @type {import('../ts/forge/carrierBinding').AtomMeasurements} */ e) {
  const t = bA(e.orderedFrames);
  const n = bA(e.resonanceFrames);
  const r = bA(e.residualFrames);
  const a = bA(e.transientFrames);
  return e.atoms.map((o) => {
    const i = t.get(o.id);
    const s = n.get(o.id);
    const l = r.get(o.id);
    const c = a.get(o.id);
    const d = nWe(i, s);
    const p = rWe(c, i, l);
    const f = aWe(s);
    const b = oWe(c, l);
    const g = iWe(d, p, f, b);
    const y = sWe(d, p, g);
    return {
      atomId: o.id,
      anchorId: o.anchorId,
      register: o.register,
      phase: o.phase,
      regime: o.regime,
      pitchLeakRisk: d,
      prosodicLeakRisk: p,
      resonanceLeakRisk: f,
      articulationLeakRisk: b,
      overallLeakRisk: g,
      recommendedSuppression: y,
    };
  });
}

function cWe(/** @type {import('../ts/forge/donorTimbreAtlas').LeakAuditFrame[]} */ e) {
  if (!e.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanPitchLeakRisk: 0,
      meanProsodicLeakRisk: 0,
      meanOverallLeakRisk: 0,
      highLeakRatio: 0,
      meanRecommendedSuppression: 0,
    };
  }
  const t = e.length;
  return {
    frameCount: t,
    cellCount: 0,
    meanPitchLeakRisk: e.reduce((s, l) => s + l.pitchLeakRisk, 0) / t,
    meanProsodicLeakRisk: e.reduce((s, l) => s + l.prosodicLeakRisk, 0) / t,
    meanOverallLeakRisk: e.reduce((s, l) => s + l.overallLeakRisk, 0) / t,
    highLeakRatio: e.filter((s) => s.overallLeakRisk > 0.58).length / t,
    meanRecommendedSuppression: e.reduce((s, l) => s + l.recommendedSuppression, 0) / t,
  };
}

function uWe(/** @type {import('../ts/forge/donorTimbreAtlas').OrderedFrame[]} */ e, /** @type {any[]} */ t) {
  if (!e.length && !t.length) {
    return { frameCount: 0, cellCount: 0, meanOrderedness: 0, strongOrderedRatio: 0, meanInharmonicSpread: 0 };
  }
  const n = t.length
    ? t.map((s) => ({ orderedness: s.meanOrderedness, inharmonicSpread: s.meanInharmonicSpread }))
    : e.map((s) => ({ orderedness: s.orderedness, inharmonicSpread: s.inharmonicSpread }));
  const r = Math.max(1, n.length);
  return {
    frameCount: e.length,
    cellCount: t.length,
    meanOrderedness: n.reduce((s, l) => s + l.orderedness, 0) / r,
    strongOrderedRatio: n.filter((s) => s.orderedness > 0.55).length / r,
    meanInharmonicSpread: n.reduce((s, l) => s + l.inharmonicSpread, 0) / r,
  };
}

function dWe(/** @type {import('../ts/forge/donorTimbreAtlas').ResonanceFrame[]} */ e, /** @type {any[]} */ t) {
  if (!e.length && !t.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanResonanceStrength: 0,
      strongResonanceRatio: 0,
      meanResonanceSharpness: 0,
    };
  }
  const n = t.length
    ? t.map((s) => ({ strength: s.meanResonanceStrength, sharpness: s.meanResonanceSharpness }))
    : e.map((s) => ({ strength: s.resonanceStrength, sharpness: s.resonanceSharpness }));
  const r = n.length;
  return {
    frameCount: e.length,
    cellCount: t.length,
    meanResonanceStrength: n.reduce((s, l) => s + l.strength, 0) / r,
    strongResonanceRatio: n.filter((s) => s.strength > 0.48).length / r,
    meanResonanceSharpness: n.reduce((s, l) => s + l.sharpness, 0) / r,
  };
}

function mWe(/** @type {import('../ts/forge/donorTimbreAtlas').ResidualFrame[]} */ e, /** @type {any[]} */ t) {
  if (!e.length && !t.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanResidualStrength: 0,
      strongResidualRatio: 0,
      meanResidualFlatness: 0,
      meanNoiseColorCentroid: 0,
    };
  }
  const n = t.length
    ? t.map((l) => ({
        strength: l.meanResidualStrength,
        flatness: l.meanResidualFlatness,
        centroid: l.meanNoiseColorCentroid,
      }))
    : e.map((l) => ({
        strength: l.residualStrength,
        flatness: l.residualFlatness,
        centroid: l.noiseColorCentroid,
      }));
  const r = n.length;
  return {
    frameCount: e.length,
    cellCount: t.length,
    meanResidualStrength: n.reduce((l, c) => l + c.strength, 0) / r,
    strongResidualRatio: n.filter((l) => l.strength > 0.48).length / r,
    meanResidualFlatness: n.reduce((l, c) => l + c.flatness, 0) / r,
    meanNoiseColorCentroid: n.reduce((l, c) => l + c.centroid, 0) / r,
  };
}

function pWe(/** @type {import('../ts/forge/donorTimbreAtlas').TransientFrame[]} */ e, /** @type {any[]} */ t) {
  if (!e.length && !t.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanTransientStrength: 0,
      strongTransientRatio: 0,
      meanOnsetSharpness: 0,
      meanOnsetSpread: 0,
      meanDecayTightness: 0,
    };
  }
  const n = t.length
    ? t.map((c) => ({
        strength: c.meanTransientStrength,
        onsetSharpness: c.meanOnsetSharpness,
        onsetSpread: c.meanOnsetSpread,
        decayTightness: c.meanDecayTightness,
      }))
    : e.map((c) => ({
        strength: c.transientStrength,
        onsetSharpness: c.onsetSharpness,
        onsetSpread: c.onsetSpread,
        decayTightness: c.decayTightness,
      }));
  const r = n.length;
  return {
    frameCount: e.length,
    cellCount: t.length,
    meanTransientStrength: n.reduce((c, d) => c + d.strength, 0) / r,
    strongTransientRatio: n.filter((c) => c.strength > 0.48).length / r,
    meanOnsetSharpness: n.reduce((c, d) => c + d.onsetSharpness, 0) / r,
    meanOnsetSpread: n.reduce((c, d) => c + d.onsetSpread, 0) / r,
    meanDecayTightness: n.reduce((c, d) => c + d.decayTightness, 0) / r,
  };
}

/* ============================================================================
 * 4. Donor Timbre Tensor Assembly & Summary Aggregators (`AWe`, `xWe`, `MWe`)
 * ========================================================================== */

function fWe(e) {
  if (!e.analysisCache) throw new Error("Donor timbre tensor requires analysisCache");
  return e.analysisCache;
}

/** Extracts `r` coarse spectral residual bands excluding the anchor peak ±`n` bins. */
function yWe(/** @type {Float32Array} */ e, t, n, r) {
  const a = new Float32Array(r);
  const o = Math.max(1, Math.floor(e.length / r));
  for (let i = 0; i < r; i += 1) {
    const s = i * o;
    const l = i === r - 1 ? e.length : Math.min(e.length, s + o);
    let c = 0;
    let d = 0;
    for (let p = s; p < l; p += 1) {
      if (Math.abs(p - t) <= n) continue;
      c += e[p] ?? 0;
      d += 1;
    }
    a[i] = d > 0 ? c / d : 0;
  }
  return eD(a);
}

/** Slices a peak-centered relative spectral window of radius `n` bins (`2n + 1` samples). */
function SWe(/** @type {Float32Array} */ e, t, n) {
  const r = n * 2 + 1;
  const a = new Float32Array(r);
  for (let o = 0; o < r; o += 1) {
    const i = o - n;
    const s = rz(t + i, 0, e.length - 1);
    a[o] = e[s] ?? 0;
  }
  return eD(a);
}

function vWe(e, /** @type {Float32Array} */ t, n, /** @type {Float32Array} */ r) {
  let a = 0;
  for (let s = 0; s < t.length; s += 1) a += t[s] ?? 0;
  a /= Math.max(1, t.length);
  let o = 0;
  for (let s = 0; s < r.length; s += 1) o += r[s] ?? 0;
  o /= Math.max(1, r.length);
  return rz(e * 0.5 + n * 0.18 + o * 0.18 + (1 - a) * 0.14, 0, 1);
}

/** Builds the complete donor timbre tensor and runs all 5 descriptor & leak-audit passes. */
function AWe(e, /** @type {import('../ts/forge/carrierBinding').DonorAnchor[]} */ t, n) {
  const r = { ...hWe };
  const a = fWe(e);
  const { width: o, height: i, data: s, transientEnvelope: l } = a;
  const c = [];

  for (const k of t) {
    const I = mVe(s, o, i, k.frameIndex);
    const E = SWe(I, k.centerBin, r.envelopeRadiusBins);
    const F = pVe(E, r.formantSmoothingRadius);
    eD(F);
    const L = yWe(I, k.centerBin, Math.max(2, Math.floor(k.bandwidthBins * 0.5)), r.residualBandCount);
    const B = l[k.frameIndex] ?? 0;
    const O = new Float32Array([
      B,
      Math.min(1, k.bandwidthBins / 24),
      k.energy,
      Math.max(
        0,
        1 -
          Math.abs(
            (l[Math.max(0, k.frameIndex - 1)] ?? B) - (l[Math.min(l.length - 1, k.frameIndex + 1)] ?? B)
          )
      ),
    ]);
    const T = vWe(k.energy, L, B, E);
    if (T < r.minAtomQuality) continue;
    c.push({
      id: `timbre-atom-${k.id}`,
      anchorId: k.id,
      frameIndex: k.frameIndex,
      centerHz: k.centerHz,
      transientValue: B,
      register: k.register,
      phase: k.phase,
      regime: k.regime,
      relativeSpectralEnvelope: E,
      residualBands: L,
      formantEnvelope: F,
      modulationProfile: O,
      quality: T,
    });
  }

  const d = { atoms: c, registerBoundariesHz: [220, 1760], sourceFrameCount: o };
  const p = IVe(d);
  const f = uWe(p, []);
  const b = _Ve(d);
  const g = dWe(b, []);
  const y = qVe(d);
  const x = mWe(y, []);
  const A = tWe(d);
  const M = pWe(A, []);
  const v = { ...d, orderedFrames: p, resonanceFrames: b, residualFrames: y, transientFrames: A };
  const w = lWe(v);
  const R = cWe(w);

  return {
    ...d,
    orderedFrames: p,
    orderedSummary: f,
    resonanceFrames: b,
    resonanceSummary: g,
    residualFrames: y,
    residualSummary: x,
    transientFrames: A,
    transientSummary: M,
    leakAuditFrames: w,
    leakAuditSummary: R,
  };
}

function xWe(/** @type {import('../ts/forge/carrierBinding').DonorAnchor[]} */ e, /** @type {ReturnType<typeof AWe>} */ t) {
  const n = e.length;
  const r = t.atoms.length;
  const a = new Map();
  const o = { low: 0, mid: 0, high: 0 };
  const i = { attack: 0, sustain: 0, release: 0 };
  const s = { tonal: 0, cluster: 0, noise: 0, transient: 0 };
  let l = null;
  let c = -1;

  for (const _ of e) {
    a.set(_.frameIndex, (a.get(_.frameIndex) ?? 0) + 1);
    o[_.register] += 1;
    i[_.phase] += 1;
    s[_.regime] += 1;
    if (_.energy > c) {
      c = _.energy;
      l = _.centerHz;
    }
  }

  const d = a.size > 0 ? Math.max(...a.values()) : 0;
  const p = r > 0 ? t.atoms.reduce((_, G) => _ + G.quality, 0) / r : 0;

  return {
    anchorCount: n,
    atomCount: r,
    peakPolyphony: d,
    meanQuality: p,
    strongestAnchorHz: l,
    meanOrderedness: t.orderedSummary?.meanOrderedness ?? 0,
    strongOrderedRatio: t.orderedSummary?.strongOrderedRatio ?? 0,
    meanOrderedInharmonicSpread: t.orderedSummary?.meanInharmonicSpread ?? 0,
    meanResonanceStrength: t.resonanceSummary?.meanResonanceStrength ?? 0,
    strongResonanceRatio: t.resonanceSummary?.strongResonanceRatio ?? 0,
    meanResonanceSharpness: t.resonanceSummary?.meanResonanceSharpness ?? 0,
    meanResidualStrength: t.residualSummary?.meanResidualStrength ?? 0,
    strongResidualRatio: t.residualSummary?.strongResidualRatio ?? 0,
    meanResidualFlatness: t.residualSummary?.meanResidualFlatness ?? 0,
    meanNoiseColorCentroid: t.residualSummary?.meanNoiseColorCentroid ?? 0,
    meanTransientStrength: t.transientSummary?.meanTransientStrength ?? 0,
    strongTransientRatio: t.transientSummary?.strongTransientRatio ?? 0,
    meanOnsetSharpness: t.transientSummary?.meanOnsetSharpness ?? 0,
    meanOnsetSpread: t.transientSummary?.meanOnsetSpread ?? 0,
    meanDecayTightness: t.transientSummary?.meanDecayTightness ?? 0,
    meanLeakAuditRisk: t.leakAuditSummary?.meanOverallLeakRisk ?? 0,
    highLeakAuditRatio: t.leakAuditSummary?.highLeakRatio ?? 0,
    meanRecommendedSuppression: t.leakAuditSummary?.meanRecommendedSuppression ?? 0,
    registerCounts: o,
    phaseCounts: i,
    regimeCounts: s,
  };
}

function MWe(/** @type {import('../ts/forge/donorTimbreAtlas').DonorTimbreAtlas} */ e) {
  const t = e.cells.length;
  const n = { low: 0, mid: 0, high: 0 };
  const r = { attack: 0, sustain: 0, release: 0 };
  const a = { tonal: 0, cluster: 0, noise: 0, transient: 0 };

  let o = 0, i = 0, s = 0, l = 0, c = 0, d = 0;
  let p = 0, f = 0, b = 0, g = 0, y = 0, x = 0;
  let A = 0, M = 0, v = 0, w = 0, R = 0, k = 0;
  let I = 0, E = 0, F = 0, L = 0, B = 0, O = 0;

  for (const T of e.cells) {
    n[T.register] += 1;
    r[T.phase] += 1;
    a[T.regime] += 1;
    o += T.stability;
    i += T.pitchLeakRisk;
    s += T.sequenceRecoverability;
    l += T.prosodicTrace;
    c += T.cellEntanglement;
    d = Math.max(d, T.quality);
    p += T.orderedModel?.meanOrderedness ?? 0;
    b += T.orderedModel?.meanInharmonicSpread ?? 0;
    f += (T.orderedModel?.meanOrderedness ?? 0) > 0.55 ? 1 : 0;
    g += T.resonanceModel?.meanResonanceStrength ?? 0;
    x += T.resonanceModel?.meanResonanceSharpness ?? 0;
    y += (T.resonanceModel?.meanResonanceStrength ?? 0) > 0.48 ? 1 : 0;
    A += T.residualModel?.meanResidualStrength ?? 0;
    v += T.residualModel?.meanResidualFlatness ?? 0;
    w += T.residualModel?.meanNoiseColorCentroid ?? 0;
    M += (T.residualModel?.meanResidualStrength ?? 0) > 0.48 ? 1 : 0;
    R += T.leakAuditModel?.meanOverallLeakRisk ?? 0;
    k += (T.leakAuditModel?.meanOverallLeakRisk ?? 0) > 0.58 ? 1 : 0;
    I += T.leakAuditModel?.meanRecommendedSuppression ?? 0;
    E += T.transientModel?.meanTransientStrength ?? 0;
    L += T.transientModel?.meanOnsetSharpness ?? 0;
    B += T.transientModel?.meanOnsetSpread ?? 0;
    O += T.transientModel?.meanDecayTightness ?? 0;
    F += (T.transientModel?.meanTransientStrength ?? 0) > 0.48 ? 1 : 0;
  }

  if (t > 0) {
    o /= t; i /= t; s /= t; l /= t; c /= t;
    p /= t; b /= t; f /= t; g /= t; x /= t; y /= t;
    A /= t; v /= t; w /= t; M /= t; R /= t; k /= t;
    I /= t; E /= t; L /= t; B /= t; O /= t; F /= t;
  }

  return {
    cellCount: t,
    meanStability: o,
    meanPitchLeakRisk: i,
    meanSequenceRecoverability: s,
    meanProsodicTrace: l,
    meanCellEntanglement: c,
    strongestCellQuality: d,
    meanOrderedness: p,
    strongOrderedRatio: f,
    meanOrderedInharmonicSpread: b,
    meanResonanceStrength: g,
    strongResonanceRatio: y,
    meanResonanceSharpness: x,
    meanResidualStrength: A,
    strongResidualRatio: M,
    meanResidualFlatness: v,
    meanNoiseColorCentroid: w,
    meanTransientStrength: E,
    strongTransientRatio: F,
    meanOnsetSharpness: L,
    meanOnsetSpread: B,
    meanDecayTightness: O,
    meanLeakAuditRisk: R,
    highLeakAuditRatio: k,
    meanRecommendedSuppression: I,
    registerCounts: n,
    phaseCounts: r,
    regimeCounts: a,
  };
}

/* ============================================================================
 * 5. Carrier/Donor V2 Embodiment Workflow, Validation & Material Export
 * ========================================================================== */

function b$(e) {
  return e.source
    ? [
        e.source.fileName,
        e.source.importStartSec,
        e.source.importDurationSec,
        e.source.sampleRate,
        e.bars,
        Math.round(e.bpm),
      ].join(":")
    : (e.fallback ?? "carrier-donor-v2-front");
}

function wWe(e) {
  if (!e.freshness.renderEligibility.canPreviewV2) {
    throw new Error(e.freshness.renderEligibility.reason);
  }
  if (!e.skeleton || !e.donorAtlas || (e.donorUseMode !== "timbre_projection" && !e.bindingPreview.length)) {
    throw new Error("V2 requires a carrier skeleton, donor atlas and binding.");
  }
  if (e.donorUseMode === "raw_texture_overlay" && (!e.materialField || !e.materialAllocationPreview)) {
    throw new Error("Raw Texture V2 requires a material field and material allocation.");
  }
  return {
    skeleton: e.skeleton,
    donorAtlas: e.donorAtlas,
    bindingPreview: e.bindingPreview,
    materialField: e.materialField,
    materialAllocationPreview: e.materialAllocationPreview,
    transferProfile: e.transferProfile,
    donorUseMode: e.donorUseMode,
  };
}

function RWe(e) {
  if (e.current.materialAllocationPreview && e.current.materialAllocationSummary) {
    return {
      materialAllocationPreview: e.current.materialAllocationPreview,
      materialAllocationSummary: e.current.materialAllocationSummary,
    };
  }
  if (!e.current.gestaltField || !e.current.materialField) {
    return {
      materialAllocationPreview: e.current.materialAllocationPreview,
      materialAllocationSummary: e.current.materialAllocationSummary,
    };
  }
  const t = wK(e.current.gestaltField, e.current.materialField, e.transferProfile);
  return { materialAllocationPreview: t, materialAllocationSummary: RK(t) };
}

function CWe(e) {
  if (e.bindingPreview.length && e.bindingSummary) {
    return { bindingPreview: e.bindingPreview, bindingSummary: e.bindingSummary };
  }
  if (!e.skeleton || !e.donorAtlas) {
    return { bindingPreview: e.bindingPreview, bindingSummary: e.bindingSummary };
  }
  const t = e.bindingPreview.length ? e.bindingPreview : NB(e.skeleton, e.donorAtlas);
  return { bindingPreview: t, bindingSummary: sK(e.skeleton, t) };
}

/** @param {Xen.Props<'spectralData' | 'carrierIntegralSelection' | 'carrierIntegralSynthLab'>} e */
function kWe(e) {
  const t = wWe(e.current);
  const n = DU({
    bars: e.meter.bars,
    bpm: e.meter.bpm,
    durationSec: e.meter.intendedLoopDurationSec,
    donorUseMode: t.donorUseMode,
  });
  const r = ev(e.spectralData);
  const a = CWe(e.current);
  const o = RWe({ current: e.current, transferProfile: t.transferProfile });
  const i = jU(r.presence, t.skeleton, a.bindingPreview);
  const s = e.donorSource
    ? xse({
        samples: e.donorSource.monoSamples,
        sampleRate: e.donorSource.sampleRate,
        startSec: e.donorSource.importStartSec,
        durationSec: e.donorSource.importDurationSec,
        route: "spectralforge-carrier-donor",
        sourceRole: "spectralforge-donor",
        name: e.donorSource.fileName,
      })
    : null;
  const l = e.carrierIntegralSelection ? ZS(e.carrierIntegralSelection) : null;
  const c = e.carrierIntegralSelection
    ? QQ({
        machineId: e.carrierIntegralSelection.machineId,
        bodySourceMode: e.carrierIntegralSelection.bodySourceMode,
        params: l,
      })
    : null;
  const d =
    t.donorUseMode === "synthetic_pigment"
      ? yK({
          skeleton: t.skeleton,
          bindingPreview: a.bindingPreview,
          donorAtlas: t.donorAtlas,
          materialField: t.materialField,
          materialAllocationPreview: o.materialAllocationPreview,
          bars: e.meter.bars,
          bpm: e.meter.bpm,
          durationSec: e.meter.intendedLoopDurationSec,
          materialInterpretationProfile: s,
          carrierIntegralParams: l,
          carrierIntegralRouteSignature: c,
          carrierIntegralTimbre: e.carrierIntegralSynthLab ? yB(e.carrierIntegralSynthLab) : null,
        })
      : null;
  const p = s
    ? xG(s)
    : MG(e.renderedBuffer, {
        route: "spectralforge-carrier-donor",
        durationSec: e.meter.intendedLoopDurationSec,
        bars: e.meter.bars,
        name: e.sourceSignature,
      });
  const f = NU({
    sourceSignature: e.sourceSignature,
    loopMetadata: n,
    audioStats: BU(e.renderedBuffer),
    carrierSummary: e.current.summary,
    continuitySummary: e.current.continuitySummary,
    donorSummary: e.current.donorSummary,
    donorAtlasSummary: e.current.donorAtlasSummary,
    gestaltFieldSummary: e.current.gestaltFieldSummary,
    materialFieldSummary: e.current.materialFieldSummary,
    bindingSummary: a.bindingSummary,
    materialAllocationSummary: o.materialAllocationSummary,
    transferProfile: t.transferProfile,
    fieldCoverageContract: i,
    rootFollowPlan: d?.summary ?? null,
  });
  const b =
    !!d?.summary.eligible &&
    n.rootFollowEligibility.canSend &&
    n.rootFollowEligibility.mode === "synthetic";

  return {
    mode: "carrier_donor_v2",
    sourceSignature: e.sourceSignature,
    buffer: e.renderedBuffer,
    loopMetadata: n,
    report: f,
    rootFollowConfig: d?.config ?? null,
    rootFollowPlan: d?.summary ?? null,
    rootFollowGranularProfile: p,
    donorMaterialProfile: s,
    syntheticRootFollow: b,
  };
}

function PWe(e) {
  const t = e.artifacts.loopMetadata;
  const n = e.materialName?.trim() || "SpectralForge V2";
  const r = e.artifacts.buffer.length / Math.max(1, e.artifacts.buffer.sampleRate);
  const modeSuffix =
    t.donorUseMode === "timbre_projection"
      ? " · Donor Projection"
      : t.donorUseMode === "synthetic_pigment"
        ? " · V2 Synthetic"
        : " · V2 Raw Granular";

  return {
    name: n + modeSuffix,
    role: "loop",
    bpm: t.bpm,
    bars: t.bars,
    guideSegments: e.meter.guideSegments,
    guideMarkers: e.meter.guideMarkers,
    loopStartSec: 0,
    loopEndSec: t.durationSec,
    rootHz: null,
    sourceVersion: "xensonar-spectralforge-v2-4.103",
    renderMode: "carrier-donor-v2:" + t.donorUseMode,
    durationSec: r,
    intendedLoopDurationSec: t.durationSec,
    workspaceOrigin: "spectralforge-v2",
    transitionGuard:
      "V2 timing contract: bars and BPM from the upper SpectralForge timeline are retained in the Material Track package.",
    balanceCarrier:
      t.donorUseMode === "timbre_projection"
        ? "The figure determines shape and timing; extracted donor material is synthesized per voice."
        : t.donorUseMode === "synthetic_pigment"
          ? "CarrierPresence supplies time and frequency; donor acts as synthetic pigment."
          : "CarrierPresence supplies time and frequency; donor additionally adds raw granular texture.",
    routeSummary:
      t.donorUseMode === "timbre_projection"
        ? "Donor body from the same synthesis as the listening preview."
        : "SpectralForge V2 was rendered from Carrier Skeleton, Donor Atlas, Binding, and Material Allocation into a Material Track loop.",
    stabilizeBy: e.artifacts.report.summaryLine,
    stableId: e.stableId,
    rootFollowPreferred: e.artifacts.syntheticRootFollow,
    rootFollowGranularProfile: Gse(e.artifacts.rootFollowGranularProfile),
    spectralGranularBridge: e.artifacts.rootFollowGranularProfile?.bridgeProfile.summary,
  };
}

/**
 * Orchestrates the asynchronous Carrier/Donor V2 embodiment build pipeline with
 * generation fencing (`extractionGeneration.current`) to cancel superseded runs cleanly.
 */
async function IWe(/** @type {Xen.Props<'spectralData' | 'materialExport'>} */ e) {
  const t = ++e.extractionGeneration.current;
  e.stopDonorAudition();
  e.clearLocalValidationState();
  const n = pe.getState();
  const {
    setEmbodimentStatus: r,
    setEmbodimentPipelineState: a,
    setSpectralEmbodimentSourceAsset: o,
    setCarrierDonorV2Patch: i,
    setEmbodimentField: s,
    beginCarrierSkeletonBuild: l,
    finishCarrierSkeletonBuild: c,
    failCarrierSkeletonBuild: d,
    beginDonorAnalysisBuild: p,
    finishDonorAnalysisBuild: f,
    failDonorAnalysisBuild: b,
    beginDonorAtlasBuild: g,
    finishDonorAtlasBuild: y,
    failDonorAtlasBuild: x,
    beginGestaltFieldBuild: A,
    finishGestaltFieldBuild: M,
    failGestaltFieldBuild: v,
    beginMaterialFieldBuild: w,
    finishMaterialFieldBuild: R,
    failMaterialFieldBuild: k,
    beginMaterialAllocationBuild: I,
    finishMaterialAllocationBuild: E,
    failMaterialAllocationBuild: F,
    beginBindingBuild: L,
    finishBindingBuild: B,
    failBindingBuild: O,
  } = n;

  r("building", "V2 embodiment is reading the carrier and donor selection …");
  a({
    stage: "preview_ready",
    freshness: "dirty",
    message: "V2 embodiment is calculated from the purple selection mask and the current workbench shape.",
    lastUpdatedAt: Date.now(),
  });

  try {
    const T = e.payload.selection.fineLoopRange;
    const _ = sg(e.payload.source.sourceAsset, { startSec: T.startSec, durationSec: T.durationSec });
    o(_);

    const G = Vt.beginExtraction(_);
    try {
      const re = await kE(_);
      if (e.extractionGeneration.current !== t || !Vt.commitExtraction(G, _, re)) return !1;
    } catch (re) {
      Vt.failExtraction(G, re);
      throw re;
    }

    if (pe.getState().carrierDonorV2.donorUseMode === "timbre_projection") {
      s(
        GU(e.spectralData, e.intendedLoopDuration),
        "ready",
        "Sound material ready. Select a donor and listen to the figure."
      );
      a({
        stage: "preview_ready",
        freshness: "clean",
        message: "Donor sound material ready.",
        lastUpdatedAt: Date.now(),
      });
      e.setForge3AudioMode("body");
      i({ busy: "none" });
      return !0;
    }

    const j = rBe(e.renderVersion, e.materialExport.bars);
    l(j);
    const N = IR(e.spectralData);
    const W = OU(N);
    const V = qOe(N);
    const U = M5e(V);
    c(j, N, W, V, U);

    A();
    const H = JOe(N, V);
    const q = ZOe(H);
    M(H, q);

    const K = await av(_);
    if (e.extractionGeneration.current !== t) return !1;
    o(K);

    const Y = aBe(K);
    if (!Y) throw new Error("Could not create V2 donor fingerprint.");
    p(Y);
    const J = vVe(K);
    const Z = AWe(K, J);
    const te = xWe(J, Z);
    f(Y, J, Z, te);

    g();
    const X = lK(Z);
    const Q = MWe(X);
    y(X, Q);

    await kE(K);
    if (e.extractionGeneration.current !== t) return !1;

    w();
    const ne = l_e(X);
    const ee = c_e(ne);
    R(ne, ee);

    L();
    I();
    const ie = NB(N, X);
    const de = sK(N, ie);
    const oe = wK(H, ne, e.transferProfile);
    const ue = RK(oe);
    B(ie, de);
    E(oe, ue);

    const fe = b$({
      source: K,
      bars: e.materialExport.bars,
      bpm: e.materialExport.bpm,
      fallback: "carrier-donor-v2-front",
    });
    const he = m_e({
      spectralData: e.spectralData,
      skeleton: N,
      materialField: ne,
      materialAllocationPreview: oe,
      durationSec: e.intendedLoopDuration,
      sourceSignature: fe,
    });

    s(
      he,
      "ready",
      `V2 Embodiment ready · ${W.anchorCount} Anchors · ${Q.cellCount} Donor Cells · ${de.bindingCount} Bindings · ${e.materialExport.bars} bars @ ${Math.round(e.materialExport.bpm)} BPM = ${e.intendedLoopDuration.toFixed(2)}s.`
    );
    a({
      stage: "preview_ready",
      freshness: "clean",
      message: `V2 embodiment ready: Presence → Skeleton → Binding · Material Allocation ${ue.allocationCount} Zones · Leak ${ue.meanLeakRisk.toFixed(2)} · Mode ${pe.getState().carrierDonorV2.donorUseMode}.`,
      lastUpdatedAt: Date.now(),
    });
    e.setForge3AudioMode("body");
    return !0;
  } catch (T) {
    if (e.extractionGeneration.current !== t) return !1;
    const _ = T instanceof Error ? T.message : "V2 Embodiment could not be rendered.";
    console.error("Front V2 embodiment workflow failed", T);
    i({ busy: "none" });
    d(_);
    b(_);
    x(_);
    v(_);
    k(_);
    O(_);
    F(_);
    r("error", _);
    return !1;
  }
}

function az(e, t) {
  return (
    e
      .trim()
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-z0-9äöüß _-]+/gi, "-")
      .replace(/\s+/g, " ") || t
  ).trim();
}

/* rP hoisted to src/rooms/01_lab_sub_labs.js for shared scope */

/** @param {Xen.Props<'sourceAsset' | 'materialExport' | 'spectralData' | 'waveformMix' | 'carrierIntegralSelection' | 'carrierIntegralSynthLab'>} e */
function EWe(e) {
  const t = () =>
    e.donorReady || (e.embodimentField?.builtFromSignature?.startsWith("carrier-donor-v2:") ?? !1);
  const n = (l = e.spectralEmbodimentSourceAsset ?? e.sourceAsset) =>
    b$({
      source: l,
      bars: e.materialExport.bars,
      bpm: e.materialExport.bpm,
      fallback: "carrier-donor-v2-front",
    });

  const r = async () => {
    const l = Vt.getSnapshot();
    const c = pe.getState();
    if (l.selected || c.carrierDonorV2.donorUseMode === "timbre_projection") {
      if (!l.source || !l.model) throw new Error("Please extract timbre first.");
      const b = Zp(c.materialExport.bars, c.materialExport.bpm, c.materialExport.beatsPerBar);
      const g = await xt.renderDonorBodyToBuffer(c.spectralData, l.source, b);
      const latest = Vt.getSnapshot();
      const latestState = pe.getState();
      if (
        latest.source !== l.source ||
        latest.model !== l.model ||
        latestState.renderVersion !== c.renderVersion ||
        Zp(
          latestState.materialExport.bars,
          latestState.materialExport.bpm,
          latestState.materialExport.beatsPerBar
        ) !== b
      ) {
        throw new Error("Figure or donor changed. Please export again.");
      }
      return C5e({
        spectralData: c.spectralData,
        current: c.carrierDonorV2,
        donorSource: l.source,
        renderedBuffer: g,
        sourceSignature: n(l.source),
        meter: { ...c.materialExport, intendedLoopDurationSec: b },
      });
    }

    const d = pe.getState().carrierDonorV2;
    const p = pe.getState().spectralEmbodimentSourceAsset ?? e.sourceAsset;
    if (!d.freshness.renderEligibility.canPreviewV2) {
      throw new Error(d.freshness.renderEligibility.reason);
    }
    if (!d.skeleton || !d.donorAtlas || (d.donorUseMode !== "timbre_projection" && !d.bindingPreview.length)) {
      throw new Error("V2 requires a carrier skeleton, donor atlas and binding.");
    }
    if (d.donorUseMode === "raw_texture_overlay" && (!d.materialField || !d.materialAllocationPreview)) {
      throw new Error("Raw Texture V2 requires a material field and material allocation.");
    }
    const f = await xt.renderCarrierDonorV2CompositeToBuffer(
      e.spectralData,
      e.synthMode,
      e.waveformMix,
      d.skeleton,
      d.bindingPreview,
      d.donorAtlas,
      d.materialField,
      d.materialAllocationPreview,
      p,
      d.transferProfile,
      e.intendedLoopDuration,
      d.donorUseMode
    );
    return kWe({
      spectralData: e.spectralData,
      current: d,
      donorSource: p,
      renderedBuffer: f,
      sourceSignature: n(p),
      meter: {
        bars: e.materialExport.bars,
        bpm: e.materialExport.bpm,
        guideSegments: e.materialExport.guideSegments,
        guideMarkers: e.materialExport.guideMarkers,
        intendedLoopDurationSec: e.intendedLoopDuration,
      },
      carrierIntegralSelection: e.carrierIntegralSelection,
      carrierIntegralSynthLab: e.carrierIntegralSynthLab,
    });
  };

  return {
    isFrontV2Field: t,
    buildValidationArtifacts: r,
    runValidation: async () => {
      if (!t()) return;
      e.setValidationBusy(!0);
      try {
        const l = await r();
        e.setValidationReport(l.report);
        e.setEmbodimentStatus(e.embodimentStatus, "V2-Validation: " + l.report.summaryLine);
      } catch (l) {
        e.setEmbodimentStatus(
          "error",
          l instanceof Error ? l.message : "V2 validation could not be calculated."
        );
      } finally {
        e.setValidationBusy(!1);
      }
    },
    downloadValidationReport: async () => {
      if (!t()) return;
      const l = e.validationReport ? null : await r();
      const c = e.validationReport ?? l?.report;
      if (!c) return;
      if (l) e.setValidationReport(c);
      const d = new Blob([JSON.stringify(c, null, 2)], { type: "application/json" });
      rP(d, az(c.sourceSignature, "carrier-donor-v2") + ".v2.validation.json");
    },
    sendToMaterialspur: async () => {
      if (!t()) return;
      e.setMaterialSendBusy(!0);
      try {
        const l = await r();
        e.setValidationReport(l.report);
        const c = lg(l.buffer);
        const d = l.syntheticRootFollow;
        const p = $T(
          PWe({
            artifacts: l,
            meter: {
              guideSegments: e.materialExport.guideSegments,
              guideMarkers: e.materialExport.guideMarkers,
            },
            materialName: e.materialExport.name,
            stableId: "spectralforge-v2-" + Date.now().toString(36),
          }),
          c
        );
        if (d && l.rootFollowConfig) {
          ri("rootFollowBankMembership", { entryId: p.id, enabled: !0, config: l.rootFollowConfig });
        }
        e.setLastMaterialEntry(p);
        const f =
          d && l.rootFollowPlan
            ? ` · Root Follow prepared synthetically: ${l.rootFollowPlan.lineCount} lines.`
            : d
              ? " · Root Follow queued."
              : ".";
        e.setEmbodimentStatus(
          "ready",
          `V2 sent to Material Track: ${p.name} · ${p.bars} bars · ${(p.intendedLoopDurationSec ?? p.durationSec).toFixed(2)}s${f}`
        );
      } catch (l) {
        console.error("Front V2 material handoff failed", l);
        e.setEmbodimentStatus(
          "error",
          l instanceof Error ? l.message : "V2 could not be sent to Material Track."
        );
      } finally {
        e.setMaterialSendBusy(!1);
      }
    },
    downloadValidationBundle: async () => {
      if (!t()) return;
      e.setValidationBusy(!0);
      try {
        const l = await r();
        e.setValidationReport(l.report);
        const c = az(l.report.sourceSignature, "carrier-donor-v2");
        rP(lg(l.buffer), c + "__v2.wav");
        const d = new Blob([JSON.stringify(l.report, null, 2)], { type: "application/json" });
        rP(d, c + "__v2.validation.json");
      } catch (l) {
        e.setEmbodimentStatus(
          "error",
          l instanceof Error ? l.message : "V2 validation bundle could not be created."
        );
      } finally {
        e.setValidationBusy(!1);
      }
    },
  };
}

/* ============================================================================
 * 6. Forge Canvas Keyboard Shortcut Binding (`FWe`) & Buffer Clone (`LWe`)
 * ========================================================================== */

function FWe(e, /** @type {Xen.MaterialExport} */ t, n = "legacy", r = "classic") {
  const __forgeShown = P.useContext(__ForgeWorkspaceVisibility);
  P.useEffect(() => {
    /* FORGE-SLEEP-01: parked Spectral Forge owns no key (letters, Space = play, Ctrl+Z/Y). */
    if (!e || !__forgeShown) return;

    const key = (/** @type {Xen.KeyInput} */ event) => {
      const state = pe.getState();
      const /** @type {HTMLElement} */ target = event.target;
      const inTextOrDialog = !!(
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName) ||
        target?.closest?.("[role=dialog],[role=menu],[role=listbox]")
      );
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName)) return;

      const __arb = globalThis.__XenRuntimeHygiene?.focusArbitrator;
      const __act =
        event.key === " " || event.code === "Space"
          ? "space"
          : (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z"
            ? event.shiftKey
              ? "redo"
              : "undo"
            : (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y"
              ? "redo"
              : null;

      if (__arb && __act) {
        const __t = __arb.resolveTarget({
          action: __act,
          inTextInputOrDialog: inTextOrDialog,
          activeEditorId: globalThis.__XenWaveUIW01?.anyOpen?.() ? "wave-editor" : null,
          visibleRoomId: "forge",
        });
        if (__t.tier === "text-or-dialog" || __t.tier === "pointer-gesture") return;
        if (__t.tier === "active-editor" && __t.ownerId === "wave-editor") {
          if (__act === "space") event.preventDefault();
          return;
        }
      }

      if (event.ctrlKey || event.metaKey) {
        if (event.key.toLowerCase() === "z") {
          event.preventDefault();
          if (event.shiftKey) state.redo();
          else state.undo();
        } else if (event.key.toLowerCase() === "y") {
          event.preventDefault();
          state.redo();
        }
        return;
      }

      if (event.key === " " || event.code === "Space") {
        if (globalThis.__XenWaveUIW01?.anyOpen?.()) {
          event.preventDefault();
          return;
        }
        event.preventDefault();
        if (event.repeat) return;
        if (n === "forge3" && __ForgeTransportAccess.hasOwner()) {
          void __ForgeTransportAccess.toggle();
          return;
        }
        if (state.isPlaying) {
          __f333Stop();
          pe.setState(__f333Idle());
          return;
        }
        Id.stop();
        globalThis.__XenWaveUIW01?.stopAllAudio?.();
        __f333PlayCurrent(state, {
          audioMode: r,
          fromPosition: state.playheadPosition,
          onPosition: (p) => pe.getState().setPlayheadPosition(p),
          onEnd: () => pe.setState(__f333Idle()),
        })
          .then((played) => {
            if (played) pe.setState({ isPlaying: true, showPlayheadMarker: true });
          })
          .catch((error) => console.warn("[forge][play]", error));
        return;
      }

      const tools = {
        b: "brush",
        h: "hardBrush",
        l: "line",
        a: "harmonicBrush",
        n: "noiseBrush",
        s: "spray",
        f: "formant",
        t: "stamp",
        m: "morph",
        j: "smudge",
        d: "dodgeBurn",
        k: "blurSharpen",
        y: "delaySmear",
        r: "threshold",
        u: "sourceTrace",
      };
      const lower = event.key.toLowerCase();

      if (state.activeTool === "stamp" && state.stampPhase === "stamping" && state.stampData) {
        if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          state.adjustStampScale(
            event.key === "ArrowRight" ? 0.08 : event.key === "ArrowLeft" ? -0.08 : 0,
            event.key === "ArrowUp" ? 0.08 : event.key === "ArrowDown" ? -0.08 : 0
          );
          return;
        }
        if (lower === "q" || lower === "e") {
          event.preventDefault();
          state.rotateStamp(lower === "q" ? -Math.PI / 32 : Math.PI / 32);
          return;
        }
      }

      if (tools[lower]) state.setActiveTool(tools[lower]);
      else if (lower === "x") state.toggleEraseMode();
      else if (lower === "g") state.setShowGrainLayer(!state.showGrainLayer);
    };

    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [e, n, r, __forgeShown]);
}

function LWe(e) {
  const t = new ph(Math.max(8, e.width), Math.max(8, e.height));
  t.data.set(e.data);
  t.grainData.set(e.grainData);
  return t;
}
