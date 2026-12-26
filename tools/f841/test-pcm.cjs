// Run with Node 24. Optional argument points at a separate runtime checkout.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const ref = require('./contracts/residentPcmBankBudget.ts');
const root = process.argv[2] || resolve(__dirname, '../..');
const source = readFileSync(resolve(root, 'src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js'), 'utf8');
const blocks = source.match(/^const Xj = [\s\S]*?^function Yj\(e\) \{[\s\S]*?^\}/gm);
assert.equal(blocks?.length, 1, 'Review PCM allocator extraction after runtime changes');
const live = Function('"use strict";\n' + blocks[0] + '\nreturn {read: RS, reserve: Yj}')();
const limit = 32 * 1024 * 1024;
let used = 0, checks = 0;
function check() {
  const expected = {bytes: used, limit};
  assert.deepEqual(live.read(), expected);
  assert.deepEqual(ref.readResidentPcmBankBudget(), expected);
  checks++;
}
function reserve(cost, allowed) {
  const a = live.reserve(cost), b = ref.reserveResidentPcmBank(cost);
  if (!allowed) {
    assert.equal(a, null);
    assert.equal(b, null);
    check();
    return;
  }
  used += cost;
  check();
  let active = true;
  return () => {
    a.release();
    b.release();
    if (active) used -= cost;
    active = false;
    check();
  };
}
check();
for (const bad of [0, -1, 1.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1, limit + 1])
  reserve(bad, false);
for (const size of [1, 4096, 524288, limit - 1]) {
  const first = reserve(size, true);
  reserve(limit - size + 1, false);
  const second = reserve(limit - size, true);
  reserve(1, false);
  first();
  const replacement = reserve(size, true);
  first(); // A stale release must not free a new reservation.
  reserve(1, false);
  second();
  second();
  replacement();
}
const full = reserve(limit, true);
full();
full();
assert.equal(used, 0);
console.log('PCM budget parity passed for', checks, 'states');
