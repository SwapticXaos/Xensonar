/* The loop composer of the Melodic Loop (src/app/forge/02*.js, src/rooms/*canonical*). Zero runtime bytes.

   LoopComposer
     ├─ pitchLines / pitchSteps   the rows of the grid; same order, same length
     ├─ tracks                    ComposerTrack[]; one instrument each
     └─ notes                     ComposerNote[]; every note names its track (`trackId`) and its row (`lineId`)
   Time runs in units: `segmentCount` units make one bar, so a length in units is independent of tempo and meter.
   `cR()` makes an empty composer, `$n()` a clean deep copy; both return this shape. */

import type { PitchLineLike, PitchStepLike, SamplePlaybackSettings, TimeGuideMarker } from '../runtime/melodicLoopDomain';
import type { PatternPresetId } from '../runtime/melodicWorkspaceArchive';

export type ComposerPitchLine = PitchLineLike;
export type ComposerPitchStep = PitchStepLike;

export interface ComposerNote {
  id: string;
  trackId: string;
  /** Row of the grid; `channelIndex` is the older form of the same information. */
  lineId?: string;
  stepId?: string;
  channelIndex?: number;
  octaveOffset?: number;
  startUnit: number;
  durationUnits: number;
  /** Older saves counted sixteenths. */
  startStep?: number;
  lengthSteps?: number;
  fadeInUnits?: number;
  fadeOutUnits?: number;
  velocity: number;
  noteClass?: string;
  /** Plays this note with another instrument than its track. */
  instrumentPresetOverride?: string | null;
  instrumentFields?: any;
  /** What the note plays when it is not the instrument: a frozen or cut sample, a carrier. */
  renderSourceKind?: string | null;
  sampleId?: string | null;
  sampleOffsetSec?: number | null;
  samplePlaybackDurationSec?: number | null;
  samplePlaybackRate?: number | null;
  loopStartSec?: number | null;
  loopEndSec?: number | null;
  edgeFadeInMs?: number;
  edgeFadeOutMs?: number;
  /** Loudness and pitch drawn over the length of this note. */
  localField?: any;
  pitchPolicy?: string;
  anchorHz?: number | null;
  pendingPitchAnchor?: any;
  carrierTransfer?: any;
  carrierIntegralField?: any;
  carrierIntegralTimbre?: any;
  carrierGeometryVersion?: number;
  carrierRelativeSemitones?: number;
  muted?: boolean;
  [detail: string]: any;
}

export interface ComposerTrack {
  id: string;
  label: string;
  color: string;
  volume: number;
  pan: number;
  instrumentRole: string;
  instrumentPreset: string;
  /** null = notes that were placed by hand or sent from elsewhere. */
  patternPresetId: PatternPresetId | null;
  enabled: boolean;
  muted?: boolean;
  [detail: string]: any;
}

export interface LoopComposer {
  pitchLines: ComposerPitchLine[];
  pitchSteps: ComposerPitchStep[];
  timeGuideMarkers: TimeGuideMarker[];
  tracks: ComposerTrack[];
  notes: ComposerNote[];
  /** Tracks that sound. */
  activeTrackIds: string[];
  selectedTrackId: string;
  selectedNoteId: string | null;
  compositionPresetId: string;
  tuning: string;
  /** What repeats: the octave or the tritave. */
  repetitionModel: string;
  baseHz: number;
  beatsPerBar: number;
  stepsPerBar: number;
  segmentCount: number;
  bars: number;
  zoom: number;
  scrollX: number;
  zoomY: number;
  scrollY: number;
  samplePlaybackSettings?: SamplePlaybackSettings;
  /** Sounds that belong to the project, by id. */
  customInstruments?: any;
  nodalInstruments?: any;
  entrophonInstruments?: any;
}

/** `mutateLoopComposer((draft) => { … })`: changes a copy, then publishes it as one undo step. */
export type MutateLoopComposer = (change: (draft: LoopComposer) => any, ...options: any[]) => any;
