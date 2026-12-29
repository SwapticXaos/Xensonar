/* The two central states of the Live Room. Zero runtime bytes.

   LiveParams  what the player has set: plain values, saved with the session.
               `nexusParamsRef.current` is the live copy the audio code reads, `nParamsUI` the copy React draws,
               `updateNParams(patch)` the only way to change them (src/rhythm/04_workspace_and_transport.js, `$2e`).
   LiveGraph   what is sounding: audio nodes, moving particles, waves on the field. Never saved.
               `nexusRefs.current` (src/rhythm/04c_drum_scheduler_and_transport.js, `rEe`). A node is null until its
               voice is built and again after it was taken down. */

import type { FrequencyHz } from '../core/units';
import type { Ref } from '../runtime/react';
import type { BassRecipe } from './bassSound';
import type { DroneWorkbenchState } from './droneWorkbench';
import type { GranularSettings } from '../runtime/granularBridgeMath';

/** Overtone ratio ("3/2") → level 0…1. */
export type OvertoneMix = Record<string, number>;
/** 'on' multiplier per drum lane; undefined = the lane uses the kit of the pattern. */
export type DrumLaneKits = Record<string, string | undefined>;

export interface LiveDroneParams {
  droneEnabled: boolean;
  dronePreset: string;
  droneFixedHz: FrequencyHz | number;
  droneSnapToGrid: boolean;
  droneTimbre: number;
  droneVibrato: number;
  droneFlanger: number;
  droneRefucktorEcho: number;
  droneRefucktorFeedback: number;
  droneRhythm: string;
  droneRhythmCustomSteps: number[];
  droneWobbleDepth: number;
  droneWobbleShape: string;
  droneWobbleRate: string;
  droneDubDrive: number;
  droneCursorFollow: boolean;
  droneCursorAmount: number;
  droneStepWobbleShapes: number[];
  droneOvertoneWaveform: string;
  droneJIOvertones: OvertoneMix;
  droneJIOvertonesByPreset: Record<string, OvertoneMix>;
  droneDriveOn: boolean;
  droneDriveAmount: number;
  droneDriveTone: number;
  droneDriveMix: number;
  droneDriveOutput: number;
}

/** Pitch grid, tempo and the raster that events are pulled to. */
export interface LiveGridParams {
  gridOn: boolean;
  gridBase: FrequencyHz | number;
  gridTuning: string;
  gridMode: string;
  /** Keep one setting per tuning in `gridStates`. */
  rememberGrid: boolean;
  gridStates: Record<string, any>;
  manualGridMutedSteps: number[];
  /** One offset per step of the tuning, −50…50 (tenths of a cent × 100). */
  manualGridStepOffsets: number[];
  lockCursorToGrid: boolean;
  cursorSpeed: number;
  quantizeOn: boolean;
  quantizeBpm: number;
  showGrid?: boolean;
  cursorSnap?: boolean;
  quantizeEvents?: boolean;
  /** Snap to every line of the grid, muted ones too; without it only the open tones of the scale catch the cursor. */
  /** What a right-click on the playfield does; missing = 'root'. */
  rightClickAction?: 'root' | 'echo' | 'interval';
  /** Quick tiles per lane: switched to empty, or to the bus. */
  xenQuickTileStateV1?: Record<string, { empty: boolean; busOn: boolean }>;
  cursorSnapAll?: boolean;
  /** What a right click on the field snaps to; undefined = like the left button. */
  rightClickGridRootMode?: string;
}

export interface LiveParticleParams {
  particleSystem: string;
  churchMode: string;
  particlePreset: string;
  particleSampleProfileMode: string;
  particleGradientX: string;
  particleGradientY: string;
  particleVolume: number;
  particleMute: boolean;
  /** One entry per particle of the system. */
  agentEnabled: boolean[];
  agentVolumes: number[];
}

/** The wave starter: a press on the field sends a wave, a hold repeats it as a pattern. */
export interface LiveWaveParams {
  waveRadius: number;
  waveDecay: string;
  waveTimbreGradientEnabled: boolean;
  waveTimbreGradientX: string;
  waveVolumeGradientEnabled: boolean;
  waveVolumeGradientX: string;
  waveOvertonesEnabled: boolean;
  waveOvertoneWaveform: string;
  waveOvertoneMode: string;
  waveOvertoneArpRate: number;
  waveOvertoneArpPattern: string;
  waveOvertoneArpSteps: number;
  waveOvertoneGlobalLevel: number;
  waveOvertones: OvertoneMix;
  thunderModeEnabled: boolean;
  thunderQuantizeGestureAttack: boolean;
  /** Missing = 'exact'. */
  thunderTiming?: 'exact' | 'loose';
  /** Missing = as `thunderModeEnabled`. */
  thunderKeyboardEnabled?: boolean;
  waveStarterHoldSegments: number;
  waveStarterHoldCustomSegments: number;
  waveStarterHoldReferenceBars: number;
  waveStarterHoldPatternSteps: number[];
  waveStarterHoldPitchCents?: number[];
  waveStarterHoldSlotVolumes: number[];
  waveStarterHoldMicrotiming: number[];
  waveStarterHoldSoundPreset: string;
}

export interface LiveKeyboardParams {
  resonanceHotkeyMode: string;
  /** Level of the computer keyboard; missing = 0.3. */
  keyboardMixVolume?: number;
  keyboardHoldEnabled?: boolean;
  /** Named hold patterns with their order; null = the single pattern below. */
  keyboardHoldPlan?: any;
  keyboardHoldSegments: number;
  keyboardHoldCustomSegments: number;
  keyboardHoldReferenceBars: number;
  keyboardHoldPatternSteps: number[];
  keyboardHoldPitchCents: number[];
  keyboardHoldSlotVolumes: number[];
  keyboardHoldMicrotiming: number[];
  keyboardHoldSoundPreset: string;
}

export interface LiveDrumParams {
  drumActive: boolean;
  /** 'preset' plays `drumPattern`, 'exported' the saved beat `drumConfigId`. */
  drumConfigMode: 'preset' | 'exported' | string;
  drumPattern: string;
  drumConfigId: string;
  drumKit: string;
  drumLaneKits: DrumLaneKits;
  drumVolume: number;
  drumEdge: number;
  /** Older saves: settings per lane when the pattern has none. */
  drumLaneSettings?: any;
  drumSoftness: number;
  drumAir: number;
  drumSnap: number;
  grooveSwing: number;
  drumPan: number;
  drumDecay: number;
  drumGlue: number;
  drumDrive: number;
  drumBoom: number;
  drumDistance: number;
  drumPhaser: number;
  drumPhaserRate: number;
  drumPhaserDepth: number;
  drumEcho: number;
  /** Bit mask: which lanes go into the echo. */
  drumEchoLanes: number;
  drumEchoMode: number;
  drumEchoNum: number;
  drumEchoDen: number;
  drumEchoMarker: number;
  drumEchoFeel: number;
  drumEchoWarp: number;
  drumEchoMs: number;
  drumEchoPolyL: number;
  drumEchoPolyR: number;
  drumEchoCross: number;
  drumEchoFeedback: number;
  drumEchoTone: number;
  drumEchoSpread: number;
}

export interface LiveBassParams {
  bassActive: boolean;
  /** 'preset' plays `bassPattern`, 'clip' the saved clip `bassClipId`. */
  bassPatternMode: 'preset' | 'clip' | string;
  bassPattern: string;
  bassClipId: string;
  bassVolume: number;
  bassTone: number;
  bassGrit: number;
  /** 'auto' follows the drone, 'fixed' uses `bassRootHz`. */
  bassRootMode: 'auto' | 'fixed' | string;
  bassRootHz: FrequencyHz | number;
  bassVoice: string;
  /** Only with bassVoice 'custom'. */
  bassVoiceRecipe: BassRecipe | null;
  bassVoiceUserId: string;
  bassVoiceUserName: string;
  bassResonance: number;
  bassEnvelope: number;
  bassDecay: number;
  bassSub: number;
  /** How the built-in PsyBass lines read their semitones: as they are, or as the nearest pitch of the grid. */
  psyBassPitchMode: 'classic-semitone' | 'follow-grid' | string;
}

/** The two loop players: material (own tempo) and root follow (granular, bends with the drone). */
export interface LiveLoopParams {
  materialLoopActive: boolean;
  materialLoopSyncToBeat: boolean;
  materialLoopId: string;
  materialLoopVolume: number;
  materialLoopTimeMode: string;
  rootFollowLoopActive: boolean;
  rootFollowLoopId: string;
  rootFollowLoopVolume: number;
  rootFollowLoopTimeMode: string;
  rootFollowLoopGranulationMode: string;
  rootFollowGranularSettings: GranularSettings;
  rootFollowImpulsRasterMuted: boolean;
  rootFollowImpulsRasterEvery: number;
  rootFollowImpulsRasterCycleDiv: number;
  rootFollowImpulsRasterClockMode: string;
  rootFollowImpulsRasterPattern: any[];
}

export interface LiveParams
  extends LiveDroneParams,
    LiveGridParams,
    LiveParticleParams,
    LiveWaveParams,
    LiveKeyboardParams,
    LiveDrumParams,
    LiveBassParams,
    LiveLoopParams {
  echoOn: boolean;
  echoTempo: number;
  echoDecay: number;
  /** Counts up with every change of `particlePreset`; lives on the ref, not in the saved state. */
  __xenParticleSourceRevision?: number;
}

/** One particle of the field; the index is also its place in `agentEnabled` / `agentVolumes`. */
export interface LiveAgent {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ratio: number;
  label: string;
  phase: number;
  /** Milliseconds of the drawing clock (`frameNowMs`); Infinity = switched off. */
  lastHit: number;
  /** Seconds of the audio clock. */
  lastHitAudioTimeSec: number | undefined;
  lastHitGain: number;
  lastHitX: number;
  lastHitY: number;
  history: { x: number; y: number }[];
  /** Where it was one frame ago. */
  previousX?: number;
  previousY?: number;
  /* The same as planned: set when the sound is scheduled, before the particle lights up. */
  lastAudioIntentHit?: number;
  lastAudioIntentAudioTimeSec?: number;
  lastAudioIntentGain?: number;
  lastAudioIntentX?: number;
  lastAudioIntentY?: number;
}

/** A wave that runs over the field and strikes particles. */
export interface LiveWave {
  x: number;
  y: number;
  radius: number;
  life: number;
  maxRadius: number;
  decay: string;
  direction: any;
  /** Indices of the particles this wave has struck. */
  hitAgents: number[];
  launchedAtMs: number;
  /** Position follows the clock, not the frames. */
  timeLocked: boolean;
  /** Radius one step ago: what lies between the two has been struck. */
  prevRadius?: number;
  displayRadius: number;
  displayPrevRadius: number;
}

export interface LiveImpactRipple {
  x: number;
  y: number;
  radius: number;
  life: number;
  hue: any;
}

/** Drive stage behind the drone. */
export interface DroneDriveNodes {
  /** Wet share the drive is heading for; at 0 the unused branch is unhooked after a while. */
  driveWetTarget?: number;
  driveIn: GainNode;
  driveOut: GainNode;
  driveDry: GainNode;
  driveWet: GainNode;
  driveTightHP: BiquadFilterNode;
  drivePreGain: GainNode;
  driveShaper: WaveShaperNode;
  driveDCBlock: BiquadFilterNode;
  driveTone: BiquadFilterNode;
  drivePresence: BiquadFilterNode;
  driveOutputGain: GainNode;
  curveAmount: number;
  curveAsymmetry: number;
  driveParked: boolean;
  driveParkTimer: any;
}

/** Cursor of the resonance field, in field pixels. */
export interface LiveCursor {
  cursorX: number;
  cursorY: number;
  wobble: number;
  wobblePhase: number;
}

/** Voice of the drone with its flanger and the manual overtones. */
export interface LiveDroneNodes {
  osc: OscillatorNode | null;
  oscB: OscillatorNode | null;
  filter: BiquadFilterNode | null;
  gain: GainNode | null;
  gainB: GainNode | null;
  lfo: OscillatorNode | null;
  lfoGain: GainNode | null;
  delayNode: DelayNode | null;
  delayFeedback: GainNode | null;
  droneGroupBus: GainNode | null;
  droneRhythmGain: GainNode | null;
  droneVolumeBus: GainNode | null;
  droneDriveRefs: DroneDriveNodes | null;
  flangerDelay: DelayNode | null;
  flangerFeedback: GainNode | null;
  flangerLfo: OscillatorNode | null;
  flangerLfoGain: GainNode | null;
  flangerWet: GainNode | null;
  myceliumFormantFilter: BiquadFilterNode | null;
  myceliumFormantGain: GainNode | null;
  overtoneMaster: GainNode | null;
  manualJiMaster: GainNode | null;
  manualJiOscs: Record<string, OscillatorNode>;
  manualJiGains: Record<string, GainNode>;
  jiOscs: Record<string, OscillatorNode>;
  jiGains: Record<string, GainNode>;
}

/** Voice of the mycelium ball. */
export interface LiveMyzelNodes {
  myzelCarrierOsc: OscillatorNode | null;
  myzelSubOsc: OscillatorNode | null;
  myzelCarrierGain: GainNode | null;
  myzelSubGain: GainNode | null;
  myzelBodyGain: GainNode | null;
  myzelMasterGain: GainNode | null;
  myzelPan: StereoPannerNode | null;
  myzelDriveGain: GainNode | null;
  myzelDriveShaper: WaveShaperNode | null;
  myzelColorPostGain: GainNode | null;
  myzelAirSend: GainNode | null;
  myzelAirWetGain: GainNode | null;
  myzelAirDelay: DelayNode | null;
  myzelAirFeedback: GainNode | null;
  myzelAirHighpass: BiquadFilterNode | null;
  myzelLowpass: BiquadFilterNode | null;
  myzelFormantFilters: BiquadFilterNode[];
  myzelFormantGains: GainNode[];
  myzelOvertoneOscs: OscillatorNode[];
  myzelOvertoneGains: GainNode[];
  myzelConstellationFilter: BiquadFilterNode | null;
  myzelConstellationOscs: OscillatorNode[];
  myzelConstellationGains: GainNode[];
}

/** Resonating body of the installation (Room III): exciter → drive → modes → master. */
export interface LiveBodyNodes {
  room3BodyNoiseSource: AudioBufferSourceNode | null;
  room3BodyNoiseGain: GainNode | null;
  room3BodyPulseOsc: OscillatorNode | null;
  room3BodyPulseGain: GainNode | null;
  room3BodyExciterGain: GainNode | null;
  room3BodyPreDriveGain: GainNode | null;
  room3BodyPreDriveShaper: WaveShaperNode | null;
  room3BodyToneBus: GainNode | null;
  room3BodyHighpass: BiquadFilterNode | null;
  room3BodyLowpass: BiquadFilterNode | null;
  room3BodyPostDriveShaper: WaveShaperNode | null;
  room3BodyMaster: GainNode | null;
  room3BodyModeFilters: BiquadFilterNode[];
  room3BodyModeGains: GainNode[];
}

/** Stereo panner that keeps the loudness of both sides (src/mix/01_pan.js). `pan` answers like an AudioParam. */
export interface BalancePanner {
  context: BaseAudioContext;
  input: GainNode;
  output: ChannelMergerNode;
  pan: any;
  gainL: GainNode;
  gainR: GainNode;
  connect(...args: any[]): any;
  disconnect(...args: any[]): void;
  /** Undoes the binding to a material lane. */
  __xenMaterialPanOff?: (() => void) | null;
}
/** Browsers without the pieces above get a plain StereoPannerNode: no `input` and `output` of its own. */
export type PannerStage = BalancePanner | (StereoPannerNode & {
      input?: undefined;
      output?: undefined;
      __xenMaterialPanOff?: (() => void) | null;
    });

export interface LiveGraph extends LiveCursor, LiveDroneNodes, LiveMyzelNodes, LiveBodyNodes, DroneWorkbenchState {
  agents: LiveAgent[];
  ripples: LiveWave[];
  sectorPulses: LiveWave[];
  directedPulses: any[];
  impactRipples: LiveImpactRipple[];
  /** Next sixteenth the drum scheduler has to place; null = not running. */
  nextAbsoluteStep: number | null;
  noiseBuffer: AudioBuffer | null;
  _semanticDevice: any;
  _topologicalResonator: any;
  /** Switches and caches that later voices attach (`__xenRefucktor…`, `__xenEcho…`, power state). */
  [attached: `__${string}`]: any;
}

/** The ref that carries the graph also carries what belongs to the audio context as a whole. */
export type LiveGraphRef = Ref<LiveGraph> & {
  /** Power is being switched on; everyone who needs sound waits for the same promise. */
  __f447PowerPromise?: Promise<any> | null;
  __f35640HoldState?: any;
  __f35640RhythmStepSeconds?: number;
};
