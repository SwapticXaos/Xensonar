/* Pure loop-seam similarity, cut-softness, tempo-repair search, selection snapshot,
 * and status-message math for Forge Material Intake (src/rooms/02c_lab_raw_audio_and_intake.js).
 * Zero DOM, zero WebAudio, zero Canvas2D, zero `any`. */

import type { BeforeRepair, IntakeSelection, LoopCorrection, TempoRepair } from './materialIntake';
import type { SecondsRange } from '../wave/editorAndPaint';
import type { TaktometerPatch } from '../wave/meterReading';

export interface TempoSearchBounds {
  startSec: number;
  endSec: number;
}

export interface LoopEndCutResult {
  candidate: SecondsRange;
  seam: number;
  softness: number;
  fitScore: number;
}

export interface TempoGuessSummary {
  bpm: number;
  confidence: number;
}

export type ClampRangeFn = (startSec: number, durationSec: number) => SecondsRange;
export type SnapZeroCrossingFn = (samples: Float32Array, index: number, radius: number) => number;

export function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function clampIntakeBars(value: number): number {
  return Math.max(1, Math.min(8, Math.round(value)));
}

export function isPositiveFinite(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function clampIntakeTempo(value: number): number {
  return Math.max(50, Math.min(220, value));
}

export function measureLoopSeamSimilarity(
  monoSamples: Float32Array,
  sampleRate: number,
  startSec: number,
  durationSec: number
): number {
  const startIdx = Math.max(0, Math.floor(startSec * sampleRate));
  const length = Math.max(1, Math.floor(durationSec * sampleRate));
  const endIdx = Math.min(monoSamples.length, startIdx + length);
  const actualLen = Math.max(1, endIdx - startIdx);
  const windowLen = Math.max(
    32,
    Math.min(Math.floor(sampleRate * 0.03), Math.max(32, Math.floor(actualLen * 0.12)))
  );
  let diffSum = 0;
  let energySum = 0;
  let count = 0;
  for (let i = 0; i < windowLen && startIdx + i < endIdx && endIdx - windowLen + i >= startIdx; i += 1) {
    const head = monoSamples[startIdx + i] ?? 0;
    const tail = monoSamples[endIdx - windowLen + i] ?? 0;
    const delta = head - tail;
    diffSum += delta * delta;
    energySum += (head * head + tail * tail) * 0.5;
    count += 1;
  }
  if (count === 0) return 0;
  const diffRms = Math.sqrt(diffSum / count);
  const refRms = Math.sqrt(Math.max(1e-8, energySum / count));
  return clampUnit(1 - diffRms / Math.max(0.02, refRms * 1.15));
}

export function measureLocalRms(samples: Float32Array, centerIndex: number, radius: number): number {
  const lo = Math.max(0, centerIndex - radius);
  const hi = Math.min(samples.length, centerIndex + radius);
  if (hi <= lo) return 0;
  let sum = 0;
  for (let i = lo; i < hi; i += 1) {
    const v = samples[i] ?? 0;
    sum += v * v;
  }
  return Math.sqrt(sum / Math.max(1, hi - lo));
}

export function measureCutSoftness(monoSamples: Float32Array, sampleRate: number, sec: number): number {
  const idx = Math.max(1, Math.min(monoSamples.length - 2, Math.floor(sec * sampleRate)));
  const radius = Math.max(16, Math.floor(sampleRate * 0.008));
  const amp = Math.abs(monoSamples[idx] ?? 0);
  const leftRms = measureLocalRms(monoSamples, idx - radius, radius);
  const rightRms = measureLocalRms(monoSamples, idx + radius, radius);
  const balance = 1 - Math.min(1, Math.abs(leftRms - rightRms) / Math.max(0.005, Math.max(leftRms, rightRms)));
  return clampUnit((1 - Math.min(1, amp / 0.45)) * 0.6 + balance * 0.4);
}

export function computeTempoSearchBounds(
  startSec: number,
  durationSec: number,
  originalDuration: number,
  detailViewport?: SecondsRange | null
): TempoSearchBounds {
  const viewStart = detailViewport?.startSec ?? startSec;
  const viewEnd = detailViewport ? detailViewport.startSec + detailViewport.durationSec : startSec + durationSec;
  const pad = Math.max(0.2, durationSec * 0.35);
  const lo = Math.max(0, Math.min(startSec, viewStart) - pad);
  const hi = Math.min(originalDuration, Math.max(startSec + durationSec, viewEnd) + pad);
  return { startSec: lo, endSec: Math.max(lo + 0.5, hi) };
}

export function buildCandidateBarCounts(bars: number): number[] {
  const list = [bars];
  if (bars > 1) list.push(bars - 1);
  if (bars < 8) list.push(bars + 1);
  if (bars % 2 === 0 && bars / 2 >= 1) list.push(bars / 2);
  if (bars * 2 <= 8) list.push(bars * 2);
  return Array.from(new Set(list.map(clampIntakeBars)));
}

export function findBestLoopEndCut(
  monoSamples: Float32Array,
  sampleRate: number,
  originalDuration: number,
  startSec: number,
  durationSec: number,
  targetDurationSec: number,
  beatSec: number,
  clampRange: ClampRangeFn,
  snapZeroCrossing: SnapZeroCrossingFn
): LoopEndCutResult {
  const baseRange = clampRange(startSec, targetDurationSec);
  const baseEnd = baseRange.startSec + baseRange.durationSec;
  const origEnd = startSec + durationSec;
  const searchRadiusSec = Math.max(
    0.035,
    Math.min(0.22, beatSec * 0.22),
    Math.min(0.25, Math.abs(targetDurationSec - durationSec) + beatSec * 0.12)
  );
  const steps = 32;
  const snapRadius = Math.max(8, Math.floor(sampleRate * 0.015));
  let best = baseRange;
  let bestScore = -Infinity;

  for (let step = -steps; step <= steps; step += 1) {
    const probeEnd = Math.max(
      baseRange.startSec + 0.08,
      Math.min(originalDuration, baseEnd + (step / steps) * searchRadiusSec)
    );
    const snappedIdx = snapZeroCrossing(monoSamples, Math.floor(probeEnd * sampleRate), snapRadius);
    const snappedDur = Math.max(0.08, snappedIdx / sampleRate - baseRange.startSec);
    const candidate = clampRange(baseRange.startSec, snappedDur);
    const candEnd = candidate.startSec + candidate.durationSec;
    const seam = measureLoopSeamSimilarity(monoSamples, sampleRate, candidate.startSec, candidate.durationSec);
    const softness = measureCutSoftness(monoSamples, sampleRate, candEnd);
    const targetFit = 1 - Math.min(1, Math.abs(candidate.durationSec - targetDurationSec) / Math.max(0.08, beatSec * 0.55));
    const origFit = 1 - Math.min(1, Math.abs(candEnd - origEnd) / Math.max(0.08, beatSec * 0.75));
    const centerBias = 1 - Math.abs(step) / (steps + 1);
    const score = targetFit * 0.42 + origFit * 0.31 + softness * 0.11 + seam * 0.1 + centerBias * 0.06;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return {
    candidate: best,
    seam: measureLoopSeamSimilarity(monoSamples, sampleRate, best.startSec, best.durationSec),
    softness: measureCutSoftness(monoSamples, sampleRate, best.startSec + best.durationSec),
    fitScore: Math.max(0, bestScore)
  };
}

export function computeTempoLoopRepair(
  monoSamples: Float32Array,
  sampleRate: number,
  originalDuration: number,
  startSec: number,
  durationSec: number,
  tempoGuess: TempoGuessSummary,
  meter: Partial<TaktometerPatch> | null | undefined,
  clampRange: ClampRangeFn,
  snapZeroCrossing: SnapZeroCrossingFn
): TempoRepair {
  const guessedBpm = clampIntakeTempo(Math.round(tempoGuess.bpm));
  const meterBars = isPositiveFinite(meter?.bars) ? clampIntakeBars(meter.bars) : null;
  const inferredBars = Math.max(1, Math.round(durationSec / Math.max(0.001, (60 / guessedBpm) * 4)));
  const targetBars = meterBars ?? clampIntakeBars(inferredBars);
  const meterBpm = isPositiveFinite(meter?.bpm) ? clampIntakeTempo(Math.round(meter.bpm)) : null;
  const impliedBpm = clampIntakeTempo((targetBars * 240) / Math.max(0.25, durationSec));
  const resolvedBpm =
    meterBpm ??
    clampIntakeTempo(
      tempoGuess.confidence >= 0.45 ? guessedBpm * 0.7 + impliedBpm * 0.3 : impliedBpm * 0.72 + guessedBpm * 0.28
    );
  const beatSec = 60 / Math.max(1, resolvedBpm);
  const barOptions = meterBars ? [targetBars] : buildCandidateBarCounts(targetBars);

  const candidates = barOptions
    .map((bars) => {
      const wantedDur = Math.max(0.25, Math.min(originalDuration, bars * beatSec * 4));
      const cut = findBestLoopEndCut(
        monoSamples,
        sampleRate,
        originalDuration,
        startSec,
        durationSec,
        wantedDur,
        beatSec,
        clampRange,
        snapZeroCrossing
      );
      const targetFit = 1 - Math.min(1, Math.abs(cut.candidate.durationSec - wantedDur) / Math.max(0.08, beatSec * 0.55));
      const origFit = 1 - Math.min(1, Math.abs(cut.candidate.durationSec - durationSec) / Math.max(0.12, durationSec * 0.28));
      const fitScore = clampUnit(cut.fitScore * 0.46 + targetFit * 0.24 + origFit * 0.24 + tempoGuess.confidence * 0.06);
      return {
        bars,
        bpm: Math.round(resolvedBpm),
        startSec,
        durationSec: cut.candidate.durationSec,
        confidence: clampUnit(
          tempoGuess.confidence * 0.34 + cut.seam * 0.12 + cut.softness * 0.14 + targetFit * 0.22 + origFit * 0.18
        ),
        fitScore
      };
    })
    .sort((a, b) =>
      a.bars === targetBars && b.bars !== targetBars
        ? -1
        : b.bars === targetBars && a.bars !== targetBars
          ? 1
          : b.fitScore !== a.fitScore
            ? b.fitScore - a.fitScore
            : Math.abs(a.durationSec - durationSec) - Math.abs(b.durationSec - durationSec)
    );

  return {
    primary: candidates.find((c) => c.bars === targetBars) ?? candidates[0],
    candidates: candidates.slice(0, 4)
  };
}

export function stripFileExtensionLabel(label: string): string {
  return label.replace(/\.[^.]+$/, '').trim() || 'material';
}

export function buildInitialIntakeSelection(
  durationSec: number,
  maxViewportSec: number,
  defaultLoopSec: number
): IntakeSelection {
  const viewportDur = Math.min(durationSec, Math.max(4, maxViewportSec));
  const loopDur = Math.min(viewportDur, Math.max(0.5, Math.min(defaultLoopSec, durationSec)));
  return {
    detailViewport: { startSec: 0, durationSec: viewportDur },
    fineLoopRange: { startSec: 0, durationSec: loopDur }
  };
}

export function cloneIntakeSelection(selection: IntakeSelection): IntakeSelection {
  return {
    detailViewport: { ...selection.detailViewport },
    fineLoopRange: { ...selection.fineLoopRange }
  };
}

export function buildBeforeRepairSnapshot(
  selection: IntakeSelection,
  repairResult: LoopCorrection | null
): BeforeRepair {
  return {
    selection: cloneIntakeSelection(selection),
    repairResult
  };
}

export function rangeEndSec(range: SecondsRange): number {
  return range.startSec + range.durationSec;
}

export function formatLoopCorrectedMessage(
  repair: LoopCorrection,
  meter?: Partial<TaktometerPatch> | null
): string {
  const bars = meter?.bars ?? repair.primary.bars;
  const bpm = meter?.bpm ?? repair.primary.bpm;
  return `Loop corrected: start remains at ${repair.primary.startSec.toFixed(2)}s, end was set to ${rangeEndSec(repair.primary).toFixed(2)}s. Working meter remains at ${bars} bars and ${bpm} BPM.`;
}

export function formatAlternativeAppliedMessage(range: SecondsRange): string {
  return `Alternative applied: start remains at ${range.startSec.toFixed(2)}s · end ${rangeEndSec(range).toFixed(2)}s. Working meter remains unchanged.`;
}

export function buildSendTargetMessages(targetLabel: string): { success: string; failure: string } {
  return {
    success: `The raw loop was set to ${targetLabel}.`,
    failure: `Sending the raw loop to ${targetLabel} failed.`
  };
}
