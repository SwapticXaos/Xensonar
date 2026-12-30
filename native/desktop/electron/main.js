'use strict';

const { app, BrowserWindow, ipcMain, dialog, clipboard, shell, screen, powerSaveBlocker, session, nativeImage } = require('electron');
const { spawn, execFile } = require('child_process');
const fs = require('fs');
const https = require('https');
const os = require('os');
const path = require('path');
const {
  GITHUB_REPO,
  DEFAULT_BUFFER_FRAMES,
  MAX_MANIFEST_BYTES,
  normalizeBufferFrames,
  getBufferPreset,
  buildWebAudioState,
  isAllowedUpdateUrl,
  sha256Buffer,
  parseVersionTxt,
  compareVersionOrder,
  planDeltaUpdate,
  resolveManifestUrls,
  buildDirectAssetUrl,
  shouldRunBackgroundCheck,
  validateArchiveEntries,
  validateTarVerboseEntries,
  verifyExtractedTreeConfinement,
  validateExtractedTierFiles,
  evaluatePortableInstallOffer,
  writeFileAtomic,
  defaultCopyDirAtomic,
  defaultCopyFileAtomic,
  applyStagedUpdateTransaction,
  rollbackUpdateTransaction,
  commitHealthyBootUpdate,
  formatBytesShort,
  acquireUpdateLock,
  releaseUpdateLock
} = require('./updater_core.js');
const libraryVault = require('./library_vault.js');

const IS_SELFTEST = Boolean(process.env.XEN_DESKTOP_SELFTEST);
const IS_SNAP = Boolean(process.env.SNAP && process.env.SNAP_NAME);
const SNAP_UPDATE_NOTE = 'This edition is updated by Ubuntu App Center or snap refresh.';
const LOG_PATH = process.env.XEN_DESKTOP_LOG || '';

function xenLog(msg) {
  const line = `[xensonar-chromium] ${new Date().toISOString()} ${msg}`;
  if (IS_SELFTEST) console.error(line);
  if (LOG_PATH) {
    try { fs.appendFileSync(LOG_PATH, line + '\n'); } catch (_) {}
  }
}

// Pro-Audio Chromium flags: never throttle timers, requestAnimationFrame, or audio worklets
// when a native VST3/LV2 plugin editor window sits on top of XenSonar, and allow instant Web Audio autoplay.
app.setName('XenSonar');
if (process.platform === 'linux') {
  const desktopEntryName = IS_SNAP
    ? `${process.env.SNAP_NAME || 'xensonar'}_xensonar.desktop`
    : 'xensonar.desktop';
  const wmClass = IS_SNAP ? 'XenSonar-Snap' : 'XenSonar';
  if (!process.env.CHROME_DESKTOP) process.env.CHROME_DESKTOP = desktopEntryName;
  if (typeof app.setDesktopName === 'function') app.setDesktopName(desktopEntryName);
  app.commandLine.appendSwitch('class', wmClass);
}
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('enable-webgl');
if (IS_SELFTEST || process.env.XEN_DISABLE_GPU === '1') {
  app.commandLine.appendSwitch('disable-gpu');
  app.commandLine.appendSwitch('disable-dev-shm-usage');
} else if (process.platform === 'linux') {
  // Native Linux GPU rasterization, zero-copy canvas texture upload, and automatic Wayland/X11 selection
  // (eliminates XWayland compositor copy latency & software 2D raster stalls on Linux desktops).
  if (IS_SNAP) app.commandLine.appendSwitch('ozone-platform', 'x11');
  else app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
  app.commandLine.appendSwitch('enable-gpu-rasterization');
  app.commandLine.appendSwitch('enable-zero-copy');
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  app.commandLine.appendSwitch('enable-features', 'CanvasOopRasterization,WaylandWindowDecorations');
}

const configDir = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'XenSonar');
const dataDir = path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'XenSonar');
const installedAppDir = path.join(dataDir, 'app');
const boundsPath = path.join(configDir, 'window-bounds.json');
const settingsPath = path.join(configDir, 'shell-prefs.json');
const audioBufferFile = path.join(configDir, 'audio-buffer-frames.txt');
const integrationDeclineFile = path.join(configDir, 'integration.txt');

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_) {
    return fallback;
  }
}

function writeJsonSafe(filePath, obj) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(obj, null, 2));
  } catch (_) {}
}

function readSavedBufferFrames() {
  try {
    const raw = fs.readFileSync(audioBufferFile, 'utf8').trim();
    if (raw) return normalizeBufferFrames(Number(raw));
  } catch (_) {}
  const prefs = readJsonSafe(settingsPath, {});
  if (prefs && prefs.webAudioBufferFrames) return normalizeBufferFrames(prefs.webAudioBufferFrames);
  return DEFAULT_BUFFER_FRAMES;
}

function saveBufferFrames(frames) {
  const norm = normalizeBufferFrames(frames);
  try {
    fs.mkdirSync(configDir, { recursive: true });
    const tmp = `${audioBufferFile}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmp, `${norm}\n`);
      fs.renameSync(tmp, audioBufferFile);
    } catch (err) {
      try { fs.unlinkSync(tmp); } catch (_) {}
      throw err;
    }
  } catch (_) {}
  const prefs = readJsonSafe(settingsPath, {});
  prefs.webAudioBufferFrames = norm;
  writeJsonSafe(settingsPath, prefs);
  return norm;
}

const updateLockPath = path.join(dataDir, '.update.lock');
const activeBufferFrames = process.env.XEN_AUDIO_BUFFER_FRAMES
  ? normalizeBufferFrames(Number(process.env.XEN_AUDIO_BUFFER_FRAMES))
  : readSavedBufferFrames();
let savedBufferFrames = readSavedBufferFrames();
// On Linux, PIPEWIRE_LATENCY sets the PipeWire quantum (default 512/48000 = 10.7 ms)
// for crisp Live Room response, while unsetting launcher-defaulted PULSE_LATENCY_MSEC
// prevents libpulse from forcing PA_STREAM_ADJUST_LATENCY (25 ms) onto EVERY stream.
// Otherwise Wave Editor's latencyHint: 0.15 playback stream (2048-4096 frame packets)
// collides with libpulse's 25 ms tlength and crackles on every buffer boundary.
// Explicit user-provided PULSE_LATENCY_MSEC env overrides remain respected.
if (process.platform === 'linux' && process.env.XEN_LAUNCHER_PULSE_AUTO === '1') {
  delete process.env.PULSE_LATENCY_MSEC;
}
if (process.platform !== 'linux') {
  app.commandLine.appendSwitch('audio-buffer-size', String(activeBufferFrames));
}

function currentWebAudioState() {
  return buildWebAudioState(activeBufferFrames, savedBufferFrames);
}

function resolveInstallRootDir() {
  if (process.env.XEN_PORTABLE_DIR && fs.existsSync(process.env.XEN_PORTABLE_DIR)) {
    return path.resolve(process.env.XEN_PORTABLE_DIR);
  }
  if (process.resourcesPath) {
    const rtParent = path.dirname(path.dirname(process.resourcesPath));
    if (fs.existsSync(path.join(rtParent, 'XenSonar')) || fs.existsSync(path.join(rtParent, 'VERSION.txt'))) {
      return rtParent;
    }
  }
  return path.resolve(__dirname);
}

function resolveRuntimeResourcesDir() {
  if (process.resourcesPath && fs.existsSync(process.resourcesPath)) return path.resolve(process.resourcesPath);
  if (process.env.XEN_RUNTIME_DIR) return path.join(path.resolve(process.env.XEN_RUNTIME_DIR), 'resources');
  return path.resolve(__dirname, '..');
}

function readInstallDirBuildMeta(rootDir, resDir) {
  const meta = {
    version: '',
    buildId: '',
    electronVersion: '',
    engineAbiHash: ''
  };
  const mergeIfNewerOrEmpty = (cand) => {
    if (!cand || typeof cand !== 'object') return;
    const candVer = String(cand.version || cand.appVersion || '').trim();
    const candBuild = String(cand.buildId || '').trim();
    if (cand.electronVersion && !meta.electronVersion) meta.electronVersion = String(cand.electronVersion).trim();
    if (cand.engineAbiHash && !meta.engineAbiHash) meta.engineAbiHash = String(cand.engineAbiHash).trim();
    if (!candVer && !candBuild) return;
    if (!meta.buildId && !meta.version) {
      if (candVer) meta.version = candVer;
      if (candBuild) meta.buildId = candBuild;
      if (cand.electronVersion) meta.electronVersion = String(cand.electronVersion).trim();
      if (cand.engineAbiHash) meta.engineAbiHash = String(cand.engineAbiHash).trim();
      return;
    }
    const order = compareVersionOrder(
      { version: meta.version, buildId: meta.buildId },
      { version: candVer || meta.version, buildId: candBuild || meta.buildId }
    );
    // Only replace with a candidate that is strictly newer (or fills in a missing buildId on the same version).
    const fillsMissingBuild = !meta.buildId && candBuild && (!candVer || !meta.version || candVer === meta.version);
    if ((order !== null && order < 0) || fillsMissingBuild) {
      if (candVer) meta.version = candVer;
      if (candBuild) meta.buildId = candBuild;
      if (cand.electronVersion) meta.electronVersion = String(cand.electronVersion).trim();
      if (cand.engineAbiHash) meta.engineAbiHash = String(cand.engineAbiHash).trim();
    }
  };

  if (rootDir) {
    const versionTxtPath = path.join(rootDir, 'VERSION.txt');
    if (fs.existsSync(versionTxtPath)) {
      try {
        mergeIfNewerOrEmpty(parseVersionTxt(fs.readFileSync(versionTxtPath, 'utf8')));
      } catch (_) {}
    }
    const plainVer = (() => { try { return fs.readFileSync(path.join(rootDir, 'version.txt'), 'utf8').trim(); } catch (_) { return ''; } })();
    const plainBuild = (() => { try { return fs.readFileSync(path.join(rootDir, 'build.txt'), 'utf8').trim(); } catch (_) { return ''; } })();
    if (plainVer || plainBuild) mergeIfNewerOrEmpty({ version: plainVer, buildId: plainBuild });
  }
  if (resDir) {
    const appMeta = readJsonSafe(path.join(resDir, 'app', 'build-meta.json'), null);
    if (appMeta) mergeIfNewerOrEmpty(appMeta);
    const webIndex = path.join(resDir, 'web', 'index.html');
    const webMeta = fs.existsSync(webIndex) ? readJsonSafe(path.join(resDir, 'web', 'build-meta.json'), null) : null;
    if (webMeta) mergeIfNewerOrEmpty(webMeta);
  }
  return meta;
}

function readLocalBuildMeta() {
  const rootDir = resolveInstallRootDir();
  const resDir = resolveRuntimeResourcesDir();
  const meta = readInstallDirBuildMeta(rootDir, resDir);
  if (!meta.version && engineInfo && engineInfo.version) {
    meta.version = String(engineInfo.version);
  }
  if (!meta.electronVersion && process.versions && process.versions.electron) {
    meta.electronVersion = String(process.versions.electron);
  }
  return meta;
}

function canWriteDirectory(dirPath) {
  try {
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch (_) {
    return false;
  }
}

let relaunchInProgress = false;

async function relaunchXenSonar(extraEnv) {
  if (relaunchInProgress) return;
  relaunchInProgress = true;
  quitting = true;
  try {
    await stopEngineAndWait(4000);
  } catch (_) {
    stopEngine();
  }
  try {
    if (typeof app.releaseSingleInstanceLock === 'function') {
      app.releaseSingleInstanceLock();
    }
  } catch (_) {}
  const preset = getBufferPreset(savedBufferFrames);
  const nextEnv = Object.assign({}, process.env, {
    XEN_AUDIO_BUFFER_FRAMES: String(preset.frames),
    PIPEWIRE_LATENCY: preset.pipewire
  });
  if (process.env.XEN_LAUNCHER_PULSE_AUTO === '1' || !process.env.PULSE_LATENCY_MSEC) {
    delete nextEnv.PULSE_LATENCY_MSEC;
    nextEnv.XEN_LAUNCHER_PULSE_AUTO = '1';
  }
  // Never propagate stale portable engine override or prior rollback guard into a normal relaunch
  delete nextEnv.XEN_ENGINE_BIN;
  delete nextEnv.XEN_UPDATE_ROLLBACK_ATTEMPTED;
  if (extraEnv && typeof extraEnv === 'object') {
    Object.assign(nextEnv, extraEnv);
  }
  const launcherBin = resolveExisting([
    process.env.XEN_LAUNCHER_BIN,
    path.join(resolveInstallRootDir(), 'XenSonar')
  ]);
  if (process.platform === 'linux' && launcherBin && fs.existsSync(launcherBin)) {
    try {
      // Wait for our PID to exit before exec'ing launcherBin so Chromium's SingletonLock
      // and JUCE's single-instance/port locks are guaranteed released before startup.
      const waitScript = 'p="$1"; bin="$2"; i=0; while [ "$i" -lt 100 ] && kill -0 "$p" 2>/dev/null; do sleep 0.05; i=$((i+1)); done; exec "$bin"';
      const child = spawn('/bin/sh', ['-c', waitScript, '--', String(process.pid), launcherBin], {
        detached: true,
        stdio: 'ignore',
        env: nextEnv
      });
      child.unref();
      app.exit(0);
      return;
    } catch (_) {}
  }
  // Electron's app.relaunch() does not accept an `env` option; apply env overrides to process.env first.
  Object.assign(process.env, nextEnv);
  if (!extraEnv || !extraEnv.XEN_UPDATE_ROLLBACK_ATTEMPTED) {
    delete process.env.XEN_UPDATE_ROLLBACK_ATTEMPTED;
  }
  app.relaunch();
  app.exit(0);
}

function httpsGetBuffer(rawUrl, opts = {}) {
  const maxBytes = opts.maxBytes || MAX_MANIFEST_BYTES;
  const maxRedirects = opts.maxRedirects || 5;
  const onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;
  const headers = Object.assign({
    'User-Agent': `XenSonar-Desktop/${(engineInfo && engineInfo.version) || '0.2'}`,
    Accept: opts.accept || 'application/octet-stream'
  }, opts.headers || {});

  return new Promise((resolve, reject) => {
    let settled = false;
    const doneResolve = (val) => { if (!settled) { settled = true; resolve(val); } };
    const doneReject = (err) => { if (!settled) { settled = true; reject(err); } };

    const attempt = (targetUrl, depth) => {
      if (!isAllowedUpdateUrl(targetUrl)) {
        doneReject(new Error(`Blocked disallowed update URL: ${targetUrl}`));
        return;
      }
      const req = https.get(targetUrl, { headers, timeout: 25000 }, (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          if (depth >= maxRedirects) {
            doneReject(new Error('Too many redirects while fetching update.'));
            return;
          }
          let nextUrl;
          try {
            nextUrl = new URL(res.headers.location, targetUrl).toString();
          } catch (_) {
            doneReject(new Error('Invalid redirect URL from update server.'));
            return;
          }
          attempt(nextUrl, depth + 1);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          doneReject(new Error(`Update server returned HTTP ${status}.`));
          return;
        }
        const total = Number(res.headers['content-length']) || 0;
        if (total > maxBytes) {
          res.destroy();
          doneReject(new Error(`Update file exceeds maximum allowed size (${formatBytesShort(maxBytes)}).`));
          return;
        }
        const chunks = [];
        let received = 0;
        res.on('data', (chunk) => {
          if (settled) return;
          received += chunk.length;
          if (received > maxBytes) {
            res.destroy();
            doneReject(new Error(`Update download exceeded size limit (${formatBytesShort(maxBytes)}).`));
            return;
          }
          chunks.push(chunk);
          if (onProgress) onProgress(received, total);
        });
        res.on('end', () => {
          if (!res.complete) {
            doneReject(new Error('Update download truncated before completion.'));
            return;
          }
          if (total > 0 && received !== total) {
            doneReject(new Error(`Update download size mismatch (received ${received} of ${total} bytes).`));
            return;
          }
          doneResolve(Buffer.concat(chunks));
        });
        res.on('aborted', () => doneReject(new Error('Update download aborted by remote server.')));
        res.on('close', () => {
          if (!settled && !res.complete) {
            doneReject(new Error('Update connection closed prematurely.'));
          }
        });
        res.on('error', doneReject);
      });
      req.on('timeout', () => {
        req.destroy(new Error('Timed out connecting to GitHub Releases.'));
      });
      req.on('error', doneReject);
    };
    attempt(rawUrl, 0);
  });
}

function execFilePromise(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr ? String(stderr).trim() : String(err.message || err)));
      else resolve({ stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

function copyDirAtomic(srcDir, dstDir) {
  return defaultCopyDirAtomic(srcDir, dstDir);
}

function copyFileAtomic(srcFile, dstFile, mode) {
  return defaultCopyFileAtomic(srcFile, dstFile, mode);
}

let cachedUpdatePlan = null;
let cachedUpdatePlanAt = 0;
let updateBusy = false;

function finalizeUpdatePlan(plan, opts = {}) {
  const resDir = resolveRuntimeResourcesDir();
  const canWrite = process.platform === 'linux' && canWriteDirectory(resDir);
  const downloadUrl = opts.downloadUrl && isAllowedUpdateUrl(opts.downloadUrl) ? opts.downloadUrl : '';
  const releaseUrl = opts.releaseUrl && isAllowedUpdateUrl(opts.releaseUrl)
    ? opts.releaseUrl
    : resolveManifestUrls(GITHUB_REPO).releasePageUrl;
  const result = Object.assign({}, plan, {
    downloadUrl,
    canWriteTarget: canWrite,
    canAutoApply: Boolean(plan.canAutoApply && canWrite && downloadUrl),
    sizeLabel: plan.asset && plan.asset.size ? formatBytesShort(plan.asset.size) : '',
    releaseUrl,
    note: !canWrite && plan.status === 'available'
      ? 'Installed in a read-only system folder (/opt/xensonar). Use the portable install (~/.local/share/XenSonar) for 1-click delta updates or update via .deb.'
      : (plan.reason || plan.note || '')
  });
  cachedUpdatePlan = result;
  cachedUpdatePlanAt = Date.now();
  return result;
}

async function checkDeltaUpdate() {
  if (IS_SNAP) return { status: 'unavailable', canAutoApply: false, note: SNAP_UPDATE_NOTE };
  const localMeta = readLocalBuildMeta();
  const { directManifestUrl, releaseApiUrl, releasePageUrl } = resolveManifestUrls(GITHUB_REPO);
  try {
    // 1. Primary path: Direct GitHub Releases CDN manifest (no 60 req/hr REST API rate limit!)
    try {
      const manifestBuf = await httpsGetBuffer(directManifestUrl, {
        maxBytes: MAX_MANIFEST_BYTES,
        accept: 'application/json',
        headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' }
      });
      const manifest = JSON.parse(manifestBuf.toString('utf8'));
      const plan = planDeltaUpdate(localMeta, manifest);
      const downloadUrl = plan.asset && plan.asset.name
        ? buildDirectAssetUrl(GITHUB_REPO, plan.asset.name)
        : '';
      return finalizeUpdatePlan(plan, { downloadUrl, releaseUrl: releasePageUrl });
    } catch (directErr) {
      xenLog(`direct manifest check fell back to GitHub API: ${directErr && directErr.message || directErr}`);
    }

    // 2. Fallback path: GitHub REST API (supports older releases or explicit asset lookup)
    const relBuf = await httpsGetBuffer(releaseApiUrl, {
      maxBytes: MAX_MANIFEST_BYTES,
      accept: 'application/vnd.github+json',
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' }
    });
    const rel = JSON.parse(relBuf.toString('utf8'));
    const assets = Array.isArray(rel && rel.assets) ? rel.assets : [];
    const manifestAsset = assets.find((a) => a && a.name === 'update-manifest.json');
    if (!manifestAsset || !manifestAsset.browser_download_url || !isAllowedUpdateUrl(manifestAsset.browser_download_url)) {
      return {
        status: 'unavailable',
        currentVersion: localMeta.version,
        currentBuild: localMeta.buildId,
        latestVersion: String((rel && rel.tag_name) || '').replace(/^desktop-v/i, ''),
        releaseUrl: rel && rel.html_url && isAllowedUpdateUrl(rel.html_url) ? rel.html_url : releasePageUrl,
        note: 'Latest release does not publish a delta update manifest yet.'
      };
    }
    const manifestBuf = await httpsGetBuffer(manifestAsset.browser_download_url, {
      maxBytes: MAX_MANIFEST_BYTES,
      accept: 'application/json',
      headers: { 'Cache-Control': 'no-cache', Pragma: 'no-cache' }
    });
    const manifest = JSON.parse(manifestBuf.toString('utf8'));
    const plan = planDeltaUpdate(localMeta, manifest);
    let downloadUrl = '';
    if (plan.asset && plan.asset.name) {
      const matched = assets.find((a) => a && a.name === plan.asset.name);
      if (matched && matched.browser_download_url && isAllowedUpdateUrl(matched.browser_download_url)) {
        downloadUrl = matched.browser_download_url;
      } else {
        downloadUrl = buildDirectAssetUrl(GITHUB_REPO, plan.asset.name, rel && rel.tag_name);
      }
    }
    return finalizeUpdatePlan(plan, {
      downloadUrl,
      releaseUrl: rel && rel.html_url && isAllowedUpdateUrl(rel.html_url) ? rel.html_url : releasePageUrl
    });
  } catch (err) {
    return {
      status: 'error',
      currentVersion: localMeta.version,
      currentBuild: localMeta.buildId,
      error: String(err && err.message || err)
    };
  }
}

async function applyDeltaUpdate() {
  if (IS_SNAP) return { ok: false, error: SNAP_UPDATE_NOTE };
  if (updateBusy) return { ok: false, error: 'An update is already in progress.' };
  updateBusy = true;
  let stageDir = '';
  let archivePath = '';
  let lockFd = -1;
  let engineStoppedForSwap = false;
  let handoffScheduled = false;
  try {
    // Re-fetch manifest if cached plan is missing or older than 60s so in-place release refreshes
    // on desktop-v* tags never cause sticky SHA-256 mismatches against stale cached hashes.
    const planFresh = cachedUpdatePlan && cachedUpdatePlan.status === 'available' && (Date.now() - cachedUpdatePlanAt) < 60000;
    const plan = planFresh ? cachedUpdatePlan : await checkDeltaUpdate();
    if (!plan || plan.status !== 'available' || !plan.canAutoApply || !plan.downloadUrl || !plan.asset) {
      return { ok: false, error: (plan && (plan.error || plan.note)) || 'No auto-applicable delta update available.' };
    }
    const resDir = resolveRuntimeResourcesDir();
    const rootDir = resolveInstallRootDir();
    if (!canWriteDirectory(resDir)) {
      return { ok: false, error: 'Install directory is not writable for in-place delta updates.' };
    }

    lockFd = acquireUpdateLock(updateLockPath);
    if (lockFd < 0) {
      return { ok: false, error: 'Another XenSonar update or installer is already running.' };
    }

    sendToPage('xenUpdateProgress', { phase: 'downloading', pct: 0, tier: plan.tier, label: `Downloading ${plan.sizeLabel || 'delta'}...` });
    const buf = await httpsGetBuffer(plan.downloadUrl, {
      maxBytes: plan.maxBytes || (64 * 1024 * 1024),
      onProgress: (rec, tot) => {
        const pct = tot > 0 ? Math.min(99, Math.round((rec / tot) * 100)) : 0;
        sendToPage('xenUpdateProgress', { phase: 'downloading', pct, tier: plan.tier, label: `Downloading (${pct}%)...` });
      }
    });

    const expectedSize = Number(plan.asset.size) || 0;
    if (expectedSize > 0 && buf.length !== expectedSize) {
      throw new Error(`Downloaded delta size mismatch (${buf.length} != ${expectedSize} bytes); retry to refresh manifest.`);
    }

    sendToPage('xenUpdateProgress', { phase: 'verifying', pct: 100, tier: plan.tier, label: 'Verifying SHA-256 checksum...' });
    const actualSha = sha256Buffer(buf);
    if (actualSha !== String(plan.asset.sha256 || '').toLowerCase()) {
      throw new Error('SHA-256 integrity check failed; update aborted.');
    }

    stageDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xensonar-delta-'));
    archivePath = path.join(stageDir, 'delta.tar.gz');
    const extractDir = path.join(stageDir, 'files');
    fs.mkdirSync(extractDir, { recursive: true });
    fs.writeFileSync(archivePath, buf);

    // Inspect entry types BEFORE extracting so symlinks, hardlinks, and device nodes are never written to disk.
    const verboseRes = await execFilePromise('tar', ['-tvzf', archivePath]);
    const verboseLines = verboseRes.stdout.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const validVerbose = validateTarVerboseEntries(verboseLines);
    if (!validVerbose.ok) throw new Error(validVerbose.reason);

    const listRes = await execFilePromise('tar', ['-tzf', archivePath]);
    const entries = listRes.stdout.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const validList = validateArchiveEntries(entries);
    if (!validList.ok) throw new Error(validList.reason);

    sendToPage('xenUpdateProgress', { phase: 'installing', pct: 100, tier: plan.tier, label: 'Applying verified delta update...' });
    await execFilePromise('tar', ['-xzf', archivePath, '-C', extractDir, '--no-same-owner', '--no-same-permissions']);
    const treeCheck = verifyExtractedTreeConfinement(extractDir);
    if (!treeCheck.ok) throw new Error(treeCheck.reason);
    const tierCheck = validateExtractedTierFiles(plan.tier, extractDir);
    if (!tierCheck.ok) throw new Error(tierCheck.reason);

    // Cleanly await the running sidecar engine's exit before swapping files or relaunching
    // (required for both engine and web tiers so the relaunched instance never hits single-instance/port collisions).
    quitting = true;
    engineStoppedForSwap = true;
    await stopEngineAndWait(4000);

    applyStagedUpdateTransaction({
      tier: plan.tier,
      extractDir,
      resDir,
      rootDir,
      canWriteRoot: canWriteDirectory(rootDir),
      backupDir: path.join(resDir, '.backup.prev'),
      pendingMarkerPath: path.join(resDir, '.pending-update.json'),
      version: plan.latestVersion,
      buildId: plan.latestBuild,
      prevVersion: plan.currentVersion,
      prevBuildId: plan.currentBuild
    });

    sendToPage('xenUpdateProgress', { phase: 'restarting', pct: 100, tier: plan.tier, label: 'Restarting XenSonar...' });
    handoffScheduled = true;
    const handoffLockFd = lockFd;
    lockFd = -1;
    setTimeout(() => {
      releaseUpdateLock(handoffLockFd);
      relaunchXenSonar().catch(() => app.exit(0));
    }, 200);
    return { ok: true, tier: plan.tier, version: plan.latestVersion, buildId: plan.latestBuild };
  } catch (err) {
    cachedUpdatePlan = null;
    cachedUpdatePlanAt = 0;
    quitting = false;
    if (engineStoppedForSwap && !engineProc) {
      startEngine().catch((e) => xenLog(`engine restart after rollback failed: ${e && e.message || e}`));
    }
    sendToPage('xenUpdateProgress', { phase: 'error', pct: 0, label: String(err && err.message || err) });
    return { ok: false, error: String(err && err.message || err) };
  } finally {
    if (!handoffScheduled) {
      releaseUpdateLock(lockFd);
      updateBusy = false;
    }
    if (stageDir) {
      try { fs.rmSync(stageDir, { recursive: true, force: true }); } catch (_) {}
    }
  }
}

async function maybeOfferLinuxInstall() {
  if (IS_SNAP || IS_SELFTEST || process.platform !== 'linux' || updateBusy) return;
  const portableDir = resolveInstallRootDir();
  const installSh = path.join(portableDir, 'install.sh');
  const hasInstallScript = fs.existsSync(installSh);
  const hasExistingInstall = fs.existsSync(path.join(installedAppDir, 'XenSonar'));

  const portableResDir = path.join(portableDir, 'runtime', 'resources');
  const portableMeta = readInstallDirBuildMeta(portableDir, fs.existsSync(portableResDir) ? portableResDir : resolveRuntimeResourcesDir());
  const newVer = portableMeta.version || (engineInfo && engineInfo.version ? String(engineInfo.version) : '');
  const newBuild = portableMeta.buildId || '';
  const newLabel = newBuild && newBuild !== newVer ? `${newVer} (${newBuild})` : (newVer || 'new version');

  let oldVer = '';
  let oldBuild = '';
  let oldLabel = '';
  if (hasExistingInstall) {
    const installedResDir = path.join(installedAppDir, 'runtime', 'resources');
    const installedMeta = readInstallDirBuildMeta(installedAppDir, fs.existsSync(installedResDir) ? installedResDir : '');
    oldVer = installedMeta.version;
    oldBuild = installedMeta.buildId;
    oldLabel = oldVer || 'earlier installation';
    if (oldBuild && oldBuild !== oldVer) oldLabel = `${oldLabel} (${oldBuild})`;
  }
  const declinedStamp = (() => { try { return fs.readFileSync(integrationDeclineFile, 'utf8').trim(); } catch (_) { return ''; } })();

  const offer = evaluatePortableInstallOffer({
    portableDir,
    installedAppDir,
    hasInstallScript,
    hasExistingInstall,
    oldVersion: oldVer,
    oldBuild,
    oldLabel,
    newLabel,
    newVersion: newVer,
    newBuild: newBuild || newVer,
    declinedStamp
  });
  if (!offer.shouldOffer || !mainWindow || mainWindow.isDestroyed()) return;

  const detail = offer.hasExisting
    ? `Installed version: ${offer.oldLabel}\nNew version: ${offer.newLabel}\n\nReplace your installed XenSonar with ${offer.newLabel}?\nYour settings, projects, rack and plug-ins will be kept. Future updates can then use lightweight delta updates (~1.5–15 MB).`
    : `Install XenSonar ${offer.newLabel} into your applications menu?\n\nIt will be copied into ${installedAppDir} (no password needed). Afterwards you can delete this downloaded folder and use lightweight in-app updates.`;

  const choice = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    title: offer.title,
    message: offer.title,
    detail,
    buttons: [offer.okLabel, 'Not now', "Don't ask again for this build"],
    defaultId: 0,
    cancelId: 1
  });

  if (choice.response === 2 && offer.newBuild) {
    try {
      fs.mkdirSync(configDir, { recursive: true });
      fs.writeFileSync(integrationDeclineFile, `${offer.newBuild}\n`);
    } catch (_) {}
    return;
  }
  if (choice.response === 0) {
    if (updateBusy) return;
    try {
      const childEnv = Object.assign({}, process.env, {
        XEN_REPLACE_WAIT_PID: String(process.pid)
      });
      // Strip portable-dir overrides so the installed launcher never points back into ~/Downloads.
      delete childEnv.XEN_ENGINE_BIN;
      delete childEnv.XEN_PORTABLE_DIR;
      delete childEnv.XEN_RUNTIME_DIR;
      delete childEnv.XEN_LAUNCHER_BIN;
      delete childEnv.XEN_UPDATE_ROLLBACK_ATTEMPTED;
      quitting = true;
      await stopEngineAndWait(3000);
      try {
        if (typeof app.releaseSingleInstanceLock === 'function') {
          app.releaseSingleInstanceLock();
        }
      } catch (_) {}
      const child = spawn('/usr/bin/env', ['bash', installSh, '--yes'], {
        detached: true,
        stdio: 'ignore',
        env: childEnv
      });
      child.unref();
      app.exit(0);
    } catch (err) {
      quitting = false;
      dialog.showErrorBox('XenSonar Install Failed', String(err && err.message || err));
    }
  }
}

function sanitizeFileName(raw) {
  let name = String(raw || '').replace(/\\/g, '/').split('/').pop().trim();
  name = name.replace(/[^a-zA-Z0-9._\-+ ()[\]]+/g, '');
  while (name.startsWith('.')) name = name.slice(1);
  return name || 'xensonar-export';
}

function resolveExisting(candidates) {
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return '';
}

function resolveEngineBinary() {
  return resolveExisting([
    process.env.XEN_ENGINE_BIN,
    process.resourcesPath ? path.join(process.resourcesPath, 'engine', 'XenSonar-Engine') : '',
    path.join(__dirname, 'engine', 'XenSonar-Engine'),
    path.join(__dirname, '..', '..', '..', 'build', 'XenSonarEngine_artefacts', 'Release', 'XenSonar-Engine'),
    path.join(__dirname, '..', '..', '..', 'build', 'XenSonarDesktop_artefacts', 'Release', 'XenSonar')
  ]);
}

function resolveResource(relFromDesktop) {
  return resolveExisting([
    path.join(__dirname, 'resources', path.basename(relFromDesktop)),
    process.resourcesPath ? path.join(process.resourcesPath, 'xensonar', path.basename(relFromDesktop)) : '',
    path.join(__dirname, '..', relFromDesktop)
  ]);
}

let engineProc = null;
let engineInfo = null;
let mainWindow = null;
let dragOrigin = null;
let saveBoundsTimer = null;
let windowStateTimer = null;
let cachedBridgeSource = null;
let quitting = false;

function getCachedBridgeSource() {
  if (cachedBridgeSource !== null) return cachedBridgeSource;
  const bridgePath = resolveResource('Resources/desktop_bridge.js');
  cachedBridgeSource = bridgePath && fs.existsSync(bridgePath) ? fs.readFileSync(bridgePath, 'utf8') : '';
  return cachedBridgeSource;
}

function getWindowState(win) {
  if (!win || win.isDestroyed()) {
    return { fullscreen: false, resizable: true, focused: false, x: 0, y: 0, width: 1280, height: 800 };
  }
  const b = win.getBounds();
  const fsOn = win.isFullScreen();
  return {
    fullscreen: fsOn,
    resizable: !fsOn,
    focused: win.isFocused(),
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height
  };
}

function sendToPage(event, payload) {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && !mainWindow.webContents.isDestroyed()) {
    mainWindow.webContents.send('xen-engine-event', { event, payload });
  }
}

function notifyWindowState() {
  if (windowStateTimer) {
    clearTimeout(windowStateTimer);
    windowStateTimer = null;
  }
  sendToPage('xenWindowState', getWindowState(mainWindow));
}

function scheduleWindowStateNotify() {
  if (windowStateTimer) return;
  windowStateTimer = setTimeout(() => {
    windowStateTimer = null;
    sendToPage('xenWindowState', getWindowState(mainWindow));
  }, 32);
}

function scheduleSaveBounds() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isFullScreen() || mainWindow.isMinimized()) return;
  if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(() => {
    saveBoundsTimer = null;
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isFullScreen() || mainWindow.isMinimized()) return;
    writeJsonSafe(boundsPath, mainWindow.getBounds());
  }, 400);
}

function loadInitialBounds() {
  const disp = screen.getPrimaryDisplay().workArea;
  const defW = Math.min(1440, Math.max(960, Math.round(disp.width * 0.88)));
  const defH = Math.min(920, Math.max(640, Math.round(disp.height * 0.88)));
  const fallback = {
    x: disp.x + Math.round((disp.width - defW) / 2),
    y: disp.y + Math.round((disp.height - defH) / 2),
    width: defW,
    height: defH
  };
  const saved = readJsonSafe(boundsPath, null);
  if (!saved || typeof saved.width !== 'number' || typeof saved.height !== 'number') return fallback;
  const w = Math.max(900, Math.min(disp.width, Math.round(saved.width)));
  const h = Math.max(600, Math.min(disp.height, Math.round(saved.height)));
  const x = typeof saved.x === 'number' ? Math.max(disp.x, Math.min(disp.x + disp.width - 160, Math.round(saved.x))) : fallback.x;
  const y = typeof saved.y === 'number' ? Math.max(disp.y, Math.min(disp.y + disp.height - 80, Math.round(saved.y))) : fallback.y;
  return { x, y, width: w, height: h };
}

function stopEngine() {
  if (!engineProc) return;
  const proc = engineProc;
  engineProc = null;
  try { proc.stdin.end(); } catch (_) {}
  try { proc.kill('SIGTERM'); } catch (_) {}
  setTimeout(() => {
    try { if (!proc.killed) proc.kill('SIGKILL'); } catch (_) {}
  }, 2000).unref();
}

function stopEngineAndWait(timeoutMs = 3000) {
  if (!engineProc) return Promise.resolve();
  const proc = engineProc;
  engineProc = null;
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      try { if (!proc.killed) proc.kill('SIGKILL'); } catch (_) {}
      setTimeout(finish, 150).unref();
    }, timeoutMs);
    timer.unref();
    proc.once('exit', finish);
    try { proc.stdin.end(); } catch (_) {}
    try { proc.kill('SIGTERM'); } catch (_) { finish(); }
  });
}

function startEngine() {
  return new Promise((resolve, reject) => {
    const bin = resolveEngineBinary();
    if (!bin) {
      reject(new Error('XenSonar Studio Engine binary not found.'));
      return;
    }
    xenLog(`spawning studio engine: ${bin}`);
    const env = Object.assign({}, process.env, { XEN_DESKTOP_ENGINE_ONLY: '1' });
    const proc = spawn(bin, ['--engine-only'], {
      env,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    engineProc = proc;

    let settled = false;
    let buf = '';
    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Timed out waiting for XenSonar Studio Engine handshake.'));
      }
    }, 30000);

    proc.stdout.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        if (line.startsWith('XEN-ENGINE-READY ')) {
          try {
            const info = JSON.parse(line.slice('XEN-ENGINE-READY '.length));
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              engineInfo = info;
              xenLog(`studio engine ready at ${info.rootUrl} (v${info.version})`);
              resolve(info);
            }
          } catch (err) {
            if (!settled) {
              settled = true;
              clearTimeout(timeout);
              reject(err);
            }
          }
        } else if (line.startsWith('XEN-ENGINE-EVENT ')) {
          try {
            const ev = JSON.parse(line.slice('XEN-ENGINE-EVENT '.length));
            if (ev && ev.event) sendToPage(ev.event, ev.payload);
          } catch (_) {}
        }
      }
    });

    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', (chunk) => {
      const txt = chunk.trim();
      if (txt) xenLog(`engine stderr: ${txt}`);
    });

    proc.on('exit', (code, signal) => {
      xenLog(`studio engine exited code=${code} signal=${signal}`);
      if (!settled) {
        settled = true;
        clearTimeout(timeout);
        reject(new Error(`Studio engine exited early (code=${code}, signal=${signal})`));
      } else if (!quitting && !IS_SELFTEST) {
        app.quit();
      }
    });
  });
}

function buildSelfTestScript(pageUrl) {
  if (!IS_SELFTEST) return '';
  const customPath = (process.env.XEN_DESKTOP_SELFTEST_SCRIPT || '').trim();
  const scriptPath = customPath
    ? (path.isAbsolute(customPath) ? customPath : path.resolve(process.cwd(), customPath))
    : resolveResource('tests/selftest_chromium.js');
  const runnerPath = resolveResource('Resources/desktop_selftest_runner.js');
  if (!scriptPath || !fs.existsSync(scriptPath) || !runnerPath || !fs.existsSync(runnerPath)) {
    xenLog(`self-test script missing (script=${scriptPath}, runner=${runnerPath})`);
    return '';
  }
  const runner = fs.readFileSync(runnerPath, 'utf8');
  const body = fs.readFileSync(scriptPath, 'utf8');
  const delay = Math.max(1, parseInt(process.env.XEN_DESKTOP_SELFTEST_DELAY || '4000', 10) || 4000);
  return `\n;(() => {\n${runner}\nstartDesktopSelfTest(${JSON.stringify(pageUrl)}, ${delay}, async () => {\n${body}\n});\n})();\n`;
}

function getDesktopEdition() {
  if (IS_SNAP) {
    return {
      kind: 'snap',
      label: 'Ubuntu Snap',
      shortLabel: 'Snap',
      revision: String(process.env.SNAP_REVISION || '').trim(),
      channel: String(process.env.SNAP_CHANNEL || '').trim(),
      managedUpdates: true
    };
  }
  if (process.platform === 'linux') {
    const rootDir = resolveInstallRootDir();
    if (/^\/opt\/xensonar(\/|$)/.test(rootDir) || !canWriteDirectory(rootDir)) {
      return { kind: 'deb', label: 'Desktop (.deb)', shortLabel: 'Desktop (.deb)', managedUpdates: false };
    }
    return { kind: 'portable', label: 'Desktop (Portable)', shortLabel: 'Desktop', managedUpdates: false };
  }
  return { kind: 'desktop', label: 'Desktop App', shortLabel: 'Desktop', managedUpdates: false };
}

function createWindow(info) {
  const bounds = loadInitialBounds();
  const iconPath = resolveExisting([
    IS_SNAP && process.env.SNAP ? path.join(process.env.SNAP, 'meta/gui/icon.png') : '',
    resolveResource('Resources/icon.png'),
    path.join(resolveInstallRootDir(), 'xensonar.png'),
    '/usr/share/icons/hicolor/512x512/apps/xensonar.png'
  ]);
  const windowIcon = iconPath && nativeImage ? nativeImage.createFromPath(iconPath) : null;
  const effectiveIcon = (windowIcon && !windowIcon.isEmpty()) ? windowIcon : (iconPath || undefined);
  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    backgroundColor: '#050608',
    title: info.title || 'XenSonar',
    icon: effectiveIcon,
    show: IS_SELFTEST,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: false,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  });
  if (process.platform === 'linux' && windowIcon && !windowIcon.isEmpty() && typeof win.setIcon === 'function') {
    try { win.setIcon(windowIcon); } catch (_) {}
  }
  mainWindow = win;

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
    if (!IS_SNAP && !IS_SELFTEST && process.platform === 'linux') {
      setTimeout(() => { maybeOfferLinuxInstall().catch(() => {}); }, 700);
    }
  });

  win.on('enter-full-screen', notifyWindowState);
  win.on('leave-full-screen', notifyWindowState);
  win.on('focus', notifyWindowState);
  win.on('blur', notifyWindowState);
  win.on('resize', () => { scheduleSaveBounds(); scheduleWindowStateNotify(); });
  win.on('move', () => { scheduleSaveBounds(); scheduleWindowStateNotify(); });
  win.on('closed', () => {
    if (windowStateTimer) { clearTimeout(windowStateTimer); windowStateTimer = null; }
    mainWindow = null;
  });
  if (IS_SELFTEST) {
    win.webContents.on('render-process-gone', (_ev, details) => {
      xenLog(`XEN-WEBVIEW render-process-gone reason=${details && details.reason} exitCode=${details && details.exitCode}`);
    });
    win.webContents.on('did-fail-load', (_ev, code, desc, url) => {
      xenLog(`did-fail-load code=${code} desc=${desc} url=${url}`);
    });
    win.webContents.on('console-message', (_ev, level, message) => {
      if (level >= 2) xenLog(`console[${level}]: ${String(message).slice(0, 300)}`);
    });
  } else {
    win.webContents.on('render-process-gone', (_ev, details) => {
      xenLog(`render-process-gone reason=${details && details.reason} exitCode=${details && details.exitCode}`);
      if (!quitting && tryRollbackPendingUpdate(`renderer crashed (${details && details.reason || 'unknown'})`)) {
        relaunchXenSonar({ XEN_UPDATE_ROLLBACK_ATTEMPTED: '1' }).catch(() => app.exit(1));
      }
    });
  }

  win.webContents.once('did-finish-load', () => {
    if (IS_SELFTEST) return;
    const resDir = resolveRuntimeResourcesDir();
    // Wait briefly after load to ensure renderer didn't crash on hydration before deleting .backup.prev.
    setTimeout(() => {
      if (quitting || !win || win.isDestroyed() || win.webContents.isCrashed()) return;
      let lockFd = -1;
      try {
        if (process.platform === 'linux' && canWriteDirectory(resDir)) {
          lockFd = acquireUpdateLock(updateLockPath);
          if (lockFd < 0) return;
        }
        const committed = commitHealthyBootUpdate({ resDir });
        if (committed && committed.upgraded) {
          lastUpdateBootOutcome = Object.assign({ upgraded: true }, committed);
          xenLog(`committed healthy update boot to v${committed.version} (${committed.buildId}, tier=${committed.tier})`);
          sendToPage('xenUpdateApplied', committed);
        }
      } catch (_) {
      } finally {
        releaseUpdateLock(lockFd);
      }
    }, 1500).unref();

    if (lastUpdateBootOutcome && lastUpdateBootOutcome.rolledBack) {
      const rbPayload = lastUpdateBootOutcome;
      setTimeout(() => sendToPage('xenUpdateRolledBack', rbPayload), 900).unref();
    }

    if (!IS_SNAP && process.platform === 'linux') {
      setTimeout(() => {
        const prefs = readJsonSafe(settingsPath, {});
        if (!shouldRunBackgroundCheck(prefs.lastUpdateCheckMs, Date.now())) return;
        checkDeltaUpdate().then((res) => {
          if (res && res.status && res.status !== 'error') {
            const latestPrefs = readJsonSafe(settingsPath, {});
            latestPrefs.lastUpdateCheckMs = Date.now();
            writeJsonSafe(settingsPath, latestPrefs);
          }
          if (res && res.status === 'available') {
            sendToPage('xenUpdateAvailable', res);
          }
        }).catch(() => {});
      }, 15000).unref();
    }
  });

  if (!IS_SELFTEST) {
    win.webContents.on('did-fail-load', (_ev, code, desc, url) => {
      xenLog(`did-fail-load code=${code} desc=${desc} url=${url}`);
      if (url && String(url).startsWith(info.rootUrl) && tryRollbackPendingUpdate(`page load failed (${code}: ${desc})`)) {
        relaunchXenSonar({ XEN_UPDATE_ROLLBACK_ATTEMPTED: '1' }).catch(() => app.exit(1));
      }
    });
  }

  // Restrict top-level navigation to our own loopback origin; open external links in the OS browser.
  const allowedOrigin = new URL(info.rootUrl).origin;
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (ev, targetUrl) => {
    try {
      if (new URL(targetUrl).origin !== allowedOrigin) {
        ev.preventDefault();
        if (/^https?:\/\//i.test(targetUrl)) shell.openExternal(targetUrl);
      }
    } catch (_) {
      ev.preventDefault();
    }
  });

  win.loadURL(info.url);
}

const rollbackNoticePath = path.join(configDir, '.last-rollback.json');
let lastUpdateBootOutcome = null;

function consumeLastRollbackNotice() {
  try {
    if (!fs.existsSync(rollbackNoticePath)) return null;
    const raw = JSON.parse(fs.readFileSync(rollbackNoticePath, 'utf8'));
    fs.rmSync(rollbackNoticePath, { force: true });
    if (raw && raw.rolledBack) return raw;
  } catch (_) {}
  return null;
}

function cleanupOrphanedDeltaStageDirs() {
  try {
    const tmp = os.tmpdir();
    const now = Date.now();
    for (const name of fs.readdirSync(tmp)) {
      if (!name.startsWith('xensonar-delta-')) continue;
      const full = path.join(tmp, name);
      try {
        const st = fs.lstatSync(full);
        if (st.isDirectory() && (now - st.mtimeMs) > 3600_000) {
          fs.rmSync(full, { recursive: true, force: true });
        }
      } catch (_) {}
    }
  } catch (_) {}
}

function tryRollbackPendingUpdate(reason) {
  if (IS_SNAP || IS_SELFTEST || process.env.XEN_UPDATE_ROLLBACK_ATTEMPTED === '1') return false;
  const resDir = resolveRuntimeResourcesDir();
  const rootDir = resolveInstallRootDir();
  const pendingMarkerPath = path.join(resDir, '.pending-update.json');
  if (!fs.existsSync(pendingMarkerPath)) return false;
  let lockFd = -1;
  try {
    if (process.platform === 'linux') {
      lockFd = acquireUpdateLock(updateLockPath);
      if (lockFd < 0) return false;
    }
    const rb = rollbackUpdateTransaction({
      resDir,
      rootDir,
      backupDir: path.join(resDir, '.backup.prev'),
      pendingMarkerPath
    });
    if (rb && (rb.rolledBack || rb.partial)) {
      xenLog(`auto-rolled back pending update after "${reason}"; restored: ${(rb.restored || []).join(', ')}`);
      try {
        writeFileAtomic(rollbackNoticePath, JSON.stringify({
          rolledBack: true,
          reason: String(reason || ''),
          prevVersion: rb.prevVersion,
          prevBuildId: rb.prevBuildId,
          failedVersion: rb.failedVersion,
          failedBuildId: rb.failedBuildId,
          at: Date.now()
        }, null, 2) + '\n');
      } catch (_) {}
      return true;
    }
  } catch (err) {
    xenLog(`rollback failed: ${err && err.message || err}`);
  } finally {
    releaseUpdateLock(lockFd);
  }
  return false;
}

if (!IS_SELFTEST) {
  process.on('uncaughtException', (err) => {
    xenLog(`uncaughtException: ${err && err.stack || err}`);
    if (tryRollbackPendingUpdate(`uncaughtException: ${err && err.message || err}`)) {
      relaunchXenSonar({ XEN_UPDATE_ROLLBACK_ATTEMPTED: '1' }).catch(() => app.exit(1));
      return;
    }
    stopEngine();
    app.exit(1);
  });
}

ipcMain.on('xen-bootstrap-sync', (event) => {
  event.returnValue = {
    token: engineInfo ? engineInfo.token : '',
    rootUrl: engineInfo ? engineInfo.rootUrl : '',
    url: engineInfo ? engineInfo.url : '',
    selfTest: IS_SELFTEST,
    edition: getDesktopEdition(),
    webAudio: currentWebAudioState(),
    updateBootOutcome: lastUpdateBootOutcome,
    bridgeSource: getCachedBridgeSource(),
    selfTestSource: engineInfo ? buildSelfTestScript(engineInfo.url) : ''
  };
});

// Fire-and-forget fast window drag: avoids Promise IPC round-trip on every pointermove pixel.
ipcMain.on('xen-window-drag-to', (_event, dx, dy) => {
  const win = mainWindow;
  if (!win || win.isDestroyed() || win.isFullScreen()) return;
  if (!dragOrigin) {
    const [wx, wy] = win.getPosition();
    dragOrigin = { x: wx, y: wy };
  }
  const nx = Math.round(dragOrigin.x + Number(dx || 0));
  const ny = Math.round(dragOrigin.y + Number(dy || 0));
  win.setPosition(nx, ny);
});

ipcMain.handle('xen-shell-call', async (_event, { name, params }) => {
  const a = Array.isArray(params) ? params : [];
  if (name === 'xenWindow') {
    const win = mainWindow;
    const action = String(a[0] || 'state');
    if (win && !win.isDestroyed()) {
      if (action === 'minimise') {
        win.minimize();
      } else if (action === 'fullscreen') {
        win.setFullScreen(!win.isFullScreen());
      } else if (action === 'enterFullscreen') {
        win.setFullScreen(true);
      } else if (action === 'leaveFullscreen') {
        win.setFullScreen(false);
      } else if (action === 'close') {
        setImmediate(() => app.quit());
      } else if (action === 'dragStart' && !win.isFullScreen()) {
        const [wx, wy] = win.getPosition();
        dragOrigin = { x: wx, y: wy };
      } else if (action === 'dragTo' && a.length >= 3 && !win.isFullScreen()) {
        if (!dragOrigin) {
          const [wx, wy] = win.getPosition();
          dragOrigin = { x: wx, y: wy };
        }
        const nx = Math.round(dragOrigin.x + Number(a[1] || 0));
        const ny = Math.round(dragOrigin.y + Number(a[2] || 0));
        win.setPosition(nx, ny);
      } else if (action === 'nativeMove') {
        return Object.assign(getWindowState(win), { nativeMove: false });
      }
    }
    return getWindowState(win);
  }
  if (name === 'xenClipboardWrite') {
    clipboard.writeText(String(a[0] == null ? '' : a[0]));
    return true;
  }
  if (name === 'xenClipboardRead') {
    return clipboard.readText();
  }
  if (name === 'xenOpenExternal') {
    const url = String(a[0] || '').trim();
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
      return true;
    }
    return false;
  }
  if (name === 'xenWebAudio') {
    const reqVal = a.length > 0 ? Number(a[0]) : 0;
    if (Number.isFinite(reqVal) && reqVal > 0) {
      savedBufferFrames = saveBufferFrames(reqVal);
      const state = currentWebAudioState();
      sendToPage('xenWebAudioChanged', state);
      return state;
    }
    return currentWebAudioState();
  }
  if (name === 'xenUpdateCheck') {
    return checkDeltaUpdate();
  }
  if (name === 'xenUpdateApply') {
    return applyDeltaUpdate();
  }
  if (name === 'xenLibraryInfo') {
    const defaultDir = getDefaultLibraryDir();
    const libDir = getActiveLibraryDir();
    if (!IS_SELFTEST) {
      try { libraryVault.ensureLibraryLayout(libDir); } catch (_) {}
    }
    return libraryVault.getLibraryStatus({
      libraryDir: libDir,
      defaultLibraryDir: defaultDir,
      manifestPath: libraryManifestPath,
      manifest: getLibraryManifest(libDir),
      isSnap: IS_SNAP
    });
  }
  if (name === 'xenLibraryOpen') {
    const libDir = getActiveLibraryDir();
    const rel = String(a[0] || '').trim();
    if (rel) {
      const target = path.resolve(libDir, rel);
      if (libraryVault.isInsideDir(libDir, target) && fs.existsSync(target)) {
        shell.showItemInFolder(target);
        return true;
      }
    }
    try { libraryVault.ensureLibraryLayout(libDir); } catch (_) {}
    const errMsg = await shell.openPath(libDir);
    return !errMsg;
  }
  if (name === 'xenLibraryChooseDir') {
    const currentDir = getActiveLibraryDir();
    const res = await dialog.showOpenDialog(mainWindow || undefined, {
      title: 'Choose XenSonar Library Folder',
      defaultPath: fs.existsSync(currentDir) ? currentDir : libraryVault.resolveRealHomeDir(process.env),
      properties: ['openDirectory', 'createDirectory']
    });
    if (res.canceled || !res.filePaths || !res.filePaths[0]) {
      return null;
    }
    const chosen = path.resolve(res.filePaths[0]);
    const prefs = readJsonSafe(settingsPath, {});
    prefs.libraryDir = chosen;
    writeJsonSafe(settingsPath, prefs);
    try { libraryVault.ensureLibraryLayout(chosen); } catch (_) {}
    const prevManifest = getLibraryManifest(currentDir);
    try {
      cachedLibraryManifest = libraryVault.resetManifestForFolderSwitch({
        currentDir,
        nextDir: chosen,
        manifestPath: libraryManifestPath,
        manifest: prevManifest
      });
    } catch (_) {
      cachedLibraryManifest = libraryVault.emptyManifest(chosen);
    }
    return libraryVault.getLibraryStatus({
      libraryDir: chosen,
      defaultLibraryDir: getDefaultLibraryDir(),
      manifestPath: libraryManifestPath,
      manifest: cachedLibraryManifest,
      isSnap: IS_SNAP
    });
  }
  if (name === 'xenLibraryPlanSync') {
    const libDir = getActiveLibraryDir();
    const m = getLibraryManifest(libDir);
    const hasTracked = Object.keys(m.items || {}).length > 0;
    // Only auto-create the root folder when empty; if tracked items exist and root vanished,
    // detectExternalChanges() returns rootMissing=true so nothing is deleted from IndexedDB.
    if (!fs.existsSync(libDir) && !hasTracked && !IS_SELFTEST) {
      try { libraryVault.ensureLibraryLayout(libDir); } catch (_) {}
    } else if (fs.existsSync(libDir) && !IS_SELFTEST) {
      try { libraryVault.ensureLibraryLayout(libDir); } catch (_) {}
    }
    const ext = libraryVault.detectExternalChanges({ libraryDir: libDir, manifest: m });
    return {
      ok: true,
      libraryDir: libDir,
      rootMissing: ext.rootMissing,
      manifestItems: m.items,
      externallyDeleted: ext.externallyDeleted,
      needRestore: ext.needRestore,
      externalAudioFiles: ext.externalAudioFiles
    };
  }
  if (name === 'xenLibraryWriteItem') {
    const libDir = getActiveLibraryDir();
    const m = getLibraryManifest(libDir);
    const item = a[0] && typeof a[0] === 'object' ? a[0] : null;
    const payload = a[1];
    try {
      const res = libraryVault.writeVaultItem({ libraryDir: libDir, manifest: m, item, payload });
      return Object.assign({ ok: true }, res);
    } catch (err) {
      return { ok: false, error: String(err && err.message || err) };
    }
  }
  if (name === 'xenLibraryWriteChunk') {
    const libDir = getActiveLibraryDir();
    const m = getLibraryManifest(libDir);
    const action = String(a[0] || '');
    const payload = a[1] && typeof a[1] === 'object' ? a[1] : {};
    try {
      if (action === 'begin') {
        return libraryVault.beginStreamItem({ libraryDir: libDir, item: payload.item });
      }
      if (action === 'chunk') {
        return libraryVault.appendStreamChunk({ streamId: payload.streamId, chunk: payload.chunk });
      }
      if (action === 'commit') {
        return libraryVault.commitStreamItem({ streamId: payload.streamId, manifest: m });
      }
      if (action === 'abort') {
        return libraryVault.abortStreamItem({ streamId: payload.streamId });
      }
      return { ok: false, error: `Unknown stream action: ${action}` };
    } catch (err) {
      return { ok: false, error: String(err && err.message || err) };
    }
  }
  if (name === 'xenLibraryRemoveItems') {
    const libDir = getActiveLibraryDir();
    const m = getLibraryManifest(libDir);
    const itemKeys = Array.isArray(a[0]) ? a[0] : [];
    const res = libraryVault.removeVaultItems({ libraryDir: libDir, manifest: m, itemKeys });
    return { ok: true, removed: res.removed };
  }
  if (name === 'xenLibraryCommitSync') {
    const libDir = getActiveLibraryDir();
    const m = getLibraryManifest(libDir);
    try {
      libraryVault.saveManifest(libraryManifestPath, m);
    } catch (err) {
      return { ok: false, error: String(err && err.message || err) };
    }
    return Object.assign({ ok: true }, libraryVault.getLibraryStatus({
      libraryDir: libDir,
      defaultLibraryDir: getDefaultLibraryDir(),
      manifestPath: libraryManifestPath,
      manifest: m,
      isSnap: IS_SNAP
    }));
  }
  if (name === 'xenRestart') {
    relaunchXenSonar().catch(() => app.exit(0));
    return true;
  }
  if (name === 'xenSelfTest') {
    const report = JSON.stringify(a[0] == null ? null : a[0]);
    xenLog('self-test report received');
    process.stdout.write('XEN-SELFTEST ' + report + '\n');
    const outPath = (process.env.XEN_DESKTOP_SELFTEST_OUT || '').trim();
    if (outPath) {
      try { fs.writeFileSync(outPath, 'XEN-SELFTEST ' + report + '\n'); } catch (_) {}
    }
    quitting = true;
    setTimeout(() => {
      stopEngine();
      app.exit(0);
    }, 50);
    return true;
  }
  return undefined;
});

const libraryManifestPath = path.join(dataDir, 'library-sync-manifest.json');
let cachedLibraryManifest = null;

function getDefaultLibraryDir() {
  return libraryVault.resolveLibraryDir({ prefs: {}, env: process.env });
}

function getActiveLibraryDir() {
  const prefs = readJsonSafe(settingsPath, {});
  return libraryVault.resolveLibraryDir({ prefs, env: process.env });
}

function getLibraryManifest(libraryDir) {
  if (!cachedLibraryManifest) {
    cachedLibraryManifest = libraryVault.loadManifest(libraryManifestPath, libraryDir);
  }
  return cachedLibraryManifest;
}

const ALLOWED_RENDERER_PERMISSIONS = new Set([
  'persistent-storage',
  'audioCapture',
  'clipboard-sanitized-write',
  'midi',
  'midiSysex',
  'fullscreen',
  'pointerLock'
]);

function isAllowedRendererPermission(permission, details) {
  if (ALLOWED_RENDERER_PERMISSIONS.has(permission)) return true;
  if (permission === 'media') {
    const types = details && Array.isArray(details.mediaTypes) ? details.mediaTypes : null;
    if (!types || !types.length) return true;
    return types.every((t) => t === 'audio');
  }
  return false;
}

function configurePersistentStoragePermission() {
  if (!session || !session.defaultSession) return;
  try {
    session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback, details) => {
      if (permission === 'persistent-storage') {
        callback(true);
        return;
      }
      callback(isAllowedRendererPermission(permission, details));
    });
    if (typeof session.defaultSession.setPermissionCheckHandler === 'function') {
      session.defaultSession.setPermissionCheckHandler((_webContents, permission, _requestingOrigin, details) => {
        if (permission === 'persistent-storage') return true;
        return isAllowedRendererPermission(permission, details);
      });
    }
  } catch (_) {}
}

ipcMain.handle('xen-save-file', async (_event, { name, bytes, headers }) => {
  const safeName = sanitizeFileName(name);
  const buf = Buffer.from(bytes || []);
  const selftestMode = Boolean(headers && Object.keys(headers).some((k) => k.toLowerCase() === 'x-xen-selftest' && String(headers[k]) === '1'));
  if (selftestMode && IS_SELFTEST) {
    return { ok: true, cancelled: false, selftest: true, name: safeName, bytes: buf.length };
  }
  const prefs = readJsonSafe(settingsPath, {});
  const downloadsDir = app.getPath('downloads');
  const exportsDir = path.join(getActiveLibraryDir(), 'Exports');
  let startDir = downloadsDir;
  if (prefs.lastSaveDir && fs.existsSync(prefs.lastSaveDir)) {
    startDir = prefs.lastSaveDir;
  } else {
    try {
      fs.mkdirSync(exportsDir, { recursive: true });
      startDir = exportsDir;
    } catch (_) {
      startDir = downloadsDir;
    }
  }
  const ext = path.extname(safeName).replace(/^\./, '');
  const filters = ext ? [{ name: ext.toUpperCase() + ' file', extensions: [ext] }, { name: 'All Files', extensions: ['*'] }] : undefined;
  const res = await dialog.showSaveDialog(mainWindow || undefined, {
    title: 'Save file',
    defaultPath: path.join(startDir, safeName),
    filters
  });
  if (res.canceled || !res.filePath) {
    return { ok: false, cancelled: true, name: '', bytes: buf.length };
  }
  try {
    await fs.promises.writeFile(res.filePath, buf);
    prefs.lastSaveDir = path.dirname(res.filePath);
    writeJsonSafe(settingsPath, prefs);
    return { ok: true, cancelled: false, name: path.basename(res.filePath), bytes: buf.length };
  } catch (err) {
    return { ok: false, cancelled: false, name: '', bytes: buf.length, error: String(err && err.message || err) };
  }
});

let singleInstanceOk = true;
if (!IS_SELFTEST) {
  singleInstanceOk = app.requestSingleInstanceLock();
  if (!singleInstanceOk) {
    app.quit();
  } else {
    app.on('second-instance', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.focus();
      }
    });
  }
}

let appNapBlockerId = -1;

app.on('before-quit', () => {
  quitting = true;
  libraryVault.abortAllStreams();
  if (appNapBlockerId >= 0 && powerSaveBlocker && powerSaveBlocker.isStarted(appNapBlockerId)) {
    try { powerSaveBlocker.stop(appNapBlockerId); } catch (_) {}
    appNapBlockerId = -1;
  }
  stopEngine();
});

app.on('window-all-closed', () => {
  quitting = true;
  libraryVault.abortAllStreams();
  stopEngine();
  app.quit();
});

app.whenReady().then(async () => {
  if (!singleInstanceOk) return;
  configurePersistentStoragePermission();
  if (!IS_SELFTEST) {
    cleanupOrphanedDeltaStageDirs();
    lastUpdateBootOutcome = consumeLastRollbackNotice();
  }
  if (!IS_SELFTEST && process.platform === 'darwin' && powerSaveBlocker) {
    try {
      appNapBlockerId = powerSaveBlocker.start('prevent-app-suspension');
    } catch (_) {}
  }
  try {
    // Pre-warm desktop_bridge.js in memory while the JUCE engine boots in parallel.
    getCachedBridgeSource();
    const info = await startEngine();
    createWindow(info);
  } catch (err) {
    xenLog(`startup failed: ${err && err.stack || err}`);
    if (tryRollbackPendingUpdate(String(err && err.message || err))) {
      await relaunchXenSonar({ XEN_UPDATE_ROLLBACK_ATTEMPTED: '1' });
      return;
    }
    if (!IS_SELFTEST) {
      dialog.showErrorBox('XenSonar Startup Error', String(err && err.message || err));
    }
    stopEngine();
    app.exit(1);
  }
});
