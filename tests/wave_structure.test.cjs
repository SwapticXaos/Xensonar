'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/audio/00_dsp_primitives.js');
require('../src/post-oct/015c-xen-wave-structure-w01.js');
const run=globalThis.__XenWaveStructureDSP.arrangeStructure,sr=48000;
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

const dsp=globalThis.__XenWaveStructureDSP;
const blend={route:'hybrid',mode:'shatter',blueprintSampleRate:32000,edgeBlend:true,
 arrangement:{cells:8,mode:'mosaic',barModes:['contour','fracture'],depths:[0,1]}};
test('Hybrid retains native notes in a dry bar and the same arrangement under spectral processing',()=>{
 const native=dsp.renderStructure([target],[copy],sr,{...blend,route:'arrange'});
 const processed=dsp.renderStructure([target],[copy],sr,blend);
 assert.deepEqual(processed.stats.plan,native.stats.plan);
 const boundary=processed.stats.plan[4].a;
 assert.deepEqual(processed.channels[0].subarray(0,boundary),native.channels[0].subarray(0,boundary));
 assert.ok(processed.channels[0].some((v,i)=>i>boundary&&Math.abs(v-native.channels[0][i])>.001));
 assert.equal(processed.channels[0][0],target[0]);
 assert.equal(processed.channels[0].at(-1),target.at(-1));
});
test('Hybrid has a single dry/wet blend, with worker parity across channel counts',()=>{
 const sandbox={};
 new Function('globalThis',dsp.workerSource())(sandbox);
 const worker=sandbox.__XenWaveStructureDSP.factory();
 const stereo=[target,target.map(x=>-.4*x)];
 const full=dsp.renderStructure(stereo,[copy],sr,blend);
 const half=worker.renderStructure(stereo,[copy],sr,{...blend,mix:.5});
 for(let c=0;c<2;c++)assert.ok(half.channels[c].every((v,i)=>Math.abs(v-(full.channels[c][i]+stereo[c][i])*.5)<1e-6));
 assert.deepEqual(dsp.renderStructure(stereo,[copy],sr,{...blend,mix:0}).channels,stereo);
});
test('All spectral layers combine with the same plan, including time fit and role reversal',()=>{
 const x=target.slice(0,24000),y=copy.slice(0,11400);
 for(const [i,{id}] of dsp.MODES.entries()){
  const opts={route:'hybrid',mode:id,fit:['tile','stretch','crop'][i%3],swap:i>=3,
   arrangement:{mode:'groove',cells:4},blueprintSampleRate:32000};
  const r=dsp.renderStructure([x],[y],sr,opts);
  assert.equal(r.channels[0].length,x.length);
  assert.ok(r.channels[0].every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
  assert.ok(r.channels[0].some(v=>Math.abs(v)>.001));
  assert.equal(r.stats.plan.length,4);
  assert.equal(r.stats.swapped,opts.swap);
 }
});
test('Hybrid pitch transport follows a pulsed 440 Hz blueprint while retaining opposite stereo polarity',()=>{
 const tone=Float32Array.from({length:sr*2},(_,i)=>.3*Math.sin(2*Math.PI*330*i/sr));
 const guide=tone.map((_,i)=>i/sr%.5 < .22 ? .3*Math.sin(2*Math.PI*440*i/sr):0);
 const result=dsp.renderStructure([tone,tone.map(v=>-v)],[guide],sr,{
  route:'hybrid',mode:'skeleton',arrangement:{mode:'groove',cells:8},
  depth:1,harmony:1,halo:0,orbit:0
 });
 const [x,y]=result.channels;
 function power(hz){
  let s=0,c=0;
  for(let i=2400;i<8640;i++){
   const a=2*Math.PI*hz*i/sr;
   s+=Math.sin(a)*x[i];c+=Math.cos(a)*x[i];
  }
  return s*s+c*c;
 }
 assert.ok(power(440)>100*power(330),'blueprint exceeds the source by 20 dB');
 let mid=0,side=0,on=0,off=0;
 for(let i=0;i<x.length;i++){
  mid+=(x[i]+y[i])**2;side+=(x[i]-y[i])**2;
  const t=i/sr%.5;
  if(t>.05&&t<.18)on+=x[i]**2;
  if(t>.32&&t<.45)off+=x[i]**2;
 }
 assert.ok(mid<1e-6*side,'shift preserves the stereo phase difference');
 assert.ok(on>100*off,'pulses remain separated');
});

test('Legato preserves a held bass phrase across grid boundaries and follows note changes',()=>{
 const bass=Float32Array.from({length:sr*2},(_,i)=>.3*Math.sin(2*Math.PI*82*i/sr));
 const opts={mode:'mosaic',cells:16,dynamics:0};
 const held=run([bass],[bass],sr,opts);
 assert.equal(held.stats.hits,1);
 assert.ok(held.stats.plan.slice(1).every(s=>s.tied));
 assert.deepEqual(held.channels[0].slice(480,-480),bass.slice(480,-480));
 assert.equal(run([bass],[bass],sr,{...opts,flow:0}).stats.hits,16);
 const notes=bass.map((v,i)=>i<sr?v:.3*Math.sin(2*Math.PI*123*i/sr));
 assert.equal(run([bass],[notes],sr,opts).stats.hits,2);
 const moving=run([notes],[bass],sr,{...opts,mode:'groove'});
 assert.deepEqual(moving.channels[0].slice(480,-480),notes.slice(480,-480));
});

test('Expression performs the captured pitch and relative volume on continuous material',()=>{
 const x=Float32Array.from({length:sr*2},(_,i)=>.3*Math.sin(2*Math.PI*220*i/sr));
 const guide=x.map((_,i)=>(i<sr ? .075 : .3)*Math.sin(2*Math.PI*(i<sr?330:440)*i/sr));
 const expression={original:true,melody:1,volume:1,voice:'absolute'};
 const sandbox={};
 new Function('globalThis',dsp.workerSource())(sandbox);
 const result=sandbox.__XenWaveStructureDSP.factory().renderStructure([x,x.map(v=>-v)],[guide],sr,{expression});
 const [y,z]=result.channels;
 assert.ok(y.every((v,i)=>Math.abs(v+z[i])<1e-6));
 const levels=[];
 for(const start of [0,sr]){
  const frame=y.slice(start+5000,start+41000);
  const hz=frame.reduce((sum,v,i)=>sum+(v>0&&frame[i-1]<=0),0)/.75;
  assert.ok(Math.abs(hz-(start?440:330))<2);
  levels.push(Math.sqrt(frame.reduce((sum,v)=>sum+v*v,0)/frame.length));
 }
 assert.ok(Math.abs(levels[1]/levels[0]-4)<.15);
 assert.deepEqual(dsp.renderStructure([x],[guide],sr,{expression,mix:0}).channels,[x]);
});

test('Expression follows and reverses the captured stereo movement and retains hybrid planning',()=>{
 const x=line([220,330,440,275]),left=x.map((v,i)=>i<x.length/2?v:.1*v),right=x.map((v,i)=>i<x.length/2?.1*v:v);
 for(const pan of [-1,1]){
  const [l,r]=dsp.renderStructure([x,x],[left,right],sr,{expression:{original:true,pan}}).channels;
  const balance=(a,b)=>l.slice(a,b).reduce((s,v,i)=>s+v*v-r[i+a]**2,0);
  assert.ok(pan*balance(0,x.length/2)>0&&pan*balance(x.length/2,x.length)<0);
 }
 const wet=dsp.renderStructure([target],[copy],sr,{...blend,expression:{colour:.8,bends:.8}});
 assert.deepEqual(wet.stats.plan,dsp.previewArrangementPlan([target],[copy],sr,blend).plan);
 assert.ok(wet.channels[0].every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
});

test('Structure follows fractional mask bars and variable beat times through the last partial bar',()=>{
 const metre=dsp.structureTiming({start:2,end:9,meta:{bars:3.5,guideSegments:4},snap:'count'});
 assert.deepEqual(metre.starts,[0,16,32,48]);
 assert.equal(metre.edges.length,57);
 assert.equal(metre.labels.at(-1),'2 ct');
 assert.equal(metre.bars[3],6/7);
 const grid={bars:[0,2,4.2,6],segments:[0,.5,1,1.51,2,2.52,3.04,3.6,4.2,4.65,5.1,5.55,6],barSec:2,segmentsPerBar:4};
 const timingMap=dsp.structureTiming({start:1,end:4.65,grid,snap:'beat',steps:8});
 assert.deepEqual(timingMap.starts,[0,4,12]);
 assert.ok(timingMap.edges.some(x=>Math.abs(x-(3.04-1)/3.65)<1e-8));
 assert.equal(dsp.structureTiming({start:.25,end:2,grid,snap:'beat'}).labels[0],'3.5 ct');
 assert.equal(dsp.structureTiming({start:0,end:6,meta:{bars:3,guideSegments:3},snap:'bar'}).edges.length,37);
 const wave=Float32Array.from({length:Math.round(3.65*sr)},(_,i)=>.3*Math.sin(2*Math.PI*220*i/sr));
 const opts={route:'hybrid',depth:0,arrangement:{timingMap,cells:14,barModes:['groove','mosaic','fracture']}};
 const r=dsp.renderStructure([wave],[wave],sr,opts);
 assert.deepEqual(r.stats.plan,dsp.previewArrangementPlan([wave],[wave],sr,opts).plan);
 assert.equal(r.stats.plan[4].a,sr);
 assert.equal(r.stats.plan[12].a,Math.round(3.2*sr));
 assert.equal(r.stats.plan[12].mode,'fracture');
 assert.equal(r.stats.plan.at(-1).b,wave.length);
 assert.deepEqual(dsp.structureTiming({start:1,end:4.65,grid,snap:'off'}).labels,['Free']);
});

test('mixed grid uses full local bars for Beat and Bar, including clipped masks',()=>{
 const grid={mixed:true,bars:[0,2,4.5,6.5],segments:Array.from({length:14},(_,i)=>i/2),segmentsPerBar:4};
 for(const snap of ['beat','bar']){
  const timing=dsp.structureTiming({start:0,end:6.5,snap,grid,steps:8});
  assert.deepEqual(timing.labels,['B1','B2','B3']);
  assert.deepEqual(timing.starts,[0,8,16]);
  assert.deepEqual(dsp.structureTiming({start:0,end:6.5,snap,grid}).starts,[0,16,26]);
  assert.deepEqual(dsp.structureTiming({start:2.5,end:6.5,snap,grid}).labels,['4 ct','B2']);
 }
});
