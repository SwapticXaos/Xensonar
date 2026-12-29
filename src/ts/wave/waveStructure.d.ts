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

/** One cell of the target plan: which step of the source it takes and how. */
export interface PlanCell {
  a: number;
  b: number;
  guideStart: number;
  guideEnd: number;
  mode: string;
  level: number;
  /** Source step; -1 = rest. */
  index: number;
  repeats: number;
  reverse: boolean;
  [detail: string]: any;
}

/** Level of one band in a stretch of audio; `cut` and `eq` are the correction. */
export interface BandMeasure {
  level: number;
  flat: number;
  mid: number;
  cut?: number;
  eq?: number;
}
