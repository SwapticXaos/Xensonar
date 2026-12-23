'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('tools/build.py delegates to canonical tools/build.cjs without duplicating build logic', () => {
  const buildPy = read('tools/build.py');
  assert.match(buildPy, /tools["']?\s*[/,]\s*["']?build\.cjs|tools\/build\.cjs/);
  assert.match(buildPy, /subprocess\.run/);
  assert.doesNotMatch(buildPy, /source-manifest\.json/);
  assert.doesNotMatch(buildPy, /minify\.cjs/);
  assert.doesNotMatch(buildPy, /ts_module\.cjs/);
});

test('active CI workflows, runners, and build_flavours test invoke tools/build.cjs directly', () => {
  const targets = [
    '.github/workflows/build-check.yml',
    '.github/workflows/deploy-pages.yml',
    'tools/run_tests.sh',
    'tools/run_e2e.sh',
    'tests/build_flavours.cjs',
  ];
  for (const rel of targets) {
    const src = read(rel);
    assert.match(src, /tools\/build\.cjs/, `${rel} should invoke tools/build.cjs`);
    assert.doesNotMatch(src, /tools\/build\.py/, `${rel} should not invoke tools/build.py`);
  }

  execFileSync('bash', ['-n', path.join(ROOT, 'tools/run_tests.sh')]);
  execFileSync('bash', ['-n', path.join(ROOT, 'tools/run_e2e.sh')]);
});

test('node tools/build.cjs --check and python3 tools/build.py --check return identical OK output', () => {
  const cjsOut = execFileSync(process.execPath, [path.join(ROOT, 'tools/build.cjs'), '--check'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim();
  const pyOut = execFileSync('python3', [path.join(ROOT, 'tools/build.py'), '--check'], {
    cwd: ROOT,
    encoding: 'utf8',
  }).trim();
  assert.match(cjsOut, /^OK \d+ bytes sha256 [0-9a-f]{64}$/);
  assert.equal(pyOut, cjsOut);
});

test('GREEN_NODE_TESTS.txt has zero missing files, zero duplicates, and registers Phase 1 hygiene tests', () => {
  const entries = read('tests/GREEN_NODE_TESTS.txt')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const seen = new Set();
  const duplicates = [];
  const missing = [];
  for (const entry of entries) {
    if (seen.has(entry)) duplicates.push(entry);
    seen.add(entry);
    if (!fs.existsSync(path.join(ROOT, 'tests', entry))) missing.push(entry);
  }

  assert.deepEqual(missing, [], `missing test files: ${missing.join(', ')}`);
  assert.deepEqual(duplicates, [], `duplicate test entries: ${duplicates.join(', ')}`);
  assert.ok(seen.has('architecture_checks_and_balances.test.cjs'));
  assert.ok(seen.has('build_and_test_hygiene_p1.test.cjs'));
});
