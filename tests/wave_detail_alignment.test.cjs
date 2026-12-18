'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/post-oct/015c-xen-wave-repair-w01.js');
const {alignDetail}=globalThis.__XenWaveRepairDSP;
const sr=24000;
const pattern=[.06,.21,.53,.78,.85,1.1,1.49,1.63,2.1,2.35,2.67,2.85,3.2,3.42,3.62,3.77,4.14,4.58];
function take(start,duration,speed,hz,events=pattern){
 const x=new Float32Array(Math.round(duration*sr));
 for(let i=0;i<x.length;i++){
  const t=start+speed*i/sr;
  let v=0;
  events.forEach((on,k)=>{
   const u=t-on;
   if(u>=0&&u<.22)v+=(.5+.2*Math.cos(k))*Math.exp(-u*16)*Math.sin(2*Math.PI*hz*(i/sr-on));
  });
  x[i]=v;
 }
 return x;
}
for(const speed of [1,.88,1.15])test('Auto alignment finds a transposed stereo edit at '+speed+'x',()=>{
 const orig=take(0,5,1,440),cut=take(.923,2.4,speed,578).map(v=>.41*v);
 const anti=orig.map(v=>-v);
 const r=alignDetail([cut,cut.map(v=>-v)],[orig,anti],sr);
 assert.ok(Math.abs(r.start/sr-.923)<.006,'start '+r.start/sr);
 assert.ok(Math.abs(r.end/sr-(.923+2.4*speed))<.006,'end '+r.end/sr);
 assert.ok(r.confidence>.85&&r.confidence<=1);
 assert.equal(r.channels[0].length,cut.length);
 assert.ok(r.channels[0].every((v,i)=>v===-r.channels[1][i]));
});
test('Auto alignment rejects repetitive, silent, short or unrelated passages',()=>{
 const orig=take(0,5,1,440),repeat=Array.from({length:20},(_,i)=>.1+.25*i);
 assert.throws(()=>alignDetail([take(0,2,1,660,repeat)],[take(0,5,1,440,repeat)],sr),/Ambiguous/);
 assert.throws(()=>alignDetail([new Float32Array(sr)],[orig],sr),/Too few/);
 assert.throws(()=>alignDetail([orig.slice(0,2000)],[orig],sr),/0.5 s/);
 assert.throws(()=>alignDetail([take(0,2,1,660,repeat)],[orig],sr),/manual/);
});
test('Auto alignment preserves an unchanged cut down to individual samples',()=>{
 const orig=take(0,5,1,440),cut=orig.slice(18641,77639);
 const r=alignDetail([cut],[orig],sr);
 assert.equal(r.start,18641);assert.equal(r.end,77639);assert.deepEqual(r.channels[0],cut);
});

test('Worker factory aligns the reference and renders at the edited length',()=>{
 require('../src/audio/00_dsp_primitives.js');
 const worker={__XenFFT:globalThis.__XenFFT};
 new Function('globalThis',globalThis.__XenWaveRepairDSP.workerSource())(worker);
 const edit=take(.923,2.4,1.15,578),orig=take(0,5,1,440);
 const r=worker.__XenWaveRepairDSP.factory().renderDetail([edit],[orig],sr,{auto:true,tails:.5});
 assert.ok(Math.abs(r.stats.match.start/sr-.923)<.006);
 assert.equal(r.channels[0].length,edit.length);
 assert.ok(r.channels[0].every(Number.isFinite));
 assert.ok(Number.isFinite(r.stats.levelDb));
});
