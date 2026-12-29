/* The clock of drums and bass in the Live Room (src/rhythm/04b_drum_step_probability_and_scheduler.js). Zero runtime bytes.

   A timer looks ahead every 25 ms and places every sixteenth that falls into the window:

     BeatPressure → BeatProtection → PrefillWindow     how far ahead, how many steps at once
                                   → StepPlan          one sixteenth: number, time, still in time?
                                   → StepFrame         the plan and everything the four actions need
                                   → DrumMachine.trigger / PlayBassNote / myzel layer

   Steps are absolute: number 0 is second 0 of the audio clock (without a tempo map), 16 steps are a bar.
   All times are seconds of the audio clock. */

import type { BassClipLike } from '../bass/bassDawTools';
import type { ActiveDrumStepEvent, BeatDrumStyle, DrumLaneSettingsMap, DrumPatternState } from '../runtime/drumEqAndBeatLibrary';
import type { GridClock } from '../runtime/particleTraffic';
import type { MyceliumLayerRef, MyceliumState } from '../runtime/myceliumVoices';
import type { Ref } from '../runtime/react';
import type { DrumMachine } from './drumBodies';
import type { DrumGrid } from './drumMachine';
import type { LiveDrumParams, LiveGraphRef, LiveParams, OvertoneMix } from './liveState';

/* ---- Clock ---- */

/** What speaks for looking further ahead: the audio thread is late, or a held tone of the Wave Starter costs a lot. */
export interface BeatPressure {
  /** 0…1 */
  processorPressureScore?: number;
  processorPressureState?: 'watch' | 'brake' | 'critical' | string;
  waveStarterHoldActive?: boolean;
}

/** Answer to the pressure. null = no wish of its own, the normal window holds. */
export interface BeatProtection {
  mode: 'normal' | 'armed' | 'protected' | 'emergency';
  pressureScore: number;
  targetHorizonSec: number | null;
  minAheadSec: number | null;
  maxStepsPerTick: number | null;
  reason: string;
}

export interface PrefillRequest {
  /** Missing = start at the next step that is still in time. */
  nextStep?: number | null;
  audioNowSec: number;
  stepDurationSec: number;
  minAheadSec?: number;
  targetHorizonSec?: number;
  maxStepsPerTick?: number;
}

/** What one tick of the timer may place. */
export interface PrefillWindow {
  audioNowSec: number;
  stepDurationSec: number;
  /** A step closer than this is too late and is dropped. */
  minAheadSec: number;
  scheduleUntilSec: number;
  maxStepsPerTick: number;
  /** First step to place; after a stall already the first one that is still in time. */
  nextStep: number;
  safeStartStep: number;
  resynced: boolean;
  staleStepsDropped: number;
}

export interface TickWindowRequest {
  audioCtx: AudioContext;
  bpm: number;
  nextStep?: number | null;
  minAheadSec?: number;
  targetHorizonSec?: number;
  maxStepsPerTick?: number;
  beatProtection?: BeatPressure;
}

export interface TickWindow extends PrefillWindow {
  sharedTime: GridClock;
  incomingStep: number;
  beatProtection: BeatProtection;
}

export interface StepTime {
  absoluteStep: number;
  timeSec: number;
  stepDurationSec: number;
  audioNowSec: number;
  minAheadSec?: number;
}

/** One sixteenth with its time. */
export interface StepPlan extends Required<StepTime> {
  /** Step in the bar, 0…15. */
  step16: number;
  barIndex: number;
  /** Too late: nothing may sound any more, the step is only counted. */
  stale: boolean;
  staleBySec: number;
}

/** What happens at a step, in this order. A fault in one does not keep the others from sounding. */
export interface StepActions {
  scheduleMetronomePulse?: (plan: StepPlan) => void;
  scheduleDrumStep?: (plan: StepPlan) => void;
  scheduleBassStep?: (plan: StepPlan) => void;
  applyMyzelStep?: (plan: StepPlan) => void;
}

/* ---- Groove and generated patterns ---- */

/** The state of the myzel field as the pattern generators hear it, all 0…1. */
export interface GrooveDescriptors {
  cohesion: number;
  turbulence: number;
  crystallization: number;
  pressure: number;
  fracture: number;
  orbitality: number;
  recurrence: number;
}

export interface GrooveState {
  time: number;
  descriptors: GrooveDescriptors;
  spectralCentroidHz: number;
}

export interface ForgeDrumStep {
  active: boolean;
  /** 0…1 */
  accent?: number;
}

export interface ForgeBassStep {
  active: boolean;
  /** Pitch above the root as a frequency ratio, plus octaves. */
  ratio: number;
  octave: number;
  accent?: number;
  /** Sounds on into the next step. */
  tie?: boolean;
  glideToNext?: boolean;
}

/** "Rhythm Forge": drums and bass for one bar, grown from the field. Sixteen steps each. */
export interface ForgeRhythmPattern {
  barIndex: number;
  bass: ForgeBassStep[];
  kick: ForgeDrumStep[];
  snare: ForgeDrumStep[];
  hat: ForgeDrumStep[];
  /** 0…1; 0.5 = straight. */
  swing: number;
  noteLength: number;
  /** Root at the time the bar was made. The scheduler plays with the current one. */
  rootHz: number;
}

/** What a Rhythm Forge bar is made of. The same request serves drums and bass; `kind` is only a label. */
export interface ForgePatternRequest {
  kind?: string;
  barIndex: number;
  seed: number;
  rootHz: number;
  baseSwing: number;
  descriptors: GrooveDescriptors;
  flavor: ForgeFlavor;
}

export type ForgeFlavor = 'rooted' | 'braided' | 'fractured';

export interface PsyBassStep {
  active: boolean;
  semitone: number;
  octave: number;
  accent: number;
  length: number;
  ghost?: boolean;
  glideToNext?: boolean;
  /** Pitch above the root, already fitted to the tuning. */
  pitchRatio?: number;
}

export interface PsyBassPattern {
  barIndex: number;
  style: string;
  steps: PsyBassStep[];
  stepCount: number;
  rootHz: number;
  swing: number;
  pitchMode?: 'classic-semitone' | 'follow-grid';
  tuningId?: string;
}

/** What a PsyBass bar is made of. */
export interface PsyBassRequest {
  barIndex: number;
  style: string;
  seed: number;
  rootHz: number;
  swing: number;
  bassGrit: number;
  pressure: number;
  descriptors: GrooveDescriptors;
  /** Missing = the original semitones. */
  pitchMode?: string;
  tuningId?: string;
}

/** The pattern of this bar: the kept one, or a new one that still has to be stored. */
export interface PatternCandidate<Pattern> {
  pattern: Pattern;
  nextPattern: Pattern;
  nextBarIndex: number;
  generated: boolean;
  /** The patterns are kept for one bar; then `true` and both refs are written. */
  cacheWriteRequired: boolean;
}

/** Last pattern of a generator and the bar it was made for. */
export interface PatternCache<Pattern> {
  currentPattern: Pattern | null;
  currentBarIndex: number | null;
}

/* ---- Bass ---- */

export interface BassNoteOptions {
  /** Bends up at the end; without a target by about a tone. */
  glideToNext?: boolean;
  /** Pitch of the next note, for a true glide. */
  glideTargetHz?: number;
  ghost?: boolean;
  /** Lock of this note: opens or closes the filter, 1 = as set. */
  cutoffScale?: number;
}

/** A bass note that has been handed over to the sound. */
export interface BassNoteHandle {
  /** Including the attack shift of the bass lane. */
  startTime: number;
  /** false = it begins within 15 ms and can no longer be taken back. */
  cancel(): boolean;
  /** 0 = plays in the bass worklet. */
  nodeCount: number;
}

/** Plays a bass note. null = nothing sounds: a value is missing, the note is silent, or its time has passed. */
export type PlayBassNote = (
  time: number,
  hz: number,
  level: number,
  durationSec: number,
  accent?: number,
  options?: BassNoteOptions
) => BassNoteHandle | null;

/** Where the bass goes. In the Live Room with the effect that Enter opens; the previews have an output of their own. */
export type BassNoteAction = LiveBassOutput | BassAudition;

interface BassOutput {
  nexusParamsRef: { current: LiveParams };
  /** Own output instead of the bass lane. */
  bassDestination?: AudioNode | null;
  /** Preview: not drawn as a played note, and the pitch slider no longer moves it. */
  bassVoiceAudition?: boolean;
  /** false = play exactly at the time given. */
  applyLiveAttack?: boolean;
}

export interface LiveBassOutput extends BassOutput {
  audioCtx: AudioContext;
  ensureFinalMixBus: (ctx: AudioContext) => AudioNode;
  enterHoldPsyFxEnabled: boolean;
  /** Enter is held down: the effect send is open. */
  enterHoldRef: Ref<boolean>;
  ensureEnterHoldPsyFxDevice: (ctx: AudioContext) => unknown;
  enterHoldPsyFxSendsRef: Ref<Record<string, GainNode | null>>;
}

export interface BassAudition extends BassOutput {
  audioCtx: BaseAudioContext;
  enterHoldPsyFxEnabled?: false;
}

/** Name of a clip and the clip it stood for; a changed clip is a new object. */
export interface ClipPlaybackCache {
  id: string;
  clip: BassClipLike | null | undefined;
}

/** Root held for a whole bar (clips with the root binding 'bar-frozen'). */
export interface ClipBarRoot {
  clipId: string;
  barIndex: number;
  rootHz: number;
}

/** One step of a clip that is handed to the clip player. */
export interface ClipStepRequest {
  clip: BassClipLike;
  /** Absolute step. */
  step: number;
  time: number;
  rootHz: number;
  bassLevel: number;
  quantizeBpm: number;
  playBassNote: PlayBassNote;
}

/** Prepared step of the clip player; can be replaced while it is still at least 120 ms ahead. */
export interface ClipStepJob extends ClipStepRequest {
  voices: (BassNoteHandle | null)[];
}

export type BassBranch =
  | { kind: 'inactive' }
  | { kind: 'clip'; bassClipId: string }
  | { kind: 'rhythmforge' | 'psybass' | 'classic'; pattern: string };

/* ---- Drums ---- */

/** A saved beat as it is stored: a step grid with a name and a kit of its own. */
export type SavedBeat = DrumGrid & { drumKit?: string; laneKitOverrides?: Record<string, string | undefined>; laneSettings?: DrumLaneSettingsMap };

/** A saved beat, normalised and sorted by sixteenth. The key is the beat object itself: an edit makes a new one. */
export interface CompiledBeat {
  laneSettings: DrumLaneSettingsMap | undefined;
  program: DrumPatternState;
  bucketSteps: number;
  /** Hits per sixteenth; `startRatio` is 0…1 over the whole beat. null = not sorted yet. */
  buckets: ActiveDrumStepEvent[][] | null;
}

/** One step of a saved beat. */
export interface BeatStepRequest {
  drumMachine: DrumMachine;
  entry: SavedBeat | null | undefined;
  /** Absolute step. */
  stepIndex: number;
  time: number;
  stepDurationSec: number;
  drumLevel: number;
  drumStyle: BeatDrumStyle;
  runtimeGlobalKit: string;
  laneKitOverrides: Record<string, string | undefined>;
  /** Missing = those of the beat. */
  laneSettings?: DrumLaneSettingsMap;
}

export type DrumBranch =
  | { kind: 'inactive' }
  | { kind: 'live-grid' | 'exported'; entry: SavedBeat }
  | { kind: 'rhythmforge' | 'classic'; pattern: string };

/** Answer of the two classifiers. Only `branch` counts; the rest are labels. */
export interface Classified<Branch> {
  branch: Branch;
  probeKind: string;
  schedulingStillBoundaryOwned: boolean;
  cacheWritesStillBoundaryOwned: boolean;
  audioOwned: boolean;
  runtimeOwned: boolean;
}

/* ---- What a step works with ---- */

/** Memory from step to step; belongs to the app, written only by the scheduler. */
export interface RhythmCacheRefs {
  rhythmForgeDrumPatternRef: Ref<ForgeRhythmPattern | null>;
  rhythmForgeBassPatternRef: Ref<ForgeRhythmPattern | null>;
  rhythmForgeDrumBarIndexRef: Ref<number | null>;
  rhythmForgeBassBarIndexRef: Ref<number | null>;
  rhythmForgeSeedRef: Ref<number>;
  psyBassPatternRef: Ref<PsyBassPattern | null>;
  psyBassBarIndexRef: Ref<number | null>;
  bassClipPlaybackCacheRef: Ref<ClipPlaybackCache>;
  bassClipBarRootRef: Ref<ClipBarRoot>;
}

/** Read once per step, so that a control takes effect with the next sixteenth. */
export interface RhythmReadPorts {
  readDrumStyle(): BeatDrumStyle;
  resolveCurrentBassRootHz(): number;
  resolveGrooveState(timeSec: number): GrooveState;
  readQuantizeBpm(): number;
  readMetronomeAudioNowSec(): number;
  readBassClipById(id: string): BassClipLike | null | undefined;
}

export interface RhythmActionPorts {
  scheduleStableRhythmMetronomePulse(plan: StepPlan, audioNowSec: number): void;
  playBassNote: PlayBassNote;
  /** Set when the clip player exists. */
  scheduleBassClipStep(step: ClipStepRequest): void;
  applyMyzelLayerStep(timeSec: number, step16: number): void;
}

export interface RhythmPorts {
  cacheRefs: RhythmCacheRefs;
  readPorts: RhythmReadPorts;
  actionPorts: RhythmActionPorts;
}

/** Everything about one step, read once and then the same for drums and bass. */
export interface StepLocals {
  /** Step in the bar, 0…15. */
  step: number;
  barIndex: number;
  drumStyle: BeatDrumStyle;
  drumLaneKitOverrides: Record<string, string | undefined>;
  /** Root of the bass in Hz. */
  root: number;
  groove: GrooveState;
  grooveDescriptors: GrooveDescriptors;
  rhythmForgeBaseSwing: number;
}

export interface DrumStepValues {
  drumLevel: number;
  drumKit: string;
  drumStyle: BeatDrumStyle;
  drumLaneKitOverrides: Record<string, string | undefined>;
  stepDurationSec: number;
}

export interface BassStepValues {
  bassLevel: number;
  bassGrit: number;
  rootHz: number;
  stepDurationSec: number;
  /** Never there: `bIe` does not fill them. The PsyBass branch asks for them and so always plays the original semitones. */
  psyBassPitchMode?: undefined;
  gridTuning?: undefined;
}

export interface StepFrame extends RhythmPorts {
  plan: StepPlan;
  params: LiveParams;
  stepLocals: StepLocals;
  drumStepVoiceValues: DrumStepValues;
  bassStepVoiceValues: BassStepValues;
}

/** What the loop hands over per step. */
export interface StepExecution {
  stationaryPlan: StepPlan;
  params: LiveParams;
  stepDurationSec: number;
  selectedExportedDrumConfig: SavedBeat | null | undefined;
  drumMachine: DrumMachine;
  /** The beat already plays elsewhere (stable music lane): no drums from here. */
  suppressLegacyDrumWhenStableMusicLaneBeatRunning?: boolean;
}

/** The loop with everything it needs for its whole life. */
export interface SchedulerLoop {
  audioCtx: AudioContext;
  nexusParamsRef: Ref<LiveParams>;
  /** `nextAbsoluteStep` on it is the only memory of how far the beat has been placed. */
  nexusRefs: LiveGraphRef;
  drumMachine: DrumMachine;
  boundaryPorts: RhythmPorts;
  selectedExportedDrumConfig?: SavedBeat | null;
  readSelectedExportedDrumConfig?: () => SavedBeat | null | undefined;
  readStableMusicLaneBeatWorkletOnly?: () => boolean | undefined;
  clearStableRhythmMetronomeTimeouts: () => void;
}

/* ---- Myzel layer ---- */

/** The mycelium voice follows the beat: gate, timbre and level are set once per sixteenth. */
export interface MyzelLayerAction {
  audioCtx?: AudioContext;
  nexusRefs: LiveGraphRef;
  myzelEnabled: boolean;
  /** 'installation' = the installation has a sound of its own, this voice falls silent. */
  myzelTopologyModeRef: Ref<string>;
  bassRootMode: string;
  bassRootHz: number;
  readInterpreterMyzelBaseHz: () => number;
  ensureMyzelSynth: (ctx: AudioContext) => unknown;
  myceliumSnapshotRef: Ref<MyceliumState>;
  /** The timbre is worked out anew every so many steps. */
  myzelStep16ths: number;
  myzelLayerModRef: MyceliumLayerRef;
  /** 0…1: how open the voice is at the moment. */
  myzelGateRef: Ref<number>;
  intensityGlobal: number;
  myzelBallMode: any;
  myzelNodeMode: any;
  /** Name of the gate pattern. */
  myzelPattern: string;
  /** Weave: overtones of the drone. Constellation: the layout of the nodes. Both 0…1. */
  myzelInterpreterMix: { weaveBlend: number; constellationBlend: number };
  readActiveDroneOvertoneMix: () => OvertoneMix | null | undefined;
}

export interface MyzelLayerStepAction extends MyzelLayerAction {
  audioCtx: AudioContext;
  resolveBaseHz: () => number;
  /** The current props of the room; the closures of the effect would keep the old ones. */
  __xenLiveRhythmArgs?: Ref<{ myzelLayerStepAction: MyzelLayerAction }>;
}

/* ---- The hook ---- */

/** Notes from the time the scheduler was taken out of the app, handed along with the values. Nobody reads them. */
export type ExtractionLabels = Partial<
  Record<
    | 'stableRhythmLaneSchedulerEffectExtractedFromAppTsx'
    | 'reactLifecycleNowHookOwned'
    | 'appStillSuppliesEffectInputs'
    | 'schedulerLoopStillProbeOwned'
    | 'hotPathAddsNoPerStepBuilder'
    | 'browserFunctionalSanityRequiredAfterThisCut',
    true
  >
>;

/** What the room gives the scheduler (`xIe`). Missing ports are added there. */
export interface RhythmSchedulerInput extends ExtractionLabels {
  audioCtx: AudioContext | null;
  nexusActive: boolean;
  ensureDrumMixBus: (ctx: AudioContext) => GainNode;
  freqFromY: (y: number) => number;
  myceliumSnapshotRef: Ref<MyceliumState>;
  bassNoteAction: Omit<LiveBassOutput, 'audioCtx'>;
  myzelLayerStepAction: MyzelLayerAction;
  boundaryPorts: RhythmCacheRefs &
    Pick<RhythmReadPorts, 'readBassClipById'> &
    Pick<RhythmActionPorts, 'scheduleStableRhythmMetronomePulse'>;
  schedulerLoop: Pick<
    SchedulerLoop,
    'nexusParamsRef' | 'nexusRefs' | 'selectedExportedDrumConfig' | 'clearStableRhythmMetronomeTimeouts'
  >;
  readStableMusicLaneBeatWorkletOnly?: () => boolean | undefined;
}

/** Controls the drum style is made from. */
export type DrumStyleControls = Partial<Pick<LiveDrumParams, 'drumEdge' | 'drumSoftness' | 'drumAir' | 'drumSnap'>> & {
  grooveSwing?: number;
};
