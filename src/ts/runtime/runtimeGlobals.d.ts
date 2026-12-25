/* Compile-time ambient declarations for Stage C4 @ts-check on runtime/contracts/storage/audio/startup JS boundaries.
   Zero runtime bytes. */

declare global {
  interface Performance {
    memory?: { usedJSHeapSize: number; totalJSHeapSize?: number; jsHeapSizeLimit?: number };
  }

  interface Navigator {
    scheduling?: { isInputPending?: () => boolean };
  }

  interface Window {
    __XenPackageImportRecoveryP22?: Readonly<{
      inspect: () => any;
      abandon: (fingerprint: string, confirmation: string) => any;
    }>;
    __XenRoomChunks?: any;
    __XenLazyLoader?: any;
    __XenDeferredFunctionStatus?: () => string[];
    __xenOpenForgeWorkflow?: (trigger?: any) => any;
    __XenSoundRecipeExportUI?: { open: (...args: any[]) => any; close: () => void };
    __XenStartupDiagnostics?: { snapshot: () => Record<string, any> };
    __XenOmegaLiveGate?: Readonly<{ state: () => Record<string, any> }>;
    __XenBoot?: any;
  }

  var qT: string | number;
  var u3: number;
  var __xenAudioMaterialBars: (bars: any) => number;
  var __xenMaterialImportBusy: boolean;
  var uh: () => void;
  var __materialNextWrite: (id: string) => void;
  var Ww: Set<string> | Map<string, any>;
  var GS: (entries: any[]) => void;
  var Ei: { entries: any[] };
  var KT: (entry: any) => Promise<any>;
  var Vw: (event: string, detail: Record<string, any>) => void;
  var module: { exports?: any } | undefined;

  // Stage C4 Wave 2 (src/contracts/*, src/audio/00_rfl_settings_cache.js)
  var __XenCompactPcmV1: { hydrateFromStorage: (value: any) => any } | undefined;
  var bn: ((scope: string, stage: string, detail?: Record<string, any>) => void) | undefined;
  var __xenPackageStation4: (() => { diagnostics: () => any }) | undefined;
  var __XenLazyLoader: any;
  var Fw: (raw: any, mode: any) => any;
  var nW: (opts: { settings: any; envelope: any }) => any;
  var vG: (effective: any) => any;
  var fu: (fields: any) => any;

  // Stage C4 Wave 3 (src/startup/*, src/storage/05_project_snapshots.js, src/audio/rfl/*)
  var __XenFFT: { workerSource?: () => string } | undefined;
  var __XenWorker:
    | { spawn?: (code: string, opts?: { name?: string }) => { worker: Worker; url: string; dispose: () => void } }
    | undefined;
  var __XenTs_roomBus: { createRoomBus: (opts?: any) => any } | undefined;
  var __XenTs_coreContracts: Record<string, any> | undefined;
  var __XenTs_versionedStore: { createVersionedStore: (...args: any[]) => any } | undefined;
  var __XenStorageAlerts: any;
  var __XenNotice: any;
  var __XenRoomBus: any;
  var __XenVisualClock: any;
  var __XenAudioSafety: any;
  var __XenContracts: any;
  var __XenRuntimeHygiene: any;

  // Forge project snapshot external helpers (05_project_snapshots.js)
  var Sw: (buf: ArrayBufferLike) => string;
  var xDe: new () => { restoreSnapshot: (body: any) => void };
  var CR: (raw: any) => Record<string, any>;
  var qr: (tool: string, profile: any) => any;
  var cc: (segments: any) => any;
  var nR: (markers: any, segments: any) => any;
  var yu: (segments: any) => any;
  var __forgeRestoreViewport: (vp: any) => any;
  var F0: (sel: any, fallback: any) => any;
  var Rg: (lab: any, fallback: any) => any;
  var oi: (hx: any, fallback?: any) => any;
  var NM: (lab: any, fallback?: any) => any;
  var __Fractalia: { core: { settings: (raw: any) => any } };
  var __ForgeVoices: { normalizeProject: (raw: any) => any };

  // RFL direct Nodal / Entrophon synthesis helpers (03_nodal_direct.js, 04_entrophon_direct.js)
  var __XenNodalModel: { normalize: (raw: any) => any };
  var __XenNodalLive: { createPlayer: (...args: any[]) => Promise<any> };
  var __XenNodalInstallation: { current?: { acquireVoice?: (n: number) => { release: () => void } } } | undefined;
  var nodalFindInstrument: ((presetId: string, fallback: any) => any) | undefined;
  var nodalLivePlanCosts: (plan: any, rate: number) => { attack: number; tail: number };
  var resolveNodalArticulationFields:
    | ((articulation: any, localField: any, includeAll: boolean, acc: any[]) => Record<string, any>)
    | undefined;
  var __mlCustomId: ((presetId: string) => boolean) | undefined;
  var __XenRflNodalDirect: Readonly<{ stats: () => any; supportsPreset: (presetId: any) => boolean }>;
  var normalizeEntrophonInstrument: (raw: any) => any;
  var entrophonFindInstrument: (presetId: string, fallback: any) => any;
  var __entrophonCreateRenderWorker: (opts: any) => { send: (msg: any) => Promise<any>; dispose: () => void };
  var GMe: () => any;
  var __entrophonMelodicRecord: (instrument: any, opts: any, sampleRate: number) => any;
  var Xye: ((model: any) => number) | undefined;
  var E3: (refs: any) => (entry: { node: AudioNode; cleanupDelayMs?: number }) => void;
  var __XenRflEntrophonDirect: Readonly<{ stats: () => any; renderedFrequencies: () => number[] }>;
}

export {};
