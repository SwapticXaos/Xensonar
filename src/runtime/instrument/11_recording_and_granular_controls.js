/**
 * Live Room — Recording Transport & Granular Density Control Panels
 *
 * Part of js-010-main-bundle. Renders live take recording controls, stem-mode
 * toggles, and Root-Follow granular density/window tuning panels.
 */

const gse = 4e3;
let GA = 0;
function fG(e = Date.now()) {
  GA = e + gse;
}
function bse(e = Date.now()) {
  return GA > e ? ((GA = 0), !0) : ((GA = 0), !1);
}
function yse(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function Sa(e) {
  return yse(e, 0, 1);
}
function Sse(e) {
  return e === "spectralforge-carrier-donor"
    ? "spectralforge-carrier-donor"
    : "direct-root-follow-audio";
}
function vse(e) {
  return e === "root-follow-audio" ||
    e === "spectralforge-donor" ||
    e === "spectralforge-render" ||
    e === "unknown"
    ? e
    : "unknown";
}
function Ase(e) {
  const t = Math.max(0, e.ordered),
    n = Math.max(0, e.body),
    r = Math.max(0, e.residual),
    a = Math.max(0, e.transient),
    o = Math.max(1e-4, t + n + r + a);
  return { ordered: t / o, body: n / o, residual: r / o, transient: a / o };
}
function gG(e) {
  const t = Sse(e.route),
    n = vse(e.sourceRole),
    r = Sa(e.transientScore),
    a = Sa(e.brightnessScore),
    o = Sa(e.sustainScore),
    i = Sa(1 - r * 0.62 - a * 0.22 + o * 0.18),
    s = Sa(r * 0.72 + a * 0.28),
    l = Sa(t === "spectralforge-carrier-donor" ? 0.72 + i * 0.22 - s * 0.08 : 0.48 + i * 0.32),
    c = Sa(
      t === "spectralforge-carrier-donor"
        ? 0.38 + a * 0.22 + r * 0.18 + (1 - o) * 0.08
        : 0.58 + s * 0.28
    ),
    d = t === "spectralforge-carrier-donor" ? Sa(i * 0.78 + l * 0.22) : i,
    p = t === "spectralforge-carrier-donor" ? Sa(s * 0.72 + c * 0.18) : s,
    f = p > 0.68 && d < 0.74,
    b =
      t === "spectralforge-carrier-donor"
        ? d > 0.72
          ? "synthetic-smoothness"
          : f
            ? "articulated-fragment"
            : "coherent-body"
        : f
          ? r > 0.72
            ? "transient-texture"
            : "articulated-fragment"
          : d > 0.78
            ? "synthetic-smoothness"
            : "coherent-body",
    g = Ase({
      ordered: 0.22 + d * 0.48 + o * 0.18,
      body: 0.34 + o * 0.42 + l * 0.16,
      residual: 0.16 + a * 0.38 + (1 - o) * 0.16,
      transient: 0.12 + r * 0.58 + p * 0.22
    }),
    y = {
      carrierRespect: l,
      donorMaterialLoad: c,
      attackBias: Sa(0.18 + r * 0.68 + a * 0.12),
      releaseBias: Sa(0.2 + o * 0.58 + d * 0.22),
      brightnessBias: a,
      residualDust: Sa(a * 0.55 + (1 - o) * 0.26 + c * 0.12),
      transientPulse: Sa(r * 0.74 + p * 0.2),
      bodyContinuity: Sa(o * 0.52 + d * 0.36 + l * 0.12),
      roleWeights: g
    },
    x =
      t === "spectralforge-carrier-donor" ? "SpectralForge Carrier/Donor" : "Raw Audio Root Follow",
    A =
      n === "spectralforge-donor"
        ? "Donor-Import"
        : n === "spectralforge-render"
          ? "rendered carrier body"
          : n === "root-follow-audio"
            ? "Root-Follow-Audio"
            : "Audio-Material",
    M =
      b === "synthetic-smoothness"
        ? "smooth body interpretation"
        : b === "coherent-body"
          ? "coherent body interpretation"
          : b === "transient-texture"
            ? "Transienten-Textur-Lesart"
            : "artikulierte Fragment-Lesart";
  return {
    version: 1,
    route: t,
    sourceRole: n,
    fitKind: b,
    durationSec: Math.max(0, e.durationSec),
    rmsMean: Math.max(0, e.rmsMean),
    rmsVariance: Math.max(0, e.rmsVariance),
    transientScore: r,
    brightnessScore: a,
    sustainScore: o,
    smoothness: d,
    articulation: p,
    carrierReading: y,
    summary: `${x} · ${A}: ${M} · transients ${(r * 100).toFixed(0)}% · brightness ${(a * 100).toFixed(0)}% · sustain ${(o * 100).toFixed(0)}%`
  };
}
function bG(e, t, n = {}) {
  const r = Math.max(1, Number.isFinite(t) ? t : 44100),
    a = Math.max(0, Math.floor(Math.max(0, n.startSec ?? 0) * r)),
    o = n.durationSec && n.durationSec > 0 ? a + Math.floor(n.durationSec * r) : e.length,
    i = Math.max(a + 1, Math.min(e.length, o)),
    s = Math.max(1, i - a),
    l = Math.max(512, Math.min(2048, Math.floor(r * 0.046))),
    c = Math.max(256, Math.floor(l / 2)),
    p = Math.min(1400, Math.max(1, Math.floor((s - l) / c)));
  let f = 0,
    b = 0,
    g = 0,
    y = 0,
    x = 0,
    A = 0,
    M = 0;
  for (let B = 0; B < p; B += 1) {
    const O = a + B * c;
    let T = 0,
      _ = 0,
      G = 0;
    for (let W = 0; W < l && O + W < i; W += 1) {
      const V = Number(e[O + W] ?? 0);
      ((T += V * V),
        W > 0 && Math.sign(V) !== Math.sign(G) && Math.abs(V - G) > 5e-4 && (_ += 1),
        (G = V));
    }
    const j = Math.sqrt(T / l);
    ((b += j), (g += j * j), j > 0.004 && (M += 1));
    const N = Math.max(0, j - f);
    (N > 0.002 && ((y += N), (x += 1)), (A += _ / l), (f = j));
  }
  const v = Math.max(1, p),
    w = b / v,
    R = Math.max(0, g / v - w * w),
    k = M / v,
    I = Sa(
      (y / Math.max(1, x) / Math.max(0.006, w)) * 0.72 + (Math.sqrt(R) / Math.max(0.006, w)) * 0.18
    ),
    E = Sa((A / v) * 22),
    F = Sa(k * 0.82 + (1 - I) * 0.18),
    L = Math.max(0, s / r);
  return gG({
    route: n.route,
    sourceRole: n.sourceRole,
    durationSec: L,
    rmsMean: w,
    rmsVariance: R,
    transientScore: I,
    brightnessScore: E,
    sustainScore: F
  });
}
/* xen-lazy:lab */
function Mse(e, t = {}) {
  const n = Math.max(1, Math.min(e.numberOfChannels, 2)),
    r = new Float32Array(e.length);
  for (let a = 0; a < n; a += 1) {
    const o = e.getChannelData(a);
    for (let i = 0; i < e.length; i += 1) r[i] += (o[i] ?? 0) / n;
  }
  return bG(r, e.sampleRate, { ...t, durationSec: t.durationSec ?? e.duration });
}
const Un = {
    windowMs: { min: 24, max: 120 },
    stepMs: { min: 8, max: 56 },
    leadMs: { min: 24, max: 132 },
    startLeadMs: { min: 8, max: 56 },
    microDensity: { min: 0.55, max: 1.85 },
    sourceSpread: { min: 0.58, max: 1.55 },
    jitter: { min: 0, max: 1.2 },
    maxGrainsPerWindow: { min: 6, max: 48 }
  },
  wse = ["smooth", "flowing", "grainy"],
  Rse = {
    safe: {
      powerMode: "safe",
      windowMs: 100,
      stepMs: 24,
      leadMs: 58,
      startLeadMs: 18,
      microDensity: 0.72,
      sourceSpread: 0.72,
      jitter: 0.06,
      maxGrainsPerWindow: 10
    },
    balanced: {
      powerMode: "balanced",
      windowMs: 104,
      stepMs: 18,
      leadMs: 64,
      startLeadMs: 18,
      microDensity: 0.92,
      sourceSpread: 0.86,
      jitter: 0.14,
      maxGrainsPerWindow: 18
    },
    rich: {
      powerMode: "rich",
      windowMs: 110,
      stepMs: 12,
      leadMs: 72,
      startLeadMs: 22,
      microDensity: 1.16,
      sourceSpread: 1.02,
      jitter: 0.24,
      maxGrainsPerWindow: 28
    },
    edge: {
      powerMode: "edge",
      windowMs: 120,
      stepMs: 8,
      leadMs: 84,
      startLeadMs: 24,
      microDensity: 1.28,
      sourceSpread: 1.18,
      jitter: 0.48,
      maxGrainsPerWindow: 34
    },
    custom: {
      powerMode: "custom",
      windowMs: 68,
      stepMs: 32,
      leadMs: 64,
      startLeadMs: 18,
      microDensity: 0.92,
      sourceSpread: 0.86,
      jitter: 0.14,
      maxGrainsPerWindow: 18
    }
  },
  ou = {
    smooth: {
      preset: "smooth",
      powerMode: "safe",
      windowMs: 120,
      stepMs: 20,
      leadMs: 131,
      startLeadMs: 18,
      qualityMode: "base",
      microDensity: 1.1,
      sourceSpread: 0.9,
      jitter: 0.02,
      maxGrainsPerWindow: 24
    },
    flowing: {
      preset: "flowing",
      powerMode: "balanced",
      windowMs: 110,
      stepMs: 14,
      leadMs: 131,
      startLeadMs: 18,
      qualityMode: "fragment",
      microDensity: 1.4,
      sourceSpread: 1.2,
      jitter: 0.3,
      maxGrainsPerWindow: 30
    },
    grainy: {
      preset: "grainy",
      powerMode: "rich",
      windowMs: 48,
      stepMs: 24,
      leadMs: 68,
      startLeadMs: 22,
      qualityMode: "fragment",
      microDensity: 1.18,
      sourceSpread: 1.12,
      jitter: 0.48,
      maxGrainsPerWindow: 30
    }
  },
  Cse = {
    preset: "custom",
    powerMode: "custom",
    windowMs: 120,
    stepMs: 8,
    leadMs: 131,
    startLeadMs: 8,
    qualityMode: "fragment",
    microDensity: 1.85,
    sourceSpread: 1.53,
    jitter: 0.61,
    maxGrainsPerWindow: 35
  },
  kse = "xensonar.rootFollow.granular.startupPreset.v1";
function yG() {
  return { ...Cse };
}
function Ise() {
  if (typeof window < "u")
    try {
      const e = window.localStorage.getItem(kse);
      if (e === "electron-fragment") return !0;
      if (e === "browser-flowing") return !1;
    } catch {}
  return !0; /* GRAN-01: the Electron fragment profile (120 ms grains, 8 ms step = 15-fold overlap) sounds clean; the old browser default (70/40 ms, <2-fold overlap) modulated audibly */
}
function Ese(e = "flowing") {
  return Ise() ? yG() : { ...ou[e] };
}
function Cd(e, t, n, r) {
  const a = typeof e == "number" && Number.isFinite(e) ? e : r;
  return Math.max(t, Math.min(n, a));
}
function Fse(e, t, n, r) {
  return Math.round(Cd(e, t, n, r));
}
function Tse(e, t) {
  return e === "smooth" || e === "flowing" || e === "grainy" || e === "custom" ? e : t;
}
function Lse(e, t) {
  return e === "safe" || e === "balanced" || e === "rich" || e === "edge" || e === "custom" ? e : t;
}
function wf(e) {
  return Math.max(0, Math.min(1, e));
}
function Bse(e) {
  return ou[e];
}
function Dse(e) {
  return { ...ou[e] };
}
function Nse(e, t, n = "flowing") {
  const r = Jr(e, n),
    a = Rse[t];
  return Jr({ ...r, ...a, powerMode: t, preset: "custom", qualityMode: r.qualityMode }, n);
}
function Jr(e, t = "flowing") {
  const n = Bse(t),
    r = Tse(e?.preset, n.preset),
    a = Lse(e?.powerMode, n.powerMode);
  return {
    preset: r,
    powerMode: a,
    windowMs: Cd(e?.windowMs, Un.windowMs.min, Un.windowMs.max, n.windowMs),
    stepMs: Cd(e?.stepMs, Un.stepMs.min, Un.stepMs.max, n.stepMs),
    leadMs: Cd(e?.leadMs, Un.leadMs.min, Un.leadMs.max, n.leadMs),
    startLeadMs: Cd(e?.startLeadMs, Un.startLeadMs.min, Un.startLeadMs.max, n.startLeadMs),
    qualityMode:
      e?.qualityMode === "fragment"
        ? "fragment"
        : e?.qualityMode === "base"
          ? "base"
          : n.qualityMode,
    microDensity: Cd(e?.microDensity, Un.microDensity.min, Un.microDensity.max, n.microDensity),
    sourceSpread: Cd(e?.sourceSpread, Un.sourceSpread.min, Un.sourceSpread.max, n.sourceSpread),
    jitter: Cd(e?.jitter, Un.jitter.min, Un.jitter.max, n.jitter),
    maxGrainsPerWindow: Fse(
      e?.maxGrainsPerWindow,
      Un.maxGrainsPerWindow.min,
      Un.maxGrainsPerWindow.max,
      n.maxGrainsPerWindow
    )
  };
}
function Fw(e, t = "flowing") {
  return Jr(e, t);
}
function Jx(e) {
  return e.preset === "smooth"
    ? "Smooth"
    : e.preset === "flowing"
      ? "Flowing"
      : e.preset === "grainy"
        ? "Grainy"
        : "Custom";
}
function Zx(e) {
  return e === "safe"
    ? "Direct"
    : e === "balanced"
      ? "Live"
      : e === "rich"
        ? "Body"
        : e === "edge"
          ? "Kante"
          : "Custom";
}
function SG(e) {
  return Math.max(1, e.windowMs / Math.max(1, e.stepMs)) * Math.max(0.1, e.microDensity);
}
function Ose(e) {
  const t = SG(e),
    n = e.qualityMode === "fragment" ? 1.35 : 1,
    r = 0.82 + e.sourceSpread * 0.18,
    a = Math.max(0.5, e.maxGrainsPerWindow / 32);
  return t * n * r * a;
}
function pT(e) {
  const t = Ose(e);
  return `${t < 1.35 ? "direkt" : t < 2.4 ? "live" : t < 3.6 ? "koerper" : "kante"} · ${t.toFixed(2)}`;
}
function P4(e, t, n = 0.62) {
  const r = Math.max(0, Math.min(1, n)),
    a = (o, i) => o + (i - o) * r;
  return Jr(
    {
      preset: "custom",
      powerMode: "custom",
      qualityMode: r >= 0.5 ? t.qualityMode : e.qualityMode,
      windowMs: Math.round(a(e.windowMs, t.windowMs)),
      stepMs: Math.round(a(e.stepMs, t.stepMs)),
      leadMs: Math.round(a(e.leadMs, t.leadMs)),
      startLeadMs: Math.round(a(e.startLeadMs, t.startLeadMs)),
      microDensity: Number(a(e.microDensity, t.microDensity).toFixed(2)),
      sourceSpread: Number(a(e.sourceSpread, t.sourceSpread).toFixed(2)),
      jitter: Number(a(e.jitter, t.jitter).toFixed(3)),
      maxGrainsPerWindow: Math.round(a(e.maxGrainsPerWindow, t.maxGrainsPerWindow))
    },
    t.qualityMode === "fragment" ? "grainy" : "flowing"
  );
}
function _se(e) {
  if (!e) return "";
  const t = e.materialProfile,
    n = t.carrierReading;
  return `${e.fitRoute === "spectralforge-carrier-donor" ? "Carrier/Donor" : "Raw Audio"}: Glätte ${(t.smoothness * 100).toFixed(0)}% · Artikulation ${(t.articulation * 100).toFixed(0)}% · Trägerbindung ${(n.carrierRespect * 100).toFixed(0)}% · Donorlast ${(n.donorMaterialLoad * 100).toFixed(0)}%`;
}
function vG(e) {
  const t = e.windowMs / 70,
    n = e.stepMs / 32,
    r =
      e.qualityMode === "base"
        ? Math.max(0, (e.windowMs - 64) / 56) + Math.max(0, (0.82 - e.sourceSpread) * 0.42)
        : 0,
    a = Math.max(1, Math.round(e.maxGrainsPerWindow)),
    o =
      e.preset === "smooth" || (e.qualityMode === "base" && e.jitter < 0.04)
        ? 320
        : e.qualityMode === "fragment"
          ? 480
          : 400,
    i = Math.max(5, Math.round((o * Math.max(8, e.stepMs)) / 1e3));
  return {
    grainWindowScale: Math.max(0.72, Math.min(1.48, 0.9 + (t - 1) * 0.28 + r * 0.1)),
    grainSpacingScale: Math.max(0.52, Math.min(2.2, n / Math.max(0.7, e.microDensity))),
    jitterScale: Math.max(0, e.jitter),
    sourceDurationScale: Math.max(0.5, Math.min(1.85, e.sourceSpread)),
    maxGrains: Math.max(1, Math.min(a, i)),
    microCutSafety: e.qualityMode === "fragment",
    microCutSearchRadiusMs:
      e.qualityMode === "fragment"
        ? Math.max(3, Math.min(6.5, 6.2 - e.jitter * 1.2))
        : Math.max(
            4.5,
            Math.min(9.5, 6.8 + Math.max(0, e.windowMs - 64) * 0.026 - e.jitter * 0.65)
          ),
    sourceStartGuardMs:
      e.qualityMode === "fragment"
        ? Math.max(0.8, Math.min(2.2, 1.7 - e.jitter * 0.35))
        : Math.max(1, Math.min(3.2, 1.9 + Math.max(0, e.windowMs - 64) * 0.018 - e.jitter * 0.45)),
    grainTimeDitherMs:
      e.qualityMode === "fragment"
        ? Math.max(0.55, Math.min(1.8, 0.85 + e.jitter * 0.55))
        : Math.max(0.35, Math.min(1.25, e.preset === "smooth" ? 0.62 : 0.48 + e.jitter * 0.38)),
    grainSourceDitherMs:
      e.qualityMode === "fragment"
        ? Math.max(1.2, Math.min(4.2, 2 + e.jitter * 1.05))
        : Math.max(0.9, Math.min(3.2, e.preset === "smooth" ? 1.55 : 1.25 + e.jitter * 0.72))
  };
}
function zse() {
  const e = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!e) throw new Error("AudioContext unavailable");
  return new e();
}
function jse(e) {
  const t = e.smoothness,
    n = e.articulation,
    r = e.brightnessScore,
    a = e.sustainScore,
    o = e.fitKind === "synthetic-smoothness",
    i = e.fitKind === "transient-texture" || (e.fitKind === "articulated-fragment" && t < 0.72),
    s = e.route === "spectralforge-carrier-donor",
    l = Math.max(
      0,
      Math.min(1, t * 0.62 + a * 0.26 + (s ? e.carrierReading.carrierRespect * 0.12 : 0.06))
    );
  return Jr(
    {
      preset: "custom",
      powerMode: o || l > 0.78 ? "edge" : t > 0.68 || n > 0.74 ? "rich" : "balanced",
      qualityMode: i ? "fragment" : "base",
      windowMs: Math.round(o ? 84 + l * 18 - n * 5 : s ? 58 + t * 34 - n * 6 : 48 + t * 38 - n * 8),
      stepMs: Math.round(o ? 24 - l * 4 + n * 2 : s ? 24 - t * 5 + n * 4 : 26 - t * 7 + n * 5),
      leadMs: Math.round(82 + l * 36 + n * 6),
      startLeadMs: Math.round(24 + l * 14 + n * 3),
      microDensity: Number((1.08 + l * 0.42 + n * 0.08).toFixed(2)),
      sourceSpread: Number(
        (o
          ? 0.64 + n * 0.22 + r * 0.08
          : s
            ? 0.68 + n * 0.38 + r * 0.11
            : 0.72 + n * 0.54 + r * 0.15
        ).toFixed(2)
      ),
      jitter: Number(
        (o
          ? 0.006 + n * 0.12 + r * 0.025
          : s
            ? 0.014 + n * 0.3 + r * 0.045
            : 0.03 + n * 0.5 + r * 0.075
        ).toFixed(3)
      ),
      maxGrainsPerWindow: Math.round(12 + l * 12 + n * 4)
    },
    i ? "grainy" : "flowing"
  );
}
function AG(e) {
  const t = jse(e);
  return {
    version: 1,
    route: e.route,
    fitKind: e.fitKind,
    smoothness: e.smoothness,
    articulation: e.articulation,
    brightness: e.brightnessScore,
    sustain: e.sustainScore,
    carrierRespect: e.carrierReading.carrierRespect,
    donorMaterialLoad: e.carrierReading.donorMaterialLoad,
    recommendedSettings: t,
    summary: e.summary,
    materialProfile: e
  };
}
/* xen-lazy:lab */
function Hse(e) {
  if (typeof e != "string" || !e.trim()) return null;
  try {
    const t = JSON.parse(e),
      n =
        t.fitRoute === "spectralforge-carrier-donor"
          ? "spectralforge-carrier-donor"
          : "direct-root-follow-audio",
      r = gG({
        route: n,
        sourceRole:
          n === "spectralforge-carrier-donor" ? "spectralforge-render" : "root-follow-audio",
        durationSec: Number(t.durationSec) || 0,
        rmsMean: Number(t.rmsMean) || 0,
        rmsVariance: Number(t.rmsVariance) || 0,
        transientScore: wf(Number(t.transientScore) || 0),
        brightnessScore: wf(Number(t.brightnessScore) || 0),
        sustainScore: wf(Number(t.sustainScore) || 0)
      }),
      a =
        t.materialProfile && typeof t.materialProfile == "object"
          ? { ...r, ...t.materialProfile, version: 1, route: n }
          : r,
      o = AG(a),
      i = Jr(t.recommendedSettings ?? o.recommendedSettings, "flowing"),
      s = {
        ...o,
        ...(t.bridgeProfile && typeof t.bridgeProfile == "object" ? t.bridgeProfile : null),
        version: 1,
        route: n,
        recommendedSettings: i,
        materialProfile: a
      };
    return {
      durationSec: Number(t.durationSec) || a.durationSec,
      rmsMean: Number(t.rmsMean) || a.rmsMean,
      rmsVariance: Number(t.rmsVariance) || a.rmsVariance,
      transientScore: wf(Number(t.transientScore) || a.transientScore),
      brightnessScore: wf(Number(t.brightnessScore) || a.brightnessScore),
      sustainScore: wf(Number(t.sustainScore) || a.sustainScore),
      fitRoute: n,
      bridgeProfile: s,
      materialProfile: a,
      recommendedSettings: i,
      summary: typeof t.summary == "string" && t.summary ? t.summary : s.summary
    };
  } catch {
    return null;
  }
}
function xG(e) {
  const t = AG(e);
  return {
    durationSec: e.durationSec,
    rmsMean: e.rmsMean,
    rmsVariance: e.rmsVariance,
    transientScore: e.transientScore,
    brightnessScore: e.brightnessScore,
    sustainScore: e.sustainScore,
    fitRoute: e.route,
    bridgeProfile: t,
    materialProfile: e,
    recommendedSettings: t.recommendedSettings,
    summary: t.summary
  };
}
function MG(e, t = {}) {
  const n =
      t.route === "spectralforge-carrier-donor"
        ? "spectralforge-carrier-donor"
        : "direct-root-follow-audio",
    r = Mse(e, {
      route: n,
      sourceRole:
        n === "spectralforge-carrier-donor" ? "spectralforge-render" : "root-follow-audio",
      durationSec: t.durationSec ?? e.duration,
      name: t.name
    });
  return xG(r);
}
async function Vse(e) {
  const t = zse();
  try {
    const n = await __materialAudioBlob(e, "standalone-preview-decode").arrayBuffer(),
      r = await t.decodeAudioData(n);
    return MG(r, e);
  } finally {
    t.close().catch(() => {});
  }
}
const K0 = {
  leftOverlayClass: "justify-start bg-black/65 px-3 pb-3 pt-3",
  leftDialogClass: "h-[calc(100vh-1.5rem)] max-w-[64rem]",
  rightOverlayClass: "pointer-events-none items-start justify-end bg-transparent px-3 pb-3 pt-3",
  rightDialogClass: "pointer-events-auto h-[calc(100vh-1.5rem)] max-w-[42rem]",
  emptyLeftPositionClass:
    "items-start justify-start pl-[max(0.75rem,calc((100vw-88rem)/2+0.75rem))] pt-3"
};
function I4(e, t) {
  return Jr(
    { ...t, ...e, preset: "custom", powerMode: "custom" },
    t.preset === "grainy" ? "grainy" : "flowing"
  );
}
const E4 = "xensonar.rootFollow.granular.customSlot.v1",
  Wse = {
    smooth: "Long windows, controlled overlap, low jitter: calm, almost synthetic continuity.",
    flowing: "Stable base slice for sustained Root Follow loops.",
    grainy: "Fragmented slice with stronger articulation and audible grain."
  },
  qse = {
    safe: "Lower event density, robust starting point for live operation.",
    balanced: "Medium density: direct listening comparison without a strong overload tendency.",
    rich: "Denser body for more resolution and presence.",
    edge: "Edge range: musically interesting, but worth checking deliberately."
  },
  F4 = {
    base: "Base smooths more coherently and keeps loops more connected.",
    fragment: "Fragment preserves transients and fracture edges more deliberately."
  };
function Qse({
  settings: e,
  analysisEntry: t,
  onPreset: n,
  onChange: r,
  onClose: a,
  onAuditionPitchHz: o,
  rootFollowPreviewActive: i = !1,
  sideBySideRight: s = !1
}) {
  /* GRAN-02: a slider move used to rewrite the whole instrument state (and re-start the granulation) on every pixel, so the knobs lagged. The knob now follows the hand locally; the setting is passed on at most every 140 ms and once more at the end. */ const [
      __live,
      __setLive
    ] = P.useState(null),
    __thr = P.useRef({ timer: 0, at: 0, next: null }),
    __commit = (nx) => {
      __setLive(nx);
      const T0 = __thr.current;
      T0.next = nx;
      const go = () => {
        T0.timer = 0;
        T0.at = Date.now();
        const v0 = T0.next;
        T0.next = null;
        if (v0) r(v0);
      };
      if (Date.now() - T0.at >= 140 && !T0.timer) go();
      else if (!T0.timer)
        T0.timer = setTimeout(() => {
          go();
          setTimeout(() => {
            if (!T0.next && !T0.timer) __setLive(null);
          }, 250);
        }, 140);
    };
  P.useEffect(() => {
    const T0 = __thr.current;
    if (!T0.timer && !T0.next) __setLive(null);
  }, [e]);
  P.useEffect(
    () => () => {
      const T0 = __thr.current;
      if (T0.timer) {
        clearTimeout(T0.timer);
        if (T0.next) r(T0.next);
      }
    },
    []
  );
  const l = Jr(__live ?? e, (__live ?? e).preset === "grainy" ? "grainy" : "flowing"),
    c = SG(l),
    d = pT(l),
    [p, f] = P.useState(""),
    [b, g] = P.useState(""),
    [y, x] = P.useState(!1),
    A = Hse(t?.rootFollowGranularProfile),
    M = _se(A),
    v = (_, G) => {
      __commit(I4({ [_]: _ === "maxGrainsPerWindow" ? Math.round(G) : G }, l));
    },
    w = (_) => {
      r(I4({ qualityMode: _ }, l));
    },
    R = (_) => {
      r(Nse(l, _, l.preset === "grainy" ? "grainy" : "flowing"));
    },
    k = () => {
      try {
        (window.localStorage.setItem(E4, JSON.stringify(l)), f("Custom slot saved."), g(""));
      } catch {
        f("Custom slot could not be saved.");
      }
    },
    I = () => {
      (r(yG()), f("Electron fragment set."), g(""));
    },
    E = () => {
      try {
        const _ = window.localStorage.getItem(E4);
        if (!_) {
          (f("No custom slot saved yet."), g(""));
          return;
        }
        const G = Jr(JSON.parse(_), l.preset === "grainy" ? "grainy" : "flowing");
        (r({ ...G, preset: "custom" }), f("Custom slot loaded."), g(""));
      } catch {
        f("Custom slot could not be loaded.");
      }
    },
    F = (_ = "blend") => {
      if (!A) {
        (g("No saved SpectralForge/carrier profile found for this loop."), f(""));
        return;
      }
      const G = _ === "direct" ? A.recommendedSettings : P4(l, A.recommendedSettings, 0.62);
      (r(G),
        g(
          (_ === "direct" ? "Profile applied directly." : "Profile blended in gently.") + A.summary
        ),
        f(""));
    },
    L = Math.max(27.5, Math.min(3520, Number.isFinite(t?.rootHz ?? NaN) ? Number(t?.rootHz) : 220)),
    B = (_) => {
      if (!o || !i) return;
      const G = _.currentTarget.getBoundingClientRect(),
        N = (0.5 - Math.max(0, Math.min(1, (_.clientY - G.top) / Math.max(1, G.height)))) * 4,
        W = Math.max(27.5, Math.min(3520, L * Math.pow(2, N)));
      o(W);
    },
    O = async () => {
      if (!t) {
        (g("No Root Follow audio material selected for analysis."), f(""));
        return;
      }
      (x(!0), g("Deriving Raw Audio profile directly for Root Follow …"), f(""));
      try {
        const _ = await Vse({
          blob: t.blob,
          durationSec: t.durationSec,
          bars: t.bars,
          name: t.name,
          route: "direct-root-follow-audio"
        });
        (r(P4(l, _.recommendedSettings, 0.72)), g("Raw-Audio-Fit eingemischt. " + _.summary));
      } catch {
        g("Analysis failed; current profile is preserved.");
      } finally {
        x(!1);
      }
    },
    T = ({ label: _, value: G, min: j, max: N, step: W, unit: V, onValue: U }) =>
      u.jsxs("label", {
        className: "block",
        children: [
          u.jsxs("div", {
            className: "mb-1 flex justify-between text-xs text-violet-100/80",
            children: [
              u.jsx("span", { children: _ }),
              u.jsxs("span", {
                children: [Number.isInteger(G) ? G : G.toFixed(2), V ? " " + V : ""]
              })
            ]
          }),
          u.jsx(__XenRange, {
            type: "range",
            min: j,
            max: N,
            step: W,
            value: G,
            onChange: (H) => U(Number(H.target.value)),
            className: "w-full cursor-pointer accent-violet-500"
          })
        ]
      });
  return u.jsx("div", {
    "data-hotkey-scope": "root-follow-granular-manager",
    className: `fixed inset-0 z-[142] flex ${s ? K0.rightOverlayClass : "items-center justify-center bg-black/65 p-4"}`,
    onKeyDownCapture: (_) => {
      (_.stopPropagation(), _.key === "Escape" && (_.preventDefault(), a()));
    },
    children: u.jsxs("div", {
      className: `flex w-full flex-col overflow-hidden rounded-2xl border border-violet-800/70 bg-neutral-950 p-4 text-[11px] shadow-2xl shadow-black/60 ${s ? K0.rightDialogClass : "max-h-[calc(100vh-2rem)] max-w-5xl"}`,
      "data-xensonar-granular-manager-pitch-audition-surface": "bounded-rail",
      title: i
        ? "Pitch Lane: vertical mouse movement tests pitch."
        : "Start Root Follow preview; then the Pitch Lane tests pitch.",
      onClick: (_) => _.stopPropagation(),
      children: [
        u.jsxs("div", {
          className: "flex items-start justify-between gap-3",
          children: [
            u.jsxs("div", {
              children: [
                u.jsxs("div", {
                  className:
                    "flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-violet-300/80",
                  children: [
                    u.jsx("span", {
                      className: "text-base leading-none",
                      "aria-hidden": "true",
                      children: "🪭"
                    }),
                    u.jsx("span", { children: "Granular Manager" })
                  ]
                }),
                u.jsxs("div", {
                  className: "mt-1 text-base font-semibold text-violet-50",
                  children: [Jx(l), " · ", Zx(l.powerMode), " · Density ", d]
                }),
                u.jsx("div", {
                  className: "text-violet-100/65",
                  children: "Audio/sample elasticity for Root Follow."
                })
              ]
            }),
            u.jsx("button", {
              type: "button",
              onClick: a,
              "aria-label": "Close Window",
              className:
                "rounded-full border border-violet-800/70 px-3 py-1 text-base font-bold leading-none text-violet-100 hover:bg-violet-950/40",
              children: "×"
            })
          ]
        }),
        u.jsxs("div", {
          className:
            "mt-4 grid min-h-0 flex-1 gap-3 overflow-hidden lg:grid-cols-[3.4rem_minmax(0,0.88fr)_minmax(0,1.12fr)]",
          children: [
            u.jsxs("div", {
              className:
                "flex min-h-[26rem] cursor-ns-resize select-none flex-col items-center justify-between rounded-xl border border-violet-700/70 bg-gradient-to-b from-violet-700/35 via-neutral-950 to-cyan-700/25 px-2 py-3 text-[9px] uppercase tracking-[0.18em] text-violet-100/75 shadow-inner shadow-black/70",
              "data-xensonar-granular-manager-pitch-audition-rail": "bounded",
              title: i
                ? "Pitch Lane: higher at the top, lower at the bottom."
                : "Start Root Follow preview; then test pitch here.",
              onPointerDown: B,
              onPointerMove: B,
              children: [
                u.jsx("span", {
                  className: "[writing-mode:vertical-rl] rotate-180",
                  children: "higher"
                }),
                u.jsx("span", {
                  className: "h-full w-px rounded bg-violet-200/35",
                  "aria-hidden": "true"
                }),
                u.jsx("span", {
                  className: "[writing-mode:vertical-rl] rotate-180",
                  children: "lower"
                })
              ]
            }),
            u.jsxs("div", {
              className: "min-h-0 space-y-3 overflow-y-auto pr-1",
              children: [
                u.jsxs("div", {
                  className: "rounded border border-violet-900/50 bg-violet-950/20 p-3",
                  children: [
                    u.jsx("div", {
                      className: "text-[10px] uppercase tracking-[0.25em] text-violet-200/70",
                      children: "Klangcharakter"
                    }),
                    u.jsx("div", {
                      className: "mt-2 grid grid-cols-3 gap-2 text-sm",
                      children: wse.map((_) =>
                        u.jsx(
                          "button",
                          {
                            type: "button",
                            title: Wse[_],
                            onClick: () => n(_),
                            className: `rounded border px-3 py-2 ${l.preset === _ ? "border-violet-300 bg-violet-950/50 text-violet-50" : "border-violet-900/60 bg-black/25 text-violet-100/75 hover:bg-violet-950/25"}`,
                            children:
                              _ === "smooth" ? "Smooth" : _ === "flowing" ? "Flowing" : "Grainy"
                          },
                          _
                        )
                      )
                    }),
                    u.jsxs("div", {
                      className:
                        "mt-2 rounded border border-neutral-800 bg-neutral-950/45 px-2 py-1 text-[10px] text-neutral-400",
                      title: "Sound-character hints appear when hovering over the controls.",
                      children: ["Hover shows details · active:", Jx(l)]
                    })
                  ]
                }),
                u.jsxs("div", {
                  className: "rounded border border-violet-900/50 bg-violet-950/10 p-3",
                  children: [
                    u.jsx("div", {
                      className: "text-[10px] uppercase tracking-[0.25em] text-violet-200/70",
                      children: "Dichteprofil"
                    }),
                    u.jsx("div", {
                      className: "mt-2 grid grid-cols-2 gap-2 text-xs",
                      children: ["safe", "balanced", "rich", "edge"].map((_) =>
                        u.jsx(
                          "button",
                          {
                            type: "button",
                            title: qse[_],
                            onClick: () => R(_),
                            className: `rounded border px-2 py-2 ${l.powerMode === _ ? "border-violet-300 bg-violet-950/45 text-violet-50" : "border-violet-900/50 bg-black/25 text-violet-100/70 hover:bg-violet-950/20"}`,
                            children: Zx(_)
                          },
                          _
                        )
                      )
                    }),
                    u.jsxs("div", {
                      className:
                        "mt-2 rounded border border-neutral-800 bg-black/25 px-2 py-1 text-[10px] text-violet-100/60",
                      title:
                        "Density describes the internal overlap/resolution of the Root Follow granular path.",
                      children: ["Density ×", c.toFixed(2), " · Index ", d]
                    })
                  ]
                }),
                u.jsxs("div", {
                  className: "rounded border border-cyan-900/50 bg-cyan-950/10 p-3",
                  children: [
                    u.jsx("div", {
                      className: "text-[10px] uppercase tracking-[0.25em] text-cyan-200/75",
                      children: "Loopprofil"
                    }),
                    u.jsxs("div", {
                      className: "mt-2 grid grid-cols-2 gap-2 text-xs",
                      children: [
                        u.jsx("button", {
                          type: "button",
                          title:
                            "Gently blends the saved SpectralForge/carrier profile into the current GM state.",
                          onClick: () => F("blend"),
                          disabled: !A,
                          className:
                            "rounded border border-cyan-700/60 bg-cyan-950/30 px-2 py-2 text-cyan-50 hover:bg-cyan-950/45 disabled:cursor-not-allowed disabled:opacity-45",
                          children: "Blend Carrier Profile"
                        }),
                        u.jsx("button", {
                          type: "button",
                          title: "Sets GM directly to this loop's saved profile.",
                          onClick: () => F("direct"),
                          disabled: !A,
                          className:
                            "rounded border border-cyan-700/60 bg-cyan-950/30 px-2 py-2 text-cyan-50 hover:bg-cyan-950/45 disabled:cursor-not-allowed disabled:opacity-45",
                          children: "Set Profile Directly"
                        }),
                        u.jsx("button", {
                          type: "button",
                          title:
                            "Analyzes the current Root Follow audio loop and suggests GM control values.",
                          onClick: O,
                          disabled: y || !t,
                          className:
                            "rounded border border-cyan-700/60 bg-cyan-950/30 px-2 py-2 text-cyan-50 hover:bg-cyan-950/45 disabled:cursor-not-allowed disabled:opacity-45",
                          children: y ? "Analyzing …" : "Raw Audio fitten"
                        }),
                        u.jsx("button", {
                          type: "button",
                          title:
                            "Sets the currently more stable Electron test state: Fragment, long windows, high lookahead.",
                          onClick: I,
                          className:
                            "rounded border border-violet-500/70 bg-violet-950/35 px-2 py-2 text-violet-50 hover:bg-violet-900/45",
                          children: "Set Electron Fragment"
                        }),
                        u.jsx("button", {
                          type: "button",
                          title: "Saves the current GM control state locally.",
                          onClick: k,
                          className:
                            "rounded border border-violet-800/60 bg-black/25 px-2 py-2 text-violet-100 hover:bg-violet-950/30",
                          children: "Save Custom"
                        }),
                        u.jsx("button", {
                          type: "button",
                          title: "Loads the locally saved GM control state.",
                          onClick: E,
                          className:
                            "rounded border border-violet-800/60 bg-black/25 px-2 py-2 text-violet-100 hover:bg-violet-950/30",
                          children: "Load Custom"
                        })
                      ]
                    }),
                    M
                      ? u.jsx("div", {
                          className:
                            "mt-2 rounded border border-cyan-900/55 bg-black/25 p-2 text-[10px] leading-relaxed text-cyan-100/75",
                          children: M
                        })
                      : null,
                    b || p
                      ? u.jsx("div", {
                          className: "mt-2 text-[11px] leading-relaxed text-cyan-100/70",
                          children: b || p
                        })
                      : null
                  ]
                })
              ]
            }),
            u.jsxs("div", {
              className:
                "min-h-0 space-y-3 overflow-y-auto rounded border border-violet-900/50 bg-violet-950/10 p-3 pr-2",
              children: [
                u.jsxs("div", {
                  className: "flex items-center justify-between gap-2",
                  children: [
                    u.jsx("div", {
                      className: "text-[10px] uppercase tracking-[0.25em] text-violet-200/70",
                      children: "Feinabstimmung"
                    }),
                    u.jsx("div", {
                      className:
                        "rounded border border-violet-900/60 px-2 py-1 text-[10px] uppercase tracking-widest text-violet-100/70",
                      children: l.qualityMode === "fragment" ? "Fragment" : "Basis"
                    })
                  ]
                }),
                u.jsxs("div", {
                  className: "space-y-3",
                  children: [
                    u.jsxs("div", {
                      className: "grid gap-3 md:grid-cols-2",
                      children: [
                        T({
                          label: "Window",
                          value: l.windowMs,
                          min: Un.windowMs.min,
                          max: Un.windowMs.max,
                          step: 1,
                          unit: "ms",
                          onValue: (_) => v("windowMs", _)
                        }),
                        T({
                          label: "Abstand",
                          value: l.stepMs,
                          min: Un.stepMs.min,
                          max: Un.stepMs.max,
                          step: 1,
                          unit: "ms",
                          onValue: (_) => v("stepMs", _)
                        }),
                        T({
                          label: "Lead-in",
                          value: l.leadMs,
                          min: Un.leadMs.min,
                          max: Un.leadMs.max,
                          step: 1,
                          unit: "ms",
                          onValue: (_) => v("leadMs", _)
                        }),
                        T({
                          label: "Startpuffer",
                          value: l.startLeadMs,
                          min: Un.startLeadMs.min,
                          max: Un.startLeadMs.max,
                          step: 1,
                          unit: "ms",
                          onValue: (_) => v("startLeadMs", _)
                        }),
                        T({
                          label: "Micro Density",
                          value: l.microDensity,
                          min: Un.microDensity.min,
                          max: Un.microDensity.max,
                          step: 0.01,
                          onValue: (_) => v("microDensity", _)
                        }),
                        T({
                          label: "Quellfenster",
                          value: l.sourceSpread,
                          min: Un.sourceSpread.min,
                          max: Un.sourceSpread.max,
                          step: 0.01,
                          onValue: (_) => v("sourceSpread", _)
                        }),
                        T({
                          label: "Jitter",
                          value: l.jitter,
                          min: Un.jitter.min,
                          max: Un.jitter.max,
                          step: 0.01,
                          onValue: (_) => v("jitter", _)
                        }),
                        T({
                          label: "Max grains/window",
                          value: l.maxGrainsPerWindow,
                          min: Un.maxGrainsPerWindow.min,
                          max: Un.maxGrainsPerWindow.max,
                          step: 1,
                          onValue: (_) => v("maxGrainsPerWindow", _)
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className: "space-y-2",
                      children: [
                        u.jsxs("div", {
                          className: "grid grid-cols-2 gap-2 text-xs",
                          children: [
                            u.jsx("button", {
                              type: "button",
                              title: F4.base,
                              onClick: () => w("base"),
                              className: `rounded border px-2 py-2 ${l.qualityMode === "base" ? "border-violet-300 bg-violet-950/45 text-violet-50" : "border-violet-900/50 bg-black/25 text-violet-100/70 hover:bg-violet-950/20"}`,
                              children: "Basis-Slice"
                            }),
                            u.jsx("button", {
                              type: "button",
                              title: F4.fragment,
                              onClick: () => w("fragment"),
                              className: `rounded border px-2 py-2 ${l.qualityMode === "fragment" ? "border-violet-300 bg-violet-950/45 text-violet-50" : "border-violet-900/50 bg-black/25 text-violet-100/70 hover:bg-violet-950/20"}`,
                              children: "Fragment-Slice"
                            })
                          ]
                        }),
                        u.jsxs("div", {
                          className:
                            "rounded border border-neutral-800 bg-neutral-950/45 px-2 py-1 text-[10px] text-neutral-400",
                          title:
                            "Base smooths; Fragment preserves edges. With preview active, the pitch path tests different pitches.",
                          children: [
                            "Hover: Details · Quality: ",
                            l.qualityMode === "fragment" ? "Fragment" : "Basis"
                          ]
                        })
                      ]
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  });
}
const eM = { FLEXIBLE: "flexible", FIXED_HZ: "fixed-hz" },
  HA = { minHz: 1, maxHz: 3520, stepHz: 0.1 },
  Use =
    "Where the cursor enters the tuning grid sets the live loop anchor. At high grid steps, a sudden anchor change may cause clicks.",
  Kse = "Flexibel (knistert manchmal)";
function Tw(e) {
  const t =
    typeof e == "number" ? e : typeof e == "string" ? Number.parseFloat(e.replace(",", ".")) : NaN;
  return Number.isFinite(t) && t > 0 ? Math.max(HA.minHz, t) : null;
}
function $se(e) {
  const t = Tw(e);
  return t === null ? { mode: eM.FLEXIBLE } : { mode: eM.FIXED_HZ, rootHz: t };
}
function Xse(e) {
  return Tw(e.rootHz);
}
function Yse(e) {
  const t = Tw(e);
  return t === null ? "—" : `${t.toFixed(1)} Hz`;
}
function Jse(e) {
  return e.mode === eM.FLEXIBLE ? "flexibel" : Yse(e.rootHz);
}
function Zse({ entry: e, onSetAnchor: t, onStampCurrentAnchor: n }) {
  const r = $se(e?.rootHz ?? null),
    a = r.mode === eM.FIXED_HZ ? r.rootHz : null,
    [o, i] = P.useState(a !== null ? a.toFixed(1) : "");
  if (
    (P.useEffect(() => {
      i(a !== null ? a.toFixed(1) : "");
    }, [e?.id, a]),
    !e)
  )
    return null;
  const s = () => {
    const l = Xse({ rootHz: Number.parseFloat(o.replace(",", ".")) });
    l !== null && t(e.id, l);
  };
  return u.jsxs("div", {
    className:
      "rounded border border-violet-900/50 bg-black/25 p-2 text-[11px] leading-relaxed text-violet-100/75",
    children: [
      u.jsxs("div", {
        className: "mb-2 flex items-center justify-between gap-2",
        children: [
          u.jsx("div", {
            className: "text-[10px] uppercase tracking-[0.25em] text-violet-200/70",
            children: "Tonal Anchor"
          }),
          u.jsx("div", { className: "text-violet-200/70", children: Jse(r) })
        ]
      }),
      u.jsxs("div", {
        className: "grid gap-2 sm:grid-cols-[0.9fr_1.35fr]",
        children: [
          u.jsx("button", {
            type: "button",
            title: Use,
            onClick: () => t(e.id, null),
            className: `rounded border px-3 py-2 text-left ${a === null ? "border-violet-300 bg-violet-950/45 text-violet-50" : "border-violet-900/60 bg-neutral-950/60 text-violet-100/75 hover:bg-violet-950/25"}`,
            children: Kse
          }),
          u.jsxs("label", {
            className: `flex min-w-0 items-center gap-2 rounded border px-2 py-1 ${a !== null ? "border-violet-300 bg-violet-950/35" : "border-violet-900/60 bg-neutral-950/60"}`,
            children: [
              u.jsx(globalThis.__XenDigitInput, {
                value: a !== null ? a : 220,
                min: HA.minHz,
                max: HA.maxHz,
                digits: 4,
                decimals: 1,
                "aria-label": "Tonal Anchor Hz",
                "data-xen-tonal-anchor-digits": "true",
                style: { height: 26, padding: "0 5px" },
                onChange: (v) => {
                  i(v.toFixed(1));
                  const l = Xse({ rootHz: v });
                  l !== null && t(e.id, l);
                }
              }),
              u.jsx("span", { className: "shrink-0 text-violet-100/70", children: "Hz" }),
              u.jsx("button", {
                type: "button",
                onClick: s,
                className:
                  "shrink-0 rounded border border-violet-800/70 px-2 py-1 text-[10px] text-violet-100 hover:bg-violet-950/35",
                children: "set"
              })
            ]
          })
        ]
      }),
      a === null
        ? u.jsx("button", {
            type: "button",
            onClick: () => n(e.id),
            className:
              "mt-2 w-full rounded border border-violet-800/60 px-2 py-1 text-violet-100/80 hover:bg-violet-950/30",
            children: "Set Current Grid Anchor as Hz"
          })
        : null
    ]
  });
}
const Vy = {
  rootFollowBankMembership: "xensonar:root-follow-bank-membership",
  rootFollowBankSync: "xensonar:root-follow-bank-sync",
  carrierIntegralMelodicPinkExport: "xensonar:carrier-integral-melodic-pink-export",
  carrierIntegralMelodicPinkExportAck: "xensonar:carrier-integral-melodic-pink-export-ack",
  carrierIntegralRawMaterialMelodicExport: "xensonar:carrier-integral-raw-material-melodic-export",
  materialIntakeRawMelodicImport: "xensonar:material-intake-raw-melodic-import",
  openSyntheticForgeMelodicLoop: "xensonar:open-canonical-melodic-loop",
  openCanonicalMelodicLoop: "xensonar:open-canonical-melodic-loop",
  drumConfigSendRequest: "xensonar:drum-config-send-request",
  spectralForgeAudioCutUpload: "xensonar:spectral-forge-audio-cut-upload"
};
function ele() {
  return typeof window < "u" && typeof window.dispatchEvent == "function";
}
function tle(e, t) {
  return new CustomEvent(Vy[e], { detail: t });
}
function ri(e, t) {
  return ele() ? (window.dispatchEvent(tle(e, t)), !0) : !1;
}
function Xd(e, t) {
  if (typeof window > "u") return () => {};
  const n = (r) => {
    const a = r;
    t(a.detail, a);
  };
  return (
    window.addEventListener(Vy[e], n),
    () => {
      window.removeEventListener(Vy[e], n);
    }
  );
}
const nle = Vy.spectralForgeAudioCutUpload,
  $0 = {
    MATERIAL_TRACK_MANAGER: "material-track-manager",
    ROOT_FOLLOW_MANAGER: "root-follow-manager",
    MASTER_RECORDING_RACK: "master-recording-rack"
  };
function wG(e, t, n = Date.now()) {
  return { eventType: nle, detail: { file: e, source: t, requestedAt: n } };
}
function RG(e, t) {
  ri("spectralForgeAudioCutUpload", e.detail);
}
function CG(e) {
  return e
    ? e === "🎼"
      ? u.jsx(D6, { variant: "window" })
      : u.jsx("span", {
          className:
            "inline-flex h-4 w-4 shrink-0 items-center justify-center text-base leading-none",
          "aria-hidden": "true",
          children: e
        })
    : null;
} /* M-ID1 archived global material browser. Read metadata only, opt in, never
   mount the whole material archive into the 48-entry hot playback catalogue. */
async function __xenMaterialArchivedMetadata() {
  // Browse metadata without forcing full Material WAV hydration.
  const db = await NS(QT);
  return new Promise((resolve, reject) => {
    let records = [],
      settled = false,
      tx;
    const fail = (error) => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {}
      reject(error);
    };
    try {
      tx = db.transaction(QT.storeName, "readonly");
      const cursor = tx.objectStore(QT.storeName).openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        const e = c.value;
        if (e?.role === "loop" && !e.sessionTake)
          records.push({
            id: e.id,
            name: e.name,
            bars: e.bars,
            createdAt: e.createdAt || 0,
            renderMode: e.renderMode || ""
          });
        c.continue();
      };
      cursor.onerror = () => fail(cursor.error || Error("Material archive cursor failed."));
      tx.onerror = () => fail(tx.error || Error("Material archive transaction failed."));
      tx.onabort = () => fail(tx.error || Error("Material archive transaction aborted."));
      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        db.close();
        records.sort((a, b) => b.createdAt - a.createdAt);
        resolve(records);
      };
    } catch (error) {
      fail(error);
    }
  });
}
async function __xenBringArchivedMaterialIntoCatalog(id) {
  await __ensureMaterialLibraryHydrated();
  const live = bs().entries.find((e) => e.id === id);
  if (live) return live;
  if (__xenArchiveMaterialPins.size >= 16)
    throw Error(
      "Archive preparation limit reached (16). Reload to clear temporary browse entries."
    );
  const saved = await Uhe(QT, id, "Archived material could not be loaded");
  if (!saved || saved.sessionTake || saved.role !== "loop")
    throw Error("Global material no longer exists.");
  if (!saved.blob || !saved.blob.size) throw Error("Archived material has no retained audio body.");
  const entry = {
    ...uV(saved),
    id: saved.id,
    createdAt: saved.createdAt,
    blob: saved.blob,
    blobUrl: URL.createObjectURL(saved.blob)
  };
  __xenArchiveMaterialPins.add(id);
  GS([entry, ...bs().entries]); // No material or RFL activation and no new AudioWorklet.
  return entry;
}
function __XenArchivedMaterialPanel() {
  const [open, setOpen] = P.useState(false),
    [rows, setRows] = P.useState(null),
    [busy, setBusy] = P.useState(false),
    [search, setSearch] = P.useState(""),
    [count, setCount] = P.useState(32),
    [editing, setEditing] = P.useState(null),
    [draft, setDraft] = P.useState(""),
    [message, setMessage] = P.useState("");
  const run = async () => {
    setBusy(true);
    setMessage("");
    try {
      const data = await __xenMaterialArchivedMetadata();
      setRows(data);
    } catch (error) {
      setMessage("Archive: " + error.message);
    } finally {
      setBusy(false);
    }
  };
  const hotIds = new Set(Ei.entries.map((e) => e.id));
  const hidden = Array.isArray(rows) ? rows.filter((row) => !hotIds.has(row.id)) : [];
  const matching = hidden.filter((e) =>
    (e.name + " " + e.id).toLocaleLowerCase().includes(search.toLocaleLowerCase())
  );
  return u.jsxs("div", {
    className: "mb-3 rounded border border-cyan-700/40 bg-cyan-950/10 p-2 text-xs",
    children: [
      u.jsx("button", {
        type: "button",
        "aria-expanded": open,
        "aria-label": "Browse all saved material including archived loops",
        onClick: () => {
          if (!open && rows === null) void run();
          setOpen(!open);
        },
        className: "w-full text-left text-cyan-100",
        children: (open ? "▾" : "▸") + " Material Library · Archived Loops"
      }),
      open &&
        u.jsxs("div", {
          className: "mt-2 space-y-2",
          children: [
            u.jsx("small", {
              children:
                "Older global loops outside the 48 recent entries. Audio remains in the library. Only selected files are prepared."
            }),
            u.jsxs("div", {
              className: "flex gap-2",
              children: [
                u.jsx("input", {
                  type: "search",
                  placeholder: "Find saved loop…",
                  "aria-label": "Search archived material",
                  value: search,
                  onChange: (e) => {
                    setSearch(e.target.value);
                    setCount(32);
                  },
                  className: "min-w-0 flex-1 bg-neutral-950 text-white"
                }),
                u.jsx("button", {
                  type: "button",
                  disabled: busy,
                  onClick: () => void run(),
                  children: busy ? "Loading…" : "Refresh"
                })
              ]
            }),
            u.jsx("small", {
              children: busy
                ? "Reading material names…"
                : hidden.length + " archived materials · " + matching.length + " matches"
            }),
            u.jsxs("div", {
              className: "max-h-48 space-y-1 overflow-y-auto",
              children: [
                ...matching.slice(0, count).map((item) =>
                  u.jsxs(
                    "div",
                    {
                      className: "rounded border border-cyan-900/50 p-2",
                      children: [
                        u.jsx("span", {
                          className: "block break-words text-cyan-50",
                          children: item.name + " · " + (item.bars || "?") + " bars"
                        }),
                        editing === item.id
                          ? u.jsxs("form", {
                              onSubmit: async (ev) => {
                                ev.preventDefault();
                                setBusy(true);
                                try {
                                  const updated = await QA(item.id, { name: draft });
                                  setRows((prev) =>
                                    prev.map((row) =>
                                      row.id === item.id ? { ...row, name: updated.name } : row
                                    )
                                  );
                                  setEditing(null);
                                  setMessage("Renamed original audio material " + updated.name);
                                } catch (error) {
                                  setMessage("Rename: " + error.message);
                                } finally {
                                  setBusy(false);
                                }
                              },
                              children: [
                                u.jsx("input", {
                                  value: draft,
                                  maxLength: 100,
                                  onChange: (ev) => setDraft(ev.target.value),
                                  "aria-label": "Archived original material name"
                                }),
                                u.jsx("button", {
                                  type: "submit",
                                  disabled: busy || !draft.trim(),
                                  children: "Save"
                                }),
                                u.jsx("button", {
                                  type: "button",
                                  onClick: () => setEditing(null),
                                  children: "Cancel"
                                })
                              ]
                            })
                          : u.jsxs("div", {
                              className: "mt-1 flex gap-2",
                              children: [
                                u.jsx("button", {
                                  type: "button",
                                  disabled: busy,
                                  onClick: () => {
                                    setEditing(item.id);
                                    setDraft(item.name);
                                  },
                                  children: "Rename"
                                }),
                                u.jsx("button", {
                                  type: "button",
                                  disabled: busy,
                                  onClick: async () => {
                                    setBusy(true);
                                    try {
                                      await __xenBringArchivedMaterialIntoCatalog(item.id);
                                      setMessage(
                                        "Loaded " +
                                          item.name +
                                          " into the Material Track list; no playback was started."
                                      );
                                    } catch (error) {
                                      setMessage("Load: " + error.message);
                                    } finally {
                                      setBusy(false);
                                    }
                                  },
                                  children: "Load into Material Track"
                                })
                              ]
                            })
                      ]
                    },
                    item.id
                  )
                ),
                matching.length > count &&
                  u.jsx("button", {
                    type: "button",
                    onClick: () => setCount((x) => x + 32),
                    children: "Show more (" + (matching.length - count) + ")"
                  })
              ]
            }),
            message && u.jsx("small", { role: "status", children: message })
          ]
        })
    ]
  });
}
function T4({
  windowLabel: e,
  windowIcon: t,
  managedEntry: n,
  managedIndex: r,
  total: a,
  entries: o,
  hotkeyLabels: i,
  renameDraft: s,
  dragId: l,
  dropId: c,
  auxiliaryText: d,
  renameInputRef: p,
  onClose: f,
  onActivateEntry: b,
  onBrowse: g,
  onRenameDraftChange: y,
  onSaveRename: x,
  onShiftOrder: A,
  onDeleteEntry: M,
  onDragStart: v,
  onDragOver: w,
  onDrop: R,
  onDragEnd: k,
  onSendToRootFollow: I,
  onLoopUploadFile: E,
  onAudioUploadAndCutFile: F,
  uploadTone: L = "material",
  sendToRootFollowDisabled: B = !1,
  sendToRootFollowLabel: O = "an Root Follow Loop senden",
  headerControl: T,
  detailControls: _,
  afterImportControls: G,
  editColumnLowerControls: j,
  prioritizeDetailControls: N = !1,
  sideBySideLeft: W = !1
}) {
  __useQuickActive(L === "root-follow" ? "rootFollow" : "material", n.id, n.name, true, f);
  const V = P.useRef(null),
    U = P.useRef(null),
    [H, q] = P.useState(4),
    K = L === "root-follow" ? "Root-Follow-Loop Upload" : "Loop Upload",
    Y = L === "root-follow" ? $0.ROOT_FOLLOW_MANAGER : $0.MATERIAL_TRACK_MANAGER,
    [J, Z] = P.useState(null),
    te = l ? o.find((re) => re.id === l) : null,
    X = te ? o.findIndex((re) => re.id === te.id) : -1,
    Q = Mw(
      c,
      o.map((re) => ({ id: re.id, title: re.name })),
      l
    ),
    ne = Q?.label ?? "",
    ee = Q?.targetLine ?? "",
    ie = te
      ? `Slot ${X >= 0 ? X + 1 : "—"}${__XenLoopKey(X)} · ${te.bars} bars · ${te.renderMode}`
      : "",
    de = new Set(Q && Q.operation !== "swap" ? Q.highlightedEntryIds : []),
    oe = Cw(),
    ue = (re, showHud = true) => {
      const le = oe.updatePreviewFromDragEvent(re);
      le && (showHud && Z({ x: re.clientX, y: re.clientY }), w(re, le.entryId, le.operation));
    },
    fe = (re) => {
      const le = oe.getSession();
      if (!le) return;
      const Ae = oe.getDropTarget();
      if ((Z(null), !Ae)) {
        re.preventDefault();
        return;
      }
      R(re, Ae.entryId, Ae.operation, le.originVisibleIds, le.draggedId);
    },
    he = (
      re = "rounded border border-cyan-700/70 bg-cyan-950/20 p-3 shadow-[0_0_0_1px_rgba(34,211,238,0.08)]"
    ) =>
      u.jsxs("div", {
        className: re,
        "data-xensonar-loop-import-placement": N ? "edit-column" : "grid-column",
        children: [
          u.jsx("div", {
            className: "mb-2 text-[10px] uppercase tracking-[0.25em] text-cyan-200/75",
            children: "Loop-Import"
          }),
          u.jsx("input", {
            ref: V,
            type: "file",
            accept: "audio/*,audio/mpeg,.mp3,.wav,.flac,.ogg,.m4a,.aac",
            className: "hidden",
            onChange: (le) => {
              const Ae = le.target.files?.[0] ?? null;
              ((le.currentTarget.value = ""), Ae && E && E(Ae, H));
            }
          }),
          u.jsx("input", {
            ref: U,
            type: "file",
            accept: "audio/*,audio/mpeg,.mp3,.wav,.flac,.ogg,.m4a,.aac",
            className: "hidden",
            onChange: (le) => {
              const Ae = le.target.files?.[0] ?? null;
              ((le.currentTarget.value = ""), Ae && F && F(Ae, Y));
            }
          }),
          u.jsx("label", {
            className: "block text-[10px] uppercase tracking-[0.2em] text-cyan-100/70",
            children: "Bars for Loop Upload"
          }),
          u.jsx("input", {
            type: "number",
            min: 1,
            max: 64,
            step: 1,
            value: H,
            onChange: (le) =>
              q(Math.max(1, Math.min(64, Math.round(Number(le.target.value) || 1)))),
            className:
              "mt-1 w-full rounded border border-cyan-900/50 bg-neutral-950 px-3 py-2 text-sm text-cyan-50"
          }),
          u.jsxs("div", {
            className: "mt-3 grid gap-2",
            children: [
              u.jsx("button", {
                type: "button",
                disabled: !E,
                onClick: () => V.current?.click(),
                className:
                  "rounded border border-cyan-700/80 px-3 py-2 text-cyan-100 hover:bg-cyan-950/35 disabled:opacity-40",
                children: K
              }),
              u.jsx("button", {
                type: "button",
                disabled: !F,
                onClick: () => U.current?.click(),
                className:
                  "rounded border border-amber-700/80 px-3 py-2 text-amber-100 hover:bg-amber-950/35 disabled:opacity-40",
                children: "Audio Upload and Slicing"
              })
            ]
          })
        ]
      });
  return u.jsxs("div", {
    "data-xen-header-menu": L === "root-follow" ? "rootFollow" : "material",
    tabIndex: -1,
    "data-hotkey-scope": "material-loop-manager",
    "data-xensonar-loop-manager-clicks-do-not-trigger-wavestarter": "true",
    className: `fixed inset-0 z-[140] flex items-start ${W ? K0.leftOverlayClass : "justify-center bg-black/65 px-4 pb-4 pt-4"} overflow-hidden`,
    onPointerDownCapture: (re) => re.stopPropagation(),
    onMouseDownCapture: (re) => re.stopPropagation(),
    onKeyDownCapture: (re) => {
      (re.stopPropagation(), re.key === "Escape" && (re.preventDefault(), f()));
    },
    children: [
      u.jsx(Rw, {
        state: J,
        label: ne,
        title: ee,
        sourceTitle: te?.name,
        sourceSubtitle: ie,
        tone: "fuchsia"
      }),
      u.jsxs("div", {
        className: `flex w-full flex-col overflow-hidden rounded-2xl border border-fuchsia-800/70 bg-neutral-950 p-4 text-[11px] shadow-2xl shadow-black/60 ${W ? K0.leftDialogClass : "max-h-[calc(100vh-2rem)] max-w-[96rem]"}`,
        onClick: (re) => re.stopPropagation(),
        children: [
          u.jsxs("div", {
            className: "flex items-start justify-between gap-3",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsxs("div", {
                    className:
                      "flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-fuchsia-300/80",
                    children: [CG(t), u.jsx("span", { children: e })]
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-base font-semibold text-fuchsia-50",
                    children: n.name
                  }),
                  u.jsxs("div", {
                    className: "text-fuchsia-100/70",
                    children: [
                      "Slot ",
                      r >= 0 ? r + 1 : "—",
                      __XenLoopKey(r),
                      " of ",
                      a,
                      " ·",
                      " ",
                      n.bars,
                      " bars"
                    ]
                  })
                ]
              }),
              T
                ? u.jsx("div", { className: "ml-auto min-w-[12rem] max-w-xs flex-1", children: T })
                : u.jsx("span", { className: "ml-auto" }),
              u.jsx("button", {
                type: "button",
                onClick: f,
                "aria-label": "Close Window",
                className:
                  "rounded-full border border-fuchsia-800/70 px-3 py-1 text-base font-bold leading-none text-fuchsia-100 hover:bg-fuchsia-950/40",
                children: "×"
              })
            ]
          }),
          u.jsxs("div", {
            className:
              "mt-4 grid min-h-0 flex-1 gap-4 overflow-hidden lg:grid-cols-[minmax(0,1fr)_minmax(34rem,1.35fr)]",
            children: [
              u.jsx("div", {
                className: "flex min-h-0 flex-col",
                children: u.jsxs("div", {
                  className:
                    "flex min-h-0 flex-1 flex-col rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                  children: [
                    L === "material" ? u.jsx(__XenArchivedMaterialPanel, {}) : null,
                    u.jsx("div", {
                      className: "mb-2 text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                      children: "Playlist ordnen"
                    }),
                    u.jsx("div", {
                      className: "mb-2 text-[10px] leading-relaxed text-fuchsia-100/75",
                      children:
                        "Drag titles up or down like in a modern playlist. A click loads the loop immediately so you can hear it directly while renaming or reordering."
                    }),
                    u.jsx("div", {
                      className: "min-h-0 flex-1 space-y-2 overflow-y-auto pr-1",
                      "data-xen-sort-zone": "loop",
                      onDragOver: ue,
                      onDrop: fe,
                      children: o.map((re, le) => {
                        const Ae = re.id === n.id,
                          ce = PS(c),
                          ge = ce?.operation === "swap" && ce.entryId === re.id && l && l !== re.id,
                          Ce = de.has(re.id) && l && l !== re.id;
                        return u.jsx(
                          "div",
                          {
                            ref: (Re) => {
                              oe.registerRow(re.id, Re);
                            },
                            className: "relative",
                            children: u.jsxs("button", {
                              type: "button",
                              draggable: !re.sessionTake,
                              onDragStart: (Re) => {
                                if (re.sessionTake) {
                                  Re.preventDefault();
                                  return;
                                }
                                (oe.beginDrag({
                                  draggedId: re.id,
                                  originVisibleIds: o.map((se) => se.id),
                                  payload: void 0
                                }),
                                  v(Re, re.id));
                              },
                              onDragEnd: () => {
                                (oe.clearDrag(), Z(null), k());
                              },
                              ...__quickProps(
                                L === "root-follow" ? "rootFollow" : "material",
                                re.id,
                                re.name,
                                {
                                  zone: "loop",
                                  start: (Re) => {
                                    oe.beginDrag({
                                      draggedId: re.id,
                                      originVisibleIds: o.map((se) => se.id),
                                      payload: void 0
                                    });
                                    v(Re, re.id);
                                  },
                                  over: (Re) => ue(Re, false),
                                  drop: fe,
                                  end: () => {
                                    oe.clearDrag();
                                    Z(null);
                                    k();
                                  },
                                  preview: () => (Q ? Q.label + " · " + Q.targetLine : "")
                                }
                              ),
                              onClick: () => b(re.id),
                              className: `flex w-full items-center justify-between gap-3 rounded border px-3 py-2 text-left ${Ae ? "border-fuchsia-400 bg-fuchsia-950/40 text-fuchsia-50" : "border-fuchsia-900/40 bg-black/30 text-fuchsia-100/80 hover:bg-fuchsia-950/20"} ${ge ? "ring-1 ring-amber-300" : Ce ? "ring-1 ring-cyan-300" : ""}`,
                              children: [
                                u.jsxs("div", {
                                  className: "min-w-0",
                                  children: [
                                    u.jsx("div", {
                                      className: "truncate font-semibold",
                                      children: [
                                        re.name,
                                        re.sessionTake && L === "material"
                                          ? u.jsx("small", {
                                              className:
                                                "ml-2 rounded border border-cyan-600/50 px-1 text-[9px] text-cyan-200",
                                              children: "THIS SESSION · RECORDED TAKE"
                                            })
                                          : null,
                                        u.jsx(__QuickBadge, {
                                          kind: L === "root-follow" ? "rootFollow" : "material",
                                          id: re.id
                                        })
                                      ]
                                    }),
                                    u.jsxs("div", {
                                      className: "text-[10px] text-fuchsia-100/55",
                                      children: [
                                        "Slot ",
                                        le + 1,
                                        __XenLoopKey(le),
                                        " · ",
                                        re.bars,
                                        " bars ·",
                                        " ",
                                        re.renderMode
                                      ]
                                    })
                                  ]
                                }),
                                u.jsx("div", {
                                  className: "flex shrink-0 items-center gap-2",
                                  children: u.jsx("span", {
                                    className:
                                      "rounded border border-fuchsia-900/50 px-2 py-1 text-[10px] uppercase tracking-widest text-fuchsia-100/70",
                                    children: i[le] ?? le + 1
                                  })
                                })
                              ]
                            })
                          },
                          re.id
                        );
                      })
                    })
                  ]
                })
              }),
              u.jsx("div", {
                className: "min-h-0 pr-1",
                children: u.jsxs("div", {
                  className: "grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
                  children: [
                    N && _ ? u.jsx("div", { className: "min-w-0 max-w-full", children: _ }) : null,
                    u.jsxs("div", {
                      className:
                        "min-w-0 rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                      children: [
                        u.jsx("div", {
                          className:
                            "mb-2 text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                          children: "Edit Loop"
                        }),
                        L === "root-follow"
                          ? u.jsx("div", {
                              className: "mb-2 text-[10px] text-violet-100/65",
                              "data-rfl-pitch-identity": true,
                              children: "Tuning · " + __xenRflPitchLabel(Yp().entryConfigs[n.id])
                            })
                          : null,
                        u.jsx("label", {
                          className:
                            "block text-[10px] uppercase tracking-[0.2em] text-fuchsia-100/70",
                          children: "Name"
                        }),
                        u.jsx("input", {
                          ref: p,
                          value: s,
                          onChange: (re) => y(re.target.value),
                          className:
                            "mt-1 w-full rounded border border-fuchsia-900/50 bg-neutral-950 px-3 py-2 text-sm text-fuchsia-50"
                        }),
                        u.jsxs("div", {
                          className: "mt-3 flex flex-wrap gap-2",
                          children: [
                            u.jsx("button", {
                              type: "button",
                              onClick: x,
                              className:
                                "rounded border border-fuchsia-700/80 px-3 py-2 text-fuchsia-100 hover:bg-fuchsia-950/35",
                              children: "Save"
                            }),
                            u.jsx("button", {
                              type: "button",
                              onClick: () => g(-1),
                              className:
                                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900",
                              children: "Back"
                            }),
                            u.jsx("button", {
                              type: "button",
                              onClick: () => g(1),
                              className:
                                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900",
                              children: "Next"
                            })
                          ]
                        }),
                        u.jsxs("div", {
                          className: "mt-3 grid grid-cols-2 gap-2",
                          children: [
                            u.jsx("button", {
                              type: "button",
                              onClick: () => A(-1),
                              className:
                                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900",
                              children: "Move Up"
                            }),
                            u.jsx("button", {
                              type: "button",
                              onClick: () => A(1),
                              className:
                                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900",
                              children: "Move Down"
                            })
                          ]
                        }),
                        I
                          ? u.jsx("button", {
                              type: "button",
                              disabled: B,
                              onClick: () => I(n.id),
                              className:
                                "mt-3 w-full rounded border border-violet-800/70 px-3 py-2 text-violet-100 hover:bg-violet-950/35 disabled:cursor-not-allowed disabled:opacity-40",
                              children: O
                            })
                          : null,
                        u.jsx("button", {
                          type: "button",
                          onClick: () => M(n.id),
                          className:
                            "mt-3 w-full rounded border border-red-900/70 px-3 py-2 text-red-200 hover:bg-red-950/40",
                          children: "Remove from This Bank"
                        }),
                        N
                          ? he(
                              "mt-3 rounded border border-cyan-700/70 bg-cyan-950/20 p-3 shadow-[0_0_0_1px_rgba(34,211,238,0.08)]"
                            )
                          : null,
                        N && G
                          ? u.jsx("div", {
                              className: "mt-3 space-y-3",
                              "data-xensonar-rfl-tools-under-loop-import": "true",
                              children: G
                            })
                          : null,
                        N && j
                          ? u.jsx("div", {
                              className: "mt-4 space-y-3",
                              "data-xensonar-rfl-edit-column-lower-controls": "true",
                              children: j
                            })
                          : null
                      ]
                    }),
                    N ? null : he(),
                    !N && _ ? _ : null,
                    u.jsx("div", {
                      className:
                        "rounded border border-neutral-800 bg-neutral-950/60 p-3 text-[11px] leading-relaxed text-neutral-400",
                      children: d
                    })
                  ]
                })
              })
            ]
          })
        ]
      })
    ]
  });
}
function L4({
  windowLabel: e,
  windowIcon: t,
  description: n,
  headerControl: r,
  detailControls: a,
  onClose: o,
  sideBySideLeft: i = !1
}) {
  __useQuickActive(t === "🎼" ? "rootFollow" : "material", "", e, true, o);
  const s = i ? K0.emptyLeftPositionClass : "items-center justify-center";
  return u.jsx("div", {
    "data-xen-header-menu": t === "🎼" ? "rootFollow" : "material",
    tabIndex: -1,
    "data-hotkey-scope": "material-loop-manager",
    "data-xensonar-loop-manager-clicks-do-not-trigger-wavestarter": "true",
    className: `fixed inset-0 z-[140] flex ${s} bg-black/65 p-4`,
    onPointerDownCapture: (l) => l.stopPropagation(),
    onMouseDownCapture: (l) => l.stopPropagation(),
    onKeyDownCapture: (l) => {
      (l.stopPropagation(), l.key === "Escape" && (l.preventDefault(), o()));
    },
    children: u.jsxs("div", {
      className: `flex w-full flex-col overflow-hidden rounded-2xl border border-fuchsia-800/70 bg-neutral-950 p-4 text-[11px] shadow-2xl shadow-black/60 ${i ? K0.leftDialogClass : "h-auto max-h-[calc(100vh-2rem)] max-w-6xl"}`,
      onClick: (l) => l.stopPropagation(),
      children: [
        u.jsxs("div", {
          className: "flex shrink-0 items-start justify-between gap-3",
          children: [
            u.jsxs("div", {
              children: [
                u.jsxs("div", {
                  className:
                    "flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-fuchsia-300/80",
                  children: [CG(t), u.jsx("span", { children: e })]
                }),
                u.jsx("div", {
                  className: "mt-1 text-base font-semibold text-fuchsia-50",
                  children: "Playlist is empty"
                }),
                u.jsx("div", { className: "text-fuchsia-100/70", children: n })
              ]
            }),
            u.jsxs("div", {
              className: "flex min-w-[18rem] max-w-sm flex-1 items-start justify-end gap-3",
              children: [
                r ? u.jsx("div", { className: "w-full max-w-[18rem]", children: r }) : null,
                u.jsx("button", {
                  type: "button",
                  onClick: o,
                  "aria-label": "Close Window",
                  className:
                    "rounded-full border border-fuchsia-800/70 px-3 py-1 text-base font-bold leading-none text-fuchsia-100 hover:bg-fuchsia-950/40",
                  children: "×"
                })
              ]
            })
          ]
        }),
        u.jsxs("div", {
          className: "mt-4 grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]",
          children: [
            u.jsxs("div", {
              className: "min-h-0 rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
              children: [
                u.jsx("div", {
                  className: "mb-2 text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                  children: "Playlist ordnen"
                }),
                u.jsxs("div", {
                  className:
                    "min-h-[16rem] space-y-3 overflow-y-auto rounded border border-dashed border-fuchsia-900/50 bg-black/20 p-3 text-[12px] leading-relaxed text-fuchsia-100/65",
                  children: [
                    u.jsx("p", {
                      children:
                        "No entries yet. Use Upload or Audio Upload and Slicing on the right; once a loop exists, the sortable playlist appears here."
                    }),
                    e === "Material Track Window" ? u.jsx(__XenArchivedMaterialPanel, {}) : null
                  ]
                })
              ]
            }),
            u.jsx("div", { className: "min-h-0 min-w-0 pr-1", children: a })
          ]
        })
      ]
    })
  });
}
function B4({ tone: e, onLoopUploadFile: t, onAudioUploadAndCutFile: n }) {
  const r = P.useRef(null),
    a = P.useRef(null),
    [o, i] = P.useState(4),
    s =
      e === "root-follow"
        ? "border-violet-900/50 bg-violet-950/10"
        : "border-neutral-800 bg-neutral-950/70",
    l = e === "root-follow" ? "Root-Follow-Loop Upload" : "Loop Upload",
    c = e === "root-follow" ? $0.ROOT_FOLLOW_MANAGER : $0.MATERIAL_TRACK_MANAGER;
  return u.jsxs("div", {
    className: `rounded border ${s} p-2 text-[11px]`,
    children: [
      u.jsx("input", {
        ref: r,
        type: "file",
        accept: "audio/*,audio/mpeg,.mp3,.wav,.flac,.ogg,.m4a,.aac",
        className: "hidden",
        onChange: (d) => {
          const p = d.target.files?.[0] ?? null;
          ((d.currentTarget.value = ""), p && t(p, o));
        }
      }),
      u.jsx("input", {
        ref: a,
        type: "file",
        accept: "audio/*,audio/mpeg,.mp3,.wav,.flac,.ogg,.m4a,.aac",
        className: "hidden",
        onChange: (d) => {
          const p = d.target.files?.[0] ?? null;
          ((d.currentTarget.value = ""), p && n(p, c));
        }
      }),
      u.jsxs("div", {
        className: "flex flex-wrap items-center gap-2",
        children: [
          u.jsxs("label", {
            className: "flex items-center gap-2 text-neutral-400",
            children: [
              u.jsx("span", {
                className: "uppercase tracking-widest text-neutral-500",
                children: "Bars"
              }),
              u.jsx("input", {
                type: "number",
                min: 1,
                max: 64,
                step: 1,
                value: o,
                onChange: (d) =>
                  i(Math.max(1, Math.min(64, Math.round(Number(d.target.value) || 1)))),
                className:
                  "w-16 rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100"
              })
            ]
          }),
          u.jsx("button", {
            type: "button",
            onClick: () => r.current?.click(),
            className:
              "rounded border border-cyan-800/80 px-2 py-1 text-cyan-100 hover:bg-cyan-950/30",
            children: l
          }),
          u.jsx("button", {
            type: "button",
            onClick: () => a.current?.click(),
            className:
              "rounded border border-amber-800/80 px-2 py-1 text-amber-100 hover:bg-amber-950/30",
            children: "Audio Upload and Slicing"
          })
        ]
      })
    ]
  });
}
function P1({ label: e, value: t, onChange: n, tone: r = "fuchsia" }) {
  const a =
    r === "violet"
      ? "accent-violet-500"
      : r === "fuchsia"
        ? "accent-fuchsia-500"
        : "accent-neutral-300";
  return u.jsxs("label", {
    className:
      "block rounded border border-neutral-800 bg-black/25 px-2 py-1 text-[10px] leading-tight text-neutral-300",
    children: [
      u.jsxs("div", {
        className: "mb-1 flex items-center justify-between gap-2",
        children: [
          u.jsx("span", { children: e }),
          u.jsxs("span", { className: "text-neutral-500", children: [Math.round(t * 100), "%"] })
        ]
      }),
      u.jsx(__XenRange, {
        type: "range",
        min: "0",
        max: "1",
        step: "0.01",
        value: t,
        onChange: (o) => n(parseFloat(o.target.value)),
        className: `w-full cursor-pointer ${a}`
      })
    ]
  });
}
function kG({ label: e, value: t, onChange: n, tone: r = "neutral" }) {
  const a =
    r === "violet" ? "border-violet-700/60 text-violet-100" : "border-neutral-700 text-neutral-300";
  return u.jsxs("label", {
    className: "block",
    children: [
      u.jsx("span", { className: "mb-1 block text-xs text-neutral-400", children: e }),
      u.jsxs("select", {
        value: t,
        onChange: (o) => n(o.target.value),
        className: `w-full bg-neutral-950 ${a} border p-1 text-sm`,
        children: [
          u.jsx("option", { value: "normal", children: "Normal" }),
          u.jsx("option", { value: "double", children: "Double Time" }),
          u.jsx("option", { value: "half", children: "Half Time" })
        ]
      })
    ]
  });
}
function PG({ resonanceHotkeyMode: e, onResonanceHotkeyModeChange: t }) {
  return u.jsxs("div", {
    className: "rounded border border-neutral-800 bg-neutral-950/70 p-2 space-y-2",
    children: [
      u.jsx("div", {
        className: "text-[10px] uppercase tracking-widest text-neutral-500",
        children: "Resonance-Hotkeys"
      }),
      u.jsxs("div", {
        className: "flex flex-wrap gap-2 text-xs",
        children: [
          u.jsx("button", {
            type: "button",
            onClick: () => t("material"),
            className: `rounded-sm border px-2 py-1 ${e === "material" ? "border-amber-400/90 bg-cyan-950/40 text-cyan-100 shadow-[0_0_0_1px_rgba(251,191,36,0.25)]" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
            children: "Material Track"
          }),
          u.jsx("button", {
            type: "button",
            onClick: () => t("root-follow"),
            className: `rounded-sm border px-2 py-1 ${e === "root-follow" ? "border-amber-400/90 bg-violet-950/35 text-violet-100 shadow-[0_0_0_1px_rgba(251,191,36,0.25)]" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
            children: "Root Follow"
          }),
          u.jsx("button", {
            type: "button",
            onClick: () => t("particle-classic"),
            className: `rounded-sm border px-2 py-1 ${e === "particle-classic" ? "border-amber-400/90 bg-amber-950/30 text-amber-100 shadow-[0_0_0_1px_rgba(251,191,36,0.25)]" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
            children: "Particles"
          }),
          u.jsx("button", {
            type: "button",
            onClick: () => t("keyboard-extension"),
            className: `rounded-sm border px-2 py-1 ${e === "keyboard-extension" ? "border-amber-400/90 bg-orange-950/30 text-orange-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
            children: "Keyboard Extension"
          })
        ]
      })
    ]
  });
}
