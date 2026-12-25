/**
 * TS-MOD-23: Spectrogram Color Palettes, Float32 Base64 & Spectral Archive Codec,
 * Binary-Safe JSON Replacer, and Material/Sample Identity Keys
 *
 * Extracted from `src/app/forge/03_spectral_grid_and_archives.js`
 * (`fQ`, `KTe`, `$Te`, `XTe`, `YTe`, `Yr`, `JTe`, `xO`, `bE`,
 *  `Wp`, `eLe`, `bR`, `yR`,
 *  `Ri`, `Ci`, `bQ`, `yQ`, `SE`, `vE`, `SQ`, `vQ`, `nLe`, `rLe`, `aLe`, `oLe`, `iLe`, `sLe`, `lLe`, `cLe`,
 *  `Fk`, `uLe`, `dLe`, `mLe`, `pLe`,
 *  `dp`, `mp`, `wQ`, `xLe`, `MLe`, `SR`, `ky`, `LQ`, `_Le`, `zLe`, `CO`).
 *
 * Zero DOM/window globals; compiled to `__XenTs_spectralArchiveCodec`.
 */

import type { AudioSeconds, FrequencyHz, SampleRateHz, TempoBpm } from '../core/units';

export type RgbTriplet = [number, number, number];
export type PaletteColorFn = (value: number) => RgbTriplet;

export interface EncodedFloat32V1 {
  readonly encoding: 'f32-base64-v1';
  readonly length: number;
  readonly dataBase64: string;
}

export interface SpectralAnalysisCache {
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array;
  readonly transientEnvelope: Float32Array;
}

export interface SerializedSpectralAnalysisCache {
  readonly width: number;
  readonly height: number;
  readonly data: EncodedFloat32V1 | null;
  readonly transientEnvelope: EncodedFloat32V1 | null;
}

export interface RawAudioSourceAsset {
  readonly kind: 'audio';
  readonly fileName: string;
  readonly projectionReadMode?: 'legacy' | 'transient' | 'hybrid';
  readonly monoSamples: Float32Array;
  readonly leftSamples: Float32Array;
  readonly rightSamples: Float32Array;
  readonly midSamples: Float32Array;
  readonly sideSamples: Float32Array;
  readonly sampleRate: SampleRateHz | number;
  readonly originalDuration: AudioSeconds | number;
  readonly channelCount: number;
  readonly importStartSec: AudioSeconds | number;
  readonly importDurationSec: AudioSeconds | number;
  readonly waveformPreview: Float32Array;
  readonly stereoWidthPreview: Float32Array;
  readonly analysisCache?: SpectralAnalysisCache;
}

export interface SpectralStampGrid {
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array;
  readonly grainData: Float32Array;
}

export interface SerializedSpectralStampGrid {
  readonly width: number;
  readonly height: number;
  readonly data: EncodedFloat32V1 | null;
  readonly grainData: EncodedFloat32V1 | null;
}

export interface RecordImportPlanInput<T extends { id: string }> {
  readonly current: readonly T[];
  readonly incoming: readonly T[];
  readonly mode: 'replace' | 'merge' | 'differential';
}

export interface RecordImportPlanResult<T extends { id: string }> {
  readonly records: T[];
  readonly result: {
    readonly present: boolean;
    readonly importedCount: number;
    readonly skippedCount: number;
    readonly replacedCount: number;
  };
}

export interface SnapshotCodecLike {
  encode(payload: Record<string, unknown>): Record<string, unknown>;
  decode(payload: Record<string, unknown>): Record<string, unknown>;
}

export interface MaterialIdentityInput {
  readonly name?: string | null;
  readonly role?: string;
  readonly sizeBytes?: number | null;
  readonly durationSec?: AudioSeconds | number | null;
  readonly bpm?: TempoBpm | number | null;
  readonly bars?: number | null;
  readonly guideSegments?: number | null;
  readonly guideMarkers?: readonly (number | null | undefined)[] | null;
  readonly loopStartSec?: AudioSeconds | number | null;
  readonly loopEndSec?: AudioSeconds | number | null;
  readonly rootHz?: FrequencyHz | number | null;
  readonly sourceVersion?: string | null;
  readonly renderMode?: string | null;
  readonly intendedLoopDurationSec?: AudioSeconds | number | null;
  readonly rootFollowPreferred?: boolean | null;
  readonly workspaceOrigin?: string | null;
  readonly rootFollowGranularProfile?: string | null;
  readonly spectralGranularBridge?: string | null;
  readonly audioPaintImportDetailJson?: string | null;
  readonly audioIdentityKey?: string | null;
  readonly audioIdentitySource?: string | null;
}

export interface SampleIdentityInput {
  readonly name?: string | null;
  readonly sizeBytes?: number | null;
  readonly durationSec?: AudioSeconds | number | null;
  readonly baseHz?: FrequencyHz | number | null;
  readonly baseHzSource?: string | null;
  readonly tempoPitchLinked?: boolean | null;
  readonly playbackDurationSec?: AudioSeconds | number | null;
}

export const MAX_ARCHIVE_NUMBER_ARRAY_LENGTH = 16384;
export const TYPED_ARRAY_PREVIEW_LENGTH = 1024;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function encodeBytesBase64(buffer: ArrayBuffer): string {
  const codec = (
    globalThis as {
      __XenTs_workspacePackageCodec?: { encodeArrayBufferToBase64?: (buf: ArrayBuffer) => string };
    }
  ).__XenTs_workspacePackageCodec;
  if (typeof codec?.encodeArrayBufferToBase64 === 'function') {
    return codec.encodeArrayBufferToBase64(buffer);
  }
  const bytes = new Uint8Array(buffer);
  const subChunk = 32768;
  let binary = '';
  for (let i = 0; i < bytes.length; i += subChunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(bytes.length, i + subChunk)));
  }
  return globalThis.btoa(binary);
}

/** Legacy `Yr` */
export function lerpScalar(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Legacy `JTe` */
export function hslToRgb(h: number, s: number, l: number): RgbTriplet {
  const hn = h / 360;
  const sn = s / 100;
  const ln = l / 100;
  let r: number;
  let g: number;
  let b: number;
  if (sn === 0) {
    r = g = b = ln;
  } else {
    const hue2rgb = (p: number, q: number, tInput: number): number => {
      let t = tInput;
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 0.5) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
    const p = 2 * ln - q;
    r = hue2rgb(p, q, hn + 1 / 3);
    g = hue2rgb(p, q, hn);
    b = hue2rgb(p, q, hn - 1 / 3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

/** Legacy `fQ` */
export function magmaPalette(value: number): RgbTriplet {
  const v = Math.max(0, Math.min(1, value));
  if (v < 0.01) return [0, 0, 0];
  if (v < 0.25) {
    const t = v / 0.25;
    return [Math.round(lerpScalar(10, 90, t)), Math.round(lerpScalar(0, 20, t)), Math.round(lerpScalar(20, 100, t))];
  }
  if (v < 0.5) {
    const t = (v - 0.25) / 0.25;
    return [Math.round(lerpScalar(90, 200, t)), Math.round(lerpScalar(20, 50, t)), Math.round(lerpScalar(100, 100, t))];
  }
  if (v < 0.75) {
    const t = (v - 0.5) / 0.25;
    return [Math.round(lerpScalar(200, 250, t)), Math.round(lerpScalar(50, 140, t)), Math.round(lerpScalar(100, 40, t))];
  }
  const t = (v - 0.75) / 0.25;
  return [Math.round(lerpScalar(250, 255, t)), Math.round(lerpScalar(140, 255, t)), Math.round(lerpScalar(40, 100, t))];
}

/** Legacy `KTe` */
export function hotPalette(value: number): RgbTriplet {
  const v = Math.max(0, Math.min(1, value));
  if (v < 0.01) return [0, 0, 0];
  if (v < 0.33) {
    const t = v / 0.33;
    return [Math.round(255 * t), 0, 0];
  }
  if (v < 0.66) {
    const t = (v - 0.33) / 0.33;
    return [255, Math.round(255 * t), 0];
  }
  const t = (v - 0.66) / 0.34;
  return [255, 255, Math.round(255 * t)];
}

/** Legacy `$Te` */
export function icePalette(value: number): RgbTriplet {
  const v = Math.max(0, Math.min(1, value));
  if (v < 0.01) return [0, 0, 0];
  if (v < 0.33) {
    const t = v / 0.33;
    return [0, 0, Math.round(lerpScalar(30, 150, t))];
  }
  if (v < 0.66) {
    const t = (v - 0.33) / 0.33;
    return [0, Math.round(lerpScalar(30, 200, t)), Math.round(lerpScalar(150, 255, t))];
  }
  const t = (v - 0.66) / 0.34;
  return [Math.round(lerpScalar(50, 255, t)), Math.round(lerpScalar(200, 255, t)), 255];
}

/** Legacy `XTe` */
export function phosphorPalette(value: number): RgbTriplet {
  const v = Math.max(0, Math.min(1, value));
  if (v < 0.01) return [0, 0, 0];
  return [
    Math.round(lerpScalar(0, 100, v)),
    Math.round(lerpScalar(20, 255, Math.pow(v, 0.7))),
    Math.round(lerpScalar(0, 80, v)),
  ];
}

/** Legacy `YTe` */
export function rainbowPalette(value: number): RgbTriplet {
  const v = Math.max(0, Math.min(1, value));
  if (v < 0.01) return [0, 0, 0];
  return hslToRgb((1 - v) * 270, 100, Math.round(lerpScalar(20, 55, v)));
}

/** Legacy `xO` */
export const SPECTROGRAM_PALETTES: Record<
  'magma' | 'hot' | 'ice' | 'phosphor' | 'rainbow',
  PaletteColorFn
> = {
  magma: magmaPalette,
  hot: hotPalette,
  ice: icePalette,
  phosphor: phosphorPalette,
  rainbow: rainbowPalette,
};

/** Legacy `bE` */
export function buildPaletteLut(paletteFn: PaletteColorFn): Uint8Array {
  const lut = new Uint8Array(768);
  for (let i = 0; i < 256; i += 1) {
    const [r, g, b] = paletteFn(i / 255);
    lut[i * 3] = r;
    lut[i * 3 + 1] = g;
    lut[i * 3 + 2] = b;
  }
  return lut;
}

/** Legacy `Wp` */
export function sanitizeForgeMaterialName(rawName: string): string {
  return rawName.trim().replace(/[/:*?"<>|]/g, '-').slice(0, 80) || 'canonical-forge-material';
}

/** Legacy `eLe` */
export function resetRawSourceImportWindow<T extends { originalDuration: number }>(
  asset: T | null | undefined
): (T & { importStartSec: number; importDurationSec: number }) | null {
  return asset
    ? { ...asset, importStartSec: 0, importDurationSec: Math.max(0.05, asset.originalDuration) }
    : null;
}

/** Legacy `bR` */
export function hasValidMonoAudioSource(
  asset: { monoSamples: ArrayLike<number>; sampleRate: number } | null | undefined
): boolean {
  return !!asset && asset.monoSamples.length > 0 && asset.sampleRate > 0;
}

/** Legacy `yR` */
export function cloneSpectralStampGrid(
  stamp: SpectralStampGrid | null | undefined
): SpectralStampGrid | null {
  return stamp
    ? {
        width: stamp.width,
        height: stamp.height,
        data: stamp.data.slice(),
        grainData: stamp.grainData.slice(),
      }
    : null;
}

/** Legacy `Ri` */
export function encodeFloat32Base64(array: Float32Array | null | undefined): EncodedFloat32V1 | null {
  if (!array) return null;
  const copy = new Uint8Array(array.byteLength);
  copy.set(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
  return {
    encoding: 'f32-base64-v1',
    length: array.length,
    dataBase64: encodeBytesBase64(copy.buffer),
  };
}

/** Legacy `Ci` */
export function decodeFloat32Base64(input: unknown): Float32Array | null {
  if (!isRecord(input) || input.encoding !== 'f32-base64-v1' || typeof input.dataBase64 !== 'string') {
    return null;
  }
  const binary = globalThis.atob(input.dataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const maxFloatCount = Math.floor(bytes.byteLength / 4);
  const requestedLength =
    typeof input.length === 'number' && Number.isFinite(input.length)
      ? Math.max(0, Math.floor(input.length))
      : maxFloatCount;
  return new Float32Array(bytes.buffer, 0, Math.min(requestedLength, maxFloatCount)).slice();
}

/** Legacy `bQ` */
export function serializeAnalysisCache(
  cache: SpectralAnalysisCache | null | undefined
): SerializedSpectralAnalysisCache | undefined {
  if (!cache) return undefined;
  return {
    width: cache.width,
    height: cache.height,
    data: encodeFloat32Base64(cache.data),
    transientEnvelope: encodeFloat32Base64(cache.transientEnvelope),
  };
}

/** Legacy `yQ` */
export function deserializeAnalysisCache(input: unknown): SpectralAnalysisCache | undefined {
  if (!isRecord(input)) return undefined;
  const data = decodeFloat32Base64(input.data);
  const transientEnvelope = decodeFloat32Base64(input.transientEnvelope);
  if (!data || !transientEnvelope) return undefined;
  return {
    width: typeof input.width === 'number' ? input.width : 0,
    height: typeof input.height === 'number' ? input.height : 0,
    data,
    transientEnvelope,
  };
}

/** Legacy `SE` */
export function serializeRawAudioSource(asset: RawAudioSourceAsset | null | undefined): Record<string, unknown> | null {
  if (!asset) return null;
  return {
    kind: 'audio',
    fileName: asset.fileName,
    projectionReadMode: asset.projectionReadMode,
    monoSamples: encodeFloat32Base64(asset.monoSamples),
    leftSamples: encodeFloat32Base64(asset.leftSamples),
    rightSamples: encodeFloat32Base64(asset.rightSamples),
    midSamples: encodeFloat32Base64(asset.midSamples),
    sideSamples: encodeFloat32Base64(asset.sideSamples),
    sampleRate: asset.sampleRate,
    originalDuration: asset.originalDuration,
    channelCount: asset.channelCount,
    importStartSec: asset.importStartSec,
    importDurationSec: asset.importDurationSec,
    waveformPreview: encodeFloat32Base64(asset.waveformPreview),
    stereoWidthPreview: encodeFloat32Base64(asset.stereoWidthPreview),
    analysisCache: serializeAnalysisCache(asset.analysisCache),
  };
}

/** Legacy `vE` */
export function deserializeRawAudioSource(input: unknown): RawAudioSourceAsset | null {
  if (!isRecord(input) || input.kind !== 'audio') return null;
  const monoSamples = decodeFloat32Base64(input.monoSamples);
  const leftSamples = decodeFloat32Base64(input.leftSamples);
  const rightSamples = decodeFloat32Base64(input.rightSamples);
  const midSamples = decodeFloat32Base64(input.midSamples);
  const sideSamples = decodeFloat32Base64(input.sideSamples);
  const waveformPreview = decodeFloat32Base64(input.waveformPreview);
  const stereoWidthPreview = decodeFloat32Base64(input.stereoWidthPreview);
  if (
    !monoSamples ||
    !leftSamples ||
    !rightSamples ||
    !midSamples ||
    !sideSamples ||
    !waveformPreview ||
    !stereoWidthPreview
  ) {
    return null;
  }
  const projectionReadMode =
    input.projectionReadMode === 'legacy' ||
    input.projectionReadMode === 'transient' ||
    input.projectionReadMode === 'hybrid'
      ? input.projectionReadMode
      : undefined;
  return {
    kind: 'audio',
    fileName: typeof input.fileName === 'string' ? input.fileName : 'imported-audio',
    projectionReadMode,
    monoSamples,
    leftSamples,
    rightSamples,
    midSamples,
    sideSamples,
    sampleRate: typeof input.sampleRate === 'number' ? input.sampleRate : 44100,
    originalDuration: typeof input.originalDuration === 'number' ? input.originalDuration : 0,
    channelCount: typeof input.channelCount === 'number' ? input.channelCount : 1,
    importStartSec: typeof input.importStartSec === 'number' ? input.importStartSec : 0,
    importDurationSec: typeof input.importDurationSec === 'number' ? input.importDurationSec : 0,
    waveformPreview,
    stereoWidthPreview,
    analysisCache: deserializeAnalysisCache(input.analysisCache),
  };
}

/** Legacy `SQ` */
export function serializeStampGrid(
  stamp: SpectralStampGrid | null | undefined
): SerializedSpectralStampGrid | null {
  if (!stamp) return null;
  return {
    width: stamp.width,
    height: stamp.height,
    data: encodeFloat32Base64(stamp.data),
    grainData: encodeFloat32Base64(stamp.grainData),
  };
}

/** Legacy `vQ` */
export function deserializeStampGrid(input: unknown): SpectralStampGrid | null {
  if (!isRecord(input)) return null;
  const data = decodeFloat32Base64(input.data);
  const grainData = decodeFloat32Base64(input.grainData);
  if (!data || !grainData) return null;
  return {
    width: typeof input.width === 'number' ? input.width : 0,
    height: typeof input.height === 'number' ? input.height : 0,
    data,
    grainData,
  };
}

/** Legacy `nLe` */
export function sharesRawAudioBuffers(
  left: RawAudioSourceAsset | null | undefined,
  right: RawAudioSourceAsset | null | undefined
): boolean {
  if (!left || !right) return false;
  return (
    left.monoSamples === right.monoSamples &&
    left.leftSamples === right.leftSamples &&
    left.rightSamples === right.rightSamples &&
    left.midSamples === right.midSamples &&
    left.sideSamples === right.sideSamples &&
    left.waveformPreview === right.waveformPreview &&
    left.stereoWidthPreview === right.stereoWidthPreview
  );
}

/** Legacy `rLe` */
export function serializeSyntheticForgeWorkspace(
  workspace:
    | (Record<string, unknown> & {
        rawSourceAsset?: RawAudioSourceAsset | null;
        sourceAsset?: RawAudioSourceAsset | null;
        bundle?: unknown;
        spectralSnapshot?: Float32Array | null;
        stampData?: SpectralStampGrid | null;
      })
    | null
    | undefined
): Record<string, unknown> | null {
  if (!workspace) return null;
  const { rawSourceAsset, sourceAsset, bundle: _bundle, spectralSnapshot, stampData, ...session } =
    workspace;
  const serializedRaw = serializeRawAudioSource(rawSourceAsset);
  let serializedSource: Record<string, unknown> | null = null;
  if (sourceAsset) {
    if (rawSourceAsset && sharesRawAudioBuffers(rawSourceAsset, sourceAsset)) {
      serializedSource = {
        mode: 'shared-raw',
        fileName: sourceAsset.fileName,
        projectionReadMode: sourceAsset.projectionReadMode,
        sampleRate: sourceAsset.sampleRate,
        originalDuration: sourceAsset.originalDuration,
        channelCount: sourceAsset.channelCount,
        importStartSec: sourceAsset.importStartSec,
        importDurationSec: sourceAsset.importDurationSec,
        analysisCache: serializeAnalysisCache(sourceAsset.analysisCache),
      };
    } else {
      serializedSource = { mode: 'full', asset: serializeRawAudioSource(sourceAsset) };
    }
  }
  return {
    schemaVersion: 1,
    session,
    rawSourceAsset: serializedRaw,
    sourceAsset: serializedSource,
    spectralSnapshot: encodeFloat32Base64(spectralSnapshot),
    stampData: serializeStampGrid(stampData),
  };
}

/** Legacy `aLe` */
export function deserializeSyntheticForgeWorkspace(
  input: unknown,
  buildFeatureLayers?: (asset: RawAudioSourceAsset) => unknown
): Record<string, unknown> | null {
  if (!isRecord(input) || input.schemaVersion !== 1 || !isRecord(input.session)) return null;
  const rawSourceAsset = deserializeRawAudioSource(input.rawSourceAsset);
  let sourceAsset: RawAudioSourceAsset | null = null;
  if (isRecord(input.sourceAsset) && input.sourceAsset.mode === 'shared-raw' && rawSourceAsset) {
    const src = input.sourceAsset;
    sourceAsset = {
      ...rawSourceAsset,
      fileName: typeof src.fileName === 'string' ? src.fileName : rawSourceAsset.fileName,
      projectionReadMode:
        src.projectionReadMode === 'legacy' ||
        src.projectionReadMode === 'transient' ||
        src.projectionReadMode === 'hybrid'
          ? src.projectionReadMode
          : rawSourceAsset.projectionReadMode,
      sampleRate: typeof src.sampleRate === 'number' ? src.sampleRate : rawSourceAsset.sampleRate,
      originalDuration:
        typeof src.originalDuration === 'number'
          ? src.originalDuration
          : rawSourceAsset.originalDuration,
      channelCount:
        typeof src.channelCount === 'number' ? src.channelCount : rawSourceAsset.channelCount,
      importStartSec:
        typeof src.importStartSec === 'number' ? src.importStartSec : rawSourceAsset.importStartSec,
      importDurationSec:
        typeof src.importDurationSec === 'number'
          ? src.importDurationSec
          : rawSourceAsset.importDurationSec,
      analysisCache: deserializeAnalysisCache(src.analysisCache),
    };
  } else if (isRecord(input.sourceAsset) && input.sourceAsset.mode === 'full') {
    sourceAsset = deserializeRawAudioSource(input.sourceAsset.asset);
  }
  const spectralSnapshot = decodeFloat32Base64(input.spectralSnapshot);
  const stampData = deserializeStampGrid(input.stampData);
  const featureBuilder =
    buildFeatureLayers ??
    (
      globalThis as {
        __XenTs_spectralGridRaster?: {
          buildSpectralFeatureLayers?: (asset: RawAudioSourceAsset) => unknown;
        };
      }
    ).__XenTs_spectralGridRaster?.buildSpectralFeatureLayers;
  const bundle = sourceAsset?.analysisCache && featureBuilder ? featureBuilder(sourceAsset) : null;
  return {
    ...input.session,
    rawSourceAsset: rawSourceAsset ?? resetRawSourceImportWindow(sourceAsset),
    sourceAsset,
    bundle,
    spectralSnapshot,
    stampData: cloneSpectralStampGrid(stampData),
  };
}

/** Legacy `oLe` */
export function encodeSyntheticForgeProjectRecord(
  record: Record<string, unknown> & {
    snapshot: Record<string, unknown> & {
      sourceAsset?: RawAudioSourceAsset | null;
      spectralSnapshot?: Float32Array | null;
      stampData?: SpectralStampGrid | null;
    };
  },
  snapshotCodec: SnapshotCodecLike
): Record<string, unknown> {
  const { snapshot, ...meta } = record;
  const { sourceAsset, spectralSnapshot, stampData, ...restSnapshot } = snapshot;
  return {
    ...meta,
    snapshot: {
      ...snapshotCodec.encode(restSnapshot),
      sourceAsset: serializeRawAudioSource(sourceAsset),
      spectralSnapshot: encodeFloat32Base64(spectralSnapshot),
      stampData: serializeStampGrid(stampData),
    },
  };
}

/** Legacy `iLe` */
export function decodeSyntheticForgeProjectRecord(
  input: unknown,
  snapshotCodec: SnapshotCodecLike
): Record<string, unknown> | null {
  if (!isRecord(input) || !isRecord(input.snapshot)) return null;
  const snap = input.snapshot;
  const sourceAsset = deserializeRawAudioSource(snap.sourceAsset);
  const spectralSnapshot = decodeFloat32Base64(snap.spectralSnapshot);
  const stampData = deserializeStampGrid(snap.stampData);
  const { sourceAsset: _s, spectralSnapshot: _sp, stampData: _st, ...restSnap } = snap;
  if (typeof input.id !== 'string' || typeof input.name !== 'string') return null;
  return {
    id: input.id,
    name: input.name,
    createdAt: typeof input.createdAt === 'number' ? input.createdAt : Date.now(),
    updatedAt: typeof input.updatedAt === 'number' ? input.updatedAt : Date.now(),
    bpm: typeof input.bpm === 'number' ? input.bpm : 108,
    bars: typeof input.bars === 'number' ? input.bars : 1,
    activeTool: input.activeTool,
    hasSourceAudio: !!sourceAsset,
    sourceDurationSec: sourceAsset?.originalDuration ?? null,
    snapshot: {
      ...snapshotCodec.decode(restSnap),
      sourceAsset,
      spectralSnapshot,
      stampData,
    },
  };
}

/** Legacy `sLe` */
export function validateSavedWorkspacesEnvelope(
  input: unknown
): { schemaVersion: 1; projects: Record<string, unknown>[] } | null {
  if (!isRecord(input) || input.schemaVersion !== 1 || !Array.isArray(input.projects)) return null;
  return {
    schemaVersion: 1,
    projects: input.projects.filter(isRecord),
  };
}

/** Legacy `lLe` */
export function validateCurrentWorkspaceEnvelope(input: unknown): Record<string, unknown> | null {
  if (!isRecord(input) || input.schemaVersion !== 1 || !isRecord(input.session)) return null;
  return input;
}

/** Legacy `cLe` */
export function planWorkspaceRecordImport<T extends { id: string }>(
  input: RecordImportPlanInput<T>
): RecordImportPlanResult<T> {
  const { current, incoming, mode } = input;
  if (mode === 'replace') {
    return {
      records: [...incoming],
      result: {
        present: true,
        importedCount: incoming.length,
        skippedCount: 0,
        replacedCount: current.length,
      },
    };
  }
  const byId = new Map<string, T>(current.map((row) => [row.id, row]));
  let importedCount = 0;
  let skippedCount = 0;
  let replacedCount = 0;
  for (const row of incoming) {
    const existing = byId.get(row.id);
    if (mode === 'merge' && existing) {
      skippedCount += 1;
      continue;
    }
    if (existing) replacedCount += 1;
    else importedCount += 1;
    byId.set(row.id, row);
  }
  return {
    records: Array.from(byId.values()),
    result: {
      present: true,
      importedCount,
      skippedCount,
      replacedCount,
    },
  };
}

/** Legacy `dLe` */
export function isTypedArrayView(value: unknown): value is ArrayBufferView & ArrayLike<number> {
  return ArrayBuffer.isView(value) && !(value instanceof DataView);
}

/** Legacy `mLe` */
export function extractTypedArrayPreview(view: ArrayLike<number>, maxLength: number): number[] {
  const count = Math.min(Math.max(0, view.length), maxLength);
  const preview: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const num = Number(view[i]);
    preview.push(Number.isFinite(num) ? num : 0);
  }
  return preview;
}

/** Legacy `pLe` */
export function archiveJsonReplacer(_key: string, value: unknown): unknown {
  if (value instanceof ArrayBuffer) {
    return {
      xensonarArchiveOmittedBinary: true,
      format: 'arraybuffer-metadata',
      byteLength: value.byteLength,
    };
  }
  if (value instanceof DataView) {
    return {
      xensonarArchiveOmittedBinary: true,
      format: 'dataview-metadata',
      byteLength: value.byteLength,
    };
  }
  if (isTypedArrayView(value)) {
    const length = typeof value.length === 'number' ? value.length : Math.floor(value.byteLength / 4);
    const previewLength = Math.min(TYPED_ARRAY_PREVIEW_LENGTH, length);
    return {
      xensonarArchiveOmittedTypedArray: true,
      format: 'typed-array-metadata',
      type: value.constructor?.name ?? 'TypedArray',
      length,
      byteLength: value.byteLength,
      preview: extractTypedArrayPreview(value, previewLength),
    };
  }
  if (Array.isArray(value) && value.length > MAX_ARCHIVE_NUMBER_ARRAY_LENGTH) {
    let allNumbers = true;
    for (let i = 0; i < Math.min(value.length, MAX_ARCHIVE_NUMBER_ARRAY_LENGTH + 1); i += 1) {
      if (typeof value[i] !== 'number') {
        allNumbers = false;
        break;
      }
    }
    if (allNumbers) {
      return {
        xensonarArchiveTruncatedNumberArray: true,
        originalLength: value.length,
        values: value.slice(0, MAX_ARCHIVE_NUMBER_ARRAY_LENGTH),
      };
    }
  }
  return value;
}

/** Legacy `dp` / `ky` */
export function formatOptionalFixed(value: number | null | undefined, digits: number): string {
  return value == null || !Number.isFinite(value) ? 'null' : Number(value).toFixed(digits);
}

/** Legacy `mp` / `SR` */
export function normalizeLookupKey(text: string | null | undefined): string {
  return (text ?? '').trim().toLocaleLowerCase();
}

/** Legacy `wQ` */
export function buildMaterialIdentityKey(entry: MaterialIdentityInput): string {
  return [
    normalizeLookupKey(entry.name),
    entry.role,
    String(entry.sizeBytes ?? 0),
    formatOptionalFixed(entry.durationSec, 4),
    formatOptionalFixed(entry.bpm, 3),
    String(entry.bars ?? 0),
    String(entry.guideSegments ?? 0),
    (entry.guideMarkers ?? []).map((marker) => formatOptionalFixed(marker, 4)).join(','),
    formatOptionalFixed(entry.loopStartSec, 4),
    formatOptionalFixed(entry.loopEndSec, 4),
    formatOptionalFixed(entry.rootHz, 3),
    entry.sourceVersion ?? '',
    entry.renderMode ?? '',
    formatOptionalFixed(entry.intendedLoopDurationSec, 4),
    entry.rootFollowPreferred ? 'root-follow-preferred' : 'root-follow-neutral',
    normalizeLookupKey(entry.workspaceOrigin),
    normalizeLookupKey(entry.rootFollowGranularProfile),
    normalizeLookupKey(entry.spectralGranularBridge),
    normalizeLookupKey(entry.audioPaintImportDetailJson),
    normalizeLookupKey(entry.audioIdentityKey),
    normalizeLookupKey(entry.audioIdentitySource),
  ].join('|');
}

/** Legacy `xLe` */
export function buildMaterialRowIdentityKey(
  entry: MaterialIdentityInput & { blob: { size: number } }
): string {
  return buildMaterialIdentityKey({ ...entry, sizeBytes: entry.blob.size });
}

/** Legacy `MLe` */
export function buildMaterialArchiveIdentityKey(entry: MaterialIdentityInput): string {
  return buildMaterialIdentityKey(entry);
}

/** Legacy `LQ` */
export function buildSampleIdentityKey(entry: SampleIdentityInput): string {
  return [
    normalizeLookupKey(entry.name),
    String(entry.sizeBytes ?? 0),
    formatOptionalFixed(entry.durationSec, 4),
    formatOptionalFixed(entry.baseHz, 3),
    entry.baseHzSource ?? '',
    entry.tempoPitchLinked === false ? 'tempo-free' : 'tempo-linked',
    formatOptionalFixed(entry.playbackDurationSec, 4),
  ].join('|');
}

/** Legacy `_Le` */
export function buildSampleDedupKey(entry: {
  contentHash?: string | null;
  name?: string | null;
  sizeBytes?: number | null;
  durationSec?: AudioSeconds | number | null;
}): string {
  return entry.contentHash
    ? `hash:${entry.contentHash}`
    : `meta:${normalizeLookupKey(entry.name)}|${entry.sizeBytes ?? 0}|${formatOptionalFixed(entry.durationSec, 4)}`;
}

/** Legacy `zLe` */
export function buildArchivedSampleIdentityKey(entry: {
  name?: string | null;
  sizeBytes?: number | null;
  durationSec?: AudioSeconds | number | null;
  baseHz?: FrequencyHz | number | null;
  baseHzSource?: string | null;
  legacyMeta?: { tempoPitchLinked?: boolean; playbackDurationSec?: number | null } | null;
}): string {
  return buildSampleIdentityKey({
    name: entry.name,
    sizeBytes: entry.sizeBytes,
    durationSec: entry.durationSec,
    baseHz: entry.baseHz,
    baseHzSource: entry.baseHzSource,
    tempoPitchLinked: entry.legacyMeta?.tempoPitchLinked ?? true,
    playbackDurationSec: entry.legacyMeta?.playbackDurationSec ?? null,
  });
}

/** Legacy `CO` */
export function normalizeProjectNameKey(project: { name?: string | null }): string {
  return normalizeLookupKey(project.name);
}
