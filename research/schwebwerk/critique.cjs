#!/usr/bin/env node
'use strict';
// Runs the published code of the two sibling prototypes and asks questions
// their own test suites leave out. Nothing in those directories is changed.
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('../../tools/slim/node_modules/esbuild');

const CR = path.join(__dirname, '../critical-resonance/dsp');
function load(file, patch = (s) => s) {
  const out = esbuild.buildSync({
    stdin: { contents: patch(fs.readFileSync(path.join(CR, file), 'utf8')), resolveDir: CR, loader: 'ts' },
    bundle: true, write: false, platform: 'node', format: 'cjs',
  }).outputFiles[0].text;
  const m = { exports: {} };
  new Function('require', 'module', 'exports', out)(require, m, m.exports);
  return m.exports;
}
const hopf = load('hopfField.ts');
const noCubic = load('hopfField.ts', (s) => {
  const t = s.replace('const betaBase = 11.5', 'const betaBase = 0');
  if (t === s) throw Error('Landau coefficient not found');
  return t;
});
const { SpectralEfferenceBank } = load('efferenceField.ts');

const sr = 44100;
const rms = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / (b - a)); };
const db = (x) => 20 * Math.log10(Math.max(1e-9, x));
const diffDb = (x, y) => db(rms(x.map((v, i) => v - y[i])) / rms(x));

function play(mod, f1, f2, opts, sec = 2, probe) {
  const field = new mod.HopfModalField(sr, { agency: 0.68, coupling: 0.8, stiffness: 0, decaySec: 1.5, brightness: 0.5, spread: 0.4, nonlinear: true, ...opts });
  const a = field.excite(f1, 0.8, 0.5, -0.2), b = field.excite(f2, 0.8, 0.5, 0.2);
  const n = sr * sec, L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i += 32) { field.render(L, R, i, Math.min(n, i + 32)); if (probe) probe(field, a, b, (i + 32) / sr); }
  return L;
}
// Mean frequency difference of the two partials that coincide in a pure fifth (3 f1, 2 f2).
function coincidence(f1, f2, agency) {
  let last = null, turn = 0, t0 = 0, t1 = 0;
  play(hopf, f1, f2, { agency }, 2, (h, a, b, t) => {
    const i = a * 6 + 2, j = b * 6 + 1;
    const p = Math.atan2(h.im[j], h.re[j]) - Math.atan2(h.im[i], h.re[i]);
    if (t < 0.2 || t > 1.4) return;
    if (last !== null) turn += Math.atan2(Math.sin(p - last), Math.cos(p - last)); else t0 = t;
    last = p; t1 = t;
  });
  return turn / (2 * Math.PI) / (t1 - t0);
}

const out = {};
out.fifth_2Hz_off = [0.2, 0.68, 0.94].map((agency) => ({ agency, nominalBeatHz: 2, measuredBeatHz: +coincidence(220, 331, agency).toFixed(3) }));

const full = play(hopf, 220, 330, {});
out.cubicTermRemoved_diffDb = +diffDb(full, play(noCubic, 220, 330, {})).toFixed(1);

const tail = (x) => rms(x, Math.round(sr * 0.7), Math.round(sr * 1.8));
const defaultLinear = play(hopf, 220, 330, { nonlinear: false });
let best = { diffDb: 1e9 };
for (let d = 1.5; d <= 8; d += 0.1) {
  const y = play(hopf, 220, 330, { nonlinear: false, decaySec: d });
  const e = Math.abs(db(tail(y) / tail(full)));
  if (e < best.diffDb) best = { decaySec: +d.toFixed(1), diffDb: e };
}
out.fifth_tail_gain_over_linear_dB = +db(tail(full) / tail(defaultLinear)).toFixed(2);
out.same_tail_with_plain_linear_bank = { decaySec: best.decaySec, remainingTailDifferenceDb: +best.diffDb.toFixed(2) };

// Does the 20-band expectation notice a different pitch? Same tone as in its own benchmark.
function tone(hz) {
  const n = Math.round(sr * 0.45), x = new Float32Array(n), d = Math.round(0.015 * sr);
  for (let i = d; i < n; i++) { const t = (i - d) / sr; x[i] = 0.5 * Math.min(1, t / 0.008) * Math.exp(-t / 0.14) * (Math.sin(2 * Math.PI * hz * t) + 0.45 * Math.sin(4 * Math.PI * hz * t)); }
  return x;
}
function pass(bank, x) { const l = x.slice(), r = x.slice(); bank.notifyOnset(); for (let i = 0; i < l.length; i += 128) bank.processBlock(l, r, i, Math.min(l.length, i + 128)); return l; }
out.learned220Hz_then_played = [0, 38.7, 100, 200, 300, 500, 700, 1200].map((cents) => {
  const bank = new SpectralEfferenceBank(sr);
  bank.residualBalance = 0;
  for (let k = 0; k < 5; k++) pass(bank, tone(220));
  bank.frozen = true; bank.residualBalance = 0.55;
  const x = tone(220 * 2 ** (cents / 1200));
  return { cents, residualDb: +db(rms(pass(bank, x)) / rms(x)).toFixed(1) };
});
// Reference: how much the filterbank output loses with nothing learned at all.
{ const bank = new SpectralEfferenceBank(sr); bank.residualBalance = 0.55; bank.frozen = true; const x = tone(440);
  out.untrained_440Hz_residualDb = +db(rms(pass(bank, x)) / rms(x)).toFixed(1); }
console.log(JSON.stringify(out, null, 1));
module.exports = out;
