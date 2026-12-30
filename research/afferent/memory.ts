import type { Field } from './model';

// [relative history, relative destination, support, mean outgoing ticks, mean incoming ticks]
type Edge = [number, number, number, number, number];
export type Imprint = { version: 1; sites: number; cells: number; edges: Edge[] };

// Only transitions are portable. Pending impulses, sensor state and audio never cross takes.
export function readImprint(value: unknown, sites: number, cells: number): Imprint {
  const data = value as Imprint;
  const invalid = () => new Error('Ungültige Prägung');
  if (
    data?.version !== 1 ||
    data.cells !== cells ||
    data.sites !== sites ||
    !Array.isArray(data.edges) ||
    !data.edges.length ||
    data.edges.length > 1024
  )
    throw invalid();
  const seen = new Set<number>();
  for (const e of data.edges) {
    if (!Array.isArray(e) || e.length !== 5 || !e.every(Number.isFinite)) throw invalid();
    const [key, dest, count, delay, pace] = e;
    if (
      !Number.isInteger(key) ||
      key < 0 ||
      key >= sites * (cells + 1) ||
      !Number.isInteger(dest) ||
      dest < 0 ||
      dest >= cells ||
      count <= 0 ||
      count > 9 ||
      delay < 1 ||
      delay > 48 ||
      pace < 0 ||
      pace > 48 ||
      (key >= sites && pace < 1) ||
      seen.has(key * cells + dest)
    )
      throw invalid();
    seen.add(key * cells + dest);
  }
  return data;
}

// Index first by current position, then optionally by the previous contact
// relative to the current lane. Storage is bounded for the 8 s worklet window.
class Transitions {
  offsets: Int32Array;
  keys: Uint16Array;
  weight: Float64Array;
  delay: Float64Array;
  pace: Float64Array;
  size = 0;
  winner = -1;
  share = 0;
  constructor(
    readonly sites: number,
    readonly cells: number,
    seed?: Imprint,
  ) {
    this.offsets = new Int32Array(sites * (cells + 1)).fill(-1);
    // One first-order row per site and at most one new pair per external tick.
    const capacity = seed ? seed.edges.length : sites + 512;
    this.keys = new Uint16Array(capacity);
    this.weight = new Float64Array(cells * capacity);
    this.delay = new Float64Array(cells * capacity);
    this.pace = new Float64Array(cells * capacity);
    if (seed)
      for (const [key, dest, w, d, p] of seed.edges) {
        const j = this.reserve(key) + dest;
        this.weight[j] = w;
        this.delay[j] = d;
        this.pace[j] = p;
      }
  }
  reserve(key: number) {
    if (this.offsets[key] >= 0) return this.offsets[key];
    if (this.size >= this.keys.length) return -1;
    this.keys[this.size] = key;
    return (this.offsets[key] = this.size++ * this.cells);
  }
  observe(key: number, dest: number, delay: number, pace: number) {
    const offset = this.reserve(key);
    if (offset < 0) return;
    for (let k = 0; k < this.cells; k++) this.weight[offset + k] *= 0.88;
    const j = offset + dest,
      w = this.weight[j];
    this.delay[j] += (delay - this.delay[j]) / (1 + w);
    this.pace[j] += (pace - this.pace[j]) / (1 + w);
    this.weight[j]++;
  }
  choose(key: number) {
    const offset = this.offsets[key];
    if (offset < 0) return false;
    let best = offset,
      sum = 0;
    for (let j = offset; j < offset + this.cells; j++) {
      sum += this.weight[j];
      if (this.weight[j] > this.weight[best]) best = j;
    }
    if (this.weight[best] < 1.6 || this.weight[best] < 0.6 * sum) return false;
    this.winner = best;
    this.share = this.weight[best] / sum;
    return true;
  }
  export(): Imprint {
    const edges: Edge[] = [];
    for (let j = 0; j < this.size * this.cells; j++)
      if (this.weight[j] > 0) {
        edges.push([
          this.keys[Math.floor(j / this.cells)],
          j % this.cells,
          this.weight[j],
          this.delay[j],
          this.pace[j],
        ]);
      }
    return { version: 1, sites: this.sites, cells: this.cells, edges };
  }
}

export class Memory {
  previous = -1;
  last = -1;
  context = -1;
  interval = 0;
  table: Transitions;
  due: Int32Array;
  strength: Float64Array;
  from: Int32Array;
  sent: Int32Array;
  order: Uint8Array;
  // Snapshot simultaneous arrivals before writing any new deadlines.
  arrivalFrom: Int32Array;
  arrivalSent: Int32Array;
  arrivalStrength: Float64Array;
  incoming = -1;
  replies = 0;
  calls = 0;
  contextual = 0;
  // At most one modal exchange at a time. Strongest proposal wins a tie by scan order.
  proposal = -1;
  mark: Uint8Array;
  constructor(
    readonly sites: number,
    readonly cells: number,
    readonly window: number,
    readonly pairs = true,
    readonly follow = 0,
    readonly seed?: Imprint,
  ) {
    this.mark = new Uint8Array(cells);
    this.arrivalFrom = new Int32Array(cells);
    this.arrivalSent = new Int32Array(cells);
    this.arrivalStrength = new Float64Array(cells);
    this.table = new Transitions(sites, cells, seed);
    this.due = new Int32Array(cells).fill(-1);
    this.strength = new Float64Array(cells);
    this.from = new Int32Array(cells);
    this.sent = new Int32Array(cells);
    this.order = new Uint8Array(cells);
  }
  contact(i: number) {
    if (this.incoming !== i) this.incoming = this.incoming === -1 ? i : -2;
  }
  relative(origin: number, dest: number) {
    return (dest - origin + (origin % this.sites) + this.cells) % this.cells;
  }
  history(prev: number, current: number) {
    return this.sites + (current % this.sites) + this.sites * this.relative(current, prev);
  }
  prepare(t: number, field: Field, resonanceOnly = false) {
    const i = this.incoming;
    if (i === -2) {
      this.previous = -1;
      this.context = -1;
    }
    if (i >= 0) {
      const dt = t - this.last;
      if (this.previous >= 0 && dt > 0 && dt <= this.window) {
        if (!this.seed) {
          const dest = this.relative(this.previous, i);
          this.table.observe(this.previous % this.sites, dest, dt, 0);
          if (this.context >= 0) this.table.observe(this.context, dest, dt, this.interval);
        }
        this.context = this.history(this.previous, i);
        this.interval = dt;
      } else this.context = -1;
      this.previous = i;
      this.last = t;
    }
    for (let k = 0; k < this.cells; k++)
      if (this.due[k] === t) {
        if (i === -1 && !resonanceOnly) field.touch(k, this.strength[k]);
        else this.due[k] = -1;
      }
  }
  finish(t: number, field: Field, depth: number) {
    this.proposal = -1;
    this.mark.fill(0);
    for (let i = 0; i < this.cells; i++)
      if (this.due[i] === t && field.fire[i]) {
        this.mark[i] = this.order[i];
        this.arrivalFrom[i] = this.from[i];
        this.arrivalSent[i] = this.sent[i];
        this.arrivalStrength[i] = this.strength[i];
      }
    for (let i = 0; i < this.cells; i++) {
      const echo = this.mark[i] !== 0;
      if (!field.fire[i] || (!echo && this.incoming !== i)) continue;
      if (echo) {
        this.replies++;
        if (this.mark[i] === 2) this.contextual++;
      }
      const x = i % this.sites;
      const key = echo ? this.history(this.arrivalFrom[i], i) : this.context;
      const pair = this.pairs && key >= 0 && this.table.choose(key);
      if (!pair && !this.table.choose(x)) continue;
      const j = this.table.winner;
      const dest = (i - x + (j % this.cells)) % this.cells;
      const amp = (echo ? this.arrivalStrength[i] * 0.87 : depth) * this.table.share;
      if (amp < 0.5) continue;
      // A predicted contact can recall a suffix but can never strengthen a transition.
      const dt = echo ? t - this.arrivalSent[i] : this.interval;
      const rate = pair ? Math.max(0.5, Math.min(2, dt / this.table.pace[j])) : 1;
      const delay = this.table.delay[j] * (1 + this.follow * (rate - 1));
      // Resolve simultaneous proposals for one destination by strength.
      if (this.sent[dest] === t && this.due[dest] > t && this.strength[dest] >= amp) continue;
      this.calls++;
      this.from[dest] = i;
      this.sent[dest] = t;
      this.order[dest] = pair ? 2 : 1;
      this.due[dest] = t + Math.max(1, Math.round(delay));
      this.strength[dest] = amp;
      if (this.proposal < 0 || amp > this.strength[this.proposal]) this.proposal = dest;
    }
    this.incoming = -1;
  }
}
