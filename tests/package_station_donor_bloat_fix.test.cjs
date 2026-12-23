'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [String(k), String(v)]));
  return {
    get length() { return map.size; },
    key(i) { return Array.from(map.keys())[i] ?? null; },
    getItem(k) { return map.has(String(k)) ? map.get(String(k)) : null; },
    setItem(k, v) { map.set(String(k), String(v)); },
    removeItem(k) { map.delete(String(k)); },
    clear() { map.clear(); },
  };
}

function keyOrder(a, b) {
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
  static bound(lower, upper, lowerOpen = false, upperOpen = false) { return new FakeIDBKeyRange(lower, upper, lowerOpen, upperOpen); }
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
  function makeReq(run) {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        req.result = run();
        req.onsuccess?.({ target: req });
      } catch (err) {
        req.error = err;
        req.onerror?.({ target: req });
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
        });
      },
      getKey(key) {
        return makeReq(() => {
          const hit = storeDef.data.get(JSON.stringify(key));
          return hit ? hit.key : undefined;
        });
      },
      put(value, explicitKey) {
        return makeReq(() => {
          const k = storeDef.keyPath == null ? explicitKey : extractKey(value, storeDef.keyPath);
          storeDef.data.set(JSON.stringify(k), { key: k, value });
          return k;
        });
      },
      add(value, explicitKey) { return this.put(value, explicitKey); },
      delete(keyOrRange) {
        return makeReq(() => {
          if (keyOrRange instanceof FakeIDBKeyRange) {
            for (const [jk, entry] of Array.from(storeDef.data.entries())) {
              if (keyOrRange.includes(entry.key)) storeDef.data.delete(jk);
            }
          } else {
            storeDef.data.delete(JSON.stringify(keyOrRange));
          }
        });
      },
      clear() { return makeReq(() => { storeDef.data.clear(); }); },
      openCursor(range = null) {
        const list = sortedEntries(range);
        let idx = 0;
        const req = { result: null, onsuccess: null, onerror: null };
        const emit = () => queueMicrotask(() => {
          if (idx >= list.length) {
            req.result = null;
          } else {
            const cur = list[idx++];
            req.result = { primaryKey: cur.key, key: cur.key, value: cur.value, continue: emit };
          }
          req.onsuccess?.({ target: req });
        });
        emit();
        return req;
      },
      openKeyCursor(range = null) { return this.openCursor(range); },
    };
  }
  function makeDBHandle(def) {
    return {
      name: def.name,
      version: def.version,
      get objectStoreNames() {
        const names = Array.from(def.stores.keys());
        names.contains = (n) => def.stores.has(n);
        return names;
      },
      createObjectStore(name, opts = {}) {
        const s = { name, keyPath: opts.keyPath ?? null, autoIncrement: !!opts.autoIncrement, indexes: new Map(), data: new Map() };
        def.stores.set(name, s);
        return makeStoreHandle(s, null);
      },
      transaction(storeName, mode = 'readonly') {
        const txObj = {
          db: { name: def.name },
          mode,
          oncomplete: null,
          onabort: null,
          onerror: null,
          error: null,
          aborted: false,
          abort() { this.aborted = true; queueMicrotask(() => this.onabort?.({ target: this })); },
          objectStore(name) {
            const s = def.stores.get(name);
            if (!s) throw new Error('Missing store ' + name);
            return makeStoreHandle(s, txObj);
          },
        };
        setTimeout(() => { if (!txObj.aborted) txObj.oncomplete?.({ target: txObj }); }, 0);
        return txObj;
      },
      close() {},
      onversionchange: null,
    };
  }
  return {
    _dbs: dbs,
    async databases() { return Array.from(dbs.values()).map((d) => ({ name: d.name, version: d.version })); },
    open(name, version) {
      const req = { result: null, error: null, transaction: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => {
        const existing = dbs.get(name);
        const oldVersion = existing ? existing.version : 0;
        const targetVersion = version ?? (existing ? existing.version : 1);
        let def = existing;
        let upgraded = false;
        if (!def) {
          def = { name, version: targetVersion, stores: new Map() };
          dbs.set(name, def);
          upgraded = true;
        } else if (targetVersion > def.version) {
          def.version = targetVersion;
          upgraded = true;
        }
        req.result = makeDBHandle(def);
        if (upgraded && req.onupgradeneeded) {
          const fakeTx = { aborted: false, abort() { this.aborted = true; dbs.delete(name); } };
          req.transaction = fakeTx;
          req.onupgradeneeded({ oldVersion, newVersion: targetVersion, target: req });
          if (fakeTx.aborted) {
            req.error = new Error('Aborted');
            req.onerror?.({ target: req });
            return;
          }
        }
        req.onsuccess?.({ target: req });
      });
      return req;
    },
  };
}

function seedStore(fakeIDB, dbName, version, storeName, keyPath, rows) {
  let def = fakeIDB._dbs.get(dbName);
  if (!def) {
    def = { name: dbName, version, stores: new Map() };
    fakeIDB._dbs.set(dbName, def);
  }
  let store = def.stores.get(storeName);
  if (!store) {
    store = { name: storeName, keyPath, autoIncrement: false, indexes: new Map(), data: new Map() };
    def.stores.set(storeName, store);
  }
  for (const [k, v] of rows) {
    store.data.set(JSON.stringify(k), { key: k, value: v });
  }
}

function dumpStore(fakeIDB, dbName, storeName) {
  const s = fakeIDB._dbs.get(dbName)?.stores.get(storeName);
  if (!s) return new Map();
  return new Map(Array.from(s.data.values()).map((e) => [e.key, e.value]));
}

function loadEnvironment({ idb, local = {}, session = {} }) {
  const localStorage = makeStorage(local);
  const sessionStorage = makeStorage(session);
  const ctx = {
    console,
    setTimeout,
    clearTimeout,
    queueMicrotask,
    TextEncoder,
    TextDecoder,
    Blob,
    File: typeof File !== 'undefined' ? File : undefined,
    URL,
    crypto,
    ArrayBuffer,
    DataView,
    Uint8Array,
    Uint8ClampedArray,
    Int8Array,
    Int16Array,
    Uint16Array,
    Int32Array,
    Uint32Array,
    Float32Array,
    Float64Array,
    BigInt64Array,
    BigUint64Array,
    WeakSet,
    WeakMap,
    Map,
    Set,
    Promise,
    Error,
    TypeError,
    RangeError,
    DOMException,
    Event: typeof Event !== 'undefined' ? Event : class Event { constructor(t) { this.type = t; } },
    IDBKeyRange: FakeIDBKeyRange,
    indexedDB: idb,
    localStorage,
    sessionStorage,
    __XEN_PACKAGE_STATION_TEST__: true,
    window: null,
  };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const rel of [
    'src/audio/00_dsp_primitives.js',
    'src/01_app_runtime.js',
    'src/contracts/01_asset_contract.js',
    'src/contracts/02_asset_resolution.js',
    'src/storage/01_donor_library.js',
    'src/package_station/02_export_selection.js',
    'src/package_station/01_binary_archive.js',
  ]) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  const station = vm.runInContext('__createXenPackageStation4(globalThis)', ctx);
  const selection = vm.runInContext('__XenPackageSelection41', ctx);
  const compact = vm.runInContext('__XenCompactPcmV1', ctx);
  const fingerprint = vm.runInContext('__f35612MaterialFingerprint', ctx);
  const donorLib = vm.runInContext('__DonorLibraryF36', ctx);
  return { ctx, station, selection, compact, fingerprint, donorLib, localStorage, sessionStorage };
}

// Build a legacy uncompacted 5-channel stereo song asset (with optional huge Wave Editor undo history).
function makeLegacyStereoSong(durationSec, sampleRate = 24000, fileName = 'FullSong.wav', withWaveHistoryBytes = 0) {
  const frames = Math.round(durationSec * sampleRate);
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  const mono = new Float32Array(frames);
  const mid = new Float32Array(frames); // legacy 5 separate Float32Arrays!
  const side = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    left[i] = Math.sin(i * 0.013) * 0.6;
    right[i] = Math.cos(i * 0.017) * 0.55;
    const l = left[i], r = right[i];
    const m = Math.fround(0.5 * (l + r)); // Wave Editor formula (.5*(L+R))
    const s = Math.fround(0.5 * (l - r));
    mono[i] = m;
    mid[i] = m;
    side[i] = s;
  }
  const asset = {
    kind: 'audio',
    fileName,
    sampleRate,
    channelCount: 2,
    originalDuration: durationSec,
    durationSec,
    importStartSec: 0,
    importDurationSec: durationSec,
    leftSamples: left,
    rightSamples: right,
    monoSamples: mono,
    midSamples: mid,
    sideSamples: side,
    waveformPreview: new Float32Array(1024),
    stereoWidthPreview: new Float32Array(1024),
  };
  if (withWaveHistoryBytes > 0) {
    const floats = Math.floor(withWaveHistoryBytes / 4);
    asset.__waveEditorW01 = {
      version: 1,
      id: 'w01-song',
      revision: 3,
      original: { frames, sampleRate },
      selection: { start: 0, end: frames },
      viewport: { start: 0, end: frames },
      markers: [],
      history: {
        maxBytes: 512 * 1024 * 1024,
        maxSteps: 64,
        dropped: 0,
        past: [{
          label: 'cut',
          before: { frames },
          after: { frames },
          patches: [{ channel: 0, before: new Float32Array(floats), after: new Float32Array(0) }],
        }],
        future: [],
      },
    };
  }
  return asset;
}

async function collectArchive(station, plan) {
  const parts = [];
  const sink = {
    async write(bytes) { parts.push(bytes.slice()); },
    async close() { return new Blob(parts); },
    async abort() { parts.length = 0; },
  };
  return station._test.writeArchive(sink, null, () => {}, plan);
}

test('Selective "Nur Donor-Bibliothek" export trims legacy full-song + Wave Editor history assets by >95% and round-trips exact donor audio', async () => {
  const idb = createFakeIndexedDB();
  const env = loadEnvironment({ idb });

  // Simulate a realistic legacy bloated IDB:
  // A 30-second stereo song stored uncompacted (5 Float32Arrays = 14.4 MB) + 12 MB Wave Editor undo history (~26.4 MB total!),
  // with TWO short donor selections (0.5 s and 0.75 s) cut from it, plus a large orphan asset and unrelated Material Library DB.
  const song = makeLegacyStereoSong(30, 24000, 'LongTrack [W01 doc1 r3].wav', 12 * 1024 * 1024);
  const songAssetId = 'asset:' + env.fingerprint(song);

  const preset1 = {
    version: 'donor-library-v1',
    id: 'donor-1',
    assetId: songAssetId,
    name: 'Short Kick Slice',
    tags: ['kick'],
    favorite: true,
    createdAt: 1000,
    updatedAt: 1000,
    source: { id: 'src-1', kind: 'audio', label: 'LongTrack', durationSec: 30, sourceAsset: { __materialIntakeAssetRef: songAssetId } },
    selection: { detailViewport: { startSec: 4, durationSec: 2 }, fineLoopRange: { startSec: 5.0, durationSec: 0.5 } },
    readMode: 'hybrid',
    sourceAdapterId: 'local-file',
    sourceLabel: 'LongTrack.wav',
    durationSec: 30,
    selectionStartSec: 5.0,
    selectionDurationSec: 0.5,
  };
  const preset2 = {
    version: 'donor-library-v1',
    id: 'donor-2',
    assetId: songAssetId,
    name: 'Short Pad Slice',
    tags: ['pad'],
    favorite: false,
    createdAt: 2000,
    updatedAt: 2000,
    source: { id: 'src-2', kind: 'audio', label: 'LongTrack', durationSec: 30, sourceAsset: { __materialIntakeAssetRef: songAssetId } },
    selection: { detailViewport: { startSec: 18, durationSec: 2 }, fineLoopRange: { startSec: 20.0, durationSec: 0.75 } },
    readMode: 'hybrid',
    sourceAdapterId: 'local-file',
    sourceLabel: 'LongTrack.wav',
    durationSec: 30,
    selectionStartSec: 20.0,
    selectionDurationSec: 0.75,
  };

  seedStore(idb, 'xensonar-spectral-forge-material-intake-v1', 1, 'records', 'id', [
    [songAssetId, { id: songAssetId, value: song, updatedAt: 1000 }],
    ['donor-library:preset:donor-1', { id: 'donor-library:preset:donor-1', value: preset1, updatedAt: 1000 }],
    ['donor-library:preset:donor-2', { id: 'donor-library:preset:donor-2', value: preset2, updatedAt: 2000 }],
    ['asset:orphan-huge', { id: 'asset:orphan-huge', value: { monoSamples: new Float32Array(2_000_000), sampleRate: 24000 }, updatedAt: 500 }],
  ]);
  seedStore(idb, 'xensonar-material-library', 1, 'materials', 'id', [
    ['mat-unused', { id: 'mat-unused', name: 'Unused Track', blob: new Blob([new Uint8Array(4 * 1024 * 1024)]) }],
  ]);

  // Verify catalogue() reports real byte size for PCM assets (not null!)
  const donorsOnly = { ...env.selection.none(), donors: true };
  const catRows = await env.station.catalogue(donorsOnly);
  const songCatRow = catRows.find((r) => r.key === songAssetId);
  assert.ok(songCatRow && songCatRow.bytes > 25 * 1024 * 1024, `catalogue() must report full ~26 MB size of bloated asset, got ${songCatRow?.bytes}`);

  // Run selective "Nur Donor-Bibliothek" export
  const plan = await env.station._test.selectionPlan(donorsOnly, null);
  const archiveBlob = await collectArchive(env.station, plan);

  // Expected trimmed stereo PCM size: (0.5s + 0.75s) * 24000 * 2 ch * 4 bytes = 240 KB + ~20 KB previews/headers ≈ 260 KB!
  // Compare against >26 MB raw asset (>98% reduction!).
  assert.ok(archiveBlob.size < 400 * 1024, `Donors-only .xenpack must be < 400 KB (got ${(archiveBlob.size / 1024).toFixed(1)} KB)`);

  // Inspect verifies all framing, CRCs, record counts
  const inspected = await env.station.inspect(archiveBlob);
  assert.equal(inspected.databases, 1, 'only material-intake DB should be in donors-only archive');
  assert.equal(inspected.records, 4, '2 trimmed assets + 2 donor presets');

  // Restore into a completely fresh target browser and verify audio parity via real donorLibrary.load()
  const targetIdb = createFakeIndexedDB();
  const targetEnv = loadEnvironment({ idb: targetIdb });
  await targetEnv.station._test.applyArchive(targetEnv.station._test.source(archiveBlob), 'replace');

  const restoredRecords = dumpStore(targetIdb, 'xensonar-spectral-forge-material-intake-v1', 'records');
  assert.equal(restoredRecords.size, 4);
  assert.equal(restoredRecords.has(songAssetId), false, 'full 30s legacy song must NOT be in restored donor-only store');
  assert.equal(restoredRecords.has('asset:orphan-huge'), false);

  const loaded1 = await targetEnv.donorLib.donorLibrary.load('donor-1');
  const loaded2 = await targetEnv.donorLib.donorLibrary.load('donor-2');
  assert.equal(loaded1.source.sourceAsset.leftSamples.length, Math.round(0.5 * 24000));
  assert.equal(loaded2.source.sourceAsset.leftSamples.length, Math.round(0.75 * 24000));
  assert.equal(loaded1.source.sourceAsset.__waveEditorW01, undefined, 'Wave Editor history must be stripped');
  assert.equal(loaded1.selection.fineLoopRange.startSec, 0);
  assert.ok(Math.abs(loaded1.selection.fineLoopRange.durationSec - 0.5) < 1e-4);

  // Bit-for-bit sample check against the original song slice [5.0s .. 5.5s] and [20.0s .. 20.75s]
  const start1 = Math.floor(5.0 * 24000);
  for (let i = 0; i < loaded1.source.sourceAsset.leftSamples.length; i += 137) {
    assert.equal(loaded1.source.sourceAsset.leftSamples[i], song.leftSamples[start1 + i]);
    assert.equal(loaded1.source.sourceAsset.rightSamples[i], song.rightSamples[start1 + i]);
  }
  const start2 = Math.floor(20.0 * 24000);
  for (let i = 0; i < loaded2.source.sourceAsset.leftSamples.length; i += 193) {
    assert.equal(loaded2.source.sourceAsset.leftSamples[i], song.leftSamples[start2 + i]);
    assert.equal(loaded2.source.sourceAsset.rightSamples[i], song.rightSamples[start2 + i]);
  }
});

test('donorLibrary.save() trims long source songs to fineLoopRange and strips Wave Editor undo history immediately', async () => {
  const idb = createFakeIndexedDB();
  const env = loadEnvironment({ idb });

  const song = makeLegacyStereoSong(25, 24000, 'MyTrack.mp3', 4 * 1024 * 1024);
  const preset = await env.donorLib.donorLibrary.save('Lead Hook', 'lead', {
    source: { label: 'MyTrack', durationSec: 25, sourceAsset: song },
    selection: {
      detailViewport: { startSec: 9, durationSec: 3 },
      fineLoopRange: { startSec: 10.0, durationSec: 1.0 },
    },
    readMode: 'hybrid',
  });

  assert.equal(preset.selectionStartSec, 0);
  assert.ok(Math.abs(preset.selectionDurationSec - 1.0) < 1e-4);

  const stored = dumpStore(idb, 'xensonar-spectral-forge-material-intake-v1', 'records');
  const assetRow = stored.get(preset.assetId);
  assert.ok(assetRow, 'trimmed asset record must exist');
  assert.equal(assetRow.value.__xenCompactPcm, 'stereo-lr-v1');
  assert.equal(assetRow.value.leftSamples.length, 24000, 'stored PCM must be 1.0s (24000 frames), not 25s');
  assert.equal(assetRow.value.monoSamples, undefined);
  assert.equal(assetRow.value.__waveEditorW01, undefined);

  const loaded = await env.donorLib.donorLibrary.load(preset.id);
  const offset = 10 * 24000;
  for (let i = 0; i < 24000; i += 211) {
    assert.equal(loaded.source.sourceAsset.leftSamples[i], song.leftSamples[offset + i]);
    assert.equal(loaded.source.sourceAsset.rightSamples[i], song.rightSamples[offset + i]);
  }
});

test('__XenCompactPcmV1 handles -0 in sideSamples and Wave Editor 0.5*(L+R) rounding cleanly', () => {
  const idb = createFakeIndexedDB();
  const env = loadEnvironment({ idb });

  // Mono asset with -0 in sideSamples
  const mono = new Float32Array([0.1, -0.2, 0.3, -0.4]);
  const sideNegZero = new Float32Array([-0, 0, -0, 0]);
  const monoAsset = { monoSamples: mono, leftSamples: mono, rightSamples: mono, midSamples: mono, sideSamples: sideNegZero, sampleRate: 48000 };
  const cMono = env.compact.compactForStorage(monoAsset);
  assert.equal(cMono.__xenCompactPcm, 'mono-v1');

  // Stereo asset computed with 0.5 * (l + r)
  const stereoSong = makeLegacyStereoSong(0.1, 24000, 'rounding.wav');
  const cStereo = env.compact.compactForStorage(stereoSong);
  assert.equal(cStereo.__xenCompactPcm, 'stereo-lr-v1');
  assert.equal(cStereo.monoSamples, undefined);
});

test('Shared workspace + donor asset is NOT trimmed when currentEditor is also selected, but IS losslessly compacted', async () => {
  const idb = createFakeIndexedDB();
  const env = loadEnvironment({ idb });

  const song = makeLegacyStereoSong(10, 24000, 'ActiveSong.wav', 2 * 1024 * 1024);
  const songId = 'asset:' + env.fingerprint(song);

  seedStore(idb, 'xensonar-spectral-forge-material-intake-v1', 1, 'records', 'id', [
    [songId, { id: songId, value: song, updatedAt: 1000 }],
    ['workspace:spectral-forge3', { id: 'workspace:spectral-forge3', value: { source: { sourceAsset: { __materialIntakeAssetRef: songId } } }, updatedAt: 1000 }],
    ['donor-library:preset:d1', {
      id: 'donor-library:preset:d1',
      value: {
        version: 'donor-library-v1', id: 'd1', assetId: songId, name: 'Active Donor',
        source: { sourceAsset: { __materialIntakeAssetRef: songId } },
        selection: { fineLoopRange: { startSec: 2, durationSec: 0.5 } },
      },
      updatedAt: 1000,
    }],
  ]);

  // Select both donors AND currentEditor (without recovery)
  const sel = { ...env.selection.none(), donors: true, currentEditor: true };
  const plan = await env.station._test.selectionPlan(sel, null);
  const blob = await collectArchive(env.station, plan);

  // Full 10s stereo compacted = 2 * 240000 * 4 = 1.92 MB (down from 4.8 MB 5ch + 2 MB history = 6.8 MB!)
  assert.ok(blob.size < 2.2 * 1024 * 1024, `Compacted workspace+donor archive should be ~2 MB, got ${(blob.size / 1048576).toFixed(2)} MB`);

  const targetIdb = createFakeIndexedDB();
  const targetEnv = loadEnvironment({ idb: targetIdb });
  await targetEnv.station._test.applyArchive(targetEnv.station._test.source(blob), 'replace');
  const restored = dumpStore(targetIdb, 'xensonar-spectral-forge-material-intake-v1', 'records');
  assert.ok(restored.has(songId), 'workspace-referenced asset must keep its full ID');
  assert.equal(restored.get(songId).value.__xenCompactPcm, 'stereo-lr-v1');
  assert.equal(restored.get(songId).value.leftSamples.length, 240000, 'workspace audio must keep full 10s');
  assert.equal(restored.get(songId).value.__waveEditorW01.history, undefined, 'history stripped when recovery is unselected');
});

test('optimizeStorage() trims donor-only songs, compacts workspace/experiment PCM, and prunes orphans safely in IndexedDB', async () => {
  const idb = createFakeIndexedDB();
  const env = loadEnvironment({ idb });

  const donorSong = makeLegacyStereoSong(20, 24000, 'DonorSource.wav', 4 * 1024 * 1024);
  const donorSongId = 'asset:' + env.fingerprint(donorSong);
  const wsSong = makeLegacyStereoSong(8, 24000, 'WorkspaceSource.wav', 0);
  const wsSongId = 'asset:' + env.fingerprint(wsSong);
  const expSong = makeLegacyStereoSong(5, 24000, 'ExpSource.wav', 0);
  const expSongId = 'asset:' + env.fingerprint(expSong);

  seedStore(idb, 'xensonar-spectral-forge-material-intake-v1', 1, 'records', 'id', [
    [donorSongId, { id: donorSongId, value: donorSong, updatedAt: 1000 }],
    ['donor-library:preset:p1', {
      id: 'donor-library:preset:p1',
      value: {
        version: 'donor-library-v1', id: 'p1', assetId: donorSongId, name: 'Trim Me',
        source: { sourceAsset: { __materialIntakeAssetRef: donorSongId } },
        selection: { fineLoopRange: { startSec: 4, durationSec: 0.5 } },
      },
      updatedAt: 1000,
    }],
    [wsSongId, { id: wsSongId, value: wsSong, updatedAt: 1000 }],
    ['workspace:spectral-forge3', { id: 'workspace:spectral-forge3', value: { source: { sourceAsset: { __materialIntakeAssetRef: wsSongId } } }, updatedAt: 1000 }],
    ['asset:orphan-dead', { id: 'asset:orphan-dead', value: { monoSamples: new Float32Array(500_000), sampleRate: 24000 }, updatedAt: 500 }],
  ]);
  seedStore(idb, 'xensonar-spectral-forge-experiment-state', 1, 'records', 'id', [
    [expSongId, { id: expSongId, value: expSong, updatedAt: 1000 }],
  ]);

  const res = await env.station.optimizeStorage();
  assert.equal(res.trimmedDonors, 1);
  assert.equal(res.prunedOrphans, 1);
  assert.equal(res.compactedAssets, 2);
  assert.ok(res.savedBytes > 15 * 1024 * 1024, `Expected >15 MB freed, got ${(res.savedBytes / 1048576).toFixed(2)} MB`);

  const intakeMap = dumpStore(idb, 'xensonar-spectral-forge-material-intake-v1', 'records');
  assert.equal(intakeMap.has('asset:orphan-dead'), false, 'orphan deleted');
  assert.equal(intakeMap.has(donorSongId), false, 'old full-song donor asset replaced');
  assert.equal(intakeMap.get(wsSongId).value.__xenCompactPcm, 'stereo-lr-v1', 'workspace asset compacted in-place');
  assert.equal(intakeMap.get(wsSongId).value.leftSamples.length, 8 * 24000, 'workspace asset keeps full 8s');

  const loaded = await env.donorLib.donorLibrary.load('p1');
  assert.equal(loaded.source.sourceAsset.leftSamples.length, Math.round(0.5 * 24000));
  const offset = 4 * 24000;
  for (let i = 0; i < loaded.source.sourceAsset.leftSamples.length; i += 173) {
    assert.equal(loaded.source.sourceAsset.leftSamples[i], donorSong.leftSamples[offset + i]);
  }
});
