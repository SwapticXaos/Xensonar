/* Pure procedural pattern generators and microtonal ratio snapping for Live Room
 * PsyBass and Rhythm Forge bars (src/runtime/instrument/12_rhythm_and_bass_editor.js).
 * Zero DOM, zero WebAudio, zero Canvas2D, zero `any`. */

import type {
  ForgeBassStep,
  ForgeDrumStep,
  ForgeFlavor,
  ForgePatternRequest,
  ForgeRhythmPattern,
  GrooveDescriptors,
  PsyBassPattern,
  PsyBassStep
} from './rhythmScheduler';

export type PsyBassStyle =
  | 'classicOffbeat'
  | 'rolling'
  | 'gallop'
  | 'tripletGhost'
  | 'darkForest';

export interface PsyBassBarRequest {
  barIndex: number;
  seed: number;
  stepCount: number;
  rootHz: number;
  baseSwing: number;
  density: number;
  styleMorph: number;
  descriptors: GrooveDescriptors;
  pitchMode?: string;
  tuningId?: string;
}

const PSY_STYLES: readonly PsyBassStyle[] = [
  'classicOffbeat',
  'rolling',
  'gallop',
  'tripletGhost',
  'darkForest'
];

const FORGE_BAR_STEPS = 16;

const FORGE_RATIO_PALETTES: Readonly<Record<'grounded' | 'bright' | 'dark' | 'unstable', readonly number[]>> = {
  grounded: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2],
  bright: [1, 10 / 9, 5 / 4, 3 / 2, 5 / 3],
  dark: [1, 16 / 15, 6 / 5, 4 / 3, 8 / 5],
  unstable: [1, 7 / 6, 11 / 8, 3 / 2, 7 / 4]
};

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Deterministic Mulberry32 PRNG producing floats in [0, 1). */
export function createMulberry32Rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 1831565813) | 0;
    let n = state;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Compute frequency ratio for a PsyBass step.
 * Keeps legacy 12-EDO ratios unless `pitchMode === 'follow-grid'` and a valid
 * microtonal tuning step table + period in cents are provided, in which case it
 * snaps to the nearest native tuning degree across adjacent periods.
 */
export function computePsyRatioFromSemitones(
  semitone: number,
  octave: number,
  pitchMode: string = 'classic-semitone',
  gridSteps?: readonly number[] | null,
  periodCents?: number | null
): number {
  const target = Number(semitone) + Number(octave) * 12;
  const legacy = Math.pow(2, target / 12);
  if (
    pitchMode !== 'follow-grid' ||
    !Array.isArray(gridSteps) ||
    gridSteps.length === 0 ||
    typeof periodCents !== 'number' ||
    !Number.isFinite(periodCents) ||
    periodCents <= 0
  ) {
    return legacy;
  }

  const targetCents = target * 100;
  const home = Math.floor(targetCents / periodCents);
  let best = targetCents;
  let distance = Infinity;
  for (let octaveShift = home - 1; octaveShift <= home + 1; octaveShift++) {
    for (const stepCents of gridSteps) {
      if (!Number.isFinite(stepCents)) continue;
      const candidate = octaveShift * periodCents + stepCents;
      const delta = Math.abs(candidate - targetCents);
      if (delta < distance) {
        best = candidate;
        distance = delta;
      }
    }
  }
  return Math.pow(2, best / 1200);
}

function createEmptyPsyStep(patch?: Partial<PsyBassStep>): PsyBassStep {
  return {
    active: false,
    semitone: 0,
    octave: -2,
    accent: 0.74,
    length: 0.56,
    ...patch
  };
}

function psyAnchorIndices(stepCount: number): readonly number[] {
  return stepCount === 32 ? [2, 6, 10, 14, 18, 22, 26, 30] : [2, 6, 10, 14];
}

function setPsyStep(
  steps: PsyBassStep[],
  index: number,
  semitone: number,
  accent: number,
  length: number,
  extra?: Partial<PsyBassStep>
): void {
  steps[index] = createEmptyPsyStep({
    active: true,
    semitone,
    accent,
    length,
    ...extra
  });
}

/** Choose a PsyBass groove style from field descriptors, style morph amount, and PRNG. */
export function selectPsyBassStyle(
  descriptors: GrooveDescriptors,
  styleMorph: number,
  rng: () => number
): PsyBassStyle {
  const morph = clamp01(styleMorph);
  if (morph < 0.14) return 'classicOffbeat';
  if (descriptors.fracture > 0.68 && descriptors.turbulence > 0.58) {
    return rng() > 0.4 ? 'gallop' : 'darkForest';
  }
  if (descriptors.orbitality > 0.6 && descriptors.recurrence < 0.55) {
    return 'tripletGhost';
  }
  if (descriptors.cohesion > 0.62 && descriptors.pressure > 0.55) {
    return 'rolling';
  }
  if (morph > 0.82) {
    return PSY_STYLES[Math.floor(rng() * PSY_STYLES.length)] ?? 'classicOffbeat';
  }
  if (morph > 0.55) {
    return rng() > 0.5 ? 'rolling' : 'gallop';
  }
  return 'classicOffbeat';
}

function buildClassicOffbeatSteps(
  stepCount: number,
  density: number,
  rng: () => number
): PsyBassStep[] {
  const steps = Array.from({ length: stepCount }, () => createEmptyPsyStep());
  psyAnchorIndices(stepCount).forEach((pos, idx) => {
    const semi = idx % 4 === 3 && density > 0.7 && rng() > 0.55 ? 7 : 0;
    setPsyStep(steps, pos, semi, idx === 0 ? 1 : 0.8, lerp(0.5, 0.66, density));
  });
  if (density > 0.72) {
    setPsyStep(steps, stepCount - 1, 0, 0.4, 0.18, { ghost: true });
  }
  return steps;
}

/** Generate base PsyBass step sequence for a given style and step count (16 or 32). */
export function buildPsyBassSteps(
  style: PsyBassStyle,
  stepCount: number,
  density: number,
  rng: () => number
): PsyBassStep[] {
  if (style === 'classicOffbeat') {
    return buildClassicOffbeatSteps(stepCount, density, rng);
  }
  if (style === 'rolling') {
    const steps = buildClassicOffbeatSteps(stepCount, density, rng);
    const positions = stepCount === 32 ? [3, 7, 11, 15, 19, 23, 27, 31] : [3, 7, 11, 15];
    positions.forEach((pos, idx) => {
      if (rng() < lerp(0.42, 0.78, density)) {
        const semi = idx % 3 === 2 && rng() > 0.62 ? 12 : 0;
        setPsyStep(steps, pos, semi, 0.42 + density * 0.15, 0.22 + density * 0.1, {
          ghost: true,
          glideToNext: rng() > 0.84
        });
      }
    });
    return steps;
  }
  if (style === 'gallop') {
    const steps = Array.from({ length: stepCount }, () => createEmptyPsyStep());
    const mainPos = stepCount === 32 ? [2, 5, 10, 13, 18, 21, 26, 29] : [2, 5, 10, 13];
    mainPos.forEach((pos, idx) => {
      setPsyStep(
        steps,
        pos,
        idx % 2 === 0 ? 0 : 7,
        idx % 2 === 0 ? 1 : 0.62,
        0.42 + density * 0.12,
        { glideToNext: idx % 2 === 1 && rng() > 0.45 }
      );
    });
    const ghostPos = stepCount === 32 ? [7, 15, 23, 31] : [7, 15];
    ghostPos.forEach((pos) => {
      if (rng() < 0.5 + density * 0.25) {
        setPsyStep(steps, pos, -5, 0.36, 0.18, { ghost: true });
      }
    });
    return steps;
  }
  if (style === 'tripletGhost') {
    const steps = buildClassicOffbeatSteps(stepCount, density, rng);
    const ghostPos = stepCount === 32 ? [5, 13, 21, 29] : [5, 13];
    ghostPos.forEach((pos) => {
      setPsyStep(steps, pos, 0, 0.34 + density * 0.15, 0.16, { ghost: true });
    });
    const tailPos = stepCount === 32 ? [14, 30] : [14];
    tailPos.forEach((pos) => {
      const target = steps[pos];
      if (target) target.glideToNext = true;
      if (pos + 1 < stepCount && rng() > 0.42) {
        setPsyStep(steps, pos + 1, 12, 0.52, 0.22, { ghost: true });
      }
    });
    return steps;
  }

  // darkForest
  const steps = Array.from({ length: stepCount }, () => createEmptyPsyStep());
  const darkIntervals = [0, -1, -5, 0, 7] as const;
  psyAnchorIndices(stepCount).forEach((pos, idx) => {
    const semi = darkIntervals[idx % darkIntervals.length] ?? 0;
    setPsyStep(steps, pos, semi, idx === 0 ? 1 : 0.72, 0.46 + density * 0.08, {
      glideToNext: idx % 2 === 0 && rng() > 0.52
    });
  });
  const subPos = stepCount === 32 ? [9, 25] : [9];
  subPos.forEach((pos) => {
    if (rng() < 0.66) {
      setPsyStep(steps, pos, -12, 0.34, 0.16, { ghost: true });
    }
  });
  return steps;
}

/** Mutate active PsyBass steps in place according to fracture and turbulence descriptors. */
export function mutatePsyBassStepsInPlace(
  steps: PsyBassStep[],
  descriptors: GrooveDescriptors,
  rng: () => number
): void {
  const chance = clamp01(descriptors.fracture * 0.28 + descriptors.turbulence * 0.16);
  const intervals = [0, 7, 12, -5, 3] as const;
  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    if (step && step.active && rng() < chance) {
      step.semitone = intervals[Math.floor(rng() * intervals.length)] ?? 0;
      step.accent = clamp01(step.accent + 0.08);
    }
  }
}

/** Generate one complete PsyBass bar pattern with optional microtonal grid snapping. */
export function generatePsyBassBar(
  req: PsyBassBarRequest,
  gridSteps?: readonly number[] | null,
  periodCents?: number | null
): PsyBassPattern {
  const rng = createMulberry32Rng(req.seed ^ (req.barIndex * 2246822519));
  const style = selectPsyBassStyle(req.descriptors, req.styleMorph, rng);
  const density = clamp01(
    req.density * 0.7 + req.descriptors.pressure * 0.18 + req.descriptors.cohesion * 0.12
  );
  const steps = buildPsyBassSteps(style, req.stepCount, density, rng);
  mutatePsyBassStepsInPlace(steps, req.descriptors, rng);
  const swing = clamp01(
    req.baseSwing + req.descriptors.orbitality * 0.05 - req.descriptors.fracture * 0.02
  );
  const pitchMode = req.pitchMode === 'follow-grid' ? 'follow-grid' : 'classic-semitone';
  const tuningId = req.tuningId || '12edo';

  for (const step of steps) {
    if (step.active) {
      step.pitchRatio = computePsyRatioFromSemitones(
        step.semitone,
        step.octave,
        pitchMode,
        gridSteps,
        periodCents
      );
    }
  }

  return {
    barIndex: req.barIndex,
    style,
    steps,
    stepCount: req.stepCount,
    rootHz: req.rootHz,
    swing,
    pitchMode,
    tuningId
  };
}

/** Select the harmonic ratio palette for Rhythm Forge bass lines. */
export function selectForgeRatioPalette(
  descriptors: GrooveDescriptors,
  flavor: ForgeFlavor | string
): readonly number[] {
  if (flavor === 'fractured' || descriptors.fracture > 0.62 || descriptors.turbulence > 0.7) {
    return FORGE_RATIO_PALETTES.unstable;
  }
  if (flavor === 'braided' || (descriptors.crystallization > 0.58 && descriptors.cohesion > 0.54)) {
    return FORGE_RATIO_PALETTES.bright;
  }
  if (descriptors.pressure > 0.55 && descriptors.crystallization < 0.35) {
    return FORGE_RATIO_PALETTES.dark;
  }
  return FORGE_RATIO_PALETTES.grounded;
}

/** Probabilistically drop, humanize, or ghost-fill 16-step Rhythm Forge drum patterns. */
export function mutateForgeDrumSteps(
  steps: readonly ForgeDrumStep[],
  rng: () => number,
  amount: number
): ForgeDrumStep[] {
  return steps.map((step, idx) => {
    if (step.active) {
      if (rng() < amount * 0.12) {
        return { active: false, accent: 0 };
      }
      return {
        active: true,
        accent: clamp01((step.accent ?? 0.6) + (rng() - 0.5) * amount * 0.35)
      };
    }
    if (rng() < amount * 0.16 && idx % 2 === 1) {
      return { active: true, accent: 0.22 + amount * 0.18 };
    }
    return { active: false, accent: step.accent ?? 0 };
  });
}

/** Build the base 16-step Rhythm Forge kick pattern. */
export function buildForgeKickSteps(
  descriptors: GrooveDescriptors,
  flavor: ForgeFlavor | string
): ForgeDrumStep[] {
  const drive = descriptors.pressure > 0.55 || descriptors.turbulence > 0.62 || flavor === 'braided';
  const broken = descriptors.fracture > 0.52 || flavor === 'fractured';
  return Array.from({ length: FORGE_BAR_STEPS }, (_, idx) => ({
    active:
      idx === 0 ||
      idx === 8 ||
      (drive && (idx === 4 || idx === 12)) ||
      (broken && (idx === 10 || idx === 14)),
    accent: idx === 0 ? 1 : idx === 8 ? 0.9 : 0.6
  }));
}

/** Build the base 16-step Rhythm Forge snare pattern. */
export function buildForgeSnareSteps(
  descriptors: GrooveDescriptors,
  flavor: ForgeFlavor | string
): ForgeDrumStep[] {
  const ghosts =
    descriptors.turbulence * 0.6 + descriptors.fracture * 0.5 + (flavor === 'fractured' ? 0.12 : 0);
  return Array.from({ length: FORGE_BAR_STEPS }, (_, idx) => ({
    active: idx === 4 || idx === 12 || (ghosts > 0.45 && (idx === 7 || idx === 15)),
    accent: idx === 4 || idx === 12 ? 1 : 0.42 + ghosts * 0.3
  }));
}

/** Build the base 16-step Rhythm Forge hi-hat pattern. */
export function buildForgeHatSteps(
  descriptors: GrooveDescriptors,
  flavor: ForgeFlavor | string
): ForgeDrumStep[] {
  const energy = clamp01(
    0.35 +
      descriptors.pressure * 0.35 +
      descriptors.orbitality * 0.2 +
      descriptors.turbulence * 0.2 +
      (flavor === 'braided' ? 0.12 : 0)
  );
  return Array.from({ length: FORGE_BAR_STEPS }, (_, idx) => ({
    active:
      idx % 2 === 0 ||
      energy > 0.58 ||
      (energy > 0.42 && idx % 4 === 3) ||
      (flavor === 'fractured' && idx % 4 === 1),
    accent: idx % 4 === 0 ? 0.72 : idx % 2 === 0 ? 0.52 : 0.34 + energy * 0.18
  }));
}

/** Build the 16-step Rhythm Forge bass pattern with ties, glides, and syncopated fills. */
export function buildForgeBassSteps(
  descriptors: GrooveDescriptors,
  rng: () => number,
  flavor: ForgeFlavor | string
): ForgeBassStep[] {
  const palette = selectForgeRatioPalette(descriptors, flavor);
  const density = clamp01(
    0.24 +
      descriptors.cohesion * 0.32 +
      descriptors.pressure * 0.26 +
      descriptors.crystallization * 0.18 +
      (flavor === 'rooted' ? 0.08 : 0)
  );
  const chaos = clamp01(
    descriptors.fracture * 0.42 +
      descriptors.turbulence * 0.34 +
      (1 - descriptors.recurrence) * 0.18 +
      (flavor === 'fractured' ? 0.18 : 0)
  );

  const steps: ForgeBassStep[] = Array.from({ length: FORGE_BAR_STEPS }, () => ({
    active: false,
    ratio: 1,
    octave: -1,
    accent: 0.6
  }));

  const anchors = flavor === 'braided' ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 3, 6, 8, 10, 12, 14];
  anchors.forEach((pos, idx) => {
    const threshold = idx === 0 ? 1 : density - (pos % 4 === 2 ? 0.08 : 0);
    if (rng() <= threshold) {
      const ratioIdx = Math.min(palette.length - 1, Math.floor(rng() * palette.length));
      const octave = descriptors.pressure > 0.58 && pos % 8 === 0 ? -2 : -1;
      steps[pos] = {
        active: true,
        ratio: palette[ratioIdx] ?? 1,
        octave,
        accent: pos === 0 || pos === 8 ? 1 : 0.58 + descriptors.pressure * 0.22,
        glideToNext: (descriptors.orbitality > 0.6 || flavor === 'braided') && rng() > 0.58
      };
    }
  });

  for (let pos = 0; pos < FORGE_BAR_STEPS - 1; pos += 1) {
    const current = steps[pos];
    const next = steps[pos + 1];
    if (!current || !current.active || !next) continue;
    if (
      pos % 2 === 0 &&
      rng() < 0.14 + descriptors.cohesion * 0.4 + (flavor === 'rooted' ? 0.06 : 0) &&
      !next.active
    ) {
      current.tie = true;
      if (rng() < chaos * 0.7) {
        steps[pos + 1] = {
          active: true,
          ratio: current.ratio,
          octave: current.octave,
          accent: 0.34
        };
      }
    }
  }

  if (chaos > 0.42) {
    for (const pos of [5, 7, 11, 15]) {
      const existing = steps[pos];
      if (existing && !existing.active && rng() < chaos * 0.52) {
        const ratioIdx = Math.floor(rng() * palette.length);
        steps[pos] = {
          active: true,
          ratio: palette[ratioIdx] ?? 1,
          octave: -1,
          accent: 0.38 + descriptors.fracture * 0.26
        };
      }
    }
  }

  if (!steps.some((step) => step.active)) {
    steps[0] = { active: true, ratio: 1, octave: -1, accent: 1 };
    steps[8] = {
      active: true,
      ratio: palette[Math.min(1, palette.length - 1)] ?? 1,
      octave: -1,
      accent: 0.9
    };
  }

  return steps;
}

/** Generate one full Rhythm Forge bar (drums, bass, swing, noteLength). */
export function generateForgeRhythmBar(req: ForgePatternRequest): ForgeRhythmPattern {
  const { barIndex, descriptors, flavor } = req;
  const rng = createMulberry32Rng(req.seed ^ (barIndex * 2654435761));
  const kick = mutateForgeDrumSteps(
    buildForgeKickSteps(descriptors, flavor),
    rng,
    descriptors.turbulence * 0.4 + descriptors.fracture * 0.3
  );
  const snare = mutateForgeDrumSteps(
    buildForgeSnareSteps(descriptors, flavor),
    rng,
    descriptors.fracture * 0.45
  );
  const hat = mutateForgeDrumSteps(
    buildForgeHatSteps(descriptors, flavor),
    rng,
    descriptors.turbulence * 0.5 + descriptors.orbitality * 0.24
  );
  const bass = buildForgeBassSteps(descriptors, rng, flavor);
  const swing = clamp01(
    req.baseSwing +
      descriptors.orbitality * 0.08 -
      descriptors.fracture * 0.03 +
      (flavor === 'braided' ? 0.04 : 0)
  );
  const noteLength = clamp01(
    0.44 + descriptors.cohesion * 0.18 - descriptors.turbulence * 0.12 + descriptors.recurrence * 0.08
  );

  return {
    barIndex,
    bass,
    kick,
    snare,
    hat,
    swing,
    noteLength,
    rootHz: req.rootHz
  };
}
