/* The drawn equalizer of a lane or an instrument (src/quickrack/equalizer/eq-core.js, `__XenEQ`). Zero runtime bytes. */

export interface EqDefinition {
  /** Two curves over the hearing range, 360 points, −1…1. A shorter curve is stretched when it is read. */
  a: number[];
  b: number[];
  /** 0 = curve a … 1 = curve b */
  morph: number;
  /** 4…24 */
  bands: number;
  mode: 'raster' | 'adaptive';
  /** What −1 means, in dB. */
  low: number;
  /** What +1 means, in dB. */
  high: number;
  enabled: boolean;
  /** Centre frequency per band in Hz; null = placed by itself. */
  manualCenters?: (number | null)[];
}
