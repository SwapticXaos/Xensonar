'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/audio/materialLibraryAndRflMath.ts');
  const compiled = compileOne(tsPath);
  const box = {
    Math,
    Number,
    Object,
    Array,
    String,
    Boolean,
    Set,
    Map,
    Error,
    RegExp,
    JSON,
    Float32Array,
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_materialLibraryAndRflMath,
  };
}

test('materialLibraryAndRflMath.ts is strict zero-any TS and exports all expected symbols', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  assert.equal(mod.MAX_PATTERN_BARS, 64);
  assert.equal(mod.MIN_AUDIO_MATERIAL_BARS, 1 / 64);
  assert.equal(mod.HOT_MATERIAL_CATALOG_LIMIT, 48);

  for (const name of [
    'clampAudioMaterialBars',
    'parseAudioMaterialBars',
    'stepAudioMaterialBars',
    'formatAudioMaterialBars',
    'pruneHotMaterialCatalog',
    'collectRevocableMaterialBlobUrls',
    'verifyDurableMaterialCommit',
    'planMaterialImportBatch',
    'resolveMaterialMetadataPatch',
    'hasMaterialMetadataChanged',
    'planMaterialReorderTimestamps',
    'buildDirectLoopUploadMeta',
    'computeMaterialNaturalRegion',
    'applyWholeBarMaterialTrim',
    'reconcileMaterialLoopSelection',
    'enforceAudioBufferCacheBudget',
    'syncRflBankWithPreferredMaterials',
    'applyRflBankMembershipChange',
    'formatRflMembershipStatus',
    'resolveOrderedRflBankEntries',
    'removeRflBankMember',
    'addRflBankMember',
    'setRflBankAlias',
    'computeRflBrowseIndex',
    'filterValidRflDropOrder',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('fractional bar span clamp, parse, step, and format invariants hold across boundaries', () => {
  const { mod } = loadModule();

  assert.equal(mod.clampAudioMaterialBars(NaN), 1);
  assert.equal(mod.clampAudioMaterialBars(-4), 1);
  assert.equal(mod.clampAudioMaterialBars(0), 1);
  assert.equal(mod.clampAudioMaterialBars(1 / 128), 1 / 64);
  assert.equal(mod.clampAudioMaterialBars(128), 64);
  assert.equal(mod.clampAudioMaterialBars(3 / 4), 0.75);

  const fracOk = mod.parseAudioMaterialBars('3 / 8');
  assert.equal(fracOk.ok, true);
  assert.equal(fracOk.bars, 0.375);

  const decOk = mod.parseAudioMaterialBars('2.5');
  assert.equal(decOk.ok, true);
  assert.equal(decOk.bars, 2.5);

  assert.equal(mod.parseAudioMaterialBars('').ok, false);
  assert.equal(mod.parseAudioMaterialBars('1/65').ok, false);
  assert.equal(mod.parseAudioMaterialBars('1/0').ok, false);
  assert.equal(mod.parseAudioMaterialBars('65').ok, false);

  // Stepper traverses 1/64 .. 1/2 .. 1 .. 64 cleanly
  assert.equal(mod.stepAudioMaterialBars(1, -1), 0.5);
  assert.equal(mod.stepAudioMaterialBars(0.5, -1), 1 / 3);
  assert.equal(mod.stepAudioMaterialBars(1 / 64, -1), 1 / 64);
  assert.equal(mod.stepAudioMaterialBars(0.5, 1), 1);
  assert.equal(mod.stepAudioMaterialBars(1 / 3, 1), 0.5);
  assert.equal(mod.stepAudioMaterialBars(1, 1), 2);
  assert.equal(mod.stepAudioMaterialBars(64, 1), 64);
  assert.equal(mod.stepAudioMaterialBars(2, -1), 1);
  assert.equal(mod.stepAudioMaterialBars(2.5, 0), 2.5);

  // Formatter reduces fractions and preserves integers
  assert.equal(mod.formatAudioMaterialBars(4), '4');
  assert.equal(mod.formatAudioMaterialBars(0.25), '1/4');
  assert.equal(mod.formatAudioMaterialBars(6 / 16), '3/8');
  assert.equal(mod.formatAudioMaterialBars(1 / 64), '1/64');
});

test('hot catalog culling and blob URL revocation protect session takes, RFL refs, and archive pins', () => {
  const { mod } = loadModule();
  const entries = [
    { id: 'newest', createdAt: 500, blobUrl: 'blob:newest' },
    { id: 'hot2', createdAt: 400, blobUrl: 'blob:hot2' },
    { id: 'old-drop', createdAt: 300, blobUrl: 'blob:old-drop' },
    { id: 'old-session', createdAt: 200, sessionTake: true, blobUrl: 'blob:old-session' },
    { id: 'old-rfl', createdAt: 150, blobUrl: 'blob:old-rfl' },
    { id: 'old-pin', createdAt: 100, blobUrl: 'blob:old-pin' },
  ];

  const kept = mod.pruneHotMaterialCatalog(
    entries,
    new Set(['old-rfl']),
    new Set(['old-pin']),
    2
  );
  assert.deepEqual(
    Array.from(kept, (row) => row.id),
    ['newest', 'hot2', 'old-session', 'old-rfl', 'old-pin']
  );

  const revocable = Array.from(
    mod.collectRevocableMaterialBlobUrls(
      kept,
      [{ blobUrl: 'blob:prev-dead' }, { blobUrl: 'blob:newest' }],
      entries
    )
  );
  assert.deepEqual(revocable, ['blob:prev-dead', 'blob:old-drop']);
});

test('verifyDurableMaterialCommit enforces WAV size, carrier shape retention, and rawAudio flags', () => {
  const { mod } = loadModule();
  const okBlob = { size: 4096 };

  assert.equal(mod.verifyDurableMaterialCommit({}, null), 'Exported audio snapshot was not retained.');
  assert.equal(
    mod.verifyDurableMaterialCommit({}, { blob: { size: 44 } }),
    'Exported audio snapshot was not retained.'
  );
  assert.equal(mod.verifyDurableMaterialCommit({}, { blob: okBlob }), null);

  assert.match(
    mod.verifyDurableMaterialCommit(
      { workspaceOrigin: 'spectralforge-carrier-integral' },
      { blob: okBlob }
    ),
    /Carrier shape metadata missing/
  );
  assert.match(
    mod.verifyDurableMaterialCommit(
      { audioPaintImportDetailJson: '{"shape":1}' },
      { blob: okBlob, audioPaintImportDetailJson: '{"shape":2}' }
    ),
    /did not survive/
  );
  assert.equal(
    mod.verifyDurableMaterialCommit(
      {
        renderMode: 'carrier-integral-melodic-pink-export',
        audioPaintImportDetailJson: '{"shape":1}',
      },
      { blob: okBlob, audioPaintImportDetailJson: '{"shape":1}' }
    ),
    null
  );
  assert.match(
    mod.verifyDurableMaterialCommit(
      { rawAudioUnavailable: true },
      { blob: okBlob, rawAudioUnavailable: false }
    ),
    /Raw Audio availability metadata lost/
  );
});

test('planMaterialImportBatch, metadata patching, reorder planning, and upload meta work deterministically', () => {
  const { mod } = loadModule();
  const prev = [
    { id: 'a', v: 1 },
    { id: 'b', v: 1 },
    { id: 'c', v: 1 },
  ];

  // Merge mode deduplicates upserts last-write-wins & honors deletions
  const merged = mod.planMaterialImportBatch(
    {
      mode: 'merge',
      deletions: ['b'],
      upserts: [
        { id: 'a', v: 2 },
        { id: 'd', v: 1 },
        { id: 'a', v: 3 },
      ],
    },
    prev
  );
  assert.deepEqual(Array.from(merged.deleteIds), ['b']);
  assert.deepEqual(Array.from(merged.removedIds), ['b']);
  assert.deepEqual(
    Array.from(merged.upserts, (row) => `${row.id}:${row.v}`),
    ['d:1', 'a:3']
  );
  assert.deepEqual(
    Array.from(merged.published, (row) => `${row.id}:${row.v}`),
    ['d:1', 'a:3', 'c:1']
  );

  // Replace mode removes all previous entries
  const replaced = mod.planMaterialImportBatch(
    { mode: 'replace', upserts: [{ id: 'x', v: 9 }] },
    prev
  );
  assert.deepEqual(Array.from(replaced.removedIds), ['a', 'b', 'c']);
  assert.deepEqual(
    Array.from(replaced.published, (row) => row.id),
    ['x']
  );

  // Metadata patch validation
  const oldMeta = { name: 'Loop A', role: 'loop', rootFollowPreferred: false, rootHz: 220 };
  assert.throws(() => mod.resolveMaterialMetadataPatch(oldMeta, { name: '   ' }), /1–100/);
  assert.throws(
    () => mod.resolveMaterialMetadataPatch(oldMeta, { name: 'x'.repeat(101) }),
    /1–100/
  );
  const patched = mod.resolveMaterialMetadataPatch(oldMeta, {
    name: '  Loop B ',
    rootHz: null,
  });
  assert.equal(patched.name, 'Loop B');
  assert.equal(patched.rootHz, null);
  assert.equal(mod.hasMaterialMetadataChanged(oldMeta, patched), true);
  assert.equal(mod.hasMaterialMetadataChanged(oldMeta, { ...oldMeta }), false);

  // Reorder assigns descending timestamps to requested order
  const reorder = mod.planMaterialReorderTimestamps(
    ['c', 'a', 'b'],
    [
      { id: 'a', createdAt: 100 },
      { id: 'b', createdAt: 300 },
      { id: 'c', createdAt: 200 },
    ]
  );
  assert.deepEqual(
    Array.from(reorder.reordered, (row) => [row.id, row.createdAt]),
    [
      ['c', 300],
      ['a', 200],
      ['b', 100],
    ]
  );

  // Direct upload metadata
  const uploadMeta = mod.buildDirectLoopUploadMeta({
    fileName: 'My_Bass_Loop.wav',
    bars: 4,
    durationSec: 8.5,
    target: 'root-follow',
    rootHz: 110,
  });
  assert.equal(uploadMeta.name, 'My_Bass_Loop');
  assert.equal(uploadMeta.bars, 4);
  assert.equal(uploadMeta.rootFollowPreferred, true);
  assert.equal(uploadMeta.renderMode, 'direct-root-follow-loop-upload');
  assert.equal(uploadMeta.rootHz, 110);
});

test('loop natural region, whole-bar trim, selection reconciliation, and LRU buffer budget hold', () => {
  const { mod } = loadModule();

  const region = mod.computeMaterialNaturalRegion({ loopStartSec: 0.5, loopEndSec: 8.5 }, 10);
  assert.deepEqual(JSON.parse(JSON.stringify(region)), { start: 0.5, end: 8.5 });

  // 4-bar loop (2s per bar), trim 1 bar from front (-1) and 1 bar from back (-1) -> 2 bars [2.5, 6.5]
  const trimmed = mod.applyWholeBarMaterialTrim(
    { id: 'm1', bars: 4, loopStartSec: 0.5, loopEndSec: 8.5 },
    { bars: 2, front: -1, back: -1 },
    region
  );
  assert.equal(trimmed.bars, 2);
  assert.equal(trimmed.loopStartSec, 2.5);
  assert.equal(trimmed.loopEndSec, 6.5);

  // Selection reconciliation
  const emptyRec = mod.reconcileMaterialLoopSelection({
    entries: [],
    currentId: 'm1',
    currentActive: true,
  });
  assert.deepEqual(JSON.parse(JSON.stringify(emptyRec)), {
    patch: { materialLoopId: '', materialLoopActive: false },
    clearPendingRegisteredId: true,
  });

  const pendingRec = mod.reconcileMaterialLoopSelection({
    entries: [{ id: 'm1' }, { id: 'm2' }],
    currentId: 'missing',
    currentActive: false,
    pendingRegisteredId: 'm2',
  });
  assert.deepEqual(JSON.parse(JSON.stringify(pendingRec)), {
    patch: { materialLoopId: 'm2', materialLoopActive: true },
    clearPendingRegisteredId: true,
  });

  const preservedRec = mod.reconcileMaterialLoopSelection({
    entries: [{ id: 'm1' }],
    currentId: 'missing',
    currentActive: false,
    preserveCurrentId: true,
  });
  assert.equal(preservedRec.patch, null);

  // LRU AudioBuffer cache budget (maxCount and maxBytes)
  const cache = new Map();
  mod.enforceAudioBufferCacheBudget(cache, 'k1', { length: 1000, numberOfChannels: 2 }, 3, 20000);
  mod.enforceAudioBufferCacheBudget(cache, 'k2', { length: 1000, numberOfChannels: 2 }, 3, 20000);
  // Promote k1
  mod.enforceAudioBufferCacheBudget(cache, 'k1', { length: 1000, numberOfChannels: 2 }, 3, 20000);
  // Insert k3 (2000 * 2 * 4 = 16000 B; total 32000 > 20000 -> evicts oldest k2, then k1)
  mod.enforceAudioBufferCacheBudget(cache, 'k3', { length: 2000, numberOfChannels: 2 }, 3, 20000);
  assert.deepEqual(Array.from(cache.keys()), ['k3']);
});

test('RFL bank pure reducers maintain immutability, reference stability, ordering, aliases, and browse math', () => {
  const { mod } = loadModule();
  const baseBank = {
    schemaVersion: 1,
    memberIds: ['m1'],
    orderedIds: ['m1'],
    aliases: {},
    entryConfigs: {
      m1: {
        sourceKind: 'material',
        renderMode: 'flowing',
        anchorGridStep: null,
        synthPattern: null,
        synthPatch: null,
        formantWindowPlan: null,
      },
    },
  };

  // Sync returns same reference when unchanged
  const syncedSame = mod.syncRflBankWithPreferredMaterials(baseBank, [
    { id: 'm1', rootFollowPreferred: true },
  ]);
  assert.equal(syncedSame, baseBank);

  // Sync adds new preferred material
  const syncedAdded = mod.syncRflBankWithPreferredMaterials(baseBank, [
    { id: 'm1', rootFollowPreferred: true },
    { id: 'm2', rootFollowPreferred: true },
  ]);
  assert.notEqual(syncedAdded, baseBank);
  assert.deepEqual(Array.from(syncedAdded.memberIds), ['m1', 'm2']);
  assert.deepEqual(Array.from(syncedAdded.orderedIds), ['m1', 'm2']);

  // Membership change with config + removal
  const updated = mod.applyRflBankMembershipChange(syncedAdded, {
    entryId: 'm2',
    enabled: true,
    config: { renderMode: 'grainy', anchorGridStep: 4 },
  });
  assert.equal(updated.entryConfigs.m2.renderMode, 'grainy');
  assert.equal(updated.entryConfigs.m2.anchorGridStep, 4);

  // Alias & ordered view
  const aliased = mod.setRflBankAlias(updated, 'm2', ' Custom Bass ', 'Original Bass');
  assert.equal(aliased.displayName, 'Custom Bass');
  const view = mod.resolveOrderedRflBankEntries(
    aliased.bank,
    new Map([
      ['m1', { id: 'm1', name: 'Loop 1' }],
      ['m2', { id: 'm2', name: 'Original Bass' }],
    ])
  );
  assert.deepEqual(
    Array.from(view, (e) => `${e.id}:${e.name}`),
    ['m1:Loop 1', 'm2:Custom Bass']
  );

  // Clearing alias when matching canonical name
  const cleared = mod.setRflBankAlias(aliased.bank, 'm2', 'Original Bass', 'Original Bass');
  assert.equal(cleared.bank.aliases.m2, undefined);

  // Add existing with moveExistingToEnd=true reorders to end
  const moved = mod.addRflBankMember(cleared.bank, 'm1', true);
  assert.equal(moved.added, false);
  assert.deepEqual(Array.from(moved.bank.orderedIds), ['m2', 'm1']);

  // Remove member
  const removed = mod.removeRflBankMember(moved.bank, 'm2');
  assert.deepEqual(Array.from(removed.memberIds), ['m1']);
  assert.deepEqual(Array.from(removed.orderedIds), ['m1']);

  // Browse index clamping & valid drop order
  assert.equal(mod.computeRflBrowseIndex([{ id: 'a' }, { id: 'b' }, { id: 'c' }], -1, 'b', 1), 2);
  assert.equal(mod.computeRflBrowseIndex([{ id: 'a' }, { id: 'b' }], 0, 'a', -1), 0);
  assert.equal(mod.computeRflBrowseIndex([], 0, '', 1), -1);

  assert.deepEqual(
    Array.from(
      mod.filterValidRflDropOrder(['b', 'ghost', 'a', 'b'], [{ id: 'a' }, { id: 'b' }], 'b', 'a')
    ),
    ['b', 'a']
  );
  assert.equal(mod.filterValidRflDropOrder(['a'], [{ id: 'a' }], 'missing', 'a'), null);

  assert.equal(mod.formatRflMembershipStatus({ enabled: false }), 'Loop removed from Root Follow.');
  assert.equal(
    mod.formatRflMembershipStatus({ enabled: true, sourceKind: 'synth' }),
    'Synth loop prepared for Root Follow.'
  );
  assert.equal(
    mod.formatRflMembershipStatus({ enabled: true, activate: true }),
    'Loop loaded as Root Follow.'
  );
});
