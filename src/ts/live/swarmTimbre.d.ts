/* Schwarmdeuter: listens to how the particles move and colours the sound with it. Analysis `LZ` and effect `NZ`/`OZ` in
   src/runtime/instrument/02_observation_and_sample_storage.js, materials and measures in 01_voice_gradients_and_effects.js.
   Zero runtime bytes.

   SwarmParticle[] → SwarmReading.raw (measured) → SwarmReading.descriptors (interpreted) → filters, drive and delays

   Values are 0…1 unless noted. */

/** A particle as the analysis sees it. */
export interface SwarmParticle {
  id?: string;
  x: number;
  y: number;
  /* px/s */
  vx: number;
  vy: number;
  /** Weight; without it `life` counts. */
  energy?: number;
  life?: number;
  /** Without it 220 Hz times `ratio`. */
  freq?: number;
  ratio?: number;
  hue?: number;
  justSpawned?: boolean;
  collisionImpulse?: number;
}

export interface SwarmFrame {
  /** Seconds */
  time: number;
  dt?: number;
  particles?: SwarmParticle[];
  bounds?: { width: number; height: number };
}

export interface SwarmMeasures {
  activeCount: number;
  spawnRate: number;
  collisionRate: number;
  /** px/s */
  meanSpeed: number;
  speedVariance: number;
  directionCoherence: number;
  /* px */
  centerOfMassX: number;
  centerOfMassY: number;
  centerDrift: number;
  normalizedDispersion: number;
  localDensityPeak: number;
  clusterCount: number;
  pitchEntropy: number;
  /** How close the pitches are to just intervals. */
  intervalCohesion: number;
  topologyStability: number;
  /** −1…1 */
  energySlope: number;
  orbitality: number;
  /** How much it resembles a moment 0.7–8 s ago. */
  recurrenceHint: number;
  /** Mean pitch of the particles. */
  spectralCentroidHz: number;
}

export interface SwarmDescriptors {
  cohesion: number;
  turbulence: number;
  /** Order in the pitches. */
  crystallization: number;
  pressure: number;
  /** Sudden change. */
  fracture: number;
  /** Circling around the centre. */
  orbitality: number;
  recurrence: number;
}

export interface SwarmReading {
  time: number;
  dt: number;
  raw: SwarmMeasures;
  descriptors: SwarmDescriptors;
}

export type SwarmMaterialId = 'glass' | 'metal' | 'resin' | 'fungus' | 'dust' | 'plasma';

/** How a material sounds: factors on the filters, the drive and the delays. */
export interface SwarmMaterial {
  resonanceQ: number;
  resonanceSpread: number;
  shimmerDrive: number;
  brightness: number;
  feedback: number;
  stereoSpread: number;
  undercurrent: number;
}

export interface SwarmSettings {
  amount: number;
  /** 0 = follows the measured values closely, 1 = exaggerates the interpretation. */
  interpretiveBias: number;
  sensitivity: number;
  memorySeconds: number;
  material: SwarmMaterialId;
  /** How dense the swarm is taken to be: 0 = half the measured density, 0.5 = as measured, 1 = double. A dense swarm holds together,
      crystallises and presses: more resonance, drive and undercurrent. */
  densityBias: number;
  weave: number;
  /** Pitch order by twelve semitones, or without a grid. */
  pitchEntropyMode: 'chromatic12' | 'microtonal';
  bypass: boolean;
}

/** The effect, as the Live Room holds it. */
export interface Schwarmdeuter {
  input: GainNode;
  setParams(change: Partial<SwarmSettings>): void;
  connect(target: AudioNode): unknown;
  /** Listens once and retunes. */
  update(frame: SwarmFrame): SwarmReading;
  dispose(): void;
}
