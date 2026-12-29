'use strict';
// NODAL-PULL-01: the Mycelium root is pulled toward the strongest node only while a node has energy.
// Before, "no node" was reported as 220 Hz, and the hum was pulled there without anyone choosing it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const extract = require('./helpers/extract_function.cjs');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(
  path.join(root, 'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js'),
  'utf8'
);
const step = new Function(extract(source, 'Ywe') + '\nreturn Ywe;')();
const compiled = execFileSync('node', [
  path.join(root, 'tools/ts_module.cjs'),
  path.join(root, 'src/ts/runtime/voiceAdmission.ts')
]).toString();
const VA = new Function(compiled + '\nreturn __XenTs_voiceAdmission;')();

const field = (slimLayers, frames) => {
  const nodes = [{ x: 400, y: 300, energy: 0, freq: 330 }];
  const cursor = { x: 400, y: 300, vx: 0, vy: 0 };
  let out;
  for (let i = 0; i < frames; i++) {
    Object.assign(cursor, { x: 400, y: 300, vx: 0, vy: 0 });
    out = step({ nodes, cursor, params: { tension: 0, slimLayers }, width: 800, height: 600 });
  }
  return { dominantFreq: out.dominantFreq, maxEnergy: out.maxEnergy, coherence: 0.5, myceliumBallSpeed: 2 };
};
const rootAt = (hz, f) => VA.resolveHybridFieldFreq(hz, 220, f, (x) => x, 55, 440, 0.64);

test('no node has energy: the root is exactly the ball pitch', () => {
  const f = field(0.8, 60);
  assert.equal(f.maxEnergy, 0);
  assert.equal(f.dominantFreq, 0);
  for (const hz of [80, 220, 330, 420]) assert.ok(Math.abs(rootAt(hz, f) - hz) < 1e-9, hz + ' Hz');
});

test('a charged node still pulls the root toward itself', () => {
  const f = field(0.2, 60);
  assert.ok(f.maxEnergy > 0);
  assert.equal(f.dominantFreq, 330);
  assert.ok(rootAt(420, f) < 419 && rootAt(420, f) > 330);
  assert.ok(rootAt(220, f) > 221 && rootAt(220, f) < 330);
});
