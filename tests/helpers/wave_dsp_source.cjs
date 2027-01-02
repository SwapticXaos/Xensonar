'use strict';
// The offline DSP of the Wave Editor together with its stage planner, as the page loads them.
const fs = require('node:fs'), path = require('node:path');
const { compileOne } = require('../../tools/ts_module.cjs');
const ROOT = path.resolve(__dirname, '../..');

exports.WAVE_DSP_SOURCE = compileOne(path.join(ROOT, 'src/ts/wave/waveRenderPlan.ts'))
  + '\n' + fs.readFileSync(path.join(ROOT, 'src/post-oct/015c-xen-wave-dsp-w01.js'), 'utf8');
