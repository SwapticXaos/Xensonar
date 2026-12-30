/* One tone on its way to an output (`twe`, `ewe` in src/audio/entrophon/02_worklet_and_voice_backend.js): asked for,
   admitted by the voice budget, sounding, released. Zero runtime bytes. */

import type { HoldSession } from './holdGesture';
import type { VoiceAdmissionController, VoiceAdmissionHandle, VoiceEventPlan } from '../runtime/voiceAdmission';

/** Context of a tone: who asks and how it is held. */
export interface ToneOptions {
  source?: 'wave' | 'particle' | string;
  lane?: 'wave' | 'keyboard' | string;
  /** Budget of the attack this tone belongs to. */
  plan?: VoiceEventPlan | null;
  /** 0…1: how much the tone would be missed. */
  prominence?: number;
  intendedStartTimeSec?: number;
  heldLong?: boolean;
  holdSession?: HoldSession | null;
  /** Timbre by pointer position. */
  waveGradient?: any;
  entrophonWaveActive?: boolean;
  /** Entrophon instrument to play instead of the current settings. */
  entrophonDefinition?: any;
  /** Overtone arpeggio of a held key, played by the C11 core. */
  c11Arp?: boolean;
  /** Answer with the reason, not only yes or no. */
  admissionResult?: boolean;
}

export interface ToneRequest {
  type: OscillatorType;
  freq: number;
  dur: number;
  /** Seconds from now. */
  offset: number;
  volume: number;
  q?: number;
  cutoff?: number;
  targetDestinations?: AudioNode | (AudioNode | null)[] | null;
  options?: ToneOptions;
}

/** A tone that sounds. Whoever ends it calls `release` or stops `osc`. */
export interface ActiveTone {
  ticket?: VoiceAdmissionHandle | null;
  /** Without one: single oscillator nodes. */
  backend?: string;
  /** Keeps sounding until this owner lets go. */
  holdOwner?: string;
  liveLengthOwner?: string;
  osc?: OscillatorNode;
  gain?: GainNode;
  filter?: BiquadFilterNode;
  release?(): any;
  cut?(): any;
  end?(): void;
  dispose?(): void;
  [own: string]: any;
}

/** What the Live Room provides for a tone. */
export interface ToneRuntime {
  ctx: AudioContext;
  transientRuntime: VoiceAdmissionController;
  activeScheduledTonesRef: { current: ActiveTone[] };
  getMainOutput(ctx: BaseAudioContext): GainNode;
  heldLong?: boolean;
  /** Sources whose diagnostics are not counted, because there are too many. */
  silentHotPathSources?: Partial<Record<string, boolean>>;
  recordCount?(place: string, what: string, count: number): void;
  recordAdaptiveAction?(what: string, count?: number): void;
  releaseVoice?(ticket: VoiceAdmissionHandle | null): void;
  /** Tests put their own core here. */
  submitEntrophonC11?(ctx: AudioContext, note: EntrophonNote): EntrophonReceipt;
  noteEntrophonLegacyFallback?(ctx: AudioContext, reason: string): void;
  [own: string]: any;
}

/** Sound of one Entrophon note, worked out from the instrument, the pitch and the filter. */
export interface EntrophonSound {
  tunedFreq: number;
  oscillatorFreqs: number[];
  waveform: OscillatorType;
  gainScale: number;
  volumeScale: number;
  filterType: BiquadFilterType;
  filterFreq: number;
  filterQ: number;
  filterEnvAmount: number;
  filterDecay: number;
  drive: number;
  /** Quieter partials beside the main voices. */
  colorFreqs: number[];
  colorGains: number[];
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /** Semitones. */
  pitchBend: number;
  pitchBendTime: number;
  delayAmount: number;
  reverbAmount: number;
  distortion: number;
  colorAmount: number;
  foldAmount: number;
  engineAmount: number;
  config: any;
  /* Set by the timbre gradient. */
  gradientBodyFreq?: number;
  gradientBodyQ?: number;
  gradientBodyGain?: number;
}

/** What is left of a sound under load. */
export interface EntrophonLayers {
  baseFreqs: number[];
  colorFreqs: number[];
  delayScale: number;
  pressure: number;
}

/** Entrophon note in frames and gains, as the C11 core reads it. */
interface EntrophonFrames {
  /** 0 sine, 1 triangle, 2 sawtooth, 3 square. */
  waveform: number;
  /** 0 lowpass, 1 highpass, 2 bandpass, 3 notch. */
  filterType: number;
  held: boolean;
  baseFreqs: number[];
  colorFreqs: number[];
  colorGains: number[];
  peakGain: number;
  sustainGain: number;
  attackFrames: number;
  decayFrames: number;
  releaseStartFrames: number;
  releaseFrames: number;
  stopAfterFrames: number;
  pitchBendMul: number;
  pitchBendFrames: number;
  filterStartHz: number;
  filterPeakHz: number;
  filterEndHz: number;
  filterAttackFrames: number;
  filterDecayFrames: number;
  filterQ: number;
  preDriveGain: number;
  driveAmount: number;
  bodyFreqHz: number;
  bodyQ: number;
  bodyGain: number;
  delayFrames: number;
  delayWetGain: number;
  delayFeedback: number;
  normalizationGain: number;
}

/** A note for the core of the page. */
export interface EntrophonNote extends EntrophonFrames {
  intendedStartTimeSec: number;
  auxTargets: (AudioNode | null)[];
  holdSession?: HoldSession | null;
  /** Place reserved beforehand. */
  reservationToken?: number;
  onEnded?(): void;
  /** Same note, other timbre position. */
  __xenHoldRebuild?(x: number, original: Uint32Array): Uint32Array;
}

/** The note as it is written into a record. */
export interface EntrophonRecord extends EntrophonFrames {
  eventId?: number;
  token: number;
  epoch: number;
  frame: number;
  /** One bit per send. */
  auxRouteMask: number;
}

export interface EntrophonReceipt {
  /** The core owns this class of notes; nobody else may play it. */
  owned: boolean;
  submitted: boolean;
  token: number | null;
  reason: string;
}

/** Entrophon notes of the last milliseconds, for the load. */
export interface EntrophonWaveStarts {
  activeEntrophonWaveVoiceCost: number;
  recentEntrophonWaveStarts: { atMs: number; cost: number }[];
}
