/**
 * Donor V2 Spectral Analysis & Five-Axis Timbre Feature Extraction
 *
 * Pure, zero-DOM, zero-WebAudio analysis kernel extracted from:
 *   - src/rooms/02e_lab_donor_v2_analysis.js
 *       (shared spectral vector primitives, donor spectral anchor extraction,
 *        five-axis timbre tensor analyzers: orderedness, formant resonance,
 *        residual noise, transient onset/decay, leak audit, tensor assembly,
 *        donor & atlas summary aggregators, V2 render validation & export metadata)
 *
 * Zone: COLD (lazy room `js-019-xen-room-lab`, compiled as `__XenTs_donorV2Analysis`).
 */

import type {
  AnchorRegime,
  DonorPhase,
  DonorRegister,
  DonorTimbreAtlas,
  LeakAuditFrame,
  OrderedFrame,
  ResidualFrame,
  ResonanceFrame,
  TransientFrame,
} from './donorTimbreAtlas';
import type {
  AtomMeasurements,
  DonorAnchor,
  MeasuredAtom,
  OfAtom,
} from './carrierBinding';

/* ============================================================================
 * 1. Shared Math & Spectral Vector Primitives
 * ========================================================================== */

/** Clamps `value` into `[lo, hi]`. */
export function clampRange(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

/** Clamps finite `value` into `[0, 1]` (non-finite -> `0`). */
export function clampUnitFinite(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

/** Sums all numeric entries of a typed or plain array. */
export function sumVector(values: ArrayLike<number>): number {
  let total = 0;
  for (let i = 0; i < values.length; i += 1) total += values[i] ?? 0;
  return total;
}

/** Arithmetic mean of a numeric array (`0` for empty). */
export function meanVector(values: ArrayLike<number>): number {
  return values.length ? sumVector(values) / values.length : 0;
}

/** L1-normalizes a non-negative vector so its elements sum to `1`. */
export function normalizeL1(values: ArrayLike<number>): Float32Array {
  const sum = sumVector(values);
  const out = new Float32Array(values.length);
  if (sum <= 1e-9) return out;
  for (let i = 0; i < values.length; i += 1) out[i] = (values[i] ?? 0) / sum;
  return out;
}

/** Extracts column `colIndex` (height `height`) from a row-major `width × height` spectral matrix. */
export function extractSpectralColumn(
  matrix: ArrayLike<number>,
  width: number,
  height: number,
  colIndex: number
): Float32Array {
  const out = new Float32Array(height);
  for (let row = 0; row < height; row += 1) {
    out[row] = matrix[row * width + colIndex] ?? 0;
  }
  return out;
}

/** Triangular 1D smoothing filter with half-width `radius` bins. */
export function smoothTriangular1D(values: Float32Array, radius: number): Float32Array {
  if (radius <= 0) return values.slice();
  const out = new Float32Array(values.length);
  for (let i = 0; i < values.length; i += 1) {
    let weighted = 0;
    let totalWeight = 0;
    for (let offset = -radius; offset <= radius; offset += 1) {
      const idx = i + offset;
      if (idx < 0 || idx >= values.length) continue;
      const weight = radius + 1 - Math.abs(offset);
      weighted += values[idx] * weight;
      totalWeight += weight;
    }
    out[i] = totalWeight > 0 ? weighted / totalWeight : values[i];
  }
  return out;
}

/** Linearly resamples vector `values` to `targetLength`. */
export function resampleLinear(values: ArrayLike<number>, targetLength: number): Float32Array {
  if (!values.length || targetLength <= 0) return new Float32Array(Math.max(0, targetLength));
  const out = new Float32Array(targetLength);
  const maxIndex = values.length - 1;
  for (let i = 0; i < targetLength; i += 1) {
    const pos = targetLength > 1 ? (i / (targetLength - 1)) * maxIndex : 0;
    const lo = Math.floor(pos);
    const hi = Math.min(maxIndex, lo + 1);
    const frac = pos - lo;
    out[i] = (values[lo] ?? 0) * (1 - frac) + (values[hi] ?? 0) * frac;
  }
  return out;
}

/** Computes the normalized energy-weighted centroid `[0..1]` of `values`. */
export function computeEnergyCentroid(values: ArrayLike<number>): number {
  const sum = sumVector(values);
  if (sum <= 1e-9) return 0.5;
  let weighted = 0;
  for (let i = 0; i < values.length; i += 1) {
    const pos = values.length === 1 ? 0.5 : i / (values.length - 1);
    weighted += pos * (values[i] ?? 0);
  }
  return clampUnitFinite(weighted / sum);
}

/** Median of numeric vector `values`. */
export function computeMedian(values: ArrayLike<number>): number {
  if (!values.length) return 0;
  const sorted = Array.from(values).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) * 0.5
    : (sorted[mid] ?? 0);
}

/** Peak-normalizes `values` in place so `max === 1` (no-op when `max <= 1e-6`). */
export function normalizePeakInPlace(values: Float32Array): Float32Array {
  let max = 0;
  for (let i = 0; i < values.length; i += 1) max = Math.max(max, values[i] ?? 0);
  if (max <= 1e-6) return values;
  for (let i = 0; i < values.length; i += 1) values[i] = (values[i] ?? 0) / max;
  return values;
}

/* ============================================================================
 * 2. Donor Spectral Anchor Extraction (`vVe`)
 * ========================================================================== */

export interface DonorAnchorExtractionConfig {
  maxAnchorsPerFrame: number;
  minPeakAmplitude: number;
  verticalSmoothingRadius: number;
  minPeakDistanceBins: number;
}

export const DEFAULT_DONOR_ANCHOR_CONFIG: Readonly<DonorAnchorExtractionConfig> = Object.freeze({
  maxAnchorsPerFrame: 5,
  minPeakAmplitude: 0.09,
  verticalSmoothingRadius: 2,
  minPeakDistanceBins: 5,
});

export interface DonorAnalysisCacheLike {
  width: number;
  height: number;
  data: Float32Array;
  transientEnvelope: ArrayLike<number>;
}

/** Measures peak bandwidth in bins at 42% of peak height (min floor `0.025`). */
export function measurePeakBandwidthBins(
  column: Float32Array,
  peakBin: number,
  peakAmp: number
): number {
  const threshold = Math.max(peakAmp * 0.42, 0.025);
  let lo = peakBin;
  while (lo > 0 && column[lo - 1] >= threshold) lo -= 1;
  let hi = peakBin;
  while (hi < column.length - 1 && column[hi + 1] >= threshold) hi += 1;
  return Math.max(1, hi - lo + 1);
}

/** Finds up to `config.maxAnchorsPerFrame` local spectral maxima separated by `>= minPeakDistanceBins`. */
export function detectLocalSpectralPeaks(
  column: Float32Array,
  config: DonorAnchorExtractionConfig
): number[] {
  const candidates: { y: number; value: number }[] = [];
  for (let y = 1; y < column.length - 1; y += 1) {
    const val = column[y] ?? 0;
    if (val < config.minPeakAmplitude || val < (column[y - 1] ?? 0) || val < (column[y + 1] ?? 0)) {
      continue;
    }
    candidates.push({ y, value: val });
  }
  candidates.sort((a, b) => b.value - a.value);
  const selected: number[] = [];
  for (const item of candidates) {
    if (!selected.some((existing) => Math.abs(existing - item.y) < config.minPeakDistanceBins)) {
      selected.push(item.y);
      if (selected.length >= config.maxAnchorsPerFrame) break;
    }
  }
  selected.sort((a, b) => a - b);
  return selected;
}

/** Computes peak prominence above the 8-neighbor local floor (`±4` bins). */
export function computePeakProminence(
  column: Float32Array,
  peakBin: number,
  peakAmp: number
): number {
  let sum = 0;
  let count = 0;
  for (let offset = -4; offset <= 4; offset += 1) {
    if (offset === 0) continue;
    const idx = peakBin + offset;
    if (idx < 0 || idx >= column.length) continue;
    sum += column[idx] ?? 0;
    count += 1;
  }
  const localMean = count > 0 ? sum / count : 0;
  return Math.max(0, peakAmp - localMean);
}

/** Classifies a donor peak into `transient` / `cluster` / `noise` / `tonal`. */
export function classifyAnchorRegime(
  energy: number,
  prominence: number,
  bandwidthBins: number,
  transientValue: number
): AnchorRegime {
  if (transientValue > 0.2 && energy > 0.12) return 'transient';
  if (bandwidthBins >= 12 || (bandwidthBins >= 7 && energy > 0.16)) return 'cluster';
  if (prominence < 0.03 || energy < 0.11) return 'noise';
  return 'tonal';
}

/** Classifies frame `frameIndex` into `attack` / `release` / `sustain` from `transientEnvelope`. */
export function classifyDonorPhase(
  transientEnvelope: ArrayLike<number>,
  frameIndex: number
): DonorPhase {
  const cur = transientEnvelope[frameIndex] ?? 0;
  const prev = frameIndex > 0 ? (transientEnvelope[frameIndex - 1] ?? 0) : cur;
  const next = frameIndex < transientEnvelope.length - 1 ? (transientEnvelope[frameIndex + 1] ?? 0) : cur;
  if (cur > 0.56 || (cur > 0.34 && cur >= prev && cur >= next)) return 'attack';
  if (frameIndex > 2 && cur < prev * 0.72 && cur < 0.16) return 'release';
  return 'sustain';
}

/** Classifies center frequency into `low` (< 220 Hz), `mid` (< 1760 Hz), or `high`. */
export function classifyDonorRegister(centerHz: number): DonorRegister {
  return centerHz < 220 ? 'low' : centerHz < 1760 ? 'mid' : 'high';
}

/** Extracts all time-frequency donor anchors from an analyzed donor asset (`vVe`). */
export function extractDonorSpectralAnchors(
  analysisCache: DonorAnalysisCacheLike,
  binToHz: (bin: number, height: number) => number,
  config: Partial<DonorAnchorExtractionConfig> = DEFAULT_DONOR_ANCHOR_CONFIG
): DonorAnchor[] {
  const cfg: DonorAnchorExtractionConfig = { ...DEFAULT_DONOR_ANCHOR_CONFIG, ...config };
  const { width, height, data, transientEnvelope } = analysisCache;
  const smoothedColumns: Float32Array[] = [];
  for (let frame = 0; frame < width; frame += 1) {
    smoothedColumns.push(
      smoothTriangular1D(extractSpectralColumn(data, width, height, frame), cfg.verticalSmoothingRadius)
    );
  }

  const anchors: DonorAnchor[] = [];
  for (let frame = 0; frame < width; frame += 1) {
    const col = smoothedColumns[frame];
    const peaks = detectLocalSpectralPeaks(col, cfg);
    for (let idx = 0; idx < peaks.length; idx += 1) {
      const centerBin = peaks[idx] ?? 0;
      const energy = col[centerBin] ?? 0;
      const bandwidthBins = measurePeakBandwidthBins(col, centerBin, energy);
      const prominence = computePeakProminence(col, centerBin, energy);
      const transientValue = transientEnvelope[frame] ?? 0;
      const regime = classifyAnchorRegime(energy, prominence, bandwidthBins, transientValue);
      const centerHz = binToHz(centerBin, height);
      const halfWidth = Math.ceil(bandwidthBins * 0.5);
      anchors.push({
        id: `donor-anchor-${frame}-${idx}-${centerBin}`,
        frameIndex: frame,
        centerBin,
        centerHz,
        bandwidthBins,
        bandwidthHz: Math.abs(
          binToHz(clampRange(centerBin + halfWidth, 0, height - 1), height) -
            binToHz(clampRange(centerBin - halfWidth, 0, height - 1), height)
        ),
        energy,
        regime,
        phase: classifyDonorPhase(transientEnvelope, frame),
        register: classifyDonorRegister(centerHz),
      });
    }
  }
  return anchors;
}

/* ============================================================================
 * 3. Five-Axis Timbre Tensor Analyzers
 * ========================================================================== */

export const ORDERED_PARTIAL_COUNT = 12;
export const RESONANCE_PROFILE_BINS = 16;
export const MAX_FORMANT_PEAKS = 3;

export interface OrderedFrameSummary {
  frameCount: number;
  cellCount: number;
  meanOrderedness: number;
  strongOrderedRatio: number;
  meanInharmonicSpread: number;
}

export interface ResonancePeakDescriptor {
  index: number;
  prominence: number;
  width: number;
}

export interface ResonanceFrameSummary {
  frameCount: number;
  cellCount: number;
  meanResonanceStrength: number;
  strongResonanceRatio: number;
  meanResonanceSharpness: number;
}

export interface ResidualFrameSummary {
  frameCount: number;
  cellCount: number;
  meanResidualStrength: number;
  strongResidualRatio: number;
  meanResidualFlatness: number;
  meanNoiseColorCentroid: number;
}

export interface TransientFrameSummary {
  frameCount: number;
  cellCount: number;
  meanTransientStrength: number;
  strongTransientRatio: number;
  meanOnsetSharpness: number;
  meanOnsetSpread: number;
  meanDecayTightness: number;
}

export interface LeakAuditFrameSummary {
  frameCount: number;
  cellCount: number;
  meanPitchLeakRisk: number;
  meanProsodicLeakRisk: number;
  meanOverallLeakRisk: number;
  highLeakRatio: number;
  meanRecommendedSuppression: number;
}

/* ---- Axis 1: Orderedness & Partial Slope ---- */

/** Linear regression slope of log-amplitude across partial index (spectral rolloff). */
export function computeSpectralSlope(weights: ArrayLike<number>): number {
  if (weights.length < 2) return 0;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  let count = 0;
  for (let i = 0; i < weights.length; i += 1) {
    const y = Math.log(Math.max(1e-8, weights[i] ?? 0));
    sumX += i;
    sumY += y;
    sumXX += i * i;
    sumXY += i * y;
    count += 1;
  }
  const denom = count * sumXX - sumX * sumX;
  return Math.abs(denom) < 1e-9 ? 0 : (count * sumXY - sumX * sumY) / denom;
}

/** Normalized contrast between odd-indexed and even-indexed partial energies `[-1..1]`. */
export function computeOddEvenBalance(weights: ArrayLike<number>): number {
  let odd = 0;
  let even = 0;
  for (let i = 0; i < weights.length; i += 1) {
    if (i % 2 === 0) even += weights[i] ?? 0;
    else odd += weights[i] ?? 0;
  }
  const total = odd + even;
  return total <= 1e-9 ? 0 : (odd - even) / total;
}

/** Measures harmonic peak concentration vs. bin-to-bin jitter (`orderedness`). */
export function computeOrderedness(weights: ArrayLike<number>): number {
  if (!weights.length) return 0;
  const mean = meanVector(weights);
  let above = 0;
  let below = 0;
  for (let i = 0; i < weights.length; i += 1) {
    const val = weights[i] ?? 0;
    if (val >= mean) above += val;
    else below += val;
  }
  const contrast = above > 0 ? (above - below) / (above + below + 1e-9) : 0;
  let totalDiff = 0;
  for (let i = 1; i < weights.length; i += 1) {
    totalDiff += Math.abs((weights[i] ?? 0) - (weights[i - 1] ?? 0));
  }
  const jitter = clampUnitFinite(totalDiff / Math.max(1e-9, weights.length - 1));
  return clampUnitFinite(contrast * (1 - 0.35 * jitter));
}

/** Mean second-difference curvature of partial envelope (`inharmonicSpread`). */
export function computeInharmonicSpread(weights: ArrayLike<number>): number {
  if (weights.length < 3) return 0;
  let total = 0;
  for (let i = 1; i < weights.length - 1; i += 1) {
    const prev = weights[i - 1] ?? 0;
    const cur = weights[i] ?? 0;
    const next = weights[i + 1] ?? 0;
    total += Math.abs((prev + next) * 0.5 - cur);
  }
  return clampUnitFinite(total / (weights.length - 2));
}

export interface OrderedAtomFrame extends OfAtom<OrderedFrame> {
  partialBins: Float32Array;
}

export function analyzeOrderedAtom(
  atom: MeasuredAtom,
  partialCount: number = ORDERED_PARTIAL_COUNT
): OrderedAtomFrame {
  const partialWeights = normalizeL1(resampleLinear(atom.relativeSpectralEnvelope, partialCount));
  const partialBins = new Float32Array(partialCount);
  for (let i = 0; i < partialCount; i += 1) partialBins[i] = i + 1;
  return {
    atomId: atom.id,
    anchorId: atom.anchorId,
    register: atom.register,
    phase: atom.phase,
    regime: atom.regime,
    orderedness: computeOrderedness(partialWeights),
    partialBins,
    partialWeights,
    spectralSlope: computeSpectralSlope(partialWeights),
    oddEvenBalance: computeOddEvenBalance(partialWeights),
    inharmonicSpread: computeInharmonicSpread(partialWeights),
  };
}

export function analyzeOrderedFrames(
  measurements: AtomMeasurements,
  partialCount: number = ORDERED_PARTIAL_COUNT
): OrderedAtomFrame[] {
  return measurements.atoms.map((atom) => analyzeOrderedAtom(atom, partialCount));
}

export function summarizeOrderedFrames(
  frames: readonly OrderedFrame[],
  cells: readonly { meanOrderedness: number; meanInharmonicSpread: number }[] = []
): OrderedFrameSummary {
  if (!frames.length && !cells.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanOrderedness: 0,
      strongOrderedRatio: 0,
      meanInharmonicSpread: 0,
    };
  }
  const items = cells.length
    ? cells.map((c) => ({
        orderedness: c.meanOrderedness,
        inharmonicSpread: c.meanInharmonicSpread,
      }))
    : frames.map((f) => ({
        orderedness: f.orderedness,
        inharmonicSpread: f.inharmonicSpread,
      }));
  const count = Math.max(1, items.length);
  return {
    frameCount: frames.length,
    cellCount: cells.length,
    meanOrderedness: items.reduce((acc, row) => acc + row.orderedness, 0) / count,
    strongOrderedRatio: items.filter((row) => row.orderedness > 0.55).length / count,
    meanInharmonicSpread: items.reduce((acc, row) => acc + row.inharmonicSpread, 0) / count,
  };
}

/* ---- Axis 2: Formant Body Resonance ---- */

/** Extracts top `maxPeaks` formant resonance peaks above the envelope median. */
export function detectFormantPeaks(
  profile: Float32Array,
  maxPeaks: number = MAX_FORMANT_PEAKS
): ResonancePeakDescriptor[] {
  const median = computeMedian(profile);
  const peaks: ResonancePeakDescriptor[] = [];
  for (let i = 0; i < profile.length; i += 1) {
    const left = i > 0 ? (profile[i - 1] ?? profile[i] ?? 0) : (profile[i] ?? 0);
    const cur = profile[i] ?? 0;
    const right = i < profile.length - 1 ? (profile[i + 1] ?? cur) : cur;
    if (cur < left || cur < right || cur <= median) continue;
    const prominence = Math.max(0, cur - median);
    const halfLevel = median + prominence * 0.5;
    let lo = i;
    while (lo > 0 && (profile[lo - 1] ?? 0) >= halfLevel) lo -= 1;
    let hi = i;
    while (hi < profile.length - 1 && (profile[hi + 1] ?? 0) >= halfLevel) hi += 1;
    peaks.push({ index: i, prominence, width: Math.max(1, hi - lo + 1) });
  }
  peaks.sort((a, b) => b.prominence - a.prominence);
  return peaks.slice(0, maxPeaks);
}

export function computeResonanceStrength(
  profile: Float32Array,
  peaks: readonly ResonancePeakDescriptor[]
): number {
  if (!profile.length || !peaks.length) return 0;
  const totalProm = peaks.reduce((acc, p) => acc + p.prominence, 0);
  const totalEnergy = sumVector(profile);
  return totalEnergy <= 1e-9 ? 0 : clampUnitFinite((totalProm / totalEnergy) * 1.8);
}

export function computeResonanceSharpness(peaks: readonly ResonancePeakDescriptor[]): number {
  if (!peaks.length) return 0;
  let weighted = 0;
  let totalProm = 0;
  for (const peak of peaks) {
    const sharpness = 1 / Math.max(1, peak.width);
    weighted += sharpness * peak.prominence;
    totalProm += peak.prominence;
  }
  return totalProm <= 1e-9 ? 0 : clampUnitFinite((weighted / totalProm) * 4);
}

export function packFormantPeaks(
  peaks: readonly ResonancePeakDescriptor[],
  maxPeaks: number = MAX_FORMANT_PEAKS,
  profileBins: number = RESONANCE_PROFILE_BINS
): { centers: Float32Array; weights: Float32Array; widths: Float32Array } {
  const centers = new Float32Array(maxPeaks);
  const rawWeights = new Float32Array(maxPeaks);
  const widths = new Float32Array(maxPeaks);
  for (let i = 0; i < maxPeaks; i += 1) {
    const peak = peaks[i];
    if (peak) {
      centers[i] = peak.index / (profileBins - 1);
      rawWeights[i] = peak.prominence;
      widths[i] = peak.width / profileBins;
    }
  }
  return { centers, weights: normalizeL1(rawWeights), widths };
}

export function analyzeResonanceAtom(
  atom: MeasuredAtom,
  profileBins: number = RESONANCE_PROFILE_BINS,
  maxPeaks: number = MAX_FORMANT_PEAKS
): OfAtom<ResonanceFrame> {
  const source = atom.formantEnvelope.length ? atom.formantEnvelope : atom.relativeSpectralEnvelope;
  const resonanceProfile = normalizeL1(resampleLinear(source, profileBins));
  const peaks = detectFormantPeaks(resonanceProfile, maxPeaks);
  const packed = packFormantPeaks(peaks, maxPeaks, profileBins);
  return {
    atomId: atom.id,
    anchorId: atom.anchorId,
    register: atom.register,
    phase: atom.phase,
    regime: atom.regime,
    resonanceStrength: computeResonanceStrength(resonanceProfile, peaks),
    bodyCentroid: computeEnergyCentroid(resonanceProfile),
    resonanceSharpness: computeResonanceSharpness(peaks),
    resonanceProfile,
    peakCenters: packed.centers,
    peakWeights: packed.weights,
    peakWidths: packed.widths,
  };
}

export function analyzeResonanceFrames(
  measurements: AtomMeasurements,
  profileBins: number = RESONANCE_PROFILE_BINS,
  maxPeaks: number = MAX_FORMANT_PEAKS
): OfAtom<ResonanceFrame>[] {
  return measurements.atoms.map((atom) => analyzeResonanceAtom(atom, profileBins, maxPeaks));
}

export function summarizeResonanceFrames(
  frames: readonly ResonanceFrame[],
  cells: readonly { meanResonanceStrength: number; meanResonanceSharpness: number }[] = []
): ResonanceFrameSummary {
  if (!frames.length && !cells.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanResonanceStrength: 0,
      strongResonanceRatio: 0,
      meanResonanceSharpness: 0,
    };
  }
  const items = cells.length
    ? cells.map((c) => ({
        strength: c.meanResonanceStrength,
        sharpness: c.meanResonanceSharpness,
      }))
    : frames.map((f) => ({
        strength: f.resonanceStrength,
        sharpness: f.resonanceSharpness,
      }));
  const count = items.length;
  return {
    frameCount: frames.length,
    cellCount: cells.length,
    meanResonanceStrength: items.reduce((acc, row) => acc + row.strength, 0) / count,
    strongResonanceRatio: items.filter((row) => row.strength > 0.48).length / count,
    meanResonanceSharpness: items.reduce((acc, row) => acc + row.sharpness, 0) / count,
  };
}

/* ---- Axis 3: Residual Noise Flatness & Color ---- */

/** Spectral flatness (geometric mean / arithmetic mean) of residual noise bands. */
export function computeSpectralFlatness(bands: ArrayLike<number>): number {
  if (!bands.length) return 0;
  let logSum = 0;
  let arithSum = 0;
  for (let i = 0; i < bands.length; i += 1) {
    const val = Math.max(1e-8, bands[i] ?? 0);
    logSum += Math.log(val);
    arithSum += val;
  }
  const geoMean = Math.exp(logSum / bands.length);
  const arithMean = arithSum / bands.length;
  return arithMean <= 1e-9 ? 0 : clampUnitFinite(geoMean / arithMean);
}

export function computeResidualStrength(bands: ArrayLike<number>, flatness: number): number {
  if (!bands.length) return 0;
  const median = computeMedian(bands);
  let activeCount = 0;
  for (let i = 0; i < bands.length; i += 1) {
    if ((bands[i] ?? 0) > median * 1.12) activeCount += 1;
  }
  const activeRatio = activeCount / bands.length;
  return clampUnitFinite(flatness * 0.62 + activeRatio * 0.38);
}

export function analyzeResidualAtom(atom: MeasuredAtom): OfAtom<ResidualFrame> {
  const residualProfile = normalizeL1(atom.residualBands);
  const residualFlatness = computeSpectralFlatness(residualProfile);
  return {
    atomId: atom.id,
    anchorId: atom.anchorId,
    register: atom.register,
    phase: atom.phase,
    regime: atom.regime,
    residualStrength: computeResidualStrength(residualProfile, residualFlatness),
    noiseColorCentroid: computeEnergyCentroid(residualProfile),
    residualFlatness,
    residualProfile,
  };
}

export function analyzeResidualFrames(measurements: AtomMeasurements): OfAtom<ResidualFrame>[] {
  return measurements.atoms.map(analyzeResidualAtom);
}

export function summarizeResidualFrames(
  frames: readonly ResidualFrame[],
  cells: readonly {
    meanResidualStrength: number;
    meanResidualFlatness: number;
    meanNoiseColorCentroid: number;
  }[] = []
): ResidualFrameSummary {
  if (!frames.length && !cells.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanResidualStrength: 0,
      strongResidualRatio: 0,
      meanResidualFlatness: 0,
      meanNoiseColorCentroid: 0,
    };
  }
  const items = cells.length
    ? cells.map((c) => ({
        strength: c.meanResidualStrength,
        flatness: c.meanResidualFlatness,
        centroid: c.meanNoiseColorCentroid,
      }))
    : frames.map((f) => ({
        strength: f.residualStrength,
        flatness: f.residualFlatness,
        centroid: f.noiseColorCentroid,
      }));
  const count = items.length;
  return {
    frameCount: frames.length,
    cellCount: cells.length,
    meanResidualStrength: items.reduce((acc, row) => acc + row.strength, 0) / count,
    strongResidualRatio: items.filter((row) => row.strength > 0.48).length / count,
    meanResidualFlatness: items.reduce((acc, row) => acc + row.flatness, 0) / count,
    meanNoiseColorCentroid: items.reduce((acc, row) => acc + row.centroid, 0) / count,
  };
}

/* ---- Axis 4: Transient Onset Sharpness & Decay Tightness ---- */

export function resolvePhaseTransientWeight(phase: DonorPhase): number {
  switch (phase) {
    case 'attack':
      return 1;
    case 'sustain':
      return 0.56;
    case 'release':
    default:
      return 0.28;
  }
}

export function buildTransientProfile(atom: MeasuredAtom): Float32Array {
  const transient = atom.modulationProfile[0] ?? atom.transientValue ?? 0;
  const spread = atom.modulationProfile[1] ?? 0;
  const energy = atom.modulationProfile[2] ?? atom.quality ?? 0;
  const stability = atom.modulationProfile[3] ?? 0;
  return normalizeL1(
    new Float32Array([
      Math.max(0, transient),
      Math.max(0, 1 - stability),
      Math.max(0, spread),
      Math.max(0, energy),
    ])
  );
}

export function computeTransientStrength(atom: MeasuredAtom, profile: Float32Array): number {
  const transient = atom.modulationProfile[0] ?? atom.transientValue ?? 0;
  const instability = profile[1] ?? 0;
  const energy = profile[3] ?? 0;
  return clampUnitFinite(
    transient * 0.54 + resolvePhaseTransientWeight(atom.phase) * 0.24 + instability * 0.12 + energy * 0.1
  );
}

export function computeOnsetSharpness(atom: MeasuredAtom, profile: Float32Array): number {
  const transient = atom.modulationProfile[0] ?? atom.transientValue ?? 0;
  const instability = profile[1] ?? 0;
  const phaseWeight = atom.phase === 'attack' ? 1 : atom.phase === 'sustain' ? 0.55 : 0.25;
  return clampUnitFinite(transient * 0.58 + instability * 0.24 + phaseWeight * 0.18);
}

export function computeOnsetSpread(atom: MeasuredAtom, profile: Float32Array): number {
  const spread = profile[2] ?? 0;
  const transient = atom.modulationProfile[0] ?? atom.transientValue ?? 0;
  return clampUnitFinite(spread * (0.7 + transient * 0.3));
}

export function computeDecayTightness(atom: MeasuredAtom, profile: Float32Array): number {
  const energy = profile[3] ?? 0;
  const instability = profile[1] ?? 0;
  const phaseWeight = atom.phase === 'release' ? 0.42 : atom.phase === 'sustain' ? 0.68 : 0.84;
  return clampUnitFinite(phaseWeight * (0.48 + energy * 0.34 + instability * 0.18));
}

export function analyzeTransientAtom(atom: MeasuredAtom): OfAtom<TransientFrame> {
  const transientProfile = buildTransientProfile(atom);
  return {
    atomId: atom.id,
    anchorId: atom.anchorId,
    register: atom.register,
    phase: atom.phase,
    regime: atom.regime,
    transientStrength: computeTransientStrength(atom, transientProfile),
    onsetSharpness: computeOnsetSharpness(atom, transientProfile),
    onsetSpread: computeOnsetSpread(atom, transientProfile),
    decayTightness: computeDecayTightness(atom, transientProfile),
    transientProfile,
  };
}

export function analyzeTransientFrames(measurements: AtomMeasurements): OfAtom<TransientFrame>[] {
  return measurements.atoms.map(analyzeTransientAtom);
}

export function summarizeTransientFrames(
  frames: readonly TransientFrame[],
  cells: readonly {
    meanTransientStrength: number;
    meanOnsetSharpness: number;
    meanOnsetSpread: number;
    meanDecayTightness: number;
  }[] = []
): TransientFrameSummary {
  if (!frames.length && !cells.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanTransientStrength: 0,
      strongTransientRatio: 0,
      meanOnsetSharpness: 0,
      meanOnsetSpread: 0,
      meanDecayTightness: 0,
    };
  }
  const items = cells.length
    ? cells.map((c) => ({
        strength: c.meanTransientStrength,
        onsetSharpness: c.meanOnsetSharpness,
        onsetSpread: c.meanOnsetSpread,
        decayTightness: c.meanDecayTightness,
      }))
    : frames.map((f) => ({
        strength: f.transientStrength,
        onsetSharpness: f.onsetSharpness,
        onsetSpread: f.onsetSpread,
        decayTightness: f.decayTightness,
      }));
  const count = items.length;
  return {
    frameCount: frames.length,
    cellCount: cells.length,
    meanTransientStrength: items.reduce((acc, row) => acc + row.strength, 0) / count,
    strongTransientRatio: items.filter((row) => row.strength > 0.48).length / count,
    meanOnsetSharpness: items.reduce((acc, row) => acc + row.onsetSharpness, 0) / count,
    meanOnsetSpread: items.reduce((acc, row) => acc + row.onsetSpread, 0) / count,
    meanDecayTightness: items.reduce((acc, row) => acc + row.decayTightness, 0) / count,
  };
}

/* ---- Axis 5: Donor Leakage Risk Audit ---- */

export function indexFramesByAtomId<Frame extends { atomId: string }>(
  frames: readonly Frame[] | undefined
): Map<string, Frame> {
  const byId = new Map<string, Frame>();
  for (const frame of frames ?? []) byId.set(frame.atomId, frame);
  return byId;
}

export function computePitchLeakRisk(
  ordered: OrderedFrame | undefined,
  resonance: ResonanceFrame | undefined
): number {
  const ordPart = ordered ? ordered.orderedness * (0.68 + (1 - ordered.inharmonicSpread) * 0.32) : 0;
  const resPart = resonance
    ? resonance.resonanceStrength * (0.3 + resonance.resonanceSharpness * 0.35)
    : 0;
  return clampUnitFinite(ordPart * 0.74 + resPart * 0.26);
}

export function computeProsodicLeakRisk(
  transient: TransientFrame | undefined,
  ordered: OrderedFrame | undefined,
  residual: ResidualFrame | undefined
): number {
  const transPart = transient
    ? transient.transientStrength *
      (0.36 + transient.onsetSharpness * 0.34 + (1 - transient.onsetSpread) * 0.3)
    : 0;
  const ordPart = ordered ? ordered.orderedness * 0.32 : 0;
  const noiseRelief = residual ? residual.residualFlatness * 0.18 : 0;
  return clampUnitFinite(transPart * 0.62 + ordPart * 0.38 - noiseRelief * 0.22);
}

export function computeResonanceLeakRisk(resonance: ResonanceFrame | undefined): number {
  return resonance
    ? clampUnitFinite(resonance.resonanceStrength * (0.45 + resonance.resonanceSharpness * 0.55))
    : 0;
}

export function computeArticulationLeakRisk(
  transient: TransientFrame | undefined,
  residual: ResidualFrame | undefined
): number {
  const transPart = transient
    ? transient.transientStrength *
      (0.42 + transient.onsetSharpness * 0.28 + transient.decayTightness * 0.3)
    : 0;
  const resPart = residual
    ? residual.residualStrength * (0.18 + (1 - residual.residualFlatness) * 0.24)
    : 0;
  return clampUnitFinite(transPart * 0.78 + resPart * 0.22);
}

export function computeOverallLeakRisk(
  pitchLeak: number,
  prosodicLeak: number,
  resonanceLeak: number,
  articulationLeak: number
): number {
  return clampUnitFinite(
    pitchLeak * 0.34 + prosodicLeak * 0.3 + resonanceLeak * 0.18 + articulationLeak * 0.18
  );
}

export function computeRecommendedSuppression(
  pitchLeak: number,
  prosodicLeak: number,
  overallLeak: number
): number {
  return clampUnitFinite(overallLeak * 0.55 + prosodicLeak * 0.3 + pitchLeak * 0.15);
}

export function auditDonorLeakFrames(measurements: AtomMeasurements): OfAtom<LeakAuditFrame>[] {
  const orderedMap = indexFramesByAtomId(measurements.orderedFrames);
  const resonanceMap = indexFramesByAtomId(measurements.resonanceFrames);
  const residualMap = indexFramesByAtomId(measurements.residualFrames);
  const transientMap = indexFramesByAtomId(measurements.transientFrames);
  return measurements.atoms.map((atom) => {
    const ordered = orderedMap.get(atom.id);
    const resonance = resonanceMap.get(atom.id);
    const residual = residualMap.get(atom.id);
    const transient = transientMap.get(atom.id);
    const pitchLeakRisk = computePitchLeakRisk(ordered, resonance);
    const prosodicLeakRisk = computeProsodicLeakRisk(transient, ordered, residual);
    const resonanceLeakRisk = computeResonanceLeakRisk(resonance);
    const articulationLeakRisk = computeArticulationLeakRisk(transient, residual);
    const overallLeakRisk = computeOverallLeakRisk(
      pitchLeakRisk,
      prosodicLeakRisk,
      resonanceLeakRisk,
      articulationLeakRisk
    );
    const recommendedSuppression = computeRecommendedSuppression(
      pitchLeakRisk,
      prosodicLeakRisk,
      overallLeakRisk
    );
    return {
      atomId: atom.id,
      anchorId: atom.anchorId,
      register: atom.register,
      phase: atom.phase,
      regime: atom.regime,
      pitchLeakRisk,
      prosodicLeakRisk,
      resonanceLeakRisk,
      articulationLeakRisk,
      overallLeakRisk,
      recommendedSuppression,
    };
  });
}

export function summarizeLeakAuditFrames(
  frames: readonly LeakAuditFrame[]
): LeakAuditFrameSummary {
  if (!frames.length) {
    return {
      frameCount: 0,
      cellCount: 0,
      meanPitchLeakRisk: 0,
      meanProsodicLeakRisk: 0,
      meanOverallLeakRisk: 0,
      highLeakRatio: 0,
      meanRecommendedSuppression: 0,
    };
  }
  const count = frames.length;
  return {
    frameCount: count,
    cellCount: 0,
    meanPitchLeakRisk: frames.reduce((acc, row) => acc + row.pitchLeakRisk, 0) / count,
    meanProsodicLeakRisk: frames.reduce((acc, row) => acc + row.prosodicLeakRisk, 0) / count,
    meanOverallLeakRisk: frames.reduce((acc, row) => acc + row.overallLeakRisk, 0) / count,
    highLeakRatio: frames.filter((row) => row.overallLeakRisk > 0.58).length / count,
    meanRecommendedSuppression:
      frames.reduce((acc, row) => acc + row.recommendedSuppression, 0) / count,
  };
}

/* ============================================================================
 * 4. Donor Timbre Tensor Assembly & Summary Aggregators (`AWe`, `xWe`, `MWe`)
 * ========================================================================== */

export interface DonorTimbreTensorConfig {
  envelopeRadiusBins: number;
  formantSmoothingRadius: number;
  residualBandCount: number;
  minAtomQuality: number;
}

export const DEFAULT_TIMBRE_TENSOR_CONFIG: Readonly<DonorTimbreTensorConfig> = Object.freeze({
  envelopeRadiusBins: 18,
  formantSmoothingRadius: 2,
  residualBandCount: 12,
  minAtomQuality: 0.08,
});

export interface DonorTimbreTensorResult {
  atoms: MeasuredAtom[];
  registerBoundariesHz: [number, number];
  sourceFrameCount: number;
  orderedFrames: OrderedAtomFrame[];
  orderedSummary: OrderedFrameSummary;
  resonanceFrames: OfAtom<ResonanceFrame>[];
  resonanceSummary: ResonanceFrameSummary;
  residualFrames: OfAtom<ResidualFrame>[];
  residualSummary: ResidualFrameSummary;
  transientFrames: OfAtom<TransientFrame>[];
  transientSummary: TransientFrameSummary;
  leakAuditFrames: OfAtom<LeakAuditFrame>[];
  leakAuditSummary: LeakAuditFrameSummary;
}

/** Extracts `bandCount` coarse spectral residual bands excluding `centerBin ± excludeRadius`. */
export function extractResidualBands(
  column: Float32Array,
  centerBin: number,
  excludeRadius: number,
  bandCount: number
): Float32Array {
  const bands = new Float32Array(bandCount);
  const step = Math.max(1, Math.floor(column.length / bandCount));
  for (let b = 0; b < bandCount; b += 1) {
    const start = b * step;
    const end = b === bandCount - 1 ? column.length : Math.min(column.length, start + step);
    let sum = 0;
    let count = 0;
    for (let i = start; i < end; i += 1) {
      if (Math.abs(i - centerBin) <= excludeRadius) continue;
      sum += column[i] ?? 0;
      count += 1;
    }
    bands[b] = count > 0 ? sum / count : 0;
  }
  return normalizePeakInPlace(bands);
}

/** Slices a peak-centered relative spectral window of radius `radius` bins (`2*radius + 1` samples). */
export function sliceRelativeSpectralWindow(
  column: Float32Array,
  centerBin: number,
  radius: number
): Float32Array {
  const len = radius * 2 + 1;
  const out = new Float32Array(len);
  for (let i = 0; i < len; i += 1) {
    const idx = clampRange(centerBin + (i - radius), 0, column.length - 1);
    out[i] = column[idx] ?? 0;
  }
  return normalizePeakInPlace(out);
}

/** Computes composite atom quality `[0..1]` from energy, residual floor, transient, and envelope. */
export function computeAtomQuality(
  energy: number,
  residualBands: Float32Array,
  transientValue: number,
  relativeEnvelope: Float32Array
): number {
  const residualMean = residualBands.length ? sumVector(residualBands) / residualBands.length : 0;
  const envelopeMean = relativeEnvelope.length
    ? sumVector(relativeEnvelope) / relativeEnvelope.length
    : 0;
  return clampRange(
    energy * 0.5 + transientValue * 0.18 + envelopeMean * 0.18 + (1 - residualMean) * 0.14,
    0,
    1
  );
}

/** Builds the complete Donor Timbre Tensor and runs all 5 descriptor & leak-audit passes (`AWe`). */
export function buildDonorTimbreTensor(
  analysisCache: DonorAnalysisCacheLike,
  anchors: readonly DonorAnchor[],
  config: Partial<DonorTimbreTensorConfig> = DEFAULT_TIMBRE_TENSOR_CONFIG
): DonorTimbreTensorResult {
  const cfg: DonorTimbreTensorConfig = { ...DEFAULT_TIMBRE_TENSOR_CONFIG, ...config };
  const { width, height, data, transientEnvelope } = analysisCache;
  const atoms: MeasuredAtom[] = [];

  for (const anchor of anchors) {
    const col = extractSpectralColumn(data, width, height, anchor.frameIndex);
    const relativeSpectralEnvelope = sliceRelativeSpectralWindow(
      col,
      anchor.centerBin,
      cfg.envelopeRadiusBins
    );
    const formantEnvelope = smoothTriangular1D(relativeSpectralEnvelope, cfg.formantSmoothingRadius);
    normalizePeakInPlace(formantEnvelope);
    const residualBands = extractResidualBands(
      col,
      anchor.centerBin,
      Math.max(2, Math.floor(anchor.bandwidthBins * 0.5)),
      cfg.residualBandCount
    );
    const transientValue = transientEnvelope[anchor.frameIndex] ?? 0;
    const prevTransient = transientEnvelope[Math.max(0, anchor.frameIndex - 1)] ?? transientValue;
    const nextTransient =
      transientEnvelope[Math.min(transientEnvelope.length - 1, anchor.frameIndex + 1)] ??
      transientValue;
    const modulationProfile = new Float32Array([
      transientValue,
      Math.min(1, anchor.bandwidthBins / 24),
      anchor.energy,
      Math.max(0, 1 - Math.abs(prevTransient - nextTransient)),
    ]);
    const quality = computeAtomQuality(
      anchor.energy,
      residualBands,
      transientValue,
      relativeSpectralEnvelope
    );
    if (quality < cfg.minAtomQuality) continue;
    atoms.push({
      id: `timbre-atom-${anchor.id}`,
      anchorId: anchor.id,
      frameIndex: anchor.frameIndex,
      centerHz: anchor.centerHz,
      transientValue,
      register: anchor.register,
      phase: anchor.phase,
      regime: anchor.regime,
      relativeSpectralEnvelope,
      residualBands,
      formantEnvelope,
      modulationProfile,
      quality,
    });
  }

  const base: AtomMeasurements & { registerBoundariesHz: [number, number]; sourceFrameCount: number } = {
    atoms,
    registerBoundariesHz: [220, 1760],
    sourceFrameCount: width,
  };
  const orderedFrames = analyzeOrderedFrames(base);
  const orderedSummary = summarizeOrderedFrames(orderedFrames, []);
  const resonanceFrames = analyzeResonanceFrames(base);
  const resonanceSummary = summarizeResonanceFrames(resonanceFrames, []);
  const residualFrames = analyzeResidualFrames(base);
  const residualSummary = summarizeResidualFrames(residualFrames, []);
  const transientFrames = analyzeTransientFrames(base);
  const transientSummary = summarizeTransientFrames(transientFrames, []);
  const leakAuditFrames = auditDonorLeakFrames({
    ...base,
    orderedFrames,
    resonanceFrames,
    residualFrames,
    transientFrames,
  });
  const leakAuditSummary = summarizeLeakAuditFrames(leakAuditFrames);

  return {
    ...base,
    orderedFrames,
    orderedSummary,
    resonanceFrames,
    resonanceSummary,
    residualFrames,
    residualSummary,
    transientFrames,
    transientSummary,
    leakAuditFrames,
    leakAuditSummary,
  };
}

/** Aggregates high-level donor analysis metrics across anchors and tensor summaries (`xWe`). */
export function summarizeDonorAnalysis(
  anchors: readonly DonorAnchor[],
  tensor: DonorTimbreTensorResult
) {
  const anchorCount = anchors.length;
  const atomCount = tensor.atoms.length;
  const framePolyphony = new Map<number, number>();
  const registerCounts: Record<DonorRegister, number> = { low: 0, mid: 0, high: 0 };
  const phaseCounts: Record<DonorPhase, number> = { attack: 0, sustain: 0, release: 0 };
  const regimeCounts: Record<AnchorRegime, number> = {
    tonal: 0,
    cluster: 0,
    noise: 0,
    transient: 0,
  };
  let strongestAnchorHz: number | null = null;
  let maxEnergy = -1;

  for (const anchor of anchors) {
    framePolyphony.set(anchor.frameIndex, (framePolyphony.get(anchor.frameIndex) ?? 0) + 1);
    registerCounts[anchor.register] += 1;
    phaseCounts[anchor.phase] += 1;
    regimeCounts[anchor.regime] += 1;
    if (anchor.energy > maxEnergy) {
      maxEnergy = anchor.energy;
      strongestAnchorHz = anchor.centerHz;
    }
  }

  const peakPolyphony = framePolyphony.size > 0 ? Math.max(...framePolyphony.values()) : 0;
  const meanQuality =
    atomCount > 0 ? tensor.atoms.reduce((acc, atom) => acc + atom.quality, 0) / atomCount : 0;

  return {
    anchorCount,
    atomCount,
    peakPolyphony,
    meanQuality,
    strongestAnchorHz,
    meanOrderedness: tensor.orderedSummary?.meanOrderedness ?? 0,
    strongOrderedRatio: tensor.orderedSummary?.strongOrderedRatio ?? 0,
    meanOrderedInharmonicSpread: tensor.orderedSummary?.meanInharmonicSpread ?? 0,
    meanResonanceStrength: tensor.resonanceSummary?.meanResonanceStrength ?? 0,
    strongResonanceRatio: tensor.resonanceSummary?.strongResonanceRatio ?? 0,
    meanResonanceSharpness: tensor.resonanceSummary?.meanResonanceSharpness ?? 0,
    meanResidualStrength: tensor.residualSummary?.meanResidualStrength ?? 0,
    strongResidualRatio: tensor.residualSummary?.strongResidualRatio ?? 0,
    meanResidualFlatness: tensor.residualSummary?.meanResidualFlatness ?? 0,
    meanNoiseColorCentroid: tensor.residualSummary?.meanNoiseColorCentroid ?? 0,
    meanTransientStrength: tensor.transientSummary?.meanTransientStrength ?? 0,
    strongTransientRatio: tensor.transientSummary?.strongTransientRatio ?? 0,
    meanOnsetSharpness: tensor.transientSummary?.meanOnsetSharpness ?? 0,
    meanOnsetSpread: tensor.transientSummary?.meanOnsetSpread ?? 0,
    meanDecayTightness: tensor.transientSummary?.meanDecayTightness ?? 0,
    meanLeakAuditRisk: tensor.leakAuditSummary?.meanOverallLeakRisk ?? 0,
    highLeakAuditRatio: tensor.leakAuditSummary?.highLeakRatio ?? 0,
    meanRecommendedSuppression: tensor.leakAuditSummary?.meanRecommendedSuppression ?? 0,
    registerCounts,
    phaseCounts,
    regimeCounts,
  };
}

/** Aggregates summary statistics across all cells in a `DonorTimbreAtlas` (`MWe`). */
export function summarizeDonorTimbreAtlas(atlas: DonorTimbreAtlas) {
  const cellCount = atlas.cells.length;
  const registerCounts: Record<DonorRegister, number> = { low: 0, mid: 0, high: 0 };
  const phaseCounts: Record<DonorPhase, number> = { attack: 0, sustain: 0, release: 0 };
  const regimeCounts: Record<AnchorRegime, number> = {
    tonal: 0,
    cluster: 0,
    noise: 0,
    transient: 0,
  };

  let meanStability = 0;
  let meanPitchLeakRisk = 0;
  let meanSequenceRecoverability = 0;
  let meanProsodicTrace = 0;
  let meanCellEntanglement = 0;
  let strongestCellQuality = 0;
  let meanOrderedness = 0;
  let strongOrderedRatio = 0;
  let meanOrderedInharmonicSpread = 0;
  let meanResonanceStrength = 0;
  let strongResonanceRatio = 0;
  let meanResonanceSharpness = 0;
  let meanResidualStrength = 0;
  let strongResidualRatio = 0;
  let meanResidualFlatness = 0;
  let meanNoiseColorCentroid = 0;
  let meanLeakAuditRisk = 0;
  let highLeakAuditRatio = 0;
  let meanRecommendedSuppression = 0;
  let meanTransientStrength = 0;
  let strongTransientRatio = 0;
  let meanOnsetSharpness = 0;
  let meanOnsetSpread = 0;
  let meanDecayTightness = 0;

  for (const cell of atlas.cells) {
    registerCounts[cell.register] += 1;
    phaseCounts[cell.phase] += 1;
    regimeCounts[cell.regime] += 1;
    meanStability += cell.stability;
    meanPitchLeakRisk += cell.pitchLeakRisk;
    meanSequenceRecoverability += cell.sequenceRecoverability;
    meanProsodicTrace += cell.prosodicTrace;
    meanCellEntanglement += cell.cellEntanglement;
    strongestCellQuality = Math.max(strongestCellQuality, cell.quality);
    meanOrderedness += cell.orderedModel?.meanOrderedness ?? 0;
    meanOrderedInharmonicSpread += cell.orderedModel?.meanInharmonicSpread ?? 0;
    strongOrderedRatio += (cell.orderedModel?.meanOrderedness ?? 0) > 0.55 ? 1 : 0;
    meanResonanceStrength += cell.resonanceModel?.meanResonanceStrength ?? 0;
    meanResonanceSharpness += cell.resonanceModel?.meanResonanceSharpness ?? 0;
    strongResonanceRatio += (cell.resonanceModel?.meanResonanceStrength ?? 0) > 0.48 ? 1 : 0;
    meanResidualStrength += cell.residualModel?.meanResidualStrength ?? 0;
    meanResidualFlatness += cell.residualModel?.meanResidualFlatness ?? 0;
    meanNoiseColorCentroid += cell.residualModel?.meanNoiseColorCentroid ?? 0;
    strongResidualRatio += (cell.residualModel?.meanResidualStrength ?? 0) > 0.48 ? 1 : 0;
    meanLeakAuditRisk += cell.leakAuditModel?.meanOverallLeakRisk ?? 0;
    highLeakAuditRatio += (cell.leakAuditModel?.meanOverallLeakRisk ?? 0) > 0.58 ? 1 : 0;
    meanRecommendedSuppression += cell.leakAuditModel?.meanRecommendedSuppression ?? 0;
    meanTransientStrength += cell.transientModel?.meanTransientStrength ?? 0;
    meanOnsetSharpness += cell.transientModel?.meanOnsetSharpness ?? 0;
    meanOnsetSpread += cell.transientModel?.meanOnsetSpread ?? 0;
    meanDecayTightness += cell.transientModel?.meanDecayTightness ?? 0;
    strongTransientRatio += (cell.transientModel?.meanTransientStrength ?? 0) > 0.48 ? 1 : 0;
  }

  if (cellCount > 0) {
    meanStability /= cellCount;
    meanPitchLeakRisk /= cellCount;
    meanSequenceRecoverability /= cellCount;
    meanProsodicTrace /= cellCount;
    meanCellEntanglement /= cellCount;
    meanOrderedness /= cellCount;
    meanOrderedInharmonicSpread /= cellCount;
    strongOrderedRatio /= cellCount;
    meanResonanceStrength /= cellCount;
    meanResonanceSharpness /= cellCount;
    strongResonanceRatio /= cellCount;
    meanResidualStrength /= cellCount;
    meanResidualFlatness /= cellCount;
    meanNoiseColorCentroid /= cellCount;
    strongResidualRatio /= cellCount;
    meanLeakAuditRisk /= cellCount;
    highLeakAuditRatio /= cellCount;
    meanRecommendedSuppression /= cellCount;
    meanTransientStrength /= cellCount;
    meanOnsetSharpness /= cellCount;
    meanOnsetSpread /= cellCount;
    meanDecayTightness /= cellCount;
    strongTransientRatio /= cellCount;
  }

  return {
    cellCount,
    meanStability,
    meanPitchLeakRisk,
    meanSequenceRecoverability,
    meanProsodicTrace,
    meanCellEntanglement,
    strongestCellQuality,
    meanOrderedness,
    strongOrderedRatio,
    meanOrderedInharmonicSpread,
    meanResonanceStrength,
    strongResonanceRatio,
    meanResonanceSharpness,
    meanResidualStrength,
    strongResidualRatio,
    meanResidualFlatness,
    meanNoiseColorCentroid,
    meanTransientStrength,
    strongTransientRatio,
    meanOnsetSharpness,
    meanOnsetSpread,
    meanDecayTightness,
    meanLeakAuditRisk,
    highLeakAuditRatio,
    meanRecommendedSuppression,
    registerCounts,
    phaseCounts,
    regimeCounts,
  };
}

/* ============================================================================
 * 5. Carrier/Donor V2 Signature, Validation & Material Export Builders
 * ========================================================================== */

export interface DonorSourceSignatureInput {
  source?: {
    fileName: string;
    importStartSec: number;
    importDurationSec: number;
    sampleRate: number;
  } | null;
  bars: number;
  bpm: number;
  fallback?: string;
}

/** Builds a deterministic source signature string (`b$`). */
export function buildCarrierDonorV2Signature(input: DonorSourceSignatureInput): string {
  return input.source
    ? [
        input.source.fileName,
        input.source.importStartSec,
        input.source.importDurationSec,
        input.source.sampleRate,
        input.bars,
        Math.round(input.bpm),
      ].join(':')
    : (input.fallback ?? 'carrier-donor-v2-front');
}

export interface CarrierDonorV2RenderStateInput {
  freshness: {
    renderEligibility: {
      canPreviewV2: boolean;
      reason: string;
    };
  };
  skeleton: unknown;
  donorAtlas: unknown;
  bindingPreview: readonly unknown[];
  materialField: unknown;
  materialAllocationPreview: unknown;
  transferProfile: unknown;
  donorUseMode: string;
}

/** Validates required artifacts before rendering or exporting a Carrier/Donor V2 composite (`wWe`). */
export function validateCarrierDonorV2RenderState<T extends CarrierDonorV2RenderStateInput>(
  state: T
) {
  if (!state.freshness.renderEligibility.canPreviewV2) {
    throw new Error(state.freshness.renderEligibility.reason);
  }
  if (
    !state.skeleton ||
    !state.donorAtlas ||
    (state.donorUseMode !== 'timbre_projection' && !state.bindingPreview.length)
  ) {
    throw new Error('V2 requires a carrier skeleton, donor atlas and binding.');
  }
  if (
    state.donorUseMode === 'raw_texture_overlay' &&
    (!state.materialField || !state.materialAllocationPreview)
  ) {
    throw new Error('Raw Texture V2 requires a material field and material allocation.');
  }
  return {
    skeleton: state.skeleton as NonNullable<T["skeleton"]>,
    donorAtlas: state.donorAtlas as NonNullable<T["donorAtlas"]>,
    bindingPreview: state.bindingPreview as T["bindingPreview"],
    materialField: state.materialField as T["materialField"],
    materialAllocationPreview: state.materialAllocationPreview as T["materialAllocationPreview"],
    transferProfile: state.transferProfile as T["transferProfile"],
    donorUseMode: state.donorUseMode,
  };
}

/** Builds the canonical Material Track package metadata for a Carrier/Donor V2 export (`PWe`). */
export function buildCarrierDonorV2MaterialMeta(args: {
  loopMetadata: {
    bpm: number;
    bars: number;
    durationSec: number;
    donorUseMode: string;
  };
  bufferLength: number;
  sampleRate: number;
  guideSegments: number;
  guideMarkers: number[];
  materialName?: string | null;
  reportSummaryLine: string;
  stableId: string;
  syntheticRootFollow: boolean;
  sanitizedGranularProfile: unknown;
  spectralGranularBridge?: string;
}) {
  const meta = args.loopMetadata;
  const baseName = args.materialName?.trim() || 'SpectralForge V2';
  const durationSec = args.bufferLength / Math.max(1, args.sampleRate);
  const modeSuffix =
    meta.donorUseMode === 'timbre_projection'
      ? ' · Donor Projection'
      : meta.donorUseMode === 'synthetic_pigment'
        ? ' · V2 Synthetic'
        : ' · V2 Raw Granular';

  return {
    name: baseName + modeSuffix,
    role: 'loop' as const,
    bpm: meta.bpm,
    bars: meta.bars,
    guideSegments: args.guideSegments,
    guideMarkers: args.guideMarkers,
    loopStartSec: 0,
    loopEndSec: meta.durationSec,
    rootHz: null,
    sourceVersion: 'xensonar-spectralforge-v2-4.103',
    renderMode: 'carrier-donor-v2:' + meta.donorUseMode,
    durationSec,
    intendedLoopDurationSec: meta.durationSec,
    workspaceOrigin: 'spectralforge-v2',
    transitionGuard:
      'V2 timing contract: bars and BPM from the upper SpectralForge timeline are retained in the Material Track package.',
    balanceCarrier:
      meta.donorUseMode === 'timbre_projection'
        ? 'The figure determines shape and timing; extracted donor material is synthesized per voice.'
        : meta.donorUseMode === 'synthetic_pigment'
          ? 'CarrierPresence supplies time and frequency; donor acts as synthetic pigment.'
          : 'CarrierPresence supplies time and frequency; donor additionally adds raw granular texture.',
    routeSummary:
      meta.donorUseMode === 'timbre_projection'
        ? 'Donor body from the same synthesis as the listening preview.'
        : 'SpectralForge V2 was rendered from Carrier Skeleton, Donor Atlas, Binding, and Material Allocation into a Material Track loop.',
    stabilizeBy: args.reportSummaryLine,
    stableId: args.stableId,
    rootFollowPreferred: args.syntheticRootFollow,
    rootFollowGranularProfile: args.sanitizedGranularProfile,
    spectralGranularBridge: args.spectralGranularBridge,
  };
}

/** Sanitizes a donor signature or title into a filesystem-safe export filename stem (`az`). */
export function sanitizeDonorExportName(raw: string, fallback: string): string {
  return (
    raw
      .trim()
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-z0-9äöüß _-]+/gi, '-')
      .replace(/\s+/g, ' ') || fallback
  ).trim();
}

/** Canonical keyboard shortcut table for SpectralForge canvas tools (`FWe`). */
export const FORGE_CANVAS_TOOL_SHORTCUTS: Readonly<Record<string, string>> = Object.freeze({
  b: 'brush',
  h: 'hardBrush',
  l: 'line',
  a: 'harmonicBrush',
  n: 'noiseBrush',
  s: 'spray',
  f: 'formant',
  t: 'stamp',
  m: 'morph',
  j: 'smudge',
  d: 'dodgeBurn',
  k: 'blurSharpen',
  y: 'delaySmear',
  r: 'threshold',
  u: 'sourceTrace',
});
