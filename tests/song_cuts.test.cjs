'use strict';
// Inner cuts and starts of returns. Hand-made bars (every bar is a point) make the truth exact; one test runs on real PCM.
// Usage: node --test tests/song_cuts.test.cjs
const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { S, structure } = require('./helpers/song_analysis.cjs');
const { song, SR } = require('./helpers/meter_synth.cjs');

const matrix = (points) => {
  const n = points.length;
  return Float64Array.from({ length: n * n }, (_, i) =>
    Math.hypot(...points[Math.floor(i / n)].map((x, k) => x - points[i % n][k])),
  );
};
const segment = (sound, profile = sound, fromStart = false) =>
  structure.segment(matrix(sound), matrix(profile), sound.length, 2, 4, undefined, undefined, fromStart);

// A (12 bars) B (12) A (12). The sound never changes inside a part, only the repetition profile takes a step in A.
const partOf = (i) => (i >= 12 && i < 24 ? 4 : 0);
const steps = (first, second) => {
  const sound = Array.from({ length: 36 }, (_, i) => [partOf(i), (i % 2) * 0.6]);
  const inside = (i) => (i < 12 && i >= first) || (i >= 24 && i - 24 >= second);
  return segment(
    sound,
    sound.map(([x, y], i) => [x, y, inside(i) ? 2 : 0]),
  );
};

test('a cut between equal halves is dropped unless another return is cut at the same bar', () => {
  const once = steps(6, 99);
  assert.ok(once.edges.includes(6), 'the change is noticed');
  assert.deepEqual(
    once.parts.map((p) => [p.a, p.b, p.subs]),
    [
      [0, 12, null],
      [12, 24, null],
      [24, 36, null],
    ],
  );
  const elsewhere = steps(4, 7);
  assert.deepEqual([elsewhere.parts[0].subs, elsewhere.parts[2].subs], [null, null]);
  const both = steps(6, 6);
  assert.deepEqual(
    [both.parts[0].subs, both.parts[2].subs],
    [
      [
        [0, 6],
        [6, 12],
      ],
      [
        [24, 30],
        [30, 36],
      ],
    ],
  );
});

test('a steady verse and chorus have no inner cuts in real audio', () => {
  const A = { root: 55, chord: [1, 1.25, 1.5], chordHz: 220, hats: true, lead: 440 },
    B = { root: 73.4, chord: [1, 1.2, 1.5, 1.8], chordHz: 293.7, hats: false, lead: 660 };
  const { samples } = song({ bpm: 120, S: 4, sections: [A, B, A].map((v) => ({ bars: 12, ...v })) });
  const r = S.analyze({ ...S.decimate(samples, SR), debug: true });
  assert.ok(r.debug.edges.length > 4, 'small changes are noticed: ' + r.debug.edges);
  assert.deepEqual(
    r.parts.map((p) => [p.label, p.bars, p.subParts]),
    [
      ['A', 12, null],
      ['B', 12, null],
      ['A', 12, null],
    ],
  );
});

test('a return starts where the opening started, one stray bar before it goes to the part before', () => {
  const cycle = [
      [0, 0],
      [1.5, 0],
      [0, 1.5],
      [1.5, 1.5],
    ],
    A = Array.from({ length: 8 }, (_, i) => cycle[i % 4]),
    B = Array.from({ length: 7 }, (_, i) => [5, i % 2]);
  const bars = [...A, ...B, [1.5, 2.5], ...A];
  const starts = (fromStart) => segment(bars, bars, fromStart).parts.map((p) => p.a);
  assert.deepEqual(starts(true), [0, 8, 16]);
  assert.deepEqual(starts(false), [0, 8, 15], 'without a certain opening the cut stays as measured');
});
