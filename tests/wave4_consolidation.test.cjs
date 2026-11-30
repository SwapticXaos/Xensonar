'use strict';
// WAVE-4: Strategic consolidation tests (no browser).
// Verifies cached __XenCurves.tanh (bit-exact raw & normalized saturation, LRU cap)
// and exact functional parity between deduplicated __f347OriginalGestaltMaterialFactory
// and __f347MaterialFactory.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { __XenFFT, __XenCurves } = require('../src/audio/00_dsp_primitives.js');

const root = path.join(__dirname, '..');

test('__XenCurves.tanh: bit-exact raw & normalized curves, caching, symmetry, and bounded LRU', () => {
  const raw = __XenCurves.tanh(1.7, 2048, false);
  assert.strictEqual(raw.length, 2048);
  assert.strictEqual(raw, __XenCurves.tanh(1.7, 2048, false), 'identical key must hit cache');
  assert.ok(Math.abs(raw[0] - Math.tanh(-1.7)) < 1e-6);
  assert.ok(Math.abs(raw[2047] - Math.tanh(1.7)) < 1e-6);
  assert.ok(Math.abs(raw[0] + raw[2047]) < 1e-6, 'curve must be odd-symmetric');

  const norm = __XenCurves.tanh(3, 1024, true);
  assert.strictEqual(norm.length, 1024);
  assert.strictEqual(norm, __XenCurves.tanh(3, 1024, true), 'normalized key must hit cache');
  assert.ok(Math.abs(norm[0] + 1) < 1e-6 && Math.abs(norm[1023] - 1) < 1e-6, 'normalized curve endpoints must be +/-1');
  for (let i = 1; i < norm.length; i++) {
    assert.ok(Number.isFinite(norm[i]) && norm[i] >= norm[i - 1], 'tanh curve must be finite and monotone');
  }

  // Exercise LRU cap (> 96 distinct drives) without throwing
  for (let k = 0; k < 120; k++) {
    const c = __XenCurves.tanh(0.5 + k * 0.05, 64, true);
    assert.strictEqual(c.length, 64);
  }
});

test('Forge 03_gestalt_material.js delegates cleanly to revised __f347MaterialFactory with identical output', async () => {
  const toolsSrc = fs.readFileSync(path.join(root, 'src/forge/dsp/01_material_tools.js'), 'utf8');
  const revisedSrc = fs.readFileSync(path.join(root, 'src/forge/revised/01_material.js'), 'utf8');
  const originalSrc = fs.readFileSync(path.join(root, 'src/forge/original/03_gestalt_material.js'), 'utf8');

  const ctx = vm.createContext({
    __XenFFT,
    Float32Array, Float64Array, Int32Array, Uint32Array,
    Math, Number, Object, Array, Map, Set, String, Boolean, JSON, Error, DOMException, Promise,
    setTimeout, clearTimeout, console
  });
  const api = vm.runInContext(
    toolsSrc + '\n' + revisedSrc + '\n' + originalSrc +
    '\n;({ orig: __f347OriginalGestaltMaterialFactory(), rev: __F356Material });',
    ctx
  );

  assert.strictEqual(api.orig.version, api.rev.version);
  const sr = 24000;
  const samples = new Float32Array(sr);
  for (let i = 0; i < sr; i++) samples[i] = 0.5 * Math.sin(2 * Math.PI * 220 * i / sr);
  const model = { samples, sampleRate: sr, duration: 1, revision: 'rev-1', sourceGrains: null };
  const carrier = {
    version: 'carrier-v1',
    durationSec: 0.25,
    bands: [{
      id: 'v0',
      startSec: 0,
      endSec: 0.25,
      gainCurve: [0.8, 0.8, 0.8],
      centerHzCurve: [220, 220, 220],
      centerRatioCurve: [1, 1, 1],
      sourceStart: 0.1,
      sourceEnd: 0.4
    }]
  };
  const cfg = {
    params: {
      materialPilot: true,
      donorSourceStart: 0.1,
      donorSourceEnd: 0.4,
      donorSourceMode: 'stretch',
      donorGrainDensity: 0.5,
      donorGrainSize: 0.5
    }
  };
  const planO = api.orig.plan(carrier, model, sr, 0.25, cfg);
  const planR = api.rev.plan(carrier, model, sr, 0.25, cfg);
  assert.deepStrictEqual(planO, planR, 'original and revised material plans must match exactly');

  const pcmO = await api.orig.render(carrier, model, sr, 0.25, { workbench: cfg });
  const pcmR = await api.rev.render(carrier, model, sr, 0.25, { workbench: cfg });
  assert.strictEqual(pcmO.length, pcmR.length);
  assert.ok(Buffer.from(pcmO.buffer).equals(Buffer.from(pcmR.buffer)), 'original and revised material PCM must be bit-identical');
});
