'use strict';
// The Timbre Gradient of the Live Room on Schwebwerk: two colours (wire, shine), the same heard strength, per voice.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../research/schwebwerk/node.cjs');
const { Engine } = load('../../src/ts/schwebwerk/engine.ts');
const { toEngine, FACTORY } = load('../../src/ts/schwebwerk/sounds.ts');
const SR = 48000;
const sound = (name, more) => ({ ...toEngine(FACTORY.find((f) => f.name === name).params, 440), ...more });
const play = (e, seconds) => { const o = Array.from({ length: 6 }, () => new Float32Array(Math.round(SR * seconds))); e.renderHands(o); return o; };
const colour = (e, h, wire, shine) => { e.hands[h].wire = wire; e.hands[h].shine = shine; };
const ear = (f) => { const q = f * f; return (1.2589 * 148693636 * q * q) / ((q + 424.36) * Math.sqrt((q + 11599.29) * (q + 544496.41)) * (q + 148693636)); };
/** Heard levels of the partials of a harmonic tone, in dB. */
function partials(x, hz) {
  const out = [];
  for (let k = 1; k <= 24 && k * hz < 20000; k++) {
    let re = 0, im = 0;
    for (let i = 0; i < x.length; i++) { const a = x[i] * (1 - Math.cos((2 * Math.PI * i) / x.length)), phi = (2 * Math.PI * k * hz * i) / SR; re += a * Math.cos(phi); im += a * Math.sin(phi); }
    out.push(((2 * Math.hypot(re, im)) / x.length) * ear(k * hz));
  }
  return out;
}
const dB = (x) => 20 * Math.log10(x + 1e-9);
const whole = (a) => dB(Math.hypot(...a));

function note(name, hz, wire, shine, hand = 1) {
  const e = new Engine(SR);
  e.set(sound(name, { company: 0, companyLevel: 0 }), hand);
  colour(e, hand, wire, shine);
  e.noteOn(1, hz, 0.8, hand, 0);
  play(e, 0.4);
  return partials(play(e, 0.25)[hand * 2], hz);
}

test('both ends of the gradient have their own colour on every hand it reaches, at the same heard strength', () => {
  for (const hand of [0, 1]) for (const hz of [110, 330, 880]) {
    const off = note('Still Water', hz, 0, 0, hand), left = note('Still Water', hz, 1, 0, hand), right = note('Still Water', hz, 0, 1, hand);
    for (const [end, x] of [['left', left], ['right', right]]) {
      assert.ok(Math.abs(whole(x) - whole(off)) < 1.5, `${end}, ${hz} Hz: ${(whole(x) - whole(off)).toFixed(1)} dB louder or softer`);
      const most = Math.max(...x.map((v, k) => (dB(off[k]) > whole(off) - 40 ? Math.abs(dB(v) - dB(off[k])) : 0)));
      assert.ok(most > 6, `${end}, ${hz} Hz: the colour moves by ${most.toFixed(1)} dB only`);
    }
    const apart = Math.max(...left.map((v, k) => (Math.max(dB(v) - whole(left), dB(right[k]) - whole(right)) > -30 ? Math.abs(dB(v) - dB(right[k])) : 0)));
    assert.ok(apart > 6, `left and right at ${hz} Hz differ by ${apart.toFixed(1)} dB only`);
  }
});

test('a ringing string keeps the strength it would have without the gradient', () => {
  for (const [wire, shine] of [[1, 0], [0.5, 0.5], [0, 1]]) {
    const d = whole(note('Gahjer Needle', 330, wire, shine)) - whole(note('Gahjer Needle', 330, 0, 0));
    assert.ok(Math.abs(d) < 2, `${wire}/${shine}: ${d.toFixed(1)} dB`);
  }
});

test('switched off again, a held note returns to its own colour', () => {
  const e = new Engine(SR), plain = new Engine(SR);
  for (const x of [e, plain]) { x.set(sound('Still Water'), 1); x.noteOn(1, 330, 0.8, 1, 0); }
  colour(e, 1, 1, 0); play(e, 0.5); play(plain, 0.5);
  colour(e, 1, 0, 0); play(e, 1); play(plain, 1);
  const a = play(e, 0.2)[2], b = play(plain, 0.2)[2];
  let off = 0; for (let i = 0; i < a.length; i++) off = Math.max(off, Math.abs(a[i] - b[i]));
  assert.ok(off < 1e-3, `still ${off} away`);
});

test('a released note keeps its colour while the next one takes another', () => {
  const e = new Engine(SR);
  e.set(sound('Still Water', { release: 2 }), 0);
  colour(e, 0, 1, 0); e.noteOn(1, 220, 0.8, 0, 0); play(e, 0.4);
  e.noteOff(1); play(e, 0.02);
  colour(e, 0, 0, 1); e.noteOn(2, 330, 0.8, 0, 0); play(e, 0.4);
  const at = (hz) => e.voices.find((v) => !v.quiet && Math.abs(v.home - hz) < 1);
  assert.ok(at(220).wire > 0.9 && at(220).shine < 0.1, 'the old note');
  assert.ok(at(330).shine > 0.9 && at(330).wire < 0.1, 'the new note');
});

test('sweeping across the whole field in a tenth of a second does not click', () => {
  const rough = (sweep) => {
    const e = new Engine(SR); e.set(sound('Still Water'), 0); colour(e, 0, 1, 0); e.noteOn(1, 220, 0.8, 0, 0); play(e, 0.5);
    let most = 0;
    for (let s = 0; s < 60; s++) {
      if (sweep) { const x = Math.abs(((s / 6) % 2) - 1); colour(e, 0, x, 1 - x); } else if (s === 30) { colour(e, 0, 0, 1); play(e, 0.3); }
      const x = play(e, 1 / 60)[0];
      for (let i = 2; i < x.length; i++) most = Math.max(most, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]));
    }
    return most;
  };
  const still = rough(false), moving = rough(true);
  assert.ok(moving < 1.6 * still, `bend of the waveform ${moving.toFixed(4)} against ${still.toFixed(4)} at rest`);
});

test('the silent bow has no colour to change', () => {
  const run = (w) => { const e = new Engine(SR); e.set(sound('Harmonic Bow', { level: 0 }), 0); e.set(sound('Chromaflux', { listen: 'other' }), 1); colour(e, 0, w, 0); e.noteOn(1, 220, 0.8, 1, 0); e.noteOn(2, 660, 0.8, 0, 0); return play(e, 0.5)[2]; };
  assert.deepEqual(run(1), run(0));
});
