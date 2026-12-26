'use strict';

/**
 * TS-MOD-44b Parity & Non-Duplication Guard: `src/ts/runtime/roomRegistryAndWorlds.ts`
 *
 * Verifies:
 *   1. All 13 rooms (`TOP_NAV_ROOMS`), curated harmonic worlds built via `worldV1Storage.buildWorldExportV1`,
 *      journeys, room/world recommendations, Commons keymap, and Commons 2D field simulation.
 *   2. Strict non-duplication with `worldV1Storage.ts` (zero duplicated World v1 notes/favourites/export
 *      codecs in `roomRegistryAndWorlds.ts`; reuses `buildWorldExportV1` directly from `worldV1Storage.ts`).
 *   3. Wiring & lifecycle safety in `src/runtime/instrument/06_rooms_and_lifecycle.js`.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadRoomWorldsBundle() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/worldV1Storage.ts'),
    path.join(ROOT, 'src/ts/runtime/roomRegistryAndWorlds.ts'),
  ]);
  return new Function(
    `${code}\nreturn { storage: __XenTs_worldV1Storage, rooms: __XenTs_roomRegistryAndWorlds };`
  )();
}

test('TS-MOD-44b: 13 rooms, curated worlds via worldV1Storage, journeys, recommendations & Commons sim', () => {
  const { rooms } = loadRoomWorldsBundle();

  assert.equal(rooms.TOP_NAV_ROOMS.length, 13);
  assert.equal(rooms.getRoomMeta('RESONANCE').id, 'RESONANCE');
  assert.throws(() => rooms.getRoomMeta('UNKNOWN_ID'), /Missing roomRegistry entry/);
  assert.ok(rooms.CURATED_HARMONIC_WORLDS.length >= 10);
  assert.equal(rooms.CURATED_HARMONIC_WORLDS[0].version, 1);

  const recommended = rooms.recommendWorldsForRoom('COMMONS', { limit: 3 });
  assert.equal(recommended.length, 3);
  assert.ok(rooms.recommendRoomsForWorld(rooms.CURATED_HARMONIC_WORLD_DEFS[0]).length >= 1);

  assert.deepEqual(rooms.lookupCommonsKeyAction('a'), { type: 'agentToggle', index: 0 });
  assert.deepEqual(rooms.lookupCommonsKeyAction(' '), { type: 'action' });

  const palette = rooms.buildCommonsRatioPalette('ji');
  const state = rooms.createInitialCommonsFieldState();
  state.agents = rooms.createCommonsAgents(palette);
  assert.equal(state.agents.length, 9);
  const hud = rooms.stepCommonsFieldSimulation(
    state,
    0.016,
    1000,
    {
      width: rooms.COMMONS_CANVAS_WIDTH,
      height: rooms.COMMONS_CANVAS_HEIGHT,
      baseFreq: 220,
      quantizeOn: false,
      quantizeBpm: 92,
      quantizeSubdivision: '16',
      intensity: 'balanced',
      keys: {},
    },
    null,
    () => 0.5
  );
  assert.ok(hud && typeof hud.score === 'number' && typeof hud.integrity === 'number' && typeof hud.state === 'string');
});

test('TS-MOD-44b: strict non-duplication with worldV1Storage and lifecycle preservation in 06', () => {
  const { rooms } = loadRoomWorldsBundle();
  const roomsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/roomRegistryAndWorlds.ts'), 'utf8');
  const jsSrc = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/06_rooms_and_lifecycle.js'), 'utf8');

  assert.match(roomsSrc, /from '\.\/worldV1Storage'/);
  assert.equal(typeof rooms.exportHarmonicWorld, 'undefined');
  assert.equal(typeof rooms.parseWorldNotesMap, 'undefined');
  assert.equal(typeof rooms.parseWorldFavoritesList, 'undefined');
  assert.equal(typeof rooms.addWorldFavorite, 'undefined');
  assert.equal(typeof rooms.removeWorldFavorite, 'undefined');

  assert.match(jsSrc, /__XenTs_roomRegistryAndWorlds\.TOP_NAV_ROOMS/);
  assert.match(jsSrc, /__XenTs_roomRegistryAndWorlds\.stepCommonsFieldSimulation/);
  assert.match(jsSrc, /__XenTs_worldV1Storage/);
  assert.match(jsSrc, /registerRaf:\s*true/);
  assert.match(jsSrc, /droneGain\?\.disconnect\(\)/);
  assert.ok(!/window\.__/.test(roomsSrc), 'TS runtime module must not assign globals on window');
});
