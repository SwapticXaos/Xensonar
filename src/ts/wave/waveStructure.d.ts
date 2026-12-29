/* Structures of the Wave Editor's rhythm and structure tools (src/post-oct/015c-xen-wave-structure-w01.js,
   015c-xen-wave-repair-w01.js). Zero runtime bytes. */

/** One step of the detected rhythm, in samples a…b. The fields after `rest` are added by the note grouping. */
export interface RhythmStep {
  a: number;
  b: number;
  level: number;
  note: number;
  bright: number;
  attack?: any;
  rest?: boolean;
  index?: number;
  stop?: number;
  onset?: number;
  newNote?: boolean;
  noteRank?: number;
  brightRank?: number;
  [measurement: string]: any;
}

/** A step after the note grouping: every measurement is there. */
export interface GroupedStep extends RhythmStep {
  index: number;
  stop: number;
  onset: number;
  noteRank: number;
  brightRank: number;
}

/** Level of one band in a stretch of audio; `cut` and `eq` are the correction. */
export interface BandMeasure {
  level: number;
  flat: number;
  mid: number;
  cut?: number;
  eq?: number;
}

/** The same band after the correction is worked out. */
export interface CorrectedBand extends BandMeasure {
  cut: number;
  eq: number;
}
