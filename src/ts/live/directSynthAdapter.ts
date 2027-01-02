/* What a note for a direct synth (Psy Lab, Holomorph, Aetherloom, VST3, custom) means, in one place.

     Wave Starter, Keyboard → adaptDirectSynthNote ─┐
     Particle collision     → adaptParticleHit     ─┴→ __XenSynthRegistry.trigger → normalizeTrigger → provider

   Two levels travel with every note. `velocity` contains the lane's Volume slider and is for synths that only know note velocity.
   `rawVelocity` is the force of the gesture alone and is for synths that apply the slider on their own lane bus (gainMode 'lane-gain').
   Runs on the main thread once per note; nothing here is called from an audio callback. */
import type { AudioSeconds, Milliseconds, XenBranded } from '../core/units';
import type { DirectTrigger, LaneTint, NormalizedTrigger } from './synthRegistry';
import type { WaveAttackOptions } from './waveStarterVoice';
import { PARTICLE_REFERENCE_VOLUME } from '../runtime/particleTraffic';

/** Force of a gesture, without the Volume slider of its lane. */
export type GestureLevel = XenBranded<number, 'gestureLevel'>;
/** Force of a gesture times its lane's Volume. */
export type LaneLevel = XenBranded<number, 'laneLevel'>;
export type DirectLane = 'wave' | 'keyboard' | 'particle';

/** Slider position at which a lane plays at its nominal level. */
export const NOMINAL_LANE_VOLUME: Readonly<Record<DirectLane, number>> = Object.freeze({
  wave: 0.3,
  keyboard: 0.3,
  particle: PARTICLE_REFERENCE_VOLUME,
});
/** Length of a note whose caller gave none. */
export const DEFAULT_LENGTH_MS = Object.freeze({ preview: 520, particle: 220, waveTap: 600, pulseMin: 40, pulseMax: 420 });
const PULSE_INTERVAL_MS = 240, PULSE_DUTY = 0.72;
const TOUCH = 0.8, QUIETEST = 0.03, LOUDEST = 1.2;
/** Collisions are far quieter than keys; this brings their level into the range of a note velocity. */
const PARTICLE_DRIVE = 2.6, PARTICLE_QUIETEST = 0.04;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const finite = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const positive = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined);

/** Older callers still say "klaviatur" and "wellenstart". */
export function normalizeDirectLane(lane?: string | null): DirectLane {
  return lane === 'klaviatur' || lane === 'keyboard' ? 'keyboard' : lane === 'particle' ? 'particle' : 'wave';
}

/** Gain of a lane bus for a slider position; 1 when the position is unknown. */
export function laneGain(lane: string, volume: number | null | undefined): number {
  const v = finite(volume);
  return v === undefined ? 1 : clamp(v, 0, 1) / NOMINAL_LANE_VOLUME[normalizeDirectLane(lane)];
}

/** Volume sliders of the Live Room, with the defaults of a fresh room. */
export function laneVolumes(wave: unknown, keyboard: unknown, particle: unknown): Record<DirectLane, number> {
  return {
    wave: finite(wave) ?? 0.22,
    keyboard: finite(keyboard) ?? NOMINAL_LANE_VOLUME.keyboard,
    particle: finite(particle) ?? NOMINAL_LANE_VOLUME.particle,
  };
}

/** Both levels of a key or Wave Starter note. A closed slider is silence, not the quietest note. */
export function noteLevels(lane: string, volume: number | null | undefined, gesture: number): { velocity: LaneLevel; rawVelocity: GestureLevel } {
  const gain = laneGain(lane, volume);
  return {
    velocity: (gain <= 0 ? 0 : clamp(gesture * gain, QUIETEST, LOUDEST)) as LaneLevel,
    rawVelocity: clamp(gesture, 0, LOUDEST) as GestureLevel,
  };
}

/** How long a note sounds; null = until it is released. */
export function noteLength(note: {
  lane: DirectLane;
  isPreview?: boolean;
  isHoldPulse?: boolean;
  pointer?: boolean;
  gateMs?: number;
  holdIntervalMs?: number;
}): Milliseconds | null {
  const given = positive(note.gateMs), D = DEFAULT_LENGTH_MS;
  const ms = given !== undefined ? given
    : note.isPreview === true ? D.preview
    : note.lane === 'particle' ? D.particle
    : note.isHoldPulse === true ? clamp((positive(note.holdIntervalMs) ?? PULSE_INTERVAL_MS) * PULSE_DUTY, D.pulseMin, D.pulseMax)
    : note.lane === 'keyboard' || note.pointer === true ? null
    : D.waveTap;
  return ms as Milliseconds | null;
}

/** Where in the playing field a note was struck, with the gradients that are on. */
export interface FieldPosition {
  x: number;
  width: number;
  tOn: boolean;
  tMode: string;
  vOn: boolean;
  vMode: string;
}
/** A note as the Live Room asks for it. */
export interface DirectNote {
  sound: string;
  keyboard: boolean;
  hz: number;
  /** Volume slider of the lane. */
  volume?: number;
  field?: FieldPosition | null;
  opts?: WaveAttackOptions & { isPreview?: boolean } | null;
}
export interface DirectNoteHost {
  /** Key that is being pressed, and whether the mouse plays. */
  key: { code: string | null; pointer: boolean };
  nextSeq(): number;
  volumeGradient(x: number, enabled: boolean, mode: string): number;
  tint(x: number, enabled: boolean, mode: string): LaneTint | null;
  macro(enabled: boolean, mode: string, position: number): number | null;
  touchGain(code: string): number;
}

/** Null = not a note. */
export function adaptDirectSynthNote(note: DirectNote, host: DirectNoteHost): DirectTrigger | null {
  const { keyboard, hz } = note, opts = note.opts ?? {}, { code } = host.key;
  if (!note.sound || !(hz > 0) || !Number.isFinite(hz)) return null;
  const lane = keyboard ? 'keyboard' : 'wave';
  const isPreview = opts.isPreview === true;
  const holdIntervalMs = finite(opts.holdIntervalMs);
  const isHoldPulse = !isPreview && (opts.isHoldPulse === true || holdIntervalMs !== undefined);
  const pointer = !keyboard && !isPreview && !isHoldPulse && host.key.pointer;
  const enter = !host.key.pointer && (code === 'Enter' || code === 'NumpadEnter');
  const keyId = opts.holdKeyId
    || (isPreview ? 'prev'
      : keyboard ? code || 'hz' + Math.round(hz * 100)
      : pointer ? 'mouse'
      : enter ? 'Enter'
      : 'w' + host.nextSeq());
  // A preview plays the sound itself, without the gradients of the field or the touch of a key.
  const field = isPreview ? null : note.field;
  const gesture = TOUCH
    * (field ? host.volumeGradient(field.x, field.vOn, field.vMode) : 1)
    * (finite(opts.holdSlotGain) ?? 1)
    * (finite(opts.touchGain) ?? (keyboard && !isPreview ? host.touchGain(opts.holdKeyId || code || '') : 1));
  return {
    lane,
    keyId,
    id: note.sound,
    hz,
    ...noteLevels(lane, note.volume, gesture),
    macro: field ? host.macro(field.tOn, field.tMode, field.x / Math.max(1, field.width)) : null,
    tint: field ? host.tint(field.x, field.tOn, field.tMode) : null,
    pointer,
    isPreview,
    isHoldPulse,
    holdIntervalMs: holdIntervalMs as Milliseconds | undefined,
    gateMs: positive(opts.gateMs) as Milliseconds | undefined,
    opts: note.opts ?? null,
  };
}

/** Level of a collision that decides whether and how loud it plays: a synth with its own lane bus must not get the slider twice. */
export function particleLevel(hit: { volume: number; excitation?: number }, laneBus: boolean): number {
  return laneBus && typeof hit.excitation === 'number' ? hit.excitation * PARTICLE_REFERENCE_VOLUME : hit.volume;
}

export interface ParticleNote {
  freq: number;
  /** Audio time; missing = now. */
  when?: number;
  excitation?: number;
  sustainExtended?: boolean;
  previewDurationSec?: number;
  agentIndex?: number;
}
/** @param level result of `particleLevel` after the traffic limits. */
export function adaptParticleHit(
  hit: ParticleNote,
  sound: { id: string; laneBus: boolean; isPreview: boolean; impact?: DirectTrigger['impact'] },
  level: number
): DirectTrigger {
  const force = (v: number): number => clamp(v * PARTICLE_DRIVE, PARTICLE_QUIETEST, 1);
  const excitation = sound.laneBus ? undefined : finite(hit.excitation);
  const previewSec = finite(hit.previewDurationSec);
  return {
    lane: 'particle',
    keyId: sound.isPreview ? 'prev' : Number.isInteger(hit.agentIndex) ? 'a' + hit.agentIndex : undefined,
    id: sound.id,
    hz: hit.freq,
    velocity: force(level) as LaneLevel,
    rawVelocity: force(excitation === undefined ? level : excitation * PARTICLE_REFERENCE_VOLUME) as GestureLevel,
    when: hit.when as AudioSeconds | undefined,
    impact: sound.impact,
    gateMs: (hit.sustainExtended === true ? 680
      : previewSec !== undefined ? Math.max(120, previewSec * 1000)
      : sound.isPreview ? 380
      : DEFAULT_LENGTH_MS.particle) as Milliseconds,
    isPreview: sound.isPreview,
  };
}

/** A sound played for trying it out, at a fixed level and length. */
export function previewNote(lane: string, keyId: string, id: string, hz: number, level: number, lengthMs: number): DirectTrigger {
  return { lane, keyId, id, hz, velocity: level as LaneLevel, gateMs: lengthMs as Milliseconds, isPreview: true };
}

/** Last step before a provider: canonical lane, both levels, resolved length. Null = not a note.
    `gateMs` stays what the caller gave, so that a provider with its own default can tell the two apart. */
export function normalizeTrigger(req: DirectTrigger): NormalizedTrigger | null {
  if (!(req.hz > 0) || !Number.isFinite(req.hz)) return null;
  const velocity = req.velocity ?? req.rawVelocity ?? TOUCH, rawVelocity = req.rawVelocity ?? velocity;
  if (!Number.isFinite(velocity) || !Number.isFinite(rawVelocity)) return null;
  const lane = normalizeDirectLane(req.lane);
  return {
    ...req,
    lane,
    velocity: clamp(velocity, 0, LOUDEST) as LaneLevel,
    rawVelocity: clamp(rawVelocity, 0, LOUDEST) as GestureLevel,
    when: finite(req.when) as AudioSeconds | undefined,
    gateMs: positive(req.gateMs) as Milliseconds | undefined,
    lengthMs: noteLength({ ...req, lane }),
  };
}
