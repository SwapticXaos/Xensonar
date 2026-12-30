/* Nodal instruments under the fingers: Wave Starter, keyboard and particles (src/nodal/12_surface_runtime.js). Zero runtime bytes.

     select(lane, id)       the sound of a lane     → LaneSlot.ready   (compiled, pinned, connected)
     prepareHold(lane, id)  the sound of held keys, → HoldReady        if it is another one
     note(lane, id, …)      plays it, or null: not ready, late, or no voice left. A note never waits.

   All lanes share one player (player.d.ts) per AudioContext. Between the notes the surface prepares the pitches that can come
   next: the grid (WaveGridPitches, ParticleGridPitches), and what moves with the cursor (WarmFamily).
   An instrument is named 'nodal:<library id>@<revision>'; a new revision is another instrument. */

import type { HoldClock } from '../live/holdGesture';
import type { LiveAgent, LiveParams, LiveWave } from '../live/liveState';
import type { LibraryEntry } from './library';
import type { NodalInstrument } from './instrument';
import type { NodalHoldPcmHandle } from './holdPcmTrial';
import type { NodalLive, NodalPlayer, NoteHandle, NoteRequest, VoiceTicket } from './player';

export type SurfaceLane = 'wave' | 'keyboard' | 'particle';

/** Main output and effects of a lane. */
export interface LaneRoute {
  main: AudioNode;
  aux: AudioNode[];
}

/** The parameters of the grid; compared as they are, because every change makes a new list. */
export type GridParams = Pick<
  LiveParams,
  'gridOn' | 'lockCursorToGrid' | 'gridBase' | 'gridTuning' | 'manualGridMutedSteps' | 'manualGridStepOffsets'
>;

export interface GridLine {
  freq: number;
  /** Switched off by hand, or by the pattern. */
  manualMuted?: boolean;
  modeMuted?: boolean;
}

/** What the Live Room gives the surface (`configure` in src/app/forge/01_room_shell.js). All pitches in Hz. */
export interface SurfaceConfig {
  getContext(): AudioContext | null;
  ensureReady(): Promise<unknown>;
  getOutput(context: AudioContext): AudioNode;
  /** Route of a lane nobody has published yet. */
  prepareRoute?(lane: string, context: AudioContext): LaneRoute;
  /** One voice of the app. The keyboard counts as 'wave'. */
  acquire(lane: 'wave' | 'particle', cost: number, context: AudioContext): VoiceTicket | null;
  onError?(error: Error): void;

  /** The same object as long as no octave changes. */
  readSourceOctaves?(): { particle: number; wave: number; keyboard: number };
  readWaveGridParams?(): GridParams;
  readWaveGridLines?(): GridLine[];
  /** Pitches the cursor snaps to. */
  readWaveGridFrequencies?(): number[];
  readKeyboardGridFrequencies?(): number[];
  /** Base pitch of the topmost line; changes with the size of the field. */
  readWaveGridTopFrequency?(): number;
  /** Base pitch at the cursor. */
  readWaveBaseFrequency?(): number;
  readParticleGridAgents?(): LiveAgent[];
  gridFrequencyToWaveBase?(hz: number): number;
  /** Pitch that really sounds. `octaveHeld`: false, true, or the factor of the interval that is held. */
  resolveWaveFrequency?(base: number, isSector: boolean, octaveHeld: boolean | number, lane?: string): number;
  resolveParticleFrequency?(root: number, ratio: number): number;
}

/** An instrument that can sound at once. */
export interface ReadyInstrument {
  id: string;
  instrument: NodalInstrument;
  context: AudioContext;
  /** Pinned there; a player of another context cannot play it. */
  player: NodalPlayer;
}

/** … as the sound of a lane. */
export interface SelectedInstrument extends ReadyInstrument {
  /** The same for two instruments that sound the same: then they share the prepared pitches. */
  programKey: unknown;
}

/** Sound of a lane. While a new one is being prepared, `ready` is still the old one. */
export interface LaneSlot {
  id: string | null | undefined;
  /** Counts up with every choice; the result of an older one is thrown away. */
  stamp: number;
  phase: 'idle' | 'preparing' | 'ready' | 'error';
  error: string | null;
  ready: SelectedInstrument | null;
  context: AudioContext | null;
  /** The choice in progress, and what it was made for. */
  pending: Promise<SelectedInstrument | null> | null;
  pendingInstrument?: NodalInstrument | null;
  pendingContext?: AudioContext | null;
  /** Moving pitches prepared last. */
  family?: WarmFamily | ParticleFamily | null;
  /** Grid pitches prepared last. */
  gridPrepared?: GridSubmission | null;
}

/** Sound of the held keys of a lane. Ready when `player` is set; until then `promise` is. */
export interface HoldReady {
  id: string;
  instrument: NodalInstrument;
  context: AudioContext;
  stamp: number;
  player: NodalPlayer | null;
  pinned: boolean;
  promise: Promise<HoldReady | null> | null;
  /** performance.now() when the preparation failed; missing while it runs and once it is ready. */
  failedAtMs?: number;
}

/** The player of the current AudioContext. */
export interface PlayerOwner {
  context: AudioContext;
  player: NodalPlayer | null;
  promise: Promise<NodalPlayer | null> | null;
}

/** A published route and the player that is connected to it. */
export interface PublishedRoute extends LaneRoute {
  lane: string;
  context: AudioContext;
  player?: NodalPlayer | null;
}

/* --- Pitches prepared ahead --- */

/** Pitches around the cursor. */
export interface WarmFamily {
  ready: ReadyInstrument;
  /** Base pitch they were computed from. */
  root: number;
  /** Seconds of the AudioContext; at most every 40 ms. */
  at: number;
}

/** … of the particles. Only the lane 'particle' has one. */
export interface ParticleFamily extends WarmFamily {
  /** Of the particles, in their order. */
  ratios: number[];
  /** Their pitches, in the same order. */
  resolved: number[];
  /** The same pitches, the ones that will probably be struck first in front. */
  frequencies: number[];
  /* Waves that were on their way then: a new one changes the order. */
  newestRipple?: LiveWave;
  newestSector?: LiveWave;
}

/** One grid pitch and what it becomes with sector, held interval and the octave of the lane. */
export interface GridProjection {
  base: number;
  variants: number[];
}

/** Every pitch the grid can produce on Wave Starter and keyboard. The first four fields, and the last four, are the state of
    the room it was computed for. */
export interface WaveGridPitches {
  lines: GridLine[];
  snap: number[] | null;
  keyboard: number[] | null;
  top: number | undefined;
  /** By pitch of the line. */
  projections: Map<number, GridProjection>;
  frequencies: number[];
  roots: number[];
  total: number;
  base?: GridParams['gridBase'];
  tuning?: GridParams['gridTuning'];
  mutes?: GridParams['manualGridMutedSteps'];
  offsets?: GridParams['manualGridStepOffsets'];
}

/** Every pitch the particles can produce on that grid. */
export interface ParticleGridPitches {
  grid: WaveGridPitches;
  ratios: number[];
  /** Place in `ratios`. */
  ratioIndex: Map<number, number>;
  /** By base pitch: one pitch per ratio. */
  projections: Map<number, Float64Array>;
  frequencies: number[];
}

/** What was last handed to the player for one instrument. */
export interface GridSubmission {
  wave: WaveGridPitches | null;
  particle: ParticleGridPitches | null;
  /** All pitches, and how many of them fit (2048). */
  total: number;
  requested: number;
}

/** State of the field, for guessing which particle is struck next. */
export interface FieldPrediction {
  state: { ripples?: LiveWave[]; sectorPulses?: LiveWave[] };
  /** The same clock as `lastHit` of a particle. */
  frameNowMs?: number;
  params?: { agentEnabled?: boolean[] };
}

/* --- Notes --- */

/** What the voice starters ask for. */
export interface SurfaceNote
  extends Pick<
    NoteRequest,
    | 'frequency'
    | 'gain'
    | 'held'
    | 'durationSec'
    | 'volumeCurve'
    | 'pitchCurve'
    | 'agentIndex'
    | 'traceId'
    | 'forceLiveDSP'
    | 'nodalTimbreEnabled'
    | 'nodalTimbreX'
    | 'nodalHoldKeyId'
    | 'nodalHoldIntervalMs'
    | 'nodalHoldGestureEpochMs'
    | 'nodalHoldClock'
  > {
  /** Missing = as soon as possible. */
  startSec?: number;
  /** ms of `performance.now()` when the key went down. Too long ago (24 ms, first stroke 250 ms) = dropped. */
  requestedAtMs?: number;
  /** ms at which this step of a held key is due; the first step has the time of the key press. */
  nodalHoldStartAtMs?: number;
  /** A step of a held key that is played as a note of its own, because the steps differ in volume or timing. */
  nodalExpressiveHoldOneShot?: boolean;
  /** Pan of another lane: 'resident'. */
  placementLane?: string;
  output?: AudioNode;
  auxTargets?: readonly (AudioNode | null | undefined)[];
}

export interface SurfacePreview extends Pick<NoteRequest, 'frequency' | 'gain' | 'durationSec' | 'agentIndex'> {
  placementLane?: string;
  /** false = the user has moved on: do not sound. */
  isCurrent?(): boolean;
}

/** Handle of a sounding note: of the player, or of the PCM trial. */
export type SurfaceVoice = NoteHandle | NodalHoldPcmHandle;

/** The last clock note of a held key: `syncHoldClock` repeats it when only the rhythm changes. */
export interface HoldClockControl {
  id: string;
  options: SurfaceNote;
  /** Of instrument, key press and rhythm. */
  signature: string;
}

/** One note as the opt-in trace remembers it. */
export interface NoteTraceEvent {
  timestampMs: number;
  lane: string;
  playType: 'thunder-clock' | 'hold-direct' | 'single-note';
  requestedId: string;
  selectedId: string | null;
  selectedReadyId: string | null;
  preparedId: string | null;
  programKey: string | null;
  identity: { name: string; semanticKey: string; error?: undefined; [detail: string]: any } | { error: string; semanticKey?: undefined } | null;
  path: string;
  voiceId: string | null;
  backend: string | null;
  holdClock: boolean;
  pcmReader: boolean;
  frequency: number | null;
  durationSec: number | null;
  intervalMs: number | null;
  reason: string | null;
}

export interface SelectionStatus {
  /** Chosen, and what sounds until that is ready. */
  desired: string | null | undefined;
  active: string | null;
  phase: LaneSlot['phase'];
  error: string | null;
  contextReady: boolean;
}

export interface SurfaceParts {
  library: { list(): LibraryEntry[] };
  live: Pick<NodalLive, 'createPlayer'>;
  model: { normalize(input: unknown): NodalInstrument; semanticKey(instrument: NodalInstrument): string };
}
