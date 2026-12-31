/* TS-MOD-34: when a particle sounds, and how many may sound at once.
   Waves hit particles in the animation loop. This module decides
     1. field clock      fixed 120 Hz steps for waves and particles, whatever the display does
     2. selection        which hits of one step become audible (the strongest, spread over the particles)
     3. grid clock       where the quantize grid is right now, also while the tempo glides
     4. due time         the next grid point, plus a tiny repeatable offset so chords do not start on one sample
     5. load limits      how many queued hits one flush may start

   Originals (origin/reference/ts-400.2): src/features/xensonar/rooms/audioTrafficQuantize.ts,
     src/features/xensonar/performanceCrisis/{particleCrisisAgencyPolicy,crisisQuantizationFallbackPolicy}.ts
   Production source: `ihe`, `sM`, `_H`, `zH`, `She`, `DH`, `LT`, `BH` (src/audio/01_voice_and_rfl_ownership.js), `L2e`, `B2e`
     (src/rhythm/03b_drum_agents_and_canvas_ui.js).
   Left out: the crisis presets and modes. Their panel no longer exists, so only one of five modes could ever run.
   Correction to the production code: under load, hits went to a grid made from tempo and division alone. It ignored the reference
     bars and a running tempo glide. They now stay on the grid that is set.
   Zone: HOT-safe (field clock and selection run per frame; no DOM, no audio nodes). */

import { clampFinite, clampNum, finiteOr } from '../core/numeric';

/* ============================================================================
 * 1. Field clock
 * ========================================================================== */

const FRAME_MS = 1000 / 60;
const STEP_MS = 1000 / 120;
/** Movement per step, in 60 Hz frames. */
export const FIELD_STEP_MOTION = STEP_MS / FRAME_MS;
const RESET_GAP_MS = 180;
const MAX_FRAME_MS = 96;
const MAX_STEPS = 8;

export interface FieldClock {
  lastFrameMs: number | null;
  accumulatorMs: number;
}

export interface FieldFrame {
  /** Time of each step of this frame, oldest first. */
  stepTimesMs: number[];
  rawFrameMs: number;
  /** Position between the last step and the next one, 0..1. */
  renderAlpha: number;
  /** First frame, or a gap too long to catch up. */
  reset: boolean;
}

export function createFieldClock(): FieldClock {
  return { lastFrameMs: null, accumulatorMs: 0 };
}

export function advanceFieldClock(clock: FieldClock, frameMs: number): FieldFrame {
  const last = clock.lastFrameMs;
  const now = finiteOr(frameMs, last ?? 0);
  clock.lastFrameMs = now;
  const gap = last === null ? null : Math.max(0, now - last);
  if (gap === null || gap >= RESET_GAP_MS) {
    clock.accumulatorMs = 0;
    return { stepTimesMs: [now], rawFrameMs: gap ?? FRAME_MS, renderAlpha: 1, reset: true };
  }
  clock.accumulatorMs += Math.min(gap, MAX_FRAME_MS);
  const wanted = Math.floor(clock.accumulatorMs / STEP_MS);
  const steps = Math.min(wanted, MAX_STEPS);
  const stepTimesMs: number[] = [];
  for (let step = 0; step < steps; step += 1) stepTimesMs.push(now - (steps - step - 1) * STEP_MS);
  clock.accumulatorMs -= steps * STEP_MS;
  if (wanted > MAX_STEPS || gap > MAX_FRAME_MS) clock.accumulatorMs = Math.min(clock.accumulatorMs, STEP_MS);
  return { stepTimesMs, rawFrameMs: gap, renderAlpha: clampNum(clock.accumulatorMs / STEP_MS, 0, 1), reset: false };
}

/* ============================================================================
 * 2. Load
 * ========================================================================== */

/** From here on hits go straight to the grid, without the small offset. */
const STRICT_GRID_PRESSURE = 0.72;

export interface TrafficLoad {
  audioPressureBias?: number;
  /** Hits that are due now. */
  dueCount?: number;
  /** Hits still waiting. */
  retainedCount?: number;
  activeAgentCount?: number;
}

/** 0 = idle, 1 = overloaded: the worst of the single readings. */
export function trafficPressure(load: TrafficLoad): number {
  return Math.max(
    clampFinite(load.audioPressureBias ?? 0, 0, 1),
    clampFinite(((load.dueCount ?? 0) - 6) / 14, 0, 1),
    clampFinite(((load.retainedCount ?? 0) - 18) / 42, 0, 1) * 0.75,
    clampFinite(((load.activeAgentCount ?? 0) - 18) / 22, 0, 1) * 0.4
  );
}

/** Share of the budget that stays under load: 1 up to 0.78, then a soft slope to 0.78 at 0.96. */
function budgetScale(pressure: number): number {
  const x = clampFinite((clampFinite(pressure, 0, 1) - 0.78) / (0.96 - 0.78), 0, 1);
  return 1 - (1 - 0.78) * (x * x * (3 - 2 * x));
}

/** How many queued hits one flush may start, and how many of them may be residents. */
export function flushLimits(pressure: number): { maxTotal: number; maxResidents: number } {
  const load = clampFinite(pressure, 0, 1);
  let budget = 10;
  if (load >= 0.88) budget = 7;
  else if (load >= 0.58) budget = 8;
  return { maxTotal: Math.round(budget * budgetScale(load)), maxResidents: load >= 0.72 ? 1 : 2 };
}

/* ============================================================================
 * 3. Which hits become audible
 * ========================================================================== */

export interface HitCandidate {
  agentIndex: number;
  waveGain: number;
  sourceKind?: string;
}

export interface HitMix {
  particleMute: boolean;
  agentEnabled: readonly (boolean | undefined)[];
  agentVolumes: readonly (number | undefined)[];
}

/** This many hits always pass. */
const FREE_HITS = 5;
const MAX_HITS = 10;
const STRONG_HIT = 0.68;

function hitStrength(hit: HitCandidate, mix: HitMix): number {
  const volume = Math.max(0, mix.agentVolumes[hit.agentIndex] ?? 1);
  const sector = hit.sourceKind === 'sector' ? 1.035 : 1;
  return sector * Math.pow(Math.max(0, hit.waveGain), 1.35) * Math.sqrt(Math.max(0.01, volume));
}

function hitBudget(audible: readonly HitCandidate[]): number {
  const count = audible.length;
  if (count <= FREE_HITS) return count;
  const strong = audible.filter((hit) => hit.waveGain >= STRONG_HIT).length;
  const wanted = Math.min(count, MAX_HITS, FREE_HITS + Math.floor(Math.sqrt(count)) + Math.ceil(strong * 0.5) + 2);
  const kept = Math.min(wanted, Math.max(FREE_HITS, Math.ceil(strong * 0.55)));
  const crowd = Math.min(1, (count - FREE_HITS) / (MAX_HITS + FREE_HITS));
  return Math.min(count, Math.max(kept, Math.round(wanted * budgetScale(crowd))));
}

/** The strongest hits: first one per particle, then the rest, in particle order. */
export function selectAudibleHits<T extends HitCandidate>(hits: readonly T[], mix: HitMix): T[] {
  if (mix.particleMute || hits.length === 0) return [];
  const enabled = hits.filter((hit) => mix.agentEnabled[hit.agentIndex] !== false);
  const budget = hitBudget(enabled.filter((hit) => hitStrength(hit, mix) > 0));
  if (hits.length <= budget) return enabled;
  enabled.sort((a, b) => hitStrength(b, mix) - hitStrength(a, mix));
  const chosen = new Set<T>();
  const particles = new Set<number>();
  for (const hit of enabled) {
    if (chosen.size >= budget) break;
    if (particles.has(hit.agentIndex)) continue;
    particles.add(hit.agentIndex);
    chosen.add(hit);
  }
  for (const hit of enabled) {
    if (chosen.size >= budget) break;
    chosen.add(hit);
  }
  return [...chosen].sort((a, b) => a.agentIndex - b.agentIndex);
}

/* ============================================================================
 * 4. Grid clock
 * ========================================================================== */

/** Length of one grid step: `bars` 4/4 bars divided into `grid` steps. */
export function gridStepSeconds(bpm: number, grid: number, bars = 1): number {
  const divisions = Math.max(1, Math.min(256, Math.round(finiteOr(grid, 16))));
  return ((240 / Math.max(1, bpm)) * clampNum(finiteOr(bars, 1), 0.125, 16)) / divisions;
}

/** First grid point at or after the time. */
export function nextGridPoint(timeSec: number, stepSec: number, anchorSec: number): number {
  const step = Math.max(0.005, stepSec);
  return anchorSec + Math.ceil(Math.max(0, timeSec - anchorSec) / step) * step;
}

/** The part of the Live Room tempo map (src/rhythm/liveTempoMap.js) this clock reads. */
export interface TempoMap {
  beatAt(timeSec: number): number;
  timeAt(beat: number): number;
  bpmAt(timeSec: number): number;
}

export interface GridClockInput {
  nowSec: number;
  bpm: number;
  grid: number;
  bars?: number;
  /** A grid point; without one the grid starts now. */
  anchorSec?: number | null;
  /** Only while a tempo glide runs. */
  tempoMap?: TempoMap | null;
}

export interface GridClock {
  audioNowSec: number;
  bpm: number;
  quantizeStepSec: number;
  anchorSec: number;
  nextStepDueSec: number;
}

export function readGridClock(input: GridClockInput): GridClock {
  const { nowSec, tempoMap } = input;
  const bpm = Number.isFinite(input.bpm) ? Math.max(1, input.bpm) : 108;
  const quantizeStepSec = gridStepSeconds(bpm, input.grid, input.bars);
  const anchorSec = finiteOr(input.anchorSec, nowSec);
  if (tempoMap) {
    /* LIVE-TEMPO-01: same grid (a step is a fixed share of a beat, counted from the same anchor). The latest grid point on the map
       becomes the anchor and the true distance to the next one the step, so the linear due time stays exact for the next step. */
    const stepBeats = (quantizeStepSec * bpm) / 60;
    const anchorBeat = tempoMap.beatAt(anchorSec);
    const step = Math.floor(Math.max(0, tempoMap.beatAt(nowSec) - anchorBeat) / stepBeats);
    const from = tempoMap.timeAt(anchorBeat + step * stepBeats);
    const to = tempoMap.timeAt(anchorBeat + (step + 1) * stepBeats);
    return {
      audioNowSec: nowSec,
      bpm: tempoMap.bpmAt(nowSec),
      quantizeStepSec: Math.max(1e-4, to - from),
      anchorSec: from,
      nextStepDueSec: nowSec <= from ? from : to,
    };
  }
  return { audioNowSec: nowSec, bpm, quantizeStepSec, anchorSec, nextStepDueSec: nextGridPoint(nowSec, quantizeStepSec, anchorSec) };
}

/* ============================================================================
 * 5. Due time
 * ========================================================================== */

const SCHEDULE_AHEAD_SEC = 0.008;
/** A hit up to this late still sounds at once; later ones wait for the next grid point. */
const CATCH_UP_SEC = 0.024;

/** FNV-1a, as a number from 0 to 1. */
function hash01(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0) / 4294967295;
}

export interface DueTimeInput {
  nowSec: number;
  stepSec: number;
  anchorSec: number;
  /** When the wave hit; a hit may be handled a little later. */
  eventTimeSec?: number;
  sourceKey: string;
  targetKind: string;
  pressure?: number;
}

export interface DueTime {
  dueTime: number;
  /** The grid point without the small offset. */
  macroDueTime: number;
}

export function hitDueTime(input: DueTimeInput): DueTime {
  const { nowSec, stepSec, anchorSec, eventTimeSec, sourceKey, targetKind } = input;
  if (clampFinite(input.pressure ?? 0, 0, 1) >= STRICT_GRID_PRESSURE) {
    const point = nextGridPoint(Math.max(nowSec, finiteOr(eventTimeSec, nowSec)), stepSec, anchorSec);
    return { dueTime: point, macroDueTime: point };
  }
  const widest = clampNum(Math.max(0.005, finiteOr(stepSec, 0.125)) * 0.12, 0.004, 0.014);
  const offset = (mode: string, gridPoint: number, from: number, to: number, salt: string | number): number =>
    to <= from ? 0 : from + hash01(`${mode}:${targetKind}:${sourceKey}:${Math.round(gridPoint * 1000)}:${salt}`) * (to - from);

  const happenedSec = Number.isFinite(eventTimeSec) ? Math.min(nowSec, Math.max(anchorSec, eventTimeSec as number)) : nowSec;
  const point = nextGridPoint(happenedSec, stepSec, anchorSec);
  const earliest = nowSec + SCHEDULE_AHEAD_SEC;
  if (point >= earliest) return { dueTime: point + offset('regular', point, 0.0025, widest, ''), macroDueTime: point };
  const late = earliest - point;
  if (late <= CATCH_UP_SEC)
    return {
      dueTime: nowSec + offset('catchup', point, 0.004, Math.min(widest, 0.012), Math.round(late * 1000)),
      macroDueTime: point,
    };
  const next = nextGridPoint(earliest, stepSec, anchorSec);
  return { dueTime: next + offset('regular', next, 0.0025, widest, 'late-next-grid'), macroDueTime: next };
}

/* ============================================================================
 * 6. Queue
 * ========================================================================== */

export const PARTICLE_REFERENCE_VOLUME = 0.165;

export interface QueuedHit {
  dueTime: number;
  macroDueTime?: number;
  sourceKey?: string;
  targetKind: string;
  amp: number;
  /** Collision strength before the Live Room particle level. */
  excitation?: number;
  waveGain: number;
}

/** Two hits of one source on one grid point become one, with the louder level and the earlier start. */
export function queueHit<T extends QueuedHit>(queue: T[], hit: T): void {
  const point = hit.macroDueTime ?? hit.dueTime;
  const index = hit.sourceKey
    ? queue.findIndex(
        (other) =>
          other.sourceKey === hit.sourceKey &&
          other.targetKind === hit.targetKind &&
          Math.abs((other.macroDueTime ?? other.dueTime) - point) < 0.001
      )
    : -1;
  if (index < 0) {
    queue.push(hit);
    return;
  }
  const other = queue[index];
  queue[index] = {
    ...other,
    ...hit,
    amp: Math.max(other.amp, hit.amp),
    ...(hit.excitation !== undefined && other.excitation !== undefined
      ? { excitation: Math.max(other.excitation, hit.excitation) }
      : {}),
    waveGain: Math.max(other.waveGain, hit.waveGain),
    dueTime: Math.min(other.dueTime, hit.dueTime),
    macroDueTime: point,
  };
}

/** The flush timer slept (hidden tab, blocked main thread): old hits must not all sound at once. */
export function flushWasInterrupted(nowSec: number, previousFlushSec: number): boolean {
  return nowSec - previousFlushSec > 0.06;
}

export function hitIsStale(dueTime: number, nowSec: number): boolean {
  return !(nowSec - dueTime <= 0.02);
}
