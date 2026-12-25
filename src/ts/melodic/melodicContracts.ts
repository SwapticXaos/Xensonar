/* MELODIC-TS-01: Semantic unit types, microtonal pitch math, and explicit boundary
   validators for XenSonar Melodic Loop (Room II / Canonical composer, P3.5 restore,
   and Forge transfer handoffs). Zone: COLD/WARM (zero audio-thread allocations). */

declare const __mlUnitBrand: unique symbol;

export type FrequencyHz = number & { readonly [__mlUnitBrand]: 'frequencyHz' };
export type PitchRatio = number & { readonly [__mlUnitBrand]: 'pitchRatio' };
export type Cents = number & { readonly [__mlUnitBrand]: 'cents' };
export type StepIndex = number & { readonly [__mlUnitBrand]: 'stepIndex' };
export type StepDuration = number & { readonly [__mlUnitBrand]: 'stepDuration' };
export type BeatPosition = number & { readonly [__mlUnitBrand]: 'beatPosition' };
export type TempoBpm = number & { readonly [__mlUnitBrand]: 'tempoBpm' };
export type AudioSeconds = number & { readonly [__mlUnitBrand]: 'audioSeconds' };
export type NormalizedUnit = number & { readonly [__mlUnitBrand]: 'normalized01' };
export type StereoPan = number & { readonly [__mlUnitBrand]: 'stereoPan' };
export type TrackId = string & { readonly [__mlUnitBrand]: 'trackId' };
export type NoteId = string & { readonly [__mlUnitBrand]: 'noteId' };
export type PatternId = string & { readonly [__mlUnitBrand]: 'patternId' };

export const ML_CONTRACTS_VERSION = 'melodic-contracts-v1';
export const ML_MIN_BASE_HZ = 30;
export const ML_MAX_BASE_HZ = 1200;
export const ML_MAX_TRACKS = 64;
export const ML_MAX_STEPS = 512;
export const ML_RESTORE_MODES = Object.freeze(['merge', 'replace', 'differential'] as const);
export type MelodicRestoreMode = (typeof ML_RESTORE_MODES)[number];
export type MelodicHandoffRoute = 'edit' | 'spectral';

const isFin = Number.isFinite;
const clamp = (v: number, lo: number, hi: number, fb: number): number =>
  isFin(v) ? Math.max(lo, Math.min(hi, v)) : fb;
const inRange = (v: unknown, lo: number, hi: number): boolean => {
  const n = Number(v);
  return isFin(n) && n >= lo && n <= hi;
};
const nonEmpty = (v: unknown): boolean => typeof v === 'string' && v.trim().length > 0;

export const asFrequencyHz = (v: number, fb = 220): FrequencyHz =>
  (isFin(v) && v > 0 ? v : fb > 0 ? fb : 220) as FrequencyHz;
export const asBaseHz = (v: number): FrequencyHz =>
  clamp(v, ML_MIN_BASE_HZ, ML_MAX_BASE_HZ, 220) as FrequencyHz;
export const asPitchRatio = (v: number): PitchRatio =>
  (isFin(v) && v > 0 ? v : 1) as PitchRatio;
export const asCents = (v: number): Cents => (isFin(v) ? v : 0) as Cents;
export const asStepIndex = (v: number): StepIndex =>
  (isFin(v) ? Math.max(0, Math.floor(v)) : 0) as StepIndex;
export const asStepDuration = (v: number): StepDuration =>
  (isFin(v) && v > 0 ? v : 1) as StepDuration;
export const asBeatPosition = (v: number): BeatPosition =>
  (isFin(v) ? Math.max(0, v) : 0) as BeatPosition;
export const asTempoBpm = (v: number, fb = 108): TempoBpm => clamp(v, 20, 400, fb) as TempoBpm;
export const asAudioSeconds = (v: number): AudioSeconds =>
  (isFin(v) ? Math.max(0, v) : 0) as AudioSeconds;
export const asNormalizedUnit = (v: number): NormalizedUnit => clamp(v, 0, 1, 0) as NormalizedUnit;
export const asStereoPan = (v: number): StereoPan => clamp(v, -1, 1, 0) as StereoPan;
export const asTrackId = (id: string): TrackId => (nonEmpty(id) ? id.trim() : 'track-1') as TrackId;
export const asNoteId = (id: string): NoteId => (nonEmpty(id) ? id.trim() : 'note-1') as NoteId;
export const asPatternId = (id: string): PatternId =>
  (nonEmpty(id) ? id.trim() : 'pattern-1') as PatternId;

/** Microtonal pitch resolution matching canonical eF(): baseHz * ratio * 2^(offsetCents/1200). */
export const resolveMicrotonalHz = (
  baseHz: FrequencyHz,
  ratio: PitchRatio,
  offsetCents: Cents = 0 as Cents
): FrequencyHz => {
  const b = clamp(baseHz, ML_MIN_BASE_HZ, ML_MAX_BASE_HZ, 220);
  const r = isFin(ratio) && ratio > 0 ? ratio : 1;
  const c = isFin(offsetCents) ? offsetCents : 0;
  return (b * r * Math.pow(2, c / 1200)) as FrequencyHz;
};

export const stepsToSeconds = (
  steps: StepIndex | StepDuration,
  bpm: TempoBpm,
  stepsPerBeat = 4
): AudioSeconds => {
  const spb = isFin(stepsPerBeat) && stepsPerBeat > 0 ? stepsPerBeat : 4;
  return (((isFin(steps) ? Math.max(0, steps) : 0) / spb) * (60 / asTempoBpm(bpm))) as AudioSeconds;
};

export const secondsToSteps = (
  sec: AudioSeconds,
  bpm: TempoBpm,
  stepsPerBeat = 4
): StepDuration => {
  const spb = isFin(stepsPerBeat) && stepsPerBeat > 0 ? stepsPerBeat : 4;
  return (((isFin(sec) ? Math.max(0, sec) : 0) * asTempoBpm(bpm)) / 60 * spb) as StepDuration;
};

export interface MelodicValidationResult {
  readonly ok: boolean;
  readonly reason: string | null;
}

const OK: MelodicValidationResult = Object.freeze({ ok: true, reason: null });
const fail = (reason: string): MelodicValidationResult => Object.freeze({ ok: false, reason });

export function validatePitchStep(step: unknown): MelodicValidationResult {
  if (!step || typeof step !== 'object') return fail('pitchStep must be object');
  const s = step as Record<string, unknown>;
  const hasHz = typeof s.hz === 'number' && isFin(s.hz) && s.hz > 0;
  const hasRatio = typeof s.ratio === 'number' && isFin(s.ratio) && s.ratio > 0;
  if (!hasHz && !hasRatio) return fail('pitchStep needs positive hz or ratio');
  if (s.offsetCents !== undefined && !isFin(Number(s.offsetCents))) {
    return fail('pitchStep offsetCents non-finite');
  }
  return OK;
}

export function validateMelodicNote(note: unknown, maxSteps = ML_MAX_STEPS): MelodicValidationResult {
  if (!note || typeof note !== 'object') return fail('note must be object');
  const n = note as Record<string, unknown>;
  if (!inRange(n.step, 0, maxSteps)) return fail('note step out of range');
  const dur = Number(n.duration ?? n.len ?? 1);
  if (!isFin(dur) || dur <= 0) return fail('note duration <= 0');
  if (n.velocity !== undefined && !inRange(n.velocity, 0, 1)) return fail('note velocity out of [0,1]');
  if (n.pitchIndex !== undefined && (!isFin(Number(n.pitchIndex)) || Number(n.pitchIndex) < 0)) {
    return fail('note pitchIndex < 0');
  }
  return OK;
}

export function validateMelodicTrack(track: unknown): MelodicValidationResult {
  if (!track || typeof track !== 'object') return fail('track must be object');
  const t = track as Record<string, unknown>;
  if (!nonEmpty(t.id)) return fail('track requires id');
  if (t.gain !== undefined && !inRange(t.gain, 0, 2)) return fail('track gain out of [0,2]');
  if (t.pan !== undefined && !inRange(t.pan, -1, 1)) return fail('track pan out of [-1,1]');
  if (t.notes !== undefined) {
    if (!Array.isArray(t.notes)) return fail('track notes must be array');
    for (let i = 0; i < t.notes.length; i++) {
      const nv = validateMelodicNote(t.notes[i]);
      if (!nv.ok) return fail(`track ${t.id} note[${i}]: ${nv.reason}`);
    }
  }
  return OK;
}

export function validateComposerSnapshot(composer: unknown): MelodicValidationResult {
  if (!composer || typeof composer !== 'object') return fail('composer must be object');
  const c = composer as Record<string, unknown>;
  if (!inRange(c.baseHz, ML_MIN_BASE_HZ, ML_MAX_BASE_HZ)) return fail('baseHz out of [30,1200]');
  if (c.bpm !== undefined && !inRange(c.bpm, 20, 400)) return fail('bpm out of [20,400]');
  if (!Array.isArray(c.pitchSteps) || !c.pitchSteps.length) return fail('pitchSteps empty');
  for (let i = 0; i < c.pitchSteps.length; i++) {
    const pv = validatePitchStep(c.pitchSteps[i]);
    if (!pv.ok) return fail(`pitchSteps[${i}]: ${pv.reason}`);
  }
  if (!Array.isArray(c.tracks) || !c.tracks.length || c.tracks.length > ML_MAX_TRACKS) {
    return fail(`tracks must be 1..${ML_MAX_TRACKS}`);
  }
  for (let i = 0; i < c.tracks.length; i++) {
    const tv = validateMelodicTrack(c.tracks[i]);
    if (!tv.ok) return fail(`tracks[${i}]: ${tv.reason}`);
  }
  return OK;
}

export function validateRestoreMode(mode: unknown): mode is MelodicRestoreMode {
  return mode === 'merge' || mode === 'replace' || mode === 'differential';
}

export function validateForgeTransferRequest(req: unknown): MelodicValidationResult {
  if (!req || typeof req !== 'object') return fail('transfer must be object');
  const r = req as Record<string, unknown>;
  if (r.route !== undefined && r.route !== 'edit' && r.route !== 'spectral') {
    return fail('invalid handoff route');
  }
  return validateComposerSnapshot(r.composer);
}

const api = Object.freeze({
  version: ML_CONTRACTS_VERSION,
  ML_MIN_BASE_HZ,
  ML_MAX_BASE_HZ,
  ML_MAX_TRACKS,
  ML_MAX_STEPS,
  ML_RESTORE_MODES,
  asFrequencyHz,
  asBaseHz,
  asPitchRatio,
  asCents,
  asStepIndex,
  asStepDuration,
  asBeatPosition,
  asTempoBpm,
  asAudioSeconds,
  asNormalizedUnit,
  asStereoPan,
  asTrackId,
  asNoteId,
  asPatternId,
  resolveMicrotonalHz,
  stepsToSeconds,
  secondsToSteps,
  validatePitchStep,
  validateMelodicNote,
  validateMelodicTrack,
  validateComposerSnapshot,
  validateRestoreMode,
  validateForgeTransferRequest,
});

if (typeof globalThis !== 'undefined') {
  (globalThis as Record<string, unknown>).__XenMelodicContracts = api;
}

export default api;
