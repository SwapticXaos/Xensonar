/* Structures of the material library: the loops, samples and takes the Live Room can play
   (src/audio/01b_material_library_and_rfl_bank.js, `bs()`), and the saved beats (`tS()`). Zero runtime bytes. */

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
  sourceProvenance?: any;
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
