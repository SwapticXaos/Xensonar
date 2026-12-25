/**
 * TS-MOD-22: Melodic Sample Pitch Estimation, Metadata Projection & Playback Freshness Math
 *
 * Extracted from `src/runtime/instrument/03_selection_and_recording_tools.js`
 * (`kj`, `bee`, `yee`, `Xp`, `ms`, `fw`, `Pj`, `Ree`, `FF`, `Iee`).
 *
 * Pure audio-buffer mono mixdown, autocorrelation + DFT fallback pitch estimation,
 * sample metadata projection, decoded PCM byte accounting, playback onset freshness
 * policy, and sample instrument reference parsing.
 *
 * Zero DOM/window globals; compiled to `__XenTs_melodicSampleMath`.
 */

import type { AudioSeconds, FrequencyHz, Milliseconds, SampleRateHz } from '../core/units';
import type { LocalFieldInterpreterKind, LocalFieldState } from './localFieldCurves';

export interface MonoMixdownAudioBufferLike {
  readonly length: number;
  readonly sampleRate: SampleRateHz | number;
  readonly numberOfChannels: number;
  getChannelData(channel: number): ArrayLike<number>;
}

export interface SampleBaseHzDescriptor {
  readonly baseHz: FrequencyHz | number | null;
  readonly baseHzSource?: string | null;
}

export interface SampleMetadataInput {
  readonly id: string;
  readonly name: string;
  readonly baseHz: FrequencyHz | number | null;
  readonly baseHzSource?: string | null;
  readonly durationSec: AudioSeconds | number;
  readonly createdAt: number;
  readonly sizeBytes: number;
  readonly tempoPitchLinked: boolean;
  readonly playbackDurationSec: AudioSeconds | number | null;
  readonly volumeEnvelope?: Partial<LocalFieldState> | null;
  readonly pitchEnvelope?: Partial<LocalFieldState> | null;
  readonly origin?: string | null;
  readonly sourcePackageId?: string | null;
  readonly syncState?: string | null;
  readonly contentHash?: string | null;
}

export interface SampleMetadataProjection {
  readonly id: string;
  readonly name: string;
  readonly baseHz: FrequencyHz | number | null;
  readonly baseHzSource: string | null;
  readonly durationSec: AudioSeconds | number;
  readonly createdAt: number;
  readonly sizeBytes: number;
  readonly tempoPitchLinked: boolean;
  readonly playbackDurationSec: AudioSeconds | number | null;
  readonly volumeEnvelope: LocalFieldState | null;
  readonly pitchEnvelope: LocalFieldState | null;
  readonly origin: string;
  readonly sourcePackageId: string | null;
  readonly syncState: string;
  readonly contentHash: string | null;
}

export interface DecodedAudioEntryLike {
  readonly buffer: {
    readonly length: number;
    readonly numberOfChannels: number;
  };
}

export interface PlaybackFreshnessInput {
  readonly ctx: {
    readonly state: string;
    readonly currentTime: AudioSeconds | number;
  };
  readonly scheduledStartTime?: AudioSeconds | number | null;
  readonly maxScheduledLatenessSec?: AudioSeconds | number;
  readonly requestedAtMs: Milliseconds | number;
  readonly maxWallAgeMs?: Milliseconds | number;
  readonly requestedAudioTime?: AudioSeconds | number | null;
  readonly maxAudioAgeSec?: AudioSeconds | number;
}

export interface PlaybackFreshnessResult {
  readonly fresh: boolean;
  readonly reason:
    | 'context-not-running'
    | 'scheduled-onset-stale'
    | 'wall-clock-stale'
    | 'audio-clock-stale'
    | 'fresh';
}

export type LocalFieldSanitizerFn = (
  field: Partial<LocalFieldState> | null | undefined
) => LocalFieldState;

function resolveLocalFieldSanitizer(custom?: LocalFieldSanitizerFn): LocalFieldSanitizerFn | null {
  if (typeof custom === 'function') return custom;
  const mod = (globalThis as { __XenTs_localFieldCurves?: { sanitizeLocalField?: LocalFieldSanitizerFn } })
    .__XenTs_localFieldCurves;
  return typeof mod?.sanitizeLocalField === 'function' ? mod.sanitizeLocalField : null;
}

/** Legacy `kj` */
export function mixdownBufferToMonoSlice(buffer: MonoMixdownAudioBufferLike): Float32Array {
  const length = Math.min(buffer.length, Math.floor(buffer.sampleRate * 1.5));
  const mono = new Float32Array(length);
  const channels = Math.max(1, buffer.numberOfChannels);
  for (let ch = 0; ch < channels; ch += 1) {
    const channelData = buffer.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      mono[i] += (channelData[i] ?? 0) / channels;
    }
  }
  return mono;
}

/** Legacy `bee` */
export function estimatePitchAutocorrelation(
  samples: Float32Array,
  sampleRate: SampleRateHz | number
): number | null {
  const length = samples.length;
  if (length < 32) return null;
  let rms = 0;
  for (let i = 0; i < length; i += 1) {
    rms += samples[i] * samples[i];
  }
  rms = Math.sqrt(rms / length);
  if (rms < 0.01) return null;

  let start = 0;
  let end = length - 1;
  while (start < length && Math.abs(samples[start]) < 0.02) start += 1;
  while (end > start && Math.abs(samples[end]) < 0.02) end -= 1;

  const trimmed = samples.slice(start, end + 1);
  if (trimmed.length < 32) return null;

  const minLag = Math.max(8, Math.floor(sampleRate / 1200));
  const maxLag = Math.min(trimmed.length - 1, Math.ceil(sampleRate / 40));
  let bestLag = -1;
  let bestScore = -Infinity;
  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let correlation = 0;
    for (let i = 0; i < trimmed.length - lag; i += 1) {
      correlation += trimmed[i] * trimmed[i + lag];
    }
    if (correlation > bestScore) {
      bestScore = correlation;
      bestLag = lag;
    }
  }
  if (bestLag <= 0) return null;
  const hz = sampleRate / bestLag;
  return !Number.isFinite(hz) || hz < 30 || hz > 4000 ? null : hz;
}

/** Legacy `yee` */
export function estimatePitchDftFallback(buffer: MonoMixdownAudioBufferLike): number | null {
  const mono = mixdownBufferToMonoSlice(buffer);
  const fftSize = 1 << Math.min(15, Math.max(11, Math.floor(Math.log2(mono.length))));
  const windowed = mono.slice(0, fftSize);
  if (windowed.length < 1024) return null;

  let peakBin = -1;
  let peakPower = 0;
  const binHz = buffer.sampleRate / 2 / (windowed.length / 2);
  for (let bin = 1; bin < windowed.length / 2; bin += 1) {
    const hz = bin * binHz;
    if (hz < 30 || hz > 4000) continue;
    let real = 0;
    let imag = 0;
    for (let i = 0; i < windowed.length; i += 1) {
      const phase = (2 * Math.PI * bin * i) / windowed.length;
      real += windowed[i] * Math.cos(phase);
      imag -= windowed[i] * Math.sin(phase);
    }
    const power = real * real + imag * imag;
    if (power > peakPower) {
      peakPower = power;
      peakBin = bin;
    }
  }
  return peakBin > 0 ? peakBin * binHz : null;
}

/** Legacy `Xp` */
export function formatBaseHzLabel(sample: SampleBaseHzDescriptor): string {
  if (sample.baseHz == null) return 'estimated pitch base not yet determined';
  if (sample.baseHzSource === 'manual') {
    return `gesetzter Pitchanker ${sample.baseHz.toFixed(1)} Hz`;
  }
  return `estimated pitch base ${sample.baseHz.toFixed(1)} Hz`;
}

/** Legacy `ms` */
export function normalizeEnvelopeForKind(
  envelope: Partial<LocalFieldState> | null | undefined,
  interpreterKind: LocalFieldInterpreterKind,
  sanitizeFn?: LocalFieldSanitizerFn
): LocalFieldState | null {
  if (!envelope) return null;
  const sanitize = resolveLocalFieldSanitizer(sanitizeFn);
  if (!sanitize) {
    throw new Error('LocalField sanitizer is unavailable for normalizeEnvelopeForKind');
  }
  const normalized = sanitize(envelope);
  normalized.interpreterKind = interpreterKind;
  return sanitize(normalized);
}

/** Legacy `fw` */
export function projectSampleMetadata(
  record: SampleMetadataInput,
  sanitizeFn?: LocalFieldSanitizerFn
): SampleMetadataProjection {
  return {
    id: record.id,
    name: record.name,
    baseHz: record.baseHz,
    baseHzSource: record.baseHzSource ?? (record.baseHz != null ? 'estimated' : null),
    durationSec: record.durationSec,
    createdAt: record.createdAt,
    sizeBytes: record.sizeBytes,
    tempoPitchLinked: record.tempoPitchLinked,
    playbackDurationSec: record.playbackDurationSec,
    volumeEnvelope: normalizeEnvelopeForKind(record.volumeEnvelope ?? null, 'dynamic-fade', sanitizeFn),
    pitchEnvelope: normalizeEnvelopeForKind(record.pitchEnvelope ?? null, 'pitch-elastic', sanitizeFn),
    origin: record.origin ?? 'browserLocal',
    sourcePackageId: record.sourcePackageId ?? null,
    syncState: record.syncState ?? 'localOnly',
    contentHash: record.contentHash ?? null,
  };
}

/** Legacy `Pj` */
export function createSampleId(): string {
  return `sample-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Legacy `Ree` */
export function estimateDecodedAudioBytes(entry: DecodedAudioEntryLike): number {
  const buffer = entry.buffer;
  const length = Number.isFinite(buffer.length) ? Math.max(0, buffer.length) : 0;
  const channels = Number.isFinite(buffer.numberOfChannels)
    ? Math.max(1, buffer.numberOfChannels)
    : 1;
  return length * channels * Float32Array.BYTES_PER_ELEMENT;
}

/** Legacy `MS` */
export function readMonotonicClockMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/** Legacy `FF` */
export function evaluatePlaybackRequestFreshness(
  input: PlaybackFreshnessInput,
  nowMs: number = readMonotonicClockMs()
): PlaybackFreshnessResult {
  if (input.ctx.state !== 'running') {
    return { fresh: false, reason: 'context-not-running' };
  }
  const scheduled = Number.isFinite(input.scheduledStartTime ?? NaN)
    ? Number(input.scheduledStartTime)
    : null;
  if (scheduled !== null && input.ctx.currentTime - scheduled > (input.maxScheduledLatenessSec ?? 0.04)) {
    return { fresh: false, reason: 'scheduled-onset-stale' };
  }
  if (scheduled === null && nowMs - input.requestedAtMs > (input.maxWallAgeMs ?? 48)) {
    return { fresh: false, reason: 'wall-clock-stale' };
  }
  if (
    Number.isFinite(input.requestedAudioTime ?? NaN) &&
    input.ctx.currentTime - Number(input.requestedAudioTime) > (input.maxAudioAgeSec ?? 0.08)
  ) {
    return { fresh: false, reason: 'audio-clock-stale' };
  }
  return { fresh: true, reason: 'fresh' };
}

const SAMPLE_INSTRUMENT_PREFIXES = [
  'resident-elastic-sample:',
  'resident-sample:',
  'sample:',
] as const;

/** Legacy `Iee` */
export function extractSampleIdFromInstrumentRef(ref: string | null | undefined): string | null {
  if (!ref) return null;
  for (const prefix of SAMPLE_INSTRUMENT_PREFIXES) {
    if (!ref.startsWith(prefix)) continue;
    return ref.slice(prefix.length).trim() || null;
  }
  return null;
}
