import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { build } from 'esbuild';
import { context } from './fixtures/root-follow-node-shell.mjs';

const fileRuntime=process.argv.includes('--file-runtime');
globalThis.window={location:{protocol:fileRuntime?'file:':'https:'},setTimeout:()=>1,clearTimeout(){},dispatchEvent(){}};
globalThis.AudioScheduledSourceNode=class{};
const sourceTs=fs.readFileSync('src/features/xensonar/rootFollow/sampleResident/sampleResidentProcessorSource.ts','utf8');
const actualSource=JSON.parse(sourceTs.match(/SOURCE=(.*);/s)[1]);
let queue=[], nodes=[], workers=[], holdLoad=false, moduleResolve=null;
const workerTs=fs.readFileSync('src/features/xensonar/rootFollow/rawResident/rawFragmentPreparationWorkerSource.ts','utf8');
const workerSource=JSON.parse(workerTs.match(/SOURCE=(.*);/s)[1]);
let holdWorker=false, holdArm=false, holdStop=false;
let timers=new Map(),timerSequence=0;
globalThis.setTimeout=(fn,ms)=>{const id=++timerSequence;timers.set(id,{fn,ms});return id;};
globalThis.clearTimeout=id=>timers.delete(id);
function expireTimer(ms){const entries=[...timers];for(const [id,t] of entries)if(t.ms===ms){timers.delete(id);t.fn();}}
globalThis.Worker=class {
 constructor(){this.terminated=false;this.closed=false;this.onmessage=null;this.onerror=null;workers.push(this);
  const env={Float32Array,Float64Array,Uint8Array,ArrayBuffer,Math,Number,
   postMessage:(message,transfer)=>{const data=structuredClone(message,{transfer});const callback=this.onmessage;queue.push(()=>{if(!this.terminated)callback?.({data});});},close:()=>{this.closed=true;}};
  vm.createContext(env);vm.runInContext(workerSource.replace(/export\{[^}]*\};?\s*$/,''),env);this.env=env;
 }
 postMessage(message,transfer){const data=structuredClone(message,{transfer});this.input=data;
  this.run=()=>{if(!this.terminated)this.env.onmessage?.({data});};if(!holdWorker)queue.push(this.run);
 }
 terminate(){this.terminated=true;this.env.onmessage=null;this.input=null;}
};
function port() { return {onmessage:null,closed:false,close(){this.closed=true;},postMessage(message,transfer){
  const receiver=this.peer, data=structuredClone(message,{transfer}); queue.push(()=>{if((holdArm && data.type==='arm') || (holdStop && data.type==='stop')){receiver.held=data;return;}if(!receiver.closed) receiver.onmessage?.({data});});
}}; }
function flush() { let n=0; while(queue.length) {assert.ok(n++<1000); queue.shift()();} }
async function turns() { for(let i=0;i<6;i++) await Promise.resolve(); }
globalThis.AudioWorkletNode=class {
  constructor(ctx,name,options) {
    this.ctx=ctx; this.connections=[]; this.disconnected=false; this.port=port(); const dspPort=port();
    this.port.peer=dspPort; dspPort.peer=this.port;
    const env={Float32Array,Float64Array,Uint8Array,ArrayBuffer,Math,Number,sampleRate:ctx.sampleRate,currentFrame:Math.floor(ctx.currentTime*ctx.sampleRate),
      AudioWorkletProcessor:class{constructor(){this.port=dspPort;}},registerProcessor:(n,c)=>{assert.equal(n,name);env.Ctor=c;}};
    vm.createContext(env); vm.runInContext(actualSource.replace(/export\{[^}]*\};?\s*$/,''),env);
    this.env=env; this.processor=new env.Ctor(options); nodes.push(this);
  }
  connect(d){this.connections.push(d);}
  disconnect(){this.disconnected=true;}
  render(frame,length=128){ this.ctx.currentTime=frame/this.ctx.sampleRate;this.env.currentFrame=frame;
    const out=[new Float32Array(length),new Float32Array(length)];const active=this.processor.process([], [out]);return {out,active}; }
};
const compiled=await build({stdin:{contents:`
export * from './src/features/xensonar/rootFollow/sampleResident/sampleResidentBridge';
export * from './src/features/xensonar/rootFollow/residentPcmBankBudget';
export * from './src/features/xensonar/rootFollow/rootFollowSampleVoiceRuntime';
export * from './src/features/xensonar/rootFollow/rootFollowSamplePreparation';
export * from './src/features/xensonar/rootFollow/rootFollowSampleGrainMath';
`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',
define:{'import.meta.env':JSON.stringify({VITE_XENSONAR_SAMPLE_RESIDENT_PILOT:'1'})},
plugins:[{name:'controlled-loader',setup(b){b.onLoad({filter:/melodicSampleLibrary\.ts$/},()=>({contents:'export const loadMelodicSampleBuffer=(id,ctx)=>globalThis.__sampleLoader(id,ctx);',loader:'js'}));}}]});
const m=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
function fixture() {
 const ctx=context();ctx.state='running';ctx.audioWorklet={addModule:url=>{if(fileRuntime)assert.ok(url.startsWith('data:application/javascript;'));return holdLoad?new Promise(r=>moduleResolve=r):Promise.resolve();}};
 const pcm=Float32Array.from({length:48000},(_,i)=>Math.sin(i*.029)*.3);
 const buffer={duration:1,length:pcm.length,sampleRate:48000,numberOfChannels:1,getChannelData:()=>pcm};
 const owner={tokenRef:{current:1}},destination=ctx.createGain();
 const program={id:'note',noteStart:.03,noteDuration:.6,firstIndex:0,effectiveSec:.03,safeOffsetSec:.024,
  sliceDurationSec:.5,basePlaybackRate:1,peak:.7,fadeInSec:.02,fadeOutSec:.04,trackPan:.15,
  quality:'base',mode:'flowing',tuning:null,pitchCurves:[],gainFields:[]};
 return {ctx,owner,buffer,destination,program};
}
const route=(f,extra={})=>m.routeSampleResident({...f,eligible:true,program:{...f.program,...extra}});
const snapshot=()=>m.readSampleResidentSnapshot();
const identity=node=>node.processor.identity;
async function warm(f){assert.equal(m.prepareSampleResidentBank(f.ctx,f.owner,f.buffer),true);await turns();flush();return nodes.at(-1);}
async function own(f){const node=await warm(f);assert.equal(snapshot().banks.at(-1).state,'ready');assert.equal(route(f).handled,true);flush();return node;}
function direct(f,extra={}){m.scheduleRootFollowSampleDirectBody({ctx:f.ctx,destination:f.destination,sampleOwner:f.owner,
 registerNode(){},registerGrain(){},noteId:'direct',noteStart:.03,noteDuration:.6,resolved:{kind:'sample',buffer:f.buffer,baseHz:220},
 baseFrequency:220,targetFrequency:220,peak:.7,fadeInSec:.02,fadeOutSec:.04,trackPan:.15,noteClass:'material',
 sampleOffsetSec:.024,samplePlaybackDurationSec:.5,renderStart:.03,renderEnd:.15,granulationMode:'flowing',granularQualityMode:'base',...extra});}
const sourceCount=f=>f.ctx.nodes.filter(n=>n.kind==='source').length;
let cases=0;
async function test(name,fn){await fn();cases++;holdLoad=holdWorker=holdArm=holdStop=false;m.stopAllSampleResidents();flush();
 assert.equal(m.readResidentPcmBankBudget().bytes,0,name+' bank credit');assert.equal(snapshot().preparing,false);assert.equal(timers.size,0);
 console.log('PASS',name);}
await test('actual Worker transfer and actual processor: eight notes share one PCM and survive Main stall',async()=>{
 const f=fixture(),node=await warm(f);for(let i=0;i<8;i++)assert.equal(route(f,{id:'n'+i,trackPan:i/7*2-1}).handled,true);flush();
 assert.equal(nodes.filter(n=>n.ctx===f.ctx).length,1);assert.equal(node.connections.length,1);assert.equal(node.processor.core.notes.filter(Boolean).length,8);
 assert.ok(workers.at(-1).terminated);assert.ok(f.buffer.getChannelData(0).byteLength>0);let energy=0;
 for(let frame=0;frame<40000;frame+=128){const {out}=node.render(frame);for(const c of out)for(const v of c){assert.ok(Number.isFinite(v));if(frame>20000)energy+=v*v;}flush();}
 assert.ok(energy>1);assert.equal(node.processor.core.activeCount,0);assert.equal(snapshot().banks[0].reserved,0);assert.equal(sourceCount(f),0);
});
await test('warm runtime produces no per-grain Sources, Gains or Panners',async()=>{
 const f=fixture();await warm(f);const before=f.ctx.nodes.length;direct(f);flush();assert.equal(f.ctx.nodes.length,before);assert.equal(sourceCount(f),0);
});
await test('cold runtime stays Legacy, warm handoff starts exactly after its reserved grain frontier',async()=>{
 const f=fixture();direct(f);const sources=f.ctx.nodes.filter(n=>n.kind==='source');assert.ok(sources.length>0);await turns();flush();
 const before=sourceCount(f);direct(f,{renderStart:.15,renderEnd:.27});flush();assert.equal(sourceCount(f),before);
 const node=nodes.at(-1),n=node.processor.core.notes.find(Boolean),last=sources.at(-1).starts[0][0];
 assert.ok(n.p.firstIndex>0);assert.ok(n.p.noteStart+n.p.firstIndex*n.lattice.scheduleSpacing>last);
});
await test('reservation suppresses Legacy before delayed Owned; duplicate Arm never creates another note',async()=>{
 const f=fixture();await warm(f);holdArm=true;direct(f);flush();const node=nodes.at(-1),held=node.port.peer.held;
 direct(f);flush();assert.equal(sourceCount(f),0);assert.equal(node.processor.core.notes.filter(Boolean).length,0);
 holdArm=false;node.port.peer.onmessage({data:held});flush();node.port.peer.onmessage({data:held});flush();
 assert.equal(node.processor.core.notes.filter(Boolean).length,1);assert.equal(sourceCount(f),0);
});
await test('healthy drain returns exact unscheduled index and retains admitted tails',async()=>{
 const f=fixture(),node=await own(f);for(let frame=0;frame<7000;frame+=128)node.render(frame);flush();
 const started=node.processor.core.startedGrains,index=node.processor.core.notes.find(Boolean).nextIndex;
 assert.equal(m.routeSampleResident({...f,eligible:false}).handled,true);flush();const result=route(f);
 assert.equal(result.handled,false);assert.equal(result.nextIndex,index);assert.ok(node.processor.core.activeCount>0);assert.ok(snapshot().banks[0].reserved>0);
 let energy=0;for(let frame=7040;frame<30000;frame+=128){const {out}=node.render(frame);for(const v of out[0])energy+=v*v;flush();}
 assert.ok(energy>0);assert.equal(node.processor.core.startedGrains,started);assert.equal(snapshot().banks[0].reserved,0);
});
await test('timestamped controls and stationary routes: no stream of redundant messages',async()=>{
 const f=fixture(),node=await own(f);assert.equal(queue.length,0);route(f);assert.equal(queue.length,0);
 route(f,{effectiveSec:.24,basePlaybackRate:2,peak:.4});flush();const seen=[];node.processor.core.onGrain=(_id,g)=>seen.push([g.when,g.elasticRate]);
 for(let frame=0;frame<20000;frame+=128){node.render(frame);flush();}
 assert.ok(seen.some(([t,r])=>t<.24&&r===1));assert.ok(seen.some(([t,r])=>t>=.24&&r===2));
});
await test('token retirement while module, worker, ready, arm, owned, or drain is pending',async()=>{
 for(const phase of ['module','worker','ready','arm','owned','drain']){
  const f=fixture();holdLoad=phase==='module';holdWorker=phase==='worker';holdArm=phase==='arm';
  m.prepareSampleResidentBank(f.ctx,f.owner,f.buffer);await turns();flush();const old=nodes.at(-1),worker=workers.at(-1);
  if(['arm','owned','drain'].includes(phase)){route(f);flush();if(phase==='drain'){m.routeSampleResident({...f,eligible:false});}}
  f.owner.tokenRef.current++;m.stopSampleResidents(f.owner);flush();
  if(phase==='module'){moduleResolve();await turns();flush();}else{assert.ok(old.disconnected);assert.equal(old.processor.core.bankDuration,0);}
  if(phase==='worker')assert.ok(worker.terminated);if(phase==='arm'){old.port.peer.onmessage?.({data:old.port.peer.held});}
  assert.equal(m.readResidentPcmBankBudget().bytes,0,phase);assert.equal(snapshot().preparing,false);holdLoad=holdWorker=holdArm=false;
 }
});
await test('processor error disconnects audibly before Legacy fallback; unknown release holds credit',async()=>{
 const f=fixture(),node=await own(f);node.render(8192);flush();holdStop=true;node.onprocessorerror();flush();
 assert.ok(node.disconnected);assert.equal(snapshot().banks[0].state,'fault');assert.ok(m.readResidentPcmBankBudget().bytes>0);
 const r=route(f);assert.equal(r.handled,false);assert.ok(r.nextIndex>0);assert.ok(node.processor.core.bankDuration>0);
 holdStop=false;node.port.peer.onmessage({data:node.port.peer.held});flush();assert.equal(m.readResidentPcmBankBudget().bytes,0);
});
await test('closed context releases stranded credit safely',async()=>{
 const f=fixture(),node=await own(f);holdStop=true;f.ctx.state='closed';m.stopSampleResidents(f.owner);flush();
 assert.ok(node.disconnected);assert.equal(m.readResidentPcmBankBudget().bytes,0);holdStop=false;
});
await test('late arm refusal cannot replay elapsed positions',async()=>{
 const f=fixture(),node=await warm(f);node.render(8192);flush();assert.equal(route(f).handled,true);flush();assert.equal(route(f).handled,false);
 assert.equal(node.processor.core.notes.filter(Boolean).length,0);assert.equal(snapshot().banks[0].reserved,0);
});
await test('wrong identity and wrong sequence receipts cannot change ownership',async()=>{
 const f=fixture(),node=await warm(f);holdArm=true;route(f);flush();const msg=node.port.peer.held;
 node.port.onmessage({data:{type:'refused',...identity(node),id:f.program.id,sequence:msg.sequence+10}});
 node.port.onmessage({data:{type:'refused',...identity(node),token:999,id:f.program.id,sequence:msg.sequence}});
 assert.equal(route(f).handled,true);assert.ok(snapshot().banks[0].reserved>0);holdArm=false;node.port.peer.onmessage({data:msg});flush();
 assert.equal(node.processor.core.notes.filter(Boolean).length,1);
});
await test('missing arm receipt times out to disconnected Legacy without freeing unknown DSP bank',async()=>{
 const f=fixture(),node=await warm(f);holdArm=true;route(f);flush();holdStop=true;expireTimer(1500);flush();
 assert.equal(route(f).handled,false);assert.ok(node.disconnected);assert.ok(m.readResidentPcmBankBudget().bytes>0);
 holdArm=holdStop=false;node.port.peer.onmessage({data:node.port.peer.held});flush();
});
await test('nonfinite PCM, Worker error, timeout and malformed descriptor fail before DSP ownership',async()=>{
 for(const kind of ['nonfinite','error','timeout','descriptor']){
  const f=fixture();holdWorker=true;if(kind==='nonfinite')f.buffer.getChannelData(0)[2]=NaN;await warm(f);const worker=workers.at(-1);
  if(kind==='nonfinite')worker.run();else if(kind==='error')worker.onerror();else if(kind==='timeout')expireTimer(10000);
  else worker.onmessage({data:{...worker.input,type:'prepared',map:{version:900}}});flush();
  assert.equal(route(f).handled,false);assert.equal(m.readResidentPcmBankBudget().bytes,0);assert.ok(worker.terminated);m.stopSampleResidents(f.owner);flush();
 }holdWorker=false;
});
await test('one cold preparation and common Raw/Sample memory credit bound before PCM copy',async()=>{
 holdWorker=true;const a=fixture();await warm(a);const b=fixture(),before=workers.length;
 assert.equal(m.prepareSampleResidentBank(b.ctx,b.owner,b.buffer),false);assert.equal(workers.length,before);m.stopSampleResidents(a.owner);flush();holdWorker=false;
 const credit=m.reserveResidentPcmBank(m.readResidentPcmBankBudget().limit);assert.ok(credit);let reads=0;
 b.buffer.getChannelData=()=>{reads++;throw Error('should not copy');};assert.equal(m.prepareSampleResidentBank(b.ctx,b.owner,b.buffer),false);assert.equal(reads,0);credit.release();credit.release();
});
await test('unsupported banks and contexts remain Legacy without bank/node allocation',async()=>{
 for(const extra of [{numberOfChannels:3},{length:1048577},{sampleRate:7000}]){const f=fixture();Object.assign(f.buffer,extra);assert.equal(m.prepareSampleResidentBank(f.ctx,f.owner,f.buffer),false);}
 const f=fixture();f.ctx.audioWorklet=null;assert.equal(m.prepareSampleResidentBank(f.ctx,f.owner,f.buffer),false);
});
await test('whole note admission caps at 32; excess stays Legacy without partial pool credit',async()=>{
 const f=fixture(),node=await warm(f);for(let i=0;i<32;i++)assert.equal(route(f,{id:'n'+i}).handled,true);flush();const reserved=snapshot().banks[0].reserved;
 assert.equal(route(f,{id:'overflow'}).handled,false);assert.equal(snapshot().banks[0].reserved,reserved);assert.equal(node.processor.core.notes.filter(Boolean).length,32);
});
await test('superseded scene loader completion cannot warm an obsolete PCM bank',async()=>{
 const f=fixture(),fresh=fixture().buffer;let resolveOld;
 globalThis.__sampleLoader=id=>id==='old'?new Promise(r=>resolveOld=r):Promise.resolve({buffer:fresh,baseHz:220});
 const old=m.prepareRootFollowSamples(f.ctx,['sample:old'],f.owner),before=workers.length;
 const next=await m.prepareRootFollowSamples(f.ctx,['sample:new'],{tokenRef:f.owner.tokenRef});await turns();flush();
 assert.equal(next.committed,true);resolveOld({buffer:f.buffer,baseHz:220});assert.equal((await old).committed,false);await turns();flush();
 assert.equal(workers.length,before+1);assert.equal(snapshot().banks.length,1);assert.equal(m.getPreparedRootFollowSample(f.ctx,'old',f.owner),null);
});
await test('token retirement during sample loading does not prepare old scene under new token',async()=>{
 const f=fixture();let resolve;globalThis.__sampleLoader=()=>new Promise(r=>resolve=r);const before=workers.length;
 const pending=m.prepareRootFollowSamples(f.ctx,['sample:old'],f.owner);f.owner.tokenRef.current++;resolve({buffer:f.buffer,baseHz:220});
 await pending;await turns();flush();assert.equal(workers.length,before);assert.equal(snapshot().banks.length,0);
});
console.log(JSON.stringify({pass:true,cases,scope:'actual preparation Worker + actual AudioWorklet processor + production bridge and Sample runtime in adversarial Node shell; no native browser audio claim'}));
