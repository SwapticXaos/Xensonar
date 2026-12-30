const test = require('node:test');
const assert = require('node:assert/strict');
const { scales, cents, project, study, approach } = require('./lab.cjs');
test('signed degree motion crosses periods without an octave assumption', () => {
  for (const grid of scales)
    for (let d = -15; d <= 15; d++)
      assert.ok(Math.abs(cents(grid, d + grid.steps.length) - cents(grid, d) - grid.period) < 1e-8);
  assert.throws(() => cents({ steps: [], period: 1200 }, 0));
  assert.ok(Math.abs(project(scales[2], 13, 1, false).center - 660) < 1e-9);
});
test('degree and interval projections preserve the two pitches actually played', () => {
  for (const grid of scales)
    for (const d of [-1, 1]) {
      const a = project(grid, 2, d, false),
        b = project(grid, 2, d, true);
      assert.equal(a.from, b.from);
      assert.equal(a.center, b.center);
      assert.ok(Math.abs(b.target / b.center - project(scales[0], 0, d, false).target / 220) < 1e-9);
    }
  assert.ok(Math.abs(project(scales[0], -1, 1, true).delta) > 30);
});
test('no prior difference, no target activation in shade, no intervention at zero', () => {
  for (const sr of [44100, 48000]) {
    const pitch = project(scales[0], 2, 1, false);
    const ref = study(pitch, 'dry', 1, sr);
    for (const mode of ['shade', 'move']) {
      const t = study(pitch, mode, 1, sr);
      assert.deepEqual(
        t.samples.subarray(0, Math.round(sr * approach)),
        ref.samples.subarray(0, Math.round(sr * approach)),
      );
      assert.notDeepEqual(t.samples, ref.samples);
      assert.equal(t.targetPower > 0, mode === 'move');
      assert.deepEqual(study(pitch, mode, 0, sr).samples, ref.samples);
      assert.ok(t.samples.every((x) => Number.isFinite(x) && Math.abs(x) < 1));
    }
  }
});
