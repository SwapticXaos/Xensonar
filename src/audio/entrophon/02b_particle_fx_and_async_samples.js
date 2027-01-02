/**
 * Particle FX Preparation, Stem Cache & Async Sample Ownership
 *
 * Part 2 of the Entrophon backend (continues 02_worklet_and_voice_backend.js).
 * Implements the ML LRU stem cache, Pure Sample tone plans, P3C Particle FX snapshots, and async sample guards.
 */
const ML = __XenTs_particleTonePlanner.CurveRingCache;
const nwe = new ML(64, RP);
function rwe(e, /** @type {import('../../ts/live/particleVoice').NoiseAccent} */ t) {
  if (!e.noiseBuffer) return !1;
  const n = clampNum(t.psyBias, 0, 1);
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
    p = /** @template {AudioNode} Node @param {Node} f */ (f) => (s.push(f), f);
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
      y.frequency.setValueAtTime(clampNum(t.baseFreq * (2.8 + n * 2.1), 1100, 6200), g),
      (x.type = "bandpass"),
      x.frequency.setValueAtTime(clampNum(t.baseFreq * (4.8 + n * 3.8), 1800, 8400), g),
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
function owe(/** @type {Xen.Props<'audioCtx'>} */ e, /** @type {import('../../ts/live/particleVoice').BodyProfile} */ t, /** @type {number} */ n, /** @type {number} */ r, a) {
  if (!e.audioCtx || !e.enabled || !e.bodyEnabled || e.topologyMode === "installation") return;
  e = {
    ...e,
    destination: __XenAvalanche.route(e.audioCtx, __XenAvalanche.lane(a), e.destination)
  };
  const o = e.destination;
  if (!o) return;
  const /** @type {AudioContext} */ i = e.audioCtx,
    s = i.currentTime,
    l = clampNum(a?.bodyScale ?? 1, 0, 1.25),
    c = clampNum(r * l, 0, 1.4);
  if (c <= 0.001) return;
  if (a?.renderClass !== "particle" && __wave39Body(e, t, n, r, a) !== null) return;
  const { modal: d, controls: p } = e,
    f = 0.28 + p.coupling * 0.72,
    b = d.modes[1]?.freq ?? d.modes[0]?.freq ?? n,
    g = (A, /** @type {number} */ M, /** @type {number} */ v, /** @type {number} */ w, R) => {
      const k = /** @template {AudioNode} Node @param {Node} B */ (B) => (R.push(B), B),
        I = k(i.createBiquadFilter()),
        E = k(i.createBiquadFilter()),
        F = k(i.createBiquadFilter()),
        L = k(i.createGain());
      ((I.type = "bandpass"),
        I.frequency.setValueAtTime(foldIntoRange(M * 0.78 + b * 0.22, 70, 6200), w),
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
    y = (A, M, /** @type {number} */ v, /** @type {number} */ w, /** @type {number} */ R, /** @type {number} */ k, /** @type {string} */ I) => {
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
      v = foldIntoRange(n * A.ratio, 50, 4200);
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
                    { type: "bandpass", frequency: foldIntoRange(v * 0.78 + b * 0.22, 70, 6200), q: t.q },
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
const iwe = __XenTs_particleTonePlanner.DEFAULT_PARTICLE_SAMPLE_PROFILE_MODE;
function swe(e) {
  return __XenTs_particleTonePlanner.resolveParticleBodyVoiceBudget(e);
}
function lwe(e, t, n) {
  return __XenTs_particleTonePlanner.resolveParticleTransientIntensity(e, t, n);
}
function cwe(e, t) {
  return __XenTs_particleTonePlanner.assembleParticleRuntimeRequest(e, t, {
    getBodyProfile: (id, axes) => __XenClassicSounds.particleStrike(id, axes) ?? kH(id, axes),
    getTransientDemand: aAe
  });
}
const uwe = __XenTs_particleTonePlanner.PARTICLE_VOICE_POOL_LIVE_REPORT_KEY,
  dwe = __XenTs_particleTonePlanner.PARTICLE_STRONG_IMPACT_VOLUME_THRESHOLD,
  mwe = __XenTs_particleTonePlanner.PARTICLE_STRONG_IMPACT_VOICE_BUDGET,
  pwe = __XenTs_particleTonePlanner.PARTICLE_THINNING_SCALE_THRESHOLD,
  Ft = __XenTs_particleTonePlanner.createParticleVoicePoolLiveState();
function Tf(e) {
  return __XenTs_particleTonePlanner.roundTelemetryMetric(e);
}
function lp(e, t) {
  return __XenTs_particleTonePlanner.computeTelemetryAgeMs(e, t);
}
let /** @type {number | null} */ ik = null;
const hwe = __XenTs_particleTonePlanner.PARTICLE_VOICE_POOL_REPORT_DEBOUNCE_MS;
function wL() {
  typeof window > "u" ||
    ik !== null ||
    (ik = setTimeout(() => {
      ((ik = null), fwe());
    }, hwe));
}
function fwe() {
  const r = __XenTs_particleTonePlanner.buildParticleVoicePoolLiveReport(Ft, clockMs());
  return (typeof window < "u" && (window[uwe] = r), r);
}
function gwe(e) {
  (__XenTs_particleTonePlanner.recordParticleVoicePoolIntent(Ft, e, clockMs()), wL());
}
function sk(e) {
  (__XenTs_particleTonePlanner.recordParticleVoicePoolAdmission(Ft, e, clockMs()), wL());
}
function bwe(e) {
  (__XenTs_particleTonePlanner.recordParticleVoicePoolDispatch(Ft, e, clockMs()), wL());
}
function Swe(/** @type {string} */ e) {
  return __XenTs_particleTonePlanner.resolveParticleAdmissionPressureSource(e);
}
function vwe(e, t) {
  return __XenTs_particleTonePlanner.resolveParticleAdmissionRequest(e, t, {
    getVoiceAdmission: Ete,
    recordAdmission: sk
  });
}
function zt(e, t, n, r, a, o, i, s) {
  return __XenTs_particleTonePlanner.createScheduledToneSpec(e, t, n, r, a, o, i, s);
}
function Awe(e) {
  return __XenTs_particleTonePlanner.resolveParticleSynthTonePlan(e);
}
function __f35655StretchParticleTonePlan(plan, held) {
  return __XenTs_particleTonePlanner.stretchParticleTonePlan(plan, held);
}
const __xenPureSampleTonePlan = __XenTs_particleTonePlanner.PURE_SAMPLE_TONE_PLAN;
function xwe(e, t) {
  return __XenTs_particleTonePlanner.resolveParticleTonePlanningRequest(e, t, {
    resolveParticleSound: particleSound,
    getSynthPresetOf: synthPresetOf,
    computeGradientAxes: rZ,
    ownTones: __XenClassicSounds.particleTones
  });
}
function Mwe(e) {
  return __XenTs_particleTonePlanner.adaptScheduledTonePlayer(e);
}
function wwe(e) {
  return __XenTs_particleTonePlanner.createParticlePlaybackDispatchRuntime(e);
}
function Rwe(e) {
  return __XenTs_particleTonePlanner.ensureParticleFxRoutes(e);
}
// P3C: prepare Nodal particle FX during selection/control, not on every particle note.
const __xenP3CParticleFxCache = __XenTs_particleTonePlanner.createParticleFxSnapshotCache();
function __XenP3CParticleFXMatches(ctx, targets) {
  return __xenP3CParticleFxCache.matches(ctx, targets);
}
function __XenP3CPrepareParticleFX(e, getTargets) {
  return __xenP3CParticleFxCache.prepare(e, getTargets);
}
function Cwe(e) {
  return __XenTs_particleTonePlanner.buildParticleAuxTargets(e, aw);
}
/* TS-MOD-43a: Sample anchor resolution & async ownership fence delegated to src/ts/runtime/asyncSampleOwnership.ts */
const {
  clampSampleAnchorHz: Ry,
  foldSampleAnchorToRoot: kwe,
  resolveSampleAnchor: y9,
  isAsyncSampleOwned: __xenAsyncSampleOwned
} = __XenTs_asyncSampleOwnership;
async function Pwe(/** @type {import('../../ts/live/particleVoice').ParticleSampleHit} */ e) {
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
  let /** @type {AudioBufferSourceNode} */ f,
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
    g = /** @template {AudioNode} Node @param {Node} y */ (y) => (d.push(y), y);
  try {
    const y = e.axes ?? { brightness: 0, attackHardness: 0 },
      x = Math.max(r.currentTime + 0.002, l ?? 0);
    f = g(r.createBufferSource());
    const A = g(r.createBiquadFilter()),
      M = g(r.createBiquadFilter()),
      v = g(r.createStereoPanner()),
      w = g(r.createGain()),
      R = clampNumLo(y.brightness, 0, 1),
      k = clampNumLo(y.attackHardness, 0, 1),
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
      L = clampNumLo(0.28 + R * 0.18 - k * 0.08, 0.14, 0.5),
      B = e.profileMode ?? "current_db_v2",
      O = clampNumLo(0.75 + R * 0.2 - k * 0.12, 0.06, 0.8),
      T = n.tempoPitchLinked === !1 ? clampNumLo(n.playbackDurationSec ?? 0.8, 0.06, 0.8) : null,
      G = liveTiming
        ? liveTiming.duration
        : e.previewFullSample === true
          ? Math.max(
              0.02,
              Math.min(
                F,
                Number.isFinite(e.previewDurationSec) && /** @type {number} */ (e.previewDurationSec) > 0
                  ? /** @type {number} */ (e.previewDurationSec)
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
      j = clampNumLo(0.002 + (1 - k) * 0.005, 0.0015, 0.008),
      N = liveTiming
        ? liveTiming.tailFade
        : Math.min(
            clampNumLo(0.03 + (1 - k) * 0.05, 0.025, 0.09),
            e.previewFullSample === true ||
              __XenP36SessionSampleLength.cap("particle", e.sampleId) !== null
              ? G * 0.22
              : Infinity
          ),
      W = Math.max(2e-4, o * (0.72 + R * 0.18 + k * 0.08) * (c?.gainScale ?? 1)),
      V = clampNumLo((Math.random() * 2 - 1) * (0.14 + R * 0.18), -0.32, 0.32);
    if (!Number.isFinite(E) || E <= 0) throw new RangeError("Invalid sample playback rate");
    return (
      (f.buffer = n.buffer),
      f.playbackRate.setValueAtTime(renderRate, x),
      (f.loop = liveProfile?.pitchMode === "granular"),
      (A.type = "highpass"),
      A.frequency.setValueAtTime(clampNumLo(120 + k * 360, 80, 520), x),
      (M.type = "lowpass"),
      M.frequency.setValueAtTime(clampNumLo(1800 + R * 4200 + k * 600, 1400, 7600), x),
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
const Iwe = __XenTs_particleTonePlanner.ELASTIC_GRAIN_WINDOW_CURVE,
  Ewe = 0.12,
  Fwe = 0.025,
  Twe = 20,
  L8 = 12,
  Lwe = 8,
  Bwe = 96,
  B8 = /** @type {WeakMap<BaseAudioContext, import('../../ts/live/particleVoice').GrainClock>} */ (new WeakMap());
function Dwe(/** @type {number} */ e, /** @type {number} */ t) {
  return __XenTs_particleTonePlanner.computeElasticGrainParams(e, t);
}
function Nwe(/** @type {AudioContext} */ e) {
  const t = B8.get(e);
  if (t) return t;
  const /** @type {import('../../ts/live/particleVoice').GrainClock} */ n = { ctx: e, jobs: [], timer: null, rotation: 0, activeGrainCount: 0, nextJobOrdinal: 0 };
  return (B8.set(e, n), n);
}
function ZI(/** @type {import('../../ts/live/particleVoice').GrainClock} */ e, /** @type {import('../../ts/live/particleVoice').GrainJob} */ t, /** @type {import('../../ts/live/particleVoice').Grain} */ n) {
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
function S9(/** @type {import('../../ts/live/particleVoice').GrainClock} */ e, /** @type {import('../../ts/live/particleVoice').GrainJob} */ t) {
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
function Owe(/** @type {import('../../ts/live/particleVoice').GrainJob} */ e, /** @type {number} */ t) {
  return __XenTs_particleTonePlanner.computeElasticGrainStartSec(e, t);
}
function _we(/** @type {import('../../ts/live/particleVoice').GrainClock} */ e, /** @type {import('../../ts/live/particleVoice').GrainJob} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  if (e.activeGrainCount >= Bwe) return "capacity";
  const { ctx: a } = e,
    o = Math.max(r, a.currentTime + 0.002),
    i = t.grainCount <= 1 ? 0 : n / Math.max(1, t.grainCount - 1),
    s = Math.sin((n + 1) * 1.618 + t.latticePhase) * t.grainDurOut * t.safeRate * t.jitterRatio,
    l = clampNumLo(t.safeOffsetSec + t.srcTravel * i + s, t.safeOffsetSec, t.maxSrcStart);
  let /** @type {AudioBufferSourceNode | null} */ c = null,
    /** @type {GainNode | null} */ d = null,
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
function zwe(/** @type {import('../../ts/live/particleVoice').GrainClock} */ e) {
  e.timer !== null || e.jobs.length === 0 || (e.timer = window.setTimeout(() => v9(e), Twe));
}
function v9(/** @type {import('../../ts/live/particleVoice').GrainClock} */ e) {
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
function jwe(/** @type {Xen.SoundRequest} */ e) {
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
      ? __XenTs_particleTonePlanner.buildNormalizedElasticGrainCurve(overlap)
      : null;
  const /** @type {import('../../ts/live/particleVoice').GrainJob} */ v = {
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
async function Gwe(/** @type {import('../../ts/live/particleVoice').ResidentSampleHit} */ e) {
  const voiceEpoch = __xenVoiceEpoch(e.ctx);
  const t = Number.isFinite(e.requestedAtMs ?? NaN) ? Number(e.requestedAtMs) : MS(),
    n = await TF({ sampleId: e.sampleId, ctx: e.ctx, scheduledStartTime: e.startTime });
  if (!n?.buffer || voiceEpoch !== __xenVoiceEpoch(e.ctx) || !__xenAsyncSampleOwned(e)) return !1;
  if (!FF({ ctx: e.ctx, requestedAtMs: t, scheduledStartTime: e.startTime }).fresh)
    return (ea("resident-sample-tone", "async-sample-late-start", 1), !1);
  const r = e.acquireVoice?.();
  if (e.acquireVoice && !r) return !1;
  let /** @type {number} */ a, /** @type {import('../../ts/runtime/asyncSampleOwnership').SampleAnchorResult} */ o, i;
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
        requestedDurationSec: clampNumLo(n.playbackDurationSec ?? n.buffer.duration, 0.16, 0.72)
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
    /** @type {number | null} */ c = null,
    /** @type {AudioBufferSourceNode | null} */ source = null;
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
    f = /** @template {AudioNode} Node @param {Node} b */ (b) => (s.push(b), b);
  try {
    const b = f(e.ctx.createBiquadFilter()),
      g = f(e.ctx.createStereoPanner()),
      y = f(e.ctx.createGain());
    ((b.type = "lowpass"),
      b.frequency.setValueAtTime(2800, a),
      b.Q.setValueAtTime(0.78, a),
      g.pan.setValueAtTime(0, a),
      y.gain.setValueAtTime(1e-4, a));
    const x = liveTiming ? liveTiming.duration : clampNumLo(i.targetDurationSec, 0.12, 0.75),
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
function Hwe(e, t, /** @type {number | undefined} */ n, heldLong) {
  return __XenTs_particleTonePlanner.buildParticleToneDispatchOptions(e, t, n, heldLong);
}
function Vwe(e, t) {
  return __XenTs_particleTonePlanner.resolveParticleToneIntendedStartSec(e, t);
}
function Wwe(/** @type {Xen.Props<'transientRuntime'>} */ e, t) {
  const { synthTonePlan: n, targetDestinations: r, presetRoute: a, axes: o } = t,
    { sitarBias: i, psyBias: s } = n,
    l = (/** @type {number} */ g) => () => NF(e.transientRuntime, t.transientPlan, g, r),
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
          t.bodyProfile ?? __XenClassicSounds.particleStrike(synthPresetOf(a), o) ?? kH(synthPresetOf(a), o),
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
    const g = (/** @type {boolean} */ x) => {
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
function qwe(/** @type {Xen.Props<'transientRuntime'>} */ e, /** @type {import('../../ts/live/particleVoice').ParticleHit} */ t) {
  const nodalId = t.presetOverride ?? e.particlePreset;
  const laneGainProvider =
    typeof nodalId === "string" &&
    ((typeof __XenSynthRegistry !== "undefined" &&
      __XenSynthRegistry.getCapabilities?.(nodalId)?.gainMode === "lane-gain") ||
      nodalId.startsWith("schwebwerk:") ||
      nodalId.startsWith("holomorph:"));
  const excitationVolume =
    laneGainProvider && typeof t.excitation === "number"
      ? t.excitation * PARTICLE_REFERENCE_VOLUME
      : t.volume;
  if (
    e.ctx.state === "closed" ||
    !Number.isFinite(t.freq) ||
    t.freq <= 0 ||
    !Number.isFinite(t.volume) ||
    t.volume < 0 || !Number.isFinite(excitationVolume) || excitationVolume <= 0 ||
    (t.when !== void 0 && !Number.isFinite(t.when))
  )
    return { dispatched: !1, admitted: !1 };
  const n = t.sourceKind ?? "particle";
  gwe({ sourceKind: n, requestedVolume: t.volume, freq: t.freq });
  const nodalOwned =
    n === "particle" &&
    t.nodalIngressChecked === true &&
    typeof nodalId === "string" &&
    nodalId.startsWith("nodal:");
  const r = nodalOwned
    ? { allowed: true, volume: Math.min(1, t.volume) }
    : vwe(
        { guardState: e.guardState, recordAudioPressureCount: e.recordAudioPressureCount },
        {
          nowSec: t.when ?? e.ctx.currentTime,
          sourceKind: n,
          volume: excitationVolume,
          traceId: t.traceId
        }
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
    const pRawVel =
      laneGainProvider
        ? pVel
        : typeof t.excitation === "number" && Number.isFinite(t.excitation)
          ? Math.max(0.04, Math.min(1, t.excitation * PARTICLE_REFERENCE_VOLUME * 2.6))
          : pVel;
    const isPrev = n === "preview";
    const pGateMs =
      t.sustainExtended === true
        ? 680
        : Number.isFinite(t.previewDurationSec)
          ? Math.max(120, /** @type {number} */ (t.previewDurationSec) * 1000)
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
      rawVelocity: pRawVel,
      when: t.when,
      impact: t.impactPosition
        ? rZ(t.impactPosition.x, t.impactPosition.y, e.particleGradientX, e.particleGradientY)
        : undefined,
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
function Qwe(/** @type {Xen.Props<'audioCtx'>} */ e) {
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
        r = (l, c, d, p, f, b = 1, g = 2400, /** @type {null[]} */ y, x) => {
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
        o = (l, /** @type {number} */ c, /** @type {number} */ d, p) => {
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
              excitation: metadata?.excitation,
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
