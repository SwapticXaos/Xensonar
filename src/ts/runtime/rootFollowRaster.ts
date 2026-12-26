/* TS-MOD-37: the impulse raster of Root Follow, and when its scheduler looks again.
   The raster cuts each cycle into `cycleDiv` equal slots. The slots run through a segment pattern of `counterDiv` on/off steps, so the
   pattern can drift against the bar. An active slot plays either the whole figure squeezed into it (`fragment-compress`), or the part
   of a longer figure that falls into it (`mute-pattern`).
     1. pattern    on/off steps
     2. policy     the user's raster settings, checked
     3. slot       which slot a moment falls into, and whether it sounds
     4. scheduler  start of the next window and the wait until the next look
     5. labels     text for the panel

   Originals (origin/reference/ts-400.2): src/features/xensonar/rootFollow/useRootFollowRuntimeBoundary.ts and the raster policy it uses
   Production source: `U0`, `kw`, `hie`, `fie`, `gie`, `x4` (src/runtime/instrument/09_monitoring_and_manual_patterns.js), `Xl`, `Lo`,
     `hT`, `gI`, `IG`, `Wy`, `fu`, `X0`, `EG`, `ole`, `FG`, `ile`, `sle`, `lle` (12_rhythm_and_bass_editor.js), timing in `dSe`
     (src/audio/03b_rfl_pattern_and_sample_playback.js).
   Zone: HOT-safe (pure numbers; `slotAt` runs once per scheduler tick). */

import { finiteOr } from '../core/numeric';
import { firstGridTime, type ImpulseWindow } from './rootFollowMaterial';

/* ============================================================================
 * 1. Pattern
 * ========================================================================== */

export type Step = 0 | 1;

const MAX_STEPS = 64;

/** A step count from 1 to 64. Numbers in text form are accepted. */
export function stepCount(value: unknown, fallback = 1): number {
  const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return Math.max(1, Math.min(MAX_STEPS, Math.round(finiteOr(parsed, fallback))));
}

const stepsOf = (count: number, step: (index: number) => boolean): Step[] =>
  Array.from({ length: stepCount(count) }, (_, index) => (step(index) ? 1 : 0));

/** The pattern at a given length. Only 0 is off; missing steps are on. */
export const readSteps = (pattern: unknown, count: number): Step[] => {
  const steps: readonly unknown[] = Array.isArray(pattern) ? pattern : [];
  return stepsOf(count, (index) => steps[index] !== 0);
};

/** The pattern after the user changed its length. New steps are off. */
export const resizeSteps = (pattern: unknown, count: number): Step[] => {
  const steps: readonly unknown[] = Array.isArray(pattern) ? pattern : [];
  return stepsOf(count, (index) => steps[index] === 1);
};

export const activeSteps = (pattern: readonly Step[]): number => pattern.filter((step) => step !== 0).length;

/* ============================================================================
 * 2. Policy
 * ========================================================================== */

export type RasterClockMode = 'fragment-compress' | 'mute-pattern';

export interface RasterPolicy {
  every: number;
  cycleDiv: number;
  counterDiv: number;
  clockMode: RasterClockMode;
  pattern: Step[];
}

export type RasterFields = Partial<Record<keyof RasterPolicy, unknown>> | null | undefined;

export const RASTER_DEFAULTS: Readonly<RasterPolicy> = {
  every: 1,
  cycleDiv: 1,
  counterDiv: 1,
  clockMode: 'fragment-compress',
  pattern: [1],
};

export const readClockMode = (mode: unknown): RasterClockMode => (mode === 'mute-pattern' ? mode : 'fragment-compress');

/** Settings from before segment patterns only say "every n-th slot". */
export const readRasterPattern = (pattern: unknown, counterDiv: unknown, every: unknown): Step[] => {
  const count = stepCount(counterDiv);
  if (Array.isArray(pattern)) return readSteps(pattern, count);
  const nth = stepCount(every);
  return stepsOf(count, (index) => (index + 1) % nth === 0);
};

function readCounterDiv(fields: RasterFields, cycleDiv: number): number {
  if (Number.isFinite(fields?.counterDiv)) return stepCount(fields?.counterDiv);
  if (Array.isArray(fields?.pattern) && fields.pattern.length > 0) return stepCount(fields.pattern.length, cycleDiv);
  if (Number.isFinite(fields?.every) && (fields?.every as number) > 1) return stepCount(fields?.every);
  return RASTER_DEFAULTS.counterDiv;
}

export function readRasterPolicy(fields: RasterFields): RasterPolicy {
  const cycleDiv = stepCount(fields?.cycleDiv);
  const counterDiv = readCounterDiv(fields, cycleDiv);
  const every = stepCount(fields?.every ?? counterDiv);
  return {
    every,
    cycleDiv,
    counterDiv,
    clockMode: readClockMode(fields?.clockMode),
    pattern: readRasterPattern(fields?.pattern, counterDiv, every),
  };
}

/** One slot per cycle, always on: the raster changes nothing. */
export const isContinuous = (policy: RasterPolicy): boolean =>
  policy.cycleDiv === 1 && policy.counterDiv === 1 && policy.pattern[0] === 1;

export const isSilent = (policy: RasterPolicy): boolean => activeSteps(policy.pattern) === 0;

/* ============================================================================
 * 3. Slot
 * ========================================================================== */

export interface RasterSlot extends ImpulseWindow {
  audible: boolean;
}

/** A start this close before a slot boundary belongs to the next slot. */
const SLOT_EPSILON_SEC = 1e-6;

export function slotAt(policy: RasterPolicy, atSec: number, anchorSec: number, cycleSec: number): RasterSlot {
  const slotDurationSec = Math.max(0.001, Math.max(0.001, Number(cycleSec) || 0) / policy.cycleDiv);
  const index = Math.max(0, Math.floor((atSec - anchorSec + SLOT_EPSILON_SEC) / slotDurationSec));
  const slotStartSec = anchorSec + index * slotDurationSec;
  const rootFollowWindowDurationSec = slotDurationSec * policy.counterDiv;
  return {
    audible: policy.pattern[index % policy.counterDiv] === 1,
    clockMode: policy.clockMode,
    slotStartSec,
    slotEndSec: slotStartSec + slotDurationSec,
    slotDurationSec,
    rootFollowWindowStartSec: anchorSec + Math.floor(index / policy.counterDiv) * rootFollowWindowDurationSec,
    rootFollowWindowDurationSec,
  };
}

/* ============================================================================
 * 4. Scheduler
 * ========================================================================== */

/** Nothing starts closer to now than this. */
const MIN_LEAD_SEC = 0.018;
/** The first start of a loop needs a little more room. */
const FIRST_LEAD_SEC = 0.024;
/** The scheduler looks again this long before a slot ends. */
const SLOT_END_LEAD_SEC = 0.06;
const MIN_WAIT_MS = 8;
const MAX_MUTED_WAIT_MS = 250;

/**
 * Start of the next window. Material windows lie on the step grid of the transport; synth notes carry their own times (`stepSec` null).
 * A planned start that has passed is replaced, so missed windows never burst.
 */
export function nextRenderStart(input: {
  plannedSec: number | null;
  nowSec: number;
  anchorSec: number;
  stepSec: number | null;
  leadSec: number;
  firstWindow: boolean;
}): number {
  const { plannedSec, nowSec, anchorSec, stepSec } = input;
  const startAfter = (leadSec: number) => {
    const earliestSec = Math.max(nowSec + leadSec, anchorSec);
    return stepSec === null ? earliestSec : firstGridTime({ transportAnchor: anchorSec, stepSec, earliestStart: earliestSec });
  };
  const planned = Number.isFinite(plannedSec)
    ? (plannedSec as number)
    : startAfter(Math.max(stepSec === null ? MIN_LEAD_SEC : input.leadSec, input.firstWindow ? FIRST_LEAD_SEC : 0));
  return planned < nowSec + MIN_LEAD_SEC ? startAfter(MIN_LEAD_SEC) : planned;
}

export const waitForSlotMs = (startSec: number, nowSec: number): number =>
  Math.max(MIN_WAIT_MS, Math.min(MAX_MUTED_WAIT_MS, (startSec - nowSec - SLOT_END_LEAD_SEC) * 1000));

export const waitWithinSlotMs = (delayMs: number, slotEndSec: number, nowSec: number): number =>
  Math.max(MIN_WAIT_MS, Math.min(delayMs, (slotEndSec - nowSec - SLOT_END_LEAD_SEC) * 1000));

/* ============================================================================
 * 5. Labels
 * ========================================================================== */

export const clockModeLabel = (mode: unknown): string => (readClockMode(mode) === 'mute-pattern' ? 'mute pattern only' : 'compressed into each slot');

export function describeRaster(fields: RasterFields): string {
  const policy = readRasterPolicy(fields);
  if (isContinuous(policy)) return '1 = 1: loop bar count, beat, and Root Follow bars are aligned';
  const { cycleDiv, counterDiv, pattern } = policy;
  const phase = cycleDiv === counterDiv ? 'in phase with the beat' : 'drifts against the beat';
  return `Beat divided by ${cycleDiv} · Root Follow ratio ${counterDiv} · ${activeSteps(pattern)}/${counterDiv} segments active · ${phase}`;
}

/** One text line per cycle: X sounds, . is silent. */
export const rasterPreview = (policy: RasterPolicy, cycles: number): string[] =>
  Array.from({ length: Math.max(1, Math.min(16, Math.round(cycles))) }, (_, cycle) =>
    Array.from({ length: policy.cycleDiv }, (_step, slot) =>
      policy.pattern[(cycle * policy.cycleDiv + slot) % policy.counterDiv] ? 'X' : '.'
    ).join('')
  );
