/**
 * Wave Editor Spectral Paint — Pure Stamp Geometry, Warped Sampling, Ghost Rasterizer
 * & Donor/Stamp Timbre Profile Extraction.
 *
 * Strictly typed, zero-DOM mathematical core extracted from
 * `src/post-oct/015d-xen-wave-spaint-stamps-and-render-w01.js`.
 * Compiled into `js-015d2-xen-chunk-wave-spaint` as `__XenTs_spectralPaintStampSampler`.
 */

import {
  buildCleanTimbreProfile,
  resolveTimbrePeaks,
  type CleanTimbreProfile,
  type CompiledStampWarp,
  type ResolvedTimbrePeaks,
  type SpectralCoreLike,
  type WarpLookupOutput
} from './spectralPaintWarpAndTimbre';

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));

// Reusable scratch struct for hot-path warped UV lookup (single-threaded synchronous use only).
const _uvScratch: WarpLookupOutput = { u: 0, v: 0 };

// ---------------------------------------------------------------------------
// 1. Stamp Geometry, Soft-Edge Feathering & Warped Bilinear Sampling
// ---------------------------------------------------------------------------

export interface StampGeometryLike {
  readonly width: number;
  readonly height: number;
  readonly uPerRow?: number | null;
  readonly natU?: number | null;
}

export interface StampDataLike extends StampGeometryLike {
  readonly data: Float32Array;
  readonly grainData?: Float32Array | null;
  readonly color?: string | null;
}

export interface StampTransformLike {
  readonly sx: number;
  readonly sy: number;
  readonly rot: number;
  readonly fx: number;
  readonly fy: number;
}

export interface StampPointerLike {
  readonly u: number;
  readonly uRaw?: number;
  readonly laneLocked?: boolean;
}

export interface StampPlacementCoreLike {
  readonly ROWS: number;
  readonly MIN_HZ: number;
  maxHz(sr: number): number;
  hzToU(hz: number, sr: number): number;
}

export interface StampPlacement {
  readonly u: number;
  readonly uRow: number;
  readonly rpsr: number;
  readonly ex: number;
  readonly ey: number;
  readonly cos: number;
  readonly sin: number;
  readonly cw: CompiledStampWarp;
}

export interface StampSampleAxesLike {
  readonly cos: number;
  readonly sin: number;
}

export interface StampSampleOut {
  grain?: number;
}

/**
 * Smoothstep soft-edge feather mask (0..1) inside [0, 1] x [0, 1].
 * `stampSoft = 0` yields a hard rectangle; `1` fades smoothly from centre to all four borders.
 */
export function computeStampEdgeFeather(ux: number, uy: number, stampSoft: number): number {
  const s = clamp(stampSoft, 0, 1);
  if (s <= 1e-4) return 1;
  const dx = Math.min(ux, 1 - ux) * 2;
  const dy = Math.min(uy, 1 - uy) * 2;
  const fx = dx >= s ? 1 : dx <= 0 ? 0 : dx / s;
  const fy = dy >= s ? 1 : dy <= 0 ? 0 : dy / s;
  return fx * fx * (3 - 2 * fx) * (fy * fy * (3 - 2 * fy));
}

/**
 * Computes the placement geometry (axis position, rows-per-stamp-row, and rotated + warped
 * bounding half-extents) for a stamp placed at `pointer`.
 */
export function computeStampPlacement(
  stamp: StampGeometryLike,
  pointer: StampPointerLike,
  shift: boolean,
  transform: StampTransformLike,
  compiledWarp: CompiledStampWarp,
  sampleRate: number,
  core: StampPlacementCoreLike
): StampPlacement {
  const rows = core.ROWS;
  const logSpan = Math.log(core.maxHz(sampleRate) / core.MIN_HZ);
  // Forge stamps: full height spans 20 Hz .. 20 kHz at scale 1.
  const uRow = stamp.uPerRow ?? Math.log(1000) / (stamp.height * logSpan);
  const natU = stamp.natU ?? core.hzToU(Math.sqrt(20 * 20000), sampleRate);
  const uEff =
    pointer.laneLocked && typeof pointer.uRaw === 'number' && Number.isFinite(pointer.uRaw)
      ? pointer.uRaw
      : pointer.u;
  const u = shift ? natU : uEff;
  const cos = Math.cos(transform.rot);
  const sin = Math.sin(transform.rot);

  let ex = 0;
  let ey = 0;
  if (compiledWarp.identity) {
    const hw = stamp.width / 2;
    const hh = stamp.height / 2;
    ex = Math.abs(hw * transform.sx * cos) + Math.abs(hh * transform.sy * sin);
    ey = Math.abs(hw * transform.sx * sin) + Math.abs(hh * transform.sy * cos);
  } else {
    const minBx = compiledWarp.minX * stamp.width;
    const maxBx = compiledWarp.maxX * stamp.width;
    const minBy = compiledWarp.minY * stamp.height;
    const maxBy = compiledWarp.maxY * stamp.height;
    const cornersX: readonly [number, number] = [minBx, maxBx];
    const cornersY: readonly [number, number] = [minBy, maxBy];
    for (let xi = 0; xi < 2; xi += 1) {
      const sx = cornersX[xi] * transform.sx;
      for (let yi = 0; yi < 2; yi += 1) {
        const sy = cornersY[yi] * transform.sy;
        ex = Math.max(ex, Math.abs(cos * sx - sin * sy));
        ey = Math.max(ey, Math.abs(sin * sx + cos * sy));
      }
    }
  }

  return {
    u,
    uRow,
    rpsr: uRow * (rows - 1),
    ex,
    ey,
    cos,
    sin,
    cw: compiledWarp
  };
}

function sampleBilinearGrid(
  grid: Float32Array,
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  fx: number,
  fy: number
): number {
  const row0 = y0 * width;
  const row1 = y1 * width;
  const top = grid[row0 + x0] * (1 - fx) + grid[row0 + x1] * fx;
  const bot = grid[row1 + x0] * (1 - fx) + grid[row1 + x1] * fx;
  return top * (1 - fy) + bot * fy;
}

/**
 * Samples stamp amplitude (0..1) and optional grain at a pixel offset `(ox, oy)` from the stamp
 * centre. Perspective warp defines the outer shape; `transform.fx / fy` mirror only the motif inside.
 */
export function sampleWarpedStamp(
  ox: number,
  oy: number,
  placement: StampSampleAxesLike,
  compiledWarp: CompiledStampWarp,
  stamp: StampDataLike,
  transform: StampTransformLike,
  stampSoft: number,
  out?: StampSampleOut | null
): number {
  const lx = (placement.cos * ox + placement.sin * oy) / transform.sx;
  const ly = (-placement.sin * ox + placement.cos * oy) / transform.sy;
  let u = 0;
  let v = 0;
  let mask = 1;
  if (compiledWarp.identity) {
    u = lx / stamp.width + 0.5;
    v = ly / stamp.height + 0.5;
    if (u < 0 || v < 0 || u > 1 || v > 1) return 0;
  } else {
    mask = compiledWarp.lookup(lx / stamp.width, ly / stamp.height, _uvScratch);
    if (!(mask > 1e-4)) return 0;
    u = _uvScratch.u;
    v = _uvScratch.v;
  }

  const su = transform.fx < 0 ? 1 - u : u;
  const sv = transform.fy < 0 ? 1 - v : v;
  const edge = computeStampEdgeFeather(su, sv, stampSoft) * mask;
  if (!(edge > 0)) return 0;

  const width = stamp.width;
  const height = stamp.height;
  const px = su * width - 0.5;
  const py = sv * height - 0.5;
  const x0 = clamp(Math.floor(px), 0, width - 1);
  const y0 = clamp(Math.floor(py), 0, height - 1);
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const fx = clamp(px - x0, 0, 1);
  const fy = clamp(py - y0, 0, 1);

  if (out) {
    out.grain = stamp.grainData
      ? sampleBilinearGrid(stamp.grainData, width, x0, y0, x1, y1, fx, fy)
      : 0.7;
  }
  return sampleBilinearGrid(stamp.data, width, x0, y0, x1, y1, fx, fy) * edge;
}

// ---------------------------------------------------------------------------
// 2. Ghost Preview Sizing, Color Parsing & RGBA Rasterization
// ---------------------------------------------------------------------------

export interface StampGhostDimensions {
  readonly width: number;
  readonly height: number;
}

export function parseHexColorRgb(color: string | null | undefined): [number, number, number] {
  const hex = String(color || '#70d8e3').replace('#', '');
  if (hex.length !== 6) return [112, 216, 227];
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [112, 216, 227];
  return [r, g, b];
}

export function computeStampGhostDimensions(
  stampWidth: number,
  stampHeight: number,
  compiledWarp: CompiledStampWarp
): StampGhostDimensions {
  if (compiledWarp.identity) {
    return { width: stampWidth, height: stampHeight };
  }
  const spanX = compiledWarp.maxX - compiledWarp.minX;
  const spanY = compiledWarp.maxY - compiledWarp.minY;
  return {
    width: clamp(Math.round(stampWidth * spanX), 24, 256),
    height: clamp(Math.round(stampHeight * spanY), 24, 256)
  };
}

/**
 * Rasterizes the stamp ghost preview directly into a caller-supplied RGBA buffer (typically
 * `ImageData.data`) with soft-edge feathering, perspective warp, motif mirroring, and a 42 dB
 * log alpha curve.
 */
export function rasterizeStampGhostRgba(
  rgba: Uint8ClampedArray,
  gw: number,
  gh: number,
  stampData: Float32Array,
  stampWidth: number,
  stampHeight: number,
  compiledWarp: CompiledStampWarp,
  flipX: number,
  flipY: number,
  stampSoft: number,
  rgb: readonly [number, number, number]
): void {
  const r = rgb[0];
  const g = rgb[1];
  const b = rgb[2];

  if (compiledWarp.identity) {
    for (let y = 0; y < stampHeight; y += 1) {
      const sy = flipY < 0 ? stampHeight - 1 - y : y;
      const uy = (sy + 0.5) / stampHeight;
      for (let x = 0; x < stampWidth; x += 1) {
        const sx = flipX < 0 ? stampWidth - 1 - x : x;
        const idx = (y * stampWidth + x) * 4;
        const v =
          stampData[sy * stampWidth + sx] *
          computeStampEdgeFeather((sx + 0.5) / stampWidth, uy, stampSoft);
        const alpha = v > 1e-4 ? clamp(1 + (20 * Math.log10(v)) / 42, 0, 1) : 0;
        rgba[idx] = r;
        rgba[idx + 1] = g;
        rgba[idx + 2] = b;
        rgba[idx + 3] = alpha * 235;
      }
    }
    return;
  }

  const spanX = compiledWarp.maxX - compiledWarp.minX;
  const spanY = compiledWarp.maxY - compiledWarp.minY;
  for (let y = 0; y < gh; y += 1) {
    const ny = compiledWarp.minY + ((y + 0.5) / gh) * spanY;
    for (let x = 0; x < gw; x += 1) {
      const nx = compiledWarp.minX + ((x + 0.5) / gw) * spanX;
      const mask = compiledWarp.lookup(nx, ny, _uvScratch);
      if (mask <= 1e-4) continue;
      const su = flipX < 0 ? 1 - _uvScratch.u : _uvScratch.u;
      const sv = flipY < 0 ? 1 - _uvScratch.v : _uvScratch.v;
      const sx = su * stampWidth - 0.5;
      const sy = sv * stampHeight - 0.5;
      const x0 = clamp(Math.floor(sx), 0, stampWidth - 1);
      const y0 = clamp(Math.floor(sy), 0, stampHeight - 1);
      const x1 = Math.min(stampWidth - 1, x0 + 1);
      const y1 = Math.min(stampHeight - 1, y0 + 1);
      const bx = clamp(sx - x0, 0, 1);
      const by = clamp(sy - y0, 0, 1);
      const raw = sampleBilinearGrid(stampData, stampWidth, x0, y0, x1, y1, bx, by);
      const v = raw * computeStampEdgeFeather(su, sv, stampSoft) * mask;
      const alpha = v > 1e-4 ? clamp(1 + (20 * Math.log10(v)) / 42, 0, 1) : 0;
      const idx = (y * gw + x) * 4;
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = alpha * 235;
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Donor & Stamp Timbre Source Resolution & Profile Extraction
// ---------------------------------------------------------------------------

export interface TimbreProfileWithSource extends CleanTimbreProfile {
  readonly sr?: number;
  readonly sourceKind: 'donor' | 'stamp';
  readonly sourceName: string;
}

export interface StampTimbreInput {
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array;
  readonly grainData?: Float32Array | null;
  readonly uPerRow?: number | null;
  readonly kind?: string | null;
  readonly name?: string | null;
}

export function shouldTimbreUseDonor(
  hasDonorChannels: boolean,
  timbreUseDonor: boolean | null | undefined,
  stampKind: string | null | undefined
): boolean {
  if (!hasDonorChannels) return false;
  if (timbreUseDonor === true) return true;
  if (timbreUseDonor === false) return false;
  // Auto mode: when a DNA Donor is loaded and no custom capture stamp is active, use the Donor.
  return stampKind !== 'capture';
}

export function formatTimbreSourceReadout(
  src: {
    readonly broadband: boolean;
    readonly breathPct: number;
    readonly peaks: readonly unknown[];
    readonly sourceKind?: string;
    readonly sourceName?: string;
  } | null | undefined
): string {
  if (!src) return 'no timbre';
  const detail = src.broadband
    ? 'noise/air'
    : src.breathPct >= 5
      ? `${src.peaks.length}p · ${src.breathPct}% breath`
      : `${src.peaks.length}p · tonal`;
  return src.sourceKind === 'donor'
    ? `Donor · ${String(src.sourceName || 'Donor').slice(0, 16)} · ${detail}`
    : detail;
}

/**
 * Extracts a clean, noise-floor-subtracted overtone profile from raw donor PCM channels
 * (first 2.0 s averaged to mono and projected onto the log-frequency grid).
 */
export function extractDonorTimbreProfile(
  channels: readonly Float32Array[],
  sr: number,
  core: SpectralCoreLike,
  sourceName?: string | null
): TimbreProfileWithSource | null {
  if (!channels.length || !core) return null;
  const maxN = Math.min(channels[0].length, Math.round(sr * 2.0));
  if (maxN < core.N) return null;

  const mono = new Float32Array(maxN);
  const invCh = 1 / channels.length;
  for (let c = 0; c < channels.length; c += 1) {
    const ch = channels[c];
    for (let i = 0; i < maxN; i += 1) {
      mono[i] += ch[i] * invCh;
    }
  }

  const analysis = core.analyze({ start: 0, channels: [mono] }, sr, 0, maxN);
  const frames = analysis.lay.frames;
  if (frames < 1) return null;

  const axis = core.axis(sr);
  const spec = analysis.spec[0];
  const K = core.K;
  const R = core.ROWS;

  const colEnergy = new Float32Array(frames);
  let maxEnergy = 0;
  for (let m = 0; m < frames; m += 1) {
    const offset = m * K;
    let energy = 0;
    for (let k = 1; k < K - 1; k += 1) {
      energy += Math.hypot(spec.re[offset + k], spec.im[offset + k]);
    }
    colEnergy[m] = energy;
    if (energy > maxEnergy) maxEnergy = energy;
  }

  const rawProfile = new Float32Array(R);
  const activeFrames: number[] = [];
  let count = 0;
  for (let m = 0; m < frames; m += 1) {
    if (colEnergy[m] < 0.3 * maxEnergy) continue;
    count += 1;
    activeFrames.push(m);
    const offset = m * K;
    for (let r = 0; r < R; r += 1) {
      const y = R - 1 - r;
      const hz = core.uToHz(r / (R - 1), sr);
      const kl = core.uToHz((r - 0.5) / (R - 1), sr) / axis.binHz;
      const kh = core.uToHz((r + 0.5) / (R - 1), sr) / axis.binHz;
      let val = 0;
      if (kh - kl < 1) {
        const kf = hz / axis.binHz;
        const k0 = Math.floor(kf);
        const fr = kf - k0;
        if (k0 >= 1 && k0 < K - 1) {
          val =
            Math.hypot(spec.re[offset + k0], spec.im[offset + k0]) * (1 - fr) +
            Math.hypot(spec.re[offset + k0 + 1], spec.im[offset + k0 + 1]) * fr;
        }
      } else {
        const kStart = Math.max(1, Math.ceil(kl));
        const kEnd = Math.min(K - 2, Math.floor(kh));
        for (let k = kStart; k <= kEnd; k += 1) {
          val = Math.max(val, Math.hypot(spec.re[offset + k], spec.im[offset + k]));
        }
      }
      rawProfile[y] += val;
    }
  }

  if (!count) return null;
  for (let y = 0; y < R; y += 1) rawProfile[y] /= count;

  const resolved = resolveTimbrePeaks(spec, activeFrames, core, sr, R, R - 1);
  const built = buildCleanTimbreProfile(rawProfile, R, 1 / (R - 1), sr, core, 0.98, resolved);
  return built ? { ...built, sourceKind: 'donor', sourceName: sourceName || 'Donor' } : null;
}

/**
 * Extracts a clean overtone profile from a 2D Spectral Stamp grid (`data` and optional `grainData`).
 */
export function extractStampTimbreProfile(
  stamp: StampTimbreInput,
  sr: number,
  core: SpectralCoreLike,
  resolved: ResolvedTimbrePeaks | null = null
): TimbreProfileWithSource | null {
  if (!stamp || !core) return null;
  const W = stamp.width;
  const H = stamp.height;
  const data = stamp.data;
  const colEnergy = new Float32Array(W);
  let maxEnergy = 0;
  for (let x = 0; x < W; x += 1) {
    let energy = 0;
    for (let y = 0; y < H; y += 1) energy += data[y * W + x];
    colEnergy[x] = energy;
    if (energy > maxEnergy) maxEnergy = energy;
  }

  const rawProfile = new Float32Array(H);
  let activeCols = 0;
  let grainSum = 0;
  let grainWeight = 0;
  for (let x = 0; x < W; x += 1) {
    if (colEnergy[x] < 0.3 * maxEnergy) continue;
    activeCols += 1;
    for (let y = 0; y < H; y += 1) {
      const idx = y * W + x;
      const v = data[idx];
      rawProfile[y] += v;
      if (stamp.grainData && v > 0.05) {
        grainSum += stamp.grainData[idx] * v;
        grainWeight += v;
      }
    }
  }

  if (!activeCols) return null;
  for (let y = 0; y < H; y += 1) rawProfile[y] /= activeCols;

  const logSpan = Math.log(core.maxHz(sr) / core.MIN_HZ);
  const uRow = stamp.uPerRow ?? Math.log(1000) / (H * logSpan);
  const grainHint =
    stamp.kind === 'capture' ? null : grainWeight ? grainSum / grainWeight : null;
  const built = buildCleanTimbreProfile(rawProfile, H, uRow, sr, core, grainHint, resolved);
  if (!built) return null;
  return {
    ...built,
    sr,
    sourceKind: 'stamp',
    sourceName: stamp.name || 'Stamp'
  };
}
