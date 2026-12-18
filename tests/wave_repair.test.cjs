'use strict';
// WAVE-REPAIR-01 (no browser): the Wave Editor's restoration and sound-engineering effects in the real worker engine
// (makeRegistry + workerEngine from the source, the repair DSP loaded as in the worker prelude).
//  - every new effect is registered, renders finite audio, is deterministic; its neutral setting is skipped (bit-identical)
//  - De-Click removes injected clicks; De-Clip rebuilds clipped peaks; Noise Reduction lowers hiss (auto + learned profile) and keeps the tone;
//    De-Hum finds 50 / 60 Hz and removes it; De-Esser turns down only the sibilance band; Multiband with ratio 1 / 0 dB is flat (allpass sum);
//    Exciter adds highs; Bass Enhancer adds harmonics; Transient Shaper lifts attacks; Frequency Shifter moves a partial by Hz; Channel Utility swaps / sums.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
require('../src/audio/00_dsp_primitives.js');
require('../src/post-oct/015c-xen-wave-repair-w01.js');
const extract=require('./helpers/extract_function.cjs');
const src=fs.readFileSync(path.join(__dirname,'..','src','post-oct','015c-xen-wave-dsp-w01.js'),'utf8');
const registry=new Function('return ('+extract(src,'makeRegistry')+')()')();
const engine=new Function('registry','return ('+extract(src,'workerEngine')+')(registry)')(registry);
const repair=globalThis.__XenWaveRepairDSP;
const SR=48000;
let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const gauss=()=>{let u=0;for(let i=0;i<6;i++)u+=rnd();return (u-3)/Math.SQRT2};
const sine=(sec,f,a=.4,phase=0)=>{const n=Math.round(sec*SR),x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=a*Math.sin(2*Math.PI*f*i/SR+phase);return x};
const music=(sec)=>{const n=Math.round(sec*SR),x=new Float32Array(n);for(let i=0;i<n;i++){let v=0;for(const [f,a] of [[220,.2],[330,.12],[440,.08],[587,.05]])v+=a*Math.sin(2*Math.PI*f*i/SR+f);x[i]=v*(0.7+0.3*Math.sin(2*Math.PI*0.5*i/SR))}return x};
function run(type,params,channels,extra={},range){const ch=channels.map(c=>new Float32Array(c));const job={jobId:'t',documentId:'d',revision:1,sampleRate:SR,range:range||{start:0,end:ch[0].length},tailMode:'truncate',
 nodes:[{id:'n1',type,enabled:true,params,automation:{},...extra}],channels:ch};return engine.execute(job,()=>{})}
const rms=(x,a=0,b=x.length)=>{let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return Math.sqrt(s/Math.max(1,b-a))};
const errRms=(a,b,from=0,to=a.length)=>{let s=0;for(let i=from;i<to;i++)s+=(a[i]-b[i])**2;return Math.sqrt(s/Math.max(1,to-from))};
const finite=r=>r.channels.every(c=>c.every(Number.isFinite));
const goertzel=(x,f,a=0,b=x.length)=>{let s1=0,s2=0;const k=2*Math.cos(2*Math.PI*f/SR);for(let i=a;i<b;i++){const s=x[i]+k*s1-s2;s2=s1;s1=s}return Math.sqrt(Math.max(0,s1*s1+s2*s2-k*s1*s2))/(b-a)};
const NEW=['declick','declip','denoise','dehum','deess','exciter','bassEnhancer','transientShaper','multibandCompressor','bitcrusher','ringMod','freqShift','vibrato','autoPan','channelUtility'];

test('all new effects are registered with a category and default params, and the repair engine knows them',()=>{
 for(const t of NEW){assert.ok(registry[t],t);assert.ok(registry[t].category);assert.ok(repair.has(t),t);for(const [k,d] of Object.entries(registry[t].params))assert.ok(d.default>=d.min&&d.default<=d.max,t+'.'+k)}
 for(const t of ['declick','declip','denoise','dehum','deess'])assert.equal(registry[t].category,'Restoration & Repair');
});
test('every new effect renders finite, deterministic audio on stereo music with its defaults',()=>{
 const L=music(1.5),R=music(1.5).map(v=>v*.8);
 for(const t of NEW){const params=Object.fromEntries(Object.entries(registry[t].params).map(([k,d])=>[k,d.default]));
  const a=run(t,params,[L,R]),b=run(t,params,[L,R]);assert.ok(finite(a),t+' finite');assert.equal(errRms(a.channels[0],b.channels[0]),0,t+' deterministic');
  let peak=0;for(const c of a.channels)for(const v of c)peak=Math.max(peak,Math.abs(v));assert.ok(peak<3,t+' bounded: '+peak)}
});
test('neutral settings are skipped (bit-identical)',()=>{
 const x=music(.5);
 for(const [t,p] of [['denoise',{reductionDb:0}],['dehum',{wet:0}],['deess',{rangeDb:0}],['exciter',{amount:0}],['bassEnhancer',{amount:0}],['transientShaper',{attackDb:0,sustainDb:0}],['multibandCompressor',{ratio:1}],['bitcrusher',{wet:0}],['ringMod',{wet:0}],['freqShift',{shiftHz:0}],['vibrato',{depthCents:0}],['autoPan',{depth:0}]]){
  const r=run(t,p,[x,x]);assert.deepEqual(Array.from(r.channels[0]),Array.from(x),t);assert.ok(r.metrics.effects[0].neutral,t+' reported neutral')}
 const mono=run('channelUtility',{mode:1},[x]);assert.deepEqual(Array.from(mono.channels[0]),Array.from(x),'utility on mono = neutral');
});
test('De-Click: injected clicks are found and removed; clean audio stays (nearly) untouched',()=>{
 const clean=music(1),dirty=clean.slice();const at=[4000,9100,15000,22222,30000,38000];for(const p of at){dirty[p]+=.6;dirty[p+1]-=.4;dirty[p+2]+=.25}
 const r=run('declick',{sensitivity:.5,maxClickMs:2.5},[dirty]);const before=errRms(dirty,clean),after=errRms(r.channels[0],clean);
 assert.ok(r.metrics.effects[0].detail.clicks>=at.length,'clicks found: '+JSON.stringify(r.metrics.effects[0].detail));
 assert.ok(after<before*0.15,'error to clean audio '+before.toFixed(5)+' → '+after.toFixed(5));
 const untouched=run('declick',{sensitivity:.5},[clean]);assert.ok(errRms(untouched.channels[0],clean)<1e-3,'clean music is not damaged: '+errRms(untouched.channels[0],clean));
 const listen=run('declick',{sensitivity:.5,output:1},[dirty]);assert.ok(rms(listen.channels[0])>0&&rms(listen.channels[0])<rms(dirty)*.5,'listen mode = only the removed clicks');
 const listenClean=run('declick',{sensitivity:.5,output:1},[sine(.5,440,.4)]);assert.ok(rms(listenClean.channels[0])<1e-6,'listen mode on click-free audio must output silence, not dry signal');
});
test('De-Clip: clipped peaks are rebuilt closer to the original waveform',()=>{
 const orig=sine(.5,220,.9),clipped=orig.map(v=>Math.max(-.6,Math.min(.6,v)));
 const r=run('declip',{clipLevel:0,outputDb:0},[clipped]),d=r.metrics.effects[0].detail;assert.ok(d.runs>50,'clip runs: '+JSON.stringify(d));
 const before=errRms(clipped,orig),after=errRms(r.channels[0],orig);assert.ok(after<before*0.5,'error to the unclipped original '+before.toFixed(4)+' → '+after.toFixed(4));
 let peak=0;for(const v of r.channels[0])peak=Math.max(peak,Math.abs(v));assert.ok(peak>.65,'peaks rise above the old ceiling: '+peak);
});
test('Noise Reduction: hiss goes down a lot, the tone stays; learned profile works; no profile = clear error',()=>{
 const tone=sine(2,440,.3),noise=Float32Array.from({length:tone.length},()=>.02*gauss()),mix=tone.map((v,i)=>v+noise[i]);
 const r=run('denoise',{reductionDb:24,sensitivityDb:4},[mix]),y=r.channels[0];
 const residual=y.map((v,i)=>v-tone[i]);assert.ok(rms(residual,4800)<rms(noise,4800)*0.45,'noise '+rms(noise).toFixed(4)+' → residual '+rms(residual,4800).toFixed(4));
 assert.ok(Math.abs(goertzel(y,440,4800)/goertzel(tone,440,4800)-1)<.08,'tone kept');
 const noiseOnly=Float32Array.from({length:SR},()=>.02*gauss()),doc=new Float32Array(SR+mix.length);doc.set(noiseOnly);doc.set(mix,SR);
 const prof=repair.noiseProfile([doc],SR,{start:0,end:SR});assert.equal(prof.mags.length,1);assert.ok(prof.mags[0].length>1000);
 const lr=run('denoise',{reductionDb:24,profile:1},[doc],{noiseProfile:prof},{start:SR,end:doc.length}),yl=lr.channels[0].subarray(SR);
 const res2=yl.map((v,i)=>v-tone[i]);assert.ok(rms(res2,4800)<rms(noise,4800)*.45,'learned: residual '+rms(res2,4800).toFixed(4));
 assert.deepEqual(Array.from(lr.channels[0].subarray(0,SR)),Array.from(doc.subarray(0,SR)),'outside the selection is untouched');
 assert.throws(()=>run('denoise',{reductionDb:12,profile:1},[mix]),/learned noise profile/);
});
test('De-Hum: finds 50 and 60 Hz automatically and removes the hum, music between the notches stays',()=>{
 for(const hz of [50,60]){const n=SR*3,x=new Float32Array(n),music=sine(3,440,.2);for(let i=0;i<n;i++){let h=0;for(let k=1;k<=5;k++)h+=.05/k*Math.sin(2*Math.PI*hz*1.002*k*i/SR+k);x[i]=music[i]+h}
  const r=run('dehum',{baseHz:0,harmonics:10},[x]),d=r.metrics.effects[0].detail,y=r.channels[0];
  assert.ok(Math.abs(d.hz-hz*1.002)<.3,'detected '+JSON.stringify(d));
  assert.ok(goertzel(y,hz*1.002,SR)<goertzel(x,hz*1.002,SR)*.1,'hum fundamental removed at '+hz);
  assert.ok(Math.abs(goertzel(y,440,SR)/goertzel(music,440,SR)-1)<.05,'440 Hz kept')}
});
test('De-Esser: loud sibilance band is reduced, a low tone is not',()=>{
 const low=sine(1,200,.3),ess=new Float32Array(SR);for(let i=0;i<SR;i++)ess[i]=(i>SR*.4&&i<SR*.6)?.25*Math.sin(2*Math.PI*7000*i/SR):0;const x=low.map((v,i)=>v+ess[i]);
 const r=run('deess',{frequency:5000,thresholdDb:-30,rangeDb:12},[x]),y=r.channels[0];
 assert.ok(goertzel(y,7000,SR*.45|0,SR*.55|0)<goertzel(x,7000,SR*.45|0,SR*.55|0)*.5,'sibilance reduced');
 assert.ok(Math.abs(goertzel(y,200,0,SR*.3|0)/goertzel(low,200,0,SR*.3|0)-1)<.02,'low tone kept');
});
test('Multiband: ratio 1 with a band gain is flat elsewhere and sums back to an allpass (magnitude kept)',()=>{
 for(const f of [80,1000,8000]){const x=sine(1,f,.3),r=run('multibandCompressor',{ratio:1,lowGainDb:0,midGainDb:0,highGainDb:0.0001},[x]);assert.ok(Math.abs(rms(r.channels[0],4800)/rms(x,4800)-1)<.01,f+' Hz flat')}
 const comp=run('multibandCompressor',{ratio:8,lowThresholdDb:-30},[sine(1,80,.5)]);assert.ok(rms(comp.channels[0],9600)<rms(sine(1,80,.5),9600)*.6,'low band compressed');
});
test('Exciter adds high-frequency energy; Bass Enhancer adds 2nd / 3rd harmonics; Transient Shaper lifts attacks',()=>{
 const x=sine(1,1500,.3).map((v,i)=>v+0.2*Math.sin(2*Math.PI*4000*i/SR));const e=run('exciter',{frequency:3000,driveDb:18,amount:.6},[x]).channels[0];
 assert.ok(goertzel(e,12000,4800)>goertzel(x,12000,4800)*20+1e-6,'new overtones at 12 kHz');
 const b=sine(1,60,.4),be=run('bassEnhancer',{frequency:90,amount:.6,character:.5},[b]).channels[0];assert.ok(goertzel(be,120,9600)+goertzel(be,180,9600)>0.01,'harmonics of 60 Hz');
 const hits=new Float32Array(SR);for(let i=0;i<SR;i++){const t=(i%12000)/SR;hits[i]=.4*Math.exp(-t*30)*Math.sin(2*Math.PI*300*i/SR)}
 const ts=run('transientShaper',{attackDb:9,sustainDb:0},[hits]).channels[0];let pa=0,pb=0;for(let i=12000;i<12400;i++){pa=Math.max(pa,Math.abs(ts[i]));pb=Math.max(pb,Math.abs(hits[i]))}assert.ok(pa>pb*1.3,'attack lifted '+pb+' → '+pa);
 assert.ok(rms(ts,20000,24000)<rms(hits,20000,24000)*1.15,'tail not lifted');
});
test('Frequency Shifter moves 1 kHz by +100 Hz (single sideband); Channel Utility swaps and sums',()=>{
 const x=sine(1,1000,.3),y=run('freqShift',{shiftHz:100,wet:1},[x]).channels[0];
 assert.ok(goertzel(y,1100,4800)>goertzel(y,900,4800)*10&&goertzel(y,1100,4800)>.1,'upper sideband only: '+goertzel(y,1100,4800)+' / '+goertzel(y,900,4800));
 const L=sine(.2,300,.3),R=sine(.2,700,.2),sw=run('channelUtility',{mode:1},[L,R]);assert.deepEqual(Array.from(sw.channels[0]),Array.from(R));assert.deepEqual(Array.from(sw.channels[1]),Array.from(L));
 const mono=run('channelUtility',{mode:0},[L,R]);assert.ok(Math.abs(mono.channels[0][123]-(L[123]+R[123])/2)<1e-7);
 const ms=run('channelUtility',{mode:7},[L,R]),back=run('channelUtility',{mode:8},ms.channels);assert.ok(errRms(back.channels[0],L)<1e-6&&errRms(back.channels[1],R)<1e-6,'M/S encode → decode is lossless');
 const onlyL=engine.execute({jobId:'x',documentId:'d',revision:1,sampleRate:SR,range:{start:0,end:L.length},tailMode:'truncate',nodes:[{id:'n',type:'channelUtility',params:{mode:1},automation:{},channels:'L'}],channels:[L.slice(),R.slice()]},()=>{});
 assert.deepEqual(Array.from(onlyL.channels[0]),Array.from(R),'only L selected: L gets R');assert.deepEqual(Array.from(onlyL.channels[1]),Array.from(R),'R untouched');
});
test('Diagnosis finds clipping, clicks and hum',()=>{
 const n=SR*3,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=Math.max(-.7,Math.min(.7,.9*Math.sin(2*Math.PI*220*i/SR)+.03*Math.sin(2*Math.PI*60*i/SR)+.003*gauss()));
 for(const p of [20000,50000,90000])x[p]+=.5;
 const d=repair.diagnose([x],SR,{start:0,end:n});assert.ok(d.clipRuns>100,'clip runs '+d.clipRuns);assert.ok(d.clicks>=3,'clicks '+d.clicks);assert.ok(d.hum&&Math.abs(d.hum.hz-60)<.5,'hum '+JSON.stringify(d.hum));
});
test('serial chain (with a reverb) and a repair effect render together',()=>{
 const x=music(1),ch=[x.slice(),x.slice()];const job={jobId:'s',documentId:'d',revision:1,sampleRate:SR,range:{start:0,end:x.length},tailMode:'extend',
  nodes:[{id:'a',type:'denoise',params:{reductionDb:10},automation:{}},{id:'b',type:'reverb',params:{wet:.3},automation:{}},{id:'c',type:'channelUtility',params:{mode:1},automation:{}}],channels:ch};
 const r=engine.execute(job,()=>{});assert.ok(finite(r));assert.ok(r.channels[0].length>x.length,'tail extended');
});
test('core edits: Trim Silence, Strip Silence (one undo step each), fade curves',()=>{
 require('../src/post-oct/015-xen-wave-editor-w01-modules.js');const core=globalThis.__XenWaveCoreW01;
 const n=SR*4,x=new Float32Array(n);for(let i=0;i<n;i++){const t=i/SR;x[i]=((t>.5&&t<1.5)||(t>2.5&&t<3))?.4*Math.sin(2*Math.PI*330*t):.0005*Math.sin(i)}
 let doc=core.create({sampleRate:SR,channels:[x,x.slice()]});
 const trimmed=core.edit(doc,{type:'trimSilence',range:{start:0,end:0},thresholdDb:-40,padMs:10});
 assert.ok(Math.abs(trimmed.frames-(2.5*SR+0.02*SR))<0.012*SR,'trimmed to the sound: '+trimmed.frames/SR+' s');
 assert.equal(core.undo(trimmed).frames,n,'undo restores');
 const stripped=core.edit(doc,{type:'stripSilence',range:{start:0,end:0},thresholdDb:-40,minSilenceMs:300,padMs:20});
 assert.ok(Math.abs(stripped.frames/SR-(1.5+.04*2))<.03,'gaps removed: '+stripped.frames/SR+' s');assert.equal(stripped.channels.length,2);
 assert.ok(stripped.channels[0].every(Number.isFinite));assert.equal(core.undo(stripped).frames,n);
 const short=core.edit(doc,{type:'stripSilence',range:{start:0,end:0},thresholdDb:-40,minSilenceMs:3000});assert.equal(short,doc,'no gap long enough = unchanged');
 const ones=new Float32Array(1000).fill(1),d1=core.create({sampleRate:SR,channels:[ones]});
 const mid=c=>core.edit(d1,{type:'fadeIn',range:{start:0,end:1000},curve:c}).channels[0][500];
 assert.ok(mid('linear')>.49&&mid('linear')<.51);assert.ok(mid('equalPower')>.7);assert.ok(Math.abs(mid('sCurve')-.5)<.01);assert.ok(mid('exponential')<.2);assert.ok(mid('logarithmic')>.8);
});

test('Detail Repair lowers added noise without pulling the edit back to the original pitch',()=>{
 const original=sine(1,440),clean=sine(1,528),noisy=clean.map(v=>v+.025*gauss());
 const right=noisy.map(v=>-.5*v),copy=noisy.slice();
 const {channels:[x,y]}=repair.restoreDetail([noisy,right],[original],SR);
 const a=4800,b=43200;
 const reduction=20*Math.log10(errRms(noisy,clean,a,b)/errRms(x,clean,a,b));
 assert.ok(reduction>5,'noise improvement '+reduction+' dB');
 assert.ok(Math.abs(goertzel(x,528,a,b)/goertzel(clean,528,a,b)-1)<.03);
 assert.ok(goertzel(x,440,a,b)<.001);
 assert.ok(x.every((v,i)=>Math.abs(y[i]+.5*v)<1e-6));
 assert.equal(x[0],noisy[0]);assert.equal(x.at(-1),noisy.at(-1));assert.deepEqual(noisy,copy);
});
test('Detail Repair bridges short gaps from edited cycles and leaves long silence intact',()=>{
 const x=sine(.3,500,.4,.5),broken=x.slice();broken.fill(0,2000,2120);broken.fill(0,8000,9000);
 const {channels:[y],stats}=repair.restoreDetail([broken],null,SR,{gaps:1,clarity:0,attack:0});
 assert.equal(stats.gaps,1);assert.ok(errRms(x,y,2000,2120)<1e-5);
 assert.equal(rms(y,8000,9000),0);assert.equal(rms(broken,2000,2120),0);
});
test('Detail Repair recovers attack contrast without copying reference samples',()=>{
 const x=sine(.4,500,.1),ref=sine(.4,250,.1).map((v,i)=>i>=9600&&i<10560?v*6:v);
 const [y]=repair.restoreDetail([x],[ref],SR,{attack:1,clarity:0,tone:0}).channels;
 assert.ok(rms(y,9900,10200)>1.5*rms(x,9900,10200));assert.ok(Math.abs(y[9648])<1e-7&&Math.abs(ref[9648])>.5);
});
test('Detail Repair bypass, short signals, linked headroom and range validation',()=>{
 const x=music(.2);
 assert.deepEqual(repair.restoreDetail([x],[x.slice()],SR).channels,[x]);
 assert.deepEqual(repair.restoreDetail([x],null,SR,{clarity:0,attack:0}).channels,[x]);
 assert.throws(()=>repair.restoreDetail([x],[x.slice(1)],SR),/matching time/);
 for(const n of [1,8,50,2000,20000]){
  const y=Float32Array.from({length:n},(_,i)=>i===Math.floor(n/2)?.99:.001);
  const r=repair.restoreDetail([y],null,96000,{attack:1});
  assert.ok(finite(r));assert.ok(r.channels[0].every(v=>Math.abs(v)<=1));
 }
});
test('Detail Repair tone corrects broad spectral balance around the edited partials',()=>{
 const mix=(f,gain)=>{const high=sine(.5,8*f,gain);return sine(.5,f,.3).map((v,i)=>v+high[i])};
 const edit=mix(520,.035),ref=mix(440,.13);
 const [y]=repair.restoreDetail([edit],[ref],SR,{tone:1,clarity:0,attack:0}).channels;
 assert.ok(goertzel(y,4160)>1.3*goertzel(edit,4160));assert.ok(goertzel(y,3520)<.0001);
});
test('De-smear attenuates spill on both sides of a note without gating the sustain',()=>{
 const ref=sine(.5,440).map((v,i)=>i>9000&&i<15000?v:0);
 const edit=sine(.5,528).map((v,i)=>i>9000&&i<15000?v:.12*v);
 const {channels:[out],stats}=repair.renderDetail([edit],[ref],SR,{attack:0,clarity:0,tone:0,tails:1});
 for(const a of [7500,16000])assert.ok(rms(out,a,a+500)<.25*rms(edit,a,a+500));
 assert.equal(errRms(edit,out,10000,14000),0);
 assert.ok(stats.levelDb<0&&Number.isFinite(stats.deltaDb));
});
