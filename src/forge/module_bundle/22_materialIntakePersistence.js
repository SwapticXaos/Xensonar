"module-source/src/features/l3lab/spectralForge/materialIntakePersistence.ts":function(module,exports,require){
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveMaterialIntakeSelection = resolveMaterialIntakeSelection;
exports.saveMaterialIntakeState = saveMaterialIntakeState;
exports.flushMaterialIntakePersistence = flushMaterialIntakePersistence;
exports.preloadAllMaterialIntakeStates = preloadAllMaterialIntakeStates;
exports.ensureMaterialIntakeState = ensureMaterialIntakeState;
exports.getPreloadedMaterialIntakeState = getPreloadedMaterialIntakeState;
exports.materialIntakePersistenceStatus = materialIntakePersistenceStatus;
exports.serializeMaterialIntakeStateForTest = serializeMaterialIntakeStateForTest;
exports.hydrateMaterialIntakeStateForTest = hydrateMaterialIntakeStateForTest;
const DB_NAME = 'xensonar-spectral-forge-material-intake-v1';
const WORKSPACE_PREFIX = 'workspace:';
const ASSET_PREFIX = 'asset:';
const LIGHT_PREFIX = 'xensonar:spectral-forge:material-intake:v1:';
const MAX_PRELOAD_WORKSPACES = 4;
const preloadCache = new Map();
function setPreloadCache(key, value) {
  if (!key) return;
  preloadCache.delete(key);
  preloadCache.set(key, value);
  while (preloadCache.size > MAX_PRELOAD_WORKSPACES) {
    const oldest = preloadCache.keys().next().value;
    if (!oldest || oldest === key) break;
    preloadCache.delete(oldest);
  }
}
// A cache miss means unloaded; a fulfilled null means the workspace is absent.
const loadingWorkspaces = new Map(), loadingAssets = new Map(), workspaceVersions = new Map();
const assetQueue = [];
let assetReaderBusy = false;
function readAsset(id, priority = 0) {
  if (loadingAssets.has(id)) {
    const queued = assetQueue.find(item => item.id === id);
    if (queued) queued.priority = Math.min(queued.priority,priority);
    return loadingAssets.get(id);
  }
  const request = new Promise((resolve, reject) => {
    assetQueue.push({id, priority, resolve, reject});
    drainAssetQueue();
  });
  loadingAssets.set(id, request);
  request.finally(() => { if (loadingAssets.get(id) === request) loadingAssets.delete(id); }).catch(() => {});
  return request;
}
async function drainAssetQueue() {
  if (assetReaderBusy) return;
  assetReaderBusy = true;
  try {
    while (assetQueue.length) {
      assetQueue.sort((a,b) => a.priority - b.priority);
      const item = assetQueue.shift();
      try { item.resolve(await getRecord(item.id)); } catch(error) { item.reject(error); }
    }
  } finally { assetReaderBusy = false; }
}
function joinWorkspaceRead(request, /** @type {AbortSignal | undefined} */ signal) {
  if (!signal) return request;
  if (signal.aborted) return Promise.reject(new DOMException('Workspace restoration cancelled.', 'AbortError'));
  return new Promise((resolve,reject) => {
    const abort = () => reject(new DOMException('Workspace restoration cancelled.', 'AbortError'));
    signal.addEventListener('abort',abort,{once:true});
    request.then(resolve,reject).finally(() => signal.removeEventListener('abort',abort));
  });
}
function ensureMaterialIntakeState(key, /** @type {import('../../ts/runtime/job').JobControl} */ {signal} = {}) {
  if (!key) return joinWorkspaceRead(Promise.resolve(null),signal);
  if (preloadCache.has(key)) {
    const hit = preloadCache.get(key);
    setPreloadCache(key, hit);
    return joinWorkspaceRead(Promise.resolve(hit),signal);
  }
  let request = loadingWorkspaces.get(key);
  if (!request) {
    const version = workspaceVersions.get(key) ?? 0;
    request = (async () => {
      const record = await getRecord(WORKSPACE_PREFIX + key);
      const value = record?.value ? await hydrateWorkspace(record.value) : null;
      // A later accepted save owns this key, even if an older read finishes last.
      if ((workspaceVersions.get(key) ?? 0) === version) setPreloadCache(key,value);
      lastLoadedAt = Date.now(); lastError = null;
      return preloadCache.get(key) ?? value ?? null;
    })();
    loadingWorkspaces.set(key,request);
    request.catch(error => { lastError = error instanceof Error ? error.message : String(error); })
      .finally(() => { if (loadingWorkspaces.get(key) === request) loadingWorkspaces.delete(key); });
  }
  return joinWorkspaceRead(request,signal);
}
const pending = new Map();
let browserHooksAttached = false;
let /** @type {string | null} */ lastError = null;
let lastSavedAt = 0;
let lastLoadedAt = 0;
const finite = __f35612Finite;
const assetFingerprint = __f35612MaterialFingerprint;
function cloneValue(value, seen = new WeakMap()) {
if (value == null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
return value;
if (typeof value === 'function' || typeof value === 'symbol')
return undefined;
if (value instanceof Float32Array || value instanceof Float64Array || value instanceof Uint8Array) {
if (seen.has(value))
return seen.get(value);
const copy = value.slice();
seen.set(value, copy);
return copy;
}
if (value instanceof ArrayBuffer) {
if (seen.has(value))
return seen.get(value);
const copy = value.slice(0);
seen.set(value, copy);
return copy;
}
if (typeof Blob !== 'undefined' && value instanceof Blob)
return value;
if (Array.isArray(value))
return value.map(v => cloneValue(v, seen));
if (typeof value === 'object') {
if (seen.has(value))
return seen.get(value);
const out = {};
seen.set(value, out);
for (const [k, v] of Object.entries(value)) {
if (k === 'analysisCache')
continue;
const c = cloneValue(v, seen);
if (c !== undefined)
out[k] = c;
}
return out;
}
return undefined;
}
const recordStore = __f35612RecordStore(DB_NAME, {
  unavailable: 'IndexedDB unavailable', open: 'Material Intake DB open failed',
  get: 'Material Intake read failed', put: 'Material Intake write failed',
  putAbort: 'Material Intake write aborted', list: 'Material Intake workspace preload failed',
  has: 'Material Intake asset lookup failed',
});
const getRecord = recordStore.get, putRecord = recordStore.put, recordExists = recordStore.has;
const getWorkspaceRecords = () => recordStore.listPrefix(WORKSPACE_PREFIX);
function snapshotState(state) {
return {
source: state.source ? { ...state.source } : null,
selection: cloneValue(state.selection),
sourceAdapterId: state.sourceAdapterId,
readMode: state.readMode,
repairResult: cloneValue(state.repairResult),
status: state.status,
};
}
function serializeState(state) {
const clean = snapshotState(state);
const sourceAsset = clean.source?.sourceAsset;
if (!sourceAsset)
return { workspace: clean, asset: null, assetId: null };
const assetId = ASSET_PREFIX + assetFingerprint(sourceAsset);
const { analysisCache: _derived, ...rawAsset } = sourceAsset;
const asset = typeof __XenCompactPcmV1 !== 'undefined' ? __XenCompactPcmV1.compactForStorage(rawAsset) : rawAsset;
clean.source = { ...clean.source, sourceAsset: { __materialIntakeAssetRef: assetId } };
return { workspace: clean, asset, assetId };
}
/* STAB-02: the same record, but the lossless compaction check of a long file runs in slices (the autosave no longer blocks the page). */
async function serializeStateSliced(state) {
const clean = snapshotState(state);
const sourceAsset = clean.source?.sourceAsset;
if (!sourceAsset || typeof __XenCompactPcmV1?.compactForStorageAsync !== 'function')
return serializeState(state);
const assetId = ASSET_PREFIX + assetFingerprint(sourceAsset);
const { analysisCache: _derived, ...rawAsset } = sourceAsset;
const asset = await __XenCompactPcmV1.compactForStorageAsync(rawAsset);
clean.source = { ...clean.source, sourceAsset: { __materialIntakeAssetRef: assetId } };
return { workspace: clean, asset, assetId };
}
// P1.3: material workspace references are resolved ONLY in Material Intake.
// Keep the pre-existing priority/deduplicated read queue and the intentional
// PCM clone at the mutable workspace boundary; unlike experiment autosave,
// this is NOT a zero-copy hydration path.
function createMaterialIntakeAudioReader(readRecord) {
  const refs = __XenAssetResolutionV1.createResolver([
    {namespace:'asset',producer:'material-intake',
      load:async (_key,id,options)=>{
        const raw=(await readRecord(id,options?.priority ?? 0))?.value ?? null;
        return raw && typeof __XenCompactPcmV1 !== 'undefined' ? __XenCompactPcmV1.hydrateFromStorage(raw) : raw;
      }},
  ]);
  return async (id, priority=0) => {
    try { return (await refs.read(id,{priority})).asset; }
    catch (error) {
      if (error?.code === 'XEN_ASSET_MISSING')
        throw new Error('Saved donor audio is missing. Restore the workspace package and retry.');
      throw error;
    }
  };
}
const loadStoredMaterialAudio = createMaterialIntakeAudioReader(readAsset);
async function hydrateWorkspace(workspace, priority = 0) {
const ref = workspace?.source?.sourceAsset?.__materialIntakeAssetRef;
if (!ref)
return workspace;
const asset = await loadStoredMaterialAudio(ref,priority);
return {
...workspace,
// Historical ownership: mutable/transferable PCM must not be shared
// between editable workspaces even when the storage record is shared.
source: { ...workspace.source, sourceAsset: cloneValue(asset) },
};
}
function lightweightRecord(key, state) {
const asset = state.source?.sourceAsset;
return {
version: 'material-intake-light-v1',
key,
assetFingerprint: asset ? assetFingerprint(asset) : null,
sourceLabel: state.source?.label ?? asset?.fileName ?? null,
sourceDurationSec: finite(state.source?.durationSec ?? asset?.originalDuration),
selection: cloneValue(state.selection),
sourceAdapterId: state.sourceAdapterId,
readMode: state.readMode,
repairResult: cloneValue(state.repairResult),
status: state.status,
};
}
function saveLightweight(key, state) {
if (typeof localStorage === 'undefined')
return;
try {
localStorage.setItem(LIGHT_PREFIX + key, JSON.stringify(lightweightRecord(key, state)));
}
catch (error) {
console.warn('[xensonar][material-intake][mask-fallback-save]', error);
}
}
function loadLightweight(key) {
if (typeof localStorage === 'undefined')
return null;
try {
const raw = localStorage.getItem(LIGHT_PREFIX + key);
if (!raw)
return null;
const parsed = JSON.parse(raw);
return parsed?.version === 'material-intake-light-v1' ? parsed : null;
}
catch {
return null;
}
}
function resolveMaterialIntakeSelection(key, source) {
if (!key || !source?.sourceAsset)
return null;
const saved = loadLightweight(key);
if (!saved?.selection || saved.assetFingerprint !== assetFingerprint(source.sourceAsset))
return null;
return cloneValue(saved.selection);
}
async function pruneUnreferencedAssets(extraKeep = []) {
  if (typeof indexedDB === 'undefined' || typeof recordStore.listKeysPrefix !== 'function' || typeof recordStore.listPrefix !== 'function')
    return;
  try {
    const live = new Set(extraKeep.filter(Boolean));
    for (const entry of pending.values()) {
      const sa = entry?.state?.source?.sourceAsset;
      if (sa?.__materialIntakeAssetRef) live.add(sa.__materialIntakeAssetRef);
      else if (sa) live.add(ASSET_PREFIX + assetFingerprint(sa));
    }
    const assetKeys = await recordStore.listKeysPrefix(ASSET_PREFIX);
    const candidates = assetKeys.filter(id => typeof id === 'string' && !live.has(id));
    if (!candidates.length) return;
    const [workspaces, presets] = await Promise.all([
      recordStore.listPrefix(WORKSPACE_PREFIX),
      recordStore.listPrefix('donor-library:preset:'),
    ]);
    for (const row of workspaces) {
      const ref = row?.value?.source?.sourceAsset?.__materialIntakeAssetRef;
      if (typeof ref === 'string') live.add(ref);
    }
    for (const row of presets) {
      if (typeof row?.value?.assetId === 'string') live.add(row.value.assetId);
      const ref = row?.value?.source?.sourceAsset?.__materialIntakeAssetRef;
      if (typeof ref === 'string') live.add(ref);
    }
    const orphans = candidates.filter(id => !live.has(id));
    if (orphans.length) await recordStore.putMany([], orphans);
  } catch (_) { /* best-effort orphan cleanup must never disrupt saves */ }
}
async function writeNow(key, state) {
try {
const { workspace, asset, assetId } = await serializeStateSliced(state);
const now = Date.now();
if (assetId && asset) {
const exists = await recordExists(assetId);
if (!exists)
await (recordStore.putLarge ?? putRecord)({ id: assetId, value: asset, updatedAt: now }); /* PERSIST-OFFTHREAD-01: big PCM off the main thread */
}
await putRecord({ id: WORKSPACE_PREFIX + key, value: workspace, updatedAt: now });
setPreloadCache(key, state);
await pruneUnreferencedAssets([assetId]);
lastSavedAt = now;
lastError = null;
}
catch (error) {
lastError = error instanceof Error ? error.message : String(error);
console.warn('[xensonar][material-intake][persistent-save]', error);
}
}
const writing = new Map(); // STAB-02: key -> the save being written now
function saveMaterialIntakeState(key, state) {
if (!key)
return;
workspaceVersions.set(key,(workspaceVersions.get(key) ?? 0)+1);
const snap = snapshotState(state);
setPreloadCache(key, snap);
saveLightweight(key, state);
const prior = pending.get(key);
if (prior?.timer)
clearTimeout(prior.timer);
/** @type {{ state: any; timer: ReturnType<typeof setTimeout> | null }} */
const entry = { state: snap, timer: null };
let wasPlaying = false;
const fireWrite = () => {
// STAB-02: while a Wave edit is computed in slices, or while the previous save of this workspace is still being written, wait:
// at most ONE full-size save copy at a time (otherwise several hundred-MB copies of consecutive edits stack up).
if (globalThis.__XenWaveUIW01?.anyEditing?.() || writing.has(key)) {
entry.timer = setTimeout(fireWrite, 300);
return;
}
if (globalThis.__XenWaveUIW01?.anyPlaying?.() || globalThis.__XenRawPreviewPlaying?.()) {
wasPlaying = true;
entry.timer = setTimeout(fireWrite, 1000);
return;
}
if (wasPlaying) {
wasPlaying = false;
entry.timer = setTimeout(fireWrite, 1000);
return;
}
pending.delete(key);
const job = writeNow(key, entry.state).finally(() => { if (writing.get(key) === job) writing.delete(key); });
writing.set(key, job);
};
entry.timer = setTimeout(fireWrite, 550);
pending.set(key, entry);
attachBrowserFlushHooks();
}
async function flushMaterialIntakePersistence() {
const entries = [...pending.entries()];
pending.clear();
for (const [key, entry] of entries) {
if (entry.timer)
clearTimeout(entry.timer);
await writeNow(key, entry.state);
}
}
function attachBrowserFlushHooks() {
if (browserHooksAttached || typeof window === 'undefined' || typeof document === 'undefined')
return;
browserHooksAttached = true;
const flush = () => { void flushMaterialIntakePersistence(); };
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden')
flush(); });
}
let /** @type {Promise<void> | null} */ preloadOperation = null;
function preloadAllMaterialIntakeStates() {
  if (preloadOperation) return preloadOperation;
  preloadOperation = refreshAllMaterialIntakeStates().finally(() => { preloadOperation = null; });
  return preloadOperation;
}
async function refreshAllMaterialIntakeStates() {
try {
const records = await getWorkspaceRecords();
records.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
for (const record of records.slice(0, MAX_PRELOAD_WORKSPACES)) {
if (!record.id.startsWith(WORKSPACE_PREFIX) || !record.value)
continue;
const key = record.id.slice(WORKSPACE_PREFIX.length);
setPreloadCache(key, await hydrateWorkspace(record.value,1));
}
lastLoadedAt = Date.now();
lastError = null;
}
catch (error) {
lastError = error instanceof Error ? error.message : String(error);
console.warn('[xensonar][material-intake][persistent-preload]', error);
}
}
function getPreloadedMaterialIntakeState(key) {
if (!key)
return null;
return preloadCache.get(key) ?? null;
}
function materialIntakePersistenceStatus() {
return {
version: 'material-intake-persistent-v1',
cachedKeys: [...preloadCache.keys()],
pendingKeys: [...pending.keys()],
loadingKeys: [...loadingWorkspaces.keys()],
queuedAssetReads: assetQueue.length,
lastSavedAt,
lastLoadedAt,
lastError,
};
}
function serializeMaterialIntakeStateForTest(state) {
const { workspace, asset, assetId } = serializeState(state);
return { workspace, asset, assetId };
}
function hydrateMaterialIntakeStateForTest(workspace, asset) {
const ref = workspace?.source?.sourceAsset?.__materialIntakeAssetRef;
const hydrated = asset && typeof __XenCompactPcmV1 !== 'undefined' ? __XenCompactPcmV1.hydrateFromStorage(asset) : asset;
return {
...cloneValue(workspace),
source: workspace?.source ? { ...cloneValue(workspace.source), sourceAsset: ref ? cloneValue(hydrated) : cloneValue(workspace.source.sourceAsset) } : null,
};
}
}