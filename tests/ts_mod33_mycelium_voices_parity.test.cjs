'use strict';
// TS-MOD-33: drone modulation and Myzel layer moved from minified JavaScript to src/ts/runtime/myceliumVoices.ts.
// The old code is frozen in the fixture; both must give the same bits.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const { clampNum, lerpNum, foldIntoRange } = require('./helpers/shared_numeric.cjs');
const voices = new Function(
  `${compileOne(path.join(ROOT, 'src/ts/runtime/myceliumVoices.ts'))}\nreturn __XenTs_myceliumVoices;`
)();
const fixture = fs.readFileSync(path.join(__dirname, 'fixtures/legacy_mycelium_voices.js'), 'utf8');
const old = new Function('clampNum', 'lerpNum', `${fixture}\nreturn { Fd, IT, ET };`)(clampNum, lerpNum);

let seed = 33;
const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const pick = (list) => list[Math.floor(random() * list.length)];
const LABELS = ['Root', 'root', '3/2', '5/4', '7/4', '15/8', '2/1', '3/0', '0/3', 'free node'];

function snapshot() {
  const state = old.Fd();
  for (const key of Object.keys(state)) if (typeof state[key] === 'number') state[key] = random() * 1.3 - 0.1;
  state.myceliumBallSpeed = random() * 15;
  for (let i = Math.floor(random() * 6); i > 0; i -= 1) state.nodeEnergyByLabel[pick(LABELS)] = random();
  state.activeNodeLabel = pick([null, ...LABELS]);
  state.nearestNodeLabel = pick([null, ...LABELS]);
  state.constellationRatios = Array.from({ length: Math.floor(random() * 5) }, () => 1 + random() * 2);
  for (const key of Object.keys(state)) if (key.startsWith('constellation') && random() < 0.15) state[key] = undefined;
  return state;
}

test('the empty snapshot is unchanged and fresh on every call', () => {
  assert.deepStrictEqual(voices.emptyMyceliumSnapshot(), old.Fd());
  assert.notEqual(voices.emptyMyceliumSnapshot().nodeEnergyByLabel, voices.emptyMyceliumSnapshot().nodeEnergyByLabel);
});

test('drone modulation and Myzel layer', () => {
  for (let i = 0; i < 9000; i += 1) {
    const state = i < 9 ? old.Fd() : snapshot();
    const amount = random() * 1.4 - 0.2;
    const baseHz = pick([27.5, 55, 110, 432, 5000, random() * 300 + 0.01]);
    const ball = ['scanner', 'orbit', 'pressure'][i % 3];
    const node = ['ji', 'hybrid', 'field'][Math.floor(i / 3) % 3];
    assert.deepStrictEqual(voices.deriveDroneModulation(state, amount), old.IT(state, amount));
    assert.deepStrictEqual(
      voices.deriveMyceliumLayer(state, amount, baseHz, ball, node),
      old.ET(state, amount, baseHz, ball, node),
      `${ball} ${node}`
    );
  }
});

test('a base frequency of 0 or below ends (the old code looped forever)', () => {
  for (const baseHz of [0, -55]) {
    const layer = voices.deriveMyceliumLayer(old.Fd(), 0.5, baseHz, 'orbit', 'hybrid');
    assert.ok(layer.formantCenters.every((hz) => hz >= 170 && hz <= 3600));
  }
});

test('foldIntoRange', () => {
  assert.equal(foldIntoRange(55, 90, 5400), 110);
  assert.equal(foldIntoRange(9000, 90, 5400), 4500);
  for (const unusable of [0, -1, NaN, Infinity]) assert.equal(foldIntoRange(unusable, 90, 5400), 90);
});
