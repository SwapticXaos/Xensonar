#!/usr/bin/env node
// Differential test: scheduleExportedDrumConfigStep BEFORE vs AFTER the resolve-once patch.
//
//   npm i esbuild            (once, anywhere)
//   node drum-program-equivalence.mjs <orig src dir> <patched src dir>
//
// Both dirs are `src/` roots. Real code is bundled (groovePlaybackHelpers, drumKitRouting,
// drumLaneSettings, DrumMachine types/defaults). Only `l3lab/canonicalForge/drumProgram` is
// substituted when it is not present in the given tree (it is outside the review slot).
//
// MODE: REAL  -> the repo's real createDrumProgram is used (wrapped with a call counter). Authoritative.
// MODE: STUB  -> a stand-in is used. Proves the mechanics (cache keys, call counts, identical
//                trigger streams for a deterministic factory) but NOT the semantics of the real
//                function. Re-run in REAL mode before trusting the result.
import { build } from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [ORIG_ARG, PATCHED_ARG] = process.argv.slice(2);
if (!ORIG_ARG || !PATCHED_ARG) {
  console.error('usage: node drum-program-equivalence.mjs <orig src> <patched src>');
  process.exit(2);
}
const ORIG = path.resolve(ORIG_ARG);
const PATCHED = path.resolve(PATCHED_ARG);
const REAL_REL = 'features/l3lab/canonicalForge/drumProgram.ts';
const realOrig = path.join(ORIG, REAL_REL);
const realPatched = path.join(PATCHED, REAL_REL);
const MODE = fs.existsSync(realOrig) && fs.existsSync(realPatched) ? 'REAL' : 'STUB';

const STUB_SRC = `
const DEFAULT = { kick:{level:1,decay:1,pan:0,chokeGroup:'none'}, snare:{level:1,decay:1,pan:0,chokeGroup:'none'},
  hatClosed:{level:1,decay:1,pan:-0.12,chokeGroup:'hat'}, hatOpen:{level:1,decay:1,pan:0.14,chokeGroup:'hat'},
  clap:{level:1,decay:1,pan:0.08,chokeGroup:'none'}, perc:{level:1,decay:1,pan:0.18,chokeGroup:'none'} };
export function createDrumProgram(input) {
  globalThis.__dpCalls = (globalThis.__dpCalls || 0) + 1;
  const events = [];
  for (const laneId of input.laneOrder) {
    const steps = (input.laneSteps && input.laneSteps[laneId]) || [];
    steps.forEach((v, i) => {
      if (!(v > 0)) return;
      const settings = (input.laneSettings && input.laneSettings[laneId]) || DEFAULT[laneId];
      events.push({ laneId, value: v, startRatio: i / steps.length, laneSettings: settings,
        layers: v >= 0.95 ? [{ id:'primary', active:true, levelScale:1, decayScale:1, panOffset:0, gradient:0 },
                              { id:'ghost', active:true, levelScale:0.4, decayScale:0.8, panOffset:0.1, gradient:0 }] : [] });
    });
  }
  return { laneSettings: input.laneSettings, events };
}
export function forEachDrumProgramEventInWindow(program, win, cb) {
  for (const e of program.events) if (e.startRatio >= win.windowStartRatio - 1e-9 && e.startRatio < win.windowEndRatio - 1e-9) cb(e);
}`;

let seq = 0;
async function load(root, realFile) {
  const out = path.join(os.tmpdir(), 'xensonar-drum-eq', `${seq++}.mjs`);
  await build({
    entryPoints: [path.join(root, 'features/xensonar/groove/groovePlaybackHelpers.ts')],
    bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error',
    plugins: [{ name: 'l3lab', setup(b) {
      b.onResolve({ filter: /l3lab\/canonicalForge\/drumProgram$/ }, (a) =>
        a.namespace === 'drumprog' ? undefined : { path: a.path, namespace: 'drumprog' });
      b.onLoad({ filter: /.*/, namespace: 'drumprog' }, () => MODE === 'STUB'
        ? { contents: STUB_SRC, loader: 'js' }
        : { contents: `import * as real from ${JSON.stringify(realFile)};
            export const createDrumProgram = (i) => { globalThis.__dpCalls = (globalThis.__dpCalls || 0) + 1; return real.createDrumProgram(i); };
            export const forEachDrumProgramEventInWindow = real.forEachDrumProgramEventInWindow;`, loader: 'js', resolveDir: path.dirname(realFile) });
    } }],
  });
  return import(out + '?v=' + seq);
}

const orig = await load(ORIG, realOrig);
const patched = await load(PATCHED, realPatched);

const LANES = ['kick', 'snare', 'hatClosed', 'hatOpen', 'clap', 'perc'];
const pat = (hits, n = 32) => Array.from({ length: n }, (_, i) => (hits.includes(i % 16) ? (i % 4 === 0 ? 1 : 0.7) : 0));
const mkEntry = (over = {}) => ({
  id: 'e1', name: 'test', presetSource: 'test', drumKit: 'classic', bars: 2, segmentsPerBar: 16, segmentMarkers: [], stepCount: 32,
  laneOrder: [...LANES],
  laneSteps: { kick: pat([0, 8]), snare: pat([4, 12]), hatClosed: pat([2, 6, 10, 14]), hatOpen: pat([15]), clap: pat([12]), perc: pat([3, 11]) },
  createdAt: 1, updatedAt: 1, ...over,
});

function run(mod, entry, steps, laneSettings) {
  globalThis.__dpCalls = 0;
  const log = [];
  const drumMachine = { trigger: (voice, time, level, kit, style) => log.push({ voice, time, level, kit, style }), schedulePattern() {} };
  const drumStyle = mod.readDrumStyle({});
  for (let s = 0; s < steps; s++) {
    mod.scheduleExportedDrumConfigStep({
      drumMachine, entry, stepIndex: s, time: 10 + s * 0.125, stepDurationSec: 0.125, drumLevel: 0.8,
      drumStyle, runtimeGlobalKit: 'classic', laneKitOverrides: undefined, laneSettings,
    });
  }
  return { log, calls: globalThis.__dpCalls };
}

let required = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); required++; console.log('  \u2713', msg); };
const info = (msg) => console.log('  i', msg);

console.log(`MODE: ${MODE}${MODE === 'STUB' ? '  (stand-in for createDrumProgram; mechanics only, NOT authoritative)' : ''}`);

console.log('\n[1] identical trigger stream, 3 loops of a 2-bar pattern');
{
  const entry = mkEntry();
  const steps = entry.bars * 16 * 3;
  const o = run(orig, entry, steps), p = run(patched, entry, steps);
  ok(o.log.length > 0, `orig produced ${o.log.length} triggers (non-trivial)`);
  ok(JSON.stringify(o.log) === JSON.stringify(p.log), 'trigger sequence (voice, time, level, kit, style incl. pan/decay/choke) is byte-identical');
  ok(o.calls === steps, `orig rebuilt the program on EVERY step (${o.calls}/${steps})`);
  ok(p.calls === 1, `patched resolved the program exactly once (${p.calls})`);
}

console.log('\n[2] a republished entry (new object) is re-resolved; content follows the new entry');
{
  const a = mkEntry();
  const b = mkEntry({ laneSteps: { ...a.laneSteps, kick: pat([0, 2, 8, 10]) } });
  globalThis.__dpCalls = 0;
  const pa = run(patched, a, 32), pb = run(patched, b, 32), ob = run(orig, b, 32);
  ok(JSON.stringify(pb.log) === JSON.stringify(ob.log), 'new entry => same stream as orig on that entry');
  ok(JSON.stringify(pa.log) !== JSON.stringify(pb.log), 'old and new entry sound different (no stale program served)');
}

console.log('\n[3] fallback laneSettings identity is part of the key');
{
  const e = mkEntry();
  const sA = { ...Object.fromEntries(LANES.map((l) => [l, { level: 0.5, decay: 1, pan: 0, chokeGroup: 'none' }])) };
  const sB = { ...Object.fromEntries(LANES.map((l) => [l, { level: 0.9, decay: 1, pan: 0.3, chokeGroup: 'none' }])) };
  const pA = run(patched, e, 16, sA), pB = run(patched, e, 16, sB);
  const oA = run(orig, e, 16, sA), oB = run(orig, e, 16, sB);
  ok(JSON.stringify(pA.log) === JSON.stringify(oA.log) && JSON.stringify(pB.log) === JSON.stringify(oB.log), 'both settings variants match orig');
  if (MODE === 'STUB') info('STUB factory applies laneSettings; REAL mode verifies the real function does too');
}

console.log('\n[4] null entry');
{
  const o = run(orig, null, 8), p = run(patched, null, 8);
  ok(o.log.length === 0 && p.log.length === 0 && o.calls === 0 && p.calls === 0, 'no triggers, no program built');
}

console.log('\n[5] documented hazard (informational): in-place mutation after first resolve');
{
  const e = mkEntry();
  run(patched, e, 8);
  e.laneSteps.kick = pat([1, 9]);                 // forbidden: entries are immutable by contract
  const p = run(patched, e, 16), o = run(orig, e, 16);
  info(JSON.stringify(p.log) === JSON.stringify(o.log)
    ? 'patched followed the mutation (cache is mutation-safe for this input)'
    : 'CONFIRMED: an in-place mutated entry is served stale. The immutability contract is load-bearing; keep the static gate green.');
}

console.log(`\nALL ${required} REQUIRED CHECKS PASSED  [mode=${MODE}]`);
if (MODE === 'STUB') console.log('NOTE: re-run with the repo tree that contains features/l3lab/canonicalForge/drumProgram.ts for the authoritative result.');
