/* BDAR-D1: Canonical Shared Physical & Musical Branded Unit Layer for XenSonar.
   Single Source of Truth for all cross-room physical units discovered independently across
   all 7 room contract modules (Live, Forge, Wave, Multitrack, Melodic, Nodal, PsyLab)
   and aligned with src/ts/runtime/coreContracts.ts.

   Because every room imports these branded unit types via `import type` from this single
   module (sharing one `unique symbol` brand), unit values passed across rooms (e.g.
   Live.FrequencyHz -> Nodal.FrequencyHz, Wave.AudioSeconds -> Multitrack.AudioSeconds,
   Melodic.Cents -> Nodal.Cents) are 100% type-compatible while unit-confusion swaps
   (Hz vs Cents, Seconds vs Milliseconds, Samples vs Beats, dB vs Linear) remain
   compile-time errors everywhere.

   Built by tools/ts_module.cjs into __XenTs_units.
   Zone: COLD/WARM (zero audio-thread allocations, zero DOM reads/writes). */

declare const __xenUnitBrand: unique symbol;

export type XenBranded<T, Tag extends string> = T & { readonly [__xenUnitBrand]: Tag };

// ============================================================================
// 1. Shared Physical & Musical Branded Units (16 cross-room invariants)
// ============================================================================

// Pitch & Microtonal
export type FrequencyHz = XenBranded<number, 'frequencyHz'>;
export type Cents = XenBranded<number, 'cents'>;
export type PitchRatio = XenBranded<number, 'pitchRatio'>;

// Time, Transport & Sample Indexing
export type AudioSeconds = XenBranded<number, 'audioSeconds'>;
export type Milliseconds = XenBranded<number, 'milliseconds'>;
export type SampleRateHz = XenBranded<number, 'sampleRateHz'>;
export type SampleIndex = XenBranded<number, 'sampleIndex'>;
export type SampleCount = XenBranded<number, 'sampleCount'>;
export type TempoBpm = XenBranded<number, 'tempoBpm'>;
export type BeatPosition = XenBranded<number, 'beatPosition'>;
export type BeatDuration = XenBranded<number, 'beatDuration'>;

// Amplitude, Control & Spatial
export type Decibels = XenBranded<number, 'decibels'>;
export type StereoPan = XenBranded<number, 'stereoPan'>;
export type NormalizedUnit = XenBranded<number, 'normalized01'>;
export type BipolarUnit = XenBranded<number, 'bipolar11'>;

// Cross-room Identity
export type TrackId = XenBranded<string, 'trackId'>;

// ============================================================================
// 2. Canonical Bounds & Pure Constructors / Converters
// ============================================================================

export const XEN_UNITS_VERSION = 'xen-core-units-v1';
export const XEN_MIN_HZ = 1;
export const XEN_MAX_HZ = 24000;
export const XEN_MIN_SAMPLE_RATE_HZ = 8000;
export const XEN_MAX_SAMPLE_RATE_HZ = 384000;
export const XEN_MIN_BPM = 20;
export const XEN_MAX_BPM = 400;

const isFin = Number.isFinite;

export function clampFinite(value: number, lo: number, hi: number, fallback: number): number {
  const fb = isFin(fallback) ? Math.max(lo, Math.min(hi, fallback)) : lo;
  return isFin(value) ? Math.max(lo, Math.min(hi, value)) : fb;
}

export function asFrequencyHz(value: number, fallback = 440): FrequencyHz {
  return clampFinite(value, XEN_MIN_HZ, XEN_MAX_HZ, fallback) as FrequencyHz;
}

export function asCents(value: number, fallback = 0): Cents {
  return (isFin(value) ? value : isFin(fallback) ? fallback : 0) as Cents;
}

export function asPitchRatio(value: number, fallback = 1): PitchRatio {
  const fb = isFin(fallback) && fallback > 0 ? fallback : 1;
  return (isFin(value) && value > 0 ? value : fb) as PitchRatio;
}

export function asAudioSeconds(value: number, fallback = 0): AudioSeconds {
  const fb = isFin(fallback) ? Math.max(0, fallback) : 0;
  return (isFin(value) ? Math.max(0, value) : fb) as AudioSeconds;
}

export function asMilliseconds(value: number, fallback = 0): Milliseconds {
  const fb = isFin(fallback) ? Math.max(0, fallback) : 0;
  return (isFin(value) ? Math.max(0, value) : fb) as Milliseconds;
}

export function asSampleRateHz(value: number, fallback = 48000): SampleRateHz {
  const fb =
    isFin(fallback) && fallback >= XEN_MIN_SAMPLE_RATE_HZ && fallback <= XEN_MAX_SAMPLE_RATE_HZ
      ? fallback
      : 48000;
  return (
    isFin(value) && value >= XEN_MIN_SAMPLE_RATE_HZ && value <= XEN_MAX_SAMPLE_RATE_HZ ? value : fb
  ) as SampleRateHz;
}

export function asSampleIndex(value: number, fallback = 0): SampleIndex {
  const fb = isFin(fallback) ? Math.max(0, Math.floor(fallback)) : 0;
  return (isFin(value) ? Math.max(0, Math.floor(value)) : fb) as SampleIndex;
}

export function asSampleCount(value: number, fallback = 0): SampleCount {
  const fb = isFin(fallback) ? Math.max(0, Math.floor(fallback)) : 0;
  return (isFin(value) ? Math.max(0, Math.floor(value)) : fb) as SampleCount;
}

export function asTempoBpm(value: number, fallback = 120): TempoBpm {
  return clampFinite(value, XEN_MIN_BPM, XEN_MAX_BPM, fallback) as TempoBpm;
}

export function asBeatPosition(value: number, fallback = 0): BeatPosition {
  const fb = isFin(fallback) ? Math.max(0, fallback) : 0;
  return (isFin(value) ? Math.max(0, value) : fb) as BeatPosition;
}

export function asBeatDuration(value: number, fallback = 0): BeatDuration {
  const fb = isFin(fallback) ? Math.max(0, fallback) : 0;
  return (isFin(value) ? Math.max(0, value) : fb) as BeatDuration;
}

export function asDecibels(value: number, fallback = 0): Decibels {
  return clampFinite(value, -120, 24, fallback) as Decibels;
}

export function asStereoPan(value: number, fallback = 0): StereoPan {
  return clampFinite(value, -1, 1, fallback) as StereoPan;
}

export function asNormalizedUnit(value: number, fallback = 0): NormalizedUnit {
  return clampFinite(value, 0, 1, fallback) as NormalizedUnit;
}

export function asBipolarUnit(value: number, fallback = 0): BipolarUnit {
  return clampFinite(value, -1, 1, fallback) as BipolarUnit;
}

export function asTrackId(id: string, fallback = 'track-0'): TrackId {
  return (typeof id === 'string' && id.trim().length > 0 ? id.trim() : fallback) as TrackId;
}

// ============================================================================
// 3. Dimensional Converters (unit-safe at compile time)
// ============================================================================

export function centsToRatio(cents: Cents): PitchRatio {
  return Math.pow(2, (isFin(cents) ? cents : 0) / 1200) as PitchRatio;
}

export function ratioToCents(ratio: PitchRatio): Cents {
  return (!isFin(ratio) || ratio <= 0 ? 0 : 1200 * Math.log2(ratio)) as Cents;
}

export function secondsToMs(seconds: AudioSeconds): Milliseconds {
  return (Math.max(0, isFin(seconds) ? seconds : 0) * 1000) as Milliseconds;
}

export function msToSeconds(ms: Milliseconds): AudioSeconds {
  return (Math.max(0, isFin(ms) ? ms : 0) / 1000) as AudioSeconds;
}

export function secondsToSamples(seconds: AudioSeconds, sampleRate: SampleRateHz): SampleCount {
  const sr = clampFinite(sampleRate, XEN_MIN_SAMPLE_RATE_HZ, XEN_MAX_SAMPLE_RATE_HZ, 48000);
  const s = isFin(seconds) ? Math.max(0, seconds) : 0;
  return Math.max(0, Math.round(s * sr)) as SampleCount;
}

export function samplesToSeconds(samples: SampleCount | SampleIndex, sampleRate: SampleRateHz): AudioSeconds {
  const sr = clampFinite(sampleRate, XEN_MIN_SAMPLE_RATE_HZ, XEN_MAX_SAMPLE_RATE_HZ, 48000);
  const n = isFin(samples) ? Math.max(0, samples) : 0;
  return (n / sr) as AudioSeconds;
}

export function beatsToSeconds(beats: BeatDuration | BeatPosition, bpm: TempoBpm): AudioSeconds {
  const safeBpm = clampFinite(bpm, XEN_MIN_BPM, XEN_MAX_BPM, 120);
  const b = isFin(beats) ? Math.max(0, beats) : 0;
  return ((b * 60) / safeBpm) as AudioSeconds;
}

export function secondsToBeats(seconds: AudioSeconds, bpm: TempoBpm): BeatDuration {
  const safeBpm = clampFinite(bpm, XEN_MIN_BPM, XEN_MAX_BPM, 120);
  const s = isFin(seconds) ? Math.max(0, seconds) : 0;
  return ((s * safeBpm) / 60) as BeatDuration;
}

export function dbToLinear(db: Decibels): number {
  if (!isFin(db) || db <= -120) return 0;
  return Math.pow(10, db / 20);
}

export function linearToDb(linear: number): Decibels {
  if (!isFin(linear) || linear <= 1e-6) return -120 as Decibels;
  return Math.max(-120, Math.min(24, 20 * Math.log10(linear))) as Decibels;
}
