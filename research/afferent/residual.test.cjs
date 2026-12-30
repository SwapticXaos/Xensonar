const test = require('node:test');
const assert = require('node:assert/strict');
const {
  Residual,
  materials,
  observe,
  teach,
  magnitude,
  command,
  mix,
  blindPair,
  patches,
  render,
  cells,
} = require('./lab.cjs');
const { trial } = require('./matrix.cjs');
const sr = 44100;
test('historical activity figures and exact identity replay of sensor histories', () => {
  const base = trial(),
    expected = render({ ...patches[0], mode: 'network', sr });
  assert.equal(base.total, 793);
  assert.deepEqual(
    base.trace,
    expected.trace.map((v) => +(v === 255)),
  );
  const control = trial({}, 'identity', base.history);
  assert.deepEqual(control.l, base.l);
  assert.deepEqual(control.r, base.r);
  const displaced = trial({}, 'permuted', base.history);
  for (let t = 0; t < base.history.length; t++) {
    assert.deepEqual(displaced.history[t].slice().sort(), base.history[t].slice().sort());
  }
  assert.notDeepEqual(displaced.trace, base.trace);
  const off = { p: { ...patches[0].p, sense: 0 } };
  const open = trial(off);
  assert.equal(open.total, 2184);
  assert.deepEqual(trial(off, 'permuted', open.history).trace, open.trace);
});
test('NLMS only sees the command and sensor, with prediction before update and frozen held-out probes', () => {
  for (const rate of [44100, 48000, 96000]) {
    const bank = materials(rate),
      m = new Residual(rate);
    const training = teach(m, bank);
    assert.deepEqual(training[0].adaptive, bank.a);
    const snapshot = m.a.slice();
    const known = observe(m, bank, 'a'),
      foreign = observe(m, bank, 'outside'),
      swap = observe(m, bank, 'swap');
    for (const k of ['input', 'highpass', 'average']) {
      assert.deepEqual(known[k], foreign[k]);
      assert.deepEqual(known[k], swap[k]);
    }
    assert.ok(Math.abs(magnitude(known.adaptive) / magnitude(bank.a) - 0.45 ** 6) < 1e-7);
    assert.deepEqual(foreign.adaptive, bank.a);
    assert.ok(magnitude(swap.adaptive) > magnitude(bank.a));
    for (const x of [0.1, 0.33, 0.5, 0.82]) {
      const y = mix(bank, x);
      assert.ok(magnitude(m.hear(command(x), y, false).adaptive) < 0.009 * magnitude(y));
    }
    const guest = observe(m, bank, 'veil');
    assert.ok(
      magnitude(guest.adaptive.map((y, i) => y - 0.32 * bank.guest[i])) < 0.009 * magnitude(bank.a),
    );
    assert.deepEqual(m.a, snapshot);
    assert.equal(m.count, 12);
    assert.deepEqual(observe(m, bank, 'veil', false, 0).adaptive, guest.input);
    assert.ok(magnitude(observe(m, bank, 'absent').adaptive) > 0.99 * magnitude(bank.a));
    m.clear();
    assert.deepEqual(observe(m, bank, 'a').adaptive, bank.a);
  }
});
test('a time offset exposes waveform-specific cancellation and repeated correlated interference is learned', () => {
  const bank = materials(sr),
    m = new Residual(sr);
  teach(m, bank);
  const x = bank.a.map((_, i) => bank.a[i - 44] ?? 0);
  assert.ok(magnitude(m.hear([1, 0], x, false).adaptive) > 0.5 * magnitude(bank.a));
  for (let j = 0; j < 12; j++) observe(m, bank, 'veil', true);
  assert.ok(magnitude(observe(m, bank, 'veil').adaptive) < 0.002 * magnitude(bank.guest));
  assert.throws(() => m.hear([NaN, 0], bank.a, true));
});
test('blind pair matches full-sequence RMS and peak stays bounded', () => {
  const [a, b] = blindPair(sr, materials(sr), ['veil', 'a', 'outside', 'middle']);
  assert.ok(Math.abs(magnitude(a) - magnitude(b)) < 1e-7);
  assert.notDeepEqual(a, b);
  assert.ok(a.every((v) => Math.abs(v) < 0.81) && b.every((v) => Math.abs(v) < 0.81));
});
test('frozen alignment estimates delays from the sensor without altering training or untagged audio', () => {
  const { delayInput } = require('./lab.cjs');
  for (const sr of [44100, 48000, 96000]) {
    const bank = materials(sr),
      m = new Residual(sr);
    teach(m, bank);
    for (const ms of [0, 0.1, 0.5, 1, 2, 5]) {
      const x = delayInput(bank.a, sr, ms);
      const h = m.hear([1, 0], x, false, 1, true);
      assert.equal(h.lag, Math.round((ms * sr) / 1000));
      assert.ok(magnitude(h.adaptive) < 0.009 * magnitude(x));
      assert.deepEqual(m.hear(null, x, false, 1, true).adaptive, x);
    }
    assert.equal(m.hear([1, 0], delayInput(bank.a, sr, 1), true, 1, true).lag, 0);
  }
});
