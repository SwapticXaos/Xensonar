/* Sound of particles and residents (src/audio/entrophon/02b_particle_fx_and_async_samples.js).

     ParticleHit → plan (src/ts/runtime/particleTonePlanner.ts) → tones, a sample (SampleHit) or grains (GrainJob), plus the body

   Zero runtime bytes. */

/** Permission for one voice; null instead of it = refused. */
export interface VoicePermit {
  gainScale: number;
  release(): void;
  auxTargets?: AudioNode[];
}

/** Hit as it comes from the field, the grid or a preview. */
export interface ParticleHit {
  freq: number;
  rootFreq?: number;
  volume: number;
  /** Collision strength before the Live Room particle level. */
  excitation?: number;
  /** Audio time; missing = now. */
  when?: number;
  requestedAtMs?: number;
  /** `particle` (default), `resident` or `preview`. */
  sourceKind?: string;
  /** Sound for this hit only. */
  presetOverride?: string;
  targetDestination?: AudioNode;
  impactPosition?: { x: number; y: number };
  sustainExtended?: boolean;
  previewDurationSec?: number;
  agentIndex?: number;
  /** The caller has already counted this Nodal hit. */
  nodalIngressChecked?: boolean;
  traceId?: any;
  [own: string]: any;
}

/** Sample of a particle or resident. It is loaded first, so it may arrive too late or for a sound no longer chosen. */
export interface SampleHit {
  ctx: AudioContext;
  sampleId: string;
  volume: number;
  output: AudioNode;
  auxTargets?: AudioNode[];
  requestedAtMs?: number;
  startTime?: number;
  rootFreq?: number;
  acquireVoice?: () => VoicePermit | null | undefined;
  /* A preview plays the whole sample */
  previewFullSample?: boolean;
  previewDurationSec?: number;
  /* What must still be the same when the sample is loaded */
  sourceFenceId?: any;
  sourceFenceGeneration?: any;
  getLiveContext?: () => any;
  getLiveParticlePreset?: () => any;
  getLiveParticleSourceGeneration?: () => any;
}

export interface ParticleSampleHit extends SampleHit {
  baseFreq: number;
  axes?: { brightness: number; attackHardness: number };
  profileMode?: string;
}

export interface ResidentSampleHit extends SampleHit {
  targetHz: number;
  /** The length stays, only the pitch changes. */
  elasticPitchStable?: boolean;
}

export interface Grain {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** Note made of grains. */
export interface GrainJob {
  destination: AudioNode;
  buffer: AudioBuffer;
  noteStart: number;
  noteEnd: number;
  nominalDur: number;
  safeRate: number;
  /** Window with constant total level; null = the plain one. */
  grainGainCurve: Float32Array | null;
  grainDurOut: number;
  grainSpacing: number;
  jitterRatio: number;
  latticePhase: number;
  grainCount: number;
  safeOffsetSec: number;
  maxSrcStart: number;
  sourceEndSec: number;
  srcTravel: number;
  /** Next grain to schedule. */
  nextIndex: number;
  active: Set<Grain>;
  cancelled: boolean;
}

/** One clock per audio context; the jobs take turns. */
export interface GrainClock {
  ctx: AudioContext;
  jobs: GrainJob[];
  timer: number | null;
  rotation: number;
  activeGrainCount: number;
  nextJobOrdinal: number;
}

/** Noise at the beginning of a note. */
export interface NoiseAccent {
  baseFreq: number;
  offset: number;
  volume: number;
  /** 0…1. */
  psyBias: number;
  targetDestinations?: AudioNode | AudioNode[];
  acquireVoice?: () => VoicePermit | null | undefined;
  intendedStartTimeSec?: number;
}

/** Body that a hit excites: short tones and noise through three filters. */
export interface BodyProfile {
  q: number;
  highpassHz: number;
  lowpassHz: number;
  attack: number;
  duration: number;
  bodyGain: number;
  noiseGain: number;
  voices: { type: OscillatorType; ratio: number; gain: number; delay?: number; detuneCents?: number }[];
}

/** Loaded sample with what is known about its pitch. */
export interface LoadedSample {
  buffer: AudioBuffer;
  baseHz?: number | null;
  baseHzSource?: string | null;
  /** false: the length stays when the pitch changes. */
  tempoPitchLinked?: boolean;
  playbackDurationSec?: number | null;
  [own: string]: any;
}

/** Sample that goes on as grains while a key is held (src/audio/05_sample_granular_hold.js). */
export interface HeldSample {
  start: number;
  duration: number;
  peak: number;
  release: number;
  extend(): void;
  releaseHold(): void;
  /** Schedules at most `budget` grains and returns their number. */
  schedule(budget: number): number;
  cut(): void;
  dispose(): void;
  sourcePositionAt(time: number): number;
  [own: string]: any;
}

export interface SampleHoldState {
  ctx: BaseAudioContext;
  held: boolean;
  voices: Set<HeldSample>;
  /** Those of `voices` that play grains now. */
  active: Set<HeldSample>;
  timer: ReturnType<typeof setTimeout> | null;
}
