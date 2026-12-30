'use strict';
// Descriptive probes, not assertions that bugs must be preserved.
// Run from the repository root with node research/schwebwerk/peer-review.cjs.
const { load } = require('./node.cjs');
const vm = require('node:vm');
const esbuild = require('../../tools/slim/node_modules/esbuild');
const { HopfModalField } = load('../critical-resonance/dsp/hopfField.ts');
const sr = 48000;
const field = new HopfModalField(sr);
for (const hz of [130, 155, 190, 228, 275, 330]) field.excite(hz, 1);
field.render(new Float32Array(4000), new Float32Array(4000), 0, 4000);
const before = Array.from(field.voiceHz);
field.applyGhostBias(580, 0.7, 0);
console.log('Prediction without excitation', before, Array.from(field.voiceHz));
const bundle = esbuild.buildSync({
  entryPoints: [require.resolve('../critical-resonance/worklet.ts')],
  bundle: true,
  format: 'iife',
  write: false,
}).outputFiles[0].text;
let Processor;
vm.runInNewContext(bundle, {
  sampleRate: sr,
  AudioWorkletProcessor: class {
    port = { postMessage() {} };
  },
  registerProcessor: (name, p) => (Processor = p),
});
const worklet = new Processor();
const send = (m) => worklet.port.onmessage({ data: m });
const stereo = [[new Float32Array(128), new Float32Array(128)]];
function run(blocks) {
  let peak = 0;
  for (let i = 0; i < blocks; i++) {
    worklet.process([], stereo);
    for (const sample of stereo[0][0]) peak = Math.max(peak, Math.abs(sample));
  }
  return peak;
}
send({ type: 'params', residualBalance: 0.95 });
for (let i = 0; i < 8; i++) {
  send({ type: 'excite', hz: 120 * 1.12 ** i, force: 0.8, brightness: 0.6, pan: 0 });
  run(45);
}
send({ type: 'clear' });
console.log(
  'After clear, absolute peaks in four consecutive 60 ms windows',
  Array.from({ length: 4 }, () => run(23)),
);
const { Engine } = load('./engine.ts');
const { FACTORY, toEngine } = load('../../src/ts/schwebwerk/sounds.ts');
const patch = toEngine(FACTORY.find((p) => p.name === 'Wechsellicht').params, 220);
for (const voices of [4, 10, 20]) {
  const engine = new Engine(sr, patch);
  for (let i = 0; i < voices; i++) engine.noteOn(i, 110 * 2 ** ((i * 3) / 31), 0.65);
  const inputs = [
    [Float32Array.from({ length: 128 }, (_, i) => 0.1 * Math.sin((i * Math.PI) / 32))],
    [new Float32Array(128)],
  ];
  const o = Array.from({ length: 6 }, () => new Float32Array(128));
  const measurements = [];
  for (let n = 0; n < 6; n++) {
    const start = performance.now();
    for (let i = 0; i < 375; i++) engine.renderHands(o, 0, 128, inputs);
    if (n) measurements.push(Math.round(performance.now() - start));
  }
  console.log(voices, 'voices, milliseconds per second rendered, five warm runs', measurements);
}
