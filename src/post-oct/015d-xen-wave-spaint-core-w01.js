
/* SPECTRAL-PAINT-01 · Kern (Stufe 0 + 1 der Claude-Variante, docs/PLAN_SPECTRAL-PAINT_CLAUDE.md).
   Reine Funktionen ohne DOM: läuft identisch im Web Worker (Quelltext per toString) und in Node-Tests.
   - STFT N 2048, Hop 512 (75 %), periodisches Hann als Analyse- UND Synthesefenster, Normierung pro Sample durch Σw²:
     ohne Bearbeitung kommt das Signal exakt wieder heraus (Float32-Genauigkeit, < −100 dB).
   - L und R in EINER komplexen FFT (z = L + iR), ebenso die Rücktransformation.
   - Bearbeitungsfelder je Kanal auf (Frames × 256 log-Zeilen, 30 Hz … maxHz = dieselbe Abbildung wie die Spektralansicht):
     gain (linear, 1 = unverändert) und dy (Verschiebung in log-Einheiten 0…1 der Achse; Inhalt bei u−dy erscheint bei u).
   - Phase-Warp: verschobene Bins lesen den Betrag aus dem Quellbin, die Phase wird fortgeschrieben mit
     Hop · r · ω_inst(Quelle) (r = Ziel-/Quellfrequenz), Peak-Locking (Laroche–Dolson) hält Obertöne zusammen.
     Unverschobene Bins: Original × gain (exakt). L+R-Kopplung: R-Phase = L-Ausgabephase + ursprüngliche IPD.
   - Frames, deren Fenster über die Sitzungsgrenzen ragen, bleiben unbearbeitet, danach laufen die Felder über 2 Frames
     ein: an den Rändern ist das Ergebnis bitgenau das Original (klickfrei, kein Überblenden nötig). */
(function(root){'use strict';
function makeSpectralPaintCore(){
 const N=2048,LOG2N=11,HOP=512,K=N/2+1,ROWS=256,MIN_HZ=30,TAPER=2,TAU=2*Math.PI;
 const clamp=(x,a,b)=>x<a?a:x>b?b:x;
 const rev=new Uint16Array(N),cosT=new Float64Array(N/2),sinT=new Float64Array(N/2),win=new Float64Array(N);
 for(let i=0;i<N;i++){let r=0;for(let b=0;b<LOG2N;b++)r|=((i>>b)&1)<<(LOG2N-1-b);rev[i]=r;win[i]=.5-.5*Math.cos(TAU*i/N)}
 for(let i=0;i<N/2;i++){cosT[i]=Math.cos(-TAU*i/N);sinT[i]=Math.sin(-TAU*i/N)}
 const re=new Float64Array(N),im=new Float64Array(N);
 function fft(){
  for(let i=0;i<N;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let size=2;size<=N;size<<=1){
   const half=size>>1,step=N/size;
   for(let s=0;s<N;s+=size)for(let k=0;k<half;k++){
    const c=cosT[k*step],sn=sinT[k*step],a=s+k,b=a+half,tr=re[b]*c-im[b]*sn,ti=re[b]*sn+im[b]*c;
    re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;
   }
  }
 }
 const maxHz=sr=>Math.min(20000,sr/2*.98);
 /** frequency axis shared with the Spectrum view: u = 0 at 30 Hz, 1 at maxHz */
 function axis(sr){
  const top=maxHz(sr),span=Math.log(top/MIN_HZ),binHz=sr/N,u=new Float64Array(K),row=new Float64Array(K);
  for(let k=0;k<K;k++){u[k]=k?Math.log(k*binHz/MIN_HZ)/span:-Infinity;row[k]=clamp(u[k],0,1)*(ROWS-1)}
  return {top,span,binHz,u,row};
 }
 const uToHz=(u,sr)=>MIN_HZ*Math.exp(u*Math.log(maxHz(sr)/MIN_HZ));
 const hzToU=(hz,sr)=>Math.log(hz/MIN_HZ)/Math.log(maxHz(sr)/MIN_HZ);
 /** session layout for [a,b): frame m covers [first + m·HOP, … + N) */
 function layout(a,b){
  const first=a-N,frames=Math.ceil((b-first)/HOP)+1,inFirst=Math.ceil((a-first)/HOP),inLast=Math.floor((b-N-first)/HOP);
  return {a,b,first,frames,inFirst,inLast};
 }
 /** 0 … 1 edit strength of frame m (0 where the window reaches outside the session) */
 function taper(lay,m){if(m<lay.inFirst||m>lay.inLast)return 0;return clamp(Math.min(m-lay.inFirst+1,lay.inLast-m+1)/(TAPER+1),0,1)}
 const frameCentre=(lay,m)=>lay.first+m*HOP+N/2;
 /** analysis of the session. excerpt = {start (absolute sample), channels:[Float32Array]} must contain [a−N, b+N] where the file has it */
 function analyze(excerpt,sampleRate,a,b){
  const lay=layout(a,b),M=lay.frames,chans=excerpt.channels,C=Math.min(2,chans.length),off=excerpt.start,len=chans[0].length;
  const spec=[];for(let c=0;c<C;c++)spec.push({re:new Float32Array(M*K),im:new Float32Array(M*K)});
  const L=chans[0],R=C>1?chans[1]:null;
  for(let m=0;m<M;m++){
   const s0=lay.first+m*HOP-off;
   for(let i=0;i<N;i++){const t=s0+i,ok=t>=0&&t<len;re[i]=ok?L[t]*win[i]:0;im[i]=ok&&R?R[t]*win[i]:0}
   fft();
   const o=m*K,sl=spec[0];
   for(let k=0;k<K;k++){
    const j=(N-k)&(N-1),zr=re[k],zi=im[k],wr=re[j],wi=im[j];
    sl.re[o+k]=(zr+wr)/2;sl.im[o+k]=(zi-wi)/2;
    if(R){spec[1].re[o+k]=(zi+wi)/2;spec[1].im[o+k]=-(zr-wr)/2}
   }
  }
  return {N,HOP,K,ROWS,sampleRate,a,b,lay,channels:C,spec};
 }
 function createFields(an){const n=an.lay.frames*ROWS,out={gain:[],dy:[]};for(let c=0;c<an.channels;c++){const g=new Float32Array(n);g.fill(1);out.gain.push(g);out.dy.push(new Float32Array(n))}return out}
 const wrap=x=>x-TAU*Math.round(x/TAU);
 /** resynthesis of the session with the edit fields → {channels:[Float32Array(b−a)], peak, nonFinite} */
 function render(an,fields,opts={}){
  const {lay,spec,channels:C,sampleRate:sr}=an,M=lay.frames,len=an.b-an.a,ax=axis(sr);
  const ipd=!!opts.ipdLock&&C===2;
  const acc=[];for(let c=0;c<C;c++)acc.push(new Float64Array(len));const wsum=new Float64Array(len);
  // per channel state of the warped bins
  const st=[];for(let c=0;c<C;c++)st.push({ph:new Float64Array(K),warped:new Uint8Array(K),was:new Uint8Array(K),mag:new Float64Array(K),om:new Float64Array(K),src:new Int32Array(K),yr:new Float64Array(K),yi:new Float64Array(K),de:new Float64Array(K),ge:new Float64Array(K),
   argNow:new Float64Array(K),argPrev:new Float64Array(K),haveNow:-1,havePrev:-1});
  // source phases of a whole frame, computed once per frame and channel when a warp needs them (the previous frame is kept)
  const phases=(S,s,m)=>{
   if(S.haveNow===m)return;
   if(S.haveNow===m-1&&m>0){const t=S.argPrev;S.argPrev=S.argNow;S.argNow=t;S.havePrev=m-1}
   else if(m>0&&S.havePrev!==m-1){const o=(m-1)*K;for(let k=0;k<K;k++)S.argPrev[k]=Math.atan2(s.im[o+k],s.re[o+k]);S.havePrev=m-1}
   const o=m*K;for(let k=0;k<K;k++)S.argNow[k]=Math.atan2(s.im[o+k],s.re[o+k]);S.haveNow=m;
  };
  for(let m=0;m<M;m++){
   const tau=taper(lay,m),o=m*K,fo=m*ROWS;
   for(let c=0;c<C;c++){
    const s=spec[c],S=st[c],g=fields.gain[c],dy=fields.dy[c];
    S.was.set(S.warped);S.warped.fill(0);
    for(let k=0;k<K;k++){
     let ge=1,de=0;
     if(tau>0){
      const rp=ax.row[k],r0=rp|0,r1=r0<ROWS-1?r0+1:r0,fr=rp-r0;
      ge=1+((g[fo+r0]*(1-fr)+g[fo+r1]*fr)-1)*tau;
      if(ax.u[k]>=0)de=(dy[fo+r0]*(1-fr)+dy[fo+r1]*fr)*tau;
     }
     S.de[k]=de;S.ge[k]=ge;
     if(Math.abs(de)<1e-6){S.yr[k]=s.re[o+k]*ge;S.yi[k]=s.im[o+k]*ge;continue}
     // backward warp: target bin k reads the source frequency fs (log shift by de)
     const ks=k*Math.exp(-de*ax.span);
     S.warped[k]=1;phases(S,s,m);
     if(ks<1||ks>=K-2){S.mag[k]=0;S.om[k]=TAU*k/N;S.src[k]=-1;continue}
     const j0=ks|0,fr=ks-j0,r0=s.re[o+j0],i0=s.im[o+j0],r1=s.re[o+j0+1],i1=s.im[o+j0+1];
     S.mag[k]=(Math.sqrt(r0*r0+i0*i0)*(1-fr)+Math.sqrt(r1*r1+i1*i1)*fr)*ge;
     const j=Math.round(ks);
     let omega=TAU*j/N;
     if(m>0)omega+=wrap(S.argNow[j]-S.argPrev[j]-HOP*TAU*j/N)/HOP;
     S.om[k]=omega*(k/ks);S.src[k]=j;
    }
    // peak-locked phase for the warped runs
    let k=0;
    while(k<K){
     if(!S.warped[k]){k++;continue}
     let e=k;while(e+1<K&&S.warped[e+1])e++;
     const peaks=[];
     for(let q=k;q<=e;q++){const l=q>k?S.mag[q-1]:-1,r=q<e?S.mag[q+1]:-1;if(S.mag[q]>0&&S.mag[q]>=l&&S.mag[q]>r)peaks.push(q)}
     const prevPhase=q=>S.was[q]?S.ph[q]:(m>0?S.argPrev[q]:0);
     const advance=q=>m>0?wrap(prevPhase(q)+HOP*S.om[q]):(S.src[q]>=0?S.argNow[S.src[q]]:0);/* kept within ±π: cos/sin of ever-growing phases get slow */
     if(!peaks.length){for(let q=k;q<=e;q++)S.ph[q]=advance(q)}
     else{
      // region of a peak ends at the smallest magnitude before the next peak
      const bound=[];for(let i=0;i+1<peaks.length;i++){let lo=peaks[i];for(let t=peaks[i];t<=peaks[i+1];t++)if(S.mag[t]<S.mag[lo])lo=t;bound.push(lo)}
      for(const p of peaks)S.ph[p]=advance(p);
      /* Laroche–Dolson region shift: every bin of a peak's region takes magnitude AND phase relation from the source bin at the SAME
         offset from the source peak. The window kernel of a partial keeps its shape (exact partial levels, no lobe stretching), and the
         source's vertical phase relations survive (transients stay sharp). Exact frequency comes from the peak's phase advance. */
      const o=m*K,mag=j=>{const r=s.re[o+j],i=s.im[o+j];return Math.sqrt(r*r+i*i)};
      let pi=0;
      for(let q=k;q<=e;q++){
       while(pi<bound.length&&q>bound[pi])pi++;
       const p=peaks[pi],jp=S.src[p];
       if(jp<0){if(q!==p)S.ph[q]=advance(q);continue}
       const js=jp+(q-p);
       if(js<1||js>=K-1){S.mag[q]=0;S.ph[q]=S.ph[p];S.src[q]=-1;continue}
       S.mag[q]=mag(js)*S.ge[q];S.src[q]=js;
       if(q!==p)S.ph[q]=S.ph[p]+(S.argNow[js]-S.argNow[jp]);
      }
     }
     k=e+1;
    }
    if(ipd&&c===1){
     // L+R: keep the original phase difference between the channels in the warped bins both channels share
     const SL=st[0];
     for(let q=0;q<K;q++)if(S.warped[q]&&SL.warped[q]&&Math.abs(S.de[q]-SL.de[q])<1e-7&&S.src[q]>=0)S.ph[q]=SL.ph[q]+(S.argNow[S.src[q]]-SL.argNow[S.src[q]]);
    }
    for(let q=0;q<K;q++)if(S.warped[q]){S.yr[q]=S.mag[q]*Math.cos(S.ph[q]);S.yi[q]=S.mag[q]*Math.sin(S.ph[q])}
    S.yi[0]=0;S.yi[K-1]=0;
   }
   // one inverse FFT for L+R: Z = YL + i·YR (Hermitian halves), ifft = conj(fft(conj Z))/N
   const YL=st[0],YR=C>1?st[1]:null;
   for(let k=0;k<K;k++){
    const lr=YL.yr[k],li=YL.yi[k],rr=YR?YR.yr[k]:0,ri=YR?YR.yi[k]:0;
    re[k]=lr-ri;im[k]=-(li+rr);
    if(k>0&&k<N/2){re[N-k]=lr+ri;im[N-k]=-(rr-li)}
   }
   fft();
   const s0=lay.first+m*HOP-an.a;
   for(let i=0;i<N;i++){
    const t=s0+i;if(t<0||t>=len)continue;
    const w=win[i];acc[0][t]+=re[i]/N*w;if(C>1)acc[1][t]+=-im[i]/N*w;wsum[t]+=w*w;
   }
  }
  let peak=0,nonFinite=0;
  const out=acc.map(a=>{const y=new Float32Array(len);for(let t=0;t<len;t++){let v=wsum[t]>1e-12?a[t]/wsum[t]:0;if(!Number.isFinite(v)){v=0;nonFinite++}y[t]=v;const av=v<0?-v:v;if(av>peak)peak=av}return y});
  return {channels:out,peak,nonFinite};
 }
 return Object.freeze({N,HOP,K,ROWS,MIN_HZ,TAPER,maxHz,axis,uToHz,hzToU,layout,taper,frameCentre,analyze,createFields,render});
}
root.__XenSpectralPaintCore=makeSpectralPaintCore();
root.__XenSpectralPaintCoreSource=makeSpectralPaintCore.toString();
})(typeof window!=='undefined'?window:globalThis);
