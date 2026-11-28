// PAN-BAL-02 dead-channel guard: a mono interface input recorded as a 2ch buffer [L, 0] must not leave one speaker
// silent in the resident RFL worklet. If one channel is digitally silent and the other is audible, both outputs play
// the audible channel. True stereo material (both channels audible) stays strictly discrete.
'use strict';
const assert=require('assert');const fs=require('fs');const path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','src','audio','rfl','01_resident_worklet.js'),'utf8');
const a=src.indexOf('String.raw`')+11,b=src.indexOf('`;',a);
const mod=src.slice(a,b).replace(/export\s*\{[^}]*\};?\s*$/,'');
const SR=44100,Q=128;
let clock=0;Object.defineProperty(globalThis,'currentFrame',{get:()=>clock,configurable:true});globalThis.sampleRate=SR;
class AWP{constructor(){this.port={postMessage:m=>{(this.port.sent||(this.port.sent=[])).push(m)},onmessage:null}}}
let Proc=null;
new Function('AudioWorkletProcessor','registerProcessor',mod)(AWP,(n,c)=>{if(n==='xensonar-raw-resident-v1')Proc=c});
assert.ok(Proc,'resident processor registered');
const n=SR*2,sig=new Float32Array(n),other=new Float32Array(n);
for(let i=0;i<n;i++){const t=i/SR;sig[i]=.4*Math.sin(2*Math.PI*220*t)*(0.6+0.4*Math.sin(2*Math.PI*2*t));other[i]=.3*Math.sin(2*Math.PI*331*t)}
const program={mode:'base',transportAnchorSec:0.5,desiredLoopDurationSec:2.2222222222222223,loopStartSec:0,loopEndSec:1.9999773242630385,stepSec:0.04,windowSec:0.07,rawTargetHz:246.9417,entryRootHz:null,sessionAnchorHz:null,smoothedRootHz:null,
  tuning:{grainWindowScale:0.9107142857142857,grainSpacingScale:1.358695652173913,jitterScale:0.12,sourceDurationScale:0.86,maxGrains:16,microCutSafety:false,microCutSearchRadiusMs:6.878,sourceStartGuardMs:1.954,grainTimeDitherMs:0.5256,grainSourceDitherMs:1.3364}};
const ids={session:'s',asset:'a',token:1,sourceId:7};
function render(chL,chR){
  clock=0;const p=new Proc({processorOptions:ids});
  p.port.onmessage({data:{...ids,type:'load',sampleRate:SR,channels:[Float32Array.from(chL),Float32Array.from(chR)],map:null}});
  p.port.onmessage({data:{...ids,type:'arm',program,firstWindowSec:0.5,sequence:1}});
  const N=Math.ceil(4*SR/Q),outL=new Float32Array(N*Q),outR=new Float32Array(N*Q);
  for(let i=0;i<N;i++){clock=i*Q;const o=[new Float32Array(Q),new Float32Array(Q)];p.process([],[o]);outL.set(o[0],i*Q);outR.set(o[1],i*Q)}
  return [outL,outR];
}
const peak=x=>x.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
const silent=new Float32Array(n);
// [L, 0] -> both sides audible and identical
let [l,r]=render(sig,silent);
assert.ok(peak(l)>.05,'left audible');
assert.ok(peak(r)>.05,'right audible (mirrored from left)');
assert.ok(l.every((v,i)=>v===r[i]),'mirrored channels identical');
// [0, R] -> both sides audible
[l,r]=render(silent,sig);
assert.ok(peak(l)>.05&&peak(r)>.05,'one-sided right recording mirrored to left');
// true stereo stays discrete
[l,r]=render(sig,other);
assert.ok(peak(l)>.05&&peak(r)>.05,'stereo audible');
assert.ok(l.some((v,i)=>Math.abs(v-r[i])>1e-3),'stereo channels stay discrete');
// fully silent stays silent
[l,r]=render(silent,silent);
assert.ok(peak(l)===0&&peak(r)===0,'silence stays silence');
console.log('rfl_resident_dead_channel: ok');
