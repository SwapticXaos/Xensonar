/* How a session sounds (src/sessions/v2-session-store.js, `__xenSongPerformance…`). Zero runtime bytes.

   SongPerformance
     entries            level, pitch, equalizer and bass voice of every sound in the session
     sources            the instruments: wave starter, keyboard, particles, bass, drone
     materialPlacement  which material tracks are running
     mixer              the lanes that exist only once: bass, root follow, drums

   Saved within the session, or alone as an undo step. */

import type { LiveKeyboardParams, LiveParticleParams, LiveWaveParams, LiveDroneParams, LiveParams } from './liveState';
import type { BassTimbre, BassTuning } from './bassSound';
import type { EqDefinition } from './equalizer';
import type { HoldEqAssignment } from './holdControl';
import type { StageState } from './djStage';
import type { BassClipRecordLike } from '../runtime/melodicWorkspaceArchive';

/** Instruments with an equalizer of their own. */
export type InstrumentRole = 'particle' | 'wave' | 'keyboard';

export interface SongPerformance {
  /** 1 = without `materialPlacement` and `mixer`. */
  version: 1 | 2;
  entries: SongEntry[];
  sources: SongSources | null;
  /** Equalizers dragged onto the keyboard and the wave starter. */
  holdEQ?: { klaviatur?: HoldEqAssignment; wellenstart?: HoldEqAssignment };
  instrumentEQ?: Partial<Record<InstrumentRole, EqDefinition>>;
  materialPlacement?: MaterialPlacement;
  mixer?: SongMixer;
  /** DJ stage: crossfader, buses, stored mixes. */
  desk?: Partial<StageState>;
}

/** Version 2: how everything is saved today. */
export interface FullSongPerformance extends SongPerformance {
  version: 2;
  materialPlacement: MaterialPlacement;
  mixer: SongMixer;
}

/** One sound of the session; `kind` and `id` are those of its `SessionItem`. */
export interface SongEntry {
  kind: 'material' | 'bass' | 'drum' | 'rootFollow' | string;
  id: string;
  /** Only for material; the other kinds have one lane in `mixer`. */
  mix: MaterialMix | null;
  eq: EqDefinition | null;
  /** Only for bass; missing = the voice of the clip in the library. */
  timbre?: BassTimbre;
}

export interface MaterialMix {
  volume: number;
  pan: number;
  /** In cents. */
  pitch: number;
  /** Nudge in beats; below 0 = earlier. */
  att: number;
  nudgeMode: 'vinyl' | 'granular';
  nudgeFeel: 'hard' | 'soft';
}

export interface MaterialPlacement {
  /** The track with the full controls; null = no material is running. */
  primaryId: string | null;
  /** Tracks layered on top. */
  secondaryIds: string[];
  primaryMuted: boolean;
  enabled: boolean;
  /** Oldest first: the next track replaces the first one. */
  activationOrder?: string[];
}

export interface LaneMix {
  volume: number;
  pan: number;
  /** In cents. */
  pitch: number;
  /** Nudge in beats, −2…2; below 0 = earlier. */
  att: number;
}

export interface SongMixer {
  bass: LaneMix;
  rootFollow: LaneMix;
  drum: { volume: number; pan: number };
}

/** The mixer as the room hands it over. */
export interface SongMix {
  materialPlacement: MaterialPlacement;
  /** Level and pan of the primary track; the room keeps them apart from the other tracks. */
  primaryMix: { volume: number; pan: number };
  mixer: SongMixer;
}

/* --- Instruments --- */

/** Settings of one instrument with the length its sample may sound. */
type SourceOf<Params> = Partial<Params> & { samplePlaybackLengthSec?: number };

/** A missing instrument stays as it is when the session is opened. */
export interface SongSources {
  particle?: SourceOf<LiveParticleParams>;
  waveStarter?: SourceOf<LiveWaveParams> & { preset?: string | null; enabled?: boolean; volume?: number };
  keyboard?: SourceOf<LiveKeyboardParams>;
  octaves?: Record<string, number> | null;
  /** Lane, or "particle:3" for a single particle. */
  pan?: Record<string, number> | null;
  entrophon?: { version: 1; configs: Record<'wave' | 'particle' | 'spectral', any> };
  /** Own instruments travel with the song, so it sounds the same in another library. */
  definitions?: {
    version: 1;
    nodal: Record<string, Xen.NodalInstrument>;
    entrophon: Record<string, any>;
    /** Holomorph, Aetherloom, Psy Lab, Classic. An app from before this field ignores it and plays its library. */
    synths?: import('./songSounds').SongSounds;
  };
  /** null = the bass was removed on purpose. */
  bass?: SongBass | null;
  drone?: { version: 1; params: Partial<LiveDroneParams>; volume?: number | null };
  samplePlaybackProfiles?: Record<'particle' | 'waveStarter' | 'keyboard', SamplePlaybackProfile>;
}

/** The instruments of the factory. */
export type StarterSources = Required<Pick<SongSources, 'particle' | 'waveStarter' | 'keyboard' | 'octaves' | 'pan'>>;

export interface SongBass {
  version: 1;
  /** 'clip' plays `clipId`, 'preset' the pattern `preset`. */
  mode: 'clip' | 'preset';
  clipId: string;
  preset: string;
  timbre: BassTimbre;
  /** Copy of the clip, for a library that does not have it. */
  clip?: BassClipRecordLike | null;
  tuning?: BassTuning | null;
  /** The grid of the room the tuning refers to. */
  tuningContext?: Partial<
    Pick<LiveParams, 'gridTuning' | 'gridBase' | 'gridMode' | 'manualGridMutedSteps' | 'manualGridStepOffsets'>
  > | null;
  /** 'auto' follows the drone. */
  root?: { mode: 'auto' | 'fixed'; hz: number } | null;
}

export interface SamplePlaybackProfile {
  /** 'legacy' = as before there were profiles. */
  pitchMode: 'granular' | 'vb-tape' | 'legacy';
  speedPitchAnchor: number;
  /** null = the whole sample. */
  maxAudibleSec: number | null;
  /** 0…100 */
  tailEdgeHardness: number;
}
