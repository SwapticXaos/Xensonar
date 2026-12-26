/* TS-MOD-26: shared scalar helpers of the main bundle.
   The minified legacy code carried 152 private copies of these functions under two-letter names. They are one typed set
   now; src/startup/01_shared_numeric.js binds them for the JavaScript files.

   The clamp variants stay separate because they differ at the edges:
     name            value is NaN/Infinity              lo > hi (e.g. an empty buffer)
     clampNum        passes NaN through                 hi wins
     clampNumLo      passes NaN through                 lo wins
     clampFinite     becomes lo                         lo wins
     clampFiniteHi   becomes min(hi, lo)                hi wins
     clampUnit       becomes 0                          -
   Zone: HOT-safe (pure arithmetic; only `meanOf` walks an array; `foldIntoRange` loops once per octave). */

export function clampNum(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

export function clampNumLo(value: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, value));
}

export function clampFinite(value: number, lo: number, hi: number): number {
  return Number.isFinite(value) ? Math.max(lo, Math.min(hi, value)) : lo;
}

export function clampFiniteHi(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, Number.isFinite(value) ? value : lo));
}

/** Finite values are limited to 0..1, everything else is 0. */
export function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

export function lerpNum(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

/** Octave shifts until the frequency lies in the range; 0, negative and non-finite values start at the lower edge. */
export function foldIntoRange(hz: number, lo: number, hi: number): number {
  let folded = Number.isFinite(hz) && hz > 0 ? hz : lo;
  while (folded < lo) folded *= 2;
  while (folded > hi) folded /= 2;
  return clampNum(folded, lo, hi);
}

/** The value if it is a finite number (never coerces strings), else the fallback. */
export function finiteOr<T>(value: unknown, fallback: T): number | T {
  return Number.isFinite(value) ? (value as number) : fallback;
}

/** Arithmetic mean; 0 for an empty array. */
export function meanOf(values: readonly number[]): number {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : 0;
}

/** Three decimals for diagnostics and stored reports; 0 for non-finite input. */
export function round3(value: number): number {
  return Number.isFinite(value) ? Number(value.toFixed(3)) : 0;
}

/** Monotonic milliseconds where available, wall clock otherwise. Do not compare with AudioContext.currentTime. */
export function clockMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now();
}

/** Lets the browser handle input and paint before a long main-thread job continues. */
export function yieldTask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
