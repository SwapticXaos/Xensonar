// Rebuild the listening examples with one gain for all four conditions.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { patches, render, wav } = require('./lab.cjs');
const dir = process.argv[2] || 'build';
fs.mkdirSync(dir, { recursive: true });
const sr = 44100;
const fork = patches.find((x) => x.title === 'Fork');
const take = (mode, flux, resonanceOnly = false) =>
  render({ ...fork, sr, mode, p: { ...fork.p, sense: 0, flux, resonanceOnly } });
const a = take('single', 0),
  b = take('network', 0),
  c = take('network', 1),
  d = take('network', 1, true);
assert.deepEqual(a.trace, d.trace);
assert.deepEqual(b.trace, c.trace);
const firstChange = (x, y) => x.l.findIndex((v, i) => v !== y.l[i] || x.r[i] !== y.r[i]) / sr;
assert.equal(firstChange(a, b), 5.76);
assert.equal(firstChange(b, c), 5.56);
assert.equal(firstChange(a, d), 5.56);
const all = [a, b, c, d];
const gain = Math.min(
  0.85 / Math.max(...all.map((x) => x.peak)),
  0.085 / Math.max(...all.map((x) => x.rms)),
);
console.log('condition,events,answers,transfers,rms_dBFS');
for (const [i, t] of all.entries())
  console.log(
    ['ABCD'[i], t.total, t.replies, t.routes.length, (20 * Math.log10(gain * t.rms)).toFixed(2)].join(','),
  );
function write(file, takes) {
  const n = 3 * sr,
    stride = n + sr / 2;
  const join = (channel) => {
    const out = new Float32Array(stride * (takes.length - 1) + n);
    takes.forEach((take, j) => {
      const x = take[channel].subarray(-n);
      for (let i = 0; i < n; i++) out[stride * j + i] = x[i] * gain * Math.min(1, i / (sr * 0.01));
    });
    return out;
  };
  fs.writeFileSync(path.join(dir, file), wav({ sr, l: join('l'), r: join('r') }));
}
write('Gabelung-ABC.wav', [a, b, c]);
write('Nachklang-AD.wav', [a, d]);
// Train exclusively on the four complete examples, excluding the two cues.
const { imprint } = render({ ...fork, sr, mode: 'network', events: fork.events.slice(0, 12) });
fs.writeFileSync(path.join(dir, 'Gabelung.json'), JSON.stringify(imprint, null, 2) + '\n');
