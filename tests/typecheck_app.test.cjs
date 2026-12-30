'use strict';
// TS-APP-01: the whole app is type-checked as one program. A call into a TypeScript module that does not fit fails here,
// not first in the browser. Details and rules: tools/typecheck_app.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');

test('whole app: no error at the seam to TypeScript, no unknown name, no new finding', () => {
  const run = spawnSync(process.execPath, [path.join(root, 'tools/typecheck_app.cjs')], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout.slice(-4000) + run.stderr);
  const calls = Number(/(\d+) calls into TypeScript/.exec(run.stdout)?.[1]);
  assert.ok(calls > 1000, 'the check really sees the calls: ' + run.stdout);
});
