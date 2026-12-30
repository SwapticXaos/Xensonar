/* The Nodal Sound Designer (src/rooms/nodal.js) and what is handed to it while it is closed (src/nodal/07_sound_designer.js).
   Zero runtime bytes. */

import type { NodalInstrument, NodalNode } from './instrument';
import type { LibraryEntry } from './library';

/** Note of the Melodic Loop whose instrument is edited; the changed one is put in its place. */
export interface MelodicEditTarget {
  noteId: string;
  trackId: string;
  /** Preset the note had then; if it has another one by now, nothing is replaced. */
  sourcePreset: string;
}

/** Work in progress. Kept while the page is open and in localStorage ('xensonar.nodal.sounddesigner.v1'). */
export interface DesignerDraft {
  instrument: NodalInstrument;
  selectedId: NodalNode['id'];
  /** Curve that is shown: 'volume' or 'pitch'. */
  tab: string;
}

/** Taken by the designer once, when it opens. */
export interface PendingDesign {
  instrument: NodalInstrument | null;
  target: MelodicEditTarget | null;
  libraryEntry: LibraryEntry | null;
}
