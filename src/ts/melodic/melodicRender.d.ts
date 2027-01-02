/* The Melodic Loop as sound: prepared as audio, kept, and played as a loop
   (src/forge_and_melodic/04_render_cache_and_stems.js, src/mix/04_melodic_spatial.js). Zero runtime bytes.

   RenderRequest            what shall sound
     ├─ whole mix  `z$` renders it · `__mlRenderCached` keeps the last three as PreparedMix (export, handoff)
     └─ stems      `__mlGetStem` renders one track alone, or all drums as "__drums__"
                   StemPlan.key → AudioBuffer, at most 112 MB; one player for each stem, all on one clock = LoopPlayback

   The key of everything that is kept is the text of its musical inputs. Nothing is ever marked as outdated: a changed note
   simply has another key. Volume, pan, mute and solo of a track belong to the playback and are not in a stem. */

import type { DrumGrid } from '../live/drumMachine';
import type { DrumLaneEqConfig } from '../runtime/drumEqAndBeatLibrary';
import type { LocalFieldState } from '../runtime/localFieldCurves';
import type { SynthNotePreset } from '../live/rootFollowLoop';
import type { LoadedSample } from '../live/particleVoice';
import type { ComposerNote, LoopComposer } from './composer';

/** Id of a track; all drums together are "__drums__". */
export type StemId = string;

/** The drums of a request. Either an edited grid (`customDrumPattern.useCustom`) or a preset with a kit. */
export interface DrumPart {
  customDrumPattern?: DrumGrid | null;
  drumPattern?: any;
  drumKit?: any;
  /** 0…1.5 */
  drumLevel?: number;
  /** Colour of the sound: edge, snap, air, softness, swing, pan, decay. */
  drumStyle?: any;
  drumLaneSettings?: Record<string, any>;
  /** Another kit for a single lane. */
  drumLaneKitOverrides?: Record<string, any>;
  drumSegmentsPerBar?: number;
  drumSegmentMarkers?: number[];
  /** Length of the drum loop; it may differ from that of the melody. */
  drumCycleBars?: number;
}

export interface RenderRequest extends DrumPart {
  composer: LoopComposer;
  bpm: number;
  bars?: number;
  /** Tracks that sound, unless `noteId` is set. */
  trackIds: string[];
  /** Only this note. */
  noteId?: string | null;
  signal?: AbortSignal;
}

/** … that is played (`hh`). */
export interface PlayRequest extends RenderRequest {
  /** Repeats until it is stopped; the only way that uses stems. */
  loop?: boolean;
  /** Unit of the grid at which the loop starts. */
  startStep?: number;
  drumPreviewOnly?: boolean;
  /** The drums are audible although their switch is off. */
  drumMonitorEnabled?: boolean;
  /** The number of the playback; a newer one makes it void (`uP`). */
  onToken?(token: any): void;
  onPhase?(phase: PlaybackPhase): void;
  /** The playback broke off on its own. */
  onPlaybackError?(error: unknown): void;
  /** Position in units; null at the end. */
  onPlayhead?: PlayheadCallback;
  onComposerPlayhead?: PlayheadCallback;
  /** Position 0…1 of the loop; null at the end. */
  onGlobalPlayheadRatio?: PlayheadCallback;
  onEnded?(): void;
}
export type PlayheadCallback = (position: number | null) => void;
export type PlaybackPhase = 'idle' | 'preparing' | 'playing' | 'failed' | string;

export interface RenderOptions {
  /** 44100 if not set. */
  sampleRate?: number;
  /** Silence or release after the end. */
  tailSec?: number;
  /** Only this stretch; without drums. */
  regionSec?: RenderRegion | null;
  excludeDrums?: boolean;
  drumOnly?: boolean;
}
export interface RenderRegion {
  startSec: number;
  endSec: number;
}

/** What identifies a mix. */
export interface MixDescriptor {
  /** Everything but the notes, as text. */
  meta: string;
  /** Note id → the note as text. When only these differ, the stretch around the changed notes is rendered again. */
  noteMap: Map<string, string>;
  notes: ComposerNote[];
  key: string;
}
/** A mix that is kept: one per set of options, at most three, together at most 90 MB. */
export interface PreparedMix {
  descriptor: MixDescriptor;
  buffer: AudioBuffer;
  optionsKey: string;
}

export interface StemPlan {
  request: RenderRequest;
  spec: RenderOptions;
  key: string;
}

/** The loop that is sounding (`b9e()`). There is one at a time. */
export interface LoopPlayback {
  token: number;
  ctx: AudioContext;
  master: GainNode;
  /** Only older playbacks with one finished mix. */
  source?: AudioBufferSourceNode | null;
  renderedBuffer?: AudioBuffer;

  stemBuffers: Map<StemId, AudioBuffer>;
  stemGains: Map<StemId, GainNode>;
  /** Not for the drums. */
  trackPanners: Map<StemId, StereoPannerNode>;
  stemSources: AudioBufferSourceNode[];
  stemSourceById?: Map<StemId, AudioBufferSourceNode>;

  /* The drums can be exchanged while the loop goes on. */
  drumSource?: AudioBufferSourceNode | null;
  /** The request its drums were rendered from. */
  drumRenderRequest: PlayRequest;
  drumDescriptorKey?: string | null;
  drumMonitorExplicit: boolean;
  /** Only the drums sound. A click into the timeline then starts the melody there instead of moving the drums. */
  drumPreviewOnly?: boolean;
  /** Until then the last exchange is still fading. */
  drumSwapUntilSec?: number;

  liveEnabledIds: Set<string>;
  /** Where the volume faders stand now. */
  liveTrackVolumes: Map<string, number>;
  /** Only live Nodal voices: the volumes they already carry in their own level (stems are rendered at 0.8). */
  voicedTrackVolumes?: Map<string, number>;

  /** Cycle of the melody; the drums wrap on their own. */
  melodicDurationSec?: number;
  totalDurationSec: number;
  totalSteps: number;
  stepDurationSec: number;
  /** Clock of the context at which `loopOffsetSec` sounded. */
  startTime: number;
  loopOffsetSec: number;
  playheadCallback?: PlayheadCallback;
  globalPlayheadCallback?: PlayheadCallback;
  /** Set when Nodal voices are played live instead of from stems. */
  nodalTransport?: { stop(): void; halt?(): void; seek(unit: number): boolean };
}

/** Drums that are being rendered for a sounding loop. Only the latest wish counts; an older one resolves to false. */
export interface DrumRefreshJob {
  playing: LoopPlayback;
  request: PlayRequest;
  key: string;
  generation: number;
  promise: Promise<boolean>;
  resolve(applied: boolean): void;
  reject(error: unknown): void;
}

/* --- Instruments --- */

/** An instrument ready to play. Presets without an entry are plain synthesizers. */
export type LoadedInstrument =
  | (LoadedSample & {
      kind: 'sample';
      sampleId: string;
      volumeEnvelope: LocalFieldState | null;
      pitchEnvelope: LocalFieldState | null;
    })
  | { kind: 'synth'; presetId: string; voice: SynthNotePreset; [own: string]: any }
  | { kind: 'nodal'; instrument: any; plan: any; [own: string]: any }
  | { kind: 'live'; noteBuffers: Map<string, { buffer: AudioBuffer; durationSec: number }>; [own: string]: any }
  | { kind: 'entrophon'; instrument: any; noteBuffers: Map<string, { buffer: AudioBuffer; durationSec: number; options: any }>; [own: string]: any };

/** By preset id: "sample:…", "nodal:…", "entrophon:…". */
export type InstrumentBank = Map<string, LoadedInstrument>;

/** Gets every node of a preview, so that stopping can release it. */
export type RegisterNode = (node: AudioNode | { stop?(): void; disconnect(): void }) => void;

/** Bends the frequency of an oscillator along a curve that covers the whole note. */
export interface PitchBend {
  param: AudioParam;
  noteStart: number;
  noteEnd: number;
  oscStart: number;
  oscStop: number;
  baseFrequency: number;
  semitoneCurve: ArrayLike<number>;
  maxFrequency?: number;
}

/** A plain synthesizer that plays the lines of a figure instead of one tone. */
export interface FieldNote {
  ctx: AudioContext;
  destination: AudioNode;
  note: ComposerNote;
  preset: SynthNotePreset;
  baseFrequency: number;
  noteStart: number;
  nominalDur: number;
  fadeOut: number;
  trackVolume: number;
  liveSynthPitchCurve: Float32Array | null;
  registerNode: RegisterNode | null;
}

/* --- Own samples in the drums --- */

/** Sound in place of a drum lane ("sample1" … "sample6"). */
export type { DrumSampleSlot } from '../live/drumMachine';
/** Lane that waits for its equalizer, which runs in an audio context of its own. */
export interface PendingLaneEq {
  lane: string;
  eq: DrumLaneEqConfig;
  channels: Float32Array[];
}

/* --- Seams of a loop --- */

/** Is there a click where the loop starts again? */
export interface SeamTest {
  click: boolean;
  jump?: number;
  motion?: number;
  levelRatio?: number;
}
export interface SeamRepair {
  data: Float32Array;
  test: SeamTest;
  /** `continuation`: blended with what follows the end in the recording. `glide`: nothing follows, the end is bent to the start. */
  repaired: false | 'continuation' | 'glide';
}

/** The finished loop as a file, with its meter (`P9e`). */
export interface RenderedLoop {
  blob: Blob;
  durationSec: number;
  bars: number;
  bpm: number;
  beatsPerBar: number;
  guideSegments: number;
  /** Fractions 0…1 of a bar. */
  guideMarkers: number[];
  carrier: any;
  fileName: string;
  safeName: string;
}
