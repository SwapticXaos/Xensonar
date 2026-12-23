// WORKLET-FUSE-01: the XenLaneShift zero-pitch block-copy fast path must be sample-identical to the original
// per-sample loop (still used when the probe is on): same output, same ring buffer, so a later pitch change reads
// exactly the same history. Also: NaN input becomes 0, mono input feeds both outputs, missing input gives silence.
'use strict';
const assert=require('assert');const fs=require('fs');const path=require('path');
const src=require('./helpers/load_section.cjs').readQuickMenuCore();
const s0Match=src.match(/const\s+__XenTimeStablePitch\s*=/);assert.ok(s0Match,'__XenTimeStablePitch not found');
const codeMatch=src.slice(s0Match.index).match(/const\s+code\s*=\s*`([\s\S]*?)`;/);assert.ok(codeMatch,'xen-lane-time-pitch-v1 code not found');
const code=codeMatch[1];
globalThis.sampleRate=48000;let frame=0;Object.defineProperty(globalThis,'currentFrame',{get:()=>frame,configurable:true});
class AWP{constructor(){this.port={postMessage(){},onmessage:null}}}
let Proc=null;new Function('AudioWorkletProcessor','registerProcessor',code)(AWP,(n,c)=>{if(n==='xen-lane-time-pitch-v1')Proc=c});
assert.ok(Proc,'processor registered');
const Q=128;let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff*2-1};
function make(probe){const p=new Proc({processorOptions:{}});if(probe)p.port.onmessage({data:{type:'xen-rfl-pitch-probe',enabled:true}});return p}
const fast=make(false),ref=make(true);
assert.equal(fast.probeEnabled,false);assert.equal(ref.probeEnabled,true);
const blocks=[];for(let k=0;k<400;k++){const L=new Float32Array(Q),R=new Float32Array(Q);for(let i=0;i<Q;i++){L[i]=rnd()*.5;R[i]=rnd()*.5}if(k===10){L[5]=NaN;R[77]=NaN}blocks.push(k%37===3?[L]:k%53===4?[]:[L,R])}
function run(p,inp){const o=[new Float32Array(Q),new Float32Array(Q)];p.process([inp],[o]);return o}
let k=0;
for(;k<300;k++){frame=k*Q;const A=run(fast,blocks[k]),B=run(ref,blocks[k]);
  for(let ch=0;ch<2;ch++)for(let i=0;i<Q;i++)assert.ok(Object.is(A[ch][i]===0?0:A[ch][i],B[ch][i]===0?0:B[ch][i]),'pass-through block '+k+' ch '+ch+' i '+i);
  for(const o of A)for(const v of o)assert.ok(v===v,'no NaN in output');
}
// 300 blocks * 128 = 38400 > 32768: the ring has wrapped. Ring contents must match bit for bit.
assert.equal(fast.write,ref.write);
for(let ch=0;ch<2;ch++)for(let i=0;i<fast.size;i++)assert.ok(fast.buffers[ch][i]===ref.buffers[ch][i]||(fast.buffers[ch][i]===0&&ref.buffers[ch][i]===0),'ring '+ch+':'+i);
// mono input mirrored, missing input is silence
{const A=run(fast,blocks[3]);for(let i=0;i<Q;i++)assert.equal(A[0][i],A[1][i]);const S=run(fast,[]);assert.ok(S[0].every(v=>v===0)&&S[1].every(v=>v===0));const S2=run(ref,blocks[3]);run(ref,[]);}
// Silence sleep: feed > 32768 frames of silence so quietFrames reaches size, then wake and compare with ref
for(let s=0;s<280;s++){frame=(k+s)*Q;const A=run(fast,[]),B=run(ref,[]);for(let ch=0;ch<2;ch++)for(let i=0;i<Q;i++)assert.equal(A[ch][i],0)&&assert.equal(B[ch][i],0)}
assert.equal(fast.quietFrames,fast.size,'worklet entered silence sleep');
for(let ch=0;ch<2;ch++)for(let i=0;i<fast.size;i++)assert.equal(fast.buffers[ch][i],0,'ring drained to silence');
// Wake with non-zero audio and then pitch up: both processors must produce identical shifted output
for(let w=0;w<8;w++){frame=(k+280+w)*Q;const A=run(fast,blocks[w]),B=run(ref,blocks[w]);for(let ch=0;ch<2;ch++)for(let i=0;i<Q;i++)assert.equal(A[ch][i],B[ch][i])}
assert.equal(fast.quietFrames,0,'woke immediately on audio');
fast.port.onmessage({data:{cents:300}});ref.port.onmessage({data:{cents:300}});
for(;k<400;k++){frame=(k+288)*Q;const A=run(fast,blocks[k]),B=run(ref,blocks[k]);for(let ch=0;ch<2;ch++)for(let i=0;i<Q;i++)assert.ok(Math.abs(A[ch][i]-B[ch][i])<1e-7,'shifted block '+k)}
console.log('lane_shift_fastpath: ok');
