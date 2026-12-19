/* XS-STRETCH-01 · XenSonar Hybrid Time-Stretch / Pitch-Shift (docs/PLAN_STRETCH-MORPH-ROADMAP_2026-12-05.md, Abschnitt 2).
   Pure functions without DOM: runs the same in a Web Worker (source via toString) and in Node tests.

   1. Band split, exactly complementary and linear-phase: band i = FIR-lowpass(rest) at crossover i, rest −= band i; the last band is
      what is left. The bands add up to the input sample for sample.
   2. Every band gets the phase vocoder with the window that suits it (multi-resolution): 8192 below 300 Hz, 4096 up to 1.5 kHz (a bass
      note's harmonics, ~55 Hz apart, stay separate partials), 2048 up to 6 kHz, 512 above (crisp attacks, air). Hop N/4 (N/8 measured: no audible or measurable gain at twice the cost).
   3. ONE time map for all bands (input time → output time), so the bands stay aligned: around every detected attack a zone runs at
      rate 1 (the attack is not stretched at all), the rest takes up the stretch.
   4. Phase: synthesis frames sit at a fixed hop Hs; each one analyses the input at T⁻¹(t) and at T⁻¹(t) − Hs. The phase the input
      advances over exactly Hs is the advance the output needs — no unwrapping, no frequency estimate. Identity phase locking
      (Laroche–Dolson): every bin of a peak's region keeps its vertical phase relation to the peak (φ_out = φ_in + offset of the peak).
      Where an attack's rate-1 zone begins, the bins the attack brings (spectrum after vs. before it) are reset to the input phase: the
      attack comes out as a time-shifted copy of the input, its vertical phase coherence intact; tones running through keep their phase.
      Transient segmentation: a long window that reaches across an attack from OUTSIDE its zone sees only its own side of it (a 4 ms
      crossfade at the border) — nothing of the attack is smeared back before it (pre-echo below −75 dB) or repeated after it.
   5. Stereo: one phase evolution for the reference (L + R, or the louder channel where L + R cancels), each channel keeps its own
      phase difference to it → the stereo image and mono compatibility survive.
   6. Pitch: stretch by time·pitch, then a Kaiser-windowed sinc resampler (anti-aliased) by the pitch ratio.
   At time = pitch = 1 the result is the input (< −100 dB). */
(function(root){'use strict';
function makeXenStretch(){
 const TAU=Math.PI*2;
 /* ---------- FFT: radix-2, in place, tables cached per size ---------- */
 const fftCache=new Map();
 function fftPlan(n){
  let p=fftCache.get(n);if(p)return p;
  const bits=Math.round(Math.log2(n)),rev=new Uint32Array(n),cos=new Float64Array(n/2),sin=new Float64Array(n/2);
  for(let i=0;i<n;i++){let r=0;for(let b=0;b<bits;b++)r|=((i>>b)&1)<<(bits-1-b);rev[i]=r}
  for(let i=0;i<n/2;i++){cos[i]=Math.cos(TAU*i/n);sin[i]=-Math.sin(TAU*i/n)}
  p={n,rev,cos,sin};fftCache.set(n,p);return p;
 }
 /** forward (sign −) complex FFT in place; inverse = conj trick by the caller */
 function fft(re,im,n){
  if(typeof globalThis!=='undefined'&&globalThis.__XenFFT&&typeof globalThis.__XenFFT.fft==='function'&&re.length===n&&im.length===n){
   globalThis.__XenFFT.fft(re,im,false);
   return;
  }
  const {rev,cos,sin}=fftPlan(n);
  for(let i=0;i<n;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let size=2;size<=n;size<<=1){
   const half=size>>1,step=n/size;
   for(let s=0;s<n;s+=size){
    for(let j=0,k=0;j<half;j++,k+=step){
     const a=s+j,b=a+half,wr=cos[k],wi=sin[k],xr=re[b]*wr-im[b]*wi,xi=re[b]*wi+im[b]*wr;
     re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi;
    }
   }
  }
 }
 const pow2=x=>{let n=1;while(n<x)n<<=1;return n};
 const clamp=(x,a,b)=>x<a?a:x>b?b:x;
 const wrap=x=>x-TAU*Math.round(x/TAU);
 function besselI0(x){let s=1,t=1;for(let k=1;k<40;k++){t*=(x/(2*k))*(x/(2*k));s+=t;if(t<1e-14*s)break}return s}
 function kaiser(n,beta){const w=new Float64Array(n),d=besselI0(beta);for(let i=0;i<n;i++){const r=2*i/(n-1)-1;w[i]=besselI0(beta*Math.sqrt(Math.max(0,1-r*r)))/d}return w}

 /* ---------- linear-phase FIR lowpass by FFT overlap-add, delay compensated (zero phase) ---------- */
 function lowpassKernel(fc,sr,transHz){
  const A=90,beta=.1102*(A-8.7),dw=TAU*transHz/sr;let taps=Math.ceil((A-8)/(2.285*dw))|1;taps=Math.max(31,taps);
  const w=kaiser(taps,beta),h=new Float64Array(taps),c=(taps-1)/2,f=fc/sr;let sum=0;
  for(let i=0;i<taps;i++){const x=i-c,s=x===0?2*f:Math.sin(TAU*f*x)/(Math.PI*x);h[i]=s*w[i];sum+=h[i]}
  for(let i=0;i<taps;i++)h[i]/=sum;/* unity at DC: low + (x − low) stays exact anyway, this only keeps the band levels honest */
  return h;
 }
 function convolveZeroPhase(x,h){
  const L=x.length,taps=h.length,c=(taps-1)/2,B=Math.max(4096,pow2(taps)),n=pow2(B+taps-1);
  const Hr=new Float64Array(n),Hi=new Float64Array(n);for(let i=0;i<taps;i++)Hr[i]=h[i];fft(Hr,Hi,n);
  const out=new Float64Array(L+taps),re=new Float64Array(n),im=new Float64Array(n);
  for(let s=0;s<L;s+=B){
   re.fill(0);im.fill(0);const e=Math.min(L,s+B);for(let i=s;i<e;i++)re[i-s]=x[i];
   fft(re,im,n);
   for(let k=0;k<n;k++){const r=re[k]*Hr[k]-im[k]*Hi[k],i=re[k]*Hi[k]+im[k]*Hr[k];re[k]=r;im[k]=-i}/* conj for the inverse */
   fft(re,im,n);
   const lim=Math.min(n,e-s+taps-1);for(let i=0;i<lim;i++)if(s+i<out.length)out[s+i]+=re[i]/n;
  }
  const y=new Float32Array(L);for(let i=0;i<L;i++)y[i]=out[i+c];return y;
 }

 /* ---------- attacks: log-magnitude spectral flux (mono), adaptive threshold, peak picking ---------- */
 function detectOnsets(chs,sr,{sensitivity=1}={}){
  const L=chs[0].length,N=pow2(Math.round(1024*sr/48000)),H=N/4,K=N/2+1,M=Math.max(1,Math.floor(L/H)+1);
  const w=new Float64Array(N);for(let i=0;i<N;i++)w[i]=.5-.5*Math.cos(TAU*i/N);
  const re=new Float64Array(N),im=new Float64Array(N),prev=new Float64Array(K),cur=new Float64Array(K),of=new Float64Array(M),eng=new Float64Array(M),ew=new Float64Array(M);
  const wk=new Float64Array(K);for(let k=0;k<K;k++)wk[k]=Math.sqrt(k/(K-1));/* attacks live in the highs */
  for(let m=0;m<M;m++){
   const s0=m*H-N/2;re.fill(0);im.fill(0);
   for(let i=0;i<N;i++){const t=s0+i;if(t<0||t>=L)continue;let v=0;for(const c of chs)v+=c[t];re[i]=v/chs.length*w[i]}
   fft(re,im,N);let f=0,e=0;
   let eh=0;for(let k=1;k<K;k++){const mg=Math.hypot(re[k],im[k]);e+=mg*mg;eh+=mg*mg*wk[k];cur[k]=Math.log1p(1000*mg/N);const d=cur[k]-prev[k];if(d>0)f+=d*wk[k]}
   of[m]=f;eng[m]=e;ew[m]=eh;prev.set(cur);
  }
  const sorted=Float64Array.from(of).sort(),ref=sorted[Math.floor(sorted.length*.98)]||1;let emax=1e-20;for(let m=0;m<M;m++)if(eng[m]>emax)emax=eng[m];
  const W=Math.max(2,Math.round(.15*sr/H)),gap=Math.round(.045*sr/H),out=[];let last=-1e9;
  for(let m=1;m<M-1;m++){
   const v=of[m];if(!(v>0))continue;
   let isMax=true;for(let d=-3;d<=3;d++){const j=m+d;if(d&&j>=0&&j<M&&of[j]>v){isMax=false;break}}if(!isMax)continue;
   const win=[];for(let j=Math.max(0,m-W);j<=Math.min(M-1,m+W);j++)win.push(of[j]);win.sort((a,b)=>a-b);
   const med=win[win.length>>1];
   if(v<med*1.5/sensitivity+.12*ref/sensitivity)continue;
   if(eng[m]<emax*1e-6)continue;/* not in near-silence */
   /* an attack brings energy: the (high-weighted) energy just after must clearly exceed the energy before it. Without this gate the
      flux of steady material that only beats (two tones a fifth apart, a chorus) fluctuates enough to pass the median threshold */
   {let after=0,before=0,nb=0;for(let d=0;d<=2;d++)if(m+d<M)after=Math.max(after,ew[m+d]);for(let d=3;d<=6;d++)if(m-d>=0){before+=ew[m-d];nb++}
    if(nb&&after<2*(before/nb)/sensitivity)continue}
   if(m-last<gap){if(out.length&&v>out[out.length-1].strength){out[out.length-1]={t:m*H,strength:v/ref};last=m}continue}
   out.push({t:m*H,strength:v/ref});last=m;
  }
  /* sample-accurate position: the frame grid (hop H) only says "within this window". The attack is where the short-time energy of the
     differentiated signal (a high-pass: a bass running through barely counts) rises most steeply against what came before — first on
     32-sample blocks within ±N/2, then on 4-sample steps within ±32 */
  const mono=t=>{let v=0;for(const c of chs)v+=t>=0&&t<L?c[t]:0;return v},dd=t=>mono(t)-mono(t-1);
  const blockE=(t,n)=>{let e=0;for(let i=t;i<t+n;i++){const v=dd(i);e+=v*v}return e};
  const steepest=(lo,hi,step,len,back)=>{let best=lo,bv=-1;for(let t=lo;t<=hi;t+=step){const a=blockE(t,len),b=blockE(t-back,back)/back*len;const r=a/(b+1e-12*len+1e-3*a);if(r>bv){bv=r;best=t}}return best};
  for(const o of out){const t0=o.t;let t=steepest(Math.max(1,t0-N/2),Math.min(L-32,t0+N/2),32,32,256);t=steepest(Math.max(1,t-32),Math.min(L-16,t+32),4,16,128);
   /* the first sample of that step whose change reaches a quarter of the step's largest change */
   let mx=0;for(let i=t;i<t+16;i++)mx=Math.max(mx,Math.abs(dd(i)));let f=t;for(let i=t-4;i<t+16;i++)if(Math.abs(dd(i))>=.25*mx){f=i;break}
   o.t=Math.max(0,Math.min(L-1,f))}
  return out;
 }

 /* ---------- the time map: knots (input → output), rate 1 in the attack zones ---------- */
 const ZONE={pre:.022,post:.035,fade:.004};
 function buildMap(L,factor,onsets,sr,{pre=ZONE.pre,post=ZONE.post,anchors=null}={}){
  /* anchors: input positions that must land exactly at position × factor (the borders of an edited selection inside its context
     margins): the map is built per piece between anchors, the attack zones clipped to their piece */
  const cuts=(anchors||[]).filter(v=>v>0&&v<L).sort((a,b)=>a-b);
  if(cuts.length){const edges=[0,...cuts,L],knots=[],zones=[];
   for(let i=0;i+1<edges.length;i++){const a=edges[i],b=edges[i+1];if(b<=a)continue;
    const m=buildMap(b-a,factor,onsets.filter(o=>o.t>=a&&o.t<b).map(o=>({...o,t:o.t-a})),sr,{pre,post});
    for(const [x,y] of m.knots){const k=[x+a,y+a*factor];if(!knots.length||k[0]>knots[knots.length-1][0])knots.push(k)}
    for(const [za,zb] of m.zones)zones.push([za+a,zb+a])}
   return {knots,zones}}
  const out=L*factor;
  if(Math.abs(factor-1)<1e-9||!onsets.length)return {knots:[[0,0],[L,out]],zones:[]};
  let zones=[];for(const o of onsets){const a=Math.max(0,o.t-pre*sr),b=Math.min(L,o.t+post*sr);if(b<=a)continue;
   if(zones.length&&a<=zones[zones.length-1][1])zones[zones.length-1][1]=Math.max(zones[zones.length-1][1],b);else zones.push([a,b])}
  let Z=zones.reduce((s,z)=>s+z[1]-z[0],0);
  /* the zones must leave room for the stretch: at most 60 % of the material, and when compressing, the rest must not go below half the factor */
  let f=1;if(Z>.6*L)f=.6*L/Z;
  if(factor<1){const need=.5*factor*L/(Z*(1-.5*factor));if(need<f)f=need}
  if(f<1){zones=zones.map(([a,b])=>{const c=Math.min(b,a+(b-a)*f);return [a,c]});Z*=f}
  const rate=(out-Z)/Math.max(1e-9,L-Z),knots=[[0,0]];let ti=0,to=0;
  for(const [a,b] of zones){to+=(a-ti)*rate;ti=a;knots.push([ti,to]);to+=b-a;ti=b;knots.push([ti,to])}
  to+=(L-ti)*rate;knots.push([L,to]);
  return {knots,zones,rate};
 }
 /** output time → input time (linear beyond the ends, slope 1) */
 function inverseMap(knots){
  return y=>{const n=knots.length;if(y<=knots[0][1])return knots[0][0]+(y-knots[0][1]);if(y>=knots[n-1][1])return knots[n-1][0]+(y-knots[n-1][1]);
   let lo=0,hi=n-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(knots[mid][1]<=y)lo=mid;else hi=mid}
   const [x0,y0]=knots[lo],[x1,y1]=knots[hi];return y1>y0?x0+(y-y0)*(x1-x0)/(y1-y0):x0};
 }

 /* ---------- phase vocoder of one band (all channels together) ---------- */
 const hashRad=(j,k)=>{let h=(Math.imul(j+1,374761393)+Math.imul(k+1,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296*TAU-Math.PI};
 function stretchBand(xs,N,Hs,Tinv,outLen,onsets,segment=true,zone={pre:0,post:0},stn=true){
  const C=xs.length,L=xs[0].length,K=N/2+1;
  const w=new Float64Array(N);for(let i=0;i<N;i++)w[i]=.5-.5*Math.cos(TAU*i/N);
  const acc=xs.map(()=>new Float32Array(outLen)),wsum=new Float32Array(outLen);
  const re=new Float64Array(N),im=new Float64Array(N);
  /* a frame: the complex spectrum of every channel, the reference spectrum (L + R, or the louder channel where L + R cancels) and its
     power. All phase work below is done as complex rotations: the output of a bin is its input × e^{i·offset of its peak's region} —
     one cos / sin per PEAK, one atan2 per bin (the phase difference of the reference between a − Hs and the previous frame) */
  const mk=()=>({cr:xs.map(()=>new Float64Array(K)),ci:xs.map(()=>new Float64Array(K)),fr:new Float64Array(K),fi:new Float64Array(K),fp:new Float64Array(K),at:NaN});
  let A=mk(),B=mk(),Pv=mk();const Rp=mk(),Rq=mk();

  /* transient segmentation: a frame whose window reaches across an attack sees only its own side of it (the attack is a hard segment
     border) — nothing of an attack can be smeared back before it (no pre-echo), whatever the window length of the band */
  /* the border is a short raised-cosine crossfade (FADE samples centred on the attack), not a hard cut: a sustained tone running
     through the attack (a bass under a kick) passes from one side's frames to the other's without a click. Only frames OUTSIDE the
     attack's rate-1 zone are cut — inside it every frame is a time-shifted copy anyway (no smearing to prevent). */
  /* LEAD: the band split is linear phase, so a band carries the attack's crossover pre-ringing up to LEAD samples ahead of it (it
     cancels against the neighbour band only where both run identically, i.e. inside the rate-1 zone): the right-side cut sits LEAD
     before the attack, so a frame outside the zone sees none of it (else the long bass windows smear it into an audible pre-echo) */
  const LEAD=Math.max(0,Math.min(Math.round(zone.lead||0),Math.round((zone.pre||0)-(zone.fade||0)/2)));
  let cutLo=-1e9,cutHi=1e9;const FADE=Math.max(16,Math.min(N/8,Math.round(zone.fade||192)));
  const segW=i=>{let v=1;if(i<cutLo+FADE/2){const u=(i-(cutLo-FADE/2))/FADE;v=u<=0?0:.5-.5*Math.cos(Math.PI*u)}if(i>cutHi-FADE/2){const u=((cutHi+FADE/2)-i)/FADE;v*=u<=0?0:.5-.5*Math.cos(Math.PI*u)}return v};
  const cutNow=()=>cutLo>-1e8||cutHi<1e8;
  const analyse=(S,pos)=>{
   re.fill(0);im.fill(0);const s0=pos-N/2,x0=xs[0],x1=C>1?xs[1]:null;
   const i0=Math.max(0,-s0),i1=Math.min(N,L-s0),seg=cutNow();
   for(let i=i0;i<i1;i++){const t=s0+i,ww=seg?w[i]*segW(i):w[i];re[i]=x0[t]*ww;if(x1)im[i]=x1[t]*ww}
   fft(re,im,N);
   const lR=S.cr[0],lI=S.ci[0],rR=C>1?S.cr[1]:null,rI=C>1?S.ci[1]:null,fr=S.fr,fi=S.fi,fp=S.fp;
   for(let k=0;k<K;k++){
    const j=(N-k)&(N-1),zr=re[k],zi=im[k],vr=re[j],vi=im[j];
    const lr=(zr+vr)/2,li=(zi-vi)/2;lR[k]=lr;lI[k]=li;
    if(rR){const rr=(zi+vi)/2,ri=-(zr-vr)/2;rR[k]=rr;rI[k]=ri;
     const sr_=lr+rr,si=li+ri,sp=sr_*sr_+si*si,pl=lr*lr+li*li,pr=rr*rr+ri*ri;
     if(sp>=.125*(pl+pr)){fr[k]=sr_;fi[k]=si;fp[k]=sp}else if(pl>=pr){fr[k]=lr;fi[k]=li;fp[k]=pl}else{fr[k]=rr;fi[k]=ri;fp[k]=pr}}
    else{fr[k]=lr;fi[k]=li;fp[k]=lr*lr+li*li}
   }
   S.at=pos;
  };
  /* Dc[k]: the offset (output phase − input phase) bin k carried in the previous frame = the offset of its peak's region */
  const Dc=new Float64Array(K),D=new Float64Array(K),rise=new Uint8Array(K),peakOf=new Int32Array(K),peaks=new Int32Array(K);
  /* XS-STRETCH-02 (STN): prefix sum for O(K) per-bin tonality vs broadband-noise separation in mid/high bands (N <= 2048).
     Tonal peaks keep full Laroche-Dolson Identity Phase Locking; aperiodic/noise/reverb bins get smooth IPD-preserving stochastic
     phase decorrelation proportional to stretch deviance, eliminating metallic vocoder phasiness while keeping rate-1 bit-exact. */
  const useStn=!!stn&&N<=2048,pref=useStn?new Float64Array(K+1):null;
  let first=true,onIdx=0;const onT=onsets.map(o=>o.t);
  const firstC=-N/2,frames=Math.ceil((outLen+N)/Hs)+1;
  for(let j=0;j<frames;j++){
   const c=firstC+j*Hs,a=Math.round(Tinv(c));
   cutLo=-1e9;cutHi=1e9;
   if(segment&&onT.length){/* the attacks within this window: the nearest one ahead cuts the right side, the nearest one behind the left */
    let lo=0,hi=onT.length;while(lo<hi){const mid=(lo+hi)>>1;if(onT[mid]<=a)lo=mid+1;else hi=mid}
    if(lo<onT.length&&onT[lo]-LEAD-a<N/2+FADE/2&&onT[lo]-a>zone.pre)cutHi=onT[lo]-LEAD-(a-N/2);
    if(lo>0&&a-onT[lo-1]<N/2+FADE/2&&a-onT[lo-1]>zone.post)cutLo=onT[lo-1]-(a-N/2);
   }
   /* the pair (a − Hs, a). Where the map ran at rate 1 the previous frame IS the frame at a − Hs: its own analysis is the reference
      (so a rate-1 stretch — every attack zone — reproduces the input exactly, even across a change of the segment cut). Elsewhere the
      frame at a − Hs is analysed with the same window (the same segment cut, at the same input times) as the frame at a. */
   const rate1=!first&&Pv.at===a-Hs;
   const stretchDev=(!first&&!rate1)?clamp(Math.abs((a-Pv.at)/Hs-1)*1.5,0,1):0;
   if(!rate1&&!first){const lo0=cutLo,hi0=cutHi;cutLo=lo0>-1e8?lo0+Hs:lo0;cutHi=hi0<1e8?hi0+Hs:hi0;analyse(B,a-Hs);cutLo=lo0;cutHi=hi0}
   const cut=cutNow();
   analyse(A,a);
   /* offset of the output phase against the input at a − Hs: the carried offset + (input phase of the previous frame − input phase at
      a − Hs); the input advance over exactly Hs is the output advance — no unwrapping, no frequency estimate */
   if(first)D.fill(0);
   else if(rate1)D.set(Dc);
   else{const pr=Pv.fr,pi=Pv.fi,br=B.fr,bi=B.fi;for(let k=0;k<K;k++){const xr=pr[k]*br[k]+pi[k]*bi[k],xi=pi[k]*br[k]-pr[k]*bi[k];D[k]=Dc[k]+Math.atan2(xi,xr)}}
   first=false;
   /* the reset comes where the attack's rate-1 zone BEGINS: from there on every frame (its window may already reach the attack) is a
      time-shifted copy of the input; which bins start over is decided by the attack itself — the spectrum just after it against the
      spectrum just before it (a tone running through keeps its phase, the kick / snare / pluck starts clean) */
   let reset=null;while(onIdx<onT.length&&onT[onIdx]-zone.pre<=a){reset=onT[onIdx];onIdx++}
   if(reset!=null){const lo0=cutLo,hi0=cutHi;cutLo=-1e9;cutHi=1e9;analyse(Rp,Math.round(reset+N/4));analyse(Rq,Math.round(reset-N/2-Hs));cutLo=lo0;cutHi=hi0}
   /* peaks of the reference power (local maxima) and their regions (down to the valley in between); ±1 bin, so partials only
      2–3 bins apart still count as separate partials */
   const M=A.fp;let np=0,top=0;for(let k=0;k<K;k++)if(M[k]>top)top=M[k];
   const floor=top*1e-12;
   for(let k=1;k<K-1;k++){const v=M[k];if(v>floor&&v>M[k-1]&&v>=M[k+1])peaks[np++]=k}
   if(!np){for(let k=0;k<K;k++)peakOf[k]=k}
   else{/* region of peak i: from the valley before it to the valley after it */
    let k=0;for(let i=0;i<np;i++){let end=K-1;if(i+1<np){const p=peaks[i],q=peaks[i+1];end=p;for(let t=p;t<=q;t++)if(M[t]<M[end])end=t}for(;k<=end;k++)peakOf[k]=peaks[i]}}
   /* the regions the attack brings start from the input phase */
   if(reset!=null)for(let k=0;k<K;k++)rise[k]=Rp.fp[k]>4*Rq.fp[k]+1e-24?1:0;
   const doStn=useStn&&stretchDev>1e-3&&reset===null&&top>1e-24;
   if(doStn){pref[0]=0;for(let k=0;k<K;k++)pref[k+1]=pref[k]+M[k]}
   /* synthesis: every channel's bin rotated by its region's offset (its own phase difference to the reference is kept as it is) */
   let lastP=-1,cs=1,sn=0,baseD=0;
   const lR=A.cr[0],lI=A.ci[0],rR=C>1?A.cr[1]:null,rI=C>1?A.ci[1]:null;
   for(let k=0;k<K;k++){
    const p=peakOf[k];
    if(p!==lastP){lastP=p;baseD=reset!=null&&rise[p]?0:wrap(D[p]);cs=Math.cos(baseD);sn=Math.sin(baseD);Dc[p]=baseD}
    Dc[k]=Dc[p];
    let cRot=cs,sRot=sn;
    if(doStn&&k>1&&k<K-2){
     const kLo=k>6?k-6:1,kHi=k<K-7?k+6:K-2,cnt=kHi-kLo+1;
     const meanP=(pref[kHi+1]-pref[kLo])/cnt;
     let maxP=0;for(let u=kLo;u<=kHi;u++)if(M[u]>maxP)maxP=M[u];
     /* Broadband noise over 13 bins has crest max/mean ≈ 2.5..4.0; any tonal Hann lobe has crest > 5.5 */
     const tonal=clamp((maxP/(meanP+1e-30)-3.6)/2.0,0,1);
     const nMix=(1-tonal)*stretchDev;
     if(nMix>.02){const d=baseD+nMix*hashRad(j,k);cRot=Math.cos(d);sRot=Math.sin(d)}
    }
    /* DC and Nyquist of a real signal are real: a rotated one keeps only its real part (else, packed as L + i·R, its imaginary part
       would leak from one channel into the other) */
    const edge=k===0||k===N/2,lr=lR[k],li=lI[k],yl_r=lr*cRot-li*sRot,yl_i=edge?0:lr*sRot+li*cRot;
    let yr_r=0,yr_i=0;if(rR){const rr=rR[k],ri=rI[k];yr_r=rr*cRot-ri*sRot;yr_i=edge?0:rr*sRot+ri*cRot}
    /* Z = YL + i·YR packed; inverse via conj(fft(conj Z)) */
    re[k]=yl_r-yr_i;im[k]=-(yl_i+yr_r);
    if(k>0&&k<N/2){re[N-k]=yl_r+yr_i;im[N-k]=-(yr_r-yl_i)}
   }
   fft(re,im,N);
   const s0=c-N/2,i0=Math.max(0,-s0),i1=Math.min(N,outLen-s0),a0=acc[0],a1=C>1?acc[1]:null,invN=1/N;
   if(cut)for(let i=i0;i<i1;i++){const t=s0+i,ww=w[i]*segW(i);a0[t]+=re[i]*invN*ww;if(a1)a1[t]+=-im[i]*invN*ww;wsum[t]+=ww*ww}
   else for(let i=i0;i<i1;i++){const t=s0+i,ww=w[i];a0[t]+=re[i]*invN*ww;if(a1)a1[t]+=-im[i]*invN*ww;wsum[t]+=ww*ww}
   const t=Pv;Pv=A;A=t;/* the frame at a becomes the previous one */
  }
  for(const a of acc)for(let t=0;t<outLen;t++)a[t]=wsum[t]>1e-9?a[t]/wsum[t]:0;
  return acc;
 }

 /* ---------- XS-STRETCH-02: Formant Preservation (stereo-linked log-envelope transfer) ---------- */
 function preserveFormants(shifted,orig,sr,time){
  const C=shifted.length,outLen=shifted[0].length,inLen=orig[0].length;
  const N=pow2(Math.round(2048*sr/48000)),H=N>>2,K=(N>>1)+1,R=256,minHz=60,maxHz=Math.min(16000,sr*.46);
  const span=Math.log(maxHz/minHz),binHz=sr/N,envW=Math.max(2,Math.round((R-1)*(Math.LN2/5)/span));
  const w=new Float64Array(N);for(let i=0;i<N;i++)w[i]=.5-.5*Math.cos(TAU*i/N);
  const row0=new Int32Array(K),row1=new Int32Array(K),rowF=new Float64Array(K),rowIdx=new Int32Array(K);
  const rk0=new Int32Array(R),rkf=new Float64Array(R),bandW=new Float64Array(K);
  for(let k=0;k<K;k++){
   const hz=k*binHz,u=hz>=minHz?Math.log(hz/minHz)/span:-1,rp=clamp(u,0,1)*(R-1),r0=rp|0;
   rowIdx[k]=Math.round(rp);row0[k]=r0;row1[k]=r0<R-1?r0+1:r0;rowF[k]=rp-r0;
   /* smooth taper at sub-bass (< 80 Hz) and upper air (> 14 kHz) */
   const lo=clamp((hz-60)/35,0,1),hi=clamp((maxHz-hz)/(maxHz*.12),0,1);
   bandW[k]=lo*hi;
  }
  for(let r=0;r<R;r++){const kf=minHz*Math.exp(r/(R-1)*span)/binHz,k0=Math.floor(kf);rk0[r]=k0;rkf[r]=kf-k0}
  const raw=new Float64Array(R),tmp=new Float64Array(R),cs=new Float64Array(R+1),dq=new Int32Array(R);
  const envOf=(mag,out)=>{
   raw.fill(-1e9);
   for(let k=1;k<K-1;k++){if(k*binHz<minHz||k*binHz>maxHz)continue;const r=rowIdx[k],v=mag[k];if(v>raw[r])raw[r]=v}
   for(let r=0;r<R;r++){const k0=rk0[r];if(k0>=1&&k0<K-1){const v=mag[k0]*(1-rkf[r])+mag[k0+1]*rkf[r];if(v>raw[r])raw[r]=v}raw[r]=Math.log(raw[r]>1e-9?raw[r]:1e-9)}
   let hd=0,tl=0;
   for(let j=0;j<=envW&&j<R;j++){const v=raw[j];while(tl>hd&&raw[dq[tl-1]]<=v)tl--;dq[tl++]=j}
   for(let r=0;r<R;r++){const add=r+envW;if(add>envW&&add<R){const v=raw[add];while(tl>hd&&raw[dq[tl-1]]<=v)tl--;dq[tl++]=add}if(dq[hd]<r-envW)hd++;tmp[r]=raw[dq[hd]]}
   cs[0]=0;for(let r=0;r<R;r++)cs[r+1]=cs[r]+tmp[r];
   for(let r=0;r<R;r++){const lo=r>envW?r-envW:0,hi=r+envW<R-1?r+envW:R-1;out[r]=(cs[hi+1]-cs[lo])/(hi-lo+1)}
  };
  const re=new Float64Array(N),im=new Float64Array(N),magS=new Float64Array(K),magO=new Float64Array(K);
  const envS=new Float64Array(R),envO=new Float64Array(R),lR=new Float64Array(K),lI=new Float64Array(K),rR=new Float64Array(K),rI=new Float64Array(K);
  const acc=shifted.map(()=>new Float32Array(outLen)),wsum=new Float32Array(outLen);
  const frames=Math.ceil((outLen+N)/H)+1,firstC=-N/2,invN=1/N;
  for(let f=0;f<frames;f++){
   const c=firstC+f*H,s0=c-N/2;
   /* 1. Analyze original at aligned time c / time */
   const co=Math.round(c/Math.max(1e-6,time)),so=co-N/2;
   re.fill(0);im.fill(0);
   const o0=Math.max(0,-so),o1=Math.min(N,inLen-so);
   for(let i=o0;i<o1;i++){const t=so+i;re[i]=orig[0][t]*w[i];if(C>1)im[i]=orig[1][t]*w[i]}
   fft(re,im,N);
   let eO=0;
   for(let k=0;k<K;k++){const j=(N-k)&(N-1),zr=re[k],zi=im[k],vr=re[j],vi=im[j];const lr=(zr+vr)*.5,li=(zi-vi)*.5;let p=lr*lr+li*li;if(C>1){const rr=(zi+vi)*.5,ri=-(zr-vr)*.5;p=.5*(p+rr*rr+ri*ri)}magO[k]=Math.sqrt(p);eO+=p}
   /* 2. Analyze shifted */
   re.fill(0);im.fill(0);
   const i0=Math.max(0,-s0),i1=Math.min(N,outLen-s0);
   for(let i=i0;i<i1;i++){const t=s0+i;re[i]=shifted[0][t]*w[i];if(C>1)im[i]=shifted[1][t]*w[i]}
   fft(re,im,N);
   let eS=0;
   for(let k=0;k<K;k++){const j=(N-k)&(N-1),zr=re[k],zi=im[k],vr=re[j],vi=im[j];lR[k]=(zr+vr)*.5;lI[k]=(zi-vi)*.5;let p=lR[k]*lR[k]+lI[k]*lI[k];if(C>1){rR[k]=(zi+vi)*.5;rI[k]=-(zr-vr)*.5;p=.5*(p+rR[k]*rR[k]+rI[k]*rI[k])}magS[k]=Math.sqrt(p);eS+=p}
   if(eO>1e-14&&eS>1e-14){
    envOf(magO,envO);envOf(magS,envS);
    let eAfter=0;
    for(let k=1;k<K-1;k++){
     const fr=rowF[k],eo=envO[row0[k]]*(1-fr)+envO[row1[k]]*fr,es=envS[row0[k]]*(1-fr)+envS[row1[k]]*fr;
     const g=Math.exp(clamp((eo-es)*.92,-2.07,2.07)*bandW[k]);
     lR[k]*=g;lI[k]*=g;if(C>1){rR[k]*=g;rI[k]*=g}
     eAfter+=magS[k]*magS[k]*g*g;
    }
    const rmsNorm=eAfter>1e-14?clamp(Math.sqrt(eS/eAfter),.35,2.5):1;
    for(let k=1;k<K-1;k++){lR[k]*=rmsNorm;lI[k]*=rmsNorm;if(C>1){rR[k]*=rmsNorm;rI[k]*=rmsNorm}}
   }
   for(let k=0;k<K;k++){
    const lr=lR[k],li=k===0||k===N/2?0:lI[k],rr=C>1?rR[k]:0,ri=C>1&&k>0&&k<N/2?rI[k]:0;
    re[k]=lr-ri;im[k]=-(li+rr);
    if(k>0&&k<N/2){re[N-k]=lr+ri;im[N-k]=-(rr-li)}
   }
   fft(re,im,N);
   for(let i=i0;i<i1;i++){const t=s0+i,ww=w[i];acc[0][t]+=re[i]*invN*ww;if(C>1)acc[1][t]+=-im[i]*invN*ww;wsum[t]+=ww*ww}
  }
  for(const a of acc)for(let t=0;t<outLen;t++)a[t]=wsum[t]>1e-9?a[t]/wsum[t]:0;
  return acc;
 }

 /* ---------- Kaiser-windowed sinc resampler: y[n] = x(n·step), anti-aliased when step > 1 ---------- */
 function resample(x,step,outLen){
  const cut=Math.min(1,1/step)*.97,half=Math.ceil(32/cut),PH=512,beta=9;
  const tab=new Float64Array((2*half+1)*(PH+1));
  for(let ph=0;ph<=PH;ph++)for(let k=-half;k<=half;k++){const d=k-ph/PH,u=d/(half+1),win=Math.abs(u)>=1?0:besselI0(beta*Math.sqrt(1-u*u))/besselI0(beta),s=d===0?cut:Math.sin(Math.PI*cut*d)/(Math.PI*d);tab[ph*(2*half+1)+k+half]=s*win}
  const L=x.length,y=new Float32Array(outLen);
  for(let n=0;n<outLen;n++){
   const pos=n*step,i=Math.floor(pos),fr=pos-i,f=fr*PH,p0=Math.floor(f),pf=f-p0,o0=p0*(2*half+1),o1=Math.min(PH,p0+1)*(2*half+1);let v=0;
   for(let k=-half;k<=half;k++){const t=i-k;if(t<0||t>=L)continue;/* x[i−k] at distance (pos − (i − k)) = k + fr → table index uses d = k − ph: mirror */
    const idx=-k+half;v+=x[t]*(tab[o0+idx]*(1-pf)+tab[o1+idx]*pf)}
   y[n]=v;
  }
  return y;
 }

 /** the band plan for a sample rate: crossovers and window sizes */
 function bandPlan(sr){
  const sc=sr/48000,P=n=>pow2(Math.round(n*sc));
  /* measured (docs/PATCH_XS-STRETCH-01.md): a 55 Hz bass keeps its harmonics ~50 dB above the gaps (one 2048 window: ~10 dB) */
  return {cross:[{fc:300,trans:160},{fc:1500,trans:600},{fc:6000,trans:2000}],bands:[{name:'bass',N:P(8192)},{name:'low-mid',N:P(4096)},{name:'mid',N:P(2048)},{name:'high',N:P(512)}]};
 }

 /** channels: [Float32Array] (1 or 2), sr; opts.time = length factor, opts.pitch = frequency ratio, opts.transients (default true),
     opts.stn (default true: 3-layer tonal/noise/transient hybrid), opts.formant (default false: preserve vocal/instrument formants),
     opts.onsets (precomputed, optional) → {channels:[Float32Array], onsets, map} */
 /** how far (samples) a zero-phase kernel rings ahead of an impulse before its energy falls below −60 dB */
 function ringExtent(h){let tot=0;for(const v of h)tot+=v*v;const m=(h.length-1)>>1;let acc=0;for(let d=m;d>=0;d--){acc+=h[m-d]**2+(d?h[m+d]**2:0);if(acc>tot*1e-6)return d}return 0}
 function stretch(channels,sr,opts={}){
  const time=Number(opts.time)||1,pitch=Number(opts.pitch)||1,C=Math.min(2,channels.length),xs=channels.slice(0,C),L=xs[0].length;
  const q=time*pitch,outLen=Math.max(1,Math.round(L*time)),pvLen=Math.max(1,Math.round(L*q));
  if(Math.abs(q-1)<1e-12&&Math.abs(pitch-1)<1e-12)return {channels:xs.map(x=>Float32Array.from(x)),onsets:[],map:{knots:[[0,0],[L,L]],zones:[]}};
  const onsets=opts.transients===false?[]:(opts.onsets||detectOnsets(xs,sr,{sensitivity:opts.sensitivity||1}));
  const map=buildMap(L,pvLen/L,onsets,sr,{...(opts.zone||{}),anchors:opts.anchors}),Tinv=inverseMap(map.knots);
  /* band split (exactly complementary) */
  const plan=opts.plan||bandPlan(sr),pv=xs.map(()=>new Float32Array(pvLen));
  const useStn=opts.stn!==false;
  /* bands one after another (memory: the rest, one band, the output): band i = lowpass(rest) at cross i, rest −= band; the last band is the rest */
  const kernels=plan.cross.map(c=>lowpassKernel(c.fc,sr,c.trans)),rest=xs.map(x=>Float32Array.from(x));
  plan.bands.forEach((b,bi)=>{
   let band;
   if(bi<kernels.length){band=rest.map(r=>convolveZeroPhase(r,kernels[bi]));for(let c=0;c<C;c++){const r=rest[c],v=band[c];for(let i=0;i<L;i++)r[i]-=v[i]}}
   else band=rest;
   const zp=opts.zone||{},lead=Math.max(bi>0?ringExtent(kernels[bi-1]):0,bi<kernels.length?ringExtent(kernels[bi]):0);
   const zone={pre:(zp.pre??ZONE.pre)*sr,post:(zp.post??ZONE.post)*sr,fade:(zp.fade??ZONE.fade)*sr,lead};
   const y=stretchBand(band,b.N,b.hop||b.N/4,Tinv,pvLen,onsets,opts.segment!==false,zone,useStn);for(let c=0;c<C;c++){const o=pv[c],v=y[c];for(let t=0;t<pvLen;t++)o[t]+=v[t]}});
  let out=Math.abs(pitch-1)<1e-12?pv:pv.map(p=>resample(p,pvLen/outLen,outLen));
  if(opts.formant&&Math.abs(pitch-1)>1e-6)out=preserveFormants(out,xs,sr,time);
  return {channels:out,onsets,map};
 }
 return {version:'XS-2',stretch,detectOnsets,buildMap,inverseMap,stretchBand,preserveFormants,resample,lowpassKernel,convolveZeroPhase,bandPlan,fft};
}
root.__XenStretchSource=makeXenStretch.toString();
root.__XenStretch=makeXenStretch();
/** runs a stretch in Native Desktop C++ (when available) or a Web Worker (falls back to the main thread); resolves {channels:[Float32Array], onsets, engine} */
root.__XenStretchAsync=async function(channels,sr,opts={}){
 /* Native Desktop C++20 multi-core fast path (LocalServer /__xen_dsp_stretch) */
 const desk=root.__XenDesktop;
 const deskToken=(desk&&desk.token)||root.__xenDesktopToken||'';
 if(!opts.forceJS&&desk?.isDesktop&&deskToken&&typeof root.fetch==='function'&&!opts.plan){
  try{
   const C=Math.min(2,channels.length),L=channels[0].length;
   const payload=new Float32Array(C*L);for(let c=0;c<C;c++)payload.set(channels[c].subarray(0,L),c*L);
   const qs=new URLSearchParams({sr:String(sr),ch:String(C),len:String(L),time:String(Number(opts.time)||1),pitch:String(Number(opts.pitch)||1),
    stn:opts.stn===false?'0':'1',formant:opts.formant?'1':'0',transients:opts.transients===false?'0':'1'});
   if(Array.isArray(opts.anchors)&&opts.anchors.length)qs.set('anchors',opts.anchors.map(a=>Math.round(a)).join(','));
   const res=await root.fetch('/__xen_dsp_stretch?'+qs.toString(),{method:'POST',headers:{'x-xen-token':deskToken,'content-type':'application/octet-stream'},body:payload.buffer});
   if(res.ok){
    const buf=await res.arrayBuffer(),outF=new Float32Array(buf),outLen=Math.floor(outF.length/C);
    if(outLen>0&&outLen*C===outF.length){
     const outCh=[];for(let c=0;c<C;c++)outCh.push(outF.slice(c*outLen,(c+1)*outLen));
     const onsHdr=res.headers.get('x-xen-onsets')||'';
     const onsets=onsHdr?onsHdr.split(',').filter(Boolean).map(t=>({t:Number(t)||0,strength:1})):[];
     return {channels:outCh,onsets,engine:'native-cpp'};
    }
   }
  }catch(_nativeFallback){}
 }
 const W=root.Worker,URLs=root.URL,canSpawn=!!(root.__XenWorker&&typeof root.__XenWorker.spawn==='function');
 if(!canSpawn&&(!W||!URLs?.createObjectURL||!root.Blob)){try{const r=root.__XenStretch.stretch(channels,sr,opts);return {channels:r.channels.map(c=>Float32Array.from(c)),onsets:r.onsets,map:r.map,engine:'js'}}catch(e){throw e}}
 const fftPrelude=typeof root.__XenFFT?.workerSource==='function'?root.__XenFFT.workerSource()+'\n':'';
 const src="'use strict';"+fftPrelude+"const XS=("+root.__XenStretchSource+")();self.onmessage=e=>{try{const {channels,sr,opts}=e.data,r=XS.stretch(channels,sr,opts),out=r.channels.map(c=>Float32Array.from(c));self.postMessage({ok:true,channels:out,onsets:r.onsets,map:r.map},out.map(c=>c.buffer))}catch(err){self.postMessage({ok:false,error:String(err&&err.message||err)})}};";
 return new Promise((resolve,reject)=>{
  let spawned=null,url=null,w=null;
  try{
   if(canSpawn){spawned=root.__XenWorker.spawn(src,{name:'xensonar-stretch'});w=spawned.worker;}
   else{url=URLs.createObjectURL(new root.Blob([src],{type:'application/javascript'}));w=new W(url);}
  }catch(err){reject(err);return;}
  const done=()=>{if(spawned)spawned.dispose();else{try{w.terminate()}catch{}if(url)try{URLs.revokeObjectURL(url)}catch{}}};
  w.onmessage=e=>{done();if(e.data?.ok)resolve({channels:e.data.channels,onsets:e.data.onsets,map:e.data.map,engine:'js-worker'});else reject(new Error(e.data?.error||'stretch failed'))};
  w.onerror=e=>{done();reject(new Error(e.message||'stretch worker failed'))};
  const copy=channels.map(c=>Float32Array.from(c));w.postMessage({channels:copy,sr,opts},copy.map(c=>c.buffer));
 });
};
})(typeof globalThis!=='undefined'?globalThis:this);
