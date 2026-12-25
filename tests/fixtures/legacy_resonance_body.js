// Frozen production JavaScript before TS-MOD-32 (resonance body and exciter profiles). Parity reference only.
const RH = (e, t, n) => {
    const r = clampNum(t, 0, 1),
      a = clampNum(e.constellationFlux ?? 0, 0, 1),
      o = clampNum(e.constellationTension ?? e.tensionField ?? 0, 0, 1),
      i = clampNum(e.constellationBrightness ?? 0.5, 0, 1),
      s = clampNum(e.coherence ?? 0, 0, 1),
      l = clampNum((e.myceliumBallSpeed ?? 0) / 12, 0, 1),
      c = clampNum((1 - (e.layoutSpread ?? 0)) * 0.62 + (e.nearestNodeEnergy ?? 0) * 0.38, 0, 1),
      d = clampNum(e.constellationCentroidX ?? 0.5, 0, 1),
      p = clampNum(e.constellationCentroidY ?? 0.5, 0, 1),
      f = clampNum(Math.abs(d - 0.5) * 1.45 + Math.abs(p - 0.5) * 0.8, 0, 1),
      b = clampNum(l * (1 - s * 0.42) + a * 0.25, 0, 1),
      g = clampNum(n.roughness * 0.55 + o * 0.3 + a * 0.22 + (1 - s) * 0.16 + f * 0.12, 0, 1),
      y = clampNum(n.air * 0.58 + i * 0.26 + a * 0.16 + (1 - c) * 0.12, 0, 1);
    return {
      gateGlobal: clampNum(r * (0.72 + n.coupling * 0.28) + a * 0.14, 0, 1),
      gateBody: clampNum(r * 0.58 + a * 0.32 + o * 0.18, 0, 1),
      gateShimmer: clampNum(r * 0.34 + i * 0.38 + y * 0.22, 0, 1),
      motion: l,
      coherence: s,
      tension: o,
      brightness: i,
      density: c,
      asymmetry: f,
      drift: b,
      roughness: g,
      air: y
    };
  };
const U4 = (e, t, n) => {
  let r = Number.isFinite(e) && e > 0 ? e : t;
  for (; r < t;) r *= 2;
  for (; r > n;) r /= 2;
  return clampNum(r, t, n);
};
const K4 = {
  modeRatioMul: [1, 1, 1, 1],
  modeGainMul: [1, 1, 1, 1],
  qMul: 1,
  exciterMul: 1,
  noiseMul: 1,
  pulseMul: 1,
  highpassMul: 1,
  lowpassMul: 1,
  preDriveMul: 1,
  postDriveMul: 1,
  masterMul: 1,
  groupBias: {}
};
const $4 = {
  metallic: {
    modeRatioMul: [1, 1.08, 1.26, 1.48],
    modeGainMul: [0.86, 1.02, 1.18, 1.26],
    qMul: 1.18,
    exciterMul: 0.95,
    noiseMul: 0.92,
    pulseMul: 1.08,
    highpassMul: 1.16,
    lowpassMul: 1.08,
    preDriveMul: 1.08,
    postDriveMul: 1.14,
    masterMul: 1,
    groupBias: { shimmer: 1.16, roughness: 1.12 }
  },
  vocal_choir: {
    modeRatioMul: [1, 1.18, 1.5, 2.06],
    modeGainMul: [0.82, 1.18, 1.14, 0.84],
    qMul: 1.12,
    exciterMul: 0.88,
    noiseMul: 0.82,
    pulseMul: 0.96,
    highpassMul: 0.96,
    lowpassMul: 0.92,
    preDriveMul: 0.94,
    postDriveMul: 1.02,
    masterMul: 1,
    groupBias: { formant: 1.22, shimmer: 1.06 }
  },
  reed_drone: {
    modeRatioMul: [1, 1.14, 1.78, 2.58],
    modeGainMul: [0.94, 1.02, 1.06, 0.84],
    qMul: 1.08,
    exciterMul: 0.96,
    noiseMul: 1.08,
    pulseMul: 1.04,
    highpassMul: 1.04,
    lowpassMul: 0.94,
    preDriveMul: 1.08,
    postDriveMul: 1.04,
    masterMul: 1,
    groupBias: { formant: 1.08, roughness: 1.1 }
  },
  pulse_matrix: {
    modeRatioMul: [1, 1.12, 1.62, 2.1],
    modeGainMul: [0.92, 1.04, 1.12, 1],
    qMul: 1.05,
    exciterMul: 1.15,
    noiseMul: 0.9,
    pulseMul: 1.22,
    highpassMul: 1.04,
    lowpassMul: 1.04,
    preDriveMul: 1.12,
    postDriveMul: 1.08,
    masterMul: 1.02,
    groupBias: { roughness: 1.08, shimmer: 1.06 }
  },
  glass_pipe: {
    modeRatioMul: [1, 1.34, 1.92, 2.6],
    modeGainMul: [0.56, 0.94, 1.22, 1.34],
    qMul: 1.34,
    exciterMul: 0.84,
    noiseMul: 0.74,
    pulseMul: 0.94,
    highpassMul: 1.3,
    lowpassMul: 1.22,
    preDriveMul: 0.9,
    postDriveMul: 1.12,
    masterMul: 0.98,
    groupBias: { fundamental: 0.84, formant: 1.1, shimmer: 1.24 }
  },
  membrane_bloom: {
    modeRatioMul: [1, 1.06, 1.32, 1.74],
    modeGainMul: [1.28, 1.02, 0.76, 0.52],
    qMul: 0.82,
    exciterMul: 1.22,
    noiseMul: 0.78,
    pulseMul: 0.9,
    highpassMul: 0.7,
    lowpassMul: 0.82,
    preDriveMul: 1.08,
    postDriveMul: 0.94,
    masterMul: 1.08,
    groupBias: { fundamental: 1.22, shimmer: 0.72, roughness: 0.82 }
  },
  bronze_reed: {
    modeRatioMul: [1, 1.18, 1.74, 2.48],
    modeGainMul: [0.88, 1.08, 1.02, 0.8],
    qMul: 1.14,
    exciterMul: 0.96,
    noiseMul: 1.12,
    pulseMul: 1.06,
    highpassMul: 1.06,
    lowpassMul: 0.96,
    preDriveMul: 1.12,
    postDriveMul: 1.08,
    masterMul: 1.02,
    groupBias: { formant: 1.1, roughness: 1.16 }
  },
  dust_bow: {
    modeRatioMul: [1, 1.26, 1.62, 2.14],
    modeGainMul: [0.92, 1.02, 1.08, 1],
    qMul: 1.02,
    exciterMul: 0.82,
    noiseMul: 1.26,
    pulseMul: 0.88,
    highpassMul: 1.08,
    lowpassMul: 0.92,
    preDriveMul: 0.98,
    postDriveMul: 1.04,
    masterMul: 1,
    groupBias: { fundamental: 0.9, shimmer: 1.18, roughness: 1.06 }
  },
  cello: {
    modeRatioMul: [1, 1.12, 1.52, 2.02],
    modeGainMul: [1.12, 1.02, 0.88, 0.68],
    qMul: 0.94,
    exciterMul: 1.02,
    noiseMul: 0.86,
    pulseMul: 0.94,
    highpassMul: 0.84,
    lowpassMul: 0.88,
    preDriveMul: 1.04,
    postDriveMul: 0.98,
    masterMul: 1.06,
    groupBias: { fundamental: 1.14, formant: 1.04 }
  },
  saxophon: {
    modeRatioMul: [1, 1.2, 1.68, 2.32],
    modeGainMul: [0.94, 1.1, 1.04, 0.82],
    qMul: 1.1,
    exciterMul: 1.02,
    noiseMul: 1.08,
    pulseMul: 1,
    highpassMul: 1.02,
    lowpassMul: 0.96,
    preDriveMul: 1.1,
    postDriveMul: 1.06,
    masterMul: 1.02,
    groupBias: { formant: 1.12, roughness: 1.08 }
  }
};
const Hpe = (e) => ({
  ...K4,
  ...($4[e] ?? {}),
  groupBias: { ...K4.groupBias, ...($4[e]?.groupBias ?? {}) }
});
const En = (e, t) => ({
  id: e,
  duration: t.duration ?? 0.22,
  attack: t.attack ?? 0.006,
  q: t.q ?? 3.5,
  highpassHz: t.highpassHz ?? 80,
  lowpassHz: t.lowpassHz ?? 2600,
  noiseGain: t.noiseGain ?? 0,
  bodyGain: t.bodyGain ?? 1,
  voices: t.voices ?? []
});
const uH = (e, t, n) => {
    const r = clampNum(e * 0.54 + n * 0.26 + t * 0.2, 0, 1);
    return r < 0.22
      ? "Membran"
      : r < 0.42
        ? "Holz"
        : r < 0.62
          ? "Tube"
          : r < 0.8
            ? "Metal"
            : "Glass";
  },
  dH = (e, t, n) => {
    const r = clampNum(e.constellationTension ?? e.tensionField ?? 0, 0, 1),
      a = clampNum(e.constellationFlux ?? 0, 0, 1),
      o = clampNum(e.constellationBrightness ?? 0.5, 0, 1),
      i = clampNum(n.material, 0, 1),
      s = clampNum(n.resonance, 0, 1),
      l = clampNum(e.coherence ?? 0, 0, 1),
      c = clampNum(t.density, 0, 1),
      d = clampNum(t.roughness, 0, 1),
      p = clampNum(t.air, 0, 1),
      f = clampNum(0.16 + r * 0.24 + a * 0.32 + i * 0.18 + d * 0.12, 0, 1),
      b = clampNum(0.08 + p * 0.5 + a * 0.18 + (1 - c) * 0.1, 0, 1),
      g = clampNum(lerpNum(0.22, 0.88, 1 - s * 0.74 - o * 0.1 + c * 0.08), 0.12, 0.96),
      y = clampNum(0.02 + r * 0.22 + d * 0.28 + i * 0.16, 0, 0.74),
      x = clampNum(0.06 + f * 0.32 + d * 0.24, 0.04, 0.82),
      A = clampNum(0.04 + i * 0.2 + o * 0.16 + d * 0.18, 0.03, 0.76),
      M = clampNum(1 - (t.drift * 0.52 + (1 - l) * 0.34 + y * 0.18), 0.08, 1),
      v = clampNum(n.coupling * 0.54 + s * 0.22 + a * 0.14 + r * 0.1, 0, 1),
      w = clampNum(s * 0.58 + o * 0.18 + c * 0.14 + l * 0.1, 0, 1),
      R = {
        fundamental: clampNum(0.52 + c * 0.24 + l * 0.14 - p * 0.12, 0.25, 1.2),
        formant: clampNum(0.42 + w * 0.42 + o * 0.14, 0.18, 1.15),
        shimmer: clampNum(0.2 + o * 0.46 + p * 0.3 + a * 0.1, 0.1, 1.25),
        roughness: clampNum(0.1 + d * 0.58 + y * 0.24, 0.06, 1.2)
      };
    return {
      materialLabel: uH(i, r, o),
      exciterHardness: f,
      exciterNoise: b,
      damping: g,
      inharmonicity: y,
      air: p,
      saturationPre: x,
      saturationPost: A,
      driftCoherence: M,
      bodyMix: v,
      resonanceFocus: w,
      partialGroups: R
    };
  };
const __wave39MakeBodyProfile = (e) => {
  switch (e) {
    case "bell_tone":
      return En("wave-bell", {
        duration: 0.34,
        attack: 0.004,
        q: 5.2,
        highpassHz: 180,
        lowpassHz: 5200,
        bodyGain: 0.9,
        voices: [
          { type: "sine", ratio: 1, gain: 0.78 },
          { type: "triangle", ratio: 2.02, gain: 0.34, delay: 0.012 }
        ]
      });
    case "deep_sub":
      return En("wave-sub", {
        duration: 0.42,
        attack: 0.01,
        q: 2.2,
        highpassHz: 40,
        lowpassHz: 1200,
        bodyGain: 1.18,
        voices: [
          { type: "sine", ratio: 0.5, gain: 1 },
          { type: "triangle", ratio: 0.74, gain: 0.34, delay: 0.018 }
        ]
      });
    case "vibrato_glass":
      return En("wave-vibrato-glass", {
        duration: 0.3,
        attack: 0.006,
        q: 4.8,
        highpassHz: 220,
        lowpassHz: 5600,
        noiseGain: 0.04,
        bodyGain: 0.92,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.7 },
          { type: "sine", ratio: 2.01, gain: 0.28, detuneCents: 8, delay: 0.015 }
        ]
      });
    case "tape_halo":
      return En("wave-tape", {
        duration: 0.4,
        attack: 0.01,
        q: 3.1,
        highpassHz: 90,
        lowpassHz: 2600,
        noiseGain: 0.08,
        bodyGain: 0.94,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.72 },
          { type: "sine", ratio: 1.5, gain: 0.24, delay: 0.03 }
        ]
      });
    case "membrane_thump":
      return En("wave-thump", {
        duration: 0.18,
        attack: 0.002,
        q: 1.9,
        highpassHz: 35,
        lowpassHz: 900,
        noiseGain: 0.03,
        bodyGain: 1.22,
        voices: [
          { type: "triangle", ratio: 0.5, gain: 1 },
          { type: "sine", ratio: 1, gain: 0.32 }
        ]
      });
    case "reed_sigh":
      return En("wave-reed", {
        duration: 0.26,
        attack: 0.004,
        q: 3.9,
        highpassHz: 140,
        lowpassHz: 2200,
        noiseGain: 0.11,
        bodyGain: 1.04,
        voices: [
          { type: "square", ratio: 1, gain: 0.6 },
          { type: "triangle", ratio: 1.48, gain: 0.24, delay: 0.015 }
        ]
      });
    case "spark_chime":
      return En("wave-spark", {
        duration: 0.16,
        attack: 0.002,
        q: 6.2,
        highpassHz: 280,
        lowpassHz: 6400,
        noiseGain: 0.06,
        bodyGain: 0.82,
        voices: [
          { type: "sine", ratio: 1, gain: 0.64 },
          { type: "triangle", ratio: 2.48, gain: 0.2 },
          { type: "sine", ratio: 3.72, gain: 0.14, delay: 0.01 }
        ]
      });
    case "kalimba_tine":
      return En("wave-kalimba-tine", {
        duration: 0.22,
        attack: 0.002,
        q: 4.6,
        highpassHz: 180,
        lowpassHz: 3600,
        noiseGain: 0.02,
        bodyGain: 0.9,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.72 },
          { type: "sine", ratio: 2.02, gain: 0.2, delay: 0.012 }
        ]
      });
    case "gong_wash":
      return En("wave-gong-wash", {
        duration: 0.62,
        attack: 0.01,
        q: 3.4,
        highpassHz: 90,
        lowpassHz: 3200,
        noiseGain: 0.08,
        bodyGain: 1.02,
        voices: [
          { type: "sine", ratio: 1, gain: 0.66 },
          { type: "triangle", ratio: 1.5, gain: 0.22, delay: 0.02 },
          { type: "sine", ratio: 2.48, gain: 0.14, delay: 0.06 }
        ]
      });
    case "chime_spray":
      return En("wave-chime-spray", {
        duration: 0.2,
        attack: 0.002,
        q: 6.6,
        highpassHz: 300,
        lowpassHz: 6600,
        noiseGain: 0.05,
        bodyGain: 0.8,
        voices: [
          { type: "sine", ratio: 1, gain: 0.58 },
          { type: "triangle", ratio: 2.62, gain: 0.18 },
          { type: "sine", ratio: 3.94, gain: 0.12, delay: 0.008 }
        ]
      });
    case "dust_pulse":
      return En("wave-dust-pulse", {
        duration: 0.14,
        attack: 0.0015,
        q: 5,
        highpassHz: 260,
        lowpassHz: 5200,
        noiseGain: 0.1,
        bodyGain: 0.78,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.46 },
          { type: "sine", ratio: 2.2, gain: 0.14, delay: 0.004 },
          { type: "sine", ratio: 3.36, gain: 0.08, delay: 0.012 }
        ]
      });
    case "bowed_glass":
      return En("wave-bowed-glass", {
        duration: 0.44,
        attack: 0.014,
        q: 4.6,
        highpassHz: 160,
        lowpassHz: 4200,
        noiseGain: 0.1,
        bodyGain: 0.96,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.68 },
          { type: "sine", ratio: 2.01, gain: 0.24, delay: 0.04 }
        ]
      });
    case "clean_pluck":
      return En("wave-clean-pluck", {
        duration: 0.14,
        attack: 0.002,
        q: 2.8,
        highpassHz: 120,
        lowpassHz: 1800,
        bodyGain: 0.94,
        voices: [{ type: "sawtooth", ratio: 1, gain: 0.7 }]
      });
    case "soft_pluck":
      return En("wave-soft-pluck", {
        duration: 0.18,
        attack: 0.003,
        q: 2.6,
        highpassHz: 90,
        lowpassHz: 1600,
        bodyGain: 1.02,
        voices: [{ type: "triangle", ratio: 1, gain: 0.66 }]
      });
    case "glass_ping":
    default:
      return En("wave-glass", {
        duration: 0.22,
        attack: 0.003,
        q: 4.8,
        highpassHz: 180,
        lowpassHz: 5e3,
        bodyGain: 0.88,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.74 },
          { type: "sine", ratio: 2.02, gain: 0.24, delay: 0.012 }
        ]
      });
  }
};
const kH = (e, t = 0) => {
  const n =
      typeof t == "number"
        ? { brightness: clampNum(t, 0, 1), attackHardness: clampNum(t, 0, 1) }
        : { brightness: clampNum(t.brightness, 0, 1), attackHardness: clampNum(t.attackHardness, 0, 1) },
    r = n.brightness,
    a = n.attackHardness;
  switch (e) {
    case "marimba":
      return En("particle-marimba", {
        duration: 0.17 + r * 0.06 - a * 0.03,
        attack: 0.0015 + (1 - a) * 0.0012,
        q: 2.4 + a * 1.8,
        highpassHz: 110 + a * 60,
        lowpassHz: 2100 + r * 1500,
        noiseGain: 0.01 + a * 0.03,
        bodyGain: 1.04,
        voices: [
          { type: "sine", ratio: 1, gain: 0.8 },
          { type: "sine", ratio: 3.2 + r * 0.6, gain: 0.18 }
        ]
      });
    case "fm_bell":
      return En("particle-fm-bell", {
        duration: 0.32 + r * 0.1 - a * 0.04,
        attack: 0.0018 + (1 - a) * 0.0018,
        q: 4.2 + a * 2.2,
        highpassHz: 170 + a * 80,
        lowpassHz: 4200 + r * 1e3,
        bodyGain: 0.88,
        voices: [
          { type: "sine", ratio: 1, gain: 0.72 },
          { type: "triangle", ratio: 1.38 + r * 0.12, gain: 0.34 },
          { type: "triangle", ratio: 2.28 + r * 0.55, gain: 0.14 }
        ]
      });
    case "steel_pan":
      return En("particle-pan", {
        duration: 0.25 + r * 0.08 - a * 0.04,
        attack: 0.0024 + (1 - a) * 0.0024,
        q: 3.8 + a * 1.3,
        highpassHz: 140 + a * 50,
        lowpassHz: 3400 + r * 1200,
        bodyGain: 0.96,
        voices: [
          { type: "sine", ratio: 1, gain: 0.78 },
          { type: "sine", ratio: 1.08 + r * 0.12, gain: 0.28, delay: 0.02 }
        ]
      });
    case "crystal_bowl":
      return En("particle-bowl", {
        duration: 0.5 + r * 0.24 - a * 0.08,
        attack: 0.006 + (1 - a) * 0.006,
        q: 5 + a * 1.2,
        highpassHz: 70 + a * 40,
        lowpassHz: 1500 + r * 420,
        bodyGain: 0.86,
        voices: [
          { type: "sine", ratio: 1, gain: 0.76 },
          { type: "sine", ratio: 1.01 + r * 0.02, gain: 0.22, delay: 0.08 }
        ]
      });
    case "velvet_bloom":
      return En("particle-velvet", {
        duration: 0.42 + r * 0.16 - a * 0.08,
        attack: 0.007 + (1 - a) * 0.007,
        q: 2.8 + a * 1.2,
        highpassHz: 80 + a * 40,
        lowpassHz: 2100 + r * 900,
        noiseGain: 0.02 + a * 0.03,
        bodyGain: 0.92,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.7 },
          { type: "sine", ratio: 1.46 + r * 0.12, gain: 0.24, delay: 0.04 }
        ]
      });
    case "shimmer_pad":
      return En("particle-shimmer", {
        duration: 0.46 + r * 0.2 - a * 0.08,
        attack: 0.006 + (1 - a) * 0.006,
        q: 4.1 + a * 1.3,
        highpassHz: 110 + a * 50,
        lowpassHz: 3200 + r * 1200,
        noiseGain: 0.03 + a * 0.03,
        bodyGain: 0.86,
        voices: [
          { type: "sine", ratio: 1, gain: 0.68 },
          { type: "triangle", ratio: 1.96 + r * 0.14, gain: 0.24, delay: 0.06 },
          { type: "sine", ratio: 2.96 + r * 0.16, gain: 0.12, delay: 0.11 }
        ]
      });
    case "dust_chime":
      return En("particle-dust-chime", {
        duration: 0.14 + r * 0.09 - a * 0.03,
        attack: 0.0012 + (1 - a) * 0.0012,
        q: 5.6 + a * 1.8,
        highpassHz: 260 + a * 120,
        lowpassHz: 5e3 + r * 1800,
        noiseGain: 0.08 + a * 0.06,
        bodyGain: 0.76,
        voices: [
          { type: "sine", ratio: 1, gain: 0.56 },
          { type: "triangle", ratio: 2.56 + r * 0.42, gain: 0.16 },
          { type: "sine", ratio: 3.84 + r * 0.56, gain: 0.08, delay: 0.008 }
        ]
      });
    case "rubber_click":
      return En("particle-rubber", {
        duration: 0.08 + r * 0.025 - a * 0.02,
        attack: 0.001 + (1 - a) * 9e-4,
        q: 1.6 + a * 1.2,
        highpassHz: 60 + a * 30,
        lowpassHz: 1200 + r * 600,
        noiseGain: 0.02 + a * 0.03,
        bodyGain: 1.18,
        voices: [{ type: "triangle", ratio: 0.84 + r * 0.12, gain: 0.9 }]
      });
    case "reed_pop":
      return En("particle-reed-pop", {
        duration: 0.11 + r * 0.05 - a * 0.03,
        attack: 0.0012 + (1 - a) * 0.0012,
        q: 3.4 + a * 1.8,
        highpassHz: 140 + a * 50,
        lowpassHz: 1800 + r * 900,
        noiseGain: 0.06 + a * 0.05,
        bodyGain: 1.04,
        voices: [
          { type: "square", ratio: 1, gain: 0.66 },
          { type: "triangle", ratio: 1.46 + r * 0.16, gain: 0.18, delay: 0.01 }
        ]
      });
    case "granular_spark":
      return En("particle-granular", {
        duration: 0.12 + r * 0.06 - a * 0.03,
        attack: 0.001 + (1 - a) * 0.001,
        q: 4.9 + a * 1.9,
        highpassHz: 220 + a * 120,
        lowpassHz: 3800 + r * 1400,
        noiseGain: 0.08 + a * 0.08,
        bodyGain: 0.82,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.5 },
          { type: "sine", ratio: 2.12 + r * 0.26, gain: 0.14, delay: 0.004 },
          { type: "sine", ratio: 3.2 + r * 0.32, gain: 0.1, delay: 0.012 }
        ]
      });
    case "kalimba":
      return En("particle-kalimba", {
        duration: 0.18 + r * 0.08 - a * 0.04,
        attack: 0.0014 + (1 - a) * 0.0012,
        q: 3.8 + a * 1.4,
        highpassHz: 140 + a * 50,
        lowpassHz: 2600 + r * 1200,
        bodyGain: 0.96,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.74 },
          { type: "sine", ratio: 2.04 + r * 0.18, gain: 0.16, delay: 0.012 }
        ]
      });
    case "gong":
      return En("particle-gong", {
        duration: 0.56 + r * 0.24 - a * 0.08,
        attack: 0.004 + (1 - a) * 0.003,
        q: 3.2 + a * 1.2,
        highpassHz: 80 + a * 30,
        lowpassHz: 2200 + r * 900,
        noiseGain: 0.04 + a * 0.04,
        bodyGain: 1,
        voices: [
          { type: "sine", ratio: 1, gain: 0.62 },
          { type: "triangle", ratio: 1.5, gain: 0.22, delay: 0.02 },
          { type: "sine", ratio: 2.46 + r * 0.2, gain: 0.12, delay: 0.06 }
        ]
      });
    case "chime":
      return En("particle-chime", {
        duration: 0.22 + r * 0.1 - a * 0.04,
        attack: 0.0014 + (1 - a) * 0.0012,
        q: 5.4 + a * 1.6,
        highpassHz: 220 + a * 80,
        lowpassHz: 4600 + r * 1600,
        bodyGain: 0.82,
        voices: [
          { type: "sine", ratio: 1, gain: 0.58 },
          { type: "triangle", ratio: 2.5 + r * 0.22, gain: 0.16 },
          { type: "sine", ratio: 3.78 + r * 0.28, gain: 0.1, delay: 0.008 }
        ]
      });
    case "tine":
      return En("particle-tine", {
        duration: 0.14 + r * 0.06 - a * 0.03,
        attack: 0.001 + (1 - a) * 0.001,
        q: 4.2 + a * 1.6,
        highpassHz: 180 + a * 60,
        lowpassHz: 3200 + r * 1100,
        bodyGain: 0.9,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.68 },
          { type: "sine", ratio: 2.08 + r * 0.16, gain: 0.14, delay: 0.005 }
        ]
      });
    case "reed_tap":
      return En("particle-reed-tap", {
        duration: 0.095 + r * 0.04 - a * 0.025,
        attack: 0.001 + (1 - a) * 0.001,
        q: 3.2 + a * 1.4,
        highpassHz: 120 + a * 40,
        lowpassHz: 1700 + r * 700,
        noiseGain: 0.05 + a * 0.04,
        bodyGain: 1,
        voices: [
          { type: "square", ratio: 1, gain: 0.6 },
          { type: "triangle", ratio: 1.42 + r * 0.14, gain: 0.16, delay: 0.008 }
        ]
      });
    case "blip":
      return En("particle-blip", {
        duration: 0.07 + r * 0.025 - a * 0.018,
        attack: 9e-4 + (1 - a) * 8e-4,
        q: 4.8 + a * 1.7,
        highpassHz: 260 + a * 90,
        lowpassHz: 4200 + r * 1400,
        bodyGain: 0.74,
        voices: [
          { type: "sine", ratio: 1, gain: 0.5 },
          { type: "triangle", ratio: 2.22 + r * 0.2, gain: 0.12 }
        ]
      });
    case "shimmer":
      return En("particle-shimmer-alt", {
        duration: 0.34 + r * 0.16 - a * 0.06,
        attack: 0.003 + (1 - a) * 0.003,
        q: 5 + a * 1.3,
        highpassHz: 180 + a * 70,
        lowpassHz: 5200 + r * 1300,
        noiseGain: 0.04 + a * 0.03,
        bodyGain: 0.8,
        voices: [
          { type: "sine", ratio: 1, gain: 0.6 },
          { type: "triangle", ratio: 2.02 + r * 0.12, gain: 0.18, delay: 0.04 },
          { type: "sine", ratio: 3.04 + r * 0.16, gain: 0.1, delay: 0.09 }
        ]
      });
    case "dust":
      return En("particle-dust-alt", {
        duration: 0.1 + r * 0.05 - a * 0.025,
        attack: 0.001 + (1 - a) * 0.001,
        q: 5.2 + a * 1.7,
        highpassHz: 300 + a * 120,
        lowpassHz: 5400 + r * 1200,
        noiseGain: 0.12 + a * 0.08,
        bodyGain: 0.68,
        voices: [
          { type: "sine", ratio: 1, gain: 0.42 },
          { type: "triangle", ratio: 2.8 + r * 0.32, gain: 0.1, delay: 0.006 }
        ]
      });
    case "pizzicato":
      return En("particle-pizz", {
        duration: 0.1 + r * 0.04 - a * 0.025,
        attack: 0.0012 + (1 - a) * 0.001,
        q: 2.6 + a * 1.8,
        highpassHz: 120 + a * 40,
        lowpassHz: 1500 + r * 700,
        bodyGain: 1.02,
        voices: [{ type: "triangle", ratio: 1, gain: 0.74 }]
      });
    case "woodblock":
      return En("particle-wood", {
        duration: 0.065 + r * 0.025 - a * 0.015,
        attack: 8e-4 + (1 - a) * 6e-4,
        q: 2.8 + a * 1.4,
        highpassHz: 120 + a * 40,
        lowpassHz: 1200 + r * 700,
        bodyGain: 1.14,
        voices: [{ type: "triangle", ratio: 1, gain: 0.8 }]
      });
    case "soft_pluck":
      return En("particle-soft", {
        duration: 0.16 + r * 0.06 - a * 0.04,
        attack: 0.0016 + (1 - a) * 0.0014,
        q: 2.2 + a * 1.8,
        highpassHz: 90 + a * 40,
        lowpassHz: 1500 + r * 850,
        bodyGain: 0.98,
        voices: [{ type: "triangle", ratio: 1, gain: 0.72 }]
      });
    case "glass_ping":
    default:
      return En("particle-glass", {
        duration: 0.2 + r * 0.1 - a * 0.04,
        attack: 0.0015 + (1 - a) * 0.0015,
        q: 4.1 + a * 1.9,
        highpassHz: 170 + a * 60,
        lowpassHz: 3400 + r * 1800,
        bodyGain: 0.88,
        voices: [
          { type: "triangle", ratio: 1, gain: 0.74 },
          { type: "sine", ratio: 1.92 + r * 0.2, gain: 0.24, delay: 0.02 }
        ]
      });
  }
};
const PH = (e, t, n, r, a = "warm_pad") => {
  const o = Hpe(a),
    i = clampNum(e.constellationTension ?? e.tensionField ?? 0, 0, 1),
    s = clampNum(e.constellationFlux ?? 0, 0, 1),
    l = clampNum(e.constellationBrightness ?? 0.5, 0, 1),
    c = (e.constellationRatios?.length ? e.constellationRatios : [1.18, 1.46, 1.94]).slice(0, 3);
  for (; c.length < 3;) c.push(1.18 + c.length * 0.46);
  const d = clampNum(r.drift, 0, 1),
    p = clampNum(e.constellationCentroidX ?? 0.5, 0, 1),
    f = n.inharmonicity * 0.16 + i * 0.08,
    b = 1.8 + n.resonanceFocus * 4.6 + (1 - n.damping) * 2.4,
    g = 0.008 + n.bodyMix * 0.02 + s * 0.014,
    x = [1, c[0] * (1 + f * 0.18), c[1] * (1 + f * 0.3), c[2] * (1 + f * 0.46)]
      .map((A, M) => A * (o.modeRatioMul[M] ?? 1))
      .map((A, M) => {
        const v = U4(t * A * (1 + (p - 0.5) * 0.035 * M), 90, 5400),
          w = clampNum((b + M * (0.8 + l * 0.35) - d * M * 0.6) * o.qMul, 1.2, 18),
          k = clampNum(
            g *
              (M === 0 ? 1.1 : M === 1 ? 0.92 : M === 2 ? 0.72 : 0.52) *
              (0.72 + l * 0.34 + i * 0.28) *
              (o.modeGainMul[M] ?? 1),
            0.001,
            0.09
          );
        return { freq: v, q: w, gain: k };
      });
  return {
    exciterGain: clampNum(
      (0.001 + r.gateBody * 0.018 + s * 0.012 + n.exciterHardness * 0.008) * o.exciterMul,
      0.001,
      0.09
    ),
    noiseGain: clampNum((5e-4 + n.exciterNoise * 0.02 + r.air * 0.008) * o.noiseMul, 5e-4, 0.065),
    pulseFrequency: U4(t * (1.2 + n.exciterHardness * 1.8 + l * 0.6) * o.pulseMul, 40, 2200),
    highpassHz: clampNum((80 + n.exciterHardness * 260 + l * 160) * o.highpassMul, 40, 1800),
    lowpassHz: clampNum((1400 + l * 2600 + n.air * 1100 - n.damping * 520) * o.lowpassMul, 700, 7800),
    preDriveAmount: clampNum(
      n.saturationPre * (0.75 + s * 0.45 + r.roughness * 0.2) * o.preDriveMul,
      0.02,
      1
    ),
    postDriveAmount: clampNum(n.saturationPost * (0.72 + l * 0.32 + i * 0.28) * o.postDriveMul, 0.02, 1),
    masterGain: clampNum((1e-4 + n.bodyMix * 0.08 + s * 0.025 + l * 0.012) * o.masterMul, 1e-4, 0.2),
    modes: x,
    partialGroups: {
      fundamental: clampNum(n.partialGroups.fundamental * (o.groupBias.fundamental ?? 1), 0.18, 1.4),
      formant: clampNum(n.partialGroups.formant * (o.groupBias.formant ?? 1), 0.14, 1.35),
      shimmer: clampNum(n.partialGroups.shimmer * (o.groupBias.shimmer ?? 1), 0.08, 1.4),
      roughness: clampNum(n.partialGroups.roughness * (o.groupBias.roughness ?? 1), 0.05, 1.35)
    }
  };
};
const Vpe = (e, t) => {
  if (e === "Root") return t.fundamental;
  const n = e.match(/(\d+)\/(\d+)/);
  if (!n) return 1;
  const r = Number(n[1]) / Number(n[2]);
  return !Number.isFinite(r) || r <= 0
    ? 1
    : r <= 1.6
      ? t.fundamental
      : r <= 2.4
        ? t.formant
        : r <= 4.2
          ? t.shimmer
          : t.roughness;
};
