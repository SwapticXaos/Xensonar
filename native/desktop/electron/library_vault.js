'use strict';

/**
 * XenSonar Desktop Library Vault (Wave 2)
 *
 * Pure Node.js module (no Electron import) that mirrors XenSonar's browser-storage
 * category hierarchy (`__XenPackageSelection41` in `src/package_station/02_export_selection.js`)
 * into a normal, user-accessible folder (`~/XenSonar` by default, using `SNAP_REAL_HOME`
 * on Ubuntu Snap so files never end up hidden inside `~/snap/xensonar/<rev>`).
 */

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CATEGORY_FOLDERS = Object.freeze({
  // projects
  sessions: 'Projects/Sessions',
  melodicProjects: 'Projects/Melodic-Projects',
  figureProjects: 'Projects/Figure-Projects',
  multitrack: 'Projects/Multitrack',
  dualDonor: 'Projects/Dual-Donor',
  fractaliaExperiments: 'Projects/Fractalia-Experiments',
  currentEditor: 'Projects/Working-State',
  currentMain: 'Projects/Working-State',
  // audio
  samples: 'Audio-Material/Samples',
  materials: 'Audio-Material/Materials-RootFollow',
  donors: 'Audio-Material/Donors',
  // music
  drums: 'Instruments-Templates/Drums',
  bass: 'Instruments-Templates/Bass',
  grids: 'Instruments-Templates/Grids-Tunings',
  instruments: 'Instruments-Templates/Nodal-Entrophon',
  holdPatterns: 'Instruments-Templates/Hold-Patterns',
  stamps: 'Instruments-Templates/Stamps',
  emilia: 'Instruments-Templates/Emilia',
  fractalia: 'Instruments-Templates/Fractalia',
  customMelodic: 'Instruments-Templates/Custom-Melodic',
  // preferences
  mixer: 'Settings/Mixer',
  settings: 'Settings/App-Settings',
  favorites: 'Settings/Favorites',
  // internal (kept out of the user-facing folder)
  recovery: null,
  unusedAssets: null,
  sampleMirror: null,
  sessionMirror: null,
  otherDatabases: null
});

const TOP_LEVEL_FOLDERS = Object.freeze([
  'Projects',
  'Audio-Material',
  'Instruments-Templates',
  'Settings',
  'Exports'
]);

const AUDIO_EXTS = new Set(['.wav', '.flac', '.ogg', '.mp3', '.webm', '.m4a', '.aac', '.aiff', '.aif']);

const README_TEXT = [
  'XenSonar Desktop Library',
  '========================',
  '',
  'This folder mirrors the structure of XenSonar\'s in-app archive ("Auge"):',
  '',
  '  Projects/                 Sessions, Melodic, Figure, Multitrack & working states',
  '  Audio-Material/           Samples, Materials / Root Follow & Master Recordings, Donors',
  '  Instruments-Templates/    Drums, Bass, Grids & Tunings, Nodal / Entrophon, Stamps, etc.',
  '  Settings/                 Mixer, App settings, Favorites',
  '  Exports/                  Default destination for exported WAV/FLAC/packages',
  '',
  'Managing & cleaning up files when XenSonar is closed:',
  '  - You can freely browse, copy, back up, or delete files here in your file manager.',
  '  - On the next start (or when opening the "Auge" inventory), XenSonar checks for',
  '    deleted managed audio/project files and removes unused entries from the app.',
  '  - Files still referenced by an active session or Multitrack clip are protected',
  '    and automatically restored back into this folder.',
  '  - Deleting or moving the entire root folder never deletes your in-app data.',
  ''
].join('\n');

const activeStreams = new Map();
let streamSeq = 0;

function resolveRealHomeDir(env = process.env) {
  const snapReal = String((env && env.SNAP_REAL_HOME) || '').trim();
  if (snapReal) return snapReal;
  const home = String((env && (env.HOME || env.USERPROFILE)) || '').trim();
  if (home) return home;
  return os.homedir();
}

function resolveLibraryDir({ prefs = {}, env = process.env } = {}) {
  const envDir = String((env && env.XENSONAR_LIBRARY_DIR) || '').trim();
  if (envDir) return path.resolve(envDir);
  const prefDir = String((prefs && prefs.libraryDir) || '').trim();
  if (prefDir) return path.resolve(prefDir);
  return path.join(resolveRealHomeDir(env), 'XenSonar');
}

function isInsideDir(rootDir, targetPath) {
  if (!rootDir || !targetPath) return false;
  const root = path.resolve(rootDir);
  const target = path.resolve(targetPath);
  if (target === root) return false;
  const rel = path.relative(root, target);
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function sanitizeSegment(name, fallback = 'Untitled') {
  const cleaned = String(name == null ? '' : name)
    .replace(/[\u0000-\u001f\u007f/\\:*?"<>|]+/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

function extensionForMime(mime, fallbackName = '') {
  const m = String(mime || '').toLowerCase().split(';')[0].trim();
  if (m === 'audio/wav' || m === 'audio/wave' || m === 'audio/x-wav') return 'wav';
  if (m === 'audio/flac' || m === 'audio/x-flac') return 'flac';
  if (m === 'audio/ogg' || m === 'application/ogg') return 'ogg';
  if (m === 'audio/mpeg' || m === 'audio/mp3') return 'mp3';
  if (m === 'audio/webm') return 'webm';
  if (m === 'audio/mp4' || m === 'audio/aac' || m === 'audio/m4a' || m === 'audio/x-m4a') return 'm4a';
  if (m === 'audio/aiff' || m === 'audio/x-aiff') return 'aiff';
  if (m === 'application/json' || m === 'text/json') return 'json';
  const ext = path.extname(String(fallbackName || '')).replace(/^\./, '').toLowerCase();
  if (/^[a-z0-9]{1,8}$/.test(ext)) return ext;
  if (m.startsWith('audio/')) return 'wav';
  return 'json';
}

function buildEntryRelPath({ category, name, itemKey, ext }) {
  const folder = CATEGORY_FOLDERS[category];
  if (!folder) return null;
  const safeName = sanitizeSegment(name, 'Untitled');
  const hash = crypto.createHash('sha256').update(String(itemKey || safeName)).digest('hex').slice(0, 8);
  const safeExt = String(ext || 'json').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'json';
  return `${folder}/${safeName}__${hash}.${safeExt}`;
}

function ensureLibraryLayout(libraryDir) {
  if (!libraryDir) return { ok: false, error: 'Missing libraryDir' };
  fs.mkdirSync(libraryDir, { recursive: true });
  for (const sub of TOP_LEVEL_FOLDERS) {
    fs.mkdirSync(path.join(libraryDir, sub), { recursive: true });
  }
  const readmePath = path.join(libraryDir, 'README.txt');
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(readmePath, README_TEXT, 'utf8');
  }
  return { ok: true, path: libraryDir };
}

function emptyManifest(libraryDir = '') {
  return {
    version: 1,
    libraryDir: libraryDir ? path.resolve(libraryDir) : '',
    updatedAt: 0,
    items: {}
  };
}

function loadManifest(manifestPath, libraryDir = '') {
  try {
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (raw && typeof raw === 'object' && raw.version === 1 && raw.items && typeof raw.items === 'object') {
      return {
        version: 1,
        libraryDir: typeof raw.libraryDir === 'string' ? raw.libraryDir : '',
        updatedAt: Number(raw.updatedAt) || 0,
        items: raw.items
      };
    }
  } catch (_) {}
  return emptyManifest(libraryDir);
}

function saveManifest(manifestPath, manifest) {
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  const tmpPath = `${manifestPath}.${process.pid}.${Date.now()}.tmp`;
  const data = JSON.stringify({
    version: 1,
    libraryDir: manifest.libraryDir ? path.resolve(manifest.libraryDir) : '',
    updatedAt: Date.now(),
    items: manifest.items && typeof manifest.items === 'object' ? manifest.items : {}
  }, null, 2);
  try {
    fs.writeFileSync(tmpPath, data, 'utf8');
    fs.renameSync(tmpPath, manifestPath);
  } catch (err) {
    try { fs.unlinkSync(tmpPath); } catch (_) {}
    throw err;
  }
  return true;
}

function resetManifestForFolderSwitch({ currentDir, nextDir, manifestPath, manifest }) {
  const prevResolved = currentDir ? path.resolve(currentDir) : '';
  const nextResolved = path.resolve(nextDir);
  if (manifest && prevResolved && prevResolved === nextResolved) {
    return manifest;
  }
  const fresh = emptyManifest(nextResolved);
  if (manifestPath) {
    saveManifest(manifestPath, fresh);
  }
  return fresh;
}

function canWriteDir(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) return false;
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch (_) {
    return false;
  }
}

function getDiskSpace(targetDir) {
  try {
    if (typeof fs.statfsSync !== 'function') return { free: null, total: null };
    let probe = path.resolve(targetDir);
    while (!fs.existsSync(probe)) {
      const parent = path.dirname(probe);
      if (parent === probe) break;
      probe = parent;
    }
    const st = fs.statfsSync(probe);
    const bsize = Number(st.bsize) || 4096;
    const free = Number(st.bavail) * bsize;
    const total = Number(st.blocks) * bsize;
    return {
      free: Number.isFinite(free) ? free : null,
      total: Number.isFinite(total) ? total : null
    };
  } catch (_) {
    return { free: null, total: null };
  }
}

function getLibraryStatus({ libraryDir, defaultLibraryDir, manifestPath, manifest = null, isSnap = false }) {
  const m = manifest || loadManifest(manifestPath, libraryDir);
  const exists = fs.existsSync(libraryDir);
  const writable = exists ? canWriteDir(libraryDir) : canWriteDir(path.dirname(libraryDir));
  const disk = getDiskSpace(libraryDir);
  const itemPaths = {};
  let trackedCount = 0;
  let trackedBytes = 0;
  for (const [key, entry] of Object.entries(m.items || {})) {
    if (!entry || typeof entry !== 'object') continue;
    trackedCount++;
    trackedBytes += Number(entry.bytes) || 0;
    if (typeof entry.relPath === 'string') itemPaths[key] = entry.relPath;
  }
  return {
    available: true,
    path: path.resolve(libraryDir),
    defaultPath: defaultLibraryDir ? path.resolve(defaultLibraryDir) : path.resolve(libraryDir),
    isCustomPath: Boolean(defaultLibraryDir && path.resolve(libraryDir) !== path.resolve(defaultLibraryDir)),
    isSnap: Boolean(isSnap),
    exists,
    writable,
    diskFreeBytes: disk.free,
    diskTotalBytes: disk.total,
    trackedCount,
    trackedBytes,
    updatedAt: Number(m.updatedAt) || 0,
    folders: TOP_LEVEL_FOLDERS.slice(),
    itemPaths
  };
}

function countUntrackedAudio(libraryDir, trackedSet) {
  let count = 0;
  const subdirs = ['Audio-Material/Samples', 'Audio-Material/Materials-RootFollow'];
  for (const relSub of subdirs) {
    const dir = path.join(libraryDir, relSub);
    if (!fs.existsSync(dir)) continue;
    let names = [];
    try { names = fs.readdirSync(dir); } catch (_) { continue; }
    for (const name of names) {
      if (name.startsWith('.') || name.endsWith('.tmp')) continue;
      const ext = path.extname(name).toLowerCase();
      if (!AUDIO_EXTS.has(ext)) continue;
      const rel = `${relSub}/${name}`;
      if (!trackedSet.has(rel)) count++;
    }
  }
  return count;
}

function detectExternalChanges({ libraryDir, manifest }) {
  const resolvedRoot = path.resolve(libraryDir);
  const trackedItems = (manifest && manifest.items && typeof manifest.items === 'object') ? manifest.items : {};
  const manifestRoot = manifest && manifest.libraryDir ? path.resolve(manifest.libraryDir) : '';
  const hasTracked = Object.keys(trackedItems).length > 0;

  // Safety invariant: never treat a moved, renamed, or unmounted root folder as mass deletion.
  if (!fs.existsSync(resolvedRoot) || (hasTracked && manifestRoot && manifestRoot !== resolvedRoot)) {
    return {
      rootMissing: true,
      externallyDeleted: [],
      needRestore: [],
      externalAudioFiles: 0
    };
  }

  const externallyDeleted = [];
  const needRestore = [];
  const trackedRelPaths = new Set();

  for (const [itemKey, entry] of Object.entries(trackedItems)) {
    if (!entry || typeof entry.relPath !== 'string') continue;
    trackedRelPaths.add(entry.relPath);
    const fullPath = path.resolve(resolvedRoot, entry.relPath);
    if (!isInsideDir(resolvedRoot, fullPath)) continue;
    if (!fs.existsSync(fullPath)) {
      if (entry.managed === true) {
        externallyDeleted.push(itemKey);
      } else {
        needRestore.push(itemKey);
      }
    }
  }

  return {
    rootMissing: false,
    externallyDeleted,
    needRestore,
    externalAudioFiles: countUntrackedAudio(resolvedRoot, trackedRelPaths)
  };
}

function toBuffer(payload) {
  if (Buffer.isBuffer(payload)) return payload;
  if (payload instanceof Uint8Array) return Buffer.from(payload.buffer, payload.byteOffset, payload.byteLength);
  if (payload instanceof ArrayBuffer) return Buffer.from(payload);
  return Buffer.from(String(payload == null ? '' : payload), 'utf8');
}

function writeVaultItem({ libraryDir, manifest, item, payload }) {
  if (!item || !item.itemKey) throw new Error('writeVaultItem: missing item.itemKey');
  const relPath = buildEntryRelPath({
    category: item.category,
    name: item.name,
    itemKey: item.itemKey,
    ext: item.ext
  });
  if (!relPath) return { written: false, skipped: true, relPath: null, bytes: 0 };

  const fullPath = path.resolve(libraryDir, relPath);
  if (!isInsideDir(libraryDir, fullPath)) {
    throw new Error('writeVaultItem: target path escapes library root');
  }

  const prev = manifest.items[item.itemKey];
  if (prev && prev.relPath === relPath && prev.fingerprint === item.fingerprint && fs.existsSync(fullPath)) {
    try {
      const st = fs.statSync(fullPath);
      if (st.size === Number(prev.bytes)) {
        return { written: false, skipped: true, relPath, bytes: st.size };
      }
    } catch (_) {}
  }

  const buf = toBuffer(payload);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  const tmpPath = `${fullPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tmpPath, buf);
    fs.renameSync(tmpPath, fullPath);
  } catch (err) {
    try { fs.unlinkSync(tmpPath); } catch (_) {}
    throw err;
  }

  if (prev && typeof prev.relPath === 'string' && prev.relPath !== relPath) {
    const oldPath = path.resolve(libraryDir, prev.relPath);
    if (isInsideDir(libraryDir, oldPath)) {
      try { fs.unlinkSync(oldPath); } catch (_) {}
    }
  }

  manifest.libraryDir = path.resolve(libraryDir);
  manifest.items[item.itemKey] = {
    relPath,
    bytes: buf.length,
    fingerprint: String(item.fingerprint || ''),
    managed: Boolean(item.managed),
    category: String(item.category || ''),
    owner: item.owner || null,
    name: String(item.name || '').slice(0, 200),
    updatedAt: Date.now()
  };
  return { written: true, skipped: false, relPath, bytes: buf.length };
}

function beginStreamItem({ libraryDir, item }) {
  if (!item || !item.itemKey) throw new Error('beginStreamItem: missing item.itemKey');
  const relPath = buildEntryRelPath({
    category: item.category || 'materials',
    name: item.name,
    itemKey: item.itemKey,
    ext: item.ext || 'wav'
  });
  if (!relPath) throw new Error('beginStreamItem: category is not mirrored');
  const fullPath = path.resolve(libraryDir, relPath);
  if (!isInsideDir(libraryDir, fullPath)) {
    throw new Error('beginStreamItem: target path escapes library root');
  }
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  const streamId = `s-${process.pid}-${++streamSeq}-${Date.now().toString(36)}`;
  const tmpPath = `${fullPath}.${streamId}.tmp`;
  const fd = fs.openSync(tmpPath, 'w');
  activeStreams.set(streamId, {
    streamId,
    fd,
    tmpPath,
    fullPath,
    relPath,
    libraryDir: path.resolve(libraryDir),
    item,
    bytes: 0
  });
  return { ok: true, streamId, relPath };
}

function appendStreamChunk({ streamId, chunk }) {
  const s = activeStreams.get(streamId);
  if (!s) throw new Error('appendStreamChunk: unknown streamId');
  const buf = toBuffer(chunk);
  if (buf.length > 0) {
    fs.writeSync(s.fd, buf, 0, buf.length);
    s.bytes += buf.length;
  }
  return { ok: true, bytes: s.bytes };
}

function commitStreamItem({ streamId, manifest }) {
  const s = activeStreams.get(streamId);
  if (!s) throw new Error('commitStreamItem: unknown streamId');
  activeStreams.delete(streamId);
  try {
    fs.closeSync(s.fd);
    fs.renameSync(s.tmpPath, s.fullPath);
  } catch (err) {
    try { fs.unlinkSync(s.tmpPath); } catch (_) {}
    throw err;
  }
  const prev = manifest.items[s.item.itemKey];
  if (prev && typeof prev.relPath === 'string' && prev.relPath !== s.relPath) {
    const oldPath = path.resolve(s.libraryDir, prev.relPath);
    if (isInsideDir(s.libraryDir, oldPath)) {
      try { fs.unlinkSync(oldPath); } catch (_) {}
    }
  }
  manifest.libraryDir = s.libraryDir;
  manifest.items[s.item.itemKey] = {
    relPath: s.relPath,
    bytes: s.bytes,
    fingerprint: String(s.item.fingerprint || ''),
    managed: Boolean(s.item.managed),
    category: String(s.item.category || 'materials'),
    owner: s.item.owner || null,
    name: String(s.item.name || '').slice(0, 200),
    updatedAt: Date.now()
  };
  return { ok: true, written: true, relPath: s.relPath, bytes: s.bytes };
}

function abortStreamItem({ streamId }) {
  const s = activeStreams.get(streamId);
  if (!s) return { ok: true, aborted: false };
  activeStreams.delete(streamId);
  try { fs.closeSync(s.fd); } catch (_) {}
  try { fs.unlinkSync(s.tmpPath); } catch (_) {}
  return { ok: true, aborted: true };
}

function abortAllStreams() {
  for (const id of [...activeStreams.keys()]) {
    abortStreamItem({ streamId: id });
  }
}

function removeVaultItems({ libraryDir, manifest, itemKeys }) {
  const removed = [];
  const keys = Array.isArray(itemKeys) ? itemKeys : [];
  for (const itemKey of keys) {
    const entry = manifest.items[itemKey];
    if (!entry) continue;
    if (typeof entry.relPath === 'string') {
      const fullPath = path.resolve(libraryDir, entry.relPath);
      if (isInsideDir(libraryDir, fullPath)) {
        try {
          if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
        } catch (_) {}
      }
    }
    delete manifest.items[itemKey];
    removed.push(itemKey);
  }
  return { removed };
}

module.exports = {
  CATEGORY_FOLDERS,
  TOP_LEVEL_FOLDERS,
  README_TEXT,
  resolveRealHomeDir,
  resolveLibraryDir,
  isInsideDir,
  sanitizeSegment,
  extensionForMime,
  buildEntryRelPath,
  ensureLibraryLayout,
  emptyManifest,
  loadManifest,
  saveManifest,
  resetManifestForFolderSwitch,
  getLibraryStatus,
  detectExternalChanges,
  writeVaultItem,
  beginStreamItem,
  appendStreamChunk,
  commitStreamItem,
  abortStreamItem,
  abortAllStreams,
  removeVaultItems
};
