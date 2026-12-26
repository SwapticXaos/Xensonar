/* TS-MOD-42: Room 3 (Myzel / Nodal) resident excitation timing, cooldown, and re-entry.
     1. geometry   projects resident coordinates from topology space to playfield space and tests expanding rings/sectors
     2. frame      decays every resident node's energy and couples unmuted residents to the oscillator ball
     3. excitation fires wave/sector resident hits with 120 ms ripple / 110 ms sector per-node cooldowns and sub-frame timing

   Production source: `kRe`, `AM`, `xM`, `C9`, `k9`, `j1`, `V8`, `IRe`/`LRe`, `ERe`/`BRe`
     (`src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js`).
   Zone: HOT-safe (called per animation frame; no DOM, no audio nodes). */

import { clampNum } from '../core/numeric';

export const RESIDENT_RING_PAD_PX = 8;
export const RESIDENT_RIPPLE_COOLDOWN_MS = 120;
export const RESIDENT_SECTOR_COOLDOWN_MS = 110;
export const RESIDENT_ENERGY_DECAY_FACTOR = 0.965;
export const RESIDENT_ENERGY_DECAY_FLOOR_SUB = 0.0035;
export const RESIDENT_BALL_COUPLING_RADIUS_PX = 92;
export const RESIDENT_BALL_COUPLING_MIN_PROXIMITY = 0.04;
export const RESIDENT_SECTOR_HALF_ANGLE_RAD = Math.PI / 4;
export const RESIDENT_SUBFRAME_STEP_MS = 16;

export type WaveDecayMode = 'abrupt' | 'linear' | 'bellcurve' | 'exponential' | 'late_falloff' | string;
export type SectorDirection = 'right' | 'up' | 'left' | 'down' | string;

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface ResidentSourceNode {
  x: number;
  y: number;
  freq: number;
  label: string;
  energy?: number;
  residentId?: string;
  residentMuted?: boolean;
  isCustomResident?: boolean;
  customResidentSound?: string;
  customResidentElasticPitch?: boolean;
}

export interface MappedResident<TNode extends ResidentSourceNode = ResidentSourceNode> {
  node: TNode;
  x: number;
  y: number;
  id: string;
}

export interface ResidentProjectionFrame<TNode extends ResidentSourceNode = ResidentSourceNode> {
  active: boolean;
  residents: MappedResident<TNode>[];
  nodeCount: number;
  mappedCount: number;
}

export interface ResidentExcitationConfig {
  residentBallCoupling: {
    oscillatorBall: boolean;
  };
  residentWaveExcitation: {
    sonarWaves: boolean;
  };
  residentElasticPitch?: boolean;
}

export interface ResidentWaveRipple {
  x: number;
  y: number;
  radius: number;
  prevRadius?: number;
  maxRadius: number;
  decay?: WaveDecayMode;
}

export interface ResidentSectorPulse {
  x: number;
  y: number;
  radius: number;
  prevRadius?: number;
  maxRadius: number;
  decay?: WaveDecayMode;
  direction?: SectorDirection;
}

export interface ResidentExcitationEvent {
  targetKind: 'resident';
  sourceKind: 'ripple' | 'sector';
  targetId: string;
  freq: number;
  amp: number;
  x: number;
  y: number;
  waveGain: number;
  occurredAtMs: number;
  soundSelectionId: string | undefined;
  elasticPitchEnabled: boolean;
}

export interface ResidentCooldownStore<TNode extends object = object> {
  get(node: TNode): number | undefined;
  set(node: TNode, lastHitMs: number): unknown;
}

export interface PrepareResidentFrameInput<TNode extends ResidentSourceNode = ResidentSourceNode> {
  active: boolean;
  config: Pick<ResidentExcitationConfig, 'residentBallCoupling'>;
  nodes: readonly TNode[];
  oscillatorBall?: Point2D | null;
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
}

export interface CollectResidentExcitationsInput<TNode extends ResidentSourceNode = ResidentSourceNode> {
  frame: ResidentProjectionFrame<TNode>;
  active: boolean;
  config: Pick<ResidentExcitationConfig, 'residentWaveExcitation' | 'residentElasticPitch'>;
  ripples: readonly ResidentWaveRipple[];
  sectorPulses: readonly ResidentSectorPulse[];
  nowMs: number;
  targetFreq: number;
  cooldownStore?: ResidentCooldownStore<TNode>;
  evaluateDecay?: (normRadius: number, decay: WaveDecayMode | undefined) => number;
}

const DEFAULT_COOLDOWN_STORE = new WeakMap<object, number>();

/** Creates an isolated per-node cooldown store (WeakMap-backed so removed nodes are GC-eligible). */
export function createResidentCooldownStore<TNode extends object = object>(): ResidentCooldownStore<TNode> {
  return new WeakMap<TNode, number>();
}

/** Projects a topology-space point into target playfield pixel coordinates, clamped to `[0..target]`. */
export function projectResidentPoint(
  point: Point2D,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number,
): { x: number; y: number } {
  const scaleX = targetWidth / Math.max(1, sourceWidth);
  const scaleY = targetHeight / Math.max(1, sourceHeight);
  return {
    x: clampNum(point.x * scaleX, 0, targetWidth),
    y: clampNum(point.y * scaleY, 0, targetHeight),
  };
}

/** Tests whether `distance` lies within the expanding shell `[min(prevR, r) - pad, max(prevR, r) + pad]`. */
export function isWithinExpandingRing(distance: number, prevRadius: number, radius: number, pad = 0): boolean {
  const lo = Math.min(prevRadius, radius) - pad;
  const hi = Math.max(prevRadius, radius) + pad;
  return distance >= lo && distance <= hi;
}

/** Estimates normalized sub-frame crossing fraction in `[0..1]` between `prevRadius` and `radius`. */
export function expandingRingCrossingFraction(distance: number, prevRadius: number, radius: number): number {
  const delta = radius - prevRadius;
  return Math.abs(delta) < 1e-4 ? 1 : clampNum((distance - prevRadius) / delta, 0, 1);
}

/** Wraps `angle - reference` into `[-PI, PI]`. */
export function wrapAngleRadians(angle: number, reference: number): number {
  let diff = angle - reference;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** Maps a cardinal sector direction string to its central angle in radians. */
export function sectorDirectionAngleRad(direction: SectorDirection | undefined): number {
  if (direction === 'right') return 0;
  if (direction === 'up') return -Math.PI / 2;
  if (direction === 'left') return Math.PI;
  return Math.PI / 2;
}

/** Evaluates wave amplitude decay profile (`J3` / `Ex`) at normalized radial progress `normRadius` in `[0..1]`. */
export function evaluateWaveDecayGain(normRadius: number, decay: WaveDecayMode | undefined): number {
  const t = clampNum(normRadius, 0, 1);
  if (decay === 'abrupt') return 1;
  if (decay === 'linear') return Math.max(0.04, 1 - t);
  if (decay === 'bellcurve') return Math.max(0.02, Math.exp(-Math.pow(t * 3.6, 2)));
  if (decay === 'exponential') return Math.max(0.02, Math.exp(-t * 5.2));
  if (decay === 'late_falloff') {
    return t < 0.65 ? 1 - t * 0.18 : Math.max(0.02, 0.88 - Math.pow((t - 0.65) / 0.35, 1.35));
  }
  return 1;
}

/**
 * Decays energy on all resident nodes, projects unmuted nodes into target playfield space,
 * and applies oscillator-ball proximity coupling when enabled.
 */
export function prepareResidentProjectionFrame<TNode extends ResidentSourceNode>(
  input: PrepareResidentFrameInput<TNode>,
): ResidentProjectionFrame<TNode> {
  const { active, config, nodes, oscillatorBall, sourceWidth, sourceHeight, targetWidth, targetHeight } = input;

  for (const node of nodes) {
    node.energy = Math.max(0, (node.energy ?? 0) * RESIDENT_ENERGY_DECAY_FACTOR - RESIDENT_ENERGY_DECAY_FLOOR_SUB);
  }

  if (!active) {
    return { active: false, residents: [], nodeCount: nodes.length, mappedCount: 0 };
  }

  const residents: MappedResident<TNode>[] = [];
  for (const node of nodes) {
    if (node.residentMuted) continue;
    const projected = projectResidentPoint(node, sourceWidth, sourceHeight, targetWidth, targetHeight);
    residents.push({
      node,
      x: projected.x,
      y: projected.y,
      id: node.residentId ?? node.label,
    });
  }

  if (config.residentBallCoupling.oscillatorBall && oscillatorBall) {
    for (const resident of residents) {
      const dx = oscillatorBall.x - resident.x;
      const dy = oscillatorBall.y - resident.y;
      const dist = Math.hypot(dx, dy);
      const proximity = clampNum(1 - dist / RESIDENT_BALL_COUPLING_RADIUS_PX, 0, 1);
      if (proximity > RESIDENT_BALL_COUPLING_MIN_PROXIMITY) {
        resident.node.energy = Math.max(resident.node.energy ?? 0, 0.12 + proximity * 0.8);
      }
    }
  }

  return {
    active: true,
    residents,
    nodeCount: nodes.length,
    mappedCount: residents.length,
  };
}

/**
 * Evaluates wave ripple and directional sector-pulse hits against projected residents,
 * enforcing per-node cooldowns (120 ms for ripples, 110 ms for sector pulses) and sub-frame timing.
 * At most one excitation event is emitted per resident per frame; a ripple hit preempts sector pulses.
 */
export function collectResidentWaveExcitations<TNode extends ResidentSourceNode>(
  input: CollectResidentExcitationsInput<TNode>,
): ResidentExcitationEvent[] {
  const {
    frame,
    active,
    config,
    ripples,
    sectorPulses,
    nowMs,
    targetFreq,
    cooldownStore = DEFAULT_COOLDOWN_STORE as ResidentCooldownStore<TNode>,
    evaluateDecay = evaluateWaveDecayGain,
  } = input;

  if (!active || !frame.active || !config.residentWaveExcitation.sonarWaves) return [];
  if (frame.residents.length === 0 || (ripples.length === 0 && sectorPulses.length === 0)) return [];

  const events: ResidentExcitationEvent[] = [];

  for (const resident of frame.residents) {
    const node = resident.node;
    const lastRippleCheckMs = cooldownStore.get(node) ?? -Infinity;
    let hitByRipple = false;

    for (const ripple of ripples) {
      const dx = resident.x - ripple.x;
      const dy = resident.y - ripple.y;
      const dist = Math.hypot(dx, dy);
      const prevR = ripple.prevRadius ?? Math.max(0, ripple.radius - 6);
      if (!isWithinExpandingRing(dist, prevR, ripple.radius, RESIDENT_RING_PAD_PX)) continue;
      if (nowMs - lastRippleCheckMs < RESIDENT_RIPPLE_COOLDOWN_MS) continue;

      const frac = expandingRingCrossingFraction(dist, prevR, ripple.radius);
      const normRadius = ripple.maxRadius > 0 ? (prevR + (ripple.radius - prevR) * frac) / ripple.maxRadius : 0;
      const waveGain = evaluateDecay(normRadius, ripple.decay);

      cooldownStore.set(node, nowMs);
      node.energy = Math.max(node.energy ?? 0, 0.24 + waveGain * 0.7);
      events.push({
        targetKind: 'resident',
        sourceKind: 'ripple',
        targetId: resident.id,
        freq: clampNum(targetFreq * Math.max(0.125, node.freq / Math.max(1, targetFreq)), 80, 2400),
        amp: clampNum(0.05 + waveGain * 0.17, 0.04, 0.24),
        x: resident.x,
        y: resident.y,
        waveGain,
        occurredAtMs: nowMs - (1 - frac) * RESIDENT_SUBFRAME_STEP_MS,
        soundSelectionId: node.isCustomResident ? node.customResidentSound : undefined,
        elasticPitchEnabled: node.isCustomResident ? !!node.customResidentElasticPitch : !!config.residentElasticPitch,
      });
      hitByRipple = true;
      break;
    }

    if (hitByRipple) continue;

    for (const sector of sectorPulses) {
      const lastSectorCheckMs = cooldownStore.get(node) ?? -Infinity;
      if (nowMs - lastSectorCheckMs < RESIDENT_SECTOR_COOLDOWN_MS) break;

      const dx = resident.x - sector.x;
      const dy = resident.y - sector.y;
      const dist = Math.hypot(dx, dy);
      const prevR = sector.prevRadius ?? Math.max(0, sector.radius - 6);
      if (!isWithinExpandingRing(dist, prevR, sector.radius, RESIDENT_RING_PAD_PX)) continue;

      const centerAngle = sectorDirectionAngleRad(sector.direction);
      const angleDiff = wrapAngleRadians(Math.atan2(dy, dx), centerAngle);
      if (Math.abs(angleDiff) > RESIDENT_SECTOR_HALF_ANGLE_RAD) continue;

      const frac = expandingRingCrossingFraction(dist, prevR, sector.radius);
      const normRadius = sector.maxRadius > 0 ? (prevR + (sector.radius - prevR) * frac) / sector.maxRadius : 0;
      const waveGain = evaluateDecay(normRadius, sector.decay);

      cooldownStore.set(node, nowMs);
      node.energy = Math.max(node.energy ?? 0, 0.24 + waveGain * 0.78);
      events.push({
        targetKind: 'resident',
        sourceKind: 'sector',
        targetId: resident.id,
        freq: clampNum(targetFreq * Math.max(0.125, node.freq / Math.max(1, targetFreq)), 80, 2400),
        amp: clampNum(
          (0.06 + 0.15 * (1 - Math.abs(angleDiff) / RESIDENT_SECTOR_HALF_ANGLE_RAD)) * Math.max(0.4, waveGain),
          0.04,
          0.23,
        ),
        x: resident.x,
        y: resident.y,
        waveGain,
        occurredAtMs: nowMs - (1 - frac) * RESIDENT_SUBFRAME_STEP_MS,
        soundSelectionId: node.isCustomResident ? node.customResidentSound : undefined,
        elasticPitchEnabled: node.isCustomResident ? !!node.customResidentElasticPitch : !!config.residentElasticPitch,
      });
      break;
    }
  }

  return events;
}
