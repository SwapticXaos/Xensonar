/* N06: Pure TypeScript adapter and canonical level/timing contract in front of
   __xenDirectSynthNote and __XenSynthRegistry.trigger. */

export type DirectSynthLane = 'wave' | 'keyboard' | 'particle';
export type DirectSynthGainMode = 'velocity' | 'lane-gain';
export type DirectSynthGateMode = 'gated' | 'sustained';

export const DIRECT_SYNTH_LANES: readonly DirectSynthLane[] = Object.freeze(['wave', 'keyboard', 'particle']);
export const NOMINAL_LANE_VOLUME: Readonly<Record<DirectSynthLane, number>> = Object.freeze({
  wave: 0.3,
  keyboard: 0.3,
  particle: 0.165,
});
export const DEFAULT_GATE_MS = Object.freeze({
  preview: 520,
  particle: 220,
  waveTap: 600,
  holdFallbackIntervalMs: 240,
  holdDuty: 0.72,
  holdMin: 40,
  holdMax: 420,
  explicitMin: 30,
  previewMin: 80,
  explicitMax: 4000,
});

export interface DirectSynthShape {
  x: number;
  width: number;
  tOn?: boolean;
  tMode?: string;
  vOn?: boolean;
  vMode?: string;
}
export interface DirectSynthTint { wire: number; shine: number }
export interface DirectSynthImpact { brightness: number; attackHardness: number }
export interface DirectSynthTiming {
  readonly mode: DirectSynthGateMode;
  readonly gateMs: number | undefined;
  readonly when: number | undefined;
}
export interface DirectSynthLevel {
  readonly velocity: number;
  readonly rawVelocity: number;
  readonly laneVolume: number;
  readonly laneGain: number;
}
export interface DirectSynthKeyContextLike { code?: string | null; pointer?: boolean }
export interface DirectSynthAdapterDeps {
  keyCtx?: DirectSynthKeyContextLike | null;
  nextSeq?: () => number;
  evalVolumeGradient?: (x: number, enabled: boolean, mode: string | undefined) => number;
  evalTimbreTint?: (x: number, enabled: boolean, mode: string | undefined) => DirectSynthTint | null;
  evalMacro?: (enabled: boolean, mode: string | undefined, u: number) => number | null;
  evalTouchGain?: (keyId: string) => number;
}
export interface DirectSynthNoteRequest {
  id?: string;
  sound?: string;
  lane?: string;
  keyboard?: boolean;
  hz: number;
  volume?: number;
  shape?: DirectSynthShape | null;
  keyId?: string;
  holdKeyId?: string;
  pointer?: boolean;
  isPreview?: boolean;
  isHoldPulse?: boolean;
  holdIntervalMs?: number;
  holdSlotGain?: number;
  touchGain?: number;
  gateMs?: number;
  when?: number;
  startTimeSec?: number;
  directAudioTimeSec?: number;
  macro?: number | null;
  tint?: DirectSynthTint | null;
  impact?: DirectSynthImpact;
  opts?: Record<string, unknown> | null;
  [extra: string]: unknown;
}
export interface AdaptedDirectTrigger {
  lane: DirectSynthLane;
  keyId: string;
  id: string;
  hz: number;
  velocity: number;
  rawVelocity: number;
  laneVolume: number;
  laneGain: number;
  macro: number | null;
  tint: DirectSynthTint | null;
  impact?: DirectSynthImpact;
  pointer: boolean;
  isPreview: boolean;
  isHoldPulse: boolean;
  holdIntervalMs?: number;
  gateMs?: number;
  when?: number;
  timing: DirectSynthTiming;
  shape?: DirectSynthShape | null;
  opts?: Record<string, unknown> | null;
}

const isFin = Number.isFinite;
const cl = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const fin = (v: unknown): number | undefined => (typeof v === 'number' && isFin(v) ? v : undefined);
const pos = (v: unknown): number | undefined => (typeof v === 'number' && isFin(v) && v > 0 ? v : undefined);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export function normalizeDirectLane(lane?: string | null, fallback: DirectSynthLane = 'wave'): DirectSynthLane {
  if (lane === 'klaviatur' || lane === 'keyboard') return 'keyboard';
  if (lane === 'wellenstart' || lane === 'wave') return 'wave';
  if (lane === 'particle') return 'particle';
  return fallback;
}

export function isDirectTriggerRequestObject(arg: unknown): arg is DirectSynthNoteRequest {
  return !!arg && typeof arg === 'object' && !Array.isArray(arg);
}

export function computeLaneVolumeScale(lane: string | null | undefined, volume: number | null | undefined): number {
  const v = fin(volume);
  return v === undefined ? 1 : cl(v, 0, 1) / NOMINAL_LANE_VOLUME[normalizeDirectLane(lane)];
}

export function computeDirectSynthLevel(input: {
  lane?: string | null;
  volume?: number | null;
  gradientGain?: number | null;
  slotGain?: number | null;
  touchGain?: number | null;
  baseVelocity?: number | null;
}): DirectSynthLevel {
  const nom = NOMINAL_LANE_VOLUME[normalizeDirectLane(input.lane)];
  const v = fin(input.volume);
  const laneVolume = v === undefined ? nom : cl(v, 0, 1);
  const laneGain = laneVolume / nom;
  const rawVelocity = cl(
    (fin(input.baseVelocity) ?? 0.8) * (fin(input.gradientGain) ?? 1) * (fin(input.slotGain) ?? 1) * (fin(input.touchGain) ?? 1),
    0,
    1.2
  );
  const velocity = laneVolume <= 0 ? 0 : cl(rawVelocity * laneGain, 0.03, 1.2);
  return { velocity, rawVelocity, laneVolume, laneGain };
}

export function resolveScheduledWhen(input: {
  when?: unknown;
  startTimeSec?: unknown;
  directAudioTimeSec?: unknown;
}): number | undefined {
  for (const v of [input.when, input.startTimeSec, input.directAudioTimeSec]) {
    if (typeof v === 'number' && isFin(v) && v >= 0) return v;
  }
  return undefined;
}

export function resolveDirectSynthTiming(input: {
  lane?: string | null;
  isPreview?: boolean;
  isHoldPulse?: boolean;
  pointer?: boolean;
  gateMs?: unknown;
  holdIntervalMs?: unknown;
  when?: unknown;
  startTimeSec?: unknown;
  directAudioTimeSec?: unknown;
}): DirectSynthTiming {
  const lane = normalizeDirectLane(input.lane);
  const isPreview = input.isPreview === true;
  const when = resolveScheduledWhen(input);
  const g = pos(input.gateMs);
  const D = DEFAULT_GATE_MS;
  if (g !== undefined) return { mode: 'gated', gateMs: cl(g, isPreview ? D.previewMin : D.explicitMin, D.explicitMax), when };
  if (isPreview) return { mode: 'gated', gateMs: D.preview, when };
  if (lane === 'particle') return { mode: 'gated', gateMs: D.particle, when };
  if (input.isHoldPulse === true) {
    return { mode: 'gated', gateMs: cl((pos(input.holdIntervalMs) ?? D.holdFallbackIntervalMs) * D.holdDuty, D.holdMin, D.holdMax), when };
  }
  if (lane === 'keyboard' || input.pointer === true) return { mode: 'sustained', gateMs: undefined, when };
  return { mode: 'gated', gateMs: D.waveTap, when };
}

export function resolveProviderVelocity(
  req: { velocity?: unknown; rawVelocity?: unknown; isHoldPulse?: boolean } | null | undefined,
  opts?: { gainMode?: DirectSynthGainMode; hasLaneGain?: boolean; maxVelocity?: number; holdScale?: number }
): number {
  const maxV = pos(opts?.maxVelocity) ?? 1.2;
  const raw = fin(req?.rawVelocity);
  const vel = fin(req?.velocity);
  let base =
    opts?.gainMode === 'lane-gain' && opts.hasLaneGain === true && raw !== undefined
      ? cl(raw, 0, maxV)
      : vel !== undefined
        ? (vel <= 0 ? 0 : cl(vel, 0.03, maxV))
        : raw !== undefined
          ? (raw <= 0 ? 0 : cl(raw, 0.03, maxV))
          : 0.8;
  const hs = fin(opts?.holdScale);
  if (base > 0 && req?.isHoldPulse && hs !== undefined) base *= hs;
  return base;
}

export function adaptDirectSynthNoteInput(
  input: DirectSynthNoteRequest,
  deps: DirectSynthAdapterDeps = {}
): AdaptedDirectTrigger | null {
  const id = str(input.id) || str(input.sound);
  const hz = Number(input.hz);
  if (!id || !isFin(hz) || hz <= 0) return null;

  const opts = (input.opts && typeof input.opts === 'object' ? input.opts : {}) as Record<string, unknown>;
  const lane: DirectSynthLane =
    typeof input.lane === 'string' ? normalizeDirectLane(input.lane) : input.keyboard ? 'keyboard' : 'wave';
  const isPreview = input.isPreview === true || opts.isPreview === true;
  const shape = input.shape ?? null;
  const ctx = deps.keyCtx;
  const ctxCode = str(ctx?.code);
  const holdIntervalMs = fin(input.holdIntervalMs) ?? fin(opts.holdIntervalMs);
  const isHoldPulse = !isPreview && (input.isHoldPulse === true || opts.isHoldPulse === true || holdIntervalMs !== undefined);
  const pointer =
    lane === 'wave' && !isPreview && !isHoldPulse &&
    (typeof input.pointer === 'boolean' ? input.pointer : ctx?.pointer === true);
  const explicitKeyId = str(input.keyId) || str(input.holdKeyId) || str(opts.holdKeyId);

  const keyId =
    explicitKeyId ||
    (isPreview
      ? 'prev'
      : lane === 'keyboard'
        ? ctxCode || 'hz' + Math.round(hz * 100)
        : pointer
          ? 'mouse'
          : lane === 'wave' && (ctxCode === 'Enter' || ctxCode === 'NumpadEnter')
            ? 'Enter'
            : (lane === 'particle' ? 'p' : 'w') + (deps.nextSeq ? deps.nextSeq() : 1));

  const useShape = !!shape && !isPreview;
  const level = computeDirectSynthLevel({
    lane,
    volume: input.volume,
    gradientGain: useShape && deps.evalVolumeGradient ? deps.evalVolumeGradient(shape.x, !!shape.vOn, shape.vMode) : 1,
    slotGain: fin(input.holdSlotGain) ?? fin(opts.holdSlotGain) ?? 1,
    touchGain:
      fin(input.touchGain) ??
      fin(opts.touchGain) ??
      (lane === 'keyboard' && !isPreview && deps.evalTouchGain ? deps.evalTouchGain(explicitKeyId || ctxCode) : 1),
  });
  const timing = resolveDirectSynthTiming({
    lane,
    isPreview,
    isHoldPulse,
    pointer,
    gateMs: pos(input.gateMs) ?? pos(opts.gateMs),
    holdIntervalMs,
    when: input.when ?? opts.when,
    startTimeSec: input.startTimeSec ?? opts.startTimeSec,
    directAudioTimeSec: input.directAudioTimeSec ?? opts.directAudioTimeSec,
  });

  const out: AdaptedDirectTrigger = {
    lane,
    keyId,
    id,
    hz,
    velocity: level.velocity,
    rawVelocity: level.rawVelocity,
    laneVolume: level.laneVolume,
    laneGain: level.laneGain,
    macro:
      input.macro !== undefined
        ? input.macro
        : useShape && deps.evalMacro
          ? deps.evalMacro(!!shape.tOn, shape.tMode, shape.x / Math.max(1, shape.width))
          : null,
    tint:
      input.tint !== undefined
        ? input.tint
        : useShape && deps.evalTimbreTint
          ? deps.evalTimbreTint(shape.x, !!shape.tOn, shape.tMode)
          : null,
    pointer,
    isPreview,
    isHoldPulse,
    holdIntervalMs,
    gateMs: timing.gateMs,
    when: timing.when,
    timing,
    shape,
    opts: input.opts ?? null,
  };
  if (input.impact) out.impact = input.impact;
  return out;
}

export function normalizeRegistryTrigger<T extends Record<string, unknown>>(
  req: T,
  capabilities?: { gainMode?: DirectSynthGainMode } | null
): T & {
  lane: DirectSynthLane;
  velocity: number;
  rawVelocity: number;
  gateMs?: number;
  when?: number;
  timing: DirectSynthTiming;
} {
  const lane = normalizeDirectLane(typeof req.lane === 'string' ? req.lane : undefined, 'wave');
  const timing = resolveDirectSynthTiming({
    lane,
    isPreview: req.isPreview === true,
    isHoldPulse: req.isHoldPulse === true,
    pointer: req.pointer === true,
    gateMs: req.gateMs,
    holdIntervalMs: req.holdIntervalMs,
    when: req.when,
    startTimeSec: req.startTimeSec,
    directAudioTimeSec: req.directAudioTimeSec,
  });
  const v = fin(req.velocity);
  const r = fin(req.rawVelocity);
  const velocity = v !== undefined ? (v <= 0 ? 0 : cl(v, 0.03, 1.2)) : r !== undefined ? cl(r, 0, 1.2) : 0.8;
  const rawVelocity = r !== undefined ? cl(r, 0, 1.2) : v !== undefined ? cl(v, 0, 1.2) : 0.8;
  const out = { ...req, lane, velocity, rawVelocity, gateMs: timing.gateMs, when: timing.when, timing };
  const lv = fin(req.laneVolume);
  if (capabilities?.gainMode === 'lane-gain' && lv !== undefined) {
    (out as Record<string, unknown>).laneVolume = cl(lv, 0, 1);
  }
  return out;
}
