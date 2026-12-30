/* Drum and bass voices that live in a worklet (src/audio/07b_live_voice_host.js): the page sends one message per hit or note
   and never touches the audio graph. Message fields are short because there are many. Zero runtime bytes. */

/** One point of a parameter curve: [kind, seconds, value, time constant]. Kinds: 0 set, 1 linear ramp, 2 exponential ramp, 3 approach. */
export type CurvePoint = [kind: number, atSec: number, value: number, tau?: number];

export interface CurveEvent {
  k: number;
  /** Seconds. */
  t: number;
  /** First frame it applies to; `add` works it out. */
  f?: number;
  v: number;
  tau?: number;
}

/** A parameter curve that is read frame by frame. */
export interface CurveReader {
  add(event: CurveEvent): void;
  cancel(atSec: number): void;
  at(frame: number, quantumStart?: boolean): number;
}

/** Drum hit. */
export interface DrumHit {
  /** Sample buffer that was sent before. */
  b: number;
  /** Output of the lane. */
  o: number;
  /** Second output, e.g. an effect send; −1 or missing = none. */
  eo?: number;
  /** Output and gain of the reverb send. */
  ho?: number;
  hg?: number;
  /** Start and end in seconds; end 0 or missing = to the end of the sample. */
  s: number;
  e?: number;
  g?: CurvePoint[] | null;
  /** Panorama −1…1. */
  p?: number;
  /** Low-pass in Hz, 0 or missing = none. */
  f?: number;
  /** Closed hat: cuts the open one. */
  ck?: boolean;
  /** Open hat: can be cut. */
  oh?: boolean;
}

export interface DrumVoice {
  /** One or two channels. */
  ch: Float32Array[];
  o: number;
  eo: number;
  ho: number;
  hg: number;
  start: number;
  /** Start inside the first frame. */
  read0: number;
  stop: number;
  gain: CurveReader | null;
  pan: number;
  gl: number;
  gr: number;
  lp: BiquadState & { step(x: number): number; step2(x: number): number } | null;
  done: boolean;
  /** Frames the low-pass still rings. */
  tail: number;
  quiet: number;
}

/** Filter coefficients. */
export interface BiquadCoefficients {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
  /** Resonance the coefficients were made for, and the same as a factor. */
  qIn?: number;
  res?: number;
}

export interface BiquadMemory {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

export interface BiquadState extends BiquadCoefficients, BiquadMemory {
  /* Second channel */
  u1: number;
  u2: number;
  z1: number;
  z2: number;
}

/** Band-limited waveform, one table per third of an octave. */
export interface WaveTable {
  size: number;
  ranges: number;
  lowest: number;
  rateScale: number;
  t: Float32Array[];
}

export type WaveTables = Record<string, WaveTable>;

export interface BassOscillatorSpec {
  type: string;
  /** Level. */
  w: number;
  freq: CurvePoint[];
  /** Its pitch is moved by the FM oscillator. */
  fmTarget?: boolean;
}

export interface BassNote {
  id: number;
  at: number;
  stop: number;
  tailSec?: number;
  /** Depth of the FM; the host needs only `fmHz`. */
  fm?: number;
  /** Also to the effect send. */
  send?: boolean;
  /** Without it the note follows the Bass Pitch slider. */
  detuneFixed?: number | null;
  osc: BassOscillatorSpec[];
  fmHz?: number;
  fmOsc?: BassOscillatorSpec | null;
  mix: number;
  /** Drive; null = clean. */
  grit: number | null;
  filterFreq: CurvePoint[];
  filterQ: CurvePoint[];
  gain: CurvePoint[];
  ftype?: string;
  /** 2 or 4 poles. */
  poles?: number;
}

export interface BassOscillator {
  tab: WaveTable;
  w: number;
  freq: CurveReader;
  /** Position in the table. */
  vri: number;
  y: number;
  /** Frequency the tables below were chosen for. */
  hz: number;
  incr: number;
  hi: Float32Array;
  lo: Float32Array;
  tf: number;
  fmTarget: boolean;
}

export interface BassVoice {
  id: number;
  start: number;
  stop: number;
  end: number;
  send: boolean;
  fixed: number | null;
  cancelAt: number;
  osc: BassOscillator[];
  fmHz: number;
  fmOsc: BassOscillator | null;
  detune: number;
  scale: number;
  mix: number;
  curve: Float32Array | null;
  freq: CurveReader;
  q: CurveReader;
  gain: CurveReader;
  ftype: string;
  bq: BiquadCoefficients & BiquadMemory;
  lastHz: number;
  lastQ: number;
  /** Second stage of the 24 dB filter. */
  bq2: BiquadMemory | null;
  done?: boolean;
}

/** Drums on the page: one worklet node per drum bus. */
export interface DrumHost {
  node: AudioWorkletNode;
  /** Output number of a lane, −1 = none free. */
  output(key: string, destination: AudioNode): number;
  id(buffer: AudioBuffer): number;
  drop(buffer: AudioBuffer): void;
  play(hit: DrumHit): void;
  sync(): Promise<unknown>;
  choke(atSec: number): void;
}

export interface BassHost {
  node: AudioWorkletNode;
  send(target: AudioNode | null): void;
  /** Number of the note, for `cancel`. */
  note(note: Omit<BassNote, 'id'>): number;
  cancel(id: number, atSec: number): void;
  sync(): Promise<unknown>;
}

export interface VoiceHostState {
  ok: boolean;
  failed: boolean;
  ready?: Promise<boolean>;
  drums: WeakMap<AudioNode, DrumHost>;
  bass: WeakMap<AudioNode, BassHost>;
  tables: WaveTables | null;
  tableJob?: boolean;
}
