/* The two databases of the Forge that hold sound together with its settings, and what lies in them. Zero runtime bytes.

     xensonar-spectral-forge-material-intake-v1   donors, the room for new material, and their sounds
     xensonar-spectral-forge-experiment-state     the last state of the Forge workspace, and its sounds

   Both have one store, `records`, and the beginning of the key says what a record is: "donor-library:preset:<id>",
   "workspace:<name>" or "asset:<fingerprint>". A donor or a workspace never contains sound, only a reference; a sound is
   stored once, however many refer to it. The store itself is built in src/01_app_runtime.js (`__f35612RecordStore`),
   donors in src/storage/01–04, packing for JSON packages in src/storage/02 and 03. */

import type { IntakeSelection, IntakeSource } from '../forge/materialIntake';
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
  shouldTrimDonorAsset(asset: any, range: Partial<SecondsRange> | null | undefined): boolean;
  /** null = not worth it. */
  trimDonorAssetForSelection(asset: any, range: Partial<SecondsRange> | null | undefined): TrimmedAsset | null;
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

/** … and its sound: a recording of the Forge, or a sample of the melodic library. */
export interface LoadedDonorSource extends IntakeSource {
  sourceAsset: any;
}
/** A donor with its sound, ready to be loaded, previewed or used. */
export interface LoadedDonor {
  id: string;
  source: LoadedDonorSource;
  selection: IntakeSelection;
  readMode: string;
  sourceAdapterId: string;
  name: string;
}

/** What the material room shows at the moment "Save Current Selection" is pressed. Without source or mask `save` refuses. */
export interface DonorDraft {
  source: { sourceAsset: any; durationSec?: number; label?: string; [detail: string]: any } | null;
  /** A missing number counts as 0. */
  selection: { fineLoopRange: Partial<SecondsRange>; detailViewport?: Partial<SecondsRange>; [detail: string]: any } | null;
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

/** What lists show of a sample: everything but the sound. */
export type SampleInfo = import('./melodicSampleMath').SampleMetadataProjection;

/** A row of the melodic sample library (database `xensonar-melodic-samples`). Rows of older versions lack some fields;
    `fw` fills them in when it makes a SampleInfo. */
export interface SampleRecord extends Partial<Omit<SampleInfo, 'id' | 'name'>> {
  id: string;
  name: string;
  blob: Blob;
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

/* --- Samples as donors: one sound, two roles --- */

/** What the bridge needs from the two libraries (src/storage/04_sample_donor_bridge.js). */
export interface SampleDonorPorts {
  listSamples(): Promise<SampleInfo[]>;
  getSample(id: string): Promise<SampleRecord | null>;
  decodeAudio(row: SampleRecord): Promise<StoredAsset>;
  /** Presets, or rows with a preset in `value`. */
  listDonors(): Promise<(DonorPreset | DonorRow)[]>;
  getDonor(key: string): Promise<DonorRow | null>;
  putDonor(row: DonorRow): Promise<void>;
  /** Stores the sound as an asset of its own and points these donors to it: their sample is about to be deleted. */
  promote?(presets: DonorPreset[], pcm: SampleSound): Promise<void>;
}
/** A decoded sample that still knows where it comes from. */
export type SampleSound = StoredAsset & { __melodicSampleId: string };

/** Props of the donor library inside the material room. */
export interface DonorLibraryPanelProps {
  React: import('./react').ReactApi;
  jsx: import('./react').JsxRuntime;
  source: DonorDraft['source'] | null;
  selection: DonorSelection | null;
  readMode?: string;
  sourceAdapterId?: string;
  disabled?: boolean;
  externalOpen?: boolean;
  /** A new value reads both libraries again. */
  refreshToken?: any;
  /** `activate`: use the timbre at once instead of only showing the recording. */
  onLoad(donor: LoadedDonor, activate: boolean): any;
  onPreview(donor: LoadedDonor): any;
  /* The same three by id: the owner then loads the donor itself. */
  onActivate?(id: string): any;
  onLoadSelection?(id: string): any;
  onPreviewSelection?(id: string): any;
  onStopPreview?(): void;
  onClose?(): void;
}

/** Exports of src/storage/01_donor_library.js (`__DonorLibraryF36`). */
export interface DonorLibraryModule {
  donorLibrary: DonorLibrary;
  /** "asset:" + fingerprint. The material room uses the same formula, so the same sound is stored once. */
  materialAssetId(asset: StoredAsset): string;
  createDonorLibrary(storage: DonorStorage, ports: { loadLinkedSample(assetId: string): Promise<StoredAsset> }): DonorLibrary;
  DonorLibraryPanel(props: DonorLibraryPanelProps): import('./react').ReactNode;
  sampleBrowse: Readonly<{
    letters: string[];
    bucket(name: unknown): string;
    browse<Row extends { id: string; name: string }>(rows: Row[], query: unknown, letter: string, mode: 'donor' | string): Row[];
  }>;
}
/** The record store under the shorter names the donor library uses. */
export type DonorStorage = Pick<RecordStore, 'get' | 'has' | 'put'> & {
  putLarge?: RecordStore['putLarge'];
  list: RecordStore['listPrefix'];
  del: RecordStore['delete'];
};

/** Turns the saved state of the Forge into a part of a JSON package and back (src/storage/03_forge_packages.js). */
export interface ForgePackageBridge {
  exportState(): Promise<ForgeStateArchive>;
  prepareState(payload: unknown, mode: ImportMode): PreparedForgeImport | null;
  commitPrepared(prepared: PreparedForgeImport | null): Promise<ForgeImportResult | null>;
  importState(payload: unknown, mode: ImportMode): Promise<ForgeImportResult | null>;
}
/** The two sources of a saved Forge state that need their sound from the asset rows. */
export interface ForgeStateValue {
  mainSource?: { assetId?: string } | null;
  donorSource?: { assetId?: string } | null;
  [detail: string]: any;
}

/** Links between samples and donors (`__F3569SampleDonor`). */
export interface SampleDonorBridge {
  /** By name. */
  listSamples(): Promise<SampleInfo[]>;
  /** The whole sample as a donor. */
  loadSample(id: string): Promise<LoadedDonor>;
  /** The assetId is enough; without a whole preset the answer has neither id nor name. */
  loadLinkedPreset(
    preset: Pick<DonorPreset, 'assetId'> & Partial<DonorPreset>
  ): Promise<Omit<LoadedDonor, 'id' | 'name'> & { id?: string; name?: string }>;
  /** Answers with the donor that exists already, if there is one. */
  addToDonors(sample: Pick<SampleRecord, 'id'>, options?: { name?: string }): Promise<DonorPreset>;
  /** Number of donors that got a sound of their own. */
  detachBeforeSampleDelete(id: string): Promise<number>;
  /** Throws when a donor of the package needs a sample the package does not contain. */
  validatePackageSampleRefs(archive: any): void;
  rebindImportedLinks(donorIds: string[], idMap: Map<string, string>): Promise<number>;
  sampleIdFromAsset(assetId: unknown): string | null;
  isLinked(assetId: unknown): boolean;
}
