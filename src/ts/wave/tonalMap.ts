// The Blob worker serializes this factory. Keep runtime dependencies local.
type Timeline = { hopSec: number; v: ArrayLike<number>; version?: number; cents?: (number | null)[] };
type Peak = { hz: number; pitch: number; weight: number };
type FFT = (re: Float64Array, im: Float64Array) => void;
export function createTonalMap() {
  const notes = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const profiles = [
    [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
  ];
  const tau = 2 * Math.PI;
  const round = (n: number) => Math.round(n * 100) / 100;
  // Circular mean of deviations from the nearest 12-EDO pitch. Withhold an
  // offset when peaks do not agree on a common lattice.
  function offset(x: number, y: number, mass: number) {
    return mass > 0 && Math.hypot(x, y) > 0.4 * mass ? Math.round((100 * Math.atan2(y, x)) / tau) : null;
  }
  function timeline(samples: Float32Array, sr: number, fft: FFT): Timeline {
    const N = 4096,
      hop = Math.max(1, Math.round(sr / 4)),
      bin = sr / N;
    const re = new Float64Array(N),
      im = new Float64Array(N),
      mag = new Float64Array(N / 2);
    const win = Float64Array.from(re, (_, i) => 0.5 - 0.5 * Math.cos((tau * i) / (N - 1)));
    const seconds = Math.ceil(samples.length / sr),
      v: number[] = [],
      cents: (number | null)[] = [];
    let o = 0;
    for (let sec = 0; sec < seconds; sec++) {
      const frames: Peak[][] = [];
      let x = 0,
        y = 0,
        mass = 0;
      for (; o + N <= samples.length && o + N / 2 < (sec + 1) * sr; o += hop) {
        im.fill(0);
        for (let i = 0; i < N; i++) re[i] = samples[o + i] * win[i];
        fft(re, im);
        const limit = Math.min(mag.length - 2, Math.floor(2000 / bin));
        let max = 0;
        for (let k = 1; k <= limit + 1; k++) {
          mag[k] = Math.hypot(re[k], im[k]);
          if (k * bin >= 55) max = Math.max(max, mag[k]);
        }
        if (max < 1e-5) continue;
        const peaks: Peak[] = [];
        for (let k = Math.max(2, Math.ceil(55 / bin)); k <= limit; k++) {
          if (mag[k] < 0.035 * max || mag[k] <= mag[k - 1] || mag[k] < mag[k + 1]) continue;
          // Parabolic interpolation in log magnitude avoids quantizing a
          // low guitar fundamental to the nearest coarse FFT bin.
          const l = Math.log(mag[k - 1] + 1e-12),
            m = Math.log(mag[k] + 1e-12),
            r = Math.log(mag[k + 1] + 1e-12);
          const hz = (k + (0.5 * (l - r)) / (l - 2 * m + r)) * bin;
          const pitch = 69 + 12 * Math.log2(hz / 440);
          let weight = mag[k] / max;
          // Discount a plausible overtone only when a stronger lower peak
          // explains it. Keep octave support for the same pitch class.
          for (const low of peaks) {
            const n = Math.round(hz / low.hz);
            if (n < 3 || n > 9 || n === 4 || n === 8 || low.weight < weight) continue;
            // A real major third over a two-octave bass is also near 5:1.
            // Require a partial series rather than one coincident pair.
            if (n >= 5 && !peaks.some((q) => q.hz > low.hz && Math.abs(q.hz / low.hz - 3) < 0.04))
              continue;
            if (Math.abs(1200 * Math.log2(hz / (low.hz * n))) < 24) {
              weight *= n === 3 ? 0.55 : 0.2;
              break;
            }
          }
          peaks.push({ hz, pitch, weight });
          x += weight * Math.cos(tau * pitch);
          y += weight * Math.sin(tau * pitch);
          mass += weight;
        }
        frames.push(peaks);
      }
      const shift = offset(x, y, mass);
      cents.push(shift);
      const sum = new Float64Array(12);
      for (const frame of frames) {
        const c = new Float64Array(12);
        for (const peak of frame) {
          const p = peak.pitch - (shift ?? 0) / 100,
            lo = Math.floor(p),
            f = p - lo;
          c[lo % 12] += peak.weight * (1 - f) ** 2;
          c[(lo + 1) % 12] += peak.weight * f * f;
        }
        const scale = Math.max(...c) || 1;
        for (let j = 0; j < 12; j++) sum[j] += c[j] / scale;
      }
      const scale = Math.max(...sum) || 1;
      for (const value of sum) v.push(Math.round((255 * value) / scale));
    }
    return { version: 2, hopSec: 1, v, cents };
  }

  function normalized(v: number[]) {
    const mean = v.reduce((x, y) => x + y, 0) / 12;
    const norm = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0)) || 1;
    return v.map((x) => (x - mean) / norm);
  }
  const templates = profiles.map(normalized);
  function classify(c: number[], resolutions: number[] = [], tuningCents: number | null = null) {
    if (c.length !== 12 || !c.every(Number.isFinite) || Math.max(...c) <= 0) return null;
    const z = normalized(c),
      rank = [];
    for (let pc = 0; pc < 12; pc++)
      for (let m = 0; m < 2; m++) {
        const score = z.reduce((s, x, i) => s + x * templates[m][(i - pc + 12) % 12], 0);
        rank.push({ pc, minor: !!m, name: notes[pc] + (m ? ' minor' : ' major'), score });
      }
    rank.sort((a, b) => b.score - a.score);
    const best = rank[0],
      pc = best.pc,
      root = notes[pc];
    const runner = rank.find((q) => q.pc !== pc)!;
    const parallel = rank.find((q) => q.pc === pc && q.minor !== best.minor)!;
    const floor = Math.min(...c),
      spread = Math.max(...c) - floor;
    const degree = (d: number) => (c[(pc + d) % 12] - floor) / (spread || 1);
    const minorThird = degree(3),
      majorThird = degree(4);
    const margin = best.score - parallel.score;
    const centerKnown =
      best.score >= 0.48 && spread > 0.18 * Math.max(...c) && best.score - runner.score > 0.035;
    const third = best.minor ? minorThird : majorThird;
    const opposite = best.minor ? majorThird : minorThird;
    const noThird = Math.max(majorThird, minorThird) < 0.13;
    const ambiguous = noThird || third < 0.18 || third - opposite < 0.1 || margin < 0.045;
    const minor = !centerKnown || ambiguous ? null : best.minor;
    const mode = minor === null ? 'open' : minor ? 'minor' : 'major';
    const chromatic = c.filter((_, i) => degree(i) > 0.28).length >= 9;
    // A leading tone alone is shared with major. Require minor-third,
    // lowered sixth and a repeated leading-tone → tonic transition.
    const arrivals = resolutions[pc] ?? 0;
    let color: string | null = null;
    if (minor === true && !chromatic) {
      if (degree(11) > 0.25 && degree(8) > 0.22 && degree(11) > degree(10) + 0.1 && arrivals >= 2)
        color = 'harmonic minor';
      else if (degree(1) > 0.38 && degree(1) > degree(2) + 0.22 && degree(10) > 0.22) color = 'Phrygian';
      else if (degree(9) > 0.38 && degree(9) > degree(8) + 0.22 && degree(10) > 0.22) color = 'Dorian';
    }
    const name = !centerKnown ? 'unresolved' : minor === null ? root + ' center' : root + ' ' + mode;
    const clarity: 'clear' | 'likely' | 'unclear' =
      !centerKnown || minor === null
        ? 'unclear'
        : best.score >= 0.72 && margin > 0.1
          ? 'clear'
          : 'likely';
    return {
      pc,
      root,
      centerKnown,
      minor,
      mode,
      name,
      clarity,
      color,
      chromatic,
      tuningCents,
      evidence: {
        minorThird: round(minorThird),
        majorThird: round(majorThird),
        noThird,
        arrivals,
        modeMargin: round(margin),
        centerMargin: round(best.score - runner.score),
      },
      score: round(best.score),
      profile: best.name,
      alternatives: rank.slice(1, 3).map((q) => ({ name: q.name, score: round(q.score) })),
    };
  }
  function range(tl: Timeline, a: number, b: number) {
    if (!tl?.v?.length || !(b > a)) return null;
    const h = tl.hopSec || 1,
      c = new Array(12).fill(0),
      resolutions = new Array(12).fill(0);
    let prev = -1,
      x = 0,
      y = 0,
      mass = 0;
    for (
      let i = Math.max(0, Math.floor(a / h));
      i < Math.min(Math.floor(tl.v.length / 12), Math.ceil(b / h));
      i++
    ) {
      const weight = (Math.min(b, (i + 1) * h) - Math.max(a, i * h)) / h;
      let top = -1,
        max = 0,
        second = 0;
      for (let j = 0; j < 12; j++) {
        const v = tl.v[12 * i + j];
        c[j] += weight * v;
        if (v > max) {
          second = max;
          max = v;
          top = j;
        } else second = Math.max(second, v);
      }
      if (max === 0 || second > 0.9 * max || weight < 0.5) top = -1;
      if (prev >= 0 && top === (prev + 1) % 12) resolutions[top]++;
      prev = top;
      const shift = tl.cents?.[i];
      if (shift != null) {
        x += weight * Math.cos((tau * shift) / 100);
        y += weight * Math.sin((tau * shift) / 100);
        mass += weight;
      }
    }
    return classify(
      c,
      resolutions,
      mass >= 0.3 * (Math.min(tl.v.length / 12, b / h) - Math.max(0, a / h)) ? offset(x, y, mass) : null,
    );
  }
  // KEY-03: pitch classes of one key that the other lacks (relative keys 0, a
  // fifth 1). Unknown when a mode is open. Shown per part, never used to cut.
  type Scale = { pc: number; minor: boolean | null } | null | undefined;
  function distance(a: Scale, b: Scale) {
    if (a?.minor == null || b?.minor == null) return null;
    const scale = (k: { pc: number; minor: boolean | null }) =>
      (k.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((d) => (d + k.pc) % 12);
    const other = scale(b);
    return scale(a).filter((pc) => !other.includes(pc)).length;
  }
  return { timeline, classify, range, distance };
}
