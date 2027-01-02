'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne, compileBundle, moduleNameForFile } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const { collectAudit } = require(path.join(ROOT, 'tools/arch_recombination_map.cjs'));

function createVmContext(extras = {}) {
  const ctx = vm.createContext({
    console,
    Math,
    Number,
    String,
    Boolean,
    Object,
    Array,
    Map,
    Set,
    WeakMap,
    Promise,
    Date,
    Error,
    TypeError,
    RangeError,
    DataView,
    ArrayBuffer,
    Uint8Array,
    Int32Array,
    Float32Array,
    Float64Array,
    TextEncoder,
    TextDecoder,
    JSON,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    setTimeout,
    clearTimeout,
    ...extras,
  });
  ctx.globalThis = ctx;
  ctx.window = ctx;
  return ctx;
}

function createFakeIdbDriver(options = {}) {
  const databases = new Map();
  let openCalls = 0;
  let closeCalls = 0;
  let nextOpenError = null;
  let nextWriteError = null;
  const openCallbacks = new Map();

  function makeReq(executor) {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        const val = executor();
        req.result = val;
        if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
      } catch (err) {
        req.error = err;
        if (typeof req.onerror === 'function') req.onerror({ target: req });
      }
    });
    return req;
  }

  function makeDbHandle(dbName, opts = {}) {
    if (!databases.has(dbName)) databases.set(dbName, new Map());
    const storesMap = databases.get(dbName);
    const handle = {
      name: dbName,
      closed: false,
      objectStoreNames: {
        contains: (name) => storesMap.has(name),
      },
      createObjectStore: (name, cfg = {}) => {
        if (!storesMap.has(name)) {
          storesMap.set(name, { keyPath: cfg.keyPath || null, rows: new Map() });
        }
        return storesMap.get(name);
      },
      close: () => {
        if (!handle.closed) {
          handle.closed = true;
          closeCalls += 1;
          if (typeof opts.onClose === 'function') opts.onClose(handle, { type: 'close' });
        }
      },
    };
    if (typeof opts.onUpgrade === 'function') {
      opts.onUpgrade(handle, { oldVersion: 0, newVersion: 1 }, null);
    }
    openCallbacks.set(dbName, { handle, opts });
    return handle;
  }

  const driver = {
    async open(dbName, _version, opts = {}) {
      openCalls += 1;
      if (nextOpenError) {
        const err = nextOpenError;
        nextOpenError = null;
        throw err;
      }
      return makeDbHandle(dbName, opts);
    },
    async tx(db, storeName, mode, run) {
      const storesMap = databases.get(db.name);
      const st = storesMap && storesMap.get(storeName);
      if (!st) {
        const e = new Error(`Object store not found: ${storeName}`);
        e.name = 'NotFoundError';
        throw e;
      }
      let result;
      let abortedErr = null;
      const storeApi = {
        get: (key) => makeReq(() => st.rows.get(key)),
        put: (value, key) =>
          makeReq(() => {
            if (mode !== 'readwrite') throw new Error('ReadOnlyError');
            if (nextWriteError) {
              const err = nextWriteError;
              nextWriteError = null;
              throw err;
            }
            const k = st.keyPath ? value[st.keyPath] : key;
            st.rows.set(k, value);
            return k;
          }),
        delete: (key) =>
          makeReq(() => {
            st.rows.delete(key);
          }),
        getAll: () => makeReq(() => Array.from(st.rows.values())),
        getAllKeys: () => makeReq(() => Array.from(st.rows.keys())),
      };
      const fakeTx = {
        objectStore: (name) => {
          assert.equal(name, storeName);
          return storeApi;
        },
        abort: () => {},
      };
      await new Promise((resolve, reject) => {
        let settled = false;
        const finish = (err) => {
          if (settled) return;
          settled = true;
          if (err) reject(err);
          else resolve();
        };
        const abortWith = (err) => {
          abortedErr = err instanceof Error ? err : new Error(String(err));
          finish(abortedErr);
        };
        try {
          run(
            fakeTx,
            (val) => {
              result = val;
            },
            abortWith
          );
          // Let microtask-based store requests settle
          setTimeout(() => {
            if (!settled) finish(abortedErr);
          }, 2);
        } catch (err) {
          finish(err);
        }
      });
      return result;
    },
  };

  return {
    driver,
    getStats: () => ({ openCalls, closeCalls, databases }),
    failNextOpen: (err) => {
      nextOpenError = err;
    },
    failNextWrite: (err) => {
      nextWriteError = err;
    },
    triggerVersionChange: (dbName) => {
      const rec = openCallbacks.get(dbName);
      if (rec && typeof rec.opts.onVersionChange === 'function') {
        rec.opts.onVersionChange(rec.handle);
      }
    },
  };
}

test('Runde 5: Unified __XenCore subbundle covers all 32 main-bundle TS modules and matches src/ts/index.ts', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
  const mainSection = manifest.sources.find((s) => s.id === 'js-010-main-bundle');
  assert.ok(mainSection, 'js-010-main-bundle must exist in source-manifest.json');

  const mainTsFiles = mainSection.files.filter((f) => f.endsWith('.ts'));
  assert.ok(mainTsFiles.length >= 32, `Expected >= 32 main-bundle TS files, got ${mainTsFiles.length}`);

  const barrelSrc = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  for (const rel of mainTsFiles) {
    const modKey = moduleNameForFile(rel);
    assert.match(
      barrelSrc,
      new RegExp(`export\\s+\\*\\s+as\\s+${modKey}\\s+from\\s+`),
      `src/ts/index.ts must export ${modKey} (${rel})`
    );
  }

  const bundleCode = compileBundle(
    mainTsFiles.map((f) => path.join(ROOT, f)),
    '__XenCore'
  );
  const ctx = createVmContext();
  vm.runInContext(bundleCode, ctx, { filename: '__XenCore.bundle.js' });

  assert.ok(ctx.__XenCore && typeof ctx.__XenCore === 'object', '__XenCore global must be defined');
  for (const rel of mainTsFiles) {
    const modKey = moduleNameForFile(rel);
    assert.ok(ctx.__XenCore[modKey], `__XenCore.${modKey} must be exported`);
    assert.equal(
      ctx[`__XenTs_${modKey}`],
      ctx.__XenCore[modKey],
      `__XenTs_${modKey} must alias __XenCore.${modKey}`
    );
  }

  // Verify index.html uses the unified __XenCore subbundle and stays well within budget
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('var __XenCore='), 'built index.html must contain unified var __XenCore= subbundle');
  const { indexHtmlMaxBytes } = require('../tools/arch_check.cjs').BUDGETS;
  assert.ok(Buffer.byteLength(html, 'utf8') <= indexHtmlMaxBytes, `index.html must stay under ${indexHtmlMaxBytes} bytes`);
});

test('Runde 5: Direct ES cross-module value imports work standalone without globalThis.__XenTs_* bridges', () => {
  // 1. melodicSampleMath -> localFieldCurves.sanitizeLocalField
  const msmCtx = createVmContext();
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/runtime/melodicSampleMath.ts')), msmCtx);
  assert.equal(msmCtx.__XenTs_localFieldCurves, undefined, 'No global __XenTs_localFieldCurves required');
  const meta = msmCtx.__XenTs_melodicSampleMath.projectSampleMetadata({
    id: 'smp-1',
    name: 'Test',
    baseHz: 220,
    durationSec: 1.5,
    createdAt: 1000,
    sizeBytes: 4096,
    tempoPitchLinked: true,
    playbackDurationSec: 1.5,
    volumeEnvelope: {
      enabled: true,
      range: { startRatio: 0, endRatio: 1 },
      edgeHandles: { left: 0, right: 0 },
      baseCurve: { kind: 'linear' },
      deformation: { resolution: 16, curve: [0, 0.5, 0], interior: [0, 0.5, 0], xOffsets: [0, 0, 0], smoothing: 0.4 },
    },
  });
  assert.ok(meta.volumeEnvelope, 'Direct sanitizeLocalField import must sanitize volumeEnvelope');
  assert.equal(meta.volumeEnvelope.enabled, true);
  assert.equal(meta.volumeEnvelope.interpreterKind, 'dynamic-fade');

  // 2. spectralArchiveCodec -> workspacePackageCodec.encodeArrayBufferToBase64 + spectralGridRaster.buildSpectralFeatureLayers
  const sacCtx = createVmContext();
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/runtime/spectralArchiveCodec.ts')), sacCtx);
  assert.equal(sacCtx.__XenTs_workspacePackageCodec, undefined, 'No global __XenTs_workspacePackageCodec required');
  assert.equal(sacCtx.__XenTs_spectralGridRaster, undefined, 'No global __XenTs_spectralGridRaster required');
  const encoded = sacCtx.__XenTs_spectralArchiveCodec.encodeFloat32Base64(new Float32Array([0.25, -0.5, 1.0]));
  assert.equal(encoded.encoding, 'f32-base64-v1');
  const decoded = sacCtx.__XenTs_spectralArchiveCodec.decodeFloat32Base64(encoded);
  assert.deepEqual(Array.from(decoded), [0.25, -0.5, 1.0]);

  // 3. residentNodeTuning -> coreContracts.createPitchSpec
  const rntCtx = createVmContext();
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/nodal/residentNodeTuning.ts')), rntCtx);
  assert.equal(rntCtx.__XenContracts, undefined, 'No global __XenContracts required');
  const spec = rntCtx.__XenTs_residentNodeTuning.buildResidentPitchSpec({
    baseFreq: 220,
    system: 'ji',
    step: { ratio: 1.5, cents: 701.955, label: '3/2', step: 1, systemStep: 1 },
  });
  assert.ok(Object.isFrozen(spec));
  assert.equal(spec.authority, 'ratio');
  assert.ok(Math.abs(spec.hz - 330) < 1e-6);
});

test('Runde 4: versionedStore v2 XEN_IDB_CATALOG matches 100% of audited IndexedDB databases', () => {
  const ctx = createVmContext();
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/runtime/versionedStore.ts')), ctx);
  const vs = ctx.__XenTs_versionedStore;
  assert.equal(vs.VERSIONED_STORE_SCHEMA_REVISION, 2);
  assert.ok(Array.isArray(vs.XEN_IDB_CATALOG));

  const audit = collectAudit();
  for (const db of audit.idbInventory) {
    const desc = vs.getIdbDescriptor(db.name);
    assert.ok(desc, `XEN_IDB_CATALOG must contain audited database ${db.name}`);
    assert.equal(desc.category, db.category, `Category mismatch for ${db.name}`);
    assert.ok(Array.isArray(desc.stores) && desc.stores.length >= 1, `${db.name} must list >= 1 object store`);
  }

  assert.equal(vs.listIdbCatalogByCategory('active-core').length, 10);
  assert.equal(vs.listIdbCatalogByCategory('forge-and-material').length, 9);
  assert.equal(vs.listIdbCatalogByCategory('spool-or-long-pcm').length, 3);
  assert.equal(vs.listIdbCatalogByCategory('historical-melodic-layer').length, 2);
});

test('Runde 4: classifyStorageError & estimateStorageHeadroom handle Quota/Blocked/Unavailable/Abort cleanly', async () => {
  const ctx = createVmContext();
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/runtime/versionedStore.ts')), ctx);
  const vs = ctx.__XenTs_versionedStore;

  const q1 = vs.classifyStorageError({ name: 'QuotaExceededError', message: 'Quota exceeded', code: 22 });
  assert.equal(q1.kind, 'quota');
  assert.equal(q1.retryable, false);

  const b1 = vs.classifyStorageError(new Error('IndexedDB upgrade blocked by another tab'));
  assert.equal(b1.kind, 'blocked');
  assert.equal(b1.retryable, true);

  const u1 = vs.classifyStorageError(new Error('IndexedDB unavailable in private mode'));
  assert.equal(u1.kind, 'unavailable');

  const a1 = vs.classifyStorageError({ name: 'AbortError', message: 'Transaction aborted' });
  assert.equal(a1.kind, 'abort');
  assert.equal(a1.retryable, true);

  const okHeadroom = await vs.estimateStorageHeadroom({
    estimate: async () => ({ usage: 100, quota: 1000 }),
  });
  assert.equal(okHeadroom.supported, true);
  assert.equal(okHeadroom.pressure, 'ok');
  assert.equal(okHeadroom.remainingBytes, 900);

  const warnHeadroom = await vs.estimateStorageHeadroom({
    estimate: async () => ({ usage: 800, quota: 1000 }),
  });
  assert.equal(warnHeadroom.pressure, 'warn');

  const critHeadroom = await vs.estimateStorageHeadroom({
    estimate: async () => ({ usage: 950, quota: 1000 }),
  });
  assert.equal(critHeadroom.pressure, 'critical');

  const unsupported = await vs.estimateStorageHeadroom(null);
  assert.equal(unsupported.supported, false);
  assert.equal(unsupported.pressure, 'unknown');
});

test('Runde 4: createIdbStore manages connection caching, versionchange reset, codecs, quota errors, desktop sync, and DualStore adoption', async () => {
  const dispatched = [];
  class FakeCustomEvent {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  }
  const ctx = createVmContext({
    CustomEvent: FakeCustomEvent,
    dispatchEvent: (ev) => dispatched.push(ev),
  });
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/runtime/versionedStore.ts')), ctx);
  const vs = ctx.__XenTs_versionedStore;

  const fake = createFakeIdbDriver();
  const seenErrors = [];
  const store = vs.createIdbStore({
    owner: 'forge-dual-donor',
    dbName: 'xensonar-dual-donor-material-f35636',
    storeName: 'sessions',
    driver: fake.driver,
    desktopSyncEvent: 'xensonar:material-updated',
    encode: (val) => ({ ...val, encodedByV2: true }),
    decode: (raw) => ({ ...raw, decodedByV2: true }),
    onError: (err, op) => seenErrors.push({ kind: err.kind, op }),
  });

  // Write + read roundtrip with cached connection
  await store.put('current', { slot: 'A', gain: 0.75 });
  const loaded = await store.get('current');
  assert.equal(loaded.slot, 'A');
  assert.equal(loaded.encodedByV2, true);
  assert.equal(loaded.decodedByV2, true);
  assert.equal(fake.getStats().openCalls, 1, 'keepOpen=true should reuse cached IDB connection');
  assert.equal(dispatched.length, 1, 'readwrite commit should emit desktopSyncEvent');
  assert.equal(dispatched[0].type, 'xensonar:material-updated');

  const health1 = store.health();
  assert.equal(health1.category, 'forge-and-material');
  assert.equal(health1.isOpen, true);
  assert.equal(health1.writesCommitted, 1);

  // Versionchange resets cache so next call opens cleanly
  fake.triggerVersionChange('xensonar-dual-donor-material-f35636');
  assert.equal(store.health().isOpen, false);
  const keys = await store.listKeys();
  assert.deepEqual(keys, ['current']);
  assert.equal(fake.getStats().openCalls, 2);

  // Quota error handled cleanly via writeSafe
  const quotaErr = new Error('Disk full');
  quotaErr.name = 'QuotaExceededError';
  fake.failNextWrite(quotaErr);
  const res = await store.writeSafe('current', { slot: 'B' });
  assert.equal(res.ok, false);
  assert.equal(res.error.kind, 'quota');
  assert.equal(seenErrors.at(-1).kind, 'quota');

  // Delete + getAll
  await store.delete('current');
  assert.deepEqual(Array.from(await store.getAll()), []);

  // keepOpen: false closes DB after every operation (Fractalia pattern)
  const ephemeral = vs.createIdbStore({
    owner: 'fractalia-experiments',
    dbName: 'xensonar.fractalia.material-experiments',
    storeName: 'states',
    keepOpen: false,
    driver: fake.driver,
  });
  const closesBefore = fake.getStats().closeCalls;
  await ephemeral.put('latest', { schema: 'xensonar.fractalia-material-experiment', version: 1 });
  assert.equal(fake.getStats().closeCalls, closesBefore + 1, 'keepOpen=false must close connection after tx');
  const epRead = await ephemeral.readSafe('latest');
  assert.equal(epRead.ok, true);
  assert.equal(epRead.value.version, 1);

  // Real production adoption check: src/forge/dual/02_session_store.js
  ctx.__XenIDB = fake.driver;
  const dualSrc = fs.readFileSync(path.join(ROOT, 'src/forge/dual/02_session_store.js'), 'utf8');
  vm.runInContext(dualSrc + '\nglobalThis.__DualExport = __F35636DualStore;', ctx);
  await ctx.__DualExport.write({
    sources: {
      A: { name: 'A.wav', samples: new Float32Array([0.1, -0.2, 0.3]) },
      B: null,
    },
  });
  const dualLoaded = await ctx.__DualExport.read();
  assert.equal(dualLoaded.sources.A.name, 'A.wav');
  assert.deepEqual(Array.from(dualLoaded.sources.A.samples).map((n) => Number(n.toFixed(2))), [0.1, -0.2, 0.3]);
  assert.equal(ctx.__DualExport.health().dbName, 'xensonar-dual-donor-material-f35636');
});
