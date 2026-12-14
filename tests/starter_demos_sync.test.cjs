'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const metaBeforeSrc = fs.readFileSync(path.join(ROOT, 'src/mix/03_meta_menu__before_v2-session-store.js'), 'utf8');
const v2StoreSrc = fs.readFileSync(path.join(ROOT, 'src/sessions/v2-session-store.js'), 'utf8');

function extractBlock(src, startMarker, endMarker) {
  const start = src.indexOf(startMarker);
  assert.notEqual(start, -1, `Missing start marker: ${startMarker}`);
  const end = endMarker ? src.indexOf(endMarker, start) : src.length;
  assert.notEqual(end, -1, `Missing end marker: ${endMarker}`);
  return src.slice(start, end);
}

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial).map(([k, v]) => [k, String(v)]));
  const writes = [];
  return {
    map,
    writes,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { writes.push(k); map.set(k, String(v)); },
    removeItem(k) { writes.push('remove:' + k); map.delete(k); },
    get length() { return map.size; },
    key(i) { return [...map.keys()][i] ?? null; },
  };
}

function makeQuickStub(storage, initialItems = null) {
  const KEY = 'xensonar.quick-menu.v2';
  let items = initialItems ? JSON.parse(JSON.stringify(initialItems)) : (() => {
    const raw = storage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  })();
  if (initialItems) storage.setItem(KEY, JSON.stringify(items));
  return {
    adapters: new Map(),
    getItems: () => JSON.parse(JSON.stringify(items)),
    replaceItems(next) {
      items = JSON.parse(JSON.stringify(next));
      storage.setItem(KEY, JSON.stringify(items));
      return this.getItems();
    },
    replaceItemsTransient(next) {
      items = JSON.parse(JSON.stringify(next));
      return this.getItems();
    },
    snapshot: () => ({ items: JSON.parse(JSON.stringify(items)), selectedByKind: {} }),
    clearGridSelection() {},
    restoreSelection() {},
    restoreGridSelection() {},
  };
}

function createHarness(storageInitial = {}, { initialQuick = null } = {}) {
  const storage = makeMemoryStorage(storageInitial);
  const quick = makeQuickStub(storage, initialQuick);
  // Reset write log after test-fixture setup
  storage.writes.length = 0;

  const starterSlice = extractBlock(
    metaBeforeSrc,
    "const __XenStarterPrimaryId='built-in-starter-minor-worlds-v1';",
    null
  );
  const storeSlice = extractBlock(
    v2StoreSrc,
    'function __xenLoopBarEditsSafe(rows,items){',
    null
  );

  let appliedRoom = null;
  const ctx = vm.createContext({
    console,
    JSON,
    Math,
    Date,
    Set,
    Map,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    TypeError,
    Promise,
    queueMicrotask,
    setTimeout,
    clearTimeout,
    performance: { now: () => 1000 },
    localStorage: storage,
    __XenFactoryStartSounds: { particle: 'troodle', waveStarter: 'barber_spiral', keyboard: 'synth' },
    __XenBassGrid: {
      normalize: () => ({ bassUsesGrid: true, inheritMainMutes: true, mutedDegrees: [] }),
      liveOverride: () => null,
    },
    __XenMainRoomSessionBridge: {
      available: () => true,
      safe: (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : null),
      capture: () => ({ nParamsUI: {} }),
      apply: (v) => { appliedRoom = JSON.parse(JSON.stringify(v)); return true; },
      patch: () => true,
      applySongSources: () => true,
    },
    __XenDrumSessionWorkspace: {
      capture: () => ({ version: 1, eqByKit: {}, playground: null, selection: null }),
      restore: () => true,
    },
    __XenRackLiveBarEdits: {
      snapshot: () => [],
      restoreSession: () => true,
    },
    __XenOneShotAssignments: {
      read: () => ({ melodic: [], drum: [] }),
      refresh: () => {},
    },
    __XenMaterialLayers: { snapshot: () => [] },
    __xenGridKey: (e) => (e?.kind === 'grid' && e.instanceId ? 'grid\0' + e.instanceId : `${e?.kind}\0${e?.id}`),
    __xenMetaColorKey: (e) => (e?.kind === 'grid' && e.instanceId ? 'grid\0' + e.instanceId : `${e?.kind}\0${e?.id}`),
    __xenMetaValidateItems: (items) => (Array.isArray(items) ? JSON.parse(JSON.stringify(items)) : []),
    __xenMetaValidateColors: (items, colors) => (colors && typeof colors === 'object' ? JSON.parse(JSON.stringify(colors)) : {}),
    __xenMetaMergeOwnedTakeRefs: (row) => row,
    __xenLoopRecSafeTakes: (takes) => (Array.isArray(takes) ? JSON.parse(JSON.stringify(takes)) : []),
    __xenSongSourcesSafe: (s) => (s && typeof s === 'object' ? JSON.parse(JSON.stringify(s)) : null),
    __xenSongPerformanceSafe: (perf) => (perf && typeof perf === 'object' ? JSON.parse(JSON.stringify(perf)) : null),
    __xenSongPerformancePrune: (perf) => perf,
    __xenSongPerformanceCapture: () => ({ version: 1, entries: [], sources: null }),
    __xenSongPerformanceApply: () => true,
    __xenQuickGlobalRows: () => 16,
    __xenMetaPackRoomSettings: (v) => v,
    __xenOneShotSafe: (v) => {
      if (!v || typeof v !== 'object') return { melodic: [], drum: [] };
      return {
        melodic: Array.isArray(v.melodic) ? JSON.parse(JSON.stringify(v.melodic)) : [],
        drum: Array.isArray(v.drum) ? JSON.parse(JSON.stringify(v.drum)) : [],
      };
    },
    __xenFactorySongPerformance: () => ({ version: 1, entries: [], sources: null }),
    __xenStarterLegacyBass: () => false,
    __xenUpgradeStarterBassGridDefaults: () => false,
    __xenGridProfile: (p) => p || {},
    __xenGridUid: () => 'grid-uid',
    P: { useSyncExternalStore: () => ({ phase: 'idle', error: '' }) },
    u: { jsx: () => null, jsxs: () => null },
  });

  vm.runInContext(starterSlice, ctx, { filename: '03_meta_menu__before_v2-session-store.js' });
  vm.runInContext(storeSlice, ctx, { filename: 'v2-session-store.js' });

  const store = ctx.__createXenMetaSessionStore(storage, quick);
  ctx.__XenMetaSessions = store;
  return {
    ctx,
    store,
    storage,
    quick,
    getAppliedRoom: () => appliedRoom,
  };
}

function makeLegacyPrimaryRow(ctx) {
  const fresh = ctx.__xenStarterPresetRecords().primary;
  const legacyItems = fresh.items.map((item) => {
    if (item.id === 'xensonar-starter-31edo-jazz-v1') {
      return { ...item, id: 'xensonar-starter-random-demo-b-v1', name: 'Random Demo · Pattern B' };
    }
    if (item.id === 'xensonar-starter-ji-baroque-v1') {
      return { ...item, id: 'xensonar-starter-random-demo-c-v1', name: 'Random Demo · Pattern C' };
    }
    return item;
  });
  const legacyColors = {};
  for (const [k, v] of Object.entries(fresh.colors)) {
    const lk = k
      .replace('xensonar-starter-31edo-jazz-v1', 'xensonar-starter-random-demo-b-v1')
      .replace('xensonar-starter-ji-baroque-v1', 'xensonar-starter-random-demo-c-v1');
    legacyColors[lk] = v;
  }
  return {
    ...fresh,
    items: legacyItems,
    colors: legacyColors,
    songPerformance: {
      version: 1,
      entries: [
        { kind: 'material', id: 'xensonar-starter-random-demo-b-v1', mix: { volume: 0.85, pan: 0, pitch: 0, att: 0 } },
        { kind: 'rootFollow', id: 'xensonar-starter-random-demo-c-v1', mix: { volume: 0.9, pan: 0, pitch: 0, att: 0 } },
      ],
      sources: fresh.songPerformance.sources,
    },
    loopBarEdits: [
      { id: 'xensonar-starter-random-demo-b-v1', front: 1, back: 0 },
    ],
    roomSettings: {
      nParamsUI: {
        materialLoopId: 'xensonar-starter-random-demo-b-v1',
        rootFollowLoopId: 'xensonar-starter-random-demo-c-v1',
      },
    },
    oneShotFills: {
      melodic: [{ kind: 'material', id: 'xensonar-starter-random-demo-b-v1', name: 'Random Demo · Pattern B' }],
      drum: [],
    },
  };
}

test('STARTER-DEMOS-V3: repairs working-session.v1 and Quickrack on reload even when starter-demos.v2 is already ready', () => {
  // Build baseline fixtures using a probe harness first
  const probe = createHarness();
  const freshPrimary = probe.ctx.__xenStarterPresetRecords().primary;
  const legacyWorking = makeLegacyPrimaryRow(probe.ctx);

  // Simulate exact user state: Meta-Menu saved[] was already upgraded by v2,
  // starter-demos.v2 === 'ready', BUT working-session.v1 and quick-menu.v2 still have Random Demo B/C.
  const v2Archive = {
    version: 2,
    name: freshPrimary.name,
    items: freshPrimary.items,
    colors: freshPrimary.colors,
    roomSettings: null,
    songPerformance: freshPrimary.songPerformance,
    saved: [freshPrimary],
    loadedId: freshPrimary.id,
    activePalette: {
      id: legacyWorking.id,
      name: legacyWorking.name,
      items: legacyWorking.items,
      colors: legacyWorking.colors,
      loopBarEdits: legacyWorking.loopBarEdits,
    },
    dirty: false,
  };

  const { store, storage, quick, getAppliedRoom } = createHarness({
    'xensonar.starter-factory-sounds.v1': 'ready',
    'xensonar.starter-factory-sounds.v2': 'ready',
    'xensonar.starter-demos.v2': 'ready',
    'xensonar.meta-sessions.v2': JSON.stringify(v2Archive),
    'xensonar.working-session.v1': JSON.stringify({ version: 1, row: legacyWorking }),
    'xensonar.quick-menu.v2': JSON.stringify(legacyWorking.items),
  });

  // 1. Startup live sync runs immediately
  assert.equal(store.syncStarterDemosLive(), true);
  // 2. Startup factory upgrade runs
  store.upgradeStarterFactorySounds();
  // 3. Main Room boot restore engages workingRow — must NOT regress Quickrack back to Random Demo B/C
  assert.equal(store.restoreBootSources(), true);

  const quickIds = quick.getItems().filter((e) => e.kind === 'material' || e.kind === 'rootFollow').map((e) => `${e.kind}:${e.id}`);
  assert.ok(quickIds.includes('material:xensonar-starter-random-demo-a-v1'));
  assert.ok(quickIds.includes('material:xensonar-starter-31edo-jazz-v1'));
  assert.ok(quickIds.includes('material:xensonar-starter-ji-baroque-v1'));
  assert.ok(quickIds.includes('rootFollow:xensonar-starter-31edo-jazz-v1'));
  assert.ok(quickIds.includes('rootFollow:xensonar-starter-ji-baroque-v1'));
  assert.ok(!quickIds.some((k) => k.includes('random-demo-b') || k.includes('random-demo-c')));

  const persistedWorking = JSON.parse(storage.getItem('xensonar.working-session.v1')).row;
  assert.ok(!persistedWorking.items.some((e) => e.id.includes('random-demo-b') || e.id.includes('random-demo-c')));
  assert.equal(persistedWorking.roomSettings.nParamsUI.materialLoopId, 'xensonar-starter-31edo-jazz-v1');
  assert.equal(persistedWorking.roomSettings.nParamsUI.rootFollowLoopId, 'xensonar-starter-ji-baroque-v1');
  assert.equal(persistedWorking.songPerformance.entries[0].id, 'xensonar-starter-31edo-jazz-v1');
  assert.equal(persistedWorking.songPerformance.entries[1].id, 'xensonar-starter-ji-baroque-v1');
  assert.equal(persistedWorking.loopBarEdits[0].id, 'xensonar-starter-31edo-jazz-v1');
  assert.equal(persistedWorking.oneShotFills.melodic[0].id, 'xensonar-starter-31edo-jazz-v1');
  assert.equal(getAppliedRoom().nParamsUI.materialLoopId, 'xensonar-starter-31edo-jazz-v1');
  assert.equal(storage.getItem('xensonar.starter-demo-pending.v1'), 'pending');
  assert.equal(storage.getItem('xensonar.starter-demos.v3'), 'ready');

  const persistedV2 = JSON.parse(storage.getItem('xensonar.meta-sessions.v2'));
  assert.ok(!persistedV2.activePalette.items.some((e) => e.id.includes('random-demo-b') || e.id.includes('random-demo-c')));
});

test('STARTER-DEMOS-V3: dormant Fast Boot heals workingRow, bootSeed, and Quickrack without hydrating V2', () => {
  const probe = createHarness();
  const legacyPrimary = makeLegacyPrimaryRow(probe.ctx);
  const v2ArchiveRaw = JSON.stringify({
    version: 2,
    name: legacyPrimary.name,
    items: legacyPrimary.items,
    colors: legacyPrimary.colors,
    roomSettings: null,
    songPerformance: legacyPrimary.songPerformance,
    saved: [legacyPrimary],
    loadedId: legacyPrimary.id,
    activePalette: {
      id: legacyPrimary.id,
      name: legacyPrimary.name,
      items: legacyPrimary.items,
      colors: legacyPrimary.colors,
      loopBarEdits: legacyPrimary.loopBarEdits,
    },
    dirty: false,
  });
  const bootSeed = {
    version: 1,
    archiveRows: 16,
    count: 1,
    name: legacyPrimary.name,
    activePalette: {
      id: legacyPrimary.id,
      name: legacyPrimary.name,
      items: legacyPrimary.items,
      colors: legacyPrimary.colors,
      loopBarEdits: legacyPrimary.loopBarEdits,
    },
    songSources: legacyPrimary.songPerformance.sources,
  };

  const { store, storage, quick } = createHarness({
    'xensonar.starter-factory-sounds.v1': 'ready',
    'xensonar.starter-demos.v2': 'ready',
    'xensonar.meta-sessions.v2': v2ArchiveRaw,
    'xensonar.meta-sessions.m13.boot.v1': JSON.stringify(bootSeed),
    'xensonar.working-session.v1': JSON.stringify({ version: 1, row: legacyPrimary }),
    'xensonar.quick-menu.v2': JSON.stringify(legacyPrimary.items),
  });

  assert.equal(store.isDormant(), true);
  assert.equal(store.syncStarterDemosLive(), true);
  // V2 archive must remain dormant and byte-identical during Fast Boot
  assert.equal(store.isDormant(), true);
  assert.equal(storage.getItem('xensonar.meta-sessions.v2'), v2ArchiveRaw);
  assert.equal(storage.getItem('xensonar.starter-demos.v3'), null);

  assert.equal(store.restoreBootSources(), true);
  assert.ok(quick.getItems().some((e) => e.kind === 'material' && e.id === 'xensonar-starter-31edo-jazz-v1'));
  assert.ok(!quick.getItems().some((e) => e.id.includes('random-demo-b') || e.id.includes('random-demo-c')));

  const updatedSeed = JSON.parse(storage.getItem('xensonar.meta-sessions.m13.boot.v1'));
  assert.ok(updatedSeed.activePalette.items.some((e) => e.id === 'xensonar-starter-ji-baroque-v1'));
  assert.ok(!updatedSeed.activePalette.items.some((e) => e.id.includes('random-demo-b') || e.id.includes('random-demo-c')));

  // Once hydrated (e.g. opening Meta-Menu), V2 saved[] is upgraded too and v3 marker is committed
  assert.equal(store.ensureHydrated(), true);
  store.upgradeStarterFactorySounds();
  const updatedV2 = JSON.parse(storage.getItem('xensonar.meta-sessions.v2'));
  assert.ok(updatedV2.saved[0].items.some((e) => e.id === 'xensonar-starter-31edo-jazz-v1'));
  assert.ok(!updatedV2.saved[0].items.some((e) => e.id.includes('random-demo-b') || e.id.includes('random-demo-c')));
  assert.equal(storage.getItem('xensonar.starter-demos.v3'), 'ready');
});

test('STARTER-DEMOS-V3: deduplicates mixed legacy+new starter items and repairs untitled working rows', () => {
  const probe = createHarness();
  const freshPrimary = probe.ctx.__xenStarterPresetRecords().primary;
  const mixedItems = [
    ...freshPrimary.items,
    { kind: 'material', id: 'xensonar-starter-random-demo-b-v1', name: 'Random Demo · Pattern B' },
    { kind: 'rootFollow', id: 'xensonar-starter-random-demo-c-v1', name: 'Random Demo · Pattern C' },
  ];
  const untitledWorking = {
    id: null,
    name: 'Untitled Session',
    items: mixedItems,
    colors: {},
    roomSettings: null,
    songPerformance: null,
    sessionTakes: [],
    loopBarEdits: [],
    drumWorkspace: { version: 1, eqByKit: {}, playground: null, selection: null },
    oneShotFills: { melodic: [], drum: [] },
  };
  const v2Archive = {
    version: 2,
    name: 'Untitled Session',
    items: freshPrimary.items,
    colors: {},
    roomSettings: null,
    songPerformance: null,
    saved: [freshPrimary],
    loadedId: null,
    activePalette: { id: null, name: 'Untitled Session', items: mixedItems, colors: {} },
    dirty: true,
  };

  const { store, quick } = createHarness({
    'xensonar.meta-sessions.v2': JSON.stringify(v2Archive),
    'xensonar.working-session.v1': JSON.stringify({ version: 1, row: untitledWorking }),
    'xensonar.quick-menu.v2': JSON.stringify(mixedItems),
  });

  assert.equal(store.syncStarterDemosLive(), true);
  assert.equal(store.restoreBootSources(), true);

  const matJazz = quick.getItems().filter((e) => e.kind === 'material' && e.id === 'xensonar-starter-31edo-jazz-v1');
  const rflBaroque = quick.getItems().filter((e) => e.kind === 'rootFollow' && e.id === 'xensonar-starter-ji-baroque-v1');
  assert.equal(matJazz.length, 1, 'must not duplicate existing 31 EDO tile');
  assert.equal(rflBaroque.length, 1, 'must not duplicate existing Baroque Fugue tile');
  assert.ok(!quick.getItems().some((e) => e.id.includes('random-demo-b') || e.id.includes('random-demo-c')));
});

test('STARTER-DEMOS-V3: preserves user-authored custom saved sessions and stays fail-closed when V2 archive is missing', () => {
  // 1. Custom saved session sovereignty
  const customRow = {
    id: 'session-user-custom-1',
    name: 'My Custom Jam',
    items: [
      { kind: 'material', id: 'xensonar-starter-random-demo-b-v1', name: 'Random Demo · Pattern B' },
    ],
    colors: {},
    roomSettings: null,
    songPerformance: null,
    sessionTakes: [],
    loopBarEdits: [],
    drumWorkspace: { version: 1, eqByKit: {}, playground: null, selection: null },
  };
  const customArchive = {
    version: 2,
    name: customRow.name,
    items: customRow.items,
    colors: {},
    roomSettings: null,
    songPerformance: null,
    saved: [customRow],
    loadedId: customRow.id,
    activePalette: { id: customRow.id, name: customRow.name, items: customRow.items, colors: {} },
    dirty: false,
  };

  const customHarness = createHarness({
    'xensonar.meta-sessions.v2': JSON.stringify(customArchive),
    'xensonar.working-session.v1': JSON.stringify({ version: 1, row: customRow }),
    'xensonar.quick-menu.v2': JSON.stringify(customRow.items),
  });

  assert.equal(customHarness.store.syncStarterDemosLive(), false);
  customHarness.store.upgradeStarterFactorySounds();
  assert.equal(customHarness.quick.getItems()[0].id, 'xensonar-starter-random-demo-b-v1');
  assert.equal(
    JSON.parse(customHarness.storage.getItem('xensonar.meta-sessions.v2')).saved[0].items[0].id,
    'xensonar-starter-random-demo-b-v1'
  );

  // 2. Fail-closed when V2 archive is missing while Quick Rack exists
  const failClosed = createHarness({
    'xensonar.quick-menu.v2': JSON.stringify([
      { kind: 'material', id: 'xensonar-starter-random-demo-b-v1', name: 'Random Demo · Pattern B' },
    ]),
  });

  assert.match(failClosed.store.snapshot().error, /could not be loaded/);
  assert.equal(failClosed.store.syncStarterDemosLive(), false);
  assert.equal(failClosed.storage.writes.length, 0, 'fail-closed state must not write to any localStorage key');
});
