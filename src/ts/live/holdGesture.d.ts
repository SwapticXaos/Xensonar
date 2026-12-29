/* A held key or a held Enter that repeats in a pattern ("Thunder"): from the gesture on the page to the clock in the
   worklet. Zero runtime bytes.

     HoldGesture  (key goes down, phase, interval)
       → HoldPulse    (one step of the pattern, played by the page)
       → HoldSession  (the notes of the first step are captured …)
       → HoldClock    (… and the worklet repeats them from then on) */

import type { CoreHost } from './soundCore';

/** Which input holds: Enter / Wave Starter or the keyboard. */
export type HoldLane = 'wellenstart' | 'klaviatur';

/** Tempo changes in progress, so that a clock in the worklet can follow them (`__XenLiveTempo.clockWarp`). */
export interface TempoWarp {
  /** Counts up with every change. */
  v: number;
  /** BPM the app counts with during the change: a step of `intervalMs` is worth intervalMs / 1000 · key / 60 beats. */
  key: number;
  /** Tempo before the first change, in BPM. */
  base: number;
  /** Frames per second of the clock it was made for. */
  rate: number;
  /** In order of time; the last one goes on for ever. */
  segs: TempoSegment[];
}

/** One tempo change: linear in beats from `f` to `to`. Seconds of the AudioContext and quarter-note beats. */
export interface TempoSegment {
  t0: number;
  b0: number;
  /** BPM at the start. */
  f: number;
  /** BPM per beat; 0 = a jump. */
  k: number;
  t1: number;
  b1: number;
  /** BPM from `t1` on. */
  to: number;
}

/** Pitch of every step as a ratio to the held tone; missing when no step is transposed. */
export interface HoldPitch {
  ratios: number[];
  /** The same relative to the first step. */
  captureRatios?: number[];
  /** Changes whenever a ratio changes. */
  signature: string;
}

/** Pattern a Hold Pattern Plan gives a single gesture; fixed when the key goes down. */
export interface HoldPlanStep {
  slots: number;
  bars: number;
  steps: number[];
  volumes: number[];
  micro: number[];
  pitchState: HoldPitch | null;
  signature: string;
  [own: string]: any;
}

export interface HoldGesture {
  lane: HoldLane;
  keyId: string;
  active: boolean;
  /** Start of the musical phase: every step is counted from here. */
  startedAtMs: number;
  lastUpdatedAtMs: number;
  lastPulseAtMs: number;
  nextPulseAtMs: number;
  /** The first attack waits for its grid position. */
  quantizedAttackPending: boolean;
  segmentsPerBar: number;
  intervalMs: number;
  referenceBars: number;
  targetHz: number | null;
  sustainExtendActive: boolean;
  /** Extended once, extended until the key goes up. */
  sustainExtendLatched: boolean;
  sustainExtendSinceMs: number | null;
  articulation: string;
  extendPolicy: string;
  /** Steps so far, silent ones included; the index of the next step. */
  pulseCount: number;
  visualUpdateCount: number;
  repeatUpdateCount: number;
  hpp?: HoldPlanStep | null;
  /** Steps with their own volume or timing, played by the page. */
  hpm02Expressive?: boolean;
  /** The same, but played by Nodal's own clock. */
  hpm02NativeNodalDynamics?: boolean;
  /* Steps of a sample are planned ahead on the audio timeline. */
  sampleClock04Ctx?: BaseAudioContext;
  sampleClock04Signature?: string;
}

/** All held keys, plus counters for the diagnostics. */
export interface HoldGestures {
  gestures: Record<HoldLane, Record<string, HoldGesture>>;
  /** Last start per key: a new gesture never gets the same start time. */
  lastStartByLane?: Record<HoldLane, Record<string, number>>;
  immediateHitCount: number;
  loopPulseCount: number;
  repeatAbsorbedCount: number;
  releaseCount: number;
  skippedCatchupCount: number;
  patternMutedPulseCount: number;
}

/** One step that sounds. */
export interface HoldPulse {
  lane: HoldLane;
  keyId: string;
  targetHz: number | null;
  intervalMs: number;
  segmentsPerBar: number;
  referenceBars: number;
  pulseIndex: number;
  sustainExtendActive: boolean;
  articulation: string;
  extendPolicy: string;
  reason: string;
  /** Planned ahead: due then, not now. */
  dueAtMs?: number;
  slotGain?: number;
  expressive?: boolean;
  sampleClock04?: boolean;
}

/** Everything a worklet needs to repeat a held note by itself. */
export interface HoldClock {
  warp: TempoWarp | null;
  startSec: number;
  intervalMs: number;
  pattern: number[];
  slotVolumes: number[];
  slotMicrotiming: number[];
  pitchRatios?: number[];
  pitchSignature?: string;
}

/** A tone of the first step on its way into the worklet clock. */
export interface HoldTone {
  host: CoreHost;
  /** Session of the host at that time; a newer one makes the tone invalid. */
  epoch: number;
  frame: number;
  slot: number;
  /** The record as the core got it. */
  copy: Uint32Array;
  /** Builds the record again for another timbre position. */
  rebuild?: ((x: number) => Uint32Array) | null;
}

/** Timbre prepared in the background, waiting for its worklet clock. */
export interface HoldTimbre {
  host: any;
  revision: number;
  tap: any;
  xNorm: number | null;
}

/** A held key on its way from the page to the worklet clock. `armed`: the worklet owns the steps from `handoffIndex` on. */
export interface HoldSession {
  /** `<lane>:<key>` */
  key: string;
  id: number;
  ctx: BaseAudioContext;
  hz: number;
  /** Sound and pattern; another signature means another session. */
  signature: string;
  gestureStartAtMs: number;
  startFrame: number;
  intervalMs: number;
  pattern: number[];
  vols: number[];
  micros: number[];
  pitchState: HoldPitch | null;

  hosts: Set<CoreHost>;
  epochs: Map<CoreHost, number>;
  listeners: Map<CoreHost, (event: MessageEvent) => void>;
  hostCounts: Map<CoreHost, number>;

  index: number;
  /** Next step the page would play. */
  mainIndex?: number;
  handoffIndex?: number;
  /** Tones captured so far. */
  count: number;
  /** Slot volume the captured note was played with. */
  capturedGain?: number;
  /** While the first step is collected. */
  pending?: HoldTone[] | null;
  /** The tones the worklet repeats. */
  program?: HoldTone[];
  captureFrame?: number;
  clock?: HoldClock;
  sealed?: boolean;
  armed: boolean;
  /** Given up: the page keeps playing this key. */
  unsupported?: boolean;

  /* Timbre by pointer position while the key is held. */
  gradientEnabled?: boolean;
  gradientMode?: any;
  initialGradientAmount?: number;
  initialX?: number | null;
  desiredModRevision?: number;
  lastAcceptedModAt?: number;
  pendingTimbre?: HoldTimbre;
}

/** Background render of new timbres, one per audio context. */
export interface HoldTimbreWorker {
  worker: any;
  busy: boolean;
  ready: boolean;
  abort: AbortController;
  timer: ReturnType<typeof setTimeout> | null;
  nextAt: number;
  error?: string;
}

/** Newest timbre a session asked for; older ones are never rendered. */
export interface HoldTimbreRequest {
  session: HoldSession;
  records: Uint32Array[];
  /** Frames after the first tone of the step. */
  offsets: number[];
  revision: number;
  host: CoreHost;
  xNorm: number | null;
}

/** A step of a sample that is reserved on the audio timeline and can still be cancelled. */
export interface SampleStepToken {
  ctx: BaseAudioContext;
  atSec: number;
  /** The held key. */
  owner: {
    ctx: BaseAudioContext;
    lane: string;
    code: string;
    epoch: number;
    /** Counts up with every cancellation; steps of an older one are void. */
    generation: number;
    ended: boolean;
    items: Set<SampleStepToken>;
  };
  generation: number;
  cancelled: boolean;
  stop: (() => void) | null;
  id: number;
}

/** Key goes down or repeats (`w4`). */
export interface HoldPress {
  state: HoldGestures;
  lane: HoldLane;
  keyId: string;
  /** Repeat of the keyboard, not a new attack. */
  isRepeat: boolean;
  nowMs: number;
  bpm: number;
  segmentsPerBar: number;
  referenceBars?: number;
  targetHz?: number | null;
  sustainExtendActive: boolean;
  activeSteps: number[];
  /** The first step has its own timing, so the page may not play it at once. */
  deferFirstPulse?: boolean;
  /** Next grid position, if attacks are quantized. */
  quantizedAttackAtMs?: number | null;
}

/** Answer to a press: play now, or leave it to the pattern. */
export interface HoldPressResult extends Omit<HoldPulse, 'pulseIndex'> {
  allowImmediateAudio: boolean;
  visualRipple: boolean;
}

type PerLane<Value> = Record<HoldLane, Value>;

/** Look at all held keys at one moment: which steps are due (`Nie`). */
export interface HoldTick {
  state: HoldGestures;
  nowMs: number;
  bpm: number;
  segmentsByLane: PerLane<number>;
  referenceBarsByLane?: PerLane<number>;
  maxPulses: number;
  sustainExtendActive: boolean;
  activeStepsByLane?: PerLane<number[]>;
  /** Timing per step as a share of the step. */
  microByLane?: PerLane<number[]>;
  volumesByLane?: PerLane<number[]>;
  /** Steps differ in volume or timing. */
  expressiveByLane?: PerLane<boolean>;
  /* Samples are planned ahead on the audio timeline. */
  sampleLanes?: PerLane<boolean>;
  sampleAudioCtx?: AudioContext | null;
  sampleLookaheadMs?: number;
  /** Another signature: what was planned is cancelled and planned again. */
  sampleSignatures?: PerLane<string>;
}
