/* TS-MOD-12: Unified Live Runtime, Material Track, Recording, and Spectral Forge
   Lifecycle & Disposal Registries.
   Built by tools/ts_module.cjs into __XenTs_lifecycleRegistries.
   Zone: WARM/COLD (resource registration & release tracking; zero DOM/AudioNode writes). */

export type LiveRuntimeResourceStatus = 'active' | 'released' | 'replaced' | 'unknown' | 'failed';

export interface LiveRuntimeResourceInput {
  readonly id?: string;
  readonly kind: string;
  readonly subsystem: string;
  readonly label: string;
  readonly owner?: string;
  readonly meta?: Record<string, unknown>;
}

export interface LiveRuntimeResourceFailureInput {
  readonly id?: string;
  readonly kind: string;
  readonly subsystem: string;
  readonly label: string;
  readonly owner?: string;
  readonly reason?: string;
}

export interface LiveRuntimeResourceRecord {
  readonly id: string;
  readonly kind: string;
  readonly subsystem: string;
  readonly label: string;
  readonly owner: string;
  readonly status: LiveRuntimeResourceStatus;
  readonly createdAtPerfNowMs: number;
  readonly lastPerfNowMs: number;
  readonly releasedAtPerfNowMs: number | null;
  readonly releaseReason?: string;
  readonly meta?: Record<string, unknown>;
}

export interface LiveRuntimeResourceStats {
  registered: number;
  active: number;
  released: number;
  replaced: number;
  unknown: number;
  failed: number;
  lastPerfNowMs: number;
}

export interface LiveRuntimeResourceHandle {
  readonly id: string;
  readonly kind: string;
  readonly subsystem: string;
  readonly label: string;
  readonly markReleased: (reason?: string) => boolean;
  readonly markUnknown: (reason?: string) => boolean;
  readonly isActive: () => boolean;
}

const activeResources = new Map<string, LiveRuntimeResourceRecord>();
const labelStats = new Map<string, LiveRuntimeResourceStats>();
const eventHistory: LiveRuntimeResourceRecord[] = [];
let nextAutoResourceId = 1;

export function nowPerfMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function resolveResourceId(input: LiveRuntimeResourceInput): string {
  if (input.id?.trim()) return input.id.trim();
  const seq = nextAutoResourceId;
  nextAutoResourceId += 1;
  return `${input.subsystem}:${input.kind}:${input.label}:${seq}`;
}

function cloneMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  return meta ? { ...meta } : undefined;
}

function recordHistory(entry: LiveRuntimeResourceRecord, maxEntries = 220): void {
  eventHistory.push({ ...entry, meta: entry.meta ? { ...entry.meta } : undefined });
  if (eventHistory.length > maxEntries) {
    eventHistory.splice(0, eventHistory.length - maxEntries);
  }
}

function ensureLabelStats(label: string): LiveRuntimeResourceStats {
  const existing = labelStats.get(label);
  if (existing) return existing;
  const created: LiveRuntimeResourceStats = {
    registered: 0,
    active: 0,
    released: 0,
    replaced: 0,
    unknown: 0,
    failed: 0,
    lastPerfNowMs: 0,
  };
  labelStats.set(label, created);
  return created;
}

function bumpLabelStats(
  label: string,
  event: 'registered' | 'active' | 'released' | 'replaced' | 'unknown' | 'failed',
  atMs: number
): void {
  const stats = ensureLabelStats(label);
  if (event === 'registered' || event === 'active') stats.registered += 1;
  if (event === 'released') stats.released += 1;
  if (event === 'replaced') stats.replaced += 1;
  if (event === 'unknown') stats.unknown += 1;
  if (event === 'failed') stats.failed += 1;
  stats.lastPerfNowMs = atMs;
}

function createHandle(record: LiveRuntimeResourceRecord): LiveRuntimeResourceHandle {
  return {
    id: record.id,
    kind: record.kind,
    subsystem: record.subsystem,
    label: record.label,
    markReleased: (reason?: string) => markLiveRuntimeResourceReleased(record.id, reason),
    markUnknown: (reason?: string) => markLiveRuntimeResourceUnknown(record.id, reason),
    isActive: () => activeResources.has(record.id),
  };
}

export function registerLiveRuntimeResource(
  input: LiveRuntimeResourceInput
): LiveRuntimeResourceHandle {
  const atMs = nowPerfMs();
  const id = resolveResourceId(input);
  const owner = input.owner?.trim() || 'unknown';
  const prev = activeResources.get(id);
  if (prev) {
    const replaced: LiveRuntimeResourceRecord = {
      ...prev,
      status: 'replaced',
      lastPerfNowMs: atMs,
      releasedAtPerfNowMs: atMs,
      releaseReason: 'replaced-by-new-registration',
    };
    activeResources.delete(id);
    bumpLabelStats(prev.label, 'replaced', atMs);
    recordHistory(replaced);
  }
  const record: LiveRuntimeResourceRecord = {
    id,
    kind: input.kind,
    subsystem: input.subsystem,
    label: input.label,
    owner,
    status: 'active',
    createdAtPerfNowMs: atMs,
    lastPerfNowMs: atMs,
    releasedAtPerfNowMs: null,
    meta: cloneMeta(input.meta),
  };
  activeResources.set(id, record);
  bumpLabelStats(input.label, 'registered', atMs);
  recordHistory(record);
  return createHandle(record);
}

export function markLiveRuntimeResourceReleased(
  id: string | null | undefined,
  reason = 'caller-released'
): boolean {
  if (!id) return false;
  const existing = activeResources.get(id);
  if (!existing) return false;
  const atMs = nowPerfMs();
  activeResources.delete(id);
  const released: LiveRuntimeResourceRecord = {
    ...existing,
    status: 'released',
    lastPerfNowMs: atMs,
    releasedAtPerfNowMs: atMs,
    releaseReason: reason,
  };
  bumpLabelStats(existing.label, 'released', atMs);
  recordHistory(released);
  return true;
}

export function markLiveRuntimeResourceUnknown(
  id: string | null | undefined,
  reason = 'unknown-native-or-external-release'
): boolean {
  if (!id) return false;
  const existing = activeResources.get(id);
  if (!existing) return false;
  const atMs = nowPerfMs();
  activeResources.delete(id);
  const unknown: LiveRuntimeResourceRecord = {
    ...existing,
    status: 'unknown',
    lastPerfNowMs: atMs,
    releasedAtPerfNowMs: atMs,
    releaseReason: reason,
  };
  bumpLabelStats(existing.label, 'unknown', atMs);
  recordHistory(unknown);
  return true;
}

export function markLiveRuntimeResourceFailed(input: LiveRuntimeResourceFailureInput): void {
  const atMs = nowPerfMs();
  const failed: LiveRuntimeResourceRecord = {
    id: input.id ?? `${input.subsystem}:${input.kind}:${input.label}:failed:${atMs}`,
    kind: input.kind,
    subsystem: input.subsystem,
    label: input.label,
    owner: input.owner ?? 'unknown',
    status: 'failed',
    createdAtPerfNowMs: atMs,
    lastPerfNowMs: atMs,
    releasedAtPerfNowMs: atMs,
    releaseReason: input.reason ?? 'registration-or-runtime-failed',
  };
  bumpLabelStats(failed.label, 'failed', atMs);
  recordHistory(failed);
}

export interface LiveRuntimeDisposalRegistrySnapshot {
  readonly activeResources: LiveRuntimeResourceRecord[];
  readonly recent: LiveRuntimeResourceRecord[];
  readonly byLabel: Record<string, LiveRuntimeResourceStats>;
}

export function snapshotLiveRuntimeDisposalRegistry(): LiveRuntimeDisposalRegistrySnapshot {
  const byLabel: Record<string, LiveRuntimeResourceStats> = {};
  for (const [label, stats] of labelStats.entries()) {
    let activeCount = 0;
    for (const entry of activeResources.values()) {
      if (entry.label === label) activeCount += 1;
    }
    byLabel[label] = { ...stats, active: activeCount };
  }
  return {
    activeResources: Array.from(activeResources.values()),
    recent: eventHistory.slice(),
    byLabel,
  };
}

export function resetLiveRuntimeDisposalRegistryForTests(): void {
  activeResources.clear();
  labelStats.clear();
  eventHistory.length = 0;
  nextAutoResourceId = 1;
}

/* --- Material Track Lifecycle Registry --- */

export const MATERIAL_TRACK_AUDIO_SOURCE_RESOURCE_ID = 'material-track:active-audio-source';
export const MATERIAL_TRACK_GAIN_NODE_RESOURCE_ID = 'material-track:active-gain-node';
export const MATERIAL_TRACK_AUDIO_SOURCE_LABEL = 'material-track.audio-source';
export const MATERIAL_TRACK_GAIN_NODE_LABEL = 'material-track.gain-node';
export const MATERIAL_TRACK_CACHE_ENTRY_LABEL = 'material-track.cache-entry';

export interface MaterialEntryRef {
  readonly id: string;
  readonly name?: string;
}

export interface MaterialAudioBufferRef {
  readonly duration: number;
  readonly numberOfChannels: number;
  readonly sampleRate: number;
}

export interface MaterialTrackAudioSourceParams {
  readonly entry: MaterialEntryRef;
  readonly loopStart: number;
  readonly loopEnd: number;
  readonly playbackRate: number;
  readonly startAt: number;
  readonly syncToBeat: boolean;
}

export function safeMaterialEntryLabel(entry: MaterialEntryRef): string {
  return String(entry.name || entry.id || 'material').slice(0, 96);
}

export function materialTrackCacheEntryResourceId(id: string): string {
  return `material-track:cache-entry:${id}`;
}

export function registerMaterialTrackCacheEntry(
  entry: MaterialEntryRef,
  buffer: MaterialAudioBufferRef
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: materialTrackCacheEntryResourceId(entry.id),
    kind: 'cache',
    subsystem: 'material-track',
    label: MATERIAL_TRACK_CACHE_ENTRY_LABEL,
    owner: 'material/materialTrackLifecycleRegistry.registerMaterialTrackCacheEntry',
    meta: {
      materialId: entry.id,
      materialName: safeMaterialEntryLabel(entry),
      durationSec: Number.isFinite(buffer.duration) ? Number(buffer.duration.toFixed(4)) : null,
      channels: buffer.numberOfChannels,
      sampleRate: buffer.sampleRate,
    },
  });
}

export function markMaterialTrackCacheEntryReleased(
  id: string,
  reason = 'material-track-cache-entry-released'
): boolean {
  return markLiveRuntimeResourceReleased(materialTrackCacheEntryResourceId(id), reason);
}

export function markMaterialTrackAllCacheEntriesReleased(
  cacheMap: Map<string, unknown>,
  reason = 'material-track-cache-cleared'
): number {
  let count = 0;
  for (const key of cacheMap.keys()) {
    if (markMaterialTrackCacheEntryReleased(key, reason)) count += 1;
  }
  return count;
}

export function registerMaterialTrackAudioSource(
  params: MaterialTrackAudioSourceParams
): LiveRuntimeResourceHandle {
  const { entry, loopStart, loopEnd, playbackRate, startAt, syncToBeat } = params;
  return registerLiveRuntimeResource({
    id: MATERIAL_TRACK_AUDIO_SOURCE_RESOURCE_ID,
    kind: 'audio-source',
    subsystem: 'material-track',
    label: MATERIAL_TRACK_AUDIO_SOURCE_LABEL,
    owner: 'material/materialTrackLifecycleRegistry.registerMaterialTrackAudioSource',
    meta: {
      materialId: entry.id,
      materialName: safeMaterialEntryLabel(entry),
      loopStart: Number(loopStart.toFixed(4)),
      loopEnd: Number(loopEnd.toFixed(4)),
      playbackRate: Number(playbackRate.toFixed(4)),
      startAt: Number(startAt.toFixed(4)),
      syncToBeat,
    },
  });
}

export function registerMaterialTrackGainNode(
  entry: MaterialEntryRef,
  volume: number
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: MATERIAL_TRACK_GAIN_NODE_RESOURCE_ID,
    kind: 'audio-node',
    subsystem: 'material-track',
    label: MATERIAL_TRACK_GAIN_NODE_LABEL,
    owner: 'material/materialTrackLifecycleRegistry.registerMaterialTrackGainNode',
    meta: {
      materialId: entry.id,
      materialName: safeMaterialEntryLabel(entry),
      volume: Number(volume.toFixed(4)),
    },
  });
}

export function markMaterialTrackAudioSourceReleased(
  reason = 'material-track-audio-source-released'
): boolean {
  return markLiveRuntimeResourceReleased(MATERIAL_TRACK_AUDIO_SOURCE_RESOURCE_ID, reason);
}

export function markMaterialTrackGainNodeReleased(
  reason = 'material-track-gain-node-released'
): boolean {
  return markLiveRuntimeResourceReleased(MATERIAL_TRACK_GAIN_NODE_RESOURCE_ID, reason);
}

export function markMaterialTrackPlaybackFailed(
  entry: MaterialEntryRef | null | undefined,
  reason = 'material-track-playback-failed'
): void {
  markLiveRuntimeResourceFailed({
    id: entry ? `material-track:playback-failed:${entry.id}` : undefined,
    kind: 'audio-source',
    subsystem: 'material-track',
    label: MATERIAL_TRACK_AUDIO_SOURCE_LABEL,
    owner: 'material/materialTrackLifecycleRegistry.markMaterialTrackPlaybackFailed',
    reason,
  });
}

/* --- Recording Disposal Registry --- */

export const RECORDING_MEDIA_RECORDER_RESOURCE_ID = 'recording:media-recorder';
export const RECORDING_MAX_DURATION_TIMEOUT_RESOURCE_ID = 'recording:max-duration-timeout';
export const RECORDING_DURATION_DISPLAY_TICK_RESOURCE_ID =
  'recording:duration-display-second-tick';
export const RECORDING_PREVIEW_PLAYHEAD_RAF_RESOURCE_ID = 'recording:preview-playhead-raf';
export const RECORDING_MARKER_HOTKEY_LISTENER_RESOURCE_ID = 'recording:marker-hotkey-listener';

export interface BlobMetaLike {
  readonly size: number;
  readonly type?: string;
}

export function recordingPreviewObjectUrlResourceId(url: string): string {
  return `recording:object-url:${url}`;
}

export function recordingDownloadObjectUrlResourceId(url: string): string {
  return `recording:download-object-url:${url}`;
}

export function registerRecordingPreviewObjectUrl(
  url: string,
  blob: BlobMetaLike
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: recordingPreviewObjectUrlResourceId(url),
    kind: 'object-url',
    subsystem: 'recording',
    label: 'recording.preview.object-url',
    owner: 'recording/recordingDisposalRegistry.registerRecordingPreviewObjectUrl',
    meta: { size: blob.size, type: blob.type || 'unknown' },
  });
}

export function markRecordingPreviewObjectUrlReleased(
  url: string | null | undefined,
  reason = 'recording-preview-object-url-revoked'
): boolean {
  return url ? markLiveRuntimeResourceReleased(recordingPreviewObjectUrlResourceId(url), reason) : false;
}

export function registerRecordingDownloadObjectUrl(
  url: string,
  blob: BlobMetaLike,
  filename: string,
  revokeDelayMs: number
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: recordingDownloadObjectUrlResourceId(url),
    kind: 'object-url',
    subsystem: 'recording',
    label: 'recording.download.object-url',
    owner: 'recording/recordingDisposalRegistry.registerRecordingDownloadObjectUrl',
    meta: { filename, size: blob.size, type: blob.type || 'unknown', revokeDelayMs },
  });
}

export function markRecordingDownloadObjectUrlReleased(
  url: string | null | undefined,
  reason = 'recording-download-object-url-revoked'
): boolean {
  return url ? markLiveRuntimeResourceReleased(recordingDownloadObjectUrlResourceId(url), reason) : false;
}

export function registerRecordingDurationDisplaySecondTick(): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: RECORDING_DURATION_DISPLAY_TICK_RESOURCE_ID,
    kind: 'interval',
    subsystem: 'recording',
    label: 'recording.duration.display-second-tick',
    owner: 'recording/recordingDisposalRegistry.registerRecordingDurationDisplaySecondTick',
    meta: { visibleResolutionMs: 1000, pollIntervalMs: 1000 },
  });
}

export function registerRecordingPreviewPlayheadRaf(
  hasPreviewUrl: boolean
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: RECORDING_PREVIEW_PLAYHEAD_RAF_RESOURCE_ID,
    kind: 'animation-frame',
    subsystem: 'recording',
    label: 'recording.preview.playhead-raf',
    owner: 'recording/recordingDisposalRegistry.registerRecordingPreviewPlayheadRaf',
    meta: { hasPreviewUrl },
  });
}

export function registerRecordingMarkerHotkeyListener(): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: RECORDING_MARKER_HOTKEY_LISTENER_RESOURCE_ID,
    kind: 'event-listener',
    subsystem: 'recording',
    label: 'recording.marker.hotkey-listener',
    owner: 'recording/recordingDisposalRegistry.registerRecordingMarkerHotkeyListener',
    meta: { event: 'keydown' },
  });
}

export function registerRecordingMediaRecorder(
  sourceMode: string,
  mimeType: string
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: RECORDING_MEDIA_RECORDER_RESOURCE_ID,
    kind: 'media-recorder',
    subsystem: 'recording',
    label: 'recording.media-recorder',
    owner: 'recording/recordingDisposalRegistry.registerRecordingMediaRecorder',
    meta: { sourceMode, mimeType },
  });
}

export function markRecordingMediaRecorderReleased(
  reason = 'recording-media-recorder-released'
): boolean {
  return markLiveRuntimeResourceReleased(RECORDING_MEDIA_RECORDER_RESOURCE_ID, reason);
}

export function markRecordingMediaRecorderFailed(
  reason = 'recording-media-recorder-failed'
): void {
  markLiveRuntimeResourceFailed({
    id: `${RECORDING_MEDIA_RECORDER_RESOURCE_ID}:failed`,
    kind: 'media-recorder',
    subsystem: 'recording',
    label: 'recording.media-recorder',
    owner: 'recording/recordingDisposalRegistry.markRecordingMediaRecorderFailed',
    reason,
  });
}

export function registerRecordingMaxDurationTimeout(
  maxRecordingMs: number
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: RECORDING_MAX_DURATION_TIMEOUT_RESOURCE_ID,
    kind: 'timeout',
    subsystem: 'recording',
    label: 'recording.max-duration-timeout',
    owner: 'recording/recordingDisposalRegistry.registerRecordingMaxDurationTimeout',
    meta: { maxRecordingMs },
  });
}

export function markRecordingMaxDurationTimeoutReleased(
  reason = 'recording-max-duration-timeout-released'
): boolean {
  return markLiveRuntimeResourceReleased(RECORDING_MAX_DURATION_TIMEOUT_RESOURCE_ID, reason);
}

/* --- Spectral Forge Preview & Source Asset Lifecycle Registry --- */

export const SPECTRAL_FORGE_MAIN_SOURCE_ASSET_RESOURCE_ID = 'spectral-forge:source-asset:main';
export const SPECTRAL_FORGE_EMBODIMENT_SOURCE_ASSET_RESOURCE_ID =
  'spectral-forge:source-asset:embodiment';
export const SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_RESOURCE_ID =
  'spectral-forge:preview-audio-source';
export const SPECTRAL_FORGE_PREVIEW_RAF_RESOURCE_ID = 'spectral-forge:preview-position-raf';
export const SPECTRAL_FORGE_SOURCE_ASSET_LABEL = 'spectral-forge.source-asset';
export const SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_LABEL = 'spectral-forge.preview.audio-source';
export const SPECTRAL_FORGE_PREVIEW_RAF_LABEL = 'spectral-forge.preview.position-raf';
export const SPECTRAL_FORGE_DOWNLOAD_OBJECT_URL_LABEL = 'spectral-forge.download.object-url';
export const SPECTRAL_FORGE_IMAGE_OBJECT_URL_LABEL = 'spectral-forge.image.object-url';

export interface SpectralForgePreviewAudioParams {
  readonly mode: string;
  readonly durationSec: number;
  readonly playbackRate: number;
  readonly loopPreview: boolean;
}

export interface SpectralForgePreviewRafParams {
  readonly mode: string;
  readonly loopPreview: boolean;
}

export interface SpectralForgeSourceAssetLike {
  readonly fileName?: string;
  readonly sampleRate?: number;
  readonly originalDuration?: number;
  readonly importStartSec?: number;
  readonly importDurationSec?: number;
  readonly monoSamples?: { readonly length: number } | null;
}

export function roundSafeLifecycleNumber(value: number | undefined, digits = 4): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Number(value.toFixed(digits)) : null;
}

function spectralForgeObjectUrlId(kind: string, url: string): string {
  return `spectral-forge:${kind}:${url}`;
}

export function registerSpectralForgePreviewAudioSource(
  params: SpectralForgePreviewAudioParams
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_RESOURCE_ID,
    kind: 'audio-source',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_LABEL,
    owner: 'spectralForge/lifecycle.registerSpectralForgePreviewAudioSource',
    meta: {
      mode: params.mode,
      durationSec: roundSafeLifecycleNumber(params.durationSec),
      playbackRate: roundSafeLifecycleNumber(params.playbackRate),
      loopPreview: params.loopPreview,
    },
  });
}

export function markSpectralForgePreviewAudioSourceReleased(
  reason = 'spectral-forge-preview-source-released'
): boolean {
  return markLiveRuntimeResourceReleased(SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_RESOURCE_ID, reason);
}

export function registerSpectralForgePreviewAnimationFrame(
  params: SpectralForgePreviewRafParams
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: SPECTRAL_FORGE_PREVIEW_RAF_RESOURCE_ID,
    kind: 'animation-frame',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_PREVIEW_RAF_LABEL,
    owner: 'spectralForge/lifecycle.registerSpectralForgePreviewAnimationFrame',
    meta: { mode: params.mode, loopPreview: params.loopPreview },
  });
}

export function markSpectralForgePreviewAnimationFrameReleased(
  reason = 'spectral-forge-preview-raf-released'
): boolean {
  return markLiveRuntimeResourceReleased(SPECTRAL_FORGE_PREVIEW_RAF_RESOURCE_ID, reason);
}

export function registerSpectralForgeDownloadObjectUrl(
  url: string,
  blob: BlobMetaLike,
  fileName: string,
  owner = 'spectral-forge-download'
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: spectralForgeObjectUrlId('download-object-url', url),
    kind: 'object-url',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_DOWNLOAD_OBJECT_URL_LABEL,
    owner,
    meta: { fileName, size: blob.size, type: blob.type || 'unknown' },
  });
}

export function markSpectralForgeDownloadObjectUrlReleased(
  url: string | null | undefined,
  reason = 'spectral-forge-download-object-url-revoked'
): boolean {
  return url
    ? markLiveRuntimeResourceReleased(spectralForgeObjectUrlId('download-object-url', url), reason)
    : false;
}

export function registerSpectralForgeImageObjectUrl(
  url: string,
  blob: BlobMetaLike,
  purpose: string,
  owner = 'spectral-forge-image-import'
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: spectralForgeObjectUrlId('image-object-url', url),
    kind: 'object-url',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_IMAGE_OBJECT_URL_LABEL,
    owner,
    meta: { purpose, size: blob.size, type: blob.type || 'unknown' },
  });
}

export function markSpectralForgeImageObjectUrlReleased(
  url: string | null | undefined,
  reason = 'spectral-forge-image-object-url-revoked'
): boolean {
  return url
    ? markLiveRuntimeResourceReleased(spectralForgeObjectUrlId('image-object-url', url), reason)
    : false;
}

export function safeSpectralForgeSourceAssetMeta(
  asset: SpectralForgeSourceAssetLike | null | undefined
): Record<string, unknown> | undefined {
  if (!asset) return undefined;
  return {
    fileName: asset.fileName,
    sampleRate: asset.sampleRate,
    originalDuration: roundSafeLifecycleNumber(asset.originalDuration),
    importStartSec: roundSafeLifecycleNumber(asset.importStartSec),
    importDurationSec: roundSafeLifecycleNumber(asset.importDurationSec),
    samples: asset.monoSamples?.length ?? null,
  };
}

export function spectralForgeSourceAssetResourceId(context: string): string {
  return context === 'embodiment'
    ? SPECTRAL_FORGE_EMBODIMENT_SOURCE_ASSET_RESOURCE_ID
    : SPECTRAL_FORGE_MAIN_SOURCE_ASSET_RESOURCE_ID;
}

export function registerSpectralForgeSourceAsset(
  asset: SpectralForgeSourceAssetLike | null | undefined,
  context: string
): LiveRuntimeResourceHandle | null {
  if (!asset) return null;
  return registerLiveRuntimeResource({
    id: spectralForgeSourceAssetResourceId(context),
    kind: 'source-asset',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_SOURCE_ASSET_LABEL,
    owner: 'spectralForge/lifecycle.registerSpectralForgeSourceAsset',
    meta: { context, ...safeSpectralForgeSourceAssetMeta(asset) },
  });
}

export function markSpectralForgeSourceAssetReleased(
  context: string,
  reason = 'spectral-forge-source-asset-released'
): boolean {
  return markLiveRuntimeResourceReleased(spectralForgeSourceAssetResourceId(context), reason);
}
