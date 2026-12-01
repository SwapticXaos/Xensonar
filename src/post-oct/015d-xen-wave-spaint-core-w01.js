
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
function makeSpectralPaintCore(){
 const N=2048,LOG2N=11,HOP=512,K=N/2+1,ROWS=512,MIN_HZ=30,TAPER=2,TAU=2*Math.PI,LOBE=4;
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
 function createFields(an){const n=an.lay.frames*ROWS,out={gain:[],dy:[],dx:[]};for(let c=0;c<an.channels;c++){const g=new Float32Array(n);g.fill(1);out.gain.push(g);out.dy.push(new Float32Array(n));out.dx.push(new Float32Array(n))}return out}
 const wrap=x=>x-TAU*Math.round(x/TAU);
 /** resynthesis of the session with the edit fields → {channels:[Float32Array(b−a)], peak, nonFinite} */
 function render(an,fields,opts={}){
  const {lay,spec,channels:C,sampleRate:sr}=an,M=lay.frames,len=an.b-an.a,ax=axis(sr);
  const ipd=!!opts.ipdLock&&C===2;
  const acc=[];for(let c=0;c<C;c++)acc.push(new Float64Array(len));const wsum=new Float64Array(len);
  // per channel state of the warped bins (sf = source frame of the bin: time morph reads another frame)
  const st=[];for(let c=0;c<C;c++)st.push({ph:new Float64Array(K),warped:new Uint8Array(K),was:new Uint8Array(K),mag:new Float64Array(K),om:new Float64Array(K),src:new Int32Array(K),sf:new Int32Array(K),yr:new Float64Array(K),yi:new Float64Array(K),de:new Float64Array(K),dt:new Float64Array(K),ge:new Float64Array(K),os:new Float64Array(K),ks:new Float64Array(K),
   argNow:new Float64Array(K),argPrev:new Float64Array(K),haveNow:-1,havePrev:-1});
  // source phases of a whole frame, computed once per frame and channel when a warp needs them (the previous frame is kept)
  const phases=(S,s,m)=>{
   if(S.haveNow===m)return;
   if(S.haveNow===m-1&&m>0){const t=S.argPrev;S.argPrev=S.argNow;S.argNow=t;S.havePrev=m-1}
   else if(m>0&&S.havePrev!==m-1){const o=(m-1)*K;for(let k=0;k<K;k++)S.argPrev[k]=Math.atan2(s.im[o+k],s.re[o+k]);S.havePrev=m-1}
   const o=m*K;for(let k=0;k<K;k++)S.argNow[k]=Math.atan2(s.im[o+k],s.re[o+k]);S.haveNow=m;
  };
  const hasDx=!!fields.dx;
  /* Painterly: the same warped magnitudes, but in the edited frames the phase is re-negotiated by Fast Griffin-Lim, warm-started from the
     Phase-Warp result (as in the Gemini variant) — consistency over precision: softer attacks, a smoother, floating texture. */
  const painterly=opts.engine==='painterly',edited=painterly?new Map():null;
  for(let m=0;m<M;m++){
   const tau=taper(lay,m),fo=m*ROWS;let frameEdited=false;
   for(let c=0;c<C;c++){
    const s=spec[c],S=st[c],g=fields.gain[c],dy=fields.dy[c],dx=hasDx?fields.dx[c]:null;
    // phase / magnitude of any source frame (the current and previous one come from the per-frame cache)
    const argAt=(f,j)=>f===m?S.argNow[j]:f===m-1?S.argPrev[j]:Math.atan2(s.im[f*K+j],s.re[f*K+j]);
    const magAt=(f,j)=>{const r=s.re[f*K+j],i=s.im[f*K+j];return Math.sqrt(r*r+i*i)};
    S.was.set(S.warped);S.warped.fill(0);
    for(let k=0;k<K;k++){
     let ge=1,de=0,dt=0;
     if(tau>0){
      const rp=ax.row[k],r0=rp|0,r1=r0<ROWS-1?r0+1:r0,fr=rp-r0;
      ge=1+((g[fo+r0]*(1-fr)+g[fo+r1]*fr)-1)*tau;
      if(ax.u[k]>=0){de=(dy[fo+r0]*(1-fr)+dy[fo+r1]*fr)*tau;if(dx)dt=(dx[fo+r0]*(1-fr)+dx[fo+r1]*fr)*tau}
     }
     S.de[k]=de;S.dt[k]=dt;S.ge[k]=ge;if(ge!==1)frameEdited=true;
     if(Math.abs(de)<1e-6&&Math.abs(dt)<1e-3){S.yr[k]=s.re[m*K+k]*ge;S.yi[k]=s.im[m*K+k]*ge;continue}
     // backward warp: target (m, k) reads source frame m − dt and source frequency k·e^(−de·span)
     const ks=k*Math.exp(-de*ax.span),sf=clamp(Math.round(m-dt),0,M-1);
     S.warped[k]=1;S.sf[k]=sf;S.ks[k]=ks;phases(S,s,m);frameEdited=true;
     if(ks<1||ks>=K-2){S.mag[k]=0;S.om[k]=TAU*k/N;S.src[k]=-1;continue}
     const j0=ks|0,fr=ks-j0;
     S.mag[k]=(magAt(sf,j0)*(1-fr)+magAt(sf,j0+1)*fr)*ge;
     const j=Math.round(ks);
     let omega=TAU*j/N;
     if(sf>0)omega+=wrap(argAt(sf,j)-argAt(sf-1,j)-HOP*TAU*j/N)/HOP;
     S.om[k]=omega*(k/ks);S.os[k]=omega;S.src[k]=j;
    }
    // peak-locked phase for the warped runs
    let k=0;
    while(k<K){
     if(!S.warped[k]){k++;continue}
     let e=k;while(e+1<K&&S.warped[e+1])e++;
     const peaks=[];
     /* a peak counts only if its SOURCE bin is a real partial: a local maximum over ±2 bins and at most 20 dB below the strongest bin within
        ±6 — when a spread stretches the spectrum, the window's side lobes would otherwise become peaks of their own (ghost partials) */
     /* the source partial is searched over the whole source span this target bin covers (a downward shift squeezes several source
        bins into one target bin); the peak then sits on it exactly: region, phase relations and frequency all come from that bin */
     const realPeak=q=>{let j=S.src[q];if(j<0)return true;const f=S.sf[q];
      const h=Math.max(1,Math.ceil(Math.abs((q+1<=e?S.ks[q+1]:S.ks[q]+1)-(q-1>=k?S.ks[q-1]:S.ks[q]-1))/2));
      for(let d=-h;d<=h;d++){const jj=S.src[q]+d;if(jj>=1&&jj<K-1&&magAt(f,jj)>magAt(f,j))j=jj}
      const v=magAt(f,j);let top=v;
      for(let d=-6;d<=6;d++){const jj=j+d;if(jj<1||jj>=K-1||!d)continue;const w=magAt(f,jj);if(Math.abs(d)<=2&&w>v)return false;if(w>top)top=w}
      if(v<top*.1)return false;
      if(j!==S.src[q]){S.src[q]=j;let om=TAU*j/N;if(f>0)om+=wrap(argAt(f,j)-argAt(f-1,j)-HOP*TAU*j/N)/HOP;S.os[q]=om;S.om[q]=om*(q/Math.max(1e-9,S.ks[q]))}
      return true};
     for(let q=k;q<=e;q++){const l=q>k?S.mag[q-1]:-1,r=q<e?S.mag[q+1]:-1;if(S.mag[q]>0&&S.mag[q]>=l&&S.mag[q]>r&&realPeak(q))peaks.push(q)}
     const prevPhase=q=>S.was[q]?S.ph[q]:(m>0?S.argPrev[q]:0);
     /* the output phase runs on with the SOURCE frequency (× frequency ratio), wherever the source frame is read: a phase-vocoder time warp */
     const advance=q=>m>0?wrap(prevPhase(q)+HOP*S.om[q]):(S.src[q]>=0?argAt(S.sf[q],S.src[q]):0);/* kept within ±π: cos/sin of ever-growing phases get slow */
     if(!peaks.length){for(let q=k;q<=e;q++)S.ph[q]=advance(q)}
     else{
      // region of a peak ends at the smallest magnitude before the next peak
      const bound=[];for(let i=0;i+1<peaks.length;i++){let lo=peaks[i];for(let t=peaks[i];t<=peaks[i+1];t++)if(S.mag[t]<S.mag[lo])lo=t;bound.push(lo)}
      /* the frequency a partial runs at in the target: its measured source frequency carried FORWARD through the displacement field
         (u_t = u_s + dy(u_t), fixed-point). With a non-uniform field (Expand / Pinch / Shear) the ratio at the peak BIN is not the
         ratio at the partial: a partial at the fixed point of a spread would drift by a few Hz against its untouched neighbours. */
      for(const p of peaks){
       const bs=S.os[p]*N/TAU;
       if(S.src[p]>=0&&bs>0&&bs*ax.binHz>MIN_HZ){
        const us=Math.log(bs*ax.binHz/MIN_HZ)/ax.span;let ut=us+S.de[p];
        for(let it=0;it<24;it++){const kb=clamp(Math.exp(ut*ax.span)*MIN_HZ/ax.binHz,0,K-1.001),k0=kb|0,f=kb-k0,nu=us+S.de[k0]*(1-f)+S.de[k0+1]*f;if(Math.abs(nu-ut)<1e-7){ut=nu;break}ut=nu}
        S.om[p]=TAU*Math.exp(ut*ax.span)*MIN_HZ/ax.binHz/N;
       }
       S.ph[p]=advance(p);
      }
      /* Laroche–Dolson region shift: every bin of a peak's region takes magnitude AND phase relation from the source bin at the SAME
         offset from the source peak (in the peak's source frame). The window kernel of a partial keeps its shape (exact partial levels,
         no lobe stretching), and the source's vertical phase relations survive (transients stay sharp). The exact frequency comes from
         the peak's phase advance. */
      const regions=new Map(),srcRegion=(p,j,f)=>{let r=regions.get(p);if(r)return r;let lo=j,hi=j;while(lo>1&&magAt(f,lo-1)<=magAt(f,lo))lo--;while(hi<K-2&&magAt(f,hi+1)<=magAt(f,hi))hi++;r=[lo,hi];regions.set(p,r);return r};
      let pi=0;
      for(let q=k;q<=e;q++){
       while(pi<bound.length&&q>bound[pi])pi++;
       const p=peaks[pi],jp=S.src[p],fp=S.sf[p];
       if(jp<0){if(q!==p)S.ph[q]=advance(q);continue}
       /* the shape is copied 1:1 around the peak — exact for shifts, keeps transients (one broad source region) sharp — but only within
          the peak's SOURCE region (down to the valleys on either side). Where a spread opens a gap wider than that, the bin keeps its own
          warped magnitude and phase advance instead of copying the NEIGHBOUR partial's lobe into the gap (ghost partials). */
       const js=jp+(q-p);
       if(Math.abs(q-p)>LOBE){const rg=srcRegion(p,jp,fp);if(js<rg[0]||js>rg[1]){S.ph[q]=advance(q);continue}}
       if(js<1||js>=K-1){S.mag[q]=0;S.ph[q]=S.ph[p];S.src[q]=-1;continue}
       S.mag[q]=magAt(fp,js)*S.ge[q];S.src[q]=js;S.sf[q]=fp;
       if(q!==p)S.ph[q]=S.ph[p]+(argAt(fp,js)-argAt(fp,jp));
      }
     }
     k=e+1;
    }
    if(ipd&&c===1){
     // L+R: keep the original phase difference between the channels in the warped bins both channels share
     const SL=st[0],sl=spec[0],argL=(f,j)=>f===m?SL.argNow[j]:f===m-1?SL.argPrev[j]:Math.atan2(sl.im[f*K+j],sl.re[f*K+j]);
     for(let q=0;q<K;q++)if(S.warped[q]&&SL.warped[q]&&Math.abs(S.de[q]-SL.de[q])<1e-7&&Math.abs(S.dt[q]-SL.dt[q])<1e-6&&S.src[q]>=0){if(SL.haveNow!==m)phases(SL,sl,m);S.ph[q]=SL.ph[q]+(argAt(S.sf[q],S.src[q])-argL(S.sf[q],S.src[q]))}
    }
    for(let q=0;q<K;q++)if(S.warped[q]){S.yr[q]=S.mag[q]*Math.cos(S.ph[q]);S.yi[q]=S.mag[q]*Math.sin(S.ph[q])}
    S.yi[0]=0;S.yi[K-1]=0;
   }
   if(painterly&&frameEdited){
    // target = the warped magnitude, start = the Phase-Warp spectrum itself (resolved by Griffin-Lim below)
    const fr={mag:[],y:[]};
    for(let c=0;c<C;c++){const S=st[c],mg=new Float32Array(K);for(let k=0;k<K;k++)mg[k]=Math.hypot(S.yr[k],S.yi[k]);fr.mag.push(mg);fr.y.push({yr:Float32Array.from(S.yr),yi:Float32Array.from(S.yi)})}
    edited.set(m,fr);
   }
   if(painterly)continue;/* painterly: OLA happens after the Griffin-Lim pass */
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
  if(painterly)griffinLim(an,edited,acc,wsum,opts.iterations??12);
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
 function griffinLim(an,edited,acc,wsum,iterations){
  const {lay,spec,channels:C}=an,M=lay.frames,Lf=(M-1)*HOP+N,origin=lay.first,ALPHA=.82;
  // un-normalised OLA of ALL frames (original where untouched) and the window-square sum
  const sig=[];for(let c=0;c<C;c++)sig.push(new Float64Array(Lf));const ws=new Float64Array(Lf);
  const contrib=new Map();
  for(let m=0;m<M;m++){
   const fr=edited.get(m);
   const yl=fr?fr.y[0]:{yr:spec[0].re.subarray(m*K,(m+1)*K),yi:spec[0].im.subarray(m*K,(m+1)*K)},yr=C>1?(fr?fr.y[1]:{yr:spec[1].re.subarray(m*K,(m+1)*K),yi:spec[1].im.subarray(m*K,(m+1)*K)}):null;
   ifftPair(yl,yr);
   const o=m*HOP,keep=fr?[new Float32Array(N),C>1?new Float32Array(N):null]:null;
   for(let i=0;i<N;i++){const w=win[i],l=re[i]/N*w,r=-im[i]/N*w;sig[0][o+i]+=l;if(C>1)sig[1][o+i]+=r;ws[o+i]+=w*w;if(keep){keep[0][i]=l;if(C>1)keep[1][i]=r}}
   if(fr){contrib.set(m,keep);fr.prev=fr.y.map(y=>({yr:y.yr.slice(),yi:y.yi.slice()}))}
  }
  const frames=[...edited.keys()];
  for(let it=0;it<iterations;it++){
   for(const m of frames){
    const fr=edited.get(m),o=m*HOP;
    // analysis of the current signal in this frame (L + iR)
    for(let i=0;i<N;i++){const n=ws[o+i]>1e-12?1/ws[o+i]:0,w=win[i];re[i]=sig[0][o+i]*n*w;im[i]=C>1?sig[1][o+i]*n*w:0}
    fft();
    const proj=[];
    for(let c=0;c<C;c++){const t={yr:new Float32Array(K),yi:new Float32Array(K)},mg=fr.mag[c];
     for(let k=0;k<K;k++){const j=(N-k)&(N-1),zr=re[k],zi=im[k],wr=re[j],wi=im[j];const xr=c?(zi+wi)/2:(zr+wr)/2,xi=c?-(zr-wr)/2:(zi-wi)/2,x=Math.hypot(xr,xi);
      if(x>1e-12){t.yr[k]=mg[k]*xr/x;t.yi[k]=mg[k]*xi/x}else{t.yr[k]=fr.prev[c].yr[k];t.yi[k]=fr.prev[c].yi[k]}}
     proj.push(t)}
    // momentum step (FGLA), then exchange this frame's contribution in the OLA sum
    const last=it===iterations-1;
    for(let c=0;c<C;c++){const t=proj[c],pv=fr.prev[c],y=fr.y[c];for(let k=0;k<K;k++){const ar=t.yr[k],ai=t.yi[k];y.yr[k]=last?ar:ar+ALPHA*(ar-pv.yr[k]);y.yi[k]=last?ai:ai+ALPHA*(ai-pv.yi[k]);pv.yr[k]=ar;pv.yi[k]=ai}}
    ifftPair(fr.y[0],C>1?fr.y[1]:null);
    const keep=contrib.get(m);
    for(let i=0;i<N;i++){const w=win[i],l=re[i]/N*w,r=-im[i]/N*w;sig[0][o+i]+=l-keep[0][i];keep[0][i]=l;if(C>1){sig[1][o+i]+=r-keep[1][i];keep[1][i]=r}}
   }
  }
  // the session range of the result (same normalisation as the Phase-Warp path)
  const len=an.b-an.a,off=an.a-origin;
  for(let t=0;t<len;t++){const q=off+t;if(q<0||q>=Lf)continue;for(let c=0;c<C;c++)acc[c][t]=sig[c][q];wsum[t]=ws[q]}
 }
 return Object.freeze({N,HOP,K,ROWS,MIN_HZ,TAPER,maxHz,axis,uToHz,hzToU,layout,taper,frameCentre,analyze,createFields,render});
}
root.__XenSpectralPaintCore=makeSpectralPaintCore();
root.__XenSpectralPaintCoreSource=makeSpectralPaintCore.toString();
})(typeof window!=='undefined'?window:globalThis);
