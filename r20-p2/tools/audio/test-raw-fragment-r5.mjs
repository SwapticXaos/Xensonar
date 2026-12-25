import assert from 'node:assert/strict';
import { build } from 'esbuild';
import fs from 'node:fs';
const b=await build({stdin:{contents:`export * from './src/features/xensonar/rootFollow/rawResident/rawFragmentPrepared';
export * from './src/features/xensonar/rootFollow/rawResident/rawResidentCore';
export {buildRootFollowMaterialWindowRenderPlan} from './src/features/xensonar/rootFollow/rootFollowMaterialRenderPlan';
export {snapMaterialElasticSourceStartToMicroCut} from './src/features/l3lab/canonicalForge/canonicalPreviewMaterialElastic';
export {ROOT_FOLLOW_GRANULAR_PRESETS,buildRootFollowGranularRenderTuning,normalizeRootFollowGranularSettings} from './src/features/xensonar/rootFollow/rootFollowGranularSettings';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',plugins:process.env.R5_CORE_BASELINE?[{name:'independent-core-control',setup(b){b.onLoad({filter:/rawResidentCore\.ts$/},({path})=>({contents:fs.readFileSync(process.env.R5_CORE_BASELINE,'utf8'),loader:'ts',resolveDir:path.slice(0,path.lastIndexOf('/'))}));}}]:[]});
const m=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
let cases=0;function test(name,fn){fn();cases++;console.log('PASS',name);}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
function asset(sr=48000){const pcm=[new Float32Array(sr),new Float32Array(sr)];for(let c=0;c<2;c++)for(let i=0;i<sr;i++)pcm[c][i]=Math.sin(i*(c?.137:.171))*.4;
 const buffer={duration:1,length:sr,sampleRate:sr,numberOfChannels:2,getChannelData:c=>pcm[c]};
 const map=m.prepareRawFragment(pcm,sr,1);return {pcm,buffer,map};}
test('prepared scores select exactly canonical cuts, including rate discontinuities',()=>{
 for(const sr of [11999,23999,44100,48000,192000]){const {buffer,map}=asset(sr);for(let i=0;i<150;i++) {
  const request=(i*.61803398875)%1,radius=[.0005,.00051,.004,.0062,.014][i%5];
  assert.equal(m.snapRawFragment(map,request,.001,.999,radius),m.snapMaterialElasticSourceStartToMicroCut({buffer,requestedSec:request,minSec:.001,maxSec:.999,searchRadiusSec:radius}));
 }}
});
test('versioned map descriptors and cold PCM bounds reject corruption',()=>{
 const {map,pcm}=asset();assert.ok(m.validRawFragmentMap(map,48000,48000,1));
 assert.equal(m.validRawFragmentMap({...map,sourceId:2},48000,48000,1),false);
 assert.equal(m.validRawFragmentMap({...map,hop:map.hop+1},48000,48000,1),false);
 assert.equal(m.validRawFragmentMap({...map,base:new Float32Array(48000)},48000,48000,1),false);
 assert.equal(m.validRawFragmentMap({...map,base:new Float64Array(new ArrayBuffer(48000*8+8),0,48000)},48000,48000,1),false);
 assert.equal(m.validRawFragmentMap({...map,cross:new Uint8Array(new ArrayBuffer(48001),1,48000)},48000,48000,1),false);
 pcm[0][12]=NaN;assert.throws(()=>m.prepareRawFragment(pcm,48000,1));pcm[0][12]=32;assert.throws(()=>m.prepareRawFragment(pcm,48000,1));
});
for(const sr of [44100,48000])test(`full fragment grains preserve wraps, forced6ms,12ms tails and pitch at${sr}`,()=>{
 const {pcm,buffer,map}=asset(sr);
 for(const settings of [m.ROOT_FOLLOW_GRANULAR_PRESETS.grainy,m.normalizeRootFollowGranularSettings({preset:'custom',qualityMode:'fragment',windowMs:120,stepMs:8,maxGrainsPerWindow:48,jitter:1.2,microDensity:1.85})])
 for(const rate of [.16,1,8])for(const start of [.03,.249999,.247,.244,.24,.493999,.5]) {
  const program={mode:'fragment',transportAnchorSec:0,desiredLoopDurationSec:.25,loopStartSec:.1,loopEndSec:.9,stepSec:settings.stepMs/1000,windowSec:settings.windowMs/1000,
   rawTargetHz:220*rate,entryRootHz:220,sessionAnchorHz:220,smoothedRootHz:220*rate,tuning:m.buildRootFollowGranularRenderTuning(settings)};
  const core=new m.RawResidentCore(sr);core.load(pcm,sr,map);core.arm(program,start);core.planWindow(start);
  const old=m.buildRootFollowMaterialWindowRenderPlan({buffer,currentTimeSec:start-.05,mode:'fragment',windowStartSec:start,windowDurationSec:program.windowSec,
   transportAnchorSec:0,desiredLoopDurationSec:.25,loopStartSec:.1,loopEndSec:.9,previousSmoothedRootHz:220*rate,rawTargetHz:220*rate,entryRootHz:220,sessionAnchorHz:220,
   stepSec:program.stepSec,tuning:program.tuning,minimumScheduleLeadSec:.006,crisis:{},impulse:null});
  const grains=old.slices.flatMap(s=>s.elastic.grains);assert.equal(core.pool.count,grains.length);
  close(core.smoothedRootHz,old.nextSmoothedRootHz);close(core.sessionAnchorHz,old.nextSessionAnchorHz);
  for(let i=0;i<grains.length;i++){close(core.pool.when[i],grains[i].when);close(core.pool.source[i],grains[i].srcStart);close(core.pool.duration[i],grains[i].actualGrainOut);close(core.pool.sourceDuration[i],grains[i].bufferDurationArg);}
 }
});
test('two-segment capacity rejection commits neither grains nor Root smoothing',()=>{
 const {pcm,map}=asset();const settings=m.ROOT_FOLLOW_GRANULAR_PRESETS.grainy;
 const core=new m.RawResidentCore(48000);core.load(pcm,48000,map);core.arm({mode:'fragment',transportAnchorSec:0,desiredLoopDurationSec:.25,loopStartSec:.1,loopEndSec:.9,stepSec:.024,windowSec:.048,
  rawTargetHz:440,entryRootHz:220,sessionAnchorHz:220,smoothedRootHz:220,tuning:m.buildRootFollowGranularRenderTuning(settings)},.249999);
 core.pool.count=m.RAW_RESIDENT_POOL_CAPACITY-1;assert.equal(core.planWindow(.249999),false);assert.equal(core.pool.count,m.RAW_RESIDENT_POOL_CAPACITY-1);assert.equal(core.smoothedRootHz,220);
});
test('resident fragment keeps producing with no Main controls and clears maps on stop',()=>{
 const {pcm,map}=asset();const core=new m.RawResidentCore(48000);core.load(pcm,48000,map);core.arm({mode:'fragment',transportAnchorSec:0,desiredLoopDurationSec:.25,loopStartSec:.1,loopEndSec:.9,stepSec:.008,windowSec:.12,
  rawTargetHz:330,entryRootHz:220,sessionAnchorHz:null,smoothedRootHz:null,tuning:m.buildRootFollowGranularRenderTuning(m.normalizeRootFollowGranularSettings({preset:'custom',qualityMode:'fragment',windowMs:120,stepMs:8,maxGrainsPerWindow:48}))},.024);
 const out=[new Float32Array(128),new Float32Array(128)];let energy=0;const bank=core.pool.when;
 for(let frame=0;frame<48000*3;frame+=128){core.render(frame,out);for(const channel of out)for(const v of channel){assert.ok(Number.isFinite(v));energy+=v*v;}}
 assert.ok(energy>1);assert.ok(core.windows>300);assert.equal(core.fault,null);assert.equal(core.pool.when,bank);core.stop();assert.equal(core.cutMap,null);
});
console.log(`${cases} R5 Fragment behavior cases passed`);
