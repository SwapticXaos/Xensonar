/* BDAR-D1: Canonical Shared Physical & Musical Branded Unit Layer for XenSonar.
   Single Source of Truth for the 15 cross-room physical & musical units shared across
   all 7 room contract modules (Live, Forge, Wave, Multitrack, Melodic, Nodal, PsyLab)
   and aligned with src/ts/runtime/coreContracts.ts.

   Design rule ("centralize meaning, decentralize domain policy"):
   - Shared physical dimensions live here under one `unique symbol` brand so cross-room
     handoffs (e.g. Live.FrequencyHz -> Nodal.FrequencyHz, Wave.AudioSeconds -> Multitrack)
     are type-compatible while unit swaps (Hz vs Cents, Seconds vs ms) fail at compile time.
   - Room-specific entity identities (e.g. Melodic.TrackId vs Multitrack.TrackId) and
     domain-specific value bounds (e.g. Nodal 20..20000 Hz vs Live >0 Hz, Multitrack
     +-2400 cents vs unbounded cents) stay decentralized in each room's contract module.
   - Includes a zero-allocation-on-happy-path Boundary Shadow Ledger for Stage C2/C3
     Shadow Validation across real room boundaries.

   Built by tools/ts_module.cjs into __XenTs_units.
   Zone: COLD/WARM (zero audio-thread allocations, zero DOM reads/writes). */

declare const __xenUnitBrand: unique symbol;

export type XenBranded<T, Tag extends string> = T & { readonly [__xenUnitBrand]: Tag };

// ============================================================================
// 1. Shared Physical & Musical Branded Units (15 cross-room physical invariants)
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
export const XEN_SILENCE_DB = -144;
export const XEN_MAX_DB = 24;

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

/** Fail-safe to silence (-144 dB) on NaN/invalid inputs — never fails to full-scale 0 dB. */
export function asDecibels(value: number, fallback = XEN_SILENCE_DB): Decibels {
  return clampFinite(value, XEN_SILENCE_DB, XEN_MAX_DB, fallback) as Decibels;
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
  if (!isFin(db) || db <= XEN_SILENCE_DB) return 0;
  return Math.pow(10, db / 20);
}

export function linearToDb(linear: number): Decibels {
  if (!isFin(linear) || linear <= 1e-8) return XEN_SILENCE_DB as Decibels;
  return Math.max(XEN_SILENCE_DB, Math.min(XEN_MAX_DB, 20 * Math.log10(linear))) as Decibels;
}

// ============================================================================
// 4. D2a Boundary Shadow Validation Ledger (zero-alloc on happy path)
// ============================================================================

export interface BoundaryShadowValidationResult {
  readonly ok: boolean;
  readonly reason?: string | null;
}

export interface BoundaryShadowMismatch {
  readonly boundary: string;
  readonly reason: string;
  readonly atMs: number;
  readonly detail?: string;
}

export interface BoundaryShadowStats {
  checked: number;
  mismatches: number;
  lastReason: string | null;
}

export interface BoundaryShadowSnapshot {
  readonly totalChecked: number;
  readonly totalMismatches: number;
  readonly byBoundary: Record<string, BoundaryShadowStats>;
  readonly recent: readonly BoundaryShadowMismatch[];
}

const MAX_SHADOW_RECENT = 64;
const shadowStats = new Map<string, BoundaryShadowStats>();
const shadowRecent: BoundaryShadowMismatch[] = [];
let totalShadowChecked = 0;
let totalShadowMismatches = 0;

function shadowNowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * Records a non-intrusive Shadow Validation outcome at a real room boundary.
 * Never throws and never mutates production audio/state values.
 * Allocates zero temporary records on the happy path (`result.ok === true`).
 */
export function recordBoundaryShadow(
  boundary: string,
  result: BoundaryShadowValidationResult | null | undefined,
  detail?: string
): boolean {
  let stats = shadowStats.get(boundary);
  if (!stats) {
    stats = { checked: 0, mismatches: 0, lastReason: null };
    shadowStats.set(boundary, stats);
  }
  stats.checked += 1;
  totalShadowChecked += 1;
  if (result && result.ok === true) return true;
  const reason = (result && typeof result.reason === 'string' && result.reason) || 'validation-failed';
  stats.mismatches += 1;
  stats.lastReason = reason;
  totalShadowMismatches += 1;
  shadowRecent.push(
    detail !== undefined
      ? { boundary, reason, atMs: shadowNowMs(), detail }
      : { boundary, reason, atMs: shadowNowMs() }
  );
  if (shadowRecent.length > MAX_SHADOW_RECENT) {
    shadowRecent.splice(0, shadowRecent.length - MAX_SHADOW_RECENT);
  }
  return false;
}

export function snapshotBoundaryShadow(): BoundaryShadowSnapshot {
  const byBoundary: Record<string, BoundaryShadowStats> = {};
  for (const [k, v] of shadowStats.entries()) {
    byBoundary[k] = { checked: v.checked, mismatches: v.mismatches, lastReason: v.lastReason };
  }
  return {
    totalChecked: totalShadowChecked,
    totalMismatches: totalShadowMismatches,
    byBoundary,
    recent: shadowRecent.slice(),
  };
}

export function resetBoundaryShadowForTests(): void {
  shadowStats.clear();
  shadowRecent.length = 0;
  totalShadowChecked = 0;
  totalShadowMismatches = 0;
}
