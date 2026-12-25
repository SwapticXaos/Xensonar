import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {particleContext,graphSignature} from './fixtures/particle-node-shell.mjs';

const dir='src/features/xensonar/audio/particleResident/';
globalThis.window={dispatchEvent(){},setTimeout:()=>1,clearTimeout(){}};
globalThis.AudioScheduledSourceNode=class{};
async function load(frozen=false) {
 const out=await build({stdin:{contents:`export * from './${dir}particleResidentCore';export * from './${dir}particleResidentPrepared';
 export * from './src/features/xensonar/audio/scheduledTonePlaybackBoundary';
 export * from './src/features/xensonar/audio/room3BodyExciterPlaybackBoundary';
 export * from './src/features/xensonar/audio/particleSynthTonePlan';
 export * from './src/features/resonance/modalBody';export * from './src/features/xensonar/domain/instrumentData';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',
 define:{'import.meta.env':'{}'},plugins:frozen?[{name:'frozen-r17',setup(b){b.onLoad({filter:/\/(scheduledTonePlaybackBoundary|room3BodyExciterPlaybackBoundary|particleSynthTonePlan)\.ts$/},({path:p})=>({
   contents:fs.readFileSync('tools/audio/fixtures/r17-particle/'+path.basename(p)+'.txt','utf8'),loader:'ts',resolveDir:path.dirname(p)}));}}]:[]});
 return import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
}
const m=await load(),old=await load(true),bank=m.prepareParticleWaveBank();
let cases=0;function test(name,fn){fn();cases++;console.log('PASS',name);}
function fixture(api,request,scale=1) {
 const ctx=particleContext(),output=ctx.createGain(),aux=ctx.createGain(),active={current:[]};let released=0;
 const ticket={plan:{envelopeScale:scale,gainScale:.73}};
 const transient={admitVoice:()=>ticket,pickTargets:targets=>targets,releaseVoice:()=>released++};
 const ok=api.playScheduledToneWithLifecycle({ctx,getMainOutput:()=>output,activeScheduledTonesRef:active,transientRuntime:transient,recordCount(){},recordAdaptiveAction(){}},
  {...request,targetDestinations:[aux],options:{source:'particle',plan:{},...request.options}});
 return {ctx,ok,active,released,signature:graphSignature(ctx)};
}
for(const type of ['sine','triangle','square','sawtooth'])for(const dur of [.018,.11,.42,1.2])for(const offset of [0,.023])for(const scale of [1,1.35]) {
 test(`native graph remains R17 ${type} dur=${dur} offset=${offset} scale=${scale}`,()=>{
  const req={freq:440,offset,dur,type,volume:.37,q:7.3,cutoff:3800};
  const a=fixture(old,req,scale),b=fixture(m,req,scale);assert.equal(b.ok,a.ok);assert.deepEqual(b.signature,a.signature);
 });
}
for(const preset of m.PARTICLE_PRESETS)for(const brightness of [0,1])for(const attackHardness of [0,1]) {
 test(`native body remains R17 ${preset.value} brightness=${brightness} attack=${attackHardness}`,()=>{
  function trace(api){const ctx=particleContext(),destination=ctx.createGain();api.triggerRoom3BodyExciterPlayback({audioCtx:ctx,enabled:true,bodyEnabled:true,
   topologyMode:'performance',destination,noiseBuffer:{},modal:{modes:[{freq:440},{freq:660}]},controls:{coupling:.7},recordAudioPressureCount(){}},
   api.getParticleBodyExciterProfile(preset.value,{brightness,attackHardness}),220,.5,{voiceBudget:4,renderClass:'particle',acquireVoice:()=>({gainScale:.73,release(){}})});
   return graphSignature(ctx);}
  assert.deepEqual(trace(m),trace(old));
 });
}
test('cold waveform bank is bounded, finite, continuous and harmonic indexed',()=>{
 assert.equal(bank.byteLength,m.PARTICLE_BANK_BYTES);assert.equal(m.validParticleBank(bank),true);
 for(const x of bank)assert.ok(Number.isFinite(x));
 for(let table=0;table<bank.length;table+=m.PARTICLE_TABLE_STRIDE){assert.equal(bank[table],0);assert.equal(bank[table+m.PARTICLE_PHASE_SIZE],0);}
 assert.ok(m.particleWaveTableOffset('sawtooth',440,48000)!==m.particleWaveTableOffset('sawtooth',450,48000));
});
test('Q units, low/highpass endpoints and independent cookbook equations',()=>{
 for(const type of ['lowpass','highpass','bandpass'])for(const q of [.5,1,7.8]) {
  const r=new Float64Array(5);m.writeParticleBiquad(r,0,{type,frequency:2600,q},48000);
  const w=2*Math.PI*2600/48000,a=Math.sin(w)/(2*(type==='bandpass'?q:10**(q/20))),c=Math.cos(w);
  const b0=type==='bandpass'?a:type==='lowpass'?(1-c)/2:(1+c)/2;
  assert.deepEqual([...r],[b0/(1+a),(type==='bandpass'?0:type==='lowpass'?1-c:-(1+c))/(1+a),(type==='bandpass'?-b0:b0)/(1+a),-2*c/(1+a),(1-a)/(1+a)]);
 }
 for(const type of ['lowpass','highpass','bandpass'])for(const f of [0,24000]){const r=new Float64Array(5);m.writeParticleBiquad(r,0,{type,frequency:f,q:1},48000);assert.ok([...r].every(Number.isFinite));}
});
function record(sr=48000,overrides={}) {
 const program={frequency:440,type:'sine',filters:[{type:'lowpass',frequency:2600,q:1}],
  envelope:{start:.03,peakAt:.041,releaseAt:.11,stop:.23,floor:.0001,peak:.4,mode:'target',timeConstant:.01,floorAt:.23},...overrides};
 const r=new Float64Array(m.PARTICLE_RECORD_WORDS);m.encodeParticleOscillator(r,1,5,program,sr,0);return r;
}
function render(r,lengths=[128],sr=48000) {
 const core=new m.ParticleResidentCore(sr);assert.ok(core.load(bank));assert.equal(core.arm(r,0),null);
 const channels=Array.from({length:3},()=>new Float32Array(Math.ceil(r[m.P.stop])+1024));let frame=0,n=0;
 while(frame<channels[0].length) {
  const size=Math.min(lengths[n++%lengths.length],channels[0].length-frame),out=channels.map(()=>[new Float32Array(size)]);
  core.render(frame,out);out.forEach((c,i)=>channels[i].set(c[0],frame));frame+=size;
 }
 return {core,channels};
}
for(const sr of [32000,44100,48000,96000])test(`attack deadline, full decay and partition invariance sr=${sr}`,()=>{
 const r=record(sr),a=render(r,[128],sr),b=render(r,[73,256,512,91],sr);
 assert.deepEqual(a.channels,b.channels);assert.equal(a.core.activeCount,0);assert.equal(a.core.filterCost,0);
 for(let i=0;i<Math.ceil(r[m.P.start]);i++)assert.equal(a.channels[0][i],0);
 assert.ok(a.channels[0].some(x=>x!==0));assert.deepEqual(a.channels[0],a.channels[2]);assert.ok(a.channels[1].every(x=>x===0));
 for(let i=Math.ceil(r[m.P.stop]);i<a.channels[0].length;i++)assert.equal(a.channels[0][i],0);
});
test('analytic sine + independent filter and envelope oracle, including fractional marks',()=>{
 const sr=48000,r=record(sr,{envelope:{start:.030003,peakAt:.041007,releaseAt:.110009,stop:.230013,floor:.0001,peak:.4,mode:'target',timeConstant:.01,floorAt:.230013}}),{channels}=render(r);
 const co=[...r.slice(m.P.coefficients,m.P.coefficients+5)];let x1=0,x2=0,y1=0,y2=0,max=0;
 for(let f=Math.ceil(r[m.P.start]);f<Math.ceil(r[m.P.stop]);f++){
  const x=Math.sin((f-Math.ceil(r[m.P.start]))*2*Math.PI*440/sr),y=co[0]*x+co[1]*x1+co[2]*x2-co[3]*y1-co[4]*y2;
  x2=x1;x1=x;y2=y1;y1=y;
  const t=f/sr,e=t<.041007?.0001+(.4-.0001)*(t-.030003)/(.041007-.030003):t<.110009?.4:.0001+(.4-.0001)*Math.exp(-(t-.110009)/.01);
  max=Math.max(max,Math.abs(channels[0][f]-Math.fround(Math.fround(y)*e)));
 }
 // 2048-point linear sine interpolation has a theoretical source error ~1.18e-6.
 assert.ok(max<1e-6,`max independent sine+filter/envelope error ${max}`);
});
test('late attack, duplicate, invalid records and bounded weighted pool',()=>{
 const core=new m.ParticleResidentCore(48000);core.load(bank);const r=record();
 assert.equal(core.arm(r,2000),'late-attack');assert.equal(core.arm(r,0),'duplicate');
 for(let id=2;id<66;id++){r[m.P.id]=id;assert.equal(core.arm(r,0),null);}r[m.P.id]=66;assert.equal(core.arm(r,0),'pool-full');
 assert.equal(core.activeCount,64);assert.equal(core.filterCost,64);core.stop();assert.equal(core.activeCount,0);
 const c=new m.ParticleResidentCore(48000);c.load(bank);const b=record(48000,{filters:Array(3).fill({type:'lowpass',frequency:2600,q:1})});
 for(let id=1;id<=32;id++){b[m.P.id]=id;assert.equal(c.arm(b,0),null);}b[m.P.id]=33;assert.equal(c.arm(b,0),'pool-full');
 const broken=record();broken[m.P.id]=100;broken[m.P.attackSlope]=NaN;assert.equal(c.arm(broken,0),'record');
});
test('context-frame label gaps do not invalidate the resident render clock',()=>{
 const steady=new m.ParticleResidentCore(48000),gapped=new m.ParticleResidentCore(48000);
 steady.load(bank);gapped.load(bank);assert.equal(steady.arm(record(),0),null);assert.equal(gapped.arm(record(),0),null);
 const a=[],b=[];
 for(let q=0;q<24;q++){
  const oa=[[new Float32Array(128)]],ob=[[new Float32Array(128)]];
  steady.render(q*128,oa);
  const contextFrame=q===1?256:q===2?384:q===3?384:q*128;
  gapped.render(contextFrame,ob);
  a.push(...oa[0][0]);b.push(...ob[0][0]);
 }
 assert.equal(gapped.fault,null);assert.deepEqual(b,a);
});
test('voices armed after a context-label gap map once into the local render timeline',()=>{
 const steady=new m.ParticleResidentCore(48000),gapped=new m.ParticleResidentCore(48000);steady.load(bank);gapped.load(bank);
 const preA=[],preB=[];
 for(let q=0;q<4;q++){const oa=[[new Float32Array(128)]],ob=[[new Float32Array(128)]];steady.render(q*128,oa);gapped.render(q===1?256:q===2?384:q===3?512:q*128,ob);preA.push(...oa[0][0]);preB.push(...ob[0][0]);}
 assert.deepEqual(preB,preA);
 const a=record(),b=record();a[m.P.id]=2;b[m.P.id]=2;
 // Both records are 384 context frames in the future at admission, despite the
 // gapped renderer carrying a different outer currentFrame label.
 const steadyFrame=512,gappedFrame=896;
 const aShift=steadyFrame+384-a[m.P.start],bShift=gappedFrame+384-b[m.P.start];
 for(const key of [m.P.start,m.P.peakAt,m.P.releaseAt,m.P.stop,m.P.floorAt]){a[key]+=aShift;b[key]+=bShift;}
 assert.equal(steady.arm(a,steadyFrame),null);assert.equal(gapped.arm(b,gappedFrame),null);
 const tailA=[],tailB=[];for(let q=0;q<32;q++){const oa=[[new Float32Array(128)]],ob=[[new Float32Array(128)]];steady.render(steadyFrame+q*128,oa);gapped.render(gappedFrame+q*128,ob);tailA.push(...oa[0][0]);tailB.push(...ob[0][0]);}
 assert.equal(gapped.fault,null);assert.deepEqual(tailB,tailA);
});
test('large context discontinuity drops old voices but keeps the resident warm',()=>{
 const core=new m.ParticleResidentCore(48000);core.load(bank);const ended=[];core.onEnded=(...args)=>ended.push(args);
 const first=record();first[m.P.id]=1;assert.equal(core.arm(first,0),null);
 const out=[[new Float32Array(128)]];core.render(0,out);
 core.render(48000,out);
 assert.equal(core.fault,null);assert.equal(core.activeCount,0);assert.deepEqual(ended,[[1,'clock-reset']]);
 const next=record();next[m.P.id]=2;const delta=48256-next[m.P.start];
 for(const key of [m.P.start,m.P.peakAt,m.P.releaseAt,m.P.stop,m.P.floorAt])next[key]+=delta;
 assert.equal(core.arm(next,48128),null);
 core.render(48128,out);assert.equal(core.fault,null);assert.equal(core.activeCount,1);
});
test('steady render uses fixed typed arrays and no trig/exp/pow',()=>{
 const core=new m.ParticleResidentCore(48000);core.load(bank);core.arm(record(),0);const out=[[new Float32Array(128)]];
 const original={sin:Math.sin,cos:Math.cos,exp:Math.exp,pow:Math.pow};
 const F32=globalThis.Float32Array,F64=globalThis.Float64Array;
 try {for(const key of Object.keys(original))Math[key]=()=>{throw Error('hot '+key);};globalThis.Float32Array=globalThis.Float64Array=class {constructor(){throw Error('hot allocation');}};
  for(let frame=0;frame<8192;frame+=128)core.render(frame,out);assert.equal(core.fault,null);
 }finally{Object.assign(Math,original);globalThis.Float32Array=F32;globalThis.Float64Array=F64;}
});
console.log(JSON.stringify({suite:'R18 particle core and frozen R17 native contracts',cases,bankBytes:bank.byteLength}));
