import { SampleResidentCore } from './sampleResidentCore';
import { validRawFragmentMap, exactRawBankArray, RAW_FRAGMENT_MAX_FRAMES } from '../rawResident/rawFragmentPrepared';
declare const sampleRate: number;
declare const currentFrame: number;
declare class AudioWorkletProcessor { readonly port: MessagePort; constructor(options?: AudioWorkletNodeOptions); }
declare function registerProcessor(name: string, ctor: typeof AudioWorkletProcessor): void;
export const SAMPLE_RESIDENT_PROCESSOR_NAME = 'xensonar-sample-resident-v1';
export class SampleResidentProcessor extends AudioWorkletProcessor {
  readonly core = new SampleResidentCore(sampleRate);
  private readonly identity: { session: number; token: number; sourceId: number; asset: string };
  private ready = false;
  private stopped = false;
  private faultSent = false;
  constructor(options?: AudioWorkletNodeOptions) {
    super(options);
    this.identity = options?.processorOptions;
    this.core.onNoteEnded = (id, nextIndex) => this.send({ type: 'note-ended', id, nextIndex });
    this.port.onmessage = event => {
      const m = event.data, i = this.identity;
      if (this.stopped || !m || m.session !== i.session || m.token !== i.token || m.sourceId !== i.sourceId || m.asset !== i.asset) return;
      if (m.type === 'stop') {
        this.stopped = true; this.ready = false; this.core.stop(); this.port.onmessage = null;
        this.send({ type: 'released' }); return;
      }
      if (m.type === 'load' && !this.ready) {
        const channels = m.channels as Float32Array[];
        if (!Array.isArray(channels) || channels.length < 1 || channels.length > 2 || !(channels[0] instanceof Float32Array) ||
          channels[0].length < 2 || channels[0].length > RAW_FRAGMENT_MAX_FRAMES ||
          channels.some(c => !(c instanceof Float32Array) || c.length !== channels[0].length || !exactRawBankArray(c)) ||
          !validRawFragmentMap(m.map, m.sampleRate, channels[0].length, i.sourceId)) return;
        this.core.load(channels, m.sampleRate, m.map); this.ready = true;
        this.send({ type: 'ready', frameCount: channels[0].length, channelCount: channels.length, sampleRate: m.sampleRate });
      } else if (m.type === 'arm' && this.ready && Number.isSafeInteger(m.sequence) && m.sequence > 0) {
        // A duplicate Arm cannot create a second note or turn an existing owner
        // into a false refusal that would let Legacy replay it.
        if (this.core.has(m.program?.id)) return;
        const reason = this.core.arm(m.program, currentFrame / sampleRate, m.sequence);
        if (reason) this.send({ type: 'refused', id: m.program?.id, sequence: m.sequence, reason });
        else this.send({ type: 'owned', id: m.program.id, sequence: m.sequence, firstIndex: m.program.firstIndex });
      } else if (m.type === 'control' && this.ready) {
        if (!this.core.update(m.id, m.control, m.sequence)) this.send({ type: 'control-refused', id: m.id, sequence: m.sequence });
      } else if (m.type === 'drain' && this.ready && Number.isSafeInteger(m.sequence) && m.sequence > 0) {
        const nextIndex = this.core.drain(m.id);
        if (nextIndex !== null) this.send({ type: 'drained', id: m.id, sequence: m.sequence, nextIndex });
      }
    };
  }
  private send(message: object) { this.port.postMessage({ ...message, ...this.identity }); }
  process(_inputs: Float32Array[][], outputs: Float32Array[][]) {
    if (this.stopped) return false;
    try {
      if (outputs[0]) this.core.render(currentFrame, outputs[0]);
    } catch { this.core.fault = 'sample-render-error'; }
    if (this.core.fault && !this.faultSent) {
      this.faultSent = true; this.send({ type: 'fault', reason: this.core.fault });
      this.core.stop();
      for (const c of outputs[0] ?? []) c.fill(0);
    }
    return true;
  }
}
registerProcessor(SAMPLE_RESIDENT_PROCESSOR_NAME, SampleResidentProcessor);
