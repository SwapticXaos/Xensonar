// Run with Node 24. Optional argument points at a separate checkout of the runtime.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { resolveWaveStarterExecutionEligibility } = require('./contracts/waveStarterExecutionEligibility.ts');

const root = process.argv[2] || resolve(__dirname, '../..');
const source = readFileSync(resolve(root, 'src/audio/07_governor_and_drums.js'), 'utf8');
const matches = source.match(/^function PCe\(e\) \{[\s\S]*?^\}/gm);
assert.equal(matches?.length, 1, 'Expected one standalone PCe executor gate');
const runtime = Function('"use strict"; return ' + matches[0])();

let count = 0;
for (let mask = 0; mask < 64; mask++)
for (const waveGradientAmount of [0, 0.0001, 0.000101])
for (const swellBlend of [0, 0.02, 0.02001])
for (const c11CorePlanReason of [undefined, '', 'fixture'])
for (const overtoneMode of ['direct', 'arp', 'hybrid']) {
  const input = Object.freeze({
    heldLong: Boolean(mask & 1),
    forceSustainExtend: Boolean(mask & 2),
    bodyExciterExpected: Boolean(mask & 4),
    activeWaveAux: Boolean(mask & 8),
    overtonesEnabled: Boolean(mask & 16),
    c11CorePlanReady: Boolean(mask & 32),
    waveGradientAmount, swellBlend, c11CorePlanReason, overtoneMode,
  });
  assert.deepStrictEqual(resolveWaveStarterExecutionEligibility(input), runtime(input), JSON.stringify(input));
  count++;
}
assert.equal(count, 5184);
console.log('Wave Starter eligibility parity passed for', count, 'cases');
