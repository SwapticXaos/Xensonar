// STAB-02: whole-file range edits run as ONE generator (edit() drains it at once, editSteps() lets the editor yield between slices).
// The samples are bit-identical to the former per-sample kernel (reference below), the sliced and the direct path agree, materialize
// in slices equals materialize, a whole-file edit shares the old channel as its undo side instead of copying it, and the lossless
// storage compaction gives the same record sliced and direct.
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/post-oct/015-xen-wave-editor-w01-modules.js');const core=globalThis.__XenWaveCoreW01;
const tone=(n,f,ph=0,dc=0)=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.5*Math.sin(2*Math.PI*f*i/48000+ph)+dc;return x};
const N=150001;// more than two slices (64 Ki), odd length
const mk=stereo=>core.create({sampleRate:48000,channels:stereo?[tone(N,220,0,.01),tone(N,330,1,-.02)]:[tone(N,220,0,.03)]},{maxHistoryBytes:256*1024*1024});
const same=(a,b,msg)=>{assert.equal(a.length,b.length,msg+' length');for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))assert.fail(msg+' sample '+i+': '+a[i]+' vs '+b[i])};
// the per-sample kernel before STAB-02 (WAVE-W01), kept here as the reference
function reference(doc,op){
 const type=op.type,r={start:op.range.start,end:op.range.end},n=r.end-r.start,chosen=op.channels==null?doc.channels.map((_,i)=>i):op.channels;
 const channels=doc.channels.slice();let sharedPeak=0;
 if(type==='normalize')for(const c of chosen)for(let i=r.start;i<r.end;i++)sharedPeak=Math.max(sharedPeak,Math.abs(doc.channels[c][i]));
 for(const c of chosen){
  const input=doc.channels[c],output=input.slice();
  let gain=op.db!=null?Math.pow(10,op.db/20):(op.gain??1),mean=0,peak=sharedPeak;
  if(type==='normalize'){if(op.independent===true){peak=0;for(let i=r.start;i<r.end;i++)peak=Math.max(peak,Math.abs(input[i]))}
   const target=op.targetDb!=null?Math.pow(10,op.targetDb/20):Math.pow(10,-1/20);gain=peak>0?Math.max(0,target)/peak:1}
  if(type==='dcRemove'){for(let i=r.start;i<r.end;i++)mean+=input[i];mean/=n}
  for(let i=0;i<n;i++){const at=r.start+i;let x=input[at];
   if(type==='silence')x=0;else if(type==='reverse')x=input[r.end-1-i];else if(type==='invert')x=-x;else if(type==='dcRemove')x-=mean;
   else if(type==='fadeIn'||type==='fadeOut'){let u=n===1?1:i/(n-1);if(type==='fadeOut')u=1-u;
    if(op.curve==='equalPower')u=Math.sin(u*Math.PI/2);else if(op.curve==='sCurve')u=u*u*(3-2*u);else if(op.curve==='exponential')u=u*u*u;else if(op.curve==='logarithmic')u=1-Math.pow(1-u,3);x*=u}
   else x*=gain;
   if(op.clip===true)x=Math.min(1,Math.max(-1,x));output[at]=x}
  channels[c]=output}
 return channels;
}
const OPS=[{type:'silence'},{type:'reverse'},{type:'invert'},{type:'dcRemove'},{type:'normalize'},{type:'normalize',independent:true,targetDb:-3},
 {type:'gain',db:-6},{type:'gain',db:12,clip:true},...['linear','equalPower','sCurve','exponential','logarithmic'].flatMap(curve=>[{type:'fadeIn',curve},{type:'fadeOut',curve}])];
test('range edits equal the former per-sample kernel bit for bit (whole file, a range, one channel)',()=>{
 for(const stereo of [false,true])for(const op of OPS)for(const range of [{start:0,end:N},{start:777,end:N-12345}])for(const channels of stereo?[undefined,[1]]:[undefined]){
  const doc=mk(stereo),o={...op,range,channels},next=core.edit(doc,o),want=reference(doc,o),label=JSON.stringify({stereo,o});
  for(let c=0;c<want.length;c++)same(next.channels[c],want[c],label+' ch'+c);
 }
});
test('editSteps (sliced) gives the same document as edit; materializeSteps equals materialize',()=>{
 for(const stereo of [false,true])for(const op of OPS){
  const doc=mk(stereo),o={...op,range:{start:0,end:N}},gen=core.editSteps(doc,o);let k=0,s;
  for(;;){s=gen.next();if(s.done)break;k++}
  assert.ok(k>=2,'a long edit yields between slices');
  const direct=core.edit(doc,o);for(let c=0;c<direct.channels.length;c++)same(s.value.channels[c],direct.channels[c],op.type+' sliced ch'+c);
  assert.equal(s.value.history.past.length,1);
  const m1=core.materialize(direct,{fileName:'a.wav'}),mg=core.materializeSteps(direct,{fileName:'a.wav'});let m2;for(;;){const t=mg.next();if(t.done){m2=t.value;break}}
  for(const key of ['monoSamples','sideSamples','waveformPreview','stereoWidthPreview'])same(m2.source[key],m1.source[key],op.type+' materialize '+key);
 }
 assert.equal(core.editSteps(mk(false),{type:'trim',range:{start:0,end:10}}),null,'other operations are not sliced');
});
test('a whole-file edit shares the old channel as its undo side; undo / redo restore exactly',()=>{
 const doc=mk(true),next=core.edit(doc,{type:'reverse',range:{start:0,end:N}}),e=next.history.past[0];
 assert.equal(e.patches[0].before,doc.channels[0],'undo side IS the old channel (no copy)');assert.equal(e.patches[0].after,null);
 const back=core.undo(next);assert.equal(back.channels[0],doc.channels[0],'undo hands the shared channel back');same(back.channels[1],doc.channels[1],'undo R');
 const again=core.redo(back);same(again.channels[0],next.channels[0],'redo L');same(again.channels[1],next.channels[1],'redo R');
 const part=core.edit(doc,{type:'gain',db:-3,range:{start:10,end:500}});assert.notEqual(part.history.past[0].patches[0].before.buffer,doc.channels[0].buffer,'a partial range still keeps its own small copy');
});
test('storage compaction: sliced equals direct; Wave-derived channels are known without a full pass',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const ctx=vm.createContext({console,setTimeout,clearTimeout,queueMicrotask,Promise,Float32Array,Float64Array,Uint8Array,Uint16Array,Uint32Array,Int16Array,Int32Array,ArrayBuffer,DataView,Map,Set,WeakMap,WeakSet,Math,Date,JSON,Object,Array,Number,String,Boolean,Error,TypeError,RangeError,Symbol,Reflect,Proxy,BigInt,TextEncoder,TextDecoder,structuredClone,crypto:globalThis.crypto,globalThis:null});
 ctx.globalThis=ctx;ctx.window=ctx;ctx.self=ctx;
 try{vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/01_app_runtime.js'),'utf8'),ctx)}catch(_){/* later runtime parts need the DOM; the compaction API is defined first */}
 const api=vm.runInContext('typeof __XenCompactPcmV1!=="undefined"?__XenCompactPcmV1:null',ctx);
 assert.ok(api,"compaction API loaded");
 const L=tone(N,220),R=tone(N,330,1),M=new Float32Array(N),S=new Float32Array(N);for(let i=0;i<N;i++){M[i]=.5*(L[i]+R[i]);S[i]=.5*(L[i]-R[i])}
 const asset={leftSamples:L,rightSamples:R,monoSamples:M,midSamples:M,sideSamples:S,sampleRate:48000};
 const a=api.compactForStorage(asset),b=await api.compactForStorageAsync({...asset});
 assert.equal(a.__xenCompactPcm,'stereo-lr-v1');assert.equal(b.__xenCompactPcm,'stereo-lr-v1');assert.equal(b.leftSamples,L);
 const odd=M.slice();odd[N-3]+=.25;const c=await api.compactForStorageAsync({...asset,monoSamples:odd,midSamples:odd});
 assert.equal(c.__xenCompactPcm,undefined,'a non-derived mono is kept, sliced too');
 const mono=tone(N,110),m={leftSamples:mono,rightSamples:mono,monoSamples:mono,midSamples:mono,sideSamples:new Float32Array(N)};
 assert.equal((await api.compactForStorageAsync(m)).__xenCompactPcm,'mono-v1');
});
test('UNDO-STEPS-01: limitHistory keeps the newest steps and the nearest redo steps; later edits respect the limit',()=>{
 let d=core.create({sampleRate:48000,channels:[tone(4800,220)]});
 for(let k=0;k<6;k++)d=core.edit(d,{type:'gain',db:-1,range:{start:0,end:4800}});
 const states=[];let u=d;for(let k=0;k<6;k++){states.push(u);u=core.undo(u)}
 const lim=core.limitHistory(d,2);assert.equal(lim.history.past.length,2);assert.equal(lim.history.maxSteps,2);
 assert.equal(lim.history.past[1],d.history.past[5],'the newest step stays');
 let x=core.undo(core.undo(lim));same(x.channels[0],states[2].channels[0],'two undos still exact');assert.equal(core.undo(x),x,'no third undo');
 x=core.edit(lim,{type:'invert',range:{start:0,end:4800}});assert.equal(x.history.past.length,2,'a new edit keeps the limit');
 let r=d;for(let k=0;k<5;k++)r=core.undo(r);const rl=core.limitHistory(r,3);assert.equal(rl.history.future.length,3);
 same(core.redo(rl).channels[0],core.redo(r).channels[0],'the nearest redo stays');
 assert.equal(core.limitHistory(lim,2),lim,'unchanged limit returns the same document');
});
