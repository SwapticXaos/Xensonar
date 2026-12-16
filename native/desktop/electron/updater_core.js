'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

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
  Object.freeze({ frames: 1024, pipewire: '1024/48000', pulseMs: 45, latencySec: 0.06, label: '1024 (21 ms)' }),
  Object.freeze({ frames: 2048, pipewire: '2048/48000', pulseMs: 85, latencySec: 0.1, label: '2048 (43 ms)' })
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

function planDeltaUpdate(localMeta, remoteManifest) {
  const local = localMeta || {};
  const remote = remoteManifest || {};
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
        files.push(path.relative(resolvedBase, full).split(path.sep).join('/'));
      } else {
        return { ok: false, reason: `Special file not permitted in update archive: ${ent.name}` };
      }
    }
  }
  return { ok: true, files };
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
  const newBuild = String(opts.newBuild || opts.newVersion || '').trim();
  const declinedStamp = String(opts.declinedStamp || '').trim();
  if (declinedStamp && newBuild && declinedStamp === newBuild) {
    return { shouldOffer: false, reason: 'declined-for-build' };
  }
  const hasExisting = Boolean(opts.hasExistingInstall);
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
  planDeltaUpdate,
  validateArchiveEntry,
  validateArchiveEntries,
  verifyExtractedTreeConfinement,
  evaluatePortableInstallOffer,
  formatBytesShort
};
