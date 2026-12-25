import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHostedClock } from './c11-host-test-harness.mjs';

const hostSource = fs.readFileSync('src/features/xensonar/browserImplant/worklet/browserC11Host.ts', 'utf8');
const appSource = fs.readFileSync('src/App.tsx', 'utf8');
const syncStart = hostSource.indexOf('syncDirectMirrorTargets(');
const syncEnd = hostSource.indexOf('/** Stable per-context mapping', syncStart);
assert.ok(syncStart >= 0 && syncEnd > syncStart, 'direct mirror method must remain discoverable');
const syncBody = hostSource.slice(syncStart, syncEnd);
assert.equal(/new\s+Set\s*</.test(syncBody), false, 'direct mirror hot path must not allocate a desired Set per attack');
assert.ok(appSource.includes('const NO_WAVE_AUX_TARGETS:'), 'shared no-aux target list must be retained');
assert.ok(appSource.includes('const c11AuxTargets = NO_WAVE_AUX_TARGETS;'), 'C11 no-aux path must reuse the shared list');

const rig = await createHostedClock({ sab: false, profile: 0 });
const node = rig.instances[0];
const targetA = { id: 'a' };
const targetB = { id: 'b' };
const connects = [];
const disconnects = [];
node.connect = (target, output, input) => { connects.push({ target, output, input }); };
node.disconnect = (target) => { disconnects.push(target); };

rig.host.syncDirectMirrorTargets([targetA]);
assert.equal(connects.length, 1);
assert.equal(connects[0].target, targetA);

rig.host.syncDirectMirrorTargets([targetA]);
assert.equal(connects.length, 1, 'stable target set must not reconnect');
assert.equal(disconnects.length, 0, 'stable target set must not disconnect');

rig.host.syncDirectMirrorTargets([targetA, targetB, targetA, null]);
assert.equal(connects.length, 2, 'only the newly introduced unique target should connect');
assert.equal(connects[1].target, targetB);

rig.host.syncDirectMirrorTargets([targetB]);
assert.deepEqual(disconnects, [targetA], 'removed target must disconnect exactly once');

rig.host.syncDirectMirrorTargets([]);
assert.deepEqual(disconnects, [targetA, targetB], 'clearing targets must disconnect the remaining mirror');

console.log(JSON.stringify({
  pass: true,
  checks: {
    noPerAttackDesiredSet: true,
    sharedEmptyAuxTargets: true,
    stableTargetsDoNotReconnect: true,
    targetDeltaPreserved: true,
  },
}, null, 2));

await rig.stop();
