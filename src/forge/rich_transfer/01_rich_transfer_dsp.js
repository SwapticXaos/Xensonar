/* SpectralForge · Rich Transfer DSP Engine (Passage Structure × Carrier Skeleton)
   Pure decoupled STFT phase-coherent spectral implantation engine.
   Preserves a living audio passage's phase texture, formants, transients, and phrasing
   while implanting a SpectralForge Carrier Skeleton (optionally locked/enriched via
   the Live Room Harmony Grid as Grid / Triad / Seventh).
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
 const norm=1-clamp(row,0,Math.max(1,height-1))/Math.max(1,height-1);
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
  ?(isChromatic12?[[0,1],[4,0.62],[7,0.54]]:[[0,1],[2,0.62],[4,0.54]])
  :mode==='seventh'
   ?(isChromatic12?[[0,1],[4,0.60],[7,0.52],[10,0.42]]:[[0,1],[2,0.60],[4,0.52],[6,0.42]])
   :[[0,1]];
 return {g,snapPitch,stepAt,chordStepsFor};
}

/** Snap a frequency to the nearest pitch class in the active Live Room Grid and optionally enrich with Triad / Seventh */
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

 // Deduplicate nearby partials within ~1.4% frequency ratio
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

/** Extract column-wise Carrier peaks from SpectralForge grid {width, height, data} */
function extractCarrierSkeleton(grid,pitchRatio=1,maxVoices=8){
 const width=Math.max(1,Number(grid?.width)||0);
 const height=Math.max(2,Number(grid?.height)||0);
 const data=grid?.data;
 if(!data||!data.length)return {width:1,columns:[{peaks:[],energy:0}],hasSignal:false};
 const ratio=clamp(Number(pitchRatio)||1,0.125,8);
 const columns=new Array(width);
 let maxColEnergy=0;
 let hasSignal=false;
 for(let x=0;x<width;x++){
  const peaks=[];
  let colSum=0;
  for(let y=1;y<height-1;y++){
   const v=data[y*width+x]||0;
   if(v>0.02)colSum+=v;
   if(v>0.035){
    const up=data[(y-1)*width+x]||0;
    const dn=data[(y+1)*width+x]||0;
    if(v>=up&&v>=dn){
     // Parabolic sub-bin interpolation
     const denom=(up-2*v+dn);
     const delta=Math.abs(denom)>1e-7?clamp(0.5*(up-dn)/denom,-0.5,0.5):0;
     const hz=rowToHz(y+delta,height)*ratio;
     if(hz>=MIN_HZ&&hz<=MAX_HZ*0.95){
      peaks.push({hz,energy:clamp(v,0,1)});
      hasSignal=true;
     }
    }
   }
  }
  peaks.sort((a,b)=>b.energy-a.energy);
  // Suppress peaks within ~3.5% of a stronger peak in the same column
  const chosen=[];
  for(const pk of peaks){
   if(chosen.length>=maxVoices)break;
   if(!chosen.some(c=>Math.abs(c.hz-pk.hz)/Math.max(20,c.hz)<0.035)){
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
 // Fallback for steady textures without sharp attacks: 4 musical phrase blocks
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
 const u=clamp(outTimeSec/Math.max(1e-4,durationSec),0,1);
 let centerSec=0;
 if(flow==='half'){
  centerSec=(outTimeSec*0.5)%passageDur;
 }else if(flow==='reverse'){
  const wrapped=outTimeSec%passageDur;
  centerSec=Math.max(0,passageDur-wrapped);
 }else if(flow==='drift'){
  const drift=outTimeSec*0.65+Math.sin(u*TWO_PI)*passageDur*0.12;
  centerSec=((drift%passageDur)+passageDur)%passageDur;
 }else{
  // 'sync' and pre-ordered 'reply': play passage cleanly at natural speed, seamlessly wrapping
  centerSec=outTimeSec%passageDur;
 }
 const startF=centerSec*sampleRate-winLen*0.5;
 const rev=flow==='reverse';
 for(let i=0;i<winLen;i++){
  const rawIdx=rev?(startF+winLen-1-i):(startF+i);
  // Seamless circular wrap across passage boundary
  const wrapped=((rawIdx%srcLen)+srcLen)%srcLen;
  const idx0=Math.floor(wrapped);
  const idx1=(idx0+1)%srcLen;
  const frac=wrapped-idx0;
  dest[i]=src[idx0]*(1-frac)+src[idx1]*frac;
 }
}

/* ---------- Main STFT Passage Implant Renderer ---------- */
async function render(job,{check=()=>{},onProgress=()=>{},cooperative=false}={}){
 const sampleRate=clamp(Math.round(job.sampleRate||44100),8000,192000);
 const durationSec=clamp(Number(job.durationSec)||2,0.15,120);
 const totalFrames=Math.max(256,Math.round(durationSec*sampleRate));

 const rawLeft=job.passageLeft instanceof Float32Array?job.passageLeft:new Float32Array(job.passageLeft||[]);
 const rawRight=job.passageRight instanceof Float32Array&&job.passageRight.length===rawLeft.length?job.passageRight:rawLeft;
 if(rawLeft.length<16)throw new Error('Passage Implant requires an audio passage (select a Sound Material mask or Donor).');
 const flow=job.params?.flow||'sync';
 const replyBuilt=flow==='reply'?buildReplyPassage(rawLeft,rawRight,sampleRate):null;
 const pLeft=replyBuilt?replyBuilt.left:rawLeft;
 const pRight=replyBuilt?replyBuilt.right:rawRight;

 const p=job.params||{};
 const implant=clamp(p.implant??0.78,0,1);
 const rhythm=clamp(p.rhythm??0.42,0,1);
 const transients=clamp(p.transients??0.65,0,1);
 const bloom=clamp(p.bloom??0.55,0,1);
 const focus=clamp(p.focus??0.58,0,1);
 const formantFollow=clamp(p.formantFollow??0.72,0,1);
 const mix=clamp(p.mix??1.0,0,1);
 const harmonics=clamp(Math.round(p.harmonics??7),1,14);
 const gridLock=p.gridLock||'off';
 const tailWrap=p.tailWrap!==0&&p.tailWrap!==false;
 const level=clamp(p.level??1.0,0.1,1.6);

 const skeleton=extractCarrierSkeleton(job.carrierGrid,job.pitchRatio||1,8);
 if(!skeleton.hasSignal)throw new Error('Carrier Workbench is empty — paint or load a Carrier figure to implant into the audio passage.');

 const N=2048;
 const hop=512;
 const halfBins=N/2+1;
 const binHz=sampleRate/N;
 const fft=makeFFT(N);
 const win=makeHann(N);

 const outL=new Float32Array(totalFrames);
 const outR=new Float32Array(totalFrames);
 const normBuf=new Float32Array(totalFrames);
 const dryL=new Float32Array(totalFrames);
 const dryR=new Float32Array(totalFrames);

 const re=new Float64Array(N);
 const im=new Float64Array(N);
 const frameBuf=new Float32Array(N);
 const mag=new Float32Array(halfBins);
 const env=new Float32Array(halfBins);
 const prevMagL=new Float32Array(halfBins);
 const prevMagR=new Float32Array(halfBins);
 const mask=new Float32Array(halfBins);
 const phaseAccL=new Float64Array(halfBins);
 const phaseAccR=new Float64Array(halfBins);
 const prefixSum=new Float32Array(halfBins+1);

 const numHops=Math.ceil((totalFrames+N)/hop);
 const envHalfWidth=11; // ~23-bin moving average formant envelope (~495 Hz at 44.1 kHz)
 const airStartBin=Math.min(halfBins-2,Math.max(16,Math.round(5800/binHz)));
 const sigmaScale=1.22-focus*0.78;
 const harmonicExp=1.42-bloom*0.92;
 const hopSec=hop/sampleRate;

 // Pre-compute per-hop enriched Carrier peaks once for both stereo channels
 const colCache=new Array(skeleton.width);
 for(let c=0;c<skeleton.width;c++){
  const col=skeleton.columns[c];
  colCache[c]={
   energy:col.energy,
   peaks:enrichPeaksWithGrid(col.peaks,job.gridSpec,gridLock)
  };
 }

 // Measure input passage RMS for faithful loudness preservation
 let passageSq=0;
 const stride=Math.max(1,Math.floor(pLeft.length/8192));
 let pCnt=0;
 for(let i=0;i<pLeft.length;i+=stride){
  const v=0.5*(pLeft[i]+pRight[i]);
  passageSq+=v*v;
  pCnt++;
 }
 const targetPassageRms=Math.max(0.025,Math.sqrt(passageSq/Math.max(1,pCnt)));

 for(let h=0;h<numHops;h++){
  if((h&15)===0){
   check();
   onProgress(clamp(h/Math.max(1,numHops)*0.94,0,0.94));
   if(cooperative)await new Promise(r=>setTimeout(r,0));
  }
  const frameStart=h*hop-N/2;
  const centerSec=(frameStart+N*0.5)/sampleRate;
  const loopU=((centerSec/durationSec)%1+1)%1;
  const colIdx=clamp(Math.floor(loopU*(skeleton.width-1)),0,skeleton.width-1);
  const col=colCache[colIdx];

  // Build Carrier Harmonic Skeleton Mask M(bin) for this frame
  mask.fill(0);
  const activePeaks=col.peaks;
  for(let pi=0;pi<activePeaks.length;pi++){
   const pk=activePeaks[pi];
   const baseF=pk.hz;
   const pkE=pk.energy;
   for(let m=1;m<=harmonics;m++){
    const f=baseF*m;
    if(f>=sampleRate*0.47)break;
    const centerBin=f/binHz;
    const w=pkE/Math.pow(m,harmonicExp);
    const sigma=Math.max(0.82,sigmaScale*Math.max(1,centerBin*0.013));
    const span=Math.min(28,Math.ceil(sigma*3.2));
    const b0=Math.max(1,Math.floor(centerBin-span));
    const b1=Math.min(halfBins-2,Math.ceil(centerBin+span));
    const inv2s2=0.5/(sigma*sigma);
    for(let b=b0;b<=b1;b++){
     const d=b-centerBin;
     const lobe=w*Math.exp(-d*d*inv2s2);
     if(lobe>mask[b])mask[b]=lobe;
    }
   }
  }

  // Carrier vs Passage rhythm gate
  const carrierEnv=Math.max(0.04,col.energy);
  const rhythmGain=(1-rhythm)+rhythm*(0.10+1.15*carrierEnv);

  // Process Left and Right channels with identical Carrier mask & preserved stereo phase
  for(let ch=0;ch<2;ch++){
   const src=ch===0?pLeft:pRight;
   const out=ch===0?outL:outR;
   const dry=ch===0?dryL:dryR;
   const prevMag=ch===0?prevMagL:prevMagR;
   const phaseAcc=ch===0?phaseAccL:phaseAccR;

   readPassageWindow(src,src.length,sampleRate,centerSec,durationSec,flow,N,frameBuf);

   // Accumulate flow-mapped dry reference + prepare STFT input
   for(let i=0;i<N;i++){
    const ws=frameBuf[i]*win[i];
    re[i]=ws;
    im[i]=0;
   }
   fft.forward(re,im);

   // Magnitude & spectral formant envelope
   let frameMagSum=0;
   prefixSum[0]=0;
   for(let b=0;b<halfBins;b++){
    const m=Math.hypot(re[b],im[b]);
    mag[b]=m;
    frameMagSum+=m;
    prefixSum[b+1]=prefixSum[b]+m;
   }
   const frameMeanMag=frameMagSum/halfBins;
   for(let b=0;b<halfBins;b++){
    const lo=Math.max(0,b-envHalfWidth);
    const hi=Math.min(halfBins,b+envHalfWidth+1);
    env[b]=(prefixSum[hi]-prefixSum[lo])/Math.max(1,hi-lo);
   }

   // Phase-coherent implantation per bin
   for(let b=1;b<halfBins-1;b++){
    const curM=mag[b];
    const mk=mask[b];
    const binFlux=Math.max(0,curM-prevMag[b]);
    prevMag[b]=curM;

    // 1. Sculpt living passage spectrum through the Carrier harmonic mask
    const floorKeep=1-implant*0.92;
    const carrierBoost=1+implant*(mk*2.45-0.85);
    let nextM=curM*Math.max(floorKeep,carrierBoost);

    // 2. Formant-guided harmonic reinforcement so the Carrier stays unmistakable even in sparse/quiet passage spots
    if(mk>0.01&&implant>0.01){
     const bodySupport=formantFollow*env[b]+(1-formantFollow)*frameMeanMag*1.85;
     const inject=mk*bodySupport*implant*1.35;
     nextM+=inject;
    }

    // 3. Preserve crisp passage transients (attacks, consonants, percussion) and high-frequency breath/air
    if(transients>0.005){
     nextM+=binFlux*transients*0.85;
     if(b>=airStartBin){
      nextM+=curM*transients*0.28*(1-mk*0.4);
     }
    }

    nextM*=rhythmGain;

    // Advance phase coherently: keep real passage phase where passage has energy,
    // blend smoothly toward continuous harmonic phase only where passage is near-silent.
    phaseAcc[b]=(phaseAcc[b]+TWO_PI*b*binHz*hopSec)%TWO_PI;
    if(curM>1e-6){
     const scale=nextM/curM;
     re[b]*=scale;
     im[b]*=scale;
     // Gently synchronize phase tracker to real passage phase so transitions stay seamless
     if(curM>frameMeanMag*0.35){
      phaseAcc[b]=Math.atan2(im[b],re[b]);
     }
    }else if(nextM>1e-7){
     const ph=phaseAcc[b]+(ch===1?0.18:0);
     re[b]=Math.cos(ph)*nextM;
     im[b]=Math.sin(ph)*nextM;
    }else{
     re[b]=0;im[b]=0;
    }
    // Mirror conjugate symmetry for real IFFT
    re[N-b]=re[b];
    im[N-b]=-im[b];
   }
   re[0]=0;im[0]=0;
   re[N/2]=0;im[N/2]=0;

   fft.inverse(re,im);

   // Overlap-add synthesis window (Hann² normalization)
   for(let i=0;i<N;i++){
    let idx=frameStart+i;
    if(idx<0||idx>=totalFrames){
     if(!tailWrap)continue;
     idx=((idx%totalFrames)+totalFrames)%totalFrames;
    }
    const w=win[i];
    out[idx]+=re[i]*w;
    dry[idx]+=frameBuf[i]*w*w;
    if(ch===0)normBuf[idx]+=w*w;
   }
  }
 }

 check();

 // Normalize overlap-add gain, match loudness cleanly, blend Dry ↔ Rich Mix, and soft-limit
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
 const refRms=Math.max(0.03,Math.min(0.32,dryRms>0.01?dryRms:targetPassageRms));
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
  // Gentle musical soft ceiling at -0.5 dB (~0.944)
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

/** Lightweight visual summary curves for the Rich Transfer Synth Lab canvas */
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
    if(v>0.02){sw+=v;sy+=v*y;if(v>pk)pk=v}
   }
   if(sw>0.02){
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
 version:'rich-transfer-dsp-v2',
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
