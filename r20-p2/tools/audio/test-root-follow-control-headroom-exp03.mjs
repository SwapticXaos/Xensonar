import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
import { load, schedule } from './fixtures/root-follow-node-shell.mjs';
const b = await build({ stdin: { contents: `export { resolveCrisisQuantizedValue, resolveCrisisQuantizedEventTime } from './src/features/xensonar/performanceCrisis/crisisQuantizationFallbackPolicy';`, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser' });
const q = await import('data:text/javascript;base64,' + Buffer.from(b.outputFiles[0].text).toString('base64'));
const policy = { mode: 'fallback', grid: '32', customSegmentsPerBar: 32, fallbackPressureFloor: .72, fallbackFullPressure: .94, holdLastValidUnderLoad: true, catchUpOnGrid: true };
let failures = 0;
function check(label, fn) { try { fn(); console.log('PASS', label); } catch (e) { failures++; console.error('FAIL', label, e.message); } }
check('RFL coarsens root changes only at hard pressure, no remembered targets', () => {
 const state = { value: null, lastAcceptedTimeSec: null };
 const read = (nowSec, liveValue, pressureBias, p = policy) => q.resolveCrisisQuantizedValue({ liveValue, nowSec, anchorSec: 0, bpm: 120, pressureBias, policy: p, state });
 assert.equal(read(0, 220, 0).value, 220);
 assert.equal(read(.01, 330, .8).decision.stepSec, .0625);
 assert.equal(read(.02, 440, 1).decision.stepSec, .125);
 assert.equal(read(.065, 550, 1).acceptedLiveValue, false);
 assert.equal(read(.126, 660, 1).value, 660);
 assert.equal(read(2.001, 770, 1).value, 770); // missed slots earn no replay.
 assert.equal(read(2.002, 880, 0).value, 880); // current cursor on first recovered tick.
 assert.equal(read(2.003, 990, 1, { ...policy, mode: 'strict' }).decision.stepSec, .0625);
 const particle = q.resolveCrisisQuantizedEventTime({ nowSec: 2, eventTimeSec: 2, anchorSec: 0, bpm: 120, pressureBias: 1, policy, getAnchoredDueTime: () => 2.01 });
 assert.equal(particle.decision.stepSec, .0625); // particle timing does not acquire the RFL control fallback.
});
globalThis.window = { setTimeout: () => 1, clearTimeout() {}, dispatchEvent() {} };
globalThis.AudioScheduledSourceNode = class {};
const m = await load();
const rows = [];
for (const mode of ['flowing', 'grainy']) {
 const fixed = await schedule(m, mode, { fixedRoot: true });
 const moving = await schedule(m, mode);
 // Grain count also depends on pitch ratio; fewer root changes do not prove a DSP saving.
 const adaptive = await schedule(m, mode, { pressure: 1, policy: { densityReductionUnderLoad: .12 } });
 rows.push({ mode, windows: 12, fixedRootGrains: fixed.grainCount, movingRootGrains: moving.grainCount, adaptivePressureGrains: adaptive.grainCount,
   nodes: moving.ctx.nodes.length, adaptiveNodes: adaptive.ctx.nodes.length });
 assert(adaptive.grainCount < moving.grainCount, 'existing density reduction must actually reduce source construction');
}
if (process.argv[2]) {
 const baseline = await load(undefined, process.argv[2]);
 const old = await schedule(baseline, 'flowing');
 const oldGrainy = await schedule(baseline, 'grainy');
 const newGrainy = await schedule(m, 'grainy');
 check('unchanged grainy retains complete schedule', () => assert.deepEqual(newGrainy.signature, oldGrainy.signature));
 const saved = await schedule(m, 'flowing', { settings: baseline.ROOT_FOLLOW_GRANULAR_PRESETS.flowing });
 check('saved custom settings retain complete schedule', () => assert.deepEqual(saved.signature, old.signature));
 const current = await schedule(m, 'flowing');
 check('browser flowing defaults save source construction with overlapping windows', () => {
   assert.equal(m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing.stepMs, 40);
   assert(current.grainCount < old.grainCount);
   assert(m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing.windowMs > m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing.stepMs);
   assert.equal(m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing.startLeadMs, 18);
   assert.equal(m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing.microDensity, .92);
 });
 rows.push({ mode: 'flowing-default-comparison', beforeGrains: old.grainCount, afterGrains: current.grainCount, beforeNodes: old.ctx.nodes.length, afterNodes: current.ctx.nodes.length });
}
console.log(JSON.stringify({ failures, rows, evidence: 'actual scheduler with AudioNode shells; sound and physical deadline benefit remain unqualified' }, null, 2));
process.exitCode = failures ? 1 : 0;
