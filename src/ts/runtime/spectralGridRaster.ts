/**
 * TS-MOD-20: Spectral Grid Raster, Feature-Layer Extraction & Procedural Stamp Synthesis
 *
 * BDAR evolutionary recombination of:
 *   - Donor A (origin/reference/ts-400.2):
 *       src/features/l3lab/spectralForge/audio/stampPresets.ts
 *       src/features/l3lab/spectralForge/spectralLayers.ts
 *   - Functional carrier B (main):
 *       src/app/forge/03_spectral_grid_and_archives.js
 *         (`Aa`, `uQ`, `OFe`, `Ik`, `Yo`, `_Fe`, `dQ`, `gE`, `zFe`, `jt`, `dc`, `mQ`,
 *          `FM`, `gR`, `Ba`, `sn`, `pQ`, `$a`, `sr`, `hQ`, `TM`, `zn`, `jFe`, `GFe`)
 *
 * Pure log-frequency spectral raster primitives, bilinear 2D/1D resampling, 10-layer
 * synesthetic spectral feature extraction, procedural stamp painting strokes, and
 * stamp preset taxonomy enrichment.
 *
 * Zero DOM/window globals; compiled to `__XenTs_spectralGridRaster`.
 */

import type { FrequencyHz, NormalizedUnit } from '../core/units';

export const SPECTRAL_GRID_RASTER_VERSION = 'spectral-grid-raster-ts-mod-20' as const;
export const SPECTRAL_MIN_HZ = 20 as FrequencyHz;
export const SPECTRAL_MAX_HZ = 20000 as FrequencyHz;

export type SpectralFeatureLayerId =
  | 'energy'
  | 'transient'
  | 'harmonic'
  | 'noise'
  | 'contour'
  | 'synesthetic'
  | 'lowBand'
  | 'air'
  | 'stereo'
  | 'pulse';

export interface SpectralRasterGrid {
  data: Float32Array;
  grainData: Float32Array;
  width: number;
  height: number;
}

export interface SpectralRasterSourceLike {
  data: ArrayLike<number>;
  width: number;
  height: number;
  transientEnvelope: ArrayLike<number>;
}

export interface SpectralAnalysisSourceLike {
  analysisCache?: SpectralRasterSourceLike | null;
  waveformPreview: ArrayLike<number>;
  stereoWidthPreview: ArrayLike<number>;
}

export interface SpectralFeatureBundle<TSource = SpectralAnalysisSourceLike> {
  source: TSource;
  width: number;
  height: number;
  energy: Float32Array;
  transient: Float32Array;
  harmonic: Float32Array;
  noise: Float32Array;
  contour: Float32Array;
  synesthetic: Float32Array;
  lowBand: Float32Array;
  air: Float32Array;
  stereo: Float32Array;
  pulse: Float32Array;
  flux: Float32Array;
  centroid: Float32Array;
  waveform: Float32Array;
  stereoEnvelope: Float32Array;
}

export type StampPresetCategory =
  | 'melodic'
  | 'harmonic'
  | 'vocal'
  | 'attack'
  | 'texture'
  | 'transform'
  | 'legacy';

export type StampDecayType = 'short' | 'medium' | 'long' | 'bloom' | 'none';

export interface StampPresetSeed {
  category: StampPresetCategory;
  name: string;
  description: string;
  legacy?: boolean;
  [key: string]: unknown;
}

export interface StampPresetMetadata {
  previewColor: string;
  spectralRole: string;
  pitched: boolean;
  percussive: boolean;
  decayType: StampDecayType;
  recommendedRenderModes: string[];
  defaultSize: number;
  defaultIntensity: number;
  tags: string[];
  notes: string;
}

// ============================================================================
// 1. Log-Frequency Mapping, Clamping & Resampling Primitives
// ============================================================================

/** Canonical log-frequency row -> Hz (`EM * (cQ / EM)^(1 - y / height)`). */
export function spectralRowToHz(row: number, height: number): number {
  const norm = 1 - row / height;
  return SPECTRAL_MIN_HZ * Math.pow(SPECTRAL_MAX_HZ / SPECTRAL_MIN_HZ, norm);
}

/** Canonical Hz -> log-frequency row (`(1 - log(hz / EM) / log(cQ / EM)) * height`). */
export function hzToSpectralRow(hz: FrequencyHz | number, height: number): number {
  return (1 - Math.log(hz / SPECTRAL_MIN_HZ) / Math.log(SPECTRAL_MAX_HZ / SPECTRAL_MIN_HZ)) * height;
}

/** Legacy `Aa`: clamps a numeric value into `[lo, hi]` (defaults `[0, 1]`). */
export function clampSpectralUnit(value: number, lo = 0, hi = 1): number {
  return Math.max(lo, Math.min(hi, value));
}

/** Legacy `dc`: clamps a numeric value into `[lo, hi]`. */
export function clampSpectralRange(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

/** Legacy `uQ`: bilinear interpolation on a flat row-major 2D buffer. */
export function sampleBilinear2D(
  data: ArrayLike<number>,
  width: number,
  height: number,
  x: number,
  y: number
): number {
  if (width <= 0 || height <= 0) return 0;
  const cx = clampSpectralUnit(x, 0, width - 1);
  const cy = clampSpectralUnit(y, 0, height - 1);
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const fx = cx - x0;
  const fy = cy - y0;
  const v00 = data[y0 * width + x0] ?? 0;
  const v10 = data[y0 * width + x1] ?? 0;
  const v01 = data[y1 * width + x0] ?? 0;
  const v11 = data[y1 * width + x1] ?? 0;
  return (
    v00 * (1 - fx) * (1 - fy) +
    v10 * fx * (1 - fy) +
    v01 * (1 - fx) * fy +
    v11 * fx * fy
  );
}

/** Legacy `OFe`: bilinearly resamples a 2D spectral grid to `targetWidth x targetHeight`. */
export function resampleGrid2D(
  source: { data: ArrayLike<number>; width: number; height: number },
  targetWidth: number,
  targetHeight: number
): Float32Array {
  const out = new Float32Array(targetWidth * targetHeight);
  for (let y = 0; y < targetHeight; y += 1) {
    const sy = (y / Math.max(1, targetHeight - 1)) * (source.height - 1);
    for (let x = 0; x < targetWidth; x += 1) {
      const sx = (x / Math.max(1, targetWidth - 1)) * (source.width - 1);
      out[y * targetWidth + x] = sampleBilinear2D(source.data, source.width, source.height, sx, sy);
    }
  }
  return out;
}

/** Legacy `Ik`: linearly resamples a 1D envelope curve to `targetLength`. */
export function resampleCurve1D(curve: ArrayLike<number>, targetLength: number): Float32Array {
  const out = new Float32Array(targetLength);
  const srcLen = curve.length;
  if (srcLen <= 0) return out;
  for (let i = 0; i < targetLength; i += 1) {
    const pos = (i / Math.max(1, targetLength - 1)) * Math.max(0, srcLen - 1);
    const i0 = Math.floor(pos);
    const i1 = Math.min(srcLen - 1, i0 + 1);
    const frac = pos - i0;
    const v0 = curve[i0] ?? 0;
    const v1 = curve[i1] ?? 0;
    out[i] = v0 + (v1 - v0) * frac;
  }
  return out;
}

/** Legacy `Yo`: peak-normalizes a Float32Array to `[0, 1]` when peak `> 1e-6`. */
export function normalizeFloat32Buffer(buf: Float32Array): Float32Array {
  let peak = 0;
  for (let i = 0; i < buf.length; i += 1) {
    peak = Math.max(peak, buf[i] ?? 0);
  }
  if (peak <= 1e-6) return buf;
  const out = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i += 1) {
    out[i] = clampSpectralUnit(buf[i]! / peak);
  }
  return out;
}

/** Legacy `_Fe`: 3x3 binomial-weighted blur kernel over a 2D Float32Array. */
export function blurGrid3x3(
  data: Float32Array,
  width: number,
  height: number,
  passes = 1
): Float32Array {
  let cur = data;
  for (let pass = 0; pass < passes; pass += 1) {
    const next = new Float32Array(cur.length);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let sum = 0;
        let wSum = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            const nx = Math.max(0, Math.min(width - 1, x + dx));
            const ny = Math.max(0, Math.min(height - 1, y + dy));
            const w = dx === 0 && dy === 0 ? 4 : Math.abs(dx) + Math.abs(dy) === 2 ? 1 : 2;
            sum += (cur[ny * width + nx] ?? 0) * w;
            wSum += w;
          }
        }
        next[y * width + x] = wSum > 0 ? sum / wSum : 0;
      }
    }
    cur = next;
  }
  return cur;
}

// ============================================================================
// 2. Ten-Layer Synesthetic Spectral Feature Extraction
// ============================================================================

/** Legacy `dQ`: decomposes a source analysisCache into 10 normalized spectral feature layers. */
export function buildSpectralFeatureLayers<TSource extends SpectralAnalysisSourceLike>(
  source: TSource,
  width = 1536,
  height = 384
): SpectralFeatureBundle<TSource> {
  const cache = source.analysisCache;
  if (!cache) throw new Error('Canonical bundle requires source.analysisCache');
  const energyRaw = resampleGrid2D(cache, width, height);
  const transEnv = resampleCurve1D(cache.transientEnvelope, width);
  const waveEnv = resampleCurve1D(source.waveformPreview, width);
  const stereoEnv = resampleCurve1D(source.stereoWidthPreview, width);
  const size = width * height;
  const transient = new Float32Array(size);
  const harmonic = new Float32Array(size);
  const noise = new Float32Array(size);
  const contour = new Float32Array(size);
  const synesthetic = new Float32Array(size);
  const lowBand = new Float32Array(size);
  const air = new Float32Array(size);
  const stereo = new Float32Array(size);
  const pulse = new Float32Array(size);
  const flux = new Float32Array(width);
  const centroid = new Float32Array(width);

  for (let x = 0; x < width; x += 1) {
    let prevBin = 0;
    let colSum = 0;
    let weightedSum = 0;
    const tEnv = transEnv[x] ?? 0;
    const wEnv = waveEnv[x] ?? 0;
    const sEnv = stereoEnv[x] ?? 0;
    for (let y = 0; y < height; y += 1) {
      const idx = y * width + x;
      const cur = energyRaw[idx] ?? 0;
      const left = x > 0 ? (energyRaw[idx - 1] ?? cur) : cur;
      const right = x < width - 1 ? (energyRaw[idx + 1] ?? cur) : cur;
      const up = y > 0 ? (energyRaw[idx - width] ?? cur) : cur;
      const down = y < height - 1 ? (energyRaw[idx + width] ?? cur) : cur;
      const normY = y / Math.max(1, height - 1);
      const lowWeight = 1 - normY;
      const highWeight = normY;
      const midWeight = 1 - Math.abs(normY - 0.5) * 2;
      const horizGrad = Math.abs(cur - left) * 0.72 + Math.abs(right - cur) * 0.72;
      const vertGrad = Math.abs(cur - up) * 0.5 + Math.abs(down - cur) * 0.5;
      const ridge = Math.max(0, cur - (up + down) * 0.5);
      const vertSmooth = 1 - clampSpectralUnit(vertGrad * 1.45);
      const horizSmooth = 1 - clampSpectralUnit(horizGrad * 1.25);

      transient[idx] = clampSpectralUnit(cur * (0.18 + tEnv * 1.24 + wEnv * 0.18) + horizGrad * 0.48);
      harmonic[idx] = clampSpectralUnit(
        cur * (0.28 + lowWeight * 0.22 + vertSmooth * 0.78 + horizSmooth * 0.28) +
          ridge * 0.42 -
          tEnv * 0.08
      );
      noise[idx] = clampSpectralUnit(
        cur * (0.18 + highWeight * 0.18) + horizGrad * 0.74 + vertGrad * 0.52 + tEnv * 0.14
      );
      contour[idx] = clampSpectralUnit(
        Math.pow(clampSpectralUnit(ridge * 1.08 + Math.max(horizGrad, vertGrad) * 1.34, 0, 1), 0.88)
      );
      lowBand[idx] = clampSpectralUnit(cur * (0.16 + lowWeight * 1.08) + wEnv * 0.18 - highWeight * 0.08);
      air[idx] = clampSpectralUnit(cur * (0.1 + highWeight * 1.1) + vertGrad * 0.22 + horizGrad * 0.1);
      stereo[idx] = clampSpectralUnit(
        cur * (0.18 + sEnv * 0.92) * (0.55 + midWeight * 0.25 + highWeight * 0.2)
      );
      pulse[idx] = clampSpectralUnit(
        cur * (0.2 + tEnv * 0.92 + wEnv * 0.28) + horizGrad * 0.18 + lowWeight * wEnv * 0.22
      );
      synesthetic[idx] = clampSpectralUnit(
        cur * 0.28 +
          harmonic[idx]! * 0.16 +
          transient[idx]! * 0.15 +
          contour[idx]! * 0.12 +
          lowBand[idx]! * 0.11 +
          air[idx]! * 0.07 +
          stereo[idx]! * 0.06 +
          pulse[idx]! * 0.08 +
          noise[idx]! * 0.05
      );
      flux[x] = flux[x]! + Math.abs(cur - prevBin);
      prevBin = cur;
      colSum += cur;
      weightedSum += cur * lowWeight;
    }
    centroid[x] = colSum > 1e-6 ? weightedSum / colSum : 0;
    flux[x] = clampSpectralUnit(flux[x]!);
  }

  return {
    source,
    width,
    height,
    energy: normalizeFloat32Buffer(energyRaw),
    transient: normalizeFloat32Buffer(transient),
    harmonic: normalizeFloat32Buffer(harmonic),
    noise: normalizeFloat32Buffer(noise),
    contour: normalizeFloat32Buffer(contour),
    synesthetic: normalizeFloat32Buffer(blurGrid3x3(synesthetic, width, height, 1)),
    lowBand: normalizeFloat32Buffer(lowBand),
    air: normalizeFloat32Buffer(air),
    stereo: normalizeFloat32Buffer(stereo),
    pulse: normalizeFloat32Buffer(pulse),
    flux: normalizeFloat32Buffer(flux),
    centroid: normalizeFloat32Buffer(centroid),
    waveform: normalizeFloat32Buffer(waveEnv),
    stereoEnvelope: normalizeFloat32Buffer(stereoEnv),
  };
}

/** Legacy `gE`: selects one named feature layer buffer from a bundle. */
export function selectSpectralFeatureLayer(
  bundle: SpectralFeatureBundle<unknown>,
  layer: SpectralFeatureLayerId | string
): Float32Array {
  switch (layer) {
    case 'energy':
      return bundle.energy;
    case 'transient':
      return bundle.transient;
    case 'harmonic':
      return bundle.harmonic;
    case 'noise':
      return bundle.noise;
    case 'contour':
      return bundle.contour;
    case 'lowBand':
      return bundle.lowBand;
    case 'air':
      return bundle.air;
    case 'stereo':
      return bundle.stereo;
    case 'pulse':
      return bundle.pulse;
    case 'synesthetic':
    default:
      return bundle.synesthetic;
  }
}

/** Legacy `zFe`: blends a primary and optional secondary spectral feature layer. */
export function blendSpectralFeatureLayers(
  bundle: SpectralFeatureBundle<unknown>,
  primary: SpectralFeatureLayerId | string,
  secondary: SpectralFeatureLayerId | 'none' | string | null | undefined,
  mix: NormalizedUnit | number
): Float32Array {
  const a = selectSpectralFeatureLayer(bundle, primary);
  if (!secondary || secondary === 'none' || mix <= 0) return a;
  const b = selectSpectralFeatureLayer(bundle, secondary);
  const out = new Float32Array(a.length);
  const m = clampSpectralUnit(mix, 0, 1);
  const inv = 1 - m;
  for (let i = 0; i < out.length; i += 1) {
    out[i] = clampSpectralUnit((a[i] ?? 0) * inv + (b[i] ?? 0) * m);
  }
  return out;
}

// ============================================================================
// 3. Procedural Spectral Stamp Raster & Brush Primitives
// ============================================================================

/** Legacy `jt`: allocates an empty spectral raster with uniform initial grain density. */
export function createSpectralRaster(
  width: number,
  height: number,
  initialGrain = 0.5
): SpectralRasterGrid {
  return {
    data: new Float32Array(width * height),
    grainData: new Float32Array(width * height).fill(initialGrain),
    width,
    height,
  };
}

/** Legacy `mQ`: deterministic 32-bit LCG PRNG for reproducible procedural stamp synthesis. */
export function createSeededLcg(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Legacy `FM`: accumulates energy and blends grain density at a single rounded raster cell. */
export function stampRasterPixel(
  raster: SpectralRasterGrid,
  x: number,
  y: number,
  energy: number,
  grain: number
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  if (rx < 0 || rx >= raster.width || ry < 0 || ry >= raster.height) return;
  const idx = ry * raster.width + rx;
  raster.data[idx] = clampSpectralRange(raster.data[idx]! + energy, 0, 1);
  raster.grainData[idx] = clampSpectralRange(raster.grainData[idx]! * 0.75 + grain * 0.25, 0, 1);
}

/** Legacy `gR`: stamps an elliptical Gaussian energy spot onto the raster. */
export function paintGaussianSpot(
  raster: SpectralRasterGrid,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  energy: number,
  grain: number
): void {
  const limX = Math.ceil(rx);
  const limY = Math.ceil(ry);
  for (let dy = -limY; dy <= limY; dy += 1) {
    for (let dx = -limX; dx <= limX; dx += 1) {
      const nx = dx / Math.max(1, rx);
      const ny = dy / Math.max(1, ry);
      const d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const falloff = Math.exp(-d2 * 2.4);
      stampRasterPixel(raster, cx + dx, cy + dy, energy * falloff, grain);
    }
  }
}

/** Legacy `Ba`: draws a tapered Gaussian stroke between `(x0, y0)` and `(x1, y1)`. */
export function paintSpectralStroke(
  raster: SpectralRasterGrid,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rx: number,
  ry: number,
  energy: number,
  grain: number
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = x0 + dx * t;
    const y = y0 + dy * t;
    const env = Math.sin(t * Math.PI) * 0.25 + 0.75;
    paintGaussianSpot(raster, x, y, rx, ry, energy * env, grain);
  }
}

/** Legacy `sn`: draws an integer harmonic partial series sweeping from `f0` to `f1`. */
export function paintHarmonicSeriesStroke(
  raster: SpectralRasterGrid,
  x0: number,
  x1: number,
  f0: FrequencyHz | number,
  f1: FrequencyHz | number,
  partials: number,
  energy = 0.9,
  grain = 0.7,
  rx = 1.3
): void {
  for (let k = 1; k <= partials; k += 1) {
    const hz0 = f0 * k;
    const hz1 = f1 * k;
    if (hz0 > 19500 && hz1 > 19500) break;
    const y0 = hzToSpectralRow(clampSpectralRange(hz0, 20, 19500), raster.height);
    const y1 = hzToSpectralRow(clampSpectralRange(hz1, 20, 19500), raster.height);
    const amp = energy * Math.pow(0.58, k - 1);
    const ry = 1.1 + k * 0.3;
    paintSpectralStroke(raster, x0, y0, x1, y1, rx, ry, amp, Math.max(0.08, grain - (k - 1) * 0.05));
  }
}

/** Legacy `pQ`: draws an odd-harmonic partial series (`1, 3, 5, ...`) sweeping from `f0` to `f1`. */
export function paintOddHarmonicSeriesStroke(
  raster: SpectralRasterGrid,
  x0: number,
  x1: number,
  f0: FrequencyHz | number,
  f1: FrequencyHz | number,
  partials: number,
  energy = 0.9,
  grain = 0.65,
  rx = 1.1
): void {
  for (let k = 0; k < partials; k += 1) {
    const mult = k * 2 + 1;
    const hz0 = f0 * mult;
    const hz1 = f1 * mult;
    if (hz0 > 19500 && hz1 > 19500) break;
    const y0 = hzToSpectralRow(clampSpectralRange(hz0, 20, 19500), raster.height);
    const y1 = hzToSpectralRow(clampSpectralRange(hz1, 20, 19500), raster.height);
    const amp = energy * Math.pow(0.67, k);
    const ry = 1 + k * 0.45;
    paintSpectralStroke(raster, x0, y0, x1, y1, rx, ry, amp, Math.max(0.08, grain - k * 0.05));
  }
}

/** Legacy `$a`: draws a single band stroke sweeping from `f0` to `f1` in log-Hz space. */
export function paintFrequencyBandStroke(
  raster: SpectralRasterGrid,
  x0: number,
  x1: number,
  f0: FrequencyHz | number,
  f1: FrequencyHz | number,
  ry: number,
  energy: number,
  grain: number
): void {
  const y0 = hzToSpectralRow(clampSpectralRange(f0, 20, 19500), raster.height);
  const y1 = hzToSpectralRow(clampSpectralRange(f1, 20, 19500), raster.height);
  paintSpectralStroke(raster, x0, y0, x1, y1, 2.4, ry, energy, grain);
}

/** Legacy `sr`: scatters a deterministic elliptical cloud of Gaussian micro-spots. */
export function paintScatterCloud(
  raster: SpectralRasterGrid,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  count: number,
  energy: number,
  grainMin: number,
  grainMax: number,
  seed: number
): void {
  const rng = createSeededLcg(seed);
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng());
    const x = cx + Math.cos(angle) * rx * rad;
    const y = cy + Math.sin(angle) * ry * rad;
    const spotRx = 0.7 + rng() * 1.4;
    const spotRy = 0.9 + rng() * 3.2;
    const amp = energy * (0.4 + rng() * 0.6);
    const g = grainMin + rng() * (grainMax - grainMin);
    paintGaussianSpot(raster, x, y, spotRx, spotRy, amp, g);
  }
}

/** Legacy `hQ`: stamps a diamond-shaped soft spectral wash centered at `(cx, cy)`. */
export function paintDiamondWash(
  raster: SpectralRasterGrid,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  energy: number,
  grain: number
): void {
  for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x += 1) {
    const tx = 1 - Math.abs(x - cx) / Math.max(1, rx);
    if (tx <= 0) continue;
    const spanY = ry * tx;
    for (let y = Math.floor(cy - spanY); y <= Math.ceil(cy + spanY); y += 1) {
      const ty = 1 - Math.abs(y - cy) / Math.max(1, spanY);
      const amp = energy * Math.pow(Math.max(0, tx * ty), 0.8);
      stampRasterPixel(raster, x, y, amp * 0.11, grain);
    }
  }
}

/** Legacy `TM`: stamps a sinusoidal formant-ribbon across `[x0, x1]`. */
export function paintVibratoRibbon(
  raster: SpectralRasterGrid,
  x0: number,
  x1: number,
  step: number,
  baseHz: FrequencyHz | number,
  depthHz: number,
  energy: number,
  grain: number
): void {
  for (let x = x0; x <= x1; x += step) {
    const norm = (x - x0) / Math.max(1, x1 - x0);
    const hz = baseHz + Math.sin(norm * Math.PI * 4) * depthHz;
    const y = hzToSpectralRow(clampSpectralRange(hz, 30, 18000), raster.height);
    paintGaussianSpot(raster, x, y, 1.4, 7.5, energy, grain);
  }
}

/** Legacy `zn`: draws a continuous vibrato-modulated glissando curve from `f0` to `f1`. */
export function paintModulatedGlissando(
  raster: SpectralRasterGrid,
  x0: number,
  x1: number,
  f0: FrequencyHz | number,
  f1: FrequencyHz | number,
  depthHz: number,
  cycles: number,
  energy: number,
  grain: number,
  ry: number
): void {
  const steps = Math.max(8, Math.round(x1 - x0));
  let prevX = x0;
  let prevY = hzToSpectralRow(f0, raster.height);
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const baseHz = f0 + (f1 - f0) * t;
    const modHz = Math.sin(t * Math.PI * 2 * cycles) * depthHz;
    const y = hzToSpectralRow(clampSpectralRange(baseHz + modHz, 20, 19500), raster.height);
    paintSpectralStroke(raster, prevX, prevY, x, y, 1.1, ry, energy, grain);
    prevX = x;
    prevY = y;
  }
}

// ============================================================================
// 4. Stamp Preset Taxonomy & Metadata Enrichment
// ============================================================================

const STAMP_CATEGORY_DEFAULTS: Record<
  StampPresetCategory,
  Omit<StampPresetMetadata, 'tags' | 'notes'>
> = {
  melodic: {
    previewColor: '#7dd3fc',
    spectralRole: 'pitched-decay',
    pitched: true,
    percussive: false,
    decayType: 'medium',
    recommendedRenderModes: ['additive', 'ifft'],
    defaultSize: 18,
    defaultIntensity: 0.52,
  },
  harmonic: {
    previewColor: '#a78bfa',
    spectralRole: 'harmonic-body',
    pitched: true,
    percussive: false,
    decayType: 'long',
    recommendedRenderModes: ['additive', 'ifft'],
    defaultSize: 24,
    defaultIntensity: 0.46,
  },
  vocal: {
    previewColor: '#f9a8d4',
    spectralRole: 'formant-motion',
    pitched: true,
    percussive: false,
    decayType: 'bloom',
    recommendedRenderModes: ['ifft', 'granular'],
    defaultSize: 22,
    defaultIntensity: 0.5,
  },
  attack: {
    previewColor: '#fbbf24',
    spectralRole: 'percussive-decay',
    pitched: false,
    percussive: true,
    decayType: 'short',
    recommendedRenderModes: ['granular', 'ifft'],
    defaultSize: 14,
    defaultIntensity: 0.62,
  },
  texture: {
    previewColor: '#67e8f9',
    spectralRole: 'texture-noise',
    pitched: false,
    percussive: false,
    decayType: 'medium',
    recommendedRenderModes: ['granular', 'ifft'],
    defaultSize: 28,
    defaultIntensity: 0.42,
  },
  transform: {
    previewColor: '#c4b5fd',
    spectralRole: 'transform-shape',
    pitched: false,
    percussive: false,
    decayType: 'none',
    recommendedRenderModes: ['ifft', 'granular'],
    defaultSize: 24,
    defaultIntensity: 0.48,
  },
  legacy: {
    previewColor: '#f59e0b',
    spectralRole: 'legacy-reference',
    pitched: false,
    percussive: false,
    decayType: 'medium',
    recommendedRenderModes: ['additive', 'ifft'],
    defaultSize: 22,
    defaultIntensity: 0.5,
  },
};

/** Legacy `jFe`: derives semantic tags, decay type, and render defaults for a stamp preset. */
export function deriveStampPresetMetadata(seed: StampPresetSeed): StampPresetMetadata {
  const base = STAMP_CATEGORY_DEFAULTS[seed.category];
  const lower = seed.name.toLowerCase();
  const tags = new Set<string>();
  if (base.pitched) tags.add('pitched');
  if (base.percussive) tags.add('percussive');
  if (seed.category === 'texture') tags.add('texture');
  if (seed.category === 'vocal') tags.add('formant');
  if (
    lower.includes('bell') ||
    lower.includes('gamelan') ||
    lower.includes('plate') ||
    lower.includes('glass') ||
    lower.includes('metal')
  ) {
    tags.add('metal');
  }
  if (
    lower.includes('kick') ||
    lower.includes('snare') ||
    lower.includes('hat') ||
    lower.includes('clap') ||
    lower.includes('rim') ||
    lower.includes('tom')
  ) {
    tags.add('drum');
  }
  if (
    lower.includes('vowel') ||
    lower.includes('reed') ||
    lower.includes('jaw harp') ||
    lower.includes('jaw-harp')
  ) {
    tags.add('vocalish');
  }
  if (
    lower.includes('kalimba') ||
    lower.includes('tine') ||
    lower.includes('piano') ||
    lower.includes('vibra') ||
    lower.includes('tubular') ||
    lower.includes('handpan')
  ) {
    tags.add('decay');
  }
  if (seed.legacy) tags.add('legacy');

  let decayType: StampDecayType = base.decayType;
  if (lower.includes('bloom') || lower.includes('sweep')) decayType = 'bloom';
  if (lower.includes('wash') || lower.includes('shimmer')) decayType = 'long';
  if (lower.includes('click') || lower.includes('rim') || lower.includes('needle')) decayType = 'short';

  return {
    ...base,
    recommendedRenderModes: [...base.recommendedRenderModes],
    decayType,
    tags: Array.from(tags),
    notes: seed.description,
  };
}

/** Legacy `GFe`: merges derived stamp taxonomy metadata onto a stamp preset seed. */
export function enrichStampPreset<T extends StampPresetSeed>(seed: T): T & StampPresetMetadata {
  return { ...seed, ...deriveStampPresetMetadata(seed) };
}
