
/* SPECTRAL-PAINT-01 · Kern (Stufe 0 + 1 der Claude-Variante, docs/PLAN_SPECTRAL-PAINT_CLAUDE.md).
   Reine Funktionen ohne DOM: läuft identisch im Web Worker (Quelltext per toString) und in Node-Tests.
   - STFT N 2048, Hop 512 (75 %), periodisches Hann als Analyse- UND Synthesefenster, Normierung pro Sample durch Σw²:
     ohne Bearbeitung kommt das Signal exakt wieder heraus (Float32-Genauigkeit, < −100 dB).
   - L und R in EINER komplexen FFT (z = L + iR), ebenso die Rücktransformation.
   - Bearbeitungsfelder je Kanal auf (Frames × 512 log-Zeilen, 30 Hz … maxHz = dieselbe Abbildung wie die Spektralansicht):
     gain (linear, 1 = unverändert), dy (Verschiebung in log-Einheiten 0…1 der Achse; Inhalt bei u−dy erscheint bei u) und optional
     dx (Zeitverschiebung in Frames; Inhalt aus Frame m−dx erscheint bei m, Phase läuft mit der Quellfrequenz weiter = Phase-Vocoder-Zeitwarp).
   - Phase-Warp: verschobene Bins lesen den Betrag aus dem Quellbin, die Phase wird fortgeschrieben mit
     Hop · r · ω_inst(Quelle) (r = Ziel-/Quellfrequenz), Peak-Locking (Laroche–Dolson) hält Obertöne zusammen.
     Unverschobene Bins: Original × gain (exakt). L+R-Kopplung: R-Phase = L-Ausgabephase + ursprüngliche IPD.
   - Frames, deren Fenster über die Sitzungsgrenzen ragen, bleiben unbearbeitet, danach laufen die Felder über 2 Frames
     ein: an den Rändern ist das Ergebnis bitgenau das Original (klickfrei, kein Überblenden nötig). */
(function(root){'use strict';
/** @typedef {import('../ts/wave/spectralPaint').HarmonyVoice} HarmonyVoice */
/** @typedef {import('../ts/wave/spectralPaint').PitchCluster} PitchCluster */
/** @typedef {import('../ts/wave/spectralPaint').ComplexSpectrum} ComplexSpectrum */
/** @typedef {import('../ts/wave/spectralPaint').SpectralAnalysis} SpectralAnalysis */
/** @typedef {import('../ts/wave/spectralPaint').WarpFields} WarpFields */
function makeSpectralPaintCore(cfg){
 const N=(cfg&&cfg.N)||2048,LOG2N=Math.round(Math.log2(N)),HOP=(cfg&&cfg.HOP)||512,K=N/2+1,ROWS=512,MIN_HZ=30,TAPER=2,TAU=2*Math.PI,LOBE=4;
 /** @param {number} x @param {number} a @param {number} b */ const clamp=(x,a,b)=>x<a?a:x>b?b:x;
 function fftApi(){const f=globalThis.__XenFFT;if(!f||typeof f.fft!=='function')throw new Error('FFT engine (__XenFFT) is not available.');return f}
 const win=fftApi().hann(N,'periodic0');
 const re=new Float64Array(N),im=new Float64Array(N);
 function fft(){fftApi().fft(re,im,false)}
 /* Exact autocorrelation of the Hann analysis window (used to unbias FFT autocorrelation for accurate low-f0 pitch detection) */
 const winAcf=new Float64Array(K);
 {im.fill(0);for(let i=0;i<N;i++)re[i]=win[i];fft();for(let k=0;k<N;k++){re[k]=re[k]*re[k]+im[k]*im[k];im[k]=0}fft();const w0=re[0]||1;for(let k=0;k<K;k++)winAcf[k]=re[k]/w0}
 const maxHz=sr=>Math.min(20000,sr/2*.98),INV_TAU=1/TAU;
 const axisCache=new Map();
 /** frequency axis shared with the Spectrum view: u = 0 at 30 Hz, 1 at maxHz */
 function axis(sr){
  let ax=axisCache.get(sr);if(ax)return ax;
  const top=maxHz(sr),span=Math.log(top/MIN_HZ),binHz=sr/N,u=new Float64Array(K),row=new Float64Array(K),rowIdx=new Int32Array(K);
  const row0=new Int32Array(K),row1=new Int32Array(K),rowF=new Float64Array(K);
  for(let k=0;k<K;k++){
   u[k]=k?Math.log(k*binHz/MIN_HZ)/span:-Infinity;
   const rp=clamp(u[k],0,1)*(ROWS-1),r0=rp|0;
   row[k]=rp;rowIdx[k]=Math.round(rp);row0[k]=r0;row1[k]=r0<ROWS-1?r0+1:r0;rowF[k]=rp-r0;
  }
  const rowK0=new Int32Array(ROWS),rowKfFrac=new Float64Array(ROWS);
  for(let r=0;r<ROWS;r++){const kf=MIN_HZ*Math.exp(r/(ROWS-1)*span)/binHz,k0=Math.floor(kf);rowK0[r]=k0;rowKfFrac[r]=kf-k0}
  const envW=Math.max(2,Math.round((ROWS-1)*(Math.LN2/6)/span));
  ax={top,span,binHz,u,row,rowIdx,row0,row1,rowF,rowK0,rowKfFrac,envW};
  if(axisCache.size>=4)axisCache.clear();
  axisCache.set(sr,ax);
  return ax;
 }
 const uToHz=(u,sr)=>MIN_HZ*Math.exp(u*Math.log(maxHz(sr)/MIN_HZ));
 /** @param {number} hz */ const hzToU=(hz,sr)=>Math.log(hz/MIN_HZ)/Math.log(maxHz(sr)/MIN_HZ);
 /** session layout for [a,b): frame m covers [first + m·HOP, … + N) */
 function layout(a,/** @type {number} */ b){
  const first=a-N,frames=Math.ceil((b-first)/HOP)+1,inFirst=Math.ceil((a-first)/HOP),inLast=Math.floor((b-N-first)/HOP);
  return {a,b,first,frames,inFirst,inLast};
 }
 /** 0 … 1 edit strength of frame m (0 where the window reaches outside the session) */
 function taper(/** @type {SpectralAnalysis['lay']} */ lay,/** @type {number} */ m){if(m<lay.inFirst||m>lay.inLast)return 0;return clamp(Math.min(m-lay.inFirst+1,lay.inLast-m+1)/(TAPER+1),0,1)}
 const frameCentre=(/** @type {SpectralAnalysis['lay']} */ lay,/** @type {number} */ m)=>lay.first+m*HOP+N/2;
 /** analysis of the session. excerpt = {start (absolute sample), channels:[Float32Array]} must contain [a−N, b+N] where the file has it */
 function analyze(excerpt,sampleRate,a,/** @type {number} */ b){
  const lay=layout(a,b),M=lay.frames,chans=excerpt.channels,C=Math.min(2,chans.length),off=excerpt.start,len=chans[0].length;
  const spec=[];for(let c=0;c<C;c++)spec.push({re:new Float32Array(M*K),im:new Float32Array(M*K)});
  const L=chans[0],R=C>1?chans[1]:null,sl=spec[0],srSp=R?spec[1]:null;
  for(let m=0;m<M;m++){
   const s0=lay.first+m*HOP-off;
   if(s0>=0&&s0+N<=len){
    if(R){for(let i=0;i<N;i++){const w=win[i];re[i]=L[s0+i]*w;im[i]=R[s0+i]*w}}
    else{for(let i=0;i<N;i++){re[i]=L[s0+i]*win[i];im[i]=0}}
   }else{
    for(let i=0;i<N;i++){const t=s0+i,ok=t>=0&&t<len;re[i]=ok?L[t]*win[i]:0;im[i]=ok&&R?R[t]*win[i]:0}
   }
   fft();
   const o=m*K;
   for(let k=0;k<K;k++){
    const j=(N-k)&(N-1),zr=re[k],zi=im[k],wr=re[j],wi=im[j];
    sl.re[o+k]=(zr+wr)*.5;sl.im[o+k]=(zi-wi)*.5;
    if(srSp){srSp.re[o+k]=(zi+wi)*.5;srSp.im[o+k]=-(zr-wr)*.5}
   }
  }
  return {N,HOP,K,ROWS,sampleRate,a,b,lay,channels:C,spec,excerpt};
 }
 const LIFT_SLOTS=Object.freeze([['lx','ly','lg'],['lx1','ly1','lg1'],['lx2','ly2','lg2'],['lx3','ly3','lg3']]);
 const LIFT_FIELD_NAMES=Object.freeze(LIFT_SLOTS.flat());
 const FIELD_DEFAULTS=Object.freeze({gain:1,dy:0,dx:0,lx:0,ly:0,lg:0,lx1:0,ly1:0,lg1:0,lx2:0,ly2:0,lg2:0,lx3:0,ly3:0,lg3:0,lv:0,pin:0,add:0,grain:.5,blur:0,gate:0,smear:0,dodge:0,phase:0,width:0,freeze:0});
 function createFields(/** @type {SpectralAnalysis} */ an,names=['gain','dy','dx']){const n=an.lay.frames*ROWS,/** @type {WarpFields} */ out={};for(const name of names){out[name]=[];for(let c=0;c<an.channels;c++){const f=new Float32Array(n);if(FIELD_DEFAULTS[name])f.fill(FIELD_DEFAULTS[name]);out[name].push(f)}}return out}
 /** @param {number} x */ const wrap=x=>x-TAU*Math.round(x*INV_TAU);
 /** resynthesis of the session with the edit fields → {channels:[Float32Array(b−a)], peak, nonFinite} */
 /* MORPH-BASS-01: the phase warp at N 2048 has 23 Hz bins — bass partials (55 Hz and its harmonics) are not resolved, a morph smears
    them into each other. Where a warp (dy / dx / lift) is painted, the part of the warp's change below BASS_FC is computed by a second
    core at four times the window (8192, 5.9 Hz bins, hop follows the edit grid for time-varying edits) and exchanged for the 2048 one:
      out = render2048 with the low part of (warped − original) taken out  +  low part of (warp8192 − original8192)
    Both corrections are DIFFERENCES to the original, so untouched cells stay bit-exact, and outside the 8192 range nothing changes. */
 const BASS_FC=400,BASS_W=300,BASS_MAX_SEC=30;
 const bassCores=new Map();
 function bassHop(/** @type {SpectralAnalysis} */ an,/** @type {WarpFields} */ fields,/** @type {string[]} */ names,opts){
  const {lay}=an,first=lay.inFirst,last=lay.inLast;
  for(const name of names){
   for(const channel of fields[name]){
    if(!channel)continue;
    const def=FIELD_DEFAULTS[name]||0;
    for(let m=first;m<=last;m++){
     const offset=m*ROWS;
     for(let r=0;r<ROWS;r++){
      const expected=name==='dy'?channel[first*ROWS+r]:def;
      if(channel[offset+r]!==expected)return HOP;
     }
    }
   }
  }
  if(opts.onsetReset!==false){
   const rise=frameRise(an);
   for(let m=first;m<=last;m++)if(rise[m])return HOP;
  }
  return 4*HOP;
 }
 function bassCorrected(/** @type {SpectralAnalysis} */ an,/** @type {WarpFields} */ fields,opts){
  const {lay,channels:C,sampleRate:sr}=an,M=lay.frames;
  const warpNames=['dy','dx',...LIFT_FIELD_NAMES].filter(n=>fields[n]?.[0]);if(!warpNames.length)return null;
  const act=(arr,/** @type {number} */ m)=>{const o=m*ROWS;for(let r=0;r<ROWS;r++)if(arr[o+r]!==0)return true;return false};
  let m0=-1,m1=-1;for(let m=0;m<M;m++){if(taper(lay,m)<=0)continue;let on=false;for(const n of warpNames){for(const f of fields[n])if(f&&act(f,m)){on=true;break}if(on)break}if(on){if(m0<0)m0=m;m1=m}}
  if(m0<0)return null;
  const names=['gain','dy','dx',...LIFT_FIELD_NAMES,'lv','pin'].filter(n=>fields[n]?.[0]),f8={};
  // Decimating the edit grid would drop short strokes and shift attack resets. Use the
  // longer hop only for a time-invariant pitch map on material without detected attacks.
  const HOP8=bassHop(an,fields,names,opts),scale8=HOP8/HOP,invScale8=1/scale8;
  let _bassCore=bassCores.get(HOP8);
  if(!_bassCore){_bassCore=makeSpectralPaintCore({N:4*N,HOP:HOP8});bassCores.set(HOP8,_bassCore)}
  const H8=_bassCore.N,shift6=(H8-N)/2/HOP;if(shift6!==Math.round(shift6))return null;
  /* the 8192 range: the edited columns ± 2 windows, on the hop grid of the session, at most BASS_MAX_SEC (from the first edit) */
  const cOf=(/** @type {number} */ m)=>lay.first+m*HOP+N/2;
  let a1=Math.max(an.a,an.a+HOP*Math.floor((cOf(m0)-2*H8-an.a)/HOP)),b1=Math.min(an.b,cOf(m1)+2*H8);
  if(b1-a1>BASS_MAX_SEC*sr)b1=a1+Math.round(BASS_MAX_SEC*sr);if(b1-a1<2*H8)return null;
  const lowW=(n,/** @type {number} */ k)=>{const f=k*sr/n,lo=BASS_FC-BASS_W/2,hi=BASS_FC+BASS_W/2;return f<=lo?1:f>=hi?0:.5+.5*Math.cos(Math.PI*(f-lo)/(hi-lo))};
  const kTop=n=>Math.min(n/2+1,Math.ceil((BASS_FC+BASS_W/2+150)*n/sr)+1);
  const k2=kTop(N),H2=new Float64Array(k2);for(let k=0;k<k2;k++)H2[k]=lowW(N,k);
  const k8=kTop(H8),Hb=new Float64Array(k8);for(let k=0;k<k8;k++)Hb[k]=lowW(H8,k);
  const key=a1+':'+b1+':'+HOP8;let an8=an._bass8&&an._bass8.key===key?an._bass8.an:null;
  if(!an8){an8=_bassCore.analyze(an.excerpt,sr,a1,b1);an._bass8={key,an:an8}}
  const lay8=an8.lay,M8=lay8.frames,baseOff=(a1-an.a)/HOP-shift6,colOf=(/** @type {number} */ m8)=>m8*scale8+baseOff;
  /* weight of the exchange per 2048 column = the 8192 core's own edge taper there (0 outside its range) */
  const beta=new Float32Array(M);
  for(let m=0;m<M;m++){
   const m8f=(m-baseOff)*invScale8;
   if(m8f<lay8.inFirst||m8f>lay8.inLast)continue;
   beta[m]=clamp(Math.min(m8f-lay8.inFirst+1,lay8.inLast-m8f+1)/(TAPER+1),0,1);
  }
  const isTime=(/** @type {string} */ n)=>n==='dx'||n==='lx'||n==='lx1'||n==='lx2'||n==='lx3';
  for(const n of names){
   const sc=isTime(n)?invScale8:1,def=FIELD_DEFAULTS[n]||0;
   f8[n]=fields[n].map(src=>{
    const d=new Float32Array(M8*ROWS);if(def)d.fill(def);
    for(let m8=0;m8<M8;m8++){
     const m=colOf(m8);
     if(m<0||m>=M)continue;
     const oS=m*ROWS,oD=m8*ROWS;
     if(sc===1)d.set(src.subarray(oS,oS+ROWS),oD);
     else for(let r=0;r<ROWS;r++)d[oD+r]=src[oS+r]*sc;
    }
    return d;
   });
  }
  const main=render(an,fields,{...opts,bass:false,_hp:{H:H2,beta,fc:BASS_FC}});
  const RISE2=opts.onsetReset===false?null:frameRise(an),ratio=N/H8,mag2=(c,/** @type {number} */ m,/** @type {number} */ j)=>{const sp=an.spec[c],o=m*K+j;return Math.hypot(sp.re[o],sp.im[o])};
  const resetRef={ok:(c,f8,j8)=>{if(!RISE2)return false;const m=colOf(f8),j=Math.round(j8*ratio);if(m<4||m>=M||j<1||j>=K-1)return false;return !!RISE2[m]&&mag2(c,m,j)>2*mag2(c,m-4,j)}};
  let /** @type {Uint8Array | null} */ rise8=null;if(RISE2){rise8=new Uint8Array(M8);for(let m8=0;m8<M8;m8++){const m=colOf(m8)+shift6;if(m>=0&&m<M)rise8[m8]=RISE2[m]}}
  const low=_bassCore.render(an8,f8,{ipdLock:opts.ipdLock,engine:'phase-warp',bass:false,highBand:false,stn:opts.stn,formantLock:opts.formantLock,crossMode:opts.crossMode,onsetReset:opts.onsetReset,attackLock:opts.attackLock,exactTime:opts.exactTime,gridPhase:opts.gridPhase,_rise:rise8,_resetRef:resetRef,_diffBand:{H:Hb,fc:BASS_FC},_tauOf:m8=>{const m=colOf(m8);return m>=0&&m<M?taper(lay,m):0}});
  const o=a1-an.a;let peak=0,nonFinite=main.nonFinite;
  for(let c=0;c<C;c++){const y=main.channels[c],d=low.channels[c];for(let t=0;t<d.length;t++){const v=y[o+t]+d[t];if(Number.isFinite(v))y[o+t]=v;else nonFinite++}for(let t=0;t<y.length;t++){const av=Math.abs(y[t]);if(av>peak)peak=av}}
  return {channels:main.channels,peak,nonFinite,bass:{a:a1,b:b1}};
 }
 /* MORPH-HIGH-01: crisp 512-window high-frequency differential pass (4x finer time resolution: 10.6 ms vs 43 ms at 48 kHz)
    when a time warp (dx / lx / lx1..3) is active above 3.2 kHz. Mirrors MORPH-BASS-01 so high transients in 2D spectral
    time-stretching stay sharp without pre-echo while untouched cells remain bit-exact. */
 const HIGH_FC=4500,HIGH_W=2000,HIGH_MAX_SEC=30;
 let _highCore=null;
 function highCorrected(/** @type {SpectralAnalysis} */ an,/** @type {WarpFields} */ fields,opts){
  const {lay,channels:C,sampleRate:sr}=an,M=lay.frames;
  if(N<2048||HOP<512||sr<22050)return null;
  const timeNames=['dx','lx','lx1','lx2','lx3'].filter(n=>fields[n]?.[0]);if(!timeNames.length)return null;
  const rMin=clamp(Math.floor(hzToU(3200,sr)*(ROWS-1)),0,ROWS-1);
  const actHi=(arr,/** @type {number} */ m)=>{const o=m*ROWS;for(let r=rMin;r<ROWS;r++)if(arr[o+r]!==0)return true;return false};
  let m0=-1,m1=-1;for(let m=0;m<M;m++){if(taper(lay,m)<=0)continue;let on=false;for(const n of timeNames){for(const f of fields[n])if(f&&actHi(f,m)){on=true;break}if(on)break}if(on){if(m0<0)m0=m;m1=m}}
  if(m0<0)return null;
  if(!_highCore)_highCore=makeSpectralPaintCore({N:N>>2,HOP:HOP>>2});
  const N5=_highCore.N,H5=_highCore.HOP,scale=HOP/H5;
  const cOf=(/** @type {number} */ m)=>lay.first+m*HOP+N/2;
  let a1=Math.max(an.a,an.a+HOP*Math.floor((cOf(m0)-2*N-an.a)/HOP)),b1=Math.min(an.b,cOf(m1)+2*N);
  if(b1-a1>HIGH_MAX_SEC*sr)b1=a1+Math.round(HIGH_MAX_SEC*sr);if(b1-a1<2*N)return null;
  const key=a1+':'+b1;let an5=an._high5&&an._high5.key===key?an._high5.an:null;
  if(!an5){an5=_highCore.analyze(an.excerpt,sr,a1,b1);an._high5={key,an:an5}}
  const lay5=an5.lay,M5=lay5.frames;
  const mfOf=(/** @type {number} */ m5)=>(lay5.first+m5*H5+N5/2-(lay.first+N/2))/HOP;
  const beta=new Float32Array(M);
  for(let m=0;m<M;m++){
   const cPos=cOf(m),m5f=(cPos-(lay5.first+N5/2))/H5,m5=Math.round(m5f);
   if(m5>=0&&m5<M5)beta[m]=taper(lay5,m5);
  }
  const names=['gain','dy','dx',...LIFT_FIELD_NAMES,'lv','pin'].filter(n=>fields[n]?.[0]),f5={};
  const isTime=(/** @type {string} */ n)=>n==='dx'||n==='lx'||n==='lx1'||n==='lx2'||n==='lx3';
  for(const n of names){
   const sc=isTime(n)?scale:1,def=FIELD_DEFAULTS[n]||0;
   f5[n]=fields[n].map(src=>{
    const d=new Float32Array(M5*ROWS);if(def)d.fill(def);
    for(let m5=0;m5<M5;m5++){
     const mf=mfOf(m5),mA=Math.floor(mf),mB=mA+1,fr=mf-mA;
     if(mA<0||mA>=M)continue;
     const oD=m5*ROWS,oA=mA*ROWS,oB=(mB<M?mB:mA)*ROWS;
     if(fr<1e-4||mB>=M){for(let r=0;r<ROWS;r++)d[oD+r]=src[oA+r]*sc}
     else{const om=1-fr;for(let r=0;r<ROWS;r++)d[oD+r]=(src[oA+r]*om+src[oB+r]*fr)*sc}
    }
    return d;
   });
  }
  const hiW=(n,/** @type {number} */ k)=>{const f=k*sr/n,lo=HIGH_FC-HIGH_W/2,hi=HIGH_FC+HIGH_W/2;return f<=lo?0:f>=hi?1:.5-.5*Math.cos(Math.PI*(f-lo)/(hi-lo))};
  const H2=new Float64Array(K);for(let k=0;k<K;k++)H2[k]=hiW(N,k);
  const K5=N5/2+1,H5w=new Float64Array(K5);for(let k=0;k<K5;k++)H5w[k]=hiW(N5,k);
  const main=render(an,fields,{...opts,highBand:false,_lp:{H:H2,beta,fc:HIGH_FC}});
  const high=_highCore.render(an5,f5,{ipdLock:opts.ipdLock,engine:'phase-warp',bass:false,highBand:false,stn:opts.stn,formantLock:opts.formantLock,crossMode:opts.crossMode,onsetReset:opts.onsetReset,attackLock:opts.attackLock,exactTime:opts.exactTime,_diffHigh:{H:H5w,fc:HIGH_FC},_tauOf:m5=>{const m=Math.round(mfOf(m5));return m>=0&&m<M?taper(lay,m):0}});
  const o=a1-an.a;let peak=0,nonFinite=main.nonFinite;
  for(let c=0;c<C;c++){const y=main.channels[c],d=high.channels[c];for(let t=0;t<d.length;t++){const v=y[o+t]+d[t];if(Number.isFinite(v))y[o+t]=v;else nonFinite++}for(let t=0;t<y.length;t++){const av=Math.abs(y[t]);if(av>peak)peak=av}}
  return {channels:main.channels,peak,nonFinite,high:{a:a1,b:b1}};
 }
 /** frames whose high-weighted energy (L + R) rises steeply (attacks, cached) */
 function frameRise(/** @type {SpectralAnalysis} */ an){
  if(an._rise)return an._rise;const {lay,spec,channels:C}=an,M=lay.frames,E=new Float64Array(M);let mx=0;
  for(let m=0;m<M;m++){const o=m*K;let e=0;for(let c=0;c<C;c++){const r=spec[c].re,i=spec[c].im;for(let k=1;k<K;k++)e+=(r[o+k]*r[o+k]+i[o+k]*i[o+k])*k}E[m]=e;if(e>mx)mx=e}
  /* an attack rises STEEPLY: ≥ 4 dB within one hop where it starts (a tremolo or a swell rises 6 dB per window, but not that fast);
     the following frames count while the energy keeps rising and stays 6 dB over one window before */
  const R=new Uint8Array(M);for(let m=4;m<M;m++){const up=E[m]>4*E[m-4]&&E[m]>mx*1e-8;R[m]=up&&(E[m]>2.5*E[m-1]||R[m-1]&&E[m]>=E[m-1])?1:0}
  return an._rise=R;
 }
 /** What the phase warp remembers per channel and bin (sf = source frame of the bin: a time morph reads another frame). */
 const warpState=()=>({ovm:new Int32Array(K).fill(-9),ovp:new Float64Array(K),ph:new Float64Array(K),warped:new Uint8Array(K),was:new Uint8Array(K),mag:new Float64Array(K),om:new Float64Array(K),src:new Int32Array(K),sf:new Int32Array(K),yr:new Float64Array(K),yi:new Float64Array(K),de:new Float64Array(K),dt:new Float64Array(K),prevDt:new Float64Array(K),ge:new Float64Array(K),os:new Float64Array(K),ks:new Float64Array(K),rf:new Float64Array(K),argNow:new Float64Array(K),argPrev:new Float64Array(K),magNow:new Float64Array(K),magPrev:new Float64Array(K),haveNow:-1,havePrev:-1,lastM:-2,lp:new Float64Array(K),off:new Float64Array(K),lk:new Int32Array(K),rz:new Int32Array(K).fill(-1e9)});
 function render(/** @type {SpectralAnalysis} */ an,/** @type {WarpFields} */ fields,opts={}){
  if(opts.highBand===true&&!opts._diffBand&&!opts._diffHigh&&opts.engine!=='painterly'&&N>=2048&&an.excerpt){const r=highCorrected(an,fields,opts);if(r)return r}
  if(opts.bass!==false&&!opts._diffBand&&!opts._diffHigh&&opts.engine!=='painterly'&&N<4096&&an.excerpt){const r=bassCorrected(an,fields,opts);if(r)return r}
  const {lay,spec,channels:C,sampleRate:sr}=an,M=lay.frames,len=an.b-an.a,ax=axis(sr);
  const HPX=opts._hp||null,LPX=opts._lp||null,DIFF=opts._diffBand||null,DHI=opts._diffHigh||null,tauOf=opts._tauOf||null,RISE=opts.onsetReset===false?null:(opts._rise||frameRise(an));
  /* the bass core decides its attack resets with the main core's analysis (same frames, same criterion at the same frequency): both
     paths of a partial in the crossover band then restart at the same moment and stay phase-coherent (no level dip where they overlap) */
  const RREF=opts._resetRef||null;
  /* the bass pass needs only its low bins (KL); source phases are cached up to PK, beyond that read directly */
  const KL=DIFF?Math.min(K,DIFF.H.length+16):K,PK=DIFF?Math.min(K,4*KL):K;
  /* MORPH-TIME-01: a time warp reads its source at the EXACT (fractional) position m − dx, quantised to HOP/8 — not at the nearest
     frame. Such a position is analysed on demand (the window at pos and at pos − HOP, the pair the phase advance is measured over) and
     kept as a "virtual frame" (id ≥ M; id − 1 is its partner at pos − HOP). A stretch no longer repeats / skips whole frames (no
     stepping, no frame stutter), and the frequency of every bin comes from an exact HOP pair. */
  const EXC=an.excerpt&&opts.exactTime!==false?an.excerpt:null,QS=HOP/8,cen0=lay.first+N/2,VK=PK;
  const VMAX=EXC?Math.max(16,Math.min(1024,Math.floor(4e6/(VK*C))))&~1:0;
  const VRE=[],VIM=[];if(VMAX)for(let c=0;c<C;c++){VRE.push(new Float32Array(VMAX*VK));VIM.push(new Float32Array(VMAX*VK))}
  const vReal=new Int32Array(VMAX),vKey=new Float64Array(VMAX),vmap=new Map(),VBUD=16,vFrameKeys=[],HQ=HOP/QS;let vUsed=0,vLastKey=NaN,vLastId=-1,vNew=0;
  const vAnalyse=(/** @type {number} */ pos,v)=>{const ch=EXC.channels,L0=ch[0],R0=C>1?ch[1]:null,len0=L0.length,s0=pos-N/2-EXC.start;
   for(let i=0;i<N;i++){const t=s0+i,ok=t>=0&&t<len0;re[i]=ok?L0[t]*win[i]:0;im[i]=ok&&R0?R0[t]*win[i]:0}
   fft();const o=v*VK;
   for(let k=0;k<VK;k++){const j=(N-k)&(N-1),zr=re[k],zi=im[k],wr=re[j],wi=im[j];VRE[0][o+k]=(zr+wr)/2;VIM[0][o+k]=(zi-wi)/2;if(R0){VRE[1][o+k]=(zi+wi)/2;VIM[1][o+k]=-(zr-wr)/2}}
   vReal[v]=clamp(Math.round((pos-cen0)/HOP),0,M-1)};
  /* the pair a bin's phase advance is measured over: a virtual frame whose position − HOP is analysed too (rate 1: a pure shift, an
     attack lock) uses that exact pair; otherwise the grid pair around it gives the frequency (the magnitude / phase stay exact) */
  const pairA=f=>{if(f<M)return f;const p=vmap.get(vKey[f-M]-HQ);return p!==undefined?f:vReal[f-M]};
  const pairB=f=>{if(f<M)return f-1;const p=vmap.get(vKey[f-M]-HQ);return p!==undefined?M+p:vReal[f-M]-1};
  /** source frame id for a source centre position: a real frame where pos sits on the grid, else a virtual one (or the nearest real) */
  const srcFrame=(/** @type {number} */ pos)=>{const fi=(pos-cen0)/HOP,ri=clamp(Math.round(fi),0,M-1);if(!VMAX||Math.abs(fi-Math.round(fi))*HOP<QS/2)return ri;
   const key=Math.round(pos/QS);if(key===vLastKey)return vLastId;let v=vmap.get(key);
   if(v===undefined){
    /* budget: at most VBUD new positions per frame (a brush whose time shift differs in every row would otherwise cost hundreds of
       FFTs per frame) — beyond it the nearest position already analysed in this frame, or the nearest grid frame, stands in */
    if(vUsed+1>VMAX||vNew>=VBUD){let bk=NaN,bd=Math.abs(fi-Math.round(fi))*HOP/QS;for(const q of vFrameKeys){const d=Math.abs(q-key);if(d<bd){bd=d;bk=q}}return Number.isNaN(bk)?ri:M+vmap.get(bk)}
    v=vUsed++;vNew++;vAnalyse(key*QS,v);vKey[v]=key;vmap.set(key,v)}
   if(!vFrameKeys.includes(key))vFrameKeys.push(key);
   vLastKey=key;vLastId=M+v;return M+v};
  const realOf=f=>f<M?f:vReal[f-M];
  /* MORPH-LOCK-01: while an attack passes through the window, a time-warped bin reads its source at rate 1 (NH frames: the attack is a
     copy, not stretched into several flams); afterwards its position eases back onto the painted map (never backwards) */
  const NH=N/HOP+1,LOCK=!!RISE&&opts.attackLock!==false;
  const ipd=!!opts.ipdLock&&C===2;
  const acc=[];for(let c=0;c<C;c++)acc.push(new Float64Array(len));const wsum=new Float64Array(len);
  // per channel state of the warped bins (sf = source frame of the bin: time morph reads another frame)
  const st=Array.from({length:C},warpState);
  // source phases & magnitudes of a whole frame, computed once per frame and channel when a warp needs them (the previous frame is kept)
  const phases=(/** @type {ReturnType<typeof warpState>} */ S,/** @type {ComplexSpectrum} */ s,/** @type {number} */ m)=>{
   if(S.haveNow===m)return;
   const sRe=s.re,sIm=s.im;
   if(S.haveNow===m-1&&m>0){
    const tA=S.argPrev;S.argPrev=S.argNow;S.argNow=tA;
    const tM=S.magPrev;S.magPrev=S.magNow;S.magNow=tM;
    S.havePrev=m-1;
   }else if(m>0&&S.havePrev!==m-1){
    const o=(m-1)*K,aP=S.argPrev,mP=S.magPrev;
    for(let k=0;k<PK;k++){const r=sRe[o+k],i=sIm[o+k];aP[k]=Math.atan2(i,r);mP[k]=Math.sqrt(r*r+i*i)}
    S.havePrev=m-1;
   }
   const o=m*K,aN=S.argNow,mN=S.magNow;
   for(let k=0;k<PK;k++){const r=sRe[o+k],i=sIm[o+k];aN[k]=Math.atan2(i,r);mN[k]=Math.sqrt(r*r+i*i)}
   S.haveNow=m;
  };
  const wlPeaks=new Int32Array(K),wlBound=new Int32Array(K),wlCorr=new Int32Array(K),wlPh0=new Float64Array(K),wlJp0=new Int32Array(K),wlFp0=new Int32Array(K),wlRegLo=new Int32Array(K),wlRegHi=new Int32Array(K);
  const hasDx=!!fields.dx;
  /** shapes the frame's spectrum (S.yr / S.yi) of channel c with the optional fields; true when it changed anything */
  const postShape=(/** @type {number} */ c,/** @type {number} */ m,/** @type {number} */ tau,/** @type {number} */ fo)=>{
   const S=st[c],Q=post[c],act={};let any=false;
   if(tau>0)for(const n in OPT)if(has(n)&&colActive(fields[n][c],m,OPT[n])){act[n]=true;any=true}
   if(Q.frz){/* freeze: the instantaneous frequency of the incoming spectrum is tracked every frame; holds release where the field is 0 */
    const Z=Q.frz,t=Z.prev;Z.prev=Z.arg;Z.arg=t;for(let k=0;k<K;k++)Z.arg[k]=Math.atan2(S.yi[k],S.yr[k]);Z.cont=Z.last===m-1;Z.last=m;
    if(!act.freeze)Z.on.fill(0);
   }
   const smearTail=Q.ring&&Q.live>0;
   if(!any&&!smearTail){if(Q.prev)for(let k=0;k<K;k++){const r=S.yr[k],i=S.yi[k];Q.prev[k]=Math.sqrt(r*r+i*i)}if(Q.ring){const slot=m%DLY,rg=Q.ring[slot],ec=Q.echo[slot];for(let k=0;k<K;k++){const r=S.yr[k],i=S.yi[k];rg[k]=Math.sqrt(r*r+i*i);ec[k]=0}}return false}
   const mag=Q.mag,ph=Q.ph;let peak=1e-12;
   for(let k=0;k<K;k++){const r=S.yr[k],i=S.yi[k];mag[k]=Math.sqrt(r*r+i*i);ph[k]=Math.atan2(i,r);if(mag[k]>peak)peak=mag[k]}
   const val=(/** @type {string} */ n,/** @type {number} */ k)=>sampleField(fields[n][c],fo,k)*tau;
   if(act.dodge)for(let k=0;k<K;k++){const d=val('dodge',k);if(d)mag[k]*=Math.pow(10,d*12*Math.sqrt(mag[k]/peak)/20)}
   /* gate > 0: quiet bins (below the frame peak − (60 − 50·g) dB) are pushed down; gate < 0 (Alt, like the Forge's Restore): they are lifted */
   if(act.gate)for(let k=0;k<K;k++){const g=val('gate',k);if(!g)continue;const a=Math.abs(g);if(mag[k]<peak*Math.pow(10,-(60-50*a)/20))mag[k]*=g>0?1-g:1+a*3}
   if(act.blur){const src=Q.blurSrc||(Q.blurSrc=new Float64Array(K));src.set(mag);for(let k=0;k<K;k++){const b=val('blur',k);if(!b)continue;let a=0,n=0;for(let d=-2;d<=2;d++){const j=k+d;if(j>=0&&j<K){a+=src[j];n++}}if(Q.prev){a+=2*Q.prev[k];n+=2}mag[k]=Math.max(0,src[k]+b*(a/n-src[k]))}}
   if(Q.prev)Q.prev.set(mag);
   let er=null,ei=null;
   if(Q.ring){
    const slot=m%DLY,old=Q.ring[slot],oldE=Q.echo[slot];er=Q.er||(Q.er=new Float64Array(K));ei=Q.ei||(Q.ei=new Float64Array(K));er.fill(0);ei.fill(0);let alive=0;
    for(let k=0;k<K;k++){const sm=act.smear?val('smear',k):0,e=(sm>0?sm*old[k]:0)+oldE[k]*ECHO;oldE[k]=e>1e-9*peak?e:0;if(oldE[k]){alive=1;const a=(hash(m,k,c+7)-.5)*TAU;er[k]=oldE[k]*Math.cos(a);ei[k]=oldE[k]*Math.sin(a)}old[k]=mag[k]}
    Q.live=alive?DLY*8:Math.max(0,Q.live-1);
   }
   /* phase > 0: whisper (the phase is scattered every frame: same envelope, no pitch); phase < 0: robot (the phase is pulled to 0 every frame) */
   if(act.phase)for(let k=1;k<K-1;k++){const v=val('phase',k);if(!v)continue;if(v>0){ph[k]+=v*(hash(m,k,c+19)-.5)*TAU;mag[k]*=Math.pow(1.93,v)}/* scattered frames add up incoherently: −5.7 dB made up */else ph[k]=wrap(ph[k])*(1+v)}
   for(let k=0;k<K;k++){let r=mag[k]*Math.cos(ph[k]),i=mag[k]*Math.sin(ph[k]);if(er){r+=er[k];i+=ei[k]}S.yr[k]=r;S.yi[k]=i}
   /* freeze: where the field sets in, each bin keeps the magnitude of that moment and runs on with its own measured frequency */
   if(act.freeze){const Z=Q.frz;for(let k=1;k<K-1;k++){const f=Math.min(1,val('freeze',k));if(f<=0){Z.on[k]=0;continue}
    if(!Z.on[k]){const wb=TAU*k/N;Z.on[k]=1;Z.held[k]=mag[k];Z.hp[k]=Z.arg[k];Z.om[k]=Z.cont?wb+wrap(Z.arg[k]-Z.prev[k]-wb*HOP)/HOP:wb}else Z.hp[k]+=Z.om[k]*HOP;
    const h=Z.held[k];S.yr[k]=S.yr[k]*(1-f)+f*h*Math.cos(Z.hp[k]);S.yi[k]=S.yi[k]*(1-f)+f*h*Math.sin(Z.hp[k])}}
   if(act.add)addEnergy(c,m,tau,fo);else if(addSt[c])addSt[c].peaks=[];
   return true;
  };
  /* optional fields (created only when a tool needs them): add (painted energy, 1 = −18 dBFS sine per bin) + grain (1 tonal … 0 noise),
     blur (+ smooth / − sharpen), gate (threshold strength), smear (delay echoes), dodge (+ brighten / − darken the loud parts) */
  const fxSlots=Object.keys(fields).filter(n=>n.startsWith('fx:')&&opts.wets?.[n.slice(3)]&&fields[n]?.[0]).map(n=>[n,opts.wets[n.slice(3)]]);
  /* Donor brush: 'dn:<slot>:<mode>' weaves a donor's timbre into the Rich Carrier's analyzed voice skeleton
     using the Spectral Forge Sound Material · Motion / Klanggestalt peak-locked Phase-Vocoder transport:
     - Each active Carrier voice (melody, chord, counter-moving glissando) independently transports the donor's
       complete complex spectrum by q = carrierF0 / donorRefHz with continuous trapezoidal phase integration
       (old.angle + π*(old.target + target)*HOP/sr) and zero-phase-aligned fractional lobe shifts.
     - Continuous lines sustain elastically through the donor's sustain core; broken lines re-trigger its attack.
     - Modes:
       fuse Timbre Weave (default) — Carrier drives pitch, polyphony & dynamics; Donor gives full phase-coherent timbre
       res  Resonance — carrier keeps its partials and time, its spectral envelope moves towards the donor's formants
       tex  Texture   — carrier's spectral envelope filled with the donor's phase-coherent transposed fine structure
       mor  Morph     — log-magnitude morph towards the transposed donor spectrum (level-matched), carrier phase
       rep  Replace   — phase-coherent donor transport takes over with the donor's own dynamics (level-matched)
       mot  Motion    — donor's band loudness contour (rhythm / dynamics, relative to its mean) imposed on the carrier */
  const DN_MODES=['fuse','res','tex','mor','rep','mot','pulse'];
  const donorSlots=[];if(opts.donors)for(const [slot,cfg] of Object.entries(opts.donors)){if(!cfg?.data)continue;const modes=DN_MODES.map(md=>[md,fields['dn:'+slot+':'+md]]).filter(x=>x[1]?.[0]);if(modes.length)donorSlots.push({slot,cfg,modes})}
  const dnPV={},dnEnvC=[],dnMag=new Float64Array(K),dnPaintW=new Float64Array(K),dnTmpEnv=new Float64Array(ROWS);
  const dnSumRe=new Float64Array(K),dnSumIm=new Float64Array(K),dnSumRepRe=new Float64Array(K),dnSumRepIm=new Float64Array(K);
  const dnSumTexRe=new Float64Array(K),dnSumTexIm=new Float64Array(K),dnRawRe=new Float64Array(K),dnRawIm=new Float64Array(K);
  const dnTexMag=new Float64Array(K),dnTexEnv=new Float64Array(ROWS),dnTexRe=new Float64Array(K),dnTexIm=new Float64Array(K),dnResG=new Float64Array(K);
  const dnVRe=new Float64Array(K),dnVIm=new Float64Array(K),dnBinClaim=new Float64Array(K);
  const dnMemo=new Map(),dnMemoPool=[];let dnMemoUsed=0,dnMemoFrame=-1;
  const axRow=ax.row,axRow0=ax.row0,axRow1=ax.row1,axRowF=ax.rowF;
  const envAt=(/** @type {Float64Array} */ rows,/** @type {number} */ k)=>{const f=axRowF[k];return rows[axRow0[k]]*(1-f)+rows[axRow1[k]]*f};
  const rowOfBinF=(/** @type {number} */ xk)=>{if(xk<=1)return axRow[1];if(xk>=K-1)return axRow[K-1];const bi=xk|0,bf=xk-bi;return axRow[bi]+(axRow[bi+1]-axRow[bi])*bf};
  /* seamless elastic frame mapping over a donor's analyzed structure (activeStart..attackEnd..susStart..susEnd..activeEnd).
     Returns {fA, fB, mix} so any note duration (short staccato or long drone) stretches smoothly without jump clicks or silent loops. */
  const elasticMap=(D,/** @type {number} */ age,/** @type {number} */ noteLen,timing)=>{
   const F=D.F,S=D.struct||{activeStart:0,attackEnd:Math.min(F-1,Math.max(0,Math.floor(F*.2))),susStart:Math.min(F-1,Math.max(0,Math.floor(F*.2))),susEnd:F-1,activeEnd:F-1};
   const a0=clamp(S.activeStart|0,0,F-1),a1=clamp(S.attackEnd|0,a0,F-1),s0=clamp(S.susStart|0,a0,F-1),s1=clamp(S.susEnd|0,s0,F-1),e1=clamp(S.activeEnd|0,s1,F-1);
   const pingPong=(/** @type {number} */ pos,/** @type {number} */ lo,/** @type {number} */ hi)=>{
    const span=hi-lo;if(span<=0)return {fA:lo,fB:lo,mix:0};
    const cyc=span*2,p=((pos%cyc)+cyc)%cyc,tri=p<=span?p:cyc-p;
    const fA=clamp(lo+Math.floor(tri),lo,hi),fB=clamp(fA+1,lo,hi),t=tri-Math.floor(tri);
    return {fA,fB,mix:t*t*(3-2*t)};
   };
   if(timing==='loop')return pingPong(age,a0,e1);
   const atkLen=Math.max(1,a1-a0),nLen=noteLen>0?noteLen:0;
   /* Release easing: when the carrier note is nearing its end and the donor has a real tail after sustain */
   const relLen=e1-s1;
   if(nLen>=atkLen+6&&relLen>=2&&age>=nLen-Math.min(relLen,Math.floor(nLen*.25))){
    const remSpan=Math.max(1,Math.min(relLen,Math.floor(nLen*.25)));
    const u=clamp((age-(nLen-remSpan))/remSpan,0,1),pos=s1+u*relLen;
    const fA=clamp(Math.floor(pos),s1,e1),fB=clamp(fA+1,s1,e1),t=pos-fA;
    return {fA,fB,mix:t*t*(3-2*t)};
   }
   /* Attack phase: lock donor's true attack to carrier note onset (compressing proportionally on very short carrier notes) */
   const effAtk=nLen>0&&nLen<atkLen*2?Math.max(1,nLen*.45):atkLen;
   if(age<effAtk){
    const u=clamp(age/effAtk,0,1),pos=a0+u*(s0-a0);
    const fA=clamp(Math.floor(pos),a0,s0),fB=clamp(fA+1,a0,s0),t=pos-fA;
    return {fA,fB,mix:t*t*(3-2*t)};
   }
   /* Sustain core: stretch smoothly across the donor's spectrally stable sustain region via cosine ping-pong */
   const susAge=age-effAtk,susSpan=Math.max(1,s1-s0);
   const stretch=nLen>effAtk+2?clamp(susSpan/Math.max(susSpan,nLen-effAtk),.35,1.25):1;
   return pingPong(susAge*stretch,s0,s1);
  };
  /* Synthesizes ONE voice's full complex Donor spectrum (outRe, outIm) at transposition ratio q via Forge-grade
     peak-locked Phase-Vocoder transport (zero-phase-aligned fractional lobe shifts + trapezoidal phase integration). */
  const synthDonorVoice=(D,mp,/** @type {boolean} */ timed,/** @type {number} */ q,/** @type {boolean} */ recipe,vState,/** @type {number} */ mNow,/** @type {Float64Array} */ outRe,/** @type {Float64Array} */ outIm,/** @type {Float64Array | null} */ rawRe=null,/** @type {Float64Array | null} */ rawIm=null)=>{
   outRe.fill(0);outIm.fill(0);if(rawRe){rawRe.fill(0);/** @type {Float64Array} */ (rawIm).fill(0)}
   const fA=mp.fA,fB=mp.fB,mix=mp.mix,omMix=1-mix,fSrc=mix<.5?fA:fB;
   const peaks=timed?(D.peaks?.[fSrc]||[]):(D.avgPeaks||[]);
   const continuous=vState.lastM===mNow-1&&vState.peaks.length>0;
   const oldPeaks=continuous?vState.peaks:[];
   for(let i=0;i<oldPeaks.length;i++)oldPeaks[i].used=false;
   const curPeaks=[];
   let oldIdx=0;
   const hopPiSr=Math.PI*HOP/sr,binHz2=ax.binHz*2;
   for(let i=0;i<peaks.length;i++){
    const pk=peaks[i],hz=pk.hz,target=hz*q;
    let old=null,dist=Infinity;
    const tol=binHz2+hz*.035;
    while(oldIdx<oldPeaks.length&&oldPeaks[oldIdx].hz<hz-tol)oldIdx++;
    for(let oi=oldIdx;oi<oldPeaks.length&&oldPeaks[oi].hz<=hz+tol;oi++){
     const op=oldPeaks[oi];if(op.used)continue;
     const d=Math.abs(op.hz-hz);if(d<dist){dist=d;old=op}
    }
    if(old)old.used=true;
    const angle=old?wrap(old.angle+(old.target+target)*hopPiSr):pk.az;
    curPeaks.push({bin:pk.b,hz,target,angle,azOrig:pk.az,used:false});
   }
   vState.peaks=curPeaks;vState.lastM=mNow;
   if(!curPeaks.length)return 0;
   const hasB=timed&&mix>1e-4&&fB!==fA;
   const magArr=timed?D.mag:D.avgMag,magOffA=timed?fA*K:0,magOffB=hasB?fB*K:0;
   const angArr=timed?D.angZp:D.avgAngZp,angOff=timed?fSrc*K:0;
   const doFormant=!recipe;
   let fEnv=null;
   if(doFormant){
    const envArr=timed?D.env:D.avgEnv,envOffA=timed?fA*ROWS:0,envOffB=hasB?fB*ROWS:0;
    if(hasB){for(let r=0;r<ROWS;r++)dnTmpEnv[r]=envArr[envOffA+r]*omMix+envArr[envOffB+r]*mix;fEnv=dnTmpEnv}
    else if(timed){for(let r=0;r<ROWS;r++)dnTmpEnv[r]=envArr[envOffA+r];fEnv=dnTmpEnv}
    else fEnv=envArr;
   }
   const invBinHz=1/ax.binHz,pLen=curPeaks.length;
   for(let j=1,pi=0;j<K-1;j++){
    while(pi+1<pLen&&Math.abs(curPeaks[pi+1].bin-j)<Math.abs(curPeaks[pi].bin-j))pi++;
    const pk=curPeaks[pi];
    const dest=pk.target*invBinHz+(j-pk.bin);
    if(dest<1||dest>=K-2)continue;
    let amp=hasB?magArr[magOffA+j]*omMix+magArr[magOffB+j]*mix:magArr[magOffA+j];
    if(amp<=1e-12)continue;
    const rawAmp=amp;
    if(doFormant){
     const frS=axRowF[j],eSrc=fEnv[axRow0[j]]*(1-frS)+fEnv[axRow1[j]]*frS;
     const di=dest|0,df=dest-di,rpD=axRow[di]+(axRow[di+1]-axRow[di])*df,r0D=rpD|0,r1D=r0D<ROWS-1?r0D+1:r0D,frD=rpD-r0D;
     const eDst=fEnv[r0D]*(1-frD)+fEnv[r1D]*frD;
     amp*=Math.exp(clamp((eDst-eSrc)*.96,-2.77,2.77));
    }
    const phZ=pk.angle+angArr[angOff+j]-pk.azOrig;
    const dr=amp*Math.cos(phZ),di=amp*Math.sin(phZ);
    const a=dest|0,fr=dest-a,omfr=1-fr,sA=(a&1)?-1:1;
    /* Restore causal-window alternating bin sign (-1)^a so fractional bin splits add constructively at window center */
    outRe[a]+=sA*dr*omfr;outIm[a]+=sA*di*omfr;
    outRe[a+1]-=sA*dr*fr;outIm[a+1]-=sA*di*fr;
    // Texture needs the original transposed fine structure, not the formant-shaped spectrum.
    if(rawRe){const rr=rawAmp*Math.cos(phZ),ri=rawAmp*Math.sin(phZ);
     rawRe[a]+=sA*rr*omfr;/** @type {Float64Array} */ (rawIm)[a]+=sA*ri*omfr;rawRe[a+1]-=sA*rr*fr;/** @type {Float64Array} */ (rawIm)[a+1]-=sA*ri*fr;
    }
   }
   let energy=0;
   for(let k=1;k<K-1;k++){const vr=outRe[k],vi=outIm[k];energy+=vr*vr+vi*vi}
   return energy;
  };
  /* Stereo-aware wrapper around synthDonorVoice: on C > 1, channel 0 writes into a reused pool buffer and caches it for channel 1;
     channel 1 skips synthesis completely when its voice state is synchronized with channel 0 and parameters match (bit-exact). */
  const synthMemoVoice=(slotId,/** @type {string} */ vKey,D,mp,/** @type {boolean} */ timed,/** @type {number} */ q,/** @type {boolean} */ recipe,vSt,/** @type {number} */ c,/** @type {number} */ m,wantRaw=false)=>{
   const raw=wantRaw&&!recipe;
   if(C>1){
    if(m!==dnMemoFrame){dnMemo.clear();dnMemoUsed=0;dnMemoFrame=m}
    const mKey=slotId+':'+vKey;
    if(c===0){
     const prevCont=vSt.lastM===m-1&&vSt.peaks.length>0;
     let buf=dnMemoPool[dnMemoUsed];
     if(!buf)buf=dnMemoPool[dnMemoUsed]={re:new Float64Array(K),im:new Float64Array(K)};
     dnMemoUsed++;
     if(raw&&!buf.rawRe){buf.rawRe=new Float64Array(K);buf.rawIm=new Float64Array(K)}
     const energy=synthDonorVoice(D,mp,timed,q,recipe,vSt,m,buf.re,buf.im,raw?buf.rawRe:null,raw?buf.rawIm:null);
     dnMemo.set(mKey,{re:buf.re,im:buf.im,rawRe:raw?buf.rawRe:buf.re,rawIm:raw?buf.rawIm:buf.im,wantRaw,energy,fA:mp.fA,fB:mp.fB,mix:mp.mix,q,recipe,prevCont,lastRef:vSt.lastRef,peaks:vSt.peaks});
     return {re:buf.re,im:buf.im,rawRe:raw?buf.rawRe:buf.re,rawIm:raw?buf.rawIm:buf.im,energy};
    }
    const e=dnMemo.get(mKey);
    if(e&&e.fA===mp.fA&&e.fB===mp.fB&&e.mix===mp.mix&&e.q===q&&e.recipe===recipe&&e.wantRaw===wantRaw){
     const canSync=(vSt.sync0&&vSt.lastM===m-1&&e.prevCont)||(vSt.lastM!==m-1&&!e.prevCont);
     if(canSync){vSt.lastM=m;vSt.sync0=true;vSt.lastRef=e.lastRef;vSt.peaks=e.peaks;return {re:e.re,im:e.im,rawRe:e.rawRe,rawIm:e.rawIm,energy:e.energy}}
    }
    vSt.sync0=false;
   }
   const energy=synthDonorVoice(D,mp,timed,q,recipe,vSt,m,dnVRe,dnVIm,raw?dnRawRe:null,raw?dnRawIm:null);
   return {re:dnVRe,im:dnVIm,rawRe:raw?dnRawRe:dnVRe,rawIm:raw?dnRawIm:dnVIm,energy};
  };
  /* Fit uses the finished mask, not pointer speed or note onsets. Share the
     clock across stereo channels and modes. A gap retriggers the next phrase.
     Build once per render, including when a later stroke joins two islands. */
  const fitClock=modes=>{
   const clock=new Float32Array(M);
   const covered=m=>modes.some(([,channels])=>channels.some(a=>a&&colActive(a,m,0)));
   let start=-1;
   for(let m=lay.inFirst;m<=lay.inLast+1;m++){
    if(m<=lay.inLast&&covered(m)){if(start<0)start=m;continue}
    if(start<0)continue;
    const span=m-start-1;
    for(let i=start;i<m;i++)clock[i]=span?(i-start)/span:.5;
    start=-1;
   }
   return clock;
  };
  const fitMap=(cfg,u)=>{
   const from=clamp(cfg.fitFrom??0,0,1),to=clamp(cfg.fitTo??1,0,1);
   // Symmetric time warp: spend longer near the attack or the tail.
   const rate=Math.pow(2,clamp(cfg.fitBend||0,-2,2));
   const t=u/(u+rate*(1-u));
   const pos=clamp(from+(to-from)*t,0,1)*(cfg.data.F-1),fA=Math.floor(pos);
   return {fA,fB:Math.min(fA+1,cfg.data.F-1),mix:pos-fA};
  };
  const applyDonors=(/** @type {number} */ c,/** @type {number} */ m,/** @type {number} */ tau,/** @type {number} */ fo)=>{
   const S=st[c];let any=false,/** @type {Float64Array | null} */ envC=null,haveDnMag=false;
   for(const entry of donorSlots){
    const {cfg,modes}=entry;
    let hasFuse=false,hasRep=false,hasTex=false,hasMor=false,hasRes=false,hasMot=false,hasPulse=false;
    const actModes=[];
    for(let mi=0;mi<modes.length;mi++){
     const pair=modes[mi];
     if(!colActive(pair[1][c],m,0))continue;
     actModes.push(pair);
     const md=pair[0];
     if(md==='fuse')hasFuse=true;else if(md==='rep')hasRep=true;else if(md==='tex')hasTex=true;
     else if(md==='mor')hasMor=true;else if(md==='res')hasRes=true;else if(md==='mot')hasMot=true;else if(md==='pulse')hasPulse=true;
    }
    if(!actModes.length)continue;
    any=true;
    const D=cfg.data,F=D.F,R=ROWS,timing=cfg.timing||'elastic';
    const timed=timing==='fit'||timing==='elastic'||timing==='loop'||timing==='notes'||timing==='hits';
    const onsetAge=()=>{
     const ons=cfg.onsets;
     if(ons&&ons[m]>=0)return Math.max(0,m-ons[m]);
     return Math.max(0,m-(cfg.anchor??0));
    };
    if(timing==='fit'&&!entry.clock)entry.clock=fitClock(modes);
    const baseMap=entry.clock?fitMap(cfg,entry.clock[m]):timed?elasticMap(D,onsetAge(),0,timing):{fA:0,fB:0,mix:0};
    const lvl=(cfg.levelDb||0)/20*Math.LN10,off=Math.pow(2,(cfg.cents||0)/1200);
    const baseOffA=baseMap.fA*R,baseOffB=baseMap.fB*R,baseHasB=timed&&baseMap.mix>1e-4&&baseMap.fA!==baseMap.fB,baseOmMix=1-baseMap.mix;
    const envAtBase=(/** @type {number} */ k)=>{
     const r0=axRow0[k],r1=axRow1[k],fr=axRowF[k],omfr=1-fr;
     if(!timed)return D.avgEnv[r0]*omfr+D.avgEnv[r1]*fr;
     const eA=D.env[baseOffA+r0]*omfr+D.env[baseOffA+r1]*fr;
     return baseHasB?eA*baseOmMix+(D.env[baseOffB+r0]*omfr+D.env[baseOffB+r1]*fr)*baseMap.mix:eA;
    };
    const magAtBin=(arr,/** @type {number} */ off0,/** @type {number} */ xk)=>{
     if(xk<1||xk>=K-1)return 0;
     const i=xk|0,fr=xk-i;
     return arr[off0+i]*(1-fr)+arr[off0+i+1]*fr;
    };
    const magAtMap=(arr,avg,mp,/** @type {number} */ xk)=>{
     if(!timed)return magAtBin(avg,0,xk);
     const vA=magAtBin(arr,mp.fA*K,xk);
     if(mp.mix<1e-4||mp.fA===mp.fB)return vA;
     return vA*(1-mp.mix)+magAtBin(arr,mp.fB*K,xk)*mp.mix;
    };
    const envAtBinMap=(mp,/** @type {number} */ xk)=>{
     const rp=rowOfBinF(xk),r0=rp|0,r1=r0<R-1?r0+1:r0,fr=rp-r0,omfr=1-fr;
     if(!timed)return D.avgEnv[r0]*omfr+D.avgEnv[r1]*fr;
     const eA=D.env[mp.fA*R+r0]*omfr+D.env[mp.fA*R+r1]*fr;
     if(mp.mix<1e-4||mp.fA===mp.fB)return eA;
     return eA*(1-mp.mix)+(D.env[mp.fB*R+r0]*omfr+D.env[mp.fB*R+r1]*fr)*mp.mix;
    };
    /* Painted coverage map across all active donor modes in this frame */
    let sw=0,paintCentroidNum=0,paintCentroidDen=0;
    dnPaintW.fill(0);
    if(actModes.length===1){
     const Ac0=actModes[0][1][c];
     for(let k=1;k<K-1;k++){
      const w=sampleField(Ac0,fo,k)*tau;
      if(w<=0)continue;
      dnPaintW[k]=w;sw+=w;paintCentroidNum+=w*k*ax.binHz;paintCentroidDen+=w;
     }
    }else{
     for(let k=1;k<K-1;k++){
      let w=0;for(let mi=0;mi<actModes.length;mi++){const v=sampleField(actModes[mi][1][c],fo,k)*tau;if(v>w)w=v}
      if(w<=0)continue;
      dnPaintW[k]=w;sw+=w;paintCentroidNum+=w*k*ax.binHz;paintCentroidDen+=w;
     }
    }
    if(sw<=0)continue;
    const recipe=cfg.shape==='recipe';
    const needPV=hasFuse||hasRep||hasTex||hasMor,needRepSum=hasRep||hasTex||hasMor;
    const slotId=cfg.__id||(cfg.__id=Math.random());
    const PV=dnPV[slotId]||(dnPV[slotId]={});
    const PCh=PV[c]||(PV[c]={voices:new Map(),nextVid:1,prevTrack:[],root:{peaks:[],lastM:-9,lastRef:0,sync0:false},motSmooth:null,motLastM:-9});
    /* Canonical Donor pitch references: explicit override > prepDonor pitch > neutral spectral anchor (NEVER silently 0) */
    const dF0=cfg.dF0||D.f0||null;
    const dF0s=cfg.dF0s||D.f0s||null;
    const dRef=(cfg.dMain>0?cfg.dMain:0)||D.refHz||220;
    const wantFollow=!!(cfg.follow&&cfg.skel);
    /* Gather active Carrier voices in frame m (with persistent voice IDs for independent polyphonic PV tracking) */
    const notesM=[];
    if(wantFollow){
     const sk=cfg.skel,NN=sk.maxNotes||4,hasVid=!!sk.vid;
     const usedPrev=new Uint8Array(PCh.prevTrack.length);
     const nextTrack=[];
     for(let j=0;j<NN;j++){
      const idx=m*NN+j,f0=sk.f0[idx];
      if(!(f0>0))continue;
      const age=sk.age?sk.age[idx]:0,nLen=sk.noteLen?sk.noteLen[idx]:0,vw=sk.w?sk.w[idx]:1;
      let vid=hasVid?sk.vid[idx]:0;
      if(!(vid>0)){
       let best=-1,bd=160;
       if(age>0)for(let p=0;p<PCh.prevTrack.length;p++){if(usedPrev[p])continue;const d=Math.abs(1200*Math.log2(PCh.prevTrack[p].f0/f0));if(d<bd){bd=d;best=p}}
       if(best>=0){usedPrev[best]=1;vid=PCh.prevTrack[best].vid}else vid=PCh.nextVid++;
      }
      nextTrack.push({f0,vid});
      notesM.push({f0,age,nLen,w:vw>0?vw:1,vid,touched:false,cEnergy:0});
     }
     PCh.prevTrack=nextTrack;
    }
    const mapForNote=(a,nLen)=>(timing==='elastic'||timing==='notes')?elasticMap(D,a,nLen,timing):baseMap;
    /* Determine which Carrier voices are selectively touched by the brush in frame m */
    const activeVoices=[];
    if(wantFollow&&notesM.length){
     for(const nv of notesM){
      let hit=false;
      for(let h=1;h<=24;h++){
       const kf=h*nv.f0/ax.binHz;if(kf>=K-1)break;
       const k0=Math.max(1,Math.floor(kf-1.5)),k1=Math.min(K-2,Math.ceil(kf+1.5));
       for(let k=k0;k<=k1;k++)if(dnPaintW[k]>1e-4){hit=true;break}
       if(hit)break;
      }
      if(hit){nv.touched=true;activeVoices.push(nv)}
     }
     /* Fallback if painted in a gap between harmonics of active voices: follow the voice with nearest partial to paint centroid */
     if(!activeVoices.length&&paintCentroidDen>0){
      const pHz=paintCentroidNum/paintCentroidDen;let best=null,bd=1e9;
      for(const nv of notesM){const h=Math.max(1,Math.round(pHz/nv.f0)),d=Math.abs(1200*Math.log2(pHz/(h*nv.f0)));if(d<bd){bd=d;best=nv}}
      if(best){best.touched=true;activeVoices.push(best)}
     }
     /* Measure each active voice's true Carrier energy (splitting shared harmonics cleanly by voice weight) */
     dnBinClaim.fill(0);
     for(const nv of activeVoices){
      for(let h=1;h<=24;h++){
       const kf=h*nv.f0/ax.binHz;if(kf>=K-1)break;
       const k0=Math.max(1,Math.round(kf)-2),k1=Math.min(K-2,Math.round(kf)+2);
       for(let k=k0;k<=k1;k++)dnBinClaim[k]+=nv.w;
      }
     }
     for(const nv of activeVoices){
      let ce=0;
      for(let h=1;h<=24;h++){
       const kf=h*nv.f0/ax.binHz;if(kf>=K-1)break;
       const k0=Math.max(1,Math.round(kf)-2),k1=Math.min(K-2,Math.round(kf)+2);
       for(let k=k0;k<=k1;k++){const cl=dnBinClaim[k];if(cl>0){const yr=S.yr[k],yi=S.yi[k];ce+=(yr*yr+yi*yi)*(nv.w/cl)}}
      }
      nv.cEnergy=ce;
     }
    }
    const donorRefEnergy=Math.max(1e-18,(D.activeRms||D.struct?.peakRms||1e-3)*(D.activeRms||D.struct?.peakRms||1e-3)*K);
    const hasPolyPV=needPV&&wantFollow&&activeVoices.length>0;
    const hasRootPV=needPV&&(!wantFollow||(timing==='hits'&&!activeVoices.length));
    const pvActive=hasPolyPV||hasRootPV;
    /* Compute carrier envelope & level normalization lazily — skipped completely for pure polyphonic/root Donor Fuse */
    let norm=0;
    const needEnvC=hasRep||hasTex||hasMor||hasRes||hasPulse||(hasFuse&&!pvActive);
    if(needEnvC){
     if(!envC){
      if(!haveDnMag){for(let k=0;k<K;k++){const r=S.yr[k],i=S.yi[k];dnMag[k]=Math.sqrt(r*r+i*i)}haveDnMag=true}
      envC=envRows(dnMag,ax,dnEnvC[c]||(dnEnvC[c]=new Float64Array(ROWS)));
     }
     let sd=0;
     for(let k=1;k<K-1;k++){const w=dnPaintW[k];if(w>0)sd+=w*(envAt(/** @type {Float64Array} */ (envC),k)-envAtBase(k))}
     norm=clamp(sd/sw,-40/20*Math.LN10,20/20*Math.LN10);
    }
    if(hasFuse){dnSumRe.fill(0);dnSumIm.fill(0)}
    if(needRepSum){dnSumRepRe.fill(0);dnSumRepIm.fill(0)}
    if(hasTex){dnSumTexRe.fill(0);dnSumTexIm.fill(0)}
    if(hasPolyPV){
     const gainLvl=Math.exp(lvl);
     for(const nv of activeVoices){
      const mp=mapForNote(nv.age,nv.nLen);
      const f2=mp.mix<.5?mp.fA:mp.fB;
      let vSt=PCh.voices.get(nv.vid);
      if(!vSt){vSt={peaks:[],lastM:-9,lastRef:0,sync0:false};PCh.voices.set(nv.vid,vSt)}
      /* Donor reference pitch for this voice:
         - vibrato 'donor': smoothed donor pitch (dF0s) so the donor's own vibrato/slides ride on the carrier note
         - vibrato 'song':  instantaneous donor pitch (dF0) directly (zero lag) so the donor locks cleanly onto the note */
      const rawRef=timed?(cfg.vibrato==='donor'?(dF0s?.[f2]||dRef):(dF0?.[f2]||dRef)):dRef;
      let useRef=rawRef;
      if(cfg.vibrato==='donor'&&vSt.lastM===m-1&&vSt.lastRef>0&&Math.abs(Math.log(rawRef/vSt.lastRef))<.25)
       useRef=Math.exp(Math.log(vSt.lastRef)*.75+Math.log(rawRef)*.25);
      vSt.lastRef=useRef;
      let q=(nv.f0*off)/Math.max(20,useRef);
      if(cfg.octave==='near')q*=Math.pow(2,-Math.round(Math.log2(q)));
      q=clamp(q,.125,8);
      const vOut=synthMemoVoice(slotId,'v'+nv.vid,D,mp,timed,q,recipe,vSt,c,m,hasTex);
      const dEnergy=vOut.energy;
      if(!(dEnergy>1e-18))continue;
      const vRe=vOut.re,vIm=vOut.im;
      /* Fuse scale: obeys the Carrier voice's own frame-by-frame dynamics (clamped against silent donor noise blowup) */
      const fuseDenom=Math.max(dEnergy,donorRefEnergy*.04);
      const fuseScale=hasFuse?Math.min(16,Math.sqrt(nv.cEnergy/fuseDenom))*gainLvl:0;
      /* Raw PV-synthesized donor spectrum accumulated in dnSumRepRe/Im (each mode applies its own clean RMS/level matching) */
      const voiceWt=activeVoices.length>1?Math.sqrt(nv.w):1;
      if(hasTex)for(let k=1;k<K-1;k++){dnSumTexRe[k]+=vOut.rawRe[k]*voiceWt;dnSumTexIm[k]+=vOut.rawIm[k]*voiceWt}
      if(hasFuse&&!needRepSum){
       for(let k=1;k<K-1;k++){const vr=vRe[k],vi=vIm[k];if(vr!==0||vi!==0){dnSumRe[k]+=vr*fuseScale;dnSumIm[k]+=vi*fuseScale}}
      }else{
       for(let k=1;k<K-1;k++){
        const vr=vRe[k],vi=vIm[k];if(vr===0&&vi===0)continue;
        if(hasFuse){dnSumRe[k]+=vr*fuseScale;dnSumIm[k]+=vi*fuseScale}
        if(needRepSum){dnSumRepRe[k]+=vr*voiceWt;dnSumRepIm[k]+=vi*voiceWt}
       }
      }
     }
     /* Prune stale voice PV states that have been inactive for > 4 frames */
     if(PCh.voices.size>16)for(const [id,vs] of PCh.voices)if(m-vs.lastM>4)PCh.voices.delete(id);
    }else if(hasRootPV){
     /* Keep Donor Root (Own pitch) OR percussive Hits with no pitched carrier voice */
     const q=clamp(off,.125,8),gainLvl=Math.exp(lvl);
     const vOut=synthMemoVoice(slotId,'root',D,baseMap,timed,q,recipe,PCh.root,c,m,hasTex);
     const dEnergy=vOut.energy;
     if(dEnergy>1e-18){
      const vRe=vOut.re,vIm=vOut.im;
      let fuseScale=0;
      if(hasFuse){
       let cTot=0,dPaintE=0;
       for(let k=1;k<K-1;k++){
        const pw=dnPaintW[k];if(pw<=0)continue;
        const yr=S.yr[k],yi=S.yi[k],vr=vRe[k],vi=vIm[k];
        cTot+=(yr*yr+yi*yi)*pw;dPaintE+=(vr*vr+vi*vi)*pw;
       }
       fuseScale=Math.min(16,Math.sqrt(cTot/Math.max(dPaintE,donorRefEnergy*.04)))*gainLvl;
      }
      for(let k=1;k<K-1;k++){
       const vr=vRe[k],vi=vIm[k];
       if(hasFuse){dnSumRe[k]=vr*fuseScale;dnSumIm[k]=vi*fuseScale}
       if(needRepSum){dnSumRepRe[k]=vr;dnSumRepIm[k]=vi}
       if(hasTex){dnSumTexRe[k]=vOut.rawRe[k];dnSumTexIm[k]=vOut.rawIm[k]}
      }
     }
    }
    let pulseRe=dnVRe,pulseIm=dnVIm;
    if(hasPulse){
     const pSt=PCh.pulse||(PCh.pulse={peaks:[],lastM:-9,lastRef:0,sync0:false});
     const pOut=synthMemoVoice(slotId,'pulse',D,baseMap,timed,clamp(off,.125,8),recipe,pSt,c,m);
     pulseRe=pOut.re;pulseIm=pOut.im;
    }
    /* Synthesized pitch-shifted donor envelope for Texture (never divide shifted dm by unshifted envAtBase!) */
    if(hasTex&&pvActive){
     dnTexMag[0]=0;dnTexMag[K-1]=0;
     for(let k=1;k<K-1;k++){const r=dnSumTexRe[k],i=dnSumTexIm[k];dnTexMag[k]=Math.sqrt(r*r+i*i)}
     envRows(dnTexMag,ax,dnTexEnv);
    }
    const repG=hasRep?Math.exp(clamp(norm,-3.5,1.8)+lvl):0;
    for(let mi=0;mi<actModes.length;mi++){
     const md=actModes[mi][0],Ac=actModes[mi][1][c];
     /* Texture: carrier spectral envelope filled with transposed donor's bounded fine structure, RMS-matched to carrier (zero clipping) */
     if(md==='tex'){
      if(!pvActive)continue;
      let cE=0,tE=0;
      for(let k=1;k<K-1;k++){
       const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0)continue;
       const dr=dnSumTexRe[k],di=dnSumTexIm[k],dm=dnTexMag[k];
       const re=S.yr[k],im=S.yi[k];
       cE+=s*(re*re+im*im);
       if(dm<=1e-12){dnTexRe[k]=0;dnTexIm[k]=0;continue}
       const dEnv=Math.exp(envAt(dnTexEnv,k));
       const fine=dEnv>1e-12?clamp(dm/dEnv,0,2.0):0;
       const tmRaw=Math.exp(envAt(/** @type {Float64Array} */ (envC),k))*fine;
       tE+=s*tmRaw*tmRaw;
       const invDm=tmRaw/dm;
       dnTexRe[k]=dr*invDm;dnTexIm[k]=di*invDm;
      }
      const texNorm=(tE>1e-24&&cE>1e-24)?clamp(Math.sqrt(cE/tE),0,2.5)*Math.exp(lvl):0;
      if(texNorm<=0)continue;
      for(let k=1;k<K-1;k++){
       const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0)continue;
       const tr=dnTexRe[k]*texNorm,ti=dnTexIm[k]*texNorm;
       S.yr[k]+=(tr-S.yr[k])*s;S.yi[k]+=(ti-S.yi[k])*s;
      }
      continue;
     }
     /* Morph: RMS-matched power-law magnitude morph + PV phase-coherent complex blend (eliminates random-phase buzz & norm clipping) */
     if(md==='mor'){
      if(!pvActive)continue;
      let cE=0,dE=0;
      for(let k=1;k<K-1;k++){
       const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0)continue;
       const re=S.yr[k],im=S.yi[k],dr=dnSumRepRe[k],di=dnSumRepIm[k];
       cE+=s*(re*re+im*im);dE+=s*(dr*dr+di*di);
      }
      if(dE<=1e-24||cE<=1e-24)continue;
      // Normalize the spectrum, not the single selected harmonic. A small mask can
      // redistribute the touched voices' energy; a full mask remains RMS matched.
      // Bound the painted energy by the original energy of those voices.
      const denom=Math.max(dE,donorRefEnergy*.04);
      let refE=cE;
      if(hasPolyPV)refE=Math.max(cE,activeVoices.reduce((a,v)=>a+v.cEnergy,0));
      const localScale=Math.sqrt(cE/denom),voiceCap=Math.sqrt(refE/denom);
      const morScale=Math.min(16,Math.max(localScale,Math.min(Math.exp(norm),voiceCap)))*Math.exp(lvl);
      for(let k=1;k<K-1;k++){
       const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0)continue;
       const re=S.yr[k],im=S.yi[k],mc=Math.sqrt(re*re+im*im);
       const dr=dnSumRepRe[k]*morScale,di=dnSumRepIm[k]*morScale,dm=Math.sqrt(dr*dr+di*di);
       const oms=1-s;
       const tm=Math.sqrt(oms*mc*mc+s*dm*dm);
       if(tm<=1e-18){S.yr[k]=0;S.yi[k]=0;continue}
       const mr=re*oms+dr*s,mi=im*oms+di*s,mm=Math.sqrt(mr*mr+mi*mi);
       if(mm>1e-12){const sc=tm/mm;S.yr[k]=mr*sc;S.yi[k]=mi*sc}
       else{const ang=dm*s>=mc*oms?Math.atan2(di,dr):Math.atan2(im,re);S.yr[k]=tm*Math.cos(ang);S.yi[k]=tm*Math.sin(ang)}
      }
      continue;
     }
     /* Motion: donor's band loudness contour relative to active 85th-percentile reference (no +18 dB blow-up, smooth band blend, temporal smoothing) */
     if(md==='mot'){
      let sm=PCh.motSmooth;
      if(!sm||PCh.motLastM!==m-1){if(!sm)sm=PCh.motSmooth=new Float32Array(R);sm.fill(1)}
      const refL=D.refLoud||D.avgLoud,refT=Number.isFinite(D.refTot)?D.refTot:D.avgTot,bWt=D.bandWeight;
      const totNow=D.tot[baseMap.fA]*(1-baseMap.mix)+D.tot[baseMap.fB]*baseMap.mix;
      const dlTot=totNow-refT,oA=baseMap.fA*R,oB=baseMap.fB*R,mB=baseMap.mix,mA=1-mB;
      const cont=PCh.motLastM===m-1;
      for(let r=0;r<R;r++){
       const bw=bWt?bWt[r]:(D.bandOK[r]?1:0);
       const bNow=D.loud[oA+r]*mA+D.loud[oB+r]*mB;
       const dl=clamp(bw*(bNow-refL[r])+(1-bw)*dlTot,-2.4,.25);
       const tgt=Math.exp(dl);
       if(cont){const prev=sm[r],a=tgt>prev?.65:.40;sm[r]=prev+(tgt-prev)*a}
       else sm[r]=tgt;
      }
      PCh.motLastM=m;
      const lvlGain=Math.exp(lvl);
      for(let k=1;k<K-1;k++){
       const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0)continue;
       const rf=axRowF[k],gRow=sm[axRow0[k]]*(1-rf)+sm[axRow1[k]]*rf;
       const g=(1-s)+s*gRow*lvlGain;
       S.yr[k]*=g;S.yi[k]*=g;
      }
      continue;
     }
     /* Resonance: carrier partials shaped by donor's spectral envelope with per-frame RMS headroom guard */
     if(md==='res'){
      let cE=0,rE=0;
      for(let k=1;k<K-1;k++){
       const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0){dnResG[k]=1;continue}
       const re=S.yr[k],im=S.yi[k],e2=re*re+im*im;
       const rg=Math.exp(s*clamp(envAtBase(k)-envAt(/** @type {Float64Array} */ (envC),k)+norm,-2.4,2.0));
       dnResG[k]=rg;
       cE+=s*e2;rE+=s*e2*rg*rg;
      }
      const headScale=(rE>cE*1.15&&rE>1e-24)?Math.sqrt((cE*1.15)/rE):1;
      for(let k=1;k<K-1;k++){
       const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0)continue;
       const g=dnResG[k]*headScale*Math.exp(lvl*s);
       S.yr[k]*=g;S.yi[k]*=g;
      }
      continue;
     }
     for(let k=1;k<K-1;k++){
      const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0)continue;
      const re=S.yr[k],im=S.yi[k];
      if(md==='rep'){
       if(pvActive){S.yr[k]=re+(dnSumRepRe[k]*repG-re)*s;S.yi[k]=im+(dnSumRepIm[k]*repG-im)*s}
       continue;
      }
      const mc=Math.sqrt(re*re+im*im);
      if(md==='fuse'&&pvActive){
       /* Forge-grade polyphonic Timbre Weave with energy-preserving phase-dip guard */
       const dr=dnSumRe[k],di=dnSumIm[k],dm=Math.sqrt(dr*dr+di*di),oms=1-s;
       let mr=re*oms+dr*s,mi=im*oms+di*s;
       const mm=Math.sqrt(mr*mr+mi*mi),w1=mc*oms,w2=dm*s,want=Math.sqrt(w1*w1+w2*w2);
       if(mm<want&&mm>1e-12){const b=want/mm;mr*=b;mi*=b}
       else if(mm<=1e-12&&want>1e-12){const ang=w2>=w1?Math.atan2(di,dr):Math.atan2(im,re);mr=want*Math.cos(ang);mi=want*Math.sin(ang)}
       S.yr[k]=mr;S.yi[k]=mi;continue;
      }
      const lc=Math.log(Math.max(mc,1e-12)),ph=Math.atan2(im,re);let nm=mc;
      if(md==='fuse'){
       /* Unpitched/percussive Carrier frame while Follow is ON: NEVER leak raw unshifted donor pitch; apply subtle formant body only */
       nm=Math.exp(lc+s*.5*clamp(envAtBase(k)-envAt(/** @type {Float64Array} */ (envC),k)+norm,-1.8,1.8));
      }
      else if(md==='pulse'){
       /* Original pulsing fixed-pitch sample-imprint variant (kept as creative option):
          Donor stays at its own absolute root frequency (× off), pulsing inside the carrier's per-band loudness & rhythm envelope */
       const eC=envAt(/** @type {Float64Array} */ (envC),k),eD=envAtBase(k),xk=k/off;
       const hasHN=!!(D.harm&&D.noise),cFlux=cfg.flux&&m<cfg.flux.length?cfg.flux[m]:0;
       const hm=hasHN?magAtMap(D.harm,D.avgHarm,baseMap,xk):magAtMap(D.mag,D.avgMag,baseMap,xk);
       const hFine=hm>0?clamp(hm/Math.max(1e-12,Math.exp(envAtBinMap(baseMap,xk))),0,2.5):0;
       const bodyEnv=recipe?eC+lvl:eC+(eD-eC+norm)*s+lvl;
       const cFine=mc/Math.exp(eC),harmMix=s*.75;
       const harmTarget=Math.exp(bodyEnv)*(cFine*(1-harmMix)+Math.max(cFine*.18,hFine)*harmMix);
       let noiseTarget=0;
       if(hasHN){
        const nMag=magAtMap(D.noise,D.avgNoise,baseMap,k),nFine=clamp(nMag/Math.max(1e-12,Math.exp(eD)),0,2.5);
        noiseTarget=Math.exp(eC+lvl)*nFine*(1+.85*cFlux)*s;
       }
       const pr=pulseRe[k],pi=pulseIm[k],usePh=(pr*pr+pi*pi)>1e-24?Math.atan2(pi,pr):ph;
       if(noiseTarget>harmTarget*.12){
        const nAng=(hash(m,k,c+31)-.5)*TAU;
        const tr=harmTarget*Math.cos(usePh)+noiseTarget*Math.cos(nAng),ti=harmTarget*Math.sin(usePh)+noiseTarget*Math.sin(nAng);
        S.yr[k]=re+(tr-re)*s;S.yi[k]=im+(ti-im)*s;continue;
       }
       const tm=Math.sqrt(harmTarget*harmTarget+noiseTarget*noiseTarget);
       S.yr[k]=tm*Math.cos(usePh);S.yi[k]=tm*Math.sin(usePh);continue;
      }
      S.yr[k]=nm*Math.cos(ph);S.yi[k]=nm*Math.sin(ph);
     }
    }
   }
   return any;
  };
  const OPT={add:0,blur:0,gate:0,smear:0,dodge:0,phase:0,freeze:0},has=(/** @type {string} */ n)=>!!fields[n]?.[0],REF=(N/4)*.125,DLY=6,ECHO=.55;
  const colActive=(/** @type {Float32Array} */ arr,/** @type {number} */ m,/** @type {number} */ def)=>{const o=m*ROWS;for(let r=0;r<ROWS;r++)if(arr[o+r]!==def)return true;return false};/* gate may be negative (lift) */
  const hash=(/** @type {number} */ m,/** @type {number} */ k,/** @type {number} */ c)=>{let h=(m*73856093^k*19349663^c*83492791)>>>0;h=Math.imul(h^h>>>15,2246822507)>>>0;h=Math.imul(h^h>>>13,3266489909)>>>0;return ((h^h>>>16)>>>0)/4294967296};
  const post=[];for(let c=0;c<C;c++)post.push({frz:has('freeze')?{arg:new Float64Array(K),prev:new Float64Array(K),on:new Uint8Array(K),held:new Float64Array(K),hp:new Float64Array(K),om:new Float64Array(K),last:-9,cont:false}:null,mag:new Float64Array(K),ph:new Float64Array(K),prev:has('blur')?new Float64Array(K):null,
   ring:has('smear')?Array.from({length:DLY},()=>new Float64Array(K)):null,echo:has('smear')?Array.from({length:DLY},()=>new Float64Array(K)):null,live:0});
  /* painted energy (add / grain): thin painted lines become real sines at the painted pitch (any pitch, also far below one FFT bin):
     local maxima of the add column are partials (parabolic sub-row pitch), tracked from frame to frame with their own running phase and
     spread over the Hann main lobe (±2 bins, the analysis window's own shape) — broad painted areas are filled bin by bin (bin-centre
     sines with fixed random start phases, energy per row kept constant: × √(rows per bin) where a row spans several bins).
     grain 1 = tonal (coherent phase) … 0 = noise (random phase per frame). 1 add = a sine of −18 dBFS. */
  const binHz=sr/N,rowHz=(/** @type {number} */ rp)=>MIN_HZ*Math.exp(rp/(ROWS-1)*ax.span),hannW=(/** @type {number} */ d)=>{const a=Math.abs(d);if(a<1e-9)return 1;if(a>=2)return 0;if(Math.abs(a-1)<1e-9)return .5;const x=Math.PI*a;return Math.sin(x)/x/(1-a*a)};
  const dens=new Float64Array(K);for(let k=1;k<K-1;k++)dens[k]=Math.sqrt(Math.min(1,ax.row[k+1]-ax.row[k]));
  const addSt=[];if(has('add'))for(let c=0;c<C;c++)addSt.push({col:new Float64Array(ROWS),mag:new Float64Array(K),ph:new Float64Array(K),peaks:[]});
  const addEnergy=(/** @type {number} */ c,/** @type {number} */ m,tau,/** @type {number} */ fo)=>{
   const A=fields.add[c],G=fields.grain?.[c],Q=addSt[c],col=Q.col,mag=Q.mag,ph=Q.ph;
   for(let r=0;r<ROWS;r++){const v=A[fo+r]*tau;col[r]=v>0?v:0}
   const peaks=[];
   for(let r=0;r<ROWS;r++){
    const v=col[r];if(v<=0)continue;const lo=r>0?col[r-1]:0;if(v<lo)continue;
    let e=r;while(e+1<ROWS&&col[e+1]===v)e++;const hi=e+1<ROWS?col[e+1]:0;
    if(v>hi){
     /* pitch = centroid of the hill (exact for any symmetric brush profile), level = parabolic peak through the top three rows */
     let sw=0,sr0=0;for(let j=Math.max(0,r-3);j<=Math.min(ROWS-1,e+3);j++){const w=col[j];if(j<r&&w>col[j+1]||j>e&&w>col[j-1])continue;sw+=w;sr0+=w*j}
     const rp=sw>0?sr0/sw:(r+e)/2;let a=v;if(r===e){const d=lo-2*v+hi;if(d<0){const q=.5*(lo-hi)/d;a=Math.min(v*1.5,v-.25*(lo-hi)*q)}}
     peaks.push({row:rp,a,f:rowHz(rp),acc:0});
    }
    r=e;
   }
   /* continue each partial's phase from the nearest partial of the previous frame (glides keep running), new ones start at a fixed random phase */
   const prev=Q.peaks,used=new Uint8Array(prev.length);
   for(const p of peaks){let best=-1,bd=4.5;for(let i=0;i<prev.length;i++){if(used[i])continue;const d=Math.abs(prev[i].row-p.row);if(d<bd){bd=d;best=i}}
    if(best>=0){used[best]=1;const q=prev[best];p.acc=wrap(q.acc+Math.PI*(q.f+p.f)/sr*HOP)}else p.acc=TAU*hash(Math.round(p.row*8),c,11)}
   Q.peaks=peaks;
   mag.fill(0);
   for(const p of peaks){const kc=p.f/binHz;for(let q=Math.max(1,Math.ceil(kc-2)),e=Math.min(K-2,Math.floor(kc+2));q<=e;q++){const d=kc-q,v=p.a*hannW(d);if(v>mag[q]){mag[q]=v;ph[q]=p.acc+Math.PI*d}}}
   for(let k=1;k<K-1;k++){const v=sampleField(A,fo,k)*tau*dens[k];if(v>mag[k]){mag[k]=v;ph[k]=TAU*(m*HOP*k/N+hash(0,k,c+3))}}
   for(let k=1;k<K-1;k++){const a=mag[k];if(a<=0)continue;const g=G?sampleField(G,fo,k):.5,phase=ph[k]+(1-g)*(hash(m,k,c)-.5)*TAU,amp=a*REF;S_add(c,k,amp*Math.cos(phase),amp*Math.sin(phase))}
  };
  const S_add=(/** @type {number} */ c,/** @type {number} */ k,/** @type {number} */ r,/** @type {number} */ i)=>{const S=st[c];S.yr[k]+=r;S.yi[k]+=i};
  const sampleField=(arr,/** @type {number} */ fo,/** @type {number} */ k)=>{const fr=axRowF[k];return arr[fo+axRow0[k]]*(1-fr)+arr[fo+axRow1[k]]*fr};
  /* Painterly: the same warped magnitudes, but in the edited frames the phase is re-negotiated by Fast Griffin-Lim, warm-started from the
     Phase-Warp result (as in the Gemini variant) — consistency over precision: softer attacks, a smoother, floating texture. */
  const painterly=opts.engine==='painterly',/** @type {Map<number, any> | null} */ edited=painterly?new Map():null;
  const axU=ax.u;
  const useStn=opts.stn!==false&&N<=2048,useFormant=!!opts.formantLock,crossMode=opts.crossMode||'penetrate';
  const stnPref=/** @type {Float64Array} */ (useStn?new Float64Array(K+1):null);
  const fmMag=/** @type {Float64Array} */ (useFormant?new Float64Array(K):null),fmEnv=useFormant?new Float64Array(ROWS):null;
  const fuseBgMag=/** @type {Float64Array} */ (crossMode==='fuse'?new Float64Array(K):null),fuseLyMag=/** @type {Float64Array} */ (crossMode==='fuse'?new Float64Array(K):null);
  const fuseBgEnv=crossMode==='fuse'?new Float64Array(ROWS):null,fuseLyEnv=crossMode==='fuse'?new Float64Array(ROWS):null;
  const pinFields=fields.pin?.[0]?fields.pin:null;
  /** one warped layer of a frame → S.yr / S.yi (true when it changed anything). The background layer reads gain (default 1, times
      1 − lv: the place a Space-Lift vacated) and pin (protection mask); a lift layer (mask) reads its weight lg (default 0) and its
      own backward displacement (lx / ly) — the same Phase-Warp, so a lifted patch keeps its partial shapes and coherent phase wherever it is carried. */
  const warpLayer=(/** @type {ReturnType<typeof warpState>[]} */ SS,/** @type {number} */ c,/** @type {number} */ m,/** @type {number} */ tau,/** @type {number} */ fo,/** @type {number} */ mo,/** @type {Float32Array} */ g,/** @type {Float32Array} */ dy,/** @type {Float32Array | null} */ dx,/** @type {Float32Array | null} */ lv,/** @type {boolean} */ mask,/** @type {Float32Array | null} */ pinF)=>{
    const s=spec[c],sRe=s.re,sIm=s.im,S=SS[c];let fe=false;
    if(S.lastM!==m-1){S.warped.fill(0);S.prevDt.fill(0)}else S.prevDt.set(S.dt);
    S.lastM=m;
    const gAct=tau>0&&(colActive(g,m,mask?0:1)||!!lv&&colActive(lv,m,0)),dyAct=tau>0&&colActive(dy,m,0),dxAct=tau>0&&!!dx&&colActive(dx,m,0);
    const pinAct=!mask&&tau>0&&!!pinF&&colActive(pinF,m,0);
    const geAt=(/** @type {number} */ k)=>{const fr=axRowF[k],r0=axRow0[k],r1=axRow1[k],gv=g[fo+r0]*(1-fr)+g[fo+r1]*fr;if(mask)return gv*tau;let ge=1+(gv-1)*tau;if(lv)ge*=1-(lv[fo+r0]*(1-fr)+lv[fo+r1]*fr)*tau;return ge<0?0:ge};
    // phase / magnitude of any source frame (the current and previous one come from the per-frame cache — 0 sqrt/atan2 in the common case)
    const vr=VMAX?VRE[c]:null,vi=VMAX?VIM[c]:null;
    const argAt=(/** @type {number} */ f,/** @type {number} */ j)=>f>=M?(j<VK?Math.atan2(vi[(f-M)*VK+j],vr[(f-M)*VK+j]):0):j<PK?(f===m?S.argNow[j]:f===m-1&&S.havePrev===m-1?S.argPrev[j]:Math.atan2(sIm[f*K+j],sRe[f*K+j])):Math.atan2(sIm[f*K+j],sRe[f*K+j]);
    const magAt=(/** @type {number} */ f,/** @type {number} */ j)=>{
     if(f===m&&j<PK)return S.magNow[j];
     if(f===m-1&&j<PK&&S.havePrev===m-1)return S.magPrev[j];
     if(f>=M){if(j>=VK)return 0;const o=(f-M)*VK+j;return Math.sqrt(vr[o]*vr[o]+vi[o]*vi[o])}
     const o=f*K+j,r=sRe[o],i=sIm[o];return Math.sqrt(r*r+i*i);
    };
    S.was.set(S.warped);S.warped.fill(0);
    let anyWarped=false,anyPitchWarp=false,anyTimeStretch=false;
    const purePitch=!dxAct;
    if(!dyAct&&!dxAct){
     const yr=S.yr,yi=S.yi;
     if(!gAct){
      for(let k=0;k<KL;k++){S.dt[k]=0;yr[k]=sRe[mo+k];yi[k]=sIm[mo+k]}
     }else{
      fe=true;
      for(let k=0;k<KL;k++){S.dt[k]=0;const ge=geAt(k);yr[k]=sRe[mo+k]*ge;yi[k]=sIm[mo+k]*ge}
     }
    }else if(purePitch){
     /* Fast path: no time warp in this column (sf === m for every bin, direct TypedArray reads, zero closure/srcFrame dispatch). */
     const span=ax.span,tauDivN=TAU/N,invHop=1/HOP,hopTauDivN=HOP*tauDivN;
     let lastDe=NaN,lastExp=1;
     let mN=S.magNow,aN=S.argNow,aP=S.argPrev,havePh=S.haveNow===m;
     const Sde=S.de,Sdt=S.dt,Sge=S.ge,Syr=S.yr,Syi=S.yi,Sw=S.warped,Ssf=S.sf,Sks=S.ks,Smag=S.mag,Som=S.om,Sos=S.os,Ssrc=S.src,Slp=S.lp,Soff=S.off,Slk=S.lk;
     for(let k=0;k<KL;k++){
      let ge=1,de=0;
      if(tau>0){
       const r0=axRow0[k],r1=axRow1[k],fr=axRowF[k],omfr=1-fr;
       if(gAct)ge=geAt(k);
       if(axU[k]>=0){
        de=(dy[fo+r0]*omfr+dy[fo+r1]*fr)*tau;
        if(pinAct){const pv=clamp(pinF[fo+r0]*omfr+pinF[fo+r1]*fr,0,1);if(pv>0)de*=1-pv}
       }
      }
      Sde[k]=de;Sdt[k]=0;Sge[k]=ge;if(ge!==1)fe=true;
      if(de>-1e-6&&de<1e-6){Syr[k]=sRe[mo+k]*ge;Syi[k]=sIm[mo+k]*ge;continue}
      if(de>1e-4||de<-1e-4)anyPitchWarp=true;
      if(de!==lastDe){lastDe=de;lastExp=Math.exp(-de*span)}
      const ks=k*lastExp;
      if(LOCK){Slp[k]=cen0+m*HOP;Soff[k]=0;Slk[k]=0}
      Sw[k]=1;anyWarped=true;Ssf[k]=m;Sks[k]=ks;fe=true;
      if(!havePh){phases(S,s,m);mN=S.magNow;aN=S.argNow;aP=S.argPrev;havePh=true}
      if(ks<1||ks>=K-2){Smag[k]=0;Som[k]=tauDivN*k;Ssrc[k]=-1;continue}
      const j0=ks|0,fr=ks-j0;
      Smag[k]=(j0+1<PK?(mN[j0]*(1-fr)+mN[j0+1]*fr):(magAt(m,j0)*(1-fr)+magAt(m,j0+1)*fr))*ge;
      const j=(ks+.5)|0;
      let omega=tauDivN*j;
      if(m>0){
       const dp=j<PK?(aN[j]-aP[j]-hopTauDivN*j):(argAt(m,j)-argAt(m-1,j)-hopTauDivN*j);
       omega+=(dp-TAU*Math.round(dp*INV_TAU))*invHop;
      }
      Som[k]=omega*(k/ks);Sos[k]=omega;Ssrc[k]=j;
     }
    }else{
     const span=ax.span,tauDivN=TAU/N,invHop=1/HOP,hopTauDivN=HOP*tauDivN;
     let lastDe=NaN,lastExp=1;
     for(let k=0;k<KL;k++){
      let ge=1,de=0,dt=0;
      if(tau>0){
       const r0=axRow0[k],r1=axRow1[k],fr=axRowF[k],omfr=1-fr;
       if(gAct)ge=geAt(k);
       if(axU[k]>=0){
        if(dyAct)de=(dy[fo+r0]*omfr+dy[fo+r1]*fr)*tau;
        if(dxAct)dt=(dx[fo+r0]*omfr+dx[fo+r1]*fr)*tau;
        if(pinAct){const pv=clamp(pinF[fo+r0]*omfr+pinF[fo+r1]*fr,0,1);if(pv>0){const keep=1-pv;de*=keep;dt*=keep}}
       }
      }
      S.de[k]=de;S.dt[k]=dt;S.ge[k]=ge;if(ge!==1)fe=true;
      if(Math.abs(de)<1e-6&&Math.abs(dt)<1e-3){S.yr[k]=sRe[mo+k]*ge;S.yi[k]=sIm[mo+k]*ge;continue}
      if(Math.abs(de)>1e-4)anyPitchWarp=true;
      if(Math.abs(dt)>=1e-3&&S.was[k]&&Math.abs(dt-S.prevDt[k])>.05)anyTimeStretch=true;
      // backward warp: target (m, k) reads source frame m − dt and source frequency k·e^(−de·span)
      if(de!==lastDe){lastDe=de;lastExp=Math.exp(-de*span)}
      const ks=k*lastExp;let sf;
      if(Math.abs(dt)<1e-3){sf=m;if(LOCK){S.lp[k]=cen0+m*HOP;S.off[k]=0;S.lk[k]=0}}
      else{let ps=clamp(cen0+(m-dt)*HOP,cen0,cen0+(M-1)*HOP);
       if(LOCK){if(!S.was[k]){S.off[k]=0;S.lk[k]=0}
        else if(S.lk[k]>0){S.lk[k]--;const u=S.lp[k]+HOP;S.off[k]=u-ps;ps=u}
        else{const u0=Math.max(S.lp[k],ps+S.off[k]),fi=clamp(Math.round((u0-cen0)*invHop),0,M-1);
         if(RISE[fi]&&fi>S.rz[k]+NH){S.rz[k]=fi;S.lk[k]=NH-1;const u=S.lp[k]+HOP;S.off[k]=u-ps;ps=u}
         else if(S.off[k]){ps=clamp(u0,cen0,cen0+(M-1)*HOP);S.off[k]*=.7;if(Math.abs(S.off[k])<QS/4)S.off[k]=0}}
        S.lp[k]=ps}
       sf=srcFrame(ps)}
      S.warped[k]=1;anyWarped=true;S.sf[k]=sf;S.ks[k]=ks;if(S.haveNow!==m)phases(S,s,m);fe=true;
      if(ks<1||ks>=K-2){S.mag[k]=0;S.om[k]=tauDivN*k;S.src[k]=-1;continue}
      const j0=ks|0,fr=ks-j0;
      S.mag[k]=(magAt(sf,j0)*(1-fr)+magAt(sf,j0+1)*fr)*ge;
      const j=Math.round(ks);
      let omega=tauDivN*j;
      {const fa=pairA(sf),fb=pairB(sf);if(fb>=0)omega+=wrap(argAt(fa,j)-argAt(fb,j)-hopTauDivN*j)*invHop}
      S.om[k]=omega*(k/ks);S.os[k]=omega;S.src[k]=j;
     }
    }
    if(anyWarped){
    // peak-locked phase for the warped runs (zero-allocation scratch buffers; direct TypedArray fast path when purePitch && PK === K)
    const tauDivN=TAU/N,nDivTau=N/TAU,invHop=1/HOP,hopTauDivN=HOP*tauDivN,srDivTau=sr/TAU,span=ax.span,binHz=ax.binHz;
    const directM=purePitch&&PK===K,mN=S.magNow,aN=S.argNow,aP=S.argPrev;
    const Smag=S.mag,Ssrc=S.src,Ssf=S.sf,Sks=S.ks,Som=S.om,Sos=S.os,Sph=S.ph,Swas=S.was,Sde=S.de,Sge=S.ge,Srf=S.rf,Sovm=S.ovm,Sovp=S.ovp;
    const gridPhase=opts.gridPhase&&directM;
    let prevShift=gridPhase&&S.gridFrame===m-1?S.gridOffsets:null;
    if(gridPhase){
     const carry=opts.gridPhase,t=lay.first+m*HOP+N/2,layer=c+(mask?C:0);
     if(t===carry.readAt+HOP&&carry.input[layer])prevShift=carry.input[layer];
     S.gridOffsets=new Map();S.gridFrame=m;
     if(t===carry.writeAt)carry.output[layer]=S.gridOffsets;
    }
    let k=0;
    while(k<KL){
     if(!S.warped[k]){k++;continue}
     let e=k;while(e+1<KL&&S.warped[e+1]&&(purePitch||Math.abs(S.dt[e+1]-S.dt[e])<1.5)){
      const jump=Math.abs(Sde[e+1]-Sde[e]);
      if(jump>.004&&((e>k&&Math.abs(Sde[e]-Sde[e-1])<.001)||(e+2<K&&Math.abs(Sde[e+2]-Sde[e+1])<.001)))break;
      e++;
     }
     let nPeaks=0;
     for(let q=k;q<=e;q++){
      const mq=Smag[q];if(!(mq>0))continue;
      const l=q>k?Smag[q-1]:-1,r=q<e?Smag[q+1]:-1;
      if(!(mq>=l&&mq>r))continue;
      let j=Ssrc[q];
      if(j>=0){
       const f=Ssf[q];
       const h=Math.max(1,Math.ceil(Math.abs((q+1<=e?Sks[q+1]:Sks[q]+1)-(q-1>=k?Sks[q-1]:Sks[q]-1))*.5));
       let bestV=directM?mN[j]:magAt(f,j);
       const jBase=j,loS=Math.max(1,jBase-h),hiS=Math.min(K-2,jBase+h);
       if(directM){
        for(let jj=loS;jj<=hiS;jj++){const mv=mN[jj];if(mv>bestV){bestV=mv;j=jj}}
        let top=bestV,okPeak=true;
        const lo6=Math.max(1,j-6),hi6=Math.min(K-2,j+6);
        for(let jj=lo6;jj<=hi6;jj++){
         if(jj===j)continue;
         const w=mN[jj];
         if(jj>=j-2&&jj<=j+2&&w>bestV){okPeak=false;break}
         if(w>top)top=w;
        }
        if(!okPeak||bestV<top*.1)continue;
       }else{
        for(let jj=loS;jj<=hiS;jj++){const mv=magAt(f,jj);if(mv>bestV){bestV=mv;j=jj}}
        let top=bestV,okPeak=true;
        const lo6=Math.max(1,j-6),hi6=Math.min(K-2,j+6);
        for(let jj=lo6;jj<=hi6;jj++){
         if(jj===j)continue;
         const w=magAt(f,jj);
         if(jj>=j-2&&jj<=j+2&&w>bestV){okPeak=false;break}
         if(w>top)top=w;
        }
        if(!okPeak||bestV<top*.1)continue;
       }
       if(j!==jBase){
        Ssrc[q]=j;
        let om=tauDivN*j;
        if(directM){
         if(m>0){const dp=aN[j]-aP[j]-hopTauDivN*j;om+=(dp-TAU*Math.round(dp*INV_TAU))*invHop}
        }else{
         const fa=pairA(f),fb=pairB(f);
         if(fb>=0)om+=wrap(argAt(fa,j)-argAt(fb,j)-hopTauDivN*j)*invHop;
        }
        Sos[q]=om;Som[q]=om*(q/Math.max(1e-9,Sks[q]));
       }
      }
      wlPeaks[nPeaks++]=q;
     }
     if(!nPeaks){
      for(let q=k;q<=e;q++){
       const pp=Swas[q]?Sph[q]:(m>0?aP[q]:0);
       Sph[q]=m>0?wrap(pp+HOP*Som[q]):(Ssrc[q]>=0?(directM?aN[Ssrc[q]]:argAt(Ssf[q],Ssrc[q])):0);
       Srf[q]=Som[q]*srDivTau;
      }
     }else{
      const nB=nPeaks-1;
      for(let i=0;i<nB;i++){
       let lo=wlPeaks[i],loV=Smag[lo];
       for(let t=lo+1,endT=wlPeaks[i+1];t<=endT;t++){const mv=Smag[t];if(mv<loV){loV=mv;lo=t}}
       wlBound[i]=lo;
      }
      for(let i=0;i<nPeaks;i++){
       const p=wlPeaks[i],bs=Sos[p]*nDivTau,srcP=Ssrc[p];
       if(srcP>=0&&bs>0&&bs*binHz>MIN_HZ){
        let kt=-1,bd=1e9;
        for(let q=Math.max(k,p-3),qEnd=Math.min(e,p+3);q<qEnd;q++){
         const a0=Sks[q]-bs,a1=Sks[q+1]-bs;
         if(a0===0||a0*a1<0||a1===0){const t=a1===a0?q:q+a0/(a0-a1),d=Math.abs(t-p);if(d<bd&&d<=1.5){bd=d;kt=t}}
        }
        if(kt>0)Som[p]=tauDivN*kt;
        else{
         const us=Math.log(bs*binHz/MIN_HZ)/span;let ut=us+Sde[p];
         for(let it=0;it<24;it++){const kb=clamp(Math.exp(ut*span)*MIN_HZ/binHz,0,K-1.001),k0=kb|0,f=kb-k0,nu=us+Sde[k0]*(1-f)+Sde[k0+1]*f;if(Math.abs(nu-ut)<1e-7){ut=nu;break}ut=nu}
         Som[p]=tauDivN*Math.exp(ut*span)*MIN_HZ/binHz;
        }
       }
       const pp=Swas[p]?Sph[p]:(m>0?aP[p]:0);
       Sph[p]=m>0?wrap(pp+HOP*Som[p]):(srcP>=0?(directM?aN[srcP]:argAt(Ssf[p],srcP)):0);
       if(RISE&&srcP>=0){const f=Ssf[p],fr=directM?m:realOf(f),j=srcP;if(RREF?RREF.ok(c,fr,j):fr>=4&&RISE[fr]&&(directM?mN[j]:magAt(fr,j))>2*magAt(fr-4,j))Sph[p]=directM?aN[j]:argAt(f,j)}
       let c0=0;
       if(srcP>=0){const kt=Som[p]*nDivTau;if(kt>0&&bs>0){const cr=Math.round(p+bs-srcP-kt);if(Math.abs(cr)<=LOBE)c0=cr}}
       if(gridPhase&&srcP>=0){
        // Integrate the *difference* from the original phase, keyed to
        // the source peak AND closest target bin so a carved residual or
        // cloned voice sharing srcP never steals the moved peak's phase.
        let prev=null,prevDist=4;
        for(let dk=-1;dk<=1;dk++){
         const list=prevShift?.get(srcP+dk);if(!list)continue;
         for(let u=0;u<list.length;u++){
          const dist=Math.abs(list[u].target-p)+(dk?0.25:0);
          if(dist<prevDist){prevDist=dist;prev=list[u]}
         }
        }
        const attack=RISE&&m>=4&&RISE[m]&&mN[srcP]>2*magAt(m-4,srcP);
        const delta=prev&&!attack?wrap(prev.delta+HOP*Sos[p]*(.5*(prev.ratio+Math.exp(Sde[p]*span))-1)):0;
        const rec={delta,target:p,ratio:Math.exp(Sde[p]*span)};
        const bucket=S.gridOffsets.get(srcP);
        if(bucket)bucket.push(rec);else S.gridOffsets.set(srcP,[rec]);
        Sph[p]=wrap(aN[srcP]+delta+Math.PI*(srcP-p+c0));
       }
       wlCorr[i]=c0;wlPh0[i]=Sph[p];wlJp0[i]=srcP;wlFp0[i]=Ssf[p];wlRegLo[i]=-1;
      }
      let pi=0;
      for(let q=k;q<=e;q++){
       while(pi<nB&&q>wlBound[pi])pi++;
       const p=wlPeaks[pi],jp=wlJp0[pi],fp=wlFp0[pi],cr=wlCorr[pi];Srf[q]=Som[p]*srDivTau;
       if(jp<0){
        if(q!==p){const pp=Swas[q]?Sph[q]:(m>0?aP[q]:0);Sph[q]=m>0?wrap(pp+HOP*Som[q]):(Ssrc[q]>=0?(directM?aN[Ssrc[q]]:argAt(Ssf[q],Ssrc[q])):0)}
        continue;
       }
       const js=jp+(q-p)+cr;
       if(Math.abs(q-p)>LOBE){
        if(wlRegLo[pi]<0){
         let lo=jp,hi=jp;
         if(directM){
          while(lo>1&&mN[lo-1]<=mN[lo])lo--;
          while(hi<K-2&&mN[hi+1]<=mN[hi])hi++;
         }else{
          while(lo>1&&magAt(fp,lo-1)<=magAt(fp,lo))lo--;
          while(hi<K-2&&magAt(fp,hi+1)<=magAt(fp,hi))hi++;
         }
         wlRegLo[pi]=lo;wlRegHi[pi]=hi;
        }
        if(js<wlRegLo[pi]||js>wlRegHi[pi]){
         const pp=Swas[q]?Sph[q]:(m>0?aP[q]:0);
         Sph[q]=m>0?wrap(pp+HOP*Som[q]):(Ssrc[q]>=0?(directM?aN[Ssrc[q]]:argAt(Ssf[q],Ssrc[q])):0);
         continue;
        }
       }
       if(js<1||js>=K-1){Smag[q]=0;Sph[q]=wlPh0[pi];Ssrc[q]=-1;continue}
       Smag[q]=(directM?mN[js]:magAt(fp,js))*Sge[q];Ssrc[q]=js;Ssf[q]=fp;
       if(q!==p)Sph[q]=wlPh0[pi]+(directM?(aN[js]-aN[jp]):(argAt(fp,js)-argAt(fp,jp)));
       else if(cr){Sovm[q]=m;Sovp[q]=wlPh0[pi]+(directM?(aN[js]-aN[jp]):(argAt(fp,js)-argAt(fp,jp)))}
      }
     }
     k=e+1;
    }
    /* MORPH-FORMANT-01: preserve source vocal/instrument spectral formant envelope when pitch-warping — including
       diagonal Chaos-Stern morphs (simultaneous time + pitch warp) by reading each bin's TRUE source frame sf. */
    if(useFormant&&anyPitchWarp){
     let fmCache=null,haveSelf=false;
     const envFor=sf=>{
      if(sf===m){
       if(!haveSelf){for(let j=0;j<K;j++)fmMag[j]=magAt(m,j);envRows(fmMag,ax,fmEnv);haveSelf=true}
       return fmEnv;
      }
      if(!fmCache)fmCache=new Map();
      let e=fmCache.get(sf);
      if(!e){
       for(let j=0;j<K;j++)fmMag[j]=magAt(sf,j);
       e=new Float64Array(ROWS);
       envRows(fmMag,ax,e);
       fmCache.set(sf,e);
      }
      return e;
     };
     for(let q=1;q<KL-1;q++){
      if(!S.warped[q]||Math.abs(S.de[q])<1e-4||S.src[q]<1||S.src[q]>=K-1)continue;
      const eF=envFor(S.sf[q]);
      const eSrc=envAt(eF,S.src[q]),eDst=envAt(eF,q);
      S.mag[q]*=Math.exp(clamp((eDst-eSrc)*.9,-1.85,1.85));
     }
    }
    /* MORPH-STN-01: broadband noise/reverb regions under active time-stretching (|dt - prevDt| > 0.05) receive smooth stochastic
       phase decorrelation instead of metallic peak-vocoder ringing; tonal partials (including their entire ±6-bin Hann lobe),
       constant time shifts & attacks stay 100% phase-locked. */
    if(useStn&&anyTimeStretch){
     stnPref[0]=0;for(let q=0;q<KL;q++)stnPref[q+1]=stnPref[q]+S.mag[q]*S.mag[q];
     for(let q=2;q<KL-2;q++){
      if(!S.warped[q]||!S.was[q]||S.lk[q]>0)continue;
      if(RISE){const fr=realOf(S.sf[q]);if(RISE[fr]||fr<=S.rz[q]+NH)continue}
      const ddt=Math.abs(S.dt[q]-S.prevDt[q]);if(ddt<=.05)continue;
      const dev=clamp((ddt-.05)*1.6,0,1);
      const qLo=q>6?q-6:1,qHi=q<KL-7?q+6:KL-2,cnt=qHi-qLo+1;
      const meanP=(stnPref[qHi+1]-stnPref[qLo])/cnt;
      let maxP=0;for(let u=qLo;u<=qHi;u++){const p=S.mag[u]*S.mag[u];if(p>maxP)maxP=p}
      /* Exponential noise power over 13 bins has crest max/mean ≈ 2.5..4.0; any tonal Hann lobe has crest > 5.5 */
      const crest=maxP/(meanP+1e-30);
      const tonal=clamp((crest-3.6)/2.0,0,1),nMix=(1-tonal)*dev;
      if(nMix>.03){const jtr=(hash(m,q,31)-.5)*TAU*nMix,basePh=S.ovm[q]===m?S.ovp[q]:S.ph[q];S.ovm[q]=m;S.ovp[q]=basePh+jtr}
     }
    }
    if(ipd&&c===1&&SS[0].lastM===m){
     // L+R: keep the original phase difference between the channels in the warped bins both channels share
     const SL=SS[0],sl=spec[0],slRe=sl.re,slIm=sl.im;
     if(directM&&SL.warped){
      if(SL.haveNow!==m)phases(SL,sl,m);
      const slA=SL.argNow,slW=SL.warped,slDe=SL.de,slPh=SL.ph,slOvm=SL.ovm,slOvp=SL.ovp,Sw=S.warped;
      for(let q=0;q<KL;q++){
       if(!Sw[q]||!slW[q])continue;
       const j=Ssrc[q];if(j<0)continue;
       const dd=Sde[q]-slDe[q];if(dd>1e-7||dd<-1e-7)continue;
       const d=aN[j]-slA[j];
       Sph[q]=slPh[q]+d;
       if(slOvm[q]===m){Sovm[q]=m;Sovp[q]=slOvp[q]+d}else Sovm[q]=-9;
      }
     }else{
      const argL=(f,j)=>f>=M?(j<VK?Math.atan2(VIM[0][(f-M)*VK+j],VRE[0][(f-M)*VK+j]):0):j<PK?(f===m?SL.argNow[j]:f===m-1&&SL.havePrev===m-1?SL.argPrev[j]:Math.atan2(slIm[f*K+j],slRe[f*K+j])):Math.atan2(slIm[f*K+j],slRe[f*K+j]);
      for(let q=0;q<KL;q++)if(S.warped[q]&&SL.warped[q]&&Math.abs(S.de[q]-SL.de[q])<1e-7&&Math.abs(S.dt[q]-SL.dt[q])<1e-6&&S.src[q]>=0){if(SL.haveNow!==m)phases(SL,sl,m);const d=argAt(S.sf[q],S.src[q])-argL(S.sf[q],S.src[q]);S.ph[q]=SL.ph[q]+d;if(SL.ovm[q]===m){S.ovm[q]=m;S.ovp[q]=SL.ovp[q]+d}else S.ovm[q]=-9}
     }
    }
    const Syr=S.yr,Syi=S.yi,Sw=S.warped;
    for(let q=0;q<KL;q++)if(Sw[q]){const ph=Sovm[q]===m?Sovp[q]:Sph[q];Syr[q]=Smag[q]*Math.cos(ph);Syi[q]=Smag[q]*Math.sin(ph)}
    }
    return fe;
  };
  /* MORPH-CROSS-01: support up to 4 independent crossing Space-Lift layers (lx/ly/lg + lx1..3/ly1..3/lg1..3), each with its own
     independent phase-vocoder state so multiple lifted spectral bands can cross over and through each other cleanly. */
  const hasLv=!!fields.lv?.[0];
  const activeLifts=[];
  for(const [lxN,lyN,lgN] of LIFT_SLOTS){
   if(!fields[lgN]?.[0])continue;
   if(!fields[lxN]?.[0])fields[lxN]=Array.from({length:C},()=>new Float32Array(M*ROWS));
   if(!fields[lyN]?.[0])fields[lyN]=Array.from({length:C},()=>new Float32Array(M*ROWS));
   activeLifts.push({lx:fields[lxN],ly:fields[lyN],lg:fields[lgN],st:Array.from({length:C},warpState)});
  }
  const fuseLayer=(/** @type {ReturnType<typeof warpState>} */ S,/** @type {ReturnType<typeof warpState>} */ Lc)=>{
   let hasOverlap=false;
   for(let k=1;k<KL-1;k++){
    const mb=Math.hypot(S.yr[k],S.yi[k]),ml=Math.hypot(Lc.yr[k],Lc.yi[k]);
    fuseBgMag[k]=mb;fuseLyMag[k]=ml;
    if(mb>1e-5&&ml>1e-5)hasOverlap=true;
   }
   if(!hasOverlap){for(let k=0;k<KL;k++){S.yr[k]+=Lc.yr[k];S.yi[k]+=Lc.yi[k]}return}
   fuseBgMag[0]=0;fuseBgMag[K-1]=0;fuseLyMag[0]=0;fuseLyMag[K-1]=0;
   for(let k=KL;k<K;k++){fuseBgMag[k]=0;fuseLyMag[k]=0}
   envRows(fuseBgMag,ax,fuseBgEnv);envRows(fuseLyMag,ax,fuseLyEnv);
   S.yr[0]+=Lc.yr[0];S.yi[0]+=Lc.yi[0];
   for(let k=1;k<KL-1;k++){
    const mb=fuseBgMag[k],ml=fuseLyMag[k];
    if(mb<=1e-5||ml<=1e-5){S.yr[k]+=Lc.yr[k];S.yi[k]+=Lc.yi[k];continue}
    /* Cross-Fusion: right where two crossing spectral layers intersect, exchange smoothed formant contours while preserving energy */
    const ov=clamp(Math.min(mb,ml)/Math.max(mb,ml),0,1)*.72;
    const eb=envAt(/** @type {Float64Array} */ (fuseBgEnv),k),el=envAt(/** @type {Float64Array} */ (fuseLyEnv),k),de=(el-eb)*ov;
    const gb=Math.exp(clamp(de,-1.4,1.4)),gl=Math.exp(clamp(-de,-1.4,1.4));
    const br=S.yr[k]*gb,bi=S.yi[k]*gb,lr=Lc.yr[k]*gl,li=Lc.yi[k]*gl;
    const eOrig=mb*mb+ml*ml,sr_=br+lr,si_=bi+li,eNew=sr_*sr_+si_*si_;
    const norm=eNew>1e-18?Math.min(1.5,Math.sqrt(eOrig/eNew)):1;
    S.yr[k]=sr_*norm;S.yi[k]=si_*norm;
   }
   if(KL===K){S.yr[K-1]+=Lc.yr[K-1];S.yi[K-1]+=Lc.yi[K-1]}
  };
  for(let m=0;m<M;m++){
   const tau=tauOf?Math.min(taper(lay,m),tauOf(m)):taper(lay,m),fo=m*ROWS,mo=m*K;let frameEdited=false;
   if(vUsed>VMAX-2*VBUD-2){/* compact: keep only the positions the previous frame used */const keep=vFrameKeys.filter(q=>vmap.has(q)),olds=keep.map(q=>vmap.get(q));vmap.clear();vUsed=0;
    for(let i=0;i<keep.length;i++){const from=olds[i],to=vUsed++;if(from!==to)for(let c=0;c<C;c++){VRE[c].copyWithin(to*VK,from*VK,(from+1)*VK);VIM[c].copyWithin(to*VK,from*VK,(from+1)*VK)}vReal[to]=vReal[from];vKey[to]=keep[i];vmap.set(keep[i],to)}}
   vLastKey=NaN;vNew=0;vFrameKeys.length=0;
   for(let c=0;c<C;c++){
    const S=st[c];
    if(warpLayer(st,c,m,tau,fo,mo,fields.gain[c],fields.dy[c],hasDx?fields.dx[c]:null,hasLv?fields.lv[c]:null,false,pinFields?pinFields[c]:null))frameEdited=true;
    /* Space-Lift & Multi-Layer Cross-Morph: each active lifted layer glides independently over/through background and other layers */
    for(let li=0;li<activeLifts.length;li++){
     const Lf=activeLifts[li];
     if(tau>0&&colActive(Lf.lg[c],m,0)){
      warpLayer(Lf.st,c,m,tau,fo,mo,Lf.lg[c],Lf.ly[c],Lf.lx[c],null,true,null);
      const Lc=Lf.st[c];
      if(crossMode==='fuse')fuseLayer(S,Lc);
      else for(let k=0;k<KL;k++){S.yr[k]+=Lc.yr[k];S.yi[k]+=Lc.yi[k]}
      frameEdited=true;
     }
    }
    /* MORPH-BASS-01 & MORPH-HIGH-01: band routing helper across background + all active lift layers */
    const warpedState=(/** @type {number} */ k)=>{if(S.warped[k])return S;for(let li=0;li<activeLifts.length;li++){const Lc=activeLifts[li].st[c];if(Lc.lastM===m&&Lc.warped[k])return Lc}return null};
    const bandLo=(H,fc,/** @type {number} */ k)=>{const B=warpedState(k);return B?(B.rf[k]<fc?1:0):H[k]};
    const bandHi=(H,fc,/** @type {number} */ k)=>{const B=warpedState(k);return B?(B.rf[k]>=fc?1:0):H[k]};
    if(HPX&&HPX.beta[m]>0){const sp=spec[c],b=HPX.beta[m],H=HPX.H;for(let k=0;k<H.length;k++){const w=bandLo(H,HPX.fc,k)*b,h=H[k]*b;if(!w&&!h)continue;S.yr[k]-=S.yr[k]*w-sp.re[mo+k]*h;S.yi[k]-=S.yi[k]*w-sp.im[mo+k]*h}}
    if(LPX&&LPX.beta[m]>0){const sp=spec[c],b=LPX.beta[m],H=LPX.H;for(let k=0;k<K;k++){const w=bandHi(H,LPX.fc,k)*b,h=H[k]*b;if(!w&&!h)continue;S.yr[k]-=S.yr[k]*w-sp.re[mo+k]*h;S.yi[k]-=S.yi[k]*w-sp.im[mo+k]*h}}
    if(DIFF){
     const sp=spec[c],H=DIFF.H,HL=H.length;
     for(let k=0;k<HL;k++){const w=bandLo(H,DIFF.fc,k),h=H[k];S.yr[k]=S.yr[k]*w-sp.re[mo+k]*h;S.yi[k]=S.yi[k]*w-sp.im[mo+k]*h}
     S.yi[0]=0;continue;
    }
    if(DHI){const sp=spec[c],H=DHI.H;for(let k=0;k<K;k++){const w=bandHi(H,DHI.fc,k),h=H[k];if(!w&&!h){S.yr[k]=0;S.yi[k]=0;continue}S.yr[k]=S.yr[k]*w-sp.re[mo+k]*h;S.yi[k]=S.yi[k]*w-sp.im[mo+k]*h}S.yi[0]=0;S.yi[K-1]=0;continue}
    if(postShape(c,m,tau,fo))frameEdited=true;
    /* FX brushes: 'fx:<slot>' fields cross-fade cell by cell to the spectrum of a processed version of the same window (opts.wets[slot],
       analysed with the same layout) — the effect acts exactly where, and as strongly as, it was painted */
    if(tau>0)for(const [name,W] of fxSlots){const A=fields[name][c];if(!colActive(A,m,0))continue;const ws=W.spec[Math.min(c,W.channels-1)],o=m*K;frameEdited=true;
     for(let k=0;k<K;k++){const f=Math.min(1,sampleField(A,fo,k)*tau);if(f<=0)continue;S.yr[k]+=(ws.re[o+k]-S.yr[k])*f;S.yi[k]+=(ws.im[o+k]-S.yi[k])*f}}
    if(tau>0&&donorSlots.length&&applyDonors(c,m,tau,fo))frameEdited=true;
    S.yi[0]=0;S.yi[K-1]=0;
   }
   /* width (stereo, after both channels): > 0 decorrelates L and R with a fixed phase offset per bin (wider), < 0 pulls both to the middle */
   if(C===2&&has('width')&&tau>0&&(colActive(fields.width[0],m,0)||colActive(fields.width[1],m,0))){
    const L=st[0],R=st[1],W0=fields.width[0],W1=fields.width[1];
    for(let k=1;k<K-1;k++){const v=(sampleField(W0,fo,k)+sampleField(W1,fo,k))/2*tau;if(!v)continue;frameEdited=true;
     if(v>0){const th=v*Math.PI/2*(2*hash(7,k,1)-1),c1=Math.cos(th),s1=Math.sin(th),lr=L.yr[k],li=L.yi[k],rr=R.yr[k],ri=R.yi[k];L.yr[k]=lr*c1-li*s1;L.yi[k]=lr*s1+li*c1;R.yr[k]=rr*c1+ri*s1;R.yi[k]=-rr*s1+ri*c1}
     else{const a=Math.min(1,-v),mr=(L.yr[k]+R.yr[k])/2,mi=(L.yi[k]+R.yi[k])/2;L.yr[k]+=(mr-L.yr[k])*a;L.yi[k]+=(mi-L.yi[k])*a;R.yr[k]+=(mr-R.yr[k])*a;R.yi[k]+=(mi-R.yi[k])*a}}
   }
   if(painterly&&frameEdited){
    // target = the warped magnitude, start = the Phase-Warp spectrum itself (resolved by Griffin-Lim below)
    const fr={mag:/** @type {Float32Array[]} */ ([]),y:/** @type {{ yr: Float32Array; yi: Float32Array }[]} */ ([])};
    for(let c=0;c<C;c++){const S=st[c],mg=new Float32Array(K);for(let k=0;k<K;k++){const r=S.yr[k],i=S.yi[k];mg[k]=Math.sqrt(r*r+i*i)}fr.mag.push(mg);fr.y.push({yr:Float32Array.from(S.yr),yi:Float32Array.from(S.yi)})}
    /** @type {NonNullable<typeof edited>} */ (edited).set(m,fr);
   }
   if(painterly)continue;/* painterly: OLA happens after the Griffin-Lim pass */
   // one inverse FFT for L+R: Z = YL + i·YR (Hermitian halves), ifft = conj(fft(conj Z))/N
   const YL=st[0],YR=C>1?st[1]:null;
   const s0=lay.first+m*HOP-an.a,invN=1/N,a0=acc[0],a1=C>1?acc[1]:null;
   const iLo=Math.max(0,-s0),iHi=Math.min(N,len-s0);
   if(DIFF){
    const HL=DIFF.H.length;
    let nz=false;
    for(let k=0;k<HL;k++){if(YL.yr[k]!==0||YL.yi[k]!==0||(YR&&(YR.yr[k]!==0||YR.yi[k]!==0))){nz=true;break}}
    if(!nz){
     for(let i=iLo;i<iHi;i++){const w=win[i];wsum[s0+i]+=w*w}
     continue;
    }
    re.fill(0);im.fill(0);
    for(let k=0;k<HL;k++){
     const lr=YL.yr[k],li=YL.yi[k],rr=YR?YR.yr[k]:0,ri=YR?YR.yi[k]:0;
     re[k]=lr-ri;im[k]=-(li+rr);
     if(k>0&&k<N/2){re[N-k]=lr+ri;im[N-k]=-(rr-li)}
    }
   }else{
    for(let k=0;k<K;k++){
     const lr=YL.yr[k],li=YL.yi[k],rr=YR?YR.yr[k]:0,ri=YR?YR.yi[k]:0;
     re[k]=lr-ri;im[k]=-(li+rr);
     if(k>0&&k<N/2){re[N-k]=lr+ri;im[N-k]=-(rr-li)}
    }
   }
   fft();
   for(let i=iLo;i<iHi;i++){
    const t=s0+i,w=win[i],wn=w*invN;
    a0[t]+=re[i]*wn;if(a1)a1[t]+=-im[i]*wn;wsum[t]+=w*w;
   }
  }
  if(painterly)griffinLim(an,/** @type {Map<number, any>} */ (edited),acc,wsum,opts.iterations??12);
  let peak=0,nonFinite=0;
  const out=acc.map(a=>{const y=new Float32Array(len);for(let t=0;t<len;t++){let v=wsum[t]>1e-12?a[t]/wsum[t]:0;if(!Number.isFinite(v)){v=0;nonFinite++}y[t]=v;const av=v<0?-v:v;if(av>peak)peak=av}return y});
  return {channels:out,peak,nonFinite};
 }
 /* ---------- Painterly: Fast Griffin-Lim (momentum 0.82) on the edited frames only; untouched frames stay the exact original ---------- */
 // packed inverse FFT of (YL, YR) for frame contributions → re = L·N, im = −R·N (see render)
 function ifftPair(yl,yr){
  for(let k=0;k<K;k++){const lr=yl.yr[k],li=k===0||k===K-1?0:yl.yi[k],rr=yr?yr.yr[k]:0,ri=yr&&k>0&&k<K-1?yr.yi[k]:0;re[k]=lr-ri;im[k]=-(li+rr);if(k>0&&k<N/2){re[N-k]=lr+ri;im[N-k]=-(rr-li)}}
  fft();
 }
 function griffinLim(/** @type {SpectralAnalysis} */ an,/** @type {Map<number, any>} */ edited,/** @type {Float64Array[]} */ acc,/** @type {Float64Array} */ wsum,iterations){
  const {lay,spec,channels:C}=an,M=lay.frames,Lf=(M-1)*HOP+N,origin=lay.first,ALPHA=.82,invN=1/N;
  // un-normalised OLA of ALL frames (original where untouched) and the window-square sum
  const sig=[];for(let c=0;c<C;c++)sig.push(new Float64Array(Lf));const ws=new Float64Array(Lf);
  const contrib=new Map();
  for(let m=0;m<M;m++){
   const fr=edited.get(m);
   const yl=fr?fr.y[0]:{yr:spec[0].re.subarray(m*K,(m+1)*K),yi:spec[0].im.subarray(m*K,(m+1)*K)},yr=C>1?(fr?fr.y[1]:{yr:spec[1].re.subarray(m*K,(m+1)*K),yi:spec[1].im.subarray(m*K,(m+1)*K)}):null;
   ifftPair(yl,yr);
   const o=m*HOP,/** @type {any[] | null} */ keep=fr?[new Float32Array(N),C>1?new Float32Array(N):null]:null;
   for(let i=0;i<N;i++){const w=win[i],wn=w*invN,l=re[i]*wn,r=-im[i]*wn;sig[0][o+i]+=l;if(C>1)sig[1][o+i]+=r;ws[o+i]+=w*w;if(keep){keep[0][i]=l;if(C>1)keep[1][i]=r}}
   if(fr){contrib.set(m,keep);fr.prev=fr.y.map(y=>({yr:y.yr.slice(),yi:y.yi.slice()}))}
  }
  const frames=[...edited.keys()],proj=Array.from({length:C},()=>({yr:new Float32Array(K),yi:new Float32Array(K)}));
  for(let it=0;it<iterations;it++){
   for(const m of frames){
    const fr=edited.get(m),o=m*HOP;
    // analysis of the current signal in this frame (L + iR)
    for(let i=0;i<N;i++){const n=ws[o+i]>1e-12?1/ws[o+i]:0,w=win[i];re[i]=sig[0][o+i]*n*w;im[i]=C>1?sig[1][o+i]*n*w:0}
    fft();
    for(let c=0;c<C;c++){const t=proj[c],mg=fr.mag[c],pv=fr.prev[c];
     for(let k=0;k<K;k++){const j=(N-k)&(N-1),zr=re[k],zi=im[k],wr=re[j],wi=im[j];const xr=c?(zi+wi)*.5:(zr+wr)*.5,xi=c?-(zr-wr)*.5:(zi-wi)*.5,x=Math.sqrt(xr*xr+xi*xi);
      if(x>1e-12){const sc=mg[k]/x;t.yr[k]=xr*sc;t.yi[k]=xi*sc}else{t.yr[k]=pv.yr[k];t.yi[k]=pv.yi[k]}}}
    // momentum step (FGLA), then exchange this frame's contribution in the OLA sum
    const last=it===iterations-1;
    for(let c=0;c<C;c++){const t=proj[c],pv=fr.prev[c],y=fr.y[c];for(let k=0;k<K;k++){const ar=t.yr[k],ai=t.yi[k];y.yr[k]=last?ar:ar+ALPHA*(ar-pv.yr[k]);y.yi[k]=last?ai:ai+ALPHA*(ai-pv.yi[k]);pv.yr[k]=ar;pv.yi[k]=ai}}
    ifftPair(fr.y[0],C>1?fr.y[1]:null);
    const keep=contrib.get(m);
    for(let i=0;i<N;i++){const w=win[i],wn=w*invN,l=re[i]*wn,r=-im[i]*wn;sig[0][o+i]+=l-keep[0][i];keep[0][i]=l;if(C>1){sig[1][o+i]+=r-keep[1][i];keep[1][i]=r}}
   }
  }
  // the session range of the result (same normalisation as the Phase-Warp path)
  const len=an.b-an.a,off=an.a-origin;
  for(let t=0;t<len;t++){const q=off+t;if(q<0||q>=Lf)continue;for(let c=0;c<C;c++)acc[c][t]=sig[c][q];wsum[t]=ws[q]}
 }
 const _envRaw=new Float64Array(ROWS),_envTmp=new Float64Array(ROWS),_envCs=new Float64Array(ROWS+1),_envDq=new Int32Array(ROWS);
 /** spectral envelope on the 512 log rows (natural log of magnitude): per row the strongest bin (rows finer than a bin read the bin
     magnitude interpolated), then the upper hull over ±1/6 octave (bridges the gaps between harmonics → formants / resonances, not the
     comb) and a moving average over the same width. O(ROWS) monotone deque + prefix sum with precomputed row-bin maps. */
 function envRows(/** @type {Float64Array} */ mag,ax,/** @type {Float64Array | null} */ out){
  const R=ROWS,raw=_envRaw,tmp=_envTmp,cs=_envCs,dq=_envDq,w=ax.envW,rowIdx=ax.rowIdx,u=ax.u,rk0=ax.rowK0,rkf=ax.rowKfFrac;
  raw.fill(-1e9);
  for(let k=1;k<K-1;k++){const uk=u[k];if(uk<0||uk>1)continue;const r=rowIdx[k],v=mag[k];if(v>raw[r])raw[r]=v}
  for(let r=0;r<R;r++){const k0=rk0[r];if(k0>=1&&k0<K-1){const fr=rkf[r],v=mag[k0]*(1-fr)+mag[k0+1]*fr;if(v>raw[r])raw[r]=v}raw[r]=Math.log(raw[r]>1e-9?raw[r]:1e-9)}
  /* O(R) sliding-window maximum over [max(0, r-w) .. min(R-1, r+w)] via monotone deque */
  let head=0,tail=0;
  for(let j=0;j<=w&&j<R;j++){const v=raw[j];while(tail>head&&raw[dq[tail-1]]<=v)tail--;dq[tail++]=j}
  for(let r=0;r<R;r++){
   const add=r+w;
   if(add>w&&add<R){const v=raw[add];while(tail>head&&raw[dq[tail-1]]<=v)tail--;dq[tail++]=add}
   if(dq[head]<r-w)head++;
   tmp[r]=raw[dq[head]];
  }
  /* O(R) moving average via prefix sum */
  cs[0]=0;for(let r=0;r<R;r++)cs[r+1]=cs[r]+tmp[r];
  for(let r=0;r<R;r++){const lo=r>w?r-w:0,hi=r+w<R-1?r+w:R-1;/** @type {Float64Array} */ (out)[r]=(cs[hi+1]-cs[lo])/(hi-lo+1)}
  return out;
 }
 /** fast unbiased FFT autocorrelation pitch estimate from a frame's magnitude spectrum (Wiener–Khinchin ÷ Hann window ACF) */
 function acfPitch(/** @type {Float64Array} */ mm,sr){
  im.fill(0);
  for(let k=0;k<K;k++)re[k]=mm[k]*mm[k];
  for(let k=1;k<K-1;k++)re[N-k]=re[k];
  fft();
  const r0=re[0];if(!(r0>1e-18))return {hz:0,conf:0};
  const lo=Math.max(2,Math.floor(sr/2200)),hi=Math.min(Math.floor(N*.42),Math.ceil(sr/45));
  let maxC=0;const pks=[];
  /** @param {number} l */ const val=l=>winAcf[l]>.12?(re[l]/r0)/winAcf[l]:0;
  for(let lag=lo;lag<=hi;lag++){
   const c=val(lag);
   if(c>val(lag-1)&&c>=val(lag+1)){if(c>maxC)maxC=c;pks.push([lag,c])}
  }
  if(maxC<.58||!pks.length)return {hz:0,conf:maxC};
  const thr=Math.max(.58,maxC*.92),hit=pks.find(p=>p[1]>=thr);
  if(!hit)return {hz:0,conf:maxC};
  const pk=hit[0],a=val(pk-1),b=val(pk),c=val(pk+1),d=a-2*b+c,off=d<0?clamp(.5*(a-c)/d,-.5,.5):0;
  return {hz:sr/(pk+off),conf:clamp(b,0,1)};
 }
 /** extract frame-centered spectral peaks + zero-phase angles using zero-lag central-difference PV frequency (< 1 ct accuracy even at low bins) */
 function extractFramePeaks(/** @type {Float32Array | Float64Array} */ mm,/** @type {Float32Array} */ angZ,binHz,/** @type {Float32Array | null} */ prevAngZ,/** @type {Float32Array | null} */ nextAngZ,mOff=0,aOff=0,pOff=0,nOff=0){
  let mx=0;for(let k=1;k<K-1;k++){const v=mm[mOff+k];if(v>mx)mx=v}
  if(!(mx>1e-12))return [];
  const thr=mx*1e-4,out=[],wHopStep=TAU*HOP/N,estScale=binHz*N/(TAU*HOP);
  for(let k=1;k<K-1;k++){
   const mk=mm[mOff+k];
   if(mk<=thr||mk<=mm[mOff+k-1]||mk<mm[mOff+k+1])continue;
   const l=Math.log(Math.max(1e-20,mm[mOff+k-1])),m=Math.log(Math.max(1e-20,mk)),r=Math.log(Math.max(1e-20,mm[mOff+k+1]));
   const d=l-2*m+r,off=d<0?clamp(.5*(l-r)/d,-.5,.5):0;
   let hz=(k+off)*binHz;
   if(prevAngZ&&nextAngZ){
    const wHop=wHopStep*k,ak=angZ[aOff+k];
    const d1=wrap(ak-prevAngZ[pOff+k]-wHop),d2=wrap(nextAngZ[nOff+k]-ak-wHop);
    if(Math.abs(d1-d2)<.7){
     const est=k*binHz+.5*(d1+d2)*estScale;
     if(Math.abs(est-k*binHz)<=binHz*.52)hz=est;
    }
   }
   out.push({b:k,hz:clamp(hz,(k-.5)*binHz,(k+.5)*binHz),az:angZ[aOff+k]});
  }
  return out;
 }
 /** a donor for the Donor brush, analysed once at the session rate: per frame the mono spectrum (complex sum of its channels), its envelope
     rows, peak-locked PV peak table, per-frame pitch/confidence + canonical spectral anchor (refHz > 0), and
     band loudness rows; plus the time-averaged timbre (timing "Average") */
 function prepDonor(excerpt,sr,/** @type {{ lo: number; hi: number } | null} */ band=null,/** @type {Record<string, any> | null} */ opts=null){
  const hiRes=!!opts?.highRes;
  const len=excerpt.channels[0].length,an=analyze(excerpt,sr,excerpt.start,excerpt.start+len),ax=axis(sr),C=an.channels;
  /* a captured band (lo / hi Hz): only that part of the donor counts, soft edges of 1/6 octave */
  const bw=band?new Float64Array(K):null;if(bw&&band){const e=Math.LN2/6;for(let k=0;k<K;k++){const hz=Math.max(1,k*ax.binHz),d=Math.max(Math.log(band.lo/hz),Math.log(hz/band.hi));bw[k]=d<=0?1:d>=e?0:.5+.5*Math.cos(Math.PI*d/e)}}
  const m0=an.lay.inFirst,F=Math.max(1,an.lay.inLast-m0+1),R=ROWS,invF=1/F,invC=1/C;
  const re=new Float32Array(F*K),im=new Float32Array(F*K),mag=new Float32Array(F*K),angZp=new Float32Array(F*K);
  const env=new Float32Array(F*R),loud=new Float32Array(F*R),avgMag=new Float64Array(K),avgEnv=new Float64Array(R),avgLoud=new Float64Array(R);
  const harm=new Float32Array(F*K),noise=new Float32Array(F*K),avgHarm=new Float64Array(K),avgNoise=new Float64Array(K);
  const tot=new Float32Array(F),rms=new Float32Array(F),flux=new Float32Array(F),f0=new Float32Array(F),pitchConf=new Float32Array(F);
  const peaks=new Array(F);
  let avgTot=0,peakRms=0,peakFrame=0;
  const mm=new Float64Array(K),prevMm=new Float64Array(K),er=new Float64Array(R),bandE=new Float64Array(R),cs=new Float64Array(R+1),wl=Math.max(2,Math.round((R-1)*(Math.LN2/3)/ax.span));
  const rowIdx=ax.rowIdx,axU=ax.u,s0Spec=an.spec[0],s1Spec=C>1?an.spec[1]:null,PI=Math.PI;
  for(let f=0;f<F;f++){
   const m=Math.min(an.lay.frames-1,m0+f),mo=m*K,fo=f*K;let eSum=0,flSum=0;
   for(let k=0;k<K;k++){
    let a=s0Spec.re[mo+k],b=s0Spec.im[mo+k];if(s1Spec){a+=s1Spec.re[mo+k];b+=s1Spec.im[mo+k]}
    const sc=bw?bw[k]*invC:invC;a*=sc;b*=sc;
    re[fo+k]=a;im[fo+k]=b;const mg=Math.sqrt(a*a+b*b);mm[k]=mg;mag[fo+k]=mg;avgMag[k]+=mg*invF;
    /* zero-phase angle removes the causal Hann window's alternating (-1)^k sign across each partial's main lobe */
    const p=Math.atan2(b,a);angZp[fo+k]=(k&1)?(p>0?p-PI:p+PI):p;
    eSum+=mg*mg;if(f>0){const df=mg-prevMm[k];if(df>0)flSum+=df}
   }
   rms[f]=Math.sqrt(eSum/K);flux[f]=flSum/K;
   if(rms[f]>peakRms){peakRms=rms[f];peakFrame=f}
   const pt=acfPitch(mm,sr);f0[f]=pt.hz;pitchConf[f]=pt.conf;
   prevMm.set(mm);
   envRows(mm,ax,er);const erOff=f*R;for(let r=0;r<R;r++){const v=er[r];env[erOff+r]=v;avgEnv[r]+=v*invF}
   /* band loudness: energy of the bins of ±1/3 octave around each row, log */
   bandE.fill(0);for(let k=1;k<K-1;k++){if(axU[k]<0||axU[k]>1)continue;bandE[rowIdx[k]]+=mm[k]*mm[k]}
   cs[0]=0;for(let r=0;r<R;r++)cs[r+1]=cs[r]+bandE[r];
   for(let r=0;r<R;r++){const v=.5*Math.log(Math.max(1e-18,cs[Math.min(R,r+wl+1)]-cs[Math.max(0,r-wl)]));loud[erOff+r]=v;avgLoud[r]+=v*invF}
   const t=.5*Math.log(Math.max(1e-18,cs[R]));tot[f]=t;avgTot+=t*invF;
  }
  for(let f=0;f<F;f++){
   const fo=f*K;
   peaks[f]=extractFramePeaks(mag,angZp,ax.binHz,f>0?angZp:null,f+1<F?angZp:null,fo,fo,fo-K,fo+K);
   if(hiRes&&f0[f]>0&&peaks[f].length>=2){
    /* Desktop Hi-Res: harmonic-comb f0 refinement against instant-frequency peak tracks (±3% search, sub-cent accuracy) */
    const coarse=f0[f],pks=peaks[f];
    let bestF=coarse,bestS=-1;
    const cands=[coarse];
    for(let i=0;i<Math.min(18,pks.length);i++){
     const hz=pks[i].hz,loH=Math.max(1,Math.ceil(hz/(coarse*1.03))),hiH=Math.min(32,Math.floor(hz/(coarse*.97)));
     for(let h=loH;h<=hiH;h++)cands.push(hz/h);
    }
    for(let ci=0;ci<cands.length;ci++){
     const cf=cands[ci];let sSum=0,wSum=0;
     for(let i=0;i<Math.min(24,pks.length);i++){
      const hz=pks[i].hz,h=Math.round(hz/cf);if(h<1||h>32)continue;
      const tol=Math.max(1.0,ax.binHz*.12,hz*.0015),err=(hz-h*cf)/tol,w=Math.sqrt(mag[fo+pks[i].b]+1e-12);
      sSum+=w*Math.exp(-.5*err*err);wSum+=w;
     }
     const sc=wSum>1e-12?sSum/wSum:0;
     if(sc>bestS){bestS=sc;bestF=cf}
    }
    f0[f]=bestF;
   }
  }
  /* Harmonic vs. Aperiodic/Breath/Transient separation per frame & bin — O(1) sliding time sum + O(1) frequency prefix sum (10x faster, identical result) */
  const tWin=Math.min(hiRes?4:2,F-1),tRun=new Float64Array(K),fPref=new Float64Array(K+1);
  for(let j=0;j<=tWin&&j<F;j++){const jo=j*K;for(let k=1;k<K-1;k++)tRun[k]+=mag[jo+k]}
  for(let f=0;f<F;f++){
   if(f>0){
    const addF=f+tWin,subF=f-tWin-1;
    if(addF<F){const ao=addF*K;for(let k=1;k<K-1;k++)tRun[k]+=mag[ao+k]}
    if(subF>=0){const so=subF*K;for(let k=1;k<K-1;k++)tRun[k]-=mag[so+k]}
   }
   const fLo=f>tWin?f-tWin:0,fHi=f+tWin<F-1?f+tWin:F-1,invTCnt=1/(fHi-fLo+1),base=f*K;
   fPref[0]=0;fPref[1]=0;for(let k=1;k<K-1;k++)fPref[k+1]=fPref[k]+mag[base+k];fPref[K]=fPref[K-1];
   for(let k=1;k<K-1;k++){
    const cur=mag[base+k];if(cur<=1e-12)continue;
    const tAvg=tRun[k]*invTCnt;
    const kLo=k>7?k-6:1,kHi=k<K-8?k+6:K-2;
    const exLo=k>1?k-1:1,exHi=k<K-2?k+1:K-2;
    const fSum=(fPref[kHi+1]-fPref[kLo])-(fPref[exHi+1]-fPref[exLo]);
    const fCnt=(kHi-kLo+1)-(exHi-exLo+1);
    const fBg=fCnt>0?fSum/fCnt:cur;
    const hSupport=(cur<tAvg?cur:tAvg)*clamp(cur/(fBg*1.35+1e-12),0,2);
    const nSupport=fBg+(cur>tAvg?cur-tAvg:0);
    const invNorm=cur/Math.sqrt(hSupport*hSupport+nSupport*nSupport+1e-18);
    const hv=hSupport*invNorm,nv=nSupport*invNorm;
    harm[base+k]=hv;noise[base+k]=nv;avgHarm[k]+=hv*invF;avgNoise[k]+=nv*invF;
   }
  }
  /* Structural segmentation of the Donor: skip leading/trailing silence, isolate true Attack, stable Sustain Core, and Release tail */
  const silThr=peakRms*.008;/* ~ -42 dB */
  let activeStart=0;while(activeStart<F-1&&rms[activeStart]<silThr)activeStart++;
  let activeEnd=F-1;while(activeEnd>activeStart&&rms[activeEnd]<silThr)activeEnd--;
  const activeLen=Math.max(1,activeEnd-activeStart+1);
  let activeE=0;for(let f=activeStart;f<=activeEnd;f++)activeE+=rms[f]*rms[f];
  const activeRms=Math.sqrt(activeE/activeLen);
  let peakFl=0;for(let f=activeStart;f<=activeEnd;f++)if(flux[f]>peakFl)peakFl=flux[f];
  let attackEnd=clamp(peakFrame,activeStart,activeEnd);
  const maxAtk=activeStart+Math.min(18,Math.max(1,Math.floor(activeLen*.35)));
  while(attackEnd<maxAtk&&flux[attackEnd+1]>peakFl*.25)attackEnd++;
  attackEnd=clamp(attackEnd,activeStart,Math.max(activeStart,activeEnd-1));
  const susFloor=peakRms*.125;
  let susStart=clamp(attackEnd,activeStart,activeEnd),susEnd=activeEnd;
  while(susEnd>susStart&&rms[susEnd]<susFloor)susEnd--;
  if(susEnd-susStart<2){susStart=activeStart;susEnd=activeEnd}
  const struct={activeStart,attackEnd,susStart,susEnd,activeEnd,peakFrame,peakRms};
  /* Canonical Donor pitch anchor (refHz > 0 ALWAYS):
     - Tonal donors: median confident f0 across active frames (+ smoothed f0s over ±25 frames for Donor Vibrato mode).
     - Inharmonic / metallic / breath / complex donors: log-energy spectral centroid / peak anchor clamped to [110, 660] Hz (fallback 220 Hz),
       just like Spectral Forge Sound Material · Motion so the donor ALWAYS tracks the carrier's melody & glissandos! */
  const tonalF0s=[];
  for(let f=activeStart;f<=activeEnd;f++)if(f0[f]>0&&pitchConf[f]>=.62&&rms[f]>=peakRms*.05)tonalF0s.push(f0[f]);
  tonalF0s.sort((a,b)=>a-b);
  const tonal=tonalF0s.length>=Math.max(1,Math.floor(activeLen*.12));
  let refHz=220;
  if(tonal)refHz=tonalF0s[tonalF0s.length>>1];
  else{
   let wSum=0,logSum=0;
   for(let k=2;k<K-1;k++){const hz=k*ax.binHz;if(hz<60||hz>4000)continue;const e=avgMag[k]*avgMag[k];wSum+=e;logSum+=e*Math.log(hz)}
   if(wSum>1e-18)refHz=clamp(Math.exp(logSum/wSum),110,660);
  }
  const f0s=new Float32Array(F);
  for(let f=0;f<F;f++){
   const w=[];for(let j=Math.max(0,f-25);j<=Math.min(F-1,f+25);j++)if(f0[j]>0)w.push(f0[j]);
   w.sort((a,b)=>a-b);f0s[f]=w.length?w[w.length>>1]:refHz;
  }
  const avgAngZp=new Float32Array(K);
  for(let k=0;k<K;k++)avgAngZp[k]=angZp[peakFrame*K+k];
  const avgPeaks=extractFramePeaks(avgMag,avgAngZp,ax.binHz,null,null);
  /* Active 85th-percentile reference loudness (immune to silent gaps dragging down the mean & causing +18 dB Motion clipping) */
  const actFrames=[];
  for(let f=activeStart;f<=activeEnd;f++)if(rms[f]>=peakRms*.05)actFrames.push(f);
  if(!actFrames.length)for(let f=activeStart;f<=activeEnd;f++)actFrames.push(f);
  const pIdx=Math.floor((actFrames.length-1)*.85);
  const totSorted=actFrames.map(f=>tot[f]).sort((a,b)=>a-b);
  const refTot=totSorted.length?totSorted[pIdx]:avgTot;
  const refLoud=new Float32Array(R),rowTmp=new Float64Array(actFrames.length);
  for(let r=0;r<R;r++){
   for(let i=0;i<actFrames.length;i++)rowTmp[i]=loud[actFrames[i]*R+r];
   rowTmp.sort();refLoud[r]=actFrames.length?rowTmp[pIdx]:avgLoud[r];
  }
  /* Smooth band-activity weight (0..1) so Motion never suffers hard bandOK step discontinuities across adjacent bins */
  let topRef=-1e9;for(let r=0;r<R;r++)if(refLoud[r]>topRef)topRef=refLoud[r];
  const bandWeight=new Float32Array(R),bandOK=new Uint8Array(R);
  for(let r=0;r<R;r++){
   const u=clamp((refLoud[r]-(topRef-4.0))/1.8,0,1);
   bandWeight[r]=u*u*(3-2*u);
   bandOK[r]=refLoud[r]>topRef-3.45?1:0;
  }
  return {F,re,im,mag,angZp,harm,noise,env,loud,avgMag:Float32Array.from(avgMag),avgAngZp,avgHarm:Float32Array.from(avgHarm),avgNoise:Float32Array.from(avgNoise),avgEnv:Float32Array.from(avgEnv),avgLoud:Float32Array.from(avgLoud),refLoud,refTot,tot,avgTot,rms,activeRms,f0,f0s,pitchConf,refHz,tonal,peaks,avgPeaks,bandOK,bandWeight,struct,sr,hiRes};
 }
 /** the CARRIER SKELETON (Transform-to-Carrier harmonic salience + GCD octave guard): from partial tracks (partials()), per frame up to
     maxNotes polyphonic voices — each with persistent voice ID (vid), continuous slope-predicted linking across counter-moving glissandos,
     splits (inheriting age with a new independent vid), portamento bridging, noteLen, and energy flux.
     → {f0, w, vAmp, vid, age, noteLen, flux, onsets, notes, maxNotes} */
 function skeleton(tracks,frames,{maxNotes=4,minRel=.15}={}){
  /** @type {[hz: number, level: number][][]} */
  const pts=Array.from({length:frames},()=>[]);
  for(const t of tracks)for(let i=0;i<t.f.length;i++){const m=t.m0+i;if(m>=0&&m<frames&&t.a[i]>0)pts[m].push([t.f[i],t.a[i]])}
  const gcd=(/** @type {number} */ a,/** @type {number} */ b)=>b?gcd(b,a%b):a;
  const near=(/** @type {number} */ f,/** @type {number} */ f0,/** @type {number} */ h)=>Math.abs(1200*Math.log2(f/(h*f0)))<42;
  const raw=new Float32Array(frames*maxNotes),rw=new Float32Array(frames*maxNotes),rAmp=new Float32Array(frames*maxNotes);
  for(let m=0;m<frames;m++){
   const P0=pts[m].sort((x,y)=>y[1]-x[1]);if(!P0.length)continue;
   const maxA=P0[0][1];if(!(maxA>0))continue;
   const res=P0.map(p=>p[1]/maxA),chosen=[];let first=0;
   const cands=new Map();
   for(let i=0,n=0;i<P0.length&&n<16;i++){
    n++;for(let h=1;h<=6;h++){
     const f=P0[i][0]/h;if(f<40||f>3200)continue;
     const key=Math.round(1200*Math.log2(f)/15);if(!cands.has(key))cands.set(key,f);
    }
   }
   for(let j=0;j<maxNotes;j++){
    let best=null;
    for(const f0 of cands.values()){
     /* Never spawn a duplicate voice within 65 ct of an already-extracted voice */
     if(chosen.some(ef=>Math.abs(1200*Math.log2(f0/ef))<65))continue;
     /* If f0 sits on an integer harmonic (h=2..8) of an already-extracted lower voice, allow it ONLY when
        genuine unexplained excess energy remains at f0 (real upper chord voice like Octave / 5th / Maj 3rd over bass). */
     const isHarmOfChosen=chosen.some(ef=>{const hh=Math.round(f0/ef);return hh>=2&&hh<=8&&Math.abs(1200*Math.log2(f0/(hh*ef)))<48});
     let sc=0,div=0,fund=0,fSum=0,wSum=0,cnt=0,eSum=0,minH=99;
     for(let i=0;i<P0.length;i++){
      if(res[i]<.008)continue;
      const pf=P0[i][0],h=Math.round(pf/f0);
      if(h<1||h>20||!near(pf,f0,h))continue;
      const wt=Math.pow(res[i],.8)/Math.pow(h,.25);
      sc+=wt;div=gcd(div,h);if(h===1)fund=res[i];if(h<minH)minH=h;
      /* Higher harmonics are h× sharper in frequency when close fundamentals pull each other in the low FFT bins */
      const fWt=wt*Math.min(h,4);
      fSum+=(pf/h)*fWt;wSum+=fWt;cnt++;eSum+=P0[i][1]*P0[i][1];
     }
     /* Missing fundamental handling:
        - Merged close fundamentals (e.g. 280+320 Hz at 48 kHz merging into a single lobe at 295 Hz) have a strong peak
          within 42 Hz of f0 (nearFund): allow gentle penalty (0.88) when >=3 harmonics with gcd=1 and minH<=2 exist.
        - True missing fundamental (NO energy near f0): require consecutive low harmonics including h=5 and apply strong
          penalty (0.42) so a phantom sub-octave (e.g. C3=131 Hz) NEVER steals a real fifth chord (C4+G4)! */
     if(!cnt)continue;
     if(isHarmOfChosen){
      /* Real upper chord tone on a bass harmonic must carry clear unexplained fundamental energy + harmonic support */
      if(fund<.16)continue;
      if(cnt<2&&fund<.32)continue;
      sc*=.88;
     }
     if(!fund){
      if(cnt<3||div!==1||minH>2)continue;
      const nearFund=P0.some(p=>p[1]>=.04*maxA&&Math.abs(p[0]-f0)<42);
      if(nearFund)sc*=.88;
      else{
       const hasH5=P0.some((p,idx)=>res[idx]>=.015&&near(p[0],f0,5));
       const h5Is2nd=P0.some((p,idx)=>res[idx]>=.20&&near(p[0],f0*2.5,1));
       if(cnt<4||!hasH5||h5Is2nd)continue;
       sc*=.72;
      }
     }
     if(cnt===1){
      if(fund<.35)continue;
      /* Suppress a single leftover peak that is just the merged FFT fundamental lobe of close already-extracted voices */
      if(chosen.some(ef=>Math.abs(f0-ef)<38))continue;
      sc*=.65;
     }
     if(fund>0&&cnt>=2){
      let lowMiss=0;for(let h=2;h<=Math.min(5,Math.floor(P0[0][0]/f0));h++)if(!P0.some((p,idx)=>res[idx]>=.008&&near(p[0],f0,h)))lowMiss++;
      if(lowMiss>=2&&fund<.18)sc*=.55;
     }
     sc*=1+.025*Math.min(5,cnt-1);
     if(!best||sc>best.sc+1e-9)best={hz:fSum/wSum,sc,amp:Math.sqrt(eSum)};
    }
    if(!best||best.sc<.08||(j&&best.sc<minRel*first))break;
    if(!j)first=best.sc;
    chosen.push(best.hz);
    raw[m*maxNotes+j]=best.hz;rw[m*maxNotes+j]=best.sc;rAmp[m*maxNotes+j]=best.amp;
    /* Envelope-aware harmonic subtraction: wipe normal smoothly-decaying overtones of best.hz to 0, while preserving
       prominent local excess at h>=2 (e.g. a real chord voice playing a 5th/3rd/octave above a bass note!). */
    const hAmp=new Float64Array(33),hIdx=new Int32Array(33).fill(-1);
    for(let i=0;i<P0.length;i++){
     if(!(res[i]>0))continue;
     const h=Math.round(P0[i][0]/best.hz);
     if(h>=1&&h<=32&&Math.abs(1200*Math.log2(P0[i][0]/(h*best.hz)))<48){
      if(res[i]>hAmp[h]){hAmp[h]=res[i];hIdx[h]=i}
     }
    }
    const f1=hAmp[1]||hAmp[2]*.85;
    for(let i=0;i<P0.length;i++){
     if(!(res[i]>0))continue;
     const h=Math.round(P0[i][0]/best.hz);
     if(h<1||h>32||Math.abs(1200*Math.log2(P0[i][0]/(h*best.hz)))>=48)continue;
     if(h===1||h>16){res[i]=0;continue}
     const capPrev=f1>0&&h>2?f1/Math.pow(h-1,.65)*1.45:Infinity;
     const capNext=f1>0?f1/Math.pow(h+1,.65)*1.45:Infinity;
     const prevA=h>1?Math.min(hAmp[h-1],capPrev):f1,nextA=h<32?Math.min(hAmp[h+1],capNext):0;
     const envNeighbor=prevA>0&&nextA>0?Math.sqrt(prevA*nextA):(prevA>0?prevA*.82:0);
     const envDecay=f1>0?f1/Math.pow(h,.65):0;
     /* Smooth solo-instrument overtones (even formant peaks) stay below max(envDecay, envNeighbor)*1.42;
        an independent upper voice sitting on h=2..16 spikes sharply above both and retains its excess energy! */
     const explain=h===2?Math.max(f1*1.28,envNeighbor*1.35):Math.max(envDecay*1.35,envNeighbor*1.45);
     if(res[i]>explain*1.15)res[i]=Math.max(0,res[i]-explain);
     else res[i]=0;
    }
   }
  }
  const en=tracks.energy||null;
  /* Allow fast glissandos (up to 120 ct/frame) to survive the persistence filter while dropping isolated 1-frame glitches */
  const has=(/** @type {number} */ m,/** @type {number} */ f)=>{if(m<0||m>=frames)return false;for(let j=0;j<maxNotes;j++){const g=raw[m*maxNotes+j];if(g>0&&Math.abs(1200*Math.log2(g/f))<120)return true}return false};
  const f0=new Float32Array(frames*maxNotes),w=new Float32Array(frames*maxNotes),vAmp=new Float32Array(frames*maxNotes);
  const vid=new Int32Array(frames*maxNotes),age=new Int32Array(frames*maxNotes),noteLen=new Int32Array(frames*maxNotes),prevIdx=new Int32Array(frames*maxNotes).fill(-1),onsets=new Int32Array(frames).fill(-1);
  const vSlope=new Float32Array(frames*maxNotes).fill(1),onsetFired=new Set();
  let notes=0,last=-1,nextVid=1;
  for(let m=0;m<frames;m++){
   let mx=0;const cur=[];
   for(let j=0;j<maxNotes;j++){const g=raw[m*maxNotes+j];if(g>0&&(has(m-1,g)||has(m+1,g))){f0[m*maxNotes+j]=g;w[m*maxNotes+j]=rw[m*maxNotes+j];vAmp[m*maxNotes+j]=rAmp[m*maxNotes+j];mx=Math.max(mx,rw[m*maxNotes+j]);cur.push(j)}}
   for(const j of cur)w[m*maxNotes+j]/=mx||1;
   /* Greedy slope-predicted closest-pair linking keeps counter-moving & crossing glissandos locked to their own voice IDs */
   const matchedCur=new Uint8Array(maxNotes),usedPrev=new Set();
   for(let b=1;b<=4&&m-b>=0;b++){
    const pairs=[];
    for(const j of cur){
     if(matchedCur[j])continue;
     const g=f0[m*maxNotes+j];
     for(let i=0;i<maxNotes;i++){
      const pIdx=(m-b)*maxNotes+i,p=f0[pIdx];if(!(p>0))continue;
      const pred=p*Math.pow(vSlope[pIdx]||1,b);
      const d=Math.min(Math.abs(1200*Math.log2(pred/g)),Math.abs(1200*Math.log2(p/g)));
      if(d<165)pairs.push({j,i,pIdx,b,d});
     }
    }
    pairs.sort((a,b2)=>a.d-b2.d);
    for(const pr of pairs){
     if(matchedCur[pr.j])continue;
     const idx=m*maxNotes+pr.j,pVid=vid[pr.pIdx];
     matchedCur[pr.j]=1;
     age[idx]=age[pr.pIdx]+pr.b;prevIdx[idx]=pr.pIdx;
     const sl=Math.pow(f0[idx]/f0[pr.pIdx],1/pr.b);
     vSlope[idx]=Math.abs(Math.log2(sl))<.22?sl:1;
     /* First (closest) branch inherits existing vid; a split branch inherits age (no fake re-attack) with a fresh independent vid */
     if(!usedPrev.has(pVid)){usedPrev.add(pVid);vid[idx]=pVid}else{vid[idx]=nextVid++;onsetFired.add(vid[idx])}
     if(age[idx]<=2&&w[idx]>=.3&&!onsetFired.has(vid[idx])){onsetFired.add(vid[idx]);last=m-age[idx];notes++}
    }
   }
   /* Remaining unmatched notes: check portamento bridge over 5..15 frames (smeared fast glides), else genuine new note onset */
   for(const j of cur){
    if(matchedCur[j])continue;
    const idx=m*maxNotes+j,g=f0[idx];
    let best=-1,bm=-1;
    if(en){
     for(let b=5;b<=15&&m-b>=0&&best<0;b++){
      let ok=true,empty=0;
      for(let x=m-b+1;x<=m&&ok;x++){if(en[x]>2*Math.max(en[x-1],1e-12)||en[x]<.1*en[m-b])ok=false;if(x<m){let any=false;for(let i=0;i<maxNotes;i++)if(f0[x*maxNotes+i]>0)any=true;if(!any)empty++}}
      if(!ok)break;if(empty<2)continue;
      let bd2=1501;for(let i=0;i<maxNotes;i++){const p=f0[(m-b)*maxNotes+i];if(!(p>0))continue;const d=Math.abs(1200*Math.log2(p/g));if(d<bd2){bd2=d;best=i;bm=m-b}}
     }
    }
    if(best>=0){const pIdx=bm*maxNotes+best;age[idx]=age[pIdx]+(m-bm);prevIdx[idx]=pIdx;vid[idx]=vid[pIdx]||nextVid++}
    else{age[idx]=0;vid[idx]=nextVid++;if(w[idx]>=.3){onsetFired.add(vid[idx]);last=m;notes++}}
   }
   onsets[m]=last;
  }
  /* Back-propagate total noteLen along each tracked Carrier voice so elastic Donor mapping knows each note's exact duration */
  for(let m=frames-1;m>=0;m--){
   for(let j=0;j<maxNotes;j++){
    const idx=m*maxNotes+j;if(!(f0[idx]>0))continue;
    const curLen=Math.max(noteLen[idx],age[idx]+1);noteLen[idx]=curLen;
    const p=prevIdx[idx];if(p>=0&&curLen>noteLen[p])noteLen[p]=curLen;
   }
  }
  /* Normalized positive Carrier energy flux (0..1) so Donor transients/breath breathe with Carrier attacks */
  const flux=new Float32Array(frames);
  if(en){
   let mxFl=0;
   for(let m=1;m<frames;m++){const d=Math.log(en[m]+1e-12)-Math.log(en[m-1]+1e-12);if(d>0){flux[m]=d;if(d>mxFl)mxFl=d}}
   if(mxFl>1e-9)for(let m=0;m<frames;m++)flux[m]=clamp(flux[m]/mxFl,0,1);
  }
  return {f0,w,vAmp,vid,age,noteLen,flux,onsets,notes,maxNotes};
 }
 /** partial tracking over an analysed session (L+R power summed): per frame the spectral peaks (≥ −floorDb under the frame maximum,
     parabolic on dB → sub-bin frequency), linked from frame to frame by the nearest frequency within ±maxCents (one frame gap allowed);
     tracks shorter than minFrames are dropped. → [{id, m0, f:Float32Array (Hz), a:Float32Array (linear magnitude), med (Hz)}] (frames = session columns) */
 function partials(/** @type {SpectralAnalysis} */ an,{floorDb=54,maxPeaks=48,maxCents=65,minFrames=5,hpss=/** @type {Float32Array | null} */ (null)}={}){
  const {lay,spec,channels:C,sampleRate:sr}=an,binHz=sr/N,lo=Math.max(2,Math.ceil(MIN_HZ/binHz)),hi=Math.min(K-2,Math.floor(maxHz(sr)/binHz));
  const pw=new Float64Array(K),done=[],active=[],energy=new Float64Array(lay.frames);let id=0;
  for(let m=lay.inFirst;m<=lay.inLast;m++){
   const off=m*K;
   let mx=0;
   for(let k=0;k<K;k++){
    let e=0;for(let c=0;c<C;c++){const r=spec[c].re[off+k],i=spec[c].im[off+k];e+=r*r+i*i}
    if(hpss&&k>=lo&&k<=hi)e*=hpss[off+k];
    pw[k]=e;if(e>mx)mx=e;
   }
   {let e=0;for(let k=lo;k<=hi;k++)e+=pw[k];energy[m]=e}
   const thr=mx*Math.pow(10,-floorDb/10),peaks=[];
   if(mx>1e-12)for(let k=lo;k<=hi;k++){const e=pw[k];if(e<thr||e<=pw[k-1]||e<pw[k+1])continue;const a=10*Math.log10(pw[k-1]+1e-30),b=10*Math.log10(e),g=10*Math.log10(pw[k+1]+1e-30),d=a-2*b+g,q=d<0?.5*(a-g)/d:0;peaks.push({f:(k+q)*binHz,a:Math.sqrt(Math.pow(10,(b-.25*(a-g)*q)/10)/C)})}
   peaks.sort((x,y)=>y.a-x.a);if(peaks.length>maxPeaks)peaks.length=maxPeaks;
   const used=new Set();
   /* linking predicts a glide: the next frequency continues the track's last step (portamento keeps one track instead of breaking every frame) */
   for(const pk of peaks){let best=null,bd=maxCents;for(const t of active){if(used.has(t))continue;const pred=t.lf*Math.pow(t.slope||1,m-t.lm),d=Math.min(Math.abs(1200*Math.log2(pk.f/pred)),Math.abs(1200*Math.log2(pk.f/t.lf)));if(d<bd){bd=d;best=t}}
    if(best){used.add(best);while(best.f.length<m-best.m0){best.f.push(best.lf);best.a.push(0)}best.slope=Math.pow(pk.f/best.lf,1/Math.max(1,m-best.lm));if(Math.abs(Math.log2(best.slope))>.2)best.slope=1;best.f.push(pk.f);best.a.push(pk.a);best.lf=pk.f;best.lm=m}
    else{const t={id:++id,m0:m,f:[pk.f],a:[pk.a],lf:pk.f,lm:m};active.push(t);used.add(t)}}
   for(let i=active.length-1;i>=0;i--)if(m-active[i].lm>1){done.push(active[i]);active.splice(i,1)}
  }
  done.push(...active);
  /** @type {any} */
  const out=done.filter(t=>t.f.length>=minFrames).map(t=>{const f=Float32Array.from(t.f),srt=[...t.f].sort((x,y)=>x-y);return {id:t.id,m0:t.m0,f,a:Float32Array.from(t.a),med:srt[srt.length>>1]}});
  out.energy=energy;/* frame energy (skeleton: a glide that smears the spectrum keeps sounding) */return out;
 }
 /** fast root & observed scale-degree estimate from skeleton voices (works on short selections down to 0.5 s where full 4 s analysis cannot run) */
 function quickTonalEstimate(/** @type {SpectralAnalysis} */ an,period=1200){
  const tracks=partials(an),sk=skeleton(tracks,an.lay.frames,{maxNotes:6}),NN=sk.maxNotes,M=an.lay.frames;
  const obs=[];
  for(let m=0;m<M;m++){
   let lowF=Infinity;
   for(let j=0;j<NN;j++){const f=sk.f0[m*NN+j];if(f>0&&f<lowF)lowF=f}
   for(let j=0;j<NN;j++){
    const idx=m*NN+j,f=sk.f0[idx];if(!(f>0))continue;
    const isBass=Math.abs(f-lowF)<1;
    obs.push({f,c:1200*Math.log2(f/440),w:(sk.w[idx]||1)*(isBass?1.8:1),bass:isBass});
   }
  }
  if(!obs.length)return null;
  const modP=(/** @type {number} */ x)=>((x%period)+period)%period,L=Math.ceil(period),H=new Float64Array(L);
  for(const o of obs){const bin=Math.round(modP(o.c))%L;for(let d=-12;d<=12;d++)H[(bin+d+L)%L]+=o.w*(1-Math.abs(d)/13)}
  let bestC=0,bestV=0,tot=0;
  for(let i=0;i<L;i++){tot+=H[i];if(H[i]>bestV){bestV=H[i];bestC=i}}
  if(!(bestV>0))return null;
  /* refine root Hz from observations near bestC (preferring bass register) */
  const nearRoot=obs.filter(o=>{let d=modP(o.c)-bestC;d-=period*Math.round(d/period);return Math.abs(d)<=35});
  const bassNear=nearRoot.filter(o=>o.bass);
  const pick=bassNear.length?bassNear:nearRoot;
  const fs=pick.map(o=>o.f).sort((a,b)=>a-b),rootHz=fs[fs.length>>1]||440*Math.pow(2,bestC/1200);
  /* cluster observed pitch classes relative to rootHz */
  const rel=obs.map(o=>({pc:modP(1200*Math.log2(o.f/rootHz)),w:o.w})).sort((a,b)=>a.pc-b.pc);
  /** @type {PitchCluster[]} */
  const cl=[];
  for(const r of rel){
   const prev=cl.at(-1);
   if(prev&&Math.abs(r.pc-prev.c)<=38){prev.c=(prev.c*prev.w+r.pc*r.w)/(prev.w+r.w);prev.w+=r.w}
   else cl.push({c:r.pc,w:r.w});
  }
  if(cl.length>1&&period-/** @type {PitchCluster} */ (cl.at(-1)).c+cl[0].c<=38){const a=cl[0],b=/** @type {PitchCluster} */ (cl.pop());a.c=modP((a.c*a.w+(b.c-period)*b.w)/(a.w+b.w));a.w+=b.w}
  const maxW=Math.max(...cl.map(x=>x.w),1e-9);
  const degrees=cl.filter(x=>x.w>=maxW*.08).map(x=>modP(x.c)).sort((a,b)=>a-b);
  return {rootHz,degrees,confidence:clamp(bestV/Math.max(1e-9,tot/14),0,1),observations:obs.length};
 }
 // Resolve sub-bin bias of the magnitude parabola using phase advance on
 // both sides of each tracked peak. Sum cross spectra, never L+R samples.
 function refineGridPeaks(/** @type {SpectralAnalysis} */ an,tracks){
  const hz=an.sampleRate/N,cycles=an.sampleRate/(2*HOP);
  for(const t of tracks)for(let i=1;i<t.f.length-1;i++){
   if(!t.a[i-1]||!t.a[i]||!t.a[i+1])continue;
   const f=t.f[i],k=Math.round(f/hz),o=(t.m0+i)*K+k;
   let x=0,y=0,e0=0,e1=0;
   for(const sp of an.spec){
    const ar=sp.re[o-K],ai=sp.im[o-K],br=sp.re[o+K],bi=sp.im[o+K];
    x+=ar*br+ai*bi;y+=ar*bi-ai*br;
    e0+=ar*ar+ai*ai;e1+=br*br+bi*bi;
   }
   if(Math.min(e0,e1)<.25*Math.max(e0,e1)||x*x+y*y<.9*e0*e1)continue;
   const turns=Math.atan2(y,x)/TAU;
   const estimate=cycles*(turns+Math.round(f/cycles-turns));
   if(Math.abs(estimate-f)<.19*hz)t.f[i]=estimate;
  }
 }
 // Shared overtones (e.g. 3:2) pull neighbouring pitch estimates together.
 // Re-estimate each voice using only peaks that have an unambiguous owner.
 function refineGridVoices(tracks,sk){
  const n=sk.maxNotes,points=Array.from({length:sk.f0.length},()=>/** @type {{ f: number; w: number }[]} */ ([]));
  for(const t of tracks)for(let i=0;i<t.f.length;i++){
   if(!t.a[i])continue;
   const f=t.f[i],start=(t.m0+i)*n;
   let owner=-1,h=0;
   for(let j=start;j<start+n;j++){
    const root=sk.f0[j];if(!root)continue;
    const k=Math.round(f/root);
    if(k<1||k>16||Math.abs(1200*Math.log2(f/(k*root)))>38)continue;
    if(owner!==-1){owner=-1;break}
    owner=j;h=k;
   }
   if(owner>=0)points[owner].push({f:f/h,w:t.a[i]*Math.min(2,Math.sqrt(h))});
  }
  for(let j=0;j<points.length;j++){
   const ps=points[j];if(ps.length<2)continue;
   ps.sort((a,b)=>a.f-b.f);
   let half=ps.reduce((s,p)=>s+p.w,0)/2,centre=sk.f0[j];
   for(const p of ps){half-=p.w;if(half<=0){centre=p.f;break}}
   let sum=0,weight=0;
   for(const p of ps){
    const err=1200*Math.log2(p.f/centre),w=p.w/(1+(err/7)**2);
    weight+=w;sum+=p.f*w;
   }
   if(weight>0)sk.f0[j]=sum/weight;
  }
 }
 // Compare peak power to the local noise floor outside its Hann lobe.
 // Uses the lower quartile of surrounding bins so closely-spaced chord voices in
 // dense mixes never inflate the noise-bed estimate while broadband noise stays rejected.
 const _bedBuf=new Float64Array(16);
 function gridContrast(spec,/** @type {number} */ o,/** @type {number} */ k){
  let peak=0,count=0;
  for(const sp of spec)peak+=sp.re[o+k]**2+sp.im[o+k]**2;
  for(let j=-9;j<=9;j++){
   if(Math.abs(j)<3||k+j<1||k+j>=K)continue;
   let p=0;for(const sp of spec)p+=sp.re[o+k+j]**2+sp.im[o+k+j]**2;
   _bedBuf[count++]=p;
  }
  if(!count)return 0;
  for(let i=1;i<count;i++){const v=_bedBuf[i];let j=i-1;while(j>=0&&_bedBuf[j]>v){_bedBuf[j+1]=_bedBuf[j];j--}_bedBuf[j+1]=v}
  const bed=_bedBuf[count>>1];
  return peak/(bed+1e-20);
 }
 // Noise bursts produce short chains of randomly aligned peaks. In Mix
 // mode require a prominent lobe (or high HPSS harmonicity + clear contrast)
 // in at least 45% of observed frames.
 function sustainedGridTracks(/** @type {SpectralAnalysis} */ an,tracks,/** @type {Float32Array | null} */ hpss=null){
  const keep=tracks.filter(t=>{
   let strong=0,seen=0;
   for(let i=0;i<t.f.length;i++){
    if(!t.a[i])continue;
    const m=t.m0+i,k=Math.round(t.f[i]*N/an.sampleRate),o=m*K;
    const c=gridContrast(an.spec,o,k);
    if(c>24||(hpss&&hpss[o+k]>.85&&c>12))strong++;
    seen++;
   }
   return strong>=Math.max(3,seen*.45);
  });
  keep.energy=tracks.energy;
  return keep;
 }
 /* KEY-GRID-02: Fast 2D-Median Harmonic/Percussive separation mask (Fitzgerald 2010) applied BEFORE partial tracking
    in Mix mode so kicks, snares, hi-hats and broadband attacks never spawn ghost notes or smear into retuned voices. */
 function hpssHarmonicMask(/** @type {SpectralAnalysis} */ an){
  const {spec,lay,channels:C,sampleRate:sr}=an,M=lay.frames,binHz=sr/N;
  const lo=Math.max(2,Math.ceil(MIN_HZ/binHz)),hi=Math.min(K-2,Math.floor(maxHz(sr)/binHz));
  const pwr=new Float32Array(M*K),fMax=new Float32Array(M),mask=new Float32Array(M*K);
  for(let m=lay.inFirst;m<=lay.inLast;m++){
   const o=m*K;let mx=0;
   for(let k=lo;k<=hi;k++){
    let e=0;for(let c=0;c<C;c++){const r=spec[c].re[o+k],im=spec[c].im[o+k];e+=r*r+im*im}
    pwr[o+k]=e;if(e>mx)mx=e;
   }
   fMax[m]=mx;
  }
  const buf=new Float32Array(21),sortN=(/** @type {number} */ n)=>{
   for(let i=1;i<n;i++){const v=buf[i];let j=i-1;while(j>=0&&buf[j]>v){buf[j+1]=buf[j];j--}buf[j+1]=v}
  };
  const mLo=lay.inFirst,mHi=lay.inLast;
  for(let m=mLo;m<=mHi;m++){
   const o=m*K,thr=fMax[m]*1e-6;
   if(!(thr>0))continue;
   const t0=Math.max(mLo,m-3),t1=Math.min(mHi,m+3);
   for(let k=lo;k<=hi;k++){
    if(pwr[o+k]<thr)continue;
    let nt=0;for(let tm=t0;tm<=t1;tm++)buf[nt++]=pwr[tm*K+k];
    sortN(nt);const hVal=buf[nt>>1];
    const k0=Math.max(lo,k-9),k1=Math.min(hi,k+9);
    let nf=0;for(let fk=k0;fk<=k1;fk++)buf[nf++]=pwr[o+fk];
    sortN(nf);const pVal=buf[nf>>1];
    const h2=hVal*hVal,p2=pVal*pVal;
    mask[o+k]=h2/(h2+p2+1e-30);
   }
  }
  return mask;
 }
 function gridTonalMask(/** @type {SpectralAnalysis} */ an,tracks,/** @type {Float32Array} */ trans,/** @type {Float32Array | null} */ hpss=null){
  const {spec,lay,sampleRate}=an,mask=new Float32Array(lay.frames*K);
  for(const t of tracks)for(let i=0;i<t.f.length;i++){
   if(!t.a[i])continue;
   const m=t.m0+i,bin=t.f[i]*N/sampleRate,k=Math.round(bin),o=m*K;
   const ratio=gridContrast(spec,o,k),contrast=clamp((ratio-2)/(ratio+1),0,1);
   const attack=Math.max(trans[m],.6*(trans[m+1]||0),.4*(trans[m-1]||0));
   const hpssW=hpss?Math.sqrt(clamp(hpss[o+k],0,1)):1;
   const confidence=contrast*hpssW*(1-attack)*Math.min(1,(i+1)/2,(t.f.length-i)/2);
   for(let j=Math.max(1,k-3);j<=Math.min(K-2,k+3);j++){
    const u=clamp(3-Math.abs(j-bin),0,1);
    mask[o+j]=Math.max(mask[o+j],confidence*u*u*(3-2*u));
   }
  }
  return mask;
 }
 // Partition the complex spectra before pitch transport. The complementary
 // component returns at its original time, pitch and stereo phase.
 function splitGridResidual(/** @type {SpectralAnalysis} */ an,/** @type {Float32Array} */ mask){
  const {spec,lay,channels:C}=an,len=an.b-an.a;
  const residual=spec.map(()=>new Float32Array(len)),weights=new Float32Array(len);
  const bins=spec.map(()=>({yr:new Float32Array(K),yi:new Float32Array(K)}));
  for(let m=0;m<lay.frames;m++){
   const off=m*K,start=lay.first+m*HOP-an.a;
   for(let c=0;c<C;c++){
    const sp=spec[c],b=bins[c];
    for(let k=0;k<K;k++){
     const j=off+k,w=mask[j];
     b.yr[k]=sp.re[j]*(1-w);b.yi[k]=sp.im[j]*(1-w);
     sp.re[j]*=w;sp.im[j]*=w;
    }
   }
   ifftPair(bins[0],bins[1]);
   for(let i=Math.max(0,-start);i<Math.min(N,len-start);i++){
    const j=start+i,w=win[i];
    weights[j]+=w*w;residual[0][j]+=re[i]*w/N;
    if(C===2)residual[1][j]-=im[i]*w/N;
   }
  }
  for(const ch of residual)for(let j=0;j<len;j++)ch[j]/=weights[j]||1;
  return residual;
 }
 /** KEY-GRID · Harmonic-stem retuning onto a pitch grid (Live Room tuning + mode + mute pattern):
     - Tracks up to 6 polyphonic voices via persistent skeleton IDs (sk.vid).
     - Assigns every partial track point to its owning voice (rudimentary harmonic stem separation) and carves moved source partial
       locations (protected by targetMask so unmoved/arriving voices never dip) — eliminating dissonant ghost partials on mode changes!
     - Supports:
       * mapMode 'snap': nearest open step with chord voice-leading collision avoidance.
       * mapMode 'degree': order-preserving scale-to-scale mapping (e.g. Phrygian → Lydian, Minor → Major, 12-EDO → 19-EDO/JI).
       * spread (-2..+2): spreads upper chord voices apart across open target grid steps while anchoring the bass.
       * addVoice (boolean): prepares a companion harmonic-stem field (`addFields`) synthesizing a missing 4th chord voice (Triad → Tetrad)
         from the recording's own extracted partial tracks — zero synthetic oscillators!
     grid = {rootHz, period (cents), allowed:[cents], sourceDegrees?:[cents]}. → {fields, addFields, stats} */
 function retuneFields(/** @type {SpectralAnalysis} */ an,grid,{strength=1,mapMode='snap',spread=0,addVoice=false,contour='natural',material='full',xenTimbre=0}={}){
  const {lay,sampleRate:sr,spec}=an,M=lay.frames,ax=axis(sr),fields=createFields(an),C=an.channels;
  strength=clamp(Number.isFinite(strength)?strength:1,0,1);
  xenTimbre=clamp(Number.isFinite(xenTimbre)?xenTimbre:0,0,1);
  const P0=grid.period||1200,Psrc=grid.sourcePeriod>50?grid.sourcePeriod:1200;
  const modP=(/** @type {number} */ x)=>((x%P0)+P0)%P0,wrapP=(/** @type {number} */ d)=>d-P0*Math.round(d/P0);
  const modS=(/** @type {number} */ x)=>((x%Psrc)+Psrc)%Psrc,wrapS=(/** @type {number} */ d)=>d-Psrc*Math.round(d/Psrc);
  const rawAllowed=Array.from(grid.allowed||[]).filter(Number.isFinite).map(modP).sort((a,b)=>a-b);
  /** @type {number[]} */
  const allowed=[];for(const c of rawAllowed)if(!allowed.length||c-/** @type {number} */ (allowed.at(-1))>.001)allowed.push(c);
  const root=grid.rootHz,L=allowed.length;
  const stats={notes:0,moved:0,meanAbs:0,addedVoices:0,mapMode,spread,xenTimbre,xenMoved:false};
  if(!L||!(root>0)||!strength)return {fields,addFields:null,stats};
  const hpss=material==='mix'?hpssHarmonicMask(an):null;
  const minFrames=material==='mix'?clamp(Math.ceil(.085*sr/HOP),4,Math.max(4,lay.inLast-lay.inFirst+1)):4;
  let tracks=partials(an,{floorDb:58,maxPeaks:mapMode==='lattice'?96:64,maxCents:65,minFrames,hpss});
  if(material==='mix')tracks=sustainedGridTracks(an,tracks,hpss);
  refineGridPeaks(an,tracks);
  const sk=skeleton(tracks,M,{maxNotes:6}),NN=sk.maxNotes;
  refineGridVoices(tracks,sk);
  /* group steady note events by skeleton voice ID, splitting whenever a legato melody steps to a new pitch (>= 48 ct) */
  const vidMap=new Map(),vidIdx=new Int32Array(M*NN).fill(-1),/** @type {HarmonyVoice[]} */ voices=[];
  for(let m=0;m<M;m++)for(let j=0;j<NN;j++){
   const idx=m*NN+j,f=sk.f0[idx];if(!(f>0))continue;
   const id=sk.vid?.[idx]||0;
   let v=-1;
   if(id>0&&vidMap.has(id)){
    const cand=vidMap.get(id),vo=voices[cand];
    if(m>vo.m1&&m-vo.m1<=6&&Math.abs(1200*Math.log2(f/vo.lastF))<48&&Math.abs(1200*Math.log2(f/vo.anchorF))<55)v=cand;
   }
   if(v<0){
    /* fallback linking by pitch across up to 6 frames */
    let bd=48;
    for(let b=1;b<=6&&m-b>=0&&v<0;b++)for(let i=0;i<NN;i++){
     const pIdx=(m-b)*NN+i,g=sk.f0[pIdx],pv=vidIdx[pIdx];
     if(!(g>0)||pv<0)continue;
     const vo=voices[pv],d=Math.abs(1200*Math.log2(g/f));
     if(vo.m1<m&&d<bd&&Math.abs(1200*Math.log2(f/vo.anchorF))<55){bd=d;v=pv}
    }
   }
   if(v<0){v=voices.length;voices.push(/** @type {any} */ ({id:v,fs:[],m0:m,m1:m,lastF:f,anchorF:f,amp:0,frames:new Set(),obs:new Map(),obsW:new Map()}))}
   if(id>0)vidMap.set(id,v);
   vidIdx[idx]=v;const vo=voices[v],vw=sk.vAmp?.[idx]||sk.w[idx]||1;
   vo.fs.push(f);vo.m1=m;vo.lastF=f;vo.frames.add(m);vo.amp+=vw;
   if(!(vo.obsW.get(m)>vw)){vo.obs.set(m,f);vo.obsW.set(m,vw)}
   if(vo.fs.length<=8){const srt=[...vo.fs].sort((a,b)=>a-b);vo.anchorF=srt[srt.length>>1]}
  }
  for(const vo of voices){
   const srt=[...vo.fs].sort((a,b)=>a-b);// Trim the outer deciles before taking the geometric mean. Short attacks,
   // pitch scoops and release noise should not pull a sustained note off centre.
   const trim=Math.floor(srt.length*.1);
   let logSum=0;
   for(let j=trim;j<srt.length-trim;j++)logSum+=Math.log2(srt[j]);
   vo.med=2**(logSum/(srt.length-2*trim));vo.pc=modP(1200*Math.log2(vo.med/root));
   vo.pcSrc=modS(1200*Math.log2(vo.med/root));
   const p10=srt[Math.floor(srt.length*.1)]||vo.med,p90=srt[Math.min(srt.length-1,Math.floor(srt.length*.9))]||vo.med;
   vo.vibCt=clamp(Math.max(Math.abs(1200*Math.log2(p10/vo.med)),Math.abs(1200*Math.log2(p90/vo.med))),0,42);
  }
  /* source scale degrees for order-preserving Mode/Degree & Period-Morph mapping (explicit from tonal analysis or clustered from voices) */
  let srcDeg=[];
  if(mapMode==='degree'||mapMode==='morph'){
   if(grid.sourceDegrees?.length>=2){
    const sRaw=grid.sourceDegrees.map(modS).sort((a,b)=>a-b);
    for(const c of sRaw)if(!srcDeg.length||c-srcDeg.at(-1)>15)srcDeg.push(c);
   }else{
    /** @type {PitchCluster[]} */
    const cl=[];
    for(const vo of [...voices].sort((a,b)=>a.pcSrc-b.pcSrc)){
     const prev=cl.at(-1);
     if(prev&&Math.abs(vo.pcSrc-prev.c)<=38){prev.c=(prev.c*prev.w+vo.pcSrc*vo.fs.length)/(prev.w+vo.fs.length);prev.w+=vo.fs.length}
     else cl.push({c:vo.pcSrc,w:vo.fs.length});
    }
    if(cl.length>1&&Psrc-/** @type {PitchCluster} */ (cl.at(-1)).c+cl[0].c<=38){const a=cl[0],b=/** @type {PitchCluster} */ (cl.pop());a.c=modS((a.c*a.w+(b.c-Psrc)*b.w)/(a.w+b.w));a.w+=b.w}
    srcDeg=cl.map(x=>modS(x.c)).sort((a,b)=>a-b);
   }
   // A root just below zero belongs at the beginning of the scale.
   if(srcDeg.length&&Psrc-srcDeg.at(-1)<Math.min(38,srcDeg[0])){
    srcDeg.unshift(srcDeg.pop()-Psrc);
   }
   if(srcDeg.length&&srcDeg[0]>40&&Psrc-srcDeg.at(-1)>40)srcDeg.unshift(0);
  }
  /* Build monotonic source-degree → target-step table (1:1 when counts match, proportional across Psrc→P0 when counts differ) */
  const degToTarget=[];
  if((mapMode==='degree'||mapMode==='morph')&&srcDeg.length>=2){
   if(srcDeg.length===L){for(let i=0;i<L;i++)degToTarget.push(i)}
   else{
    const S=srcDeg.length;
    let prevTi=0;
    for(let i=0;i<S;i++){
     if(i===0){degToTarget.push(0);prevTi=0;continue}
     const minTi=L>=S?Math.min(L-1,prevTi+1):prevTi;
     const maxTi=L>=S?Math.max(minTi,L-(S-i)):L-1;
     const targetPos=modS(srcDeg[i])/Psrc*P0;
     let bestTi=minTi,bd=Infinity;
     for(let ti=minTi;ti<=maxTi;ti++){
      const d=Math.abs(wrapP(allowed[ti]-targetPos));
      if(d<bd){bd=d;bestTi=ti}
     }
     degToTarget.push(bestTi);prevTi=bestTi;
    }
   }
  }
  const nearestStepIdx=(/** @type {number} */ pc)=>{let best=0,bd=Infinity;for(let ti=0;ti<L;ti++){const d=Math.abs(wrapP(allowed[ti]-pc));if(d<bd){bd=d;best=ti}}return best};
  const stepCentsAt=(/** @type {number} */ idx)=>Math.floor(idx/L)*P0+allowed[((idx%L)+L)%L];
  const periodMorphTarget=(/** @type {number} */ pitch)=>{
   const pos=pitch/Psrc,pIdx=Math.floor(pos),frac=pos-pIdx;
   let ti=0;
   if(srcDeg.length>=2){
    const pcS=frac*Psrc;
    let si=0,sd=Infinity;
    for(let i=0;i<srcDeg.length;i++){const d=Math.abs(wrapS(srcDeg[i]-pcS));if(d<sd){sd=d;si=i}}
    ti=sd<=75?degToTarget[si]:nearestStepIdx(frac*P0);
   }else{
    ti=nearestStepIdx(frac*P0);
   }
   return pIdx*L+ti;
  };
  /* Base target step index per voice (processing voices low → high so chord collision-avoidance respects the bass) */
  const order=[...voices.keys()].sort((a,b)=>voices[a].med-voices[b].med);
  const voiceTi=new Int32Array(voices.length),absoluteStep=new Int32Array(voices.length);
  const rawShift=new Float64Array(voices.length);
  const overlap=(/** @type {number} */ a,/** @type {number} */ b)=>{const va=voices[a],vb=voices[b];if(va.m1<vb.m0||vb.m1<va.m0)return false;let ov=0;for(const m of va.frames)if(vb.frames.has(m))ov++;return ov>=Math.max(2,Math.min(va.frames.size,vb.frames.size)*.25)};
  for(const vi of order){
   const vo=voices[vi];
   const pitch=1200*Math.log2(vo.med/root);
   let target=0;
   if(mapMode==='morph'){
    target=periodMorphTarget(pitch);
   }else{
    let ti=0;
    if(mapMode==='degree'&&srcDeg.length>=2){
     let si=0,sd=Infinity;
     for(let i=0;i<srcDeg.length;i++){const d=Math.abs(wrapS(srcDeg[i]-vo.pcSrc));if(d<sd){sd=d;si=i}}
     ti=sd<=75?degToTarget[si]:nearestStepIdx(vo.pc);
    }else{
     ti=nearestStepIdx(vo.pc);
    }
    target=ti+L*Math.round((pitch-allowed[ti])/P0);
   }
   // Compare absolute steps. An octave doubling may share a pitch class,
   // but two nearby voices should not collapse when a close alternative exists.
   const step=target,base=Math.abs(stepCentsAt(step)-pitch);
   if(mapMode==='snap'&&L>1&&Math.abs(stepCentsAt(step+1)-pitch)<=base+65){
    for(const oj of order){
     if(oj===vi)break;
     if(absoluteStep[oj]===step&&overlap(vi,oj)){target++;break}
    }
   }
   absoluteStep[vi]=target;
   voiceTi[vi]=((target%L)+L)%L;
   rawShift[vi]=clamp(stepCentsAt(target)-pitch,-1200,1200);
  }
  /* Optional Harmonic Voicing Spread: keep bass anchored, spread upper chord voices apart across open grid steps */
  const spInt=Math.round(clamp(spread||0,-2,2));
  if(spInt!==0&&voices.length>=2&&mapMode!=='lattice'){
   for(const vi of order){
    const chordPeers=order.filter(oj=>oj!==vi&&overlap(vi,oj));
    if(!chordPeers.length)continue;
    const all=[vi,...chordPeers].sort((a,b)=>voices[a].med-voices[b].med);
    const rank=all.indexOf(vi);
    if(rank<=0)continue;
    let tiNew=absoluteStep[vi]+spInt*rank;
    if(spInt<0)tiNew=Math.max(tiNew,absoluteStep[all[rank-1]]+1);
    const prev=absoluteStep[vi];absoluteStep[vi]=tiNew;
    const extra=stepCentsAt(tiNew)-stepCentsAt(prev);
    const total=clamp(rawShift[vi]+extra,-1200,1200);
    rawShift[vi]=total;
    voiceTi[vi]=((tiNew%L)+L)%L;
   }
  }
  const shift=voices.map((_,vi)=>rawShift[vi]*strength);
  // The pure fifth differs from 12-EDO by only 1.955 cents.
  const epsilon=.12;
  // Do not chase sub-cent offsets in a wide vibrato. A steady voice keeps
  // the fine resolution required by just intonation and custom step offsets.
  const effShift=shift.map((d,i)=>Math.abs(d)>Math.max(epsilon,Math.min(3,voices[i].vibCt*.18)*strength)?d:0);
  stats.notes=voices.length;
  /* Build continuous, gap-bridged & attack/release-padded f0 trajectories per voice so partials NEVER blink on/off mid-note */
  const PAD_PRE=3,PAD_POST=4,smoothstep=(/** @type {number} */ t)=>{t=clamp(t,0,1);return t*t*(3-2*t)};
  for(let vi=0;vi<voices.length;vi++){
   const vo=voices[vi],f0At=new Float32Array(M),envAt=new Float32Array(M);
   const ms=[...vo.obs.keys()].sort((a,b)=>a-b);
   for(let i=0;i<ms.length;i++){
    const mA=ms[i],fA=vo.obs.get(mA);f0At[mA]=fA;envAt[mA]=1;
    if(i+1<ms.length){
     const mB=ms[i+1],fB=vo.obs.get(mB),gap=mB-mA;
     for(let m=mA+1;m<mB;m++){f0At[m]=fA+(fB-fA)*((m-mA)/gap);envAt[m]=1}
    }
   }
   /* 3-point median + gentle 0.25/0.5/0.25 smoothing eliminates 1-frame pitch glitches while preserving true vibrato */
   if(vo.m1-vo.m0>=2){
    const tmp=new Float32Array(vo.m1-vo.m0+1);
    for(let m=vo.m0;m<=vo.m1;m++){
     const a=f0At[Math.max(vo.m0,m-1)],b=f0At[m],c=f0At[Math.min(vo.m1,m+1)];
     tmp[m-vo.m0]=a>b?(b>c?b:(a>c?c:a)):(a>c?a:(b>c?c:b));
    }
    for(let m=vo.m0;m<=vo.m1;m++){
     const a=tmp[Math.max(0,m-vo.m0-1)],b=tmp[m-vo.m0],c=tmp[Math.min(tmp.length-1,m-vo.m0+1)];
     f0At[m]=.25*a+.5*b+.25*c;
    }
   }
   vo.f0At=f0At;vo.envAt=envAt;vo.fStart=f0At[vo.m0]||vo.med;vo.fEnd=f0At[vo.m1]||vo.med;
  }
  // Keep the destination fixed per note. The slow curve removes intonation
  // drift while leaving faster vibrato. Locked follows the local pitch estimate.
  const radius=Math.max(2,Math.round(.16*sr/HOP));
  for(const vo of voices){
   const corrections=vo.corrections=new Float32Array(vo.m1-vo.m0+1);
   let amount=0;
   for(let m=vo.m0;m<=vo.m1;m++){
    let offset=0;
    if(contour==='locked')offset=1200*Math.log2(vo.f0At[m]/vo.med);
    if(contour==='steady'){
     let sum=0,weight=0;
     for(let j=Math.max(vo.m0,m-radius);j<=Math.min(vo.m1,m+radius);j++){
      const w=1+Math.cos(Math.PI*(j-m)/radius);
      sum+=w*1200*Math.log2(vo.f0At[j]/vo.med);weight+=w;
     }
     offset=sum/weight;
    }
    const d=contour==='natural'?effShift[vo.id]:shift[vo.id]-strength*offset;
    corrections[m-vo.m0]=Math.abs(d)>epsilon?d:0;
    amount+=Math.abs(corrections[m-vo.m0]);
   }
   vo.mean=amount/corrections.length;
   if(amount){
    // Crossing zero must keep the phase accumulator alive. A 0.02 cent
    // displacement is above the renderer's bypass threshold at every rate.
    if(contour!=='natural')for(let j=0;j<corrections.length;j++)if(!corrections[j])corrections[j]=.02;
    stats.moved++;stats.meanAbs+=amount/corrections.length;
   }
  }
  if(stats.moved)stats.meanAbs/=stats.moved;
  const shiftAt=(/** @type {number} */ vi,m)=>{
   const v=voices[vi];
   return v.corrections[clamp(m,v.m0,v.m1)-v.m0];
  };
  /* Pad attacks (PAD_PRE) & releases (PAD_POST) into empty/non-conflicting frames so note attacks and tails sit at target pitch */
  const hasCoreAt=new Uint8Array(M);
  for(const vo of voices)for(let m=vo.m0;m<=vo.m1;m++)hasCoreAt[m]=1;
  for(let vi=0;vi<voices.length;vi++){
   const vo=voices[vi],d=effShift[vi];
   for(let k=1;k<=PAD_PRE;k++){
    const m=vo.m0-k;if(m<lay.inFirst)break;
    const conflict=voices.some((ov,oi)=>oi!==vi&&m>=ov.m0&&m<=ov.m1&&(Math.abs(1200*Math.log2(ov.f0At[m]/vo.fStart))<140||Math.abs(effShift[oi]-d)>8&&!hasCoreAt[vo.m0-1]));
    if(conflict)break;
    vo.f0At[m]=vo.fStart;vo.envAt[m]=smoothstep((PAD_PRE-k+1)/(PAD_PRE+1));
   }
   for(let k=1;k<=PAD_POST;k++){
    const m=vo.m1+k;if(m>lay.inLast)break;
    const conflict=voices.some((ov,oi)=>oi!==vi&&m>=ov.m0&&m<=ov.m1&&(Math.abs(1200*Math.log2(ov.f0At[m]/vo.fEnd))<140||Math.abs(effShift[oi]-d)>8&&!hasCoreAt[vo.m1+1]));
    if(conflict)break;
    vo.f0At[m]=vo.fEnd;vo.envAt[m]=smoothstep((PAD_POST-k+1)/(PAD_POST+1));
   }
  }
  /* Frame broadband transientness (0..1): relaxes narrow spectral carving during percussive drum hits so attacks stay punchy */
  const trans=new Float32Array(M);
  const kFlatLo=Math.max(2,Math.round(300/ax.binHz)),kFlatHi=Math.min(K-2,Math.round(6000/ax.binHz)),kFlatStep=Math.max(1,Math.floor((kFlatHi-kFlatLo+1)/64));
  let prevTotE=0;
  for(let m=lay.inFirst;m<=lay.inLast;m++){
   let sumP=0,sumLogP=0,cnt=0;
   for(let k=kFlatLo;k<=kFlatHi;k+=kFlatStep){
    let p=0;for(let c=0;c<C;c++){const r=spec[c].re[m*K+k],im=spec[c].im[m*K+k];p+=r*r+im*im}
    sumP+=p;sumLogP+=Math.log(p+1e-20);cnt++;
   }
   const arith=sumP/Math.max(1,cnt),flat=arith>1e-16?Math.exp(sumLogP/Math.max(1,cnt))/arith:0;
   const flux=prevTotE>1e-16?Math.max(0,Math.log((sumP+1e-16)/(prevTotE+1e-16))):0;
   prevTotE=sumP;
   /* Only fires when BOTH broadband flatness (>0.22) and sharp onset flux (>0.7) occur together — zero effect on tonal chords */
   trans[m]=clamp((flat-.22)*3.5,0,1)*clamp((flux-.7)/2.2,0,1);
  }
  /* Continuous Harmonic-Stem Field synthesis:
     1) Uniform-shift frames (solo melody / unison / uniform tuning shift): fill entire column smoothly — 100 % Morph-grade quality, zero carving!
     2) Polyphonic frames (different shifts per voice): walk each voice's full harmonic comb h=1..36 anchored on its static note median
        widened by its vibrato margin (eliminating mid-note on/off boundary toggling & phase resets!), with adaptive non-colliding
        full-lobe bandwidths (±2.6 FFT bins clamped cleanly to midpoints between neighbours), plus track-level coverage for inharmonic partials
        and transient-aware soft carving of vacated source frequencies. */
  const R=ROWS,w=new Float32Array(M*R),targetMask=new Float32Array(M*R),binHz=sr/N,uniformCol=new Uint8Array(M);
  const ctToRows=(R-1)*Math.LN2/(1200*ax.span);
  /* KEY-GRID-02 · Spectral Lattice Warp (mapMode === 'lattice'): polyphony-agnostic peak-lobe warping onto the target
     Live Room tuning lattice — warps ALL tonal partials cleanly (no 6-voice ceiling!) with intact Hann lobes + Sethares timbre. */
  if(mapMode==='lattice'){
   const periodMismatch=Math.abs(P0-Psrc)>10;
   let latMoved=0,latMean=0;
   const latCarve=[];
   const latEvents=[];
   for(const t of tracks){
    const pitch=1200*Math.log2(t.med/root);
    let dRaw=0;
    if(periodMismatch){
     const pos=pitch/Psrc,pIdx=Math.floor(pos),frac=pos-pIdx;
     const ti=nearestStepIdx(frac*P0);
     dRaw=clamp(pIdx*P0+allowed[ti]-pitch,-600,600);
    }else{
     const ti=nearestStepIdx(modP(pitch));
     const tgt=ti+L*Math.round((pitch-allowed[ti])/P0);
     dRaw=clamp(stepCentsAt(tgt)-pitch,-600,600);
    }
    const baseD=dRaw*strength;
    if(Math.abs(baseD)<=epsilon&&contour==='natural')continue;
    let tAmt=0,tAmp=0;
    for(let i=0;i<t.f.length;i++){
     const m=t.m0+i,f=t.f[i],a=t.a[i];
     if(!(a>0)||m<lay.inFirst||m>lay.inLast)continue;
     let d=baseD;
     if(contour==='locked')d=baseD-strength*1200*Math.log2(f/t.med);
     else if(contour==='steady'){
      let sLog=0,sw=0;
      for(let j=Math.max(0,i-radius);j<=Math.min(t.f.length-1,i+radius);j++){
       const ww=1+Math.cos(Math.PI*(j-i)/radius);sLog+=ww*1200*Math.log2(t.f[j]/t.med);sw+=ww;
      }
      d=baseD-strength*(sLog/Math.max(1e-9,sw));
     }
     if(Math.abs(d)<=epsilon)continue;
     tAmt+=Math.abs(d);tAmp+=a;
     const du=d/1200*Math.LN2/ax.span,ratio=Math.pow(2,d/1200);
     const fT=f*ratio;if(fT<MIN_HZ||fT>=ax.top*.98)continue;
     const rowT=hzToU(fT,sr)*(R-1),rowsPerBin=(R-1)*binHz/(Math.max(30,fT)*ax.span),hbT=Math.max(3.5,2.4*rowsPerBin);
     const colO=m*R,edge=Math.min(1,(i+1)/2,(t.f.length-i)/2);
     for(let r=Math.max(0,Math.floor(rowT-hbT));r<=Math.min(R-1,Math.ceil(rowT+hbT));r++){
      const x=Math.abs(r-rowT)/hbT;if(x>=1)continue;
      let k=x<=.62?1:(1-x)/.38;k=k*k*(3-2*k)*edge;
      const o=colO+r;
      if(k>targetMask[o])targetMask[o]=k;
      const prio=a*k;
      if(prio>w[o]){w[o]=prio;for(let c=0;c<C;c++)fields.dy[c][o]=du}
     }
     if(Math.abs(d)>16)latCarve.push(m,f,du,edge);
    }
    if(tAmt>0){
     const mean=tAmt/t.f.length;
     latMoved++;latMean+=mean;
     latEvents.push({amp:tAmp,start:lay.first+t.m0*HOP+N/2,end:lay.first+(t.m0+t.f.length)*HOP+N/2,
      from:t.med,to:t.med*2**(baseD/1200),delta:baseD,mean});
    }
   }
   for(let ci=0;ci<latCarve.length;ci+=4){
    const m=latCarve[ci],f=latCarve[ci+1],du=latCarve[ci+2],edge=latCarve[ci+3];
    const colO=m*R,rowS=hzToU(f,sr)*(R-1),rowsPerBinS=(R-1)*binHz/(Math.max(30,f)*ax.span),hbS=Math.max(3.5,2.2*rowsPerBinS);
    const trRelax=1-.55*trans[m];
    for(let r=Math.max(0,Math.floor(rowS-hbS));r<=Math.min(R-1,Math.ceil(rowS+hbS));r++){
     const o=colO+r,protect=1-targetMask[o];
     if(protect<=.02||Math.abs(fields.dy[0][o]-du)<1e-4)continue;
     const x=Math.abs(r-rowS)/hbS;if(x>=1)continue;
     let k=x<=.55?1:(1-x)/.45;k=k*k*(3-2*k)*edge;
     const atten=1-k*protect*trRelax*.96;
     for(let c=0;c<C;c++)if(atten<fields.gain[c][o])fields.gain[c][o]=atten;
    }
   }
   if(latMoved>0){stats.notes=Math.max(stats.notes,tracks.length);stats.moved=latMoved;stats.meanAbs=latMean/latMoved}
   latEvents.sort((a,b)=>b.amp-a.amp);
   stats.events=latEvents.slice(0,32).map(({start,end,from,to,delta,mean})=>({start,end,from,to,delta,mean}));
   const tonalMask=material==='mix'&&(stats.moved||latMoved)?gridTonalMask(an,tracks,trans,hpss):null;
   return {fields,addFields:null,stats,tonalMask};
  }
  for(let m=lay.inFirst;m<=lay.inLast;m++){
   const actV=[];
   for(let vi=0;vi<voices.length;vi++)if(voices[vi].f0At[m]>0)actV.push(vi);
   if(!actV.length)continue;
   let minD=Infinity,maxD=-Infinity,dSum=0,wSum=0;
   for(const vi of actV){
    const d=shiftAt(vi,m),wt=(voices[vi].amp||1)*voices[vi].envAt[m];
    if(d<minD)minD=d;if(d>maxD)maxD=d;dSum+=d*wt;wSum+=wt;
   }
   if(maxD-minD<.01&&xenTimbre<=0){
    uniformCol[m]=1;
    const dAvg=wSum>0?dSum/wSum:0;
    if(dAvg!==0){
     const du=dAvg/1200*Math.LN2/ax.span,colO=m*R;
     for(let c=0;c<C;c++)fields.dy[c].fill(du,colO,colO+R);
    }
    continue;
   }
   /* Polyphonic (or Sethares Xen-Timbre) frame: generate full harmonic comb of every active voice (anchored on vo.med + vibRows for zero mid-note flicker) */
   const harms=[];
   for(const vi of actV){
    const vo=voices[vi],f0=vo.med,dFund=shiftAt(vi,m),env=vo.envAt[m],vibR=(vo.vibCt||0)*ctToRows;
    const hMax=Math.min(36,Math.floor(ax.top*.96/Math.max(f0,30)));
    for(let h=1;h<=hMax;h++){
     let d=dFund;
     if(xenTimbre>0&&h>=2){
      /* Sethares Overtone-to-Grid Morph: pull upper harmonics onto the target Live Room tuning lattice */
      const fNat=h*f0*Math.pow(2,dFund/1200),cNat=1200*Math.log2(fNat/root);
      const tiH=nearestStepIdx(modP(cNat)),tgtH=stepCentsAt(tiH+L*Math.round((cNat-allowed[tiH])/P0));
      const pull=clamp(tgtH-cNat,-180,180)*xenTimbre*strength;
      if(Math.abs(pull)>epsilon){d=dFund+pull;stats.xenMoved=true}
     }
     const moved=Math.abs(d)>epsilon,du=moved?d/1200*Math.LN2/ax.span:0,ratio=moved?Math.pow(2,d/1200):1;
     const fS=h*f0,fT=fS*ratio;
     if(fT<MIN_HZ||fT>=ax.top*.98)break;
     /* If this upper harmonic (h>=2) coincides with an independent active voice's fundamental (or low harmonic) that is
        shifting away, yield the band to the independent voice so its vacated source frequency can be cleanly carved! */
     if(h>=2&&actV.some(vj=>vj!==vi&&Math.abs(shiftAt(vj,m)-d)>16&&Math.abs(1200*Math.log2(fS/voices[vj].med))<48))continue;
     const basePrio=(moved?(h===1?1.18:1.05):(h===1?1.22:.92))/Math.pow(h,.14);
     harms.push({vi,h,fS,fT,rowT:hzToU(fT,sr)*(R-1),d,du,moved,env,vibR,basePrio});
    }
   }
   harms.sort((a,b)=>a.rowT-b.rowT);
   const colO=m*R;
   for(let i=0;i<harms.length;i++){
    const hi=harms[i],rowsPerBin=(R-1)*binHz/(Math.max(30,hi.fT)*ax.span);
    const hbBase=Math.max(3.5,(hi.moved?2.6:2.1)*rowsPerBin)+hi.vibR;
    let hbLo=hbBase,hbHi=hbBase;
    for(let j=i-1;j>=0;j--)if(Math.abs(harms[j].d-hi.d)>epsilon&&(harms[j].basePrio>=hi.basePrio-.05||hi.rowT-harms[j].rowT>1.2*rowsPerBin)){hbLo=Math.min(hbBase,Math.max(1.5,(hi.rowT-harms[j].rowT)*.52));break}
    for(let j=i+1;j<harms.length;j++)if(Math.abs(harms[j].d-hi.d)>epsilon&&(harms[j].basePrio>=hi.basePrio-.05||harms[j].rowT-hi.rowT>1.2*rowsPerBin)){hbHi=Math.min(hbBase,Math.max(1.5,(harms[j].rowT-hi.rowT)*.52));break}
    const r0=Math.max(0,Math.floor(hi.rowT-hbLo)),r1=Math.min(R-1,Math.ceil(hi.rowT+hbHi));
    for(let r=r0;r<=r1;r++){
     const hbSide=r<hi.rowT?hbLo:hbHi,x=Math.abs(r-hi.rowT)/Math.max(1,hbSide);if(x>=1)continue;
     let k=x<=.65?1:(1-x)/.35;k=k*k*(3-2*k)*hi.env;
     const o=colO+r;
     if(k>targetMask[o])targetMask[o]=k;
     const prio=(hi.moved?hi.basePrio:(hi.h===1?(x<=.75?hi.basePrio:0):(x<=.65?hi.basePrio:0)))*k;
     if(prio>w[o]){w[o]=prio;for(let c=0;c<C;c++)fields.dy[c][o]=hi.du}
    }
   }
   /* Soft, transient-aware carving of vacated source harmonics where not protected by any surviving partial or active warp */
   const trRelax=1-.55*trans[m];
   for(const hi of harms){
    if(!hi.moved||Math.abs(hi.d)<=16)continue;
    const rowS=hzToU(hi.fS,sr)*(R-1),rowsPerBinS=(R-1)*binHz/(Math.max(30,hi.fS)*ax.span);
    const hbS=Math.max(3.5,2.35*rowsPerBinS)+hi.vibR;
    const r0=Math.max(0,Math.floor(rowS-hbS)),r1=Math.min(R-1,Math.ceil(rowS+hbS));
    for(let r=r0;r<=r1;r++){
     const x=Math.abs(r-rowS)/hbS;if(x>=1)continue;
     const o=colO+r,protect=1-targetMask[o];
     if(protect<=.02||Math.abs(fields.dy[0][o]-hi.du)<1e-4)continue;
     let k=x<=.55?1:(1-x)/.45;k=k*k*(3-2*k)*hi.env;
     const atten=1-k*protect*trRelax*.97;
     for(let c=0;c<C;c++)if(atten<fields.gain[c][o])fields.gain[c][o]=atten;
    }
   }
  }
  /* Track-level residual pass for slightly inharmonic/stretched overtones not hit by exact integer h*f0 (majority vote per track: zero flicker) */
  const trackOwnerPt=(m,f)=>{
   let best=-1,bw=0;
   for(let j=0;j<NN;j++){
    const idx=m*NN+j,f0=sk.f0[idx];if(!(f0>0))continue;
    const h=Math.max(1,Math.round(f/f0));if(h>40)continue;
    const maxErr=h===1?Math.max(55,Math.min(95,1000*binHz/Math.max(80,f0))):48;
    const err=Math.abs(1200*Math.log2(f/(h*f0)));if(err>maxErr)continue;
    const sig=h===1?Math.max(24,maxErr*.5):22;
    const ww=((sk.w[idx]||1)/Math.pow(h,.75))*Math.exp(-.5*(err/sig)*(err/sig));
    if(ww>bw){bw=ww;best=vidIdx[idx]}
   }
   return best;
  };
  for(const t of tracks){
   const votes=new Map();let total=0;
   for(let i=0;i<t.f.length;i++){
    const m=t.m0+i;if(!(t.a[i]>0)||m<lay.inFirst||m>lay.inLast||uniformCol[m])continue;
    const vi=trackOwnerPt(m,t.f[i]);if(vi>=0){votes.set(vi,(votes.get(vi)||0)+1);total++}
   }
   if(!total)continue;
   let winVi=-1,winCnt=0;for(const [vi,cnt] of votes)if(cnt>winCnt){winCnt=cnt;winVi=vi}
   if(winVi<0||winCnt<total*.55)continue;

   for(let i=0;i<t.f.length;i++){
    const m=t.m0+i,f=t.f[i];if(!(t.a[i]>0)||m<lay.inFirst||m>lay.inLast||uniformCol[m])continue;
    if(!voices[winVi].envAt[m])continue;
    const d=shiftAt(winVi,m);if(!d)continue;
    const du=d/1200*Math.LN2/ax.span,ratio=Math.pow(2,d/1200);
    const fT=f*ratio,rowT=hzToU(fT,sr)*(R-1),rowsPerBin=(R-1)*binHz/(Math.max(30,fT)*ax.span),hbT=Math.max(3.5,2.2*rowsPerBin);
    const colO=m*R,edge=Math.min(1,(i+1)/2,(t.f.length-i)/2);
    for(let r=Math.max(0,Math.floor(rowT-hbT));r<=Math.min(R-1,Math.ceil(rowT+hbT));r++){
     const o=colO+r;if(w[o]>0)continue;
     const x=Math.abs(r-rowT)/hbT;if(x>=1)continue;
     let k=x<=.6?1:(1-x)/.4;k=k*k*(3-2*k)*edge;
     if(k>targetMask[o])targetMask[o]=k;
     w[o]=k*.9;for(let c=0;c<C;c++)fields.dy[c][o]=du;
    }
    if(Math.abs(d)>16){
     const rowS=hzToU(f,sr)*(R-1),rowsPerBinS=(R-1)*binHz/(Math.max(30,f)*ax.span),hbS=Math.max(3.5,2.1*rowsPerBinS);
     const trRelax=1-.55*trans[m];
     for(let r=Math.max(0,Math.floor(rowS-hbS));r<=Math.min(R-1,Math.ceil(rowS+hbS));r++){
      const o=colO+r,protect=1-targetMask[o];
      if(protect<=.02||Math.abs(fields.dy[0][o]-du)<1e-4)continue;
      const x=Math.abs(r-rowS)/hbS;if(x>=1)continue;
      let k=x<=.55?1:(1-x)/.45;k=k*k*(3-2*k)*edge;
      const atten=1-k*protect*trRelax*.96;
      for(let c=0;c<C;c++)if(atten<fields.gain[c][o])fields.gain[c][o]=atten;
     }
    }
   }
  }
  /* Optional Triad → Tetrad (+ 4th Voice) harmonic-stem synthesis:
     Finds unoccupied open steps of the target Live Room Grid during chords/notes and clones the anchor voice's continuous harmonic comb
     onto that missing chord tone — using 100% of the recording's own instrument timbre! */
  let addFields=null;
  if(addVoice&&L>=4&&voices.length>=3){
   // Decide from simultaneous voices, not the union of every note that
   // overlaps a held bass. Only extend actual three-degree chords.
   const runs=[];
   /* Prioritize musical color tones (7ths, 6ths, 9ths, #4) when picking which missing open grid step to voice */
   const colorPref=(/** @type {number} */ c)=>{const r=c/P0;if(r>=.78&&r<=.96)return 3;/* 7th */if(r>=.66&&r<.78)return 2.2;/* 6th */if(r>=.12&&r<=.24)return 2;/* 9th */if(r>=.42&&r<=.56)return 1.8;/* 4th/#4 */return 1};
   const preference=allowed.map((_,i)=>i).sort((a,b)=>colorPref(allowed[b])-colorPref(allowed[a]));
   for(let m=lay.inFirst;m<=lay.inLast;m++){
    const used=new Set();
    /** @type {HarmonyVoice | null} */
    let anchor=null;
    for(let j=0;j<NN;j++){
     const vi=vidIdx[m*NN+j];if(vi<0)continue;
     used.add(voiceTi[vi]);
     if(!anchor||voices[vi].med>anchor.med)anchor=voices[vi];
    }
    if(used.size!==3)continue;
    const step=/** @type {number} */ (preference.find(i=>!used.has(i)));
    const last=runs.at(-1);
    if(last&&last.anchor===anchor&&last.step===step&&last.end===m-1)last.end=m;
    else runs.push({anchor,step,start:m,end:m});
   }
   for(const {anchor,step,start,end} of runs){const vo=/** @type {HarmonyVoice} */ (anchor);
    if(end-start<2)continue;
    const above=modP(allowed[step]-allowed[voiceTi[vo.id]]);
    const interval=above>P0*.9?above-P0:above;
    if(!addFields){
     addFields=createFields(an);
     for(const g of addFields.gain)g.fill(0);
    }
    stats.addedVoices++;
    for(let m=start;m<=end;m++){
      const d=interval+shiftAt(vo.id,m),f0=vo.f0At[m];
      const du=d/1200*Math.LN2/ax.span,ratio=2**(d/1200);
      const env=smoothstep(Math.min(m-start+1,end-m+1)/3);
      const colO=m*R,hMax=Math.min(28,Math.floor(ax.top*.96/Math.max(f0,30)));
      for(let h=1;h<=hMax;h++){
       const fT=h*f0*ratio;if(fT<MIN_HZ||fT>=ax.top*.98)break;
       const rowT=hzToU(fT,sr)*(R-1),rowsPerBin=(R-1)*binHz/(Math.max(30,fT)*ax.span),hbT=Math.max(3.5,2.5*rowsPerBin);
       for(let r=Math.max(0,Math.floor(rowT-hbT));r<=Math.min(R-1,Math.ceil(rowT+hbT));r++){
        const x=Math.abs(r-rowT)/hbT;if(x>=1)continue;
        let k=x<=.62?1:(1-x)/.38;k=k*k*(3-2*k)*env;
        const o=colO+r,g=.58*strength*k;
        if(g<=addFields.gain[0][o])continue;
        for(let c=0;c<C;c++){addFields.dy[c][o]=du;addFields.gain[c][o]=g}
       }
      }
    }
   }
  }
  stats.events=voices.map(vo=>{
   const delta=contour==='natural'?effShift[vo.id]:shift[vo.id];
   return {start:lay.first+vo.m0*HOP+N/2,end:lay.first+(vo.m1+1)*HOP+N/2,
    from:vo.med,to:vo.med*2**(delta/1200),delta,mean:vo.mean};
  });
  const tonalMask=material==='mix'&&(stats.moved||stats.xenMoved||addFields)?gridTonalMask(an,tracks,trans,hpss):null;
  return {fields,addFields,stats,tonalMask};
 }
 /** a whole range (e.g. one song part) onto the grid. Uses high-resolution N = 4096 / HOP = 512 (87.5 % overlap, 10.8 Hz bin spacing)
     for clean polyphonic separation and liquid-smooth resynthesis. Up to 45 s in ONE window (phase-coherent throughout). Longer ranges:
     windows continue from the QUIETEST moment of the previous window's second half, joined with a 30 ms raised-cosine cross-fade.
     excerpt must hold [a − 2048, b + 2048]. → {channels:[Float32Array(b − a)], stats} */
 let _hiRes=null,_doubleRate=null;
 function retuneRange(excerpt,sr,a,b,grid,opts={}){
  if(sr>=80000&&N<8192&&opts.highRes!==false&&b-a>=16384){
   if(!_doubleRate)_doubleRate=makeSpectralPaintCore({N:8192,HOP:1024});
   return _doubleRate.retuneRange(excerpt,sr,a,b,grid,{...opts,highRes:false});
  }
  if(N<4096&&opts.highRes!==false&&b-a>=8192){
   if(!_hiRes)_hiRes=makeSpectralPaintCore({N:4096,HOP:512});
   return _hiRes.retuneRange(excerpt,sr,a,b,grid,{...opts,highRes:false});
  }
  const C=Math.min(2,excerpt.channels.length),W=Math.max(4*N,Math.round(sr*.5),Math.round((opts.windowSec||45)*sr)),OV=Math.min(Math.round(4*sr),Math.floor(W/4)),XF=Math.max(8,Math.round(sr*.03)),out=[];
  for(let c=0;c<C;c++)out.push(new Float32Array(b-a));
  const src=excerpt.channels,off=excerpt.start,quietest=(t0,/** @type {number} */ t1)=>{/* lowest 20 ms energy in the usable overlap */
   const hop=Math.max(1,Math.round(sr*.02)),lo=t0+Math.round((t1-t0)*.1),hi=t1;let best=Math.round((t0+t1)/2),be=Infinity;
   for(let t=lo;t+hop<=hi;t+=Math.round(hop/2)){let e=0;for(const ch of src.slice(0,C))for(let i=t;i<t+hop;i++){const v=ch[i-off]||0;e+=v*v}if(e<be){be=e;best=t+(hop>>1)}}return best};
  const stats={notes:0,moved:0,meanAbs:0,addedVoices:0,xenMoved:false,windows:0,joins:/** @type {number[]} */ ([]),events:/** @type {Record<string, any>[]} */ ([])};
  let w0=a,join=-1,phase={output:[],writeAt:-Infinity};
  const align=(/** @type {number} */ t)=>a+Math.floor((t-a)/HOP)*HOP;
  const useFormant=opts.formantLock===true||(opts.formantLock!==false&&opts.material==='voice');
  while(true){
   const w1=Math.min(b,w0+W),an=analyze(excerpt,sr,w0,w1);
   const {fields,addFields,stats:st,tonalMask}=retuneFields(an,grid,opts);
   // Keep overlapping windows on the same hop lattice. Pass only the
   // phase offsets at one shared frame, before the audible crossfade.
   const next=w1<b?quietest(w0+Math.round(W/2),w1-Math.max(XF,N)):-1;
   phase={input:phase.output,readAt:phase.writeAt,output:[],writeAt:next<0?Infinity:align(next-XF-N/2)};
   const residual=tonalMask?splitGridResidual(an,tonalMask):null;
   // A masked lift fades to silence at selection edges. Summing a second
   // full render would also sum its dry border and double the attack.
   if(addFields){fields.ly=addFields.dy;fields.lg=addFields.gain;fields.lx=addFields.dx}
   const r=st.moved||st.xenMoved||addFields?render(an,fields,{ipdLock:C===2,engine:opts.engine,gridPhase:phase,formantLock:useFormant}):
    {channels:src.slice(0,C).map(ch=>ch.subarray(w0-off,w1-off))};
   if(r.nonFinite)throw new Error('Invalid samples in retuned audio');
   stats.windows++;stats.addedVoices+=st.addedVoices||0;if(st.xenMoved)stats.xenMoved=true;
   // Show only the part of each analysed window that reached the output.
   for(const event of st.events||[]){
    const start=Math.max(event.start,join),end=Math.min(event.end,next<0?b:next);
    if(start>=end)continue;
    stats.events.push({...event,start,end});
   }
   for(let c=0;c<C;c++){const sc=r.channels[c],dst=out[c];
    for(let t=w0;t<w1;t++){const v=sc[t-w0]+(residual?residual[c][t-w0]:0),o=t-a;
     if(join>=0&&t<join-XF/2)continue;/* before the previous join: the previous window */
     if(join>=0&&t<join+XF/2){const u=(t-(join-XF/2))/XF,g=.5-.5*Math.cos(Math.PI*u);dst[o]=dst[o]*(1-g)+v*g;continue}
     if(next>=0&&t>=next+XF/2)break;dst[o]=v}}
   opts.onProgress?.((w1-a)/(b-a));
   if(w1>=b)break;stats.joins.push(next);join=next;
   w0=Math.max(w0+HOP,align(join-Math.max(Math.round(OV/2),XF+N+3*HOP)));
  }
  stats.notes=stats.events.length;
  for(const event of stats.events)if(event.mean){stats.meanAbs+=event.mean;stats.moved++}
  if(stats.moved)stats.meanAbs/=stats.moved;
  // Linked gain preserves stereo balance. Ease back to unity at the cut
  // points, where the analysis taper already returns the original signal.
  let peak=0;
  for(const ch of out)for(let i=0;i<ch.length;i++)peak=Math.max(peak,Math.abs(ch[i]));
  if(!Number.isFinite(peak))throw new Error('Invalid level in retuned audio');
  stats.gain=1;
  if(peak>1&&(stats.moved||stats.xenMoved||stats.addedVoices)){
   stats.gain=.99/peak;
   const fade=Math.min(Math.round(sr*.006),Math.floor((b-a)/2));
   for(const ch of out)for(let i=0;i<ch.length;i++){
    const u=fade>0?Math.min(1,Math.min(i,ch.length-1-i)/fade):1;
    ch[i]*=1+(stats.gain-1)*u*u*(3-2*u);
   }
  }
  return {channels:out,stats};
 }
 /** Surgically isolates a 2D time-frequency region (freehand lasso polygon or rectangle) into clean, phase-coherent PCM audio.
     `region`: { kind:'lasso', points:[{frame,u},...] } | { kind:'rect', u0, u1 }
     `opts`: { soft:0..1 (default 0.25), mono:boolean (default true), normalize:boolean (default true) } */
 // Avoid cancelling wide, polarity-inverted recordings in mono. Choose
 // one matrix for the entire clip to avoid modulation at phase crossings.
 function extractMono(/** @type {Float32Array} */ left,/** @type {Float32Array} */ right){
  let mid=0,side=0;
  for(let i=0;i<left.length;i++){
   const l=left[i],r=right[i];
   mid+=(l+r)*(l+r);side+=(l-r)*(l-r);
  }
  const sign=side>9*mid?-1:1,mono=new Float32Array(left.length);
  for(let i=0;i<mono.length;i++)mono[i]=.5*(left[i]+sign*right[i]);
  return mono;
 }
 function extractRegion(excerpt,sr,a,b,region,opts={}){
  a=Math.max(0,Math.round(a));b=Math.max(a+1,Math.round(b));
  const len=b-a,an=analyze(excerpt,sr,a,b),{lay,spec,channels:C}=an,M=lay.frames,R=ROWS,ax=axis(sr);
  const mask=new Float32Array(M*R);
  let minU=1,maxU=0;
  if(region?.kind==='lasso'&&Array.isArray(region.points)&&region.points.length>=3){
   const pts=region.points.map(p=>{const u=clamp(Number(p.u)||0,0,1);if(u<minU)minU=u;if(u>maxU)maxU=u;return [(p.frame-(lay.first+N/2))/HOP,u*(R-1)]});
   const P=pts.length,ys=[];
   for(let m=0;m<M;m++){
    const xm=m+1e-4;ys.length=0;
    for(let i=0,j=P-1;i<P;j=i++){
     const x0=pts[j][0],y0=pts[j][1],x1=pts[i][0],y1=pts[i][1];
     if((x0<=xm&&x1>xm)||(x1<=xm&&x0>xm))ys.push(y0+(xm-x0)/(x1-x0)*(y1-y0));
    }
    if(ys.length>=2){
     ys.sort((u,v)=>u-v);
     for(let i=0;i+1<ys.length;i+=2){
      const r0=clamp(Math.floor(ys[i]),0,R-1),r1=clamp(Math.ceil(ys[i+1]),0,R-1),o=m*R;
      for(let r=r0;r<=r1;r++)mask[o+r]=1;
     }
    }
   }
   /* Ensure razor-thin hand-drawn loops around narrow partials never drop out between scanlines */
   for(let i=0,j=P-1;i<P;j=i++){
    const x0=pts[j][0],y0=pts[j][1],x1=pts[i][0],y1=pts[i][1],steps=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)*2));
    for(let s=0;s<=steps;s++){
     const t=s/steps,cm=clamp(Math.round(x0+(x1-x0)*t),0,M-1),rm=clamp(Math.round(y0+(y1-y0)*t),0,R-1),o=cm*R;
     mask[o+rm]=1;if(rm>0)mask[o+rm-1]=1;if(rm+1<R)mask[o+rm+1]=1;
    }
   }
  }else{
   minU=clamp(Math.min(region?.u0??0,region?.u1??1),0,1);maxU=clamp(Math.max(region?.u0??0,region?.u1??1),0,1);
   const r0=clamp(Math.floor(minU*(R-1)),0,R-1),r1=clamp(Math.ceil(maxU*(R-1)),0,R-1);
   for(let m=0;m<M;m++){
    const t=lay.first+m*HOP+N/2;if(t<a-HOP||t>b+HOP)continue;
    const o=m*R;for(let r=r0;r<=r1;r++)mask[o+r]=1;
   }
  }
  /* Separable 2-pass running-sum feather (Gaussian-like smooth skirt in both log-frequency and time, < 2 ms) */
  const soft=clamp(Number(opts.soft??.25),0,1);
  if(soft>.01){
   const radR=Math.max(1,Math.round(soft*14)),radC=Math.max(1,Math.round(soft*Math.min(4,Math.max(1,Math.floor(M/8)))));
   const tmp=new Float32Array(M*R),pref=new Float32Array(Math.max(R,M)+1);
   for(let pass=0;pass<2;pass++){
    for(let m=0;m<M;m++){
     const o=m*R;pref[0]=0;for(let r=0;r<R;r++)pref[r+1]=pref[r]+mask[o+r];
     for(let r=0;r<R;r++){const lo=r>radR?r-radR:0,hi=r+radR<R-1?r+radR:R-1;tmp[o+r]=(pref[hi+1]-pref[lo])/(hi-lo+1)}
    }
    for(let r=0;r<R;r++){
     pref[0]=0;for(let m=0;m<M;m++)pref[m+1]=pref[m]+tmp[m*R+r];
     for(let m=0;m<M;m++){const lo=m>radC?m-radC:0,hi=m+radC<M-1?m+radC:M-1;mask[m*R+r]=(pref[hi+1]-pref[lo])/(hi-lo+1)}
    }
   }
  }
  const acc=Array.from({length:C},()=>new Float64Array(len)),wsum=new Float64Array(len);
  const yl={yr:new Float32Array(K),yi:new Float32Array(K)},yr=C>1?{yr:new Float32Array(K),yi:new Float32Array(K)}:null;
  const keepSub=minU<=.015,keepTop=maxU>=.985,axU=ax.u,invN=1/N;
  for(let m=0;m<M;m++){
   const mo=m*K,fo=m*R,s0=spec[0],s1=/** @type {ComplexSpectrum} */ (C>1?spec[1]:null);
   yl.yr[0]=keepSub?s0.re[mo]*mask[fo]:0;yl.yi[0]=0;
   yl.yr[K-1]=keepTop?s0.re[mo+K-1]*mask[fo+R-1]:0;yl.yi[K-1]=0;
   if(yr){yr.yr[0]=keepSub?s1.re[mo]*mask[fo]:0;yr.yi[0]=0;yr.yr[K-1]=keepTop?s1.re[mo+K-1]*mask[fo+R-1]:0;yr.yi[K-1]=0}
   for(let k=1;k<K-1;k++){
    const w=axU[k]<0?(keepSub?mask[fo]:0):(axU[k]>1?(keepTop?mask[fo+R-1]:0):mask[fo+ax.row0[k]]*(1-ax.rowF[k])+mask[fo+ax.row1[k]]*ax.rowF[k]);
    yl.yr[k]=s0.re[mo+k]*w;yl.yi[k]=s0.im[mo+k]*w;
    if(yr){yr.yr[k]=s1.re[mo+k]*w;yr.yi[k]=s1.im[mo+k]*w}
   }
   ifftPair(yl,yr);
   const start=lay.first+m*HOP-a,iLo=Math.max(0,-start),iHi=Math.min(N,len-start),a0=acc[0],a1=C>1?acc[1]:null;
   for(let i=iLo;i<iHi;i++){const t=start+i,w=win[i],wn=w*invN;a0[t]+=re[i]*wn;if(a1)a1[t]+=-im[i]*wn;wsum[t]+=w*w}
  }
  let out=acc.map(buf=>{const y=new Float32Array(len);for(let t=0;t<len;t++){const v=wsum[t]>1e-12?buf[t]/wsum[t]:0;y[t]=Number.isFinite(v)?v:0}return y});
  /* Clean ~6 ms cosine edge fade so isolated extracts loop and trigger without clicks */
  const fade=Math.min(Math.floor(len/4),Math.max(16,Math.round(sr*.006)));
  for(const ch of out){
   for(let i=0;i<fade;i++){const g=.5-.5*Math.cos(Math.PI*i/fade);ch[i]*=g;ch[len-1-i]*=g}
  }
  if(opts.mono!==false&&out.length>1){
   out=[extractMono(out[0],out[1])];
  }
  let peak=0;
  for(const ch of out)for(let i=0;i<len;i++){const av=ch[i]<0?-ch[i]:ch[i];if(av>peak)peak=av}
  if(peak<1e-6)return {channels:null,sampleRate:sr,durationSec:len/sr,peak:0,gain:0,empty:true,frames:len};
  let gain=1;
  if(opts.normalize!==false){
   if(peak<.72)gain=Math.min(16,.72/peak);
   else if(peak>.94)gain=.92/peak;
   if(Math.abs(gain-1)>1e-4)for(const ch of out)for(let i=0;i<len;i++)ch[i]*=gain;
  }
  return {channels:out,sampleRate:sr,durationSec:len/sr,peak:peak*gain,gain,empty:false,frames:len};
 }
 return Object.freeze({N,HOP,K,ROWS,MIN_HZ,TAPER,LIFT_SLOTS,FIELD_DEFAULTS,maxHz,axis,uToHz,hzToU,layout,taper,frameCentre,analyze,createFields,render,partials,prepDonor,extractRegion,extractMono,envRows,skeleton,quickTonalEstimate,retuneFields,retuneRange});
}
root.__XenSpectralPaintCore=makeSpectralPaintCore();
root.__XenSpectralPaintCoreSource=makeSpectralPaintCore.toString();
})(typeof window!=='undefined'?window:globalThis);
