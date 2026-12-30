/* The Root Follow Loop while it runs (src/audio/03b_rfl_pattern_and_sample_playback.js, rfl/03_nodal_direct.js).

     every tick:  RootFollowWindow → PlannedNote[] → SynthNotePlan or sample → node in RootFollowRefs → RootFollowWindowResult

   Zero runtime bytes. */

import type { NodalInstrument } from '../nodal/instrument';
import type { NodalPlayer, NoteHandle } from '../nodal/player';
import type { RflSynthNote, RflSynthTrack, RootFollowEntryConfig } from '../runtime/rflBankAndMaterialSelection';
import type { GranularPresetName } from '../runtime/granularBridgeMath';
import type { MaterialEntry } from './materialLibrary';

/** Bus of one run. */
export type RootFollowBus = GainNode & {
  /** Silent until the first window is planned. */
  __f49BoundaryPending?: boolean;
  __f49VolumeTarget?: number;
  __f49DCGuard?: BiquadFilterNode;
};

/** Anything that is stopped with the loop. */
export interface StoppableNode {
  stop?(): void;
  disconnect(): void;
  [own: string]: any;
}

/** What a run of the loop owns. */
export interface RootFollowRefs {
  cacheRef: { current: Map<string, AudioBuffer> };
  /** null = not running. */
  gainRef: { current: RootFollowBus | null };
  /** Counts every start and stop; an older run gives up when it changed. */
  tokenRef: { current: number };
  timerRef: { current: number | null };
  activeNodesRef: { current: Set<StoppableNode> };
  activeSynthVoicesRef: { current: Map<string, PitchedVoice> };
  /** Moves sounding notes at once to another root. */
  reconnectRef?: { current: ((hz: number, origin?: string) => any) | null };
  [own: string]: any;
}

/** Settings a running loop reads again on every tick. */
export interface RootFollowLive {
  volumeRef: { current: number };
  getCurrentRootHzRef: { current: () => number };
  granulationModeRef: { current: GranularPresetName };
  granularSettingsRef: { current: any };
}

export interface RootFollowWindow {
  ctx: AudioContext;
  entry: MaterialEntry;
  entryConfig: RootFollowEntryConfig;
  /** null or 0 counts as 108. */
  quantizeBpm: number | null;
  rootFollowLoopTimeMode?: string;
  refs: RootFollowRefs;
  dynamicRefs: RootFollowLive;
  /** Audio time of the loop's beginning. */
  transportAnchor: number;
  nextSliceStart: number;
  /** Root the loop is written in. */
  sessionAnchorHz: number | null;
  audioPressureBias?: number;
}

export interface MaterialWindow extends Omit<RootFollowWindow, 'entryConfig'> {
  materialSmoothedRootHz: number | null;
  /** Audible part of the impulse raster; null = the loop runs through. */
  impulseRasterWindow: any;
}

export interface RootFollowWindowResult {
  nextSliceStart: number;
  sessionAnchorHz: number | null;
  /** Until the next tick. */
  delayMs: number;
  /** Only materials: the root glides. */
  materialSmoothedRootHz?: number | null;
}

/** How dense the notes of a SpectralForge supernote are. */
export interface NoteTraffic {
  kind: string;
  /** Place among the notes that begin together, and their number. */
  onsetIndex: number;
  onsetCount: number;
  activeEventCount: number;
  layerId: string;
}

/** Note of the pattern at its place on the audio clock. */
export interface PlannedNote {
  note: RflSynthNote;
  track: RflSynthTrack;
  noteStart: number;
  noteDuration: number;
  presetId: string | null;
  renderSourceKind: string;
  /** Part of the note inside this window; only samples are cut. */
  renderStart: number;
  renderEnd: number;
  noteBaseHz: number;
  /** After following the root. */
  targetFrequency: number;
  trafficProfile: NoteTraffic | null;
}

export interface SynthNotePreset {
  oscillators: {
    type: OscillatorType;
    gain: number;
    freqMul?: number;
    /** Cents */
    detune?: number;
    startOffsetSec?: number;
    durationMul?: number;
  }[];
  filterType?: BiquadFilterType;
  filterFrequency?: number;
  filterQ?: number;
  octaveBias?: number;
  /** Part of the note length. */
  attackScale?: number;
  releaseScale?: number;
  transientGain?: number;
  panSpread?: number;
  [own: string]: any;
}

/** Sounding oscillator note whose pitch follows the root. */
export interface PitchedVoice {
  id: string;
  noteStart: number;
  noteEnd: number;
  endTime: number;
  /** Frequency at ratio 1. */
  baseTargetValue: number;
  frequencyTargets: AudioParam[];
  localPitchCurve?: any;
  lastAppliedRatio: number | null;
}

/** Nodal player of one pan position. */
export interface NodalPanPlayer {
  /** null until `ready`. */
  player: NodalPlayer | null;
  pan: StereoPannerNode;
  failed: boolean;
  ready: Promise<NodalPlayer | null>;
  /** Instruments whose preparation has begun. */
  preparing?: Set<NodalInstrument>;
}

/** One per running Root Follow Loop. */
export interface NodalNoteSession {
  ctx: BaseAudioContext;
  bus: AudioNode;
  /** By pan position in percent. */
  players: Map<number, NodalPanPlayer>;
  disposed: boolean;
  voices?: { voice: NoteHandle; base: number; ratio: number; end: number }[];
}
