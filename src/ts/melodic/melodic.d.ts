/* Compile-time TypeScript contract registry for XenSonar Melodic Loop.
   Zero runtime bytes; consumed by tsconfig.melodic.json and subsystem typechecks. */

import type {
  AudioSeconds,
  BeatPosition,
  Cents,
  FrequencyHz,
  MelodicHandoffRoute,
  MelodicRestoreMode,
  MelodicValidationResult,
  NormalizedUnit,
  NoteId,
  PatternId,
  PitchRatio,
  StepDuration,
  StepIndex,
  StereoPan,
  TempoBpm,
  TrackId,
} from './melodicContracts';

export interface MelodicPitchStep {
  readonly hz?: FrequencyHz;
  readonly ratio?: PitchRatio;
  readonly offsetCents?: Cents;
  readonly label?: string;
}

export interface MelodicNoteEvent {
  readonly id?: NoteId;
  readonly step: StepIndex;
  readonly duration?: StepDuration;
  readonly len?: StepDuration;
  readonly pitchIndex?: number;
  readonly velocity?: NormalizedUnit;
  readonly pan?: StereoPan;
}

export interface MelodicTrackState {
  readonly id: TrackId;
  readonly name?: string;
  readonly enabled?: boolean;
  readonly gain?: number;
  readonly pan?: StereoPan;
  readonly notes?: readonly MelodicNoteEvent[];
}

export interface MelodicComposerSnapshot {
  readonly baseHz: FrequencyHz;
  readonly bpm?: TempoBpm;
  readonly pitchSteps: readonly MelodicPitchStep[];
  readonly tracks: readonly MelodicTrackState[];
  readonly activeTrackIds?: readonly TrackId[];
}

export interface MelodicRestorePlanApi {
  prepare(args: {
    incoming: readonly Record<string, unknown>[];
    existing: readonly Record<string, unknown>[];
    mapping: Map<string, string>;
    mode: MelodicRestoreMode;
    packageId: string;
    convert: (archived: unknown, mapping: Map<string, string>, meta: Record<string, unknown>) => Record<string, unknown>;
    contentHash: (project: Record<string, unknown>) => string;
    normalizeName: (project: Record<string, unknown>) => string;
    allocateId: () => string;
    uniqueName: (name: string, used: Set<string>) => string;
    reservations?: readonly { id: string; name: string }[] | null;
  }): { projects: Record<string, unknown>[]; replacedCount: number };
  workspace(args: {
    archived: unknown;
    mapping: Map<string, string>;
    packageId: string;
    convert: (archived: unknown, mapping: Map<string, string>, meta: Record<string, unknown>) => Record<string, unknown>;
    cloneComposer: (c: unknown) => unknown;
    cloneVariants: (v: unknown) => unknown;
    cloneLinks: (l: unknown) => unknown;
  }): { composer: unknown; variants: unknown; links: unknown };
}

export interface MelodicRoomApi {
  readonly eKe: (props: Record<string, unknown>) => unknown;
}

declare global {
  interface Window {
    __XenProjectIdentityRecoveryP36?: Readonly<{
      inspect(): unknown;
      abandon(fingerprint: string, confirmation: string): Readonly<{ abandoned: boolean; existingProjectsUnaffected: boolean }>;
    }>;
  }
  var __XenMelodicContracts: typeof import('./melodicContracts').default | undefined;
}

export type {
  AudioSeconds,
  BeatPosition,
  Cents,
  FrequencyHz,
  MelodicHandoffRoute,
  MelodicRestoreMode,
  MelodicValidationResult,
  NormalizedUnit,
  NoteId,
  PatternId,
  PitchRatio,
  StepDuration,
  StepIndex,
  StereoPan,
  TempoBpm,
  TrackId,
};
