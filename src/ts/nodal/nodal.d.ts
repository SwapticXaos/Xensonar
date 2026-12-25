/* Compile-time TypeScript contract registry for XenSonar Nodal Center & Myzel.
   Zero runtime bytes; consumed by tsconfig.nodal.json and subsystem typechecks. */

import type {
  AudioSeconds,
  BipolarUnit,
  Cents,
  DspCostUnits,
  FrequencyHz,
  NodalValidationResult,
  NodeId,
  NormalizedUnit,
  PitchRatio,
  SampleRateHz,
} from './nodalContracts';

export interface NodalAdmissionTicket {
  reduce(nextCost: number): boolean;
  release(): void;
}

export interface NodalAdmissionGate {
  readonly reason: string | null;
  tryAcquire(
    activeVoices: number,
    activeCost: number,
    cost: DspCostUnits,
    lane?: string
  ): NodalAdmissionTicket | null;
}

export interface ScalaGridSpec {
  readonly label?: string;
  readonly periodCents: Cents;
  readonly stepCents: readonly Cents[];
}

declare global {
  var __XenNodalContracts: typeof import('./nodalContracts').default | undefined;
  var __XenTs_nodalDeviceMatrix: typeof import('./nodalDeviceMatrix') | undefined;
  var __XenTs_nodalModulationMatrix: typeof import('./nodalModulationMatrix') | undefined;
  var __XenTs_residentNodeTuning: typeof import('./residentNodeTuning') | undefined;
}

export type {
  AudioSeconds,
  BipolarUnit,
  Cents,
  DspCostUnits,
  FrequencyHz,
  NodalValidationResult,
  NodeId,
  NormalizedUnit,
  PitchRatio,
  SampleRateHz,
};
