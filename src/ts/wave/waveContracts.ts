/* WAVE-TS-01: Semantic unit types, runtime validators, and explicit subsystem
   contracts for the XenSonar Wave Editor (W01 + Spectral Paint).
   Compiled by tools/ts_module.cjs into __XenTs_waveContracts (also published as
   globalThis.__XenWaveContracts). Zone: COLD/WARM (zero audio-thread allocations). */

// ============================================================================
// 1. Semantic Branded Units (compile-time prevention of unit confusion)
// ============================================================================

declare const __unitBrand: unique symbol;

export type AudioSeconds = number & { readonly [__unitBrand]: 'seconds' };
export type Milliseconds = number & { readonly [__unitBrand]: 'milliseconds' };
export type SampleIndex = number & { readonly [__unitBrand]: 'sampleIndex' };
export type SampleCount = number & { readonly [__unitBrand]: 'sampleCount' };
export type SampleRateHz = number & { readonly [__unitBrand]: 'sampleRateHz' };
export type FrequencyHz = number & { readonly [__unitBrand]: 'frequencyHz' };
export type Decibels = number & { readonly [__unitBrand]: 'decibels' };
export type NormalizedUnit = number & { readonly [__unitBrand]: 'normalized01' };
export type BipolarUnit = number & { readonly [__unitBrand]: 'bipolar11' };
export type GridColumnIndex = number & { readonly [__unitBrand]: 'gridColumn' };
export type GridRowIndex = number & { readonly [__unitBrand]: 'gridRow' };

// ============================================================================
// 2. Controlled Unit Constructors & Converters
// ============================================================================

export function asAudioSeconds(value: number, fallback = 0): AudioSeconds {
  const n = Number.isFinite(value) ? Math.max(0, value) : Math.max(0, fallback);
  return n as AudioSeconds;
}

export function asMilliseconds(value: number, fallback = 0): Milliseconds {
  const n = Number.isFinite(value) ? Math.max(0, value) : Math.max(0, fallback);
  return n as Milliseconds;
}

export function asSampleIndex(value: number, fallback = 0): SampleIndex {
  const n = Number.isFinite(value) ? Math.max(0, Math.round(value)) : Math.max(0, Math.round(fallback));
  return n as SampleIndex;
}

export function asSampleCount(value: number, fallback = 0): SampleCount {
  const n = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : Math.max(0, Math.floor(fallback));
  return n as SampleCount;
}

export function asSampleRateHz(value: number, fallback = 48000): SampleRateHz {
  const safeFallback = Number.isFinite(fallback) && fallback >= 8000 && fallback <= 384000 ? fallback : 48000;
  const n = Number.isFinite(value) && value >= 8000 && value <= 384000 ? value : safeFallback;
  return n as SampleRateHz;
}

export function asFrequencyHz(value: number, fallback = 440): FrequencyHz {
  const safeFallback = Number.isFinite(fallback) && fallback > 0 ? fallback : 440;
  const n = Number.isFinite(value) && value > 0 ? value : safeFallback;
  return n as FrequencyHz;
}

export function asDecibels(value: number, minDb = -144, maxDb = 36): Decibels {
  const n = Number.isFinite(value) ? Math.max(minDb, Math.min(maxDb, value)) : minDb;
  return n as Decibels;
}

export function asNormalizedUnit(value: number): NormalizedUnit {
  const n = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  return n as NormalizedUnit;
}

export function asBipolarUnit(value: number): BipolarUnit {
  const n = Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
  return n as BipolarUnit;
}

export function secondsToSamples(sec: AudioSeconds, sampleRate: SampleRateHz): SampleIndex {
  const s = Number.isFinite(sec) ? Math.max(0, sec) : 0;
  const sr = asSampleRateHz(sampleRate);
  return Math.round(s * sr) as SampleIndex;
}

export function samplesToSeconds(samples: SampleIndex | SampleCount, sampleRate: SampleRateHz): AudioSeconds {
  const n = Number.isFinite(samples) ? Math.max(0, samples) : 0;
  const sr = asSampleRateHz(sampleRate);
  return (n / sr) as AudioSeconds;
}

export function msToSeconds(ms: Milliseconds): AudioSeconds {
  const n = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  return (n * 0.001) as AudioSeconds;
}

export function secondsToMs(sec: AudioSeconds): Milliseconds {
  const n = Number.isFinite(sec) ? Math.max(0, sec) : 0;
  return (n * 1000) as Milliseconds;
}

// ============================================================================
// 3. Wave Editor Domain Contracts
// ============================================================================

export interface WaveSampleRange {
  readonly start: SampleIndex;
  readonly end: SampleIndex;
  readonly length: SampleCount;
}

export interface WaveTimeRange {
  readonly startSec: AudioSeconds;
  readonly durationSec: AudioSeconds;
}

export interface WaveChannelIntegrity {
  readonly ok: boolean;
  readonly channelCount: number;
  readonly frames: SampleCount;
  readonly nonFiniteIndex: number;
  readonly reason: string | null;
}

export interface WaveDocumentSummary {
  readonly id?: string;
  readonly label?: string;
  readonly sampleRate: SampleRateHz;
  readonly frames: SampleCount;
  readonly channels: readonly Float32Array[];
  readonly revision?: number;
  readonly selection?: { readonly start: SampleIndex; readonly end: SampleIndex };
}

export interface WaveDocumentValidation {
  readonly ok: boolean;
  readonly sampleRate: SampleRateHz;
  readonly frames: SampleCount;
  readonly channelCount: number;
  readonly durationSec: AudioSeconds;
  readonly reason: string | null;
}

export type WaveTransferTarget =
  | 'multitrack'
  | 'material-library'
  | 'spectral-forge'
  | 'melodic-loop'
  | 'drum-rack'
  | 'wav-export'
  | 'flac-export';

export interface WaveTransferEnvelope {
  readonly schema: 'xensonar-wave-transfer/v1';
  readonly target: WaveTransferTarget;
  readonly label: string;
  readonly sampleRate: SampleRateHz;
  readonly frames: SampleCount;
  readonly durationSec: AudioSeconds;
  readonly channelCount: number;
  readonly channels: readonly Float32Array[];
  readonly range: WaveSampleRange;
  readonly revision: number;
  readonly sourceId: string | null;
}

export interface WaveTransferEnvelopeInput {
  readonly target: WaveTransferTarget;
  readonly label?: string;
  readonly sampleRate: SampleRateHz;
  readonly channels: readonly Float32Array[];
  readonly range?: { readonly start: SampleIndex; readonly end: SampleIndex };
  readonly revision?: number;
  readonly sourceId?: string | null;
}

// ============================================================================
// 4. Pure Range, Integrity & Transfer Boundary Validators
// ============================================================================

export function clampSampleRange(
  start: SampleIndex,
  end: SampleIndex,
  totalFrames: SampleCount
): WaveSampleRange {
  const limit = asSampleCount(totalFrames);
  const a = Math.max(0, Math.min(limit, Math.floor(Number.isFinite(start) ? start : 0)));
  const b = Math.max(a, Math.min(limit, Math.ceil(Number.isFinite(end) ? end : limit)));
  return Object.freeze({
    start: a as SampleIndex,
    end: b as SampleIndex,
    length: (b - a) as SampleCount,
  });
}

export function normalizeTimeRange(
  startSec: AudioSeconds,
  endSec: AudioSeconds,
  sampleRate: SampleRateHz,
  totalFrames: SampleCount
): WaveSampleRange {
  const sr = asSampleRateHz(sampleRate);
  const start = secondsToSamples(asAudioSeconds(startSec), sr);
  const end = secondsToSamples(asAudioSeconds(endSec), sr);
  return clampSampleRange(start, end, totalFrames);
}

export function toWaveTimeRange(
  range: WaveSampleRange,
  sampleRate: SampleRateHz
): WaveTimeRange {
  const sr = asSampleRateHz(sampleRate);
  return Object.freeze({
    startSec: samplesToSeconds(range.start, sr),
    durationSec: samplesToSeconds(range.length, sr),
  });
}

function isFloat32Channel(value: unknown): value is Float32Array {
  return (
    value instanceof Float32Array ||
    (ArrayBuffer.isView(value) &&
      Object.prototype.toString.call(value) === '[object Float32Array]')
  );
}

export function assertWaveChannelIntegrity(
  channels: readonly Float32Array[],
  expectedFrames?: SampleCount
): WaveChannelIntegrity {
  if (!Array.isArray(channels) || channels.length === 0) {
    return Object.freeze({
      ok: false,
      channelCount: 0,
      frames: 0 as SampleCount,
      nonFiniteIndex: -1,
      reason: 'Wave channels must be a non-empty array of Float32Array buffers.',
    });
  }
  const first = channels[0];
  if (!isFloat32Channel(first)) {
    return Object.freeze({
      ok: false,
      channelCount: channels.length,
      frames: 0 as SampleCount,
      nonFiniteIndex: -1,
      reason: 'Channel 0 is not a Float32Array.',
    });
  }
  const frames = first.length as SampleCount;
  if (expectedFrames !== undefined && frames !== asSampleCount(expectedFrames)) {
    return Object.freeze({
      ok: false,
      channelCount: channels.length,
      frames,
      nonFiniteIndex: -1,
      reason: `Channel length ${frames} does not match expected frame count ${expectedFrames}.`,
    });
  }
  for (let c = 0; c < channels.length; c++) {
    const ch = channels[c];
    if (!isFloat32Channel(ch)) {
      return Object.freeze({
        ok: false,
        channelCount: channels.length,
        frames,
        nonFiniteIndex: -1,
        reason: `Channel ${c} is not a Float32Array.`,
      });
    }
    if (ch.length !== frames) {
      return Object.freeze({
        ok: false,
        channelCount: channels.length,
        frames,
        nonFiniteIndex: -1,
        reason: `Channel ${c} length ${ch.length} differs from channel 0 length ${frames}.`,
      });
    }
    for (let i = 0; i < ch.length; i++) {
      if (!Number.isFinite(ch[i])) {
        return Object.freeze({
          ok: false,
          channelCount: channels.length,
          frames,
          nonFiniteIndex: i,
          reason: `Channel ${c} contains non-finite sample at frame ${i}.`,
        });
      }
    }
  }
  return Object.freeze({
    ok: true,
    channelCount: channels.length,
    frames,
    nonFiniteIndex: -1,
    reason: null,
  });
}

export function validateWaveDocument(doc: unknown): WaveDocumentValidation {
  if (!doc || typeof doc !== 'object') {
    return Object.freeze({
      ok: false,
      sampleRate: 48000 as SampleRateHz,
      frames: 0 as SampleCount,
      channelCount: 0,
      durationSec: 0 as AudioSeconds,
      reason: 'Wave document is null or not an object.',
    });
  }
  const candidate = doc as Partial<WaveDocumentSummary>;
  const rawSr = Number(candidate.sampleRate);
  if (!Number.isFinite(rawSr) || rawSr < 8000 || rawSr > 384000) {
    return Object.freeze({
      ok: false,
      sampleRate: 48000 as SampleRateHz,
      frames: 0 as SampleCount,
      channelCount: 0,
      durationSec: 0 as AudioSeconds,
      reason: `Invalid Wave document sampleRate: ${String(candidate.sampleRate)}.`,
    });
  }
  const sampleRate = rawSr as SampleRateHz;
  const declaredFrames =
    typeof candidate.frames === 'number' && Number.isFinite(candidate.frames)
      ? (Math.floor(candidate.frames) as SampleCount)
      : undefined;
  const integrity = assertWaveChannelIntegrity(
    (candidate.channels as readonly Float32Array[]) ?? [],
    declaredFrames
  );
  return Object.freeze({
    ok: integrity.ok,
    sampleRate,
    frames: integrity.frames,
    channelCount: integrity.channelCount,
    durationSec: samplesToSeconds(integrity.frames, sampleRate),
    reason: integrity.reason,
  });
}

export function createWaveTransferEnvelope(input: WaveTransferEnvelopeInput): WaveTransferEnvelope {
  const sampleRate = asSampleRateHz(input.sampleRate);
  const integrity = assertWaveChannelIntegrity(input.channels);
  if (!integrity.ok) {
    throw new Error(`Invalid Wave transfer payload: ${integrity.reason ?? 'unknown error'}`);
  }
  const range = input.range
    ? clampSampleRange(input.range.start, input.range.end, integrity.frames)
    : clampSampleRange(0 as SampleIndex, integrity.frames as unknown as SampleIndex, integrity.frames);
  const label =
    typeof input.label === 'string' && input.label.trim().length > 0
      ? input.label.trim()
      : 'Untitled Wave';
  const revision =
    typeof input.revision === 'number' && Number.isFinite(input.revision) && input.revision >= 0
      ? Math.floor(input.revision)
      : 0;
  return Object.freeze({
    schema: 'xensonar-wave-transfer/v1' as const,
    target: input.target,
    label,
    sampleRate,
    frames: integrity.frames,
    durationSec: samplesToSeconds(integrity.frames, sampleRate),
    channelCount: integrity.channelCount,
    channels: input.channels,
    range,
    revision,
    sourceId: typeof input.sourceId === 'string' && input.sourceId.trim() ? input.sourceId.trim() : null,
  });
}

export const WAVE_CONTRACTS_VERSION = 'wave-contracts-v1';

const api = Object.freeze({
  version: WAVE_CONTRACTS_VERSION,
  asAudioSeconds,
  asMilliseconds,
  asSampleIndex,
  asSampleCount,
  asSampleRateHz,
  asFrequencyHz,
  asDecibels,
  asNormalizedUnit,
  asBipolarUnit,
  secondsToSamples,
  samplesToSeconds,
  msToSeconds,
  secondsToMs,
  clampSampleRange,
  normalizeTimeRange,
  toWaveTimeRange,
  assertWaveChannelIntegrity,
  validateWaveDocument,
  createWaveTransferEnvelope,
});

if (typeof globalThis !== 'undefined') {
  (globalThis as Record<string, unknown>).__XenWaveContracts = api;
}

export default api;
