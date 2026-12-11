/* WAVE-REPAIR-01 · Wave Editor: restoration and sound-engineering DSP.
   Restoration & Repair: De-Click / De-Crackle, De-Clip, Noise Reduction (spectral, auto or learned profile), De-Hum, De-Esser.
   Enhance & Shape:      Harmonic Exciter, Bass Enhancer, Transient Shaper, Multiband Compressor.
   Character & Modulation: Bitcrusher, Ring Modulator, Frequency Shifter, Vibrato, Auto-Pan, Channel Utility.
   createWaveRepair() is DOM-free and closes over nothing: the Wave Editor's DSP Blob worker gets it as a prelude (workerSource),
   the main thread uses the same code for the learned noise profile and the repair diagnosis, Node tests load this file directly.
   Every effect: deterministic, finite output, bypass / neutral value = untouched audio (the engine skips neutral nodes). */
(function installWaveRepair(global){
'use strict';
function createWaveRepair(){
  const TAU=Math.PI*2;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v;
  const db=v=>Math.pow(10,v/20);
  const toDb=v=>20*Math.log10(Math.max(v,1e-12));
  const isDesktopHiRes=()=>!!(globalThis.__xenDesktopHiRes||globalThis.__XenDesktop?.isDesktop);
  function fftApi(){const f=globalThis.__XenFFT;if(!f||typeof f.fft!=='function')throw new Error('FFT engine is not available.');return f}
  /* RBJ biquad, transposed direct form II. Returns [b0,b1,b2,a1,a2]. */
  function biq(type,f,q,gainDb,sr){
    const w=TAU*clamp(f,5,sr*0.49)/sr,c=Math.cos(w),s=Math.sin(w),alpha=s/(2*q),A=Math.pow(10,(gainDb||0)/40);let b0,b1,b2,a0,a1,a2;
    if(type==='lowpass'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+alpha;a1=-2*c;a2=1-alpha}
    else if(type==='highpass'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+alpha;a1=-2*c;a2=1-alpha}
    else if(type==='bandpass'){b0=alpha;b1=0;b2=-alpha;a0=1+alpha;a1=-2*c;a2=1-alpha}
    else if(type==='notch'){b0=1;b1=-2*c;b2=1;a0=1+alpha;a1=-2*c;a2=1-alpha}
    else if(type==='allpass'){b0=1-alpha;b1=-2*c;b2=1+alpha;a0=1+alpha;a1=-2*c;a2=1-alpha}
    else if(type==='highshelf'){const z=2*Math.sqrt(A)*alpha;b0=A*((A+1)+(A-1)*c+z);b1=-2*A*((A-1)+(A+1)*c);b2=A*((A+1)+(A-1)*c-z);a0=(A+1)-(A-1)*c+z;a1=2*((A-1)-(A+1)*c);a2=(A+1)-(A-1)*c-z}
    else {b0=1+alpha*A;b1=-2*c;b2=1-alpha*A;a0=1+alpha/A;a1=-2*c;a2=1-alpha/A}
    return [b0/a0,b1/a0,b2/a0,a1/a0,a2/a0];
  }
  function filt(co){return {co,s1:0,s2:0}}
  function tick(f,x){const c=f.co,y=c[0]*x+f.s1;f.s1=c[1]*x-c[3]*y+f.s2;f.s2=c[2]*x-c[4]*y;return y}
  const BW=Math.SQRT1_2;
  /* ---- shared: linear prediction (autocorrelation method, Levinson–Durbin) ---- */
  function lpc(x,segments,order){
    const r=new Float64Array(order+1);let total=0;
    for(const [from,to] of segments){const n=to-from;if(n<=order)continue;total+=n;
      const w=new Float64Array(n);for(let i=0;i<n;i++)w[i]=x[from+i]*(0.5-0.5*Math.cos(TAU*(i+0.5)/n));
      for(let k=0;k<=order;k++){let s=0;for(let i=k;i<n;i++)s+=w[i]*w[i-k];r[k]+=s}}
    if(total<order*2||!(r[0]>1e-14))return null;
    r[0]*=1.0001;
    const a=new Float64Array(order+1),tmp=new Float64Array(order+1);a[0]=1;let err=r[0];
    for(let i=1;i<=order;i++){let acc=r[i];for(let j=1;j<i;j++)acc+=a[j]*r[i-j];const k=-acc/err;tmp.set(a);for(let j=1;j<i;j++)a[j]=tmp[j]+k*tmp[i-j];a[i]=k;err*=(1-k*k);if(!(err>0))break}
    return a;
  }
  /* Fill y[a..b) from both sides with the AR model: forward prediction from the left, backward from the right, crossfaded. */
  function arFill(y,a,b,coef,limit){
    const p=coef.length-1,len=b-a,L=y.length,fw=new Float64Array(len),bw=new Float64Array(len);
    const hasLeft=a>=p,hasRight=b+p<=L;
    if(hasLeft){for(let i=0;i<len;i++){let s=0;for(let j=1;j<=p;j++){const k=a+i-j;s-=coef[j]*(k>=a?fw[k-a]:y[k])}fw[i]=s}}
    if(hasRight){for(let i=len-1;i>=0;i--){let s=0;for(let j=1;j<=p;j++){const k=a+i+j;s-=coef[j]*(k<b?bw[k-a]:y[k])}bw[i]=s}}
    for(let i=0;i<len;i++){
      const w=(i+1)/(len+1);let v;
      if(hasLeft&&hasRight)v=fw[i]*(1-w)+bw[i]*w;else if(hasLeft)v=fw[i];else if(hasRight)v=bw[i];
      else {const l=a>0?y[a-1]:0,r=b<L?y[b]:0;v=l+(r-l)*w}
      if(!Number.isFinite(v))v=0;y[a+i]=clamp(v,-limit,limit);
    }
  }
  function localPeak(y,a,b,span){let m=0;for(let i=Math.max(0,a-span);i<Math.min(y.length,b+span);i++)if(i<a||i>=b)m=Math.max(m,Math.abs(y[i]));return m}
  /* ---- De-Click / De-Crackle ---- */
  function detectClicks(src,L,sr,sensitivity,maxLen){
    const P=isDesktopHiRes()?(sr>=88000?48:32):(sr>=88000?40:24),block=4096,K=11-7.5*clamp(sensitivity,0,1),marks=[];
    for(let bs=0;bs<L;bs+=block){const be=Math.min(L,bs+block);const a=lpc(src,[[Math.max(0,bs-512),Math.min(L,be+512)]],P);if(!a)continue;
      const from=Math.max(P,bs),n=be-from;if(n<=8)continue;const e=new Float64Array(n);
      for(let i=0;i<n;i++){const t=from+i;let s=src[t];for(let j=1;j<=P;j++)s+=a[j]*src[t-j];e[i]=s}
      const abs=Float64Array.from(e,Math.abs).sort(),sigma=abs[n>>1]*1.4826;if(!(sigma>1e-7))continue;
      const thr=sigma*K;for(let i=0;i<n;i++)if(Math.abs(e[i])>thr)marks.push(from+i)}
    const regions=[];
    for(let i=0;i<marks.length;){let s=marks[i],e=marks[i];i++;while(i<marks.length&&marks[i]-e<=6){e=marks[i];i++}
      const a=Math.max(0,s-2),b=Math.min(L,e+3);if(b-a<=maxLen)regions.push([a,b])}
    return {regions,order:P};
  }
  function declick(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,sens=node.params.sensitivity,maxLen=Math.max(2,Math.round(node.params.maxClickMs*sr/1000)),listen=Math.round(node.params.output)===1;let total=0;
    for(const ch of data){const L=ch.length,src=Float64Array.from(ch),{regions,order}=detectClicks(src,L,sr,sens,maxLen);if(!regions.length){if(listen)ch.fill(0);continue}
      const y=Float64Array.from(src);
      for(const [a,b] of regions){const ctxLen=Math.max(256,order*8),segs=[[Math.max(0,a-ctxLen),a],[b,Math.min(L,b+ctxLen)]],coef=lpc(y,segs,order);
        const lim=Math.max(1e-6,localPeak(y,a,b,order*2)*1.25);
        if(coef)arFill(y,a,b,coef,lim);else{const l=a>0?y[a-1]:0,r=b<L?y[b]:0;for(let i=a;i<b;i++)y[i]=l+(r-l)*(i-a+1)/(b-a+1)}
        total++}
      for(let i=0;i<L;i++)ch[i]=listen?src[i]-y[i]:y[i]}
    return {clicks:total};
  }
  /* ---- De-Clip ---- */
  /* the clip ceiling: flat runs (≥ 3 equal samples) high in the waveform; a click above it does not fool it. null = no flat runs */
  function plateaus(ch,from,to,peak){const levels=[];let runs=0;
    for(let i=from+1;i<to;){const v=ch[i];if(Math.abs(v)>0.25*peak&&Math.abs(v-ch[i-1])<=1e-7+Math.abs(v)*2e-5){let j=i;while(j+1<to&&Math.abs(ch[j+1]-v)<=1e-7+Math.abs(v)*2e-5)j++;if(j-i+2>=3){levels.push(Math.abs(v));runs++}i=j+1}else i++}
    if(runs<2)return {level:null,runs};levels.sort((a,b)=>a-b);return {level:levels[Math.floor(levels.length*0.25)],runs}}
  function declip(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,maxRun=Math.round(sr*0.02),out=db(node.params.outputDb);let runs=0,level=0;
    for(const ch of data){const L=ch.length;let peak=0;for(let i=0;i<L;i++)peak=Math.max(peak,Math.abs(ch[i]));if(peak<1e-4)continue;
      const flat=node.params.clipLevel>0?null:plateaus(ch,0,L,peak).level,thr=node.params.clipLevel>0?Math.min(peak,node.params.clipLevel):flat?flat*0.999:peak*0.995,minRun=node.params.clipLevel>0||flat?1:2;level=Math.max(level,thr);
      const y=Float64Array.from(ch);
      for(let i=0;i<L;){if(Math.abs(y[i])<thr){i++;continue}const sign=y[i]>0?1:-1;let j=i;while(j<L&&y[j]*sign>=thr)j++;
        if(j-i>=minRun&&j-i<=maxRun&&i>0&&j<L){
          const segs=[[Math.max(0,i-512),i],[j,Math.min(L,j+512)]],P=Math.min(24,Math.max(8,(j-i)*2)),coef=lpc(y,segs,P),len=j-i;
          /* Hermite arc from the slopes on both sides: the shape a clipped peak had */
          const y0=y[i-1],y1=y[j],m0=(i>=2?y[i-1]-y[i-2]:0)*(len+1),m1=(j+1<L?y[j+1]-y[j]:0)*(len+1),herm=new Float64Array(len);
          for(let k=0;k<len;k++){const t=(k+1)/(len+1),t2=t*t,t3=t2*t;herm[k]=(2*t3-3*t2+1)*y0+(t3-2*t2+t)*m0+(-2*t3+3*t2)*y1+(t3-t2)*m1}
          let ar=null;if(coef){const w0=Math.max(0,i-64),loc=y.slice(w0,Math.min(L,j+64));arFill(loc,i-w0,j-w0,coef,thr*4);ar=loc.subarray(i-w0,j-w0)}
          for(let k=0;k<len;k++){let v=herm[k];if(ar&&ar[k]*sign>=thr)v=0.5*(v+ar[k]);v=sign*clamp(v*sign,thr,thr*4);y[i+k]=v}
          runs++}
        i=j}
      for(let i=0;i<L;i++)ch[i]=y[i]*out}
    return {runs,level:+level.toFixed(4)};
  }
  /* ---- Spectral noise reduction (decision-directed Wiener gain, learned or automatic noise profile) ---- */
  const STFT=sr=>isDesktopHiRes()?(sr>=88200?8192:4096):(sr>=88200?4096:2048);
  function sqrtHann(N){const w=new Float64Array(N);for(let i=0;i<N;i++)w[i]=Math.sqrt(0.5-0.5*Math.cos(TAU*i/N));return w}
  function frameMag(fft,get,p,N,win,re,im){for(let i=0;i<N;i++){re[i]=get(p+i)*win[i];im[i]=0}fft.fft(re,im,false,true)}
  function profileFor(get,from,to,N,mode){/* mode 'mean' (learned from noise) or 'auto' (quiet moments: 20th percentile, Rayleigh-corrected) */
    const fft=fftApi(),hop=N/2,half=N/2,win=sqrtHann(N),re=new Float64Array(N),im=new Float64Array(N);
    const autoCap=isDesktopHiRes()?1800:600;
    const count=Math.max(1,Math.floor((to-from-N)/hop)+1),take=Math.min(count,mode==='auto'?autoCap:4000),step=count/take;
    const rows=mode==='auto'?[]:null,sum=new Float64Array(half+1);
    for(let t=0;t<take;t++){const p=from+Math.floor(t*step)*hop;frameMag(fft,get,p,N,win,re,im);
      const mag=new Float64Array(half+1);for(let k=0;k<=half;k++)mag[k]=Math.hypot(re[k],im[k]);
      if(rows)rows.push(mag);else for(let k=0;k<=half;k++)sum[k]+=mag[k]}
    let prof=new Float64Array(half+1);
    if(rows){const col=new Float64Array(rows.length);for(let k=0;k<=half;k++){for(let r=0;r<rows.length;r++)col[r]=rows[r][k];col.sort();prof[k]=col[Math.floor((rows.length-1)*0.2)]*1.876}}
    else for(let k=0;k<=half;k++)prof[k]=sum[k]/take;
    if(rows){/* auto: a steady tone (and its window leakage) is not noise. Noise is broad, so the profile is capped at 2.5 × the 30th percentile of its ±32-bin neighbourhood */
      const capped=new Float64Array(half+1),win=new Float64Array(65);for(let k=0;k<=half;k++){let n=0;for(let d=-32;d<=32;d++){const j=k+d;if(j>=0&&j<=half)win[n++]=prof[j]}const m=win.subarray(0,n).sort()[Math.floor(n*0.3)];capped[k]=Math.min(prof[k],m*2.5)}prof=capped}
    const sm=new Float64Array(half+1);for(let k=0;k<=half;k++){let s=0,n=0;for(let d=-2;d<=2;d++){const j=k+d;if(j>=0&&j<=half){s+=prof[j];n++}}sm[k]=s/n}
    return sm;
  }
  function resizeProfile(mag,N){const half=N/2;if(mag.length===half+1)return Float64Array.from(mag);const out=new Float64Array(half+1),srcHalf=mag.length-1;
    for(let k=0;k<=half;k++){const x=k*srcHalf/half,i=Math.floor(x),t=x-i;out[k]=(mag[i]||0)*(1-t)+(mag[Math.min(srcHalf,i+1)]||0)*t}return out}
  function noiseProfile(channels,sampleRate,range){
    const N=STFT(sampleRate),from=Math.max(0,range?.start|0),to=Math.min(channels[0].length,range?.end??channels[0].length);
    if(to-from<N)throw new Error('Select at least '+Math.ceil(N/sampleRate*1000)+' ms of pure noise to learn a profile.');
    return {version:1,size:N,sampleRate,frames:to-from,mags:channels.map(ch=>Array.from(profileFor(i=>ch[i]||0,from,to,N,'mean'),v=>+v.toPrecision(6)))};
  }
  function denoise(data,node,ev,start,ctx){
    const fft=fftApi(),sr=ctx.sampleRate,N=STFT(sr),hop=N/4,half=N/2,win=sqrtHann(N),listen=Math.round(node.params.output)===1;
    const learned=Math.round(node.params.profile)===1&&node.noiseProfile&&Array.isArray(node.noiseProfile.mags)&&node.noiseProfile.mags.length;
    if(Math.round(node.params.profile)===1&&!learned)throw new Error('Noise Reduction: no learned noise profile yet. Select pure noise and press “Learn Noise Profile”, or set Noise profile to Auto.');
    const smooth=clamp(node.params.smoothing,0,1),beta=0.9+0.085*smooth,spread=Math.round(smooth*3);
    let reducedDb=0;
    const hiResStereo=isDesktopHiRes()&&data.length===2&&data[0].length===data[1].length;
    if(hiResStereo){
      const L=data[0].length,c0=ctx.indices[0],c1=ctx.indices[1];
      const get0=i=>i>=0&&i<L?data[0][i]:ctx.read(c0,start+i);
      const get1=i=>i>=0&&i<L?data[1][i]:ctx.read(c1,start+i);
      const prof0=learned?resizeProfile(node.noiseProfile.mags[0],N):profileFor(get0,0,Math.max(N,L),N,'auto');
      const prof1=learned?resizeProfile(node.noiseProfile.mags[Math.min(1,node.noiseProfile.mags.length-1)],N):profileFor(get1,0,Math.max(N,L),N,'auto');
      const acc0=new Float64Array(L),acc1=new Float64Array(L),wsum=new Float64Array(L);
      const re0=new Float64Array(N),im0=new Float64Array(N),re1=new Float64Array(N),im1=new Float64Array(N);
      const prevA=new Float64Array(half+1),G=new Float64Array(half+1),Gs=new Float64Array(half+1);
      let first=true;
      for(let p=-(N-hop);p<L;p+=hop){
        frameMag(fft,get0,p,N,win,re0,im0);
        frameMag(fft,get1,p,N,win,re1,im1);
        const frame=start+clamp(p+half,0,Math.max(0,L-1)),floor=db(-ev.reductionDb(frame)),alpha=db(ev.sensitivityDb(frame));
        for(let b=0;b<=half;b++){
          const pw0=re0[b]*re0[b]+im0[b]*im0[b],nz0=Math.max(1e-20,(alpha*prof0[b])**2);
          const pw1=re1[b]*re1[b]+im1[b]*im1[b],nz1=Math.max(1e-20,(alpha*prof1[b])**2);
          const gamma=Math.max(pw0/nz0,pw1/nz1);
          const ml=Math.max(gamma-1,0),xi=first?ml:beta*prevA[b]+(1-beta)*ml;
          G[b]=xi/(1+xi);prevA[b]=G[b]*G[b]*gamma;
        }
        first=false;
        for(let b=0;b<=half;b++){let s=0,n=0;for(let d=-spread;d<=spread;d++){const j=b+d;if(j>=0&&j<=half){s+=G[j];n++}}Gs[b]=Math.max(floor,s/n)}
        for(let b=0;b<=half;b++){
          const g=Gs[b];
          re0[b]*=g;im0[b]*=g;re1[b]*=g;im1[b]*=g;
          if(b>0&&b<half){re0[N-b]*=g;im0[N-b]*=g;re1[N-b]*=g;im1[N-b]*=g}
        }
        fft.fft(re0,im0,true,true);
        fft.fft(re1,im1,true,true);
        for(let i=0;i<N;i++){const t=p+i;if(t<0||t>=L)continue;const wi=win[i];acc0[t]+=re0[i]*wi;acc1[t]+=re1[i]*wi;wsum[t]+=wi*wi}
      }
      for(let k=0;k<2;k++){
        const ch=data[k],acc=k===0?acc0:acc1;let inE=0,outE=0;
        for(let i=0;i<L;i++){const clean=wsum[i]>1e-9?acc[i]/wsum[i]:ch[i];inE+=ch[i]*ch[i];outE+=clean*clean;ch[i]=listen?ch[i]-clean:clean}
        reducedDb=Math.max(reducedDb,inE>0?10*Math.log10(inE/Math.max(outE,1e-20)):0);
      }
      edgeBlend(data,ctx,start,Math.round(sr*0.006));
      return {profile:learned?'learned':'auto',fft:N,stereoLinked:true,energyRemovedDb:+reducedDb.toFixed(2)};
    }
    data.forEach((ch,k)=>{const c=ctx.indices[k],L=ch.length;
      const get=i=>i>=0&&i<L?ch[i]:ctx.read(c,start+i);
      const prof=learned?resizeProfile(node.noiseProfile.mags[Math.min(k,node.noiseProfile.mags.length-1)],N):profileFor(get,0,Math.max(N,L),N,'auto');
      const acc=new Float64Array(L),wsum=new Float64Array(L),re=new Float64Array(N),im=new Float64Array(N),prevA=new Float64Array(half+1),G=new Float64Array(half+1),Gs=new Float64Array(half+1);
      let first=true;
      for(let p=-(N-hop);p<L;p+=hop){
        frameMag(fft,get,p,N,win,re,im);
        const frame=start+clamp(p+half,0,Math.max(0,L-1)),floor=db(-ev.reductionDb(frame)),alpha=db(ev.sensitivityDb(frame));
        for(let b=0;b<=half;b++){const pw=re[b]*re[b]+im[b]*im[b],nz=Math.max(1e-20,(alpha*prof[b])**2),gamma=pw/nz,ml=Math.max(gamma-1,0),xi=first?ml:beta*prevA[b]+(1-beta)*ml;G[b]=xi/(1+xi);prevA[b]=G[b]*G[b]*gamma}
        first=false;
        for(let b=0;b<=half;b++){let s=0,n=0;for(let d=-spread;d<=spread;d++){const j=b+d;if(j>=0&&j<=half){s+=G[j];n++}}Gs[b]=Math.max(floor,s/n)}
        for(let b=0;b<=half;b++){const g=Gs[b];re[b]*=g;im[b]*=g;if(b>0&&b<half){re[N-b]*=g;im[N-b]*=g}}
        fft.fft(re,im,true,true);
        for(let i=0;i<N;i++){const t=p+i;if(t<0||t>=L)continue;acc[t]+=re[i]*win[i];wsum[t]+=win[i]*win[i]}
      }
      let inE=0,outE=0;
      for(let i=0;i<L;i++){const clean=wsum[i]>1e-9?acc[i]/wsum[i]:ch[i];inE+=ch[i]*ch[i];outE+=clean*clean;ch[i]=listen?ch[i]-clean:clean}
      reducedDb=Math.max(reducedDb,inE>0?10*Math.log10(inE/Math.max(outE,1e-20)):0);
    });
    edgeBlend(data,ctx,start,Math.round(sr*0.006));
    return {profile:learned?'learned':'auto',fft:N,energyRemovedDb:+reducedDb.toFixed(2)};
  }
  /* dry → processed raised-cosine at a selection edge that has neighbours (no step in the noise floor / no click) */
  function edgeBlend(data,ctx,start,len){
    if(!(len>1))return;data.forEach((ch,k)=>{const c=ctx.indices[k],L=Math.min(ch.length,ctx.selectionLength||ch.length);if(L<4)return;const n=Math.min(len,L>>1);
      if(start>0)for(let i=0;i<n;i++){const w=0.5-0.5*Math.cos(Math.PI*i/n),dry=ctx.dry(c,start+i);ch[i]=dry+(ch[i]-dry)*w}
      if(ctx.hasAfter)for(let i=0;i<n;i++){const at=L-1-i,w=0.5-0.5*Math.cos(Math.PI*i/n),dry=ctx.dry(c,start+at);ch[at]=dry+(ch[at]-dry)*w}})}
  /* ---- De-Hum (50 / 60 Hz family, automatic detection, harmonic notch comb) ---- */
  function detectHum(get,L,sr,refine){
    const fft=fftApi(),N=sr>=88200?65536:32768;if(L<N/2)return {hz:0,strength:0};
    const half=N/2,segs=Math.max(1,Math.min(8,Math.floor(L/N))),hop=segs>1?Math.floor((L-N)/(segs-1)):0,pw=new Float64Array(half+1),re=new Float64Array(N),im=new Float64Array(N);
    for(let s=0;s<segs;s++){const p=s*hop;for(let i=0;i<N;i++){re[i]=(p+i<L?get(p+i):0)*(0.5-0.5*Math.cos(TAU*i/N));im[i]=0}fft.fft(re,im,false,false);for(let k=0;k<=half;k++)pw[k]+=re[k]*re[k]+im[k]*im[k]}
    const binHz=sr/N,peakAt=f=>{const c=Math.round(f/binHz);let best=c;for(let k=c-2;k<=c+2;k++)if(k>0&&k<half&&pw[k]>pw[best])best=k;return best};
    const floorAt=f=>{const c=Math.round(f/binHz),v=[];for(let k=c-40;k<=c+40;k++)if(k>0&&k<half&&Math.abs(k-c)>4)v.push(pw[k]);v.sort((a,b)=>a-b);return v[v.length>>1]||1e-30};
    let best={hz:0,strength:0};
    for(const base of [50,60]){let score=0,n=0;for(let h=1;h<=6;h++){const f=base*h;if(f>sr*0.45)break;const k=peakAt(f);score+=10*Math.log10(pw[k]/floorAt(f));n++}
      score/=Math.max(1,n);if(score>best.strength){let k=peakAt(base),hz=base;for(let h=1;h<=3;h++){const kk=peakAt(base*h);if(pw[kk]/floorAt(base*h)>pw[k]/floorAt(base)){k=kk;hz=base*h}}
        const a=pw[k-1],b=pw[k],c=pw[k+1],d=(a-c)/(2*(a-2*b+c)||1),f=(k+clamp(d,-.5,.5))*binHz,h=Math.round(hz/base);best={hz:+(f/h).toFixed(3),strength:+score.toFixed(2)}}}
    if(best.hz>0&&refine!==false){/* fine: golden-section search of the summed harmonic power (windowed DTFT, up to 4 s) around the coarse peak */
      const T=Math.min(L,Math.round(sr*4)),seg=new Float64Array(T);for(let i=0;i<T;i++)seg[i]=get(i)*(0.5-0.5*Math.cos(TAU*i/T));
      const power=f=>{let tot=0;for(let h=1;h<=6;h++){const w=TAU*f*h/sr;if(f*h>sr*0.45)break;const k=2*Math.cos(w);let s1=0,s2=0;for(let i=0;i<T;i++){const s0=seg[i]+k*s1-s2;s2=s1;s1=s0}tot+=(s1*s1+s2*s2-k*s1*s2)/h}return tot};
      let a=best.hz-0.5,b=best.hz+0.5;const g=(Math.sqrt(5)-1)/2;let c=b-g*(b-a),d=a+g*(b-a),fc=power(c),fd=power(d);
      for(let it=0;it<22;it++){if(fc>fd){b=d;d=c;fd=fc;c=b-g*(b-a);fc=power(c)}else{a=c;c=d;fc=fd;d=a+g*(b-a);fd=power(d)}}
      best.hz=+((a+b)/2).toFixed(3)}
    return best;
  }
  function dehum(data,node,ev,start,ctx){
    const sr=ctx.sampleRate;let f0=node.params.baseHz,detected=null;
    if(!(f0>0)){const L=data[0].length,lim=Math.min(L,Math.round(sr*20));detected=detectHum(i=>{let s=0;for(const ch of data)s+=ch[i];return s/data.length},lim,sr);f0=detected.strength>6?detected.hz:50}
    const H=Math.round(node.params.harmonics),bw=node.params.widthHz,cos=[];
    for(let h=1;h<=H;h++){const f=f0*h;if(f>=sr*0.45)break;cos.push(biq('notch',f,Math.max(0.5,f/(bw*Math.sqrt(h))),0,sr))}
    const warm=Math.min(start,Math.round(sr*1.5));
    data.forEach((ch,k)=>{const c=ctx.indices[k],fs=cos.map(filt);
      for(let i=start-warm;i<start;i++){let x=ctx.dry(c,i);for(const f of fs)x=tick(f,x)}
      for(let i=0;i<ch.length;i++){const x=ch[i];let y=x;for(const f of fs)y=tick(f,y);const w=ev.wet(start+i);ch[i]=x+(y-x)*w}});
    return {hz:+f0.toFixed(3),notches:cos.length,...(detected?{auto:true,strengthDb:detected.strength}:{auto:false})};
  }
  /* ---- Shared 4x windowed-sinc oversampling kernels (65-tap Blackman-sinc FIR + 25-tap polyphase upsampler, zero latency) ---- */
  const OS4_FIR=(()=>{const count=65,center=32,cutoff=0.42/4,taps=new Float64Array(count);let sum=0;
    for(let i=0;i<count;i++){const x=i-center,s=x===0?2*cutoff:Math.sin(2*Math.PI*cutoff*x)/(Math.PI*x),w=0.42+0.5*Math.cos(Math.PI*x/center)+0.08*Math.cos(2*Math.PI*x/center);taps[i]=s*w;sum+=taps[i]}
    for(let i=0;i<count;i++)taps[i]/=sum;return taps})();
  const OS4_PHASES=(()=>{const ph=[null];for(let q=1;q<4;q++){const wt=new Float64Array(25),t=q/4;let sum=0;
    for(let j=-12;j<=12;j++){const d=t-j,w=0.42+0.5*Math.cos(Math.PI*d/12.5)+0.08*Math.cos(2*Math.PI*d/12.5),s=Math.abs(d)<1e-9?1:Math.sin(Math.PI*d)/(Math.PI*d);wt[j+12]=s*w;sum+=wt[j+12]}
    for(let j=0;j<25;j++)wt[j]/=sum;ph[q]=wt}return ph})();
  /* ---- De-Esser (focused 4th-order bandpass detector, zero-latency lookahead, dynamic high shelf, Sibilance/Removed listen modes) ---- */
  function deess(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,att=Math.exp(-1/(sr*0.0008)),rel=Math.exp(-1/(sr*0.06)),n=data[0].length,C=data.length;
    const mode=Math.round(clamp(node.params.output??0,0,2));
    const lookSamples=Math.max(0,Math.round((node.params.lookaheadMs??0)*sr/1000));
    let f=node.params.frequency,q=node.params.bandwidthQ??1.0,co=biq('bandpass',f,q,0,sr);
    const det=data.map(()=>[filt(co),filt(co)]);
    const detPeak=new Float32Array(n);
    const listenBuf=mode===1?data.map(()=>new Float32Array(n)):null;
    // Pass 1: focused cascaded bandpass detector (and optional Listen Sibilance capture)
    for(let i=0;i<n;i+=16){
      const frame=start+i,ff=ev.frequency(frame),qq=ev.bandwidthQ?ev.bandwidthQ(frame):q;
      if(Math.abs(ff-f)>1||Math.abs(qq-q)>1e-3){f=ff;q=qq;co=biq('bandpass',f,q,0,sr);for(const d of det){d[0].co=co;d[1].co=co}}
      const end=Math.min(n,i+16);
      for(let j=i;j<end;j++){
        let lvl=0;
        for(let c=0;c<C;c++){const s=tick(det[c][1],tick(det[c][0],data[c][j]));if(listenBuf)listenBuf[c][j]=s;const a=Math.abs(s);if(a>lvl)lvl=a}
        detPeak[j]=lvl;
      }
    }
    if(mode===1){for(let c=0;c<C;c++)data[c].set(listenBuf[c]);return {maxReductionDb:0,listen:'sibilance'};}
    // Zero-latency lookahead: sliding max over [i .. min(n-1, i + lookSamples)] via monotonic deque
    let detSrc=detPeak;
    if(lookSamples>0){
      const ahead=new Float32Array(n),queue=new Int32Array(n);let head=0,tail=0;
      for(let i=n-1;i>=0;i--){
        while(tail>head&&queue[head]>i+lookSamples)head++;
        while(tail>head&&detPeak[queue[tail-1]]<=detPeak[i])tail--;
        queue[tail++]=i;ahead[i]=detPeak[queue[head]];
      }
      detSrc=ahead;
    }
    const shelf=data.map(()=>filt([1,0,0,0,0])),att16=Math.pow(att,16),rel16=Math.pow(rel,16),idCo=[1,0,0,0,0];
    let env=0,g=0,maxRed=0,lastSc=idCo,lastG=0,lastF=-1;
    for(let i=0;i<n;i+=16){
      const frame=start+i,ff=ev.frequency(frame),end=Math.min(n,i+16);
      for(let j=i;j<end;j++){const lvl=detSrc[j];env=lvl>env?lvl+(env-lvl)*att:lvl+(env-lvl)*rel}
      const over=toDb(env)-ev.thresholdDb(frame),red=Math.min(ev.rangeDb(frame),Math.max(0,over*0.75));
      g=red>g?red+(g-red)*att16:red+(g-red)*rel16;maxRed=Math.max(maxRed,g);
      let sc=lastSc;
      if(g<=1e-4){sc=idCo;lastSc=idCo;lastG=0;lastF=ff}
      else if(Math.abs(g-lastG)>1e-3||Math.abs(ff-lastF)>1||lastSc===idCo){sc=biq('highshelf',ff*0.85,0.8,-g,sr);lastSc=sc;lastG=g;lastF=ff}
      for(let c=0;c<C;c++){const sh=shelf[c];sh.co=sc;const ch=data[c];
        if(mode===2){for(let j=i;j<end;j++){const dry=ch[j];ch[j]=dry-tick(sh,dry)}}
        else{for(let j=i;j<end;j++)ch[j]=tick(sh,ch[j])}
      }
    }
    return {maxReductionDb:+maxRed.toFixed(2),...(mode===2?{listen:'removed'}:{})};
  }
  /* ---- Harmonic Exciter (4x windowed-sinc oversampling + Wet-only listen mode) ---- */
  function exciter(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,factor=4,sr4=sr*factor,F=OS4_FIR.length,delay=(F-1)/2;
    const listen=Math.round(clamp(node.params.output??0,0,1))===1;
    const dcAlpha=1-Math.exp(-TAU*15/sr4);
    data.forEach(ch=>{
      const L=ch.length,ring=new Float64Array(F),archive=new Float64Array(32);
      const raw=idx=>idx<0||idx>=L?0:idx<=lastWritten?archive[idx%32]:ch[idx];
      let f=node.params.frequency,co=biq('highpass',f,BW,0,sr4),h1=filt(co),h2=filt(co),dc=0,lastWritten=-1,cachedFrame=-1;
      let d=db(node.params.driveDb),even=node.params.even,b=0.6*even,tb=Math.tanh(b),norm=1-tb*tb;
      for(let high=0;high<L*factor+delay;high++){
        const i=Math.floor(high/factor),phase=high%factor,frame=start+Math.min(i,L-1);
        let sample;
        if(phase===0)sample=raw(i);
        else{sample=0;const wt=OS4_PHASES[phase];for(let j=-12;j<=12;j++)sample+=raw(i+j)*wt[j+12]}
        if(frame!==cachedFrame){
          cachedFrame=frame;
          const ff=ev.frequency(frame);
          if(Math.abs(ff-f)>1){f=ff;co=biq('highpass',f,BW,0,sr4);h1.co=co;h2.co=co}
          d=db(ev.driveDb(frame));even=ev.even(frame);b=0.6*even;tb=Math.tanh(b);norm=1-tb*tb;
        }
        const u=tick(h1,sample),va=d*u;
        const s=(1-even)*Math.tanh(va)+even*(Math.tanh(va+b)-tb)/norm;
        const e=tick(h2,s/d);
        dc+=(e-dc)*dcAlpha;
        ring[high%F]=e-dc;
        if(high<delay||(high-delay)%factor!==0)continue;
        const idx=(high-delay)/factor;
        if(idx>=L)break;
        let dec=0;for(let k=0;k<F;k++)dec+=OS4_FIR[k]*ring[(high-k+F*2)%F];
        const dry=ch[idx],amt=ev.amount(start+idx);
        archive[idx%32]=dry;lastWritten=idx;
        const wet=amt*dec*1.5;
        ch[idx]=listen?wet:dry+wet;
      }
    });
  }
  /* ---- Bass Enhancer (psychoacoustic: 4x-oversampled 2nd/3rd harmonics of the low band, level-following, Wet-only listen) ---- */
  function bassEnhancer(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,factor=4,sr4=sr*factor,F=OS4_FIR.length,delay=(F-1)/2;
    const f=node.params.frequency,rel4=Math.exp(-1/(sr4*Math.max(0.03,3/f)));
    const listen=Math.round(clamp(node.params.output??0,0,1))===1;
    data.forEach(ch=>{
      const L=ch.length,ring=new Float64Array(F),archive=new Float64Array(32);
      const raw=idx=>idx<0||idx>=L?0:idx<=lastWritten?archive[idx%32]:ch[idx];
      const l1=filt(biq('lowpass',f,BW,0,sr4)),l2=filt(biq('lowpass',f,BW,0,sr4)),hp=filt(biq('highpass',f*0.9,BW,0,sr4)),lp=filt(biq('lowpass',f*6,BW,0,sr4));
      let env=0,lastWritten=-1,cachedFrame=-1,mix=node.params.character;
      for(let high=0;high<L*factor+delay;high++){
        const i=Math.floor(high/factor),phase=high%factor,frame=start+Math.min(i,L-1);
        let sample;
        if(phase===0)sample=raw(i);
        else{sample=0;const wt=OS4_PHASES[phase];for(let j=-12;j<=12;j++)sample+=raw(i+j)*wt[j+12]}
        if(frame!==cachedFrame){cachedFrame=frame;mix=ev.character(frame)}
        const l=tick(l2,tick(l1,sample)),a=Math.abs(l);
        env=a>env?a:env*rel4;
        const v=clamp(l/(env+1e-9),-1,1);
        const h=((1-mix)*(2*v*v-1)+mix*(4*v*v*v-3*v))*env;
        ring[high%F]=tick(lp,tick(hp,h));
        if(high<delay||(high-delay)%factor!==0)continue;
        const idx=(high-delay)/factor;
        if(idx>=L)break;
        let dec=0;for(let k=0;k<F;k++)dec+=OS4_FIR[k]*ring[(high-k+F*2)%F];
        const dry=ch[idx],amt=ev.amount(start+idx);
        archive[idx%32]=dry;lastWritten=idx;
        const wet=amt*1.4*dec;
        ch[idx]=listen?wet:dry+wet;
      }
    });
  }
  /* ---- Transient Shaper (adjustable detector windows + 4th-order sidechain HPF to ignore subbass, stereo linked) ---- */
  function transientShaper(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,co=ms=>Math.exp(-1/(sr*ms/1000)),fA=co(0.3),gS=co(0.6);
    const hpHz=node.params.detectorHpHz??20,useHp=hpHz>20.5;
    const hpCo=useHp?biq('highpass',hpHz,BW,0,sr):null;
    const hpF=useHp?data.map(()=>[filt(hpCo),filt(hpCo)]):null;
    let fast=0,slow=0,rawFast=0,e1=0,e2=0,g=0,lastAttMs=-1,lastRelMs=-1,sA=co(18),R=co(40),longR=co(320);
    for(let i=0;i<data[0].length;i++){
      const frame=start+i;
      const attMs=ev.attackMs?ev.attackMs(frame):18,relMs=ev.releaseMs?ev.releaseMs(frame):320;
      if(attMs!==lastAttMs){lastAttMs=attMs;sA=co(attMs)}
      if(relMs!==lastRelMs){lastRelMs=relMs;longR=co(relMs);R=co(clamp(relMs*0.125,15,80))}
      let x=0,rawX=0;
      for(let c=0;c<data.length;c++){
        const d=data[c][i],ra=Math.abs(d);
        if(ra>rawX)rawX=ra;
        const s=useHp?tick(hpF[c][1],tick(hpF[c][0],d)):d,a=Math.abs(s);
        if(a>x)x=a;
      }
      fast=x>fast?x+(fast-x)*fA:x+(fast-x)*R;slow=fast>slow?fast+(slow-fast)*sA:fast;/* slow trails the fast envelope only upwards: the difference is the attack, zero on the decay */
      rawFast=rawX>rawFast?rawX+(rawFast-rawX)*fA:rawX+(rawFast-rawX)*R;
      e1=x>e1?x+(e1-x)*fA:x+(e1-x)*R;e2=x>e2?x+(e2-x)*fA:x+(e2-x)*longR;
      const hpWeight=useHp?clamp((fast/Math.max(rawFast,1e-6)-0.05)/0.2,0,1):1;
      const tr=clamp((toDb(fast)-toDb(slow))/9,0,1)*hpWeight,su=clamp((toDb(e2)-toDb(e1))/9,0,1)*hpWeight;
      const target=(x>1e-6||fast>1e-6)?ev.attackDb(frame)*tr+ev.sustainDb(frame)*su:0;
      g=target+(g-target)*gS;const k=db(g);for(const ch of data)ch[i]*=k;
    }
  }
  /* ---- Multiband Compressor (3 bands, Linkwitz–Riley 24 dB/oct, per-band Ratio/Attack/Release/Gain/Bypass, Solo, phase-aligned Parallel Mix) ---- */
  function multiband(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,P=node.params,f1=Math.min(P.lowFreq,P.highFreq*0.8),f2=Math.max(P.highFreq,f1*1.25),n=data[0].length;
    const solo=Math.round(clamp(P.soloBand??0,0,3));
    const bypass=[Math.round(P.lowBypass??0)===1,Math.round(P.midBypass??0)===1,Math.round(P.highBypass??0)===1];
    const bands=data.map(ch=>{const lp1=[filt(biq('lowpass',f1,BW,0,sr)),filt(biq('lowpass',f1,BW,0,sr))],hp1=[filt(biq('highpass',f1,BW,0,sr)),filt(biq('highpass',f1,BW,0,sr))],
      lp2=[filt(biq('lowpass',f2,BW,0,sr)),filt(biq('lowpass',f2,BW,0,sr))],hp2=[filt(biq('highpass',f2,BW,0,sr)),filt(biq('highpass',f2,BW,0,sr))],
      apL=[filt(biq('lowpass',f2,BW,0,sr)),filt(biq('lowpass',f2,BW,0,sr))],apH=[filt(biq('highpass',f2,BW,0,sr)),filt(biq('highpass',f2,BW,0,sr))];
      const lo=new Float32Array(n),mi=new Float32Array(n),hi=new Float32Array(n),drySum=new Float32Array(n);
      for(let i=0;i<n;i++){const x=ch[i];let l=tick(lp1[1],tick(lp1[0],x));const r=tick(hp1[1],tick(hp1[0],x));
        l=tick(apL[1],tick(apL[0],l))+tick(apH[1],tick(apH[0],l));/* LR4 allpass at f2 keeps the low band in phase with mid + high */
        const m=tick(lp2[1],tick(lp2[0],r)),h=tick(hp2[1],tick(hp2[0],r));
        lo[i]=l;mi[i]=m;hi[i]=h;drySum[i]=l+m+h}
      return [lo,mi,hi,drySum]});
    const keys=[
      ['lowThresholdDb','lowRatio','lowAttackMs','lowReleaseMs','lowGainDb'],
      ['midThresholdDb','midRatio','midAttackMs','midReleaseMs','midGainDb'],
      ['highThresholdDb','highRatio','highAttackMs','highReleaseMs','highGainDb']
    ],red=[0,0,0];
    for(let b=0;b<3;b++){
      if(bypass[b])continue;
      let env=0,g=1,lastAtMs=-1,lastRlMs=-1,at=0,rl=0;const [tk,rk,ak,rlk,gk]=keys[b];
      for(let i=0;i<n;i++){const frame=start+i;let pk=0;for(const bd of bands)pk=Math.max(pk,Math.abs(bd[b][i]));
        const am=ev[ak](frame),rm=ev[rlk](frame);if(am!==lastAtMs){lastAtMs=am;at=Math.exp(-1/(sr*am/1000))}if(rm!==lastRlMs){lastRlMs=rm;rl=Math.exp(-1/(sr*rm/1000))}
        env=pk>env?pk+(env-pk)*at:pk+(env-pk)*rl;
        const over=toDb(env)-ev[tk](frame),knee=6,slope=1/ev[rk](frame)-1;let r=0;if(over>knee/2)r=slope*over;else if(over>-knee/2)r=slope*Math.pow(over+knee/2,2)/(2*knee);
        g=db(r);red[b]=Math.max(red[b],-r);const k=g*db(ev[gk](frame));for(const bd of bands)bd[b][i]*=k}
    }
    data.forEach((ch,c)=>{const [lo,mi,hi,drySum]=bands[c];
      for(let i=0;i<n;i++){
        const wetSum=solo===1?lo[i]:solo===2?mi[i]:solo===3?hi[i]:(lo[i]+mi[i]+hi[i]);
        const w=ev.wet?ev.wet(start+i):1;
        ch[i]=w>=1?wetSum:drySum[i]+(wetSum-drySum[i])*w;
      }
    });
    return {maxReductionDb:red.map(v=>+v.toFixed(2)),...(solo>0?{soloBand:solo}:{})};
  }
  /* ---- Character ---- */
  function bitcrusher(data,node,ev,start,ctx){
    const sr=ctx.sampleRate;data.forEach(ch=>{let acc=1,hold=0;for(let i=0;i<ch.length;i++){const frame=start+i,x=ch[i];acc+=ev.rateHz(frame)/sr;if(acc>=1){acc-=Math.floor(acc);hold=x}
      const lv=Math.pow(2,ev.bits(frame)-1),y=clamp(Math.round(hold*lv)/lv,-1,1),w=ev.wet(frame);ch[i]=x+(y-x)*w}})
  }
  function ringMod(data,node,ev,start,ctx){
    const sr=ctx.sampleRate;let ph=0;for(let i=0;i<data[0].length;i++){const frame=start+i,m=Math.sin(ph),w=ev.wet(frame);for(const ch of data){const x=ch[i];ch[i]=x+(x*m-x)*w}ph=(ph+TAU*ev.frequencyHz(frame)/sr)%TAU}
  }
  /* Frequency shifter: IIR Hilbert pair (two 4-stage all-pass chains, ~90° over 20 Hz – 20 kHz), single-sideband modulation */
  const HA=[0.6923878,0.9360654322959,0.9882295226860,0.9987488452737],HB=[0.4021921162426,0.8561710882420,0.9722909545651,0.9952884791278];
  function hilbertChain(coefs){const st=coefs.map(c=>({a:c*c,x1:0,x2:0,y1:0,y2:0}));return x=>{for(const s of st){const y=s.a*(x+s.y2)-s.x2;s.x2=s.x1;s.x1=x;s.y2=s.y1;s.y1=y;x=y}return x}}
  function freqShift(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,chains=data.map(()=>({a:hilbertChain(HA),b:hilbertChain(HB),d:0}));let ph=0;
    for(let i=0;i<data[0].length;i++){const frame=start+i,w=ev.wet(frame),co=Math.cos(ph),si=Math.sin(ph);
      data.forEach((ch,c)=>{const h=chains[c],x=ch[i],reNow=h.a(x),im=h.b(x),re=h.d;h.d=reNow;const y=re*co+im*si;ch[i]=x+(y-x)*w});
      ph=(ph+TAU*ev.shiftHz(frame)/sr)%TAU}
  }
  function vibrato(data,node,ev,start,ctx){
    const sr=ctx.sampleRate;data.forEach(ch=>{const src=Float64Array.from(ch),L=src.length,at=k=>src[k<0?0:k>=L?L-1:k];let ph=0;
      for(let i=0;i<L;i++){const frame=start+i,rate=Math.max(0.05,ev.rateHz(frame)),r=Math.pow(2,ev.depthCents(frame)/1200),D=(r-1)/(TAU*rate)*sr,pos=i+D*Math.sin(ph),k=Math.floor(pos),t=pos-k;
        const p0=at(k-1),p1=at(k),p2=at(k+1),p3=at(k+2);ch[i]=p1+0.5*t*(p2-p0+t*(2*p0-5*p1+4*p2-p3+t*(3*(p1-p2)+p3-p0)));ph=(ph+TAU*rate/sr)%TAU}})
  }
  function autoPan(data,node,ev,start,ctx){
    const sr=ctx.sampleRate,hasShape=typeof ev.shape==='function';let ph=0;
    for(let i=0;i<data[0].length;i++){const frame=start+i,sh=hasShape?ev.shape(frame):0,s=Math.sin(ph);
      let wv=s;
      if(sh>1e-6){const u=((ph/TAU)%1+1)%1,tri=u<0.25?4*u:u<0.75?2-4*u:4*u-4;if(sh<=0.5)wv=s+(tri-s)*(sh*2);else{const sq=Math.tanh(s*14)/Math.tanh(14);wv=tri+(sq-tri)*((sh-0.5)*2)}}
      const p=ev.depth(frame)*wv,a=(p+1)*Math.PI/4,gl=Math.cos(a)*Math.SQRT2,gr=Math.sin(a)*Math.SQRT2;
      data.forEach((ch,k)=>{ch[i]*=ctx.indices[k]===0?gl:gr});ph=(ph+TAU*ev.rateHz(frame)/sr)%TAU}
  }
  const UTILITY_MODES=['Mono sum (L+R)/2','Swap L ↔ R','Side only (L−R)/2','Invert polarity L','Invert polarity R','Left to both','Right to both','Encode L/R → M/S','Decode M/S → L/R'];
  function channelUtility(data,node,ev,start,ctx){
    const mode=Math.round(node.params.mode),n=data[0].length,pos=new Map(ctx.indices.map((c,k)=>[c,k]));
    const get=(c,i)=>pos.has(c)?data[pos.get(c)][i]:ctx.read(c,start+i);
    for(let i=0;i<n;i++){const l=get(0,i),r=get(1,i);let L=l,R=r;
      switch(mode){case 0:L=R=(l+r)*0.5;break;case 1:L=r;R=l;break;case 2:L=(l-r)*0.5;R=-L;break;case 3:L=-l;break;case 4:R=-r;break;case 5:R=l;break;case 6:L=r;break;case 7:L=(l+r)*0.5;R=(l-r)*0.5;break;case 8:L=l+r;R=l-r;break}
      if(pos.has(0))data[pos.get(0)][i]=L;if(pos.has(1))data[pos.get(1)][i]=R}
  }
  const PROCESSORS={declick,declip,denoise,dehum,deess,exciter,bassEnhancer,transientShaper,multibandCompressor:multiband,bitcrusher,ringMod,freqShift,vibrato,autoPan,channelUtility};
  function has(type){return Object.prototype.hasOwnProperty.call(PROCESSORS,type)}
  function neutral(node,count,isConstant){
    switch(node.type){
      case 'denoise':return isConstant(node,'reductionDb',0);
      case 'dehum':case 'bitcrusher':case 'ringMod':return isConstant(node,'wet',0);
      case 'deess':return isConstant(node,'rangeDb',0)&&Math.round(node.params.output||0)===0;
      case 'exciter':case 'bassEnhancer':return isConstant(node,'amount',0)&&Math.round(node.params.output||0)===0;
      case 'transientShaper':return isConstant(node,'attackDb',0)&&isConstant(node,'sustainDb',0);
      case 'multibandCompressor':return isConstant(node,'wet',0)||(Math.round(node.params.soloBand||0)===0&&[['low','lowBypass'],['mid','midBypass'],['high','highBypass']].every(([p,bp])=>Math.round(node.params[bp]||0)===1||(isConstant(node,p+'Ratio',1)&&isConstant(node,p+'GainDb',0))));
      case 'freqShift':return isConstant(node,'wet',0)||isConstant(node,'shiftHz',0);
      case 'vibrato':return isConstant(node,'depthCents',0);
      case 'autoPan':return count<2||isConstant(node,'depth',0);
      case 'channelUtility':return count<2;
      default:return false;
    }
  }
  function process(type,data,node,ev,start,ctx){const r=PROCESSORS[type](data,node,ev,start,ctx);return r&&typeof r==='object'?r:undefined}
  /* ---- Diagnosis (Analyze): what needs repair? Reads only. ---- */
  function diagnose(channels,sampleRate,range){
    const from=Math.max(0,range?.start|0),to=Math.min(channels[0].length,range?.end??channels[0].length),lim=Math.min(to,from+Math.round(sampleRate*30)),L=lim-from,report={clipRuns:0,clicks:0,hum:null,noiseFloorDb:null,seconds:+(L/sampleRate).toFixed(2)};
    if(L<64)return report;
    for(const ch of channels){let peak=0;for(let i=from;i<lim;i++)peak=Math.max(peak,Math.abs(ch[i]));if(peak>0.05)report.clipRuns+=plateaus(ch,from,lim,peak).runs;
      const seg=Float64Array.from(ch.subarray(from,lim));report.clicks+=detectClicks(seg,L,sampleRate,0.45,Math.round(sampleRate*0.004)).regions.length}
    const mono=i=>{let s=0;for(const ch of channels)s+=ch[from+i];return s/channels.length};
    try{const h=detectHum(mono,L,sampleRate,false);if(h.strength>8)report.hum={hz:h.hz,strengthDb:h.strength}}catch{}
    const blk=Math.round(sampleRate*0.05),levels=[];for(let p=0;p+blk<=L;p+=blk){let s=0;for(let i=0;i<blk;i++){const v=mono(p+i);s+=v*v}levels.push(10*Math.log10(s/blk+1e-20))}
    if(levels.length>=4){levels.sort((a,b)=>a-b);report.noiseFloorDb=+levels[Math.floor(levels.length*0.1)].toFixed(1)}
    return report;
  }
  return {types:Object.keys(PROCESSORS),has,neutral,process,noiseProfile,diagnose,detectHum,utilityModes:UTILITY_MODES};
}
const api=createWaveRepair();
global.__XenWaveRepairDSP=Object.freeze({...api,factory:createWaveRepair,workerSource(){return 'globalThis.__XenWaveRepairDSP={factory:('+createWaveRepair.toString()+')};'}});
})(typeof window!=='undefined'?window:globalThis);
