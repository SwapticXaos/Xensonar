'use strict';
// HOLD-STEM-01: the C11 tap path keeps its producers resident and caches finished taps per program.
// Oracle: every tap must be bit-identical to the one a fresh kernel (the previous behaviour) renders.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const backend=require('./helpers/load_section.cjs').readEntrophonBackend();
const asset=fs.readFileSync(path.join(root,'src/audio/entrophon/01_wasm_asset.js'),'utf8');
const worklet=backend.match(/T8\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/),wasm=asset.match(/jMe\s*=\s*("(?:\\.|[^"\\])*")/);
const nodal=fs.readFileSync(path.join(root,'src/nodal/04_audio_runtime.js'),'utf8');
const clockFns=['xenHoldClockCheck','xenHoldClockTime','xenHoldStepFrame'].map(n=>{const a=nodal.indexOf('function '+n+'(');let i=nodal.indexOf('{',a),d=0;for(;;i++){if(nodal[i]==='{')d++;else if(nodal[i]==='}'&&--d===0)break}return nodal.slice(a,i+1)});
const code='const __xenHoldClock={check:'+clockFns[0]+',time:'+clockFns[1]+',step:'+clockFns[2]+'};\n'+vm.runInNewContext(worklet[1]),bytes=Buffer.from(JSON.parse(wasm[1]),'base64');
const SR=48000;
async function setup(){
 const box={sampleRate:SR,currentFrame:0,console,Uint32Array,Float32Array,Float64Array,Int16Array,Int32Array,Uint8Array,ArrayBuffer,WebAssembly,
  AudioWorkletProcessor:class{constructor(){this.port={events:[],postMessage(x){this.events.push(x)},start(){}}}},registerProcessor(n,C){box.Processor=C}};
 vm.createContext(box);vm.runInContext(code,box);const h=new box.Processor({});
 await h.onMessage({type:'INIT',wasmBytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),profile:1,completionBatchVersion:1});
 assert(h.ready);await h.onMessage({type:'SET_MUTED',muted:false});h.__box=box;return h;
}
function tone(freq,life,mask=0){
 const r=new Uint32Array(64),f=new Float32Array(r.buffer);r[0]=0x102;r[5]=1;r[6]=0;f[8]=freq;
 f[20]=.12;f[21]=.06;r[22]=Math.round(.005*SR);r[23]=Math.round(.03*SR);r[24]=Math.round((life-.08)*SR);r[25]=Math.round(.06*SR);r[26]=Math.round(life*SR);
 f[27]=1;f[29]=2000;f[30]=5000;f[31]=1200;r[32]=240;r[33]=2400;f[34]=.7;f[35]=.7;f[36]=.1;f[37]=330;f[38]=3.2;f[39]=.1;f[43]=1/.7;r[44]=mask;return r;
}
let nextId=1;
const plan=(records,offsets)=>({id:nextId++,templates:Object.assign(Array(24).fill(null),records),offsets:Float64Array.from({length:24},(_,i)=>offsets[i]??0),index:0,start:0,interval:SR,pattern:[1],nrec:records.length,committed:true});
async function begin(h,p){(h.holdPlans??=[]).push(p);await h.holdPrepareStems(p,p.id,h.bridge.epoch,p.nrec);return p}
function finish(h,p){for(let guard=0;p.prep;guard++){h.advanceHoldStemPrep();assert(guard<20000,'prep never completes')}assert(p.tap?.complete);return p.tap}
function pcm(tap){const m=new Map();for(const c of tap.ch)m.set(c.idx,c.buf);return m}
function same(a,b,label){const A=pcm(a),B=pcm(b);assert.deepEqual([...A.keys()].sort(),[...B.keys()].sort(),label+': same active buses');let energy=0;
 for(const [k,x] of A){const y=B.get(k);assert.equal(x.length,y.length,label+': length');for(let i=0;i<x.length;i++){if(x[i]!==y[i])assert.fail(label+': sample '+i+' bus '+k+' '+x[i]+' != '+y[i]);energy+=x[i]*x[i]}}
 assert(energy>0,label+': tap carries sound');}
async function freshTap(records,offsets){const h=await setup();const p=await begin(h,plan(records,offsets));const t=finish(h,p);h.holdProducersDispose();h.bridge.destroy();return t}
(async()=>{
 const A=[tone(220,.25,63),tone(440,.2,0)],B=[tone(330,.3,0)],C=[tone(261.63,.22,3)],D=[tone(196,.4,0)];
 const oracle={A:await freshTap(A,[0,377]),B:await freshTap(B,[0]),C:await freshTap(C,[0]),D:await freshTap(D,[0])};
 const h=await setup();
 // 1) First program renders on a newly built producer; the producer stays resident.
 const a1=await begin(h,plan(A,[0,377]));const ta=finish(h,a1);same(ta,oracle.A,'A fresh');
 assert.equal(h.holdProducersCreated,1);assert.equal(h.holdProducers.length,1);assert.equal(h.holdProducers[0].busy,false);
 // only active buses got buffers (no 10 x full-length allocation)
 assert(ta.ch.length<10&&ta.ch.length>=1);
 // 2) The same program again: cache hit, no producer, no prep, the identical tap.
 const a2=await begin(h,plan(A,[0,377]));assert.equal(a2.prep,undefined);assert.equal(a2.tap,ta);assert.equal(h.holdStemCacheHits,1);
 // token/epoch/frame words do not split the cache; a different offset does.
 const A2=A.map(r=>{const c=Uint32Array.from(r);c[1]=999;c[2]=7;c[3]=123456;c[4]=1;return c});const a3=await begin(h,plan(A2,[0,377]));assert.equal(a3.tap,ta);
 const a4=await begin(h,plan(A,[0,378]));assert(a4.prep,'another offset is another program');finish(h,a4);
 // 3) A different program reuses the resident producer and is bit-identical to a fresh kernel.
 const b1=await begin(h,plan(B,[0]));finish(h,b1);same(b1.tap,oracle.B,'B on reused producer');assert.equal(h.holdProducersCreated,1);
 // 4) An abandoned preparation (key released before any step played) returns its producer; the next program is still exact.
 const c1=await begin(h,plan(C,[0]));for(let i=0;i<20;i++)h.advanceHoldStemPrep();h.holdPlans.splice(h.holdPlans.indexOf(c1),1);h.advanceHoldStemPrep();
 assert.equal(h.holdPreps.length,0);assert.equal(h.holdProducers[0].busy,false);
 const d1=await begin(h,plan(D,[0]));finish(h,d1);same(d1.tap,oracle.D,'D after abandoned C');assert.equal(h.holdProducersCreated,1);
 const c2=await begin(h,plan(C,[0]));finish(h,c2);same(c2.tap,oracle.C,'C after abandon');
 // 5) Concurrency: four new programs at once -> at most three resident producers, the fourth is temporary; all exact.
 const freqs=[110,123.47,138.59,146.83],many=[];for(const f of freqs)many.push(await begin(h,plan([tone(f,.2,0)],[0])));
 assert.equal(h.holdProducers.length,3,'three resident producers');assert.equal(h.holdProducersCreated,4,'one temporary producer');
 while(many.some(p=>p.prep))h.advanceHoldStemPrep();
 for(const [i,p] of many.entries())same(p.tap,await freshTap([tone(freqs[i],.2,0)],[0]),'concurrent '+i);
 assert.equal(h.holdProducers.length,3);assert(h.holdProducers.every(e=>!e.busy));
 // 6) Protocol: COMMIT defers the producer until shortly before the first worklet step; a short press never renders.
 {const g=await setup(),box=g.__box,epoch=g.bridge.epoch,rec=tone(207.65,.3,0);
  const commit=async(id,startSec)=>{await g.onMessage({type:'HOLD_PLAN',id,epoch,clock:{startSec,intervalMs:250,pattern:[1]},index:1,offset:0,slot:0,record:rec});await g.onMessage({type:'HOLD_COMMIT',id,epoch,count:1,mode:'tap'});return g.holdPlans.find(q=>q?.id===id)};
  box.currentFrame=0;const short=await commit(501,0);
  assert(short.prepDeferred&&!short.prep&&!short.tap,'no producer at COMMIT');
  g.tickHoldPlans(128);assert(!short.prep,'the first step (frame 12000) is still far away');
  await g.onMessage({type:'HOLD_STOP',id:501});g.tickHoldPlans(128);g.advanceHoldStemPrep();
  assert.equal(g.holdProducersCreated??0,0,'short press: no producer, no render');
  const long=await commit(502,0);let startedAt=-1;
  for(let f=0;f<12000-128;f+=128){box.currentFrame=f;g.tickHoldPlans(128);if(startedAt<0&&g.holdPrepDeferredStarts===1){startedAt=f;for(let i=0;i<50&&!long.prep;i++)await new Promise(setImmediate);}g.advanceHoldStemPrep();}
  assert(startedAt>=12000-4096-256&&startedAt<=12000-4096+128,'producer starts ~4096 frames ahead of the step ('+startedAt+')');
  box.currentFrame=12000-128;assert(long.tap&&long.tap.preparedUntil>=640,'PCM is ready when the first step is due');
  g.tickHoldPlans(256);assert.equal(g.holdTapStarts,1,'the first worklet step plays from the prepared PCM');
  while(long.prep){box.currentFrame+=128;g.advanceHoldStemPrep();}
  // the same program again: COMMIT finds the finished tap, no deferral, no producer
  await g.onMessage({type:'HOLD_STOP',id:502});box.currentFrame=0;const again=await commit(503,0);
  assert(again.tap?.complete&&!again.prepDeferred,'cached program plays at once');
  await g.onMessage({type:'STOP'});}
 // 7) Bounded cache and diagnostics; STOP releases producers and cached PCM.
 const snap=h.diagnosticSnapshot();assert(snap.holdStemCacheEntries>=7&&snap.holdStemCacheBytes>0&&snap.holdStemCacheBytes<=24*1048576);
 await h.onMessage({type:'STOP'});assert.equal(h.holdProducers.length,0);assert.equal(h.holdStemCache.size,0);
 console.log('PASS hold stem cache + resident producers',JSON.stringify({hits:snap.holdStemCacheHits,misses:snap.holdStemCacheMisses,entries:snap.holdStemCacheEntries,bytes:snap.holdStemCacheBytes,created:snap.holdProducersCreated}));
})().catch(e=>{console.error(e);process.exit(1)});
