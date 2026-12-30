'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const vault = require(path.join(ROOT, 'native/desktop/electron/library_vault.js'));

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-vault-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('resolveRealHomeDir prefers SNAP_REAL_HOME over confined HOME', () => {
  assert.equal(
    vault.resolveRealHomeDir({ SNAP_REAL_HOME: '/home/stefan', HOME: '/home/stefan/snap/xensonar/6' }),
    '/home/stefan'
  );
  assert.equal(
    vault.resolveRealHomeDir({ HOME: '/home/stefan' }),
    '/home/stefan'
  );
  assert.equal(
    vault.resolveLibraryDir({ env: { SNAP_REAL_HOME: '/home/stefan', HOME: '/home/stefan/snap/xensonar/6' } }),
    path.join('/home/stefan', 'XenSonar')
  );
  assert.equal(
    vault.resolveLibraryDir({ prefs: { libraryDir: '/mnt/audio/XenLib' }, env: { HOME: '/home/stefan' } }),
    path.resolve('/mnt/audio/XenLib')
  );
  assert.equal(
    vault.resolveLibraryDir({ prefs: { libraryDir: '/mnt/audio/XenLib' }, env: { XENSONAR_LIBRARY_DIR: '/tmp/override-xen' } }),
    path.resolve('/tmp/override-xen')
  );
});

test('CATEGORY_FOLDERS mirrors every non-internal category from __XenPackageSelection41', () => {
  const selSrc = fs.readFileSync(path.join(ROOT, 'src/package_station/02_export_selection.js'), 'utf8');
  const sel = vm.runInNewContext(`${selSrc}\n__XenPackageSelection41;`);
  for (const group of sel.groups) {
    for (const [id] of group.items) {
      assert.ok(
        Object.hasOwn(vault.CATEGORY_FOLDERS, id),
        `CATEGORY_FOLDERS must explicitly map category "${id}" (group "${group.id}")`
      );
      if (group.id === 'internal') {
        assert.equal(vault.CATEGORY_FOLDERS[id], null, `internal category "${id}" must map to null`);
      } else {
        assert.equal(typeof vault.CATEGORY_FOLDERS[id], 'string', `user category "${id}" must map to a folder path`);
        assert.ok(vault.CATEGORY_FOLDERS[id].length > 0);
      }
    }
  }
});

test('sanitizeSegment, extensionForMime, buildEntryRelPath, and isInsideDir guard paths safely', () => {
  assert.equal(vault.sanitizeSegment('../../evil:name*?.wav'), 'evil_name_.wav');
  assert.equal(vault.sanitizeSegment('My Microtonal Loop #1'), 'My_Microtonal_Loop_#1');
  assert.equal(vault.sanitizeSegment('   ///   ', 'Fallback'), 'Fallback');
  assert.equal(vault.extensionForMime('audio/flac; charset=binary', 'foo.bin'), 'flac');
  assert.equal(vault.extensionForMime('audio/x-wav', ''), 'wav');
  assert.equal(vault.extensionForMime('', 'song.ogg'), 'ogg');

  const p1 = vault.buildEntryRelPath({ category: 'samples', name: 'Kick', itemKey: 'db:s:1', ext: 'wav' });
  const p2 = vault.buildEntryRelPath({ category: 'samples', name: 'Kick', itemKey: 'db:s:2', ext: 'wav' });
  assert.match(p1, /^Audio-Material\/Samples\/Kick__[0-9a-f]{8}\.wav$/);
  assert.notEqual(p1, p2, 'different itemKeys never collide');
  assert.equal(vault.buildEntryRelPath({ category: 'recovery', name: 'Old', itemKey: 'k', ext: 'json' }), null);

  const root = path.resolve('/tmp/xen-root');
  assert.equal(vault.isInsideDir(root, path.join(root, 'Projects/a.json')), true);
  assert.equal(vault.isInsideDir(root, root), false);
  assert.equal(vault.isInsideDir(root, path.join(root, '../escape.json')), false);
});

test('ensureLibraryLayout creates expected folders and preserves edited README.txt', () => {
  withTempDir(dir => {
    const libDir = path.join(dir, 'XenSonar');
    vault.ensureLibraryLayout(libDir);
    for (const folder of vault.TOP_LEVEL_FOLDERS) {
      assert.ok(fs.statSync(path.join(libDir, folder)).isDirectory(), `${folder} created`);
    }
    const readme = path.join(libDir, 'README.txt');
    assert.ok(fs.existsSync(readme));
    fs.writeFileSync(readme, 'custom user note', 'utf8');
    vault.ensureLibraryLayout(libDir);
    assert.equal(fs.readFileSync(readme, 'utf8'), 'custom user note');
  });
});

test('writeVaultItem supports incremental no-op, rename cleanup, and streaming WAV writes', () => {
  withTempDir(dir => {
    const libDir = path.join(dir, 'XenSonar');
    const manifestPath = path.join(dir, 'data', 'library-sync-manifest.json');
    vault.ensureLibraryLayout(libDir);
    const manifest = vault.emptyManifest(libDir);

    // Initial write
    const item = { itemKey: 'db:mat:1', category: 'materials', name: 'Loop A', ext: 'wav', fingerprint: 'fp1', managed: true, owner: 'material' };
    const w1 = vault.writeVaultItem({ libraryDir: libDir, manifest, item, payload: Buffer.from('RIFF1234') });
    assert.equal(w1.written, true);
    assert.equal(w1.skipped, false);
    assert.ok(fs.existsSync(path.join(libDir, w1.relPath)));

    // Unchanged fingerprint -> skipped
    const w2 = vault.writeVaultItem({ libraryDir: libDir, manifest, item, payload: Buffer.from('RIFF1234') });
    assert.equal(w2.written, false);
    assert.equal(w2.skipped, true);

    // Renamed -> writes new file and removes old file
    const renamed = { ...item, name: 'Loop B', fingerprint: 'fp2' };
    const w3 = vault.writeVaultItem({ libraryDir: libDir, manifest, item: renamed, payload: Buffer.from('RIFF99999') });
    assert.equal(w3.written, true);
    assert.notEqual(w3.relPath, w1.relPath);
    assert.equal(fs.existsSync(path.join(libDir, w1.relPath)), false);
    assert.ok(fs.existsSync(path.join(libDir, w3.relPath)));

    // Streaming WAV write
    const recItem = { itemKey: 'db:rec:1', category: 'materials', name: 'Master Take', ext: 'wav', fingerprint: 'rfp1', managed: true, owner: 'recording' };
    const beg = vault.beginStreamItem({ libraryDir: libDir, item: recItem });
    assert.equal(beg.ok, true);
    vault.appendStreamChunk({ streamId: beg.streamId, chunk: Buffer.from('RIFF') });
    vault.appendStreamChunk({ streamId: beg.streamId, chunk: Buffer.from('WAVEfmt ') });
    const com = vault.commitStreamItem({ streamId: beg.streamId, manifest });
    assert.equal(com.ok, true);
    assert.equal(fs.readFileSync(path.join(libDir, com.relPath), 'utf8'), 'RIFFWAVEfmt ');

    // Persist and reload manifest
    vault.saveManifest(manifestPath, manifest);
    const reloaded = vault.loadManifest(manifestPath, libDir);
    assert.equal(Object.keys(reloaded.items).length, 2);
  });
});

test('detectExternalChanges protects against missing/moved root and detects deleted managed files only', () => {
  withTempDir(dir => {
    const libDir = path.join(dir, 'XenSonar');
    vault.ensureLibraryLayout(libDir);
    const manifest = vault.emptyManifest(libDir);

    const managedItem = { itemKey: 'db:s:1', category: 'samples', name: 'Snare', ext: 'wav', fingerprint: 's1', managed: true, owner: 'sample' };
    const unmanagedItem = { itemKey: 'db:mt:1', category: 'multitrack', name: 'Song 1', ext: 'json', fingerprint: 'm1', managed: false, owner: null };
    const w1 = vault.writeVaultItem({ libraryDir: libDir, manifest, item: managedItem, payload: Buffer.from('SNARE') });
    const w2 = vault.writeVaultItem({ libraryDir: libDir, manifest, item: unmanagedItem, payload: '{"bpm":120}' });

    // Drop an untracked user file in Samples
    const userFile = path.join(libDir, 'Audio-Material/Samples/my_extra_field_recording.wav');
    fs.writeFileSync(userFile, 'KEEP ME');

    // Delete both tracked files externally
    fs.unlinkSync(path.join(libDir, w1.relPath));
    fs.unlinkSync(path.join(libDir, w2.relPath));

    const diff = vault.detectExternalChanges({ libraryDir: libDir, manifest });
    assert.equal(diff.rootMissing, false);
    assert.deepEqual(diff.externallyDeleted, ['db:s:1']);
    assert.deepEqual(diff.needRestore, ['db:mt:1']);
    assert.equal(diff.externalAudioFiles, 1);

    // removeVaultItems removes tracked keys only, never untracked files
    const rm = vault.removeVaultItems({ libraryDir: libDir, manifest, itemKeys: ['db:s:1'] });
    assert.deepEqual(rm.removed, ['db:s:1']);
    assert.ok(fs.existsSync(userFile));

    // Moving or deleting the entire root folder must NOT report external deletions
    fs.rmSync(libDir, { recursive: true, force: true });
    const missing = vault.detectExternalChanges({ libraryDir: libDir, manifest });
    assert.equal(missing.rootMissing, true);
    assert.deepEqual(missing.externallyDeleted, []);
    assert.deepEqual(missing.needRestore, []);

    // Different root path also returns rootMissing=true safety guard
    const otherDir = path.join(dir, 'OtherXen');
    vault.ensureLibraryLayout(otherDir);
    const moved = vault.detectExternalChanges({ libraryDir: otherDir, manifest });
    assert.equal(moved.rootMissing, true);
    assert.deepEqual(moved.externallyDeleted, []);
  });
});

test('resetManifestForFolderSwitch clears stale tracked items on folder change so reboot never deletes IndexedDB assets', () => {
  withTempDir((dir) => {
    const dirA = path.join(dir, 'VaultA');
    const dirB = path.join(dir, 'VaultB');
    const manifestPath = path.join(dir, 'library-manifest.json');
    vault.ensureLibraryLayout(dirA);
    vault.ensureLibraryLayout(dirB);

    const manifestA = vault.loadManifest(manifestPath, dirA);
    const item1 = { itemKey: 'db:s:1', category: 'samples', name: 'Kick', ext: 'wav', fingerprint: 'fp1', managed: true, owner: { db: 'x', store: 's', key: '1' } };
    const item2 = { itemKey: 'db:s:2', category: 'samples', name: 'Snare', ext: 'wav', fingerprint: 'fp2', managed: true, owner: { db: 'x', store: 's', key: '2' } };
    vault.writeVaultItem({ libraryDir: dirA, manifest: manifestA, item: item1, payload: Buffer.from('KICK') });
    vault.writeVaultItem({ libraryDir: dirA, manifest: manifestA, item: item2, payload: Buffer.from('SNARE') });
    vault.saveManifest(manifestPath, manifestA);

    // Same-folder reselection preserves tracked items
    const same = vault.resetManifestForFolderSwitch({ currentDir: dirA, nextDir: dirA, manifestPath, manifest: manifestA });
    assert.equal(same, manifestA);
    assert.equal(Object.keys(same.items).length, 2);

    // Switching to dirB resets manifest root and clears stale items
    const switched = vault.resetManifestForFolderSwitch({ currentDir: dirA, nextDir: dirB, manifestPath, manifest: manifestA });
    assert.notEqual(switched, manifestA);
    assert.equal(switched.libraryDir, path.resolve(dirB));
    assert.deepEqual(Object.keys(switched.items), []);

    // All existing items now need mirroring into dirB (none skipped as stale)
    for (const item of [item1, item2]) {
      assert.equal(switched.items[item.itemKey], undefined);
      vault.writeVaultItem({ libraryDir: dirB, manifest: switched, item, payload: Buffer.from(item.name) });
    }
    vault.saveManifest(manifestPath, switched);

    // Reloading after restart sees dirB with zero spurious external deletions
    const reloaded = vault.loadManifest(manifestPath, dirB);
    const bootPlan = vault.detectExternalChanges({ libraryDir: dirB, manifest: reloaded });
    assert.equal(bootPlan.rootMissing, false);
    assert.deepEqual(bootPlan.externallyDeleted, []);
    assert.deepEqual(bootPlan.needRestore, []);

    // No orphan .tmp files left behind
    const filesInDir = fs.readdirSync(dir);
    assert.equal(filesInDir.some((f) => f.endsWith('.tmp')), false);
  });
});

test('Desktop Library Vault is wired across main, preload, bridge, workflow, Auge, and Native menu without breaking browser cold boot', () => {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/electron/main.js'), 'utf8');
  const preloadSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/electron/preload.js'), 'utf8');
  const bridgeSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/desktop_bridge.js'), 'utf8');
  const ymlSrc = fs.readFileSync(path.join(ROOT, '.github/workflows/desktop.yml'), 'utf8');
  const eyeSrc = require('./helpers/load_section.cjs').readTimingAndAdmission();
  const menuSrc = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/05b_recipe_zip_and_export_runtime.js'), 'utf8');

  for (const rpc of ['xenLibraryInfo', 'xenLibraryOpen', 'xenLibraryChooseDir', 'xenLibraryPlanSync', 'xenLibraryWriteItem', 'xenLibraryWriteChunk', 'xenLibraryRemoveItems', 'xenLibraryCommitSync']) {
    assert.match(mainSrc, new RegExp(`'${rpc}'`), `main.js handles ${rpc}`);
    assert.match(preloadSrc, new RegExp(`'${rpc}'`), `preload.js whitelists ${rpc}`);
  }
  assert.match(mainSrc, /persistent-storage/);
  assert.match(bridgeSrc, /library:\s*Object\.freeze\(/);
  assert.match(ymlSrc, /library_vault\.js/);
  assert.match(eyeSrc, /data-xen-eye-open-folder/);
  assert.match(eyeSrc, /data-xen-eye-sync-folder/);
  assert.match(eyeSrc, /data-xen-eye-desktop-file/);
  assert.match(menuSrc, /data-xen-desktop-library/);

  // Verify browser cold boot leaves __XenDesktopLibrarySync completely inert
  const syncSrc = fs.readFileSync(path.join(ROOT, 'src/package_station/03_desktop_library_sync.js'), 'utf8');
  const ctx = { globalThis: {} };
  ctx.globalThis = ctx;
  vm.runInNewContext(syncSrc, ctx);
  assert.equal(ctx.__XenDesktopLibrarySync.available, false);
  assert.equal(ctx.__XenDesktopLibrarySync.snapshot(), null);
  assert.equal(ctx.__XenDesktopLibrarySync.relPathForRow({ source: 'database', db: 'x', store: 'y', key: '1' }), null);
});
