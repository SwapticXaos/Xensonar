/**
 * Pure, DOM-free One-Shot Fill Validation, Quick Access Selection/Layout Math,
 * Nudge Polynomial Sampling & Arc Geometry, and Level-Window Bounds Math.
 *
 * Compiled into `__XenCore` (`__XenTs_quickAccessAndNudgeMath`).
 * Preserves exact behavioral parity with `src/mix/03b_one_shot_assignments_and_worker.js`.
 */

import type { NudgeMotion } from './materialPlayer';
import type { FillRole, OneShotSlot } from './oneShotFills';

export type SelectableQuickLaneField = 'rootFollowLoopActive' | 'drumActive' | 'bassActive';

export interface QuickSelectionView {
  empty: boolean;
  busOn: boolean;
}

export interface QuickSelectionParamsLike {
  rootFollowLoopActive?: boolean;
  drumActive?: boolean;
  bassActive?: boolean;
  xenQuickTileStateV1?: Readonly<Record<string, Partial<QuickSelectionView> | undefined>>;
}

export interface OneShotSettingsValues {
  name?: unknown;
  volume?: unknown;
  pan?: unknown;
  pitch?: unknown;
  samplePlaybackLengthSec?: unknown;
}

export interface TransferFillPlanOk {
  ok: true;
  item: OneShotSlot;
  copy: number;
}

export interface TransferFillPlanErr {
  ok: false;
  reason: string;
}

export type TransferFillPlanResult = TransferFillPlanOk | TransferFillPlanErr;

export interface QuickGridEntryLike {
  kind?: string;
  gridProfile?: {
    bassEnabled?: boolean;
    bassConfig?: {
      bassUsesGrid?: boolean;
    } | null;
  } | null;
}

export interface QuickItemKindLike {
  kind?: string;
}

export interface QuickSavedSessionLike {
  items?: readonly QuickItemKindLike[] | null;
}

export interface NudgeArcGeometry {
  applied: number;
  target: number;
  intensity: number;
  top: number;
  path: string;
}

export interface LevelWindowBounds {
  min: number;
  max: number;
}

export const VALID_ONE_SHOT_KINDS: ReadonlySet<string> = new Set([
  'material',
  'rootFollow',
  'drum',
  'instrumentSample',
  'instrumentRendered',
]);

export const QUICK_SELECTABLE_LANES: Readonly<Record<string, SelectableQuickLaneField>> =
  Object.freeze({
    rootFollow: 'rootFollowLoopActive',
    drum: 'drumActive',
    bass: 'bassActive',
  });

export const LOOP_HOTKEYS: readonly string[] = Object.freeze([
  'A',
  'S',
  'D',
  'F',
  'G',
  'H',
  'J',
  'K',
  'L',
]);

const PARAM_RANGES: Readonly<Record<'volume' | 'pan' | 'pitch', readonly [number, number]>> = {
  volume: [0, 2],
  pan: [-1, 1],
  pitch: [-24, 24],
};

function isValidRoleAndIndex(
  slots: readonly OneShotSlot[],
  role: string,
  index: number
): boolean {
  return (
    (role === 'melodic' || role === 'drum') &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < slots.length
  );
}

/* ---- One-Shot Fill Assignment & Validation ---- */

export function oneShotSessionKey(id: string | null | undefined): string {
  return id ? 'session:' + String(id) : 'working';
}

export function oneShotFillRole(kind: string): FillRole {
  return kind === 'drum' ? 'drum' : 'melodic';
}

export function createAssignedOneShotSlot(
  existing: readonly OneShotSlot[],
  entry: Partial<OneShotSlot> | null | undefined,
  role: FillRole,
  isTransferValid: (candidate: unknown) => boolean
): OneShotSlot | null {
  if (
    !entry ||
    typeof entry.kind !== 'string' ||
    !VALID_ONE_SHOT_KINDS.has(entry.kind) ||
    typeof entry.id !== 'string' ||
    !entry.id ||
    typeof entry.name !== 'string'
  ) {
    return null;
  }
  if (existing.some((item) => item.kind === entry.kind && item.id === entry.id)) return null;
  if (existing.length >= 12) return null;
  if (entry.kind === 'instrumentSample' || entry.kind === 'instrumentRendered') {
    if (role !== 'melodic' || !isTransferValid(entry)) return null;
    return { ...(entry as OneShotSlot) };
  }
  return {
    kind: entry.kind,
    id: entry.id,
    name: entry.name,
    playbackRole: 'one-shot',
    volume: 1,
    pan: 0,
    ...(role === 'melodic' ? { pitch: 0 } : {}),
  };
}

export function planIndependentTransferFill(
  slots: readonly OneShotSlot[],
  source: OneShotSlot | null | undefined,
  sessionId: string | null | undefined,
  isTransferValid: (candidate: unknown) => boolean
): TransferFillPlanResult {
  if (
    !sessionId ||
    !source ||
    (source.kind !== 'instrumentSample' && source.kind !== 'instrumentRendered') ||
    !isTransferValid(source)
  ) {
    return { ok: false, reason: 'Instrument source or saved Session is invalid.' };
  }
  if (slots.length >= 12) {
    return {
      ok: false,
      reason:
        'Melodic Fills already contains 12 entries. Remove an existing Fill before adding another.',
    };
  }
  const used = new Set(
    slots.filter((item) => item?.kind === source.kind).map((item) => item.id)
  );
  let copy = 1;
  let uid = source.id;
  while (used.has(uid) && copy < 13) {
    copy += 1;
    uid = source.id + '~' + copy;
  }
  if (used.has(uid)) {
    return { ok: false, reason: 'No free Melodic Fill instance identifier.' };
  }
  const item: OneShotSlot =
    copy === 1
      ? { ...source }
      : { ...source, id: uid, name: (source.name.slice(0, 232) + ' · ' + copy).slice(0, 240) };
  if (!isTransferValid(item)) {
    return { ok: false, reason: 'The instrument cannot be represented as an independent Fill.' };
  }
  return { ok: true, item, copy };
}

export function validateOneShotParamPatch(
  slots: readonly OneShotSlot[],
  role: string,
  index: number,
  param: string,
  value: unknown
): OneShotSlot | null {
  if (!isValidRoleAndIndex(slots, role, index)) return null;
  if (param !== 'volume' && param !== 'pan' && param !== 'pitch') return null;
  if (role === 'drum' && param === 'pitch') return null;
  const parsed = Number(value);
  const [min, max] = PARAM_RANGES[param];
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return {
    ...slots[index],
    [param]: param === 'pitch' ? Math.round(parsed) : parsed,
  };
}

export function validateOneShotSettingsPatch(
  slots: readonly OneShotSlot[],
  role: string,
  index: number,
  expectedKind: string,
  expectedId: string,
  values: OneShotSettingsValues | null | undefined
): OneShotSlot | null {
  if (!isValidRoleAndIndex(slots, role, index)) return null;
  const item = slots[index];
  if (!item || item.kind !== expectedKind || item.id !== expectedId) return null;
  if (!values || typeof values.name !== 'string') return null;
  const name = values.name.trim();
  if (!name || name.length > 100 || /[\x00-\x1f\x7f]/.test(name)) return null;

  const volume = Number(values.volume);
  const pan = Number(values.pan);
  const pitch = Number(values.pitch);
  if (
    !Number.isFinite(volume) ||
    volume < 0 ||
    volume > 2 ||
    !Number.isFinite(pan) ||
    pan < -1 ||
    pan > 1 ||
    (role === 'melodic' && (!Number.isInteger(pitch) || pitch < -24 || pitch > 24))
  ) {
    return null;
  }

  const isNative = item.kind === 'instrumentSample' || item.kind === 'instrumentRendered';
  const rawLength = values.samplePlaybackLengthSec;
  if (
    isNative &&
    rawLength !== null &&
    (item.kind === 'instrumentRendered' ||
      typeof rawLength !== 'number' ||
      !Number.isFinite(rawLength) ||
      rawLength < 0.05 ||
      rawLength > 600)
  ) {
    return null;
  }

  return {
    ...item,
    name,
    volume,
    pan,
    ...(role === 'melodic' ? { pitch } : {}),
    ...(isNative
      ? {
          samplePlaybackLengthSec:
            item.kind === 'instrumentRendered'
              ? null
              : typeof rawLength === 'number'
                ? rawLength
                : null,
        }
      : {}),
  };
}

export function validateOneShotColorPatch(
  slots: readonly OneShotSlot[],
  role: string,
  index: number,
  channel: string,
  value: unknown
): OneShotSlot | null {
  if (!isValidRoleAndIndex(slots, role, index)) return null;
  if (
    (channel !== 'border' && channel !== 'background') ||
    typeof value !== 'string' ||
    !/^#[0-9a-f]{6}$/i.test(value)
  ) {
    return null;
  }
  const prop = channel === 'border' ? 'fillFrame' : 'fillPlate';
  return { ...slots[index], [prop]: value.toLowerCase() };
}

export function buildResetOneShotColorSlot(
  slots: readonly OneShotSlot[],
  role: string,
  index: number
): OneShotSlot | null {
  if (!isValidRoleAndIndex(slots, role, index)) return null;
  const next: OneShotSlot = { ...slots[index] };
  delete next.fillFrame;
  delete next.fillPlate;
  return next;
}

export function computeOneShotBarSeconds(bpm: unknown, beatsPerBar: unknown = 4): number {
  const tempo = Number(bpm);
  const beats = Number(beatsPerBar);
  if (!(tempo > 0 && tempo <= 1000 && Number.isFinite(beats) && beats > 0 && beats <= 32)) {
    throw Error('Invalid Live Room musical clock');
  }
  return (60 * beats) / tempo;
}

/* ---- Quick Access Selection, Layout & Metadata ---- */

export function resolveQuickSelectionView(
  params: QuickSelectionParamsLike | null | undefined,
  kind: string
): QuickSelectionView {
  const field = QUICK_SELECTABLE_LANES[kind];
  if (!field) return { empty: false, busOn: false };
  const saved = params?.xenQuickTileStateV1?.[kind];
  const empty = saved?.empty === true && params?.[field] !== true;
  return { empty, busOn: empty ? saved?.busOn === true : params?.[field] === true };
}

export function buildQuickSelectionPatch(
  params: QuickSelectionParamsLike,
  kind: string,
  state: QuickSelectionView
): Record<string, unknown> {
  const field = QUICK_SELECTABLE_LANES[kind];
  return {
    [field]: !!state.busOn && !state.empty,
    xenQuickTileStateV1: {
      ...(params.xenQuickTileStateV1 ?? {}),
      [kind]: { empty: !!state.empty, busOn: !!state.busOn },
    },
  };
}

export function areQuickEntriesEqual(
  a: Readonly<Record<string, unknown>> | null | undefined,
  b: Readonly<Record<string, unknown>> | null | undefined
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const keysA = Object.keys(a);
  if (keysA.length !== Object.keys(b).length) return false;
  for (const key of keysA) {
    if (a[key] !== b[key]) return false;
  }
  return true;
}

export function formatLoopHotkeySuffix(index: unknown): string {
  return typeof index === 'number' &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < LOOP_HOTKEYS.length
    ? ' (' + LOOP_HOTKEYS[index] + ')'
    : '';
}

function readNestedBars(obj: Record<string, unknown>, key: string): unknown {
  const child = obj[key];
  if (child && typeof child === 'object') {
    return (child as Record<string, unknown>).bars;
  }
  return undefined;
}

export function extractTimedBarsFromRecord(record: unknown): number | null {
  if (!record || typeof record !== 'object') return null;
  const obj = record as Record<string, unknown>;
  const values: unknown[] = [
    obj.bars,
    obj.barCount,
    obj.loopBars,
    obj.durationBars,
    readNestedBars(obj, 'loopComposer'),
    readNestedBars(obj, 'composer'),
    readNestedBars(obj, 'pattern'),
    readNestedBars(obj, 'material'),
    readNestedBars(obj, 'config'),
  ];
  for (const raw of values) {
    const parsed = Number(raw);
    if (
      raw !== undefined &&
      raw !== null &&
      raw !== '' &&
      Number.isInteger(parsed) &&
      parsed >= 1 &&
      parsed <= 1024
    ) {
      return parsed;
    }
  }
  return null;
}

export function hasQuickBassGrid(entry: QuickGridEntryLike | null | undefined): boolean {
  return (
    entry?.kind === 'grid' &&
    entry.gridProfile?.bassEnabled === true &&
    entry.gridProfile?.bassConfig?.bassUsesGrid !== false
  );
}

export function computeQuickGlobalRows(
  savedSessions: readonly QuickSavedSessionLike[] | null | undefined,
  liveItems: readonly QuickItemKindLike[] | null | undefined
): number {
  let maximum = 5;
  const inspect = (items: readonly QuickItemKindLike[] | null | undefined): void => {
    if (!Array.isArray(items)) return;
    const counts: Record<string, number> = {
      grid: 0,
      material: 0,
      rootFollow: 0,
      drum: 0,
      bass: 0,
    };
    for (const item of items) {
      if (item && typeof item.kind === 'string' && Object.prototype.hasOwnProperty.call(counts, item.kind)) {
        counts[item.kind] += 1;
      }
    }
    for (const count of Object.values(counts)) {
      if (count > maximum) maximum = count;
    }
  };
  for (const session of Array.isArray(savedSessions) ? savedSessions : []) {
    inspect(session?.items);
  }
  inspect(liveItems);
  return maximum;
}

export function computeQuickRowsPx(rows: number): number {
  const safeRows = Math.max(5, rows);
  return 34 * safeRows + 5 * (safeRows - 1);
}

export function findMetaSessionNeighbor<TRow extends { id: string }>(
  meta: { saved?: readonly TRow[]; activePalette?: { id?: string | null } | null } | null | undefined,
  step: number
): TRow | null {
  const rows = meta?.saved ?? [];
  if (rows.length < 2) return null;
  const index = rows.findIndex((row) => row.id === meta?.activePalette?.id);
  const target =
    index < 0
      ? step < 0
        ? rows.length - 1
        : 0
      : (index + (step < 0 ? -1 : 1) + rows.length) % rows.length;
  return rows[target] ?? null;
}

export function formatQuickCollapseArrow(collapsed: unknown): '<' | '>' {
  return collapsed ? '<' : '>';
}

/* ---- Nudge Motion Polynomial, Coarse Bar Offset & Arc Geometry ---- */

export function sampleNudgeMotion(motion: NudgeMotion, audioNow: number): NudgeMotion {
  const curve = motion.curve;
  if (!motion.active || motion.feel === 'hard' || !curve) return motion;
  const elapsed = Math.max(
    0,
    Math.min(curve.duration, curve.elapsed + Math.max(0, audioNow - motion.audioTime))
  );
  const u = elapsed / curve.duration;
  const phase =
    elapsed === curve.duration
      ? curve.end
      : curve.c0 + u * (curve.c1 + u * (curve.c2 + u * (curve.c3 + u * (curve.c4 + u * curve.c5))));
  const rate =
    elapsed === curve.duration
      ? 1
      : 1 +
        (curve.beat / curve.duration) *
          (curve.c1 + u * (2 * curve.c2 + u * (3 * curve.c3 + u * (4 * curve.c4 + 5 * u * curve.c5))));
  return { ...motion, phase, rate };
}

export function computeNudgeCoarseOffset(att: unknown): number {
  const a = Number(att) || 0;
  return Math.sign(a) * 4 * Math.floor((Math.abs(a) + 2 - 1e-9) / 4);
}

export function computeNudgeArcGeometry(motion: NudgeMotion, scope: unknown): NudgeArcGeometry {
  const span = Math.max(0.001, Number(scope) || 0.25);
  const x = (attack: number): number => Math.max(0, Math.min(100, 50 + (50 * attack) / span));
  const applied = x(-motion.phase);
  const target = x(-motion.target);
  const delta = motion.rate - 1;
  const intensity = Math.max(0, Math.min(1, Math.abs(delta) / (delta < 0 ? 0.5 : 1)));
  const bend = intensity * intensity * intensity * (10 + intensity * (-15 + 6 * intensity));
  const lift = motion.feel === 'hard' ? 0 : 4.5 * bend * (delta < 0 ? 1 : -1);
  const y = 8.5 + lift;
  const distance = target - applied;
  return {
    applied,
    target,
    intensity,
    top: 5 + lift,
    path:
      'M ' +
      applied +
      ' ' +
      y +
      ' C ' +
      (applied + distance / 3) +
      ' ' +
      y +
      ' ' +
      (applied + (distance * 2) / 3) +
      ' ' +
      (8.5 + lift / 2) +
      ' ' +
      target +
      ' 8.5',
  };
}

export function computeLevelWindowBounds(
  min: unknown,
  max: unknown,
  value: unknown,
  vertical: unknown,
  center: unknown
): LevelWindowBounds {
  const lo = Number(min);
  const hi = Number(max);
  const full = Math.max(0, hi - lo);
  const t = Math.max(-1, Math.min(1, Number(vertical) || 0));
  const span = full * Math.pow(2, -3.5 * (1 - t));
  const anchor = typeof center === 'number' && Number.isFinite(center) ? center : Number(value) || 0;
  const left = Math.max(lo, Math.min(hi - span, anchor - span / 2));
  return { min: left, max: left + span };
}
