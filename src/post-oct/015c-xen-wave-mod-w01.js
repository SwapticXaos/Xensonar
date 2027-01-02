// @ts-check
/* XenSonar Wave Editor · Parameter Modulation Engine (MOD-W01)
   Pure decoupled modulation curve generators (Envelope Follower, Spectral Brightness,
   Synced Musical LFO, and SpectralForge Carrier Contour). Zero DOM dependencies.
   Verified by `npm run typecheck:wave` (`tsconfig.wave.json` with `checkJs: true`). */
/**
 * @typedef {import('../ts/wave/wave.d.ts').WaveModParamMeta} WaveModParamMeta
 * @typedef {import('../ts/wave/wave.d.ts').WaveModAutomationPoint} WaveModAutomationPoint
 * @typedef {import('../ts/wave/wave.d.ts').WaveModAutomationLane} WaveModAutomationLane
 * @typedef {import('../ts/wave/wave.d.ts').WaveModAnalyzeOptions} WaveModAnalyzeOptions
 * @typedef {import('../ts/wave/wave.d.ts').WaveModLfoOptions} WaveModLfoOptions
 * @typedef {import('../ts/wave/wave.d.ts').WaveModCarrierGrid} WaveModCarrierGrid
 * @typedef {import('../ts/wave/wave.d.ts').WaveModBuildOptions} WaveModBuildOptions
 * @typedef {import('../ts/wave/wave.d.ts').WaveModApi} WaveModApi
 */
(function(/** @type {any} */ root){
'use strict';

/** @param {number} v @param {number} lo @param {number} hi */
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo));

/** @param {number} value @param {WaveModParamMeta} [meta] */
function paramNorm(value,meta){
 const lo=Number.isFinite(meta?.min)?/** @type {number} */(meta?.min):0;
 const hi=Number.isFinite(meta?.max)?/** @type {number} */(meta?.max):1;
 const v=clamp(value,lo,hi);
 if((meta?.scale==='log'||meta?.log===true)&&lo>0&&hi>lo){
  return Math.log(v/lo)/Math.log(hi/lo);
 }
 return (v-lo)/Math.max(1e-12,hi-lo);
}

/** @param {number} norm @param {WaveModParamMeta} [meta] */
function paramDenorm(norm,meta){
 const lo=Number.isFinite(meta?.min)?/** @type {number} */(meta?.min):0;
 const hi=Number.isFinite(meta?.max)?/** @type {number} */(meta?.max):1;
 const n=clamp(norm,0,1);
 if((meta?.scale==='log'||meta?.log===true)&&lo>0&&hi>lo){
  return lo*Math.pow(hi/lo,n);
 }
 return lo+(hi-lo)*n;
}

/** @param {Float32Array} arr @param {number} q */
function percentile(arr,q){
 if(!arr.length)return 0;
 const copy=Float32Array.from(arr).sort();
 const idx=clamp(Math.floor(q*(copy.length-1)),0,copy.length-1);
 return copy[idx];
}

/** @param {Float32Array} raw */
function normalizePositive(raw){
 const n=raw.length;
 const out=new Float32Array(n);
 if(!n)return out;
 const p98=percentile(raw,0.98);
 const p05=percentile(raw,0.05);
 const span=p98-p05;
 if(span<1e-7){
  const maxV=percentile(raw,1);
  if(maxV<1e-7)return out;
  for(let i=0;i<n;i++)out[i]=clamp(raw[i]/maxV,0,1);
  return out;
 }
 for(let i=0;i<n;i++)out[i]=clamp((raw[i]-p05)/span,0,1);
 return out;
}

/** @param {Float32Array} raw @param {number} stepSec @param {number} attackMs @param {number} releaseMs */
function smoothFollower(raw,stepSec,attackMs,releaseMs){
 const n=raw.length;
 const out=new Float32Array(n);
 if(!n)return out;
 const aAtk=attackMs<=0.5?1:1-Math.exp(-stepSec/Math.max(1e-4,attackMs*0.001));
 const aRel=releaseMs<=0.5?1:1-Math.exp(-stepSec/Math.max(1e-4,releaseMs*0.001));
 let state=raw[0];
 out[0]=state;
 for(let i=1;i<n;i++){
  const x=raw[i];
  const a=x>=state?aAtk:aRel;
  state+=a*(x-state);
  out[i]=state;
 }
 return out;
}

/**
 * Audio-driven RMS envelope follower over [start, end)
 * @param {readonly Float32Array[]} channels
 * @param {number} start
 * @param {number} end
 * @param {number} sampleRate
 * @param {WaveModAnalyzeOptions} [opts]
 */
function analyzeEnvelope(channels,start,end,sampleRate,{steps=96,smoothMs=35}={}){
 const count=Math.max(2,Math.min(512,Math.round(steps||96)));
 const sr=Math.max(8000,Number(sampleRate)||44100);
 const chs=(Array.isArray(channels)?channels:[]).filter(c=>c&&c.length);
 if(!chs.length)return new Float32Array(count);
 const maxLen=chs[0].length;
 const s0=clamp(Math.floor(start||0),0,Math.max(0,maxLen-1));
 const s1=clamp(Math.ceil(end||maxLen),s0+1,maxLen);
 const span=Math.max(1,s1-s0);
 const win=Math.max(64,Math.min(4096,Math.round(span/count*1.5)));
 const half=win>>1;
 const raw=new Float32Array(count);
 for(let i=0;i<count;i++){
  const center=s0+Math.round(i/(count-1)*(span-1));
  const a=Math.max(s0,center-half);
  const b=Math.min(s1,center+half);
  const len=Math.max(1,b-a);
  let sum=0;
  for(let c=0;c<chs.length;c++){
   const data=chs[c];
   for(let k=a;k<b;k++){
    const v=data[k];
    sum+=v*v;
   }
  }
  raw[i]=Math.sqrt(sum/(len*chs.length));
 }
 const stepSec=(span/sr)/Math.max(1,count-1);
 const atk=Math.max(2,Number(smoothMs)*0.32);
 const rel=Math.max(5,Number(smoothMs)*1.15);
 const env=smoothFollower(raw,stepSec,atk,rel);
 return normalizePositive(env);
}

/**
 * Audio-driven spectral brightness (first-difference tilt / centroid proxy) over [start, end)
 * @param {readonly Float32Array[]} channels
 * @param {number} start
 * @param {number} end
 * @param {number} sampleRate
 * @param {WaveModAnalyzeOptions} [opts]
 */
function analyzeBrightness(channels,start,end,sampleRate,{steps=96,smoothMs=45}={}){
 const count=Math.max(2,Math.min(512,Math.round(steps||96)));
 const sr=Math.max(8000,Number(sampleRate)||44100);
 const chs=(Array.isArray(channels)?channels:[]).filter(c=>c&&c.length);
 if(!chs.length)return new Float32Array(count);
 const maxLen=chs[0].length;
 const s0=clamp(Math.floor(start||0),0,Math.max(0,maxLen-1));
 const s1=clamp(Math.ceil(end||maxLen),s0+1,maxLen);
 const span=Math.max(1,s1-s0);
 const win=Math.max(128,Math.min(4096,Math.round(span/count*1.8)));
 const half=win>>1;
 const raw=new Float32Array(count);
 const srNorm=sr/44100;
 let lastValid=0;
 for(let i=0;i<count;i++){
  const center=s0+Math.round(i/(count-1)*(span-1));
  const a=Math.max(s0,center-half);
  const b=Math.min(s1,center+half);
  const len=Math.max(2,b-a);
  let eAll=0,eDiff=0;
  for(let c=0;c<chs.length;c++){
   const data=chs[c];
   let prev=data[a];
   for(let k=a+1;k<b;k++){
    const v=data[k];
    const d=v-prev;
    eAll+=v*v;
    eDiff+=d*d;
    prev=v;
   }
  }
  const rms=Math.sqrt(eAll/(len*chs.length));
  if(rms<1e-5){
   raw[i]=lastValid*0.92;
  }else{
   const diffRms=Math.sqrt(eDiff/(len*chs.length));
   // Equivalent angular frequency proxy normalized to [0..1] via log curve
   const ratio=clamp((diffRms/(rms+1e-9))*srNorm*0.5,0,2);
   const bright=Math.log1p(ratio*6)/Math.log1p(12);
   raw[i]=bright;
   lastValid=bright;
  }
 }
 const stepSec=(span/sr)/Math.max(1,count-1);
 const sm=Math.max(4,Number(smoothMs)||45);
 const smoothed=smoothFollower(raw,stepSec,sm*0.6,sm*1.1);
 return normalizePositive(smoothed);
}

/**
 * Deterministic musical LFO returning bipolar [-1..1]
 * @param {WaveModLfoOptions} [opts]
 */
function generateLfo({steps=96,shape='sine',cycles=2,phaseDeg=0}={}){
 const count=Math.max(2,Math.min(512,Math.round(steps||96)));
 const cyc=clamp(Number(cycles)||2,0.25,32);
 const ph0=((Number(phaseDeg)||0)/360)%1;
 const out=new Float32Array(count);
 for(let i=0;i<count;i++){
  const u=i/Math.max(1,count-1);
  const p=(((u*cyc+ph0)%1)+1)%1;
  let v=0;
  if(shape==='triangle'){
   v=p<0.25?p*4:(p<0.75?2-p*4:p*4-4);
  }else if(shape==='sawDown'){
   v=1-2*p;
  }else if(shape==='sawUp'){
   v=2*p-1;
  }else if(shape==='step'){
   const stepIdx=Math.floor(u*cyc*4+ph0*4);
   // Deterministic musical S&H hash in [-1, 1]
   const h=Math.sin(stepIdx*12.9898+78.233)*43758.5453;
   const frac=h-Math.floor(h);
   v=Math.round(frac*8)/4-1;
  }else{
   v=Math.sin(p*Math.PI*2);
  }
  out[i]=clamp(v,-1,1);
 }
 return out;
}

/**
 * Cross-room bridge: extract Pitch Contour or Energy from SpectralForge Carrier grid
 * @param {WaveModCarrierGrid | null | undefined} spectralData
 * @param {{ steps?: number, read?: 'pitch' | 'energy' }} [opts]
 */
function extractCarrierContour(spectralData,{steps=96,read='pitch'}={}){
 const count=Math.max(2,Math.min(512,Math.round(steps||96)));
 const out=new Float32Array(count);
 if(!spectralData||!(spectralData.width>0)||!(spectralData.height>0)){
  return {signal:out,hasSignal:false};
 }
 const w=spectralData.width,h=spectralData.height;
 /** @type {(x: number, y: number) => number} */
 const getVal=typeof spectralData.get==='function'
  ?(x,y)=>/** @type {(x: number, y: number) => number} */(spectralData.get)(x,y)
  :(spectralData.data?(x,y)=>/** @type {Float32Array} */(spectralData.data)[y*w+x]||0:()=>0);
 const raw=new Float32Array(count);
 let hasSignal=false;
 let lastPitch=0.5;
 for(let i=0;i<count;i++){
  const cx=clamp(Math.floor(i/(count-1)*(w-1)),0,w-1);
  const x0=Math.max(0,cx-1),x1=Math.min(w-1,cx+1);
  let sumW=0,sumY=0,peak=0;
  for(let x=x0;x<=x1;x++){
   for(let y=0;y<h;y++){
    const v=getVal(x,y);
    if(v>0.015){
     sumW+=v;
     sumY+=v*y;
     if(v>peak)peak=v;
    }
   }
  }
  if(sumW>0.02){
   hasSignal=true;
   if(read==='energy'){
    raw[i]=peak;
   }else{
    const centroidY=sumY/sumW;
    // Row 0 = 20 kHz (top), Row h-1 = 20 Hz (bottom) -> invert so 1 = high pitch
    const pitchNorm=clamp(1-centroidY/Math.max(1,h-1),0,1);
    raw[i]=pitchNorm;
    lastPitch=pitchNorm;
   }
  }else{
   raw[i]=read==='energy'?0:lastPitch;
  }
 }
 if(!hasSignal)return {signal:out,hasSignal:false};
 const smoothed=smoothFollower(raw,1/count,18,24);
 return {signal:read==='energy'?normalizePositive(smoothed):smoothed,hasSignal:true};
}

/**
 * @param {readonly WaveModAutomationPoint[] | null} basePoints
 * @param {number} frame
 * @param {number} baseNorm
 * @param {WaveModParamMeta} meta
 * @param {'linear' | 'hold'} interpolation
 */
function evalBasePointsNorm(basePoints,frame,baseNorm,meta,interpolation){
 if(!basePoints||!basePoints.length)return baseNorm;
 if(frame<=basePoints[0].frame)return paramNorm(basePoints[0].value,meta);
 const last=basePoints[basePoints.length-1];
 if(frame>=last.frame)return paramNorm(last.value,meta);
 let lo=0,hi=basePoints.length-1;
 while(lo+1<hi){
  const mid=(lo+hi)>>1;
  if(basePoints[mid].frame<=frame)lo=mid;
  else hi=mid;
 }
 const a=basePoints[lo],b=basePoints[hi];
 if(interpolation==='hold'||b.frame<=a.frame)return paramNorm(a.value,meta);
 const t=clamp((frame-a.frame)/(b.frame-a.frame),0,1);
 return paramNorm(a.value,meta)*(1-t)+paramNorm(b.value,meta)*t;
}

/**
 * Build Wave Editor automation lane points from a modulation signal
 * @param {WaveModBuildOptions} opts
 * @returns {WaveModAutomationLane}
 */
function buildAutomationPoints({
 basePoints=null,
 baseValue=0,
 signal,
 meta={min:0,max:1,default:0},
 range={start:0,end:1000},
 depth=0.5,
 mode='replace',
 bipolar=false,
 invert=false,
 interpolation='linear'
}){
 const sArr=signal&&signal.length>=2?signal:new Float32Array([0,0]);
 const n=sArr.length;
 const start=Math.max(0,Math.round(range?.start||0));
 const end=Math.max(start+2,Math.round(range?.end||start+2));
 const span=end-start-1;
 const lo=Number.isFinite(meta?.min)?/** @type {number} */(meta?.min):0;
 const hi=Number.isFinite(meta?.max)?/** @type {number} */(meta?.max):1;
 const baseNorm=paramNorm(baseValue,meta);
 const d=clamp(Number(depth)||0,-1,1);
 const sortedBase=Array.isArray(basePoints)&&basePoints.length
  ?basePoints.slice().sort((a,b)=>a.frame-b.frame)
  :null;

 /** @type {Map<number, WaveModAutomationPoint>} */
 const byFrame=new Map();
 for(let i=0;i<n;i++){
  const frame=Math.round(start+span*(i/(n-1)));
  const anchorNorm=(mode==='add'&&sortedBase)
   ?evalBasePointsNorm(sortedBase,frame,baseNorm,meta,interpolation)
   :baseNorm;
  let s=Number(sArr[i])||0;
  let /** @type {number} */ nextNorm;
  if(bipolar){
   if(invert)s=-s;
   nextNorm=clamp(anchorNorm+s*d*0.5,0,1);
  }else{
   s=clamp(s,0,1);
   if(invert)s=1-s;
   // Unipolar depth > 0 pushes toward upper ceiling; depth < 0 ducks toward lower floor
   if(d>=0){
    const room=Math.max(0.15,1-anchorNorm);
    nextNorm=clamp(anchorNorm+s*d*room,0,1);
   }else{
    const room=Math.max(0.15,anchorNorm);
    nextNorm=clamp(anchorNorm+s*d*room,0,1);
   }
  }
  const value=clamp(paramDenorm(nextNorm,meta),lo,hi);
  byFrame.set(frame,{frame:/** @type {import('../ts/wave/waveContracts').SampleIndex} */(frame),value});
 }
 return {interpolation:interpolation==='hold'?'hold':'linear',points:[...byFrame.values()]};
}

/** @type {WaveModApi} */
const api=Object.freeze({
 version:'wave-mod-w01',
 paramNorm,
 paramDenorm,
 analyzeEnvelope,
 analyzeBrightness,
 generateLfo,
 extractCarrierContour,
 buildAutomationPoints
});

if(typeof root!=='undefined')root.__XenWaveModW01=api;
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:self);
