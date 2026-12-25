/* Compile-time TypeScript contract registry for XenSonar Live Room (Room I).
   Zero runtime bytes; consumed by tsconfig.live.json and subsystem typechecks. */

import type {
  AudioSeconds,
  BeatDuration,
  BeatPosition,
  Cents,
  Decibels,
  FrequencyHz,
  LiveDrumLane,
  LiveValidationResult,
  Milliseconds,
  NormalizedUnit,
  SampleRateHz,
  SixteenthIndex,
  StereoPan,
  TempoBpm,
  VoiceLaneId,
} from './liveRoomContracts';

export interface LiveTempoSegment {
  readonly t0: AudioSeconds;
  readonly b0: BeatPosition;
  readonly f: TempoBpm;
  readonly k: number;
  readonly t1: AudioSeconds;
  readonly b1: BeatPosition;
  readonly to: TempoBpm;
}

export interface LiveTempoMapApi {
  sync(stateBpm: number, context: AudioContext): boolean;
  begin(absoluteStep: SixteenthIndex): boolean;
  request(to: number, beats: number, commitNow: (bpm: number) => void): boolean;
  stop(commitNow: (bpm: number) => void): void;
  halt(): void;
  beatAt(timeSec: AudioSeconds): BeatPosition;
  timeAt(beat: BeatPosition): AudioSeconds;
  bpmAt(timeSec: AudioSeconds): TempoBpm;
  clockWarp(rate: SampleRateHz): {
    v: number;
    key: number;
    base: number;
    rate: SampleRateHz;
    segs: readonly LiveTempoSegment[];
  } | null;
  mapped(): boolean;
  audioNow(): AudioSeconds;
  bpmNow(fallback: number): number;
  subscribe(listener: () => void): () => void;
}

export interface LiveDeckState {
  readonly id: string;
  readonly gain?: number;
  readonly pan?: StereoPan;
  readonly nudgeSixteenths?: number;
  readonly muted?: boolean;
}

export interface LiveDrumStepEvent {
  readonly lane: LiveDrumLane;
  readonly timeSec?: AudioSeconds;
  readonly at?: AudioSeconds;
  readonly velocity?: NormalizedUnit;
  readonly probability?: NormalizedUnit;
}

declare global {
  var __XenLiveRoomContracts: typeof import('./liveRoomContracts').default | undefined;
  var __XenTs_units: typeof import('../core/units') | undefined;
  var __XenDjStage: Record<string, unknown> | undefined;
  var __XenMixingDesk: Record<string, unknown> | undefined;
}

export type {
  AudioSeconds,
  BeatDuration,
  BeatPosition,
  Cents,
  Decibels,
  FrequencyHz,
  LiveDrumLane,
  LiveValidationResult,
  Milliseconds,
  NormalizedUnit,
  SampleRateHz,
  SixteenthIndex,
  StereoPan,
  TempoBpm,
  VoiceLaneId,
};
