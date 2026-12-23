'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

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
  const dbs = new Map(); // name -> { name, version, stores: Map<storeName, { name, keyPath, autoIncrement, indexes, data: Map<jsonKey, { key, value }> }> }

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
      put(value, explicitKey) {
        return makeReq(() => {
          const k = storeDef.keyPath == null ? explicitKey : extractKey(value, storeDef.keyPath);
          storeDef.data.set(JSON.stringify(k), { key: k, value });
          return k;
        });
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
        });
      },
      clear() {
        return makeReq(() => { storeDef.data.clear(); });
      },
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
      openKeyCursor(range = null) {
        return this.openCursor(range);
      },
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
      transaction(storeName, mode = 'readonly') {
        const txObj = {
          db: { name: def.name },
          mode,
          oncomplete: null,
          onabort: null,
          onerror: null,
          error: null,
          aborted: false,
          abort() {
            this.aborted = true;
            queueMicrotask(() => this.onabort?.({ target: this }));
          },
          objectStore(name) {
            const s = def.stores.get(name);
            if (!s) throw new Error('Missing store ' + name);
            return makeStoreHandle(s, txObj);
          },
        };
        setTimeout(() => {
          if (!txObj.aborted) txObj.oncomplete?.({ target: txObj });
        }, 0);
        return txObj;
      },
      close() {},
      onversionchange: null,
    };
  }

  return {
    _dbs: dbs,
    async databases() {
      return Array.from(dbs.values()).map((d) => ({ name: d.name, version: d.version }));
    },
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
        const handle = makeDBHandle(def);
        req.result = handle;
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
  if (!s) return [];
  return Array.from(s.data.values()).map((e) => [e.key, e.value]);
}

function loadStation(overrides = {}) {
  const selCode = fs.readFileSync(path.join(__dirname, '..', 'src/package_station/02_export_selection.js'), 'utf8');
  const pkgCode = fs.readFileSync(path.join(__dirname, '..', 'src/package_station/01_binary_archive.js'), 'utf8');
  const fakeIDB = overrides.indexedDB ?? createFakeIndexedDB();
  const localStorage = overrides.localStorage ?? makeStorage();
  const sessionStorage = overrides.sessionStorage ?? makeStorage();
  let reloads = 0;
  const alerts = [];
  const confirms = [];
  const primCode = fs.readFileSync(path.join(__dirname, '..', 'src/audio/00_dsp_primitives.js'), 'utf8');
  const idbBox = {};
  vm.runInNewContext(primCode, idbBox);
  const env = {
    indexedDB: fakeIDB,
    __XenIDB: idbBox.__XenIDB,
    localStorage,
    sessionStorage,
    navigator: {},
    location: { reload() { reloads++; } },
    confirm(msg) { confirms.push(msg); return overrides.confirmResult ?? true; },
    alert(msg) { alerts.push(msg); },
    __XEN_PACKAGE_STATION_TEST__: true,
  };
  const factory = new Function(
    'IDBKeyRange',
    `${selCode}\n${pkgCode}\nreturn { selection: __XenPackageSelection41, create: __createXenPackageStation4 };`
  );
  const { selection, create } = factory(FakeIDBKeyRange);
  const station = create(env);
  return {
    station,
    selection,
    idb: fakeIDB,
    localStorage,
    sessionStorage,
    get reloads() { return reloads; },
    alerts,
    confirms,
    env,
  };
}

function makeMemorySink() {
  const parts = [];
  return {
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
}

test('selective Figure-Projekte export never leaks unrelated DBs/localStorage and encodes compactly', async () => {
  const env = loadStation();

  // Create a 2 MB backing buffer and take ONLY a 128-float (512-byte) subarray view
  const hugeBacking = new Float32Array(512 * 1024);
  for (let i = 0; i < 128; i++) hugeBacking[1024 + i] = i * 0.25;
  const smallSlice = hugeBacking.subarray(1024, 1024 + 128);
  const densePlainArray = Array.from({ length: 2000 }, (_, i) => i * 0.5);

  const figureProject = {
    id: 'fig-1',
    name: 'My Figure',
    presetId: 'emilia-nodal-carrier',
    bodyId: 'neutral-body',
    engineId: 'harmonic-xplore-natural-ribbon',
    stateKey: 'current',
    envelope: densePlainArray,
    spectralSlice: smallSlice,
  };

  seedStore(env.idb, 'xensonar-spectral-forge-projects', 1, 'forgeProjects', 'id', [['fig-1', figureProject]]);
  seedStore(env.idb, 'xensonar-material-library', 1, 'materials', 'id', [['mat-giant', { id: 'mat-giant', name: 'Giant Mat', blob: new Blob([new Uint8Array(200000)]) }]]);
  seedStore(env.idb, 'xensonar-melodic-samples', 3, 'samples', 'id', [['smp-giant', { id: 'smp-giant', name: 'Giant Sample', blob: new Blob([new Uint8Array(200000)]) }]]);
  seedStore(env.idb, 'xensonar-master-long-sessions-v1', 1, 'sessions', 'id', [['long-1', { id: 'long-1', pcm: new Uint8Array(200000) }]]);
  seedStore(env.idb, 'xensonar-spectral-forge-material-intake-v1', 1, 'entries', null, [
    ['asset:giant-pcm', { pcm: new Float32Array(100000) }],
    ['donor-library:preset:other', { name: 'Other Donor', pcm: new Float32Array(50000) }],
  ]);
  seedStore(env.idb, 'xensonar-multitrack-v1', 1, 'projects', null, [['current', { tracks: [{ clips: [{ materialId: 'mat-giant' }] }] }]]);

  // Seed localStorage meta-sessions containing matching generic IDs that previously caused viral leakage
  env.localStorage.setItem('xensonar.meta-sessions.v2', JSON.stringify({
    saved: [
      { id: 'emilia-nodal-carrier', name: 'Session A', sampleRef: 'sample:smp-giant', materialId: 'mat-giant' },
      { id: 'neutral-body', name: 'Session B' },
    ],
    items: [{ id: 'current', name: 'Active' }],
  }));

  const onlyFigure = { ...env.selection.none(), figureProjects: true };
  const plan = await env.station._test.selectionPlan(onlyFigure, { main: { big: true }, melodic: { big: true } });

  assert.equal(plan.rows.length, 1, 'Only the single Figure project should be selected');
  assert.equal(plan.rows[0].db, 'xensonar-spectral-forge-projects');
  assert.equal(plan.rows[0].key, 'fig-1');
  assert.equal(plan.local.local.length, 0, 'No localStorage entries should leak into Figure-Projekte');
  assert.equal(plan.local.session.length, 0);
  assert.deepEqual(plan.summary.dependencyCategories, []);

  // Write archive and check compact byte size (should be ~18 KB, nowhere near 2 MB or 230 KB!)
  const blob = await env.station._test.writeArchive(makeMemorySink(), null, () => {}, plan);
  assert.ok(blob.size < 30 * 1024, `Expected compact archive < 30 KB, got ${blob.size} bytes`);

  // Verify lossless round-trip of the Figure project
  const decodedRows = [];
  await env.station._test.walk(env.station._test.source(blob), {
    record: async (row) => decodedRows.push(row),
  });
  assert.equal(decodedRows.length, 1);
  const restored = decodedRows[0].value;
  assert.equal(restored.id, 'fig-1');
  assert.equal(restored.name, 'My Figure');
  assert.equal(restored.envelope.length, 2000);
  assert.equal(restored.envelope[1999], 999.5);
  assert.ok(restored.spectralSlice instanceof Float32Array);
  assert.equal(restored.spectralSlice.length, 128);
  assert.equal(restored.spectralSlice.buffer.byteLength, 128 * 4, 'Subarray should not carry the 2 MB parent buffer');
  assert.equal(restored.spectralSlice[127], 127 * 0.25);
});

test('selectionPlan still follows explicit typed dependencies (sample:, drumConfigId, nodal:, materialId)', async () => {
  const env = loadStation();
  seedStore(env.idb, 'xensonar-melodic-samples', 3, 'samples', 'id', [
    ['kick-1', { id: 'kick-1', name: 'Kick' }],
    ['unrelated-sample', { id: 'unrelated-sample', name: 'Unused' }],
  ]);
  seedStore(env.idb, 'xensonar-drum-config-library', 1, 'drumConfigs', 'id', [
    ['drum-1', { id: 'drum-1', name: 'Kit 1' }],
    ['drum-unused', { id: 'drum-unused', name: 'Unused Kit' }],
  ]);
  seedStore(env.idb, 'xensonar-material-library', 1, 'materials', 'id', [
    ['mat-1', { id: 'mat-1', name: 'Used Mat' }],
    ['mat-unused', { id: 'mat-unused', name: 'Unused Mat' }],
  ]);
  env.localStorage.setItem('xensonar.nodal.instruments.v1', JSON.stringify([{ id: 'my-nodal', name: 'Nodal 1' }]));
  env.localStorage.setItem('xensonar.meta-sessions.v2', JSON.stringify({ saved: [{ id: 'sess-1', name: 'Unrelated Session' }], items: [] }));
  env.localStorage.setItem('xensonar-melodic-loop-projects-v1', JSON.stringify([
    {
      id: 'mel-1',
      name: 'Track 1',
      drumConfigId: 'drum-1',
      materialId: 'mat-1',
      tracks: [{ source: 'sample:kick-1', instrumentId: 'nodal:my-nodal@3' }],
    },
  ]));

  const onlyMelodic = { ...env.selection.none(), melodicProjects: true };
  const plan = await env.station._test.selectionPlan(onlyMelodic, null);

  const rowKeys = plan.rows.map((r) => `${r.db}:${r.key}`).sort();
  assert.deepEqual(rowKeys, [
    'xensonar-drum-config-library:drum-1',
    'xensonar-material-library:mat-1',
    'xensonar-melodic-samples:kick-1',
  ]);
  const localKeys = plan.local.local.map(([k]) => k).sort();
  assert.deepEqual(localKeys, [
    'xensonar-melodic-loop-projects-v1',
    'xensonar.nodal.instruments.v1',
  ]);
});

test('encode/decode round-trips special JS types, shared refs, aliased views, and dense special floats losslessly', async () => {
  const env = loadStation();
  const sharedObj = { label: 'shared', n: 42 };
  const sharedBuf = new ArrayBuffer(16);
  const viewA = new Uint32Array(sharedBuf, 0, 2);
  const viewB = new Uint32Array(sharedBuf, 8, 2);
  viewA[0] = 111; viewA[1] = 222; viewB[0] = 333; viewB[1] = 444;
  const denseWithSpecials = Array.from({ length: 80 }, (_, i) => i);
  denseWithSpecials[0] = -0;
  denseWithSpecials[1] = NaN;
  denseWithSpecials[2] = Infinity;
  denseWithSpecials[3] = -Infinity;

  const payload = {
    pure: { ok: true, nums: [1, 2, 3], text: 'Tüftelpaket 🎵' },
    negZero: -0,
    undef: undefined,
    big: 9007199254740993n,
    date: new Date('2026-11-29T12:00:00.000Z'),
    re: /xen\d+/gi,
    map: new Map([['k', 123]]),
    set: new Set(['a', 'b']),
    ref1: sharedObj,
    ref2: sharedObj,
    viewA,
    viewB,
    denseWithSpecials,
    blob: new Blob(['hello-audio'], { type: 'audio/wav' }),
  };

  const sink = makeMemorySink();
  const w = await env.station._test.writer(sink);
  await env.station._test.encode(w, payload);
  const archive = await w.finish();

  const r = env.station._test.reader(env.station._test.source(archive));
  await r.init();
  const out = await env.station._test.decode(r, true);

  assert.deepEqual(JSON.parse(JSON.stringify(out.pure)), payload.pure);
  assert.ok(Object.is(out.negZero, -0));
  assert.equal(out.undef, undefined);
  assert.equal(Object.hasOwn(out, 'undef'), true);
  assert.equal(out.big, 9007199254740993n);
  assert.equal(out.date.toISOString(), '2026-11-29T12:00:00.000Z');
  assert.equal(out.re.source, 'xen\\d+');
  assert.equal(out.re.flags, 'gi');
  assert.equal(out.map.get('k'), 123);
  assert.deepEqual(Array.from(out.set), ['a', 'b']);
  assert.equal(out.ref1, out.ref2, 'Shared object identity must be preserved');
  assert.equal(out.viewA.buffer, out.viewB.buffer, 'Aliased TypedArray views must keep shared buffer');
  assert.deepEqual(Array.from(out.viewA), [111, 222]);
  assert.deepEqual(Array.from(out.viewB), [333, 444]);
  assert.ok(Object.is(out.denseWithSpecials[0], -0));
  assert.ok(Number.isNaN(out.denseWithSpecials[1]));
  assert.equal(out.denseWithSpecials[2], Infinity);
  assert.equal(out.denseWithSpecials[3], -Infinity);
  assert.equal(await out.blob.text(), 'hello-audio');
});

test('selective .xenpack applyArchive supports Replace, Additive (merge), and Differential modes cleanly', async () => {
  // Build a selective Figure-Projekte archive from Browser A
  const srcEnv = loadStation();
  seedStore(srcEnv.idb, 'xensonar-spectral-forge-projects', 1, 'forgeProjects', 'id', [
    ['fig-shared', { id: 'fig-shared', name: 'Shared Fig', rev: 2 }],
    ['fig-renamed-id', { id: 'fig-renamed-id', name: 'Solar Bell', rev: 9 }],
    ['fig-new', { id: 'fig-new', name: 'Brand New', rev: 1 }],
  ]);
  const plan = await srcEnv.station._test.selectionPlan({ ...srcEnv.selection.none(), figureProjects: true }, null);
  const selectiveArchive = await srcEnv.station._test.writeArchive(makeMemorySink(), null, () => {}, plan);

  function makeTargetBrowser() {
    const dst = loadStation();
    seedStore(dst.idb, 'xensonar-spectral-forge-projects', 1, 'forgeProjects', 'id', [
      ['fig-shared', { id: 'fig-shared', name: 'Shared Fig', rev: 1 }],
      ['fig-old-id', { id: 'fig-old-id', name: 'Solar Bell', rev: 3 }],
      ['fig-local-only', { id: 'fig-local-only', name: 'Local Only', rev: 1 }],
    ]);
    seedStore(dst.idb, 'xensonar-material-library', 1, 'materials', 'id', [
      ['mat-keep', { id: 'mat-keep', name: 'Untouched Material' }],
    ]);
    dst.localStorage.setItem('xensonar.meta-sessions.v2', JSON.stringify({ saved: [{ id: 's-keep', name: 'Keep Session' }], items: [] }));
    return dst;
  }

  // 1. Additive (merge)
  {
    const dst = makeTargetBrowser();
    await dst.station._test.applyArchive(dst.station._test.source(selectiveArchive), 'merge');
    const figs = Object.fromEntries(dumpStore(dst.idb, 'xensonar-spectral-forge-projects', 'forgeProjects'));
    assert.equal(figs['fig-shared'].rev, 1, 'Additive must keep existing entry with same ID');
    assert.ok(figs['fig-old-id'], 'Additive must keep existing entry with same name but different ID');
    assert.ok(figs['fig-renamed-id'], 'Additive adds new ID');
    assert.ok(figs['fig-new'], 'Additive adds brand new item');
    assert.ok(figs['fig-local-only'], 'Additive keeps unrelated local Figure project');
    assert.equal(dumpStore(dst.idb, 'xensonar-material-library', 'materials').length, 1, 'Unrelated materials untouched');
  }

  // 2. Differential
  {
    const dst = makeTargetBrowser();
    await dst.station._test.applyArchive(dst.station._test.source(selectiveArchive), 'differential');
    const figs = Object.fromEntries(dumpStore(dst.idb, 'xensonar-spectral-forge-projects', 'forgeProjects'));
    assert.equal(figs['fig-shared'].rev, 2, 'Differential updates matching ID');
    assert.equal(figs['fig-old-id'], undefined, 'Differential replaces matching-name entry');
    assert.equal(figs['fig-renamed-id'].rev, 9, 'Differential stores incoming matching-name entry');
    assert.ok(figs['fig-new'], 'Differential adds new entry');
    assert.ok(figs['fig-local-only'], 'Differential keeps non-matching local Figure project');
    assert.equal(dumpStore(dst.idb, 'xensonar-material-library', 'materials').length, 1, 'Unrelated materials untouched');
  }

  // 3. Replace (selective scope replaces ONLY Figure-Projekte, keeping unrelated categories!)
  {
    const dst = makeTargetBrowser();
    await dst.station._test.applyArchive(dst.station._test.source(selectiveArchive), 'replace');
    const figs = Object.fromEntries(dumpStore(dst.idb, 'xensonar-spectral-forge-projects', 'forgeProjects'));
    assert.deepEqual(Object.keys(figs).sort(), ['fig-new', 'fig-renamed-id', 'fig-shared']);
    assert.equal(dumpStore(dst.idb, 'xensonar-material-library', 'materials').length, 1, 'Selective Replace keeps unrelated materials');
    assert.ok(dst.localStorage.getItem('xensonar.meta-sessions.v2'), 'Selective Replace keeps unrelated sessions');
  }
});

test('complete .xenpack importFiles + boot supports merge (Additive) and differential without rejecting non-replace modes', async () => {
  const src = loadStation();
  seedStore(src.idb, 'xensonar-spectral-forge-projects', 1, 'forgeProjects', 'id', [
    ['fig-a', { id: 'fig-a', name: 'Alpha', rev: 2 }],
    ['fig-b', { id: 'fig-b', name: 'Beta', rev: 1 }],
  ]);
  src.localStorage.setItem('xensonar-melodic-loop-projects-v1', JSON.stringify([
    { id: 'm1', name: 'Loop 1', bpm: 140 },
    { id: 'm2', name: 'Loop 2', bpm: 120 },
  ]));
  src.localStorage.setItem('xensonar.ui.theme', 'incoming-setting');
  const fullBlob = await src.station._test.writeArchive(makeMemorySink(), null, () => {}, null);
  const fullFile = Object.assign(fullBlob, { name: 'full_backup.xenpack' });

  for (const mode of ['merge', 'differential']) {
    const dst = loadStation();
    seedStore(dst.idb, 'xensonar-spectral-forge-projects', 1, 'forgeProjects', 'id', [
      ['fig-a', { id: 'fig-a', name: 'Alpha', rev: 1 }],
      ['fig-local', { id: 'fig-local', name: 'Local', rev: 1 }],
    ]);
    dst.localStorage.setItem('xensonar-melodic-loop-projects-v1', JSON.stringify([
      { id: 'm1', name: 'Loop 1', bpm: 90 },
      { id: 'm-local', name: 'Local Loop', bpm: 100 },
    ]));
    dst.localStorage.setItem('xensonar.ui.theme', 'local-setting');

    // importFiles must NOT reject merge/differential!
    await dst.station.importFiles([fullFile], mode);
    assert.equal(dst.reloads, 1);
    const journal = JSON.parse(dst.localStorage.getItem(dst.station._test.JOURNAL));
    assert.equal(journal.mode, mode);

    // Simulate reload boot()
    await dst.station.boot();
    assert.equal(dst.localStorage.getItem(dst.station._test.JOURNAL), null);
    assert.equal(dst.alerts.length, 0);

    const figs = Object.fromEntries(dumpStore(dst.idb, 'xensonar-spectral-forge-projects', 'forgeProjects'));
    assert.ok(figs['fig-local'], `${mode} keeps local Figure project`);
    assert.ok(figs['fig-b'], `${mode} adds incoming Figure project`);
    assert.equal(figs['fig-a'].rev, mode === 'merge' ? 1 : 2);

    const melodic = JSON.parse(dst.localStorage.getItem('xensonar-melodic-loop-projects-v1'));
    const byId = Object.fromEntries(melodic.map((x) => [x.id, x]));
    assert.ok(byId['m-local'], `${mode} preserves local Melodic project`);
    assert.ok(byId['m2'], `${mode} adds incoming Melodic project`);
    assert.equal(byId['m1'].bpm, mode === 'merge' ? 90 : 140);

    assert.equal(dst.localStorage.getItem('xensonar.ui.theme'), mode === 'merge' ? 'local-setting' : 'incoming-setting');
  }
});
