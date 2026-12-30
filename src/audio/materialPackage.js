// @ts-check
// Material boundary for the ordered browser build. Runs outside the audio callback.
// See docs/READING_THE_CODE.md for the two tempo decisions and the storage lifecycle.
// The aliases keep existing callers and browser probes on this same implementation.
const Yd = createMaterialPackageFromExport;
const n0e = validateMaterialPackage;
const r0e = createMaterialManifest;
const a0e = packageToMaterialEntry;
const uV = normalizeMaterialMetadata;
const UT = normalizeMaterialEntry;
const bu = registerExternalMaterialPackage;

/** @param {string} name @returns {string} */
function materialSlug(name) {
  return name.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, "-").replace(/^-+|-+$/g, "") || "material";
}

/** @param {{ bpm?: number; tempo16?: number }} meta @returns {number} */
function materialExportBpm(meta) {
  if (Number.isFinite(meta.bpm) && /** @type {number} */ (meta.bpm) > 0) return /** @type {number} */ (meta.bpm);
  if (Number.isFinite(meta.tempo16) && /** @type {number} */ (meta.tempo16) > 0) return Math.max(1, /** @type {number} */ (meta.tempo16) / 4);
  return u3;
}

/** @param {number | undefined} value @param {number} fallback @returns {number} */
function materialBoundarySeconds(value, fallback) {
  return Number.isFinite(value) ? Math.max(0, /** @type {number} */ (value)) : fallback;
}

// Keep the rendered duration, selected loop range and intended span independent.
// Fractional audio bars are valid even when a pattern editor uses whole bars.
/** @param {import('../ts/live/materialLibrary').MaterialRender} meta @param {Blob} blob @returns {import('../ts/live/materialLibrary').MaterialPackage} */
function createMaterialPackageFromExport(meta, blob) {
  const bpm = materialExportBpm(meta);
  const bars = __xenAudioMaterialBars(meta.bars);
  const createdAt = new Date().toISOString();
  const durationSec = Number.isFinite(meta.durationSec) ? Math.max(0, /** @type {number} */ (meta.durationSec)) : undefined;
  const loopEndSec = materialBoundarySeconds(meta.loopEndSec, durationSec ?? 0);
  const intendedLoopDurationSec = materialBoundarySeconds(meta.intendedLoopDurationSec, loopEndSec);

  return {
    schemaVersion: qT,
    id: meta.stableId?.trim() || `${materialSlug(meta.name)}-${Math.random().toString(36).slice(2, 8)}`,
    name: meta.name,
    role: meta.role,
    audio: { kind: "wav", blob, mimeType: blob.type || "audio/wav", durationSec },
    timing: {
      bpm, bars,
      beatsPerBar: Math.max(1, Math.round(meta.beatsPerBar || 4)),
      loopStartSec: materialBoundarySeconds(meta.loopStartSec, 0),
      loopEndSec, intendedLoopDurationSec
    },
    guide: {
      segmentsPerBar: Number.isFinite(meta.guideSegments) ? Math.max(1, Math.round(/** @type {number} */ (meta.guideSegments))) : undefined,
      markers16: Array.isArray(meta.guideMarkers) ? meta.guideMarkers.slice() : undefined
    },
    pitch: { rootHz: meta.rootHz ?? null },
    renderInfo: {
      sourceDevice: "SpectralForge",
      sourceVersion: meta.sourceVersion,
      renderMode: meta.renderMode,
      preferredMyzelGroup: meta.preferredMyzelGroup,
      workspaceOrigin: meta.workspaceOrigin,
      transitionGuard: meta.transitionGuard,
      balanceCarrier: meta.balanceCarrier,
      routeSummary: meta.routeSummary,
      stabilizeBy: meta.stabilizeBy,
      rootFollowPreferred: meta.rootFollowPreferred,
      rootFollowGranularProfile: meta.rootFollowGranularProfile,
      spectralGranularBridge: meta.spectralGranularBridge,
      audioPaintImportDetailJson: meta.audioPaintImportDetailJson,
      rawAudioUnavailable: meta.rawAudioUnavailable === true,
      rawAudioReason: meta.rawAudioReason,
      audioIdentityKey: meta.audioIdentityKey,
      audioIdentitySource: meta.audioIdentitySource
    },
    provenance: { createdAt }
  };
}

/** @param {any} pkg @returns {string[]} */
function validateMaterialPackage(pkg) {
  /** @type {string[]} */
  const errors = [];
  if (pkg.schemaVersion !== qT) errors.push("unsupported schemaVersion");
  if (!pkg.id) errors.push("missing id");
  if (!pkg.name) errors.push("missing name");
  if (!pkg.role) errors.push("missing role");
  if (!pkg.audio?.blob) errors.push("missing audio blob");
  if (!Number.isFinite(pkg.timing?.bpm) || pkg.timing.bpm <= 0) errors.push("invalid bpm");
  if (!Number.isFinite(pkg.timing?.bars) || pkg.timing.bars <= 0) errors.push("invalid bars");
  if (!Number.isFinite(pkg.timing?.loopStartSec)) errors.push("invalid loopStartSec");
  if (!Number.isFinite(pkg.timing?.loopEndSec)) errors.push("invalid loopEndSec");
  if (!Number.isFinite(pkg.timing?.intendedLoopDurationSec)) errors.push("invalid intendedLoopDurationSec");
  return errors;
}

// File exports reference a sibling WAV by name. Never serialize the Blob into JSON.
/** @param {import('../ts/live/materialLibrary').MaterialPackage} pkg @param {string} fileName */
function createMaterialManifest(pkg, fileName) {
  return {
    ...pkg,
    audio: {
      kind: pkg.audio.kind,
      mimeType: pkg.audio.mimeType,
      durationSec: pkg.audio.durationSec,
      channels: pkg.audio.channels,
      sampleRate: pkg.audio.sampleRate,
      fileName
    }
  };
}

// Only the live entry owns a browser object URL. The package carries the Blob.
/** @param {import('../ts/live/materialLibrary').MaterialPackage} pkg @returns {import('../ts/live/materialLibrary').MaterialEntry} */
function packageToMaterialEntry(pkg) {
  return {
    id: pkg.id,
    name: pkg.name,
    role: pkg.role,
    bpm: pkg.timing.bpm,
    bars: pkg.timing.bars,
    beatsPerBar: pkg.timing.beatsPerBar ?? 4,
    guideSegments: pkg.guide?.segmentsPerBar ?? 1,
    guideMarkers: pkg.guide?.markers16 ? pkg.guide.markers16.slice() : [],
    loopStartSec: pkg.timing.loopStartSec,
    loopEndSec: pkg.timing.loopEndSec,
    rootHz: pkg.pitch?.rootHz ?? null,
    sourceVersion: pkg.renderInfo?.sourceVersion ?? "unknown",
    renderMode: pkg.renderInfo?.renderMode ?? "unknown",
    durationSec: pkg.audio.durationSec ?? pkg.timing.loopEndSec,
    intendedLoopDurationSec: pkg.timing.intendedLoopDurationSec,
    preferredMyzelGroup: pkg.renderInfo?.preferredMyzelGroup,
    workspaceOrigin: pkg.renderInfo?.workspaceOrigin,
    transitionGuard: pkg.renderInfo?.transitionGuard,
    balanceCarrier: pkg.renderInfo?.balanceCarrier,
    routeSummary: pkg.renderInfo?.routeSummary,
    stabilizeBy: pkg.renderInfo?.stabilizeBy,
    rootFollowPreferred: pkg.renderInfo?.rootFollowPreferred ?? false,
    rootFollowGranularProfile: pkg.renderInfo?.rootFollowGranularProfile,
    spectralGranularBridge: pkg.renderInfo?.spectralGranularBridge,
    audioPaintImportDetailJson: pkg.renderInfo?.audioPaintImportDetailJson,
    rawAudioUnavailable: pkg.renderInfo?.rawAudioUnavailable === true,
    rawAudioReason: pkg.renderInfo?.rawAudioReason,
    audioIdentityKey: pkg.renderInfo?.audioIdentityKey,
    audioIdentitySource: pkg.renderInfo?.audioIdentitySource,
    blob: pkg.audio.blob,
    blobUrl: URL.createObjectURL(pkg.audio.blob),
    createdAt: Date.parse(pkg.provenance?.createdAt ?? "") || Date.now()
  };
}

// The library applies its own tempo policy after package validation.
// Forge renders use the author’s tempo to determine the length of the audio.
/** @param {any} meta */
function normalizeMaterialMetadata(meta) {
  const preserveLoopTempo = meta.role === "loop" && (
    meta.renderMode?.startsWith("carrier-donor-v2") ||
    meta.renderMode?.startsWith("carrier-integral-") ||
    meta.workspaceOrigin === "spectralforge-v2" ||
    meta.workspaceOrigin === "spectralforge-carrier-integral" ||
    meta.workspaceOrigin === "spectral-forge-rendered-hearing"
  );
  const useReferenceTempo = meta.role === "loop" && !preserveLoopTempo && meta.renderMode !== "live-pcm";
  const bpm = useReferenceTempo ? u3 : materialExportBpm(meta);
  return { ...meta, bpm };
}

/** @param {import('../ts/live/materialLibrary').MaterialEntry} entry @returns {import('../ts/live/materialLibrary').MaterialEntry} */
function normalizeMaterialEntry(entry) {
  return {
    ...normalizeMaterialMetadata(entry),
    id: entry.id,
    blob: entry.blob,
    blobUrl: entry.blobUrl,
    createdAt: entry.createdAt
  };
}

// Publish synchronously. Snapshot callers can await this exact IndexedDB write.
// A "registered" event on its own does not confirm durable storage.
/** @param {import('../ts/live/materialLibrary').MaterialPackage} pkg @param {((write: Promise<any>) => void) | null} [onPersistence] */
function registerExternalMaterialPackage(pkg, onPersistence = null) {
  if (__xenMaterialImportBusy) throw new Error("Material import in progress");
  uh();
  const errors = validateMaterialPackage(pkg);
  if (errors.length) throw new Error(`Invalid Xensonar material package: ${errors.join(", ")}`);

  const entry = normalizeMaterialEntry(packageToMaterialEntry(pkg));
  __materialNextWrite(entry.id);
  Ww.delete(entry.id);
  GS([entry, ...Ei.entries.filter((/** @type {import('../ts/live/materialLibrary').MaterialEntry} */ previous) => previous.id !== entry.id)]);

  const write = KT(entry);
  if (typeof onPersistence === "function") onPersistence(write);
  write.catch((/** @type {any} */ error) => console.warn("[xensonar][material-library][persist]", error));
  Vw("registered", { id: entry.id, role: entry.role, name: entry.name });
  return entry;
}

