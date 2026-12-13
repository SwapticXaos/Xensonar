/* A04: Versioned storage facade for a single owned localStorage key family.
   Guarantees:
   - Explicit owner, schema version, and validator;
   - Read-back verification before committing a migration or write;
   - Clean rollback to the previous valid payload on QuotaExceededError or write failure;
   - Never deletes or mutates unknown keys in storage.
   Built by tools/ts_module.cjs into __XenTs_versionedStore. Zone: KALT. */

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
}

export interface VersionedStore<T> {
  readonly owner: string;
  readonly key: string;
  readonly version: number;
  read(): T;
  write(value: T): VersionedStoreWriteResult<T>;
  migrateLegacy(): { readonly migrated: boolean; readonly fromKey: string | null };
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
    const current = parseRaw(store.getItem(config.key));
    if (current !== null) return current;
    if (Array.isArray(config.legacyKeys)) {
      for (const legacyKey of config.legacyKeys) {
        const legacy = parseRaw(store.getItem(legacyKey));
        if (legacy !== null) return legacy;
      }
    }
    return config.fallback();
  }

  function write(value: T): VersionedStoreWriteResult<T> {
    const store = getStorage();
    if (!store) {
      return Object.freeze({ ok: false, value, rolledBack: false, error: 'Storage unavailable' });
    }
    const previousRaw = store.getItem(config.key);
    const encoded = JSON.stringify(config.serialize(value));
    try {
      store.setItem(config.key, encoded);
      const readBack = parseRaw(store.getItem(config.key));
      if (readBack === null) {
        throw new Error('Read-back verification failed');
      }
      return Object.freeze({ ok: true, value: readBack, rolledBack: false, error: null });
    } catch (err) {
      let rolledBack = false;
      try {
        if (previousRaw !== null) {
          store.setItem(config.key, previousRaw);
          rolledBack = true;
        }
      } catch {}
      const msg = err instanceof Error ? err.message : String(err);
      return Object.freeze({ ok: false, value: read(), rolledBack, error: msg });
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
