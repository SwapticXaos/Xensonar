import { loadInlineWorkletModule } from '@/core/audio/inlineWorkletLoader';
import { PARTICLE_RESIDENT_PROCESSOR_SOURCE } from './particleResidentProcessorSource';
import { PARTICLE_PREPARATION_WORKER_SOURCE } from './particlePreparationWorkerSource';
import { reserveResidentPcmBank, readResidentPcmBankBudget } from '../../rootFollow/residentPcmBankBudget';
import { P, PARTICLE_BANK_BYTES, PARTICLE_POOL_BUDGET_BYTES, PARTICLE_PORT_CAPACITY,
  PARTICLE_RECORD_BYTES, PARTICLE_VOICE_CAPACITY, PARTICLE_FILTER_CAPACITY, PARTICLE_ROUTE_CAPACITY,
  encodeParticleOscillator, validParticleBank, validParticleRecord, type ParticleOscillatorProgram } from './particleResidentPrepared';

type Route={destination:AudioNode;refs:number};
type Claim={id:number;cost:number;mask:number;consumed:boolean;deadline:number;stop:number;release:()=>void};
type WorkerErrorDetail={kind:string;message:string;filename:string|null;line:number|null;column:number|null};
type WorkerStage='not-started'|'booting'|'preparing-bank'|'finished';
export type ParticleResidentReservation={id:number;bridge:ParticleResidentBridge;buffer:ArrayBuffer;cost:number};
const contexts=new WeakMap<AudioContext,ParticleResidentBridge>();
const modules=new WeakMap<AudioContext,Promise<void>>();
const live=new Set<ParticleResidentBridge>();
const retired:Array<{session:number;state:string;reason:string|null;preparePhase:string;lastError:string|null;
  workerTransport:string;workerStage:WorkerStage;workerError:WorkerErrorDetail|null;submitted:number;ended:number;rejected:number}>=[];
let sequence=0;
export const particleResidentEnabled=()=>import.meta.env?.VITE_XENSONAR_PARTICLE_RESIDENT_PILOT==='1';
export const readParticleResidentSnapshot=()=>({enabled:particleResidentEnabled(),budget:readResidentPcmBankBudget(),retired:retired.slice(),
  contexts:[...live].map(b=>({session:b.session,state:b.state,reason:b.reason,preparePhase:b.preparePhase,lastError:b.lastError,
    workerTransport:b.workerTransport,workerStage:b.workerStage,workerError:b.workerError,voices:b.claims.size,cost:b.cost,
    routeCount:b.routes.filter(Boolean).length,buffers:b.buffers.length,submitted:b.submitted,ended:b.ended,
    rejected:b.rejected,nativeNodesAvoided:b.nativeNodesAvoided}))});
function loadModule(ctx:AudioContext) {
  let p=modules.get(ctx);
  if(!p) {
    p=loadInlineWorkletModule(ctx,PARTICLE_RESIDENT_PROCESSOR_SOURCE,'Particle Resident');modules.set(ctx,p);
    p.catch(()=>modules.delete(ctx));
  }
  return p;
}

export class ParticleResidentBridge {
  readonly session=++sequence;
  state:'preparing'|'ready'|'fault'|'stopped'='preparing';
  reason:string|null=null;
  preparePhase: string = 'module';
  lastError: string | null = null;
  readonly workerTransport='blob-classic';
  workerStage:WorkerStage='not-started';
  workerError:WorkerErrorDetail|null=null;
  node:AudioWorkletNode|null=null;
  readonly claims=new Map<number,Claim>();
  readonly routes:Array<Route|null>=Array.from({length:PARTICLE_ROUTE_CAPACITY},()=>null);
  readonly buffers:ArrayBuffer[]=Array.from({length:PARTICLE_PORT_CAPACITY},()=>new ArrayBuffer(PARTICLE_RECORD_BYTES));
  cost=0;
  submitted=0;ended=0;rejected=0;nativeNodesAvoided=0;
  private command=0;
  private worker:Worker|null=null;
  private workerUrl:string|null=null;
  private timer:ReturnType<typeof setTimeout>|null=null;
  private bankSubmitted=false;
  private releasing=false;
  private released=false;
  private readonly pendingBuffers=new Map<number,number>();
  private readonly onContextState=()=>{if(this.ctx.state==='closed'){this.dispose();this.finishRelease();}};
  constructor(readonly ctx:AudioContext,private readonly credit:NonNullable<ReturnType<typeof reserveResidentPcmBank>>) {
    live.add(this);ctx.addEventListener('statechange',this.onContextState);void this.prepare();
  }
  private clearTimer() {if(this.timer!==null)clearTimeout(this.timer);this.timer=null;}
  private watch(reason:string,ms=10000) {this.clearTimer();this.timer=setTimeout(()=>this.fail(reason),ms);}
  private send(message:object,transfer:Transferable[]=[]) {this.node!.port.postMessage({...message,session:this.session},transfer);}
  private finishClaim(id:number) {
    const claim=this.claims.get(id);if(!claim)return;
    this.claims.delete(id);this.cost-=claim.cost;
    for(let i=0;i<this.routes.length;i++)if(claim.mask&(1<<i))this.routes[i]!.refs--;
    try {claim.release();}catch {this.reason ??= 'lease-release-error';}
  }
  private watchClaims() {
    this.clearTimer();if(this.state!=='ready')return;
    let wait=Infinity;
    for(const deadline of this.pendingBuffers.values())wait=Math.min(wait,Math.max(0,deadline-Date.now()));
    for(const claim of this.claims.values())wait=Math.min(wait,claim.consumed?
      Math.max(0,(claim.stop-this.ctx.currentTime)*1000)+1500:Math.max(0,claim.deadline-Date.now()));
    if(wait<Infinity)this.timer=setTimeout(()=>{
      const lostBuffer=[...this.pendingBuffers.values()].some(deadline=>Date.now()>=deadline);
      const lostVoice=[...this.claims.values()].some(c=>c.consumed?this.ctx.currentTime>c.stop+.1:Date.now()>=c.deadline);
      if(lostBuffer || lostVoice)this.fail('missing-voice-receipt');else this.watchClaims();
    },wait);
  }
  private receive(m:any) {
    if(!m || m.session!==this.session)return;
    if(m.type==='released' && this.releasing){this.bankSubmitted=false;this.finishRelease();return;}
    if(this.state==='fault' || this.state==='stopped')return;
    if(m.type==='ready' && this.state==='preparing') {this.clearTimer();this.state='ready';return;}
    if(m.type==='fault'){this.fail(String(m.reason));return;}
    if(m.type==='consumed') {
      if(!this.pendingBuffers.has(m.id) || !(m.record instanceof ArrayBuffer) || m.record.byteLength!==PARTICLE_RECORD_BYTES)return;
      this.pendingBuffers.delete(m.id);this.buffers.push(m.record);
      const claim=this.claims.get(m.id);
      if(!claim)return;
      if(m.reason==='duplicate')return;
      if(m.reason) {this.rejected++;this.finishClaim(m.id);}
      else claim.consumed=true;
      this.watchClaims();
    } else if(m.type==='ended' && Number.isSafeInteger(m.id)) {
      if(this.claims.has(m.id)){this.ended++;this.finishClaim(m.id);this.watchClaims();}
    }
  }
  private async prepare() {
    try {
      this.watch('particle-module-timeout');await loadModule(this.ctx);
      if(this.state!=='preparing' || this.ctx.state==='closed'){this.dispose();return;}
      this.preparePhase='worker';
      this.workerStage='booting';
      // This bundle is self-contained classic JS, not a module graph. Keep its
      // URL alive until the preparation worker finishes or is explicitly stopped.
      const url=URL.createObjectURL(new Blob([PARTICLE_PREPARATION_WORKER_SOURCE],{type:'text/javascript'}));
      this.workerUrl=url;
      const worker=new Worker(url,{type:'classic',name:'xensonar-particle-prepare'});
      this.worker=worker;this.watch('particle-worker-timeout');
      worker.onerror=event=>{
        if(this.worker!==worker || this.state!=='preparing')return;
        this.recordWorkerError('error',event.message || 'Worker startup/runtime error',event);
        this.fail('particle-worker-error');
      };
      worker.onmessageerror=()=>{
        if(this.worker!==worker || this.state!=='preparing')return;
        this.recordWorkerError('messageerror','Worker message could not be deserialized');
        this.fail('particle-worker-message-error');
      };
      worker.onmessage=event=>{
        if(this.worker!==worker || this.state!=='preparing')return;
        const m=event.data;if(!m)return;
        if(m.type==='worker-ready') {
          if(this.workerStage!=='booting')return;
          this.workerStage='preparing-bank';this.watch('particle-worker-bank-timeout');
          try {worker.postMessage({type:'prepare',session:this.session});}
          catch(error) {this.recordWorkerError('post-message',error instanceof Error?error.message:String(error));this.fail('particle-worker-send-error');}
          return;
        }
        if(m.session!==this.session || this.workerStage!=='preparing-bank')return;
        if(m.type==='fault') {
          this.recordWorkerError('bank',String(m.message || m.reason || 'Worker bank preparation failed'));
          this.fail('particle-worker-bank-error');return;
        }
        if(m.type!=='prepared' || !validParticleBank(m.bank)){this.fail('wave-bank-receipt');return;}
        this.workerStage='finished';
        this.stopWorker();
        try {
          this.preparePhase='node-and-bank';
          this.node=new AudioWorkletNode(this.ctx,'xensonar-particle-resident-v1',{numberOfInputs:0,
            numberOfOutputs:PARTICLE_ROUTE_CAPACITY,outputChannelCount:Array(PARTICLE_ROUTE_CAPACITY).fill(1),
            processorOptions:{session:this.session}});
          this.node.onprocessorerror=()=>this.fail('processorerror');
          this.node.port.onmessage=event=>this.receive(event.data);
          this.watch('missing-bank-receipt',1500);this.bankSubmitted=true;
          try {this.send({type:'load',bank:m.bank},[m.bank.buffer]);}
          catch {this.bankSubmitted=false;throw new Error('bank-transfer');}
        } catch (error) {this.lastError=String(error);this.fail('particle-node-or-load');}
      };
    } catch (error) {
      this.lastError=error instanceof Error?error.message:String(error);
      if(this.preparePhase==='worker')this.recordWorkerError('construct',this.lastError);
      this.fail(`particle-${this.preparePhase}-error`);
    }
  }
  private recordWorkerError(kind:string,message:string,event?:ErrorEvent) {
    this.lastError=message.slice(0,600);
    this.workerError={kind,message:this.lastError,filename:event?.filename?event.filename.slice(0,300):null,
      line:Number.isFinite(event?.lineno)?Number(event?.lineno):null,
      column:Number.isFinite(event?.colno)?Number(event?.colno):null};
  }
  private stopWorker() {
    if(this.worker){this.worker.onmessage=null;this.worker.onerror=null;this.worker.onmessageerror=null;this.worker.terminate();this.worker=null;}
    if(this.workerUrl!==null){URL.revokeObjectURL(this.workerUrl);this.workerUrl=null;}
  }
  reserve(cost:number):ParticleResidentReservation|null {
    if(this.state!=='ready' || this.ctx.state==='closed')return null;
    if(!Number.isInteger(cost) || cost<1 || cost>3){this.rejected++;return null;}
    const buffer=this.buffers.pop();
    if(!buffer || this.claims.size>=PARTICLE_VOICE_CAPACITY || this.cost+cost>PARTICLE_FILTER_CAPACITY) {
      if(buffer)this.buffers.push(buffer);this.rejected++;return null;
    }
    const id=++this.command;this.cost+=cost;
    this.claims.set(id,{id,cost,mask:0,consumed:false,deadline:Date.now()+1500,stop:0,release:()=>undefined});
    return {id,bridge:this,buffer,cost};
  }
  cancel(reservation:ParticleResidentReservation) {
    if(!this.claims.has(reservation.id))return;
    this.finishClaim(reservation.id);if(reservation.buffer.byteLength===PARTICLE_RECORD_BYTES)this.buffers.push(reservation.buffer);
    this.watchClaims();
  }
  private routeMask(destinations:readonly AudioNode[]):number {
    let mask=0;
    for(const destination of destinations) {
      let index=this.routes.findIndex(r=>r?.destination===destination);
      if(index<0)index=this.routes.findIndex((r,i)=>!(mask&(1<<i)) && (!r || r.refs===0));
      if(index<0)throw new Error('route-capacity');
      const old=this.routes[index];
      if(!old || old.destination!==destination) {
        if(old) this.node!.disconnect(index);
        this.routes[index]=null;
        this.node!.connect(destination,index,0);this.routes[index]={destination,refs:0};
      }
      mask|=1<<index;
    }
    return mask;
  }
  submit(reservation:ParticleResidentReservation,program:ParticleOscillatorProgram,destinations:readonly AudioNode[],release:()=>void):boolean {
    const claim=this.claims.get(reservation.id);
    if(!claim || this.state!=='ready'){this.cancel(reservation);release();return false;}
    claim.release=release;
    try {
      const mask=this.routeMask(destinations),record=new Float64Array(reservation.buffer);
      encodeParticleOscillator(record,claim.id,mask,program,this.ctx.sampleRate,this.ctx.currentTime);
      if(!validParticleRecord(record) || program.filters.length!==claim.cost || Math.ceil(record[P.start])<this.ctx.currentTime*this.ctx.sampleRate) {
        this.rejected++;this.cancel(reservation);return false;
      }
      claim.mask=mask;claim.stop=program.envelope.stop;
      for(let i=0;i<this.routes.length;i++)if(mask&(1<<i))this.routes[i]!.refs++;
      this.pendingBuffers.set(claim.id,Date.now()+1500);
      try {this.send({type:'arm',record:reservation.buffer},[reservation.buffer]);}
      catch {this.pendingBuffers.delete(claim.id);this.fail('arm-send-error');return false;}
      this.submitted++;this.nativeNodesAvoided+=claim.cost===3?5:3;this.watchClaims();return true;
    } catch {this.rejected++;this.cancel(reservation);return false;}
  }
  private finishRelease() {
    if(this.released)return;
    if(this.bankSubmitted && this.ctx.state!=='closed')return;
    this.released=true;
    this.clearTimer();this.credit.release();live.delete(this);this.ctx.removeEventListener('statechange',this.onContextState);
    retired.push({session:this.session,state:this.state,reason:this.reason,preparePhase:this.preparePhase,lastError:this.lastError,
      workerTransport:this.workerTransport,workerStage:this.workerStage,workerError:this.workerError,
      submitted:this.submitted,ended:this.ended,rejected:this.rejected});
    if(retired.length>8)retired.shift();
    if(this.node){this.node.port.onmessage=null;this.node.port.close();this.node=null;}
  }
  private fail(reason:string) {if(this.state==='fault' || this.state==='stopped')return;this.reason=reason;this.state='fault';this.dispose(true);}
  dispose(fault=false) {
    if(!fault)this.state='stopped';this.clearTimer();this.stopWorker();
    // Silence before releasing claims. An uncertain handoff never replays Legacy.
    try {this.node?.disconnect();}catch {}
    for(const id of [...this.claims.keys()])this.finishClaim(id);
    this.pendingBuffers.clear();
    if(this.bankSubmitted && this.ctx.state!=='closed' && !this.releasing) {
      this.releasing=true;try {this.send({type:'stop'});}catch {/* Keep bank credit until context closure. */}
    }
    this.finishRelease();
  }
}

export function prepareParticleResident(ctx:AudioContext):boolean {
  if(!particleResidentEnabled() || ctx.state==='closed' || !ctx.audioWorklet || typeof Worker==='undefined' || typeof AudioWorkletNode==='undefined' ||
    ctx.sampleRate<32000 || ctx.sampleRate>192000)return false;
  if(contexts.has(ctx) && contexts.get(ctx)!.state!=='stopped')return contexts.get(ctx)!.state==='preparing' || contexts.get(ctx)!.state==='ready';
  const credit=reserveResidentPcmBank(PARTICLE_BANK_BYTES+PARTICLE_POOL_BUDGET_BYTES);
  if(!credit)return false;
  const bridge=new ParticleResidentBridge(ctx,credit);contexts.set(ctx,bridge);return true;
}

/** null = ready owner refused; undefined = no owner (use native); token = exclusive reservation. */
export function reserveParticleResident(ctx:AudioContext,type:OscillatorType,frequency:number,cost:number):ParticleResidentReservation|null|undefined {
  if(!particleResidentEnabled() || type==='custom' || !Number.isFinite(frequency) || frequency<=0 || frequency>=ctx.sampleRate*.5)return undefined;
  prepareParticleResident(ctx);
  const bridge=contexts.get(ctx);
  if(!bridge || bridge.state!=='ready')return undefined;
  return bridge.reserve(cost);
}
export const stopParticleResident=(ctx:AudioContext)=>contexts.get(ctx)?.dispose();
export const stopAllParticleResidents=()=>{for(const bridge of [...live])bridge.dispose();};
