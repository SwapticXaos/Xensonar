export {createTonalMap} from './tonalMap';
export {createMeterMap,meterRuns} from './meterMap';
export {createPartRelations} from './partRelations';
export {describePartReturn,returnDifferences,stablePartId,tonalAgreement} from './partReturn';
// Half-open bar ranges throughout. The Blob worker serializes this function,
// so keep its runtime dependencies local and pass both feature views explicitly.
type Span = { a: number; b: number };
// voice: sections that sound alike. A letter can hold several voices (variants).
type Piece = Span & { voice: number };
type Part = Span & { label: number; voice: number; pieces: Piece[] };
type Matrix = Float64Array;

export function createSongStructure() {
  // A syncopated accent can win the downbeat vote in odd meters. Accept the
  // opening attack only if several strong internal chord changes agree with it.
  function phase(changes: number[], period: number, guess: number, startSec: number) {
    if (!guess || period < 5 || startSec > 0.07 || changes.length < period * 7) return guess;
    const columns = Array.from({ length: period }, () => [] as number[]);
    for (let i = period; i < changes.length - period; i++) columns[i % period].push(changes[i]);
    const evidence = columns.map((values) =>
      values
        .sort((a, b) => b - a)
        .slice(0, 5)
        .reduce((a, b) => a + b, 0),
    );
    return evidence[0] > 0.25 &&
      evidence[0] === Math.max(...evidence) &&
      evidence[0] > 1.2 * evidence[guess]
      ? 0
      : guess;
  }

  // Very quiet reverb followed by digital silence is not a new section.
  // Never crop PCM or interior breaks. Only shorten the grid used for loops.
  function activeBars(samples: Float32Array, sr: number, bars: [number, number][]) {
    function energy(a: number, b: number) {
      let sum = 0;
      const start = Math.floor(a * sr),
        end = Math.min(samples.length, Math.floor(b * sr));
      for (let i = start; i < end; i++) sum += samples[i] * samples[i];
      return sum / Math.max(1, end - start);
    }
    const power = bars.map(([a, b]) => energy(a, b));
    const typical = power.slice().sort((a, b) => a - b)[Math.floor(power.length / 2)];
    let n = bars.length;
    // A long release may still carry energy at the beginning of a bar.
    // Require a quiet second half and a substantial drop from normal power.
    const quietEnd = (i: number) => energy((bars[i][0] + bars[i][1]) / 2, bars[i][1]) < typical * 0.0001;
    if (quietEnd(n - 1)) {
      while (
        n > 2 &&
        (power[n - 1] < typical * 0.001 || (power[n - 1] < typical * 0.05 && quietEnd(n - 1)))
      )
        n--;
    }
    return n;
  }

  function segment(
    raw: Matrix,
    profile: Matrix,
    bars: number,
    barSec: number,
    minBars: number,
    // How closely q follows p's chords although it sounds different, null if it does not.
    variant: (p: Span, q: Span, distance: number) => number | null = () => null,
    // Whether chords and sound both contradict a small distance.
    clash: (p: Span, q: Span) => boolean = () => false,
    // The first bar is the true beginning, no bar was missed before it.
    fromStart = false,
  ) {
    const minGap = Math.max(2, Math.min(8, Math.round(4 / barSec)));
    const median = (x: number[]) => x.sort((a, b) => a - b)[Math.floor(x.length / 2)] ?? 0;

    // Energy distance relative to the local spread. Each view needs its own
    // noise floor: profile correlation and Euclidean distance have different units.
    function metric(matrix: Matrix) {
      function mean(a: number, b: number, c: number, d: number, same = false) {
        let sum = 0,
          n = 0;
        for (let i = a; i < b; i++)
          for (let j = same ? i + 1 : c; j < d; j++) {
            sum += matrix[i * bars + j];
            n++;
          }
        return n ? sum / n : 0;
      }
      const scale = Math.max(
        0.05,
        median(Array.from({ length: bars - 1 }, (_, i) => mean(i, i + 1, i + 1, Math.min(bars, i + 5)))),
      );
      return (a: number, b: number, c: number, d: number) => {
        const left = mean(a, b, a, b, true),
          right = mean(c, d, c, d, true);
        const within = b - a > 1 && d - c > 1 ? (left + right) / 2 : Math.max(left, right);
        return (mean(a, b, c, d) - within) / Math.max(scale, within);
      };
    }
    const local = metric(raw),
      context = metric(profile);

    // The diagonal repetition profile is useful for gradual changes, but
    // smoothing can swallow a short response or move its end into the verse.
    const width = Math.max(2, Math.min(8, Math.round(5 / barSec)));
    const novelty = new Array<number>(bars).fill(0);
    const contrast = new Array<number>(bars).fill(0);
    for (let i = 2; i <= bars - 2; i++) {
      const k = Math.min(width, i, bars - i),
        wide = Math.min(width * 2, i, bars - i);
      const near = Math.min(3, i, bars - i);
      contrast[i] = local(i - near, i, i, i + near);
      novelty[i] = context(i - k, i, i, i + k);
      if (wide >= Math.ceil(width * 1.2))
        novelty[i] = (novelty[i] + context(i - wide, i, i, i + wide)) / 2;
    }
    function cutoff(values: number[], floor: number, deviations: number) {
      const data = values.slice(2, bars - 1),
        center = median(data);
      const mad = median(data.map((x) => Math.abs(x - center)));
      return Math.max(floor, Math.min(center + deviations * mad, 0.45 * Math.max(0, ...data)));
    }
    const threshold = cutoff(novelty, 0.15, 1);
    const strong = Math.min(0.45, cutoff(contrast, 0.36, 2));
    const candidates: { i: number; score: number }[] = [];
    for (let i = minGap; i <= bars - minGap; i++) {
      const peak = (v: number[]) => v[i] > v[i - 1] && v[i] >= v[i + 1];
      if (contrast[i] >= strong && peak(contrast)) candidates.push({ i, score: 2 + contrast[i] });
      else if (novelty[i] >= threshold && peak(novelty)) {
        let best = i;
        for (const j of [i - 1, i + 1]) {
          if (
            j >= minGap &&
            j <= bars - minGap &&
            contrast[j] > contrast[best] + 0.25 * Math.abs(contrast[i])
          )
            best = j;
        }
        candidates.push({ i: best, score: novelty[i] / (1 + novelty[i]) });
      }
    }
    // Suppress AFTER snapping, so two peaks cannot collapse onto one bar.
    const edges = [0, bars];
    for (const { i } of candidates.sort((a, b) => b.score - a.score))
      if (
        edges.every((e) => Math.abs(i - e) >= minGap) &&
        (contrast[i] >= strong || !edges.some((e) => contrast[e] >= strong && Math.abs(i - e) <= width))
      )
        edges.push(i);
    edges.sort((a, b) => a - b);

    // A return in a different context can have a very different profile.
    // Trust direct matching when within-section variation explains the gap.
    function distance(p: Span, q: Span) {
      const d = local(p.a, p.b, q.a, q.b);
      return d < 0.12 ? d : 0.65 * d + 0.35 * context(p.a, p.b, q.a, q.b);
    }
    const voices: { label: number; spans: Span[]; variant: boolean }[] = [],
      fine: Part[] = [];
    let labels = 0;
    for (let i = 1; i < edges.length; i++) {
      const span: Piece = { a: edges[i - 1], b: edges[i], voice: -1 };
      let voice = -1,
        best = 0.42;
      voices.forEach(({ spans }, index) => {
        let total = 0,
          weight = 0,
          against = 0;
        for (const q of spans) {
          total += (q.b - q.a) * distance(span, q);
          weight += q.b - q.a;
        }
        if (total / weight >= best) return;
        for (const q of spans) if (clash(q, span)) against += q.b - q.a;
        if (against <= weight / 2) {
          best = total / weight;
          voice = index;
        }
      });
      if (voice < 0) {
        // Compare with original statements only. A variant of a variant can
        // drift arbitrarily far from the part that gave the letter its name.
        let closest = Infinity,
          label = -1;
        for (const v of voices)
          if (!v.variant)
            for (const q of v.spans) {
              const match = variant(q, span, distance(span, q));
              if (match !== null && match < closest) {
                closest = match;
                label = v.label;
              }
            }
        voice = voices.length;
        voices.push({ label: label < 0 ? labels++ : label, spans: [], variant: label >= 0 });
      }
      span.voice = voice;
      voices[voice].spans.push(span);
      const label = voices[voice].label,
        last = fine[fine.length - 1];
      if (last?.voice === voice) {
        last.b = span.b;
        last.pieces.push(span);
      } else fine.push({ ...span, label, voice, pieces: [span] });
    }

    // Bind a multipart refrain only if its halves always travel together
    // and it returns from more than one musical context. ABAB alone is ambiguous.
    const occurrences = Array.from({ length: labels }, () => [] as number[]);
    fine.forEach((p, i) => occurrences[p.label].push(i));
    const links = new Map<number, number>();
    for (const [label, indices] of occurrences.entries()) {
      if (indices.length < 2) continue;
      const next = fine[indices[0] + 1]?.label;
      if (
        next === undefined ||
        next === label ||
        occurrences[next].length !== indices.length ||
        !indices.every((i) => fine[i + 1]?.label === next)
      )
        continue;
      // A doubled verse followed by a fixed hook is not a two-piece hook.
      if (indices.some((i, k) => k > 0 && indices[k - 1] + 2 === i)) continue;
      const lengths = indices.map((i) => fine[i + 1].b - fine[i].a);
      if (Math.max(...lengths) > Math.min(...lengths) * 1.2) continue;
      const before = new Set<number>(),
        after = new Set<number>();
      for (const i of indices) {
        if (i > 0) before.add(fine[i - 1].label);
        if (i + 2 < fine.length) after.add(fine[i + 2].label);
      }
      if (before.size > 1 || after.size > 1) links.set(label, next);
    }
    const main: Part[] = [];
    const append = (p: Part, q: Part) => {
      p.b = q.b;
      p.pieces.push(...q.pieces);
    };
    const recurring = (p: Part) => occurrences[p.label].length > 1;
    for (let i = 0; i < fine.length; i++) {
      const p = fine[i];
      while (i + 1 < fine.length && links.get(fine[i].label) === fine[i + 1].label) append(p, fine[++i]);
      main.push(p);
    }
    // A unique excursion between two statements of the same refrain is
    // one contrasting passage. Retain all its internal changes for drill-down.
    for (let i = 1; i < main.length - 1; i++) {
      if (!recurring(main[i - 1]) || recurring(main[i])) continue;
      let end = i + 1;
      while (end < main.length && !recurring(main[end])) end++;
      if (main[end]?.label === main[i - 1].label)
        for (const q of main.splice(i + 1, end - i - 1)) append(main[i], q);
    }
    // Keep short recurring hooks. Absorb isolated fragments into their
    // closest neighbour without dropping the actual sub-section boundaries.
    while (main.length > 1) {
      let index = -1,
        shortest = minBars;
      main.forEach((p, i) => {
        if (!recurring(p) && p.b - p.a < shortest) {
          shortest = p.b - p.a;
          index = i;
        }
      });
      if (index < 0) break;
      const p = main[index],
        left = main[index - 1],
        right = main[index + 1];
      if (!right || (left && distance(p, left) <= distance(p, right))) append(left, p);
      else {
        right.a = p.a;
        right.pieces.unshift(...p.pieces);
      }
      main.splice(index, 1);
    }
    for (let i = main.length - 1; i > 0; i--) {
      const p = main[i - 1],
        q = main[i];
      // Neighbouring variants stay separate parts unless one is a mere fragment.
      if (p.label === q.label && (p.voice === q.voice || Math.min(p.b - p.a, q.b - q.a) < minBars))
        append(p, main.splice(i, 1)[0]);
    }
    // A return begins where the original began. Only the opening part has a
    // start beyond doubt; any other original may be cut wrongly itself. Move a
    // start by one bar if the bars then clearly match one by one.
    const at = (i: number, j: number) => raw[i * bars + j];
    main.forEach((p, k) => {
      const q = main[0];
      if (!fromStart || !k || q.voice !== p.voice) return;
      const before = main[k - 1].pieces,
        left = before[before.length - 1];
      const n = Math.min(8, q.b - q.a, p.b - p.a) - 1;
      if (n < 3) return;
      const fit = (shift: number) => {
        let sum = 0;
        for (let i = 0; i < n; i++) sum += at(q.a + i, p.a + shift + i);
        return sum / n;
      };
      const now = fit(0);
      for (const shift of [-1, 1]) {
        const start = p.a + shift;
        if (start - left.a < 2 || p.pieces[0].b - start < 2) continue;
        if (fit(shift) < now / 2 && at(q.a, start) < now / 2) {
          main[k - 1].b = left.b = start;
          p.a = p.pieces[0].a = start;
          return;
        }
      }
    });

    // An inner cut between two halves of the same voice is mostly an accident
    // of the performance. Keep it if another return is cut at the same bar, or
    // if the halves differ plainly.
    const cutsOf = (p: Part) => p.pieces.slice(1).map((x) => x.a - p.a);
    const inner = main.map(cutsOf);
    const calm = (p: Part, k: number) =>
      p.pieces.reduce<Piece[]>((out, x) => {
        const last = out[out.length - 1];
        const echoed = main.some((q, j) => j !== k && q.label === p.label && inner[j].includes(x.a - p.a));
        if (last && last.voice === x.voice && !echoed && distance(last, x) < 1) last.b = x.b;
        else out.push({ ...x });
        return out;
      }, []);
    const ordered = new Map<number, number>();
    const parts = main.map((p, k) => {
      const pieces = calm(p, k);
      if (!ordered.has(p.label)) ordered.set(p.label, ordered.size);
      return {
        a: p.a,
        b: p.b,
        label: ordered.get(p.label)!,
        subs: pieces.length > 1 ? pieces.map((q) => [q.a, q.b]) : null,
      };
    });
    return { parts, novelty, threshold, contrast, edges, distance };
  }

  // An odd-meter bridge can look like half as many bars at the global pulse.
  // Require independent evidence on the faster grid and a real beat at the
  // return. Rebuild bar and beat snaps together with the two adjoining loops.
  type Section = {
    label: string;
    startSec: number;
    endSec: number;
    loopStartSec: number;
    loopEndSec: number;
    bars: number;
    segments: number;
    segmentsPerBar: number;
    bpm: number;
    ownMeter?: boolean;
    subParts?: unknown;
    groups?: number[] | null;
  };
  function oddReturn(
    bridge: Section,
    next: Section,
    fast: number[],
    period: number,
    groups: number[] | null,
    beats: number[],
    downs: number[],
    barSec: number,
  ) {
    if (
      period < 3 ||
      bridge.subParts ||
      next.subParts ||
      next.ownMeter ||
      fast.length < period * 6 ||
      period % 2 === 0
    )
      return null;
    const start = bridge.startSec,
      end = bridge.endSec;
    const step = barSec / next.segmentsPerBar;
    if (Math.abs(fast[0] - start) > 0.2 * step) return null;
    // Pick the nearest complete odd bar, before or after the coarse cut.
    let count = 0;
    for (let i = period; i < fast.length; i += period)
      if (Math.abs(fast[i] - end) < Math.abs(fast[count] - end)) count = i;
    const at = fast[count];
    if (count < 6 * period || Math.abs(at - end) > 0.55 * barSec || next.loopEndSec - at < barSec)
      return null;
    const index = beats.findIndex((t) => Math.abs(t - at) < 0.2 * step);
    if (index < 0) return null;
    const boundary = beats[index];
    if (boundary <= fast[count - 1] || boundary <= start) return null;
    const snaps = fast.slice(0, count);
    snaps[0] = start;
    const returnBars = beats
      .slice(index)
      .filter((t, i) => t < next.endSec - 0.2 * step && i % next.segmentsPerBar === 0);
    const n = Math.round((next.loopEndSec - boundary) / barSec);
    const loopEnd = beats[index + n * next.segmentsPerBar] ?? boundary + n * barSec;
    if (n < 1 || loopEnd > next.endSec + 0.05 || Math.abs(loopEnd - next.loopEndSec) > 0.55 * barSec)
      return null;
    const bpm = (60 * count) / (boundary - start);
    if (bpm < 60 || bpm > 360) return null;
    Object.assign(bridge, {
      ownMeter: true,
      groups,
      bars: count / period,
      segments: count,
      segmentsPerBar: period,
      loopStartSec: start,
      loopEndSec: boundary,
      endSec: boundary,
      bpm,
    });
    Object.assign(next, {
      startSec: boundary,
      loopStartSec: boundary,
      loopEndSec: Math.min(next.endSec, loopEnd),
      bars: n,
      segments: n * next.segmentsPerBar,
      bpm: (60 * n * next.segmentsPerBar) / (Math.min(next.endSec, loopEnd) - boundary),
    });
    return {
      beats: [...beats.filter((t) => t < start - 0.2 * step), ...snaps, ...beats.slice(index)],
      downs: [
        ...downs.filter((t) => t < start - 0.2 * step),
        ...snaps.filter((_, i) => i % period === 0),
        ...returnBars,
        ...downs.filter((t) => t >= next.endSec - 0.2 * step),
      ],
    };
  }
  return { segment, phase, activeBars, oddReturn };
}
