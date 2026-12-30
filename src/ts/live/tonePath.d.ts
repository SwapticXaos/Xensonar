/* Smaller structures of the sound path: the drone of the myzel, the queue of particle hits, the touch of the grid keyboard.
   Zero runtime bytes. */

import type { QueuedHit } from '../runtime/particleTraffic';

/** Nodes of the drone (src/audio/03_recorder.js).
    carrier + sub → low-pass → body → pan ← formants, overtones, constellation;
    pan → drive → colour → master, and colour → air (high-pass, delay, feedback). */
export interface DroneNodes {
  carrierOsc: OscillatorNode;
  subOsc: OscillatorNode;
  carrierGain: GainNode;
  subGain: GainNode;
  bodyGain: GainNode;
  lowpass: BiquadFilterNode;
  pan: StereoPannerNode;
  driveGain: GainNode;
  driveShaper: WaveShaperNode;
  colorPostGain: GainNode;
  airSend: GainNode;
  airWetGain: GainNode;
  airDelay: DelayNode;
  airFeedback: GainNode;
  airHighpass: BiquadFilterNode;
  master: GainNode;
  /* Three each; filter or oscillator n belongs to gain n */
  formantFilters: BiquadFilterNode[];
  formantGains: GainNode[];
  overtoneOscs: OscillatorNode[];
  overtoneGains: GainNode[];
  constellationFilter: BiquadFilterNode;
  constellationOscs: OscillatorNode[];
  constellationGains: GainNode[];
}

/** Hit of a particle or resident that waits for its grid point (src/audio/01_voice_and_rfl_ownership.js). */
export interface WaitingHit extends QueuedHit {
  agentIndex?: number;
  freq: number;
  rootFreq: number;
  preset: string;
  x?: number;
  y?: number;
}

/** How fast and in which direction the grid keyboard was played last. */
export interface KeyRun {
  lastAtMs: number;
  /** Fast keys in a row. */
  burstCount: number;
  glissActiveUntilMs: number;
  lastPitchIdx: number | null;
  directPreviewCooldownUntilMs: number;
  chordClusterStartedAtMs: number;
  chordClusterCount: number;
  /** −1 down, 1 up, 0 none. */
  glissRunDirection: number;
  glissRunLength: number;
  rootFollowControl: RootFollowControl;
}

/** Holds back root changes that come faster than the Root Follow Loop can follow. */
export interface RootFollowControl {
  lastAppliedAtMs: number;
  lastAppliedHz: number | null;
  freezeStartedAtMs: number | null;
  lastPressureMode: string | null;
  /* Counters */
  liveDirectCount: number;
  watchDirectCount: number;
  rateLimitedCount: number;
  freezeHeldCount: number;
  recoupleCount: number;
}

/** Queues of the grid: hits and overtone notes that wait for their time (src/audio/01_voice_and_rfl_ownership.js). */
export interface GridQueueRefs {
  /** Audio time of a grid point; null = none yet. */
  quantizeAnchorRef: { current: number | null };
  nexusRefs: { current: any };
  nexusParamsRef: { current: any };
  waveCollisionQueueRef: { current: WaitingHit[] };
  /** Last hit seen, by particle. */
  particleQuantizeSeenRef: { current: number[] };
  particleQuantizeTimerRef?: { current: number | null };
  particleQuantizeRafRef?: { current: number | null };
  waveOvertoneArpQueueRef: { current: WaitingOvertone[] };
}

/** Note of the overtone arpeggio. */
export interface WaitingOvertone {
  dueTime: number;
  freq: number;
  duration: number;
  waveform: OscillatorType;
  amp: number;
  q: number;
  cutoff: number;
  prominence: number;
}
