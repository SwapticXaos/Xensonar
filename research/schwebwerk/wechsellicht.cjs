'use strict';
// node research/schwebwerk/wechsellicht.cjs /tmp/Wechsellicht.wav
// Same sustained Wave Starter and synthetic input tracks in every take.
// Only the two channels of the Wave Starter are exported.
const fs = require('node:fs');
const { wav } = require('../afferent/lab.cjs');
const { load } = require('./node.cjs');
const { Engine } = load('./engine.ts');
const { particleField } = load('../../src/ts/schwebwerk/particleField.ts');
const { FACTORY, toEngine } = load('../../src/ts/schwebwerk/sounds.ts');
const sr = 48000,
  length = sr * 8,
  root = 110;
const voice = toEngine(FACTORY.find((p) => p.name === 'Wechsellicht').params, root);
const keyboard = new Float32Array(length),
  dust = new Float32Array(length);
const agents = [{ x: 0, y: 0, lastHit: 0 }];
const scene = { width: 1, height: 1, agents };
const step = sr * 0.25;
// 31 equal divisions, a changing register around the held fifth.
const degrees = [49, 31, 72, 49, 80, 62, 41, 59, 80, 49, 31, 67, 49, 62, 90, 72];
for (let j = 0; j < degrees.length; j++) {
  const f = root * 2 ** (degrees[j] / 31);
  const at = 2 * step + j * step + (j % 2 ? 1440 : 0);
  for (let i = 0; i < sr * 0.6; i++) {
    const t = i / sr,
      phi = 2 * Math.PI * f * t;
    keyboard[at + i] +=
      0.17 *
      Math.exp(-10 * t) *
      (1 - Math.exp(-360 * t)) *
      (Math.sin(phi) + 0.3 * Math.sin(2 * phi) + 0.12 * Math.sin(3 * phi));
  }
}
let seed = 53;
const hits = [9, 12, 16, 17, 19, 21, 22, 23, 25, 26];
for (const n of hits)
  for (let i = 0; i < step; i++) {
    seed = (seed * 16807) % 2147483647;
    dust[n * step + i] = 0.23 * Math.exp((-24 * i) / sr) * (seed / 1073741824 - 1);
  }
function take(imprint) {
  const e = new Engine(sr, { ...voice, imprint, listen: 'other' });
  const o = Array.from({ length: 6 }, () => new Float32Array(length));
  const shape = new Float32Array(12);
  e.noteOn(1, root, 0.72);
  const inputs = [[keyboard], [dust]];
  for (let i = 0; i < length; i += 400) {
    if (i === step * 10) e.noteOn(2, root * 2 ** (18 / 31), 0.48);
    if (i === step * 18) e.noteOff(2);
    if (i === step * 27) e.noteOff(1);
    if (hits.includes(i / step)) agents[0].lastHit = (i / sr) * 1000;
    if (i % 1600 === 0) {
      agents[0].x = 0.58 + 0.4 * Math.cos((4 * i) / sr);
      agents[0].y = 0.51 + 0.44 * Math.sin((9 * i) / sr);
      particleField(shape, scene, (i / sr) * 1000);
      e.setField(shape);
    }
    e.renderHands(o, i, i + 400, inputs);
  }
  let energy = 0,
    peak = 0;
  for (const channel of o.slice(0, 2))
    for (const x of channel) {
      energy += x * x;
      peak = Math.max(peak, Math.abs(x));
    }
  return { pair: o.slice(0, 2), rms: Math.sqrt(energy / (length * 2)), peak };
}
const takes = [0, 1, -1].map(take);
const target = Math.min(0.135, ...takes.map((v) => (0.93 * v.rms) / v.peak));
const [l, r] = [0, 1].map((ch) => {
  const out = new Float32Array(length * takes.length);
  takes.forEach(({ pair, rms }, k) =>
    out.set(
      pair[ch].map((x) => (x * target) / rms),
      k * length,
    ),
  );
  return out;
});
fs.writeFileSync(process.argv[2] || '/tmp/Wechsellicht.wav', wav({ l, r, sr }));
console.log('0 s dry · 8 s bloom · 16 s carve · RMS', 20 * Math.log10(target), 'dBFS');
