/* Counting the music inside the purple loop mask (`__xenMeterAnalysis`, src/rooms/00_meter_analysis.js). Zero runtime bytes.

   samples → OnsetCurve → Tatum (fastest even pulse) → BarScores (which bar length repeats?) → MeterCount → BarReading[]

   Words: a *count* ("segment" in the code) is what one counts aloud; a bar has `segmentsPerBar` of them.
   Time truth everywhere: length in seconds = segments × 60 / bpm. All times are seconds of the whole recording. */

/** Energy and attacks of a stretch of audio, one value per hop of 5 ms. */
export interface OnsetCurve {
  /** Hops per second. */
  rate: number;
  /** Time of hop 0. */
  t0: number;
  n: number;
  /** How strongly something begins here: all bands together, slow floor removed. */
  nov: Float64Array;
  /** The same for low, high and full band alone. */
  nl: Float64Array;
  nh: Float64Array;
  nf: Float64Array;
  /** Compressed energy, low band and full band. */
  cl: Float64Array;
  cf: Float64Array;
}

/** Is there a beat at all? `ok` needs both: attacks that stand out, and a period that repeats. */
export interface PulseCheck {
  ok: boolean;
  p99: number;
  peak: number;
  periodicity: number;
  period?: number;
}

export interface OnsetPeak {
  /** Hop. */
  i: number;
  t: number;
  /** Strength. */
  w: number;
}

/** How well an even grid explains the attacks: `recall` = attacks on the grid, `precision` = grid points with an attack, `f` both. */
export interface GridFit {
  f: number;
  recall: number;
  precision: number;
}

/** The fastest even pulse on which nearly all attacks lie. */
export interface Tatum extends GridFit {
  /** Seconds from one point to the next. */
  T: number;
  origin: number;
  /** Triplets and swing: the first find was a pair of tatums. */
  halved?: boolean;
}

/** One possible bar length S: does the rhythm repeat after S, and does one position stand out as "1"? */
export interface BarScore {
  repetition: number;
  downbeat: number;
  prior: number;
  /** Position of the "1". */
  phase: number;
  /** Mean accent of every position in the bar. */
  positions: number[];
  score: number;
}

export interface BarScores {
  /** Key = bar length S. */
  scores: Record<number, BarScore>;
  segmentsInContext: number;
  accent?: number[];
}

/** From tatums to what one counts: `level` tatums make one count, `S` counts make a bar. */
export interface CountingLevel {
  level: number;
  S: number;
  /** 7 = [2, 2, 3]; null when the grouping says nothing. */
  groups: number[] | null;
}

/** Counts of the song part around the mask: a mask is counted like the part it lies in. */
export interface CountingHint {
  segmentSec: number;
  segmentsPerBar: number;
  groups: number[] | null;
  /** Tag of the part, "A2". */
  label: string;
}

/** What the count of a mask starts from. */
export interface MeterOptions {
  /** Forces the number of counts (tempo level ×½ or ×2). */
  segments?: number;
  prefer?: CountingHint | null;
  /** Skips the analysis: this one is still valid. */
  analysis?: MeterResult;
  __hier?: CountingLevel & { T0: number; St: number; fit: number; fromPart?: string | true };
}

/** N counts read as bars of S: 12 counts = "2 × 5 + 2" = 12/5 bars. */
export interface BarReading {
  segmentsPerBar: number;
  bars: number;
  /** "12/5" */
  barsText: string;
  /** "2 2/5" */
  mixed: string;
  wholeBars: number;
  extraSegments: number;
  totalSegments: number;
  /** "2 × 5 + 2" */
  label: string;
  decimal: number;
  /** Musical plausibility; null = asked for by the player, not ranked. */
  score: number | null;
  groups?: number[] | null;
}
/** A reading from the list of proposals, best one first. */
export interface RankedReading extends BarReading {
  score: number;
}

/** No clear pulse, mask too short …; `reason` is shown. */
export interface MeterRefusal {
  ok: false;
  reason: string;
  __F?: undefined;
}

/** The counted mask. */
export interface MeterCount {
  ok: true;
  /** The mask that was asked about. */
  startSec: number;
  durationSec: number;
  segments: number;
  /** Before rounding: 7.96 of 8. */
  segmentsExact: number;
  segmentPeriodSec: number;
  segmentBpm: number;
  /** How much the mask is longer than its counts, and how far its start is off the real attack. */
  deviationSec: number;
  startOffsetSec: number;
  startPreciseSec: number;
  /** 0…1 */
  confidence: number;
  hierarchy: {
    tatumSec: number;
    tatumsPerBar: number;
    level: number;
    groups: number[] | null;
    /** Tag of the song part whose counting was taken over. */
    fromPart: string | true | null;
  } | null;
  segmentsInContext: number;
  meterScores: BarScores['scores'];
  readings: RankedReading[];
  best: RankedReading | null;
  /** Half and double tempo, when they can still be counted. */
  levels: { segments: number; bpm: number }[];
  /** The stretch around the mask that was listened to. */
  context: { startSec: number; endSec: number };
  /** Only inside the analysis; `strip` removes it before the result is handed out. */
  __F?: OnsetCurve;
}

export type MeterResult = MeterRefusal | MeterCount;

/** A loop cut along the count grid of the music, both ends on real attacks. */
export interface CutLoop {
  startSec: number;
  durationSec: number;
  segments: number;
  bpm: number;
  segmentPeriodSec: number;
}

/** "Correct loop": the same number of counts, exactly cut. */
export interface CorrectedCount extends MeterCount {
  corrected: CutLoop;
  changeStartSec: number;
  changeEndSec: number;
}

/** "Fit mask to …": bars × counts of the Taktometer, cut out of the music. */
export interface FittedCount extends MeterCount {
  corrected: CutLoop;
  target: { bars: number; segmentsPerBar: number; segments: number };
  reading: BarReading;
}

/** What the Taktometer shows: always bars × guideSegments × 60 / bpm = length of the mask. */
export interface TaktometerPatch {
  bars: number;
  beatsPerBar: number;
  guideSegments: number;
  bpm: number;
}

export interface RepairCandidate {
  bars: number;
  bpm: number;
  startSec: number;
  durationSec: number;
  confidence: number;
  fitScore: number;
  segments: number;
  segmentsPerBar: number;
  method: string;
}

/** The corrected loop in the form the older repair already had: undo, saving and the list of candidates use it. */
export interface LoopRepair {
  primary: RepairCandidate;
  candidates: RepairCandidate[];
  meterAnalysis: Pick<
    MeterCount,
    'segments' | 'segmentsExact' | 'segmentBpm' | 'deviationSec' | 'startOffsetSec' | 'confidence'
  > & { changeStartMs?: number; changeEndMs?: number };
}
