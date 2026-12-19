'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const GITHUB_REPO = 'SwapticXaos/Xensonar';
const ALLOWED_UPDATE_HOSTS = new Set([
  'api.github.com',
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com'
]);

const BUFFER_PRESETS = Object.freeze([
  Object.freeze({ frames: 256, pipewire: '256/48000', pulseMs: 12, latencySec: 0.02, label: '256 (5 ms)' }),
  Object.freeze({ frames: 512, pipewire: '512/48000', pulseMs: 25, latencySec: 0.04, label: '512 (11 ms)' }),
  Object.freeze({ frames: 1024, pipewire: '1024/48000', pulseMs: 45, latencySec: 0.08, label: '1024 (21 ms)' }),
  Object.freeze({ frames: 2048, pipewire: '2048/48000', pulseMs: 85, latencySec: 0.15, label: '2048 (43 ms)' })
]);

const DEFAULT_BUFFER_FRAMES = 512;
const BUFFER_STEPS = Object.freeze(BUFFER_PRESETS.map((p) => p.frames));

const MAX_MANIFEST_BYTES = 256 * 1024;
const MAX_WEB_DELTA_BYTES = 16 * 1024 * 1024;
const MAX_ENGINE_DELTA_BYTES = 64 * 1024 * 1024;

function normalizeBufferFrames(input) {
  const n = Number(input);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_BUFFER_FRAMES;
  // Support legacy ms values (10/15/30/60) gracefully by mapping to nearest frame preset
  if (n <= 100) {
    if (n <= 14) return 256;
    if (n <= 30) return 512;
    if (n <= 55) return 1024;
    return 2048;
  }
  let best = BUFFER_PRESETS[1];
  let bestDist = Math.abs(best.frames - n);
  for (const preset of BUFFER_PRESETS) {
    const dist = Math.abs(preset.frames - n);
    if (dist < bestDist) {
      best = preset;
      bestDist = dist;
    }
  }
  return best.frames;
}

function getBufferPreset(frames) {
  const norm = normalizeBufferFrames(frames);
  return BUFFER_PRESETS.find((p) => p.frames === norm) || BUFFER_PRESETS[1];
}

function buildWebAudioState(activeFrames, savedFrames, opts = {}) {
  const active = getBufferPreset(activeFrames);
  const saved = getBufferPreset(savedFrames);
  return {
    available: true,
    mode: 'chromium',
    bufferFrames: active.frames,
    savedFrames: saved.frames,
    bufferMs: active.pulseMs,
    savedMs: saved.pulseMs,
    latencySec: saved.latencySec,
    activeLatencySec: active.latencySec,
    pipewireLatency: saved.pipewire,
    steps: [...BUFFER_STEPS],
    presets: BUFFER_PRESETS.map((p) => ({
      frames: p.frames,
      ms: p.pulseMs,
      approxMs: Math.round((p.frames / 48) * 10) / 10,
      latencySec: p.latencySec,
      label: p.label
    })),
    confirmedSink: Boolean(opts.confirmedSink),
    restartNeeded: active.frames !== saved.frames
  };
}

function isAllowedUpdateUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch (_) {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_UPDATE_HOSTS.has(host)) return false;
  if (parsed.port && parsed.port !== '443') return false;
  return true;
}

function isValidSha256(hex) {
  return typeof hex === 'string' && /^[0-9a-f]{64}$/i.test(hex.trim());
}

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex').toLowerCase();
}

// Linux flock is associated with the open file description, not the helper PID.
// Pass the already-open descriptor as fd 3; after flock exits, this process
// retains the same locked description until close. Never unlink the lock inode.
function acquireUpdateLock(lockFilePath) {
  fs.mkdirSync(path.dirname(lockFilePath), { recursive: true });
  const fd = fs.openSync(lockFilePath, fs.constants.O_CREAT | fs.constants.O_RDWR | fs.constants.O_NOFOLLOW, 0o600);
  try {
    const result = spawnSync('flock', ['-n', '-E', '75', '3'], {
      stdio: ['ignore', 'ignore', 'pipe', fd], encoding: 'utf8', timeout: 5000
    });
    if (result.error) throw new Error('Cannot acquire XenSonar update lock: ' + result.error.message);
    if (result.status === 0) return fd;
    if (result.status === 75) { fs.closeSync(fd); return -1; }
    throw new Error('Cannot acquire XenSonar update lock: ' + (String(result.stderr || '').trim() || result.signal || result.status));
  } catch (err) {
    fs.closeSync(fd);
    throw err;
  }
}

function releaseUpdateLock(fd) {
  if (typeof fd === 'number' && fd >= 0) fs.closeSync(fd);
}

function parseVersionTxt(text) {
  const out = { version: '', buildId: '', electronVersion: '', engineAbiHash: '' };
  if (typeof text !== 'string') return out;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (key === 'VERSION') out.version = val;
    else if (key === 'BUILD_ID') out.buildId = val;
    else if (key === 'ELECTRON_VERSION') out.electronVersion = val;
    else if (key === 'ENGINE_ABI_HASH') out.engineAbiHash = val;
  }
  return out;
}

function parseSemverParts(v) {
  const m = String(v || '').trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

function compareSemver(a, b) {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) return null;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}

function parseDatedBuildOrder(buildId) {
  // Format: YYYYMMDD.HHMM.rNNN.<sha> (optionally without .rNNN)
  const m = String(buildId || '').trim().match(/^(\d{8})\.(\d{4})(?:\.r(\d+))?(?:\.|$)/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : -1];
}

function parseNumericBuildOrder(buildId) {
  // Format: build-107, r210, smoke.1, or trailing .rNNN
  const s = String(buildId || '').trim();
  if (!s) return null;
  const runMatch = s.match(/(?:^|\.)r(\d+)(?:\.|$)/i);
  if (runMatch) return Number(runMatch[1]);
  const numMatch = s.match(/^(?:build|rev|rel|v)?[-._]?(\d+)$/i);
  if (numMatch) return Number(numMatch[1]);
  return null;
}

function compareVersionOrder(localMeta, remoteManifest) {
  const sv = compareSemver(localMeta && localMeta.version, remoteManifest && remoteManifest.version);
  if (sv !== null && sv !== 0) return sv;
  const lbRaw = String((localMeta && localMeta.buildId) || '').trim();
  const rbRaw = String((remoteManifest && remoteManifest.buildId) || '').trim();
  if (lbRaw && rbRaw && lbRaw === rbRaw) return 0;
  const lb = parseDatedBuildOrder(lbRaw);
  const rb = parseDatedBuildOrder(rbRaw);
  if (lb && rb) {
    // When both builds carry a monotonic CI run number (rNNN), prefer comparing run numbers
    // if timestamps match or are close, while preserving chronological date/time ordering.
    for (let i = 0; i < 3; i++) {
      if (lb[i] !== rb[i]) return lb[i] < rb[i] ? -1 : 1;
    }
    return 0;
  }
  const ln = parseNumericBuildOrder(lbRaw);
  const rn = parseNumericBuildOrder(rbRaw);
  if (ln !== null && rn !== null) {
    if (ln !== rn) return ln < rn ? -1 : 1;
    return 0;
  }
  return null;
}

function planDeltaUpdate(localMeta, remoteManifest) {
  const local = localMeta || {};
  const remote = remoteManifest || {};
  if (remote.schemaVersion !== undefined && remote.schemaVersion !== null && Number(remote.schemaVersion) !== 1) {
    return {
      status: 'error',
      error: `Unsupported update manifest schemaVersion (${remote.schemaVersion}). Please download the latest release manually.`
    };
  }
  const localBuild = String(local.buildId || local.version || '').trim();
  const remoteBuild = String(remote.buildId || remote.version || '').trim();
  const remoteVer = String(remote.version || '').trim();

  if (!remoteBuild) {
    return { status: 'error', error: 'Invalid update manifest (missing buildId).' };
  }
  if (localBuild && localBuild === remoteBuild) {
    return {
      status: 'up-to-date',
      currentVersion: String(local.version || ''),
      currentBuild: localBuild,
      latestVersion: remoteVer,
      latestBuild: remoteBuild
    };
  }
  const order = compareVersionOrder(local, remote);
  if (order !== null && order >= 0) {
    const isDowngrade = order > 0;
    return {
      status: 'up-to-date',
      downgradeBlocked: isDowngrade,
      sameOrderBlocked: !isDowngrade,
      currentVersion: String(local.version || ''),
      currentBuild: localBuild,
      latestVersion: remoteVer,
      latestBuild: remoteBuild,
      note: isDowngrade
        ? `Installed build (${localBuild || local.version}) is newer than the published release (${remoteBuild || remoteVer}).`
        : `Installed build (${localBuild || local.version}) matches the published release version (${remoteBuild || remoteVer}).`
    };
  }
  // Strict monotonicity guard: never treat an incomparable differing buildId on the same semver as "newer".
  const sv = compareSemver(local.version, remoteVer);
  if (order === null && localBuild && sv === 0) {
    return {
      status: 'up-to-date',
      incomparableBlocked: true,
      currentVersion: String(local.version || ''),
      currentBuild: localBuild,
      latestVersion: remoteVer,
      latestBuild: remoteBuild,
      note: `Installed build (${localBuild}) cannot be verified as older than published build (${remoteBuild}); refusing speculative overwrite.`
    };
  }

  const localElectron = String(local.electronVersion || '').trim();
  const remoteElectron = String(remote.electronVersion || '').trim();
  const electronMatches = Boolean(localElectron && remoteElectron && localElectron === remoteElectron);

  const localAbi = String(local.engineAbiHash || '').trim();
  const remoteAbi = String(remote.engineAbiHash || '').trim();
  const engineAbiMatches = Boolean(electronMatches && localAbi && remoteAbi && localAbi === remoteAbi);

  const webAsset = remote.webAsset && isValidSha256(remote.webAsset.sha256) ? remote.webAsset : null;
  const engineAsset = remote.engineAsset && isValidSha256(remote.engineAsset.sha256) ? remote.engineAsset : null;
  const fullAsset = remote.fullAsset && isValidSha256(remote.fullAsset.sha256) ? remote.fullAsset : null;

  if (engineAbiMatches && webAsset && webAsset.name) {
    return {
      status: 'available',
      tier: 'web',
      tierLabel: 'Web & UI Delta (reuses Chromium + Engine)',
      canAutoApply: true,
      asset: webAsset,
      maxBytes: MAX_WEB_DELTA_BYTES,
      currentVersion: String(local.version || ''),
      currentBuild: localBuild,
      latestVersion: remoteVer,
      latestBuild: remoteBuild
    };
  }

  if (electronMatches && engineAsset && engineAsset.name) {
    return {
      status: 'available',
      tier: 'engine',
      tierLabel: 'Engine & App Delta (reuses Chromium runtime)',
      canAutoApply: true,
      asset: engineAsset,
      maxBytes: MAX_ENGINE_DELTA_BYTES,
      currentVersion: String(local.version || ''),
      currentBuild: localBuild,
      latestVersion: remoteVer,
      latestBuild: remoteBuild
    };
  }

  return {
    status: 'available',
    tier: 'full',
    tierLabel: electronMatches ? 'Full Package' : 'Full Runtime Update (new Chromium/Electron)',
    canAutoApply: false,
    asset: fullAsset,
    currentVersion: String(local.version || ''),
    currentBuild: localBuild,
    latestVersion: remoteVer,
    latestBuild: remoteBuild,
    reason: !electronMatches
      ? `Chromium runtime changed (${localElectron || 'unknown'} -> ${remoteElectron || 'unknown'}).`
      : 'No delta package found in release.'
  };
}

const ALLOWED_ARCHIVE_TOP_FILES = new Set(['VERSION.txt', 'XenSonar', 'xensonar.png', 'build-meta.json']);
const ALLOWED_ARCHIVE_PREFIXES = ['app/', 'engine/', 'web/'];

function validateArchiveEntry(rawEntry) {
  if (typeof rawEntry !== 'string') return { ok: false, reason: 'non-string entry' };
  const trimmed = rawEntry.trim();
  if (!trimmed) return { ok: false, reason: 'empty entry' };
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return { ok: false, reason: 'control character' };
  let normalized = trimmed.replace(/^\.\//, '');
  if (!normalized || normalized === '.') return { ok: true, skip: true };
  if (normalized.startsWith('/') || normalized.startsWith('\\') || normalized.includes('\\')) {
    return { ok: false, reason: 'absolute or backslash path' };
  }
  const segments = normalized.split('/').filter((s) => s.length > 0);
  if (segments.some((s) => s === '..' || s === '.')) {
    return { ok: false, reason: 'path traversal segment' };
  }
  const clean = segments.join('/');
  const isDir = trimmed.endsWith('/');
  if (isDir) {
    if (ALLOWED_ARCHIVE_PREFIXES.some((p) => (clean + '/').startsWith(p) || p === clean + '/')) {
      return { ok: true, normalized: clean, isDir: true };
    }
    return { ok: false, reason: 'disallowed directory: ' + clean };
  }
  if (ALLOWED_ARCHIVE_TOP_FILES.has(clean)) {
    return { ok: true, normalized: clean, isDir: false };
  }
  if (ALLOWED_ARCHIVE_PREFIXES.some((p) => clean.startsWith(p))) {
    if (clean.startsWith('engine/') && clean !== 'engine/XenSonar-Engine') {
      return { ok: false, reason: 'unexpected engine file: ' + clean };
    }
    if (clean.startsWith('web/') && clean !== 'web/index.html' && clean !== 'web/build-meta.json') {
      return { ok: false, reason: 'unexpected web file: ' + clean };
    }
    return { ok: true, normalized: clean, isDir: false };
  }
  return { ok: false, reason: 'disallowed file: ' + clean };
}

function validateArchiveEntries(entries) {
  if (!Array.isArray(entries) || entries.length === 0) {
    return { ok: false, reason: 'Archive is empty.' };
  }
  const files = [];
  for (const entry of entries) {
    const res = validateArchiveEntry(entry);
    if (!res.ok) return { ok: false, reason: `Unsafe archive entry "${entry}": ${res.reason}` };
    if (!res.skip && !res.isDir) files.push(res.normalized);
  }
  if (files.length === 0) {
    return { ok: false, reason: 'Archive contains no files.' };
  }
  return { ok: true, files };
}

function validateTarVerboseEntries(lines) {
  if (!Array.isArray(lines) || lines.length === 0) {
    return { ok: false, reason: 'Archive listing is empty.' };
  }
  const paths = [];
  for (const rawLine of lines) {
    const line = String(rawLine || '').trim();
    if (!line) continue;
    const typeChar = line[0];
    if (typeChar !== '-' && typeChar !== 'd') {
      return { ok: false, reason: `Unsafe tar entry type "${typeChar}" in line: ${line.slice(0, 120)}` };
    }
    // GNU/BSD tar -tvzf columns: perms owner/group size date time path (possibly with spaces)
    const m = line.match(/^[d-][rwxstST-]{9}[+@.]?\s+\S+\s+\d+\s+\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(?::\d{2})?\s+(.+)$/)
      || line.match(/^[d-][rwxstST-]{9}[+@.]?\s+\d+\s+\S+\s+\S+\s+\d+\s+\S+\s+\S+\s+\S+\s+(.+)$/);
    if (!m || !m[1]) {
      return { ok: false, reason: `Unparseable tar verbose entry: ${line.slice(0, 120)}` };
    }
    const entryPath = m[1];
    if (entryPath.includes(' -> ') || entryPath.includes(' link to ')) {
      return { ok: false, reason: `Symlink/hardlink target not permitted: ${entryPath}` };
    }
    paths.push(entryPath);
  }
  return validateArchiveEntries(paths);
}

function verifyExtractedTreeConfinement(baseDir) {
  const resolvedBase = path.resolve(baseDir);
  const stack = [resolvedBase];
  const files = [];
  while (stack.length > 0) {
    const dir = stack.pop();
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.resolve(dir, ent.name);
      if (!full.startsWith(resolvedBase + path.sep)) {
        return { ok: false, reason: `Path escaped staging directory: ${full}` };
      }
      const lst = fs.lstatSync(full);
      if (lst.isSymbolicLink()) {
        return { ok: false, reason: `Symlinks are not permitted in update archives: ${ent.name}` };
      }
      if (lst.isDirectory()) {
        stack.push(full);
      } else if (lst.isFile()) {
        if (typeof lst.nlink === 'number' && lst.nlink > 1) {
          return { ok: false, reason: `Hardlinks are not permitted in update archives: ${ent.name}` };
        }
        files.push(path.relative(resolvedBase, full).split(path.sep).join('/'));
      } else {
        return { ok: false, reason: `Special file not permitted in update archive: ${ent.name}` };
      }
    }
  }
  return { ok: true, files };
}

function validateExtractedTierFiles(tier, extractDir) {
  const dir = path.resolve(String(extractDir || ''));
  if (tier === 'web') {
    const idx = path.join(dir, 'web', 'index.html');
    if (!fs.existsSync(idx) || fs.statSync(idx).size === 0) {
      return { ok: false, reason: 'Web delta archive is missing a valid web/index.html.' };
    }
  } else if (tier === 'engine') {
    const eng = path.join(dir, 'engine', 'XenSonar-Engine');
    if (!fs.existsSync(eng) || fs.statSync(eng).size === 0) {
      return { ok: false, reason: 'Engine delta archive is missing a valid engine/XenSonar-Engine.' };
    }
  } else {
    return { ok: false, reason: `Unsupported delta update tier: ${tier || 'unknown'}` };
  }
  const appDir = path.join(dir, 'app');
  if (fs.existsSync(appDir)) {
    const mainJs = path.join(appDir, 'main.js');
    if (!fs.existsSync(mainJs) || fs.statSync(mainJs).size === 0) {
      return { ok: false, reason: 'Delta archive includes app/ but is missing app/main.js.' };
    }
  }
  return { ok: true };
}

function evaluatePortableInstallOffer(opts = {}) {
  const portableDir = opts.portableDir ? path.resolve(opts.portableDir) : '';
  const installedAppDir = opts.installedAppDir ? path.resolve(opts.installedAppDir) : '';
  if (!portableDir || !installedAppDir) return { shouldOffer: false, reason: 'missing-paths' };
  if (portableDir === '/opt/xensonar' || portableDir.startsWith('/opt/xensonar' + path.sep) || portableDir.startsWith('/usr/')) {
    return { shouldOffer: false, reason: 'system-install' };
  }
  if (portableDir === installedAppDir || portableDir.startsWith(installedAppDir + path.sep)) {
    return { shouldOffer: false, reason: 'already-installed-location' };
  }
  if (!opts.hasInstallScript) {
    return { shouldOffer: false, reason: 'no-install-script' };
  }
  const newVersion = String(opts.newVersion || '').trim();
  const newBuild = String(opts.newBuild || opts.newVersion || '').trim();
  const oldVersion = String(opts.oldVersion || '').trim();
  const oldBuild = String(opts.oldBuild || '').trim();
  const declinedStamp = String(opts.declinedStamp || '').trim();
  if (declinedStamp && newBuild && declinedStamp === newBuild) {
    return { shouldOffer: false, reason: 'declined-for-build' };
  }
  const hasExisting = Boolean(opts.hasExistingInstall);
  if (hasExisting) {
    if (oldBuild && newBuild && oldBuild === newBuild) {
      return { shouldOffer: false, reason: 'already-installed-same-build' };
    }
    const existingOrder = compareVersionOrder(
      { version: oldVersion, buildId: oldBuild },
      { version: newVersion, buildId: newBuild }
    );
    // Never offer "Replace" when the installed copy is already newer or equal (prevents downgrade/delta loop!).
    if (existingOrder !== null && existingOrder >= 0) {
      return {
        shouldOffer: false,
        reason: existingOrder > 0 ? 'installed-is-newer' : 'installed-is-equal'
      };
    }
  }
  const oldLabel = String(opts.oldLabel || '').trim() || 'earlier installation';
  const newLabel = String(opts.newLabel || opts.newVersion || 'new version').trim();
  return {
    shouldOffer: true,
    hasExisting,
    oldLabel,
    newLabel,
    newBuild,
    title: hasExisting ? 'Update XenSonar in your applications?' : 'Install XenSonar?',
    okLabel: hasExisting ? 'Replace' : 'Install'
  };
}

const DEFAULT_UPDATE_CHECK_INTERVAL_MS = 24 * 3600 * 1000;

function resolveManifestUrls(repo = GITHUB_REPO) {
  const cleanRepo = String(repo || GITHUB_REPO).trim().replace(/^\/+|\/+$/g, '');
  return {
    directManifestUrl: `https://github.com/${cleanRepo}/releases/latest/download/update-manifest.json`,
    releaseApiUrl: `https://api.github.com/repos/${cleanRepo}/releases/latest`,
    releasePageUrl: `https://github.com/${cleanRepo}/releases/latest`
  };
}

function buildDirectAssetUrl(repo, assetName, tag = '') {
  const cleanRepo = String(repo || GITHUB_REPO).trim().replace(/^\/+|\/+$/g, '');
  const cleanAsset = String(assetName || '').trim();
  if (!cleanAsset || cleanAsset.includes('/') || cleanAsset.includes('\\') || cleanAsset.includes('..')) {
    return '';
  }
  const encodedAsset = encodeURIComponent(cleanAsset);
  const cleanTag = String(tag || '').trim();
  const url = cleanTag
    ? `https://github.com/${cleanRepo}/releases/download/${encodeURIComponent(cleanTag)}/${encodedAsset}`
    : `https://github.com/${cleanRepo}/releases/latest/download/${encodedAsset}`;
  return isAllowedUpdateUrl(url) ? url : '';
}

function shouldRunBackgroundCheck(lastCheckedMs, nowMs = Date.now(), intervalMs = DEFAULT_UPDATE_CHECK_INTERVAL_MS) {
  const now = Number(nowMs);
  const interval = Number(intervalMs);
  if (!Number.isFinite(now) || !Number.isFinite(interval) || interval <= 0) return false;
  const last = Number(lastCheckedMs);
  if (!Number.isFinite(last) || last <= 0) return true;
  return (now - last) >= interval;
}

function writeFileAtomic(dstFile, content, mode) {
  const dir = path.dirname(dstFile);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${dstFile}.new.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
  try {
    fs.writeFileSync(tmp, content);
    if (mode) fs.chmodSync(tmp, mode);
    fs.renameSync(tmp, dstFile);
  } catch (err) {
    try { fs.rmSync(tmp, { force: true }); } catch (_) {}
    throw err;
  }
}

function defaultCopyDirAtomic(srcDir, dstDir) {
  const parent = path.dirname(dstDir);
  const stamp = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
  const tmpNew = `${dstDir}.new.${stamp}`;
  const tmpOld = `${dstDir}.old.${stamp}`;
  fs.mkdirSync(parent, { recursive: true });
  fs.rmSync(tmpNew, { recursive: true, force: true });
  try {
    fs.cpSync(srcDir, tmpNew, { recursive: true, dereference: false });
  } catch (err) {
    try { fs.rmSync(tmpNew, { recursive: true, force: true }); } catch (_) {}
    throw err;
  }
  let movedOld = false;
  if (fs.existsSync(dstDir)) {
    fs.rmSync(tmpOld, { recursive: true, force: true });
    try {
      fs.renameSync(dstDir, tmpOld);
      movedOld = true;
    } catch (err) {
      try { fs.rmSync(tmpNew, { recursive: true, force: true }); } catch (_) {}
      throw err;
    }
  }
  try {
    fs.renameSync(tmpNew, dstDir);
  } catch (err) {
    try { fs.rmSync(tmpNew, { recursive: true, force: true }); } catch (_) {}
    if (movedOld && fs.existsSync(tmpOld) && !fs.existsSync(dstDir)) {
      try { fs.renameSync(tmpOld, dstDir); } catch (_) {}
    }
    throw err;
  }
  if (movedOld) {
    try { fs.rmSync(tmpOld, { recursive: true, force: true }); } catch (_) {}
  }
}

function defaultCopyFileAtomic(srcFile, dstFile, mode) {
  const dir = path.dirname(dstFile);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${dstFile}.new.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
  try {
    fs.copyFileSync(srcFile, tmp);
    if (mode) fs.chmodSync(tmp, mode);
    fs.renameSync(tmp, dstFile);
  } catch (err) {
    try { fs.rmSync(tmp, { force: true }); } catch (_) {}
    throw err;
  }
}

// Space-safe restore: prefers same-filesystem rename (zero extra disk blocks even under ENOSPC),
// falling back to atomic copy only on EXDEV or when custom copyDirFn/copyFileFn hooks are provided.
function restoreTargetFromBackup(kind, backupPath, targetPath, mode, useCustomCopy, copyDirFn, copyFileFn) {
  if (!useCustomCopy) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    if (kind === 'file') {
      try {
        if (mode) fs.chmodSync(backupPath, mode);
        fs.renameSync(backupPath, targetPath);
        return;
      } catch (err) {
        if (!err || err.code !== 'EXDEV') {
          // Fall through to copy attempt only if rename failed due to cross-device or busy target
        }
      }
    } else if (kind === 'dir') {
      const stamp = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}`;
      const tmpBroken = `${targetPath}.broken.${stamp}`;
      let movedBroken = false;
      try {
        if (fs.existsSync(targetPath)) {
          fs.renameSync(targetPath, tmpBroken);
          movedBroken = true;
        }
        fs.renameSync(backupPath, targetPath);
        if (movedBroken) {
          try { fs.rmSync(tmpBroken, { recursive: true, force: true }); } catch (_) {}
        }
        return;
      } catch (err) {
        if (movedBroken && fs.existsSync(tmpBroken) && !fs.existsSync(targetPath)) {
          try { fs.renameSync(tmpBroken, targetPath); } catch (_) {}
        }
        if (!err || err.code !== 'EXDEV') throw err;
      }
    }
  }
  if (kind === 'dir') copyDirFn(backupPath, targetPath);
  else copyFileFn(backupPath, targetPath, mode || undefined);
}

function rollbackUpdateTransaction(opts = {}) {
  const resDir = opts.resDir ? path.resolve(opts.resDir) : '';
  const rootDir = opts.rootDir ? path.resolve(opts.rootDir) : '';
  const backupDir = opts.backupDir ? path.resolve(opts.backupDir) : (resDir ? path.join(resDir, '.backup.prev') : '');
  const pendingMarkerPath = opts.pendingMarkerPath
    ? path.resolve(opts.pendingMarkerPath)
    : (resDir ? path.join(resDir, '.pending-update.json') : '');
  const useCustomCopy = typeof opts.copyDirFn === 'function' || typeof opts.copyFileFn === 'function';
  const copyDirFn = typeof opts.copyDirFn === 'function' ? opts.copyDirFn : defaultCopyDirAtomic;
  const copyFileFn = typeof opts.copyFileFn === 'function' ? opts.copyFileFn : defaultCopyFileAtomic;

  let marker = null;
  if (pendingMarkerPath && fs.existsSync(pendingMarkerPath)) {
    try { marker = JSON.parse(fs.readFileSync(pendingMarkerPath, 'utf8')); } catch (_) {}
  }
  const hasBackup = Boolean(backupDir && fs.existsSync(backupDir));
  if (!marker && !hasBackup) {
    return { rolledBack: false, restored: [], errors: [] };
  }

  const restored = [];
  const errors = [];
  const entries = Array.isArray(marker && marker.targets) ? marker.targets : [];
  for (const item of entries) {
    if (!item || !item.targetPath || !item.backupRel) continue;
    const backupPath = path.join(backupDir, item.backupRel);
    try {
      if (item.existed) {
        if ((item.kind === 'dir' || item.kind === 'file') && fs.existsSync(backupPath)) {
          restoreTargetFromBackup(item.kind, backupPath, item.targetPath, item.mode || undefined, useCustomCopy, copyDirFn, copyFileFn);
          restored.push(item.key);
        } else {
          errors.push(`missing backup for ${item.key}`);
        }
      } else if (fs.existsSync(item.targetPath)) {
        fs.rmSync(item.targetPath, { recursive: true, force: true });
        restored.push(`removed:${item.key}`);
      }
    } catch (err) {
      errors.push(`${item.key}: ${String(err && err.message || err)}`);
    }
  }

  // Fallback restore if marker was missing or truncated
  if (entries.length === 0 && hasBackup && resDir) {
    const fallbacks = [
      { kind: 'dir', rel: 'res/web', dst: path.join(resDir, 'web'), key: 'web' },
      { kind: 'file', rel: 'res/engine/XenSonar-Engine', dst: path.join(resDir, 'engine', 'XenSonar-Engine'), mode: 0o755, key: 'engine' },
      { kind: 'dir', rel: 'res/app', dst: path.join(resDir, 'app'), key: 'app' },
      ...(rootDir ? [
        { kind: 'file', rel: 'root/XenSonar', dst: path.join(rootDir, 'XenSonar'), mode: 0o755, key: 'launcher' },
        { kind: 'file', rel: 'root/xensonar.png', dst: path.join(rootDir, 'xensonar.png'), key: 'icon' },
        { kind: 'file', rel: 'root/VERSION.txt', dst: path.join(rootDir, 'VERSION.txt'), key: 'versionTxt' },
        { kind: 'file', rel: 'root/version.txt', dst: path.join(rootDir, 'version.txt'), key: 'version' },
        { kind: 'file', rel: 'root/build.txt', dst: path.join(rootDir, 'build.txt'), key: 'build' }
      ] : [])
    ];
    for (const fb of fallbacks) {
      const bp = path.join(backupDir, fb.rel);
      if (!fs.existsSync(bp)) continue;
      try {
        restoreTargetFromBackup(fb.kind, bp, fb.dst, fb.mode || undefined, useCustomCopy, copyDirFn, copyFileFn);
        restored.push(fb.key);
      } catch (err) {
        errors.push(`${fb.key}: ${String(err && err.message || err)}`);
      }
    }
  }

  // Preserve backup & marker if ANY restore step failed so a later recovery attempt still has the backup!
  if (errors.length === 0) {
    try { if (pendingMarkerPath) fs.rmSync(pendingMarkerPath, { force: true }); } catch (_) {}
    try { if (backupDir) fs.rmSync(backupDir, { recursive: true, force: true }); } catch (_) {}
  }

  return {
    rolledBack: errors.length === 0 && restored.length > 0,
    partial: errors.length > 0 && restored.length > 0,
    restored,
    errors,
    prevVersion: String((marker && marker.prevVersion) || ''),
    prevBuildId: String((marker && marker.prevBuildId) || ''),
    failedVersion: String((marker && marker.version) || ''),
    failedBuildId: String((marker && marker.buildId) || '')
  };
}

function applyStagedUpdateTransaction(opts = {}) {
  const tier = String(opts.tier || '').trim();
  const extractDir = path.resolve(String(opts.extractDir || ''));
  const resDir = path.resolve(String(opts.resDir || ''));
  const rootDir = opts.rootDir ? path.resolve(String(opts.rootDir)) : '';
  const canWriteRoot = opts.canWriteRoot !== undefined ? Boolean(opts.canWriteRoot) : Boolean(rootDir);
  const backupDir = opts.backupDir ? path.resolve(opts.backupDir) : path.join(resDir, '.backup.prev');
  const pendingMarkerPath = opts.pendingMarkerPath
    ? path.resolve(opts.pendingMarkerPath)
    : path.join(resDir, '.pending-update.json');
  const copyDirFn = typeof opts.copyDirFn === 'function' ? opts.copyDirFn : defaultCopyDirAtomic;
  const copyFileFn = typeof opts.copyFileFn === 'function' ? opts.copyFileFn : defaultCopyFileAtomic;

  const tierCheck = validateExtractedTierFiles(tier, extractDir);
  if (!tierCheck.ok) {
    throw new Error(tierCheck.reason);
  }

  const operations = [];
  const targets = [];

  const registerTarget = (key, kind, targetPath, backupRel, mode) => {
    const existed = fs.existsSync(targetPath);
    targets.push({ key, kind, targetPath, backupRel, existed, mode: mode || 0 });
  };

  if (tier === 'engine') {
    const newEngine = path.join(extractDir, 'engine', 'XenSonar-Engine');
    const dstEngine = path.join(resDir, 'engine', 'XenSonar-Engine');
    registerTarget('engine', 'file', dstEngine, 'res/engine/XenSonar-Engine', 0o755);
    operations.push(() => copyFileFn(newEngine, dstEngine, 0o755));
    const dstWeb = path.join(resDir, 'web');
    registerTarget('web', 'dir', dstWeb, 'res/web', 0);
    operations.push(() => fs.rmSync(dstWeb, { recursive: true, force: true }));
  } else if (tier === 'web') {
    const newWeb = path.join(extractDir, 'web');
    const dstWeb = path.join(resDir, 'web');
    registerTarget('web', 'dir', dstWeb, 'res/web', 0);
    operations.push(() => copyDirFn(newWeb, dstWeb));
  } else {
    throw new Error(`Unsupported delta update tier: ${tier || 'unknown'}`);
  }

  const newApp = path.join(extractDir, 'app');
  if (fs.existsSync(newApp)) {
    const dstApp = path.join(resDir, 'app');
    registerTarget('app', 'dir', dstApp, 'res/app', 0);
    operations.push(() => copyDirFn(newApp, dstApp));
  }

  if (rootDir && canWriteRoot) {
    const newLauncher = path.join(extractDir, 'XenSonar');
    if (fs.existsSync(newLauncher)) {
      const dstLauncher = path.join(rootDir, 'XenSonar');
      registerTarget('launcher', 'file', dstLauncher, 'root/XenSonar', 0o755);
      operations.push(() => copyFileFn(newLauncher, dstLauncher, 0o755));
    }
    const newIcon = path.join(extractDir, 'xensonar.png');
    if (fs.existsSync(newIcon)) {
      const dstIcon = path.join(rootDir, 'xensonar.png');
      registerTarget('icon', 'file', dstIcon, 'root/xensonar.png', 0);
      operations.push(() => copyFileFn(newIcon, dstIcon));
    }
    const newVersionTxt = path.join(extractDir, 'VERSION.txt');
    const hasManifestStamp = Boolean(opts.version || opts.buildId);
    if (fs.existsSync(newVersionTxt) || hasManifestStamp) {
      const dstVerTxt = path.join(rootDir, 'VERSION.txt');
      const dstVer = path.join(rootDir, 'version.txt');
      const dstBuild = path.join(rootDir, 'build.txt');
      registerTarget('versionTxt', 'file', dstVerTxt, 'root/VERSION.txt', 0);
      registerTarget('version', 'file', dstVer, 'root/version.txt', 0);
      registerTarget('build', 'file', dstBuild, 'root/build.txt', 0);
      operations.push(() => {
        let parsed = {};
        if (fs.existsSync(newVersionTxt)) {
          copyFileFn(newVersionTxt, dstVerTxt);
          parsed = parseVersionTxt(fs.readFileSync(newVersionTxt, 'utf8'));
        }
        const finalVer = String(opts.version || parsed.version || '').trim();
        const finalBuild = String(opts.buildId || parsed.buildId || '').trim();
        if (finalVer) writeFileAtomic(dstVer, `${finalVer}\n`);
        if (finalBuild) writeFileAtomic(dstBuild, `${finalBuild}\n`);
      });
    }
  }

  // Always stamp authoritative build-meta.json in the applied tier directory so readLocalBuildMeta()
  // never reads a stale buildId after a delta update even if VERSION.txt wasn't writable or lacked build-meta.json.
  if (opts.version || opts.buildId) {
    const stampMetaPath = tier === 'web'
      ? path.join(resDir, 'web', 'build-meta.json')
      : path.join(resDir, 'app', 'build-meta.json');
    if (tier !== 'web' && !fs.existsSync(newApp)) {
      registerTarget('appBuildMeta', 'file', stampMetaPath, 'res/app/build-meta.json', 0);
    }
    operations.push(() => {
      let existing = {};
      try {
        if (fs.existsSync(stampMetaPath)) {
          existing = JSON.parse(fs.readFileSync(stampMetaPath, 'utf8')) || {};
        }
      } catch (_) {}
      const merged = Object.assign({}, existing);
      if (opts.version) {
        merged.version = String(opts.version);
        merged.appVersion = String(opts.version);
      }
      if (opts.buildId) {
        merged.buildId = String(opts.buildId);
      }
      writeFileAtomic(stampMetaPath, JSON.stringify(merged, null, 2) + '\n');
    });
  }

  if (operations.length === 0) {
    throw new Error('Delta update archive contained no applicable files.');
  }

  // 1. Snapshot all existing targets into backupDir before touching live files
  fs.rmSync(backupDir, { recursive: true, force: true });
  fs.mkdirSync(backupDir, { recursive: true });
  try {
    for (const item of targets) {
      if (!item.existed) continue;
      const dstBackup = path.join(backupDir, item.backupRel);
      fs.mkdirSync(path.dirname(dstBackup), { recursive: true });
      if (item.kind === 'dir') {
        fs.cpSync(item.targetPath, dstBackup, { recursive: true, dereference: false });
      } else {
        fs.copyFileSync(item.targetPath, dstBackup);
      }
    }
  } catch (err) {
    try { fs.rmSync(backupDir, { recursive: true, force: true }); } catch (_) {}
    throw err;
  }

  // 2. Write pending-boot marker atomically so a failed restart triggers automatic rollback
  const marker = {
    schemaVersion: 1,
    tier,
    version: String(opts.version || ''),
    buildId: String(opts.buildId || ''),
    prevVersion: String(opts.prevVersion || ''),
    prevBuildId: String(opts.prevBuildId || ''),
    appliedAt: Date.now(),
    bootAttempts: 0,
    targets
  };
  writeFileAtomic(pendingMarkerPath, JSON.stringify(marker, null, 2) + '\n');

  // 3. Apply staged operations; automatically roll back cleanly (preferring zero-space rename) if ANY step throws
  try {
    for (const op of operations) {
      op();
    }
  } catch (err) {
    rollbackUpdateTransaction({
      resDir,
      rootDir,
      backupDir,
      pendingMarkerPath
    });
    throw err;
  }

  return {
    ok: true,
    tier,
    version: marker.version,
    buildId: marker.buildId,
    appliedCount: operations.length,
    backupDir,
    pendingMarkerPath
  };
}

function commitHealthyBootUpdate(opts = {}) {
  const resDir = opts.resDir ? path.resolve(opts.resDir) : '';
  const backupDir = opts.backupDir ? path.resolve(opts.backupDir) : (resDir ? path.join(resDir, '.backup.prev') : '');
  const pendingMarkerPath = opts.pendingMarkerPath
    ? path.resolve(opts.pendingMarkerPath)
    : (resDir ? path.join(resDir, '.pending-update.json') : '');
  if (!pendingMarkerPath || !fs.existsSync(pendingMarkerPath)) {
    return { upgraded: false };
  }
  let marker = {};
  try { marker = JSON.parse(fs.readFileSync(pendingMarkerPath, 'utf8')); } catch (_) {}
  try { fs.rmSync(pendingMarkerPath, { force: true }); } catch (_) {}
  try { if (backupDir) fs.rmSync(backupDir, { recursive: true, force: true }); } catch (_) {}
  return {
    upgraded: true,
    tier: String(marker.tier || ''),
    version: String(marker.version || ''),
    buildId: String(marker.buildId || ''),
    prevVersion: String(marker.prevVersion || ''),
    prevBuildId: String(marker.prevBuildId || '')
  };
}

function formatBytesShort(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

module.exports = {
  GITHUB_REPO,
  ALLOWED_UPDATE_HOSTS,
  BUFFER_PRESETS,
  BUFFER_STEPS,
  DEFAULT_BUFFER_FRAMES,
  DEFAULT_UPDATE_CHECK_INTERVAL_MS,
  MAX_MANIFEST_BYTES,
  MAX_WEB_DELTA_BYTES,
  MAX_ENGINE_DELTA_BYTES,
  normalizeBufferFrames,
  getBufferPreset,
  buildWebAudioState,
  isAllowedUpdateUrl,
  isValidSha256,
  sha256Buffer,
  parseVersionTxt,
  compareVersionOrder,
  planDeltaUpdate,
  resolveManifestUrls,
  buildDirectAssetUrl,
  shouldRunBackgroundCheck,
  validateArchiveEntry,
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
};
