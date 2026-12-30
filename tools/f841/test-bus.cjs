'use strict';
// Node 24. Optional argument points to a separate XenSonar checkout.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { stripTypeScriptTypes } = require('node:module');

const root = process.argv[2] || resolve(__dirname, '../..');
const source = readFileSync(resolve(root, 'src/runtime/01_instrument_state.js'), 'utf8');
const block = source.match(/^\s*(Qz\s*=\s*\[[\s\S]*?^function UY\([^)]*\)\s*\{[\s\S]*?^\})/m);
assert.ok(block, 'Live master bus symbols moved. Review the extraction against the runtime.');
const actual = Function('const ' + block[1] + '\nreturn {Qz, WY, QY, qY, UY};')();

async function test() {
  const ts = readFileSync(resolve(__dirname, 'contracts/liveMasterBusContract.ts'), 'utf8');
  const contract = await import('data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(ts)));
  assert.deepEqual(actual.Qz, contract.LIVE_MASTER_BUS_ROLES);
  assert.deepEqual(actual.WY, contract.LIVE_MASTER_ROLE_FILTER_CONFIGS);
  assert.deepEqual(actual.QY, contract.LIVE_MASTER_EFFECT_OUTPUT_ROLES);
  for (const role of actual.Qz) {
    assert.equal(actual.qY(role), contract.isNoDrumRecordingRole(role), role);
  }
  for (const effect of Object.keys(actual.QY)) {
    assert.equal(actual.UY(effect), contract.resolveLiveMasterEffectOutputRole(effect), effect);
  }
  console.log('Live master bus parity passed: 3 tables, 4 roles, 6 effect routes');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
