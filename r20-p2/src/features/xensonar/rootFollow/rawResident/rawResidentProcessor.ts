import { validRawFragmentMap, exactRawBankArray } from './rawFragmentPrepared';
import { RawResidentCore, validRawResidentProgram, type RawResidentProgram } from './rawResidentCore';
declare const sampleRate: number;
declare const currentFrame: number;
declare class AudioWorkletProcessor { readonly port: MessagePort; constructor(options?: AudioWorkletNodeOptions); }
declare function registerProcessor(name: string, ctor: typeof AudioWorkletProcessor): void;
export const RAW_RESIDENT_PROCESSOR_NAME = 'xensonar-raw-resident-v1';
export const RAW_RESIDENT_MAX_PCM_FRAMES = 4_194_304;

export class RawResidentProcessor extends AudioWorkletProcessor {
  readonly core = new RawResidentCore(sampleRate);
  private readonly session: number;
  private readonly asset: string;
  private readonly token: number;
  private readonly sourceId: number;
  private ready = false;
  private stopped = false;
  private sequence = 0;
  private faultSent = false;
  private tailEnded = false;
  constructor(options?: AudioWorkletNodeOptions) {
    super(options);
    this.session = options?.processorOptions?.session;
    this.asset = options?.processorOptions?.asset;
    this.token = options?.processorOptions?.token; this.sourceId = options?.processorOptions?.sourceId;
    this.port.onmessage = event => {
      const m = event.data;
      if (this.stopped || !m || m.session !== this.session || m.asset !== this.asset || m.token !== this.token || m.sourceId !== this.sourceId) return;
      if (m.type === 'stop') {
        this.stopped = true; this.ready = false; this.core.stop(); this.port.onmessage = null;
        this.port.postMessage({type:'released',session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId}); return;
      }
      if (m.type === 'load' && !this.ready) {
        const pcm = m.channels as Float32Array[];
        if (!Array.isArray(pcm) || pcm.length < 1 || pcm.length > 2 || !(pcm[0] instanceof Float32Array) ||
          pcm[0].length < 2 || pcm[0].length > RAW_RESIDENT_MAX_PCM_FRAMES ||
          pcm.some(c => !(c instanceof Float32Array) || c.length !== pcm[0].length || !exactRawBankArray(c)) ||
          !Number.isFinite(m.sampleRate) || m.sampleRate < 8000 || m.sampleRate > 192000) return;
        if (m.map && !validRawFragmentMap(m.map,m.sampleRate,pcm[0].length,this.sourceId)) return;
        this.core.load(pcm, m.sampleRate,m.map ?? null); this.ready = true;
        this.port.postMessage({type:'ready', session:this.session, asset:this.asset,token:this.token,sourceId:this.sourceId,
          sampleRate:m.sampleRate, frameCount:pcm[0].length, channelCount:pcm.length});
      } else if (m.type === 'arm' && this.ready && !this.core.program) {
        const program = m.program as RawResidentProgram;
        if (!validRawResidentProgram(program) || (program.mode === 'fragment' && !this.core.cutMap) || program.loopEndSec > this.core.left!.length / this.core.sourceSampleRate ||
          !Number.isFinite(m.firstWindowSec) || m.firstWindowSec < currentFrame / sampleRate) {
          this.port.postMessage({type:'fault',session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId,reason:'late-or-invalid-arm'}); return;
        }
        this.sequence = m.sequence; this.core.arm(program, m.firstWindowSec);
        this.port.postMessage({type:'owned',session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId,firstWindowSec:m.firstWindowSec});
      } else if (m.type === 'state' && this.ready && this.core.generating && m.sequence > this.sequence) {
        if (!validRawResidentProgram(m.program) || (m.program.mode === 'fragment' && !this.core.cutMap) || m.program.loopEndSec > this.core.left!.length / this.core.sourceSampleRate) return;
        this.sequence = m.sequence; this.core.update(m.program);
      } else if (m.type === 'drain' && this.ready && this.core.program) {
        const nextWindowSec = this.core.drain();
        this.port.postMessage({type:'drained',session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId,nextWindowSec,
          smoothedRootHz:this.core.smoothedRootHz,sessionAnchorHz:this.core.sessionAnchorHz});
      }
    };
  }
  process(_inputs: Float32Array[][], outputs: Float32Array[][]) {
    if (this.stopped) return false;
    const channels = outputs[0];
    if (channels?.[0]?.length > 512) {
      this.core.fault = 'unsupported-quantum'; this.core.generating = false;
      for (let c = 0; c < channels.length; c++) channels[c].fill(0);
    } else if (channels) this.core.render(currentFrame, channels);
    if (this.core.fault && !this.faultSent) {
      this.faultSent = true;
      // One exceptional fault, never a per-quantum/per-grain telemetry stream.
      this.port.postMessage({type:'fault',session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId,reason:this.core.fault});
    }
    if (this.core.program && !this.core.generating && !this.core.pool.count && !this.tailEnded) {
      this.tailEnded = true;
      this.core.stop();
      this.port.postMessage({type:'tail-ended',session:this.session,asset:this.asset,token:this.token,sourceId:this.sourceId}); this.stopped = true; this.port.onmessage = null;
      return false;
    }
    return true;
  }
}
registerProcessor(RAW_RESIDENT_PROCESSOR_NAME, RawResidentProcessor);
