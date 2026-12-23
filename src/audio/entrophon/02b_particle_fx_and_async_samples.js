/**
 * Particle FX Preparation, Stem Cache & Async Sample Ownership
 *
 * Part 2 of the Entrophon backend (continues 02_worklet_and_voice_backend.js).
 * Implements the ML LRU stem cache, Pure Sample tone plans, P3C Particle FX snapshots, and async sample guards.
 */
class ML {
  constructor(t, n) {
    if (((this.capacity = t), (this.build = n), !Number.isSafeInteger(t) || t < 1))
      throw new RangeError("Invalid curve cache capacity");
    this.keys = new Float64Array(t);
  }
  entries = new Map();
  keys;
  cursor = 0;
  get(t) {
    if (!Number.isFinite(t) || Object.is(t, -0)) return this.build(t);
    const n = this.entries.get(t);
    if (n !== void 0) return n;
    const r = this.build(t);
    return (
      this.entries.size === this.capacity && this.entries.delete(this.keys[this.cursor]),
      (this.keys[this.cursor] = t),
      (this.cursor = (this.cursor + 1) % this.capacity),
      this.entries.set(t, r),
      r
    );
  }
  get size() {
    return this.entries.size;
  }
}
const nwe = new ML(64, RP);
function rwe(e, t) {
  if (!e.noiseBuffer) return !1;
  const n = Me(t.psyBias, 0, 1);
  if (n <= 0.04 || t.volume <= 1e-4) return !1;
  const r = t.intendedStartTimeSec !== void 0,
    a = t.intendedStartTimeSec ?? e.ctx.currentTime + t.offset;
  if (r && (!Number.isFinite(a) || !Jp(e.ctx, a, 0.02)))
    return (e.recordAudioPressureCount("noise-accent-buffer", "voice-rejected", 1), !1);
  const o = Array.isArray(t.targetDestinations)
      ? t.targetDestinations
      : t.targetDestinations
        ? [t.targetDestinations]
        : [],
    i = t.acquireVoice?.();
  if (t.acquireVoice && !i) return !1;
  const s = [];
  let l = !1,
    c;
  const d = () => {
      l ||
        ((l = !0),
        s.forEach((f) => {
          try {
            f.disconnect();
          } catch {}
        }),
        i?.release());
    },
    p = (f) => (s.push(f), f);
  try {
    const f = e.getMainOutput(e.ctx),
      b = i?.auxTargets ?? o,
      g = Math.max(a, e.ctx.currentTime + 0.005);
    c = p(e.ctx.createBufferSource());
    const y = p(e.ctx.createBiquadFilter()),
      x = p(e.ctx.createBiquadFilter()),
      A = p(e.ctx.createWaveShaper()),
      M = p(e.ctx.createGain());
    ((c.buffer = e.noiseBuffer),
      (y.type = "highpass"),
      y.frequency.setValueAtTime(Me(t.baseFreq * (2.8 + n * 2.1), 1100, 6200), g),
      (x.type = "bandpass"),
      x.frequency.setValueAtTime(Me(t.baseFreq * (4.8 + n * 3.8), 1800, 8400), g),
      x.Q.setValueAtTime(0.8 + n * 4.6, g),
      (A.curve = nwe.get(0.85 + n * 1.6)),
      (A.oversample = "2x"));
    const v = g + (0.0012 + (1 - n) * 0.0018),
      w = g + (0.016 + n * 0.028);
    return (
      M.gain.setValueAtTime(1e-4, g),
      M.gain.exponentialRampToValueAtTime(
        Math.max(2e-4, t.volume * (0.02 + n * 0.11) * (i?.gainScale ?? 1)),
        v
      ),
      M.gain.exponentialRampToValueAtTime(1e-4, w),
      c.connect(y),
      y.connect(x),
      x.connect(A),
      A.connect(M),
      M.connect(f),
      b.forEach((R) => {
        R && R !== f && M.connect(R);
      }),
      (c.onended = d),
      e.recordAudioPressureCount("noise-accent-buffer", "buffer-source-start", 1),
      c.start(g),
      c.stop(w + 0.02),
      !0
    );
  } catch {
    try {
      c?.stop();
    } catch {}
    return (d(), !1);
  }
}
const awe = (e) => {
  e.forEach((t) => {
    try {
      t?.disconnect();
    } catch {}
  });
};
function owe(e, t, n, r, a) {
  if (!e.audioCtx || !e.enabled || !e.bodyEnabled || e.topologyMode === "installation") return;
  e = {
    ...e,
    destination: __XenAvalanche.route(e.audioCtx, __XenAvalanche.lane(a), e.destination)
  };
  const o = e.destination;
  if (!o) return;
  const i = e.audioCtx,
    s = i.currentTime,
    l = Me(a?.bodyScale ?? 1, 0, 1.25),
    c = Me(r * l, 0, 1.4);
  if (c <= 0.001) return;
  if (a?.renderClass !== "particle" && __wave39Body(e, t, n, r, a) !== null) return;
  const { modal: d, controls: p } = e,
    f = 0.28 + p.coupling * 0.72,
    b = d.modes[1]?.freq ?? d.modes[0]?.freq ?? n,
    g = (A, M, v, w, R) => {
      const k = (B) => (R.push(B), B),
        I = k(i.createBiquadFilter()),
        E = k(i.createBiquadFilter()),
        F = k(i.createBiquadFilter()),
        L = k(i.createGain());
      ((I.type = "bandpass"),
        I.frequency.setValueAtTime(s2(M * 0.78 + b * 0.22, 70, 6200), w),
        I.Q.setValueAtTime(t.q, w),
        (E.type = "highpass"),
        E.frequency.setValueAtTime(t.highpassHz, w),
        (F.type = "lowpass"),
        F.frequency.setValueAtTime(t.lowpassHz, w),
        L.gain.setValueAtTime(1e-4, w),
        L.gain.linearRampToValueAtTime(Math.max(2e-4, v), w + t.attack),
        L.gain.exponentialRampToValueAtTime(1e-4, w + t.duration),
        A.connect(I),
        I.connect(E),
        E.connect(F),
        F.connect(L),
        L.connect(o));
    },
    y = (A, M, v, w, R, k, I) => {
      const E = a?.acquireVoice ? a.acquireVoice() : { gainScale: 1, release: () => {} };
      if (!E) return !1;
      const F = [];
      let L = null,
        B = !1,
        O = !1;
      const T = () => {
        O || ((O = !0), awe(F), E.release());
      };
      try {
        return (
          (L = A()),
          F.push(L),
          M(L),
          g(L, v, w * E.gainScale, R, F),
          (L.onended = T),
          L.start(R),
          (B = !0),
          L.stop(k),
          e.recordAudioPressureCount("room3-body-exciter", I, 1),
          !0
        );
      } catch {
        if (B)
          try {
            L?.stop();
          } catch {}
        return (T(), !1);
      }
    },
    x = t.voices.slice(0, Math.max(1, a?.voiceBudget ?? t.voices.length));
  for (const A of x) {
    const M = s + (A.delay ?? 0),
      v = s2(n * A.ratio, 50, 4200);
    if (a?.renderClass === "particle" && M - i.currentTime >= 0.005) {
      const w = v * 2 ** ((A.detuneCents ?? 0) / 1200),
        R = g6(i, A.type, w, 3);
      if (R !== void 0) {
        if (R) {
          let k;
          try {
            k = a.acquireVoice ? a.acquireVoice() : { gainScale: 1, release: () => {} };
          } catch (I) {
            throw (R.bridge.cancel(R), I);
          }
          k
            ? R.bridge.submit(
                R,
                {
                  frequency: w,
                  type: A.type,
                  filters: [
                    { type: "bandpass", frequency: s2(v * 0.78 + b * 0.22, 70, 6200), q: t.q },
                    { type: "highpass", frequency: t.highpassHz, q: 1 },
                    { type: "lowpass", frequency: t.lowpassHz, q: 1 }
                  ],
                  envelope: {
                    start: M,
                    peakAt: M + t.attack,
                    releaseAt: M + t.attack,
                    floorAt: M + t.duration,
                    stop: M + t.duration + 0.06,
                    floor: 1e-4,
                    peak: Math.max(2e-4, c * f * t.bodyGain * A.gain * k.gainScale),
                    mode: "exponential"
                  }
                },
                [o],
                k.release
              )
            : R.bridge.cancel(R);
        }
        continue;
      }
    }
    y(
      () => i.createOscillator(),
      (w) => {
        const R = w;
        ((R.type = A.type),
          R.frequency.setValueAtTime(v, M),
          A.detuneCents && R.detune.setValueAtTime(A.detuneCents, M));
      },
      v,
      c * f * t.bodyGain * A.gain,
      M,
      M + t.duration + 0.06,
      "oscillator-start"
    );
  }
  t.noiseGain > 0 &&
    e.noiseBuffer &&
    y(
      () => i.createBufferSource(),
      (A) => {
        A.buffer = e.noiseBuffer;
      },
      b * 1.4,
      c * f * t.bodyGain * t.noiseGain,
      s,
      s + t.duration + 0.04,
      "buffer-source-start"
    );
}
const iwe = "current_db_v2";
function swe(e) {
  return e.bodyScale >= 0.84 ? 4 : e.bodyScale >= 0.56 ? 2 : 1;
}
function lwe(e, t, n) {
  return e * (0.84 + t * 0.26 + n * 0.14);
}
function cwe(e, t) {
  if (t.tonePlanning.playbackRoute.kind === "sample" && t.sourceKind !== "resident") {
    const n = t.tonePlanning,
      { brightness, attackHardness } = n.axes;
    const plan = e.beginTransientEvent("particle", 1, lwe(t.volume, brightness, attackHardness));
    const profile = t.sampleProfileMode ?? iwe;
    return {
      dispatchRequest: {
        freq: t.freq,
        rootFreq: t.rootFreq,
        volume: t.volume,
        requestedAtMs: t.requestedAtMs,
        when: t.when,
        offset: n.offset,
        sourceKind: t.sourceKind,
        sustainExtended: t.sustainExtended === true,
        presetRoute: n.playbackRoute,
        synthTonePlan: n.synthTonePlan,
        axes: n.axes,
        targetDestinations: t.targetDestinations,
        transientPlan: plan,
        bodyVoiceBudget: 0,
        sampleProfileMode: profile,
        previewDurationSec: t.previewDurationSec,
        bodyProfile: null
      },
      transientPlan: plan,
      bodyVoiceBudget: 0,
      sampleProfileMode: profile
    };
  }
  const { tonePlanning: n } = t,
    { brightness: r, attackHardness: a } = n.axes,
    o = kH(n.synthPresetId, n.axes),
    i = Math.min(4, o.voices.length) + (o.noiseGain > 0 ? 1 : 0),
    s =
      n.synthTonePlan.introTones.length +
      (n.playbackRoute.kind === "sample" ? 1 : n.synthTonePlan.mainTones.length) +
      (n.synthTonePlan.noiseAccentVolumeScale !== null ? 1 : 0),
    l = e.beginTransientEvent(
      "particle",
      Math.max(aAe(n.synthPresetId), s) + i,
      lwe(t.volume, r, a)
    ),
    c = swe(l),
    d = t.sampleProfileMode ?? iwe;
  return {
    dispatchRequest: {
      freq: t.freq,
      rootFreq: t.rootFreq,
      volume: t.volume,
      requestedAtMs: t.requestedAtMs,
      when: t.when,
      offset: n.offset,
      sourceKind: t.sourceKind,
      sustainExtended: t.sustainExtended === !0,
      presetRoute: n.playbackRoute,
      synthTonePlan: n.synthTonePlan,
      axes: n.axes,
      targetDestinations: t.targetDestinations,
      transientPlan: l,
      bodyVoiceBudget: c,
      sampleProfileMode: d,
      bodyProfile: o
    },
    transientPlan: l,
    bodyVoiceBudget: c,
    sampleProfileMode: d
  };
}
const uwe = "__XENSONAR_PARTICLE_VOICE_POOL_LIVE_REPORT__",
  dwe = 0.16,
  mwe = 4,
  pwe = 0.992,
  Ft = {
    counters: {
      intentTotal: 0,
      particleIntentTotal: 0,
      residentIntentTotal: 0,
      previewIntentTotal: 0,
      admittedTotal: 0,
      rejectedTotal: 0,
      thinnedTotal: 0,
      deferredTotal: 0,
      overflowDeferredTotal: 0,
      dispatchedTotal: 0,
      synthDispatchTotal: 0,
      sampleDispatchTotal: 0,
      bodyExciterTriggerTotal: 0,
      strongImpactTotal: 0
    },
    lastSourceKind: null,
    lastPressureSource: null,
    lastAudioPressureAction: null,
    lastRequestedVolume: null,
    lastAdmittedVolume: null,
    lastVolumeScale: null,
    lastFreq: null,
    lastBodyVoiceBudget: null,
    lastTransientIntensity: null,
    lastDispatchKind: null,
    lastSampleProfileMode: null,
    lastIntentAtMs: null,
    lastAdmissionAtMs: null,
    lastRejectAtMs: null,
    lastThinAtMs: null,
    lastDeferredAtMs: null,
    lastDispatchAtMs: null,
    lastStrongImpactAtMs: null
  };
function Zw() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function Tf(e) {
  return typeof e == "number" && Number.isFinite(e) ? Number(e.toFixed(4)) : null;
}
function lp(e, t) {
  return t === null ? null : Math.max(0, Math.round(e - t));
}
let ik = null;
const hwe = 300;
function wL() {
  typeof window > "u" ||
    ik !== null ||
    (ik = setTimeout(() => {
      ((ik = null), fwe());
    }, hwe));
}
function fwe() {
  const e = Zw(),
    t = [];
  (Ft.counters.intentTotal <= 0 && t.push("no-particle-intents-observed"),
    Ft.counters.rejectedTotal > 0 &&
      Ft.counters.dispatchedTotal <= 0 &&
      t.push("particle-drops-without-dispatch"));
  let n = "no-particle-intents-observed";
  Ft.counters.strongImpactTotal > 0
    ? (n = "strong-impact-preserved")
    : Ft.counters.rejectedTotal > 0
      ? (n = "drop-protected")
      : Ft.counters.thinnedTotal > 0
        ? (n = "thinning-observed")
        : Ft.counters.dispatchedTotal > 0
          ? (n = "dispatch-observed")
          : Ft.counters.admittedTotal > 0 && (n = "admission-observed");
  const r = {
    version: 1,
    reportKind: "xensonar-particle-voice-pool-live-report",
    generatedAtIso: new Date().toISOString(),
    decision: n,
    counters: { ...Ft.counters },
    lastSourceKind: Ft.lastSourceKind,
    lastPressureSource: Ft.lastPressureSource,
    lastAudioPressureAction: Ft.lastAudioPressureAction,
    lastRequestedVolume: Tf(Ft.lastRequestedVolume),
    lastAdmittedVolume: Tf(Ft.lastAdmittedVolume),
    lastVolumeScale: Tf(Ft.lastVolumeScale),
    lastFreq: Tf(Ft.lastFreq),
    lastBodyVoiceBudget: Tf(Ft.lastBodyVoiceBudget),
    lastTransientIntensity: Tf(Ft.lastTransientIntensity),
    lastDispatchKind: Ft.lastDispatchKind,
    lastSampleProfileMode: Ft.lastSampleProfileMode,
    lastIntentAgeMs: lp(e, Ft.lastIntentAtMs),
    lastAdmissionAgeMs: lp(e, Ft.lastAdmissionAtMs),
    lastRejectAgeMs: lp(e, Ft.lastRejectAtMs),
    lastThinAgeMs: lp(e, Ft.lastThinAtMs),
    lastDeferredAgeMs: lp(e, Ft.lastDeferredAtMs),
    lastDispatchAgeMs: lp(e, Ft.lastDispatchAtMs),
    lastStrongImpactAgeMs: lp(e, Ft.lastStrongImpactAtMs),
    blockers: t,
    note: "Particle voice-pool live report: observes intent, admission, drop/thin, overflow defer, and strong body/impact events without activating a particle Worklet."
  };
  return (typeof window < "u" && (window[uwe] = r), r);
}
function gwe(e) {
  const t = Zw();
  ((Ft.counters.intentTotal += 1),
    e.sourceKind === "resident"
      ? (Ft.counters.residentIntentTotal += 1)
      : e.sourceKind === "preview"
        ? (Ft.counters.previewIntentTotal += 1)
        : (Ft.counters.particleIntentTotal += 1),
    (Ft.lastSourceKind = e.sourceKind),
    (Ft.lastRequestedVolume = e.requestedVolume),
    (Ft.lastFreq = typeof e.freq == "number" && Number.isFinite(e.freq) ? e.freq : Ft.lastFreq),
    (Ft.lastIntentAtMs = t),
    wL());
}
function sk(e) {
  const t = Zw();
  ((Ft.lastSourceKind = e.sourceKind),
    (Ft.lastPressureSource = e.pressureSource),
    (Ft.lastAudioPressureAction = e.action),
    (Ft.lastRequestedVolume = e.requestedVolume),
    (Ft.lastAdmittedVolume = e.admittedVolume));
  const n = e.requestedVolume > 0 ? e.admittedVolume / e.requestedVolume : 0;
  ((Ft.lastVolumeScale = n),
    e.action === "voice-rejected"
      ? ((Ft.counters.rejectedTotal += 1), (Ft.lastRejectAtMs = t))
      : ((Ft.counters.admittedTotal += 1),
        (Ft.lastAdmissionAtMs = t),
        n < pwe && ((Ft.counters.thinnedTotal += 1), (Ft.lastThinAtMs = t))),
    wL());
}
function bwe(e) {
  const t = Zw();
  ((Ft.counters.dispatchedTotal += 1),
    e.dispatchKind === "sample"
      ? (Ft.counters.sampleDispatchTotal += 1)
      : (Ft.counters.synthDispatchTotal += 1),
    (Ft.counters.bodyExciterTriggerTotal += 1),
    (Ft.lastSourceKind = e.sourceKind),
    (Ft.lastDispatchKind = e.dispatchKind),
    (Ft.lastRequestedVolume = e.volume),
    (Ft.lastAdmittedVolume = e.volume),
    (Ft.lastFreq = e.freq),
    (Ft.lastBodyVoiceBudget = e.bodyVoiceBudget),
    (Ft.lastTransientIntensity = e.transientIntensity),
    (Ft.lastSampleProfileMode = e.sampleProfileMode ?? null),
    (Ft.lastDispatchAtMs = t),
    (e.bodyVoiceBudget >= mwe || e.volume >= dwe) &&
      ((Ft.counters.strongImpactTotal += 1), (Ft.lastStrongImpactAtMs = t)),
    wL());
}
const ywe = 5e-4;
function Swe(e) {
  return e === "resident" ? "resident-synth-tone" : "particle-synth-tone";
}
function vwe(e, t) {
  const n = Swe(t.sourceKind),
    r = Ete(e.guardState, t.nowSec, t.sourceKind, t.volume, t.traceId);
  if (!r.allowed)
    return (
      e.recordAudioPressureCount(n, "voice-rejected", 1),
      sk({
        sourceKind: t.sourceKind,
        pressureSource: n,
        action: "voice-rejected",
        requestedVolume: t.volume,
        admittedVolume: 0
      }),
      { allowed: !1, volume: 0, source: n }
    );
  const a = t.volume * r.volumeScale;
  return a <= ywe
    ? (e.recordAudioPressureCount(n, "voice-rejected", 1),
      sk({
        sourceKind: t.sourceKind,
        pressureSource: n,
        action: "voice-rejected",
        requestedVolume: t.volume,
        admittedVolume: 0
      }),
      { allowed: !1, volume: 0, source: n })
    : (e.recordAudioPressureCount(n, "voice-admitted", 1),
      sk({
        sourceKind: t.sourceKind,
        pressureSource: n,
        action: "voice-admitted",
        requestedVolume: t.volume,
        admittedVolume: a
      }),
      { allowed: !0, volume: a, source: n });
}
function zt(e, t, n, r, a, o, i, s) {
  return { freq: e, offset: t, dur: n, type: r, volume: a, q: o, cutoff: i, prominence: s };
}
function Awe({
  preset: e,
  freq: t,
  offset: n,
  volume: r,
  axes: a,
  sampleRoute: o,
  random: i = Math.random
}) {
  const { brightness: s, attackHardness: l } = a,
    c = Me(s, 0, 1),
    d = Me(l, 0, 1),
    p = 700 + c * 4200 + d * 900,
    f = 1.2 + c * 2.8 + d * 4.8,
    b = 0.88 + c * 0.2 + (1 - d) * 0.08,
    g = 0.9 + d * 0.28 + c * 0.06,
    y = c > 0.62 ? "sawtooth" : "square",
    x = t * (1.85 + c * 1.35 + d * 0.18),
    A = 0.045 + c * 0.11 - d * 0.015,
    M = Me(1700 + c * 1500 + d * 260, 900, 5200),
    v = d > 0.7 ? "square" : "triangle",
    w = t * (3.6 + d * 3.2 + c * 0.32),
    R = 0.018 + d * 0.04,
    k = Me(3600 + d * 3e3 + c * 600, 2200, 9e3),
    I = [];
  let E = null;
  if (o)
    return (
      c > 0.08 &&
        I.push(
          zt(x, n + 0.002, Math.max(0.025, A), y, r * (0.04 + c * 0.1), 2.2 + c * 3.2, M, 0.12)
        ),
      d > 0.1 && (I.push(zt(w, n, R, v, r * (0.03 + d * 0.08), 1.1 + d * 1.8, k, 0.1)), (E = 0.72)),
      { sitarBias: c, psyBias: d, introTones: I, mainTones: [], noiseAccentVolumeScale: E }
    );
  (c > 0.08 &&
    I.push(zt(x, n + 0.002, Math.max(0.025, A), y, r * (0.08 + c * 0.18), 2.4 + c * 4.4, M, 0.18)),
    d > 0.1 && (I.push(zt(w, n, R, v, r * (0.04 + d * 0.12), 1.1 + d * 2.1, k, 0.12)), (E = 1)));
  const F = [];
  return (
    e === "glass_ping"
      ? F.push(
          zt(
            t,
            n,
            0.3 + c * 0.26 - d * 0.1 + i() * 0.12,
            c > 0.52 ? "square" : "triangle",
            r * b,
            1.8 + c * 1.6 + d * 2.2,
            p + 900,
            1
          ),
          zt(
            t * (2 + c * 0.44 + d * 0.08),
            n + 0.018,
            0.14 + c * 0.18 - d * 0.03,
            c > 0.62 ? "sawtooth" : "sine",
            r * (0.16 + c * 0.24 + d * 0.08),
            1.3 + c * 1.6 + d * 1.1,
            p + 1900,
            0.44
          )
        )
      : e === "marimba"
        ? F.push(
            zt(
              t,
              n,
              0.18 + s * 0.08 - l * 0.05 + i() * 0.08,
              "sine",
              r * (0.88 + s * 0.2 + l * 0.16),
              1.1 + l * 2.4,
              900 + s * 2600,
              1
            ),
            zt(
              t * (3.2 + s * 1.2),
              n,
              0.06 + s * 0.05 - l * 0.02,
              "triangle",
              r * (0.14 + s * 0.22 + l * 0.06),
              1 + l * 0.8,
              p + 1500,
              0.28
            )
          )
        : e === "soft_pluck"
          ? F.push(
              zt(
                t,
                n,
                0.42 + c * 0.24 - d * 0.12 + i() * 0.1,
                c > 0.46 ? "square" : "triangle",
                r * (0.66 + c * 0.2 + d * 0.1),
                2.1 + c * 1.8 + d * 2.6,
                620 + c * 2600 + d * 600,
                1
              )
            )
          : e === "fm_bell"
            ? F.push(
                zt(
                  t,
                  n,
                  0.62 + s * 0.34 - l * 0.12,
                  "sine",
                  r * b,
                  1.2 + l * 2.2,
                  1400 + s * 2e3,
                  1
                ),
                zt(
                  t * (1.38 + s * 0.16),
                  n,
                  0.34 + s * 0.18 - l * 0.06,
                  "triangle",
                  r * (0.26 + s * 0.18 + l * 0.14),
                  1.1 + l * 1.1,
                  1800 + s * 2100,
                  0.48
                ),
                zt(
                  t * (2.25 + s * 0.75),
                  n,
                  0.14 + s * 0.14 - l * 0.04,
                  "triangle",
                  r * (0.1 + s * 0.1 + l * 0.06),
                  1,
                  p + 1800,
                  0.22
                )
              )
            : e === "pizzicato"
              ? F.push(
                  zt(
                    t,
                    n,
                    0.1 + c * 0.06 - d * 0.03,
                    c > 0.44 ? "square" : "triangle",
                    r * g,
                    f + c * 1.8,
                    1500 + c * 1800 + d * 800,
                    1
                  ),
                  zt(
                    t * (1.02 + c * 0.12),
                    n + 0.008,
                    0.055 + c * 0.05 - d * 0.015,
                    c > 0.72 ? "sawtooth" : "triangle",
                    r * (0.12 + c * 0.18 + d * 0.1),
                    1.8 + c * 2.6 + d * 1.8,
                    1200 + c * 1600 + d * 500,
                    0.36
                  )
                )
              : e === "steel_pan"
                ? F.push(
                    zt(
                      t,
                      n,
                      0.38 + s * 0.24 - l * 0.08,
                      "sine",
                      r * (0.74 + s * 0.24 + l * 0.12),
                      1.1 + l * 2.4,
                      1100 + s * 2200,
                      1
                    ),
                    zt(
                      t * (1.1 + s * 0.16),
                      n + 0.02,
                      0.24 + s * 0.16 - l * 0.04,
                      "sine",
                      r * (0.2 + s * 0.18 + l * 0.08),
                      1,
                      1600 + s * 2100,
                      0.52
                    ),
                    zt(
                      t * (2.05 + s * 0.85),
                      n + 0.05,
                      0.12 + s * 0.14 - l * 0.03,
                      "triangle",
                      r * (0.08 + s * 0.12 + l * 0.06),
                      1,
                      p + 1650,
                      0.24
                    )
                  )
                : e === "crystal_bowl"
                  ? F.push(
                      zt(
                        t,
                        n,
                        1.1 + s * 0.7 - l * 0.12,
                        "sine",
                        r * (0.84 + s * 0.18),
                        1 + l * 0.9,
                        700 + s * 1100,
                        1
                      ),
                      zt(
                        t + (1.1 + s * 2.2),
                        n + 0.08,
                        0.95 + s * 0.66 - l * 0.08,
                        "sine",
                        r * (0.26 + s * 0.18 + l * 0.08),
                        1,
                        840 + s * 1150,
                        0.42
                      )
                    )
                  : e === "velvet_bloom"
                    ? F.push(
                        zt(
                          t,
                          n,
                          0.92 + s * 0.62 - l * 0.16,
                          "triangle",
                          r * (0.7 + s * 0.16 + (1 - l) * 0.1),
                          1 + l * 1.4,
                          800 + s * 1650,
                          1
                        ),
                        zt(
                          t * (1.45 + s * 0.14),
                          n + 0.05,
                          0.72 + s * 0.42 - l * 0.12,
                          "sine",
                          r * (0.2 + s * 0.14 + (1 - l) * 0.06),
                          1,
                          1120 + s * 1700,
                          0.48
                        ),
                        zt(
                          t * (2 + s * 0.28),
                          n + 0.1,
                          0.42 + s * 0.3 - l * 0.08,
                          "sine",
                          r * (0.1 + s * 0.09),
                          1,
                          1520 + s * 1500,
                          0.22
                        )
                      )
                    : e === "shimmer_pad"
                      ? F.push(
                          zt(
                            t,
                            n,
                            1.28 + s * 0.92 - l * 0.16,
                            "sine",
                            r * (0.66 + s * 0.2 + (1 - l) * 0.08),
                            1 + l * 0.9,
                            720 + s * 1450,
                            1
                          ),
                          zt(
                            t * (2.01 + s * 0.16),
                            n + 0.06,
                            0.92 + s * 0.68 - l * 0.1,
                            "triangle",
                            r * (0.18 + s * 0.16),
                            1,
                            1040 + s * 1900,
                            0.38
                          ),
                          zt(
                            t * (3.02 + s * 0.24),
                            n + 0.12,
                            0.62 + s * 0.5 - l * 0.08,
                            "sine",
                            r * (0.1 + s * 0.08),
                            1,
                            1450 + s * 2050,
                            0.18
                          )
                        )
                      : e === "dust_chime"
                        ? F.push(
                            zt(
                              t,
                              n,
                              0.12 + s * 0.1 - l * 0.04,
                              "sine",
                              r * (0.46 + s * 0.22 + l * 0.1),
                              3 + l * 2.6,
                              2400 + s * 2800,
                              1
                            ),
                            zt(
                              t * (2.62 + s * 0.38),
                              n + 0.008,
                              0.08 + s * 0.07 - l * 0.02,
                              "triangle",
                              r * (0.08 + s * 0.12 + l * 0.06),
                              2 + l * 0.8,
                              4100 + s * 2200,
                              0.26
                            ),
                            zt(
                              t * (3.92 + s * 0.48),
                              n + 0.016,
                              0.06 + s * 0.05 - l * 0.02,
                              "sine",
                              r * (0.04 + s * 0.08),
                              1.6,
                              5200,
                              0.14
                            )
                          )
                        : e === "rubber_click"
                          ? F.push(
                              zt(
                                t * (0.84 + s * 0.1),
                                n,
                                0.07 + s * 0.02 - l * 0.025,
                                "triangle",
                                r * (0.74 + l * 0.14),
                                1.1 + l * 1.6,
                                820 + s * 1040,
                                1
                              ),
                              zt(
                                t * 0.52,
                                n + 0.004,
                                0.04 + s * 0.02 - l * 0.015,
                                "sine",
                                r * (0.12 + s * 0.1),
                                1,
                                500 + s * 460,
                                0.24
                              )
                            )
                          : e === "reed_pop"
                            ? F.push(
                                zt(
                                  t,
                                  n,
                                  0.11 + c * 0.06 - d * 0.025,
                                  c > 0.38 ? "square" : "triangle",
                                  r * (0.54 + c * 0.16 + d * 0.1),
                                  2 + c * 2.8 + d * 2.2,
                                  1200 + c * 1700 + d * 600,
                                  1
                                ),
                                zt(
                                  t * (1.46 + c * 0.22),
                                  n + 0.008,
                                  0.095 + c * 0.04 - d * 0.015,
                                  c > 0.62 ? "sawtooth" : "triangle",
                                  r * (0.1 + c * 0.1 + d * 0.05),
                                  2.6 + c * 1.4 + d * 0.8,
                                  1850 + c * 1700 + d * 900,
                                  0.28
                                )
                              )
                            : e === "granular_spark"
                              ? F.push(
                                  zt(
                                    t,
                                    n,
                                    0.075 + c * 0.035 - d * 0.02,
                                    c > 0.54 ? "square" : "triangle",
                                    r * (0.34 + c * 0.14 + d * 0.06),
                                    3.2 + c * 1.4 + d * 2.1,
                                    2400 + c * 1800 + d * 1200,
                                    1
                                  ),
                                  zt(
                                    t * (2.22 + c * 0.42),
                                    n + 0.003,
                                    0.055 + c * 0.04 - d * 0.015,
                                    c > 0.68 ? "sawtooth" : "sine",
                                    r * (0.08 + c * 0.1),
                                    2.4 + c * 1 + d * 0.9,
                                    3900 + c * 1300 + d * 1400,
                                    0.22
                                  ),
                                  zt(
                                    t * (3.36 + c * 0.3 + d * 0.6),
                                    n + 0.01,
                                    0.04 + c * 0.025 + d * 0.015,
                                    d > 0.6 ? "square" : "sine",
                                    r * (0.05 + c * 0.04 + d * 0.05),
                                    1.8 + d * 1.1,
                                    5e3 + c * 700 + d * 1800,
                                    0.12
                                  )
                                )
                              : e === "kalimba"
                                ? F.push(
                                    zt(
                                      t,
                                      n,
                                      0.18 + s * 0.08 - l * 0.04,
                                      "triangle",
                                      r * (0.72 + s * 0.18 + l * 0.08),
                                      1.8 + l * 1.6,
                                      1800 + s * 1200,
                                      1
                                    ),
                                    zt(
                                      t * (2.04 + s * 0.16),
                                      n + 0.012,
                                      0.12 + s * 0.06 - l * 0.03,
                                      "sine",
                                      r * (0.16 + s * 0.12),
                                      1.2,
                                      3e3 + s * 1e3,
                                      0.28
                                    )
                                  )
                                : e === "gong"
                                  ? F.push(
                                      zt(
                                        t,
                                        n,
                                        0.56 + s * 0.22 - l * 0.06,
                                        "sine",
                                        r * (0.68 + s * 0.18),
                                        1.4 + l * 1.2,
                                        1200 + s * 800,
                                        1
                                      ),
                                      zt(
                                        t * (1.5 + s * 0.08),
                                        n + 0.02,
                                        0.42 + s * 0.18 - l * 0.05,
                                        "triangle",
                                        r * (0.2 + s * 0.12),
                                        1.1,
                                        1800 + s * 900,
                                        0.36
                                      ),
                                      zt(
                                        t * (2.46 + s * 0.22),
                                        n + 0.06,
                                        0.28 + s * 0.14 - l * 0.04,
                                        "sine",
                                        r * (0.1 + s * 0.08),
                                        1,
                                        2400 + s * 700,
                                        0.18
                                      )
                                    )
                                  : e === "chime"
                                    ? F.push(
                                        zt(
                                          t,
                                          n,
                                          0.22 + s * 0.08 - l * 0.03,
                                          "sine",
                                          r * (0.54 + s * 0.18 + l * 0.08),
                                          3.2 + l * 1.8,
                                          2800 + s * 1600,
                                          1
                                        ),
                                        zt(
                                          t * (2.5 + s * 0.2),
                                          n + 0.008,
                                          0.12 + s * 0.06 - l * 0.02,
                                          "triangle",
                                          r * (0.14 + s * 0.12),
                                          2,
                                          4200 + s * 1300,
                                          0.26
                                        ),
                                        zt(
                                          t * (3.78 + s * 0.26),
                                          n + 0.016,
                                          0.09 + s * 0.05 - l * 0.02,
                                          "sine",
                                          r * (0.08 + s * 0.08),
                                          1.4,
                                          5200,
                                          0.14
                                        )
                                      )
                                    : e === "tine"
                                      ? F.push(
                                          zt(
                                            t,
                                            n,
                                            0.14 + s * 0.05 - l * 0.03,
                                            "triangle",
                                            r * (0.62 + s * 0.14 + l * 0.08),
                                            2.4 + l * 1.6,
                                            2200 + s * 1200,
                                            1
                                          ),
                                          zt(
                                            t * (2.08 + s * 0.16),
                                            n + 0.005,
                                            0.1 + s * 0.04 - l * 0.02,
                                            "sine",
                                            r * (0.12 + s * 0.1),
                                            1.6,
                                            3400 + s * 900,
                                            0.22
                                          )
                                        )
                                      : e === "reed_tap"
                                        ? F.push(
                                            zt(
                                              t,
                                              n,
                                              0.095 + c * 0.04 - d * 0.02,
                                              c > 0.4 ? "square" : "triangle",
                                              r * (0.5 + c * 0.12 + d * 0.06),
                                              2.4 + c * 1.8 + d * 1.2,
                                              1200 + c * 1200 + d * 500,
                                              1
                                            ),
                                            zt(
                                              t * (1.42 + c * 0.14),
                                              n + 0.008,
                                              0.08 + c * 0.04 - d * 0.015,
                                              "triangle",
                                              r * (0.08 + c * 0.08),
                                              2.2,
                                              1800 + c * 1200 + d * 500,
                                              0.2
                                            )
                                          )
                                        : e === "blip"
                                          ? F.push(
                                              zt(
                                                t,
                                                n,
                                                0.07 + s * 0.02 - l * 0.015,
                                                "sine",
                                                r * (0.42 + s * 0.12 + l * 0.08),
                                                4 + l * 1.6,
                                                3600 + s * 1600,
                                                1
                                              ),
                                              zt(
                                                t * (2.22 + s * 0.2),
                                                n + 0.004,
                                                0.05 + s * 0.02 - l * 0.012,
                                                "triangle",
                                                r * (0.1 + s * 0.08),
                                                2.4,
                                                5e3,
                                                0.2
                                              )
                                            )
                                          : e === "shimmer"
                                            ? F.push(
                                                zt(
                                                  t,
                                                  n,
                                                  0.36 + s * 0.14 - l * 0.05,
                                                  "sine",
                                                  r * (0.56 + s * 0.18),
                                                  2 + l * 1.2,
                                                  2e3 + s * 1500,
                                                  1
                                                ),
                                                zt(
                                                  t * (2.02 + s * 0.12),
                                                  n + 0.04,
                                                  0.28 + s * 0.12 - l * 0.04,
                                                  "triangle",
                                                  r * (0.16 + s * 0.1),
                                                  1.2,
                                                  3200 + s * 1300,
                                                  0.28
                                                ),
                                                zt(
                                                  t * (3.04 + s * 0.16),
                                                  n + 0.09,
                                                  0.18 + s * 0.08 - l * 0.03,
                                                  "sine",
                                                  r * (0.08 + s * 0.06),
                                                  1,
                                                  4400 + s * 1100,
                                                  0.14
                                                )
                                              )
                                            : e === "dust"
                                              ? F.push(
                                                  zt(
                                                    t,
                                                    n,
                                                    0.1 + s * 0.04 - l * 0.02,
                                                    "triangle",
                                                    r * (0.36 + s * 0.12 + l * 0.06),
                                                    3.8 + l * 1.8,
                                                    3200 + s * 1800,
                                                    1
                                                  ),
                                                  zt(
                                                    t * (2.8 + s * 0.24),
                                                    n + 0.006,
                                                    0.07 + s * 0.03 - l * 0.015,
                                                    "sine",
                                                    r * (0.08 + s * 0.08),
                                                    2.1,
                                                    5200,
                                                    0.18
                                                  )
                                                )
                                              : e === "woodblock" &&
                                                F.push(
                                                  zt(
                                                    t,
                                                    n,
                                                    0.05 + s * 0.03 - l * 0.018,
                                                    "triangle",
                                                    r * (0.58 + s * 0.22 + l * 0.1),
                                                    1 + l * 2.4,
                                                    850 + s * 1900,
                                                    1
                                                  ),
                                                  zt(
                                                    t * (0.48 + s * 0.1),
                                                    n,
                                                    0.04 + s * 0.02 - l * 0.015,
                                                    "triangle",
                                                    r * (0.26 + s * 0.16),
                                                    1,
                                                    520 + s * 980,
                                                    0.28
                                                  )
                                                ),
    { sitarBias: c, psyBias: d, introTones: I, mainTones: F, noiseAccentVolumeScale: E }
  );
}
function __f35655StretchParticleTonePlan(plan, held) {
  if (!held || !plan?.mainTones?.length) return plan;
  return {
    ...plan,
    mainTones: plan.mainTones.map((tone) => ({ ...tone, dur: Math.min(4.6, tone.dur * 6) }))
  };
} // Pure PCM does not own Legacy partials/body/noise. Reuse an immutable empty
// plan; resident samples remain the existing explicitly hybrid renderer.
const __xenPureSampleTonePlan = Object.freeze({
  sitarBias: 0,
  psyBias: 0,
  introTones: Object.freeze([]),
  mainTones: Object.freeze([]),
  noiseAccentVolumeScale: null
});
function xwe(e, t) {
  const n = t.presetOverride ?? t.particlePreset,
    r = Ghe(n),
    a = t.when !== void 0 ? Math.max(0, t.when - e.currentTimeSec) : 0,
    o = t.impactPosition
      ? rZ(t.impactPosition.x, t.impactPosition.y, t.particleGradientX, t.particleGradientY)
      : { brightness: 0, attackHardness: 0 },
    i =
      r.kind === "sample" && t.sourceKind !== "resident"
        ? __xenPureSampleTonePlan
        : Awe({
            preset: r.synthPresetId,
            freq: t.freq,
            offset: a,
            volume: t.volume,
            axes: o,
            sampleRoute: r.kind === "sample"
          });
  return {
    selectionId: n,
    playbackRoute: r,
    synthPresetId: r.synthPresetId,
    offset: a,
    axes: o,
    synthTonePlan: __f35655StretchParticleTonePlan(i, t.sustainExtended === !0)
  };
}
function Mwe(e) {
  return (t, n, r) => e(t.freq, t.offset, t.dur, t.type, t.volume, t.q, t.cutoff, n, r);
}
function wwe(e) {
  return {
    ctx: e.ctx,
    getMainOutput: e.getMainOutput,
    playScheduledTone: Mwe(e.playScheduledTone),
    playNoiseAccent: e.playNoiseAccent,
    triggerBodyExciter: e.triggerBodyExciter,
    recordAudioPressureCount: e.recordAudioPressureCount,
    transientRuntime: e.transientRuntime,
    getLiveContext: e.getLiveContext,
    getLiveParticlePreset: e.getLiveParticlePreset,
    getLiveParticleSourceGeneration: e.getLiveParticleSourceGeneration
  };
}
function Rwe(e) {
  (e.ensureCollectiveMemoryFx(e.ctx),
    e.ensurePsychedelicSpiralDevice(e.ctx),
    e.ensureTransientDriveDevice(e.ctx),
    e.ensureSchwarmdeuterDevice(e.ctx),
    e.ensureMyzelPostFxRouter(e.ctx));
} // P3C: prepare Nodal particle FX during selection/control, not on every
// particle note. A changed node invalidates the snapshot; the legacy safe
// preparation path remains for dynamically replaced FX devices.
const __xenP3CParticleFX = new WeakMap();
function __XenP3CParticleFXMatches(ctx, targets) {
  const entry = __xenP3CParticleFX.get(ctx);
  if (!entry || !targets) return false;
  for (const key of entry.keys) if (entry.nodes[key] !== targets[key]) return false;
  return true;
}
function __XenP3CPrepareParticleFX(e, getTargets) {
  if (!e?.ctx || e.ctx.state !== "running" || typeof getTargets !== "function") return false;
  const old = getTargets();
  if (__XenP3CParticleFXMatches(e.ctx, old)) return true;
  Rwe(e);
  const nodes = getTargets(),
    keys = [
      "transientDriveParticles",
      "psychedelicSpiralParticles",
      "collectiveMemoryParticles",
      "schwarmdeuterParticles",
      "myzelPostFxParticles"
    ];
  __xenP3CParticleFX.set(e.ctx, { nodes, keys });
  return true;
}
function Cwe(e) {
  return [
    e.targetDestination,
    e.transientDriveParticles,
    e.psychedelicSpiralParticles,
    e.collectiveMemoryParticles,
    e.schwarmdeuterParticles,
    e.myzelPostFxParticles
  ].filter(aw);
}
function b9(e, t, n) {
  return Math.max(t, Math.min(n, e));
}
function Ry(e) {
  return e && Number.isFinite(e) && e > 24 ? b9(e, 24, 6e3) : null;
}
function kwe(e, t) {
  const n = Ry(e) ?? 220,
    r = Ry(t) ?? n,
    a = Math.round(Math.log2(r / n));
  return b9(n * Math.pow(2, a), 24, 6e3);
}
function y9(e) {
  const t = Ry(e.loadedBaseHz),
    n = Ry(e.rootFreq),
    r = Ry(e.baseFreq) ?? 220,
    a = e.loadedBaseHzSource ?? (t ? "estimated" : null);
  if (t && n) {
    const o = kwe(t, n);
    return a === "manual"
      ? { anchorHz: o, source: "sample-manual-octaved" }
      : Math.abs(Math.log2(o / n)) <= 0.35
        ? { anchorHz: o, source: "sample-estimated-octaved" }
        : { anchorHz: n, source: "wave-root" };
  }
  return t
    ? { anchorHz: t, source: a === "manual" ? "sample-manual" : "sample-estimated" }
    : n
      ? { anchorHz: n, source: "wave-root" }
      : { anchorHz: r, source: "particle-freq" };
}
function Ws(e, t, n) {
  return Math.max(t, Math.min(n, e));
} // Ω1-C: async decode is NOT ownership. The current renderer/AudioContext must
// still own the pending sample when the Promise resolves. Drop; never catch up.
function __xenAsyncSampleOwned(e) {
  if (e.ctx?.state !== "running") return false;
  if (typeof e.getLiveContext === "function" && e.getLiveContext() !== e.ctx) return false;
  if (
    e.sourceFenceId != null &&
    typeof e.getLiveParticlePreset === "function" &&
    e.getLiveParticlePreset() !== e.sourceFenceId
  )
    return false;
  // Ω1-D: identical IDs after A→B→A do not authorize an old async decode.
  if (e.sourceFenceGeneration != null) {
    if (
      typeof e.getLiveParticleSourceGeneration !== "function" ||
      e.getLiveParticleSourceGeneration() !== e.sourceFenceGeneration
    )
      return false;
  }
  return true;
}
async function Pwe(e) {
  const voiceEpoch = __xenVoiceEpoch(e.ctx);
  const t = Number.isFinite(e.requestedAtMs ?? NaN) ? Number(e.requestedAtMs) : MS(),
    n = await TF({ sampleId: e.sampleId, ctx: e.ctx, scheduledStartTime: e.startTime });
  if (!n?.buffer || voiceEpoch !== __xenVoiceEpoch(e.ctx) || !__xenAsyncSampleOwned(e)) return !1;
  const { ctx: r, baseFreq: a, volume: o, output: i, auxTargets: s = [] } = e,
    l = e.startTime;
  if (!FF({ ctx: r, requestedAtMs: t, scheduledStartTime: l }).fresh)
    return (ea("particle-sample-tone", "async-sample-late-start", 1), !1);
  const c = e.acquireVoice?.();
  if (e.acquireVoice && !c) return !1;
  const d = [];
  let f,
    grainCancel = null;
  const lease = __xenCreateVoiceLease({
    context: r,
    renderer: "particle-pcm",
    releaseTicket: () => c?.release(),
    disconnect: () => {
      d.forEach((y) => {
        try {
          y.disconnect();
        } catch {}
      });
    },
    stop: () => {
      try {
        grainCancel?.();
      } catch {}
      try {
        f?.stop();
      } catch {}
    }
  });
  let forgetPreview = null;
  const b = () => {
      forgetPreview?.();
      lease.onEnded();
    },
    g = (y) => (d.push(y), y);
  try {
    const y = e.axes ?? { brightness: 0, attackHardness: 0 },
      x = Math.max(r.currentTime + 0.002, l ?? 0);
    f = g(r.createBufferSource());
    const A = g(r.createBiquadFilter()),
      M = g(r.createBiquadFilter()),
      v = g(r.createStereoPanner()),
      w = g(r.createGain()),
      R = Ws(y.brightness, 0, 1),
      k = Ws(y.attackHardness, 0, 1),
      I = y9({
        loadedBaseHz: n.baseHz,
        loadedBaseHzSource: n.baseHzSource,
        rootFreq: e.rootFreq,
        baseFreq: a
      }),
      E = a / I.anchorHz,
      F = n.buffer.duration / E,
      liveProfile =
        e.previewFullSample === true ? null : __XenLiveSampleProfiles.active("particle"),
      liveTiming = liveProfile
        ? __xenLiveSampleDuration({
            bufferDuration: n.buffer.duration,
            playbackRate: E,
            profile: liveProfile
          })
        : null,
      renderRate = liveTiming?.playbackRate ?? E,
      L = Ws(0.28 + R * 0.18 - k * 0.08, 0.14, 0.5),
      B = e.profileMode ?? "current_db_v2",
      O = Ws(0.75 + R * 0.2 - k * 0.12, 0.06, 0.8),
      T = n.tempoPitchLinked === !1 ? Ws(n.playbackDurationSec ?? 0.8, 0.06, 0.8) : null,
      G = liveTiming
        ? liveTiming.duration
        : e.previewFullSample === true
          ? Math.max(
              0.02,
              Math.min(
                F,
                Number.isFinite(e.previewDurationSec) && e.previewDurationSec > 0
                  ? e.previewDurationSec
                  : F
              )
            )
          : Math.max(
              0.06,
              Math.min(
                F,
                B === "legacy_90_40" ? O : (T ?? L),
                __XenP36SessionSampleLength.cap("particle", e.sampleId) ?? Infinity
              )
            ),
      j = Ws(0.002 + (1 - k) * 0.005, 0.0015, 0.008),
      N = liveTiming
        ? liveTiming.tailFade
        : Math.min(
            Ws(0.03 + (1 - k) * 0.05, 0.025, 0.09),
            e.previewFullSample === true ||
              __XenP36SessionSampleLength.cap("particle", e.sampleId) !== null
              ? G * 0.22
              : Infinity
          ),
      W = Math.max(2e-4, o * (0.72 + R * 0.18 + k * 0.08) * (c?.gainScale ?? 1)),
      V = Ws((Math.random() * 2 - 1) * (0.14 + R * 0.18), -0.32, 0.32);
    if (!Number.isFinite(E) || E <= 0) throw new RangeError("Invalid sample playback rate");
    return (
      (f.buffer = n.buffer),
      f.playbackRate.setValueAtTime(renderRate, x),
      (f.loop = liveProfile?.pitchMode === "granular"),
      (A.type = "highpass"),
      A.frequency.setValueAtTime(Ws(120 + k * 360, 80, 520), x),
      (M.type = "lowpass"),
      M.frequency.setValueAtTime(Ws(1800 + R * 4200 + k * 600, 1400, 7600), x),
      M.Q.setValueAtTime(0.7 + R * 0.6, x),
      v.pan.setValueAtTime(V, x),
      w.gain.setValueAtTime(1e-4, x),
      w.gain.linearRampToValueAtTime(W, x + j),
      w.gain.setValueAtTime(W, Math.max(x + j + 0.01, x + G - N)),
      w.gain.exponentialRampToValueAtTime(1e-4, x + G),
      liveProfile?.pitchMode === "granular"
        ? ((grainCancel = jwe({
            ctx: r,
            destination: A,
            buffer: n.buffer,
            noteStart: x,
            noteEnd: x + G,
            nominalDur: G,
            playbackRate: renderRate,
            unclampedPitch: true,
            normalizeGains: true,
            sliceEndSec: liveTiming?.sliceEndSec
          })),
          (() => {
            const silent = g(r.createGain());
            silent.gain.setValueAtTime(0, x);
            f.connect(silent);
            silent.connect(A);
          })())
        : f.connect(A),
      A.connect(M),
      M.connect(v),
      v.connect(w),
      w.connect(i),
      (c?.auxTargets ?? s).forEach((U) => {
        U && U !== i && w.connect(U);
      }),
      (f.onended = b),
      ea("particle-sample-tone", "buffer-source-start", 1),
      f.start(
        x,
        0,
        liveProfile?.pitchMode === "granular"
          ? undefined
          : Math.min(liveTiming?.sliceEndSec ?? n.buffer.duration, G * renderRate)
      ),
      f.stop(x + G + 0.02),
      e.previewFullSample === true &&
        (forgetPreview = __XenP36SamplePreviewOwner.claim(r, { source: f, gain: w })),
      lease.commit(),
      !0
    );
  } catch {
    return (lease.cut(), !1);
  }
}
const Iwe = new Float32Array(96).map((e, t, n) => {
    const r = n.length <= 1 ? 0 : t / Math.max(1, n.length - 1);
    return Math.sin(Math.PI * r) ** 1.45;
  }),
  Ewe = 0.12,
  Fwe = 0.025,
  Twe = 20,
  L8 = 12,
  Lwe = 8,
  Bwe = 96,
  B8 = new WeakMap();
function JI(e, t, n) {
  return Math.max(t, Math.min(n, e));
}
function Dwe(e, t) {
  const n = JI(e, 0.16, 9.5),
    r = Math.abs(Math.log2(Math.max(1e-4, n))),
    a = JI(0.088 - r * 0.008 + t * 0.11, 0.058, 0.2),
    i = Math.max(0.004, a * (1 - 0.9));
  return { safeRate: n, grainDurOut: a, grainSpacing: i, jitterRatio: 0.004 };
}
function Nwe(e) {
  const t = B8.get(e);
  if (t) return t;
  const n = { ctx: e, jobs: [], timer: null, rotation: 0, activeGrainCount: 0, nextJobOrdinal: 0 };
  return (B8.set(e, n), n);
}
function ZI(e, t, n) {
  if (t.active.delete(n)) {
    e.activeGrainCount = Math.max(0, e.activeGrainCount - 1);
    try {
      n.source.disconnect();
    } catch {}
    try {
      n.gain.disconnect();
    } catch {}
  }
}
function S9(e, t) {
  if (t.cancelled) return;
  t.cancelled = !0;
  const n = e.jobs.indexOf(t);
  n >= 0 && e.jobs.splice(n, 1);
  for (const r of [...t.active]) {
    try {
      r.source.stop();
    } catch {}
    ZI(e, t, r);
  }
  e.jobs.length === 0 && e.timer !== null && (window.clearTimeout(e.timer), (e.timer = null));
}
function Owe(e, t) {
  return e.noteStart + Math.min(e.nominalDur, t * e.grainSpacing);
}
function _we(e, t, n, r) {
  if (e.activeGrainCount >= Bwe) return "capacity";
  const { ctx: a } = e,
    o = Math.max(r, a.currentTime + 0.002),
    i = t.grainCount <= 1 ? 0 : n / Math.max(1, t.grainCount - 1),
    s = Math.sin((n + 1) * 1.618 + t.latticePhase) * t.grainDurOut * t.safeRate * t.jitterRatio,
    l = JI(t.safeOffsetSec + t.srcTravel * i + s, t.safeOffsetSec, t.maxSrcStart);
  let c = null,
    d = null,
    p = null,
    f = !1;
  try {
    ((c = a.createBufferSource()),
      (d = a.createGain()),
      (p = { source: c, gain: d }),
      t.active.add(p),
      (e.activeGrainCount += 1),
      (c.buffer = t.buffer),
      c.playbackRate.setValueAtTime(t.safeRate, o));
    const b = Math.max(0.014, Math.min(t.grainDurOut, t.noteEnd - o));
    (d.gain.setValueCurveAtTime(t.grainGainCurve ?? Iwe, o, b),
      c.connect(d),
      d.connect(t.destination),
      (c.onended = () => {
        p && ZI(e, t, p);
      }));
    const g = Math.max(
      0,
      Math.min((t.sourceEndSec ?? t.buffer.duration) - l, b * t.safeRate * 1.12)
    );
    if (g < 0.001) throw Error("Source slice too short for grain");
    return (
      c.start(o, l, g),
      (f = !0),
      c.stop(Math.min(t.noteEnd + 0.03, o + b + 0.02)),
      "started"
    );
  } catch {
    if (f)
      try {
        c?.stop();
      } catch {}
    if (p) ZI(e, t, p);
    else {
      try {
        c?.disconnect();
      } catch {}
      try {
        d?.disconnect();
      } catch {}
    }
    return "failed";
  }
}
function zwe(e) {
  e.timer !== null || e.jobs.length === 0 || (e.timer = window.setTimeout(() => v9(e), Twe));
}
function v9(e) {
  e.timer = null;
  const { ctx: t } = e;
  if (t.state !== "running") {
    for (const p of [...e.jobs]) S9(e, p);
    return;
  }
  const n = t.currentTime,
    r = n + Ewe,
    a = e.jobs.filter((p) => !p.cancelled);
  if (a.length === 0) return;
  const o = e.rotation % a.length,
    i = [...a.slice(o), ...a.slice(0, o)],
    s = new Map();
  let l = 0,
    c = 0,
    d = !1;
  for (; l < L8;) {
    let p = !1;
    for (const f of i) {
      if (f.cancelled || l >= L8) break;
      if (!((s.get(f) ?? 0) >= Lwe)) {
        for (; f.nextIndex < f.grainCount;) {
          const b = Owe(f, f.nextIndex);
          if (b >= f.noteEnd - 0.003) {
            f.nextIndex = f.grainCount;
            break;
          }
          if (b < n - Fwe) {
            ((f.nextIndex += 1), (c += 1), (p = !0));
            continue;
          }
          if (b > r) break;
          const g = _we(e, f, f.nextIndex, b);
          if (g === "capacity") {
            d = !0;
            break;
          }
          ((f.nextIndex += 1),
            (p = !0),
            g === "started" && ((l += 1), s.set(f, (s.get(f) ?? 0) + 1)));
          break;
        }
        if (d) break;
      }
    }
    if (!p || d) break;
  }
  (l > 0 &&
    (ea("resident-elastic-grain", "buffer-source-start", l),
    ea("resident-elastic-grain", "gain-node-create", l)),
    c > 0 && ea("resident-elastic-grain", "async-sample-late-start", c),
    (e.jobs = e.jobs.filter((p) => !p.cancelled && p.nextIndex < p.grainCount)),
    (e.rotation = e.jobs.length > 0 ? (o + 1) % e.jobs.length : 0),
    zwe(e));
}
function jwe(e) {
  const {
      ctx: t,
      destination: n,
      buffer: r,
      noteStart: a,
      noteEnd: o,
      nominalDur: i,
      playbackRate: s
    } = e,
    { safeRate: l, grainDurOut: c, grainSpacing: d, jitterRatio: p } = Dwe(s, i),
    f = Math.max(10, Math.ceil(Math.max(0.001, o - a) / d) + 1),
    b = 0,
    sourceEndSec = Math.max(
      0.001,
      Math.min(r.duration, Number.isFinite(e.sliceEndSec) ? e.sliceEndSec : r.duration)
    ),
    g = Math.max(0.001, sourceEndSec - b),
    y = Math.max(0.001, Math.min(g, c * s * 1.12)),
    x = Math.max(b, b + g - y),
    A = Nwe(t),
    M = A.nextJobOrdinal;
  A.nextJobOrdinal += 1;
  const exactRate = e.unclampedPitch === true && Number.isFinite(s) && s > 0 ? s : l;
  const overlap = Math.max(1, c / d);
  const grainGainCurve =
    e.normalizeGains === true
      ? Float32Array.from(Iwe, (val) => val * Math.min(1, 2 / overlap))
      : null;
  const v = {
    destination: n,
    buffer: r,
    noteStart: a,
    noteEnd: o,
    nominalDur: i,
    safeRate: exactRate,
    grainGainCurve,
    grainDurOut: c,
    grainSpacing: d,
    jitterRatio: p,
    latticePhase: (M * 2.399963229728653) % (Math.PI * 2),
    grainCount: f,
    safeOffsetSec: b,
    maxSrcStart: x,
    sourceEndSec,
    srcTravel: Math.max(0, x - b),
    nextIndex: 0,
    active: new Set(),
    cancelled: !1
  };
  return (A.jobs.push(v), A.timer === null && v9(A), () => S9(A, v));
}
function _1(e, t, n) {
  return Math.max(t, Math.min(n, e));
}
async function Gwe(e) {
  const voiceEpoch = __xenVoiceEpoch(e.ctx);
  const t = Number.isFinite(e.requestedAtMs ?? NaN) ? Number(e.requestedAtMs) : MS(),
    n = await TF({ sampleId: e.sampleId, ctx: e.ctx, scheduledStartTime: e.startTime });
  if (!n?.buffer || voiceEpoch !== __xenVoiceEpoch(e.ctx) || !__xenAsyncSampleOwned(e)) return !1;
  if (!FF({ ctx: e.ctx, requestedAtMs: t, scheduledStartTime: e.startTime }).fresh)
    return (ea("resident-sample-tone", "async-sample-late-start", 1), !1);
  const r = e.acquireVoice?.();
  if (e.acquireVoice && !r) return !1;
  let a, o, i;
  try {
    ((a = Math.max(e.ctx.currentTime + 0.002, e.startTime ?? 0)),
      (o = y9({
        loadedBaseHz: n.baseHz,
        loadedBaseHzSource: n.baseHzSource,
        rootFreq: e.rootFreq,
        baseFreq: e.targetHz
      })),
      (i = vg({
        loaded: n,
        targetHz: e.targetHz,
        minRate: 0.125,
        maxRate: 8,
        fallbackHz: e.rootFreq ?? e.targetHz,
        requestedDurationSec: _1(n.playbackDurationSec ?? n.buffer.duration, 0.16, 0.72)
      })));
  } catch {
    try {
      r?.release();
    } catch {}
    return !1;
  }
  const liveProfile =
    e.previewFullSample === true ? null : __XenLiveSampleProfiles.active("particle");
  const liveTiming = liveProfile
    ? __xenLiveSampleDuration({
        bufferDuration: n.buffer.duration,
        playbackRate: e.targetHz / o.anchorHz,
        profile: liveProfile
      })
    : null;
  const s = [];
  let l = null,
    c = null,
    source = null;
  const sampleRateRequest = e.targetHz / o.anchorHz;
  const renderRate = liveTiming?.playbackRate ?? sampleRateRequest;
  if (!Number.isFinite(sampleRateRequest) || sampleRateRequest <= 0) {
    try {
      r?.release();
    } catch {}
    return !1;
  }
  const lease = __xenCreateVoiceLease({
    context: e.ctx,
    renderer: "resident-elastic",
    releaseTicket: () => r?.release(),
    disconnect: () => {
      if (c !== null)
        try {
          window.clearTimeout(c);
        } catch {}
      try {
        l?.();
      } catch {}
      s.forEach((b) => {
        try {
          b.disconnect();
        } catch {}
      });
    },
    stop: () => {
      try {
        source?.stop();
      } catch {}
    }
  });
  const p = () => lease.onEnded(),
    f = (b) => (s.push(b), b);
  try {
    const b = f(e.ctx.createBiquadFilter()),
      g = f(e.ctx.createStereoPanner()),
      y = f(e.ctx.createGain());
    ((b.type = "lowpass"),
      b.frequency.setValueAtTime(2800, a),
      b.Q.setValueAtTime(0.78, a),
      g.pan.setValueAtTime(0, a),
      y.gain.setValueAtTime(1e-4, a));
    const x = liveTiming ? liveTiming.duration : _1(i.targetDurationSec, 0.12, 0.75),
      A = 0.003,
      M = liveTiming ? liveTiming.tailFade : 0.05,
      v = Math.max(2e-4, e.volume * 0.9 * (r?.gainScale ?? 1));
    if (
      (y.gain.linearRampToValueAtTime(v, a + A),
      y.gain.setValueAtTime(v, Math.max(a + A + (liveTiming ? 0.001 : 0.01), a + x - M)),
      y.gain.exponentialRampToValueAtTime(1e-4, a + x),
      b.connect(g),
      g.connect(y),
      y.connect(e.output),
      (r?.auxTargets ?? e.auxTargets ?? []).forEach((w) => {
        w && w !== e.output && y.connect(w);
      }),
      liveProfile
        ? liveProfile.pitchMode === "granular"
        : e.elasticPitchStable && sampleRateRequest >= 0.16 && sampleRateRequest <= 9.5)
    )
      l = jwe({
        ctx: e.ctx,
        destination: b,
        buffer: n.buffer,
        noteStart: a,
        noteEnd: a + x,
        nominalDur: x,
        playbackRate: renderRate,
        unclampedPitch: !!liveProfile,
        normalizeGains: !!liveProfile,
        sliceEndSec: liveTiming?.sliceEndSec
      });
    else {
      const w = f(e.ctx.createBufferSource());
      source = w;
      ((w.buffer = n.buffer),
        w.playbackRate.setValueAtTime(renderRate, a),
        w.connect(b),
        (w.onended = p),
        w.start(a, 0, Math.min(liveTiming?.sliceEndSec ?? n.buffer.duration, x * renderRate)),
        w.stop(a + x + 0.03),
        ea("resident-sample-tone", "buffer-source-start", 1));
    }
    c = window.setTimeout(p, Math.max(60, x * 1e3 + 160));
    lease.commit();
    return !0;
  } catch {
    return (lease.cut(), !1);
  }
}
function Hwe(e, t, n, heldLong) {
  return {
    source: "particle",
    plan: e,
    prominence: t,
    intendedStartTimeSec: n,
    heldLong: heldLong === !0
  };
}
function Vwe(e, t) {
  if (e.when === void 0 || !Number.isFinite(e.when)) return;
  const n = Math.max(0, t.offset - e.offset);
  return e.when + n;
}
function Wwe(e, t) {
  const { synthTonePlan: n, targetDestinations: r, presetRoute: a, axes: o } = t,
    { sitarBias: i, psyBias: s } = n,
    l = (g) => () => NF(e.transientRuntime, t.transientPlan, g, r),
    c = (g) =>
      e.playScheduledTone(
        g,
        r,
        Hwe(
          t.transientPlan,
          g.prominence,
          Vwe(t, g),
          t.sustainExtended === !0 && n.mainTones.includes(g)
        )
      );
  let d = !1;
  const p = () => {
      d ||
        ((d = !0),
        e.triggerBodyExciter(
          t.bodyProfile ?? kH(a.synthPresetId, o),
          t.freq,
          t.volume * (1.68 + i * 0.08 + (1 - s) * 0.06),
          {
            renderClass: "particle",
            voiceBudget: t.bodyVoiceBudget,
            bodyScale: t.transientPlan.bodyScale,
            acquireVoice: () => {
              const g = l(0.45)();
              return g ? { gainScale: g.gainScale, release: g.release } : null;
            }
          }
        ));
    },
    f = () => {
      let g = !1;
      for (const y of n.introTones) c(y) && (g = !0);
      return (
        n.noiseAccentVolumeScale !== null &&
          e.playNoiseAccent(
            t.freq,
            t.offset,
            t.volume * n.noiseAccentVolumeScale,
            s,
            r,
            l(0.3),
            t.when
          ) &&
          (g = !0),
        g
      );
    };
  if (a.kind === "sample") {
    const g = (x) => {
      if (x && t.sourceKind === "resident") {
        p();
        f();
      }
    };
    if (t.sourceKind === "resident" && a.elasticPitchStable) {
      const x = e.getMainOutput(e.ctx);
      Gwe({
        ctx: e.ctx,
        sampleId: a.sampleId,
        targetHz: t.freq,
        rootFreq: t.rootFreq,
        volume: t.volume,
        requestedAtMs: t.requestedAtMs,
        output: x,
        auxTargets: r,
        startTime: t.when,
        elasticPitchStable: !0,
        sourceFenceId: t.sourceFenceId,
        sourceFenceGeneration: t.sourceFenceGeneration,
        getLiveContext: e.getLiveContext,
        getLiveParticlePreset: e.getLiveParticlePreset,
        getLiveParticleSourceGeneration: e.getLiveParticleSourceGeneration,
        acquireVoice: l(1)
      }).then(g, () => {});
      return;
    }
    const y = e.getMainOutput(e.ctx);
    Pwe({
      ctx: e.ctx,
      sampleId: a.sampleId,
      previewFullSample: t.sourceKind === "preview",
      previewDurationSec: t.previewDurationSec,
      baseFreq: t.freq,
      rootFreq: t.rootFreq,
      volume: t.volume,
      requestedAtMs: t.requestedAtMs,
      output: y,
      auxTargets: r,
      axes: o,
      startTime: t.when,
      profileMode: t.sampleProfileMode,
      sourceFenceId: t.sourceFenceId,
      sourceFenceGeneration: t.sourceFenceGeneration,
      getLiveContext: e.getLiveContext,
      getLiveParticlePreset: e.getLiveParticlePreset,
      getLiveParticleSourceGeneration: e.getLiveParticleSourceGeneration,
      acquireVoice: l(1)
    }).then(g, () => {});
    return;
  }
  let b = f();
  for (const g of n.mainTones) c(g) && (b = !0);
  b && p();
}
function qwe(e, t) {
  if (
    e.ctx.state === "closed" ||
    !Number.isFinite(t.freq) ||
    t.freq <= 0 ||
    !Number.isFinite(t.volume) ||
    t.volume <= 0 ||
    (t.when !== void 0 && !Number.isFinite(t.when))
  )
    return { dispatched: !1, admitted: !1 };
  const n = t.sourceKind ?? "particle";
  gwe({ sourceKind: n, requestedVolume: t.volume, freq: t.freq });
  const nodalId = t.presetOverride ?? e.particlePreset;
  const nodalOwned =
    n === "particle" &&
    t.nodalIngressChecked === true &&
    typeof nodalId === "string" &&
    nodalId.startsWith("nodal:");
  const r = nodalOwned
    ? { allowed: true, volume: Math.min(1, t.volume) }
    : vwe(
        { guardState: e.guardState, recordAudioPressureCount: e.recordAudioPressureCount },
        { nowSec: t.when ?? e.ctx.currentTime, sourceKind: n, volume: t.volume, traceId: t.traceId }
      );
  if (!r.allowed) return { dispatched: !1, admitted: !1 };
  const a = r.volume;
  if (typeof nodalId === "string" && nodalId.startsWith("entrophon:")) {
    const definition = entrophonLiveDefinition(nodalId);
    if (!definition) return { dispatched: false, admitted: false };
    const targets = Cwe({
      targetDestination: t.targetDestination,
      ...(e.getAuxTargets?.() ?? e.auxTargets)
    });
    const when = t.when ?? e.ctx.currentTime;
    const result = e.playScheduledTone(
      t.freq,
      Math.max(0, when - e.ctx.currentTime),
      0.3,
      definition.config.waveform,
      a,
      undefined,
      undefined,
      targets,
      {
        source: "particle",
        entrophonWaveActive: true,
        entrophonDefinition: definition,
        intendedStartTimeSec: t.when,
        requestedAtMs: t.requestedAtMs
      }
    );
    return { dispatched: !!result, admitted: __entWasAdmitted(result) };
  }
  if (typeof nodalId === "string" && nodalId.startsWith("nodal:")) {
    const ready =
      typeof __XenP3CParticleFXMatches === "function" &&
      __XenP3CParticleFXMatches(e.ctx, e.getAuxTargets?.() ?? e.auxTargets);
    if (!ready) Rwe({ ctx: e.ctx, ...e.fx });
    const targets = Cwe({
      targetDestination: t.targetDestination,
      ...(e.getAuxTargets?.() ?? e.auxTargets)
    });
    const voice = __XenNodalSurfaces.note(
      "particle",
      nodalId,
      {
        frequency: t.freq,
        gain: a,
        startSec: t.when,
        requestedAtMs: t.requestedAtMs,
        traceId: t.traceId,
        held: t.sustainExtended === true,
        agentIndex: t.agentIndex,
        placementLane: n === "resident" ? "resident" : undefined,
        output: (e.getNodalOutput ?? e.getMainOutput)(e.ctx),
        auxTargets: targets
      },
      e.ctx
    );
    if (nodalOwned) {
      const action = voice ? "voice-admitted" : "voice-rejected",
        source = Swe(n);
      e.recordAudioPressureCount(source, action, 1);
      sk({
        sourceKind: n,
        pressureSource: source,
        action,
        requestedVolume: t.volume,
        admittedVolume: voice ? a : 0
      });
    }
    return { dispatched: !!voice, admitted: !!voice };
  }
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    typeof nodalId === "string" &&
    __XenSynthRegistry.isDirectProvider(nodalId)
  ) {
    const pVel = Math.max(0.04, Math.min(1, a * 2.6));
    const isPrev = n === "preview";
    const pGateMs =
      t.sustainExtended === true
        ? 680
        : Number.isFinite(t.previewDurationSec)
          ? Math.max(120, t.previewDurationSec * 1000)
          : isPrev
            ? 380
            : 220;
    const pKeyId = isPrev ? "prev" : Number.isInteger(t.agentIndex) ? "a" + t.agentIndex : void 0;
    const ok = __XenSynthRegistry.trigger({
      lane: "particle",
      keyId: pKeyId,
      id: nodalId,
      hz: t.freq,
      velocity: pVel,
      gateMs: pGateMs,
      isPreview: isPrev,
      held: t.sustainExtended === true,
      sourceKind: n
    });
    return { dispatched: ok, admitted: ok };
  }
  const o = xwe(
    { currentTimeSec: e.ctx.currentTime },
    {
      freq: t.freq,
      volume: a,
      when: t.when,
      presetOverride: t.presetOverride,
      particlePreset: e.particlePreset,
      particleGradientX: e.particleGradientX,
      particleGradientY: e.particleGradientY,
      impactPosition: t.impactPosition,
      sustainExtended: t.sustainExtended,
      sourceKind: n
    }
  );
  if (!(
    typeof __XenP3CParticleFXMatches === "function" &&
    __XenP3CParticleFXMatches(e.ctx, e.getAuxTargets?.() ?? e.auxTargets)
  ))
    Rwe({ ctx: e.ctx, ...e.fx });
  const i = Cwe({
      targetDestination: t.targetDestination,
      ...(e.getAuxTargets?.() ?? e.auxTargets)
    }),
    s = cwe(
      { beginTransientEvent: e.beginTransientEvent },
      {
        freq: t.freq,
        rootFreq: t.rootFreq,
        volume: a,
        requestedAtMs: t.requestedAtMs,
        when: t.when,
        sourceKind: n,
        tonePlanning: o,
        targetDestinations: i,
        sampleProfileMode: e.particleSampleProfileMode,
        sustainExtended: t.sustainExtended === !0,
        previewDurationSec: t.previewDurationSec
      }
    );
  bwe({
    sourceKind: n,
    dispatchKind: s.dispatchRequest.presetRoute.kind === "sample" ? "sample" : "synth",
    volume: a,
    freq: t.freq,
    bodyVoiceBudget: s.bodyVoiceBudget,
    transientIntensity: s.transientPlan.intensity,
    sampleProfileMode: s.sampleProfileMode
  }); // Only the current global particle sound owns async sample completion. Explicit
  // per-agent overrides may be independent; their freshness remains time-bound.
  if (n === "particle" && nodalId === e.particlePreset) {
    s.dispatchRequest.sourceFenceId = nodalId;
    if (Number.isSafeInteger(e.particleSourceGeneration))
      s.dispatchRequest.sourceFenceGeneration = e.particleSourceGeneration;
  }
  const l = wwe({
    ctx: e.ctx,
    getMainOutput: e.getMainOutput,
    playScheduledTone: e.playScheduledTone,
    playNoiseAccent: e.playNoiseAccent,
    triggerBodyExciter: e.triggerBodyExciter,
    recordAudioPressureCount: e.recordAudioPressureCount,
    transientRuntime: e.transientRuntime,
    getLiveContext: e.getLiveContext,
    getLiveParticlePreset: e.getLiveParticlePreset,
    getLiveParticleSourceGeneration: e.getLiveParticleSourceGeneration
  });
  return (Wwe(l, s.dispatchRequest), { dispatched: !0, admitted: !0 });
}
function Qwe(e) {
  return (
    P.useEffect(() => {
      const t = e.audioCtx;
      if (t)
        return (
          __wave39WarmNoise(t, e.getNoiseBuffer()),
          f6(t),
          () => {
            __xenRetireVoiceLeases(t);
            xre(t);
          }
        );
    }, [e.audioCtx]),
    P.useMemo(() => {
      const t = e.recordAudioPressureCount ?? ea,
        n = e.recordAudioPressureAdaptiveAction ?? fr,
        particleGenerationGetter = () => e.particleRuntime.getParticleSourceGeneration?.(),
        r = (l, c, d, p, f, b = 1, g = 2400, y, x) => {
          const A = e.getAudioCtx();
          return A
            ? twe(
                {
                  ctx: A,
                  activeScheduledTonesRef: e.activeScheduledTonesRef,
                  transientRuntime: e.transientRuntimeRef.current,
                  getMainOutput: (ctx) =>
                    x?.source === "particle" && x?.placementSource !== "resident"
                      ? (e.getParticleOutput?.(ctx, x.agentIndex) ?? e.ensureFinalMixBus(ctx))
                      : e.ensureFinalMixBus(ctx),
                  recordCount: t,
                  recordAdaptiveAction: n,
                  silentHotPathSources: e.silentHotPathSources
                },
                {
                  freq: l,
                  offset: c,
                  dur: d,
                  type: p,
                  volume: f,
                  q: b,
                  cutoff: g,
                  targetDestinations: y,
                  options: x
                }
              )
            : !1;
        },
        a = (l, c, d, p, f, b, g, agentIndex, placementSource = "particle") => {
          const y = e.getAudioCtx();
          return y
            ? rwe(
                {
                  ctx: y,
                  noiseBuffer: e.getNoiseBuffer() ?? null,
                  getMainOutput: (ctx) =>
                    placementSource === "resident"
                      ? e.ensureFinalMixBus(ctx)
                      : (e.getParticleOutput?.(ctx, agentIndex) ?? e.ensureFinalMixBus(ctx)),
                  recordAudioPressureCount: t
                },
                {
                  baseFreq: l,
                  offset: c,
                  volume: d,
                  psyBias: p,
                  targetDestinations: f,
                  acquireVoice: b,
                  intendedStartTimeSec: g
                }
              )
            : !1;
        },
        o = (l, c, d, p) => {
          owe(
            {
              audioCtx: e.audioCtx,
              enabled: e.room3BodyRuntime.getEnabled(),
              bodyEnabled: e.room3BodyRuntime.getBodyEnabled(),
              topologyMode: e.room3BodyRuntime.getTopologyMode(),
              destination: e.room3BodyRuntime.getDestination(),
              noiseBuffer: e.getNoiseBuffer() ?? null,
              modal: e.room3BodyRuntime.getModal(),
              controls: e.room3BodyRuntime.getControls(),
              recordAudioPressureCount: t
            },
            l,
            c,
            d,
            p
          );
        };
      return {
        playScheduledTone: r,
        playParticleNoiseAccent: a,
        triggerRoom3BodyExciter: o,
        releaseHeldScheduledTones: (options) => {
          const l = e.getAudioCtx?.() ?? e.audioCtx;
          if (!l) return;
          if (options?.shorten === true) {
            __xenCutLiveScheduledTones(l, e.activeScheduledTonesRef.current);
            __XenNodalSurfaces.releaseLive();
          } else {
            ese(l, e.activeScheduledTonesRef.current);
            __XenNodalSurfaces.releaseHeld();
          }
        },
        playNexusAgentTone: (l, c, d, p, f, b, g = "particle", y, metadata) => {
          const x = e.getAudioCtx();
          const traceId =
            typeof __XenAudioProbe !== "undefined" && __XenAudioProbe.enabled
              ? __XenAudioProbe.begin(g, x?.currentTime)
              : null;
          if (!x) {
            if (traceId) __XenAudioProbe.record("ingress", g, "no-context", void 0, traceId);
            return;
          }
          const ingressAllowed = e.allowSecondaryStart?.(x, traceId);
          if (ingressAllowed === !1) return;
          const A = MS();
          qwe(
            {
              ctx: x,
              guardState: e.refucktorAudioGuardRef.current,
              recordAudioPressureCount: t,
              particlePreset: e.particleRuntime.getParticlePreset(),
              particleSourceGeneration: e.particleRuntime.getParticleSourceGeneration?.(),
              particleGradientX: e.particleRuntime.getParticleGradientX(),
              particleGradientY: e.particleRuntime.getParticleGradientY(),
              particleSampleProfileMode: e.particleRuntime.getParticleSampleProfileMode(),
              fx: e.particleFx,
              auxTargets: {
                transientDriveParticles: void 0,
                psychedelicSpiralParticles: void 0,
                collectiveMemoryParticles: void 0,
                schwarmdeuterParticles: void 0,
                myzelPostFxParticles: void 0
              },
              getAuxTargets: () => ({
                transientDriveParticles: e.particleAuxTargets.getTransientDriveParticles(),
                psychedelicSpiralParticles: e.particleAuxTargets.getPsychedelicSpiralParticles(),
                collectiveMemoryParticles: e.particleAuxTargets.getCollectiveMemoryParticles(),
                schwarmdeuterParticles: e.particleAuxTargets.getSchwarmdeuterParticles(),
                myzelPostFxParticles: e.particleAuxTargets.getMyzelPostFxParticles()
              }),
              beginTransientEvent: e.beginTransientEvent,
              getMainOutput: (ctx) =>
                g === "resident"
                  ? e.ensureFinalMixBus(ctx)
                  : (e.getParticleOutput?.(ctx, metadata?.agentIndex) ?? e.ensureFinalMixBus(ctx)),
              getNodalOutput: e.ensureFinalMixBus,
              getLiveContext: e.getAudioCtx,
              getLiveParticlePreset: () => e.particleRuntime.getParticlePreset(),
              getLiveParticleSourceGeneration: particleGenerationGetter,
              playScheduledTone: (...args) => {
                args[8] = { ...args[8], agentIndex: metadata?.agentIndex, placementSource: g };
                return r(...args);
              },
              playNoiseAccent: (...args) => a(...args, metadata?.agentIndex, g),
              triggerBodyExciter: o,
              transientRuntime: e.transientRuntimeRef.current
            },
            {
              freq: l,
              volume: c,
              requestedAtMs: A,
              traceId,
              agentIndex: metadata?.agentIndex,
              nodalIngressChecked: ingressAllowed === true,
              targetDestination: d,
              when: p,
              presetOverride: f,
              impactPosition: b,
              sourceKind: g,
              rootFreq: y,
              previewDurationSec: metadata?.previewDurationSec,
              sustainExtended: e.longToneHoldRef?.current === !0 && g === "particle"
            }
          );
        }
      };
    }, [e])
  );
}
const jb = (e, t) => {
  if (!(!e || !t)) {
    try {
      e.disconnect();
    } catch {}
    e.connect(t);
  }
};
function Uwe(e) {
  return {
    ensureDroneGraphRouting: (n) => {
      const r = e.nexusRefs.current;
      if (!r.droneVolumeBus) {
        const a = n.createGain();
        ((a.gain.value = Me(e.getDroneVolume(), 0, 1)),
          (r.droneVolumeBus = a),
          e.myzelPostFxSendsRef.current.drone &&
            !e.myzelPostFxConnectionsRef.current.drone &&
            (a.connect(e.myzelPostFxSendsRef.current.drone),
            (e.myzelPostFxConnectionsRef.current.drone = !0)));
        const o = n.createGain();
        r.droneGroupBus = o;
        const i = n.createGain();
        ((i.gain.value = 1), (r.droneRhythmGain = i));
        const s = n.createDelay(1),
          l = n.createGain(),
          c = n.createOscillator(),
          d = n.createGain(),
          p = n.createGain(),
          f = n.createBiquadFilter(),
          b = n.createGain();
        ((s.delayTime.value = 0.005),
          (l.gain.value = 0),
          (c.type = "sine"),
          (c.frequency.value = 0.25),
          (d.gain.value = 0.003),
          c.connect(d),
          d.connect(s.delayTime),
          s.connect(l),
          l.connect(s),
          o.connect(i));
        const g = aJ(n, i, a, s);
        ((r.droneDriveRefs = g),
          (f.type = "bandpass"),
          (f.frequency.value = 800),
          (f.Q.value = 3.5),
          (b.gain.value = 1e-4),
          s.connect(p),
          p.connect(a),
          o.connect(f),
          f.connect(b),
          b.connect(a),
          a.connect(e.getLiveMasterBus(n, "drone")));
        const y = e.ensureCollectiveMemoryFx(n),
          x = e.ensurePsychedelicSpiralDevice(n);
        (y?.drone &&
          e.collectiveMemorySendsRef.current.drone &&
          i.connect(e.collectiveMemorySendsRef.current.drone),
          x &&
            e.psychedelicSpiralSendsRef.current.drone &&
            a.connect(e.psychedelicSpiralSendsRef.current.drone),
          e.transientDriveSendsRef.current.drone &&
            a.connect(e.transientDriveSendsRef.current.drone),
          e.schwarmdeuterSendsRef.current.drone && a.connect(e.schwarmdeuterSendsRef.current.drone),
          c.start(),
          (r.flangerDelay = s),
          (r.flangerFeedback = l),
          (r.flangerLfo = c),
          (r.flangerLfoGain = d),
          (r.flangerWet = p),
          (r.myceliumFormantFilter = f),
          (r.myceliumFormantGain = b));
      }
      (r.__xenLegacyDroneGate ||
        ((r.__xenLegacyDroneGate = n.createGain()),
        (r.__xenLegacyDroneGate.gain.value = 0),
        r.__xenLegacyDroneGate.connect(r.droneGroupBus)),
        jb(r.gain, r.__xenLegacyDroneGate),
        jb(r.gainB, r.__xenLegacyDroneGate),
        jb(r.overtoneMaster, r.__xenLegacyDroneGate),
        jb(r.manualJiMaster, r.__xenLegacyDroneGate),
        jb(r.myzelMasterGain, r.__xenLegacyDroneGate),
        r.droneVolumeBus?.gain.setTargetAtTime(Me(e.getDroneVolume(), 0, 1), n.currentTime, 0.04));
    },
    droneGraphRoutingBoundaryExtractedFromAppTsx: !0,
    routesExistingDroneVoicesOnly: !0,
    noJiOscillatorOwnershipResolvedHere: !0,
    noWaveStarterOrRootFollowPolicyOwnedHere: !0
  };
}
function Kwe(e) {
  const { audioCtx: t, nexusActive: n, nexusRefs: r, nexusParamsRef: a, getLiveMasterBus: o } = e;
  return (
    P.useEffect(() => {
      if (!t || !n) return;
      const i = r.current;
      if (!i.manualJiMaster) {
        const d = t.createGain();
        ((d.gain.value = 0.85),
          i.droneGroupBus ? d.connect(i.droneGroupBus) : d.connect(o(t, "drone")),
          (i.manualJiMaster = d));
      }
      const s = i.manualJiMaster;
      if (!s) return;
      oc.forEach((d) => {
        if (i.manualJiOscs[d.label]) return;
        const p = t.createOscillator(),
          f = t.createGain();
        ((p.type = "sine"),
          (f.gain.value = 0),
          p.connect(f),
          f.connect(s),
          p.start(),
          (i.manualJiOscs[d.label] = p),
          (i.manualJiGains[d.label] = f));
      });
      let l = 0;
      const c = () => {
        const d = a.current,
          p = __xenDroneIsPilot(d.dronePreset)
            ? (i.__xenDroneHz ?? __xenDroneTargetHz(d))
            : Qa(i.cursorY),
          f = Me(d.droneTimbre, 0, 1),
          b = 0.004,
          g = 0.1;
        if (__xenDroneIsPilot(d.dronePreset)) {
          if (!i.__xenManualJiMuted) {
            for (const z of oc) {
              i.manualJiGains[z.label]?.gain.setTargetAtTime(0, t.currentTime, 0.02);
            }
            i.__xenManualJiMuted = true;
          }
          l = requestAnimationFrame(c);
          return;
        }
        i.__xenManualJiMuted = false;
        i.__xenManualPitch = NaN;
        (oc.forEach((y) => {
          const x = i.manualJiOscs[y.label],
            A = i.manualJiGains[y.label];
          if (!x || !A) return;
          x.type !== d.droneOvertoneWaveform && (x.type = d.droneOvertoneWaveform);
          const M = d.droneJIOvertones[y.label] ?? 0;
          __xenParamTarget(x.frequency, p * y.ratio, t.currentTime, 0.03);
          const v = M * (b + g * f);
          __xenParamTarget(A.gain, v, t.currentTime, 0.05);
        }),
          (l = requestAnimationFrame(c)));
      };
      return (
        (l = requestAnimationFrame(c)),
        () => {
          (cancelAnimationFrame(l),
            Object.values(i.manualJiOscs).forEach((d) => {
              try {
                d.stop();
              } catch {}
            }),
            Object.values(i.manualJiGains).forEach((d) => d.disconnect()),
            (i.manualJiOscs = {}),
            (i.manualJiGains = {}),
            i.manualJiMaster && (i.manualJiMaster.disconnect(), (i.manualJiMaster = null)));
        }
      );
    }, [t, n]),
    {
      manualJiOvertoneLifecycleBoundaryExtractedFromAppTsx: !0,
      ownsManualJiOscillatorLifecycleOnly: !0,
      doesNotOwnJiOscillatorLayer: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
}
function $we(e) {
  const {
    audioCtx: t,
    nexusActive: n,
    nexusRefs: r,
    droneVolume: a,
    nParamsUI: o,
    myzelEnabled: i,
    myzelGateRef: s,
    myzelLayerModRef: l,
    myceliumDroneModRef: c,
    room3BodyEnabled: d,
    room3BodyControls: p,
    room3TimbreStateRef: f,
    room3ModalStateRef: b
  } = e;
  return (
    P.useEffect(() => {
      if (!t || !n) return;
      let g = 0;
      const y = () => {
        const x = r.current,
          A = t.currentTime,
          M = a <= 5e-4 || o.droneEnabled === false;
        if (x.droneVolumeBus) {
          const T = M ? 0 : Me(a, 0, 1);
          /* LIVEPATH-01: re-automate only on a new target or when another writer moved it */ if (
            x.__xenDroneVolT !== T ||
            Math.abs(x.droneVolumeBus.gain.value - T) > 1e-3
          ) {
            x.droneVolumeBus.gain.setTargetAtTime(T, A, M ? 0.02 : 0.03);
            x.__xenDroneVolT = T;
          }
        }
        if (__xenDroneIsPilot(o.dronePreset)) {
          g = requestAnimationFrame(y);
          return;
        }
        let v = 1;
        x.droneRhythmGain &&
          (v = (() => {
            /* LIVE-TEMPO-01: the drone pulse follows the beats of the tempo map (classic time without a ramp) */ const kb =
              __XenLiveTempo.followKey(o.quantizeBpm) || 120;
            return mie(
              o.droneRhythm,
              kb,
              __XenLiveTempo.toFollower(A, 0, kb),
              o.droneRhythmCustomSteps
            );
          })());
        const R = o.droneJIOvertonesByPreset?.[o.dronePreset] ?? o.droneJIOvertones,
          k = Me(o.droneTimbre, 0, 1),
          I = i ? s.current : 0,
          E = i ? l.current : null,
          F = d && i ? b.current : null,
          L = E?.overtoneRatios ?? [];
        if (x.droneRhythmGain) {
          const B = M ? 0 : Me(v * (0.78 + I * 0.28) + I * 0.08, 0, 1.15);
          __xenParamTarget(x.droneRhythmGain.gain, B, A, M ? 0.02 : 0.03);
        }
        if (
          (x.manualJiMaster &&
            __xenParamTarget(
              x.manualJiMaster.gain,
              M ? 1e-4 : 1 + I * 0.12 + (E?.shimmer ?? 0) * 1.5,
              A,
              M ? 0.02 : 0.05
            ),
          x.droneDriveRefs &&
            oJ(x.droneDriveRefs, A, {
              enabled: !M && !!o.droneDriveOn,
              amount: M ? 0 : (o.droneDriveAmount ?? 0.36),
              tone: o.droneDriveTone ?? 0.56,
              mix: M ? 0 : (o.droneDriveMix ?? 0.48),
              output: M ? 0 : (o.droneDriveOutput ?? 0.9),
              myzelGate: I,
              shimmer: E?.shimmer ?? 0,
              bodyCoupling: d ? p.coupling : 0,
              bodyFlux: F?.exciterGain ?? 0,
              bodyTension: F?.preDriveAmount ?? 0,
              bodyRoughness: d ? p.roughness : 0,
              resonanceFocus: d ? f.current.resonanceFocus : 0.5
            }),
          x.flangerWet && x.flangerFeedback)
        ) {
          const B = c.current.flangerBias,
            O = (E?.shimmer ?? 0) * 1.8 + I * 0.12,
            T = Me((o.droneFlanger ?? 0) + B + O, 0, 1);
          (__xenParamTarget(x.flangerWet.gain, M ? 0 : T * 0.8, A, M ? 0.02 : 0.05),
            __xenParamTarget(x.flangerFeedback.gain, M ? 0 : 0.4 + T * 0.5, A, M ? 0.02 : 0.05));
        }
        for (const B of oc) {
          const O = x.manualJiGains[B.label];
          if (O) {
            const T = Me(R?.[B.label] ?? 0, 0, 1),
              G = 1 + (i ? Mpe(B.label, L) : 0) * (0.28 + I * 0.35),
              j = 1 + (E?.shimmer ?? 0) * 2.2,
              N = F ? Vpe(B.label, F.partialGroups) : 1,
              W = M ? 0 : Me(T * k * 0.22 * G * j * N, 0, 0.42);
            __xenParamTarget(O.gain, W, A, M ? 0.012 : 0.02);
          }
        }
        g = requestAnimationFrame(y);
      };
      return ((g = requestAnimationFrame(y)), () => cancelAnimationFrame(g));
    }, [
      t,
      n,
      i,
      a,
      o.droneTimbre,
      o.dronePreset,
      o.droneEnabled,
      o.droneJIOvertones,
      o.droneJIOvertonesByPreset,
      o.droneRhythm,
      o.quantizeBpm,
      o.droneFlanger,
      o.droneDriveOn,
      o.droneDriveAmount,
      o.droneDriveTone,
      o.droneDriveMix,
      o.droneDriveOutput,
      d,
      p.coupling,
      p.roughness,
      p.resonance
    ]),
    {
      droneFrameMixSyncBoundaryExtractedFromAppTsx: !0,
      ownsFrameMixRafOnly: !0,
      preservesMyzelRoom3PartialWeighting: !0,
      noUiChangedByBoundary: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
}
function Xwe(e) {
  const { room: t, nexusActive: n, audioCtx: r, nexusRefs: a } = e;
  return (
    P.useEffect(() => {
      if (t !== "RESONANCE" || !n || !r) return;
      const o = a.current;
      if (!(!o.osc || !o.filter || !o.gain)) {
        if (!o.oscB || !o.gainB) {
          const i = r.createOscillator(),
            s = r.createGain();
          ((i.type = "triangle"),
            (i.detune.value = 6),
            (s.gain.value = 1e-4),
            i.connect(s),
            s.connect(o.filter),
            i.start(),
            (o.oscB = i),
            (o.gainB = s));
        }
        if (!o.lfo || !o.lfoGain) {
          const i = r.createOscillator(),
            s = r.createGain();
          ((i.type = "sine"),
            (i.frequency.value = 0.13),
            (s.gain.value = 0),
            i.connect(s),
            s.connect(o.filter.detune),
            i.start(),
            (o.lfo = i),
            (o.lfoGain = s));
        }
        return () => {
          (o.oscB?.stop(),
            o.oscB?.disconnect(),
            o.gainB?.disconnect(),
            o.lfo?.stop(),
            o.lfo?.disconnect(),
            o.lfoGain?.disconnect(),
            (o.oscB = null),
            (o.gainB = null),
            (o.lfo = null),
            (o.lfoGain = null));
        };
      }
    }, [t, n, r]),
    {
      secondaryDroneOscillatorLifecycleExtractedFromAppTsx: !0,
      ownsOscBAndFilterLfoLifecycleOnly: !0,
      irrelevantInstallationRestartDependenciesRemoved: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
}
function Ywe(e) {
  const { nodes: t, cursor: n, params: r, baseFreq: a, width: o, height: i } = e,
    { tension: s, slimLayers: l } = r,
    c = 0.005 + l * 0.02;
  let d = 0,
    p = a,
    f = 0,
    b = 0,
    g = null;
  for (const y of t) {
    const x = y.x - n.x,
      A = y.y - n.y,
      M = Math.max(1, Math.hypot(x, A)),
      v = (1 / (M + 10)) * s * 500;
    ((f += (x / M) * v),
      (b += (A / M) * v),
      M < 80 && (y.energy += 0.015 * (1 - l * 0.5)),
      (y.energy = Math.max(0, Math.min(1, y.energy - c))),
      y.energy > d && ((d = y.energy), (p = y.freq), y.energy > 0.7 && (g = y)));
  }
  return (
    (n.vx += (Math.random() - 0.5) * 2.5),
    (n.vy += (Math.random() - 0.5) * 2.5),
    (n.vx += f),
    (n.vy += b),
    (n.vx *= 0.94),
    (n.vy *= 0.94),
    (n.x += n.vx),
    (n.y += n.vy),
    n.x < 0
      ? ((n.x = 0), (n.vx = Math.abs(n.vx)))
      : n.x > o && ((n.x = o), (n.vx = -Math.abs(n.vx))),
    n.y < 0
      ? ((n.y = 0), (n.vy = Math.abs(n.vy)))
      : n.y > i && ((n.y = i), (n.vy = -Math.abs(n.vy))),
    { maxEnergy: d, dominantFreq: p, activeNode: g }
  );
}
const Ji = (e, t, n) => Math.min(n, Math.max(t, e)),
  cp = (e) => (e.length ? e.reduce((t, n) => t + n, 0) / e.length : 0),
  lk = (e, t) => {
    if (!e.length) return 0;
    const n = Ji(t, 0, 1) * (e.length - 1),
      r = Math.floor(n),
      a = Math.ceil(n);
    if (r === a) return e[r] ?? 0;
    const o = n - r;
    return (e[r] ?? 0) + ((e[a] ?? 0) - (e[r] ?? 0)) * o;
  },
  Jwe = (e, t, n) => {
    if (!e.length)
      return {
        ratios: [1.25, 1.5, 1.875],
        tension: 0,
        brightness: 0.5,
        centroidX: 0.5,
        centroidY: 0.5
      };
    const r = cp(e.map((k) => k.x)),
      a = cp(e.map((k) => k.y)),
      o = Math.sqrt(cp(e.map((k) => (k.x - r) ** 2))),
      i = Math.sqrt(cp(e.map((k) => (k.y - a) ** 2))),
      s = [];
    for (let k = 0; k < e.length; k += 1)
      for (let I = k + 1; I < e.length; I += 1)
        s.push(Math.hypot(e[k].x - e[I].x, e[k].y - e[I].y));
    const l = s.sort((k, I) => k - I),
      c = cp(l) || 120,
      d = lk(l, 0.2) || c,
      p = lk(l, 0.5) || c * 1.15,
      f = lk(l, 0.8) || c * 1.35,
      b = cp(l.map((k) => (k - c) ** 2)),
      g = Ji(Math.sqrt(b) / Math.max(40, c * 0.7), 0, 1),
      y = l.slice(0, Math.min(6, l.length)),
      x = cp(y.map((k) => Ji((180 - k) / 180, 0, 1))),
      A = Ji(Math.abs(o - i) / Math.max(1, o + i), 0, 1),
      M = Ji(1 - c / 260, 0, 1),
      v = [
        Ji(1.08 + (d / c) * 0.42 + M * 0.08, 1.04, 1.82),
        Ji(1.24 + (p / c) * 0.66 + g * 0.12, 1.22, 2.35),
        Ji(1.52 + (f / c) * 0.94 + A * 0.18, 1.45, 3.2)
      ],
      w = Ji(x * 0.48 + g * 0.32 + A * 0.2, 0, 1),
      R = Ji(g * 0.36 + M * 0.18 + A * 0.22 + 0.24, 0, 1);
    return {
      ratios: v,
      tension: w,
      brightness: R,
      centroidX: Ji(r / Math.max(1, t), 0, 1),
      centroidY: Ji(a / Math.max(1, n), 0, 1)
    };
  },
  Jo = (e) => Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0)),
  E0 = (e, t, n) => Math.min(n, Math.max(t, Number.isFinite(e) ? e : t)),
  Zwe = (e) => (e.length ? e.reduce((t, n) => t + n, 0) / e.length : 0);
function wn(e, t, n, r, a, o = {}) {
  return {
    type: e,
    family: t,
    intensity: Jo(n),
    radius: E0(r, 36, 260),
    falloff: E0(a, 0.7, 3.4),
    params: o
  };
}
const eE = {
    drive: {
      id: "drive",
      label: "Drive",
      family: "distortion",
      defaultRadius: 156,
      module: () => wn("drive", "distortion", 0.82, 156, 1.65, { drive: 0.72, mix: 0.66 })
    },
    wavefolder: {
      id: "wavefolder",
      label: "Fold",
      family: "distortion",
      defaultRadius: 148,
      module: ({ timbre: e }) =>
        wn("wavefolder", "distortion", 0.72, 148, 1.88, {
          drive: 0.52 + e.roughness * 0.22,
          color: e.partialBias
        })
    },
    formant_filter: {
      id: "formant_filter",
      label: "Formant",
      family: "formant",
      defaultRadius: 166,
      module: ({ timbre: e }) =>
        wn("formant_filter", "formant", 0.86, 166, 1.52, {
          vowel: e.formant,
          q: 0.48 + e.resonanceMass * 0.18
        })
    },
    shimmer_delay: {
      id: "shimmer_delay",
      label: "Shimmer",
      family: "delay",
      defaultRadius: 184,
      module: ({ timbre: e }) =>
        wn("shimmer_delay", "delay", 0.76, 184, 1.28, {
          time: 0.44 + e.brightness * 0.18,
          feedback: 0.28 + e.breath * 0.2,
          mix: 0.24 + e.brightness * 0.12
        })
    },
    bitcrusher: {
      id: "bitcrusher",
      label: "Crush",
      family: "noise",
      defaultRadius: 124,
      module: ({ timbre: e }) =>
        wn("bitcrusher", "noise", 0.68, 124, 2.2, { mix: 0.22 + e.roughness * 0.28 })
    },
    sub_harmonic: {
      id: "sub_harmonic",
      label: "Sub",
      family: "sub",
      defaultRadius: 190,
      module: ({ timbre: e }) =>
        wn("sub_harmonic", "sub", 0.9, 190, 1.36, { depth: 0.48 + e.body * 0.42 })
    },
    comb_filter: {
      id: "comb_filter",
      label: "Comb",
      family: "filter",
      defaultRadius: 140,
      module: ({ timbre: e }) =>
        wn("comb_filter", "filter", 0.7, 140, 1.76, { q: 0.5 + e.metallicity * 0.28 })
    },
    spectral_tilt: {
      id: "spectral_tilt",
      label: "Tilt",
      family: "spectral",
      defaultRadius: 160,
      module: ({ timbre: e }) =>
        wn("spectral_tilt", "spectral", 0.72, 160, 1.58, { tilt: e.brightness })
    },
    grain_blur: {
      id: "grain_blur",
      label: "Korn",
      family: "grain",
      defaultRadius: 146,
      module: ({ timbre: e }) =>
        wn("grain_blur", "grain", 0.72, 146, 1.9, {
          grainSize: 0.34 + e.roughness * 0.28,
          mix: 0.3 + e.breath * 0.18
        })
    },
    chorus: {
      id: "chorus",
      label: "Chorus",
      family: "modulation",
      defaultRadius: 150,
      module: ({ timbre: e }) =>
        wn("chorus", "modulation", 0.58, 150, 1.85, { mix: 0.18 + e.breath * 0.18 })
    },
    resonator: {
      id: "resonator",
      label: "Resonator",
      family: "resonator",
      defaultRadius: 166,
      module: ({ timbre: e }) =>
        wn("resonator", "resonator", 0.76, 166, 1.62, {
          body: e.body,
          q: 0.36 + e.resonanceMass * 0.2
        })
    }
  },
  eRe = new Set(Object.keys(eE)),
  tRe = [
    "resonator",
    "formant_filter",
    "spectral_tilt",
    "wavefolder",
    "sub_harmonic",
    "shimmer_delay",
    "comb_filter",
    "grain_blur",
    "drive",
    "chorus",
    "bitcrusher"
  ],
  D8 = tRe;
function A9(e) {
  return e && eRe.has(e) ? e : null;
}
function x9(e) {
  return eE[e] ?? eE.resonator;
}
function nRe(e) {
  switch (e) {
    case "drive":
    case "wavefolder":
    case "bitcrusher":
      return "dreckecke";
    case "formant_filter":
      return "vokal";
    case "shimmer_delay":
    case "chorus":
      return "shimmerhof";
    case "sub_harmonic":
      return "subwurzel";
    case "comb_filter":
      return "metall";
    case "grain_blur":
      return "koernung";
    case "spectral_tilt":
      return "glas";
    case "resonator":
    default:
      return "koerper";
  }
}
function M9(e) {
  switch (e) {
    case "dreckecke":
      return "drive";
    case "vokalecke":
    case "vokal":
      return "formant_filter";
    case "shimmerhof":
    case "luft":
      return "shimmer_delay";
    case "metallcluster":
    case "metall":
      return "comb_filter";
    case "subwurzel":
      return "sub_harmonic";
    case "koernung":
      return "grain_blur";
    case "glas":
      return "spectral_tilt";
    case "custom":
      return "resonator";
    case "koerper":
    default:
      return "resonator";
  }
}
function rRe(e, t) {
  return [x9(e).module(t)];
}
const tE = {
    dreckecke: {
      id: "dreckecke",
      label: "Drive/Fold",
      defaultRadius: 158,
      modules: ({ timbre: e }) => [
        wn("drive", "distortion", 0.9, 156, 1.7, { drive: 0.82, mix: 0.74 }),
        wn("wavefolder", "distortion", 0.72, 132, 2, { drive: 0.62, color: 0.28 }),
        wn("bitcrusher", "noise", 0.46, 108, 2.3, { mix: 0.34 + e.roughness * 0.08 })
      ]
    },
    vokalecke: {
      id: "vokalecke",
      label: "Formant",
      defaultRadius: 164,
      modules: ({ timbre: e }) => [
        wn("formant_filter", "formant", 0.9, 164, 1.55, { vowel: e.formant, q: 0.58 }),
        wn("grain_blur", "grain", 0.34, 118, 2.1, { grainSize: 0.38, mix: 0.32 })
      ]
    },
    shimmerhof: {
      id: "shimmerhof",
      label: "Shimmer",
      defaultRadius: 184,
      modules: ({ timbre: e }) => [
        wn("shimmer_delay", "delay", 0.82, 182, 1.35, { time: 0.56, feedback: 0.42, mix: 0.36 }),
        wn("spectral_tilt", "spectral", 0.52, 148, 1.8, { tilt: e.brightness }),
        wn("chorus", "modulation", 0.34, 136, 2, { mix: 0.28 })
      ]
    },
    metallcluster: {
      id: "metallcluster",
      label: "Metal",
      defaultRadius: 144,
      modules: () => [
        wn("comb_filter", "filter", 0.72, 142, 1.75, { q: 0.74 }),
        wn("resonator", "resonator", 0.58, 132, 1.9, { body: 0.35, q: 0.68 }),
        wn("wavefolder", "distortion", 0.38, 112, 2.25, { drive: 0.42, color: 0.76 })
      ]
    },
    subwurzel: {
      id: "subwurzel",
      label: "Sub",
      defaultRadius: 188,
      modules: ({ timbre: e }) => [
        wn("sub_harmonic", "sub", 0.92, 188, 1.4, { depth: e.body }),
        wn("resonator", "resonator", 0.52, 152, 1.8, { body: e.body, q: 0.48 })
      ]
    },
    glas: {
      id: "glas",
      label: "Glass",
      defaultRadius: 154,
      modules: ({ timbre: e }) => [
        wn("spectral_tilt", "spectral", 0.74, 152, 1.7, { tilt: e.brightness }),
        wn("chorus", "modulation", 0.46, 126, 2, { mix: 0.22 })
      ]
    },
    metall: {
      id: "metall",
      label: "Metal",
      defaultRadius: 134,
      modules: () => [
        wn("comb_filter", "filter", 0.62, 132, 1.85, { q: 0.68 }),
        wn("resonator", "resonator", 0.42, 118, 2.1, { body: 0.42, q: 0.58 })
      ]
    },
    luft: {
      id: "luft",
      label: "Air",
      defaultRadius: 166,
      modules: ({ timbre: e }) => [
        wn("spectral_tilt", "spectral", 0.48, 166, 1.45, { tilt: e.brightness }),
        wn("shimmer_delay", "delay", 0.36, 148, 1.8, { feedback: 0.24, mix: 0.18 })
      ]
    },
    koernung: {
      id: "koernung",
      label: "Korn",
      defaultRadius: 142,
      modules: () => [
        wn("grain_blur", "grain", 0.74, 142, 1.85, { grainSize: 0.46, mix: 0.42 }),
        wn("bitcrusher", "noise", 0.24, 104, 2.4, { mix: 0.18 })
      ]
    },
    vokal: {
      id: "vokal",
      label: "Vowel",
      defaultRadius: 158,
      modules: ({ timbre: e }) => [
        wn("formant_filter", "formant", 0.78, 158, 1.65, { vowel: e.formant, q: 0.52 }),
        wn("formant_filter", "formant", 0.42, 122, 2.05, {
          vowel: Jo(1 - e.formant * 0.6),
          q: 0.42
        })
      ]
    },
    custom: {
      id: "custom",
      label: "Custom",
      defaultRadius: 142,
      modules: ({ timbre: e }) => [
        wn("formant_filter", "formant", 0.5, 142, 1.8, { vowel: e.formant, q: 0.46 }),
        wn("resonator", "resonator", 0.44, 138, 1.9, { body: e.body, q: 0.48 })
      ]
    },
    koerper: {
      id: "koerper",
      label: "Body",
      defaultRadius: 158,
      modules: ({ timbre: e }) => [
        wn("resonator", "resonator", 0.64, 158, 1.55, { body: e.body, q: 0.44 }),
        wn("spectral_tilt", "spectral", 0.32, 118, 2, { tilt: e.brightness })
      ]
    }
  },
  aRe = new Set(Object.keys(tE));
function w9(e) {
  return e && aRe.has(e) ? e : null;
}
function oRe(e, t) {
  return typeof e.residentStepIndex == "number"
    ? Math.abs(Math.round(e.residentStepIndex))
    : typeof e.ratio == "number" && Number.isFinite(e.ratio)
      ? Math.abs(Math.round(e.ratio * 12))
      : t;
}
function iRe(e) {
  return tE[e] ?? tE.koerper;
}
function sRe(e) {
  const t = iRe(e.presetId),
    n = {
      normalizedX: e.normalizedX,
      normalizedY: e.normalizedY,
      energy: e.energy,
      freq: e.freq,
      timbre: e.timbre
    },
    r = e.effectId ?? M9(t.id),
    a = rRe(r, n),
    o = a.length ? Zwe(a.map((s) => s.radius * (0.82 + s.intensity * 0.18))) : t.defaultRadius;
  return {
    presetId: t.id,
    presetLabel: t.label,
    effectId: r,
    effectLabel: x9(r).label,
    auraRadius: E0(o, 42, 240),
    source: e.source ?? (t.id === "custom" ? "custom_placeholder" : "node_effect_default"),
    timbre: e.timbre,
    modules: a
  };
}
function lRe(e, t, n, r) {
  const a = A9(e.myzelEffectModuleType);
  if (a) return a;
  const o = w9(e.myzelEffectPresetId);
  if (o) return M9(o);
  if (e.isCustomResident) return "resonator";
  const i = oRe(e, t);
  return D8[i % D8.length] ?? "resonator";
}
function cRe(e, t, n, r) {
  const a = Jo(e.x / Math.max(1, n)),
    o = Jo(e.y / Math.max(1, r)),
    i = Jo(e.energy),
    s = A9(e.myzelEffectModuleType),
    l = w9(e.myzelEffectPresetId),
    c = lRe(e, t),
    d = nRe(c),
    p = Jo((1 - o) * 0.58 + a * 0.16 + i * 0.26),
    f = Jo(o * 0.6 + (1 - p) * 0.22 + i * 0.18),
    b = Jo(
      Math.abs(a - 0.5) * 0.52 + i * 0.34 + (d === "dreckecke" || d === "metallcluster" ? 0.18 : 0)
    ),
    g = Jo((d === "metall" || d === "metallcluster" ? 0.6 : 0.08) + p * 0.22 + b * 0.18),
    y = Jo((d === "luft" || d === "shimmerhof" ? 0.55 : 0.08) + (1 - i) * 0.2 + p * 0.16),
    x = Jo(a * 0.72 + (d === "vokal" || d === "vokalecke" ? 0.22 : 0)),
    A = {
      brightness: p,
      roughness: b,
      metallicity: g,
      breath: y,
      body: f,
      formant: x,
      partialBias: Jo(p * 0.36 + g * 0.34 + i * 0.3),
      resonanceMass: Jo(f * 0.62 + i * 0.2 + (d === "subwurzel" ? 0.18 : 0))
    },
    M = sRe({
      presetId: d,
      timbre: A,
      normalizedX: a,
      normalizedY: o,
      energy: i,
      freq: e.freq || 220,
      source:
        s || l
          ? "explicit_node_effect"
          : e.isCustomResident
            ? "custom_placeholder"
            : "node_effect_default",
      effectId: c
    }),
    v = typeof e.myzelAuraRadius == "number" ? E0(e.myzelAuraRadius, 42, 260) : M.auraRadius,
    w = E0(typeof e.myzelEffectStrength == "number" ? e.myzelEffectStrength : 1, 0.08, 1.65);
  return {
    ...M,
    auraRadius: v,
    modules: M.modules.map((R) => ({
      ...R,
      intensity: Jo(R.intensity * w),
      radius: E0(R.radius * (0.88 + w * 0.12), 36, 260)
    }))
  };
}
function p0(e) {
  switch (e) {
    case "dreckecke":
      return 14;
    case "vokalecke":
    case "vokal":
      return 318;
    case "shimmerhof":
    case "glas":
    case "luft":
      return 196;
    case "metall":
    case "metallcluster":
      return 48;
    case "subwurzel":
      return 265;
    case "koernung":
      return 115;
    case "koerper":
    case "custom":
    default:
      return 285;
  }
}
const Wa = (e) => Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0));
function vM(e) {
  return e.modules[0]?.family ?? "spectral";
}
function bd(e, t) {
  const n = e.modules.filter((r) => r.family === t);
  return Wa(n.reduce((r, a) => r + a.intensity, 0) / Math.max(1, n.length));
}
function N8() {
  return {
    wavefolderAmount: 0,
    formantAmount: 0,
    shimmerAmount: 0,
    bitcrusherAmount: 0,
    subAmount: 0,
    resonatorAmount: 0,
    grainBlurAmount: 0,
    driveAmount: 0,
    chorusAmount: 0,
    spectralTilt: 0.5,
    brightness: 0.5,
    roughness: 0,
    body: 0.5,
    vowel: 0.5,
    q: 0.35
  };
}
function ck(e, t, n) {
  const r = Wa(n * t.intensity);
  switch (t.type) {
    case "wavefolder":
      e.wavefolderAmount += r;
      break;
    case "formant_filter":
      ((e.formantAmount += r),
        (e.vowel += (t.params.vowel ?? 0.5) * r),
        (e.q += (t.params.q ?? 0.42) * r));
      break;
    case "shimmer_delay":
      e.shimmerAmount += r;
      break;
    case "bitcrusher":
      e.bitcrusherAmount += r;
      break;
    case "sub_harmonic":
      e.subAmount += r;
      break;
    case "resonator":
      ((e.resonatorAmount += r),
        (e.body += (t.params.body ?? 0.5) * r),
        (e.q += (t.params.q ?? 0.42) * r));
      break;
    case "grain_blur":
      e.grainBlurAmount += r;
      break;
    case "drive":
      e.driveAmount += r;
      break;
    case "chorus":
      e.chorusAmount += r;
      break;
    case "comb_filter":
      e.q += (t.params.q ?? 0.55) * r;
      break;
    case "spectral_tilt":
      e.spectralTilt += ((t.params.tilt ?? 0.5) - 0.5) * r;
      break;
  }
}
function uRe(e, t) {
  const n = Math.max(1e-4, t);
  return {
    wavefolderAmount: Wa(e.wavefolderAmount),
    formantAmount: Wa(e.formantAmount),
    shimmerAmount: Wa(e.shimmerAmount),
    bitcrusherAmount: Wa(e.bitcrusherAmount),
    subAmount: Wa(e.subAmount),
    resonatorAmount: Wa(e.resonatorAmount),
    grainBlurAmount: Wa(e.grainBlurAmount),
    driveAmount: Wa(e.driveAmount),
    chorusAmount: Wa(e.chorusAmount),
    spectralTilt: Wa(e.spectralTilt),
    brightness: Wa(e.brightness / n),
    roughness: Wa(e.roughness / n),
    body: Wa(e.body / n),
    vowel: Wa(e.vowel / Math.max(1e-4, e.formantAmount + 1)),
    q: Wa(e.q / Math.max(1e-4, e.formantAmount + e.resonatorAmount + 1))
  };
}
function R9(e, t) {
  if (e === t && e === "distortion") return 1;
  switch ([e, t].sort().join(":")) {
    case "delay:distortion":
      return 0.92;
    case "formant:grain":
      return 0.82;
    case "formant:noise":
      return 0.74;
    case "resonator:sub":
      return 0.88;
    case "grain:spectral":
      return 0.68;
    case "filter:resonator":
      return 0.72;
    case "distortion:formant":
      return 0.62;
    case "delay:spectral":
      return 0.58;
    default:
      return e === t ? 0.48 : 0.42;
  }
}
const ly = (e) => Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0)),
  O8 = (e, t, n) => Math.min(n, Math.max(t, Number.isFinite(e) ? e : t));
function _8(e, t, n = 1.7) {
  const r = Math.max(1, t),
    a = e / r;
  return ly(Math.exp(-Math.pow(a, Math.max(0.7, n)) * 1.86));
}
function dRe(e) {
  const t = [];
  for (let n = 0; n < e.length; n += 1)
    for (let r = n + 1; r < e.length; r += 1) {
      const a = e[n],
        o = e[r],
        i = O8(a.config.auraRadius * (0.82 + a.energy * 0.28), 40, 260),
        s = O8(o.config.auraRadius * (0.82 + o.energy * 0.28), 40, 260),
        l = Math.hypot(a.x - o.x, a.y - o.y),
        c = ly((i + s - l) / Math.max(1, Math.min(i, s))),
        d = (a.x * s + o.x * i) / Math.max(1, i + s),
        p = (a.y * s + o.y * i) / Math.max(1, i + s),
        f = _8(Math.hypot(d - a.x, p - a.y), i, a.config.modules[0]?.falloff ?? 1.7),
        b = _8(Math.hypot(d - o.x, p - o.y), s, o.config.modules[0]?.falloff ?? 1.7),
        g = Math.sqrt(f * b),
        y = ly(g * 0.82 + c * 0.18);
      if (y <= 0.035) continue;
      const x = vM(a.config),
        A = vM(o.config),
        M = R9(x, A),
        v = ly(y * (0.54 + M * 0.34 + (a.energy + o.energy) * 0.06)),
        w = ly(v * (0.62 + c * 0.28)),
        R = p0(a.config.presetId),
        k = p0(o.config.presetId);
      t.push({
        nodeAId: a.id,
        nodeBId: o.id,
        nodeALabel: a.label,
        nodeBLabel: o.label,
        presetA: a.config.presetId,
        presetB: o.config.presetId,
        familyA: x,
        familyB: A,
        x: d,
        y: p,
        distance: l,
        overlap: c,
        softness: y,
        interference: v,
        sparkle: w,
        hue: (R + k) / 2
      });
    }
  return t.sort((n, r) => r.interference - n.interference).slice(0, 22);
}
const Ai = (e) => Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0)),
  z8 = (e) => (e.length ? e.reduce((t, n) => t + n, 0) / e.length : 0);
function mRe(e, t, n) {
  if (!e.length)
    return {
      density: 0,
      asymmetry: 0,
      linearity: 0,
      clusterMass: 0,
      averageDistance: 0,
      centroidX: 0.5,
      centroidY: 0.5,
      axisAngle: 0,
      axisStrength: 0,
      paletteWeights: {
        glassAir: 0.28,
        metalCluster: 0,
        reedFormant: 0,
        unstableNoise: 0,
        warmChoir: 0.72
      }
    };
  let r = 1 / 0,
    a = -1 / 0,
    o = 1 / 0,
    i = -1 / 0,
    s = 0,
    l = 0;
  for (const _ of e)
    ((r = Math.min(r, _.x)),
      (a = Math.max(a, _.x)),
      (o = Math.min(o, _.y)),
      (i = Math.max(i, _.y)),
      (s += _.x),
      (l += _.y));
  ((s /= e.length), (l /= e.length));
  const c = Math.max(1, a - r),
    d = Math.max(1, i - o),
    p = (c * d) / Math.max(1, t * n),
    f = Ai((e.length * 0.018) / Math.max(0.012, p)),
    b = r + c / 2,
    g = o + d / 2,
    y = Ai(Math.hypot(s - b, l - g) / Math.max(c, d, 1)),
    x = Ai(1 - Math.min(c, d) / Math.max(c, d)),
    A = [];
  for (let _ = 0; _ < e.length; _ += 1)
    for (let G = _ + 1; G < e.length; G += 1) A.push(Math.hypot(e[_].x - e[G].x, e[_].y - e[G].y));
  const M = z8(A),
    v = A.length ? Ai(z8(A.map((_) => Ai((210 - _) / 210)))) : 0;
  let w = 0,
    R = 0,
    k = 0;
  for (const _ of e) {
    const G = _.x - s,
      j = _.y - l;
    ((w += G * G), (R += j * j), (k += G * j));
  }
  const I = 0.5 * Math.atan2(2 * k, w - R || 1e-4),
    E = Ai(Math.hypot(w - R, 2 * k) / Math.max(1, w + R)),
    F = Ai((1 - f) * 0.52 + (1 - y) * 0.14 + (1 - v) * 0.2),
    L = Ai(v * 0.52 + f * 0.32 + E * 0.12),
    B = Ai(x * 0.68 + E * 0.22 + (1 - f) * 0.08),
    O = Ai(y * 0.5 + v * 0.24 + f * 0.16),
    T = Ai((1 - x) * 0.34 + (1 - f) * 0.28 + (1 - y) * 0.24);
  return {
    density: f,
    asymmetry: y,
    linearity: x,
    clusterMass: v,
    averageDistance: M,
    centroidX: Ai(s / Math.max(1, t)),
    centroidY: Ai(l / Math.max(1, n)),
    axisAngle: I,
    axisStrength: E,
    paletteWeights: { glassAir: F, metalCluster: L, reedFormant: B, unstableNoise: O, warmChoir: T }
  };
}
const Lf = (e) => Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0));
function pRe(e) {
  const { legacyTension: t, legacyBrightness: n, legacyFlux: r, probe: a } = e,
    o = a.gestalt.paletteWeights,
    i = Lf(
      a.ball.relationTension * 0.5 +
        a.gestalt.clusterMass * 0.24 +
        o.unstableNoise * 0.14 +
        a.ball.localRoughness * 0.12
    ),
    s = Lf(
      a.ball.localBrightness * 0.38 +
        o.glassAir * 0.22 +
        o.reedFormant * 0.14 +
        o.metalCluster * 0.12 +
        a.ball.spatialEffectMix.spectralTilt * 0.14
    ),
    l = Lf(
      a.ball.voidPressure * 0.24 +
        a.ball.relationTension * 0.36 +
        a.gestalt.asymmetry * 0.16 +
        a.gestalt.linearity * 0.08 +
        a.ball.localRoughness * 0.16
    );
  return {
    constellationTension: Lf(t * 0.82 + i * 0.18),
    constellationBrightness: Lf(n * 0.84 + s * 0.16),
    constellationFlux: Lf(r * 0.86 + l * 0.14)
  };
}
const Zi = (e) => Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0)),
  cy = (e, t, n) => Math.min(n, Math.max(t, Number.isFinite(e) ? e : t));
function hRe(e, t, n) {
  const r = n.x - t.x,
    a = n.y - t.y,
    o = e.x - t.x,
    i = e.y - t.y,
    s = r * r + a * a;
  if (s <= 1e-4) return Math.hypot(e.x - t.x, e.y - t.y);
  const l = cy((o * r + i * a) / s, 0, 1);
  return Math.hypot(e.x - (t.x + r * l), e.y - (t.y + a * l));
}
function z1(e, t, n = 1.7) {
  const r = Math.max(1, t),
    a = e / r;
  return Zi(Math.exp(-Math.pow(a, Math.max(0.7, n)) * 1.86));
}
function fRe(e) {
  const { ball: t, nodes: n, nodeConfigs: r } = e;
  if (!n.length)
    return {
      localHarmonicity: 0.5,
      localFormantShift: 0.5,
      localRoughness: 0,
      localBrightness: 0.5,
      localBody: 0.5,
      nearestNodeWeight: 0,
      relationTension: 0,
      voidPressure: 0,
      activeNodeIds: [],
      activeRelations: [],
      spatialEffectMix: N8()
    };
  let a = 0,
    o = 0,
    i = 0,
    s = 0,
    l = 0,
    c = 0,
    d = 0,
    p = 1 / 0;
  const f = [],
    b = N8();
  ((b.brightness = 0),
    (b.body = 0),
    r.forEach((v) => {
      const w = Math.hypot(v.x - t.x, v.y - t.y),
        R = cy(v.config.auraRadius * (0.72 + v.energy * 0.45), 42, 260),
        I = z1(w, R, v.config.modules[0]?.falloff ?? 1.8) * (0.72 + v.energy * 0.42);
      (I > 0.015 && f.push(v.id),
        w < p && ((p = w), (d = Zi(1 - w / Math.max(1, R)))),
        (a += I),
        (o += v.config.timbre.brightness * I),
        (i += v.config.timbre.roughness * I),
        (s += v.config.timbre.body * I),
        (l += v.config.timbre.formant * I),
        (c +=
          (1 -
            v.config.timbre.roughness * 0.58 -
            v.config.timbre.metallicity * 0.2 +
            v.config.timbre.body * 0.18) *
          I),
        (b.brightness += v.config.timbre.brightness * I),
        (b.roughness += v.config.timbre.roughness * I),
        (b.body += v.config.timbre.body * I),
        v.config.modules.forEach((E) => ck(b, E, I)));
    }));
  const g = [];
  let y = 0,
    x = 0;
  for (let v = 0; v < n.length; v += 1)
    for (let w = v + 1; w < n.length; w += 1) {
      const R = r[v],
        k = r[w];
      if (!R || !k) continue;
      const I = Math.hypot(R.x - k.x, R.y - k.y),
        E = hRe(t, R, k),
        F = cy(R.config.auraRadius * (0.82 + R.energy * 0.28), 40, 260),
        L = cy(k.config.auraRadius * (0.82 + k.energy * 0.28), 40, 260),
        B = z1(Math.hypot(t.x - R.x, t.y - R.y), F, R.config.modules[0]?.falloff ?? 1.7),
        O = z1(Math.hypot(t.x - k.x, t.y - k.y), L, k.config.modules[0]?.falloff ?? 1.7),
        T = Zi(
          (R.config.auraRadius + k.config.auraRadius - I) /
            Math.max(1, Math.min(R.config.auraRadius, k.config.auraRadius))
        ),
        _ = cy(Math.min(R.config.auraRadius, k.config.auraRadius) * 0.74, 58, 150),
        G = z1(E, _, 1.55),
        j = Math.sqrt(B * O),
        N = vM(R.config),
        W = vM(k.config),
        V = Zi(j * 0.76 + T * 0.24),
        U = 0.42 + (R.energy + k.energy) * 0.36,
        H = R9(N, W),
        q = Zi((j * 0.5 + V * 0.24 + G * 0.18 + T * 0.08) * U * (0.55 + H * 0.45));
      if (q <= 0.012) continue;
      const K = Zi(q * H);
      ((y = Math.max(y, q)),
        (x += E * q),
        g.push({
          nodeAId: R.id,
          nodeBId: k.id,
          nodeALabel: R.label,
          nodeBLabel: k.label,
          familyA: N,
          familyB: W,
          presetA: R.config.presetId,
          presetB: k.config.presetId,
          tension: q,
          crossModAmount: K,
          distance: I,
          distanceToBall: E
        }),
        R.config.modules.forEach((X) => ck(b, X, K * 0.12)),
        k.config.modules.forEach((X) => ck(b, X, K * 0.12)));
      const Y = bd(R.config, "distortion") + bd(k.config, "distortion"),
        J = bd(R.config, "formant") + bd(k.config, "formant"),
        Z = bd(R.config, "delay") + bd(k.config, "delay"),
        te = bd(R.config, "resonator") + bd(k.config, "resonator");
      ((b.roughness += K * (0.08 + Y * 0.08)),
        (b.q += K * (0.06 + J * 0.04 + te * 0.04)),
        (b.shimmerAmount += K * Z * 0.08),
        (b.wavefolderAmount += K * Y * 0.06));
    }
  g.sort((v, w) => w.tension - v.tension);
  const A = Zi((p / 260) * 0.58 + (y > 0 ? x / Math.max(1, g.length) / 280 : 0.14)),
    M = uRe(b, Math.max(1e-4, a));
  return {
    localHarmonicity: Zi(c / Math.max(1e-4, a)),
    localFormantShift: Zi(l / Math.max(1e-4, a)),
    localRoughness: Zi(i / Math.max(1e-4, a) + y * 0.12),
    localBrightness: Zi(o / Math.max(1e-4, a)),
    localBody: Zi(s / Math.max(1e-4, a)),
    nearestNodeWeight: d,
    relationTension: y,
    voidPressure: A,
    activeNodeIds: f,
    activeRelations: g.slice(0, 12),
    spatialEffectMix: M
  };
}
const gRe = (e) => Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0));
function bRe(e) {
  return e.residentId ?? e.label;
}
function yRe(e) {
  const { nodes: t, ball: n, width: r, height: a } = e,
    o = t.map((s, l) => ({
      id: bRe(s),
      label: s.label,
      x: s.x,
      y: s.y,
      frequency: s.freq,
      isCustomResident: !!s.isCustomResident,
      muted: !!s.residentMuted,
      energy: gRe(s.energy),
      config: cRe(s, l, r, a)
    })),
    i = dRe(o);
  return {
    gestalt: mRe(t, r, a),
    ball: fRe({ ball: n, nodes: t, nodeConfigs: o }),
    auraOverlaps: i,
    nodeConfigs: o
  };
}
const va = (e) => Math.min(1, Math.max(0, Number.isFinite(e) ? e : 0)),
  nE = (e, t, n) => Math.min(n, Math.max(t, Number.isFinite(e) ? e : t)),
  iu = (e) => (e.length ? e.reduce((t, n) => t + n, 0) / e.length : 0),
  h0 = (e, t) => String(e.residentId ?? e.id ?? e.label ?? `node-${t}`),
  f0 = (e) => va(e.energy ?? 0),
  j8 = (e) => nE(e.myzelAuraRadius ?? 150, 44, 260);
function SRe(e, t, n) {
  return t > 0.62
    ? "overlap"
    : e > 0.58
      ? "near"
      : n > 0.42
        ? "tension"
        : e < 0.12
          ? "distant"
          : "tension";
}
function vRe(e, t, n, r) {
  const a = t.map((c, d) => h0(c, d)),
    o = new Map(a.map((c, d) => [c, t[d]])),
    i = new Map();
  (a.forEach((c) => i.set(c, new Set())),
    e.forEach((c) => {
      (c.proximity < 0.58 && c.overlap < 0.35) ||
        (i.get(c.sourceId)?.add(c.targetId), i.get(c.targetId)?.add(c.sourceId));
    }));
  const s = new Set(),
    l = [];
  return (
    a.forEach((c) => {
      if (s.has(c)) return;
      const d = [c],
        p = [];
      for (s.add(c); d.length;) {
        const w = d.pop();
        (p.push(w),
          i.get(w)?.forEach((R) => {
            s.has(R) || (s.add(R), d.push(R));
          }));
      }
      if (p.length < 2) return;
      const f = p.map((w) => o.get(w)).filter(Boolean),
        b = iu(f.map((w) => w.x)),
        g = iu(f.map((w) => w.y)),
        y = e.filter((w) => p.includes(w.sourceId) && p.includes(w.targetId)),
        x = va(iu(y.map((w) => w.proximity * 0.7 + w.overlap * 0.3))),
        A = va(iu(y.map((w) => w.tension))),
        M = va((p.length / Math.max(2, a.length)) * 0.42 + x * 0.58),
        v = f.slice().sort((w, R) => f0(R) - f0(w))[0] ?? null;
      l.push({
        id: `cluster-${l.length + 1}`,
        nodeIds: p,
        labels: f.map((w) => w.label),
        centerX: va(b / Math.max(1, n)),
        centerY: va(g / Math.max(1, r)),
        density: M,
        cohesion: x,
        tension: A,
        dominantNodeId: v ? h0(v, t.indexOf(v)) : null
      });
    }),
    l.sort((c, d) => d.density - c.density).slice(0, 8)
  );
}
function ARe(e) {
  const { nodes: t, width: n, height: r } = e,
    a = Math.max(1, n),
    o = Math.max(1, r),
    i = Math.max(1, Math.hypot(a, o)),
    s = nE(e.influenceRadiusPx ?? Math.min(260, Math.max(120, Math.min(a, o) * 0.36)), 80, 360),
    l = e.rootPoint ?? { x: a * 0.5, y: o * 0.82 },
    c = {};
  t.forEach((k, I) => {
    const E = h0(k, I),
      F = va(Math.hypot(k.x - l.x, k.y - l.y) / i);
    c[E] = { nodeId: E, label: k.label, distanceNorm: F, influence: va(1 - F * 1.45) };
  });
  const d = [];
  for (let k = 0; k < t.length; k += 1)
    for (let I = k + 1; I < t.length; I += 1) {
      const E = t[k],
        F = t[I],
        L = h0(E, k),
        B = h0(F, I),
        O = F.x - E.x,
        T = F.y - E.y,
        _ = Math.hypot(O, T),
        G = va(_ / i),
        j = j8(E) * (0.78 + f0(E) * 0.32),
        N = j8(F) * (0.78 + f0(F) * 0.32),
        W = va(1 - _ / s),
        V = va((j + N - _) / Math.max(1, Math.min(j, N))),
        U = nE((c[B]?.influence ?? 0) - (c[L]?.influence ?? 0), -1, 1),
        H = (f0(E) + f0(F)) * 0.5,
        q = va(W * 0.42 + V * 0.34 + Math.abs(U) * 0.12 + H * 0.12);
      d.push({
        sourceId: L,
        targetId: B,
        sourceLabel: E.label,
        targetLabel: F.label,
        distancePx: _,
        distanceNorm: G,
        proximity: W,
        overlap: V,
        tension: q,
        hierarchyDelta: U,
        angleRad: Math.atan2(T, O),
        role: SRe(W, V, q)
      });
    }
  const p = d.sort(
      (k, I) =>
        I.tension +
        I.proximity * 0.25 +
        I.overlap * 0.18 -
        (k.tension + k.proximity * 0.25 + k.overlap * 0.18)
    ),
    f = vRe(p, t, a, o),
    b = Object.values(c).map((k) => k.influence),
    g = t.length ? iu(t.map((k) => k.x / a)) : 0.5,
    y = va(1 - Math.abs(g - 0.5) * 1.8),
    x = t.map((k, I) => {
      const E = h0(k, I),
        F = p
          .filter((L) => L.sourceId === E || L.targetId === E)
          .reduce((L, B) => Math.max(L, B.proximity), 0);
      return va(1 - F);
    }),
    A = va(iu(x)),
    M = va(iu(f.map((k) => k.density)) || 0),
    v = va(iu(p.slice(0, 8).map((k) => k.tension)) * 0.72 + A * 0.18 + M * 0.1),
    w = va(iu(b)),
    R = va(v * 0.54 + M * 0.28 + A * 0.18);
  return {
    status: "computed",
    referenceFrame: "constellation",
    relationCount: p.length,
    strongestRelationIds: p.slice(0, 6).map((k) => `${k.sourceId}::${k.targetId}`),
    relations: p.slice(0, 24),
    clusters: f,
    rootDistanceMap: c,
    field: {
      fieldTension: v,
      clusterDensity: M,
      isolation: A,
      symmetry: y,
      rootPull: w,
      interactionPressure: R
    }
  };
}
function xRe(e) {
  const { nodes: t, cursor: n, tension: r, maxEnergy: a, activeNode: o } = e,
    i = o
      ? a > 0.9
        ? `Strukturelle Resonanz: Myzel vibriert intensiv an [${o.label}]`
        : `Lokale Verdichtung um [${o.label}]`
      : "Flowing Mycelium",
    s = Object.fromEntries(t.map((y) => [y.label, y.energy])),
    l = t.reduce((y, x) => y + x.x, 0) / Math.max(1, t.length),
    c = t.reduce((y, x) => y + x.y, 0) / Math.max(1, t.length),
    d = t.length ? t.reduce((y, x) => y + Math.hypot(x.x - l, x.y - c), 0) / t.length / 220 : 0;
  let p = null,
    f = Number.POSITIVE_INFINITY;
  for (const y of t) {
    const x = Math.hypot(y.x - n.x, y.y - n.y);
    x < f && ((f = x), (p = y));
  }
  const b = xa(
      (1 - xa(d, 0, 1)) * 0.45 + xa(p?.energy ?? 0, 0, 1) * 0.35 + (1 - xa(f / 220, 0, 1)) * 0.2,
      0,
      1
    ),
    g = xa(r * 0.45 + xa(Math.hypot(n.vx, n.vy) / 12, 0, 1) * 0.3 + a * 0.25, 0, 1);
  return {
    statusLine: i,
    nodeEnergyByLabel: s,
    layoutSpread: d,
    nearestNode: p,
    nearestNodeDist: f,
    coherence: b,
    tensionField: g
  };
}
const up = (e, t, n) => Math.min(n, Math.max(t, Number.isFinite(e) ? e : t)),
  G8 = (e, t) => [e, t].sort().join("::");
function MRe(e, t = 6) {
  const n = new Map(e.ball.activeRelations.map((r) => [G8(r.nodeAId, r.nodeBId), r]));
  return e.auraOverlaps
    .map((r) => {
      const a = n.get(G8(r.nodeAId, r.nodeBId)),
        o = up(a?.tension ?? r.interference * 0.68 + r.overlap * 0.22, 0, 1),
        i = up(a?.crossModAmount ?? r.interference * 0.72 + r.sparkle * 0.16, 0, 1);
      return {
        nodeAId: r.nodeAId,
        nodeBId: r.nodeBId,
        nodeALabel: r.nodeALabel,
        nodeBLabel: r.nodeBLabel,
        presetA: r.presetA,
        presetB: r.presetB,
        familyA: r.familyA,
        familyB: r.familyB,
        ratioA: up(eS(r.nodeALabel) ?? 1, 0.25, 6),
        ratioB: up(eS(r.nodeBLabel) ?? 1, 0.25, 6),
        overlap: up(r.overlap, 0, 1),
        interference: up(r.interference, 0, 1),
        sparkle: up(r.sparkle, 0, 1),
        relationTension: o,
        crossModAmount: i,
        distance: Math.max(0, r.distance)
      };
    })
    .sort(
      (r, a) =>
        a.interference * 0.52 +
        a.overlap * 0.26 +
        a.relationTension * 0.18 +
        a.sparkle * 0.04 -
        (r.interference * 0.52 + r.overlap * 0.26 + r.relationTension * 0.18 + r.sparkle * 0.04)
    )
    .slice(0, Math.max(0, Math.floor(t)));
}
function wRe(e) {
  const {
      cursor: t,
      params: n,
      width: r,
      height: a,
      maxEnergy: o,
      dominantFreq: i,
      activeNode: s,
      metrics: l,
      previousConstellation: c,
      constellationSignature: d,
      spatialFieldProbe: p,
      nodalRelationLayer: f
    } = e,
    { tension: b, slimLayers: g, rawReality: y } = n,
    {
      nodeEnergyByLabel: x,
      layoutSpread: A,
      nearestNode: M,
      nearestNodeDist: v,
      coherence: w,
      tensionField: R
    } = l,
    k =
      d.ratios.reduce((q, K, Y) => {
        const J = c.ratios[Y] ?? K;
        return q + Math.abs(K - J) / Math.max(0.001, J);
      }, 0) / Math.max(1, d.ratios.length),
    I = Math.hypot(d.centroidX - c.centroidX, d.centroidY - c.centroidY),
    E = xa(
      k * 0.65 +
        Math.abs(d.tension - c.tension) * 0.55 +
        Math.abs(d.brightness - c.brightness) * 0.45 +
        I * 0.4,
      0,
      1.25
    ),
    F = xa(c.flux * 0.82 + E * 0.52, 0, 1),
    L = xa(d.tension * 0.68 + R * 0.32, 0, 1),
    B = xa(d.brightness * 0.72 + o * 0.14 + w * 0.14, 0, 1),
    O = pRe({ legacyTension: L, legacyBrightness: B, legacyFlux: F, probe: p }),
    T = M?.residentId ?? M?.label ?? null,
    _ = T ? (p.nodeConfigs.find((q) => q.id === T) ?? null) : null,
    G = _
      ? xa(
          p.ball.nearestNodeWeight * 0.62 +
            (1 - xa(v / Math.max(48, _.config.modules[0]?.radius ?? 150), 0, 1)) * 0.28 +
            _.energy * 0.1,
          0,
          1
        )
      : 0,
    j = MRe(p, 6),
    N = j[0] ?? null,
    W = O.constellationFlux,
    V = O.constellationTension,
    U = O.constellationBrightness;
  return {
    constellationState: { ...d, tension: V, brightness: U, flux: W },
    snapshot: {
      tension: b,
      slimLayers: g,
      rawReality: y,
      maxEnergy: o,
      dominantFreq: i,
      activeNodeLabel: s?.label ?? null,
      activeNodeId: s?.residentId ?? s?.label ?? null,
      activeNodeFreq: s?.freq ?? 0,
      cursorNormalizedX: xa(t.x / r, 0, 1),
      cursorNormalizedY: xa(t.y / a, 0, 1),
      myceliumBallSpeed: Math.hypot(t.vx, t.vy),
      nodeEnergyByLabel: x,
      layoutSpread: xa(A, 0, 1),
      nearestNodeLabel: M?.label ?? null,
      nearestNodeId: M?.residentId ?? M?.label ?? null,
      nearestNodeFreq: M?.freq ?? 0,
      nearestNodeEnergy: xa(M?.energy ?? 0, 0, 1),
      ballToNearestNodeNormDist: xa(v / 220, 0, 1),
      coherence: w,
      tensionField: R,
      constellationRatios: d.ratios,
      constellationTension: V,
      constellationFlux: W,
      constellationBrightness: U,
      constellationCentroidX: d.centroidX,
      constellationCentroidY: d.centroidY,
      myzelRelationTension: p.ball.relationTension,
      myzelVoidPressure: p.ball.voidPressure,
      myzelLocalRoughness: p.ball.localRoughness,
      myzelLocalBrightness: p.ball.localBrightness,
      myzelLocalBody: p.ball.localBody,
      myzelLocalFormant: p.ball.localFormantShift,
      myzelSpatialWavefolder: p.ball.spatialEffectMix.wavefolderAmount,
      myzelSpatialFormant: p.ball.spatialEffectMix.formantAmount,
      myzelSpatialShimmer: p.ball.spatialEffectMix.shimmerAmount,
      myzelSpatialBitcrusher: p.ball.spatialEffectMix.bitcrusherAmount,
      myzelSpatialSub: p.ball.spatialEffectMix.subAmount,
      myzelSpatialResonator: p.ball.spatialEffectMix.resonatorAmount,
      myzelSpatialGrainBlur: p.ball.spatialEffectMix.grainBlurAmount,
      myzelSpatialDrive: p.ball.spatialEffectMix.driveAmount,
      myzelSpatialChorus: p.ball.spatialEffectMix.chorusAmount,
      myzelSpatialSpectralTilt: p.ball.spatialEffectMix.spectralTilt,
      myzelSpatialQ: p.ball.spatialEffectMix.q,
      myzelClusterMass: p.gestalt.clusterMass,
      myzelGestaltAsymmetry: p.gestalt.asymmetry,
      myzelGestaltLinearity: p.gestalt.linearity,
      myzelPaletteGlassAir: p.gestalt.paletteWeights.glassAir,
      myzelPaletteMetalCluster: p.gestalt.paletteWeights.metalCluster,
      myzelPaletteReedFormant: p.gestalt.paletteWeights.reedFormant,
      myzelPaletteUnstableNoise: p.gestalt.paletteWeights.unstableNoise,
      myzelPaletteWarmChoir: p.gestalt.paletteWeights.warmChoir,
      myzelNearestPresetId: _?.config.presetId ?? null,
      myzelNearestPresetLabel: _?.config.presetLabel ?? null,
      myzelNearestPrimaryFamily: _?.config.modules[0]?.family ?? null,
      myzelNearestAuraStrength: G,
      myzelNearestAuraRadius: _?.config.auraRadius ?? 0,
      myzelNearestModuleTypes: _?.config.modules.map((q) => q.type) ?? [],
      myzelNearestIsCustomResident: !!_?.isCustomResident,
      myzelAudioNodes: p.nodeConfigs,
      myzelAudioWidth: r,
      myzelAudioHeight: a,
      myzelTopologicalRelations: j,
      nodalRelationLayer: f,
      myzelTopologicalRelationCount: j.length,
      myzelPrimaryRelationInterference: N?.interference ?? 0,
      myzelPrimaryRelationSparkle: N?.sparkle ?? 0,
      myzelPrimaryRelationRatioA: N?.ratioA ?? 1,
      myzelPrimaryRelationRatioB: N?.ratioB ?? 1
    }
  };
}
function RRe(e) {
  const {
    ctx: t,
    nodes: n,
    cursor: r,
    width: a,
    height: o,
    spatialFieldProbe: i,
    selectedResidentId: s
  } = e;
  const now = typeof performance !== "undefined" ? performance.now() : Date.now(),
    tSec = now * 0.001,
    cHsla =
      typeof __xenCosmosHsla === "function"
        ? __xenCosmosHsla
        : (h, S, L, A) => `hsla(${h},${S}%,${L}%,${A})`,
    vis = typeof __myzelCosmosView !== "undefined" ? __myzelCosmosView?.cosmos?.visual : null,
    gCx = (vis?.centroidX ?? i.gestalt?.centroidX ?? 0.5) * a,
    gCy = (vis?.centroidY ?? i.gestalt?.centroidY ?? 0.5) * o,
    pHue = vis?.primaryHue ?? Math.round(210 + (i.gestalt?.asymmetry ?? 0) * 75),
    sHue = vis?.secondaryHue ?? (pHue + 52) % 360,
    aHue = vis?.accentHue ?? (pHue + 145) % 360;
  ((t.fillStyle = "#06060b"), t.fillRect(0, 0, a, o));
  const bgGrad = t.createRadialGradient(gCx, gCy, 12, gCx, gCy, Math.max(a, o) * 0.72);
  (bgGrad.addColorStop(0, cHsla(pHue, 76, 42, 0.095 + i.ball.relationTension * 0.045)),
    bgGrad.addColorStop(0.45, cHsla(sHue, 68, 26, 0.042)),
    bgGrad.addColorStop(1, "rgba(5,5,10,0)"),
    (t.fillStyle = bgGrad),
    t.fillRect(0, 0, a, o));
  (t.save(), (t.strokeStyle = cHsla(pHue, 55, 60, 0.032)), (t.lineWidth = 0.75));
  for (let ring = 1; ring <= 3; ring += 1) {
    (t.beginPath(),
      t.arc(gCx, gCy, ring * 95 + (i.gestalt?.averageDistance ?? 120) * 0.22, 0, Math.PI * 2),
      t.stroke());
  }
  t.restore();
  __NodalBallGrid.draw(t, a, o);
  __NodalBallPaint.draw(t, r, a, o, i);
  const l = new Map(i.nodeConfigs.map((d) => [d.id, d]));
  (i.nodeConfigs.forEach((d, idx) => {
    const p = p0(d.config.presetId),
      f = Math.max(36, Math.min(195, d.config.auraRadius)),
      en = Math.max(0, Math.min(1, d.energy)),
      ag = t.createRadialGradient(d.x, d.y, 3, d.x, d.y, f);
    (ag.addColorStop(0, cHsla(p, 88, 64, 0.075 + en * 0.16)),
      ag.addColorStop(0.52, cHsla((p + 22) % 360, 78, 52, 0.028 + en * 0.065)),
      ag.addColorStop(1, "rgba(0,0,0,0)"),
      t.beginPath(),
      t.arc(d.x, d.y, f, 0, Math.PI * 2),
      (t.fillStyle = ag),
      t.fill(),
      t.save(),
      (t.strokeStyle = cHsla(p, 82, 66, 0.075 + en * 0.15)),
      (t.lineWidth = 0.8 + en * 0.6),
      t.setLineDash([4, 8]),
      (t.lineDashOffset = -(tSec * 10 * (idx % 2 ? 1 : -1)) % 24),
      t.beginPath(),
      t.arc(d.x, d.y, f, 0, Math.PI * 2),
      t.stroke(),
      t.restore());
    if (en > 0.03) {
      const wavePhase = (tSec * (0.65 + en * 0.6) + idx * 0.19) % 1,
        waveR = 8 + (f - 10) * wavePhase;
      (t.beginPath(),
        t.arc(d.x, d.y, waveR, 0, Math.PI * 2),
        (t.strokeStyle = cHsla(p, 90, 74, (1 - wavePhase) * (0.12 + en * 0.24))),
        (t.lineWidth = 1 + en * 1.1),
        t.stroke());
    }
  }),
    (t.strokeStyle = cHsla(pHue, 45, 75, 0.038)),
    (t.lineWidth = 0.9),
    n.forEach((d, p) => {
      n.slice(p + 1).forEach((f) => {
        const dist = Math.hypot(d.x - f.x, d.y - f.y);
        dist < 210 && (t.beginPath(), t.moveTo(d.x, d.y), t.lineTo(f.x, f.y), t.stroke());
      });
    }),
    myzelGDrawCosmos(t),
    i.ball.activeRelations.forEach((d) => {
      const p = l.get(d.nodeAId),
        f = l.get(d.nodeBId);
      if (!p || !f) return;
      const b = p0(d.presetA),
        g = p0(d.presetB),
        dh = ((g - b + 540) % 360) - 180,
        y = (b + dh * 0.5 + 360) % 360,
        x = Math.min(0.84, 0.14 + d.tension * 0.72),
        mx = (p.x + f.x) * 0.5,
        my = (p.y + f.y) * 0.5,
        pull = 0.18 + d.tension * 0.24,
        cx = mx + (r.x - mx) * pull,
        cy = my + (r.y - my) * pull;
      (t.save(),
        (t.lineCap = "round"),
        (t.strokeStyle = cHsla(y, 88, 62, x * 0.36)),
        (t.lineWidth = 3.2 + d.tension * 6.5),
        t.beginPath(),
        t.moveTo(p.x, p.y),
        t.quadraticCurveTo(cx, cy, f.x, f.y),
        t.stroke(),
        (t.strokeStyle = cHsla(y, 94, 76, x)),
        (t.lineWidth = 1 + d.tension * 2.4),
        t.beginPath(),
        t.moveTo(p.x, p.y),
        t.quadraticCurveTo(cx, cy, f.x, f.y),
        t.stroke());
      const kx = 0.25 * p.x + 0.5 * cx + 0.25 * f.x,
        ky = 0.25 * p.y + 0.5 * cy + 0.25 * f.y;
      ((t.fillStyle = cHsla((y + 28) % 360, 92, 84, Math.min(0.88, 0.24 + d.tension * 0.64))),
        t.beginPath(),
        t.arc(kx, ky, 1.8 + d.tension * 2.8, 0, Math.PI * 2),
        t.fill(),
        t.restore());
    }),
    n.forEach((d, idx) => {
      const p = !!d.residentMuted,
        A = l.get(d.residentId ?? d.label),
        M = A ? p0(A.config.presetId) : d.isCustomResident ? 42 : pHue,
        en = Math.max(0, Math.min(1, d.energy)),
        coreR = 5.2 + en * 11,
        haloR = 13 + en * 28,
        ballDist = Math.hypot(d.x - r.x, d.y - r.y),
        auraR = A ? Math.max(36, Math.min(195, A.config.auraRadius)) : 130;
      if (!p && ballDist < auraR) {
        const tether = Math.max(0, 1 - ballDist / auraR);
        (t.save(),
          (t.strokeStyle = cHsla(M, 88, 72, tether * (0.16 + en * 0.28))),
          (t.lineWidth = 0.8 + tether * 1.4),
          t.setLineDash([2, 5]),
          t.beginPath(),
          t.moveTo(r.x, r.y),
          t.lineTo(d.x, d.y),
          t.stroke(),
          t.restore());
      }
      const ng = t.createRadialGradient(d.x, d.y, 1, d.x, d.y, haloR);
      (ng.addColorStop(0, cHsla(M, 92, 74, p ? 0.14 : 0.38 + en * 0.45)),
        ng.addColorStop(0.5, cHsla(M, 84, 58, p ? 0.05 : 0.14 + en * 0.22)),
        ng.addColorStop(1, "rgba(0,0,0,0)"),
        t.beginPath(),
        t.arc(d.x, d.y, haloR, 0, Math.PI * 2),
        (t.fillStyle = ng),
        t.fill());
      if (!p && (en > 0.02 || (s && (d.residentId ?? d.label) === s))) {
        const spike = 8 + en * 20,
          rot = idx * 0.35 + tSec * 0.35;
        (t.save(),
          t.translate(d.x, d.y),
          t.rotate(rot),
          (t.strokeStyle = cHsla(M, 90, 82, 0.22 + en * 0.48)),
          (t.lineWidth = 1),
          t.beginPath(),
          t.moveTo(-spike, 0),
          t.lineTo(spike, 0),
          t.moveTo(0, -spike * 0.75),
          t.lineTo(0, spike * 0.75),
          t.stroke(),
          t.restore());
      }
      (t.beginPath(),
        t.arc(d.x, d.y, coreR, 0, Math.PI * 2),
        (t.fillStyle = "#090912"),
        t.fill(),
        (t.strokeStyle = p ? "rgba(160,160,175,0.28)" : cHsla(M, 90, 70, 0.68 + en * 0.3)),
        (t.lineWidth = 1.7 + en * 0.8),
        t.stroke(),
        t.beginPath(),
        t.arc(d.x, d.y, Math.max(2.1, coreR * 0.46), 0, Math.PI * 2),
        (t.fillStyle = p ? "rgba(190,190,205,0.35)" : cHsla(M, 75, 88, 0.82 + en * 0.18)),
        t.fill(),
        s &&
          (d.residentId ?? d.label) === s &&
          (t.save(),
          (t.strokeStyle = p ? "rgba(200,200,210,0.45)" : cHsla(aHue, 92, 82, 0.85)),
          (t.lineWidth = 1.6),
          t.beginPath(),
          t.arc(d.x, d.y, coreR + 5.5, 0, Math.PI * 2),
          t.stroke(),
          t.setLineDash([3, 4]),
          t.beginPath(),
          t.arc(d.x, d.y, coreR + 9.5, 0, Math.PI * 2),
          t.stroke(),
          t.restore()));
      const lx = d.x + coreR + 7,
        ly = d.y - 12,
        effText = A ? A.config.effectLabel : d.isCustomResident ? "Custom" : "";
      (t.save(), (t.font = "600 10px monospace"));
      const w1 = t.measureText(d.label).width,
        w2 = effText ? t.measureText(effText).width * 0.9 : 0,
        bw = Math.max(w1, w2) + 10,
        bh = effText ? 23 : 14;
      ((t.fillStyle = p ? "rgba(10,10,16,0.45)" : "rgba(8,8,15,0.72)"),
        (t.strokeStyle = p ? "rgba(140,140,155,0.18)" : cHsla(M, 75, 62, 0.28 + en * 0.28)),
        (t.lineWidth = 0.8),
        t.beginPath(),
        t.roundRect ? t.roundRect(lx - 4, ly - 9, bw, bh, 4) : t.rect(lx - 4, ly - 9, bw, bh),
        t.fill(),
        t.stroke(),
        (t.fillStyle = p ? "rgba(210,210,220,0.42)" : "rgba(248,246,255,0.92)"),
        t.fillText(d.label, lx + 1, ly + 1),
        effText &&
          ((t.fillStyle = p ? "rgba(195,195,210,0.3)" : cHsla(M, 90, 76, 0.82)),
          (t.font = "9px monospace"),
          t.fillText(effText, lx + 1, ly + 11)),
        t.restore());
    }));
  const c = 15 + i.ball.voidPressure * 28 + i.ball.relationTension * 24,
    bgBall = t.createRadialGradient(r.x, r.y, 2, r.x, r.y, c);
  (bgBall.addColorStop(0, cHsla(aHue, 88, 78, 0.18 + i.ball.relationTension * 0.24)),
    bgBall.addColorStop(0.55, cHsla(pHue, 82, 64, 0.06 + i.ball.voidPressure * 0.14)),
    bgBall.addColorStop(1, "rgba(0,0,0,0)"),
    t.beginPath(),
    t.arc(r.x, r.y, c, 0, Math.PI * 2),
    (t.fillStyle = bgBall),
    t.fill(),
    t.save(),
    (t.strokeStyle = cHsla(pHue, 85, 76, 0.22 + i.ball.voidPressure * 0.24)),
    (t.lineWidth = 1.1));
  const bAng = tSec * 1.8;
  (t.beginPath(),
    t.arc(r.x, r.y, c, bAng, bAng + 1.9),
    t.stroke(),
    t.beginPath(),
    t.arc(r.x, r.y, c, bAng + Math.PI, bAng + Math.PI + 1.9),
    t.stroke(),
    (t.strokeStyle = cHsla(aHue, 90, 80, 0.28 + i.ball.relationTension * 0.32)),
    t.beginPath(),
    t.arc(r.x, r.y, c * 0.64, -bAng * 1.3, -bAng * 1.3 + 2.2),
    t.stroke(),
    t.restore());
  const vLen = Math.hypot(r.vx, r.vy);
  if (vLen > 0.15) {
    const tx = r.x - r.vx * 7.5,
      ty = r.y - r.vy * 7.5,
      tg = t.createLinearGradient(r.x, r.y, tx, ty);
    (tg.addColorStop(0, "rgba(255,245,252,0.75)"),
      tg.addColorStop(1, "rgba(255,230,245,0)"),
      t.save(),
      (t.strokeStyle = tg),
      (t.lineWidth = 2.6),
      (t.lineCap = "round"),
      t.beginPath(),
      t.moveTo(r.x, r.y),
      t.lineTo(tx, ty),
      t.stroke(),
      t.restore());
  }
  (t.beginPath(),
    t.arc(r.x, r.y, 6.2, 0, Math.PI * 2),
    (t.fillStyle = cHsla(aHue, 90, 82, 0.42)),
    t.fill(),
    t.beginPath(),
    t.arc(r.x, r.y, 4.2, 0, Math.PI * 2),
    (t.fillStyle = "#fff8fc"),
    t.fill());
}
function CRe(e) {
  const {
      nodes: t,
      cursor: n,
      params: r,
      baseFreq: a,
      width: o,
      height: i,
      targetGameHeight: s,
      previousConstellation: l
    } = e,
    { tension: c } = r,
    {
      maxEnergy: d,
      dominantFreq: p,
      activeNode: f
    } = Ywe({ nodes: t, cursor: n, params: r, baseFreq: a, width: o, height: i }),
    b = xRe({ nodes: t, cursor: n, tension: c, maxEnergy: d, activeNode: f }),
    g = Jwe(t, o, i),
    y = yRe({ nodes: t, ball: n, width: o, height: i }),
    x = ARe({ nodes: t, width: o, height: i, rootPoint: { x: o * 0.5, y: i * 0.82 } }),
    A = wRe({
      cursor: n,
      params: r,
      width: o,
      height: i,
      maxEnergy: d,
      dominantFreq: p,
      activeNode: f,
      metrics: b,
      previousConstellation: l,
      constellationSignature: g,
      spatialFieldProbe: y,
      nodalRelationLayer: x
    });
  return {
    statusLine: b.statusLine,
    cursorYForGame: (n.y / i) * s,
    spatialFieldProbe: y,
    constellationState: A.constellationState,
    snapshot: A.snapshot
  };
}
const H8 = (e, t, n) => Math.min(n, Math.max(t, e));
function kRe(e, t, n, r, a) {
  const o = r / Math.max(1, t),
    i = a / Math.max(1, n);
  return { x: H8(e.x * o, 0, r), y: H8(e.y * i, 0, a) };
}
const PRe = (e, t, n) => Math.min(n, Math.max(t, e));
function AM(e, t, n, r = 0) {
  const a = Math.min(t, n) - r,
    o = Math.max(t, n) + r;
  return e >= a && e <= o;
}
function xM(e, t, n) {
  const r = n - t;
  return Math.abs(r) < 1e-4 ? 1 : PRe((e - t) / r, 0, 1);
}
function C9(e, t) {
  let n = e - t;
  for (; n > Math.PI;) n -= Math.PI * 2;
  for (; n < -Math.PI;) n += Math.PI * 2;
  return n;
}
function k9(e) {
  return e === "right" ? 0 : e === "up" ? -Math.PI / 2 : e === "left" ? Math.PI : Math.PI / 2;
}
const uy = (e, t, n) => Math.min(n, Math.max(t, e)),
  j1 = new WeakMap(),
  V8 = 8;
function IRe(e) {
  const {
    active: t,
    config: n,
    nodes: r,
    oscillatorBall: a,
    sourceWidth: o,
    sourceHeight: i,
    targetWidth: s,
    targetHeight: l
  } = e;
  if (
    (r.forEach((d) => {
      d.energy = Math.max(0, (d.energy ?? 0) * 0.965 - 0.0035);
    }),
    !t)
  )
    return { active: !1, residents: [], nodeCount: r.length, mappedCount: 0 };
  const c = [];
  return (
    r.forEach((d) => {
      if (d.residentMuted) return;
      const p = kRe(d, o, i, s, l);
      c.push({ node: d, x: p.x, y: p.y, id: d.residentId ?? d.label });
    }),
    n.residentBallCoupling.oscillatorBall &&
      a &&
      c.forEach((d) => {
        const p = a.x - d.x,
          f = a.y - d.y,
          b = Math.hypot(p, f),
          g = uy(1 - b / 92, 0, 1);
        g <= 0.04 || (d.node.energy = Math.max(d.node.energy, 0.12 + g * 0.8));
      }),
    { active: !0, residents: c, nodeCount: r.length, mappedCount: c.length }
  );
}
function ERe(e) {
  const {
    frame: t,
    active: n,
    config: r,
    ripples: a,
    sectorPulses: o,
    nowMs: i,
    targetFreq: s
  } = e;
  if (!n || !t.active || !r.residentWaveExcitation.sonarWaves) return [];
  if (t.residents.length === 0 || (a.length === 0 && o.length === 0)) return [];
  const l = [];
  return (
    t.residents.forEach((c) => {
      const d = c.node,
        p = j1.get(d) ?? -1 / 0;
      for (const f of a) {
        const b = c.x - f.x,
          g = c.y - f.y,
          y = Math.hypot(b, g),
          x = f.prevRadius ?? Math.max(0, f.radius - 6);
        if (!AM(y, x, f.radius, V8) || i - p < 120) continue;
        const A = xM(y, x, f.radius),
          M = f.maxRadius > 0 ? (x + (f.radius - x) * A) / f.maxRadius : 0,
          v = J3(M, f.decay);
        (j1.set(d, i),
          (d.energy = Math.max(d.energy, 0.24 + v * 0.7)),
          l.push({
            targetKind: "resident",
            sourceKind: "ripple",
            targetId: c.id,
            freq: uy(s * Math.max(0.125, d.freq / Math.max(1, s)), 80, 2400),
            amp: uy(0.05 + v * 0.17, 0.04, 0.24),
            x: c.x,
            y: c.y,
            waveGain: v,
            occurredAtMs: i - (1 - A) * 16,
            soundSelectionId: d.isCustomResident ? d.customResidentSound : void 0,
            elasticPitchEnabled: d.isCustomResident
              ? !!d.customResidentElasticPitch
              : !!r.residentElasticPitch
          }));
        return;
      }
      for (const f of o) {
        const b = j1.get(d) ?? -1 / 0;
        if (i - b < 110) break;
        const g = c.x - f.x,
          y = c.y - f.y,
          x = Math.hypot(g, y),
          A = f.prevRadius ?? Math.max(0, f.radius - 6);
        if (!AM(x, A, f.radius, V8)) continue;
        const M = k9(f.direction),
          v = Math.PI / 4,
          w = Math.atan2(y, g),
          R = C9(w, M);
        if (Math.abs(R) > v) continue;
        const k = xM(x, A, f.radius),
          I = f.maxRadius > 0 ? (A + (f.radius - A) * k) / f.maxRadius : 0,
          E = J3(I, f.decay);
        (j1.set(d, i),
          (d.energy = Math.max(d.energy, 0.24 + E * 0.78)),
          l.push({
            targetKind: "resident",
            sourceKind: "sector",
            targetId: c.id,
            freq: uy(s * Math.max(0.125, d.freq / Math.max(1, s)), 80, 2400),
            amp: uy((0.06 + 0.15 * (1 - Math.abs(R) / v)) * Math.max(0.4, E), 0.04, 0.23),
            x: c.x,
            y: c.y,
            waveGain: E,
            occurredAtMs: i - (1 - k) * 16,
            soundSelectionId: d.isCustomResident ? d.customResidentSound : void 0,
            elasticPitchEnabled: d.isCustomResident
              ? !!d.customResidentElasticPitch
              : !!r.residentElasticPitch
          }));
        break;
      }
    }),
    l
  );
}
function FRe(e) {
  return CRe(e);
}
function TRe(e) {
  RRe(e);
}
function LRe(e) {
  return IRe(e);
}
function BRe(e) {
  return ERe(e);
}
function DRe(e) {
  const {
      myzelEnabled: t,
      room: n,
      tParams: r,
      bassRootMode: a,
      selectedResidentId: o,
      topologyCanvasRef: i,
      topologyDragRef: s,
      topologyRefs: l,
      myceliumSnapshotRef: c,
      constellationStateRef: d,
      topologyLoopErrorRef: p,
      topologyLastStatusRef: f,
      myzelPrimedYRef: b,
      setSystemState: g,
      resetMyzelTopologyNodes: y,
      primeMyzelFromY: x
    } = e,
    A = P.useRef(o);
  return (
    (A.current = o),
    P.useEffect(() => {
      if (!t) return;
      const M = 220;
      ((p.current = null),
        l.current.nodes.length || y(),
        (l.current.cursor =
          l.current.cursor.x || l.current.cursor.y
            ? l.current.cursor
            : { x: mu / 2, y: tc / 2, vx: 0, vy: 0 }));
      const v = (I) => {
        f.current !== I && ((f.current = I), g(I));
      };
      let w = 0,
        R = !0;
      const k = () => {
        try {
          const I = l.current,
            E = FRe({
              nodes: I.nodes,
              cursor: I.cursor,
              params: r,
              baseFreq: M,
              width: mu,
              height: tc,
              targetGameHeight: ir,
              previousConstellation: d.current
            });
          ((d.current = E.constellationState),
            (c.current = E.snapshot),
            v(E.statusLine),
            t &&
              a === "auto" &&
              (n === "TOPOLOGY" || b.current === null) &&
              x(E.cursorYForGame, "topology"));
          const L = (n === "TOPOLOGY" ? i.current : null)?.getContext("2d") ?? null;
          L &&
            TRe({
              ctx: L,
              nodes: I.nodes,
              cursor: I.cursor,
              width: mu,
              height: tc,
              spatialFieldProbe: E.spatialFieldProbe,
              selectedResidentId: A.current
            });
        } catch (I) {
          const E = I instanceof Error ? I.message : String(I);
          ((p.current = E),
            console.error("[xensonar][topology-loop]", I),
            v(`Mycelium error: ${E}`));
        } finally {
          R && (w = requestAnimationFrame(k));
        }
      };
      return (
        (w = requestAnimationFrame(k)),
        () => {
          ((R = !1),
            (s.current = { nodeIndex: null, offsetX: 0, offsetY: 0 }),
            cancelAnimationFrame(w));
        }
      );
    }, [t, r, n, a]),
    {
      myzelTopologyRuntimeLoopBoundaryExtractedFromAppTsx: !0,
      ownsTopologyRafOnly: !0,
      preservesSnapshotAndCanvasContracts: !0,
      noUiChangedByBoundary: !0,
      noAudioPolicyChangedByBoundary: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
} // P3: exact preparation keys; snapshots and control objects may mutate in place.
// These models also serve other layers, so an OFF Body does not freeze them.
const __xenRoom3SnapshotKeys = [
  "constellationTension",
  "tensionField",
  "constellationFlux",
  "constellationBrightness",
  "coherence",
  "myceliumBallSpeed",
  "layoutSpread",
  "nearestNodeEnergy",
  "constellationCentroidX",
  "constellationCentroidY"
];
const __xenRoom3ControlKeys = ["roughness", "air", "coupling", "material", "resonance"];
function __xenPrepareRoom3Body(cache, snapshot, gate, controls, root, preset) {
  const ratios = snapshot.constellationRatios;
  let changed =
    !cache.modal ||
    !Object.is(cache.gate, gate) ||
    !Object.is(cache.root, root) ||
    cache.preset !== preset ||
    cache.ratioLength !== (ratios?.length ?? 0);
  let index = 0;
  for (const key of __xenRoom3SnapshotKeys) {
    const value = snapshot[key];
    if (!Object.is(cache.values[index], value)) changed = true;
    cache.values[index++] = value;
  }
  for (const key of __xenRoom3ControlKeys) {
    const value = controls[key];
    if (!Object.is(cache.values[index], value)) changed = true;
    cache.values[index++] = value;
  }
  for (let i = 0; i < 3; i++) {
    const value = ratios?.[i];
    if (!Object.is(cache.values[index], value)) changed = true;
    cache.values[index++] = value;
  }
  if (changed) {
    cache.gate = gate;
    cache.root = root;
    cache.preset = preset;
    cache.ratioLength = ratios?.length ?? 0;
    cache.field = RH(snapshot, gate, controls);
    cache.timbre = dH(snapshot, cache.field, controls);
    cache.modal = PH(snapshot, root, cache.timbre, cache.field, preset);
  }
  return cache;
}
function NRe(e) {
  const {
    audioCtx: t,
    nexusActive: n,
    nexusRefs: r,
    myzelEnabled: a,
    nParamsUI: o,
    myceliumSnapshotRef: i,
    myzelGateRef: s,
    room3BodyControlsRef: l,
    myzelInterpreterMixRef: c,
    myzelPrimedYRef: d,
    room3ModFieldRef: p,
    room3TimbreStateRef: f,
    room3ModalStateRef: b,
    room3BodyEnabledRef: g,
    myzelTopologyModeRef: y,
    room3BodyCurveRef: x,
    getLiveMasterBus: A
  } = e;
  return (
    P.useEffect(() => {
      if (!t || !n || !a) return;
      const M = r.current,
        v = t,
        bodyActive = e.room3BodyEnabled !== false && e.myzelTopologyMode !== "installation";
      if (bodyActive && !M.noiseBuffer) {
        const k = v.sampleRate,
          I = v.createBuffer(1, k, v.sampleRate),
          E = I.getChannelData(0);
        for (let F = 0; F < k; F += 1) E[F] = Math.random() * 2 - 1;
        M.noiseBuffer = I;
      }
      if (bodyActive && !M.room3BodyMaster) {
        x.current.pre = x.current.post = -1;
        const k = v.createBufferSource(),
          I = v.createGain(),
          E = v.createOscillator(),
          F = v.createGain(),
          L = v.createGain(),
          B = v.createGain(),
          O = v.createWaveShaper(),
          T = v.createGain(),
          _ = v.createBiquadFilter(),
          G = v.createBiquadFilter(),
          j = v.createWaveShaper(),
          N = v.createGain(),
          W = [],
          V = [];
        ((k.buffer = M.noiseBuffer),
          (k.loop = !0),
          (I.gain.value = 1e-4),
          (E.type = "square"),
          (E.frequency.value = 220),
          (F.gain.value = 1e-4),
          (L.gain.value = 1e-4),
          (B.gain.value = 1),
          (O.curve = Tx(0.18)),
          (O.oversample = globalThis.__xenOS?.(O, "4x") ?? "4x"),
          (_.type = "highpass"),
          (_.frequency.value = 120),
          (G.type = "lowpass"),
          (G.frequency.value = 4200),
          (j.curve = RP(0.18)),
          (j.oversample = globalThis.__xenOS?.(j, "4x") ?? "4x"),
          (N.gain.value = 1e-4),
          k.connect(I),
          E.connect(F),
          I.connect(L),
          F.connect(L),
          L.connect(B),
          B.connect(O));
        for (let U = 0; U < 4; U += 1) {
          const H = v.createBiquadFilter(),
            q = v.createGain();
          ((H.type = "bandpass"),
            (H.frequency.value = 220 * (1.2 + U * 0.44)),
            (H.Q.value = 3.5 + U),
            (q.gain.value = 1e-4),
            O.connect(H),
            H.connect(q),
            q.connect(T),
            W.push(H),
            V.push(q));
        }
        (T.connect(_),
          _.connect(G),
          G.connect(j),
          j.connect(N),
          N.connect(M.droneGroupBus ?? A(v, "drone")),
          k.start(),
          E.start(),
          (M.room3BodyNoiseSource = k),
          (M.room3BodyNoiseGain = I),
          (M.room3BodyPulseOsc = E),
          (M.room3BodyPulseGain = F),
          (M.room3BodyExciterGain = L),
          (M.room3BodyPreDriveGain = B),
          (M.room3BodyPreDriveShaper = O),
          (M.room3BodyToneBus = T),
          (M.room3BodyHighpass = _),
          (M.room3BodyLowpass = G),
          (M.room3BodyPostDriveShaper = j),
          (M.room3BodyMaster = N),
          (M.room3BodyModeFilters = W),
          (M.room3BodyModeGains = V));
      }
      let w = 0,
        lastModel = null,
        lastGate = null;
      const prepared = { values: [] };
      const R = () => {
        const k = v.currentTime,
          I = i.current,
          E = a ? s.current : 0,
          F = l.current,
          L = c.current,
          B =
            o.bassRootMode === "fixed"
              ? o.bassRootHz
              : jj(d.current, r.current.cursorY, I, Qa, kx, Up, L.hybridBlend),
          C = __xenPrepareRoom3Body(prepared, I, E, F, B, o.dronePreset),
          O = C.field;
        p.current = O;
        const T = C.timbre;
        f.current = T;
        const _ = C.modal;
        b.current = _;
        if (!bodyActive) {
          w = requestAnimationFrame(R);
          return;
        }
        const G = !a || !g.current || y.current === "installation";
        if (lastModel === _ && lastGate === G) {
          w = requestAnimationFrame(R);
          return;
        }
        lastModel = _;
        lastGate = G;
        const j = G ? 1e-4 : _.masterGain,
          N = G ? 1e-4 : 0.55 + O.gateBody * 0.45;
        if (
          (M.room3BodyPulseOsc?.frequency.setTargetAtTime(_.pulseFrequency, k, 0.06),
          M.room3BodyPulseGain?.gain.setTargetAtTime(
            G ? 1e-4 : _.exciterGain * (0.72 + T.exciterHardness * 0.42),
            k,
            0.04
          ),
          M.room3BodyNoiseGain?.gain.setTargetAtTime(G ? 1e-4 : _.noiseGain, k, 0.04),
          M.room3BodyExciterGain?.gain.setTargetAtTime(N, k, 0.05),
          M.room3BodyPreDriveGain?.gain.setTargetAtTime(
            G ? 1 : 1 + _.preDriveAmount * 5.5,
            k,
            0.05
          ),
          M.room3BodyHighpass?.frequency.setTargetAtTime(_.highpassHz, k, 0.06),
          M.room3BodyLowpass?.frequency.setTargetAtTime(_.lowpassHz, k, 0.06),
          M.room3BodyMaster?.gain.setTargetAtTime(j, k, 0.08),
          M.room3BodyPreDriveShaper)
        ) {
          const W = _.preDriveAmount;
          Math.abs(W - x.current.pre) > 0.03 &&
            ((x.current.pre = W),
            (M.room3BodyPreDriveShaper.curve = Tx(W)),
            (M.room3BodyPreDriveShaper.oversample =
              globalThis.__xenOS?.(M.room3BodyPreDriveShaper, "4x") ?? "4x"));
        }
        if (M.room3BodyPostDriveShaper) {
          const W = _.postDriveAmount;
          Math.abs(W - x.current.post) > 0.03 &&
            ((x.current.post = W),
            (M.room3BodyPostDriveShaper.curve = RP(W)),
            (M.room3BodyPostDriveShaper.oversample =
              globalThis.__xenOS?.(M.room3BodyPostDriveShaper, "4x") ?? "4x"));
        }
        (M.room3BodyModeFilters.forEach((W, V) => {
          const U = _.modes[V] ?? _.modes[_.modes.length - 1];
          U && (W.frequency.setTargetAtTime(U.freq, k, 0.05), W.Q.setTargetAtTime(U.q, k, 0.06));
        }),
          M.room3BodyModeGains.forEach((W, V) => {
            const U = _.modes[V] ?? _.modes[_.modes.length - 1];
            U && W.gain.setTargetAtTime(G ? 1e-4 : U.gain, k, 0.05);
          }),
          (w = requestAnimationFrame(R)));
      };
      return (
        (w = requestAnimationFrame(R)),
        () => {
          cancelAnimationFrame(w);
          (__xenRetireMyzelNodes(
            v,
            [
              M.room3BodyNoiseSource,
              M.room3BodyNoiseGain,
              M.room3BodyPulseOsc,
              M.room3BodyPulseGain,
              M.room3BodyExciterGain,
              M.room3BodyPreDriveGain,
              M.room3BodyPreDriveShaper,
              M.room3BodyToneBus,
              M.room3BodyHighpass,
              M.room3BodyLowpass,
              M.room3BodyPostDriveShaper,
              M.room3BodyMaster,
              ...M.room3BodyModeFilters,
              ...M.room3BodyModeGains
            ],
            [M.room3BodyMaster]
          ),
            (M.room3BodyNoiseSource = null),
            (M.room3BodyNoiseGain = null),
            (M.room3BodyPulseOsc = null),
            (M.room3BodyPulseGain = null),
            (M.room3BodyExciterGain = null),
            (M.room3BodyPreDriveGain = null),
            (M.room3BodyPreDriveShaper = null),
            (M.room3BodyToneBus = null),
            (M.room3BodyHighpass = null),
            (M.room3BodyLowpass = null),
            (M.room3BodyPostDriveShaper = null),
            (M.room3BodyMaster = null),
            (M.room3BodyModeFilters = []),
            (M.room3BodyModeGains = []));
        }
      );
    }, [
      t,
      n,
      a,
      o.bassRootMode,
      o.bassRootHz,
      o.dronePreset,
      e.room3BodyEnabled,
      e.myzelTopologyMode
    ]),
    {
      room3BodyAudioRuntimeBoundaryExtractedFromAppTsx: !0,
      ownsCreationRafAndCleanupAsOneBody: !0,
      preservesBodyExciterInletSemantics: !0,
      preservesWarmGraphBypassSemantics: !0,
      noUiChangedByBoundary: !0,
      noWaveStarterOrRootFollowPolicyOwnedHere: !0
    }
  );
}
const ORe = (e, t, n) => {
  const [r, a] = P.useState([]),
    o = P.useRef({ enabled: !0, volume: 0.22, preset: "tape_halo" });
  return (
    P.useEffect(() => {
      o.current = { enabled: e, volume: t, preset: n };
    }, [e, t, n]),
    P.useEffect(() => {
      const i = () => {
        gs()
          .then(a)
          .catch((s) => hr("samples", "wave-starter-sample-list-refresh", s));
      };
      return (
        i(),
        window.addEventListener(Kd, i),
        () => {
          window.removeEventListener(Kd, i);
        }
      );
    }, []),
    { waveStarterSampleEntries: r, waveSoundRuntimeRef: o }
  );
};
