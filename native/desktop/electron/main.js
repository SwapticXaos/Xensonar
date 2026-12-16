'use strict';

const { app, BrowserWindow, ipcMain, dialog, clipboard, shell, screen, powerSaveBlocker } = require('electron');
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
  planDeltaUpdate,
  resolveManifestUrls,
  buildDirectAssetUrl,
  shouldRunBackgroundCheck,
  validateArchiveEntries,
  verifyExtractedTreeConfinement,
  evaluatePortableInstallOffer,
  applyStagedUpdateTransaction,
  rollbackUpdateTransaction,
  commitHealthyBootUpdate,
  formatBytesShort
} = require('./updater_core.js');

const IS_SELFTEST = Boolean(process.env.XEN_DESKTOP_SELFTEST);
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
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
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
    fs.writeFileSync(audioBufferFile, `${norm}\n`);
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
// Align Chromium's OS audio backend (libpulse/WASAPI/CoreAudio) with the user's configured frame buffer
// so Wave Editor and live rooms never experience sub-buffer underrun crackles.
app.commandLine.appendSwitch('audio-buffer-size', String(activeBufferFrames));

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

function readLocalBuildMeta() {
  const rootDir = resolveInstallRootDir();
  const resDir = resolveRuntimeResourcesDir();
  const meta = {
    version: engineInfo && engineInfo.version ? String(engineInfo.version) : '',
    buildId: '',
    electronVersion: process.versions && process.versions.electron ? String(process.versions.electron) : '',
    engineAbiHash: ''
  };
  const versionTxtPath = resolveExisting([
    path.join(rootDir, 'VERSION.txt'),
    path.join(installedAppDir, 'VERSION.txt')
  ]);
  if (versionTxtPath) {
    try {
      const parsed = parseVersionTxt(fs.readFileSync(versionTxtPath, 'utf8'));
      if (parsed.version) meta.version = parsed.version;
      if (parsed.buildId) meta.buildId = parsed.buildId;
      if (parsed.electronVersion) meta.electronVersion = parsed.electronVersion;
      if (parsed.engineAbiHash) meta.engineAbiHash = parsed.engineAbiHash;
    } catch (_) {}
  }
  const appMeta = readJsonSafe(path.join(resDir, 'app', 'build-meta.json'), null);
  if (appMeta && typeof appMeta === 'object') {
    if (appMeta.version) meta.version = String(appMeta.version);
    if (appMeta.buildId) meta.buildId = String(appMeta.buildId);
    if (appMeta.electronVersion) meta.electronVersion = String(appMeta.electronVersion);
    if (appMeta.engineAbiHash) meta.engineAbiHash = String(appMeta.engineAbiHash);
  }
  const webMeta = readJsonSafe(path.join(resDir, 'web', 'build-meta.json'), null);
  if (webMeta && typeof webMeta === 'object' && webMeta.buildId) {
    meta.buildId = String(webMeta.buildId);
    if (webMeta.version) meta.version = String(webMeta.version);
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

function relaunchXenSonar(extraEnv) {
  quitting = true;
  stopEngine();
  const preset = getBufferPreset(savedBufferFrames);
  const nextEnv = Object.assign({}, process.env, {
    XEN_AUDIO_BUFFER_FRAMES: String(preset.frames),
    PIPEWIRE_LATENCY: preset.pipewire,
    PULSE_LATENCY_MSEC: String(preset.pulseMs)
  }, extraEnv || {});
  const launcherBin = resolveExisting([
    process.env.XEN_LAUNCHER_BIN,
    path.join(resolveInstallRootDir(), 'XenSonar')
  ]);
  if (process.platform === 'linux' && launcherBin && fs.existsSync(launcherBin)) {
    try {
      const child = spawn(launcherBin, [], {
        detached: true,
        stdio: 'ignore',
        env: nextEnv
      });
      child.unref();
      app.exit(0);
      return;
    } catch (_) {}
  }
  app.relaunch({ env: nextEnv });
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
    const attempt = (targetUrl, depth) => {
      if (!isAllowedUpdateUrl(targetUrl)) {
        reject(new Error(`Blocked disallowed update URL: ${targetUrl}`));
        return;
      }
      const req = https.get(targetUrl, { headers, timeout: 25000 }, (res) => {
        const status = res.statusCode || 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          if (depth >= maxRedirects) {
            reject(new Error('Too many redirects while fetching update.'));
            return;
          }
          let nextUrl;
          try {
            nextUrl = new URL(res.headers.location, targetUrl).toString();
          } catch (_) {
            reject(new Error('Invalid redirect URL from update server.'));
            return;
          }
          attempt(nextUrl, depth + 1);
          return;
        }
        if (status < 200 || status >= 300) {
          res.resume();
          reject(new Error(`Update server returned HTTP ${status}.`));
          return;
        }
        const total = Number(res.headers['content-length']) || 0;
        if (total > maxBytes) {
          res.destroy();
          reject(new Error(`Update file exceeds maximum allowed size (${formatBytesShort(maxBytes)}).`));
          return;
        }
        const chunks = [];
        let received = 0;
        res.on('data', (chunk) => {
          received += chunk.length;
          if (received > maxBytes) {
            res.destroy();
            reject(new Error(`Update download exceeded size limit (${formatBytesShort(maxBytes)}).`));
            return;
          }
          chunks.push(chunk);
          if (onProgress) onProgress(received, total);
        });
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      });
      req.on('timeout', () => {
        req.destroy(new Error('Timed out connecting to GitHub Releases.'));
      });
      req.on('error', reject);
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
  const parent = path.dirname(dstDir);
  const stamp = `${process.pid}.${Date.now()}`;
  const tmpNew = `${dstDir}.new.${stamp}`;
  const tmpOld = `${dstDir}.old.${stamp}`;
  fs.mkdirSync(parent, { recursive: true });
  fs.rmSync(tmpNew, { recursive: true, force: true });
  fs.cpSync(srcDir, tmpNew, { recursive: true, dereference: false });
  if (fs.existsSync(dstDir)) {
    fs.rmSync(tmpOld, { recursive: true, force: true });
    fs.renameSync(dstDir, tmpOld);
  }
  try {
    fs.renameSync(tmpNew, dstDir);
  } catch (err) {
    if (fs.existsSync(tmpOld) && !fs.existsSync(dstDir)) {
      try { fs.renameSync(tmpOld, dstDir); } catch (_) {}
    }
    throw err;
  }
  fs.rmSync(tmpOld, { recursive: true, force: true });
}

function copyFileAtomic(srcFile, dstFile, mode) {
  const dir = path.dirname(dstFile);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${dstFile}.new.${process.pid}.${Date.now()}`;
  fs.copyFileSync(srcFile, tmp);
  if (mode) fs.chmodSync(tmp, mode);
  fs.renameSync(tmp, dstFile);
}

function acquireUpdateLock(lockFilePath) {
  fs.mkdirSync(path.dirname(lockFilePath), { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = fs.openSync(lockFilePath, 'wx');
      fs.writeFileSync(fd, `${process.pid}\n`);
      return fd;
    } catch (err) {
      if (!err || err.code !== 'EEXIST') throw err;
      // Check if lock belongs to a dead PID (stale lock recovery)
      let stale = false;
      try {
        const pidTxt = fs.readFileSync(lockFilePath, 'utf8').trim();
        const pid = parseInt(pidTxt, 10);
        if (!Number.isFinite(pid) || pid <= 0) {
          const st = fs.statSync(lockFilePath);
          if (Date.now() - st.mtimeMs > 10 * 60 * 1000) stale = true;
        } else {
          try { process.kill(pid, 0); } catch (e) { if (e && e.code === 'ESRCH') stale = true; }
        }
      } catch (_) {
        stale = true;
      }
      if (stale && attempt === 0) {
        try { fs.rmSync(lockFilePath, { force: true }); } catch (_) {}
        continue;
      }
      return -1;
    }
  }
  return -1;
}

function releaseUpdateLock(fd, lockFilePath) {
  if (typeof fd === 'number' && fd >= 0) {
    try { fs.closeSync(fd); } catch (_) {}
    try { fs.rmSync(lockFilePath, { force: true }); } catch (_) {}
  }
}

let cachedUpdatePlan = null;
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
      : (plan.reason || '')
  });
  cachedUpdatePlan = result;
  return result;
}

async function checkDeltaUpdate() {
  const localMeta = readLocalBuildMeta();
  const { directManifestUrl, releaseApiUrl, releasePageUrl } = resolveManifestUrls(GITHUB_REPO);
  try {
    // 1. Primary path: Direct GitHub Releases CDN manifest (no 60 req/hr REST API rate limit!)
    try {
      const manifestBuf = await httpsGetBuffer(directManifestUrl, {
        maxBytes: MAX_MANIFEST_BYTES,
        accept: 'application/json'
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
      accept: 'application/vnd.github+json'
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
      accept: 'application/json'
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
  if (updateBusy) return { ok: false, error: 'An update is already in progress.' };
  updateBusy = true;
  let stageDir = '';
  let archivePath = '';
  let lockFd = -1;
  let engineStoppedForSwap = false;
  try {
    const plan = cachedUpdatePlan && cachedUpdatePlan.status === 'available' ? cachedUpdatePlan : await checkDeltaUpdate();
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

    const listRes = await execFilePromise('tar', ['-tzf', archivePath]);
    const entries = listRes.stdout.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const validList = validateArchiveEntries(entries);
    if (!validList.ok) throw new Error(validList.reason);

    sendToPage('xenUpdateProgress', { phase: 'installing', pct: 100, tier: plan.tier, label: 'Applying verified delta update...' });
    await execFilePromise('tar', ['-xzf', archivePath, '-C', extractDir, '--no-same-owner', '--no-same-permissions']);
    const treeCheck = verifyExtractedTreeConfinement(extractDir);
    if (!treeCheck.ok) throw new Error(treeCheck.reason);

    // For engine delta, cleanly await the running sidecar binary's exit before swapping XenSonar-Engine
    if (plan.tier === 'engine') {
      quitting = true;
      engineStoppedForSwap = true;
      await stopEngineAndWait(3000);
    }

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
      prevBuildId: plan.currentBuild,
      copyDirFn: copyDirAtomic,
      copyFileFn: copyFileAtomic
    });

    releaseUpdateLock(lockFd, updateLockPath);
    lockFd = -1;

    sendToPage('xenUpdateProgress', { phase: 'restarting', pct: 100, tier: plan.tier, label: 'Restarting XenSonar...' });
    setTimeout(() => relaunchXenSonar(), 250);
    return { ok: true, tier: plan.tier, version: plan.latestVersion, buildId: plan.latestBuild };
  } catch (err) {
    quitting = false;
    if (engineStoppedForSwap && !engineProc) {
      startEngine().catch((e) => xenLog(`engine restart after rollback failed: ${e && e.message || e}`));
    }
    sendToPage('xenUpdateProgress', { phase: 'error', pct: 0, label: String(err && err.message || err) });
    return { ok: false, error: String(err && err.message || err) };
  } finally {
    releaseUpdateLock(lockFd, updateLockPath);
    updateBusy = false;
    if (stageDir) {
      try { fs.rmSync(stageDir, { recursive: true, force: true }); } catch (_) {}
    }
  }
}

async function maybeOfferLinuxInstall() {
  if (IS_SELFTEST || process.platform !== 'linux') return;
  const portableDir = resolveInstallRootDir();
  const installSh = path.join(portableDir, 'install.sh');
  const hasInstallScript = fs.existsSync(installSh);
  const hasExistingInstall = fs.existsSync(path.join(installedAppDir, 'XenSonar'));

  let newVer = engineInfo && engineInfo.version ? String(engineInfo.version) : '';
  let newBuild = '';
  const verTxtPath = path.join(portableDir, 'VERSION.txt');
  if (fs.existsSync(verTxtPath)) {
    try {
      const parsed = parseVersionTxt(fs.readFileSync(verTxtPath, 'utf8'));
      if (parsed.version) newVer = parsed.version;
      if (parsed.buildId) newBuild = parsed.buildId;
    } catch (_) {}
  }
  const newLabel = newBuild && newBuild !== newVer ? `${newVer} (${newBuild})` : (newVer || 'new version');

  let oldLabel = '';
  if (hasExistingInstall) {
    const oldVer = (() => { try { return fs.readFileSync(path.join(installedAppDir, 'version.txt'), 'utf8').trim(); } catch (_) { return ''; } })();
    const oldBuild = (() => { try { return fs.readFileSync(path.join(installedAppDir, 'build.txt'), 'utf8').trim(); } catch (_) { return ''; } })();
    oldLabel = oldVer || 'earlier installation';
    if (oldBuild && oldBuild !== oldVer) oldLabel = `${oldLabel} (${oldBuild})`;
  }
  const declinedStamp = (() => { try { return fs.readFileSync(integrationDeclineFile, 'utf8').trim(); } catch (_) { return ''; } })();

  const offer = evaluatePortableInstallOffer({
    portableDir,
    installedAppDir,
    hasInstallScript,
    hasExistingInstall,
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
    try {
      const child = spawn('/usr/bin/env', ['bash', installSh, '--yes'], {
        detached: true,
        stdio: 'ignore',
        env: Object.assign({}, process.env, {
          XEN_REPLACE_WAIT_PID: String(process.pid)
        })
      });
      child.unref();
      quitting = true;
      stopEngine();
      app.exit(0);
    } catch (err) {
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

function createWindow(info) {
  const bounds = loadInitialBounds();
  const iconPath = resolveResource('Resources/icon.png');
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
    icon: iconPath || undefined,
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
  mainWindow = win;

  win.once('ready-to-show', () => {
    if (!win.isDestroyed()) win.show();
    if (!IS_SELFTEST && process.platform === 'linux') {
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
  }

  win.webContents.once('did-finish-load', () => {
    if (IS_SELFTEST) return;
    const resDir = resolveRuntimeResourcesDir();
    try {
      const committed = commitHealthyBootUpdate({ resDir });
      if (committed && committed.upgraded) {
        xenLog(`committed healthy update boot to v${committed.version} (${committed.buildId}, tier=${committed.tier})`);
        setTimeout(() => sendToPage('xenUpdateApplied', committed), 900).unref();
      }
    } catch (_) {}
    if (process.platform === 'linux' && canWriteDirectory(resDir)) {
      setTimeout(() => {
        const prefs = readJsonSafe(settingsPath, {});
        if (!shouldRunBackgroundCheck(prefs.lastUpdateCheckMs, Date.now())) return;
        prefs.lastUpdateCheckMs = Date.now();
        writeJsonSafe(settingsPath, prefs);
        checkDeltaUpdate().then((res) => {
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
        relaunchXenSonar({ XEN_UPDATE_ROLLBACK_ATTEMPTED: '1' });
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

function tryRollbackPendingUpdate(reason) {
  if (IS_SELFTEST || process.env.XEN_UPDATE_ROLLBACK_ATTEMPTED === '1') return false;
  const resDir = resolveRuntimeResourcesDir();
  const rootDir = resolveInstallRootDir();
  const pendingMarkerPath = path.join(resDir, '.pending-update.json');
  if (!fs.existsSync(pendingMarkerPath)) return false;
  try {
    const rb = rollbackUpdateTransaction({
      resDir,
      rootDir,
      backupDir: path.join(resDir, '.backup.prev'),
      pendingMarkerPath,
      copyDirFn: copyDirAtomic,
      copyFileFn: copyFileAtomic
    });
    if (rb && rb.rolledBack) {
      xenLog(`auto-rolled back pending update after "${reason}"; restored: ${(rb.restored || []).join(', ')}`);
      return true;
    }
  } catch (err) {
    xenLog(`rollback failed: ${err && err.message || err}`);
  }
  return false;
}

ipcMain.on('xen-bootstrap-sync', (event) => {
  event.returnValue = {
    token: engineInfo ? engineInfo.token : '',
    rootUrl: engineInfo ? engineInfo.rootUrl : '',
    url: engineInfo ? engineInfo.url : '',
    selfTest: IS_SELFTEST,
    webAudio: currentWebAudioState(),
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
  if (name === 'xenRestart') {
    relaunchXenSonar();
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

ipcMain.handle('xen-save-file', async (_event, { name, bytes, headers }) => {
  const safeName = sanitizeFileName(name);
  const buf = Buffer.from(bytes || []);
  const selftestMode = Boolean(headers && Object.keys(headers).some((k) => k.toLowerCase() === 'x-xen-selftest' && String(headers[k]) === '1'));
  if (selftestMode && IS_SELFTEST) {
    return { ok: true, cancelled: false, selftest: true, name: safeName, bytes: buf.length };
  }
  const prefs = readJsonSafe(settingsPath, {});
  const downloadsDir = app.getPath('downloads');
  const startDir = prefs.lastSaveDir && fs.existsSync(prefs.lastSaveDir) ? prefs.lastSaveDir : downloadsDir;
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
  if (appNapBlockerId >= 0 && powerSaveBlocker && powerSaveBlocker.isStarted(appNapBlockerId)) {
    try { powerSaveBlocker.stop(appNapBlockerId); } catch (_) {}
    appNapBlockerId = -1;
  }
  stopEngine();
});

app.on('window-all-closed', () => {
  quitting = true;
  stopEngine();
  app.quit();
});

app.whenReady().then(async () => {
  if (!singleInstanceOk) return;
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
      relaunchXenSonar({ XEN_UPDATE_ROLLBACK_ATTEMPTED: '1' });
      return;
    }
    if (!IS_SELFTEST) {
      dialog.showErrorBox('XenSonar Startup Error', String(err && err.message || err));
    }
    stopEngine();
    app.exit(1);
  }
});
