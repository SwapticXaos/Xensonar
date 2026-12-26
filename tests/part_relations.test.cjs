'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { relations, S } = require('./helpers/song_analysis.cjs');
const { song, SR } = require('./helpers/meter_synth.cjs');

// Feature vectors as unitVectors() lays them out: coefficients, chroma, density.
const COEFFICIENTS = 3;
const triad = (root, minor) => [root, root + (minor ? 3 : 4), root + 7].map((n) => n % 12);
const bar = (notes, timbre = 0, level = 1) => [
  level,
  timbre,
  -timbre,
  ...Array.from({ length: 12 }, (_, i) => (notes.includes(i) ? 1 : 0.1)),
  0,
];
const cycle = (chords, shift = 0) => [...chords, ...chords].map(([r, minor]) => triad(r + shift, minor));
const vi = [9, true],
  IV = [5, false],
  I = [0, false],
  V = [7, false];
function compare(p, q, timbre = [0, 0], level = [1, 1]) {
  const vectors = [
    ...p.map((x) => bar(x, timbre[0], level[0])),
    ...q.map((x) => bar(x, timbre[1], level[1])),
  ];
  const onsets = vectors.map(() => [1, 0, 1, 0]);
  const spans = [
    { a: 0, b: p.length },
    { a: p.length, b: p.length + q.length },
  ];
  return relations.relate(vectors, onsets, COEFFICIENTS, spans)[0];
}

test('a transposed return is recognised with its interval', () => {
  const verse = cycle([vi, IV, I, V]);
  for (const shift of [1, 2, 3, 6, 7, 11]) {
    const { harmony } = compare(verse, cycle([vi, IV, I, V], shift));
    assert.ok(harmony.distance < 0.001, 'distance at ' + shift);
    assert.equal(harmony.transpose, shift > 6 ? shift - 12 : shift);
    assert.ok(harmony.direct > 0.1);
  }
  assert.equal(compare(verse, verse).harmony.transpose, 0);
});

test('the same cycle started elsewhere is not a return, one bar of cut error is', () => {
  const verse = cycle([vi, IV, I, V]);
  assert.ok(compare(verse, cycle([I, V, vi, IV])).harmony.distance > 0.2);
  const late = compare(verse, cycle([IV, I, V, vi])).harmony;
  assert.ok(late.distance < 0.001);
  assert.equal(late.lag, 1);
});

test('level and sound do not change the harmony, sound is reported separately', () => {
  const verse = cycle([vi, IV, I, V]);
  const quiet = compare(verse, verse, [0, 0], [1, -4]);
  assert.equal(quiet.harmony.distance, 0);
  assert.equal(quiet.timbre, 0);
  const other = compare(verse, verse, [0, 2]);
  assert.equal(other.harmony.distance, 0);
  assert.ok(other.timbre > 1);
});

test('bars without tonal contrast give no harmonic evidence', () => {
  const drums = Array.from({ length: 8 }, () => []);
  assert.equal(compare(drums, drums).harmony, null);
  assert.equal(compare(cycle([vi, IV, I, V]), drums).harmony, null);
});

test('a missing hi-hat changes the rhythm, not the harmony', () => {
  const v = { root: 55, chord: [1, 1.25, 1.5], chordHz: 220, lead: 0 };
  const other = { root: 73.4, chord: [1, 1.2, 1.5, 1.8], chordHz: 293.7, hats: false, lead: 660 };
  const { samples } = song({
    sections: [
      { bars: 8, ...v, hats: true },
      { bars: 8, ...other },
      { bars: 8, ...v, hats: false },
      { bars: 8, ...v, hats: true },
    ],
  });
  const input = S.decimate(samples, SR);
  const plain = S.analyze(input);
  const { debug, ...rest } = S.analyze({ ...input, debug: true });
  assert.equal(JSON.stringify(rest), JSON.stringify(plain), 'diagnostics never change the result');
  assert.equal(plain.debug, undefined);
  const spans = [0, 8, 16, 24].map((a) => ({ a, b: a + 8 }));
  const list = relations.relate(debug.vectors, debug.onsets, debug.coefficients, spans);
  const at = (from, to) => list.find((r) => r.from === from && r.to === to);
  assert.ok(at(0, 2).harmony.distance < 0.1);
  assert.ok(at(0, 1).harmony.distance > at(0, 2).harmony.distance * 2);
  assert.ok(at(0, 2).rhythm > at(0, 3).rhythm * 2);
});
