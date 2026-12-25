import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const sourcePath = path.resolve('src/features/xensonar/rootFollow/rootFollowDirtyMaschine.ts');
const source = fs.readFileSync(sourcePath, 'utf8').replace(
  'import { clamp } from "../rooms/resonanceRuntimeMath";',
  'const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));',
);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xensonar-r6-elastic-'));
try {
  const tsPath = path.join(tmp, 'rootFollowDirtyMaschine.ts');
  const emptyTypeRoots = path.join(tmp, 'types');
  fs.mkdirSync(emptyTypeRoots);
  fs.writeFileSync(tsPath, source);
  const localTsc = path.resolve('node_modules/.bin/tsc');
  const tsc = fs.existsSync(localTsc) ? localTsc : 'tsc';
  execFileSync(tsc, [tsPath, '--target', 'ES2020', '--module', 'commonjs', '--lib', 'ES2020,DOM', '--skipLibCheck', '--typeRoots', emptyTypeRoots, '--outDir', tmp], { stdio: 'pipe' });
  const require = createRequire(import.meta.url);
  const { DirtyRootFollowWalze } = require(path.join(tmp, 'rootFollowDirtyMaschine.js'));

  const nodes = [];
  function node(kind) {
    const n = {
      kind,
      connections: [],
      disconnected: false,
      automation: [],
      connect(target) { this.connections.push(target); },
      disconnect() { this.disconnected = true; },
      start() {},
      stop() {},
    };
    for (const key of ['gain', 'pan', 'frequency', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release']) {
      n[key] = { value: 0 };
      for (const method of ['cancelScheduledValues', 'setTargetAtTime']) {
        n[key][method] = (...args) => n.automation.push([key, method, ...args]);
      }
    }
    nodes.push(n);
    return n;
  }
  const ctx = {
    currentTime: 0,
    createGain: () => node('gain'),
    createStereoPanner: () => node('pan'),
    createOscillator: () => node('oscillator'),
    createDynamicsCompressor: () => node('compressor'),
    createBufferSource: () => node('source'),
  };

  const target = ctx.createGain();
  const walze = new DirtyRootFollowWalze(ctx, target);
  const elastic = walze.getElasticDestination();

  // First request must always establish the audible elastic-gain contract.
  walze.setElasticGain(0.2, 0.038);
  assert.equal(elastic.automation.length, 2, 'first elastic target must schedule cancel + target');

  // Identical normalized requests are the hot-path case: they must not restart
  // the same exponential target on every scheduler/control poll.
  ctx.currentTime = 0.02;
  walze.setElasticGain(0.2, 0.038);
  assert.equal(elastic.automation.length, 2, 'identical target/timeConstant must be a no-op');

  // Compare normalized values, not raw caller values.
  ctx.currentTime = 0.04;
  walze.setElasticGain(0.4, 0.038); // clamps to 0.22
  assert.equal(elastic.automation.length, 4, 'changed normalized target must schedule');
  ctx.currentTime = 0.06;
  walze.setElasticGain(0.22, 0.038);
  assert.equal(elastic.automation.length, 4, 'same clamped target must not reschedule');

  // A smoothing change remains semantically meaningful even when the target is stable.
  ctx.currentTime = 0.08;
  walze.setElasticGain(0.22, 0.04);
  assert.equal(elastic.automation.length, 6, 'changed timeConstant must reschedule');

  // Minimum-time normalization is part of the comparison contract too.
  ctx.currentTime = 0.1;
  walze.setElasticGain(0.22, 0.001); // normalizes to 0.008
  assert.equal(elastic.automation.length, 8, 'changed normalized timeConstant must schedule');
  ctx.currentTime = 0.12;
  walze.setElasticGain(0.22, 0.008);
  assert.equal(elastic.automation.length, 8, 'same normalized minimum timeConstant must not reschedule');

  // Drosseln changes the same AudioParam outside setElasticGain. It must invalidate
  // any remembered elastic request so a subsequent restart cannot be suppressed.
  ctx.currentTime = 0.14;
  walze.drosseln();
  assert.equal(elastic.automation.length, 10, 'drosseln must schedule its own attenuation');
  ctx.currentTime = 0.16;
  walze.setElasticGain(0.22, 0.008);
  assert.equal(elastic.automation.length, 12, 'first elastic request after drosseln must schedule again');

  walze.dispose();
  ctx.currentTime = 0.18;
  walze.setElasticGain(0.1, 0.038);
  assert.equal(elastic.automation.length, 14, 'dispose only adds drosseln automation; disposed setElasticGain is inert');

  console.log(JSON.stringify({
    pass: true,
    scope: 'DirtyRootFollowWalze elastic AudioParam scheduling contract',
    identicalRequests: 'deduplicated after normalization',
    changedTargetOrSmoothing: 'scheduled',
    drosseln: 'invalidates remembered request',
    physicalAudio: false,
  }, null, 2));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
