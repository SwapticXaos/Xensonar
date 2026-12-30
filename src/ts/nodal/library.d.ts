/* Saved instruments (src/nodal/03_library.js), of Nodal and, with other options, of Entrophon. Zero runtime bytes.
   Kept as one JSON text in localStorage, at most 48 entries and 5 MB. */

import type { NodalInstrument } from './instrument';

/** `id` stays for ever, `revision` counts the changes of the sound. Songs refer to both; a new name is not a new revision. */
export interface LibraryEntry<Instrument = NodalInstrument> {
  id: string;
  revision: number;
  instrument: Instrument;
}

/** Text form of a library, also of an export. */
export interface LibraryFile<Instrument = NodalInstrument> {
  schema: string;
  schemaVersion: 1;
  entries: LibraryEntry<Instrument>[];
}

/** The instrument model that checks and compares the entries. */
export interface LibraryModel<Instrument = NodalInstrument> {
  normalize(input: unknown): Instrument;
  serialize(instrument: Instrument): string;
}

export interface LibraryOptions {
  key?: string;
  schema?: string;
  /** Event of the window after every change. */
  event?: string;
  idPrefix?: string;
  /** In error messages. */
  label?: string;
}

/** With `id`: a change of that entry, which must still have `expectedRevision`. */
export interface LibrarySave {
  id?: string;
  expectedRevision?: number | null;
  /** Save it once more although the same sound is there already. */
  asVariant?: boolean;
}
