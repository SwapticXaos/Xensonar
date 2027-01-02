/* The "Scale Archive" tab of the Grid Workbench (src/scalearchive, chunk "scale-archive"). Zero runtime bytes. */

/** One scale as it is kept: pitches as written in its Scala file ("3/2", "701.955"), the last one is the period. */
export interface ArchiveRow {
  name: string;
  description: string;
  pitches: string;
}

/** A scale in the list. */
export interface ArchiveScale extends ArchiveRow {
  key: string;
  source: 'starter' | 'archive';
  /** Tones per period. */
  tones: number;
  periodCents: number;
  period: 'octave' | 'tritave' | 'other';
  /** Every pitch is a ratio. */
  just: boolean;
  /** Why it cannot be a grid; empty = it can. */
  problem: string;
  /** As in its file; null = not usable as a repeating grid. */
  written: ArchiveRow | null;
  /** All tones moved into one octave (or its period); null = they already are. */
  folded: ArchiveRow | null;
  /** The file is a list of pitches rather than a repeating scale, so the folded form comes first. */
  foldFirst: boolean;
  /** Name and description, lower case without accents. */
  search: string;
}

/** The archive as stored: one record, one line per scale (name, description, pitches; tab between them). */
export interface StoredArchive {
  format: 1;
  title: string;
  savedAt: number;
  text: string;
}

export interface ScaleFilter {
  text: string;
  source: '' | 'starter' | 'archive';
  period: '' | 'octave' | 'tritave' | 'other';
  just: boolean;
  from: string;
  to: string;
  sort: 'name' | 'tones';
}

export interface ScaleArchivePanelProps {
  /** Ids in the Tuning Library change → the "In library" marks are read again. */
  onImported(tuningId: string): void;
  onUse(tuningId: string): void;
  onClose(): void;
  /** The workbench of the Live Room: "Use now" opens all tones of the scale there. */
  live: boolean;
}

export interface ScaleArchiveChunk {
  Panel(props: ScaleArchivePanelProps): any;
}
