/**
 * Xenharmonic Tuning Spaces & Plomp-Levelt / Sethares Sensory Roughness Kernel
 *
 * Operates strictly in continuous log-frequency space p = log2(f / f0).
 * No 12-EDO assumptions; every tuning is either a period-repeating ratio/cent lattice
 * or the unquantized continuum ('free').
 */

export type TuningId = 'ji7' | 'ji5' | 'edo31' | 'edo19' | 'bp13' | 'edo12' | 'slendro' | 'free';

export interface TuningDefinition {
  readonly id: TuningId;
  readonly name: string;
  readonly shortLabel: string;
  readonly periodRatio: number;
  /** Pitch offsets in log2 units within one period [0, log2(periodRatio)). Empty for 'free'. */
  readonly stepsLog2: readonly number[];
  readonly labels: readonly string[];
}

function edoSteps(divisions: number, periodRatio = 2): { stepsLog2: number[]; labels: string[] } {
  const periodLog2 = Math.log2(periodRatio);
  const stepsLog2: number[] = [];
  const labels: string[] = [];
  for (let i = 0; i < divisions; i++) {
    stepsLog2.push((i / divisions) * periodLog2);
    labels.push(i === 0 ? '1/1' : `${i}\\${divisions}`);
  }
  return { stepsLog2, labels };
}

const JI7_RATIOS: readonly [number, string][] = [
  [1 / 1, '1/1'],
  [9 / 8, '9/8'],
  [7 / 6, '7/6'],
  [5 / 4, '5/4'],
  [4 / 3, '4/3'],
  [7 / 5, '7/5'],
  [3 / 2, '3/2'],
  [8 / 5, '8/5'],
  [5 / 3, '5/3'],
  [7 / 4, '7/4'],
  [15 / 8, '15/8'],
];

const JI5_RATIOS: readonly [number, string][] = [
  [1 / 1, '1/1'],
  [16 / 15, '16/15'],
  [9 / 8, '9/8'],
  [6 / 5, '6/5'],
  [5 / 4, '5/4'],
  [4 / 3, '4/3'],
  [45 / 32, '45/32'],
  [3 / 2, '3/2'],
  [8 / 5, '8/5'],
  [5 / 3, '5/3'],
  [9 / 5, '9/5'],
  [15 / 8, '15/8'],
];

// Javanese Slendro-inspired stretched 5-step pentatonic (pseudo-octave ~2.01)
const SLENDRO_CENTS: readonly [number, string][] = [
  [0, 'I'],
  [238, 'II'],
  [482, 'III'],
  [724, 'V'],
  [968, 'VI'],
];

const edo31 = edoSteps(31, 2);
const edo19 = edoSteps(19, 2);
const edo12 = edoSteps(12, 2);
const bp13 = edoSteps(13, 3);

export const TUNINGS: Readonly<Record<TuningId, TuningDefinition>> = Object.freeze({
  ji7: {
    id: 'ji7',
    name: '7-Limit Just Intonation',
    shortLabel: '7-Limit JI',
    periodRatio: 2,
    stepsLog2: JI7_RATIOS.map(([r]) => Math.log2(r)),
    labels: JI7_RATIOS.map(([, l]) => l),
  },
  ji5: {
    id: 'ji5',
    name: '5-Limit Just Intonation',
    shortLabel: '5-Limit JI',
    periodRatio: 2,
    stepsLog2: JI5_RATIOS.map(([r]) => Math.log2(r)),
    labels: JI5_RATIOS.map(([, l]) => l),
  },
  edo31: {
    id: 'edo31',
    name: '31-EDO Meantone',
    shortLabel: '31-EDO',
    periodRatio: 2,
    stepsLog2: edo31.stepsLog2,
    labels: edo31.labels,
  },
  edo19: {
    id: 'edo19',
    name: '19-EDO Extended',
    shortLabel: '19-EDO',
    periodRatio: 2,
    stepsLog2: edo19.stepsLog2,
    labels: edo19.labels,
  },
  bp13: {
    id: 'bp13',
    name: 'Bohlen–Pierce 13-ED3 (Tritave)',
    shortLabel: 'Bohlen–Pierce',
    periodRatio: 3,
    stepsLog2: bp13.stepsLog2,
    labels: bp13.labels,
  },
  edo12: {
    id: 'edo12',
    name: '12-EDO Standard',
    shortLabel: '12-EDO',
    periodRatio: 2,
    stepsLog2: edo12.stepsLog2,
    labels: edo12.labels,
  },
  slendro: {
    id: 'slendro',
    name: 'Slendro Gamelan Lattice',
    shortLabel: 'Slendro',
    periodRatio: 2.012,
    stepsLog2: SLENDRO_CENTS.map(([c]) => c / 1200),
    labels: SLENDRO_CENTS.map(([, l]) => l),
  },
  free: {
    id: 'free',
    name: 'Free Log-Frequency Continuum',
    shortLabel: 'Kontinuum',
    periodRatio: 2,
    stepsLog2: [],
    labels: [],
  },
});

export const TUNING_LIST: readonly TuningDefinition[] = Object.freeze([
  TUNINGS.ji7,
  TUNINGS.edo31,
  TUNINGS.bp13,
  TUNINGS.edo19,
  TUNINGS.slendro,
  TUNINGS.ji5,
  TUNINGS.edo12,
  TUNINGS.free,
]);

export interface FretLine {
  readonly hz: number;
  readonly normY: number; // 0 = bottom (minHz), 1 = top (maxHz)
  readonly label: string;
  readonly isRoot: boolean;
  readonly degreeIndex: number;
}

export function normYToHz(normY: number, minHz: number, maxHz: number): number {
  const u = Math.max(0, Math.min(1, normY));
  return minHz * Math.pow(maxHz / minHz, u);
}

export function hzToNormY(hz: number, minHz: number, maxHz: number): number {
  if (hz <= 0 || minHz <= 0 || maxHz <= minHz) return 0;
  return Math.max(0, Math.min(1, Math.log(hz / minHz) / Math.log(maxHz / minHz)));
}

/** Enumerates all tuning fret lines inside [minHz, maxHz] anchored at rootHz. */
export function buildTuningFrets(
  tuningId: TuningId,
  rootHz: number,
  minHz: number,
  maxHz: number
): FretLine[] {
  const def = TUNINGS[tuningId] ?? TUNINGS.ji7;
  if (!def.stepsLog2.length) {
    // Reference octaves for free continuum
    const out: FretLine[] = [];
    for (let oct = -3; oct <= 4; oct++) {
      const hz = rootHz * Math.pow(2, oct);
      if (hz >= minHz * 0.999 && hz <= maxHz * 1.001) {
        out.push({
          hz,
          normY: hzToNormY(hz, minHz, maxHz),
          label: oct === 0 ? '1/1' : `2^${oct}`,
          isRoot: oct === 0,
          degreeIndex: 0,
        });
      }
    }
    return out;
  }

  const periodLog2 = Math.log2(def.periodRatio);
  const minLog = Math.log2(minHz / rootHz);
  const maxLog = Math.log2(maxHz / rootHz);
  const pMin = Math.floor(minLog / periodLog2) - 1;
  const pMax = Math.ceil(maxLog / periodLog2) + 1;
  const frets: FretLine[] = [];

  for (let p = pMin; p <= pMax; p++) {
    for (let d = 0; d < def.stepsLog2.length; d++) {
      const logRel = p * periodLog2 + def.stepsLog2[d];
      const hz = rootHz * Math.pow(2, logRel);
      if (hz >= minHz * 0.999 && hz <= maxHz * 1.001) {
        frets.push({
          hz,
          normY: hzToNormY(hz, minHz, maxHz),
          label: d === 0 && p !== 0 ? `${def.periodRatio === 3 ? '3' : '2'}^${p}` : def.labels[d],
          isRoot: d === 0,
          degreeIndex: d,
        });
      }
    }
  }
  frets.sort((a, b) => a.hz - b.hz);
  return frets;
}

/**
 * Magnetic fret snapping: snap = 0 is pure continuous pitch, snap = 1 is crisp fret lock.
 * Between 0 and 1, pulls pitch smoothly toward the nearest lattice degree like a scalloped fingerboard.
 */
export function magnetizePitch(
  rawHz: number,
  frets: readonly FretLine[],
  snapStrength: number
): { hz: number; fret: FretLine | null } {
  if (!frets.length || snapStrength <= 0.001) {
    return { hz: rawHz, fret: null };
  }
  const rawLog = Math.log2(Math.max(10, rawHz));
  let best = frets[0];
  let bestDist = Infinity;
  for (let i = 0; i < frets.length; i++) {
    const dist = Math.abs(Math.log2(frets[i].hz) - rawLog);
    if (dist < bestDist) {
      bestDist = dist;
      best = frets[i];
    }
  }
  const s = Math.max(0, Math.min(1, snapStrength));
  const targetLog = Math.log2(best.hz);
  const pulledLog = rawLog + (targetLog - rawLog) * (s >= 0.95 ? 1 : s * s * (3 - 2 * s));
  return { hz: Math.pow(2, pulledLog), fret: best };
}

/** Glasberg & Moore (1990) Equivalent Rectangular Bandwidth (Hz). */
export function erbBandwidthHz(freqHz: number): number {
  return 24.7 * (4.37 * (Math.max(20, freqHz) / 1000) + 1);
}

/**
 * Plomp-Levelt / Sethares sensory roughness kernel for two partials (f1, f2).
 * Returns roughness in [0, 1], peaking near ~0.25 * critical bandwidth (~25-90 Hz beating)
 * and decaying smoothly toward 0 for unison (df -> 0) and wide intervals (df > 1.2 CB).
 */
export function setharesPairRoughness(f1: number, f2: number): number {
  const fMin = Math.min(f1, f2);
  const fMax = Math.max(f1, f2);
  const df = fMax - fMin;
  if (df <= 0.25 || fMin < 20) return 0;
  // Sethares (1993) parameterization calibrated to Plomp-Levelt curves
  const s = 0.24 / (0.0207 * fMin + 18.96);
  const x = s * df;
  const r = Math.exp(-3.5 * x) - Math.exp(-5.75 * x);
  // Peak of exp(-3.5x)-exp(-5.75x) is ~0.181 at x ~ 0.22; normalize to [0, 1]
  return Math.max(0, Math.min(1, r / 0.1815));
}

/**
 * Consonance / mode-locking affinity between two partials (f1, f2).
 * High near exact small-integer ratios / unisons (harmonic coincidence),
 * negative when sitting directly inside the Plomp-Levelt roughness peak!
 * This signed interaction lets consonant modes stabilize each other while
 * dissonant pairs push the Hopf field into audible roughness/beating modulation.
 */
export function signedPsychoacousticAffinity(f1: number, f2: number): {
  roughness: number;
  lockAffinity: number;
} {
  const fMin = Math.min(f1, f2);
  const fMax = Math.max(f1, f2);
  if (fMin < 20) return { roughness: 0, lockAffinity: 0 };
  const roughness = setharesPairRoughness(fMin, fMax);
  // Mode-locking window: within ~0.04 ERB of unison or octave/fifth/tritave coincidence
  const ratio = fMax / fMin;
  const targets = [1, 2, 1.5, 3, 4 / 3, 5 / 4, 7 / 4];
  let lock = 0;
  for (let i = 0; i < targets.length; i++) {
    const cents = Math.abs(1200 * Math.log2(ratio / targets[i]));
    if (cents < 28) {
      const w = Math.exp(-0.5 * (cents / 10) ** 2) / (1 + i * 0.25);
      if (w > lock) lock = w;
    }
  }
  return { roughness, lockAffinity: lock };
}

/** Computes a Sethares roughness landscape curve over normY in [0..1] against active sounding pitches. */
export function computeRoughnessCurve(
  activeHz: readonly { hz: number; weight: number }[],
  minHz: number,
  maxHz: number,
  stiffness: number,
  points = 96
): Float32Array {
  const curve = new Float32Array(points);
  if (!activeHz.length) return curve;
  const harmonics = [1, 2, 3, 4, 5];
  const B = stiffness * 0.025;
  for (let i = 0; i < points; i++) {
    const candHz = normYToHz(i / Math.max(1, points - 1), minHz, maxHz);
    let totalR = 0;
    let totalW = 0;
    for (let a = 0; a < activeHz.length; a++) {
      const ref = activeHz[a];
      if (ref.weight < 0.02) continue;
      for (let m = 0; m < harmonics.length; m++) {
        const mh = harmonics[m];
        const fCand = candHz * mh * Math.sqrt((1 + B * mh * mh) / (1 + B));
        const aCand = 1 / Math.sqrt(mh);
        for (let n = 0; n < harmonics.length; n++) {
          const nh = harmonics[n];
          const fRef = ref.hz * nh * Math.sqrt((1 + B * nh * nh) / (1 + B));
          const aRef = 1 / Math.sqrt(nh);
          const pairW = ref.weight * Math.min(aCand, aRef);
          totalR += pairW * setharesPairRoughness(fCand, fRef);
          totalW += pairW;
        }
      }
    }
    curve[i] = totalW > 1e-6 ? Math.min(1, (totalR / totalW) * 4.2) : 0;
  }
  return curve;
}
