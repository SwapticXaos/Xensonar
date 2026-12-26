'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadRoomRegistryAndWorlds() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/roomRegistryAndWorlds.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_roomRegistryAndWorlds;`)();
  assert.ok(mod, 'expected __XenTs_roomRegistryAndWorlds');
  return mod;
}

test('TS-MOD-44 room registry metadata & first-run discoverability config', () => {
  const mod = loadRoomRegistryAndWorlds();
  assert.equal(mod.TOP_NAV_ROOMS.length, 13);
  assert.equal(mod.getRoomMeta('MAIN').label, 'I. THE INSTRUMENT');
  assert.equal(mod.getRoomMeta('COMMONS').label, 'VI. RESONANCE COMMONS');
  assert.throws(() => mod.getRoomMeta('NONEXISTENT'), /Missing roomRegistry entry/);

  // MAIN and NEXUS intentionally have no first-run hint
  assert.equal(mod.getRoomFirstRunConfig('MAIN'), null);
  assert.throws(() => mod.requireRoomFirstRunConfig('MAIN'), /Missing first-run room discoverability/);

  // All 11 interactive rooms have firstRunHint & unique firstRunStorageKey
  const storageKeys = new Set();
  for (const room of mod.TOP_NAV_ROOMS.slice(2)) {
    const cfg = mod.requireRoomFirstRunConfig(room.id);
    assert.ok(cfg.hint.length > 10, `${room.id} hint`);
    assert.ok(cfg.storageKey.startsWith('xensonar_'), `${room.id} storageKey`);
    assert.equal(storageKeys.has(cfg.storageKey), false, `unique key ${cfg.storageKey}`);
    storageKeys.add(cfg.storageKey);
  }
});

test('TS-MOD-44 curated harmonic worlds, journeys, recommendations, notes & favorites codecs', () => {
  const mod = loadRoomRegistryAndWorlds();
  assert.equal(mod.CURATED_HARMONIC_WORLD_DEFS.length, 15);
  assert.equal(mod.CURATED_HARMONIC_WORLDS.length, 15);
  assert.equal(mod.HARMONIC_WORLD_JOURNEYS.length, 10);

  // Every journey worldId exists in CURATED_HARMONIC_WORLD_DEFS
  const knownIds = new Set(mod.CURATED_HARMONIC_WORLD_DEFS.map((w) => w.id));
  for (const journey of mod.HARMONIC_WORLD_JOURNEYS) {
    for (const wid of journey.worldIds) {
      assert.ok(knownIds.has(wid), `journey ${journey.id} references known world ${wid}`);
    }
  }

  // Alias expansion (`edo19_light_lattice` -> `19edo-light-lattice`) & journey step lookup
  assert.deepEqual(
    mod.expandWorldIdAliases('edo19_light_lattice'),
    ['edo19_light_lattice', 'edo19-light-lattice', '19edo-light-lattice']
  );
  const journeys = mod.findJourneysContainingWorld('edo19_light_lattice');
  assert.ok(journeys.some((j) => j.id === 'reference-ji-19edo'));
  const step = mod.findJourneyStepForWorld(journeys[0], 'edo19_light_lattice');
  assert.ok(step && step.index >= 0 && step.total >= 2);

  // Room recommendations & world recommendations
  const bpWorld = mod.CURATED_HARMONIC_WORLD_DEFS.find((w) => w.id === 'bp-wash-orbit');
  const rooms = mod.recommendRoomsForWorld(bpWorld);
  assert.deepEqual(rooms, ['RESONANCE', 'L3LAB', 'TOPOLOGY']);

  const commonsWorlds = mod.recommendWorldsForRoom('COMMONS', { limit: 3 });
  assert.equal(commonsWorlds.length, 3);
  assert.equal(commonsWorlds[0].gridTuning, 'ji');

  // Export, equality, favorites deduplication & cap at 24
  const exported = mod.exportHarmonicWorld(bpWorld, '2026-01-01T00:00:00.000Z');
  assert.equal(exported.version, 1);
  assert.equal(mod.areHarmonicWorldsEqual(bpWorld, exported), true);
  assert.equal(mod.formatHarmonicWorldMeta(bpWorld), '330.00 Hz · BP · 1/64 groove · Intensity: dense');

  let favs = mod.addWorldFavorite([], bpWorld, '2026-01-01T00:00:00.000Z');
  assert.equal(favs.length, 1);
  assert.equal(mod.isWorldFavorited(favs, bpWorld), true);
  // Duplicate add returns same list without growing
  favs = mod.addWorldFavorite(favs, bpWorld, '2026-01-02T00:00:00.000Z');
  assert.equal(favs.length, 1);
  favs = mod.removeWorldFavorite(favs, favs[0]);
  assert.equal(favs.length, 0);

  // Safe JSON codecs handle malformed input without throwing
  assert.deepEqual(mod.parseWorldNotesMap('{bad json'), {});
  assert.deepEqual(mod.parseWorldFavoritesList('{"not":"array"}'), []);
  assert.equal(mod.resolveWorldNoteKey({ id: 'abc', label: 'X', gridTuning: 'ji', baseFreq: 220 }), 'id:abc');
  assert.equal(mod.resolveWorldNoteKey({ id: null, label: null, gridTuning: 'ji', baseFreq: 220 }), 'grid:ji:220.0000');

  // Tuning & quantization labels
  assert.equal(mod.formatGridTuningLabel('bp'), 'Bohlen–Pierce');
  assert.deepEqual(mod.resolveCommonsHarmonicLabels(null, 'ji'), { modeLabel: 'Just Intonation', tuningLabel: undefined });
  assert.equal(mod.formatQuantizationSummary({ quantizeOn: true, quantizeBpm: 95.6, quantizeSubdivision: '16' }), 'Quantisierung: 96 BPM · 1/16');
  assert.equal(mod.formatQuantizationSummary({ quantizeOn: false, quantizeBpm: 96, quantizeSubdivision: '16' }), 'Quantisierung: frei');
});

test('TS-MOD-44 Commons room keymap, canvas pointer projection & field physics simulation', () => {
  const mod = loadRoomRegistryAndWorlds();
  assert.deepEqual(mod.lookupCommonsKeyAction('ArrowLeft'), { type: 'cursor', dir: 'left' });
  assert.deepEqual(mod.lookupCommonsKeyAction(' '), { type: 'action' });
  assert.deepEqual(mod.lookupCommonsKeyAction('A'), { type: 'agentToggle', index: 0 });
  assert.deepEqual(mod.lookupCommonsKeyAction('l'), { type: 'agentToggle', index: 8 });
  assert.equal(mod.lookupCommonsKeyAction('z'), undefined);

  // Pointer projection clamps cleanly inside canvas bounds
  const pt = mod.projectClientPointerToCanvas({
    clientX: 150,
    clientY: 200,
    rectLeft: 50,
    rectTop: 100,
    rectWidth: 200,
    rectHeight: 100,
    canvasWidth: 1100,
    canvasHeight: 560,
  });
  assert.equal(pt.x, 550);
  assert.equal(pt.y, 560);

  // Ratio palettes & deterministic agent creation
  const jiAgents = mod.createCommonsAgents('ji', 1100, 560, () => 0.5);
  assert.equal(jiAgents.length, 9);
  assert.equal(jiAgents[0].label, 'Root');
  assert.equal(jiAgents[5].ratio, 1.5);
  const edoAgents = mod.createCommonsAgents('edo12', 1100, 560, () => 0.5);
  assert.equal(edoAgents.length, 9);
  assert.ok(Math.abs(edoAgents[7].ratio - Math.pow(2, 7 / 12)) < 1e-12);

  // Step simulation: pulse hits wisp & agents, bolts spawn, groove flushes queued hits
  const state = mod.createInitialCommonsFieldState(1100, 560);
  state.agents = jiAgents;
  state.pulses.push({ x: state.wispX, y: state.wispY, r: 2, life: 1 });
  const tones = [];
  const hud = mod.stepCommonsFieldSimulation(
    state,
    0.016,
    2000,
    { bpm: 120, grooveOn: false, pulsePower: 1, width: 1100, height: 560 },
    (freq, vol, dur) => tones.push({ freq, vol, dur }),
    () => 0.5
  );
  assert.equal(hud.score, 1);
  assert.equal(hud.integrity, 100);
  assert.equal(hud.state, 'Resonance Open');
  assert.ok(tones.length >= 2, 'expected bolt + wisp hit tones');
  assert.equal(state.bolts.length, 1);
});

test('TS-MOD-44 manifest, barrel export, lifecycle cleanup safety & 06_rooms_and_lifecycle wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const barrel = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  const tsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/roomRegistryAndWorlds.ts'), 'utf8');
  const consumer = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/06_rooms_and_lifecycle.js'), 'utf8');

  assert.match(manifest, /"src\/ts\/runtime\/roomRegistryAndWorlds\.ts"/);
  assert.match(barrel, /export \* as roomRegistryAndWorlds from '\.\/runtime\/roomRegistryAndWorlds';/);
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/);

  // Consumer delegates cleanly to TS-MOD-44
  assert.match(consumer, /__XenTs_roomRegistryAndWorlds\.TOP_NAV_ROOMS/);
  assert.match(consumer, /__XenTs_roomRegistryAndWorlds\.CURATED_HARMONIC_WORLD_DEFS/);
  assert.match(consumer, /__XenTs_roomRegistryAndWorlds\.HARMONIC_WORLD_JOURNEYS/);
  assert.match(consumer, /__XenTs_roomRegistryAndWorlds\.stepCommonsFieldSimulation/);

  // Regression guard: React/DOM lifecycle cleanups in 06_rooms_and_lifecycle.js remain intact
  assert.match(consumer, /window\.removeEventListener\("keydown"/);
  assert.match(consumer, /window\.removeEventListener\("pointerdown"/);
  assert.match(consumer, /window\.removeEventListener\("storage"/);
  assert.match(consumer, /registerRaf:\s*true/);
  assert.match(consumer, /onUnmount:\s*\(\)\s*=>/);
  assert.match(consumer, /droneGain\?\.disconnect\(\)/);
});
