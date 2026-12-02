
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
 const FIELD_DEFAULTS=Object.freeze({gain:1,dy:0,dx:0,add:0,grain:.5,blur:0,gate:0,smear:0,dodge:0,phase:0,width:0,freeze:0});
 function createFields(an,names=['gain','dy','dx']){const n=an.lay.frames*ROWS,out={};for(const name of names){out[name]=[];for(let c=0;c<an.channels;c++){const f=new Float32Array(n);if(FIELD_DEFAULTS[name])f.fill(FIELD_DEFAULTS[name]);out[name].push(f)}}return out}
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
  /** shapes the frame's spectrum (S.yr / S.yi) of channel c with the optional fields; true when it changed anything */
  const postShape=(c,m,tau,fo)=>{
   const S=st[c],Q=post[c],act={};let any=false;
   if(tau>0)for(const n in OPT)if(has(n)&&colActive(fields[n][c],m,OPT[n])){act[n]=true;any=true}
   if(Q.frz){/* freeze: the instantaneous frequency of the incoming spectrum is tracked every frame; holds release where the field is 0 */
    const Z=Q.frz,t=Z.prev;Z.prev=Z.arg;Z.arg=t;for(let k=0;k<K;k++)Z.arg[k]=Math.atan2(S.yi[k],S.yr[k]);Z.cont=Z.last===m-1;Z.last=m;
    if(!act.freeze)Z.on.fill(0);
   }
   const smearTail=Q.ring&&Q.live>0;
   if(!any&&!smearTail){if(Q.prev)for(let k=0;k<K;k++)Q.prev[k]=Math.hypot(S.yr[k],S.yi[k]);if(Q.ring){const slot=m%DLY;for(let k=0;k<K;k++){Q.ring[slot][k]=Math.hypot(S.yr[k],S.yi[k]);Q.echo[slot][k]=0}}return false}
   const mag=Q.mag,ph=Q.ph;let peak=1e-12;
   for(let k=0;k<K;k++){const r=S.yr[k],i=S.yi[k];mag[k]=Math.sqrt(r*r+i*i);ph[k]=Math.atan2(i,r);if(mag[k]>peak)peak=mag[k]}
   const val=(n,k)=>sampleField(fields[n][c],fo,k)*tau;
   if(act.dodge)for(let k=0;k<K;k++){const d=val('dodge',k);if(d)mag[k]*=Math.pow(10,d*12*Math.sqrt(mag[k]/peak)/20)}
   /* gate > 0: quiet bins (below the frame peak − (60 − 50·g) dB) are pushed down; gate < 0 (Alt, like the Forge's Restore): they are lifted */
   if(act.gate)for(let k=0;k<K;k++){const g=val('gate',k);if(!g)continue;const a=Math.abs(g);if(mag[k]<peak*Math.pow(10,-(60-50*a)/20))mag[k]*=g>0?1-g:1+a*3}
   if(act.blur){const src=Float64Array.from(mag);for(let k=0;k<K;k++){const b=val('blur',k);if(!b)continue;let a=0,n=0;for(let d=-2;d<=2;d++){const j=k+d;if(j>=0&&j<K){a+=src[j];n++}}if(Q.prev){a+=2*Q.prev[k];n+=2}mag[k]=Math.max(0,src[k]+b*(a/n-src[k]))}}
   if(Q.prev)Q.prev.set(mag);
   let er=null,ei=null;
   if(Q.ring){
    const slot=m%DLY,old=Q.ring[slot],oldE=Q.echo[slot];er=new Float64Array(K);ei=new Float64Array(K);let alive=0;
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
  /* Donor brush: 'dn:<slot>:<mode>' fields fuse a donor's extracted structural timbre into the carrier's detected wave/note structure.
     Modes:
       fuse Elastic Fusion (default) — structure-aware transfer: donor's harmonic partial structure tracks each carrier note's f0,
            donor's formants shape the body, donor's unpitched breath/transient residual follows the carrier's own attacks & dynamics,
            and donor's Attack→Sustain→Release arc stretches elastically to every carrier note without loop seams or static mix-paste
       res  Resonance — carrier keeps its partials and time, its spectral envelope moves towards the donor's formants, level-neutral
       tex  Texture   — carrier's envelope filled with the donor's elastic fine structure (harmonic + breath/grain)
       mor  Morph     — log-magnitude morph towards the donor's elastic transposed spectrum (level-matched), carrier phase
       rep  Replace   — elastically time-mapped cross-fade to the donor's transposed spectrum, level-matched
       mot  Motion    — donor's band loudness contour (rhythm / dynamics, relative to its mean) imposed on the carrier */
  const DN_MODES=['fuse','res','tex','mor','rep','mot'];
  const donorSlots=[];if(opts.donors)for(const [slot,cfg] of Object.entries(opts.donors)){if(!cfg?.data)continue;const modes=DN_MODES.map(md=>[md,fields['dn:'+slot+':'+md]]).filter(x=>x[1]?.[0]);if(modes.length)donorSlots.push({slot,cfg,modes})}
  const dnPV={},dnEnvC={},dnTmp=new Float64Array(K),dnMag=new Float64Array(K),dnPh=new Float64Array(K),dnEnvRows={};
  const rowAt=k=>ax.row[k],envAt=(rows,k)=>{const rp=ax.row[k],r0=rp|0,r1=r0<ROWS-1?r0+1:r0,f=rp-r0;return rows[r0]*(1-f)+rows[r1]*f};
  /* seamless elastic frame mapping over a donor's analyzed structure (activeStart..attackEnd..susStart..susEnd..activeEnd).
     Returns {fA, fB, mix} so any note duration (short staccato or long drone) stretches smoothly without jump clicks or silent loops. */
  const elasticMap=(D,age,noteLen,timing)=>{
   const F=D.F,S=D.struct||{activeStart:0,attackEnd:Math.min(F-1,Math.max(0,Math.floor(F*.2))),susStart:Math.min(F-1,Math.max(0,Math.floor(F*.2))),susEnd:F-1,activeEnd:F-1};
   const a0=clamp(S.activeStart|0,0,F-1),a1=clamp(S.attackEnd|0,a0,F-1),s0=clamp(S.susStart|0,a0,F-1),s1=clamp(S.susEnd|0,s0,F-1),e1=clamp(S.activeEnd|0,s1,F-1);
   const pingPong=(pos,lo,hi)=>{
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
  const applyDonors=(c,m,tau,fo)=>{
   const S=st[c];let any=false,envC=null;
   for(const {cfg,modes} of donorSlots){
    if(!modes.some(([,A])=>colActive(A[c],m,0)))continue;any=true;
    const D=cfg.data,F=D.F,R=ROWS,timing=cfg.timing||'elastic';
    const timed=timing==='elastic'||timing==='loop'||timing==='notes'||timing==='hits';
    const onsetAge=()=>{
     const ons=cfg.onsets;
     if(ons&&ons[m]>=0)return Math.max(0,m-ons[m]);
     return Math.max(0,m-(cfg.anchor??0));
    };
    const baseMap=timed?elasticMap(D,onsetAge(),0,timing):{fA:0,fB:0,mix:0};
    const fr=baseMap.fA;
    const lvl=(cfg.levelDb||0)/20*Math.LN10,off=Math.pow(2,(cfg.cents||0)/1200);
    if(!envC){for(let k=0;k<K;k++)dnMag[k]=Math.hypot(S.yr[k],S.yi[k]);envC=envRows(dnMag,ax,dnEnvC[c]||(dnEnvC[c]={}))}
    const envAtMap=(mp,k)=>{
     if(!timed)return envAt(D.avgEnv,k);
     const eA=envAt(D.env.subarray(mp.fA*R,mp.fA*R+R),k);
     if(mp.mix<1e-4||mp.fA===mp.fB)return eA;
     return eA*(1-mp.mix)+envAt(D.env.subarray(mp.fB*R,mp.fB*R+R),k)*mp.mix;
    };
    const envAtBinMap=(mp,x)=>{
     const rp=clamp(Math.log(Math.max(x*ax.binHz,MIN_HZ)/MIN_HZ)/ax.span,0,1)*(R-1),r0=rp|0,r1=r0<R-1?r0+1:r0,f=rp-r0;
     const rd=E=>E[r0]*(1-f)+E[r1]*f;
     if(!timed)return rd(D.avgEnv);
     const eA=rd(D.env.subarray(mp.fA*R,mp.fA*R+R));
     if(mp.mix<1e-4||mp.fA===mp.fB)return eA;
     return eA*(1-mp.mix)+rd(D.env.subarray(mp.fB*R,mp.fB*R+R))*mp.mix;
    };
    const magAtArr=(Mg,x)=>{if(x<1||x>=K-2)return 0;const k0=x|0,f=x-k0;return Mg[k0]*(1-f)+Mg[k0+1]*f};
    const magAtMap=(arr,avgArr,mp,x)=>{
     if(!timed)return magAtArr(avgArr,x);
     const vA=magAtArr(arr.subarray(mp.fA*K,mp.fA*K+K),x);
     if(mp.mix<1e-4||mp.fA===mp.fB)return vA;
     return vA*(1-mp.mix)+magAtArr(arr.subarray(mp.fB*K,mp.fB*K+K),x)*mp.mix;
    };
    /* Carrier notes in this frame (with age & noteLen for elastic Attack→Sustain→Release alignment) */
    const notesM=[];
    if(cfg.follow&&cfg.skel){
     const NN=cfg.skel.maxNotes||4;
     for(let j=0;j<NN;j++){
      const f0=cfg.skel.f0[m*NN+j];
      if(f0>0)notesM.push([f0,cfg.skel.age?cfg.skel.age[m*NN+j]:0,cfg.skel.noteLen?cfg.skel.noteLen[m*NN+j]:0]);
     }
    }
    const dP=cfg.vibrato==='donor'&&cfg.dF0s?cfg.dF0s:cfg.dF0,pitchAt=f2=>timed?(dP?.[f2]||cfg.dMain||0):(cfg.dMain||0);
    const follow=notesM.length>0&&(cfg.dMain>0||cfg.dF0);
    const mapForNote=(a,nLen)=>(timing==='elastic'||timing==='notes')?elasticMap(D,a,nLen,timing):baseMap;
    /* → for bin k: list of [q, frameMap, harmonicMatchWeight] */
    const owners=k=>{
     if(!follow)return [[off,baseMap,0]];
     const hz=k*ax.binHz,out=[];let near=null,nd=1e9;
     for(const [f0,a,nLen] of notesM){
      const h=Math.max(1,Math.round(hz/f0)),d=Math.abs(1200*Math.log2(hz/(h*f0)));
      const mp=mapForNote(a,nLen),fD=pitchAt(mp.fA);if(!(fD>0))continue;
      let q=f0*off/fD;if(cfg.octave==='near')q*=Math.pow(2,-Math.round(Math.log2(q)));
      const hw=d<=55?Math.cos(d/55*Math.PI*.5):0;
      if(d<=55)out.push([q,mp,hw]);
      if(d<nd){nd=d;near=[q,mp,hw]}
     }
     return out.length?out:near?[near]:[[off,baseMap,0]];
    };
    /* level match over the painted bins: mean(carrier envelope − donor envelope), within −40 … +20 dB */
    let sw=0,sd=0;
    for(let k=1;k<K-1;k++){let w=0;for(const [,A] of modes){const v=sampleField(A[c],fo,k);if(v>w)w=v}if(w<=0)continue;sw+=w;sd+=w*(envAt(envC,k)-envAtMap(baseMap,k))}
    if(sw<=0)continue;const norm=clamp(sd/sw,-40/20*Math.LN10,20/20*Math.LN10);
    const recipe=cfg.shape==='recipe';
    const envAtBin=(E,x)=>{const rp=clamp(Math.log(Math.max(x*ax.binHz,MIN_HZ)/MIN_HZ)/ax.span,0,1)*(R-1),r0=rp|0,r1=r0<R-1?r0+1:r0,f=rp-r0;return E[r0]*(1-f)+E[r1]*f};
    let pvPh=null,pvMag=null;
    if(follow&&cfg.vibrato==='donor'&&timed&&modes.some(([md])=>md==='fuse'||md==='rep'||md==='tex')){
     const PV=dnPV[cfg.__id||(cfg.__id=Math.random())]||(dnPV[cfg.__id]={}),st2=PV[c]||(PV[c]={peaks:[]});
     const arg=(f2,j)=>Math.atan2(D.im[f2*K+j],D.re[f2*K+j]),next=[];pvPh=new Float64Array(K);pvMag=new Float64Array(K);
     const list=notesM.map(([f0,a,nLen])=>{const mp=mapForNote(a,nLen),fD=pitchAt(mp.fA);if(!(fD>0))return null;let q=f0*off/fD;if(cfg.octave==='near')q*=Math.pow(2,-Math.round(Math.log2(q)));return [q,mp.fA]}).filter(Boolean);
     for(const [q,f2] of list){
      const Mg=D.mag.subarray(f2*K,f2*K+K),E=D.env.subarray(f2*R,f2*R+R),f1=f2>0?f2-1:F-1;let mx=0;for(let k=1;k<K-1;k++)if(Mg[k]>mx)mx=Mg[k];
      const pk=[];for(let j=2;j<K-2;j++)if(Mg[j]>mx*1e-4&&Mg[j]>=Mg[j-1]&&Mg[j]>Mg[j+1])pk.push(j);
      for(let i=0;i<pk.length;i++){
       const jp=pk[i],lo=i?Math.floor((pk[i-1]+jp)/2)+1:Math.max(1,jp-6),hi=i<pk.length-1?Math.floor((jp+pk[i+1])/2):Math.min(K-2,jp+6),p=Math.round(jp*q),offB=p-jp;
       if(p<1||p>=K-1)continue;const wj=TAU*jp/N,dph=wrap(arg(f2,jp)-arg(f1,jp)-wj*HOP)+wj*HOP;
       let prev=null,bd=2.5;for(const o of st2.peaks){const d=Math.abs(o[0]-p);if(d<bd){bd=d;prev=o}}
       const acc=prev?prev[1]+dph*q:arg(f2,jp);next.push([p,acc]);
       for(let j=lo;j<=hi;j++){const k=j+offB;if(k<1||k>=K-1)continue;const mg=Mg[j]*(recipe?1:Math.exp(envAt(E,k)-envAtBin(E,j)));if(mg>pvMag[k]){pvMag[k]=mg;pvPh[k]=acc+(arg(f2,j)-arg(f2,jp))}}
      }
     }
     st2.peaks=next;
    }
    const fineAt=(k,running)=>{let v=0;for(const [q,mp] of owners(k)){const x=k/q,mg=running?magAtMap(D.mag,D.avgMag,mp,x):magAtMap(D.mag,D.avgMag,mp,x);if(mg<=0)continue;const fv=mg/Math.exp(envAtBinMap(mp,x));if(fv>v)v=fv}return v};
    const shifted=(k,running)=>{if(!recipe){const mp=owners(k)[0][1];return fineAt(k,running)*Math.exp(envAtMap(mp,k))}let v=0;for(const [q,mp] of owners(k)){const mg=magAtMap(D.mag,D.avgMag,mp,k/q);if(mg>v)v=mg}return v};
    /* Carrier frame flux ratio (0..1) so donor breath/transient texture breathes naturally with carrier attacks */
    const cFlux=cfg.flux&&m<cfg.flux.length?cfg.flux[m]:0;
    const hasHN=!!(D.harm&&D.noise);
    for(const [md,A] of modes){
     const Ac=A[c];if(!colActive(Ac,m,0))continue;
     for(let k=1;k<K-1;k++){
      const s=Math.min(1,sampleField(Ac,fo,k)*tau);if(s<=0)continue;
      const re=S.yr[k],im=S.yi[k],mc=Math.hypot(re,im),lc=Math.log(Math.max(mc,1e-12)),ph=Math.atan2(im,re);let nm=mc;
      if(md==='fuse'){
       /* Wave- & Structure-Aware Elastic Timbre Fusion:
          1. Carrier's own dynamic energy & formant envelope anchor the phrasing
          2. Donor's harmonic partial structure (harm ÷ env) maps elastically onto the carrier's detected notes (f0 lattice)
          3. Donor's formant/body resonance shapes the spectral hull (formant vs recipe)
          4. Donor's aperiodic breath / bow / transient residual stays UN-PITCH-SHIFTED and breathes with the carrier's level & attacks */
       const own=owners(k),mp0=own[0][1],eC=envAt(envC,k),eD=envAtMap(mp0,k);
       let hFine=0,hMatch=0;
       for(const [q,mp,hw] of own){
        const x=k/q,hm=hasHN?magAtMap(D.harm,D.avgHarm,mp,x):magAtMap(D.mag,D.avgMag,mp,x);
        if(hm<=0)continue;
        const fv=hm/Math.exp(envAtBinMap(mp,x));
        if(fv>hFine){hFine=fv;hMatch=hw}
       }
       /* Target harmonic magnitude: carrier loudness + donor formant body + donor partial lattice */
       const bodyEnv=recipe?eC+lvl:eC+(eD-eC+norm)*s+lvl;
       const cFine=mc/Math.exp(eC);
       const harmMix=follow?clamp(s*(.65+.35*hMatch),0,1):s*.75;
       const fusedFine=cFine*(1-harmMix)+Math.max(cFine*.18,hFine)*harmMix;
       const harmTarget=Math.exp(bodyEnv)*fusedFine;
       /* Donor unpitched residual (breath, scrape, attack transient): never chipmunk-shifted, modulated by carrier envelope + attack flux */
       let noiseTarget=0;
       if(hasHN){
        const nMag=magAtMap(D.noise,D.avgNoise,mp0,k),nFine=nMag/Math.exp(eD);
        const fluxBoost=1+.85*cFlux;
        noiseTarget=Math.exp(eC+lvl)*nFine*fluxBoost*s;
       }
       const targetMag=Math.hypot(harmTarget,noiseTarget);
       const usePh=pvPh&&pvMag&&pvMag[k]>0?pvPh[k]:ph;
       /* Blend coherent carrier/harmonic phase with natural decorrelated phase for the residual breath layer */
       if(noiseTarget>harmTarget*.12){
        const nAng=(hash(m,k,c+31)-.5)*TAU;
        const tr=harmTarget*Math.cos(usePh)+noiseTarget*Math.cos(nAng),ti=harmTarget*Math.sin(usePh)+noiseTarget*Math.sin(nAng);
        S.yr[k]=re+(tr-re)*s;S.yi[k]=im+(ti-im)*s;continue;
       }
       S.yr[k]=targetMag*Math.cos(usePh);S.yi[k]=targetMag*Math.sin(usePh);continue;
      }
      else if(md==='res')nm=Math.exp(lc+s*clamp(envAtMap(baseMap,k)-envAt(envC,k)+norm,-2.77,2.77));
      else if(md==='tex'){
       const fv=pvMag?pvMag[k]/Math.exp(envAtMap(baseMap,k)):fineAt(k,true);if(fv<=0)continue;const tm=Math.exp(envAt(envC,k)+lvl)*fv;let tr,ti;
       if(follow){const pp=pvPh?pvPh[k]:ph;tr=tm*Math.cos(pp);ti=tm*Math.sin(pp)}else{const kk=Math.round(k/off);if(kk<1||kk>=K-1)continue;const dr=D.re[fr*K+kk],di=D.im[fr*K+kk],dm=Math.hypot(dr,di)||1;tr=dr/dm*tm;ti=di/dm*tm}
       S.yr[k]=re+(tr-re)*s;S.yi[k]=im+(ti-im)*s;continue}
      else if(md==='mor'){const dm=shifted(k,false);nm=Math.exp(lc+s*(Math.log(Math.max(dm,1e-12))+norm+lvl-lc))}
      else if(md==='rep'){const g=Math.exp(norm+lvl);let tr,ti;
       if(!follow&&Math.abs(off-1)<1e-6){tr=D.re[fr*K+k]*g;ti=D.im[fr*K+k]*g}else{const dm=(pvMag?pvMag[k]:shifted(k,true))*g,pp=pvPh?pvPh[k]:ph;tr=dm*Math.cos(pp);ti=dm*Math.sin(pp)}
       S.yr[k]=re+(tr-re)*s;S.yi[k]=im+(ti-im)*s;continue}
      else if(md==='mot'){const rp=Math.round(clamp(rowAt(k),0,R-1));const dl=D.bandOK[rp]?(D.loud[baseMap.fA*R+rp]*(1-baseMap.mix)+D.loud[baseMap.fB*R+rp]*baseMap.mix)-D.avgLoud[rp]:(D.tot[baseMap.fA]*(1-baseMap.mix)+D.tot[baseMap.fB]*baseMap.mix)-D.avgTot;nm=mc*Math.exp(s*clamp(dl,-2.07,2.07))}
      S.yr[k]=nm*Math.cos(ph);S.yi[k]=nm*Math.sin(ph);
     }
    }
   }
   return any;
  };
  const OPT={add:0,blur:0,gate:0,smear:0,dodge:0,phase:0,freeze:0},has=n=>!!fields[n]?.[0],REF=(N/4)*.125,DLY=6,ECHO=.55;
  const colActive=(arr,m,def)=>{const o=m*ROWS;for(let r=0;r<ROWS;r++)if(arr[o+r]!==def)return true;return false};/* gate may be negative (lift) */
  const hash=(m,k,c)=>{let h=(m*73856093^k*19349663^c*83492791)>>>0;h=Math.imul(h^h>>>15,2246822507)>>>0;h=Math.imul(h^h>>>13,3266489909)>>>0;return ((h^h>>>16)>>>0)/4294967296};
  const post=[];for(let c=0;c<C;c++)post.push({frz:has('freeze')?{arg:new Float64Array(K),prev:new Float64Array(K),on:new Uint8Array(K),held:new Float64Array(K),hp:new Float64Array(K),om:new Float64Array(K),last:-9,cont:false}:null,mag:new Float64Array(K),ph:new Float64Array(K),prev:has('blur')?new Float64Array(K):null,
   ring:has('smear')?Array.from({length:DLY},()=>new Float64Array(K)):null,echo:has('smear')?Array.from({length:DLY},()=>new Float64Array(K)):null,live:0});
  /* painted energy (add / grain): thin painted lines become real sines at the painted pitch (any pitch, also far below one FFT bin):
     local maxima of the add column are partials (parabolic sub-row pitch), tracked from frame to frame with their own running phase and
     spread over the Hann main lobe (±2 bins, the analysis window's own shape) — broad painted areas are filled bin by bin (bin-centre
     sines with fixed random start phases, energy per row kept constant: × √(rows per bin) where a row spans several bins).
     grain 1 = tonal (coherent phase) … 0 = noise (random phase per frame). 1 add = a sine of −18 dBFS. */
  const binHz=sr/N,rowHz=rp=>MIN_HZ*Math.exp(rp/(ROWS-1)*ax.span),hannW=d=>{const a=Math.abs(d);if(a<1e-9)return 1;if(a>=2)return 0;if(Math.abs(a-1)<1e-9)return .5;const x=Math.PI*a;return Math.sin(x)/x/(1-a*a)};
  const dens=new Float64Array(K);for(let k=1;k<K-1;k++)dens[k]=Math.sqrt(Math.min(1,ax.row[k+1]-ax.row[k]));
  const addSt=[];if(has('add'))for(let c=0;c<C;c++)addSt.push({col:new Float64Array(ROWS),mag:new Float64Array(K),ph:new Float64Array(K),peaks:[]});
  const addEnergy=(c,m,tau,fo)=>{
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
  const S_add=(c,k,r,i)=>{const S=st[c];S.yr[k]+=r;S.yi[k]+=i};
  const sampleField=(arr,fo,k)=>{const rp=ax.row[k],r0=rp|0,r1=r0<ROWS-1?r0+1:r0,fr=rp-r0;return arr[fo+r0]*(1-fr)+arr[fo+r1]*fr};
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
 /** spectral envelope on the 512 log rows (natural log of magnitude): per row the strongest bin (rows finer than a bin read the bin
     magnitude interpolated), then the upper hull over ±1/6 octave (bridges the gaps between harmonics → formants / resonances, not the
     comb) and a moving average over the same width. out: Float64Array(ROWS) */
 function envRows(mag,ax,out){
  const R=ROWS,raw=out.raw||(out.raw=new Float64Array(R)),tmp=out.tmp||(out.tmp=new Float64Array(R)),w=Math.max(2,Math.round((R-1)*(Math.LN2/6)/ax.span));
  raw.fill(-1e9);
  for(let k=1;k<K-1;k++){const r=Math.round(ax.row[k]);if(ax.u[k]<0||ax.u[k]>1)continue;const v=mag[k];if(v>raw[r])raw[r]=v}
  for(let r=0;r<R;r++){const kf=MIN_HZ*Math.exp(r/(R-1)*ax.span)/ax.binHz,k0=Math.floor(kf);if(k0>=1&&k0<K-1){const v=mag[k0]*(1+k0-kf)+mag[k0+1]*(kf-k0);if(v>raw[r])raw[r]=v}raw[r]=Math.log(Math.max(raw[r],1e-9))}
  for(let r=0;r<R;r++){let m=-1e9;for(let j=Math.max(0,r-w);j<=Math.min(R-1,r+w);j++)if(raw[j]>m)m=raw[j];tmp[r]=m}
  for(let r=0;r<R;r++){let a=0,n=0;for(let j=Math.max(0,r-w);j<=Math.min(R-1,r+w);j++){a+=tmp[j];n++}out[r]=a/n}
  return out;
 }
 /** a donor for the Donor brush, analysed once at the session rate: per frame the mono spectrum (complex sum of its channels), its envelope
     rows and band loudness rows; plus the time-averaged magnitude / envelope / loudness (timing "Average": its timbre without its time) */
 function prepDonor(excerpt,sr,band=null){
  const len=excerpt.channels[0].length,an=analyze(excerpt,sr,excerpt.start,excerpt.start+len),ax=axis(sr),C=an.channels;
  /* a captured band (lo / hi Hz): only that part of the donor counts, soft edges of 1/6 octave */
  const bw=new Float64Array(K).fill(1);if(band){const e=Math.LN2/6;for(let k=0;k<K;k++){const hz=Math.max(1,k*ax.binHz),d=Math.max(Math.log(band.lo/hz),Math.log(hz/band.hi));bw[k]=d<=0?1:d>=e?0:.5+.5*Math.cos(Math.PI*d/e)}}
  const m0=an.lay.inFirst,F=Math.max(1,an.lay.inLast-m0+1),R=ROWS;
  const re=new Float32Array(F*K),im=new Float32Array(F*K),mag=new Float32Array(F*K),env=new Float32Array(F*R),loud=new Float32Array(F*R),avgMag=new Float64Array(K),avgEnv=new Float64Array(R),avgLoud=new Float64Array(R);
  const harm=new Float32Array(F*K),noise=new Float32Array(F*K),avgHarm=new Float64Array(K),avgNoise=new Float64Array(K);
  const tot=new Float32Array(F),rms=new Float32Array(F),flux=new Float32Array(F);let avgTot=0,peakRms=0,peakFrame=0;
  const mm=new Float64Array(K),prevMm=new Float64Array(K),er=new Float64Array(R),wl=Math.max(2,Math.round((R-1)*(Math.LN2/3)/ax.span));
  for(let f=0;f<F;f++){
   const m=Math.min(an.lay.frames-1,m0+f);let eSum=0,flSum=0;
   for(let k=0;k<K;k++){
    let a=0,b=0;for(let c=0;c<C;c++){a+=an.spec[c].re[m*K+k];b+=an.spec[c].im[m*K+k]}
    a*=bw[k]/C;b*=bw[k]/C;re[f*K+k]=a;im[f*K+k]=b;const mg=Math.hypot(a,b);mm[k]=mg;mag[f*K+k]=mg;avgMag[k]+=mg/F;
    eSum+=mg*mg;if(f>0){const df=mg-prevMm[k];if(df>0)flSum+=df}
   }
   rms[f]=Math.sqrt(eSum/K);flux[f]=flSum/K;
   if(rms[f]>peakRms){peakRms=rms[f];peakFrame=f}
   prevMm.set(mm);
   envRows(mm,ax,er);for(let r=0;r<R;r++){env[f*R+r]=er[r];avgEnv[r]+=er[r]/F}
   /* band loudness: energy of the bins of ±1/3 octave around each row, log */
   const e=new Float64Array(R);for(let k=1;k<K-1;k++){if(ax.u[k]<0||ax.u[k]>1)continue;e[Math.round(ax.row[k])]+=mm[k]*mm[k]}
   const cs=new Float64Array(R+1);for(let r=0;r<R;r++)cs[r+1]=cs[r]+e[r];
   for(let r=0;r<R;r++){const v=.5*Math.log(Math.max(1e-18,cs[Math.min(R,r+wl+1)]-cs[Math.max(0,r-wl)]));loud[f*R+r]=v;avgLoud[r]+=v/F}
   const t=.5*Math.log(Math.max(1e-18,cs[R]));tot[f]=t;avgTot+=t/F;
  }
  /* Harmonic vs. Aperiodic/Breath/Transient separation per frame & bin (fast Wiener mask from temporal-vs-frequency support):
     Harmonic partials are temporally steady (strong median across ±2 frames) & sharp in frequency (prominent over ±6-bin baseline).
     Breath / bow scrape / strikes are broadband in frequency and/or impulsive in time. */
  const tWin=Math.min(2,F-1);
  for(let f=0;f<F;f++){
   const fLo=Math.max(0,f-tWin),fHi=Math.min(F-1,f+tWin),tCnt=fHi-fLo+1,base=f*K;
   for(let k=1;k<K-1;k++){
    const cur=mag[base+k];if(cur<=1e-12)continue;
    let tSum=0;for(let j=fLo;j<=fHi;j++)tSum+=mag[j*K+k];
    const tAvg=tSum/tCnt;
    const kLo=Math.max(1,k-6),kHi=Math.min(K-2,k+6);let fSum=0,fCnt=0;
    for(let j=kLo;j<=kHi;j++){if(Math.abs(j-k)<=1)continue;fSum+=mag[base+j];fCnt++}
    const fBg=fCnt?fSum/fCnt:cur;
    /* Wiener-style harmonic prominence: narrow peak in frequency AND persistent across time */
    const hSupport=Math.min(cur,tAvg)*clamp(cur/(fBg*1.35+1e-12),0,2);
    const nSupport=fBg+Math.max(0,cur-tAvg);
    const hp=hSupport*hSupport,np=nSupport*nSupport,hr=hp/(hp+np+1e-18);
    const hv=cur*Math.sqrt(hr),nv=cur*Math.sqrt(Math.max(0,1-hr));
    harm[base+k]=hv;noise[base+k]=nv;avgHarm[k]+=hv/F;avgNoise[k]+=nv/F;
   }
  }
  /* Structural segmentation of the Donor: skip leading/trailing silence, isolate true Attack, stable Sustain Core, and Release tail */
  const silThr=peakRms*.008;/* ~ -42 dB */
  let activeStart=0;while(activeStart<F-1&&rms[activeStart]<silThr)activeStart++;
  let activeEnd=F-1;while(activeEnd>activeStart&&rms[activeEnd]<silThr)activeEnd--;
  const activeLen=Math.max(1,activeEnd-activeStart+1);
  /* Attack ends after the energy crest (peakFrame) and initial flux burst settles, bounded to keep elastic stretch responsive */
  let peakFl=0;for(let f=activeStart;f<=activeEnd;f++)if(flux[f]>peakFl)peakFl=flux[f];
  let attackEnd=clamp(peakFrame,activeStart,activeEnd);
  const maxAtk=activeStart+Math.min(18,Math.max(1,Math.floor(activeLen*.35)));
  while(attackEnd<maxAtk&&flux[attackEnd+1]>peakFl*.25)attackEnd++;
  attackEnd=clamp(attackEnd,activeStart,Math.max(activeStart,activeEnd-1));
  /* Sustain core: energetically rich (>= -18 dB of peak) & stable segment after attack, so stretching never loops fading silence */
  const susFloor=peakRms*.125;
  let susStart=clamp(attackEnd,activeStart,activeEnd),susEnd=activeEnd;
  while(susEnd>susStart&&rms[susEnd]<susFloor)susEnd--;
  if(susEnd-susStart<2){susStart=activeStart;susEnd=activeEnd}
  const struct={activeStart,attackEnd,susStart,susEnd,activeEnd,peakFrame,peakRms};
  /* bands where the donor has (almost) nothing follow its overall loudness instead (a narrow donor still lends its rhythm everywhere) */
  let top=-1e9;for(let r=0;r<R;r++)top=Math.max(top,avgLoud[r]);const bandOK=new Uint8Array(R);for(let r=0;r<R;r++)bandOK[r]=avgLoud[r]>top-3.45?1:0;
  return {F,re,im,mag,harm,noise,env,loud,avgMag:Float32Array.from(avgMag),avgHarm:Float32Array.from(avgHarm),avgNoise:Float32Array.from(avgNoise),avgEnv:Float32Array.from(avgEnv),avgLoud:Float32Array.from(avgLoud),tot,avgTot,bandOK,struct,sr};
 }
 /** the CARRIER SKELETON: from partial tracks (partials()), per frame up to maxNotes notes — each an f0 whose multiples explain the most
     partial weight (missing predicted harmonics cost), explained partials are removed, the next note is searched (polyphony). Notes that do
     not persist (no note within ±50 ct in the neighbouring frames) are dropped; a note start (no matching note in the frame before, at least
     30 % of the frame's strongest note) is an onset. → {f0, w, age, noteLen, flux, onsets, notes, maxNotes} */
 function skeleton(tracks,frames,{maxNotes=4,minRel=.15}={}){
  const pts=Array.from({length:frames},()=>[]);
  for(const t of tracks)for(let i=0;i<t.f.length;i++){const m=t.m0+i;if(m>=0&&m<frames&&t.a[i]>0)pts[m].push([t.f[i],t.a[i]])}
  const near=(f,f0,n)=>Math.abs(1200*Math.log2(f/(n*f0)))<35;
  const raw=new Float32Array(frames*maxNotes),rw=new Float32Array(frames*maxNotes);
  for(let m=0;m<frames;m++){
   const P0=pts[m].sort((x,y)=>y[1]-x[1]);if(!P0.length)continue;const used=new Uint8Array(P0.length),mean=P0.reduce((a,p)=>a+p[1],0)/P0.length,top=P0[0][0]>0?Math.max(...P0.map(p=>p[0])):0;let first=0;
   for(let j=0;j<maxNotes;j++){
    let best=-Infinity,bf=0;const cands=[];for(let i=0,n=0;i<P0.length&&n<6;i++)if(!used[i]){n++;for(let h=1;h<=6;h++){const f=P0[i][0]/h;if(f>=40)cands.push(f)}}
    for(const f0 of cands){let sc=0,miss=0;for(let i=0;i<P0.length;i++){if(used[i])continue;const h=Math.round(P0[i][0]/f0);if(h>=1&&h<=40&&near(P0[i][0],f0,h))sc+=P0[i][1]}
     for(let h=1;h*f0<=top*1.02&&h<=24;h++)if(!P0.some(p=>near(p[0],f0,h)))miss++;sc-=mean*miss;/* a common root of two notes predicts many gaps */if(sc>best+1e-9){best=sc;bf=f0}}
    if(!(bf>0)||best<=0||(j&&best<minRel*first))break;if(!j)first=best;
    for(let i=0;i<P0.length;i++){const h=Math.round(P0[i][0]/bf);if(h>=1&&h<=40&&near(P0[i][0],bf,h))used[i]=1}
    raw[m*maxNotes+j]=bf;rw[m*maxNotes+j]=best;
   }
  }
  const en=tracks.energy||null;
  const has=(m,f)=>{if(m<0||m>=frames)return false;for(let j=0;j<maxNotes;j++){const g=raw[m*maxNotes+j];if(g>0&&Math.abs(1200*Math.log2(g/f))<50)return true}return false};
  const f0=new Float32Array(frames*maxNotes),w=new Float32Array(frames*maxNotes),age=new Int32Array(frames*maxNotes),noteLen=new Int32Array(frames*maxNotes),prevIdx=new Int32Array(frames*maxNotes).fill(-1),onsets=new Int32Array(frames).fill(-1);let notes=0,last=-1;
  for(let m=0;m<frames;m++){
   let mx=0;for(let j=0;j<maxNotes;j++){const g=raw[m*maxNotes+j];if(g>0&&(has(m-1,g)||has(m+1,g))){f0[m*maxNotes+j]=g;w[m*maxNotes+j]=rw[m*maxNotes+j];mx=Math.max(mx,rw[m*maxNotes+j])}}
   for(let j=0;j<maxNotes;j++){const g=f0[m*maxNotes+j];if(!g)continue;w[m*maxNotes+j]/=mx||1;
    let best=-1,bm=-1,bd=151;for(let b=1;b<=4&&m-b>=0&&best<0;b++)for(let i=0;i<maxNotes;i++){const p=f0[(m-b)*maxNotes+i];if(!(p>0))continue;const d=Math.abs(1200*Math.log2(p/g));if(d<bd){bd=d;best=i;bm=m-b}}
    if(best<0&&en){for(let b=5;b<=15&&m-b>=0&&best<0;b++){let ok=true,empty=0;for(let x=m-b+1;x<=m&&ok;x++){if(en[x]>2*Math.max(en[x-1],1e-12)||en[x]<.1*en[m-b])ok=false;if(x<m){let any=false;for(let i=0;i<maxNotes;i++)if(f0[x*maxNotes+i]>0)any=true;if(!any)empty++}}
     if(!ok)break;if(empty<2)continue;
     let bd2=1501;for(let i=0;i<maxNotes;i++){const p=f0[(m-b)*maxNotes+i];if(!(p>0))continue;const d=Math.abs(1200*Math.log2(p/g));if(d<bd2){bd2=d;best=i;bm=m-b}}}}
    const idx=m*maxNotes+j;
    if(best>=0){age[idx]=age[bm*maxNotes+best]+(m-bm);prevIdx[idx]=bm*maxNotes+best}else{age[idx]=0;if(w[idx]>=.3){last=m;notes++}}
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
  return {f0,w,age,noteLen,flux,onsets,notes,maxNotes};
 }
 /** partial tracking over an analysed session (L+R power summed): per frame the spectral peaks (≥ −floorDb under the frame maximum,
     parabolic on dB → sub-bin frequency), linked from frame to frame by the nearest frequency within ±maxCents (one frame gap allowed);
     tracks shorter than minFrames are dropped. → [{id, m0, f:Float32Array (Hz), a:Float32Array (linear magnitude), med (Hz)}] (frames = session columns) */
 function partials(an,{floorDb=54,maxPeaks=48,maxCents=45,minFrames=5}={}){
  const {lay,spec,channels:C,sampleRate:sr}=an,binHz=sr/N,lo=Math.max(2,Math.ceil(MIN_HZ/binHz)),hi=Math.min(K-2,Math.floor(maxHz(sr)/binHz));
  const pw=new Float64Array(K),done=[],active=[],energy=new Float64Array(lay.frames);let id=0;
  for(let m=lay.inFirst;m<=lay.inLast;m++){
   let mx=0;for(let k=0;k<K;k++){let e=0;for(let c=0;c<C;c++){const r=spec[c].re[m*K+k],i=spec[c].im[m*K+k];e+=r*r+i*i}pw[k]=e;if(e>mx)mx=e}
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
  const out=done.filter(t=>t.f.length>=minFrames).map(t=>{const f=Float32Array.from(t.f),srt=[...t.f].sort((x,y)=>x-y);return {id:t.id,m0:t.m0,f,a:Float32Array.from(t.a),med:srt[srt.length>>1]}});
  out.energy=energy;/* frame energy (skeleton: a glide that smears the spectrum keeps sounding) */return out;
 }
 /** KEY-GRID · the notes of a window onto a pitch grid (the Live Room's grid, without its root: rootHz comes from the song). Per note
     (skeleton voice, linked ±50 ct): its median pitch → nearest ALLOWED step (muted steps excluded; cents within the period, relative
     to rootHz) → one shift for the whole note (vibrato and glides stay). Every partial track point moves with the note it belongs to
     (its harmonic ≤ 45 ct; shared partials follow the stronger note): dy on the target band, so the timbre stays and only the pitch
     changes. grid = {rootHz, period (cents), allowed:[cents]}, strength 0…1. → {fields, stats} */
 function retuneFields(an,grid,{strength=1}={}){
  const {lay,sampleRate:sr}=an,M=lay.frames,ax=axis(sr),fields=createFields(an),C=an.channels;
  const P0=grid.period||1200,allowed=(grid.allowed||[]).map(c=>((c%P0)+P0)%P0),root=grid.rootHz;
  const stats={notes:0,moved:0,meanAbs:0};if(!allowed.length||!(root>0))return {fields,stats};
  const tracks=partials(an),sk=skeleton(tracks,M),NN=sk.maxNotes;
  /* voices: notes linked from frame to frame */
  const vid=new Int32Array(M*NN).fill(-1),voices=[];
  for(let m=0;m<M;m++)for(let j=0;j<NN;j++){const f=sk.f0[m*NN+j];if(!(f>0))continue;let v=-1,bd=50;
   for(let b=1;b<=4&&m-b>=0&&v<0;b++)for(let i=0;i<NN;i++){const g=sk.f0[(m-b)*NN+i];if(!(g>0))continue;const d=Math.abs(1200*Math.log2(g/f));if(d<bd&&vid[(m-b)*NN+i]>=0){bd=d;v=vid[(m-b)*NN+i]}}
   if(v<0){v=voices.length;voices.push([])}vid[m*NN+j]=v;voices[v].push(f)}
  const snap=f=>{const c=1200*Math.log2(f/root),pc=((c%P0)+P0)%P0;let best=0,bd=Infinity;for(const a of allowed){let d=a-pc;d-=P0*Math.round(d/P0);if(Math.abs(d)<bd){bd=Math.abs(d);best=d}}return best};
  const shift=voices.map(fs=>{const srt=[...fs].sort((a,b)=>a-b),med=srt[srt.length>>1];return snap(med)*strength});
  stats.notes=voices.length;for(const d of shift)if(Math.abs(d)>1){stats.moved++;stats.meanAbs+=Math.abs(d)}if(stats.moved)stats.meanAbs/=stats.moved;
  /* every partial point follows its note */
  const R=ROWS,w=new Float32Array(M*R),binHz=sr/N;
  for(const t of tracks)for(let i=0;i<t.f.length;i++){
   const m=t.m0+i,f=t.f[i];if(!(t.a[i]>0)||m<0||m>=M)continue;let best=-1,bw=0;
   for(let j=0;j<NN;j++){const f0=sk.f0[m*NN+j];if(!(f0>0))continue;const h=Math.max(1,Math.round(f/f0));if(h>40||Math.abs(1200*Math.log2(f/(h*f0)))>45)continue;const ww=sk.w[m*NN+j]/Math.sqrt(h);if(ww>bw){bw=ww;best=j}}
   if(best<0)continue;const d=shift[vid[m*NN+best]];if(!d)continue;
   const du=d/1200*Math.LN2/ax.span,rowT=hzToU(f*Math.pow(2,d/1200),sr)*(R-1),rowsPerBin=(R-1)*binHz/(f*ax.span),hb=Math.max(3,2.2*rowsPerBin);
   for(let r=Math.max(0,Math.floor(rowT-hb));r<=Math.min(R-1,Math.ceil(rowT+hb));r++){const x=Math.abs(r-rowT)/hb;if(x>=1)continue;let k=x<=.6?1:(1-x)/.4;k=k*k*(3-2*k);const o=m*R+r;if(k<=w[o])continue;w[o]=k;for(let c=0;c<C;c++)fields.dy[c][o]=du*k}
  }
  return {fields,stats};
 }
 /** a whole range (e.g. one song part) onto the grid. Up to 45 s in ONE window (phase-coherent throughout). Longer ranges: windows that
     continue from the QUIETEST moment of the previous window's second half (usually between two notes), joined there with a 30 ms cross-fade — two
     separately rendered windows carry different phases on the moved partials, so a long fade inside a held note would dip. The range
     edges themselves stay exact (the window taper). excerpt must hold [a − N, b + N]. → {channels:[Float32Array(b − a)], stats} */
 function retuneRange(excerpt,sr,a,b,grid,opts={}){
  const C=Math.min(2,excerpt.channels.length),W=Math.max(Math.round(sr*.5),Math.round((opts.windowSec||45)*sr)),OV=Math.min(Math.round(4*sr),Math.floor(W/4)),XF=Math.max(8,Math.round(sr*.03)),out=[];
  for(let c=0;c<C;c++)out.push(new Float32Array(b-a));
  const src=excerpt.channels,off=excerpt.start,quietest=(t0,t1)=>{/* lowest 20 ms energy of the original in the middle 80 % of [t0, t1) */
   const hop=Math.max(1,Math.round(sr*.02)),lo=t0+Math.round((t1-t0)*.1),hi=t1-Math.round((t1-t0)*.1);let best=Math.round((t0+t1)/2),be=Infinity;
   for(let t=lo;t+hop<=hi;t+=Math.round(hop/2)){let e=0;for(const ch of src.slice(0,C))for(let i=t;i<t+hop;i++){const v=ch[i-off]||0;e+=v*v}if(e<be){be=e;best=t+(hop>>1)}}return best};
  const stats={notes:0,moved:0,meanAbs:0,windows:0,joins:[]};let w0=a,join=-1;
  while(true){
   const w1=Math.min(b,w0+W),an=analyze(excerpt,sr,w0,w1),{fields,stats:st}=retuneFields(an,grid,opts),r=render(an,fields,{ipdLock:C===2,engine:opts.engine});
   stats.windows++;stats.notes+=st.notes;stats.moved+=st.moved;stats.meanAbs+=st.meanAbs*st.moved;
   /* the next join (if any) at the quietest moment of the coming overlap; this window covers up to there */
   const next=w1<b?quietest(Math.max(w0+Math.round(W/2),w1-Math.round(W/2)),w1-XF):-1;/* searched in the whole second half of the window: there is almost always a gap between two notes */
   for(let c=0;c<C;c++){const sc=r.channels[c],dst=out[c];
    for(let t=w0;t<w1;t++){const v=sc[t-w0],o=t-a;
     if(join>=0&&t<join-XF/2)continue;/* before the previous join: the previous window */
     if(join>=0&&t<join+XF/2){const g=(t-(join-XF/2))/XF;dst[o]=dst[o]*(1-g)+v*g;continue}
     if(next>=0&&t>=next+XF/2)break;dst[o]=v}}
   opts.onProgress?.((w1-a)/(b-a));
   if(w1>=b)break;stats.joins.push(next);join=next;w0=Math.max(a,next-Math.round(OV/2));if(w0>join-XF)w0=join-XF;
  }
  if(stats.moved)stats.meanAbs/=stats.moved;return {channels:out,stats};
 }
 return Object.freeze({N,HOP,K,ROWS,MIN_HZ,TAPER,FIELD_DEFAULTS,maxHz,axis,uToHz,hzToU,layout,taper,frameCentre,analyze,createFields,render,partials,prepDonor,envRows,skeleton,retuneFields,retuneRange});
}
root.__XenSpectralPaintCore=makeSpectralPaintCore();
root.__XenSpectralPaintCoreSource=makeSpectralPaintCore.toString();
})(typeof window!=='undefined'?window:globalThis);
