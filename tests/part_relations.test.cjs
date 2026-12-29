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

const harmonyOf = (direct, distance = direct, transpose = 0, movement = 0.4) => ({
  harmony: { direct, distance, transpose, movement, runnerUp: 1, lag: 0 },
  timbre: 1.5,
  rhythm: 0,
  lengthRatio: 1,
});

test('the same chords in another arrangement are a variant, unless the sound is far off', () => {
  const v = relations.judge(0.8, harmonyOf(0.1));
  assert.deepEqual([v.kind, v.transpose, v.changed, v.confidence], ['variant', 0, ['timbre'], 'likely']);
  assert.equal(relations.judge(1.3, harmonyOf(0.1)), null);
  assert.equal(relations.judge(0.8, harmonyOf(0.6)), null);
});

test('a transposed match needs moving chords and near-exact agreement', () => {
  assert.equal(relations.judge(1.5, harmonyOf(1, 0.05, 2)).transpose, 2);
  assert.equal(relations.judge(1.5, harmonyOf(1, 0.05, 2, 0.02)), null, 'one held chord fits any other');
  assert.equal(relations.judge(1.5, harmonyOf(1, 0.34, -3)), null, 'heard as a different part');
});

test('similar sound over other chords stays open, another sound as well rules it out', () => {
  const near = { ...harmonyOf(0.6), timbre: 0.5 };
  assert.equal(relations.judge(0.1, near).confidence, 'open');
  assert.equal(relations.judge(0.4, harmonyOf(0.6)), null);
  assert.equal(relations.judge(0.1, harmonyOf(0.05)).kind, 'same');
});

test('changed returns keep their letter and say how they relate', () => {
  const { CASES, render } = require('../tools/meter_bench/stress.cjs');
  const run = (name) => {
    const { samples } = render(CASES[name], 1);
    return S.analyze(S.decimate(samples, SR)).parts;
  };
  const lifted = run('moving_plus_2');
  assert.equal(lifted.map((p) => p.label).join(''), 'ABABCB');
  assert.deepEqual(
    [lifted[5].relation.to, lifted[5].relation.kind, lifted[5].relation.transpose],
    [1, 'variant', 2],
  );
  assert.equal(lifted[0].relation, undefined);
  const drums = run('other_drums');
  assert.equal(drums.map((p) => p.label).join(''), 'ABABCB');
  assert.equal(drums[2].relation.kind, 'variant');
  // Verse and chorus over the same chords must not collapse.
  assert.equal(
    run('same_harmony')
      .map((p) => p.label)
      .join(''),
    'ABABCB',
  );
});

test('symmetric chords preserve a return without inventing a unique transposition', () => {
  // Diminished sevenths repeat every three semitones. Four shifts fit equally well.
  const phrase = (shift) => [0, 1, 2, 1, 0, 2, 2, 0].map((root) =>
    [0, 3, 6, 9].map((note) => (note + root + shift) % 12));
  for (const shift of [1, 4, 7, 10]) {
    const pair = compare(phrase(0), phrase(shift));
    assert.equal(pair.harmony.distance, pair.harmony.runnerUp);
    const v = relations.judge(1.5, pair);
    assert.deepEqual([v.kind, v.confidence, v.transpose, v.ambiguousTranspose],
      ['variant', 'open', 0, true]);
  }
  const ordinary = relations.judge(1.5, compare(cycle([vi, IV, I, V]), cycle([vi, IV, I, V], 2)));
  assert.deepEqual([ordinary.transpose, ordinary.confidence], [2, 'likely']);
});

test('worked example: what makes B′ a return of B, analysis vs user choice, and preserved unknowns', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const editSrc = fs.readFileSync(path.join(__dirname, '../src/rooms/00_song_parts_edit.js'), 'utf8');
  const E = new Function(`${editSrc}\nreturn __xenSongPartsEditFactory();`)();
  const grid = { bars: [0, 2, 4, 6, 8, 10, 12], segments: [0, 0.5, 1, 1.5, 2], barSec: 2, segmentsPerBar: 4 };
  const total = 12;

  // Analysis links part id=5 to reference id=1 ("B") with +2 semitones + timbre change, confidence 'open' (ambiguous)
  const analyzed = E.normalize(
    [
      { id: 0, label: 'A', startSec: 0, endSec: 4 },
      { id: 1, label: 'B', startSec: 4, endSec: 8 },
      {
        id: 5,
        label: 'B',
        startSec: 8,
        endSec: 12,
        relation: { to: 1, kind: 'variant', transpose: 2, changed: ['timbre'], confidence: 'open' },
      },
    ],
    grid,
    total,
  );
  // Before user decision: marked ′, uncertain ?, linked by ID=1, byUser absent
  assert.equal(analyzed[2].mark, '′');
  assert.equal(E.unsure(analyzed[2]), '?');
  assert.equal(E.relationText(analyzed[2], analyzed), 'variant of B1: same chords, +2 semitones (uncertain)');
  assert.equal(analyzed[2].relation.byUser, undefined);

  // Reference is followed by ID (id=1), NOT array index: moving A after B still resolves to B1
  const reordered = E.normalize([analyzed[1], analyzed[0], analyzed[2]], grid, total);
  assert.equal(reordered[2].mark, '′');
  assert.equal(reordered[2].relation.to, 1);

  // User confirms as 'variant' -> confidence becomes 'clear' & byUser: true (analysis vs user choice separated)
  const confirmed = E.setReading(analyzed, 2, 'variant', grid, total);
  assert.equal(confirmed[2].mark, '′');
  assert.equal(E.unsure(confirmed[2]), '');
  assert.equal(confirmed[2].relation.byUser, true);
  assert.match(E.relationText(confirmed[2], confirmed), /\(confirmed\)$/);

  // User overrides as 'same' -> drops ′ mark while keeping explicit user decision
  const asSame = E.setReading(analyzed, 2, 'same', grid, total);
  assert.equal(asSame[2].mark, undefined);
  assert.equal(asSame[2].relation.byUser, true);

  // Unknowns preserved: audio-analysis parts carry no live performance tuning/grid metadata
  assert.equal(analyzed[2].gridTuning, undefined);
  assert.equal(analyzed[2].mutedDegrees, undefined);
});
