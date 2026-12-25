/* Compile-time TypeScript contract registry for XenSonar Spectral Forge / Material Forge.
   Zero runtime bytes; consumed by tsconfig.forge.json and subsystem typechecks. */

import type {
  AudioSeconds,
  DetuneAmount,
  DonorId,
  ForgePassageKind,
  ForgeValidationResult,
  ForgeWorkshopMode,
  FrequencyHz,
  GridCol,
  GridRow,
  Milliseconds,
  NormalizedUnit,
  SampleCount,
  SampleIndex,
  SampleRateHz,
} from './forgeContracts';

export interface ForgePassageDescriptor {
  readonly key: string;
  readonly kind: ForgePassageKind;
  readonly label: string;
  readonly startSec: AudioSeconds;
  readonly durationSec: AudioSeconds;
  readonly rate: SampleRateHz;
  readonly left: Float32Array;
  readonly right: Float32Array;
}

export interface ForgeDualDonorRegion {
  readonly id?: string;
  readonly t0: NormalizedUnit;
  readonly t1: NormalizedUnit;
  readonly f0?: FrequencyHz;
  readonly f1?: FrequencyHz;
  readonly weight?: NormalizedUnit;
  readonly source?: 'A' | 'B';
}

export interface ForgeLabRoomApi {
  readonly OWe: (props: Record<string, unknown>) => unknown;
  readonly jWe: (props: Record<string, unknown>) => unknown;
  readonly WWe: (props: Record<string, unknown>) => unknown;
  readonly meterAnalysis: unknown;
  readonly songParts: unknown;
  readonly analyzeSongParts: unknown;
}

declare global {
  var __XenForgeContracts: typeof import('./forgeContracts').default | undefined;
}

export type {
  AudioSeconds,
  DetuneAmount,
  DonorId,
  ForgePassageKind,
  ForgeValidationResult,
  ForgeWorkshopMode,
  FrequencyHz,
  GridCol,
  GridRow,
  Milliseconds,
  NormalizedUnit,
  SampleCount,
  SampleIndex,
  SampleRateHz,
};
