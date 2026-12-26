'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { meterMusic, SR } = require('./helpers/meter_synth.cjs');
const { S, meterMap, meterRuns } = require('./helpers/song_analysis.cjs');

for (const [size, bars, change] of [
  [5, 8, false],
  [5, 2, true],
  [3, 1, false],
  [7, 4, false],
]) {
  test('4 → ' + size + ' → 4, ' + bars + ' inserted bars, timbre change ' + change, () => {
    const seconds = (bars * size) / 2;
    const pcm = new Float32Array(SR * (48 + seconds));
    for (const [i, [start, dur, meter]] of [
      [0, 24, 4],
      [24, seconds, size],
      [24 + seconds, 24, 4],
    ].entries()) {
      pcm.set(
        meterMusic({
          S: meter,
          bpm: 120,
          dur,
          seed: i + 2,
          ...(i === 1 && change ? { root: 73.4, hats: false, lead: 660, chordHz: 293.7 } : {}),
        }),
        start * SR,
      );
    }
    const r = S.analyze(S.decimate(pcm, SR));
    const runs = meterRuns(r.grid);
    assert.deepEqual(
      runs.map((q) => [q.bars, q.segmentsPerBar]),
      [
        [12, 4],
        [bars, size],
        [12, 4],
      ],
    );
    assert.equal(r.grid.bars.length, r.barCount + 1);
    assert.equal(r.grid.segments.length, 97 + bars * size);
    for (const line of [r.grid.bars, r.grid.segments])
      assert.ok(line.every((v, i) => !i || v > line[i - 1]));
    for (let i = 0; i <= bars; i++)
      assert.ok(Math.abs(r.grid.bars[12 + i] - (24 + (i * size) / 2)) < 0.035);
    assert.ok(r.parts.some((p) => p.segmentsPerBar === size && p.ownMeter));
    assert.ok(runs.every((q) => Math.abs(q.bpm - 120) < 1));
  });
}
test('missing a downbeat in a regular groove is not a double-length meter change', () => {
  const beats = Array.from({ length: 100 }, (_, i) => i * 0.5);
  const levels = Float64Array.from({ length: 1000 }, (_, i) =>
    Math.floor(i / 10) % 4 === 0 && Math.floor(i / 10) !== 40 ? 3 : 1,
  );
  assert.equal(meterMap.detect({ cl: levels, cf: levels, rate: 20, t0: 0 }, beats, 4, 0.5), null);
});
test('a local part reading replaces stale global bar lines and follows beat drift', () => {
  const beats = Array.from({ length: 19 }, (_, i) => i * 0.5 + (i === 9 ? 0.03 : 0));
  const parts = [
    { loopStartSec: 0, loopEndSec: 2, bars: 1, segmentsPerBar: 4 },
    { loopStartSec: 2, loopEndSec: 7, bars: 2, segmentsPerBar: 5 },
    { loopStartSec: 7, loopEndSec: 9, bars: 1, segmentsPerBar: 4 },
  ];
  const grid = meterMap.grid(parts, beats, [0, 2, 4, 6, 8], 4);
  assert.deepEqual(grid.downs, [0, 2, 4.53, 7, 9]);
  assert.deepEqual(grid.beats, beats);
});
test('a missed accent away from a real change does not erase the change', () => {
  const beats = Array.from({ length: 90 }, (_, i) => i * 0.5);
  const levels = Float64Array.from({ length: 900 }, (_, i) => {
    const k = Math.floor(i / 10);
    return k !== 12 && (k < 40 ? k % 4 === 0 : k < 50 ? (k - 40) % 5 === 0 : (k - 50) % 4 === 0) ? 3 : 1;
  });
  const r = meterMap.detect({ cl: levels, cf: levels, rate: 20, t0: 0 }, beats, 4, 0.5);
  assert.deepEqual(r.sizes, [...Array(10).fill(4), 5, 5, ...Array(10).fill(4)]);
});
