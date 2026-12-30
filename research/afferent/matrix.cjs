// Offline only. Use the same player and strikes in every condition.
const { Body, Instrument, cells, modes, sites, patches, seconds } = require('./lab.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
function shuffle(seed) {
  const order = Uint8Array.from({ length: cells }, (_, i) => i);
  for (let i = cells - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 4294967296) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
class Sensor extends Body {
  constructor(p, sr, hop, mode, reference, seed) {
    super(p, sr);
    this.mode = mode;
    this.ref = reference;
    this.pos = 0;
    this.order = shuffle(seed);
    this.history = [];
    this.power = new Float64Array(this.re.length);
    this.loss = this.cos.map((x, i) => (x * x + this.sin[i] ** 2) ** hop);
    this.weights = this.phase.map((w) => {
      const hz = (w * sr) / (2 * Math.PI);
      return 1 / (1 + (180 / hz) ** 2) / (1 + (hz / 4500) ** 2);
    });
  }
  strike(i, v, shuffle) {
    super.strike(i, v, shuffle);
    if (this.mode === 'incoherent')
      for (let m = 0; m < modes; m++) {
        const k = Math.floor(i / sites) * modes + m;
        this.power[k] += (v * this.gain[k] * this.phi[(i % sites) * modes + m]) ** 2;
      }
  }
  sampleLoad() {
    const x = this.load;
    if (this.ref) {
      const row = this.ref[this.pos++];
      if (this.mode === 'permuted') for (let i = 0; i < cells; i++) x[i] = row[this.order[i]];
      else if (this.mode === 'uniform') x.fill(row.reduce((a, b) => a + b, 0) / cells);
      else x.set(row);
    } else if (['local', 'band', 'incoherent'].includes(this.mode)) {
      if (this.mode === 'incoherent')
        for (let k = 0; k < this.power.length; k++) this.power[k] *= this.loss[k];
      for (let i = 0; i < cells; i++) {
        let re = 0,
          im = 0,
          sum = 0;
        for (let m = 0; m < modes; m++) {
          const k = Math.floor(i / sites) * modes + m,
            f = this.phi[(i % sites) * modes + m];
          re += f * this.re[k];
          im += f * this.im[k];
          sum +=
            f *
            f *
            (this.mode === 'band' ? this.weights[k] * (this.re[k] ** 2 + this.im[k] ** 2) : this.power[k]);
        }
        if (this.mode === 'local') sum = re * re + im * im;
        x[i] = sum / (1 + sum);
      }
    } else {
      super.sampleLoad();
      if (this.mode === 'global') x.fill(x.reduce((a, b) => a + b, 0) / cells);
    }
    this.history.push(x.slice());
  }
}
function trial(
  { p = patches[0].p, sr = 44100, events = patches[0].events } = {},
  mode = 'modal',
  reference,
  seed = 17,
) {
  const engine = new Instrument(p, sr, mode === 'fixed' ? 'fixed' : 'network', events);
  const body = new Sensor(p, sr, engine.hop, mode, reference, seed);
  engine.body = engine.output = body;
  const n = seconds * sr,
    l = new Float32Array(n),
    r = new Float32Array(n);
  const trace = new Uint8Array(cells * Math.ceil(n / engine.hop));
  engine.run(l, r, () => {
    for (let i = 0; i < cells; i++) trace[(engine.tick - 1) * cells + i] = +!!engine.field.fire[i];
  });
  let energy = 0,
    peak = 0;
  for (let i = 0; i < n; i++) {
    energy += l[i] ** 2 + r[i] ** 2;
    peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
  }
  assert.ok(Number.isFinite(energy));
  return {
    total: engine.field.total,
    history: body.history,
    trace,
    rms: Math.sqrt(energy / (2 * n)),
    peak,
    l,
    r,
  };
}
module.exports = { trial };
if (require.main === module) {
  const out = process.argv[2] || 'build';
  fs.mkdirSync(out, { recursive: true });
  const rows = [
    'sr,step_ms,hop_samples,hold_ticks,hold_ms,link,sense,stiffness,control,seed,events,changed,rms,peak',
  ];
  function record(p, sr, mode, t, ref, seed = '') {
    const hop = Math.round((p.step * sr) / 1000);
    const changed = ref ? t.trace.reduce((s, x, i) => s + (x !== ref.trace[i]), 0) : '';
    rows.push(
      [
        sr,
        p.step,
        hop,
        p.hold,
        (1000 * p.hold * hop) / sr,
        p.link,
        p.sense,
        p.stiffness,
        mode,
        seed,
        t.total,
        changed,
        t.rms,
        t.peak,
      ].join(','),
    );
  }
  for (const sr of [44100, 48000, 96000]) {
    const p = patches[0].p,
      ref = trial({ sr });
    record(p, sr, 'modal', ref);
    for (const mode of [
      'identity',
      'permuted',
      'uniform',
      'global',
      'fixed',
      'local',
      'band',
      'incoherent',
    ]) {
      for (const seed of mode === 'permuted' ? [17, 33, 49, 65, 81] : [17]) {
        const t = trial(
          { sr },
          mode,
          ['identity', 'permuted', 'uniform'].includes(mode) ? ref.history : undefined,
          seed,
        );
        if (mode === 'identity') {
          assert.deepEqual(t.trace, ref.trace);
          assert.deepEqual(t.l, ref.l);
          assert.deepEqual(t.r, ref.r);
        }
        record(p, sr, mode, t, ref, mode === 'permuted' ? seed : '');
      }
    }
    for (const stiffness of [0, 0.0016, 0.02])
      for (const hold of [0, 6, 8])
        for (const link of [0.35, 0.62, 0.87])
          for (const sense of [0, 0.48]) {
            const params = { ...p, stiffness, hold, link, sense };
            record(params, sr, 'sweep', trial({ p: params, sr }));
          }
    for (const step of [23, 46, 92]) {
      const params = { ...p, step, hold: 276 / step };
      record(params, sr, 'clock', trial({ p: params, sr }));
    }
    console.log(sr, rows.length - 1);
  }
  fs.writeFileSync(path.join(out, 'matrix.csv'), rows.join('\n') + '\n');
}
