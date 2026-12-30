const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  Field,
  Body,
  Instrument,
  initial,
  shape,
  sites,
  cells,
  render,
  patches,
  listen,
  match,
  wav,
} = require('./lab.cjs');
const empty = new Float64Array(cells);
test('ring with R >= 2 returns every eight ticks only for R < 8, under full transmission', () => {
  for (let hold = 2; hold <= 18; hold++) {
    const g = new Field();
    g.touch(0, 1);
    for (let i = 0; i < 32; i++) {
      g.advance({ ...initial, link: 1, hold }, 'network', empty);
      assert.equal(g.fire[0] > 0, i === 0 || (hold < 8 && i % 8 === 0));
    }
  }
});
test('isolated extension travels one site per tick without another command', () => {
  const g = new Field();
  g.touch(0, 1);
  for (let i = 0; i < sites; i++) {
    g.advance(initial, 'isolate', empty);
    assert.equal(
      g.fire.findIndex((x) => x > 0),
      i,
    );
    assert.equal(g.total, i + 1);
  }
  g.advance(initial, 'isolate', empty);
  assert.equal(g.total, sites);
});
test('two fronts collide once and die without reflection', () => {
  const g = new Field();
  g.touch(0, 1);
  g.touch(sites - 1, 1);
  for (let i = 0; i < 12; i++) {
    g.advance(initial, 'isolate', empty);
    assert.equal(g.fire.filter((v) => v > 0).length, i < 6 ? 2 : i === 6 ? 1 : 0);
  }
});
test('the local refractory gate rejects a rapid repeat', () => {
  const g = new Field();
  for (let i = 0; i <= 7; i++) {
    g.touch(8, 1);
    g.advance({ ...initial, hold: 6 }, 'direct', empty);
  }
  assert.equal(g.total, 2);
});
test('recruitment reroutes a repeated request; fixed allocation cannot', () => {
  const press = { time: 0, cell: 0, force: 1, goal: 0 };
  for (const mode of ['fixed', 'network']) {
    const inst = new Instrument({ ...initial, step: 50, link: 0 }, 48000, mode, [
      press,
      { ...press, time: 0.05 },
    ]);
    inst.step();
    inst.step();
    assert.equal(inst.field.fire.filter((v) => v > 0).length, mode === 'fixed' ? 1 : 2);
  }
});
test('centred strike cancels even modes; above guard band receives no energy', () => {
  const b = new Body({ ...initial, hz: 320, stiffness: 0.032 }, 8000);
  b.strike(7 * sites + 6, 1, false);
  for (let m = 2; m <= 8; m += 2) assert.ok(Math.abs(shape(6, m)) < 1e-12);
  assert.ok(b.re[7 * 9] > 0);
  assert.equal(b.re.at(-1), 0);
});
test('silence stays silent including audio input and level compensation', () => {
  const t = render({ ...patches[0], events: [], sr: 22050, mode: 'network' });
  assert.deepEqual(listen([t.l], 22050), []);
  match(t, t);
  assert.equal(t.peak, 0);
  assert.equal(t.total, 0);
});
test('spatial permutation freezes every firing and changes timbre at equal stereo RMS', () => {
  const a = render({ ...patches[0], sr: 44100, mode: 'network' }),
    b = render({ ...patches[0], sr: 44100, mode: 'shuffle' });
  assert.deepEqual(a.trace, b.trace);
  match(a, b);
  const rms = (t) =>
    Math.sqrt([t.l, t.r].reduce((s, c) => s + c.reduce((v, x) => v + x * x, 0), 0) / (2 * t.l.length));
  assert.ok(Math.abs(rms(a) - rms(b)) < 1e-7);
  assert.ok(a.l.some((x, i) => Math.abs(x - b.l[i]) > 0.05));
  for (const t of [a, b]) assert.ok(t.l.every((v) => Number.isFinite(v) && Math.abs(v) < 0.851));
  const data = wav(a);
  assert.equal(data.length, 44 + 44100 * 8 * 4);
  assert.equal(new DataView(data.buffer).getUint32(24, true), 44100);
});
test('a change in callback block length leaves rendered samples intact', () => {
  const run = (n) => {
    const a = new Instrument(initial, 48000, 'network', patches[0].events);
    const out = new Float32Array(48000);
    for (let i = 0; i < out.length; i += n) a.run(out.subarray(i, i + n), new Float32Array(n));
    return out;
  };
  assert.deepEqual(run(128), run(48000));
});
test('removing mechanical feedback changes activation in the coupled patch', () => {
  const a = render({ ...patches[0], sr: 44100, mode: 'network' }),
    b = render({ ...patches[0], sr: 44100, mode: 'open' });
  assert.ok(a.trace.some((v, i) => (v === 255) !== (b.trace[i] === 255)));
});

test('R=1 allows two-step re-entry on a single bidirectional path even without the ring', () => {
  const g = new Field();
  g.touch(0, 1);
  for (let n = 0; n < 16; n++) {
    g.advance({ ...initial, hold: 1 }, 'isolate', empty);
    assert.equal(g.fire[0] > 0, n % 2 === 0);
  }
});
test('one-impulse preset demonstrates the transition on the actual eight-second clock', () => {
  const patch = patches[3];
  const count = (hold) => render({ ...patch, p: { ...patch.p, hold }, sr: 44100, mode: 'network' }).total;
  assert.equal(count(7), 1456);
  assert.equal(count(8), 104);
});
test('stiffness changes the score only when mechanical sensing is enabled', () => {
  const patch = patches[0];
  function run(mode, stiffness) {
    return render({ ...patch, p: { ...patch.p, stiffness }, mode, sr: 44100 });
  }
  const first = run('open', 0),
    second = run('open', 0.02);
  assert.deepEqual(first.trace, second.trace);
  assert.ok(first.l.some((v, i) => Math.abs(v - second.l[i]) > 0.01));
  assert.notEqual(run('network', 0).total, run('network', 0.02).total);
});
test('matched intervention changes timing at fixed event count, only after contact', () => {
  const { compare, divergence } = require('./lab.cjs');
  const spec = { ...patches[0], sr: 44100, mode: 'replay', probe: { cell: 29, time: 2, force: 1.75 } };
  const [a, b] = compare(spec);
  const d = divergence(a, b);
  assert.equal(a.total, b.total);
  assert.equal(d.changed, 92);
  assert.ok(d.first > 2);
  const end = Math.round(d.first * a.sr);
  for (const ch of ['l', 'r']) assert.deepEqual(a[ch].subarray(0, end), b[ch].subarray(0, end));
  assert.ok(a.l.some((x, i) => Math.abs(x - b.l[i]) > 0.01));
  for (const req of [
    { ...spec, probe: undefined },
    { ...spec, p: { ...initial, sense: 0 } },
  ]) {
    const [x, y] = compare(req);
    assert.deepEqual(x.l, y.l);
    assert.deepEqual(x.r, y.r);
  }
});
test('a continuation learned from successive relative displacements travels to an untrained starting lane', () => {
  const { compare, divergence } = require('./lab.cjs');
  const [a, b] = compare({ ...patches[4], sr: 44100, mode: 'forget' });
  assert.equal(divergence(a, b).first, 4.8);
  assert.deepEqual(a.l.subarray(0, 44100 * 4.8), b.l.subarray(0, 44100 * 4.8));
  const k = 120 * cells + 6 * sites + 7;
  assert.equal(a.trace[k], 255);
  assert.notEqual(b.trace[k], 255);
  assert.ok(a.replies > 0);
  assert.equal(b.replies, 0);
});
test('one exposure, inconsistent successors, or an expired gap cannot complete a phrase', () => {
  const p = { ...initial, memory: 1, step: 40, sense: 0, link: 0 };
  for (const list of [
    [
      [0, 1],
      [0.2, 15],
      [2, 27],
    ],
    [
      [0, 1],
      [0.2, 15],
      [2, 1],
      [2.2, 36],
      [4, 27],
    ],
    [
      [0, 1],
      [1, 15],
      [2, 1],
      [3, 15],
      [4, 27],
    ],
  ]) {
    const events = list.map(([time, cell]) => ({ cell, time, force: 1 }));
    assert.equal(render({ events, p, sr: 22050, mode: 'network' }).replies, 0);
  }
});
