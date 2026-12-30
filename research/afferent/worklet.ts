import type { Imprint } from './memory';
import { Instrument, type Params, type Touch } from './model';
declare const sampleRate: number;
declare class AudioWorkletProcessor {
  port: MessagePort;
}
declare function registerProcessor(name: string, c: typeof AudioWorkletProcessor): void;
class Live extends AudioWorkletProcessor {
  instrument?: Instrument;
  closed = false;
  constructor() {
    super();
    this.port.onmessage = ({ data }: { data: { p: Params; seed?: Imprint } | Touch | null }) => {
      if (!data) {
        this.instrument = undefined;
        this.closed = true;
      } else if ('cell' in data) this.instrument?.contact(data.cell, data.force);
      else this.instrument = new Instrument(data.p, sampleRate, 'network', [], data.seed);
    };
  }
  process(_: unknown, out: Float32Array[][]) {
    const inst = this.instrument;
    if (!inst) return !this.closed;
    inst.run(out[0][0], out[0][1], () =>
      this.port.postMessage({
        left: inst.field.left,
        fire: inst.field.fire,
        total: inst.field.total,
        mark: inst.memory?.mark,
      }),
    );
    for (const x of out[0]) for (let i = 0; i < x.length; i++) x[i] = 0.64 * Math.tanh(x[i]);
    return true;
  }
}
registerProcessor('afferent', Live);
