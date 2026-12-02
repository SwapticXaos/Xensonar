
/* WAVE-SPEC-01: Spektralansicht (Spektrogramm) und Farbprofile für den Wave Editor.
   Zeit → x, Frequenz → y (logarithmisch, 30 Hz … Nyquist, pro Spur L/R), Pegel → Farbe des gewählten Profils.
   Eine Hann-gefensterte FFT (4096) pro Pixelspalte; berechnet in Zeitscheiben von ~10 ms, grob → fein
   (erst jede 16. Spalte, dann 8, 4, 2, 1), damit sofort ein Bild steht und die Oberfläche nie hängt.
   Pegel werden als Bytes (0,5 dB) gecacht; Profilwechsel und Gain färben nur um, ohne neue FFT. Liest nur PCM. */
(function(root){'use strict';
if(root.__XenWaveSpectral)return;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const N=4096,LOG2N=12,MIN_HZ=30,RANGE_DB=78,GAMMA=1.2,SLICE_MS=10,MAX_ENTRIES=6,MAX_STATES=24,STALE_MS=1500;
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
function ramp(id){
 const p=SPECTRAL_PROFILES[id]||SPECTRAL_PROFILES.turquoise;let r=ramps.get(p);if(r)return r;
 r=new Uint8Array(256*3);const st=p.stops.map(([t,c])=>[t,hex(c)]);
 for(let i=0;i<256;i++){const t=i/255;let k=1;while(k<st.length-1&&st[k][0]<t)k++;const [t0,a]=st[k-1],[t1,b]=st[k],u=clamp((t-t0)/Math.max(1e-6,t1-t0),0,1);for(let j=0;j<3;j++)r[i*3+j]=Math.round(a[j]+(b[j]-a[j])*u)}
 ramps.set(p,r);return r;
}
function gradientCss(id){const p=SPECTRAL_PROFILES[id]||SPECTRAL_PROFILES.turquoise;return `linear-gradient(90deg,${p.stops.map(([t,c])=>`${c} ${Math.round(t*100)}%`).join(',')})`}
/* ---------- FFT (delegates to shared __XenFFT; lazy fallback only in standalone tests) ---------- */
const re=new Float64Array(N),im=new Float64Array(N),power=new Float32Array(N/2+1);
let _hann=null,_fb=null;
function hannWin(){
 if(_hann)return _hann;
 if(root.__XenFFT?.hann)return _hann=root.__XenFFT.hann(N,false);
 _hann=new Float32Array(N);for(let i=0;i<N;i++)_hann[i]=.5-.5*Math.cos(2*Math.PI*i/(N-1));return _hann;
}
function fft(){
 if(root.__XenFFT?.fft){root.__XenFFT.fft(re,im,false);return}
 if(!_fb){
  const rev=new Uint16Array(N),cosT=new Float64Array(N/2),sinT=new Float64Array(N/2);
  for(let i=0;i<N;i++){let r=0;for(let b=0;b<LOG2N;b++)r|=((i>>b)&1)<<(LOG2N-1-b);rev[i]=r}
  for(let i=0;i<N/2;i++){cosT[i]=Math.cos(-2*Math.PI*i/N);sinT[i]=Math.sin(-2*Math.PI*i/N)}
  _fb={rev,cosT,sinT};
 }
 const {rev,cosT,sinT}=_fb;
 for(let i=0;i<N;i++){const j=rev[i];if(j>i){const t=re[i];re[i]=re[j];re[j]=t;const u=im[i];im[i]=im[j];im[j]=u}}
 for(let size=2;size<=N;size<<=1){
  const half=size>>1,step=N/size;
  for(let s=0;s<N;s+=size)for(let k=0;k<half;k++){
   const c=cosT[k*step],sn=sinT[k*step],a=s+k,b=a+half,tr=re[b]*c-im[b]*sn,ti=re[b]*sn+im[b]*c;
   re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;
  }
 }
}
const NORM=1/((N/4)*(N/4));
// power spectrum (full-scale sine ≈ 0 dB) of the window centred at `centre`
function spectrum(samples,centre){
 const s0=centre-N/2,len=samples.length,w=hannWin();
 for(let i=0;i<N;i++){const j=s0+i;re[i]=j>=0&&j<len?(samples[j]||0)*w[i]:0;im[i]=0}
 fft();
 for(let k=0;k<=N/2;k++)power[k]=(re[k]*re[k]+im[k]*im[k])*NORM;
}
/* ---------- per-view entries (WeakMap per asset + bounded LRU Map per audio stateKey for instant Undo/Redo) ---------- */
const cache=new WeakMap();
const stateCache=new Map();
const assetStateKeys=new WeakMap();
const queue=new Set();let pumping=false;
const now=()=>root.performance?.now?.()??Date.now();
const stateKeyOf=asset=>(typeof asset?.__specStateKey==='string'&&asset.__specStateKey)||assetStateKeys.get(asset)||null;
const chansOfAsset=a=>a?.channelCount>1&&a.leftSamples&&a.rightSamples?[a.leftSamples,a.rightSamples]:[a?.monoSamples||a?.leftSamples].filter(Boolean);
function touchStateMap(sk,map){
 if(stateCache.has(sk)){stateCache.delete(sk);stateCache.set(sk,map);return map}
 while(stateCache.size>=MAX_STATES){
  const oldKey=stateCache.keys().next().value;
  const oldMap=stateCache.get(oldKey);
  if(oldMap)for(const oldEntry of oldMap.values())queue.delete(oldEntry);
  stateCache.delete(oldKey);
 }
 stateCache.set(sk,map);return map;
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
 if(existing&&!stateCache.has(stateKey))touchStateMap(stateKey,existing);
}
/** Transfer already-computed spectrogram entries from an identical-PCM preview asset into a newly materialized committed asset (0 ms Apply Spectral) */
function adoptState(fromAsset,toAsset){
 if(!fromAsset||!toAsset||fromAsset===toAsset)return false;
 const srcMap=mapFor(fromAsset,false);if(!srcMap||!srcMap.size)return false;
 const dstMap=mapFor(toAsset,true);if(!dstMap)return false;
 const nextChans=chansOfAsset(toAsset),sr=toAsset.sampleRate||48000;
 let copied=0;
 for(const [key,pe] of srcMap){
  if(dstMap.has(key))continue;
  if(nextChans.length&&pe.chans.length!==nextChans.length)continue;
  if(pe.sr!==sr)continue;
  const clone={...pe,asset:toAsset,chans:nextChans.length?nextChans:pe.chans,levels:pe.levels.slice(),exact:pe.exact.slice(),owners:new Set(),seen:now()};
  /* Reuse the finished rendered bitmap canvas directly when complete so frame 0 drawImage is 0 ms */
  if(pe.complete&&pe.img&&typeof document!=='undefined'){
   const cv=document.createElement('canvas');cv.width=pe.img.width;cv.height=pe.img.height;
   cv.getContext('2d')?.drawImage(pe.img,0,0);clone.img=cv;
  }else{clone.img=null;clone.renderKey=''}
  dstMap.set(key,clone);copied++;
 }
 return copied>0;
}
/** Seed a newly edited asset from the previous audio state's spectrogram: untouched columns stay razor-sharp & exact, only columns overlapping [dirtyStart, dirtyEnd) recompute */
function seedFrom(prevAsset,nextAsset,dirtyStartFrame,dirtyEndFrame){
 if(!prevAsset||!nextAsset||prevAsset===nextAsset)return 0;
 const srcMap=mapFor(prevAsset,false);if(!srcMap||!srcMap.size)return 0;
 const dstMap=mapFor(nextAsset,true);if(!dstMap)return 0;
 const nextChans=chansOfAsset(nextAsset),sr=nextAsset.sampleRate||48000;
 if(!nextChans.length)return 0;
 const d0=Math.min(dirtyStartFrame,dirtyEndFrame)-N/2,d1=Math.max(dirtyStartFrame,dirtyEndFrame)+N/2;
 let seeded=0;
 for(const [key,pe] of srcMap){
  if(dstMap.has(key))continue;
  if(pe.chans.length!==nextChans.length||pe.sr!==sr)continue;
  const width=pe.width,levels=pe.levels.slice(),exact=pe.exact.slice();
  let done=0;
  for(let x=0;x<width;x++){
   const centre=Math.round(pe.start+(x+.5)/width*pe.span);
   if(centre>d0&&centre<d1)exact[x]=0;
   else if(exact[x])done++;
  }
  const dirtyCols=width-done,complete=dirtyCols===0;
  const stride=complete?1:dirtyCols<=120?1:dirtyCols<=400?4:8;
  dstMap.set(key,{key,asset:nextAsset,chans:nextChans,sr,width,height:pe.height,laneH:pe.laneH,levels,exact,stride,next:0,done,complete,
   map:pe.map,start:pe.start,span:pe.span,version:1,renderKey:'',img:null,owners:new Set(),seen:now()});
  seeded++;
 }
 return seeded;
}
function hasState(asset){const m=mapFor(asset,false);return !!(m&&m.size)}
// row → bin mapping for one lane (top row = highest frequency)
/* vlo … vhi = the visible part of the log axis (vertical zoom; 0 … 1 = 30 Hz … maxHz) */
function rowMap(laneH,sampleRate,vlo=0,vhi=1){
 const maxHz=Math.min(20000,sampleRate/2*.98),binHz=sampleRate/N,ratio=maxHz/MIN_HZ;
 const lo=new Int32Array(laneH),hi=new Int32Array(laneH),frac=new Float32Array(laneH),mode=new Uint8Array(laneH);
 const f=y=>MIN_HZ*Math.pow(ratio,vlo+(vhi-vlo)*(1-y/laneH));
 for(let y=0;y<laneH;y++){
  const fTop=f(y),fBot=f(y+1),fMid=f(y+.5),b0=Math.floor(fBot/binHz),b1=Math.ceil(fTop/binHz);
  if(b1-b0>2){mode[y]=1;lo[y]=clamp(b0,0,N/2);hi[y]=clamp(b1,0,N/2)}
  else{const b=fMid/binHz;lo[y]=clamp(Math.floor(b),0,N/2-1);hi[y]=lo[y]+1;frac[y]=b-Math.floor(b)}
 }
 return {lo,hi,frac,mode,maxHz,ratio,vlo,vhi};
}
const viewOf=fv=>{const lo=clamp(+fv?.lo||0,0,1),hi=clamp(fv?.hi==null?1:+fv.hi,0,1);return hi-lo>=.01?{lo,hi}:{lo:0,hi:1}};
const keyOf=(range,width,height,count,fv)=>[Number(range.startSec||0).toFixed(6),Number(range.durationSec||0).toFixed(6),width,height,count,fv.lo.toFixed(5),fv.hi.toFixed(5)].join(':');
function entryFor(asset,chans,range,width,height,fv){
 const map=mapFor(asset,true);
 const key=keyOf(range,width,height,chans.length,fv);
 let e=map.get(key);
 if(!e){
  const sr=asset.sampleRate||48000,laneH=Math.max(1,Math.floor(height/chans.length));
  e={key,asset,chans,sr,width,height,laneH,levels:new Uint8Array(width*height),exact:new Uint8Array(width),stride:16,next:0,done:0,complete:false,
   map:rowMap(laneH,sr,fv.lo,fv.hi),start:Math.floor(range.startSec*sr),span:Math.max(1,range.durationSec*sr),version:0,renderKey:'',img:null,owners:new Set(),seen:now()};
  while(map.size>=MAX_ENTRIES){let oldest=null;for(const old of map.values())if(!oldest||old.seen<oldest.seen)oldest=old;map.delete(oldest.key);queue.delete(oldest)}
  map.set(key,e);
 }else{
  e.asset=asset;e.chans=chans;
 }
 e.seen=now();
 return e;
}
function computeColumn(e,x){
 const {chans,laneH,map:m,width,levels}=e,centre=Math.round(e.start+(x+.5)/width*e.span);
 for(let c=0;c<chans.length;c++){
  spectrum(chans[c],centre);
  const top=c*laneH;
  for(let y=0;y<laneH;y++){
   let p;
   if(m.mode[y]){p=0;for(let b=m.lo[y];b<=m.hi[y];b++)p+=power[b];p/=m.hi[y]-m.lo[y]+1}
   else p=power[m.lo[y]]*(1-m.frac[y])+power[m.hi[y]]*m.frac[y];
   const db=p>1e-14?10*Math.log10(p):-140;
   levels[(top+y)*width+x]=clamp(Math.round((db+127.5)*2),0,255);
  }
 }
}
// copy column x into x+1 … x+n-1 (coarse preview until the finer passes arrive)
function smear(e,x,n){
 const {width,levels,height,exact}=e;
 for(let k=1;k<n&&x+k<width;k++){if(exact[x+k])continue;for(let y=0;y<height;y++)levels[y*width+x+k]=levels[y*width+x]}
}
function work(e,deadline){
 while(now()<deadline){
  if(e.next>=e.width){if(e.stride===1){e.complete=true;return true}e.stride>>=1;e.next=0;continue}
  const x=e.next;e.next+=e.stride;
  if(e.exact[x])continue;
  computeColumn(e,x);e.exact[x]=1;e.done++;smear(e,x,e.stride);
 }
 return false;
}
function pump(){
 pumping=false;
 const t=now();let best=null;
 for(const e of queue){if(t-e.seen>STALE_MS){queue.delete(e);continue}if(!best||e.seen>best.seen)best=e}
 if(!best)return;
 const finished=work(best,t+SLICE_MS);best.version++;
 if(finished)queue.delete(best);
 for(const notify of best.owners)try{notify()}catch{}
 if(queue.size)schedule();
}
function schedule(){if(pumping)return;pumping=true;root.setTimeout(pump,0)}
/* ---------- painting ---------- */
// auto-level: the brightest 0.4 % of the view sit at the top of the profile (quiet takes stay readable), at most 0 dBFS
function topDb(e){
 const hist=new Uint32Array(256),lv=e.levels;let n=0;
 for(let i=0;i<lv.length;i+=3)if(lv[i]){hist[lv[i]]++;n++}
 if(!n)return 0;
 let acc=0,b=255;for(;b>0;b--){acc+=hist[b];if(acc>=n*.004)break}
 return clamp(b/2-127.5+3,-70,0);
}
const LITTLE=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
/** level byte (0.5 dB steps) → RGBA pixel of the profile, with the entry's auto-level (also used by the live morph image, so it looks exactly like the render) */
function lutFor(e,profile,gainDb){
 const rgb=ramp(SPECTRAL_PROFILES[profile]?profile:'turquoise'),lut=new Uint32Array(256),floor=topDb(e)-RANGE_DB;
 for(let b=0;b<256;b++){
  const db=b/2-127.5+gainDb,v=Math.pow(clamp((db-floor)/RANGE_DB,0,1),GAMMA),i=Math.round(v*255)*3,r=rgb[i],g=rgb[i+1],bl=rgb[i+2];
  lut[b]=LITTLE?(255<<24|bl<<16|g<<8|r)>>>0:(r<<24|g<<16|bl<<8|255)>>>0;
 }
 return lut;
}
function render(e,profile,gainDb){
 const key=profile+'|'+gainDb.toFixed(2)+'|'+e.version;
 if(e.renderKey===key&&e.img)return e.img;
 const lut=lutFor(e,profile,gainDb);
 if(!e.img){e.img=document.createElement('canvas');e.img.width=e.width;e.img.height=e.height}
 const ctx=e.img.getContext('2d'),data=ctx.createImageData(e.width,e.height),px=new Uint32Array(data.data.buffer),lv=e.levels;
 const bg=lut[0];
 for(let i=0;i<lv.length;i++)px[i]=lv[i]?lut[lv[i]]:bg;
 ctx.putImageData(data,0,0);e.renderKey=key;return e.img;
}
/* Reference lines are the OCTAVES OF A (A1 = 55 Hz … A9 = 14 080 Hz; A4 = 440): an octave is the one interval every tuning shares, so they read
   musically in any tuning. Hairlines only; the numbers sit at the right edge. */
const A_OCTAVES=[[55,'A1'],[110,'A2'],[220,'A3'],[440,'A4'],[880,'A5'],[1760,'A6'],[3520,'A7'],[7040,'A8'],[14080,'A9']];
const hzText=hz=>hz>=1000?(hz/1000).toFixed(hz%1000?2:0).replace(/0$/,'')+'k':String(hz);
function grid(ctx,e,width){
 const {laneH,map:m,chans}=e,span=m.vhi-m.vlo,octPx=laneH*Math.LN2/(Math.log(m.ratio)*span),step=Math.max(1,Math.ceil(11/octPx));/* label only as many octaves as fit; always includes A4 */
 const yOf=(c,hz)=>{const u=Math.log(hz/MIN_HZ)/Math.log(m.ratio);return u<m.vlo||u>m.vhi?null:Math.round(c*laneH+(1-(u-m.vlo)/span)*laneH)+.5};
 ctx.save();ctx.font='600 9px system-ui';ctx.textAlign='right';ctx.textBaseline='middle';ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=3;
 for(let c=0;c<chans.length;c++){
  for(const [i,[hz,name]] of A_OCTAVES.entries()){
   if(hz>=m.maxHz)continue;
   const y=yOf(c,hz),a4=hz===440;if(y==null)continue;
   ctx.shadowBlur=0;ctx.strokeStyle=a4?'rgba(226,232,240,.16)':'rgba(226,232,240,.065)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();
   if(laneH>=36&&(i-3)%step===0){ctx.shadowBlur=3;ctx.fillStyle=a4?'rgba(241,245,249,.85)':'rgba(226,232,240,.5)';ctx.fillText(name+' '+hzText(hz),width-4,y-5)}
  }
  if(span<.999&&laneH>=36){/* zoomed in: the lane's frequency range at its top and bottom edge */
   const top=MIN_HZ*Math.pow(m.ratio,m.vhi),bot=MIN_HZ*Math.pow(m.ratio,m.vlo),f=hz=>hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz';
   /* left, next to the L / R mark: the octave labels own the right edge */
   ctx.save();ctx.textAlign='left';ctx.shadowBlur=3;ctx.fillStyle='rgba(103,232,249,.85)';ctx.textBaseline='top';ctx.fillText('↑ '+f(top),46,c*laneH+4);ctx.textBaseline='bottom';ctx.fillText('↓ '+f(bot),46,(c+1)*laneH-3);ctx.restore();
  }
  if(c){ctx.shadowBlur=0;ctx.strokeStyle='rgba(2,6,23,.9)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,c*laneH);ctx.lineTo(width,c*laneH);ctx.stroke()}
 }
 ctx.restore();
}
/** draws the spectrogram of `chans` (Float32Array per channel) for `range` into ctx; false = nothing drawable */
function draw(ctx,asset,chans,range,width,height,gain=1,{profile='turquoise',onProgress=null,freqView=null}={}){
 if(typeof document==='undefined'||!asset||!chans?.length||!chans[0]?.length||!(width>0)||!(height>0)||!(range?.durationSec>0))return false;
 const e=entryFor(asset,chans,range,Math.round(width),Math.round(height),viewOf(freqView));
 if(onProgress)e.owners.add(onProgress);
 if(!e.complete){queue.add(e);schedule()}
 const gainDb=gain>0?20*Math.log10(gain):-120;
 ctx.drawImage(render(e,SPECTRAL_PROFILES[profile]?profile:'turquoise',gainDb),0,0,width,height);
 grid(ctx,e,width);
 return true;
}
function progress(asset,range,width,height,channelCount,freqView=null){const e=mapFor(asset,false)?.get(keyOf(range,Math.round(width),Math.round(height),channelCount,viewOf(freqView)));return e?{done:e.done,total:e.width,complete:e.complete}:null}
/** the level image of a view (computed in slices like draw) — the live morph image warps exactly these levels */
function levels(asset,chans,range,width,height,{freqView=null,onProgress=null}={}){
 if(!asset||!chans?.length||!chans[0]?.length||!(width>0)||!(height>0)||!(range?.durationSec>0))return null;
 const e=entryFor(asset,chans,range,Math.round(width),Math.round(height),viewOf(freqView));
 if(onProgress)e.owners.add(onProgress);if(!e.complete){queue.add(e);schedule()}
 return e;
}
root.__XenWaveSpectral=Object.freeze({draw,progress,levels,lutFor,gradientCss,linkState,adoptState,seedFrom,hasState,SPECTRAL_PROFILES,WAVE_PROFILES,FFT_SIZE:N,MIN_HZ,maxHz:sr=>Math.min(20000,sr/2*.98)});
})(typeof window!=='undefined'?window:globalThis);
