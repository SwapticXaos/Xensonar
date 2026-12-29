function MIe() {
  const e = P.useRef(null),
    t = P.useRef(null),
    n = P.useRef(-1),
    r = P.useRef(-1),
    a = P.useRef(367127),
    o = P.useRef(null),
    i = P.useRef(-1),
    s = P.useRef({ id: "", clip: null }),
    l = P.useRef({ clipId: "", barIndex: -1, rootHz: 49 });
  return P.useMemo(
    () => ({
      rhythmForgeDrumPatternRef: e,
      rhythmForgeBassPatternRef: t,
      rhythmForgeDrumBarIndexRef: n,
      rhythmForgeBassBarIndexRef: r,
      rhythmForgeSeedRef: a,
      psyBassPatternRef: o,
      psyBassBarIndexRef: i,
      bassClipPlaybackCacheRef: s,
      bassClipBarRootRef: l
    }),
    []
  );
}
const J9 = 1,
  wIe = Object.freeze({
    dusty_tape: Object.freeze({
      kickPitchStart: 128,
      kickPitchEnd: 38,
      kickDecay: 0.18,
      kickDrive: 1.7,
      kickOsc: "sine",
      kickClickHz: 1580,
      snareToneHz: 180,
      snareNoiseHz: 2400,
      snareOsc: "triangle",
      hatHz: 7600,
      hatDecay: 0.075,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 1,
      hatNoiseMix: 1,
      noiseColor: 0.85,
      clapBursts: 3,
      clapSpacing: 0.012,
      percRatio: 1.33,
      percOsc: "sine",
      percDecay: 0.1
    }),
    membrane_box: Object.freeze({
      kickPitchStart: 112,
      kickPitchEnd: 30,
      kickDecay: 0.22,
      kickDrive: 1.4,
      kickOsc: "sine",
      kickClickHz: 1440,
      snareToneHz: 208,
      snareNoiseHz: 2100,
      snareOsc: "sine",
      hatHz: 6900,
      hatDecay: 0.09,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.86,
      hatNoiseMix: 1.04,
      noiseColor: 0.72,
      clapBursts: 3,
      clapSpacing: 0.013,
      percRatio: 1.18,
      percOsc: "sine",
      percDecay: 0.11
    }),
    glass_metal: Object.freeze({
      kickPitchStart: 142,
      kickPitchEnd: 48,
      kickDecay: 0.14,
      kickDrive: 2.1,
      kickOsc: "triangle",
      kickClickHz: 1920,
      snareToneHz: 250,
      snareNoiseHz: 3600,
      snareOsc: "triangle",
      hatHz: 9800,
      hatDecay: 0.055,
      hatOscA: "triangle",
      hatOscB: "triangle",
      hatMetalMix: 1.18,
      hatNoiseMix: 0.86,
      noiseColor: 1,
      clapBursts: 3,
      clapSpacing: 0.011,
      percRatio: 1.72,
      percOsc: "triangle",
      percDecay: 0.085
    }),
    asphalt_punch: Object.freeze({
      kickPitchStart: 154,
      kickPitchEnd: 41,
      kickDecay: 0.16,
      kickDrive: 2.45,
      kickOsc: "sine",
      kickClickHz: 1980,
      snareToneHz: 196,
      snareNoiseHz: 2820,
      snareOsc: "triangle",
      hatHz: 8400,
      hatDecay: 0.06,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.2,
      hatNoiseMix: 0.82,
      noiseColor: 0.78,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 1.26,
      percOsc: "triangle",
      percDecay: 0.08
    }),
    velvet_breaks: Object.freeze({
      kickPitchStart: 102,
      kickPitchEnd: 28,
      kickDecay: 0.24,
      kickDrive: 1.18,
      kickOsc: "sine",
      kickClickHz: 1260,
      snareToneHz: 164,
      snareNoiseHz: 1820,
      snareOsc: "sine",
      hatHz: 6e3,
      hatDecay: 0.11,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.52,
      hatNoiseMix: 1.08,
      noiseColor: 0.6,
      clapBursts: 3,
      clapSpacing: 0.014,
      percRatio: 1.08,
      percOsc: "sine",
      percDecay: 0.14
    }),
    neon_arc: Object.freeze({
      kickPitchStart: 136,
      kickPitchEnd: 52,
      kickDecay: 0.13,
      kickDrive: 1.95,
      kickOsc: "triangle",
      kickClickHz: 2380,
      snareToneHz: 282,
      snareNoiseHz: 4220,
      snareOsc: "square",
      hatHz: 11e3,
      hatDecay: 0.05,
      hatOscA: "sawtooth",
      hatOscB: "triangle",
      hatMetalMix: 1.42,
      hatNoiseMix: 0.74,
      noiseColor: 1.05,
      clapBursts: 5,
      clapSpacing: 0.007,
      percRatio: 1.88,
      percOsc: "triangle",
      percDecay: 0.068
    }),
    bronze_static: Object.freeze({
      kickPitchStart: 118,
      kickPitchEnd: 34,
      kickDecay: 0.21,
      kickDrive: 1.62,
      kickOsc: "triangle",
      kickClickHz: 1710,
      snareToneHz: 228,
      snareNoiseHz: 3040,
      snareOsc: "triangle",
      hatHz: 8800,
      hatDecay: 0.08,
      hatOscA: "triangle",
      hatOscB: "square",
      hatMetalMix: 1.26,
      hatNoiseMix: 0.92,
      noiseColor: 0.92,
      clapBursts: 4,
      clapSpacing: 0.011,
      percRatio: 1.62,
      percOsc: "triangle",
      percDecay: 0.11
    }),
    resin_tom: Object.freeze({
      kickPitchStart: 96,
      kickPitchEnd: 26,
      kickDecay: 0.26,
      kickDrive: 1.34,
      kickOsc: "sine",
      kickClickHz: 1180,
      snareToneHz: 146,
      snareNoiseHz: 1620,
      snareOsc: "sine",
      hatHz: 5200,
      hatDecay: 0.12,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.4,
      hatNoiseMix: 1.16,
      noiseColor: 0.56,
      clapBursts: 2,
      clapSpacing: 0.016,
      percRatio: 0.94,
      percOsc: "sine",
      percDecay: 0.16
    }),
    paper_spark: Object.freeze({
      kickPitchStart: 126,
      kickPitchEnd: 44,
      kickDecay: 0.15,
      kickDrive: 1.52,
      kickOsc: "triangle",
      kickClickHz: 2120,
      snareToneHz: 214,
      snareNoiseHz: 3380,
      snareOsc: "square",
      hatHz: 9700,
      hatDecay: 0.045,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.98,
      hatNoiseMix: 1.22,
      noiseColor: 1,
      clapBursts: 4,
      clapSpacing: 0.008,
      percRatio: 1.44,
      percOsc: "triangle",
      percDecay: 0.072
    }),
    analog_pressure: Object.freeze({
      kickPitchStart: 118,
      kickPitchEnd: 31,
      kickDecay: 0.3,
      kickDrive: 1.95,
      kickOsc: "sine",
      kickClickHz: 1020,
      snareToneHz: 156,
      snareNoiseHz: 2050,
      snareOsc: "triangle",
      hatHz: 5400,
      hatDecay: 0.115,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.42,
      hatNoiseMix: 0.84,
      noiseColor: 0.62,
      clapBursts: 2,
      clapSpacing: 0.018,
      percRatio: 1.02,
      percOsc: "sine",
      percDecay: 0.18
    }),
    electro_snap: Object.freeze({
      kickPitchStart: 165,
      kickPitchEnd: 53,
      kickDecay: 0.115,
      kickDrive: 2.18,
      kickOsc: "triangle",
      kickClickHz: 2740,
      snareToneHz: 264,
      snareNoiseHz: 4450,
      snareOsc: "square",
      hatHz: 10800,
      hatDecay: 0.039,
      hatOscA: "sawtooth",
      hatOscB: "square",
      hatMetalMix: 1.24,
      hatNoiseMix: 0.94,
      noiseColor: 1.1,
      clapBursts: 5,
      clapSpacing: 0.006,
      percRatio: 1.92,
      percOsc: "triangle",
      percDecay: 0.054
    }),
    metal_ritual: Object.freeze({
      kickPitchStart: 146,
      kickPitchEnd: 43,
      kickDecay: 0.23,
      kickDrive: 2.07,
      kickOsc: "triangle",
      kickClickHz: 1630,
      snareToneHz: 265,
      snareNoiseHz: 3560,
      snareOsc: "triangle",
      hatHz: 10200,
      hatDecay: 0.1,
      hatOscA: "sawtooth",
      hatOscB: "triangle",
      hatMetalMix: 1.32,
      hatNoiseMix: 0.85,
      noiseColor: 0.92,
      clapBursts: 3,
      clapSpacing: 0.017,
      percRatio: 1.7,
      percOsc: "triangle",
      percDecay: 0.32
    }),
    wood_skin: Object.freeze({
      kickPitchStart: 106,
      kickPitchEnd: 34,
      kickDecay: 0.29,
      kickDrive: 1.3,
      kickOsc: "sine",
      kickClickHz: 1090,
      snareToneHz: 187,
      snareNoiseHz: 1650,
      snareOsc: "sine",
      hatHz: 4750,
      hatDecay: 0.09,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.34,
      hatNoiseMix: 0.92,
      noiseColor: 0.62,
      clapBursts: 2,
      clapSpacing: 0.021,
      percRatio: 1.22,
      percOsc: "sine",
      percDecay: 0.22
    }),
    dust_circuit: Object.freeze({
      kickPitchStart: 178,
      kickPitchEnd: 51,
      kickDecay: 0.12,
      kickDrive: 2.65,
      kickOsc: "square",
      kickClickHz: 2910,
      snareToneHz: 243,
      snareNoiseHz: 4100,
      snareOsc: "square",
      hatHz: 11050,
      hatDecay: 0.051,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.22,
      hatNoiseMix: 0.94,
      noiseColor: 1.13,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 2.12,
      percOsc: "square",
      percDecay: 0.095
    }),
    tonal_percussion: Object.freeze({
      kickPitchStart: 130,
      kickPitchEnd: 49,
      kickDecay: 0.25,
      kickDrive: 1.57,
      kickOsc: "sine",
      kickClickHz: 1210,
      snareToneHz: 262,
      snareNoiseHz: 2600,
      snareOsc: "triangle",
      hatHz: 7700,
      hatDecay: 0.12,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.7,
      hatNoiseMix: 0.76,
      noiseColor: 0.73,
      clapBursts: 2,
      clapSpacing: 0.024,
      percRatio: 1.48,
      percOsc: "triangle",
      percDecay: 0.29
    }),
    "909_reactor": Object.freeze({
      kickPitchStart: 215,
      kickPitchEnd: 47,
      kickDecay: 0.29,
      kickDrive: 2.38,
      kickOsc: "sine",
      kickClickHz: 2300,
      snareToneHz: 191,
      snareNoiseHz: 3220,
      snareOsc: "triangle",
      hatHz: 10100,
      hatDecay: 0.105,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.27,
      hatNoiseMix: 0.97,
      noiseColor: 1.07,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 1.42,
      percOsc: "triangle",
      percDecay: 0.09
    }),
    "808_sub_chamber": Object.freeze({
      kickPitchStart: 132,
      kickPitchEnd: 42,
      kickDecay: 0.78,
      kickDrive: 1.13,
      kickOsc: "sine",
      kickClickHz: 1020,
      snareToneHz: 165,
      snareNoiseHz: 1820,
      snareOsc: "sine",
      hatHz: 6760,
      hatDecay: 0.092,
      hatOscA: "triangle",
      hatOscB: "square",
      hatMetalMix: 0.67,
      hatNoiseMix: 1.03,
      noiseColor: 0.7,
      clapBursts: 3,
      clapSpacing: 0.013,
      percRatio: 1.12,
      percOsc: "sine",
      percDecay: 0.19
    }),
    "606_acid_circuit": Object.freeze({
      kickPitchStart: 205,
      kickPitchEnd: 57,
      kickDecay: 0.19,
      kickDrive: 1.42,
      kickOsc: "sine",
      kickClickHz: 2820,
      snareToneHz: 221,
      snareNoiseHz: 3820,
      snareOsc: "triangle",
      hatHz: 11100,
      hatDecay: 0.047,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 1.1,
      hatNoiseMix: 0.85,
      noiseColor: 1.14,
      clapBursts: 3,
      clapSpacing: 0.008,
      percRatio: 1.71,
      percOsc: "triangle",
      percDecay: 0.072
    })
  });
/** @param {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} e @returns {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */
function RIe(e) {
  return {
    edge: clampNum(e.edge, 0, 1),
    softness: clampNum(e.softness, 0, 1),
    air: clampNum(e.air, 0, 1),
    snap: clampNum(e.snap, 0, 1),
    swing: clampNum(e.swing, 0, 1),
    pan: clampNum(e.pan, -1, 1),
    decayScale: clampNum(e.decayScale, 0.25, 2),
    chokeGroup: e.chokeGroup === "hat" ? "hat" : "none"
  };
}
/* HOTPATH-CLEAN-01: static drum body notes are allocated once, pcmBodyKey (JSON + 6x toFixed) is computed only when read */ const __XEN_DRUM_BODY_NOTES =
  Object.freeze([
    "pan is post-body and intentionally excluded from pcmBodyKey",
    "swing is already timing semantics and does not affect DrumMachine.trigger body rendering",
    "hat choke is cross-event runtime state and intentionally excluded from pcmBodyKey",
    "level remains in pcmBodyKey because current nonlinear voices can change timbre with input level"
  ]);
const _f = (/** @type {number} */ e) => Number(e.toFixed(12)),
  CIe = (/** @type {string} */ e, /** @type {string} */ t, /** @type {number} */ n, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ r) =>
    JSON.stringify([
      J9,
      e,
      t,
      _f(n),
      _f(r.edge),
      _f(r.softness),
      _f(r.air),
      _f(r.snap),
      _f(r.decayScale)
    ]),
  vk = /** @returns {import('../ts/live/drumBodies').DrumEnvelope} */ (/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) => ({
    initialGain: 1e-4,
    peakGain: Math.max(2e-4, e),
    attackSec: Math.max(0.0012, t),
    targetGain: 1e-4,
    targetTimeConstantSec: Math.max(0.004, n)
  }),
  kIe = /** @returns {import('../ts/live/drumBodies').DrumRecipeBase} */ (/** @type {string} */ e, /** @type {string} */ t, /** @type {number} */ n, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */ r) => {
    const a = e !== "perc",
      o =
        r.chokeGroup !== "hat"
          ? "none"
          : e === "hat_open"
            ? "register-open-hat"
            : e === "hat_closed"
              ? "choke-current-open-hat"
              : "none";
    return {
      contractVersion: J9,
      voice: e,
      kit: t,
      level: n,
      style: r,
      pan: r.pan,
      bodyChannelLayout: "mono-pre-pan",
      sourceNoise: a ? "machine-shared-noise-table-v1" : "none",
      noiseStartsAtOffsetZero: a,
      runtimeInteraction: o,
      runtimeChokeReleaseSec: o === "choke-current-open-hat" ? 0.01 : null,
      get pcmBodyKey() {
        return CIe(e, t, n, r);
      },
      pcmBodyFinite: !0,
      exactPcmCacheRequiresSampleRate: !0,
      exactPcmCacheRequiresNoiseTableIdentity: a,
      notes: __XEN_DRUM_BODY_NOTES
    };
  };
/** From voice, kit and style to the numbers of the synthesis. null = too quiet to be heard.
 * @param {import('../ts/live/drumBodies').DrumRecipeRequest} e @returns {import('../ts/live/drumBodies').DrumRecipe | null} */
function PIe(e) {
  const t = RIe(e.style),
    n = clampNum(e.level, 0, 1.5);
  if (n <= 1e-4) return null;
  const /** @type {import('../ts/live/drumBodies').DrumKitCharacter} */ r = /** @type {Record<string, import('../ts/live/drumBodies').DrumKitCharacter>} */ (wIe)[e.kit],
    a = kIe(e.voice, e.kit, n, t);
  const xen = __xenExtraRecipe(e.kit, e.voice, t, n);
  if (xen) return { ...a, kind: "extended", xenSpec: xen };
  if (e.voice === "kick") {
    const i = r.kickDrive * lerpNum(0.78, 1.22, t.edge),
      s = r.kickDecay * t.decayScale * lerpNum(1.18, 0.84, t.snap) * lerpNum(1.16, 0.9, 1 - t.softness);
    return {
      ...a,
      kind: "kick",
      bodyOsc: {
        wave: r.kickOsc,
        frequencyStartHz: r.kickPitchStart,
        frequencyEndHz: r.kickPitchEnd,
        gainStart: n,
        gainEnd: 1e-4,
        decaySec: s,
        stopSec: s + 0.02
      },
      click: {
        highpassHz: r.kickClickHz + i * 180 + t.air * 720,
        gainStart: n * lerpNum(0.08, 0.22, t.snap),
        gainEnd: 1e-4,
        decaySec: lerpNum(0.024, 0.012, t.snap),
        stopSec: 0.02
      },
      driveAmount: i,
      lowpass: {
        startHz: r.kickPitchStart * lerpNum(5.4, 6.8, t.air),
        endHz: Math.max(140, r.kickPitchEnd * lerpNum(6.2, 7.6, t.air)),
        sweepSec: s
      }
    };
  }
  if (e.voice === "snare") {
    const i = lerpNum(0.08, 0.13, t.softness) * t.decayScale,
      s = lerpNum(0.08, 0.14, t.softness) * t.decayScale,
      l = lerpNum(0.21, 0.12, t.snap) * t.decayScale,
      c = lerpNum(0.28, 0.18, t.snap) * t.decayScale;
    return {
      ...a,
      kind: "snare",
      bodyOsc: {
        wave: r.snareOsc,
        frequencyStartHz: r.snareToneHz * lerpNum(0.92, 1.12, t.snap),
        frequencyEndHz: r.snareToneHz * lerpNum(0.5, 0.72, t.softness),
        frequencyDecaySec: i,
        gainStart: n * lerpNum(0.18, 0.34, t.snap),
        gainEnd: 1e-4,
        gainDecaySec: s,
        stopSec: 0.16
      },
      noise: {
        bandpassHz: r.snareNoiseHz * lerpNum(0.82, 1.18, t.air),
        bandpassQ: 0.7 + r.noiseColor * 0.75 + t.snap * 0.3,
        highpassHz: 1100 + r.noiseColor * 700 + t.air * 1200,
        gainStart: n * lerpNum(0.42, 0.78, t.edge),
        gainEnd: 1e-4,
        gainDecaySec: l,
        stopSec: 0.2
      },
      driveAmount: lerpNum(1.05, 2.1, (t.edge + t.snap) * 0.5),
      outputGain: { start: 1, end: 1e-4, decaySec: c }
    };
  }
  if (e.voice === "hat_closed" || e.voice === "hat_open") {
    const i = e.voice === "hat_open",
      s = r.hatHz * lerpNum(0.78, 1.14, t.air) * (i ? 0.92 : 0.84),
      l = i ? 0.14 : 0.065;
    return {
      ...a,
      kind: "hat",
      open: i,
      filters: {
        highpassHz: s * lerpNum(0.5, 0.7, t.air),
        bandpassHz: s,
        bandpassQ: lerpNum(0.55, 0.95, t.edge) * (i ? 0.9 : 1),
        lowpassHz: Math.min(12e3, s * lerpNum(0.95, 1.32, t.air) * (i ? 1.12 : 1)),
        lowpassQ: 0.25 + t.edge * 0.12
      },
      noiseGain: r.hatNoiseMix,
      metallic: {
        waveA: r.hatOscA,
        waveB: r.hatOscB,
        frequencyAHz: s * 0.43,
        frequencyBHz: s * 0.57,
        envelope: vk(
          n * lerpNum(0.04, 0.12, t.edge) * r.hatMetalMix,
          lerpNum(0.0032, 0.0012, t.snap),
          (i ? lerpNum(0.042, 0.02, t.snap) : lerpNum(0.026, 0.012, t.snap)) * t.decayScale
        )
      },
      driveAmount: lerpNum(0.72, 1.8, t.edge),
      outputEnvelope: vk(
        n * (i ? 0.2 : 0.15) * lerpNum(0.85, 1.12, t.air),
        lerpNum(0.0034, 0.0012, 1 - t.softness),
        (i ? r.hatDecay * lerpNum(1.18, 0.76, t.snap) : r.hatDecay * lerpNum(0.92, 0.55, t.snap)) *
          t.decayScale
      ),
      sourceStopSec: l
    };
  }
  if (e.voice === "clap") {
    const i = Array.from({ length: r.clapBursts }, (s, l) => {
      const c = l * r.clapSpacing;
      return Object.freeze({
        offsetSec: c,
        highpassHz: r.snareNoiseHz * 0.75 + l * 120 + t.air * 300,
        envelope: vk(
          n * Math.max(0.04, 0.12 - l * 0.024) * lerpNum(0.9, 1.15, t.snap),
          lerpNum(0.0022, 0.0012, t.snap),
          lerpNum(0.034, 0.018, t.snap) * t.decayScale
        ),
        sourceStopSec: c + 0.08
      });
    });
    return { ...a, kind: "clap", bursts: i };
  }
  const o = lerpNum(r.percDecay, r.percDecay * 0.7, t.snap) * t.decayScale;
  return {
    ...a,
    kind: "perc",
    oscillator: {
      wave: r.percOsc,
      frequencyStartHz: 280 * r.percRatio,
      frequencyEndHz: 180 * r.percRatio,
      sweepSec: o,
      stopSec: r.percDecay * t.decayScale + 0.02
    },
    bandpass: { frequencyHz: 520 * r.percRatio * lerpNum(0.88, 1.2, t.air), q: 3.8 + t.edge * 1.4 },
    gain: {
      start: n * lerpNum(0.18, 0.28, t.snap),
      end: 1e-4,
      decaySec: lerpNum(r.percDecay * 1.2, r.percDecay * 0.82, t.snap) * t.decayScale
    }
  };
}
/** Seconds until the last source of a recipe stops. @param {import('../ts/live/drumBodies').DrumRecipe} e @returns {number} */
function Z9(e) {
  switch (e.kind) {
    case "kick":
      return Math.max(e.bodyOsc.stopSec, e.click.stopSec);
    case "snare":
      return Math.max(e.bodyOsc.stopSec, e.noise.stopSec);
    case "hat":
      return e.sourceStopSec;
    case "clap":
      return e.bursts.reduce((t, n) => Math.max(t, n.sourceStopSec), 0);
    case "perc":
      return e.oscillator.stopSec;
    case "extended":
      return e.xenSpec.durationSec;
  }
}
const LL = 1,
  DIe = 0.5,
  Ak = (/** @type {number} */ e) => {
    const t = clampNum(e, 0.5, 8),
      n = 1024,
      r = new Float32Array(n);
    for (let a = 0; a < n; a += 1) {
      const o = (a / (n - 1)) * 2 - 1;
      r[a] = Math.tanh(o * t);
    }
    return r;
  },
  xk = (/** @type {GainNode} */ e, /** @type {number} */ t, /** @type {import('../ts/live/drumBodies').DrumEnvelope} */ n) => {
    (e.gain.cancelScheduledValues(t),
      e.gain.setValueAtTime(n.initialGain, t),
      e.gain.linearRampToValueAtTime(n.peakGain, t + n.attackSec),
      e.gain.setTargetAtTime(n.targetGain, t + n.attackSec, n.targetTimeConstantSec));
  },
  OIe = (/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {import('../ts/live/drumBodies').OfflineContextFactory | undefined} */ r) => {
    if (r) return r(e, t, n);
    const a = globalThis.OfflineAudioContext;
    if (typeof a != "function")
      throw new Error(
        "OfflineAudioContext unavailable: Drum PCM compilation must run in a WebAudio-capable host"
      );
    return new a(e, t, n);
  },
  _Ie = (/** @type {BaseAudioContext} */ e, /** @type {Float32Array} */ t) => {
    const n = e.createBuffer(1, t.length, e.sampleRate),
      r = new Float32Array(t.length);
    return (r.set(t), n.copyToChannel(r, 0, 0), n);
  },
  Gn = /** @template {AudioNode} N @param {AudioNode} e @param {N} t @returns {N} */ (e, t) => (e.connect(t), t);
/** Builds the synth of a recipe, starting at second 0.
 * @param {BaseAudioContext} e @param {AudioNode} t @param {import('../ts/live/drumBodies').DrumRecipe} n @param {Float32Array | null} r noise of the machine */
function zIe(e, t, n, r) {
  if (n.kind === "extended") {
    __xenRenderExtended(e, t, 0, n.xenSpec);
    return;
  }
  const a = () => {
    if (!r) throw new Error(`Recipe ${n.pcmBodyKey} requires machine-shared noise data`);
    const l = e.createBufferSource();
    return ((l.buffer = _Ie(e, r)), l);
  };
  if (n.kind === "kick") {
    const l = e.createOscillator(),
      c = e.createGain(),
      d = a(),
      p = e.createBiquadFilter(),
      f = e.createGain(),
      b = e.createGain(),
      g = e.createWaveShaper(),
      y = e.createBiquadFilter();
    ((l.type = n.bodyOsc.wave),
      Gn(l, c),
      Gn(c, b),
      Gn(d, p),
      Gn(p, f),
      Gn(f, b),
      Gn(b, g),
      Gn(g, y),
      Gn(y, t),
      (g.curve = Ak(n.driveAmount)),
      (y.type = "lowpass"),
      y.frequency.setValueAtTime(n.lowpass.startHz, 0),
      y.frequency.exponentialRampToValueAtTime(n.lowpass.endHz, n.lowpass.sweepSec),
      l.frequency.setValueAtTime(n.bodyOsc.frequencyStartHz, 0),
      l.frequency.exponentialRampToValueAtTime(n.bodyOsc.frequencyEndHz, n.bodyOsc.decaySec),
      c.gain.setValueAtTime(n.bodyOsc.gainStart, 0),
      c.gain.exponentialRampToValueAtTime(n.bodyOsc.gainEnd, n.bodyOsc.decaySec),
      (p.type = "highpass"),
      p.frequency.setValueAtTime(n.click.highpassHz, 0),
      f.gain.setValueAtTime(n.click.gainStart, 0),
      f.gain.exponentialRampToValueAtTime(n.click.gainEnd, n.click.decaySec),
      l.start(0),
      l.stop(n.bodyOsc.stopSec),
      d.start(0),
      d.stop(n.click.stopSec));
    return;
  }
  if (n.kind === "snare") {
    const l = e.createOscillator(),
      c = e.createGain(),
      d = a(),
      p = e.createBiquadFilter(),
      f = e.createBiquadFilter(),
      b = e.createGain(),
      g = e.createWaveShaper(),
      y = e.createGain();
    ((l.type = n.bodyOsc.wave),
      Gn(l, c),
      Gn(c, g),
      Gn(d, p),
      Gn(p, f),
      Gn(f, b),
      Gn(b, g),
      Gn(g, y),
      Gn(y, t),
      (g.curve = Ak(n.driveAmount)),
      l.frequency.setValueAtTime(n.bodyOsc.frequencyStartHz, 0),
      l.frequency.exponentialRampToValueAtTime(
        n.bodyOsc.frequencyEndHz,
        n.bodyOsc.frequencyDecaySec
      ),
      c.gain.setValueAtTime(n.bodyOsc.gainStart, 0),
      c.gain.exponentialRampToValueAtTime(n.bodyOsc.gainEnd, n.bodyOsc.gainDecaySec),
      (p.type = "bandpass"),
      p.frequency.setValueAtTime(n.noise.bandpassHz, 0),
      p.Q.setValueAtTime(n.noise.bandpassQ, 0),
      (f.type = "highpass"),
      f.frequency.setValueAtTime(n.noise.highpassHz, 0),
      b.gain.setValueAtTime(n.noise.gainStart, 0),
      b.gain.exponentialRampToValueAtTime(n.noise.gainEnd, n.noise.gainDecaySec),
      y.gain.setValueAtTime(n.outputGain.start, 0),
      y.gain.exponentialRampToValueAtTime(n.outputGain.end, n.outputGain.decaySec),
      l.start(0),
      l.stop(n.bodyOsc.stopSec),
      d.start(0),
      d.stop(n.noise.stopSec));
    return;
  }
  if (n.kind === "hat") {
    const l = a(),
      c = e.createBiquadFilter(),
      d = e.createBiquadFilter(),
      p = e.createBiquadFilter(),
      f = e.createOscillator(),
      b = e.createOscillator(),
      g = e.createGain(),
      y = e.createGain(),
      x = e.createGain(),
      A = e.createWaveShaper(),
      M = e.createGain();
    (Gn(l, c),
      Gn(c, d),
      Gn(d, p),
      Gn(p, y),
      Gn(y, x),
      (f.type = n.metallic.waveA),
      (b.type = n.metallic.waveB),
      Gn(f, g),
      Gn(b, g),
      Gn(g, x),
      Gn(x, A),
      Gn(A, M),
      Gn(M, t),
      (c.type = "highpass"),
      c.frequency.setValueAtTime(n.filters.highpassHz, 0),
      (d.type = "bandpass"),
      d.frequency.setValueAtTime(n.filters.bandpassHz, 0),
      d.Q.setValueAtTime(n.filters.bandpassQ, 0),
      (p.type = "lowpass"),
      p.frequency.setValueAtTime(n.filters.lowpassHz, 0),
      p.Q.setValueAtTime(n.filters.lowpassQ, 0),
      y.gain.setValueAtTime(n.noiseGain, 0),
      f.frequency.setValueAtTime(n.metallic.frequencyAHz, 0),
      b.frequency.setValueAtTime(n.metallic.frequencyBHz, 0),
      xk(g, 0, n.metallic.envelope),
      (A.curve = Ak(n.driveAmount)),
      n.liveOutputEnvelope ? M.gain.setValueAtTime(1, 0) : xk(M, 0, n.outputEnvelope),
      l.start(0),
      l.stop(n.sourceStopSec),
      f.start(0),
      b.start(0),
      f.stop(n.sourceStopSec),
      b.stop(n.sourceStopSec));
    return;
  }
  if (n.kind === "clap") {
    for (const l of n.bursts) {
      const c = a(),
        d = e.createBiquadFilter(),
        p = e.createGain();
      (Gn(c, d),
        Gn(d, p),
        Gn(p, t),
        (d.type = "highpass"),
        d.frequency.setValueAtTime(l.highpassHz, l.offsetSec),
        xk(p, l.offsetSec, l.envelope),
        c.start(l.offsetSec),
        c.stop(l.sourceStopSec));
    }
    return;
  }
  const o = e.createOscillator(),
    i = e.createBiquadFilter(),
    s = e.createGain();
  ((o.type = n.oscillator.wave),
    Gn(o, i),
    Gn(i, s),
    Gn(s, t),
    (i.type = "bandpass"),
    i.frequency.setValueAtTime(n.bandpass.frequencyHz, 0),
    i.Q.setValueAtTime(n.bandpass.q, 0),
    o.frequency.setValueAtTime(n.oscillator.frequencyStartHz, 0),
    o.frequency.exponentialRampToValueAtTime(n.oscillator.frequencyEndHz, n.oscillator.sweepSec),
    s.gain.setValueAtTime(n.gain.start, 0),
    s.gain.exponentialRampToValueAtTime(n.gain.end, n.gain.decaySec),
    o.start(0),
    o.stop(n.oscillator.stopSec));
}
const jIe = (/** @type {Float32Array} */ e) => {
  let t = 2166136261;
  const n = new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
  for (let r = 0; r < n.length; r += 1) ((t ^= n[r]), (t = Math.imul(t, 16777619)));
  return (t >>> 0).toString(16).padStart(8, "0");
};
/** @param {Float32Array | null | undefined} e */
function BL(e) {
  return e ? `fnv1a32:${jIe(e)}:${e.length}` : "none";
}
/** @param {import('../ts/live/drumBodies').DrumRecipe} e @param {number} t sample rate @param {Float32Array | undefined} n */
function DL(e, t, n) {
  const r = e.exactPcmCacheRequiresNoiseTableIdentity ? BL(n) : "not-required";
  return `drum-pcm-v${LL}:${t}:${r}:${e.pcmBodyKey}`;
}
/** @param {import('../ts/live/drumBodies').DrumRecipe} e @param {number} [t] */
function GIe(e, t = DIe) {
  return Z9(e) + Math.max(0.1, t);
}
const HIe = (/** @type {Float32Array} */ e, /** @type {number} */ t) => {
  let n = 0,
    r = 0,
    a = 0;
  for (let o = 0; o < e.length; o += 1) {
    const i = Math.abs(e[o]);
    (i > n && (n = i), o >= t && i > a && (a = i), (r += e[o] * e[o]));
  }
  return { peak: n, rms: Math.sqrt(r / Math.max(1, e.length)), tailPeak: a };
};
/** Renders the body of a recipe.
 * @param {import('../ts/live/drumBodies').DrumRecipe} e @param {import('../ts/live/drumBodies').BodyRenderOptions} t @returns {Promise<import('../ts/live/drumBodies').CompiledBody>} */
async function VIe(e, t) {
  const n = Math.max(8e3, Math.round(t.sampleRate)),
    r = e.exactPcmCacheRequiresNoiseTableIdentity,
    a = r ? (t.noiseTable ?? null) : null;
  if (r && (!a || a.length < n))
    throw new Error(
      `Recipe ${e.pcmBodyKey} requires an explicit shared noise table with at least one second of PCM`
    );
  const o = GIe(e, t.tailMarginSec),
    i = Math.max(1, Math.ceil(o * n)),
    s = OIe(1, i, n, t.offlineContextFactory);
  zIe(s, s.destination, e, a);
  const /** @type {AudioBuffer} */ l = await s.startRendering(),
    c = new Float32Array(l.getChannelData(0)),
    d = Math.min(c.length, Math.ceil(Z9(e) * n)),
    p = HIe(c, d),
    f = r ? BL(a ?? void 0) : "not-required";
  return Object.freeze({
    compilerVersion: LL,
    bodyKey: e.pcmBodyKey,
    cacheKey: DL(e, n, a ?? void 0),
    sampleRate: n,
    noiseTableIdentity: f,
    sourceStopFrame: d,
    frameLength: c.length,
    renderedDurationSec: c.length / n,
    samples: c,
    ...p,
    bodyChannelLayout: "mono-pre-pan",
    panOwnedHere: !1,
    chokeOwnedHere: !1,
    clockOwnedHere: !1,
    productOwnerChanged: !1
  });
}
function tEe() {
  const [e, t] = P.useState(0),
    n = P.useRef([]),
    r = P.useCallback((o, i) => {
      /* LIVEPATH-02: metronomePulse is passed on but read by no component; each pulse re-rendered the whole app once per beat with no visible change (verified by DOM mutation diff). Kept as API, no timer, no state. */ return;
      if (o.step16 % 4 !== 0) return;
      const s = Math.max(0, (o.timeSec - i) * 1e3),
        l = window.setTimeout(() => {
          t((c) => c + 1);
        }, s);
      n.current.push(l);
    }, []),
    a = P.useCallback(() => {
      (n.current.forEach((o) => window.clearTimeout(o)), (n.current = []));
    }, []);
  return P.useMemo(
    () => ({
      metronomePulse: e,
      metronomeTimeoutsRef: n,
      scheduleStableRhythmMetronomePulse: r,
      clearStableRhythmMetronomeTimeouts: a
    }),
    [a, e, r]
  );
}
function nEe(e) {
  const t = H9({
    refs: e.refs,
    waveRadius: e.params.waveRadius,
    waveDecay: e.params.waveDecay,
    baseWaveMaxRadius: e.baseWaveMaxRadius,
    clampValue: e.clampValue
  });
  e.markWaveLaunch();
  const n = e.freqFromY(t.cursorY);
  return (
    (e.resolvePlayAudio
      ? e.resolvePlayAudio({ cursorY: t.cursorY, freq: n })
      : e.playAudio !== !1) && e.playWaveStartSound(n, !1, { waveLaunchX: t.cursorX }),
    t
  );
}
const /** The live graph before anything sounds.
   * @type {(field: { gameWidth: number; gameHeight: number }) => Xen.LiveGraph} */
  rEe = ({ gameWidth: e, gameHeight: t }) => ({
    cursorX: e / 2,
    cursorY: t / 2,
    wobble: 0,
    wobblePhase: 0,
    osc: null,
    oscB: null,
    filter: null,
    gain: null,
    gainB: null,
    lfo: null,
    lfoGain: null,
    delayNode: null,
    delayFeedback: null,
    droneGroupBus: null,
    droneRhythmGain: null,
    droneVolumeBus: null,
    droneDriveRefs: null,
    flangerDelay: null,
    flangerFeedback: null,
    flangerLfo: null,
    flangerLfoGain: null,
    flangerWet: null,
    myceliumFormantFilter: null,
    myceliumFormantGain: null,
    myzelCarrierOsc: null,
    myzelSubOsc: null,
    myzelCarrierGain: null,
    myzelSubGain: null,
    myzelBodyGain: null,
    myzelMasterGain: null,
    myzelPan: null,
    myzelDriveGain: null,
    myzelDriveShaper: null,
    myzelColorPostGain: null,
    myzelAirSend: null,
    myzelAirWetGain: null,
    myzelAirDelay: null,
    myzelAirFeedback: null,
    myzelAirHighpass: null,
    myzelLowpass: null,
    myzelFormantFilters: [],
    myzelFormantGains: [],
    myzelOvertoneOscs: [],
    myzelOvertoneGains: [],
    myzelConstellationFilter: null,
    myzelConstellationOscs: [],
    myzelConstellationGains: [],
    room3BodyNoiseSource: null,
    room3BodyNoiseGain: null,
    room3BodyPulseOsc: null,
    room3BodyPulseGain: null,
    room3BodyExciterGain: null,
    room3BodyPreDriveGain: null,
    room3BodyPreDriveShaper: null,
    room3BodyToneBus: null,
    room3BodyHighpass: null,
    room3BodyLowpass: null,
    room3BodyPostDriveShaper: null,
    room3BodyMaster: null,
    room3BodyModeFilters: [],
    room3BodyModeGains: [],
    overtoneMaster: null,
    manualJiMaster: null,
    manualJiOscs: {},
    manualJiGains: {},
    jiOscs: {},
    jiGains: {},
    ripples: [],
    impactRipples: [],
    agents: [],
    sectorPulses: [],
    directedPulses: [],
    nextAbsoluteStep: null,
    noiseBuffer: null,
    _semanticDevice: null,
    _topologicalResonator: null
  }),
  /** Place of the cursor for the drawing.
   * @type {(graph: Xen.Ref<Xen.LiveGraph>) => import('../ts/live/liveState').LiveCursor} */
  dO = (e) => ({
    cursorX: e.current.cursorX,
    cursorY: e.current.cursorY,
    wobble: e.current.wobble,
    wobblePhase: e.current.wobblePhase
  }),
  aEe = (/** @type {Xen.Ref<Xen.LiveGraph>} */ e, t) => ((e.current.cursorY = t), t),
  oEe = (/** @type {Xen.Ref<Xen.LiveGraph>} */ e) => {
    ((e.current.ripples = []),
      (e.current.sectorPulses = []),
      (e.current.directedPulses = []),
      (e.current.impactRipples = []),
      (e.current.nextAbsoluteStep = null));
  };
function iEe(/** @type {Xen.Props<'nexusParamsRef' | 'updateNParams'>} */ { nexusParamsRef: e, updateNParams: t }) {
  return {
    setDronePreset: (i) => {
      const l = e.current.droneJIOvertonesByPreset[i] ?? Ud();
      t({ dronePreset: i, droneJIOvertones: { ...l }, ...__xenDronePresetStart(i) });
    },
    setDroneOvertone: (i, s) => {
      const l = e.current.dronePreset,
        c = e.current.droneJIOvertonesByPreset,
        d = { ...(c[l] ?? Ud()), [i]: s };
      t({ droneJIOvertones: d, droneJIOvertonesByPreset: { ...c, [l]: d } });
    },
    setWaveOvertone: (i, s) => {
      t({ waveOvertones: { ...e.current.waveOvertones, [i]: s } });
    },
    applyWaveOvertonePreset: (i) => {
      const s = mH.find((l) => l.value === i);
      s &&
        t({
          waveOvertonesEnabled: i === "empty" ? e.current.waveOvertonesEnabled : !0,
          waveOvertones: { ...s.mix },
          waveOvertoneGlobalLevel: s.globalLevel
        });
    }
  };
}
function sEe(e, t) {
  return t.includes(e) ? t.filter((n) => n !== e) : [...t, e];
}
function __xenGridOffsetValue(value) {
  return clampNum(value, -50, 50);
}
function __xenGridShiftCents(tuning, offsets) {
  const count = Zd(tuning);
  let total = 0;
  for (let i = 0; i < count; i++) total += offsets?.[i] ?? 0;
  return count ? (total / count) * 10 : 0;
}
function __xenShiftGridOffsets(tuning, offsets, targetCents) {
  const count = Zd(tuning),
    values = Array.from({ length: count }, (_, i) => __xenGridOffsetValue(offsets?.[i] ?? 0));
  if (!Number.isFinite(targetCents) || !count) return values;
  let low = -Infinity,
    high = Infinity;
  for (const value of values) {
    low = Math.max(low, -50 - value);
    high = Math.min(high, 50 - value);
  }
  const delta = clampNum((targetCents - __xenGridShiftCents(tuning, values)) / 10, low, high);
  return values.map((value) => __xenGridOffsetValue(value + delta));
}
function lEe(e, t, n, r) {
  const a = [...(t ?? Array.from({ length: e }, () => 0))];
  return ((a[n] = __xenGridOffsetValue(r)), a);
}
function cEe(e, t, n) {
  n({ manualGridMutedSteps: WSe(e, t) });
}
function uEe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const { params: t, step: n, updateNParams: r, commitResonanceCursorY: a, currentCursorY: o } = e,
    i = CW(t.gridTuning, n),
    s = t.manualGridMutedSteps ?? [],
    l = sEe(i, s);
  (cEe(t.gridTuning, l, r), t.lockCursorToGrid && a(o, { syncHud: !1 }));
}
function dEe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const {
      params: t,
      step: n,
      offsetValue: r,
      updateNParams: a,
      commitResonanceCursorY: o,
      currentCursorY: i
    } = e,
    s = Zd(t.gridTuning),
    l = CW(t.gridTuning, n),
    c = lEe(s, t.manualGridStepOffsets, l, r);
  (a({ manualGridStepOffsets: c }), t.lockCursorToGrid && o(i, { syncHud: !1 }));
}
function mEe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const {
      params: t,
      nextTuning: n,
      updateNParams: r,
      keyboardWindowOffsetRef: a,
      commitResonanceCursorY: o,
      setKeyboardWindowStamp: i,
      currentCursorY: s
    } = e,
    {
      newGridStates: l,
      resolvedGridMode: c,
      nextMutes: d,
      nextOffsets: p
    } = qSe(
      {
        gridTuning: t.gridTuning,
        gridMode: t.gridMode,
        gridBase: t.gridBase,
        rememberGrid: t.rememberGrid,
        gridStates: t.gridStates,
        manualGridMutedSteps: t.manualGridMutedSteps ?? [],
        manualGridStepOffsets: t.manualGridStepOffsets ?? []
      },
      n
    );
  (r({
    gridTuning: n,
    gridMode: c,
    gridStates: l,
    manualGridMutedSteps: d,
    manualGridStepOffsets: p
  }),
    (a.current = 0),
    t.lockCursorToGrid ? o(s, { syncHud: !1, refreshKeyboardWindow: !0 }) : i((f) => f + 1));
}
function pEe(/** @type {Pick<Xen.LiveParams, 'gridTuning' | 'gridBase' | 'manualGridMutedSteps' | 'manualGridStepOffsets'>} */ e) {
  return $Se({
    gridTuning: e.gridTuning,
    gridBase: e.gridBase,
    manualGridMutedSteps: e.manualGridMutedSteps ?? [],
    manualGridStepOffsets: e.manualGridStepOffsets ?? []
  });
}
function hEe(/** @type {Xen.Props<'nexusParamsRef' | 'nexusRefs' | 'updateNParams'>} */ {
  nexusParamsRef: e,
  nexusRefs: t,
  updateNParams: n,
  commitResonanceCursorY: r,
  keyboardWindowOffsetRef: a,
  setKeyboardWindowStamp: o
}) {
  return {
    shiftGridOffsets: (cents) => {
      const p = e.current;
      n({
        manualGridStepOffsets: __xenShiftGridOffsets(p.gridTuning, p.manualGridStepOffsets, cents)
      });
      p.lockCursorToGrid && r(t.current.cursorY, { syncHud: !1 });
    },
    toggleManualGridStepMute: (d) => {
      uEe({
        params: e.current,
        step: d,
        updateNParams: n,
        commitResonanceCursorY: r,
        currentCursorY: t.current.cursorY
      });
    },
    setManualGridStepOffset: (d, p) => {
      dEe({
        params: e.current,
        step: d,
        offsetValue: p,
        updateNParams: n,
        commitResonanceCursorY: r,
        currentCursorY: t.current.cursorY
      });
    },
    changeGridTuning: (d) => {
      mEe({
        params: e.current,
        nextTuning: d,
        updateNParams: n,
        keyboardWindowOffsetRef: a,
        commitResonanceCursorY: r,
        setKeyboardWindowStamp: o,
        currentCursorY: t.current.cursorY
      });
    },
    getVisibleGridLines: () =>
      __xenGridMuted(e.current)
        ? __xenEmptyGrid
        : pEe({
            gridTuning: e.current.gridTuning,
            gridBase: e.current.gridBase,
            manualGridMutedSteps: e.current.manualGridMutedSteps,
            manualGridStepOffsets: e.current.manualGridStepOffsets
          })
  };
}
function fEe(/** @type {Xen.Props<'nexusParamsRef' | 'nexusRefs' | 'updateNParams'>} */ {
  particleSystem: e,
  audioCtx: t,
  audioCtxRef: n,
  nexusParamsRef: r,
  nexusRefs: a,
  updateNParams: o,
  playNexusAgentTone: i
}) {
  const s = lw(e),
    l = (p) => {
      const f = a.current.agents[p],
        b = n.current ?? t;
      if (!f || !b) return;
      const g = r.current,
        y = Qa(a.current.cursorY),
        x = particlePitch(y, f.ratio);
      i(
        x.playbackFreq,
        g.particleVolume * (g.agentVolumes[p] ?? 1) * 0.72,
        g.echoOn && a.current.delayNode ? a.current.delayNode : void 0,
        void 0,
        void 0,
        { x: f.x, y: f.y },
        "particle",
        y,
        { agentIndex: p }
      );
    };
  return {
    activeParticleNodes: s,
    toggleNexusAgent: (p, f) => {
      const b = [...r.current.agentEnabled],
        g = !!b[p];
      b[p] = !b[p];
      const y = a.current.agents[p];
      (y && ((y.lastHit = b[p] ? 0 : Number.POSITIVE_INFINITY), (y.lastHitAudioTimeSec = void 0)),
        o({ agentEnabled: b }),
        f?.pingOnEnable && !g && b[p] && l(p));
    },
    setAllNexusAgents: (enabled) => {
      const next = r.current.agentEnabled.map(() => !!enabled);
      a.current.agents.forEach((/** @type {Xen.LiveAgent} */ agent, index) => {
        if (index >= next.length) return;
        agent.lastHit = next[index] ? 0 : Number.POSITIVE_INFINITY;
        agent.lastHitAudioTimeSec = void 0;
      });
      o({ agentEnabled: next });
    },
    setNexusAgentVolume: (p, f) => {
      const b = [...r.current.agentVolumes];
      ((b[p] = f), o({ agentVolumes: b }));
    }
  };
}
function gEe(/** @type {Xen.Props<'nexusParamsRef' | 'nexusRefs' | 'updateNParams'>} */ { nexusParamsRef: e, nexusRefs: t, updateNParams: n, commitResonanceCursorY: r }) {
  const a = (l) => {
    const { nodes: c, nexusPatch: d } = ike(l, e.current.churchMode),
      p = vr * 0.5,
      f = ir * 0.5;
    t.current.agents = c.map((g, y) => ({
      x: p + Math.cos((Math.PI * 2 * y) / c.length) * (120 + Math.random() * 90),
      y: f + Math.sin((Math.PI * 2 * y) / c.length) * (120 + Math.random() * 90),
      vx: (Math.random() - 0.5) * 50,
      vy: (Math.random() - 0.5) * 50,
      ratio: g.ratio,
      label: g.label,
      phase: Math.random() * Math.PI * 2,
      lastHit: 0,
      lastHitAudioTimeSec: 0,
      lastHitGain: 1,
      lastHitX: p,
      lastHitY: f,
      history: []
    }));
    const b = e.current;
    n({ ...d, quantizeOn: b.quantizeOn, quantizeBpm: b.quantizeBpm });
  };
  return {
    setParticleSystem: a,
    cycleParticleSystem: (l = 1) => {
      const c = ["ji", "12edo", "bp"],
        d = e.current.particleSystem,
        f = (c.indexOf(d) + l + c.length) % c.length;
      a(c[f]);
    },
    setChurchMode: (l) => {
      const { nextEnabled: c, nexusPatch: d } = ske(e.current.particleSystem, l);
      (t.current.agents.forEach((/** @type {Xen.LiveAgent} */ p, f) => {
        f >= c.length ||
          ((p.lastHit = c[f] ? 0 : Number.POSITIVE_INFINITY), (p.lastHitAudioTimeSec = void 0));
      }),
        n(d));
    },
    setGridMode: (l) => {
      const { nexusPatch: c } = lke(e.current.gridTuning, l);
      (n(c), e.current.lockCursorToGrid && r(t.current.cursorY, { syncHud: !1 }));
    }
  };
}
const bEe = new WeakMap(),
  yEe = new WeakMap();
function o7(e, /** @type {Xen.Ref<Xen.LiveParams>} */ t) {
  const n = (e.get(t) ?? 0) + 1;
  return (e.set(t, n), { generation: n, isCurrent: () => e.get(t) === n });
}
async function SEe(e) {
  const token = o7(bEe, e.waveSoundRuntimeRef),
    context = await e.initAudio();
  if (!context || !token.isCurrent()) return;
  __XenP36SamplePreviewOwner.stop(context);
  if (e.selectionId?.startsWith("nodal:")) {
    // Preview owns a note, NOT the live lane's instrument selection.
    try {
      await __XenNodalSurfaces.preview(
        "wave",
        e.selectionId,
        {
          frequency: 220,
          gain: Math.max(e.waveSoundRuntimeRef.current.volume, 0.22),
          isCurrent: token.isCurrent
        },
        context
      );
    } catch (error) {
      console.warn("Nodal wave preview unavailable", error);
    }
    return;
  }
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    __XenSynthRegistry.isDirectProvider(e.selectionId)
  ) {
    __XenSynthRegistry.warm("wave", e.selectionId);
  } else {
    const source = $w(e.selectionId);
    if (source.kind === "sample" && (!(await bw(source.sampleId, context)) || !token.isCurrent()))
      return;
  }
  // Wave preview provides a one-shot override. Never temporarily edit live
  // preset, enabled flag, overtone parameters, or ongoing arp queues.
  e.playWaveStartSound(220, false, {
    waveStarterPresetOverride: e.selectionId,
    waveStarterPreview: true,
    waveStarterPreviewDurationSec: e.previewDurationSec
  });
}
async function vEe(/** @type {Xen.Props<'nexusParamsRef'>} */ e) {
  const token = o7(yEe, e.nexusParamsRef),
    context = await e.initAudio();
  if (!context || !token.isCurrent()) return;
  __XenP36SamplePreviewOwner.stop(context);
  if (e.selectionId?.startsWith("nodal:")) {
    try {
      await __XenNodalSurfaces.preview(
        "particle",
        e.selectionId,
        { frequency: 330, gain: 0.16, isCurrent: token.isCurrent },
        context
      );
    } catch (error) {
      console.warn("Nodal particle preview unavailable", error);
    }
    return;
  }
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    __XenSynthRegistry.isDirectProvider(e.selectionId)
  ) {
    __XenSynthRegistry.warm("particle", e.selectionId);
  } else {
    const source = particleSound(e.selectionId);
    if (source.kind === "sample" && (!(await bw(source.sampleId, context)) || !token.isCurrent()))
      return;
  }
  const gain = Math.min(
    0.24,
    Math.max(0.08, Math.max(e.nexusParamsRef.current.particleVolume, 0.12))
  );
  e.playNexusAgentTone(
    330,
    gain,
    void 0,
    void 0,
    e.selectionId,
    { x: e.gameWidth * 0.5, y: e.gameHeight * 0.45 },
    "preview",
    void 0,
    { previewDurationSec: e.previewDurationSec }
  );
}
function AEe(/** @type {Xen.Props<'nexusParamsRef'>} */ {
  initAudio: e,
  waveSoundRuntimeRef: t,
  nexusParamsRef: n,
  waveOvertoneArpQueueRef: r,
  playWaveStartSound: a,
  playNexusAgentTone: o,
  gameWidth: i,
  gameHeight: s
}) {
  return {
    previewWavePresetSelection: async (d, opts) =>
      SEe({
        initAudio: e,
        waveSoundRuntimeRef: t,
        nexusParamsRef: n,
        waveOvertoneArpQueueRef: r,
        playWaveStartSound: a,
        selectionId: d,
        previewDurationSec: opts?.lengthSec
      }),
    previewParticlePresetSelectionAction: async (d, opts) =>
      vEe({
        initAudio: e,
        nexusParamsRef: n,
        playNexusAgentTone: o,
        selectionId: d,
        gameWidth: i,
        gameHeight: s,
        previewDurationSec: opts?.lengthSec
      })
  };
}
function xEe({
  ensureAudioReady: e,
  residentAddFrequencyHz: t,
  customResidentSoundPreset: n,
  customResidentElasticPitch: r,
  installationFieldConfigRef: a,
  playNexusAgentTone: o
}) {
  return {
    previewPendingCustomResident: async () => {
      if (!(await e())) return;
      const l = Tj(n, { elasticPitch: r });
      o(
        t * l.collision.freqMul,
        jP(a.current, 0.16, l.collision.ampMul),
        void 0,
        void 0,
        l.collision.preset,
        void 0,
        "resident"
      );
    }
  };
}
const MEe = [],
  wk = () => {
    const e = Gd(750);
    return O0(e).pressureBias;
  },
  wEe = () => fY(Gd(750));
// The rhythm owner suspends its scratchpad autosave while a session suggestion
// borrows its selectors. Saved Drum/Bass libraries are never captured or undone.
let __f351PreviewActive = false;
function __f351BeginPreview() {
  if (__f351PreviewActive) throw Error("A rhythm preview is already active.");
  const copy = (value) => (value == null ? null : JSON.parse(JSON.stringify(value))),
    machine = __mlSharedDrumMachine;
  const before = {
    bass: copy(__f351BassDraft),
    edit: copy(machine.liveEdit),
    past: machine.historyPast.map(copy),
    future: machine.historyFuture.map(copy)
  };
  __f351PreviewActive = true;
  return {
    restore() {
      __f351BassDraft = copy(before.bass);
      kce();
      machine.setLiveEdit(copy(before.edit), true, false);
      machine.historyPast = before.past.map(copy);
      machine.historyFuture = before.future.map(copy);
      machine.editGesture = null;
    },
    finish() {
      __f351PreviewActive = false;
      __f351SaveDraft("bass", __f351BassDraft);
      __f351SaveDraft(
        "drum",
        machine.liveEdit && machine.snapshot
          ? { source: __f351DrumSource(machine.snapshot), edit: copy(machine.liveEdit) }
          : null
      );
      const params = __XenMainRoomSessionBridge.capture().nParamsUI;
      __f350PersistRhythm(/** @type {Xen.LiveParams} */ (params));
      K2e(/** @type {Xen.LiveParams} */ (params));
    }
  };
}

/* BOUNCE-FIX-01: offline bass renders (Bounce, Multitrack, stems) pass their own bassDestination and have no live final mix bus.
   Tech-debt wave 1 made ensureFinalMixBus unconditional ("Bounce failed: e.ensureFinalMixBus is not a function"). */
function __xenBassPrimaryBus(e, ctx) {
  return typeof e.ensureFinalMixBus === "function" ? e.ensureFinalMixBus(ctx) : null;
}
