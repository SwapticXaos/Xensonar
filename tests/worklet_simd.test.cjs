'use strict';
// HOLO-SIMD-01 / AETHER-SIMD-01: the compiled loops of Holomorph and Aetherloom sound like the JavaScript loops they replace, and the
// engines still run where the browser has no WebAssembly SIMD.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(root, 'tools/ts_module.cjs'));
const load = (file) => new Function(compileOne(path.join(root, file)) + ';return __XenTs_' + path.basename(file, '.ts'))();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const { wasmFromText } = load('src/ts/core/wasmModule.ts');
const SR = 44100;
const holo = new Function(['01_params', '02_kernel', '02b_simd', '03_factory'].map((f) => read('src/holomorph/' + f + '.js')).join('\n') +
  ';return { create: createHolomorphKernel, ranges: HOLO_RANGES, params: holoParams, factory: HOLO_FACTORY, wasm: HOLO_WASM }')();

/** Largest difference of two renders, and the peak of the first. */
function compare(a, b) {
  let apart = 0, peak = 0;
  for (let c = 0; c < a.length; c++) for (let i = 0; i < a[c].length; i++) { apart = Math.max(apart, Math.abs(a[c][i] - b[c][i])); peak = Math.max(peak, Math.abs(a[c][i])); }
  return { apart, peak };
}

test('the embedded code is what the header says, and a broken text gives null', () => {
  for (const file of ['src/holomorph/02b_simd.js', 'src/ts/schwebwerk/simd.ts']) {
    const [, sha, text] = /WASM-BEGIN sha256:(\w+) bytes:\d+\*\/'([^']+)'/.exec(read(file));
    assert.equal(crypto.createHash('sha256').update(Buffer.from(text, 'base64')).digest('hex'), sha, file);
    assert.ok(wasmFromText(text) instanceof WebAssembly.Module, file);
  }
  assert.equal(wasmFromText('AAAA'), null);
});

for (const rate of [SR, 96000]) test('Holomorph: every factory sound is the same with and without SIMD at ' + rate + ' Hz', () => {
  const module = wasmFromText(holo.wasm);
  for (const [name, , sound] of holo.factory) for (const degree of [2, 3]) {
    const runs = [null, module].map((simd) => {
      const k = holo.create(rate, holo.ranges, simd), out = [new Float32Array(128 * 300), new Float32Array(128 * 300)];
      k.setAll(holo.params(sound), true); k.setDegree(degree);
      for (let b = 0; b < 300; b++) {
        if (b % 30 === 0) { k.noteOn(b / 30, 90 * 2 ** ((b * 7 % 31) / 12), 0.8, [1, 1.5, 2, 2.25, 3, 4, 4 / 3], 0, b % 60 === 30); k.noteOff(b / 30 - 5); }
        if (b % 3 === 0) k.bend(Math.floor(b / 30), 110 * 2 ** (Math.sin(b / 40)), null, 1);
        k.render(out[0].subarray(b * 128, b * 128 + 128), out[1].subarray(b * 128, b * 128 + 128), 128);
      }
      return out;
    });
    const { apart, peak } = compare(...runs);
    assert.ok(peak > 0.01 && apart < 1e-5, name + ', degree ' + degree + ': ' + apart + ' at peak ' + peak);
  }
});

test('Aetherloom: every factory sound is the same with and without SIMD, also for odd block lengths', () => {
  const { engineModule } = load('src/ts/schwebwerk/engine.ts'), sounds = load('src/ts/schwebwerk/sounds.ts'), { LOOPS } = load('src/ts/schwebwerk/simd.ts');
  const list = Object.values(sounds).find((v) => Array.isArray(v) && v[0]?.params), engines = [engineModule(), engineModule(wasmFromText(LOOPS))];
  assert.ok(list.length > 10);
  const room = [[new Float32Array(128).map((_, i) => 0.1 * Math.sin(i * 0.2))], [new Float32Array(128).map((_, i) => 0.1 * Math.sin(i * 0.37))]];
  for (const { name, params } of list) for (const split of [128, 51]) {
    const runs = engines.map((M) => {
      const e = new M.Engine(SR), out = Array.from({ length: 6 }, () => new Float32Array(128 * 300));
      for (let h = 0; h < 3; h++) e.set(params, h);
      e.setGround([110, 147, 196, 262, 330, 440]);
      for (let b = 0; b < 300; b++) {
        if (b % 30 === 0) { e.noteOn(b / 30, 110 * 2 ** ((b * 7 % 31) / 12), 0.8, (b / 30) % 3, 0); e.noteOff(b / 30 - 6); }
        if (b % 3 === 0) e.bend(Math.floor(b / 30), 110 * 2 ** (Math.sin(b / 40)));
        const block = out.map((x) => x.subarray(b * 128, b * 128 + 128));
        e.renderHands(block, 0, split, room); if (split < 128) e.renderHands(block, split, 128, room);
      }
      return out;
    });
    const { apart, peak } = compare(...runs);
    // The voices listen to each other and move: last digits grow a little over the seconds.
    assert.ok(apart < 1e-3, name + ', split ' + split + ': ' + apart + ' at peak ' + peak);
    // Silent Bow only moves other voices; on its own it is meant to be silent.
    assert.equal(peak > 0.01, name !== 'Silent Bow', name + ' sounds');
  }
});

test('the Live Room hands the compiled loops to both AudioWorklets', () => {
  assert.match(read('src/holomorph/06_engine.js'), /wasmFromText\.toString\(\) \+ '\)\(' \+ JSON\.stringify\(HOLO_WASM\)/);
  assert.match(read('src/ts/schwebwerk/host.ts'), /engineModule\.toString\(\)\}\)\(\(\$\{wasmFromText\.toString\(\)\}\)/);
});
