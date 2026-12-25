#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
const path = 'src/features/xensonar/room3/useRoom3LegacyTopologyAudioFrameRuntime.ts';
const s = fs.readFileSync(path, 'utf8');
assert.match(s, /if \(!myzelEnabled \|\| myzelTopologyMode !== "installation"\) \{\s*update\(false\);\s*return;\s*\}/s,
  'inactive C07 must park once and return before owning RAF');
assert.match(s, /raf = requestAnimationFrame\(tick\);\s*return \(\) => cancelAnimationFrame\(raf\);/s,
  'active installation mode must own exactly the cancellable RAF lifecycle');
const deps = s.match(/\}, \[([\s\S]*?)\]\);\s*\}/)?.[1] ?? '';
assert(!deps.includes('getInterpreterMyzelBaseHz,'), 'unstable interpreter accessor must not be an effect dependency');
assert(!deps.includes('getLiveMasterBus,'), 'unstable live-master accessor must not be an effect dependency');
assert(!deps.includes('policies.isInstallationResidentBallCouplingActive'), 'unstable policy accessor must not restart C07 effect');
assert.match(s, /getInterpreterMyzelBaseHzRef\.current = getInterpreterMyzelBaseHz/);
assert.match(s, /getLiveMasterBusRef\.current = getLiveMasterBus/);
assert.match(s, /couplingPolicyRef\.current = policies\.isInstallationResidentBallCouplingActive/);
console.log('[room3-legacy-topology-clock-sleep] PASS');
