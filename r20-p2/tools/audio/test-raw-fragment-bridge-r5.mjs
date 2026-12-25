import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { build } from 'esbuild';
import { context } from './fixtures/root-follow-node-shell.mjs';

const fileRuntime=process.argv.includes('--file-runtime');
globalThis.window={location:{protocol:fileRuntime?'file:':'https:'},setTimeout:()=>1,clearTimeout(){},dispatchEvent(){}};
globalThis.AudioScheduledSourceNode=class{};
const sourceTs=fs.readFileSync('src/features/xensonar/rootFollow/rawResident/rawResidentProcessorSource.ts','utf8');
const actualSource=JSON.parse(sourceTs.match(/SOURCE=(.*);/s)[1]);
let queue=[], nodes=[], workers=[], holdLoad=false, moduleResolve=null;
const workerTs=fs.readFileSync('src/features/xensonar/rootFollow/rawResident/rawFragmentPreparationWorkerSource.ts','utf8');
const workerSource=JSON.parse(workerTs.match(/SOURCE=(.*);/s)[1]);
let holdWorker=false, holdArm=false;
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
  const receiver=this.peer, data=structuredClone(message,{transfer}); queue.push(()=>{if(holdArm && data.type==='arm'){receiver.held=data;return;}if(!receiver.closed) receiver.onmessage?.({data});});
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
const compiled=await build({stdin:{contents:`export * from './src/features/xensonar/rootFollow/rawResident/rawResidentBridge';
export {scheduleRootFollowMaterialWindow} from './src/features/xensonar/rootFollow/rootFollowMaterialRenderer';
export {ROOT_FOLLOW_GRANULAR_PRESETS} from './src/features/xensonar/rootFollow/rootFollowGranularSettings';
export {stopRootFollowPlaybackNodesBoundary} from './src/features/xensonar/rootFollow/rootFollowRuntimeBoundary';`,resolveDir:process.cwd()},
bundle:true,write:false,format:'esm',platform:'browser',define:{'import.meta.env':JSON.stringify({VITE_XENSONAR_RAW_RESIDENT_DEFAULT:'1'})}});
const m=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
function fixture() {
  const ctx=context(); ctx.audioWorklet={addModule:url=>{if(fileRuntime)assert.ok(url.startsWith('data:application/javascript;'));return holdLoad?new Promise(resolve=>{moduleResolve=resolve;}):Promise.resolve();}};
  const pcm=new Float32Array(96000); for(let i=0;i<pcm.length;i++)pcm[i]=Math.sin(i*.1)*.3;
  const buffer={duration:2,length:pcm.length,sampleRate:48000,numberOfChannels:1,getChannelData:()=>pcm,
    copyFromChannel:(out,_c,start=0)=>out.set(pcm.subarray(start,start+out.length))};
  const entry={id:'raw',name:'raw',bars:1,rootHz:220,role:'loop'};
  const refs={cacheRef:{current:new Map([['raw',buffer]])},gainRef:{current:ctx.createGain()},
    tokenRef:{current:1},timerRef:{current:null},activeNodesRef:{current:new Set()},activeSynthVoicesRef:{current:new Map()}};
  const dynamicRefs={volumeRef:{current:.3},granulationModeRef:{current:'grainy'},granularSettingsRef:{current:m.ROOT_FOLLOW_GRANULAR_PRESETS.grainy},getCurrentRootHzRef:{current:()=>220}};
  const args={ctx,entry,refs,dynamicRefs,quantizeBpm:120,rootFollowLoopTimeMode:'normal',transportAnchor:0,nextSliceStart:.03,sessionAnchorHz:null,materialSmoothedRootHz:null};
  return {args,ctx,refs,buffer,dynamicRefs};
}
let cases=0;
async function test(name,fn){await fn();cases++;m.stopAllRawResidents();flush();assert.equal(m.readRawResidentBankBudget().bytes,0);console.log('PASS',name);}
async function warm(f){const state=await m.scheduleRootFollowMaterialWindow(f.args);await turns();flush();return state;}
async function own(f){const state=await warm(f);assert.equal(m.readRawResidentStatus().state,'ready');const next=await m.scheduleRootFollowMaterialWindow({...f.args,...state});flush();assert.equal(m.readRawResidentStatus().state,'owned');return next;}
await test('actual Worker transfer + actual processor Fragment owns stationary Raw without Main grains',async()=>{
 const f=fixture(),state=await own(f),node=nodes.at(-1),worker=workers.at(-1);
 assert.ok(worker.terminated);assert.equal(worker.closed,true);assert.ok(node.processor.core.cutMap);
 assert.equal(node.processor.core.cutMap.sourceId,node.processor.sourceId);
 assert.ok(f.buffer.getChannelData(0).byteLength>0); // cache never detached
 const sources=f.ctx.nodes.filter(n=>n.kind==='source').length;let energy=0;
 for(let frame=1024;frame<48000*3;frame+=128){const {out}=node.render(frame);for(const channel of out)for(const v of channel){assert.ok(Number.isFinite(v));energy+=v*v;}flush();}
 assert.ok(energy>1);assert.ok(node.processor.core.windows>100);assert.equal(node.processor.core.fault,null);
 assert.equal(f.ctx.nodes.filter(n=>n.kind==='source').length,sources);
 const messages=queue.length;await m.scheduleRootFollowMaterialWindow({...f.args,...state});assert.equal(queue.length,messages); // stationary controls
});
await test('A–Ä replacement during prepare terminates the old Worker and fences captured stale receipt',async()=>{
 holdWorker=true;const f=fixture();await warm(f);const old=workers.at(-1),callback=old.onmessage,input=old.input;
 assert.equal(m.readRawResidentStatus().state,'preparing');assert.equal(m.readRawResidentBankBudget().preparing,true);
 f.refs.tokenRef.current++;await m.scheduleRootFollowMaterialWindow(f.args);await turns();flush();const fresh=workers.at(-1);
 assert.notEqual(old,fresh);assert.ok(old.terminated);
 callback({data:{type:'prepared',...input}});assert.equal(m.readRawResidentStatus().state,'preparing');assert.equal(nodes.at(-1).connections.length,0);
 holdWorker=false;fresh.run();flush();assert.equal(m.readRawResidentStatus().state,'ready');
});
await test('A–Ä replacement while Ready-before-Arm never connects obsolete bank',async()=>{
 const f=fixture();await warm(f);const old=nodes.at(-1);assert.equal(m.readRawResidentStatus().state,'ready');
 f.refs.tokenRef.current++;let state=await m.scheduleRootFollowMaterialWindow(f.args);await turns();flush();
 assert.equal(old.connections.length,0);assert.equal(old.processor.core.left,null);assert.equal(old.processor.core.cutMap,null);
 state=await m.scheduleRootFollowMaterialWindow({...f.args,...state});flush();assert.equal(m.readRawResidentStatus().state,'owned');assert.notEqual(nodes.at(-1),old);
});
await test('A–Ä replacement during Arming discards delayed arm and never catches it up',async()=>{
 holdArm=true;const f=fixture();const state=await warm(f);await m.scheduleRootFollowMaterialWindow({...f.args,...state});flush();const old=nodes.at(-1);assert.equal(old.processor.core.program,null);
 const held=old.port.peer.held;f.refs.tokenRef.current++;m.stopRootFollowPlaybackNodesBoundary(f.refs);flush();
 old.port.peer.onmessage?.({data:held});assert.equal(old.processor.core.program,null);assert.equal(old.processor.core.left,null);assert.ok(old.disconnected);holdArm=false;
});
await test('A–Ä replacement while Owned immediately stops old bank, stale status cannot own new one',async()=>{
 const f=fixture();const state=await own(f),old=nodes.at(-1);old.render(2048);flush();const stale={type:'owned',session:old.processor.session,token:old.processor.token,sourceId:old.processor.sourceId,asset:old.processor.asset,firstWindowSec:.03};const cb=old.port.onmessage;
 f.refs.tokenRef.current++;await m.scheduleRootFollowMaterialWindow({...f.args,...state});await turns();flush();cb({data:stale});
 assert.equal(old.processor.core.left,null);assert.equal(old.processor.core.pool.count,0);assert.equal(m.readRawResidentStatus().state,'ready');
});
await test('A–Ä replacement during Drain preserves new owner and releases both banks exactly',async()=>{
 const f=fixture();let state=await own(f),old=nodes.at(-1);old.render(2048);flush();
 const replacement={...f.buffer,getChannelData:()=>f.buffer.getChannelData(0).slice()};f.refs.cacheRef.current.set('raw',replacement);
 const p=m.scheduleRootFollowMaterialWindow({...f.args,...state});await turns();flush();state=await p;assert.equal(old.processor.core.generating,false);
 f.refs.tokenRef.current++;await m.scheduleRootFollowMaterialWindow({...f.args,...state});await turns();flush();
 state=await m.scheduleRootFollowMaterialWindow({...f.args,...state});flush();const fresh=nodes.at(-1),session=m.readRawResidentStatus().session;
 for(let frame=2176;frame<24000;frame+=128){old.render(frame);fresh.render(frame);flush();}
 assert.equal(m.readRawResidentStatus().session,session);assert.equal(m.readRawResidentStatus().state,'owned');assert.equal(old.processor.core.cutMap,null);assert.ok(old.disconnected);
});
await test('Worker fault, timeout, corrupt descriptor and cold nonfinite PCM all remain Legacy',async()=>{
 for(const kind of ['workererror','timeout','descriptor','nonfinite']){
  holdWorker=true;const f=fixture();if(kind==='nonfinite')f.buffer.getChannelData(0)[2]=NaN;
  const state=await warm(f),worker=workers.at(-1),node=nodes.at(-1);
  if(kind==='workererror')worker.onerror();else if(kind==='timeout')expireTimer(10000);
  else if(kind==='descriptor')worker.onmessage({data:{type:'prepared',...worker.input,map:{version:900}}});else worker.run();
  flush();assert.equal(m.readRawResidentStatus().state,'fault');assert.equal(node.connections.length,0);assert.ok(worker.terminated);assert.equal(m.readRawResidentBankBudget().bytes,0);
  const before=f.ctx.nodes.filter(n=>n.kind==='source').length;f.ctx.currentTime=.03;await m.scheduleRootFollowMaterialWindow({...f.args,...state});assert.ok(f.ctx.nodes.filter(n=>n.kind==='source').length>before,kind);
  m.stopRootFollowPlaybackNodesBoundary(f.refs);flush();
 }holdWorker=false;
});
await test('one cold preparation only: another bank remains Legacy, no queued warm job',async()=>{
 holdWorker=true;const a=fixture();await warm(a);const before=workers.length,b=fixture();await warm(b);assert.equal(workers.length,before);assert.ok(b.ctx.nodes.some(n=>n.kind==='source'));
 m.stopRootFollowPlaybackNodesBoundary(a.refs);flush();assert.equal(m.readRawResidentBankBudget().preparing,false);await warm(b);assert.equal(workers.length,before+1);holdWorker=false;
});
await test('token retirement during yielded PCM copy releases the cold-job slot',async()=>{
 const f=fixture(),pcm=new Float32Array(300000);const buffer={...f.buffer,length:pcm.length,duration:pcm.length/48000,getChannelData:()=>pcm};f.refs.cacheRef.current.set('raw',buffer);
 holdWorker=true;await m.scheduleRootFollowMaterialWindow(f.args);await turns();assert.equal(m.readRawResidentBankBudget().preparing,true);
 f.refs.tokenRef.current++;expireTimer(0);await turns();flush();assert.equal(m.readRawResidentBankBudget().bytes,0);assert.equal(m.readRawResidentBankBudget().preparing,false);
 const fresh=fixture(),count=nodes.length;await warm(fresh);assert.equal(nodes.length,count+1);holdWorker=false;
});
await test('pending addModule preparation times out and never transfers late',async()=>{
 holdLoad=true;const f=fixture(),before=nodes.length;await warm(f);assert.equal(m.readRawResidentBankBudget().preparing,true);
 expireTimer(10000);assert.equal(m.readRawResidentBankBudget().preparing,false);assert.equal(m.readRawResidentBankBudget().bytes,0);moduleResolve();await turns();flush();assert.equal(nodes.length,before);assert.equal(m.readRawResidentStatus().state,'fault');holdLoad=false;
});
await test('cold unsupported Fragment frame/channel/Worker caps stay Legacy',async()=>{
 for(const kind of ['frame','channels','worker']){const f=fixture(),before=nodes.length;const workerCtor=globalThis.Worker;
  if(kind==='frame')f.buffer.length=1048577;else if(kind==='channels')f.buffer.numberOfChannels=3;else globalThis.Worker=undefined;
  await warm(f);assert.equal(nodes.length,before);assert.ok(f.ctx.nodes.some(n=>n.kind==='source'));globalThis.Worker=workerCtor;m.stopRootFollowPlaybackNodesBoundary(f.refs);flush();
 }
});
await test('Fragment→Base reuses bank; Base→Fragment drains at exact future boundary then warms',async()=>{
 const f=fixture();let state=await own(f),old=nodes.at(-1);old.render(2048);flush();
 f.dynamicRefs.granularSettingsRef.current=m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing;f.dynamicRefs.granulationModeRef.current='flowing';
 await m.scheduleRootFollowMaterialWindow({...f.args,...state});flush();assert.equal(nodes.at(-1),old);assert.equal(old.processor.core.program.mode,'base');
 m.stopRootFollowPlaybackNodesBoundary(f.refs);flush();const b=fixture();b.dynamicRefs.granularSettingsRef.current=m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing;b.dynamicRefs.granulationModeRef.current='flowing';state=await own(b);const base=nodes.at(-1);base.render(2048);flush();const boundary=base.processor.core.nextWindowSec;
 b.dynamicRefs.granularSettingsRef.current=m.ROOT_FOLLOW_GRANULAR_PRESETS.grainy;b.dynamicRefs.granulationModeRef.current='grainy';const before=b.ctx.nodes.filter(n=>n.kind==='source').length;
 const p=m.scheduleRootFollowMaterialWindow({...b.args,...state});await turns();flush();state=await p;
 assert.equal(base.processor.core.generating,false);assert.ok(b.ctx.nodes.filter(n=>n.kind==='source').slice(before).every(n=>n.starts[0][0]>=boundary-1e-9));
});
await test('aggregate budget covers preparing banks; reserve happens before any PCM copy',async()=>{
 holdLoad=true;const f=fixture();let copies=0;const big={...f.buffer,length:1048576,numberOfChannels:2,sampleRate:48000,getChannelData:()=>{copies++;throw new Error('must-not-copy');}};
 const program={mode:'fragment',transportAnchorSec:0,desiredLoopDurationSec:.25,loopStartSec:.1,loopEndSec:.9,stepSec:.024,windowSec:.048,rawTargetHz:220,entryRootHz:220,sessionAnchorHz:null,smoothedRootHz:null,tuning:{grainWindowScale:1,grainSpacingScale:1,jitterScale:1,sourceDurationScale:1,maxGrains:8,microCutSafety:true,sourceStartGuardMs:0,grainTimeDitherMs:0,grainSourceDitherMs:0,microCutSearchRadiusMs:4}};
 const a={ctx:f.ctx,refs:f.refs,buffer:big,entryId:'A',destination:f.refs.gainRef.current,eligible:true,program,firstWindowSec:.03};await m.tryRawResident(a);assert.ok(m.readRawResidentBankBudget().bytes>17e6);assert.equal(copies,0);
 const second=fixture(),largeBase={...second.buffer,length:4194304,numberOfChannels:1};await m.tryRawResident({...a,ctx:second.ctx,refs:second.refs,buffer:largeBase,destination:second.refs.gainRef.current,program:{...program,mode:'base',tuning:{...program.tuning,microCutSafety:false}}});assert.equal(m.readRawResidentBankBudget().bytes<32*1024*1024,true);assert.equal(copies,0);
 m.stopAllRawResidents();moduleResolve();await turns();flush();holdLoad=false;
});
await test('unacknowledged DSP stop retains bank credit; confirmed stop releases it once',async()=>{
 const f=fixture();await own(f);const node=nodes.at(-1),cb=node.port.onmessage,before=m.readRawResidentBankBudget().bytes;
 m.stopAllRawResidents();assert.equal(m.readRawResidentBankBudget().bytes,before);assert.ok(node.disconnected);
 // Delay stop delivery; old session cannot establish readiness, but may release its own bank.
 cb({data:{type:'ready',session:node.processor.session,asset:node.processor.asset,token:node.processor.token,sourceId:node.processor.sourceId,frameCount:96000,sampleRate:48000,channelCount:1}});assert.equal(m.readRawResidentStatus().state,'stopped');
 flush();assert.equal(node.processor.core.left,null);assert.equal(node.processor.core.cutMap,null);assert.equal(m.readRawResidentBankBudget().bytes,0);
 cb({data:{type:'released',session:node.processor.session,asset:node.processor.asset,token:node.processor.token,sourceId:node.processor.sourceId}});assert.equal(m.readRawResidentBankBudget().bytes,0);
});
console.log(`${cases} R5 actual Worker/processor/lifecycle cases passed (shell, not browser/physical evidence)`);
