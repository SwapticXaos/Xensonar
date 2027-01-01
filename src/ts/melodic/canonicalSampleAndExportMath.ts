/* Pure melodic sample envelope, warp, loop-seam, crossfade, tempo & snap math.
 * Extracted from src/rooms/03_canonical_melodic_samples_and_export.js.
 * Zero DOM, zero WebAudio, zero `any`. */

export interface SpectralGridLike {
  readonly width: number;
  readonly height: number;
  readonly data: ArrayLike<number>;
}

export interface DrawnWarpProfileResult {
  readonly timeOffsetsSec: Float32Array;
  readonly pitchSemitones: Float32Array;
  readonly rangeStartSec: number;
  readonly rangeDurationSec: number;
}

export interface MaterialTempoLike {
  readonly bpm?: number | null;
  readonly intendedLoopDurationSec?: number | null;
  readonly durationSec?: number | null;
  readonly bars?: number | null;
}

export interface SnappedLoopRange {
  readonly start: number;
  readonly end: number;
  readonly bars: number;
}

const SMOOTH_5_WEIGHTS = [1, 2, 3, 2, 1] as const;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function computeDrawnGainProfile(
  grid: SpectralGridLike,
  baseline: Float32Array | null | undefined,
): Float32Array | null {
  if (!baseline || baseline.length < grid.data.length) return null;
  const baseSlice = baseline.subarray(0, grid.data.length);
  const raw = new Float32Array(grid.width);
  let hasAttenuation = false;
  for (let col = 0; col < grid.width; col += 1) {
    let baseSum = 0;
    let curSum = 0;
    for (let row = 0; row < grid.height; row += 1) {
      const idx = row * grid.width + col;
      const baseVal = Math.max(0, baseSlice[idx] ?? 0);
      if (baseVal <= 5e-4) continue;
      const curVal = Math.max(0, Math.min(baseVal, grid.data[idx] ?? 0));
      baseSum += baseVal;
      curSum += curVal;
    }
    let ratio = baseSum > 5e-4 ? clamp01(curSum / baseSum) : 1;
    ratio = ratio > 0.992 ? 1 : Math.pow(ratio, 1.2);
    raw[col] = ratio;
    if (ratio < 0.999) hasAttenuation = true;
  }
  if (!hasAttenuation) return null;
  const out = new Float32Array(grid.width);
  const radius = 2;
  for (let col = 0; col < grid.width; col += 1) {
    let weightedSum = 0;
    let weightTotal = 0;
    let localMin = raw[col] ?? 1;
    for (let offset = -radius; offset <= radius; offset += 1) {
      const idx = col + offset;
      if (idx < 0 || idx >= grid.width) continue;
      const weight = SMOOTH_5_WEIGHTS[offset + radius] ?? 1;
      const val = raw[idx] ?? 1;
      weightedSum += val * weight;
      weightTotal += weight;
      localMin = Math.min(localMin, val);
    }
    const avg = weightTotal > 0 ? weightedSum / weightTotal : (raw[col] ?? 1);
    out[col] = clamp01(Math.min(avg, localMin + 0.08));
  }
  return out;
}

export function smoothFloat32Array5Tap(values: Float32Array): Float32Array {
  if (!values.length) return values;
  const radius = 2;
  const out = new Float32Array(values.length);
  for (let idx = 0; idx < values.length; idx += 1) {
    let weightedSum = 0;
    let weightTotal = 0;
    for (let offset = -radius; offset <= radius; offset += 1) {
      const pos = idx + offset;
      if (pos < 0 || pos >= values.length) continue;
      const weight = SMOOTH_5_WEIGHTS[offset + radius] ?? 1;
      weightedSum += (values[pos] ?? 0) * weight;
      weightTotal += weight;
    }
    out[idx] = weightTotal > 0 ? weightedSum / weightTotal : (values[idx] ?? 0);
  }
  return out;
}

export function computeDrawnWarpProfile(
  timeGrid: Float32Array | null | undefined,
  pitchGrid: Float32Array | null | undefined,
  rangeStartSec: number,
  rangeDurationSec: number,
): DrawnWarpProfileResult | null {
  if (
    !timeGrid ||
    !pitchGrid ||
    !timeGrid.length ||
    timeGrid.length !== pitchGrid.length ||
    rangeDurationSec <= 1e-4
  ) {
    return null;
  }
  const smoothTime = smoothFloat32Array5Tap(timeGrid);
  const smoothPitch = smoothFloat32Array5Tap(pitchGrid);
  const denom = Math.max(1, smoothTime.length - 1);
  const timeOffsetsSec = new Float32Array(smoothTime.length);
  const pitchSemitones = new Float32Array(smoothPitch.length);
  let active = false;
  for (let i = 0; i < smoothTime.length; i += 1) {
    const dt = (smoothTime[i] / denom) * rangeDurationSec;
    const dp = Math.max(-12, Math.min(12, smoothPitch[i] ?? 0));
    timeOffsetsSec[i] = Math.abs(dt) < 6e-4 ? 0 : dt;
    pitchSemitones[i] = Math.abs(dp) < 0.08 ? 0 : dp;
    if (Math.abs(timeOffsetsSec[i]) > 6e-4 || Math.abs(pitchSemitones[i]) > 0.08) {
      active = true;
    }
  }
  return active
    ? { timeOffsetsSec, pitchSemitones, rangeStartSec, rangeDurationSec }
    : null;
}

export function blendAndNormalizeChannels(
  baseChannels: readonly Float32Array[],
  overlayChannels: readonly Float32Array[],
  outChannels: readonly Float32Array[],
  amount: number,
): void {
  const clamped = Math.max(0, Math.min(0.45, amount));
  const baseWeight = Math.sqrt(1 - clamped);
  const overlayWeight = Math.sqrt(clamped) * 0.78;
  let peak = 0;
  for (let ch = 0; ch < outChannels.length; ch += 1) {
    const base = baseChannels[ch];
    const overlay = overlayChannels[Math.min(ch, overlayChannels.length - 1)];
    const out = outChannels[ch];
    if (!base || !out) continue;
    const outMax = Math.max(1, out.length - 1);
    const overLen = overlay ? overlay.length : 0;
    const overMax = Math.max(0, overLen - 1);
    for (let i = 0; i < out.length; i += 1) {
      const overSample =
        overLen > 0
          ? overlay[Math.min(overMax, Math.floor((i / outMax) * overMax))]
          : 0;
      const mixed = base[i] * baseWeight + overSample * overlayWeight;
      out[i] = mixed;
      const abs = Math.abs(mixed);
      if (abs > peak) peak = abs;
    }
  }
  if (peak > 0.98) {
    const scale = 0.98 / peak;
    for (let ch = 0; ch < outChannels.length; ch += 1) {
      const out = outChannels[ch];
      for (let i = 0; i < out.length; i += 1) out[i] *= scale;
    }
  }
}

export function computeLoopSeamScore(
  monoSamples: ArrayLike<number>,
  sampleRate: number,
  startSec: number,
  durationSec: number,
): number {
  const startIdx = Math.max(0, Math.floor(startSec * sampleRate));
  const span = Math.max(1, Math.floor(durationSec * sampleRate));
  const endIdx = Math.min(monoSamples.length, startIdx + span);
  const frameCount = Math.max(1, endIdx - startIdx);
  const winLen = Math.max(
    32,
    Math.min(Math.floor(sampleRate * 0.03), Math.max(32, Math.floor(frameCount * 0.12))),
  );
  let diffSq = 0;
  let energySum = 0;
  let count = 0;
  for (
    let i = 0;
    i < winLen && startIdx + i < endIdx && endIdx - winLen + i >= startIdx;
    i += 1
  ) {
    const a = monoSamples[startIdx + i] ?? 0;
    const b = monoSamples[endIdx - winLen + i] ?? 0;
    const d = a - b;
    diffSq += d * d;
    energySum += (a * a + b * b) * 0.5;
    count += 1;
  }
  if (count === 0) return 0;
  const rmsDiff = Math.sqrt(diffSq / count);
  const rmsSig = Math.sqrt(Math.max(1e-8, energySum / count));
  return clamp01(1 - rmsDiff / Math.max(0.02, rmsSig * 1.15));
}

export function computeLoopCrossfadeSamples(
  frameCount: number,
  sampleRate: number,
  crossfadeMs = 24,
): number {
  return Math.max(
    16,
    Math.min(Math.floor(frameCount * 0.12), Math.floor(sampleRate * (crossfadeMs / 1000))),
  );
}

export function copyAndCrossfadeLoopChannel(
  dst: Float32Array,
  src: ArrayLike<number>,
  startSample: number,
  frameCount: number,
  fadeSamples: number,
): void {
  for (let i = 0; i < frameCount; i += 1) {
    dst[i] = src[startSample + i] ?? 0;
  }
  if (fadeSamples * 2 >= frameCount) return;
  for (let i = 0; i < fadeSamples; i += 1) {
    const t = fadeSamples <= 1 ? 1 : i / (fadeSamples - 1);
    const tailIdx = frameCount - fadeSamples + i;
    const headVal = dst[i] ?? 0;
    const tailVal = dst[tailIdx] ?? 0;
    dst[i] = headVal * (1 - t) + tailVal * t;
    dst[tailIdx] = tailVal * (1 - t) + headVal * t;
  }
}

export function computeMaterialLoopTempoBpm(
  entry: MaterialTempoLike,
  beatsPerBar = 4,
): number {
  const ownBpm =
    Number.isFinite(entry.bpm) && (entry.bpm as number) > 0 ? Number(entry.bpm) : null;
  const loopDur =
    Number.isFinite(entry.intendedLoopDurationSec) && (entry.intendedLoopDurationSec ?? 0) > 0
      ? Number(entry.intendedLoopDurationSec)
      : Number.isFinite(entry.durationSec) && (entry.durationSec ?? 0) > 0
        ? Number(entry.durationSec)
        : null;
  if (loopDur && loopDur > 0 && Number.isFinite(entry.bars) && (entry.bars as number) > 0) {
    const computed =
      (Math.max(1, entry.bars as number) * Math.max(1, beatsPerBar) * 60) / loopDur;
    if (Number.isFinite(computed) && computed > 0) return computed;
  }
  return ownBpm ?? 108;
}

export function computeMaterialLoopDurationSec(
  entry: Pick<MaterialTempoLike, 'intendedLoopDurationSec' | 'bars'>,
  bpm: number,
  beatsPerBar = 4,
): number {
  if (
    Number.isFinite(entry.intendedLoopDurationSec) &&
    (entry.intendedLoopDurationSec ?? 0) > 0
  ) {
    return Math.max(0.01, Number(entry.intendedLoopDurationSec));
  }
  return Math.max(
    0.01,
    (Math.max(1, Number(entry.bars) || 0) * Math.max(1, beatsPerBar) * 60) /
      Math.max(40, bpm),
  );
}

export function computeScaledSamplePlaybackDuration(
  currentDurationSec: number,
  oldUnits: number,
  newUnits: number,
): number {
  const prevU = Math.max(0.125, Number(oldUnits) || 0.125);
  const nextU = Math.max(0.125, Number(newUnits) || 0.125);
  const curDur = Math.max(0.005, Number(currentDurationSec) || 0.005);
  return Math.max(0.005, curDur * (nextU / prevU));
}

export function computeBarSnappedLoopRange(
  startSec: number,
  endSec: number,
  bpm: number,
  downbeatOffset: number,
  totalDurationSec: number,
): SnappedLoopRange {
  const barSec = (60 / bpm) * 4;
  const rawBars = (endSec - startSec) / barSec;
  const bars = Math.max(1, Math.round(rawBars));
  const alignedStart = Math.round((startSec - downbeatOffset) / barSec) * barSec + downbeatOffset;
  const alignedEnd = alignedStart + bars * barSec;
  return {
    start: Math.max(0, alignedStart),
    end: Math.min(totalDurationSec, alignedEnd),
    bars,
  };
}

export function clampBarCount(bars: number): number {
  return Math.max(1, Math.min(8, Math.round(bars)));
}

export function findNearestCandidateWithinTolerance(
  candidates: readonly number[],
  target: number,
  tolerance: number,
): number {
  let best = target;
  let bestDist = tolerance;
  for (const value of candidates) {
    const dist = Math.abs(value - target);
    if (dist <= bestDist) {
      bestDist = dist;
      best = value;
    }
  }
  return best;
}
