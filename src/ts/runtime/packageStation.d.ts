/* Structures of the Package Station: export and import of a workspace as `.xenpack`
   (src/package_station/01_binary_archive.js). Zero runtime bytes. */

/** Which groups the player ticked; `complete` = all of them. */
export interface ArchiveScope {
  version: number;
  selected: Record<string, boolean>;
  complete: boolean;
}

/** Everything the export will contain, collected before the first byte is written. */
export interface ArchivePlan {
  scope: ArchiveScope;
  runtime: any;
  rows?: any;
  local?: any;
  snapshot?: any;
  summary?: any;
  xmem?: any;
  manifestItems?: any[];
  /** Files the desktop library no longer finds. */
  externallyDeleted?: any[];
  externalAudioFiles?: any;
  rootMissing?: boolean;
  needRestore?: boolean;
  ok?: boolean;
  error?: any;
}

export interface ArchiveMeta {
  label?: string;
  isRollback?: boolean;
  [detail: string]: any;
}

/** Callbacks of `walk`: they receive the archive one record at a time. */
export interface ArchiveVisitor {
  database(schema: any): Promise<void>;
  store(name: any): Promise<void>;
  record(row: any): Promise<void>;
  databaseEnd(): Promise<void>;
}

/** Remembers what an import overwrites, so that it can be taken back. */
export interface ArchiveUndo {
  put(db: any, store: any, key: any, value: any, keyPath: any): Promise<void>;
  del(db: any, store: any, key: any): Promise<void>;
}

/** Newest entry of the record store: which revision counts, and its checksum. */
export interface RepositoryHead {
  epoch: number;
  version: number;
  revision: number;
  count: number;
  authority: string;
  contentDigest: string;
  legacyHash: string;
}
