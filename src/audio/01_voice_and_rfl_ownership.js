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
  return globalThis.__XenIDB.open(e.dbName, e.version ?? 1, {
    idb: Qhe() ? indexedDB : null,
    onUpgrade: (db) => {
      e.upgrade?.(db);
      if (!db.objectStoreNames.contains(e.storeName))
        db.createObjectStore(e.storeName, { keyPath: e.keyPath ?? "id" });
    },
    unavailableMessage: "IndexedDB not available",
    openErrorMessage: e.openErrorMessage ?? "Failed to open IndexedDB",
    blockedMessage: "Persistent storage is blocked by another open version.",
    blockedErrorName: "BlockedError"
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
