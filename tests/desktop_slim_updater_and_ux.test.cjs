'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const updater = require(path.join(ROOT, 'native/desktop/electron/updater_core.js'));

test('Linux update lock interoperates with flock, retains its inode and releases on process death', { skip: process.platform !== 'linux' }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-flock-'));
  const lock = path.join(tmp, '.update.lock');
  const modulePath = require.resolve(path.join(ROOT, 'native/desktop/electron/updater_core.js'));
  const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 10000 });
  const child = (body) => ['-e', `const u=require(${JSON.stringify(modulePath)}); const lock=process.argv[1]; ${body}`, lock];
  let fd = -1;
  try {
    fs.writeFileSync(lock, '');
    const inode = fs.statSync(lock).ino;
    fd = updater.acquireUpdateLock(lock);
    assert.ok(fd >= 0, 'fresh but unlocked installer lock must not block an update');
    assert.equal(run('flock', ['-n', '-E', '75', lock, 'true']).status, 75, 'installer cannot enter while updater holds lock');
    assert.equal(run(process.execPath, child('process.exit(u.acquireUpdateLock(lock) === -1 ? 0 : 1)')).status, 0, 'second updater is excluded');
    updater.releaseUpdateLock(fd); fd = -1;
    assert.equal(fs.statSync(lock).ino, inode, 'lock inode must never be replaced');
    const held = run('flock', ['-n', lock, process.execPath, ...child('process.exit(u.acquireUpdateLock(lock) === -1 ? 0 : 1)')]);
    assert.equal(held.status, 0, 'updater cannot enter while installer holds lock');
    const crashed = run(process.execPath, child('if (u.acquireUpdateLock(lock) < 0) process.exit(1); process.kill(process.pid, "SIGKILL")'));
    assert.equal(crashed.signal, 'SIGKILL');
    fd = updater.acquireUpdateLock(lock);
    assert.ok(fd >= 0, 'kernel releases lock after crash without timeout');
    updater.releaseUpdateLock(fd); fd = -1;
    assert.equal(fs.statSync(lock).ino, inode);
  } finally {
    if (fd >= 0) updater.releaseUpdateLock(fd);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('delta selection jumps directly to the target release without intermediate builds', () => {
  const sha256 = 'a'.repeat(64);
  const local = {version:'0.3.0',buildId:'build-100',electronVersion:'35',engineAbiHash:'engine-A'};
  const remote = {version:'0.3.0',buildId:'build-107',electronVersion:'35',engineAbiHash:'engine-A',
    webAsset:{name:'web.tar.gz',sha256},engineAsset:{name:'engine.tar.gz',sha256},fullAsset:{name:'full.tar.gz',sha256}};
  assert.equal(updater.planDeltaUpdate(local, remote).tier, 'web');
  assert.equal(updater.planDeltaUpdate(local, {...remote, engineAbiHash:'engine-B'}).tier, 'engine');
  assert.equal(updater.planDeltaUpdate(local, {...remote, electronVersion:'36'}).tier, 'full');
  assert.equal(updater.planDeltaUpdate({...local, buildId:'build-107'}, remote).status, 'up-to-date');
});

test('updater_core: direct CDN manifest URLs, direct asset URLs, allowlist & 24h passive check throttle', () => {
  const urls = updater.resolveManifestUrls();
  assert.equal(urls.directManifestUrl, 'https://github.com/SwapticXaos/Xensonar/releases/latest/download/update-manifest.json');
  assert.equal(urls.releaseApiUrl, 'https://api.github.com/repos/SwapticXaos/Xensonar/releases/latest');
  assert.ok(updater.isAllowedUpdateUrl(urls.directManifestUrl));
  assert.ok(updater.isAllowedUpdateUrl(urls.releaseApiUrl));

  const webUrl = updater.buildDirectAssetUrl('SwapticXaos/Xensonar', 'XenSonar-Update-Web.tar.gz');
  assert.equal(webUrl, 'https://github.com/SwapticXaos/Xensonar/releases/latest/download/XenSonar-Update-Web.tar.gz');
  assert.equal(updater.buildDirectAssetUrl('SwapticXaos/Xensonar', '../evil.tar.gz'), '');
  assert.equal(updater.buildDirectAssetUrl('SwapticXaos/Xensonar', 'a/b.tar.gz'), '');
  assert.equal(updater.isAllowedUpdateUrl('http://github.com/SwapticXaos/Xensonar/releases/latest'), false);
  assert.equal(updater.isAllowedUpdateUrl('https://evil.example.com/update.tar.gz'), false);

  const now = 1_700_000_000_000;
  assert.equal(updater.shouldRunBackgroundCheck(0, now), true);
  assert.equal(updater.shouldRunBackgroundCheck(now - 3600_000, now), false);
  assert.equal(updater.shouldRunBackgroundCheck(now - updater.DEFAULT_UPDATE_CHECK_INTERVAL_MS, now), true);
});

test('updater_core: transactional web delta swap, mid-swap automatic rollback, failed-boot rollback & healthy-boot commit', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-tx-test-'));
  try {
    const rootDir = path.join(tmpRoot, 'install');
    const resDir = path.join(rootDir, 'runtime', 'resources');
    const extractDir = path.join(tmpRoot, 'extract');
    fs.mkdirSync(path.join(resDir, 'app'), { recursive: true });
    fs.mkdirSync(path.join(resDir, 'engine'), { recursive: true });
    fs.writeFileSync(path.join(resDir, 'app', 'main.js'), 'old-main');
    fs.writeFileSync(path.join(resDir, 'engine', 'XenSonar-Engine'), 'old-engine');
    fs.writeFileSync(path.join(rootDir, 'XenSonar'), '#!/bin/sh\necho old\n');
    fs.writeFileSync(path.join(rootDir, 'xensonar.png'), 'old-png');
    fs.writeFileSync(path.join(rootDir, 'VERSION.txt'), 'VERSION=0.3.0\nBUILD_ID=old-build\n');
    fs.writeFileSync(path.join(rootDir, 'version.txt'), '0.3.0\n');
    fs.writeFileSync(path.join(rootDir, 'build.txt'), 'old-build\n');

    // Stage a web delta payload (including updated xensonar.png + web/ + app/ + XenSonar + VERSION.txt)
    fs.mkdirSync(path.join(extractDir, 'web'), { recursive: true });
    fs.mkdirSync(path.join(extractDir, 'app'), { recursive: true });
    fs.writeFileSync(path.join(extractDir, 'web', 'index.html'), '<html>new-web</html>');
    fs.writeFileSync(path.join(extractDir, 'web', 'build-meta.json'), '{"version":"0.3.1","buildId":"new-build"}');
    fs.writeFileSync(path.join(extractDir, 'app', 'main.js'), 'new-main');
    fs.writeFileSync(path.join(extractDir, 'XenSonar'), '#!/bin/sh\necho new\n');
    fs.writeFileSync(path.join(extractDir, 'xensonar.png'), 'new-png');
    fs.writeFileSync(path.join(extractDir, 'VERSION.txt'), 'VERSION=0.3.1\nBUILD_ID=new-build\n');

    // 1. Mid-swap failure must automatically roll back every modified file AND remove newly created web/
    let calls = 0;
    assert.throws(() => {
      updater.applyStagedUpdateTransaction({
        tier: 'web',
        extractDir,
        resDir,
        rootDir,
        version: '0.3.1',
        buildId: 'new-build',
        prevVersion: '0.3.0',
        prevBuildId: 'old-build',
        copyFileFn: (src, dst, mode) => {
          calls++;
          if (calls === 2) throw new Error('Simulated disk full mid-swap');
          fs.copyFileSync(src, dst);
          if (mode) fs.chmodSync(dst, mode);
        }
      });
    }, /Simulated disk full mid-swap/);

    assert.equal(fs.readFileSync(path.join(resDir, 'app', 'main.js'), 'utf8'), 'old-main');
    assert.equal(fs.readFileSync(path.join(rootDir, 'XenSonar'), 'utf8'), '#!/bin/sh\necho old\n');
    assert.equal(fs.readFileSync(path.join(rootDir, 'xensonar.png'), 'utf8'), 'old-png');
    assert.equal(fs.existsSync(path.join(resDir, 'web')), false, 'Newly introduced web/ removed on rollback');
    assert.equal(fs.existsSync(path.join(resDir, '.pending-update.json')), false);
    assert.equal(fs.existsSync(path.join(resDir, '.backup.prev')), false);

    // 2. Successful swap writes backup + pending marker and swaps every target including xensonar.png
    const tx = updater.applyStagedUpdateTransaction({
      tier: 'web',
      extractDir,
      resDir,
      rootDir,
      version: '0.3.1',
      buildId: 'new-build',
      prevVersion: '0.3.0',
      prevBuildId: 'old-build'
    });
    assert.equal(tx.ok, true);
    assert.equal(fs.readFileSync(path.join(resDir, 'web', 'index.html'), 'utf8'), '<html>new-web</html>');
    assert.equal(fs.readFileSync(path.join(resDir, 'app', 'main.js'), 'utf8'), 'new-main');
    assert.equal(fs.readFileSync(path.join(rootDir, 'xensonar.png'), 'utf8'), 'new-png');
    assert.equal(fs.readFileSync(path.join(rootDir, 'version.txt'), 'utf8').trim(), '0.3.1');
    assert.equal(fs.existsSync(path.join(resDir, '.pending-update.json')), true);
    assert.equal(fs.existsSync(path.join(resDir, '.backup.prev')), true);

    // 3. Simulated failed boot triggers rollbackUpdateTransaction cleanly back to 0.3.0
    const rb = updater.rollbackUpdateTransaction({ resDir, rootDir });
    assert.equal(rb.rolledBack, true);
    assert.equal(rb.prevVersion, '0.3.0');
    assert.equal(fs.readFileSync(path.join(resDir, 'app', 'main.js'), 'utf8'), 'old-main');
    assert.equal(fs.readFileSync(path.join(rootDir, 'version.txt'), 'utf8').trim(), '0.3.0');
    assert.equal(fs.existsSync(path.join(resDir, 'web')), false);

    // 4. Re-apply and commit healthy boot -> removes .backup.prev & .pending-update.json and returns upgraded info
    updater.applyStagedUpdateTransaction({
      tier: 'web',
      extractDir,
      resDir,
      rootDir,
      version: '0.3.1',
      buildId: 'new-build',
      prevVersion: '0.3.0',
      prevBuildId: 'old-build'
    });
    const commit = updater.commitHealthyBootUpdate({ resDir });
    assert.equal(commit.upgraded, true);
    assert.equal(commit.version, '0.3.1');
    assert.equal(commit.tier, 'web');
    assert.equal(fs.existsSync(path.join(resDir, '.pending-update.json')), false);
    assert.equal(fs.existsSync(path.join(resDir, '.backup.prev')), false);
    assert.equal(updater.commitHealthyBootUpdate({ resDir }).upgraded, false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('crackle-free audio & cross-platform driver harmony contracts across C++, Electron, Bridge & Wave Editor', () => {
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');
  const webStreamCpp = read('native/desktop/Source/WebStreamProcessor.cpp');
  const electronMain = read('native/desktop/electron/main.js');
  const bridgeJs = read('native/desktop/Resources/desktop_bridge.js');
  const waveUiJs = require('./helpers/load_section.cjs').readWaveUiMain();

  // Cross-platform deferred audio device opening in --engine-only (not Linux-only)
  assert.match(mainCpp, /const bool deferAudioDevice = engineOnly && ! isSelftest;/);
  assert.match(mainCpp, /setWebVersionOverride/);
  assert.match(mainCpp, /coord->lifetimeToken\(\)/);

  // Standby guards prevent ALSA/JACK re-probing or uninitialized device setup clicks
  assert.match(audioCpp, /if \(inStandby\)[\s\S]*?else\s*\{\s*t->scanForDevices\(\);/);
  assert.match(audioCpp, /else\s*\{\s*silenceInputMonitor\(\);\s*if \(isAudioDeviceStandby\(\)\) return describeBackends\(\);/);

  // WebStreamProcessor overrun recovery applies smooth fade-in ramp (zero click)
  assert.match(webStreamCpp, /if \(fill > target \* 3\)[^\n]*\n\s*\{[\s\S]*?s\.fadeIn = \(int\) \(deviceRate \* 0\.01\);/);

  // Electron passes --audio-buffer-size, prevents macOS App Nap, awaits engine exit, uses direct CDN & transactional rollback
  assert.match(electronMain, /app\.commandLine\.appendSwitch\('audio-buffer-size', String\(activeBufferFrames\)\)/);
  assert.match(electronMain, /powerSaveBlocker\.start\('prevent-app-suspension'\)/);
  assert.match(electronMain, /function stopEngineAndWait\(/);
  assert.match(electronMain, /resolveManifestUrls\(GITHUB_REPO\)/);
  assert.match(electronMain, /applyStagedUpdateTransaction\(/);
  assert.match(electronMain, /tryRollbackPendingUpdate\(/);
  assert.match(electronMain, /commitHealthyBootUpdate\(/);

  // Strictly ordered /__xen_pcm delivery & Wave Editor honoring configured buffer size
  assert.match(bridgeJs, /const MAX_PCM_IN_FLIGHT = 1;/);
  assert.match(bridgeJs, /onAvailable: fn => on\('updateAvailable', fn\)/);
  assert.match(bridgeJs, /onApplied: fn => on\('updateApplied', fn\)/);
  assert.match(waveUiJs, /const\s+wasCold\s*=\s*!this\.audioContext\s*\|\|\s*this\.audioContext\.state\s*!==\s*['"]running['"];\s*if\s*\(\s*!this\.ensureAudioContext\(\)\s*\)\s*throw\s+new\s+Error\(\s*['"]AudioContext unavailable['"]\s*\);\s*await\s+this\.audioContext\.resume\(\);/);
});

test('Linux beginner installer, launcher preflight/fallback, README, Windows Inno Setup & desktop.yml contracts', () => {
  const installSh = read('native/desktop/packaging/linux/install.sh');
  const launcherSh = read('native/desktop/electron/launcher.sh');
  const readmeTxt = read('native/desktop/packaging/linux/README.txt');
  const iss = read('native/desktop/packaging/windows/xensonar.iss');
  const workflow = read('.github/workflows/desktop.yml');
  const timingUi = require('./helpers/load_section.cjs').readTimingAndAdmission();

  // Shell syntax checks
  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/packaging/linux/install.sh')]);
  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/electron/launcher.sh')]);

  // Multi-DE cascade + self-healing GPU fallback + missing library preflight
  assert.match(installSh, /kdialog/);
  assert.match(installSh, /yad/);
  assert.match(installSh, /notify-send/);
  assert.match(installSh, /uninstall\.sh/);
  assert.match(launcherSh, /ldd "\$\{bin_check\}"/);
  assert.match(launcherSh, /XEN_DISABLE_GPU=1/);

  // No stale WebKitGTK claim in Linux download copy or README; explains slim delta updates
  assert.doesNotMatch(readmeTxt, /WebKitGTK 4\.1/);
  assert.match(readmeTxt, /1\.5–15 MB/);
  assert.match(readmeTxt, /uninstall\.sh/);
  assert.doesNotMatch(timingUi, /Needs WebKitGTK 4\.1/);
  assert.match(timingUi, /data-xen-update-progressbar/);
  assert.match(timingUi, /data-xen-update-dot/);

  // Windows per-user install default + desktop.yml clickable Install XenSonar.desktop & complete .deb deps
  assert.match(iss, /PrivilegesRequired=lowest/);
  assert.match(workflow, /Install XenSonar\.desktop/);
  assert.match(workflow, /libatk-bridge2\.0-0/);
  assert.match(workflow, /libcups2/);
  assert.match(workflow, /appVersion:process\.argv\[1\]/);

  // Isolated fake-HOME install.sh + uninstall.sh end-to-end smoke test
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-install-smoke-'));
  try {
    const pkgDir = path.join(tmp, 'pkg');
    const fakeHome = path.join(tmp, 'home');
    fs.mkdirSync(path.join(pkgDir, 'runtime', 'resources', 'app'), { recursive: true });
    fs.mkdirSync(path.join(fakeHome, '.config', 'XenSonar'), { recursive: true });
    fs.writeFileSync(path.join(fakeHome, '.config', 'XenSonar', 'user-settings.json'), '{"keep":true}');
    fs.copyFileSync(path.join(ROOT, 'native/desktop/packaging/linux/install.sh'), path.join(pkgDir, 'install.sh'));
    fs.chmodSync(path.join(pkgDir, 'install.sh'), 0o755);
    fs.writeFileSync(path.join(pkgDir, 'XenSonar'), '#!/usr/bin/env bash\nexit 0\n');
    fs.chmodSync(path.join(pkgDir, 'XenSonar'), 0o755);
    fs.writeFileSync(path.join(pkgDir, 'xensonar.png'), 'PNGDATA');
    fs.writeFileSync(path.join(pkgDir, 'VERSION.txt'), 'VERSION=0.3.0\nBUILD_ID=smoke.1\n');
    fs.writeFileSync(path.join(pkgDir, 'runtime', 'resources', 'app', 'main.js'), 'ok');

    const env = Object.assign({}, process.env, {
      HOME: fakeHome,
      XDG_DATA_HOME: path.join(fakeHome, '.local', 'share'),
      XDG_CONFIG_HOME: path.join(fakeHome, '.config'),
      DISPLAY: '',
      WAYLAND_DISPLAY: ''
    });
    execFileSync('bash', [path.join(pkgDir, 'install.sh'), '--yes', '--no-launch'], { env });

    const appDir = path.join(fakeHome, '.local', 'share', 'XenSonar', 'app');
    assert.equal(fs.existsSync(path.join(appDir, 'XenSonar')), true);
    assert.equal(fs.existsSync(path.join(appDir, 'uninstall.sh')), true);
    assert.equal(fs.existsSync(path.join(fakeHome, '.local', 'share', 'applications', 'xensonar.desktop')), true);
    assert.equal(fs.existsSync(path.join(fakeHome, '.local', 'share', 'icons', 'hicolor', '512x512', 'apps', 'xensonar.png')), true);
    assert.equal(fs.existsSync(path.join(fakeHome, '.local', 'bin', 'xensonar')), true);

    // Run uninstall.sh and verify app is removed while user settings are preserved
    execFileSync('bash', [path.join(appDir, 'uninstall.sh')], { env });
    assert.equal(fs.existsSync(appDir), false);
    assert.equal(fs.existsSync(path.join(fakeHome, '.local', 'share', 'applications', 'xensonar.desktop')), false);
    assert.equal(fs.existsSync(path.join(fakeHome, '.local', 'bin', 'xensonar')), false);
    assert.equal(fs.readFileSync(path.join(fakeHome, '.config', 'XenSonar', 'user-settings.json'), 'utf8'), '{"keep":true}');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
