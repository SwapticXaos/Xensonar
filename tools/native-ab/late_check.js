#!/usr/bin/env node
/* A live batch that reaches the engine 100 ms after the time it was made for (the bridge): with its "stamp" the
   note keeps its full 20 ms, moved by the lateness; without, start and stop lie in the past and nothing sounds.
   Usage: node late_check.js <xg_render> */
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const XG = process.argv[2], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xg-late-'));
const render = (stamp) => {
  const late = [['start', 1, 0.1], ['stop', 1, 0.12]];
  if (stamp) late.unshift(['stamp', 4800]);
  const scene = { sampleRate: 48000, channels: 1, length: 24000,
    batches: [[0, [['create', 1, 'oscillator', {}], ['connect', 1, 0, 0, 0]]], [9600, late]] };
  const i = path.join(dir, `s${+stamp}.json`), o = path.join(dir, `s${+stamp}.f32`);
  fs.writeFileSync(i, JSON.stringify(scene));
  execFileSync(XG, [i, o], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 60000 });
  const a = new Float32Array(fs.readFileSync(o).buffer.slice(0));
  const nz = []; a.forEach((x, k) => { if (Math.abs(x) > 1e-6) nz.push(k); });
  return { frames: nz.length, from: nz[0] ?? null };
};
const withStamp = render(true), without = render(false);
const ok = without.frames === 0 && withStamp.from >= 9600 && withStamp.from < 9728 && Math.abs(withStamp.frames - 960) <= 2;
console.log(`late batch: with stamp ${withStamp.frames} frames from ${withStamp.from}; without ${without.frames} -> ${ok ? 'PASS' : 'FAIL'}`);
process.exit(ok ? 0 : 1);
