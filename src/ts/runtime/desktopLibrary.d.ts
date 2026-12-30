/* The library folder of the desktop version: a visible copy of the saved content under ~/XenSonar
   (src/package_station/03_desktop_library_sync.js; the other side is native/desktop/electron/library_vault.js).
   Zero runtime bytes.

   The browser storage is the original, the folder a copy. Only one thing travels back: a file the player deleted there
   is deleted in the app too, unless something still uses it; then the file is written again. */

/** Name of an entry in the list of the folder: "db:<database>:<store>:<key>" or "local:<key>:<item>". */
export type LibraryItemKey = string;

/** One file, as the list of the folder knows it. */
export interface LibraryManifestItem {
  /** Below the library folder. */
  relPath: string;
  bytes: number;
  /** Changes when the entry has to be written again. */
  fingerprint: string;
  /** The app can delete it; only then does a deleted file count as a wish of the player. */
  managed: boolean;
  category: string;
  owner: string | null;
  name: string;
  /** ms since 1970 */
  updatedAt: number;
}

/** What is sent along with a file. */
export interface LibraryItemMeta extends Pick<LibraryManifestItem, 'fingerprint' | 'managed' | 'category' | 'owner' | 'name'> {
  itemKey: LibraryItemKey;
  ext?: string;
}

export interface LibraryInfo {
  /** Missing in the answer to `info`, set in the answer to `commitSync`. */
  ok?: boolean;
  available: boolean;
  path: string;
  defaultPath: string;
  isCustomPath: boolean;
  isSnap: boolean;
  exists: boolean;
  writable: boolean;
  diskFreeBytes: number | null;
  diskTotalBytes: number | null;
  trackedCount: number;
  trackedBytes: number;
  updatedAt: number;
  folders: string[];
  itemPaths: Record<LibraryItemKey, string>;
}

/** What the desktop side found out about the folder before anything is written. */
export interface LibrarySyncPlan {
  ok: boolean;
  error?: string;
  libraryDir: string;
  /** The folder is gone or is another one: then nothing at all counts as deleted. */
  rootMissing: boolean;
  manifestItems: Record<LibraryItemKey, LibraryManifestItem>;
  /** Files the player deleted, of entries the app can delete. */
  externallyDeleted: LibraryItemKey[];
  /** Files that are missing but have to come back. */
  needRestore: LibraryItemKey[];
  /** Number of audio files in the folder that did not come from the app. */
  externalAudioFiles: number;
}

/** Errors do not throw across the bridge: they come back as `ok: false`. */
export type LibraryAnswer<Result> = ({ ok: true } & Result) | { ok: false; error: string; written?: undefined };

export interface LibraryStreamBegin { streamId: string; relPath: string }
export interface LibraryStreamCommit { written: true; relPath: string; bytes: number }

/** The bridge to the desktop side. Outside of Electron every call answers null or false. */
export interface DesktopLibraryApi {
  info(): Promise<LibraryInfo | null>;
  openFolder(relPath?: string): Promise<boolean>;
  /** null = the player cancelled. */
  chooseFolder(): Promise<LibraryInfo | null>;
  planSync(): Promise<LibrarySyncPlan | null>;
  writeItem(item: LibraryItemMeta, payload: Uint8Array | string): Promise<LibraryAnswer<{ written: boolean; skipped: boolean; relPath: string | null; bytes: number }> | null>;
  /** A long recording in pieces: 'begin' once, 'chunk' as often as needed, then 'commit' or 'abort'. */
  writeChunk(action: 'begin', payload: { item: LibraryItemMeta }): Promise<LibraryAnswer<LibraryStreamBegin> | null>;
  writeChunk(action: 'chunk', payload: { streamId: string; chunk: Uint8Array }): Promise<LibraryAnswer<{ bytes: number }> | null>;
  writeChunk(action: 'commit', payload: { streamId: string }): Promise<LibraryAnswer<LibraryStreamCommit> | null>;
  writeChunk(action: 'abort', payload: { streamId: string }): Promise<LibraryAnswer<{ aborted: boolean }> | null>;
  removeItems(itemKeys: LibraryItemKey[]): Promise<{ ok: true; removed: LibraryItemKey[] } | null>;
  /** Saves the list. */
  commitSync(): Promise<LibraryInfo | { ok: false; error: string; itemPaths?: undefined } | null>;
}

/** Result of one run. */
export interface LibrarySyncSummary {
  reason: string;
  written: number;
  skipped: number;
  removed: number;
  /** Deleted in the app because the file was deleted. */
  externalRemoved: number;
  /** Written again because something still uses it. */
  externalRestored: number;
  rootMissing: boolean;
  externalAudioFiles: number;
  errors: number;
}

export interface LibrarySyncState {
  available: true;
  syncing: boolean;
  /** null until the desktop side has answered once. */
  info: LibraryInfo | null;
  lastResult: LibrarySyncSummary | null;
  error: string | null;
  itemPaths: Record<LibraryItemKey, string>;
}
