/**
 * Live Room — Pure Rhythm Step Probability, Beat Protection, Prefill Window,
 * Bass Pattern Math & Bass V2 Note Synthesizer Plan.
 *
 * Strictly typed, zero-DOM core extracted from `src/rhythm/04b_drum_step_probability_and_scheduler.js`.
 * Compiled into `js-010-main-bundle` as `__XenTs_rhythmStepPlanner`.
 */

import type {
  BeatDrumStyle,
  DrumLaneSetting,
  DrumLaneSettingsMap
} from '../runtime/drumEqAndBeatLibrary';
import type { BassRecipe } from './bassSound';
import type { SavedBeat } from './drumMachine';
import type { LiveParams } from './liveState';
import type {
  BassBranch,
  BeatPressure,
  BeatProtection,
  Classified,
  DrumStyleControls,
  PrefillRequest,
  PrefillWindow,
  PsyBassRequest,
  StepPlan,
  StepTime
} from './rhythmScheduler';
import type { BassNote, BassOscillatorSpec, CurvePoint } from './voiceHost';

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));
const clampFinite = (x: number, lo: number, hi: number): number =>
  Number.isFinite(x) ? clamp(x, lo, hi) : lo;

// ---------------------------------------------------------------------------
// 1. Saved Beat Input Normalization, Lane Drum Style & Step Probability Gate
// ---------------------------------------------------------------------------

export const DEFAULT_DRUM_LANES: readonly string[] = Object.freeze([
  'kick',
  'snare',
  'hatClosed',
  'hatOpen',
  'clap',
  'perc'
]);

export function buildBeatCompilerInput(
  entry: SavedBeat,
  fallbackLaneSettings?: DrumLaneSettingsMap
): Record<string, unknown> {
  const bars = Math.max(1, entry.bars || 1);
  return {
    presetSource: entry.presetSource,
    globalKit: entry.drumKit,
    bars,
    segmentsPerBar: entry.segmentsPerBar,
    segmentMarkers: entry.segmentMarkers,
    stepCount: entry.stepCount,
    laneOrder: entry.laneOrder?.length ? entry.laneOrder : [...DEFAULT_DRUM_LANES],
    laneSteps: entry.laneSteps,
    laneKitOverrides: entry.laneKitOverrides,
    laneSettings: entry.laneSettings ?? fallbackLaneSettings,
    stepPrograms: entry.stepPrograms
  };
}

export function resolveLaneDrumStyle(
  laneId: string,
  drumStyle: BeatDrumStyle,
  laneSetting: DrumLaneSetting,
  value?: number
): BeatDrumStyle {
  return {
    ...drumStyle,
    edge:
      laneId === 'hatClosed' || laneId === 'hatOpen'
        ? Math.max(drumStyle.edge, 0.58)
        : drumStyle.edge,
    air:
      laneId === 'hatOpen' || laneId === 'clap'
        ? Math.max(drumStyle.air, 0.54)
        : drumStyle.air,
    snap: (value ?? 0) >= 0.95 ? Math.max(drumStyle.snap, 0.68) : drumStyle.snap,
    softness: laneId === 'kick' ? Math.min(drumStyle.softness, 0.42) : drumStyle.softness,
    pan: laneSetting.pan,
    decayScale: laneSetting.decay * (drumStyle.decayScale ?? 1),
    chokeGroup: laneSetting.chokeGroup
  };
}

export function buildDrumStyleFromControls(
  controls: DrumStyleControls,
  defaults: BeatDrumStyle,
  rackDecay: number
): BeatDrumStyle {
  return {
    edge: clamp(controls.drumEdge ?? defaults.edge, 0, 1),
    softness: clamp(controls.drumSoftness ?? defaults.softness, 0, 1),
    air: clamp(controls.drumAir ?? defaults.air, 0, 1),
    snap: clamp(controls.drumSnap ?? defaults.snap, 0, 1),
    swing: clamp(controls.grooveSwing ?? defaults.swing, 0, 1),
    pan: defaults.pan,
    decayScale: rackDecay,
    chokeGroup: defaults.chokeGroup
  };
}

/**
 * Repeatable per-step probability gate (`__f53StepAllowed`), deterministic across
 * `(lane, index, round)` for both live scheduling and offline export previews.
 */
export function isStepProbabilityAllowed(
  chance: number,
  lane: string,
  index: number,
  round: number = 0
): boolean {
  if (chance >= 1) return true;
  if (chance <= 0) return false;
  let h =
    (Math.imul((index | 0) + 1, 2654435761) ^ Math.imul((round | 0) + 1, 2246822519)) >>> 0;
  for (let i = 0; i < lane.length; i += 1) {
    h = Math.imul(h ^ lane.charCodeAt(i), 16777619) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296 < chance;
}

// ---------------------------------------------------------------------------
// 2. PsyBass Morph, Built-in Classic Bass Patterns & Bass Branch Classifier
// ---------------------------------------------------------------------------

const PSYBASS_STYLE_MORPH: Readonly<Record<string, number>> = Object.freeze({
  classicOffbeat: 0.04,
  rolling: 0.36,
  gallop: 0.62,
  tripletGhost: 0.72,
  darkForest: 0.9
});

export function resolvePsyBassStyleMorph(style: string): number | undefined {
  return PSYBASS_STYLE_MORPH[style];
}

export interface PsyBassGeneratorInput {
  readonly barIndex: number;
  readonly seed: number;
  readonly rootHz: number;
  readonly stepCount: number;
  readonly baseSwing: number;
  readonly styleMorph: number | undefined;
  readonly density: number;
  readonly descriptors: PsyBassRequest['descriptors'];
  readonly pitchMode: PsyBassRequest['pitchMode'];
  readonly tuningId: PsyBassRequest['tuningId'];
}

export function buildPsyBassGeneratorInput(req: PsyBassRequest): PsyBassGeneratorInput {
  return {
    barIndex: req.barIndex,
    seed: req.seed,
    rootHz: req.rootHz,
    stepCount: 16,
    baseSwing: 0.02 + req.swing * 0.08,
    styleMorph: resolvePsyBassStyleMorph(req.style),
    density: clamp(0.68 + req.bassGrit * 0.16 + req.pressure * 0.1, 0, 1),
    descriptors: req.descriptors,
    pitchMode: req.pitchMode,
    tuningId: req.tuningId
  };
}

export interface ClassicBassStepNote {
  readonly hz: number;
  readonly durationSec: number;
  readonly accent: number;
}

const WALKING_RATIOS: readonly number[] = Object.freeze([1, 1.189, 1.333, 1.498]);
const ARPEGGIO_RATIOS: readonly number[] = Object.freeze([1, 1.5, 2, 2.5]);
const STOTTER_STEPS: ReadonlySet<number> = new Set([0, 1, 3, 4, 6, 8, 9, 11, 14]);

export function resolveClassicBassPatternNote(
  pattern: string,
  step: number,
  rootHz: number,
  stepSec: number
): ClassicBassStepNote | null {
  if (pattern === 'offbeat') {
    return step % 4 === 2 ? { hz: rootHz, durationSec: stepSec * 1.5, accent: 0.72 } : null;
  }
  if (pattern === 'walking') {
    return step % 4 === 0
      ? { hz: rootHz * WALKING_RATIOS[(step / 4) % 4], durationSec: stepSec * 1.8, accent: 0.68 }
      : null;
  }
  if (pattern === 'stotter') {
    return STOTTER_STEPS.has(step)
      ? { hz: rootHz * (step % 8 === 0 ? 1 : 1.5), durationSec: stepSec * 0.8, accent: 0.78 }
      : null;
  }
  if (pattern === 'arpeggio') {
    return step % 2 === 0
      ? { hz: rootHz * ARPEGGIO_RATIOS[(step / 2) % 4], durationSec: stepSec * 1.5, accent: 0.64 }
      : null;
  }
  return null;
}

export function classifyBassBranch(
  params: Pick<LiveParams, 'bassActive' | 'bassPatternMode' | 'bassClipId' | 'bassPattern'>,
  isForgePattern: (pattern: string) => boolean,
  isPsyBassPattern: (pattern: string) => boolean
): Classified<BassBranch> {
  let branch: BassBranch;
  if (!params.bassActive) {
    branch = { kind: 'inactive' };
  } else if (params.bassPatternMode === 'clip' && params.bassClipId) {
    branch = { kind: 'clip', bassClipId: params.bassClipId };
  } else if (isForgePattern(params.bassPattern)) {
    branch = { kind: 'rhythmforge', pattern: params.bassPattern };
  } else if (isPsyBassPattern(params.bassPattern)) {
    branch = { kind: 'psybass', pattern: params.bassPattern };
  } else {
    branch = { kind: 'classic', pattern: params.bassPattern };
  }
  return {
    probeKind: 'app-stable-rhythm-lane-scheduler-bass-step-branch-classifier-probe',
    branch,
    schedulingStillBoundaryOwned: true,
    cacheWritesStillBoundaryOwned: true,
    audioOwned: false,
    runtimeOwned: false
  };
}

// ---------------------------------------------------------------------------
// 3. Bass V2 Unified Synthesis Note Plan (Worklet & Native Fallback Parity)
// ---------------------------------------------------------------------------

export interface BassV2PlanInput {
  readonly voice: BassRecipe;
  readonly hz: number;
  readonly at: number;
  readonly length: number;
  readonly level: number;
  readonly accent: number;
  readonly ghost: boolean;
  readonly tone: number;
  readonly grit: number;
  readonly params: Partial<LiveParams>;
  readonly glide: boolean;
  readonly glideTargetHz?: number;
  readonly cutoffScale?: number;
  readonly allowedSubWaves: readonly string[];
}

/**
 * Builds the deterministic parameter timelines for one Bass V2 note shared identically by
 * the resident AudioWorklet (`host.note(plan)`) and the offline/fallback native WebAudio graph.
 */
export function buildBassV2NotePlan(input: BassV2PlanInput): Omit<BassNote, 'id'> {
  const {
    voice,
    hz,
    at,
    length,
    level,
    accent,
    ghost,
    tone,
    grit,
    params,
    glide,
    glideTargetHz,
    cutoffScale,
    allowedSubWaves
  } = input;

  const classic = voice.classicMode === true;
  const unisonCount = Math.max(1, Math.min(3, (voice.uni ?? 1) | 0 || 1));
  const spread = voice.spread || 0;
  const pitchDrop = typeof voice.pdrop === 'number' && voice.pdrop > 1 ? voice.pdrop : 1;
  const pitchDecay = voice.pdec || 0.04;

  const hasTrueGlide =
    typeof glideTargetHz === 'number' &&
    Number.isFinite(glideTargetHz) &&
    glideTargetHz > 0 &&
    Math.abs(glideTargetHz - hz) > 0.05;
  const glideMul = hasTrueGlide ? Math.max(0.125, Math.min(8, glideTargetHz / hz)) : 1.122;
  const glideMulB = hasTrueGlide ? glideMul : 1.118 / 1.004;
  const glideDur =
    typeof voice.glide === 'number' && Number.isFinite(voice.glide)
      ? voice.glide
      : hasTrueGlide
        ? 0.12
        : 0.08;
  const glideEnd =
    glide || hasTrueGlide
      ? Math.min(at + length * (hasTrueGlide ? 0.82 : 0.42), at + glideDur)
      : 0;

  const buildFreqCurve = (startHz: number, glideToHz: number): CurvePoint[] => {
    const curve: CurvePoint[] =
      pitchDrop > 1
        ? [
            [0, at, startHz * pitchDrop],
            [2, at + pitchDecay, startHz]
          ]
        : [[0, at, startHz]];
    if (glideEnd) {
      curve.push([2, pitchDrop > 1 ? Math.max(glideEnd, at + pitchDecay + 1e-3) : glideEnd, glideToHz]);
    }
    return curve;
  };

  const fmDepth = typeof voice.fm === 'number' && Number.isFinite(voice.fm) && voice.fm > 0 ? voice.fm : 0;
  const osc: BassOscillatorSpec[] = [];
  const waveA = classic ? (grit > 0.56 ? 'square' : 'sawtooth') : voice.wave;
  const unisonWeight = Math.fround(1 / Math.sqrt(unisonCount));
  const unisonRatios: readonly number[] =
    unisonCount === 1
      ? [1]
      : unisonCount === 2
        ? [1 - spread / 2, 1 + spread / 2]
        : [1 - spread, 1, 1 + spread];

  for (let i = 0; i < unisonRatios.length; i += 1) {
    const ratio = unisonRatios[i];
    osc.push({
      type: waveA,
      w: unisonCount === 1 ? 1 : unisonWeight,
      freq: buildFreqCurve(hz * ratio, hz * ratio * glideMul),
      ...(fmDepth > 0 ? { fmTarget: true } : {})
    });
  }

  if (voice.second) {
    const hzB = hz * (classic && ghost ? 1.0015 : voice.detune);
    osc.push({
      type: ghost ? 'sine' : voice.second,
      w: 1,
      freq: buildFreqCurve(hzB, hz * voice.detune * glideMulB)
    });
  }

  const subLevel = clamp(params.bassSub ?? 1, 0, 1.5) * voice.sub;
  const subWave =
    typeof voice.subWave === 'string' && allowedSubWaves.includes(voice.subWave)
      ? voice.subWave
      : 'sine';
  if (subLevel > 0.001) {
    osc.push({
      type: subWave,
      w: Math.fround(subLevel),
      freq: buildFreqCurve(hz / 2, hasTrueGlide ? (hz / 2) * glideMul : hz / 2)
    });
  }

  const fenv = typeof voice.fenv === 'number' && Number.isFinite(voice.fenv) ? voice.fenv : 1;
  const envelope = clamp(params.bassEnvelope ?? 1, 0, 2) * fenv;
  const ftrack = typeof voice.ftrack === 'number' && Number.isFinite(voice.ftrack) ? voice.ftrack : 1;
  const refHz = ftrack === 1 ? hz : Math.pow(hz, ftrack) * Math.pow(65.406, 1 - ftrack);
  const cutMul =
    typeof cutoffScale === 'number' && Number.isFinite(cutoffScale) && cutoffScale > 0
      ? clamp(cutoffScale, 0.35, 2.4)
      : 1;
  const low = clamp(
    refHz * (0.95 + tone * 1.4) * voice.color * cutMul,
    cutMul < 1 ? 60 : 80,
    cutMul > 1 ? 3200 : 2200
  );
  const high = clamp(
    refHz * (1.8 + tone * 3.8) * (0.9 + accent * 0.25) * voice.color * cutMul,
    cutMul < 1 ? 100 : 120,
    cutMul > 1 ? 8000 : 4200
  );

  const poles = voice.poles === 4 ? 4 : 2;
  const ftype = voice.ftype === 'bandpass' || voice.ftype === 'notch' ? voice.ftype : 'lowpass';
  const q =
    ((ghost ? 0.35 : 0.55) +
      grit * 1.1 +
      accent * 0.22 +
      clamp(params.bassResonance ?? 0, 0, 1) * 4 +
      (voice.res || 0) * 6) *
    (poles === 4 ? 0.6 : 1);

  const drive = clamp(grit + (voice.drive || 0), 0, 1);
  const att = Math.max(0, voice.att || 0);
  const peakLevel = Math.max(1e-4, level * (ghost ? 0.42 : 0.72 + accent * 0.5));
  const hasSus = typeof voice.sus === 'number' && Number.isFinite(voice.sus);
  const hasRel = typeof voice.rel === 'number' && Number.isFinite(voice.rel);
  const hasAdsr = hasSus || hasRel;
  const tau = hasRel
    ? Math.max(0.005, voice.rel as number)
    : (ghost ? 0.016 : 0.024) + (1 - tone) * 0.02;
  const sus = hasSus ? clamp(voice.sus as number, 0.05, 1) : 1;

  let gain: CurvePoint[];
  if (hasAdsr && sus < 0.999) {
    const decEnd = Math.min(at + length * 0.72, at + att + Math.max(0.02, length * 0.32));
    gain =
      att > 0
        ? [
            [0, at, 1e-4],
            [1, at + att, peakLevel],
            [2, decEnd, Math.max(1e-4, peakLevel * sus)],
            [3, at + Math.max(att, length * 0.76), 1e-4, tau]
          ]
        : [
            [0, at, peakLevel],
            [2, decEnd, Math.max(1e-4, peakLevel * sus)],
            [3, at + length * 0.76, 1e-4, tau]
          ];
  } else {
    gain =
      att > 0
        ? [
            [0, at, 1e-4],
            [1, at + att, peakLevel],
            [3, at + Math.max(att, length * 0.76), 1e-4, tau]
          ]
        : [
            [0, at, peakLevel],
            [3, at + length * 0.76, 1e-4, tau]
          ];
  }

  const extraTail = hasRel ? Math.min(0.45, (voice.rel as number) * 2.2) : 0;
  const fdec = typeof voice.fdec === 'number' && Number.isFinite(voice.fdec) ? voice.fdec : 0.58;
  const plan: Omit<BassNote, 'id'> = {
    at,
    stop: at + length + extraTail,
    osc,
    mix: Math.fround(((ghost ? 0.46 : 0.7) + grit * 0.16) * voice.gain),
    grit: classic || drive > 0.001 ? drive : null,
    filterFreq: [
      [0, at, clamp(low + (high - low) * envelope, cutMul < 1 ? 60 : 80, cutMul > 1 ? 9000 : 7000)],
      [2, at + length * fdec, low]
    ],
    filterQ: [[0, at, q]],
    gain
  };

  if (poles === 4) plan.poles = 4;
  if (ftype !== 'lowpass') plan.ftype = ftype;
  if (extraTail > 0) plan.tailSec = Math.max(0.15, extraTail + 0.1);
  if (fmDepth > 0) {
    const modRatio = voice.second ? voice.detune : 2;
    plan.fm = fmDepth;
    plan.fmHz = Math.fround((osc[0]?.freq?.[0]?.[2] || hz) * fmDepth * 2.5);
    plan.fmOsc = {
      type: voice.second || 'sine',
      w: 0,
      freq: buildFreqCurve(hz * modRatio, hz * modRatio * glideMul)
    };
  }
  return plan;
}

// ---------------------------------------------------------------------------
// 4. Beat Protection Policy, Prefill Lookahead Window & Step Plan
// ---------------------------------------------------------------------------

export function resolvePressureStateScore(state?: string): number {
  if (state === 'critical') return 0.94;
  if (state === 'brake') return 0.76;
  if (state === 'watch') return 0.48;
  return 0;
}

export function resolveBeatProtectionPolicy(pressure: BeatPressure = {}): BeatProtection {
  const score = clampFinite(
    Math.max(
      Number.isFinite(pressure.processorPressureScore ?? NaN)
        ? Number(pressure.processorPressureScore)
        : 0,
      resolvePressureStateScore(pressure.processorPressureState),
      pressure.waveStarterHoldActive ? 0.52 : 0
    ),
    0,
    1
  );
  if (score >= 0.9 || pressure.processorPressureState === 'critical') {
    return {
      mode: 'emergency',
      pressureScore: score,
      targetHorizonSec: 1.12,
      minAheadSec: 0.045,
      maxStepsPerTick: 26,
      reason: 'wave-starter-critical-pressure-protects-beat'
    };
  }
  if (score >= 0.7 || pressure.processorPressureState === 'brake') {
    return {
      mode: 'protected',
      pressureScore: score,
      targetHorizonSec: 0.96,
      minAheadSec: 0.038,
      maxStepsPerTick: 22,
      reason: 'wave-starter-brake-pressure-widens-beat-prefill'
    };
  }
  if (
    score >= 0.42 ||
    pressure.waveStarterHoldActive ||
    pressure.processorPressureState === 'watch'
  ) {
    return {
      mode: 'armed',
      pressureScore: score,
      targetHorizonSec: 0.78,
      minAheadSec: 0.028,
      maxStepsPerTick: 18,
      reason: 'wave-starter-hold-arms-beat-prefill-before-stall'
    };
  }
  return {
    mode: 'normal',
    pressureScore: score,
    targetHorizonSec: null,
    minAheadSec: null,
    maxStepsPerTick: null,
    reason: 'normal-stable-rhythm-prefill'
  };
}

/**
 * Computes the bounded lookahead window and stale-resync step index for one scheduler tick.
 * Bounds lookahead to `[0.16, 3.2]` s (`P9-C1` supports -2 beat Bass ATT down to 40 BPM).
 */
export function computePrefillWindow(req: PrefillRequest): PrefillWindow {
  const stepDurationSec = Math.max(0.001, req.stepDurationSec);
  const audioNowSec = Number.isFinite(req.audioNowSec) ? req.audioNowSec : 0;
  const minAheadSec = clampFinite(req.minAheadSec ?? 0.02, 0.008, 0.06);
  const targetHorizonSec = clampFinite(
    req.targetHorizonSec ?? Math.max(0.32, Math.min(0.72, stepDurationSec * 6)),
    0.16,
    3.2
  );
  const maxStepsPerTick = Math.max(2, Math.min(28, Math.round(req.maxStepsPerTick ?? 12)));
  const incomingStep = Math.max(
    0,
    Math.floor(typeof req.nextStep === 'number' && Number.isFinite(req.nextStep) ? req.nextStep : 0)
  );
  const safeStartStep = Math.max(0, Math.ceil((audioNowSec + minAheadSec) / stepDurationSec));
  const staleStepsDropped = Math.max(0, safeStartStep - incomingStep);
  const resynced = staleStepsDropped > 0;

  return {
    audioNowSec,
    stepDurationSec,
    minAheadSec,
    scheduleUntilSec: audioNowSec + targetHorizonSec,
    maxStepsPerTick,
    nextStep: resynced ? safeStartStep : incomingStep,
    safeStartStep,
    resynced,
    staleStepsDropped
  };
}

export function buildStepPlan(req: StepTime): StepPlan {
  const minAheadSec = Math.max(0.006, Math.min(0.05, req.minAheadSec ?? 0.015));
  const absoluteStep = Math.max(0, Math.floor(req.absoluteStep));
  const timeSec = Number.isFinite(req.timeSec) ? req.timeSec : 0;
  const audioNowSec = Number.isFinite(req.audioNowSec) ? req.audioNowSec : timeSec;
  const latenessSec = audioNowSec + minAheadSec - timeSec;
  return {
    absoluteStep,
    step16: ((absoluteStep % 16) + 16) % 16,
    barIndex: Math.floor(absoluteStep / 16),
    timeSec,
    stepDurationSec: Math.max(0.001, req.stepDurationSec),
    audioNowSec,
    minAheadSec,
    stale: latenessSec > 0,
    staleBySec: Math.max(0, latenessSec)
  };
}
