'use strict';
// Displace, Ripple, Afterimage, "Stays put" and Memory of Schwebwerk. Every test compares the new control with the
// simpler means that could have done the same. Background: docs/SCHWEBWERK-NACHBILD.md
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../research/schwebwerk/node.cjs');
const { Engine } = load('../../src/ts/schwebwerk/engine.ts');
const { toEngine, FACTORY, clean } = load('../../src/ts/schwebwerk/sounds.ts');
const sound = (name, more) => ({ ...toEngine(FACTORY.find((f) => f.name === name).params, 220), ...more });
const HZ = 165;
const TOUCH = 2; // the bow touches the third partial

function play(e, seconds) {
  const o = Array.from({ length: 6 }, () => new Float32Array(Math.round(e.sr * seconds)));
  e.renderHands(o);
  return o;
}
function amplitude(x, sr, hz) {
  let re = 0, im = 0;
  for (let i = 0; i < x.length; i++) {
    const phi = (i * 2 * Math.PI * hz) / sr, a = x[i] * (1 - Math.cos((2 * Math.PI * i) / x.length));
    re += a * Math.cos(phi); im += a * Math.sin(phi);
  }
  return (2 * Math.hypot(re, im)) / x.length;
}
const dB = (x) => 20 * Math.log10(x);
/** A held keyboard note, and a silent bow narrowed to a single line. */
function held(more, sr = 48000) {
  const e = new Engine(sr);
  e.set(sound('Chromaflux', { listen: 'other', ...more }), 1);
  e.set(sound('Harmonic Bow', { level: 0, release: 0.08 }), 0);
  e.hands[0].motion = 1; e.hands[0].aperture = 1;
  e.noteOn(1, HZ, 0.65, 1);
  play(e, 0.4);
  return e;
}
const touch = (e, gate = 0) => e.noteOn(2, HZ * (TOUCH + 1), 0.85, 0, gate);
const spectrum = (e) => { const o = play(e, 0.1)[2]; return Array.from({ length: 12 }, (_, p) => amplitude(o, e.sr, HZ * (p + 1))); };
const own = (e) => e.voices.find((v) => v.id === 1);

for (const sr of [44100, 48000, 96000])
  test('displaced energy goes to the neighbours and the heard strength stays, at ' + sr, () => {
    const change = (displace) => {
      const e = held({ imprint: -1, displace }, sr), before = spectrum(e), ear2 = Array.from(own(e).ear2);
      touch(e); play(e, 0.08);
      const after = spectrum(e), power = (s) => s.reduce((t, a, p) => t + a * a * ear2[p], 0);
      return { db: after.map((a, p) => dB(a / before[p])), power: 10 * Math.log10(power(after) / power(before)) };
    };
    const plain = change(0), moved = change(1);
    assert.ok(plain.db[TOUCH] < -15 && moved.db[TOUCH] < -15, 'the gap is equally deep');
    assert.ok(plain.power < -0.4 && Math.abs(moved.power) < 0.1, `heard power ${plain.power} / ${moved.power}`);
    // Not a make-up gain: only the neighbours rise.
    assert.ok(moved.db[1] > 1.2 && moved.db[3] > 1.2, moved.db.map((x) => x.toFixed(1)).join(' '));
    for (const p of [0, 5, 6, 7]) assert.ok(Math.abs(moved.db[p]) < 0.2);
  });

for (const sr of [44100, 48000, 96000])
  test('a short touch runs along the partials at the same speed, at ' + sr, () => {
    const peaks = (ripple) => {
      const e = held({ imprint: -1, trace: 0.05, ripple }, sr), v = own(e), most = new Float64Array(12), at = new Float64Array(12);
      touch(e, 0.05);
      for (let t = 0; t < 0.35; t += 32 / sr) {
        play(e, 32 / sr);
        v.mask.forEach((m, p) => { const x = Math.abs(dB(m)); if (x > most[p]) { most[p] = x; at[p] = t; } });
      }
      return { most, at };
    };
    const still = peaks(0), { most, at } = peaks(1);
    for (let p = 4; p < 8; p++) {
      assert.ok(still.most[p] < 0.1 && most[p] > 2.5, `partial ${p + 1}: ${most[p].toFixed(1)} dB`);
      const step = at[p] - at[p - 1];
      assert.ok(step > 0.02 && step < 0.06, `partial ${p + 1} follows after ${(step * 1000).toFixed(0)} ms`);
    }
    // It ends, and a note without contact is exactly what it was.
    const e = held({ imprint: -1, ripple: 1 }, sr);
    touch(e, 0.05); play(e, 5);
    assert.equal(own(e).rippling, false);
    assert.ok(own(e).mask.every((m) => Math.abs(m - 1) < 1e-3));
  });

test('an afterimage is the opposite of its contact, which no Trace can give, and only a lasting contact leaves one', () => {
  const later = (imprint, more, seconds = 1.5) => {
    const e = held({ imprint, trace: 0.31, ...more }), before = spectrum(e)[TOUCH];
    touch(e, seconds); play(e, seconds + 0.25);
    const first = dB(spectrum(e)[TOUCH] / before);
    play(e, 3);
    return [first, dB(spectrum(e)[TOUCH] / before)];
  };
  assert.ok(later(-1, {})[0] < -1 && later(-1, { trace: 1.5 })[0] < -4, 'a trace stays on its side');
  assert.ok(later(-1, { after: 1 })[0] > 3, 'a carved gap sings');
  assert.ok(later(1, { after: 1 })[0] < -2, 'a raised partial sinks');
  assert.ok(later(-1, { after: 1 }, 0.1)[0] < 1, 'a short touch leaves none');
  for (const imprint of [-1, 1]) assert.ok(Math.abs(later(imprint, { after: 1 })[1]) < 0.3, 'it ends');
});

test('no afterimage while the contact lasts, although its accent has adapted', () => {
  const e = held({ imprint: -1, after: 1 }), plain = held({ imprint: -1 });
  touch(e); touch(plain); play(e, 3); play(plain, 3);
  assert.ok(own(e).familiar[TOUCH] - own(e).contact[TOUCH] > 0.3, 'the difference that must not count');
  assert.ok(Math.abs(own(e).mask[TOUCH] - own(plain).mask[TOUCH]) < 0.02);
});

test('letting go of the note ends ripple and afterimage with it', () => {
  const e = held({ imprint: -1, displace: 1, ripple: 1, after: 1, release: 0.1 });
  touch(e, 1); play(e, 1.05);
  e.noteOff(1); play(e, 0.6);
  assert.ok(e.idle);
});

test('no clicks when contacts come and go', () => {
  // A step in the waveform against the largest one in the 10 ms before.
  const clicks = (x) => {
    const d = (i) => Math.abs(x[i] - 3 * x[i - 1] + 3 * x[i - 2] - x[i - 3]);
    let n = 0;
    for (let i = 1440; i < x.length; i++) {
      if (d(i) < 6e-4) continue;
      let m = 0;
      for (let j = i - 480; j < i - 40; j += 3) m = Math.max(m, d(j));
      if (d(i) > 5 * m + 6e-4) { n++; i += 480; }
    }
    return n;
  };
  for (const name of ['Afterimage', 'Overtone Ripple']) for (const more of [{}, { displace: 1, ripple: 1, after: 1 }]) {
    const e = held({ ...sound(name), listen: 'other', ...more }), o = [];
    for (let i = 0; i < 12; i++) { e.noteOn(10 + i, HZ * [3, 2, 5, 4, 7, 1][i % 6], 0.85, 0, 0.06 + 0.04 * (i % 4)); o.push(...play(e, 0.25)[2]); }
    assert.equal(clicks(o), 0, name);
  }
});

test('Longest held: a drone stays and the bass played under it gives way', () => {
  const run = (stays, release) => {
    const e = new Engine(48000, { stays, reach: 40, pull: 0.6 });
    e.noteOn(1, 330, 0.7); play(e, 1.5);
    e.noteOn(2, 220 * 2 ** (18 / 1200), 0.7); play(e, 2.5);
    if (release) { e.noteOff(1); play(e, 2); }
    return Object.fromEntries(e.view().map((v) => [v.id, v.cents]));
  };
  const low = run('lowest'), old = run('eldest');
  assert.ok(Math.abs(low[1] - 18) < 1 && low[2] === 0, JSON.stringify(low));
  assert.ok(Math.abs(old[2] + 18) < 1 && old[1] === 0, JSON.stringify(old));
  assert.ok(Math.abs(run('eldest', true)[2]) < 0.1, 'alone again, the bass returns to the pitch that was played');
});

test('Memory: phrases from half a minute ago colour a note, stray notes do not, and it fades', () => {
  const after = (phrase, memory) => {
    const e = new Engine(48000);
    e.set(sound('Gahjer Memory', { company: 0, pull: 0, memory }), 1);
    let id = 10;
    for (let r = 0; r < 4; r++) for (const hz of phrase) { e.noteOn(id++, hz, 0.7, 1, 0.4); play(e, 0.45); }
    play(e, 3); e.advanceSilence(48000 * 25);
    e.noteOn(1, 220, 0.7, 1); play(e, 0.3);
    const v = own(e), n = Math.hypot(...v.mid0);
    return Array.from(v.mid0, (x) => x / n);
  };
  const apart = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])), A = [196, 247, 294], B = [165, 208, 311];
  assert.ok(apart(after(A, 0), after(B, 0)) < 1e-6, 'the landscape of the last seconds is gone');
  assert.ok(apart(after(A, 0.9), after(B, 0.9)) > 0.15, 'the long one is not');
  const e = new Engine(48000), top = () => Math.max(...e.worn);
  e.noteOn(1, 220, 0.8, 0, 0.1); play(e, 0.8);
  const stray = top();
  for (let i = 0; i < 8; i++) { e.noteOn(2, 220, 0.8, 0, 0.6); play(e, 0.8); }
  const known = top();
  assert.ok(stray < 0.12 && known > 0.5 && known <= 1, `${stray} ${known}`);
  play(e, 1); e.advanceSilence(48000 * 300);
  assert.ok(top() < 0.2 * known);
});

test('older saved sounds stay as they were', () => {
  const p = clean({ imprint: -0.5 });
  assert.deepEqual([p.displace, p.ripple, p.after, p.memory, p.stays], [0, 0, 0, 0, 'lowest']);
  assert.equal(clean({ stays: 'nonsense' }).stays, 'lowest');
});
