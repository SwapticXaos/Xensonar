'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const updater = require(path.join(ROOT, 'native/desktop/electron/updater_core.js'));

function loadBrowserScript(relPaths, extraGlobals = {}) {
  const ctx = {
    console,
    Math,
    Number,
    String,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    JSON,
    Date,
    Promise,
    Uint8Array,
    Int32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    Error,
    TypeError,
    setTimeout,
    clearTimeout,
    ...extraGlobals,
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);
  for (const rel of relPaths) {
    vm.runInContext(read(rel), ctx, { filename: rel });
  }
  return ctx;
}

test('Delta Updater: schemaVersion validation, downgrade protection, pre-extract tar type checks & tier validation', () => {
  const sha = 'b'.repeat(64);
  const baseRemote = {
    schemaVersion: 1,
    version: '0.3.0',
    buildId: '20261218.0200.r207.d0f50d5',
    electronVersion: '35.7.5',
    engineAbiHash: 'abi-1',
    webAsset: { name: 'XenSonar-Update-Web.tar.gz', sha256: sha, size: 1024 },
    engineAsset: { name: 'XenSonar-Update-Linux-x86_64.tar.gz', sha256: sha, size: 2048 },
    fullAsset: { name: 'XenSonar-Full.tar.gz', sha256: sha, size: 4096 },
  };

  // Unsupported schemaVersion must error cleanly
  const badSchema = updater.planDeltaUpdate({ version: '0.3.0', buildId: '20261217.0100.r100.aaa' }, { ...baseRemote, schemaVersion: 2 });
  assert.equal(badSchema.status, 'error');
  assert.match(badSchema.error, /schemaVersion/i);

  // Newer local semver must NOT downgrade
  const newerSemver = updater.planDeltaUpdate(
    { version: '0.3.1', buildId: '20261218.0100.r205.aaa', electronVersion: '35.7.5', engineAbiHash: 'abi-1' },
    baseRemote
  );
  assert.equal(newerSemver.status, 'up-to-date');
  assert.equal(newerSemver.downgradeBlocked, true);

  // Newer local dated build on same semver must NOT downgrade
  const newerBuild = updater.planDeltaUpdate(
    { version: '0.3.0', buildId: '20261218.0300.r210.fff', electronVersion: '35.7.5', engineAbiHash: 'abi-1' },
    baseRemote
  );
  assert.equal(newerBuild.status, 'up-to-date');
  assert.equal(newerBuild.downgradeBlocked, true);

  // Older local dated build upgrades cleanly
  const olderBuild = updater.planDeltaUpdate(
    { version: '0.3.0', buildId: '20261217.2300.r200.eee', electronVersion: '35.7.5', engineAbiHash: 'abi-1' },
    baseRemote
  );
  assert.equal(olderBuild.status, 'available');
  assert.equal(olderBuild.tier, 'web');

  // Pre-extraction tar -tvzf rejects symlinks, hardlinks, and device nodes
  assert.equal(updater.validateTarVerboseEntries([
    'drwxr-xr-x 0/0 0 2026-12-18 02:00 web/',
    '-rw-r--r-- 0/0 100 2026-12-18 02:00 web/index.html',
  ]).ok, true);
  assert.equal(updater.validateTarVerboseEntries([
    'lrwxrwxrwx 0/0 0 2026-12-18 02:00 web/index.html -> /etc/passwd',
  ]).ok, false);
  assert.equal(updater.validateTarVerboseEntries([
    'hrw-r--r-- 0/0 0 2026-12-18 02:00 web/index.html link to /etc/passwd',
  ]).ok, false);
  assert.equal(updater.validateTarVerboseEntries([
    'crw-r--r-- 0/0 0 2026-12-18 02:00 web/index.html',
  ]).ok, false);

  // Tier file validation rejects incomplete archives before live files are touched
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-tier-val-'));
  try {
    fs.mkdirSync(path.join(tmp, 'app'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'app', 'main.js'), 'ok');
    assert.equal(updater.validateExtractedTierFiles('web', tmp).ok, false);
    assert.equal(updater.validateExtractedTierFiles('engine', tmp).ok, false);
    fs.mkdirSync(path.join(tmp, 'web'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'web', 'index.html'), '<html>ok</html>');
    assert.equal(updater.validateExtractedTierFiles('web', tmp).ok, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Delta Updater: rollback preserves backup on partial restore failure instead of destroying it', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-rb-keep-'));
  try {
    const resDir = path.join(tmp, 'res');
    const backupDir = path.join(resDir, '.backup.prev');
    const pendingMarkerPath = path.join(resDir, '.pending-update.json');
    fs.mkdirSync(path.join(backupDir, 'res', 'app'), { recursive: true });
    fs.writeFileSync(path.join(backupDir, 'res', 'app', 'main.js'), 'good-old-main');
    fs.mkdirSync(path.join(resDir, 'app'), { recursive: true });
    fs.writeFileSync(path.join(resDir, 'app', 'main.js'), 'broken-new-main');
    fs.writeFileSync(pendingMarkerPath, JSON.stringify({
      version: '0.3.1',
      prevVersion: '0.3.0',
      targets: [
        { key: 'app', kind: 'dir', targetPath: path.join(resDir, 'app'), backupRel: 'res/app', existed: true, mode: 0 }
      ]
    }));

    const rb = updater.rollbackUpdateTransaction({
      resDir,
      backupDir,
      pendingMarkerPath,
      copyDirFn: () => { throw new Error('Simulated ENOSPC during restore'); }
    });
    assert.equal(rb.rolledBack, false);
    assert.ok(rb.errors.length > 0);
    assert.equal(fs.existsSync(backupDir), true, 'backupDir must be preserved when restore fails');
    assert.equal(fs.existsSync(pendingMarkerPath), true, 'pending marker must be preserved when restore fails');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('Material Graph: incremental plan pads beyond STFT taper zone and FX roundtrip preserves endpoints & mono safety', () => {
  const ctx = loadBrowserScript([
    'src/post-oct/015d-xen-wave-spaint-layers-w01.js',
    'src/post-oct/015d-xen-wave-material-graph-w01.js',
  ]);
  const MG = ctx.__XenMaterialGraph;
  const SL = ctx.__XenSpectralLayers;

  const frames = 200, C = 2, rows = 8, hop = 512, N = 2048;
  const g = MG.createGraph({ docId: 'd1', docRevision: 1, sampleRate: 48000, a: 0, b: frames * hop, frames, C, hop, N, layFirst: 0 });
  const l1 = SL.createLayer({ id: 'ly_1', name: 'L1', colorIndex: 0, frames, C, rows });
  l1.fields.gain[0][100 * rows + 2] = 0.25;
  const rp = { engine: 'phase-warp', ipdLock: true, stn: true, formantLock: false, crossMode: 'penetrate' };
  const p0 = MG.planEvaluation(g, { layers: [l1], renderParams: rp });
  assert.equal(p0.mode, 'full');
  MG.recordResult(g, {
    cacheKey: p0.cacheKey,
    compositeKey: p0.compositeKey,
    renderParamsKey: p0.renderParamsKey,
    layers: [l1],
    channels: [new Float32Array(frames * hop), new Float32Array(frames * hop)],
    peak: 0.5,
  });

  // Paint localized stroke near center (col 100..104)
  l1.rev = 2;
  MG.markDirtySpan(g, 'ly_1', 100, 104);
  const p1 = MG.planEvaluation(g, { layers: [l1], renderParams: rp });
  assert.equal(p1.mode, 'incremental');
  assert.ok(p1.sampleRange.renderA <= p1.sampleRange.a - (N + 3 * hop), 'renderA must include STFT taper guard');
  assert.ok(p1.sampleRange.renderB >= p1.sampleRange.b + (N + 3 * hop), 'renderB must include STFT taper guard');
  assert.equal(p1.sampleRange.trimLeft, p1.sampleRange.a - p1.sampleRange.renderA);
  assert.equal(p1.sampleRange.trimRight, p1.sampleRange.renderB - p1.sampleRange.b);

  // FX roundtrip: repeated serialize/deserialize does NOT shrink rEnd-1 endpoint, and mono clip converts 'R' -> 'all'
  const nodes = [{
    id: 'fx-1',
    type: 'gain',
    enabled: true,
    params: { gainDb: 3 },
    automation: {
      gainDb: {
        interpolation: 'linear',
        points: [{ frame: 0, value: 0 }, { frame: 5000, value: 3 }, { frame: 9999, value: -2 }]
      }
    },
    targetRange: { start: 0, end: 10000 },
    channels: 'R',
    version: 1,
  }];
  const ser1 = MG.serializeFxChain(nodes, { frames: 10000, bypass: false, tailMode: 'extend' });
  assert.equal(ser1.stages[0].automation.gainDb.points[2].t, 1, 'rEnd-1 must stay t=1 across roundtrips');
  const desMono = MG.deserializeFxChain(ser1, { frames: 10000, channelCount: 1 });
  assert.equal(desMono.nodes[0].channels, 'all', 'mono target must sanitize right-only channel to all');
  assert.equal(desMono.nodes[0].automation.gainDb.points[2].frame, 9999);
  const ser2 = MG.serializeFxChain(desMono.nodes, { frames: 10000, bypass: false, tailMode: 'extend' });
  assert.equal(ser2.stages[0].automation.gainDb.points[2].t, 1, 'second roundtrip must not shrink endpoint');

  // FX signature sensitivity to tailMode & vstPlugin state
  const sigExtend = MG.computeFxChainSignature(nodes, false, 'extend');
  const sigTrim = MG.computeFxChainSignature(nodes, false, 'trim');
  assert.notEqual(sigExtend, sigTrim);
  const vstA = [{ type: 'vstPlugin', enabled: true, pluginId: 'plugA', vstStateRev: 1, params: {} }];
  const vstB = [{ type: 'vstPlugin', enabled: true, pluginId: 'plugA', vstStateRev: 2, params: {} }];
  assert.notEqual(MG.computeFxChainSignature(vstA, false), MG.computeFxChainSignature(vstB, false));
});

test('Material Store: serializes save/delete per clip, survives transient QuotaExceededError, and clears empty recipe index', async () => {
  const ctx = loadBrowserScript(['src/post-oct/015d-xen-wave-material-store-w01.js']);
  const MS = ctx.__XenMaterialStore;

  const backing = { clips: new Map(), links: new Map(), recipes: new Map() };
  let failNextPut = false;
  const slowAdapter = {
    async get(s, k) { return backing[s].get(k) ?? null; },
    async put(s, k, v) {
      if (failNextPut) {
        failNextPut = false;
        const e = new Error('Quota exceeded');
        e.name = 'QuotaExceededError';
        throw e;
      }
      if (s === 'clips') await new Promise((r) => setTimeout(r, 35));
      backing[s].set(k, v);
      return v;
    },
    async del(s, k) { backing[s].delete(k); return true; },
    async getAll(s) { return [...backing[s].values()]; },
    async clear(s) { backing[s].clear(); return true; },
  };
  const lsData = new Map();
  const fakeLs = {
    getItem: (k) => lsData.has(k) ? lsData.get(k) : null,
    setItem: (k, v) => lsData.set(k, String(v)),
    removeItem: (k) => lsData.delete(k),
  };

  const store = MS.createStore({ adapter: slowAdapter, localStorage: fakeLs });

  // 1. Concurrent slow saveClipDraft + immediate deleteClipDraft must end deleted (no resurrection!)
  const pSave = store.saveClipDraft({ clipKey: 'clip-race', recipeJson: '{"v":1}', layerCount: 1 });
  const pDel = store.deleteClipDraft('clip-race');
  await Promise.all([pSave, pDel]);
  assert.equal(await store.loadClipDraft('clip-race'), null);
  assert.equal(store.hasClipDraftSync('clip-race'), false);

  // 2. Transient QuotaExceededError must NOT permanently switch adapter to RAM-only
  failNextPut = true;
  const failed = await store.saveClipDraft({ clipKey: 'clip-q', recipeJson: '{"big":1}', layerCount: 1 });
  assert.equal(failed, null);
  const recovered = await store.saveClipDraft({ clipKey: 'clip-ok', recipeJson: '{"ok":1}', layerCount: 1 });
  assert.ok(recovered);
  assert.ok(backing.clips.has('clip-ok'), 'store must continue persisting to primary adapter after transient quota error');

  // 3. listRecipes() clears stale localStorage index when adapter has 0 recipes
  await store.saveRecipe({ id: 'rec-ghost', name: 'Ghost', recipeJson: '{}' });
  assert.equal(store.listRecipesSync().length, 1);
  backing.recipes.clear();
  const listed = await store.listRecipes();
  assert.equal(listed.length, 0);
  assert.equal(store.listRecipesSync().length, 0);
});

test('Lumatone SysEx split(): strips interleaved real-time bytes and preserves notes after truncated SysEx', () => {
  const ctx = loadBrowserScript(['src/post-oct/037-xen-hardware-keyboard.js'], {
    navigator: {},
    localStorage: { getItem: () => null, setItem: () => {} },
    document: { addEventListener: () => {}, removeEventListener: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  });
  const HW = vm.runInContext('__XenHwKeyboard', ctx);
  const port = { rs: 0 };

  // Real-time clock 0xF8 interleaved inside Lumatone SysEx must not corrupt the SysEx frame
  const withRt = [0xF0, 0x00, 0x21, 0x50, 0x00, 0xF8, 0x21, 0x01, 0x00, 0x00, 0x01, 0xF7];
  const msgs1 = JSON.parse(JSON.stringify(HW.split(withRt, port)));
  assert.deepEqual(msgs1[0], [0xF8]);
  assert.deepEqual(msgs1[1], [0xF0, 0x00, 0x21, 0x50, 0x00, 0x21, 0x01, 0x00, 0x00, 0x01, 0xF7]);

  // Truncated SysEx interrupted by Note On (0x90 60 100) must NOT swallow the Note On
  const truncated = [0xF0, 0x00, 0x21, 0x50, 0x90, 0x3C, 0x64];
  const msgs2 = JSON.parse(JSON.stringify(HW.split(truncated, port)));
  assert.deepEqual(msgs2[0], [0xF0]);
  assert.deepEqual(msgs2[1], [0x90, 0x3C, 0x64]);

  // lumaReadBoard polarity check allows inverted CC polarity bit (0x10..0x13)
  assert.match(read('src/post-oct/037-xen-hardware-keyboard.js'), /types\.keys\.some\(v=>\(v&0x0F\)>3\)/);
});

test('Desktop Audio, Bridge, Launcher & Installer hardening contracts', () => {
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');
  const nativeHostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  const bridgeJs = read('native/desktop/Resources/desktop_bridge.js');
  const launcherSh = read('native/desktop/electron/launcher.sh');
  const installSh = read('native/desktop/packaging/linux/install.sh');
  const mainJs = read('native/desktop/electron/main.js');
  const workflow = read('.github/workflows/desktop.yml');

  // Deferred audio init reconnects graph and allows retry on failure; live rack doesn't fan out to sidechain
  assert.match(audioCpp, /if \(deviceManager\.getCurrentAudioDevice\(\) == nullptr\)/);
  assert.match(audioCpp, /deviceManager\.addAudioCallback \(&player\);[\s\S]*?rebuildConnections\(\);/);
  assert.match(audioCpp, /const int mainCh = juce::jmin \(2, b\);/);

  // ARM64-safe seqlock fences + idle timer shutdown
  assert.match(nativeHostCpp, /std::atomic_thread_fence \(std::memory_order_release\);/);
  assert.match(nativeHostCpp, /std::atomic_thread_fence \(std::memory_order_acquire\);/);
  assert.match(nativeHostCpp, /stopTimer\(\);/);

  // desktop_bridge.js checks actual runtime marker (never nonexistent __xenDesktopShell)
  assert.doesNotMatch(bridgeJs, /__xenDesktopShell/);
  assert.match(bridgeJs, /window\.__xenDesktopRuntime === 'electron'/);

  // Launcher & installer env hygiene + pre-Electron rollback + transactional runtime swap
  assert.match(launcherSh, /XEN_ENGINE_BIN="\$\{XEN_ENGINE_BIN_OVERRIDE:-\$\{ENGINE_BIN\}\}"/);
  assert.match(launcherSh, /try_shell_rollback_pending_update/);
  assert.match(installSh, /env -u XEN_ENGINE_BIN/);
  assert.match(installSh, /OLD_RT="\$\{APP_DIR\}\/runtime\.old\.\$\$"/);

  // main.js race-free relaunch & pre-extract tar -tvzf validation
  assert.match(mainJs, /releaseSingleInstanceLock/);
  assert.match(mainJs, /'-tvzf'/);
  assert.match(mainJs, /validateTarVerboseEntries/);

  // desktop.yml release targetCommitish sync & fixed ENGINE_ABI_HASH
  assert.match(workflow, /gh release edit "\$TAG" --target "\$GITHUB_SHA"/);
  assert.match(workflow, /! -path 'native\/graph\/tests\/\*'/);
});
