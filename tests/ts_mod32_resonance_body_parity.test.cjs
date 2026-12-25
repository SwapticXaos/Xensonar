'use strict';
// TS-MOD-32: exciter profiles (wave starters, particles) and the drone body moved from minified JavaScript to
// src/ts/runtime/resonanceBody.ts. The old code is frozen in the fixture; both must give the same bits.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const { clampNum, lerpNum } = require('./helpers/shared_numeric.cjs');
const body = new Function(
  `${compileOne(path.join(ROOT, 'src/ts/runtime/resonanceBody.ts'))}\nreturn __XenTs_resonanceBody;`
)();
const fixture = fs.readFileSync(path.join(__dirname, 'fixtures/legacy_resonance_body.js'), 'utf8');
const old = new Function(
  'clampNum', 'lerpNum',
  `${fixture}\nreturn { wave: __wave39MakeBodyProfile, kH, PH, Vpe, RH, dH, uH };`
)(clampNum, lerpNum);

const casesOf = (from, to) =>
  [...fixture.slice(fixture.indexOf(from), fixture.indexOf(to)).matchAll(/case "(\w+)":/g)].map((match) => match[1]);
const WAVE = casesOf('const __wave39MakeBodyProfile', 'const kH = ');
const PARTICLE = casesOf('const kH = ', 'const PH = ');
const DRONES = [
  'metallic', 'vocal_choir', 'reed_drone', 'pulse_matrix', 'glass_pipe', 'membrane_bloom', 'bronze_reed', 'dust_bow', 'cello',
  'saxophon', 'warm_pad', 'unknown', undefined,
];

let seed = 32;
const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const maybe = (value) => (random() < 0.2 ? [undefined, null, -1, 3][Math.floor(random() * 4)] : value);

test('wave-starter profiles', () => {
  assert.equal(WAVE.length, 15);
  for (const preset of [...WAVE, 'unknown', 'toString']) assert.deepStrictEqual(body.waveExciterProfile(preset), old.wave(preset), preset);
});

test('every wave-starter preset of the app has its own profile', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src/audio/05ab_wave_starter_sample_preview_and_synth.js'), 'utf8');
  const table = source.slice(source.indexOf('MAe = {'), source.indexOf('YW = {'));
  const presets = [...table.matchAll(/^ {4}(\w+): \[/gm)].map((match) => match[1]);
  assert.deepEqual([...presets].sort(), [...WAVE].sort());
});

test('particle profiles over the whole gradient', () => {
  assert.equal(PARTICLE.length, 22);
  const steps = [-1, 0, 0.1, 0.37, 0.5, 0.83, 1, 2];
  for (const preset of [...PARTICLE, 'unknown'])
    for (const brightness of steps)
      for (const attackHardness of steps)
        assert.deepStrictEqual(
          body.particleExciterProfile(preset, { brightness, attackHardness }),
          old.kH(preset, { brightness, attackHardness }),
          `${preset} ${brightness} ${attackHardness}`
        );
});

const MATERIAL_WORDS = { Membran: 'Membrane', Holz: 'Wood' };

test('drone body: field, timbre, modes', () => {
  const labels = new Set();
  for (let i = 0; i < 6000; i += 1) {
    const snapshot = {
      constellationTension: maybe(random()), tensionField: maybe(random()), constellationFlux: maybe(random()),
      constellationBrightness: maybe(random()), constellationCentroidX: maybe(random()), constellationCentroidY: maybe(random()),
      constellationRatios: maybe(Array.from({ length: Math.floor(random() * 5) }, () => 1 + random() * 3)),
      coherence: maybe(random()), myceliumBallSpeed: maybe(random() * 20), layoutSpread: maybe(random()), nearestNodeEnergy: maybe(random()),
    };
    if (!Array.isArray(snapshot.constellationRatios)) snapshot.constellationRatios = undefined;
    const controls = i % 5 ? { coupling: random(), material: random() * 1.2, air: random(), roughness: random(), resonance: random() } : body.DEFAULT_BODY_CONTROLS;
    const gate = random() * 1.4 - 0.2;
    const root = [0, -5, NaN, 27.5, 110, 440, 3000, 9000][i % 8] || random() * 600;
    const preset = DRONES[i % DRONES.length];

    const field = body.deriveModField(snapshot, gate, controls);
    assert.deepStrictEqual(field, old.RH(snapshot, gate, controls));
    const timbre = body.deriveBodyTimbre(snapshot, field, controls);
    const before = old.dH(snapshot, field, controls);
    before.materialLabel = MATERIAL_WORDS[before.materialLabel] ?? before.materialLabel;
    assert.deepStrictEqual(timbre, before);
    labels.add(timbre.materialLabel);
    const modal = body.deriveModalBody(snapshot, root, timbre, field, preset);
    assert.deepStrictEqual(modal, old.PH(snapshot, root, timbre, field, preset));
    for (const label of ['Root', '1/1', '3/2', '7/4', '2/1', '5/2', '9/2', '3/0', '0/3', 'no ratio', ''])
      assert.equal(body.partialGainFor(label, modal.partialGroups), old.Vpe(label, modal.partialGroups), label);
  }
  assert.deepEqual([...labels].sort(), ['Glass', 'Membrane', 'Metal', 'Tube', 'Wood']);
});
