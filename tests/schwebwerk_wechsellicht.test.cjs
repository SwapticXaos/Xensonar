'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../research/schwebwerk/node.cjs');
const { Engine } = load('../../src/ts/schwebwerk/engine.ts');
const { toEngine, FACTORY, clean } = load('../../src/ts/schwebwerk/sounds.ts');
const { particleField } = load('../../src/ts/schwebwerk/particleField.ts');
const sound = (name, more) => ({ ...toEngine(FACTORY.find((f) => f.name === name).params, 220), ...more });
function play(engine, time) {
  const o = Array.from({ length: 6 }, () => new Float32Array(Math.round(engine.sr * time)));
  engine.renderHands(o);
  return o;
}
function amplitude(x, sr, hz) {
  let re = 0,
    im = 0;
  for (let i = 0; i < x.length; i++) {
    const phi = (i * 2 * Math.PI * hz) / sr,
      a = x[i] * (1 - Math.cos((2 * Math.PI * i) / x.length));
    re += a * Math.cos(phi);
    im += a * Math.sin(phi);
  }
  return (2 * Math.hypot(re, im)) / x.length;
}
for (const sr of [44100, 48000, 96000])
  test('measured spectra, silent bow, habituation and recovery at ' + sr, () => {
    for (const imprint of [-1, 1]) {
      const e = new Engine(sr);
      e.set({ ...sound('Chromaflux'), imprint, listen: 'other' }, 1);
      e.set(sound('Harmonic Bow', { level: 0 }), 0);
      e.noteOn(1, 165, 0.65, 1);
      play(e, 0.25);
      const before = play(e, 0.12)[2];
      e.noteOn(2, 495, 0.85, 0);
      play(e, 0.1);
      const o = play(e, 0.12);
      assert.ok(o[0].every((x) => x === 0) && o[1].every((x) => x === 0));
      const ratio = (x, f) => amplitude(x, sr, f) / amplitude(before, sr, f);
      const third = ratio(o[2], 495),
        second = ratio(o[2], 330),
        sixth = ratio(o[2], 990);
      assert.ok(
        imprint > 0
          ? third > 2.5 && sixth > 2.5 && second < 0.3
          : third < 0.2 && sixth < 0.2 && Math.abs(second - 1) < 0.01,
        JSON.stringify({ third, second, sixth }),
      );
      const later = ratio(play(e, 1)[2], 495);
      assert.ok(Math.abs(later - 1) < Math.abs(third - 1) * 0.92);
      e.bend(2, 330);
      play(e, 0.12);
      const moved = ratio(play(e, 0.1)[2], 330);
      assert.ok(imprint > 0 ? moved > 2.5 : moved < 0.2);
      e.noteOff(2);
      assert.ok(Math.abs(ratio(play(e, 0.15)[2], 330) - 1) > 0.25);
      play(e, 2.1);
      assert.ok(Math.abs(ratio(play(e, 0.12)[2], 330) - 1) < 0.01);
      assert.equal(e.view()[0].cents, 0);
    }
  });
test('a bow below the bass neither anchors nor colours an ordinary terrain patch', () => {
  const run = (bow) => {
    const e = new Engine(48000);
    e.set(sound('Gahjer World'), 1);
    e.set(sound('Harmonic Bow', { level: 0 }), 0);
    e.noteOn(1, 177, 0.7, 1);
    if (bow) e.noteOn(2, 88.5, 0.9, 0);
    return play(e, 0.5)[2];
  };
  assert.deepEqual(run(true), run(false));
});
test('same-hand-only contact can be excluded and an old patch starts dry', () => {
  assert.equal(clean({}).imprint, 0);
  assert.equal(clean({}).output, 'audio');
  for (const listen of ['own', 'other']) {
    const e = new Engine(48000, { ...sound('Chromaflux'), listen });
    e.noteOn(1, 150);
    e.noteOn(2, 450);
    play(e, 0.25);
    const match = e.view()[0].contacts[2];
    assert.ok(listen === 'other' ? match < 1e-8 : match > 0.5);
  }
});
test('a chord wins over particles and company even if every reservation arrives in the same quantum', () => {
  for (const company of [0, 20]) {
    const e = new Engine(48000, { company });
    for (let i = 1; i <= 20; i++) e.noteOn(i, 175 + i, 0.75, 1);
    for (let i = 21; i < 60; i++) e.noteOn(i, 350 + i, 0.9, 2);
    play(e, 0.02);
    assert.deepEqual(
      e
        .view()
        .filter((v) => v.hand === 1 && !v.company)
        .map((v) => v.id)
        .sort((a, b) => a - b),
      Array.from({ length: 20 }, (_, i) => i + 1),
    );
  }
});
test('idle terrain expires, even when six seconds span more than 1024 original columns', () => {
  const e = new Engine(96000, { release: 0.03 });
  e.noteOn(1, 220, 0.8, 1, 0.09);
  play(e, 0.5);
  assert.ok(e.idle && e.land.some((x) => x > 0));
  e.advanceSilence(96000 * 5);
  assert.ok(e.land.some((x) => x > 0));
  e.advanceSilence(96000 * 2);
  assert.ok(e.land.every((x) => x === 0));
});
test('the X gradient focuses a silent bow from many intersections to one', () => {
  const e = new Engine(48000);
  e.set(sound('Chromaflux'), 1);
  e.set(sound('Harmonic Bow', { level: 0 }), 0);
  e.noteOn(1, 150, 0.7, 1);
  e.noteOn(2, 300, 0.7, 0);
  play(e, 0.25);
  assert.ok(e.view()[0].contacts[3] > 0.5);
  e.hands[0].motion = 1;
  play(e, 1.5);
  const c = e.view()[0].contacts;
  assert.ok(c[1] > 0.35 && c[3] < 0.02);
});
test('external keyboard changes the wave spectrum, X reverses the response, no input passes through', () => {
  const sr = 48000;
  const keys = Float32Array.from(
    { length: sr / 2 },
    (_, i) =>
      0.12 * Math.sin((2 * Math.PI * 450 * i) / sr) + 0.005 * Math.sin((2 * Math.PI * 1933 * i) / sr),
  );
  function render(x, level = 1, listen = 'all', play = true) {
    const e = new Engine(sr, { ...sound('Chromaflux'), listen, keys: level });
    if (play) e.noteOn(1, 150);
    e.hands[0].motion = x;
    const o = Array.from({ length: 6 }, () => new Float32Array(keys.length));
    e.renderHands(o, 0, keys.length, [[keys], []]);
    assert.ok(o.slice(2).every((ch) => ch.every((v) => v === 0)));
    return o[0].slice(-sr / 5);
  }
  const dry = render(0, 0),
    bloom = render(0),
    carve = render(1),
    neutral = render(0.5);
  assert.deepEqual(render(0, 1, 'own'), dry);
  assert.deepEqual(neutral, render(0.5, 0));
  const bright = render(1, 0);
  assert.ok(amplitude(bright, sr, 1350) > 1.5 * amplitude(dry, sr, 1350));
  assert.ok(amplitude(bright, sr, 150) < 0.7 * amplitude(dry, sr, 150));
  assert.ok(render(0, 1, 'all', false).every((v) => v === 0));
  const at = (f) => amplitude(f, sr, 450);
  assert.ok(at(bloom) > 2 * at(dry) && at(carve) < 0.5 * at(dry));
  assert.ok(amplitude(bloom, sr, 1933) < 1e-5);
});
test('a particle moves a band with Y and changes its extent with X only while there is audio', () => {
  const field = new Float32Array(12);
  const sr = 48000;
  function render(x, y, level = 0.14, enabled = true) {
    particleField(
      field,
      { width: 110, height: 110, enabled: [enabled], agents: [{ x, y, lastHit: 500 }] },
      500,
    );
    const e = new Engine(sr, sound('Chromaflux'));
    e.setField(field);
    e.noteOn(1, 150);
    const particles = Float32Array.from(
      { length: sr / 2 },
      (_, i) => level * Math.sin((2 * Math.PI * 4000 * i) / sr),
    );
    const o = Array.from({ length: 6 }, () => new Float32Array(particles.length));
    e.renderHands(o, 0, particles.length, [[], [particles]]);
    return o[0].slice(-sr / 5);
  }
  const low = render(110, 90),
    high = render(110, 40),
    wide = render(0, 90),
    a = (v, n) => amplitude(v, sr, 150 * n);
  assert.ok(a(low, 3) > 3 * a(high, 3) && a(high, 8) > 3 * a(low, 8));
  assert.ok(a(wide, 4) > 2 * a(low, 4));
  assert.deepEqual(render(0, 90, 0), render(110, 10, 0));
  assert.deepEqual(render(0, 90, 0.14, false), render(110, 10, 0.14, false));
});
