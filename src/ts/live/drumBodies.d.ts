/* How a drum of the Live Room gets its sound (src/rhythm/03_live_drum_bodies.js, 04c_drum_scheduler_and_transport.js,
   src/audio/07_governor_and_drums.js). Zero runtime bytes.

     voice + kit + style + level → DrumRecipe      numbers of the synthesis
                                 → CompiledBody    rendered once, in idle time
                                 → played from the buffer on every further hit

   A hit whose body is not ready yet is played by the original synth and its body is queued. Pan and the
   cutting of the open hat belong to the hit, not to the body. */

import type { BeatDrumStyle, DrumLaneEqConfig } from '../runtime/drumEqAndBeatLibrary';
import type { DrumHost } from './voiceHost';
import type { DrumGrid } from './drumMachine';

/** Sound of a hit. The lanes "hatClosed" / "hatOpen" are called so here. */
export type DrumVoiceName = 'kick' | 'snare' | 'hat_closed' | 'hat_open' | 'clap' | 'perc';

/** Which lane a hit belongs to and what it does beyond the drum bus. */
export interface DrumLaneRoute {
  lane: string;
  /** Equalizer of the lane. */
  config?: DrumLaneEqConfig;
  /** 0…1: part that goes into the long hall. */
  hall?: number;
}

export interface SampleHitOptions {
  /** Shift −1…1. */
  pan?: number;
  /** Below 1 the recording is cut short, above 1 nothing changes. */
  decayLock?: number;
  /** 0…1: closes a low-pass, 1 = open. */
  toneLock?: number;
  lane?: string;
  eq?: DrumLaneEqConfig;
}

/** Drums on one bus (`D9`). There is one per audio context and bus. */
export interface DrumMachine {
  /** Clock the drawing follows. */
  __visualClock?: BaseAudioContext;
  /** Gives the volume to the drum rack and answers with the level the hits are to be played at.
      null = the bus has no rack, the hits carry the volume. */
  mixLevel?: ((volume: number) => number) | null;
  trigger(
    voice: string,
    timeSec: number,
    level: number,
    kit: string,
    style: Partial<BeatDrumStyle> | null | undefined,
    route?: DrumLaneRoute | null
  ): unknown;
  /** false = the recording is not loaded or too many are sounding; it is dropped, never played late. */
  triggerSample?(sampleId: string, timeSec: number, level: number, options?: SampleHitOptions): boolean;
  /** Loads the recordings of a beat and forgets those of the last one. */
  prepareSamples?(grid: Pick<DrumGrid, 'sampleSlots'> | null | undefined): Promise<(AudioBuffer | null | undefined)[]>;
  /** Without an id: all of them. */
  invalidateSample?(sampleId?: string): void;
  /** One step of a built-in pattern. */
  schedulePattern(
    pattern: string,
    step16: number,
    timeSec: number,
    level: number,
    kit: string,
    style: Partial<BeatDrumStyle> | null | undefined,
    laneKitOverrides?: Record<string, string | undefined>
  ): void;
  getDiagnostics?(): Record<string, unknown>;
}

/** The machine of the running Live Room: recordings can be loaded and exchanged. */
export type LiveDrumMachine = DrumMachine & Required<Pick<DrumMachine, 'triggerSample' | 'prepareSamples' | 'invalidateSample'>>;

/** Drum bus with its rack behind it. */
export type DrumBus = GainNode & { __xenDrumMix?: import('./drumRack').DrumRack };

/* ---- Recipe ---- */

/** Attack as a ramp, then a decay towards silence. */
export interface DrumEnvelope {
  initialGain: number;
  peakGain: number;
  attackSec: number;
  targetGain: number;
  targetTimeConstantSec: number;
}

/** Numbers of a kit from which the recipes are made. */
export interface DrumKitCharacter {
  kickPitchStart: number;
  kickPitchEnd: number;
  kickDecay: number;
  kickDrive: number;
  kickOsc: OscillatorType;
  kickClickHz: number;
  snareToneHz: number;
  snareNoiseHz: number;
  snareOsc: OscillatorType;
  hatHz: number;
  hatDecay: number;
  hatOscA: OscillatorType;
  hatOscB: OscillatorType;
  hatMetalMix: number;
  hatNoiseMix: number;
  noiseColor: number;
  clapBursts: number;
  /** Seconds between two claps. */
  clapSpacing: number;
  percRatio: number;
  percOsc: OscillatorType;
  percDecay: number;
}

export interface DrumRecipeBase {
  contractVersion: number | string;
  voice: string;
  kit: string;
  level: number;
  style: BeatDrumStyle;
  pan: number;
  bodyChannelLayout: 'mono-pre-pan' | string;
  sourceNoise: string;
  noiseStartsAtOffsetZero: boolean;
  /** What the hit does to the open hat. */
  runtimeInteraction: 'none' | 'register-open-hat' | 'choke-current-open-hat' | string;
  runtimeChokeReleaseSec: number | null;
  /** Two hits with the same key have the same body. Pan and swing are not in it. */
  readonly pcmBodyKey: string;
  pcmBodyFinite: boolean;
  exactPcmCacheRequiresSampleRate: boolean;
  /** The body contains noise: a render needs the noise of the machine. */
  exactPcmCacheRequiresNoiseTableIdentity: boolean;
  notes: readonly string[];
}

export interface KickRecipe extends DrumRecipeBase {
  kind: 'kick';
  bodyOsc: {
    wave: OscillatorType;
    frequencyStartHz: number;
    frequencyEndHz: number;
    gainStart: number;
    gainEnd: number;
    decaySec: number;
    stopSec: number;
  };
  click: { highpassHz: number; gainStart: number; gainEnd: number; decaySec: number; stopSec: number };
  driveAmount: number;
  lowpass: { startHz: number; endHz: number; sweepSec: number };
}

export interface SnareRecipe extends DrumRecipeBase {
  kind: 'snare';
  bodyOsc: {
    wave: OscillatorType;
    frequencyStartHz: number;
    frequencyEndHz: number;
    frequencyDecaySec: number;
    gainStart: number;
    gainEnd: number;
    gainDecaySec: number;
    stopSec: number;
  };
  noise: {
    bandpassHz: number;
    bandpassQ: number;
    highpassHz: number;
    gainStart: number;
    gainEnd: number;
    gainDecaySec: number;
    stopSec: number;
  };
  driveAmount: number;
  outputGain: { start: number; end: number; decaySec: number };
}

export interface HatRecipe extends DrumRecipeBase {
  kind: 'hat';
  open: boolean;
  filters: { highpassHz: number; bandpassHz: number; bandpassQ: number; lowpassHz: number; lowpassQ: number };
  noiseGain: number;
  metallic: {
    waveA: OscillatorType;
    waveB: OscillatorType;
    frequencyAHz: number;
    frequencyBHz: number;
    envelope: DrumEnvelope;
  };
  driveAmount: number;
  outputEnvelope: DrumEnvelope;
  sourceStopSec: number;
  /** Set for the Live Room: the body is rendered without `outputEnvelope`, the hit plays it, so that it can be cut. */
  liveOutputEnvelope?: boolean;
}

export interface ClapRecipe extends DrumRecipeBase {
  kind: 'clap';
  bursts: readonly Readonly<{ offsetSec: number; highpassHz: number; envelope: DrumEnvelope; sourceStopSec: number }>[];
}

export interface PercRecipe extends DrumRecipeBase {
  kind: 'perc';
  oscillator: {
    wave: OscillatorType;
    frequencyStartHz: number;
    frequencyEndHz: number;
    sweepSec: number;
    stopSec: number;
  };
  bandpass: { frequencyHz: number; q: number };
  gain: { start: number; end: number; decaySec: number };
}

/** Voice of an expansion kit with a model of its own. Which of the optional fields are there depends on `type`. */
export interface ExtendedDrumSpec {
  type: 'analogKick' | 'modal' | 'fm' | string;
  durationSec: number;
  level: number;
  brightness: number;
  attackSec: number;
  /* analogKick: the pitch falls from start over knee to end */
  startHz?: number;
  kneeHz?: number;
  endHz?: number;
  kneeSec?: number;
  settleSec?: number;
  drive?: number;
  clickHz?: number;
  clickGain?: number;
  clickDecay?: number;
  /* modal: partials as ratios of baseHz */
  baseHz?: number;
  ratios?: readonly number[];
  /* fm: modulator ratio, depth, and steps of the coarse quantiser (0 = none) */
  ratio?: number;
  index?: number;
  steps?: number;
}

export interface ExtendedRecipe extends DrumRecipeBase {
  kind: 'extended';
  xenSpec: ExtendedDrumSpec;
}

export type DrumRecipe = KickRecipe | SnareRecipe | HatRecipe | ClapRecipe | PercRecipe | ExtendedRecipe;

/** What a recipe is made from. */
export interface DrumRecipeRequest {
  voice: string;
  level: number;
  kit: string;
  style: BeatDrumStyle;
}

/* ---- Body ---- */

export type OfflineContextFactory = (channels: number, frames: number, sampleRate: number) => OfflineAudioContext;

export interface BodyRenderOptions {
  sampleRate: number;
  /** At least one second of the noise the machine plays with. */
  noiseTable?: Float32Array | null;
  tailMarginSec?: number;
  offlineContextFactory?: OfflineContextFactory;
}

/** Rendered body: mono, without pan. */
export interface CompiledBody {
  compilerVersion: number;
  bodyKey: string;
  cacheKey: string;
  sampleRate: number;
  noiseTableIdentity: string;
  /** From this frame on only the tail of the filters. */
  sourceStopFrame: number;
  frameLength: number;
  renderedDurationSec: number;
  samples: Float32Array;
  peak: number;
  rms: number;
  tailPeak: number;
  bodyChannelLayout: string;
  panOwnedHere: boolean;
  chokeOwnedHere: boolean;
  clockOwnedHere: boolean;
  productOwnerChanged: boolean;
}

/** Body in the store of a machine (at most 128 or 12 MB, the longest unused goes first). */
export interface PreparedBody {
  buffer: AudioBuffer;
  recipe: DrumRecipe;
}

/** Body that waits for idle time. At most 64 wait; the oldest is given up, the hit itself has long sounded. */
export interface BodyJob {
  ctx: BaseAudioContext;
  build(): Promise<void>;
  fail(error: unknown): void;
  cancel?(): void;
}

/** The hat that is open right now: a node of its own, or a voice in the worklet. */
export interface OpenHat {
  gain?: GainNode | null;
  host?: DrumHost;
  /** Plays a prepared body; then the tail of the filters is already in it. */
  cached?: boolean;
}
