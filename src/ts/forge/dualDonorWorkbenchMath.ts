/**
 * Material Forge — Pure Dual Donor Workbench Blueprint, Spectrum & PCM Slicing Math
 *
 * Extracted from `src/rooms/04_lab_dual_donor_workbench.js`.
 * Zero DOM, zero Canvas2D, zero WebAudio, zero `any`.
 */

import type {
  DonorChoice,
  DonorLink,
  DonorRecording,
  DonorRegion,
  DonorSlot,
  DualDonorPlan,
  ImprintDirection,
  MeetingMode,
  RegionMeaning,
  SpectrumBox,
} from './dualDonor';

export interface DualDonorAssetLike {
  readonly monoSamples?: Float32Array | null;
  readonly leftSamples?: Float32Array | null;
  readonly sampleRate?: number | null;
  readonly importStartSec?: number | null;
  readonly importDurationSec?: number | null;
}

export interface SpectrumGridRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface SpectrumNormPoint {
  readonly x: number;
  readonly y: number;
}

export interface NumericRegionValidationResult {
  readonly ok: true;
  readonly box: SpectrumBox;
}

export interface NumericRegionValidationError {
  readonly ok: false;
  readonly error: string;
}

export type NumericRegionValidation =
  | NumericRegionValidationResult
  | NumericRegionValidationError;

export interface RegionLinkBadges {
  readonly labels: string[];
  readonly active: boolean;
}

const VALID_KINDS = new Set<string>(['active', 'library', 'file']);
const VALID_FEATURES = new Set<string>(['all', 'resonance', 'texture', 'motion']);
const VALID_MODES = new Set<string>(['cross', 'imprint', 'interlock']);
const VALID_DIRS = new Set<string>(['A_to_B', 'B_to_A']);
const VALID_REMAINDERS = new Set<string>(['undecided', 'linked_only', 'keep_A', 'keep_B']);

function clamp01(value: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

function cleanSourceChoice(raw: unknown): DonorChoice | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.kind !== 'string' || !VALID_KINDS.has(s.kind)) return null;
  return {
    kind: s.kind as DonorChoice['kind'],
    id: typeof s.id === 'string' ? s.id : null,
    label: String(s.label || 'Donor').slice(0, 140),
    revision: typeof s.revision === 'string' ? s.revision.slice(0, 110) : null,
  };
}

/**
 * Sanitizes a Dual Donor blueprint loaded from storage or disk, clamping regions
 * and pruning links whose endpoint regions are missing or on the wrong slot.
 */
export function cleanDualDonorPlan(data: unknown, base: DualDonorPlan): DualDonorPlan {
  if (!data || typeof data !== 'object') return base;
  const d = data as Record<string, unknown>;
  if (d.schema !== 'xensonar-dual-donor-ui-v1' && d.schema !== base.schema) return base;

  const rawRegions = Array.isArray(d.regions) ? d.regions.slice(0, 48) : [];
  const regions: DonorRegion[] = [];
  for (const item of rawRegions) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    if ((r.slot !== 'A' && r.slot !== 'B') || typeof r.id !== 'string') continue;
    const x0 = clamp01(Number(r.x0));
    const x1 = clamp01(Number(r.x1));
    const y0 = clamp01(Number(r.y0));
    const y1 = clamp01(Number(r.y1));
    if (!(x1 > x0 && y1 > y0)) continue;
    regions.push({
      id: r.id.slice(0, 64),
      slot: r.slot,
      x0,
      x1,
      y0,
      y1,
      feature:
        typeof r.feature === 'string' && VALID_FEATURES.has(r.feature)
          ? (r.feature as RegionMeaning)
          : 'all',
    });
  }

  const slotById = new Map<string, DonorSlot>();
  for (const r of regions) slotById.set(r.id, r.slot);

  const rawLinks = Array.isArray(d.links) ? d.links.slice(0, 48) : [];
  const links: DonorLink[] = [];
  for (const item of rawLinks) {
    if (!item || typeof item !== 'object') continue;
    const l = item as Record<string, unknown>;
    if (typeof l.a !== 'string' || typeof l.b !== 'string') continue;
    if (slotById.get(l.a) !== 'A' || slotById.get(l.b) !== 'B') continue;
    links.push({
      id: String(l.id || 'link').slice(0, 64),
      a: l.a,
      b: l.b,
      mode:
        typeof l.mode === 'string' && VALID_MODES.has(l.mode)
          ? (l.mode as MeetingMode)
          : 'cross',
      direction:
        typeof l.direction === 'string' && VALID_DIRS.has(l.direction)
          ? (l.direction as ImprintDirection)
          : null,
    });
  }

  const rawSources =
    d.sources && typeof d.sources === 'object' ? (d.sources as Record<string, unknown>) : null;
  return {
    revision: 'aligned',
    schema: base.schema,
    name: String(d.name || base.name).slice(0, 100),
    sources: {
      A: cleanSourceChoice(rawSources?.A),
      B: cleanSourceChoice(rawSources?.B),
    },
    regions,
    links,
    operation:
      typeof d.operation === 'string' && VALID_MODES.has(d.operation)
        ? (d.operation as MeetingMode)
        : 'cross',
    imprintDirection:
      typeof d.imprintDirection === 'string' && VALID_DIRS.has(d.imprintDirection)
        ? (d.imprintDirection as ImprintDirection)
        : 'A_to_B',
    remainder:
      typeof d.remainder === 'string' && VALID_REMAINDERS.has(d.remainder)
        ? (d.remainder as DualDonorPlan['remainder'])
        : 'undecided',
    updatedAt: Number(d.updatedAt) || 0,
  };
}

/**
 * Deterministic 32-bit FNV-1a fallback content fingerprint (`fnv32:<len>:<hex>`).
 */
export function computeFnv32Digest(bytes: Uint8Array): string {
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return 'fnv32:' + bytes.length + ':' + (h >>> 0).toString(16);
}

/**
 * Builds an automatic whole-A-to-whole-B recipe when the user has not linked regions manually.
 */
export function buildAutomaticDualDonorRecipe(
  plan: DualDonorPlan,
  sources: { readonly A: DonorRecording | null; readonly B: DonorRecording | null },
  base: DualDonorPlan,
  nowMs: number
): DualDonorPlan {
  if (!sources?.A?.revision || !sources?.B?.revision) {
    throw new Error('Load both original recordings first.');
  }
  if (plan.links?.length) return cleanDualDonorPlan(plan, base);

  const mode: MeetingMode = VALID_MODES.has(plan.operation) ? plan.operation : 'cross';
  const direction: ImprintDirection | null =
    mode === 'imprint' ? (plan.imprintDirection === 'B_to_A' ? 'B_to_A' : 'A_to_B') : null;
  const regions: DonorRegion[] = [...(plan.regions ?? [])];
  const ids: Record<DonorSlot, string> = { A: 'auto-A', B: 'auto-B' };

  for (const slot of ['A', 'B'] as const) {
    const id = ids[slot];
    const exists = regions.some((r) => r.id === id);
    if (!exists && regions.filter((r) => r.slot === slot).length >= 24) {
      throw new Error(
        'Donor ' +
          slot +
          ' already has 24 marks. Connect your existing regions or remove a mark before automatic creation.'
      );
    }
    if (!exists) regions.push({ id, slot, x0: 0, x1: 1, y0: 0, y1: 1, feature: 'all' });
  }

  return cleanDualDonorPlan(
    {
      ...plan,
      sources: {
        ...plan.sources,
        A: plan.sources.A ? { ...plan.sources.A, revision: sources.A.revision } : null,
        B: plan.sources.B ? { ...plan.sources.B, revision: sources.B.revision } : null,
      },
      regions,
      links: [{ id: 'auto-pair-1', a: ids.A, b: ids.B, mode, direction }],
      remainder: 'linked_only',
      operation: mode,
      revision: plan.revision,
      updatedAt: nowMs,
    },
    base
  );
}

/**
 * Slices a bounded mono subarray view (`0.025..60 s`, `>= 256` samples) from a Forge source asset.
 */
export function sliceDonorAssetPcm(
  asset: DualDonorAssetLike | null | undefined,
  startSec = 0,
  durationSec: number | null = null
): DonorRecording {
  const pcm = asset?.monoSamples?.length
    ? asset.monoSamples
    : asset?.leftSamples?.length
      ? asset.leftSamples
      : null;
  const sampleRate = Number(asset?.sampleRate) || 0;
  if (!pcm || !sampleRate || sampleRate < 8e3) {
    throw new Error('This source has no readable PCM.');
  }
  const first = Math.max(0, Math.min(pcm.length - 1, Math.floor(Number(startSec || 0) * sampleRate)));
  const boundedDur = Math.max(0.025, Math.min(60, Number(durationSec) || 60));
  const count = Math.min(pcm.length - first, Math.floor(boundedDur * sampleRate));
  if (count < 256) throw new Error('The saved selection contains too little audio.');
  return {
    samples: pcm.subarray(first, first + count),
    sampleRate,
    duration: count / sampleRate,
    originalDuration: pcm.length / sampleRate,
    truncated: Number(durationSec) > 60 || pcm.length - first > count + 1,
  };
}

/**
 * Converts a normalized vertical spectrogram position (`0 = top = 0.46 * sr`, `1 = bottom = 35 Hz`) to Hz.
 */
export function spectrumYToFreqHz(yy: number, sampleRate: number): number {
  return 35 * Math.pow((sampleRate * 0.46) / 35, 1 - yy);
}

/**
 * Inverse of `spectrumYToFreqHz`: maps a frequency in Hz to normalized vertical position (`0..1`).
 */
export function freqHzToSpectrumY(freqHz: number, sampleRate: number): number {
  return 1 - Math.log(freqHz / 35) / Math.log((sampleRate * 0.46) / 35);
}

/**
 * Formats a Dual Donor region as `"0.10–0.45s · 140Hz–1.6k"`.
 */
export function formatDualDonorRegionText(
  region: SpectrumBox,
  source: Pick<DonorRecording, 'duration' | 'sampleRate'> | null | undefined
): string {
  if (!source) return 'Source unavailable';
  const t0 = region.x0 * source.duration;
  const t1 = region.x1 * source.duration;
  const high = spectrumYToFreqHz(region.y0, source.sampleRate);
  const low = spectrumYToFreqHz(region.y1, source.sampleRate);
  const hz = (f: number): string => (f >= 1e3 ? (f / 1e3).toFixed(1) + 'k' : Math.round(f) + 'Hz');
  return t0.toFixed(2) + '\u2013' + t1.toFixed(2) + 's \u00B7 ' + hz(low) + '\u2013' + hz(high);
}

/**
 * Computes the inset plotting area of a Dual Donor spectrum canvas.
 */
export function computeSpectrumGridRect(width: number, height: number): SpectrumGridRect {
  return {
    left: 45,
    top: 8,
    width: Math.max(50, width - 57),
    height: Math.max(60, height - 34),
  };
}

/**
 * Maps client pointer coordinates into clamped normalized `[0, 1] x [0, 1]` spectrum coordinates.
 */
export function computeSpectrumPointerNorm(
  clientX: number,
  clientY: number,
  bounds: { readonly left: number; readonly top: number },
  grid: SpectrumGridRect
): SpectrumNormPoint {
  const x = (clientX - bounds.left - grid.left) / grid.width;
  const y = (clientY - bounds.top - grid.top) / grid.height;
  return { x: clamp01(x), y: clamp01(y) };
}

/**
 * Orders two spectrum drag points into a normalized `SpectrumBox`.
 */
export function normalizeSpectrumDragBox(
  start: SpectrumNormPoint,
  current: SpectrumNormPoint
): SpectrumBox {
  return {
    x0: Math.min(current.x, start.x),
    x1: Math.max(current.x, start.x),
    y0: Math.min(current.y, start.y),
    y1: Math.max(current.y, start.y),
  };
}

/**
 * Returns the topmost region (reverse draw order) containing the normalized pointer, or `null`.
 */
export function hitTestSpectrumRegion(
  regions: readonly DonorRegion[],
  point: SpectrumNormPoint
): DonorRegion | null {
  for (let i = regions.length - 1; i >= 0; i--) {
    const r = regions[i];
    if (point.x >= r.x0 && point.x <= r.x1 && point.y >= r.y0 && point.y <= r.y1) return r;
  }
  return null;
}

/**
 * Validates numeric keyboard time/Hz inputs and converts them into a normalized `SpectrumBox`.
 */
export function validateNumericRegionMark(
  t0Input: string | number,
  t1Input: string | number,
  f0Input: string | number,
  f1Input: string | number,
  duration: number,
  sampleRate: number,
  feature: RegionMeaning
): NumericRegionValidation {
  const first = Number(t0Input);
  const last = Number(t1Input);
  const low = Number(f0Input);
  const high = Number(f1Input);
  const nyquist = sampleRate * 0.46;
  if (!(first >= 0 && last > first && last <= duration && low >= 35 && high > low && high <= nyquist)) {
    return { ok: false, error: 'Time or frequency is outside the selected audio.' };
  }
  return {
    ok: true,
    box: {
      x0: first / duration,
      x1: last / duration,
      y0: freqHzToSpectrumY(high, sampleRate),
      y1: freqHzToSpectrumY(low, sampleRate),
      feature,
    },
  };
}

/**
 * Collects zero-padded 1-based link badges (`"01"`, `"02"`) and active-link flag for one region.
 */
export function collectRegionLinkBadges(
  links: readonly DonorLink[],
  slot: DonorSlot,
  regionId: string,
  activeLinkId: string | null | undefined
): RegionLinkBadges {
  const labels: string[] = [];
  let active = false;
  for (let i = 0; i < links.length; i++) {
    const l = links[i];
    if ((slot === 'A' ? l.a : l.b) === regionId) {
      labels.push(String(i + 1).padStart(2, '0'));
      if (l.id === activeLinkId) active = true;
    }
  }
  return { labels, active };
}
