/* MULTITRACK-TS-01: Semantic unit types, runtime validators, and explicit
   subsystem contracts for XenSonar Multitrack (Room V + shared Inbox/RoundTrip/Capture).
   Compiled by tools/ts_module.cjs into __XenTs_multitrackContracts (also published as
   globalThis.__XenMultitrackContracts). Zone: COLD/WARM (zero audio-thread allocations). */

declare const __mtUnitBrand: unique symbol;

export type BeatPosition = number & { readonly [__mtUnitBrand]: 'beatPosition' };
export type BeatDuration = number & { readonly [__mtUnitBrand]: 'beatDuration' };
export type AudioSeconds = number & { readonly [__mtUnitBrand]: 'seconds' };
export type Milliseconds = number & { readonly [__mtUnitBrand]: 'milliseconds' };
export type SampleIndex = number & { readonly [__mtUnitBrand]: 'sampleIndex' };
export type SampleCount = number & { readonly [__mtUnitBrand]: 'sampleCount' };
export type SampleRateHz = number & { readonly [__mtUnitBrand]: 'sampleRateHz' };
export type TempoBpm = number & { readonly [__mtUnitBrand]: 'tempoBpm' };
export type Decibels = number & { readonly [__mtUnitBrand]: 'decibels' };
export type StereoPan = number & { readonly [__mtUnitBrand]: 'stereoPan' };
export type NormalizedUnit = number & { readonly [__mtUnitBrand]: 'normalized01' };
export type Cents = number & { readonly [__mtUnitBrand]: 'cents' };
export type TrackId = string & { readonly [__mtUnitBrand]: 'trackId' };
export type ClipId = string & { readonly [__mtUnitBrand]: 'clipId' };

export const MT_DB_NAME = 'xensonar-multitrack-v1';
export const MT_STORE_NAME = 'projects';
export const MT_CURRENT_KEY = 'current';
export const MT_INBOX_KEY = 'inbox';
export const MT_FORMAT = 'xensonar.multitrack';
export const MT_VERSION = 2;
export const MT_MAX_TRACKS = 512;
export const MT_MAX_CLIPS = 20000;
export const MT_CONTRACTS_VERSION = 'multitrack-contracts-v1';

const isFin = Number.isFinite;
const clamp = (v: number, lo: number, hi: number, fb: number): number => {
  const f = isFin(fb) ? Math.max(lo, Math.min(hi, fb)) : lo;
  return isFin(v) ? Math.max(lo, Math.min(hi, v)) : f;
};
const inRange = (v: unknown, lo: number, hi: number): boolean => {
  const n = Number(v);
  return isFin(n) && n >= lo && n <= hi;
};
const nonEmpty = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;
const nonNeg = (v: number, fb = 0): number => (isFin(v) ? Math.max(0, v) : Math.max(0, fb));

export const asBeatPosition = (v: number, fb = 0): BeatPosition => nonNeg(v, fb) as BeatPosition;
export const asBeatDuration = (v: number, fb = 1 / 64): BeatDuration => {
  const f = isFin(fb) && fb > 0 ? fb : 1 / 64;
  return Math.max(1 / 64, isFin(v) && v > 0 ? v : f) as BeatDuration;
};
export const asAudioSeconds = (v: number, fb = 0): AudioSeconds => nonNeg(v, fb) as AudioSeconds;
export const asMilliseconds = (v: number, fb = 0): Milliseconds => nonNeg(v, fb) as Milliseconds;
export const asSampleIndex = (v: number, fb = 0): SampleIndex =>
  Math.round(nonNeg(v, fb)) as SampleIndex;
export const asSampleCount = (v: number, fb = 0): SampleCount =>
  Math.floor(nonNeg(v, fb)) as SampleCount;
export const asSampleRateHz = (v: number, fb = 48000): SampleRateHz => {
  const f = isFin(fb) && fb >= 8000 && fb <= 384000 ? fb : 48000;
  return (isFin(v) && v >= 8000 && v <= 384000 ? v : f) as SampleRateHz;
};
export const asTempoBpm = (v: number, fb = 108): TempoBpm => clamp(v, 20, 400, fb) as TempoBpm;
export const asDecibels = (v: number, lo = -144, hi = 24): Decibels => clamp(v, lo, hi, lo) as Decibels;
export const asStereoPan = (v: number): StereoPan => clamp(v, -1, 1, 0) as StereoPan;
export const asNormalizedUnit = (v: number): NormalizedUnit => clamp(v, 0, 1, 0) as NormalizedUnit;
export const asCents = (v: number): Cents => clamp(v, -2400, 2400, 0) as Cents;
export const asTrackId = (id: string): TrackId => ((nonEmpty(id) ? id.trim() : 'track-0') as TrackId);
export const asClipId = (id: string): ClipId => ((nonEmpty(id) ? id.trim() : 'clip-0') as ClipId);

export const beatsToSeconds = (beats: BeatPosition | BeatDuration, bpm: TempoBpm): AudioSeconds =>
  ((nonNeg(beats) * 60) / asTempoBpm(bpm)) as AudioSeconds;
export const secondsToBeats = (sec: AudioSeconds, bpm: TempoBpm): BeatDuration =>
  ((nonNeg(sec) * asTempoBpm(bpm)) / 60) as BeatDuration;
export const secondsToSamples = (sec: AudioSeconds, sr: SampleRateHz): SampleIndex =>
  Math.round(nonNeg(sec) * asSampleRateHz(sr)) as SampleIndex;
export const samplesToSeconds = (samples: SampleIndex | SampleCount, sr: SampleRateHz): AudioSeconds =>
  (nonNeg(samples) / asSampleRateHz(sr)) as AudioSeconds;
export const dbToLinear = (db: Decibels): number =>
  !isFin(db) || db <= -144 ? 0 : Math.pow(10, db / 20);
export const linearToDb = (gain: number): Decibels =>
  (!isFin(gain) || gain <= 1e-7 ? -144 : Math.max(-144, Math.min(24, 20 * Math.log10(gain)))) as Decibels;

export interface MultitrackValidationResult {
  readonly ok: boolean;
  readonly reason: string | null;
}

export interface MultitrackChannelIntegrity {
  readonly ok: boolean;
  readonly channelCount: number;
  readonly frames: SampleCount;
  readonly nonFiniteIndex: number;
  readonly reason: string | null;
}

const OK: MultitrackValidationResult = Object.freeze({ ok: true, reason: null });
const fail = (reason: string): MultitrackValidationResult => Object.freeze({ ok: false, reason });
const chRes = (
  ok: boolean,
  channelCount: number,
  frames: number,
  nonFiniteIndex: number,
  reason: string | null
): MultitrackChannelIntegrity =>
  Object.freeze({ ok, channelCount, frames: frames as SampleCount, nonFiniteIndex, reason });

export function isFloat32Channel(v: unknown): v is Float32Array {
  return (
    v instanceof Float32Array ||
    (ArrayBuffer.isView(v) && Object.prototype.toString.call(v) === '[object Float32Array]')
  );
}

export function assertStereoChannels(
  channels: readonly Float32Array[],
  expectedFrames?: SampleCount
): MultitrackChannelIntegrity {
  if (!Array.isArray(channels) || !channels.length) return chRes(false, 0, 0, -1, 'empty channels');
  const first = channels[0];
  if (!isFloat32Channel(first)) return chRes(false, channels.length, 0, -1, 'ch[0] not Float32Array');
  const frames = first.length;
  if (expectedFrames !== undefined && frames !== asSampleCount(expectedFrames)) {
    return chRes(false, channels.length, frames, -1, 'frame count mismatch');
  }
  for (let c = 0; c < channels.length; c++) {
    const ch = channels[c];
    if (!isFloat32Channel(ch)) return chRes(false, channels.length, frames, -1, `ch[${c}] not Float32Array`);
    if (ch.length !== frames) return chRes(false, channels.length, frames, -1, `ch[${c}] length mismatch`);
    for (let i = 0; i < ch.length; i++) {
      if (!isFin(ch[i])) return chRes(false, channels.length, frames, i, `ch[${c}] non-finite at ${i}`);
    }
  }
  return chRes(true, channels.length, frames, -1, null);
}

export function validateMultitrackClip(clip: unknown): MultitrackValidationResult {
  if (!clip || typeof clip !== 'object') return fail('clip must be object');
  const c = clip as Record<string, unknown>;
  if (!nonEmpty(c.id) || !nonEmpty(c.materialId)) return fail('clip requires id and materialId');
  const sb = Number(c.startBeat);
  const ib = Number(c.inBeat);
  if (!isFin(sb) || sb < 0 || !isFin(ib) || ib < 0) return fail('clip beats must be >= 0');
  if (!inRange(c.gain, 0, 2)) return fail('clip gain out of [0,2]');
  if (c.fit !== 'tempo' && c.fit !== 'natural' && c.fit !== 'bpm') return fail('invalid clip fit');
  if (c.fit === 'bpm' && !inRange(c.sourceBpm, 10, 999)) return fail('clip sourceBpm out of [10,999]');
  const hasLen = typeof c.lenBeats === 'number' && isFin(c.lenBeats) && c.lenBeats > 0;
  const hasRep = typeof c.repeats === 'number' && isFin(c.repeats) && c.repeats >= 1;
  return hasLen || hasRep ? OK : fail('clip requires lenBeats > 0 or repeats >= 1');
}

export function validateMultitrackTrack(track: unknown): MultitrackValidationResult {
  if (!track || typeof track !== 'object') return fail('track must be object');
  const t = track as Record<string, unknown>;
  if (!nonEmpty(t.id)) return fail('track requires id');
  if (!inRange(t.volume, 0, 1.5)) return fail('track volume out of [0,1.5]');
  if (!inRange(t.pan, -1, 1)) return fail('track pan out of [-1,1]');
  if (!Array.isArray(t.clips) || t.clips.length > MT_MAX_CLIPS) return fail('invalid track clips');
  for (let i = 0; i < t.clips.length; i++) {
    const cv = validateMultitrackClip(t.clips[i]);
    if (!cv.ok) return fail(`track ${t.id} clip[${i}]: ${cv.reason}`);
  }
  return OK;
}

export function validateMultitrackProject(project: unknown): MultitrackValidationResult {
  if (!project || typeof project !== 'object') return fail('project must be object');
  const p = project as Record<string, unknown>;
  if (p.format !== MT_FORMAT) return fail(`format must be ${MT_FORMAT}`);
  if (!inRange(p.bpm, 20, 400)) return fail('bpm out of [20,400]');
  if (!inRange(p.beatsPerBar, 0.5, 64)) return fail('beatsPerBar out of [0.5,64]');
  const loop = p.loop as Record<string, unknown> | undefined;
  if (!loop || typeof loop !== 'object') return fail('missing loop');
  const ls = Number(loop.start);
  const le = Number(loop.end);
  if (!isFin(ls) || !isFin(le) || ls < 0 || le <= ls) return fail('invalid loop bounds');
  if (!Array.isArray(p.tracks) || !p.tracks.length || p.tracks.length > MT_MAX_TRACKS) {
    return fail(`tracks must be 1..${MT_MAX_TRACKS}`);
  }
  for (let i = 0; i < p.tracks.length; i++) {
    const tv = validateMultitrackTrack(p.tracks[i]);
    if (!tv.ok) return fail(`track[${i}]: ${tv.reason}`);
  }
  return OK;
}

export function validateInboxItem(item: unknown): MultitrackValidationResult {
  if (!item || typeof item !== 'object') return fail('inbox item must be object');
  const it = item as Record<string, unknown>;
  if (!nonEmpty(it.materialId)) return fail('inbox requires materialId');
  if (it.startBeat !== undefined) {
    const sb = Number(it.startBeat);
    if (!isFin(sb) || sb < 0) return fail('inbox startBeat < 0');
  }
  if (it.sourceBpm !== undefined && it.sourceBpm !== null && !inRange(it.sourceBpm, 10, 999)) {
    return fail('inbox sourceBpm out of [10,999]');
  }
  return OK;
}

const api = Object.freeze({
  version: MT_CONTRACTS_VERSION,
  MT_DB_NAME,
  MT_STORE_NAME,
  MT_CURRENT_KEY,
  MT_INBOX_KEY,
  MT_FORMAT,
  MT_VERSION,
  MT_MAX_TRACKS,
  MT_MAX_CLIPS,
  asBeatPosition,
  asBeatDuration,
  asAudioSeconds,
  asMilliseconds,
  asSampleIndex,
  asSampleCount,
  asSampleRateHz,
  asTempoBpm,
  asDecibels,
  asStereoPan,
  asNormalizedUnit,
  asCents,
  asTrackId,
  asClipId,
  beatsToSeconds,
  secondsToBeats,
  secondsToSamples,
  samplesToSeconds,
  dbToLinear,
  linearToDb,
  isFloat32Channel,
  assertStereoChannels,
  validateMultitrackClip,
  validateMultitrackTrack,
  validateMultitrackProject,
  validateInboxItem,
});

if (typeof globalThis !== 'undefined') {
  (globalThis as Record<string, unknown>).__XenMultitrackContracts = api;
}

export default api;
