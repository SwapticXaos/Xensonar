import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROOT_FOLLOW_GRANULAR_PRESETS, buildRootFollowGranularRenderTuning } from '../../src/features/xensonar/rootFollow/rootFollowGranularSettings';
import { createRootFollowSampleBufferWorkletShadowTransfer, describeRootFollowSampleBufferTransferIdentity } from '../../src/features/xensonar/rootFollow/rootFollowSampleBufferWorkletShadowTransfer';
import { registerNativeRootFollowMaterialBridge, hasNativeRootFollowMaterialBridge } from '../../src/features/xensonar/rootFollow/nativeRootFollowMaterialBridge';
import { registerRootFollowScheduledGrain } from '../../src/features/xensonar/rootFollow/rootFollowAudioNodeRegistry';

function fakeBuffer(frames=48000, sampleRate=48000) {
  const channels=[new Float32Array(frames),new Float32Array(frames)];
  return {
    duration:frames/sampleRate,sampleRate,length:frames,numberOfChannels:2,
    getChannelData:(ch:number)=>channels[ch],
    copyFromChannel:(target:Float32Array,ch:number,start=0)=>target.set(channels[ch].subarray(start,start+target.length)),
  } as unknown as AudioBuffer;
}

test('flowing skips micro-cut search while fragment retains it',()=>{
  assert.equal(buildRootFollowGranularRenderTuning(ROOT_FOLLOW_GRANULAR_PRESETS.flowing).microCutSafety,false);
  assert.equal(buildRootFollowGranularRenderTuning(ROOT_FOLLOW_GRANULAR_PRESETS.grainy).microCutSafety,true);
});

test('stable-lane transfer identity is object/loop stable and changes with buffer identity',()=>{
  const a=fakeBuffer(), b=fakeBuffer();
  const one=describeRootFollowSampleBufferTransferIdentity({entryId:'x',buffer:a,loopStartSec:0,loopEndSec:1});
  const again=describeRootFollowSampleBufferTransferIdentity({entryId:'x',buffer:a,loopStartSec:0,loopEndSec:1});
  const other=describeRootFollowSampleBufferTransferIdentity({entryId:'x',buffer:b,loopStartSec:0,loopEndSec:1});
  assert.equal(one,again); assert.notEqual(one,other);
});

test('resident transfer can hydrate the full selected loop rather than the old 8192-frame shadow window',()=>{
  const buffer=fakeBuffer(96000,48000);
  const transfer=createRootFollowSampleBufferWorkletShadowTransfer({entryId:'x',audioNowSec:0,buffer,loopStartSec:.25,loopEndSec:1.75,maxTransferFrames:72000});
  assert.equal(transfer.transferFrameCount,72000);
  assert.equal(transfer.channels[0].data.length,72000);
});

test('native material preparation is detectable before building request batches',()=>{
  registerNativeRootFollowMaterialBridge(null,null,null);
  assert.equal(hasNativeRootFollowMaterialBridge(),false);
  registerNativeRootFollowMaterialBridge(async()=>({owned:false}),null,null);
  assert.equal(hasNativeRootFollowMaterialBridge(),true);
  registerNativeRootFollowMaterialBridge(null,null,null);
});

test('many grains share one fallback reaper and auxiliaries die with their source',()=>{
  const oldWindow=(globalThis as any).window;
  let timers=0; const callbacks=new Map<number,()=>void>(); let next=1;
  (globalThis as any).window={setTimeout:(fn:()=>void)=>{timers++;const id=next++;callbacks.set(id,fn);return id;},clearTimeout:(id:number)=>callbacks.delete(id)};
  const refs:any={activeNodesRef:{current:new Set()}};
  const pairs=Array.from({length:12},()=>{
    const source:any={onended:null,disconnect(){this.disconnected=true;}};
    const gain:any={disconnect(){this.disconnected=true;}};
    registerRootFollowScheduledGrain({refs,source,auxiliaries:[gain],cleanupDelayMs:100});
    return {source,gain};
  });
  try {
    assert.equal(timers,1); assert.equal(refs.activeNodesRef.current.size,24);
    for(const pair of pairs) pair.source.onended();
    assert.equal(refs.activeNodesRef.current.size,0);
    assert.ok(pairs.every(pair=>pair.source.disconnected===true && pair.gain.disconnected===true));
  } finally { (globalThis as any).window=oldWindow; }
});
