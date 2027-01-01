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

test('write-baseline records improvements and keeps the existing baseline on regression', (t) => {
  const fs = require('node:fs');
  const os = require('node:os');
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-type-baseline-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  function write(rel, data) {
    const file = path.join(fixture, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, data);
  }

  const tool = 'tools/typecheck_app.cjs';
  const baseline = 'tools/app_types/baseline.json';
  const app = 'src/main.js';
  const execute = (...args) => spawnSync(process.execPath, [path.join(fixture, tool), ...args], { encoding: 'utf8' });
  const readBaseline = () => fs.readFileSync(path.join(fixture, baseline), 'utf8');
  write(tool, fs.readFileSync(path.join(root, tool)));
  write('source-manifest.json', JSON.stringify({ sources: [{ id: 'js-010-main-bundle', files: [app] }] }));
  write('src/ts/xen.d.ts', '');
  write('tools/app_types/globals.d.ts', '');
  fs.mkdirSync(path.join(fixture, 'tools/slim'));
  fs.symlinkSync(path.join(root, 'tools/slim/node_modules'), path.join(fixture, 'tools/slim/node_modules'), 'junction');
  const bridge = execute('--write-bridge');
  assert.equal(bridge.status, 0, bridge.stderr);

  write(app, 'const value = 42; value.trim();');
  write(baseline, '{"src/main.js": 2}\n');
  const improvement = execute('--write-baseline');
  assert.equal(improvement.status, 0, improvement.stdout + improvement.stderr);
  assert.deepEqual(JSON.parse(readBaseline()), { [app]: 1 });

  const previous = readBaseline();
  write(app, 'const value = 42; value.trim(); value.toUpperCase();');
  const regression = execute('--write-baseline');
  assert.equal(regression.status, 1, regression.stdout + regression.stderr);
  assert.match(regression.stdout, /2 findings, allowed 1/);
  assert.equal(readBaseline(), previous);

  write(app, 'missingName();');
  const hardError = execute('--write-baseline');
  assert.equal(hardError.status, 1, hardError.stdout + hardError.stderr);
  assert.match(hardError.stdout, /TS2304/);
  assert.equal(readBaseline(), previous);
});
