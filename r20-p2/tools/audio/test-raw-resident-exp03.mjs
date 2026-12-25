import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({ stdin: { contents: `
export * from './src/features/xensonar/rootFollow/rawResident/rawResidentCore';
export { buildRootFollowMaterialWindowRenderPlan } from './src/features/xensonar/rootFollow/rootFollowMaterialRenderPlan';
export { buildRootFollowGranularRenderTuning, ROOT_FOLLOW_GRANULAR_PRESETS, normalizeRootFollowGranularSettings } from './src/features/xensonar/rootFollow/rootFollowGranularSettings';
`, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser' });
const m = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
let cases = 0;
function test(name, fn) { fn(); cases++; console.log('PASS', name); }
const close = (a,b) => assert.ok(Math.abs(a-b) < 2e-10, `${a} != ${b}`);
function fixture(sr=48000, settings=m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing, rate=1) {
  const channels = [new Float32Array(sr*2), new Float32Array(sr*2)];
  for(let i=0;i<channels[0].length;i++) { channels[0][i]=Math.sin(i*.043)*.4; channels[1][i]=-channels[0][i]; }
  const buffer = {duration:2, sampleRate:sr, length:sr*2, numberOfChannels:2, getChannelData:c=>channels[c]};
  const program = {transportAnchorSec:.137, desiredLoopDurationSec:2, loopStartSec:.4, loopEndSec:1,
    stepSec:settings.stepMs/1000, windowSec:settings.windowMs/1000, rawTargetHz:220*rate, entryRootHz:220,
    sessionAnchorHz:220, smoothedRootHz:220*rate, tuning:m.buildRootFollowGranularRenderTuning(settings)};
  const core=new m.RawResidentCore(sr); core.load(channels, sr); core.arm(program, .137);
  return {core,program,buffer,channels};
}
for(const sr of [44100,48000]) for(const preset of ['flowing','smooth']) for(const rate of [.16,1,8]) {
  test(`canonical grains ${sr}/${preset}/${rate}`,()=>{
    const {core,program,buffer}=fixture(sr,m.ROOT_FOLLOW_GRANULAR_PRESETS[preset],rate);
    for(const start of [.137,.537,2.129]) {
      const phase=((start-program.transportAnchorSec)%2+2)%2;
      const duration=Math.min(program.windowSec,Math.max(.001,2-phase));
      const old=m.buildRootFollowMaterialWindowRenderPlan({buffer,currentTimeSec:start-.05,mode:'flowing',windowStartSec:start,
        windowDurationSec:duration,transportAnchorSec:program.transportAnchorSec,desiredLoopDurationSec:2,
        loopStartSec:.4,loopEndSec:1,previousSmoothedRootHz:program.smoothedRootHz,rawTargetHz:program.rawTargetHz,
        entryRootHz:220,sessionAnchorHz:220,stepSec:program.stepSec,tuning:program.tuning,minimumScheduleLeadSec:0,
        crisis:{densityScale:1,densityReduction:0,lateGrainStrategy:'drop',staleWindowMs:100},impulse:null});
      core.pool.clear(); core.planWindow(start);
      const grains=old.slices[0].elastic.grains;
      assert.equal(core.pool.count,grains.length);
      for(let i=0;i<grains.length;i++) {
        close(core.pool.when[i],grains[i].when); close(core.pool.source[i],grains[i].srcStart);
        close(core.pool.duration[i],grains[i].actualGrainOut); close(core.pool.sourceDuration[i],grains[i].bufferDurationArg);
        close(core.pool.rate[i],old.playbackRate);
      }
    }
  });
}
test('resident creates new windows without Main controls; stereo stays distinct',()=>{
  const {core}=fixture(); const output=[new Float32Array(128),new Float32Array(128)]; let energy=0;
  for(let frame=0;frame<48000*3;frame+=128) { core.render(frame,output); for(let i=0;i<128;i++) {
    assert.ok(Number.isFinite(output[0][i])); close(output[0][i],-output[1][i]); energy+=output[0][i]**2;
  }}
  assert.ok(energy>1); assert.ok(core.windows>60); assert.equal(core.fault,null);
});
test('fractional lattice, clock jump and no catch-up',()=>{
  const {core}=fixture(44100,m.normalizeRootFollowGranularSettings({preset:'custom',qualityMode:'base',windowMs:120,stepMs:8}));
  const output=[new Float32Array(128),new Float32Array(128)];
  for(let frame=0;frame<44100*2;frame+=128) core.render(frame,output);
  close((core.nextWindowSec-.137)/.008,Math.round((core.nextWindowSec-.137)/.008));
  const before=core.windows; core.render(44100*50,output);
  assert.ok(core.windows-before<=m.RAW_RESIDENT_MAX_WINDOWS_PER_QUANTUM); assert.ok(core.skippedWindows>0);
});
test('supported extreme tuning fits fixed storage; whole-window admission is atomic',()=>{
  const settings=m.normalizeRootFollowGranularSettings({preset:'custom',qualityMode:'base',windowMs:240,stepMs:2,leadMs:132,maxGrainsPerWindow:48,microDensity:1.85,sourceSpread:1.55,jitter:1.2});
  const {core}=fixture(44100,settings); const storage=core.pool.when; const output=[new Float32Array(128),new Float32Array(128)];
  for(let frame=0;frame<44100*4;frame+=128) core.render(frame,output);
  assert.equal(core.pool.when,storage); assert.equal(core.fault,null); assert.ok(core.peakSlots<m.RAW_RESIDENT_POOL_CAPACITY);
  core.pool.count=m.RAW_RESIDENT_POOL_CAPACITY; assert.equal(core.planWindow(5),false);
  assert.equal(core.pool.count,m.RAW_RESIDENT_POOL_CAPACITY); assert.equal(core.fault,'pool-capacity');
});
test('stop clears DSP and references; unarmed output is silent',()=>{
  const {core}=fixture(); const output=[new Float32Array(128),new Float32Array(128)]; core.render(48000,output);
  core.stop(); core.render(48128,output); assert.equal(core.pool.count,0); assert.equal(core.left,null);
  assert.ok(output.every(c=>c.every(v=>v===0)));
});
test('sequential roots, entry-root precedence, custom tuning and clipped tails match canonical',()=>{
  for(const preset of ['flowing','smooth','custom']) {
    const settings=preset==='custom'?m.normalizeRootFollowGranularSettings({preset:'custom',qualityMode:'base',windowMs:120,stepMs:8,jitter:1.2,sourceSpread:1.55,maxGrainsPerWindow:48}):m.ROOT_FOLLOW_GRANULAR_PRESETS[preset];
    const {core,program,buffer}=fixture(44100,settings);let previous=null, anchor=null;
    core.smoothedRootHz=null;core.sessionAnchorHz=null;
    for(let i=0;i<250;i++) {
      const start=.137+i*.008, raw=55*2**((i%31)/7), entry=i<120?null:330;
      program.rawTargetHz=raw;program.entryRootHz=entry;
      const phase=(start-.137)%2, duration=Math.min(program.windowSec,Math.max(.001,2-phase));
      const old=m.buildRootFollowMaterialWindowRenderPlan({buffer,currentTimeSec:start-.05,mode:'flowing',windowStartSec:start,windowDurationSec:duration,
        transportAnchorSec:.137,desiredLoopDurationSec:2,loopStartSec:.4,loopEndSec:1,previousSmoothedRootHz:previous,rawTargetHz:raw,
        entryRootHz:entry,sessionAnchorHz:anchor,stepSec:program.stepSec,tuning:program.tuning,minimumScheduleLeadSec:0,crisis:{},impulse:null});
      core.pool.clear();core.planWindow(start); if(!old) {assert.equal(core.pool.count,0);continue;}
      previous=old.nextSmoothedRootHz;anchor=old.nextSessionAnchorHz;
      close(core.smoothedRootHz,previous);close(core.sessionAnchorHz,anchor);
      const grains=old.slices[0].elastic.grains;assert.equal(core.pool.count,grains.length);
      for(let g=0;g<grains.length;g++) {close(core.pool.when[g],grains[g].when);close(core.pool.source[g],grains[g].srcStart);
        close(core.pool.duration[g],grains[g].actualGrainOut);close(core.pool.sourceDuration[g],grains[g].bufferDurationArg);}
    }
  }
});
test('full-bank edge, source-rate conversion and source EOF preserve bounded output',()=>{
  const {core,program}=fixture(44100,m.ROOT_FOLLOW_GRANULAR_PRESETS.flowing,8);
  core.planWindow(2.129);assert.ok(core.pool.source[0]+core.pool.sourceDuration[0]>program.loopEndSec);
  core.sourceSampleRate=44100;core.pool.clear();program.loopStartSec=1.98;program.loopEndSec=2;
  core.generating=false;core.planWindow(.137);
  const output=[new Float32Array(128),new Float32Array(128)];
  for(let frame=6000;frame<14000;frame+=128){core.render(frame,output);assert.ok(output.every(c=>c.every(Number.isFinite)));}
  assert.equal(core.pool.count,0);assert.ok(output.every(c=>c.every(v=>v===0)));
  for(const sourceRate of [44100,48000])for(const contextRate of [44100,48000]) {
    const f=fixture(sourceRate);const resident=new m.RawResidentCore(contextRate);resident.load(f.channels,sourceRate);resident.arm(f.program,.137);
    resident.render(Math.floor(.12*contextRate),output);resident.render(Math.floor(.15*contextRate),output);
    assert.ok(output[0].some(v=>v!==0));assert.ok(output[0].every(Number.isFinite));
  }
});
test('bounded settings transitions retain tails and never move the next window backward',()=>{
  const {core,program}=fixture(44100);const output=[new Float32Array(128),new Float32Array(128)];
  for(let frame=0;frame<44100*4;frame+=128) {
    if(frame%1024===0) {
      const settings=m.normalizeRootFollowGranularSettings({preset:'custom',qualityMode:'base',windowMs:frame%2048===0?240:8,
        stepMs:frame%2048===0?2:240,maxGrainsPerWindow:256,jitter:1.2,microDensity:1.85});
      const before=core.nextWindowSec;
      core.update({...program,stepSec:settings.stepMs/1000,windowSec:settings.windowMs/1000,tuning:m.buildRootFollowGranularRenderTuning(settings)});
      assert.ok(core.nextWindowSec>=before-1e-9);
    }
    core.render(frame,output);assert.equal(core.fault,null);assert.ok(output[0].every(Number.isFinite));
  }
});
console.log(`${cases} raw resident behavior cases passed`);
