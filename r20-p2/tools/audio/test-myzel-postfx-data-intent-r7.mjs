import assert from 'node:assert/strict';
import {build} from 'esbuild';
import path from 'node:path';
const sourcePath=process.env.R7_ROUTER_SOURCE || path.resolve('src/features/resonance/myzelPostFxRouter.ts');
const b=await build({entryPoints:[sourcePath],bundle:true,write:false,format:'esm',platform:'browser'});
const m=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const levels={particles:.31,drone:.72,waves:.66,myzel:.15,forge:.4};
const params=()=>({enabled:true,focusGroup:'master',depth:.4,parallel:.6,sourceLevels:{...levels},liveMasterShares:{main:.1,drone:.2,rhythm:.3,space:.1}});
function fixture(api=m){
 const counters={writes:0,curves:0,nodes:0,connections:0};const allParams=[];const curves=[];
 function param(){const p={value:0,events:[],setTargetAtTime(value,time,tau){if(!Number.isFinite(value)||!Number.isFinite(time)||time<0)throw new RangeError('invalid target');if(this.failOnce){this.failOnce=false;throw new Error('injected target failure');}counters.writes++;const effectiveTime=Math.max(time,ctx.currentTime);this.events=this.events.filter(e=>e.time!==effectiveTime);this.events.push({value,time:effectiveTime,tau});this.events.sort((a,b)=>a.time-b.time);}};allParams.push(p);return p;}
 function node(){counters.nodes++;const n={gain:param(),frequency:param(),Q:param(),delayTime:param(),connect(){counters.connections++;}};Object.defineProperty(n,'curve',{set(value){if(counters.failCurveOnce){counters.failCurveOnce=false;throw new Error('injected curve failure');}counters.curves++;curves.push(value.slice());},get(){return curves.at(-1);}});return n;}
 const ctx={currentTime:0,createGain:node,createBiquadFilter:node,createWaveShaper:node,createDelay:node};
 const router=api.createMyzelPostFxRouter(ctx,{});
 const targets=[...Object.values(router.inputs).map(x=>x.gain),router.highpass.frequency,router.lowpass.frequency,router.color.frequency,router.color.gain,router.delay.delayTime,router.feedback.gain,router.wet.gain,router.output.gain];
 return{router,counters,curves,targets,ctx};
}
function applyNow(f,p,now){if(Number.isFinite(now)&&now>=0)f.ctx.currentTime=Math.max(f.ctx.currentTime,now);return m.updateMyzelPostFxRouter(f.router,p,now);}
function stable(enabled){const f=fixture();const p=params();p.enabled=enabled;f.ctx.currentTime=0;applyNow(f,p,0);const first={...f.counters};for(let i=1;i<=100;i++){f.ctx.currentTime=i*.078;m.updateMyzelPostFxRouter(f.router,{...p,sourceLevels:{...p.sourceLevels},liveMasterShares:{...p.liveMasterShares}},f.ctx.currentTime);}return{enabled,first,last:{...f.counters},repeatedWrites:f.counters.writes-first.writes,repeatedCurves:f.counters.curves-first.curves};}
const baseline=[stable(false),stable(true)];
console.log(JSON.stringify({scope:'actual compiled Myzel FX API, AudioNode shell',stableStates:baseline,physicalAudio:false},null,2));
if(process.env.R7_PROBE_ONLY==='1')process.exit(0);
for(const row of baseline){assert.equal(row.repeatedWrites,0,'unchanged OFF/ON intent must not repeat AudioParam commands');assert.equal(row.repeatedCurves,0,'unchanged depth must not rebuild shaper curve');}
let cases=2;
// Compare exact decisions/curves and the exponential envelope against the actual
// unchanged R6 source, supplied as a separate oracle by the qualification runner.
const referencePath=process.env.R7_REFERENCE_SOURCE || path.resolve('tools/audio/fixtures/myzelPostFxRouter.r6.ts.txt');
if(referencePath){
 const r=await build({entryPoints:[referencePath],loader:{'.txt':'ts'},bundle:true,write:false,format:'esm',platform:'browser'});
 const ref=await import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].text).toString('base64'));
 const original=m.updateMyzelPostFxRouter;
 function signal(param,t){let value=param.value,anchor=0,target=null,tau=0;for(const e of param.events){if(e.time>t)break;if(target!==null)value=target+(value-target)*Math.exp(-(e.time-anchor)/tau);anchor=e.time;target=e.value;tau=e.tau;}return target===null?value:target+(value-target)*Math.exp(-(t-anchor)/tau);}
 let seed=931;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(const group of ['master','particles','drone','waves','forge']){
  const a=fixture(),rfixture=fixture(ref);assert.equal(a.counters.nodes,rfixture.counters.nodes);assert.equal(a.counters.connections,rfixture.counters.connections);const p=params();p.focusGroup=group;
  for(let i=0;i<90;i++){
   const now=i*.078;a.ctx.currentTime=now;rfixture.ctx.currentTime=now;
   if(i%7===0){p.enabled=!p.enabled;p.depth=rand()*1.6-.3;p.parallel=rand()*1.6-.3;for(const key of Object.keys(levels))p.sourceLevels[key]=rand()*1.6-.3;for(const key of Object.keys(p.liveMasterShares))p.liveMasterShares[key]=rand()*1.6-.3;}
   const tele=original(a.router,p,now);const rt=ref.updateMyzelPostFxRouter(rfixture.router,p,now);
   assert.deepEqual(tele,rt,'exact original telemetry/weights must remain');assert.deepEqual(a.curves.at(-1),rfixture.curves.at(-1),'exact original Float32 curve');
   for(let j=0;j<a.targets.length;j++){assert.equal(a.targets[j].events.at(-1).value,rfixture.targets[j].events.at(-1).value);for(const t of [now,now+.013,now+.077])assert.ok(Math.abs(signal(a.targets[j],t)-signal(rfixture.targets[j],t))<2e-12,'same exponential trajectory');}
  }
  cases++;
 }
 {
  const a=fixture(),b=fixture(ref);const p=params();
  for(const [time,depth] of [[0,.2],[10,.2],[9,.7]]){p.depth=depth;original(a.router,p,time);ref.updateMyzelPostFxRouter(b.router,p,time);}
  for(let j=0;j<a.targets.length;j++)for(const t of [9.1,10,10.1,11,12])assert.ok(Math.abs(signal(a.targets[j],t)-signal(b.targets[j],t))<2e-12,'an omitted future equal-target event cannot be restored after rewind');
  assert.equal(a.counters.writes,39,'future automation must never be omitted');cases++;
 }
 // Nonmonotonic future submissions retain original sorted timeline semantics.
 {
  const a=fixture(),b=fixture(ref);const p=params();
  for(const [time,depth] of [[10,.2],[11,.7],[9,.7],[10.1,.7]]){p.depth=depth;original(a.router,p,time);ref.updateMyzelPostFxRouter(b.router,p,time);}
  for(let j=0;j<a.targets.length;j++)for(const t of [9.1,10,10.09,10.2,10.9,11.1,12])assert.ok(Math.abs(signal(a.targets[j],t)-signal(b.targets[j],t))<2e-12,'pending future events must not override a deduplicated request after rewind');
  cases++;
 }
 {
  const a=fixture(),b=fixture(ref);const p=params();
  for(const [i,focus] of ['master','waves','particles','drone','forge','master'].entries()){
   p.focusGroup=focus;a.ctx.currentTime=b.ctx.currentTime=i*.078;
   assert.deepEqual(original(a.router,p,i*.078),ref.updateMyzelPostFxRouter(b.router,p,i*.078));
   for(let j=0;j<a.targets.length;j++)assert.equal(a.targets[j].events.at(-1).value,b.targets[j].events.at(-1).value);
   assert.deepEqual(a.curves.at(-1),b.curves.at(-1));
  }
  cases++;
 }
 {
  const a=fixture(),b=fixture(ref);const p=params();p.depth=Infinity;p.parallel=Infinity;p.sourceLevels={particles:Infinity,drone:-Infinity,waves:Infinity,myzel:0,forge:1};p.liveMasterShares.main=Infinity;
  assert.deepEqual(original(a.router,p,0),ref.updateMyzelPostFxRouter(b.router,p,0),'legacy clamps normalize infinities');assert.deepEqual(a.curves.at(-1),b.curves.at(-1));cases++;
 }
}
{
 const f=fixture();const p=params();applyNow(f,p,1);const before={...f.counters};p.sourceLevels.waves=.97;const t=applyNow(f,p,1.078);assert.equal(f.counters.curves,before.curves,'source activity changes do not change distortion curve');assert.ok(f.counters.writes>before.writes);assert.equal(f.targets[2].events.at(-1).time,1.078,'real change applied now');const count=f.counters.writes;applyNow(f,p,1.156);assert.equal(f.counters.writes,count);assert.equal(t.weights.waves,f.targets[2].events.at(-1).value);cases++;
}
{
 const f=fixture();const p=params();p.depth=2;applyNow(f,p,0);const before={...f.counters};p.depth=1;applyNow(f,p,.078);assert.equal(f.counters.writes,before.writes,'compare normalized data');assert.equal(f.counters.curves,before.curves);cases++;
}
{
 const a=fixture(),b=fixture();const p=params();applyNow(a,p,0);applyNow(b,p,0);assert.equal(a.counters.writes,13);assert.equal(b.counters.writes,13,'router owns independent delta state');p.enabled=false;applyNow(a,p,.078);const count=a.counters.writes;assert.equal(a.targets[11].events.at(-1).value,0,'OFF wet attenuation immediate');applyNow(a,p,.156);assert.equal(a.counters.writes,count);p.enabled=true;applyNow(a,p,.234);assert.ok(a.targets[11].events.at(-1).value>0,'ON restored immediately');cases++;
}
{
 const f=fixture();const p=params();applyNow(f,p,0);const count=f.counters.writes;f.router.telemetry.weights.waves=999;applyNow(f,p,.078);assert.equal(f.counters.writes,count,'public telemetry cannot corrupt applied target cache');assert.notEqual(f.router.telemetry.weights.waves,999);cases++;
}
{
 const f=fixture();const p=params();applyNow(f,p,2);const count=f.counters.writes;applyNow(f,p,1);assert.equal(f.counters.writes,count+13,'rewound supplied schedule time restores command contract');applyNow(f,p,1.078);assert.equal(f.counters.writes,count+26,'rewind disables delta on this router conservatively');assert.throws(()=>applyNow(f,p,NaN),/invalid target/,'invalid scheduling time not hidden by delta cache');cases++;
}
{
 const f=fixture();const p=params();f.targets[8].failOnce=true;assert.throws(()=>applyNow(f,p,0),/injected target failure/);const count=f.counters.writes;applyNow(f,p,.078);assert.equal(f.counters.writes,count+13,'partially applied intent retries all targets');cases++;
}
{
 const f=fixture();const p=params();f.counters.failCurveOnce=true;assert.throws(()=>applyNow(f,p,0),/injected curve failure/);const count=f.counters.writes;applyNow(f,p,.078);assert.equal(f.counters.writes,count+13);assert.equal(f.counters.curves,2,'failed curve setter stays retryable');cases++;
}
{
 for(const time of [-1,NaN,Infinity,-Infinity]){const f=fixture();const p=params();applyNow(f,p,0);assert.throws(()=>applyNow(f,p,time),/invalid target/);}
 const f=fixture();const p=params();p.sourceLevels.waves=NaN;assert.throws(()=>applyNow(f,p,0),/invalid target/);p.sourceLevels.waves=.5;applyNow(f,p,.078);assert.equal(f.targets[2].events.at(-1).time,.078);cases++;
}
assert.equal(typeof m.deriveMyzelPostFxIntent,'function','pure pre-audio boundary exported');
const pure=m.deriveMyzelPostFxIntent(params());assert.equal(pure.telemetry.focusLabel,'Master');
console.log(JSON.stringify({pass:true,cases,parity:'required compiled unchanged R6 oracle: decisions/curves/exponential trajectories',oracle:referencePath,physicalAudio:false},null,2));
