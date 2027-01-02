/**
 * Live Voice Ownership Gate, Playfield Grid Cursor Helpers, and Drum Synthesis Engine
 *
 * Part of js-010-main-bundle. Owns four clearly separated subsystems:
 *   1. Browser C11 Voice Ownership Gate (`RCe`, `kCe`, `PCe`):
 *      Decides whether a direct note trigger is rendered by the browser C11 AudioWorklet
 *      or falls through to the legacy Web Audio voice path.
 *      (Dead XRG-governor v1 ABI tables and 56 discarded `Ht(...)` preset allocations
 *      from the retired native companion were removed after verifying zero callers.)
 *   2. Root-Follow Effect Wiring & Playfield Cursor/Grid Quantization (`ICe`, `WCe`,
 *      `qCe`, `QCe`, `UCe`, `KCe`, `$Ce`, `XCe`, `YCe`):
 *      Synchronizes cursor coordinates, HUD frequency throttling (48 ms), and scale-grid snap.
 *   3. Rhythm Pattern Builders (`PL`, `e2e`, `t2e`, `IL`):
 *      Generates static 16-step groove patterns (trip_hop, four_on_floor, breakbeat, idm,
 *      minimal_techno, duststep, broken_lilt) and procedural RhythmForge bars (`forge_*`).
 *   4. Drum Synthesizer (`Gb`, `__xenDrumExpansionModels`, `__xenRenderExtended`,
 *      `__drumLegacySynth`):
 *      18 kit acoustic parameter tables, tanh waveshaping saturation, analog-kick / modal /
 *      FM extended voice renderers, hi-hat choke groups, per-lane EQ + Hall/Echo sends.
 */

/* ============================================================================
 * 1. Browser C11 Voice Ownership Gate
 *    (NATIVE-OFF-01: native companion, XRG & native-pilot owners are retired;
 *    only the browser C11 owner or legacy Web Audio path remain.)
 * ========================================================================== */

/**
 * Evaluates whether a note attack should be claimed by the browser C11 AudioWorklet.
 * Returns `"owned"` if C11 triggers the attack, or `"fallthrough"` for the legacy path.
 */
function RCe(/** @type {Xen.Props<'transientRuntime'>} */ e) {
  const { options: t } = e;
  if (t?.legacy9061DirectGate !== !0) return "fallthrough";

  const { selection: n } = e;
  if (n.kind === "sample") {
    if (e.browserImplant.enabled) {
      e.browserImplant.noteLegacyBypass("sample-preset", n.sampleId);
    }
    return "fallthrough";
  }
  if (n.kind !== "preset" || e.entrophonActive) return "fallthrough";

  Txe(t);
  const { resolved: a } = e;
  const o = e.executor;
  if (o === "legacy") return "fallthrough";

  if (o === "browser-c11") {
    if (!e.c11Allowed && __wave39Owned(e.ctx)) return "fallthrough";
    const l = !!e.c11CorePlan || (!!e.c11CorePlanInput && (e.c11CoreToneCount ?? 0) > 0);
    if (!e.c11Allowed || !l) {
      e.browserImplant.noteLegacyBypass(e.c11BypassReason || "semantic-parity", n.presetId);
      return "fallthrough";
    }
    e.browserImplant.tryAttack({
      frequencyHz: a.playbackFreq,
      volume: a.volume,
      isSector: e.isSector,
      requestedAtMs: t.requestedAtMs,
      keyboardDirect: t.keyboardGestureSource === "keyboard-direct",
      soundId: n.presetId,
      corePlan: e.c11CorePlan ?? void 0,
      corePlanInput: e.c11CorePlanInput ?? void 0,
      coreToneCount: e.c11CoreToneCount ?? void 0,
      auxTargets: e.c11AuxTargets,
      prepareAuxTargets: e.c11PrepareAuxTargets ?? void 0,
      acquireVoice: e.transientRuntime
        ? (count) => __wave39CompoundLease(e.transientRuntime, count, a.volume)
        : void 0,
    });
    return "owned";
  }

  return "fallthrough";
}

/** Selects the active direct-voice executor ("browser-c11" or "legacy"). */
function kCe(e) {
  return e.browserEnabled && (e.browserState === "ready" || e.browserOwnsLane)
    ? "browser-c11"
    : "legacy";
}

/**
 * Checks whether a voice's lifecycle and modulation layers are compatible with C11.
 * Hold-release voices and body-exciter layers always bypass C11; aux/gradient/overtone/swell
 * layers disqualify pure core-only ownership while allowing C11 if a core plan exists.
 */
function PCe(e) {
  if (e.heldLong || e.forceSustainExtend) {
    return {
      c11Allowed: !1,
      coreOwnerAllowed: !1,
      c11BypassReason: "hold-release-lifecycle",
      coreOwnerBypassReason: "hold-release-lifecycle",
    };
  }
  if (e.bodyExciterExpected) {
    return {
      c11Allowed: !1,
      coreOwnerAllowed: !1,
      c11BypassReason: "body-exciter-lifecycle",
      coreOwnerBypassReason: "body-exciter-lifecycle",
    };
  }

  const t = e.c11CorePlanReady;
  const n = t ? null : e.c11CorePlanReason || "c11-core-plan";
  let /** @type {string | null} */ r = null;
  if (e.activeWaveAux) r = "wave-aux-routing";
  else if (e.waveGradientAmount > 1e-4) r = "gradient-modulation";
  else if (e.overtonesEnabled) r = "extra-overtone-layer";
  else if (e.swellBlend > 0.02) r = "swell-reinforcement";

  return {
    c11Allowed: t,
    coreOwnerAllowed: r === null,
    c11BypassReason: n,
    coreOwnerBypassReason: r,
  };
}

/* ============================================================================
 * 2. Playfield Cursor / Grid Helpers
 * ========================================================================== */

function ECe(e = typeof location < "u" ? location.search : "") {
  try {
    return new URLSearchParams(e).get("bluefield") === "1";
  } catch {
    return !1;
  }
}

const FCe = ECe();

/** Allocates core audio-runtime React refs for Live Room warmup and scheduled tones. */
function WCe() {
  const e = P.useRef([]);
  const t = P.useRef(null);
  const n = P.useRef(!1);
  const r = P.useRef(null);
  const a = P.useRef({ ready: !1, pending: !1 });
  return {
    activeScheduledTonesRef: e,
    audioCtxRef: t,
    audioWarmupDoneRef: n,
    audioWarmupPromiseRef: r,
    keyboardPitchAudioReadyLatchRef: a,
  };
}

/** Clamps cursor (x, y) into the [0..width] x [0..height] playfield bounds. */
function qCe(e, t, /** @type {number} */ n, /** @type {number} */ r) {
  return { x: clampNum(e, 0, n), y: clampNum(t, 0, r) };
}

/** Converts clamped cursor Y to frequency and throttles HUD React updates to <= ~20 Hz (48 ms). */
function QCe(e, t, n, r, a, o) {
  const i = clampNum(e, 0, t);
  const s = o(i);
  const l = a - r > 48;
  return { clampedY: i, nextHz: s, shouldUpdate: l };
}

/** Resolves playfield Y coordinate, optionally snapping to the active microtonal grid. */
function UCe(/** @type {number} */ e, /** @type {number} */ t, /** @type {Xen.LiveParams} */ n, r) {
  n = __xenLiveGridParams(n);
  const a = clampNum(e, 0, t);
  return n.lockCursorToGrid
    ? r(a, n.gridBase, n.gridTuning, __xenSnapMutedSteps(n), n.manualGridStepOffsets)
    : a;
}

function KCe(/** @type {number} */ e, /** @type {Xen.Ref<any>} */ t, /** @type {Xen.Ref<string>} */ n, /** @type {number} */ r, a = "auto") {
  if (Number.isFinite(e)) {
    t.current = clampNum(e, 0, r);
    n.current = a;
  }
}

function $Ce(e) {
  const {
    y: t,
    gameHeight: n,
    cursorHudHzRef: r,
    cursorHudLastUpdateRef: a,
    setCursorHudHz: o,
    freqFromY: i,
    nowMs: s,
  } = e;
  const { nextHz: l, shouldUpdate: c } = QCe(t, n, r.current, a.current, s, i);
  r.current = l;
  if (c) {
    a.current = s;
    o(l);
  }
}

function XCe(e, t, /** @type {Xen.Ref<any>} */ n, /** @type {Xen.Ref<string>} */ r, /** @type {number} */ a, /** @type {number} */ o, i = "mouse") {
  n.current = qCe(e, t, a, o);
  r.current = i;
  return n.current;
}

function YCe(/** @type {number} */ e, /** @type {Xen.LiveParams} */ t, /** @type {number} */ n, r) {
  return UCe(e, n, t, r);
}

/* ============================================================================
 * 3. Rhythm Pattern Grid & Procedural RhythmForge Generator
 * ========================================================================== */

const eO = ["kick", "snare", "hatClosed", "hatOpen", "clap", "perc"];

const JCe = {
  pressure: 0.54,
  turbulence: 0.44,
  fracture: 0.34,
  crystallization: 0.5,
  orbitality: 0.46,
  cohesion: 0.52,
  recurrence: 0.5,
};

function eR(/** @type {string} */ e) {
  return e === "forge_rooted" || e === "forge_braided" || e === "forge_fractured";
}

function ZCe(e) {
  return e === "forge_braided"
    ? "braided"
    : e === "forge_fractured"
      ? "fractured"
      : "rooted";
}

/** Creates an empty multi-lane step matrix (`bars * segmentsPerBar` steps per drum lane). */
function kL(/** @type {string} */ e, /** @type {number} */ t, n = 16, /** @type {number[]} */ r) {
  const a = Math.max(1, Math.round(t));
  const o = No(n);
  const i = a * o;
  return {
    pattern: e,
    bars: a,
    segmentsPerBar: o,
    segmentMarkers: sl(r, o),
    stepCount: i,
    laneOrder: [...eO],
    laneSteps: Object.fromEntries(eO.map((s) => [s, Array.from({ length: i }, () => 0)])),
    sourceKind: eR(e) ? "rhythmforge" : "static",
  };
}

function B9(e, /** @type {number} */ t, n) {
  const r = e.laneSteps[n.laneId] ?? [];
  r[t] = Math.max(r[t] ?? 0, n.intensity);
  e.laneSteps[n.laneId] = r;
}

const Zn = (/** @type {string} */ e, /** @type {number} */ t, n = "exact", r = 1) => ({
  laneId: e,
  intensity: t,
  timing: n,
  levelMultiplier: r,
});

/**
 * Returns the static 16th-note drum hits scheduled on step `t` (0..15) for pattern `e`.
 * Each hit carries intensity, micro-timing class ("early" | "exact" | "late"), and level scale.
 */
function PL(/** @type {string} */ e, /** @type {number} */ t) {
  if (e === "trip_hop") {
    return [
      ...(t === 0 || t === 10 ? [Zn("kick", 1, "exact", 1)] : []),
      ...(t === 4 || t === 12 ? [Zn("snare", 0.92, "exact", 0.96)] : []),
      ...(t % 2 === 0 ? [Zn("hatClosed", 0.62, "exact", 0.26)] : []),
      ...(t === 7 || t === 15 ? [Zn("hatOpen", 0.72, "late", 0.3)] : []),
      ...(t === 3 || t === 11 ? [Zn("perc", 0.72, "early", 0.18)] : []),
    ];
  }
  if (e === "four_on_floor") {
    return [
      ...(t % 4 === 0 ? [Zn("kick", 1, "exact", 1)] : []),
      ...(t === 4 || t === 12 ? [Zn("snare", 0.8, "exact", 0.62)] : []),
      ...(t % 2 === 0 ? [Zn("hatClosed", 0.66, "late", 0.3)] : []),
      ...(t === 7 || t === 15 ? [Zn("hatOpen", 0.6, "late", 0.28)] : []),
    ];
  }
  if (e === "breakbeat") {
    return [
      ...([0, 5, 8, 13].includes(t)
        ? [Zn("kick", t === 13 ? 0.86 : 1, t === 5 ? "early" : "exact", t === 13 ? 0.82 : 1)]
        : []),
      ...(t === 4 || t === 12 ? [Zn("snare", 0.96, "exact", 1)] : []),
      ...(t === 11 ? [Zn("clap", 0.72, "late", 0.26)] : []),
      ...(t % 2 !== 0 ? [Zn("hatClosed", 0.6, "late", 0.28)] : []),
      ...(t === 15 ? [Zn("hatOpen", 0.58, "late", 0.22)] : []),
    ];
  }
  if (e === "idm") {
    return [
      ...([0, 7, 9, 14].includes(t)
        ? [Zn("kick", t === 9 ? 0.84 : 1, "exact", t === 9 ? 0.86 : 1)]
        : []),
      ...(t === 4 || t === 11 ? [Zn("snare", 0.9, "exact", 0.9)] : []),
      Zn(t % 3 === 0 ? "hatClosed" : "perc", t % 3 === 0 ? 0.62 : 0.48, "late", 0.28),
      ...(t === 6 || t === 15 ? [Zn("clap", 0.66, "late", 0.18)] : []),
    ];
  }
  if (e === "minimal_techno") {
    return [
      ...(t % 2 === 0 ? [Zn("hatClosed", 0.64, "late", 0.32)] : []),
      ...(t === 7 || t === 15 ? [Zn("hatOpen", 0.56, "late", 0.18)] : []),
    ];
  }
  if (e === "duststep") {
    return [
      ...([0, 7, 10].includes(t)
        ? [Zn("kick", t === 10 ? 0.84 : 1, t === 7 ? "early" : "exact", t === 10 ? 0.88 : 1)]
        : []),
      ...(t === 4 || t === 12 ? [Zn("snare", 0.94, "exact", 0.92)] : []),
      ...([2, 6, 8, 11, 14].includes(t) ? [Zn("hatClosed", 0.68, "late", 0.36)] : []),
      ...(t === 15 ? [Zn("hatOpen", 0.58, "late", 0.22)] : []),
      ...(t === 3 || t === 9 ? [Zn("perc", 0.68, "early", 0.22)] : []),
    ];
  }
  if (e === "broken_lilt") {
    return [
      ...([0, 6, 11, 14].includes(t)
        ? [Zn("kick", t === 14 ? 0.76 : 1, t === 6 ? "early" : "exact", t === 14 ? 0.72 : 1)]
        : []),
      ...(t === 4 || t === 13 ? [Zn("snare", 0.88, t === 13 ? "late" : "exact", 0.86)] : []),
      ...([1, 3, 7, 9, 12, 15].includes(t) ? [Zn("hatClosed", 0.66, "late", 0.34)] : []),
      ...(t === 8 ? [Zn("clap", 0.68, "late", 0.24)] : []),
      ...(t === 10 ? [Zn("perc", 0.7, "early", 0.24)] : []),
    ];
  }
  return [];
}

/** Projects a static 16-step groove onto arbitrary bar/count grids. */
function e2e(e, t, n = 16, r) {
  const a = kL(e, t, n, r);
  a.sourceKind = "static";
  for (let o = 0; o < a.bars; o += 1) {
    const i = o * a.segmentsPerBar;
    for (let s = 0; s < 16; s += 1) {
      const l = PL(e, s);
      const c = WA(s, a.segmentsPerBar);
      l.forEach((d) => B9(a, i + c, d));
    }
  }
  return a;
}

function Nf(e, /** @type {number} */ t, n) {
  B9(e, t, n);
}

/** Generates multi-bar RhythmForge step grids from seeded psychoacoustic descriptors. */
function t2e(e) {
  const { pattern: t, bars: n } = e;
  const r = kL(t, n, e.segmentsPerBar ?? 16, e.segmentMarkers);
  r.sourceKind = "rhythmforge";
  const a = Math.max(1, Math.round(n));
  const o = Number.isFinite(e.seed) ? Math.floor(e.seed) : 74123;
  const i = Number.isFinite(e.rootHz) ? e.rootHz : 55;
  const s = Number.isFinite(e.baseSwing) ? e.baseSwing : 0.38;
  const l = e.descriptors ?? JCe;
  const c = ZCe(t);

  for (let d = 0; d < a; d += 1) {
    const p = gT({ barIndex: d, seed: o, rootHz: i, baseSwing: s, descriptors: l, flavor: c });
    const f = d * r.segmentsPerBar;

    p.kick.forEach((b, g) => {
      if (!b.active) return;
      const y = WA(g, r.segmentsPerBar);
      Nf(r, f + y, { laneId: "kick", intensity: Math.max(0.54, Math.min(1, b.accent || 0.8)) });
    });

    p.snare.forEach((b, g) => {
      if (!b.active) return;
      const y = Math.max(0.42, Math.min(1, b.accent || 0.74));
      const x = WA(g, r.segmentsPerBar);
      Nf(r, f + x, { laneId: "snare", intensity: y });
      if (y > 0.78 && (g === 12 || g === 15)) {
        Nf(r, f + x, { laneId: "clap", intensity: Math.max(0.34, y * 0.74) });
      }
    });

    p.hat.forEach((b, g) => {
      if (!b.active) return;
      const y = Math.max(0.22, Math.min(1, b.accent || 0.5));
      const x = WA(g, r.segmentsPerBar);
      Nf(r, f + x, { laneId: "hatClosed", intensity: Math.max(0.32, y) });
      if (y > 0.7 && (g % 8 === 7 || g === 15)) {
        Nf(r, f + x, { laneId: "hatOpen", intensity: Math.max(0.28, y * 0.82) });
      }
      if (y > 0.6 && g % 4 === 3) {
        Nf(r, f + x, { laneId: "perc", intensity: Math.max(0.24, y * 0.68) });
      }
    });
  }
  return r;
}

/** Unified pattern matrix entry point for both RhythmForge and static grooves. */
function IL(e) {
  return eR(e.pattern)
    ? t2e(e)
    : e2e(e.pattern, e.bars, e.segmentsPerBar ?? 16, e.segmentMarkers ?? _S(e.segmentsPerBar ?? 16));
}

/* ============================================================================
 * 4. Drum Synthesizer Kits, Extended Physical/FM Voices, and Legacy Synth
 * ========================================================================== */

const Kn = {
  edge: 0.46,
  softness: 0.58,
  air: 0.5,
  snap: 0.48,
  swing: 0.38,
  pan: 0,
  decayScale: 1,
  chokeGroup: "none",
};

/** Acoustic parameter definitions for all 18 built-in drum kits. */
const Gb = {
  dusty_tape: {
    kickPitchStart: 128, kickPitchEnd: 38, kickDecay: 0.18, kickDrive: 1.7, kickOsc: "sine", kickClickHz: 1580,
    snareToneHz: 180, snareNoiseHz: 2400, snareOsc: "triangle",
    hatHz: 7600, hatDecay: 0.075, hatOscA: "square", hatOscB: "triangle", hatMetalMix: 1, hatNoiseMix: 1,
    noiseColor: 0.85, clapBursts: 3, clapSpacing: 0.012, percRatio: 1.33, percOsc: "sine", percDecay: 0.1,
  },
  membrane_box: {
    kickPitchStart: 112, kickPitchEnd: 30, kickDecay: 0.22, kickDrive: 1.4, kickOsc: "sine", kickClickHz: 1440,
    snareToneHz: 208, snareNoiseHz: 2100, snareOsc: "sine",
    hatHz: 6900, hatDecay: 0.09, hatOscA: "square", hatOscB: "triangle", hatMetalMix: 0.86, hatNoiseMix: 1.04,
    noiseColor: 0.72, clapBursts: 3, clapSpacing: 0.013, percRatio: 1.18, percOsc: "sine", percDecay: 0.11,
  },
  glass_metal: {
    kickPitchStart: 142, kickPitchEnd: 48, kickDecay: 0.14, kickDrive: 2.1, kickOsc: "triangle", kickClickHz: 1920,
    snareToneHz: 250, snareNoiseHz: 3600, snareOsc: "triangle",
    hatHz: 9800, hatDecay: 0.055, hatOscA: "triangle", hatOscB: "triangle", hatMetalMix: 1.18, hatNoiseMix: 0.86,
    noiseColor: 1, clapBursts: 3, clapSpacing: 0.011, percRatio: 1.72, percOsc: "triangle", percDecay: 0.085,
  },
  asphalt_punch: {
    kickPitchStart: 154, kickPitchEnd: 41, kickDecay: 0.16, kickDrive: 2.45, kickOsc: "sine", kickClickHz: 1980,
    snareToneHz: 196, snareNoiseHz: 2820, snareOsc: "triangle",
    hatHz: 8400, hatDecay: 0.06, hatOscA: "square", hatOscB: "sawtooth", hatMetalMix: 1.2, hatNoiseMix: 0.82,
    noiseColor: 0.78, clapBursts: 4, clapSpacing: 0.009, percRatio: 1.26, percOsc: "triangle", percDecay: 0.08,
  },
  velvet_breaks: {
    kickPitchStart: 102, kickPitchEnd: 28, kickDecay: 0.24, kickDrive: 1.18, kickOsc: "sine", kickClickHz: 1260,
    snareToneHz: 164, snareNoiseHz: 1820, snareOsc: "sine",
    hatHz: 6000, hatDecay: 0.11, hatOscA: "triangle", hatOscB: "sine", hatMetalMix: 0.52, hatNoiseMix: 1.08,
    noiseColor: 0.6, clapBursts: 3, clapSpacing: 0.014, percRatio: 1.08, percOsc: "sine", percDecay: 0.14,
  },
  neon_arc: {
    kickPitchStart: 136, kickPitchEnd: 52, kickDecay: 0.13, kickDrive: 1.95, kickOsc: "triangle", kickClickHz: 2380,
    snareToneHz: 282, snareNoiseHz: 4220, snareOsc: "square",
    hatHz: 11000, hatDecay: 0.05, hatOscA: "sawtooth", hatOscB: "triangle", hatMetalMix: 1.42, hatNoiseMix: 0.74,
    noiseColor: 1.05, clapBursts: 5, clapSpacing: 0.007, percRatio: 1.88, percOsc: "triangle", percDecay: 0.068,
  },
  bronze_static: {
    kickPitchStart: 118, kickPitchEnd: 34, kickDecay: 0.21, kickDrive: 1.62, kickOsc: "triangle", kickClickHz: 1710,
    snareToneHz: 228, snareNoiseHz: 3040, snareOsc: "triangle",
    hatHz: 8800, hatDecay: 0.08, hatOscA: "triangle", hatOscB: "square", hatMetalMix: 1.26, hatNoiseMix: 0.92,
    noiseColor: 0.92, clapBursts: 4, clapSpacing: 0.011, percRatio: 1.62, percOsc: "triangle", percDecay: 0.11,
  },
  resin_tom: {
    kickPitchStart: 96, kickPitchEnd: 26, kickDecay: 0.26, kickDrive: 1.34, kickOsc: "sine", kickClickHz: 1180,
    snareToneHz: 146, snareNoiseHz: 1620, snareOsc: "sine",
    hatHz: 5200, hatDecay: 0.12, hatOscA: "square", hatOscB: "triangle", hatMetalMix: 0.4, hatNoiseMix: 1.16,
    noiseColor: 0.56, clapBursts: 2, clapSpacing: 0.016, percRatio: 0.94, percOsc: "sine", percDecay: 0.16,
  },
  paper_spark: {
    kickPitchStart: 126, kickPitchEnd: 44, kickDecay: 0.15, kickDrive: 1.52, kickOsc: "triangle", kickClickHz: 2120,
    snareToneHz: 214, snareNoiseHz: 3380, snareOsc: "square",
    hatHz: 9700, hatDecay: 0.045, hatOscA: "square", hatOscB: "triangle", hatMetalMix: 0.98, hatNoiseMix: 1.22,
    noiseColor: 1, clapBursts: 4, clapSpacing: 0.008, percRatio: 1.44, percOsc: "triangle", percDecay: 0.072,
  },
  analog_pressure: {
    kickPitchStart: 118, kickPitchEnd: 31, kickDecay: 0.3, kickDrive: 1.95, kickOsc: "sine", kickClickHz: 1020,
    snareToneHz: 156, snareNoiseHz: 2050, snareOsc: "triangle",
    hatHz: 5400, hatDecay: 0.115, hatOscA: "triangle", hatOscB: "sine", hatMetalMix: 0.42, hatNoiseMix: 0.84,
    noiseColor: 0.62, clapBursts: 2, clapSpacing: 0.018, percRatio: 1.02, percOsc: "sine", percDecay: 0.18,
  },
  electro_snap: {
    kickPitchStart: 165, kickPitchEnd: 53, kickDecay: 0.115, kickDrive: 2.18, kickOsc: "triangle", kickClickHz: 2740,
    snareToneHz: 264, snareNoiseHz: 4450, snareOsc: "square",
    hatHz: 10800, hatDecay: 0.039, hatOscA: "sawtooth", hatOscB: "square", hatMetalMix: 1.24, hatNoiseMix: 0.94,
    noiseColor: 1.1, clapBursts: 5, clapSpacing: 0.006, percRatio: 1.92, percOsc: "triangle", percDecay: 0.054,
  },
  metal_ritual: {
    kickPitchStart: 146, kickPitchEnd: 43, kickDecay: 0.23, kickDrive: 2.07, kickOsc: "triangle", kickClickHz: 1630,
    snareToneHz: 265, snareNoiseHz: 3560, snareOsc: "triangle",
    hatHz: 10200, hatDecay: 0.1, hatOscA: "sawtooth", hatOscB: "triangle", hatMetalMix: 1.32, hatNoiseMix: 0.85,
    noiseColor: 0.92, clapBursts: 3, clapSpacing: 0.017, percRatio: 1.7, percOsc: "triangle", percDecay: 0.32,
  },
  wood_skin: {
    kickPitchStart: 106, kickPitchEnd: 34, kickDecay: 0.29, kickDrive: 1.3, kickOsc: "sine", kickClickHz: 1090,
    snareToneHz: 187, snareNoiseHz: 1650, snareOsc: "sine",
    hatHz: 4750, hatDecay: 0.09, hatOscA: "triangle", hatOscB: "sine", hatMetalMix: 0.34, hatNoiseMix: 0.92,
    noiseColor: 0.62, clapBursts: 2, clapSpacing: 0.021, percRatio: 1.22, percOsc: "sine", percDecay: 0.22,
  },
  dust_circuit: {
    kickPitchStart: 178, kickPitchEnd: 51, kickDecay: 0.12, kickDrive: 2.65, kickOsc: "square", kickClickHz: 2910,
    snareToneHz: 243, snareNoiseHz: 4100, snareOsc: "square",
    hatHz: 11050, hatDecay: 0.051, hatOscA: "square", hatOscB: "sawtooth", hatMetalMix: 1.22, hatNoiseMix: 0.94,
    noiseColor: 1.13, clapBursts: 4, clapSpacing: 0.009, percRatio: 2.12, percOsc: "square", percDecay: 0.095,
  },
  tonal_percussion: {
    kickPitchStart: 130, kickPitchEnd: 49, kickDecay: 0.25, kickDrive: 1.57, kickOsc: "sine", kickClickHz: 1210,
    snareToneHz: 262, snareNoiseHz: 2600, snareOsc: "triangle",
    hatHz: 7700, hatDecay: 0.12, hatOscA: "triangle", hatOscB: "sine", hatMetalMix: 0.7, hatNoiseMix: 0.76,
    noiseColor: 0.73, clapBursts: 2, clapSpacing: 0.024, percRatio: 1.48, percOsc: "triangle", percDecay: 0.29,
  },
  "909_reactor": {
    kickPitchStart: 215, kickPitchEnd: 47, kickDecay: 0.29, kickDrive: 2.38, kickOsc: "sine", kickClickHz: 2300,
    snareToneHz: 191, snareNoiseHz: 3220, snareOsc: "triangle",
    hatHz: 10100, hatDecay: 0.105, hatOscA: "square", hatOscB: "sawtooth", hatMetalMix: 1.27, hatNoiseMix: 0.97,
    noiseColor: 1.07, clapBursts: 4, clapSpacing: 0.009, percRatio: 1.42, percOsc: "triangle", percDecay: 0.09,
  },
  "808_sub_chamber": {
    kickPitchStart: 132, kickPitchEnd: 42, kickDecay: 0.78, kickDrive: 1.13, kickOsc: "sine", kickClickHz: 1020,
    snareToneHz: 165, snareNoiseHz: 1820, snareOsc: "sine",
    hatHz: 6760, hatDecay: 0.092, hatOscA: "triangle", hatOscB: "square", hatMetalMix: 0.67, hatNoiseMix: 1.03,
    noiseColor: 0.7, clapBursts: 3, clapSpacing: 0.013, percRatio: 1.12, percOsc: "sine", percDecay: 0.19,
  },
  "606_acid_circuit": {
    kickPitchStart: 205, kickPitchEnd: 57, kickDecay: 0.19, kickDrive: 1.42, kickOsc: "sine", kickClickHz: 2820,
    snareToneHz: 221, snareNoiseHz: 3820, snareOsc: "triangle",
    hatHz: 11100, hatDecay: 0.047, hatOscA: "square", hatOscB: "triangle", hatMetalMix: 1.1, hatNoiseMix: 0.85,
    noiseColor: 1.14, clapBursts: 3, clapSpacing: 0.008, percRatio: 1.71, percOsc: "triangle", percDecay: 0.072,
  },
};

/** LRU-cached tanh saturation curves for drum waveshapers. */
const n2e = new ML(64, (e) => globalThis.__XenCurves.tanh(e, 1024, false));

function hk(/** @type {number} */ e) {
  return n2e.get(clampNum(e, 0.5, 8));
}

/** Synthesizes a 1-second amplitude-modulated white-noise buffer shared across drum voices. */
function r2e(/** @type {BaseAudioContext} */ e) {
  const t = e.sampleRate;
  const n = e.createBuffer(1, t, e.sampleRate);
  const r = n.getChannelData(0);
  for (let a = 0; a < t; a += 1) {
    const o = Math.random() * 2 - 1;
    r[a] = o * (0.6 + Math.random() * 0.4);
  }
  return n;
}

/** Fast linear-attack / exponential-decay-target gain envelope for metallic and clap bursts. */
const fk = (/** @type {GainNode} */ e, t, /** @type {number} */ n, /** @type {number} */ r, /** @type {number} */ a) => {
  const o = Math.max(2e-4, n);
  e.gain.cancelScheduledValues(t);
  e.gain.setValueAtTime(1e-4, t);
  e.gain.linearRampToValueAtTime(o, t + Math.max(0.0012, r));
  e.gain.setTargetAtTime(1e-4, t + Math.max(0.0012, r), Math.max(0.004, a));
};

/** Normalizes and clamps a drum style modifier object against defaults (`Kn`). */
const tO = /** @param {Partial<import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle> | null | undefined} e @returns {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ (e) => ({
  edge: clampNum(e?.edge ?? Kn.edge, 0, 1),
  softness: clampNum(e?.softness ?? Kn.softness, 0, 1),
  air: clampNum(e?.air ?? Kn.air, 0, 1),
  snap: clampNum(e?.snap ?? Kn.snap, 0, 1),
  swing: clampNum(e?.swing ?? Kn.swing, 0, 1),
  pan: clampNum(e?.pan ?? Kn.pan, -1, 1),
  decayScale: clampNum(e?.decayScale ?? Kn.decayScale, 0.25, 2),
  chokeGroup: e?.chokeGroup === "hat" ? "hat" : "none",
});

/** Specialized physical/analog/FM voice overrides for expansion drum kits. */
const __xenDrumExpansionModels = Object.freeze({
  metal_ritual: Object.freeze({
    snare: { type: "modal", base: 270, duration: 0.45, ratios: [1, 1.48, 2.17, 3.63, 5.29] },
    perc: { type: "modal", base: 390, duration: 1.05, ratios: [1, 1.41, 2.33, 3.77, 5.46] },
  }),
  wood_skin: Object.freeze({
    snare: { type: "modal", base: 195, duration: 0.28, ratios: [1, 1.36, 1.83, 2.45] },
    perc: { type: "modal", base: 345, duration: 0.43, ratios: [1, 1.57, 2.29, 3.01] },
  }),
  dust_circuit: Object.freeze({
    snare: { type: "fm", base: 185, duration: 0.24, ratio: 3.15, index: 2.8, steps: 17 },
    perc: { type: "fm", base: 590, duration: 0.21, ratio: 5.06, index: 3.4, steps: 10 },
  }),
  tonal_percussion: Object.freeze({
    snare: { type: "fm", base: 261.626, duration: 0.59, ratio: 1.414, index: 1.65, steps: 0 },
    perc: { type: "modal", base: 329.628, duration: 0.94, ratios: [1, 1.5, 2.01, 3.02, 4.48] },
  }),
  "909_reactor": Object.freeze({
    kick: {
      type: "analogKick", start: 232, kneeHz: 83, end: 47, knee: 0.027, settle: 0.094,
      duration: 0.29, drive: 2.2, clickHz: 2550, clickGain: 0.22, clickDecay: 0.009,
    },
  }),
  "808_sub_chamber": Object.freeze({
    kick: {
      type: "analogKick", start: 134, kneeHz: 50, end: 43, knee: 0.083, settle: 0.29,
      duration: 0.78, drive: 0.62, clickHz: 900, clickGain: 0.035, clickDecay: 0.008,
    },
  }),
  "606_acid_circuit": Object.freeze({
    kick: {
      type: "analogKick", start: 217, kneeHz: 87, end: 57, knee: 0.019, settle: 0.081,
      duration: 0.19, drive: 1.1, clickHz: 2820, clickGain: 0.13, clickDecay: 0.0045,
    },
  }),
});

/** Resolves an expansion voice recipe modulated by the live style controls (`edge`, `snap`, `air`, `decayScale`). */
function __xenExtraRecipe(/** @type {string} */ kit, /** @type {string} */ voice, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ style, /** @type {number} */ level) {
  const p = __xenDrumExpansionModels[kit]?.[voice];
  if (!p) return null;

  const e = Math.max(0, Math.min(1, Number(style?.edge ?? 0.5)));
  const s = Math.max(0, Math.min(1, Number(style?.snap ?? 0.5)));
  const a = Math.max(0, Math.min(1, Number(style?.air ?? 0.5)));
  const scale = Math.max(0.25, Math.min(2, Number(style?.decayScale ?? 1)));
  const durationSec = p.duration * scale * (1.12 - 0.24 * s);

  if (p.type === "analogKick") {
    return {
      type: p.type,
      durationSec,
      level: Math.max(0, Math.min(1.5, level)),
      brightness: e,
      attackSec: 0.0007 + 0.0006 * (1 - s),
      startHz: p.start * (0.94 + 0.12 * a),
      kneeHz: p.kneeHz,
      endHz: p.end,
      kneeSec: p.knee * (0.91 + 0.16 * (1 - s)),
      settleSec: p.settle,
      drive: p.drive * (0.7 + 0.65 * e),
      clickHz: p.clickHz * (0.85 + 0.3 * a),
      clickGain: p.clickGain * (0.6 + 0.85 * s),
      clickDecay: p.clickDecay,
    };
  }

  return {
    type: p.type,
    baseHz: p.base * (0.98 + 0.08 * a),
    durationSec,
    level: Math.max(0, Math.min(1.5, level)),
    attackSec: 0.0016 + 0.002 * (1 - s),
    brightness: e,
    ratios: p.ratios,
    ratio: p.ratio,
    index: p.index,
    steps: p.steps,
  };
}

const __xenKickDriveCurves = new ML(64, (drive) => globalThis.__XenCurves.tanh(drive, 257, true));

const __xenFmStepCurves = new ML(32, (steps) => {
  const c = new Float32Array(257);
  for (let i = 0; i < 257; i++) {
    const x = i / 128 - 1;
    c[i] = Math.round(x * steps) / steps;
  }
  return c;
});

/**
 * Renders finite-duration extended drum voices into `out` at audio time `when`:
 *   - `analogKick`: 2-stage exponential pitch sweep (start -> knee -> end) + tanh drive + triangle click
 *   - `modal`: inharmonic sine-partial bank weighted by `1 / (1 + i)^0.9` with progressive high-partial damping
 *   - `fm`: 2-operator sine FM with exponentially decaying modulation index and optional staircase bit-quantizer
 */
function __xenRenderExtended(/** @type {BaseAudioContext} */ ctx, /** @type {AudioNode} */ out, /** @type {number} */ when, spec) {
  // All oscillators are finite; no timer, long-lived node or live DSP loop.
  const d = spec.durationSec;
  const lv = spec.level;
  const b = spec.brightness;

  const amp = (/** @type {GainNode} */ gain, /** @type {number} */ max, /** @type {number} */ end) => {
    const a = Math.max(1e-5, max);
    gain.gain.setValueAtTime(1e-5, when);
    gain.gain.linearRampToValueAtTime(a, when + spec.attackSec);
    gain.gain.exponentialRampToValueAtTime(1e-5, when + end);
  };

  if (spec.type === "analogKick") {
    const body = ctx.createOscillator();
    const env = ctx.createGain();
    const shape = ctx.createWaveShaper();
    const low = ctx.createBiquadFilter();

    body.type = "sine";
    low.type = "lowpass";
    low.frequency.setValueAtTime(Math.min(18000, 290 + 8000 * spec.brightness), when);
    const drive = Math.max(0.2, spec.drive);
    shape.curve = __xenKickDriveCurves.get(Math.round(drive * 1000) / 1000);

    body.connect(env);
    env.connect(shape);
    shape.connect(low);
    low.connect(out);

    const knee = Math.max(0.003, Math.min(d * 0.38, spec.kneeSec));
    const settle = Math.min(d * 0.76, Math.max(knee + 0.015, spec.settleSec));
    body.frequency.setValueAtTime(spec.startHz, when);
    body.frequency.exponentialRampToValueAtTime(spec.kneeHz, when + knee);
    body.frequency.exponentialRampToValueAtTime(spec.endHz, when + settle);

    env.gain.setValueAtTime(1e-5, when);
    env.gain.linearRampToValueAtTime(Math.max(1e-4, spec.level * 0.82), when + spec.attackSec);
    env.gain.exponentialRampToValueAtTime(1e-5, when + d);
    body.start(when);
    body.stop(when + d + 0.008);

    if (spec.clickGain > 0.001) {
      const click = ctx.createOscillator();
      const clickEnv = ctx.createGain();
      click.type = "triangle";
      click.frequency.setValueAtTime(spec.clickHz, when);
      click.connect(clickEnv);
      clickEnv.connect(out);
      clickEnv.gain.setValueAtTime(Math.max(1e-5, spec.level * spec.clickGain), when);
      clickEnv.gain.exponentialRampToValueAtTime(1e-5, when + spec.clickDecay);
      click.start(when);
      click.stop(when + spec.clickDecay + 0.004);
    }
    return;
  }

  if (spec.type === "modal") {
    const ratios = spec.ratios || [1, 1.5, 2.1];
    const weights = ratios.map((_, i) => 1 / Math.pow(1 + i, 0.9));
    const weightSum = weights.reduce((x, y) => x + y, 0);
    ratios.forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      const v = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(Math.max(20, Math.min(17000, spec.baseHz * ratio)), when);
      const tail = d * (i === 0 ? 1 : Math.max(0.25, 1 - 0.13 * i));
      osc.connect(v);
      v.connect(out);
      amp(v, (lv * (0.65 + 0.2 * b) * weights[i]) / weightSum, tail);
      osc.start(when);
      osc.stop(when + tail + 0.012);
    });
  } else if (spec.type === "fm") {
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const depth = ctx.createGain();
    const vol = ctx.createGain();
    carrier.type = "sine";
    mod.type = "sine";
    carrier.frequency.setValueAtTime(spec.baseHz, when);
    mod.frequency.setValueAtTime(spec.baseHz * spec.ratio, when);

    mod.connect(depth);
    depth.connect(carrier.frequency);
    depth.gain.setValueAtTime(spec.baseHz * spec.index * (0.6 + 0.6 * b), when);
    depth.gain.exponentialRampToValueAtTime(0.001, when + d * 0.55);

    carrier.connect(vol);
    amp(vol, lv * (0.45 + 0.1 * b), d);
    if (spec.steps > 0) {
      const sh = ctx.createWaveShaper();
      sh.curve = __xenFmStepCurves.get(spec.steps);
      vol.connect(sh);
      sh.connect(out);
    } else {
      vol.connect(out);
    }
    carrier.start(when);
    mod.start(when);
    carrier.stop(when + d + 0.012);
    mod.stop(when + d + 0.012);
  }
}

/**
 * Creates a Web Audio drum synthesizer bound to context `e` and bus `t`.
 * Supports all 6 lanes (kick, snare, hat_closed, hat_open, clap, perc), hi-hat choke groups,
 * per-lane EQ routing, Hall/Echo auxiliary sends, and swing-scheduled pattern steps.
 */
function __drumLegacySynth(/** @type {BaseAudioContext} */ e, /** @type {import('../ts/live/drumBodies').DrumBus} */ t, /** @type {AudioBuffer=} */ sharedNoise, primeFilters = false, eqContext = e) {
  const n = sharedNoise ?? r2e(e);
  const initFilter = (/** @type {AudioParam} */ param, /** @type {number} */ value, time) => {
    if (primeFilters) param.value = value;
    param.setValueAtTime(value, time);
  };

  let voiceEQ = null;
  let /** @type {GainNode | null} */ r = null; // Active open-hat gain node for closed-hat choke

  /** Routes voice output `g` through optional lane EQ, Hall/Echo sends, and stereo panner. */
  const a = (/** @type {BiquadFilterNode | GainNode} */ g, /** @type {number} */ y, /** @type {number} */ x) => {
    const target = voiceEQ ? __f52DrumEQBus(eqContext, t, voiceEQ.lane, voiceEQ.config, x) : t;
    /* DRUM-HALL-01 + DRUM-ECHO-LANES-01: offline stem renders and the cold live path send the hit
       to the long hall (Last Drum Hit · Hall) and, for a ticked lane, to the rack's echo input. */
    if (voiceEQ) {
      const hallAmt = voiceEQ.hall > 0.001 ? Math.min(1, voiceEQ.hall) : 0;
      if (hallAmt) {
        const hin =
          t.__xenDrumMix?.hallTap?.() ||
          (typeof __xenDrumHallFor === "function" ? __xenDrumHallFor(eqContext, t) : null);
        if (hin) {
          const hs = e.createGain();
          hs.gain.setValueAtTime(hallAmt, x);
          g.connect(hs);
          hs.connect(hin);
        }
      }
      const et = t.__xenDrumMix?.echoTapFor?.(voiceEQ.lane);
      if (et) {
        const es = e.createGain();
        g.connect(es);
        es.connect(et);
      }
    }
    if (typeof e.createStereoPanner === "function") {
      const A = e.createStereoPanner();
      A.pan.setValueAtTime(clampNum(y, -1, 1), x);
      g.connect(A);
      A.connect(target);
      return A;
    }
    g.connect(target);
    return null;
  };

  /** Fast exponential choke for open hi-hat when a closed hat triggers. */
  const o = (g, y, x = 0.012) => {
    if (g) {
      g.gain.cancelScheduledValues(y);
      g.gain.setTargetAtTime(1e-4, y, Math.max(0.002, x));
    }
  };

  const i = () => {
    const g = e.createBufferSource();
    g.buffer = n;
    return g;
  };

  /** Kick: pitched body oscillator + high-passed noise click -> tanh shaper -> swept low-pass. */
  const s = (/** @type {number} */ g, /** @type {number} */ y, /** @type {string} */ x, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ A) => {
    const M = Gb[x];
    const v = e.createOscillator();
    const w = e.createGain();
    const R = i();
    const k = e.createBiquadFilter();
    const I = e.createGain();
    const E = e.createGain();
    const F = e.createWaveShaper();
    const L = e.createBiquadFilter();

    v.type = M.kickOsc;
    v.connect(w);
    w.connect(E);
    R.connect(k);
    k.connect(I);
    I.connect(E);
    E.connect(F);
    F.connect(L);
    a(L, A.pan, g);

    const B = M.kickDrive * lerpNum(0.78, 1.22, A.edge);
    const O = M.kickDecay * A.decayScale * lerpNum(1.18, 0.84, A.snap) * lerpNum(1.16, 0.9, 1 - A.softness);
    F.curve = hk(B);

    L.type = "lowpass";
    initFilter(L.frequency, M.kickPitchStart * lerpNum(5.4, 6.8, A.air), g);
    L.frequency.exponentialRampToValueAtTime(Math.max(140, M.kickPitchEnd * lerpNum(6.2, 7.6, A.air)), g + O);

    v.frequency.setValueAtTime(M.kickPitchStart, g);
    v.frequency.exponentialRampToValueAtTime(M.kickPitchEnd, g + O);
    w.gain.setValueAtTime(Math.max(1e-4, y), g);
    w.gain.exponentialRampToValueAtTime(1e-4, g + O);

    k.type = "highpass";
    initFilter(k.frequency, M.kickClickHz + B * 180 + A.air * 720, g);
    I.gain.setValueAtTime(y * lerpNum(0.08, 0.22, A.snap), g);
    I.gain.exponentialRampToValueAtTime(1e-4, g + lerpNum(0.024, 0.012, A.snap));

    v.start(g);
    v.stop(g + O + 0.02);
    R.start(g);
    R.stop(g + 0.02);
  };

  /** Snare: pitched shell oscillator + band-passed/high-passed snare wire noise -> tanh shaper. */
  const l = (/** @type {number} */ g, /** @type {number} */ y, /** @type {string} */ x, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ A) => {
    const M = Gb[x];
    const v = e.createOscillator();
    const w = e.createGain();
    const R = i();
    const k = e.createBiquadFilter();
    const I = e.createBiquadFilter();
    const E = e.createGain();
    const F = e.createWaveShaper();
    const L = e.createGain();

    v.type = M.snareOsc;
    v.connect(w);
    w.connect(F);
    R.connect(k);
    k.connect(I);
    I.connect(E);
    E.connect(F);
    F.connect(L);
    a(L, A.pan, g);

    F.curve = hk(lerpNum(1.05, 2.1, (A.edge + A.snap) * 0.5));
    v.frequency.setValueAtTime(M.snareToneHz * lerpNum(0.92, 1.12, A.snap), g);
    v.frequency.exponentialRampToValueAtTime(
      M.snareToneHz * lerpNum(0.5, 0.72, A.softness),
      g + lerpNum(0.08, 0.13, A.softness) * A.decayScale
    );
    w.gain.setValueAtTime(y * lerpNum(0.18, 0.34, A.snap), g);
    w.gain.exponentialRampToValueAtTime(1e-4, g + lerpNum(0.08, 0.14, A.softness) * A.decayScale);

    k.type = "bandpass";
    initFilter(k.frequency, M.snareNoiseHz * lerpNum(0.82, 1.18, A.air), g);
    initFilter(k.Q, 0.7 + M.noiseColor * 0.75 + A.snap * 0.3, g);
    I.type = "highpass";
    initFilter(I.frequency, 1100 + M.noiseColor * 700 + A.air * 1200, g);

    E.gain.setValueAtTime(y * lerpNum(0.42, 0.78, A.edge), g);
    E.gain.exponentialRampToValueAtTime(1e-4, g + lerpNum(0.21, 0.12, A.snap) * A.decayScale);
    L.gain.setValueAtTime(1, g);
    L.gain.exponentialRampToValueAtTime(1e-4, g + lerpNum(0.28, 0.18, A.snap) * A.decayScale);

    v.start(g);
    v.stop(g + 0.16);
    R.start(g);
    R.stop(g + 0.2);
  };

  /** Hi-hat (closed / open): triple-filtered noise + detuned metallic oscillator pair (0.43 / 0.57) + choke. */
  const c = (/** @type {number} */ g, /** @type {number} */ y, /** @type {string} */ x, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ A, M = !1) => {
    const v = Gb[x];
    const w = i();
    const R = e.createBiquadFilter();
    const k = e.createBiquadFilter();
    const I = e.createBiquadFilter();
    const E = e.createOscillator();
    const F = e.createOscillator();
    const L = e.createGain();
    const B = e.createGain();
    const O = e.createGain();
    const T = e.createWaveShaper();
    const _ = e.createGain();

    w.connect(R);
    R.connect(k);
    k.connect(I);
    I.connect(B);
    B.connect(O);
    E.type = v.hatOscA;
    F.type = v.hatOscB;
    E.connect(L);
    F.connect(L);
    L.connect(O);
    O.connect(T);
    T.connect(_);
    a(_, A.pan, g);

    const G = v.hatHz * lerpNum(0.78, 1.14, A.air) * (M ? 0.92 : 0.84);
    R.type = "highpass";
    initFilter(R.frequency, G * lerpNum(0.5, 0.7, A.air), g);
    k.type = "bandpass";
    initFilter(k.frequency, G, g);
    initFilter(k.Q, lerpNum(0.55, 0.95, A.edge) * (M ? 0.9 : 1), g);
    I.type = "lowpass";
    initFilter(I.frequency, Math.min(12e3, G * lerpNum(0.95, 1.32, A.air) * (M ? 1.12 : 1)), g);
    initFilter(I.Q, 0.25 + A.edge * 0.12, g);

    B.gain.setValueAtTime(v.hatNoiseMix, g);
    E.frequency.setValueAtTime(G * 0.43, g);
    F.frequency.setValueAtTime(G * 0.57, g);
    fk(
      L,
      g,
      y * lerpNum(0.04, 0.12, A.edge) * v.hatMetalMix,
      lerpNum(0.0032, 0.0012, A.snap),
      (M ? lerpNum(0.042, 0.02, A.snap) : lerpNum(0.026, 0.012, A.snap)) * A.decayScale
    );
    T.curve = hk(lerpNum(0.72, 1.8, A.edge));
    fk(
      _,
      g,
      y * (M ? 0.2 : 0.15) * lerpNum(0.85, 1.12, A.air),
      lerpNum(0.0034, 0.0012, 1 - A.softness),
      (M ? v.hatDecay * lerpNum(1.18, 0.76, A.snap) : v.hatDecay * lerpNum(0.92, 0.55, A.snap)) * A.decayScale
    );

    if (!M && A.chokeGroup === "hat") o(r, g, 0.01);
    if (M && A.chokeGroup === "hat") r = _;

    const stopAt = g + (M ? 0.14 : 0.065);
    w.start(g);
    w.stop(stopAt);
    E.start(g);
    F.start(g);
    E.stop(stopAt);
    F.stop(stopAt);
    return _;
  };

  /** Clap: staggered multi-burst high-passed noise flames spaced by `clapSpacing`. */
  const d = (/** @type {number} */ g, /** @type {number} */ y, /** @type {string} */ x, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ A) => {
    const M = Gb[x];
    Array.from({ length: M.clapBursts }, (v, w) => w).forEach((v) => {
      const w = v * M.clapSpacing;
      const R = i();
      const k = e.createBiquadFilter();
      const I = e.createGain();
      R.connect(k);
      k.connect(I);
      a(I, A.pan, g);

      k.type = "highpass";
      initFilter(k.frequency, M.snareNoiseHz * 0.75 + v * 120 + A.air * 300, g + w);
      fk(
        I,
        g + w,
        y * Math.max(0.04, 0.12 - v * 0.024) * lerpNum(0.9, 1.15, A.snap),
        lerpNum(0.0022, 0.0012, A.snap),
        lerpNum(0.034, 0.018, A.snap) * A.decayScale
      );
      R.start(g + w);
      R.stop(g + w + 0.08);
    });
  };

  /** Perc: resonant bandpass-filtered pitch-drop oscillator. */
  const p = (/** @type {number} */ g, /** @type {number} */ y, /** @type {string} */ x, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ A) => {
    const M = Gb[x];
    const v = e.createOscillator();
    const w = e.createBiquadFilter();
    const R = e.createGain();
    v.type = M.percOsc;
    v.connect(w);
    w.connect(R);
    a(R, A.pan, g);

    w.type = "bandpass";
    initFilter(w.frequency, 520 * M.percRatio * lerpNum(0.88, 1.2, A.air), g);
    initFilter(w.Q, 3.8 + A.edge * 1.4, g);
    v.frequency.setValueAtTime(280 * M.percRatio, g);
    v.frequency.exponentialRampToValueAtTime(
      180 * M.percRatio,
      g + lerpNum(M.percDecay, M.percDecay * 0.7, A.snap) * A.decayScale
    );
    R.gain.setValueAtTime(y * lerpNum(0.18, 0.28, A.snap), g);
    R.gain.exponentialRampToValueAtTime(
      1e-4,
      g + lerpNum(M.percDecay * 1.2, M.percDecay * 0.82, A.snap) * A.decayScale
    );
    v.start(g);
    v.stop(g + M.percDecay * A.decayScale + 0.02);
  };

  /** Triggers one drum lane hit, delegating to `__xenRenderExtended` if the kit defines a model. */
  const f = (/** @type {string} */ g, /** @type {number} */ y, /** @type {number} */ x, /** @type {string} */ A, M, /** @type {(import('../ts/live/drumBodies').DrumLaneRoute | undefined | null)=} */ eqRef) => {
    const v = tO(M);
    const w = clampNum(x, 0, 1.5);
    if (w <= 1e-4) return;
    const previous = voiceEQ;
    voiceEQ = eqRef || null;
    try {
      const extra = __xenExtraRecipe(A, g, v, w);
      if (extra) {
        const gain = e.createGain();
        a(gain, v.pan, y);
        __xenRenderExtended(e, gain, y, extra);
        return;
      }
      switch (g) {
        case "kick":
          s(y, w, A, v);
          break;
        case "snare":
          l(y, w, A, v);
          break;
        case "hat_closed":
          return c(y, w, A, v, !1);
        case "hat_open":
          return c(y, w, A, v, !0);
        case "clap":
          d(y, w, A, v);
          break;
        case "perc":
          p(y, w, A, v);
          break;
      }
    } finally {
      voiceEQ = previous;
    }
  };

  return {
    trigger: f,
    schedulePattern: (g, y, x, A, M, v, w) => {
      const R = tO(v);
      const k = 0.004 + R.swing * 0.018;
      const I = x + k;
      const E = Math.max(0, x - k * 0.45);
      const F = PL(g, y);
      if (F.length) {
        F.forEach((L) => {
          const B = L.timing === "late" ? I : L.timing === "early" ? E : x;
          const O =
            L.laneId === "hatClosed"
              ? "hat_closed"
              : L.laneId === "hatOpen"
                ? "hat_open"
                : L.laneId;
          f(O, B, A * (L.levelMultiplier ?? 1), C0({ laneId: L.laneId, globalKit: M, overrides: w }), R);
        });
      }
    },
  };
}