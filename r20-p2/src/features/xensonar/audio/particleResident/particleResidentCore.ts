import { P, PARTICLE_VOICE_CAPACITY, PARTICLE_FILTER_CAPACITY, PARTICLE_RECORD_WORDS,
  PARTICLE_PHASE_SIZE, validParticleBank, validParticleRecord } from './particleResidentPrepared';

/** Fixed oscillator/filter pool. No table generation, trig, exp or node work in render. */
export class ParticleResidentCore {
  private bank:Float32Array|null=null;
  readonly records=Array.from({length:PARTICLE_VOICE_CAPACITY},()=>new Float64Array(PARTICLE_RECORD_WORDS));
  private readonly states=Array.from({length:PARTICLE_VOICE_CAPACITY},()=>new Float64Array(6));
  private readonly phases=new Float64Array(PARTICLE_VOICE_CAPACITY);
  private readonly decay=new Float64Array(PARTICLE_VOICE_CAPACITY);
  private readonly decaying=new Uint8Array(PARTICLE_VOICE_CAPACITY);
  private readonly active=new Uint8Array(PARTICLE_VOICE_CAPACITY);
  private readonly scratch=new Float32Array(512);
  activeCount=0;
  filterCost=0;
  lastCommand=0;
  private renderFrame=0;
  private expectedContextFrame:number|null=null;
  fault:string|null=null;
  onEnded:(id:number,reason:string)=>void=()=>undefined;
  constructor(readonly sampleRate:number) {}
  load(bank:Float32Array) {
    if(this.bank || !validParticleBank(bank)) return false;
    this.bank=bank;return true;
  }
  arm(record:Float64Array,frame:number):string|null {
    if(!this.bank || this.fault) return 'not-ready';
    if(!validParticleRecord(record) || record[P.stop]-record[P.start]>this.sampleRate*5) return 'record';
    if(record[P.id]<=this.lastCommand) return 'duplicate';
    // Consume IDs even on refusal: an old attack must never become a replay.
    this.lastCommand=record[P.id];
    if(Math.ceil(record[P.start])<frame) return 'late-attack';
    if(this.activeCount>=PARTICLE_VOICE_CAPACITY || this.filterCost+record[P.cost]>PARTICLE_FILTER_CAPACITY) return 'pool-full';
    for(let i=0;i<this.active.length;i++) if(!this.active[i]) {
      const local=this.records[i];local.set(record);
      // Convert the ingress AudioContext timestamps once into this resident
      // renderer's monotone frame domain. From here on oscillator phase,
      // filters and envelopes follow callback order, not browser frame labels.
      const shift=this.renderFrame-frame;
      local[P.start]+=shift;local[P.peakAt]+=shift;local[P.releaseAt]+=shift;
      local[P.stop]+=shift;local[P.floorAt]+=shift;
      this.states[i].fill(0);this.phases[i]=0;
      this.decaying[i]=0;this.decay[i]=local[P.decaySeed];this.active[i]=1;
      this.activeCount++;this.filterCost+=local[P.cost];return null;
    }
    return 'pool-full';
  }
  private finish(index:number,reason:string) {
    if(!this.active[index])return;
    this.active[index]=0;this.activeCount--;this.filterCost-=this.records[index][P.cost];
    this.onEnded(this.records[index][P.id],reason);
  }
  private resetVoices(reason:string) {for(let i=0;i<this.active.length;i++)this.finish(i,reason);}
  stop(reason='stop') {
    this.resetVoices(reason);
    this.bank=null;
  }
  render(contextFrame:number,outputs:Float32Array[][]) {
    for(const channels of outputs)for(const channel of channels)channel.fill(0);
    const length=outputs[0]?.[0]?.length??0;
    if(!length)return;
    if(length>512 || outputs.some(channels=>channels.some(c=>c.length!==length))) {this.fault='quantum';this.stop('fault');return;}
    if(this.expectedContextFrame!==null && contextFrame!==this.expectedContextFrame) {
      const gap=contextFrame-this.expectedContextFrame;
      // Quantum-scale browser frame-label discontinuities do not invalidate a
      // resident DSP timeline. A lifecycle-sized jump is different: pending
      // attacks must never be replayed late. End the old voices, but keep the
      // bank/renderer warm so the next valid attack stays resident-owned.
      if(this.activeCount && Math.abs(gap)>Math.ceil(this.sampleRate*.05))this.resetVoices('clock-reset');
    }
    this.expectedContextFrame=contextFrame+length;
    const frame=this.renderFrame;
    this.renderFrame+=length;
    if(!this.bank || this.fault)return;
    const bank=this.bank;
    for(let v=0;v<this.active.length;v++) {
      if(!this.active[v])continue;
      const r=this.records[v],state=this.states[v],start=Math.max(0,Math.ceil(r[P.start])-frame),end=Math.min(length,Math.ceil(r[P.stop])-frame);
      if(end<=0) {this.finish(v,'ended');continue;}
      if(start>=end)continue;
      let phase=this.phases[v],gain=this.decay[v];
      const base=r[P.table],step=r[P.phaseStep],stages=r[P.filters];
      for(let f=start;f<end;f++) {
        const time=frame+f;
        const position=phase*PARTICLE_PHASE_SIZE,index=position|0,fraction=position-index;
        let value=bank[base+index]+(bank[base+index+1]-bank[base+index])*fraction;
        phase+=step;if(phase>=1)phase-=1;
        for(let s=0;s<stages;s++) {
          const c=P.coefficients+s*5,z=s*2,y=r[c]*value+state[z];
          state[z]=r[c+1]*value-r[c+3]*y+state[z+1];state[z+1]=r[c+2]*value-r[c+4]*y;
          value=Math.fround(y);
        }
        let envelope:number;
        if(time<r[P.peakAt])envelope=r[P.floor]+(time-r[P.start])*r[P.attackSlope];
        else if(time<r[P.releaseAt])envelope=r[P.peak];
        else {
          this.decaying[v]=1;
          envelope=r[P.mode]===2 && time>=r[P.floorAt]?r[P.floor]:gain;
          gain=r[P.mode]===1?r[P.floor]+(gain-r[P.floor])*r[P.decayFactor]:gain*r[P.decayFactor];
        }
        value*=envelope;
        if(!Number.isFinite(value)) {this.fault='nonfinite-render';this.stop('fault');for(const channels of outputs)for(const c of channels)c.fill(0);return;}
        this.scratch[f]=value;
      }
      this.phases[v]=phase;this.decay[v]=gain;
      let mask=r[P.routes],route=0;
      while(mask) {
        if(mask&1) {
          const channels=outputs[route];
          if(channels)for(const channel of channels)for(let f=start;f<end;f++)channel[f]+=this.scratch[f];
        }
        mask>>>=1;route++;
      }
      if(frame+length>=Math.ceil(r[P.stop]))this.finish(v,'ended');
    }
  }
}
