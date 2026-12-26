const test = require('node:test');
const assert = require('node:assert/strict');
const { S } = require('./helpers/song_analysis.cjs');
function analyze(pc, cents, spectrum) {
  const sr = 11025,
    hz = 110 * 2 ** ((pc - 9 + cents / 100) / 12);
  const x = Float32Array.from({ length: sr * 2 }, (_, i) =>
    spectrum.reduce((a, [ratio, gain]) => a + gain * Math.sin((2 * Math.PI * hz * ratio * i) / sr), 0),
  );
  return S.keyOfRange(S.keyTimeline(x, sr), 0, 2);
}
test('detuned major and minor triads retain tonic and quality across all roots', () => {
  for (let pc = 0; pc < 12; pc++)
    for (const third of [3, 4]) {
      const cents = third === 3 ? -19 : 19;
      const k = analyze(pc, cents, [
        [1, 1],
        [2 ** (third / 12), 0.65],
        [1.5, 0.7],
      ]);
      assert.equal(k.pc, pc);
      assert.equal(k.minor, third === 3);
      assert.ok(Math.abs(k.tuningCents - cents) <= 4);
    }
});
test('neither a fifth nor the fifth harmonic alone implies major', () => {
  for (const spectrum of [
    [
      [1, 1],
      [1.5, 0.7],
    ],
    [
      [1, 1],
      [2, 0.5],
      [3, 0.65],
      [4, 0.3],
      [5, 0.49],
    ],
  ]) {
    const k = analyze(4, 19, spectrum);
    assert.equal(k.name, 'E center');
    assert.equal(k.minor, null);
    assert.equal(S.keyDistance(k, k), null);
  }
});
test('silence, flat chroma and disagreement do not force a mode', () => {
  assert.equal(S.keyOfRange(S.keyTimeline(new Float32Array(22050), 11025), 0, 2), null);
  assert.equal(S.keyOfChroma(Array(12).fill(1)).centerKnown, false);
  assert.equal(S.keyOfChroma([1, 0, 0, 0.5, 0.5, 0, 0, 0.7, 0, 0, 0, 0]).minor, null);
});
test('harmonic minor needs repeated leading tone arrivals and minor context', () => {
  const c = [1, 0, 0.45, 0.45, 0, 0.45, 0, 0.65, 0.45, 0, 0, 0.45];
  assert.equal(S.keyOfChroma(c, [1]).color, null);
  assert.equal(S.keyOfChroma(c, [2]).color, 'harmonic minor');
  const lead = c.slice();
  lead[11] = 1.5;
  const tl = { hopSec: 1, v: [...lead, ...c, ...lead, ...c, ...c, ...c, ...c, ...c] };
  assert.equal(S.keyOfRange(tl, 0, 8).evidence.arrivals, 2);
  assert.equal(S.keyOfRange(tl, 0.8, 8).evidence.arrivals, 1);
});
test('weighted boundary bins, legacy maps and missing tuning', () => {
  const c = [1, 0, 0, 0.65, 0, 0, 0, 0.7, 0, 0, 0, 0],
    d = c.slice();
  d[3] = 0;
  d[4] = 0.65;
  const tl = { hopSec: 1, v: [...c, ...d] };
  assert.equal(S.keyOfRange(tl, 0, 1.05).name, 'C minor');
  assert.equal(S.keyOfRange(tl, 0.95, 2).name, 'C major');
  assert.equal(S.keyOfRange(tl, 0.95, 2).tuningCents, null);
  assert.equal(S.keyOfRange({ ...tl, cents: [12, null] }, 0.95, 2).tuningCents, null);
});
