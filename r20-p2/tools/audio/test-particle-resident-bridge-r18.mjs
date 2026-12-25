import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { resolveObjectURL } from 'node:buffer';
import {build} from 'esbuild';
import {particleContext} from './fixtures/particle-node-shell.mjs';

const dir='src/features/xensonar/audio/particleResident/';
const readSource=name=>JSON.parse(fs.readFileSync(dir+name+'Source.ts','utf8').match(/SOURCE=(.*);/s)[1]);
const actualProcessor=readSource('particleResidentProcessor'),actualWorker=readSource('particlePreparationWorker');
let queue=[],nodes=[],workers=[],holdArm=false,holdConsumed=false,holdStop=false,holdWorker=false,holdModule=false,moduleResolve=null;
let holdBoot=false,throwWorkerConstruct=false,throwWorkerPost=false;
const liveUrls=new Set(),createObjectURL=URL.createObjectURL,revokeObjectURL=URL.revokeObjectURL;
URL.createObjectURL=blob=>{const url=createObjectURL(blob);liveUrls.add(url);return url;};
URL.revokeObjectURL=url=>{liveUrls.delete(url);revokeObjectURL(url);};
let timers=new Map(),timerId=0,clock=1000;const originalDate=Date.now;
Date.now=()=>clock;
globalThis.setTimeout=(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id;};
globalThis.clearTimeout=id=>timers.delete(id);
const fileRuntime=process.argv.includes('--file-runtime');
globalThis.window={location:{protocol:fileRuntime?'file:':'https:'},dispatchEvent(){},setTimeout:()=>1,clearTimeout(){}};
globalThis.AudioScheduledSourceNode=class{};
function expire(){const entries=[...timers];timers.clear();for(const [,t] of entries)t.fn();}
function flush(){let n=0;while(queue.length){assert.ok(n++<4000);queue.shift()();}}
async function turns(){for(let n=0;n<8;n++)await Promise.resolve();}
function port(){return {onmessage:null,closed:false,held:[],close(){this.closed=true;},postMessage(message,transfer=[]){
 const peer=this.peer,data=structuredClone(message,{transfer});queue.push(()=>{
  if(holdArm&&data.type==='arm'||holdConsumed&&data.type==='consumed'||holdStop&&data.type==='stop'){peer.held.push(data);return;}
  if(!peer.closed)peer.onmessage?.({data});
 });}};}
globalThis.Worker=class{
 constructor(url,options){
  assert.equal(options?.type,'classic','import-free preparation must not fetch a module graph');
  assert.ok(resolveObjectURL(url),'constructor receives a live Blob URL');
  if(throwWorkerConstruct)throw Error('worker-constructor-denied');
  workers.push(this);this.url=url;this.posts=0;this.terminated=false;const env={Float32Array,Float64Array,ArrayBuffer,Math,Number,
  postMessage:(message,transfer)=>{const data=structuredClone(message,{transfer});queue.push(()=>{if(!this.terminated)this.onmessage?.({data});});},close(){}};
  env.self=env;vm.createContext(env);this.env=env;
  this.boot=()=>{if(this.terminated)return;assert.ok(resolveObjectURL(url),'deferred script load retains its Blob URL');
    vm.runInContext(actualWorker,env);};
  if(!holdBoot)queue.push(this.boot);
 }
 postMessage(message){if(throwWorkerPost)throw Error('worker-post-denied');this.posts++;
  this.run=()=>{if(!this.terminated)this.env.onmessage({data:structuredClone(message)});};if(!holdWorker)queue.push(this.run);}
 terminate(){this.terminated=true;this.env.onmessage=null;}
};
globalThis.AudioWorkletNode=class{
 constructor(ctx,name,options){this.ctx=ctx;this.connections=[];this.disconnected=false;this.port=port();const dspPort=port();this.port.peer=dspPort;dspPort.peer=this.port;
  const env={Float32Array,Float64Array,Uint8Array,ArrayBuffer,Math,Number,sampleRate:ctx.sampleRate,currentFrame:Math.round(ctx.currentTime*ctx.sampleRate),
   AudioWorkletProcessor:class{constructor(){this.port=dspPort;}},registerProcessor:(n,c)=>{assert.equal(n,name);env.Ctor=c;}};
  vm.createContext(env);vm.runInContext(actualProcessor.replace(/export\{[^}]*\};?\s*$/,''),env);this.processor=new env.Ctor(options);this.env=env;nodes.push(this);
 }
 connect(destination,index=0){this.connections.push([destination,index]);}
 disconnect(index){if(index===undefined)this.disconnected=true;else this.connections=this.connections.filter(c=>c[1]!==index);}
 render(frame,size=128){this.ctx.currentTime=frame/this.ctx.sampleRate;this.env.currentFrame=frame;const out=Array.from({length:16},()=>[new Float32Array(size)]);
  const active=this.processor.process([],out);return {out,active};}
};
const compiled=await build({stdin:{contents:`export * from './${dir}particleResidentBridge';export * from './${dir}particleResidentPrepared';
 export * from './src/features/xensonar/audio/scheduledTonePlaybackBoundary';
 export * from './src/features/xensonar/audio/room3BodyExciterPlaybackBoundary';
 export * from './src/features/xensonar/rootFollow/residentPcmBankBudget';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',
 define:{'import.meta.env':JSON.stringify({VITE_XENSONAR_PARTICLE_RESIDENT_PILOT:'1'})}});
const m=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const frozenBuild=await build({stdin:{contents:`export * from './src/features/xensonar/audio/scheduledTonePlaybackBoundary';export * from './src/features/xensonar/audio/particleSynthTonePlan';export * from './src/features/xensonar/domain/instrumentData';`,resolveDir:process.cwd()},
 bundle:true,write:false,format:'esm',platform:'browser',define:{'import.meta.env':'{}'},plugins:[{name:'frozen-r17',setup(b){b.onLoad({filter:/\/(scheduledTonePlaybackBoundary|particleSynthTonePlan)\.ts$/},({path:p})=>({
  contents:fs.readFileSync('tools/audio/fixtures/r17-particle/'+path.basename(p)+'.txt','utf8'),loader:'ts',resolveDir:path.dirname(p)}));}}]});
const frozen=await import('data:text/javascript;base64,'+Buffer.from(frozenBuild.outputFiles[0].text).toString('base64'));
function fixture(){const ctx=particleContext();ctx.audioWorklet={addModule:url=>{if(fileRuntime)assert.ok(url.startsWith('data:application/javascript;'));return holdModule?new Promise(r=>moduleResolve=r):Promise.resolve();}};
 return {ctx,output:ctx.createGain(),aux:ctx.createGain(),active:{current:[]},releases:0,admissions:0};}
function play(f,extra={}){return m.playScheduledToneWithLifecycle({ctx:f.ctx,activeScheduledTonesRef:f.active,getMainOutput:()=>f.output,
 transientRuntime:{admitVoice:()=>{f.admissions++;return {plan:{gainScale:.7,envelopeScale:1}};},pickTargets:targets=>targets,releaseVoice:()=>{f.releases++;}},recordCount(){},recordAdaptiveAction(){}},
 {freq:440,offset:0,dur:.2,type:'triangle',volume:.3,targetDestinations:[f.aux],...extra,options:{source:'particle',plan:{},...extra.options}});}
async function warm(f){assert.equal(m.prepareParticleResident(f.ctx),true);await turns();flush();return nodes.at(-1);}
function snapshot(){return m.readParticleResidentSnapshot().contexts.at(-1);}
function body(f,options={}){m.triggerRoom3BodyExciterPlayback({audioCtx:f.ctx,enabled:true,bodyEnabled:true,topologyMode:'performance',destination:f.output,noiseBuffer:null,
 modal:{modes:[{freq:440},{freq:660}]},controls:{coupling:.7},recordAudioPressureCount(){}},
 {attack:.002,duration:.11,q:4,highpassHz:100,lowpassHz:4200,bodyGain:.8,noiseGain:0,voices:[
  {type:'sine',ratio:1,gain:.6},{type:'triangle',ratio:2.04,gain:.2,delay:.012},{type:'sine',ratio:2.5,gain:.1,delay:.04,detuneCents:8}]},440,.7,
 {voiceBudget:4,renderClass:'particle',acquireVoice:()=>({gainScale:.73,release:()=>f.releases++}),...options});}
let cases=0;
async function test(name,fn){await fn();cases++;holdArm=holdConsumed=holdStop=holdWorker=holdModule=holdBoot=throwWorkerConstruct=throwWorkerPost=false;m.stopAllParticleResidents();flush();
 assert.equal(m.readResidentPcmBankBudget().bytes,0,name+' credit');assert.equal(m.readParticleResidentSnapshot().contexts.length,0);
 assert.equal(timers.size,0);assert.equal(liveUrls.size,0,name+' URL cleanup');console.log('PASS',name);}
await test('deferred classic Worker starts once after boot receipt and releases URL after bank transfer',async()=>{
 holdBoot=true;const f=fixture();assert.equal(m.prepareParticleResident(f.ctx),true);await turns();
 const worker=workers.at(-1);assert.equal(worker.posts,0);assert.equal(snapshot().workerStage,'booting');assert.ok(resolveObjectURL(worker.url));
 const receive=worker.onmessage;worker.boot();flush();assert.equal(snapshot().state,'ready');assert.equal(snapshot().workerStage,'finished');
 assert.equal(snapshot().workerTransport,'blob-classic');assert.equal(worker.posts,1);assert.ok(worker.terminated);assert.equal(resolveObjectURL(worker.url),undefined);
 receive({data:{type:'worker-ready'}});assert.equal(worker.posts,1,'late duplicate boot cannot rebuild bank');
});
await test('boot and bank timeouts both terminate Worker, release URL/credit and create no renderer',async()=>{
 for(const boot of [true,false]){
  holdBoot=boot;holdWorker=!boot;const f=fixture(),before=nodes.length;m.prepareParticleResident(f.ctx);await turns();if(!boot)flush();
  const worker=workers.at(-1);expire();assert.ok(worker.terminated);assert.equal(resolveObjectURL(worker.url),undefined);assert.equal(nodes.length,before);
  const last=m.readParticleResidentSnapshot().retired.at(-1);
  assert.equal(last.reason,boot?'particle-worker-timeout':'particle-worker-bank-timeout');assert.equal(last.workerStage,boot?'booting':'preparing-bank');
  worker.boot();flush();assert.equal(nodes.length,before);holdBoot=holdWorker=false;
 }
});
await test('stop before boot fences late receipts and revokes exactly the live Worker URL',async()=>{
 holdBoot=true;const f=fixture(),before=nodes.length;m.prepareParticleResident(f.ctx);await turns();
 const worker=workers.at(-1),receive=worker.onmessage;m.stopParticleResident(f.ctx);
 assert.ok(worker.terminated);assert.equal(resolveObjectURL(worker.url),undefined);receive({data:{type:'worker-ready'}});
 assert.equal(worker.posts,0);assert.equal(nodes.length,before);
});
await test('constructor failure releases the URL even without a Worker instance',async()=>{
 throwWorkerConstruct=true;const f=fixture(),before=nodes.length;m.prepareParticleResident(f.ctx);await turns();flush();
 const last=m.readParticleResidentSnapshot().retired.at(-1);
 assert.equal(last.workerError.kind,'construct');assert.equal(last.lastError,'worker-constructor-denied');assert.equal(nodes.length,before);
});
await test('prepare post failure cannot leave a Worker, bank credit or late renderer',async()=>{
 throwWorkerPost=true;const f=fixture(),before=nodes.length;m.prepareParticleResident(f.ctx);await turns();flush();
 const last=m.readParticleResidentSnapshot().retired.at(-1);
 assert.equal(last.reason,'particle-worker-send-error');assert.equal(last.workerError.kind,'post-message');assert.equal(nodes.length,before);
});
await test('message decode failure records its own stage and safely retires preparation',async()=>{
 holdBoot=true;const f=fixture();m.prepareParticleResident(f.ctx);await turns();workers.at(-1).onmessageerror({});
 const last=m.readParticleResidentSnapshot().retired.at(-1);assert.equal(last.reason,'particle-worker-message-error');
 assert.equal(last.workerError.kind,'messageerror');assert.equal(last.workerStage,'booting');
});
await test('bank fault preserves the Worker reason and never starts DSP',async()=>{
 holdWorker=true;const f=fixture(),before=nodes.length;m.prepareParticleResident(f.ctx);await turns();flush();
 const worker=workers.at(-1),session=snapshot().session;
 worker.onmessage({data:{type:'fault',session,reason:'wave-bank',message:'bank-memory-denied'}});
 const last=m.readParticleResidentSnapshot().retired.at(-1);assert.equal(last.reason,'particle-worker-bank-error');assert.equal(last.lastError,'bank-memory-denied');
 assert.equal(last.workerError.kind,'bank');assert.equal(nodes.length,before);
});
await test('actual Worker prepares once, warm scheduled tones make no native nodes',async()=>{
 const f=fixture(),node=await warm(f),before=f.ctx.nodes.length;assert.equal(snapshot().state,'ready');assert.ok(workers.at(-1).terminated);
 for(let i=0;i<8;i++)assert.equal(play(f,{freq:220+i*40,offset:i*.002}),true);flush();
 assert.equal(f.ctx.nodes.length,before);assert.equal(node.connections.length,2);assert.equal(f.active.current.length,8);assert.equal(node.processor.core.activeCount,8);
 let energy=0;for(let frame=0;frame<16000;frame+=128){const {out}=node.render(frame);for(const v of out[0][0])energy+=v*v;flush();}
 assert.ok(energy>1);assert.equal(f.active.current.length,0);assert.equal(f.releases,8);assert.equal(snapshot().buffers,32);assert.equal(snapshot().nativeNodesAvoided,24);
});
await test('cold onset is native; warming never replays that onset',async()=>{
 const f=fixture();assert.equal(play(f),true);assert.equal(f.ctx.nodes.filter(n=>n.kind==='oscillator').length,1);await turns();flush();
 const node=nodes.at(-1);assert.equal(node.processor.core.activeCount,0);assert.equal(play(f,{offset:.03}),true);flush();
 assert.equal(f.ctx.nodes.filter(n=>n.kind==='oscillator').length,1);assert.equal(node.processor.core.activeCount,1);
});
await test('exclusive ownership while Arm is delayed; stale arrival drops the whole attack',async()=>{
 const f=fixture(),node=await warm(f);holdArm=true;assert.equal(play(f),true);flush();assert.equal(f.ctx.nodes.length,2);assert.equal(f.active.current.length,1);
 node.render(512);const held=node.port.peer.held.shift();holdArm=false;node.port.peer.onmessage({data:held});flush();
 assert.equal(node.processor.core.activeCount,0);assert.equal(f.releases,1);assert.equal(f.active.current.length,0);assert.equal(snapshot().rejected,1);
});
await test('duplicate packets cannot produce a second tone or release the original lease',async()=>{
 const f=fixture(),node=await warm(f);holdArm=true;play(f);flush();const held=node.port.peer.held.shift();
 const duplicate=structuredClone(held);holdArm=false;node.port.peer.onmessage({data:held});flush();node.port.peer.onmessage({data:duplicate});flush();
 assert.equal(node.processor.core.activeCount,1);assert.equal(f.releases,0);assert.equal(f.active.current.length,1);
});
await test('pool admission occurs before policy, encoding and node construction',async()=>{
 const f=fixture(),node=await warm(f);
 for(let i=0;i<64;i++){assert.equal(play(f,{offset:.03}),true);flush();}
 assert.equal(play(f,{offset:.03}),false);assert.equal(f.admissions,64);assert.equal(f.ctx.nodes.length,2);assert.equal(node.processor.core.activeCount,64);
 assert.equal(snapshot().cost,64);assert.equal(f.active.current.length,64);
});
await test('bounded port buffers reject burst overflow before additional admissions',async()=>{
 const f=fixture();await warm(f);holdConsumed=true;
 for(let i=0;i<32;i++)assert.equal(play(f),true);flush();assert.equal(play(f),false);assert.equal(f.admissions,32);assert.equal(snapshot().buffers,0);
});
await test('delayed particle bodies use three compiled filters; immediate bodies keep native attack',async()=>{
 const f=fixture(),node=await warm(f);body(f);flush();
 assert.equal(f.ctx.nodes.filter(n=>n.kind==='oscillator').length,1);assert.equal(f.ctx.nodes.filter(n=>n.kind==='filter').length,3);
 assert.equal(node.processor.core.activeCount,2);assert.equal(snapshot().cost,6);assert.equal(snapshot().nativeNodesAvoided,10);
 const rec=node.processor.core.records.find(r=>r[m.P.id]===1);assert.equal(rec[m.P.start],.012*48000);assert.equal(rec[m.P.peakAt],.014*48000);
 for(let frame=0;frame<10000;frame+=128){node.render(frame);flush();}assert.equal(f.releases,2);assert.equal(snapshot().voices,0);
 body(f,{renderClass:undefined});assert.equal(f.ctx.nodes.filter(n=>n.kind==='oscillator').length,4);
});
await test('weighted three-filter pool refuses secondary bodies before their leases',async()=>{
 const f=fixture(),node=await warm(f);for(let i=0;i<16;i++){body(f);flush();}
 assert.equal(node.processor.core.filterCost,96);const before=f.ctx.nodes.length;body(f);flush();
 assert.equal(f.ctx.nodes.length,before+5);assert.equal(node.processor.core.activeCount,32);assert.equal(snapshot().voices,32);
});
await test('processor fault disconnects before releasing leases; subsequent onset may use native',async()=>{
 const f=fixture(),node=await warm(f);play(f);flush();let silenced=false;const oldRelease=node.ctx.nodes.length;
 const original=node.disconnect.bind(node);node.disconnect=index=>{silenced=true;original(index);};
 node.onprocessorerror();assert.ok(silenced);assert.equal(f.releases,1);assert.equal(f.active.current.length,0);
 assert.equal(play(f),true);assert.equal(f.ctx.nodes.length,oldRelease+3);flush();assert.ok(node.disconnected);
});
await test('lost Consumed while Main stalls never permits replay or unbounded buffers',async()=>{
 const f=fixture(),node=await warm(f);holdConsumed=true;play(f);flush();clock+=1600;expire();
 assert.ok(node.disconnected);assert.equal(f.releases,1);assert.equal(f.active.current.length,0);flush();
});
await test('owned voice timeout follows audio time and does not end a paused valid tail',async()=>{
 const f=fixture(),node=await warm(f);play(f);flush();f.ctx.setState('suspended');clock+=20000;expire();
 assert.equal(f.releases,0);assert.equal(snapshot().state,'ready');f.ctx.setState('running');
 for(let frame=0;frame<16000;frame+=128){node.render(frame);flush();}assert.equal(f.releases,1);
});
await test('uncertain Stop keeps bank credit until Released or closed context',async()=>{
 const f=fixture(),node=await warm(f);play(f);flush();holdStop=true;m.stopParticleResident(f.ctx);flush();
 assert.ok(node.disconnected);assert.equal(f.releases,1);assert.ok(m.readResidentPcmBankBudget().bytes>0);
 f.ctx.setState('closed');assert.equal(m.readResidentPcmBankBudget().bytes,0);
});
await test('cleanup during cold Worker or module preparation cannot create a late renderer',async()=>{
 for(const phase of ['worker','module']){
  holdWorker=phase==='worker';holdModule=phase==='module';const f=fixture();m.prepareParticleResident(f.ctx);await turns();
  const n=nodes.length;m.stopParticleResident(f.ctx);if(phase==='module')moduleResolve();await turns();flush();assert.equal(nodes.length,n);
  holdWorker=holdModule=false;
 }
});
await test('React cleanup/remount uses a fresh fenced owner without reviving old claims',async()=>{
 const f=fixture(),a=await warm(f);play(f);flush();m.stopParticleResident(f.ctx);const b=await warm(f);flush();
 assert.notEqual(a.processor.session,b.processor.session);assert.ok(a.disconnected);assert.equal(play(f),true);flush();assert.equal(b.processor.core.activeCount,1);
});
await test('invalid commands, stale deadline and rejected main output release exactly once',async()=>{
 const f=fixture();await warm(f);assert.equal(play(f,{freq:NaN}),false);assert.equal(f.admissions,0);assert.equal(play(f,{options:{intendedStartTimeSec:-.1}}),false);
 assert.equal(f.admissions,0,'known-stale input never enters admission');
 assert.equal(f.releases,0,'known-stale input owns no lease to release');assert.equal(snapshot().voices,0);assert.equal(snapshot().buffers,32);
 const reservation=m.reserveParticleResident(f.ctx,'sine',440,1);assert.ok(reservation);reservation.bridge.cancel(reservation);assert.equal(snapshot().buffers,32);
});
await test('throwing output, admission and body-lease callbacks cannot strand pool credit',async()=>{
 const f=fixture();await warm(f);let releases=0;
 const deps={ctx:f.ctx,activeScheduledTonesRef:f.active,getMainOutput(){throw Error('output');},
  transientRuntime:{admitVoice:()=>({plan:{gainScale:1,envelopeScale:1}}),pickTargets:t=>t,releaseVoice:()=>releases++},recordCount(){},recordAdaptiveAction(){}};
 const req={freq:440,offset:0,dur:.2,type:'sine',volume:.3,options:{source:'particle',plan:{}}};
 assert.throws(()=>m.playScheduledToneWithLifecycle(deps,req),/output/);assert.equal(releases,1);assert.equal(snapshot().cost,0);assert.equal(snapshot().buffers,32);
 deps.transientRuntime.pickTargets=()=>{throw Error('targets');};assert.throws(()=>m.playScheduledToneWithLifecycle(deps,req),/targets/);
 assert.equal(releases,2);assert.equal(snapshot().voices,0);assert.equal(snapshot().buffers,32);
 let leaseCount=0;assert.throws(()=>body(f,{acquireVoice:()=>{if(++leaseCount===2)throw Error('body-lease');return {gainScale:1,release(){}};}}),/body-lease/);
 assert.equal(snapshot().voices,0);assert.equal(snapshot().buffers,32);
});
await test('throwing release callback cannot prevent DSP cleanup or the bank Stop receipt',async()=>{
 const f=fixture(),node=await warm(f);body(f,{acquireVoice:()=>({gainScale:1,release(){throw Error('release');}})});flush();
 m.stopParticleResident(f.ctx);flush();assert.equal(node.processor.core.activeCount,0);assert.equal(m.readResidentPcmBankBudget().bytes,0);
 assert.equal(m.readParticleResidentSnapshot().retired.at(-1).reason,'lease-release-error');
});
await test('one common bank budget; no Worker starts when there is no preparation credit',async()=>{
 const credit=m.reserveResidentPcmBank(32*1024*1024);const f=fixture(),before=workers.length;assert.equal(m.prepareParticleResident(f.ctx),false);
 assert.equal(workers.length,before);assert.equal(play(f),true);assert.equal(f.ctx.nodes.filter(n=>n.kind==='oscillator').length,1);credit.release();
});
await test('every synth preset and gradient corner preserves frozen R17 attack/release marks and levels',async()=>{
 let compared=0;
 const f=fixture(),node=await warm(f);
 for(const preset of frozen.PARTICLE_PRESETS)for(const brightness of [0,1])for(const attackHardness of [0,1]) {
  const plan=frozen.resolveParticleSynthTonePlan({preset:preset.value,freq:220,offset:.023,volume:.4,axes:{brightness,attackHardness},sampleRoute:false,random:()=>.41});
  for(const tone of [...plan.introTones,...plan.mainTones]) {
   const ctx=particleContext(),out=ctx.createGain(),active={current:[]};
   const request={freq:tone.freq,offset:tone.offset,dur:tone.dur,type:tone.type,volume:tone.volume,q:tone.q,cutoff:tone.cutoff,options:{source:'particle',plan:{}}};
   const runtime={admitVoice:()=>({plan:{gainScale:.7,envelopeScale:1}}),pickTargets:targets=>targets,releaseVoice(){}};
   assert.equal(frozen.playScheduledToneWithLifecycle({ctx,getMainOutput:()=>out,activeScheduledTonesRef:active,transientRuntime:runtime,recordCount(){},recordAdaptiveAction(){}},request),true);
   f.ctx.currentTime=0;assert.equal(play(f,request),true);flush();const r=node.processor.core.records.find(r=>r[m.P.id]===node.processor.core.lastCommand);
   const source=ctx.nodes.find(n=>n.kind==='oscillator'),gain=ctx.nodes.find(n=>n.kind==='gain'&&n.automation.length),filter=ctx.nodes.find(n=>n.kind==='filter');
   const peak=gain.automation.find(a=>a[1]==='linearRampToValueAtTime'),decay=gain.automation.find(a=>a[1]==='setTargetAtTime');
   assert.equal(r[m.P.start],source.starts[0][0]*48000);assert.equal(r[m.P.peakAt],peak[3]*48000);
   assert.equal(r[m.P.peak],peak[2]);assert.equal(r[m.P.releaseAt],decay[3]*48000);assert.equal(r[m.P.stop],source.stops[0][0]*48000);
   assert.equal(r[m.P.decayFactor],Math.exp(-1/(decay[4]*48000)));assert.equal(r[m.P.phaseStep],tone.freq/48000);
   const expected=new Float64Array(5);m.writeParticleBiquad(expected,0,{type:'lowpass',frequency:filter.automation[0][2],q:filter.automation[1][2]},48000);
   assert.deepEqual([...r.slice(m.P.coefficients,m.P.coefficients+5)],[...expected]);
   // Each independent oracle case retires its DSP claim; the bridge and routes stay persistent.
   const bank=node.processor.core.bank;node.processor.core.stop('oracle-case');node.processor.core.load(bank);flush();compared++;
  }
 }
 assert.ok(compared>250);console.log('  frozen R17 preset/axis component comparisons:',compared);
});
Date.now=originalDate;
await test('module failure records preparation phase and actual errors without starting a Worker', async()=>{
 const f=fixture(), before=workers.length;
 f.ctx.audioWorklet.addModule=()=>Promise.reject(new Error('module-origin-denied'));
 assert.equal(m.prepareParticleResident(f.ctx),true);await turns();await turns();flush();
 const last=m.readParticleResidentSnapshot().retired.at(-1);
 assert.equal(last.reason,'particle-module-error');assert.equal(last.preparePhase,'module');
 assert.match(last.lastError,/Particle Resident.*module-origin-denied/);assert.equal(workers.length,before);
});
await test('Worker errors retain their distinct phase and message', async()=>{
 const f=fixture();holdWorker=true;assert.equal(m.prepareParticleResident(f.ctx),true);await turns();
 workers.at(-1).onerror({message:'worker-origin-denied',filename:'blob:test-worker',lineno:7,colno:4});
 const last=m.readParticleResidentSnapshot().retired.at(-1);
 assert.equal(last.reason,'particle-worker-error');assert.equal(last.preparePhase,'worker');assert.equal(last.lastError,'worker-origin-denied');
 assert.deepEqual(last.workerError,{kind:'error',message:'worker-origin-denied',filename:'blob:test-worker',line:7,column:4});
});
await test('empty browser Worker error still has usable bounded diagnostics',async()=>{
 holdBoot=true;const f=fixture();m.prepareParticleResident(f.ctx);await turns();workers.at(-1).onerror({message:'',filename:''});
 const last=m.readParticleResidentSnapshot().retired.at(-1);assert.equal(last.lastError,'Worker startup/runtime error');
 assert.equal(last.workerTransport,'blob-classic');assert.equal(last.workerError.filename,null);
});
console.log(JSON.stringify({suite:'R18 production boundary + actual Worker/processor/port transfers',cases}));
