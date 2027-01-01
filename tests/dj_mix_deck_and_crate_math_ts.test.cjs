'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/live/djMixDeckAndCrateMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/ui/07b_dj_mix_stage_deck_and_api.js');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');
const BARREL_PATH = path.join(ROOT, 'src/ts/index.ts');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Error
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'djMixDeckAndCrateMath.ts' });
  return sandbox.__XenTs_djMixDeckAndCrateMath;
}

const M = loadModule();
const plain = (v) => JSON.parse(JSON.stringify(v));

test('djMixDeckAndCrateMath: zero-any, zero-DOM, zero-WebAudio hygiene & wiring', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(
    /\b(window|document|HTMLElement|AudioContext|CanvasRenderingContext2D|localStorage)\b/.test(stripped),
    false,
    'module must remain pure'
  );

  const consumer = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.match(consumer, /__XenTs_djMixDeckAndCrateMath/);
  assert.equal(/globalThis\.__XenTs_djMixDeckAndCrateMath/.test(consumer), false);

  const manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  assert.match(manifest, /"src\/ts\/live\/djMixDeckAndCrateMath\.ts"/);

  const barrel = fs.readFileSync(BARREL_PATH, 'utf8');
  assert.match(barrel, /export \* as djMixDeckAndCrateMath from '\.\/live\/djMixDeckAndCrateMath'/);
});

test('djMixDeckAndCrateMath: orderActiveDeckIds preserves chronological order and enforces maxVoices', () => {
  assert.deepEqual(
    Array.from(M.orderActiveDeckIds('m2', ['m1', 'm3', 'm2'], ['m3', 'm1'], 3)),
    ['m3', 'm1', 'm2']
  );
  assert.deepEqual(
    Array.from(M.orderActiveDeckIds('m1', ['m2', 'm3'], ['m2', 'm1'], 2)),
    ['m2', 'm1']
  );
  assert.deepEqual(Array.from(M.orderActiveDeckIds(null, [], [], 3)), []);
});

test('djMixDeckAndCrateMath: mergeUniqueLibraryEntries deduplicates with library > adapter > rack priority', () => {
  const merged = M.mergeUniqueLibraryEntries(
    [{ id: 'a', name: 'Lib A' }],
    [{ id: 'a', name: 'Adapter A' }, { id: 'b', name: 'Adapter B' }],
    [{ id: 'b', name: 'Rack B' }, { id: 'c', name: 'Rack C' }]
  );
  assert.deepEqual(plain(merged.all), [
    { id: 'a', name: 'Lib A' },
    { id: 'b', name: 'Adapter B' },
    { id: 'c', name: 'Rack C' }
  ]);
  assert.equal(merged.map.get('a').name, 'Lib A');
  assert.equal(merged.map.get('c').name, 'Rack C');
});

test('djMixDeckAndCrateMath: RFL, Bass, and Drum raw metric resolvers honor priority chains', () => {
  assert.deepEqual(
    plain(M.resolveRflRawMetric('r1', 4, null, 6, null, null, 2, 'r1', 8)),
    { rawBars: 8, segmentsPerBar: 6 }
  );
  assert.deepEqual(
    plain(M.resolveRflRawMetric('r1', 4, null, null, 3, null, null, 'other', 8)),
    { rawBars: 4, segmentsPerBar: 3 }
  );

  assert.deepEqual(
    plain(M.resolveBassRawMetric(2, null, null, 12, null)),
    { rawBars: 2, segmentsPerBar: 3 }
  );
  assert.deepEqual(
    plain(M.resolveBassRawMetric(null, null, 5, null, 4)),
    { rawBars: 4, segmentsPerBar: 5 }
  );

  assert.deepEqual(
    plain(M.resolveDrumRawMetric(2, 5, 4, null, null, true)),
    { rawBars: 2, segmentsPerBar: 5, hasLiveBarEdit: true }
  );
  assert.deepEqual(
    plain(M.resolveDrumRawMetric(null, null, 4, 3, null, false)),
    { rawBars: 4, segmentsPerBar: 3, hasLiveBarEdit: false }
  );
});

test('djMixDeckAndCrateMath: labels, slots, bus swap/auto-assign, and EQ keys', () => {
  const adapterEntries = [{ id: 'd1', name: 'Adapter One' }];
  const rackItems = [{ id: 'd2', name: 'Raw Two' }, { id: 'd1', name: 'Rack One' }];
  assert.equal(M.resolveDeckLabel('d1', adapterEntries, rackItems, 'Lib One'), 'Adapter One');
  assert.equal(
    M.resolveDeckLabel('d2', adapterEntries, rackItems, null, (item) => `Formatted ${item.name}`),
    'Formatted Raw Two'
  );
  assert.equal(M.resolveDeckLabel('d3', adapterEntries, rackItems, 'Lib Three'), 'Lib Three');
  assert.equal(M.resolveDeckLabel('d4', adapterEntries, rackItems), 'd4');

  assert.equal(M.findRackSlotNumber('d2', rackItems), 1);
  assert.equal(M.findRackSlotNumber('d1', rackItems), 2);
  assert.equal(M.findRackSlotNumber('missing', rackItems), null);

  assert.deepEqual(
    plain(M.swapDeckBusesAB({ d1: 'A', d2: 'B', d3: 'T' }, ['d1', 'd2', 'd3'])),
    { d1: 'B', d2: 'A', d3: 'T' }
  );
  assert.deepEqual(
    plain(M.autoAssignDeckBusesAB({ d0: 'T' }, ['d1', 'd2', 'd3'])),
    { d0: 'T', d1: 'A', d2: 'B', d3: 'A' }
  );
  assert.deepEqual(
    Array.from(M.buildVisibleEqKeys(['d1', 'd2'], ['bass', 'drum'], (k, id) => (id ? `${k}:${id}` : k))),
    ['material:d1', 'material:d2', 'bass', 'drum']
  );
});

test('djMixDeckAndCrateMath: auto-fade specs, crate filtering, and selected bus titles', () => {
  const barsToMs = (bars, bpm) => (bars * 4 * 60000) / bpm;
  const formatBarText = (bars) => `${bars} bars`;

  assert.deepEqual(
    plain(M.computeAutoFadeSpec('sec', 'A', 1, 4, 2, 4, 4, 120, barsToMs, formatBarText)),
    { ms: 4000, beats: null, label: '4s', tip: '4 seconds' }
  );
  assert.deepEqual(
    plain(M.computeAutoFadeSpec('cycle', 'B', 0, 4, 2, 4, 4, 120, barsToMs, formatBarText)),
    { ms: 2000, beats: 4, label: '½×', tip: '½× cycle (1 bars)' }
  );
  assert.deepEqual(
    plain(M.computeAutoFadeSpec('bars', 'A', 2, 4, 2, 4, 4, 120, barsToMs, formatBarText)),
    { ms: 16000, beats: 32, label: '8B', tip: '8 room bars' }
  );

  const items = [
    { id: 'loop-1', name: 'Warm Tape Pad' },
    { id: 'drum-9', name: 'Sub Kick' }
  ];
  assert.deepEqual(plain(M.filterCrateItems(items, '  tape ')), [{ id: 'loop-1', name: 'Warm Tape Pad' }]);
  assert.deepEqual(plain(M.filterCrateItems(items, 'DRUM-9')), [{ id: 'drum-9', name: 'Sub Kick' }]);
  assert.equal(M.filterCrateItems(items, '').length, 2);

  assert.equal(M.resolveSelectedBusTitle('bass', 'Acid Line', null, null, 'Fallback', null, null), 'Acid Line');
  assert.equal(M.resolveSelectedBusTitle('drum', null, 'Live Kit', null, null, null, null), 'Live Kit');
  assert.equal(M.resolveSelectedBusTitle('rootFollow', null, null, 'Drone A', null, null, null), 'Drone A');
  assert.equal(M.resolveSelectedBusTitle('bass', null, null, null, null, 'Rack Bass', null), 'Rack Bass');
  assert.equal(M.resolveSelectedBusTitle('drum', null, null, null, null, null, null), 'Channel');
});
