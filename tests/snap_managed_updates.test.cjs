'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const extractFunction = require('./helpers/extract_function.cjs');

const source = fs.readFileSync(path.join(__dirname, '../native/desktop/electron/main.js'), 'utf8');

test('a Snap install delegates updates and skips the portable installer', async () => {
  const functions = ['checkDeltaUpdate', 'applyDeltaUpdate', 'maybeOfferLinuxInstall', 'tryRollbackPendingUpdate'];
  const snapMode = source.match(/^const (?:IS_SNAP|SNAP_UPDATE_NOTE) = .+;$/gm).join('\n');
  const implementation = [
    snapMode,
    ...functions.map(name => (source.includes(`async function ${name}(`) ? 'async ' : '') + extractFunction(source, name)),
    '({ checkDeltaUpdate, applyDeltaUpdate, maybeOfferLinuxInstall, tryRollbackPendingUpdate })'
  ].join('\n');
  // No network, updater or filesystem ports. Any fallthrough into those paths fails.
  const runtime = vm.runInNewContext(implementation, {
    process: { env: { SNAP: '/snap/xensonar/1', SNAP_NAME: 'xensonar' }, platform: 'linux' }
  });
  const result = await runtime.checkDeltaUpdate();
  assert.equal(result.status, 'unavailable');
  assert.equal(result.canAutoApply, false);
  assert.match(result.note, /Ubuntu App Center/);
  assert.equal((await runtime.applyDeltaUpdate()).ok, false);
  await runtime.maybeOfferLinuxInstall();
  assert.equal(runtime.tryRollbackPendingUpdate('test'), false);
});
