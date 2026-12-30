/**
 * TS-MOD-47: Spectral Forge Workspace State Reducers
 *
 * Replaces fragmented 3-letter pure state reducers (`IDe`, `EDe`, `OM`, `sU`,
 * `BDe`..`zDe`, `GDe`, `lU`, `HDe`, `WDe`, `XDe`, `JDe`, `computeForgeViewportPatch`)
 * in `src/app/forge/05_forge_state_and_analysis.js` with strictly typed,
 * self-documenting slice reducers.
 *
 * Zero DOM/window globals; compiled into `__XenCore` (`__XenTs_forgeStateReducers`).
 */

import type { BrushToolProfile } from '../runtime/carrierBodyProfiles';
import { clampNumLo } from '../core/numeric';

export const FORGE_STATE_REDUCERS_VERSION = 'forge-state-reducers-ts-mod-47' as const;

export const STAMP_SCALE_MIN = 0.1;
export const STAMP_SCALE_MAX = 8;
export const FULL_TURN_RADIANS = Math.PI * 2;

export interface MaterialExportState {
  bars: number;
  beatsPerBar?: number;
  guideSegments: number;
  guideMarkers: number[];
  beatGuideVolume: number;
  [key: string]: unknown;
}

export interface MaterialExportNormalizers {
  normalizeBars: (bars: number) => number;
  normalizeSegments: (segments: number) => number;
  createDefaultMarkers: (segments: number) => number[];
  sanitizeMarkers: (markers: number[], segments: number) => number[];
}

export interface StampTransformState {
  stampScaleX: number;
  stampScaleY: number;
  stampRotation: number;
  stampFlipX: boolean;
  stampFlipY: boolean;
}

export interface StampDataPatch<TStamp = unknown> extends StampTransformState {
  stampData: TStamp;
}

/** Settings of one tool; every tool has all of them. */
export type ForgeToolSettings = BrushToolProfile;

export interface ForgeToolSliceState {
  activeTool: string;
  toolSettings: ForgeToolSettings;
  toolProfiles: Record<string, ForgeToolSettings>;
}

export type ToolProfileNormalizer = (
  toolId: string,
  profile: any
) => ForgeToolSettings;

export interface ForgeSourceAssetSliceState {
  sourceAsset: null;
  sourceAssetContext: 'none';
  sourcePreviewMode: 'forge';
  lastCommitDomain: 'none';
  forge3EditTarget: 'linked_body';
}

export interface ForgeViewPrefsInput {
  colorMapName?: unknown;
  showGrainLayer?: unknown;
  logScale?: unknown;
}

export interface ForgeViewportState {
  offsetX: number;
  offsetY: number;
  zoomX: number;
  zoomY: number;
  /** Missing = the picture is not fitted to the height. */
  autoFitY?: boolean;
  /* The visible part of the width. All three are missing until the drawing surface has measured
     itself (`__forgeResizeViewportProjection`); before that only zoom and offset count. */
  /** Shown share of the width, 0.005…1. */
  spanX?: number;
  /** Where the shown share begins, 0…1 − spanX. */
  startX?: number;
  /** The whole width is shown. */
  autoFitX?: boolean;
}

export interface ForgeWaveformMix {
  sine: number;
  sawtooth: number;
  square: number;
  triangle: number;
}

export interface ForgeInitialViewState {
  viewPort: ForgeViewportState;
  isPlaying: boolean;
  playheadPosition: number;
  showPlayheadMarker: boolean;
  synthMode: 'additive';
  waveformMix: ForgeWaveformMix;
  colorMapName: string;
  showGrainLayer: boolean;
  logScale: boolean;
  renderVersion: number;
  lineStart: null;
  audioBufferDirty: boolean;
}

// ============================================================================
// 1. Material Export Normalization
// ============================================================================

/** Legacy `IDe`: normalizes bars, beatsPerBar, guide segments, guide markers, and beat guide volume. */
export function updateMaterialExportState<Export extends MaterialExportState>(
  current: Export,
  patch: Partial<Export>,
  normalizers: MaterialExportNormalizers
): Export {
  const bars = patch.bars !== undefined ? normalizers.normalizeBars(patch.bars) : current.bars;
  const guideSegments =
    patch.guideSegments !== undefined
      ? normalizers.normalizeSegments(patch.guideSegments)
      : current.guideSegments;
  const segmentsChanged =
    patch.guideSegments !== undefined &&
    guideSegments !== current.guideSegments &&
    patch.guideMarkers === undefined;
  const rawMarkers =
    patch.guideMarkers !== undefined
      ? patch.guideMarkers
      : segmentsChanged
        ? normalizers.createDefaultMarkers(guideSegments)
        : current.guideMarkers;
  const beatGuideVolume =
    patch.beatGuideVolume !== undefined
      ? clampNumLo(patch.beatGuideVolume, 0, 1)
      : current.beatGuideVolume;
  const beatsPerBar = clampNumLo(
    Math.round(patch.beatsPerBar ?? current.beatsPerBar ?? 4),
    1,
    16
  );
  return {
    ...current,
    ...patch,
    bars,
    beatsPerBar,
    guideSegments,
    guideMarkers: normalizers.sanitizeMarkers(rawMarkers, guideSegments),
    beatGuideVolume,
  };
}

/** Legacy `EDe`: updates one guide marker position and re-sanitizes the marker array. */
export function setMaterialGuideMarkerAt<Export extends MaterialExportState>(
  current: Export,
  index: number,
  value: number,
  sanitizeMarkers: (markers: number[], segments: number) => number[]
): Export {
  const nextMarkers = current.guideMarkers.slice();
  nextMarkers[index] = value;
  return {
    ...current,
    guideMarkers: sanitizeMarkers(nextMarkers, current.guideSegments),
  };
}

// ============================================================================
// 2. Stamp Transform Reducers
// ============================================================================

/** Legacy `OM`: clamps stamp scale factor into `[0.1, 8]`. */
export function clampStampScale(scale: number): number {
  return clampNumLo(scale, STAMP_SCALE_MIN, STAMP_SCALE_MAX);
}

/** Legacy `sU`: wraps an angle in radians into `[0, 2π)`. */
export function wrapStampRotation(radians: number): number {
  return ((radians % FULL_TURN_RADIANS) + FULL_TURN_RADIANS) % FULL_TURN_RADIANS;
}

/** Legacy `zDe`: neutral stamp transform identity. */
export function createStampResetPatch(): StampTransformState {
  return {
    stampScaleX: 1,
    stampScaleY: 1,
    stampRotation: 0,
    stampFlipX: false,
    stampFlipY: false,
  };
}

/** Legacy `BDe`: assigns stamp raster data and resets its transform to identity. */
export function createStampDataPatch<TStamp>(stampData: TStamp): StampDataPatch<TStamp> {
  return {
    stampData,
    ...createStampResetPatch(),
  };
}

/** Legacy `DDe`: sets absolute stamp scale on X and optionally Y. */
export function setStampScalePatch(
  state: Pick<StampTransformState, 'stampScaleY'>,
  scaleX: number,
  scaleY?: number
): Pick<StampTransformState, 'stampScaleX' | 'stampScaleY'> {
  return {
    stampScaleX: clampStampScale(scaleX),
    stampScaleY: clampStampScale(scaleY ?? state.stampScaleY),
  };
}

/** Legacy `NDe`: increments stamp scale on X and Y within valid bounds. */
export function adjustStampScalePatch(
  state: Pick<StampTransformState, 'stampScaleX' | 'stampScaleY'>,
  deltaX: number,
  deltaY: number
): Pick<StampTransformState, 'stampScaleX' | 'stampScaleY'> {
  return {
    stampScaleX: clampStampScale(state.stampScaleX + deltaX),
    stampScaleY: clampStampScale(state.stampScaleY + deltaY),
  };
}

/** Legacy `ODe`: increments stamp rotation with modulo `2π` wrap. */
export function rotateStampPatch(
  state: Pick<StampTransformState, 'stampRotation'>,
  deltaRadians: number
): Pick<StampTransformState, 'stampRotation'> {
  return { stampRotation: wrapStampRotation(state.stampRotation + deltaRadians) };
}

/** Legacy `_De`: sets absolute stamp rotation with modulo `2π` wrap. */
export function setStampRotationPatch(
  radians: number
): Pick<StampTransformState, 'stampRotation'> {
  return { stampRotation: wrapStampRotation(radians) };
}

// ============================================================================
// 3. Forge Tool & Erase-Mode Reducers
// ============================================================================

/** Legacy `GDe`: switches the active painting tool and activates its saved profile. */
export function selectForgeToolPatch(
  state: Pick<ForgeToolSliceState, 'toolProfiles'>,
  toolId: string,
  normalizeToolProfile: ToolProfileNormalizer
): Pick<ForgeToolSliceState, 'activeTool' | 'toolSettings'> {
  return {
    activeTool: toolId,
    toolSettings: normalizeToolProfile(toolId, state.toolProfiles[toolId]),
  };
}

/** Legacy `lU`: merges partial tool settings into both active `toolSettings` and `toolProfiles`. */
export function updateForgeToolSettingsPatch(
  state: ForgeToolSliceState,
  patch: Partial<ForgeToolSettings>,
  normalizeToolProfile: ToolProfileNormalizer
): Pick<ForgeToolSliceState, 'toolSettings' | 'toolProfiles'> {
  const nextSettings = normalizeToolProfile(state.activeTool, {
    ...state.toolSettings,
    ...patch,
  });
  return {
    toolSettings: nextSettings,
    toolProfiles: {
      ...state.toolProfiles,
      [state.activeTool]: nextSettings,
    },
  };
}

/**
 * Legacy `HDe`: toggles erase mode on the active tool.
 * When the Morph tool is active, erasing falls back to Hard Brush (size 35, hardness 1)
 * because Morph cannot erase directly.
 */
export function toggleForgeEraseModePatch(
  state: ForgeToolSliceState,
  normalizeToolProfile: ToolProfileNormalizer
): Partial<ForgeToolSliceState> {
  if (state.activeTool === 'morph') {
    const hardBrush = normalizeToolProfile('hardBrush', {
      ...state.toolProfiles.hardBrush,
      brushSize: 35,
      hardness: 1,
      eraseMode: true,
    });
    return {
      activeTool: 'hardBrush',
      toolSettings: hardBrush,
      toolProfiles: {
        ...state.toolProfiles,
        hardBrush,
      },
    };
  }
  return updateForgeToolSettingsPatch(
    state,
    { eraseMode: !state.toolSettings.eraseMode },
    normalizeToolProfile
  );
}

// ============================================================================
// 4. Source Asset, Initial View & Waveform Mix Reducers
// ============================================================================

/** Legacy `WDe`: initial disconnected source asset state. */
export function createInitialSourceAssetState(): ForgeSourceAssetSliceState {
  return {
    sourceAsset: null,
    sourceAssetContext: 'none',
    sourcePreviewMode: 'forge',
    lastCommitDomain: 'none',
    forge3EditTarget: 'linked_body',
  };
}

/** Legacy `XDe`: builds initial Forge viewport, playback, synth, and persisted display prefs. */
export function createInitialForgeViewState(
  prefs: ForgeViewPrefsInput | null | undefined = null
): ForgeInitialViewState {
  const p = prefs && typeof prefs === 'object' ? prefs : {};
  return {
    viewPort: {
      offsetX: 0,
      offsetY: 0,
      zoomX: 1,
      zoomY: 1,
      autoFitX: true,
      spanX: 1,
      startX: 0,
    },
    isPlaying: false,
    playheadPosition: 0,
    showPlayheadMarker: false,
    synthMode: 'additive',
    waveformMix: { sine: 1, sawtooth: 0, square: 0, triangle: 0 },
    colorMapName:
      typeof p.colorMapName === 'string' && p.colorMapName ? p.colorMapName : 'magma',
    showGrainLayer: typeof p.showGrainLayer === 'boolean' ? p.showGrainLayer : false,
    logScale: typeof p.logScale === 'boolean' ? p.logScale : true,
    renderVersion: 0,
    lineStart: null,
    audioBufferDirty: false,
  };
}

/** Legacy `JDe`: merges a waveform mix delta and flags the audio buffer dirty. */
export function createWaveformMixPatch(
  state: { waveformMix: ForgeWaveformMix },
  patch: Partial<ForgeWaveformMix>
): { waveformMix: ForgeWaveformMix; audioBufferDirty: true } {
  return {
    waveformMix: { ...state.waveformMix, ...patch },
    audioBufferDirty: true,
  };
}

const hasOwnProp = (obj: object, key: PropertyKey): boolean =>
  Object.prototype.hasOwnProperty.call(obj, key);

/** Pure viewport zoom/offset -> spanX/startX/autoFitX calculation matching `YDe`. */
export function computeForgeViewportPatch(
  currentViewPort: ForgeViewportState,
  spectralWidth: number,
  rawPatch: Partial<ForgeViewportState> & { canvasWidth?: number },
  resolvedCanvasWidth: number
): { viewPort: ForgeViewportState } {
  const patch: Partial<ForgeViewportState> = hasOwnProp(rawPatch, 'canvasWidth')
    ? (({ canvasWidth: _cw, ...rest }) => rest)(rawPatch)
    : rawPatch;
  const next: ForgeViewportState = { ...currentViewPort, ...patch };
  if (
    (hasOwnProp(patch, 'zoomX') || hasOwnProp(patch, 'offsetX')) &&
    !hasOwnProp(patch, 'spanX') &&
    !hasOwnProp(patch, 'autoFitX')
  ) {
    const width =
      resolvedCanvasWidth || spectralWidth * currentViewPort.zoomX * (currentViewPort.spanX || 1);
    const span = clampNumLo(
      width / (Math.max(0.001, next.zoomX) * spectralWidth),
      0.005,
      1
    );
    next.spanX = span;
    next.startX = clampNumLo((next.offsetX || 0) / spectralWidth, 0, 1 - span);
    next.autoFitX = span >= 0.999999;
  }
  return { viewPort: next };
}
