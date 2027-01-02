/**
 * Live Room — Entrophon & Multi-Engine Voice Control Panel
 *
 * Part of js-010-main-bundle. Connects Entrophon granular/WASM voice settings,
 * voice-budget telemetry, and live engine selection controls.
 */

const Gie = [
    1 / 1,
    16 / 15,
    9 / 8,
    6 / 5,
    5 / 4,
    4 / 3,
    45 / 32,
    3 / 2,
    8 / 5,
    5 / 3,
    9 / 5,
    15 / 8
  ],
  __entJILogRatios = Gie.map(Math.log2),
  Hie = {
    "12edo": 12,
    "17edo": 17,
    "19edo": 19,
    "24edo": 24,
    "31edo": 31,
    "53edo": 53,
    ji: 12,
    "ji-nearest": 12
  },
  aG = "xensonar.entrophonUnifiedSoundConfig.v116",
  Vie = [
    { id: "12edo", label: "12-EDO" },
    { id: "17edo", label: "17-EDO" },
    { id: "19edo", label: "19-EDO" },
    { id: "24edo", label: "24-EDO" },
    { id: "31edo", label: "31-EDO" },
    { id: "53edo", label: "53-EDO" },
    { id: "ji", label: "JI · Classic (12 regions)" },
    { id: "ji-nearest", label: "JI · Nearest Ratio (12-tone pool)" }
  ],
  oG = ["sine", "triangle", "sawtooth", "square"],
  iG = ["lowpass", "highpass", "bandpass", "notch"],
  sG = [
    { id: "default", label: "Raster-Standard" },
    { id: "harmonic", label: "Harmonic (2·3·4)" },
    { id: "sub", label: "Sub (½·¼·fifth)" },
    { id: "bell", label: "Bell (inharmonic)" },
    { id: "neutral", label: "Neutral (third·seventh)" }
  ],
  Wie = {
    harmonic: { ratios: [2, 3, 4], gains: [0.2, 0.13, 0.08] },
    sub: { ratios: [0.5, 0.25, 1.5], gains: [0.28, 0.2, 0.09] },
    bell: { ratios: [2.756, 5.404, 8.933], gains: [0.12, 0.08, 0.05] },
    neutral: {
      ratios: [Math.pow(2, 350 / 1200), Math.pow(2, 1050 / 1200), 0.5],
      gains: [0.2, 0.14, 0.2]
    }
  },
  ES = {
    wave: {
      enabled: !0,
      engineAmount: 1,
      rootFreq: 55,
      tuningId: "31edo",
      tuningStrength: 0,
      waveform: "sawtooth",
      detune: 13.5,
      unison: 4,
      attack: 0.003,
      decay: 0.055,
      sustain: 0.32,
      release: 0.16,
      pitchBend: 0.42,
      pitchBendTime: 0.09,
      filterType: "lowpass",
      filterFreqBase: 2600,
      filterResonance: 4.8,
      filterEnvAmount: 0.62,
      filterDecay: 0.08,
      delayAmount: 0.18,
      reverbAmount: 0.1,
      distortion: 0.52,
      colorAmount: 0.86,
      foldAmount: 0.48,
      volume: 1,
      filterKeytrack: 0,
      unisonSpread: 0,
      colorSet: "default"
    },
    particle: {
      enabled: !0,
      engineAmount: 1,
      rootFreq: 41.2,
      tuningId: "19edo",
      tuningStrength: 0,
      waveform: "square",
      detune: 19,
      unison: 3,
      attack: 0.0012,
      decay: 0.035,
      sustain: 0.14,
      release: 0.075,
      pitchBend: -0.18,
      pitchBendTime: 0.045,
      filterType: "bandpass",
      filterFreqBase: 4200,
      filterResonance: 8.8,
      filterEnvAmount: 0.72,
      filterDecay: 0.045,
      delayAmount: 0.08,
      reverbAmount: 0.04,
      distortion: 0.74,
      colorAmount: 0.92,
      foldAmount: 0.68,
      volume: 1.08,
      filterKeytrack: 0,
      unisonSpread: 0,
      colorSet: "default"
    },
    spectral: {
      enabled: !0,
      engineAmount: 1,
      rootFreq: 41.203,
      tuningId: "53edo",
      tuningStrength: 0.98,
      waveform: "sawtooth",
      detune: 3.5,
      unison: 2,
      attack: 0.01,
      decay: 0.16,
      sustain: 0.42,
      release: 0.55,
      pitchBend: 0.08,
      pitchBendTime: 0.24,
      filterType: "bandpass",
      filterFreqBase: 3400,
      filterResonance: 2.4,
      filterEnvAmount: 0.46,
      filterDecay: 0.19,
      delayAmount: 0.12,
      reverbAmount: 0.24,
      distortion: 0.38,
      colorAmount: 0.9,
      foldAmount: 0.58,
      volume: 1,
      filterKeytrack: 0,
      unisonSpread: 0,
      colorSet: "default"
    }
  };
let rc = cT(ES);
const hI = new Set();
let C4 = !1;
function fI(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  return e + (t - e) * clampNumLo(n, 0, 1);
}
function cT(e) {
  return { wave: { ...e.wave }, particle: { ...e.particle }, spectral: { ...e.spectral } };
}
function qie(e) {
  const t = Number.isFinite(e ?? NaN) ? Number(e) : 55;
  return clampNumLo(t, 20, 1200);
}
function lG() {
  try {
    return typeof window > "u" ? null : (window.localStorage ?? null);
  } catch {
    return null;
  }
}
function Iw() {
  if (C4) return;
  C4 = !0;
  const e = lG();
  if (e)
    try {
      const t = e.getItem(aG);
      if (!t) return;
      const n = JSON.parse(t);
      rc = Qie(n);
    } catch {
      rc = cT(ES);
    }
}
function cG() {
  const e = lG();
  if (e)
    try {
      e.setItem(aG, JSON.stringify(rc));
    } catch {}
}
function zA(/** @type {string} */ e, t) {
  const n = ES[e],
    r = { ...n, ...t };
  return {
    enabled: r.enabled !== !1,
    engineAmount: clampNumLo(
      Number.isFinite(Number(r.engineAmount)) ? Number(r.engineAmount) : n.engineAmount,
      0,
      1
    ),
    rootFreq: clampNumLo(Number.isFinite(Number(r.rootFreq)) ? Number(r.rootFreq) : n.rootFreq, 20, 1200),
    tuningId: Vie.some((a) => a.id === r.tuningId) ? r.tuningId : n.tuningId,
    tuningStrength: clampNumLo(
      Number.isFinite(Number(r.tuningStrength)) ? Number(r.tuningStrength) : n.tuningStrength,
      0,
      1
    ),
    waveform: oG.includes(r.waveform) ? r.waveform : n.waveform,
    detune: clampNumLo(Number.isFinite(Number(r.detune)) ? Number(r.detune) : n.detune, 0, 80),
    unison: Math.round(clampNumLo(Number.isFinite(Number(r.unison)) ? Number(r.unison) : n.unison, 1, 6)),
    attack: clampNumLo(Number.isFinite(Number(r.attack)) ? Number(r.attack) : n.attack, 5e-4, 0.5),
    decay: clampNumLo(Number.isFinite(Number(r.decay)) ? Number(r.decay) : n.decay, 0.005, 2),
    sustain: clampNumLo(Number.isFinite(Number(r.sustain)) ? Number(r.sustain) : n.sustain, 0, 1),
    release: clampNumLo(Number.isFinite(Number(r.release)) ? Number(r.release) : n.release, 0.005, 4),
    pitchBend: clampNumLo(
      Number.isFinite(Number(r.pitchBend)) ? Number(r.pitchBend) : n.pitchBend,
      -24,
      24
    ),
    pitchBendTime: clampNumLo(
      Number.isFinite(Number(r.pitchBendTime)) ? Number(r.pitchBendTime) : n.pitchBendTime,
      0.002,
      4
    ),
    filterType: iG.includes(r.filterType) ? r.filterType : n.filterType,
    filterFreqBase: clampNumLo(
      Number.isFinite(Number(r.filterFreqBase)) ? Number(r.filterFreqBase) : n.filterFreqBase,
      40,
      18e3
    ),
    filterResonance: clampNumLo(
      Number.isFinite(Number(r.filterResonance)) ? Number(r.filterResonance) : n.filterResonance,
      0.1,
      26
    ),
    filterEnvAmount: clampNumLo(
      Number.isFinite(Number(r.filterEnvAmount)) ? Number(r.filterEnvAmount) : n.filterEnvAmount,
      0,
      1.5
    ),
    filterDecay: clampNumLo(
      Number.isFinite(Number(r.filterDecay)) ? Number(r.filterDecay) : n.filterDecay,
      0.005,
      3
    ),
    delayAmount: clampNumLo(
      Number.isFinite(Number(r.delayAmount)) ? Number(r.delayAmount) : n.delayAmount,
      0,
      1
    ),
    reverbAmount: clampNumLo(
      Number.isFinite(Number(r.reverbAmount)) ? Number(r.reverbAmount) : n.reverbAmount,
      0,
      1
    ),
    distortion: clampNumLo(
      Number.isFinite(Number(r.distortion)) ? Number(r.distortion) : n.distortion,
      0,
      1
    ),
    colorAmount: clampNumLo(
      Number.isFinite(Number(r.colorAmount)) ? Number(r.colorAmount) : n.colorAmount,
      0,
      1.5
    ),
    foldAmount: clampNumLo(
      Number.isFinite(Number(r.foldAmount)) ? Number(r.foldAmount) : n.foldAmount,
      0,
      1.5
    ),
    volume: clampNumLo(Number.isFinite(Number(r.volume)) ? Number(r.volume) : n.volume, 0, 2),
    filterKeytrack: clampNumLo(
      Number.isFinite(Number(r.filterKeytrack)) ? Number(r.filterKeytrack) : n.filterKeytrack,
      0,
      1
    ),
    unisonSpread: clampNumLo(
      Number.isFinite(Number(r.unisonSpread)) ? Number(r.unisonSpread) : n.unisonSpread,
      0,
      1
    ),
    colorSet: sG.some((a) => a.id === r.colorSet) ? r.colorSet : n.colorSet
  };
}
function Qie(e) {
  return {
    wave: zA("wave", e.wave ?? {}),
    particle: zA("particle", e.particle ?? {}),
    spectral: zA("spectral", e.spectral ?? {})
  };
}
function uG() {
  for (const e of hI) e();
}
function $x() {
  return (Iw(), cT(rc));
}
function uT(/** @type {string} */ e) {
  return (Iw(), rc[e]);
}
function Ew(/** @type {string} */ e) {
  return { ...uT(e) };
}
function dG(/** @type {string} */ e, t) {
  return (
    Iw(),
    (rc = {
      ...rc,
      [e]: zA(e, {
        ...rc[e],
        ...t
      })
    }),
    __entPreparedConfig(rc[e], e),
    cG(),
    uG(),
    $x()
  );
}
function Uie(/** @type {string} */ e) {
  return (
    Iw(),
    (rc = { ...rc, [e]: { ...ES[e] } }),
    __entPreparedConfig(rc[e], e),
    cG(),
    uG(),
    $x()
  );
}
function Kie(e) {
  return (hI.add(e), () => hI.delete(e));
} /* P2: Current Entrophon settings belong to the song, independently of saved
   sound definitions. Restore prepares configuration data only; no voice starts. */
const __XenEntrophonSongConfig = Object.freeze({
  /** @returns {NonNullable<Xen.SongSources['entrophon']>} */
  capture: () => ({ version: 1, configs: $x() }),
  defaults: () => ({ version: 1, configs: cT(ES) }),
  normalize(value) {
    if (!value || value.version !== 1 || !value.configs || typeof value.configs !== "object")
      throw Error("Invalid song Entrophon settings.");
    const next = {};
    for (const surface of ["wave", "particle", "spectral"]) {
      const raw = value.configs[surface];
      if (!raw || typeof raw !== "object" || Array.isArray(raw))
        throw Error("Invalid song Entrophon surface.");
      next[surface] = zA(surface, raw);
    }
    return { version: 1, configs: next };
  },
  restore(value) {
    const next = __XenEntrophonSongConfig.normalize(value);
    Iw();
    rc = /** @type {any} */ (next.configs);
    for (const surface of ["wave", "particle", "spectral"])
      __entPreparedConfig(rc[surface], surface);
    cG();
    uG();
    return true;
  }
});
/* Admission must describe the selected immutable sound. Current is only the
   default for the explicit Current source; saved voices encode their own body. */
function $ie(forceEnabled = false, definitionConfig = null) {
  const e = definitionConfig ?? uT("wave"),
    t = Math.max(1, Math.min(6, Math.round(e.unison))),
    n =
      (e.enabled || forceEnabled) && e.engineAmount > 1e-4 && e.colorAmount * e.engineAmount !== 0
        ? 3
        : 0,
    r = e.delayAmount > 0.002 ? 4 : 0;
  return 6 + 2 * (t + n) + r;
}
function Xie(e, t) {
  const n = Ew(e),
    r = Number.isFinite(t ?? NaN) ? Number(t) : n.tuningStrength;
  return clampNumLo(r * n.engineAmount, 0, 1);
}
function Yie(e, definitionConfig = null) {
  const t = e.surface ?? "wave",
    n = definitionConfig ?? Ew(t),
    r = clampNumLo(Number.isFinite(e.freq) ? e.freq : 220, 10, 24e3),
    a = qie(e.rootFreq ?? n.rootFreq),
    o = e.tuningId ?? n.tuningId,
    i = definitionConfig
      ? clampNumLo((e.strength ?? n.tuningStrength) * n.engineAmount, 0, 1)
      : Xie(t, e.strength ?? n.tuningStrength);
  if ((!n.enabled && !e.forceEnabled) || i <= 1e-4) return r;
  let s = r;
  const l = Math.log2(r / a);
  if (o === "ji") {
    // Legacy sound preserved for all existing saved projects.
    const f = Math.floor(l),
      b = l - f,
      g = Math.round(b * 12) % 12,
      y = Gie[(g + 12) % 12];
    s = a * Math.pow(2, f) * y;
  } else if (o === "ji-nearest") {
    // F4.3.9: choose closest pitch from the EXISTING ratio pool in log-frequency space.
    // No 12-EDO chromatic addressing; octave boundaries are handled continuously.
    // Still a finite 12-ratio JI pool, not an unconstrained JI lattice.
    const oct = Math.floor(l),
      within = l - oct;
    let bestError = Infinity,
      bestPosition = 0;
    for (let k = 0; k < __entJILogRatios.length; k++) {
      const ratioLog = __entJILogRatios[k],
        shift = Math.round(within - ratioLog),
        candidate = oct + ratioLog + shift;
      const error = Math.abs(l - candidate);
      if (error < bestError) {
        bestError = error;
        bestPosition = candidate;
      }
    }
    s = a * Math.pow(2, bestPosition);
  } else {
    const f = Hie[o] ?? 31,
      b = Math.round(l * f);
    s = a * Math.pow(2, b / f);
  }
  const c = Math.log2(r / a) * 1200,
    d = Math.log2(s / a) * 1200,
    p = fI(c, d, i);
  return clampNumLo(a * Math.pow(2, p / 1200), 10, 24e3);
}
const Jie = 220;
function Zie(/** @type {number} */ e, /** @type {number} */ t, n, r) {
  const a = (t - 1) / 2,
    o = (e - a) / a;
  return o * (1 + 0.8 * r * Math.abs(o)) * a * n;
}
// A disabled Wave lane must not strip harmonic body from an explicitly selected
// Keyboard Entrophon note. Cache a normalized view per immutable config version.
const __xenForcedWaveConfigCache = new WeakMap();
function __xenForcedWaveConfig(config) {
  let active = __xenForcedWaveConfigCache.get(config);
  if (!active) {
    active = { ...config, enabled: true };
    __xenForcedWaveConfigCache.set(config, active);
  }
  return active;
}
/** @returns {import('../../ts/live/scheduledTone').EntrophonSound} */
function dT(e, definitionConfig = null) {
  const t = e.surface,
    original = definitionConfig ?? uT(t),
    n =
      t === "wave" && e.forceEnabled === true && !original.enabled
        ? __xenForcedWaveConfig(original)
        : original,
    prepared = __entPreparedConfig(n, t),
    r =
      t === "spectral" ||
      e.rootFreq !== void 0 ||
      e.tuningId !== void 0 ||
      e.tuningStrength !== void 0,
    a = Yie(
      {
        freq: e.freq,
        rootFreq: r ? (e.rootFreq ?? n.rootFreq) : e.freq,
        tuningId: r ? (e.tuningId ?? n.tuningId) : n.tuningId,
        surface: t,
        strength: r ? (e.tuningStrength ?? n.tuningStrength) : 0,
        forceEnabled: e.forceEnabled === true
      },
      definitionConfig ? n : null
    ),
    o = Math.max(1, Math.min(6, Math.round(e.unison ?? n.unison))),
    i = Number.isFinite(e.detuneCents ?? NaN) ? Number(e.detuneCents) : n.detune,
    s = [];
  const usePreparedUnison = e.unison === undefined && e.detuneCents === undefined;
  for (let w = 0; w < o; w++) {
    let ratio;
    if (usePreparedUnison) ratio = prepared.unison[w];
    else {
      const cents =
        o === 1 ? 0 : n.unisonSpread > 0 ? Zie(w, o, i, n.unisonSpread) : (w - (o - 1) / 2) * i;
      ratio = Math.pow(2, cents / 1200);
    }
    s.push(clampNumLo(a * ratio, 10, 24e3));
  }
  const d = prepared.colorRatios.map((ratio) => a * ratio),
    b = prepared.colorGains.slice(),
    g = Number.isFinite(e.filterFreq ?? NaN) ? Number(e.filterFreq) : void 0,
    y = n.filterKeytrack > 0 ? Math.pow(a / Jie, n.filterKeytrack) : 1,
    x = clampNumLo((g ? fI(g, n.filterFreqBase, 0.72) : n.filterFreqBase) * y, 40, 19e3),
    A = clampNumLo(e.filterQ ? fI(e.filterQ, n.filterResonance, 0.72) : n.filterResonance, 0.1, 26),
    M =
      (t === "particle" ? 1.1 : t === "spectral" ? 0.94 : 1.16) * n.volume * (n.enabled ? 1 : 0.82),
    v = 0.55 + n.distortion * 5.6 + n.foldAmount * 2.3;
  return {
    tunedFreq: a,
    oscillatorFreqs: s,
    waveform: n.waveform,
    gainScale: M,
    volumeScale: n.volume,
    filterType: n.filterType,
    filterFreq: x,
    filterQ: A,
    filterEnvAmount: n.filterEnvAmount,
    filterDecay: n.filterDecay,
    drive: v,
    colorFreqs: d.map((w) => clampNumLo(w, 10, 24e3)),
    colorGains: b,
    attack: n.attack,
    decay: n.decay,
    sustain: n.sustain,
    release: n.release,
    pitchBend: n.pitchBend,
    pitchBendTime: n.pitchBendTime,
    delayAmount: n.delayAmount,
    reverbAmount: n.reverbAmount,
    distortion: n.distortion,
    colorAmount: n.colorAmount,
    foldAmount: n.foldAmount,
    engineAmount: n.engineAmount,
    config: prepared ? { ...n } : n
  };
}
const Fb = new Map();
function mG(e = 1) {
  const t = Number.isFinite(e) ? clampNumLo(e, 0, 8) : 1,
    n = Fb.get(t);
  if (n) return n.slice();
  const r = 2048,
    a = new Float32Array(r),
    o = t * 18 + 1;
  for (let i = 0; i < r; i++) {
    const s = (i / (r - 1)) * 2 - 1;
    a[i] = Math.tanh(s * o) * (1 - 0.06 * Math.abs(s));
  }
  return (Fb.size >= 32 && Fb.delete(Fb.keys().next().value), Fb.set(t, a), a.slice());
}
function Xx(/** @type {{ activeScheduledTonesRef: { current: Xen.ActiveTone[] }; transientRuntime: { releaseVoice(ticket: any): void }; activeTone: Xen.ActiveTone; disconnect(): void }} */ { activeScheduledTonesRef: e, transientRuntime: t, activeTone: n, disconnect: r }) {
  e.current.push(n);
  let a = !1;
  return () => {
    if (a) return;
    a = !0;
    const o = e.current.indexOf(n);
    o >= 0 && e.current.splice(o, 1);
    try {
      t.releaseVoice(n.ticket);
    } catch {}
    try {
      r();
    } catch {}
  };
}
function mT() {
  const e = /** @type {AudioNode[]} */ ([]);
  let t = !1;
  return {
    /** @template {AudioNode} Node @param {Node} n */
    own(n) {
      if (t) throw new Error("Cannot add nodes to a released tone graph");
      return (e.push(n), n);
    },
    dispose() {
      if (!t) {
        t = !0;
        for (const n of e) {
          if ("stop" in n)
            try {
              /** @type {AudioScheduledSourceNode} */ (n).stop();
            } catch {}
          try {
            n.disconnect();
          } catch {}
        }
        e.length = 0;
      }
    }
  };
} // N21: only live manual Wave/Keyboard voices participate. Groove/material
// players keep their separate owners. A cut invalidates pending sample loads.
const __XenLiveLengthRevisions = new WeakMap();
function __xenCutLiveScheduledTones(context, tones) {
  __xenInvalidatePendingVoices(context);
  __XenLiveLengthRevisions.set(context, __xenLiveLengthRevision(context) + 1);
  if (typeof __XenManualCoreHosts !== "undefined")
    __XenManualCoreHosts.get(context)?.cutLiveNotes();
  const now = context.currentTime,
    stop = now + 0.003;
  for (const tone of tones.slice()) {
    if (
      tone.liveLengthOwner !== "wave" &&
      tone.holdOwner !== "wave-sustain" &&
      tone.holdOwner !== "particle-sustain"
    )
      continue;
    if (tone.liveLengthCut) continue;
    tone.liveLengthCut = true;
    try {
      if (typeof tone.cut === "function") {
        tone.sampleHold ? tone.cut({ keyUp: true }) : tone.cut();
        continue;
      }
      if (tone.backend === "particle-resident") {
        tone.release?.();
        continue;
      }
      if (tone.backend === "entrophon-c11-held" || tone.backend === "wave-c11-held") {
        tone.release?.();
        continue;
      }
      const /** @type {AudioParam} */ gain = tone.gain?.gain;
      if (!gain || !tone.osc) continue;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(Math.max(1e-4, gain.value || 1e-4), now);
      gain.linearRampToValueAtTime(0, stop);
      tone.osc.stop(stop + 0.001);
    } catch {}
  }
}
function __xenLiveLengthRevision(/** @type {AudioContext} */ context) {
  return __XenLiveLengthRevisions.get(context) ?? 0;
}
function ese(e, t) {
  if (typeof __xenSetSampleHold === "function") __xenSetSampleHold(e, false);
  const n = e.currentTime;
  for (const r of t)
    if (r.holdOwner === "wave-sustain" || r.holdOwner === "particle-sustain")
      try {
        if (r.sampleHold) {
          r.cut();
          continue;
        }
        if (r.holdOwner === "particle-sustain") {
          if (r.backend === "particle-resident") {
            r.release?.();
            continue;
          }
          const stop = n + 0.003;
          (r.gain.gain.cancelScheduledValues(n),
            r.gain.gain.setValueAtTime(r.gain.gain.value || 1e-4, n),
            r.gain.gain.linearRampToValueAtTime(0, stop),
            r.osc.stop(stop + 0.001));
          continue;
        }
        if (r.backend === "entrophon-c11-held" || r.backend === "wave-c11-held") {
          r.release();
          continue;
        }
        const a = Math.max(1e-4, r.gain.gain.value || 1e-4);
        (r.gain.gain.cancelScheduledValues(n),
          r.gain.gain.setValueAtTime(a, n),
          r.gain.gain.exponentialRampToValueAtTime(1e-4, n + 0.18),
          r.osc.stop(n + 0.22));
      } catch {}
}
const pG = [
    "waveform",
    "detune",
    "unison",
    "attack",
    "decay",
    "sustain",
    "release",
    "pitchBend",
    "pitchBendTime",
    "filterType",
    "filterFreqBase",
    "filterResonance",
    "filterEnvAmount",
    "filterDecay",
    "delayAmount",
    "reverbAmount",
    "distortion",
    "colorAmount",
    "foldAmount",
    "filterKeytrack",
    "unisonSpread",
    "colorSet"
  ],
  nse = Object.fromEntries(pG.map((e) => [e, ES.wave[e]])),
  zl = (/** @type {string} */ e, /** @type {string} */ t, /** @type {string} */ n, r) => ({ id: e, label: t, hint: n, patch: Object.freeze({ ...nse, ...r }) }),
  Yx = Object.freeze([
    zl("standard", "Standard", "The original Entrophon voice, unchanged.", {}),
    zl(
      "reiner-sinus",
      "Pure Sine",
      "A single clean voice for listening to and checking tunings and intervals.",
      {
        waveform: "sine",
        unison: 1,
        detune: 0,
        unisonSpread: 0,
        attack: 0.008,
        decay: 0.05,
        sustain: 1,
        release: 0.3,
        pitchBend: 0,
        pitchBendTime: 0.05,
        filterType: "lowpass",
        filterFreqBase: 9e3,
        filterResonance: 0.7,
        filterEnvAmount: 0,
        filterDecay: 0.1,
        filterKeytrack: 0,
        delayAmount: 0,
        reverbAmount: 0.08,
        distortion: 0,
        foldAmount: 0,
        colorAmount: 0,
        colorSet: "default"
      }
    ),
    zl(
      "glasharfe",
      "Glass Harp",
      "Soft, glassy and calm; bell partials carry the shimmer while tuning remains clear.",
      {
        waveform: "triangle",
        unison: 2,
        detune: 3,
        unisonSpread: 0,
        attack: 0.025,
        decay: 0.3,
        sustain: 0.7,
        release: 0.9,
        pitchBend: 0,
        pitchBendTime: 0.05,
        filterType: "lowpass",
        filterFreqBase: 5200,
        filterResonance: 1.2,
        filterEnvAmount: 0.2,
        filterDecay: 0.4,
        filterKeytrack: 0.5,
        delayAmount: 0.12,
        reverbAmount: 0.38,
        distortion: 0.04,
        foldAmount: 0.03,
        colorAmount: 0.55,
        colorSet: "bell"
      }
    ),
    zl(
      "marimba-holz",
      "Wood Marimba",
      "Short percussive wooden attack; high notes remain clear and low notes retain their brightness.",
      {
        waveform: "triangle",
        unison: 1,
        detune: 0,
        unisonSpread: 0,
        attack: 8e-4,
        decay: 0.18,
        sustain: 0,
        release: 0.22,
        pitchBend: -0.08,
        pitchBendTime: 0.04,
        filterType: "lowpass",
        filterFreqBase: 3200,
        filterResonance: 2.2,
        filterEnvAmount: 1.1,
        filterDecay: 0.09,
        filterKeytrack: 0.7,
        delayAmount: 0.08,
        reverbAmount: 0.18,
        distortion: 0.08,
        foldAmount: 0.02,
        colorAmount: 0.5,
        colorSet: "bell"
      }
    ),
    zl(
      "orgelhauch",
      "Organ Breath",
      "Sustained organ tone with octave, fifth and double octave; gentle attack, rich sustain.",
      {
        waveform: "triangle",
        unison: 1,
        detune: 0,
        unisonSpread: 0,
        attack: 0.012,
        decay: 0.02,
        sustain: 1,
        release: 0.12,
        pitchBend: 0,
        pitchBendTime: 0.05,
        filterType: "lowpass",
        filterFreqBase: 4800,
        filterResonance: 0.9,
        filterEnvAmount: 0,
        filterDecay: 0.1,
        filterKeytrack: 0.3,
        delayAmount: 0,
        reverbAmount: 0.3,
        distortion: 0.1,
        foldAmount: 0,
        colorAmount: 0.8,
        colorSet: "harmonic"
      }
    ),
    zl(
      "bohrsaege",
      "Drill Saw",
      "Biting lead: sawtooth with an open spread and a fast-opening filter that tracks pitch.",
      {
        waveform: "sawtooth",
        unison: 3,
        detune: 9,
        unisonSpread: 0.35,
        attack: 0.002,
        decay: 0.12,
        sustain: 0.45,
        release: 0.22,
        pitchBend: 0.2,
        pitchBendTime: 0.06,
        filterType: "lowpass",
        filterFreqBase: 3400,
        filterResonance: 7,
        filterEnvAmount: 0.9,
        filterDecay: 0.14,
        filterKeytrack: 0.6,
        delayAmount: 0.2,
        reverbAmount: 0.12,
        distortion: 0.4,
        foldAmount: 0.2,
        colorAmount: 0.35,
        colorSet: "harmonic"
      }
    ),
    zl(
      "neutralterz-blaeser",
      "Neutral-Third Brass",
      "Reed-like with neutral third and seventh and a small descending breath onset.",
      {
        waveform: "square",
        unison: 2,
        detune: 5,
        unisonSpread: 0,
        attack: 0.022,
        decay: 0.15,
        sustain: 0.7,
        release: 0.25,
        pitchBend: -0.15,
        pitchBendTime: 0.08,
        filterType: "lowpass",
        filterFreqBase: 2400,
        filterResonance: 3,
        filterEnvAmount: 0.5,
        filterDecay: 0.2,
        filterKeytrack: 0.5,
        delayAmount: 0.05,
        reverbAmount: 0.2,
        distortion: 0.22,
        foldAmount: 0.1,
        colorAmount: 0.7,
        colorSet: "neutral"
      }
    ),
    zl(
      "sub-puls",
      "Sub Pulse",
      "Round bass with sub-octaves; the filter stays low and barely follows pitch.",
      {
        waveform: "sine",
        unison: 1,
        detune: 0,
        unisonSpread: 0,
        attack: 0.004,
        decay: 0.1,
        sustain: 0.8,
        release: 0.16,
        pitchBend: 0,
        pitchBendTime: 0.05,
        filterType: "lowpass",
        filterFreqBase: 900,
        filterResonance: 1.4,
        filterEnvAmount: 0.5,
        filterDecay: 0.12,
        filterKeytrack: 0.2,
        delayAmount: 0,
        reverbAmount: 0,
        distortion: 0.25,
        foldAmount: 0.1,
        colorAmount: 0.9,
        colorSet: "sub"
      }
    ),
    zl(
      "chorwolke",
      "Choir Cloud",
      "Wide pad: four spread voices, slow breathing, neutral timbre and a long tail.",
      {
        waveform: "sawtooth",
        unison: 4,
        detune: 16,
        unisonSpread: 0.6,
        attack: 0.18,
        decay: 0.5,
        sustain: 0.8,
        release: 1.6,
        pitchBend: 0,
        pitchBendTime: 0.05,
        filterType: "lowpass",
        filterFreqBase: 2200,
        filterResonance: 1.6,
        filterEnvAmount: 0.35,
        filterDecay: 0.9,
        filterKeytrack: 0.55,
        delayAmount: 0.25,
        reverbAmount: 0.55,
        distortion: 0.1,
        foldAmount: 0.05,
        colorAmount: 0.5,
        colorSet: "neutral"
      }
    ),
    zl(
      "glas-zerrbild",
      "Distorted Glass",
      "Metallic and folded: bandpass with bell partials, aggressive but controlled.",
      {
        waveform: "sawtooth",
        unison: 2,
        detune: 22,
        unisonSpread: 0.5,
        attack: 0.001,
        decay: 0.07,
        sustain: 0.25,
        release: 0.3,
        pitchBend: 0,
        pitchBendTime: 0.05,
        filterType: "bandpass",
        filterFreqBase: 2800,
        filterResonance: 9,
        filterEnvAmount: 1,
        filterDecay: 0.1,
        filterKeytrack: 0.45,
        delayAmount: 0.3,
        reverbAmount: 0.28,
        distortion: 0.55,
        foldAmount: 1.1,
        colorAmount: 0.9,
        colorSet: "bell"
      }
    )
  ]);
function rse(/** @type {string} */ e) {
  return Yx.find((t) => t.id === e);
}
function ase(/** @type {string} */ e) {
  const t = rse(e);
  return t ? dG("wave", { ...t.patch }) : null;
}
function ose(e = Ew("wave")) {
  for (const t of Yx)
    if (
      pG.every((r) => {
        const a = e[r],
          o = t.patch[r];
        return typeof a == "number" && typeof o == "number" ? Math.abs(a - o) < 1e-9 : a === o;
      })
    )
      return t.id;
  return null;
}
function Jf(/** @type {number} */ e, t = 2) {
  return Number.isFinite(e) ? e.toFixed(t) : "—";
}
function lse({ gridBase: e, gridTuning: t, waveSoundPreset: n, surface: r = "wave" }) {
  const a = P.useRef(null),
    __previewAbort = P.useRef(/** @type {AbortController | null} */ (null)),
    __previewSequence = P.useRef(0),
    [__previewError, __setPreviewError] = P.useState("");
  P.useEffect(
    () => () => {
      __previewSequence.current++;
      __previewAbort.current?.abort();
      a.current?.dispose();
      a.current = null;
    },
    []
  );
  const [o, i] = P.useState($x);
  P.useEffect(() => Kie(() => i($x())), []);
  const s = o[r],
    l = (y) => {
      i(dG(r, y));
    },
    c = () => {
      __previewSequence.current++;
      __previewAbort.current?.abort();
      a.current?.dispose();
      a.current = null;
      entrophonSetLibraryEditEntry(null);
      i(Uie(r));
    },
    d = P.useMemo(() => ose(s), [s]),
    p = Yx.find((y) => y.id === d),
    f = Number.isFinite(e ?? NaN) ? Number(e) : 196,
    b = P.useMemo(() => {
      const y = dT({ surface: r, freq: f });
      return `${y.waveform} · ${Jf(y.tunedFreq, 1)} Hz · ${y.oscillatorFreqs.length}+${y.colorFreqs.length} voices · Pitch: Xensonar Grid`;
    }, [s, f]),
    g = `Grid ${t ?? "—"} · Base ${Number.isFinite(e ?? NaN) ? `${Jf(Number(e), 1)} Hz` : "—"} · Preset ${n ?? "—"}`;
  return u.jsxs("div", {
    className: "border border-fuchsia-900/60 bg-fuchsia-950/15 px-3 py-3 rounded-sm",
    "data-xensonar-entrophon-hauptraum-panel": "true",
    children: [
      u.jsxs("div", {
        className: "flex items-start justify-between gap-3 mb-2",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("div", {
                className: "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/80",
                children: "Entrophon"
              }),
              null
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className: "mb-3",
        "data-xensonar-entrophon-profiles": "true",
        children: [
          u.jsx("div", {
            className: "text-[10px] text-neutral-400 uppercase tracking-widest mb-1",
            children: "Sound Profile"
          }),
          u.jsx("div", {
            className: "flex flex-wrap gap-1.5",
            children: Yx.map((y) =>
              u.jsx(
                "button",
                {
                  type: "button",
                  title: y.hint,
                  "aria-pressed": y.id === d,
                  onClick: () => i(ase(y.id) ?? o),
                  className: `px-2 py-1 border text-[11px] ${y.id === d ? "border-fuchsia-400 bg-fuchsia-900/50 text-fuchsia-50" : "border-neutral-700 bg-neutral-950 text-neutral-300 hover:border-fuchsia-700"}`,
                  children: y.label
                },
                y.id
              )
            )
          }),
          u.jsx("div", {
            className: "mt-1 text-[10px] text-neutral-500",
            children: p
              ? p.hint
              : "Custom settings: one control differs from the selected profile. A profile never changes pitch or volume."
          })
        ]
      }),
      u.jsxs("div", {
        className: "xen-voice-parameter-grid grid grid-cols-1 md:grid-cols-2 gap-2",
        children: [
          u.jsx("h4", { className: "xen-voice-subhead", children: "Oscillator" }),
          u.jsx(Xr, {
            label: "Synth Amount",
            value: s.engineAmount,
            min: 0,
            max: 1,
            step: 0.01,
            onChange: (y) => l({ engineAmount: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Volume",
            value: s.volume,
            min: 0,
            max: 2,
            step: 0.01,
            onChange: (y) => l({ volume: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsxs("label", {
            className: "text-[10px] text-neutral-400 uppercase tracking-widest",
            children: [
              "Waveform",
              u.jsx("select", {
                value: s.waveform,
                onChange: (y) => l({ waveform: y.target.value }),
                className:
                  "mt-1 w-full bg-neutral-950 border border-neutral-700 p-1 text-xs text-neutral-300",
                children: oG.map((y) => u.jsx("option", { value: y, children: y }, y))
              })
            ]
          }),
          u.jsx(Xr, {
            label: "Unison",
            value: s.unison,
            min: 1,
            max: 6,
            step: 1,
            onChange: (y) => l({ unison: y }),
            display: (y) => `${Math.round(y)}`
          }),
          u.jsx(Xr, {
            label: "Spread",
            value: s.unisonSpread,
            min: 0,
            max: 1,
            step: 0.01,
            onChange: (y) => l({ unisonSpread: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Detune",
            value: s.detune,
            min: 0,
            max: 80,
            step: 0.5,
            onChange: (y) => l({ detune: y }),
            display: (y) => `${Jf(y, 1)}¢`
          }),
          u.jsx("h4", { className: "xen-voice-subhead", children: "Envelope" }),
          u.jsx(Xr, {
            label: "Attack",
            value: s.attack,
            min: 5e-4,
            max: 0.35,
            step: 0.001,
            onChange: (y) => l({ attack: y }),
            display: (y) => `${Math.round(y * 1e3)}ms`
          }),
          u.jsx(Xr, {
            label: "Decay",
            value: s.decay,
            min: 0.005,
            max: 1.2,
            step: 0.005,
            onChange: (y) => l({ decay: y }),
            display: (y) => `${Math.round(y * 1e3)}ms`
          }),
          u.jsx(Xr, {
            label: "Sustain",
            value: s.sustain,
            min: 0,
            max: 1,
            step: 0.01,
            onChange: (y) => l({ sustain: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Release",
            value: s.release,
            min: 0.005,
            max: 2.5,
            step: 0.005,
            onChange: (y) => l({ release: y }),
            display: (y) => `${Math.round(y * 1e3)}ms`
          }),
          u.jsx(Xr, {
            label: "Pitch Bend",
            value: s.pitchBend,
            min: -24,
            max: 24,
            step: 0.05,
            onChange: (y) => l({ pitchBend: y }),
            display: (y) => `${Jf(y, 2)} st`
          }),
          u.jsx(Xr, {
            label: "Bend Time",
            value: s.pitchBendTime,
            min: 0.002,
            max: 2,
            step: 0.002,
            onChange: (y) => l({ pitchBendTime: y }),
            display: (y) => `${Math.round(y * 1e3)}ms`
          }),
          u.jsx("h4", { className: "xen-voice-subhead", children: "Filter" }),
          u.jsxs("label", {
            className: "text-[10px] text-neutral-400 uppercase tracking-widest",
            children: [
              "Filter",
              u.jsx("select", {
                value: s.filterType,
                onChange: (y) => l({ filterType: y.target.value }),
                className:
                  "mt-1 w-full bg-neutral-950 border border-neutral-700 p-1 text-xs text-neutral-300",
                children: iG.map((y) => u.jsx("option", { value: y, children: y }, y))
              })
            ]
          }),
          u.jsx(Xr, {
            label: "Filter Freq",
            value: s.filterFreqBase,
            min: 40,
            max: 18e3,
            step: 10,
            onChange: (y) => l({ filterFreqBase: y }),
            display: (y) => `${Math.round(y)} Hz`
          }),
          u.jsx(Xr, {
            label: "Filter Q",
            value: s.filterResonance,
            min: 0.1,
            max: 26,
            step: 0.1,
            onChange: (y) => l({ filterResonance: y }),
            display: (y) => Jf(y, 1)
          }),
          u.jsx(Xr, {
            label: "Key-Tracking",
            value: s.filterKeytrack,
            min: 0,
            max: 1,
            step: 0.01,
            onChange: (y) => l({ filterKeytrack: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Filter Env",
            value: s.filterEnvAmount,
            min: 0,
            max: 1.5,
            step: 0.01,
            onChange: (y) => l({ filterEnvAmount: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Filter Decay",
            value: s.filterDecay,
            min: 0.005,
            max: 2,
            step: 0.005,
            onChange: (y) => l({ filterDecay: y }),
            display: (y) => `${Math.round(y * 1e3)}ms`
          }),
          u.jsx("h4", { className: "xen-voice-subhead", children: "Color & Space" }),
          u.jsxs("label", {
            className: "text-[10px] text-neutral-400 uppercase tracking-widest",
            children: [
              "Farb-Partials",
              u.jsx("select", {
                value: s.colorSet,
                onChange: (y) => l({ colorSet: y.target.value }),
                className:
                  "mt-1 w-full bg-neutral-950 border border-neutral-700 p-1 text-xs text-neutral-300",
                children: sG.map((y) => u.jsx("option", { value: y.id, children: y.label }, y.id))
              })
            ]
          }),
          u.jsx(Xr, {
            label: "Color",
            value: s.colorAmount,
            min: 0,
            max: 1.5,
            step: 0.01,
            onChange: (y) => l({ colorAmount: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Fold",
            value: s.foldAmount,
            min: 0,
            max: 1.5,
            step: 0.01,
            onChange: (y) => l({ foldAmount: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Delay",
            value: s.delayAmount,
            min: 0,
            max: 1,
            step: 0.01,
            onChange: (y) => l({ delayAmount: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Tail",
            value: s.reverbAmount,
            min: 0,
            max: 1,
            step: 0.01,
            onChange: (y) => l({ reverbAmount: y }),
            display: (y) => `${Math.round(y * 100)}%`
          }),
          u.jsx(Xr, {
            label: "Distortion",
            value: s.distortion,
            min: 0,
            max: 1,
            step: 0.01,
            onChange: (y) => l({ distortion: y }),
            display: (y) => `${Math.round(y * 100)}%`
          })
        ]
      }),
      u.jsxs("div", {
        className: "mt-3 flex flex-wrap gap-2",
        children: [
          u.jsx("button", {
            type: "button",
            onClick: async () => {
              const seq = ++__previewSequence.current;
              __previewAbort.current?.abort();
              const controller = new AbortController();
              __previewAbort.current = controller;
              __setPreviewError("");
              a.current?.dispose();
              a.current = null;
              try {
                const handle = await previewEntrophonSavedSound(
                  { instrument: captureEntrophonInstrument("Preview", r) },
                  { frequency: f, signal: controller.signal }
                );
                if (seq !== __previewSequence.current) {
                  handle.noteOff();
                  return;
                }
                a.current = { dispose: () => handle.noteOff() };
              } catch (error) {
                if (seq === __previewSequence.current) __setPreviewError(error.message);
              }
            },
            className:
              "px-2 py-1 border border-fuchsia-600 bg-fuchsia-950/40 text-fuchsia-100 text-xs",
            children: "Preview Voice"
          }),
          u.jsx("button", {
            type: "button",
            onClick: c,
            className:
              "px-2 py-1 border border-neutral-700 bg-neutral-950 text-neutral-300 text-xs",
            children: "Reset Voice"
          }),
          u.jsx(EntrophonSaveSoundControls, { surface: r }),
          __previewError
            ? u.jsx("span", {
                role: "alert",
                className: "text-xs text-rose-300",
                children: __previewError
              })
            : null
        ]
      })
    ]
  });
}
function Xr({ label: e, value: t, min: n, max: r, step: a, onChange: o, display: i }) {
  return u.jsxs("label", {
    className: "block",
    children: [
      u.jsxs("div", {
        className: "flex items-center justify-between gap-2",
        children: [
          u.jsx("span", {
            className: "text-[10px] text-neutral-400 uppercase tracking-widest",
            children: e
          }),
          u.jsx("span", {
            className: "font-mono text-[10px] text-fuchsia-200/75",
            children: i ? i(t) : Jf(t)
          })
        ]
      }),
      u.jsx(__XenRange, {
        type: "range",
        min: n,
        max: r,
        step: a,
        value: t,
        onChange: (s) => o(parseFloat(s.target.value)),
        className: "mt-1 w-full cursor-pointer accent-fuchsia-400"
      })
    ]
  });
} /* The wheel owns one disposable candidate. Libraries and the Meta Menu own all
   musical data; Return never rolls back explicitly saved library entries. */
// Sidebranch P3 from P1: hand off a disposable, *native* Melodic composer across lazy room loading.
// No localStorage or permanent project mutation: the receiving editor owns the draft.
const __XenWheelMelodicHandoff = (() => {
  let pending = null;
  return Object.freeze({
    request(/** @type {string} */ route, candidate, name) {
      if (route !== "edit" && route !== "spectral")
        throw new Error("Unknown Melodic discovery destination.");
      if (!candidate?.composer?.notes?.length) throw new Error("Spin a Melodic Loop melody first.");
      const snapshot = {
        composer: $n(candidate.composer),
        patternVariants: Bi(candidate.patternVariants),
        patternLinks: Di(candidate.patternLinks)
      };
      pending = {
        route,
        candidate: snapshot,
        name: typeof name === "string" ? name.trim().slice(0, 100) : "Wheel discovery"
      };
      // The existing canonical-open intent selects Melodic Loop. The main-room host
      // recognizes this source to *also* navigate into L3LAB, not merely alter its subtab.
      window.dispatchEvent(
        new CustomEvent("xensonar:open-canonical-melodic-loop", {
          detail: { source: "wheel-melodic-discovery" }
        })
      );
      window.dispatchEvent(new CustomEvent("xensonar:wheel-melodic-handoff"));
    },
    consume() {
      const item = pending;
      pending = null;
      return item;
    }
  });
})();
const __XenWheel = (() => {
  const listeners = new Set(),
    modes = ["Session", "Melodic Loop", "Entrophon", "Nodal"];
  let /** @type {Readonly<Record<string, any>>} */ state = Object.freeze({
      mode: "Session",
      candidate: null,
      name: "Untitled",
      message: "",
      busy: false,
      played: false,
      rolling: false,
      highlight: null,
      activated: false
    }),
    session = null,
    preview = null,
    /** @type {AbortController | null} */ abort = null,
    cancelSpin = null,
    /** @type {Promise<void> | null} */ activeRun = null,
    /** @type {Promise<void> | null} */ modeTransition = null,
    requestedMode = null;
  const emit = (patch) => {
    state = Object.freeze({ ...state, ...patch });
    for (const fn of listeners) fn();
  };
  const stop = () => {
    cancelSpin?.();
    abort?.abort();
    abort = null;
    preview?.noteOff?.();
    preview = null;
    if (state.mode === "Nodal") __XenNodalInstallation.current?.stopPreview();
    if (state.mode === "Melodic Loop") hS();
  };
  function spin() {
    return /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
      const random = Math.random,
        start = Math.floor(random() * 8),
        target = Math.floor(random() * 8);
      let index = start,
        remaining = (3 + Math.floor(random() * 4)) * 8 + ((target - start + 8) % 8),
        /** @type {number} */ timer;
      const total = Math.max(remaining, 1);
      cancelSpin = () => {
        clearTimeout(timer);
        cancelSpin = null;
        emit({ rolling: false, highlight: null });
        reject(Object.assign(Error("Spin cancelled"), { name: "AbortError" }));
      };
      emit({ rolling: true });
      const step = () => {
        emit({ highlight: index });
        if (remaining <= 0) {
          cancelSpin = null;
          emit({ rolling: false });
          const final = index;
          setTimeout(() => {
            if (!state.rolling && state.highlight === final) emit({ highlight: null });
          }, 260);
          resolve();
          return;
        }
        index = (index + 1) % 8;
        remaining--;
        const progress = 1 - remaining / total;
        timer = setTimeout(step, 44 + progress * progress * 310 + random() * 24);
      };
      step();
    }));
  }
  function run(action) {
    if (state.busy || modeTransition) return Promise.resolve();
    emit({ busy: true, message: "" });
    const task = (async () => {
      try {
        await action();
      } catch (error) {
        if (error.name !== "AbortError") emit({ message: error.message });
      } finally {
        emit({ busy: false });
      }
    })();
    activeRun = task;
    task
      .finally(() => {
        if (activeRun === task) activeRun = null;
      })
      .catch(() => {});
    return task;
  }
  function changeMode(/** @type {string} */ mode) {
    if (!modes.includes(mode)) return Promise.resolve();
    if (mode === state.mode && !modeTransition) return Promise.resolve();
    requestedMode = mode;
    // Interrupt a pending visual spin but await its owning transaction before
    // restoring a temporarily staged Session. No stale proposal may leak across modes.
    stop();
    if (modeTransition) return modeTransition;
    const task = (async () => {
      do {
        if (activeRun) await activeRun;
        if (session) {
          const current = session;
          await current.restore();
          if (session === current) session = null;
        }
        const target = requestedMode;
        if (target !== state.mode)
          emit({
            mode: target,
            candidate: null,
            message: "",
            name: "Untitled",
            played: false,
            busy: false,
            rolling: false,
            highlight: null
          });
      } while (requestedMode !== state.mode);
    })();
    modeTransition = task
      .catch((error) => {
        emit({ message: "Could not restore Session: " + error.message });
      })
      .finally(() => {
        modeTransition = null;
        if (requestedMode !== state.mode) changeMode(requestedMode);
      });
    return modeTransition;
  }
  return {
    modes,
    snapshot: () => state,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    stop,
    setMode: changeMode,
    setName: (name) => emit({ name }),
    roll: () =>
      run(async () => {
        emit({ activated: true });
        stop();
        await spin();
        let candidate;
        if (state.mode === "Session") {
          candidate = Object.keys(__XenMetaLabels).flatMap((kind) => {
            const entries = __xenMetaLibraryEntries(kind);
            return entries.length
              ? [
                  (({ id, name }) => ({ kind, id, name }))(
                    entries[Math.floor(Math.random() * entries.length)]
                  )
                ]
              : [];
          });
          if (!candidate.length) throw Error("Save a musical entry in a library first.");
          candidate = __xenMetaValidateItems(candidate);
          const first = !session;
          session ??= __XenMetaSessions.beginSuggestion();
          try {
            await session.stage(candidate);
          } catch (error) {
            if (first) {
              await session.restore();
              session = null;
            }
            throw error;
          }
        } else if (state.mode === "Entrophon") candidate = generateEntrophonInstrument();
        else if (state.mode === "Nodal") candidate = generateNodalInstrument();
        else candidate = generateMelodicDiscovery();
        emit({
          candidate,
          name: state.mode + " " + new Date().toISOString().slice(0, 10),
          message: "",
          played: false
        });
      }),
    showInMelodicLoop: () =>
      run(async () => {
        if (state.mode !== "Melodic Loop" || !state.candidate) return;
        stop();
        __XenWheelMelodicHandoff.request("edit", state.candidate, state.name);
      }),
    sendToSpectralForge: () =>
      run(async () => {
        if (state.mode !== "Melodic Loop" || !state.candidate) return;
        stop();
        __XenWheelMelodicHandoff.request("spectral", state.candidate, state.name);
      }),
    preview: () =>
      run(async () => {
        if (!state.candidate) return;
        stop();
        if (state.mode === "Session") {
          await session.preview();
          window.scrollTo({ top: 0, behavior: "smooth" });
          emit({ message: "Loaded · Power to play", played: true });
        } else if (state.mode === "Entrophon") {
          abort = new AbortController();
          preview = await previewEntrophonSavedSound(
            { instrument: state.candidate },
            { signal: abort.signal }
          );
        } else if (state.mode === "Nodal") {
          const runtime = __XenNodalInstallation.current;
          if (!runtime) throw Error("Nodal audio is unavailable.");
          preview = await runtime.preview(state.candidate);
        } else {
          const composer = state.candidate.composer;
          await hh({ composer, bpm: 108, bars: composer.bars, trackIds: composer.activeTrackIds });
        }
        if (state.mode !== "Session") emit({ played: true });
      }),
    back: () =>
      run(async () => {
        stop();
        if (session) await session.restore();
        session = null;
        emit({ candidate: null, message: "Original state restored." });
      }),
    keep: () =>
      run(async () => {
        stop();
        await session?.accept();
        session = null;
        emit({
          candidate: null,
          message: "Current selection kept. Save it in the Meta Menu when ready."
        });
      }),
    save: () =>
      run(async () => {
        if (!state.candidate) return;
        if (state.mode === "Session") {
          await session.preview();
          window.dispatchEvent(new Event("xensonar:open-meta-menu"));
          return;
        }
        const entered = window.prompt("Instrument name", state.name);
        if (entered === null) return;
        const name = entered.trim();
        if (!name || name.length > 100) throw Error("Enter a name (1–100 characters).");
        if (state.mode === "Entrophon") __XenEntrophonLibrary.save({ ...state.candidate, name });
        else if (state.mode === "Nodal") __XenNodalLibrary.save({ ...state.candidate, name });
        else throw Error("Use Melodic Loop or Spectral Forge to save this material.");
        emit({ message: "Saved “" + name + "”. Available in " + state.mode + "." });
      })
  };
})();
// Original Restore-P1 wheel artwork; only its action callbacks are rewired.
function __XenWheelMandala({ state }) {
  const colors = [
      "#fb7185",
      "#f59e0b",
      "#facc15",
      "#4ade80",
      "#2dd4bf",
      "#38bdf8",
      "#818cf8",
      "#c084fc"
    ],
    positions = [
      [0, -30],
      [21.2, -21.2],
      [30, 0],
      [21.2, 21.2],
      [0, 30],
      [-21.2, 21.2],
      [-30, 0],
      [-21.2, -21.2]
    ],
    arrows = [
      "0,-48 9,-38 -9,-38",
      "31,-31 20,-31 31,-20",
      "48,0 38,-9 38,9",
      "31,31 20,31 31,20",
      "0,48 -9,38 9,38",
      "-31,31 -20,31 -31,20",
      "-48,0 -38,9 -38,-9",
      "-31,-31 -20,-31 -31,-20"
    ],
    rgba = (/** @type {string} */ hex, /** @type {number} */ alpha) =>
      `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${alpha})`,
    roll = () => {
      if (!state.busy) __XenWheel.roll();
    },
    keyRoll = (/** @type {Xen.KeyInput} */ event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        roll();
      }
    };
  return u.jsxs("svg", {
    viewBox: "0 0 100 100",
    className: "h-full w-full",
    fill: "none",
    strokeWidth: "1.7",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-label": "XenSonar Harmonic Mandala",
    children: [
      u.jsx("defs", {
        children: u.jsxs("filter", {
          id: "mandala-soft-glow",
          x: "-20%",
          y: "-20%",
          width: "140%",
          height: "140%",
          children: [
            u.jsx("feGaussianBlur", { stdDeviation: "0.22", result: "blur" }),
            u.jsxs("feMerge", {
              children: [
                u.jsx("feMergeNode", { in: "blur" }),
                u.jsx("feMergeNode", { in: "SourceGraphic" })
              ]
            })
          ]
        })
      }),
      u.jsxs("g", {
        transform: "translate(49.65 50)",
        stroke: "rgba(56,189,248,0.14)",
        children: [
          u.jsx("ellipse", { rx: "4", ry: "18" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(45)" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(90)" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(135)" }),
          u.jsx("circle", { cx: "0", cy: "-18", r: "18" }),
          u.jsx("circle", { cx: "18", cy: "0", r: "18" }),
          u.jsx("circle", { cx: "0", cy: "18", r: "18" }),
          u.jsx("circle", { cx: "-18", cy: "0", r: "18" }),
          u.jsx("polygon", { points: "0,-48 9,-38 -9,-38" }),
          u.jsx("polygon", { points: "48,0 38,-9 38,9" }),
          u.jsx("polygon", { points: "0,48 -9,38 9,38" }),
          u.jsx("polygon", { points: "-48,0 -38,9 -38,-9" })
        ]
      }),
      u.jsxs("g", {
        transform: "translate(50.35 50)",
        stroke: "rgba(232,121,249,0.14)",
        children: [
          u.jsx("ellipse", { rx: "4", ry: "18" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(45)" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(90)" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(135)" }),
          u.jsx("circle", { cx: "0", cy: "-18", r: "18" }),
          u.jsx("circle", { cx: "18", cy: "0", r: "18" }),
          u.jsx("circle", { cx: "0", cy: "18", r: "18" }),
          u.jsx("circle", { cx: "-18", cy: "0", r: "18" }),
          u.jsx("polygon", { points: "0,-48 9,-38 -9,-38" }),
          u.jsx("polygon", { points: "48,0 38,-9 38,9" }),
          u.jsx("polygon", { points: "0,48 -9,38 9,38" }),
          u.jsx("polygon", { points: "-48,0 -38,9 -38,-9" })
        ]
      }),
      u.jsxs("g", {
        transform: "translate(50 50)",
        stroke: "#5f5f5f",
        filter: "url(#mandala-soft-glow)",
        children: [
          u.jsx("ellipse", { rx: "4", ry: "18" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(45)" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(90)" }),
          u.jsx("ellipse", { rx: "4", ry: "18", transform: "rotate(135)" }),
          u.jsx("circle", { cx: "0", cy: "-18", r: "18" }),
          u.jsx("circle", { cx: "18", cy: "0", r: "18" }),
          u.jsx("circle", { cx: "0", cy: "18", r: "18" }),
          u.jsx("circle", { cx: "-18", cy: "0", r: "18" }),
          positions.map(([cx, cy], index) =>
            u.jsxs(
              "g",
              {
                role: "button",
                tabIndex: state.busy ? -1 : 0,
                onClick: roll,
                onKeyDown: keyRoll,
                "aria-label": "Spin " + state.mode,
                style: { cursor: state.busy ? "wait" : "pointer" },
                children: [
                  u.jsx("title", { children: "Spin " + state.mode }),
                  u.jsx("circle", {
                    cx,
                    cy,
                    r: "4.1",
                    fill: rgba(colors[index], 0.09),
                    stroke: "#5f5f5f",
                    strokeWidth: 1.1
                  }),
                  u.jsx("circle", { cx, cy, r: "1.9", fill: "#737373" })
                ]
              },
              index
            )
          ),
          u.jsx("polygon", { points: "0,-48 9,-38 -9,-38" }),
          u.jsx("polygon", { points: "48,0 38,-9 38,9" }),
          u.jsx("polygon", { points: "0,48 -9,38 9,38" }),
          u.jsx("polygon", { points: "-48,0 -38,9 -38,-9" }),
          u.jsx("polygon", { points: "-31,-31 -20,-31 -31,-20" }),
          u.jsx("polygon", { points: "31,-31 20,-31 31,-20" }),
          u.jsx("polygon", { points: "31,31 20,31 31,20" }),
          u.jsx("polygon", { points: "-31,31 -20,31 -31,20" })
        ]
      }),
      u.jsxs("g", {
        transform: "translate(50 50)",
        children: [
          arrows.map((points, index) => {
            const color = colors[index],
              active = state.highlight === index;
            return u.jsxs(
              "g",
              {
                role: "button",
                tabIndex: state.busy ? -1 : 0,
                onClick: roll,
                onKeyDown: keyRoll,
                style: { cursor: state.busy ? "wait" : "pointer" },
                "aria-label": "Spin " + state.mode,
                children: [
                  u.jsx("title", { children: "Spin " + state.mode }),
                  u.jsx("polygon", {
                    points,
                    fill: rgba(color, active ? 0.22 : 0.08),
                    stroke: active ? color : rgba(color, 0.48),
                    strokeWidth: active ? 2.6 : 1.45,
                    style: active ? { filter: `drop-shadow(0 0 8px ${rgba(color, 0.55)})` } : void 0
                  })
                ]
              },
              index
            );
          }),
          u.jsxs("g", {
            role: "button",
            tabIndex: state.busy ? -1 : 0,
            onClick: roll,
            onKeyDown: keyRoll,
            "aria-label": "Spin " + state.mode,
            style: { cursor: state.busy ? "wait" : "pointer" },
            children: [
              u.jsx("title", { children: "Spin " + state.mode }),
              u.jsx("circle", {
                cx: "0",
                cy: "0",
                r: "6.2",
                fill: state.rolling ? "rgba(250, 204, 21, 0.12)" : "rgba(255,255,255,0.025)",
                stroke: state.rolling ? "#fde047" : "rgba(163,163,163,0.28)",
                strokeWidth: "1.1",
                style: state.rolling
                  ? { animation: "mandalaCenterPulse 0.42s ease-in-out infinite" }
                  : void 0
              }),
              u.jsx("circle", {
                cx: "0",
                cy: "0",
                r: "2.5",
                fill: state.rolling ? "#facc15" : "rgba(212,212,212,0.42)"
              }),
              u.jsx("circle", {
                cx: "0",
                cy: "0",
                r: "1.1",
                fill: state.rolling ? "#fff7ae" : "rgba(255,255,255,0.75)"
              })
            ]
          })
        ]
      })
    ]
  });
}
function hse() {
  const h = P.createElement,
    s = P.useSyncExternalStore(__XenWheel.subscribe, __XenWheel.snapshot, __XenWheel.snapshot);
  P.useEffect(() => () => __XenWheel.stop(), []);
  const button = (/** @type {string} */ text, action, title = text) =>
    h(
      "button",
      {
        type: "button",
        title,
        "aria-label": title,
        onClick: action,
        disabled: s.busy || !s.candidate,
        className: "xen-wheel-r3-button"
      },
      text
    );
  const colors = {
    Session: "#fb7185",
    "Melodic Loop": "#38bdf8",
    Entrophon: "#c084fc",
    Nodal: "#2dd4bf"
  };
  const meta = s.candidate
    ? s.mode === "Session"
      ? "Session · " + s.candidate.length + " parts"
      : s.mode === "Melodic Loop"
        ? "4 bars · " +
          s.candidate.composer.tuning +
          " · " +
          s.candidate.composer.notes.length +
          " notes"
        : s.mode === "Entrophon"
          ? s.played
            ? s.candidate.config.waveform + " · " + s.candidate.config.filterType
            : "Entrophon · ready"
          : s.played
            ? s.candidate.nodes
                .map((n) => n.role)
                .slice(0, 2)
                .join(" · ")
            : "Nodal · ready"
    : s.mode + " · ready";
  const actions =
    s.mode === "Session"
      ? [
          button(
            "Preview",
            __XenWheel.preview,
            "Load Session Preview (no playback) and scroll to instrument"
          ),
          button("Return", __XenWheel.back),
          button("Keep", __XenWheel.keep)
        ]
      : s.mode === "Melodic Loop"
        ? [
            button("▶", __XenWheel.preview, "Play four bars once"),
            button("Melodic Loop", __XenWheel.showInMelodicLoop, "Show in Melodic Loop"),
            button("Spectral Forge", __XenWheel.sendToSpectralForge, "Send to Spectral Forge")
          ]
        : [
            button("▶", __XenWheel.preview, "Play once"),
            button("Save", __XenWheel.save, "Save instrument to " + s.mode + " library")
          ];
  return h(
    "section",
    { "data-xen-wheel": true, className: "xen-wheel-shell" },
    h(
      "div",
      { "data-xen-wheel-heading": true, className: "mt-1 text-center" },
      h(
        "div",
        {
          className: "text-[20px] font-semibold leading-tight tracking-[0.015em] text-neutral-100"
        },
        "Wheel of Fortune"
      ),
      h(
        "div",
        { className: "mt-0.5 text-[12px] leading-tight tracking-[0.075em] text-neutral-400" },
        "Randomizer"
      )
    ),
    h("div", { className: "xen-wheel-mandala-stage" }, h(__XenWheelMandala, { state: s })),
    h(
      "div",
      { className: "xen-wheel-mode-grid", role: "group", "aria-label": "Random Wheel mode" },
      __XenWheel.modes.map((mode) =>
        h(
          "button",
          {
            key: mode,
            type: "button",
            "data-wheel-mode": mode.toLowerCase().replace(/\s+/g, "-"),
            "aria-pressed": mode === s.mode,
            onClick: () => __XenWheel.setMode(mode),
            style: { "--xen-wheel-mode-ink": colors[mode] },
            className: "xen-wheel-mode-button",
            title: mode
          },
          mode
        )
      )
    ),
    !s.activated
      ? h(
          "button",
          {
            type: "button",
            className: "xen-wheel-r4-primary",
            onClick: __XenWheel.roll,
            disabled: s.busy,
            "aria-label": "Randomize " + s.mode
          },
          "Randomize"
        )
      : h(
          "div",
          {
            className: "xen-wheel-r3-actionline",
            role: "group",
            "aria-label": "Randomizer results and actions"
          },
          h(
            "span",
            { className: "xen-wheel-r3-info", title: s.message || meta, role: "status" },
            s.message || meta
          ),
          h("div", { className: "xen-wheel-r3-tools" }, actions),
          h(
            "button",
            {
              type: "button",
              className: "xen-wheel-r3-reroll",
              title: "Reroll " + s.mode,
              "aria-label": "Reroll " + s.mode,
              disabled: s.busy,
              onClick: __XenWheel.roll
            },
            s.busy ? "…" : "↻"
          )
        )
  );
}
// S1/P2B: the menu owns the explicit Entrophon/Classic return path.
// Set the same explicit source for live Wave and Enter-Hold.
function __xenChooseWaveStarterSource(next, { selectPreset, setNParams, setWaveEnabled }) {
  if (typeof __XenSoundTrace !== "undefined")
    __XenSoundTrace.request("wave", next, { via: "Wave Starter Sound menu" });
  if (typeof next === "string" && next.startsWith("entrophon:")) {
    if (!entrophonLiveDefinition(next)) throw new Error("Saved Entrophon sound missing");
    selectPreset(next);
    setNParams({ waveStarterHoldSoundPreset: next });
    setWaveEnabled(true);
    return next;
  }
  if (typeof __XenSynthRegistry !== "undefined") {
    __XenSynthRegistry.dropExcept("wave", next);
    if (__XenSynthRegistry.isDirectProvider(next)) {
      selectPreset(next);
      setNParams({ waveStarterHoldSoundPreset: next });
      setWaveEnabled(true);
      __XenSynthRegistry.warm("wave", next);
      return next;
    }
  } else {
    if (!(typeof next === "string" && next.startsWith("psylab:"))) __XenPsyLab.drop("wave");
    if (typeof next === "string" && next.startsWith("psylab:")) {
      /* ROOM5-10: Psy Lab voice; load the engine now so the first note does not wait for it */
      selectPreset(next);
      setNParams({ waveStarterHoldSoundPreset: next });
      setWaveEnabled(true);
      __XenPsyLab.warm("wave", next);
      return next;
    }
  }
  if (next === "entrophon") {
    const current = Ew("wave");
    dG("wave", { enabled: true, ...(current.engineAmount <= 1e-4 ? { engineAmount: 1 } : {}) });
    selectPreset("entrophon");
    setNParams({ waveStarterHoldSoundPreset: "entrophon" });
    setWaveEnabled(true);
    return "entrophon";
  }
  selectPreset(next);
  setNParams({ waveStarterHoldSoundPreset: next });
  return next;
}
// P3B2: Keyboard chooses its own source. Do not write the Wave Starter source
// or globally enable Wave Entrophon: both inputs must be independently reversible.
function __xenChooseKeyboardSource(next, { setNParams }) {
  if (typeof __XenSoundTrace !== "undefined")
    __XenSoundTrace.request("keyboard", next, { via: "Keyboard Sound menu" });
  if (typeof __XenSynthRegistry !== "undefined") {
    __XenSynthRegistry.dropExcept("keyboard", next);
    if (__XenSynthRegistry.isDirectProvider(next)) {
      setNParams({ keyboardHoldSoundPreset: next });
      __XenSynthRegistry.warm("keyboard", next);
      return next;
    }
  } else {
    if (typeof next === "string" && next.startsWith("psylab:")) {
      setNParams({ keyboardHoldSoundPreset: next });
      __XenPsyLab.warm("keyboard", next);
      return next;
    }
    __XenPsyLab.drop("keyboard");
  }
  if (next === "entrophon") {
    const current = Ew("wave");
    if (current.engineAmount <= 1e-4) dG("wave", { engineAmount: 1 });
  }
  setNParams({ keyboardHoldSoundPreset: next });
  return next;
}
/* MOD-SYNTH-01: Particles chooses its own source with the same dropExcept/warm lifecycle as Wave Starter & Keyboard. */
function __xenChooseParticleSource(next, { setNParams, preview }) {
  if (typeof __XenSoundTrace !== "undefined")
    __XenSoundTrace.request("particle", next, { via: "Particle Sound menu" });
  if (typeof __XenSynthRegistry !== "undefined") {
    __XenSynthRegistry.dropExcept("particle", next);
    if (__XenSynthRegistry.isDirectProvider(next)) __XenSynthRegistry.warm("particle", next);
  }
  setNParams({ particlePreset: next });
  if (typeof preview === "function") preview(next);
  return next;
}
// Display the branch the Wave renderer will actually use. Nodal and samples
// have their own renderer and take precedence over the global Entrophon flag.
function __xenWaveStarterMenuValue(/** @type {string | undefined | null} */ preset) {
  return typeof preset === "string" && preset ? preset : __XenFactoryStartSounds.waveStarter;
}
function fse(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ {
  nParamsUI: e,
  updateNParams: t,
  setParticleSystem: __setParticleSystem,
  setChurchMode: __setChurchMode,
  dronePresets: n,
  particlePresets: r,
  waveSoundPresets: a,
  waveTimbreGradientPresets: o,
  waveVolumeGradientPresets: i,
  particleGradientPresets: s,
  waveOvertoneModes: l,
  waveOvertoneArpRates: c,
  waveOvertoneArpPatterns: d,
  droneJiOvertones: p,
  waveOvertoneMixPresets: f,
  waveDecayPresets: b,
  activeParticleNodes: I,
  agentKeys: E,
  particleVolumeMax: F,
  waveSoundPreset: L,
  waveSoundEnabled: B,
  setWaveSoundEnabled: O,
  waveSoundVolume: T,
  setWaveSoundVolume: _,
  activeOvertoneMixer: G,
  setActiveOvertoneMixer: j,
  selectedWaveOvertonePreset: N,
  setSelectedWaveOvertonePreset: W,
  onDronePresetChange: V,
  particleSampleProfileMode: U,
  onParticleSampleProfileModeChange: H,
  onParticlePresetChange: q,
  onWaveSoundPresetChange: K,
  onApplyWaveOvertonePreset: Y,
  onSetWaveOvertone: J,
  onSetDroneOvertone: Z,
  onToggleNexusAgent: te,
  onSetAllNexusAgents: __setAllAgents,
  onHotkeyModeChange: __setMode,
  onSetNexusAgentVolume: X,
  hexToRgba: ie,
  holdTunePreviewRuntime: __holdPreviewRuntime
}) {
  P.useSyncExternalStore(
    __XenKeyboardLayout.subscribe,
    __XenKeyboardLayout.getSnapshot,
    __XenKeyboardLayout.getSnapshot
  );
  const [de, oe] = P.useState("wellenstart"),
    [__psyNote, __psyNoteSet] = P.useState(""),
    __psyTimer = P.useRef(0),
    __xenPsyNoteSet = (/** @type {string} */ m) => {
      __psyNoteSet(m);
      clearTimeout(__psyTimer.current);
      __psyTimer.current = setTimeout(() => __psyNoteSet(""), 3200);
    },
    [__entMenuRevision, __refreshEntMenu] = P.useState(0);
  P.useEffect(() => Kie(() => __refreshEntMenu((re) => re + 1)), []);
  const ue = a.filter((re) => re.groupId !== "samples"),
    fe = a.filter((re) => re.groupId === "samples");
  return u.jsxs("div", {
    className: "xen-mainroom-sonic-map",
    children: [
      u.jsxs("section", {
        className: "xen-mainroom-particle-band",
        children: [
          u.jsxs("div", {
            className: "xen-particle-hotkeys",
            children: [
              u.jsx("strong", { className: "xen-particle-header", children: "Particles" }),
              u.jsxs("div", {
                className: "xen-particle-tuning",
                children: [
                  u.jsxs("label", {
                    className: "xen-particle-tuning-field",
                    title: "Particle Mode · the scale the particles play in (keys N / M)",
                    children: [
                      u.jsx("span", { children: "Particle Mode:" }),
                      u.jsx("select", {
                        value: e.churchMode,
                        onChange: (re) => __setChurchMode?.(re.target.value),
                        "aria-label": "Particle Mode",
                        children: Ka(e.particleSystem).map((re) =>
                          u.jsx("option", { value: re.value, children: re.label }, re.value)
                        )
                      })
                    ]
                  }),
                  u.jsxs("label", {
                    className: "xen-particle-tuning-field",
                    title: "Particle System · the tuning of the particles (keys - / _)",
                    children: [
                      u.jsx("span", { children: "Particle System:" }),
                      u.jsxs("select", {
                        value: e.particleSystem,
                        onChange: (re) => __setParticleSystem?.(re.target.value),
                        "aria-label": "Particle System",
                        children: [
                          u.jsx("option", { value: "ji", children: "Just Intonation" }),
                          u.jsx("option", { value: "12edo", children: "12 EDO" }),
                          u.jsx("option", { value: "bp", children: "Bohlen-Pierce (13-TET)" })
                        ]
                      })
                    ]
                  })
                ]
              }),
              u.jsxs("label", {
                className: "xen-sample-particle-mode-inline",
                title: "Switches only sample particles, not Wave Starter or Melodic Loop.",
                children: [
                  u.jsx("span", { className: "sr-only", children: "Sample Particle Mode" }),
                  u.jsxs("select", {
                    value: U,
                    onChange: (re) => H(re.target.value),
                    "aria-label": "Sample Particle Mode",
                    title:
                      "Switches only sample particles, not Wave Starter or Melodic Loop. Current: DB-v2, decoupled up to 0.8 s. Legacy 90-40: short original particle envelope.",
                    children: [
                      u.jsx("option", { value: "current_db_v2", children: "Current" }),
                      u.jsx("option", { value: "legacy_90_40", children: "Legacy 90-40" })
                    ]
                  })
                ]
              }),
              u.jsxs("div", {
                className: "xen-particle-mass-controls",
                role: "group",
                "aria-label": "Particle mute all",
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: () => __setAllAgents?.(true),
                    disabled: !__setAllAgents,
                    children: "All on"
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: () => __setAllAgents?.(false),
                    disabled: !__setAllAgents,
                    children: "All off"
                  })
                ]
              })
            ]
          }),
          u.jsx("div", {
            className: "grid grid-cols-1 sm:grid-cols-2 gap-2",
            children: I.map((re, le) => {
              const Ae = e.agentEnabled[le] ?? !0,
                ce = e.agentVolumes[le] ?? 1;
              return u.jsxs(
                "div",
                {
                  className:
                    "xen-particle-mix-row border border-amber-500/50 bg-amber-950/10 px-2 py-1 text-left text-xs text-amber-100",
                  children: [
                    u.jsx("button", {
                      type: "button",
                      onClick: () => te(le),
                      className: `inline-block h-4 w-4 border ${Ae ? "bg-emerald-400 border-emerald-200" : "bg-neutral-900 border-emerald-600"}`,
                      "aria-label": `${re.label}`
                    }),
                    u.jsx("span", { className: "min-w-10 text-amber-100", children: re.label }),
                    u.jsxs("label", {
                      className: "xen-performance-level",
                      children: [
                        u.jsx("span", { children: "Volume" }),
                        u.jsx(__XenRange, {
                          type: "range",
                          min: "0",
                          max: "1.5",
                          step: "0.01",
                          value: ce,
                          onChange: (ge) => X(le, parseFloat(ge.target.value)),
                          className: "h-1 w-full cursor-pointer",
                          "aria-label": `${re.label} Volume`
                        })
                      ]
                    }),
                    u.jsx(__PerformancePan, {
                      kind: "particle:" + le,
                      label: re.label,
                      disabled: !__XenPerformanceCatalog.canPan("particle", e.particlePreset)
                    }),
                    u.jsx("span", {
                      className: `xen-particle-keycap ${e.resonanceHotkeyMode === "particle-classic" ? "" : "xen-particle-keycap--inactive"}`,
                      "aria-hidden": e.resonanceHotkeyMode !== "particle-classic",
                      children:
                        e.resonanceHotkeyMode === "particle-classic"
                          ? (__XenKeyboardLayout.keycaps()[le] ?? E[le] ?? "-")
                          : "·"
                    })
                  ]
                },
                re.label
              );
            })
          })
        ]
      }),
      u.jsx("section", {
        className: "xen-mainroom-voice-zone",
        children: u.jsx(lse, { gridBase: e.gridBase, gridTuning: e.gridTuning, waveSoundPreset: L })
      }),
      u.jsx("section", { className: "xen-mainroom-wheel-zone", children: u.jsx(hse, {}) }),
      u.jsxs("section", {
        className: "xen-mainroom-wave-zone",
        children: [
          u.jsxs("div", {
            className: "grid grid-cols-2 gap-2",
            children: [
              u.jsxs("div", {
                className: "border border-neutral-800 bg-neutral-950/40 px-3 py-2 rounded-sm",
                children: [
                  u.jsxs("div", {
                    className: "flex items-center justify-between gap-3 mb-2",
                    children: [
                      u.jsxs("label", {
                        className:
                          "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                        children: [
                          u.jsx("input", {
                            type: "checkbox",
                            checked: e.waveTimbreGradientEnabled,
                            onChange: (re) => t({ waveTimbreGradientEnabled: re.target.checked })
                          }),
                          "Wave Starter Timbre Gradient X"
                        ]
                      }),
                      u.jsx("span", {
                        className: `text-[10px] uppercase tracking-widest ${e.waveTimbreGradientEnabled ? "text-cyan-300" : "text-neutral-500"}`,
                        children: e.waveTimbreGradientEnabled ? "active" : "inactive"
                      })
                    ]
                  }),
                  u.jsx("select", {
                    value: e.waveTimbreGradientX,
                    onChange: (re) => t({ waveTimbreGradientX: re.target.value }),
                    className:
                      "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                    children: o.map((re) =>
                      u.jsx(
                        "option",
                        { value: re.value, children: re.label },
                        `wave-grad-${re.value}`
                      )
                    )
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-[10px] text-neutral-500",
                    children: "Responds to the X axis of Wave Starter and keyboard."
                  })
                ]
              }),
              u.jsxs("div", {
                className: "border border-neutral-800 bg-neutral-950/40 px-3 py-2 rounded-sm",
                children: [
                  u.jsxs("div", {
                    className: "flex items-center justify-between gap-3 mb-2",
                    children: [
                      u.jsxs("label", {
                        className:
                          "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
                        children: [
                          u.jsx("input", {
                            type: "checkbox",
                            checked: e.waveVolumeGradientEnabled,
                            onChange: (re) => t({ waveVolumeGradientEnabled: re.target.checked })
                          }),
                          "Wave Starter Volume Gradient X"
                        ]
                      }),
                      u.jsx("span", {
                        className: `text-[10px] uppercase tracking-widest ${e.waveVolumeGradientEnabled ? "text-cyan-300" : "text-neutral-500"}`,
                        children: e.waveVolumeGradientEnabled ? "active" : "inactive"
                      })
                    ]
                  }),
                  u.jsx("select", {
                    value: e.waveVolumeGradientX,
                    onChange: (re) => t({ waveVolumeGradientX: re.target.value }),
                    className:
                      "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                    children: i.map((re) =>
                      u.jsx(
                        "option",
                        { value: re.value, children: re.label },
                        `wave-vol-grad-${re.value}`
                      )
                    )
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-[10px] text-neutral-500",
                    children:
                      "Optional X-axis volume gradient: quieter on the left or quieter on the right."
                  })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className: "grid grid-cols-2 gap-2",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsx("label", {
                    className: "block text-xs text-neutral-400 mb-1",
                    children: "Particle Color Gradient X"
                  }),
                  u.jsx("select", {
                    value: e.particleGradientX,
                    onChange: (re) => t({ particleGradientX: re.target.value }),
                    className:
                      "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                    children: s.map((re) =>
                      u.jsx("option", { value: re.value, children: re.label }, `x-${re.value}`)
                    )
                  })
                ]
              }),
              u.jsxs("div", {
                children: [
                  u.jsx("label", {
                    className: "block text-xs text-neutral-400 mb-1",
                    children: "Particle Color Gradient Y"
                  }),
                  u.jsx("select", {
                    value: e.particleGradientY,
                    onChange: (re) => t({ particleGradientY: re.target.value }),
                    className:
                      "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                    children: s.map((re) =>
                      u.jsx("option", { value: re.value, children: re.label }, `y-${re.value}`)
                    )
                  })
                ]
              })
            ]
          }),
          u.jsxs("label", {
            className: "flex items-center gap-2 cursor-pointer text-sm text-neutral-300",
            children: [
              u.jsx("input", {
                type: "checkbox",
                checked: e.waveOvertonesEnabled,
                onChange: (re) => t({ waveOvertonesEnabled: re.target.checked })
              }),
              "Wave Starter Overtones Enabled"
            ]
          }),
          G === "waves" &&
            u.jsxs("div", {
              className: "grid grid-cols-2 gap-2",
              children: [
                u.jsxs("div", {
                  children: [
                    u.jsx("label", {
                      className: "block text-xs text-neutral-400 mb-1",
                      children: "Overtone Mode"
                    }),
                    u.jsx("select", {
                      value: e.waveOvertoneMode,
                      onChange: (re) => t({ waveOvertoneMode: re.target.value }),
                      className:
                        "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                      children: l.map((re) =>
                        u.jsx("option", { value: re.value, children: re.label }, re.value)
                      )
                    })
                  ]
                }),
                u.jsxs("div", {
                  children: [
                    u.jsx("label", {
                      className: "block text-xs text-neutral-400 mb-1",
                      children: "Arp Grid"
                    }),
                    u.jsx("select", {
                      value: String(e.waveOvertoneArpRate),
                      onChange: (re) => t({ waveOvertoneArpRate: parseInt(re.target.value, 10) }),
                      className:
                        "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                      children: c.map((re) =>
                        u.jsxs(
                          "option",
                          { value: re, children: [re, "stel"] },
                          `wave-overtone-arp-${re}`
                        )
                      )
                    })
                  ]
                }),
                u.jsxs("div", {
                  children: [
                    u.jsx("label", {
                      className: "block text-xs text-neutral-400 mb-1",
                      children: "Arp Pattern"
                    }),
                    u.jsx("select", {
                      value: e.waveOvertoneArpPattern,
                      onChange: (re) => t({ waveOvertoneArpPattern: re.target.value }),
                      className:
                        "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                      children: d.map((re) =>
                        u.jsx("option", { value: re.value, children: re.label }, re.value)
                      )
                    })
                  ]
                }),
                u.jsxs("div", {
                  children: [
                    u.jsxs("label", {
                      className: "block text-xs text-neutral-400 mb-1",
                      children: ["Arp Steps:", e.waveOvertoneArpSteps]
                    }),
                    u.jsx(__XenRange, {
                      type: "range",
                      min: "2",
                      max: "16",
                      step: "1",
                      value: e.waveOvertoneArpSteps,
                      onChange: (re) => t({ waveOvertoneArpSteps: parseInt(re.target.value, 10) }),
                      className: "w-full cursor-pointer"
                    })
                  ]
                })
              ]
            }),
          u.jsxs("div", {
            children: [
              u.jsxs("label", {
                className: "block text-xs text-neutral-400 mb-1",
                children: ["Wave Radius:", (e.waveRadius ?? 1).toFixed(2), "x"]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0.35",
                max: "2.2",
                step: "0.01",
                value: e.waveRadius ?? 1,
                onChange: (re) => t({ waveRadius: parseFloat(re.target.value) }),
                className: "w-full cursor-pointer"
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "block text-xs text-neutral-400 mb-1",
                children: "Wave Decay"
              }),
              u.jsx("select", {
                value: e.waveDecay ?? "linear",
                onChange: (re) => t({ waveDecay: re.target.value }),
                className:
                  "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                children: b.map((re) =>
                  u.jsx("option", { value: re.value, children: re.label }, re.value)
                )
              })
            ]
          })
        ]
      }),
      u.jsxs("section", {
        className: "xen-mainroom-hold-zone",
        children: [
          u.jsxs("div", {
            className: "xen-thunder-header",
            children: [
              u.jsx("strong", { children: "Thunder Mode" }),
              u.jsxs("div", {
                className: "xen-thunder-actions",
                children: [
                  u.jsx("button", {
                    type: "button",
                    className: "xen-thunder-root-reset",
                    "aria-label": "Root Reset",
                    title:
                      "Reset all Keyboard-Hold and Enter-Hold pitch offsets to the root (0 cents). Mute and patterns stay unchanged.",
                    onClick: () => {
                      const kb = Array.isArray(e.keyboardHoldPitchCents)
                        ? e.keyboardHoldPitchCents
                        : [];
                      const en = Array.isArray(e.waveStarterHoldPitchCents)
                        ? e.waveStarterHoldPitchCents
                        : [];
                      if (
                        !kb.some((x) => Number.isFinite(x) && x !== 0) &&
                        !en.some((x) => Number.isFinite(x) && x !== 0)
                      )
                        return;
                      t({
                        keyboardHoldPitchCents: kb.map(() => 0),
                        waveStarterHoldPitchCents: en.map(() => 0)
                      });
                    },
                    children: "Root Reset"
                  }),
                  u.jsx("button", {
                    type: "button",
                    role: "switch",
                    "aria-label": "Quantize Gestural Attack",
                    "aria-checked": e.thunderQuantizeGestureAttack === true,
                    title:
                      "Quantize Gestural Attack: ON starts each new Keyboard/Enter gesture on the next selected slot. Each key keeps its own pattern and pitch shifts; use more slots for finer timing. OFF keeps your natural timing (factory default).",
                    className:
                      "xen-thunder-switch xen-thunder-quantize " +
                      (e.thunderQuantizeGestureAttack === true ? "is-on" : "is-off"),
                    onClick: () =>
                      t({ thunderQuantizeGestureAttack: e.thunderQuantizeGestureAttack !== true }),
                    children: "Q"
                  }),
                  /* THUNDER-ONE: timing of the pulses: Exact (the audio clock of the gesture plays every step, Nodal's mechanism for every synth; default) or Loose (the old main-thread timing, kept on purpose) */
                  u.jsx("button", {
                    type: "button",
                    role: "switch",
                    "aria-label": "Exact Thunder timing",
                    "aria-checked": e.thunderTiming !== "loose",
                    "data-xen-thunder-timing": e.thunderTiming === "loose" ? "loose" : "exact",
                    title:
                      e.thunderTiming === "loose"
                        ? 'Thunder timing: LOOSE. The old timing: every pulse is started by the main thread when it is due, so it wavers by a few milliseconds (more with slot volumes or microtiming). Kept on purpose as a playable "feature bug". Click for Exact.'
                        : "Thunder timing: EXACT (default). From the first pulse on, the audio clock of the gesture plays every step, sample-accurate: Nodal's mechanism, now for every synth (slot volumes, microtiming and pitch steps included). Click for the old, looser timing.",
                    className:
                      "xen-thunder-switch xen-thunder-timing " +
                      (e.thunderTiming === "loose" ? "is-off" : "is-on"),
                    onClick: () =>
                      t({ thunderTiming: e.thunderTiming === "loose" ? "exact" : "loose" }),
                    children: e.thunderTiming === "loose" ? "Loose" : "Exact"
                  }),
                  (() => {
                    const lane = de,
                      snd =
                        lane === "klaviatur"
                          ? e.keyboardHoldSoundPreset
                          : e.waveStarterHoldSoundPreset,
                      holdLocked =
                        typeof __XenSynthRegistry !== "undefined"
                          ? !__XenSynthRegistry.supportsHold(snd)
                          : false,
                      on =
                        !holdLocked &&
                        (lane === "klaviatur"
                          ? (e.thunderKeyboardEnabled ?? e.thunderModeEnabled) !== false
                          : e.thunderModeEnabled !== false),
                      name = lane === "klaviatur" ? "Keyboard" : "Enter / Wave Starter",
                      tag = lane === "klaviatur" ? "(K)" : "(E)";
                    return u.jsxs("span", {
                      className: "xen-thunder-lane-wrap",
                      children: [
                        u.jsx("button", {
                          type: "button",
                          role: "switch",
                          "aria-label": "Thunder Mode " + name,
                          "aria-checked": on,
                          "aria-disabled": holdLocked || void 0,
                          title: holdLocked
                            ? "This synth provider does not support Hold patterns; " +
                              name +
                              " plays one note per press."
                            : "Thunder Mode for the open tab: " +
                              name +
                              " is " +
                              (on
                                ? "ON: repeating pattern attacks with real muted steps (rhythmic gate-chopping for sustained & VST3 synths). Switch off for one natural note per press."
                                : "OFF: one note per press with its natural decay; Hold patterns are inactive for this input.") +
                              " The other tab keeps its own setting.",
                          className:
                            (on ? "xen-thunder-switch is-on" : "xen-thunder-switch is-off") +
                            " xen-thunder-lane-switch" +
                            (holdLocked ? " is-locked" : ""),
                          onClick: () => {
                            if (holdLocked) {
                              __xenPsyNoteSet("This synth does not support Hold patterns");
                              return;
                            }
                            t(
                              lane === "klaviatur"
                                ? {
                                    thunderKeyboardEnabled: !on,
                                    thunderModeEnabled: e.thunderModeEnabled !== false
                                  }
                                : {
                                    thunderModeEnabled: !on,
                                    thunderKeyboardEnabled:
                                      (e.thunderKeyboardEnabled ?? e.thunderModeEnabled) !== false
                                  }
                            );
                          },
                          children: (on ? "ON " : "OFF ") + tag
                        }),
                        __psyNote
                          ? u.jsx("span", {
                              className: "xen-thunder-note",
                              role: "status",
                              children: __psyNote
                            })
                          : null
                      ]
                    });
                  })()
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className: "xen-hold-pattern-tabs",
            role: "tablist",
            "aria-label": "Thunder Mode Hold Pattern Editor",
            children: [
              u.jsx(R4, {
                holdPlan: e.keyboardHoldPlan ?? null,
                onHoldPlanChange: (re) => t({ keyboardHoldPlan: re }),
                onRestoreGrid: (g) =>
                  t({
                    gridTuning: g.tuningId,
                    gridMode: g.modeId,
                    gridBase: g.gridBaseHz,
                    manualGridMutedSteps: g.mainMutedDegrees.slice(),
                    manualGridStepOffsets: g.mainStepOffsets.slice()
                  }),
                title: "Keyboard-Hold Pattern",
                laneLabel: "Keyboard",
                segments: e.keyboardHoldSegments ?? 24,
                customSegments: e.keyboardHoldCustomSegments ?? 48,
                referenceBars: e.keyboardHoldReferenceBars ?? 1,
                patternSteps: e.keyboardHoldPatternSteps,
                pitchCents: e.keyboardHoldPitchCents,
                slotVolumes: e.keyboardHoldSlotVolumes,
                microtiming: e.keyboardHoldMicrotiming,
                onPitchChange: (re) => t({ keyboardHoldPitchCents: re }),
                onVolumeChange: (re) => t({ keyboardHoldSlotVolumes: re }),
                onMicrotimingChange: (re) => t({ keyboardHoldMicrotiming: re }),
                onMemoryLoad: (re) =>
                  t({
                    keyboardHoldSegments: re.slots,
                    keyboardHoldCustomSegments: re.slots,
                    keyboardHoldReferenceBars: re.referenceBars,
                    keyboardHoldPatternSteps: re.muteSteps.slice(),
                    keyboardHoldPitchCents: re.pitchCents.slice(),
                    keyboardHoldSlotVolumes: __xenHoldVolumeVector(re.slotVolumes, re.slots),
                    keyboardHoldMicrotiming: __xenHoldMicroVector(re.microtiming, re.slots)
                  }),
                previewRuntime: __holdPreviewRuntime,
                tuningOrigin: {
                  tuningId: e.gridTuning,
                  modeId: e.gridMode,
                  gridBaseHz: e.gridBase,
                  mainMutedDegrees: e.manualGridMutedSteps || [],
                  mainStepOffsets: e.manualGridStepOffsets || []
                },
                open: de === "klaviatur",
                onToggle: () => oe("klaviatur"),
                onSegmentsChange: (re) => t({ keyboardHoldSegments: re }),
                onCustomSegmentsChange: (re) => t({ keyboardHoldCustomSegments: re }),
                onReferenceBarsChange: (re) => t({ keyboardHoldReferenceBars: re }),
                onPatternChange: (re) => t({ keyboardHoldPatternSteps: re })
              }),
              u.jsx(R4, {
                title: "Enter-Hold Pattern",
                laneLabel: "Enter",
                segments: e.waveStarterHoldSegments ?? 24,
                customSegments: e.waveStarterHoldCustomSegments ?? 48,
                referenceBars: e.waveStarterHoldReferenceBars ?? 1,
                patternSteps: e.waveStarterHoldPatternSteps,
                pitchCents: e.waveStarterHoldPitchCents,
                slotVolumes: e.waveStarterHoldSlotVolumes,
                microtiming: e.waveStarterHoldMicrotiming,
                onPitchChange: (re) => t({ waveStarterHoldPitchCents: re }),
                onVolumeChange: (re) => t({ waveStarterHoldSlotVolumes: re }),
                onMicrotimingChange: (re) => t({ waveStarterHoldMicrotiming: re }),
                onMemoryLoad: (re) =>
                  t({
                    waveStarterHoldSegments: re.slots,
                    waveStarterHoldCustomSegments: re.slots,
                    waveStarterHoldReferenceBars: re.referenceBars,
                    waveStarterHoldPatternSteps: re.muteSteps.slice(),
                    waveStarterHoldPitchCents: re.pitchCents.slice(),
                    waveStarterHoldSlotVolumes: __xenHoldVolumeVector(re.slotVolumes, re.slots),
                    waveStarterHoldMicrotiming: __xenHoldMicroVector(re.microtiming, re.slots)
                  }),
                previewRuntime: __holdPreviewRuntime,
                tuningOrigin: {
                  tuningId: e.gridTuning,
                  modeId: e.gridMode,
                  gridBaseHz: e.gridBase,
                  mainMutedDegrees: e.manualGridMutedSteps || [],
                  mainStepOffsets: e.manualGridStepOffsets || []
                },
                open: de === "wellenstart",
                onToggle: () => oe("wellenstart"),
                onSegmentsChange: (re) => t({ waveStarterHoldSegments: re }),
                onCustomSegmentsChange: (re) => t({ waveStarterHoldCustomSegments: re }),
                onReferenceBarsChange: (re) => t({ waveStarterHoldReferenceBars: re }),
                onPatternChange: (re) => t({ waveStarterHoldPatternSteps: re })
              })
            ]
          })
        ]
      }),
      u.jsxs("section", {
        className: "xen-mainroom-overtones-zone",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "block text-xs text-neutral-400 mb-1",
                children:
                  G === "drone" ? "Drone Overtone Waveform" : "Wave Starter Overtone Waveform"
              }),
              u.jsxs("select", {
                value: G === "drone" ? e.droneOvertoneWaveform : e.waveOvertoneWaveform,
                onChange: (re) =>
                  t(
                    G === "drone"
                      ? { droneOvertoneWaveform: re.target.value }
                      : { waveOvertoneWaveform: re.target.value }
                  ),
                className:
                  "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                children: [
                  u.jsx("option", { value: "sine", children: "Sine" }),
                  u.jsx("option", { value: "triangle", children: "Triangle" }),
                  u.jsx("option", { value: "square", children: "Square" }),
                  u.jsx("option", { value: "sawtooth", children: "Sawtooth" })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className: "flex items-center gap-2 text-xs text-neutral-400 uppercase tracking-widest",
            children: [
              u.jsx("button", {
                type: "button",
                onClick: () => j("drone"),
                className: `px-2 py-1 border ${G === "drone" ? "border-fuchsia-400 text-fuchsia-200 bg-fuchsia-950/30" : "border-neutral-700 text-neutral-400"}`,
                children: "Drone Mixer"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => j("waves"),
                className: `px-2 py-1 border ${G === "waves" ? "border-cyan-400 text-cyan-200 bg-cyan-950/30" : "border-neutral-700 text-neutral-400"}`,
                children: "Wave Starter Mixer"
              })
            ]
          }),
          G === "waves" &&
            u.jsxs("div", {
              className: "bg-black/30 p-2 border border-neutral-800",
              children: [
                u.jsxs("div", {
                  className: "flex items-center justify-between gap-2 mb-2",
                  children: [
                    u.jsx("div", {
                      className: "text-[10px] text-neutral-500 uppercase tracking-widest",
                      children: "Wave Starter Overtones"
                    }),
                    u.jsx("span", {
                      className: `text-[10px] uppercase tracking-widest ${e.waveOvertonesEnabled ? "text-cyan-300" : "text-neutral-500"}`,
                      children: e.waveOvertonesEnabled
                        ? `active · ${e.waveOvertoneMode}`
                        : "inactive"
                    })
                  ]
                }),
                u.jsxs("div", {
                  className: "grid grid-cols-1 md:grid-cols-2 gap-2 mb-2",
                  children: [
                    u.jsxs("div", {
                      children: [
                        u.jsxs("label", {
                          className:
                            "block text-[10px] text-neutral-500 uppercase tracking-widest mb-1",
                          children: [
                            "Global-Level: ",
                            Math.round((e.waveOvertoneGlobalLevel ?? 1) * 100),
                            "%"
                          ]
                        }),
                        u.jsx(__XenRange, {
                          type: "range",
                          min: "0",
                          max: "2.5",
                          step: "0.01",
                          value: e.waveOvertoneGlobalLevel ?? 1,
                          onChange: (re) =>
                            t({ waveOvertoneGlobalLevel: parseFloat(re.target.value) }),
                          className: "w-full cursor-pointer"
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      children: [
                        u.jsx("label", {
                          className:
                            "block text-[10px] text-neutral-500 uppercase tracking-widest mb-1",
                          children: "Mix-Preset"
                        }),
                        u.jsxs("div", {
                          className: "flex items-center gap-2",
                          children: [
                            u.jsx("select", {
                              value: N,
                              onChange: (re) => W(re.target.value),
                              className:
                                "w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",
                              children: f.map((re) =>
                                u.jsx(
                                  "option",
                                  { value: re.value, children: re.label },
                                  `wave-overtone-preset-${re.value}`
                                )
                              )
                            }),
                            u.jsx("button", {
                              type: "button",
                              onClick: () => Y(N),
                              className:
                                "px-2 py-1 border border-cyan-700 text-cyan-200 bg-cyan-950/30 text-xs",
                              children: "Load"
                            })
                          ]
                        })
                      ]
                    })
                  ]
                }),
                u.jsx("div", {
                  className:
                    "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-2 gap-y-1 max-h-32 overflow-y-auto pr-1",
                  children: p.map((re) =>
                    u.jsxs(
                      "div",
                      {
                        className:
                          "flex items-center gap-1 bg-neutral-950 px-1 py-0.5 border border-neutral-800",
                        children: [
                          u.jsx("span", {
                            className: "text-[10px] text-neutral-400 w-7",
                            children: re.label
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: e.waveOvertones[re.label] || 0,
                            onChange: (le) => J(re.label, parseFloat(le.target.value)),
                            className: "h-1 w-full cursor-pointer"
                          })
                        ]
                      },
                      `wave-${re.label}`
                    )
                  )
                })
              ]
            }),
          G === "drone" &&
            u.jsxs("div", {
              className: "bg-black/30 p-2 border border-neutral-800",
              children: [
                u.jsx("div", {
                  className: "text-[10px] text-neutral-500 uppercase tracking-widest mb-2",
                  children: "Drone JI Overtones (Mixer)"
                }),
                u.jsx("div", {
                  className:
                    "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-2 gap-y-1 max-h-32 overflow-y-auto pr-1",
                  children: p.map((re) =>
                    u.jsxs(
                      "div",
                      {
                        className:
                          "flex items-center gap-1 bg-neutral-950 px-1 py-0.5 border border-neutral-800",
                        children: [
                          u.jsx("span", {
                            className: "text-[10px] text-neutral-400 w-7",
                            children: re.label
                          }),
                          u.jsx(__XenRange, {
                            type: "range",
                            min: "0",
                            max: "1",
                            step: "0.01",
                            value: e.droneJIOvertones[re.label] || 0,
                            onChange: (le) => Z(re.label, parseFloat(le.target.value)),
                            className: "h-1 w-full cursor-pointer"
                          })
                        ]
                      },
                      re.label
                    )
                  )
                })
              ]
            })
        ]
      })
    ]
  });
}
