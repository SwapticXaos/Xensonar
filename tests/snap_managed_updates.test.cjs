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

test('getDesktopEdition distinguishes snap, deb, portable, and desktop builds', () => {
  const fnSource = extractFunction(source, 'getDesktopEdition');
  const runEdition = ({ env = {}, platform = 'linux', rootDir = '/home/user/XenSonar', writable = true }) => {
    const isSnap = Boolean(env.SNAP && env.SNAP_NAME);
    return Object.assign({}, vm.runInNewContext(`${fnSource}; getDesktopEdition()`, {
      IS_SNAP: isSnap,
      process: { env, platform },
      resolveInstallRootDir: () => rootDir,
      canWriteDirectory: () => writable
    }));
  };

  assert.deepEqual(
    runEdition({ env: { SNAP: '/snap/xensonar/6', SNAP_NAME: 'xensonar', SNAP_REVISION: '6', SNAP_CHANNEL: 'latest/edge' } }),
    { kind: 'snap', label: 'Ubuntu Snap', shortLabel: 'Snap', revision: '6', channel: 'latest/edge', managedUpdates: true }
  );
  assert.deepEqual(
    runEdition({ rootDir: '/opt/xensonar', writable: false }),
    { kind: 'deb', label: 'Desktop (.deb)', shortLabel: 'Desktop (.deb)', managedUpdates: false }
  );
  assert.deepEqual(
    runEdition({ rootDir: '/usr/lib/xensonar', writable: false }),
    { kind: 'deb', label: 'Desktop (.deb)', shortLabel: 'Desktop (.deb)', managedUpdates: false }
  );
  assert.deepEqual(
    runEdition({ rootDir: '/home/user/Apps/XenSonar', writable: true }),
    { kind: 'portable', label: 'Desktop (Portable)', shortLabel: 'Desktop', managedUpdates: false }
  );
  assert.deepEqual(
    runEdition({ platform: 'win32' }),
    { kind: 'desktop', label: 'Desktop App', shortLabel: 'Desktop', managedUpdates: false }
  );
});

test('Snap and Desktop icons are distinct valid PNGs and Native menu renders edition indicators', () => {
  const crypto = require('node:crypto');
  const snapIcon = fs.readFileSync(path.join(__dirname, '../snap/gui/icon.png'));
  const desktopIcon = fs.readFileSync(path.join(__dirname, '../native/desktop/Resources/icon.png'));
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(snapIcon.subarray(0, 8).equals(pngSig), 'snap/gui/icon.png is a PNG');
  assert.ok(desktopIcon.subarray(0, 8).equals(pngSig), 'native/desktop/Resources/icon.png is a PNG');
  assert.notEqual(
    crypto.createHash('sha256').update(snapIcon).digest('hex'),
    crypto.createHash('sha256').update(desktopIcon).digest('hex'),
    'Snap and Desktop icons must be visually distinct files'
  );

  const stageDeb = fs.readFileSync(path.join(__dirname, '../native/desktop/packaging/snap/stage-deb.sh'), 'utf8');
  assert.match(stageDeb, /snap\/gui\/icon\.png/);

  const menuSrc = fs.readFileSync(path.join(__dirname, '../src/runtime/instrument/05b_recipe_zip_and_export_runtime.js'), 'utf8');
  assert.match(menuSrc, /data-xen-desktop-edition/);
  assert.match(menuSrc, /data-xen-snap-updates/);
  assert.match(menuSrc, /edition\.shortLabel/);
});

