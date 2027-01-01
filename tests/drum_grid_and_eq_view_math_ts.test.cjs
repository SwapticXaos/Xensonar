'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/live/drumGridAndEqViewMath.ts');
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
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_drumGridAndEqViewMath,
  };
}

test('drumGridAndEqViewMath.ts is strict zero-any, zero-DOM, zero-WebAudio TS with full exports', () => {
  const { source, mod } = loadModule();
  const codeOnly = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(codeOnly, /\bany\b/, 'strict TS module must not use `any`');
  assert.doesNotMatch(codeOnly, /\b(document|window|AudioContext|OfflineAudioContext|AudioBuffer)\b/);

  assert.equal(mod.DRUM_LABEL_WIDTH_PX, 88);
  assert.equal(mod.DRUM_SAMPLE_LANES.length, 6);
  assert.equal(mod.DRUM_LANE_NAMES.kick, 'Kick');
  assert.equal(mod.DRUM_LANE_COLORS.sample1, '#2dd4bf');
  assert.ok(mod.EMPTY_DRUM_PLAYLIST_STATE);

  for (const name of [
    'computeDrumGridColumnTemplate',
    'computeDrumPreviewMarkerIndex',
    'normalizeDrumSampleSlots',
    'ensureDrumSampleLanes',
    'buildLegacyDrumEqCurve',
    'buildLegacyDrumEqResponseView',
    'computeDrumHitVisualOffset',
    'applyDrumHitField',
    'sanitizeDrumPlaylistState',
    'resolveDrumPlaylistEntries',
    'resolveActiveDrumPlaylistId',
    'stepDrumPlaylistEntry',
    'dedupeNonEmptyStrings',
    'normalizeBassClipLibraryState',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected function export ${name}`);
  }
});

test('grid column template and preview marker index handle uniform and shuffled markers', () => {
  const { mod } = loadModule();
  const uniformTpl = mod.computeDrumGridColumnTemplate(1, 4, [0.25, 0.5, 0.75]);
  assert.equal(uniformTpl, '88px 250fr 250fr 250fr 250fr');

  const swungTpl = mod.computeDrumGridColumnTemplate(2, 2, [0.6], 72);
  assert.equal(swungTpl, '72px 600fr 400fr 600fr 400fr');

  assert.equal(mod.computeDrumPreviewMarkerIndex(NaN, 1, 4, [0.25, 0.5, 0.75]), -1);
  assert.equal(mod.computeDrumPreviewMarkerIndex(0, 1, 4, [0.25, 0.5, 0.75]), 0);
  assert.equal(mod.computeDrumPreviewMarkerIndex(0.26, 1, 4, [0.25, 0.5, 0.75]), 1);
  assert.equal(mod.computeDrumPreviewMarkerIndex(1.0, 2, 4, [0.25, 0.5, 0.75]), 0);
  assert.equal(mod.computeDrumPreviewMarkerIndex(-0.1, 1, 4, [0.25, 0.5, 0.75]), 3);
  // Shuffled bar where step 0 spans [0, 0.6) and step 1 spans [0.6, 1.0)
  assert.equal(mod.computeDrumPreviewMarkerIndex(0.55, 1, 2, [0.6]), 0);
  assert.equal(mod.computeDrumPreviewMarkerIndex(0.65, 1, 2, [0.6]), 1);
  // Bar 2 of 2-bar shuffled pattern: ratio 0.75 -> position 1.5 -> bar 1, local 0.5 -> step 2
  assert.equal(mod.computeDrumPreviewMarkerIndex(0.75, 2, 2, [0.6]), 2);
});

test('sample slot normalization and lane initialization', () => {
  const { mod } = loadModule();
  const normEq = (raw) => ({ lowDb: Number(raw?.lowDb) || 0, midDb: 0, highDb: 0 });
  const slots = mod.normalizeDrumSampleSlots(
    {
      sample1: {
        id: 'x'.repeat(200),
        name: 'n'.repeat(200),
        volume: 5,
        pan: -3,
        muted: true,
        eq: { lowDb: 4 },
      },
      sample2: { volume: -2, pan: 2, muted: 'yes' },
    },
    normEq
  );
  assert.equal(slots.sample1.id.length, 160);
  assert.equal(slots.sample1.name.length, 140);
  assert.equal(slots.sample1.volume, 2);
  assert.equal(slots.sample1.pan, -1);
  assert.equal(slots.sample1.muted, true);
  assert.equal(slots.sample1.eq.lowDb, 4);
  assert.equal(slots.sample2.volume, 0);
  assert.equal(slots.sample2.pan, 1);
  assert.equal(slots.sample2.muted, false);
  assert.equal(slots.sample6.volume, 1);

  const grid = {
    stepCount: 8,
    laneOrder: ['kick', 'sample1'],
    laneSteps: { kick: [1, 0, 0, 0, 0, 0, 0, 0] },
  };
  mod.ensureDrumSampleLanes(grid, normEq);
  assert.equal(grid.laneOrder.length, 7);
  assert.equal(grid.laneSteps.sample1.length, 8);
  assert.equal(grid.laneSteps.sample6.length, 8);
  assert.equal(grid.sampleSlots.sample3.pan, 0);
});

test('legacy 3-band EQ curve and biquad magnitude response view', () => {
  const { mod } = loadModule();
  const curve = mod.buildLegacyDrumEqCurve({ lowDb: -36, midDb: 0, highDb: 12 });
  assert.equal(curve.length, 360);
  assert.equal(curve[0], -1);
  assert.equal(curve[359], 1);
  for (const v of curve) assert.ok(v >= -1 && v <= 1);

  // Simple gain-only biquad mock: b0 = 10^(db/20), b1=b2=a1=a2=0 -> exact flat db gain
  const gainBiquad = (_type, _hz, db) => [Math.pow(10, db / 20), 0, 0, 0, 0];
  const active = mod.buildLegacyDrumEqResponseView(
    { lowDb: 6, midDb: 0, highDb: -6 },
    true,
    48000,
    gainBiquad
  );
  assert.equal(active.profile.x.length, 180);
  assert.equal(active.profile.db.length, 180);
  assert.equal(active.plan.anchors.length, 3);
  assert.equal(active.plan.anchors[0].goal, 6);
  assert.equal(active.plan.anchors[2].goal, -6);
  // 6 dB + (-6 dB) cancels to ~0 dB across flat mock biquads
  assert.ok(Math.abs(active.plan.anchors[0].actual) < 1e-6);

  const bypassed = mod.buildLegacyDrumEqResponseView(
    { lowDb: 9, midDb: -6, highDb: 3 },
    false,
    44100,
    gainBiquad
  );
  assert.equal(bypassed.sampleRate, 44100);
  assert.equal(bypassed.plan.anchors[0].actual, 0);
  assert.equal(bypassed.profile.db[90], 0);
});

test('per-hit visual offset and applyDrumHitField handle all 9 fields plus unknown rejection', () => {
  const { mod } = loadModule();
  assert.equal(mod.computeDrumHitVisualOffset(0, 0.3), 0);
  assert.equal(mod.computeDrumHitVisualOffset(0.8, 0.9), 0.45);
  assert.equal(mod.computeDrumHitVisualOffset(0.8, -0.9), -0.45);

  const grid = {
    laneSteps: { snare: [0.5, 0] },
    stepPrograms: {},
  };
  const ensure = (existing, _lane, _idx, base) =>
    existing
      ? { ...existing, layers: [...existing.layers] }
      : {
          value: base,
          microOffsetRatio: 0,
          probability: 1,
          decayLock: 1,
          toneLock: 0.5,
          ratchet: 1,
          flam: 0,
          hall: 0,
          layers: [{ panOffset: 0 }, { panOffset: 0.25 }],
        };

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'velocity', 2, ensure), true);
  assert.equal(grid.laneSteps.snare[0], 1.25);
  assert.equal(grid.stepPrograms.snare[0].value, 1.25);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'offset', -1, ensure), true);
  assert.equal(grid.stepPrograms.snare[0].microOffsetRatio, -0.45);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'pan', 0.7, ensure), true);
  assert.equal(grid.stepPrograms.snare[0].layers[0].panOffset, 0.7);
  assert.equal(grid.stepPrograms.snare[0].layers[1].panOffset, 0.25);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'probability', 0.4, ensure), true);
  assert.equal(grid.stepPrograms.snare[0].probability, 0.4);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'decay', 0.1, ensure), true);
  assert.equal(grid.stepPrograms.snare[0].decayLock, 0.2);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'tone', 1.5, ensure), true);
  assert.equal(grid.stepPrograms.snare[0].toneLock, 1);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'ratchet', 3.4, ensure), true);
  assert.equal(grid.stepPrograms.snare[0].ratchet, 3);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'flam', 0.6, ensure), true);
  assert.equal(grid.stepPrograms.snare[0].flam, 0.6);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'hall', 0.9, ensure), true);
  assert.equal(grid.stepPrograms.snare[0].hall, 0.9);

  assert.equal(mod.applyDrumHitField(grid, 'snare', 0, 'nonexistent', 0.5, ensure), false);
});

test('playlist sanitization, entry resolution, stepping, deduplication, and bass clip library normalization', () => {
  const { mod } = loadModule();
  const state = mod.sanitizeDrumPlaylistState({
    orderedIds: ['preset:b', 123, 'exported:x'],
    hiddenIds: ['preset:c', null],
    aliases: { 'preset:b': '  My Beat  ', bad: 42 },
  });
  assert.deepEqual([...state.orderedIds], ['preset:b', 'exported:x']);
  assert.deepEqual([...state.hiddenIds], ['preset:c']);
  assert.deepEqual({ ...state.aliases }, { 'preset:b': '  My Beat  ' });

  const all = [
    { id: 'preset:a', kind: 'preset', value: 'a', name: 'A' },
    { id: 'preset:b', kind: 'preset', value: 'b', name: 'B' },
    { id: 'preset:c', kind: 'preset', value: 'c', name: 'C' },
    { id: 'exported:x', kind: 'exported', value: 'x', name: 'X' },
  ];
  const resolved = mod.resolveDrumPlaylistEntries(all, state);
  assert.deepEqual(
    [...resolved].map((e) => [e.id, e.name]),
    [
      ['preset:b', 'My Beat'],
      ['exported:x', 'X'],
      ['preset:a', 'A'],
    ]
  );

  assert.equal(
    mod.resolveActiveDrumPlaylistId({ drumConfigMode: 'exported', drumConfigId: 'x', drumPattern: 'a' }),
    'exported:x'
  );
  assert.equal(
    mod.resolveActiveDrumPlaylistId({ drumConfigMode: 'preset', drumPattern: 'a' }),
    'preset:a'
  );

  assert.equal(mod.stepDrumPlaylistEntry([], 'preset:a', 1), null);
  assert.equal(mod.stepDrumPlaylistEntry(resolved, 'preset:b', 1).id, 'exported:x');
  assert.equal(mod.stepDrumPlaylistEntry(resolved, 'preset:b', -1).id, 'preset:a');

  assert.deepEqual([...mod.dedupeNonEmptyStrings(['a', '', 'b', 'a', 'c'])], ['a', 'b', 'c']);

  const lib = mod.normalizeBassClipLibraryState(
    {
      clips: [{ id: 'c1', title: 'One' }, { bad: true }, { id: 'c2', title: 'Two' }],
      order: ['c2', 'ghost', 'c1'],
    },
    (raw) => ({ id: raw.id, hydrated: true })
  );
  assert.equal(lib.clips.length, 2);
  assert.deepEqual([...lib.order], ['c2', 'c1']);
});
