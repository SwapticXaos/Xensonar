// How two sections relate, one cue at a time. Measures only: it assigns no
// letters and moves no boundaries. The Blob worker serializes this factory, so
// keep runtime dependencies local.
type Span = { a: number; b: number };
type Vectors = ArrayLike<number>[];
export type HarmonyRelation = {
  /** 0 = same chord sequence, 1 = unrelated, at the best transposition. */
  distance: number;
  /** Semitones that p is moved by to become q, -5 … +6. */
  transpose: number;
  /** Distance without transposing, and at the best competing transposition. */
  direct: number;
  runnerUp: number;
  /** Bar of p on which q begins, -1 … +1. */
  lag: number;
};
export type PartRelation = {
  from: number;
  to: number;
  harmony: HarmonyRelation | null;
  timbre: number;
  rhythm: number | null;
  lengthRatio: number;
};

export function createPartRelations() {
  const round = (n: number) => Math.round(n * 1000) / 1000;

  // Pitch-class shape of each bar, independent of level. A bar without tonal
  // contrast (drums alone, silence, a cluster) carries no harmonic evidence.
  function chords(vectors: Vectors, first: number) {
    return vectors.map((v) => {
      const c = Array.from({ length: 12 }, (_, i) => v[first + i]);
      const mean = c.reduce((x, y) => x + y, 0) / 12;
      const norm = Math.sqrt(c.reduce((s, x) => s + (x - mean) ** 2, 0));
      return norm > 0.15 * Math.max(1e-9, ...c.map(Math.abs)) ? c.map((x) => (x - mean) / norm) : null;
    });
  }

  // One transposition and one offset for the WHOLE pair. Choosing them per bar
  // would make almost any two sections look alike. The offset only absorbs a cut
  // that is one bar off: vi-IV-I-V and I-V-vi-IV are the same cycle rotated, and
  // often exactly what tells a verse from its chorus.
  function harmony(bars: (number[] | null)[], p: Span, q: Span): HarmonyRelation | null {
    const n = p.b - p.a,
      m = q.b - q.a,
      need = Math.max(1, Math.ceil(0.7 * Math.min(n, m)));
    const best = Array.from({ length: 12 }, () => ({ distance: Infinity, lag: 0 }));
    for (let lag = -1; lag <= 1; lag++) {
      const sums = new Float64Array(12);
      let count = 0;
      for (let i = Math.max(0, lag); i < Math.min(n, m + lag); i++) {
        const x = bars[p.a + i],
          y = bars[q.a + i - lag];
        if (!x || !y) continue;
        count++;
        for (let k = 0; k < 12; k++) for (let c = 0; c < 12; c++) sums[k] += x[c] * y[(c + k) % 12];
      }
      if (count < need) continue;
      for (let k = 0; k < 12; k++) {
        const distance = 1 - sums[k] / count;
        // Equal scores keep the smaller offset.
        const gain = best[k].distance - distance;
        if (gain > 1e-9 || (gain > -1e-9 && Math.abs(lag) < Math.abs(best[k].lag)))
          best[k] = { distance, lag };
      }
    }
    let shift = 0;
    for (let k = 1; k < 12; k++) if (best[k].distance < best[shift].distance - 1e-9) shift = k;
    if (!Number.isFinite(best[shift].distance)) return null;
    const others = best.filter((_, k) => k !== shift).map((x) => x.distance);
    return {
      distance: round(best[shift].distance),
      transpose: shift > 6 ? shift - 12 : shift,
      direct: round(best[0].distance),
      runnerUp: round(Math.min(...others)),
      lag: best[shift].lag || 0,
    };
  }

  // Gap between the average sounds, measured against the variation inside both
  // sections. Loudness (coefficient 0) is left out: a quiet return is a return.
  function timbre(vectors: Vectors, coefficients: number, p: Span, q: Span) {
    const stats = [p, q].map(({ a, b }) => {
      const mean = new Float64Array(coefficients);
      for (let i = a; i < b; i++)
        for (let d = 1; d < coefficients; d++) mean[d] += vectors[i][d] / (b - a);
      let spread = 0;
      for (let i = a; i < b; i++)
        for (let d = 1; d < coefficients; d++) spread += (vectors[i][d] - mean[d]) ** 2 / (b - a);
      return { mean, spread };
    });
    let gap = 0;
    for (let d = 1; d < coefficients; d++) gap += (stats[0].mean[d] - stats[1].mean[d]) ** 2;
    const inside = (stats[0].spread + stats[1].spread) / 2;
    // The floor stops identical loops from exaggerating a negligible change.
    return round(Math.sqrt(gap / Math.max(inside, 0.05 * (coefficients - 1))));
  }

  // Onset strength over the bar, low and high band side by side, so a missing
  // hi-hat shows up even when the kick pattern stays.
  function patterns(low: Float64Array, high: Float64Array, rate: number, t0: number, bars: number[][]) {
    const slots = 16;
    return bars.map(([start, end]) => {
      const out = new Float64Array(2 * slots);
      for (let s = 0; s < slots; s++) {
        // Centre the window on the grid position to tolerate loose timing.
        const at = (x: number) => Math.round((start + ((end - start) * x) / slots - t0) * rate);
        for (let i = Math.max(0, at(s - 0.5)); i < Math.min(low.length, at(s + 0.5)); i++) {
          out[s] = Math.max(out[s], low[i]);
          out[slots + s] = Math.max(out[slots + s], high[i]);
        }
      }
      return out;
    });
  }
  function rhythm(bars: ArrayLike<number>[], p: Span, q: Span) {
    const [x, y] = [p, q].map(({ a, b }) => {
      const sum = new Float64Array(bars[a].length);
      for (let i = a; i < b; i++) for (let k = 0; k < sum.length; k++) sum[k] += bars[i][k] / (b - a);
      return sum;
    });
    let xy = 0,
      xx = 0,
      yy = 0;
    for (let k = 0; k < x.length; k++) {
      xy += x[k] * y[k];
      xx += x[k] * x[k];
      yy += y[k] * y[k];
    }
    return xx > 0 && yy > 0 ? round(Math.max(0, 1 - xy / Math.sqrt(xx * yy))) : null;
  }

  function relate(vectors: Vectors, onsets: ArrayLike<number>[], coefficients: number, spans: Span[]) {
    const bars = chords(vectors, coefficients),
      out: PartRelation[] = [];
    for (let j = 1; j < spans.length; j++)
      for (let i = 0; i < j; i++) {
        const p = spans[i],
          q = spans[j],
          n = p.b - p.a,
          m = q.b - q.a;
        out.push({
          from: i,
          to: j,
          harmony: harmony(bars, p, q),
          timbre: timbre(vectors, coefficients, p, q),
          rhythm: rhythm(onsets, p, q),
          lengthRatio: round(Math.min(n, m) / Math.max(n, m)),
        });
      }
    return out;
  }
  return { relate, patterns };
}
