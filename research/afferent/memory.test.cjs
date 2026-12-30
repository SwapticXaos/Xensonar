const test = require('node:test');
const assert = require('node:assert/strict');
const {
  patches,
  render,
  compare,
  divergence,
  Instrument,
  cells,
  sites,
  readImprint,
} = require('./lab.cjs');
const fork = patches[5],
  sr = 44100,
  p = fork.p;
const reference = render({ ...fork, sr, mode: 'network', events: fork.events.slice(0, 12) });
const seed = reference.imprint;

test('identical prefix; fork changes both lane and duration from approach direction', () => {
  const [a, b] = compare({ ...fork, sr, mode: 'single' });
  assert.equal(a.contextual, 2);
  assert.equal(b.replies, 0);
  assert.equal(divergence(a, b).first, 5.76);
  assert.deepEqual(a.l.subarray(0, 144 * a.hop), b.l.subarray(0, 144 * a.hop));
  assert.equal(a.trace[144 * cells + 6 * sites + 6], 255);
  assert.equal(a.trace[191 * cells + 6], 255);
  assert.equal(a.total - b.total, 26);
});

function trial(lane, sign, gap, mode = 'network', settings = p, imprint = seed) {
  const cell = (i) => ((lane + i + 8) % 8) * sites + 6;
  const e = new Instrument(
    settings,
    sr,
    mode,
    [
      { time: 0, cell: cell(-2 * sign), force: 1 },
      { time: gap * 0.04, cell: cell(0), force: 1 },
    ],
    imprint,
  );
  const hits = [];
  e.run(new Float32Array(sr * 2), new Float32Array(sr * 2), () => {
    for (let i = 0; i < cells; i++)
      if (e.field.fire[i] && e.memory.due[i] === e.tick - 1) hits.push([i, e.tick - 1]);
  });
  assert.deepEqual(e.memory.table.export(), imprint);
  return hits;
}

test('frozen transitions generalise across rotations and cue tempi without updating', () => {
  for (let lane = 0; lane < 8; lane++)
    for (const sign of [-1, 1])
      for (const gap of [3, 5, 8]) {
        const expected = ((lane + sign * 3 + 8) % 8) * sites + 6;
        assert.deepEqual(trial(lane, sign, gap), [[expected, gap + Math.round((8 * gap) / 5)]]);
        assert.deepEqual(trial(lane, sign, gap, 'single'), []);
        assert.deepEqual(trial(lane, sign, gap, 'network', { ...p, follow: 0 }), [[expected, gap + 8]]);
      }
});
test('reversing the demonstrated exits reverses the response; unseen approach stays open', () => {
  const swapped = render({
    ...fork,
    sr,
    mode: 'network',
    events: fork.events
      .slice(0, 12)
      .map((e, i) =>
        i % 3 === 2 ? { ...e, cell: ((4 - Math.floor(e.cell / sites) + 8) % 8) * sites + 6 } : e,
      ),
  });
  assert.deepEqual(trial(3, 1, 5, 'network', p, swapped.imprint), [[6, 13]]);
  assert.deepEqual(trial(3, 0.5, 5), []);
});
test('reject corrupt data before passing snapshots into the audio thread', () => {
  assert.deepEqual(readImprint(JSON.parse(JSON.stringify(seed)), sites, cells), seed);
  for (const edges of [
    [],
    [seed.edges[0], seed.edges[0]],
    [[1, 104, 1, 1, 1]],
    [[2, 2, 2, NaN, 2]],
    [[13, 1, 2, 2, 0]],
    [[1, 1, 1, -1, 1]],
  ])
    assert.throws(() => readImprint({ ...seed, edges }, sites, cells));
});
test('modal exchange is norm preserving for two already sounding bodies and cannot excite silence', () => {
  const { Body } = require('./lab.cjs');
  const body = new Body(p, sr);
  const energy = () => body.re.reduce((s, x, i) => s + x * x + body.im[i] ** 2, 0);
  body.anticipate(6, 19, 48000, 1);
  body.exchange.advance(body.re, body.im);
  assert.equal(energy(), 0);
  body.strike(6, 0.9, false);
  body.strike(19, 0.5, false);
  body.im[9] = 0.83;
  const before = energy();
  for (let i = 1; i < 48000; i++) body.exchange.advance(body.re, body.im);
  assert.ok(Math.abs(energy() - before) < 1e-9);
  assert.equal(body.exchange.remaining, 0);
  const moving = new Body(p, sr);
  moving.strike(6, 0.9, false);
  moving.anticipate(6, 19, 4410, 1);
  moving.run(new Float32Array(4410), new Float32Array(4410), 0, 4410);
  assert.ok(Math.hypot(moving.re[0], moving.im[0]) < 1e-8);
  assert.ok(Math.hypot(moving.re[9], moving.im[9]) > 0.4);
});
test('anticipation precedes the expected strike without altering the input or reading its future', () => {
  const [a, b] = compare({ ...fork, p: { ...p, flux: 1, sense: 0 }, mode: 'still', sr });
  assert.deepEqual(a.trace, b.trace);
  const first = a.l.findIndex((v, i) => v !== b.l[i]);
  assert.ok(first >= 139 * a.hop && first < 144 * a.hop);
  const truncated = render({
    ...fork,
    p: { ...p, flux: 1, sense: 0 },
    events: fork.events.slice(0, 14),
    mode: 'network',
    sr,
  });
  const full = render({ ...fork, p: { ...p, flux: 1, sense: 0 }, mode: 'network', sr });
  assert.deepEqual(truncated.l.subarray(0, 170 * a.hop), full.l.subarray(0, 170 * a.hop));
});

test('resonance alone changes PCM without extra strikes or an altered gesture', () => {
  const [a, b] = compare({
    ...fork,
    p: { ...p, flux: 1, sense: 0, resonanceOnly: true },
    sr,
    mode: 'still',
  });
  assert.equal(a.replies, 0);
  assert.deepEqual(a.answers, []);
  assert.deepEqual(a.trace, b.trace);
  assert.deepEqual(a.contacts, b.contacts);
  assert.deepEqual(
    a.routes.map(({ tick, end }) => [tick, end]),
    [
      [139, 144],
      [178, 191],
    ],
  );
  assert.deepEqual(b.routes, []);
  assert.notDeepEqual(a.r, b.r);
});

test('a same-tick prediction cannot consume the next arrival before its own recall', () => {
  const { Memory, Field } = require('./lab.cjs');
  const mem = new Memory(sites, cells, 20);
  const field = new Field();
  for (const i of [1, 2]) {
    mem.due[i] = 4;
    mem.strength[i] = 1;
    mem.order[i] = 1;
    mem.table.observe(i, i + 1, 3, 0);
    mem.table.observe(i, i + 1, 3, 0);
  }
  mem.prepare(4, field);
  field.advance(p, 'network', new Float64Array(cells));
  mem.finish(4, field, 1);
  assert.equal(mem.replies, 2);
  assert.equal(mem.due[2], 7);
  assert.equal(mem.due[3], 7);
});
