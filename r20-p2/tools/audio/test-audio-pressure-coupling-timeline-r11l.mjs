import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const source = path.resolve('src/core/audio/audioPressureMap.ts');
const out = await build({ entryPoints: [source], bundle: true, write: false, format: 'cjs', platform: 'node' });
const module = { exports: {} };
let nowMs = 0;
const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, 'performance');
Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => nowMs } });
try {
  new Function('module', 'exports', out.outputFiles[0].text)(module, module.exports);
  const api = module.exports;
  assert.equal(typeof api.snapshotAudioPressureCouplingTimeline, 'function', 'coupling timeline export is missing');
  api.resetAudioPressureWitness();

  const step = (ms, fn) => { nowMs = ms; fn(); };
  step(100, () => {
    api.recordAudioPressureAdaptiveAction('keyboard-input-gliss-coalesced', 5);
    api.recordAudioPressureAdaptiveAction('keyboard-input-wave-preview-suppressed', 5);
  });
  step(300, () => {
    api.recordAudioPressureCount('root-follow-material-grain', 'buffer-source-start', 40);
    api.recordAudioPressureCount('scheduled-tone-oscillator', 'oscillator-start', 6);
    api.recordAudioPressureAdaptiveAction('transient-send-gated', 12);
  });
  step(550, () => {
    api.recordAudioPressureCount('root-follow-material-grain', 'buffer-source-start', 20);
    api.recordAudioPressureCount('scheduled-tone-oscillator', 'oscillator-start', 3);
    api.recordAudioPressureAdaptiveAction('transient-dropped-voice', 2);
  });
  step(900, () => {
    api.recordAudioPressureAdaptiveAction('keyboard-input-gliss-coalesced', 2);
  });

  // Force rollover of the active region, then reuse the original 6 s control-ring
  // slots. The 0/250/500/750 ms evidence must survive in the separate history.
  step(1250, () => api.recordAudioPressureCount('unknown', 'cleanup', 1));
  for (const ms of [6000, 6250, 6500, 6750, 9000]) {
    step(ms, () => api.recordAudioPressureCount('unknown', 'cleanup', 1));
  }

  const timeline = api.snapshotAudioPressureCouplingTimeline(60_000);
  assert.equal(timeline.bucketMs, 250);
  assert.equal(timeline.windowMs, 60_000);
  assert.ok(Array.isArray(timeline.points));
  assert.ok(timeline.points.length >= 4, 'expected frozen historical buckets beyond the live 6 s control ring');

  const gliss = timeline.points.find((p) => p.startMs === 0);
  assert.equal(gliss?.actions?.['keyboard-input-gliss-coalesced'], 5);
  assert.equal(gliss?.actions?.['keyboard-input-wave-preview-suppressed'], 5);

  const response = timeline.points.find((p) => p.startMs === 250);
  assert.equal(response?.rootFollowMaterialGrainsPerSecond, 160);
  assert.equal(response?.bufferSourcesStartedPerSecond, 160);
  assert.equal(response?.scheduledToneOscillatorsPerSecond, 24);
  assert.equal(response?.actions?.['transient-send-gated'], 12);

  const follow = timeline.points.find((p) => p.startMs === 500);
  assert.equal(follow?.rootFollowMaterialGrainsPerSecond, 80);
  assert.equal(follow?.scheduledToneOscillatorsPerSecond, 12);
  assert.equal(follow?.actions?.['transient-dropped-voice'], 2);

  const starts = timeline.points.map((p) => p.startMs);
  assert.deepEqual(starts, [...starts].sort((a, b) => a - b), 'timeline must be chronological');
  assert.ok(timeline.points.every((p) => p.bySource && p.byKind && p.actions), 'timeline must preserve source/kind/action coupling evidence');

  const witness = api.snapshotAudioPressureWitness();
  assert.equal(witness.couplingTimeline60000ms?.windowMs, 60_000, 'witness must include the long coupling timeline for cold export');
  console.log(JSON.stringify({ pass: true, points: timeline.points.length, gliss, response, follow }, null, 2));
} finally {
  if (originalPerformance) Object.defineProperty(globalThis, 'performance', originalPerformance);
  else delete globalThis.performance;
}
