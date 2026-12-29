/* The two databases of the Forge that hold sound together with its settings, and what lies in them. Zero runtime bytes.

     xensonar-spectral-forge-material-intake-v1   donors, the room for new material, and their sounds
     xensonar-spectral-forge-experiment-state     the last state of the Forge workspace, and its sounds

   Both have one store, `records`, and the beginning of the key says what a record is: "donor-library:preset:<id>",
   "workspace:<name>" or "asset:<fingerprint>". A donor or a workspace never contains sound, only a reference; a sound is
   stored once, however many refer to it. The store itself is built in src/01_app_runtime.js (`__f35612RecordStore`),
   donors in src/storage/01–04, packing for JSON packages in src/storage/02 and 03. */

import type { ImportMode } from './packageStation';

/** One record. `Value` is a promise of the writer: nothing checks it when it is read. */
export interface StoredRow<Value = any> {
  id: string;
  value: Value;
  /** ms since 1970 */
  updatedAt: number;
}

/** Key "donor-library:preset:<id>". */
export type DonorRow = StoredRow<DonorPreset>;
/** Key "asset:<fingerprint>". */
export type AssetRow = StoredRow<StoredAsset>;

/** The store. Every method opens the database, runs one transaction and closes it again. */
export interface RecordStore {
  /** null = no such record. */
  get(id: string): Promise<StoredRow | null>;
  has(id: string): Promise<boolean>;
  listPrefix(prefix: string): Promise<StoredRow[]>;
  listKeysPrefix(prefix: string): Promise<string[]>;
  put(row: StoredRow): Promise<void>;
  /** For records with much PCM: a worker writes them, so that the page does not stand still. */
  putLarge(row: StoredRow): Promise<void>;
  /** All or nothing. */
  putMany(rows: StoredRow[], deletes: string[]): Promise<void>;
  delete(id: string): Promise<void>;
  /** The import of a JSON package, all or nothing. */
  importPackage(plan: RecordImportPlan): Promise<RecordImportResult>;
}

export interface RecordImportPlan {
  /** Sounds. One that is already there has to be identical; otherwise the whole import stops. */
  assets: AssetRow[];
  metadata: StoredRow[];
  /** Kinds of records the import may write; with 'replace', what is not in the package is deleted within them. */
  metadataPrefixes: string[];
  archiveIds: Set<string>;
  mode: ImportMode;
}
export interface RecordImportResult {
  audioImported: number;
  audioReused: number;
  metadataCount: number;
  metadataDeleted: number;
  metadataWrittenIds: string[];
}

/* --- Sound --- */

/** A recording as it is stored: only the channels that cannot be calculated from others.
    `hydrateFromStorage` turns it into a `SourceAsset` again. Older records hold all channels and carry no mark. */
export interface StoredAsset {
  kind?: string;
  fileName?: string;
  label?: string;
  sampleRate: number;
  channelCount?: number;
  /** Seconds */
  originalDuration?: number;
  durationSec?: number;
  importStartSec?: number;
  importDurationSec?: number;
  /** 'mono-v1' = only `monoSamples`, 'stereo-lr-v1' = only left and right. */
  __xenCompactPcm?: 'mono-v1' | 'stereo-lr-v1';
  __xenPcmFrames?: number;
  monoSamples?: Float32Array;
  leftSamples?: Float32Array;
  rightSamples?: Float32Array;
  waveformPreview?: Float32Array;
  stereoWidthPreview?: Float32Array;
  /** Edits of the Wave Editor and, if wanted, its history. */
  __waveEditorW01?: any;
  [detail: string]: any;
}

/** Instead of a sound: the key under which it lies. */
export interface AssetReference {
  __materialIntakeAssetRef: string;
}

/** The part of a donor's sound that is really used, cut out of a much longer recording. */
export interface TrimmedAsset {
  asset: StoredAsset;
  assetId: string;
  /** Position in the old recording. */
  startSec: number;
  durationSec: number;
  endSec: number;
}

export interface CompactOptions {
  /** Leave out the undo history of the Wave Editor. */
  stripWaveHistory?: boolean | null;
  /** Leave out everything the Wave Editor noted. */
  stripWaveMeta?: boolean;
}

/** Saves room without losing a sample (`__XenCompactPcmV1`). */
export interface CompactPcmApi {
  hydrateFromStorage(value: any): any;
  compactForStorage(value: any, options?: CompactOptions): StoredAsset;
  compactForStorageAsync(value: any, options?: CompactOptions): Promise<StoredAsset>;
  compactIfRedundant(value: any, options?: CompactOptions): { value: any; changed: boolean };
  sparseMonoHash(asset: any): string;
  stripWaveHistory(asset: any, dropWholeMeta?: boolean): any;
  /** More than two seconds outside of the mask, and the mask covers less than 85 % of the recording. */
  shouldTrimDonorAsset(asset: any, range: SecondsRange | null | undefined): boolean;
  /** null = not worth it. */
  trimDonorAssetForSelection(asset: any, range: SecondsRange | null | undefined): TrimmedAsset | null;
}

export interface SecondsRange {
  startSec: number;
  durationSec: number;
}

/* --- Donors --- */

/** Which part of a recording is the donor. */
export interface DonorSelection {
  /** The part shown in the editor. */
  detailViewport?: SecondsRange;
  /** The mask itself. */
  fineLoopRange: SecondsRange;
  [detail: string]: any;
}

/** A saved donor: a name for a part of a recording. */
export interface DonorPreset {
  version: 'donor-library-v1';
  id: string;
  /** "asset:<fingerprint>" in the same database, or "melodic-sample:<id>": then the sound stays in the sample library. */
  assetId: string;
  name: string;
  tags: string[];
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  /** Simple fields of the source it was saved from; its sound is replaced by the reference. */
  source: { sourceAsset: AssetReference; durationSec?: number; waveformPreview?: any; [detail: string]: any };
  selection: DonorSelection;
  readMode: string;
  sourceAdapterId: string;
  sourceLabel: string;
  /** Seconds of the recording, and the mask in it. */
  durationSec: number;
  selectionStartSec: number;
  selectionDurationSec: number;
}

/** A donor with its sound, ready to be loaded, previewed or used. */
export interface LoadedDonor {
  id: string;
  source: {
    id?: string;
    kind?: string;
    label?: string;
    durationSec?: number;
    waveformPreview?: Float32Array | null;
    sourceAsset: any;
    [detail: string]: any;
  };
  selection: DonorSelection;
  readMode: string;
  sourceAdapterId: string;
  name: string;
}

/** What the material room shows at the moment "Save Current Selection" is pressed. */
export interface DonorDraft {
  source: { sourceAsset: any; durationSec?: number; label?: string; [detail: string]: any };
  selection: DonorSelection;
  readMode?: string;
  sourceAdapterId?: string;
}

export interface DonorLibrary {
  save(name: unknown, tags: unknown, state: DonorDraft): Promise<DonorPreset>;
  /** Favorites first, then the newest. */
  list(): Promise<DonorPreset[]>;
  load(id: string): Promise<LoadedDonor>;
  favorite(id: string, value: boolean): Promise<void>;
  /** The sound stays: something else may use it. */
  remove(id: string): Promise<void>;
}

/** A sample of the melodic sample library (database `xensonar-melodic-samples`). */
export interface SampleRecord {
  id: string;
  name: string;
  blob: Blob;
  createdAt?: number;
  durationSec?: number;
  baseHz?: number | null;
  baseHzSource?: string;
  [detail: string]: any;
}

/* --- Both libraries inside a JSON package --- */

/** A typed array or buffer as text. */
export interface PortableBytes {
  __xensonarPortableBytes: 1;
  /** Name of the constructor. */
  type: string;
  byteLength: number;
  base64: string;
}
/** A Blob as text; with `fileName` it was a File. */
export interface PortableBlob {
  __xensonarPortableBlob: 1;
  byteLength: number;
  mimeType: string;
  base64: string;
  fileName?: string;
  lastModified?: number;
}

/** A record on its way: typed arrays and Blobs in `value` are text. */
export interface PackedRow {
  id: string;
  value: any;
}
export interface DonorArchive {
  schemaVersion: 1;
  presets: PackedRow[];
  workspaces: PackedRow[];
  assets: PackedRow[];
}
export interface ForgeStateArchive {
  schemaVersion: 1;
  workspaces: PackedRow[];
  assets: PackedRow[];
}

/** Checked and decoded, nothing written yet. */
export interface PreparedDonorImport {
  preparedAssets: AssetRow[];
  planned: StoredRow[];
  mode: ImportMode;
  /** All keys of the package. */
  unique: Set<string>;
  payload: DonorArchive;
}
export interface PreparedForgeImport {
  preparedAssets: AssetRow[];
  workspaces: StoredRow[];
  mode: ImportMode;
  ids: Set<string>;
  payload: ForgeStateArchive;
}
export interface DonorImportResult {
  donorCount: number;
  workspaceCount: number;
  donorTotal: number;
  workspaceTotal: number;
  audioImported: number;
  audioReused: number;
  skipped: number;
}
export interface ForgeImportResult {
  workspaceTotal: number;
  workspaceCount: number;
  audioImported: number;
  /** The last state of the Forge itself was in the package. */
  activeWorkspaceImported: boolean;
}

/** Turns donors into a part of a JSON package and back (src/storage/02_donor_packages.js). */
export interface DonorPackageBridge {
  exportLibrary(validSamples?: Set<string>): Promise<DonorArchive>;
  prepareLibrary(payload: unknown, mode: ImportMode, sampleIdMap?: Map<string, string>): PreparedDonorImport | null;
  commitPrepared(prepared: PreparedDonorImport | null): Promise<DonorImportResult | null>;
  importLibrary(payload: unknown, mode: ImportMode, sampleIdMap?: Map<string, string>): Promise<DonorImportResult | null>;
  pack(value: any): any;
  packAsync(value: any): Promise<any>;
  unpack(value: any): any;
  getRecord: RecordStore['get'];
  putRecords: RecordStore['putMany'];
}
