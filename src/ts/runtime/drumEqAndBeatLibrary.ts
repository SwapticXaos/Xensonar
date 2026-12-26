/**
 * TS-MOD-40: Drum Lane EQ DSP, Beat Grid, Step Programs, Drum Config Library & Material Timing
 *
 * Recombines the pure DSP, normalization, and timing kernel from:
 *   - src/audio/01a_drum_eq_and_beat_library.js
 *       (`__f52EQNormalize`, `__f52EQActive`, `__f52EQCoefficients`, `__f52DrumEQCoefficientsFor`,
 *        `Z0`, `VH`, `tm`, `yg`, `OT`, `$he`, `Xhe`, `No`, `Yhe`, `_S`, `sl`, `_T`, `WA`, `Td`,
 *        `__xenBeatDrumStyleSafe`, `zT`, `Zhe`, `PI`, `WH`, `Sg`, `efe`, `tfe`, `jT`, `nfe`,
 *        `GT`, `VT`, `nm`, `QH`, `ffe`, `gfe`, `ZH`, `bfe`, `_2`, `Gw`, `Mfe`, `wfe`, `Rfe`,
 *        `eV`, `tV`, `Hw`, `nV`, `Lfe`, `Bfe`, `Dfe`, `_fe`)
 *
 * Note: `__f52DrumBiquadKernel` stays self-contained in 01a so Blob Worker `.toString()`
 * serialization works without external globals; `__xenMaterialLoopPhaseSec` stays standalone
 * in 01a for `tests/hard_vinyl_settlement.test.cjs`.
 *
 * Zero DOM/window mutations; compiled into the unified `__XenCore` bundle as
 * `__XenTs_drumEqAndBeatLibrary`.
 */

import { clampNum, finiteOr } from '../core/numeric';
import { isRecordObject } from './workspacePackageCodec';

/* ============================================================================
 * Drum Lane EQ Normalization & RBJ Biquad Coefficients
 * ========================================================================== */

export interface DrumLaneEqV1 {
  schema: 'drum-lane-eq-v1';
  enabled: boolean;
  lowDb: number;
  midDb: number;
  highDb: number;
}

export interface DrumLaneEqV2 {
  schema: 'drum-lane-eq-v2';
  enabled: boolean;
  bands: number;
  curve: number[];
}

export type DrumLaneEqConfig = DrumLaneEqV1 | DrumLaneEqV2;

export interface StaticEqFilterSpec {
  frequency: number;
  gain: number;
  q: number;
}

export type RbjEqFilterKind = 'low' | 'peak' | 'high';
export type BiquadCoefficients = [number, number, number, number, number];

export const DRUM_EQ_NEUTRAL_CURVE: readonly number[] = Object.freeze(new Array<number>(360).fill(0));

const eqNormalizeCache = new WeakMap<object, DrumLaneEqConfig>();

function clampCoerced(value: unknown, lo: number, hi: number, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(lo, Math.min(hi, num)) : fallback;
}

/** Legacy `__f52EQNormalize` */
export function normalizeDrumLaneEq(value: unknown): DrumLaneEqConfig {
  const row: Record<string, unknown> =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const cached = eqNormalizeCache.get(row);
  if (cached) return cached;

  let normalized: DrumLaneEqConfig;
  if (row.schema === 'drum-lane-eq-v2') {
    const source: readonly unknown[] =
      Array.isArray(row.curve) && row.curve.length > 1 ? row.curve : DRUM_EQ_NEUTRAL_CURVE;
    const curve = Array.from({ length: 360 }, (_, i) =>
      clampCoerced(source[Math.round((i * (source.length - 1)) / 359)], -1, 1)
    );
    normalized = {
      schema: 'drum-lane-eq-v2',
      enabled: row.enabled === true,
      bands: Math.round(clampCoerced(row.bands, 4, 24, 12)),
      curve,
    };
  } else {
    normalized = {
      schema: 'drum-lane-eq-v1',
      enabled: row.enabled === true,
      lowDb: clampCoerced(row.lowDb, -12, 12),
      midDb: clampCoerced(row.midDb, -12, 12),
      highDb: clampCoerced(row.highDb, -12, 12),
    };
  }
  eqNormalizeCache.set(row, normalized);
  eqNormalizeCache.set(normalized, normalized);
  return normalized;
}

/** Legacy `__f52EQActive` */
export function isDrumLaneEqActive(value: unknown): boolean {
  const eq = normalizeDrumLaneEq(value);
  return (
    eq.enabled &&
    (eq.schema === 'drum-lane-eq-v2'
      ? eq.curve.some((v) => Math.abs(v) > 1e-6)
      : Math.abs(eq.lowDb) > 1e-6 || Math.abs(eq.midDb) > 1e-6 || Math.abs(eq.highDb) > 1e-6)
  );
}

/** Legacy `__f52EQCoefficients` */
export function computeRbjEqCoefficients(
  type: RbjEqFilterKind,
  freq: number,
  db: number,
  rate: number,
  q = 1
): BiquadCoefficients {
  const A = Math.pow(10, db / 40);
  const w = (2 * Math.PI * Math.min(freq, rate * 0.47)) / rate;
  const cs = Math.cos(w);
  const sn = Math.sin(w);
  let b0: number;
  let b1: number;
  let b2: number;
  let a0: number;
  let a1: number;
  let a2: number;
  if (type === 'peak') {
    const alpha = sn / (2 * Math.max(0.1, Math.min(40, q)));
    b0 = 1 + alpha * A;
    b1 = -2 * cs;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cs;
    a2 = 1 - alpha / A;
  } else {
    const alpha = (sn / 2) * Math.sqrt(2);
    const beta = 2 * Math.sqrt(A) * alpha;
    if (type === 'low') {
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

/** Legacy `__f52DrumEQCoefficientsFor` */
export function computeDrumLaneEqCoefficients(
  rawEq: unknown,
  rate: number,
  getStaticFilters: (eq: DrumLaneEqV2, sampleRate: number) => readonly StaticEqFilterSpec[]
): BiquadCoefficients[] {
  const eq = normalizeDrumLaneEq(rawEq);
  if (!isDrumLaneEqActive(eq)) return [];
  if (eq.schema === 'drum-lane-eq-v2') {
    return getStaticFilters(eq, rate)
      .filter((f) => Math.abs(f.gain) > 1e-6)
      .map((f) => computeRbjEqCoefficients('peak', f.frequency, f.gain, rate, f.q));
  }
  const rows: Array<[RbjEqFilterKind, number, number]> = [
    ['low', 160, eq.lowDb],
    ['peak', 1000, eq.midDb],
    ['high', 5000, eq.highDb],
  ];
  return rows
    .filter((row) => Math.abs(row[2]) > 1e-6)
    .map(([kind, hz, gainDb]) => computeRbjEqCoefficients(kind, hz, gainDb, rate));
}

/* ============================================================================
 * Drum Lane Settings & Segment Grid Math (`Z0`, `tm`, `yg`, `No`..`Td`)
 * ========================================================================== */

export type DrumChokeGroup = 'hat' | 'none';

export interface DrumLaneSetting {
  level: number;
  decay: number;
  pan: number;
  chokeGroup: DrumChokeGroup;
  muted?: boolean;
  eq?: DrumLaneEqConfig;
}

export type DrumLaneSettingsMap = Record<string, DrumLaneSetting>;

export const DEFAULT_DRUM_LANE_SETTINGS: Readonly<Record<string, Readonly<DrumLaneSetting>>> = {
  kick: { level: 1, decay: 1, pan: 0, chokeGroup: 'none' },
  snare: { level: 1, decay: 1, pan: 0, chokeGroup: 'none' },
  hatClosed: { level: 1, decay: 1, pan: -0.12, chokeGroup: 'hat' },
  hatOpen: { level: 1, decay: 1, pan: 0.14, chokeGroup: 'hat' },
  clap: { level: 1, decay: 1, pan: 0.08, chokeGroup: 'none' },
  perc: { level: 1, decay: 1, pan: 0.18, chokeGroup: 'none' },
};

export const DRUM_LANE_IDS: readonly string[] = Object.keys(DEFAULT_DRUM_LANE_SETTINGS);
export const CANONICAL_DRUM_LANES: readonly string[] = [
  'kick',
  'snare',
  'hatClosed',
  'hatOpen',
  'clap',
  'perc',
];

export const MIN_SEGMENTS_PER_BAR = 1;
export const MAX_SEGMENTS_PER_BAR = 32;

/** Legacy `tm` */
export function cloneDrumLaneSettings(
  settings?: Record<string, Partial<DrumLaneSetting>> | null
): DrumLaneSettingsMap {
  const src = settings ?? DEFAULT_DRUM_LANE_SETTINGS;
  return Object.fromEntries(
    DRUM_LANE_IDS.map((lane) => [
      lane,
      { ...DEFAULT_DRUM_LANE_SETTINGS[lane], ...(src?.[lane] ?? {}) } as DrumLaneSetting,
    ])
  );
}

/** Legacy `yg` */
export function normalizeDrumLaneSettings(raw: unknown): DrumLaneSettingsMap {
  if (!raw || typeof raw !== 'object') return cloneDrumLaneSettings();
  const obj = raw as Record<string, unknown>;
  return Object.fromEntries(
    DRUM_LANE_IDS.map((lane) => {
      const defaults = DEFAULT_DRUM_LANE_SETTINGS[lane];
      const entry = obj[lane];
      if (!entry || typeof entry !== 'object') return [lane, { ...defaults }];
      const o = entry as Record<string, unknown>;
      const chokeGroup: DrumChokeGroup = o.chokeGroup === 'hat' ? 'hat' : 'none';
      return [
        lane,
        {
          level: clampNum(finiteOr(o.level, defaults.level), 0, 2),
          decay: clampNum(finiteOr(o.decay, defaults.decay), 0.25, 2),
          pan: clampNum(finiteOr(o.pan, defaults.pan), -1, 1),
          chokeGroup,
          muted: o.muted === true,
          eq: normalizeDrumLaneEq(o.eq),
        },
      ];
    })
  );
}

/** Legacy `OT` */
export function resolveDrumLaneSetting(args: {
  laneId: string;
  laneSettings?: DrumLaneSettingsMap | null;
}): DrumLaneSetting | undefined {
  return args.laneSettings?.[args.laneId] ?? DEFAULT_DRUM_LANE_SETTINGS[args.laneId];
}

/** Legacy `No` */
export function normalizeSegmentsPerBar(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(MIN_SEGMENTS_PER_BAR, Math.min(MAX_SEGMENTS_PER_BAR, Math.round(value)))
    : 16;
}

/** Legacy `Yhe` */
export function computeMinSegmentGap(segmentsPerBar: number): number {
  return Math.max(0.008, Math.min(0.06, 0.36 / Math.max(2, normalizeSegmentsPerBar(segmentsPerBar) * 2)));
}

/** Legacy `_S` */
export function createDefaultSegmentMarkers(segmentsPerBar: number): number[] {
  const count = normalizeSegmentsPerBar(segmentsPerBar);
  return count <= 1 ? [] : Array.from({ length: count - 1 }, (_, i) => (i + 1) / count);
}

/** Legacy `sl` */
export function normalizeSegmentMarkers(markers: unknown, segmentsPerBar: number): number[] {
  const count = normalizeSegmentsPerBar(segmentsPerBar);
  if (count <= 1) return [];
  const defaults = createDefaultSegmentMarkers(count);
  const gap = computeMinSegmentGap(count);
  const raw: unknown[] = Array.isArray(markers) ? markers.slice(0, count - 1) : [];
  while (raw.length < count - 1) raw.push(defaults[raw.length] ?? 0.5);

  const clamped = raw.map((val, idx) => {
    const lo = idx === 0 ? gap : 0;
    const hi = idx === count - 2 ? 1 - gap : 1;
    return clampNum(typeof val === 'number' && Number.isFinite(val) ? val : defaults[idx], lo, hi);
  });
  for (let i = 0; i < clamped.length; i += 1) {
    const prev = i === 0 ? 0 : clamped[i - 1];
    clamped[i] = Math.max(clamped[i], prev + gap);
  }
  for (let i = clamped.length - 1; i >= 0; i -= 1) {
    const next = i === clamped.length - 1 ? 1 : clamped[i + 1];
    clamped[i] = Math.min(clamped[i], next - gap);
  }
  return clamped.map((val, idx) => {
    const prev = idx === 0 ? 0 : clamped[idx - 1];
    const next = idx === clamped.length - 1 ? 1 : clamped[idx + 1];
    return clampNum(val, prev + gap, next - gap);
  });
}

/** Legacy `_T` */
export function buildSegmentBoundaries(segmentsPerBar: number, markers: unknown): number[] {
  return [0, ...normalizeSegmentMarkers(markers, segmentsPerBar), 1];
}

/** Legacy `WA` */
export function mapStep16ToSegmentIndex(step16: number, segmentsPerBar: number): number {
  const count = normalizeSegmentsPerBar(segmentsPerBar);
  const ratio = Math.max(0, Math.min(15, Math.round(step16 || 0))) / 16;
  return Math.max(0, Math.min(count - 1, Math.floor(ratio * count + 1e-9)));
}

/** Legacy `Td` */
export function computeStepTimelineRatio(
  stepIndex: number,
  bars: number,
  segmentsPerBar: number,
  markers: unknown,
  anchor: 'start' | 'end' | 'center' = 'center'
): number {
  const safeBars = Math.max(1, Math.round(bars || 1));
  const segs = normalizeSegmentsPerBar(segmentsPerBar);
  const totalSteps = safeBars * segs;
  const clampedStep = Math.max(0, Math.min(totalSteps - 1, Math.floor(stepIndex || 0)));
  const barIdx = Math.max(0, Math.min(safeBars - 1, Math.floor(clampedStep / segs)));
  const segIdx = clampedStep % segs;
  const boundaries = buildSegmentBoundaries(segs, markers);
  const start = boundaries[segIdx] ?? 0;
  const end = boundaries[segIdx + 1] ?? 1;
  const pos = anchor === 'start' ? start : anchor === 'end' ? end : (start + end) * 0.5;
  return (barIdx + pos) / safeBars;
}

/* ============================================================================
 * Beat Drum Style, Step Programs & Drum Config Library (`Zhe`..`Rfe`)
 * ========================================================================== */

export interface BeatDrumStyle {
  edge: number;
  softness: number;
  air: number;
  snap: number;
  swing: number;
  pan: number;
  decayScale: number;
  chokeGroup: DrumChokeGroup;
}

/** Legacy `__xenBeatDrumStyleSafe` */
export function sanitizeBeatDrumStyle(
  value: unknown,
  baseDefaults: Readonly<BeatDrumStyle>
): BeatDrumStyle | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const obj = value as Record<string, unknown>;
  const pick = (name: keyof BeatDrumStyle, min: number, max: number): number => {
    const raw = obj[name];
    return typeof raw === 'number' && Number.isFinite(raw)
      ? Math.max(min, Math.min(max, raw))
      : (baseDefaults[name] as number);
  };
  if (
    !(['edge', 'softness', 'air', 'snap'] as const).some(
      (key) => typeof obj[key] === 'number' && Number.isFinite(obj[key])
    )
  ) {
    return null;
  }
  return {
    edge: pick('edge', 0, 1),
    softness: pick('softness', 0, 1),
    air: pick('air', 0, 1),
    snap: pick('snap', 0, 1),
    swing: pick('swing', 0, 1),
    pan: pick('pan', -1, 1),
    decayScale: pick('decayScale', 0.2, 3),
    chokeGroup: obj.chokeGroup === 'hat' ? 'hat' : 'none',
  };
}

export interface DrumStepLayer {
  id: string;
  active: boolean;
  kit?: string;
  levelScale: number;
  decayScale: number;
  panOffset: number;
  gradient: number;
}

export interface DrumStepProgram {
  laneId: string;
  stepIndex: number;
  value: number;
  microOffsetRatio: number;
  probability: number;
  decayLock: number;
  toneLock: number;
  ratchet: number;
  flam: number;
  hall: number;
  layers: DrumStepLayer[];
}

export type DrumStepProgramsMap = Record<string, Record<number, DrumStepProgram>>;

/** Legacy `Zhe` */
export function normalizeStepLayer(raw: unknown, index: number): DrumStepLayer | null {
  if (!raw || typeof raw !== 'object') return null;
  const n = raw as Record<string, unknown>;
  return {
    id: typeof n.id === 'string' && n.id.trim() ? n.id : `layer-${index + 1}`,
    active: n.active !== false,
    kit: typeof n.kit === 'string' && n.kit.trim() ? n.kit : undefined,
    levelScale: clampNum(finiteOr(n.levelScale, 1), 0, 2),
    decayScale: clampNum(finiteOr(n.decayScale, 1), 0.2, 3),
    panOffset: clampNum(finiteOr(n.panOffset, 0), -1, 1),
    gradient: clampNum(finiteOr(n.gradient, 0), -1, 1),
  };
}

/** Legacy `PI` */
export function createDefaultStepProgram(args: {
  laneId: string;
  stepIndex: number;
  value?: unknown;
}): DrumStepProgram {
  return {
    laneId: args.laneId,
    stepIndex: args.stepIndex,
    value: clampNum(finiteOr(args.value, 0), 0, 1.25),
    microOffsetRatio: 0,
    probability: 1,
    decayLock: 1,
    toneLock: 1,
    ratchet: 1,
    flam: 0,
    hall: 0,
    layers: [{ id: 'primary', active: true, levelScale: 1, decayScale: 1, panOffset: 0, gradient: 0 }],
  };
}

/** Legacy `WH` */
export function normalizeStepProgram(
  raw: unknown,
  laneId: string,
  stepIndex: number,
  fallbackValue: number
): DrumStepProgram {
  if (!raw || typeof raw !== 'object') {
    return createDefaultStepProgram({ laneId, stepIndex, value: fallbackValue });
  }
  const a = raw as Record<string, unknown>;
  const layers = Array.isArray(a.layers)
    ? a.layers
        .map((item, idx) => normalizeStepLayer(item, idx))
        .filter((item): item is DrumStepLayer => item !== null)
    : [];
  return {
    laneId,
    stepIndex,
    value: clampNum(finiteOr(a.value, fallbackValue), 0, 1.25),
    microOffsetRatio: clampNum(finiteOr(a.microOffsetRatio, 0), -0.45, 0.45),
    probability: clampNum(finiteOr(a.probability, 1), 0, 1),
    decayLock: clampNum(finiteOr(a.decayLock, 1), 0.2, 2),
    toneLock: clampNum(finiteOr(a.toneLock, 1), 0, 1),
    ratchet: Math.round(clampNum(finiteOr(a.ratchet, 1), 1, 4)),
    flam: clampNum(finiteOr(a.flam, 0), 0, 1),
    hall: clampNum(finiteOr(a.hall, 0), 0, 1),
    layers: layers.length ? layers : createDefaultStepProgram({ laneId, stepIndex, value: fallbackValue }).layers,
  };
}

/** Legacy `Sg` */
export function normalizeStepProgramsMap(
  raw: unknown,
  options: {
    laneOrder?: readonly string[];
    laneSteps?: Record<string, readonly number[]>;
    stepCount?: number;
  } = {}
): DrumStepProgramsMap {
  const laneOrder = options.laneOrder?.length ? options.laneOrder : CANONICAL_DRUM_LANES;
  const laneSteps = options.laneSteps ?? {};
  const stepCount = Math.max(
    1,
    Math.round(options.stepCount ?? Math.max(...laneOrder.map((lane) => laneSteps[lane]?.length ?? 0), 16))
  );
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: DrumStepProgramsMap = {};
  laneOrder.forEach((lane) => {
    const laneMap = obj[lane];
    if (!laneMap || typeof laneMap !== 'object') return;
    const normalizedLane: Record<number, DrumStepProgram> = {};
    Object.entries(laneMap as Record<string, unknown>).forEach(([key, program]) => {
      const idx = Math.max(0, Math.min(stepCount - 1, Math.round(Number(key))));
      if (!Number.isFinite(idx)) return;
      const fallbackVal = laneSteps[lane]?.[idx] ?? 0;
      normalizedLane[idx] = normalizeStepProgram(program, lane, idx, fallbackVal);
    });
    if (Object.keys(normalizedLane).length) out[lane] = normalizedLane;
  });
  return out;
}

/** Legacy `efe` */
export function cloneStepProgramsMap(programs?: DrumStepProgramsMap | null): DrumStepProgramsMap {
  if (!programs) return {};
  const out: DrumStepProgramsMap = {};
  Object.keys(programs).forEach((lane) => {
    const byStep = programs[lane];
    if (!byStep) return;
    out[lane] = Object.fromEntries(
      Object.entries(byStep).map(([stepKey, prog]) => [
        Number(stepKey),
        {
          ...prog,
          laneId: lane,
          stepIndex: Number(stepKey),
          layers: (prog.layers ?? []).map((layer) => ({ ...layer })),
        },
      ])
    );
  });
  return out;
}

/** Legacy `tfe` */
export function sliceStepProgramsMap(
  programs: unknown,
  options: { laneOrder: readonly string[]; stepCount: number }
): DrumStepProgramsMap {
  const stepCount = Math.max(1, Math.round(options.stepCount || 1));
  const normalized = normalizeStepProgramsMap(programs, {
    laneOrder: options.laneOrder,
    stepCount,
  });
  const out: DrumStepProgramsMap = {};
  options.laneOrder.forEach((lane) => {
    const byStep = normalized[lane];
    if (!byStep) return;
    const filtered = Object.fromEntries(
      Object.entries(byStep)
        .filter(([stepKey]) => Number(stepKey) >= 0 && Number(stepKey) < stepCount)
        .map(([stepKey, prog]) => [
          Number(stepKey),
          {
            ...prog,
            laneId: lane,
            stepIndex: Number(stepKey),
            layers: (prog.layers ?? []).map((layer) => ({ ...layer })),
          },
        ])
    );
    if (Object.keys(filtered).length) out[lane] = filtered;
  });
  return out;
}

export interface DrumPatternState {
  presetSource: string;
  globalKit: string;
  bars: number;
  segmentsPerBar: number;
  segmentMarkers: number[];
  stepCount: number;
  laneOrder: string[];
  laneSteps: Record<string, number[]>;
  laneKitOverrides: Record<string, unknown>;
  laneSettings: DrumLaneSettingsMap;
  stepPrograms: DrumStepProgramsMap;
}

/** Legacy `jT` */
export function normalizeDrumPatternState(
  raw: Record<string, unknown>,
  normalizeKitOverrides: (rawOverrides: unknown) => Record<string, unknown>
): DrumPatternState {
  const bars = Math.max(1, Math.round(Number(raw.bars) || 1));
  const rawStepCount = Number(raw.stepCount) || 0;
  const segmentsPerBar = normalizeSegmentsPerBar(
    Number(raw.segmentsPerBar) || Math.round(rawStepCount / bars) || 16
  );
  const stepCount = Math.max(segmentsPerBar, Math.round(rawStepCount || bars * segmentsPerBar));
  const rawLaneOrder = Array.isArray(raw.laneOrder) && raw.laneOrder.length ? raw.laneOrder : CANONICAL_DRUM_LANES;
  const laneOrder = [...(rawLaneOrder as string[])];
  const rawLaneSteps = (raw.laneSteps && typeof raw.laneSteps === 'object'
    ? raw.laneSteps
    : {}) as Record<string, number[] | undefined>;
  const laneSteps = Object.fromEntries(
    laneOrder.map((lane) => [
      lane,
      Array.from({ length: stepCount }, (_, idx) => rawLaneSteps?.[lane]?.[idx] ?? 0),
    ])
  );
  return {
    presetSource: (typeof raw.presetSource === 'string' && raw.presetSource) || 'custom',
    globalKit: (typeof raw.globalKit === 'string' && raw.globalKit) || 'dusty_tape',
    bars,
    segmentsPerBar,
    segmentMarkers: normalizeSegmentMarkers(raw.segmentMarkers, segmentsPerBar),
    stepCount,
    laneOrder,
    laneSteps,
    laneKitOverrides: normalizeKitOverrides(raw.laneKitOverrides),
    laneSettings: cloneDrumLaneSettings(normalizeDrumLaneSettings(raw.laneSettings)),
    stepPrograms: normalizeStepProgramsMap(raw.stepPrograms, { laneOrder, laneSteps, stepCount }),
  };
}

/** Legacy `nfe` */
export function resolveStepProgram(
  pattern: Pick<DrumPatternState, 'laneSteps' | 'stepPrograms'>,
  laneId: string,
  stepIndex: number
): DrumStepProgram {
  const fallbackVal = pattern.laneSteps[laneId]?.[stepIndex] ?? 0;
  return normalizeStepProgram(pattern.stepPrograms?.[laneId]?.[stepIndex], laneId, stepIndex, fallbackVal);
}

export interface ActiveDrumStepEvent {
  laneId: string;
  stepIndex: number;
  value: number;
  startRatio: number;
  stepSpanRatio: number;
  probability: number;
  decayLock: number;
  toneLock: number;
  ratchet: number;
  flam: number;
  hall: number;
  laneSettings: DrumLaneSetting | undefined;
  kit: unknown;
  layers: DrumStepLayer[];
}

/** Legacy `GT` */
export function forEachActiveDrumStep(
  pattern: DrumPatternState,
  visit: (event: ActiveDrumStepEvent) => void
): void {
  pattern.laneOrder.forEach((laneId) => {
    const laneSettings = resolveDrumLaneSetting({ laneId, laneSettings: pattern.laneSettings });
    (pattern.laneSteps[laneId] ?? []).forEach((val, stepIndex) => {
      if (val <= 0) return;
      const prog = resolveStepProgram(pattern, laneId, stepIndex);
      const sr = computeStepTimelineRatio(
        stepIndex,
        pattern.bars,
        pattern.segmentsPerBar,
        pattern.segmentMarkers,
        'start'
      );
      const er = computeStepTimelineRatio(
        stepIndex,
        pattern.bars,
        pattern.segmentsPerBar,
        pattern.segmentMarkers,
        'end'
      );
      visit({
        laneId,
        stepIndex,
        value: prog.value,
        startRatio: sr + prog.microOffsetRatio / Math.max(1, pattern.stepCount),
        stepSpanRatio: Math.max(1e-4, er - sr),
        probability: prog.probability,
        decayLock: prog.decayLock,
        toneLock: prog.toneLock,
        ratchet: prog.ratchet ?? 1,
        flam: prog.flam ?? 0,
        hall: prog.hall ?? 0,
        laneSettings,
        kit: pattern.laneKitOverrides[laneId],
        layers: prog.layers.length
          ? prog.layers
          : createDefaultStepProgram({ laneId, stepIndex, value: prog.value }).layers,
      });
    });
  });
}

/** Legacy `VT` */
export function cloneLaneStepsMap(
  laneSteps: Record<string, readonly number[]>
): Record<string, number[]> {
  return Object.fromEntries(Object.entries(laneSteps).map(([lane, steps]) => [lane, [...steps]]));
}

export interface DrumConfigRecordLike {
  id: string;
  name: string;
  presetSource?: string;
  drumKit?: unknown;
  bars?: number;
  segmentsPerBar?: number;
  segmentMarkers?: number[];
  stepCount?: number;
  laneOrder: string[];
  laneSteps: Record<string, number[]>;
  laneKitOverrides?: unknown;
  laneSettings?: unknown;
  drumStyle?: unknown;
  stepPrograms?: unknown;
  sampleSlots?: unknown;
  createdAt?: number;
  updatedAt?: number;
  sourceWorkspace?: string;
  [key: string]: unknown;
}

export interface DrumConfigNormalizeDeps {
  normalizeDrumKit: (kit: unknown) => unknown;
  normalizeLaneKitOverrides: (overrides: unknown) => Record<string, unknown>;
  normalizeSampleSlots: (slots: unknown) => unknown;
  baseStyleDefaults: () => Readonly<BeatDrumStyle>;
}

/** Legacy `nm` */
export function normalizeDrumConfigRecord(
  entry: DrumConfigRecordLike,
  deps: DrumConfigNormalizeDeps
): DrumConfigRecordLike {
  const bars = Math.max(1, Math.round(entry.bars || 1));
  const segmentsPerBar = Math.max(
    1,
    Math.min(
      32,
      Math.round(entry.segmentsPerBar || (entry.stepCount ? Math.round(entry.stepCount / bars) : 16) || 16)
    )
  );
  const stepCount = Math.max(segmentsPerBar, Math.round(entry.stepCount || bars * segmentsPerBar));
  return {
    ...entry,
    name: entry.name.trim() || 'Drum Config',
    presetSource: entry.presetSource || 'custom',
    drumKit: deps.normalizeDrumKit(entry.drumKit),
    bars,
    segmentsPerBar,
    segmentMarkers: Array.isArray(entry.segmentMarkers) ? [...entry.segmentMarkers] : [],
    stepCount,
    laneOrder: [...entry.laneOrder],
    laneSteps: cloneLaneStepsMap(entry.laneSteps),
    laneKitOverrides: deps.normalizeLaneKitOverrides(entry.laneKitOverrides),
    laneSettings: cloneDrumLaneSettings(normalizeDrumLaneSettings(entry.laneSettings)),
    drumStyle: sanitizeBeatDrumStyle(entry.drumStyle, deps.baseStyleDefaults()),
    stepPrograms: normalizeStepProgramsMap(entry.stepPrograms, {
      laneOrder: entry.laneOrder,
      laneSteps: entry.laneSteps,
      stepCount,
    }),
    sampleSlots: deps.normalizeSampleSlots(entry.sampleSlots),
    createdAt: Number.isFinite(entry.createdAt) ? entry.createdAt : Date.now(),
    updatedAt: Number.isFinite(entry.updatedAt) ? entry.updatedAt : Date.now(),
  };
}

/** Legacy `QH` */
export function sortAndCapDrumConfigs<T extends { updatedAt?: number }>(
  entries: readonly T[],
  maxCount = 64
): T[] {
  return [...entries]
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    .slice(0, maxCount);
}

export interface DrumPlaylistState {
  orderedIds: string[];
  hiddenIds: string[];
  aliases: Record<string, string>;
}

/** Legacy `ffe` */
export function normalizeDrumPlaylist(raw: unknown): DrumPlaylistState | null {
  if (!isRecordObject(raw)) return null;
  const aliases = isRecordObject(raw.aliases)
    ? Object.fromEntries(
        Object.entries(raw.aliases).filter(
          (pair): pair is [string, string] => typeof pair[0] === 'string' && typeof pair[1] === 'string'
        )
      )
    : {};
  return {
    orderedIds: Array.isArray(raw.orderedIds)
      ? raw.orderedIds.filter((id): id is string => typeof id === 'string')
      : [],
    hiddenIds: Array.isArray(raw.hiddenIds)
      ? raw.hiddenIds.filter((id): id is string => typeof id === 'string')
      : [],
    aliases,
  };
}

/** Legacy `gfe` */
export function mergeDrumPlaylists(
  current: DrumPlaylistState,
  imported: DrumPlaylistState,
  mode: 'merge' | 'replace' | 'differential'
): DrumPlaylistState {
  if (mode === 'replace' || mode === 'differential') {
    return {
      orderedIds: [...imported.orderedIds],
      hiddenIds: [...imported.hiddenIds],
      aliases: { ...imported.aliases },
    };
  }
  const uniq = (ids: readonly string[]) => Array.from(new Set(ids.filter(Boolean)));
  return {
    orderedIds: uniq([...current.orderedIds, ...imported.orderedIds]),
    hiddenIds: uniq([...current.hiddenIds, ...imported.hiddenIds]),
    aliases: { ...current.aliases, ...imported.aliases },
  };
}

/** Legacy `ZH` & `bfe` */
export function normalizeDrumConfigImportPackage(
  raw: unknown,
  deps: DrumConfigNormalizeDeps & { createId: () => string }
): { entries: DrumConfigRecordLike[]; playlist: DrumPlaylistState | null } | null {
  if (!isRecordObject(raw)) return null;
  const entries = Array.isArray(raw.entries)
    ? raw.entries.filter(isRecordObject).map((n) => {
        const laneOrder = Array.isArray(n.laneOrder)
          ? n.laneOrder.filter((r): r is string => typeof r === 'string')
          : [];
        const laneSteps = isRecordObject(n.laneSteps)
          ? Object.fromEntries(
              Object.entries(n.laneSteps).map(([lane, arr]) => [
                lane,
                Array.isArray(arr)
                  ? arr.filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
                  : [],
              ])
            )
          : {};
        const stepCount = typeof n.stepCount === 'number' ? n.stepCount : 16;
        return normalizeDrumConfigRecord(
          {
            id: typeof n.id === 'string' ? n.id : deps.createId(),
            name: typeof n.name === 'string' ? n.name : 'Drum Config',
            presetSource: typeof n.presetSource === 'string' ? n.presetSource : 'custom',
            drumKit: deps.normalizeDrumKit(n.drumKit),
            bars: typeof n.bars === 'number' ? n.bars : 1,
            segmentsPerBar: typeof n.segmentsPerBar === 'number' ? n.segmentsPerBar : 16,
            segmentMarkers: Array.isArray(n.segmentMarkers)
              ? n.segmentMarkers.filter((r): r is number => typeof r === 'number' && Number.isFinite(r))
              : [],
            stepCount,
            laneOrder,
            laneSteps,
            laneKitOverrides: deps.normalizeLaneKitOverrides(n.laneKitOverrides),
            laneSettings: cloneDrumLaneSettings(normalizeDrumLaneSettings(n.laneSettings)),
            stepPrograms: normalizeStepProgramsMap(n.stepPrograms, {
              laneOrder,
              laneSteps,
              stepCount,
            }),
            sampleSlots: deps.normalizeSampleSlots(n.sampleSlots),
            createdAt: typeof n.createdAt === 'number' ? n.createdAt : Date.now(),
            updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : Date.now(),
            sourceWorkspace: typeof n.sourceWorkspace === 'string' ? n.sourceWorkspace : undefined,
          },
          deps
        );
      })
    : [];
  return { entries, playlist: normalizeDrumPlaylist(raw.playlist) };
}

/** Legacy `_2` */
export function normalizeDrumConfigMatchName(entry: { name?: string | null }): string {
  return (entry.name ?? '').trim().toLocaleLowerCase();
}

/** Legacy `Gw` */
export function buildExportedDrumConfigParams(
  entry: Pick<DrumConfigRecordLike, 'id' | 'drumKit' | 'laneKitOverrides' | 'drumStyle'>,
  buildKitParams: (args: { drumKit: unknown; laneKitOverrides: unknown }) => Record<string, unknown>,
  baseStyleDefaults: Readonly<BeatDrumStyle>
): Record<string, unknown> {
  const style = sanitizeBeatDrumStyle(entry.drumStyle, baseStyleDefaults);
  return {
    drumConfigMode: 'exported',
    drumConfigId: entry.id,
    ...buildKitParams({ drumKit: entry.drumKit, laneKitOverrides: entry.laneKitOverrides }),
    ...(style
      ? {
          drumEdge: style.edge,
          drumSoftness: style.softness,
          drumAir: style.air,
          drumSnap: style.snap,
          grooveSwing: style.swing,
        }
      : {}),
  };
}

/** Legacy `Mfe` */
export function findDrumConfigById<T extends { id: string }>(
  entries: readonly T[],
  id: string
): T | null {
  return entries.find((item) => item.id === id) ?? null;
}

/** Legacy `wfe` */
export function resolveMissingExportedDrumConfigFallback<
  T extends Pick<DrumConfigRecordLike, 'id' | 'drumKit' | 'laneKitOverrides' | 'drumStyle'>,
>(
  args: {
    drumConfigMode: string;
    drumConfigId: string;
    selectedExportedDrumConfig: T | null;
    exportedDrumConfigs: readonly T[];
  },
  buildKitParams: (args: { drumKit: unknown; laneKitOverrides: unknown }) => Record<string, unknown>,
  baseStyleDefaults: Readonly<BeatDrumStyle>
): Record<string, unknown> | null {
  if (args.drumConfigMode !== 'exported' || args.selectedExportedDrumConfig) return null;
  if (args.exportedDrumConfigs.length > 0) {
    const firstId = args.exportedDrumConfigs[0]?.id ?? '';
    const first = args.exportedDrumConfigs.find((item) => item.id === firstId) ?? null;
    return first && firstId !== args.drumConfigId
      ? buildExportedDrumConfigParams(first, buildKitParams, baseStyleDefaults)
      : null;
  }
  return { drumConfigMode: 'preset', drumConfigId: '' };
}

/** Legacy `Rfe` */
export function resolveDeletedDrumConfigFallback<
  T extends Pick<DrumConfigRecordLike, 'id' | 'drumKit' | 'laneKitOverrides' | 'drumStyle'>,
>(
  args: {
    deletedId: string;
    currentDrumConfigId: string;
    entries: readonly T[];
  },
  buildKitParams: (args: { drumKit: unknown; laneKitOverrides: unknown }) => Record<string, unknown>,
  baseStyleDefaults: Readonly<BeatDrumStyle>
): Record<string, unknown> | null {
  if (args.deletedId !== args.currentDrumConfigId) return null;
  const fallbackId = args.entries.find((item) => item.id !== args.deletedId)?.id ?? '';
  const fallback = args.entries.find((item) => item.id === fallbackId) ?? null;
  return fallback
    ? buildExportedDrumConfigParams(fallback, buildKitParams, baseStyleDefaults)
    : { drumConfigId: '', drumConfigMode: 'preset' };
}

/* ============================================================================
 * Material Loop Timing Helpers (`eV`, `tV`, `Hw`, `nV`, `Lfe`, `Dfe`, `_fe`)
 * ========================================================================== */

export const DEFAULT_MATERIAL_BPM = 120;

/** Legacy `tV` */
export function resolveTimeModeMultiplier(timeMode: unknown): number {
  return timeMode === 'double' ? 0.5 : timeMode === 'half' ? 2 : 1;
}

/** Legacy `Hw` */
export function computeInterpretedMaterialBars(
  entry: { bars?: unknown } | null | undefined,
  timeMode: unknown
): number {
  const bars = Math.max(1, Number(entry?.bars) || 1);
  return Math.max(0.25, bars * resolveTimeModeMultiplier(timeMode));
}

/** Legacy `nV` */
export function computeBarDurationSecFromBpm(bpm: number): number {
  return (60 / Math.max(40, bpm || DEFAULT_MATERIAL_BPM)) * 4;
}

/** Legacy `Lfe` */
export function computeMaterialLoopDurationSec(
  entry: { bars?: unknown } | null | undefined,
  timeMode: unknown,
  bpm: number
): number {
  const bars = Number(entry?.bars);
  return Number.isFinite(bars) && bars > 0 && bars < 1
    ? computeBarDurationSecFromBpm(bpm) * bars * resolveTimeModeMultiplier(timeMode)
    : Math.max(0.25, computeBarDurationSecFromBpm(bpm) * computeInterpretedMaterialBars(entry, timeMode));
}

/** Legacy `Dfe` */
export function formatCompactNumber(value: unknown): string {
  const safe = Math.max(0, Number(value) || 0);
  const rounded = Math.round(safe * 100) / 100;
  return Number.isInteger(rounded)
    ? `${rounded}`
    : rounded.toFixed(2).replace(/\.00$/, '').replace(/0$/, '');
}

/** Legacy `_fe` */
export function clampMaterialBpm(bpm: unknown): number {
  return Math.max(40, typeof bpm === 'number' && Number.isFinite(bpm) && bpm > 0 ? bpm : 108);
}
