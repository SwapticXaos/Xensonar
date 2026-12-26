/**
 * Song Structure Domain Module (Wave Editor / Lab Room).
 *
 * Single musical implementation for:
 *  - Structural similarity, phrase smoothing, repetition profiles, boundary detection,
 *    fine-part labelling (A, B, C ...), and main-part grouping (preserving recurring hooks).
 *  - Chroma key estimation (Krumhansl-Kessler major/minor correlation), clarity tiers,
 *    key distance, and 12-EDO pitch-line tonal agreement.
 *  - Stable part identity and return/variant explanation ("What makes B' a return of B,
 *    and what changed?"), separating analysis evidence from user overrides and
 *    explicitly preserving unknowns and ambiguities.
 *
 * IMPORTANT: `createSongStructureKernel()` MUST remain 100% self-contained with zero
 * references to outer module bindings so `00_song_parts.js` can serialize it directly
 * into a Blob Worker via `Function.prototype.toString()`.
 */

export type KeyClarity = 'clear' | 'likely' | 'unclear';

export interface KeyAlternative {
  readonly name: string;
  readonly score: number;
}

export interface KeyEstimate {
  readonly pc: number;
  readonly root: string;
  readonly minor: boolean;
  readonly name: string;
  readonly score: number;
  readonly clarity: KeyClarity;
  readonly alternatives: readonly KeyAlternative[];
}

export interface KeyChromaTimeline {
  readonly hopSec: number;
  readonly v: readonly number[] | Uint8Array | Float32Array | Float64Array;
}

export interface PartTonalRoot {
  readonly hz: number;
  readonly name: string;
  readonly approx?: boolean;
  readonly cents?: number;
  readonly confidence?: number;
}

export interface PartTonalTuning {
  readonly id: string;
  readonly label: string;
  readonly confidence?: number;
}

export interface PartTonalScale {
  readonly name: string;
  readonly confidence?: number;
  readonly alternatives?: readonly string[];
}

export interface PartTonalSummary {
  readonly startSec?: number;
  readonly endSec?: number;
  readonly fromSec?: number;
  readonly toSec?: number;
  readonly analyzedAt?: number;
  readonly ok: boolean;
  readonly note?: string | null;
  readonly root?: PartTonalRoot | null;
  readonly tuning?: PartTonalTuning | null;
  readonly concertA?: number | null;
  readonly scale?: PartTonalScale | null;
  readonly degrees?: readonly number[] | null;
  readonly degreeCount?: number | null;
  readonly bpm?: number | null;
}

export type TonalAgreement = 'same root' | 'root inside the key' | 'differs' | null;

export interface BoundaryDetectionResult {
  readonly edges: number[];
  readonly novelty: number[];
  readonly threshold: number;
}

export interface FineSongPartSpan {
  a: number;
  b: number;
  label: number;
  subs?: [number, number][] | null;
}

export interface MainSongPartPiece {
  a: number;
  b: number;
  fine: number;
}

export interface MainSongPartSpan {
  a: number;
  b: number;
  label: number;
  pieces: MainSongPartPiece[];
  subs: [number, number][] | null;
}

export interface SongSubPart {
  readonly startSec: number;
  readonly endSec: number;
  readonly loopStartSec?: number;
  readonly loopEndSec?: number;
  readonly bars?: number;
  readonly segments?: number;
  readonly segmentsPerBar?: number;
  readonly bpm?: number | null;
  readonly tag?: string;
  readonly shade?: string;
}

export interface SongPartRecord {
  readonly id?: string;
  readonly index?: number;
  readonly label: string;
  readonly tag?: string;
  readonly name?: string;
  readonly occurrence?: number;
  readonly repeats?: number;
  readonly colorIndex?: number;
  readonly color?: string;
  readonly occColor?: string;
  readonly startSec: number;
  readonly endSec: number;
  readonly loopStartSec?: number;
  readonly loopEndSec?: number;
  readonly bars?: number;
  readonly segments?: number;
  readonly segmentsPerBar?: number;
  readonly groups?: readonly number[] | null;
  readonly bpm?: number | null;
  readonly ownMeter?: boolean;
  readonly edited?: boolean;
  readonly dupGroup?: number;
  readonly cuts?: readonly number[] | null;
  readonly subParts?: readonly SongSubPart[] | null;
}

export interface SongStructureKernel {
  readonly COLORS: readonly string[];
  readonly PC: readonly string[];
  readonly KK: readonly [readonly number[], readonly number[]];
  readonly SAME_LABEL_THRESHOLD: number;
  letter(index: number): string;
  dist(a: ArrayLike<number>, b: ArrayLike<number>): number;
  phraseSmooth(vs: readonly Float64Array[], windowBars: number): Float64Array[];
  distMatrix(vs: readonly ArrayLike<number>[]): Float64Array;
  profileDistance(dm: ArrayLike<number>, barCount: number, diagRadius: number): Float64Array;
  blockMean(
    m: ArrayLike<number>,
    barCount: number,
    a0: number,
    a1: number,
    b0: number,
    b1: number,
    sameBlock: boolean
  ): number;
  neighbourScale(m: ArrayLike<number>, barCount: number): number;
  setScale(scale: number): number;
  getScale(): number;
  relDistance(
    m: ArrayLike<number>,
    barCount: number,
    a0: number,
    a1: number,
    b0: number,
    b1: number,
    scaleOverride?: number
  ): number;
  boundaries(
    m: ArrayLike<number>,
    barCount: number,
    minLen: number,
    barDur?: number,
    kernelSec?: number,
    scaleOverride?: number
  ): BoundaryDetectionResult;
  label(
    m: ArrayLike<number>,
    barCount: number,
    edges: readonly number[],
    minLen: number,
    scaleOverride?: number
  ): FineSongPartSpan[];
  mainParts(
    m: ArrayLike<number>,
    barCount: number,
    fine: readonly FineSongPartSpan[],
    minBars: number,
    scaleOverride?: number
  ): MainSongPartSpan[];
  keyOfChroma(chroma: ArrayLike<number>): KeyEstimate | null;
  keyOfRange(timeline: KeyChromaTimeline | null | undefined, startSec: number, endSec: number): KeyEstimate | null;
  keyDistance(a: KeyEstimate, b: KeyEstimate): number;
  tonalAgreement(key: KeyEstimate | null | undefined, tonal: PartTonalSummary | null | undefined): TonalAgreement;
}

/**
 * Self-contained worker-safe factory.
 * ZERO outer closure or import references — safe to serialize via `.toString()`.
 */
export function createSongStructureKernel(): SongStructureKernel {
  const COLORS: readonly string[] = [
    '#38bdf8',
    '#f472b6',
    '#a3e635',
    '#fbbf24',
    '#a78bfa',
    '#2dd4bf',
    '#fb923c',
    '#f87171',
    '#818cf8',
    '#e879f9',
    '#facc15',
    '#4ade80',
  ];
  const PC: readonly string[] = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const KK: readonly [readonly number[], readonly number[]] = [
    [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
    [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
  ];
  const SAME_LABEL_THRESHOLD = 0.7;

  let currentScale = 0.05;

  function letter(i: number): string {
    return i < 26
      ? String.fromCharCode(65 + i)
      : String.fromCharCode(65 + (i % 26)) + Math.floor(i / 26 + 1);
  }

  function dist(a: ArrayLike<number>, b: ArrayLike<number>): number {
    let s = 0;
    for (let d = 0; d < a.length; d++) {
      const diff = a[d] - b[d];
      s += diff * diff;
    }
    return Math.sqrt(s / a.length);
  }

  function phraseSmooth(vs: readonly Float64Array[], w: number): Float64Array[] {
    if (w <= 1 || vs.length === 0) return vs.slice();
    const B = vs.length;
    const dim = vs[0].length;
    const h = Math.floor(w / 2);
    return vs.map((_, i) => {
      const a = Math.max(0, i - h);
      const b = Math.min(B, a + w);
      const m = new Float64Array(dim);
      for (let j = a; j < b; j++) {
        for (let d = 0; d < dim; d++) m[d] += vs[j][d];
      }
      const count = b - a;
      for (let d = 0; d < dim; d++) m[d] /= count;
      return m;
    });
  }

  function distMatrix(vs: readonly ArrayLike<number>[]): Float64Array {
    const B = vs.length;
    const m = new Float64Array(B * B);
    for (let i = 0; i < B; i++) {
      for (let j = i + 1; j < B; j++) {
        const d = dist(vs[i], vs[j]);
        m[i * B + j] = d;
        m[j * B + i] = d;
      }
    }
    return m;
  }

  function profileDistance(dm: ArrayLike<number>, B: number, L: number): Float64Array {
    const off: number[] = [];
    const step = Math.max(1, Math.floor(B / 60));
    for (let i = 0; i < B; i++) {
      for (let j = i + 1; j < B; j += step) off.push(dm[i * B + j]);
    }
    off.sort((a, b) => a - b);
    const sig = off[Math.floor(off.length / 2)] || 1;
    const S = new Float64Array(B * B);
    for (let i = 0; i < B * B; i++) {
      const d = dm[i] / sig;
      S[i] = Math.exp(-d * d);
    }
    const Sp = new Float64Array(B * B);
    for (let i = 0; i < B; i++) {
      for (let j = 0; j < B; j++) {
        let s = 0;
        let c = 0;
        for (let l = -L; l <= L; l++) {
          const a = i + l;
          const b = j + l;
          if (a < 0 || b < 0 || a >= B || b >= B) continue;
          s += S[a * B + b];
          c++;
        }
        Sp[i * B + j] = s / c;
      }
    }
    const rows: Float64Array[] = [];
    for (let i = 0; i < B; i++) {
      const r = Sp.subarray(i * B, (i + 1) * B);
      let mean = 0;
      for (let k = 0; k < B; k++) mean += r[k];
      mean /= B;
      let q = 0;
      for (let k = 0; k < B; k++) {
        const diff = r[k] - mean;
        q += diff * diff;
      }
      const sd = Math.sqrt(q / B) || 1;
      const z = new Float64Array(B);
      for (let k = 0; k < B; k++) z[k] = (r[k] - mean) / sd;
      rows.push(z);
    }
    const R = new Float64Array(B * B);
    for (let i = 0; i < B; i++) {
      for (let j = i + 1; j < B; j++) {
        let c = 0;
        const a = rows[i];
        const b = rows[j];
        for (let k = 0; k < B; k++) c += a[k] * b[k];
        const d = 1 - c / B;
        R[i * B + j] = d;
        R[j * B + i] = d;
      }
    }
    return R;
  }

  function blockMean(
    m: ArrayLike<number>,
    B: number,
    a0: number,
    a1: number,
    b0: number,
    b1: number,
    same: boolean
  ): number {
    let s = 0;
    let n = 0;
    for (let i = a0; i < a1; i++) {
      for (let j = same ? i + 1 : b0; j < b1; j++) {
        s += m[i * B + j];
        n++;
      }
    }
    return n ? s / n : 0;
  }

  function neighbourScale(m: ArrayLike<number>, B: number): number {
    const v: number[] = [];
    for (let i = 0; i < B; i++) {
      let s = 0;
      let c = 0;
      for (let j = i + 1; j <= Math.min(B - 1, i + 4); j++) {
        s += m[i * B + j];
        c++;
      }
      if (c) v.push(s / c);
    }
    v.sort((a, b) => a - b);
    return v.length ? v[Math.floor(v.length / 2)] : 0.05;
  }

  function setScale(scale: number): number {
    currentScale = Number.isFinite(scale) && scale > 0 ? scale : 0.05;
    return currentScale;
  }

  function getScale(): number {
    return currentScale;
  }

  function relDistance(
    m: ArrayLike<number>,
    B: number,
    a0: number,
    a1: number,
    b0: number,
    b1: number,
    scaleOverride?: number
  ): number {
    const scale = scaleOverride !== undefined ? scaleOverride : currentScale;
    const cross = blockMean(m, B, a0, a1, b0, b1, false);
    const wa = blockMean(m, B, a0, a1, a0, a1, true);
    const wb = blockMean(m, B, b0, b1, b0, b1, true);
    const within = a1 - a0 > 1 && b1 - b0 > 1 ? (wa + wb) / 2 : Math.max(wa, wb);
    return (cross - within) / Math.max(within, scale, 0.05);
  }

  function boundaries(
    m: ArrayLike<number>,
    B: number,
    minLen: number,
    barDur = 2,
    kernelSec = 5,
    scaleOverride?: number
  ): BoundaryDetectionResult {
    const K1 = Math.max(2, Math.min(8, Math.round(kernelSec / barDur)));
    const K2 = Math.max(K1 + 1, Math.min(16, 2 * K1));
    const nov = new Float64Array(B);
    for (let i = 2; i <= B - 2; i++) {
      let s = 0;
      let c = 0;
      for (const K of [K1, K2]) {
        const k = Math.min(K, i, B - i);
        if (k < 2 || (K === K2 && k < Math.ceil(K2 * 0.6))) continue;
        s += relDistance(m, B, i - k, i, i, i + k, scaleOverride);
        c++;
      }
      nov[i] = c ? s / c : 0;
    }
    const sorted = Array.from(nov.slice(2, B - 1)).sort((x, y) => x - y);
    const med = sorted[Math.floor(sorted.length / 2)] ?? 0;
    const mad =
      sorted
        .map((v) => Math.abs(v - med))
        .sort((x, y) => x - y)[Math.floor(sorted.length / 2)] ?? 0;
    let top = -Infinity;
    for (let i = 0; i < B; i++) if (nov[i] > top) top = nov[i];
    if (!Number.isFinite(top)) top = 0;
    const thr = Math.max(0.15, Math.min(med + mad, 0.45 * top));
    const cand: number[] = [];
    for (let i = 2; i <= B - 2; i++) {
      const v = nov[i];
      if (v < thr) continue;
      let peak = true;
      for (let j = Math.max(1, i - minLen + 1); j <= Math.min(B - 1, i + minLen - 1); j++) {
        if (nov[j] > v || (nov[j] === v && j < i)) {
          peak = false;
          break;
        }
      }
      if (peak) cand.push(i);
    }
    const out: number[] = [0];
    for (const i of cand) {
      if (i - out[out.length - 1] >= minLen && B - i >= minLen) out.push(i);
    }
    out.push(B);
    return { edges: out, novelty: Array.from(nov), threshold: thr };
  }

  function label(
    m: ArrayLike<number>,
    B: number,
    edges: readonly number[],
    minLen: number,
    scaleOverride?: number
  ): FineSongPartSpan[] {
    let parts: FineSongPartSpan[] = [];
    for (let i = 0; i + 1 < edges.length; i++) {
      parts.push({ a: edges[i], b: edges[i + 1], label: 0 });
    }
    const groups: FineSongPartSpan[][] = [];
    const assign = (): void => {
      groups.length = 0;
      for (const p of parts) {
        let best = -1;
        let bd = Infinity;
        groups.forEach((g, gi) => {
          let w = 0;
          let d = 0;
          for (const q of g) {
            const L = q.b - q.a;
            d += L * relDistance(m, B, p.a, p.b, q.a, q.b, scaleOverride);
            w += L;
          }
          d /= w;
          if (d < bd) {
            bd = d;
            best = gi;
          }
        });
        if (best >= 0 && bd < SAME_LABEL_THRESHOLD) {
          p.label = best;
          groups[best].push(p);
        } else {
          p.label = groups.length;
          groups.push([p]);
        }
      }
    };
    assign();
    const merge = (): void => {
      const out: FineSongPartSpan[] = [];
      for (const p of parts) {
        const last = out[out.length - 1];
        if (last && last.label === p.label) {
          last.subs = [...(last.subs ?? [[last.a, last.b]]), ...(p.subs ?? [[p.a, p.b]])];
          last.b = p.b;
        } else {
          out.push({ ...p });
        }
      }
      parts = out;
    };
    merge();
    for (let guard = 0; guard < B; guard++) {
      const i = parts.findIndex((p) => p.b - p.a < minLen);
      if (i < 0 || parts.length < 2) break;
      const L = parts[i - 1];
      const R = parts[i + 1];
      const p = parts[i];
      const dl = L ? relDistance(m, B, p.a, p.b, L.a, L.b, scaleOverride) : Infinity;
      const dr = R ? relDistance(m, B, p.a, p.b, R.a, R.b, scaleOverride) : Infinity;
      if (dl <= dr && L) {
        L.subs = [...(L.subs ?? [[L.a, L.b]]), [p.a, p.b]];
        L.b = p.b;
      } else if (R) {
        R.subs = [[p.a, p.b], ...(R.subs ?? [[R.a, R.b]])];
        R.a = p.a;
      }
      parts.splice(i, 1);
      assign();
      merge();
    }
    const order = new Map<number, number>();
    for (const p of parts) {
      if (!order.has(p.label)) order.set(p.label, order.size);
      p.label = order.get(p.label) ?? 0;
    }
    return parts;
  }

  function mainParts(
    m: ArrayLike<number>,
    B: number,
    fine: readonly FineSongPartSpan[],
    minBars: number,
    scaleOverride?: number
  ): MainSongPartSpan[] {
    const main: MainSongPartSpan[] = fine.map((p) => ({
      a: p.a,
      b: p.b,
      label: p.label,
      pieces: (p.subs ?? [[p.a, p.b]]).map(([a, b]) => ({ a, b, fine: p.label })),
      subs: null,
    }));
    const count = new Map<number, number>();
    for (const p of fine) count.set(p.label, (count.get(p.label) ?? 0) + 1);
    const recurring = (p: MainSongPartSpan): boolean =>
      p.pieces.some((q) => (count.get(q.fine) ?? 0) > 1);
    for (let guard = 0; guard < B && main.length > 1; guard++) {
      let i = -1;
      let len = Infinity;
      main.forEach((p, k) => {
        const L = p.b - p.a;
        if (L < minBars && L < len && !recurring(p)) {
          len = L;
          i = k;
        }
      });
      if (i < 0) break;
      const p = main[i];
      const L = main[i - 1];
      const R = main[i + 1];
      const dl = L ? relDistance(m, B, p.a, p.b, L.a, L.b, scaleOverride) : Infinity;
      const dr = R ? relDistance(m, B, p.a, p.b, R.a, R.b, scaleOverride) : Infinity;
      if (dl <= dr && L) {
        L.b = p.b;
        L.pieces.push(...p.pieces);
      } else if (R) {
        R.a = p.a;
        R.pieces.unshift(...p.pieces);
      }
      main.splice(i, 1);
    }
    for (const p of main) {
      const w = new Map<number, number>();
      for (const q of p.pieces) w.set(q.fine, (w.get(q.fine) ?? 0) + (q.b - q.a));
      const ranked = Array.from(w.entries()).sort((x, y) => y[1] - x[1] || x[0] - y[0]);
      p.label = ranked[0][0];
    }
    const out: MainSongPartSpan[] = [];
    for (const p of main) {
      const last = out[out.length - 1];
      if (last && last.label === p.label) {
        last.b = p.b;
        last.pieces.push(...p.pieces);
      } else {
        out.push(p);
      }
    }
    const order = new Map<number, number>();
    for (const p of out) {
      if (!order.has(p.label)) order.set(p.label, order.size);
      p.label = order.get(p.label) ?? 0;
      p.subs = p.pieces.length > 1 ? p.pieces.map((q) => [q.a, q.b]) : null;
    }
    return out;
  }

  function keyOfChroma(c: ArrayLike<number>): KeyEstimate | null {
    let total = 0;
    for (let i = 0; i < c.length; i++) total += c[i];
    if (!(total > 0)) return null;
    const corr = (a: ArrayLike<number>, b: readonly number[]): number => {
      let ma = 0;
      let mb = 0;
      for (let i = 0; i < 12; i++) {
        ma += a[i];
        mb += b[i];
      }
      ma /= 12;
      mb /= 12;
      let s = 0;
      let x = 0;
      let y = 0;
      for (let i = 0; i < 12; i++) {
        const da = a[i] - ma;
        const db = b[i] - mb;
        s += da * db;
        x += da * da;
        y += db * db;
      }
      return x > 0 && y > 0 ? s / Math.sqrt(x * y) : 0;
    };
    const all: { pc: number; minor: boolean; name: string; score: number }[] = [];
    for (let r = 0; r < 12; r++) {
      for (let m = 0; m < 2; m++) {
        const p = KK[m];
        const rotated: number[] = [];
        for (let i = 0; i < 12; i++) rotated.push(p[(i - r + 12) % 12]);
        all.push({
          pc: r,
          minor: !!m,
          name: PC[r] + (m ? ' minor' : ' major'),
          score: corr(c, rotated),
        });
      }
    }
    all.sort((a, b) => b.score - a.score);
    const best = all[0];
    const r2 = (v: number): number => Math.round(v * 100) / 100;
    const clarity: KeyClarity =
      best.score >= 0.72 ? 'clear' : best.score >= 0.55 ? 'likely' : 'unclear';
    return {
      pc: best.pc,
      root: PC[best.pc],
      minor: best.minor,
      name: best.name,
      score: r2(best.score),
      clarity,
      alternatives: all.slice(1, 3).map((a) => ({ name: a.name, score: r2(a.score) })),
    };
  }

  function keyOfRange(
    tl: KeyChromaTimeline | null | undefined,
    a: number,
    b: number
  ): KeyEstimate | null {
    if (!tl || !tl.v || !tl.v.length) return null;
    const h = tl.hopSec || 1;
    const n = tl.v.length / 12;
    const c = new Float64Array(12);
    let k = 0;
    for (let i = Math.max(0, Math.floor(a / h)); i < Math.min(n, Math.ceil(b / h)); i++) {
      for (let q = 0; q < 12; q++) c[q] += tl.v[i * 12 + q];
      k++;
    }
    return k ? keyOfChroma(Array.from(c)) : null;
  }

  function keyDistance(a: KeyEstimate, b: KeyEstimate): number {
    const stepsA = a.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const stepsB = b.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const setB = new Set<number>(stepsB.map((d) => (d + b.pc) % 12));
    let d = 0;
    for (const step of stepsA) {
      if (!setB.has((step + a.pc) % 12)) d++;
    }
    return d;
  }

  function tonalAgreement(
    key: KeyEstimate | null | undefined,
    tonal: PartTonalSummary | null | undefined
  ): TonalAgreement {
    if (!key || !tonal || !tonal.ok || !tonal.tuning || tonal.tuning.id !== '12-EDO' || !tonal.root) {
      return null;
    }
    const pc = PC.indexOf(String(tonal.root.name).replace(/-?\d+$/, ''));
    if (pc < 0) return null;
    if (pc === key.pc) return 'same root';
    const steps = key.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const set = steps.map((d) => (d + key.pc) % 12);
    return set.includes(pc) ? 'root inside the key' : 'differs';
  }

  return Object.freeze({
    COLORS,
    PC,
    KK,
    SAME_LABEL_THRESHOLD,
    letter,
    dist,
    phraseSmooth,
    distMatrix,
    profileDistance,
    blockMean,
    neighbourScale,
    setScale,
    getScale,
    relDistance,
    boundaries,
    label,
    mainParts,
    keyOfChroma,
    keyOfRange,
    keyDistance,
    tonalAgreement,
  });
}

const DEFAULT_KERNEL = createSongStructureKernel();

export const SONG_PART_COLORS = DEFAULT_KERNEL.COLORS;
export const PITCH_CLASS_NAMES = DEFAULT_KERNEL.PC;
export const KRUMHANSL_KESSLER_PROFILES = DEFAULT_KERNEL.KK;
export const SAME_LABEL_THRESHOLD = DEFAULT_KERNEL.SAME_LABEL_THRESHOLD;

export const partLetter = DEFAULT_KERNEL.letter;
export const featureDistance = DEFAULT_KERNEL.dist;
export const phraseSmooth = DEFAULT_KERNEL.phraseSmooth;
export const distMatrix = DEFAULT_KERNEL.distMatrix;
export const profileDistance = DEFAULT_KERNEL.profileDistance;
export const blockMean = DEFAULT_KERNEL.blockMean;
export const neighbourScale = DEFAULT_KERNEL.neighbourScale;
export const relDistance = DEFAULT_KERNEL.relDistance;
export const detectPartBoundaries = DEFAULT_KERNEL.boundaries;
export const labelFineParts = DEFAULT_KERNEL.label;
export const groupMainParts = DEFAULT_KERNEL.mainParts;
export const keyOfChroma = DEFAULT_KERNEL.keyOfChroma;
export const keyOfRange = DEFAULT_KERNEL.keyOfRange;
export const keyDistance = DEFAULT_KERNEL.keyDistance;
export const tonalAgreement = DEFAULT_KERNEL.tonalAgreement;

/* -------------------------------------------------------------------------- */
/* Structured Return / Variant Identity ("What makes B' a return of B?")      */
/* -------------------------------------------------------------------------- */

export type PartChangeKind =
  | 'bar-count'
  | 'meter'
  | 'own-meter'
  | 'key-shift'
  | 'tonal-shift'
  | 'subdivisions'
  | 'duration'
  | 'exact-duplicate'
  | 'user-relabelled';

export type PartIdentitySource = 'analysis' | 'analysis-with-user-edits' | 'user-override';

export type PartRelationKind =
  | 'initial-statement'
  | 'exact-duplicate'
  | 'exact-return'
  | 'returning-variant'
  | 'user-relabelled-return';

export type PartRelationAmbiguity =
  | 'unclear-key'
  | 'missing-chroma'
  | 'missing-tonal'
  | 'borderline-similarity'
  | 'non-12-edo-tonal-unmapped';

export interface PartKeyComparison {
  readonly targetKey: KeyEstimate | null;
  readonly referenceKey: KeyEstimate | null;
  readonly distance: number | null;
  readonly shifted: boolean;
}

export interface PartTonalComparison {
  readonly targetTonal: PartTonalSummary | null;
  readonly referenceTonal: PartTonalSummary | null;
  readonly targetAgreement: TonalAgreement;
  readonly referenceAgreement: TonalAgreement;
  readonly shifted: boolean;
}

export interface PartMeterComparison {
  readonly targetBars: number | null;
  readonly referenceBars: number | null;
  readonly barDelta: number | null;
  readonly targetSegmentsPerBar: number | null;
  readonly referenceSegmentsPerBar: number | null;
  readonly targetOwnMeter: boolean;
  readonly referenceOwnMeter: boolean;
  readonly targetDurationSec: number;
  readonly referenceDurationSec: number;
  readonly durationDeltaSec: number;
}

export interface SongPartReturnAnalysisEvidence {
  readonly sameFamilyLetter: boolean;
  readonly relativeDistance: number | null;
  readonly similarityThreshold: number;
  readonly withinSimilarityThreshold: boolean | null;
  readonly keyComparison: PartKeyComparison | null;
  readonly tonalComparison: PartTonalComparison | null;
  readonly meterComparison: PartMeterComparison | null;
}

export interface SongPartUserOverride {
  readonly edited: boolean;
  readonly labelOverridden: boolean;
  readonly analysisLabel: string | null;
  readonly customName: string | null;
  readonly customColor: boolean;
  readonly manualCutsCount: number | null;
}

export interface SongPartReturnRelation {
  readonly partId: string;
  readonly partIndex: number;
  readonly label: string;
  readonly tag: string;
  readonly occurrence: number;
  readonly relationKind: PartRelationKind;
  readonly identitySource: PartIdentitySource;
  readonly isReturn: boolean;
  readonly isExactDuplicate: boolean;
  readonly dupGroup: number | null;
  readonly returnsFromId: string | null;
  readonly returnsFromIndex: number | null;
  readonly returnsFromTag: string | null;
  readonly analysisEvidence: SongPartReturnAnalysisEvidence;
  readonly userOverride: SongPartUserOverride;
  readonly changes: readonly PartChangeKind[];
  readonly ambiguities: readonly PartRelationAmbiguity[];
  readonly unknowns: readonly string[];
}

export interface DescribePartReturnOptions {
  /** Optional explicit reference part ID (defaults to earliest prior part in the same family/dupGroup). */
  readonly referencePartId?: string;
  /** Optional chroma timeline from song-parts analysis for key comparison. */
  readonly keyChroma?: KeyChromaTimeline | null;
  /** Optional pre-computed relative energy distance between target and reference. */
  readonly relativeDistance?: number | null;
  /** Optional original analysis-assigned letter before a user override. */
  readonly analysisLabel?: string | null;
  /** Whether the user customized the kind color. */
  readonly customColor?: boolean;
  /** Optional map of pitch-line tonal summaries keyed by stablePartId(part, index). */
  readonly tonalByPartId?: Readonly<Record<string, PartTonalSummary | null | undefined>>;
}

export function stablePartId(part: SongPartRecord, fallbackIndex = 0): string {
  if (typeof part.id === 'string' && part.id.trim().length > 0) return part.id.trim();
  const idx = Number.isInteger(part.index) ? (part.index as number) : fallbackIndex;
  const sMs = Math.round((Number(part.startSec) || 0) * 1000);
  const eMs = Math.round((Number(part.endSec) || 0) * 1000);
  return `part:${idx}:${part.label || 'A'}:${sMs}-${eMs}`;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function subdivisionCount(part: SongPartRecord): number {
  if (Array.isArray(part.cuts)) return part.cuts.length + 1;
  if (Array.isArray(part.subParts) && part.subParts.length > 0) return part.subParts.length;
  return 1;
}

function resolvePartIndex(
  parts: readonly SongPartRecord[],
  partOrId: string | number | SongPartRecord
): number {
  if (typeof partOrId === 'number') {
    return partOrId >= 0 && partOrId < parts.length ? partOrId : -1;
  }
  if (typeof partOrId === 'string') {
    const byId = parts.findIndex((p, i) => stablePartId(p, i) === partOrId || p.id === partOrId);
    if (byId >= 0) return byId;
    return parts.findIndex((p) => p.tag === partOrId);
  }
  const byRef = parts.indexOf(partOrId);
  if (byRef >= 0) return byRef;
  const targetId = stablePartId(partOrId, partOrId.index ?? 0);
  return parts.findIndex((p, i) => stablePartId(p, i) === targetId);
}

/**
 * Explains whether a song part is an initial statement, an exact duplicate, an exact return,
 * a returning variant (e.g. B' returning from B), or a user-relabelled return — and enumerates
 * what changed, what came from analysis vs. user override, and what remains ambiguous or unknown.
 */
export function describePartReturn(
  parts: readonly SongPartRecord[],
  targetPartOrId: string | number | SongPartRecord,
  options: DescribePartReturnOptions = {}
): SongPartReturnRelation | null {
  const targetIndex = resolvePartIndex(parts, targetPartOrId);
  if (targetIndex < 0) return null;

  const target = parts[targetIndex];
  const targetId = stablePartId(target, targetIndex);
  const targetTag = target.tag || target.label;

  let occurrence = 0;
  for (let i = 0; i <= targetIndex; i++) {
    if (parts[i].label === target.label) occurrence++;
  }
  if (Number.isInteger(target.occurrence) && (target.occurrence as number) > 0) {
    occurrence = target.occurrence as number;
  }

  let referenceIndex = -1;
  if (options.referencePartId) {
    referenceIndex = resolvePartIndex(parts, options.referencePartId);
    if (referenceIndex === targetIndex) referenceIndex = -1;
  }
  if (referenceIndex < 0 && target.dupGroup != null) {
    referenceIndex = parts.findIndex(
      (p, i) => i < targetIndex && p.dupGroup != null && p.dupGroup === target.dupGroup
    );
  }
  if (referenceIndex < 0) {
    referenceIndex = parts.findIndex((p, i) => i < targetIndex && p.label === target.label);
  }

  const reference = referenceIndex >= 0 ? parts[referenceIndex] : null;
  const referenceId = reference ? stablePartId(reference, referenceIndex) : null;
  const referenceTag = reference ? reference.tag || reference.label : null;

  const analysisLabel = options.analysisLabel ?? null;
  const labelOverridden = Boolean(analysisLabel && analysisLabel !== target.label);
  const userEdited = Boolean(target.edited);
  const identitySource: PartIdentitySource = labelOverridden
    ? 'user-override'
    : userEdited
      ? 'analysis-with-user-edits'
      : 'analysis';

  const relDist =
    typeof options.relativeDistance === 'number' && Number.isFinite(options.relativeDistance)
      ? round3(options.relativeDistance)
      : null;

  const ambiguities: PartRelationAmbiguity[] = [];
  const changes: PartChangeKind[] = [];
  const unknowns: string[] = [
    'performance-tuning-not-established-by-recording',
    'authorial-intent-not-observable',
  ];

  if (relDist !== null && relDist >= 0.55 && relDist < 0.85) {
    ambiguities.push('borderline-similarity');
  }

  const hasChroma = Boolean(options.keyChroma && options.keyChroma.v && options.keyChroma.v.length > 0);
  const targetKey = hasChroma ? keyOfRange(options.keyChroma, target.startSec, target.endSec) : null;
  const referenceKey =
    hasChroma && reference
      ? keyOfRange(options.keyChroma, reference.startSec, reference.endSec)
      : null;

  let keyComparison: PartKeyComparison | null = null;
  if (!hasChroma) {
    ambiguities.push('missing-chroma');
  } else if (reference) {
    const distance = targetKey && referenceKey ? keyDistance(targetKey, referenceKey) : null;
    const targetClear = Boolean(targetKey && targetKey.clarity !== 'unclear');
    const referenceClear = Boolean(referenceKey && referenceKey.clarity !== 'unclear');
    if (!targetClear || !referenceClear) {
      ambiguities.push('unclear-key');
    }
    const shifted = Boolean(
      targetClear &&
        referenceClear &&
        targetKey &&
        referenceKey &&
        targetKey.pc !== referenceKey.pc &&
        distance !== null &&
        distance >= 2
    );
    keyComparison = { targetKey, referenceKey, distance, shifted };
    if (shifted) changes.push('key-shift');
  }

  const targetTonal = options.tonalByPartId?.[targetId] ?? null;
  const referenceTonal = referenceId ? (options.tonalByPartId?.[referenceId] ?? null) : null;
  let tonalComparison: PartTonalComparison | null = null;

  if (!targetTonal || (reference && !referenceTonal)) {
    ambiguities.push('missing-tonal');
    unknowns.push('pitch-line-tonal-not-analyzed');
  } else {
    const targetAgreement = tonalAgreement(targetKey, targetTonal);
    const referenceAgreement = tonalAgreement(referenceKey, referenceTonal);
    const non12 =
      (targetTonal.ok && targetTonal.tuning && targetTonal.tuning.id !== '12-EDO') ||
      (referenceTonal &&
        referenceTonal.ok &&
        referenceTonal.tuning &&
        referenceTonal.tuning.id !== '12-EDO');
    if (non12) {
      ambiguities.push('non-12-edo-tonal-unmapped');
    }
    const shifted = Boolean(
      referenceTonal &&
        targetTonal.ok &&
        referenceTonal.ok &&
        targetTonal.root &&
        referenceTonal.root &&
        targetTonal.root.name !== referenceTonal.root.name
    );
    tonalComparison = {
      targetTonal,
      referenceTonal,
      targetAgreement,
      referenceAgreement,
      shifted,
    };
    if (shifted) changes.push('tonal-shift');
  }

  let meterComparison: PartMeterComparison | null = null;
  const targetDur = round3(Math.max(0, target.endSec - target.startSec));
  if (reference) {
    const referenceDur = round3(Math.max(0, reference.endSec - reference.startSec));
    const targetBars = Number.isFinite(target.bars) ? (target.bars as number) : null;
    const referenceBars = Number.isFinite(reference.bars) ? (reference.bars as number) : null;
    const targetSpb = Number.isFinite(target.segmentsPerBar)
      ? (target.segmentsPerBar as number)
      : null;
    const referenceSpb = Number.isFinite(reference.segmentsPerBar)
      ? (reference.segmentsPerBar as number)
      : null;
    const barDelta =
      targetBars !== null && referenceBars !== null ? targetBars - referenceBars : null;
    const durationDeltaSec = round3(targetDur - referenceDur);

    meterComparison = {
      targetBars,
      referenceBars,
      barDelta,
      targetSegmentsPerBar: targetSpb,
      referenceSegmentsPerBar: referenceSpb,
      targetOwnMeter: Boolean(target.ownMeter),
      referenceOwnMeter: Boolean(reference.ownMeter),
      targetDurationSec: targetDur,
      referenceDurationSec: referenceDur,
      durationDeltaSec,
    };

    if (barDelta !== null && barDelta !== 0) changes.push('bar-count');
    if (targetSpb !== null && referenceSpb !== null && targetSpb !== referenceSpb) {
      changes.push('meter');
    }
    if (Boolean(target.ownMeter) !== Boolean(reference.ownMeter)) {
      changes.push('own-meter');
    }
    if (subdivisionCount(target) !== subdivisionCount(reference)) {
      changes.push('subdivisions');
    }
    if (Math.abs(durationDeltaSec) > 0.25 && !changes.includes('bar-count')) {
      changes.push('duration');
    }
  }

  const isExactDuplicate = Boolean(
    reference && target.dupGroup != null && reference.dupGroup === target.dupGroup
  );
  if (isExactDuplicate) changes.push('exact-duplicate');
  if (labelOverridden) changes.push('user-relabelled');

  const structuralChanges = changes.filter(
    (c) => c !== 'exact-duplicate' && c !== 'user-relabelled'
  );
  let relationKind: PartRelationKind;
  if (!reference) {
    relationKind = 'initial-statement';
  } else if (labelOverridden) {
    relationKind = 'user-relabelled-return';
  } else if (isExactDuplicate && structuralChanges.length === 0) {
    relationKind = 'exact-duplicate';
  } else if (structuralChanges.length > 0) {
    relationKind = 'returning-variant';
  } else {
    relationKind = 'exact-return';
  }

  return {
    partId: targetId,
    partIndex: targetIndex,
    label: target.label,
    tag: targetTag,
    occurrence,
    relationKind,
    identitySource,
    isReturn: Boolean(reference),
    isExactDuplicate,
    dupGroup: target.dupGroup ?? null,
    returnsFromId: referenceId,
    returnsFromIndex: referenceIndex >= 0 ? referenceIndex : null,
    returnsFromTag: referenceTag,
    analysisEvidence: {
      sameFamilyLetter: Boolean(reference && reference.label === target.label),
      relativeDistance: relDist,
      similarityThreshold: SAME_LABEL_THRESHOLD,
      withinSimilarityThreshold: relDist !== null ? relDist < SAME_LABEL_THRESHOLD : null,
      keyComparison,
      tonalComparison,
      meterComparison,
    },
    userOverride: {
      edited: userEdited,
      labelOverridden,
      analysisLabel,
      customName: target.name ?? null,
      customColor: Boolean(options.customColor),
      manualCutsCount: Array.isArray(target.cuts) ? target.cuts.length : null,
    },
    changes,
    ambiguities,
    unknowns,
  };
}
