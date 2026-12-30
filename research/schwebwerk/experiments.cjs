#!/usr/bin/env node
'use strict';
// Measurements on rendered audio and on the bare algorithm. Prints JSON; the tests assert on it.
const { load, cents } = require('./node.cjs');
const E = load('engine.ts'), { twoSites } = load('ear.ts');
const TAU = 2 * Math.PI, round = (x, n = 2) => +x.toFixed(n);
const chord = (base, c, at = 0) => c.map((x, i) => ({ at: at + i * 0.013, id: i, hz: base * 2 ** (x / 1200) }));
const settle = (events, p, sec = 5, sr = 44100, ext = null) => E.perform(events, sec, sr, { width: 0, ...p }, ext);
const lastHz = (r) => r.trace.at(-1).hz;

/** Beat of the audio itself near `hz`: strongest line of the squared envelope between 0.4 and 20 Hz, and its phase. */
function audible(x, sr, hz, from, to) {
  const step = 64, k = 1 - Math.exp((-TAU * 22 * step) / sr), z = new Float64Array(8), env = [];
  const w = TAU * hz / sr;
  for (let i = 0; i + step <= to * sr; i += step) {
    let a = 0, b = 0;
    for (let j = i; j < i + step; j++) { a += x[j] * Math.cos(w * j); b -= x[j] * Math.sin(w * j); }
    a /= step; b /= step;
    for (let p = 0; p < 4; p++) { a = z[2 * p] += k * (a - z[2 * p]); b = z[2 * p + 1] += k * (b - z[2 * p + 1]); }
    if (i >= from * sr) env.push([i / sr, a * a + b * b]);
  }
  const mean = env.reduce((s, e) => s + e[1], 0) / env.length;
  const line = (f) => { let a = 0, b = 0; env.forEach(([t, v], i) => { const h = 0.5 - 0.5 * Math.cos((TAU * i) / (env.length - 1)); a += h * (v - mean) * Math.cos(TAU * f * t); b -= h * (v - mean) * Math.sin(TAU * f * t); }); return [Math.hypot(a, b), Math.atan2(b, a)]; };
  let best = 0.4, m = -1;
  for (let f = 0.4; f <= 20; f += 0.05) { const [v] = line(f); if (v > m) { m = v; best = f; } }
  for (let d = 0.025; d > 0.0005; d /= 2) for (const f of [best - d, best + d]) { const [v] = line(f); if (v > m) { m = v; best = f; } }
  const lag = 4 / (TAU * 22);
  const lo = env.map((e) => e[1]);
  return { hz: best, phase: line(best)[1] / TAU + best * lag, depth: Math.sqrt(Math.min(...lo) / Math.max(...lo)) };
}

const out = {};
/* A. Sign of a beat without knowing oneself. */
out.A_sign_without_self_knowledge = [-12, -4, -1, 1, 4, 12].map((d) => {
  const r = twoSites((t) => Math.sin(TAU * 440 * t), (t) => 0.6 * Math.sin(TAU * (440 + d) * t + 2), [0.5, 0.12], 440.7, 44100, 1.5);
  return { true_hz: d, two_sites_hz: round(r.hz) };
});
{ // With one site, amplitude alone is the same signal for +d and -d.
  const env = (d) => { const x = []; for (let i = 0; i < 400; i++) x.push(Math.hypot(1 + 0.3 * Math.cos(TAU * d * i / 200), 0.3 * Math.sin(TAU * d * i / 200))); return x; };
  const a = env(4), b = env(-4);
  out.A_one_site_amplitude_difference = Math.max(...a.map((v, i) => Math.abs(v - b[i])));
}

/* B. Where do tempered intervals go when a voice merely listens? No ratio exists in engine.ts. */
const JI = { 300: 6 / 5, 400: 5 / 4, 500: 4 / 3, 600: 7 / 5, 700: 3 / 2, 800: 8 / 5, 900: 5 / 3, 1000: 9 / 5, 1200: 2 };
out.B_from_12edo = Object.entries(JI).map(([c, r]) => {
  const hz = lastHz(settle(chord(220, [0, +c]), {}));
  return { played: +c, reached: round(cents(hz[1], hz[0])), nearest_ratio: round(1200 * Math.log2(r)), error: round(cents(hz[1], hz[0]) - 1200 * Math.log2(r), 3) };
});
out.B_spectrum_decides_octave = ['Harmonic', 'Stretched 2.1'].map((s) => {
  const p = { spectrum: E.SPECTRA[s], reach: 100, leash: 100 }, hz = lastHz(settle(chord(220, [0, 1240]), p));
  return { spectrum: s, played: 1240, reached: round(cents(hz[1], hz[0])) };
});

/* C. Two equilibria. The same played fifth, approached from below and above. */
out.C_pitchfork = [0, 0.2, 0.5, 1, 2, 4, 7].map((beat) => {
  const go = (c) => { const hz = lastHz(settle(chord(220, [0, c]), { beat })); return round(3 * hz[0] - 2 * hz[1], 2); };
  return { wanted: beat, from_flat: go(698), from_sharp: go(706) };
});

/* D. A chord ties its own beats together: 2 b56 = 5 b46 - 3 b45 near 4:5:6 (exact algebra).
      Same chord, same request, different side of approach: the third rhythm changes. */
out.D_chord_rhythm = [[[1, 1], 383, 696], [[1, 1], 390, 696], [[2, 2], 383, 696], [[1, 3], 383, 696], [[2, 3], 390, 708]].map(([pattern, third, fifth]) => {
  const r = settle(chord(220, [0, third, fifth]), { beat: 1, pattern, listen: 'lowest', focus: 1 }, 9);
  const [a, b, c] = lastHz(r), mean = (f) => audible(r.L, 44100, f, 4, 9).hz;
  const s1 = Math.sign(5 * a - 4 * b), s2 = Math.sign(3 * a - 2 * c);
  return { wanted: pattern, third_enters: third, fifth_enters: fifth, audio_4_5: round(mean(5 * a)), audio_4_6: round(mean(3 * a)), audio_5_6: round(mean(6 * b)), predicted_5_6: Math.abs(5 * s2 * pattern[1] - 3 * s1 * pattern[0]) / 2 };
});

/* E. Do the swells land on the pulse? Eight takes with different onsets; phase in cycles of 2 Hz. */
out.E_swell_on_pulse = [0, 1].map((sync) => {
  const err = [];
  for (let k = 0; k < 8; k++) {
    const r = settle(chord(220, [0, 696], 0.061 * k), { beat: 2, sync }, 8);
    const a = audible(r.L, 44100, 660, 4, 8);
    err.push((a.phase - Math.round(a.phase)) / a.hz * 1000);
  }
  return { sync, rms_ms: round(Math.sqrt(err.reduce((s, x) => s + x * x, 0) / err.length), 1), worst_ms: round(Math.max(...err.map(Math.abs)), 1), chance_rms_ms: round(500 / Math.sqrt(12), 1) };
});

/* F. A sound nobody analysed. Table = nearest simple ratio to the strongest partial. */
{
  const sr = 44100, b = E.bell(sr);
  const ratios = []; for (let q = 1; q <= 9; q++) for (let p = q; p <= 2 * q; p++) ratios.push(p / q);
  const residual = (hz) => { let best = 1e9; for (let n = 1; n <= 6; n++) for (const f of b.partials) best = Math.min(best, Math.abs(n * hz - f)); return best; };
  out.F_unknown_bell = [205, 247, 289.9, 325, 415, 520].map((hz) => {
    const r = settle([{ at: 0, id: 0, hz }], { listen: 'outside', reach: 55, leash: 60 }, 4, sr, b.audio);
    const table = ratios.map((x) => x * b.partials[0]).flatMap((x) => [x, 2 * x]).sort((x, y) => Math.abs(Math.log(x / hz)) - Math.abs(Math.log(y / hz)))[0];
    return { played: hz, listening_hz: round(r.trace.at(-1).hz[0]), left_over_beat: round(residual(r.trace.at(-1).hz[0]), 3), untouched_beat: round(residual(hz)), ratio_table_beat: round(residual(table)) };
  });
  // Tape wow: the reference moves while we listen.
  const n = sr * 8, x = new Float32Array(n); let ph = 0; const f = (t) => 440 * 2 ** ((25 * Math.sin(TAU * 0.25 * t)) / 1200);
  const noise = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 1073741823.5 - 1; }; })();
  for (let i = 0; i < n; i++) { ph += TAU * f(i / sr) / sr; x[i] = 0.4 * Math.sin(ph) + 0.12 * noise(); }
  const r = settle([{ at: 0, id: 0, hz: 440 }], { listen: 'outside', pull: 1 }, 8, sr, x);
  const e = r.trace.filter((t) => t.t > 1).map((t) => cents(t.hz[0], f(t.t)));
  const u = r.trace.filter((t) => t.t > 1).map((t) => cents(440, f(t.t))), rmsOf = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
  out.F_moving_target = { swing_cents: 25, seconds_per_cycle: 4, following_rms_cents: round(rmsOf(e)), not_following_rms_cents: round(rmsOf(u)) };
}

/* G. Does pooling all channels (the fish's "democracy") work here? */
out.G_vote = ['strongest', 'every'].map((attend) => {
  const f = (beat) => { const hz = lastHz(settle(chord(220, [0, 696]), { beat, attend })); return round(Math.abs(3 * hz[0] - 2 * hz[1])); };
  return { attend, wanted_0: f(0), wanted_4: f(4) };
});

/* H. Sample rate. */
out.H_sample_rate = [44100, 48000, 96000].map((sr) => { const hz = lastHz(settle(chord(220, [0, 400, 700]), { beat: 2 }, 5, sr)); return { sr, cents: hz.map((h) => round(cents(h, hz[0]), 3)) }; });

/* J. The strongest trivial rival: a rule that is TOLD every frequency and spectrum. */
out.J_told_everything = Object.keys(JI).map((c) => {
  const a = 220, b0 = 220 * 2 ** (c / 1200); let w = 0, hz = b0;
  for (let n = 1; n <= 12; n++) for (let m = 1; m <= 12; m++) {
    const d = Math.abs(1200 * Math.log2((n * a) / (m * b0)));
    if (d < 35 && Math.abs(n * a - m * b0) < 24 && 1 / (n * m) > w) { w = 1 / (n * m); hz = (n * a) / m; }
  }
  return { played: +c, rule: round(cents(hz, a)), listening: out.B_from_12edo.find((r) => r.played === +c).reached };
});

/* K. Is there anything to hear? Level swing of the WHOLE mix over one beat (50 ms windows). */
out.K_level_swing_of_mix = [0, 0.3, 1].map((focus) => {
  const r = settle(chord(220, [0, 696]), { beat: 2, focus }, 6), w = 2205, v = [];
  for (let i = 4 * 44100; i + w < 6 * 44100; i += 441) { let s = 0; for (let j = i; j < i + w; j++) s += r.L[j] ** 2; v.push(10 * Math.log10(s / w)); }
  return { focus, whole_mix_dB: round(Math.max(...v) - Math.min(...v), 1), at_shared_partial_dB: round(-20 * Math.log10(audible(r.L, 44100, 660, 4, 6).depth), 1) };
});

/* I. When does the ear give up? */
out.I_out_of_reach = [[0, 750], [0, 150], [0, 50]].map((c) => { const hz = lastHz(settle(chord(220, c), {})); return { played: c[1], reached: round(cents(hz[1], hz[0])) }; });
out.I_low_register = [55, 82.4, 110, 220, 440, 880].map((base) => { const hz = lastHz(settle(chord(base, [0, 400, 700]), {}, 6)); return { base, third: round(cents(hz[1], hz[0])), fifth: round(cents(hz[2], hz[0])) }; });

module.exports = { out, E, settle, chord, lastHz, audible, cents };
if (require.main === module) console.log(JSON.stringify(out, null, 1).replace(/\n\s{3,}/g, ' '));
