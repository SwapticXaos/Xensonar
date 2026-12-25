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
  var __XenTs_units: typeof import('../core/units') | undefined;
  var __XenLiveGrid: { snapshot?: () => any } | undefined;
  var __createForgeCarrierCapture: (deps: any) => any;
  var __ForgePassageImplant: {
    snapshot(): { passageSource: any };
    passages: any;
  };
  var createRichTransferDSP: (() => { applyLiveGridToCarrierPlan: (plan: any, gridSpec: any, lock: any) => any }) | undefined;
  var __f333PlayRichTransfer: (mode: string, options: any) => Promise<any>;
  var __f333Stop: () => void;
  var Id: { stop: () => void };
  var __XenWaveUIW01: { stopAllAudio?: () => void } | undefined;

  // Stage C4 Wave 4 (src/forge/dual/02_session_store.js, fractalia/12_material_experiments.js)
  var __XenTs_versionedStore: { createIdbStore?: (...args: any[]) => any } | undefined;
  var __XenIDB: {
    open: (dbName: string, version: number, opts?: Record<string, any>) => Promise<IDBDatabase>;
    tx: <R = any>(
      db: IDBDatabase,
      stores: string | readonly string[],
      mode: IDBTransactionMode,
      run: (tx: IDBTransaction, setResult: (value: R) => void, abortWith: (err: any) => void) => void,
      options?: Record<string, any>
    ) => Promise<R>;
  };
  var __XenCompactPcmV1:
    | { compactForStorage: (v: any, opts?: any) => any; hydrateFromStorage: (v: any) => any }
    | undefined;
  var pe: { getState: () => any };
  var __F3564Master: { getSnapshot: () => any; set: (k: string, v: any) => void };
  var __Fractalia: { semanticKey: (recipe: any) => string; core: { settings: (raw: any) => any } };
  var __f333Signature: (grid: any) => string;
  var __f333ReadCarrier: (grid: any) => any;
  var __f333Epoch: number;
  var kE: (source: any) => Promise<any>;
  var __F341Workbench: { withSnapshotRestore: (fn: () => void) => void; restore: (wb: any) => void };
  var Vt: { beginExtraction: (source: any) => any; commitExtraction: (ticket: any, source: any, model: any) => boolean };
  var __ForgeListeningMode: { choose: (mode: string) => void };
  var __f333Persistence: { saveNow: () => Promise<any> } | undefined;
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
