/* LIVE-TS-01: Semantic unit types, tempo/beat/sixteenth math, and explicit boundary
   validators for the XenSonar Live Room (Room I: Playfield, Live Tempo Map,
   DJ Mix Stage, Drum Rack/DUB03, Voice/RFL Ownership, and V2 Sessions).
   Zone: COLD/WARM (zero audio-thread allocations). */

declare const __liveUnitBrand: unique symbol;

export type TempoBpm = number & { readonly [__liveUnitBrand]: 'tempoBpm' };
export type BeatPosition = number & { readonly [__liveUnitBrand]: 'beatPosition' };
export type BeatDuration = number & { readonly [__liveUnitBrand]: 'beatDuration' };
export type SixteenthIndex = number & { readonly [__liveUnitBrand]: 'sixteenthIndex' };
export type AudioSeconds = number & { readonly [__liveUnitBrand]: 'audioSeconds' };
export type Milliseconds = number & { readonly [__liveUnitBrand]: 'milliseconds' };
export type FrequencyHz = number & { readonly [__liveUnitBrand]: 'frequencyHz' };
export type Cents = number & { readonly [__liveUnitBrand]: 'cents' };
export type Decibels = number & { readonly [__liveUnitBrand]: 'decibels' };
export type StereoPan = number & { readonly [__liveUnitBrand]: 'stereoPan' };
export type NormalizedUnit = number & { readonly [__liveUnitBrand]: 'normalized01' };
export type SampleRateHz = number & { readonly [__liveUnitBrand]: 'sampleRateHz' };
export type VoiceLaneId = string & { readonly [__liveUnitBrand]: 'voiceLaneId' };

export const LIVE_CONTRACTS_VERSION = 'live-room-contracts-v1';
export const LIVE_RAMP_MIN_BPM = 40;
export const LIVE_RAMP_MAX_BPM = 240;
export const LIVE_MAX_TEMPO_SEGMENTS = 64;
export const LIVE_SIXTEENTH_BEATS = 0.25;
export const LIVE_DRUM_ECHO_MAX_SEC = 3.9;
export const LIVE_MAX_MATERIAL_TRACKS = 6;
export const LIVE_F52_EQ_POINTS = 360;
export const LIVE_DRUM_LANES = Object.freeze([
  'kick',
  'snare',
  'hatClosed',
  'hatOpen',
  'clap',
  'perc',
] as const);
export type LiveDrumLane = (typeof LIVE_DRUM_LANES)[number];

const isFin = Number.isFinite;
const clamp = (v: number, lo: number, hi: number, fb: number): number =>
  isFin(v) ? Math.max(lo, Math.min(hi, v)) : fb;
const inRange = (v: unknown, lo: number, hi: number): boolean => {
  const n = Number(v);
  return isFin(n) && n >= lo && n <= hi;
};
const nonNeg = (v: number, fb = 0): number => (isFin(v) ? Math.max(0, v) : Math.max(0, fb));

export const asTempoBpm = (v: number, fb = 120): TempoBpm => clamp(v, 20, 400, fb) as TempoBpm;
export const asRampBpm = (v: number, fb = 120): TempoBpm =>
  Math.round(clamp(v, LIVE_RAMP_MIN_BPM, LIVE_RAMP_MAX_BPM, fb)) as TempoBpm;
export const asBeatPosition = (v: number): BeatPosition => nonNeg(v) as BeatPosition;
export const asBeatDuration = (v: number, fb = 1): BeatDuration =>
  (isFin(v) && v > 0 ? v : fb > 0 ? fb : 1) as BeatDuration;
export const asSixteenthIndex = (v: number): SixteenthIndex =>
  Math.floor(nonNeg(v)) as SixteenthIndex;
export const asAudioSeconds = (v: number): AudioSeconds => nonNeg(v) as AudioSeconds;
export const asMilliseconds = (v: number): Milliseconds => nonNeg(v) as Milliseconds;
export const asFrequencyHz = (v: number, fb = 220): FrequencyHz =>
  (isFin(v) && v > 0 ? v : fb > 0 ? fb : 220) as FrequencyHz;
export const asCents = (v: number): Cents => (isFin(v) ? v : 0) as Cents;
export const asDecibels = (v: number, lo = -144, hi = 24): Decibels => clamp(v, lo, hi, lo) as Decibels;
export const asStereoPan = (v: number): StereoPan => clamp(v, -1, 1, 0) as StereoPan;
export const asNormalizedUnit = (v: number): NormalizedUnit => clamp(v, 0, 1, 0) as NormalizedUnit;
export const asSampleRateHz = (v: number, fb = 48000): SampleRateHz => {
  const f = isFin(fb) && fb >= 8000 && fb <= 384000 ? fb : 48000;
  return (isFin(v) && v >= 8000 && v <= 384000 ? v : f) as SampleRateHz;
};
export const asVoiceLaneId = (id: string): VoiceLaneId =>
  ((typeof id === 'string' && id.trim()) || 'main') as VoiceLaneId;

export const sixteenthsToBeats = (steps: SixteenthIndex): BeatPosition =>
  (nonNeg(steps) * LIVE_SIXTEENTH_BEATS) as BeatPosition;

export const beatsToSeconds = (beats: BeatPosition | BeatDuration, bpm: TempoBpm): AudioSeconds =>
  ((nonNeg(beats) * 60) / asTempoBpm(bpm)) as AudioSeconds;

export const secondsToBeats = (sec: AudioSeconds, bpm: TempoBpm): BeatDuration =>
  ((nonNeg(sec) * asTempoBpm(bpm)) / 60) as BeatDuration;

/** DUB03 delay ceiling (3.9 s) for Drum Echo timing safety. */
export const clampDrumEchoDelaySec = (sec: AudioSeconds): AudioSeconds =>
  clamp(sec, 0, LIVE_DRUM_ECHO_MAX_SEC, 0) as AudioSeconds;

export const centsToRatio = (cents: Cents): number => Math.pow(2, (isFin(cents) ? cents : 0) / 1200);

export const dbToLinear = (db: Decibels): number =>
  !isFin(db) || db <= -144 ? 0 : Math.pow(10, db / 20);

export interface LiveValidationResult {
  readonly ok: boolean;
  readonly reason: string | null;
}

const OK: LiveValidationResult = Object.freeze({ ok: true, reason: null });
const fail = (reason: string): LiveValidationResult => Object.freeze({ ok: false, reason });

/** Validates a __XenLiveTempo / Hold Worklet segment ({ t0, b0, f, k, t1, b1, to }). */
export function validateTempoMapSegment(seg: unknown): LiveValidationResult {
  if (!seg || typeof seg !== 'object') return fail('segment must be object');
  const s = seg as Record<string, unknown>;
  const t0 = Number(s.t0);
  const t1 = Number(s.t1);
  const b0 = Number(s.b0);
  const b1 = Number(s.b1);
  if (!isFin(t0) || !isFin(t1) || t0 < 0 || t1 < t0) return fail('segment time bounds invalid');
  if (!isFin(b0) || !isFin(b1) || b0 < 0 || b1 < b0) return fail('segment beat bounds invalid');
  if (!inRange(s.f, 20, 400) || !inRange(s.to, 20, 400)) return fail('segment bpm out of [20,400]');
  if (!isFin(Number(s.k))) return fail('segment slope k non-finite');
  return OK;
}

export function validateDrumStepEvent(ev: unknown): LiveValidationResult {
  if (!ev || typeof ev !== 'object') return fail('drum event must be object');
  const e = ev as Record<string, unknown>;
  if (typeof e.lane !== 'string' || !LIVE_DRUM_LANES.includes(e.lane as LiveDrumLane)) {
    return fail('unknown drum lane');
  }
  const at = Number(e.timeSec ?? e.at ?? 0);
  if (!isFin(at) || at < 0) return fail('drum event time < 0');
  if (e.velocity !== undefined && !inRange(e.velocity, 0, 1)) return fail('velocity out of [0,1]');
  if (e.probability !== undefined && !inRange(e.probability, 0, 1)) {
    return fail('probability out of [0,1]');
  }
  return OK;
}

export function validateLiveDeckState(deck: unknown): LiveValidationResult {
  if (!deck || typeof deck !== 'object') return fail('deck must be object');
  const d = deck as Record<string, unknown>;
  if (typeof d.id !== 'string' || !d.id.trim()) return fail('deck requires id');
  if (d.gain !== undefined && !inRange(d.gain, 0, 2)) return fail('deck gain out of [0,2]');
  if (d.pan !== undefined && !inRange(d.pan, -1, 1)) return fail('deck pan out of [-1,1]');
  if (d.nudgeSixteenths !== undefined && !isFin(Number(d.nudgeSixteenths))) {
    return fail('deck nudge non-finite');
  }
  return OK;
}

export function validateVoiceRouteState(route: unknown): LiveValidationResult {
  if (!route || typeof route !== 'object') return fail('route must be object');
  const r = route as Record<string, unknown>;
  if (typeof r.lane !== 'string' || !r.lane.trim()) return fail('route requires lane');
  if (r.mix !== undefined && !inRange(r.mix, 0, 2)) return fail('route mix out of [0,2]');
  if (r.pan !== undefined && !inRange(r.pan, -1, 1)) return fail('route pan out of [-1,1]');
  if (r.pitchCents !== undefined && !inRange(r.pitchCents, -4800, 4800)) {
    return fail('route pitchCents out of [-4800,4800]');
  }
  return OK;
}

export function validateF52EqCurve(curve: unknown): LiveValidationResult {
  if (!Array.isArray(curve) || curve.length !== LIVE_F52_EQ_POINTS) {
    return fail(`F52 EQ curve requires ${LIVE_F52_EQ_POINTS} points`);
  }
  for (let i = 0; i < LIVE_F52_EQ_POINTS; i++) {
    const v = curve[i];
    if (typeof v !== 'number' || !isFin(v) || v < -36 || v > 36) {
      return fail(`F52 EQ point[${i}] out of [-36,36]`);
    }
  }
  return OK;
}

const api = Object.freeze({
  version: LIVE_CONTRACTS_VERSION,
  LIVE_RAMP_MIN_BPM,
  LIVE_RAMP_MAX_BPM,
  LIVE_MAX_TEMPO_SEGMENTS,
  LIVE_SIXTEENTH_BEATS,
  LIVE_DRUM_ECHO_MAX_SEC,
  LIVE_MAX_MATERIAL_TRACKS,
  LIVE_F52_EQ_POINTS,
  LIVE_DRUM_LANES,
  asTempoBpm,
  asRampBpm,
  asBeatPosition,
  asBeatDuration,
  asSixteenthIndex,
  asAudioSeconds,
  asMilliseconds,
  asFrequencyHz,
  asCents,
  asDecibels,
  asStereoPan,
  asNormalizedUnit,
  asSampleRateHz,
  asVoiceLaneId,
  sixteenthsToBeats,
  beatsToSeconds,
  secondsToBeats,
  clampDrumEchoDelaySec,
  centsToRatio,
  dbToLinear,
  validateTempoMapSegment,
  validateDrumStepEvent,
  validateLiveDeckState,
  validateVoiceRouteState,
  validateF52EqCurve,
});

if (typeof globalThis !== 'undefined') {
  (globalThis as Record<string, unknown>).__XenLiveRoomContracts = api;
}

export default api;
