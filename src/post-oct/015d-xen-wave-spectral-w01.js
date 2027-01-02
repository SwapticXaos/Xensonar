
/* WAVE-SPEC-01: Spektralansicht (Spektrogramm) und Farbprofile für den Wave Editor.
   Zeit → x, Frequenz → y (logarithmisch, 30 Hz … Nyquist, pro Spur L/R), Pegel → Farbe des gewählten Profils.
   Eine Hann-gefensterte FFT (4096) pro Pixelspalte; berechnet in Zeitscheiben von ~10 ms, grob → fein
   (erst jede 16. Spalte, dann 8, 4, 2, 1), damit sofort ein Bild steht und die Oberfläche nie hängt.
   Pegel werden als Bytes (0,5 dB) gecacht; Profilwechsel und Gain färben nur um, ohne neue FFT. Liest nur PCM. */
(function(root){'use strict';
if(root.__XenWaveSpectral)return;
/** @param {number} x @param {number} a @param {number} b */ const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const N=4096,LOG2N=12,MIN_HZ=30,RANGE_DB=78,GAMMA=1.2,SLICE_MS=7,STALE_MS=4500;
const isDesktop=()=>!!(root.__XenDesktop?.isDesktop);
const maxEntriesNow=()=>isDesktop()?24:12;
const maxStatesNow=()=>isDesktop()?48:24;
/* SPEC-MEM-01: the per-state cache keeps only level bytes (and, for the newest states, the finished bitmap). A finished entry lets go of
   its PCM (chans/asset): before, 24 cached audio states each pinned a full-length copy of the song (L+R+mono+side) and two RGBA bitmaps,
   several GB on a long file, which crashed the tab. Budget = bytes of levels + bitmaps over all cached states; the newest states keep
   their bitmaps (0 ms Undo/Redo), older ones keep levels only (one LUT pass ≈ 2–5 ms when they come back). */
const stateBudgetBytesNow=()=>(isDesktop()?512:160)*1024*1024;
const keepBitmapStatesNow=()=>isDesktop()?10:3;
/* ---------- colour profiles ---------- */
const SPECTRAL_PROFILES=Object.freeze({
 turquoise:{label:'Turquoise',stops:[[0,'#020617'],[.22,'#03202e'],[.45,'#0e5f74'],[.66,'#14b8c8'],[.84,'#67e8f9'],[1,'#f0fdff']]},
 inferno:{label:'Inferno',stops:[[0,'#000004'],[.18,'#280b54'],[.36,'#65156e'],[.54,'#9f2a63'],[.7,'#d44842'],[.84,'#f57d15'],[.94,'#fac228'],[1,'#fcffa4']]},
 magma:{label:'Magma',stops:[[0,'#000004'],[.2,'#221150'],[.4,'#5f187f'],[.6,'#982d80'],[.76,'#d3436e'],[.9,'#f8765c'],[1,'#fcfdbf']]},
 viridis:{label:'Viridis',stops:[[0,'#050210'],[.12,'#440154'],[.32,'#3b528b'],[.52,'#21918c'],[.74,'#5ec962'],[1,'#fde725']]},
 aurora:{label:'Aurora',stops:[[0,'#020617'],[.28,'#1e1b4b'],[.5,'#6d28d9'],[.7,'#0ea5a4'],[.86,'#6ee7b7'],[1,'#ffffff']]},
 xen:{label:'Violet',stops:[[0,'#030817'],[.3,'#2e1065'],[.55,'#9333ea'],[.78,'#f59e0b'],[.92,'#fde68a'],[1,'#fffbeb']]},
 ice:{label:'Ice',stops:[[0,'#01040b'],[.35,'#0c2a5b'],[.62,'#2563eb'],[.84,'#93c5fd'],[1,'#ffffff']]},
 grey:{label:'Grey',stops:[[0,'#000000'],[1,'#ffffff']]}
});
const WAVE_PROFILES=Object.freeze({
 classic:{label:'Classic',bg:'#030817',L:'#7dd3fc',R:'#c4a7ff',mid:'#33405a'},
 turquoise:{label:'Turquoise',bg:'#021012',L:'#2dd4bf',R:'#67e8f9',mid:'#164e54'},
 amber:{label:'Amber',bg:'#0d0903',L:'#fbbf24',R:'#fb923c',mid:'#45330f'},
 neon:{label:'Neon',bg:'#05030f',L:'#4ade80',R:'#f472b6',mid:'#2b2545'},
 ember:{label:'Ember',bg:'#110405',L:'#fb7185',R:'#fdba74',mid:'#45181d'},
 ice:{label:'Ice',bg:'#020713',L:'#93c5fd',R:'#e0f2fe',mid:'#1e3355'},
 mono:{label:'Mono',bg:'#09090b',L:'#f4f4f5',R:'#a1a1aa',mid:'#3f3f46'}
});
const hex=h=>{const v=parseInt(h.slice(1),16);return [v>>16&255,v>>8&255,v&255]};
const ramps=new Map();
// 256 RGB entries for a profile
function ramp(/** @type {string} */ id){
 const p=SPECTRAL_PROFILES[id]||SPECTRAL_PROFILES.turquoise;let r=ramps.get(p);if(r)return r;
 r=new Uint8Array(256*3);const st=p.stops.map(([t,c])=>[t,hex(c)]);
 for(let i=0;i<256;i++){const t=i/255;let k=1;while(k<st.length-1&&st[k][0]<t)k++;const [t0,a]=st[k-1],[t1,b]=st[k],u=clamp((t-t0)/Math.max(1e-6,t1-t0),0,1);for(let j=0;j<3;j++)r[i*3+j]=Math.round(a[j]+(b[j]-a[j])*u)}
 ramps.set(p,r);return r;
}
function gradientCss(id){const p=SPECTRAL_PROFILES[id]||SPECTRAL_PROFILES.turquoise;return `linear-gradient(90deg,${p.stops.map(([t,c])=>`${c} ${Math.round(t*100)}%`).join(',')})`}
/* ---------- FFT (delegates directly to canonical __XenFFT) ---------- */
const re=new Float64Array(N),im=new Float64Array(N),power=new Float32Array(N/2+1),powerR=new Float32Array(N/2+1);
let _hann=null;
function fftApi(){const f=root.__XenFFT||globalThis.__XenFFT;if(!f||typeof f.fft!=='function')throw new Error('FFT engine (__XenFFT) is not available.');return f}
function hannWin(){return _hann||(_hann=fftApi().hann(N,false))}
function fft(){fftApi().fft(re,im,false)}
const NORM=1/((N/4)*(N/4)),PAIR_NORM=NORM*.25;
// power spectrum (full-scale sine ≈ 0 dB) of the window centred at `centre`
function spectrum(samples,/** @type {number} */ centre){
 const s0=centre-N/2,len=samples.length,w=hannWin();
 for(let i=0;i<N;i++){const j=s0+i;re[i]=j>=0&&j<len?(samples[j]||0)*w[i]:0;im[i]=0}
 fft();
 for(let k=0;k<=N/2;k++)power[k]=(re[k]*re[k]+im[k]*im[k])*NORM;
}
/* Dual-real stereo FFT: packs L into re[] and R into im[], computes ONE N-point FFT, and unpacks bit-identical L/R power spectra (2x speedup). */
function spectrumPair(left,right,/** @type {number} */ centre){
 const s0=centre-N/2,lenL=left.length,lenR=right.length,w=hannWin();
 for(let i=0;i<N;i++){const j=s0+i,wi=w[i];re[i]=j>=0&&j<lenL?(left[j]||0)*wi:0;im[i]=j>=0&&j<lenR?(right[j]||0)*wi:0}
 fft();
 power[0]=re[0]*re[0]*NORM;powerR[0]=im[0]*im[0]*NORM;
 const half=N>>1;
 for(let k=1;k<half;k++){
  const nk=N-k,rk=re[k],ik=im[k],rn=re[nk],in_=im[nk];
  const lr=rk+rn,li=ik-in_,rr=ik+in_,ri=rn-rk;
  power[k]=(lr*lr+li*li)*PAIR_NORM;
  powerR[k]=(rr*rr+ri*ri)*PAIR_NORM;
 }
 power[half]=re[half]*re[half]*NORM;powerR[half]=im[half]*im[half]*NORM;
}
/* ---------- per-view entries (WeakMap per asset + bounded LRU Map per audio stateKey for instant Undo/Redo) ---------- */
const cache=new WeakMap();
const stateCache=new Map();
const assetStateKeys=new WeakMap();
const ownerEntries=new WeakMap();
const queue=new Set();let pumping=false,paused=false,interactivePriority='normal',interactiveCooldownUntil=0,priorityWakeTimer=0;
const now=()=>root.performance?.now?.()??Date.now();
const stateKeyOf=asset=>(typeof asset?.__specStateKey==='string'&&asset.__specStateKey)||assetStateKeys.get(asset)||null;
const chansOfAsset=a=>a?.channelCount>1&&a.leftSamples&&a.rightSamples?[a.leftSamples,a.rightSamples]:[a?.monoSamples||a?.leftSamples].filter(Boolean);
/* an asset may carry only an excerpt of the song: __specOffset = song frame of sample 0, __specFrames = song length (spectral FX brush wets) */
const offsetOf=a=>Math.max(0,Math.round(+a?.__specOffset||0));
const framesOf=(a,chans)=>Number.isFinite(+a?.__specFrames)&&+a.__specFrames>0?Math.round(+a.__specFrames):(chans?.[0]?.length||0);
const nchOf=e=>e.nch||e.chans?.length||0;
const entryBytes=e=>(e.levels?.length||0)+(e.img?e.width*e.height*4:0)+(e.imgData?e.width*e.height*4:0);
function dropBitmap(e){e.img=null;e.imgCtx=null;e.imgData=null;e.imgPx=null;e.renderKey='';e.lutKey='';e.lut=null;e.dirtyMin=0;e.dirtyMax=e.width-1}
/* a finished entry no longer needs the PCM it was computed from */
function releasePcm(e){if(e&&e.complete){e.nch=nchOf(e);e.chans=null;e.asset=null}}
function registerOwner(e,fn){
 if(!e||!fn)return;
 e.owners.add(fn);
 let refs=ownerEntries.get(fn);
 if(!refs){refs=new Set();ownerEntries.set(fn,refs)}
 refs.add(typeof WeakRef==='function'?new WeakRef(e):e);
}
function evictState(key){
 const oldMap=stateCache.get(key);
 if(oldMap)for(const oldEntry of oldMap.values())cancelEntry(oldEntry);
 stateCache.delete(key);
}
let trimPending=false,/** @type {string | null} */ newestKey=null;
/* newest states last: older ones lose their bitmaps, then (over budget) whole states go, oldest first; the newest state always stays */
function trimStates(){
 trimPending=false;
 const keys=[...stateCache.keys()],n=keys.length,keepBm=keepBitmapStatesNow(),budget=stateBudgetBytesNow();let total=0;
 for(let i=0;i<n;i++){
  const m=stateCache.get(keys[i]);
  for(const e of m.values()){
   if(i<n-keepBm&&e.img&&!queue.has(e))dropBitmap(e);
   else if(e.complete&&e.imgData&&e.renderKey)e.imgData=e.imgPx=null;
   total+=entryBytes(e);
  }
 }
 for(let i=0;i<n-1&&total>budget;i++){
  const m=stateCache.get(keys[i]);let bytes=0;for(const e of m.values())bytes+=entryBytes(e);
  evictState(keys[i]);total-=bytes;
 }
}
function scheduleTrim(){if(trimPending)return;trimPending=true;(root.queueMicrotask||(f=>Promise.resolve().then(f)))(trimStates)}
function touchStateMap(/** @type {string} */ sk,map){
 if(stateCache.has(sk)){if(newestKey!==sk){stateCache.delete(sk);stateCache.set(sk,map);newestKey=sk;scheduleTrim()}return map}
 const maxSt=maxStatesNow();
 while(stateCache.size>=maxSt)evictState(stateCache.keys().next().value);
 stateCache.set(sk,map);newestKey=sk;scheduleTrim();return map;
}
function mapFor(asset,create=false){
 if(!asset)return null;
 const sk=stateKeyOf(asset);
 if(sk){
  const m=stateCache.get(sk);
  if(m)return touchStateMap(sk,m);
  if(!create)return cache.get(asset)||null;
  return touchStateMap(sk,cache.get(asset)||new Map());
 }
 let m=cache.get(asset);
 if(!m&&create){m=new Map();cache.set(asset,m)}
 return m||null;
}
/** Associate an asset (e.g. initial imported audio before first edit) with a stable audioStateId so Undo back to it hits cache in 0 ms */
function linkState(asset,stateKey){
 if(!asset||typeof stateKey!=='string'||!stateKey)return;
 assetStateKeys.set(asset,stateKey);
 const existing=cache.get(asset);
 if(existing&&!stateCache.has(stateKey)){
  const chs=chansOfAsset(asset),frames=chs[0]?.length||0,sr=asset.sampleRate||48000;
  let ok=true;
  for(const pe of existing.values()){if(frames&&(pe.frames||pe.chans?.[0]?.length||0)!==frames||pe.sr!==sr||(chs.length&&nchOf(pe)!==chs.length)){ok=false;break}}
  if(ok)touchStateMap(stateKey,existing);
 }
}
/** Transfer already-computed spectrogram entries from an identical-PCM preview asset into a newly materialized committed asset (0 ms Apply Spectral) */
function adoptState(fromAsset,toAsset){
 if(!fromAsset||!toAsset||fromAsset===toAsset)return false;
 const srcMap=mapFor(fromAsset,false);if(!srcMap||!srcMap.size)return false;
 const nextChans=chansOfAsset(toAsset),sr=toAsset.sampleRate||48000,nextFrames=nextChans[0]?.length||0;
 if(!nextChans.length||!nextFrames)return false;
 const prevChans=chansOfAsset(fromAsset);
 if(prevChans.length&&(prevChans.length!==nextChans.length||(prevChans[0]?.length||0)!==nextFrames))return false;
 const dstMap=mapFor(toAsset,true);if(!dstMap)return false;
 let copied=0;
 for(const [key,pe] of srcMap){
  if(dstMap.has(key))continue;
  const peFrames=pe.frames||pe.chans?.[0]?.length||0;
  if(nchOf(pe)!==nextChans.length||pe.sr!==sr||peFrames!==nextFrames)continue;
  /** @type {Record<string, any>} */
  const clone={
   key:pe.key,asset:toAsset,chans:nextChans,nch:nextChans.length,off:0,frames:nextFrames,sr:pe.sr,
   width:pe.width,height:pe.height,laneH:pe.laneH,levels:pe.levels.slice(),exact:pe.exact.slice(),
   stride:pe.stride,next:pe.next,done:pe.done,complete:!!pe.complete,map:pe.map,start:pe.start,span:pe.span,
   version:pe.version||0,lutFloor:pe.lutFloor,renderKey:pe.complete?pe.renderKey:'',
   img:null,imgCtx:null,imgData:null,imgPx:null,lutKey:'',lut:null,dirtyMin:0,dirtyMax:pe.width-1,
   owners:new Set(),seen:now(),lastWorked:0,
   nativeFailed:false,nativeCancelled:false,nativeGen:0
  };
  /* Reuse the finished rendered bitmap canvas directly when complete so frame 0 drawImage is 0 ms */
  if(pe.complete&&pe.img&&typeof document!=='undefined'){
   const cv=document.createElement('canvas');cv.width=pe.img.width;cv.height=pe.img.height;
   const ctx=cv.getContext('2d');ctx?.drawImage(pe.img,0,0);clone.img=cv;clone.imgCtx=ctx||null;
  }else{clone.img=null;clone.renderKey=''}
  releasePcm(clone);
  dstMap.set(key,clone);copied++;
 }
 return copied>0;
}
/** Seed a newly edited asset from the previous audio state's spectrogram: untouched columns stay razor-sharp & exact, only columns overlapping [dirtyStart, dirtyEnd) recompute */
function seedFrom(prevAsset,nextAsset,dirtyStartFrame,dirtyEndFrame){
 if(!prevAsset||!nextAsset||prevAsset===nextAsset)return 0;
 const srcMap=mapFor(prevAsset,false);if(!srcMap||!srcMap.size)return 0;
 const prevChans=chansOfAsset(prevAsset),nextChans=chansOfAsset(nextAsset),sr=nextAsset.sampleRate||48000;
 const nextFrames=nextChans[0]?.length||0;
 if(!nextChans.length||!nextFrames)return 0;
 if(prevChans.length&&(prevChans.length!==nextChans.length||(prevChans[0]?.length||0)!==nextFrames||(prevAsset.sampleRate||48000)!==sr))return 0;
 const dstMap=mapFor(nextAsset,true);if(!dstMap)return 0;
 const d0=Math.min(dirtyStartFrame,dirtyEndFrame)-N/2,d1=Math.max(dirtyStartFrame,dirtyEndFrame)+N/2;
 let seeded=0;
 for(const [key,pe] of srcMap){
  if(dstMap.has(key))continue;
  const peFrames=pe.frames||pe.chans?.[0]?.length||0;
  if(nchOf(pe)!==nextChans.length||pe.sr!==sr||peFrames!==nextFrames)continue;
  const width=pe.width,levels=pe.levels.slice(),exact=pe.exact.slice();
  let done=0;
  for(let x=0;x<width;x++){
   const centre=Math.round(pe.start+(x+.5)/width*pe.span);
   if(centre>d0&&centre<d1)exact[x]=0;
   else if(exact[x])done++;
  }
  const dirtyCols=width-done,complete=dirtyCols===0;
  const stride=complete?1:dirtyCols<=120?1:dirtyCols<=400?4:8;
  const ne={key,asset:nextAsset,chans:nextChans,nch:nextChans.length,off:0,frames:nextFrames,sr,width,height:pe.height,laneH:pe.laneH,levels,exact,stride,next:0,done,complete,
   map:pe.map,start:pe.start,span:pe.span,version:1,renderKey:'',img:null,imgCtx:null,imgData:null,imgPx:null,lutKey:'',lut:null,dirtyMin:0,dirtyMax:width-1,owners:new Set(),seen:now(),lastWorked:0};
  releasePcm(ne);dstMap.set(key,ne);
  seeded++;
 }
 return seeded;
}
function hasState(asset){const m=mapFor(asset,false);return !!(m&&m.size)}
/** the caller is about to OVERWRITE these PCM arrays (pooled preview buffers): unfinished entries computed from them are dropped (their
    half-done levels would mix two audio states), finished ones simply let go of the reference */
function retire(chans){
 const list=(chans||[]).filter(Boolean);if(!list.length)return 0;
 const uses=e=>!!e&&!!e.chans&&e.chans.some(c=>list.includes(c));
 const retired=new Set();
 const dropUnfinished=(e,m,k)=>{
  if(m&&k!==undefined)m.delete(k);
  else if(e?.asset){const cm=cache.get(e.asset);if(cm&&cm.get(e.key)===e)cm.delete(e.key)}
  cancelEntry(e);
  releasePcm(e);
  retired.add(e);
 };
 for(const [,m] of stateCache)for(const [k,e] of m){if(!uses(e))continue;if(e.complete)releasePcm(e);else dropUnfinished(e,m,k)}
 for(const e of [...queue])if(uses(e)){if(e.complete){releasePcm(e);queue.delete(e)}else dropUnfinished(e)}
 for(const req of [...nativeActive])if(!req.aborted&&uses(req.entry)){if(req.entry.complete)releasePcm(req.entry);else dropUnfinished(req.entry)}
 return retired.size;
}
/** diagnostics: what the cache holds right now */
function stats(){let entries=0,bytes=0,pcmPinned=0;for(const m of stateCache.values())for(const e of m.values()){entries++;bytes+=entryBytes(e);if(e.chans)pcmPinned++}return {states:stateCache.size,entries,bytes,pcmPinned,queued:queue.size,nativeActive:nativeActive.size,nativeInFlight:nativeActive.size,nativeRunning:nativeServerRunning}}
// row → bin mapping for one lane (top row = highest frequency)
/* vlo … vhi = the visible part of the log axis (vertical zoom; 0 … 1 = 30 Hz … maxHz) */
function rowMap(/** @type {number} */ laneH,sampleRate,vlo=0,vhi=1){
 const maxHz=Math.min(20000,sampleRate/2*.98),binHz=sampleRate/N,ratio=maxHz/MIN_HZ;
 const lo=new Int32Array(laneH),hi=new Int32Array(laneH),frac=new Float32Array(laneH),mode=new Uint8Array(laneH);
 /** @param {number} y */ const f=(y)=>MIN_HZ*Math.pow(ratio,vlo+(vhi-vlo)*(1-y/laneH));
 for(let y=0;y<laneH;y++){
  const fTop=f(y),fBot=f(y+1),fMid=f(y+.5),b0=Math.floor(fBot/binHz),b1=Math.ceil(fTop/binHz);
  if(b1-b0>2){mode[y]=1;lo[y]=clamp(b0,0,N/2);hi[y]=clamp(b1,0,N/2)}
  else{const b=fMid/binHz;lo[y]=clamp(Math.floor(b),0,N/2-1);hi[y]=lo[y]+1;frac[y]=b-Math.floor(b)}
 }
 return {lo,hi,frac,mode,maxHz,ratio,vlo,vhi};
}
const viewOf=fv=>{const lo=clamp(+fv?.lo||0,0,1),hi=clamp(fv?.hi==null?1:+fv.hi,0,1);return hi-lo>=.01?{lo,hi}:{lo:0,hi:1}};
const sampleRange=(range,sr)=>{const r=sr||48000;return {start:Math.max(0,Math.round(Number(range.startSec||0)*r)),span:Math.max(1,Math.round(Number(range.durationSec||0)*r))}};
const keyOf=(range,/** @type {number} */ width,/** @type {number} */ height,count,fv,sr)=>{const r=sampleRange(range,sr);return [r.start,r.span,width,height,count,fv.lo,fv.hi].join(':')};
const isOverviewEntry=e=>e.start<=1&&e.frames>0&&e.span>=e.frames-2;
/** Reuse already-computed spectrogram columns from overlapping cached views in `map`:
    - Same scale & frequency view (pan / arrow-key / viewport slide): copy exact overlapping columns (`exact[x]=1`) so only the newly revealed edge strip computes at stride 1 in a single frame.
    - Different time or frequency scale (zoom): copy nearest resampled columns as an instant non-blocky preview (`exact[x]=0`) while refining cleanly in place. */
function reuseFromMap(map,e){
 if(!map||!map.size)return;
 const eEnd=e.start+e.span,eStep=e.span/e.width;
 const donors=[],allDonors=[],sameFv=[],sameScale=[];
 for(const pe of map.values()){
  if(pe===e||!pe.done||pe.sr!==e.sr||nchOf(pe)!==e.nch||(pe.off||0)!==(e.off||0))continue;
  if((pe.frames||pe.chans?.[0]?.length||0)!==e.frames)continue;
  if(pe.start>=eEnd||pe.start+pe.span<=e.start)continue;
  allDonors.push(pe);
  if(pe.height!==e.height||pe.laneH!==e.laneH)continue;
  donors.push(pe);
  if(Math.abs(pe.map.vlo-e.map.vlo)<1e-5&&Math.abs(pe.map.vhi-e.map.vhi)<1e-5){
   sameFv.push(pe);
   if(pe.map.vlo===e.map.vlo&&pe.map.vhi===e.map.vhi&&Math.abs(pe.span/pe.width-eStep)/Math.max(1e-9,eStep)<.02)sameScale.push(pe);
  }
 }
 if(!allDonors.length)return;
 const w=e.width,h=e.height,dstLv=e.levels,dstEx=e.exact;
 let hasPreview=false,bestFloor=null,bestFloorWeight=0;
 if(sameScale.length){
  sameScale.sort((a,b)=>(b.done-a.done)||((b.seen||0)-(a.seen||0)));
  const previewFilled=new Uint8Array(w);
  for(const pe of sameScale){
   const pw=pe.width,pLv=pe.levels,pEx=pe.exact,pStep=pe.span/pw;
   const x0=clamp(Math.floor((pe.start-e.start)/eStep)-1,0,w-1);
   const x1=clamp(Math.ceil((pe.start+pe.span-e.start)/eStep)+1,0,w-1);
   let copiedExact=0;
   for(let x=x0;x<=x1;x++){
    if(dstEx[x])continue;
    const centre=e.start+(x+.5)*eStep,sx=Math.round((centre-pe.start)/pStep-.5);
    if(sx<0||sx>=pw)continue;
    if(pEx[sx]){
     // Exactness depends on the FFT input window. Keep fractional pan as preview only.
     if(columnCentre(pe,sx)===columnCentre(e,x)){
      for(let y=0;y<h;y++)dstLv[y*w+x]=pLv[y*pw+sx];
      dstEx[x]=1;e.done++;copiedExact++;
      continue;
     }
    }
    if(!previewFilled[x]){
     for(let y=0;y<h;y++)dstLv[y*w+x]=pLv[y*pw+sx];
     previewFilled[x]=1;hasPreview=true;
    }
   }
   if(copiedExact>bestFloorWeight&&Number.isFinite(pe.lutFloor)){bestFloorWeight=copiedExact;bestFloor=pe.lutFloor}
  }
 }
 if(e.done===0&&sameFv.length){
  let best=null,bestScore=-1;
  for(const pe of sameFv){
   const ov=Math.min(eEnd,pe.start+pe.span)-Math.max(e.start,pe.start);
   const score=(ov/e.span)*(pe.done/pe.width)/(1+Math.abs(Math.log((pe.span/pe.width)/Math.max(1e-9,eStep))));
   if(score>bestScore){bestScore=score;best=pe}
  }
  if(best){
   const pw=best.width,pLv=best.levels;
   for(let x=0;x<w;x++){
    const centre=e.start+(x+.5)*eStep,sx=Math.floor((centre-best.start)/best.span*pw);
    if(sx<0||sx>=pw)continue;
    for(let y=0;y<h;y++)dstLv[y*w+x]=pLv[y*pw+sx];
    hasPreview=true;
   }
   if(bestFloor==null&&Number.isFinite(best.lutFloor))bestFloor=best.lutFloor;
  }
 }
 if(e.done===0&&!hasPreview){
  let best=null,bestScore=-1;
  const eSpanV=e.map.vhi-e.map.vlo;
  for(const pe of allDonors){
   const ovV=Math.min(e.map.vhi,pe.map.vhi)-Math.max(e.map.vlo,pe.map.vlo);
   if(ovV<=0)continue;
   const ovT=Math.min(eEnd,pe.start+pe.span)-Math.max(e.start,pe.start);
   const scaleBonus=1/(1+Math.abs(Math.log((pe.span/pe.width)/Math.max(1e-9,eStep))));
   const heightBonus=pe.laneH>=e.laneH?1.08:Math.max(.5,pe.laneH/Math.max(1,e.laneH));
   const score=(ovT/e.span)*(ovV/Math.max(1e-6,eSpanV))*(pe.done/pe.width)*scaleBonus*heightBonus;
   if(score>bestScore){bestScore=score;best=pe}
  }
  if(best){
   const pw=best.width,pLv=best.levels,lh=e.laneH,blh=best.laneH,nch=e.nch,bSpanV=Math.max(1e-6,best.map.vhi-best.map.vlo);
   const rowSrc=new Int32Array(lh);
   for(let y=0;y<lh;y++){
    const u=e.map.vlo+eSpanV*(1-(y+.5)/lh),sy=Math.floor((1-(u-best.map.vlo)/bSpanV)*blh);
    rowSrc[y]=(sy>=0&&sy<blh)?sy:-1;
   }
   for(let x=0;x<w;x++){
    const centre=e.start+(x+.5)*eStep,sx=Math.floor((centre-best.start)/best.span*pw);
    if(sx<0||sx>=pw)continue;
    for(let c=0;c<nch;c++){
     const dstBase=c*lh,srcBase=c*blh;
     for(let y=0;y<lh;y++){const sy=rowSrc[y];if(sy>=0)dstLv[(dstBase+y)*w+x]=pLv[(srcBase+sy)*pw+sx]}
    }
    hasPreview=true;
   }
   if(bestFloor==null&&Number.isFinite(best.lutFloor))bestFloor=best.lutFloor;
  }
 }
 if(Number.isFinite(bestFloor))e.lutFloor=bestFloor;
 const missing=w-e.done;
 if(missing===0){e.complete=true;e.stride=1;e.version=1;releasePcm(e)}
 else{
  e.stride=missing<=120?1:missing<=400?4:(e.done>0||hasPreview)?8:16;
  if(e.done>0||hasPreview)e.version=1;
 }
}
function evictOneFromMap(map){
 let victim=null,victimRank=-1;
 for(const old of map.values()){
  const ov=isOverviewEntry(old);
  const rank=(!ov&&!old.complete)?3:(!ov?2:(!old.complete?1:0));
  if(rank>victimRank||(rank===victimRank&&(!victim||(old.seen||0)<(victim.seen||0)))){victim=old;victimRank=rank}
 }
 if(victim){map.delete(victim.key);cancelEntry(victim)}
}
// Each native request can use eight workers and copy many MiB of PCM. Allow
// overview + detail to run together. Keep the rest in the existing view queue
// (no payload allocation yet), so stale/evicted views can drop out cheaply.
// Track per-request handles with AbortController + generation guards so late
// responses or aborts never leak slots or trigger unwanted JS fallback restarts.
const nativeActive=new Set(),nativeInFlightByEntry=new WeakMap(),MAX_NATIVE_REQUESTS=2;
let nextNativeGen=1,nativeServerRunning=0;
const nativeSpecSession='spec-'+Math.random().toString(36).slice(2)+'-'+Date.now().toString(36);
function currentNativeSession(){return (root.__xenNativeAudioTransport&&root.__xenNativeAudioTransport.session)||root.__XenDesktop?.session||nativeSpecSession}
function notifyServerCancel(req){
 if(!req||!req.jobId||req.cancelSent||typeof root.fetch!=='function')return;
 req.cancelSent=true;
 const tok=(root.__xenDesktopToken||root.__XenDesktop?.token)||'';
 const hdrs={'Content-Type':'application/octet-stream','X-Xen-Session':req.session,'X-Xen-Job-Id':req.jobId};
 if(tok)hdrs['X-Xen-Token']=tok;
 const qs='?s='+encodeURIComponent(req.session)+'&job='+encodeURIComponent(req.jobId);
 try{Promise.resolve(root.fetch('/__xen_dsp_cancel'+qs,{method:'POST',headers:hdrs,body:''})).catch(()=>{})}catch{}
}
function cancelEntry(e){
 if(!e)return;
 e.nativeCancelled=true;
 e.nativeGen=(e.nativeGen||0)+1;
 queue.delete(e);
 const req=nativeInFlightByEntry.get(e);
 if(req&&!req.aborted){
  req.aborted=true;
  notifyServerCancel(req);
  try{req.controller?.abort()}catch{}
 }
}
function estimateNativePayloadBytes(e){
 const chans=e.chans,nch=Math.min(2,chans?.length||0);
 if(!nch||!chans[0]?.length)return 0;
 const w=e.width,half=N>>1,off=e.off||0,chanLen=chans[0].length;
 const c0=Math.round(e.start+.5/w*e.span)-off;
 const c1=Math.round(e.start+(w-.5)/w*e.span)-off;
 const sliceLo=clamp(c0-half,0,chanLen),sliceHi=clamp(c1+half,sliceLo,chanLen);
 const pcmLen=Math.min(sliceHi-sliceLo,w*N);
 return 64+nch*pcmLen*4;
}
function buildNativeSpecPayload(e){
 const chans=e.chans,nch=Math.min(2,chans?.length||0);
 if(!nch||!chans[0]?.length)return null;
 const w=e.width,h=e.height,laneH=e.laneH,half=N>>1,off=e.off||0,chanLen=chans[0].length;
 const c0=Math.round(e.start+.5/w*e.span)-off;
 const c1=Math.round(e.start+(w-.5)/w*e.span)-off;
 const sliceLo=clamp(c0-half,0,chanLen);
 const sliceHi=clamp(c1+half,sliceLo,chanLen);
 const sliceLen=sliceHi-sliceLo;
 const packedLen=w*N;
 const usePacked=sliceLen>packedLen;
 const pcmLen=usePacked?packedLen:sliceLen;
 const flags=usePacked?1:0;
 const headerBytes=64;
 const buf=new ArrayBuffer(headerBytes+nch*pcmLen*4);
 const u8=new Uint8Array(buf);
 u8[0]=0x58;u8[1]=0x53;u8[2]=0x50;u8[3]=0x43;// "XSPC"
 const dv=new DataView(buf);
 dv.setUint32(4,1,true);
 dv.setUint32(8,flags,true);
 dv.setUint32(12,nch,true);
 dv.setUint32(16,N,true);
 dv.setFloat64(20,e.sr||48000,true);
 dv.setInt32(28,usePacked?0:(sliceLo+off),true);
 dv.setInt32(32,pcmLen,true);
 dv.setInt32(36,e.start|0,true);
 dv.setInt32(40,e.span|0,true);
 dv.setUint32(44,w>>>0,true);
 dv.setUint32(48,h>>>0,true);
 dv.setUint32(52,laneH>>>0,true);
 dv.setFloat32(56,e.map.vlo,true);
 dv.setFloat32(60,e.map.vhi,true);
 const f32=new Float32Array(buf,headerBytes);
 if(usePacked){
  for(let c=0;c<nch;c++){
   const src=chans[c],sLen=src.length,cBase=c*pcmLen;
   for(let x=0;x<w;x++){
    const centre=columnCentre(e,x);
    const s0=centre-half,dstBase=cBase+x*N;
    const iStart=Math.max(0,-s0),iEnd=Math.min(N,sLen-s0);
    if(iEnd>iStart)f32.set(src.subarray(s0+iStart,s0+iEnd),dstBase+iStart);
   }
  }
 }else if(pcmLen>0){
  for(let c=0;c<nch;c++){
   const src=chans[c],avail=Math.min(pcmLen,Math.max(0,src.length-sliceLo));
   if(avail>0)f32.set(src.subarray(sliceLo,sliceLo+avail),c*pcmLen);
  }
 }
 return buf;
}
function wantsNative(e){
 if(!isDesktop()||typeof root.fetch!=='function'||e.nativeFailed||e.nativeCancelled||!e.chans||e.chans.length>2)return false;
 const missing=e.width-e.done;
 if(missing<48)return false;
 if(e.done===0)return true;
 // P08b: When most columns are already exact (e.g. small pan/edit strip), compare bounded JS
 // continuation against full-width native IPC + PCM copy + queue depth and only use native when beneficial.
 const nch=e.chans.length,missingRatio=missing/Math.max(1,e.width);
 if(missingRatio<0.20&&missing<160)return false;
 const payloadBytes=estimateNativePayloadBytes(e);
 const jsCostMs=missing*(nch===2?0.16:0.12);
 const nativeCostMs=1.8+payloadBytes/(600*1024)+e.width*(nch===2?0.025:0.018)+nativeActive.size*2.5;
 return jsCostMs>nativeCostMs*1.15;
}
async function runNative(e){
 const existing=nativeInFlightByEntry.get(e);
 if(existing&&nativeActive.has(existing)&&!existing.aborted)return;
 const gen=++nextNativeGen;
 e.nativeGen=gen;
 const AC=typeof root.AbortController==='function'?root.AbortController:(typeof AbortController==='function'?AbortController:null);
 const controller=AC?new AC():null;
 const session=currentNativeSession(),jobId='spec-'+gen;
 const req={entry:e,gen,session,jobId,controller,aborted:false,cancelSent:false};
 nativeActive.add(req);
 nativeInFlightByEntry.set(e,req);
 queue.delete(e);
 let serverDispatched=false;
 try{
  const payload=buildNativeSpecPayload(e);
  if(!payload)throw Error('missing spectrogram PCM');
  const tok=(root.__xenDesktopToken||root.__XenDesktop?.token)||'';
  const hdrs={'Content-Type':'application/octet-stream','X-Xen-Session':session,'X-Xen-Job-Id':jobId};
  if(tok)hdrs['X-Xen-Token']=tok;
  const fetchOpts={method:'POST',headers:hdrs,body:payload};
  if(controller)fetchOpts.signal=controller.signal;
  nativeServerRunning++;
  serverDispatched=true;
  const resp=await root.fetch('/__xen_dsp_spectrogram',fetchOpts);
  if(req.aborted||e.nativeCancelled||e.nativeGen!==gen||e.complete)return;
  if(!resp||!resp.ok)throw Error('native spectrogram http '+(resp?resp.status:0));
  const bytes=new Uint8Array(await resp.arrayBuffer());
  if(req.aborted||e.nativeCancelled||e.nativeGen!==gen||e.complete)return;
  if(bytes.length!==e.levels.length)throw Error('native spectrogram size mismatch');
  if(e.done===0){
   e.levels.set(bytes);
  }else{
   // Never overwrite already-exact columns; fill only missing columns.
   const w=e.width,h=e.height,dst=e.levels,ex=e.exact;
   for(let x=0;x<w;x++){
    if(ex[x])continue;
    for(let y=0;y<h;y++)dst[y*w+x]=bytes[y*w+x];
   }
  }
  e.exact.fill(1);
  e.done=e.width;
  e.stride=1;
  e.complete=true;
  e.dirtyMin=0;
  e.dirtyMax=e.width-1;
  e.version++;
  e.lastWorked=now();
  releasePcm(e);
  for(const notify of e.owners)try{notify()}catch{}
 }catch(err){
  if(req.aborted||e.nativeCancelled||e.nativeGen!==gen||err?.name==='AbortError')return;
  e.nativeFailed=true;
  if(!e.nativeCancelled&&!e.complete&&e.chans)queue.add(e);
 }finally{
  if(serverDispatched&&nativeServerRunning>0)nativeServerRunning--;
  nativeActive.delete(req);
  if(nativeInFlightByEntry.get(e)===req)nativeInFlightByEntry.delete(e);
  if(queue.size&&!paused)schedule();
 }
}
function runWasmPilot(e){
 const pilot=root.__XenSpectralWasmPilot;
 if(!pilot||!pilot.isEnabled?.()||typeof pilot.renderXspcV1!=='function')return false;
 if(e.complete||e.nativeCancelled||!e.chans||e.chans.length>2)return false;
 const payload=buildNativeSpecPayload(e);
 if(!payload)return false;
 const res=pilot.renderXspcV1(payload,{engine:'auto',isCancelled:()=>!!(e.nativeCancelled||e.complete)});
 if(!res||!res.ok||!res.levels||res.levels.length!==e.levels.length)return false;
 if(e.done===0){
  e.levels.set(res.levels);
 }else{
  const w=e.width,h=e.height,dst=e.levels,ex=e.exact;
  for(let x=0;x<w;x++){
   if(ex[x])continue;
   for(let y=0;y<h;y++)dst[y*w+x]=res.levels[y*w+x];
  }
 }
 e.exact.fill(1);
 e.done=e.width;
 e.stride=1;
 e.complete=true;
 e.dirtyMin=0;
 e.dirtyMax=e.width-1;
 e.version++;
 e.lastWorked=now();
 releasePcm(e);
 for(const notify of e.owners)try{notify()}catch{}
 return true;
}
function requestWork(e){
 const cur=nativeInFlightByEntry.get(e);
 if(e.complete||e.nativeCancelled||(cur&&nativeActive.has(cur)&&!cur.aborted))return;
 if(!paused&&wantsNative(e)&&nativeActive.size<MAX_NATIVE_REQUESTS){runNative(e);return}
 if(!paused&&!isDesktop()&&root.__XenSpectralWasmPilot?.isEnabled?.()&&e.width-e.done>=48){
  if(runWasmPilot(e))return;
 }
 queue.add(e);
 schedule();
}
function entryFor(asset,chans,range,/** @type {number} */ width,/** @type {number} */ height,fv){
 const map=mapFor(asset,true);
 const sr=asset.sampleRate||48000,frames=framesOf(asset,chans),off=offsetOf(asset);
 const key=keyOf(range,width,height,chans.length,fv,sr);
 let e=map.get(key);
 if(e&&((e.frames||e.chans?.[0]?.length||0)!==frames||e.sr!==sr||nchOf(e)!==chans.length||(e.off||0)!==off)){
  map.delete(key);cancelEntry(e);e=null;
 }
 const tNow=now();
 if(!e){
  const laneH=Math.max(1,Math.floor(height/chans.length)),srng=sampleRange(range,sr);
  e={key,asset,chans,nch:chans.length,off,frames,sr,width,height,laneH,levels:new Uint8Array(width*height),exact:new Uint8Array(width),stride:16,next:0,done:0,complete:false,
   map:rowMap(laneH,sr,fv.lo,fv.hi),start:srng.start,span:srng.span,version:0,renderKey:'',img:null,imgCtx:null,imgData:null,imgPx:null,lutKey:'',lut:null,dirtyMin:0,dirtyMax:width-1,owners:new Set(),seen:tNow,lastWorked:0,nativeFailed:false,nativeCancelled:false,nativeGen:0};
  reuseFromMap(map,e);
  for(const old of map.values()){
   if(!old.complete&&old.width===width&&old.height===height&&tNow-(old.seen||0)>120)queue.delete(old);
  }
  const maxEnt=maxEntriesNow();
  while(map.size>=maxEnt)evictOneFromMap(map);
  map.set(key,e);
 }else if(!e.complete){
  e.asset=asset;e.chans=chans;e.nch=chans.length;
 }
 e.seen=tNow;
 return e;
}
function fillLane(levels,width,laneH,m,/** @type {number} */ top,x,/** @type {Float32Array} */ pw){
 for(let y=0;y<laneH;y++){
  let /** @type {number} */ p;
  if(m.mode[y]){p=0;const b0=m.lo[y],b1=m.hi[y];for(let b=b0;b<=b1;b++)p+=pw[b];p/=b1-b0+1}
  else p=pw[m.lo[y]]*(1-m.frac[y])+pw[m.hi[y]]*m.frac[y];
  const db=p>1e-14?10*Math.log10(p):-140;
  levels[(top+y)*width+x]=clamp(Math.round((db+127.5)*2),0,255);
 }
}
function columnCentre(e,/** @type {number} */ x){return Math.round(e.start+(x+.5)/e.width*e.span)-(e.off||0)}
function computeColumn(e,x){
 const {chans,laneH,map:m,width,levels}=e,centre=columnCentre(e,x);
 if(chans.length===2){
  spectrumPair(chans[0],chans[1],centre);
  fillLane(levels,width,laneH,m,0,x,power);
  fillLane(levels,width,laneH,m,laneH,x,powerR);
  return;
 }
 for(let c=0;c<chans.length;c++){
  spectrum(chans[c],centre);
  fillLane(levels,width,laneH,m,c*laneH,x,power);
 }
}
// copy column x into x+1 … x+n-1 (coarse preview until the finer passes arrive)
function smear(e,x,n){
 const {width,levels,height,exact}=e;
 for(let k=1;k<n&&x+k<width;k++){if(exact[x+k])continue;for(let y=0;y<height;y++)levels[y*width+x+k]=levels[y*width+x]}
}
function work(e,/** @type {number} */ deadline){
 let computed=0;
 while(now()<deadline||computed===0){
  if(e.next>=e.width){if(e.stride===1){e.complete=true;releasePcm(e);return true}e.stride>>=1;e.next=0;continue}
  const x=e.next,s=e.stride;e.next+=s;
  if(e.exact[x])continue;
  computeColumn(e,x);e.exact[x]=1;e.done++;computed++;smear(e,x,s);
  const xEnd=Math.min(e.width-1,x+s-1);
  if(x<e.dirtyMin)e.dirtyMin=x;
  if(xEnd>e.dirtyMax)e.dirtyMax=xEnd;
 }
 return false;
}
function pump(){
 pumping=false;
 if(paused)return;
 const t=now();let best=null,nativeNext=null;
 const strokeActive=interactivePriority==='stroke'||t<interactiveCooldownUntil;
 /* Fair coarse-first + round-robin scheduler: both overview and detail finish their coarse pass quickly and refine smoothly together.
    Only draw()/levels() refresh e.seen so abandoned zoom/scroll viewports expire cleanly after STALE_MS instead of burning FFT slices forever. */
 for(const e of queue){
  if(e.complete||!e.chans){queue.delete(e);continue}
  const age=t-(e.seen||0);
  if(age>STALE_MS){queue.delete(e);continue}
  if(wantsNative(e)){
   if(!nativeNext||e.seen>=nativeNext.seen)nativeNext=e;
   continue;
  }
  if(strokeActive&&e.stride<=4)continue;
  const fresh=age<=350,bestFresh=best?(t-(best.seen||0)<=350):false;
  if(!best||(fresh&&!bestFresh)||(fresh===bestFresh&&(e.stride>best.stride||(e.stride===best.stride&&(e.lastWorked||0)<(best.lastWorked||0)))))best=e;
 }
 // Prefer the latest viewport after a pan. No polling when all slots are
 // occupied: the completion handler wakes the queue, including JS fallbacks.
 if(nativeNext&&nativeActive.size<MAX_NATIVE_REQUESTS){
  runNative(nativeNext);
  if(queue.size&&nativeActive.size<MAX_NATIVE_REQUESTS)schedule();
 }
 if(!best){
  if(strokeActive&&queue.size&&!paused&&!priorityWakeTimer){
   priorityWakeTimer=root.setTimeout(()=>{priorityWakeTimer=0;if(queue.size&&!paused)schedule()},60);
  }
  return;
 }
 const bootGentle=!!root.__XenBoot?.isBooting?.();
 const playheadBusy=interactivePriority==='playhead'||!!root.__XenVisualClock?.isBusy?.();
 const sliceMs=strokeActive?2:(bootGentle||playheadBusy?3.5:SLICE_MS);
 const finished=work(best,t+sliceMs);
 const after=now();best.lastWorked=after;best.version++;
 if(finished)queue.delete(best);
 for(const notify of best.owners)try{notify()}catch{}
 if(queue.size&&!paused)schedule();
}
function schedule(){
 if(pumping||paused)return;
 pumping=true;
 if(root.__XenBoot?.isBooting?.()){root.setTimeout(pump,16);return}
 if(typeof root.requestAnimationFrame==='function'&&!(typeof document!=='undefined'&&document.hidden))root.requestAnimationFrame(pump);else root.setTimeout(pump,0);
}
function setInteractivePriority(mode){
 const next=mode==='stroke'||mode==='playhead'?mode:'normal';
 if(next===interactivePriority)return;
 const prev=interactivePriority;
 interactivePriority=next;
 if(next==='normal'&&prev==='stroke'){
  interactiveCooldownUntil=now()+80;
  if(priorityWakeTimer){root.clearTimeout?.(priorityWakeTimer);priorityWakeTimer=0}
  if(queue.size&&!paused){
   priorityWakeTimer=root.setTimeout(()=>{priorityWakeTimer=0;if(queue.size&&!paused)schedule()},80);
  }
 }else if(next==='normal'&&queue.size&&!paused){
  schedule();
 }
}
function setPaused(on){
 const next=!!on;if(paused===next)return;paused=next;
 if(!paused&&queue.size){const t=now();for(const e of queue)e.seen=t;schedule()}
}
function removeOwner(fn){
 if(!fn)return;
 const refs=ownerEntries.get(fn);
 if(refs){
  for(const r of refs){
   const e=typeof WeakRef==='function'&&r instanceof WeakRef?r.deref():r;
   e?.owners?.delete(fn);
  }
  ownerEntries.delete(fn);
 }
 for(const e of queue)e.owners?.delete(fn);
 for(const req of nativeActive)req.entry?.owners?.delete(fn);
 for(const m of stateCache.values())for(const e of m.values())e.owners?.delete(fn);
}
/* ---------- painting ---------- */
const _hist=new Uint32Array(256);
// auto-level: the brightest 0.4 % of the view sit at the top of the profile (quiet takes stay readable), at most 0 dBFS
function topDb(e){
 _hist.fill(0);const lv=e.levels,step=Math.max(1,lv.length>>12);let n=0;
 for(let i=0;i<lv.length;i+=step){const v=lv[i];if(v){_hist[v]++;n++}}
 if(!n)return 0;
 let acc=0,b=255;for(;b>0;b--){acc+=_hist[b];if(acc>=n*.004)break}
 return clamp(b/2-127.5+3,-70,0);
}
const LITTLE=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
function buildLut(/** @type {string} */ profile,/** @type {number} */ gainDb,/** @type {number} */ floor){
 const rgb=ramp(SPECTRAL_PROFILES[profile]?profile:'turquoise'),lut=new Uint32Array(256);
 for(let b=0;b<256;b++){
  const db=b/2-127.5+gainDb,v=Math.pow(clamp((db-floor)/RANGE_DB,0,1),GAMMA),i=Math.round(v*255)*3,r=rgb[i],g=rgb[i+1],bl=rgb[i+2];
  lut[b]=LITTLE?(255<<24|bl<<16|g<<8|r)>>>0:(r<<24|g<<16|bl<<8|255)>>>0;
 }
 return lut;
}
/** level byte (0.5 dB steps) → RGBA pixel of the profile, with the entry's auto-level (also used by the live morph image, so it looks exactly like the render) */
function lutFor(e,profile,gainDb){
 return buildLut(profile,gainDb,topDb(e)-RANGE_DB);
}
function render(e,/** @type {string} */ profile,/** @type {number} */ gainDb){
 const key=profile+'|'+gainDb.toFixed(2)+'|'+e.version+(e.complete?'|1':'|0');
 if(e.renderKey===key&&e.img)return e.img;
 const rawFloor=topDb(e)-RANGE_DB;
 const floor=(!e.complete&&Number.isFinite(e.lutFloor)&&Math.abs(rawFloor-e.lutFloor)<4)?e.lutFloor:rawFloor;
 const lutKey=profile+'|'+gainDb.toFixed(2)+'|'+Math.round(floor*2);
 const lutChanged=e.lutKey!==lutKey||!e.lut;
 if(lutChanged){e.lut=buildLut(profile,gainDb,floor);e.lutKey=lutKey;e.lutFloor=floor}
 const lut=e.lut,bg=lut[0],lv=e.levels,w=e.width,h=e.height;
 if(!e.img){e.img=document.createElement('canvas');e.img.width=w;e.img.height=h;e.imgCtx=null;e.imgData=null;e.imgPx=null}
 const /** @type {CanvasRenderingContext2D} */ ctx=e.imgCtx||(e.imgCtx=e.img.getContext('2d'));
 const freshBuf=!e.imgData||e.imgData.width!==w||e.imgData.height!==h;
 if(freshBuf){e.imgData=ctx.createImageData(w,h);e.imgPx=new Uint32Array(e.imgData.data.buffer)}
 const px=e.imgPx;
 if(freshBuf||lutChanged||(e.dirtyMin<=0&&e.dirtyMax>=w-1)){
  for(let i=0;i<lv.length;i++)px[i]=lv[i]?lut[lv[i]]:bg;
  ctx.putImageData(e.imgData,0,0);
 }else if(e.dirtyMin<=e.dirtyMax){
  const x0=clamp(e.dirtyMin,0,w-1),x1=clamp(e.dirtyMax,x0,w-1);
  for(let y=0;y<h;y++){
   const row=y*w;
   for(let x=x0;x<=x1;x++){const v=lv[row+x];px[row+x]=v?lut[v]:bg}
  }
  ctx.putImageData(e.imgData,0,0,x0,0,x1-x0+1,h);
 }
 e.dirtyMin=w;e.dirtyMax=-1;e.renderKey=key;
 if(e.complete){e.imgData=null;e.imgPx=null}/* a finished picture changes only with profile / gain: the full pass rebuilds the buffer then */
 return e.img;
}
/* Reference lines are the OCTAVES OF A (A1 = 55 Hz … A9 = 14 080 Hz; A4 = 440): an octave is the one interval every tuning shares, so they read
   musically in any tuning. Hairlines only; the numbers sit at the right edge. */
const A_OCTAVES=[[55,'A1'],[110,'A2'],[220,'A3'],[440,'A4'],[880,'A5'],[1760,'A6'],[3520,'A7'],[7040,'A8'],[14080,'A9']];
const hzText=hz=>hz>=1000?(hz/1000).toFixed(hz%1000?2:0).replace(/0$/,'')+'k':String(hz);
function grid(/** @type {CanvasRenderingContext2D} */ ctx,e,width){
 const {laneH,map:m}=e,nch=nchOf(e),span=m.vhi-m.vlo,octPx=laneH*Math.LN2/(Math.log(m.ratio)*span),step=Math.max(1,Math.ceil(11/octPx));/* label only as many octaves as fit; always includes A4 */
 const yOf=(/** @type {number} */ c,hz)=>{const u=Math.log(hz/MIN_HZ)/Math.log(m.ratio);return u<m.vlo||u>m.vhi?null:Math.round(c*laneH+(1-(u-m.vlo)/span)*laneH)+.5};
 /* SPEC-PERF-02: labels get a dark outline (strokeText) instead of a Gaussian shadowBlur: the grid is drawn on every refinement slice of the
    spectrogram, and blurred text was one of the largest costs per frame while painting */
 const label=(/** @type {string} */ text,/** @type {number} */ x,/** @type {number} */ y,/** @type {string} */ fill)=>{ctx.lineWidth=3;ctx.strokeStyle='rgba(0,0,0,.78)';ctx.strokeText(text,x,y);ctx.fillStyle=fill;ctx.fillText(text,x,y)};
 ctx.save();ctx.font='600 9px system-ui';ctx.textAlign='right';ctx.textBaseline='middle';ctx.lineJoin='round';
 for(let c=0;c<nch;c++){
  for(const [i,[hz,name]] of A_OCTAVES.entries()){
   if(hz>=m.maxHz)continue;
   const y=yOf(c,hz),a4=hz===440;if(y==null)continue;
   ctx.strokeStyle=a4?'rgba(226,232,240,.16)':'rgba(226,232,240,.065)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();
   if(laneH>=36&&(i-3)%step===0)label(name+' '+hzText(hz),width-4,y-5,a4?'rgba(241,245,249,.85)':'rgba(226,232,240,.5)');
  }
  if(span<.999&&laneH>=36){/* zoomed in: the lane's frequency range at its top and bottom edge */
   const top=MIN_HZ*Math.pow(m.ratio,m.vhi),bot=MIN_HZ*Math.pow(m.ratio,m.vlo),/** @param {number} hz */ f=(hz)=>hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz';
   /* left, next to the L / R mark: the octave labels own the right edge */
   ctx.save();ctx.textAlign='left';ctx.textBaseline='top';label('↑ '+f(top),46,c*laneH+4,'rgba(103,232,249,.85)');ctx.textBaseline='bottom';label('↓ '+f(bot),46,(c+1)*laneH-3,'rgba(103,232,249,.85)');ctx.restore();
  }
  if(c){ctx.strokeStyle='rgba(2,6,23,.9)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,c*laneH);ctx.lineTo(width,c*laneH);ctx.stroke()}
 }
 ctx.restore();
}
/** draws the spectrogram of `chans` (Float32Array per channel) for `range` into ctx; false = nothing drawable */
function draw(/** @type {CanvasRenderingContext2D} */ ctx,asset,chans,range,width,height,gain=1,{profile='turquoise',onProgress=null,freqView=null}={}){
 if(typeof document==='undefined'||!asset||!chans?.length||!chans[0]?.length||!(width>0)||!(height>0)||!(range?.durationSec>0))return false;
 const e=entryFor(asset,chans,range,Math.round(width),Math.round(height),viewOf(freqView));
 if(onProgress)registerOwner(e,onProgress);
 requestWork(e);
 const gainDb=gain>0?20*Math.log10(gain):-120;
 ctx.drawImage(render(e,SPECTRAL_PROFILES[profile]?profile:'turquoise',gainDb),0,0,width,height);
 grid(ctx,e,width);
 return true;
}
function progress(asset,range,width,height,channelCount,freqView=null){const e=mapFor(asset,false)?.get(keyOf(range,Math.round(width),Math.round(height),channelCount,viewOf(freqView),asset?.sampleRate||48000));return e?{done:e.done,total:e.width,complete:e.complete}:null}
/** the level image of a view (computed in slices like draw) — the live morph image warps exactly these levels */
function levels(asset,chans,range,width,height,{freqView=null,onProgress=null}={}){
 if(!asset||!chans?.length||!chans[0]?.length||!(width>0)||!(height>0)||!(range?.durationSec>0))return null;
 const e=entryFor(asset,chans,range,Math.round(width),Math.round(height),viewOf(freqView));
 if(onProgress)registerOwner(e,onProgress);requestWork(e);
 return e;
}
root.__XenWaveSpectral=Object.freeze({draw,progress,levels,lutFor,gradientCss,linkState,adoptState,seedFrom,hasState,retire,stats,isBusy:()=>queue.size>0||nativeActive.size>0,setPaused,setInteractivePriority,removeOwner,SPECTRAL_PROFILES,WAVE_PROFILES,FFT_SIZE:N,MIN_HZ,maxHz:sr=>Math.min(20000,sr/2*.98)});
})(typeof window!=='undefined'?window:globalThis);
