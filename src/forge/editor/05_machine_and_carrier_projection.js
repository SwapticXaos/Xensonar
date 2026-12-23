/**
 * Spectral Forge — Carrier Machine Projection & Listening-Mode Dispatcher
 *
 * Part of js-010-main-bundle. Projects painted spectral carrier figures onto
 * each listening machine (Antonia, Bert, Cecilia, HarmonicXplorE, Spectral Synth).
 */

const BE = {
  "raw-darkpsy-oscillator": {
    machineId: "raw-darkpsy-oscillator",
    status: "wired",
    compositionPresetId: "spectralforge-v2-raw-darkpsy-oscillator",
    emissionMode: "raw_darkpsy_oscillator_direct",
    label: "Raw Oscillator",
    summary:
      "Sending a listening mode without timbre extraction remains active as a raw synthetic direct body.",
    guardrail:
      "Raw Darkpsy is neither a missing donor nor a neutral pigment stub, but its own raw synth interpretation.",
    mayUseDirectSupernoteBuilder: !0,
    shouldBuildSyntheticRootFollow: !0
  },
  "harmonic-xplore-direct-carrier": {
    machineId: "harmonic-xplore-direct-carrier",
    status: "wired",
    compositionPresetId: "spectralforge-v2-harmonic-xplore-direct-carrier",
    emissionMode: "harmonic_xplore_direct_ratio_carrier",
    label: "HarmonicXplorE",
    summary:
      "HarmonicXplorE Direct is active as its own ratio-carrier renderer: alien ratio geometry may substantially reshape the existing Synth Lab sound.",
    guardrail:
      "No Main Room hot path, no burst metrics, and no final Carrier truth; this is a search body for timbre generation.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !0
  },
  "spektral-synthese-body": {
    machineId: "spektral-synthese-body",
    status: "wired",
    compositionPresetId: "spectralforge-v2-spektral-synthese-body",
    emissionMode: "spektral_synthese_descriptor_hx_body",
    label: "Spectral Synthesis",
    summary:
      "Spectral Synthesis is active as a descriptor-informed HarmonicXplorE reading: image metrics modulate series, flavor, spread, and accents.",
    guardrail:
      "Not a Pure Dieter replacement and not a Root Follow parity claim; initially an interpretation/preview body.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !1
  },
  "legacy-supernote-5.69": {
    machineId: "legacy-supernote-5.69",
    status: "wired",
    compositionPresetId: "spectralforge-v2-legacy-supernote-5-69",
    emissionMode: "legacy_5_69_direct_supernote",
    label: "5.69 Legacy",
    summary:
      "The 5.69 direct reading remains resolvable as a legacy/compatibility route but is not the active Antonia.",
    guardrail:
      "Do not route this back into the listening surface as active Antonia or a second Antonia.",
    mayUseDirectSupernoteBuilder: !0,
    shouldBuildSyntheticRootFollow: !0
  },
  "branch-a-line-traffic": {
    machineId: "branch-a-line-traffic",
    status: "wired",
    compositionPresetId: "spectralforge-v2-branch-a-line-traffic",
    emissionMode: "branch_a_line_traffic",
    label: "Antonia",
    summary:
      "Antonia is the Branch-A line-body reading and the only active Antonia listening mode.",
    guardrail:
      "Do not output this as the 5.69 direct interpretation, Bert, Cecilia, or a material body; refactoring must not relabel this sound surface.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !0
  },
  "branch-b573-synth-window": {
    machineId: "branch-b573-synth-window",
    status: "wired",
    compositionPresetId: "spectralforge-v2-b573-synth-window-body",
    emissionMode: "branch_b_5_73_synth_window_body",
    label: "Bert",
    summary:
      "Bert is active as a stretchable synth-prism listening mode: dense carrier columns are translated into synthetic voices with LocalField curves.",
    guardrail:
      "B_5.73 must not again be exposed as Body Listening, the C interval body, or Legacy Supernote.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !0
  },
  "branch-c-interval-body": {
    machineId: "branch-c-interval-body",
    status: "wired",
    compositionPresetId: "spectralforge-v2-interval-window-body",
    emissionMode: "branch_c_interval_window_body",
    label: "Cecilia",
    summary:
      "Cecilia reads dense time-frequency zones as synthetic vocal/polytrace voices with LocalField.",
    guardrail:
      "C must not be replaced by B_5.73 or Legacy Supernote; this path uses interval-window metadata rather than a direct segment-note fallback interpretation.",
    mayUseDirectSupernoteBuilder: !1,
    shouldBuildSyntheticRootFollow: !0
  }
};
function gK(e) {
  return BE[e?.machineId ?? "branch-a-line-traffic"] ?? BE["branch-a-line-traffic"];
}
function uOe() {
  return Object.values(BE).map((e) => ({ ...e }));
}
function dOe(e) {
  const t = hK(e);
  return {
    version: dK,
    sourceIdentity: e.sourceIdentity,
    sourceKind: e.sourceKind,
    durationSec: e.durationSec,
    controlSampleRate: e.controlSampleRate,
    baseHz: e.baseHz,
    curveLength: e.pitchDetuneCents.length,
    pitchDetuneCents: el(e.pitchDetuneCents),
    gainCurve: el(e.gainCurve),
    densityCurve: el(e.densityCurve),
    roughnessCurve: el(e.roughnessCurve),
    presenceCurve: el(e.presenceCurve),
    safety: t
  };
}
function Kb(e, t, n, r = "") {
  return `${e}: [${t.toFixed(3)} ... ${n.toFixed(3)}]${r}`;
}
function mOe(e) {
  return [
    `CarrierLoopBodyCurveReport ${e.version}`,
    `source=${e.sourceIdentity} (${e.sourceKind})`,
    `duration=${e.durationSec.toFixed(3)}s controlRate=${e.controlSampleRate}Hz baseHz=${e.baseHz.toFixed(3)} length=${e.curveLength}`,
    Kb("pitchDetuneCents", e.pitchDetuneCents.min, e.pitchDetuneCents.max, " cents"),
    Kb("gainCurve", e.gainCurve.min, e.gainCurve.max),
    Kb("densityCurve", e.densityCurve.min, e.densityCurve.max),
    Kb("roughnessCurve", e.roughnessCurve.min, e.roughnessCurve.max),
    Kb("presenceCurve", e.presenceCurve.min, e.presenceCurve.max),
    `loopSafe=${e.safety.loopSafe} modulationSafe=${e.safety.modulationSafe}`,
    `warnings=${e.safety.warnings.length ? e.safety.warnings.join(",") : "none"}`
  ].join(`
`);
}
const DE = "carrier-loop-body-shadow-probe-3.2.91.6.9.161";
function pOe(e) {
  return e.sourceIdentity
    ? e.sourceIdentity
    : [
        "branch-c-carrier-loop-body-shadow-probe",
        e.sourcePresetId,
        `duration:${Number.isFinite(e.durationSec) ? e.durationSec.toFixed(4) : "invalid"}`,
        `beats:${Number.isFinite(e.totalBeats) ? e.totalBeats.toFixed(4) : "invalid"}`,
        `base:${Number.isFinite(e.baseHz) ? e.baseHz.toFixed(4) : "invalid"}`,
        DE
      ].join("|");
}
function hOe(e) {
  if (!e.enabled) return null;
  const t = e.controlSampleRate ?? 1e3,
    n = e.pitchRole ?? "body",
    r = pOe(e);
  if (!e.plan)
    return {
      version: DE,
      status: "unavailable",
      sourceReading: "branch-c-interval-window-body-plan",
      sourcePresetId: e.sourcePresetId,
      sourceIdentity: r,
      durationSec: e.durationSec,
      totalBeats: e.totalBeats,
      baseHz: e.baseHz,
      controlSampleRate: t,
      pitchRole: n,
      intervalWindowCount: 0,
      intervalWindowVoiceCount: 0,
      reason: "Branch C interval-window plan was not available for this root-follow build.",
      curveReport: null,
      formattedCurveReport: null
    };
  const a = fK({
      plan: e.plan,
      durationSec: e.durationSec,
      totalBeats: e.totalBeats,
      baseHz: e.baseHz,
      sourcePresetId: e.sourcePresetId,
      sourceIdentity: r,
      controlSampleRate: t,
      pitchRole: n
    }),
    o = dOe(a);
  return {
    version: DE,
    status: "built",
    sourceReading: "branch-c-interval-window-body-plan",
    sourcePresetId: e.sourcePresetId,
    sourceIdentity: a.sourceIdentity,
    durationSec: e.durationSec,
    totalBeats: e.totalBeats,
    baseHz: e.baseHz,
    controlSampleRate: t,
    pitchRole: n,
    intervalWindowCount: e.plan.summary.intervalWindowCount,
    intervalWindowVoiceCount: e.plan.summary.intervalWindowVoiceCount,
    reason:
      "Branch C CarrierLoopBody curve body was built as a shadow probe only; no renderer, transfer path or UI consumed it.",
    curveReport: o,
    formattedCurveReport: mOe(o)
  };
}
const fOe = "carrier-loop-body-root-follow-modulation-plan-3.2.91.6.9.166";
function $b(e) {
  const t = el(e);
  return Number.isFinite(t.max - t.min) ? t.max - t.min : 0;
}
function gOe(e) {
  return e.durationSec <= 0 || e.controlSampleRate <= 0 || e.pitchDetuneCents.length <= 0
    ? "empty-or-invalid-curve-body"
    : e.modulationSafe
      ? "ready-for-shadow-root-follow-modulation"
      : "curve-body-unsafe";
}
function bOe(e) {
  const t = gOe(e);
  return {
    version: fOe,
    sourceIdentity: e.sourceIdentity,
    sourceKind: e.sourceKind,
    durationSec: e.durationSec,
    controlSampleRate: e.controlSampleRate,
    baseHz: e.baseHz,
    curveLength: e.pitchDetuneCents.length,
    anchorPolicy: "live-root-frequency-anchor",
    pitchApplication: "detune-cents-over-live-root",
    gainApplication: "dynamic-fade-over-carrier-loop",
    densityApplication: "density-hint-only",
    phasePolicy: "loop-normalized-phase",
    rootFollowPitchMode: "relative-detune-over-live-anchor",
    preservesPaintedCarrierPitchContour: e.pitchDetuneCents.length > 0,
    preservesPaintedCarrierEnergyContour: e.gainCurve.length === e.pitchDetuneCents.length,
    keepsPitchUnquantized: !0,
    allowsLiveRootFollowBaseModulation: !0,
    renderReady: !1,
    runtimeAttached: !1,
    readiness: t,
    warnings: [...e.warnings],
    axes: [
      {
        id: "pitch-detune-cents",
        sourceCurve: "pitchDetuneCents",
        target: "RootFollow live anchor detune",
        application:
          "Apply the painted Carrier contour as relative cents over the current Root Follow base/root frequency.",
        mutableByLiveRootFollow: !0
      },
      {
        id: "gain",
        sourceCurve: "gainCurve",
        target: "RootFollow dynamic-fade",
        application:
          "Apply the painted Carrier energy contour as a loop-synchronous amplitude/dynamic body.",
        mutableByLiveRootFollow: !1
      },
      {
        id: "density",
        sourceCurve: "densityCurve",
        target: "future RootFollow event-density/orchestration hint",
        application: "Keep density as a non-rendering hint until a safe runtime adapter exists.",
        mutableByLiveRootFollow: !1
      },
      {
        id: "roughness",
        sourceCurve: "roughnessCurve",
        target: "future timbre/roughness modulation hint",
        application: "Keep roughness as a non-rendering hint until a safe timbre adapter exists.",
        mutableByLiveRootFollow: !1
      },
      {
        id: "presence",
        sourceCurve: "presenceCurve",
        target: "future RootFollow focus/presence modulation hint",
        application:
          "Keep presence as a non-rendering focus hint until a safe runtime adapter exists.",
        mutableByLiveRootFollow: !1
      }
    ],
    diagnostics: {
      pitchRangeCents: $b(e.pitchDetuneCents),
      gainRange: $b(e.gainCurve),
      densityRange: $b(e.densityCurve),
      roughnessRange: $b(e.roughnessCurve),
      presenceRange: $b(e.presenceCurve),
      loopSafe: e.loopSafe,
      modulationSafe: e.modulationSafe
    }
  };
}
const yOe = [
  {
    id: "ordered",
    label: "V2 Ordered",
    color: "#a78bfa",
    role: "companion",
    preset: "bowGlass",
    volume: 0.66,
    pan: -0.14
  },
  {
    id: "body",
    label: "V2 Body",
    color: "#38bdf8",
    role: "bass",
    preset: "amberPad",
    volume: 0.72,
    pan: 0.02
  },
  {
    id: "residual",
    label: "V2 Residual",
    color: "#34d399",
    role: "texture",
    preset: "dustTexture",
    volume: 0.48,
    pan: 0.16
  },
  {
    id: "transient",
    label: "V2 Transient",
    color: "#f59e0b",
    role: "aux",
    preset: "woodPulse",
    volume: 0.46,
    pan: -0.02
  }
];
function Qt(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function SOe(e) {
  return Math.max(1, Math.round(Number.isFinite(e) ? e : 1));
}
function AOe(e) {
  return e.anchorsByTime.flat().filter(Boolean);
}
function xOe(e, t = 220) {
  if (!e.length) return t;
  const n = [...e]
      .filter((o) => Number.isFinite(o.centerHz) && o.centerHz > 20)
      .sort((o, i) => i.energy - o.energy),
    r = n.slice(0, Math.min(24, n.length));
  if (!r.length) return t;
  let a =
    r.reduce((o, i) => o + i.centerHz * Math.max(0.001, i.energy), 0) /
    Math.max(
      0.001,
      r.reduce((o, i) => o + Math.max(0.001, i.energy), 0)
    );
  for (; a > 440;) a /= 2;
  for (; a < 110;) a *= 2;
  return Qt(a, 55, 880);
}
function MOe(e) {
  return new Map((e?.cells ?? []).map((t) => [t.id, t]));
}
function bK(e) {
  let t = d_(e.anchor.regime),
    n = Math.max(0.01, e.anchor.energy);
  const r = { ordered: 0, body: 0, residual: 0, transient: 0 };
  for (const o of e.allocationCells ?? []) {
    const i = e.materialCellMap.get(o.cellId);
    i && (r[f8e(i.kind)] += o.weight);
  }
  if (e.binding && e.donorAtlas) {
    const o = new Map(e.donorAtlas.cells.map((i) => [i.id, i]));
    e.binding.donorCellIds.forEach((i, s) => {
      const l = o.get(i),
        c = Math.max(0, e.binding?.weights[s] ?? 0);
      !l || c <= 0.001 || (r[d_(l.regime)] += c * 0.7);
    });
  }
  const a = e.materialInterpretationProfile?.carrierReading.roleWeights;
  if (a) {
    const o = Qt(
      e.materialInterpretationProfile?.carrierReading.donorMaterialLoad ?? 0.35,
      0.12,
      0.62
    );
    ((r.ordered += a.ordered * o),
      (r.body += a.body * o),
      (r.residual += a.residual * o),
      (r.transient += a.transient * o),
      (n += (e.materialInterpretationProfile?.carrierReading.carrierRespect ?? 0) * 0.06));
  }
  return (
    Object.keys(r).forEach((o) => {
      r[o] > n && ((t = o), (n = r[o]));
    }),
    { layer: t, weight: Qt(n, 0.01, 1) }
  );
}
function ROe(e, t) {
  const n = Math.max(1, Math.round(Math.max(1, t) / 36));
  return Math.round(Math.max(0, e.centerBin) / n);
}
function COe(e, t) {
  const n = Qt(t?.densityCompression ?? 0.35, 0, 1),
    r = Math.pow(10, Qt(t?.headroomDb ?? 0, -36, 3) / 20),
    a =
      0.16 +
      e.energy * (0.58 * (1 - n * 0.42)) +
      e.ridgeness * 0.1 +
      e.continuity * 0.12 +
      e.layerWeight * 0.17 +
      Math.min(0.12, e.sampleCount * 0.008);
  return Qt(a * r, 0.04, 0.95);
}
function kOe(e, t, n) {
  const r = Qt(n?.microOffsetStrength ?? 0.34, 0, 1);
  if (r <= 0.001) return 0;
  const a = { ordered: -0.45, body: 0.1, residual: 0.32, transient: -0.18 },
    o = Qt(e.energy * 0.45 + e.ridgeness * 0.25 + Math.min(0.3, e.sampleCount * 0.012), 0, 1),
    i = ((t % 5) - 2) / 2;
  return Qt((a[e.layer] * 0.45 + i * 0.55) * o * r * 0.12, -0.18, 0.18);
}
function POe(e, t) {
  const n = Qt(t?.densityCompression ?? 0.46, 0, 1),
    r = Qt(0.82 + e.continuity * 0.22 + e.ridgeness * 0.12, 0.72, 1.12),
    a = t?.safetyMode === "streng" ? 0.82 : t?.safetyMode === "frei" ? 1.04 : 0.94;
  return Qt(r * a * (1 - n * 0.18), 0.58, 1.1);
}
function IOe(e, t) {
  const n = Qt(t?.stretchElasticity ?? 0.5, 0, 1);
  return e.layer === "transient"
    ? Qt(0.72 + n * 0.18, 0.62, 0.96)
    : e.layer === "residual"
      ? Qt(0.84 + n * 0.3, 0.78, 1.18)
      : Qt(0.88 + n * 0.24 + e.continuity * 0.12, 0.78, 1.22);
}
function oA(e, t) {
  const n = t?.carrierReading.roleWeights;
  if (!n) return 1;
  const r = n[e];
  return Qt(0.82 + r * 0.72, 0.74, 1.18);
}
function Kk(e, t) {
  const n = t?.carrierReading;
  return n
    ? e === "transient"
      ? Qt(0.42 + n.transientPulse * 0.32, 0.38, 0.82)
      : e === "residual"
        ? Qt(0.68 + n.residualDust * 0.22 + n.releaseBias * 0.12, 0.62, 1.05)
        : e === "ordered"
          ? Qt(0.78 + n.carrierRespect * 0.26 + n.releaseBias * 0.12, 0.72, 1.18)
          : Qt(0.74 + n.bodyContinuity * 0.32 + n.releaseBias * 0.1, 0.68, 1.15)
    : e === "transient"
      ? 0.68
      : 1;
}
function EOe(e) {
  const t = e.anchor.clusterId ? "cluster:" + e.anchor.clusterId : "lane:" + e.spectralLane;
  if (e.layer === "transient") {
    const n = Math.max(1, Math.round(e.totalBeats * 2)),
      r = Math.floor(Qt(e.anchor.timeIndex / Math.max(1, e.width), 0, 0.999999) * n);
    return e.layer + ":b" + r + ":" + t;
  }
  return e.layer + ":" + t;
}
function FOe(e) {
  const t = new Map();
  for (const a of e.anchors) {
    if (a.energy <= 0.003 || !Number.isFinite(a.centerHz) || a.centerHz <= 20) continue;
    const o = e.bindingByAnchorId.get(a.id),
      { layer: i, weight: s } = bK({
        anchor: a,
        allocationCells: e.allocationByTime.get(a.timeIndex),
        materialCellMap: e.materialCellMap,
        binding: o,
        donorAtlas: e.donorAtlas,
        materialInterpretationProfile: e.materialInterpretationProfile
      }),
      l = ROe(a, e.height),
      c = EOe({ anchor: a, layer: i, spectralLane: l, width: e.width, totalBeats: e.totalBeats }),
      d = t.get(c) ?? { key: c, layer: i, spectralLane: l, samples: [] };
    (d.samples.push({ anchor: a, layerWeight: s }), t.set(c, d));
  }
  const n = Math.max(1, Math.round(e.width / Math.max(8, e.totalBeats * 2))),
    r = [];
  for (const a of t.values()) {
    const o = a.samples.sort(
      (c, d) => c.anchor.timeIndex - d.anchor.timeIndex || c.anchor.centerHz - d.anchor.centerHz
    );
    let i = [],
      s = -1 / 0;
    const l = () => {
      if (!i.length) return;
      let c = 0,
        d = 0,
        p = 0,
        f = 0,
        b = 0,
        g = 0,
        y = i[0].anchor;
      for (const v of i) {
        const w = Math.max(0.001, v.anchor.energy * v.layerWeight);
        ((c += v.anchor.centerHz * w),
          (d += w),
          (p += v.anchor.energy),
          (f += v.anchor.ridgeness * w),
          (b += v.anchor.continuity * w),
          (g += v.layerWeight * w),
          v.anchor.energy > y.energy && (y = v.anchor));
      }
      const x = Math.min(...i.map((v) => v.anchor.timeIndex)),
        A = Math.max(...i.map((v) => v.anchor.timeIndex)),
        M = `sf-v2-line-${a.key.replace(/[^a-z0-9_-]+/gi, "-")}-${r.length}`;
      (r.push({
        id: M,
        layer: a.layer,
        spectralLane: a.spectralLane,
        startTimeIndex: x,
        endTimeIndex: A,
        centerHz: Qt(c / Math.max(0.001, d), 20, 12e3),
        energy: Qt(p / Math.max(1, i.length), 0, 1),
        continuity: Qt(b / Math.max(0.001, d), 0, 1),
        ridgeness: Qt(f / Math.max(0.001, d), 0, 1),
        layerWeight: Qt(g / Math.max(0.001, d), 0, 1),
        regime: y.regime,
        sampleCount: i.length
      }),
        (i = []));
    };
    for (const c of o)
      (i.length && c.anchor.timeIndex - s > n && l(), i.push(c), (s = c.anchor.timeIndex));
    l();
  }
  return r;
}
function g_(e) {
  const t = Math.max(1, e.endTimeIndex - e.startTimeIndex + 1);
  return (
    e.energy * 0.5 +
    e.continuity * 0.18 +
    e.layerWeight * 0.18 +
    Math.min(0.18, Math.log1p(t) * 0.04) +
    Math.min(0.16, e.sampleCount * 0.006)
  );
}
function TOe(e, t, n, r) {
  if (e.length <= t)
    return [...e].sort((l, c) => l.startTimeIndex - c.startTimeIndex || l.centerHz - c.centerHz);
  const a = new Map(),
    o = Math.max(8, Math.min(64, Math.round(r * 2))),
    i = new Map();
  for (const l of e) {
    const c = (l.startTimeIndex + l.endTimeIndex) / 2,
      d = Math.floor(Qt(c / Math.max(1, n), 0, 0.999999) * o),
      p = i.get(d) ?? [];
    (p.push({ segment: l, score: g_(l) }), i.set(d, p));
  }
  for (const l of [...i.keys()].sort((c, d) => c - d)) {
    const c = (i.get(l) ?? []).sort((d, p) => p.score - d.score);
    for (const d of c.slice(0, 2)) {
      if (a.size >= t) break;
      a.set(d.segment.id, d.segment);
    }
    if (a.size >= t) break;
  }
  const s = e
    .filter((l) => !a.has(l.id))
    .map((l) => ({ segment: l, score: g_(l) }))
    .sort((l, c) => c.score - l.score);
  for (const l of s) {
    if (a.size >= t) break;
    a.set(l.segment.id, l.segment);
  }
  return [...a.values()].sort(
    (l, c) => l.startTimeIndex - c.startTimeIndex || l.centerHz - c.centerHz
  );
}
function LOe(e) {
  if (!e.length) return { start: null, end: null, duration: 0 };
  const t = e
    .map((a) => ({ start: Math.min(a.start, a.end), end: Math.max(a.start, a.end) }))
    .sort((a, o) => a.start - o.start || a.end - o.end);
  let n = 0,
    r = { ...t[0] };
  for (let a = 1; a < t.length; a += 1) {
    const o = t[a];
    o.start <= r.end
      ? (r.end = Math.max(r.end, o.end))
      : ((n += Math.max(0, r.end - r.start)), (r = { ...o }));
  }
  return (
    (n += Math.max(0, r.end - r.start)),
    { start: t[0].start, end: t.reduce((a, o) => Math.max(a, o.end), t[0].end), duration: n }
  );
}
function yK(e) {
  const t = SOe(e.bars),
    n = 4,
    r = Math.max(1, t * n),
    a = Math.max(1, e.skeleton.width || 1),
    o = r / a,
    i = AOe(e.skeleton),
    s = e.carrierIntegralParams ?? null,
    l = gK(e.carrierIntegralRouteSignature),
    c = xOe(i),
    d = null,
    p = new Map(e.bindingPreview.map((Q) => [Q.carrierAnchorId, Q])),
    f = MOe(e.materialField),
    b = y8e(e.materialAllocationPreview),
    g = { ordered: 0, body: 0, residual: 0, transient: 0 },
    y =
      l.machineId === "branch-a-line-traffic" &&
      l.shouldBuildSyntheticRootFollow &&
      e.donorUseMode === "synthetic_pigment",
    x =
      l.machineId === "branch-b573-synth-window" &&
      l.shouldBuildSyntheticRootFollow &&
      e.donorUseMode === "synthetic_pigment",
    A =
      l.machineId === "branch-c-interval-body" &&
      l.shouldBuildSyntheticRootFollow &&
      e.donorUseMode === "synthetic_pigment",
    M = x
      ? Q8e({
          skeleton: e.skeleton,
          bindingByAnchorId: p,
          allocationByTime: b,
          materialCellMap: f,
          materialAllocationPreview: e.materialAllocationPreview,
          donorAtlas: e.donorAtlas,
          materialInterpretationProfile: e.materialInterpretationProfile,
          resolveLayerForAnchor: bK,
          width: a,
          height: Math.max(1, e.skeleton.height || 1),
          totalBeats: r,
          beatsPerColumn: o,
          baseHz: c
        })
      : null,
    v = A
      ? B8e({
          skeleton: e.skeleton,
          bindingPreview: e.bindingPreview,
          donorAtlas: e.donorAtlas,
          materialField: e.materialField,
          materialAllocationPreview: e.materialAllocationPreview,
          materialInterpretationProfile: e.materialInterpretationProfile,
          totalBeats: r,
          baseHz: c
        })
      : null,
    w = e.carrierLoopBodyShadowProbe?.enabled
      ? hOe({
          enabled: !0,
          plan: A ? v : null,
          durationSec: Math.max(0.005, e.durationSec),
          totalBeats: r,
          baseHz: c,
          sourcePresetId: l.compositionPresetId,
          controlSampleRate: e.carrierLoopBodyShadowProbe.controlSampleRate,
          pitchRole: e.carrierLoopBodyShadowProbe.pitchRole,
          sourceIdentity: e.carrierLoopBodyShadowProbe.sourceIdentity
        })
      : null,
    R =
      e.carrierLoopBodyPreviewCandidate?.enabled && A && v
        ? fK({
            plan: v,
            durationSec: Math.max(0.005, e.durationSec),
            totalBeats: r,
            baseHz: c,
            sourcePresetId: l.compositionPresetId,
            sourceIdentity: e.carrierLoopBodyPreviewCandidate.sourceIdentity,
            controlSampleRate: e.carrierLoopBodyPreviewCandidate.controlSampleRate,
            pitchRole: e.carrierLoopBodyPreviewCandidate.pitchRole
          })
        : null,
    k = R ? bOe(R) : null,
    I = s ? Math.max(1, Math.min(512, Math.floor(Math.min(s.maxVoices, s.maxWindows * 4)))) : 128,
    E = (M?.voices ?? [])
      .slice(0, I)
      .map(
        (Q, ne) => (
          (g[Q.layer] += 1),
          {
            id: Q.id + "-" + ne,
            trackId: Q.layer,
            startBeat: Qt(Q.startBeat, 0, r - 0.03125),
            durationBeats: Qt(Q.durationBeats, 0.0625, r),
            gridStepOffset: 0,
            channelIndex: 0,
            octaveOffset: 0,
            velocity: Qt(Q.velocity * oA(Q.layer, e.materialInterpretationProfile), 0.04, 0.92),
            gate: Qt(Q.gate * Kk(Q.layer, e.materialInterpretationProfile), 0.18, 1.25),
            lineId: Q.windowId,
            lineHz: Qt(Q.centerHz, 20, 12e3),
            instrumentPresetOverride: null,
            noteClass: "standard",
            renderSourceKind: "synth-live",
            sourceMaterialId: null,
            anchorHz: Qt(Q.centerHz, 20, 12e3),
            sourceTempoBpm: Math.max(1, e.bpm),
            sourceLoopDurationSec: Math.max(0.005, e.durationSec),
            sampleOffsetSec: null,
            samplePlaybackDurationSec: null,
            fadeInBeats: s?.fadeInBeats ?? 0.055,
            fadeOutBeats: s?.fadeOutBeats ?? 0.14,
            localField: Q.localField,
            spectralWindowMeta: null
          }
        )
      ),
    F = s ? Math.max(1, Math.min(512, Math.floor(Math.min(s.maxVoices, s.maxWindows * 4)))) : 128,
    L = (v?.voices ?? [])
      .slice(0, F)
      .map(
        (Q, ne) => (
          (g[Q.trackId] += 1),
          {
            id: Q.id + "-" + ne,
            trackId: Q.trackId,
            startBeat: Qt(Q.startBeat, 0, r - 0.03125),
            durationBeats: Qt(Q.durationBeats, 0.0625, r),
            gridStepOffset: 0,
            channelIndex: 0,
            octaveOffset: 0,
            velocity: Qt(Q.velocity * oA(Q.trackId, e.materialInterpretationProfile), 0.04, 0.92),
            gate: Qt(Q.gate * Kk(Q.trackId, e.materialInterpretationProfile), 0.18, 1.25),
            lineId: Q.windowId,
            lineHz: Qt(Q.lineHz, 20, 12e3),
            instrumentPresetOverride: null,
            noteClass: "standard",
            renderSourceKind: "synth-live",
            sourceMaterialId: null,
            anchorHz: Qt(Q.lineHz, 20, 12e3),
            sourceTempoBpm: Math.max(1, e.bpm),
            sourceLoopDurationSec: Math.max(0.005, e.durationSec),
            sampleOffsetSec: null,
            samplePlaybackDurationSec: null,
            fadeInBeats: s?.fadeInBeats ?? 0.075,
            fadeOutBeats: s?.fadeOutBeats ?? 0.18,
            localField: Q.localField,
            spectralWindowMeta: Q.spectralWindowMeta
          }
        )
      ),
    B =
      x || A
        ? []
        : FOe({
            anchors: i,
            width: a,
            totalBeats: r,
            height: Math.max(1, e.skeleton.height || 1),
            bindingByAnchorId: p,
            allocationByTime: b,
            materialCellMap: f,
            donorAtlas: e.donorAtlas,
            materialInterpretationProfile: e.materialInterpretationProfile
          }),
    O = e.donorUseMode === "synthetic_pigment" ? 220 : 96,
    T = s ? Math.max(1, Math.min(512, Math.floor(Math.min(s.maxLines, s.maxVoices)))) : O,
    _ = x || A ? [] : TOe(B, T, a, r),
    G = s?.minVoiceDurationBeats ?? null,
    j = s?.fadeInBeats ?? 0,
    N = s?.fadeOutBeats ?? 0,
    W = _.map((Q, ne) => {
      g[Q.layer] += 1;
      const ee = Q.startTimeIndex * o,
        ie = y ? kOe(Q, ne, s) : 0,
        de = Qt(ee + ie, 0, r - 0.03125),
        oe = Math.min(r, (Q.endTimeIndex + 1) * o),
        ue = Q.layer === "transient" ? Math.max(0.0625, o * 1.1) : Math.max(0.25, o * 2.2),
        fe = G !== null ? Math.max(Q.layer === "transient" ? 0.0625 : 0.12, G) : ue,
        he = Math.max(fe, oe - de),
        re = Qt(he, 0.0625, Math.max(0.0625, r - de)),
        le = Kk(Q.layer, e.materialInterpretationProfile),
        Ae = y ? POe(Q, s) : 1,
        ce = y ? IOe(Q, s) : 1,
        ge = Qt(COe(Q, s) * oA(Q.layer, e.materialInterpretationProfile) * Ae, 0.04, 0.98);
      return {
        id: (y ? "branch-a-traffic-" : "") + Q.id + "-" + ne,
        trackId: Q.layer,
        startBeat: de,
        durationBeats: re,
        gridStepOffset: 0,
        channelIndex: 0,
        octaveOffset: 0,
        velocity: ge,
        gate: Qt(le * ce, 0.08, 1.32),
        lineId: y ? "branch-a-traffic|" + Q.id : Q.id,
        lineHz: Qt(Q.centerHz, 20, 12e3),
        instrumentPresetOverride: null,
        noteClass: "standard",
        renderSourceKind: "synth-live",
        sourceMaterialId: null,
        anchorHz: Qt(Q.centerHz, 20, 12e3),
        sourceTempoBpm: Math.max(1, e.bpm),
        sourceLoopDurationSec: Math.max(0.005, e.durationSec),
        sampleOffsetSec: null,
        samplePlaybackDurationSec: null,
        fadeInBeats: y ? Qt(j || 0.025, 0, re * 0.35) : j,
        fadeOutBeats: y ? Qt(N || 0.07, 0, re * 0.4) : N,
        localField: null,
        spectralWindowMeta: null
      };
    }),
    V = x ? E : A ? L : W,
    U = yOe.map((Q) => ({
      id: Q.id,
      label: Q.label,
      color: Q.color,
      instrumentRole: Q.role,
      instrumentPreset: Q.preset,
      patternPresetId: null,
      enabled: g[Q.id] > 0,
      volume: Qt(Q.volume * oA(Q.id, e.materialInterpretationProfile), 0.05, 1),
      pan: Q.pan
    })),
    H = U.map((Q) => ({
      id: Q.id,
      instrumentPreset: Q.instrumentPreset,
      patternPresetId: null,
      enabled: Q.enabled,
      volume: Q.volume,
      pan: Q.pan
    })),
    q =
      U.some(
        (Q) => typeof Q.instrumentPreset == "string" && Q.instrumentPreset.startsWith("sample:")
      ) ||
      V.some(
        (Q) =>
          typeof Q.instrumentPresetOverride == "string" &&
          Q.instrumentPresetOverride.startsWith("sample:")
      ),
    K = LOe(
      V.map((Q) => ({
        start: Q.startBeat,
        end: Math.min(r, Q.startBeat + Q.durationBeats * Qt(Q.gate || 1, 0.05, 2))
      }))
    ),
    Y = V.reduce((Q, ne) => Math.max(Q, ne.durationBeats * Qt(ne.gate || 1, 0.05, 2)), 0),
    J = V.filter((Q) => Q.spectralWindowMeta).length,
    Z = {
      sourceKind: "synth",
      renderMode: "direct",
      anchorGridStep: d,
      synthPattern: {
        bars: t,
        beatsPerBar: n,
        stepsPerBar: 16,
        segmentCount: Math.max(1, Math.round(a / Math.max(1, t))),
        baseHz: c,
        tuning: "floating-frequency",
        repetitionModel: "frequency-ratio",
        activeTrackIds: U.filter((Q) => Q.enabled).map((Q) => Q.id),
        tracks: U,
        notes: V
      },
      synthPatch: {
        compositionPresetId: l.compositionPresetId,
        baseHz: c,
        tuning: "floating-frequency",
        repetitionModel: "frequency-ratio",
        trackPatches: H,
        carrierIntegralTimbre: e.carrierIntegralTimbre ?? null
      },
      formantWindowPlan: null
    },
    te = Qt(K.duration / Math.max(0.001, r), 0, 1),
    X = te >= 0.55 || V.length === 0;
  return {
    config: Z,
    carrierLoopBodyPreviewCandidateCurveSet: R,
    carrierLoopBodyRootFollowModulationPlan: k,
    summary: {
      eligible:
        e.donorUseMode === "synthetic_pigment" &&
        V.length > 0 &&
        !q &&
        l.shouldBuildSyntheticRootFollow,
      mode: V.length > 0 ? "spectralforge_v2_synthetic_event" : "none",
      sourceKind: "synth",
      renderMode: "direct",
      bars: t,
      bpm: Math.max(1, e.bpm),
      beatsPerBar: n,
      durationSec: Math.max(0.005, e.durationSec),
      totalBeats: r,
      coveredStartBeat: K.start,
      coveredEndBeat: K.end,
      coveredDurationBeats: K.duration,
      activeDurationRatio: te,
      maxLineDurationBeats: Y,
      baseHz: c,
      anchorGridStep: d,
      pitchMode: "floating_frequency_signature",
      tuningSource: "spectralforge_v2_carrier_signature",
      tuning: "floating-frequency",
      repetitionModel: "frequency-ratio",
      usesPitchQuantization: !1,
      usesHardcodedTuning: !1,
      trackCount: U.filter((Q) => Q.enabled).length,
      lineCount: V.length,
      noteCount: V.length,
      layerLineCounts: g,
      branchALineTrafficCount: y ? V.length : 0,
      branchALineTrafficMicroOffsetCount: y
        ? V.filter((Q) => typeof Q.lineId == "string" && Q.lineId.startsWith("branch-a-traffic|"))
            .length
        : 0,
      intervalWindowCount: v?.summary.intervalWindowCount ?? 0,
      intervalWindowVoiceCount: v?.summary.intervalWindowVoiceCount ?? 0,
      spectralWindowMetaCount: J,
      b573WindowCount: M?.windowCount ?? 0,
      b573VoiceCount: M?.voices.length ?? 0,
      b573LocalFieldVoiceCount: E.filter((Q) => Q.localField).length,
      b573EmissionMode: M?.emissionMode ?? null,
      usesAudioBuffer: !1,
      usesGranularPlayback: !1,
      usesSamplePresets: q,
      rootFollowPitchMode: "live_frequency_anchor",
      carrierIntegralMachineId: e.carrierIntegralRouteSignature?.machineId ?? null,
      carrierIntegralBodySourceMode: e.carrierIntegralRouteSignature?.bodySourceMode ?? null,
      carrierIntegralParamsHash: e.carrierIntegralRouteSignature?.paramsHash ?? null,
      carrierIntegralRuntimeStatus: l.status,
      carrierIntegralEmissionMode: l.emissionMode,
      carrierLoopBodyShadowProbe: w,
      carrierIntegralParamSummary: s
        ? {
            maxVoices: s.maxVoices,
            maxLines: s.maxLines,
            maxWindows: s.maxWindows,
            fadeInBeats: s.fadeInBeats,
            fadeOutBeats: s.fadeOutBeats,
            densityCompression: s.densityCompression,
            localFieldDepth: s.localFieldDepth,
            stretchElasticity: s.stretchElasticity,
            safetyMode: s.safetyMode
          }
        : null,
      reason: l.shouldBuildSyntheticRootFollow
        ? y && V.length > 0
          ? l.summary +
            " · Linien " +
            V.length +
            "· Micro Offset" +
            V.filter((Q) => typeof Q.lineId == "string" && Q.lineId.startsWith("branch-a-traffic|"))
              .length +
            "."
          : y && V.length === 0
            ? "A line traffic is active, but no guided lines could be derived from this carrier."
            : x && V.length > 0
              ? l.summary +
                "· B_5.73 Windows" +
                (M?.windowCount ?? 0) +
                "· Voices" +
                V.length +
                " · LocalField " +
                E.filter((Q) => Q.localField).length +
                "."
              : x && V.length === 0
                ? "B_5.73 Synth Window is active, but no dense column windows could be derived from this carrier."
                : A && V.length > 0
                  ? l.summary +
                    " · Cecilia-Klangfarbengewebe " +
                    (v?.summary.intervalWindowCount ?? 0) +
                    "Windows ·" +
                    V.length +
                    "Voices."
                  : A && V.length === 0
                    ? "C interval body is active, but no dense windows could be derived from this carrier."
                    : V.length === 0
                      ? "No V2 lines could be derived for Root Follow."
                      : q
                        ? "The plan contains sample presets and is therefore not purely synthetic."
                        : e.donorUseMode === "synthetic_pigment"
                          ? X
                            ? l.summary
                            : "V2 was prepared synthetically, but does not yet cover the full painted bar span."
                          : "Raw Texture V2 remains marked for Root Follow as a granular audio mode."
        : l.guardrail
    }
  };
}
const BOe = { enabled: !0, pitchRole: "body", referenceKind: "cecilia-spectral-weave" };
function DOe(e) {
  return e.request?.enabled === !0
    ? e.request
    : e.machineId === "branch-c-interval-body"
      ? {
          ...BOe,
          sourceIdentity: e.request?.sourceIdentity,
          controlSampleRate: e.request?.controlSampleRate,
          sampleRate: e.request?.sampleRate,
          gain: e.request?.gain,
          harmonicGain: e.request?.harmonicGain,
          roughnessGain: e.request?.roughnessGain,
          loopEdgeFadeMs: e.request?.loopEdgeFadeMs,
          renderDurationSec: e.request?.renderDurationSec
        }
      : null;
}
function DR(e) {
  const { request: t, context: n, spectralData: r } = e,
    a = IR(r, n.durationSec),
    o = qBe(),
    i = lK(o.tensor),
    s = NB(a, i);
  JS({ presetId: "carrier_strict" });
  const l = DOe({ machineId: t.machineId, request: t.carrierLoopBodyPreviewCandidate });
  return {
    rootFollowBuild: yK({
      skeleton: a,
      bindingPreview: s,
      donorAtlas: i,
      materialField: null,
      materialAllocationPreview: null,
      bars: t.snapshot.materialExport.bars,
      bpm: n.previewBpm,
      durationSec: n.durationSec,
      donorUseMode: "synthetic_pigment",
      materialInterpretationProfile: null,
      carrierIntegralParams: n.carrierIntegralParams,
      carrierIntegralRouteSignature: n.routeSignature,
      carrierIntegralTimbre:
        n.machineId === "harmonic-xplore-direct-carrier"
          ? eK(n.synthLab, n.harmonicXplore)
          : yB(n.synthLab),
      carrierLoopBodyPreviewCandidate: l
    }),
    carrierLoopBodyAuditionRequest: l
  };
}
function SK(e) {
  return {
    ok: e.ok,
    played: e.played,
    target: "root-follow-preview",
    projectName: e.projectName,
    machineId: e.machineId,
    machineLabel: e.machineLabel,
    bodySourceMode: e.bodySourceMode,
    routeSummary: e.routeSummary,
    reason: e.reason,
    noteCount: e.noteCount,
    trackCount: e.trackCount,
    branchALineTrafficCount: e.branchALineTrafficCount,
    b573WindowCount: e.b573WindowCount,
    b573VoiceCount: e.b573VoiceCount,
    b573LocalFieldVoiceCount: e.b573LocalFieldVoiceCount,
    intervalWindowCount: e.intervalWindowCount,
    intervalWindowVoiceCount: e.intervalWindowVoiceCount,
    spectralWindowMetaCount: e.spectralWindowMetaCount,
    durationSec: e.durationSec,
    previewDurationSec: e.previewDurationSec,
    valueSource: e.valueSource,
    valueSourceLabel: $U(e.valueSource),
    cacheHit: e.cacheHit
  };
}
function mx(e) {
  return SK({
    ...e,
    noteCount: e.summary.noteCount,
    trackCount: e.summary.trackCount,
    branchALineTrafficCount: e.summary.branchALineTrafficCount,
    b573WindowCount: e.summary.b573WindowCount,
    b573VoiceCount: e.summary.b573VoiceCount,
    b573LocalFieldVoiceCount: e.summary.b573LocalFieldVoiceCount,
    intervalWindowCount: e.summary.intervalWindowCount,
    intervalWindowVoiceCount: e.summary.intervalWindowVoiceCount,
    spectralWindowMetaCount: e.summary.spectralWindowMetaCount
  });
}
function NOe(e) {
  return SK({
    ...e,
    ok: e.played,
    previewDurationSec: e.durationSec,
    noteCount: e.played ? 1 : 0,
    trackCount: e.played ? 1 : 0,
    branchALineTrafficCount: 0,
    b573WindowCount: 0,
    b573VoiceCount: 0,
    b573LocalFieldVoiceCount: 0,
    intervalWindowCount: 0,
    intervalWindowVoiceCount: 0,
    spectralWindowMetaCount: 0
  });
}
function N0(e) {
  const t = e.harmonicXplore;
  return Ti({
    route: "harmonic-xplore-direct-preview-cache-v2-stable-musical-params",
    harmonicXplore: {
      version: t.version,
      profileId: t.profileId,
      seriesType: t.seriesType,
      phase: t.phase,
      count: t.count,
      rolloff: t.rolloff,
      registerFold: t.registerFold,
      detailDensity: t.detailDensity,
      detailMode: t.detailMode
    },
    previewDurationMs: Math.round(e.previewDurationSec * 1e3),
    previewGain: Math.round(e.previewGain * 1e4),
    previewPitchRatio: Math.round(e.previewPitchRatio * 1e4)
  });
}
async function OOe(e) {
  const { request: t, context: n, resultCommonFields: r, spectralData: a } = e,
    { synthLab: o, previewBpm: i, previewGain: s, previewPitchRatio: l, durationSec: c } = n,
    d = nv({
      machineId: t.machineId,
      snapshot: t.snapshot,
      durationSec: Ar,
      previewBpm: i,
      synthLab: o,
      paramsHash: "pure-dieter-raw-render"
    }),
    p = rv({
      machineId: t.machineId,
      snapshot: t.snapshot,
      durationSec: Ar,
      previewBpm: i,
      synthLab: o,
      paramsHash: "pure-dieter-raw-render"
    }),
    f = await RB({
      key: d,
      lineageKey: p,
      spectralData: a,
      durationSec: Ar,
      guardSec: 0.22,
      renderFull: () =>
        xt.renderToBuffer(a, t.snapshot.synthMode, t.snapshot.waveformMix, t.onRenderProgress),
      renderWindow: (b, g) =>
        xt.renderToBuffer(b, t.snapshot.synthMode, t.snapshot.waveformMix, t.onRenderProgress, {
          durationSec: g
        })
    });
  return (
    await xt.playRenderedAudioBufferPreview(f.buffer, {
      lifecycleMode: f.cacheHit
        ? "pure-dieter-cached-rendered-preview"
        : "pure-dieter-rendered-preview",
      playbackRate: (Ar / Math.max(0.05, c)) * l,
      volume: s,
      loopPreview: n.loopPreview,
      onPosition: t.onAudioPosition,
      onEnd: t.onAudioEnd
    }),
    NOe({
      played: !0,
      ...r,
      reason: `Pure Dieter · Rohklang (${n.valueSourceLabel})`,
      cacheHit: f.cacheHit
    })
  );
}
async function zOe(e) {
  const { request: t, context: n, resultCommonFields: r, spectralData: a } = e,
    o = LR(n.synthLab),
    i = t.machineId === "spektral-synthese-body",
    s = nv({
      machineId: t.machineId,
      snapshot: t.snapshot,
      durationSec: n.durationSec,
      previewBpm: n.previewBpm,
      previewPitchSemitones: t.previewPitchSemitones ?? 0,
      synthLab: o,
      paramsHash: i ? jM(a) : N0(n)
    }),
    l = rv({
      machineId: t.machineId,
      snapshot: t.snapshot,
      durationSec: n.durationSec,
      previewBpm: n.previewBpm,
      previewPitchSemitones: t.previewPitchSemitones ?? 0,
      synthLab: o,
      paramsHash: i ? jM(a) : N0(n),
      lineageParamsHash: i ? "spektral-synthese-local-x-v1" : N0(n)
    }),
    c = (b, g, y) => {
      const x = {
        spectralData: b,
        synthLab: o,
        harmonicXplore: n.harmonicXplore,
        durationSec: g,
        previewDurationSec: y,
        rootHz: JU(a, n.previewPitchRatio),
        gain: n.previewGain,
        onProgress: t.onRenderProgress,
        cooperative: !!t.onRenderProgress
      };
      return i ? DB(x) : BR(x);
    },
    d = n.loopPreview ? n.durationSec : n.previewDurationSec,
    p = await TU({
      key: s,
      lineageKey: l,
      spectralData: a,
      durationSec: d,
      guardSec: 0.28,
      renderFull: () => c(a, n.durationSec, d),
      renderWindow: (b, g) => c(b, g, g)
    }),
    f = p.value;
  return (
    await xt.playRenderedAudioBufferPreview(f.buffer, {
      lifecycleMode: p.cacheHit
        ? "harmonic-xplore-direct-carrier-cached-preview"
        : "harmonic-xplore-direct-carrier-rendered-preview",
      volume: n.previewGain,
      loopPreview: n.loopPreview,
      onPosition: t.onAudioPosition,
      onEnd: t.onAudioEnd
    }),
    mx({
      ok: !0,
      played: !0,
      ...r,
      reason: `${i ? "Spectral Synthesis" : "HarmonicXplorE Direct"} · ${f.summary.carrierReading} · ${f.summary.oscillatorCount} partials · series ${f.summary.series.join(":")}`,
      summary: {
        noteCount: f.summary.oscillatorCount,
        trackCount: 1,
        branchALineTrafficCount: 0,
        b573WindowCount: 0,
        b573VoiceCount: 0,
        b573LocalFieldVoiceCount: 0,
        intervalWindowCount: 0,
        intervalWindowVoiceCount: 0,
        spectralWindowMetaCount: f.summary.series.length
      },
      cacheHit: p.cacheHit
    })
  );
}
async function vK(e) {
  const { request, context, spectralData: grid } = e;
  const duration = context.loopPreview ? context.durationSec : context.previewDurationSec,
    sampleRate = 48000,
    descriptor = LB(grid);
  const render = async (data, seconds) =>
    (
      await __forgePolytraceCooperative(
        {
          descriptor: data === grid ? descriptor : undefined,
          spectralData: data,
          durationSec: seconds,
          sampleRate,
          baseHz: e.baseHz,
          gain: e.gain,
          maxVoices: e.maxVoices,
          timbre: e.timbre,
          readerSettings: context.synthLab.readerSettings
        },
        { onProgress: request.onRenderProgress, check: e.check }
      )
    ).buffer;
  // Miniatures have their own bounded result cache. Avoid calculating full
  // project cache identities and partial-render lineage for this transient job.
  if (e.transient)
    return {
      cacheHit: false,
      cacheKey: null,
      rendered: true,
      buffer: await render(grid, duration)
    };
  const params = FE(
    {
      spectralData: grid,
      durationSec: duration,
      sampleRate,
      baseHz: e.baseHz,
      gain: e.gain,
      maxVoices: e.maxVoices,
      timbre: e.timbre,
      readerSettings: context.synthLab.readerSettings
    },
    descriptor
  );
  // For exact Melodic carriers the same thin raster can represent a different
  // structured score (or have been cached earlier without the score at all).
  // Bind BOTH the complete PCM key and the incremental-render lineage to the
  // verified carrier document. A changed score then renders a FULL buffer; a
  // cropped raster without note metadata can never be spliced into that lineage.
  const __cecExact = e.timbre === "vocal" ? __f333ReadCarrier(grid) : null;
  const __cecDoc = __cecExact ? Ti(__cecExact) : null;
  const __cecToken = __cecDoc === null ? null : da(__cecDoc) + "-" + jBe(__cecDoc);
  const common = {
    machineId: request.machineId,
    snapshot: { ...request.snapshot, synthMode: "polytrace", waveformMix: {} },
    durationSec: context.durationSec,
    previewBpm: context.previewBpm,
    previewPitchSemitones: request.previewPitchSemitones ?? 0,
    synthLab: null,
    paramsHash: e.cachePrefix + ":" + params + (__cecToken ? ":carrier-v2:" + __cecToken : "")
  };
  const key = nv(common),
    lineageKey = rv({
      ...common,
      lineageParamsHash: Ti({
        version: "polytrace-local-x-v1",
        cachePrefix: e.cachePrefix,
        baseHz: Math.round(e.baseHz * 100),
        gain: Math.round(e.gain * 1000),
        maxVoices: e.maxVoices,
        timbre: e.timbre,
        readerSettings: xR(e.timbre ?? "acid", context.synthLab.readerSettings),
        ...(__cecToken ? { verifiedMelodicCarrier: __cecToken } : {})
      })
    });
  const result = await RB({
    key,
    lineageKey,
    spectralData: grid,
    durationSec: duration,
    guardSec: e.timbre === "vocal" ? 0.42 : 0.3,
    renderFull: () => render(grid, duration),
    renderWindow: (data, seconds) => render(data, seconds)
  });
  return {
    cacheHit: result.cacheHit,
    cacheKey: key,
    rendered: !result.cacheHit,
    buffer: result.buffer
  };
}
function AK(e) {
  return Number.isFinite(e) && e > 0 ? e : 110;
}
function xK(e) {
  return e === "branch-a-line-traffic"
    ? {
        timbre: "fm",
        gain: 0.46,
        maxVoices: 12,
        cachePrefix: "antonia-fm-polytrace",
        reasonSuffix: "FM"
      }
    : e === "branch-b573-synth-window"
      ? {
          timbre: "acid",
          gain: 0.52,
          maxVoices: 14,
          cachePrefix: "bert-harmonic-polytrace",
          reasonSuffix: "H-PT"
        }
      : e === "branch-c-interval-body"
        ? {
            timbre: "vocal",
            gain: 0.48,
            maxVoices: 16,
            cachePrefix: "cecilia-vocal-polytrace",
            reasonSuffix: "WT-PT"
          }
        : null;
}
async function HOe(e) {
  const { request: t, context: n, resultCommonFields: r, spectralData: a } = e,
    { machine: o, previewBpm: i, previewGain: s, durationSec: l } = n,
    c = DR({ request: t, context: n, spectralData: a }).rootFollowBuild;
  if (!c.summary.eligible)
    return mx({ ok: !1, played: !1, ...r, reason: c.summary.reason, summary: c.summary });
  const d = xK(String(t.machineId));
  if (d) {
    const p = await vK({
      request: t,
      context: n,
      spectralData: a,
      baseHz: AK(c.summary.baseHz * n.previewPitchRatio),
      ...d
    });
    return (
      await xt.playRenderedAudioBufferPreview(p.buffer, {
        lifecycleMode: p.cacheHit ? "cached-rendered-buffer" : "fresh-rendered-buffer",
        volume: s,
        loopPreview: n.loopPreview,
        onPosition: t.onAudioPosition,
        onEnd: t.onAudioEnd
      }),
      mx({
        ok: !0,
        played: !0,
        ...r,
        reason: `${o.shortLabel} · ${d.reasonSuffix} (${c.summary.lineCount} lines).`,
        summary: c.summary,
        cacheHit: p.cacheHit
      })
    );
  }
  return (
    await xt.playRootFollowSynthPreview(c.config, {
      label: o.shortLabel,
      bpm: i,
      bars: t.snapshot.materialExport.bars,
      durationSec: l,
      previewDurationSec: n.previewDurationSec,
      rootHz: c.summary.baseHz * n.previewPitchRatio,
      loopPreview: n.loopPreview,
      onPosition: t.onAudioPosition,
      onEnd: t.onAudioEnd
    }),
    mx({ ok: !0, played: !0, ...r, reason: c.summary.reason, summary: c.summary })
  );
}
const VOe = { maxDeltaBins: 18, maxBandwidthRatio: 3.2, minScore: 0.32, maxLinksPerAnchor: 2 };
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
function px(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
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

/* xen-lazy:lab */

/* xen-lazy:lab */
function CK(e) {
  return {
    ok: e.ok,
    reason: e.reason,
    projectName: e.projectName,
    machineId: e.machineId,
    machineLabel: e.machineLabel,
    bodySourceMode: e.bodySourceMode,
    routeSummary: e.routeSummary,
    config: e.config,
    durationSec: e.durationSec,
    previewDurationSec: e.previewDurationSec,
    baseHz: e.baseHz,
    noteCount: e.counts.noteCount,
    trackCount: e.counts.trackCount,
    branchALineTrafficCount: e.counts.branchALineTrafficCount,
    b573WindowCount: e.counts.b573WindowCount,
    intervalWindowCount: e.counts.intervalWindowCount,
    valueSource: e.valueSource
  };
}
function p_e(e) {
  return CK({
    ...e,
    config: null,
    counts: {
      noteCount: 0,
      trackCount: 0,
      branchALineTrafficCount: 0,
      b573WindowCount: 0,
      intervalWindowCount: 0
    }
  });
}
function kK(e) {
  return CK({
    ...e,
    counts: {
      noteCount: e.summary.noteCount,
      trackCount: e.summary.trackCount,
      branchALineTrafficCount: e.summary.branchALineTrafficCount,
      b573WindowCount: e.summary.b573WindowCount,
      intervalWindowCount: e.summary.intervalWindowCount
    }
  });
}
function h_e(e) {
  return p_e({
    ...e.commonFields,
    ok: !0,
    reason:
      "Pure Dieter · Raw Oscillator uses the rendered raw body when sending; no synthetic Antonia/B/C pattern plan.",
    baseHz: 55
  });
}
function f_e(e) {
  const { request: t, context: n, commonFields: r, spectralData: a } = e,
    { rootFollowBuild: o } = DR({ request: t, context: n, spectralData: a });
  return kK({
    ...r,
    ok: o.summary.eligible,
    reason: o.summary.eligible
      ? `HarmonicXplorE Direct · Root Follow config with its own ratio timbre (${n.synthLab.presetId}).`
      : o.summary.reason,
    config: o.summary.eligible ? o.config : null,
    baseHz: o.summary.baseHz,
    summary: o.summary
  });
}
function g_e(e) {
  const { request: t, context: n, commonFields: r, spectralData: a } = e,
    { rootFollowBuild: o } = DR({ request: t, context: n, spectralData: a });
  return kK({
    ...r,
    ok: o.summary.eligible,
    reason: o.summary.reason,
    config: o.summary.eligible ? o.config : null,
    baseHz: o.summary.baseHz,
    summary: o.summary
  });
}
function PK(e) {
  const t = IB(e),
    n = EB({
      projectName: e.projectName,
      machineId: e.machineId,
      machineLabel: t.machine.shortLabel,
      bodySourceMode: t.bodySourceMode,
      routeSummary: t.machine.summary,
      durationSec: t.durationSec,
      previewDurationSec: t.previewDurationSec,
      valueSource: t.valueSource
    }),
    r = TR(e.snapshot),
    a = { request: e, context: t, commonFields: n, spectralData: r };
  switch (FB(e.machineId)) {
    case "pure-dieter-raw-rendered":
      return h_e(a);
    case "harmonic-xplore-direct":
      return f_e(a);
    case "synthetic-root-follow":
    default:
      return g_e(a);
  }
}
async function IK(e) {
  const t = IB(e),
    n = EB({
      projectName: e.projectName,
      machineId: e.machineId,
      machineLabel: t.machine.shortLabel,
      bodySourceMode: t.bodySourceMode,
      routeSummary: t.machine.summary,
      durationSec: t.durationSec,
      previewDurationSec: t.previewDurationSec,
      valueSource: t.valueSource
    }),
    r = TR(e.snapshot),
    a = { request: e, context: t, resultCommonFields: n, spectralData: r };
  switch (FB(e.machineId)) {
    case "pure-dieter-raw-rendered":
      return OOe(a);
    case "harmonic-xplore-direct":
      return zOe(a);
    case "synthetic-root-follow":
    default:
      return HOe(a);
  }
}
const y_e = 6,
  S_e = 180;
function v_e(e) {
  return `${e.entryId}:${e.machineId}:${e.valueSource}`;
}
function A_e(e) {
  return e.valueSource === "right-override"
    ? {
        valueSource: e.valueSource,
        selectionOverride: { ...e.selection, machineId: e.machineId, source: "user" },
        synthLabOverride: e.synthLab,
        harmonicXploreOverride: e.harmonicXplore
      }
    : { valueSource: e.valueSource };
}
function OB(e) {
  return {
    projectName: e.projectName,
    snapshot: e.snapshot,
    machineId: e.machineId,
    maxPreviewDurationSec: y_e,
    previewPitchSemitones: e.previewPitchSemitones,
    previewGain: e.previewGain,
    previewBpm: e.previewBpm,
    loopPreview: !!e.loopPreview,
    onAudioPosition: e.onAudioPosition,
    onAudioEnd: e.onAudioEnd,
    onRenderProgress: e.onRenderProgress,
    ...A_e({
      machineId: e.machineId,
      valueSource: e.valueSource,
      selection: e.selection,
      synthLab: e.synthLab,
      harmonicXplore: e.harmonicXplore
    })
  };
}
function x_e(e) {
  return {
    selectionPatch: { machineId: e.machineId, source: "user" },
    lastPreviewMachineId: e.machineId,
    auditionValueSource: "right-override"
  };
}
function M_e(e) {
  return !!e.lastPreviewMachineId && e.auditionBusyKey === null;
}
async function EK(e) {
  const rendered = await __f333RenderHearing(
    OB({ ...e, projectName: e.snapshot.materialExport.name, valueSource: "right-override" })
  );
  return {
    warmed: true,
    cacheHit: rendered.cacheHit,
    cacheKey: rendered.cacheKey,
    rendered: !rendered.cacheHit,
    machineId: e.machineId
  };
}
/* xen-lazy:lab */
function n0(e) {
  return {
    identity: e.identity,
    routeKind: e.identity.routeKind,
    reason: e.reason,
    loopPreview: e.loopPreview ?? !1,
    createdAt: e.createdAt ?? Date.now()
  };
}
function w_e(e) {
  return e === "spectral" || e === "basis-hearing";
}
function R_e(e) {
  return e === "spectral" || e === "basis-hearing";
}
function C_e(e, t) {
  return e === "basis-hearing"
    ? t
      ? "Listening mode waiting for control release"
      : "Listening mode waiting for controls to settle"
    : t
      ? "Preview is waiting for tool release"
      : "Preview is waiting for an idle tool moment";
}
function k_e(e) {
  return Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0));
}
function zB(e) {
  return (
    e.currentRequest.routeKind !== "none" && e.preparedRequestKey === e.currentRequest.requestKey
  );
}
function P_e(e, t, n) {
  switch (e.kind) {
    case "ready":
    case "playing":
    case "prewarming":
    case "scheduled":
      return e.routeKind === t && e.requestKey === n;
    case "stale":
      return e.routeKind === t && e.currentKey === n;
    case "error":
      return e.routeKind === t && e.requestKey === n;
    case "idle":
    case "dirty":
    default:
      return !1;
  }
}
function I_e(e) {
  return (
    e.kind === "dirty" ||
    e.kind === "scheduled" ||
    e.kind === "prewarming" ||
    e.kind === "stale" ||
    e.kind === "error"
  );
}
function E_e(e) {
  const t = zB({ currentRequest: e.currentRequest, preparedRequestKey: e.preparedRequestKey }),
    n = P_e(e.sessionState, e.currentRequest.routeKind, e.currentRequest.requestKey),
    r = I_e(e.sessionState),
    a = t && (!n || !r || e.sessionState.kind === "ready" || e.sessionState.kind === "playing"),
    o = e.rendering || e.prewarmRendering,
    i = k_e(e.rendering ? e.renderProgress : e.prewarmProgress),
    s = o && (e.rendering || (!a && !e.isPlaying)),
    l = s ? Math.max(4, Math.min(99, Math.round(i * 100))) : 0;
  return {
    status:
      e.isPlaying && e.sessionState.kind === "playing"
        ? "playing"
        : a
          ? "prepared"
          : s
            ? "preparing"
            : n && e.sessionState.kind === "stale"
              ? "stale"
              : n && r
                ? "blocked"
                : "idle",
    readyForImmediatePlay: a,
    renderFillActive: s,
    renderFillPercent: l
  };
}
function F_e(e) {
  const t = E_e(e);
  return {
    readyForImmediatePlay: t.readyForImmediatePlay,
    renderFillActive: t.renderFillActive,
    renderFillPercent: t.renderFillPercent
  };
}
const T_e = {
    materialspur: "materialspur-export",
    "root-follow-loop": "root-follow-export",
    "loop-track-direct": "loop-track-direct-export",
    "melodic-pink-lane": "melodic-pink-export"
  },
  L_e = {
    "materialspur-export": "materialspur",
    "root-follow-export": "root-follow-loop",
    "loop-track-direct-export": "loop-track-direct",
    "melodic-pink-export": "melodic-pink-lane"
  },
  jB = "spectralforge-raw-oscillator-material",
  GM = "raw-oscillator-material",
  y_ = "spectralforge-carrier-integral-granular-material",
  NR = "spectralforge-carrier-integral-rendered-material",
  B_e = "spectralforge-carrier-integral";
function D_e(e) {
  return L_e[e] ?? null;
}
function N_e(e) {
  return T_e[e] ?? null;
}
const O_e = new Set([
  "raw-darkpsy-oscillator",
  "harmonic-xplore-direct-carrier",
  "spektral-synthese-body"
]);
function __e(e, t) {
  return e === "raw-darkpsy-oscillator" ||
    e === "spektral-synthese-body" ||
    t === "rendered-material-body"
    ? {
        destination: "root-follow-loop",
        targetId: "root-follow-export",
        routeKind: t,
        signalKind: "raw-audio-body",
        defaultElasticity: "raw-granular-elastic",
        allowedElasticities: ["raw-granular-elastic", "raw-tape-coupled"],
        defaultIsTimeElastic: !0,
        canChooseElasticity: !0,
        tradeoff: "pitch-time-independent-raw-stretch",
        summary:
          e === "spektral-synthese-body"
            ? "Spectral Synthesis enters Root Follow as a rendered descriptor/accent sound body; no synthetic plan that loses the image-descriptor layer."
            : "Rendered/raw audio body can enter the Root Follow Loop; granular time-pitch elasticity is the default.",
        guardrail:
          e === "spektral-synthese-body"
            ? "Spectral Synthesis Root Follow must preserve the heard buffer as a material body until a dedicated descriptor-synthetic Root Follow plan exists."
            : "Raw Audio in Root Follow must preserve the distinction between granular elasticity and tape-like pitch/time coupling."
      }
    : {
        destination: "root-follow-loop",
        targetId: "root-follow-export",
        routeKind: t,
        signalKind: "synthetic-carrier-body",
        defaultElasticity: "synthetic-time-elastic",
        allowedElasticities: ["synthetic-time-elastic"],
        defaultIsTimeElastic: !0,
        canChooseElasticity: !1,
        tradeoff: "root-follow-synthetic-default",
        summary: "Synthetic carrier readings are time-elastic by default in Root Follow Loop.",
        guardrail: "Root Follow synth paths must not be treated as rigid rendered audio loops."
      };
}
function z_e(e, t) {
  const n = e === "raw-darkpsy-oscillator";
  return {
    destination: "materialspur",
    targetId: "materialspur-export",
    routeKind: t,
    signalKind: n || t === "rendered-material-body" ? "raw-audio-body" : "synthetic-carrier-body",
    defaultElasticity: "fixed-rendered-audio",
    allowedElasticities: ["fixed-rendered-audio"],
    defaultIsTimeElastic: !1,
    canChooseElasticity: !1,
    tradeoff: "material-track-fixed-render",
    summary: n
      ? "Pure Dieter is rendered for Material Track as an audible raw-material WAV body."
      : "Material Track receives a stable audible material entry; Root Follow elasticity remains separate.",
    guardrail:
      "Sending to Material Track and sending to Root Follow are two distinct target routes; neither may silently replace the other."
  };
}
function j_e(e) {
  return {
    destination: "loop-track-direct",
    targetId: "loop-track-direct-export",
    routeKind: e,
    signalKind: "synthetic-carrier-body",
    defaultElasticity: "synthetic-time-elastic",
    allowedElasticities: ["synthetic-time-elastic", "fixed-rendered-audio"],
    defaultIsTimeElastic: !0,
    canChooseElasticity: !0,
    tradeoff: "root-follow-synthetic-default",
    summary: "Direct loop-track export for raw synthetic carrier bodies.",
    guardrail: "Raw Oscillator must not disappear merely because no donor/timbre step preceded it."
  };
}
function G_e(e, t) {
  const n = O_e.has(e);
  return {
    destination: "melodic-pink-lane",
    targetId: "melodic-pink-export",
    routeKind: t,
    signalKind: n ? "raw-audio-body" : "synthetic-carrier-body",
    defaultElasticity: n ? "raw-granular-elastic" : "synthetic-time-elastic",
    allowedElasticities: n
      ? ["raw-granular-elastic", "raw-tape-coupled"]
      : ["synthetic-time-elastic"],
    defaultIsTimeElastic: !0,
    canChooseElasticity: n,
    tradeoff: n ? "pitch-time-independent-raw-stretch" : "root-follow-synthetic-default",
    summary:
      e === "harmonic-xplore-direct-carrier"
        ? "Pink Track receives HarmonicXplorE as a rendered Raw Audio material body; no synthetic reinterpretation of the pink track."
        : e === "spektral-synthese-body"
          ? "Pink Track receives Spectral Synthesis as a rendered descriptor/accent sound body; no synthetic reinterpretation of the pink track."
          : n
            ? "Pink Track receives a raw/granular material body; not an Audio Paint field clip."
            : "Pink Track receives a Carrier Integral field clip; the synth remains synthetic and is not indiscriminately granularized.",
    guardrail:
      "Hybrid loop outputs must not be granularized indiscriminately; source and elasticity must remain identifiable per element."
  };
}
function FK(e) {
  const t = mo(e.machineId),
    n = N_e(e.destination);
  return !n || !t.targetSupport[n]
    ? null
    : e.destination === "root-follow-loop"
      ? __e(t.id, t.rootFollowRoute)
      : e.destination === "materialspur"
        ? z_e(t.id, t.materialRoute)
        : e.destination === "loop-track-direct"
          ? j_e(t.materialRoute)
          : G_e(t.id, t.materialRoute);
}
function H_e(e) {
  return ["materialspur", "root-follow-loop", "loop-track-direct", "melodic-pink-lane"]
    .map((t) => FK({ machineId: e, destination: t }))
    .filter((t) => t !== null);
}
function kg(e, t) {
  return {
    machineId: e.machine.id,
    targetId: e.targetId,
    destination: e.destination,
    contract: e.contract,
    ...t
  };
}
const V_e = ["raw-darkpsy-oscillator", "harmonic-xplore-direct-carrier", "spektral-synthese-body"],
  W_e = new Set(V_e),
  q_e = {
    "raw-darkpsy-oscillator": {
      machineId: "raw-darkpsy-oscillator",
      materialEntryKind: "raw-oscillator-material",
      sourceVersion: "spectralforge-pure-dieter-raw-melodic-material-3.2.91.7.5.77",
      renderModePrefix: "pure-dieter-raw-melodic-material",
      stableIdPrefix: "pure-dieter-raw-melodic-material",
      workspaceOrigin: jB,
      summary:
        "Pure Dieter is passed to the pink track as a rendered raw-material body; no Antonia/B/C conversion and no Audio Paint field clip.",
      guardrail:
        "Pure Dieter may reach the pink track only as a raw-audio material body; no synthetic CarrierLoopBody adapter and no reinterpretation as an Audio Paint field clip.",
      uiTitle: "Pure Dieter is passed to Melodic Loop as a rendered Raw Audio material body.",
      uiButtonLabel: "Send to Melodic Loop",
      uiPanelSummary: "opens the Melodic Loop import menu · Raw Audio mode available",
      uiPanelDetail: "Pure Dieter enters the pink track as a Raw Audio material body."
    },
    "harmonic-xplore-direct-carrier": {
      machineId: "harmonic-xplore-direct-carrier",
      materialEntryKind: "carrier-granular-material",
      sourceVersion: "spectralforge-harmonic-xplore-raw-melodic-material-3.2.91.7.5.150",
      renderModePrefix: "harmonic-xplore-raw-melodic-material",
      stableIdPrefix: "harmonic-xplore-raw-melodic-material",
      workspaceOrigin: y_,
      summary:
        "HarmonicXplorE is passed to the pink track as the most recently heard direct-renderer sound body; no Pure Dieter fallback.",
      guardrail:
        "The HarmonicXplorE melodic handoff must preserve the heard ratio/sound body as audio; no synthetic pink-track reinterpretation, no Audio Paint field clip, and no Pure Dieter raw path.",
      uiTitle:
        "HarmonicXplorE is passed to Melodic Loop as the last-heard Raw Audio material body.",
      uiButtonLabel: "Send to Melodic Loop",
      uiPanelSummary: "opens the Melodic Loop import menu · Raw Audio mode available",
      uiPanelDetail: "HarmonicXplorE enters the pink track as a rendered Raw Audio material body."
    },
    "spektral-synthese-body": {
      machineId: "spektral-synthese-body",
      materialEntryKind: "carrier-granular-material",
      sourceVersion: "spectralforge-spektral-synthese-raw-melodic-material-3.2.91.7.7.8",
      renderModePrefix: "spektral-synthese-raw-melodic-material",
      stableIdPrefix: "spektral-synthese-raw-melodic-material",
      workspaceOrigin: y_,
      summary:
        "Spectral Synthesis is passed to the pink track as the heard descriptor/accent sound body; no HX or Pure Dieter fallback.",
      guardrail:
        "The Spectral Synthesis melodic handoff must preserve the rendered descriptor buffer as audio; the image-descriptor and accent layer must not disappear inside a generic synthetic pink-track adapter.",
      uiTitle:
        "Spectral Synthesis is passed to Melodic Loop as the last-heard Raw Audio material body.",
      uiButtonLabel: "Send to Melodic Loop",
      uiPanelSummary: "opens the Melodic Loop import menu · Raw Audio mode available",
      uiPanelDetail:
        "Spectral Synthesis enters the pink track as a rendered descriptor/accent sound body."
    }
  };
function Q_e(e) {
  return W_e.has(e);
}
function GB(e) {
  return Q_e(e) ? q_e[e] : null;
}
function U_e(e) {
  const t = GB(e.machine.id);
  if (!t) throw new Error(`Raw melodic material handoff is not defined for ${e.machine.id}.`);
  return kg(e, {
    materialEntryKind: t.materialEntryKind,
    renderSource: "raw-spectral-buffer",
    rootFollowConfigKind: "none",
    melodicHandoffKind: "raw-material",
    usesAudioPaintImportDetail: !0,
    clearsAudioPaintPendingHandoff: !0,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: t.sourceVersion,
    renderModePrefix: t.renderModePrefix,
    stableIdPrefix: t.stableIdPrefix,
    workspaceOrigin: t.workspaceOrigin,
    projectionMode: "grained",
    rootFollowMembershipConfig: "none",
    requiresAudibleRenderedBody: !0,
    summary: t.summary,
    guardrail: t.guardrail
  });
}
function K_e(e) {
  return u3e(e).bodyKind === "raw-material-body" ? "raw-direct-body" : "synthetic-artifact-body";
}
function $_e(e) {
  return U_e(e);
}
function X_e(e) {
  const { machine: t } = e;
  return kg(e, {
    materialEntryKind: "audio-paint-field-clip",
    renderSource: "root-follow-config-buffer",
    rootFollowConfigKind: "none",
    melodicHandoffKind: "audio-paint-field",
    usesAudioPaintImportDetail: !0,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !0,
    sourceVersion: "spectralforge-carrier-integral-audio-paint-core-six-7.7.43",
    renderModePrefix: "carrier-integral",
    stableIdPrefix: "carrier-integral",
    workspaceOrigin: B_e,
    projectionMode: "scattered",
    rootFollowMembershipConfig: "none",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} is handed to the pink track as a Carrier Integral field clip; the import dialog decides the variant reading.`,
    guardrail: "Audio Paint field clips must not additionally carry old raw-material handoffs."
  });
}
function Y_e(e) {
  const { machine: t } = e,
    n = t.id === "raw-darkpsy-oscillator";
  return kg(e, {
    materialEntryKind: n ? "raw-oscillator-material" : "carrier-rendered-material",
    renderSource: n ? "raw-spectral-buffer" : "root-follow-config-buffer",
    rootFollowConfigKind: "material-flowing",
    melodicHandoffKind: "none",
    usesAudioPaintImportDetail: !1,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: n
      ? "spectralforge-raw-carrier-material-6.8.39"
      : "spectralforge-carrier-integral-rendered-material-core-six-7.7.43",
    renderModePrefix: n ? GM : "carrier-integral-rendered-material",
    stableIdPrefix: n ? GM : "carrier-integral-rendered-material",
    workspaceOrigin: n ? jB : NR,
    projectionMode: "grained",
    rootFollowMembershipConfig: "material-flowing",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} goes to Root Follow as a material body; Root Follow reads it through material/granular elasticity.`,
    guardrail:
      "Material-body Root Follow must not silently switch into the synthetic Antonia/Bert/Cecilia plan."
  });
}
function J_e(e) {
  const { machine: t } = e;
  return kg(e, {
    materialEntryKind: "carrier-rendered-material",
    renderSource: "root-follow-config-buffer",
    rootFollowConfigKind: "artifact-config",
    melodicHandoffKind: "none",
    usesAudioPaintImportDetail: !1,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: "spectralforge-carrier-integral-rendered-material-core-six-7.7.43",
    renderModePrefix: "carrier-integral-rendered-material",
    stableIdPrefix: "carrier-integral-rendered-material",
    workspaceOrigin: NR,
    projectionMode: "grained",
    rootFollowMembershipConfig: "artifact-config",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} goes into the bank with its own synthetic Root Follow plan.`,
    guardrail:
      "Synthetic Carrier interpretations must not alias as Raw/Pure Dieter material bodies."
  });
}
function S_(e) {
  const { machine: t } = e,
    n = t.id === "raw-darkpsy-oscillator";
  return kg(e, {
    materialEntryKind: n ? "raw-oscillator-material" : "carrier-rendered-material",
    renderSource: n ? "raw-spectral-buffer" : "root-follow-config-buffer",
    rootFollowConfigKind: "none",
    melodicHandoffKind: "none",
    usesAudioPaintImportDetail: !1,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: n
      ? "spectralforge-raw-carrier-material-6.8.39"
      : "spectralforge-carrier-integral-rendered-material-core-six-7.7.43",
    renderModePrefix: n ? GM : "carrier-integral-rendered-material",
    stableIdPrefix: n ? GM : "carrier-integral-rendered-material",
    workspaceOrigin: n ? jB : NR,
    projectionMode: "grained",
    rootFollowMembershipConfig: "none",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} is registered as an audible Material Track WAV body.`,
    guardrail:
      "Material Track entries from the lab library must be audible WAV bodies, not empty Audio Paint shells."
  });
}
function v_(e) {
  const { machine: t } = e;
  return kg(e, {
    materialEntryKind: "carrier-rendered-material",
    renderSource: "root-follow-config-buffer",
    rootFollowConfigKind: "none",
    melodicHandoffKind: "none",
    usesAudioPaintImportDetail: !1,
    clearsAudioPaintPendingHandoff: !1,
    clearsRawMaterialPendingHandoff: !1,
    sourceVersion: "spectralforge-carrier-integral-rendered-material-core-six-7.7.43",
    renderModePrefix: "carrier-integral-rendered-material",
    stableIdPrefix: "carrier-integral-rendered-material",
    workspaceOrigin: NR,
    projectionMode: "grained",
    rootFollowMembershipConfig: "none",
    requiresAudibleRenderedBody: !0,
    summary: `${t.shortLabel} uses the rendered material-body path.`,
    guardrail: "Non-explicit targets must not trigger hidden Melodic or Root Follow handoffs."
  });
}
