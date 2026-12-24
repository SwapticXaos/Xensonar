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
