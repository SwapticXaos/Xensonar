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
let queue=[], nodes=[], holdLoad=false, moduleResolve=null;
function port() { return {onmessage:null,closed:false,close(){this.closed=true;},postMessage(message){
  const receiver=this.peer; queue.push(()=>{if(!receiver.closed) receiver.onmessage?.({data:structuredClone(message)});});
}}; }
function flush() { let n=0; while(queue.length) {assert.ok(n++<1000); queue.shift()();} }
async function turns() { for(let i=0;i<6;i++) await Promise.resolve(); }
globalThis.AudioWorkletNode=class {
  constructor(ctx,name,options) {
    this.ctx=ctx; this.connections=[]; this.disconnected=false; this.port=port(); const dspPort=port();
    this.port.peer=dspPort; dspPort.peer=this.port;
    const env={Float32Array,Float64Array,ArrayBuffer,Math,Number,sampleRate:ctx.sampleRate,currentFrame:Math.floor(ctx.currentTime*ctx.sampleRate),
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
  const dynamicRefs={volumeRef:{current:.3},granulationModeRef:{current:'flowing'},granularSettingsRef:{current:m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing},getCurrentRootHzRef:{current:()=>220}};
  const args={ctx,entry,refs,dynamicRefs,quantizeBpm:120,rootFollowLoopTimeMode:'normal',transportAnchor:0,nextSliceStart:.03,sessionAnchorHz:null,materialSmoothedRootHz:null};
  return {args,ctx,refs,buffer,dynamicRefs};
}
let cases=0;
async function test(name,fn){await fn();cases++;m.stopAllRawResidents();flush();console.log('PASS',name);}
await test('actual processor exclusive handoff, resident stalls, same Dirty bus and reverse fallback',async()=>{
  const {args,ctx,refs,dynamicRefs}=fixture(); let state=await m.scheduleRootFollowMaterialWindow(args);
  const legacy=ctx.nodes.filter(n=>n.kind==='source'), count=legacy.length;assert.ok(count>0);
  await turns();flush();assert.equal(m.readRawResidentStatus().state,'ready');
  ctx.currentTime=.01;state=await m.scheduleRootFollowMaterialWindow({...args,...state});
  const node=nodes.at(-1);flush();assert.equal(m.readRawResidentStatus().state,'owned');
  assert.equal(node.processor.core.nextWindowSec,state.nextSliceStart);
  assert.equal(node.connections[0],legacy[0].connections[0].connections[0]);
  assert.equal(ctx.nodes.filter(n=>n.kind==='source').length,count);
  let energy=0;for(let frame=512;frame<48000*3;frame+=128){const {out}=node.render(frame);energy+=out[0].reduce((a,x)=>a+x*x,0);flush();}
  assert.ok(energy>1);assert.ok(node.processor.core.windows>65);assert.equal(node.processor.core.fault,null);
  const boundary=node.processor.core.nextWindowSec;
  dynamicRefs.granularSettingsRef.current=m.ROOT_FOLLOW_GRANULAR_PRESETS.grainy;dynamicRefs.granulationModeRef.current='grainy';
  const reverse=m.scheduleRootFollowMaterialWindow({...args,...state});await turns();flush();await reverse;
  assert.equal(node.processor.core.generating,false);
  const added=ctx.nodes.filter(n=>n.kind==='source').slice(count);assert.ok(added.length>0);
  assert.ok(added.every(n=>n.starts[0][0]>=boundary-1e-9));
  for(let frame=Math.ceil(ctx.currentTime*48000);frame<48000*3.5;frame+=128){node.render(frame);flush();}
  assert.ok(node.disconnected);assert.equal(node.processor.core.left,null);
  m.stopRootFollowPlaybackNodesBoundary(refs);assert.equal(refs.gainRef.current,null);
});
await test('stop during addModule cannot reconnect or transfer late',async()=>{
  holdLoad=true;const {args,refs}=fixture();await m.scheduleRootFollowMaterialWindow(args);const before=nodes.length;
  refs.tokenRef.current++;m.stopRootFollowPlaybackNodesBoundary(refs);moduleResolve();await turns();flush();
  assert.equal(nodes.length,before);holdLoad=false;
});
await test('stale receipt and wrong full-bank receipt do not establish ownership',async()=>{
  const {args}=fixture();await m.scheduleRootFollowMaterialWindow(args);await turns();const node=nodes.at(-1);
  queue=[];node.port.onmessage({data:{type:'ready',session:node.processor.session-1,asset:node.processor.asset,token:node.processor.token,sourceId:node.processor.sourceId,frameCount:96000,sampleRate:48000,channelCount:1}});
  assert.equal(m.readRawResidentStatus().state,'preparing');
  node.port.onmessage({data:{type:'ready',session:node.processor.session,asset:node.processor.asset,token:node.processor.token,sourceId:node.processor.sourceId,frameCount:8192,sampleRate:48000,channelCount:1}});
  assert.equal(m.readRawResidentStatus().state,'fault');assert.ok(node.disconnected);assert.equal(node.connections.length,0);
});
await test('late arm faults rather than replaying a reserved window',async()=>{
  const {args,ctx}=fixture();let state=await m.scheduleRootFollowMaterialWindow(args);await turns();flush();
  state=await m.scheduleRootFollowMaterialWindow({...args,...state});const node=nodes.at(-1);
  ctx.currentTime=1;node.env.currentFrame=48000;flush();
  assert.equal(m.readRawResidentStatus().state,'fault');assert.equal(node.processor.core.windows,0);
  const before=ctx.nodes.filter(n=>n.kind==='source').length;
  await m.scheduleRootFollowMaterialWindow({...args,...state});assert.ok(ctx.nodes.filter(n=>n.kind==='source').length>before);
});
await test('processorerror terminates DSP; cold fallback owns future windows',async()=>{
  const {args,ctx}=fixture();let state=await m.scheduleRootFollowMaterialWindow(args);await turns();flush();
  state=await m.scheduleRootFollowMaterialWindow({...args,...state});const node=nodes.at(-1);flush();node.render(4096);
  node.onprocessorerror();flush();assert.equal(m.readRawResidentStatus().state,'fault');assert.ok(node.disconnected);
  assert.equal(node.render(4224).active,false);assert.equal(node.processor.core.left,null);
  const before=ctx.nodes.filter(n=>n.kind==='source').length;
  await m.scheduleRootFollowMaterialWindow({...args,...state});assert.ok(ctx.nodes.filter(n=>n.kind==='source').length>before);
});
await test('unsupported channels and absent AudioWorklet stay wholly legacy',async()=>{
  for(const kind of ['channels','missing']) {const {args,ctx,buffer}=fixture();if(kind==='channels')buffer.numberOfChannels=3;else delete ctx.audioWorklet;
    const before=nodes.length;await m.scheduleRootFollowMaterialWindow(args);await turns();flush();assert.equal(nodes.length,before);
    assert.ok(ctx.nodes.some(n=>n.kind==='source'));m.stopRootFollowPlaybackNodesBoundary(args.refs);}
});
await test('old draining tails cannot overwrite replacement ownership',async()=>{
  const {args,ctx,refs,buffer}=fixture();let state=await m.scheduleRootFollowMaterialWindow(args);await turns();flush();
  state=await m.scheduleRootFollowMaterialWindow({...args,...state});const old=nodes.at(-1);flush();old.render(4096);flush();
  const replacement={...buffer,getChannelData:()=>buffer.getChannelData(0).slice()};refs.cacheRef.current.set('raw',replacement);
  const reverse=m.scheduleRootFollowMaterialWindow({...args,...state});await turns();flush();state=await reverse;
  state=await m.scheduleRootFollowMaterialWindow({...args,...state});await turns();flush();
  state=await m.scheduleRootFollowMaterialWindow({...args,...state});const fresh=nodes.at(-1);flush();
  assert.notEqual(fresh,old);assert.equal(m.readRawResidentStatus().state,'owned');
  const currentSession=m.readRawResidentStatus().session;
  for(let frame=4224;frame<30000;frame+=128){old.render(frame);fresh.render(frame);flush();}
  assert.ok(old.disconnected);assert.equal(m.readRawResidentStatus().state,'owned');
  assert.equal(m.readRawResidentStatus().session,currentSession);assert.equal(fresh.processor.core.generating,true);
  assert.equal(ctx.nodes.filter(n=>n.kind==='source').filter(n=>n.starts.length===0).length,0);
});
console.log(`${cases} actual processor/bridge cases passed (shell evidence, not browser audio)`);
