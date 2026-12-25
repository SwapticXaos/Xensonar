#!/usr/bin/env node
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({
  stdin: {
    contents: `export { resolveWaveStarterNormalDirectExecutor } from './src/features/xensonar/bluefield/waveStarterDirectExecutorSelection';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);

const base = {
  preferred: 'browser-c11',
  nativeOwnerState: 'closed',
  xrgState: 'idle',
  browserEnabled: false,
  browserState: 'disabled',
  browserOwnsLane: false,
  nativePilotEnabled: false,
  nativePilotState: 'disabled',
  nativePilotOwnsLane: false,
};
const pick = (patch = {}) => mod.resolveWaveStarterNormalDirectExecutor({ ...base, ...patch });

assert.equal(pick(), 'legacy', 'C11 bootstrap may use Legacy before first ownership');
assert.equal(pick({ browserEnabled: true, browserState: 'ready' }), 'browser-c11');
assert.equal(pick({ browserEnabled: true, browserState: 'owned-failed', browserOwnsLane: true }), 'browser-c11', 'owned C11 failure stays sticky');
assert.equal(pick({ nativeOwnerState: 'open', xrgState: 'engaged', browserEnabled: true, browserState: 'ready' }), 'browser-c11', 'non-selected XNC/XRG may not steal normal Direct hits');
assert.equal(pick({ preferred: 'native-owner', nativeOwnerState: 'open', browserEnabled: true, browserState: 'ready' }), 'native-owner');
assert.equal(pick({ preferred: 'native-owner', nativeOwnerState: 'closed', browserEnabled: true, browserState: 'ready' }), 'legacy', 'lab XNC preference does not fall through to C11');
assert.equal(pick({ preferred: 'xrg', xrgState: 'engaged', browserEnabled: true, browserState: 'ready' }), 'xrg');
assert.equal(pick({ preferred: 'native-pilot', nativePilotEnabled: true, nativePilotState: 'ready', nativePilotOwnsLane: true, browserEnabled: true, browserState: 'ready' }), 'native-pilot');
assert.equal(pick({ preferred: 'native-pilot', nativePilotEnabled: true, nativePilotState: 'owned-failed', nativePilotOwnsLane: true }), 'native-pilot');
assert.equal(pick({ preferred: 'legacy', browserEnabled: true, browserState: 'ready', nativeOwnerState: 'open', xrgState: 'engaged' }), 'legacy');

console.log(JSON.stringify({ pass: true, cases: 10, defaultExecutor: 'browser-c11', alternates: 'lab-only' }));
