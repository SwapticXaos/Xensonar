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
  var __XenCompactPcmV1: import('./recordStore').CompactPcmApi | undefined;
  var bn: ((scope: string, stage: string, detail?: Record<string, any>) => void) | undefined;
  var __xenPackageStation4: (() => import('./packageStation').PackageStation) | undefined;
  var __XenLazyLoader: any;
  var Fw: (raw: any, mode: any) => any;
  var thinGranularSettings: (settings: any, density: number) => any;
  var vG: (effective: any) => any;
  var readRasterPolicy: (fields: any) => any;

  // Stage C4 Wave 3 (src/startup/*, src/storage/05_project_snapshots.js, src/audio/rfl/*)
  var __XenFFT: { workerSource?: () => string } | undefined;
  var __XenWorker: {
    spawn: (code: string, opts?: { name?: string }) => { worker: Worker; url: string; dispose: () => void };
  };
  var __XenTs_roomBus: { createRoomBus: (opts?: any) => any } | undefined;
  var __XenTs_units: typeof import('../core/units') | undefined;
  var __XenTs_capabilityRegistry: typeof import('./capabilityRegistry') | undefined;
  var __XenTs_coreContracts: Record<string, any> | undefined;
  var __XenTs_versionedStore: typeof import('./versionedStore');
  var __XenTs_numeric: typeof import('../core/numeric');
  // bound by src/startup/01_shared_numeric.js
  const clampNum: typeof import('../core/numeric').clampNum;
  const clampNumLo: typeof import('../core/numeric').clampNumLo;
  const clampFinite: typeof import('../core/numeric').clampFinite;
  const clampFiniteHi: typeof import('../core/numeric').clampFiniteHi;
  const clampUnit: typeof import('../core/numeric').clampUnit;
  const lerpNum: typeof import('../core/numeric').lerpNum;
  const finiteOr: typeof import('../core/numeric').finiteOr;
  const meanOf: typeof import('../core/numeric').meanOf;
  const round3: typeof import('../core/numeric').round3;
  const clockMs: typeof import('../core/numeric').clockMs;
  const yieldTask: typeof import('../core/numeric').yieldTask;
  var __XenStorageAlerts: any;
  var __XenNotice: any;
  var __XenRoomBus: any;
  var __XenVisualClock: any;
  var __XenAudioSafety: any;
  var __XenContracts: any;
  var __XenRuntimeHygiene: any;

  // Forge project snapshot external helpers (05_project_snapshots.js)
  var Sw: (buf: ArrayBufferLike) => string;
  var xDe: new () => import('../forge/projectSnapshot').BodySnapshot & { restoreSnapshot(body: import('../forge/projectSnapshot').BodySnapshot): void };
  var CR: (raw: any) => Record<string, any>;
  var qr: (tool: string, profile: any) => any;
  var cc: (segments: any) => any;
  var nR: (markers: any, segments: any) => any;
  var yu: (segments: any) => any;
  var __forgeRestoreViewport: (view: any) => import('../forge/forgeStateReducers').ForgeViewportState;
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

  // Stage C4 Wave 4 (src/storage/01-04, src/audio/02b,03*,hold_modulation, src/package_station/02)
  var __f35612Finite: (v: any) => number;
  var __f35612MaterialFingerprint: (asset: any) => string;
  var __f35612RecordStore: (dbName: string, messages?: Record<string, string>) => import('./recordStore').RecordStore;
  var __F35614AudioRef: {
    samplePrefix: string;
    sampleId: (id: string) => string;
    marker: (id: string) => import('./recordStore').AssetReference;
    fromSource: (source: any) => string | null;
    isLinkedSample: (id: any) => boolean;
    sampleIdFromAsset: (id: any) => string | null;
  };
  var __F35613Archive: {
    exportAssets: (
      storage: Pick<import('./recordStore').RecordStore, 'get'>,
      ids: Iterable<string>,
      pack: (value: any) => any,
      assertAsset: (value: any, id: string) => void,
      missing: (id: string) => never
    ) => Promise<import('./recordStore').PackedRow[]>;
    packRowsAsync: (
      rows: import('./recordStore').StoredRow[],
      pack: (value: any) => any
    ) => Promise<import('./recordStore').PackedRow[]>;
    assertMode: (mode: any, onFail: () => never) => void;
    /** Every row has a valid, unused key and a value; answers with all keys. */
    validateRows: (
      groups: [rows: any[], prefix: string][],
      valid: (id: any, prefix: string) => boolean,
      reject: (row?: any) => never
    ) => Set<string>;
  };
  var __DonorLibraryF36: import('./recordStore').DonorLibraryModule;
  var __XenDonorLibrary: import('./recordStore').DonorLibrary;
  var gs: () => Promise<import('./recordStore').SampleInfo[]>;
  var gee: () => Promise<IDBDatabase>;
  var Cg: (file: File) => Promise<import('./recordStore').StoredAsset>;

  // Audio helpers & long-master / FLAC spool
  var ove: (
    buf: AudioBuffer,
    startMs: number,
    endMs: number
  ) => { left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; durationMs: number };
  var Gz: ((windowMs: number) => { bucketMs: number; points: any[] }) | undefined;
  var __XenSoundTrace: { read: () => any } | undefined;
  var __XenAudioProbe: { read: () => any } | undefined;
  var ki: { events: any[] } | undefined;
  var XenSonarAcousticSync: any;
  var My: (ms: number) => string;
  var IW: (buffer: any, fallbackDurationMs: number) => number;
  var K2: (el: any, clientX: number) => number;
  var U2: (a: number, b: number, totalMs: number) => any;
  var gve: (range: any) => number;
  var bve: (norm: number, totalMs: number, clamp: (value: number, lo: number, hi: number) => number) => number;
  var wge: (url: string, event: string) => void;
  var Mge: (url: string, blob: Blob) => void;
  var Rge: (url: string, blob: Blob, filename: string, ttlMs: number) => void;
  var Cge: (url: string, event: string) => void;
  var __XenHoldResident: { isCurrent: (session: any) => boolean; modulate: (name: string, x: number, u: number) => void };
  var __XenAvalanche: { dragging: () => boolean; onTimbre: (name: string, fn: (u: number, width: number) => void) => void };
  var __XenNodalSurfaces: { setHoldX?: (name: string, u: number) => void };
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
  var __XenWav: { float32StereoHeader: (frames: number, rate: number) => ArrayBuffer | Uint8Array<ArrayBuffer> };
  /** Only inside the desktop app. */
  var __XenDesktop:
    | ({ isDesktop?: boolean; library?: import('./desktopLibrary').DesktopLibraryApi } & import('../live/synthRegistry').DesktopInstruments)
    | undefined;
  var __xenTryNativeFlacEncode: ((...args: any[]) => Promise<Blob | null>) | undefined;
  var f319FlacWorkerEntry: () => void;
}

export {};
