/* HOLOMORPH-01 · the tuning of the Live Room inside the sound.
   The family tree is asked for two intervals; with Grid bond at 1 every relative is the grid tone closest to it. So a
   sound made in just intonation becomes a tritave sound in Bohlen-Pierce without a single foreign tone. */
/** The open tones of the grid now. @returns {import('../ts/holomorph/holomorph').HolomorphGrid | null} */
function holoGrid() {
  const p = typeof __NodalBallGrid !== 'undefined' ? __NodalBallGrid.params() : null;
  if (!p || !(p.gridBase > 0)) return null;
  const tones = Fx(p.gridBase, p.gridTuning, p.manualGridMutedSteps ?? [], p.manualGridStepOffsets ?? []);
  const period = AF(p.gridTuning);
  return tones.length ? { tones, period: period > 1.01 ? period : 2, base: p.gridBase } : null;
}
/** Nearest open grid tone; the tuning is continued above and below the visible grid. */
function holoNearest(/** @type {import('../ts/holomorph/holomorph').HolomorphGrid | null} */ grid, /** @type {number} */ hz) {
  if (!grid || !(hz > 0)) return hz;
  const list = grid.tones, last = list.length - 1;
  let fold = 1, t = hz;
  for (let n = 0; n < 24 && t > list[last] * 1.0001; n++) { t /= grid.period; fold *= grid.period; }
  for (let n = 0; n < 24 && t < list[0] * 0.9999; n++) { t *= grid.period; fold /= grid.period; }
  let lo = 0, hi = last;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (list[m] <= t) lo = m; else hi = m; }
  const near = t / list[lo] < list[hi] / t ? list[lo] : list[hi];
  return near * fold;
}
/** Seven ratios of the family tree (1, A, B, A², AB, B², B/A) above the tone `near`. */
function holoKin(/** @type {import('../ts/holomorph/holomorph').HolomorphGrid | null} */ grid, /** @type {number} */ near, /** @type {number[]} */ params) {
  const a = params[6], b = params[7], bind = params[8], free = [1, a, b, a * a, a * b, b * b, b / a];
  if (!grid || bind <= 0) return free;
  return free.map((r, i) => i === 0 ? 1 : r * Math.pow(holoNearest(grid, near * r) / near / r, bind));
}
/** Undertones fall by 3 in a tritave tuning; the space climbs by Kin A as the tuning knows it. */
function holoTuning(/** @type {import('../ts/holomorph/holomorph').HolomorphGrid | null} */ grid, /** @type {number[]} */ params) {
  const a = params[6], onGrid = grid ? holoNearest(grid, grid.base * a) / grid.base : a;
  return { degree: grid && Math.abs(grid.period - 3) < 0.06 ? 3 : 2, rise: a * Math.pow((onGrid > 1.01 ? onGrid : a) / a, params[8]) };
}
