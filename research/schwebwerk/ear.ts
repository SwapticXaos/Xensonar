/**
 * The biological computation on its own, kept OUT of the instrument on purpose.
 *
 * A wave-type electric fish measures the same two-signal mixture at skin sites that
 * differ only in how strongly the neighbour contaminates its own field. The sign of the
 * frequency difference follows from joint amplitude and phase changes between sites.
 * No copy of its own motor command is needed. The channel reference below may be off
 * in frequency and phase: it cancels.
 *
 * In software every voice already has a clean copy of itself, so this detour adds nothing
 * there (see experiments.cjs, A). It becomes necessary when voices meet in the air.
 */
export function twoSites(own: (t: number) => number, other: (t: number) => number, sites: readonly [number, number], reference: number, sr: number, seconds: number) {
  const z = sites.map(() => new Float64Array(8));
  const k = 1 - Math.exp((-2 * Math.PI * 30) / sr);
  let px = 0, py = 0, turn = 0, power = 0, ampTurn = 0, was = 0, count = 0;
  const n = Math.round(sr * seconds), skip = Math.round(sr * 0.1);
  for (let i = 0; i < n; i++) {
    const t = i / sr, a = 2 * Math.PI * reference * t + 1.234, c = Math.cos(a), s = Math.sin(a), me = own(t), you = other(t);
    sites.forEach((mix, j) => {
      let x = (me + mix * you) * c, y = -(me + mix * you) * s;
      for (let p = 0; p < 4; p++) { x = z[j][2 * p] += k * (x - z[j][2 * p]); y = z[j][2 * p + 1] += k * (y - z[j][2 * p + 1]); }
    });
    if (i < skip) continue;
    const [A, B] = z, d = B[6] ** 2 + B[7] ** 2;
    const re = (A[6] * B[6] + A[7] * B[7]) / d, im = (A[7] * B[6] - A[6] * B[7]) / d;
    const u = Math.log(Math.hypot(re, im)), v = Math.atan2(im, re); // level and phase difference between the sites
    const level = Math.log(Math.hypot(A[6], A[7]));
    if (count++) { turn += px * v - py * u; power += u * u + v * v; ampTurn += level - was; }
    px = u; py = v; was = level;
  }
  return { hz: (turn / power) * sr / (2 * Math.PI), oneSiteTrend: ampTurn };
}
