/* SpectralForge · Passage Implant DSP Engine (Living Stereo Passage × Carrier Skeleton)
   Pure decoupled Hybrid Continuous-Phase Harmonic Synthesis + STFT Stereo Cross-Synthesis.
   Synthesizes sample-accurate, continuous-phase stereo Carrier voices (zero FFT crackle,
   sub-cent microtonal accuracy, smooth glissandi, optional Live Room Grid / Triad / 7th),
   then shapes them through the Living Stereo Passage's real moving spectral formants,
   rhythmic groove, stereo space, and broadband attack transients.
   Zero DOM dependencies — runs identically in Web Workers and node:test. */
function createRichTransferDSP(){
'use strict';

const TWO_PI=Math.PI*2;
const MIN_HZ=20;
const MAX_HZ=20000;
const LOG_RANGE=Math.log(MAX_HZ/MIN_HZ);

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo));

/* ---------- Self-contained Radix-2 FFT ---------- */
function makeFFT(size){
 const n=size;
 const bits=Math.round(Math.log2(n));
 const bitRev=new Uint32Array(n);
 for(let i=0;i<n;i++){
  let x=i,r=0;
  for(let b=0;b<bits;b++){r=(r<<1)|(x&1);x>>=1}
  bitRev[i]=r;
 }
 const cos=new Float64Array(n/2);
 const sin=new Float64Array(n/2);
 for(let i=0;i<n/2;i++){
  const ang=-TWO_PI*i/n;
  cos[i]=Math.cos(ang);
  sin[i]=Math.sin(ang);
 }
 function transform(re,im,inverse){
  for(let i=0;i<n;i++){
   const j=bitRev[i];
   if(i<j){
    let t=re[i];re[i]=re[j];re[j]=t;
    t=im[i];im[i]=im[j];im[j]=t;
   }
  }
  const sign=inverse?-1:1;
  for(let len=2;len<=n;len<<=1){
   const half=len>>1;
   const step=n/len;
   for(let i=0;i<n;i+=len){
    for(let j=0,k=0;j<half;j++,k+=step){
     const wr=cos[k],wi=sin[k]*sign;
     const uRe=re[i+j],uIm=im[i+j];
     const vRe=re[i+j+half]*wr-im[i+j+half]*wi;
     const vIm=re[i+j+half]*wi+im[i+j+half]*wr;
     re[i+j]=uRe+vRe;im[i+j]=uIm+vIm;
     re[i+j+half]=uRe-vRe;im[i+j+half]=uIm-vIm;
    }
   }
  }
  if(inverse){
   const inv=1/n;
   for(let i=0;i<n;i++){re[i]*=inv;im[i]*=inv}
  }
 }
 return {size:n,forward:(re,im)=>transform(re,im,false),inverse:(re,im)=>transform(re,im,true)};
}

function makeHann(n){
 const w=new Float32Array(n);
 for(let i=0;i<n;i++)w[i]=0.5*(1-Math.cos(TWO_PI*i/n));
 return w;
}

/* ---------- Frequency / Grid / Chord Math ---------- */
function rowToHz(row,height){
 const h=Math.max(2,Number(height)||128);
 const norm=1-(clamp(row,0,h-1)+0.5)/h;
 return MIN_HZ*Math.exp(norm*LOG_RANGE);
}

function defaultGridSpec(){
 const allowed=[];
 for(let i=0;i<12;i++)allowed.push(i*100);
 return {period:1200,rootHz:220,allowed};
}

function normalizeGridSpec(gridSpec){
 if(!gridSpec||!Array.isArray(gridSpec.allowed)||!gridSpec.allowed.length){
  return defaultGridSpec();
 }
 const period=clamp(Number(gridSpec.period)||1200,100,3600);
 const rootHz=clamp(Number(gridSpec.rootHz)||220,20,4000);
 const uniq=[...new Set(gridSpec.allowed.map(c=>((Number(c)%period)+period)%period))].sort((a,b)=>a-b);
 return {period,rootHz,allowed:uniq.length?uniq:defaultGridSpec().allowed};
}

function buildGridMapper(gridSpec){
 const g=normalizeGridSpec(gridSpec);
 const steps=g.allowed;
 const nSteps=steps.length;
 const period=g.period;
 const rootHz=g.rootHz;
 const snapPitch=hz=>{
  const totalCents=1200*Math.log2(Math.max(MIN_HZ,hz)/rootHz);
  const octIdx=Math.floor(totalCents/period);
  const rem=((totalCents%period)+period)%period;
  let bestIdx=0,bestDist=Infinity,bestOctShift=0;
  for(let i=0;i<nSteps;i++){
   for(const shift of [-1,0,1]){
    const cand=steps[i]+shift*period;
    const dist=Math.abs(cand-rem);
    if(dist<bestDist){
     bestDist=dist;
     bestIdx=i;
     bestOctShift=shift;
    }
   }
  }
  const baseCents=(octIdx+bestOctShift)*period+steps[bestIdx];
  return {stepIdx:bestIdx,octIdx:octIdx+bestOctShift,hz:rootHz*Math.pow(2,baseCents/1200)};
 };
 const stepAt=(octIdx,stepIdx,deltaSteps)=>{
  const raw=stepIdx+deltaSteps;
  const shift=Math.floor(raw/nSteps);
  const mod=((raw%nSteps)+nSteps)%nSteps;
  const cents=(octIdx+shift)*period+steps[mod];
  return rootHz*Math.pow(2,cents/1200);
 };
 const isChromatic12=nSteps===12&&Math.abs(period-1200)<5;
 const chordStepsFor=mode=>mode==='triad'
  ?(isChromatic12?[[0,1],[4,0.68],[7,0.60]]:[[0,1],[2,0.68],[4,0.60]])
  :mode==='seventh'
   ?(isChromatic12?[[0,1],[4,0.64],[7,0.56],[10,0.46]]:[[0,1],[2,0.64],[4,0.56],[6,0.46]])
   :[[0,1]];
 return {g,snapPitch,stepAt,chordStepsFor};
}

/** Snap frequencies to the active Live Room Grid and optionally expand to Triad / Seventh */
function enrichPeaksWithGrid(peaks,gridSpec,chordMode){
 if(!peaks.length||chordMode==='off')return peaks;
 const {snapPitch,stepAt,chordStepsFor}=buildGridMapper(gridSpec);
 const chordSteps=chordStepsFor(chordMode);
 const out=[];

 for(const pk of peaks){
  const snapped=snapPitch(pk.hz);
  for(const [delta,weight] of chordSteps){
   const f=delta===0?snapped.hz:stepAt(snapped.octIdx,snapped.stepIdx,delta);
   if(f>=MIN_HZ&&f<=MAX_HZ*0.92){
    out.push({hz:f,energy:pk.energy*weight});
   }
  }
 }

 out.sort((a,b)=>a.hz-b.hz);
 const merged=[];
 for(const p of out){
  const prev=merged[merged.length-1];
  if(prev&&Math.abs(p.hz-prev.hz)/Math.max(20,prev.hz)<0.014){
   prev.energy=Math.max(prev.energy,p.energy);
  }else{
   merged.push({hz:p.hz,energy:p.energy});
  }
 }
 merged.sort((a,b)=>b.energy-a.energy);
 return merged.slice(0,16);
}

/** Shared synergy helper: quantize & optionally chord-enrich a Klanggestalt Carrier Support Plan
    (used by Donor Rich Transfer so all generated Triad/7th voices share one synchronized donor onset clock). */
function applyLiveGridToCarrierPlan(plan,gridSpec,chordMode){
 if(!plan||!Array.isArray(plan.bands)||!plan.bands.length||!chordMode||chordMode==='off')return plan;
 const {snapPitch,stepAt,chordStepsFor}=buildGridMapper(gridSpec);
 const chordSteps=chordStepsFor(chordMode);
 const rootRefHz=Math.max(MIN_HZ,Number(plan.rootReferenceHz)||220);
 const maxBands=10;
 const nextBands=[];
 let nextTrackId=0;

 for(let bi=0;bi<plan.bands.length&&nextBands.length<maxBands;bi++){
  const band=plan.bands[bi];
  const srcRatios=band.centerRatioCurve;
  const srcGain=band.gainCurve;
  const srcSigma=band.supportSigmaCurve;
  if(!srcRatios||!srcGain||srcRatios.length!==srcGain.length)continue;
  const len=srcRatios.length;

  for(let ci=0;ci<chordSteps.length&&nextBands.length<maxBands;ci++){
   const [delta,weight]=chordSteps[ci];
   const nextRatios=new Float32Array(len);
   const nextGain=new Float32Array(len);
   const nextSigma=srcSigma?new Float32Array(srcSigma):new Float32Array(len).fill(0.01);
   const chordGainScale=chordSteps.length>1?(ci===0?0.92:weight*0.86):1;

   for(let i=0;i<len;i++){
    const gVal=srcGain[i]||0;
    nextGain[i]=gVal*chordGainScale;
    const rawHz=Math.max(MIN_HZ,(srcRatios[i]||1)*rootRefHz);
    const snapped=snapPitch(rawHz);
    const targetHz=delta===0?snapped.hz:stepAt(snapped.octIdx,snapped.stepIdx,delta);
    nextRatios[i]=clamp(targetHz,MIN_HZ,MAX_HZ*0.92)/rootRefHz;
   }
   nextBands.push(Object.freeze({
    ...band,
    trackId:nextTrackId++,
    gainCurve:nextGain,
    centerRatioCurve:nextRatios,
    supportSigmaCurve:nextSigma
   }));
  }
 }
 if(!nextBands.length)return plan;
 return Object.freeze({...plan,bands:Object.freeze(nextBands)});
}

/** Extract column-wise Carrier peaks from SpectralForge grid {width, height, data}
    Matches SpectralForge's exact power-weighted log-Hz centroid region reading so thin
    strokes, brush blobs, Melodic Loop note blocks, and chords all track accurately. */
function extractCarrierSkeleton(grid,pitchRatio=1,maxVoices=8){
 const width=Math.max(1,Number(grid?.width)||0);
 const height=Math.max(2,Number(grid?.height)||0);
 const data=grid?.data;
 if(!data||!data.length)return {width:1,columns:[{peaks:[],energy:0}],hasSignal:false};
 const ratio=clamp(Number(pitchRatio)||1,0.125,8);
 const columns=new Array(width);
 let maxColEnergy=0;
 let hasSignal=false;
 const thresh=0.015;

 for(let x=0;x<width;x++){
  const peaks=[];
  let colSum=0;
  for(let y=0;y<height;){
   const v0=data[y*width+x]||0;
   if(v0<=thresh){y++;continue}
   // Walk contiguous vertical painted region and locate local maxima inside broad strokes
   const regStart=y;
   let regMax=0,regPower=0,regRowSum=0;
   const localMaxima=[];
   while(y<height){
    const v=data[y*width+x]||0;
    if(v<=thresh)break;
    colSum+=v;
    const w=v*v;
    regPower+=w;
    regRowSum+=w*y;
    if(v>regMax)regMax=v;
    const up=y>0?(data[(y-1)*width+x]||0):0;
    const dn=y<height-1?(data[(y+1)*width+x]||0):0;
    if(v>=up&&v>=dn&&v>thresh*1.5){
     const denom=(up-2*v+dn);
     const delta=Math.abs(denom)>1e-7?clamp(0.5*(up-dn)/denom,-0.5,0.5):0;
     localMaxima.push({row:y+delta,energy:clamp(v,0,1)});
    }
    y++;
   }
   if(localMaxima.length>1){
    for(const lm of localMaxima){
     const hz=rowToHz(lm.row,height)*ratio;
     if(hz>=MIN_HZ&&hz<=MAX_HZ*0.92){peaks.push({hz,energy:lm.energy});hasSignal=true}
    }
   }else{
    const centroidRow=regPower>1e-12?(regRowSum/regPower):regStart;
    const hz=rowToHz(centroidRow,height)*ratio;
    if(hz>=MIN_HZ&&hz<=MAX_HZ*0.92){peaks.push({hz,energy:clamp(regMax,0,1)});hasSignal=true}
   }
  }
  peaks.sort((a,b)=>b.energy-a.energy);
  const chosen=[];
  for(const pk of peaks){
   if(chosen.length>=maxVoices)break;
   if(!chosen.some(c=>Math.abs(c.hz-pk.hz)/Math.max(20,c.hz)<0.032)){
    chosen.push(pk);
   }
  }
  const energy=chosen.length?chosen[0].energy:0;
  if(energy>maxColEnergy)maxColEnergy=energy;
  columns[x]={peaks:chosen,energy,sum:colSum};
 }
 if(maxColEnergy>1e-5){
  for(let x=0;x<width;x++)columns[x].energy=clamp(columns[x].energy/maxColEnergy,0,1);
 }
 return {width,columns,hasSignal};
}

/* ---------- Continuous-Phase Multi-Voice Carrier Excitation Synthesizer ---------- */
/** Renders a silky-smooth, 100% phase-coherent stereo harmonic excitation signal following
    every Carrier note, glissando, chord, and silent gap with sub-cent pitch precision. */
function synthesizeCarrierExcitation(colCache,totalFrames,sampleRate,harmonics,bloom){
 const excL=new Float32Array(totalFrames);
 const excR=new Float32Array(totalFrames);
 const nCols=colCache.length;
 if(!nCols)return {excL,excR};

 const MAX_VOICES=16;
 const MAX_H=clamp(Math.round(harmonics),1,16);
 const harmonicExp=1.48-bloom*1.05; // bloom=0 -> warm fundamental, bloom=1 -> rich upper harmonics
 const nyqSafe=sampleRate*0.43;
 const nyqStart=sampleRate*0.34;
 const controlHop=64; // ~1.45 ms control rate -> silky smooth pitch & amplitude interpolation

 // Precompute partial weights and gentle stereo detune spread
 const hWeight=new Float32Array(MAX_H);
 const hDetuneR=new Float32Array(MAX_H);
 for(let m=0;m<MAX_H;m++){
  const ord=m+1;
  hWeight[m]=1/Math.pow(ord,harmonicExp);
  // Subtle odd/even stereo phase-rate decorrelation (0.14% max) for lush stereo body without beating
  hDetuneR[m]=1+(m===0?0.0005:((m&1)?1:-1)*0.0012*(1+0.15*m));
 }

 const voices=[];
 for(let v=0;v<MAX_VOICES;v++){
  voices.push({
   active:false,
   hz:220,
   targetHz:220,
   amp:0,
   targetAmp:0,
   phaseL:new Float64Array(MAX_H),
   phaseR:new Float64Array(MAX_H)
  });
 }

 const colStepPerSample=nCols/Math.max(1,totalFrames);
 const twoPiOverSr=TWO_PI/sampleRate;


 for(let s0=0;s0<totalFrames;s0+=controlHop){
  const s1=Math.min(totalFrames,s0+controlHop);
  const blockLen=s1-s0;
  const midSample=s0+blockLen*0.5;
  const colIdx=clamp(Math.floor(midSample*colStepPerSample),0,nCols-1);
  const col=colCache[colIdx];
  const peaks=col.peaks;

  // 1. Greedy nearest-frequency voice assignment so glissandi stay phase-continuous
  const matchedVoice=new Uint8Array(MAX_VOICES);
  const matchedPeak=new Uint8Array(peaks.length);

  for(let pi=0;pi<peaks.length;pi++){
   const targetF=peaks[pi].hz;
   let bestV=-1,bestRatioDist=0.22; // ~3.4 semitones max smooth tracking jump per hop
   for(let vi=0;vi<MAX_VOICES;vi++){
    const vc=voices[vi];
    if(!vc.active||matchedVoice[vi])continue;
    const dist=Math.abs(Math.log(Math.max(MIN_HZ,targetF)/Math.max(MIN_HZ,vc.hz)));
    if(dist<bestRatioDist){bestRatioDist=dist;bestV=vi}
   }
   if(bestV>=0){
    const vc=voices[bestV];
    vc.targetHz=targetF;
    vc.targetAmp=peaks[pi].energy;
    matchedVoice[bestV]=1;
    matchedPeak[pi]=1;
   }
  }

  // Release unmatched active voices smoothly
  for(let vi=0;vi<MAX_VOICES;vi++){
   if(voices[vi].active&&!matchedVoice[vi]){
    voices[vi].targetAmp=0;
   }
  }

  // Spawn new voices for unmatched peaks
  for(let pi=0;pi<peaks.length;pi++){
   if(matchedPeak[pi])continue;
   let slot=-1,quietest=Infinity;
   for(let vi=0;vi<MAX_VOICES;vi++){
    if(!voices[vi].active){slot=vi;break}
    if(!matchedVoice[vi]&&voices[vi].amp<quietest){quietest=voices[vi].amp;slot=vi}
   }
   if(slot>=0){
    const vc=voices[slot];
    vc.active=true;
    vc.hz=peaks[pi].hz;
    vc.targetHz=peaks[pi].hz;
    vc.amp=0;
    vc.targetAmp=peaks[pi].energy;
    for(let m=0;m<MAX_H;m++){
     vc.phaseL[m]=0;
     vc.phaseR[m]=m*0.47; // slight initial stereo phase spread
    }
    matchedVoice[slot]=1;
   }
  }

  // Normalize polyphonic voice loudness gently so chords don't overload vs single notes
  let sumTargetAmp=0;
  for(let vi=0;vi<MAX_VOICES;vi++){
   if(voices[vi].active)sumTargetAmp+=voices[vi].targetAmp;
  }
  const polyNorm=sumTargetAmp>1?1/Math.sqrt(sumTargetAmp):1;

  // 2. Render block with per-sample pitch & amplitude interpolation
  const invBlock=1/Math.max(1,blockLen);
  for(let vi=0;vi<MAX_VOICES;vi++){
   const vc=voices[vi];
   if(!vc.active)continue;
   const aStart=vc.amp;
   const aEnd=vc.targetAmp*polyNorm;
   // Smooth release/attack coefficient (~8 ms attack, ~14 ms release)
   const coeff=aEnd>=aStart?(1-Math.exp(-blockLen/(sampleRate*0.008))):(1-Math.exp(-blockLen/(sampleRate*0.014)));
   const nextAmp=aStart+(aEnd-aStart)*coeff;
   const fStart=vc.hz;
   const fEnd=vc.targetHz;
   const fNext=fStart+(fEnd-fStart)*(1-Math.exp(-blockLen/(sampleRate*0.009)));
   const dAmp=(nextAmp-aStart)*invBlock;
   const dHz=(fNext-fStart)*invBlock;

   if(aStart<1e-5&&nextAmp<1e-5&&vc.targetAmp<1e-5){
    vc.active=false;
    vc.amp=0;
    continue;
   }

   const phL=vc.phaseL;
   const phR=vc.phaseR;

   for(let i=0;i<blockLen;i++){
    const idx=s0+i;
    const amp=aStart+dAmp*i;
    const f0=fStart+dHz*i;
    let sumL=0,sumR=0;
    for(let m=0;m<MAX_H;m++){
     const f=f0*(m+1);
     if(f>=nyqSafe)break;
     let w=hWeight[m];
     if(f>nyqStart)w*=(nyqSafe-f)/(nyqSafe-nyqStart);
     const incL=f*twoPiOverSr;
     const incR=incL*hDetuneR[m];
     phL[m]+=incL;
     if(phL[m]>=TWO_PI)phL[m]-=TWO_PI;
     phR[m]+=incR;
     if(phR[m]>=TWO_PI)phR[m]-=TWO_PI;
     sumL+=Math.sin(phL[m])*w;
     sumR+=Math.sin(phR[m])*w;
    }
    excL[idx]+=sumL*amp;
    excR[idx]+=sumR*amp;
   }
   vc.amp=nextAmp;
   vc.hz=fNext;
  }
 }

 return {excL,excR};
}

/* ---------- Passage Time-Mapping (Flow Modes, including Forward-Attack Reply) ---------- */
function buildReplyPassage(srcLeft,srcRight,sampleRate){
 const n=srcLeft.length;
 if(n<Math.max(256,Math.round(sampleRate*0.18)))return {left:srcLeft,right:srcRight,segments:1};
 const hop=Math.max(32,Math.round(sampleRate*0.008));
 const levels=[];
 let peak=0;
 for(let i=0;i<n;i+=hop){
  const stop=Math.min(n,i+hop);
  let e=0;
  for(let j=i;j<stop;j++){
   const mono=0.5*(srcLeft[j]+srcRight[j]);
   const prev=j>0?0.5*(srcLeft[j-1]+srcRight[j-1]):0;
   const diff=mono-prev;
   e+=mono*mono+2.5*diff*diff;
  }
  const lv=Math.sqrt(e/Math.max(1,stop-i));
  levels.push(lv);
  if(lv>peak)peak=lv;
 }
 const minGap=Math.round(sampleRate*0.085);
 const minEdge=Math.round(sampleRate*0.06);
 const cuts=[];
 let baseline=0;
 for(let i=0;i<levels.length;i++){
  const cur=levels[i];
  const at=i*hop;
  if(at>minEdge&&at<n-minEdge&&cur>peak*0.07&&cur>1.55*baseline&&cur>=(levels[i+1]||0)){
   let first=i;
   while(first>0&&first>i-3&&levels[first-1]>0.3*cur)first--;
   const pos=first*hop;
   if(!cuts.length||pos-cuts[cuts.length-1]>=minGap)cuts.push(pos);
  }
  baseline+=(cur-baseline)*(cur>baseline?0.3:0.1);
 }
 if(!cuts.length){
  const parts=Math.max(2,Math.min(4,Math.floor(n/(sampleRate*0.12))));
  for(let k=1;k<parts;k++)cuts.push(Math.round((k/parts)*n));
 }
 const edges=[0,...cuts,n];
 const segments=[];
 for(let i=1;i<edges.length;i++)segments.push([edges[i-1],edges[i]]);
 segments.reverse();
 const outL=new Float32Array(n);
 const outR=srcRight===srcLeft?outL:new Float32Array(n);
 const xfade=Math.min(Math.round(sampleRate*0.006),Math.floor(n/16));
 let write=0;
 for(let s=0;s<segments.length;s++){
  const [a,b]=segments[s];
  const len=b-a;
  for(let j=0;j<len&&write<n;j++,write++){
   let env=1;
   if(xfade>1){
    if(s>0&&j<xfade)env=Math.min(env,j/xfade);
    if(s<segments.length-1&&j>=len-xfade)env=Math.min(env,(len-1-j)/xfade);
   }
   outL[write]=srcLeft[a+j]*env;
   if(outR!==outL)outR[write]=srcRight[a+j]*env;
  }
 }
 return {left:outL,right:outR,segments:segments.length};
}

function readPassageWindow(src,srcLen,sampleRate,outTimeSec,durationSec,flow,winLen,dest){
 const passageDur=srcLen/sampleRate;
 if(srcLen<2||passageDur<=1e-4){
  dest.fill(0);
  return;
 }
 const u=outTimeSec/Math.max(1e-4,durationSec);
 let centerSec=0;
 if(flow==='half'){
  centerSec=(outTimeSec*0.5)%passageDur;
 }else if(flow==='reverse'){
  centerSec=(1-u)*passageDur;
 }else if(flow==='drift'){
  const drift=outTimeSec*0.65+Math.sin(u*TWO_PI)*passageDur*0.12;
  centerSec=((drift%passageDur)+passageDur)%passageDur;
 }else{
  centerSec=u*passageDur;
 }
 const startF=centerSec*sampleRate-winLen*0.5;
 const rev=flow==='reverse';
 for(let i=0;i<winLen;i++){
  const rawIdx=rev?(startF+winLen-1-i):(startF+i);
  if((flow==="sync"||flow==="reverse"||flow==="reply")&&(rawIdx<0||rawIdx>=srcLen)){dest[i]=0;continue}
  const wrapped=((rawIdx%srcLen)+srcLen)%srcLen;
  const idx0=Math.floor(wrapped);
  const idx1=(idx0+1)%srcLen;
  const frac=wrapped-idx0;
  dest[i]=src[idx0]*(1-frac)+src[idx1]*frac;
 }
}

function readLinearWindow(src,totalFrames,frameStart,winLen,tailWrap,dest){
 for(let i=0;i<winLen;i++){
  let idx=frameStart+i;
  if(idx<0||idx>=totalFrames){
   if(!tailWrap){dest[i]=0;continue}
   idx=((idx%totalFrames)+totalFrames)%totalFrames;
  }
  dest[i]=src[idx];
 }
}

/* ---------- Main Hybrid Stereo Cross-Synthesis Renderer ---------- */
async function render(job,{check=()=>{},onProgress=()=>{},cooperative=false}={}){
 const sampleRate=clamp(Math.round(job.sampleRate||44100),8000,192000);
 const durationSec=clamp(Number(job.durationSec)||2,0.15,120);
 const totalFrames=Math.max(256,Math.round(durationSec*sampleRate));

 const rawLeft=job.passageLeft instanceof Float32Array?job.passageLeft:new Float32Array(job.passageLeft||[]);
 const rawRight=job.passageRight instanceof Float32Array&&job.passageRight.length===rawLeft.length?job.passageRight:rawLeft;
 if(rawLeft.length<16)throw new Error('Passage Implant requires an audio passage (select a Sound Material mask or Donor).');

 const p=job.params||{};
 const flow=p.flow||'sync';
 const replyBuilt=flow==='reply'?buildReplyPassage(rawLeft,rawRight,sampleRate):null;
 const pLeft=replyBuilt?replyBuilt.left:rawLeft;
 const pRight=replyBuilt?replyBuilt.right:rawRight;

 const implant=clamp(p.implant??0.82,0,1);
 const rhythm=clamp(p.rhythm??0.48,0,1);
 const transients=clamp(p.transients??0.60,0,1);
 const bloom=clamp(p.bloom??0.58,0,1);
 const focus=clamp(p.focus??0.55,0,1);
 const formantFollow=clamp(p.formantFollow??0.76,0,1);
 const mix=clamp(p.mix??1.0,0,1);
 const harmonics=clamp(Math.round(p.harmonics??8),1,14);
 const gridLock=p.gridLock||'off';
 const tailWrap=p.tailWrap!==0&&p.tailWrap!==false;
 const level=clamp(p.level??1.0,0.1,1.6);

 let skeleton;
 if(Array.isArray(job.melodicColumns)&&job.melodicColumns.length){
  const ratio=clamp(Number(job.pitchRatio)||1,0.125,8);
  let maxE=0,hasSig=false;
  const cols=job.melodicColumns.map(c=>{
   const peaks=(Array.isArray(c)?c:[]).map(pk=>({hz:clamp(Number(pk.hz)*ratio,MIN_HZ,MAX_HZ*0.92),energy:clamp(Number(pk.energy??0.5),0,1)})).filter(pk=>pk.energy>0).sort((a,b)=>b.energy-a.energy).slice(0,8);
   const e=peaks.length?peaks[0].energy:0;
   if(e>maxE)maxE=e;
   if(peaks.length)hasSig=true;
   return {peaks,energy:e,sum:e};
  });
  if(maxE>1e-5)for(let i=0;i<cols.length;i++)cols[i].energy=clamp(cols[i].energy/maxE,0,1);
  skeleton={width:cols.length,columns:cols,hasSignal:hasSig};
 }else{
  skeleton=extractCarrierSkeleton(job.carrierGrid,job.pitchRatio||1,8);
 }
 if(!skeleton.hasSignal)throw new Error('Carrier Workbench is empty — paint or load a Carrier figure to implant into the audio passage.');

 // 1. Enrich Carrier columns with optional Live Room Grid / Triad / 7th
 const colCache=new Array(skeleton.width);
 for(let c=0;c<skeleton.width;c++){
  const col=skeleton.columns[c];
  colCache[c]={
   energy:col.energy,
   peaks:enrichPeaksWithGrid(col.peaks,job.gridSpec,gridLock)
  };
 }

 check();
 onProgress(0.08);

 // 2. Synthesize continuous-phase stereo Carrier excitation (zero FFT phase crackle!)
 const {excL,excR}=synthesizeCarrierExcitation(colCache,totalFrames,sampleRate,harmonics,bloom);

 check();
 onProgress(0.22);

 // 3. Measure passage & excitation reference RMS for stable loudness balance
 let passageSq=0,pCnt=0;
 const pStride=Math.max(1,Math.floor(pLeft.length/8192));
 for(let i=0;i<pLeft.length;i+=pStride){
  passageSq+=0.5*(pLeft[i]**2+pRight[i]**2);
  pCnt++;
 }
 const targetPassageRms=Math.max(0.025,Math.sqrt(passageSq/Math.max(1,pCnt)));

 let excSq=0,eCnt=0;
 const eStride=Math.max(1,Math.floor(totalFrames/8192));
 for(let i=0;i<totalFrames;i+=eStride){
  const v=0.5*(excL[i]+excR[i]);
  excSq+=v*v;
  eCnt++;
 }
 const excRms=Math.max(1e-5,Math.sqrt(excSq/Math.max(1,eCnt)));
 const excNormGain=clamp(targetPassageRms/excRms,0.15,8);

 // 4. Matched STFT Stereo Cross-Synthesis (N=2048, hop=512, Hann² OLA)
 const N=2048;
 const hop=512;
 const halfBins=N/2+1;
 const binHz=sampleRate/N;
 const fft=makeFFT(N);
 const win=makeHann(N);

 const outL=new Float32Array(totalFrames);
 const outR=new Float32Array(totalFrames);
 const dryL=new Float32Array(totalFrames);
 const dryR=new Float32Array(totalFrames);
 const normBuf=new Float32Array(totalFrames);

 const pRe=new Float64Array(N);
 const pIm=new Float64Array(N);
 const cRe=new Float64Array(N);
 const cIm=new Float64Array(N);
 const pFrame=new Float32Array(N);
 const cFrame=new Float32Array(N);
 const pMag=new Float32Array(halfBins);
 const prefixSum=new Float64Array(halfBins+1);
 const prevPMagL=new Float32Array(halfBins);
 const prevPMagR=new Float32Array(halfBins);

 // Circular OLA visits each center exactly once, including non-integer loop lengths.
 const numHops=Math.ceil((totalFrames+(tailWrap?0:N/2))/hop);
 const shortRadius=Math.max(2,Math.round(sampleRate*0.0015));
 const shortPower=new Float64Array(N+1);
 // Map each resolved carrier lobe to its harmonic number. Shared by both channels.
 const order=new Uint8Array(halfBins);
 const ownership=new Float32Array(halfBins);
 const relative=new Float32Array(harmonics+1);
 const width=Math.round(16-13*focus);
 const band=(center,radius)=>{
  const lo=Math.max(1,Math.round(center-radius));
  const hi=Math.min(halfBins,Math.round(center+radius)+1);
  return hi>lo?Math.sqrt(Math.max(0,prefixSum[hi]-prefixSum[lo])):0;
 };

 for(let h=0;h<numHops;h++){
  if((h&15)===0){
   check();
   onProgress(0.22+clamp(h/Math.max(1,numHops)*0.72,0,0.72));
   if(cooperative)await new Promise(r=>setTimeout(r,0));
  }
  const frameStart=(tailWrap?Math.round(h*totalFrames/numHops):h*hop)-N/2;
  const centerSample=clamp(Math.round(frameStart+N*0.5),0,totalFrames-1);
  const centerSec=(frameStart+N*0.5)/sampleRate;
  const col=colCache[Math.floor(centerSample*skeleton.width/totalFrames)];
  order.fill(0);
  ownership.fill(0);
  for(const peak of col.peaks){
   for(let k=1;k<=harmonics;k++){
    const center=k*peak.hz/binHz;
    if(center>=halfBins)break;
    const spread=3+center*0.004;
    for(let b=Math.max(1,Math.ceil(center-spread));b<=Math.min(halfBins-1,center+spread);b++){
     const weight=peak.energy/(k*(1+(center-b)**2));
     if(weight>ownership[b]){order[b]=k;ownership[b]=weight}
    }
   }
  }

  for(let ch=0;ch<2;ch++){
   const srcP=ch===0?pLeft:pRight;
   const srcC=ch===0?excL:excR;
   const out=ch===0?outL:outR;
   const dry=ch===0?dryL:dryR;
   const prevPMag=ch===0?prevPMagL:prevPMagR;

   readPassageWindow(srcP,srcP.length,sampleRate,centerSec,durationSec,flow,N,pFrame);
   readLinearWindow(srcC,totalFrames,frameStart,N,tailWrap,cFrame);

   // Windowed FFT of Living Passage and Continuous-Phase Carrier Excitation

   for(let i=0;i<N;i++){
    const w=win[i];
    const pv=pFrame[i];

    shortPower[i+1]=shortPower[i]+pv*pv;
    pRe[i]=pv*w;
    pIm[i]=0;
    cRe[i]=cFrame[i]*excNormGain*w;
    cIm[i]=0;
   }
   fft.forward(pRe,pIm);
   fft.forward(cRe,cIm);

   // Passage magnitude, broadband onset flux, and prefix sums for O(1) formant envelope
   let totalPMag=0;
   let totalFlux=0;
   prefixSum[0]=0;
   for(let b=0;b<halfBins;b++){
    const m=Math.hypot(pRe[b],pIm[b]);
    pMag[b]=m;
    totalPMag+=m;
    if(b>=3){
     const df=m-prevPMag[b];
     if(df>0)totalFlux+=df;
    }
    prevPMag[b]=m;
    prefixSum[b+1]=prefixSum[b]+m*m;
   }

   // Frame-level broadband transient detector (smooth & artifact-free, zero per-bin crackle!)
   const fluxRatio=totalFlux/Math.max(1e-5,totalPMag);
   const onsetGate=clamp((fluxRatio-0.18)/0.34,0,1);

   // Estimate a harmonic anchor from supported submultiples of the dominant
   // partial. For noise or unpitched events fall back to absolute resonances.
   let dominant=1;
   for(let b=2;b<halfBins-1;b++)if(pMag[b]>pMag[dominant])dominant=b;
   const a=pMag[dominant-1],mid=pMag[dominant],z=pMag[dominant+1];
   const peakBin=dominant+clamp((z-a)/Math.max(1e-10,2*(2*mid-a-z)),-0.5,0.5);
   let root=0,best=0;
   for(let d=1;d<=6;d++){
    const f=peakBin/d;
    if(f*binHz<55||f*binHz>1200||f<3)continue;
    const first=band(f,1.5);
    if(first<mid*0.18)continue;
    let score=first;
    for(let k=2;k<=8;k++)score+=band(k*f,1.5)/Math.sqrt(k);
    if(score>best){best=score;root=f}
   }
   const power=Math.sqrt(prefixSum[halfBins]);
   const confidence=root?clamp((best/Math.max(1e-8,power)-0.25)*2,0,1):0;
   const scale=1/Math.max(power,1e-8);
   for(let k=1;k<=harmonics;k++)relative[k]=band(root*k,Math.min(root*0.42,1.6+k*0.18))*scale;

   // Both clocks shape one excitation. Compress donor dynamics toward the
   // Carrier end while retaining true rests. Flux accents only the tuned body.
   const drive=Math.min(3,power/(N*Math.sqrt(0.375)*targetPassageRms*0.707107));
   const groove=Math.pow(drive,1-0.64*rhythm);
   const attack=1+transients*onsetGate*0.75;
   // Positive short-time energy deviations restore sub-hop attack timing on
   // the tuned signal. No PCM from the attack is passed to the wet bus.
   const invMean=N/Math.max(shortPower[N],1e-12);
   for(let b=1;b<halfBins-1;b++){
    const k=order[b];
    const absolute=band(b,Math.min(48,width*(0.6+b/160)))*scale;
    const track=k?implant*confidence:0;
    const imprint=absolute*(1-track)+(k?relative[k]*track:0);
    const color=Math.pow(imprint,0.65+0.55*focus);
    const gain=groove*attack*((1-formantFollow)+formantFollow*color*3);
    cRe[b]*=gain;
    cIm[b]*=gain;
    cRe[N-b]=cRe[b];
    cIm[N-b]=-cIm[b];
   }
   cRe[0]=0;cIm[0]=0;
   cRe[N/2]=0;cIm[N/2]=0;

   fft.inverse(cRe,cIm);

   // Overlap-add synthesis (Hann² normalization)
   for(let i=0;i<N;i++){
    let idx=frameStart+i;
    if(idx<0||idx>=totalFrames){
     if(!tailWrap)continue;
     idx=((idx%totalFrames)+totalFrames)%totalFrames;
    }
    const w=win[i];
    const begin=Math.max(0,i-shortRadius),end=Math.min(N,i+shortRadius+1);
    const localPower=(shortPower[end]-shortPower[begin])/(end-begin);
    const accent=clamp(Math.sqrt(localPower*invMean)-1,0,3);
    out[idx]+=cRe[i]*w*(1+transients*onsetGate*accent);
    dry[idx]+=pFrame[i]*w*w;
    if(ch===0)normBuf[idx]+=w*w;
   }
  }
 }

 check();

 // 5. Loudness matching, Dry ↔ Implant Mix, seamless loop fade, soft ceiling
 let wetSq=0,drySq=0;
 for(let i=0;i<totalFrames;i++){
  const inv=normBuf[i]>1e-6?1/normBuf[i]:1;
  outL[i]*=inv;outR[i]*=inv;
  dryL[i]*=inv;dryR[i]*=inv;
  wetSq+=0.5*(outL[i]*outL[i]+outR[i]*outR[i]);
  drySq+=0.5*(dryL[i]*dryL[i]+dryR[i]*dryR[i]);
 }
 const wetRms=Math.sqrt(wetSq/totalFrames);
 const dryRms=Math.sqrt(drySq/totalFrames);
 const refRms=Math.max(0.04,Math.min(0.32,dryRms>0.01?dryRms:targetPassageRms));
 const wetGain=wetRms>1e-5?clamp(refRms/wetRms,0.2,6.5):1;

 let peak=0;
 const fadeSamples=Math.min(Math.floor(sampleRate*0.004),Math.floor(totalFrames/8));
 for(let i=0;i<totalFrames;i++){
  let l=(dryL[i]*(1-mix)+outL[i]*wetGain*mix)*level;
  let r=(dryR[i]*(1-mix)+outR[i]*wetGain*mix)*level;
  if(!tailWrap&&fadeSamples>1){
   if(i<fadeSamples){const g=i/fadeSamples;l*=g;r*=g}
   else if(i>=totalFrames-fadeSamples){const g=(totalFrames-1-i)/fadeSamples;l*=g;r*=g}
  }
  if(Math.abs(l)>0.88)l=Math.sign(l)*(0.88+0.064*Math.tanh((Math.abs(l)-0.88)/0.18));
  if(Math.abs(r)>0.88)r=Math.sign(r)*(0.88+0.064*Math.tanh((Math.abs(r)-0.88)/0.18));
  outL[i]=Number.isFinite(l)?l:0;
  outR[i]=Number.isFinite(r)?r:0;
  const ap=Math.max(Math.abs(outL[i]),Math.abs(outR[i]));
  if(ap>peak)peak=ap;
 }

 onProgress(1);
 return {
  left:outL,
  right:outR,
  sampleRate,
  report:{
   durationSec,
   peak,
   carrierCols:skeleton.width,
   gridLock,
   flow,
   harmonics
  }
 };
}

/** Lightweight visual summary curves for the Passage Implant Synth Lab canvas */
function summarizeForDisplay(passageMono,carrierGrid,steps=72){
 const count=Math.max(8,Math.min(256,steps));
 const passageEnv=new Float32Array(count);
 const carrierPitch=new Float32Array(count);
 const carrierEnergy=new Float32Array(count);

 if(passageMono&&passageMono.length>4){
  const n=passageMono.length;
  const win=Math.max(8,Math.floor(n/count));
  let pMax=1e-5;
  for(let i=0;i<count;i++){
   const s0=Math.floor(i/count*n);
   const s1=Math.min(n,s0+win);
   let sq=0;
   for(let k=s0;k<s1;k++)sq+=passageMono[k]*passageMono[k];
   const rms=Math.sqrt(sq/Math.max(1,s1-s0));
   passageEnv[i]=rms;
   if(rms>pMax)pMax=rms;
  }
  for(let i=0;i<count;i++)passageEnv[i]=clamp(passageEnv[i]/pMax,0,1);
 }

 if(carrierGrid&&carrierGrid.width>0&&carrierGrid.height>0&&carrierGrid.data){
  const w=carrierGrid.width,h=carrierGrid.height,d=carrierGrid.data;
  let lastPitch=0.5;
  for(let i=0;i<count;i++){
   const x=clamp(Math.floor(i/(count-1)*(w-1)),0,w-1);
   let sw=0,sy=0,pk=0;
   for(let y=0;y<h;y++){
    const v=d[y*w+x]||0;
    if(v>0.015){sw+=v;sy+=v*y;if(v>pk)pk=v}
   }
   if(sw>0.015){
    const pNorm=clamp(1-(sy/sw)/Math.max(1,h-1),0,1);
    carrierPitch[i]=pNorm;
    carrierEnergy[i]=clamp(pk,0,1);
    lastPitch=pNorm;
   }else{
    carrierPitch[i]=lastPitch;
    carrierEnergy[i]=0;
   }
  }
 }
 return {passageEnv,carrierPitch,carrierEnergy};
}

return Object.freeze({
 version:'rich-transfer-dsp-v3',
 rowToHz,
 normalizeGridSpec,
 enrichPeaksWithGrid,
 applyLiveGridToCarrierPlan,
 buildReplyPassage,
 extractCarrierSkeleton,
 render,
 summarizeForDisplay
});
}

if(typeof globalThis!=='undefined')globalThis.createRichTransferDSP=createRichTransferDSP;
if(typeof module!=='undefined'&&module.exports)module.exports=createRichTransferDSP;
