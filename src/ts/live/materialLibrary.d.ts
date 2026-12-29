/* Structures of the material library: the loops, samples and takes the Live Room can play
   (src/audio/01b_material_library_and_rfl_bank.js, `bs()`), and the saved beats (`tS()`). Zero runtime bytes. */

import type { CarrierIntegralField } from '../forge/carrierField';
import type { OriginLink } from './editRoute';

/** One stored sound. `blob` is the original file; decoded PCM never lives here. */
export interface MaterialEntry {
  id: string;
  name: string;
  role?: string;
  category?: string;
  kind?: string;
  blob: Blob;
  bpm?: number;
  bars?: number;
  beatsPerBar?: number;
  durationSec?: number;
  loopStartSec?: number;
  loopEndSec?: number;
  fileName?: string;
  sourceProvenance?: any;
  /** Figure of continuous lines the sound was made from. */
  carrierIntegralField?: CarrierIntegralField | null;
  /** Set when the sound came out of a carrier project of the Forge: the import report as JSON. */
  audioPaintImportDetailJson?: string | null;
  /** Only read, by the Edit route; the app itself never writes it. */
  originProjectRef?: OriginLink | null;
  /** Set on takes recorded with Loop-Rec. */
  sessionTake?: boolean;
  loopRecIntent?: { state: string; ownerKey?: string; [detail: string]: any };
  [detail: string]: any;
}

/** What the store publishes to its listeners. */
export interface LibrarySnapshot<Entry> {
  status: 'idle' | 'pending' | 'ready' | 'failed' | string;
  entries: Entry[];
  [detail: string]: any;
}

export type MaterialLibrary = LibrarySnapshot<MaterialEntry>;

/** A saved drum pattern. */
export interface BeatEntry {
  id: string;
  name: string;
  [detail: string]: any;
}

/** What the renderer of a sound says about it (`Yd`). Tempo either as `bpm` or in sixteenths. */
export interface MaterialRender {
  stableId?: string | null;
  name: string;
  role: string;
  bpm?: number;
  tempo16?: number;
  bars?: number;
  beatsPerBar?: number;
  durationSec?: number;
  loopStartSec?: number;
  loopEndSec?: number;
  intendedLoopDurationSec?: number;
  guideSegments?: number;
  guideMarkers?: number[];
  rootHz?: number | null;
  sourceVersion?: string;
  renderMode?: string;
  [detail: string]: any;
}

/** A sound on its way into the library or into a file: the audio, its timing and where it comes from. */
export interface MaterialPackage {
  schemaVersion: any;
  id: string;
  name: string;
  role: string;
  audio: {
    kind: string;
    blob: Blob;
    mimeType: string;
    durationSec?: number;
    channels?: number;
    sampleRate?: number;
  };
  /** Rendered duration, loop range and intended length are independent of each other. */
  timing: {
    bpm: number;
    bars: number;
    beatsPerBar?: number;
    loopStartSec: number;
    loopEndSec: number;
    intendedLoopDurationSec: number;
  };
  guide?: { segmentsPerBar?: number; markers16?: number[] };
  pitch?: { rootHz: number | null };
  renderInfo?: {
    sourceDevice?: string;
    sourceVersion?: string;
    renderMode?: string;
    workspaceOrigin?: string;
    [detail: string]: any;
  };
  provenance?: { createdAt: string };
}
