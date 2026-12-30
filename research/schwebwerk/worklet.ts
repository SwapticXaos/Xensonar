import { Host, type Message } from './host';
declare const sampleRate: number;
declare function registerProcessor(name: string, c: unknown): void;
declare class AudioWorkletProcessor { readonly port: MessagePort }
registerProcessor('schwebwerk', class extends AudioWorkletProcessor {
  private readonly host = new Host(sampleRate, (v) => this.port.postMessage(v));
  constructor() { super(); this.port.onmessage = (e: MessageEvent<Message>) => this.host.receive(e.data); }
  process(_: Float32Array[][], out: Float32Array[][]) {
    const [L, R] = out[0];
    this.host.render(L, R ?? new Float32Array(L.length));
    return true;
  }
});
