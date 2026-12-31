/* Strict zero-DOM, zero-WebAudio Spectral Forge 2D Canvas Engine & Workspace Helpers
 * Extracted from src/app/forge/02b_workspace_pattern_and_bass_tools.js:
 * - Complete 2D amplitude + grain-texture spectral grid operations (brushes, spray,
 *   Bresenham stroke, harmonic brush, noise brush, formant vowel stamp, copy/cut/paste
 *   with affine stamp transform, smudge, dodge/burn, blur/sharpen, delay smear,
 *   threshold brush, donor source trace, and push/pinch/bloat/twirl morph)
 * - Reusable scratch buffers for morph, smudge, and blur/sharpen to eliminate per-dab GC churn
 * - Pure selection-box, project/stamp metadata, and archive normalization helpers
 */

/* ── 1. Spectral Canvas Types & Scratch Pools ─────────────────────────────────────────────── */

export interface SpectralCanvasScratch {
  cap: number;
  y: Float32Array;
  x: Float32Array;
}

export interface SpectralCanvasState {
  width: number;
  height: number;
  data: Float32Array;
  grainData: Float32Array;
  _morphScratch?: SpectralCanvasScratch;
  _smudgeScratch?: SpectralCanvasScratch;
  _blurScratch?: SpectralCanvasScratch;
}

export interface SpectralStampPatch {
  width: number;
  height: number;
  data: Float32Array;
  grainData: Float32Array;
}

export interface StampTransformOptions {
  scaleX?: number;
  scaleY?: number;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
}

export interface ResolvedStampTransform {
  scaleX: number;
  scaleY: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
}

export interface PreparedStampTransform {
  safeScaleX: number;
  safeScaleY: number;
  flipMulX: number;
  flipMulY: number;
  cosR: number;
  sinR: number;
  srcCenterX: number;
  srcCenterY: number;
}

export interface StampBounds {
  halfW: number;
  halfH: number;
  outW: number;
  outH: number;
}

export type SpectralMorphMode = 'push' | 'pinch' | 'bloat' | 'twirlCW' | 'twirlCCW';

export type FormantVowel = 'a' | 'e' | 'i' | 'o' | 'u';

const FORMANT_FREQS: Readonly<Record<FormantVowel, readonly number[]>> = Object.freeze({
  a: [800, 1150, 2900, 3900, 4950],
  e: [400, 1600, 2700, 3300, 4950],
  i: [350, 2000, 2800, 3600, 4950],
  o: [450, 800, 2830, 3800, 4950],
  u: [325, 700, 2530, 3500, 4950],
});
const FORMANT_BANDWIDTHS: readonly number[] = Object.freeze([80, 90, 120, 130, 140]);
const FORMANT_WEIGHTS: readonly number[] = Object.freeze([1, 0.5, 0.3, 0.2, 0.15]);

function acquireScratch(
  existing: SpectralCanvasScratch | undefined,
  size: number
): SpectralCanvasScratch {
  if (existing && existing.cap >= size) return existing;
  return { cap: size, y: new Float32Array(size), x: new Float32Array(size) };
}

/* ── 2. Core Cell Access & Bilinear Sampling ──────────────────────────────────────────────── */

export function sampleBilinear(
  buffer: Float32Array,
  width: number,
  height: number,
  x: number,
  y: number,
  fallback = 0
): number {
  if (x < 0 || x >= width || y < 0 || y >= height) return fallback;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, width - 1);
  const y1 = Math.min(y0 + 1, height - 1);
  const fx = x - x0;
  const fy = y - y0;
  const v00 = buffer[y0 * width + x0] ?? fallback;
  const v10 = buffer[y0 * width + x1] ?? fallback;
  const v01 = buffer[y1 * width + x0] ?? fallback;
  const v11 = buffer[y1 * width + x1] ?? fallback;
  return (
    v00 * (1 - fx) * (1 - fy) +
    v10 * fx * (1 - fy) +
    v01 * (1 - fx) * fy +
    v11 * fx * fy
  );
}

export function getCell(canvas: SpectralCanvasState, x: number, y: number): number {
  if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return 0;
  return canvas.data[y * canvas.width + x];
}

export function setCell(canvas: SpectralCanvasState, x: number, y: number, value: number): void {
  if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return;
  canvas.data[y * canvas.width + x] = Math.max(0, Math.min(1, value));
}

export function getGrainCell(canvas: SpectralCanvasState, x: number, y: number): number {
  if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return 0.5;
  return canvas.grainData[y * canvas.width + x];
}

export function setGrainCell(
  canvas: SpectralCanvasState,
  x: number,
  y: number,
  value: number
): void {
  if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return;
  canvas.grainData[y * canvas.width + x] = Math.max(0, Math.min(1, value));
}

export function addCell(canvas: SpectralCanvasState, x: number, y: number, delta: number): void {
  if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return;
  const idx = y * canvas.width + x;
  canvas.data[idx] = Math.max(0, Math.min(1, canvas.data[idx] + delta));
}

export function subtractCell(
  canvas: SpectralCanvasState,
  x: number,
  y: number,
  delta: number
): void {
  if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) return;
  const idx = y * canvas.width + x;
  canvas.data[idx] = Math.max(0, canvas.data[idx] - delta);
}

export function applyCell(
  canvas: SpectralCanvasState,
  x: number,
  y: number,
  amount: number,
  erase: boolean,
  grainValue?: number
): void {
  if (erase) {
    subtractCell(canvas, x, y, amount);
    return;
  }
  if (grainValue !== undefined && amount > 0.001) {
    if (x >= 0 && x < canvas.width && y >= 0 && y < canvas.height) {
      const idx = y * canvas.width + x;
      const prevAmp = canvas.data[idx];
      const prevGrain = canvas.grainData[idx];
      const sumAmp = prevAmp + amount;
      if (sumAmp > 0.001) {
        canvas.grainData[idx] = (prevGrain * prevAmp + grainValue * amount) / sumAmp;
      }
    }
  }
  addCell(canvas, x, y, amount);
}

export function copyColumn(
  canvas: SpectralCanvasState,
  col: number,
  out: Float32Array = new Float32Array(canvas.height)
): Float32Array {
  if (col < 0 || col >= canvas.width) return out.fill(0);
  const w = canvas.width;
  const data = canvas.data;
  for (let row = 0; row < canvas.height; row += 1) {
    out[row] = data[row * w + col];
  }
  return out;
}

export function clearCanvas(canvas: SpectralCanvasState): void {
  canvas.data.fill(0);
  canvas.grainData.fill(0.5);
}

export function cloneCanvasData(canvas: SpectralCanvasState): Float32Array {
  const len = canvas.data.length;
  const packed = new Float32Array(len * 2);
  packed.set(canvas.data, 0);
  packed.set(canvas.grainData, len);
  return packed;
}

export function restoreCanvasData(canvas: SpectralCanvasState, packed: Float32Array): void {
  const len = canvas.data.length;
  if (packed.length === len * 2) {
    canvas.data.set(packed.subarray(0, len));
    canvas.grainData.set(packed.subarray(len));
  } else {
    canvas.data.set(packed);
    canvas.grainData.fill(0.5);
  }
}

/* ── 3. Painting Brushes & Line Rasterization ─────────────────────────────────────────────── */

export function applyBrushDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  hardness = 0.5,
  erase = false,
  grainValue = 0.5
): void {
  const span = Math.ceil(radius);
  for (let dy = -span; dy <= span; dy += 1) {
    for (let dx = -span; dx <= span; dx += 1) {
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;
      const norm = dist / radius;
      const falloff =
        hardness >= 1 ? 1 : Math.exp(-((norm * norm) / (2 * (1 - hardness * 0.9) * 0.15)));
      applyCell(canvas, cx + dx, cy + dy, strength * falloff, erase, grainValue);
    }
  }
}

export function applySprayDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  density = 0.3,
  erase = false,
  grainValue = 0.5,
  random: () => number = Math.random
): void {
  const count = Math.ceil(radius * radius * density);
  for (let i = 0; i < count; i += 1) {
    const angle = random() * Math.PI * 2;
    const dist = random() * radius;
    const dx = Math.round(Math.cos(angle) * dist);
    const dy = Math.round(Math.sin(angle) * dist);
    applyCell(canvas, cx + dx, cy + dy, strength * (0.5 + random() * 0.5), erase, grainValue);
  }
}

export function drawBrushLine(
  canvas: SpectralCanvasState,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  strength: number,
  hardness: number,
  mode: string = 'brush',
  erase = false,
  density = 0.3,
  grainValue = 0.5
): void {
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const stepX = x0 < x1 ? 1 : -1;
  const stepY = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let curX = x0;
  let curY = y0;
  const maxSteps = Math.max(dx, dy, 1);
  const stride = Math.max(1, Math.floor(radius * 0.3));
  let stepIdx = 0;

  while (true) {
    if (stepIdx % stride === 0) {
      if (mode === 'spray') {
        applySprayDab(canvas, curX, curY, radius, strength, density, erase, grainValue);
      } else {
        applyBrushDab(canvas, curX, curY, radius, strength, hardness, erase, grainValue);
      }
    }
    stepIdx += 1;
    if (curX === x1 && curY === y1) break;
    const err2 = 2 * err;
    if (err2 > -dy) {
      err -= dy;
      curX += stepX;
    }
    if (err2 < dx) {
      err += dx;
      curY += stepY;
    }
    if (stepIdx > maxSteps + 1) break;
  }
}

export function applyHarmonicBrushDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  hardness: number,
  harmonicCount: number,
  rolloff: number,
  axisHeight: number,
  rowToHz: (row: number, height: number) => number,
  hzToRow: (hz: number, height: number) => number,
  erase = false,
  grainValue = 0.5
): void {
  applyBrushDab(canvas, cx, cy, radius, strength, hardness, erase, grainValue);
  const baseHz = rowToHz(cy, axisHeight);
  for (let harmonic = 2; harmonic <= harmonicCount + 1; harmonic += 1) {
    const harmonicHz = baseHz * harmonic;
    if (harmonicHz > 20000) break;
    const harmonicRow = hzToRow(harmonicHz, axisHeight);
    const harmonicAmp = strength * Math.pow(rolloff, harmonic - 1);
    const harmonicGrain = Math.max(0, grainValue - (harmonic - 1) * 0.05);
    applyBrushDab(
      canvas,
      cx,
      Math.round(harmonicRow),
      Math.max(1, radius * 0.7),
      harmonicAmp,
      hardness,
      erase,
      harmonicGrain
    );
  }
}

export function applyNoiseBrushDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  erase = false,
  grainValue = 0.5,
  random: () => number = Math.random
): void {
  const span = Math.ceil(radius);
  for (let dy = -span; dy <= span; dy += 1) {
    for (let dx = -span; dx <= span; dx += 1) {
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;
      const falloff = 1 - dist / radius;
      const jitteredGrain = Math.max(0, Math.min(1, grainValue + (random() - 0.5) * 0.4));
      applyCell(canvas, cx + dx, cy + dy, strength * falloff * random(), erase, jitteredGrain);
    }
  }
}

export function applyFormantStampDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  vowel: FormantVowel,
  strength: number,
  axisHeight: number,
  rowToHz: (row: number, height: number) => number,
  hzToRow: (hz: number, height: number) => number,
  halfTimeCols = 8,
  erase = false,
  grainValue = 0.5
): void {
  const freqScale = rowToHz(cy, axisHeight) / 1500;
  const formants = FORMANT_FREQS[vowel];
  if (!formants) return;
  for (let i = 0; i < formants.length; i += 1) {
    const centerHz = formants[i] * freqScale;
    if (centerHz > 20000 || centerHz < 20) continue;
    const centerRow = hzToRow(centerHz, axisHeight);
    const bandwidthHz = FORMANT_BANDWIDTHS[i] * Math.max(0.5, freqScale);
    const sigmaRows = Math.max(2, Math.round(bandwidthHz / 20));
    const weight = FORMANT_WEIGHTS[i];
    for (let dt = -halfTimeCols; dt <= halfTimeCols; dt += 1) {
      const timeGauss = Math.exp(-(dt * dt) / (2 * halfTimeCols * halfTimeCols));
      for (let df = -sigmaRows * 2; df <= sigmaRows * 2; df += 1) {
        const freqGauss = Math.exp(-(df * df) / (2 * sigmaRows * sigmaRows));
        applyCell(
          canvas,
          cx + dt,
          Math.round(centerRow) + df,
          strength * weight * freqGauss * timeGauss,
          erase,
          grainValue
        );
      }
    }
  }
}

/* ── 4. Region Copy/Cut & Affine Stamp Paste ──────────────────────────────────────────────── */

export function copyCanvasRegion(
  canvas: SpectralCanvasState,
  x: number,
  y: number,
  regionW: number,
  regionH: number
): SpectralStampPatch {
  const outData = new Float32Array(regionW * regionH);
  const outGrain = new Float32Array(regionW * regionH);
  for (let row = 0; row < regionH; row += 1) {
    const srcY = y + row;
    if (srcY < 0 || srcY >= canvas.height) continue;
    const clipX0 = Math.max(0, x);
    const clipX1 = Math.min(canvas.width, x + regionW);
    const span = Math.max(0, clipX1 - clipX0);
    if (span <= 0) continue;
    const dstOff = row * regionW + (clipX0 - x);
    const srcOff = srcY * canvas.width + clipX0;
    outData.set(canvas.data.subarray(srcOff, srcOff + span), dstOff);
    outGrain.set(canvas.grainData.subarray(srcOff, srcOff + span), dstOff);
  }
  return { data: outData, grainData: outGrain, width: regionW, height: regionH };
}

export function cutCanvasRegion(
  canvas: SpectralCanvasState,
  x: number,
  y: number,
  regionW: number,
  regionH: number
): SpectralStampPatch {
  const copied = copyCanvasRegion(canvas, x, y, regionW, regionH);
  for (let row = 0; row < regionH; row += 1) {
    const srcY = y + row;
    if (srcY < 0 || srcY >= canvas.height) continue;
    const clipX0 = Math.max(0, x);
    const clipX1 = Math.min(canvas.width, x + regionW);
    const span = Math.max(0, clipX1 - clipX0);
    if (span <= 0) continue;
    const srcOff = srcY * canvas.width + clipX0;
    canvas.data.fill(0, srcOff, srcOff + span);
    canvas.grainData.fill(0.5, srcOff, srcOff + span);
  }
  return copied;
}

export function prepareStampTransform(
  stamp: Pick<SpectralStampPatch, 'width' | 'height'>,
  transform: ResolvedStampTransform
): PreparedStampTransform {
  return {
    safeScaleX: Math.max(0.05, Math.abs(transform.scaleX)),
    safeScaleY: Math.max(0.05, Math.abs(transform.scaleY)),
    flipMulX: transform.flipX ? -1 : 1,
    flipMulY: transform.flipY ? -1 : 1,
    cosR: Math.cos(-transform.rotation),
    sinR: Math.sin(-transform.rotation),
    srcCenterX: stamp.width / 2,
    srcCenterY: stamp.height / 2,
  };
}

export function computeStampBounds(
  stamp: Pick<SpectralStampPatch, 'width' | 'height'>,
  options: StampTransformOptions = {}
): StampBounds {
  const scaleX = options.scaleX ?? 1;
  const scaleY = options.scaleY ?? 1;
  const rotation = options.rotation ?? 0;
  const cosR = Math.cos(rotation);
  const sinR = Math.sin(rotation);
  const halfSrcW = (stamp.width * Math.abs(scaleX)) / 2;
  const halfSrcH = (stamp.height * Math.abs(scaleY)) / 2;
  const halfW = Math.max(1, Math.ceil(Math.abs(halfSrcW * cosR) + Math.abs(halfSrcH * sinR)));
  const halfH = Math.max(1, Math.ceil(Math.abs(halfSrcW * sinR) + Math.abs(halfSrcH * cosR)));
  return { halfW, halfH, outW: halfW * 2, outH: halfH * 2 };
}

export function sampleStampTransformed(
  stamp: SpectralStampPatch,
  relX: number,
  relY: number,
  transform: ResolvedStampTransform,
  prepared?: PreparedStampTransform
): { amp: number; grain: number } {
  const prep = prepared ?? prepareStampTransform(stamp, transform);
  const unscaledX = relX / prep.safeScaleX;
  const unscaledY = relY / prep.safeScaleY;
  const flippedX = prep.flipMulX * unscaledX;
  const flippedY = prep.flipMulY * unscaledY;
  const rotX = flippedX * prep.cosR - flippedY * prep.sinR;
  const rotY = flippedX * prep.sinR + flippedY * prep.cosR;
  const srcX = rotX + prep.srcCenterX;
  const srcY = rotY + prep.srcCenterY;
  return {
    amp: sampleBilinear(stamp.data, stamp.width, stamp.height, srcX, srcY, 0),
    grain: sampleBilinear(stamp.grainData, stamp.width, stamp.height, srcX, srcY, 0.5),
  };
}

export function pasteTransformedStamp(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  stamp: SpectralStampPatch,
  strength = 1,
  erase = false,
  options: StampTransformOptions = {}
): void {
  const transform: ResolvedStampTransform = {
    scaleX: options.scaleX ?? 1,
    scaleY: options.scaleY ?? 1,
    rotation: options.rotation ?? 0,
    flipX: options.flipX ?? false,
    flipY: options.flipY ?? false,
  };
  const bounds = computeStampBounds(stamp, transform);
  const centerX = Math.floor(bounds.outW / 2);
  const centerY = Math.floor(bounds.outH / 2);
  const prepared = prepareStampTransform(stamp, transform);

  for (let row = 0; row < bounds.outH; row += 1) {
    const relY = row - centerY;
    const dstY = cy - centerY + row;
    for (let col = 0; col < bounds.outW; col += 1) {
      const relX = col - centerX;
      const sample = sampleStampTransformed(stamp, relX, relY, transform, prepared);
      if (sample.amp > 0.001) {
        applyCell(canvas, cx - centerX + col, dstY, sample.amp * strength, erase, sample.grain);
      }
    }
  }
}

/* ── 5. Sculpting, Filtering & Zero-Alloc Morph Tools ─────────────────────────────────────── */

export function applySmudgeDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  dirX: number,
  dirY: number,
  grainValue = 0.5
): void {
  const span = Math.max(2, Math.ceil(radius));
  const minX = Math.max(0, cx - span - 2);
  const minY = Math.max(0, cy - span - 2);
  const maxX = Math.min(canvas.width - 1, cx + span + 2);
  const maxY = Math.min(canvas.height - 1, cy + span + 2);
  const patchW = maxX - minX + 1;
  const patchH = maxY - minY + 1;
  const scratch = acquireScratch(canvas._smudgeScratch, patchW * patchH);
  canvas._smudgeScratch = scratch;
  const ampPatch = scratch.y;
  const grainPatch = scratch.x;

  for (let row = 0; row < patchH; row += 1) {
    const dstRow = row * patchW;
    const srcY = minY + row;
    for (let col = 0; col < patchW; col += 1) {
      const srcX = minX + col;
      ampPatch[dstRow + col] = getCell(canvas, srcX, srcY);
      grainPatch[dstRow + col] = getGrainCell(canvas, srcX, srcY);
    }
  }

  const clampedStrength = Math.max(0, Math.min(1, strength));
  const pullScale = 0.45 + clampedStrength * 1.65;
  const safeRadius = Math.max(1, radius);
  for (let row = 0; row < patchH; row += 1) {
    const dstY = minY + row;
    const dy = dstY - cy;
    for (let col = 0; col < patchW; col += 1) {
      const dstX = minX + col;
      const dx = dstX - cx;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;
      const falloff = Math.pow(1 - dist / safeRadius, 2);
      const sampleX = col - dirX * pullScale * falloff;
      const sampleY = row - dirY * pullScale * falloff;
      const pulledAmp = sampleBilinear(ampPatch, patchW, patchH, sampleX, sampleY, 0);
      const pulledGrain = sampleBilinear(grainPatch, patchW, patchH, sampleX, sampleY, 0.5);
      const prevAmp = ampPatch[row * patchW + col];
      const prevGrain = grainPatch[row * patchW + col];
      const mix = clampedStrength * (0.35 + 0.65 * falloff);
      setCell(canvas, dstX, dstY, prevAmp * (1 - mix) + pulledAmp * mix);
      setGrainCell(
        canvas,
        dstX,
        dstY,
        prevGrain * (1 - mix * 0.8) + (pulledGrain + grainValue) * 0.5 * mix * 0.8
      );
    }
  }
}

export function applyDodgeBurnDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  hardness: number,
  burn: boolean,
  grainValue = 0.5
): void {
  const span = Math.max(1, Math.ceil(radius));
  const safeRadius = Math.max(1, radius);
  for (let dy = -span; dy <= span; dy += 1) {
    for (let dx = -span; dx <= span; dx += 1) {
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;
      const norm = dist / safeRadius;
      const falloff =
        hardness >= 1 ? 1 : Math.exp(-((norm * norm) / (2 * (1 - hardness * 0.9) * 0.16)));
      const x = cx + dx;
      const y = cy + dy;
      const curAmp = getCell(canvas, x, y);
      const curGrain = getGrainCell(canvas, x, y);
      const factor = strength * falloff * 0.75;
      const nextAmp = burn ? curAmp * (1 - factor) : curAmp + (1 - curAmp) * factor;
      setCell(canvas, x, y, nextAmp);
      setGrainCell(canvas, x, y, curGrain * 0.8 + grainValue * 0.2);
    }
  }
}

export function applyBlurSharpenDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  hardness: number,
  sharpen: boolean
): void {
  const span = Math.max(1, Math.ceil(radius));
  const minX = Math.max(0, cx - span - 2);
  const minY = Math.max(0, cy - span - 2);
  const maxX = Math.min(canvas.width - 1, cx + span + 2);
  const maxY = Math.min(canvas.height - 1, cy + span + 2);
  const patchW = maxX - minX + 1;
  const patchH = maxY - minY + 1;
  const scratch = acquireScratch(canvas._blurScratch, patchW * patchH);
  canvas._blurScratch = scratch;
  const ampPatch = scratch.y;
  const grainPatch = scratch.x;

  for (let row = 0; row < patchH; row += 1) {
    const dstRow = row * patchW;
    const srcY = minY + row;
    for (let col = 0; col < patchW; col += 1) {
      const srcX = minX + col;
      ampPatch[dstRow + col] = getCell(canvas, srcX, srcY);
      grainPatch[dstRow + col] = getGrainCell(canvas, srcX, srcY);
    }
  }

  const kernelRadius = Math.max(1, Math.round(1 + radius * 0.15));
  const safeRadius = Math.max(1, radius);
  for (let row = 0; row < patchH; row += 1) {
    const dstY = minY + row;
    const dy = dstY - cy;
    for (let col = 0; col < patchW; col += 1) {
      const dstX = minX + col;
      const dx = dstX - cx;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;

      let ampSum = 0;
      let grainSum = 0;
      let count = 0;
      for (let ky = -kernelRadius; ky <= kernelRadius; ky += 1) {
        const ny = row + ky;
        if (ny < 0 || ny >= patchH) continue;
        const rowOff = ny * patchW;
        for (let kx = -kernelRadius; kx <= kernelRadius; kx += 1) {
          const nx = col + kx;
          if (nx < 0 || nx >= patchW) continue;
          ampSum += ampPatch[rowOff + nx];
          grainSum += grainPatch[rowOff + nx];
          count += 1;
        }
      }

      const centerIdx = row * patchW + col;
      const curAmp = ampPatch[centerIdx];
      const curGrain = grainPatch[centerIdx];
      const avgAmp = count > 0 ? ampSum / count : curAmp;
      const avgGrain = count > 0 ? grainSum / count : curGrain;
      const falloff = Math.pow(1 - dist / safeRadius, 2);
      const blend = strength * (0.25 + 0.75 * falloff);

      if (sharpen) {
        const detail = curAmp - avgAmp;
        const sharpenGain = 0.4 + hardness * 0.9;
        setCell(canvas, dstX, dstY, Math.max(0, Math.min(1, curAmp + detail * blend * sharpenGain * 1.8)));
      } else {
        setCell(canvas, dstX, dstY, curAmp * (1 - blend) + avgAmp * blend);
        setGrainCell(canvas, dstX, dstY, curGrain * (1 - blend * 0.7) + avgGrain * blend * 0.7);
      }
    }
  }
}

export function applyDelaySmearDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  hardness: number,
  erase = false,
  grainValue = 0.5
): void {
  const span = Math.max(1, Math.ceil(radius));
  const tapCount = Math.max(2, Math.min(6, Math.round(2 + hardness * 4)));
  const tapStride = Math.max(1, Math.round(radius * (0.5 + (1 - hardness) * 0.7)));
  const safeRadius = Math.max(1, radius);
  const decayBase = 0.68 - hardness * 0.12;

  for (let dy = -span; dy <= span; dy += 1) {
    for (let dx = -span; dx <= span; dx += 1) {
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;
      const srcX = cx + dx;
      const srcY = cy + dy;
      const curAmp = getCell(canvas, srcX, srcY);
      if (curAmp < 0.015) continue;
      const falloff = Math.pow(1 - dist / safeRadius, 2);
      for (let tap = 1; tap <= tapCount; tap += 1) {
        const dstX = srcX + tap * tapStride;
        const echoAmp = curAmp * strength * falloff * Math.pow(decayBase, tap - 1);
        if (echoAmp < 0.002) continue;
        if (erase) {
          subtractCell(canvas, dstX, srcY, echoAmp * 0.75);
        } else {
          applyCell(canvas, dstX, srcY, echoAmp, false, grainValue);
        }
      }
    }
  }
}

export function applyThresholdBrushDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  threshold: number,
  strength: number,
  liftLow = false,
  grainValue = 0.5
): void {
  const span = Math.max(1, Math.ceil(radius));
  const clampedThresh = Math.max(0.02, Math.min(0.95, threshold));
  const safeRadius = Math.max(1, radius);

  for (let dy = -span; dy <= span; dy += 1) {
    for (let dx = -span; dx <= span; dx += 1) {
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;
      const falloff = Math.pow(1 - dist / safeRadius, 2);
      const x = cx + dx;
      const y = cy + dy;
      const curAmp = getCell(canvas, x, y);
      if (liftLow) {
        if (curAmp > 0 && curAmp < clampedThresh) {
          const boosted = curAmp + (clampedThresh - curAmp) * strength * falloff * 0.8;
          setCell(canvas, x, y, boosted);
          setGrainCell(canvas, x, y, getGrainCell(canvas, x, y) * 0.8 + grainValue * 0.2);
        }
      } else if (curAmp < clampedThresh) {
        const gated = curAmp * Math.max(0, 1 - (0.9 + strength * 0.9) * falloff);
        setCell(canvas, x, y, gated);
      } else {
        setCell(canvas, x, y, Math.min(1, curAmp + (curAmp - clampedThresh) * 0.08 * strength * falloff));
      }
    }
  }
}

export function applySourceTraceDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  hardness: number,
  sourceGrid: Float32Array,
  sourceWidth: number,
  sourceHeight: number,
  sourceEnvelope: Float32Array | null | undefined,
  erase = false,
  grainValue = 0.5
): void {
  if (!sourceGrid.length || sourceWidth <= 0 || sourceHeight <= 0) return;
  const span = Math.max(1, Math.ceil(radius));
  const colScale = (sourceWidth - 1) / Math.max(1, canvas.width - 1);
  const rowScale = (sourceHeight - 1) / Math.max(1, canvas.height - 1);
  const srcCenterCol = (cx / Math.max(1, canvas.width - 1)) * (sourceWidth - 1);

  let weightedRowSum = 0;
  let weightTotal = 0;
  const scanCols = Math.max(1, Math.round(radius * colScale * 1.8));
  const colMin = Math.max(0, Math.floor(srcCenterCol - scanCols));
  const colMax = Math.min(sourceWidth - 1, Math.ceil(srcCenterCol + scanCols));
  for (let col = colMin; col <= colMax; col += 1) {
    const envBoost = 0.7 + (sourceEnvelope ? (sourceEnvelope[col] ?? 0) : 0) * 0.9;
    for (let row = 0; row < sourceHeight; row += 1) {
      const mag = sourceGrid[row * sourceWidth + col] ?? 0;
      if (mag <= 0.002) continue;
      const w = mag * envBoost;
      weightedRowSum += row * w;
      weightTotal += w;
    }
  }

  const centroidCanvasY =
    ((weightTotal > 1e-6 ? weightedRowSum / weightTotal : sourceHeight * 0.5) /
      Math.max(1, sourceHeight - 1)) *
    Math.max(1, canvas.height - 1);
  const rowShift = cy - centroidCanvasY;
  const safeRadius = Math.max(1, radius);

  for (let dy = -span; dy <= span; dy += 1) {
    for (let dx = -span; dx <= span; dx += 1) {
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius) continue;
      const dstX = cx + dx;
      const dstY = cy + dy;
      const falloff =
        hardness >= 1
          ? 1
          : Math.exp(-((dist / safeRadius) ** 2 / (2 * (1 - hardness * 0.88) * 0.18)));
      const sampleCol = srcCenterCol + dx * colScale * (0.75 + hardness * 0.7);
      const sampleRow = (dstY - rowShift) * rowScale;
      const sampledAmp = sampleBilinear(sourceGrid, sourceWidth, sourceHeight, sampleCol, sampleRow, 0);
      if (sampledAmp <= 0.001) continue;
      const envVal = sourceEnvelope
        ? (sourceEnvelope[Math.max(0, Math.min(sourceWidth - 1, Math.round(sampleCol)))] ?? 0)
        : 0;
      const deposit = sampledAmp * strength * (0.28 + 0.72 * falloff) * (0.82 + envVal * 0.65);
      const brightnessNorm = 1 - Math.max(0, Math.min(1, sampleRow / Math.max(1, sourceHeight - 1)));
      const nextGrain = Math.max(
        0,
        Math.min(1, grainValue * 0.45 + brightnessNorm * 0.35 + envVal * 0.18)
      );
      if (erase) {
        subtractCell(canvas, dstX, dstY, deposit * 0.9);
      } else {
        applyCell(canvas, dstX, dstY, deposit, false, nextGrain);
      }
    }
  }
}

export function applyMorphDab(
  canvas: SpectralCanvasState,
  cx: number,
  cy: number,
  radius: number,
  strength: number,
  mode: SpectralMorphMode,
  dirX: number,
  dirY: number
): void {
  const span = Math.max(2, Math.ceil(radius));
  const minX = Math.max(0, cx - span - 2);
  const minY = Math.max(0, cy - span - 2);
  const maxX = Math.min(canvas.width - 1, cx + span + 2);
  const maxY = Math.min(canvas.height - 1, cy + span + 2);
  const patchW = maxX - minX + 1;
  const patchH = maxY - minY + 1;
  const patchSize = patchW * patchH;
  const scratch = acquireScratch(canvas._morphScratch, patchSize);
  canvas._morphScratch = scratch;

  const ampPatch = scratch.y;
  const grainPatch = scratch.x;
  const width = canvas.width;
  const data = canvas.data;
  const grainData = canvas.grainData;

  for (let row = 0; row < patchH; row += 1) {
    const srcOff = (minY + row) * width + minX;
    const dstOff = row * patchW;
    for (let col = 0; col < patchW; col += 1) {
      ampPatch[dstOff + col] = data[srcOff + col];
      grainPatch[dstOff + col] = grainData[srcOff + col];
    }
  }

  const clampedStrength = Math.max(0, Math.min(1, strength));
  const r2 = radius * radius;
  const invR = 1 / Math.max(1, radius);
  const maxCol = patchW - 1;
  const maxRow = patchH - 1;

  for (let row = 0; row < patchH; row += 1) {
    const dstY = minY + row;
    const dy = dstY - cy;
    const dy2 = dy * dy;
    const dstRowOff = dstY * width;
    for (let col = 0; col < patchW; col += 1) {
      const dstX = minX + col;
      const dx = dstX - cx;
      const d2 = dx * dx + dy2;
      if (d2 > r2) continue;

      const linearFalloff = 1 - Math.sqrt(d2) * invR;
      const quadFalloff = linearFalloff * linearFalloff;
      let sampleX = col;
      let sampleY = row;

      if (mode === 'push') {
        sampleX = col - dirX * clampedStrength * quadFalloff;
        sampleY = row - dirY * clampedStrength * quadFalloff;
      } else if (mode === 'pinch' || mode === 'bloat') {
        const radialScale = Math.max(
          0.15,
          mode === 'pinch'
            ? 1 + clampedStrength * quadFalloff * 0.9
            : 1 - clampedStrength * quadFalloff * 0.6
        );
        sampleX = dx * radialScale + cx - minX;
        sampleY = dy * radialScale + cy - minY;
      } else if (mode === 'twirlCW' || mode === 'twirlCCW') {
        const angle = (mode === 'twirlCW' ? -1 : 1) * clampedStrength * quadFalloff * 1.5;
        const cosA = Math.cos(-angle);
        const sinA = Math.sin(-angle);
        sampleX = dx * cosA - dy * sinA + cx - minX;
        sampleY = dx * sinA + dy * cosA + cy - minY;
      }

      let outAmp = 0;
      let outGrain = 0.5;
      if (sampleX >= 0 && sampleX < patchW && sampleY >= 0 && sampleY < patchH) {
        const sx = sampleX | 0;
        const sy = sampleY | 0;
        const sx1 = sx < maxCol ? sx + 1 : maxCol;
        const sy1 = sy < maxRow ? sy + 1 : maxRow;
        const fx = sampleX - sx;
        const fy = sampleY - sy;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;
        const row0 = sy * patchW;
        const row1 = sy1 * patchW;
        outAmp =
          ampPatch[row0 + sx] * w00 +
          ampPatch[row0 + sx1] * w10 +
          ampPatch[row1 + sx] * w01 +
          ampPatch[row1 + sx1] * w11;
        outGrain =
          grainPatch[row0 + sx] * w00 +
          grainPatch[row0 + sx1] * w10 +
          grainPatch[row1 + sx] * w01 +
          grainPatch[row1 + sx1] * w11;
      }

      const idx = dstRowOff + dstX;
      data[idx] = outAmp < 0 ? 0 : outAmp > 1 ? 1 : outAmp;
      grainData[idx] = outGrain < 0 ? 0 : outGrain > 1 ? 1 : outGrain;
    }
  }
}

/* ── 6. Workspace Selection, Project & Custom Stamp Metadata Helpers ──────────────────────── */

export interface SelectionMarqueeInput {
  anchorUnit: number;
  headUnit: number;
  anchorChannelIndex: number;
  headChannelIndex: number;
}

export interface NormalizedSelectionRect {
  startUnit: number;
  endUnit: number;
  startChannelIndex: number;
  endChannelIndex: number;
}

export function normalizeSelectionRect(marquee: SelectionMarqueeInput): NormalizedSelectionRect {
  return {
    startUnit: Math.min(marquee.anchorUnit, marquee.headUnit),
    endUnit: Math.max(marquee.anchorUnit, marquee.headUnit),
    startChannelIndex: Math.min(marquee.anchorChannelIndex, marquee.headChannelIndex),
    endChannelIndex: Math.max(marquee.anchorChannelIndex, marquee.headChannelIndex),
  };
}

export function nextUniqueProjectName(existing: readonly { name: string }[]): string {
  let idx = 1;
  const taken = new Set(existing.map((entry) => entry.name));
  while (taken.has(`Project ${idx}`)) idx += 1;
  return `Project ${idx}`;
}

export interface CarrierIntegralSummary {
  machineId: string;
  bodySourceMode: string;
  presetId: string | null;
  updatedAt: number | null;
}

export function extractCarrierIntegralSummary(snapshot: {
  carrierIntegralSelection?: {
    machineId?: string;
    bodySourceMode?: string;
    presetId?: string | null;
    updatedAt?: unknown;
  } | null;
}): CarrierIntegralSummary | null {
  const sel = snapshot.carrierIntegralSelection;
  if (!sel?.machineId || !sel?.bodySourceMode) return null;
  return {
    machineId: sel.machineId,
    bodySourceMode: sel.bodySourceMode,
    presetId: sel.presetId ?? null,
    updatedAt: typeof sel.updatedAt === 'number' ? sel.updatedAt : null,
  };
}

export function coerceFloat32Array(raw: unknown, fallbackLength?: number): Float32Array {
  if (raw instanceof Float32Array) return raw;
  if (Array.isArray(raw)) {
    const nums: number[] = [];
    for (let i = 0; i < raw.length; i += 1) {
      const v = raw[i];
      if (typeof v === 'number' && Number.isFinite(v)) nums.push(v);
    }
    return new Float32Array(nums);
  }
  if (raw && typeof raw === 'object') {
    const pairs: [number, number][] = [];
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0 && typeof v === 'number' && Number.isFinite(v)) {
        pairs.push([idx, v]);
      }
    }
    if (pairs.length > 0) {
      pairs.sort((a, b) => a[0] - b[0]);
      const out = new Float32Array(pairs.length);
      for (let i = 0; i < pairs.length; i += 1) out[i] = pairs[i][1];
      return out;
    }
  }
  return new Float32Array(Math.max(0, fallbackLength ?? 0));
}

export function cloneStampPatch(patch: SpectralStampPatch): SpectralStampPatch {
  return {
    width: patch.width,
    height: patch.height,
    data: patch.data.slice(),
    grainData: patch.grainData.slice(),
  };
}

export interface PersistedCustomStampRecord {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  width: number;
  height: number;
  data: Float32Array;
  grainData: Float32Array;
}

export interface CustomStampEntry {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  width: number;
  height: number;
  stamp: SpectralStampPatch;
}

export function hydrateCustomStampEntry(record: PersistedCustomStampRecord): CustomStampEntry {
  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    width: record.width,
    height: record.height,
    stamp: {
      width: record.width,
      height: record.height,
      data: record.data.slice(),
      grainData: record.grainData.slice(),
    },
  };
}

export function serializeCustomStampEntry(entry: CustomStampEntry): PersistedCustomStampRecord {
  return {
    id: entry.id,
    name: entry.name,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    width: entry.width,
    height: entry.height,
    data: entry.stamp.data.slice(),
    grainData: entry.stamp.grainData.slice(),
  };
}
