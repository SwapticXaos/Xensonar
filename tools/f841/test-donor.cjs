// Node 24, standalone. Compare the historical inline IFFT to the shared JS FFT.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { createDonorNoiseBank } = require('./contracts/donorNoiseBank.ts');
const { createDonorResidualTexture } = require('./contracts/donorResidualTexture.ts');
const root = process.argv[2] || resolve(__dirname, '../..');
require(resolve(root, 'src/audio/00_dsp_primitives.js'));
assert.equal(globalThis.__XenFFT.engine, 'js');
const source = readFileSync(resolve(root, 'src/app/forge/06_donor_audio_and_audition.js'), 'utf8');
function extract(name) {
  const match = source.match(new RegExp('^function ' + name + String.raw`\([^)]*\) \{[\s\S]*?^\}`, 'gm'));
  assert.equal(match?.length, 1, 'Review donor extraction for ' + name);
  return Function('"use strict"; return ' + match[0])();
}
const noise = extract('bU'), texture = extract('yU');
let banks = 0, samples = 0;
for (const rate of [8000, 22050, 44100, 48000, 96000]) {
  for (const n of [1, 2, 6, 12, 24, 64]) {
    const ref = createDonorNoiseBank(rate, n), live = noise(rate, n);
    assert.deepEqual(live.poles, ref.poles);
    for (const value of [() => 0, () => NaN, () => -1, () => Infinity,
      () => 1, i => i + 1, i => Math.sin(i), i => +(i === n - 1)]) {
      const amps = Array.from({length: n}, (_, i) => value(i));
      const coeff = live.coefficientsFor(amps);
      assert.deepEqual(coeff, ref.coefficientsFor(amps));
      assert.ok(coeff.every(Number.isFinite));
      if (!amps.some(x => Number.isFinite(x) && x > 0)) assert.ok(coeff.every(x => x === 0));
      banks++;
    }
  }
}
const a = [0.1, 0.5, 0, 0.8], b = [0.8, 0.2, 0.4, 0.3];
for (const rate of [11025, 44100, 48000, 96000]) {
  const starts = new Set();
  for (const voice of [0, 1, 17]) {
    const ref = createDonorResidualTexture(rate, voice), live = texture(rate, voice);
    let first;
    for (let i = 0; i < 8192; i++) {
      if (i === 4103) { ref.reset(); live.reset(); }
      const mix = i === 4103 ? 0 : i / 8192;
      const actual = live.read(a, b, mix);
      assert.ok(Number.isFinite(actual));
      assert.equal(actual, ref.read(a, b, mix), [rate, voice, i].join('/'));
      if (i === 0) { first = actual; starts.add(first); }
      if (i === 4103) assert.notEqual(actual, first, 'Reset rewound the random sequence');
      samples++;
    }
    live.reset();
    for (let i = 0; i < 4097; i++) assert.equal(live.read([0], [0], 0), 0);
  }
  assert.equal(starts.size, 3, 'Voice seeds collapsed');
}
console.log('Donor parity passed:', banks, 'coefficient vectors,', samples, 'samples plus silence after reset');
