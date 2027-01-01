'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [String(k), String(v)]));
  return {
    get length() { return map.size; },
    key(i) { return Array.from(map.keys())[i] ?? null; },
    getItem(k) { return map.has(String(k)) ? map.get(String(k)) : null; },
    setItem(k, v) { map.set(String(k), String(v)); },
    removeItem(k) { map.delete(String(k)); },
    clear() { map.clear(); },
    _dump() { return Object.fromEntries(map.entries()); },
  };
}

function keyOrder(a, b) {
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  const sa = JSON.stringify(a);
  const sb = JSON.stringify(b);
  return sa < sb ? -1 : sa > sb ? 1 : 0;
}

class FakeIDBKeyRange {
  constructor(lower, upper, lowerOpen = false, upperOpen = false) {
    this.lower = lower;
    this.upper = upper;
    this.lowerOpen = lowerOpen;
    this.upperOpen = upperOpen;
  }
  static lowerBound(lower, open = false) { return new FakeIDBKeyRange(lower, undefined, open, false); }
  static upperBound(upper, open = false) { return new FakeIDBKeyRange(undefined, upper, false, open); }
  static bound(lower, upper, lowerOpen = false, upperOpen = false) { return new FakeIDBKeyRange(lower, upper, lowerOpen, upperOpen); }
  static only(val) { return new FakeIDBKeyRange(val, val, false, false); }
  includes(key) {
    if (this.lower !== undefined) {
      const cmp = keyOrder(key, this.lower);
      if (this.lowerOpen ? cmp <= 0 : cmp < 0) return false;
    }
    if (this.upper !== undefined) {
      const cmp = keyOrder(key, this.upper);
      if (this.upperOpen ? cmp >= 0 : cmp > 0) return false;
    }
    return true;
  }
}

function extractKey(value, keyPath) {
  if (keyPath == null) return undefined;
  if (Array.isArray(keyPath)) return keyPath.map((p) => value[p]);
  return value[keyPath];
}

function createFakeIndexedDB() {
  const dbs = new Map();
  const openCalls = new Map();

  function makeReq(run, txObj) {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null };
    if (txObj) txObj._pending++;
    queueMicrotask(() => {
      try {
        req.result = run();
        req.onsuccess?.({ target: req });
      } catch (err) {
        req.error = err;
        req.onerror?.({ target: req });
        if (txObj) txObj._fail(err);
      } finally {
        if (txObj) txObj._doneOne();
      }
    });
    return req;
  }

  function makeStoreHandle(storeDef, txObj) {
    const sortedEntries = (range) => {
      const entries = Array.from(storeDef.data.values()).sort((a, b) => keyOrder(a.key, b.key));
      return range ? entries.filter((e) => range.includes(e.key)) : entries;
    };
    return {
      name: storeDef.name,
      keyPath: storeDef.keyPath,
      autoIncrement: storeDef.autoIncrement,
      indexNames: Array.from(storeDef.indexes.keys()),
      transaction: txObj,
      index(name) { return storeDef.indexes.get(name); },
      createIndex(name, keyPath, opts = {}) {
        storeDef.indexes.set(name, { name, keyPath, unique: !!opts.unique, multiEntry: !!opts.multiEntry });
      },
      get(key) {
        return makeReq(() => {
          const hit = storeDef.data.get(JSON.stringify(key));
          return hit ? hit.value : undefined;
        }, txObj);
      },
      getKey(key) {
        return makeReq(() => {
          const hit = storeDef.data.get(JSON.stringify(key));
          return hit ? hit.key : undefined;
        }, txObj);
      },
      getAll(range = null) {
        return makeReq(() => sortedEntries(range).map((e) => e.value), txObj);
      },
      getAllKeys(range = null) {
        return makeReq(() => sortedEntries(range).map((e) => e.key), txObj);
      },
      count(range = null) {
        return makeReq(() => sortedEntries(range).length, txObj);
      },
      put(value, explicitKey) {
        return makeReq(() => {
          const k = storeDef.keyPath == null ? explicitKey : extractKey(value, storeDef.keyPath);
          storeDef.data.set(JSON.stringify(k), { key: k, value });
          return k;
        }, txObj);
      },
      add(value, explicitKey) {
        return this.put(value, explicitKey);
      },
      delete(keyOrRange) {
        return makeReq(() => {
          if (keyOrRange instanceof FakeIDBKeyRange) {
            for (const [jk, entry] of Array.from(storeDef.data.entries())) {
              if (keyOrRange.includes(entry.key)) storeDef.data.delete(jk);
            }
          } else {
            storeDef.data.delete(JSON.stringify(keyOrRange));
          }
        }, txObj);
      },
      clear() {
        return makeReq(() => { storeDef.data.clear(); }, txObj);
      },
      openCursor(range = null) {
        const list = sortedEntries(range);
        let idx = 0;
        const req = { result: null, onsuccess: null, onerror: null };
        if (txObj) txObj._pending++;
        const emit = () => queueMicrotask(() => {
          if (idx >= list.length) {
            req.result = null;
            req.onsuccess?.({ target: req });
            if (txObj) txObj._doneOne();
          } else {
            const cur = list[idx++];
            let continued = false;
            req.result = {
              primaryKey: cur.key,
              key: cur.key,
              value: cur.value,
              continue() {
                continued = true;
                emit();
              },
            };
            req.onsuccess?.({ target: req });
            if (!continued && txObj) txObj._doneOne();
          }
        });
        emit();
        return req;
      },
      openKeyCursor(range = null) {
        return this.openCursor(range);
      },
    };
  }

  function makeDBHandle(def) {
    return {
      name: def.name,
      version: def.version,
      onversionchange: null,
      get objectStoreNames() {
        const names = Array.from(def.stores.keys());
        names.contains = (n) => def.stores.has(n);
        return names;
      },
      createObjectStore(name, opts = {}) {
        const s = {
          name,
          keyPath: opts.keyPath ?? null,
          autoIncrement: !!opts.autoIncrement,
          indexes: new Map(),
          data: new Map(),
        };
        def.stores.set(name, s);
        return makeStoreHandle(s, null);
      },
      transaction(storeNames, mode = 'readonly') {
        const names = Array.isArray(storeNames) ? storeNames : [storeNames];
        for (const n of names) {
          if (!def.stores.has(n)) throw new Error(`Object store not found: ${n}`);
        }
        let finished = false;
        let aborted = false;
        const txObj = {
          mode,
          error: null,
          oncomplete: null,
          onerror: null,
          onabort: null,
          _pending: 0,
          _fail(err) {
            if (finished) return;
            finished = true;
            txObj.error = err;
            txObj.onerror?.({ target: txObj });
          },
          _doneOne() {
            txObj._pending--;
            if (txObj._pending <= 0) {
              queueMicrotask(() => {
                if (!finished && !aborted && txObj._pending <= 0) {
                  finished = true;
                  txObj.oncomplete?.({ target: txObj });
                }
              });
            }
          },
          abort() {
            if (finished) return;
            aborted = true;
            finished = true;
            txObj.onabort?.({ target: txObj });
          },
          objectStore(name) {
            if (!names.includes(name)) throw new Error(`Store ${name} not in tx scope`);
            return makeStoreHandle(def.stores.get(name), txObj);
          },
        };
        queueMicrotask(() => {
          if (!finished && !aborted && txObj._pending === 0) {
            finished = true;
            txObj.oncomplete?.({ target: txObj });
          }
        });
        return txObj;
      },
      close() {},
    };
  }

  return {
    _dbs: dbs,
    _openCalls: openCalls,
    _resetOpenCalls() { openCalls.clear(); },
    open(name, version) {
      openCalls.set(name, (openCalls.get(name) || 0) + 1);
      const req = { result: null, error: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => {
        try {
          let def = dbs.get(name);
          const oldVersion = def ? def.version : 0;
          const targetVersion = version ?? (def ? def.version : 1);
          const isNew = !def;
          if (!def) {
            def = { name, version: targetVersion, stores: new Map() };
            dbs.set(name, def);
          }
          const handle = makeDBHandle(def);
          req.result = handle;
          let aborted = false;
          if (isNew || targetVersion > oldVersion) {
            def.version = targetVersion;
            handle.version = targetVersion;
            const upgradeTx = {
              abort() {
                aborted = true;
                if (isNew) dbs.delete(name);
              },
            };
            req.transaction = upgradeTx;
            req.onupgradeneeded?.({ target: req, oldVersion, newVersion: targetVersion });
          }
          if (aborted) {
            req.error = new Error('Upgrade aborted');
            req.onerror?.({ target: req });
            return;
          }
          req.onsuccess?.({ target: req });
        } catch (err) {
          req.error = err;
          req.onerror?.({ target: req });
        }
      });
      return req;
    },
    deleteDatabase(name) {
      const req = { result: undefined, error: null, onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => {
        dbs.delete(name);
        req.onsuccess?.({ target: req });
      });
      return req;
    },
    async databases() {
      return Array.from(dbs.values()).map((d) => ({ name: d.name, version: d.version }));
    },
    _seed(dbName, storeName, keyPath, entries) {
      let def = dbs.get(dbName);
      if (!def) {
        def = { name: dbName, version: 1, stores: new Map() };
        dbs.set(dbName, def);
      }
      let store = def.stores.get(storeName);
      if (!store) {
        store = { name: storeName, keyPath: keyPath ?? null, autoIncrement: false, indexes: new Map(), data: new Map() };
        def.stores.set(storeName, store);
      }
      for (const [k, v] of entries) {
        const actualKey = store.keyPath == null ? k : extractKey(v, store.keyPath);
        store.data.set(JSON.stringify(actualKey), { key: actualKey, value: v });
      }
    },
    _dumpStore(dbName, storeName) {
      const store = dbs.get(dbName)?.stores.get(storeName);
      if (!store) return [];
      return Array.from(store.data.values()).map((e) => [e.key, e.value]);
    },
  };
}

function makeSandbox(extra = {}) {
  const indexedDB = extra.indexedDB ?? createFakeIndexedDB();
  const localStorage = extra.localStorage ?? makeStorage();
  const sessionStorage = extra.sessionStorage ?? makeStorage();
  const listeners = new Map();
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    queueMicrotask,
    Promise,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    Int16Array,
    Int32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    TextEncoder,
    TextDecoder,
    Blob,
    File: globalThis.File,
    DOMException: globalThis.DOMException,
    structuredClone: globalThis.structuredClone,
    btoa: globalThis.btoa,
    atob: globalThis.atob,
    crypto: globalThis.crypto,
    indexedDB,
    IDBKeyRange: FakeIDBKeyRange,
    localStorage,
    sessionStorage,
    navigator: {},
    location: { href: 'http://localhost:3000/' },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent() { return true; },
    CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    ...extra,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  runSrc(ctx, 'src/audio/00_dsp_primitives.js');
  return ctx;
}

function runSrc(ctx, relPath) {
  const full = path.join(ROOT, relPath);
  const code = fs.readFileSync(full, 'utf8');
  vm.runInContext(code, ctx, { filename: relPath });
}

function loadModuleBundleEntry(ctx, relPath, requireFn = () => ({})) {
  const full = path.join(ROOT, relPath);
  const raw = fs.readFileSync(full, 'utf8').trim();
  const wrapped = `({ ${raw.replace(/,\s*$/, '')} })`;
  const map = vm.runInContext(wrapped, ctx, { filename: relPath });
  const fn = Object.values(map)[0];
  const mod = { exports: {} };
  fn(mod, mod.exports, requireFn);
  return mod.exports;
}

function makeMonoAsset(len = 4096, fileName = 'mono.wav') {
  const mono = new Float32Array(len);
  for (let i = 0; i < len; i++) mono[i] = Math.sin(i * 0.05) * 0.8;
  return {
    kind: 'audio',
    fileName,
    sampleRate: 48000,
    channelCount: 1,
    originalDuration: len / 48000,
    importStartSec: 0,
    importDurationSec: len / 48000,
    monoSamples: mono,
    leftSamples: mono.slice(),
    rightSamples: mono.slice(),
    midSamples: mono.slice(),
    sideSamples: new Float32Array(len),
    analysisCache: { heavy: new Float32Array(1024) },
  };
}

function makeStereoAsset(len = 4096, fileName = 'stereo.wav') {
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  const mono = new Float32Array(len);
  const side = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    left[i] = Math.sin(i * 0.03) * 0.7;
    right[i] = Math.cos(i * 0.07) * 0.5;
    const a = left[i];
    const b = right[i];
    mono[i] = a * 0.5 + b * 0.5;
    side[i] = (a - b) * 0.5;
  }
  return {
    kind: 'audio',
    fileName,
    sampleRate: 48000,
    channelCount: 2,
    originalDuration: len / 48000,
    importStartSec: 0,
    importDurationSec: len / 48000,
    monoSamples: mono,
    leftSamples: left,
    rightSamples: right,
    midSamples: mono.slice(),
    sideSamples: side,
    analysisCache: { heavy: new Float32Array(1024) },
  };
}

function countTypedBytes(obj) {
  let bytes = 0;
  for (const v of Object.values(obj)) {
    if (ArrayBuffer.isView(v)) bytes += v.byteLength;
  }
  return bytes;
}

test('__XenCompactPcmV1 losslessly compacts mono (80%) and stereo (60%) with fingerprint & samePCM parity', () => {
  const ctx = makeSandbox();
  runSrc(ctx, 'src/01_app_runtime.js');
  runSrc(ctx, 'src/contracts/03_package_transaction.js');

  const compactApi = vm.runInContext('__XenCompactPcmV1', ctx);
  const fingerprint = vm.runInContext('__f35612MaterialFingerprint', ctx);
  const txApi = vm.runInContext('__XenPackageTransactionsV1', ctx);

  // 1. Mono: 5 Float32Arrays -> 1 Float32Array (80% storage reduction)
  const monoFull = makeMonoAsset(4096);
  const monoBeforeBytes = countTypedBytes(monoFull);
  const monoCompact = compactApi.compactForStorage(monoFull);
  const monoAfterBytes = countTypedBytes(monoCompact);

  assert.equal(monoCompact.__xenCompactPcm, 'mono-v1');
  assert.equal(monoCompact.analysisCache, undefined);
  assert.equal(monoCompact.leftSamples, undefined);
  assert.equal(monoCompact.rightSamples, undefined);
  assert.equal(monoCompact.midSamples, undefined);
  assert.equal(monoCompact.sideSamples, undefined);
  assert.equal(monoAfterBytes, monoBeforeBytes / 5, 'Mono compaction must cut PCM bytes by 80%');

  // Fingerprint parity & samePCM parity between legacy full and compacted records
  assert.equal(fingerprint(monoFull), fingerprint(monoCompact));
  assert.equal(txApi.samePCM(monoFull, monoCompact), true);
  assert.equal(txApi.samePCM(monoCompact, monoFull), true);

  const monoHydrated = compactApi.hydrateFromStorage(monoCompact);
  assert.equal(monoHydrated.__xenCompactPcm, undefined);
  assert.strictEqual(monoHydrated.leftSamples, monoHydrated.monoSamples, 'Mono hydrate shares read-only buffer');
  assert.strictEqual(monoHydrated.rightSamples, monoHydrated.monoSamples);
  assert.strictEqual(monoHydrated.midSamples, monoHydrated.monoSamples);
  assert.equal(monoHydrated.sideSamples.length, 4096);
  for (let i = 0; i < 4096; i++) {
    assert.ok(Object.is(monoHydrated.monoSamples[i], monoFull.monoSamples[i]));
    assert.ok(Object.is(monoHydrated.sideSamples[i], 0));
  }

  // 2. Stereo: 5 Float32Arrays -> 2 Float32Arrays (60% storage reduction)
  const stereoFull = makeStereoAsset(4096);
  const stereoBeforeBytes = countTypedBytes(stereoFull);
  const stereoCompact = compactApi.compactForStorage(stereoFull);
  const stereoAfterBytes = countTypedBytes(stereoCompact);

  assert.equal(stereoCompact.__xenCompactPcm, 'stereo-lr-v1');
  assert.equal(stereoCompact.monoSamples, undefined);
  assert.equal(stereoCompact.midSamples, undefined);
  assert.equal(stereoCompact.sideSamples, undefined);
  assert.equal(stereoAfterBytes, (stereoBeforeBytes * 2) / 5, 'Stereo compaction must cut PCM bytes by 60%');

  assert.equal(fingerprint(stereoFull), fingerprint(stereoCompact));
  assert.equal(txApi.samePCM(stereoFull, stereoCompact), true);

  const stereoHydrated = compactApi.hydrateFromStorage(stereoCompact);
  assert.strictEqual(stereoHydrated.midSamples, stereoHydrated.monoSamples);
  for (let i = 0; i < 4096; i++) {
    assert.ok(Object.is(stereoHydrated.leftSamples[i], stereoFull.leftSamples[i]));
    assert.ok(Object.is(stereoHydrated.rightSamples[i], stereoFull.rightSamples[i]));
    assert.ok(Object.is(stereoHydrated.monoSamples[i], stereoFull.monoSamples[i]));
    assert.ok(Object.is(stereoHydrated.sideSamples[i], stereoFull.sideSamples[i]));
  }

  // 3. Non-derived custom mono/side channel must NOT be compacted (zero data loss)
  const custom = makeStereoAsset(256, 'custom.wav');
  custom.monoSamples[10] = 0.999; // differs from (L+R)/2
  const customCompact = compactApi.compactForStorage(custom);
  assert.equal(customCompact.__xenCompactPcm, undefined);
  assert.ok(customCompact.monoSamples instanceof Float32Array);
  assert.equal(customCompact.monoSamples[10], custom.monoSamples[10]);

  // 4. NaN mismatch must NOT be silently compacted
  const nanAsset = makeStereoAsset(64, 'nan.wav');
  nanAsset.monoSamples[5] = NaN;
  const nanCompact = compactApi.compactForStorage(nanAsset);
  assert.equal(nanCompact.__xenCompactPcm, undefined);
});

test('Experiment State persistence compacts PCM and prunes orphan assets while protecting autosave & last-good backup', async () => {
  const idb = createFakeIndexedDB();
  const ctx = makeSandbox({ indexedDB: idb });
  runSrc(ctx, 'src/01_app_runtime.js');
  runSrc(ctx, 'src/contracts/01_asset_contract.js');
  runSrc(ctx, 'src/contracts/02_asset_resolution.js');

  const exp = loadModuleBundleEntry(ctx, 'src/forge/module_bundle/21_experimentStatePersistence.js');

  // Fingerprint parity between full & compacted
  const a1 = makeMonoAsset(512, 'a1.wav');
  const a2 = makeStereoAsset(512, 'a2.wav');
  const a3 = makeMonoAsset(512, 'a3.wav');
  const a4 = makeMonoAsset(512, 'a4.wav');
  const stripped1 = exp.stripDerivedAudioAsset(a1);
  const stripped2 = exp.stripDerivedAudioAsset(a2);
  assert.equal(stripped1.__xenCompactPcm, 'mono-v1');
  assert.equal(stripped2.__xenCompactPcm, 'stereo-lr-v1');
  assert.equal(exp.audioAssetFingerprint(a1), exp.audioAssetFingerprint(stripped1));
  assert.equal(exp.audioAssetFingerprint(a2), exp.audioAssetFingerprint(stripped2));

  // Stub workbench/combination globals used by saveNow()/restore()
  ctx.__f333RestoreBarrier = 0;
  ctx.__f333Epoch = 0;
  ctx.__F341Workbench = { export: () => ({}), exportSession: () => ({}), exportPresets: () => ([]), restore: () => {}, restoreSession: () => {}, restorePresets: () => {}, withSnapshotRestore: fn => fn() };
  ctx.__F351Combination = { export: () => ({}), restore: () => {} };

  // In-memory storage adapter matching browserStorage contract
  const rows = new Map();
  const storage = {
    async has(id) { return rows.has(id); },
    async get(id) { return rows.get(id) ?? null; },
    async put(row) { rows.set(row.id, row); },
    async putLarge(row) { rows.set(row.id, row); },
    async putMany(puts = [], dels = []) {
      for (const r of puts) rows.set(r.id, r);
      for (const id of dels) rows.delete(id);
    },
    async listPrefix(prefix) {
      return Array.from(rows.values()).filter((r) => r.id.startsWith(prefix));
    },
    async listKeysPrefix(prefix) {
      return Array.from(rows.keys()).filter((k) => k.startsWith(prefix));
    },
    async delete(id) { rows.delete(id); },
  };

  // Seed an orphan asset from an old session
  rows.set('asset:orphan-stale-1', { id: 'asset:orphan-stale-1', value: stripped1, updatedAt: 1 });

  let currentAsset = a1;
  let restoredMain = null;
  const makeStore = () => ({
    getState: () => ({
      sourceAsset: currentAsset,
      spectralEmbodimentSourceAsset: null,
      createProjectSnapshot: () => ({ ok: true }),
      loadProjectSnapshot: () => {},
      setSourceAsset: (a) => { restoredMain = a; },
      setSpectralEmbodimentSourceAsset: () => {},
    }),
    subscribe: () => () => {},
  });
  const makeRuntime = () => ({
    getSnapshot: () => ({ source: null, model: null, selected: false, phase: 'idle' }),
    subscribe: () => () => {},
    reset: () => {},
  });

  const controller = exp.createExperimentStatePersistenceController({
    storage,
    store: makeStore(),
    runtime: makeRuntime(),
  });
  await controller.restore(); // completes initial restore gate

  // Save #1: main = a1 -> orphan-stale-1 should be pruned, a1 retained
  assert.equal(await controller.saveNow(), true);
  const id1 = 'asset:' + exp.audioAssetFingerprint(a1);
  assert.ok(rows.has(id1), 'a1 asset must exist');
  assert.equal(rows.get(id1).value.__xenCompactPcm, 'mono-v1', 'Stored asset must be compacted');
  assert.equal(rows.has('asset:orphan-stale-1'), false, 'Stale orphan asset must be pruned');

  // Save #2: main = a2 -> workspace:last-good-v1 holds a1, workspace:autosave-v1 holds a2 -> BOTH kept
  currentAsset = a2;
  assert.equal(await controller.saveNow(), true);
  const id2 = 'asset:' + exp.audioAssetFingerprint(a2);
  assert.ok(rows.has(id1), 'Backup last-good-v1 asset a1 must remain protected');
  assert.ok(rows.has(id2), 'Active autosave-v1 asset a2 must exist');

  // Save #3: main = a3 -> last-good-v1 becomes a2, autosave-v1 becomes a3 -> a1 is now unreferenced and pruned
  currentAsset = a3;
  assert.equal(await controller.saveNow(), true);
  const id3 = 'asset:' + exp.audioAssetFingerprint(a3);
  assert.equal(rows.has(id1), false, 'Old superseded asset a1 must be garbage collected');
  assert.ok(rows.has(id2), 'Backup asset a2 must remain protected');
  assert.ok(rows.has(id3), 'Active asset a3 must exist');

  // STAB-01: AUTOMATIC saves within 30 s of the last rotation do not rotate the backup (no read-back, no backup write):
  // last-good stays a2 (its asset protected), autosave moves on; the superseded autosave asset is pruned.
  const backupBefore = JSON.stringify(rows.get('workspace:last-good-v1')?.value?.mainSource);
  currentAsset = a4;
  assert.equal(await controller.saveNow({ auto: true }), true);
  const id4 = 'asset:' + exp.audioAssetFingerprint(a4);
  assert.equal(JSON.stringify(rows.get('workspace:last-good-v1')?.value?.mainSource), backupBefore, 'An autosave within 30 s keeps the backup');
  assert.ok(rows.has(id2), 'Backup asset a2 stays protected without a rotation');
  assert.ok(rows.has(id4), 'Active asset a4 must exist');
  assert.equal(rows.has(id3), false, 'The superseded autosave asset a3 is pruned');
  // an explicit save rotates again: last-good becomes a4
  assert.equal(await controller.saveNow(), true);
  assert.equal(rows.get('workspace:last-good-v1')?.value?.mainSource?.assetId, id4, 'An explicit save rotates the backup');

  // Restore hydrates compacted asset back to 5 full Float32Arrays
  restoredMain = null;
  const controller2 = exp.createExperimentStatePersistenceController({
    storage,
    store: makeStore(),
    runtime: makeRuntime(),
  });
  await controller2.restore();
  assert.ok(restoredMain?.monoSamples instanceof Float32Array);
  assert.ok(restoredMain?.leftSamples instanceof Float32Array);
  assert.equal(restoredMain.leftSamples.length, 512);
});

test('Material Intake enforces LRU preload cap (<= 4), compacts PCM, and prunes only unreferenced assets', async () => {
  const idb = createFakeIndexedDB();
  const ctx = makeSandbox({ indexedDB: idb });
  runSrc(ctx, 'src/01_app_runtime.js');
  runSrc(ctx, 'src/contracts/01_asset_contract.js');
  runSrc(ctx, 'src/contracts/02_asset_resolution.js');

  const intake = loadModuleBundleEntry(ctx, 'src/forge/module_bundle/22_materialIntakePersistence.js');
  const DB = 'xensonar-spectral-forge-material-intake-v1';

  // Seed an orphan asset AND a donor-library preset referencing a donor asset
  const orphanAsset = makeMonoAsset(256, 'orphan.wav');
  const donorAsset = makeStereoAsset(256, 'donor.wav');
  const compactApi = vm.runInContext('__XenCompactPcmV1', ctx);
  const fp = vm.runInContext('__f35612MaterialFingerprint', ctx);
  const donorAssetId = 'asset:' + fp(donorAsset);

  idb._seed(DB, 'records', 'id', [
    ['asset:orphan-mi-999', { id: 'asset:orphan-mi-999', value: compactApi.compactForStorage(orphanAsset), updatedAt: 1 }],
    [donorAssetId, { id: donorAssetId, value: compactApi.compactForStorage(donorAsset), updatedAt: 2 }],
    ['donor-library:preset:p1', { id: 'donor-library:preset:p1', value: { version: 'donor-library-v1', id: 'p1', assetId: donorAssetId }, updatedAt: 2 }],
  ]);

  // Save 6 distinct workspaces and flush -> preloadCache must never exceed 4
  const savedAssetIds = [];
  for (let i = 1; i <= 6; i++) {
    const asset = makeMonoAsset(256 + i, `ws-${i}.wav`);
    savedAssetIds.push('asset:' + fp(asset));
    intake.saveMaterialIntakeState(`ws-${i}`, {
      source: { label: `ws-${i}`, sourceAsset: asset },
      selection: { fineLoopRange: { startSec: 0, durationSec: 0.005 } },
      sourceAdapterId: 'local-file',
      readMode: 'hybrid',
      repairResult: null,
      status: 'ready',
    });
  }
  await intake.flushMaterialIntakePersistence();

  // Check LRU preload cap: only the 4 most recently saved workspaces (ws-3..ws-6) remain hot in RAM
  assert.equal(intake.getPreloadedMaterialIntakeState('ws-1'), null, 'Oldest workspace ws-1 should be evicted from RAM cache');
  assert.equal(intake.getPreloadedMaterialIntakeState('ws-2'), null, 'Second oldest ws-2 should be evicted from RAM cache');
  assert.ok(intake.getPreloadedMaterialIntakeState('ws-6'), 'Most recent ws-6 stays hot');
  assert.ok(intake.getPreloadedMaterialIntakeState('ws-3'), 'ws-3 stays hot within 4-slot LRU');

  // Verify orphan GC deleted orphan-mi-999, while protecting ALL 6 workspace assets AND donor-library preset asset
  const dumped = new Map(idb._dumpStore(DB, 'records'));
  assert.equal(dumped.has('asset:orphan-mi-999'), false, 'Orphan asset must be deleted');
  assert.equal(dumped.has(donorAssetId), true, 'Donor Library preset asset must NEVER be pruned');
  for (const id of savedAssetIds) {
    assert.equal(dumped.has(id), true, `Workspace asset ${id} must remain in IDB`);
    assert.equal(dumped.get(id).value.__xenCompactPcm, 'mono-v1', `Workspace asset ${id} must be stored compacted`);
  }

  // Re-loading an evicted workspace (ws-1) hydrates cleanly from IDB
  const hydrated = await intake.ensureMaterialIntakeState('ws-1');
  assert.ok(hydrated?.source?.sourceAsset?.monoSamples instanceof Float32Array);
  assert.equal(hydrated.source.sourceAsset.leftSamples.length, 257);
});

test('Donor Library saves compacted PCM via putLarge and hydrates full 5-channel asset on load', async () => {
  const idb = createFakeIndexedDB();
  const ctx = makeSandbox({ indexedDB: idb });
  runSrc(ctx, 'src/01_app_runtime.js');
  runSrc(ctx, 'src/contracts/01_asset_contract.js');
  runSrc(ctx, 'src/contracts/02_asset_resolution.js');
  runSrc(ctx, 'src/storage/01_donor_library.js');

  const donorMod = vm.runInContext('__DonorLibraryF36', ctx);
  const rows = new Map();
  let putLargeCalls = 0;
  const storage = {
    async has(id) { return rows.has(id); },
    async get(id) { return rows.get(id) ?? null; },
    async put(row) { rows.set(row.id, row); },
    async putLarge(row) { putLargeCalls++; rows.set(row.id, row); },
    async list(prefix) { return Array.from(rows.values()).filter((r) => r.id.startsWith(prefix)); },
    async del(id) { rows.delete(id); },
  };
  const lib = donorMod.createDonorLibrary(storage, {
    loadLinkedSample: async () => { throw new Error('unexpected'); },
  });

  const stereo = makeStereoAsset(512, 'donor-stereo.wav');
  const preset = await lib.save('My Donor', 'pad, lush', {
    source: { label: 'donor-stereo', sourceAsset: stereo },
    selection: { fineLoopRange: { startSec: 0, durationSec: 0.01 } },
    readMode: 'hybrid',
  });

  assert.equal(putLargeCalls, 1, 'Donor Library should use putLarge for raw PCM assets');
  const storedAsset = rows.get(preset.assetId).value;
  assert.equal(storedAsset.__xenCompactPcm, 'stereo-lr-v1');
  assert.equal(storedAsset.monoSamples, undefined);

  const loaded = await lib.load(preset.id);
  const loadedAsset = loaded.source.sourceAsset;
  assert.ok(loadedAsset.monoSamples instanceof Float32Array);
  assert.ok(loadedAsset.leftSamples instanceof Float32Array);
  assert.ok(loadedAsset.rightSamples instanceof Float32Array);
  assert.ok(loadedAsset.midSamples instanceof Float32Array);
  assert.ok(loadedAsset.sideSamples instanceof Float32Array);
  assert.ok(Object.is(loadedAsset.monoSamples[17], stereo.monoSamples[17]));
  assert.ok(Object.is(loadedAsset.sideSamples[17], stereo.sideSamples[17]));
});

test('Fractalia stringify/parse chunked base64 round-trips >60KB Float32Arrays & deduplicates refs', () => {
  const ctx = makeSandbox();
  runSrc(ctx, 'src/01_app_runtime.js');
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/runtime/versionedStore.ts')), ctx);
  runSrc(ctx, 'src/forge/fractalia/12_material_experiments.js');

  const fractalia = vm.runInContext('__FractaliaExperiments', ctx);
  // 20,000 floats = 80,000 bytes -> spans 4 chunks of 24,576 bytes
  const big = new Float32Array(20000);
  for (let i = 0; i < big.length; i++) big[i] = Math.sin(i * 0.017) * 0.95;

  const payload = { primary: big, alias: big, meta: { frames: big.length } };
  const json = fractalia.stringify(payload);
  assert.ok(json.includes('$pcmRef'), 'Duplicate typed array must serialize as $pcmRef');

  const parsed = fractalia.parse(json);
  assert.ok(parsed.primary instanceof Float32Array);
  assert.strictEqual(parsed.primary, parsed.alias, 'Parsed $pcmRef must preserve shared reference');
  assert.equal(parsed.primary.length, big.length);
  for (let i = 0; i < big.length; i += 97) {
    assert.ok(Object.is(parsed.primary[i], big[i]));
  }
});

test('M9 Archive Factory clears obsolete alternating A/B slot after new slot commits', async () => {
  const idb = createFakeIndexedDB();
  const ls = makeStorage();
  const ctx = makeSandbox({ indexedDB: idb, localStorage: ls, document: { hidden: false } });
  runSrc(ctx, 'src/factories/xenM9ArchiveFactory.js');

  const factory = vm.runInContext('__xenM9ArchiveFactory', ctx);
  const subs = new Set();
  let saved = [
    { id: 's1', name: 'Session 1', items: [{ name: 'A' }] },
    { id: 's2', name: 'Session 2', items: [{ name: 'B' }] },
  ];
  ls.setItem('xensonar.meta-sessions.v2', JSON.stringify({ version: 2, saved }));

  const metaStore = {
    snapshot: () => ({ saved }),
    subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
  };
  const m9 = factory(ls, metaStore, { idleDelay: 10, batchSize: 10, batchGap: 1 });
  m9.enter();

  const waitForComplete = async (expectedCount) => {
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 15));
      const st = m9.status();
      if (!st.building && !st.queued && st.complete === expectedCount) return;
    }
    throw new Error('M9 mirror build did not settle');
  };

  // First commit -> slot A
  await waitForComplete(2);
  assert.equal(idb._dumpStore('xensonar-meta-archive-m9', 'recordsA').length, 2);
  assert.equal(idb._dumpStore('xensonar-meta-archive-m9', 'recordsB').length, 0);

  // Update canonical sessions -> second commit switches to slot B and clears obsolete slot A
  saved = [
    ...saved,
    { id: 's3', name: 'Session 3', items: [{ name: 'C' }] },
  ];
  ls.setItem('xensonar.meta-sessions.v2', JSON.stringify({ version: 2, saved }));
  for (const fn of subs) fn();

  await waitForComplete(3);
  assert.equal(idb._dumpStore('xensonar-meta-archive-m9', 'recordsB').length, 3, 'New active slot B must have all 3 sessions');
  assert.equal(idb._dumpStore('xensonar-meta-archive-m9', 'catalogB').length, 3);
  assert.equal(idb._dumpStore('xensonar-meta-archive-m9', 'recordsA').length, 0, 'Obsolete slot A records must be cleared');
  assert.equal(idb._dumpStore('xensonar-meta-archive-m9', 'catalogA').length, 0, 'Obsolete slot A catalog must be cleared');

  const got = await m9.get('s3');
  assert.equal(got?.name, 'Session 3');
  const cat = await m9.catalog();
  assert.equal(cat.length, 3);
  m9.leave();
});

test('Material Library hydration creates Blob URLs only for kept c0e() entries and revokes evicted URLs', async () => {
  const src = require('./helpers/load_section.cjs').readVoiceAndRfl();
  const startIdx = src.search(/const\s+__xenArchiveMaterialPins\s*=\s*new\s+Set\(\);/);
  const endIdx = src.search(/let\s+__materialHydrationTask\s*=\s*null;/);
  assert.ok(startIdx > 0 && endIdx > startIdx, 'Could not locate Material Library hydration slice');
  const slice = src.slice(startIdx, endIdx);

  let nextUrlId = 0;
  const createdUrls = new Set();
  const revokedUrls = new Set();
  const fakeURL = {
    createObjectURL() {
      const u = `blob:test-${++nextUrlId}`;
      createdUrls.add(u);
      return u;
    },
    revokeObjectURL(u) {
      revokedUrls.add(u);
    },
  };

  // Create 70 persisted materials (hot cap s0e = 48)
  const stored = Array.from({ length: 70 }, (_, i) => ({
    id: `mat-${i}`,
    name: `Mat ${i}`,
    role: 'loop',
    bpm: 120,
    blob: new Blob([new Uint8Array([i & 255])], { type: 'audio/wav' }),
    createdAt: 1000 + i,
  }));

  const ctx = makeSandbox({
    URL: fakeURL,
    s0e: 48,
    u3: 120,
    QT: 'materials',
    Ww: new Set(),
    Ei: { entries: [] },
    l0e: () => {},
    __materialBankReferenceIds: () => new Set(),
    em: async () => stored,
  });

  const adapter = fs.readFileSync(path.join(ROOT, 'src/audio/materialPackage.js'), 'utf8');
  vm.runInContext(adapter, ctx, { filename: 'materialPackage.js' });
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/audio/materialLibraryAndRflMath.ts')), ctx);
  vm.runInContext(slice, ctx, { filename: 'material_library_slice.js' });
  await vm.runInContext('u0e()', ctx);

  const liveCount = vm.runInContext('Ei.entries.length', ctx);
  assert.equal(liveCount, 48, 'Hot catalog must hold 48 entries');
  assert.equal(createdUrls.size, 48, 'Must NOT create Blob URLs for the 22 dropped entries');
  assert.equal(revokedUrls.size, 0, 'No unnecessary revocations during clean hydration');

  // Now replace live entries with a single new entry -> all 48 previous Blob URLs must be revoked
  vm.runInContext('GS([{ id: "fresh", name: "Fresh", role: "loop", bpm: 120, blob: new Blob(["x"]), blobUrl: URL.createObjectURL(new Blob(["x"])), createdAt: 999999 }])', ctx);
  assert.equal(revokedUrls.size, 48, 'Replacing catalog must revoke all 48 evicted Blob URLs');
  assert.equal(revokedUrls.has('blob:test-49'), false, 'Active surviving Blob URL must NOT be revoked');
});

test('Package Station: isPureJson/encode/decode, selectionPlan DB handle reuse, and cleanupStaleSpools safety', async () => {
  const idb = createFakeIndexedDB();
  const ls = makeStorage();
  const ss = makeStorage();

  // Seed multiple records across 2 databases to test selectionPlan DB handle reuse
  idb._seed('xensonar-spectral-forge-projects', 'forgeProjects', 'id', [
    ['fig-1', { id: 'fig-1', name: 'Fig 1', updatedAt: 1 }],
    ['fig-2', { id: 'fig-2', name: 'Fig 2', updatedAt: 2 }],
    ['fig-3', { id: 'fig-3', name: 'Fig 3', updatedAt: 3 }],
    ['fig-4', { id: 'fig-4', name: 'Fig 4', updatedAt: 4 }],
  ]);
  idb._seed('xensonar-material-library', 'materials', 'id', [
    ['m1', { id: 'm1', name: 'M1', blob: new Blob(['abc']), createdAt: 1 }],
    ['m2', { id: 'm2', name: 'M2', blob: new Blob(['def']), createdAt: 2 }],
  ]);

  // Seed stale spools & stale FLAC temp chunks using actual production TRANSPORT schema
  idb._seed('xensonar-package-station-v4-transport', 'chunks', ['name', 'n'], [
    [['export', 0], { name: 'export', n: 0, blob: new Blob([new Uint8Array([1, 2, 3])]) }],
    [['incoming', 0], { name: 'incoming', n: 0, blob: new Blob([new Uint8Array([4, 5, 6])]) }],
    [['rollback', 0], { name: 'rollback', n: 0, blob: new Blob([new Uint8Array([7, 8, 9])]) }],
  ]);
  idb._seed('xensonar-package-station-v4-transport', 'files', 'name', [
    ['runtime', { name: 'runtime', value: { main: { keep: true } } }],
    ['preserved-runtime', { name: 'preserved-runtime', value: { old: true } }],
    ['export', { name: 'export', size: 3 }],
    ['incoming', { name: 'incoming', size: 3 }],
    ['rollback', { name: 'rollback', size: 3 }],
  ]);
  idb._seed('xensonar-mru01-flac-temp-v1', 'chunks', null, [
    ['job1:0', new Uint8Array([9, 9, 9])],
    ['job1:1', new Uint8Array([8, 8, 8])],
  ]);

  const ctx = makeSandbox({
    indexedDB: idb,
    localStorage: ls,
    sessionStorage: ss,
    __XEN_PACKAGE_STATION_TEST__: true,
    __xmemRootPilotEarly: () => false,
  });
  runSrc(ctx, 'src/package_station/02_export_selection.js');
  runSrc(ctx, 'src/package_station/01_binary_archive.js');

  const ps = vm.runInContext('__createXenPackageStation4(globalThis)', ctx);
  const T = ps._test;

  const roundTrip = async (val) => {
    const parts = [];
    const sink = {
      async write(b) { parts.push(b instanceof Uint8Array ? new Uint8Array(b) : new Uint8Array(await b.arrayBuffer())); },
      async close() {
        const total = parts.reduce((acc, p) => acc + p.byteLength, 0);
        const buf = new Uint8Array(total);
        let off = 0;
        for (const p of parts) { buf.set(p, off); off += p.byteLength; }
        return new Blob([buf]);
      },
      async abort() {},
    };
    const w = await T.writer(sink);
    await T.encode(w, val);
    const archive = await w.finish();
    const r = T.reader(T.source(archive));
    await r.init();
    return T.decode(r, true);
  };

  // 1. encode / decode: plain JSON fast-path + special numbers + toJSON object
  const plain = { a: 1, b: 'hello', c: [true, false, null, { nested: 42 }] };
  assert.deepEqual(JSON.parse(JSON.stringify(await roundTrip(plain))), plain);

  const special = { negZero: -0, nan: NaN, inf: Infinity, arr: new Float32Array([0.25, -0.5]) };
  const decSpecial = await roundTrip(special);
  assert.ok(Object.is(decSpecial.negZero, -0));
  assert.ok(Number.isNaN(decSpecial.nan));
  assert.equal(decSpecial.inf, Infinity);
  assert.ok(decSpecial.arr instanceof Float32Array);
  assert.equal(decSpecial.arr[1], -0.5);

  const withProtoToJson = { custom: Object.assign(Object.create({ toJSON() { return { serialized: 7 }; } }), { value: 7 }) };
  const decToJson = await roundTrip(withProtoToJson);
  assert.deepEqual(JSON.parse(JSON.stringify(decToJson.custom)), { value: 7 }, 'Objects with prototype toJSON must take graph path, not silent JSON.stringify');
  await assert.rejects(
    () => roundTrip({ bad: { fn() {} } }),
    /cannot be stored/,
    'Own function properties must still be rejected by binary archive encoder'
  );

  // 2. selectionPlan() reuses DB handles instead of reopening per record
  idb._resetOpenCalls();
  const sel = vm.runInContext('({...__XenPackageSelection41.none(), figureProjects: true})', ctx);
  const plan = await T.selectionPlan(sel, null);
  assert.equal(plan.rows.length, 4);
  assert.equal(idb._openCalls.get('xensonar-spectral-forge-projects'), 1, 'selectionPlan must open each DB at most once');

  // 3. cleanupStaleSpools() skips completely when an active JOURNAL exists in localStorage
  ls.setItem(T.JOURNAL, JSON.stringify({ phase: 'applying' }));
  const skipped = await T.cleanupStaleSpools();
  assert.equal(skipped.skipped, true, 'Must never clean spools while recovery JOURNAL is active');
  assert.equal(idb._dumpStore(T.TRANSPORT, 'chunks').length, 3);
  assert.equal(idb._dumpStore('xensonar-mru01-flac-temp-v1', 'chunks').length, 2);

  // Remove JOURNAL -> cleanupStaleSpools() reclaims stale spools & FLAC temp while preserving runtime
  ls.removeItem(T.JOURNAL);
  const cleaned = await T.cleanupStaleSpools();
  assert.equal(cleaned.skipped, false);
  assert.equal(idb._dumpStore(T.TRANSPORT, 'chunks').length, 0, 'All stale spool chunks cleared');
  const fileKeys = idb._dumpStore(T.TRANSPORT, 'files').map(([k]) => k);
  assert.deepEqual(fileKeys, ['runtime'], 'Only live runtime handoff record may remain in station files');
  assert.equal(idb._dumpStore('xensonar-mru01-flac-temp-v1', 'chunks').length, 0, 'Stale FLAC temp chunks cleared');
});

test('__xenBoundAudioBufferCache enforces LRU count and byte budgets without evicting the active key', () => {
  const src = require('./helpers/load_section.cjs').readVoiceAndRfl();
  const start = src.indexOf('function __xenBoundAudioBufferCache(');
  const end = src.indexOf('function Kfe(', start);
  assert.ok(start >= 0 && end > start);
  const math = compileOne(path.join(ROOT, 'src/ts/audio/materialLibraryAndRflMath.ts'));
  const bound = new Function(math + '\n' + src.slice(start, end) + '\nreturn __xenBoundAudioBufferCache;')();
  const cache = new Map();
  const buf = (frames, ch = 2) => ({ length: frames, numberOfChannels: ch });
  // 1) Count cap = 3
  bound(cache, 'a', buf(100), 3, 1024 * 1024);
  bound(cache, 'b', buf(100), 3, 1024 * 1024);
  bound(cache, 'c', buf(100), 3, 1024 * 1024);
  bound(cache, 'a', buf(100), 3, 1024 * 1024); // refresh 'a'
  bound(cache, 'd', buf(100), 3, 1024 * 1024); // evicts 'b'
  assert.deepEqual([...cache.keys()], ['c', 'a', 'd']);
  // 2) Byte cap = 1600 bytes (each stereo 100-frame buffer = 800 bytes -> max 2 fit)
  bound(cache, 'e', buf(100), 10, 1600);
  assert.deepEqual([...cache.keys()], ['d', 'e']);
  // 3) Oversized active buffer is still retained while evicting older entries
  bound(cache, 'huge', buf(500), 10, 1600);
  assert.deepEqual([...cache.keys()], ['huge']);
});
