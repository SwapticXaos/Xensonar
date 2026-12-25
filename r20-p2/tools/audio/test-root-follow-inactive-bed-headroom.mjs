import assert from 'node:assert/strict';
import { load, context, schedule } from './fixtures/root-follow-node-shell.mjs';
const oldWindow = globalThis.window;
const oldScheduled = globalThis.AudioScheduledSourceNode;
globalThis.window = { setTimeout: () => 1, clearTimeout() {}, dispatchEvent() {} };
globalThis.AudioScheduledSourceNode = class {};

try {
  const m = await load();
  const rows = [];
  for (const mode of ['flowing', 'grainy']) {
    const run = await schedule(m, mode);
    assert.ok(run.grainCount > 0, 'actual raw granular grains must be scheduled');
    assert.equal(run.ctx.nodes.filter(n => n.kind === 'oscillator').length, 0,
      'inactive Crazy Flutter bed must create/start zero oscillators during actual raw RFL windows');
    assert.equal(run.ctx.nodes.filter(n => n.kind === 'pan').length, 0, 'inactive bed must create zero panners');
    if (process.argv[2]) {
      const baseline = await schedule(await load(process.argv[2]), mode);
      assert.deepEqual(run.signature, baseline.signature, 'raw grain timing/rate/envelopes, transport results and audible bus automation unchanged');
      assert.equal(baseline.ctx.nodes.length - run.ctx.nodes.length, 16);
      const removedInactiveBedAutomation = baseline.automationCount - run.automationCount;
      assert.equal(removedInactiveBedAutomation, 12 * 16);
      rows.push({ mode, windows: 12, grains: run.grainCount, removedNodes: 16, removedOscillators: 4,
        removedInactiveBedAutomation, audibleScheduleParity: true });
    } else rows.push({ mode, windows: 12, grains: run.grainCount, inactiveBedOscillators: 0 });
  }
  const ctx = context(), target = ctx.createGain(), bed = new m.DirtyRootFollowWalze(ctx, target);
  const elastic = bed.getElasticDestination();
  bed.drosselnWalzeBedOnly(); bed.setElasticGain(.2, .038);
  assert.equal(ctx.nodes.filter(n => n.kind === 'oscillator').length, 0);
  const fire = { buffer: { duration: 1 }, bufferId: 'optional-bed', loopStartSec: 0, loopEndSec: 1,
    targetGain: .1, transportRate: 1, pitchRate: 1.5, startAtSec: .024, sourceOffsetSec: .1,
    sourceWindowSec: .1, mode: 'grainy', grainFrequencyHz: 18, lfoModulationDepth: .85 };
  bed.feuern(fire);
  assert.equal(ctx.nodes.filter(n => n.kind === 'oscillator').length, 4);
  assert.ok(ctx.nodes.filter(n => n.kind === 'oscillator').every(n => n.starts.length === 1));
  const source = ctx.nodes.find(n => n.kind === 'source');
  assert.deepEqual(source.starts, [[.024, .1]]);
  assert.equal(source.playbackRate.value, 1.5);
  bed.feuern(fire);
  assert.equal(ctx.nodes.filter(n => n.kind === 'oscillator').length, 4, 'repeated fire reuses optional bed');
  assert.equal(ctx.nodes.filter(n => n.kind === 'source').length, 1, 'same material reuses source');
  assert.equal(bed.getElasticDestination(), elastic);
  bed.dispose(); bed.dispose(); bed.feuern(fire);
  assert.ok(ctx.nodes.slice(1).every(n => n.disconnected), 'all owned nodes disposed');
  assert.ok(ctx.nodes.filter(n => n.kind === 'oscillator').every(n => n.stops.length === 1));
  assert.equal(ctx.nodes.filter(n => n.kind === 'oscillator').length, 4, 'disposed bed never reactivates');
  console.log(JSON.stringify({ pass: true, scope: 'actual raw RFL scheduler with recording AudioNode shells', physicalAudio: false, rows,
    optionalBedLifecycle: 'first explicit fire, reuse, dispose, no reactivation' }, null, 2));
} finally { globalThis.window = oldWindow; globalThis.AudioScheduledSourceNode = oldScheduled; }
