/* Holomorph, the synthesizer of the Live Room whose tones are orbits on a circle (src/holomorph). Zero runtime bytes.

   HolomorphParam    one regulator: the table in 01_params.js is the single source for kernel, workshop and storage
   HolomorphKernel   the sound itself; runs in the AudioWorklet, in an offline render and in tests
   HolomorphHost     one engine per lane of the Live Room; what the registry provider talks to */

export type HolomorphGroup = 'orbit' | 'kin' | 'env' | 'motion' | 'space' | 'touch' | 'out' | 'hidden';

export type HolomorphParam = readonly [
  index: number,
  key: string,
  label: string,
  min: number,
  max: number,
  fallback: number,
  curve: 'lin' | 'exp' | 'cube',
  unit: string,
  group: HolomorphGroup,
  help: string
];

/** What the kernel understands. Notes carry a number, never a text. */
export interface HolomorphImpact { brightness: number; attackHardness: number }

export type HolomorphMessage =
  | {
      t: 'on';
      id: number;
      hz: number;
      vel: number;
      /** Seven ratios of the family tree, the root first. */
      kin: number[];
      /** Longest release in seconds. */
      cap?: number;
      /** Without the grandchildren, for particles. */
      lite?: 0 | 1;
      /** Scheduled particle onset in AudioContext seconds. */
      when?: number;
      impact?: HolomorphImpact;
      /** Ends by itself after these seconds. */
      gate?: number;
    }
  | { t: 'off'; id: number; fast?: 0 | 1 }
  | {
      t: 'bend';
      id: number;
      /** 0 = the pitch stays. */
      hz: number;
      kin?: number[];
      /** Drawn by hand, in many small steps. */
      slide?: 0 | 1;
    }
  | { t: 'p'; i: number; v: number }
  | { t: 'all'; v: number[] }
  | { t: 'tuning'; degree: number; rise: number }
  | { t: 'alloff' }
  | { t: 'dispose' };

/** The loops of the kernel that touch every sample, and their buffers. Twice: as SIMD code and in JavaScript. `args` carries the numbers of each call. */
export interface HolomorphLoops {
  /** Real and imaginary part of the seven layers (and of the weave source, where JavaScript runs). */
  zx: Float64Array[];
  zy: Float64Array[];
  noise: Float64Array;
  mixL: Float64Array;
  mixR: Float64Array;
  args: Float64Array;
  circle(layer: number, samples: number): void;
  abyss(three: number, samples: number): void;
  /** `source` = layer whose signal shifts the poles, -1 = none. */
  fold(layer: number, source: number, breathe: number, samples: number): void;
  mix(layer: number, samples: number): void;
}

export interface HolomorphKernel {
  NV: number;
  NL: number;
  TICK: number;
  handle(message: HolomorphMessage | null | undefined): void;
  noteOn(id: number, hz: number, vel: number, kin?: ArrayLike<number> | null, cap?: number, lite?: any, gate?: number): number;
  noteOff(id: number, fast?: any): void;
  bend(id: number, hz: number, kin?: ArrayLike<number> | null, slide?: any): void;
  allOff(): void;
  setParam(index: number, value: any): void;
  setAll(values: ArrayLike<number> | null | undefined, now: boolean): void;
  setDegree(degree: any): void;
  setRise(ratio: any): void;
  /** False = asleep, nothing was written. */
  render(left: Float32Array, right: Float32Array, frames: number): boolean;
  reset(): void;
  active(): number;
  peak(): number;
  radiusLimit(hz: number, steps: number): number;
}

/** The tones of the Live Room grid, as the synthesizer needs them. */
export interface HolomorphGrid {
  /** Ascending, without muted steps. */
  tones: readonly number[];
  /** Factor after which the tuning repeats: 2, 3 … */
  period: number;
  base: number;
}

/** A note that sounds now. */
export interface HolomorphVoice {
  engine: HolomorphEngine;
  n: number;
  /** Grid tone its relatives hang on. */
  near: number;
  /** Time after which it can be forgotten; 0 = it is held. */
  until: number;
}

export interface HolomorphEngine {
  lane: string;
  params: number[];
  ensure(): Promise<AudioWorkletNode>;
  send(message: HolomorphMessage): void;
  setParam(index: number, value: number): void;
  setAll(params: number[]): void;
  setGain(gain: number, now?: boolean): void;
  gain(): number;
  /** The lane is connected to its worklet. */
  ready(): boolean;
  dispose(): void;
}

export interface HolomorphNoteOptions {
  gateMs?: number;
  /** Longest release in seconds. */
  cap?: number;
  lite?: boolean;
  when?: number;
  impact?: HolomorphImpact;
}

export interface HolomorphHost {
  prepare(lane: string, soundId: string): boolean;
  start(lane: string, keyId: string, soundId: string, hz: number, velocity: number, macro?: number | null, options?: HolomorphNoteOptions): boolean;
  /** `slide`: drawn by hand, in many small steps. */
  bend(lane: string, keyId: string, hz: number, slide?: boolean): void;
  macro(lane: string, value: number): void;
  gain(lane: string, value: number, now?: boolean): void;
  stop(lane: string, keyId: string, fast?: boolean): void;
  has(lane: string, keyId: string): boolean;
  keys(lane?: string): string[];
  allOff(lane?: string): void;
  drop(lane?: string): void;
  panic(): void;
  /** Where a free glissando comes to rest: the nearest grid tone, as far as the sound wants it. */
  land(lane: string, hz: number, soundId?: string): number;
  /** Values of a sound changed: they are heard at once, also in held notes. */
  refresh(): void;
  status(): { lanes: string[]; active: number; sounds: Record<string, string | null>; ready: string[]; gains: Record<string, number> };
}

/** A sounding note that follows the pointer (`cursor`) or the arrow keys (`wheel`). */
export interface HolomorphFollower {
  lane: string;
  keyId: string;
  base: number;
  /** Octave of the lane at the start. */
  oct0: number;
  mode: 'cursor' | 'wheel';
  last: number;
  /** Pointer pitch (log2 of Hz) when it last moved noticeably, and when that was. */
  rest: number;
  restAt: number;
  macro: number;
}

/** What the lazy chunk hands over. */
export interface HolomorphChunk {
  host: HolomorphHost;
  library: import('../live/soundPanel').SoundStore;
  panel(): import('../live/soundPanel').PanelModel;
  [detail: string]: any;
}
