'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { song, SR } = require('./helpers/meter_synth.cjs');
const { S, structure } = require('./helpers/song_analysis.cjs');

// Original synthetic arrangement. Every occurrence has independent percussion
// and lead variation (meter_synth seeds by index). Only PCM enters the analyzer.
const voices = {
  A: { root: 55, chord: [1, 1.25, 1.5], chordHz: 220, hats: true, lead: 440 },
  B: { root: 73.4, chord: [1, 1.2, 1.5, 1.8], chordHz: 293.7, hats: false, lead: 660 },
  C: { root: 41.2, chord: [1, 1.335], chordHz: 164.8, hats: true, lead: 0 },
  D: { root: 65.4, chord: [1, 1.25, 1.5], chordHz: 261.6, hats: false, lead: 0 },
  E: { root: 49, chord: [1, 1.2, 1.5], chordHz: 196, hats: true, lead: 784 },
  F: { root: 61.7, chord: [1, 1.5], chordHz: 246.9, hats: false, lead: 988 },
};
for (const [bpm, n] of [
  [120, 4],
  [132, 6],
  [155, 4],
]) {
  test('multipart return with ' + n + '-bar phrases at ' + bpm + ' BPM', () => {
    const sections = [...'ABCABCDEFBC'].map((k) => ({ bars: k === 'A' ? 8 : n, ...voices[k] }));
    const { samples, starts } = song({ bpm, sections });
    const result = S.snap(S.analyze(S.decimate(samples, SR)), { monoSamples: samples, sampleRate: SR });
    assert.equal(result.parts.map((p) => p.label).join(''), 'ABABCB');
    assert.deepEqual(
      result.parts.map((p) => p.subParts?.map((s) => s.bars) ?? [p.bars]),
      [[8], [n, n], [8], [n, n], [n, n, n], [n, n]],
    );
    const pieces = result.parts.flatMap((p) => p.subParts ?? [p]);
    pieces.forEach((p, i) => {
      assert.ok(
        Math.abs(p.loopStartSec - starts[i]) < 0.08,
        'edge ' + i + ': ' + p.loopStartSec + ' vs ' + starts[i],
      );
      assert.ok(p.endSec > p.startSec);
    });
  });
}

test('a hook that also occurs alone stays independent', () => {
  const { samples } = song({
    sections: [...'ABCABCB'].map((k) => ({ bars: k === 'A' ? 8 : 4, ...voices[k] })),
  });
  assert.equal(
    S.analyze(S.decimate(samples, SR))
      .parts.map((p) => p.label)
      .join(''),
    'ABCABCB',
  );
});

test('a quiet interior break stays in the grid, only a silent tail is excluded', () => {
  const bars = Array.from({ length: 6 }, (_, i) => [i, i + 1]);
  assert.equal(structure.activeBars(Float32Array.of(1, 1, 0, 1, 0.01, 0), 1, bars), 4);
  assert.equal(structure.activeBars(Float32Array.of(1, 1, 0, 1, 0.01, 0.1), 1, bars), 6);
});

test('a pickup is not treated as an opening downbeat', () => {
  const changes = Array.from({ length: 88 }, (_, i) => (i % 11 === 0 ? 0.8 : 0.1));
  assert.equal(structure.phase(changes, 11, 9, 0.01), 0);
  assert.equal(structure.phase(changes, 11, 9, 0.5), 9);
  assert.equal(structure.phase(changes.fill(0.1), 11, 9, 0.01), 9);
});

test('annotation scores separate return identity, main cuts and inner cuts', () => {
  const { scoreForm } = require('../tools/meter_bench/form_score.cjs');
  const reference = [
    { label: 'verse', startSec: 0 },
    { label: 'hook', startSec: 10, cuts: [13] },
    { label: 'verse', startSec: 20 },
  ];
  const parts = [
    { label: 'A', loopStartSec: 0 },
    { label: 'B', loopStartSec: 10.1 },
    { label: 'A', loopStartSec: 20 },
  ];
  const score = scoreForm(reference, parts);
  assert.equal(score.sameForm, true);
  assert.equal(score.main.f1, 1);
  assert.equal(score.detailed.f1, 0.8);
  parts[2].label = 'C';
  assert.equal(scoreForm(reference, parts).sameForm, false);
});

test('frame pairs score identity separately from boundaries', () => {
  const { pairs, scoreForm } = require('../tools/meter_bench/form_score.cjs');
  const at = (labels) => [...labels].map((label, i) => ({ label, startSec: i * 10 }));
  assert.equal(pairs(at('ABAB'), at('XYXY'), 40).f1, 1);
  const missed = pairs(at('ABAB'), at('ABAC'), 40);
  assert.equal(missed.precision, 1);
  assert.ok(missed.recall < 0.8);
  const merged = pairs(at('ABAC'), at('ABAB'), 40);
  assert.equal(merged.recall, 1);
  assert.ok(merged.precision < 0.8);
  const parts = at('ABAC').map((p) => ({ label: p.label, loopStartSec: p.startSec }));
  assert.equal(scoreForm(at('ABAB'), parts, 0.5, 40).main.f1, 1);
  assert.equal(scoreForm(at('ABAB'), parts, 0.5, 40).pairs.recall, missed.recall);
  assert.equal(scoreForm(at('ABAB'), parts).pairs, undefined);
});

test('odd bridge reanchors the return and both snap grids, only on a confirmed beat', () => {
  const beats = Array.from({ length: 105 }, (_, i) => i * 0.4);
  const downs = beats.filter((_, i) => i % 4 === 0);
  const start = beats[32],
    end = beats[68],
    boundary = beats[67];
  const fast = Array.from({ length: 74 }, (_, i) => start + i * 0.2);
  const bridge = { startSec: start, endSec: end },
    next = { startSec: end, endSec: 41, loopEndSec: 40, segmentsPerBar: 4 };
  const run = (grid) => structure.oddReturn(bridge, next, fast, 7, [2, 2, 3], grid, downs, 1.6);
  assert.equal(run(beats.filter((t) => t !== boundary)), null);
  assert.equal(bridge.endSec, end);
  const patch = run(beats);
  assert.equal(bridge.bars, 10);
  assert.equal(bridge.segmentsPerBar, 7);
  assert.equal(bridge.endSec, boundary);
  assert.equal(next.loopStartSec, boundary);
  assert.equal(next.bars, 8);
  for (const grid of [patch.beats, patch.downs]) {
    assert.ok(grid.includes(boundary));
    assert.ok(grid.every((t, i) => !i || t > grid[i - 1]));
  }
  assert.equal(patch.downs.filter((t) => t >= start && t < boundary).length, 10);
});
