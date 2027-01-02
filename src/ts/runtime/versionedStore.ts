/* A04 + Runde 4: Versioned Storage & IndexedDB Consolidation Facade (versionedStore v2).
   Guarantees:
   1. `createVersionedStore<T>` for owned localStorage key families:
      - Explicit owner, schema version, and validator;
      - Read-back verification before committing a migration or write;
      - Clean rollback to the previous payload (or to an absent key) on QuotaExceededError or write failure;
      - `write` never throws: unserializable values and unreadable storage are reported in the result;
      - Never deletes or mutates unknown keys in storage.
   2. `XEN_IDB_CATALOG` & `getIdbDescriptor`:
      - Single typed inventory of all 24 XenSonar IndexedDB databases (active-core,
        forge-and-material, spool-or-long-pcm, historical-melodic-layer) with schema versions,
        store layouts, and desktop-sync metadata.
   3. `classifyStorageError` & `estimateStorageHeadroom`:
      - Deterministic Quota / Blocked / Unavailable / Abort classification and safe
        `navigator.storage.estimate()` headroom probing.
   4. `createIdbStore<T>`:
      - Unified typed IndexedDB store adapter over `__XenIDB` (or an injected driver) with
        cached connection lifecycle, `onVersionChange`/`onClose` reset, optional codec/validator
        hooks, structured safe-write results, and optional Desktop sync event dispatch.
   Built into `__XenCore.versionedStore` (`__XenTs_versionedStore`). Zone: COLD. */

export const VERSIONED_STORE_SCHEMA_REVISION = 2 as const;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface VersionedStoreConfig<T> {
  readonly owner: string;
  readonly key: string;
  readonly version: number;
  readonly fallback: () => T;
  readonly validate: (raw: unknown) => T | null;
  readonly serialize: (value: T) => unknown;
  readonly legacyKeys?: readonly string[];
  readonly storage?: StorageLike | null;
}

export interface VersionedStoreWriteResult<T> {
  readonly ok: boolean;
  readonly value: T;
  readonly rolledBack: boolean;
  readonly error: string | null;
  readonly errorKind?: StorageErrorKind | null;
}

export interface VersionedStore<T> {
  readonly owner: string;
  readonly key: string;
  readonly version: number;
  read(): T;
  write(value: T): VersionedStoreWriteResult<T>;
  migrateLegacy(): { readonly migrated: boolean; readonly fromKey: string | null };
}

export type StorageErrorKind =
  | 'quota'
  | 'blocked'
  | 'unavailable'
  | 'version'
  | 'abort'
  | 'not-found'
  | 'unknown';

export interface ClassifiedStorageError {
  readonly kind: StorageErrorKind;
  readonly name: string;
  readonly message: string;
  readonly retryable: boolean;
}

export function classifyStorageError(err: unknown): ClassifiedStorageError {
  const errObj = typeof err === 'object' && err !== null ? (err as { name?: unknown; message?: unknown; code?: unknown }) : null;
  const name = typeof errObj?.name === 'string' && errObj.name ? errObj.name : err instanceof Error ? err.name : 'Error';
  const message =
    typeof errObj?.message === 'string' && errObj.message
      ? errObj.message
      : err instanceof Error
        ? err.message
        : String(err ?? 'Unknown storage error');
  const combined = `${name} ${message}`.toLowerCase();
  const code = typeof errObj?.code === 'number' ? errObj.code : 0;

  if (code === 22 || code === 1014 || /quota|storage.*full|disk.*full|ns_error_dom_quota/.test(combined)) {
    return Object.freeze({ kind: 'quota', name, message, retryable: false });
  }
  if (/blocked|another tab|versionchange/.test(combined)) {
    return Object.freeze({ kind: 'blocked', name, message, retryable: true });
  }
  if (/unavailable|not supported|securityerror|private mode|disabled|no indexeddb/.test(combined)) {
    return Object.freeze({ kind: 'unavailable', name, message, retryable: false });
  }
  if (/versionerror|version.*lower|schema.*mismatch/.test(combined)) {
    return Object.freeze({ kind: 'version', name, message, retryable: false });
  }
  if (/aborterror|abort|cancel/.test(combined)) {
    return Object.freeze({ kind: 'abort', name, message, retryable: true });
  }
  if (/notfounderror|object store.*not found|not found/.test(combined)) {
    return Object.freeze({ kind: 'not-found', name, message, retryable: false });
  }
  return Object.freeze({ kind: 'unknown', name, message, retryable: false });
}

export type StoragePressureLevel = 'ok' | 'warn' | 'critical' | 'unknown';

export interface StorageHeadroomEstimate {
  readonly supported: boolean;
  readonly usageBytes: number;
  readonly quotaBytes: number;
  readonly remainingBytes: number;
  readonly ratio: number;
  readonly pressure: StoragePressureLevel;
}

export interface StorageManagerLike {
  estimate?: () => Promise<{ usage?: number; quota?: number }>;
}

export async function estimateStorageHeadroom(
  storageManager?: StorageManagerLike | null
): Promise<StorageHeadroomEstimate> {
  const mgr: StorageManagerLike | null =
    storageManager !== undefined
      ? storageManager
      : typeof navigator !== 'undefined' && navigator?.storage
        ? (navigator.storage as StorageManagerLike)
        : null;
  if (!mgr || typeof mgr.estimate !== 'function') {
    return Object.freeze({
      supported: false,
      usageBytes: 0,
      quotaBytes: 0,
      remainingBytes: 0,
      ratio: 0,
      pressure: 'unknown',
    });
  }
  try {
    const est = await mgr.estimate();
    const usageBytes = typeof est?.usage === 'number' && Number.isFinite(est.usage) && est.usage >= 0 ? est.usage : 0;
    const quotaBytes = typeof est?.quota === 'number' && Number.isFinite(est.quota) && est.quota > 0 ? est.quota : 0;
    const remainingBytes = Math.max(0, quotaBytes - usageBytes);
    const ratio = quotaBytes > 0 ? Math.min(1, usageBytes / quotaBytes) : 0;
    const pressure: StoragePressureLevel =
      quotaBytes <= 0 ? 'unknown' : ratio >= 0.9 ? 'critical' : ratio >= 0.75 ? 'warn' : 'ok';
    return Object.freeze({
      supported: true,
      usageBytes,
      quotaBytes,
      remainingBytes,
      ratio,
      pressure,
    });
  } catch {
    return Object.freeze({
      supported: false,
      usageBytes: 0,
      quotaBytes: 0,
      remainingBytes: 0,
      ratio: 0,
      pressure: 'unknown',
    });
  }
}

export function createVersionedStore<T>(config: VersionedStoreConfig<T>): VersionedStore<T> {
  const getStorage = (): StorageLike | null => {
    if (config.storage !== undefined) return config.storage;
    try {
      return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
        ? ((globalThis as unknown as { localStorage?: StorageLike }).localStorage ?? null)
        : null;
    } catch {
      return null;
    }
  };

  const parseRaw = (rawText: string | null): T | null => {
    if (typeof rawText !== 'string' || !rawText) return null;
    try {
      const parsed = JSON.parse(rawText);
      return config.validate(parsed);
    } catch {
      return null;
    }
  };

  function read(): T {
    const store = getStorage();
    if (!store) return config.fallback();
    try {
      for (const key of [config.key, ...(config.legacyKeys ?? [])]) {
        const stored = parseRaw(store.getItem(key));
        if (stored !== null) return stored;
      }
    } catch {}
    return config.fallback();
  }

  function write(value: T): VersionedStoreWriteResult<T> {
    const store = getStorage();
    if (!store) {
      return Object.freeze({
        ok: false,
        value,
        rolledBack: false,
        error: 'Storage unavailable',
        errorKind: 'unavailable',
      });
    }
    let previousRaw: string | null | undefined; // undefined: not read yet, so nothing has been written
    try {
      const encoded: string | undefined = JSON.stringify(config.serialize(value));
      if (encoded === undefined) throw new TypeError('Value is not serializable');
      previousRaw = store.getItem(config.key);
      store.setItem(config.key, encoded);
      const readBack = parseRaw(store.getItem(config.key));
      if (readBack === null) {
        throw new Error('Read-back verification failed');
      }
      return Object.freeze({ ok: true, value: readBack, rolledBack: false, error: null, errorKind: null });
    } catch (err) {
      let rolledBack = false;
      if (previousRaw !== undefined) {
        try {
          if (previousRaw === null) store.removeItem?.(config.key);
          else if (store.getItem(config.key) !== previousRaw) store.setItem(config.key, previousRaw);
          rolledBack = store.getItem(config.key) === previousRaw;
        } catch {}
      }
      const classified = classifyStorageError(err);
      return Object.freeze({
        ok: false,
        value: read(),
        rolledBack,
        error: classified.message,
        errorKind: classified.kind,
      });
    }
  }

  function migrateLegacy(): { readonly migrated: boolean; readonly fromKey: string | null } {
    const store = getStorage();
    if (!store || !Array.isArray(config.legacyKeys)) {
      return Object.freeze({ migrated: false, fromKey: null });
    }
    if (parseRaw(store.getItem(config.key)) !== null) {
      return Object.freeze({ migrated: false, fromKey: null });
    }
    for (const legacyKey of config.legacyKeys) {
      const legacy = parseRaw(store.getItem(legacyKey));
      if (legacy === null) continue;
      const res = write(legacy);
      if (res.ok) {
        return Object.freeze({ migrated: true, fromKey: legacyKey });
      }
    }
    return Object.freeze({ migrated: false, fromKey: null });
  }

  return Object.freeze({
    owner: config.owner,
    key: config.key,
    version: config.version,
    read,
    write,
    migrateLegacy,
  });
}

// ============================================================================
// Runde 4: Canonical IndexedDB Catalog & Unified Typed IDB Store Adapter (v2)
// ============================================================================

export type IdbCategory =
  | 'active-core'
  | 'forge-and-material'
  | 'spool-or-long-pcm'
  | 'historical-melodic-layer';

export interface IdbDatabaseDescriptor {
  readonly dbName: string;
  readonly category: IdbCategory;
  readonly version: number;
  readonly stores: readonly string[];
  readonly owner: string;
  readonly desktopSyncable: boolean;
  readonly retention: 'persistent' | 'ephemeral-spool' | 'legacy-read-only';
}

const IDB_CATEGORIES: readonly IdbCategory[] = [
  'active-core',
  'forge-and-material',
  'spool-or-long-pcm',
  'historical-melodic-layer',
];
const IDB_RETENTIONS = ['persistent', 'ephemeral-spool', 'legacy-read-only'] as const;

type CatalogRow = readonly [
  dbName: string,
  catIdx: 0 | 1 | 2 | 3,
  stores: readonly string[],
  owner: string,
  desktopSyncable: 0 | 1,
  retIdx: 0 | 1 | 2,
  version?: number, // default 1
];

// Checked against the source by tests/ts_audit_hardening.test.cjs: version and stores against the real open/createObjectStore
// calls (tools/idb_inventory.cjs), desktopSyncable against the package station's categories and the desktop library sync.
// Retention 2 ('legacy-read-only'): the two melodic XMEM pilots; nothing in the shipped app sets the flag that enables them.
const IDB_CATALOG_ROWS: readonly CatalogRow[] = [
  ['xensonar-drum-config-library', 0, ['drumConfigs'], 'drum-library', 1, 0],
  ['xensonar-melodic-compact-v1', 0, ['projects', 'instruments', 'working', 'control'], 'melodic-compact', 1, 0],
  ['xensonar-melodic-metadata-m6', 0, ['entries', 'control'], 'melodic-mirror', 0, 0],
  ['xensonar-melodic-samples', 0, ['samples'], 'melodic-samples', 1, 0, 3],
  ['xensonar-meta-archive-m9', 0, ['control', 'recordsA', 'recordsB', 'catalogA', 'catalogB'], 'meta-archive', 0, 0],
  ['xensonar-multitrack-v1', 0, ['projects'], 'multitrack', 1, 0],
  ['xensonar-scale-archive-v1', 0, ['archives'], 'scale-archive', 0, 0],
  ['xensonar-thunder-hold-pattern-plans-v1', 0, ['plans'], 'live-hold-plans', 1, 0],
  ['xensonar-thunder-hold-patterns-v1', 0, ['patterns'], 'live-hold-patterns', 1, 0],
  ['xensonar-xmem-root-follow-bank-v1', 0, ['head', 'configs'], 'rfl-bank', 1, 0],
  ['xensonar-canonical-forge-projects', 1, ['canonicalForgeProjects'], 'forge-workspaces', 1, 0],
  ['xensonar-dual-donor-material-f35636', 1, ['sessions'], 'forge-dual-donor', 1, 0],
  ['xensonar-material-graph-v1', 1, ['clips', 'links', 'recipes'], 'wave-material-graph', 0, 0],
  ['xensonar-material-library', 1, ['materials'], 'material-library', 1, 0],
  ['xensonar-spectral-forge-custom-stamps', 1, ['customStamps'], 'forge-stamps', 1, 0],
  ['xensonar-spectral-forge-experiment-state', 1, ['records'], 'forge-experiment-state', 1, 0],
  ['xensonar-spectral-forge-material-intake-v1', 1, ['records'], 'forge-material-intake', 1, 0],
  ['xensonar-spectral-forge-projects', 1, ['forgeProjects'], 'forge-projects', 1, 0],
  ['xensonar.fractalia.material-experiments', 1, ['states'], 'fractalia-experiments', 1, 0],
  ['xensonar-master-long-sessions-v1', 2, ['pcm', 'takes'], 'master-recorder', 1, 0],
  ['xensonar-mru01-flac-temp-v1', 2, ['chunks'], 'flac-spool', 0, 1],
  ['xensonar-package-station-v4-transport', 2, ['chunks', 'files'], 'package-transport', 0, 1],
  ['xensonar-xmem-melodic-repository-pilot-v1', 3, ['records', 'control'], 'melodic-legacy-pilot', 1, 2],
  ['xensonar-xmem-melodic-stage-v1', 3, ['projects', 'control'], 'melodic-legacy-stage', 1, 2],
];

export const XEN_IDB_CATALOG: readonly IdbDatabaseDescriptor[] = Object.freeze(
  IDB_CATALOG_ROWS.map(([dbName, catIdx, stores, owner, syncable, retIdx, version = 1]) =>
    Object.freeze({
      dbName,
      category: IDB_CATEGORIES[catIdx],
      version,
      stores: Object.freeze([...stores]),
      owner,
      desktopSyncable: syncable === 1,
      retention: IDB_RETENTIONS[retIdx],
    })
  )
);

const IDB_CATALOG_BY_NAME = new Map<string, IdbDatabaseDescriptor>(
  XEN_IDB_CATALOG.map((entry) => [entry.dbName, entry])
);

export function getIdbDescriptor(dbName: string): IdbDatabaseDescriptor | null {
  return IDB_CATALOG_BY_NAME.get(dbName) ?? null;
}

export function listIdbCatalogByCategory(category?: IdbCategory): readonly IdbDatabaseDescriptor[] {
  if (!category) return XEN_IDB_CATALOG;
  return XEN_IDB_CATALOG.filter((entry) => entry.category === category);
}

export interface IdbOpenOptionsLike {
  readonly idb?: IDBFactory | null;
  readonly onUpgrade?: (db: IDBDatabase, event?: unknown, tx?: unknown) => void;
  readonly onVersionChange?: (db: IDBDatabase) => void;
  readonly onClose?: (db: IDBDatabase, event?: unknown) => void;
  readonly onBlocked?: (event: unknown) => boolean | void;
  readonly unavailableMessage?: string;
  readonly openErrorMessage?: string;
  readonly blockedMessage?: string;
  readonly timeoutMs?: number;
}

export interface IdbDriverLike {
  open(dbName: string, version?: number, options?: IdbOpenOptionsLike): Promise<IDBDatabase>;
  tx<R>(
    db: IDBDatabase,
    stores: string | readonly string[],
    mode: IDBTransactionMode,
    run: (tx: IDBTransaction, setResult: (value: R) => void, abortWith: (err: unknown) => void) => void,
    options?: { readonly errorMessage?: string; readonly abortMessage?: string }
  ): Promise<R>;
}

export interface IdbStoreConfig<T> {
  readonly owner: string;
  readonly dbName: string;
  readonly storeName: string;
  readonly version?: number;
  readonly keyPath?: string | null;
  readonly keepOpen?: boolean;
  readonly timeoutMs?: number;
  readonly openErrorMessage?: string;
  readonly blockedMessage?: string;
  readonly driver?: IdbDriverLike | null;
  readonly idbFactory?: IDBFactory | null;
  readonly onUpgrade?: (db: IDBDatabase, event?: unknown, tx?: unknown) => void;
  readonly encode?: (value: T) => unknown;
  readonly decode?: (raw: unknown) => T | null;
  readonly desktopSyncEvent?: string | null;
  readonly onError?: (err: ClassifiedStorageError, op: string) => void;
}

export interface IdbSafeResult<R> {
  readonly ok: boolean;
  readonly value: R | null;
  readonly error: ClassifiedStorageError | null;
}

export interface IdbStoreHealth {
  readonly owner: string;
  readonly dbName: string;
  readonly storeName: string;
  readonly version: number;
  readonly category: IdbCategory | 'unregistered';
  readonly desktopSyncable: boolean;
  readonly isOpen: boolean;
  readonly writesCommitted: number;
  readonly lastError: ClassifiedStorageError | null;
}

export interface VersionedIdbStore<T> {
  readonly owner: string;
  readonly dbName: string;
  readonly storeName: string;
  readonly version: number;
  open(): Promise<IDBDatabase>;
  close(): void;
  get(key: IDBValidKey): Promise<T | null>;
  put(key: IDBValidKey | null, value: T): Promise<void>;
  delete(key: IDBValidKey): Promise<void>;
  getAll(): Promise<T[]>;
  listKeys(): Promise<IDBValidKey[]>;
  readSafe(key: IDBValidKey): Promise<IdbSafeResult<T>>;
  writeSafe(key: IDBValidKey | null, value: T): Promise<IdbSafeResult<boolean>>;
  runTx<R>(
    mode: IDBTransactionMode,
    work: (store: IDBObjectStore, setResult: (value: R) => void, abortWith: (err: unknown) => void, tx: IDBTransaction) => void
  ): Promise<R>;
  health(): IdbStoreHealth;
}

function resolveDefaultIdbDriver(): IdbDriverLike | null {
  const g = typeof globalThis !== 'undefined' ? (globalThis as unknown as { __XenIDB?: IdbDriverLike }) : null;
  return g?.__XenIDB && typeof g.__XenIDB.open === 'function' && typeof g.__XenIDB.tx === 'function'
    ? g.__XenIDB
    : null;
}

function emitDesktopSyncNotification(eventName: string | null | undefined, detail: Record<string, unknown>): void {
  if (!eventName) return;
  try {
    if (typeof globalThis !== 'undefined' && typeof (globalThis as { dispatchEvent?: unknown }).dispatchEvent === 'function') {
      const CustomEvt = (globalThis as { CustomEvent?: typeof CustomEvent }).CustomEvent;
      if (typeof CustomEvt === 'function') {
        (globalThis as unknown as EventTarget).dispatchEvent(new CustomEvt(eventName, { detail }));
      }
    }
  } catch {}
}

export function createIdbStore<T>(config: IdbStoreConfig<T>): VersionedIdbStore<T> {
  const catalogEntry = getIdbDescriptor(config.dbName);
  const version =
    typeof config.version === 'number' && Number.isFinite(config.version) && config.version >= 1
      ? Math.floor(config.version)
      : (catalogEntry?.version ?? 1);
  const keepOpen = config.keepOpen !== false;

  let cachedOpen: Promise<IDBDatabase> | null = null;
  // Identifies the connection that cachedOpen/openDb belong to; events of an older connection must not reset a newer one.
  let connection: object | null = null;
  let openDb: IDBDatabase | null = null;
  let writesCommitted = 0;
  let lastError: ClassifiedStorageError | null = null;

  const recordError = (err: unknown, op: string): ClassifiedStorageError => {
    const classified = classifyStorageError(err);
    lastError = classified;
    if (typeof config.onError === 'function') {
      try {
        config.onError(classified, op);
      } catch {}
    }
    return classified;
  };

  const getDriver = (): IdbDriverLike => {
    const drv = config.driver !== undefined ? config.driver : resolveDefaultIdbDriver();
    if (!drv) {
      throw new Error(`IndexedDB driver unavailable for ${config.dbName}.`);
    }
    return drv;
  };

  const ensureStoreOnUpgrade = (db: IDBDatabase, event?: unknown, tx?: unknown): void => {
    if (typeof config.onUpgrade === 'function') {
      config.onUpgrade(db, event, tx);
      return;
    }
    if (!db.objectStoreNames.contains(config.storeName)) {
      if (config.keyPath) {
        db.createObjectStore(config.storeName, { keyPath: config.keyPath });
      } else {
        db.createObjectStore(config.storeName);
      }
    }
  };

  function close(): void {
    const db = openDb;
    connection = null;
    cachedOpen = null;
    openDb = null;
    if (db) {
      try {
        db.close();
      } catch {}
    }
  }

  function open(): Promise<IDBDatabase> {
    if (keepOpen && cachedOpen) return cachedOpen;
    let drv: IdbDriverLike;
    try {
      drv = getDriver();
    } catch (err) {
      recordError(err, 'open');
      return Promise.reject(err);
    }
    const idbFactory =
      config.idbFactory !== undefined
        ? config.idbFactory
        : typeof globalThis !== 'undefined' && 'indexedDB' in globalThis
          ? ((globalThis as unknown as { indexedDB?: IDBFactory }).indexedDB ?? null)
          : null;

    const self = {};
    if (keepOpen) connection = self;
    const reset = (): void => {
      if (connection !== self) return;
      connection = null;
      cachedOpen = null;
      openDb = null;
    };

    const promise = drv
      .open(config.dbName, version, {
        idb: idbFactory,
        onUpgrade: ensureStoreOnUpgrade,
        onVersionChange: reset,
        onClose: reset,
        openErrorMessage: config.openErrorMessage ?? `Storage unavailable (${config.owner}).`,
        blockedMessage: config.blockedMessage ?? `Storage upgrade blocked by another tab (${config.owner}).`,
        timeoutMs: config.timeoutMs ?? 0,
      })
      .then((db) => {
        if (!keepOpen) return db;
        if (connection !== self) {
          // close() was called while this connection was opening: release it and tell the waiting call.
          db.close();
          throw new Error(`Open aborted by close (${config.owner}).`); // classified as 'abort'
        }
        openDb = db;
        return db;
      })
      .catch((err) => {
        reset();
        recordError(err, 'open');
        throw err;
      });

    if (keepOpen) {
      cachedOpen = promise;
    }
    return promise;
  }

  async function runTx<R>(
    mode: IDBTransactionMode,
    work: (store: IDBObjectStore, setResult: (value: R) => void, abortWith: (err: unknown) => void, tx: IDBTransaction) => void
  ): Promise<R> {
    const drv = getDriver();
    const db = await open();
    try {
      const out = await drv.tx<R>(
        db,
        config.storeName,
        mode,
        (tx, setResult, abortWith) => {
          const store = tx.objectStore(config.storeName);
          work(store, setResult, abortWith, tx);
        },
        {
          errorMessage: `Storage transaction failed (${config.owner}).`,
          abortMessage: `Storage transaction aborted (${config.owner}).`,
        }
      );
      if (mode === 'readwrite') {
        writesCommitted += 1;
        emitDesktopSyncNotification(config.desktopSyncEvent, {
          owner: config.owner,
          dbName: config.dbName,
          storeName: config.storeName,
        });
      }
      return out;
    } catch (err) {
      recordError(err, mode);
      throw err;
    } finally {
      if (!keepOpen) {
        try {
          db.close();
        } catch {}
      }
    }
  }

  const decodeValue = (raw: unknown): T | null => {
    if (raw === undefined || raw === null) return null;
    if (typeof config.decode === 'function') {
      return config.decode(raw);
    }
    return raw as T;
  };

  async function get(key: IDBValidKey): Promise<T | null> {
    const raw = await runTx<unknown>('readonly', (store, setResult, abortWith) => {
      const req = store.get(key);
      req.onsuccess = () => setResult(req.result);
      req.onerror = () => abortWith(req.error || new Error(`Failed reading key from ${config.storeName}`));
    });
    return decodeValue(raw);
  }

  async function put(key: IDBValidKey | null, value: T): Promise<void> {
    const payload = typeof config.encode === 'function' ? config.encode(value) : value;
    await runTx<void>('readwrite', (store, _setResult, abortWith) => {
      const req = key === null || config.keyPath ? store.put(payload) : store.put(payload, key);
      req.onerror = () => abortWith(req.error || new Error(`Failed writing key to ${config.storeName}`));
    });
  }

  async function del(key: IDBValidKey): Promise<void> {
    await runTx<void>('readwrite', (store, _setResult, abortWith) => {
      const req = store.delete(key);
      req.onerror = () => abortWith(req.error || new Error(`Failed deleting key from ${config.storeName}`));
    });
  }

  async function getAll(): Promise<T[]> {
    const rows = await runTx<unknown[]>('readonly', (store, setResult, abortWith) => {
      const req = store.getAll();
      req.onsuccess = () => setResult(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => abortWith(req.error || new Error(`Failed listing ${config.storeName}`));
    });
    const out: T[] = [];
    for (const row of rows) {
      const decoded = decodeValue(row);
      if (decoded !== null) out.push(decoded);
    }
    return out;
  }

  async function listKeys(): Promise<IDBValidKey[]> {
    return runTx<IDBValidKey[]>('readonly', (store, setResult, abortWith) => {
      const req = store.getAllKeys();
      req.onsuccess = () => setResult(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => abortWith(req.error || new Error(`Failed listing keys in ${config.storeName}`));
    });
  }

  async function readSafe(key: IDBValidKey): Promise<IdbSafeResult<T>> {
    try {
      const value = await get(key);
      return Object.freeze({ ok: true, value, error: null });
    } catch (err) {
      return Object.freeze({ ok: false, value: null, error: classifyStorageError(err) });
    }
  }

  async function writeSafe(key: IDBValidKey | null, value: T): Promise<IdbSafeResult<boolean>> {
    try {
      await put(key, value);
      return Object.freeze({ ok: true, value: true, error: null });
    } catch (err) {
      return Object.freeze({ ok: false, value: false, error: classifyStorageError(err) });
    }
  }

  function health(): IdbStoreHealth {
    return Object.freeze({
      owner: config.owner,
      dbName: config.dbName,
      storeName: config.storeName,
      version,
      category: catalogEntry?.category ?? 'unregistered',
      desktopSyncable: catalogEntry?.desktopSyncable ?? false,
      isOpen: openDb !== null,
      writesCommitted,
      lastError,
    });
  }

  return Object.freeze({
    owner: config.owner,
    dbName: config.dbName,
    storeName: config.storeName,
    version,
    open,
    close,
    get,
    put,
    delete: del,
    getAll,
    listKeys,
    readSafe,
    writeSafe,
    runTx,
    health,
  });
}
