/**
 * Exact, context-independent transfer data. Values are borrowed read-only:
 * WaveShaperNode copies its input curve; callers must not mutate the bank.
 * Hits only read the Map. A preallocated FIFO ring bounds misses without
 * string keys, per-hit LRU churn, or a freshly allocated iterator/closure.
 */
export class BoundedNumberCurveCache {
  private readonly entries = new Map<number, Float32Array<ArrayBuffer>>();
  private readonly keys: Float64Array;
  private cursor = 0;

  constructor(
    private readonly capacity: number,
    private readonly build: (amount: number) => Float32Array<ArrayBuffer>,
  ) {
    if (!Number.isSafeInteger(capacity) || capacity < 1) throw new RangeError('Invalid curve cache capacity');
    this.keys = new Float64Array(capacity);
  }

  get(amount: number): Float32Array<ArrayBuffer> {
    // Preserve invalid-input and signed-zero behavior rather than caching it.
    if (!Number.isFinite(amount) || Object.is(amount, -0)) return this.build(amount);
    const existing = this.entries.get(amount);
    if (existing !== undefined) return existing;
    const curve = this.build(amount);
    // A failed build changes neither resident entries nor replacement order.
    if (this.entries.size === this.capacity) this.entries.delete(this.keys[this.cursor]);
    this.keys[this.cursor] = amount;
    this.cursor = (this.cursor + 1) % this.capacity;
    this.entries.set(amount, curve);
    return curve;
  }

  get size(): number { return this.entries.size; }
}
