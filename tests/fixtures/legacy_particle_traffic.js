// Frozen production JavaScript before TS-MOD-34 (particle traffic). Parity reference only.
const yS = (e, t, n = 1) => {
    const r = Math.max(1, e),
      a = Math.max(1, Math.min(256, Math.round(Number.isFinite(t) ? t : 16))),
      o = Math.max(0.125, Math.min(16, Number.isFinite(n) ? n : 1));
    return ((240 / r) * o) / a;
  };
const au = "balanced";
const FH = "legacy";
function nhe(e) {
  const t = [16, 24, 27, 32, 64].includes(e ?? 16) ? String(e ?? 16) : "other";
  return {
    stylePresetId: au,
    particlePresetId: au,
    waveStarterPresetId: au,
    rootFollow: {
      sourcePresetId: au,
      quantization: {
        mode: "fallback",
        grid: "32",
        customSegmentsPerBar: 32,
        fallbackPressureFloor: 0.72,
        fallbackFullPressure: 0.94,
        holdLastValidUnderLoad: !0,
        catchUpOnGrid: !0
      },
      overloadStrategy: "continue-last-valid",
      preserveTransportContinuity: !0,
      preserveLastValidPitch: !0,
      densityReductionUnderLoad: 0.12,
      lateGrainStrategy: "smear",
      staleWindowMs: 96,
      preventCatchUpStorm: !0,
      voiceEngineMode: FH
    },
    particles: {
      passThroughCount: 5,
      denseFrameMaxIntents: 10,
      strongGainThreshold: 0.68,
      diversityBonus: 0.075,
      staleWindowMs: 32,
      catchUpStrategy: "smear",
      timeBasis: "hybrid",
      intentMode: "diverse",
      crisisMode: "quantization-loosening",
      smoothBeforeThin: !0,
      maxMicroDelayMs: 14,
      pyramidMaxSubdivision: 1,
      liberationMaxEventsPerWindow: 6,
      ambientMotion: {
        mode: "gentle",
        enabled: !0,
        minAmbientMotionScale: 0.82,
        attackMs: 650,
        releaseMs: 1100,
        preserveRingWaveMotion: !0,
        preserveImpactImpulse: !0,
        impactPreserveWindowMs: 180
      },
      loadReduction: {
        mode: "soft-taper",
        enabled: !0,
        pressureFloor: 0.78,
        fullEffectPressure: 0.96,
        minAudioIntentScale: 0.78,
        minFlushAdmissionScale: 0.78,
        preserveStrongImpacts: !0,
        smoothAfterCrisisDistribution: !0
      },
      quantization: {
        mode: "fallback",
        grid: t,
        customSegmentsPerBar: e ?? 16,
        fallbackPressureFloor: 0.72,
        fallbackFullPressure: 0.94,
        holdLastValidUnderLoad: !0,
        catchUpOnGrid: !0
      },
      preserveStrongImpacts: !0,
      preferDiverseImpacts: !0,
      sourcePresetId: au
    },
    waveStarter: {
      sourcePresetId: au,
      admissionMode: "defer",
      maxDeferralMs: 8,
      staleDropMs: 18,
      preserveStrongAttacks: !0,
      specialPathIsolation: {
        holdGestureLoopWorkletBridge: !0,
        holdGestureLegacyFallback: !0,
        deferredSlot: !0,
        staleFailoverCandidates: !0,
        workletShadowMirroring: !1,
        liveReports: !0
      }
    }
  };
}
const TH = {
    nominalFrameMs: 1e3 / 60,
    fixedStepMs: 1e3 / 120,
    droppedFrameHintMs: 1e3 / 42,
    hardResetGapMs: 180,
    maxFrameContributionMs: 96,
    maxSubstepsPerFrame: 8,
    maxResidualMs: 1e3 / 120
  };
function ohe() {
  return {
    lastFrameMs: null,
    accumulatorMs: 0,
    lastRawFrameMs: TH.nominalFrameMs,
    droppedFrameHint: !1
  };
}
function ihe(e, t) {
  const n = TH,
    r = e.lastFrameMs,
    a = finiteOr(t, r ?? 0);
  e.lastFrameMs = a;
  const o = n.fixedStepMs / n.nominalFrameMs;
  if (r === null || !Number.isFinite(r))
    return (
      (e.accumulatorMs = 0),
      (e.lastRawFrameMs = n.nominalFrameMs),
      (e.droppedFrameHint = !1),
      {
        steps: [{ nowMs: a, stepMs: n.fixedStepMs, motionScale: o }],
        rawFrameMs: n.nominalFrameMs,
        renderAlpha: 1,
        reset: !0,
        droppedFrameHint: !1,
        spiralGuarded: !1,
        stepMs: n.fixedStepMs,
        motionScale: o
      }
    );
  const i = Math.max(0, a - r),
    s = i >= n.hardResetGapMs,
    l = i >= n.droppedFrameHintMs && !s;
  if (s)
    return (
      (e.accumulatorMs = 0),
      (e.lastRawFrameMs = i),
      (e.droppedFrameHint = !1),
      {
        steps: [{ nowMs: a, stepMs: n.fixedStepMs, motionScale: o }],
        rawFrameMs: i,
        renderAlpha: 1,
        reset: !0,
        droppedFrameHint: !1,
        spiralGuarded: !0,
        stepMs: n.fixedStepMs,
        motionScale: o
      }
    );
  const c = clampNum(i, 0, n.maxFrameContributionMs);
  e.accumulatorMs += c;
  const d = Math.floor(e.accumulatorMs / n.fixedStepMs),
    p = Math.min(d, n.maxSubstepsPerFrame),
    f = d > n.maxSubstepsPerFrame || i > n.maxFrameContributionMs,
    b = [];
  for (let g = 0; g < p; g += 1) {
    const y = a - (p - g - 1) * n.fixedStepMs;
    b.push({ nowMs: y, stepMs: n.fixedStepMs, motionScale: o });
  }
  return (
    (e.accumulatorMs -= p * n.fixedStepMs),
    f && (e.accumulatorMs = Math.min(e.accumulatorMs, n.maxResidualMs)),
    (e.lastRawFrameMs = i),
    (e.droppedFrameHint = l),
    {
      steps: b,
      rawFrameMs: i,
      renderAlpha: clampNum(e.accumulatorMs / n.fixedStepMs, 0, 1),
      reset: !1,
      droppedFrameHint: l,
      spiralGuarded: f,
      stepMs: n.fixedStepMs,
      motionScale: o
    }
  );
}
function LH(e, t) {
  return e === "16"
    ? 16
    : e === "24"
      ? 24
      : e === "27"
        ? 27
        : e === "32"
          ? 32
          : e === "64"
            ? 64
            : Math.round(clampFinite(Number(t ?? 32), 1, 256));
}
function fhe(e) {
  return ((60 / clampFinite(e.bpm, 20, 320)) * 4) / LH(e.grid, e.customSegmentsPerBar);
}
function BH(e, t, n) {
  const r = e ?? {
      mode: "fallback",
      grid: "32",
      customSegmentsPerBar: 32,
      fallbackPressureFloor: 0.72
    },
    a = clampFinite(t, 0, 1),
    o = clampFinite(r.fallbackPressureFloor, 0, 1);
  if (!(r.mode === "strict" || (r.mode === "fallback" && a >= o)) || r.mode === "off")
    return { active: !1, stepSec: null, segmentsPerBar: null, pressure: a };
  const s = LH(r.grid, r.customSegmentsPerBar);
  return {
    active: !0,
    stepSec: fhe({ bpm: n, grid: r.grid, customSegmentsPerBar: r.customSegmentsPerBar }),
    segmentsPerBar: s,
    pressure: a
  };
}
function e3(e, t, n) {
  return Math.floor((e - t) / Math.max(0.001, n));
}
function ghe(e) {
  const t = Number.isFinite(e.liveValue) ? e.liveValue : (e.state.value ?? 220),
    n = BH(e.policy, e.pressureBias, e.bpm);
  if (
    ((e.policy?.mode ?? "fallback") === "fallback" &&
      n.active &&
      n.pressure >= clampFinite(e.policy?.fallbackFullPressure ?? 0.94, 0, 1) &&
      n.segmentsPerBar !== null &&
      ((n.segmentsPerBar = Math.max(1, Math.floor(n.segmentsPerBar / 2))),
      (n.stepSec = ((60 / clampFinite(e.bpm, 20, 320)) * 4) / n.segmentsPerBar)),
    !n.active || !n.stepSec)
  )
    return (
      (e.state.value = t),
      (e.state.lastAcceptedTimeSec = e.nowSec),
      { value: t, decision: n, acceptedLiveValue: !0 }
    );
  const r = e.state.lastAcceptedTimeSec;
  if (e.state.value === null || r === null || !Number.isFinite(r))
    return (
      (e.state.value = t),
      (e.state.lastAcceptedTimeSec = e.nowSec),
      { value: t, decision: n, acceptedLiveValue: !0 }
    );
  const a = e3(e.nowSec, e.anchorSec, n.stepSec),
    o = e3(r, e.anchorSec, n.stepSec);
  return a > o
    ? ((e.state.value = t),
      (e.state.lastAcceptedTimeSec = e.nowSec),
      { value: t, decision: n, acceptedLiveValue: !0 })
    : { value: e.state.value, decision: n, acceptedLiveValue: !1 };
}
function bhe(e) {
  const t = BH(e.policy, e.pressureBias, e.bpm),
    n = Number.isFinite(e.eventTimeSec) ? e.eventTimeSec : e.nowSec;
  if (!t.active || !t.stepSec) {
    const a = Math.max(e.nowSec + 0.004, n + 0.004);
    return { dueTime: a, macroDueTime: a, decision: t };
  }
  const r = e.getAnchoredDueTime(Math.max(e.nowSec, n), t.stepSec, e.anchorSec);
  return { dueTime: r, macroDueTime: r, decision: t };
}
function LT(e) {
  const t = clampFinite(e.audioPressureBias ?? 0, 0, 1),
    n = clampFinite(((e.dueCount ?? 0) - 6) / 14, 0, 1),
    r = clampFinite(((e.retainedCount ?? 0) - 18) / 42, 0, 1) * 0.75,
    a = clampFinite(((e.activeWaveCount ?? 0) - 4) / 12, 0, 1) * 0.72,
    o = clampFinite(((e.activeAgentCount ?? 0) - 18) / 22, 0, 1) * 0.4;
  return Math.max(t, n, r, a, o);
}
function DH(e, t, n) {
  const r = e?.loadReduction;
  if (!r?.enabled || r.mode === "off") return 1;
  const a = clampFinite(r.pressureFloor, 0, 1),
    o = Math.max(a + 0.01, clampFinite(r.fullEffectPressure, a + 0.01, 1.2)),
    i = clampFinite(t, 0, 1),
    s = clampFinite((i - a) / (o - a), 0, 1),
    l = s * s * (3 - 2 * s);
  return (
    1 -
    (1 - clampFinite(n === "flush-admission" ? r.minFlushAdmissionScale : r.minAudioIntentScale, 0.25, 1)) *
      l
  );
}
function yhe(e) {
  const t = DH(e.policy, e.pressureBias, e.surface),
    n = Math.max(1, Math.floor(e.minimum));
  return Math.max(n, Math.round(e.budget * t));
}
function She(e, t) {
  const n = clampFinite(t, 0, 1),
    r = e?.crisisMode ?? "quantization-loosening",
    a = e?.smoothBeforeThin !== !1,
    o = clampFinite(e?.denseFrameMaxIntents ?? 8, 2, 18),
    i = (s) => ({
      ...s,
      maxTotal: yhe({
        budget: s.maxTotal,
        minimum: r === "stability-first" ? 2 : r === "off" ? Math.min(6, s.maxTotal) : 3,
        policy: e,
        pressureBias: n,
        surface: "flush-admission"
      })
    });
  if (r === "off")
    return i({
      mode: r,
      maxTotal: Math.max(7, Math.min(12, o)),
      maxResidents: n >= 0.82 ? 2 : 3,
      deferBaseSec: 0.004,
      deferLaneSec: 0.004,
      subdivision: 1,
      freeBeforeDrop: !0
    });
  if (r === "quantization-liberation")
    return i({
      mode: r,
      maxTotal: n >= 0.88 ? Math.max(5, Math.min(o, 7)) : Math.max(6, Math.min(o, 9)),
      maxResidents: n >= 0.76 ? 1 : 2,
      deferBaseSec: 0.006 + n * 0.006,
      deferLaneSec: 0.004 + n * 0.004,
      subdivision: 1,
      freeBeforeDrop: !0
    });
  if (r === "quantization-pyramid") {
    const s = n >= 0.68 ? (e?.pyramidMaxSubdivision ?? 4) : n >= 0.42 ? 2 : 1;
    return i({
      mode: r,
      maxTotal: n >= 0.9 ? Math.max(5, Math.min(o, 7)) : Math.max(6, Math.min(o, 9)),
      maxResidents: n >= 0.72 ? 1 : 2,
      deferBaseSec: 0.01 + n * 0.01,
      deferLaneSec: 0.006 + n * 0.008,
      subdivision: s === 4 ? 4 : s === 2 ? 2 : 1,
      freeBeforeDrop: !1
    });
  }
  return i(
    r === "stability-first"
      ? {
          mode: r,
          maxTotal: n >= 0.82 ? 4 : n >= 0.58 ? 5 : 6,
          maxResidents: n >= 0.72 ? 1 : 2,
          deferBaseSec: 0.018 + n * 0.018,
          deferLaneSec: 0.012 + n * 0.014,
          subdivision: 1,
          freeBeforeDrop: !1
        }
      : {
          mode: "quantization-loosening",
          maxTotal:
            n >= 0.88
              ? Math.max(5, Math.min(o, 7))
              : n >= 0.58
                ? Math.max(6, Math.min(o, 8))
                : Math.max(6, Math.min(o, 10)),
          maxResidents: n >= 0.72 ? 1 : 2,
          deferBaseSec: a
            ? 0.006 + n * ((e?.maxMicroDelayMs ?? 14) / 1e3) * 0.45
            : 0.016 + n * 0.014,
          deferLaneSec: a ? 0.003 + n * 0.005 : 0.01 + n * 0.012,
          subdivision: 1,
          freeBeforeDrop: !1
        }
  );
}
const xhe = 0.24;
const Mhe = 0.008;
const whe = 0.024;
const Rhe = 0.0025;
const t3 = 0.014;
const Che = 0.004;
const khe = 0.012;
const B2 = 0.018;
const NH = 0.02;
const Phe = 0.06;
function Ihe(e) {
  let t = 2166136261;
  for (let n = 0; n < e.length; n += 1) ((t ^= e.charCodeAt(n)), (t = Math.imul(t, 16777619)));
  return t >>> 0;
}
function Ehe(e) {
  return Ihe(e) / 4294967295;
}
function The(e) {
  if (!Number.isFinite(e.currentTimeSec) || !Number.isFinite(e.previousFlushTimeSec)) return !1;
  const t = Math.max(NH, Number.isFinite(e.minimumGapSec ?? NaN) ? Number(e.minimumGapSec) : Phe);
  return e.currentTimeSec - e.previousFlushTimeSec > t;
}
function Lhe(e) {
  if (!Number.isFinite(e.dueTime) || !Number.isFinite(e.currentTimeSec)) return !0;
  const t = Math.max(0, Number.isFinite(e.maxLatenessSec ?? NaN) ? Number(e.maxLatenessSec) : NH);
  return e.currentTimeSec - e.dueTime > t;
}
function D2(e) {
  const t = Math.max(0.005, Number.isFinite(e.stepSec) ? e.stepSec : 0.125),
    n = e.mode ?? "regular",
    r = clampNum(t * 0.12, 0.004, n === "overflow" ? B2 : t3),
    a =
      n === "catchup"
        ? Math.min(r, khe)
        : n === "overflow"
          ? Math.min(r, B2)
          : Math.min(r, t >= xhe ? B2 : t3),
    o = n === "catchup" ? Che : Rhe;
  if (a <= o) return 0;
  const i = Math.round(e.macroDueTime * 1e3),
    s = Ehe(`${n}:${e.targetKind}:${e.sourceKey}:${i}:${e.salt ?? ""}`);
  return o + s * (a - o);
}
function Bhe(e) {
  return typeof e == "number" && Number.isFinite(e);
}
function OH(e, t) {
  return Number.isFinite(e ?? NaN) ? e : t;
}
function zw(e, t, n) {
  const r = Math.max(0.005, t),
    a = Math.max(0, e - n),
    o = Math.ceil(a / r);
  return n + o * r;
}
function Dhe(e) {
  const t = e.nowSec + Mhe;
  if (e.macroDueTime >= t)
    return {
      dueTime: e.macroDueTime + D2({ ...e, mode: "regular" }),
      macroDueTime: e.macroDueTime,
      catchup: !1
    };
  const n = t - e.macroDueTime;
  if (n <= whe)
    return {
      dueTime: e.nowSec + D2({ ...e, mode: "catchup", salt: Math.round(n * 1e3) }),
      macroDueTime: e.macroDueTime,
      catchup: !0
    };
  const r = zw(t, e.stepSec, e.anchorSec);
  return {
    dueTime: r + D2({ ...e, macroDueTime: r, mode: "regular", salt: "late-next-grid" }),
    macroDueTime: r,
    catchup: !1
  };
}
function _H(e) {
  const t = Bhe(e.eventTimeSec)
      ? Math.min(e.nowSec, Math.max(e.anchorSec, e.eventTimeSec))
      : e.nowSec,
    n = zw(t, e.stepSec, e.anchorSec),
    r = Dhe({
      macroDueTime: n,
      nowSec: e.nowSec,
      stepSec: e.stepSec,
      anchorSec: e.anchorSec,
      sourceKey: e.sourceKey,
      targetKind: e.targetKind
    });
  return { dueTime: r.dueTime, macroDueTime: r.macroDueTime };
}
function zH(e, t) {
  const n = t.sourceKey,
    r = t.macroDueTime ?? t.dueTime;
  if (!n) {
    e.push(t);
    return;
  }
  const a = e.findIndex(
    (s) =>
      s.sourceKey === n &&
      s.targetKind === t.targetKind &&
      Math.abs((s.macroDueTime ?? s.dueTime) - r) < 0.001
  );
  if (a < 0) {
    e.push(t);
    return;
  }
  const o = e[a],
    i = Math.max(o.amp, t.amp);
  e[a] = {
    ...o,
    ...t,
    amp: i,
    waveGain: Math.max(o.waveGain, t.waveGain),
    dueTime: Math.min(o.dueTime, t.dueTime),
    macroDueTime: r
  };
}
function Nhe(e) {
  return Number.isFinite(e ?? NaN)
    ? e
    : typeof performance < "u" && typeof performance.now == "function"
      ? performance.now()
      : Date.now();
}
function Ohe(e) {
  return Number.isFinite(e) ? Math.max(1, e) : 108;
}
function sM(e) {
  const t = Number.isFinite(e.audioNowSec ?? NaN) ? e.audioNowSec : Ii(e.audioCtx),
    n = Nhe(e.wallNowMs),
    r = Ohe(e.bpm),
    a = Math.max(
      0.125,
      Math.min(
        16,
        Number.isFinite(e.quantizeReferenceBars ?? NaN) ? Number(e.quantizeReferenceBars) : 1
      )
    ),
    o = yS(r, e.quantizeGrid, a),
    i = OH(e.currentAnchorSec, t),
    /* LIVE-TEMPO-01: while the Live Room tempo map runs a ramp, the particle grid follows it. Same grid (step = fixed share of a beat,
    counted from the same anchor); the caller gets the latest grid point on the map as anchor and the true distance to the next one
    as step, so its linear due-time maths stays exact for the next step. Without a ramp nothing changes. */
    lt =
      e.liveTempo && typeof __XenLiveTempo !== "undefined" && __XenLiveTempo.mapped()
        ? __XenLiveTempo
        : null;
  if (lt) {
    const sb = (o * r) / 60,
      bA = lt.beatAt(i),
      lf = Math.max(0, lt.beatAt(t) - bA) / sb,
      k = Math.floor(lf),
      g0 = lt.timeAt(bA + k * sb),
      g1 = lt.timeAt(bA + (k + 1) * sb),
      st = Math.max(1e-4, g1 - g0),
      ph = Math.max(0, Math.min(1, (t - g0) / st));
    return {
      audioNowSec: t,
      wallNowMs: n,
      bpm: lt.bpmAt(t),
      quantizeGrid: e.quantizeGrid,
      quantizeReferenceBars: a,
      quantizeStepSec: st,
      anchorSec: g0,
      absoluteStepFloat: ph,
      absoluteStepIndex: 0,
      nextStepDueSec: t <= g0 ? g0 : g1,
      phase01: ph,
      source: "live-tempo-map",
      laneId: e.laneId
    };
  }
  const l = Math.max(0, t - i) / Math.max(1e-4, o),
    c = Math.floor(l),
    d = zw(t, o, i),
    p = l - Math.floor(l);
  return {
    audioNowSec: t,
    wallNowMs: n,
    bpm: r,
    quantizeGrid: e.quantizeGrid,
    quantizeReferenceBars: a,
    quantizeStepSec: o,
    anchorSec: i,
    absoluteStepFloat: l,
    absoluteStepIndex: c,
    nextStepDueSec: d,
    phase01: p,
    source: e.audioCtx?.currentTime === t ? "audio-context" : "visual-fallback",
    laneId: e.laneId
  };
}
function Vhe(e, t, n) {
  return LT({ audioPressureBias: n, dueCount: e, retainedCount: t });
}
const E2e = {
    passThroughCount: 5,
    denseFrameMaxIntents: 10,
    strongGainThreshold: 0.68,
    diversityBonus: 0.075
  };
const F2e = (e) => e.particleMute;
function oE(e, t) {
  const n = Math.max(0, t.agentVolumes[e.agentIndex] ?? 1),
    r = t.agentEnabled[e.agentIndex] === !1 ? 0 : 1,
    a = e.sourceKind === "sector" ? 1.035 : 1,
    o = t.performancePolicy?.preferDiverseImpacts
      ? 1 + (t.performancePolicy.diversityBonus ?? 0)
      : 1;
  return r * a * o * Math.pow(Math.max(0, e.waveGain), 1.35) * Math.sqrt(Math.max(0.01, n));
}
function L2e(e, t) {
  const n = { ...E2e, ...(t.performancePolicy ?? {}) },
    r = e.filter((g) => t.agentEnabled[g.agentIndex] !== !1 && oE(g, t) > 0);
  if (r.length <= n.passThroughCount) return r.length;
  const a = Math.max(
      0,
      Math.min(
        1,
        (r.length - n.passThroughCount) / Math.max(1, n.denseFrameMaxIntents + n.passThroughCount)
      )
    ),
    o = DH(t.performancePolicy, a, "audio-intent"),
    i = (g, y = n.passThroughCount) =>
      Math.min(r.length, Math.max(Math.max(1, y), Math.round(g * o)));
  if (n.crisisMode === "off")
    return i(
      Math.min(r.length, Math.max(n.passThroughCount, n.denseFrameMaxIntents)),
      n.passThroughCount
    );
  const s = r.filter((g) => g.waveGain >= n.strongGainThreshold).length,
    l = n.passThroughCount + Math.floor(Math.sqrt(r.length)),
    c = Math.ceil(s * 0.5),
    d = n.smoothBeforeThin ? Math.min(3, Math.ceil((n.maxMicroDelayMs ?? 0) / 8)) : 0,
    p =
      n.crisisMode === "quantization-liberation"
        ? Math.min(3, n.liberationMaxEventsPerWindow ?? 0)
        : 0,
    f = Math.min(
      r.length,
      Math.max(1, n.denseFrameMaxIntents),
      Math.max(n.passThroughCount + 1, l + c + d + p)
    ),
    b = n.loadReduction?.preserveStrongImpacts
      ? Math.min(f, Math.max(n.passThroughCount, Math.ceil(s * 0.55)))
      : n.passThroughCount;
  return i(f, b);
}
function B2e(e) {
  const { candidates: t, params: n } = e;
  if (F2e(n) || t.length === 0) return [];
  const r = L2e(t, n);
  if (t.length <= r) return t.filter((s) => n.agentEnabled[s.agentIndex] !== !1);
  const a = [],
    o = new Set(),
    i = [...t]
      .filter((s) => n.agentEnabled[s.agentIndex] !== !1)
      .sort((s, l) => oE(l, n) - oE(s, n));
  for (const s of i) {
    if (a.length >= r) break;
    o.has(s.agentIndex) || (a.push(s), o.add(s.agentIndex));
  }
  for (const s of i) {
    if (a.length >= r) break;
    a.includes(s) || a.push(s);
  }
  return a.sort((s, l) => s.agentIndex - l.agentIndex);
}
