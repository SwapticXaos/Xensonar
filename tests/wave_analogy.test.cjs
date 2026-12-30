const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { compileOne } = require('../tools/ts_module.cjs');
const sandbox = {};
vm.runInNewContext(compileOne(path.resolve(__dirname, '../src/ts/wave/waveContracts.ts')), sandbox);
const factory = sandbox.__XenWaveContracts.createAnalogy;
const { profile, render, find } = new Function('return (' + factory.toString() + ')()')();
const sr = 24000;
const sine = (hz, amp, n = sr) =>
  Float32Array.from({ length: n }, (_, i) => amp * Math.sin((i * 2 * Math.PI * hz) / sr));
const a = sine(200, 0.1),
  b = sine(540, 0.07),
  p = profile([a], sr);
const opts = { dynamics: 1, colour: 1, mix: 1 };
test('identical examples and dry mix leave B sample exact, silent target cannot leak A', () => {
  const q = profile([b], sr);
  assert.deepEqual(render([b], sr, p, p, opts).channels[0], b);
  assert.deepEqual(render([b], sr, p, q, { ...opts, mix: 0 }).channels[0], b);
  assert.ok(render([new Float32Array(sr)], sr, p, q, opts).channels[0].every((x) => x === 0));
});
test('gain gesture spans a different duration, keeps anti-phase stereo, inverse and edges', () => {
  const q = profile([a.map((v, i) => (i < sr / 2 ? v * 2 : v * 0.5))], sr);
  const x = sine(770, 0.1, 2 * sr);
  for (const direction of [1, -1]) {
    const [l, r] = render([x, x.map((v) => -v)], sr, p, q, {
      ...opts,
      dynamics: direction,
      colour: 0,
    }).channels;
    assert.equal(l.length, x.length);
    assert.equal(l.at(-1), x.at(-1));
    assert.ok(l.every((v, i) => v === -r[i]));
    for (const i of [sr / 2 + 5, sr * 1.5 + 5])
      assert.ok(Math.abs(l[i] / x[i] - (i < sr ? 2 : 0.5) ** direction) < 0.01);
  }
});
test('colour changes the spectral balance independently of dynamics, with peak protection', () => {
  const mix = (l, h) => {
    const hi = sine(7000, h);
    return sine(120, l).map((v, i) => v + hi[i]);
  };
  const one = profile([mix(0.2, 0.04)], sr),
    two = profile([mix(0.04, 0.2)], sr);
  const x = mix(0.1, 0.1),
    out = render([x], sr, one, two, { ...opts, dynamics: 0 }).channels[0];
  const ratio = (y) => {
    const f = profile([y], sr)[10];
    return f[3] - f[1];
  };
  assert.ok(ratio(out) > ratio(x) + 6);
  assert.ok(
    render([mix(0.48, 0.48)], sr, one, two, opts).channels[0].every(
      (v) => Number.isFinite(v) && Math.abs(v) <= 1,
    ),
  );
});
test('search excludes A, ranks level-invariant relatives and rejects flat evidence', () => {
  const a = Array.from({ length: 25 }, (_, i) => [-30 + (i % 7), 0, 0, -45 + (i % 5)]);
  const q = a.map((r) => r.map((v) => v - 6));
  const song = [...a, ...q, ...q];
  for (const tone of [false, true])
    assert.deepEqual(
      find(a, song, 0, tone).map((h) => h.start),
      [25, 50],
    );
  assert.equal(find(a, Array(100).fill([-120, 0, 0, -120]), null, false).length, 0);
});
test('a single peak cannot turn down a later quiet phrase', () => {
  const x = sine(540, 0.07);
  x[1000] = 0.95;
  const q = profile([a.map((v) => v * 2)], sr);
  const out = render([x], sr, p, q, opts).channels[0];
  assert.ok(Math.abs(out[1000]) <= 1);
  assert.ok(Math.abs(out[12005] - 2 * x[12005]) < 0.00001);
  assert.equal(out.at(-1), x.at(-1));
});
