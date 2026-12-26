/**
 * TS-MOD-42: Room 3 / Myzel Spatial Topology, Aura Field Probe, Constellation,
 *            Resident Sonar-Wave Excitation & Room 3 Body Memoization Engine
 *
 * BDAR evolutionary recombination of:
 *   - Historical TS donors (origin/reference/ts-400.2):
 *       src/features/topology/myzelRoom3FramePhysics.ts
 *       src/features/topology/myzelRoom3FrameMetrics.ts
 *       src/features/topology/myzelRoom3SnapshotAssembly.ts
 *       src/features/topology/myzelRoom3Frame.ts
 *   - Functional carrier (main):
 *       src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js
 *       (`Ywe`, `lk`, `Jwe`, `wn`, `eE`, `D8`, `A9`, `x9`, `nRe`, `M9`, `rRe`, `tE`, `w9`,
 *        `oRe`, `iRe`, `sRe`, `lRe`, `cRe`, `p0`, `vM`, `bd`, `N8`, `ck`, `uRe`, `R9`,
 *        `_8`/`z1` deduplicated, `dRe`, `mRe`, `pRe`, `hRe`, `fRe`, `bRe`, `yRe`, `h0`, `f0`,
 *        `j8`, `SRe`, `vRe`, `ARe`, `xRe`, `MRe`, `wRe`, `CRe`, `kRe`, `AM`, `xM`, `C9`, `k9`,
 *        `IRe`, `ERe`, `__xenPrepareRoom3Body`)
 *
 * Also deduplicates `_8` and `z1` into a single `computeAuraFalloff`.
 * Zero DOM/window mutations; compiled into the unified `__XenCore` bundle as
 * `__XenTs_room3TopologyEngine`.
 */

import { clampFiniteHi, clampNum, clampUnit, meanOf } from '../core/numeric';

/* ============================================================================
 * Core Geometry & Node Types
 * ========================================================================== */

export interface Point2D {
  x: number;
  y: number;
}

export interface TopologyCursor extends Point2D {
  vx: number;
  vy: number;
}

export interface TopologyNodeLike extends Point2D {
  id?: string;
  residentId?: string;
  label: string;
  freq: number;
  energy: number;
  ratio?: number;
  residentStepIndex?: number;
  residentMuted?: boolean;
  isCustomResident?: boolean;
  customResidentSound?: string;
  customResidentElasticPitch?: boolean;
  myzelEffectModuleType?: string;
  myzelEffectPresetId?: string;
  myzelAuraRadius?: number;
  myzelEffectStrength?: number;
  [key: string]: unknown;
}

export interface TopologyFrameParams {
  tension: number;
  slimLayers: number;
  rawReality?: number;
  [key: string]: unknown;
}

export type EffectModuleType =
  | 'drive'
  | 'wavefolder'
  | 'formant_filter'
  | 'shimmer_delay'
  | 'bitcrusher'
  | 'sub_harmonic'
  | 'comb_filter'
  | 'spectral_tilt'
  | 'grain_blur'
  | 'chorus'
  | 'resonator';

export type EffectFamily =
  | 'distortion'
  | 'formant'
  | 'delay'
  | 'noise'
  | 'sub'
  | 'filter'
  | 'spectral'
  | 'grain'
  | 'modulation'
  | 'resonator';

export type EffectPresetId =
  | 'dreckecke'
  | 'vokalecke'
  | 'shimmerhof'
  | 'metallcluster'
  | 'subwurzel'
  | 'glas'
  | 'metall'
  | 'luft'
  | 'koernung'
  | 'vokal'
  | 'custom'
  | 'koerper';

export interface NodeTimbreProfile {
  brightness: number;
  roughness: number;
  metallicity: number;
  breath: number;
  body: number;
  formant: number;
  partialBias: number;
  resonanceMass: number;
}

export interface EffectModuleContext {
  normalizedX?: number;
  normalizedY?: number;
  energy?: number;
  freq?: number;
  timbre: NodeTimbreProfile;
}

export interface SpatialEffectModule {
  type: EffectModuleType;
  family: EffectFamily;
  intensity: number;
  radius: number;
  falloff: number;
  params: Record<string, number>;
}

export interface NodeEffectSpec {
  id: EffectModuleType;
  label: string;
  family: EffectFamily;
  defaultRadius: number;
  module: (ctx: EffectModuleContext) => SpatialEffectModule;
}

export interface NodePresetSpec {
  id: EffectPresetId;
  label: string;
  defaultRadius: number;
  modules: (ctx: EffectModuleContext) => SpatialEffectModule[];
}

export interface NodeSpatialEffectConfig {
  presetId: EffectPresetId;
  presetLabel: string;
  effectId: EffectModuleType;
  effectLabel: string;
  auraRadius: number;
  source: string;
  timbre: NodeTimbreProfile;
  modules: SpatialEffectModule[];
}

export interface SpatialAudioNode {
  id: string;
  label: string;
  x: number;
  y: number;
  frequency: number;
  isCustomResident: boolean;
  muted: boolean;
  energy: number;
  config: NodeSpatialEffectConfig;
}

export interface SpatialEffectMix {
  wavefolderAmount: number;
  formantAmount: number;
  shimmerAmount: number;
  bitcrusherAmount: number;
  subAmount: number;
  resonatorAmount: number;
  grainBlurAmount: number;
  driveAmount: number;
  chorusAmount: number;
  spectralTilt: number;
  brightness: number;
  roughness: number;
  body: number;
  vowel: number;
  q: number;
}

export interface AuraOverlap {
  nodeAId: string;
  nodeBId: string;
  nodeALabel: string;
  nodeBLabel: string;
  presetA: EffectPresetId;
  presetB: EffectPresetId;
  familyA: EffectFamily;
  familyB: EffectFamily;
  x: number;
  y: number;
  distance: number;
  overlap: number;
  softness: number;
  interference: number;
  sparkle: number;
  hue: number;
}

export interface ConstellationGestalt {
  density: number;
  asymmetry: number;
  linearity: number;
  clusterMass: number;
  averageDistance: number;
  centroidX: number;
  centroidY: number;
  axisAngle: number;
  axisStrength: number;
  paletteWeights: {
    glassAir: number;
    metalCluster: number;
    reedFormant: number;
    unstableNoise: number;
    warmChoir: number;
  };
}

export interface ActiveBallRelation {
  nodeAId: string;
  nodeBId: string;
  nodeALabel: string;
  nodeBLabel: string;
  familyA: EffectFamily;
  familyB: EffectFamily;
  presetA: EffectPresetId;
  presetB: EffectPresetId;
  tension: number;
  crossModAmount: number;
  distance: number;
  distanceToBall: number;
}

export interface BallSpatialField {
  localHarmonicity: number;
  localFormantShift: number;
  localRoughness: number;
  localBrightness: number;
  localBody: number;
  nearestNodeWeight: number;
  relationTension: number;
  voidPressure: number;
  activeNodeIds: string[];
  activeRelations: ActiveBallRelation[];
  spatialEffectMix: SpatialEffectMix;
}

export interface SpatialFieldProbe {
  gestalt: ConstellationGestalt;
  ball: BallSpatialField;
  auraOverlaps: AuraOverlap[];
  nodeConfigs: SpatialAudioNode[];
}

export interface ConstellationSignature {
  ratios: [number, number, number];
  tension: number;
  brightness: number;
  centroidX: number;
  centroidY: number;
}

export interface ConstellationState extends ConstellationSignature {
  flux: number;
}

/* ============================================================================
 * Frame Physics & Constellation Signature (`Ywe`, `lk`, `Jwe`)
 * ========================================================================== */

/** Legacy `Ywe` */
export function stepTopologyPhysicsFrame(
  args: {
    nodes: readonly TopologyNodeLike[];
    cursor: TopologyCursor;
    params: Pick<TopologyFrameParams, 'tension' | 'slimLayers'>;
    baseFreq: number;
    width: number;
    height: number;
  },
  randomFn: () => number = Math.random
): { maxEnergy: number; dominantFreq: number; activeNode: TopologyNodeLike | null } {
  const { nodes, cursor, params, baseFreq, width, height } = args;
  const { tension, slimLayers } = params;
  const decay = 0.005 + slimLayers * 0.02;
  let maxEnergy = 0;
  let dominantFreq = baseFreq;
  let forceX = 0;
  let forceY = 0;
  let activeNode: TopologyNodeLike | null = null;

  for (const node of nodes) {
    const dx = node.x - cursor.x;
    const dy = node.y - cursor.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const pull = (1 / (dist + 10)) * tension * 500;
    forceX += (dx / dist) * pull;
    forceY += (dy / dist) * pull;
    if (dist < 80) node.energy += 0.015 * (1 - slimLayers * 0.5);
    node.energy = Math.max(0, Math.min(1, node.energy - decay));
    if (node.energy > maxEnergy) {
      maxEnergy = node.energy;
      dominantFreq = node.freq;
      if (node.energy > 0.7) activeNode = node;
    }
  }

  cursor.vx += (randomFn() - 0.5) * 2.5;
  cursor.vy += (randomFn() - 0.5) * 2.5;
  cursor.vx += forceX;
  cursor.vy += forceY;
  cursor.vx *= 0.94;
  cursor.vy *= 0.94;
  cursor.x += cursor.vx;
  cursor.y += cursor.vy;

  if (cursor.x < 0) {
    cursor.x = 0;
    cursor.vx = Math.abs(cursor.vx);
  } else if (cursor.x > width) {
    cursor.x = width;
    cursor.vx = -Math.abs(cursor.vx);
  }
  if (cursor.y < 0) {
    cursor.y = 0;
    cursor.vy = Math.abs(cursor.vy);
  } else if (cursor.y > height) {
    cursor.y = height;
    cursor.vy = -Math.abs(cursor.vy);
  }

  return { maxEnergy, dominantFreq, activeNode };
}

/** Legacy `lk` */
export function sampleSortedQuantile(sorted: readonly number[], ratio: number): number {
  if (!sorted.length) return 0;
  const pos = clampNum(ratio, 0, 1) * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo] ?? 0;
  const frac = pos - lo;
  return (sorted[lo] ?? 0) + ((sorted[hi] ?? 0) - (sorted[lo] ?? 0)) * frac;
}

/** Legacy `Jwe` */
export function computeConstellationSignature(
  nodes: readonly Point2D[],
  width: number,
  height: number
): ConstellationSignature {
  if (!nodes.length) {
    return {
      ratios: [1.25, 1.5, 1.875],
      tension: 0,
      brightness: 0.5,
      centroidX: 0.5,
      centroidY: 0.5,
    };
  }
  const meanX = meanOf(nodes.map((n) => n.x));
  const meanY = meanOf(nodes.map((n) => n.y));
  const stdX = Math.sqrt(meanOf(nodes.map((n) => (n.x - meanX) ** 2)));
  const stdY = Math.sqrt(meanOf(nodes.map((n) => (n.y - meanY) ** 2)));
  const dists: number[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      dists.push(Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y));
    }
  }
  const sorted = dists.sort((a, b) => a - b);
  const meanDist = meanOf(sorted) || 120;
  const q20 = sampleSortedQuantile(sorted, 0.2) || meanDist;
  const q50 = sampleSortedQuantile(sorted, 0.5) || meanDist * 1.15;
  const q80 = sampleSortedQuantile(sorted, 0.8) || meanDist * 1.35;
  const variance = meanOf(sorted.map((d) => (d - meanDist) ** 2));
  const spreadNorm = clampNum(Math.sqrt(variance) / Math.max(40, meanDist * 0.7), 0, 1);
  const closest = sorted.slice(0, Math.min(6, sorted.length));
  const crowding = meanOf(closest.map((d) => clampNum((180 - d) / 180, 0, 1)));
  const anisotropy = clampNum(Math.abs(stdX - stdY) / Math.max(1, stdX + stdY), 0, 1);
  const compactness = clampNum(1 - meanDist / 260, 0, 1);

  const ratios: [number, number, number] = [
    clampNum(1.08 + (q20 / meanDist) * 0.42 + compactness * 0.08, 1.04, 1.82),
    clampNum(1.24 + (q50 / meanDist) * 0.66 + spreadNorm * 0.12, 1.22, 2.35),
    clampNum(1.52 + (q80 / meanDist) * 0.94 + anisotropy * 0.18, 1.45, 3.2),
  ];
  const tension = clampNum(crowding * 0.48 + spreadNorm * 0.32 + anisotropy * 0.2, 0, 1);
  const brightness = clampNum(spreadNorm * 0.36 + compactness * 0.18 + anisotropy * 0.22 + 0.24, 0, 1);
  return {
    ratios,
    tension,
    brightness,
    centroidX: clampNum(meanX / Math.max(1, width), 0, 1),
    centroidY: clampNum(meanY / Math.max(1, height), 0, 1),
  };
}

/* ============================================================================
 * Myzel Node Effect Catalog, Presets & Node Config (`wn`, `eE`..`bd`)
 * ========================================================================== */

/** Legacy `wn` */
export function createSpatialEffectModule(
  type: EffectModuleType,
  family: EffectFamily,
  intensity: number,
  radius: number,
  falloff: number,
  params: Record<string, number> = {}
): SpatialEffectModule {
  return {
    type,
    family,
    intensity: clampUnit(intensity),
    radius: clampFiniteHi(radius, 36, 260),
    falloff: clampFiniteHi(falloff, 0.7, 3.4),
    params,
  };
}

/** Legacy `eE` */
export const NODE_EFFECT_CATALOG: Record<EffectModuleType, NodeEffectSpec> = {
  drive: {
    id: 'drive',
    label: 'Drive',
    family: 'distortion',
    defaultRadius: 156,
    module: () => createSpatialEffectModule('drive', 'distortion', 0.82, 156, 1.65, { drive: 0.72, mix: 0.66 }),
  },
  wavefolder: {
    id: 'wavefolder',
    label: 'Fold',
    family: 'distortion',
    defaultRadius: 148,
    module: ({ timbre }) =>
      createSpatialEffectModule('wavefolder', 'distortion', 0.72, 148, 1.88, {
        drive: 0.52 + timbre.roughness * 0.22,
        color: timbre.partialBias,
      }),
  },
  formant_filter: {
    id: 'formant_filter',
    label: 'Formant',
    family: 'formant',
    defaultRadius: 166,
    module: ({ timbre }) =>
      createSpatialEffectModule('formant_filter', 'formant', 0.86, 166, 1.52, {
        vowel: timbre.formant,
        q: 0.48 + timbre.resonanceMass * 0.18,
      }),
  },
  shimmer_delay: {
    id: 'shimmer_delay',
    label: 'Shimmer',
    family: 'delay',
    defaultRadius: 184,
    module: ({ timbre }) =>
      createSpatialEffectModule('shimmer_delay', 'delay', 0.76, 184, 1.28, {
        time: 0.44 + timbre.brightness * 0.18,
        feedback: 0.28 + timbre.breath * 0.2,
        mix: 0.24 + timbre.brightness * 0.12,
      }),
  },
  bitcrusher: {
    id: 'bitcrusher',
    label: 'Crush',
    family: 'noise',
    defaultRadius: 124,
    module: ({ timbre }) =>
      createSpatialEffectModule('bitcrusher', 'noise', 0.68, 124, 2.2, {
        mix: 0.22 + timbre.roughness * 0.28,
      }),
  },
  sub_harmonic: {
    id: 'sub_harmonic',
    label: 'Sub',
    family: 'sub',
    defaultRadius: 190,
    module: ({ timbre }) =>
      createSpatialEffectModule('sub_harmonic', 'sub', 0.9, 190, 1.36, {
        depth: 0.48 + timbre.body * 0.42,
      }),
  },
  comb_filter: {
    id: 'comb_filter',
    label: 'Comb',
    family: 'filter',
    defaultRadius: 140,
    module: ({ timbre }) =>
      createSpatialEffectModule('comb_filter', 'filter', 0.7, 140, 1.76, {
        q: 0.5 + timbre.metallicity * 0.28,
      }),
  },
  spectral_tilt: {
    id: 'spectral_tilt',
    label: 'Tilt',
    family: 'spectral',
    defaultRadius: 160,
    module: ({ timbre }) =>
      createSpatialEffectModule('spectral_tilt', 'spectral', 0.72, 160, 1.58, {
        tilt: timbre.brightness,
      }),
  },
  grain_blur: {
    id: 'grain_blur',
    label: 'Korn',
    family: 'grain',
    defaultRadius: 146,
    module: ({ timbre }) =>
      createSpatialEffectModule('grain_blur', 'grain', 0.72, 146, 1.9, {
        grainSize: 0.34 + timbre.roughness * 0.28,
        mix: 0.3 + timbre.breath * 0.18,
      }),
  },
  chorus: {
    id: 'chorus',
    label: 'Chorus',
    family: 'modulation',
    defaultRadius: 150,
    module: ({ timbre }) =>
      createSpatialEffectModule('chorus', 'modulation', 0.58, 150, 1.85, {
        mix: 0.18 + timbre.breath * 0.18,
      }),
  },
  resonator: {
    id: 'resonator',
    label: 'Resonator',
    family: 'resonator',
    defaultRadius: 166,
    module: ({ timbre }) =>
      createSpatialEffectModule('resonator', 'resonator', 0.76, 166, 1.62, {
        body: timbre.body,
        q: 0.36 + timbre.resonanceMass * 0.2,
      }),
  },
};

const EFFECT_TYPE_SET = new Set<string>(Object.keys(NODE_EFFECT_CATALOG));

/** Legacy `tRe` / `D8` */
export const NODE_EFFECT_ORDER: readonly EffectModuleType[] = [
  'resonator',
  'formant_filter',
  'spectral_tilt',
  'wavefolder',
  'sub_harmonic',
  'shimmer_delay',
  'comb_filter',
  'grain_blur',
  'drive',
  'chorus',
  'bitcrusher',
];

/** Legacy `A9` */
export function resolveEffectModuleType(value: unknown): EffectModuleType | null {
  return typeof value === 'string' && EFFECT_TYPE_SET.has(value) ? (value as EffectModuleType) : null;
}

/** Legacy `x9` */
export function getEffectSpec(type: string | null | undefined): NodeEffectSpec {
  return (type && NODE_EFFECT_CATALOG[type as EffectModuleType]) || NODE_EFFECT_CATALOG.resonator;
}

/** Legacy `nRe` */
export function mapEffectTypeToPresetId(type: EffectModuleType | string): EffectPresetId {
  switch (type) {
    case 'drive':
    case 'wavefolder':
    case 'bitcrusher':
      return 'dreckecke';
    case 'formant_filter':
      return 'vokal';
    case 'shimmer_delay':
    case 'chorus':
      return 'shimmerhof';
    case 'sub_harmonic':
      return 'subwurzel';
    case 'comb_filter':
      return 'metall';
    case 'grain_blur':
      return 'koernung';
    case 'spectral_tilt':
      return 'glas';
    case 'resonator':
    default:
      return 'koerper';
  }
}

/** Legacy `M9` */
export function mapPresetIdToEffectType(presetId: EffectPresetId | string): EffectModuleType {
  switch (presetId) {
    case 'dreckecke':
      return 'drive';
    case 'vokalecke':
    case 'vokal':
      return 'formant_filter';
    case 'shimmerhof':
    case 'luft':
      return 'shimmer_delay';
    case 'metallcluster':
    case 'metall':
      return 'comb_filter';
    case 'subwurzel':
      return 'sub_harmonic';
    case 'koernung':
      return 'grain_blur';
    case 'glas':
      return 'spectral_tilt';
    case 'custom':
    case 'koerper':
    default:
      return 'resonator';
  }
}

/** Legacy `rRe` */
export function buildEffectModulesForType(
  type: EffectModuleType | string,
  ctx: EffectModuleContext
): SpatialEffectModule[] {
  return [getEffectSpec(type).module(ctx)];
}

/** Legacy `tE` */
export const NODE_PRESET_CATALOG: Record<EffectPresetId, NodePresetSpec> = {
  dreckecke: {
    id: 'dreckecke',
    label: 'Drive/Fold',
    defaultRadius: 158,
    modules: ({ timbre }) => [
      createSpatialEffectModule('drive', 'distortion', 0.9, 156, 1.7, { drive: 0.82, mix: 0.74 }),
      createSpatialEffectModule('wavefolder', 'distortion', 0.72, 132, 2, { drive: 0.62, color: 0.28 }),
      createSpatialEffectModule('bitcrusher', 'noise', 0.46, 108, 2.3, { mix: 0.34 + timbre.roughness * 0.08 }),
    ],
  },
  vokalecke: {
    id: 'vokalecke',
    label: 'Formant',
    defaultRadius: 164,
    modules: ({ timbre }) => [
      createSpatialEffectModule('formant_filter', 'formant', 0.9, 164, 1.55, { vowel: timbre.formant, q: 0.58 }),
      createSpatialEffectModule('grain_blur', 'grain', 0.34, 118, 2.1, { grainSize: 0.38, mix: 0.32 }),
    ],
  },
  shimmerhof: {
    id: 'shimmerhof',
    label: 'Shimmer',
    defaultRadius: 184,
    modules: ({ timbre }) => [
      createSpatialEffectModule('shimmer_delay', 'delay', 0.82, 182, 1.35, { time: 0.56, feedback: 0.42, mix: 0.36 }),
      createSpatialEffectModule('spectral_tilt', 'spectral', 0.52, 148, 1.8, { tilt: timbre.brightness }),
      createSpatialEffectModule('chorus', 'modulation', 0.34, 136, 2, { mix: 0.28 }),
    ],
  },
  metallcluster: {
    id: 'metallcluster',
    label: 'Metal',
    defaultRadius: 144,
    modules: () => [
      createSpatialEffectModule('comb_filter', 'filter', 0.72, 142, 1.75, { q: 0.74 }),
      createSpatialEffectModule('resonator', 'resonator', 0.58, 132, 1.9, { body: 0.35, q: 0.68 }),
      createSpatialEffectModule('wavefolder', 'distortion', 0.38, 112, 2.25, { drive: 0.42, color: 0.76 }),
    ],
  },
  subwurzel: {
    id: 'subwurzel',
    label: 'Sub',
    defaultRadius: 188,
    modules: ({ timbre }) => [
      createSpatialEffectModule('sub_harmonic', 'sub', 0.92, 188, 1.4, { depth: timbre.body }),
      createSpatialEffectModule('resonator', 'resonator', 0.52, 152, 1.8, { body: timbre.body, q: 0.48 }),
    ],
  },
  glas: {
    id: 'glas',
    label: 'Glass',
    defaultRadius: 154,
    modules: ({ timbre }) => [
      createSpatialEffectModule('spectral_tilt', 'spectral', 0.74, 152, 1.7, { tilt: timbre.brightness }),
      createSpatialEffectModule('chorus', 'modulation', 0.46, 126, 2, { mix: 0.22 }),
    ],
  },
  metall: {
    id: 'metall',
    label: 'Metal',
    defaultRadius: 134,
    modules: () => [
      createSpatialEffectModule('comb_filter', 'filter', 0.62, 132, 1.85, { q: 0.68 }),
      createSpatialEffectModule('resonator', 'resonator', 0.42, 118, 2.1, { body: 0.42, q: 0.58 }),
    ],
  },
  luft: {
    id: 'luft',
    label: 'Air',
    defaultRadius: 166,
    modules: ({ timbre }) => [
      createSpatialEffectModule('spectral_tilt', 'spectral', 0.48, 166, 1.45, { tilt: timbre.brightness }),
      createSpatialEffectModule('shimmer_delay', 'delay', 0.36, 148, 1.8, { feedback: 0.24, mix: 0.18 }),
    ],
  },
  koernung: {
    id: 'koernung',
    label: 'Korn',
    defaultRadius: 142,
    modules: () => [
      createSpatialEffectModule('grain_blur', 'grain', 0.74, 142, 1.85, { grainSize: 0.46, mix: 0.42 }),
      createSpatialEffectModule('bitcrusher', 'noise', 0.24, 104, 2.4, { mix: 0.18 }),
    ],
  },
  vokal: {
    id: 'vokal',
    label: 'Vowel',
    defaultRadius: 158,
    modules: ({ timbre }) => [
      createSpatialEffectModule('formant_filter', 'formant', 0.78, 158, 1.65, { vowel: timbre.formant, q: 0.52 }),
      createSpatialEffectModule('formant_filter', 'formant', 0.42, 122, 2.05, {
        vowel: clampUnit(1 - timbre.formant * 0.6),
        q: 0.42,
      }),
    ],
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    defaultRadius: 142,
    modules: ({ timbre }) => [
      createSpatialEffectModule('formant_filter', 'formant', 0.5, 142, 1.8, { vowel: timbre.formant, q: 0.46 }),
      createSpatialEffectModule('resonator', 'resonator', 0.44, 138, 1.9, { body: timbre.body, q: 0.48 }),
    ],
  },
  koerper: {
    id: 'koerper',
    label: 'Body',
    defaultRadius: 158,
    modules: ({ timbre }) => [
      createSpatialEffectModule('resonator', 'resonator', 0.64, 158, 1.55, { body: timbre.body, q: 0.44 }),
      createSpatialEffectModule('spectral_tilt', 'spectral', 0.32, 118, 2, { tilt: timbre.brightness }),
    ],
  },
};

const PRESET_ID_SET = new Set<string>(Object.keys(NODE_PRESET_CATALOG));

/** Legacy `w9` */
export function resolvePresetId(value: unknown): EffectPresetId | null {
  return typeof value === 'string' && PRESET_ID_SET.has(value) ? (value as EffectPresetId) : null;
}

/** Legacy `oRe` */
export function resolveNodeSequenceIndex(
  node: Pick<TopologyNodeLike, 'residentStepIndex' | 'ratio'>,
  fallbackIndex: number
): number {
  if (typeof node.residentStepIndex === 'number') return Math.abs(Math.round(node.residentStepIndex));
  if (typeof node.ratio === 'number' && Number.isFinite(node.ratio)) {
    return Math.abs(Math.round(node.ratio * 12));
  }
  return fallbackIndex;
}

/** Legacy `iRe` */
export function getPresetSpec(presetId: string | null | undefined): NodePresetSpec {
  return (presetId && NODE_PRESET_CATALOG[presetId as EffectPresetId]) || NODE_PRESET_CATALOG.koerper;
}

/** Legacy `sRe` */
export function buildNodeEffectConfig(args: {
  presetId: EffectPresetId;
  timbre: NodeTimbreProfile;
  normalizedX: number;
  normalizedY: number;
  energy: number;
  freq: number;
  source?: string;
  effectId?: EffectModuleType;
}): NodeSpatialEffectConfig {
  const preset = getPresetSpec(args.presetId);
  const ctx: EffectModuleContext = {
    normalizedX: args.normalizedX,
    normalizedY: args.normalizedY,
    energy: args.energy,
    freq: args.freq,
    timbre: args.timbre,
  };
  const effectId = args.effectId ?? mapPresetIdToEffectType(preset.id);
  const modules = buildEffectModulesForType(effectId, ctx);
  const auraMean = modules.length
    ? meanOf(modules.map((m) => m.radius * (0.82 + m.intensity * 0.18)))
    : preset.defaultRadius;
  return {
    presetId: preset.id,
    presetLabel: preset.label,
    effectId,
    effectLabel: getEffectSpec(effectId).label,
    auraRadius: clampFiniteHi(auraMean, 42, 240),
    source: args.source ?? (preset.id === 'custom' ? 'custom_placeholder' : 'node_effect_default'),
    timbre: args.timbre,
    modules,
  };
}

/** Legacy `lRe` */
export function resolveNodeEffectType(node: TopologyNodeLike, index: number): EffectModuleType {
  const explicitType = resolveEffectModuleType(node.myzelEffectModuleType);
  if (explicitType) return explicitType;
  const explicitPreset = resolvePresetId(node.myzelEffectPresetId);
  if (explicitPreset) return mapPresetIdToEffectType(explicitPreset);
  if (node.isCustomResident) return 'resonator';
  const seq = resolveNodeSequenceIndex(node, index);
  return NODE_EFFECT_ORDER[seq % NODE_EFFECT_ORDER.length] ?? 'resonator';
}

/** Legacy `cRe` */
export function computeNodeSpatialConfig(
  node: TopologyNodeLike,
  index: number,
  width: number,
  height: number
): NodeSpatialEffectConfig {
  const normX = clampUnit(node.x / Math.max(1, width));
  const normY = clampUnit(node.y / Math.max(1, height));
  const energy = clampUnit(node.energy);
  const explicitType = resolveEffectModuleType(node.myzelEffectModuleType);
  const explicitPreset = resolvePresetId(node.myzelEffectPresetId);
  const effectId = resolveNodeEffectType(node, index);
  const presetId = mapEffectTypeToPresetId(effectId);

  const brightness = clampUnit((1 - normY) * 0.58 + normX * 0.16 + energy * 0.26);
  const body = clampUnit(normY * 0.6 + (1 - brightness) * 0.22 + energy * 0.18);
  const roughness = clampUnit(
    Math.abs(normX - 0.5) * 0.52 +
      energy * 0.34 +
      (presetId === 'dreckecke' || presetId === 'metallcluster' ? 0.18 : 0)
  );
  const metallicity = clampUnit(
    (presetId === 'metall' || presetId === 'metallcluster' ? 0.6 : 0.08) +
      brightness * 0.22 +
      roughness * 0.18
  );
  const breath = clampUnit(
    (presetId === 'luft' || presetId === 'shimmerhof' ? 0.55 : 0.08) +
      (1 - energy) * 0.2 +
      brightness * 0.16
  );
  const formant = clampUnit(
    normX * 0.72 + (presetId === 'vokal' || presetId === 'vokalecke' ? 0.22 : 0)
  );
  const timbre: NodeTimbreProfile = {
    brightness,
    roughness,
    metallicity,
    breath,
    body,
    formant,
    partialBias: clampUnit(brightness * 0.36 + metallicity * 0.34 + energy * 0.3),
    resonanceMass: clampUnit(body * 0.62 + energy * 0.2 + (presetId === 'subwurzel' ? 0.18 : 0)),
  };

  const base = buildNodeEffectConfig({
    presetId,
    timbre,
    normalizedX: normX,
    normalizedY: normY,
    energy,
    freq: node.freq || 220,
    source:
      explicitType || explicitPreset
        ? 'explicit_node_effect'
        : node.isCustomResident
          ? 'custom_placeholder'
          : 'node_effect_default',
    effectId,
  });

  const auraRadius =
    typeof node.myzelAuraRadius === 'number'
      ? clampFiniteHi(node.myzelAuraRadius, 42, 260)
      : base.auraRadius;
  const strength = clampFiniteHi(
    typeof node.myzelEffectStrength === 'number' ? node.myzelEffectStrength : 1,
    0.08,
    1.65
  );

  return {
    ...base,
    auraRadius,
    modules: base.modules.map((m) => ({
      ...m,
      intensity: clampUnit(m.intensity * strength),
      radius: clampFiniteHi(m.radius * (0.88 + strength * 0.12), 36, 260),
    })),
  };
}

/** Legacy `p0` */
export function getPresetHue(presetId: EffectPresetId | string): number {
  switch (presetId) {
    case 'dreckecke':
      return 14;
    case 'vokalecke':
    case 'vokal':
      return 318;
    case 'shimmerhof':
    case 'glas':
    case 'luft':
      return 196;
    case 'metall':
    case 'metallcluster':
      return 48;
    case 'subwurzel':
      return 265;
    case 'koernung':
      return 115;
    case 'koerper':
    case 'custom':
    default:
      return 285;
  }
}

/** Legacy `vM` */
export function getPrimaryEffectFamily(config: Pick<NodeSpatialEffectConfig, 'modules'>): EffectFamily {
  return config.modules[0]?.family ?? 'spectral';
}

/** Legacy `bd` */
export function computeFamilyIntensityMean(
  config: Pick<NodeSpatialEffectConfig, 'modules'>,
  family: EffectFamily
): number {
  const matching = config.modules.filter((m) => m.family === family);
  return clampUnit(matching.reduce((sum, m) => sum + m.intensity, 0) / Math.max(1, matching.length));
}

/* ============================================================================
 * Spatial Effect Mix, Aura Falloff, Overlaps, Gestalt & Field Probe (`N8`..`yRe`)
 * ========================================================================== */

/** Legacy `N8` */
export function createEmptySpatialEffectMix(): SpatialEffectMix {
  return {
    wavefolderAmount: 0,
    formantAmount: 0,
    shimmerAmount: 0,
    bitcrusherAmount: 0,
    subAmount: 0,
    resonatorAmount: 0,
    grainBlurAmount: 0,
    driveAmount: 0,
    chorusAmount: 0,
    spectralTilt: 0.5,
    brightness: 0.5,
    roughness: 0,
    body: 0.5,
    vowel: 0.5,
    q: 0.35,
  };
}

/** Legacy `ck` */
export function accumulateSpatialEffectModule(
  mix: SpatialEffectMix,
  mod: SpatialEffectModule,
  weight: number
): void {
  const w = clampUnit(weight * mod.intensity);
  switch (mod.type) {
    case 'wavefolder':
      mix.wavefolderAmount += w;
      break;
    case 'formant_filter':
      mix.formantAmount += w;
      mix.vowel += (mod.params.vowel ?? 0.5) * w;
      mix.q += (mod.params.q ?? 0.42) * w;
      break;
    case 'shimmer_delay':
      mix.shimmerAmount += w;
      break;
    case 'bitcrusher':
      mix.bitcrusherAmount += w;
      break;
    case 'sub_harmonic':
      mix.subAmount += w;
      break;
    case 'resonator':
      mix.resonatorAmount += w;
      mix.body += (mod.params.body ?? 0.5) * w;
      mix.q += (mod.params.q ?? 0.42) * w;
      break;
    case 'grain_blur':
      mix.grainBlurAmount += w;
      break;
    case 'drive':
      mix.driveAmount += w;
      break;
    case 'chorus':
      mix.chorusAmount += w;
      break;
    case 'comb_filter':
      mix.q += (mod.params.q ?? 0.55) * w;
      break;
    case 'spectral_tilt':
      mix.spectralTilt += ((mod.params.tilt ?? 0.5) - 0.5) * w;
      break;
  }
}

/** Legacy `uRe` */
export function finalizeSpatialEffectMix(
  mix: SpatialEffectMix,
  totalWeight: number
): SpatialEffectMix {
  const denom = Math.max(1e-4, totalWeight);
  return {
    wavefolderAmount: clampUnit(mix.wavefolderAmount),
    formantAmount: clampUnit(mix.formantAmount),
    shimmerAmount: clampUnit(mix.shimmerAmount),
    bitcrusherAmount: clampUnit(mix.bitcrusherAmount),
    subAmount: clampUnit(mix.subAmount),
    resonatorAmount: clampUnit(mix.resonatorAmount),
    grainBlurAmount: clampUnit(mix.grainBlurAmount),
    driveAmount: clampUnit(mix.driveAmount),
    chorusAmount: clampUnit(mix.chorusAmount),
    spectralTilt: clampUnit(mix.spectralTilt),
    brightness: clampUnit(mix.brightness / denom),
    roughness: clampUnit(mix.roughness / denom),
    body: clampUnit(mix.body / denom),
    vowel: clampUnit(mix.vowel / Math.max(1e-4, mix.formantAmount + 1)),
    q: clampUnit(mix.q / Math.max(1e-4, mix.formantAmount + mix.resonatorAmount + 1)),
  };
}

/** Legacy `R9` */
export function computeEffectFamilyAffinity(familyA: EffectFamily, familyB: EffectFamily): number {
  if (familyA === familyB && familyA === 'distortion') return 1;
  switch ([familyA, familyB].sort().join(':')) {
    case 'delay:distortion':
      return 0.92;
    case 'formant:grain':
      return 0.82;
    case 'formant:noise':
      return 0.74;
    case 'resonator:sub':
      return 0.88;
    case 'grain:spectral':
      return 0.68;
    case 'filter:resonator':
      return 0.72;
    case 'distortion:formant':
      return 0.62;
    case 'delay:spectral':
      return 0.58;
    default:
      return familyA === familyB ? 0.48 : 0.42;
  }
}

/** Unified aura falloff (deduplicates legacy `_8` & `z1`) */
export function computeAuraFalloff(distance: number, radius: number, falloff = 1.7): number {
  const safeRadius = Math.max(1, radius);
  const ratio = distance / safeRadius;
  return clampUnit(Math.exp(-Math.pow(ratio, Math.max(0.7, falloff)) * 1.86));
}

/** Legacy `dRe` */
export function computeAuraOverlaps(nodeConfigs: readonly SpatialAudioNode[]): AuraOverlap[] {
  const overlaps: AuraOverlap[] = [];
  for (let i = 0; i < nodeConfigs.length; i += 1) {
    for (let j = i + 1; j < nodeConfigs.length; j += 1) {
      const a = nodeConfigs[i];
      const b = nodeConfigs[j];
      const radA = clampFiniteHi(a.config.auraRadius * (0.82 + a.energy * 0.28), 40, 260);
      const radB = clampFiniteHi(b.config.auraRadius * (0.82 + b.energy * 0.28), 40, 260);
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const overlap = clampUnit((radA + radB - distance) / Math.max(1, Math.min(radA, radB)));
      const midX = (a.x * radB + b.x * radA) / Math.max(1, radA + radB);
      const midY = (a.y * radB + b.y * radA) / Math.max(1, radA + radB);
      const fallA = computeAuraFalloff(
        Math.hypot(midX - a.x, midY - a.y),
        radA,
        a.config.modules[0]?.falloff ?? 1.7
      );
      const fallB = computeAuraFalloff(
        Math.hypot(midX - b.x, midY - b.y),
        radB,
        b.config.modules[0]?.falloff ?? 1.7
      );
      const geoMean = Math.sqrt(fallA * fallB);
      const softness = clampUnit(geoMean * 0.82 + overlap * 0.18);
      if (softness <= 0.035) continue;
      const familyA = getPrimaryEffectFamily(a.config);
      const familyB = getPrimaryEffectFamily(b.config);
      const affinity = computeEffectFamilyAffinity(familyA, familyB);
      const interference = clampUnit(
        softness * (0.54 + affinity * 0.34 + (a.energy + b.energy) * 0.06)
      );
      const sparkle = clampUnit(interference * (0.62 + overlap * 0.28));
      const hueA = getPresetHue(a.config.presetId);
      const hueB = getPresetHue(b.config.presetId);
      overlaps.push({
        nodeAId: a.id,
        nodeBId: b.id,
        nodeALabel: a.label,
        nodeBLabel: b.label,
        presetA: a.config.presetId,
        presetB: b.config.presetId,
        familyA,
        familyB,
        x: midX,
        y: midY,
        distance,
        overlap,
        softness,
        interference,
        sparkle,
        hue: (hueA + hueB) / 2,
      });
    }
  }
  return overlaps.sort((a, b) => b.interference - a.interference).slice(0, 22);
}

/** Legacy `mRe` */
export function computeConstellationGestalt(
  nodes: readonly Point2D[],
  width: number,
  height: number
): ConstellationGestalt {
  if (!nodes.length) {
    return {
      density: 0,
      asymmetry: 0,
      linearity: 0,
      clusterMass: 0,
      averageDistance: 0,
      centroidX: 0.5,
      centroidY: 0.5,
      axisAngle: 0,
      axisStrength: 0,
      paletteWeights: {
        glassAir: 0.28,
        metalCluster: 0,
        reedFormant: 0,
        unstableNoise: 0,
        warmChoir: 0.72,
      },
    };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sumX = 0;
  let sumY = 0;
  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    maxX = Math.max(maxX, n.x);
    minY = Math.min(minY, n.y);
    maxY = Math.max(maxY, n.y);
    sumX += n.x;
    sumY += n.y;
  }
  const cx = sumX / nodes.length;
  const cy = sumY / nodes.length;
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const areaNorm = (spanX * spanY) / Math.max(1, width * height);
  const density = clampUnit((nodes.length * 0.018) / Math.max(0.012, areaNorm));
  const boxCx = minX + spanX / 2;
  const boxCy = minY + spanY / 2;
  const asymmetry = clampUnit(Math.hypot(cx - boxCx, cy - boxCy) / Math.max(spanX, spanY, 1));
  const linearity = clampUnit(1 - Math.min(spanX, spanY) / Math.max(spanX, spanY));

  const dists: number[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      dists.push(Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y));
    }
  }
  const averageDistance = meanOf(dists);
  const clusterMass = dists.length ? clampUnit(meanOf(dists.map((d) => clampUnit((210 - d) / 210)))) : 0;

  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const n of nodes) {
    const dx = n.x - cx;
    const dy = n.y - cy;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  const axisAngle = 0.5 * Math.atan2(2 * xy, xx - yy || 1e-4);
  const axisStrength = clampUnit(Math.hypot(xx - yy, 2 * xy) / Math.max(1, xx + yy));

  const glassAir = clampUnit((1 - density) * 0.52 + (1 - asymmetry) * 0.14 + (1 - clusterMass) * 0.2);
  const metalCluster = clampUnit(clusterMass * 0.52 + density * 0.32 + axisStrength * 0.12);
  const reedFormant = clampUnit(linearity * 0.68 + axisStrength * 0.22 + (1 - density) * 0.08);
  const unstableNoise = clampUnit(asymmetry * 0.5 + clusterMass * 0.24 + density * 0.16);
  const warmChoir = clampUnit((1 - linearity) * 0.34 + (1 - density) * 0.28 + (1 - asymmetry) * 0.24);

  return {
    density,
    asymmetry,
    linearity,
    clusterMass,
    averageDistance,
    centroidX: clampUnit(cx / Math.max(1, width)),
    centroidY: clampUnit(cy / Math.max(1, height)),
    axisAngle,
    axisStrength,
    paletteWeights: { glassAir, metalCluster, reedFormant, unstableNoise, warmChoir },
  };
}

/** Legacy `pRe` */
export function blendConstellationWithProbe(args: {
  legacyTension: number;
  legacyBrightness: number;
  legacyFlux: number;
  probe: SpatialFieldProbe;
}): { constellationTension: number; constellationBrightness: number; constellationFlux: number } {
  const { legacyTension, legacyBrightness, legacyFlux, probe } = args;
  const pw = probe.gestalt.paletteWeights;
  const probeTension = clampUnit(
    probe.ball.relationTension * 0.5 +
      probe.gestalt.clusterMass * 0.24 +
      pw.unstableNoise * 0.14 +
      probe.ball.localRoughness * 0.12
  );
  const probeBrightness = clampUnit(
    probe.ball.localBrightness * 0.38 +
      pw.glassAir * 0.22 +
      pw.reedFormant * 0.14 +
      pw.metalCluster * 0.12 +
      probe.ball.spatialEffectMix.spectralTilt * 0.14
  );
  const probeFlux = clampUnit(
    probe.ball.voidPressure * 0.24 +
      probe.ball.relationTension * 0.36 +
      probe.gestalt.asymmetry * 0.16 +
      probe.gestalt.linearity * 0.08 +
      probe.ball.localRoughness * 0.16
  );
  return {
    constellationTension: clampUnit(legacyTension * 0.82 + probeTension * 0.18),
    constellationBrightness: clampUnit(legacyBrightness * 0.84 + probeBrightness * 0.16),
    constellationFlux: clampUnit(legacyFlux * 0.86 + probeFlux * 0.14),
  };
}

/** Legacy `hRe` */
export function pointToSegmentDistance(point: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const px = point.x - a.x;
  const py = point.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-4) return Math.hypot(point.x - a.x, point.y - a.y);
  const t = clampFiniteHi((px * dx + py * dy) / lenSq, 0, 1);
  return Math.hypot(point.x - (a.x + dx * t), point.y - (a.y + dy * t));
}

/** Legacy `fRe` */
export function probeBallSpatialField(args: {
  ball: Point2D;
  nodes: readonly Point2D[];
  nodeConfigs: readonly SpatialAudioNode[];
}): BallSpatialField {
  const { ball, nodes, nodeConfigs } = args;
  if (!nodes.length) {
    return {
      localHarmonicity: 0.5,
      localFormantShift: 0.5,
      localRoughness: 0,
      localBrightness: 0.5,
      localBody: 0.5,
      nearestNodeWeight: 0,
      relationTension: 0,
      voidPressure: 0,
      activeNodeIds: [],
      activeRelations: [],
      spatialEffectMix: createEmptySpatialEffectMix(),
    };
  }
  let totalWeight = 0;
  let sumBrightness = 0;
  let sumRoughness = 0;
  let sumBody = 0;
  let sumFormant = 0;
  let sumHarmonicity = 0;
  let nearestNodeWeight = 0;
  let nearestDist = Infinity;
  const activeNodeIds: string[] = [];
  const mix = createEmptySpatialEffectMix();
  mix.brightness = 0;
  mix.body = 0;

  nodeConfigs.forEach((node) => {
    const dist = Math.hypot(node.x - ball.x, node.y - ball.y);
    const radius = clampFiniteHi(node.config.auraRadius * (0.72 + node.energy * 0.45), 42, 260);
    const weight =
      computeAuraFalloff(dist, radius, node.config.modules[0]?.falloff ?? 1.8) *
      (0.72 + node.energy * 0.42);
    if (weight > 0.015) activeNodeIds.push(node.id);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestNodeWeight = clampUnit(1 - dist / Math.max(1, radius));
    }
    totalWeight += weight;
    sumBrightness += node.config.timbre.brightness * weight;
    sumRoughness += node.config.timbre.roughness * weight;
    sumBody += node.config.timbre.body * weight;
    sumFormant += node.config.timbre.formant * weight;
    sumHarmonicity +=
      (1 -
        node.config.timbre.roughness * 0.58 -
        node.config.timbre.metallicity * 0.2 +
        node.config.timbre.body * 0.18) *
      weight;
    mix.brightness += node.config.timbre.brightness * weight;
    mix.roughness += node.config.timbre.roughness * weight;
    mix.body += node.config.timbre.body * weight;
    node.config.modules.forEach((mod) => accumulateSpatialEffectModule(mix, mod, weight));
  });

  const relations: ActiveBallRelation[] = [];
  let maxTension = 0;
  let weightedSegDist = 0;

  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodeConfigs[i];
      const b = nodeConfigs[j];
      if (!a || !b) continue;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const distToBall = pointToSegmentDistance(ball, a, b);
      const radA = clampFiniteHi(a.config.auraRadius * (0.82 + a.energy * 0.28), 40, 260);
      const radB = clampFiniteHi(b.config.auraRadius * (0.82 + b.energy * 0.28), 40, 260);
      const fallA = computeAuraFalloff(
        Math.hypot(ball.x - a.x, ball.y - a.y),
        radA,
        a.config.modules[0]?.falloff ?? 1.7
      );
      const fallB = computeAuraFalloff(
        Math.hypot(ball.x - b.x, ball.y - b.y),
        radB,
        b.config.modules[0]?.falloff ?? 1.7
      );
      const overlap = clampUnit(
        (a.config.auraRadius + b.config.auraRadius - dist) /
          Math.max(1, Math.min(a.config.auraRadius, b.config.auraRadius))
      );
      const corridorWidth = clampFiniteHi(
        Math.min(a.config.auraRadius, b.config.auraRadius) * 0.74,
        58,
        150
      );
      const corridorFall = computeAuraFalloff(distToBall, corridorWidth, 1.55);
      const geoMean = Math.sqrt(fallA * fallB);
      const famA = getPrimaryEffectFamily(a.config);
      const famB = getPrimaryEffectFamily(b.config);
      const softness = clampUnit(geoMean * 0.76 + overlap * 0.24);
      const energyBoost = 0.42 + (a.energy + b.energy) * 0.36;
      const affinity = computeEffectFamilyAffinity(famA, famB);
      const tension = clampUnit(
        (geoMean * 0.5 + softness * 0.24 + corridorFall * 0.18 + overlap * 0.08) *
          energyBoost *
          (0.55 + affinity * 0.45)
      );
      if (tension <= 0.012) continue;
      const crossModAmount = clampUnit(tension * affinity);
      maxTension = Math.max(maxTension, tension);
      weightedSegDist += distToBall * tension;
      relations.push({
        nodeAId: a.id,
        nodeBId: b.id,
        nodeALabel: a.label,
        nodeBLabel: b.label,
        familyA: famA,
        familyB: famB,
        presetA: a.config.presetId,
        presetB: b.config.presetId,
        tension,
        crossModAmount,
        distance: dist,
        distanceToBall: distToBall,
      });
      a.config.modules.forEach((mod) => accumulateSpatialEffectModule(mix, mod, crossModAmount * 0.12));
      b.config.modules.forEach((mod) => accumulateSpatialEffectModule(mix, mod, crossModAmount * 0.12));

      const distSum =
        computeFamilyIntensityMean(a.config, 'distortion') +
        computeFamilyIntensityMean(b.config, 'distortion');
      const formSum =
        computeFamilyIntensityMean(a.config, 'formant') +
        computeFamilyIntensityMean(b.config, 'formant');
      const delaySum =
        computeFamilyIntensityMean(a.config, 'delay') +
        computeFamilyIntensityMean(b.config, 'delay');
      const resSum =
        computeFamilyIntensityMean(a.config, 'resonator') +
        computeFamilyIntensityMean(b.config, 'resonator');
      mix.roughness += crossModAmount * (0.08 + distSum * 0.08);
      mix.q += crossModAmount * (0.06 + formSum * 0.04 + resSum * 0.04);
      mix.shimmerAmount += crossModAmount * delaySum * 0.08;
      mix.wavefolderAmount += crossModAmount * distSum * 0.06;
    }
  }

  relations.sort((a, b) => b.tension - a.tension);
  const voidPressure = clampUnit(
    (nearestDist / 260) * 0.58 + (maxTension > 0 ? weightedSegDist / Math.max(1, relations.length) / 280 : 0.14)
  );
  const denom = Math.max(1e-4, totalWeight);
  return {
    localHarmonicity: clampUnit(sumHarmonicity / denom),
    localFormantShift: clampUnit(sumFormant / denom),
    localRoughness: clampUnit(sumRoughness / denom + maxTension * 0.12),
    localBrightness: clampUnit(sumBrightness / denom),
    localBody: clampUnit(sumBody / denom),
    nearestNodeWeight,
    relationTension: maxTension,
    voidPressure,
    activeNodeIds,
    activeRelations: relations.slice(0, 12),
    spatialEffectMix: finalizeSpatialEffectMix(mix, denom),
  };
}

/** Legacy `bRe` */
export function resolveResidentNodeId(node: Pick<TopologyNodeLike, 'residentId' | 'label'>): string {
  return node.residentId ?? node.label;
}

/** Legacy `yRe` */
export function probeRoom3SpatialField(args: {
  nodes: readonly TopologyNodeLike[];
  ball: Point2D;
  width: number;
  height: number;
}): SpatialFieldProbe {
  const { nodes, ball, width, height } = args;
  const nodeConfigs: SpatialAudioNode[] = nodes.map((node, index) => ({
    id: resolveResidentNodeId(node),
    label: node.label,
    x: node.x,
    y: node.y,
    frequency: node.freq,
    isCustomResident: !!node.isCustomResident,
    muted: !!node.residentMuted,
    energy: clampUnit(node.energy),
    config: computeNodeSpatialConfig(node, index, width, height),
  }));
  const auraOverlaps = computeAuraOverlaps(nodeConfigs);
  return {
    gestalt: computeConstellationGestalt(nodes, width, height),
    ball: probeBallSpatialField({ ball, nodes, nodeConfigs }),
    auraOverlaps,
    nodeConfigs,
  };
}

/* ============================================================================
 * Nodal Relation Layer, Clusters, Frame Metrics & Snapshot Assembly (`h0`..`CRe`)
 * ========================================================================== */

/** Legacy `h0` */
export function resolveTopologyNodeKey(
  node: Pick<TopologyNodeLike, 'residentId' | 'id' | 'label'>,
  index: number
): string {
  return String(node.residentId ?? node.id ?? node.label ?? `node-${index}`);
}

/** Legacy `f0` */
export function getClampedNodeEnergy(node: Pick<TopologyNodeLike, 'energy'>): number {
  return clampUnit(node.energy ?? 0);
}

/** Legacy `j8` */
export function getClampedAuraRadius(node: Pick<TopologyNodeLike, 'myzelAuraRadius'>): number {
  return clampFiniteHi(node.myzelAuraRadius ?? 150, 44, 260);
}

export type NodalRelationRole = 'overlap' | 'near' | 'tension' | 'distant';

/** Legacy `SRe` */
export function classifyRelationRole(
  proximity: number,
  overlap: number,
  tension: number
): NodalRelationRole {
  return overlap > 0.62
    ? 'overlap'
    : proximity > 0.58
      ? 'near'
      : tension > 0.42
        ? 'tension'
        : proximity < 0.12
          ? 'distant'
          : 'tension';
}

export interface NodalRelationEdge {
  sourceId: string;
  targetId: string;
  sourceLabel: string;
  targetLabel: string;
  distancePx: number;
  distanceNorm: number;
  proximity: number;
  overlap: number;
  tension: number;
  hierarchyDelta: number;
  angleRad: number;
  role: NodalRelationRole;
}

export interface TopologyCluster {
  id: string;
  nodeIds: string[];
  labels: string[];
  centerX: number;
  centerY: number;
  density: number;
  cohesion: number;
  tension: number;
  dominantNodeId: string | null;
}

export interface NodalRelationLayer {
  status: 'computed';
  referenceFrame: 'constellation';
  relationCount: number;
  strongestRelationIds: string[];
  relations: NodalRelationEdge[];
  clusters: TopologyCluster[];
  rootDistanceMap: Record<
    string,
    { nodeId: string; label: string; distanceNorm: number; influence: number }
  >;
  field: {
    fieldTension: number;
    clusterDensity: number;
    isolation: number;
    symmetry: number;
    rootPull: number;
    interactionPressure: number;
  };
}

/** Legacy `vRe` */
export function detectTopologyClusters(
  relations: readonly NodalRelationEdge[],
  nodes: readonly TopologyNodeLike[],
  width: number,
  height: number
): TopologyCluster[] {
  const keys = nodes.map((n, idx) => resolveTopologyNodeKey(n, idx));
  const byKey = new Map<string, TopologyNodeLike>(keys.map((k, idx) => [k, nodes[idx]]));
  const adj = new Map<string, Set<string>>();
  keys.forEach((k) => adj.set(k, new Set()));
  relations.forEach((rel) => {
    if (rel.proximity < 0.58 && rel.overlap < 0.35) return;
    adj.get(rel.sourceId)?.add(rel.targetId);
    adj.get(rel.targetId)?.add(rel.sourceId);
  });

  const visited = new Set<string>();
  const clusters: TopologyCluster[] = [];
  keys.forEach((startKey) => {
    if (visited.has(startKey)) return;
    const stack = [startKey];
    const component: string[] = [];
    visited.add(startKey);
    while (stack.length) {
      const curr = stack.pop()!;
      component.push(curr);
      adj.get(curr)?.forEach((neighbor) => {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          stack.push(neighbor);
        }
      });
    }
    if (component.length < 2) return;
    const members = component
      .map((k) => byKey.get(k))
      .filter((n): n is TopologyNodeLike => Boolean(n));
    const cx = meanOf(members.map((n) => n.x));
    const cy = meanOf(members.map((n) => n.y));
    const internalRels = relations.filter(
      (rel) => component.includes(rel.sourceId) && component.includes(rel.targetId)
    );
    const cohesion = clampUnit(
      meanOf(internalRels.map((rel) => rel.proximity * 0.7 + rel.overlap * 0.3))
    );
    const tension = clampUnit(meanOf(internalRels.map((rel) => rel.tension)));
    const density = clampUnit((component.length / Math.max(2, keys.length)) * 0.42 + cohesion * 0.58);
    const dominant = members.slice().sort((a, b) => getClampedNodeEnergy(b) - getClampedNodeEnergy(a))[0] ?? null;
    clusters.push({
      id: `cluster-${clusters.length + 1}`,
      nodeIds: component,
      labels: members.map((n) => n.label),
      centerX: clampUnit(cx / Math.max(1, width)),
      centerY: clampUnit(cy / Math.max(1, height)),
      density,
      cohesion,
      tension,
      dominantNodeId: dominant ? resolveTopologyNodeKey(dominant, nodes.indexOf(dominant)) : null,
    });
  });

  return clusters.sort((a, b) => b.density - a.density).slice(0, 8);
}

/** Legacy `ARe` */
export function computeNodalRelationLayer(args: {
  nodes: readonly TopologyNodeLike[];
  width: number;
  height: number;
  influenceRadiusPx?: number;
  rootPoint?: Point2D;
}): NodalRelationLayer {
  const { nodes, width, height } = args;
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const diag = Math.max(1, Math.hypot(w, h));
  const influenceRadius = clampFiniteHi(
    args.influenceRadiusPx ?? Math.min(260, Math.max(120, Math.min(w, h) * 0.36)),
    80,
    360
  );
  const rootPoint = args.rootPoint ?? { x: w * 0.5, y: h * 0.82 };
  const rootDistanceMap: NodalRelationLayer['rootDistanceMap'] = {};

  nodes.forEach((node, idx) => {
    const key = resolveTopologyNodeKey(node, idx);
    const distanceNorm = clampUnit(Math.hypot(node.x - rootPoint.x, node.y - rootPoint.y) / diag);
    rootDistanceMap[key] = {
      nodeId: key,
      label: node.label,
      distanceNorm,
      influence: clampUnit(1 - distanceNorm * 1.45),
    };
  });

  const rawRelations: NodalRelationEdge[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const a = nodes[i];
      const b = nodes[j];
      const keyA = resolveTopologyNodeKey(a, i);
      const keyB = resolveTopologyNodeKey(b, j);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distPx = Math.hypot(dx, dy);
      const distNorm = clampUnit(distPx / diag);
      const radA = getClampedAuraRadius(a) * (0.78 + getClampedNodeEnergy(a) * 0.32);
      const radB = getClampedAuraRadius(b) * (0.78 + getClampedNodeEnergy(b) * 0.32);
      const proximity = clampUnit(1 - distPx / influenceRadius);
      const overlap = clampUnit((radA + radB - distPx) / Math.max(1, Math.min(radA, radB)));
      const hierarchyDelta = clampFiniteHi(
        (rootDistanceMap[keyB]?.influence ?? 0) - (rootDistanceMap[keyA]?.influence ?? 0),
        -1,
        1
      );
      const meanEnergy = (getClampedNodeEnergy(a) + getClampedNodeEnergy(b)) * 0.5;
      const tension = clampUnit(
        proximity * 0.42 + overlap * 0.34 + Math.abs(hierarchyDelta) * 0.12 + meanEnergy * 0.12
      );
      rawRelations.push({
        sourceId: keyA,
        targetId: keyB,
        sourceLabel: a.label,
        targetLabel: b.label,
        distancePx: distPx,
        distanceNorm: distNorm,
        proximity,
        overlap,
        tension,
        hierarchyDelta,
        angleRad: Math.atan2(dy, dx),
        role: classifyRelationRole(proximity, overlap, tension),
      });
    }
  }

  const relations = rawRelations.sort(
    (a, b) =>
      b.tension + b.proximity * 0.25 + b.overlap * 0.18 - (a.tension + a.proximity * 0.25 + a.overlap * 0.18)
  );
  const clusters = detectTopologyClusters(relations, nodes, w, h);
  const influences = Object.values(rootDistanceMap).map((r) => r.influence);
  const meanXNorm = nodes.length ? meanOf(nodes.map((n) => n.x / w)) : 0.5;
  const symmetry = clampUnit(1 - Math.abs(meanXNorm - 0.5) * 1.8);
  const isolations = nodes.map((node, idx) => {
    const key = resolveTopologyNodeKey(node, idx);
    const maxProx = relations
      .filter((rel) => rel.sourceId === key || rel.targetId === key)
      .reduce((acc, rel) => Math.max(acc, rel.proximity), 0);
    return clampUnit(1 - maxProx);
  });
  const isolation = clampUnit(meanOf(isolations));
  const clusterDensity = clampUnit(meanOf(clusters.map((c) => c.density)) || 0);
  const fieldTension = clampUnit(
    meanOf(relations.slice(0, 8).map((r) => r.tension)) * 0.72 + isolation * 0.18 + clusterDensity * 0.1
  );
  const rootPull = clampUnit(meanOf(influences));
  const interactionPressure = clampUnit(fieldTension * 0.54 + clusterDensity * 0.28 + isolation * 0.18);

  return {
    status: 'computed',
    referenceFrame: 'constellation',
    relationCount: relations.length,
    strongestRelationIds: relations.slice(0, 6).map((r) => `${r.sourceId}::${r.targetId}`),
    relations: relations.slice(0, 24),
    clusters,
    rootDistanceMap,
    field: {
      fieldTension,
      clusterDensity,
      isolation,
      symmetry,
      rootPull,
      interactionPressure,
    },
  };
}

export interface TopologyFrameMetrics {
  statusLine: string;
  nodeEnergyByLabel: Record<string, number>;
  layoutSpread: number;
  nearestNode: TopologyNodeLike | null;
  nearestNodeDist: number;
  coherence: number;
  tensionField: number;
}

/** Legacy `xRe` */
export function computeTopologyFrameMetrics(args: {
  nodes: readonly TopologyNodeLike[];
  cursor: TopologyCursor;
  tension: number;
  maxEnergy: number;
  activeNode: TopologyNodeLike | null;
}): TopologyFrameMetrics {
  const { nodes, cursor, tension, maxEnergy, activeNode } = args;
  const statusLine = activeNode
    ? maxEnergy > 0.9
      ? `Strukturelle Resonanz: Myzel vibriert intensiv an [${activeNode.label}]`
      : `Lokale Verdichtung um [${activeNode.label}]`
    : 'Flowing Mycelium';
  const nodeEnergyByLabel = Object.fromEntries(nodes.map((n) => [n.label, n.energy]));
  const avgX = nodes.reduce((sum, n) => sum + n.x, 0) / Math.max(1, nodes.length);
  const avgY = nodes.reduce((sum, n) => sum + n.y, 0) / Math.max(1, nodes.length);
  const layoutSpread = nodes.length
    ? nodes.reduce((sum, n) => sum + Math.hypot(n.x - avgX, n.y - avgY), 0) / nodes.length / 220
    : 0;
  let nearestNode: TopologyNodeLike | null = null;
  let nearestNodeDist = Number.POSITIVE_INFINITY;
  for (const node of nodes) {
    const dist = Math.hypot(node.x - cursor.x, node.y - cursor.y);
    if (dist < nearestNodeDist) {
      nearestNodeDist = dist;
      nearestNode = node;
    }
  }
  const coherence = clampNum(
    (1 - clampNum(layoutSpread, 0, 1)) * 0.45 +
      clampNum(nearestNode?.energy ?? 0, 0, 1) * 0.35 +
      (1 - clampNum(nearestNodeDist / 220, 0, 1)) * 0.2,
    0,
    1
  );
  const tensionField = clampNum(
    tension * 0.45 + clampNum(Math.hypot(cursor.vx, cursor.vy) / 12, 0, 1) * 0.3 + maxEnergy * 0.25,
    0,
    1
  );
  return {
    statusLine,
    nodeEnergyByLabel,
    layoutSpread,
    nearestNode,
    nearestNodeDist,
    coherence,
    tensionField,
  };
}

function pairKey(a: string, b: string): string {
  return [a, b].sort().join('::');
}

export interface TopologicalRelationSummary {
  nodeAId: string;
  nodeBId: string;
  nodeALabel: string;
  nodeBLabel: string;
  presetA: EffectPresetId;
  presetB: EffectPresetId;
  familyA: EffectFamily;
  familyB: EffectFamily;
  ratioA: number;
  ratioB: number;
  overlap: number;
  interference: number;
  sparkle: number;
  relationTension: number;
  crossModAmount: number;
  distance: number;
}

/** Legacy `MRe` */
export function buildTopologicalRelationsSummary(
  probe: SpatialFieldProbe,
  maxCount = 6,
  parseRatioLabel: (label: string) => number | null | undefined
): TopologicalRelationSummary[] {
  const byPair = new Map<string, ActiveBallRelation>(
    probe.ball.activeRelations.map((r) => [pairKey(r.nodeAId, r.nodeBId), r])
  );
  return probe.auraOverlaps
    .map((ov) => {
      const rel = byPair.get(pairKey(ov.nodeAId, ov.nodeBId));
      const relationTension = clampFiniteHi(rel?.tension ?? ov.interference * 0.68 + ov.overlap * 0.22, 0, 1);
      const crossModAmount = clampFiniteHi(
        rel?.crossModAmount ?? ov.interference * 0.72 + ov.sparkle * 0.16,
        0,
        1
      );
      return {
        nodeAId: ov.nodeAId,
        nodeBId: ov.nodeBId,
        nodeALabel: ov.nodeALabel,
        nodeBLabel: ov.nodeBLabel,
        presetA: ov.presetA,
        presetB: ov.presetB,
        familyA: ov.familyA,
        familyB: ov.familyB,
        ratioA: clampFiniteHi(parseRatioLabel(ov.nodeALabel) ?? 1, 0.25, 6),
        ratioB: clampFiniteHi(parseRatioLabel(ov.nodeBLabel) ?? 1, 0.25, 6),
        overlap: clampFiniteHi(ov.overlap, 0, 1),
        interference: clampFiniteHi(ov.interference, 0, 1),
        sparkle: clampFiniteHi(ov.sparkle, 0, 1),
        relationTension,
        crossModAmount,
        distance: Math.max(0, ov.distance),
      };
    })
    .sort(
      (a, b) =>
        b.interference * 0.52 +
        b.overlap * 0.26 +
        b.relationTension * 0.18 +
        b.sparkle * 0.04 -
        (a.interference * 0.52 + a.overlap * 0.26 + a.relationTension * 0.18 + a.sparkle * 0.04)
    )
    .slice(0, Math.max(0, Math.floor(maxCount)));
}

/** Legacy `wRe` */
export function assembleRoom3Snapshot(
  args: {
    cursor: TopologyCursor;
    params: TopologyFrameParams;
    width: number;
    height: number;
    maxEnergy: number;
    dominantFreq: number;
    activeNode: TopologyNodeLike | null;
    metrics: TopologyFrameMetrics;
    previousConstellation: ConstellationState;
    constellationSignature: ConstellationSignature;
    spatialFieldProbe: SpatialFieldProbe;
    nodalRelationLayer: NodalRelationLayer;
  },
  parseRatioLabel: (label: string) => number | null | undefined
): { constellationState: ConstellationState; snapshot: Record<string, unknown> } {
  const {
    cursor,
    params,
    width,
    height,
    maxEnergy,
    dominantFreq,
    activeNode,
    metrics,
    previousConstellation,
    constellationSignature,
    spatialFieldProbe,
    nodalRelationLayer,
  } = args;
  const { tension, slimLayers, rawReality } = params;
  const { nodeEnergyByLabel, layoutSpread, nearestNode, nearestNodeDist, coherence, tensionField } =
    metrics;

  const ratioDelta =
    constellationSignature.ratios.reduce((sum, val, idx) => {
      const prev = previousConstellation.ratios[idx] ?? val;
      return sum + Math.abs(val - prev) / Math.max(0.001, prev);
    }, 0) / Math.max(1, constellationSignature.ratios.length);
  const centroidShift = Math.hypot(
    constellationSignature.centroidX - previousConstellation.centroidX,
    constellationSignature.centroidY - previousConstellation.centroidY
  );
  const rawDelta = clampNum(
    ratioDelta * 0.65 +
      Math.abs(constellationSignature.tension - previousConstellation.tension) * 0.55 +
      Math.abs(constellationSignature.brightness - previousConstellation.brightness) * 0.45 +
      centroidShift * 0.4,
    0,
    1.25
  );
  const legacyFlux = clampNum(previousConstellation.flux * 0.82 + rawDelta * 0.52, 0, 1);
  const legacyTension = clampNum(constellationSignature.tension * 0.68 + tensionField * 0.32, 0, 1);
  const legacyBrightness = clampNum(
    constellationSignature.brightness * 0.72 + maxEnergy * 0.14 + coherence * 0.14,
    0,
    1
  );
  const blended = blendConstellationWithProbe({
    legacyTension,
    legacyBrightness,
    legacyFlux,
    probe: spatialFieldProbe,
  });

  const nearestId = nearestNode?.residentId ?? nearestNode?.label ?? null;
  const nearestConfig = nearestId
    ? (spatialFieldProbe.nodeConfigs.find((n) => n.id === nearestId) ?? null)
    : null;
  const nearestAuraStrength = nearestConfig
    ? clampNum(
        spatialFieldProbe.ball.nearestNodeWeight * 0.62 +
          (1 - clampNum(nearestNodeDist / Math.max(48, nearestConfig.config.modules[0]?.radius ?? 150), 0, 1)) *
            0.28 +
          nearestConfig.energy * 0.1,
        0,
        1
      )
    : 0;
  const topoRelations = buildTopologicalRelationsSummary(spatialFieldProbe, 6, parseRatioLabel);
  const primaryRelation = topoRelations[0] ?? null;

  return {
    constellationState: {
      ...constellationSignature,
      tension: blended.constellationTension,
      brightness: blended.constellationBrightness,
      flux: blended.constellationFlux,
    },
    snapshot: {
      tension,
      slimLayers,
      rawReality,
      maxEnergy,
      dominantFreq,
      activeNodeLabel: activeNode?.label ?? null,
      activeNodeId: activeNode?.residentId ?? activeNode?.label ?? null,
      activeNodeFreq: activeNode?.freq ?? 0,
      cursorNormalizedX: clampNum(cursor.x / width, 0, 1),
      cursorNormalizedY: clampNum(cursor.y / height, 0, 1),
      myceliumBallSpeed: Math.hypot(cursor.vx, cursor.vy),
      nodeEnergyByLabel,
      layoutSpread: clampNum(layoutSpread, 0, 1),
      nearestNodeLabel: nearestNode?.label ?? null,
      nearestNodeId: nearestNode?.residentId ?? nearestNode?.label ?? null,
      nearestNodeFreq: nearestNode?.freq ?? 0,
      nearestNodeEnergy: clampNum(nearestNode?.energy ?? 0, 0, 1),
      ballToNearestNodeNormDist: clampNum(nearestNodeDist / 220, 0, 1),
      coherence,
      tensionField,
      constellationRatios: constellationSignature.ratios,
      constellationTension: blended.constellationTension,
      constellationFlux: blended.constellationFlux,
      constellationBrightness: blended.constellationBrightness,
      constellationCentroidX: constellationSignature.centroidX,
      constellationCentroidY: constellationSignature.centroidY,
      myzelRelationTension: spatialFieldProbe.ball.relationTension,
      myzelVoidPressure: spatialFieldProbe.ball.voidPressure,
      myzelLocalRoughness: spatialFieldProbe.ball.localRoughness,
      myzelLocalBrightness: spatialFieldProbe.ball.localBrightness,
      myzelLocalBody: spatialFieldProbe.ball.localBody,
      myzelLocalFormant: spatialFieldProbe.ball.localFormantShift,
      myzelSpatialWavefolder: spatialFieldProbe.ball.spatialEffectMix.wavefolderAmount,
      myzelSpatialFormant: spatialFieldProbe.ball.spatialEffectMix.formantAmount,
      myzelSpatialShimmer: spatialFieldProbe.ball.spatialEffectMix.shimmerAmount,
      myzelSpatialBitcrusher: spatialFieldProbe.ball.spatialEffectMix.bitcrusherAmount,
      myzelSpatialSub: spatialFieldProbe.ball.spatialEffectMix.subAmount,
      myzelSpatialResonator: spatialFieldProbe.ball.spatialEffectMix.resonatorAmount,
      myzelSpatialGrainBlur: spatialFieldProbe.ball.spatialEffectMix.grainBlurAmount,
      myzelSpatialDrive: spatialFieldProbe.ball.spatialEffectMix.driveAmount,
      myzelSpatialChorus: spatialFieldProbe.ball.spatialEffectMix.chorusAmount,
      myzelSpatialSpectralTilt: spatialFieldProbe.ball.spatialEffectMix.spectralTilt,
      myzelSpatialQ: spatialFieldProbe.ball.spatialEffectMix.q,
      myzelClusterMass: spatialFieldProbe.gestalt.clusterMass,
      myzelGestaltAsymmetry: spatialFieldProbe.gestalt.asymmetry,
      myzelGestaltLinearity: spatialFieldProbe.gestalt.linearity,
      myzelPaletteGlassAir: spatialFieldProbe.gestalt.paletteWeights.glassAir,
      myzelPaletteMetalCluster: spatialFieldProbe.gestalt.paletteWeights.metalCluster,
      myzelPaletteReedFormant: spatialFieldProbe.gestalt.paletteWeights.reedFormant,
      myzelPaletteUnstableNoise: spatialFieldProbe.gestalt.paletteWeights.unstableNoise,
      myzelPaletteWarmChoir: spatialFieldProbe.gestalt.paletteWeights.warmChoir,
      myzelNearestPresetId: nearestConfig?.config.presetId ?? null,
      myzelNearestPresetLabel: nearestConfig?.config.presetLabel ?? null,
      myzelNearestPrimaryFamily: nearestConfig?.config.modules[0]?.family ?? null,
      myzelNearestAuraStrength: nearestAuraStrength,
      myzelNearestAuraRadius: nearestConfig?.config.auraRadius ?? 0,
      myzelNearestModuleTypes: nearestConfig?.config.modules.map((m) => m.type) ?? [],
      myzelNearestIsCustomResident: !!nearestConfig?.isCustomResident,
      myzelAudioNodes: spatialFieldProbe.nodeConfigs,
      myzelAudioWidth: width,
      myzelAudioHeight: height,
      myzelTopologicalRelations: topoRelations,
      nodalRelationLayer,
      myzelTopologicalRelationCount: topoRelations.length,
      myzelPrimaryRelationInterference: primaryRelation?.interference ?? 0,
      myzelPrimaryRelationSparkle: primaryRelation?.sparkle ?? 0,
      myzelPrimaryRelationRatioA: primaryRelation?.ratioA ?? 1,
      myzelPrimaryRelationRatioB: primaryRelation?.ratioB ?? 1,
    },
  };
}

/** Legacy `CRe` / `FRe` */
export function runRoom3TopologyFrame(
  args: {
    nodes: readonly TopologyNodeLike[];
    cursor: TopologyCursor;
    params: TopologyFrameParams;
    baseFreq: number;
    width: number;
    height: number;
    targetGameHeight: number;
    previousConstellation: ConstellationState;
  },
  parseRatioLabel: (label: string) => number | null | undefined,
  randomFn: () => number = Math.random
): {
  statusLine: string;
  cursorYForGame: number;
  spatialFieldProbe: SpatialFieldProbe;
  constellationState: ConstellationState;
  snapshot: Record<string, unknown>;
} {
  const { nodes, cursor, params, baseFreq, width, height, targetGameHeight, previousConstellation } = args;
  const { maxEnergy, dominantFreq, activeNode } = stepTopologyPhysicsFrame(
    { nodes, cursor, params, baseFreq, width, height },
    randomFn
  );
  const metrics = computeTopologyFrameMetrics({
    nodes,
    cursor,
    tension: params.tension,
    maxEnergy,
    activeNode,
  });
  const constellationSignature = computeConstellationSignature(nodes, width, height);
  const spatialFieldProbe = probeRoom3SpatialField({ nodes, ball: cursor, width, height });
  const nodalRelationLayer = computeNodalRelationLayer({
    nodes,
    width,
    height,
    rootPoint: { x: width * 0.5, y: height * 0.82 },
  });
  const assembled = assembleRoom3Snapshot(
    {
      cursor,
      params,
      width,
      height,
      maxEnergy,
      dominantFreq,
      activeNode,
      metrics,
      previousConstellation,
      constellationSignature,
      spatialFieldProbe,
      nodalRelationLayer,
    },
    parseRatioLabel
  );
  return {
    statusLine: metrics.statusLine,
    cursorYForGame: (cursor.y / height) * targetGameHeight,
    spatialFieldProbe,
    constellationState: assembled.constellationState,
    snapshot: assembled.snapshot,
  };
}

/* ============================================================================
 * Resident Viewport Coupling, Sonar Wave Excitation & Room 3 Body Cache
 * ========================================================================== */

/** Legacy `kRe` */
export function scalePointToViewport(
  point: Point2D,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number
): Point2D {
  const sx = targetWidth / Math.max(1, sourceWidth);
  const sy = targetHeight / Math.max(1, sourceHeight);
  return { x: clampNum(point.x * sx, 0, targetWidth), y: clampNum(point.y * sy, 0, targetHeight) };
}

/** Legacy `AM` */
export function isWithinSpan(value: number, a: number, b: number, margin = 0): boolean {
  const lo = Math.min(a, b) - margin;
  const hi = Math.max(a, b) + margin;
  return value >= lo && value <= hi;
}

/** Legacy `xM` */
export function computeSpanFraction(value: number, start: number, end: number): number {
  const span = end - start;
  return Math.abs(span) < 1e-4 ? 1 : clampNum((value - start) / span, 0, 1);
}

/** Legacy `C9` */
export function wrapAngleDeltaRad(angle: number, reference: number): number {
  let delta = angle - reference;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/** Legacy `k9` */
export function resolveSectorDirectionAngle(direction: string): number {
  return direction === 'right'
    ? 0
    : direction === 'up'
      ? -Math.PI / 2
      : direction === 'left'
        ? Math.PI
        : Math.PI / 2;
}

export const RESIDENT_WAVE_HIT_MARGIN_PX = 8;

const residentExcitationCooldownMs = new WeakMap<object, number>();

export interface MappedResidentNode {
  node: TopologyNodeLike;
  x: number;
  y: number;
  id: string;
}

export interface ResidentViewportFrame {
  active: boolean;
  residents: MappedResidentNode[];
  nodeCount: number;
  mappedCount: number;
}

/** Legacy `IRe` / `LRe` */
export function prepareResidentViewportFrame(args: {
  active: boolean;
  config: { residentBallCoupling: { oscillatorBall?: boolean } };
  nodes: readonly TopologyNodeLike[];
  oscillatorBall?: Point2D | null;
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
}): ResidentViewportFrame {
  const { active, config, nodes, oscillatorBall, sourceWidth, sourceHeight, targetWidth, targetHeight } =
    args;
  nodes.forEach((node) => {
    node.energy = Math.max(0, (node.energy ?? 0) * 0.965 - 0.0035);
  });
  if (!active) {
    return { active: false, residents: [], nodeCount: nodes.length, mappedCount: 0 };
  }
  const residents: MappedResidentNode[] = [];
  nodes.forEach((node) => {
    if (node.residentMuted) return;
    const pos = scalePointToViewport(node, sourceWidth, sourceHeight, targetWidth, targetHeight);
    residents.push({ node, x: pos.x, y: pos.y, id: node.residentId ?? node.label });
  });
  if (config.residentBallCoupling.oscillatorBall && oscillatorBall) {
    residents.forEach((res) => {
      const dist = Math.hypot(oscillatorBall.x - res.x, oscillatorBall.y - res.y);
      const weight = clampNum(1 - dist / 92, 0, 1);
      if (weight > 0.04) res.node.energy = Math.max(res.node.energy, 0.12 + weight * 0.8);
    });
  }
  return { active: true, residents, nodeCount: nodes.length, mappedCount: residents.length };
}

export interface WaveRippleLike extends Point2D {
  radius: number;
  prevRadius?: number;
  maxRadius: number;
  decay: number;
}

export interface SectorPulseLike extends WaveRippleLike {
  direction: string;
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

/** Legacy `ERe` / `BRe` */
export function evaluateResidentWaveExcitations(
  args: {
    frame: ResidentViewportFrame;
    active: boolean;
    config: {
      residentWaveExcitation: { sonarWaves?: boolean };
      residentElasticPitch?: boolean;
    };
    ripples: readonly WaveRippleLike[];
    sectorPulses: readonly SectorPulseLike[];
    nowMs: number;
    targetFreq: number;
  },
  computeWaveDecayGain: (normRadius: number, decay: number) => number
): ResidentExcitationEvent[] {
  const { frame, active, config, ripples, sectorPulses, nowMs, targetFreq } = args;
  if (!active || !frame.active || !config.residentWaveExcitation.sonarWaves) return [];
  if (frame.residents.length === 0 || (ripples.length === 0 && sectorPulses.length === 0)) return [];

  const events: ResidentExcitationEvent[] = [];
  frame.residents.forEach((res) => {
    const node = res.node;
    const lastHitMs = residentExcitationCooldownMs.get(node) ?? -Infinity;
    for (const ripple of ripples) {
      const dist = Math.hypot(res.x - ripple.x, res.y - ripple.y);
      const prevRadius = ripple.prevRadius ?? Math.max(0, ripple.radius - 6);
      if (!isWithinSpan(dist, prevRadius, ripple.radius, RESIDENT_WAVE_HIT_MARGIN_PX) || nowMs - lastHitMs < 120) {
        continue;
      }
      const frac = computeSpanFraction(dist, prevRadius, ripple.radius);
      const normRad =
        ripple.maxRadius > 0 ? (prevRadius + (ripple.radius - prevRadius) * frac) / ripple.maxRadius : 0;
      const gain = computeWaveDecayGain(normRad, ripple.decay);
      residentExcitationCooldownMs.set(node, nowMs);
      node.energy = Math.max(node.energy, 0.24 + gain * 0.7);
      events.push({
        targetKind: 'resident',
        sourceKind: 'ripple',
        targetId: res.id,
        freq: clampNum(targetFreq * Math.max(0.125, node.freq / Math.max(1, targetFreq)), 80, 2400),
        amp: clampNum(0.05 + gain * 0.17, 0.04, 0.24),
        x: res.x,
        y: res.y,
        waveGain: gain,
        occurredAtMs: nowMs - (1 - frac) * 16,
        soundSelectionId: node.isCustomResident ? node.customResidentSound : undefined,
        elasticPitchEnabled: node.isCustomResident
          ? !!node.customResidentElasticPitch
          : !!config.residentElasticPitch,
      });
      return;
    }

    for (const pulse of sectorPulses) {
      const prevHitMs = residentExcitationCooldownMs.get(node) ?? -Infinity;
      if (nowMs - prevHitMs < 110) break;
      const dx = res.x - pulse.x;
      const dy = res.y - pulse.y;
      const dist = Math.hypot(dx, dy);
      const prevRadius = pulse.prevRadius ?? Math.max(0, pulse.radius - 6);
      if (!isWithinSpan(dist, prevRadius, pulse.radius, RESIDENT_WAVE_HIT_MARGIN_PX)) continue;
      const dirAngle = resolveSectorDirectionAngle(pulse.direction);
      const halfCone = Math.PI / 4;
      const angleDelta = wrapAngleDeltaRad(Math.atan2(dy, dx), dirAngle);
      if (Math.abs(angleDelta) > halfCone) continue;
      const frac = computeSpanFraction(dist, prevRadius, pulse.radius);
      const normRad =
        pulse.maxRadius > 0 ? (prevRadius + (pulse.radius - prevRadius) * frac) / pulse.maxRadius : 0;
      const gain = computeWaveDecayGain(normRad, pulse.decay);
      residentExcitationCooldownMs.set(node, nowMs);
      node.energy = Math.max(node.energy, 0.24 + gain * 0.78);
      events.push({
        targetKind: 'resident',
        sourceKind: 'sector',
        targetId: res.id,
        freq: clampNum(targetFreq * Math.max(0.125, node.freq / Math.max(1, targetFreq)), 80, 2400),
        amp: clampNum((0.06 + 0.15 * (1 - Math.abs(angleDelta) / halfCone)) * Math.max(0.4, gain), 0.04, 0.23),
        x: res.x,
        y: res.y,
        waveGain: gain,
        occurredAtMs: nowMs - (1 - frac) * 16,
        soundSelectionId: node.isCustomResident ? node.customResidentSound : undefined,
        elasticPitchEnabled: node.isCustomResident
          ? !!node.customResidentElasticPitch
          : !!config.residentElasticPitch,
      });
      break;
    }
  });
  return events;
}

/* ============================================================================
 * Room 3 Body Memoized Preparer (`__xenPrepareRoom3Body`)
 * ========================================================================== */

export const ROOM3_SNAPSHOT_CACHE_KEYS: readonly string[] = [
  'constellationTension',
  'tensionField',
  'constellationFlux',
  'constellationBrightness',
  'coherence',
  'myceliumBallSpeed',
  'layoutSpread',
  'nearestNodeEnergy',
  'constellationCentroidX',
  'constellationCentroidY',
];

export const ROOM3_CONTROL_CACHE_KEYS: readonly string[] = [
  'roughness',
  'air',
  'coupling',
  'material',
  'resonance',
];

export interface Room3BodyCache<F = unknown, T = unknown, M = unknown> {
  values: unknown[];
  gate?: number;
  root?: number;
  preset?: unknown;
  ratioLength?: number;
  field?: F;
  timbre?: T;
  modal?: M;
}

/** Legacy `__xenPrepareRoom3Body` */
export function prepareRoom3BodyMemoized<F, T, M>(
  cache: Room3BodyCache<F, T, M>,
  snapshot: Record<string, unknown>,
  gate: number,
  controls: Record<string, unknown>,
  root: number,
  preset: unknown,
  builders: {
    buildField: (snapshot: Record<string, unknown>, gate: number, controls: Record<string, unknown>) => F;
    buildTimbre: (snapshot: Record<string, unknown>, field: F, controls: Record<string, unknown>) => T;
    buildModal: (
      snapshot: Record<string, unknown>,
      root: number,
      timbre: T,
      field: F,
      preset: unknown
    ) => M;
  }
): Room3BodyCache<F, T, M> {
  const ratios = snapshot.constellationRatios as readonly unknown[] | undefined;
  let changed =
    !cache.modal ||
    !Object.is(cache.gate, gate) ||
    !Object.is(cache.root, root) ||
    cache.preset !== preset ||
    cache.ratioLength !== (ratios?.length ?? 0);
  let index = 0;
  for (const key of ROOM3_SNAPSHOT_CACHE_KEYS) {
    const value = snapshot[key];
    if (!Object.is(cache.values[index], value)) changed = true;
    cache.values[index++] = value;
  }
  for (const key of ROOM3_CONTROL_CACHE_KEYS) {
    const value = controls[key];
    if (!Object.is(cache.values[index], value)) changed = true;
    cache.values[index++] = value;
  }
  for (let i = 0; i < 3; i++) {
    const value = ratios?.[i];
    if (!Object.is(cache.values[index], value)) changed = true;
    cache.values[index++] = value;
  }
  if (changed) {
    cache.gate = gate;
    cache.root = root;
    cache.preset = preset;
    cache.ratioLength = ratios?.length ?? 0;
    cache.field = builders.buildField(snapshot, gate, controls);
    cache.timbre = builders.buildTimbre(snapshot, cache.field, controls);
    cache.modal = builders.buildModal(snapshot, root, cache.timbre, cache.field, preset);
  }
  return cache;
}
