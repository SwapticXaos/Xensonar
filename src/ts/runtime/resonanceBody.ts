/* TS-MOD-32: the resonance body.
   Short sounds (wave starters, particles) and the drone share one idea: something excites a body, and the body answers in a few
   modes. This module holds the exciter profiles and derives the drone body from the mycelium network's state:
     snapshot + gate + controls -> field (what moves) -> timbre (what it is made of) -> body (filters, modes, gains).

   Originals (origin/reference/ts-400.2): src/features/resonance/modField.ts, timbreModel.ts, modalBody.ts, room3TimbreTypes.ts
   Production source: `__wave39MakeBodyProfile`, `kH`, `PH`, `Vpe` (src/audio/01_voice_and_rfl_ownership.js), `RH`, `Hpe`, `En`
   (src/rhythm/02c_room_persistence_and_stage_shell.js), `dH`, `uH` (src/rhythm/02b_room_shell_and_playfield_handlers.js).
   Zone: WARM (the drone derives its body when an input changed; no DOM, no timers, no audio nodes). */

import { clampNum, lerpNum } from '../core/numeric';

/* ============================================================================
 * 1. Exciter profiles
 * ========================================================================== */

export interface ExciterVoice {
  type: OscillatorType;
  ratio: number;
  gain: number;
  detuneCents?: number;
  delay?: number;
}

export interface ExciterProfile {
  id: string;
  duration: number;
  attack: number;
  q: number;
  highpassHz: number;
  lowpassHz: number;
  noiseGain: number;
  bodyGain: number;
  voices: ExciterVoice[];
}

/** [waveform, ratio to the played note, gain, extras]. `brighter` is added to the ratio at full brightness. */
type VoiceRow = [
  type: OscillatorType,
  ratio: number,
  gain: number,
  extras?: { detuneCents?: number; delay?: number; brighter?: number },
];

function voiceFrom([type, ratio, gain, extras]: VoiceRow, brightness: number): ExciterVoice {
  const { brighter = 0, ...rest } = extras ?? {};
  return { type, ratio: ratio + brightness * brighter, gain, ...rest };
}

function wave(id: string, body: Omit<ExciterProfile, 'id' | 'noiseGain' | 'voices'> & { noiseGain?: number }, voices: VoiceRow[]): ExciterProfile {
  return { id, noiseGain: 0, ...body, voices: voices.map((row) => voiceFrom(row, 0)) };
}

const WAVE_EXCITERS: Record<string, ExciterProfile> = {
  bell_tone: wave('wave-bell',
    { duration: 0.34, attack: 0.004, q: 5.2, highpassHz: 180, lowpassHz: 5200, bodyGain: 0.9 },
    [['sine', 1, 0.78], ['triangle', 2.02, 0.34, { delay: 0.012 }]]),
  deep_sub: wave('wave-sub',
    { duration: 0.42, attack: 0.01, q: 2.2, highpassHz: 40, lowpassHz: 1200, bodyGain: 1.18 },
    [['sine', 0.5, 1], ['triangle', 0.74, 0.34, { delay: 0.018 }]]),
  vibrato_glass: wave('wave-vibrato-glass',
    { duration: 0.3, attack: 0.006, q: 4.8, highpassHz: 220, lowpassHz: 5600, noiseGain: 0.04, bodyGain: 0.92 },
    [['triangle', 1, 0.7], ['sine', 2.01, 0.28, { detuneCents: 8, delay: 0.015 }]]),
  tape_halo: wave('wave-tape',
    { duration: 0.4, attack: 0.01, q: 3.1, highpassHz: 90, lowpassHz: 2600, noiseGain: 0.08, bodyGain: 0.94 },
    [['triangle', 1, 0.72], ['sine', 1.5, 0.24, { delay: 0.03 }]]),
  membrane_thump: wave('wave-thump',
    { duration: 0.18, attack: 0.002, q: 1.9, highpassHz: 35, lowpassHz: 900, noiseGain: 0.03, bodyGain: 1.22 },
    [['triangle', 0.5, 1], ['sine', 1, 0.32]]),
  reed_sigh: wave('wave-reed',
    { duration: 0.26, attack: 0.004, q: 3.9, highpassHz: 140, lowpassHz: 2200, noiseGain: 0.11, bodyGain: 1.04 },
    [['square', 1, 0.6], ['triangle', 1.48, 0.24, { delay: 0.015 }]]),
  spark_chime: wave('wave-spark',
    { duration: 0.16, attack: 0.002, q: 6.2, highpassHz: 280, lowpassHz: 6400, noiseGain: 0.06, bodyGain: 0.82 },
    [['sine', 1, 0.64], ['triangle', 2.48, 0.2], ['sine', 3.72, 0.14, { delay: 0.01 }]]),
  kalimba_tine: wave('wave-kalimba-tine',
    { duration: 0.22, attack: 0.002, q: 4.6, highpassHz: 180, lowpassHz: 3600, noiseGain: 0.02, bodyGain: 0.9 },
    [['triangle', 1, 0.72], ['sine', 2.02, 0.2, { delay: 0.012 }]]),
  gong_wash: wave('wave-gong-wash',
    { duration: 0.62, attack: 0.01, q: 3.4, highpassHz: 90, lowpassHz: 3200, noiseGain: 0.08, bodyGain: 1.02 },
    [['sine', 1, 0.66], ['triangle', 1.5, 0.22, { delay: 0.02 }], ['sine', 2.48, 0.14, { delay: 0.06 }]]),
  chime_spray: wave('wave-chime-spray',
    { duration: 0.2, attack: 0.002, q: 6.6, highpassHz: 300, lowpassHz: 6600, noiseGain: 0.05, bodyGain: 0.8 },
    [['sine', 1, 0.58], ['triangle', 2.62, 0.18], ['sine', 3.94, 0.12, { delay: 0.008 }]]),
  dust_pulse: wave('wave-dust-pulse',
    { duration: 0.14, attack: 0.0015, q: 5, highpassHz: 260, lowpassHz: 5200, noiseGain: 0.1, bodyGain: 0.78 },
    [['triangle', 1, 0.46], ['sine', 2.2, 0.14, { delay: 0.004 }], ['sine', 3.36, 0.08, { delay: 0.012 }]]),
  bowed_glass: wave('wave-bowed-glass',
    { duration: 0.44, attack: 0.014, q: 4.6, highpassHz: 160, lowpassHz: 4200, noiseGain: 0.1, bodyGain: 0.96 },
    [['triangle', 1, 0.68], ['sine', 2.01, 0.24, { delay: 0.04 }]]),
  clean_pluck: wave('wave-clean-pluck',
    { duration: 0.14, attack: 0.002, q: 2.8, highpassHz: 120, lowpassHz: 1800, bodyGain: 0.94 },
    [['sawtooth', 1, 0.7]]),
  soft_pluck: wave('wave-soft-pluck',
    { duration: 0.18, attack: 0.003, q: 2.6, highpassHz: 90, lowpassHz: 1600, bodyGain: 1.02 },
    [['triangle', 1, 0.66]]),
  glass_ping: wave('wave-glass',
    { duration: 0.22, attack: 0.003, q: 4.8, highpassHz: 180, lowpassHz: 5000, bodyGain: 0.88 },
    [['triangle', 1, 0.74], ['sine', 2.02, 0.24, { delay: 0.012 }]]),
};

/** Body profile of a wave-starter preset. The profiles are shared: do not change them. */
export function waveExciterProfile(preset: string): ExciterProfile {
  return Object.prototype.hasOwnProperty.call(WAVE_EXCITERS, preset) ? WAVE_EXCITERS[preset] : WAVE_EXCITERS.glass_ping;
}

export interface GradientAxes {
  brightness: number;
  attackHardness: number;
}

/** Every number is [base, change]. Hard attacks shorten the sound and the onset and sharpen the filter; brightness opens it. */
interface ParticleBody {
  /** [base, longer when bright, shorter when hard] */
  duration: [number, number, number];
  /** [hardest, added when soft] */
  attack: [number, number];
  q: [number, number];
  highpass: [number, number];
  lowpass: [number, number];
  noise?: [number, number];
  bodyGain: number;
}

const particle = (id: string, body: ParticleBody, voices: VoiceRow[]) => ({ id, body, voices });

const PARTICLE_EXCITERS: Record<string, ReturnType<typeof particle>> = {
  marimba: particle('particle-marimba',
    { duration: [0.17, 0.06, 0.03], attack: [0.0015, 0.0012], q: [2.4, 1.8], highpass: [110, 60], lowpass: [2100, 1500], noise: [0.01, 0.03], bodyGain: 1.04 },
    [['sine', 1, 0.8], ['sine', 3.2, 0.18, { brighter: 0.6 }]]),
  fm_bell: particle('particle-fm-bell',
    { duration: [0.32, 0.1, 0.04], attack: [0.0018, 0.0018], q: [4.2, 2.2], highpass: [170, 80], lowpass: [4200, 1000], bodyGain: 0.88 },
    [['sine', 1, 0.72], ['triangle', 1.38, 0.34, { brighter: 0.12 }], ['triangle', 2.28, 0.14, { brighter: 0.55 }]]),
  steel_pan: particle('particle-pan',
    { duration: [0.25, 0.08, 0.04], attack: [0.0024, 0.0024], q: [3.8, 1.3], highpass: [140, 50], lowpass: [3400, 1200], bodyGain: 0.96 },
    [['sine', 1, 0.78], ['sine', 1.08, 0.28, { delay: 0.02, brighter: 0.12 }]]),
  crystal_bowl: particle('particle-bowl',
    { duration: [0.5, 0.24, 0.08], attack: [0.006, 0.006], q: [5, 1.2], highpass: [70, 40], lowpass: [1500, 420], bodyGain: 0.86 },
    [['sine', 1, 0.76], ['sine', 1.01, 0.22, { delay: 0.08, brighter: 0.02 }]]),
  velvet_bloom: particle('particle-velvet',
    { duration: [0.42, 0.16, 0.08], attack: [0.007, 0.007], q: [2.8, 1.2], highpass: [80, 40], lowpass: [2100, 900], noise: [0.02, 0.03], bodyGain: 0.92 },
    [['triangle', 1, 0.7], ['sine', 1.46, 0.24, { delay: 0.04, brighter: 0.12 }]]),
  shimmer_pad: particle('particle-shimmer',
    { duration: [0.46, 0.2, 0.08], attack: [0.006, 0.006], q: [4.1, 1.3], highpass: [110, 50], lowpass: [3200, 1200], noise: [0.03, 0.03], bodyGain: 0.86 },
    [['sine', 1, 0.68], ['triangle', 1.96, 0.24, { delay: 0.06, brighter: 0.14 }], ['sine', 2.96, 0.12, { delay: 0.11, brighter: 0.16 }]]),
  dust_chime: particle('particle-dust-chime',
    { duration: [0.14, 0.09, 0.03], attack: [0.0012, 0.0012], q: [5.6, 1.8], highpass: [260, 120], lowpass: [5000, 1800], noise: [0.08, 0.06], bodyGain: 0.76 },
    [['sine', 1, 0.56], ['triangle', 2.56, 0.16, { brighter: 0.42 }], ['sine', 3.84, 0.08, { delay: 0.008, brighter: 0.56 }]]),
  rubber_click: particle('particle-rubber',
    { duration: [0.08, 0.025, 0.02], attack: [0.001, 0.0009], q: [1.6, 1.2], highpass: [60, 30], lowpass: [1200, 600], noise: [0.02, 0.03], bodyGain: 1.18 },
    [['triangle', 0.84, 0.9, { brighter: 0.12 }]]),
  reed_pop: particle('particle-reed-pop',
    { duration: [0.11, 0.05, 0.03], attack: [0.0012, 0.0012], q: [3.4, 1.8], highpass: [140, 50], lowpass: [1800, 900], noise: [0.06, 0.05], bodyGain: 1.04 },
    [['square', 1, 0.66], ['triangle', 1.46, 0.18, { delay: 0.01, brighter: 0.16 }]]),
  granular_spark: particle('particle-granular',
    { duration: [0.12, 0.06, 0.03], attack: [0.001, 0.001], q: [4.9, 1.9], highpass: [220, 120], lowpass: [3800, 1400], noise: [0.08, 0.08], bodyGain: 0.82 },
    [['triangle', 1, 0.5], ['sine', 2.12, 0.14, { delay: 0.004, brighter: 0.26 }], ['sine', 3.2, 0.1, { delay: 0.012, brighter: 0.32 }]]),
  kalimba: particle('particle-kalimba',
    { duration: [0.18, 0.08, 0.04], attack: [0.0014, 0.0012], q: [3.8, 1.4], highpass: [140, 50], lowpass: [2600, 1200], bodyGain: 0.96 },
    [['triangle', 1, 0.74], ['sine', 2.04, 0.16, { delay: 0.012, brighter: 0.18 }]]),
  gong: particle('particle-gong',
    { duration: [0.56, 0.24, 0.08], attack: [0.004, 0.003], q: [3.2, 1.2], highpass: [80, 30], lowpass: [2200, 900], noise: [0.04, 0.04], bodyGain: 1 },
    [['sine', 1, 0.62], ['triangle', 1.5, 0.22, { delay: 0.02 }], ['sine', 2.46, 0.12, { delay: 0.06, brighter: 0.2 }]]),
  chime: particle('particle-chime',
    { duration: [0.22, 0.1, 0.04], attack: [0.0014, 0.0012], q: [5.4, 1.6], highpass: [220, 80], lowpass: [4600, 1600], bodyGain: 0.82 },
    [['sine', 1, 0.58], ['triangle', 2.5, 0.16, { brighter: 0.22 }], ['sine', 3.78, 0.1, { delay: 0.008, brighter: 0.28 }]]),
  tine: particle('particle-tine',
    { duration: [0.14, 0.06, 0.03], attack: [0.001, 0.001], q: [4.2, 1.6], highpass: [180, 60], lowpass: [3200, 1100], bodyGain: 0.9 },
    [['triangle', 1, 0.68], ['sine', 2.08, 0.14, { delay: 0.005, brighter: 0.16 }]]),
  reed_tap: particle('particle-reed-tap',
    { duration: [0.095, 0.04, 0.025], attack: [0.001, 0.001], q: [3.2, 1.4], highpass: [120, 40], lowpass: [1700, 700], noise: [0.05, 0.04], bodyGain: 1 },
    [['square', 1, 0.6], ['triangle', 1.42, 0.16, { delay: 0.008, brighter: 0.14 }]]),
  blip: particle('particle-blip',
    { duration: [0.07, 0.025, 0.018], attack: [0.0009, 0.0008], q: [4.8, 1.7], highpass: [260, 90], lowpass: [4200, 1400], bodyGain: 0.74 },
    [['sine', 1, 0.5], ['triangle', 2.22, 0.12, { brighter: 0.2 }]]),
  shimmer: particle('particle-shimmer-alt',
    { duration: [0.34, 0.16, 0.06], attack: [0.003, 0.003], q: [5, 1.3], highpass: [180, 70], lowpass: [5200, 1300], noise: [0.04, 0.03], bodyGain: 0.8 },
    [['sine', 1, 0.6], ['triangle', 2.02, 0.18, { delay: 0.04, brighter: 0.12 }], ['sine', 3.04, 0.1, { delay: 0.09, brighter: 0.16 }]]),
  dust: particle('particle-dust-alt',
    { duration: [0.1, 0.05, 0.025], attack: [0.001, 0.001], q: [5.2, 1.7], highpass: [300, 120], lowpass: [5400, 1200], noise: [0.12, 0.08], bodyGain: 0.68 },
    [['sine', 1, 0.42], ['triangle', 2.8, 0.1, { delay: 0.006, brighter: 0.32 }]]),
  pizzicato: particle('particle-pizz',
    { duration: [0.1, 0.04, 0.025], attack: [0.0012, 0.001], q: [2.6, 1.8], highpass: [120, 40], lowpass: [1500, 700], bodyGain: 1.02 },
    [['triangle', 1, 0.74]]),
  woodblock: particle('particle-wood',
    { duration: [0.065, 0.025, 0.015], attack: [0.0008, 0.0006], q: [2.8, 1.4], highpass: [120, 40], lowpass: [1200, 700], bodyGain: 1.14 },
    [['triangle', 1, 0.8]]),
  soft_pluck: particle('particle-soft',
    { duration: [0.16, 0.06, 0.04], attack: [0.0016, 0.0014], q: [2.2, 1.8], highpass: [90, 40], lowpass: [1500, 850], bodyGain: 0.98 },
    [['triangle', 1, 0.72]]),
  glass_ping: particle('particle-glass',
    { duration: [0.2, 0.1, 0.04], attack: [0.0015, 0.0015], q: [4.1, 1.9], highpass: [170, 60], lowpass: [3400, 1800], bodyGain: 0.88 },
    [['triangle', 1, 0.74], ['sine', 1.92, 0.24, { delay: 0.02, brighter: 0.2 }]]),
};

/** Body profile of a particle preset at a place on its brightness/hardness gradient. */
export function particleExciterProfile(preset: string, axes: GradientAxes): ExciterProfile {
  const known = Object.prototype.hasOwnProperty.call(PARTICLE_EXCITERS, preset);
  const { id, body, voices } = PARTICLE_EXCITERS[known ? preset : 'glass_ping'];
  const brightness = clampNum(axes.brightness, 0, 1);
  const hardness = clampNum(axes.attackHardness, 0, 1);
  const [noise, noiseWhenHard] = body.noise ?? [0, 0];
  return {
    id,
    duration: body.duration[0] + brightness * body.duration[1] - hardness * body.duration[2],
    attack: body.attack[0] + (1 - hardness) * body.attack[1],
    q: body.q[0] + hardness * body.q[1],
    highpassHz: body.highpass[0] + hardness * body.highpass[1],
    lowpassHz: body.lowpass[0] + brightness * body.lowpass[1],
    noiseGain: noise + hardness * noiseWhenHard,
    bodyGain: body.bodyGain,
    voices: voices.map((row) => voiceFrom(row, brightness)),
  };
}

/* ============================================================================
 * 2. Drone body
 * ========================================================================== */

/** The part of the mycelium snapshot that shapes the body. Missing values are neutral. */
export interface NetworkSnapshot {
  constellationTension?: number | null;
  tensionField?: number | null;
  constellationFlux?: number | null;
  constellationBrightness?: number | null;
  constellationCentroidX?: number | null;
  constellationCentroidY?: number | null;
  constellationRatios?: readonly number[] | null;
  coherence?: number | null;
  myceliumBallSpeed?: number | null;
  layoutSpread?: number | null;
  nearestNodeEnergy?: number | null;
}

export interface BodyControls {
  coupling: number;
  material: number;
  air: number;
  roughness: number;
  resonance: number;
}

export const DEFAULT_BODY_CONTROLS: BodyControls = { coupling: 0.72, material: 0.58, air: 0.34, roughness: 0.42, resonance: 0.64 };

export interface PartialGroups {
  fundamental: number;
  formant: number;
  shimmer: number;
  roughness: number;
}

export type ModField = ReturnType<typeof deriveModField>;
export type BodyTimbre = ReturnType<typeof deriveBodyTimbre>;
export type ModalBody = ReturnType<typeof deriveModalBody>;

const unit = (value: number): number => clampNum(value, 0, 1);
const tensionOf = (snapshot: NetworkSnapshot): number => unit(snapshot.constellationTension ?? snapshot.tensionField ?? 0);
const fluxOf = (snapshot: NetworkSnapshot): number => unit(snapshot.constellationFlux ?? 0);
const brightnessOf = (snapshot: NetworkSnapshot): number => unit(snapshot.constellationBrightness ?? 0.5);
const coherenceOf = (snapshot: NetworkSnapshot): number => unit(snapshot.coherence ?? 0);

export function deriveModField(snapshot: NetworkSnapshot, gate: number, controls: BodyControls) {
  const open = unit(gate);
  const flux = fluxOf(snapshot);
  const tension = tensionOf(snapshot);
  const brightness = brightnessOf(snapshot);
  const coherence = coherenceOf(snapshot);
  const motion = unit((snapshot.myceliumBallSpeed ?? 0) / 12);
  const density = unit((1 - (snapshot.layoutSpread ?? 0)) * 0.62 + (snapshot.nearestNodeEnergy ?? 0) * 0.38);
  const offCenterX = Math.abs(unit(snapshot.constellationCentroidX ?? 0.5) - 0.5);
  const offCenterY = Math.abs(unit(snapshot.constellationCentroidY ?? 0.5) - 0.5);
  const asymmetry = unit(offCenterX * 1.45 + offCenterY * 0.8);
  const roughness = unit(
    controls.roughness * 0.55 + tension * 0.3 + flux * 0.22 + (1 - coherence) * 0.16 + asymmetry * 0.12
  );
  const air = unit(controls.air * 0.58 + brightness * 0.26 + flux * 0.16 + (1 - density) * 0.12);
  return {
    gateGlobal: unit(open * (0.72 + controls.coupling * 0.28) + flux * 0.14),
    gateBody: unit(open * 0.58 + flux * 0.32 + tension * 0.18),
    gateShimmer: unit(open * 0.34 + brightness * 0.38 + air * 0.22),
    motion,
    coherence,
    tension,
    brightness,
    density,
    asymmetry,
    drift: unit(motion * (1 - coherence * 0.42) + flux * 0.25),
    roughness,
    air,
  };
}

const MATERIALS: readonly [below: number, label: string][] = [
  [0.22, 'Membrane'],
  [0.42, 'Wood'],
  [0.62, 'Tube'],
  [0.8, 'Metal'],
];

export function materialLabel(material: number, tension: number, brightness: number): string {
  const value = unit(material * 0.54 + brightness * 0.26 + tension * 0.2);
  return MATERIALS.find(([below]) => value < below)?.[1] ?? 'Glass';
}

export function deriveBodyTimbre(snapshot: NetworkSnapshot, field: ModField, controls: BodyControls) {
  const tension = tensionOf(snapshot);
  const flux = fluxOf(snapshot);
  const brightness = brightnessOf(snapshot);
  const coherence = coherenceOf(snapshot);
  const material = unit(controls.material);
  const resonance = unit(controls.resonance);
  const { density, roughness, air } = field;

  const exciterHardness = unit(0.16 + tension * 0.24 + flux * 0.32 + material * 0.18 + roughness * 0.12);
  const inharmonicity = clampNum(0.02 + tension * 0.22 + roughness * 0.28 + material * 0.16, 0, 0.74);
  const resonanceFocus = unit(resonance * 0.58 + brightness * 0.18 + density * 0.14 + coherence * 0.1);
  const partialGroups: PartialGroups = {
    fundamental: clampNum(0.52 + density * 0.24 + coherence * 0.14 - air * 0.12, 0.25, 1.2),
    formant: clampNum(0.42 + resonanceFocus * 0.42 + brightness * 0.14, 0.18, 1.15),
    shimmer: clampNum(0.2 + brightness * 0.46 + air * 0.3 + flux * 0.1, 0.1, 1.25),
    roughness: clampNum(0.1 + roughness * 0.58 + inharmonicity * 0.24, 0.06, 1.2),
  };
  return {
    materialLabel: materialLabel(material, tension, brightness),
    exciterHardness,
    exciterNoise: unit(0.08 + air * 0.5 + flux * 0.18 + (1 - density) * 0.1),
    damping: clampNum(lerpNum(0.22, 0.88, 1 - resonance * 0.74 - brightness * 0.1 + density * 0.08), 0.12, 0.96),
    inharmonicity,
    air,
    saturationPre: clampNum(0.06 + exciterHardness * 0.32 + roughness * 0.24, 0.04, 0.82),
    saturationPost: clampNum(0.04 + material * 0.2 + brightness * 0.16 + roughness * 0.18, 0.03, 0.76),
    driftCoherence: clampNum(1 - (field.drift * 0.52 + (1 - coherence) * 0.34 + inharmonicity * 0.18), 0.08, 1),
    bodyMix: unit(controls.coupling * 0.54 + resonance * 0.22 + flux * 0.14 + tension * 0.1),
    resonanceFocus,
    partialGroups,
  };
}

/** How a drone preset bends the neutral body: multipliers per mode and per stage. */
interface BodyVoicing {
  modeRatioMul: readonly [number, number, number, number];
  modeGainMul: readonly [number, number, number, number];
  qMul: number;
  exciterMul: number;
  noiseMul: number;
  pulseMul: number;
  highpassMul: number;
  lowpassMul: number;
  preDriveMul: number;
  postDriveMul: number;
  masterMul: number;
  groupBias: Partial<PartialGroups>;
}

const NEUTRAL_VOICING: BodyVoicing = {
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
  groupBias: {},
};

const DRONE_VOICINGS: Record<string, BodyVoicing> = {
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
  },
};

/** Octave shifts until the frequency lies in the range; unusable values start at the lower edge. */
function foldIntoRange(hz: number, min: number, max: number): number {
  let folded = Number.isFinite(hz) && hz > 0 ? hz : min;
  while (folded < min) folded *= 2;
  while (folded > max) folded /= 2;
  return clampNum(folded, min, max);
}

const DEFAULT_RATIOS = [1.18, 1.46, 1.94];
const MODE_LEVELS = [1.1, 0.92, 0.72, 0.52];
const MODE_STRETCH = [0, 0.18, 0.3, 0.46];

export function deriveModalBody(snapshot: NetworkSnapshot, rootHz: number, timbre: BodyTimbre, field: ModField, preset = 'warm_pad') {
  const voicing = DRONE_VOICINGS[preset] ?? NEUTRAL_VOICING;
  const tension = tensionOf(snapshot);
  const flux = fluxOf(snapshot);
  const brightness = brightnessOf(snapshot);
  const drift = unit(field.drift);
  const centroidX = unit(snapshot.constellationCentroidX ?? 0.5);

  const given = snapshot.constellationRatios?.length ? snapshot.constellationRatios : DEFAULT_RATIOS;
  const ratios = [1, given[0], given[1] ?? 1.18 + 0.46, given[2] ?? 1.18 + 2 * 0.46];
  const inharmonicity = timbre.inharmonicity * 0.16 + tension * 0.08;
  const baseQ = 1.8 + timbre.resonanceFocus * 4.6 + (1 - timbre.damping) * 2.4;
  const baseGain = 0.008 + timbre.bodyMix * 0.02 + flux * 0.014;
  const modes = ratios.map((ratio, mode) => ({
    freq: foldIntoRange(
      rootHz * (ratio * (1 + inharmonicity * MODE_STRETCH[mode]) * voicing.modeRatioMul[mode]) * (1 + (centroidX - 0.5) * 0.035 * mode),
      90,
      5400
    ),
    q: clampNum((baseQ + mode * (0.8 + brightness * 0.35) - drift * mode * 0.6) * voicing.qMul, 1.2, 18),
    gain: clampNum(
      baseGain * MODE_LEVELS[mode] * (0.72 + brightness * 0.34 + tension * 0.28) * voicing.modeGainMul[mode],
      0.001,
      0.09
    ),
  }));

  const group = (name: keyof PartialGroups, min: number, max: number) =>
    clampNum(timbre.partialGroups[name] * (voicing.groupBias[name] ?? 1), min, max);
  return {
    exciterGain: clampNum(
      (0.001 + field.gateBody * 0.018 + flux * 0.012 + timbre.exciterHardness * 0.008) * voicing.exciterMul,
      0.001,
      0.09
    ),
    noiseGain: clampNum((0.0005 + timbre.exciterNoise * 0.02 + field.air * 0.008) * voicing.noiseMul, 0.0005, 0.065),
    pulseFrequency: foldIntoRange(rootHz * (1.2 + timbre.exciterHardness * 1.8 + brightness * 0.6) * voicing.pulseMul, 40, 2200),
    highpassHz: clampNum((80 + timbre.exciterHardness * 260 + brightness * 160) * voicing.highpassMul, 40, 1800),
    lowpassHz: clampNum((1400 + brightness * 2600 + timbre.air * 1100 - timbre.damping * 520) * voicing.lowpassMul, 700, 7800),
    preDriveAmount: clampNum(
      timbre.saturationPre * (0.75 + flux * 0.45 + field.roughness * 0.2) * voicing.preDriveMul,
      0.02,
      1
    ),
    postDriveAmount: clampNum(
      timbre.saturationPost * (0.72 + brightness * 0.32 + tension * 0.28) * voicing.postDriveMul,
      0.02,
      1
    ),
    masterGain: clampNum((0.0001 + timbre.bodyMix * 0.08 + flux * 0.025 + brightness * 0.012) * voicing.masterMul, 0.0001, 0.2),
    modes,
    partialGroups: {
      fundamental: group('fundamental', 0.18, 1.4),
      formant: group('formant', 0.14, 1.35),
      shimmer: group('shimmer', 0.08, 1.4),
      roughness: group('roughness', 0.05, 1.35),
    },
  };
}

/** Gain of a just-intonation partial, named "Root" or by its ratio ("3/2"), from the group its ratio belongs to. */
export function partialGainFor(label: string, groups: PartialGroups): number {
  if (label === 'Root') return groups.fundamental;
  const [, over, under] = label.match(/(\d+)\/(\d+)/) ?? [];
  const ratio = Number(over) / Number(under);
  if (!Number.isFinite(ratio) || ratio <= 0) return 1;
  if (ratio <= 1.6) return groups.fundamental;
  if (ratio <= 2.4) return groups.formant;
  return ratio <= 4.2 ? groups.shimmer : groups.roughness;
}
