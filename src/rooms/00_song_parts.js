/* SONG-PARTS-01 (Wave Editor · coloured part strip above the overview).
 * Splits the whole upload into parts and names them by letter in order of appearance: A, B, C …; a part that returns
 * (same material) gets the same letter and colour again. No cultural names (verse/chorus): letters only.
 * Each part carries its meter: whole bars inside it, segments per bar, segments, BPM (time truth as in the Taktometer).
 *  - no clear meter (drone, sound effect, one hit, less than two bars): ONE part, 1 bar, 1 segment;
 *  - otherwise: tempo from several windows -> beat tracking (dynamic programming, follows drift) -> bar length and downbeat
 *    -> features per bar (8 bands, chroma, level, onset density) -> novelty -> boundaries on bar lines -> letters by similarity.
 * Pure functions; analyze() runs in a Blob worker on a decimated copy, boundaries are snapped to real attacks afterwards. */
/**
 * @param {typeof __xenMeterAnalysis} meter
 * @param {ReturnType<typeof __XenTs_songStructure.createSongStructure>} structure
 * @param {ReturnType<typeof __XenTs_songStructure.createMeterMap>} meterMap
 * @param {ReturnType<typeof __XenTs_songStructure.createTonalMap>} tonal
 * @param {ReturnType<typeof __XenTs_songStructure.createPartRelations>} relations
 */
function __xenSongPartsFactory(meter,structure,meterMap,tonal,relations){
 const I=meter.internals,clamp=(/** @type {number} */ v,/** @type {number} */ a,/** @type {number} */ b)=>Math.max(a,Math.min(b,v));
 const COLORS=['#38bdf8','#f472b6','#a3e635','#fbbf24','#a78bfa','#2dd4bf','#fb923c','#f87171','#818cf8','#e879f9','#facc15','#4ade80'];
 const letter=(/** @type {number} */ i)=>i<26?String.fromCharCode(65+i):String.fromCharCode(65+i%26)+Math.floor(i/26+1);
 function decimate(/** @type {Float32Array} */ samples,/** @type {number} */ sr,target=11025){
  const f=Math.max(1,Math.floor(sr/target));if(f===1)return {samples:Float32Array.from(samples),sampleRate:sr};
  const n=Math.floor(samples.length/f),x=new Float32Array(n);for(let i=0,o=0;i<n;i++,o+=f){let s=0;for(let j=0;j<f;j++)s+=samples[o+j];x[i]=s/f}
  return {samples:x,sampleRate:sr/f};
 }
 /* tempo: best segment period in up to six 16 s windows, clustered; rhythmic only if the grid clearly beats its off-beat shift */
/**
 * @param {import('../ts/wave/songParts').TempoWindow} win
 * @param {import('../ts/wave/meterReading').Tatum} tt
 * @returns {import('../ts/wave/songParts').MeasuredWindow}
 */
 function measure(win,tt){
  const {F,w0,w1}=win,r=I.refine(F,tt.T,tt.origin,w0,w1,w0,w1),g=I.gridContrast(F,r.T,tt.origin+r.phase,w0,w1,w0,w1);
  return {F,w0,w1,T:r.T,contrast:g.contrast,acf:I.acf(F,r.T),fit:tt.f};
 }
 /* the best grid of one window near a given pulse */
/**
 * @param {import('../ts/wave/songParts').TempoWindow} win
 * @param {number} T0
 */
 function atLevel(win,T0){
  const peaks=I.onsetPeaks(win.F,win.w0,win.w1),origins=[...peaks].sort((a,b)=>b.w-a.w).slice(0,24);let /** @type {import('../ts/wave/meterReading').Tatum | null} */ best=null;
  for(let k=-4;k<=4;k++)for(const o of origins){const T=T0*(1+k*.005),g=I.gridFit(peaks,T,o.t,win.w0,win.w1);if(!best||g.f>best.f)best={T,origin:o.t,...g}}
  return measure(win,/** @type {import('../ts/wave/meterReading').Tatum} */ (best));
 }
/**
 * @param {Float32Array} x
 * @param {number} sr
 * @param {number} D
 * @returns {import('../ts/wave/songParts').TempoEstimate | null}
 */
 function tempo(x,sr,D){
  const nw=clamp(Math.round(D/20),1,6),len=Math.min(16,D),res=/** @type {import('../ts/wave/songParts').MeasuredWindow[]} */ ([]),pulses=/** @type {boolean[]} */ ([]);
  for(let w=0;w<nw;w++){
   const w0=nw===1?0:(D-len)*w/(nw-1),w1=w0+len,F=I.features(x,sr,w0,w1);if(F.n<64)continue;
   let e=0;for(let i=0;i<F.n;i++)e+=F.nov[i];if(!(e/F.n>1e-4))continue;
   const pl=I.pulse(F);pulses.push(pl.ok);if(!pl.ok)continue;
   // tatum (fastest even pulse) of this window, see PULSE-HIERARCHY in the meter analysis
   const tt=I.tatum(F,w0,w1);if(!tt||tt.f<.35)continue;
   res.push(measure({F,w0,w1},tt))
  }
  if(!res.length||pulses.filter(Boolean).length<Math.max(1,pulses.length*.5))return res.length?{T:res[0].T,contrast:0,acf:0,support:0,windows:res.length,pulse:false}:null;
  /* PULSE-LEVEL-01: windows that hear the same pulse once or twice as fast agree. They count together; only then the level is
     chosen, by how well each candidate explains the attacks of ALL these windows. */
  /** @typedef {{ T: number; items: import('../ts/wave/songParts').MeasuredWindow[] }} PulseGroup */
  const /** @param {number} a @param {number} b */ near=(a,b)=>Math.abs(a/b-1)<.03,sum=(/** @type {import('../ts/wave/songParts').MeasuredWindow[]} */ list,f)=>list.reduce((a,b)=>a+f(b),0);
  const cluster=(/** @type {import('../ts/wave/songParts').MeasuredWindow[]} */ list,/** @type {(group: PulseGroup, window: PulseGroup['items'][0]) => boolean} */ same)=>{const out=/** @type {PulseGroup[]} */ ([]);for(const r of list){const g=out.find(g=>same(g,r));if(g){g.items.push(r);g.T=sum(g.items,q=>q.T)/g.items.length}else out.push({T:r.T,items:[r]})}
   return out.sort((a,b)=>sum(b.items,q=>q.fit)-sum(a.items,q=>q.fit))};
  const family=cluster(res,(g,r)=>g.items.some(q=>near(q.T,r.T)||near(q.T,r.T*2)||near(q.T*2,r.T)))[0].items,levels=cluster(family,(g,r)=>near(g.T,r.T));
  /** @type {{ items: import('../ts/wave/songParts').MeasuredWindow[]; fit: number; } | null} */
  let best=null;
  for(const level of levels){const items=levels.length===1?family:family.map(r=>level.items.includes(r)?r:atLevel(r,level.T)),fit=sum(items,q=>q.fit);if(!best||fit>best.fit)best={items,fit}}
  const n=/** @type {{ items: import('../ts/wave/songParts').MeasuredWindow[] }} */ (best).items.length,mean=(/** @type {string} */ k)=>sum(/** @type {{ items: import('../ts/wave/songParts').MeasuredWindow[] }} */ (best).items,q=>q[k])/n;
  return {T:mean('T'),contrast:mean('contrast'),acf:mean('acf'),fit:mean('fit'),support:n/res.length,windows:res.length};
 }
 /* PULSE-RESCUE-01: a pulse can be weak in every single window and still run through the whole song. When the first look finds
    no meter, read the song window by window: chance does not hit the same pulse (within 1 %) again and again. */
/**
 * @param {Float32Array} x
 * @param {number} sr
 * @param {number} D
 * @returns {import('../ts/wave/songParts').TempoEstimate | null}
 */
 function steadyPulse(x,sr,D){
  const len=16,nw=Math.min(24,Math.floor(D/len)),res=/** @type {import('../ts/wave/songParts').MeasuredWindow[]} */ ([]);let pulsing=0;if(nw<8)return null;
  for(let w=0;w<nw;w++){
   const w0=(D-len)*w/(nw-1),w1=w0+len,F=I.features(x,sr,w0,w1),tt=F.n<64?null:I.tatum(F,w0,w1);if(!tt)continue;
   pulsing+=/** @type {any} true counts as 1 */ (I.pulse(F).ok);res.push(measure({F,w0,w1},tt));
  }
  if(pulsing<nw/2)return null;// held sounds beat evenly too, but nothing is struck
  /** @param {number} a @param {number} b */ const same=(a,b)=>Math.abs(a/b-1)<.01;let best=/** @type {import('../ts/wave/songParts').MeasuredWindow[]} */ ([]);
  for(const r of res){const hits=res.filter(q=>same(q.T,r.T)||same(q.T*2,r.T));if(hits.length>best.length)best=hits.map(q=>same(q.T,r.T)?q:{...q,T:q.T*2})}
  if(best.length<Math.max(6,nw*.4))return null;
  const mean=(/** @type {string} */ k)=>best.reduce((a,q)=>a+q[k],0)/best.length;
  return {T:mean('T'),contrast:mean('contrast'),acf:mean('acf'),fit:mean('fit'),support:best.length/nw,windows:nw,steady:true};
 }
 /* beat tracking by dynamic programming (Ellis 2007): onsets + a penalty for deviating from the period */
/**
 * @param {import('../ts/wave/meterReading').OnsetCurve} F
 * @param {number} T
 * @returns {number[]}
 */
 function track(F,T){
  const P=T*F.rate,n=F.n,nov=F.nov;let m=0,v=0;for(let i=0;i<n;i++)m+=nov[i];m/=n;for(let i=0;i<n;i++)v+=(nov[i]-m)**2;const sd=Math.sqrt(v/n)||1;
  const score=new Float64Array(n),back=new Int32Array(n).fill(-1),lo=Math.round(P*.5),hi=Math.round(P*2),tight=300;
  const pen=new Float64Array(hi+1);for(let d=lo;d<=hi;d++){const l=Math.log(d/P);pen[d]=-tight*l*l}
  for(let t=0;t<n;t++){let best=0,bi=-1;for(let d=lo;d<=hi&&d<=t;d++){const c=score[t-d]+pen[d];if(c>best||bi<0){best=c;bi=t-d}}score[t]=nov[t]/sd+(bi>=0?Math.max(0,best):0);back[t]=bi>=0&&best>0?bi:-1}
  let end=n-1,bs=-Infinity;for(let t=Math.max(0,n-Math.round(P*1.5));t<n;t++)if(score[t]>bs){bs=score[t];end=t}
  const beats=[];for(let t=end;t>=0;t=back[t]){beats.push(F.t0+t/F.rate);if(back[t]<0)break}
  return beats.reverse();
 }
 /* bar length in tatums (accent repetition, strongest position = "1"), then the counting level (4/4 in eighths -> 4 quarters) */
 /* harmonic change at a time: chroma of the half bar before vs after (sum-normalised), the strongest cue for "1" */
/**
 * @param {import('../ts/wave/songParts').SpectralFrame[]} fr
 * @param {number} t
 * @param {number} W
 */
 function harmonicChange(fr,t,W){
  const avg=(/** @type {number} */ a,/** @type {number} */ b)=>{const c=new Float64Array(12);let n=0;for(const f of fr){if(f.t<a)continue;if(f.t>=b)break;for(let k=0;k<12;k++)c[k]+=f.v[NMFCC+k];n++}let s=0;for(const v of c)s+=v;return s>0?c.map(v=>v/s):c};
  const x=avg(t-W,t),y=avg(t,t+W);let d=0;for(let k=0;k<12;k++)d+=(x[k]-y[k])**2;return Math.sqrt(d);
 }
/**
 * @param {import('../ts/wave/meterReading').OnsetCurve} F
 * @param {number[]} beats
 * @param {number} T0
 * @param {import('../ts/wave/songParts').SpectralFrame[]} fr
 * @returns {import('../ts/wave/meterReading').CountingLevel & { St: number; phase: number; scores?: import('../ts/wave/meterReading').BarScores['scores'] }}
 */
 function barLength(F,beats,T0,fr){
  const prior=(/** @type {number} */ S)=>I.TATUM_PRIOR(S,T0);
  const ks=beats.map((_,i)=>i),ms=I.meterScoresAt(F,beats,ks,T0,{maxS:32,prior,freePhase:true,minBarSec:1.1});
  let St=0,bs=-Infinity;for(const [S,v] of Object.entries(ms.scores))if(v.score>bs){bs=v.score;St=+S}
  if(!St)return {S:4,phase:0,level:1,St:4,groups:null};
  // a two-bar pattern is still two bars: prefer half the length when it scores nearly as well
  while(St%2===0&&St/2>=3&&ms.scores[St/2]&&ms.scores[St/2].score>=ms.scores[St].score-.2)St/=2;
  let v=ms.scores[St];
  // phase: accent per position plus the harmonic change on it (z-scored) – chords tend to change on "1"
  if(fr&&fr.length){const W=Math.max(.25,Math.min(1.2,St*T0/2)),hc=beats.map(t=>harmonicChange(fr,t,W)),m=hc.reduce((a,b)=>a+b,0)/hc.length,sd=Math.sqrt(hc.reduce((a,b)=>a+(b-m)**2,0)/hc.length)||1;
   const pos=new Array(St).fill(0),cnt=new Array(St).fill(0);hc.forEach((h,i)=>{pos[i%St]+=(h-m)/sd;cnt[i%St]++});
   let best=v.phase,bv=-Infinity;for(let p=0;p<St;p++){const sc=v.positions[p]+1.2*(cnt[p]?pos[p]/cnt[p]:0);if(sc>bv){bv=sc;best=p}}v={...v,phase:structure.phase(hc,St,best,beats[0])}}
  const rot=Array.from({length:St},(_,p)=>v.positions[(p+v.phase)%St]),lv=I.countingLevel(rot,St,T0);
  return {St,phase:v.phase,level:lv.level,S:lv.S,groups:lv.groups,scores:ms.scores};
 }
 /* spectrum per frame: radix-2 FFT, 8 log bands, 12-bin chroma, level */
 function fft(/** @type {Float64Array} */ re,/** @type {Float64Array} */ im){return globalThis.__XenFFT.fft(re,im,false);}
 /* timbre = 13 MFCC from 24 mel bands (60–5000 Hz), harmony = 12-bin chroma (110–2000 Hz, 2048-point FFT), plus onset density */
 const NMEL=24,NMFCC=13,DIM=NMFCC+12+1;
/**
 * @param {Float32Array} x
 * @param {number} sr
 * @param {number} D
 * @returns {import('../ts/wave/songParts').SpectralFrame[]}
 */
 function frames(x,sr,D){
  const N=2048,hop=Math.max(.05,D/30000),win=new Float64Array(N);for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/(N-1));
  const nf=Math.max(1,Math.floor((x.length-N)/(hop*sr))+1),out=[],re=new Float64Array(N),im=new Float64Array(N),bin=sr/N,H=N/2;
  const mel=(/** @type {number} */ f)=>2595*Math.log10(1+f/700),imel=(/** @type {number} */ m)=>700*(Math.pow(10,m/2595)-1),lo=mel(60),hi=mel(Math.min(5000,sr/2-50)),cent=[];
  for(let i=0;i<NMEL+2;i++)cent.push(imel(lo+(hi-lo)*i/(NMEL+1)));
  const fb=[];for(let m=0;m<NMEL;m++){const w=[];for(let k=1;k<H;k++){const f=k*bin;let g=0;if(f>cent[m]&&f<cent[m+1])g=(f-cent[m])/(cent[m+1]-cent[m]);else if(f>=cent[m+1]&&f<cent[m+2])g=(cent[m+2]-f)/(cent[m+2]-cent[m+1]);if(g>0)w.push(k,g)}fb.push(w)}
  const dct=[];for(let c=0;c<NMFCC;c++){const r=new Float64Array(NMEL);for(let m=0;m<NMEL;m++)r[m]=Math.cos(Math.PI*c*(m+.5)/NMEL);dct.push(r)}
  const pc=new Int16Array(H);for(let k=0;k<H;k++){const f=k*bin;pc[k]=f>=110&&f<=2000?((Math.round(12*Math.log2(f/440)+69)%12)+12)%12:-1}
  const P=new Float64Array(H),lm=new Float64Array(NMEL);
  for(let fi=0;fi<nf;fi++){const o=Math.floor(fi*hop*sr);for(let i=0;i<N;i++){re[i]=(x[o+i]||0)*win[i];im[i]=0}fft(re,im);
   for(let k=1;k<H;k++)P[k]=re[k]*re[k]+im[k]*im[k];
   for(let m=0;m<NMEL;m++){const w=fb[m];let e=0;for(let j=0;j<w.length;j+=2)e+=P[w[j]]*w[j+1];lm[m]=Math.log(1e-10+e)}
   const v=new Float64Array(DIM-1);for(let c=0;c<NMFCC;c++){let e=0;const r=dct[c];for(let m=0;m<NMEL;m++)e+=r[m]*lm[m];v[c]=e}
   let mx=0;const ch=v.subarray(NMFCC,NMFCC+12);for(let k=1;k<H;k++)if(pc[k]>=0)ch[pc[k]]+=Math.sqrt(P[k]);for(let c=0;c<12;c++)mx=Math.max(mx,ch[c]);for(let c=0;c<12;c++)ch[c]=mx>0?ch[c]/mx:0;
   out.push({t:(o+N/2)/sr,v})}
  return out;
 }
 /* one vector per unit (bar, or time block); MFCC dims z-scored (c0 = loudness weighted low), chroma kept 0..1, onset density z-scored */
/**
 * @param {import('../ts/wave/songParts').SpectralFrame[]} fr
 * @param {import('../ts/wave/meterReading').OnsetCurve} F
 * @param {[number, number][]} units
 */
 function unitVectors(fr,F,units){
  let j0=0;const vs=units.map(([a,b])=>{const v=new Float64Array(DIM);let c=0;while(j0<fr.length&&fr[j0].t<a)j0++;for(let j=j0;j<fr.length&&fr[j].t<b;j++){for(let d=0;d<DIM-1;d++)v[d]+=fr[j].v[d];c++}
   if(c)for(let d=0;d<DIM-1;d++)v[d]/=c;else{const f=fr[Math.min(fr.length-1,j0)];for(let d=0;d<DIM-1;d++)v[d]=f?f.v[d]:0}
   let s=0,n=0;for(let i=Math.max(0,Math.floor((a-F.t0)*F.rate));i<Math.min(F.n,Math.ceil((b-F.t0)*F.rate));i++){s+=F.nov[i];n++}v[DIM-1]=n?s/n:0;return v});
  const weight=(/** @type {number} */ d)=>d===0?.4:d<NMFCC?1:d<NMFCC+12?2.2:.6;
  for(let d=0;d<DIM;d++){const isChroma=d>=NMFCC&&d<NMFCC+12;let m=0;for(const v of vs)m+=v[d];m/=vs.length;let q=0;for(const v of vs)q+=(v[d]-m)**2;
   const sd=isChroma?1:Math.max(1e-6,Math.sqrt(q/vs.length));for(const v of vs)v[d]=(isChroma?v[d]:(v[d]-m)/sd)*weight(d)}
  return vs;
 }
 const dist=(/** @type {Float64Array} */ a,/** @type {Float64Array} */ b)=>{let s=0;for(let d=0;d<a.length;d++)s+=(a[d]-b[d])**2;return Math.sqrt(s/a.length)};
 /* relative (scale free) comparisons, tuned on real recordings: every distance is measured against the spread INSIDE the
    material, so a noisy live take and a clean synthetic loop are judged alike. dm = bar-to-bar distance matrix. */
 /* chords that alternate every bar (or cycle over 4) make a part look restless inside: average over a phrase of ~6 s first */
/**
 * @param {Float64Array[]} vs
 * @param {number} w
 */
 function phraseSmooth(vs,w){if(w<=1)return vs;const B=vs.length,h=Math.floor(w/2);return vs.map((_,i)=>{const a=Math.max(0,i-h),b=Math.min(B,a+w),m=new Float64Array(DIM);for(let j=a;j<b;j++)for(let d=0;d<DIM;d++)m[d]+=vs[j][d];for(let d=0;d<DIM;d++)m[d]/=b-a;return m})}
/** @param {Float64Array[]} vs */
 function distMatrix(vs){const B=vs.length,m=new Float64Array(B*B);for(let i=0;i<B;i++)for(let j=i+1;j<B;j++){const d=dist(vs[i],vs[j]);m[i*B+j]=d;m[j*B+i]=d}return m}
 /* repetition profile (second-order similarity): similarity scaled by the median distance, smoothed along diagonals over
    ±L bars (a repeated SEQUENCE becomes a strong stripe), then every bar = its row of similarities to the whole piece;
    two bars of the same kind of part are similar to the same places. Returns 1 − correlation of those rows. */
 function profileDistance(/** @type {Float64Array} */ dm,/** @type {number} */ B,/** @type {number} */ L){
  const off=[];for(let i=0;i<B;i++)for(let j=i+1;j<B;j+=Math.max(1,Math.floor(B/60)))off.push(dm[i*B+j]);off.sort((a,b)=>a-b);
  const sig=off[Math.floor(off.length/2)]||1,S=new Float64Array(B*B);for(let i=0;i<B*B;i++){const d=dm[i]/sig;S[i]=Math.exp(-d*d)}
  const Sp=new Float64Array(B*B);for(let i=0;i<B;i++)for(let j=0;j<B;j++){let s=0,c=0;for(let l=-L;l<=L;l++){const a=i+l,b=j+l;if(a<0||b<0||a>=B||b>=B)continue;s+=S[a*B+b];c++}Sp[i*B+j]=s/c}
  const rows=[];for(let i=0;i<B;i++){const r=Sp.subarray(i*B,(i+1)*B);let m=0;for(const v of r)m+=v;m/=B;let q=0;for(const v of r)q+=(v-m)**2;const sd=Math.sqrt(q/B)||1;rows.push(Float64Array.from(r,v=>(v-m)/sd))}
  const R=new Float64Array(B*B);for(let i=0;i<B;i++)for(let j=i+1;j<B;j++){let c=0;const a=rows[i],b=rows[j];for(let k=0;k<B;k++)c+=a[k]*b[k];const d=1-c/B;R[i*B+j]=d;R[j*B+i]=d}
  return R;
 }
 /* SUBDIVIDE-02 · sections inside a part (Foote novelty, the standard method for "where does the music change"):
    MFCC + chroma per counted beat, cosine self-similarity, checkerboard kernel (~4 s), peaks with prominence,
    the strongest kept at phrase distance (≥ 4 bars / ≥ 4 s), each snapped to the nearest bar line within half a bar.
    Tuned against a librosa reference (Foote + Laplacian) on three Udio prog songs: F 0.76, precision 0.88. */
/**
 * @param {import('../ts/wave/songParts').SpectralFrame[]} fr
 * @param {import('../ts/wave/meterReading').OnsetCurve} F
 * @param {[number, number][]} units
 * @param {number[] | null} downs
 * @param {number} barSec
 * @param {import('../ts/wave/songParts').SectionSettings} opt
 */
 function footeSections(fr,F,units,downs,barSec,opt={}){
  const n=units.length;if(n<8)return [];
  const vs=unitVectors(fr,F,units),V=vs.map(v=>{let q=0;for(const x of v)q+=x*x;q=Math.sqrt(q)||1;return v.map(x=>x/q)});
  const unitSec=(units[n-1][1]-units[0][0])/n,k=Math.max(4,Math.min(16,Math.round((opt.kernelSec??5)/unitSec)));
  const sim=(/** @type {number} */ i,/** @type {number} */ j)=>{let c=0;const a=V[i],b=V[j];for(let d=0;d<a.length;d++)c+=a[d]*b[d];return c};
  const g=[];for(let a=-k;a<k;a++){const w=Math.exp(-.5*((a+.5)/(k/2))**2);g.push(w)}
  const nov=new Float64Array(n);
  for(let i=k;i<=n-k;i++){let s=0;for(let a=-k;a<k;a++)for(let b=-k;b<k;b++){const sign=(a<0)===(b<0)?1:-1;s+=sign*g[a+k]*g[b+k]*sim(i+a,i+b)}nov[i]=s}
  let mx=0;for(const v of nov)mx=Math.max(mx,v);if(!(mx>0))return [];for(let i=0;i<n;i++)nov[i]=Math.max(0,nov[i]/mx);
  /* two more cues a listener (and the eye on the waveform) uses: a LOUDNESS step (rises count more than drops) and a change of
     TONAL centre (mean chroma over ~8 s before vs after). Each normalised, then mixed with the timbre/harmony novelty. */
  const lev=units.map(([a,b])=>{const i0=Math.max(0,Math.floor((a-F.t0)*F.rate)),i1=Math.min(F.n,Math.ceil((b-F.t0)*F.rate));let s=0,c=0;for(let i=i0;i<i1;i++){s+=F.cf[i];c++}return c?s/c:0});
  const chroma=units.map(([a,b])=>{const c=new Float64Array(12);let m=0;for(const f of fr){if(f.t<a)continue;if(f.t>=b)break;for(let q=0;q<12;q++)c[q]+=f.v[NMFCC+q];m++}let t=0;for(const v of c)t+=v;return t>0?c.map(v=>v/t):c});
  const kl=k,kt=Math.max(k,Math.min(32,Math.round(8/unitSec))),loud=new Float64Array(n),tonal=new Float64Array(n);
  for(let i=1;i<n;i++){
   const L=Math.min(kl,i,n-i);if(L>=2){let a=0,b=0;for(let j=i-L;j<i;j++)a+=lev[j];for(let j=i;j<i+L;j++)b+=lev[j];const d=(b-a)/L;loud[i]=d>0?d:.6*-d}
   const Tn=Math.min(kt,i,n-i);if(Tn>=3){const A=new Float64Array(12),Bv=new Float64Array(12);for(let j=i-Tn;j<i;j++)for(let q=0;q<12;q++)A[q]+=chroma[j][q];for(let j=i;j<i+Tn;j++)for(let q=0;q<12;q++)Bv[q]+=chroma[j][q];
    let ab=0,aa=0,bb=0;for(let q=0;q<12;q++){ab+=A[q]*Bv[q];aa+=A[q]*A[q];bb+=Bv[q]*Bv[q]}tonal[i]=1-ab/Math.max(1e-9,Math.sqrt(aa*bb))}}
  const norm=(/** @type {Float64Array} */ a)=>{let m2=0;for(const v of a)m2=Math.max(m2,v);if(m2>0)for(let i=0;i<a.length;i++)a[i]/=m2};norm(loud);norm(tonal);
  const wT=opt.wTimbre??.6,wL=opt.wLoud??.25,wK=opt.wTonal??.15;
  for(let i=0;i<n;i++)nov[i]=wT*nov[i]+wL*loud[i]+wK*tonal[i];
  mx=0;for(const v of nov)mx=Math.max(mx,v);if(mx>0)for(let i=0;i<n;i++)nov[i]/=mx;
  const cand=[];for(let i=k;i<=n-k;i++){const v=nov[i];if(v<(opt.minRel??.2))continue;let peak=true;for(let j=Math.max(0,i-3);j<=Math.min(n-1,i+3);j++)if(nov[j]>v||nov[j]===v&&j<i){peak=false;break}if(!peak)continue;
   let lo=v,ro=v;for(let j=i;j>=Math.max(0,i-k);j--)lo=Math.min(lo,nov[j]);for(let j=i;j<=Math.min(n-1,i+k);j++)ro=Math.min(ro,nov[j]);
   if(v-Math.max(lo,ro)>=(opt.prominence??.08))cand.push({i,v})}
  const minGap=Math.max(opt.minSec??4,4*(barSec||0)),chosen=[];
  for(const c of cand.sort((x,y)=>y.v-x.v)){const t=units[c.i][0];if(chosen.every(u=>Math.abs(u-t)>=minGap-.01))chosen.push(t)}
  const snap=(/** @type {number} */ t)=>{if(!downs||!downs.length)return t;let best=downs[0];for(const d of downs)if(Math.abs(d-t)<Math.abs(best-t))best=d;return Math.abs(best-t)<=.5*(barSec||1)?best:t};
  const out=[];for(const t of chosen.map(snap).sort((x,y)=>x-y))if(out.every(u=>Math.abs(u-t)>.05))out.push(t);
  return out.filter(t=>t>units[0][0]+1&&t<units[n-1][1]-1);
 }
 // The quick tonal map reads the full mix independently of beat segmentation.
 const keyTimeline=(/** @type {Float32Array} */ x,/** @type {number} */ sr)=>tonal.timeline(x,sr,fft);
 const keyOfChroma=tonal.classify,keyOfRange=tonal.range,keyDistance=tonal.distance;
/**
 * @param {number} D
 * @param {string} reason
 * @param {Partial<import('../ts/wave/songParts').UnmeteredSong>} extra
 * @returns {import('../ts/wave/songParts').UnmeteredSong}
 */
 function single(D,reason,extra={}){return {ok:true,rhythmic:false,reason,durationSec:D,segmentsPerBar:1,bpm:null,parts:[{index:0,label:'A',colorIndex:0,color:COLORS[0],startSec:0,endSec:D,loopStartSec:0,loopEndSec:D,bars:1,segments:1,segmentsPerBar:1,bpm:null}],...extra}}
 /* PART-RELATIONS-01: how the detected sections relate (harmony with transposition, timbre, rhythm). 
    A changed return keeps its letter; part.relation says to which part (its id) it belongs, what changed and how sure that is. */
 function relationDebug(/** @type {Float64Array[]} */ vectors,/** @type {Float64Array[]} */ onsets,/** @type {number[]} */ edges){
  const spans=edges.slice(1).map((b,i)=>({a:edges[i],b}));
  return {vectors,onsets,coefficients:NMFCC,relations:relations.relate(vectors,onsets,NMFCC,spans)};
 }
 /* analyze({samples,sampleRate}) — samples are best decimated already (decimate()) */
/**
 * @param {import('../ts/wave/songParts').SongRequest} request
 * @returns {import('../ts/wave/songParts').SongAnswer}
 */
 function analyze({samples,sampleRate,debug=false,mainMinSec=null,sections=null}){
  const x=samples,sr=sampleRate,D=x.length/sr;
  if(!(D>0))return {ok:false,reason:'No audio.'};
  if(D<3)return single(D,'Shorter than 3 s: one part.');
  let tp=tempo(x,sr,D);const unclear=(/** @type {import('../ts/wave/songParts').TempoEstimate | null} */ t)=>!t||!t.steady&&(/** @type {number} */ (t.fit)<.35||t.contrast<.5||t.support<.5);
  if(unclear(tp))tp=steadyPulse(x,sr,D)??tp;
  if(sections&&unclear(tp)){const F0=I.features(x,sr,-.1,D),fr0=frames(x,sr,D),blk=/** @type {[number, number][]} */ ([]);for(let t=0;t+.5<=D;t+=.5)blk.push([t,t+.5]);
   return {ok:true,rhythmic:false,durationSec:D,sections:footeSections(fr0,F0,blk,null,0,sections).map(t=>Math.round(t*1000)/1000)}}
  if(unclear(tp))return single(D,'No clear meter (drone, texture or effect): one part.',{tempo:tp,keyChroma:keyTimeline(x,sr)});
  const F=I.features(x,sr,-.1,D),T=/** @type {import('../ts/wave/songParts').TempoEstimate} */ (tp).T,beats=track(F,T).filter(t=>t>-.05&&t<D).map(t=>Math.max(0,t));
  if(beats.length<4)return single(D,'Too few beats: one part.',{tempo:tp});
  const fr=frames(x,sr,D),bl=barLength(F,beats,T,fr),S=bl.S,St=bl.St,downs=[];let segGrid=beats;
  if(bl.level>1){
   /* even meter: follow the beats once more on the counting level (quarters) – rubato and ritardandi lose fewer beats there
      than on the fast tatum grid; the "1" is placed again (accent + harmonic change) on those beats */
   const Tc=T*bl.level,cb=track(F,Tc).filter(t=>t>-.05&&t<D).map(t=>Math.max(0,t));
   const ms=I.meterScoresAt(F,cb,cb.map((_,i)=>i),Tc,{maxS:S,freePhase:true}),v=ms.scores[S];
   let ph=v?v.phase:0;
   if(v&&fr.length){const W=Math.max(.25,Math.min(1.2,S*Tc/2)),hc=cb.map(t=>harmonicChange(fr,t,W)),m=hc.reduce((a,b)=>a+b,0)/hc.length,sd=Math.sqrt(hc.reduce((a,b)=>a+(b-m)**2,0)/hc.length)||1;
    const pos=new Array(S).fill(0),cnt=new Array(S).fill(0);hc.forEach((h,i)=>{pos[i%S]+=(h-m)/sd;cnt[i%S]++});let bv=-Infinity;for(let p=0;p<S;p++){const sc=v.positions[p]+1.2*(cnt[p]?pos[p]/cnt[p]:0);if(sc>bv){bv=sc;ph=p}}ph=structure.phase(hc,S,ph,cb[0])}
   for(let i=ph;i<cb.length;i+=S)downs.push(cb[i]);segGrid=cb;
  }else{for(let i=bl.phase;i<beats.length;i+=St)downs.push(beats[i]);segGrid=beats}
  const barDur=T*St,step=barDur/S;
  const map=meterMap.detect(F,segGrid,S,step);
  if(map){downs.length=0;for(const t of map.downs)downs.push(t)}
  const lastEnd=downs[downs.length-1]+(map?.sizes[downs.length-1]??S)*step;
  if(sections){const units=/** @type {[number, number][]} */ ([]);for(let i=0;i+1<segGrid.length;i++)if(segGrid[i]>=0&&segGrid[i+1]<=D)units.push([segGrid[i],segGrid[i+1]]);
   return {ok:true,rhythmic:true,durationSec:D,segmentsPerBar:S,bpm:60/(T*bl.level),sections:footeSections(fr,F,units,downs,barDur,sections).map(t=>Math.round(t*1000)/1000)}}
  const bars=/** @type {[number, number][]} */ ([]);for(let i=0;i<downs.length;i++){const a=downs[i],b=i+1<downs.length?downs[i+1]:lastEnd;if(b<=D+barDur*.25)bars.push([a,Math.min(b,D)])}
  if(bars.length<2)return single(D,'Less than two bars: one part.',{tempo:tp,segmentsPerBar:S});
  bars.length=structure.activeBars(x,sr,bars);
  const vs=unitVectors(fr,F,bars),B=vs.length,onsets=relations.patterns(F.nl,F.nh,F.rate,F.t0,bars),measure=relations.pairing(vs,onsets,NMFCC);
  const dm=profileDistance(distMatrix(phraseSmooth(vs,clamp(Math.round(6/barDur),1,4))),B,2);
  const bd=structure.segment(distMatrix(vs),dm,B,barDur,Math.max(2,Math.ceil((mainMinSec!==null&&mainMinSec>0?mainMinSec:Math.max(10,D/20))/barDur)),
   (p,q,d)=>{const r=measure(p,q);return relations.judge(d,r)?r.harmony?.distance??null:null},(p,q)=>relations.clash(measure(p,q)),bars[0][0]<barDur/2);
  const {novelty}=bd,lp=map?meterMap.split(bd.parts,map.sizes):bd.parts;

  const parts=lp.map(/** @returns {import('../ts/wave/songParts').SongPart} */ (p,i)=>{
   const size=map?.sizes[p.a]??S,localDur=size*step;
   const first=bars[p.a],last=bars[p.b-1],fullBar=(/** @type {[number, number]} */ b)=>b[1]-b[0]>=localDur*.9;
   const loopEnd=fullBar(last)?last[1]:bars[Math.max(p.a,p.b-2)][1];const nBars=Math.max(1,fullBar(last)?p.b-p.a:p.b-p.a-1);
   return {index:i,id:i,label:letter(p.label),colorIndex:p.label%COLORS.length,color:COLORS[p.label%COLORS.length],
    startSec:i===0?0:first[0],endSec:i===lp.length-1?D:bars[p.b]?.[0]??D,loopStartSec:first[0],loopEndSec:Math.max(first[0]+localDur*.5,loopEnd),
    bars:nBars,segments:nBars*size,segmentsPerBar:size,...(size!==S?{ownMeter:true}:{}),bpm:null,
    subParts:(p.subs&&p.subs.length>1)?p.subs.map(([a,b])=>{const s0=bars[a][0],e0=bars[b-1][1];const n=Math.max(1,b-a);return {startSec:s0,endSec:bars[b]?.[0]??Math.min(D,e0),loopStartSec:s0,loopEndSec:Math.min(D,e0),bars:n,segments:n*size,segmentsPerBar:size,bpm:60*n*size/Math.max(1e-6,Math.min(D,e0)-s0)}}):null}});
  for(const p of parts)p.bpm=60*p.segments/(p.loopEndSec-p.loopStartSec);
  lp.forEach((p,i)=>{
   const to=lp.findIndex(q=>q.label===p.label);if(to===i)return;
   const v=relations.judge(bd.distance(lp[to],p),measure(lp[to],p));
   // grouped through other members of the letter: related, but this pair alone does not show it
   parts[i].relation={to,...(v??{kind:'variant',transpose:0,changed:[],confidence:'open'})}});
  /* meter per part: a part may have its own bar (4/4 verse, 7/8 bridge). Same tatum, own bar length, own "1", own counting
     level; taken only when it explains the part clearly better than the song meter */
  let /** @type {number[] | null} */ fastBeats=null,snapDowns=downs;const oddCandidates=[];
  if(!map)for(const p of parts){
   const pb=beats.filter(t=>t>=p.startSec-T*.3&&t<p.endSec-T*.3);if(pb.length<24)continue;
   const own=barLength(F,pb,T,fr);if(!own.scores||own.St===St||own.St%St===0||St%own.St===0)continue;   // 8 vs 4 is the same meter read twice
   const sOwn=own.scores[own.St]?.score??-Infinity,sSong=own.scores[St]?.score??-Infinity;if(!(sOwn>sSong+.25))continue;
   const start=pb[own.phase],bar=own.St*T,n=Math.max(1,Math.floor((p.endSec-start)/bar+.25)),segBpm=60/(T*own.level);
   // Check a possible half-time reading of a short odd bridge between returns.
   const prev=parts[p.index-1],next=parts[p.index+1];
   if(n<6&&own.St%2===1&&prev&&next&&prev.label===next.label&&sOwn>sSong+.5&&T>=1/3){
    fastBeats??=track(F,T/2);
    const local=fastBeats.filter(t=>t>=p.startSec-T*.15&&t<=p.endSec+barDur*.6);
    const alt=barLength(F,local,T/2,fr);
    if(alt.St===own.St&&alt.S===alt.St&&/** @type {number} */ (alt.scores?.[alt.St]?.score)>.5){
     oddCandidates.push({p,next,local:local.slice(alt.phase),alt});
    }
   }
   // only a meter one can count and loop: 50–240 per minute, a bar of 0.9–4.5 s, at least 6 bars in the part
   if(segBpm<50||segBpm>240||bar<.9||bar>4.5||n<6)continue;
   Object.assign(p,{loopStartSec:start,loopEndSec:Math.min(D,start+n*bar),bars:n,segments:n*own.S,segmentsPerBar:own.S,groups:own.groups,ownMeter:true});
   p.bpm=60*p.segments/(p.loopEndSec-p.loopStartSec);
  }
  for(const {p,next,local,alt} of oddCandidates){
   const patch=structure.oddReturn(/** @type {import('../ts/wave/songParts').SongPart & { bpm: number }} */ (p),/** @type {import('../ts/wave/songParts').SongPart & { bpm: number }} */ (next),local,alt.St,alt.groups,segGrid,snapDowns,barDur);
   if(patch){segGrid=patch.beats;snapDowns=patch.downs}
  }
  // after a part with its own meter the song grid is shifted: the next part starts where the last bar of that part ends
  for(let i=1;!map&&i<parts.length;i++){const a=parts[i-1],p=parts[i];if(!a.ownMeter||p.ownMeter||p.loopStartSec===a.loopEndSec)continue;
   if(Math.abs(p.loopStartSec-a.loopEndSec)<barDur*.6){const start=a.loopEndSec,n=Math.max(1,Math.floor((p.endSec-start)/barDur+.25));
    Object.assign(p,{loopStartSec:start,loopEndSec:Math.min(D,start+n*barDur),bars:n,segments:n*S});p.bpm=60*p.segments/(p.loopEndSec-p.loopStartSec)}}
  // the grid for snapping and for edited parts: counting-level beats and bar lines (seconds, 1 ms)
  const snapMap=meterMap.grid(parts,segGrid,snapDowns,S);
  const r3=(/** @type {number} */ t)=>Math.round(t*1000)/1000,grid={mixed:snapMap.mixed,segments:snapMap.beats.filter(t=>t>=0&&t<=D).map(r3),bars:snapMap.downs.filter(t=>t>=0&&t<=D).map(r3),barSec:barDur,segmentsPerBar:S};
  return {ok:true,rhythmic:true,durationSec:D,grid,segmentsPerBar:S,groups:bl.groups,tatumsPerBar:St,bpm:60/(T*bl.level),tempo:tp,barCount:parts.reduce((sum,p)=>sum+p.bars,0),beats:beats.length,parts,novelty,keyChroma:keyTimeline(x,sr),...(debug?{debug:{...relationDebug(vs,onsets,bd.edges),bars,dm:Array.from(dm),threshold:bd.threshold,edges:bd.edges,contrast:bd.contrast}}:{})};
 }
 /* after the worker: put every loop edge on the real attack of the full-rate audio (sample exact, zero crossing) */
/**
 * @param {import('../ts/wave/songParts').SongAnalysis} result
 * @param {Xen.SourceAsset} asset
 * @returns {import('../ts/wave/songParts').SongAnalysis}
 */
 function snap(result,asset){
  if(!result?.ok||!result.rhythmic)return result;const x=asset.monoSamples,sr=asset.sampleRate;
  const at=t=>{const a=I.attackBefore(x,sr,t,.03);return a!=null&&Math.abs(a-t)<.035?a:I.zeroCross(x,sr,t,.0007)};
  const total=asset.originalDuration??x.length/sr,fix=p=>{const s=at(p.loopStartSec),e=Math.min(total,at(p.loopEndSec));return {...p,loopStartSec:s,loopEndSec:e,bpm:60*p.segments/(e-s)}};
  const parts=result.parts.map(p=>({...fix(p),subParts:p.subParts?p.subParts.map(fix):null}));
  if(result.grid?.mixed){
   // Share the full-rate attack correction with both snap axes.
   const anchors=new Map();
   result.parts.forEach((p,i)=>{
    anchors.set(Math.round(p.loopStartSec*1000),parts[i].loopStartSec);
    anchors.set(Math.round(p.loopEndSec*1000),parts[i].loopEndSec);
   });
   const shift=(/** @type {number} */ t)=>anchors.get(Math.round(t*1000))??t;
   return {...result,parts,grid:{...result.grid,bars:result.grid.bars.map(shift),segments:result.grid.segments.map(shift)}};
  }
  return {...result,parts};
 }
 return Object.freeze({analyze,decimate,snap,COLORS,letter,keyTimeline,keyOfChroma,keyOfRange,keyDistance});
}
const __xenSongParts=__xenSongPartsFactory(__xenMeterAnalysis,__XenTs_songStructure.createSongStructure(),__XenTs_songStructure.createMeterMap(),__XenTs_songStructure.createTonalMap(),__XenTs_songStructure.createPartRelations());
/* worker run (keeps the UI responsive on long songs); falls back to the main thread when Blob workers are unavailable */
const __xenSliceYield=(()=>{let /** @type {MessageChannel | null} */ ch=null;const waits=[];return()=>new Promise(resolve=>{if(typeof MessageChannel==='undefined'){setTimeout(resolve,0);return}if(!ch){ch=new MessageChannel();ch.port1.onmessage=()=>{const w=waits.shift();if(w)w()}}waits.push(resolve);ch.port2.postMessage(0)})})();
/* STAB-02: decimate() in slices of about 8 ms with a yield between them: identical output */
async function __xenDecimateSliced(/** @type {Float32Array} */ samples,/** @type {number} */ sr,/** @type {AbortSignal | undefined} */ signal,target=11025){
 const f=Math.max(1,Math.floor(sr/target)),n=f===1?samples.length:Math.floor(samples.length/f),x=new Float32Array(n),clock=()=>typeof performance!=='undefined'?performance.now():Date.now();let t=clock();
 for(let i=0,o=0;i<n;){const e=Math.min(n,i+(1<<16));
  if(f===1){x.set(samples.subarray(i,e),i);i=e}else for(;i<e;i++,o+=f){let s=0;for(let j=0;j<f;j++)s+=samples[o+j];x[i]=s/f}
  if(clock()-t>8){await __xenSliceYield();if(signal?.aborted)throw new DOMException('Cancelled','AbortError');t=clock()}}
 return {samples:x,sampleRate:f===1?sr:sr/f};
}
/**
 * @param {Xen.SourceAsset} asset
 * @param {import('../ts/runtime/job').JobControl & { range?: { startSec: number; endSec: number } | null } & Pick<import('../ts/wave/songParts').SongRequest, 'mainMinSec' | 'sections'>} [options]
 * @returns {Promise<import('../ts/wave/songParts').SongAnswer>}
 */
function __xenAnalyzeSongParts(asset,{signal,range=null,mainMinSec=null,sections=null}={}){
 /* range: analyse only [start, end) of the audio (Subdivide by analysis); times come back in song time */
 const sr=asset.sampleRate,off=range?Math.max(0,range.startSec):0,full=asset.monoSamples;
 const src=range?full.subarray(Math.floor(off*sr),Math.min(full.length,Math.ceil(range.endSec*sr))):full;
 /* STAB-02: the decimated copy is made in slices (same samples as decimate()); the page is not blocked for the whole file */
 const prep=__xenDecimateSliced(src,sr,signal);
 const code="'use strict';const meter=("+__xenMeterAnalysisFactory.toString()+")();const parts=("+__xenSongPartsFactory.toString()+")(meter,("+__XenTs_songStructure.createSongStructure.toString()+")(),("+__XenTs_songStructure.createMeterMap.toString()+")(),("+__XenTs_songStructure.createTonalMap.toString()+")(),("+__XenTs_songStructure.createPartRelations.toString()+")());"+
  "self.onmessage=e=>{try{self.postMessage({result:parts.analyze(e.data)})}catch(err){self.postMessage({error:String(err&&err.message||err)})}};";
 const run=prep.then(dec=>{const d={...dec,mainMinSec,sections};return typeof Worker!=='undefined'&&typeof __xenRunBlobWorker==='function'
  ?__xenRunBlobWorker({code,payload:d,transfer:[d.samples.buffer],signal,timeoutMs:600000,name:'xensonar-song-parts',errorMessage:'Song analysis failed.'}).catch(error=>{if(error?.name==='AbortError')throw error;console.warn('[xensonar][song-parts] worker failed, main thread',error);return __xenSongParts.analyze({...__xenSongParts.decimate(src,sr),mainMinSec,sections})})
  :__xenSongParts.analyze(d)});
 const shift=r=>{if(!off||!r?.ok)return r;if(r.sections&&!r.parts)return {...r,offsetSec:off,sections:r.sections.map(t=>t+off)};const o=t=>t+off,sh=p=>({...p,startSec:o(p.startSec),endSec:o(p.endSec),loopStartSec:o(p.loopStartSec),loopEndSec:o(p.loopEndSec)});
  return {...r,offsetSec:off,parts:r.parts.map(p=>({...sh(p),subParts:p.subParts?p.subParts.map(sh):null})),grid:r.grid?{...r.grid,segments:r.grid.segments.map(o),bars:r.grid.bars.map(o)}:null}};
 return run.then(result=>{const r=shift(result);return r?.parts?__xenSongParts.snap(r,asset):r});
}
