'use strict';
// node research/schwebwerk/afterimage.cjs /tmp/out [seed]
// The same phrase in six versions, matched in RMS: one file in a fixed order, and six single files in a shuffled
// order whose key is written separately. A held fifth is touched by a line in 31-EDO; only the held notes are heard.
const fs = require('node:fs');
const path = require('node:path');
const { wav } = require('../afferent/lab.cjs');
const { load } = require('./node.cjs');
const { Engine } = load('../../src/ts/schwebwerk/engine.ts');
const { FACTORY, toEngine } = load('../../src/ts/schwebwerk/sounds.ts');
const dir = process.argv[2] || '/tmp', sr = 48000, seconds = 9, root = 110;
fs.mkdirSync(dir, { recursive: true });
const base = { ...toEngine(FACTORY.find((p) => p.name === 'Wechsellicht').params, root), listen: 'other', imprint: -1, trace: 0.12, release: 1.2 };
const bow = toEngine(FACTORY.find((p) => p.name === 'Silent Bow').params, root);
const VERSIONS = [
  ['dry', { imprint: 0 }],
  ['carve', {}],
  ['carve, long trace', { trace: 0.9 }],
  ['carve + displace', { displace: 1 }],
  ['carve + ripple', { ripple: 1 }],
  ['carve + afterimage', { after: 1, displace: 1 }],
];
// Partials of the held notes, long enough to be expected, then a rest in which an afterimage can be heard.
const LINE = [[0.8, 3, 1.1], [2.4, 5, 1.1], [4, 4, 0.12], [4.3, 6, 0.12], [4.6, 7, 0.12], [5.2, 2, 1.2]];
function take(more) {
  const e = new Engine(sr), out = [new Float32Array(sr * seconds), new Float32Array(sr * seconds)];
  const o = Array.from({ length: 6 }, () => new Float32Array(480));
  e.set({ ...base, ...more }, 1); e.set(bow, 0);
  e.hands[0].motion = 1; e.hands[0].aperture = 1;
  e.noteOn(1, root, 0.7, 1); e.noteOn(2, root * 2 ** (18 / 31), 0.55, 1);
  const line = LINE.slice();
  for (let i = 0; i < sr * seconds; i += 480) {
    while (line.length && line[0][0] * sr <= i) { const [, p, len] = line.shift(); e.noteOn(20 + line.length, root * p, 0.85, 0, len); }
    if (i === sr * 7.5) { e.noteOff(1); e.noteOff(2); }
    e.renderHands(o);
    out[0].set(o[2], i); out[1].set(o[3], i);
  }
  let s = 0, peak = 0;
  for (const ch of out) for (const x of ch) { s += x * x; peak = Math.max(peak, Math.abs(x)); }
  return { out, rms: Math.sqrt(s / (2 * sr * seconds)), peak };
}
const takes = VERSIONS.map(([, more]) => take(more));
const target = Math.min(0.12, ...takes.map((t) => (0.93 * t.rms) / t.peak));
for (const t of takes) for (const ch of t.out) for (let i = 0; i < ch.length; i++) ch[i] *= target / t.rms;
const join = (list) => [0, 1].map((c) => { const x = new Float32Array(sr * seconds * list.length); list.forEach((t, k) => x.set(t.out[c], k * sr * seconds)); return x; });
const save = (name, list) => { const [l, r] = join(list); fs.writeFileSync(path.join(dir, name), wav({ l, r, sr })); };
save('Schwebwerk_Afterimage_in_order.wav', takes);
let seed = Number(process.argv[3]) || (Date.now() % 1e6) + 1;
const order = takes.map((_, i) => i);
for (let i = order.length - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
order.forEach((k, i) => save(`blind_${i + 1}.wav`, [takes[k]]));
fs.writeFileSync(path.join(dir, 'blind_key.txt'), order.map((k, i) => `blind_${i + 1}.wav = ${VERSIONS[k][0]}`).join('\n') + '\n');
// How far each version is from plain carving, over time: mean distance of the levels of the first 12 partials of the root.
const levels = (t) => Array.from({ length: Math.floor(7.4 / 0.1) }, (_, w) => Array.from({ length: 12 }, (_, p) => {
  let re = 0, im = 0; const at = Math.round(w * 0.1 * sr), n = 4800;
  for (let i = 0; i < n; i++) { const phi = (2 * Math.PI * root * (p + 1) * i) / sr, a = (t.out[0][at + i] + t.out[1][at + i]) * (1 - Math.cos((2 * Math.PI * i) / n)); re += a * Math.cos(phi); im += a * Math.sin(phi); }
  return 20 * Math.log10(Math.hypot(re, im) / n + 1e-5);
}));
const L = takes.map(levels);
VERSIONS.forEach(([name], k) => {
  const d = L[k].map((w, i) => Math.max(...w.map((x, p) => Math.abs(x - L[1][i][p]))));
  console.log(`${String(k * seconds).padStart(3)} s ${name.padEnd(20)} RMS gain ${(20 * Math.log10(target / takes[k].rms)).toFixed(1).padStart(5)} dB · largest difference to carve per 0.1 s, share of time above 3 dB: ${Math.round((100 * d.filter((x) => x > 3).length) / d.length)} %`);
});
