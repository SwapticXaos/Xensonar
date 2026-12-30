'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { out, E, settle, chord, cents, lastHz } = require('./experiments.cjs');
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('A: two sites give sign and size of a beat; one site gives neither sign', () => {
  for (const r of out.A_sign_without_self_knowledge) near(r.two_sites_hz, r.true_hz, 0.4);
  assert.ok(out.A_one_site_amplitude_difference < 1e-12);
});
test('B: tempered intervals settle on beatless ones; the spectrum decides which', () => {
  for (const r of out.B_from_12edo) near(r.error, 0, 0.05, `interval ${r.played}`);
  near(out.B_spectrum_decides_octave[0].reached, 1200, 0.1); near(out.B_spectrum_decides_octave[1].reached, 1200 * Math.log2(2.1), 0.1);
});
test('no ratio or scale table is hidden in the engine', () => {
  const src = fs.readFileSync(path.join(__dirname, 'engine.ts'), 'utf8').split('/* ---------- material')[0];
  assert.doesNotMatch(src, /\b\d+\s*\/\s*\d+\b(?!\s*\))|just|ratioTable/i);
});
test('C: rest splits into two equilibria, and the past chooses the side', () => {
  for (const r of out.C_pitchfork) {
    if (r.wanted < E.SPLIT_HZ) { near(r.from_flat, 0, 0.06); near(r.from_sharp, 0, 0.06); }
    else { assert.ok(r.from_flat > 0 && r.from_sharp < 0); if (r.wanted >= 1) near(r.from_flat, r.wanted, 0.02); }
  }
});
test('D: requested beats are in the audio, and the third pair follows from the chord', () => {
  for (const r of out.D_chord_rhythm) { near(r.audio_4_5, r.wanted[0], 0.03); near(r.audio_4_6, r.wanted[1], 0.03); near(r.audio_5_6, r.predicted_5_6, 0.05); }
  assert.notEqual(Math.round(out.D_chord_rhythm[0].audio_5_6), Math.round(out.D_chord_rhythm[1].audio_5_6));
});
test('E: swells land on the pulse only with the phase lock', () => {
  assert.ok(out.E_swell_on_pulse[0].rms_ms > 80); assert.ok(out.E_swell_on_pulse[1].worst_ms < 8);
});
test('F: unknown bell and moving target', () => {
  assert.ok(out.F_unknown_bell.filter((r) => r.left_over_beat < 0.05).length >= 5);
  assert.ok(out.F_moving_target.following_rms_cents < 0.3 * out.F_moving_target.not_following_rms_cents);
});
test('G, J: known limits stay on record', () => {
  assert.ok(Math.abs(out.G_vote[1].wanted_4 - 4) > 0.2, 'averaging misses the requested rate');
  for (const r of out.J_told_everything) near(r.rule, r.listening, 0.05, 'a rule that is told everything does as well');
});
test('H: sample rate does not matter', () => { const [a, ...rest] = out.H_sample_rate; for (const r of rest) r.cents.forEach((c, i) => near(c, a.cents[i], 0.02)); });
test('small steps survive: a 31-equal step is not swallowed by the unison', () => {
  const hz = lastHz(settle(chord(220, [0, 1200 / 31]), {})); assert.ok(cents(hz[1], hz[0]) > 25, String(cents(hz[1], hz[0])));
});
test('ears closed is a plain synthesizer; the leash holds; random play stays finite', () => {
  const hz = lastHz(settle(chord(220, [0, 400, 700]), { ears: false }, 2)); near(cents(hz[1], hz[0]), 400, 1e-6);
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, ev = [];
  for (let i = 0; i < 150; i++) { ev.push({ at: rnd() * 5, id: i % 11, hz: 40 * 2 ** (rnd() * 7) }); ev.push({ at: rnd() * 5, id: i % 11 }); ev.push({ at: rnd() * 5, id: 0, set: { beat: rnd() * 12, pull: rnd(), sync: rnd(), focus: rnd(), listen: ['all', 'lowest', 'outside'][i % 3] } }); }
  const r = settle(ev, { leash: 30 }, 5, 44100, E.bell(44100, 3).audio);
  for (const x of r.L) assert.ok(Math.abs(x) <= 0.9);
  for (const t of r.trace) for (const c of t.cents) assert.ok(Math.abs(c) <= 30 + 1e-9);
});
