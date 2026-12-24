/* PSYLAB-TS-02: Compile-time global interface registry for the XenSonar Psy Lab
   subsystem (js-020c-xen-room-psylab). Zero bytes emitted into index.html. */

import type {
  AudioSeconds,
  BipolarUnit,
  Cents,
  FrequencyHz,
  MidiVelocity,
  Milliseconds,
  NormalizedUnit,
  PsyBounceRequest,
  PsyParamIndex,
  PsyPatchId,
  PsyRangeBounds,
  PsyValidationResult,
  PsyVoiceTrigger,
  SampleRateHz,
  TempoBpm,
} from './psylabContracts';

export type PsyParamCurve = 'lin' | 'exp' | 'cube';

export type PsyParamGroupId =
  | 'hydra'
  | 'organic'
  | 'escher'
  | 'shape'
  | 'env'
  | 'modenv'
  | 'space'
  | 'spiral'
  | 'crystal'
  | 'chaos'
  | 'out'
  | 'hidden';

export type PsyParamTuple = readonly [
  index: number,
  key: string,
  label: string,
  min: number,
  max: number,
  defaultValue: number,
  curve: PsyParamCurve,
  unit: string,
  group: PsyParamGroupId,
];

export interface PsyParamRanges extends PsyRangeBounds {
  readonly def: readonly number[];
}

export interface PsyPatch {
  readonly id: PsyPatchId | string;
  readonly name: string;
  readonly grid?: string;
  readonly scale?: string;
  readonly root?: number;
  readonly params: number[];
}

export interface PsyMetroConfig {
  readonly bpm: TempoBpm | number;
  readonly beats: number;
  readonly vol: NormalizedUnit | number;
}

export interface PsyStoreState {
  readonly working: PsyPatch;
  readonly user: PsyPatch[];
  readonly hold: boolean;
  readonly snap: boolean;
  readonly bounceSec: AudioSeconds | number;
  readonly orient: 'live' | 'piano';
  readonly flip: boolean;
  readonly mirror: boolean;
  readonly large: boolean;
  readonly log: boolean;
  readonly edges: boolean;
  readonly oct: number;
  readonly metro: PsyMetroConfig;
  readonly collapsed: Record<string, boolean>;
}

export interface PsyEngineApi {
  readonly visual: boolean;
  readonly params: number[];
  lane?: string;
  laneGain?: number;
  eqKind?: string | null;
  ensure(): Promise<unknown>;
  setParam(index: PsyParamIndex | number, value: number): void;
  setAll(params: readonly number[]): void;
  setRes(hzList: readonly (FrequencyHz | number)[]): void;
  setLaneGain(gain: number, immediate?: boolean): void;
  noteOn(voiceId: number, hz: FrequencyHz | number, velocity?: MidiVelocity | number): void;
  noteOff(voiceId: number, fast?: boolean, pointerTap?: boolean): void;
  bend(voiceId: number, hz: FrequencyHz | number): void;
  allOff(): void;
  dispose(): void;
}

export interface PsyLiveHostEntry {
  readonly value: string;
  readonly label: string;
  readonly hint: string;
  readonly originLabel: string;
}

export interface PsyLiveHostApi {
  isId(id: unknown): boolean;
  find(id: string): PsyPatch | null;
  entries(): PsyLiveHostEntry[];
  factoryNames(): string[];
  prepare(lane: string, id: string): boolean;
  macro(lane: string, value: NormalizedUnit | number): void;
  start(
    lane: string,
    keyId: string,
    id: string,
    hz: FrequencyHz | number,
    vel?: MidiVelocity | number,
    macro?: NormalizedUnit | number
  ): boolean;
  chopGate(
    lane: string,
    keyId: string,
    id: string,
    hz: FrequencyHz | number,
    vel?: MidiVelocity | number,
    gateMs?: Milliseconds | number,
    macro?: NormalizedUnit | number
  ): boolean;
  bend(lane: string, keyId: string, hz: FrequencyHz | number): void;
  stop(lane: string, keyId: string, fast?: boolean, pointerTap?: boolean): void;
  gain(lane: string, gain: number, immediate?: boolean): void;
  has(lane: string, keyId: string): boolean;
  keys(lane?: string): string[];
  allOff(lane?: string): void;
  drop(lane: string): void;
  panic(): void;
  dispose(): void;
  status(): {
    readonly lanes: string[];
    readonly active: number;
    readonly visual: boolean[];
    readonly gains: Record<string, number>;
    readonly eq: Record<string, string | null>;
  };
}

export interface PsyFxBusApi {
  readonly input: GainNode;
  readonly ready: Promise<void>;
  set(params?: readonly number[], resonatorsHz?: readonly (FrequencyHz | number)[]): void;
  dispose(): void;
}

export interface PsyLabRoomModule {
  readonly XenPsyLabRoom: (props?: Record<string, unknown>) => unknown;
  readonly PsyEngine: new (opts?: { visual?: boolean }) => PsyEngineApi;
  readonly LiveHost: PsyLiveHostApi;
  readonly fxRender: (
    channels: readonly Float32Array[],
    sampleRate: SampleRateHz | number,
    opts: { params: readonly number[]; res?: readonly number[]; mix?: number }
  ) => Promise<Float32Array[]>;
  readonly fxPatches: () => Array<{ id: string; name: string; params: number[] }>;
  readonly fxBus: (
    ctx: BaseAudioContext,
    opts: { params: readonly number[]; res?: readonly number[]; dest: AudioNode }
  ) => PsyFxBusApi;
  readonly gridHz: () => number[];
  readonly gridRes: () => number[];
  readonly __test: {
    readonly PARAMS: readonly PsyParamTuple[];
    readonly RANGES: PsyParamRanges;
    readonly FACTORY: readonly PsyPatch[];
    readonly toUnit: (param: PsyParamTuple, value: number) => number;
    readonly fromUnit: (param: PsyParamTuple, unit: number) => number;
    readonly sanitizePatch: (patch: unknown, fallbackName?: string) => PsyPatch;
    readonly sanitizeMetro: (metro: unknown) => PsyMetroConfig;
    readonly moduleCode: () => string;
    readonly STORE_KEY: string;
    readonly Metronome: new () => unknown;
  };
}

export interface PsyLabContractsApi {
  readonly version: string;
  readonly PSY_PARAM_COUNT: number;
  readonly PSY_MAX_VOICES: number;
  readonly PSY_MAX_RESONATORS: number;
  readonly PSY_STORE_KEY: string;
  readonly PSY_FORMAT: string;
  readonly PSY_VERSION: number;
  asFrequencyHz(value: number, fallback?: number): FrequencyHz;
  asCents(value: number, fallback?: number): Cents;
  asAudioSeconds(value: number, fallback?: number): AudioSeconds;
  asMilliseconds(value: number, fallback?: number): Milliseconds;
  asNormalizedUnit(value: number): NormalizedUnit;
  asBipolarUnit(value: number): BipolarUnit;
  asMidiVelocity(value: number, fallback?: number): MidiVelocity;
  asTempoBpm(value: number, fallback?: number): TempoBpm;
  asSampleRateHz(value: number, fallback?: number): SampleRateHz;
  asPsyParamIndex(index: number): PsyParamIndex;
  asPsyPatchId(id: string): PsyPatchId;
  centsToRatio(cents: Cents): number;
  ratioToCents(ratio: number): Cents;
  msToSeconds(ms: Milliseconds): AudioSeconds;
  secondsToMs(sec: AudioSeconds): Milliseconds;
  clampGateDurationMs(ms: Milliseconds): Milliseconds;
  validatePsyParamArray(params: unknown, ranges?: PsyRangeBounds): PsyValidationResult;
  validatePsyPatch(patch: unknown, ranges?: PsyRangeBounds): PsyValidationResult;
  validatePsyMetroConfig(metro: unknown): PsyValidationResult;
  validatePsyVoiceTrigger(trigger: unknown): PsyValidationResult;
  validatePsyBounceRequest(req: unknown): PsyValidationResult;
}

declare global {
  interface Window {
    __XenPsyLabContracts?: PsyLabContractsApi;
  }
  var __XenPsyLabContracts: PsyLabContractsApi | undefined;
}
