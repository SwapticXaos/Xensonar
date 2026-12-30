/* The end of the sound path in the Live Room and what is recorded from it
   (src/runtime/instrument/02_observation_and_sample_storage.js). Zero runtime bytes.

   role buses (masterGraph.d.ts) → glue → clipper → limiter → output trim → loudspeaker
                                                                   └→ recording with drums
   all roles but the drums → clipper → limiter → recording without drums

   The nodes are created on first use and belong to one AudioContext; all refs are null before. */

import type { Ref } from '../runtime/react';
import type {
  HoldPhaser, ListeningFrame, ListeningMemory, ListeningProbe, MasterBuses, MemoryEcho, MyzelFxNodes, MyzelSource, PsychedelicSpiral, TransientDriveNodes
} from './masterGraph';
import type { Schwarmdeuter } from './swarmTimbre';

/** A recording destination that also says which node feeds it: the lossless recorder reads the PCM there. */
export type RecordingDestination = MediaStreamAudioDestinationNode & { __xenPcmTap?: AudioNode };

export interface MasterBusRefs extends MasterMeterRefs {
  /** Input of the role "main". */
  finalMixBusRef: Ref<GainNode | null>;
  /** Input of the role "rhythm". */
  drumMixBusRef: Ref<GainNode | null>;
  /** Behind all four roles. */
  masterMixBusRef: Ref<GainNode | null>;
  liveMasteringRef: Ref<MasterBuses | null>;
  finalClipperRef: Ref<WaveShaperNode | null>;
  finalLimiterRef: Ref<DynamicsCompressorNode | null>;
  /** The only node that may reach the loudspeaker. */
  finalOutputTrimRef: Ref<GainNode | null>;

  noDrumRecordClipperRef: Ref<WaveShaperNode | null>;
  noDrumRecordLimiterRef: Ref<DynamicsCompressorNode | null>;
  noDrumRecordOutputRef: Ref<GainNode | null>;
  recordingDestinationWithDrumsRef: Ref<RecordingDestination | null>;
  recordingDestinationWithoutDrumsRef: Ref<RecordingDestination | null>;
  /** Sound from outside the instrument; goes into the recordings only. */
  externalGameRecordingBusRef: Ref<GainNode | null>;
  /** Destinations it is connected to already. */
  externalGameRecordingBusConnectionTargetsRef: Ref<Set<AudioNode>>;
}

/** The analysers. */
export interface MasterMeterRefs {
  finalMixAnalyserRef: Ref<AnalyserNode | null>;

  /* Meters for diagnosis; created only while somebody looks. */
  preFxTapAnalyserRef: Ref<AnalyserNode | null>;
  postFxTapAnalyserRef: Ref<AnalyserNode | null>;
  monitorTapAnalyserRef: Ref<AnalyserNode | null>;
  audioTapScratchRef: Ref<Record<MasterTap, Uint8Array<ArrayBuffer> | null>>;
}

/** Where the level is measured: before clipper and limiter, behind them, at the output. */
export type MasterTap = 'pre_fx' | 'post_fx' | 'monitor';

/** What the Live Room can send to an effect. */
export type EffectSource = 'drone' | 'particles' | 'waves' | 'myzel';

/** One input lane per source; null until the effect is needed for the first time. */
export type EffectSends<Source extends string = EffectSource> = Record<Source, GainNode | null>;

/* --- Connections of nodes, for diagnosis --- */

/** Names a connection. */
export interface EdgeLabel {
  label: string;
  subsystem?: string;
  output?: number;
  input?: number;
}

export interface GraphEdge {
  /** "source->target:o…:i…" */
  key: string;
  label: string;
  subsystem: string;
  sourceId: number;
  targetId: number;
  /** null = default */
  output: number | null;
  input: number | null;
  /** performance.now() */
  connectedAtPerfNowMs: number;
  lastPerfNowMs: number;
  /** How often it was made again. */
  repeatAttempts: number;
}

/** Counters of all edges with one label. */
export interface EdgeCounters {
  attempts: number;
  connected: number;
  failed: number;
  repeatAttempts: number;
  knownActive: number;
  released: number;
  lastPerfNowMs: number;
}

/* --- The guard in front of the loudspeaker: one audible owner, others only while they are silent --- */

export type EdgeKind = 'owner' | 'silent' | 'unauthorized';

export interface GuardedEdge {
  label: string;
  kind: EdgeKind;
}

export interface GuardEvent extends GuardedEdge {
  /** performance.now() */
  t: number;
  action: 'blocked' | 'connect' | 'disconnect';
}

/** Level at one of the meters. */
export interface TapReading {
  status: 'unavailable' | 'observed_browser_tap' | 'meter_error';
  rms: number | null;
  peak: number | null;
  /** The value was measured by the display just before. */
  reusedTapAgeMs?: number;
  error?: string;
}

/** Last value the display measured. */
export interface SharedTapReading {
  node: AudioNode;
  context: BaseAudioContext;
  /** performance.now() */
  atMs: number;
  rms: number;
  peak: number;
}

/** One tone of the inaudible warm-up. */
export interface WarmupTone {
  freq: number;
  offsetSec: number;
  cutoffHz: number;
}

/** What Collective Memory remembers. Belongs to the timer that listens; the shell does not hand it to the builder of the
    effects (src/app/forge/01_room_shell.js), although `releaseCollectiveMemoryFx` asks for it. */
export interface CollectiveMemoryRefs {
  collectiveMemoryFramesRef: Ref<ListeningFrame[]>;
  /** Seconds */
  collectiveMemoryWindowRef: Ref<number>;
  collectiveMemorySummaryRef: Ref<ListeningMemory | null>;
}

/** The optional effects and the lanes whose level is set while they run. An effect is null while it is off. */
export interface RunningEffectRefs {
  finalMixProbeRef: Ref<ListeningProbe | null>;
  collectiveFxRef: Ref<Record<EffectSource, MemoryEcho | null>>;
  psychedelicSpiralRef: Ref<PsychedelicSpiral | null>;
  psychedelicSpiralSendsRef: Ref<EffectSends>;
  transientDriveFxRef: Ref<TransientDriveNodes | null>;
  transientDriveSendsRef: Ref<EffectSends>;
  enterHoldPsyFxRef: Ref<HoldPhaser | null>;
  enterHoldPsyFxSendsRef: Ref<EffectSends<'waves' | 'bass'>>;
  schwarmdeuterRef: Ref<Schwarmdeuter | null>;
  schwarmdeuterSendsRef: Ref<EffectSends>;
  myzelPostFxRouterRef: Ref<MyzelFxNodes | null>;
}

/** What is needed to build them as well. */
export interface LiveEffectRefs extends RunningEffectRefs {
  liveMasterBusRuntimeRefs: MasterBusRefs;
  collectiveMemorySendsRef: Ref<EffectSends>;
  myzelPostFxSendsRef: Ref<EffectSends<MyzelSource>>;
  /** Which sources that run all the time are connected already. */
  myzelPostFxConnectionsRef: Ref<{ drone: boolean; myzel: boolean }>;
}
