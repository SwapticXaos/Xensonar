'use strict';
// TS-MOD-36: sound selection and pitch of particles and waves moved from minified JavaScript to src/ts/runtime/particleSound.ts.
// The old code is frozen in the fixture. Only a particle pitch outside the range differs: it stays in tune now.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const numeric = require('./helpers/shared_numeric.cjs');
const sound = new Function(`${compileOne(path.join(ROOT, 'src/ts/runtime/particleSound.ts'))}\nreturn __XenTs_particleSound;`)();

const PRESETS = [{ value: 'glass_ping' }, { value: 'crystal_bowl' }, { value: 'dust_chime' }];
const CATALOG = { 'particle:glass_ping': { particlePresetId: 'glass_ping' }, 'wave:only': { particlePresetId: null } };
const lookup = (id) => CATALOG[id];
const octave = { particle: 1, wave: 1, keyboard: 1 };
const octaves = { factor: (lane) => octave[lane] };
const holdInterval = { factor: () => 1.5 };
const old = new Function(
  ...Object.keys(numeric), 'gS', 'LF', '__XenOctaves', '__XenHoldInterval',
  `${fs.readFileSync(path.join(__dirname, 'fixtures/legacy_particle_sound.js'), 'utf8')}\nreturn { BT, jH, zhe, NT, Ghe };`
)(...Object.values(numeric), PRESETS, lookup, octaves, holdInterval);
const catalog = { isPreset: (id) => PRESETS.some((p) => p.value === id), presetOf: (id) => lookup(id)?.particlePresetId };

test('selection: the same sound for presets, samples, catalog entries and unknown names', () => {
  for (const id of [
    '', null, undefined, 'glass_ping', 'crystal_bowl', 'dust_chime', 'particle:glass_ping', 'wave:only', 'unknown',
    'sample:a', 'sample:', 'sample:resident-sample:x', 'resident-sample:b', 'resident-elastic-sample:c',
  ]) {
    const now = sound.readParticleSound(id, catalog);
    assert.deepEqual(now, old.BT(id), String(id));
    assert.equal(sound.synthPresetOf(now), old.jH(id), String(id));
    assert.equal(sound.synthPresetOf(now), old.Ghe(id).synthPresetId, String(id));
  }
});

test('wave pitch: identical, with sector, exact keys, octave switches and the held interval', () => {
  for (const lineHz of [0, -5, NaN, Infinity, undefined, 1, 30, 47.9, 48, 220, 441.3, 7999, 8001, 12000, 30000])
    for (const lane of ['wave', 'keyboard'])
      for (const factor of [0.125, 1, 4])
        for (const held of [false, true, 0.5])
          for (const sector of [false, true])
            for (const exact of [false, true]) {
              octave[lane] = factor;
              const before = old.zhe({ baseFreq: lineHz, isSector: sector, octaveHeld: held, sourceLane: lane, openKeyboardPitch: exact });
              const holdFactor = typeof held === 'number' ? held : held ? holdInterval.factor() : 1;
              assert.equal(
                sound.waveToneHz({ lineHz, factor: holdFactor * factor, sector, exact }), before.playbackFreq,
                JSON.stringify({ lineHz, lane, factor, held, sector, exact })
              );
            }
});

test('particle pitch: identical inside the range; outside it moves by whole octaves', () => {
  let inside = 0, outside = 0;
  for (const root of [0, NaN, 24, 31, 55, 110, 261.6, 700, 2000, 5000, 9000])
    for (const ratio of [0.25, 0.5, 1, 9 / 8, 3 / 2, 7 / 4, 2, 4])
      for (const factor of [0.125, 0.5, 1, 2, 8]) {
        octave.particle = factor;
        const now = sound.particlePitch(root, ratio, factor);
        const before = old.NT({ rootFreq: root, ratio });
        assert.equal(now.rootFreq, before.rootFreq);
        const wanted = now.rootFreq * ratio * factor;
        if (wanted >= 40 && wanted <= 2400) {
          inside += 1;
          assert.equal(now.playbackFreq, before.playbackFreq);
          continue;
        }
        outside += 1;
        assert.ok(now.playbackFreq >= 40 && now.playbackFreq <= 2400);
        const octavesMoved = Math.log2(now.playbackFreq / wanted);
        assert.ok(Math.abs(octavesMoved - Math.round(octavesMoved)) < 1e-9, `${root} ${ratio} ${factor}`);
      }
  assert.ok(inside > 200 && outside > 50, `${inside} / ${outside}`);
});

test('a particle has one pitch, whether Quantize is on or off', () => {
  octave.particle = 1;
  assert.notEqual(old.NT({ rootFreq: 55, ratio: 1, minHz: 40 }).playbackFreq, old.NT({ rootFreq: 55, ratio: 1, minHz: 80 }).playbackFreq);
  assert.equal(sound.particlePitch(55, 1, 1).playbackFreq, 55);
});
