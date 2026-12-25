import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';
const root = 'src/features/xensonar/rootFollow/';
async function load(oracle = false) {
  const contents = oracle ? `export * from './${root}rootFollowSampleVoiceRuntime';` : `
    export * from './${root}sampleResident/sampleResidentCore';
    export * from './${root}rootFollowSampleGrainMath';
    export * from './${root}rootFollowLocalFieldAutomation';
    export * from './${root}rawResident/rawFragmentPrepared';
    export { createDefaultLocalFieldState } from './src/features/l3lab/canonicalForge/localField';`;
  const result = await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',
    plugins: oracle ? [{name:'frozen-r16',setup(b){b.onLoad({filter:/rootFollow(SampleVoiceRuntime|SampleElasticPlan|LocalFieldAutomation)\.ts$/},({path})=>({
      contents:fs.readFileSync('tools/audio/fixtures/r16-sample/'+path.split('/').at(-1)+'.txt','utf8'),loader:'ts',resolveDir:path.slice(0,path.lastIndexOf('/')),
    }));}}] : []});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
}
const m = await load(), oracle = await load(true);
let cases = 0;
function test(name, fn) { fn(); cases++; console.log('PASS',name); }
const banks = new Map();
function bank(sr = 48000, channels = 1) {
  const key = `${sr}/${channels}`;
  if (banks.has(key)) return banks.get(key);
  const pcm = Array.from({length:channels},(_,c)=>Float32Array.from({length:Math.round(sr*.6)},(_,i)=>Math.sin(i/sr*2*Math.PI*(c?337:223))*.3));
  const buffer = {duration:pcm[0].length/sr,length:pcm[0].length,sampleRate:sr,numberOfChannels:channels,getChannelData:c=>pcm[c]};
  const map = m.prepareRawFragment(pcm,sr,1), value = {pcm,buffer,map}; banks.set(key,value); return value;
}
function program(extra = {}) { return {id:'note',noteStart:.0137,noteDuration:.42,firstIndex:0,effectiveSec:.0137,
  safeOffsetSec:.024,sliceDurationSec:.24,basePlaybackRate:1,peak:.8,fadeInSec:.02,fadeOutSec:.04,trackPan:.15,
  quality:'base',mode:'flowing',tuning:null,pitchCurves:[],gainFields:[],...extra}; }
function oldTrace(b,p,fields) {
  const nodes = [];
  const node = kind => {const n={kind,automation:[],start(){this.starts=[...arguments];},stop(){},connect(){},disconnect(){}};
    n.playbackRate={setValueAtTime:(v)=>n.rate=v};n.gain={setValueCurveAtTime:(c)=>n.curve=[...c]};n.pan={setValueAtTime(){}};nodes.push(n);return n;};
  const ctx={currentTime:0,sampleRate:48000,createBufferSource:()=>node('source'),createGain:()=>node('gain'),createStereoPanner:()=>node('pan')};
  const destination = {};
  for (let at = p.noteStart; at < p.noteStart + p.noteDuration - .004; at += .12) {
  oracle.scheduleRootFollowSampleDirectBody({ctx,destination,registerNode(){},noteId:p.id,noteStart:p.noteStart,noteDuration:p.noteDuration,
    resolved:{kind:'sample',buffer:b.buffer,baseHz:220,pitchEnvelope:fields.pitch,volumeEnvelope:fields.volume},
    baseFrequency:220,targetFrequency:220*p.basePlaybackRate,peak:p.peak,fadeInSec:p.fadeInSec,fadeOutSec:p.fadeOutSec,trackPan:p.trackPan,
    noteClass:p.quality==='fragment'?'material-fragment':'material',sampleOffsetSec:p.safeOffsetSec,samplePlaybackDurationSec:p.sliceDurationSec,
    localField:fields.local,renderStart:at,renderEnd:Math.min(at+.12,p.noteStart+p.noteDuration),granulationMode:p.mode,granularQualityMode:p.quality,granularTuning:p.tuning});
  }
  const src=nodes.filter(n=>n.kind==='source'),gains=nodes.filter(n=>n.kind==='gain');
  return src.map((n,i)=>({when:n.starts[0],srcStart:n.starts[1],bufferDurationArg:n.starts[2],elasticRate:n.rate,curve:gains[i].curve}));
}
for (const sr of [8000,44100,48000,96000]) for (const channels of [1,2]) for (const mode of ['flowing','grainy']) for (const rate of [.125,1,8]) {
  test(`exact frozen R16 grain/gain ${sr}/${channels}/${mode}/${rate}`,()=>{
    const b=bank(sr,channels),fields={local:null,pitch:null,volume:null};
    const p=program({mode,basePlaybackRate:rate,tuning:mode==='grainy'?{grainWindowScale:.72,grainSpacingScale:.52,jitterScale:1.2,
      maxGrains:24,microCutSafety:true,microCutSearchRadiusMs:4,sourceDurationScale:1,sourceStartGuardMs:0,grainTimeDitherMs:0,grainSourceDitherMs:0}:null});
    if(rate!==1){fields.local=m.createDefaultLocalFieldState();fields.local.range={startRatio:.17,endRatio:.89};
      fields.local.deformation.curve=fields.local.deformation.curve.map((_,i,a)=>.6*Math.sin(i/(a.length-1)*Math.PI*2));
      fields.pitch=m.createDefaultLocalFieldState();fields.pitch.interpreterKind='pitch-elastic';
      fields.pitch.deformation.curve=fields.pitch.deformation.curve.map((_,i,a)=>i/(a.length-1)*.4-.2);
      p.pitchCurves=[m.buildRootFollowLocalPitchSemitoneCurve(fields.local),m.buildRootFollowLocalPitchSemitoneCurve(fields.pitch)].filter(Boolean);
      p.gainFields=m.prepareRootFollowGainFields([fields.volume,fields.local]);}
    const core=new m.SampleResidentCore(channels===1?44100:48000);core.load(b.pcm,sr,b.map);
    assert.equal(core.arm(p,0,1),null);const trace=[];
    core.onGrain=(_id,g,c)=>trace.push({when:g.when,srcStart:g.srcStart,bufferDurationArg:g.bufferDurationArg,elasticRate:g.elasticRate,curve:[...c]});
    const out=[new Float32Array(128),new Float32Array(128)];let energy=0;
    for(let frame=0;frame<core.sampleRate*.7;frame+=128){core.render(frame,out);for(const c of out)for(const x of c){assert.ok(Number.isFinite(x));energy+=x*x;}}
    assert.deepEqual(trace,oldTrace(b,p,fields));assert.ok(energy>0);assert.equal(core.fault,null);assert.equal(core.reserved,0);
  });
}
test('one PCM bank renders multiple notes through a Main stall',()=>{
  const b=bank(),core=new m.SampleResidentCore(48000);core.load(b.pcm,48000,b.map);
  for(let i=0;i<8;i++)assert.equal(core.arm(program({id:'n'+i,trackPan:i/7*2-1,noteDuration:.6}),0,i+1),null);
  const out=[new Float32Array(128),new Float32Array(128)];let lateEnergy=0;
  for(let frame=0;frame<36000;frame+=128){core.render(frame,out);if(frame>20000)for(const x of out[0])lateEnergy+=x*x;}
  assert.ok(lateEnergy>0);assert.ok(core.startedGrains>40);assert.equal(core.reserved,0);assert.equal(core.activeCount,0);
});
test('timestamped controls change only future grains, drain preserves tails',()=>{
  const b=bank(),core=new m.SampleResidentCore(48000);core.load(b.pcm,48000,b.map);const p=program();core.arm(p,0,1);
  assert.equal(core.update(p.id,{effectiveSec:.24,basePlaybackRate:2,peak:.4,fadeInSec:.02,fadeOutSec:.04},2),true);
  const rates=[];core.onGrain=(_id,g)=>rates.push([g.when,g.elasticRate]);const out=[new Float32Array(128),new Float32Array(128)];
  for(let frame=0;frame<16000;frame+=128)core.render(frame,out);
  assert.ok(rates.some(([when,rate])=>when<.24&&rate===1));assert.ok(rates.some(([when,rate])=>when>=.24&&rate===2));
  const count=core.startedGrains,index=core.drain(p.id);assert.ok(index>0);assert.ok(core.activeCount>0);
  let energy=0;for(let frame=16000;frame<35000;frame+=128){core.render(frame,out);for(const x of out[0])energy+=x*x;}
  assert.equal(core.startedGrains,count);assert.ok(energy>0);assert.equal(core.reserved,0);
});
test('clock jump skips elapsed grains without catch-up or source-phase reset',()=>{
  const b=bank(),core=new m.SampleResidentCore(48000);core.load(b.pcm,48000,b.map);core.arm(program(),0,1);
  const out=[new Float32Array(128),new Float32Array(128)];core.render(0,out);const seen=[];core.onGrain=(_id,g)=>seen.push({...g});
  for(let frame=18000;frame<25000;frame+=128)core.render(frame,out);
  assert.ok(core.skippedGrains>0);assert.ok(seen.every(g=>g.when>=18000/48000));
});
test('pool credit refuses whole notes before ownership and is returned after tails',()=>{
  const b=bank(),core=new m.SampleResidentCore(48000);core.load(b.pcm,48000,b.map);
  for(let i=0;i<m.SAMPLE_RESIDENT_NOTE_CAPACITY;i++)assert.equal(core.arm(program({id:'n'+i}),0,i+1),null);
  const reserved=core.reserved;assert.equal(core.arm(program({id:'overflow'}),0,100),'pool-capacity');assert.equal(core.reserved,reserved);
  core.stop();assert.equal(core.reserved,0);assert.equal(core.activeCount,0);assert.equal(core.bankDuration,0);
});
test('DSP render creates no new typed arrays after preparation',()=>{
  const b=bank(),core=new m.SampleResidentCore(48000);core.load(b.pcm,48000,b.map);core.arm(program(),0,1);
  const out=[new Float32Array(128),new Float32Array(128)],saved=globalThis.Float32Array;
  globalThis.Float32Array=class{constructor(){throw new Error('typed allocation during render');}};
  try{for(let frame=0;frame<30000;frame+=128)core.render(frame,out);}finally{globalThis.Float32Array=saved;}
  assert.equal(core.fault,null);
});
test('invalid programs and late arm do not consume note capacity',()=>{
  const b=bank(),core=new m.SampleResidentCore(48000);core.load(b.pcm,48000,b.map);
  for(const p of [program({peak:NaN}),program({pitchCurves:[new Float32Array(1000)]}),program({firstIndex:-1}),program({noteDuration:Infinity})])assert.notEqual(core.arm(p,0,1),null);
  assert.equal(core.arm(program(),.1,1),'late-or-empty-arm');assert.equal(core.reserved,0);
});
test('tuning extremes and long notes stay within pre-reserved grain slots',()=>{
 const b=bank();
 for(const mode of ['flowing','grainy'])for(const grainWindowScale of [.48,1.8])for(const grainSpacingScale of [.25,2.4])for(const maxGrains of [1,64]){
  const core=new m.SampleResidentCore(32000);core.load(b.pcm,48000,b.map);
  const tuning={grainWindowScale,grainSpacingScale,maxGrains,jitterScale:3.5,microCutSafety:true,microCutSearchRadiusMs:14};
  for(let i=0;i<32;i++)assert.equal(core.arm(program({id:'n'+i,noteDuration:120,mode,tuning,basePlaybackRate:8}),0,i+1),null);
  const out=[new Float32Array(512),new Float32Array(512)];
  for(let frame=0;frame<16000;frame+=512){core.render(frame,out);assert.equal(core.fault,null);assert.ok(core.activeCount<=core.reserved);for(const c of out)assert.ok(c.every(Number.isFinite));}
  core.stop();assert.equal(core.reserved,0);
 }
});
console.log(JSON.stringify({pass:true,cases,oracle:'frozen R16 runtime + planner + field sampler',scope:'exact grain/gain and bounded DSP behavior; native browser resampling unqualified'}));
