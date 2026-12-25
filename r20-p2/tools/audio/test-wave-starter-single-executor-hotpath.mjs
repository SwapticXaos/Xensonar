#!/usr/bin/env node
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({
  stdin: {
    contents: `export { routeWaveStarterImmediateOwner } from './src/features/xensonar/bluefield/waveStarterImmediateOwnerBoundary';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
});
const { routeWaveStarterImmediateOwner } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

function makePorts() {
  const calls = { native: 0, xrg: 0, c11: 0, pilot: 0, bypass: 0 };
  return {
    calls,
    nativeOwner: { playerAction() { calls.native++; return -1; } },
    xrgOwner: { presets: { index() { return 0; } }, playerAction() { calls.xrg++; return -1; } },
    browserImplant: {
      enabled: true,
      noteLegacyBypass() { calls.bypass++; },
      tryAttack() { calls.c11++; return false; },
    },
    nativePilot: { enabled: true, tryAttack() { calls.pilot++; return false; } },
  };
}

function run(executor, patch = {}) {
  const ports = makePorts();
  const result = routeWaveStarterImmediateOwner({
    isSector: false,
    options: { legacy9061DirectGate: true, keyboardGestureSource: 'keyboard-direct', requestedAtMs: 1 },
    selection: { kind: 'preset', presetId: 'glass_ping' },
    resolved: { playbackFreq: 440, volume: 0.4 },
    entrophonActive: false,
    rootFollowActive: false,
    nativeOwner: ports.nativeOwner,
    xrgOwner: ports.xrgOwner,
    browserImplant: ports.browserImplant,
    nativePilot: ports.nativePilot,
    c11CorePlan: { tones: [{ frequencyHz: 440, gain: 0.1, delaySec: 0, durationSec: 0.1, waveform: 'sine', resonance: 0, cutoffHz: 1000 }] },
    c11CorePlanInput: null,
    c11CoreToneCount: 1,
    c11AuxTargets: [],
    c11Allowed: true,
    executor,
    coreOwnerAllowed: true,
    ...patch,
  });
  return { result, calls: ports.calls };
}

for (const [executor, key] of [
  ['native-owner', 'native'],
  ['xrg', 'xrg'],
  ['browser-c11', 'c11'],
  ['native-pilot', 'pilot'],
]) {
  const { result, calls } = run(executor);
  assert.equal(result, 'owned', `${executor} owns its selected hit even if its local ingress refuses`);
  assert.equal(calls[key], 1, `${executor} called once`);
  assert.equal(Object.entries(calls).filter(([k]) => k !== 'bypass').reduce((n, [, v]) => n + v, 0), 1, `${executor}: exactly one executor call`);
}

const legacy = run('legacy');
assert.equal(legacy.result, 'fallthrough');
assert.equal(Object.entries(legacy.calls).reduce((n, [, v]) => n + v, 0), 0);

const richOnReducedOwner = run('native-owner', { coreOwnerAllowed: false });
assert.equal(richOnReducedOwner.result, 'fallthrough');
assert.equal(richOnReducedOwner.calls.native, 0, 'semantic incompatibility goes directly to Legacy without probing native');

const incompatibleC11 = run('browser-c11', { c11Allowed: false });
assert.equal(incompatibleC11.result, 'fallthrough');
assert.equal(incompatibleC11.calls.c11, 0);
assert.equal(incompatibleC11.calls.bypass, 1);

console.log(JSON.stringify({ pass: true, executors: 4, exactOneExecutorPerHit: true }));
