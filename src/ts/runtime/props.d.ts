/* The names that mean the same thing in every part of the app. Zero runtime bytes.

   A component or helper gets its state as one object of properties. Which of these shared states it takes is said by
   `Props<'nexusRefs' | 'nParamsUI'>`; whatever else it takes belongs to it alone and stays free. */

import type { Ref, SetState } from './react';
import type { RecorderState } from './recorderState';
import type { VoiceAdmissionController } from './voiceAdmission';
import type { SynthLabState } from './carrierBodyProfiles';
import type { GranularSettings } from './granularBridgeMath';
import type { HarmonicXploreSelection } from './harmonicXploreLens';
import type { SpectralStampGrid } from './spectralArchiveCodec';
import type { ForgeViewportState, ForgeWaveformMix } from '../forge/forgeStateReducers';
import type { DrumGrid } from '../live/drumMachine';
import type { LiveGraphRef, LiveParams } from '../live/liveState';
import type { LoopComposer, MutateLoopComposer } from '../melodic/composer';
import type { CarrierIntegralSelection, ForgeWorkspaceActions, MaterialExport, SourceAsset, SpectralGrid } from '../forge/forgeWorkspace';
import type { NodalInstrument } from '../nodal/instrument';

/** A part of a whole, 0…1. */
export interface PartRange {
  startRatio: number;
  endRatio: number;
}

/** Loudness drawn onto a stretch of the source: one gain per column. */
export interface DrawnGainProfile {
  gains: Float32Array;
  rangeStartSec: number;
  rangeDurationSec: number;
}

/** Time and pitch drawn onto a stretch of the source: one value per column. */
export interface DrawnWarpProfile {
  timeOffsetsSec: Float32Array;
  pitchSemitones: Float32Array;
  rangeStartSec: number;
  rangeDurationSec: number;
}

export interface SharedState {
  /* Everywhere */
  audioCtx: AudioContext;
  /** The line of text that tells the player what happened. */
  setStatus: SetState<any>;
  /** Decides which voices may sound and takes back the ones that end. */
  transientRuntime: VoiceAdmissionController;
  setRecordingState: SetState<RecorderState>;

  /* Live Room */
  /** What the player has set: the copy the audio code reads. */
  nexusParamsRef: Ref<LiveParams>;
  /** The same values as React draws them. */
  nParamsUI: LiveParams;
  /** The only way to change them. */
  updateNParams: (patch: Partial<LiveParams>) => void;
  /** What is sounding. */
  nexusRefs: LiveGraphRef;

  /* Melodic Loop */
  loopComposer: LoopComposer;
  mutateLoopComposer: MutateLoopComposer;
  onMutateLoopComposer: MutateLoopComposer;
  /** The drum pattern on screen: the player's own, else the chosen preset. */
  visibleDrumComputer: DrumGrid;
  drumComputer: DrumGrid;
  setDrumComputer: SetState<DrumGrid>;
  /** The part of the drum pattern on screen. */
  safeDrumViewport: PartRange;
  setDrumViewport: SetState<PartRange>;

  /* Spectral Forge */
  materialExport: MaterialExport;
  updateMaterialExport: ForgeWorkspaceActions['updateMaterialExport'];
  spectralData: SpectralGrid;
  sourceAsset: SourceAsset | null;
  /** The recording before any part of it was taken into the grid. */
  rawSourceAsset: SourceAsset | null;
  viewPort: ForgeViewportState;
  /** null = the machine brings its own. */
  synthLab: SynthLabState | null;
  waveformMix: ForgeWaveformMix;
  harmonicXplore: HarmonicXploreSelection;
  carrierIntegralSelection: CarrierIntegralSelection;
  carrierIntegralSynthLab: SynthLabState;
  rootFollowGranularSettings: GranularSettings;
  stampData: SpectralStampGrid | null;
  destructiveAudioProfile: DrawnGainProfile | null;
  warpAudioProfile: DrawnWarpProfile | null;
  setWorkflowBusy: SetState<boolean>;
  setWorkflowProgress: SetState<number>;
  setStatusMessage: SetState<string>;

  /* Nodal */
  nodalInstrument: NodalInstrument;
}

export type Props<Shared extends keyof SharedState> = Pick<SharedState, Shared> & { [own: string]: any };
