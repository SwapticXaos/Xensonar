'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/post-oct/015c-xen-wave-structure-w01.js');
const run=globalThis.__XenStructure,sr=48000;
function line(notes,rate=sr,seconds=.24,offset=0){
 const n=Math.round(rate*seconds);
 return Float32Array.from({length:notes.length*n},(_,i)=>{
  const k=Math.floor(i/n),t=(i%n)/rate-(k%2?offset:0);
  return t<0||t>.14?0:.35*Math.sin(2*Math.PI*notes[k]*t)*Math.min(1,t/.004,(.14-t)/.005);
 });
}
const target=line([660,330,495,440,660,330,495,440]);
const copy=line([220,440,0,330,220,440,0,330],32000,.3);
const settings={cells:8,refRate:32000};
test('Contour follows the copied intervals using target notes, retaining rests and duration',()=>{
 const r=run([target],[copy],sr,{...settings,mode:'contour'});
 assert.equal(r.channels[0].length,target.length);
 const notes=r.stats.plan.map(s=>s.index<0?0:[660,330,495,440][s.index%4]);
 assert.deepEqual(notes,[330,660,0,495,330,660,0,495]);
 const y=r.channels[0];
 for(const i of [2,6])assert.ok(y.slice(i*11520+200,(i+1)*11520-200).every(v=>v===0));
 const z=y.slice(600,5400);let crossings=0;
 for(let i=1;i<z.length;i++)if(z[i-1]<0&&z[i]>=0)crossings++;
 assert.ok(Math.abs(crossings-33)<=1);
});
test('Mosaic remembers gestures, clipboard polarity is inaudible, stereo stays phase linked',()=>{
 const right=target.map(v=>-.5*v),inputs=[target,right],backup=inputs.map(x=>x.slice());
 const r=run(inputs,[copy],sr,settings),inv=run(inputs,[copy.map(v=>-v)],sr,settings);
 assert.deepEqual(r,inv);
 assert.deepEqual(inputs,backup);
 assert.deepEqual(r.stats.plan.slice(0,4).map(s=>s.index),r.stats.plan.slice(4).map(s=>s.index));
 assert.ok(r.channels[0].every((v,i)=>v===-2*r.channels[1][i]));
});
test('Groove maps delayed offbeats proportionally across different tempi and sample rates',()=>{
 const ref=line(Array(8).fill(220),32000,.3,.06);
 const play=timing=>run([target],[ref],sr,{...settings,mode:'groove',timing});
 const straight=play(0),feel=play(1);
 assert.deepEqual(feel.stats.plan.map(s=>s.index),[0,1,2,3,4,5,6,7]);
 assert.equal(straight.stats.plan[1].a,11520);
 assert.ok(Math.abs(feel.stats.plan[1].a/sr-.288)<.005);
});
test('Fracture repeats, is deterministic by seed and retains selection boundaries',()=>{
 const ref=line(Array(8).fill(220));
 const make=(seed,mix=1)=>run([target],[ref],sr,{cells:8,mode:'fracture',seed,mix});
 const r=make(3);
 assert.ok(r.stats.hits>8);
 assert.deepEqual(r,make(3));assert.notDeepEqual(r.stats.plan,make(4).stats.plan);
 assert.deepEqual(make(3,0).channels,[target]);
 assert.ok(r.channels[0].every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
 assert.equal(r.channels[0][0],target[0]);assert.equal(r.channels[0].at(-1),target.at(-1));
});
test('Structure rejects silent and undersized selections',()=>{
 assert.throws(()=>run([target],[new Float32Array(copy.length)],sr,settings),/audible/);
 assert.throws(()=>run([target.slice(0,100)],[copy],sr,settings),/divisions/);
});
test('Bar arrangement switches algorithms only at the requested bar line',()=>{
 const r=run([target],[copy],sr,{...settings,mode:'groove',barModes:['','fracture']});
 const {plan}=r.stats;
 assert.deepEqual(plan.slice(0,4).map(s=>s.index),[0,1,-1,3]);
 assert.ok(plan.slice(0,4).every(s=>s.mode==='groove'&&s.repeats===1));
 assert.ok(plan.slice(4).every(s=>s.mode==='fracture'));
 assert.ok(plan.slice(4).some(s=>s.repeats>1));
});
