/* Pure Psy Lab parameter mapping, resonator selection, factory patch specs,
 * store/patch sanitization & metronome accent math.
 * Extracted from src/post-oct/034-xen-room-psylab.js.
 * Zero DOM, zero WebAudio, zero `any`. */

export type PsyParamCurve = 'lin' | 'exp' | 'cube';

export type PsyParamDef = readonly [
  index: number,
  key: string,
  label: string,
  min: number,
  max: number,
  def: number,
  curve: PsyParamCurve,
  unit: string,
  group: string,
];

export interface PsyParamRanges {
  readonly lo: number[];
  readonly hi: number[];
  readonly def: number[];
}

export interface PsyPatchRecord {
  id: string;
  name: string;
  params: number[];
  grid?: string;
  scale?: string;
  root?: number;
}

export interface PsyMetroConfig {
  readonly bpm: number;
  readonly beats: number;
  readonly vol: number;
}

export interface PsyStoreRecord {
  readonly working: PsyPatchRecord;
  readonly user: PsyPatchRecord[];
  readonly hold: boolean;
  readonly snap: boolean;
  readonly bounceSec: number;
  readonly orient: 'piano' | 'live';
  readonly flip: boolean;
  readonly mirror: boolean;
  readonly large: boolean;
  readonly log: boolean;
  readonly edges: boolean;
  readonly oct: number;
  readonly metro: PsyMetroConfig;
  readonly collapsed: Record<string, true>;
}

export const PSY_METRO_DEFAULT: PsyMetroConfig = Object.freeze({
  bpm: 108,
  beats: 4,
  vol: 0.5,
});

function clamp(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

export function buildPsyParamRanges(
  params: readonly PsyParamDef[],
  count = 56,
): PsyParamRanges {
  const lo = new Array<number>(count).fill(0);
  const hi = new Array<number>(count).fill(1);
  const def = new Array<number>(count).fill(0);
  for (let i = 0; i < params.length; i += 1) {
    const p = params[i];
    lo[p[0]] = p[3];
    hi[p[0]] = p[4];
    def[p[0]] = p[5];
  }
  return { lo, hi, def };
}

export function psyParamToUnit(param: PsyParamDef, value: number): number {
  const lo = param[3];
  const hi = param[4];
  const curve = param[6];
  const v = clamp(value, lo, hi);
  if (curve === 'exp') return Math.log(v / lo) / Math.log(hi / lo);
  if (curve === 'cube') {
    const m = Math.max(Math.abs(lo), Math.abs(hi));
    return 0.5 + 0.5 * Math.cbrt(v / m);
  }
  return (v - lo) / (hi - lo);
}

export function psyParamFromUnit(param: PsyParamDef, unit: number): number {
  const lo = param[3];
  const hi = param[4];
  const curve = param[6];
  const t = clamp(unit, 0, 1);
  if (curve === 'exp') return lo * Math.pow(hi / lo, t);
  if (curve === 'cube') {
    const m = Math.max(Math.abs(lo), Math.abs(hi));
    const x = 2 * t - 1;
    return clamp(m * x * x * x, lo, hi);
  }
  return lo + (hi - lo) * t;
}

export function formatPsyParamValue(param: PsyParamDef, value: number): string {
  const unit = param[7];
  const abs = Math.abs(value);
  const formatted =
    abs >= 1000
      ? value.toFixed(0)
      : abs >= 100
        ? value.toFixed(1)
        : abs >= 10
          ? value.toFixed(2)
          : value.toFixed(3);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function sanitizePsyParams(
  params: readonly PsyParamDef[],
  defaultValues: readonly number[],
  input: unknown,
): number[] {
  const out = defaultValues.slice();
  if (Array.isArray(input)) {
    for (let i = 0; i < params.length; i += 1) {
      const p = params[i];
      const v = Number(input[p[0]]);
      if (Number.isFinite(v)) out[p[0]] = clamp(v, p[3], p[4]);
    }
  }
  out[37] = 0;
  return out;
}

export function pickPsyGridResonators(
  notes: readonly number[],
  oct: number,
): number[] {
  if (!notes.length) return [220];
  const out: number[] = [];
  const step = Math.max(1, Math.floor(notes.length / 8));
  const octScale = Math.pow(2, oct);
  for (let i = notes.length - 1; i >= 0 && out.length < 8; i -= step) {
    out.push(notes[i] * octScale);
  }
  return out;
}

type FactoryPatchTuple = readonly [
  name: string,
  grid: string,
  overrides: Readonly<Record<string, number>>,
];

const FACTORY_SPECS: readonly FactoryPatchTuple[] = [
  ['Liquid Bell', 'ji', { ratioB: 3.5, ratioC: 7.07, fmAB: 2.2, fmBC: 0.7, fmCA: 0.1, opMix: 0.05, fold: 0.05, attack: 0.004, release: 2.6, delayTime: 0.33, delayFb: 0.5, delayMix: 0.32, loopShift: 0.4, detune: 6, cPan: 0.35 }],
  ['Escher Staircase', '12edo', { shepMix: 1, shepRate: 0.12, shepInterval: 2, ratioB: 1.5, ratioC: 2, fmAB: 0.5, fmBC: 0.3, fmCA: 0.2, fold: 0.1, attack: 0.4, release: 3, delayTime: 0.5, delayFb: 0.4, delayMix: 0.25, cutoff: 6000, detune: 12 }],
  ['Barber Spiral', '12edo', { ratioB: 1, ratioC: 2, fmAB: 0.6, fmBC: 0.2, fmCA: 0, fold: 0.12, attack: 0.01, release: 0.9, delayTime: 0.27, delayFb: 0.86, delayMix: 0.5, loopShift: 7, spread: 0.8, cutoff: 5200, reso: 0.2 }],
  ['Chaos Insect', '22edo', { ratioB: 2.76, ratioC: 0.51, fmAB: 4.5, fmBC: 3.2, fmCA: 2.4, selfFb: 0.6, fold: 0.35, crush: 0.25, attack: 0.003, release: 0.35, chaosRate: 6, cFm: 0.8, cPan: 0.9, cFold: 0.5, delayTime: 0.11, delayFb: 0.6, delayMix: 0.25, loopShift: -14 }],
  ['Crystal Cave', 'ji', { ratioB: 2, ratioC: 5, fmAB: 0.9, fmBC: 0.4, fold: 0.05, attack: 0.002, release: 0.25, resMix: 0.6, resQ: 320, delayTime: 0.62, delayFb: 0.55, delayMix: 0.35, loopShift: 0.25, cutoff: 9000 }],
  ['Deep Fold Drone', 'ji', { ratioB: 0.5, ratioC: 1.5, fmAB: 0.8, fmBC: 0.5, fmCA: 0.4, fold: 0.7, opMix: 0.25, attack: 1.6, release: 6, cutoff: 1400, reso: 0.35, chaosRate: 0.12, cFold: 0.7, cCut: 0.6, cPan: 0.5, delayTime: 0.9, delayFb: 0.6, delayMix: 0.3, loopShift: -0.3, detune: 18, drive: 0.4 }],
  ['Tritave Ghost', 'bp', { shepMix: 0.8, shepRate: -0.07, shepInterval: 3, ratioB: 3, ratioC: 1.6667, fmAB: 1.1, fmBC: 0.6, fmCA: 0.5, fold: 0.2, attack: 0.25, release: 4, shiftHz: 5, shiftMix: 0.35, delayTime: 0.74, delayFb: 0.7, delayMix: 0.4, loopShift: 2.2, cShift: 0.4, chaosRate: 0.25 }],
  ['Alien Choir', 'ji', { ratioB: 1.005, ratioC: 2.99, fmAB: 1.6, fmBC: 0.9, fmCA: 0.7, opMix: 0.4, fold: 0.25, morph: 0.45, cutoff: 1800, reso: 0.55, shiftHz: 11, shiftMix: 0.5, detune: 28, attack: 0.3, release: 2.2, cCut: 0.5, cShift: 0.6, chaosRate: 0.8, delayTime: 0.42, delayFb: 0.5, delayMix: 0.3, loopShift: -3 }],
  ['Velvet Choir', 'ji', {
    ratioB: 1.004, ratioC: 2, fmAB: 0.35, fmBC: 0.15, fmCA: 0.05, opMix: 0.12, detune: 22, waveMorph: 0.48, subMix: 0.28, formantMix: 0.78, vowel: 0.42, cutoff: 4800,
    keyTrack: 0.4, attack: 0.55, release: 3.4, chaosRate: 0.22, cCut: 0.35, cPan: 0.45, delayTime: 0.48, delayFb: 0.52, delayMix: 0.28, echoDamp: 0.55, spaceMix: 0.6, macroCut: 0.65,
  }],
  ['Glass Kalimba', 'ji', {
    ratioB: 2.756, ratioC: 5.4, fmAB: 2.1, fmBC: 0.6, fmCA: 0.05, opMix: 0.08, detune: 4, ringMix: 0.24, noiseMix: 0.32, noiseTone: 0.72, noiseBurst: 0.95, sustain: 0,
    modDecay: 0.42, envFm: 0.74, envCut: 0.45, cutoff: 2600, keyTrack: 0.5, attack: 0.002, release: 1.2, resMix: 0.44, resQ: 180, delayTime: 0.31, delayFb: 0.42, delayMix: 0.28, echoDamp: 0.42, spaceMix: 0.36,
  }],
  ['Analog Brass Pad', '12edo', {
    ratioB: 1, ratioC: 2, fmAB: 0.25, fmBC: 0.1, fmCA: 0, opMix: 0.08, detune: 18, waveMorph: 0.86, subMix: 0.44, sustain: 0.76, modDecay: 0.85, envCut: 0.58,
    cutoff: 880, reso: 0.22, keyTrack: 0.55, fold: 0.08, attack: 0.12, release: 2.4, chaosRate: 0.18, cCut: 0.2, cPan: 0.35, delayTime: 0.44, delayFb: 0.4, delayMix: 0.22, echoDamp: 0.52, spaceMix: 0.46, drive: 0.18, macroCut: 0.55,
  }],
  ['Breath Flute', 'ji', {
    ratioB: 2, ratioC: 3, fmAB: 0.3, fmBC: 0.1, fmCA: 0, opMix: 0.05, detune: 5, waveMorph: 0.18, noiseMix: 0.34, noiseTone: 0.28, noiseBurst: 0.16, formantMix: 0.38,
    vowel: 0.22, cutoff: 3200, reso: 0.14, keyTrack: 0.65, attack: 0.09, release: 1.4, chaosRate: 0.35, cPan: 0.3, delayTime: 0.38, delayFb: 0.44, delayMix: 0.26, echoDamp: 0.52, spaceMix: 0.48, macroCut: 0.45,
  }],
  ['Acid Zap Pluck', '12edo', {
    ratioB: 1, ratioC: 2, fmAB: 1.1, fmBC: 0.4, fmCA: 0.1, opMix: 0.12, detune: 6, waveMorph: 0.74, subMix: 0.32, sustain: 0.14, modDecay: 0.24, envFm: 0.52,
    envCut: 0.78, envPitch: 7, cutoff: 420, reso: 0.62, keyTrack: 0.5, fold: 0.24, attack: 0.002, release: 0.45, delayTime: 0.24, delayFb: 0.52, delayMix: 0.34, echoDamp: 0.46, spaceMix: 0.22, drive: 0.26, macroCut: 0.5,
  }],
  ['Nebula Cloud', 'bp', {
    shepMix: 0.45, shepRate: 0.06, shepInterval: 3, ratioB: 1.5, ratioC: 3, fmAB: 0.55, fmBC: 0.3, fmCA: 0.15, opMix: 0.18, detune: 24, waveMorph: 0.35, subMix: 0.36,
    formantMix: 0.44, vowel: 0.64, cutoff: 3600, reso: 0.18, attack: 1.1, release: 4.5, chaosRate: 0.16, cCut: 0.32, cPan: 0.6, delayTime: 0.68, delayFb: 0.7, delayMix: 0.42, loopShift: 1.8, echoDamp: 0.64, spaceMix: 0.82, macroCut: 0.55,
  }],
];

export function buildPsyFactoryPatches(
  byKey: Readonly<Record<string, PsyParamDef>>,
  defaultValues: readonly number[],
): PsyPatchRecord[] {
  return FACTORY_SPECS.map(([name, grid, overrides]) => {
    const params = defaultValues.slice();
    for (const key of Object.keys(overrides)) {
      const def = byKey[key];
      if (def) params[def[0]] = overrides[key];
    }
    return { id: `factory:${name}`, name, grid, params };
  });
}

export function sanitizePsyPatch(
  params: readonly PsyParamDef[],
  defaultValues: readonly number[],
  raw: unknown,
  generateUid: () => string,
  fallbackName?: string,
): PsyPatchRecord {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const out: PsyPatchRecord = {
    id: typeof src?.id === 'string' ? src.id : `user:${generateUid()}`,
    name: String(src?.name || fallbackName || 'Patch').slice(0, 60),
    params: sanitizePsyParams(params, defaultValues, src?.params),
  };
  if (typeof src?.grid === 'string') out.grid = src.grid.slice(0, 80);
  if (typeof src?.scale === 'string') out.scale = src.scale.slice(0, 2000);
  const root = Number(src?.root);
  if (root >= 8 && root <= 8000) out.root = root;
  return out;
}

export function sanitizePsyCollapsedGroups(
  validGroupIds: ReadonlySet<string>,
  raw: unknown,
): Record<string, true> {
  const out: Record<string, true> = {};
  if (raw && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    for (const key of Object.keys(rec)) {
      if (validGroupIds.has(key) && rec[key] === true) out[key] = true;
    }
  }
  return out;
}

export function sanitizePsyMetronome(raw: unknown): PsyMetroConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const volNum = Number(src?.vol);
  return {
    bpm: clamp(Number(src?.bpm) || PSY_METRO_DEFAULT.bpm, 20, 400),
    beats: clamp(Number(src?.beats) || PSY_METRO_DEFAULT.beats, 0.5, 64),
    vol: clamp(Number.isFinite(volNum) ? volNum : PSY_METRO_DEFAULT.vol, 0, 1),
  };
}

export function parsePsyStoreRecord(
  raw: unknown,
  format: string,
  params: readonly PsyParamDef[],
  defaultValues: readonly number[],
  validGroupIds: ReadonlySet<string>,
  generateUid: () => string,
): PsyStoreRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.format !== format) return null;
  return {
    working: sanitizePsyPatch(params, defaultValues, data.working, generateUid, 'Working patch'),
    user: Array.isArray(data.user)
      ? data.user
          .slice(0, 500)
          .map((item) => sanitizePsyPatch(params, defaultValues, item, generateUid))
      : [],
    hold: data.hold === true,
    snap: data.snap !== false,
    bounceSec: clamp(Number(data.bounceSec) || 8, 0.5, 120),
    orient: data.orient === 'piano' ? 'piano' : 'live',
    flip: data.flip === true,
    mirror: data.mirror === true,
    large: data.large === true,
    log: data.log === true,
    edges: data.edges !== false,
    oct: clamp(Math.round(Number(data.oct) || 0), -3, 4),
    metro: sanitizePsyMetronome(data.metro),
    collapsed: sanitizePsyCollapsedGroups(validGroupIds, data.collapsed),
  };
}

export function isPsyMetronomeAccent(beatIndex: number, beatsPerBar: number): boolean {
  return (
    beatIndex === 0 ||
    Math.floor(beatIndex / beatsPerBar + 1e-9) !==
      Math.floor((beatIndex - 1) / beatsPerBar + 1e-9)
  );
}
