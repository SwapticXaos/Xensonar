// Serialized into the analysis worker. All runtime dependencies stay inside this factory.
type Features = { cl: Float64Array; cf: Float64Array; rate: number; t0: number };
type Section = { a: number; b: number; label: number; subs: number[][] | null };
type Loop = {
  loopStartSec: number;
  loopEndSec: number;
  bars: number;
  segmentsPerBar: number;
  ownMeter?: boolean;
};

export function createMeterMap() {
  // Look for a recurring strong attack followed by sustained bass on the
  // counting grid. Use relative rises, so a change of mix level alone is
  // insufficient. No song boundaries or expected section lengths are inputs.
  function detect(f: Features, beats: number[], base: number, step: number) {
    if (base < 3 || beats.length < base * 8) return null;
    const strength = beats.map((t) => {
      const a = Math.max(0, Math.round((t - f.t0) * f.rate));
      const b = Math.min(f.cl.length, a + Math.round(0.65 * step * f.rate));
      let sum = 0;
      for (let i = a; i < b; i++) sum += 0.7 * f.cl[i] + 0.3 * f.cf[i];
      return sum / Math.max(1, b - a);
    });
    const peaks: number[] = [];
    for (let i = 0; i < beats.length - 1; i++) {
      const left = i ? strength[i - 1] : strength[1];
      if (strength[i] - left > 0.65 && strength[i] - strength[i + 1] > 0.3) peaks.push(i);
    }
    if (peaks.length < 8) return null;
    // A weak bass attack can leave one empty slot. Fill it only when two
    // bars on BOTH sides agree with the exact subdivision of the gap.
    const anchors: number[] = [];
    for (let i = 0; i < peaks.length; i++) {
      anchors.push(peaks[i]);
      if (i < 2 || i + 3 >= peaks.length) continue;
      const w = peaks[i] - peaks[i - 1];
      if (
        w >= 3 &&
        peaks[i + 1] - peaks[i] === 2 * w &&
        peaks[i - 1] - peaks[i - 2] === w &&
        peaks[i + 2] - peaks[i + 1] === w &&
        peaks[i + 3] - peaks[i + 2] === w
      )
        anchors.push(peaks[i] + w);
    }
    const widths = anchors.slice(1).map((p, i) => p - anchors[i]);
    // Reliable regular stretches on either side distinguish a shortened
    // bar from a missed transient. Reject octave aliases and unstable tracks.
    const runs: { start: number; end: number; size: number }[] = [];
    for (let i = 0; i < widths.length; i++) {
      const last = runs[runs.length - 1];
      if (last?.size === widths[i]) last.end = i + 1;
      else runs.push({ start: i, end: i + 1, size: widths[i] });
    }
    const length = (r: (typeof runs)[number]) => r.end - r.start;
    const stable = runs.filter((r) => length(r) >= 3 && r.size >= 3 && r.size <= 12);
    if (
      !stable.some((r) => r.size === base) ||
      stable.reduce((s, r) => s + length(r) * r.size, 0) < 0.75 * beats.length
    )
      return null;
    const first = stable[0],
      last = stable[stable.length - 1];
    if (anchors[first.start] > base || beats.length - anchors[last.end] > 2 * last.size) return null;
    const path = runs.filter((r) => r.start >= first.start && r.end <= last.end);
    if (!path.some((r) => r.size !== base)) return null;
    for (const [i, r] of path.entries()) {
      if (r.size < 2 || r.size > 12 || r.size * step < 0.85 || r.size * step > 5) return null;
      if (length(r) < 3) {
        const prev = path[i - 1],
          next = path[i + 1];
        if (
          !prev ||
          !next ||
          prev.size !== next.size ||
          length(prev) < 4 ||
          length(next) < 4 ||
          r.size % prev.size === 0 ||
          prev.size % r.size === 0
        )
          return null;
      }
    }
    const indices = anchors.slice(first.start, last.end + 1);
    const sizes = widths.slice(first.start, last.end);
    while (indices[indices.length - 1] + last.size < beats.length) {
      indices.push(indices[indices.length - 1] + last.size);
      sizes.push(last.size);
    }
    sizes.push(last.size);
    return { downs: indices.map((i) => beats[i]), sizes };
  }

  // Split the editable intervals at meter changes, preserving their form
  // identity and any fine cuts inside the new intervals.
  function split(parts: Section[], sizes: number[]) {
    const out: Section[] = [];
    for (const p of parts) {
      let a = p.a;
      for (let b = a + 1; b <= p.b; b++) {
        if (b < p.b && sizes[b] === sizes[a]) continue;
        const subs = p.subs?.map(([l, r]) => [Math.max(a, l), Math.min(b, r)]).filter(([l, r]) => r > l);
        out.push({ a, b, label: p.label, subs: subs && subs.length > 1 ? subs : null });
        a = b;
      }
    }
    return out;
  }

  // Reconcile legacy part-local meter decisions with snap. Preserve tracked
  // beats for drift, including a confirmed double-time bridge. Use a uniform
  // fallback only when the old grid has no corresponding beat.
  function grid(parts: Loop[], beats: number[], downs: number[], base: number) {
    if (!parts.some((p) => p.segmentsPerBar !== base)) return { beats, downs, mixed: false };
    const lines: number[] = [],
      ticks: number[] = [];
    let cursor = 0;
    for (const p of parts) {
      const count = p.bars * p.segmentsPerBar;
      const step = (p.loopEndSec - p.loopStartSec) / count;
      while (cursor < beats.length && beats[cursor] < p.loopStartSec - 0.3 * step) cursor++;
      let stop = cursor;
      while (stop < beats.length && beats[stop] < p.loopEndSec - 0.3 * step) stop++;
      const tracked = stop - cursor === count && Math.abs(beats[cursor] - p.loopStartSec) < 0.3 * step;
      for (let i = 0; i < count; i++) {
        const t = tracked && i ? beats[cursor + i] : p.loopStartSec + i * step;
        if (!i || i % p.segmentsPerBar === 0) lines.push(t);
        ticks.push(t);
      }
      cursor = stop;
    }
    const end = parts[parts.length - 1].loopEndSec;
    lines.push(end);
    ticks.push(end);
    return { beats: ticks, downs: lines, mixed: true };
  }
  return { detect, split, grid };
}

// Derive runs from the same time arrays used by snap, including after edits.
type Grid = { bars: number[]; segments: number[]; mixed?: boolean };
/** One stretch with the same metre, as the meter panel lists it. */
export type Run = Loop & { startSec: number; endSec: number; segments: number; bpm: number };
export function meterRuns(grid?: Grid | null): Run[] {
  if (!grid?.mixed) return [];
  const out: Run[] = [];
  let tick = 0;
  for (let i = 1; i < grid.bars.length; i++) {
    const a = grid.bars[i - 1],
      b = grid.bars[i];
    while (tick < grid.segments.length && grid.segments[tick] < a) tick++;
    const start = tick;
    while (tick < grid.segments.length && grid.segments[tick] < b) tick++;
    const size = tick - start;
    if (size < 1 || b <= a) continue;
    let run = out[out.length - 1];
    if (!run || run.segmentsPerBar !== size || run.endSec !== a) {
      run = {
        startSec: a,
        loopStartSec: a,
        endSec: b,
        loopEndSec: b,
        bars: 0,
        segments: 0,
        bpm: 0,
        segmentsPerBar: size,
      };
      out.push(run);
    }
    run.endSec = run.loopEndSec = b;
    run.bars++;
    run.segments += size;
    run.bpm = (60 * run.segments) / (b - run.startSec);
  }
  return out;
}
