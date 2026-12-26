/* TS-MOD-13: what Root Follow gives up while audio is under load.
     1. pressure     held for a moment after a peak, so that the limits do not flicker
     2. density      fewer grains and fewer notes, spread fairly over the tracks
     3. root pitch   changes only on a coarse grid
   Originals (origin/reference/ts-400.2): src/features/xensonar/rootFollow/rootFollowCrisisRenderPolicy.ts,
     src/features/xensonar/performanceCrisis/crisisQuantizationFallbackPolicy.ts. The pressure hold is newer than the original.
   There is one fixed policy. Its presets lived in a panel that is gone. The handling of late windows is gone too: the scheduler never
     plans a window closer than its lead (`nextWindowTime` in rootFollowMaterial.ts).
   Zone: WARM (once per scheduler tick; no DOM). */

import { clampFinite } from '../core/numeric';
import { sanitizeGranularSettings } from './granularBridgeMath';

const HOLD_FROM_PRESSURE = 0.72;
const HOLD_SEC = 1.25;
const SHED_FROM_PRESSURE = 0.54;
const SHED_FULLY_AT_PRESSURE = 0.98;
const MAX_DENSITY_LOSS = 0.12;
const FULL_DENSITY = 0.997;
const STALE_EVENT_SEC = 0.096;

/* ============================================================================
 * 1. Pressure
 * ========================================================================== */

export interface PressureHold {
  holdUntilSec: number;
  heldPressure: number;
}

/** The pressure to act on: after a peak it falls off over a good second instead of at once. */
export function holdPressure(pressureBias: number, nowSec: number, hold: PressureHold): number {
  const pressure = clampFinite(pressureBias, 0, 1);
  if (pressure >= HOLD_FROM_PRESSURE) {
    hold.holdUntilSec = nowSec + HOLD_SEC;
    hold.heldPressure = Math.max(hold.heldPressure, pressure);
    return pressure;
  }
  if (nowSec < hold.holdUntilSec && hold.heldPressure > 0) {
    const share = clampFinite((hold.holdUntilSec - nowSec) / HOLD_SEC, 0, 1);
    return Math.max(pressure, SHED_FROM_PRESSURE + (hold.heldPressure - SHED_FROM_PRESSURE) * share);
  }
  hold.holdUntilSec = 0;
  hold.heldPressure = 0;
  return pressure;
}

/* ============================================================================
 * 2. Density
 * ========================================================================== */

/** 1 without load, down to 0.88 at full pressure. */
export function densityUnderLoad(pressureBias: number): number {
  const x = clampFinite((clampFinite(pressureBias, 0, 1) - SHED_FROM_PRESSURE) / (SHED_FULLY_AT_PRESSURE - SHED_FROM_PRESSURE), 0, 1);
  return 1 - MAX_DENSITY_LOSS * (x * x * (3 - 2 * x));
}

type GranularSettings = ReturnType<typeof sanitizeGranularSettings>;

/** Fewer grains, farther apart. */
export function thinGranularSettings(settings: GranularSettings, density: number): GranularSettings {
  if (density >= FULL_DENSITY) return settings;
  return sanitizeGranularSettings(
    {
      ...settings,
      preset: 'custom',
      powerMode: 'custom',
      microDensity: Number((settings.microDensity * density).toFixed(3)),
      maxGrainsPerWindow: Math.max(4, Math.round(settings.maxGrainsPerWindow * density)),
      stepMs: Math.round(settings.stepMs / density),
    },
    settings.qualityMode === 'fragment' ? 'grainy' : 'flowing'
  );
}

/** Drops notes that are too late. Under load it also drops some of the rest, taking turns between the classes so that none falls silent. */
export function thinDirectEvents<T>(input: {
  readonly events: readonly T[];
  readonly density: number;
  readonly nowSec: number;
  readonly getEventTime: (event: T) => number;
  readonly getEventClass: (event: T) => string;
}): T[] {
  const { events, density, getEventTime, getEventClass } = input;
  if (events.length <= 1) return [...events];
  const fresh = events.filter((event) => !(getEventTime(event) < input.nowSec - STALE_EVENT_SEC));
  const kept = fresh.length > 0 ? fresh : events.slice(-1);
  if (density >= FULL_DENSITY) return kept;

  const classes = new Map<string, T[]>();
  for (const event of kept) {
    const name = getEventClass(event);
    const list = classes.get(name);
    if (list) list.push(event);
    else classes.set(name, [event]);
  }
  const budget = Math.max(1, Math.ceil(kept.length * density), classes.size);
  const chosen = new Set<T>();
  for (let turn = 0; chosen.size < budget; turn += 1) {
    for (const list of classes.values()) if (turn < list.length && chosen.size < budget) chosen.add(list[turn]);
    if (turn >= kept.length) break;
  }
  return kept.filter((event) => chosen.has(event));
}

/* ============================================================================
 * 3. Root pitch
 * ========================================================================== */

export interface HeldRootState {
  value: number | null;
  lastAcceptedTimeSec: number | null;
}

/** Under load the root pitch changes only on a grid of 1/32 bar (from pressure 0.72) or 1/16 bar (from 0.94). */
export function holdRootUnderPressure(input: {
  readonly liveHz: number;
  readonly nowSec: number;
  readonly anchorSec: number;
  readonly bpm: number;
  readonly pressureBias: number;
  readonly state: HeldRootState;
}): { value: number; held: boolean; onGrid: boolean } {
  const { state, nowSec, anchorSec } = input;
  const pressure = clampFinite(input.pressureBias, 0, 1);
  const onGrid = pressure >= 0.72;
  const live = Number.isFinite(input.liveHz) ? input.liveHz : (state.value ?? 220);
  if (onGrid && state.value !== null && state.lastAcceptedTimeSec !== null && Number.isFinite(state.lastAcceptedTimeSec)) {
    const stepSec = 240 / clampFinite(input.bpm, 20, 320) / (pressure >= 0.94 ? 16 : 32);
    const stepAt = (timeSec: number): number => Math.floor((timeSec - anchorSec) / stepSec);
    if (stepAt(nowSec) <= stepAt(state.lastAcceptedTimeSec)) return { value: state.value, held: true, onGrid };
  }
  state.value = live;
  state.lastAcceptedTimeSec = nowSec;
  return { value: live, held: false, onGrid };
}
