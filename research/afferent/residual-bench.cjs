const fs = require('node:fs'),
  path = require('node:path');
const {
  Residual,
  observe,
  teach,
  materials,
  cues,
  db,
  magnitude,
  demoRun,
  sequence,
  delayInput,
  wav,
} = require('./lab.cjs');
const dir = process.argv[2] || 'build';
fs.mkdirSync(dir, { recursive: true });
const rows = [
  'sr,case,input_rms,adaptive_rms,average_rms,highpass_rms,adaptive_db_vs_A,estimated_lag_samples',
];
for (const sr of [44100, 48000, 96000]) {
  const bank = materials(sr),
    m = new Residual(sr);
  const record = (name, hit) => {
    const levels = ['input', 'adaptive', 'average', 'highpass'].map((k) => magnitude(hit[k]));
    rows.push([sr, name, ...levels, db(levels[1] / magnitude(bank.a)), hit.lag].join(','));
  };
  teach(m, bank);
  for (const cue of cues) record(cue, observe(m, bank, cue));
  for (const delay of [0.1, 0.5, 1, 2, 5]) {
    const signal = delayInput(bank.a, sr, delay);
    record('offset_' + delay + 'ms', m.hear([1, 0], signal, false));
    record('aligned_' + delay + 'ms', m.hear([1, 0], signal, false, 1, true));
  }
  for (let j = 0; j < 12; j++) observe(m, bank, 'veil', true);
  record('veil_retrained', observe(m, bank, 'veil'));
  if (sr === 44100) {
    const example = demoRun(bank, sr);
    const a = sequence(example, 'input', sr),
      b = sequence(example, 'adaptive', sr);
    const l = new Float32Array(a.length * 2 + sr / 2);
    l.set(a);
    l.set(b, a.length + sr / 2);
    fs.writeFileSync(path.join(dir, 'Residual-AB.wav'), wav({ l, r: l, sr }));
  }
}
fs.writeFileSync(path.join(dir, 'residual.csv'), rows.join('\n') + '\n');
