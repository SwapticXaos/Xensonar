import { ParticleResidentCore } from './particleResidentCore';
import { P, PARTICLE_RECORD_BYTES, validParticleBank } from './particleResidentPrepared';
declare const sampleRate:number;
declare const currentFrame:number;
declare class AudioWorkletProcessor {readonly port:MessagePort;constructor(options?:AudioWorkletNodeOptions);}
declare function registerProcessor(name:string,ctor:typeof AudioWorkletProcessor):void;
export class ParticleResidentProcessor extends AudioWorkletProcessor {
  readonly core=new ParticleResidentCore(sampleRate);
  private readonly session:number;
  private stopped=false;
  private ready=false;
  private faultSent=false;
  constructor(options?:AudioWorkletNodeOptions) {
    super(options);this.session=options?.processorOptions?.session;
    this.core.onEnded=(id,reason)=>this.send({type:'ended',id,reason});
    this.port.onmessage=event=>{
      const m=event.data;
      if(!m || m.session!==this.session || this.stopped)return;
      if(m.type==='stop') {
        this.stopped=true;this.ready=false;this.core.stop();this.port.onmessage=null;this.send({type:'released'});return;
      }
      if(m.type==='load' && !this.ready && validParticleBank(m.bank)) {
        this.ready=this.core.load(m.bank);
        if(this.ready)this.send({type:'ready'});
      } else if(m.type==='arm' && m.record instanceof ArrayBuffer && m.record.byteLength===PARTICLE_RECORD_BYTES) {
        const record=new Float64Array(m.record),id=record[P.id];
        const reason=this.ready?this.core.arm(record,currentFrame):'not-ready';
        // A duplicate packet cannot terminate the original owner's live claim.
        this.send({type:'consumed',id,reason:reason==='duplicate'?'duplicate':reason,record:m.record},[m.record]);
      }
    };
  }
  private send(message:object,transfer:Transferable[]=[]) {this.port.postMessage({...message,session:this.session},transfer);}
  process(_inputs:Float32Array[][],outputs:Float32Array[][]) {
    if(this.stopped)return false;
    try {this.core.render(currentFrame,outputs);}catch {this.core.fault='render-error';this.core.stop('fault');for(const channels of outputs)for(const c of channels)c.fill(0);}
    if(this.core.fault && !this.faultSent) {this.faultSent=true;this.ready=false;this.send({type:'fault',reason:this.core.fault});}
    return true;
  }
}
registerProcessor('xensonar-particle-resident-v1',ParticleResidentProcessor);
