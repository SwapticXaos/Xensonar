/* TS-MOD-13: Root-Follow Pressure-Adaptive Load Shedding & Late-Slice Resync Policy.
   BDAR evolutionary recombination combining:
   - Historical donor A (origin/reference/ts-400.2:
     src/features/xensonar/rootFollow/rootFollowCrisisRenderPolicy.ts):
     clean domain contracts & algorithms (buildRootFollowCrisisRenderEnvelope,
     applyRootFollowCrisisDensityToGranularSettings, resolveRootFollowLateWindowStart,
     limitRootFollowDirectEventsUnderCrisis).
   - Post-September main carrier innovation (src/audio/02_rfl_worklet.js `_be`):
     applyPressureBiasHysteresisHold (hysteresis hold-and-decay so pressure shedding
     does not chatter across the 0.72 trigger threshold).
   Built by tools/ts_module.cjs into __XenTs_rootFollowCrisisPolicy.
   Zone: WARM (control-rate scheduler/window planning; zero DOM reads/writes). */

import { clampFinite as clampCrisisNumber } from '../core/numeric';
export { clampFinite as clampCrisisNumber } from '../core/numeric';

export type CrisisCatchUpStrategy = 'short-catch-up' | 'smear' | 'jump' | 'drop' | 'freeze';

export interface RootFollowRuntimePolicyLike {
  readonly densityReductionUnderLoad?: number;
  readonly lateGrainStrategy?: CrisisCatchUpStrategy;
  readonly staleWindowMs?: number;
  readonly preventCatchUpStorm?: boolean;
  readonly sourcePresetId?: string;
}

export interface RootFollowCrisisRenderEnvelope {
  readonly pressure: number;
  readonly densityScale: number;
  readonly densityReduction: number;
  readonly lateGrainStrategy: CrisisCatchUpStrategy;
  readonly staleWindowMs: number;
  readonly preventCatchUpStorm: boolean;
  readonly sourcePresetId: string;
}

export interface PressureBiasHysteresisState {
  holdUntilSec: number;
  heldPressure: number;
}

export interface PressureBiasHysteresisInput {
  readonly pressureBias: number;
  readonly currentTimeSec: number;
  readonly state: PressureBiasHysteresisState;
  readonly triggerPressure?: number;
  readonly holdSec?: number;
}

export interface RootFollowGranularSettingsLike {
  readonly preset?: string;
  readonly powerMode?: string;
  readonly microDensity: number;
  readonly maxGrainsPerWindow: number;
  readonly stepMs: number;
  readonly qualityMode?: string;
  readonly [key: string]: unknown;
}

export type RootFollowLateWindowAction =
  | 'on-time'
  | 'short-catch-up'
  | 'smear-late-window'
  | 'jump-current'
  | 'stale-drop-resync'
  | 'freeze-resync';

export interface RootFollowLateWindowDecision {
  readonly nextSliceStart: number;
  readonly action: RootFollowLateWindowAction;
  readonly lateByMs: number;
  readonly stale: boolean;
}

export interface RootFollowGridSliceQuery {
  readonly transportAnchor: number;
  readonly stepSec: number;
  readonly earliestStart: number;
}

/** Hermite smoothstep from edge0 to edge1 evaluated at value. */
export function crisisSmoothstep(edge0: number, edge1: number, value: number): number {
  if (edge0 === edge1) return value >= edge1 ? 1 : 0;
  const x = clampCrisisNumber((value - edge0) / (edge1 - edge0), 0, 1);
  return x * x * (3 - 2 * x);
}

/**
 * Post-September main carrier innovation (`_be`):
 * Applies hysteresis hold-and-decay to audio pressure bias so shedding does not chatter.
 */
export function applyPressureBiasHysteresisHold(input: PressureBiasHysteresisInput): number {
  const pressure = clampCrisisNumber(input.pressureBias, 0, 1);
  const nowSec = Number.isFinite(input.currentTimeSec) ? input.currentTimeSec : 0;
  const trigger = clampCrisisNumber(input.triggerPressure ?? 0.72, 0.54, 1);
  const holdSec = clampCrisisNumber(input.holdSec ?? 1.25, 0.25, 3);
  if (pressure >= trigger) {
    input.state.holdUntilSec = nowSec + holdSec;
    input.state.heldPressure = Math.max(input.state.heldPressure, pressure);
    return pressure;
  }
  if (nowSec < input.state.holdUntilSec && input.state.heldPressure > 0) {
    const remaining = clampCrisisNumber((input.state.holdUntilSec - nowSec) / holdSec, 0, 1);
    const decayed = 0.54 + (input.state.heldPressure - 0.54) * remaining;
    return Math.max(pressure, decayed);
  }
  input.state.holdUntilSec = 0;
  input.state.heldPressure = 0;
  return pressure;
}

/** Maps current pressure bias + runtime policy into a grain density scale in [0.34, 1.0]. */
export function buildRootFollowCrisisRenderEnvelope(args: {
  readonly policy: RootFollowRuntimePolicyLike | null | undefined;
  readonly pressureBias: number;
}): RootFollowCrisisRenderEnvelope {
  const pressure = clampCrisisNumber(args.pressureBias, 0, 1);
  const policy = args.policy;
  const densityReduction = clampCrisisNumber(policy?.densityReductionUnderLoad ?? 0, 0, 0.85);
  const densityPressure = crisisSmoothstep(0.54, 0.98, pressure);
  const densityScale = clampCrisisNumber(1 - densityReduction * densityPressure, 0.34, 1);
  return {
    pressure,
    densityScale,
    densityReduction,
    lateGrainStrategy: policy?.lateGrainStrategy ?? 'short-catch-up',
    staleWindowMs: clampCrisisNumber(policy?.staleWindowMs ?? 38, 8, 160),
    preventCatchUpStorm: policy?.preventCatchUpStorm ?? true,
    sourcePresetId: policy?.sourcePresetId ?? 'balanced',
  };
}

/** Scales granular density, max grains, and step spacing down under load. */
export function applyRootFollowCrisisDensityToGranularSettings<
  T extends RootFollowGranularSettingsLike
>(
  args: {
    readonly settings: T;
    readonly envelope: RootFollowCrisisRenderEnvelope;
  },
  normalizeSettings: (next: T, modeHint: 'grainy' | 'flowing') => T
): T {
  const { settings, envelope } = args;
  if (envelope.densityReduction <= 0.001 || envelope.densityScale >= 0.997) return settings;
  const densityScale = envelope.densityScale;
  return normalizeSettings(
    {
      ...settings,
      preset: 'custom',
      powerMode: 'custom',
      microDensity: Number((settings.microDensity * densityScale).toFixed(3)),
      maxGrainsPerWindow: Math.max(4, Math.round(settings.maxGrainsPerWindow * densityScale)),
      stepMs: Math.round(settings.stepMs / Math.max(0.52, densityScale)),
    },
    settings.qualityMode === 'fragment' ? 'grainy' : 'flowing'
  );
}

/**
 * Resolves a late granular slice start according to policy (`drop`, `freeze`, `jump`, `smear`,
 * or `short-catch-up`) while preventing catch-up bursts after main-thread stalls.
 */
export function resolveRootFollowLateWindowStart(
  args: {
    readonly nextSliceStart: number;
    readonly currentTime: number;
    readonly transportAnchor: number;
    readonly stepSec: number;
    readonly minimumLeadInSec: number;
    readonly envelope: RootFollowCrisisRenderEnvelope;
  },
  firstSliceOnGridAtOrAfter: (query: RootFollowGridSliceQuery) => number
): RootFollowLateWindowDecision {
  const safeStart = args.currentTime + Math.max(0.004, args.minimumLeadInSec);
  const lateBySec = Math.max(0, safeStart - args.nextSliceStart);
  const lateByMs = Math.round(lateBySec * 10000) / 10;

  if (lateBySec <= 0.0005) {
    return { nextSliceStart: args.nextSliceStart, action: 'on-time', lateByMs: 0, stale: false };
  }
  if (lateByMs > args.envelope.staleWindowMs || args.envelope.lateGrainStrategy === 'drop') {
    return {
      nextSliceStart: firstSliceOnGridAtOrAfter({
        transportAnchor: args.transportAnchor,
        stepSec: args.stepSec,
        earliestStart: safeStart,
      }),
      action: 'stale-drop-resync',
      lateByMs,
      stale: true,
    };
  }
  if (args.envelope.lateGrainStrategy === 'freeze') {
    return {
      nextSliceStart: firstSliceOnGridAtOrAfter({
        transportAnchor: args.transportAnchor,
        stepSec: args.stepSec,
        earliestStart: safeStart,
      }),
      action: 'freeze-resync',
      lateByMs,
      stale: false,
    };
  }
  if (args.envelope.lateGrainStrategy === 'jump') {
    return {
      nextSliceStart: firstSliceOnGridAtOrAfter({
        transportAnchor: args.transportAnchor,
        stepSec: args.stepSec,
        earliestStart: safeStart,
      }),
      action: 'jump-current',
      lateByMs,
      stale: false,
    };
  }
  if (args.envelope.lateGrainStrategy === 'smear') {
    return {
      nextSliceStart: Math.max(args.currentTime + 0.006, args.nextSliceStart + lateBySec * 0.5),
      action: 'smear-late-window',
      lateByMs,
      stale: false,
    };
  }
  if (args.envelope.preventCatchUpStorm && lateByMs > args.envelope.staleWindowMs * 0.5) {
    return {
      nextSliceStart: firstSliceOnGridAtOrAfter({
        transportAnchor: args.transportAnchor,
        stepSec: args.stepSec,
        earliestStart: safeStart,
      }),
      action: 'stale-drop-resync',
      lateByMs,
      stale: true,
    };
  }
  return {
    nextSliceStart: Math.max(args.currentTime + 0.006, args.nextSliceStart),
    action: 'short-catch-up',
    lateByMs,
    stale: false,
  };
}

/** Filters stale scheduled events and thins excess events round-robin by class under load. */
export function limitRootFollowDirectEventsUnderCrisis<T>(args: {
  readonly events: readonly T[];
  readonly envelope: RootFollowCrisisRenderEnvelope;
  readonly getEventTime: (event: T) => number;
  readonly currentTime: number;
  readonly getEventClass?: (event: T) => string;
}): T[] {
  const events = [...args.events];
  if (events.length <= 1) return events;

  const staleCutoff = args.currentTime - args.envelope.staleWindowMs / 1000;
  const fresh = events.filter((ev) => {
    const t = args.getEventTime(ev);
    return !Number.isFinite(t) || t >= staleCutoff;
  });
  const source = fresh.length > 0 ? fresh : events.slice(-1);
  if (args.envelope.densityScale >= 0.997) return source;

  const maxEvents = Math.max(1, Math.ceil(source.length * args.envelope.densityScale));
  if (!args.getEventClass) return source.slice(0, maxEvents);

  const groups = new Map<string, T[]>();
  for (const ev of source) {
    const key = args.getEventClass(ev);
    const list = groups.get(key) ?? [];
    list.push(ev);
    groups.set(key, list);
  }
  const selected = new Set<T>();
  const budget = Math.max(maxEvents, groups.size);
  for (let index = 0; selected.size < budget; index += 1) {
    let found = false;
    for (const list of groups.values()) {
      if (list[index] && selected.size < budget) {
        selected.add(list[index]);
        found = true;
      }
    }
    if (!found) break;
  }
  return source.filter((ev) => selected.has(ev));
}

/** The one policy the app runs with. (Presets for it existed in a panel that is gone.) */
export const ROOT_FOLLOW_POLICY = Object.freeze({
  sourcePresetId: 'balanced',
  densityReductionUnderLoad: 0.12,
  lateGrainStrategy: 'smear',
  staleWindowMs: 96,
  preventCatchUpStorm: true,
  voiceEngineMode: 'legacy',
} satisfies RootFollowRuntimePolicyLike & { voiceEngineMode: string });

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
  const pressure = clampCrisisNumber(input.pressureBias, 0, 1);
  const onGrid = pressure >= 0.72;
  const live = Number.isFinite(input.liveHz) ? input.liveHz : (state.value ?? 220);
  if (onGrid && state.value !== null && state.lastAcceptedTimeSec !== null && Number.isFinite(state.lastAcceptedTimeSec)) {
    const stepSec = 240 / clampCrisisNumber(input.bpm, 20, 320) / (pressure >= 0.94 ? 16 : 32);
    const stepAt = (timeSec: number): number => Math.floor((timeSec - anchorSec) / stepSec);
    if (stepAt(nowSec) <= stepAt(state.lastAcceptedTimeSec)) return { value: state.value, held: true, onGrid };
  }
  state.value = live;
  state.lastAcceptedTimeSec = nowSec;
  return { value: live, held: false, onGrid };
}
