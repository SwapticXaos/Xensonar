/* TS-MOD-33: how the mycelium network plays.
   The network's state (snapshot) is read in two ways:
     deriveDroneModulation   small offsets for the drone's filter, vibrato, flanger and formant (every frame while Myzel is on)
     deriveMyceliumLayer     the complete setting of the Myzel synth: carrier, sub, three overtones with formants (per rhythm step)

   Originals (origin/reference/ts-400.2): src/features/resonance/myceliumInterpreters.ts, src/features/topology/myceliumSnapshot.ts
   Production source: `Fd`, `IT`, `ET` in src/rhythm/02c_room_persistence_and_stage_shell.js.
   Zone: WARM (pure arithmetic and small arrays; no DOM, no audio nodes).
   Correction to the production code: a base frequency of 0 or below no longer loops forever. */

import { clampNum, foldIntoRange, lerpNum } from '../core/numeric';

/** State of the network before anything moves. */
export function emptyMyceliumSnapshot() {
  return {
    tension: 0,
    slimLayers: 0,
    rawReality: 0,
    maxEnergy: 0,
    dominantFreq: 0,
    activeNodeLabel: null,
    activeNodeId: null,
    activeNodeFreq: 0,
    cursorNormalizedX: 0.5,
    cursorNormalizedY: 0.5,
    myceliumBallSpeed: 0,
    nodeEnergyByLabel: {},
    layoutSpread: 0,
    nearestNodeLabel: null,
    nearestNodeId: null,
    nearestNodeFreq: 0,
    nearestNodeEnergy: 0,
    ballToNearestNodeNormDist: 1,
    coherence: 0.5,
    tensionField: 0,
    constellationRatios: [1.25, 1.5, 1.875],
    constellationTension: 0,
    constellationFlux: 0,
    constellationBrightness: 0.5,
    constellationCentroidX: 0.5,
    constellationCentroidY: 0.5,
    myzelRelationTension: 0,
    myzelVoidPressure: 0,
    myzelLocalRoughness: 0,
    myzelLocalBrightness: 0.5,
    myzelLocalBody: 0.5,
    myzelLocalFormant: 0.5,
    myzelSpatialWavefolder: 0,
    myzelSpatialFormant: 0,
    myzelSpatialShimmer: 0,
    myzelSpatialBitcrusher: 0,
    myzelSpatialSub: 0,
    myzelSpatialResonator: 0,
    myzelSpatialGrainBlur: 0,
    myzelSpatialDrive: 0,
    myzelSpatialChorus: 0,
    myzelSpatialSpectralTilt: 0.5,
    myzelSpatialQ: 0.35,
    myzelClusterMass: 0,
    myzelGestaltAsymmetry: 0,
    myzelGestaltLinearity: 0,
    myzelPaletteGlassAir: 0.28,
    myzelPaletteMetalCluster: 0,
    myzelPaletteReedFormant: 0,
    myzelPaletteUnstableNoise: 0,
    myzelPaletteWarmChoir: 0.72,
    myzelNearestPresetId: null,
    myzelNearestPresetLabel: null,
    myzelNearestPrimaryFamily: null,
    myzelNearestAuraStrength: 0,
    myzelNearestAuraRadius: 0,
    myzelNearestModuleTypes: [],
    myzelTopologicalRelations: [],
    nodalRelationLayer: null,
    myzelTopologicalRelationCount: 0,
    myzelPrimaryRelationInterference: 0,
    myzelPrimaryRelationSparkle: 0,
    myzelPrimaryRelationRatioA: 1,
    myzelPrimaryRelationRatioB: 1
  };
}

type Loose<T> = { [K in keyof T]: T[K] extends null ? string | null : T[K] };
/** The part both readings use. The constellation can be missing in old snapshots. */
type ReadFields =
  | 'tension' | 'slimLayers' | 'rawReality' | 'maxEnergy' | 'activeNodeLabel' | 'cursorNormalizedX' | 'cursorNormalizedY'
  | 'myceliumBallSpeed' | 'nodeEnergyByLabel' | 'layoutSpread' | 'nearestNodeLabel' | 'nearestNodeEnergy'
  | 'ballToNearestNodeNormDist' | 'coherence' | 'tensionField';
type Constellation =
  | 'constellationRatios' | 'constellationTension' | 'constellationFlux' | 'constellationBrightness' | 'constellationCentroidX';
type Snapshot = Loose<ReturnType<typeof emptyMyceliumSnapshot>>;
export type MyceliumState = Omit<Pick<Snapshot, ReadFields>, 'nodeEnergyByLabel'> &
  Partial<Pick<Snapshot, Constellation>> & { nodeEnergyByLabel: Readonly<Record<string, number>> };

/** What the oscillator ball does to the formants. */
export type BallMode = 'scanner' | 'orbit' | 'pressure';
/** Where the overtone ratios come from: node names (just intonation), the field, or a mix. */
export type NodeMode = 'ji' | 'hybrid' | 'field';

const unit = (value: number): number => clampNum(value, 0, 1);
const FULL_BALL_SPEED = 12;

export function deriveDroneModulation(snapshot: MyceliumState, amount: number) {
  const depth = unit(amount);
  const energy = unit(snapshot.maxEnergy);
  const motion = unit(snapshot.myceliumBallSpeed / FULL_BALL_SPEED);
  const tension = unit(snapshot.constellationTension ?? 0);
  const flux = unit(snapshot.constellationFlux ?? 0);
  const brightness = unit(snapshot.constellationBrightness ?? 0.5);
  const height = 1 - unit(snapshot.cursorNormalizedY);
  const focus = unit((energy * 0.55 + snapshot.nearestNodeEnergy * 0.2 + tension * 0.15 + flux * 0.1) * depth);
  return {
    filterBias: clampNum(
      ((energy - 0.5) * 0.18 + (unit(snapshot.rawReality) - 0.5) * 0.1 + (brightness - 0.5) * 0.12) * depth,
      -0.16,
      0.16
    ),
    vibratoBias: clampNum((motion * 0.13 + unit(snapshot.tension) * 0.05 + flux * 0.08) * depth, 0, 0.22),
    flangerBias: clampNum(
      (motion * 0.06 + (1 - unit(snapshot.slimLayers)) * 0.04 + flux * 0.05 + tension * 0.03) * depth,
      0,
      0.14
    ),
    formantCenterHz: lerpNum(240, 2800, unit(snapshot.cursorNormalizedX * 0.5 + height * 0.2 + brightness * 0.3)),
    formantQ: lerpNum(9.5, 1.8, unit(snapshot.layoutSpread)),
    formantWet: clampNum(0.04 + focus * 0.18 + motion * 0.04 + height * 0.02 * depth + brightness * 0.03, 0, 0.32),
  };
}

/** "root" is 1, "3/2" is 1.5, anything else has no ratio. */
function ratioOfLabel(label: string): number | null {
  if (label.toLowerCase() === 'root') return 1;
  const [, over, under] = label.match(/(\d+)\/(\d+)/) ?? [];
  const ratio = Number(over) / Number(under);
  return Number.isFinite(ratio) ? ratio : null;
}

const OVERTONES = 3;

/** The loudest nodes; the active one and the one nearest to the ball count more. */
function loudestNodes(snapshot: MyceliumState): { label: string; weight: number }[] {
  return Object.entries(snapshot.nodeEnergyByLabel)
    .map(([label, energy]) => {
      let weight = energy;
      if (label === snapshot.activeNodeLabel) weight += 0.24;
      if (label === snapshot.nearestNodeLabel) weight += 0.18;
      return { label, weight };
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, OVERTONES);
}

const DEFAULT_CONSTELLATION = [1.25, 1.5, 1.875];
const OVERTONE_LEVELS = [1, 0.78, 0.6];
const FORMANT_HARMONICS = [6, 8, 10];

export function deriveMyceliumLayer(snapshot: MyceliumState, intensity: number, baseHz: number, ballMode: BallMode, nodeMode: NodeMode) {
  const amount = unit(intensity);
  const motion = unit(snapshot.myceliumBallSpeed / FULL_BALL_SPEED);
  const spread = unit(snapshot.layoutSpread);
  const coherence = unit(snapshot.coherence);
  const field = unit(snapshot.tensionField);
  const pull = 1 - unit(snapshot.ballToNearestNodeNormDist);
  const x = unit(snapshot.cursorNormalizedX);
  const height = 1 - unit(snapshot.cursorNormalizedY);
  const scan = unit(x * 0.62 + height * 0.38);
  const { maxEnergy, rawReality } = snapshot;
  const tension = snapshot.constellationTension ?? 0;
  const flux = snapshot.constellationFlux ?? 0;
  const brightness = snapshot.constellationBrightness ?? 0.5;
  const constellation = snapshot.constellationRatios?.length ? snapshot.constellationRatios : DEFAULT_CONSTELLATION;

  const nodes = loudestNodes(snapshot);
  const fieldRatios = [1.25 + x * 0.45, 1.5 + spread * 0.22, 1.875 - height * 0.18];
  const towardConstellation = clampNum(0.18 + field * 0.22 + motion * 0.1 + flux * 0.16, 0.12, 0.58);
  const overtoneRatios = fieldRatios.map((fieldRatio, index) => {
    const node = nodes[index];
    if (!node) return fieldRatio;
    const named = nodeMode === 'field' ? null : ratioOfLabel(node.label);
    let ratio = fieldRatio;
    if (nodeMode === 'ji') ratio = named ?? fieldRatio;
    else if (named) ratio = lerpNum(fieldRatio, named, 0.72);
    return lerpNum(ratio, constellation[index] ?? fieldRatio, towardConstellation);
  });

  const weights = fieldRatios.map((_, index) => clampNum(nodes[index]?.weight ?? 0, 0, 1.25));
  const total = Math.max(0.001, weights[0] + weights[1] + weights[2]);
  const shares = weights.map((weight) => weight / total);

  const overtoneGains = shares.map((share, index) => {
    const level = 0.018 + share * 0.14;
    const shaped = nodeMode === 'field' ? level * (0.75 + spread * 0.35) : level;
    return clampNum(
      shaped * OVERTONE_LEVELS[index] * (0.38 + amount * 0.95) * (1 + tension * 0.22 + flux * 0.28),
      0.004,
      0.22
    );
  });

  const formantShift = (index: number): number => {
    if (ballMode === 'scanner') return 0.82 + scan * (0.42 + index * 0.05) + brightness * 0.08;
    if (ballMode === 'orbit') return 0.92 + motion * 0.1 + index * 0.015 + (0.5 - Math.abs(x - 0.5)) * 0.06;
    return 0.84 + pull * 0.2 + field * 0.12;
  };
  const formantCenters = overtoneRatios.map((ratio, index) =>
    clampNum(foldIntoRange(baseHz * ratio * FORMANT_HARMONICS[index], 240, 2600) * formantShift(index), 170, 3600)
  );

  const ball = ballSettings();
  const formantGains = shares.map((share, index) =>
    clampNum(
      (0.04 + share * 0.16) * ball.formantLevel * amount * (index === 0 ? 1 : 0.8) * (1 + tension * 0.25 + flux * 0.32),
      0.008,
      0.3
    )
  );

  return {
    baseHz,
    masterGain: clampNum((0.045 + amount * 0.16) * (0.46 + maxEnergy * 0.36 + tension * 0.12 + flux * 0.16), 0.015, 0.34),
    bodyGain: clampNum(
      (0.035 + amount * 0.12) * (0.5 + pull * 0.14 + maxEnergy * 0.2 + tension * 0.16 + flux * 0.12),
      0.015,
      0.26
    ),
    carrierGain: clampNum(0.03 + amount * 0.1 + rawReality * 0.025 + brightness * 0.03, 0.015, 0.18),
    subGain: clampNum(0.04 + (1 - spread) * 0.04 + amount * 0.05 + tension * 0.03, 0.02, 0.22),
    overtoneRatios,
    overtoneGains,
    formantCenters,
    formantGains,
    formantQ: clampNum(ball.formantQ, 1.6, 11),
    lowpassHz: clampNum(ball.lowpassHz, 220, 3600),
    pan: clampNum((x - 0.5) * ball.panWidth + ((snapshot.constellationCentroidX ?? 0.5) - 0.5) * 0.42, -0.98, 0.98),
    shimmer: clampNum(ball.shimmer * amount, 0, 0.2),
  };

  function ballSettings() {
    if (ballMode === 'pressure')
      return {
        formantLevel: 0.42 + pull * 0.7 + field * 0.18,
        formantQ: lerpNum(2.6, 11, pull * 0.68 + field * 0.32),
        panWidth: 0.28,
        shimmer: field * 0.08 + motion * 0.04 + tension * 0.06 + flux * 0.08,
        lowpassHz: lerpNum(260, 1900, field * 0.34 + rawReality * 0.22 + pull * 0.2 + brightness * 0.24),
      };
    const lowpassHz = lerpNum(
      360,
      2800,
      (1 - spread) * 0.22 + maxEnergy * 0.16 + (1 - rawReality) * 0.08 + coherence * 0.22 + brightness * 0.2 + flux * 0.12
    );
    if (ballMode === 'orbit')
      return {
        formantLevel: 0.4 + coherence * 0.42 + motion * 0.12,
        formantQ: lerpNum(2.4, 7.2, motion * 0.55 + coherence * 0.45),
        panWidth: 0.95 + motion * 0.5,
        shimmer: motion * 0.06 + (1 - coherence) * 0.03 + flux * 0.08,
        lowpassHz,
      };
    return {
      formantLevel: 0.38 + scan * 0.5,
      formantQ: lerpNum(2.8, 9, coherence * 0.58 + (1 - spread) * 0.42),
      panWidth: 0.55,
      shimmer: scan * 0.025 + (1 - coherence) * 0.03 + brightness * 0.03 + flux * 0.05,
      lowpassHz,
    };
  }
}
