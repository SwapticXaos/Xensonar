/* TS-MOD-12: Unified Live Runtime Disposal & Audio/Material/Recording/Forge Lifecycle Registries,
   recombined from:
     - src/rhythm/02a_session_power_and_room_shell.js (liveRuntimeDisposalRegistry)
     - src/audio/01_voice_and_rfl_ownership.js (materialTrackLifecycleRegistry)
     - src/audio/01b_material_library_and_rfl_bank.js (recordingDisposalRegistry + spectralForgePreviewLifecycleRegistry)
     - src/rooms/lab.js (registerSpectralForgeSourceAsset)
   Donor references in origin/reference/ts-400.2:
     - src/features/xensonar/recording/recordingDisposalRegistry.ts
     - src/features/xensonar/material/materialTrackLifecycleRegistry.ts
     - src/features/l3lab/spectralForge/lifecycle/spectralForgePreviewLifecycleRegistry.ts
   Built by tools/ts_module.cjs into __XenTs_lifecycleRegistries.
   Zone: WARM/KALT (control-rate resource accounting & disposal tracking). Zero DOM reads/writes. */

export type LiveRuntimeResourceKind =
  | 'object-url'
  | 'animation-frame'
  | 'interval'
  | 'timeout'
  | 'event-listener'
  | 'media-recorder'
  | 'audio-source'
  | 'audio-node'
  | 'cache'
  | 'source-asset'
  | (string & {});

export type LiveRuntimeResourceStatus =
  | 'active'
  | 'released'
  | 'replaced'
  | 'unknown'
  | 'failed';

export interface LiveRuntimeResourceInput {
  readonly id?: string;
  readonly kind: LiveRuntimeResourceKind;
  readonly subsystem: string;
  readonly label: string;
  readonly owner?: string;
  readonly meta?: Record<string, unknown>;
}

export interface LiveRuntimeResourceEntry {
  readonly id: string;
  readonly kind: LiveRuntimeResourceKind;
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

export interface LiveRuntimeResourceHandle {
  readonly id: string;
  readonly kind: LiveRuntimeResourceKind;
  readonly subsystem: string;
  readonly label: string;
  readonly markReleased: (reason?: string) => boolean;
  readonly markUnknown: (reason?: string) => boolean;
  readonly isActive: () => boolean;
}

export interface LiveRuntimeResourceLabelCounters {
  registered: number;
  active: number;
  released: number;
  replaced: number;
  unknown: number;
  failed: number;
  lastPerfNowMs: number;
}

export interface LiveRuntimeResourceFailureInput {
  readonly id?: string;
  readonly kind: LiveRuntimeResourceKind;
  readonly subsystem: string;
  readonly label: string;
  readonly owner?: string;
  readonly reason?: string;
}

export interface LiveRuntimeDisposalRegistrySnapshot {
  readonly activeResources: LiveRuntimeResourceEntry[];
  readonly recent: LiveRuntimeResourceEntry[];
  readonly byLabel: Record<string, LiveRuntimeResourceLabelCounters>;
}

const MAX_RECENT_HISTORY = 220;
const activeResourcesMap = new Map<string, LiveRuntimeResourceEntry>();
const countersByLabel = new Map<string, LiveRuntimeResourceLabelCounters>();
const recentHistory: LiveRuntimeResourceEntry[] = [];
let nextResourceSequence = 1;

export function nowPerfMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function resolveResourceId(input: LiveRuntimeResourceInput): string {
  const explicit = input.id?.trim();
  if (explicit) return explicit;
  const seq = nextResourceSequence;
  nextResourceSequence += 1;
  return `${input.subsystem}:${input.kind}:${input.label}:${seq}`;
}

function cloneMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  return { ...meta };
}

function pushRecentEntry(entry: LiveRuntimeResourceEntry, maxLen = MAX_RECENT_HISTORY): void {
  recentHistory.push({ ...entry, meta: cloneMeta(entry.meta) });
  if (recentHistory.length > maxLen) {
    recentHistory.splice(0, recentHistory.length - maxLen);
  }
}

function ensureLabelCounters(label: string): LiveRuntimeResourceLabelCounters {
  const existing = countersByLabel.get(label);
  if (existing) return existing;
  const created: LiveRuntimeResourceLabelCounters = {
    registered: 0,
    active: 0,
    released: 0,
    replaced: 0,
    unknown: 0,
    failed: 0,
    lastPerfNowMs: 0,
  };
  countersByLabel.set(label, created);
  return created;
}

function recordLabelTransition(
  label: string,
  kind: 'registered' | LiveRuntimeResourceStatus,
  tsMs: number,
): void {
  const counters = ensureLabelCounters(label);
  if (kind === 'registered' || kind === 'active') counters.registered += 1;
  if (kind === 'released') counters.released += 1;
  if (kind === 'replaced') counters.replaced += 1;
  if (kind === 'unknown') counters.unknown += 1;
  if (kind === 'failed') counters.failed += 1;
  counters.lastPerfNowMs = tsMs;
}

function makeResourceHandle(entry: LiveRuntimeResourceEntry): LiveRuntimeResourceHandle {
  return {
    id: entry.id,
    kind: entry.kind,
    subsystem: entry.subsystem,
    label: entry.label,
    markReleased: (reason?: string) => markLiveRuntimeResourceReleased(entry.id, reason),
    markUnknown: (reason?: string) => markLiveRuntimeResourceUnknown(entry.id, reason),
    isActive: () => activeResourcesMap.has(entry.id),
  };
}

export function registerLiveRuntimeResource(
  input: LiveRuntimeResourceInput,
): LiveRuntimeResourceHandle {
  const tsMs = nowPerfMs();
  const id = resolveResourceId(input);
  const owner = input.owner?.trim() || 'unknown';
  const previous = activeResourcesMap.get(id);
  if (previous) {
    const replaced: LiveRuntimeResourceEntry = {
      ...previous,
      status: 'replaced',
      lastPerfNowMs: tsMs,
      releasedAtPerfNowMs: tsMs,
      releaseReason: 'replaced-by-new-registration',
    };
    activeResourcesMap.delete(id);
    recordLabelTransition(previous.label, 'replaced', tsMs);
    pushRecentEntry(replaced);
  }
  const activeEntry: LiveRuntimeResourceEntry = {
    id,
    kind: input.kind,
    subsystem: input.subsystem,
    label: input.label,
    owner,
    status: 'active',
    createdAtPerfNowMs: tsMs,
    lastPerfNowMs: tsMs,
    releasedAtPerfNowMs: null,
    meta: cloneMeta(input.meta),
  };
  activeResourcesMap.set(id, activeEntry);
  recordLabelTransition(input.label, 'registered', tsMs);
  pushRecentEntry(activeEntry);
  return makeResourceHandle(activeEntry);
}

export function markLiveRuntimeResourceReleased(
  id: string | null | undefined,
  reason = 'caller-released',
): boolean {
  if (!id) return false;
  const existing = activeResourcesMap.get(id);
  if (!existing) return false;
  const tsMs = nowPerfMs();
  activeResourcesMap.delete(id);
  const released: LiveRuntimeResourceEntry = {
    ...existing,
    status: 'released',
    lastPerfNowMs: tsMs,
    releasedAtPerfNowMs: tsMs,
    releaseReason: reason,
  };
  recordLabelTransition(existing.label, 'released', tsMs);
  pushRecentEntry(released);
  return true;
}

export function markLiveRuntimeResourceUnknown(
  id: string | null | undefined,
  reason = 'unknown-native-or-external-release',
): boolean {
  if (!id) return false;
  const existing = activeResourcesMap.get(id);
  if (!existing) return false;
  const tsMs = nowPerfMs();
  activeResourcesMap.delete(id);
  const unknown: LiveRuntimeResourceEntry = {
    ...existing,
    status: 'unknown',
    lastPerfNowMs: tsMs,
    releasedAtPerfNowMs: tsMs,
    releaseReason: reason,
  };
  recordLabelTransition(existing.label, 'unknown', tsMs);
  pushRecentEntry(unknown);
  return true;
}

export function markLiveRuntimeResourceFailed(input: LiveRuntimeResourceFailureInput): void {
  const tsMs = nowPerfMs();
  const failed: LiveRuntimeResourceEntry = {
    id: input.id ?? `${input.subsystem}:${input.kind}:${input.label}:failed:${tsMs}`,
    kind: input.kind,
    subsystem: input.subsystem,
    label: input.label,
    owner: input.owner ?? 'unknown',
    status: 'failed',
    createdAtPerfNowMs: tsMs,
    lastPerfNowMs: tsMs,
    releasedAtPerfNowMs: tsMs,
    releaseReason: input.reason ?? 'registration-or-runtime-failed',
  };
  recordLabelTransition(failed.label, 'failed', tsMs);
  pushRecentEntry(failed);
}

export function snapshotLiveRuntimeDisposalRegistry(): LiveRuntimeDisposalRegistrySnapshot {
  const activeResources = Array.from(activeResourcesMap.values(), (entry) => ({
    ...entry,
    meta: cloneMeta(entry.meta),
  }));
  const activeCountByLabel = new Map<string, number>();
  for (const entry of activeResources) {
    activeCountByLabel.set(entry.label, (activeCountByLabel.get(entry.label) ?? 0) + 1);
  }
  const byLabel: Record<string, LiveRuntimeResourceLabelCounters> = {};
  for (const [label, counters] of countersByLabel.entries()) {
    byLabel[label] = {
      ...counters,
      active: activeCountByLabel.get(label) ?? 0,
    };
  }
  return {
    activeResources,
    recent: recentHistory.map((entry) => ({ ...entry, meta: cloneMeta(entry.meta) })),
    byLabel,
  };
}

export function resetLiveRuntimeDisposalRegistryForTests(): void {
  activeResourcesMap.clear();
  countersByLabel.clear();
  recentHistory.length = 0;
  nextResourceSequence = 1;
}

/* ============================================================================
 * Material Track Lifecycle Registry
 * ============================================================================ */

export const MATERIAL_TRACK_AUDIO_SOURCE_RESOURCE_ID = 'material-track:active-audio-source';
export const MATERIAL_TRACK_GAIN_NODE_RESOURCE_ID = 'material-track:active-gain-node';
export const MATERIAL_TRACK_AUDIO_SOURCE_LABEL = 'material-track.audio-source';
export const MATERIAL_TRACK_GAIN_NODE_LABEL = 'material-track.gain-node';
export const MATERIAL_TRACK_CACHE_ENTRY_LABEL = 'material-track.cache-entry';

export interface MaterialTrackEntryRef {
  readonly id: string;
  readonly name?: string;
}

export interface MaterialTrackAudioBufferMeta {
  readonly duration: number;
  readonly numberOfChannels: number;
  readonly sampleRate: number;
}

export interface MaterialTrackAudioSourceRegistration {
  readonly entry: MaterialTrackEntryRef;
  readonly loopStart: number;
  readonly loopEnd: number;
  readonly playbackRate: number;
  readonly startAt: number;
  readonly syncToBeat: boolean;
}

export function safeMaterialEntryLabel(entry: MaterialTrackEntryRef): string {
  return String(entry.name || entry.id || 'material').slice(0, 96);
}

export function materialTrackCacheEntryResourceId(entryId: string): string {
  return `material-track:cache-entry:${entryId}`;
}

export function registerMaterialTrackCacheEntry(
  entry: MaterialTrackEntryRef,
  buffer: MaterialTrackAudioBufferMeta,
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
  entryId: string,
  reason = 'material-track-cache-entry-released',
): boolean {
  return markLiveRuntimeResourceReleased(materialTrackCacheEntryResourceId(entryId), reason);
}

export function markMaterialTrackAllCacheEntriesReleased(
  cache: Map<string, unknown>,
  reason = 'material-track-cache-cleared',
): number {
  let released = 0;
  for (const entryId of cache.keys()) {
    if (markMaterialTrackCacheEntryReleased(entryId, reason)) released += 1;
  }
  return released;
}

export function registerMaterialTrackAudioSource(
  args: MaterialTrackAudioSourceRegistration,
): LiveRuntimeResourceHandle {
  const { entry, loopStart, loopEnd, playbackRate, startAt, syncToBeat } = args;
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
  entry: MaterialTrackEntryRef,
  volume: number,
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
  reason = 'material-track-audio-source-released',
): boolean {
  return markLiveRuntimeResourceReleased(MATERIAL_TRACK_AUDIO_SOURCE_RESOURCE_ID, reason);
}

export function markMaterialTrackGainNodeReleased(
  reason = 'material-track-gain-node-released',
): boolean {
  return markLiveRuntimeResourceReleased(MATERIAL_TRACK_GAIN_NODE_RESOURCE_ID, reason);
}

export function markMaterialTrackPlaybackFailed(
  entry?: MaterialTrackEntryRef | null,
  reason = 'material-track-playback-failed',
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

/* ============================================================================
 * Recording Disposal Registry
 * ============================================================================ */

export const RECORDING_MEDIA_RECORDER_RESOURCE_ID = 'recording:media-recorder';
export const RECORDING_MAX_DURATION_TIMEOUT_RESOURCE_ID = 'recording:max-duration-timeout';
export const RECORDING_DURATION_DISPLAY_TICK_RESOURCE_ID = 'recording:duration-display-second-tick';
export const RECORDING_PREVIEW_PLAYHEAD_RAF_RESOURCE_ID = 'recording:preview-playhead-raf';
export const RECORDING_MARKER_HOTKEY_LISTENER_RESOURCE_ID = 'recording:marker-hotkey-listener';

export interface BlobSizeAndType {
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
  blob: BlobSizeAndType,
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
  reason = 'recording-preview-object-url-revoked',
): boolean {
  return url ? markLiveRuntimeResourceReleased(recordingPreviewObjectUrlResourceId(url), reason) : false;
}

export function registerRecordingDownloadObjectUrl(
  url: string,
  blob: BlobSizeAndType,
  filename: string,
  revokeDelayMs: number,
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
  reason = 'recording-download-object-url-revoked',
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

export function registerRecordingPreviewPlayheadRaf(hasPreviewUrl: boolean): LiveRuntimeResourceHandle {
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
  mimeType: string,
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
  reason = 'recording-media-recorder-released',
): boolean {
  return markLiveRuntimeResourceReleased(RECORDING_MEDIA_RECORDER_RESOURCE_ID, reason);
}

export function markRecordingMediaRecorderFailed(
  reason = 'recording-media-recorder-failed',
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
  maxRecordingMs: number,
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
  reason = 'recording-max-duration-timeout-released',
): boolean {
  return markLiveRuntimeResourceReleased(RECORDING_MAX_DURATION_TIMEOUT_RESOURCE_ID, reason);
}

/* ============================================================================
 * Spectral Forge Preview & Asset Lifecycle Registry
 * ============================================================================ */

export const SPECTRAL_FORGE_MAIN_SOURCE_ASSET_RESOURCE_ID = 'spectral-forge:source-asset:main';
export const SPECTRAL_FORGE_EMBODIMENT_SOURCE_ASSET_RESOURCE_ID = 'spectral-forge:source-asset:embodiment';
export const SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_RESOURCE_ID = 'spectral-forge:preview-audio-source';
export const SPECTRAL_FORGE_PREVIEW_RAF_RESOURCE_ID = 'spectral-forge:preview-position-raf';

export const SPECTRAL_FORGE_SOURCE_ASSET_LABEL = 'spectral-forge.source-asset';
export const SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_LABEL = 'spectral-forge.preview.audio-source';
export const SPECTRAL_FORGE_PREVIEW_RAF_LABEL = 'spectral-forge.preview.position-raf';
export const SPECTRAL_FORGE_DOWNLOAD_OBJECT_URL_LABEL = 'spectral-forge.download.object-url';
export const SPECTRAL_FORGE_IMAGE_OBJECT_URL_LABEL = 'spectral-forge.image.object-url';

export type SpectralForgeSourceAssetContext = 'main' | 'embodiment' | (string & {});

export interface SpectralForgeSourceAssetRef {
  readonly fileName?: string;
  readonly sampleRate?: number;
  readonly originalDuration?: number | null;
  readonly importStartSec?: number | null;
  readonly importDurationSec?: number | null;
  readonly monoSamples?: { readonly length: number } | null;
}

export function roundSafeLifecycleNumber(
  value: number | null | undefined,
  digits = 4,
): number | null {
  return Number.isFinite(value) ? Number((value as number).toFixed(digits)) : null;
}

export function safeSpectralForgeSourceAssetMeta(
  sourceAsset: SpectralForgeSourceAssetRef | null | undefined,
): Record<string, unknown> | undefined {
  if (!sourceAsset) return undefined;
  return {
    fileName: sourceAsset.fileName,
    sampleRate: sourceAsset.sampleRate,
    originalDuration: roundSafeLifecycleNumber(sourceAsset.originalDuration),
    importStartSec: roundSafeLifecycleNumber(sourceAsset.importStartSec),
    importDurationSec: roundSafeLifecycleNumber(sourceAsset.importDurationSec),
    samples: sourceAsset.monoSamples?.length ?? null,
  };
}

export function spectralForgeSourceAssetResourceId(
  context: SpectralForgeSourceAssetContext,
): string {
  return context === 'embodiment'
    ? SPECTRAL_FORGE_EMBODIMENT_SOURCE_ASSET_RESOURCE_ID
    : SPECTRAL_FORGE_MAIN_SOURCE_ASSET_RESOURCE_ID;
}

export function registerSpectralForgeSourceAsset(
  sourceAsset: SpectralForgeSourceAssetRef | null | undefined,
  context: SpectralForgeSourceAssetContext,
): LiveRuntimeResourceHandle | null {
  if (!sourceAsset) return null;
  return registerLiveRuntimeResource({
    id: spectralForgeSourceAssetResourceId(context),
    kind: 'source-asset',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_SOURCE_ASSET_LABEL,
    owner: 'spectralForge/lifecycle.registerSpectralForgeSourceAsset',
    meta: {
      context,
      ...safeSpectralForgeSourceAssetMeta(sourceAsset),
    },
  });
}

export function markSpectralForgeSourceAssetReleased(
  context: SpectralForgeSourceAssetContext,
  reason = 'spectral-forge-source-asset-context-released',
): boolean {
  return markLiveRuntimeResourceReleased(spectralForgeSourceAssetResourceId(context), reason);
}

export function registerSpectralForgePreviewAudioSource(meta: {
  readonly mode: string;
  readonly durationSec: number;
  readonly playbackRate: number;
  readonly loopPreview: boolean;
}): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_RESOURCE_ID,
    kind: 'audio-source',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_LABEL,
    owner: 'spectralForge/lifecycle.registerSpectralForgePreviewAudioSource',
    meta: {
      mode: meta.mode,
      durationSec: roundSafeLifecycleNumber(meta.durationSec),
      playbackRate: roundSafeLifecycleNumber(meta.playbackRate),
      loopPreview: meta.loopPreview,
    },
  });
}

export function markSpectralForgePreviewAudioSourceReleased(
  reason = 'spectral-forge-preview-source-released',
): boolean {
  return markLiveRuntimeResourceReleased(SPECTRAL_FORGE_PREVIEW_AUDIO_SOURCE_RESOURCE_ID, reason);
}

export function registerSpectralForgePreviewAnimationFrame(meta: {
  readonly mode: string;
  readonly loopPreview: boolean;
}): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: SPECTRAL_FORGE_PREVIEW_RAF_RESOURCE_ID,
    kind: 'animation-frame',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_PREVIEW_RAF_LABEL,
    owner: 'spectralForge/lifecycle.registerSpectralForgePreviewAnimationFrame',
    meta: {
      mode: meta.mode,
      loopPreview: meta.loopPreview,
    },
  });
}

export function markSpectralForgePreviewAnimationFrameReleased(
  reason = 'spectral-forge-preview-raf-released',
): boolean {
  return markLiveRuntimeResourceReleased(SPECTRAL_FORGE_PREVIEW_RAF_RESOURCE_ID, reason);
}

function spectralForgeObjectUrlResourceId(kind: string, url: string): string {
  return `spectral-forge:${kind}:${url}`;
}

export function registerSpectralForgeDownloadObjectUrl(
  url: string,
  blob: BlobSizeAndType,
  fileName: string,
  owner = 'spectral-forge-download',
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: spectralForgeObjectUrlResourceId('download-object-url', url),
    kind: 'object-url',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_DOWNLOAD_OBJECT_URL_LABEL,
    owner,
    meta: { fileName, size: blob.size, type: blob.type || 'unknown' },
  });
}

export function markSpectralForgeDownloadObjectUrlReleased(
  url: string | null | undefined,
  reason = 'spectral-forge-download-object-url-revoked',
): boolean {
  return url
    ? markLiveRuntimeResourceReleased(spectralForgeObjectUrlResourceId('download-object-url', url), reason)
    : false;
}

export function registerSpectralForgeImageObjectUrl(
  url: string,
  blob: BlobSizeAndType,
  purpose: string,
  owner = 'spectral-forge-image-import',
): LiveRuntimeResourceHandle {
  return registerLiveRuntimeResource({
    id: spectralForgeObjectUrlResourceId('image-object-url', url),
    kind: 'object-url',
    subsystem: 'spectral-forge',
    label: SPECTRAL_FORGE_IMAGE_OBJECT_URL_LABEL,
    owner,
    meta: { purpose, size: blob.size, type: blob.type || 'unknown' },
  });
}

export function markSpectralForgeImageObjectUrlReleased(
  url: string | null | undefined,
  reason = 'spectral-forge-image-object-url-revoked',
): boolean {
  return url
    ? markLiveRuntimeResourceReleased(spectralForgeObjectUrlResourceId('image-object-url', url), reason)
    : false;
}
