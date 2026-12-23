/**
 * Voice Ownership & LRF52 Primary Routing
 *
 * Part 1 of the audio voice/RFL runtime (split with 01b_material_library_and_rfl_bank.js).
 * Manages material voice mix/pitch/pan binding, active voice leases, and LRF52 ownership.
 */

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
function CH(e) {
  const key = Object.prototype.hasOwnProperty.call(fL.presets, e) ? e : "glass_ping";
  let p = __wave39BodyProfiles.get(key);
  if (!p) {
    p = __wave39MakeBodyProfile(key);
    __wave39BodyProfiles.set(key, p);
  }
  return p;
}
const kH = (e, t = 0) => {
  const n =
      typeof t == "number"
        ? { brightness: jr(t, 0, 1), attackHardness: jr(t, 0, 1) }
        : { brightness: jr(t.brightness, 0, 1), attackHardness: jr(t.attackHardness, 0, 1) },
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
    i = jr(e.constellationTension ?? e.tensionField ?? 0, 0, 1),
    s = jr(e.constellationFlux ?? 0, 0, 1),
    l = jr(e.constellationBrightness ?? 0.5, 0, 1),
    c = (e.constellationRatios?.length ? e.constellationRatios : [1.18, 1.46, 1.94]).slice(0, 3);
  for (; c.length < 3;) c.push(1.18 + c.length * 0.46);
  const d = jr(r.drift, 0, 1),
    p = jr(e.constellationCentroidX ?? 0.5, 0, 1),
    f = n.inharmonicity * 0.16 + i * 0.08,
    b = 1.8 + n.resonanceFocus * 4.6 + (1 - n.damping) * 2.4,
    g = 0.008 + n.bodyMix * 0.02 + s * 0.014,
    x = [1, c[0] * (1 + f * 0.18), c[1] * (1 + f * 0.3), c[2] * (1 + f * 0.46)]
      .map((A, M) => A * (o.modeRatioMul[M] ?? 1))
      .map((A, M) => {
        const v = U4(t * A * (1 + (p - 0.5) * 0.035 * M), 90, 5400),
          w = jr((b + M * (0.8 + l * 0.35) - d * M * 0.6) * o.qMul, 1.2, 18),
          k = jr(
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
    exciterGain: jr(
      (0.001 + r.gateBody * 0.018 + s * 0.012 + n.exciterHardness * 0.008) * o.exciterMul,
      0.001,
      0.09
    ),
    noiseGain: jr((5e-4 + n.exciterNoise * 0.02 + r.air * 0.008) * o.noiseMul, 5e-4, 0.065),
    pulseFrequency: U4(t * (1.2 + n.exciterHardness * 1.8 + l * 0.6) * o.pulseMul, 40, 2200),
    highpassHz: jr((80 + n.exciterHardness * 260 + l * 160) * o.highpassMul, 40, 1800),
    lowpassHz: jr((1400 + l * 2600 + n.air * 1100 - n.damping * 520) * o.lowpassMul, 700, 7800),
    preDriveAmount: jr(
      n.saturationPre * (0.75 + s * 0.45 + r.roughness * 0.2) * o.preDriveMul,
      0.02,
      1
    ),
    postDriveAmount: jr(n.saturationPost * (0.72 + l * 0.32 + i * 0.28) * o.postDriveMul, 0.02, 1),
    masterGain: jr((1e-4 + n.bodyMix * 0.08 + s * 0.025 + l * 0.012) * o.masterMul, 1e-4, 0.2),
    modes: x,
    partialGroups: {
      fundamental: jr(n.partialGroups.fundamental * (o.groupBias.fundamental ?? 1), 0.18, 1.4),
      formant: jr(n.partialGroups.formant * (o.groupBias.formant ?? 1), 0.14, 1.35),
      shimmer: jr(n.partialGroups.shimmer * (o.groupBias.shimmer ?? 1), 0.08, 1.4),
      roughness: jr(n.partialGroups.roughness * (o.groupBias.roughness ?? 1), 0.05, 1.35)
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
const __xenLive15Uninitialized = {};
function __xenLive15OwnedRef(create) {
  const ref = P.useRef(__xenLive15Uninitialized);
  if (ref.current === __xenLive15Uninitialized) ref.current = create();
  return ref;
}
function Wpe() {
  const [e, t] = P.useState(!1),
    [n, r] = P.useState({ tension: 0, slimLayers: 0.8, rawReality: 0.3, intensityGlobal: 0.48 }),
    [a, o] = P.useState($5),
    [i, s] = P.useState(Wl),
    [l, c] = P.useState(eI),
    [d, p] = P.useState(!0),
    [f, b] = P.useState(0),
    [g, y] = P.useState("breath"),
    [x, A] = P.useState("master"),
    [M, v] = P.useState(0.58),
    [w, R] = P.useState(0.42),
    [k, I] = P.useState(!1),
    [E, F] = P.useState(!0),
    [, L] = P.useState(null),
    [B, O] = P.useState("scanner"),
    [T, _] = P.useState("hybrid"),
    [G, j] = P.useState(4),
    [N, W] = P.useState(!0),
    [V, U] = P.useState(ay),
    [H, q] = P.useState("installation"),
    [K, Y] = P.useState(Q4),
    [J, Z] = P.useState(VA),
    [te, X] = P.useState(null),
    [Q, ne] = P.useState("New constellation"),
    [ee, ie] = P.useState(() => rI(220)),
    [de, oe] = P.useState(VA.residentSound),
    [ue, fe] = P.useState(!1),
    [he, re] = P.useState(() => Ow()),
    [le, Ae] = P.useState("Flowing Mycelium"),
    ce = P.useRef(VA),
    ge = P.useRef(!1),
    Ce = P.useRef(!0),
    Re = P.useRef(ay),
    se = P.useRef("installation"),
    xe = P.useRef(Q4),
    Be = __xenLive15OwnedRef(Ipe),
    Ie = P.useRef($5),
    Qe = P.useRef(Wl),
    Ne = P.useRef(eI),
    Ue = P.useRef(null),
    Ye = P.useRef({ particles: null, drone: null, waves: null, myzel: null, forge: null }),
    Ve = P.useRef({ drone: !1, myzel: !1 }),
    tt = P.useRef(null),
    dt = P.useRef("auto"),
    gt = P.useRef(null),
    Ge = P.useRef({ nodeIndex: null, offsetX: 0, offsetY: 0 }),
    Te = P.useRef({
      nodes: [],
      cursor: { x: 0, y: 0, vx: 0, vy: 0 },
      osc: null,
      filter: null,
      gain: null,
      fmOsc: null,
      fmGain: null
    }),
    rt = __xenLive15OwnedRef(Fd),
    lt = P.useRef({
      ratios: [1.25, 1.5, 1.875],
      tension: 0,
      brightness: 0.5,
      centroidX: 0.5,
      centroidY: 0.5,
      flux: 0
    }),
    ut = P.useRef(0.35),
    at = __xenLive15OwnedRef(() => ({ ...IT(Fd(), 0), formantWet: 0 })),
    qe = __xenLive15OwnedRef(() => ET(Fd(), 0.48, 55, "scanner", "hybrid")),
    mt = P.useRef(0),
    It = __xenLive15OwnedRef(ype),
    Ct = P.useRef(0),
    St = __xenLive15OwnedRef(ipe),
    At = __xenLive15OwnedRef(mpe),
    Et = __xenLive15OwnedRef(() => RH(Fd(), 0, ay)),
    Se = __xenLive15OwnedRef(() => dH(Fd(), Et.current, ay)),
    be = __xenLive15OwnedRef(() => PH(Fd(), 110, Se.current, Et.current)),
    ve = P.useRef({ pre: -1, post: -1 }),
    Je = P.useRef(null),
    Oe = P.useRef("Flowing Mycelium"),
    Xe = P.useMemo(() => H0.find((st) => st.id === x) ?? H0[0], [x]),
    it = P.useMemo(
      () => ({
        installationSharedFieldActive: e,
        installResidentsEnabled: J.residentsEnabled,
        installAttractCursor: J.nomadAttractors.cursor,
        installAttractOscillatorBall: J.nomadAttractors.oscillatorBall,
        installResidentWaveExcitationEnabled: J.residentWaveExcitation.sonarWaves,
        installResidentBallCouplingEnabled: J.residentBallCoupling.oscillatorBall
      }),
      [J, e, H]
    ),
    Ze = P.useMemo(
      () => ({
        installationFieldConfigRef: ce,
        installationSharedFieldActiveRef: ge,
        room3BodyEnabledRef: Ce,
        room3BodyControlsRef: Re,
        myzelTopologyModeRef: se,
        myzelInstallationMixRef: xe,
        myzelLegacyAudioRef: Be,
        myzelInterpreterMixRef: Ie,
        myzelCentralColorMixerRef: Qe,
        nodalDeviceMatrixRef: Ne,
        myzelPostFxRouterRef: Ue,
        myzelPostFxSendsRef: Ye,
        myzelPostFxConnectionsRef: Ve,
        myzelPrimedYRef: tt,
        myzelPrimedSourceRef: dt,
        topologyCanvasRef: gt,
        topologyDragRef: Ge,
        topologyRefs: Te,
        myceliumSnapshotRef: rt,
        constellationStateRef: lt,
        myceliumDroneAmountRef: ut,
        myceliumDroneModRef: at,
        myzelLayerModRef: qe,
        myzelGateRef: mt,
        myzelAudioFieldEnvelopeRef: It,
        myzelFieldSpaceBoostRef: Ct,
        semanticInteractionEnvelopeRef: St,
        topologicalResonatorEnvelopeRef: At,
        room3ModFieldRef: Et,
        room3TimbreStateRef: Se,
        room3ModalStateRef: be,
        room3BodyCurveRef: ve,
        topologyLoopErrorRef: Je,
        topologyLastStatusRef: Oe
      }),
      []
    );
  return {
    myzelEnabled: e,
    setMyzelEnabled: t,
    tParams: n,
    setTParams: r,
    myzelInterpreterMix: a,
    setMyzelInterpreterMix: o,
    myzelCentralColorMixer: i,
    setMyzelCentralColorMixer: s,
    nodalDeviceMatrix: l,
    setNodalDeviceMatrix: c,
    myzelDriveEnabled: d,
    setMyzelDriveEnabled: p,
    keyboardWindowStamp: f,
    setKeyboardWindowStamp: b,
    myzelPattern: g,
    setMyzelPattern: y,
    myzelPostFxGroup: x,
    setMyzelPostFxGroup: A,
    activeMyzelPostFxGroup: Xe,
    myzelPostFxDepth: M,
    setMyzelPostFxDepth: v,
    myzelPostFxParallel: w,
    setMyzelPostFxParallel: R,
    myzelPostFxEnabled: k,
    setMyzelPostFxEnabled: I,
    myzelFollowForgeHandoff: E,
    setMyzelFollowForgeHandoff: F,
    setMyzelPostFxMonitor: L,
    myzelBallMode: B,
    setMyzelBallMode: O,
    myzelNodeMode: T,
    setMyzelNodeMode: _,
    myzelStep16ths: G,
    setMyzelStep16ths: j,
    room3BodyEnabled: N,
    setRoom3BodyEnabled: W,
    room3BodyControls: V,
    setRoom3BodyControls: U,
    myzelTopologyMode: H,
    setMyzelTopologyMode: q,
    myzelInstallationMix: K,
    setMyzelInstallationMix: Y,
    installationFieldConfig: J,
    setInstallationFieldConfig: Z,
    selectedResidentId: te,
    setSelectedResidentId: X,
    residentConstellationName: Q,
    setResidentConstellationName: ne,
    residentAddFrequencySlider: ee,
    setResidentAddFrequencySlider: ie,
    customResidentSoundPreset: de,
    setCustomResidentSoundPreset: oe,
    customResidentElasticPitch: ue,
    setCustomResidentElasticPitch: fe,
    savedResidentConstellations: he,
    setSavedResidentConstellations: re,
    systemState: le,
    setSystemState: Ae,
    ...Ze,
    room3TopologyStateRefs: Ze,
    installationSharedFieldFlags: it
  };
}
function qpe({
  room3Topology: e,
  residentBaseHz: t,
  residentAddFrequencyHz: n,
  particleSoundsMuted: r,
  setMyzelModeAndPower: a,
  setRoom: o,
  updateNParams: i,
  nodalAudio: nodalAudio
}) {
  const {
    topologyRefs: s,
    topologyDragRef: l,
    setSelectedResidentId: c,
    setSystemState: d,
    customResidentSoundPreset: p,
    customResidentElasticPitch: f,
    residentConstellationName: b,
    savedResidentConstellations: g,
    setSavedResidentConstellations: y,
    setResidentConstellationName: x,
    installationFieldConfigRef: A,
    setInstallationFieldConfig: M,
    installationSharedFieldFlags: v
  } = e;
  const nodalBackend = useNodalInstallationBackend(P, s, {
    width: mu,
    height: tc,
    referenceHz: t,
    name: b,
    room: nodalAudio?.room,
    audio: nodalAudio
  });
  return P.useMemo(
    () => ({
      ...Ude({
        residentConfig: { topologyNodes: s.current.nodes, residentBaseHz: t },
        roomSupport: {
          refs: { topologyRefs: s, topologyDragRef: l },
          selection: { setSelectedResidentId: c },
          system: { setSystemState: d, setMyzelModeAndPower: a, setRoom: o },
          residentRuntime: {
            residentBaseHz: t,
            residentAddFrequencyHz: n,
            customResidentSoundPreset: p,
            customResidentElasticPitch: f,
            residentConstellationName: b,
            savedResidentConstellations: g,
            setSavedResidentConstellations: y,
            setResidentConstellationName: x
          },
          installationField: {
            installationFieldConfigRef: A,
            setInstallationFieldConfig: M,
            updateNParams: i
          }
        },
        installationSharedField: {
          refs: { topologyRefs: s, topologyDragRef: l },
          installState: v,
          particleState: { particleSoundsMuted: r }
        }
      }),
      nodalInstrumentBackend: nodalBackend
    }),
    [s, l, c, d, a, o, t, n, p, f, b, g, y, x, A, M, i, v, r, nodalBackend]
  );
}
function Qpe(e) {
  return {
    topologyScene: {
      ...e.topologyScene,
      room3MaterialLabel: e.topologyScene.room3TimbreState.materialLabel,
      primedY: e.topologyScene.primed.y,
      primedSource: e.topologyScene.primed.source,
      activeMyzelPostFxGroupSummary: e.topologyScene.activeMyzelPostFxGroup.summary,
      activeMyzelPostFxGroupReceivesFrom: e.topologyScene.activeMyzelPostFxGroup.receivesFrom,
      activeMyzelPostFxGroupKeepsStableBy: e.topologyScene.activeMyzelPostFxGroup.keepsStableBy
    },
    installationScene: {
      ...e.installationScene,
      selectedResidentLabel: e.installationScene.selectedResidentNode?.label ?? null,
      selectedResidentFrequencyHz: e.installationScene.selectedResidentNode?.freq ?? null
    },
    viewportScene: { ...e.viewportScene }
  };
}
function Upe({
  room3Topology: e,
  room3RuntimeEntry: t,
  topologyScene: n,
  installationScene: r,
  viewportScene: a
}) {
  return P.useMemo(
    () =>
      tde(
        Qpe({
          topologyScene: {
            topologySnapshot: e.myceliumSnapshotRef.current,
            installationSoundEnabled: n.installationSoundEnabled,
            onToggleInstallationSound: n.onToggleInstallationSound,
            room3BodyEnabled: e.room3BodyEnabled,
            room3TimbreState: e.room3TimbreStateRef.current,
            primed: { y: e.myzelPrimedYRef.current, source: e.myzelPrimedSourceRef.current },
            freqFromY: n.freqFromY,
            room3BodyMaterial: e.room3BodyControls.material,
            selectedLoopHandoffProfile: n.selectedLoopHandoffProfile,
            selectedLoopMaterial: n.selectedLoopMaterial,
            summarizeHandoffProfile: n.summarizeHandoffProfile,
            setFamilyRequestedActive: n.setFamilyRequestedActive,
            setRoom: n.setRoom,
            myzelTopologyMode: e.myzelTopologyMode,
            setMyzelModeAndPower: n.setMyzelModeAndPower,
            myzelEnabled: e.myzelEnabled,
            toggleMyzelEnabled: n.toggleMyzelEnabled,
            resetMyzelTopologyNodes: n.resetMyzelTopologyNodes,
            getMyzelEffectNodes: () => e.topologyRefs.current.nodes,
            onSetMyzelEffect: (id, type) =>
              myzelAssignEffectToNode(e.topologyRefs.current.nodes, id, type),
            systemState: e.systemState,
            activeMyzelRootHz: n.activeMyzelRootHz,
            topologyCanvasRef: e.topologyCanvasRef,
            handleTopologyCanvasMouseDown: t.handleTopologyCanvasMouseDown,
            handleTopologyCanvasMouseMove: t.handleTopologyCanvasMouseMove,
            handleTopologyCanvasMouseUp: t.handleTopologyCanvasMouseUp,
            handleTopologyCanvasContextMenu: t.handleTopologyCanvasContextMenu,
            tParams: e.tParams,
            setTParams: e.setTParams,
            myzelPostFxGroup: e.myzelPostFxGroup,
            setMyzelPostFxGroup: e.setMyzelPostFxGroup,
            myzelPostFxEnabled: e.myzelPostFxEnabled,
            setMyzelPostFxEnabled: e.setMyzelPostFxEnabled,
            myzelFollowForgeHandoff: e.myzelFollowForgeHandoff,
            setMyzelFollowForgeHandoff: e.setMyzelFollowForgeHandoff,
            myzelPostFxDepth: e.myzelPostFxDepth,
            setMyzelPostFxDepth: e.setMyzelPostFxDepth,
            myzelPostFxParallel: e.myzelPostFxParallel,
            setMyzelPostFxParallel: e.setMyzelPostFxParallel,
            activeMyzelPostFxGroup: {
              summary: e.activeMyzelPostFxGroup.summary,
              receivesFrom: e.activeMyzelPostFxGroup.receivesFrom,
              keepsStableBy: e.activeMyzelPostFxGroup.keepsStableBy
            }
          },
          installationScene: {
            myzelPattern: e.myzelPattern,
            setMyzelPattern: e.setMyzelPattern,
            myzelBallMode: e.myzelBallMode,
            setMyzelBallMode: e.setMyzelBallMode,
            myzelNodeMode: e.myzelNodeMode,
            setMyzelNodeMode: e.setMyzelNodeMode,
            myzelStep16ths: e.myzelStep16ths,
            setMyzelStep16ths: e.setMyzelStep16ths,
            myzelDriveEnabled: e.myzelDriveEnabled,
            setMyzelDriveEnabled: e.setMyzelDriveEnabled,
            room3BodyEnabledState: e.room3BodyEnabled,
            setRoom3BodyEnabled: e.setRoom3BodyEnabled,
            setMyzelInterpreterMix: e.setMyzelInterpreterMix,
            setMyzelCentralColorMixer: e.setMyzelCentralColorMixer,
            nodalDeviceMatrix: e.nodalDeviceMatrix,
            onNodalDeviceEnabledChange: r.onNodalDeviceEnabledChange,
            onNodalDeviceAmountChange: r.onNodalDeviceAmountChange,
            onNodalDeviceTargetChange: r.onNodalDeviceTargetChange,
            setRoom3BodyControls: e.setRoom3BodyControls,
            myzelInterpreterMix: e.myzelInterpreterMix,
            myzelCentralColorMixer: e.myzelCentralColorMixer,
            room3BodyControls: e.room3BodyControls,
            setMyzelInstallationMix: e.setMyzelInstallationMix,
            myzelInstallationMix: e.myzelInstallationMix,
            installationFieldConfig: e.installationFieldConfig,
            particleSoundsMuted: r.particleSoundsMuted,
            toggleInstallNomadAttractor: t.toggleInstallNomadAttractor,
            toggleInstallResidents: t.toggleInstallResidents,
            setInstallResidentVolumeLevel: t.setInstallResidentVolumeLevel,
            setInstallResidentSystemValue: t.setInstallResidentSystemValue,
            setInstallResidentModeValue: t.setInstallResidentModeValue,
            toggleInstallResidentWaveExcitation: t.toggleInstallResidentWaveExcitation,
            toggleInstallResidentBallCoupling: t.toggleInstallResidentBallCoupling,
            setInstallParticleSoundMode: t.setInstallParticleSoundMode,
            setInstallResidentSoundPreset: t.setInstallResidentSoundPreset,
            setInstallResidentElasticPitch: t.setInstallResidentElasticPitch,
            customResidentSoundPreset: e.customResidentSoundPreset,
            customResidentElasticPitch: e.customResidentElasticPitch,
            setCustomResidentSoundPreset: e.setCustomResidentSoundPreset,
            setCustomResidentElasticPitch: e.setCustomResidentElasticPitch,
            previewPendingCustomResident: r.previewPendingCustomResident,
            selectedResidentNode: r.selectedResidentNode,
            residentBaseHz: r.residentBaseHz,
            residentAddFrequencyHz: r.residentAddFrequencyHz,
            setResidentAddFrequencySlider: e.setResidentAddFrequencySlider,
            addInstallationResident: t.addInstallationResident,
            residentConstellationName: e.residentConstellationName,
            setResidentConstellationName: e.setResidentConstellationName,
            savedResidentConstellations: e.savedResidentConstellations,
            saveCurrentResidentConstellation: t.saveCurrentResidentConstellation,
            loadResidentConstellation: t.loadResidentConstellation,
            deleteResidentConstellation: t.deleteResidentConstellation
          },
          viewportScene: a
        })
      ),
    [e, t, n, r, a]
  );
}
function Kpe(e) {
  return {
    resetMyzelTopologyNodes: () => {
      ((e.topologyRefs.current.nodes = Gpe(220, e.topologyWidth, e.topologyHeight)),
        kS(
          e.topologyRefs.current.nodes,
          220,
          e.installationFieldConfig.residentSystem,
          e.installationFieldConfig.residentMode
        ));
    },
    setMyzelModeAndPower: (mode) => {
      e.topologyLoopErrorRef.current = null;
      e.setMyzelTopologyMode(mode);
      e.setSystemState(
        mode === "sounddesign" ? "Nodal Sounddesign" : "Art Installation · Resident Constellations"
      ); /* mode navigation preserves power, constellation and timbre */
    },
    toggleMyzelEnabled: () => {
      if (!e.isInNodalRoom()) {
        e.openMyzelRoom();
        return;
      }
      e.topologyLoopErrorRef.current = null;
      const on = !e.myzelEnabled;
      e.setMyzelEnabled(on);
      e.setInstallationSoundEnabled(on);
      e.setSystemState(on ? "Mycelium active" : "Mycelium offline");
      if (on) e.ensureMyzelAudioReady();
    }
  };
}
const IH = "__XENSONAR_WAVE_STARTER_SPECIAL_PATH_ISOLATION__",
  oM = {
    holdGestureLoopWorkletBridge: !0,
    holdGestureLegacyFallback: !0,
    deferredSlot: !0,
    staleFailoverCandidates: !0,
    workletShadowMirroring: !0,
    liveReports: !0
  };
function $pe(e) {
  return e?.specialPathIsolation ?? oM;
}
function EH(e) {
  const t = e?.specialPathIsolation;
  return t
    ? {
        holdGestureLoopWorkletBridge: t.holdGestureLoopWorkletBridge === !0,
        holdGestureLegacyFallback: t.holdGestureLegacyFallback === !0,
        deferredSlot: t.deferredSlot === !0,
        staleFailoverCandidates: t.staleFailoverCandidates === !0,
        workletShadowMirroring: t.workletShadowMirroring === !0,
        liveReports: t.liveReports === !0
      }
    : { ...oM };
}
function Xpe(e) {
  const t = EH(e);
  return (typeof window < "u" && (window[IH] = t), t);
}
function FT() {
  if (typeof window > "u") return oM;
  const e = window[IH];
  return e && typeof e == "object" ? e : oM;
}
function Ype() {
  return EH({ specialPathIsolation: FT() });
}
const au = "balanced",
  FH = "legacy",
  L2 = (e) => {},
  Jpe = (e) => {},
  Zpe = (e) => {},
  ehe = (e) => {},
  X4 = (e) => {},
  Y4 = (e) => {},
  J4 = (e) => {},
  the = (e) => {};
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
function rhe(e = {}) {
  const t = P.useMemo(() => nhe(e.particleQuantizeGrid), [e.particleQuantizeGrid]);
  return (
    P.useEffect(() => {
      Xpe(t.waveStarter);
    }, [t.waveStarter]),
    {
      performanceCrisisPresetId: au,
      setPerformanceCrisisPresetId: L2,
      particleCrisisPresetId: au,
      setParticleCrisisPresetId: L2,
      waveStarterCrisisPresetId: au,
      setWaveStarterCrisisPresetId: L2,
      particleCrisisMode: "preset",
      setParticleCrisisMode: Jpe,
      particleAmbientMotionMode: "preset",
      setParticleAmbientMotionMode: Zpe,
      particleLoadReductionMode: "preset",
      setParticleLoadReductionMode: ehe,
      rootFollowQuantizationMode: "fallback",
      setRootFollowQuantizationMode: X4,
      rootFollowQuantizationGrid: "32",
      setRootFollowQuantizationGrid: Y4,
      rootFollowQuantizationCustomSegments: 32,
      setRootFollowQuantizationCustomSegments: J4,
      rootFollowVoiceEngineMode: FH,
      setRootFollowVoiceEngineMode: the,
      particleQuantizationMode: "fallback",
      setParticleQuantizationMode: X4,
      particleQuantizationGrid: e.particleQuantizeGrid ? String(e.particleQuantizeGrid) : "16",
      setParticleQuantizationGrid: Y4,
      particleQuantizationCustomSegments: e.particleQuantizeGrid ?? 16,
      setParticleQuantizationCustomSegments: J4,
      performanceCrisisRuntimePolicy: t
    }
  );
}
const TH = {
    nominalFrameMs: 1e3 / 60,
    fixedStepMs: 1e3 / 120,
    droppedFrameHintMs: 1e3 / 42,
    hardResetGapMs: 180,
    maxFrameContributionMs: 96,
    maxSubstepsPerFrame: 8,
    maxResidualMs: 1e3 / 120
  },
  ahe = (e, t) => (Number.isFinite(e) ? e : t),
  Z4 = (e, t, n) => Math.min(n, Math.max(t, e));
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
    a = ahe(t, r ?? 0);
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
  const c = Z4(i, 0, n.maxFrameContributionMs);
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
      renderAlpha: Z4(e.accumulatorMs / n.fixedStepMs, 0, 1),
      reset: !1,
      droppedFrameHint: l,
      spiralGuarded: f,
      stepMs: n.fixedStepMs,
      motionScale: o
    }
  );
}
function she(e, t) {
  const n = e.trafficRef?.current;
  (zy(n, { queueLength: 0, lastStage: t }),
    Fn(n, {
      kind: "stop-cleanup",
      subsystem: "wave-overtone-arp",
      audioNowSec: null,
      detail: { reason: t }
    }));
} /* P9-C2: resetting queue contents is not stopping the runtime. Only Whe/Hhe
   own flush-timer teardown; unchanged/coalesced React values may not rerun effects. */
function _w(e) {
  ((e.quantizeAnchorRef.current = null),
    (e.nexusRefs.current.nextAbsoluteStep = null),
    (e.waveCollisionQueueRef.current = []),
    (e.particleQuantizeSeenRef.current = []),
    (e.waveOvertoneArpQueueRef.current = []),
    she(e, "quantized-traffic-reset"));
}
function lhe(e) {
  return (raw) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const bpm = Math.max(40, Math.min(240, Math.round(value)));
    if (e.refs.nexusParamsRef.current.quantizeBpm === bpm) return;
    _w(e.refs);
    e.setGridTempoBpm(bpm);
  };
}
function che(e) {
  return (t) => {
    (_w(e.refs), e.setQuantizeGrid(t));
  };
}
function uhe(e) {
  return "refs" in e
    ? e.refs
    : {
        quantizeAnchorRef: e.quantizeAnchorRef,
        nexusRefs: e.nexusRefs,
        waveCollisionQueueRef: e.waveCollisionQueueRef,
        particleQuantizeSeenRef: e.particleQuantizeSeenRef,
        particleQuantizeTimerRef: e.particleQuantizeTimerRef,
        waveOvertoneArpQueueRef: e.waveOvertoneArpQueueRef
      };
}
function dhe(e) {
  const t = uhe(e);
  (_w(t), e.onWaveOvertoneArpQueueClear?.("quantize-grid-cycle"), e.setQuantizeGrid((n) => rie(n)));
}
function iM(e) {
  return e.trafficRef?.current;
}
function TT(e, t) {
  e.waveOvertoneArpQueueRef.current = [];
  const n = iM(e);
  (zy(n, { queueLength: 0, lastStage: t }),
    Fn(n, {
      kind: "stop-cleanup",
      subsystem: "wave-overtone-arp",
      audioNowSec: null,
      detail: { reason: t }
    }));
}
function mhe(e) {
  (e.waveOvertoneArpTimerRef.current !== null &&
    (window.clearInterval(e.waveOvertoneArpTimerRef.current),
    (e.waveOvertoneArpTimerRef.current = null)),
    TT(e, "runtime-stop"),
    zy(iM(e), { timerActive: !1, queueLength: 0, lastStage: "runtime-stop" }));
}
function phe(e) {
  const { audioCtx: t, room: n, refs: r, enabled: a } = e,
    o = () => e.getAudioCtx?.() ?? t;
  if (!a) return () => {};
  if (!o() || n !== "RESONANCE") return () => {};
  (r.waveOvertoneArpTimerRef.current !== null &&
    (window.clearInterval(r.waveOvertoneArpTimerRef.current),
    (r.waveOvertoneArpTimerRef.current = null)),
    zy(iM(r), {
      timerActive: !0,
      queueLength: r.waveOvertoneArpQueueRef.current.length,
      lastStage: "runtime-start"
    }));
  const i = window.setInterval(() => {
    if (r.waveOvertoneArpTimerRef.current !== i) return;
    const s = o(),
      l = r.waveOvertoneArpQueueRef.current;
    if (!s || l.length === 0) return;
    const c = Ii(s) + 0.02;
    let d = null,
      p = 0;
    const f = l.length;
    for (let v = 0; v < f; v += 1) {
      const w = l[v];
      w.dueTime > c ? (l[p++] = w) : (d ??= []).push(w);
    }
    if (((l.length = p), !d)) return;
    const b = () =>
        r.waveOvertoneArpTimerRef.current === i && r.waveOvertoneArpQueueRef.current === l,
      g = d.length;
    let y = 0,
      x = 0,
      A = 0,
      M = null;
    for (const v of d) {
      if (!b()) return;
      const w = Ii(s);
      if (w - v.dueTime > 0.09) {
        x += 1;
        continue;
      }
      let R = "admission";
      try {
        const k = e.beginTransientEvent("other", 1, v.amp * 1.8);
        if (!b()) return;
        R = "targets";
        const I = e.getTargets().filter(aw);
        if (!b()) return;
        ((R = "playback"),
          e.playScheduledTone(
            v.freq,
            Math.max(0, v.dueTime - w),
            v.duration,
            v.waveform,
            v.amp,
            v.q,
            v.cutoff,
            I,
            { source: "other", plan: k, prominence: v.prominence, intendedStartTimeSec: v.dueTime }
          )
            ? (y += 1)
            : (x += 1));
      } catch (k) {
        ((x += 1),
          (A += 1),
          (M = `${R}: ${k instanceof Error ? k.message : String(k)}`.substring(0, 300)));
      }
    }
    if (b() && g > 0) {
      const v = iM(r),
        w = v?.waveOvertoneArp;
      (zy(v, {
        timerActive: r.waveOvertoneArpTimerRef.current !== null,
        queueLength: l.length,
        playedTotal: (w?.playedTotal ?? 0) + y,
        failedTotal: (w?.failedTotal ?? 0) + x,
        lastFlushDue: g,
        lastFlushPlayed: y,
        lastFlushFailed: x,
        lastFlushAtAudioSec: c,
        lastStage: x > 0 ? "flush-with-failures" : "flush"
      }),
        Fn(v, {
          kind: "queue-flush",
          subsystem: "wave-overtone-arp",
          audioNowSec: c,
          detail: {
            due: g,
            played: y,
            failed: x,
            callbackFailed: A,
            lastCallbackError: M,
            queueLength: l.length
          }
        }),
        y > 0 &&
          Fn(v, {
            kind: "play-admitted",
            subsystem: "wave-overtone-arp",
            audioNowSec: c,
            detail: { played: y, queueLength: l.length }
          }),
        x > 0 &&
          Fn(v, {
            kind: "play-failed",
            subsystem: "wave-overtone-arp",
            audioNowSec: c,
            detail: { failed: x, callbackFailed: A, lastCallbackError: M, queueLength: l.length }
          }));
    }
  }, 20);
  return (
    (r.waveOvertoneArpTimerRef.current = i),
    () => {
      r.waveOvertoneArpTimerRef.current === i && mhe(r);
    }
  );
}
function hhe({
  nexusRefs: e,
  nexusParamsRef: t,
  trafficRef: n,
  setGridTempoBpm: r,
  setQuantizeGrid: a
}) {
  const o = P.useRef(null),
    i = P.useRef([]),
    s = P.useRef([]),
    l = P.useRef(null),
    c = P.useRef(null),
    d = P.useRef([]),
    p = P.useRef(null),
    f = P.useMemo(
      () => ({
        quantizeAnchorRef: o,
        nexusRefs: e,
        nexusParamsRef: t,
        waveCollisionQueueRef: i,
        particleQuantizeSeenRef: s,
        particleQuantizeRafRef: l,
        particleQuantizeTimerRef: c,
        waveOvertoneArpQueueRef: d,
        trafficRef: n
      }),
      [e, t, n]
    ),
    b = P.useMemo(
      () => ({ waveOvertoneArpQueueRef: d, waveOvertoneArpTimerRef: p, trafficRef: n }),
      [n]
    ),
    g = P.useCallback(() => {
      _w(f);
    }, [f]),
    y = P.useMemo(() => lhe({ refs: f, setGridTempoBpm: r }), [f, r]),
    x = P.useMemo(() => che({ refs: f, setQuantizeGrid: a }), [f, a]),
    A = P.useCallback(
      () => dhe({ refs: f, setQuantizeGrid: a, onWaveOvertoneArpQueueClear: (M) => TT(b, M) }),
      [f, a, b]
    );
  return {
    quantizeAnchorRef: o,
    waveCollisionQueueRef: i,
    particleQuantizeSeenRef: s,
    particleQuantizeRafRef: l,
    particleQuantizeTimerRef: c,
    waveOvertoneArpQueueRef: d,
    waveOvertoneArpTimerRef: p,
    quantizedTrafficQueueRefs: f,
    waveOvertoneArpTrafficRefs: b,
    resetQuantizedTrafficQueues: g,
    setGridTempoBpmWithTrafficReset: y,
    setQuantizeGridMode: x,
    cycleQuantizeGrid: A
  };
}
const J0 = (e, t, n) => Math.max(t, Math.min(n, Number.isFinite(e) ? e : t));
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
            : Math.round(J0(Number(t ?? 32), 1, 256));
}
function fhe(e) {
  return ((60 / J0(e.bpm, 20, 320)) * 4) / LH(e.grid, e.customSegmentsPerBar);
}
function BH(e, t, n) {
  const r = e ?? {
      mode: "fallback",
      grid: "32",
      customSegmentsPerBar: 32,
      fallbackPressureFloor: 0.72
    },
    a = J0(t, 0, 1),
    o = J0(r.fallbackPressureFloor, 0, 1);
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
      n.pressure >= J0(e.policy?.fallbackFullPressure ?? 0.94, 0, 1) &&
      n.segmentsPerBar !== null &&
      ((n.segmentsPerBar = Math.max(1, Math.floor(n.segmentsPerBar / 2))),
      (n.stepSec = ((60 / J0(e.bpm, 20, 320)) * 4) / n.segmentsPerBar)),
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
const Ua = (e, t, n) => Math.max(t, Math.min(n, Number.isFinite(e) ? e : t));
function LT(e) {
  const t = Ua(e.audioPressureBias ?? 0, 0, 1),
    n = Ua(((e.dueCount ?? 0) - 6) / 14, 0, 1),
    r = Ua(((e.retainedCount ?? 0) - 18) / 42, 0, 1) * 0.75,
    a = Ua(((e.activeWaveCount ?? 0) - 4) / 12, 0, 1) * 0.72,
    o = Ua(((e.activeAgentCount ?? 0) - 18) / 22, 0, 1) * 0.4;
  return Math.max(t, n, r, a, o);
}
function DH(e, t, n) {
  const r = e?.loadReduction;
  if (!r?.enabled || r.mode === "off") return 1;
  const a = Ua(r.pressureFloor, 0, 1),
    o = Math.max(a + 0.01, Ua(r.fullEffectPressure, a + 0.01, 1.2)),
    i = Ua(t, 0, 1),
    s = Ua((i - a) / (o - a), 0, 1),
    l = s * s * (3 - 2 * s);
  return (
    1 -
    (1 - Ua(n === "flush-admission" ? r.minFlushAdmissionScale : r.minAudioIntentScale, 0.25, 1)) *
      l
  );
}
function yhe(e) {
  const t = DH(e.policy, e.pressureBias, e.surface),
    n = Math.max(1, Math.floor(e.minimum));
  return Math.max(n, Math.round(e.budget * t));
}
function She(e, t) {
  const n = Ua(t, 0, 1),
    r = e?.crisisMode ?? "quantization-loosening",
    a = e?.smoothBeforeThin !== !1,
    o = Ua(e?.denseFrameMaxIntents ?? 8, 2, 18),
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
const xhe = 0.24,
  Mhe = 0.008,
  whe = 0.024,
  Rhe = 0.0025,
  t3 = 0.014,
  Che = 0.004,
  khe = 0.012,
  B2 = 0.018,
  NH = 0.02,
  Phe = 0.06;
function Ihe(e) {
  let t = 2166136261;
  for (let n = 0; n < e.length; n += 1) ((t ^= e.charCodeAt(n)), (t = Math.imul(t, 16777619)));
  return t >>> 0;
}
function Ehe(e) {
  return Ihe(e) / 4294967295;
}
function Fhe(e, t, n) {
  return Math.min(n, Math.max(t, e));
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
    r = Fhe(t * 0.12, 0.004, n === "overflow" ? B2 : t3),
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
function n3(e, t) {
  e.current = t.anchorSec;
}
const Lb = "dust_chime",
  r3 = "fm_bell",
  _he = new Set(gS.map((e) => e.value));
function BT(e) {
  if (!e) return { kind: "preset", presetId: Lb, selectionId: Lb };
  if (e.startsWith("resident-elastic-sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(24),
      fallbackPresetId: r3,
      selectionId: e,
      elasticPitchStable: !0
    };
  if (e.startsWith("resident-sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(16),
      fallbackPresetId: r3,
      selectionId: e,
      elasticPitchStable: !1
    };
  if (e.startsWith("sample:"))
    return {
      kind: "sample",
      sampleId: e.slice(7),
      fallbackPresetId: Lb,
      selectionId: e,
      elasticPitchStable: !1
    };
  if (_he.has(e)) return { kind: "preset", presetId: e, selectionId: e };
  const t = LF(e);
  return t?.particlePresetId
    ? { kind: "preset", presetId: t.particlePresetId, selectionId: e }
    : { kind: "preset", presetId: Lb, selectionId: Lb };
}
function jH(e) {
  const t = BT(e);
  return t.kind === "preset" ? t.presetId : t.fallbackPresetId;
}
function DT(e, t, n) {
  return Math.max(t, Math.min(n, e));
}
function GH(e, t) {
  return !e || !Number.isFinite(e) ? t : DT(e, 24, 6e3);
}
function zhe(e) {
  const t =
      (typeof e.octaveHeld === "number"
        ? e.octaveHeld
        : e.octaveHeld
          ? typeof __XenHoldInterval === "undefined"
            ? 2
            : __XenHoldInterval.factor()
          : 1) /* UI-HOLD-INTERVAL-01: Backspace / right-click hold interval */ *
      (typeof __XenOctaves === "undefined" ? 1 : __XenOctaves.factor(e.sourceLane ?? "wave")),
    n =
      e.openKeyboardPitch && Number.isFinite(e.baseFreq) && e.baseFreq > 0
        ? (e.baseFreq / 2) * t
        : GH((e.baseFreq / 2) * t, 220),
    r = e.isSector ? (e.openKeyboardPitch ? n * 1.5 : DT(n * 1.5, 24, 6e3)) : n;
  return { rootFreq: n, playbackFreq: r, octaveScalar: t };
}
function NT(e) {
  const t = GH(e.rootFreq, 220),
    n = e.minHz ?? 40,
    r = e.maxHz ?? 2400;
  return {
    rootFreq: t,
    playbackFreq: DT(
      t * e.ratio * (typeof __XenOctaves === "undefined" ? 1 : __XenOctaves.factor("particle")),
      n,
      r
    ),
    ratio: e.ratio
  };
}
function jhe(e) {
  const t = NT({ rootFreq: e.rootFreq, ratio: e.ratio, minHz: e.minHz, maxHz: e.maxHz });
  return {
    dueTime: e.dueTime,
    freq: t.playbackFreq,
    rootFreq: t.rootFreq,
    amp: e.amp,
    preset: e.preset,
    x: e.x,
    y: e.y,
    waveGain: e.waveGain,
    targetKind: "particle"
  };
}
function Ghe(e) {
  const t = BT(e);
  return t.kind === "sample"
    ? {
        kind: "sample",
        selectionId: t.selectionId,
        sampleId: t.sampleId,
        fallbackPresetId: t.fallbackPresetId,
        synthPresetId: t.fallbackPresetId,
        elasticPitchStable: !!t.elasticPitchStable
      }
    : { kind: "synth", selectionId: t.selectionId, synthPresetId: t.presetId };
} // P4: shutdown is an explicit control command, never a new particle hit.
// Invalidate only particle decode intent; shared context/beat leases stay live.
function __xenRetireParticleTraffic(refs) {
  const state = refs.nexusRefs.current,
    params = refs.nexusParamsRef?.current;
  state.__xenParticlePowerActive = false;
  if (params) {
    if (!Object.hasOwn(params, "__xenParticleSourceRevision"))
      Object.defineProperty(params, "__xenParticleSourceRevision", {
        value: 0,
        writable: true,
        configurable: true
      });
    params.__xenParticleSourceRevision++;
  }
  for (const agent of state.agents ?? []) {
    agent.lastAudioIntentHit = 0;
    agent.lastAudioIntentAudioTimeSec = undefined;
    agent.lastAudioIntentGain = 0;
    agent.lastAudioIntentX = agent.x;
    agent.lastAudioIntentY = agent.y;
  }
  Hhe(refs);
}
function HH(e) {
  const t = e.lastAudioIntentHit ?? e.lastHit ?? 0;
  return Number.isFinite(t) ? t : 0;
}
function a3(e) {
  return (e.nexusRefs.current.agents ?? []).map((t) => HH(t));
}
function Hhe(e) {
  (Uce(e, "quantized-collision-runtime-stop-raf"),
    rM(e, "quantized-collision-runtime-stop-interval"),
    (e.waveCollisionQueueRef.current = []),
    (e.particleQuantizeSeenRef.current = []));
}
function Vhe(e, t, n) {
  return LT({ audioPressureBias: n, dueCount: e, retainedCount: t });
}
function Whe(e) {
  const { audioCtx: t, room: n, refs: r } = e;
  if (!t || n !== "RESONANCE") return () => {};
  const a = () => Hhe(r);
  if (e.nexusActive === false) {
    a();
    return a;
  }
  if (!__xenLiveGridParams(r.nexusParamsRef.current).quantizeOn) return (a(), a);
  ((r.waveCollisionQueueRef.current = []), (r.particleQuantizeSeenRef.current = a3(r)));
  const o = () => {
    if (r.nexusRefs.current.__xenParticlePowerActive === false) {
      a();
      return;
    }
    const s = __xenLiveGridParams(r.nexusParamsRef.current),
      l = doe(s.agentEnabled, s.particleMute);
    if (!s.quantizeOn) {
      E2(r, o, {
        stage: "loop-continue-disabled",
        quantizeGrid: e.quantizeGrid,
        gridTempoBpm: e.gridTempoBpm
      });
      return;
    }
    const c = r.nexusRefs.current.agents ?? [];
    r.particleQuantizeSeenRef.current.length !== c.length &&
      (r.particleQuantizeSeenRef.current = a3(r));
    const d = sM({
      audioCtx: t,
      bpm: e.gridTempoBpm,
      quantizeGrid: e.quantizeGrid,
      quantizeReferenceBars: e.quantizeReferenceBars,
      currentAnchorSec: r.quantizeAnchorRef.current,
      liveTempo: !0
    });
    n3(r.quantizeAnchorRef, d);
    const p = d.audioNowSec,
      f = d.quantizeStepSec,
      b = d.anchorSec,
      g = e.freqFromY(r.nexusRefs.current.cursorY),
      y = e.getParticlePolicy?.(),
      x = LT({
        audioPressureBias: e.getAudioPressureBias?.() ?? 0,
        retainedCount: r.waveCollisionQueueRef.current.length,
        activeAgentCount: c.length
      });
    for (let A = 0; A < c.length; A += 1) {
      const M = HH(c[A]),
        v = r.particleQuantizeSeenRef.current[A] ?? 0;
      if (
        !Number.isFinite(M) ||
        M <= v ||
        ((r.particleQuantizeSeenRef.current[A] = M), !(l[A] ?? !0))
      )
        continue;
      const w = e.clamp(c[A].lastAudioIntentGain ?? c[A].lastHitGain ?? 1, 0, 1),
        k = s.particleVolume * (s.agentVolumes[A] ?? 1) * Math.pow(w, 2.2),
        E = jH(s.particlePreset) === "crystal_bowl" ? Math.min(k, 0.24) : k,
        F = `particle:${A}`,
        L = Number.isFinite(c[A].lastAudioIntentAudioTimeSec ?? NaN)
          ? Number(c[A].lastAudioIntentAudioTimeSec)
          : Number.isFinite(c[A].lastHitAudioTimeSec ?? NaN)
            ? Number(c[A].lastHitAudioTimeSec)
            : p - Math.max(0, (performance.now() - M) / 1e3),
        B = bhe({
          policy: y?.quantization,
          pressureBias: x,
          nowSec: p,
          eventTimeSec: L,
          bpm: e.gridTempoBpm,
          anchorSec: b,
          getAnchoredDueTime: zw
        }),
        O = B.decision.active
          ? { dueTime: B.dueTime, macroDueTime: B.macroDueTime }
          : _H({
              nowSec: p,
              stepSec: f,
              anchorSec: b,
              sourceKey: F,
              targetKind: "particle",
              eventTimeSec: L
            });
      zH(r.waveCollisionQueueRef.current, {
        agentIndex: A,
        ...jhe({
          dueTime: O.dueTime,
          rootFreq: g,
          ratio: c[A].ratio,
          amp: E,
          preset: s.particlePreset,
          x: c[A].lastAudioIntentX ?? c[A].lastHitX ?? c[A].x,
          y: c[A].lastAudioIntentY ?? c[A].lastHitY ?? c[A].y,
          waveGain: w,
          minHz: 40,
          maxHz: 2400
        }),
        sourceKey: F,
        macroDueTime: O.macroDueTime
      });
    }
    E2(r, o, {
      stage: "loop-continue",
      quantizeGrid: e.quantizeGrid,
      gridTempoBpm: e.gridTempoBpm
    });
  };
  E2(r, o, { stage: "loop-start", quantizeGrid: e.quantizeGrid, gridTempoBpm: e.gridTempoBpm });
  let i = Ii(t);
  return (
    Kce(
      r,
      () => {
        if (r.nexusRefs.current.__xenParticlePowerActive === false) {
          a();
          return;
        }
        if (!__xenLiveGridParams(r.nexusParamsRef.current).quantizeOn) {
          r.waveCollisionQueueRef.current.length = 0;
          return;
        }
        const s = Ii(t),
          l = The({ currentTimeSec: s, previousFlushTimeSec: i });
        i = s;
        const c = s + 0.02,
          d = sM({
            audioCtx: t,
            bpm: e.gridTempoBpm,
            quantizeGrid: e.quantizeGrid,
            quantizeReferenceBars: e.quantizeReferenceBars,
            currentAnchorSec: r.quantizeAnchorRef.current,
            liveTempo: !0
          });
        n3(r.quantizeAnchorRef, d);
        const p = r.waveCollisionQueueRef.current,
          f = [];
        let b = 0;
        for (let v = 0; v < p.length; v += 1) {
          const w = p[v];
          if (w.dueTime <= c) {
            if (l && Lhe({ dueTime: w.dueTime, currentTimeSec: s })) {
              (ea(
                w.targetKind === "resident" ? "resident-synth-tone" : "particle-synth-tone",
                "voice-rejected",
                1
              ),
                fr("safe-envelope-stale-dropped", 1));
              continue;
            }
            f.push(w);
          } else ((p[b] = w), (b += 1));
        }
        if (f.length === 0) {
          b !== p.length && (p.length = b);
          return;
        }
        ((p.length = b), f.sort((v, w) => w.amp - v.amp));
        const g = e.getParticlePolicy?.(),
          y = Vhe(f.length, b, e.getAudioPressureBias?.() ?? 0),
          x = She(g, y);
        (x.maxTotal <= 4
          ? fr("flush-reduced-to-4", 1)
          : x.maxTotal <= 5 && fr("flush-reduced-to-5", 1),
          x.maxResidents <= 1 && fr("resident-reduced-to-1", 1));
        let A = 0,
          M = 0;
        for (const v of f) {
          if (moe(v.targetKind, r.nexusParamsRef.current.particleMute)) continue;
          const w = v.targetKind === "resident" && M >= x.maxResidents,
            R = A >= x.maxTotal;
          if (w || R) continue;
          const k =
            r.nexusParamsRef.current.echoOn && r.nexusRefs.current.delayNode
              ? r.nexusRefs.current.delayNode
              : void 0;
          (e.playNexusAgentTone(
            v.freq,
            v.amp,
            k,
            v.dueTime,
            v.preset,
            v.targetKind === "resident" ? void 0 : { x: v.x, y: v.y },
            v.targetKind,
            v.rootFreq,
            { agentIndex: v.agentIndex }
          ),
            (A += 1),
            v.targetKind === "resident" && (M += 1));
        }
      },
      20,
      { quantizeGrid: e.quantizeGrid, gridTempoBpm: e.gridTempoBpm }
    ),
    a
  );
}
function qhe() {
  return new Error("IndexedDB not available");
}
function Qhe() {
  return typeof indexedDB < "u";
}
function NS(e) {
  return new Promise((resolve, reject) => {
    if (!Qhe()) {
      reject(qhe());
      return;
    }
    let settled = false;
    const request = indexedDB.open(e.dbName, e.version ?? 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      e.upgrade?.(db);
      if (!db.objectStoreNames.contains(e.storeName))
        db.createObjectStore(e.storeName, { keyPath: e.keyPath ?? "id" });
    };
    request.onblocked = () => {
      settled = true;
      const error = new Error("Persistent storage is blocked by another open version.");
      error.name = "BlockedError";
      reject(error);
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      if (settled) {
        db.close();
        return;
      }
      settled = true;
      resolve(db);
    };
    request.onerror = () => {
      settled = true;
      reject(request.error ?? new Error(e.openErrorMessage ?? "Failed to open IndexedDB"));
    };
  });
}
/* Request success precedes durable commit. Own the connection through the
   transaction's final event, including a late abort after request success. */
async function __xenIDBTransaction(schema, mode, operation, message) {
  const db = await NS(schema);
  return new Promise((resolve, reject) => {
    let tx,
      request,
      result,
      requestError,
      settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      db.close();
      if (error) reject(error);
      else resolve(result);
    };
    try {
      tx = db.transaction(schema.storeName, mode);
      tx.oncomplete = () => finish(requestError);
      tx.onabort = () => {
        const error =
          tx.error ??
          requestError ??
          new DOMException(message ?? "IndexedDB transaction aborted", "AbortError");
        finish(error);
      };
      tx.onerror = () => {
        requestError = tx.error ?? request?.error ?? requestError;
      };
      request = operation(tx.objectStore(schema.storeName));
      // P3.8: batch plans enqueue multiple put/delete requests and return no
      // single request. Their outcome is the transaction's oncomplete/onabort.
      if (request) {
        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () => {
          requestError = request.error ?? new Error(message ?? "IndexedDB request failed");
        };
      }
    } catch (error) {
      try {
        tx?.abort();
      } catch {}
      finish(error);
    }
  });
}
async function em(e, t) {
  return (await __xenIDBTransaction(e, "readonly", (store) => store.getAll(), t)) ?? [];
}
async function Uhe(e, t, n) {
  return (await __xenIDBTransaction(e, "readonly", (store) => store.get(t), n)) ?? null;
}
async function bg(e, t, n) {
  await __xenIDBTransaction(e, "readwrite", (store) => store.put(t), n);
}
async function OS(e, t, n) {
  await __xenIDBTransaction(e, "readwrite", (store) => store.delete(t), n);
}
async function Khe(e, t) {
  await __xenIDBTransaction(e, "readwrite", (store) => store.clear(), t);
}
/* DRUM-LANE-EQ-01: one versioned, neutral-by-default lane EQ contract.
 * Lane settings live in canonical Drum Config and Sample Slots; no second DB.
 * All implementations use low shelf 160 Hz, peak 1 kHz Q=1, high shelf 5 kHz,
 * gain ±12 dB. Zero/disabled is a true bypass. */
/* DRUM-LANE-EQ-03 · one canonical lane state. Historical v1 stays acoustically
 * bit-compatible until a lane is explicitly edited as a static paint EQ.
 * The v2 graph is the same 360-sample MWCM curve and original XenSonar
 * raster-band planner; there is NO A/B curve or morph state per lane. */
const __f52EQNormalizeCache = new WeakMap();
const __f52EQNeutralCurve = Object.freeze(Array(360).fill(0));
function __f52EQNormalize(value) {
  const row = value && typeof value === "object" ? value : {};
  if (__f52EQNormalizeCache.has(row)) return __f52EQNormalizeCache.get(row);
  const clamp = (v, lo, hi, f = 0) =>
    Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : f;
  let normalized;
  if (row.schema === "drum-lane-eq-v2") {
    const source =
      Array.isArray(row.curve) && row.curve.length > 1 ? row.curve : __f52EQNeutralCurve;
    const curve = Array.from({ length: 360 }, (_, i) =>
      clamp(source[Math.round((i * (source.length - 1)) / 359)], -1, 1)
    );
    normalized = {
      schema: "drum-lane-eq-v2",
      enabled: row.enabled === true,
      bands: Math.round(clamp(row.bands, 4, 24, 12)),
      curve
    };
  } else {
    normalized = {
      schema: "drum-lane-eq-v1",
      enabled: row.enabled === true,
      lowDb: clamp(row.lowDb, -12, 12),
      midDb: clamp(row.midDb, -12, 12),
      highDb: clamp(row.highDb, -12, 12)
    };
  }
  __f52EQNormalizeCache.set(row, normalized);
  __f52EQNormalizeCache.set(normalized, normalized);
  return normalized;
}
function __f52EQActive(value) {
  const eq = __f52EQNormalize(value);
  return (
    eq.enabled &&
    (eq.schema === "drum-lane-eq-v2"
      ? eq.curve.some((v) => Math.abs(v) > 1e-6)
      : Math.abs(eq.lowDb) > 1e-6 || Math.abs(eq.midDb) > 1e-6 || Math.abs(eq.highDb) > 1e-6)
  );
}
function __f52EQRead(lane) {
  const m = __mlSharedDrumMachine,
    s = m.snapshot,
    e = m.liveEdit;
  if (__f52SampleLanes.includes(lane)) {
    const grid = __f52EnsureDrumGrid(e?.grid || __mlGridFromSelection(s));
    return __f52EQNormalize(grid.sampleSlots[lane]?.eq);
  }
  const settings = e?.laneSettings || s?.exported?.laneSettings || s?.laneSettings || {};
  return __f52EQNormalize(settings[lane]?.eq);
}
function __f52EQSet(lane, change) {
  if (!Object.hasOwn(__f52DrumLaneNames, lane)) return;
  const m = __mlSharedDrumMachine,
    s = m.snapshot,
    edit = m.liveEdit;
  const before = __f52EQRead(lane),
    next = __f52EQNormalize({ ...before, ...change });
  if (JSON.stringify(before) === JSON.stringify(next)) return;
  if (!__f52SampleLanes.includes(lane)) __XenDrumSessionWorkspace.rememberEQ(lane, next);
  if (__f52SampleLanes.includes(lane)) {
    const grid = __f52EnsureDrumGrid(edit?.grid || __mlGridFromSelection(s));
    grid.sampleSlots[lane] = { ...grid.sampleSlots[lane], eq: next };
    __f52CommitSharedDrumGrid(grid);
  } else {
    const settings = {
      ...(edit?.laneSettings || s?.exported?.laneSettings || s?.laneSettings || {})
    };
    settings[lane] = { ...Z0[lane], ...settings[lane], eq: next };
    const grid = __f52EnsureDrumGrid(edit?.grid || __mlGridFromSelection(s));
    grid.useCustom = true;
    m.setLiveEdit({
      grid,
      kit: edit?.kit || s?.kit || "standard",
      laneKitOverrides:
        edit?.laneKitOverrides || s?.exported?.laneKitOverrides || s?.laneKitOverrides || {},
      laneSettings: settings
    });
  }
  // Original coalesced preview controller. No eager PCM render per pointer sample.
  __xenDrumVolumeCommit.touch();
}
/* Original right-side EQ planner, not a parallel filter design. One source
 * curve, no per-lane B curve, and never an EQ device/Worker per lane. A plan is
 * memoized by normalized lane-config identity and sample rate. */
const __f52EQStaticPlans = new WeakMap();
function __f52EQStaticPlan(rawEq, rate) {
  const eq = __f52EQNormalize(rawEq);
  if (eq.schema !== "drum-lane-eq-v2") return null;
  let rates = __f52EQStaticPlans.get(eq);
  if (!rates) {
    rates = new Map();
    __f52EQStaticPlans.set(eq, rates);
  }
  const sampleRate = Math.max(8000, Math.min(192000, Number(rate) || 48000));
  if (rates.has(sampleRate)) return rates.get(sampleRate);
  const cfg = __XenEQ.clean({
    a: eq.curve,
    b: eq.curve,
    morph: 0,
    enabled: eq.enabled,
    bands: eq.bands,
    mode: "raster",
    low: -36,
    high: 12,
    manualCenters: []
  });
  const plan = __XenEQ.peekPlan(cfg, sampleRate, "drum-lane-static-preview");
  const result = { cfg, plan, filters: plan.filters.slice(0, eq.bands) };
  rates.set(sampleRate, result);
  return result;
}
function __f52EQStaticFilters(eq, rate) {
  const info = __f52EQStaticPlan(eq, rate);
  return info && __f52EQActive(eq) ? info.filters : [];
}
/* Live / OfflineAudioContext Biquad bus uses the SAME filter frequencies,
 * gains and Q as the canonical raster planner. No preview-only EQ. When band
 * count changes, the previous bus is retired outside the audio render thread. */
const __f52DrumEQContexts = new WeakMap();
function __f52DrumEQBus(ctx, master, lane, rawEq, at = 0) {
  const eq = __f52EQNormalize(rawEq);
  if (!__f52EQActive(eq)) return master;
  if (!ctx || typeof ctx.createBiquadFilter !== "function")
    throw Error("Drum lane EQ requires native BiquadFilter");
  let buses = __f52DrumEQContexts.get(ctx);
  if (!buses) {
    buses = new WeakMap();
    __f52DrumEQContexts.set(ctx, buses);
  }
  let lanes = buses.get(master);
  if (!lanes) {
    lanes = new Map();
    buses.set(master, lanes);
  }
  let bus = lanes.get(lane);
  const sampleRate = ctx.sampleRate || 48000;
  const filters =
    eq.schema === "drum-lane-eq-v2"
      ? __f52EQStaticFilters(eq, sampleRate)
          .filter((f) => Math.abs(f.gain) > 1e-6)
          .map((f) => ({ type: "peaking", hz: f.frequency, gain: f.gain, q: f.q }))
      : [
          { type: "lowshelf", hz: 160, gain: eq.lowDb, q: null },
          { type: "peaking", hz: 1000, gain: eq.midDb, q: 1 },
          { type: "highshelf", hz: 5000, gain: eq.highDb, q: null }
        ];
  const topology = eq.schema + ":" + filters.length;
  if (!bus || bus.topology !== topology) {
    const nodes = filters.map((f) => {
      const node = ctx.createBiquadFilter();
      node.type = f.type;
      return node;
    });
    nodes.forEach((node, index) => node.connect(nodes[index + 1] || master));
    const old = bus;
    bus = { topology, nodes, retiring: old?.retiring || [] };
    lanes.set(lane, bus);
    if (old) {
      bus.retiring.push(old.nodes);
      // Preserve existing voices while their outgoing PCM completes. Bound
      // obsolete paths independently of the current filter chain.
      if (bus.retiring.length > 2) {
        for (const node of bus.retiring.shift())
          try {
            node.disconnect();
          } catch {}
      }
      setTimeout(() => {
        const index = bus.retiring.indexOf(old.nodes);
        if (index >= 0) bus.retiring.splice(index, 1);
        for (const node of old.nodes)
          try {
            node.disconnect();
          } catch {}
      }, 30000);
    }
  }
  const time = Math.max(ctx.currentTime || 0, Number.isFinite(at) ? at : 0),
    maxHz = sampleRate * 0.47;
  filters.forEach((f, index) => {
    const node = bus.nodes[index];
    node.frequency.setValueAtTime(Math.min(maxHz, f.hz), time);
    if (f.q !== null && f.q !== undefined)
      node.Q.setValueAtTime(Math.max(0.1, Math.min(40, f.q || 1)), time);
    node.gain.setValueAtTime(f.gain, time);
  });
  return bus.nodes[0] || master;
}
/* Original RBJ coefficient family extended only to accept the existing
 * canonical plan's peaking Q. With Q=1 the v1 coefficients are unchanged. */
function __f52EQCoefficients(type, freq, db, rate, q = 1) {
  const A = Math.pow(10, db / 40),
    w = (2 * Math.PI * Math.min(freq, rate * 0.47)) / rate,
    cs = Math.cos(w),
    sn = Math.sin(w);
  let b0, b1, b2, a0, a1, a2;
  if (type === "peak") {
    const alpha = sn / (2 * Math.max(0.1, Math.min(40, q)));
    b0 = 1 + alpha * A;
    b1 = -2 * cs;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cs;
    a2 = 1 - alpha / A;
  } else {
    const alpha = (sn / 2) * Math.sqrt(2),
      beta = 2 * Math.sqrt(A) * alpha;
    if (type === "low") {
      b0 = A * (A + 1 - (A - 1) * cs + beta);
      b1 = 2 * A * (A - 1 - (A + 1) * cs);
      b2 = A * (A + 1 - (A - 1) * cs - beta);
      a0 = A + 1 + (A - 1) * cs + beta;
      a1 = -2 * (A - 1 + (A + 1) * cs);
      a2 = A + 1 + (A - 1) * cs - beta;
    } else {
      b0 = A * (A + 1 + (A - 1) * cs + beta);
      b1 = -2 * A * (A - 1 + (A + 1) * cs);
      b2 = A * (A + 1 + (A - 1) * cs - beta);
      a0 = A + 1 - (A - 1) * cs + beta;
      a1 = 2 * (A - 1 - (A + 1) * cs);
      a2 = A + 1 - (A - 1) * cs - beta;
    }
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
function* __f52DrumBiquadKernel(channels, banks) {
  for (const samples of channels) {
    for (const [b0, b1, b2, a1, a2] of banks) {
      let z1 = 0,
        z2 = 0;
      for (let pass = 0; pass < 2; pass++) {
        for (let start = 0; start < samples.length; start += 4096) {
          const end = Math.min(samples.length, start + 4096);
          for (let i = start; i < end; i++) {
            const x = samples[i],
              y = b0 * x + z1;
            z1 = b1 * x - a1 * y + z2;
            z2 = b2 * x - a2 * y;
            if (pass === 1) samples[i] = Number.isFinite(y) ? y : 0;
          }
          yield;
        }
      }
    }
  }
  return channels;
}
function __f52DrumEQCoefficientsFor(rawEq, rate) {
  const eq = __f52EQNormalize(rawEq);
  if (!__f52EQActive(eq)) return [];
  return eq.schema === "drum-lane-eq-v2"
    ? __f52EQStaticFilters(eq, rate)
        .filter((f) => Math.abs(f.gain) > 1e-6)
        .map((f) => __f52EQCoefficients("peak", f.frequency, f.gain, rate, f.q))
    : [
        ["low", 160, eq.lowDb],
        ["peak", 1000, eq.midDb],
        ["high", 5000, eq.highDb]
      ]
        .filter((row) => Math.abs(row[2]) > 1e-6)
        .map((row) => __f52EQCoefficients(...row, rate));
}
function __f52FilterRawLanePCM(channels, rawEq, rate) {
  const banks = __f52DrumEQCoefficientsFor(rawEq, rate);
  const job = __f52DrumBiquadKernel(channels, banks);
  for (let current = job.next(); !current.done; current = job.next()) {}
  return channels;
}
/* DRUM-LANE-EQ-03 Budget gate: the new STATIC multi-band Raw PCM is filtered
 * on a separate worker, never inside the immediate drum-stem scheduling turn.
 * A single Worker per offline render, 3ms CPU slices with cooperative rests;
 * if Blob Workers are unavailable, same kernel yields on the main thread.
 * A v1 EQ is intentionally never sent through this new path. */
function __f52DrumEQAbort() {
  return new DOMException("Drum EQ render superseded", "AbortError");
}
async function __f52DrumEQFallback(tasks, signal) {
  for (const task of tasks) {
    const run = __f52DrumBiquadKernel(task.channels, task.banks);
    let state = run.next();
    while (!state.done) {
      if (signal?.aborted) throw __f52DrumEQAbort();
      await new Promise((resolve) => setTimeout(resolve, 0));
      state = run.next();
    }
  }
  return tasks;
}
async function __f52DrumEQWorker(tasks, signal) {
  if (
    typeof Worker !== "function" ||
    typeof Blob !== "function" ||
    typeof URL?.createObjectURL !== "function"
  )
    throw Error("Static Drum EQ Worker unavailable");
  const workerCode = `'use strict';\nconst __f52DrumBiquadKernel=${__f52DrumBiquadKernel.toString()};
self.onmessage=async event=>{
 try{
  const tasks=event.data.tasks;
  let start=performance.now();
  for(const task of tasks){
   const job=__f52DrumBiquadKernel(task.channels,task.banks);let step=job.next();
   while(!step.done){
    if(performance.now()-start>3){await new Promise(resolve=>setTimeout(resolve,6));start=performance.now()}
    step=job.next();
   }
  }
  self.postMessage({ok:true,tasks},tasks.flatMap(t=>t.channels.map(c=>c.buffer)));
 }catch(error){self.postMessage({ok:false,error:String(error?.message||error)})}
};`;
  const spawned = globalThis.__XenWorker.spawn(workerCode);
  const worker = spawned.worker;
  try {
    return await new Promise((resolve, reject) => {
      let done = false;
      const complete = (error, result) => {
        if (done) return;
        done = true;
        signal?.removeEventListener?.("abort", onAbort);
        if (error) reject(error);
        else resolve(result);
      };
      const onAbort = () => complete(__f52DrumEQAbort());
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener?.("abort", onAbort, { once: true });
      worker.onerror = (event) => {
        event.preventDefault();
        complete(Error("Static Drum EQ Worker crashed"));
      };
      worker.onmessage = (event) => {
        if (event.data?.ok) complete(null, event.data.tasks);
        else complete(Error(event.data?.error || "Static Drum EQ Worker failed"));
      };
      // Transfer COPIES, never the only unfiltered source. Failures can recover.
      const copies = tasks.map((t) => ({
        lane: t.lane,
        banks: t.banks,
        channels: t.channels.map((c) => new Float32Array(c))
      }));
      worker.postMessage(
        { tasks: copies },
        copies.flatMap((t) => t.channels.map((c) => c.buffer))
      );
    });
  } finally {
    spawned.dispose();
  }
}
let __f52StaticDrumEQTail = Promise.resolve();
async function __f52FinishStaticDrumEQ(buffer, tasks, signal) {
  // One non-realtime EQ render at a time across preview/export/recording.
  // This prevents competing PCM-filter workers from saturating the CPU.
  const previous = __f52StaticDrumEQTail;
  let release;
  __f52StaticDrumEQTail = new Promise((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    if (!tasks.length) return buffer;
    if (signal?.aborted) throw __f52DrumEQAbort();
    const all = [];
    for (const task of tasks) {
      if (signal?.aborted) throw __f52DrumEQAbort();
      all.push({
        lane: task.lane,
        channels: task.channels,
        banks: __f52DrumEQCoefficientsFor(task.eq, buffer.sampleRate)
      });
      // One band plan per task, yield before calculating the next lane's plan.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    let filtered;
    try {
      filtered = await __f52DrumEQWorker(all, signal);
    } catch (error) {
      if (signal?.aborted || error?.name === "AbortError") throw error;
      console.warn("[xensonar][drum-static-eq] Worker fallback:", error?.message || error);
      filtered = await __f52DrumEQFallback(all, signal);
    }
    const output = [
      buffer.getChannelData(0),
      buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1))
    ];
    for (const task of filtered) {
      if (signal?.aborted) throw __f52DrumEQAbort();
      for (let channel = 0; channel < 2; channel++) {
        const src = task.channels[channel],
          dst = output[channel];
        if (src.length > dst.length) throw Error("Static Drum EQ stem exceeds destination");
        for (let start = 0; start < src.length; start += 8192) {
          for (let i = start, end = Math.min(src.length, start + 8192); i < end; i++)
            dst[i] += src[i];
          if (start + 8192 < src.length) await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }
    }
    return buffer;
  } finally {
    release();
  }
}

const Z0 = {
    kick: { level: 1, decay: 1, pan: 0, chokeGroup: "none" },
    snare: { level: 1, decay: 1, pan: 0, chokeGroup: "none" },
    hatClosed: { level: 1, decay: 1, pan: -0.12, chokeGroup: "hat" },
    hatOpen: { level: 1, decay: 1, pan: 0.14, chokeGroup: "hat" },
    clap: { level: 1, decay: 1, pan: 0.08, chokeGroup: "none" },
    perc: { level: 1, decay: 1, pan: 0.18, chokeGroup: "none" }
  },
  VH = Object.keys(Z0),
  N2 = (e, t, n) => Math.min(n, Math.max(t, e)),
  O2 = (e, t) => (typeof e == "number" && Number.isFinite(e) ? e : t);
function tm(e) {
  const t = e ?? Z0;
  return Object.fromEntries(VH.map((n) => [n, { ...Z0[n], ...(t?.[n] ?? {}) }]));
}
function yg(e) {
  if (!e || typeof e != "object") return tm();
  const t = e;
  return Object.fromEntries(
    VH.map((n) => {
      const r = Z0[n],
        a = t[n];
      if (!a || typeof a != "object") return [n, { ...r }];
      const o = a,
        i = o.chokeGroup === "hat" ? "hat" : "none";
      return [
        n,
        {
          level: N2(O2(o.level, r.level), 0, 2),
          decay: N2(O2(o.decay, r.decay), 0.25, 2),
          pan: N2(O2(o.pan, r.pan), -1, 1),
          chokeGroup: i,
          muted: o.muted === true,
          eq: __f52EQNormalize(o.eq)
        }
      ];
    })
  );
}
function OT(e) {
  return e.laneSettings?.[e.laneId] ?? Z0[e.laneId];
}
const kI = (e, t, n) => Math.min(n, Math.max(t, e)),
  $he = 1,
  Xhe = 32;
function No(e) {
  return Number.isFinite(e) ? Math.max($he, Math.min(Xhe, Math.round(e))) : 16;
}
function Yhe(e) {
  return Math.max(0.008, Math.min(0.06, 0.36 / Math.max(2, No(e) * 2)));
}
function _S(e) {
  const t = No(e);
  return t <= 1 ? [] : Array.from({ length: t - 1 }, (n, r) => (r + 1) / t);
}
function sl(e, t) {
  const n = No(t);
  if (n <= 1) return [];
  const r = _S(n),
    a = Yhe(n),
    o = Array.isArray(e) ? e.slice(0, n - 1) : [];
  for (; o.length < n - 1;) o.push(r[o.length] ?? 0.5);
  const i = o.map((s, l) => {
    const c = l === 0 ? a : 0,
      d = l === n - 2 ? 1 - a : 1;
    return kI(Number.isFinite(s) ? s : r[l], c, d);
  });
  for (let s = 0; s < i.length; s += 1) {
    const l = s === 0 ? 0 : i[s - 1];
    i[s] = Math.max(i[s], l + a);
  }
  for (let s = i.length - 1; s >= 0; s -= 1) {
    const l = s === i.length - 1 ? 1 : i[s + 1];
    i[s] = Math.min(i[s], l - a);
  }
  return i.map((s, l) => {
    const c = l === 0 ? 0 : i[l - 1],
      d = l === i.length - 1 ? 1 : i[l + 1];
    return kI(s, c + a, d - a);
  });
}
function _T(e, t) {
  return [0, ...sl(t, e), 1];
}
function WA(e, t) {
  const n = No(t),
    r = Math.max(0, Math.min(15, Math.round(e || 0))) / 16;
  return Math.max(0, Math.min(n - 1, Math.floor(r * n + 1e-9)));
}
function Td(e, t, n, r, a = "center") {
  const o = Math.max(1, Math.round(t || 1)),
    i = No(n),
    s = o * i,
    l = Math.max(0, Math.min(s - 1, Math.floor(e || 0))),
    c = Math.max(0, Math.min(o - 1, Math.floor(l / i))),
    d = l % i,
    p = _T(i, r),
    f = p[d] ?? 0,
    b = p[d + 1] ?? 1,
    g = a === "start" ? f : a === "end" ? b : (f + b) * 0.5;
  return (c + g) / o;
}
/* xen-lazy:canonical */
/* Beat-owned sound snapshot: saved in the canonical Drum Config record.
 * No extra localStorage key or persistent DSP graph. Old rows without it stay valid. */
function __xenBeatDrumStyleSafe(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const base = Q9({}),
    number = (name, min, max) =>
      Number.isFinite(value[name]) ? Math.max(min, Math.min(max, value[name])) : base[name];
  if (!["edge", "softness", "air", "snap"].some((key) => Number.isFinite(value[key]))) return null;
  return {
    edge: number("edge", 0, 1),
    softness: number("softness", 0, 1),
    air: number("air", 0, 1),
    snap: number("snap", 0, 1),
    swing: number("swing", 0, 1),
    pan: number("pan", -1, 1),
    decayScale: number("decayScale", 0.2, 3),
    chokeGroup: value.chokeGroup === "hat" ? "hat" : "none"
  };
}
const zT = ["kick", "snare", "hatClosed", "hatOpen", "clap", "perc"],
  Pp = (e, t, n) => Math.min(n, Math.max(t, e)),
  Ip = (e, t) => (typeof e == "number" && Number.isFinite(e) ? e : t);
function Zhe(e, t) {
  if (!e || typeof e != "object") return null;
  const n = e,
    r = n.active !== !1;
  return {
    id: typeof n.id == "string" && n.id.trim() ? n.id : `layer-${t + 1}`,
    active: r,
    kit: typeof n.kit == "string" && n.kit.trim() ? n.kit : void 0,
    levelScale: Pp(Ip(n.levelScale, 1), 0, 2),
    decayScale: Pp(Ip(n.decayScale, 1), 0.2, 3),
    panOffset: Pp(Ip(n.panOffset, 0), -1, 1),
    gradient: Pp(Ip(n.gradient, 0), -1, 1)
  };
}
function PI(e) {
  return {
    laneId: e.laneId,
    stepIndex: e.stepIndex,
    value: Pp(Ip(e.value, 0), 0, 1.25),
    microOffsetRatio: 0,
    probability: 1,
    decayLock: 1,
    toneLock: 1,
    ratchet: 1,
    flam: 0,
    hall: 0,
    layers: [{ id: "primary", active: !0, levelScale: 1, decayScale: 1, panOffset: 0, gradient: 0 }]
  };
}
function WH(e, t, n, r) {
  if (!e || typeof e != "object") return PI({ laneId: t, stepIndex: n, value: r });
  const a = e,
    o = Array.isArray(a.layers) ? a.layers.map((i, s) => Zhe(i, s)).filter(Boolean) : [];
  return {
    laneId: t,
    stepIndex: n,
    value: Pp(Ip(a.value, r), 0, 1.25),
    microOffsetRatio: Pp(Ip(a.microOffsetRatio, 0), -0.45, 0.45),
    probability: Pp(Ip(a.probability, 1), 0, 1),
    decayLock: Pp(Ip(a.decayLock, 1), 0.2, 2),
    toneLock: Pp(Ip(a.toneLock, 1), 0, 1),
    ratchet: Math.round(Pp(Ip(a.ratchet, 1), 1, 4)),
    flam: Pp(Ip(a.flam, 0), 0, 1),
    hall: Pp(Ip(a.hall, 0), 0, 1),
    layers: o.length ? o : PI({ laneId: t, stepIndex: n, value: r }).layers
  };
}
function Sg(e, t = {}) {
  const n = t.laneOrder?.length ? t.laneOrder : zT,
    r = t.laneSteps ?? {},
    a = Math.max(1, Math.round(t.stepCount ?? Math.max(...n.map((s) => r[s]?.length ?? 0), 16)));
  if (!e || typeof e != "object") return {};
  const o = e,
    i = {};
  return (
    n.forEach((s) => {
      const l = o[s];
      if (!l || typeof l != "object") return;
      const c = l,
        d = {};
      (Object.entries(c).forEach(([p, f]) => {
        const b = Math.max(0, Math.min(a - 1, Math.round(Number(p))));
        if (!Number.isFinite(b)) return;
        const g = r[s]?.[b] ?? 0;
        d[b] = WH(f, s, b, g);
      }),
        Object.keys(d).length && (i[s] = d));
    }),
    i
  );
}
function efe(e) {
  if (!e) return {};
  const t = {};
  return (
    Object.keys(e).forEach((n) => {
      const r = e[n];
      r &&
        (t[n] = Object.fromEntries(
          Object.entries(r).map(([a, o]) => [
            Number(a),
            {
              ...o,
              laneId: n,
              stepIndex: Number(a),
              layers: (o.layers ?? []).map((i) => ({ ...i }))
            }
          ])
        ));
    }),
    t
  );
}
function tfe(e, t) {
  const n = Math.max(1, Math.round(t.stepCount || 1)),
    r = Sg(e, { laneOrder: t.laneOrder, stepCount: n }),
    a = {};
  return (
    t.laneOrder.forEach((o) => {
      const i = r[o];
      if (!i) return;
      const s = Object.fromEntries(
        Object.entries(i)
          .filter(([l]) => Number(l) >= 0 && Number(l) < n)
          .map(([l, c]) => [
            Number(l),
            {
              ...c,
              laneId: o,
              stepIndex: Number(l),
              layers: (c.layers ?? []).map((d) => ({ ...d }))
            }
          ])
      );
      Object.keys(s).length && (a[o] = s);
    }),
    a
  );
}
function jT(e) {
  const t = Math.max(1, Math.round(e.bars || 1)),
    n = No(e.segmentsPerBar || Math.round(e.stepCount / t) || 16),
    r = Math.max(n, Math.round(e.stepCount || t * n)),
    a = e.laneOrder?.length ? [...e.laneOrder] : [...zT],
    o = Object.fromEntries(
      a.map((i) => [i, Array.from({ length: r }, (s, l) => e.laneSteps?.[i]?.[l] ?? 0)])
    );
  return {
    presetSource: e.presetSource || "custom",
    globalKit: e.globalKit || "dusty_tape",
    bars: t,
    segmentsPerBar: n,
    segmentMarkers: sl(e.segmentMarkers, n),
    stepCount: r,
    laneOrder: a,
    laneSteps: o,
    laneKitOverrides: bc(e.laneKitOverrides),
    laneSettings: tm(yg(e.laneSettings)),
    stepPrograms: Sg(e.stepPrograms, { laneOrder: a, laneSteps: o, stepCount: r })
  };
}
function nfe(e, t, n) {
  const r = e.laneSteps[t]?.[n] ?? 0;
  return WH(e.stepPrograms?.[t]?.[n], t, n, r);
}
function GT(e, t) {
  e.laneOrder.forEach((n) => {
    const r = OT({ laneId: n, laneSettings: e.laneSettings });
    (e.laneSteps[n] ?? []).forEach((o, i) => {
      if (o <= 0) return;
      const s = nfe(e, n, i),
        sr = Td(i, e.bars, e.segmentsPerBar, e.segmentMarkers, "start"),
        er = Td(i, e.bars, e.segmentsPerBar, e.segmentMarkers, "end");
      t({
        laneId: n,
        stepIndex: i,
        value: s.value,
        startRatio: sr + s.microOffsetRatio / Math.max(1, e.stepCount),
        stepSpanRatio: Math.max(1e-4, er - sr),
        probability: s.probability,
        decayLock: s.decayLock,
        toneLock: s.toneLock,
        ratchet: s.ratchet ?? 1,
        flam: s.flam ?? 0,
        hall: s.hall ?? 0,
        laneSettings: r,
        kit: e.laneKitOverrides[n],
        layers: s.layers.length ? s.layers : PI({ laneId: n, stepIndex: i, value: s.value }).layers
      });
    });
  });
}
function rfe(e, t, n) {
  const r = ((t.windowStartRatio % 1) + 1) % 1,
    a = ((t.windowEndRatio % 1) + 1) % 1,
    o = a < r || Math.abs(a - r) < 1e-9;
  GT(e, (i) => {
    const s = ((i.startRatio % 1) + 1) % 1;
    (o ? s >= r || s < a : s >= r && s < a) && n({ ...i, startRatio: s });
  });
}
const II = {
  registered: "xensonar:drum-config-registered",
  updated: "xensonar:drum-config-updated",
  deleted: "xensonar:drum-config-deleted"
};
function HT(e, t) {
  return typeof window > "u" || typeof window.dispatchEvent != "function"
    ? !1
    : (window.dispatchEvent(new CustomEvent(II[e], { detail: t })), !0);
}
function o3(e, t) {
  if (typeof window > "u") return () => {};
  const n = (r) => {
    const a = r;
    t(a.detail, a);
  };
  return (window.addEventListener(II[e], n), () => window.removeEventListener(II[e], n));
}
const afe = "xensonar-drum-config-library",
  ofe = "drumConfigs",
  ife = 64,
  jw = { dbName: afe, storeName: ofe, openErrorMessage: "Failed to open IndexedDB" };
let lc = { entries: [] };
const EI = new Set();
let i3 = !1;
const zS = new Set();
function sfe() {
  EI.forEach((e) => e());
}
function qH() {
  return typeof crypto < "u" && typeof crypto.randomUUID == "function"
    ? crypto.randomUUID()
    : `drumcfg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function VT(e) {
  return Object.fromEntries(Object.entries(e).map(([t, n]) => [t, [...n]]));
}
function nm(e) {
  const t = Math.max(1, Math.round(e.bars || 1)),
    n = Math.max(
      1,
      Math.min(
        32,
        Math.round(e.segmentsPerBar || (e.stepCount ? Math.round(e.stepCount / t) : 16) || 16)
      )
    ),
    r = Math.max(n, Math.round(e.stepCount || t * n));
  return {
    ...e,
    name: e.name.trim() || "Drum Config",
    presetSource: e.presetSource || "custom",
    drumKit: fg(e.drumKit),
    bars: t,
    segmentsPerBar: n,
    segmentMarkers: Array.isArray(e.segmentMarkers) ? [...e.segmentMarkers] : [],
    stepCount: r,
    laneOrder: [...e.laneOrder],
    laneSteps: VT(e.laneSteps),
    laneKitOverrides: bc(e.laneKitOverrides),
    laneSettings: tm(yg(e.laneSettings)),
    drumStyle: __xenBeatDrumStyleSafe(e.drumStyle),
    stepPrograms: Sg(e.stepPrograms, {
      laneOrder: e.laneOrder,
      laneSteps: e.laneSteps,
      stepCount: r
    }),
    sampleSlots: __f52NormalizeSampleSlots(e.sampleSlots),
    createdAt: Number.isFinite(e.createdAt) ? e.createdAt : Date.now(),
    updatedAt: Number.isFinite(e.updatedAt) ? e.updatedAt : Date.now()
  };
}
function QH(e) {
  return [...e].sort((t, n) => n.updatedAt - t.updatedAt).slice(0, ife);
}
function jS(e) {
  ((lc = { entries: QH(e) }), sfe());
}
async function lfe() {
  if (typeof indexedDB > "u") return;
  const t = (await em(jw, "Failed to load drum configs")).filter((r) => !zS.has(r.id)).map(nm),
    n = new Map();
  for (const r of t) n.set(r.id, r);
  for (const r of lc.entries) n.set(r.id, r);
  jS([...n.values()]);
}
function ch() {
  i3 ||
    ((i3 = !0),
    lfe().catch((e) => {
      console.warn("[xensonar][drum-config-library][hydrate]", e);
    }));
}
async function UH(e) {
  typeof indexedDB > "u" || (await bg(jw, e, "Failed to persist drum config"));
}
async function cfe(e) {
  typeof indexedDB > "u" || (await OS(jw, e, "Failed to delete drum config"));
}
function ufe(e) {
  const t = Date.now();
  return nm({
    id: qH(),
    name: e.name,
    presetSource: e.matrix.pattern,
    drumKit: fg(e.drumKit),
    bars: e.matrix.bars,
    segmentsPerBar: e.matrix.segmentsPerBar,
    segmentMarkers: [...e.matrix.segmentMarkers],
    stepCount: e.matrix.stepCount,
    laneOrder: [...e.matrix.laneOrder],
    laneSteps: VT(e.matrix.laneSteps),
    laneKitOverrides: bc(e.laneKitOverrides),
    laneSettings: tm(yg(e.laneSettings)),
    drumStyle: __xenBeatDrumStyleSafe(e.drumStyle),
    stepPrograms: Sg(e.stepPrograms, {
      laneOrder: e.matrix.laneOrder,
      laneSteps: e.matrix.laneSteps,
      stepCount: e.matrix.stepCount
    }),
    sampleSlots: __f52NormalizeSampleSlots(e.sampleSlots || e.matrix.sampleSlots),
    createdAt: t,
    updatedAt: t,
    sourceWorkspace: e.sourceWorkspace
  });
}
async function KH(e) {
  ch();
  const t = nm(e);
  return (
    zS.delete(t.id),
    jS([t, ...lc.entries.filter((n) => n.id !== t.id)]),
    await UH(t),
    HT("registered", { id: t.id, name: t.name, presetSource: t.presetSource }),
    t
  );
}
async function dfe(e) {
  const t = ufe(e);
  return KH(t);
}
async function mfe(e, t) {
  ch();
  const n = lc.entries.find((a) => a.id === e);
  if ((zS.delete(e), !n)) throw new Error("Drum configuration not found");
  const r = nm({
    ...n,
    name: (t.name !== void 0 && t.name.trim()) || n.name,
    updatedAt: Date.now()
  });
  return (
    jS([r, ...lc.entries.filter((a) => a.id !== e)]),
    await UH(r),
    HT("updated", { id: r.id, name: r.name }),
    r
  );
}
async function $H(e) {
  (ch(),
    zS.add(e),
    jS(lc.entries.filter((t) => t.id !== e)),
    await cfe(e),
    HT("deleted", { id: e }));
}
function tS() {
  return (ch(), lc);
}
function XH(e) {
  return (ch(), EI.add(e), () => EI.delete(e));
}
/* xen-lazy:canonical */
function YH(e) {
  return nm({
    ...e,
    laneOrder: [...e.laneOrder],
    laneSteps: VT(e.laneSteps),
    segmentMarkers: [...e.segmentMarkers],
    laneKitOverrides: bc(e.laneKitOverrides),
    laneSettings: tm(yg(e.laneSettings)),
    stepPrograms: Sg(e.stepPrograms, {
      laneOrder: e.laneOrder,
      laneSteps: e.laneSteps,
      stepCount: e.stepCount
    })
  });
}
async function hfe() {
  return typeof indexedDB > "u"
    ? []
    : (await em(jw, "Failed to read drum configs")).filter((t) => !zS.has(t.id)).map(nm);
}
async function JH() {
  ch();
  const e = new Map();
  try {
    for (const n of await hfe()) e.set(n.id, n);
  } catch (n) {
    console.warn("[xensonar][drum-config-library][archive-read]", n);
  }
  for (const n of lc.entries) e.set(n.id, nm(n));
  const t = QH([...e.values()]);
  return (jS(t), t.map(YH));
}
function ffe(e) {
  if (!vt(e)) return null;
  const t = vt(e.aliases)
    ? Object.fromEntries(
        Object.entries(e.aliases).filter((n) => typeof n[0] == "string" && typeof n[1] == "string")
      )
    : {};
  return {
    orderedIds: Array.isArray(e.orderedIds) ? e.orderedIds.filter((n) => typeof n == "string") : [],
    hiddenIds: Array.isArray(e.hiddenIds) ? e.hiddenIds.filter((n) => typeof n == "string") : [],
    aliases: t
  };
}
function gfe(e, t, n) {
  if (n === "replace" || n === "differential")
    return {
      orderedIds: [...t.orderedIds],
      hiddenIds: [...t.hiddenIds],
      aliases: { ...t.aliases }
    };
  const r = (a) => Array.from(new Set(a.filter(Boolean)));
  return {
    orderedIds: r([...e.orderedIds, ...t.orderedIds]),
    hiddenIds: r([...e.hiddenIds, ...t.hiddenIds]),
    aliases: { ...e.aliases, ...t.aliases }
  };
}
function ZH(e) {
  return vt(e)
    ? {
        entries: Array.isArray(e.entries)
          ? e.entries
              .filter(vt)
              .map((n) =>
                nm({
                  id: typeof n.id == "string" ? n.id : qH(),
                  name: typeof n.name == "string" ? n.name : "Drum Config",
                  presetSource: typeof n.presetSource == "string" ? n.presetSource : "custom",
                  drumKit: fg(n.drumKit),
                  bars: typeof n.bars == "number" ? n.bars : 1,
                  segmentsPerBar: typeof n.segmentsPerBar == "number" ? n.segmentsPerBar : 16,
                  segmentMarkers: Array.isArray(n.segmentMarkers)
                    ? n.segmentMarkers.filter((r) => typeof r == "number" && Number.isFinite(r))
                    : [],
                  stepCount: typeof n.stepCount == "number" ? n.stepCount : 16,
                  laneOrder: Array.isArray(n.laneOrder)
                    ? n.laneOrder.filter((r) => typeof r == "string")
                    : [],
                  laneSteps: vt(n.laneSteps)
                    ? Object.fromEntries(
                        Object.entries(n.laneSteps).map(([r, a]) => [
                          r,
                          Array.isArray(a)
                            ? a.filter((o) => typeof o == "number" && Number.isFinite(o))
                            : []
                        ])
                      )
                    : {},
                  laneKitOverrides: bc(n.laneKitOverrides),
                  laneSettings: tm(yg(n.laneSettings)),
                  stepPrograms: Sg(n.stepPrograms, {
                    laneOrder: Array.isArray(n.laneOrder)
                      ? n.laneOrder.filter((r) => typeof r == "string")
                      : [],
                    laneSteps: vt(n.laneSteps)
                      ? Object.fromEntries(
                          Object.entries(n.laneSteps).map(([r, a]) => [
                            r,
                            Array.isArray(a)
                              ? a.filter((o) => typeof o == "number" && Number.isFinite(o))
                              : []
                          ])
                        )
                      : {},
                    stepCount: typeof n.stepCount == "number" ? n.stepCount : 16
                  }),
                  sampleSlots: __f52NormalizeSampleSlots(n.sampleSlots),
                  createdAt: typeof n.createdAt == "number" ? n.createdAt : Date.now(),
                  updatedAt: typeof n.updatedAt == "number" ? n.updatedAt : Date.now(),
                  sourceWorkspace: typeof n.sourceWorkspace == "string" ? n.sourceWorkspace : void 0
                })
              )
          : [],
        playlist: ffe(e.playlist)
      }
    : null;
}
function bfe(e) {
  return ZH(e);
}
async function yfe() {
  return { entries: await JH(), playlist: Yl() };
}
function _2(e) {
  return (e.name ?? "").trim().toLocaleLowerCase();
} /* P3.8: Prepare one complete drum-library mutation before touching storage.
 * One IDB readwrite transaction owns all item deletions and writes. Cache,
 * event notifications and playlist changes happen ONLY after tx.oncomplete.
 * Playlist/localStorage is still outside IDB and cannot be claimed atomic. */
async function Sfe(e) {
  const payload = ZH(e.payload);
  if (!payload)
    return {
      importedCount: 0,
      skippedCount: 0,
      replacedCount: 0,
      dedupedCount: 0,
      playlistImported: false
    };
  const existing = await JH();
  const records = e.mode === "replace" ? [] : existing;
  const byId = new Map(records.map((row) => [row.id, row]));
  const byName = new Map(records.map((row) => [_2(row), row]));
  const deletes = e.mode === "replace" ? existing.map((row) => row.id) : [];
  const puts = [];
  let imported = 0,
    skipped = 0,
    replaced = 0;
  for (const item of payload.entries) {
    const byIdentity = byId.get(item.id) ?? null;
    if (e.mode === "merge" && byIdentity) {
      skipped++;
      continue;
    }
    const matched = e.mode === "differential" ? (byIdentity ?? byName.get(_2(item)) ?? null) : null;
    const row = YH({
      ...item,
      id: matched?.id ?? item.id,
      sourceWorkspace: item.sourceWorkspace ?? "workspace-package"
    });
    if (matched) replaced++;
    puts.push(row);
    byId.set(row.id, row);
    byName.set(_2(row), row);
    imported++;
  }
  if (deletes.length || puts.length) {
    await __xenIDBTransaction(
      jw,
      "readwrite",
      (store) => {
        for (const id of deletes) store.delete(id);
        for (const row of puts) store.put(row);
      },
      "Failed to commit drum configuration package atomically"
    );
    // No mutation of in-memory cache before transaction completion.
    for (const id of deletes) zS.add(id);
    for (const row of puts) zS.delete(row.id);
    jS([...byId.values()]);
    for (const id of deletes) HT("deleted", { id });
    for (const row of puts)
      HT("registered", { id: row.id, name: row.name, presetSource: row.presetSource });
  }
  let playlistImported = false;
  if (payload.playlist) {
    $y(gfe(Yl(), payload.playlist, e.mode));
    playlistImported = true;
  } else if (e.mode === "replace") {
    $y({ orderedIds: [], hiddenIds: [], aliases: {} });
    playlistImported = true;
  }
  return {
    importedCount: imported,
    skippedCount: skipped,
    replacedCount: replaced,
    dedupedCount: 0,
    playlistImported
  };
}
async function vfe(e) {
  const { selectedExportedDrumConfig: t } = e;
  if (!t) return !1;
  const n = window.prompt("Rename Drum Configuration", t.name);
  return n == null ? !1 : (await mfe(t.id, { name: n }), !0);
}
async function Afe(e) {
  const { selectedExportedDrumConfig: t, currentDrumConfigId: n, updateNParams: r } = e;
  return t
    ? (await $H(t.id), n() === t.id && r({ drumConfigMode: "preset", drumConfigId: "" }), !0)
    : !1;
}
function xfe() {
  const [, e] = P.useState(0);
  P.useEffect(() => {
    if (typeof window > "u") return;
    const t = () => e((r) => r + 1),
      n = QG(t);
    return (
      window.addEventListener("storage", t),
      () => {
        (n(), window.removeEventListener("storage", t));
      }
    );
  }, []);
}
function Gw(e) {
  const style = __xenBeatDrumStyleSafe(e.drumStyle);
  return {
    drumConfigMode: "exported",
    drumConfigId: e.id,
    ...xT({ drumKit: e.drumKit, laneKitOverrides: e.laneKitOverrides }),
    ...(style
      ? {
          drumEdge: style.edge,
          drumSoftness: style.softness,
          drumAir: style.air,
          drumSnap: style.snap,
          grooveSwing: style.swing
        }
      : {})
  };
}
function Mfe(e, t) {
  return e.find((n) => n.id === t) ?? null;
}
function wfe(e) {
  const {
    drumConfigMode: t,
    drumConfigId: n,
    selectedExportedDrumConfig: r,
    exportedDrumConfigs: a
  } = e;
  if (t !== "exported" || r) return null;
  if (a.length > 0) {
    const o = a[0]?.id ?? "",
      i = a.find((s) => s.id === o) ?? null;
    return i && o !== n ? Gw(i) : null;
  }
  return { drumConfigMode: "preset", drumConfigId: "" };
}
function Rfe(e) {
  const { deletedId: t, currentDrumConfigId: n, entries: r } = e;
  if (t !== n) return null;
  const a = r.find((i) => i.id !== t)?.id ?? "",
    o = r.find((i) => i.id === a) ?? null;
  return o ? Gw(o) : { drumConfigId: "", drumConfigMode: "preset" };
}
function Cfe(e) {
  return (t) => {
    const n = t.detail;
    if (n?.id && e.currentDrumConfigMode() === "exported" && !e.currentDrumConfigId()) {
      const r = tS().entries.find((a) => a.id === n.id);
      e.updateNParams(r ? Gw(r) : { drumConfigId: n.id });
    }
  };
}
function kfe(e) {
  return (t) => {
    const n = t.detail;
    if (!n?.id) return;
    const r = Rfe({
      deletedId: n.id,
      currentDrumConfigId: e.currentDrumConfigId(),
      entries: tS().entries
    });
    r && e.updateNParams(r);
  };
}
function Pfe(e) {
  return (t) => {
    const n = t.detail;
    if (!n?.id) return;
    const r = tS().entries.find((a) => a.id === n.id);
    e.updateNParams({
      ...(r ? Gw(r) : { drumConfigMode: "exported", drumConfigId: n.id }),
      drumActive: !0
    });
  };
}
function Ife(e) {
  const t = wfe({
    drumConfigMode: e.drumConfigMode,
    drumConfigId: e.drumConfigId,
    selectedExportedDrumConfig: e.selectedExportedDrumConfig,
    exportedDrumConfigs: e.exportedDrumConfigs
  });
  t && e.updateNParams(t);
}
function Efe(e) {
  const [t, n] = P.useState(() => tS());
  P.useEffect(() => {
    const o = XH(() => n(tS()));
    return () => {
      o();
    };
  }, []);
  const r = P.useMemo(() => t.entries, [t.entries]),
    a = P.useMemo(() => Mfe(r, e), [r, e]);
  return { drumConfigLibraryState: t, exportedDrumConfigs: r, selectedExportedDrumConfig: a };
}
function Ffe({ drumConfigId: e, drumConfigMode: t, nexusParamsRef: n, updateNParams: r }) {
  const {
    drumConfigLibraryState: a,
    exportedDrumConfigs: o,
    selectedExportedDrumConfig: i
  } = Efe(e);
  return (
    P.useEffect(() => {
      Ife({
        drumConfigMode: t,
        drumConfigId: e,
        selectedExportedDrumConfig: i,
        exportedDrumConfigs: o,
        updateNParams: r
      });
    }, [t, e, i, o, r]),
    P.useEffect(() => {
      const s = Cfe({
          currentDrumConfigMode: () => n.current.drumConfigMode,
          currentDrumConfigId: () => n.current.drumConfigId,
          updateNParams: r
        }),
        l = kfe({ currentDrumConfigId: () => n.current.drumConfigId, updateNParams: r }),
        c = o3("registered", (p, f) => s(f)),
        d = o3("deleted", (p, f) => l(f));
      return () => {
        (c(), d());
      };
    }, [n, r]),
    P.useEffect(() => {
      const s = Pfe({ updateNParams: r });
      return Xd("drumConfigSendRequest", (l, c) => s(c));
    }, [r]),
    { drumConfigLibraryState: a, exportedDrumConfigs: o, selectedExportedDrumConfig: i }
  );
}
function Tfe(e) {
  const t = Ffe(e);
  return (xfe(), t);
}
const eV = 120;
function tV(e) {
  return e === "double" ? 0.5 : e === "half" ? 2 : 1;
}
function Hw(e, t) {
  const n = Math.max(1, Number(e?.bars) || 1);
  return Math.max(0.25, n * tV(t));
}
function nV(e) {
  return (60 / Math.max(40, e || eV)) * 4;
}
function Lfe(e, t, n) {
  const bars = Number(e?.bars);
  return Number.isFinite(bars) && bars > 0 && bars < 1
    ? nV(n) * bars * tV(t)
    : Math.max(0.25, nV(n) * Hw(e, t));
}
function Bfe() {
  return eV;
}
function Dfe(e) {
  const t = Math.max(0, Number(e) || 0),
    n = Math.round(t * 100) / 100;
  return Number.isInteger(n) ? `${n}` : n.toFixed(2).replace(/\.00$/, "").replace(/0$/, "");
}
const Nfe = 0,
  s3 = 16;
function Ofe(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function _fe(e) {
  return Math.max(40, Number.isFinite(e) && e > 0 ? e : 108);
}
function __xenMaterialLoopPhaseSec(plan, attBeats, bpm, elapsedSourceSec = 0) {
  // ATT is a per-voice cyclic onset shift, not latency on the entire mix.
  // All source loops keep their original loop boundaries, bar count, and playbackRate.
  const span = plan.sourceDurationSec,
    shift =
      -(Number.isFinite(attBeats) ? attBeats : 0) * (60 / Math.max(40, bpm)) * plan.playbackRate;
  return plan.loopStartSec + ((((shift + elapsedSourceSec) % span) + span) % span);
}
function zfe(e) {
  const t = _fe(e.bpm),
    n = sM({
      audioCtx: e.audioCtx,
      bpm: t,
      quantizeGrid: s3,
      currentAnchorSec: Nfe,
      laneId: Gj.MATERIAL_TRACK
    }),
    r = n.quantizeStepSec * s3,
    fractional = Number.isFinite(e.entry?.bars) && e.entry.bars > 0 && e.entry.bars < 1,
    // Fractional material is a musical span, not a new discrete bar count.
    // Preserve the pre-FMB whole-bar path byte-equivalent in plan arithmetic.
    a = fractional ? e.entry.bars * tV(e.timeMode) : Hw(e.entry, e.timeMode),
    o = fractional ? r * a : Math.max(0.25, r * a),
    i = Math.max(0.01, Number.isFinite(e.bufferDurationSec) ? e.bufferDurationSec : 0.01),
    s = Math.max(0, Math.min(i - 0.01, e.entry.loopStartSec ?? 0)),
    l = Math.max(s + 0.01, Math.min(i, e.entry.loopEndSec ?? i)),
    c = Math.max(0.01, l - s),
    requiredRate = c / o,
    supported =
      !fractional ||
      (Number.isFinite(requiredRate) && requiredRate >= 0.125 && requiredRate <= 8 && o >= 0.01),
    unsupportedReason = supported
      ? null
      : `Material Track: ${__xenFormatAudioMaterialBars(e.entry?.bars)} bars needs ${Number.isFinite(requiredRate) ? requiredRate.toFixed(3) : "invalid"}× playback at ${(o * 1e3).toFixed(2)} ms; safe native range is 0.125–8× and >=10 ms`,
    d = Ofe(requiredRate, 0.125, 8),
    p = Math.max(1e-4, e.volume),
    f = e.syncToBeat ? __XenLiveTempo.alignBar(n.audioNowSec + 1e-6, r, t) : n.audioNowSec + 0.01;
  /* LIVE-TEMPO-01: the bar line of the tempo map (classic formula without a ramp) */ return {
    sharedTime: n,
    barDurationSec: r,
    interpretedBars: a,
    desiredLoopDurationSec: o,
    loopStartSec: s,
    loopEndSec: l,
    sourceDurationSec: c,
    playbackRate: d,
    supported,
    unsupportedReason,
    requiredRate,
    gainValue: p,
    startAtSec: f,
    syncToBeat: e.syncToBeat
  };
}
const rV = "material-track:active-audio-source",
  aV = "material-track:active-gain-node",
  oV = "material-track.audio-source",
  jfe = "material-track.gain-node",
  Gfe = "material-track.cache-entry";
function WT(e) {
  return String(e.name || e.id || "material").slice(0, 96);
}
function iV(e) {
  return `material-track:cache-entry:${e}`;
}
function Hfe(e, t) {
  return Ya({
    id: iV(e.id),
    kind: "cache",
    subsystem: "material-track",
    label: Gfe,
    owner: "material/materialTrackLifecycleRegistry.registerMaterialTrackCacheEntry",
    meta: {
      materialId: e.id,
      materialName: WT(e),
      durationSec: Number.isFinite(t.duration) ? Number(t.duration.toFixed(4)) : null,
      channels: t.numberOfChannels,
      sampleRate: t.sampleRate
    }
  });
}
function Vfe(e, t = "material-track-cache-entry-released") {
  return si(iV(e), t);
}
function Wfe(e, t = "material-track-cache-cleared") {
  let n = 0;
  for (const r of e.keys()) Vfe(r, t) && (n += 1);
  return n;
}
function qfe(e) {
  const { entry: t, loopStart: n, loopEnd: r, playbackRate: a, startAt: o, syncToBeat: i } = e;
  return Ya({
    id: rV,
    kind: "audio-source",
    subsystem: "material-track",
    label: oV,
    owner: "material/materialTrackLifecycleRegistry.registerMaterialTrackAudioSource",
    meta: {
      materialId: t.id,
      materialName: WT(t),
      loopStart: Number(n.toFixed(4)),
      loopEnd: Number(r.toFixed(4)),
      playbackRate: Number(a.toFixed(4)),
      startAt: Number(o.toFixed(4)),
      syncToBeat: i
    }
  });
}
function Qfe(e, t) {
  return Ya({
    id: aV,
    kind: "audio-node",
    subsystem: "material-track",
    label: jfe,
    owner: "material/materialTrackLifecycleRegistry.registerMaterialTrackGainNode",
    meta: { materialId: e.id, materialName: WT(e), volume: Number(t.toFixed(4)) }
  });
}
function sV(e = "material-track-audio-source-released") {
  return si(rV, e);
}
function lV(e = "material-track-gain-node-released") {
  return si(aV, e);
}
function Ufe(e, t = "material-track-playback-failed") {
  tH({
    id: e ? `material-track:playback-failed:${e.id}` : void 0,
    kind: "audio-source",
    subsystem: "material-track",
    label: oV,
    owner: "material/materialTrackLifecycleRegistry.markMaterialTrackPlaybackFailed",
    reason: t
  });
} /* MIX-PHASE-01: Passive, zero-allocation live WebAudio phase observer for Material Track voices.
   Reads only VSync-smoothed audible audio time + each running voice's exact audio timeline; adds zero AudioNodes. */
const __XenMaterialLivePhase = (() => {
  const active = new Map();
  let headroom = 1;
  return Object.freeze({
    /* DJ-CLOCK-01: the Mixing Desk schedules crossfades on the audio clock directly on a voice's level gain.
     Level = headroom × volume (primary: materialLoopVolume, layers: VoiceMix volume). */
    handle(id) {
      const row = id ? active.get(id) : null;
      return row && row.gain && row.ctx && row.ctx.state !== "closed"
        ? { gain: row.gain, ctx: row.ctx }
        : null;
    },
    setHeadroom(h) {
      if (Number.isFinite(h) && h > 0) headroom = h;
    },
    headroom: () => headroom,
    register(id, gain, info) {
      if (id && gain) active.set(id, { ...info, gain });
    },
    release(gain) {
      if (!gain) return;
      for (const [id, row] of active) if (row.gain === gain) active.delete(id);
    },
    read(id, attBeats = 0, muted = false, rafMs) {
      const row = id ? active.get(id) : null;
      if (!row || muted || !row.ctx || row.ctx.state !== "running")
        return { state: "idle", progress01: 0, bars: row?.bars || 1 };
      const vc = globalThis.__XenVisualClock;
      const now =
        vc && typeof vc.smoothTime === "function"
          ? vc.smoothTime(row.ctx, rafMs, { audible: true })
          : row.ctx.currentTime;
      if (now < row.startAtSec)
        return { state: "armed", progress01: 0, bars: row.bars, waitSec: row.startAtSec - now };
      const dur = Math.max(1e-4, row.duration || 1);
      const bpm = Math.max(40, row.bpm || 120);
      const elapsed =
        typeof __XenLiveTempo !== "undefined" && typeof __XenLiveTempo.warpElapsed === "function"
          ? __XenLiveTempo.warpElapsed(now, row.originSec, bpm)
          : now - row.originSec;
      const shift = -(Number.isFinite(attBeats) ? attBeats : 0) * (60 / bpm);
      const raw = elapsed + shift;
      const pos = ((raw % dur) + dur) % dur;
      return {
        state: "playing",
        progress01: Math.max(0, Math.min(1, pos / dur)),
        bars: row.bars,
        loopBeats: (dur * bpm) / 60
      };
    },
    anyRunning() {
      for (const row of active.values()) if (row.ctx && row.ctx.state === "running") return true;
      return false;
    }
  });
})();
/* MIX-PHASE-02: Passive, zero-allocation live WebAudio phase observer for Root Follow Loop (RFL).
   Mirrors __XenMaterialLivePhase: reads only VSync-smoothed audible audio time + RFL's real transportAnchor & cycle duration. */
const __XenRflLivePhase = (() => {
  let cur = null;
  return Object.freeze({
    update(info) {
      if (!info || !info.ctx || !(info.durationSec > 0)) {
        cur = null;
        return;
      }
      cur = { ...info };
    },
    clear(token) {
      if (!cur) return;
      if (token === undefined || cur.token === token) cur = null;
    },
    snapshot: () => cur,
    read(rafMs) {
      if (
        !cur ||
        !cur.ctx ||
        cur.ctx.state !== "running" ||
        !Number.isFinite(cur.anchorSec) ||
        !(cur.durationSec > 0)
      ) {
        return {
          state: "idle",
          progress01: 0,
          bars: cur?.bars || 1,
          rawBars: cur?.rawBars || null
        };
      }
      const vc = globalThis.__XenVisualClock;
      const now =
        vc && typeof vc.smoothTime === "function"
          ? vc.smoothTime(cur.ctx, rafMs, { audible: true })
          : cur.ctx.currentTime;
      if (now < cur.anchorSec)
        return {
          state: "armed",
          progress01: 0,
          bars: cur.bars || 1,
          rawBars: cur.rawBars || null,
          waitSec: cur.anchorSec - now
        };
      const dur = Math.max(1e-4, cur.durationSec);
      const bpm = Math.max(40, cur.bpm || 108);
      const elapsed =
        typeof __XenLiveTempo !== "undefined" && typeof __XenLiveTempo.warpElapsed === "function"
          ? __XenLiveTempo.warpElapsed(now, cur.anchorSec, bpm)
          : now - cur.anchorSec;
      const pos = ((elapsed % dur) + dur) % dur;
      return {
        state: "playing",
        progress01: Math.max(0, Math.min(1, pos / dur)),
        bars: cur.bars || 1,
        rawBars: cur.rawBars || null,
        durationSec: dur,
        entryId: cur.entryId || null
      };
    }
  });
})();
/* P9-C1: detach ownership immediately, release the complete captured graph after its fade.
   A replacement voice may already own these refs when the old callback runs. */
function cV(refs) {
  const source = refs.sourceRef.current,
    gain = refs.gainRef.current,
    pitch = refs.pitchRef?.current,
    pan = refs.panRef?.current;
  __XenMaterialLivePhase.release(gain);
  pan?.__xenMaterialPanOff?.();
  if (pan) pan.__xenMaterialPanOff = null;
  refs.sourceRef.current = null;
  refs.gainRef.current = null;
  if (refs.pitchRef) refs.pitchRef.current = null;
  if (refs.panRef) refs.panRef.current = null;
  source?.__xenMaterialTransportOff?.();
  if (source) source.__xenMaterialTransportOff = null;
  if (pitch) {
    pitch.__xenMaterialPitchOff?.();
    pitch.__xenMaterialPitchOff = null;
  }
  if (source) sV("material-track-source-stopped");
  if (gain) lV("material-track-gain-disconnected");
  __f49FadeAndRelease(gain, 0.012, () => {
    try {
      source?.__xenLRF5PhaseDispose?.();
    } catch {}
    try {
      source?.stop();
    } catch {}
    try {
      source?.disconnect();
    } catch {}
    try {
      pitch?.disconnect();
    } catch {}
    try {
      pan?.disconnect();
    } catch {}
    try {
      gain?.disconnect();
    } catch {}
    gain?.__xenEQDevice?.dispose();
  });
} /* LRF5: detached candidate graph. The published refs remain the audible owner until
 * the candidate has an actual scheduled source, and a source-buffer onset has been
 * estimated. No extra Master destination edges or permanent audio processors. */
function __xenLRF5MaterialShadow(refs, copy = false) {
  const wrap = (key) => ({ current: copy ? (refs[key]?.current ?? null) : null });
  return {
    ...refs,
    sourceRef: wrap("sourceRef"),
    gainRef: wrap("gainRef"),
    pitchRef: refs.pitchRef ? wrap("pitchRef") : null,
    panRef: refs.panRef ? wrap("panRef") : null
  };
}
/* LRF5.3: compact C1 smoothstep amplitude pair; both curves add to unity.
 * A and B stay on the AudioContext timeline, not the polling / event-loop clock. */
const __xenLRF53CurveUp = Float32Array.from({ length: 33 }, (_, i) => {
  const u = i / 32;
  return u * u * (3 - 2 * u);
});
const __xenLRF53CurveDown = Float32Array.from(__xenLRF53CurveUp, (x) => 1 - x);
function __xenLRF53Fade(param, ctx, at, seconds, level, descending) {
  if (ctx.state !== "running" || !(seconds > 0)) return false;
  const now = ctx.currentTime;
  if (at < now + 0.002) return false;
  const start = descending ? level : 0,
    end = descending ? 0 : level;
  try {
    /* LOOP-EDIT-SMOOTH-01: a fade-IN belongs to a freshly built candidate. Holding its "current" value would hold the GainNode default 1
     (the 0 scheduled a moment ago is not rendered yet): the candidate sounded at full level from its pre-roll until `at` and then
     jumped to 0 = two clicks and a doubled loop at every live bar edit / material handoff. A fade-in holds silence until `at`. */
    if (descending) __f49HoldParam(param, now);
    else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(0, now);
    }
    // Keep the old level until the intended musical instant.
    // AF01: Firefox (Bug 1752775) retains an in-progress value curve even
    // after cancelScheduledValues/cancelAndHoldAtTime. Material handoffs are
    // interruptible: schedule a C1 smoothstep using cancellable short ramps.
    const shape = descending ? __xenLRF53CurveDown : __xenLRF53CurveUp;
    param.setValueAtTime(start, at);
    for (let i = 1; i < shape.length; i++) {
      param.linearRampToValueAtTime(shape[i] * level, at + (seconds * i) / (shape.length - 1));
    }
    param.setValueAtTime(end, at + seconds + 0.0001);
    return true;
  } catch {
    return false;
  }
}
/* LRF5.5: a normal material selection changes on the NEXT schedulable
 * LIVE-ROOM BAR boundary, regardless of the selected material's bar count.
 * Material duration determines its own playback structure, never its handoff
 * deadline. Silence within A or B is intentional composition, not a trigger.
 * A stays audible until the scheduled boundary; B begins at its own bar 1.
 * A boundary that has already entered the 80 ms preparation safety window
 * cannot be reached retroactively: choose the next room bar instead. */
function __xenLRF55NextRoomBar(plan, now, minLeadSec = 0.08) {
  const step = plan?.barDurationSec,
    anchor = plan?.sharedTime?.anchorSec ?? 0;
  if (!Number.isFinite(step) || !(step > 0) || !Number.isFinite(anchor) || !Number.isFinite(now))
    return null;
  const earliest = now + Math.max(0.035, minLeadSec);
  if (typeof __XenLiveTempo !== "undefined" && __XenLiveTempo.mappedFor(plan?.sharedTime?.bpm))
    return __XenLiveTempo.alignBar(earliest, step, plan.sharedTime.bpm); /* LIVE-TEMPO-01 */
  const barIndex = Math.max(1, Math.ceil((earliest - anchor) / step - 1e-10));
  return anchor + barIndex * step;
}
function __xenLRF5MaterialFadeOld(refs, at, seconds) {
  const gain = refs.gainRef.current,
    ctx = gain?.context;
  if (!gain || !ctx || ctx.state !== "running") return null;
  const prior = Math.max(0, Number(refs.__f35639MaterialVolume ?? gain.gain.value) || 0);
  if (!__xenLRF53Fade(gain.gain, ctx, at, seconds, prior, true)) return null;
  return () => {
    if (refs.gainRef.current === gain && ctx.state === "running") {
      __f49HoldParam(gain.gain, ctx.currentTime);
      gain.gain.setTargetAtTime(prior, ctx.currentTime, 0.008);
    }
  };
}
function __xenLRF5MaterialCancelPending(refs) {
  const p = refs.__xenLRF5Pending;
  refs.__xenLRF5Pending = null;
  if (p?.restoreOld) p.restoreOld();
  if (p) {
    p.cancelled = true;
    if (p.timer !== null) clearTimeout(p.timer);
    p.releaseProbe?.();
    if (p.refs) cV(p.refs);
  }
}
function __xenLRF5MaterialStop(refs) {
  if (refs.__xenLRF5DisposeTimer !== undefined) {
    clearTimeout(refs.__xenLRF5DisposeTimer);
    delete refs.__xenLRF5DisposeTimer;
  }
  __xenLRF5MaterialCancelPending(refs);
  cV(refs);
}
/* R1 (MT-CHAIN-01): shared Material lane chain, timing-free.
   source -> [pitch] -> gain -> [pan] -> EQ -> route(output). Order and start values
   are exactly those of the Live Material Track ($fe); Room IV clips reuse it with
   their own EQ key, pan binding and output route. */
function __xenMaterialLaneChain(
  ctx,
  { source, pitchNode = null, gain, panValue = 0, onPan, eqKey, route }
) {
  source.connect(pitchNode ?? gain);
  if (pitchNode) pitchNode.connect(gain);
  const pan =
    typeof __xenCreateBalancePanner === "function"
      ? __xenCreateBalancePanner(ctx, panValue)
      : typeof ctx.createStereoPanner === "function"
        ? ctx.createStereoPanner()
        : null;
  if (pan) {
    if (!pan.input) pan.pan.value = panValue;
    gain.connect(pan.input ?? pan);
    onPan?.(pan);
  }
  const eq = __XenEQ.create(ctx, eqKey);
  (pan?.output ?? pan ?? gain).connect(eq.input);
  gain.__xenEQDevice = eq;
  route(eq.output);
  return { pan, eq, output: eq.output };
}
function __xenBoundAudioBufferCache(
  cache,
  key,
  buffer,
  maxCount = 16,
  maxBytes = 128 * 1024 * 1024
) {
  if (!cache || !buffer) return buffer;
  cache.delete(key);
  cache.set(key, buffer);
  let bytes = 0;
  for (const b of cache.values()) bytes += (b?.length ?? 0) * (b?.numberOfChannels ?? 1) * 4;
  if (cache.size <= maxCount && bytes <= maxBytes) return buffer;
  for (const [oldKey, oldBuf] of cache) {
    if (oldKey === key) continue;
    if (cache.size <= maxCount && bytes <= maxBytes) break;
    cache.delete(oldKey);
    bytes -= (oldBuf?.length ?? 0) * (oldBuf?.numberOfChannels ?? 1) * 4;
  }
  return buffer;
}
/* LOOP-TRIM-LIVE-01: the take's own loop region (the same clamping as zfe) and a whole-bar trim of it. One source bar = the region / its bars,
   so the playback rate of a trimmed loop is exactly the rate of the whole take (a running player can keep it). */
function __xenMaterialNaturalRegion(entry, duration) {
  const dur = Math.max(0.01, Number.isFinite(duration) ? duration : 0.01),
    start = Math.max(0, Math.min(dur - 0.01, entry?.loopStartSec ?? 0)),
    end = Math.max(start + 0.01, Math.min(dur, entry?.loopEndSec ?? dur));
  return { start, end };
}
function __xenMaterialTrimEntry(entry, trim, natural) {
  const bars = Math.max(1, Math.round(Number(entry.bars) || 1)),
    bar = (natural.end - natural.start) / bars;
  return {
    ...entry,
    bars: trim.bars,
    loopStartSec: natural.start - trim.front * bar,
    loopEndSec: natural.end + trim.back * bar
  };
}
/* LOOP-TRIM-LIVE-01: a pure trim of the material that is playing, on the same running phase player: its loop bounds move at the next bar (the
   bar the old handoff would have used, same phase mapping), the playhead goes on. No new graph, no PCM transfer, no crossfade between two players.
   Anything else changed (tempo, time mode, ATT applied, pitch variant, edited PCM, a pending handoff) → false: the regular handoff runs. */
function __xenMaterialLiveCrop({
  ctx: t,
  refs: published,
  entry: n,
  buffer: c,
  natural,
  edit,
  bpm: r,
  timeMode: a,
  syncToBeat: i,
  volume: o
}) {
  const gain = published.gainRef.current,
    rec = gain?.__xenMaterialCrop,
    timeline = gain?.__xenMaterialTimeline ?? published.__xenMaterialTimeline;
  if (
    !rec ||
    !natural ||
    published.__xenLRF5Pending ||
    rec.player.ended ||
    published.sourceRef.current !== rec.player.node ||
    rec.ctx !== t ||
    t.state !== "running" ||
    rec.entryId !== n.id ||
    rec.buffer !== c ||
    rec.bpm !== r ||
    rec.timeMode !== a ||
    rec.syncToBeat !== i ||
    timeline?.entryId !== n.id
  )
    return false;
  const voice = __XenMaterialVoiceMix.get(n.id);
  if (rec.attApplied !== voice.attApplied) return false;
  const d = zfe({
    audioCtx: t,
    entry: n,
    bufferDurationSec: c.duration,
    bpm: r,
    timeMode: a,
    volume: o,
    syncToBeat: i
  });
  if (d.supported === false || Math.abs(d.playbackRate - rec.playbackRate) > 1e-9) return false;
  if (
    Math.abs(d.loopStartSec - rec.loopStartSec) < 1e-9 &&
    Math.abs(d.loopEndSec - rec.loopEndSec) < 1e-9
  )
    return true;
  const barSec = d.barDurationSec,
    scale = tV(a);
  const old = {
    beatsPerBar: (barSec * r) / 60,
    bpm: r,
    origin: d.sharedTime.anchorSec,
    bars: Number(timeline.bars) || Math.max(0.25, timeline.duration / barSec),
    front: timeline.front ?? 0,
    back: timeline.back ?? 0,
    startAt: timeline.startAtSec ?? timeline.originSec,
    offset: timeline.offsetSec ?? 0
  };
  const target = {
    bars: d.interpretedBars,
    front: (edit?.front ?? 0) * scale,
    back: (edit?.back ?? 0) * scale
  };
  const h = __xenRackPhaseHandoff(old, target, t.currentTime + 0.08);
  if (!Number.isFinite(h.at) || !(h.at > t.currentTime + 0.06)) return false;
  const offset = __xenMaterialLoopPhaseSec(d, voice.att, r, h.offset * d.playbackRate);
  if (
    !rec.player.crop(
      {
        loopStartSec: d.loopStartSec,
        loopEndSec: d.loopEndSec,
        naturalStartSec: natural.start,
        naturalEndSec: natural.end
      },
      h.at,
      offset
    )
  )
    return false;
  rec.loopStartSec = d.loopStartSec;
  rec.loopEndSec = d.loopEndSec;
  const originSec = h.at - h.offset,
    next = {
      entryId: n.id,
      ctx: t,
      bpm: r,
      playbackRate: d.playbackRate,
      duration: d.desiredLoopDurationSec,
      originSec,
      bars: d.interpretedBars,
      front: target.front,
      back: target.back,
      startAtSec: h.at,
      offsetSec: h.offset
    };
  gain.__xenMaterialTimeline = next;
  published.__xenMaterialTimeline = next;
  __XenMaterialLivePhase.register(n.id, gain, {
    ctx: t,
    originSec,
    startAtSec: h.at,
    duration: d.desiredLoopDurationSec,
    bars: d.interpretedBars,
    bpm: r
  });
  qfe({
    entry: n,
    loopStart: d.loopStartSec,
    loopEnd: d.loopEndSec,
    playbackRate: d.playbackRate,
    startAt: h.at,
    syncToBeat: d.syncToBeat
  });
  try {
    globalThis.__XenRenderMonitor?.mark("material-live-crop", { id: n.id, at: h.at }, t);
  } catch {}
  (globalThis.__XEN_LOOP_TRIM_LIVE__ ??= []).push({
    id: n.id,
    at: h.at,
    loopStartSec: d.loopStartSec,
    loopEndSec: d.loopEndSec
  });
  return true;
}
function Kfe(e) {
  const { entries: t, currentId: n, currentActive: r, pendingRegisteredId: a } = e;
  if (e.preserveCurrentId && !a) return { patch: null, clearPendingRegisteredId: !1 };
  if (!t.length)
    return n
      ? { patch: { materialLoopId: "", materialLoopActive: !1 }, clearPendingRegisteredId: !0 }
      : { patch: null, clearPendingRegisteredId: !0 };
  if (n && t.some((i) => i.id === n)) return { patch: null, clearPendingRegisteredId: !1 };
  const o = a ? (t.find((i) => i.id === a)?.id ?? "") : "";
  return {
    patch: { materialLoopId: o || t[0].id, materialLoopActive: r || !!o },
    clearPendingRegisteredId: !!o
  };
}
async function $fe(e) {
  const {
      ctx: t,
      entry: original,
      quantizeBpm: r,
      timeMode: a,
      volume: o,
      syncToBeat: i,
      refs: published
    } = e,
    l = published.tokenRef.current;
  let s = published;
  // Defer this voice until the Session-specific edited PCM is ready.
  const restoring = __XenRackLiveBarEdits.pendingFor(original.id);
  if (restoring) {
    await restoring;
    if (published.tokenRef.current !== l || t.state === "closed") return false;
  }
  let edit = __XenRackLiveBarEdits.get(original.id);
  /* LOOP-TRIM-LIVE-01: a pure trim (no added silent bar) plays the ORIGINAL take with narrower loop bounds, like the Wave Editor's Loop Mask:
    no edited PCM, and a running phase player just moves its bounds at the next bar (__xenMaterialLiveCrop). Silent bars still need the edited PCM. */
  const trim = edit && edit.front <= 0 && edit.back <= 0 ? edit : null,
    pcmEdit = trim ? null : edit;
  let n = pcmEdit
    ? { ...original, bars: pcmEdit.bars, loopStartSec: 0, loopEndSec: pcmEdit.duration }
    : original;
  // Prepared PCM is copied to the live AudioContext on the control thread.
  // The durable/original decoded-buffer cache is never replaced by an edit.
  let c = pcmEdit ? __XenRackLiveBarEdits.bufferFor(t, pcmEdit) : s.cacheRef.current.get(n.id);
  if (c && !pcmEdit) {
    s.cacheRef.current.delete(n.id);
    s.cacheRef.current.set(n.id, c);
  }
  if (!c)
    try {
      const blob = __materialAudioBlob(n, "material-decode");
      if (s.tokenRef.current !== l || t.state === "closed") return false;
      c = globalThis.__XenAudioDecode?.decode
        ? await globalThis.__XenAudioDecode.decode(blob, {
            ctx: t,
            name: n.name || "",
            type: blob.type || ""
          })
        : await t.decodeAudioData(await blob.arrayBuffer());
      if (s.tokenRef.current !== l || t.state === "closed") return false;
      (__xenBoundAudioBufferCache(s.cacheRef.current, n.id, c), Hfe(n, c));
    } catch (g) {
      if (s.tokenRef.current !== l || t.state === "closed") return false;
      throw (Ufe(n, g instanceof Error ? g.message : "decode-or-cache-failed"), g);
    }
  if (s.tokenRef.current !== l) return !1;
  // PITCH-HQ-01: a resting pitch plays its pre-rendered loop variant; the lane
  // shifter then only covers the difference (zero at rest = exact bypass).
  const natural = pcmEdit ? null : __xenMaterialNaturalRegion(original, c.duration);
  if (trim) n = __xenMaterialTrimEntry(original, trim, natural);
  const pitchVariant = __XenMaterialPitchVariants.resolve(
    t,
    c,
    n,
    n.id,
    __XenMaterialVoiceMix.get(n.id).pitch
  );
  const pitchBase = pitchVariant ? pitchVariant.cents : 0;
  if (
    !pitchVariant &&
    e.liveBarEdit &&
    !pcmEdit &&
    __xenMaterialLiveCrop({
      ctx: t,
      refs: published,
      entry: n,
      buffer: c,
      natural,
      edit,
      bpm: r,
      timeMode: a,
      syncToBeat: i,
      volume: s.__f35639MaterialVolume ?? o
    })
  )
    return true;
  if (pitchVariant) {
    c = pitchVariant.buffer;
    n = pitchVariant.entry;
  }
  // Load processor only at source activation. The native zero-pitch bypass is exact.
  const pitchReady = await __XenTimeStablePitch.ensure(t);
  if (s.tokenRef.current !== l) return !1;
  const phasePlayer =
    !e.forceNativePhase && pitchReady
      ? await __XenMaterialPhase.create(
          t,
          c,
          () => published.tokenRef.current === l && t.state !== "closed"
        )
      : null;
  if (s.tokenRef.current !== l || t.state === "closed") {
    phasePlayer?.dispose();
    return false;
  }
  const previousTimeline =
    published.gainRef.current?.__xenMaterialTimeline ?? published.__xenMaterialTimeline;
  s = __xenLRF5MaterialShadow(published);
  const d = zfe({
    audioCtx: t,
    entry: n,
    bufferDurationSec: c.duration,
    bpm: r,
    timeMode: a,
    volume: s.__f35639MaterialVolume ?? o,
    syncToBeat: i
  });
  if (d.supported === false) {
    phasePlayer?.dispose();
    Ufe(n, d.unsupportedReason);
    console.warn("[xensonar][fractional-material]", d.unsupportedReason);
    return false;
  }
  const p = phasePlayer?.node ?? t.createBufferSource(),
    f = t.createGain();
  const hasOld = !!published.gainRef.current && published.gainRef.current.context === t;
  // Switch at the next room BAR, not after the previous material's multi-bar
  // cycle. PreviousTimeline is kept solely for same-material phase preservation.
  if (hasOld && d.syncToBeat) {
    const nextBar = __xenLRF55NextRoomBar(d, t.currentTime, 0.08);
    if (nextBar !== null) d.startAtSec = nextBar;
  }
  const currentVoice = __XenMaterialVoiceMix.get(n.id);
  // A change to ATT rephases ONLY this source. Use its original time origin
  // so the 4/5/7-bar timeline stays intact; no new wait for a global bar.
  const preservePhase =
    previousTimeline?.entryId === n.id &&
    previousTimeline?.ctx === t &&
    Math.abs(previousTimeline.playbackRate - d.playbackRate) < 1e-6 &&
    Math.abs(previousTimeline.duration - d.desiredLoopDurationSec) < 1e-6 &&
    previousTimeline.bpm === r;
  const liveOrigin = typeof __XenLoopRec !== "undefined" ? __XenLoopRec.origin(n.id, t) : null;
  if (preservePhase || (liveOrigin !== null && !hasOld))
    d.startAtSec = t.currentTime + (hasOld ? 0.08 : 0.012);
  // The preview's phase mapping now targets the already owned live source.
  // Only a real edit of the same currently sounding material requests this handoff.
  let liveHandoff = null;
  if (e.liveBarEdit && hasOld && previousTimeline?.entryId === n.id) {
    const barSec = d.barDurationSec,
      scale = tV(a);
    const previousBars =
      Number(previousTimeline.bars) || Math.max(0.25, previousTimeline.duration / barSec);
    const old = {
      beatsPerBar: (barSec * r) / 60,
      bpm: r,
      origin: d.sharedTime.anchorSec,
      bars: previousBars,
      front: previousTimeline.front ?? 0,
      back: previousTimeline.back ?? 0,
      startAt: previousTimeline.startAtSec ?? previousTimeline.originSec,
      offset: previousTimeline.offsetSec ?? 0
    };
    const target = {
      bars: d.interpretedBars,
      front: (edit?.front ?? 0) * scale,
      back: (edit?.back ?? 0) * scale
    };
    liveHandoff = __xenRackPhaseHandoff(old, target, t.currentTime + 0.08);
    if (Number.isFinite(liveHandoff.at) && liveHandoff.at > t.currentTime + 0.06)
      d.startAtSec = liveHandoff.at;
    else liveHandoff = null;
  }
  const transportOrigin = liveHandoff
    ? d.startAtSec - liveHandoff.offset
    : preservePhase
      ? previousTimeline.originSec
      : (liveOrigin ?? d.startAtSec);
  const attackPhase = liveHandoff
    ? liveHandoff.offset * d.playbackRate
    : preservePhase || liveOrigin !== null
      ? (d.startAtSec - transportOrigin) * d.playbackRate
      : 0;
  const pitchNode = pitchReady
    ? __XenTimeStablePitch.createMaterial(t, currentVoice.pitch - pitchBase, d.startAtSec)
    : null;
  if (pitchNode) {
    pitchNode.__xenPitchBaseCents = pitchBase;
    __xenBindMaterialPitch(pitchNode, n.id);
  }
  if (
    __XenTimeStablePitch.ensure &&
    typeof globalThis !== "undefined" &&
    globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__
  ) {
    globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__.material[n.id] = {
      state: pitchNode ? "connected" : "dry-fallback",
      pitchCents: currentVoice.pitch - pitchBase,
      renderedCents: pitchBase,
      reason: pitchNode
        ? ""
        : globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__.reason || "worklet node creation failed",
      at: Date.now()
    };
    if (!pitchNode)
      console.warn(
        "[xensonar][material-pitch] DRY FALLBACK, Pitch has no audible effect for material",
        n.id
      );
    else if (typeof pitchNode.addEventListener === "function")
      pitchNode.addEventListener(
        "processorerror",
        () => {
          const item = globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__?.material?.[n.id];
          if (item) {
            item.state = "processor-error";
            item.reason = "AudioWorkletProcessor crashed";
            item.at = Date.now();
          }
          console.error("[xensonar][material-pitch] processorerror for material", n.id);
        },
        { once: true }
      );
  }
  if (s.pitchRef) s.pitchRef.current = pitchNode;
  if (!phasePlayer) {
    p.buffer = globalThis.__xenLoopSeam?.(c, d.loopStartSec, d.loopEndSec) ?? c;
    p.loop = true;
    p.loopStart = d.loopStartSec;
    p.loopEnd = d.loopEndSec;
    p.playbackRate.setValueAtTime(d.playbackRate, d.sharedTime.audioNowSec);
    /* LIVE-TEMPO-01: the native loop glides with the tempo map: the rate follows bpm(t)/its own tempo, which is exponential in time during a glide
    (bpm(t)=f*e^(k(t-t0)/60)), so one exponential ramp per glide segment is exact. Lives as long as the source. */
    const rate0 = d.playbackRate,
      key = r,
      glide = () => {
        const w = __XenLiveTempo.clockWarp(t.sampleRate);
        if (!w || w.key !== key) return;
        const g = w.segs[w.segs.length - 1],
          now = t.currentTime;
        if (!g || g.t1 <= now) return;
        try {
          const at = Math.max(now, g.t0);
          p.playbackRate.cancelScheduledValues(at);
          p.playbackRate.setValueAtTime((rate0 * __XenLiveTempo.bpmAt(at)) / key, at);
          if (g.t1 > at) p.playbackRate.exponentialRampToValueAtTime((rate0 * g.to) / key, g.t1);
        } catch {}
      };
    glide();
    const offTempo = __XenLiveTempo.subscribe(glide);
    p.addEventListener?.("ended", () => offTempo(), { once: true });
  }
  const initialAttack =
    phasePlayer || e.forceNativePhase ? currentVoice.att : currentVoice.attApplied;
  const offset = __xenMaterialLoopPhaseSec(d, initialAttack, r, attackPhase);
  const preflightAt = hasOld ? Math.max(t.currentTime + 0.012, d.startAtSec - 0.25) : d.startAtSec;
  const preflightOffset =
    preflightAt < d.startAtSec
      ? d.loopStartSec +
        ((((offset - d.loopStartSec - (d.startAtSec - preflightAt) * d.playbackRate) %
          d.sourceDurationSec) +
          d.sourceDurationSec) %
          d.sourceDurationSec)
      : offset;
  // Audio clock owns this boundary; a rest at the beginning of B is VALID.
  const xfadeAt = d.startAtSec;
  const releaseProbe = () => {};
  f.__f49StartAt = d.startAtSec;
  f.gain.setValueAtTime(0, d.sharedTime.audioNowSec);
  // First start is a separate case; it MUST accept figures that begin in silence.
  if (!hasOld) {
    f.gain.setValueAtTime(0, xfadeAt);
    f.gain.linearRampToValueAtTime(d.gainValue, xfadeAt + 0.008);
  }
  const voice = __XenMaterialVoiceMix.get(s.__xenMaterialVoiceId);
  const initialMaterialPan =
    s.__xenMaterialPrimary === true ? __XenPan.snapshot().material : voice.pan;
  const {
    pan: localPan,
    eq: eqDevice,
    output: localOutput
  } = __xenMaterialLaneChain(t, {
    source: p,
    pitchNode,
    gain: f,
    panValue: initialMaterialPan,
    onPan: (pan) => {
      s.panRef.current = pan;
      __xenBindMaterialPan(pan, s.__xenMaterialVoiceId, s.__xenMaterialPrimary === true);
    },
    eqKey: __XenEQ.keyFor("material", n.id),
    route: (out) => {
      (out.connect(e.getRhythmBus(t)), e.ensureMyzelPostFxRouter(t));
      const b = e.getForgeSend();
      b && out.connect(b);
    }
  });
  ((s.sourceRef.current = p),
    (s.gainRef.current = f),
    qfe({
      entry: n,
      loopStart: d.loopStartSec,
      loopEnd: d.loopEndSec,
      playbackRate: d.playbackRate,
      startAt: preflightAt,
      syncToBeat: d.syncToBeat
    }),
    Qfe(n, o),
    (p.onended = () => {
      __XenMaterialLivePhase.release(f);
      p.__xenMaterialTransportOff?.();
      p.__xenMaterialTransportOff = null;
      if (pitchNode) {
        pitchNode.__xenMaterialPitchOff?.();
        pitchNode.__xenMaterialPitchOff = null;
      }
      if (s.panRef?.current === localPan) {
        localPan?.__xenMaterialPanOff?.();
        if (localPan) localPan.__xenMaterialPanOff = null;
        s.panRef.current = null;
        if (published.panRef?.current === localPan) published.panRef.current = null;
        try {
          localPan?.disconnect();
        } catch {}
      }
      if (s.sourceRef.current === p) {
        try {
          p.disconnect();
        } catch {}
        s.sourceRef.current = null;
        if (published.sourceRef.current === p) published.sourceRef.current = null;
        sV("material-track-source-ended");
      }
      f.__xenEQDevice?.dispose();
      if (s.gainRef.current === f) {
        try {
          f.disconnect();
        } catch {}
        s.gainRef.current = null;
        if (published.gainRef.current === f) published.gainRef.current = null;
        lV("material-track-gain-ended");
      }
    }));
  if (phasePlayer) {
    p.__xenLRF5PhaseDispose = () => phasePlayer.dispose();
    phasePlayer.onFault = () => {
      if (s.tokenRef.current !== l || s.sourceRef.current !== p) return;
      s.tokenRef.current++;
      qA(s);
      $fe({ ...e, forceNativePhase: true }).catch((error) =>
        console.error("[xensonar][material-phase] fallback", error)
      );
    };
    phasePlayer.start(
      {
        ...d,
        bpm: r,
        startAtSec: preflightAt,
        naturalStartSec: natural && !pitchVariant ? natural.start : undefined,
        naturalEndSec: natural && !pitchVariant ? natural.end : undefined
      },
      preflightOffset,
      initialAttack,
      currentVoice.nudgeMode,
      n.id,
      currentVoice.nudgeFeel
    );
    // LOOP-TRIM-LIVE-01: what a later pure trim may change on this running player without a new one.
    if (!pitchVariant && !pcmEdit)
      f.__xenMaterialCrop = {
        player: phasePlayer,
        ctx: t,
        entryId: n.id,
        buffer: c,
        bpm: r,
        timeMode: a,
        syncToBeat: i,
        attApplied: currentVoice.attApplied,
        playbackRate: d.playbackRate,
        loopStartSec: d.loopStartSec,
        loopEndSec: d.loopEndSec
      };
    p.__xenMaterialTransportOff = __XenMaterialVoiceMix.registerTransport(n.id, phasePlayer);
  } else p.start(preflightAt, preflightOffset);
  // Passive L9-DIAG1 playback witness: report effective playback plan for the
  // recorded Session Take (NOT proof that the user heard the same melody).
  if (n.sessionTake) {
    globalThis.__XenLoopRecWitness?.recordPlayback?.({
      ctx: t,
      source: localOutput,
      id: n.id,
      entryId: n.id,
      recordedBpm: n.bpm ?? n.timing?.bpm ?? null,
      bpm: r,
      materialTimeMode: a,
      playbackRate: d.playbackRate,
      startAtSec: d.startAtSec,
      offsetSec: offset,
      attackPhaseSec: attackPhase,
      phaseEngine: phasePlayer ? "worklet" : "native",
      pitchCents: currentVoice.pitch,
      att: initialAttack,
      nudgeMode: currentVoice.nudgeMode
    });
  }
  const candidateTimeline = {
    entryId: n.id,
    ctx: t,
    bpm: r,
    playbackRate: d.playbackRate,
    duration: d.desiredLoopDurationSec,
    originSec: transportOrigin,
    bars: d.interpretedBars,
    front: (edit?.front ?? 0) * tV(a),
    back: (edit?.back ?? 0) * tV(a),
    startAtSec: liveHandoff
      ? d.startAtSec
      : preservePhase
        ? (previousTimeline.startAtSec ?? previousTimeline.originSec)
        : transportOrigin,
    offsetSec: liveHandoff
      ? liveHandoff.offset
      : preservePhase
        ? (previousTimeline.offsetSec ?? 0)
        : 0
  };
  // The AudioNode outlives React wrappers; it owns its exact musical timeline.
  f.__xenMaterialTimeline = candidateTimeline;
  __XenMaterialLivePhase.register(n.id, f, {
    ctx: t,
    originSec: transportOrigin,
    startAtSec: d.startAtSec,
    duration: d.desiredLoopDurationSec,
    bars: d.interpretedBars,
    bpm: r
  });
  // A newer selection may already have superseded this candidate. Never retire its owner.
  if (published.tokenRef.current !== l || t.state === "closed") {
    releaseProbe();
    cV(s);
    return false;
  }
  __xenLRF5MaterialCancelPending(published);
  const job = {
    refs: s,
    timer: null,
    cancelled: false,
    entryId: n.id,
    restoreOld: null,
    releaseProbe
  };
  published.__xenLRF5Pending = job;
  const promote = () => {
    if (job.cancelled || published.__xenLRF5Pending !== job) return;
    if (published.tokenRef.current !== l || t.state !== "running") {
      __xenLRF5MaterialCancelPending(published);
      return;
    }
    const old = __xenLRF5MaterialShadow(published, true);
    published.sourceRef.current = s.sourceRef.current;
    published.gainRef.current = s.gainRef.current;
    if (published.pitchRef) published.pitchRef.current = s.pitchRef?.current ?? null;
    if (published.panRef) published.panRef.current = s.panRef?.current ?? null;
    published.__xenMaterialTimeline = candidateTimeline;
    published.__xenLRF5ActiveId = n.id;
    __XenMaterialLivePhase.register(n.id, f, {
      ctx: t,
      originSec: transportOrigin,
      startAtSec: d.startAtSec,
      duration: d.desiredLoopDurationSec,
      bars: d.interpretedBars,
      bpm: r
    });
    job.restoreOld = null;
    published.__xenLRF5Pending = null;
    job.releaseProbe();
    // NEVER dispose the old phase worklet while its contribution is still fading.
    if (old.sourceRef.current || old.gainRef.current) cV(old);
  };
  // Commit on the next live-room bar boundary, never on A/B loop length or loudness.
  // Finish the 24 ms crossfade at B's bar 1; the tiny overlap preserves click safety.
  if (!hasOld) {
    job.timer = setTimeout(
      promote,
      Math.max(0, Math.ceil((d.startAtSec + 0.035 - t.currentTime) * 1000))
    );
  } else {
    const fadeStart = d.syncToBeat ? d.startAtSec - 0.024 : d.startAtSec;
    if (!__xenLRF53Fade(f.gain, t, fadeStart, 0.024, d.gainValue, false)) {
      __xenLRF5MaterialCancelPending(published);
      return false;
    }
    job.restoreOld = __xenLRF5MaterialFadeOld(published, fadeStart, 0.024);
    if (!job.restoreOld) {
      __xenLRF5MaterialCancelPending(published);
      return false;
    }
    // The timer only retires A AFTER the audio-timeline transition is complete.
    job.timer = setTimeout(
      promote,
      Math.max(0, Math.ceil((fadeStart + 0.04 - t.currentTime) * 1000))
    );
  }
  return true;
}
function Xfe() {
  const e = P.useRef(new Map()),
    t = P.useRef(null),
    n = P.useRef(null),
    r = P.useRef(0),
    p = P.useRef(null),
    pitch = P.useRef(null);
  return { cacheRef: e, sourceRef: t, gainRef: n, panRef: p, pitchRef: pitch, tokenRef: r };
}
function qA(e) {
  __xenLRF5MaterialStop(e);
}
function Yfe(e) {
  ((e.tokenRef.current += 1),
    qA(e),
    Wfe(e.cacheRef.current, "material-loop-runtime-boundary-cache-cleared"),
    e.cacheRef.current.clear());
} /* Material Pitch P1: each live graph follows its stable material ID directly.
   A knob gesture changes only the processor, never the source/clock/ATT. */
function __xenBindMaterialPitch(node, id, mix = __XenMaterialVoiceMix) {
  node.__xenMaterialPitchOff?.();
  let applied = NaN;
  const apply = () => {
    const cents = mix.get(id).pitch - (node.__xenPitchBaseCents || 0);
    if (cents === applied && node.__xenPitchCents === cents) return;
    __XenTimeStablePitch.tune(node, cents);
    if (node.__xenPitchCents === cents) applied = cents;
    const record = globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__?.material?.[id];
    if (record && record.state === "connected") {
      if (node.__xenPitchCents === cents) {
        record.pitchCents = cents;
        record.commandCount = (record.commandCount || 0) + 1;
      } else {
        record.state = "command-failed";
        record.reason = "pitch message was not accepted";
        console.warn("[xensonar][material-pitch] pitch command failed", id);
      }
    }
  };
  node.__xenMaterialPitchOff = mix.subscribe(apply);
  apply();
}
function __xenMaterialSetVoicePitch(refs, value) {
  const node = refs.pitchRef?.current;
  __XenTimeStablePitch.tune(node, value - (node?.__xenPitchBaseCents || 0));
}
function __xenMaterialSetVoicePan(refs, ctx, value) {
  const node = refs.panRef?.current;
  if (!node || node.context !== ctx || ctx?.state === "closed") return;
  const pan = Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0)),
    now = ctx.currentTime;
  __xenSmoothMixParam(node.pan, pan, ctx);
}
/* N3.5: connect each existing material StereoPanner to its own stable voice ID.
   Direct AudioParam automation does not depend on a deferred React repaint and
   does not restart, merge or re-route one of the three independent sources. */
function __xenBindMaterialPan(node, id, isPrimary = false, mix = __XenMaterialVoiceMix) {
  node.__xenMaterialPanOff?.();
  // Primary Material is controlled by the original menu's Pan owner;
  // auxiliary Material voices use their own existing VoiceMix owners.
  const apply = () =>
    __xenMaterialSetVoicePan(
      { panRef: { current: node } },
      node.context,
      isPrimary ? __XenPan.snapshot().material : mix.get(id).pan
    );
  node.__xenMaterialPanOff = isPrimary ? __XenPan.subscribeLive(apply) : mix.subscribe(apply);
  apply();
}
/* LRF5.2: one published Material Track owner per AudioContext.
   React may remount the primary lane when selection changes. Ownership must
   follow the running source, not the ephemeral component ref. */
const __xenLRF52PrimaryOwners = new WeakMap();
function __xenLRF52AdoptPrimary(ctx, target) {
  const old = __xenLRF52PrimaryOwners.get(ctx);
  if (old && old !== target) {
    if (old.__xenLRF5DisposeTimer !== undefined) {
      clearTimeout(old.__xenLRF5DisposeTimer);
      delete old.__xenLRF5DisposeTimer;
    }
    // The primary's per-render wrappers can point to the EXACT SAME React refs.
    // In that case do not dispose, invalidate or transfer their shared source.
    const shared =
      old.sourceRef.current &&
      old.sourceRef.current === target.sourceRef.current &&
      old.gainRef.current === target.gainRef.current;
    if (shared) {
      __xenLRF52PrimaryOwners.set(ctx, target);
      return;
    }
    old.tokenRef.current += 1;
    __xenLRF5MaterialCancelPending(old);
    // Transfer the ACTIVE audio graph as a single owner. Do not disconnect it.
    if (old.sourceRef.current || old.gainRef.current) {
      if (target.sourceRef.current || target.gainRef.current) cV(target);
      for (const key of ["sourceRef", "gainRef", "pitchRef", "panRef"]) {
        if (old[key] && target[key]) {
          target[key].current = old[key].current;
          old[key].current = null;
        }
      }
      for (const key of ["__xenLRF5ActiveId", "__xenMaterialTimeline"]) {
        target[key] = old[key];
        old[key] = null;
      }
    }
  }
  __xenLRF52PrimaryOwners.set(ctx, target);
}
function Jfe({
  audioCtx: e,
  nexusActive: t,
  materialLoopActive: n,
  selectedLoopMaterial: r,
  quantizeBpm: a,
  materialLoopTimeMode: o,
  materialLoopVolume: i,
  materialLoopSyncToBeat: s,
  refs: l,
  getRhythmBus: c,
  ensureMyzelPostFxRouter: d,
  getForgeSend: p,
  parallelHeadroom: headroom = 1,
  primaryMuted: muted = false,
  voiceMix = null
}) {
  /* LIVE-TEMPO-01: the loop keeps the tempo it started with while a glide runs and when it lands (it glides with the map); a jump restarts it */
  a = __XenLiveTempo.followKey(a);
  // Ordinary mixing controls must not own the loop source or its beat phase.
  // Update synchronously so an asynchronous decoder takes the newest target.
  const voice = __XenMaterialVoiceMix.get(r?.id, voiceMix);
  const editVersion = __XenRackLiveBarEdits.version(r?.id);
  const pitchVersion = __XenMaterialPitchVariants.version(r?.id);
  const value = muted ? 0 : i * headroom;
  l.__xenMaterialPrimary = true;
  l.__xenMaterialVoiceId = r?.id;
  l.__f35639MaterialVolume = value;
  P.useEffect(() => {
    const gain = l.gainRef.current,
      ctx = e;
    if (!gain || !ctx) return;
    __f49MaterialLevel(gain, ctx, value);
  }, [e, value]);
  P.useEffect(() => __xenMaterialSetVoicePan(l, e, __XenPan.snapshot().material), [e, r?.id]);
  P.useEffect(() => {
    if (l.__xenLRF5ActiveId === r?.id) __xenMaterialSetVoicePitch(l, voice.pitch);
  }, [e, r?.id, voice.pitch]);
  P.useEffect(() => {
    const entry = r,
      ctx = e;
    if (l.__xenLRF5DisposeTimer !== undefined) {
      clearTimeout(l.__xenLRF5DisposeTimer);
      delete l.__xenLRF5DisposeTimer;
    }
    if (!ctx || !t || !n || !entry) {
      const owner = ctx ? __xenLRF52PrimaryOwners.get(ctx) : null;
      if (owner && owner !== l) {
        owner.tokenRef.current++;
        qA(owner);
      }
      if (ctx) __xenLRF52PrimaryOwners.delete(ctx);
      qA(l);
      l.__xenMaterialTimeline = null;
      return;
    }
    __xenLRF52AdoptPrimary(ctx, l);
    let stopped = false;
    l.tokenRef.current += 1;
    __xenLRF5MaterialCancelPending(l);
    const token = l.tokenRef.current;
    $fe({
      ctx,
      entry,
      quantizeBpm: a,
      timeMode: o,
      volume: i,
      syncToBeat: s,
      refs: l,
      liveBarEdit: editVersion > 0,
      getRhythmBus: c,
      ensureMyzelPostFxRouter: d,
      getForgeSend: p
    }).catch((error) => {
      if (!stopped && l.tokenRef.current === token) {
        console.error("[xensonar][material-loop]", error); /* keep previous audible owner */
      }
    });
    return () => {
      stopped = true;
      l.tokenRef.current += 1;
      __xenLRF5MaterialCancelPending(l);
      // React executes the next setup after cleanup during a selection switch;
      // unmount/Power OFF without a successor still retires on the next task.
      l.__xenLRF5DisposeTimer = setTimeout(() => {
        delete l.__xenLRF5DisposeTimer;
        qA(l);
      }, 0);
    };
  }, [e, t, n, r, a, o, s, voice.attApplied, editVersion, pitchVersion]);
}
const __XenMaterialStandalonePreview = (() => {
  let active = null,
    generation = 0;
  const listeners = new Set();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  function stop() {
    generation++;
    const old = active;
    active = null;
    if (!old) return;
    try {
      old.audio?.pause();
      if (old.audio) {
        old.audio.onended = null;
        old.audio.onerror = null;
        old.audio.removeAttribute?.("src");
        old.audio.load?.();
      }
    } catch {}
    if (old.url)
      try {
        URL.revokeObjectURL(old.url);
      } catch {}
    emit();
  }
  async function toggleById(id) {
    if (active?.id === id) {
      stop();
      return "stopped";
    }
    stop();
    if (typeof __XenMetaAudition !== "undefined") __XenMetaAudition.stopExternal();
    const ticket = ++generation,
      session = { id, url: null, audio: null };
    active = session;
    emit();
    const current = () => active === session && ticket === generation;
    try {
      await __XenStarterMaterial.ensure({ kind: "material", id });
      if (!current()) return "stopped";
      const blob = bs().entries.find((item) => item.id === id)?.blob;
      if (!blob || typeof blob.size !== "number" || blob.size <= 0) {
        stop();
        return "unavailable";
      }
      const audio = new Audio();
      session.url = URL.createObjectURL(blob);
      session.audio = audio;
      audio.preload = "auto";
      audio.src = session.url;
      audio.loop = false;
      audio.volume = 0.72;
      audio.onended = () => {
        if (current()) stop();
      };
      audio.onerror = () => {
        if (current()) stop();
      };
      await audio.play();
      if (current()) emit();
      return current() ? "playing" : "stopped";
    } catch (error) {
      if (current()) stop();
      throw error;
    }
  }
  return Object.freeze({
    toggleById,
    stop,
    activeId: () => active?.id ?? null,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    canPreview: (id) =>
      !!bs().entries.find((item) => item.id === id)?.blob?.size ||
      __XenStarterMaterial.requested({ kind: "material", id })
  });
})();
