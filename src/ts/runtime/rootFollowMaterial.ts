/* TS-MOD-35: how a Root-Follow material loop is cut into windows.
   The loop follows the root pitch without changing its length. The scheduler asks for the next short windows; each window reads the
   loop at its place in the cycle and plays it at the rate that gives the wanted pitch.
     1. clock      length and start of one cycle; impulse raster can squeeze a cycle into its slot or mute parts of it
     2. pitch      the root glides instead of jumping
     3. windows    which piece of the loop sounds when
   This is the main-thread path. A resident worklet plays the loop when it can (05a_resident_raw_cache_and_grain_sync.js); this one
   covers impulse raster, cycles shorter than a quarter second and the time until the worklet is ready.

   Originals (origin/reference/ts-400.2): src/features/xensonar/rootFollow/{rootFollowMaterialRenderer,rootFollowMaterialRenderPlan,
     rootFollowMaterialImpulseRasterRuntime,rootFollowMicroCutSafety}.ts
   Production source: `Fye` (src/audio/03_rfl_transport_legacy.js), `Sye` (02_rfl_worklet.js), `rs`, `QV`, `w3`, `R3`
     (01c_rfl_preview_and_parallel_runtime.js).
   Left out: the worklet trial modes (`voiceEngineMode` had one value), the native desktop hand-over (never connected) and the event
     log (never read).
   Correction to the production code: while the tempo glides, a window knew its place in the cycle in gliding time, but how much of the
     cycle was left in constant time. At the end of the loop, windows were cut too early or ran past it. Both now use gliding time.
   Zone: HOT-safe (pure numbers, once per scheduler tick). */

import { clampNum, finiteOr } from '../core/numeric';

/** Shorter cycles cannot be played by windows. */
export const MIN_CYCLE_SEC = 0.025;
const MIN_WINDOW_SEC = 0.006;
const LOWEST_ROOT_HZ = 27.5;
const HIGHEST_ROOT_HZ = 3520;

export const clampRootHz = (hz: number): number => clampNum(hz, LOWEST_ROOT_HZ, HIGHEST_ROOT_HZ);

/* ============================================================================
 * 1. Clock
 * ========================================================================== */

export interface ImpulseWindow {
  bypass?: boolean;
  clockMode: string;
  slotStartSec: number;
  slotEndSec: number;
  slotDurationSec: number;
  rootFollowWindowStartSec: number;
  rootFollowWindowDurationSec: number;
}

export interface MaterialClock {
  cycleSec: number;
  anchorSec: number;
  /** No window may sound after this time. */
  endSec: number;
}

const cycleOr = (value: number, fallback: number): number => Math.max(MIN_CYCLE_SEC, finiteOr(value, fallback));

/** The cycle a raster slot asks for, before the lower limit applies. */
export const requestedCycleSec = (cycleSec: number, slot: ImpulseWindow | null): number => {
  if (!slot) return cycleSec;
  return slot.clockMode === 'mute-pattern' ? Number(slot.rootFollowWindowDurationSec) : Math.min(cycleSec, Number(slot.slotDurationSec));
};

export function resolveMaterialClock(cycleSec: number, transportAnchorSec: number, slot: ImpulseWindow | null): MaterialClock {
  const cycle = cycleOr(cycleSec, 0.25);
  const anchorSec = finiteOr(transportAnchorSec, 0);
  if (!slot) return { cycleSec: cycle, anchorSec, endSec: Infinity };
  const slotCycle = cycleOr(requestedCycleSec(cycle, slot), cycle);
  return {
    cycleSec: slotCycle,
    anchorSec: finiteOr(slot.clockMode === 'mute-pattern' ? slot.rootFollowWindowStartSec : slot.slotStartSec, anchorSec),
    endSec: finiteOr(slot.slotEndSec, anchorSec + slotCycle),
  };
}

/** First point of the grid (anchor + n · step) at or after a time. */
export function firstGridTime(query: { transportAnchor: number; stepSec: number; earliestStart: number }): number {
  const step = Math.max(0.001, finiteOr(query.stepSec, 0.024));
  const anchor = finiteOr(query.transportAnchor, 0);
  const earliest = finiteOr(query.earliestStart, anchor);
  if (earliest <= anchor) return anchor;
  return anchor + Math.max(0, Math.ceil((earliest - anchor) / step - 1e-9)) * step;
}

/** The next window: where the last run stopped, but never closer than the lead. Missed windows are skipped, not played in a burst. */
export const nextWindowTime = (plannedSec: number | null, nowSec: number, leadSec: number, stepSec: number, anchorSec: number): number =>
  Math.max(
    plannedSec ?? 0,
    firstGridTime({ transportAnchor: anchorSec, stepSec, earliestStart: Math.max(nowSec + leadSec, anchorSec) })
  );

const placeInCycle = (elapsedSec: number, cycleSec: number): number => {
  if (!Number.isFinite(elapsedSec) || !Number.isFinite(cycleSec) || cycleSec <= 0) return 0;
  const rest = elapsedSec % cycleSec;
  return rest < 0 ? rest + cycleSec : rest;
};

/* ============================================================================
 * 2. Pitch
 * ========================================================================== */

/** One step of the glide towards the live root. */
export function glideRootHz(previousHz: number | null | undefined, liveHz: number, stepSec: number): number {
  const target = clampRootHz(finiteOr(liveHz, 110));
  if (previousHz == null || !Number.isFinite(previousHz)) return target;
  const previous = clampRootHz(previousHz);
  const amount = clampNum(1 - Math.exp(-Math.max(0.001, finiteOr(stepSec, 0.024)) / 0.032), 0.08, 0.82);
  return clampRootHz(previous + (target - previous) * amount);
}

/** The pitch at which the loop plays at its own rate: its known root, else the root this session started with. */
const anchorHzFor = (entryRootHz: number | null, sessionAnchorHz: number | null, currentHz: number): number => {
  if (entryRootHz !== null && Number.isFinite(entryRootHz)) return Math.max(1, entryRootHz);
  if (sessionAnchorHz !== null && Number.isFinite(sessionAnchorHz)) return Math.max(1, sessionAnchorHz);
  return Math.max(1, currentHz);
};

/* ============================================================================
 * 3. Windows
 * ========================================================================== */

export type MaterialMode = 'flowing' | 'fragment';

/** Audio time against the time the loop counts in. They differ only while the tempo glides, and after it. */
export interface MaterialTempo {
  gliding: boolean;
  /** Loop time since the anchor at an audio time. */
  elapsed(timeSec: number): number;
  /** The audio time at which that much loop time has passed. */
  timeAt(elapsedSec: number): number;
}

/** A piece of the loop and when it sounds. */
export interface MaterialSlice {
  startSec: number;
  endSec: number;
  durationSec: number;
  offsetSec: number;
  lengthSec: number;
  rate: number;
  minLeadSec: number;
}

export interface MaterialRunInput {
  mode: MaterialMode;
  nowSec: number;
  plannedSec: number | null;
  clock: MaterialClock;
  tempo: MaterialTempo;
  loopStartSec: number;
  loopEndSec: number;
  settings: { leadMs: number; stepMs: number; windowMs: number; startLeadMs: number };
  /** Impulse raster is on: look ahead less, so that a changed pattern is heard soon. */
  raster: boolean;
  liveRootHz: number;
  entryRootHz: number | null;
  sessionAnchorHz: number | null;
  smoothedRootHz: number | null;
  rateFor(targetHz: number, anchorHz: number): number;
}

export interface MaterialRun {
  slices: MaterialSlice[];
  nextWindowSec: number;
  sessionAnchorHz: number | null;
  smoothedRootHz: number | null;
  /** When to ask again. */
  delayMs: number;
}

/** Rest of the cycle at a time, in audio seconds. */
const cycleRestSec = (timeSec: number, placeSec: number, cycleSec: number, tempo: MaterialTempo): number =>
  tempo.gliding ? tempo.timeAt(tempo.elapsed(timeSec) + cycleSec - placeSec) - timeSec : cycleSec - placeSec;

/** Loop time that passes between two audio times. */
const loopSpanSec = (timeSec: number, durationSec: number, tempo: MaterialTempo): number =>
  tempo.gliding ? tempo.elapsed(timeSec + durationSec) - tempo.elapsed(timeSec) : durationSec;

/** One window of the flowing mode: one slice that ends with the cycle at the latest. */
function flowingSlice(input: MaterialRunInput, startSec: number, windowSec: number, rate: number): MaterialSlice {
  const { clock, tempo, loopStartSec, loopEndSec } = input;
  const loopSec = Math.max(0.01, loopEndSec - loopStartSec);
  const place = placeInCycle(tempo.elapsed(startSec), clock.cycleSec);
  const offset = loopStartSec + loopSec * clampNum(place / clock.cycleSec, 0, 1);
  return {
    startSec,
    endSec: startSec + windowSec,
    durationSec: windowSec,
    offsetSec: Math.max(loopStartSec, Math.min(loopEndSec - 0.02, offset)),
    lengthSec: Math.min(loopSec, Math.max(0.018, loopSec * (loopSpanSec(startSec, windowSec, tempo) / clock.cycleSec) + 0.012)),
    rate,
    minLeadSec: Math.min(0.018, Math.max(0.004, input.settings.stepMs / 2000)),
  };
}

const MAX_FRAGMENTS = 32;

/** One window of the fragment mode: it may run over the end of the cycle and is split there. Null when it would need too many pieces. */
function fragmentSlices(input: MaterialRunInput, windowStartSec: number, windowSec: number, rate: number): MaterialSlice[] | null {
  const { clock, tempo, loopStartSec, loopEndSec } = input;
  const loopSec = Math.max(0.01, loopEndSec - loopStartSec);
  const slices: MaterialSlice[] = [];
  let restSec = windowSec;
  let startSec = windowStartSec;
  let place = placeInCycle(tempo.elapsed(windowStartSec), clock.cycleSec);
  while (restSec > MIN_WINDOW_SEC && slices.length < MAX_FRAGMENTS) {
    const share = clampNum(place, 0, clock.cycleSec) / clock.cycleSec;
    const durationSec = Math.min(restSec, Math.max(MIN_WINDOW_SEC, cycleRestSec(startSec, place, clock.cycleSec, tempo)));
    slices.push({
      startSec,
      endSec: startSec + durationSec,
      durationSec,
      offsetSec: loopStartSec + loopSec * share,
      lengthSec: Math.max(
        0.008,
        Math.min(Math.max(0.008, loopSec - loopSec * share), loopSec * (loopSpanSec(startSec, durationSec, tempo) / clock.cycleSec))
      ),
      rate,
      minLeadSec: 0.006,
    });
    restSec -= durationSec;
    startSec += durationSec;
    place = 0;
  }
  return restSec > MIN_WINDOW_SEC ? null : slices;
}

/** All windows up to the look-ahead limit. */
export function planMaterialRun(input: MaterialRunInput): MaterialRun {
  const { clock, tempo, nowSec, settings } = input;
  const leadSec = settings.leadMs / 1000;
  const stepSec = settings.stepMs / 1000;
  const windowSec = settings.windowMs / 1000;
  const untilSec = Math.min(nowSec + leadSec, clock.endSec);
  const slices: MaterialSlice[] = [];
  let { sessionAnchorHz, smoothedRootHz } = input;
  let atSec = nextWindowTime(input.plannedSec, nowSec, settings.startLeadMs / 1000, stepSec, clock.anchorSec);

  for (; atSec < untilSec; atSec += stepSec) {
    const cycleLimitSec =
      input.mode === 'flowing'
        ? Math.max(0.001, cycleRestSec(atSec, placeInCycle(tempo.elapsed(atSec), clock.cycleSec), clock.cycleSec, tempo))
        : clock.cycleSec;
    const durationSec = Math.min(windowSec, cycleLimitSec, Math.max(0.001, clock.endSec - atSec));
    if (durationSec <= MIN_WINDOW_SEC) continue;
    const targetHz = glideRootHz(smoothedRootHz, input.liveRootHz, stepSec);
    const anchorHz = anchorHzFor(input.entryRootHz, sessionAnchorHz, targetHz);
    const rate = input.rateFor(targetHz, anchorHz);
    const window =
      input.mode === 'flowing' ? [flowingSlice(input, atSec, durationSec, rate)] : fragmentSlices(input, atSec, durationSec, rate);
    if (!window) continue;
    smoothedRootHz = targetHz;
    sessionAnchorHz = anchorHz;
    slices.push(...window);
  }

  const wakeEarlySec = input.raster ? Math.min(leadSec, 0.06) : leadSec;
  return {
    slices,
    nextWindowSec: atSec,
    sessionAnchorHz,
    smoothedRootHz,
    delayMs: Math.max(input.raster ? 8 : 16, Math.min(250, (atSec - nowSec - wakeEarlySec) * 1000)),
  };
}
