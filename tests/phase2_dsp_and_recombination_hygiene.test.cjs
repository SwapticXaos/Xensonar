'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { collectAudit } = require('../tools/arch_recombination_map.cjs');

test('Zero standalone radix-2 FFT butterfly loops remain outside canonical 00_dsp_primitives.js', () => {
  const report = collectAudit();
  assert.deepEqual(
    report.duplicateFftFiles,
    [],
    `Unexpected duplicate radix-2 FFT loop(s): ${report.duplicateFftFiles.join(', ')}`
  );
  assert.ok(report.idbInventory.length >= 10, 'IDB inventory should enumerate active/historical DBs');
  assert.ok(report.recombinationQueue.length >= 5, 'Donor recombination queue should identify TS-MOD-12+ targets');
});

test('02_donor_routing_and_hearing.js T6e delegates to __XenFFT with < 1e-11 numerical parity against reference DFT', () => {
  const dspSrc = fs.readFileSync(path.join(ROOT, 'src/audio/00_dsp_primitives.js'), 'utf8');
  const donorSrc = fs.readFileSync(path.join(ROOT, 'src/forge/ui/02_donor_routing_and_hearing.js'), 'utf8');
  const start = donorSrc.indexOf('function T6e(');
  const end = donorSrc.indexOf('function B6e(', start);
  assert.ok(start > 0 && end > start, 'T6e and L6e should exist in 02_donor_routing_and_hearing.js');

  const snippet = donorSrc.slice(start, end);
  assert.match(snippet, /__XenFFT/);

  const sandbox = { Math, Float64Array, Float32Array, Uint32Array, Int32Array, Map, Set, Array, Number, Error, console };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(dspSrc, sandbox);
  vm.runInContext(snippet + '\nglobalThis.__T6e = T6e; globalThis.__L6e = L6e;', sandbox);

  assert.equal(sandbox.__L6e(2000), 2048);

  const N = 64;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const refRe = new Float64Array(N);
  const refIm = new Float64Array(N);
  for (let n = 0; n < N; n++) {
    re[n] = Math.sin((2 * Math.PI * 3 * n) / N) + 0.5 * Math.cos((2 * Math.PI * 11 * n) / N);
    im[n] = 0.25 * Math.sin((2 * Math.PI * 7 * n) / N);
  }
  for (let k = 0; k < N; k++) {
    let sr = 0;
    let si = 0;
    for (let n = 0; n < N; n++) {
      const ang = (-2 * Math.PI * k * n) / N;
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      sr += re[n] * c - im[n] * s;
      si += re[n] * s + im[n] * c;
    }
    refRe[k] = sr;
    refIm[k] = si;
  }

  sandbox.__T6e(re, im);

  let maxErr = 0;
  for (let k = 0; k < N; k++) {
    maxErr = Math.max(maxErr, Math.abs(re[k] - refRe[k]), Math.abs(im[k] - refIm[k]));
  }
  assert.ok(maxErr < 1e-11, `Expected T6e/__XenFFT parity < 1e-11, got ${maxErr}`);
});
