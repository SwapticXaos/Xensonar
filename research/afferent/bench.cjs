// node bench.cjs [directory] writes two original renders per stimulus and an AB file.
const fs = require('node:fs'),
  path = require('node:path');
const { patches, render, wav, match } = require('./lab.cjs');
const dir = process.argv[2];
if (dir) fs.mkdirSync(dir, { recursive: true });
const sr = 44100;
// Power of first difference relative to signal power (brightness proxy).
function metrics(t) {
  let slope = 0,
    power = 0;
  for (const x of [t.l, t.r])
    for (let i = 1; i < x.length; i++) {
      slope += (x[i] - x[i - 1]) ** 2;
      power += x[i] ** 2;
    }
  return [
    t.total,
    t.lanes,
    (20 * Math.log10(t.rms)).toFixed(2),
    (10 * Math.log10(slope / power)).toFixed(2),
  ];
}
console.log('preset,control,events,lanes,rms_dbfs,difference_db');
for (const patch of patches) {
  const a = render({ ...patch, sr, mode: 'network' }),
    b = render({ ...patch, sr, mode: 'shuffle' });
  match(a, b);
  for (const [name, t] of [
    ['network', a],
    ['shuffle', b],
  ]) {
    console.log([patch.title, name, ...metrics(t)].join(','));
    if (dir) fs.writeFileSync(path.join(dir, patch.title + '-' + name + '.wav'), wav(t));
  }
  if (dir && patch === patches[0]) {
    const join = (x, y) => {
      const o = new Float32Array(x.length + sr / 2 + y.length);
      o.set(x);
      o.set(y, x.length + sr / 2);
      return o;
    };
    fs.writeFileSync(path.join(dir, 'Afferent-AB.wav'), wav({ l: join(a.l, b.l), r: join(a.r, b.r), sr }));
  }
}
console.log('\nfeedback,stiffness,events');
for (const mode of ['open', 'network']) {
  for (const stiffness of [0, 0.0016, 0.02]) {
    const patch = patches[0];
    const t = render({ ...patch, p: { ...patch.p, stiffness }, mode, sr });
    console.log([mode, stiffness, t.total].join(','));
  }
}
