'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const updater = require(path.join(ROOT, 'native/desktop/electron/updater_core.js'));

function loadVisualClock(clockNowMsFn, dpr = 1) {
  const hygieneSrc = read('src/startup/02_runtime_hygiene.js');
  const vcStart = hygieneSrc.indexOf('const __xenVisualClock=');
  const vcEnd = hygieneSrc.indexOf('const __xenFocusArbitrator=', vcStart);
  assert.ok(vcStart > 0 && vcEnd > vcStart, '__xenVisualClock block must exist in 02_runtime_hygiene.js');
  const box = {
    Math,
    Number,
    Object,
    Array,
    WeakMap,
    Date,
    performance: { now: clockNowMsFn },
    window: { devicePixelRatio: dpr }
  };
  box.globalThis = box;
  vm.runInNewContext(hygieneSrc.slice(vcStart, vcEnd) + '\nglobalThis.__VC = __xenVisualClock;', box);
  return box.__VC;
}

test('Bug 1: Linux desktop decouples Live Room (512 frames / interactive) from crackle-free Wave/Forge/Melodic playback (unclamped 150ms)', () => {
  assert.equal(updater.DEFAULT_BUFFER_FRAMES, 512);
  const preset = updater.getBufferPreset(undefined);
  assert.equal(preset.frames, 512);
  assert.equal(preset.pipewire, '512/48000');
  assert.equal(preset.pulseMs, 25);

  const launcher = read('native/desktop/electron/launcher.sh');
  assert.match(launcher, /BUF_FRAMES="\$\{XEN_AUDIO_BUFFER_FRAMES:-512\}"/);
  assert.match(launcher, /1024\)\s+PW_LAT="1024\/48000";\s+PA_MS="45"/);
  assert.match(launcher, /\*\)\s+BUF_FRAMES="512";\s+PW_LAT="512\/48000";\s+PA_MS="25"/);
  assert.match(launcher, /XEN_LAUNCHER_PULSE_AUTO=1/, 'launcher.sh must tag launcher-defaulted PULSE_LATENCY_MSEC');
  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/electron/launcher.sh')]);

  const mainJs = read('native/desktop/electron/main.js');
  assert.match(mainJs, /process\.platform === 'linux' && process\.env\.XEN_LAUNCHER_PULSE_AUTO === '1'[\s\S]*?delete process\.env\.PULSE_LATENCY_MSEC;/,
    'main.js must unset launcher-defaulted PULSE_LATENCY_MSEC on Linux so libpulse does not clamp Wave Editor playback streams to 25ms');

  const liveTools = read('src/runtime/instrument/03_selection_and_recording_tools.js');
  assert.match(liveTools, /Number\(bufCfg\?\.bufferFrames\)\s*>=\s*1024\s*&&\s*Number\(bufCfg\?\.activeLatencySec\)\s*>\s*0\s*\?\s*bufCfg\.activeLatencySec\s*:\s*['"]interactive['"]/,
    'Live Room must stay interactive by default (<=512 frames) while honoring explicit >=1024 Desktop buffer presets');

  const waveUi = require('./helpers/load_section.cjs').readWaveUiMain();
  const compUi = read('src/forge/editor/07b_preview_controls_and_panels.js');
  const previewUi = read('src/app/forge/07_preview_cache_and_controls.js');
  const stemsJs = read('src/forge_and_melodic/04_render_cache_and_stems.js');

  assert.match(waveUi, /clamp\(Math\.max\(\.15,cfgSec\),\.15,\.25\)/, 'Wave Editor must request >=150ms playback buffering on Electron');
  assert.match(compUi, /isElectron\s*\?\s*new AudioContext\(\{\s*latencyHint:\s*hint\s*\}\)\s*:\s*new AudioContext\(\{\s*latencyHint:\s*["']playback["'],\s*sampleRate:\s*44100\s*\}\)/);
  assert.match(compUi, /if\s*\(\s*isElectron\s*\)\s*this\.ctx\.__xenSkipDesktopTap\s*=\s*(?:!0|true)/);
  assert.match(previewUi, /isElectron\s*\?\s*new AudioContext\(\{\s*latencyHint:\s*hint\s*\}\)\s*:\s*new AudioContext\(\{\s*latencyHint:\s*["']playback["'],\s*sampleRate:\s*44100\s*\}\)/);
  assert.match(previewUi, /if\s*\(\s*isElectron\s*\)\s*(?:this\.)?ctx\.__xenSkipDesktopTap\s*=\s*(?:!0|true)/);
  assert.match(stemsJs, /function p9e\(\)\s*\{[\s\S]*?latencyHint:\s*0?\.15[\s\S]*?cP\.__xenSkipDesktopTap\s*=\s*true/,
    'Melodic audition p9e() must use native sample rate + 150ms latencyHint and skip desktop tap on Electron');
  assert.doesNotMatch(stemsJs, /function p9e\(\)\s*\{[\s\S]*?new AudioContext\(\{\s*sampleRate:\s*44100\s*\}\)/,
    'Melodic audition p9e() must not force a 44100Hz resampler');
});

test('Bug 2: Strict monotonic version order eliminates Replace <-> Delta Updater infinite loops', () => {
  const sha = 'c'.repeat(64);
  const remote = {
    schemaVersion: 1,
    version: '0.3.2',
    buildId: '20261218.1200.r210.abcdef1',
    electronVersion: '35.7.5',
    engineAbiHash: 'abi-1',
    webAsset: { name: 'XenSonar-Update-Web.tar.gz', sha256: sha, size: 2048 },
    engineAsset: { name: 'XenSonar-Update-Linux-x86_64.tar.gz', sha256: sha, size: 4096 },
    fullAsset: { name: 'XenSonar-Full.tar.gz', sha256: sha, size: 8192 }
  };

  // Same dated order with different trailing git sha must NOT offer speculative update
  const sameOrder = updater.planDeltaUpdate(
    { version: '0.3.2', buildId: '20261218.1200.r210.9999999', electronVersion: '35.7.5', engineAbiHash: 'abi-1' },
    remote
  );
  assert.equal(sameOrder.status, 'up-to-date');
  assert.equal(sameOrder.sameOrderBlocked, true);

  // Incomparable custom build string on same semver must NOT speculatively overwrite
  const incomparable = updater.planDeltaUpdate(
    { version: '0.3.2', buildId: 'custom-local-dev', electronVersion: '35.7.5', engineAbiHash: 'abi-1' },
    remote
  );
  assert.equal(incomparable.status, 'up-to-date');
  assert.equal(incomparable.incomparableBlocked, true);

  // Numeric build IDs still order cleanly both ways
  const numUpgrade = updater.planDeltaUpdate(
    { version: '0.3.2', buildId: 'build-100', electronVersion: '35.7.5', engineAbiHash: 'abi-1' },
    { ...remote, buildId: 'build-107' }
  );
  assert.equal(numUpgrade.status, 'available');
  const numDowngrade = updater.planDeltaUpdate(
    { version: '0.3.2', buildId: 'build-107', electronVersion: '35.7.5', engineAbiHash: 'abi-1' },
    { ...remote, buildId: 'build-100' }
  );
  assert.equal(numDowngrade.status, 'up-to-date');
  assert.equal(numDowngrade.downgradeBlocked, true);

  // Portable install offer MUST NOT offer Replace when installed copy is already newer or equal
  const offerInstalledNewer = updater.evaluatePortableInstallOffer({
    portableDir: '/home/user/Downloads/XenSonar-0.3.2',
    installedAppDir: '/home/user/.local/share/XenSonar/app',
    hasInstallScript: true,
    hasExistingInstall: true,
    oldVersion: '0.3.2',
    oldBuild: '20261218.1400.r220.newsha',
    newVersion: '0.3.2',
    newBuild: '20261218.1200.r210.oldsha'
  });
  assert.equal(offerInstalledNewer.shouldOffer, false);
  assert.equal(offerInstalledNewer.reason, 'installed-is-newer');

  const offerInstalledEqual = updater.evaluatePortableInstallOffer({
    portableDir: '/home/user/Downloads/XenSonar-0.3.2',
    installedAppDir: '/home/user/.local/share/XenSonar/app',
    hasInstallScript: true,
    hasExistingInstall: true,
    oldVersion: '0.3.2',
    oldBuild: '20261218.1200.r210.same123',
    newVersion: '0.3.2',
    newBuild: '20261218.1200.r210.same123'
  });
  assert.equal(offerInstalledEqual.shouldOffer, false);
  assert.equal(offerInstalledEqual.reason, 'already-installed-same-build');

  // Portable install offer DOES offer Replace when portable folder is genuinely newer
  const offerPortableNewer = updater.evaluatePortableInstallOffer({
    portableDir: '/home/user/Downloads/XenSonar-0.3.3',
    installedAppDir: '/home/user/.local/share/XenSonar/app',
    hasInstallScript: true,
    hasExistingInstall: true,
    oldVersion: '0.3.2',
    oldBuild: '20261218.1200.r210.oldsha',
    newVersion: '0.3.3',
    newBuild: '20261219.0900.r230.newsha'
  });
  assert.equal(offerPortableNewer.shouldOffer, true);
  assert.equal(offerPortableNewer.okLabel, 'Replace');

  // Transaction stamps authoritative manifest buildId/version even when archive lacks web/build-meta.json & root is read-only
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-stamp-test-'));
  try {
    const rootDir = path.join(tmp, 'install');
    const resDir = path.join(rootDir, 'runtime', 'resources');
    const extractDir = path.join(tmp, 'extract');
    fs.mkdirSync(path.join(resDir, 'app'), { recursive: true });
    fs.writeFileSync(path.join(resDir, 'app', 'main.js'), 'v1');
    fs.mkdirSync(path.join(extractDir, 'web'), { recursive: true });
    fs.writeFileSync(path.join(extractDir, 'web', 'index.html'), '<html>v2</html>');

    updater.applyStagedUpdateTransaction({
      tier: 'web',
      extractDir,
      resDir,
      rootDir,
      canWriteRoot: false,
      version: '0.3.2',
      buildId: '20261218.1200.r210.abcdef1',
      prevVersion: '0.3.2',
      prevBuildId: '20261217.1000.r200.0000000'
    });

    const stamped = JSON.parse(fs.readFileSync(path.join(resDir, 'web', 'build-meta.json'), 'utf8'));
    assert.equal(stamped.version, '0.3.2');
    assert.equal(stamped.buildId, '20261218.1200.r210.abcdef1');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/packaging/linux/install.sh')]);
});

test('Bug 3: __XenVisualClock never runs too fast or jumps backwards across 60/75/90/120/144Hz, slow frames, 1024/2048 audio quanta, or audio stalls', () => {
  // 1. High-refresh monitors (75Hz, 90Hz, 120Hz, 144Hz) starting from 60Hz default period
  for (const hz of [60, 75, 90, 120, 144]) {
    let nowMs = 5000;
    const VC = loadVisualClock(() => nowMs, 2);
    let audioSec = 2.0;
    const blockSec = 1024 / 48000; // 21.33ms Linux Chromium audio quantum
    const ctx = {
      state: 'running',
      sampleRate: 48000,
      outputLatency: 0, // Chromium Linux frequently reports 0 while speaker timestamp lags!
      get currentTime() { return Math.floor(audioSec / blockSec) * blockSec; },
      getOutputTimestamp() { return { contextTime: Math.max(0, audioSec - 0.045), performanceTime: nowMs }; }
    };
    const st = VC.create(ctx, 2.0);
    let prev = VC.step(st, ctx, 2.0, nowMs);
    const frameMs = 1000 / hz;
    let maxDrift = 0;

    for (let i = 0; i < Math.round(hz * 5); i++) {
      // Inject occasional slow Wave Editor canvas redraw frame (~28ms) every 35 frames
      const dtMs = (i > 10 && i % 35 === 0) ? 28 : frameMs;
      nowMs += dtMs;
      audioSec += dtMs / 1000;
      const cur = VC.step(st, ctx, 2.0, nowMs);
      assert.ok(cur >= prev, `${hz}Hz playhead jumped backwards at frame ${i}: ${prev.toFixed(5)} -> ${cur.toFixed(5)}`);
      if (i > hz) {
        maxDrift = Math.max(maxDrift, Math.abs(cur - (audioSec - 2.0)));
      }
      prev = cur;
    }
    assert.ok(maxDrift < 0.045, `${hz}Hz playhead drift too large after lock: ${maxDrift.toFixed(4)}s`);
  }

  // 2. Simulated 250ms audio hardware stall: playhead slows/holds without ever snapping backwards, then recovers cleanly
  {
    let nowMs = 10000;
    const VC = loadVisualClock(() => nowMs, 1);
    let audioSec = 1.0;
    const ctx = {
      state: 'running',
      sampleRate: 48000,
      outputLatency: 0.02,
      get currentTime() { return audioSec; },
      getOutputTimestamp() { return { contextTime: Math.max(0, audioSec - 0.02), performanceTime: nowMs }; }
    };
    const st = VC.create(ctx, 1.0);
    let prev = VC.step(st, ctx, 1.0, nowMs);

    // 1s normal playback
    for (let i = 0; i < 60; i++) {
      nowMs += 16.667;
      audioSec += 0.016667;
      const cur = VC.step(st, ctx, 1.0, nowMs);
      assert.ok(cur >= prev, 'must not step backwards before stall');
      prev = cur;
    }
    // 250ms audio stall (audioSec frozen while rAF keeps ticking!)
    for (let i = 0; i < 15; i++) {
      nowMs += 16.667;
      const cur = VC.step(st, ctx, 1.0, nowMs);
      assert.ok(cur >= prev, `playhead must coast/hold during audio stall, never snap backwards (${prev} -> ${cur})`);
      prev = cur;
    }
    // Resume audio advancement for 2s -> playhead converges back tightly
    for (let i = 0; i < 120; i++) {
      nowMs += 16.667;
      audioSec += 0.016667;
      const cur = VC.step(st, ctx, 1.0, nowMs);
      assert.ok(cur >= prev, 'must not step backwards during recovery');
      prev = cur;
    }
    assert.ok(Math.abs(prev - (audioSec - 1.0)) < 0.04, `playhead must converge after stall, err=${(prev - (audioSec - 1.0)).toFixed(4)}s`);
  }
});
