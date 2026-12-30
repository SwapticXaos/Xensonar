/* Sound of the myzel in Art Installation, from the field to the ear. Zero runtime bytes.

     FieldNode[]  → SpatialFrame   (which organs are near the ball, how dense the field is)
                  → Constellation  (the layout as a whole: web of links, timbre, register)
                  → MyzelControls  (one message to the worklet) → MyzelOrgan (its state there)

   Files: src/audio/07_myzel_g_geometry.js, 08_myzel_g_live.js, 09_myzel_g_dsp.js. */

/** Node of the field as the sound sees it. */
export interface FieldNode {
  id: string | number;
  muted?: boolean;
  /** Added by the user: sounds as a pitch, not as an organ. */
  isCustomResident?: boolean;
  frequency: number;
  x: number;
  y: number;
  energy?: number;
  config?: { auraRadius?: number; modules?: { type: string; intensity?: number }[] };
}

/** Moment of the field that is sent to the sound (`request.snapshot`). */
export interface FieldSnapshot {
  myzelAudioNodes?: FieldNode[];
  myzelAudioWidth?: number;
  myzelAudioHeight?: number;
  /** Ball, 0…1. */
  cursorNormalizedX?: number;
  cursorNormalizedY?: number;
  myceliumBallSpeed?: number;
  nearestNodeId?: string | null;
  nearestNodeLabel?: string | null;
  nearestNodeFreq?: number;
  ballToNearestNodeNormDist?: number;
  myzelNearestIsCustomResident?: boolean;
  myzelNearestModuleTypes?: string[];
  myzelNearestAuraStrength?: number;
  myzelLocalBrightness?: number;
  myzelLocalBody?: number;
  myzelLocalRoughness?: number;
  myzelRelationTension?: number;
  constellationTension?: number;
  [own: string]: any;
}

export interface MyzelRequest {
  enabled: boolean;
  mode: string;
  audible?: boolean;
  couplingEnabled?: boolean;
  rootHz: number;
  snapshot?: FieldSnapshot;
  mix?: {
    rootLevel?: number;
    ballLevel?: number;
    nodeLevel?: number;
    ballToneLevel?: number;
    webLevel?: number;
    decay?: number;
    [own: string]: any;
  };
}

/** Node in relation to the ball. */
export interface NearNode {
  id: string;
  type: string;
  custom: boolean;
  frequency: number;
  x: number;
  y: number;
  radius: number;
  amount: number;
  energy: number;
  /** Closeness to the ball, 0…1. */
  weight: number;
}

/** Organ that competes for the ball. */
export interface OrganCandidate {
  id: string;
  type: string;
  frequency: number;
  weight: number;
  amount: number;
  x: number;
  y: number;
  /** Seconds it keeps sounding. */
  memory: number;
  coupling: number;
}

/** The field around the ball. All values without a unit are 0…1. */
export interface SpatialFrame {
  density: number;
  spread: number;
  hollow: number;
  bloom: number;
  openness: number;
  retention: number;
  /** The two nearest organs. */
  organs: OrganCandidate[];
  tone: { id: string; frequency: number; weight: number } | null;
  neighbour: { id: string; frequency: number; weight: number } | null;
  nodeCount: number;
}

/** Point of the constellation; X and Y have the short side of the field as unit. */
export interface CosmosPoint {
  id: string;
  f: number;
  u: number;
  v: number;
  X: number;
  Y: number;
  type: string;
  custom: boolean;
  radius: number;
  /** Position in the picture. */
  px: number;
  py: number;
  sx: number;
  sy: number;
}

export interface CosmosEdge {
  a: number;
  b: number;
  /** Distance. */
  d: number;
  /** How simple the interval is, 0…1. */
  affinity: number;
}

/** Link of the web: an impulse takes `delay` seconds and arrives with this gain. */
export interface CosmosLink extends CosmosEdge {
  delay: number;
  gainAB: number;
  gainBA: number;
}

export interface CosmosNode {
  id: string;
  f: number;
  X: number;
  Y: number;
  radius: number;
  pan: number;
  tau: number;
  detune: number;
  octave: number;
  px: number;
  py: number;
  /** 0 deep, 1 formant, 2 distorting, 3 delay, 4 comb. */
  typeCode: number;
}

/** Sound world of one layout. Recomputed only when the layout changes. */
export interface Constellation {
  /** Layout as text; equal key = same constellation. */
  key: string;
  version: number;
  params: Record<
    'web' | 'travel' | 'attack' | 'decay' | 'metal' | 'hollow' | 'bright' | 'detune' | 'span' | 'sympathy' | 'glow',
    number
  >;
  nodes: CosmosNode[];
  links: CosmosLink[];
  /** Intervals a resonator rings with, by node. */
  partners: Map<string, number[]>;
  components: number;
  triangles: number[][];
  visual: any;
  /** In words, for the display. */
  summary: string;
  /** For the worklet. */
  payload: CosmosPayload;
}

export interface CosmosPayload {
  /** −1 = no web. */
  version: number;
  ids: string[];
  /** Five numbers per link: from, to, delay, gain there, gain back. */
  links?: number[];
  [value: string]: any;
}

/** Organ in the audible route; the last three follow each other. */
export interface OrganContact extends Omit<OrganCandidate, 'id'> {
  id?: string;
  key: string;
  /** Last touch, audio time. */
  touched: number;
  power: number;
}

export interface MyzelStage {
  id: string;
  key?: string;
  type: string;
  frequency: number;
  strength: number;
  x: number;
  y: number;
  memory: number;
  coupling: number;
  partnerA?: number;
  partnerB?: number;
}

/** Message to the worklet. */
export interface MyzelControls {
  active: number;
  stages: MyzelStage[];
  rootLevel: number;
  ballLevel: number;
  nodeLevel: number;
  ballToneLevel: number;
  /** 0 = no tone. */
  ballToneHz: number;
  ballToneGate: number;
  webLevel: number;
  /** Start from silence. */
  reset?: boolean;
  /** Sent once per layout. */
  web?: CosmosPayload;
  [value: string]: any;
}

/** Oscillator that plays while the worklet is missing. */
export interface FallbackVoice {
  type: OscillatorType;
  ratio: number;
  /** null while parked. */
  oscillator: OscillatorNode | null;
  amp: GainNode | null;
}

/** The engine on the page: gate, worklet, and simple oscillators as a replacement. */
export interface MyzelEngine {
  ctx: BaseAudioContext;
  output: GainNode;
  /** Gate of the Art Installation: low-pass and level. */
  gateLp: BiquadFilterNode;
  gateGain: GainNode;
  fallFilter: BiquadFilterNode;
  fallbackGain: GainNode;
  voices: FallbackVoice[];
  nodes: AudioNode[];
  sources: AudioScheduledSourceNode[];
  disposed: boolean;
  active: boolean;
  history: OrganContact[];
  /** Organ that has to stay near for a moment before it is taken. */
  candidate: string | null;
  candidateSince: number;
  previousContact?: number;
  gestureEnergy?: number;
  ballToneState?: any;
  lastUpdate: number;
  lastMessage: number;
  lastControls: MyzelControls | null;
  worklet: AudioWorkletNode | null;
  workletFailed: boolean;
  ready?: Promise<any>;
  error: string | null;
  /** Constellation the worklet knows, and which worklet. */
  webVersion?: number;
  webPort?: AudioWorkletNode | null;
  fallbackRunning: boolean;
  fallbackParkTimer: any;
  fallbackWake: (() => void) | null;
  /** Kept current while parked, for a sudden return. */
  fallbackPitches: number[];
  fallbackLevels: number[];
  clearFallbackPark(): void;
  parkFallback(): void;
  restoreFallback(): void;
  dispose(fadeSec?: number): void;
}

/** One channel of an organ in the worklet. */
export interface OrganChannel {
  ring: Float32Array;
  filter: Float64Array;
  low: number;
  env: number;
  held: number;
  hold: number;
  subphase: number;
  dcX: number;
  dcY: number;
  aa1: number;
  aa2: number;
  previous: number;
}

/** An organ in the worklet; keeps its state while the ball is elsewhere. */
export interface MyzelOrgan {
  id: string;
  type: string;
  hz: number;
  targetHz: number;
  power: number;
  goal: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  memory: number;
  coupling: number;
  partnerA: number;
  partnerB: number;
  cursor: number;
  lastFrame: number;
  channels: OrganChannel[];
  /** Filter coefficients and the values they were made for. */
  coeff: Float64Array;
  preparedType?: string | null;
  preparedHz?: number;
  preparedY?: number;
  preparedCoupling?: number;
  preparedA?: number;
  preparedB?: number;
  preparedVowel?: number;
}
