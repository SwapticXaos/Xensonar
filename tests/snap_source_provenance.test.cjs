const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const script = path.resolve('native/desktop/packaging/snap/verify-desktop-source.sh');
const head = '9eb8f75e6f210276ae2180fbc5e87768a770230c';
const merge = '42bc9d19816fa39065367b77a20d720446a56b44';

test('Snap desktop provenance checks push and PR merge revisions', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-snap-source-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'gh'), '#!/bin/sh\nprintf "%s\\n" "$MOCK_COMMIT"\n', { mode: 0o755 });
  function run(event, revision, version, parents = [head, head]) {
    return spawnSync('bash', [script, event, revision, version], {
      encoding: 'utf8', env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_REPOSITORY: 'example/repo', MOCK_COMMIT: JSON.stringify({ sha: merge, parents: parents.map(sha => ({ sha })) }) }
    });
  }
  assert.equal(run('push', head, '0.3.0+build.r1.9eb8f75').stdout.trim(), head);
  assert.notEqual(run('push', head, '0.3.0+build.r1.42bc9d1').status, 0);
  assert.equal(run('pull_request', head, '0.3.0+build.r1.42bc9d1').stdout.trim(), merge);
  assert.notEqual(run('pull_request', head, '0.3.0+build.r1.42bc9d1', [head, 'f'.repeat(40)]).status, 0);
  assert.notEqual(run('pull_request', head, '0.3.0+build.r1.42bc9d1', [head]).status, 0);
  assert.notEqual(run('schedule', head, '0.3.0+build.r1.9eb8f75').status, 0);
});
