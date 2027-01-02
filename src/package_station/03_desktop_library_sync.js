/* XenSonar Desktop Library Sync (Wave 2)
 * Mirrors Auge-catalogued user content into a visible local folder (~/XenSonar) on Desktop,
 * supporting two-way external cleanup while XenSonar is closed.
 * Completely inert no-op in browser builds (zero storage, listener, or timer activity at boot).
 */
const __XenDesktopLibrarySync = (() => {
  /** @typedef {import('../ts/runtime/packageStation').CatalogueRow} CatalogueRow */
  /** @typedef {import('../ts/runtime/desktopLibrary').DesktopLibraryApi} DesktopLibraryApi */
  /** @typedef {import('../ts/runtime/desktopLibrary').LibraryItemMeta} LibraryItemMeta */
  /** @typedef {import('../ts/runtime/desktopLibrary').LibrarySyncState} LibrarySyncState */

  const /** @type {() => DesktopLibraryApi | null | undefined} */ libApi = () => (typeof globalThis !== 'undefined' ? globalThis.__XenDesktop?.library : null);
  const isAvailable = () => Boolean(libApi() && typeof /** @type {DesktopLibraryApi} */ (libApi()).planSync === 'function');

  const inert = Object.freeze({
    available: false,
    snapshot: () => null,
    subscribe: () => () => {},
    refreshInfo: async () => null,
    syncNow: async () => null,
    openFolder: async () => false,
    chooseFolder: async () => null,
    relPathForRow: () => null,
    rowItemKey: () => null
  });

  if (!isAvailable()) return inert;

  const INTERNAL_CATS = new Set(['recovery', 'unusedAssets', 'sampleMirror', 'sessionMirror', 'otherDatabases']);
  const LONG_MASTER_DB = 'xensonar-master-long-sessions-v1';
  const SYNC_EVENTS = [
    'xensonar:material-registered',
    'xensonar:material-updated',
    'xensonar:material-deleted',
    'xensonar:long-archives-changed',
    'xensonar:melodic-project-library-changed',
    'xensonar:nodal-library-changed',
    'xensonar:entrophon-library-changed',
    'xensonar:donor-library-changed',
    'xensonar:library-sync-requested'
  ];

  const /** @type {Set<(state: LibrarySyncState) => void>} */ listeners = new Set();
  let /** @type {LibrarySyncState} */ state = {
    available: true,
    syncing: false,
    info: null,
    lastResult: null,
    error: null,
    itemPaths: {}
  };
  let /** @type {Promise<import('../ts/runtime/desktopLibrary').LibrarySyncSummary | null> | null} */ inflight = null;
  let queuedSync = false;
  let /** @type {ReturnType<typeof setTimeout> | null} */ debounceTimer = null;

  function emit() {
    const snap = snapshot();
    for (const fn of [...listeners]) {
      try { fn(snap); } catch {}
    }
  }

  /** @returns {LibrarySyncState} */
  function snapshot() {
    return {
      available: true,
      syncing: state.syncing,
      info: state.info,
      lastResult: state.lastResult,
      error: state.error,
      itemPaths: state.itemPaths
    };
  }

  /** @param {(state: LibrarySyncState) => void} fn @returns {() => void} */
  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }

  /** Name of a line of the inventory in the folder; null for what is never written. @param {CatalogueRow | null | undefined} row @returns {string | null} */
  function rowItemKey(row) {
    if (!row) return null;
    if (row.source === 'database') {
      return 'db:' + String(row.db || '') + ':' + String(row.store || '') + ':' + String(row.key ?? '');
    }
    if (row.source === 'local') {
      return 'local:' + String(row.key || '') + ':' + String(row.itemId || row.id || '');
    }
    return null;
  }

  /** @param {CatalogueRow} row */
  function relPathForRow(row) {
    const k = rowItemKey(row);
    return k && state.itemPaths && typeof state.itemPaths[k] === 'string' ? state.itemPaths[k] : null;
  }

  /** @param {CatalogueRow | null | undefined} row */
  function isSyncableRow(row) {
    if (!row || row.source === 'runtime' || row.source === 'session') return false;
    if (INTERNAL_CATS.has(row.category)) return false;
    if (row.source === 'database' && row.db === LONG_MASTER_DB && row.store === 'pcm') return false;
    if (row.source === 'database' && row.db === LONG_MASTER_DB && row.recording?.stem) return false;
    return Boolean(rowItemKey(row));
  }

  /** What is compared to find out whether an entry has to be written again; the content itself is not read. @param {CatalogueRow} row */
  function fingerprintOf(row) {
    return [
      String(row.category || ''),
      String(row.name || ''),
      String(row.bytes ?? ''),
      String(row.revision ?? ''),
      String(row.parts ?? ''),
      row.managed ? 'm1' : 'm0'
    ].join('|');
  }

  function yieldTick() {
    return new Promise(resolve => setTimeout(resolve, 0));
  }

  /** Sounds inside the value become a note about their size. @param {unknown} value */
  function safeJsonStringify(value) {
    return JSON.stringify(value, (_k, v) => {
      if (v instanceof Blob) return { __binaryRef: true, kind: 'blob', type: v.type || '', bytes: v.size };
      if (v instanceof ArrayBuffer) return { __binaryRef: true, kind: 'buffer', bytes: v.byteLength };
      if (ArrayBuffer.isView(v)) return { __binaryRef: true, kind: v.constructor?.name || 'typedarray', bytes: v.byteLength };
      return v;
    }, 2);
  }

  /** @param {string | undefined} mime @param {string | undefined} name @param {string} fallback */
  function extFromNameOrMime(mime, name, fallback) {
    const m = String(mime || '').toLowerCase().split(';')[0].trim();
    if (m === 'audio/wav' || m === 'audio/wave' || m === 'audio/x-wav') return 'wav';
    if (m === 'audio/flac' || m === 'audio/x-flac') return 'flac';
    if (m === 'audio/ogg' || m === 'application/ogg') return 'ogg';
    if (m === 'audio/mpeg' || m === 'audio/mp3') return 'mp3';
    if (m === 'audio/webm') return 'webm';
    if (m === 'audio/mp4' || m === 'audio/aac' || m === 'audio/m4a' || m === 'audio/x-m4a') return 'm4a';
    if (m === 'audio/aiff' || m === 'audio/x-aiff') return 'aiff';
    const rawName = String(name || '');
    const dot = rawName.lastIndexOf('.');
    if (dot > 0 && dot < rawName.length - 1) {
      const ext = rawName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '');
      if (ext && ext.length <= 6 && ['wav', 'flac', 'ogg', 'mp3', 'webm', 'm4a', 'aac', 'aiff', 'aif', 'json'].includes(ext)) {
        return ext;
      }
    }
    return fallback;
  }

  /** @param {string} dbName @param {string} storeName @param {IDBValidKey} key @returns {Promise<any>} undefined = not there any more */
  async function readDatabaseValue(dbName, storeName, key) {
    if (typeof indexedDB === 'undefined') return undefined;
    const db = await globalThis.__XenIDB.open(dbName, undefined, {
      idb: indexedDB,
      openErrorMessage: 'Cannot open ' + dbName,
    });
    try {
      if (!db.objectStoreNames.contains(storeName)) return undefined;
      return await globalThis.__XenIDB.tx(db, storeName, 'readonly', (tx, set, abort) => {
        const g = tx.objectStore(storeName).get(key);
        g.onsuccess = () => set(g.result);
        g.onerror = () => abort(g.error || Error('Cannot read ' + dbName + '/' + storeName));
      });
    } finally {
      try { db.close(); } catch {}
    }
  }

  /** The item a line stands for, taken out of its library. @param {import('../ts/runtime/packageStation').KeyCatalogueRow} row @returns {any} */
  function readLocalValue(row) {
    try {
      const raw = globalThis.localStorage?.getItem(row.key);
      if (raw == null) return undefined;
      let parsed;
      try { parsed = JSON.parse(raw); } catch { return raw; }
      if (row.itemId && Array.isArray(parsed)) {
        const found = parsed.find(x => x && typeof x === 'object' && x.id === row.itemId);
        if (found !== undefined) return found;
      }
      if (row.itemId && parsed && typeof parsed === 'object') {
        for (const field of ['entries', 'projects', 'presets', 'patterns', 'items', 'clips', 'sessions']) {
          const c = parsed[field];
          if (Array.isArray(c)) {
            const found = c.find(x => x && typeof x === 'object' && x.id === row.itemId);
            if (found !== undefined) return found;
          } else if (c && typeof c === 'object' && Object.hasOwn(c, row.itemId)) {
            return c[row.itemId];
          }
        }
      }
      return parsed;
    } catch {
      return undefined;
    }
  }

  /** Writes a long recording as a WAV file, block by block. All or nothing: a refused block or a missing part throws, and the file
   * that was there before stays. @param {DesktopLibraryApi} api @param {import('../ts/runtime/packageStation').DatabaseCatalogueRow} row @param {LibraryItemMeta} meta */
  async function streamMasterRecording(api, row, meta) {
    const metaRec = await readDatabaseValue(LONG_MASTER_DB, 'takes', row.itemId || row.key);
    const frames = Number(metaRec?.frames) || 0;
    const sampleRate = Number(metaRec?.sampleRate) || 48000;
    const parts = Number(metaRec?.parts ?? row.parts) || 0;
    if (!frames || !parts || typeof globalThis.__XenWav?.float32StereoHeader !== 'function') {
      return null;
    }
    const hdr = globalThis.__XenWav.float32StereoHeader(frames, sampleRate);
    const hdrBytes = hdr instanceof Uint8Array ? hdr : new Uint8Array(hdr.buffer || hdr);
    const begin = await api.writeChunk('begin', { item: { ...meta, ext: 'wav' } });
    if (!begin?.ok || !begin.streamId) return null;
    const streamId = begin.streamId;
    const append = async (/** @type {Uint8Array} */ chunk) => {
      const answer = await api.writeChunk('chunk', { streamId, chunk });
      if (!answer?.ok) throw Error('Cannot write the recording: ' + (answer?.error || 'no answer from the desktop app'));
    };
    try {
      await append(hdrBytes);
      for (let i = 0; i < parts; i++) {
        const partKey = String(row.itemId || row.key) + '-' + String(i).padStart(7, '0');
        const chunkVal = await readDatabaseValue(LONG_MASTER_DB, 'pcm', partKey);
        let /** @type {Uint8Array} */ bytes;
        if (chunkVal instanceof Blob) bytes = new Uint8Array(await chunkVal.arrayBuffer());
        else if (chunkVal instanceof ArrayBuffer) bytes = new Uint8Array(chunkVal);
        else if (ArrayBuffer.isView(chunkVal)) bytes = new Uint8Array(chunkVal.buffer, chunkVal.byteOffset, chunkVal.byteLength);
        else throw Error('Long-session recording is incomplete or corrupt.');
        await append(bytes);
        await yieldTick();
      }
      const committed = await api.writeChunk('commit', { streamId });
      return committed?.ok ? committed : null;
    } catch (err) {
      await api.writeChunk('abort', { streamId }).catch(() => {});
      throw err;
    }
  }

  async function refreshInfo() {
    const api = libApi();
    if (!api) return null;
    try {
      const info = await api.info();
      if (info) {
        state = { ...state, info, itemPaths: info.itemPaths || state.itemPaths };
        emit();
      }
      return info;
    } catch (err) {
      state = { ...state, error: String(err?.message || err) };
      emit();
      return null;
    }
  }

  async function openFolder(relPath = '') {
    const api = libApi();
    if (!api) return false;
    return Boolean(await api.openFolder(String(relPath || '')));
  }

  async function chooseFolder() {
    const api = libApi();
    if (!api) return null;
    const next = await api.chooseFolder();
    if (!next) return null;
    state = { ...state, info: next, itemPaths: next.itemPaths || {} };
    emit();
    await syncNow({ reason: 'folder-changed', reconcileExternal: false });
    return state.info;
  }

  async function runSync({ reason = 'auto', reconcileExternal = true } = {}) {
    if (globalThis.__xenDesktopSelfTest) return null;
    const api = libApi();
    if (!api) return null;
    if (typeof globalThis.__xenPackageStation4 !== 'function' || typeof globalThis.__XenPackageSelection41 === 'undefined') {
      return null;
    }

    state = { ...state, syncing: true, error: null };
    emit();

    const summary = {
      reason,
      written: 0,
      skipped: 0,
      removed: 0,
      externalRemoved: 0,
      externalRestored: 0,
      rootMissing: false,
      externalAudioFiles: 0,
      errors: 0
    };

    try {
      const station = globalThis.__xenPackageStation4();
      if (typeof globalThis.__xenFlushWorkspace4 === 'function' && typeof globalThis.__xenCaptureWorkspace4 === 'function') {
        station.configure({
          trace: globalThis.__XenPackageExportTraceP315,
          flush: globalThis.__xenFlushWorkspace4,
          capture: globalThis.__xenCaptureWorkspace4
        });
      }
      const allRows = await station.catalogue(globalThis.__XenPackageSelection41.all());
      let liveRows = (Array.isArray(allRows) ? allRows : []).filter(isSyncableRow);

      const plan = await api.planSync();
      if (!plan?.ok) throw Error(plan?.error || 'Desktop library sync plan failed.');

      const manifestItems = plan.manifestItems && typeof plan.manifestItems === 'object' ? plan.manifestItems : {};
      summary.rootMissing = Boolean(plan.rootMissing);
      summary.externalAudioFiles = Number(plan.externalAudioFiles) || 0;

      const forceRewrite = new Set(Array.isArray(plan.needRestore) ? plan.needRestore : []);
      const keysToRemove = new Set();

      if (reconcileExternal && !plan.rootMissing && Array.isArray(plan.externallyDeleted) && plan.externallyDeleted.length) {
        const /** @type {Map<string | null, CatalogueRow>} */ byKey = new Map(liveRows.map(r => [rowItemKey(r), r]));
        const ownerActions = globalThis.__XenArchiveOwnerActions;
        const removedKeys = new Set();
        for (const itemKey of plan.externallyDeleted) {
          const row = byKey.get(itemKey);
          if (!row) {
            keysToRemove.add(itemKey);
            continue;
          }
          const activeRec = row.owner === 'recording' && typeof globalThis.__xenLongMasterPCM?.isRecording === 'function' && globalThis.__xenLongMasterPCM.isRecording(row.itemId);
          if (row.managed && !activeRec && ownerActions && typeof ownerActions.remove === 'function') {
            try {
              const ok = await ownerActions.remove(row, () => Promise.resolve(true));
              if (ok) {
                summary.externalRemoved++;
                removedKeys.add(itemKey);
                keysToRemove.add(itemKey);
              } else {
                keysToRemove.add(itemKey);
              }
            } catch {
              // Referenced by a session or Multitrack clip: keep in app and restore to disk.
              summary.externalRestored++;
              forceRewrite.add(itemKey);
            }
          } else {
            forceRewrite.add(itemKey);
          }
        }
        if (removedKeys.size) {
          liveRows = liveRows.filter(r => !removedKeys.has(rowItemKey(r)));
        }
      }

      const liveKeySet = new Set();
      for (const row of liveRows) {
        const itemKey = rowItemKey(row);
        if (!itemKey) continue;
        liveKeySet.add(itemKey);
        const fingerprint = fingerprintOf(row);
        const prev = manifestItems[itemKey];
        const staleFolderSwitch = reason === 'folder-changed' && Boolean(plan.rootMissing);
        if (!staleFolderSwitch && prev && prev.fingerprint === fingerprint && !forceRewrite.has(itemKey)) {
          summary.skipped++;
          continue;
        }
        const meta = {
          itemKey,
          category: row.category,
          name: row.name,
          fingerprint,
          managed: Boolean(row.managed),
          owner: row.owner || null
        };
        try {
          if (row.owner === 'recording' && !row.recording?.fragment && !row.recording?.stem) {
            const activeRec = typeof globalThis.__xenLongMasterPCM?.isRecording === 'function' && globalThis.__xenLongMasterPCM.isRecording(row.itemId);
            if (activeRec) { summary.skipped++; continue; }
            const streamed = await streamMasterRecording(api, row, meta);
            if (streamed) summary.written++;
            else summary.skipped++;
          } else if (row.source === 'database' && row.previewable) {
            const blob = await station.catalogueAudio(row);
            const ext = extFromNameOrMime(blob?.type, row.name, 'wav');
            const bytes = new Uint8Array(await blob.arrayBuffer());
            const wr = await api.writeItem({ ...meta, ext }, bytes);
            if (wr?.written) summary.written++;
            else summary.skipped++;
          } else {
            const val = row.source === 'database'
              ? await readDatabaseValue(row.db, row.store, row.key)
              : readLocalValue(row);
            if (val === undefined) { summary.skipped++; continue; }
            const jsonText = safeJsonStringify(val);
            const wr = await api.writeItem({ ...meta, ext: 'json' }, jsonText);
            if (wr?.written) summary.written++;
            else summary.skipped++;
          }
        } catch {
          summary.errors++;
        }
        await yieldTick();
      }

      for (const existingKey of Object.keys(manifestItems)) {
        if (!liveKeySet.has(existingKey)) keysToRemove.add(existingKey);
      }
      if (keysToRemove.size) {
        const rm = await api.removeItems([...keysToRemove]);
        summary.removed = Array.isArray(rm?.removed) ? rm.removed.length : keysToRemove.size;
      }

      const info = await api.commitSync();
      state = {
        ...state,
        syncing: false,
        info: info && info.ok !== false ? info : state.info,
        itemPaths: info?.itemPaths || state.itemPaths,
        lastResult: summary,
        error: null
      };
      emit();
      return summary;
    } catch (err) {
      state = { ...state, syncing: false, error: String(err?.message || err), lastResult: summary };
      emit();
      return summary;
    }
  }

  /** @param {{ reason?: string, reconcileExternal?: boolean }} [opts] `reconcileExternal`: deleted files may delete entries of the app. */
  function syncNow(opts) {
    if (inflight) {
      queuedSync = true;
      return inflight;
    }
    inflight = runSync(opts).finally(() => {
      inflight = null;
      if (queuedSync) {
        queuedSync = false;
        scheduleSync(800, 'queued');
      }
    });
    return inflight;
  }

  function isAudioBusy() {
    if ((globalThis.__xenNativeAudioPressure || 0) > 0.15) return true;
    if (globalThis.__XenVisualClock?.isBusy?.()) return true;
    return false;
  }

  function scheduleSync(delayMs = 2000, reason = 'auto') {
    if (globalThis.__xenDesktopSelfTest) return;
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      if (isAudioBusy()) {
        scheduleSync(2500, reason);
        return;
      }
      void syncNow({ reason, reconcileExternal: reason === 'boot' });
    }, delayMs);
  }

  if (typeof window !== 'undefined' && !globalThis.__xenDesktopSelfTest) {
    for (const evName of SYNC_EVENTS) {
      window.addEventListener(evName, () => scheduleSync(2000, evName));
    }
    const startInitial = () => {
      const ready = globalThis.__XenBoot?.whenReady;
      if (ready && typeof ready.then === 'function') {
        ready.then(() => scheduleSync(3000, 'boot'), () => scheduleSync(3000, 'boot'));
      } else {
        scheduleSync(3000, 'boot');
      }
    };
    if (typeof document !== 'undefined' && document.readyState === 'complete') startInitial();
    else window.addEventListener('load', startInitial, { once: true });
  }

  return Object.freeze({
    available: true,
    snapshot,
    subscribe,
    refreshInfo,
    syncNow,
    openFolder,
    chooseFolder,
    relPathForRow,
    rowItemKey
  });
})();

globalThis.__XenDesktopLibrarySync = __XenDesktopLibrarySync;
