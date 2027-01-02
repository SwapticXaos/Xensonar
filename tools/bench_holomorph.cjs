'use strict';
// CPU diagnostic only. This measures a DSP quantum in Node, without the Web Audio
// graph or OS/device buffers. Do not turn wall-clock percentiles into CI assertions.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.resolve(__dirname, '../src/holomorph', file), 'utf8');
const { wasm, create, ranges, params, glass } = new Function(
  read('01_params.js') + read('02_kernel.js') + read('02b_simd.js') + read('03_factory.js') +
  ';return {wasm:HOLO_WASM,create:createHolomorphKernel,ranges:HOLO_RANGES,params:holoParams,glass:HOLO_FACTORY[0][2]}'
)();
const simd = new WebAssembly.Module(Buffer.from(wasm, 'base64'));
const frames = 128, warmup = 450, count = 1500;
const left = new Float32Array(frames), right = new Float32Array(frames);
const ratios = [1, 1.5, 2, 2.25, 3, 4, 4/3];
const dense = { depth:4, air:1, flow:1, weave:1, rise:1, bloom:1, unfold:0, sustain:1 };
function run(rate, stress, loops) {
  const lanes = Array.from({length:stress ? 3 : 1}, (_, lane) => {
    const k = create(rate, ranges, loops);
    k.setAll(params(stress ? dense : glass), true);
    k.setDegree(stress ? 3 : 2);
    for (let i=0; i<8; i++) k.noteOn(i,110+i*30,.8,ratios,0,lane===2);
    return k;
  });
  const samples = new Float64Array(count);
  for (let i = -warmup; i < count; i++) {
    const start = performance.now();
    for (const k of lanes) k.render(left,right,frames);
    if (i>=0) samples[i] = performance.now()-start;
  }
  samples.sort();
  const budget = 1000*frames/rate;
  const ms = x => +x.toFixed(3);
  return { rate, loops:loops ? 'SIMD' : 'JavaScript', voices:lanes.length*8, budgetMs:ms(budget), p50:ms(samples[count/2]),
    p99:ms(samples[Math.floor(.99*count)]), late:samples.filter(x=>x>budget).length, count };
}
console.log('Node', process.version, '· 128 frames · 8 Glass Orbit voices or 24 stress voices (8 lite)');
console.table([44100,48000,96000].flatMap(rate => [null,simd].flatMap(loops => [run(rate,false,loops),run(rate,true,loops)])));
