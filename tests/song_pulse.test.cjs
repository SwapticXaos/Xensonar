'use strict';
// PULSE-LEVEL-01 / PULSE-RESCUE-01: windows that hear the same pulse once or twice as fast count together; a pulse that is weak in
// every window but runs through the whole song is found by a second look; held sounds and noise still get no meter.
// The windows' first reading is set through the meter module, everything after it is the real analysis.
// Usage: node --test tests/song_pulse.test.cjs
const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { M, S, withMeter } = require('./helpers/song_analysis.cjs');
const { rng } = require('./helpers/analysis_synth.cjs');
const { song, SR } = require('./helpers/meter_synth.cjs');

const B = { root: 73.4, chord: [1, 1.2, 1.5, 1.8], chordHz: 293.7, hats: false, lead: 660 };
const input = (sections) => S.decimate(song({ bpm: 120, S: 4, sections }).samples, SR);
const labels = (r) => r.parts.map((p) => p.label).join('');
// change(reading, call number) replaces what a window reads
const reading = (change) => {
  let call = 0;
  return withMeter({
    ...M,
    internals: { ...M.internals, tatum: (...a) => change(M.internals.tatum(...a), call++) },
  });
};

test('double and single speed readings of one pulse support each other', () => {
  const x = input([{ bars: 10 }, { bars: 10, ...B }, { bars: 10 }]);
  const plain = S.analyze(x);
  assert.equal(labels(plain), 'ABA');
  // three windows: as read, twice as fast, something unrelated
  const mixed = reading((t, i) => (i === 1 ? { ...t, T: t.T / 2 } : i === 2 ? { ...t, T: t.T * 1.37 } : t)).analyze(x);
  assert.equal(mixed.rhythmic, true, mixed.reason);
  assert.ok(mixed.tempo.support > 0.6, String(mixed.tempo.support));
  assert.equal(mixed.segmentsPerBar, plain.segmentsPerBar);
  assert.ok(Math.abs(mixed.bpm - plain.bpm) < 1, `${mixed.bpm} / ${plain.bpm}`);
  assert.equal(labels(mixed), 'ABA');
});

// random hits over the music: no single window is clear any more
function clutter(x, seed) {
  const R = rng(seed),
    y = Float32Array.from(x);
  for (let t = 0; t < y.length / SR; t -= Math.log(1 - R()) / 14) {
    const at = Math.floor(t * SR),
      f = 200 + R() * 2500,
      g = 0.9 * (0.4 + R());
    for (let i = 0; i < SR * 0.12 && at + i < y.length; i++)
      y[at + i] += g * Math.exp(-i / (SR * 0.03)) * Math.sin((2 * Math.PI * f * i) / SR);
  }
  return y;
}

test('a pulse that keeps returning over the whole song is enough, scattered readings are not', () => {
  const A = { root: 55, chord: [1, 1.25, 1.5], chordHz: 220, hats: false, lead: 0 };
  const { samples } = song({
    bpm: 104,
    S: 4,
    sections: [...'ABABAB'].map((k, i) => ({ bars: 16, ...(k === 'A' ? A : { ...B, hats: true }), seed: i })),
  });
  const x = S.decimate(clutter(samples, 1), SR);
  const found = S.analyze(x);
  assert.equal(found.rhythmic, true, found.reason);
  assert.equal(found.tempo.steady, true, 'found by the second look');
  assert.deepEqual([found.segmentsPerBar, Math.round(found.bpm)], [4, 104]);
  assert.equal(labels(found), 'ABABAB');
  const lost = reading((t, i) => ({ ...t, T: t.T * (0.8 + 0.043 * i) })).analyze(x);
  assert.equal(lost.rhythmic, false);
});

test('long held sounds and noise get no meter from the second look', () => {
  const sr = 11025,
    n = sr * 200;
  const pad = Float32Array.from(
    { length: n },
    (_, i) => 0.15 * (Math.sin((2 * Math.PI * 220 * i) / sr) + Math.sin((2 * Math.PI * 277 * i) / sr)),
  );
  let seed = 1;
  const noise = Float32Array.from({ length: n }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6);
  for (const samples of [pad, noise]) assert.equal(S.analyze({ samples, sampleRate: sr }).rhythmic, false);
});
