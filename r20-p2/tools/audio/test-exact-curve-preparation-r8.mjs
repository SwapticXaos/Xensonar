import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';

// This suite compares the complete write trace with the frozen R7/R8 reference. The R20 param write gate
// only drops redundant repeats (timeline identity is proven by test-param-write-gate-r20), so it is off here.
globalThis.__XENSONAR_PARAM_GATE_OFF__=true;
const sourceRoot=path.resolve(process.env.R8_SOURCE_ROOT || '.');
const fixtures=path.resolve('tools/audio/fixtures/r7-curve-preparation');
async function load(relative,reference=false){
 const actual=path.join(sourceRoot,relative);
 const options={bundle:true,write:false,format:'cjs',platform:'node'};
 const b=reference
  ? await build({...options,stdin:{contents:fs.readFileSync(path.join(fixtures,path.basename(relative)+'.txt'),'utf8'),resolveDir:path.dirname(actual),sourcefile:actual,loader:'ts'}})
  : await build({...options,entryPoints:[actual]});
 const module={exports:{}}; new Function('module','exports',b.outputFiles[0].text)(module,module.exports); return module.exports;
}
function host(){
 const trace=[],nodes=[],curveInputs=[];
 const ctx={currentTime:0,sampleRate:48000,failCurveOnce:false};
 function param(nodeId,name){
  let value=0;
  const p={};Object.defineProperty(p,'value',{get:()=>value,set:v=>{value=v;trace.push([nodeId,name,'value',v]);}});
  for(const kind of ['setTargetAtTime','setValueAtTime','linearRampToValueAtTime','exponentialRampToValueAtTime','setValueCurveAtTime','cancelScheduledValues','cancelAndHoldAtTime'])p[kind]=(...args)=>{
   if(kind==='setValueCurveAtTime'){curveInputs.push(args[0]);trace.push([nodeId,name,kind,Array.from(args[0]),...args.slice(1)]);}
   else {if(!kind.startsWith('cancel') && !Number.isFinite(args[0]))throw new RangeError('invalid target');trace.push([nodeId,name,kind,...args]);}
   return p;
  };
  return p;
 }
 function node(kind){
  const id=nodes.length,n={id,kind,edges:[],starts:[],stops:[],curves:[],onended:null};nodes.push(n);
  for(const name of ['gain','frequency','detune','Q','delayTime','pan','threshold','knee','ratio','attack','release','playbackRate','offset'])n[name]=param(id,name);
  n.connect=(target,...args)=>{n.edges.push([target.id ?? 'output',...args]);return target;};
  n.disconnect=target=>{n.edges=target?n.edges.filter(e=>e[0]!==target.id):[];};
  n.start=(...args)=>n.starts.push(args);n.stop=(...args)=>n.stops.push(args);
  Object.defineProperty(n,'curve',{get:()=>n.curves.at(-1),set:v=>{
   if(ctx.failCurveOnce){ctx.failCurveOnce=false;throw new Error('curve write failed');}
   curveInputs.push(v);n.curves.push(v?.slice());
  }});
  return n;
 }
 for(const [method,kind] of Object.entries({createGain:'gain',createBiquadFilter:'filter',createWaveShaper:'shaper',createDelay:'delay',createOscillator:'oscillator',createBufferSource:'source',createStereoPanner:'panner',createChannelMerger:'merger',createDynamicsCompressor:'compressor',createConstantSource:'constant'}))ctx[method]=()=>node(kind);
 ctx.createBuffer=(channels,frames,rate)=>{const data=Array.from({length:channels},()=>new Float32Array(frames));return{length:frames,duration:frames/rate,sampleRate:rate,numberOfChannels:channels,getChannelData:i=>data[i]};};
 const snapshot=()=>({trace,nodes:nodes.map(n=>({kind:n.kind,type:n.type,oversample:n.oversample,edges:n.edges,starts:n.starts,stops:n.stops,curve:n.curves.at(-1) ? Array.from(n.curves.at(-1)):null}))});
 return{ctx,nodes,trace,curveInputs,snapshot};
}
const results=[];
async function spiral(){
 const file='src/features/resonance/psychedelicSpiralDevice.ts';
 const api=await load(file),ref=await load(file,true);
 const a=host(),b=host();
 const device=api.createPsychedelicSpiralDevice(a.ctx),original=ref.createPsychedelicSpiralDevice(b.ctx);
 assert.deepEqual(a.snapshot(),b.snapshot(),'original construction/graph/initial targets');
 const first=a.curveInputs.length;
 for(let i=1;i<=100;i++){a.ctx.currentTime=b.ctx.currentTime=i*.078;device.setOptions({mix:.2+(i%2)*.3,motion:(i%13)/13,enabled:i%7!==0});original.setOptions({mix:.2+(i%2)*.3,motion:(i%13)/13,enabled:i%7!==0});assert.deepEqual(a.snapshot(),b.snapshot(),'same graph, exact curves and complete original automation trace');}
 const repeats=a.curveInputs.length-first;
 console.log(JSON.stringify({case:'Spiral non-curve controls',candidateRepeatedCurves:repeats,originalRepeatedCurves:b.curveInputs.length-first}));
 assert.equal(repeats,0,'mix/motion/enable updates must not reconstruct unchanged transfer function');
 for(const options of [{drive:.4200000009},{color:.5500000009},{drive:.9,color:.15},{drive:2,color:-1},{drive:1,color:0}]){
  a.ctx.currentTime=b.ctx.currentTime=a.ctx.currentTime+.078;device.setOptions(options);original.setOptions(options);assert.deepEqual(a.snapshot(),b.snapshot(),'exact dependency changes including sub-epsilon values and normalized inputs');
 }
 const before=a.curveInputs.length;
 a.ctx.failCurveOnce=true;assert.throws(()=>device.setOptions({drive:.3,color:.2}),/curve write failed/);device.setOptions({drive:.3,color:.2});assert.equal(a.curveInputs.length,before+1,'failed curve write must be retryable');
 for(const ctxTime of [10,9,11]){const x=host(),y=host();const d=api.createPsychedelicSpiralDevice(x.ctx),o=ref.createPsychedelicSpiralDevice(y.ctx);x.ctx.currentTime=y.ctx.currentTime=ctxTime;d.setOptions({mix:.33});o.setOptions({mix:.33});assert.deepEqual(x.snapshot(),y.snapshot(),'all automation cancellation/time semantics stay unchanged');}
 const x=host(),y=host();api.createPsychedelicSpiralDevice(x.ctx,{drive:2,color:-.5,mix:1.2});ref.createPsychedelicSpiralDevice(y.ctx,{drive:2,color:-.5,mix:1.2});assert.deepEqual(x.snapshot(),y.snapshot(),'constructor raw options preserve reference contract');
 const stopCount=a.nodes.flatMap(n=>n.stops).length;device.destroy();device.setOptions({drive:.8});assert.equal(a.nodes.flatMap(n=>n.stops).length,stopCount+3);assert.equal(a.curveInputs.length,before+1,'destroyed device never applies');
 results.push({seam:'Spiral public constructor/setOptions/destroy',pass:true,avoided4096PointReplacements:100,physicalAudio:false});
}
async function bass(){
 const file='src/features/xensonar/input/appStableRhythmLaneBassNoteActionProbe.ts';
 const api=await load(file),ref=await load(file,true),a=host(),b=host();
 function setup(h,m){let ensures=0;const params={bassTone:.48,bassGrit:.18};const output={id:'master'},send=h.ctx.createGain();return{params,get ensures(){return ensures;},play:m.buildAppStableRhythmLaneBassNoteActionProbe({audioCtx:h.ctx,nexusParamsRef:{current:params},ensureFinalMixBus:()=>output,enterHoldPsyFxEnabled:true,enterHoldRef:{current:true},ensureEnterHoldPsyFxDevice(){ensures++;},enterHoldPsyFxSendsRef:{current:{bass:send}}}).playBassNote};}
 const x=setup(a,api),y=setup(b,ref);
 for(let i=0;i<24;i++){const args=[i*.1,110+i*7,.6,.2,.72,{ghost:i%3===0,glideToNext:i%5===0}];x.play(...args);y.play(...args);}
 assert.deepEqual(a.snapshot(),b.snapshot(),'all bass oscillators/graph/send/envelope/glide timings unchanged');assert.equal(x.ensures,y.ensures,'optional-FX creation contract remains outside this patch');
 const unique=new Set(a.curveInputs).size,oldUnique=new Set(b.curveInputs).size;
 console.log(JSON.stringify({case:'Bass stable grit',candidateUniqueCurves:unique,originalUniqueCurves:oldUnique}));
 assert.equal(unique,1,'same bass grit must reuse exactly one transfer function');assert.equal(oldUnique,24);
 for(let i=0;i<70;i++){x.params.bassGrit=y.params.bassGrit=i/100;x.play(3+i*.1,130,.5,.2);y.play(3+i*.1,130,.5,.2);assert.deepEqual(Array.from(a.curveInputs.at(-1)),Array.from(b.curveInputs.at(-1)),'no grit quantization or recipe aliasing');}
 const latest=a.curveInputs.at(-1);x.play(11,130,.5,.2);assert.equal(a.curveInputs.at(-1),latest,'newest stable recipe still cached after capacity is crossed');
 results.push({seam:'Bass public playBassNote',pass:true,stableRecipeAllocations:{before:24,after:1}});
}
async function drum(){
 const file='src/features/resonance/drumMachine.ts';const api=await load(file),ref=await load(file,true),a=host(),b=host();
 const x=api.createDrumMachine(a.ctx,{id:'master'}),y=ref.createDrumMachine(b.ctx,{id:'master'});
 for(let i=0;i<24;i++){x.trigger('kick',i*.1,.6,'dusty_tape');y.trigger('kick',i*.1,.6,'dusty_tape');}
 assert.deepEqual(a.snapshot(),b.snapshot(),'all kick sources/graph/filter/envelope/clock values identical');
 const unique=new Set(a.curveInputs).size;console.log(JSON.stringify({case:'Drum stable kick recipe',candidateUniqueCurves:unique,originalUniqueCurves:new Set(b.curveInputs).size}));assert.equal(unique,1,'same kick recipe must reuse transfer data');
 for(const kit of ['dusty_tape','membrane_box','glass_metal','asphalt_punch','velvet_breaks','neon_arc','bronze_static','resin_tom','paper_spark'])for(const voice of ['kick','snare','hat_closed','hat_open','clap','perc']){
  const u=host(),v=host(),m=api.createDrumMachine(u.ctx,{id:'master'}),o=ref.createDrumMachine(v.ctx,{id:'master'});
  const style={edge:.23,softness:.71,air:.32,snap:.68,swing:.4,pan:-.32,decayScale:1.2,chokeGroup:'hat'};
  m.trigger(voice,2,.5,kit,style);o.trigger(voice,2,.5,kit,style);assert.deepEqual(u.snapshot(),v.snapshot(),'kit/voice recipe and exact curve parity');
 }
 for(let i=0;i<70;i++){const style={edge:i/100};x.trigger('kick',3+i*.1,.5,'dusty_tape',style);y.trigger('kick',3+i*.1,.5,'dusty_tape',style);assert.deepEqual(Array.from(a.curveInputs.at(-1)),Array.from(b.curveInputs.at(-1)));}
 const latest=a.curveInputs.at(-1);x.trigger('kick',11,.5,'dusty_tape',{edge:.69});assert.equal(a.curveInputs.at(-1),latest,'most recent drum recipe remains reusable after capacity');
 results.push({seam:'DrumMachine public trigger; all six voices and nine kits',pass:true,stableRecipeAllocations:{before:24,after:1}});
}
async function particle(){
 const file='src/features/xensonar/audio/particleNoiseAccentPlaybackBoundary.ts';const api=await load(file),ref=await load(file,true),a=host(),b=host();
 function setup(h,m){let releases=0,acquires=0;const counts=[];const output={id:'master'},aux=h.ctx.createGain();const runtime={ctx:h.ctx,noiseBuffer:{},getMainOutput:()=>output,recordAudioPressureCount:(...args)=>counts.push(args)};
  const request={baseFreq:330,offset:0,volume:.6,psyBias:.4,targetDestinations:[aux,output],acquireVoice(){acquires++;return{gainScale:.8,auxTargets:[aux],release(){releases++;}};}};
  return{runtime,request,counts,get releases(){return releases;},get acquires(){return acquires;},play:()=>m.playParticleNoiseAccentWithLifecycle(runtime,request)};
 }
 const x=setup(a,api),y=setup(b,ref);
 for(let i=0;i<24;i++){a.ctx.currentTime=b.ctx.currentTime=i*.1;assert.equal(x.play(),y.play());}
 assert.deepEqual(a.snapshot(),b.snapshot(),'particle graph, auxiliaries, envelope and timing unchanged');assert.deepEqual(x.counts,y.counts);
 const unique=new Set(a.curveInputs).size;console.log(JSON.stringify({case:'Particle stable noise recipe',candidateUniqueCurves:unique,originalUniqueCurves:new Set(b.curveInputs).size}));assert.equal(unique,1,'repeated exact intensity must reuse its curve');
 for(let i=0;i<70;i++){x.request.psyBias=y.request.psyBias=.1+i/100;assert.equal(x.play(),y.play());assert.deepEqual(Array.from(a.curveInputs.at(-1)),Array.from(b.curveInputs.at(-1)));}
 const last=a.curveInputs.at(-1);x.play();assert.equal(a.curveInputs.at(-1),last,'latest particle recipe stays reusable after capacity');
 const z=host(),state=setup(z,api);state.request.acquireVoice=()=>null;const before=z.nodes.length;assert.equal(state.play(),false);assert.equal(z.nodes.length,before,'admission reject precedes nodes/curve work');
 state.request.acquireVoice=()=>({release(){}});state.request.intendedStartTimeSec=-1;assert.equal(state.play(),false);assert.equal(z.nodes.length,before,'stale intended attack dropped before work');
 delete state.request.intendedStartTimeSec;state.request.acquireVoice=()=>({release(){state.counts.push(['released']);}});z.ctx.failCurveOnce=true;assert.equal(state.play(),false);assert.equal(state.counts.filter(row=>row[0]==='released').length,1,'rejected setter releases exactly once');assert.equal(state.play(),true,'setter failure leaves valid next attack');
 const source=z.nodes.filter(n=>n.kind==='source').at(-1);source.onended();source.onended();assert.equal(state.counts.filter(row=>row[0]==='released').length,2,'successful end releases once even if callback repeats');
 results.push({seam:'Particle public lifecycle playback with acquire/reject/end',pass:true,stableRecipeAllocations:{before:24,after:1}});
}
async function direct(){
 const file='src/features/xensonar/rootFollow/rootFollowDirectNoteRenderBody.ts';const api=await load(file),ref=await load(file,true);
 function args(h,count,curves=true){const registered=[];const value={ctx:h.ctx,destination:{id:'master'},registerNode:record=>registered.push([record.node.id,record.cleanupDelayMs]),activeSynthVoices:new Map(),voiceId:'voice',preset:{filterType:'lowpass',filterFrequency:1500,filterQ:.6,oscillators:Array.from({length:count},(_,i)=>({type:i%2?'triangle':'sine',gain:.4/(i+1),detune:i*3,freqMul:1+i*.1,durationMul:1-i*.02,startOffsetSec:i*.001}))},noteStart:.1,noteDuration:.3,baseFrequency:220,targetFrequency:330,peak:.7,attack:.01,release:.03,trackPan:.2,compiledGainCurve:curves?[.1,.6,1,.4]:[],compiledPitchSemitones:curves?[-.25,0,.33,2.75]:[]};return{value,registered};}
 for(const count of [0,1,4,8]){
  const a=host(),b=host(),x=args(a,count),y=args(b,count);api.scheduleRootFollowOscillatorDirectBody(x.value);ref.scheduleRootFollowOscillatorDirectBody(y.value);
  assert.deepEqual(a.snapshot(),b.snapshot(),'every partial/envelope/filter/detune/start/stop stays exact');assert.deepEqual(x.registered,y.registered);assert.equal(x.value.activeSynthVoices.size,y.value.activeSynthVoices.size);
  const unique=new Set(a.curveInputs).size;console.log(JSON.stringify({case:'RFL direct compiled gain/pitch',partials:count,candidateCurveArrays:unique,originalCurveArrays:new Set(b.curveInputs).size}));assert.equal(unique,count?2:1,'one pitch conversion per admitted musical voice, not per partial');
 }
 for(const curves of [true,false]){const a=host(),b=host(),x=args(a,4,curves),y=args(b,4,curves);api.scheduleRootFollowOscillatorDirectBody(x.value);ref.scheduleRootFollowOscillatorDirectBody(y.value);if(curves){x.value.compiledPitchSemitones[0]=y.value.compiledPitchSemitones[0]=3.3;}x.value.noteStart=y.value.noteStart=.5;x.value.voiceId=y.value.voiceId='next';api.scheduleRootFollowOscillatorDirectBody(x.value);ref.scheduleRootFollowOscillatorDirectBody(y.value);assert.deepEqual(a.snapshot(),b.snapshot(),'later voice receives its own fresh curve/current compiled data');}
 const h=host(),x=args(h,8);h.ctx.currentTime=2;api.scheduleRootFollowOscillatorDirectBody(x.value);assert.equal(h.nodes.length,0);assert.equal(h.curveInputs.length,0,'stale voice produces no preparatory curve work');
 results.push({seam:'RFL public direct-body scheduling, 0/1/4/8 partials',pass:true,voicePitchConversions:{eightPartialsBefore:8,after:1}});
}
async function cache(){
 const api=await load('src/core/audio/boundedNumberCurveCache.ts');let calls=0,fail=false;
 const c=new api.BoundedNumberCurveCache(2,key=>{calls++;if(fail){fail=false;throw new Error('build failure');}return new Float32Array([key,-key]);});
 assert.throws(()=>new api.BoundedNumberCurveCache(0,()=>new Float32Array()),RangeError);
 const one=c.get(1),two=c.get(2);assert.equal(c.get(1),one);assert.equal(c.get(2),two);assert.equal(calls,2);assert.equal(c.size,2);
 fail=true;assert.throws(()=>c.get(3),/build failure/);assert.equal(c.get(1),one,'failed build must not evict valid recipe');assert.equal(c.size,2);
 const three=c.get(3);assert.equal(c.size,2);assert.equal(c.get(3),three);assert.notEqual(c.get(1),one,'oldest miss admitted with bounded replacement');assert.equal(c.size,2);
 for(let i=4;i<500;i++){const curve=c.get(i);assert.equal(c.get(i),curve);assert.equal(c.size,2);assert.equal(curve[0],i);}
 const before=c.size;assert.notEqual(c.get(NaN),c.get(NaN));assert.notEqual(c.get(Infinity),c.get(Infinity));assert.equal(c.size,before,'invalid numbers do not consume resident bank');assert.ok(Object.is(c.get(-0)[0],-0));assert.ok(Object.is(c.get(0)[0],0));
 results.push({seam:'Exact bounded numerical curve bank',pass:true,capacity:2,missesTested:500,noQuantization:true});
}
if(!process.env.R8_ONLY || process.env.R8_ONLY==='spiral')await spiral();
if(!process.env.R8_ONLY || process.env.R8_ONLY==='bass')await bass();
if(!process.env.R8_ONLY || process.env.R8_ONLY==='drum')await drum();
if(!process.env.R8_ONLY || process.env.R8_ONLY==='particle')await particle();
if(!process.env.R8_ONLY || process.env.R8_ONLY==='direct')await direct();
if(!process.env.R8_ONLY || process.env.R8_ONLY==='cache')await cache();
console.log(JSON.stringify({pass:true,results,oracle:'frozen actual R7 source; complete parameter traces and Float32 curves',physicalAudio:false},null,2));
