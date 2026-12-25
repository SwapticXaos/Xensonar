'use strict';
// Regressions from the TypeScript audit of 2026-12-25:
//   1. the boundary shadow ledger must be reachable from the app's module scope, not only from a vm global;
//   2. XEN_IDB_CATALOG must describe the databases the app really creates (version, stores, desktop mirroring);
//   3. a build without esbuild must stop instead of writing a broken page;
//   4. versionedStore: failed first write, unserializable values, close() while opening.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const { compileOne, compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function loadVersionedStore(extras = {}) {
  const ctx = vm.createContext({ console, Promise, setTimeout, queueMicrotask, ...extras });
  vm.runInContext(compileOne(path.join(ROOT, 'src/ts/runtime/versionedStore.ts')), ctx);
  return ctx.__XenTs_versionedStore;
}

// ---------------------------------------------------------------- 1. shadow ledger in module scope

test('shadow ledger is reachable on globalThis when the bundle runs in module scope', () => {
  const bundle = compileBundle(
    ['src/ts/core/units.ts', 'src/ts/runtime/roomBus.ts', 'src/ts/runtime/coreContracts.ts', 'src/ts/runtime/versionedStore.ts']
      .map((f) => path.join(ROOT, f)),
    '__XenCore'
  );
  const ctx = vm.createContext({ console, Promise, setTimeout, clearTimeout, performance, AbortController, DOMException });
  ctx.window = ctx;
  // The page loads the main bundle as <script type="module">: top-level `var` does not become a property of globalThis.
  vm.runInContext(`(function(){\n${bundle}\n${read('src/startup/02_runtime_hygiene.js')}\n})()`, ctx);

  assert.equal(ctx.__XenCore, undefined, 'precondition: the wrapper behaves like module scope');
  const units = ctx.__XenTs_units;
  assert.equal(typeof units?.recordBoundaryShadow, 'function', 'room boundaries read globalThis.__XenTs_units');
  units.recordBoundaryShadow('test.ok', { ok: true });
  units.recordBoundaryShadow('test.bad', { ok: false, reason: 'drift' });
  const snap = ctx.__XenRuntimeHygiene.boundaryShadow();
  assert.equal(snap.totalChecked, 2);
  assert.equal(snap.totalMismatches, 1);
  assert.equal(snap.byBoundary['test.bad'].lastReason, 'drift');
});

test('every globalThis.__XenTs_* read in src has an assignment on globalThis', () => {
  const reads = new Map();
  const assigned = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.js$/.test(e.name)) {
        const src = fs.readFileSync(p, 'utf8');
        for (const m of src.matchAll(/(?:globalThis|window|self)\)?\.(__XenTs_\w+)(\s*=(?!=))?/g)) {
          if (m[2]) assigned.add(m[1]);
          else reads.set(m[1], path.relative(ROOT, p));
        }
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.ok(reads.has('__XenTs_units'), 'precondition: the scan sees the shadow call sites');
  const dead = [...reads].filter(([name]) => !assigned.has(name));
  assert.deepEqual(dead, [], 'the main bundle is a module: these reads are always undefined in the page');
});

// ---------------------------------------------------------------- 2. IndexedDB catalog

test('XEN_IDB_CATALOG lists exactly the databases, versions and stores the app creates', () => {
  const { collectIdbInventory } = require(path.join(ROOT, 'tools/idb_inventory.cjs'));
  const real = collectIdbInventory();
  assert.ok(real.length >= 23, 'precondition: the source scan finds the databases');
  for (const r of real) assert.equal(r.versions.length, 1, `${r.name} is opened with different versions: ${r.versions}`);

  const catalog = loadVersionedStore().XEN_IDB_CATALOG;
  const shape = (rows) =>
    Object.fromEntries(rows.map((r) => [r.name ?? r.dbName, `v${r.version} ${[...r.stores].sort().join(',')}`]).sort());
  assert.deepEqual(shape(catalog), shape(real));
});

test('XEN_IDB_CATALOG knows every database of the package station and its desktop mirroring', () => {
  const vs = loadVersionedStore();
  const selectionSrc = read('src/package_station/02_export_selection.js');
  const ctx = vm.createContext({});
  vm.runInContext(selectionSrc + '\nglobalThis.sel=__XenPackageSelection41;', ctx);

  for (const [, name] of selectionSrc.matchAll(/db==='(xensonar[^']+)'/g))
    assert.ok(vs.getIdbDescriptor(name), `package station exports ${name}, the catalog must list it`);

  const internal = new Set(
    read('src/package_station/03_desktop_library_sync.js')
      .match(/INTERNAL_CATS = new Set\(\[([^\]]+)\]\)/)[1]
      .match(/[A-Za-z]+/g)
  );
  for (const d of vs.XEN_IDB_CATALOG) {
    const temporary = d.retention === 'ephemeral-spool';
    const mirrored = !temporary && d.stores.some((s) => !internal.has(ctx.sel.recordCategory(d.dbName, s, 'x')));
    assert.equal(d.desktopSyncable, mirrored, `${d.dbName}: desktopSyncable must match the desktop library sync`);
  }
  assert.equal(vs.getIdbDescriptor('xensonar-melodic-compact-v1').retention, 'persistent', 'autosave writes here');
});

// ---------------------------------------------------------------- 3. build without esbuild

test('build without esbuild stops with an instruction and writes no page', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-no-esbuild-'));
  try {
    const hook = path.join(tmp, 'no-esbuild.cjs');
    fs.writeFileSync(
      hook,
      `const M=require('node:module'),r=M._resolveFilename;
M._resolveFilename=function(q,...a){if(/(^|\\/)esbuild$/.test(q)){const e=new Error("Cannot find module '"+q+"'");e.code='MODULE_NOT_FOUND';throw e}return r.call(this,q,...a)};`
    );
    const env = { ...process.env, NODE_OPTIONS: `--require ${hook}` };
    const run = (args, input) =>
      spawnSync(process.execPath, args, { cwd: ROOT, env, input, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

    const single = run(['tools/ts_module.cjs', 'src/ts/runtime/melodicSampleMath.ts']);
    assert.notEqual(single.status, 0, 'a module with imports cannot be compiled without esbuild');
    assert.match(single.stderr, /npm ci --prefix tools\/slim/);

    const compact = run(['tools/minify.cjs'], '<script>var a = 1;</script>');
    assert.notEqual(compact.status, 0, 'an uncompacted page must not pass as the delivery build');
    assert.match(compact.stderr, /npm ci --prefix tools\/slim/);

    // --check is the read-only form of the full build: it must fail at the compiler, not at a page comparison.
    const full = run(['tools/build.cjs', '--check']);
    assert.notEqual(full.status, 0);
    assert.match(full.stderr, /npm ci --prefix tools\/slim/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------- 4. versionedStore

function memoryStorage(overrides = {}) {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    ...overrides,
  };
}
const numberStore = (vs, storage, serialize = (n) => ({ n })) =>
  vs.createVersionedStore({
    owner: 'test',
    key: 'k',
    version: 1,
    fallback: () => 0,
    validate: (raw) => (raw && Number.isFinite(raw.n) ? raw.n : null),
    serialize,
    storage,
  });

test('versionedStore: a first write that fails verification leaves nothing behind', () => {
  const storage = memoryStorage();
  const res = numberStore(loadVersionedStore(), storage).write('not a number');
  assert.equal(res.ok, false);
  assert.equal(res.rolledBack, true);
  assert.equal(res.value, 0, 'the fallback stays the visible value');
  assert.equal(storage.map.size, 0, 'the invalid payload must not stay in storage');

  const noRemove = memoryStorage({ removeItem: undefined });
  assert.equal(numberStore(loadVersionedStore(), noRemove).write('not a number').rolledBack, false, 'reported truthfully');
});

test('versionedStore: a failed write restores the previous payload', () => {
  const storage = memoryStorage();
  const store = numberStore(loadVersionedStore(), storage);
  assert.equal(store.write(5).ok, true);
  const before = storage.map.get('k');
  const res = store.write('not a number');
  assert.equal(res.ok, false);
  assert.equal(res.rolledBack, true);
  assert.equal(res.value, 5);
  assert.equal(storage.map.get('k'), before);
});

test('versionedStore: unserializable values and unreadable storage return a result instead of throwing', () => {
  const vs = loadVersionedStore();
  const storage = memoryStorage();
  const cyclic = {};
  cyclic.self = cyclic;
  for (const payload of [cyclic, undefined]) {
    const res = numberStore(vs, storage, () => payload).write(1);
    assert.equal(res.ok, false);
    assert.equal(typeof res.error, 'string');
    assert.equal(storage.map.size, 0);
  }

  let written = 0;
  const locked = memoryStorage({
    getItem: () => {
      throw Object.assign(new Error('The operation is insecure.'), { name: 'SecurityError' });
    },
    setItem: () => void (written += 1),
  });
  const store = numberStore(vs, locked);
  assert.equal(store.read(), 0);
  const res = store.write(1);
  assert.equal(res.ok, false);
  assert.equal(res.errorKind, 'unavailable');
  assert.equal(written, 0, 'without a readable previous value there is no rollback, so nothing may be written');
});

function deferredDriver() {
  const opens = [];
  let closed = 0;
  return {
    opens,
    closed: () => closed,
    driver: {
      open: (_name, _version, opts) =>
        new Promise((resolve, reject) => {
          const db = { close: () => void (closed += 1) };
          opens.push({ db, opts, resolve: () => resolve(db), reject });
        }),
      tx: async () => undefined,
    },
  };
}
const idbStore = (vs, driver) =>
  vs.createIdbStore({ owner: 'test', dbName: 'xensonar-test', storeName: 's', driver, idbFactory: null });

test('createIdbStore: close() while opening releases the connection and reports the pending call', async () => {
  const vs = loadVersionedStore();
  const d = deferredDriver();
  const store = idbStore(vs, d.driver);
  const pending = store.writeSafe('k', 1);
  store.close();
  d.opens[0].resolve();
  const res = await pending;
  assert.equal(res.ok, false, 'the write did not happen and must say so');
  assert.equal(res.error.kind, 'abort');
  assert.equal(res.error.retryable, true);
  assert.equal(d.closed(), 1, 'the late connection must not stay open');
  assert.equal(store.health().isOpen, false);
});

test('createIdbStore: a late event of an old connection does not drop the new one', async () => {
  const vs = loadVersionedStore();
  const d = deferredDriver();
  const store = idbStore(vs, d.driver);

  const first = store.open();
  store.close();
  const second = store.open();
  d.opens[1].resolve();
  assert.equal(await second, d.opens[1].db);
  d.opens[0].reject(new Error('late failure'));
  await assert.rejects(first);
  assert.equal(store.health().isOpen, true, 'the late failure belongs to the first connection');
  d.opens[0].opts.onVersionChange(d.opens[0].db);
  d.opens[0].opts.onClose(d.opens[0].db);
  assert.equal(store.health().isOpen, true);
  assert.equal(await store.open(), d.opens[1].db);
  assert.equal(d.opens.length, 2, 'the open connection is reused');

  d.opens[1].opts.onVersionChange(d.opens[1].db);
  assert.equal(store.health().isOpen, false, 'its own versionchange still resets the store');
});
