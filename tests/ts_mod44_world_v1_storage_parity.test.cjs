'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod44() {
  const code = compileBundle([path.join(ROOT, 'src/ts/runtime/worldV1Storage.ts')]);
  const mod = new Function(`${code}\nreturn __XenTs_worldV1Storage;`)();
  assert.ok(mod, 'must export __XenTs_worldV1Storage');
  return mod;
}

function makeWorld(overrides = {}) {
  return {
    id: 'ji-commons-practice-space',
    label: 'JI · Commons Practice Space',
    description: 'Warm pad grid tuned in Just Intonation.',
    baseFreq: 220,
    gridTuning: 'ji',
    quantizeOn: true,
    quantizeBpm: 92,
    quantizeSubdivision: '16',
    tags: ['ji', 'warm'],
    profile: { intensity: 'gentle', density: 0.4 },
    mood: 'calm',
    ...overrides,
  };
}

test('TS-MOD-44 independent fixtures: World v1 export, summary, and identity matching', () => {
  const mod = loadTsMod44();
  assert.equal(mod.WORLD_EXPORT_VERSION, 1);
  assert.equal(mod.WORLD_NOTES_STORAGE_KEY, 'xensonar.worldNotes.v1');
  assert.equal(mod.WORLD_FAVORITES_STORAGE_KEY, 'xensonar.worldFavorites.v1');

  const world = makeWorld();
  assert.equal(mod.formatWorldSummary(world), '220.00 Hz · JI · 1/16 groove · Intensity: gentle');
  assert.equal(
    mod.formatWorldSummary({ baseFreq: 146.832, gridTuning: 'bp', quantizeOn: false }),
    '146.83 Hz · BP · Free time',
  );

  // Export v1 produces defensive copies of tags & profile
  const exported = mod.buildWorldExportV1(world, '2026-12-26T00:00:00.000Z');
  assert.equal(exported.version, 1);
  assert.equal(exported.exportedAt, '2026-12-26T00:00:00.000Z');
  world.tags.push('mutated');
  world.profile.intensity = 'harsh';
  assert.deepEqual(exported.tags, ['ji', 'warm']);
  assert.equal(exported.profile.intensity, 'gentle');

  // Matching by ID takes precedence when both IDs are non-empty
  assert.equal(mod.worldsMatch({ id: 'w1', baseFreq: 220, gridTuning: 'ji' }, { id: 'w1', baseFreq: 440, gridTuning: '12edo' }), true);
  assert.equal(mod.worldsMatch({ id: 'w1', baseFreq: 220, gridTuning: 'ji' }, { id: 'w2', baseFreq: 220, gridTuning: 'ji' }), false);

  // Without IDs, matches by tuning, baseFreq (<= 0.01 Hz), quantize, subdivision, BPM (<= 0.5)
  assert.equal(
    mod.worldsMatch(
      { baseFreq: 220.005, gridTuning: '19edo', quantizeOn: true, quantizeSubdivision: '8', quantizeBpm: 120.2 },
      { baseFreq: 220.0, gridTuning: '19edo', quantizeOn: true, quantizeSubdivision: '8', quantizeBpm: 120.0 },
    ),
    true,
  );
  assert.equal(
    mod.worldsMatch(
      { baseFreq: 220.02, gridTuning: '19edo', quantizeOn: true, quantizeSubdivision: '8', quantizeBpm: 120.0 },
      { baseFreq: 220.0, gridTuning: '19edo', quantizeOn: true, quantizeSubdivision: '8', quantizeBpm: 120.0 },
    ),
    false,
  );
});

test('TS-MOD-44 independent fixtures: World v1 notes round-trip, key precedence, blank deletion & malformed recovery', () => {
  const mod = loadTsMod44();

  const byId = { id: 'my-world', label: 'Ignored', gridTuning: 'ji', baseFreq: 220 };
  const byLabel = { id: '', label: 'Solar Orbit', gridTuning: '19edo', baseFreq: 196 };
  const byGrid = { id: '', label: '', gridTuning: 'bp', baseFreq: 146.8324 };

  assert.equal(mod.getWorldNoteKey(byId), 'id:my-world');
  assert.equal(mod.getWorldNoteKey(byLabel), 'label:Solar Orbit');
  assert.equal(mod.getWorldNoteKey(byGrid), 'grid:bp:146.8324');

  // Round-trip write -> stringify -> parse -> read -> whitespace delete
  let map = {};
  map = mod.updateWorldNoteInMap(map, byId, '  Keep fifths open  ');
  map = mod.updateWorldNoteInMap(map, byGrid, 'Tritave anchor');
  const raw = mod.stringifyWorldNotes(map);
  const restored = mod.parseWorldNotesJson(raw);
  assert.equal(mod.readWorldNoteFromMap(restored, byId), '  Keep fifths open  ');
  assert.equal(mod.readWorldNoteFromMap(restored, byGrid), 'Tritave anchor');

  // Whitespace-only text removes the key cleanly without mutating the previous object
  const afterDelete = mod.updateWorldNoteInMap(restored, byId, '   \t\n  ');
  assert.equal('id:my-world' in afterDelete, false);
  assert.equal(mod.readWorldNoteFromMap(afterDelete, byId), '');
  assert.equal(mod.readWorldNoteFromMap(afterDelete, byGrid), 'Tritave anchor');

  // Malformed or non-object payloads recover safely to {}
  assert.deepEqual(mod.parseWorldNotesJson(null), {});
  assert.deepEqual(mod.parseWorldNotesJson('{bad-json'), {});
  assert.deepEqual(mod.parseWorldNotesJson('["not","a","map"]'), {});
  assert.deepEqual(mod.parseWorldNotesJson('42'), {});
});

test('TS-MOD-44 independent fixtures: World v1 favourites round-trip, deduplication, 24-item cap & removal', () => {
  const mod = loadTsMod44();

  let list = [];
  const w1 = makeWorld({ id: 'w-1', label: 'World 1' });
  list = mod.addWorldFavorite(list, w1, '2026-12-26T00:01:00.000Z');
  assert.equal(list.length, 1);
  assert.equal(mod.isWorldFavorited(list, w1), true);

  // Duplicate ID is not re-added
  const sameRef = mod.addWorldFavorite(list, w1, '2026-12-26T00:02:00.000Z');
  assert.equal(sameRef.length, 1);

  // JSON round-trip preserves exact v1 payload
  const roundTripped = mod.parseWorldFavoritesJson(mod.stringifyWorldFavorites(list));
  assert.deepEqual(roundTripped, list);
  assert.deepEqual(mod.parseWorldFavoritesJson('{"not":"an-array"}'), []);
  assert.deepEqual(mod.parseWorldFavoritesJson('{broken'), []);

  // Adding 26 distinct worlds caps at MAX_WORLD_FAVORITES (24), keeping newest first
  let capped = [];
  for (let i = 0; i < 26; i += 1) {
    capped = mod.addWorldFavorite(
      capped,
      makeWorld({ id: `w-${i}`, baseFreq: 100 + i }),
      `2026-12-26T00:${String(i).padStart(2, '0')}:00.000Z`,
    );
  }
  assert.equal(capped.length, 24);
  assert.equal(capped[0].id, 'w-25');
  assert.equal(capped[23].id, 'w-2');

  // Removal matches by exportedAt
  const afterRemove = mod.removeWorldFavorite(capped, { exportedAt: capped[0].exportedAt });
  assert.equal(afterRemove.length, 23);
  assert.equal(afterRemove[0].id, 'w-24');
  assert.equal(mod.removeWorldFavorite(afterRemove, {}).length, 23);
});

test('TS-MOD-44 wiring: 06_rooms_and_lifecycle.js delegates World v1 storage to __XenTs_worldV1Storage', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/06_rooms_and_lifecycle.js'), 'utf8');
  assert.ok(src.includes('__XenTs_worldV1Storage'), '06_rooms_and_lifecycle.js must delegate to __XenTs_worldV1Storage');
  assert.ok(src.includes('WORLD_NOTES_STORAGE_KEY: w6'), 'w6 storage key binding must be preserved');
  assert.ok(src.includes('WORLD_FAVORITES_STORAGE_KEY: ZF'), 'ZF storage key binding must be preserved');
});
