/* Structures of the Package Station: what goes into a package, how it is imported and what the inventory shows
   (src/package_station/01_binary_archive.js, the lists and buttons in src/runtime/instrument/05_timing_and_admission.js).
   The file itself is described in `packageFormat.d.ts`. Zero runtime bytes.

   Export:  choice of contents → `ArchivePlan` → file → read again completely → `ArchiveExportResult`.
   Import:  check the file, ask, copy it into the browser, write the `RestoreJournal`, reload. The new page applies the
            package in `boot()`, before anything else of the app starts, and takes it back when a step fails. */

import type { StoredKeys } from './packageFormat';

/* --- Choice of contents --- */

/** Kinds of content the player can tick (src/package_station/02_export_selection.js). Every localStorage key and every
    database record belongs to exactly one of them. */
export type ArchiveCategory =
  | 'sessions' | 'melodicProjects' | 'figureProjects' | 'currentEditor' | 'multitrack' | 'currentMain' | 'dualDonor' | 'fractaliaExperiments'
  | 'samples' | 'materials' | 'donors'
  | 'drums' | 'bass' | 'grids' | 'instruments' | 'holdPatterns' | 'stamps' | 'emilia' | 'fractalia' | 'customMelodic'
  | 'mixer' | 'settings' | 'favorites'
  | 'recovery' | 'unusedAssets' | 'sampleMirror' | 'sessionMirror' | 'otherDatabases';

/** One section of the checkbox list. */
export interface ArchiveCategoryGroup {
  id: 'projects' | 'audio' | 'music' | 'preferences' | 'internal';
  label: string;
  items: [id: ArchiveCategory, label: string][];
}

/** Which kinds are ticked; a normalized choice has an answer for every kind. */
export type ArchiveSelection = Record<string, boolean>;

/** The choice as it stands in the header of a package. */
export interface ArchiveScope {
  version: number;
  selected: ArchiveSelection;
  /** All kinds: the package replaces everything when it is imported. */
  complete: boolean;
  /** Keys that came along although their kind is not ticked, because something ticked refers to them. */
  localDependencies?: { local: string[]; session: string[] };
}

/** The state of the open rooms, which no store holds yet. The rooms themselves know what is inside. */
export interface WorkspaceRuntime {
  /** The Live Room; taken over by the Meta menu after the restart. */
  main?: any;
  /** Forge and Melodic Loop; taken over by the Forge after the restart. */
  melodic?: any;
}

/** What the rest of the app gives the station: it cannot know by itself what the open rooms still hold. */
export interface PackageStationHooks {
  /** Records the steps for the diagnosis. */
  trace?: Pick<ExportTrace, 'begin' | 'step' | 'fail' | 'finish'>;
  /** Writes everything that is still waiting to be saved. */
  flush?(selection?: ArchiveSelection | null, context?: { operation: 'import' }): unknown;
  capture?(selection?: ArchiveSelection | null): WorkspaceRuntime | null | Promise<WorkspaceRuntime | null>;
}

export interface TraceDetail {
  count?: number;
  records?: number;
  bytes?: number;
  chunks?: number;
  attempt?: number;
}

/* The diary of exports and imports (src/contracts/16_workspace_export_stream.js). It survives a crashed tab and goes into
   the runtime diagnosis. Only names of steps and numbers: never a name, an id or content of the player. */
export type TraceNumber =
  | 'count'
  | 'bytes'
  | 'chunks'
  | 'samples'
  | 'projects'
  | 'assets'
  | 'donors'
  | 'workspaces'
  | 'records'
  | 'durationMs'
  | 'estimatedBytes';
export type RunEvent = { stage: string; elapsedMs: number } & Partial<Record<TraceNumber, number>>;
export interface TracedRun {
  run: number;
  /** Missing on runs read back after a crash. */
  operation?: 'export' | 'import';
  startedIso: string;
  /** `performance.now()` at the start; 0 for runs that were read back. */
  startedPerf: number;
  /** `interrupted`: the tab ended while it was running. */
  status: 'running' | 'error' | 'download-ready' | 'interrupted' | string;
  events: RunEvent[];
  error?: { type: string; name: string; invalidStringLength: boolean } | null;
}
export interface ExportTrace {
  begin(operation?: 'export' | 'import'): number;
  /** Numbers that are not in TraceNumber are left out. */
  step(stage: string, detail?: Partial<Record<TraceNumber, number>> & TraceDetail): void;
  fail(error: unknown): void;
  finish(detail?: Partial<Record<TraceNumber, number>>): void;
  read(): {
    schemaVersion: number;
    /** Diary of the package station itself; null while its code is not loaded. */
    binaryArchive: unknown;
    recording: string;
    runs: Omit<TracedRun, 'startedPerf' | 'operation'>[];
  };
}

/** One remembered step of the package station itself; the last 80 are kept in localStorage. */
export interface TraceEvent {
  stage: string;
  /** ISO 8601 */
  at: string;
  count?: number;
  records?: number;
  bytes?: number;
  chunks?: number;
}

/** Counters of the running operation. */
export interface ArchiveStats {
  bytes: number;
  records: number;
  databases: number;
  maxChunk: number;
  maxRecordBinary: number;
}

/** The window with the progress line; null while no operation shows one. */
export interface StationDialog {
  outer: HTMLElement;
  heading: HTMLElement;
  text: HTMLElement;
  actions: HTMLElement;
  cancel: HTMLButtonElement;
}

/* --- Export --- */

/** A record of a database, by its place. The value is not read before it is needed. */
export interface PlannedRecord {
  /** Tells it apart from a `PlannedKey`. */
  storage?: undefined;
  db: string;
  store: string;
  key: IDBValidKey;
  category: ArchiveCategory;
  included: boolean;
}
/** A key of localStorage or sessionStorage with its text. */
export interface PlannedKey {
  storage: 'local' | 'session';
  key: string;
  text: string;
  category: ArchiveCategory;
  included: boolean;
}

/** Everything the export will contain, collected before the first byte is written. */
export type ArchivePlan = CompleteArchivePlan | PartialArchivePlan;

/** All kinds are ticked: the stores are written as they are, nothing has to be looked up. */
export interface CompleteArchivePlan {
  scope: ArchiveScope;
  runtime: WorkspaceRuntime | null;
  rows?: undefined;
  local?: undefined;
  snapshot?: undefined;
  summary?: undefined;
  xmem?: undefined;
}
/** Some kinds are ticked: the records and keys of those kinds, plus everything they refer to. */
export interface PartialArchivePlan {
  scope: ArchiveScope;
  runtime: WorkspaceRuntime;
  rows: PlannedRecord[];
  local: StoredKeys;
  /** All keys at the time of planning; the export stops when they have changed since. */
  snapshot: StoredKeys;
  summary: {
    records: number;
    localKeys: number;
    /** Kinds that are not ticked but came along. */
    dependencyCategories: ArchiveCategory[];
  };
  /** Compared during the export, but nothing fills it in. */
  xmem?: undefined;
}

/** How the progress line names the operation. */
export interface ArchiveMeta {
  label?: string;
  /** It is the safety copy before an import, not a package for the player. */
  isRollback?: boolean;
}

export interface ArchiveExportOptions {
  packageLabel?: string;
  /** null = everything. */
  selection?: ArchiveSelection | null;
  /** The file the player picked before the first attempt. */
  _chosen?: FileSystemFileHandle | null;
  /** Attempts so far; the export starts again when something was saved meanwhile. */
  _retry?: number;
  /** Only the test origins of the melodic repository. */
  __allowXmemLabExport?: boolean;
  confirmTestExport?: boolean;
}

export interface ArchiveSummary {
  records: number;
  databases: number;
  complete: boolean;
  dependencyCategories: ArchiveCategory[];
}

/** How an export ended. */
export type ArchiveExportResult =
  | { cancelled: true; download?: undefined; saved?: undefined; statusMessage?: undefined }
  /** Already on the disk: in the file the player picked, or as parts. */
  | {
      saved: true;
      byteLength: number;
      filename?: string;
      summary: ArchiveSummary;
      statusMessage?: string;
      cancelled?: undefined;
      download?: undefined;
    }
  /** Waits behind a link. `url` has to be revoked by whoever shows it. */
  | {
      download: ArchiveDownload;
      summary: ArchiveSummary;
      statusMessage?: string;
      cancelled?: undefined;
      saved?: undefined;
    };

export interface ArchiveDownload {
  url: string;
  byteLength: number;
  filename: string;
  extension: '.xenpack';
  /** ISO 8601 */
  createdAt: string;
  summary: ArchiveSummary;
}

/* --- Import --- */

/** 'replace' = the ticked kinds are emptied first; 'merge' = only add what is missing;
    'differential' = same id or same name is updated, the rest is added. */
export type ImportMode = 'replace' | 'merge' | 'differential';

/** Note in localStorage that an import is under way. While it is there, `boot()` finishes it or takes it back. */
export interface RestoreJournal {
  version: 4;
  /** The last two are never written; the note is deleted instead. */
  phase: 'prepared' | 'applying' | 'rolling-back' | 'committed' | 'rolled-back';
  mode: ImportMode;
  /** 'full' = a complete package of the old state lies ready; 'scoped' = only the records that change are remembered. */
  rollbackKind: 'full' | 'scoped';
  /** ISO 8601 */
  startedAt: string;
}

/** Callbacks of `walk`: they receive the archive one record at a time. */
export interface ArchiveVisitor {
  database(schema: import('./packageFormat').DatabaseSchema): Promise<void>;
  store(name: string): Promise<void>;
  record(row: import('./packageFormat').ArchiveRecord): Promise<void>;
  databaseEnd(): Promise<void>;
}

/** Remembers what an import overwrites, so that it can be taken back. */
export interface ArchiveUndo {
  /** The record had this value: write it back. */
  put(db: string, store: string, key: IDBValidKey, value: any, keyPath: string | string[] | null): Promise<void>;
  /** The record did not exist: delete it. */
  del(db: string, store: string, key: IDBValidKey): Promise<void>;
}
/** One step of it, in the order in which the import went; it is undone backwards. */
export type UndoEntry =
  | { op: 'put'; db: string; store: string; key: IDBValidKey; value: any; keyPath: string | string[] | null }
  | { op: 'delete'; db: string; store: string; key: IDBValidKey };

/** The transport database of the station: files in parts, and small notes. It never becomes part of a package. */
export interface TransportChunk {
  name: string;
  n: number;
  blob: Blob;
}
export interface TransportFile {
  /** Spool, 'runtime', 'preserved-runtime' or 'scoped-rollback'. */
  name: string;
  /** Spool: bytes and number of its chunks. */
  size: number;
  count: number;
  value?: undefined;
}
/** 'runtime' = state the rooms still have to take over after the restart, 'preserved-runtime' = the state before the import. */
export interface TransportRuntime {
  name: string;
  value: WorkspaceRuntime | null;
}
/** Keys and room state before a scoped import. */
export interface ScopedRollback {
  name: string;
  value: {
    local: StoredKeys['local'];
    session: StoredKeys['session'];
    runtime: WorkspaceRuntime | null;
    hasRuntime: boolean;
    runtimeMarked: boolean;
  };
}

/* --- Inventory: what is stored in this browser --- */

/** Who deletes an entry properly, including everything that belongs to it. */
export type CatalogueOwner = 'bass' | 'nodal' | 'entrophon' | 'melodicProject' | 'sample' | 'recording';

/** One line of the inventory. A key with a list inside gives one line per item. */
export type CatalogueRow = DatabaseCatalogueRow | KeyCatalogueRow | RuntimeCatalogueRow;

interface CatalogueLine {
  id: string;
  name: string;
  category: ArchiveCategory;
  /** The current choice of contents would export it. */
  inPackage: boolean;
  /** Its audio can be played directly from the record. */
  previewable: boolean;
  /** Estimated; null when nothing could be measured. */
  bytes?: number | null;
  /** It can be deleted from the inventory. */
  managed: boolean;
  owner?: CatalogueOwner | null;
  /** Id of the thing itself, when it has one. */
  itemId?: string | null;
  revision?: number | null;
  /** The pad that plays it. */
  native?: { kind: 'bass'; id: string; name: string } | null;
  /** In words, for example "Multitrack · 2 Clips". */
  usedIn?: string | null;
  materialId?: string | null;
  /** Recordings: number of PCM blocks. */
  parts?: number;
  /** Recordings: with a manifest, or blocks a crash left behind. */
  recording?: { stem: boolean; status: string | null; fragment?: undefined } | { fragment: true; stem?: undefined; status?: undefined };
}
/** A record of a database. */
export interface DatabaseCatalogueRow extends CatalogueLine {
  source: 'database';
  db: string;
  store: string;
  key: IDBValidKey;
}
/** An item of a key in localStorage or sessionStorage. Its `id` ends with the position in the list. */
export interface KeyCatalogueRow extends CatalogueLine {
  source: 'local' | 'session';
  key: string;
  db?: undefined;
  store?: undefined;
}
/** The state of an open room; it is stored nowhere yet. */
export interface RuntimeCatalogueRow extends CatalogueLine {
  source: 'runtime';
  key?: undefined;
  db?: undefined;
  store?: undefined;
}

/** What a value consists of, for the details of a line. */
export interface ValueSummary {
  kind: string;
  /** The first 16 fields, each with its kind. */
  fields: string[];
  blobCount: number;
  blobBytes: number;
  binaryCount: number;
  binaryBytes: number;
  /** Not everything was looked at. */
  truncated: boolean;
}
export interface CatalogueDetails {
  /** Storage, database and store, in words. */
  location: string;
  owner: string;
  key: string;
  category: ArchiveCategory;
  inPackage: boolean;
  managed: boolean;
  summary: ValueSummary;
}

/** What "Optimize Storage" achieved. */
export interface OptimizeResult {
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
  /** Donors whose sound was shortened to the part they use. */
  trimmedDonors: number;
  /** Sounds that needed less room without losing anything. */
  compactedAssets: number;
  /** Sounds nobody uses any more; deleted. */
  prunedOrphans: number;
}

/** What the rest of the app may do with the station. */
export interface PackageStation {
  configure(hooks: PackageStationHooks): void;
  prepare(options?: ArchiveExportOptions): Promise<ArchiveExportResult>;
  importFiles(files: Iterable<File>, mode?: ImportMode): Promise<void>;
  isPackage(file: Blob | null | undefined): Promise<boolean>;
  /** Finishes a waiting import; returns the state the rooms have to take over. */
  boot(): Promise<WorkspaceRuntime | null>;
  /** A room has taken over its part; it must not come again at the next start. */
  consumeRuntime(field: keyof WorkspaceRuntime): Promise<void>;
  catalogue(selection?: ArchiveSelection | null): Promise<CatalogueRow[]>;
  catalogueInspect(row: CatalogueRow): Promise<CatalogueDetails>;
  catalogueAudio(row: CatalogueRow): Promise<Blob>;
  optimizeStorage(): Promise<OptimizeResult>;
  /** Checks a package without changing anything. */
  inspect(file: Blob): Promise<import('./packageFormat').ArchiveContents>;
  stats(): ArchiveStats;
  diagnostics(): { schemaVersion: 4; events: TraceEvent[]; limits: { chunkBytes: number; recordAtATime: true }; stats: ArchiveStats };
  /* Only in test origins. */
  prepareXmemLab(options?: ArchiveExportOptions): Promise<Readonly<ArchiveExportResult & { productRestoreApproved: false; warning: string }>>;
  previewRestore(file: Blob, internal?: boolean): Promise<Readonly<RestorePreview>>;
  restoreXmemLab(file: Blob, options?: { confirmDisposableLab?: boolean }): Promise<Readonly<Record<string, unknown>>>;
  verifyXmemLab(options?: { confirmDisposableLab?: boolean }): Promise<Readonly<Record<string, unknown>>>;
  /** Inner functions for the tests. */
  _test?: Record<string, any>;
}

/** What a package would bring, found out without writing anything (test origins). */
export interface RestorePreview {
  schema: 'pkg-xmem02a-readonly-preview-v1';
  mode: 'READ_ONLY_RESTORE_PREFLIGHT';
  archiveVerified: true;
  commitAllowed: false;
  projectCount: number;
  /** Records of deleted projects. */
  tombstoneCount: number;
  archiveRecords: number;
  archiveDatabases: number;
  /** Samples the projects refer to; every one of them is in the package. */
  sampleRefs: number;
  attachedSampleRecords: number;
  headRevision: number;
  headVersion: number;
  epochPhase: string;
  legacyReleased: boolean;
  ledgerSha256: string;
  targetState: 'UNKNOWN' | 'EXISTING_AUTHORITY_OR_REPOSITORY' | 'OTHER_DATA_PRESENT' | 'EMPTY';
  warning: string;
}

/** Newest entry of the record store: which revision counts, and its checksum. */
export interface RepositoryHead {
  id?: 'head';
  /** 2 = with an epoch */
  version: number;
  revision: number;
  /** Projects that are not deleted. */
  count: number;
  authority: string;
  /** SHA-256 over the list of the records. */
  contentDigest: string;
  /** SHA-256 of the localStorage text the projects came from. */
  legacyHash: string;
  epoch?: RepositoryEpoch;
}
/** The move of the projects from localStorage into the database. 'retained' = done, the old text is kept. */
export interface RepositoryEpoch {
  version: number;
  id: string;
  phase: string;
  sourceHash?: string;
  sourceDigest?: string;
  sourceRevision?: number;
  backupHash?: string;
  backupLength?: number;
}
/** A melodic project in the database. A deleted one stays as a tombstone: `json` and `sha256` are null then. */
export interface RepositoryRecord {
  id: string;
  revision: number;
  /** Position in the list. */
  ordinal: number;
  deleted: boolean;
  json: string | null;
  sha256: string | null;
}

/** Note of a restore into an empty test origin; it is compared with the stores after the restart. */
export interface LabRestoreJournal {
  version: 1;
  phase: 'intent' | 'awaiting_reopen' | 'verified_test_only' | 'blocked';
  createdAt: string;
  ledger: string;
  count: number;
  revision: number;
  schemas: import('./packageFormat').DatabaseSchema[];
  /** Key as JSON, value as a SHA-256. */
  records: { db: string; store: string; key: string; digest: string }[];
  storage: { scope: 'local' | 'session'; key: string; hash: string }[];
  failure?: string;
}

