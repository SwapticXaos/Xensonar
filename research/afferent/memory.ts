// Online first-order prediction. Learn only from unambiguous external contacts.
// Relative displacement lets a learned gesture recur in a previously unused register.
import type { Field } from './model';
export class Memory {
  previous = -1;
  last = -1;
  width: number;
  count: Float64Array;
  delay: Float64Array;
  due: Int32Array;
  strength: Float64Array;
  incoming = -1;
  replies = 0;
  calls = 0;
  constructor(
    readonly sites: number,
    readonly cells: number,
    readonly window: number,
  ) {
    this.width = sites * cells;
    this.count = new Float64Array(this.width);
    this.delay = new Float64Array(this.width);
    this.due = new Int32Array(cells).fill(-1);
    this.strength = new Float64Array(cells);
  }
  contact(i: number) {
    if (this.incoming !== i) this.incoming = this.incoming === -1 ? i : -2;
  }
  prepare(t: number, field: Field) {
    const i = this.incoming;
    if (i === -2) this.previous = -1;
    if (i >= 0) {
      const dt = t - this.last;
      if (this.previous >= 0 && dt > 0 && dt <= this.window) {
        const x = this.previous % this.sites,
          offset = x * this.cells;
        const key = (i - this.previous + x + this.cells) % this.cells;
        for (let k = 0; k < this.cells; k++) this.count[offset + k] *= 0.88;
        const j = offset + key;
        this.delay[j] = (this.count[j] * this.delay[j] + dt) / (this.count[j] + 1);
        this.count[j]++;
      }
      this.previous = i;
      this.last = t;
    }
    for (let k = 0; k < this.cells; k++)
      if (this.due[k] === t) {
        if (i === -1) field.touch(k, this.strength[k]);
        else this.due[k] = -1;
      }
  }
  finish(t: number, field: Field, depth: number) {
    for (let i = 0; i < this.cells; i++) {
      const echo = this.due[i] === t;
      if (!field.fire[i] || (!echo && this.incoming !== i)) continue;
      if (echo) this.replies++;
      const x = i % this.sites,
        offset = x * this.cells;
      let sum = 0,
        best = offset;
      for (let j = offset; j < offset + this.cells; j++) {
        sum += this.count[j];
        if (this.count[j] > this.count[best]) best = j;
      }
      const weight = this.count[best];
      if (weight < 1.6 || weight < 0.6 * sum) continue;
      const dest = (i - x + best - offset) % this.cells;
      const amp = ((echo ? this.strength[i] * 0.87 : depth) * weight) / sum;
      if (amp < 0.5) continue;
      this.calls++;
      this.due[dest] = t + Math.round(this.delay[best]);
      this.strength[dest] = amp;
    }
    this.incoming = -1;
  }
}
