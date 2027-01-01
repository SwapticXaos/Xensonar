/* Pure state sanitization, morph-window planning, SVG curve/knob geometry,
 * and display formatting for the Live Room DJ Mix Stage (src/ui/07_dj_mix_stage.js).
 * Zero DOM, zero WebAudio, zero Canvas2D, zero `any`. */

import type { DeckBus, DeckEqSnapshot, DeskScene } from './djStage';

export type CrossfadeCurveKind = 'smooth' | 'linear' | 'cut';
export type DeskFadeUnit = 'bars' | 'cycle' | 'sec';
export type DeskMonitorMode = 'spectrum' | 'time';
export type DeskCrateTab = 'rack' | 'library';

export interface CleanDeskState extends DeskScene {
  fadeUnit: DeskFadeUnit;
  quantizeFade: boolean;
  linkEqMorph: boolean;
  cues: Record<string, (number | null)[]>;
  scenes: (DeskScene | null)[];
}

export interface DeskPayloadInput {
  crossfade: number;
  curve: string;
  buses?: Readonly<Record<string, DeckBus>> | null;
  baseVolumes?: Readonly<Record<string, number>> | null;
  muted?: Readonly<Record<string, boolean>> | null;
  soloId: string | null;
  fadeUnit: string;
  quantizeFade: boolean;
  linkEqMorph: boolean;
  cues?: Readonly<Record<string, readonly (number | null)[]>> | null;
  scenes?: readonly (DeskScene | null)[] | null;
}

export interface SavedDeskViewPatch {
  showTracks?: boolean;
  showBuses?: {
    rootFollow: boolean;
    bass: boolean;
    drum: boolean;
  };
  monitorMode?: DeskMonitorMode;
  crateOpen?: boolean;
  crateTab?: DeskCrateTab;
}

export interface MorphTimeWindowOptions {
  quantize: boolean;
  beats?: number;
  ms?: number;
}

export interface MorphTimeWindow {
  t0: number;
  t1: number;
}

export interface EqCurveViewConfig {
  a?: readonly number[] | null;
  b?: readonly number[] | null;
  morph?: number;
  enabled?: boolean;
}

export interface AdoptedBaseVolumeResult {
  wroteChanged: boolean;
  nextBase: number | null;
}

export interface RotaryKnobGeometry {
  norm: number;
  zeroNorm: number;
  angle: number;
  zeroAngle: number;
  px: number;
  py: number;
  trackPath: string;
  activePath: string;
}

const VALID_CURVES: ReadonlySet<string> = new Set(['smooth', 'linear', 'cut']);
const VALID_BUSES: ReadonlySet<string> = new Set(['A', 'B', 'THRU']);
const VALID_FADE_UNITS: ReadonlySet<string> = new Set(['bars', 'cycle', 'sec']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function clampFinite(value: unknown, lo: number, hi: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(lo, Math.min(hi, value))
    : fallback;
}

function clampUnitRange(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

function isAllowedId(id: unknown, allow?: ReadonlySet<string> | null): id is string {
  return typeof id === 'string' && id.length <= 300 && (!allow || allow.has(id));
}

function pickRecord<T>(
  source: unknown,
  allow: ReadonlySet<string> | null | undefined,
  mapper: (value: unknown) => T | undefined
): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isPlainRecord(source)) return out;
  for (const [id, rawValue] of Object.entries(source)) {
    if (!isAllowedId(id, allow)) continue;
    const mapped = mapper(rawValue);
    if (mapped !== undefined) out[id] = mapped;
  }
  return out;
}

/** Validate and clamp a 360-point 24-band EQ curve to [-1, 1]. */
export function cleanEqCurve(curve: unknown): number[] | null {
  if (!Array.isArray(curve) || curve.length !== 360) return null;
  const out = new Array<number>(360);
  for (let i = 0; i < 360; i++) {
    const n = Number(curve[i]);
    out[i] = Number.isFinite(n) ? clampUnitRange(n, -1, 1) : 0;
  }
  return out;
}

/** Sanitize a DJ desk scene (routing, crossfader, base levels, mutes, solo, EQ snapshots). */
export function cleanDeskScene(
  raw: unknown,
  allow?: ReadonlySet<string> | null
): DeskScene | null {
  if (!isPlainRecord(raw)) return null;
  const curve: CrossfadeCurveKind =
    typeof raw.curve === 'string' && VALID_CURVES.has(raw.curve)
      ? (raw.curve as CrossfadeCurveKind)
      : 'smooth';

  const buses = pickRecord<DeckBus>(raw.buses, allow, (v) =>
    typeof v === 'string' && VALID_BUSES.has(v) ? (v as DeckBus) : undefined
  );
  const baseVolumes = pickRecord<number>(raw.baseVolumes, allow, (v) =>
    typeof v === 'number' && Number.isFinite(v) ? clampUnitRange(v, 0, 1.5) : undefined
  );
  const muted = pickRecord<boolean>(raw.muted, allow, (v) => (v ? true : undefined));
  const soloId = isAllowedId(raw.soloId, allow) ? raw.soloId : null;
  const eqSnapshots = pickRecord<DeckEqSnapshot>(raw.eqSnapshots, allow, (v) => {
    if (!isPlainRecord(v)) return undefined;
    const a = cleanEqCurve(v.a);
    const b = cleanEqCurve(v.b);
    if (!a || !b) return undefined;
    return {
      a,
      b,
      morph: clampFinite(v.morph, 0, 1, 0),
      enabled: v.enabled !== false
    };
  });

  return {
    crossfade: clampFinite(raw.crossfade, 0, 1, 0.5),
    curve,
    buses,
    baseVolumes,
    muted,
    soloId,
    eqSnapshots
  };
}

/** Sanitize the full persisted mix payload (scene state + fade options, hot cues, 4 scenes). */
export function cleanDeskState(
  raw: unknown,
  allow?: ReadonlySet<string> | null
): CleanDeskState | null {
  if (!isPlainRecord(raw)) return null;
  const base = cleanDeskScene(raw, allow);
  if (!base) return null;

  const fadeUnit: DeskFadeUnit =
    typeof raw.fadeUnit === 'string' && VALID_FADE_UNITS.has(raw.fadeUnit)
      ? (raw.fadeUnit as DeskFadeUnit)
      : 'bars';

  const cues: Record<string, (number | null)[]> = {};
  if (isPlainRecord(raw.cues)) {
    for (const [id, row] of Object.entries(raw.cues)) {
      if (!isAllowedId(id, allow) || !Array.isArray(row)) continue;
      const cleanedRow: (number | null)[] = new Array(4);
      let hasAny = false;
      for (let k = 0; k < 4; k++) {
        const val = row[k];
        if (typeof val === 'number' && Number.isFinite(val) && val >= 0 && val < 4096) {
          cleanedRow[k] = val;
          hasAny = true;
        } else {
          cleanedRow[k] = null;
        }
      }
      if (hasAny) cues[id] = cleanedRow;
    }
  }

  const rawScenes = Array.isArray(raw.scenes) ? raw.scenes : null;
  const scenes: (DeskScene | null)[] = [
    rawScenes ? cleanDeskScene(rawScenes[0], allow) : null,
    rawScenes ? cleanDeskScene(rawScenes[1], allow) : null,
    rawScenes ? cleanDeskScene(rawScenes[2], allow) : null,
    rawScenes ? cleanDeskScene(rawScenes[3], allow) : null
  ];

  return {
    ...base,
    fadeUnit,
    quantizeFade: !!raw.quantizeFade,
    linkEqMorph: !!raw.linkEqMorph,
    cues,
    scenes
  };
}

/** Build a sanitized desk payload filtered optionally to an allowed set of track IDs. */
export function buildDeskPayload(
  st: DeskPayloadInput,
  allow?: ReadonlySet<string> | null
): CleanDeskState | null {
  const keep = <T>(record: Readonly<Record<string, T>> | null | undefined): Record<string, T> => {
    const out: Record<string, T> = {};
    if (!record) return out;
    for (const [id, value] of Object.entries(record)) {
      if (!allow || allow.has(id)) out[id] = value;
    }
    return out;
  };
  return cleanDeskState(
    {
      crossfade: st.crossfade,
      curve: st.curve,
      buses: keep(st.buses),
      baseVolumes: keep(st.baseVolumes),
      muted: keep(st.muted),
      soloId: st.soloId,
      fadeUnit: st.fadeUnit,
      quantizeFade: st.quantizeFade,
      linkEqMorph: st.linkEqMorph,
      cues: keep(st.cues),
      scenes: st.scenes
    },
    allow
  );
}

/** Migrate persisted desk view preferences, including legacy `activeTab === 'buses'`. */
export function parseSavedDeskView(savedView: unknown): SavedDeskViewPatch {
  const view: SavedDeskViewPatch = {};
  if (!isPlainRecord(savedView)) return view;

  if (typeof savedView.showTracks === 'boolean') {
    view.showTracks = savedView.showTracks;
  } else if (savedView.activeTab === 'buses') {
    view.showTracks = false;
  }

  if (isPlainRecord(savedView.showBuses)) {
    view.showBuses = {
      rootFollow: !!savedView.showBuses.rootFollow,
      bass: !!savedView.showBuses.bass,
      drum: !!savedView.showBuses.drum
    };
  } else if (savedView.activeTab === 'buses') {
    view.showBuses = { rootFollow: true, bass: true, drum: true };
  }

  if (savedView.monitorMode === 'spectrum' || savedView.monitorMode === 'time') {
    view.monitorMode = savedView.monitorMode;
  }
  if (typeof savedView.crateOpen === 'boolean') {
    view.crateOpen = savedView.crateOpen;
  }
  if (savedView.crateTab === 'rack' || savedView.crateTab === 'library') {
    view.crateTab = savedView.crateTab;
  }

  return view;
}

/** Plan [t0, t1] on the audio clock with 30 ms lead and optional 4-beat bar quantization. */
export function planMorphTimeWindow(
  nowSec: number,
  beatAt: (t: number) => number,
  timeAt: (b: number) => number,
  opts: MorphTimeWindowOptions
): MorphTimeWindow {
  const lead = 0.03;
  let t0 = nowSec + lead;
  if (opts.quantize) {
    t0 = timeAt(Math.ceil(beatAt(t0) / 4 - 1e-9) * 4);
  }
  const hasBeats = typeof opts.beats === 'number' && Number.isFinite(opts.beats) && opts.beats > 0;
  const t1 = hasBeats
    ? timeAt(beatAt(t0) + (opts.beats as number))
    : t0 + Math.max(0.12, (Number(opts.ms) || 0) / 1000);
  return { t0, t1 };
}

/** Crossfader position mapped to linked EQ morph target for bus A / B decks. */
export function computeLinkedEqMorphTarget(
  bus: DeckBus | string | undefined,
  crossfade: number
): number | null {
  if (bus === 'A') return crossfade;
  if (bus === 'B') return 1 - crossfade;
  return null;
}

/** Interpolate deck base volumes during a scene morph transition. */
export function computeSceneVolumesAt(
  ids: readonly string[],
  startVols: Readonly<Record<string, number>>,
  targetVols: Readonly<Record<string, number>> | null | undefined,
  easedT: number
): Record<string, number> {
  const out: Record<string, number> = { ...startVols };
  if (!targetVols) return out;
  for (const id of ids) {
    const target = targetVols[id];
    if (typeof target === 'number') {
      const fromV = typeof startVols[id] === 'number' ? startVols[id] : target;
      out[id] = fromV + (target - fromV) * easedT;
    }
  }
  return out;
}

/** Build a 64-sample SVG path string for a 360-point normalized EQ curve array. */
export function curveArrayToSvgPath(
  arr: readonly number[] | null | undefined,
  width: number,
  height: number,
  closeArea = false
): string {
  const midY = height * 0.5;
  const amp = height * 0.43;
  const samples = 64;
  const pts: string[] = [];
  for (let s = 0; s <= samples; s++) {
    const ratio = s / samples;
    const idx = Math.round(ratio * 359);
    const v = arr?.[idx] ?? 0;
    const x = (ratio * width).toFixed(1);
    const y = (midY - clampUnitRange(v, -1, 1) * amp).toFixed(1);
    pts.push((s === 0 ? 'M' : 'L') + x + ',' + y);
  }
  if (closeArea) {
    pts.push('L' + width.toFixed(1) + ',' + midY.toFixed(1));
    pts.push('L0,' + midY.toFixed(1) + ' Z');
  }
  return pts.join(' ');
}

/** Build a 64-sample SVG path string for a morphed A/B EQ curve configuration. */
export function curveConfigToSvgPath(
  cfg: EqCurveViewConfig,
  width: number,
  height: number,
  closeArea = false
): string {
  const midY = height * 0.5;
  const amp = height * 0.43;
  const samples = 64;
  const morph = cfg.morph || 0;
  const pts: string[] = [];
  for (let s = 0; s <= samples; s++) {
    const ratio = s / samples;
    const idx = Math.round(ratio * 359);
    const a = cfg.a?.[idx] ?? 0;
    const b = cfg.b?.[idx] ?? 0;
    const v = cfg.enabled ? a * (1 - morph) + b * morph : 0;
    const x = (ratio * width).toFixed(1);
    const y = (midY - clampUnitRange(v, -1, 1) * amp).toFixed(1);
    pts.push((s === 0 ? 'M' : 'L') + x + ',' + y);
  }
  if (closeArea) {
    pts.push('L' + width.toFixed(1) + ',' + midY.toFixed(1));
    pts.push('L0,' + midY.toFixed(1) + ' Z');
  }
  return pts.join(' ');
}

/** Resolve whether an external volume write should be adopted as the deck's base fader level. */
export function resolveAdoptedBaseVolume(
  base: number,
  wrote: number,
  live: number,
  mult: number,
  isPrimary: boolean
): AdoptedBaseVolumeResult {
  if (Math.abs(live - wrote) <= 0.004) {
    return { wroteChanged: false, nextBase: null };
  }
  if (mult < 0.05) {
    return { wroteChanged: true, nextBase: null };
  }
  const next = clampUnitRange(live / mult, 0, isPrimary ? 1 : 1.5);
  if (Math.abs(next - base) > 0.004) {
    return { wroteChanged: true, nextBase: Number(next.toFixed(3)) };
  }
  return { wroteChanged: true, nextBase: null };
}

/** Format pitch offset in cents with signed integer display. */
export function formatDjCents(cents: number): string {
  const n = Number(cents) || 0;
  if (Math.abs(n) < 0.5) return '0c';
  return (n > 0 ? '+' : '') + Math.round(n) + 'c';
}

/** Format stereo pan [-1..1] as C, L1..L100, or R1..R100. */
export function formatDjPan(pan: number): string {
  const n = Number(pan) || 0;
  if (Math.abs(n) < 0.03) return 'C';
  return (n < 0 ? 'L' : 'R') + Math.round(Math.abs(n) * 100);
}

/** Format normalized level [0..N] as rounded percentage string. */
export function formatDjPct(value: number): string {
  return Math.round(Math.max(0, Number(value) || 0) * 100) + '%';
}

function knobPolar(deg: number, r: number): readonly [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [18 + r * Math.cos(rad), 18 + r * Math.sin(rad)];
}

function knobArcPath(a0: number, a1: number, r: number): string {
  if (Math.abs(a1 - a0) < 0.5) return '';
  const lo = Math.min(a0, a1);
  const hi = Math.max(a0, a1);
  const [x0, y0] = knobPolar(lo, r);
  const [x1, y1] = knobPolar(hi, r);
  const large = hi - lo > 180 ? 1 : 0;
  return `M${x0.toFixed(2)},${y0.toFixed(2)} A${r},${r} 0 ${large} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`;
}

/** Compute SVG arc paths and pointer tip coordinates for the 36x36 rotary DJ knob. */
export function computeRotaryKnobGeometry(
  value: number,
  min: number,
  max: number,
  defaultValue = 0
): RotaryKnobGeometry {
  const span = Math.max(1e-6, max - min);
  const norm = clampUnitRange((value - min) / span, 0, 1);
  const zeroNorm = clampUnitRange((defaultValue - min) / span, 0, 1);
  const startAngle = -135;
  const endAngle = 135;
  const angle = startAngle + norm * (endAngle - startAngle);
  const zeroAngle = startAngle + zeroNorm * (endAngle - startAngle);
  const [px, py] = knobPolar(angle, 10.2);

  return {
    norm,
    zeroNorm,
    angle,
    zeroAngle,
    px,
    py,
    trackPath: knobArcPath(-135, 135, 14.2),
    activePath: knobArcPath(zeroAngle, angle, 14.2)
  };
}
