/**
 * Nodal Sound Designer — Pure Graph Editing, Modal Pad & Audition Spectrum Math
 *
 * Extracted from `src/rooms/nodal.js`.
 * Zero DOM, zero Canvas2D, zero WebAudio, zero `any`.
 */

import type { NodalEdge, NodalMaterial, NodalNode, NodalRole } from './instrument';

export interface ModalPadRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface ModalPadCoords {
  readonly stretch: number;
  readonly balance: number;
}

export interface ModalHarmonicBar {
  readonly index: number;
  readonly x: number;
  readonly height: number;
}

export interface ModalPadVisuals {
  readonly px: number;
  readonly py: number;
  readonly arcs: readonly ModalHarmonicBar[];
}

export interface FilterContourResult {
  readonly cutoffHz: number;
  readonly cutoffX: number;
  readonly points: readonly (readonly [number, number])[];
}

export interface EdgeToggleResult {
  readonly edgePolarities: NodalEdge[];
  readonly blockedEdges: NodalEdge[];
}

export interface NodeFunctionMemoryEntry {
  readonly excitation: number;
  readonly pickup: number;
}

export interface NodeFunctionResolution {
  readonly memoryEntry: NodeFunctionMemoryEntry | null;
  readonly patch: { readonly excitation: number; readonly pickup: number };
}

export interface StagePoint {
  readonly x: number;
  readonly y: number;
}

export interface PresetReferenceTrack {
  readonly instrumentPreset?: string | null;
}

export interface PresetReferenceNote {
  readonly instrumentPresetOverride?: string | null;
}

const DEFAULT_MIN_HZ = 40;
const DEFAULT_MAX_HZ = 16000;

/**
 * Formats a node's frequency ratio: preserves the user's typed text when exact,
 * otherwise matches a small rational fraction (`d <= 32`), otherwise formats to 7 significant digits.
 */
export function formatNodalRatioText(
  node: Pick<NodalNode, 'ratio' | 'ratioText'>
): string {
  if (node.ratioText) {
    const parts = node.ratioText.split('/').map(Number);
    const parsed = parts.length === 2 ? parts[0] / parts[1] : parts[0];
    if (Math.abs(parsed - node.ratio) < 1e-10) return node.ratioText;
  }
  for (let d = 1; d <= 32; d++) {
    const n = Math.round(node.ratio * d);
    if (Math.abs(n / d - node.ratio) < 1e-10) return `${n}/${d}`;
  }
  return Number(node.ratio.toPrecision(7)).toString();
}

/**
 * Maps pointer client coordinates within the modal structure pad rect to clamped `(stretch, balance)`.
 */
export function computeModalPadFromPointer(
  clientX: number,
  clientY: number,
  rect: ModalPadRect
): ModalPadCoords {
  const stretch = Math.max(-1, Math.min(1, ((clientX - rect.left) / rect.width) * 2 - 1));
  const balance = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
  return { stretch, balance };
}

/**
 * Applies an Arrow-key nudge to `(stretch, balance)` on the modal structure pad.
 */
export function stepModalPadByArrow(
  material: Pick<NodalMaterial, 'stretch' | 'balance'>,
  key: string
): ModalPadCoords {
  const dx = key === 'ArrowRight' ? 0.04 : key === 'ArrowLeft' ? -0.04 : 0;
  const dy = key === 'ArrowUp' ? 0.02 : key === 'ArrowDown' ? -0.02 : 0;
  return {
    stretch: Math.max(-1, Math.min(1, material.stretch + dx)),
    balance: Math.max(0, Math.min(1, material.balance + dy)),
  };
}

/**
 * Computes crosshair coordinates and the five partial-spacing harmonic indicator bars in 400x140 space.
 */
export function computeModalPadVisuals(stretch: number, balance: number): ModalPadVisuals {
  const px = (stretch + 1) * 200;
  const py = (1 - balance) * 140;
  const arcs: ModalHarmonicBar[] = [];
  for (let k = 1; k <= 5; k++) {
    const x = Math.max(8, Math.min(392, 52 + k * 58 * Math.pow(2, stretch * 0.45)));
    const height = Math.max(12, (18 + balance * 92) / Math.pow(k, 0.55 - balance * 0.32));
    arcs.push({ index: k, x, height });
  }
  return { px, py, arcs };
}

/**
 * Maps a frequency in Hz to a horizontal pixel coordinate on a logarithmic axis.
 */
export function computeLogFrequencyX(
  freqHz: number,
  width: number,
  minHz = DEFAULT_MIN_HZ,
  maxHz = DEFAULT_MAX_HZ
): number {
  const clamped = Math.max(minHz, Math.min(maxHz, freqHz));
  const span = Math.log(maxHz / minHz);
  return Math.max(0, Math.min(width, (Math.log(clamped / minHz) / span) * width));
}

/**
 * Fills preallocated `binA`/`binB` arrays with logarithmic FFT bin index ranges across `bands` columns.
 */
export function fillSpectrumLogBinRanges(
  sampleRate: number,
  fftSize: number,
  binCount: number,
  binA: Int32Array,
  binB: Int32Array,
  minHz = DEFAULT_MIN_HZ,
  ratioSpan = 400
): void {
  const bands = Math.min(binA.length, binB.length);
  const maxIdx = Math.max(0, binCount - 1);
  for (let i = 0; i < bands; i++) {
    const low = minHz * Math.pow(ratioSpan, i / bands);
    const high = minHz * Math.pow(ratioSpan, (i + 1) / bands);
    binA[i] = Math.max(1, Math.floor((low / sampleRate) * fftSize));
    binB[i] = Math.min(maxIdx, Math.ceil((high / sampleRate) * fftSize));
  }
}

/**
 * Downsamples an FFT dB spectrum into 0..1 normalized logarithmic bands and updates optional peak-hold.
 */
export function downsampleSpectrumBands(
  freqDb: Float32Array,
  binA: Int32Array,
  binB: Int32Array,
  out: Float32Array,
  held?: Float32Array | null
): void {
  const bands = Math.min(out.length, binA.length, binB.length);
  for (let i = 0; i < bands; i++) {
    let db = -100;
    const a = binA[i];
    const b = binB[i];
    for (let k = a; k <= b; k++) {
      if (freqDb[k] > db) db = freqDb[k];
    }
    const v = (db + 90) / 75;
    const clamped = v <= 0 ? 0 : v >= 1 ? 1 : v;
    out[i] = clamped;
    if (held && clamped > held[i]) held[i] = clamped;
  }
}

/**
 * Computes the dashed Tone / Resonance filter contour curve polyline across `[0, width]`.
 */
export function computeFilterContourCurve(
  refHz: number,
  tone: number,
  resonance: number,
  width: number,
  height: number,
  minHz = DEFAULT_MIN_HZ,
  maxHz = DEFAULT_MAX_HZ
): FilterContourResult {
  const keyBase = Math.max(45, Math.min(3200, refHz));
  const cutoffHz =
    tone <= 0
      ? keyBase * Math.pow(2, 1.1 + (1 + tone) * 5.2)
      : keyBase * Math.pow(2, 1.35 + tone * 3.6);
  const cutoffX = computeLogFrequencyX(cutoffHz, width, minHz, maxHz);
  const points: [number, number][] = [];
  const safeFc = Math.max(40, cutoffHz);
  const ratioMax = maxHz / minHz;
  for (let px = 0; px <= width; px += 4) {
    const f = minHz * Math.pow(ratioMax, width > 0 ? px / width : 0);
    const ratio = f / safeFc;
    let mag: number;
    if (tone <= 0) {
      const lp = 1 / Math.sqrt(1 + Math.pow(ratio, 4));
      const peak = resonance * 0.58 * Math.exp(-Math.pow(Math.log2(ratio) / 0.36, 2));
      mag = Math.min(1.18, lp + peak);
    } else {
      const bp = Math.exp(-Math.pow(Math.log2(ratio) / (0.9 - resonance * 0.55), 2));
      const hp = ratio / (1 + ratio);
      mag = Math.min(1.18, (bp * (1 - tone * 0.45) + hp * tone * 0.45) * (1 + resonance * 0.35));
    }
    const y = height * (1 - Math.max(0.04, Math.min(0.95, mag * 0.74)));
    points.push([px, y]);
  }
  return { cutoffHz, cutoffX, points };
}

/**
 * Computes strided-4 RMS energy normalized to `0..1` for the Nodal stage ambient glow meter.
 */
export function computeTimeDomainEnergyLevel(samples: Float32Array): number {
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 4) {
    const s = samples[i];
    sum += s * s;
  }
  const rms = Math.sqrt(sum / (samples.length / 4));
  return Math.min(1, rms * 3.8);
}

/**
 * Cycles coupling state for an undirected node pair:
 * - schema v2: coupled -> inverted polarity -> blocked -> coupled
 * - schema v1: coupled -> blocked -> coupled
 */
export function toggleNodalEdgeState(
  schemaVersion: number,
  edgePolarities: readonly NodalEdge[],
  blockedEdges: readonly NodalEdge[],
  a: string,
  b: string
): EdgeToggleResult {
  const pair: NodalEdge = a <= b ? [a, b] : [b, a];
  const matches = (p: NodalEdge): boolean => p[0] === pair[0] && p[1] === pair[1];
  if (schemaVersion === 2) {
    const negative = edgePolarities.some(matches);
    const blocked = blockedEdges.some(matches);
    return {
      edgePolarities:
        negative || blocked
          ? edgePolarities.filter((p) => !matches(p))
          : [...edgePolarities, pair],
      blockedEdges: negative
        ? [...blockedEdges, pair]
        : blockedEdges.filter((p) => !matches(p)),
    };
  }
  const exists = blockedEdges.some(matches);
  return {
    edgePolarities: [...edgePolarities],
    blockedEdges: exists ? blockedEdges.filter((p) => !matches(p)) : [...blockedEdges, pair],
  };
}

/**
 * Resolves the new `(excitation, pickup)` patch when switching a node between Exciter, Listener, and Both,
 * returning the updated memory snapshot when both channels were active.
 */
export function resolveNodeFunctionPatch(
  kind: 'Exciter' | 'Listener' | 'Both' | string,
  current: Pick<NodalNode, 'excitation' | 'pickup'>,
  remembered?: NodeFunctionMemoryEntry | null
): NodeFunctionResolution {
  const memoryEntry =
    current.excitation > 0 && current.pickup > 0
      ? { excitation: current.excitation, pickup: current.pickup }
      : null;
  const original = memoryEntry ?? remembered ?? { excitation: 0.7, pickup: 0.7 };
  if (kind === 'Both') return { memoryEntry, patch: original };
  if (kind === 'Exciter') {
    return { memoryEntry, patch: { excitation: original.excitation, pickup: 0 } };
  }
  return { memoryEntry, patch: { excitation: 0, pickup: original.pickup } };
}

/**
 * Duplicates a node with a small clamped stage offset (`+0.06`, max `0.96`).
 */
export function buildDuplicateNode(node: NodalNode, newId: string): NodalNode {
  return {
    ...node,
    id: newId,
    x: Math.min(0.96, node.x + 0.06),
    y: Math.min(0.96, node.y + 0.06),
  };
}

/**
 * Constructs a fresh default organ node for the Nodal Sound Designer stage.
 */
export function createDefaultNodalNode(id: string, role: NodalRole, label: string): NodalNode {
  return {
    id,
    label,
    role,
    x: 0.48,
    y: 0.52,
    ratio: 1,
    cents: 0,
    radius: 0.22,
    strength: 1,
    excitation: 0.5,
    pickup: 0.65,
    muted: false,
    excitationSeed: 913,
    excitationKind: 'inherit',
    wave: 'inherit',
  };
}

/**
 * Clamps normalized Nodal stage coordinates within `[0.04, 0.96]`.
 */
export function clampNodalStagePoint(x: number, y: number): StagePoint {
  return {
    x: Math.max(0.04, Math.min(0.96, x)),
    y: Math.max(0.04, Math.min(0.96, y)),
  };
}

/**
 * Clamps a context menu position inside the Nodal stage bounds with a 4 px inset.
 */
export function clampNodalMenuPosition(
  x: number,
  y: number,
  stageW: number,
  stageH: number,
  menuW: number,
  menuH: number
): StagePoint {
  return {
    x: Math.max(4, Math.min(x, stageW - menuW - 4)),
    y: Math.max(4, Math.min(y, stageH - menuH - 4)),
  };
}

/**
 * Returns true when a schema-v2 Nodal instrument has any active sculpt/FX modifiers.
 */
export function hasActiveSculptValues(
  schemaVersion: number,
  material: Partial<NodalMaterial> | null | undefined
): boolean {
  if (schemaVersion !== 2 || !material) return false;
  return (
    (material.tone ?? 0) !== 0 ||
    (material.resonance ?? 0) > 0 ||
    (material.envMod ?? 0) > 0 ||
    (material.drive ?? 0) > 0 ||
    (material.motion ?? 0) > 0 ||
    (material.space ?? 0) > 0
  );
}

/**
 * Prunes unreferenced embedded `nodal:*` instrument snapshots so repeated revisions do not
 * exhaust the composer's embedded source cap.
 */
export function pruneUnusedNodalPresets<T>(
  nodalInstruments: Readonly<Record<string, T>>,
  tracks: readonly PresetReferenceTrack[],
  notes: readonly PresetReferenceNote[]
): Record<string, T> {
  const used = new Set<string>();
  for (const lane of tracks) {
    if (lane.instrumentPreset) used.add(lane.instrumentPreset);
  }
  for (const block of notes) {
    if (block.instrumentPresetOverride) used.add(block.instrumentPresetOverride);
  }
  const kept: Record<string, T> = {};
  for (const key of Object.keys(nodalInstruments)) {
    if (used.has(key)) kept[key] = nodalInstruments[key];
  }
  return kept;
}
