/**
 * Material Forge — Forge Voices Offline DSP & Synth Lab UI
 *
 * Self-contained pre-IIFE module owning the band-limited, microtonal Forge Voices
 * engines (Gahjer, Holgriot, Ingor) plus their offline worker/fallback runtime
 * and Synth Lab panels (`createForgeVoicesDSP`, `__ForgeVoices`, `ForgeVoiceLab`).
 */
/* Forge Voices DSP · offline only (KALT). One self-contained factory so the same
   source runs in a Worker, on the main thread as a fallback, and in Node tests.
   Every engine is band-limited by construction, exact in pitch (phase accumulation
   from the Carrier's own Hz), stereo, and loop-aware: release and room tails are
   folded back into the start of the cycle instead of being cut.
   Carrier events supply pitch, timing and dynamics; the engines supply timbre. */
function createForgeVoicesDSP(){
 const TAU=Math.PI*2,LN2=Math.LN2,clamp=(/** @type {number} */ v,/** @type {number} */ a,/** @type {number} */ b)=>Math.max(a,Math.min(b,v));
 const SN=8192,SINE=new Float32Array(SN+1);for(let i=0;i<=SN;i++)SINE[i]=Math.sin(TAU*i/SN);
 // phase in cycles; linear interpolation of an 8192-point table (error below -90 dB)
 const sin1=(/** @type {number} */ p)=>{p-=Math.floor(p);const x=p*SN,i=x|0;return SINE[i]+(SINE[i+1]-SINE[i])*(x-i)};
 /** Value of a curve at `u` = 0…1. */
 const curve=(/** @type {ArrayLike<number>} */ a,/** @type {number} */ u)=>{const n=a.length;if(n===1)return a[0];const x=clamp(u,0,1)*(n-1),i=Math.min(n-2,x|0);return a[i]+(a[i+1]-a[i])*(x-i)};
 function fft(/** @type {Float64Array} */ re,/** @type {Float64Array} */ im,/** @type {boolean} */ inverse){return globalThis.__XenFFT.fft(re,im,!!inverse,false);}
 const rng=(/** @type {number} */ seed)=>{let a=seed>>>0||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
 // Same audible-range convention as the existing Carrier renderers: fold by octaves, never drop a note.
 function audibleHz(/** @type {number} */ v,/** @type {number} */ sr){let hz=Number.isFinite(v)&&v>0?v:220;const top=Math.min(12000,sr*.43);if(hz<20)hz*=2**Math.ceil(Math.log2(20/hz));if(hz>top)hz*=2**Math.floor(Math.log2(top/hz));return clamp(hz,20,top)}
 const pause=()=>new Promise(r=>setTimeout(r,0));

 /* One note of the Carrier as sample-accurate envelopes. The tail after the note
    end belongs to the note; with wrap enabled it lands at the start of the loop. */
 /**
  * @param {import('../ts/forge/synthLabs').FigureEvent} ev
  * @param {import('../ts/forge/synthLabs').ForgeVoiceWork} job
  * @param {import('../ts/forge/synthLabs').ForgeVoiceParams} p
  * @returns {import('../ts/forge/synthLabs').VoiceEnvelope}
  */
 function voice(ev,job,p){
  const sr=job.sampleRate,frames=job.frames,start=clamp(ev.startSec,0,job.durationSec),end=clamp(ev.endSec,start,job.durationSec);
  const n0=Math.round(start*sr),len=Math.max(1,Math.round((end-start)*sr)),G=ev.gain.map(v=>clamp(Number.isFinite(v)?v:0,0,1));
  const LP=ev.pitch.map(v=>Math.log(audibleHz(v,sr))),att=Math.max(1,Math.min(len,Math.round(Math.max(p.attack,ev.fadeInSec||0)*sr)));
  const fo=Math.min(len,Math.round((ev.fadeOutSec||0)*sr)),rel=Math.max(8,Math.round(p.release*sr)),peak=Math.max(1e-6,...G);
  const held=(/** @type {number} */ i)=>{let g=curve(G,i/Math.max(1,len-1));if(i<att)g*=.5-.5*Math.cos(Math.PI*i/att);if(fo>0&&i>len-fo)g*=(len-i)/fo;return g},last=held(len-1);
  const gain=(/** @type {number} */ i)=>i<len?held(i):i<len+rel?last*(.5+.5*Math.cos(Math.PI*(i-len)/rel)):0;
  const logHz=(/** @type {number} */ i)=>curve(LP,i/Math.max(1,len-1));
  let lo=Infinity,hi=-Infinity;for(const v of LP){if(v<lo)lo=v;if(v>hi)hi=v}
  return {n0,len,total:last>1e-7?len+rel:len,gain,logHz,peak,startSec:start,minHz:Math.exp(lo),maxHz:Math.exp(hi),sr,frames,wrap:p.tailWrap>=.5};
 }

 /* ---------- G · Gahjer: wave terrain, read as a stream of band-limited wavetables ---------- */
 /**
  * The drawing as a smooth landscape 0…1; `relief` = how soft.
  * @param {import('../ts/forge/synthLabs').FigureTerrain | undefined} input
  * @param {number} relief
  */
 function prepareTerrain(input,relief){
  if(!input||!(input.width>0)||!(input.height>1)||input.data?.length!==input.width*input.height)throw Error('Gahjer needs a drawing as terrain');
  // Columns are averaged to at most 1024: the orbit reads neighbourhoods, not single pixels.
  const fx=Math.max(1,Math.ceil(input.width/1024)),w=Math.floor(input.width/fx),h=input.height;let a=new Float32Array(w*h),max=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=0;k<fx;k++)s+=input.data[y*input.width+x*fx+k]||0;a[y*w+x]=s/fx}
  const sigma=.6+relief*5.4,radius=Math.ceil(sigma*2.5),kernel=new Float32Array(radius*2+1);let ks=0;
  for(let i=-radius;i<=radius;i++)ks+=kernel[i+radius]=Math.exp(-.5*(i/sigma)**2);for(let i=0;i<kernel.length;i++)kernel[i]/=ks;
  let b=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=-radius;k<=radius;k++){let xx=x+k;xx=xx<0?xx+w:xx>=w?xx-w:xx;s+=a[y*w+xx]*kernel[k+radius]}b[y*w+x]=s} // time wraps: the figure is a loop
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let s=0;for(let k=-radius;k<=radius;k++){const yy=y+k;if(yy>=0&&yy<h)s+=b[yy*w+x]*kernel[k+radius]}a[y*w+x]=s;if(s>max)max=s}
  if(max<=1e-9)throw Error('The drawing is empty: Gahjer has no terrain to read');
  for(let i=0;i<a.length;i++)a[i]/=max;return {w,h,data:a};
 }
 /**
  * Gahjer: around every note an orbit over the drawing; what lies under it is the waveform.
  * @param {import('../ts/forge/synthLabs').ForgeVoiceWork} job
  * @param {Float32Array} L written: left
  * @param {Float32Array} R written: right
  * @param {import('../ts/forge/synthLabs').RenderBreath} io
  */
 async function gaia(job,L,R,io){
  const p=job.params,sr=job.sampleRate,T=prepareTerrain(job.terrain,p.relief),w=T.w,h=T.h,D=T.data,dur=job.durationSec;
  const N=256,TS=1024,HOP=512,lobes=Math.round(p.lobes),are=new Float64Array(N),aim=new Float64Array(N),tre=new Float64Array(TS),tim=new Float64Array(TS);
  const cosT=new Float32Array(N),sinArg=new Float32Array(N);for(let j=0;j<N;j++){cosT[j]=Math.cos(TAU*j/N);sinArg[j]=TAU*j/N}
  const sample=(/** @type {number} */ x,/** @type {number} */ y)=>{if(y<=-1||y>=h)return 0;x-=Math.floor(x/w)*w;const x0=x|0,x1=x0+1===w?0:x0+1,fy=Math.floor(y),ty=y-fy,tx=x-x0;
   const r0=fy>=0?fy*w:-1,r1=fy+1<h?(fy+1)*w:-1,a=r0<0?0:D[r0+x0]+(D[r0+x1]-D[r0+x0])*tx,b=r1<0?0:D[r1+x0]+(D[r1+x1]-D[r1+x0])*tx;return a+(b-a)*ty};
  // One table = one revolution of the orbit, analysed and rebuilt with only the harmonics that fit below Nyquist.
  function table(/** @type {Float32Array} */ out,/** @type {number} */ xc,/** @type {number} */ yc,/** @type {number} */ rx,/** @type {number} */ ry,/** @type {number} */ phase,/** @type {number} */ dir,/** @type {number} */ harmonics){
   for(let j=0;j<N;j++){are[j]=sample(xc+dir*rx*cosT[j],yc-ry*Math.sin(lobes*sinArg[j]+phase));aim[j]=0}
   fft(are,aim,false);const K=Math.max(1,Math.min(harmonics,N/2-1));let rest=0;for(let k=2;k<=K;k++)rest+=are[k]*are[k]+aim[k]*aim[k];
   let m1=Math.hypot(are[1],aim[1]);const want=p.anchor*Math.sqrt(rest);
   if(m1<want){if(m1>1e-12){are[1]*=want/m1;aim[1]*=want/m1}else{are[1]=0;aim[1]=-want}m1=want}
   const energy=rest+m1*m1,found=energy/(energy+N*N*1e-6); // an orbit over empty ground falls back to a plain tone
   tre.fill(0);tim.fill(0);const scale=found/Math.sqrt(Math.max(energy,1e-30))*.5;
   // Shift the cycle so its fundamental always has sine phase. A changing orbit then
   // changes colour only: it can never detune the note, and both channels share one bass.
   const ur=m1>1e-12?-aim[1]/m1:1,ui=m1>1e-12?-are[1]/m1:0;let cr=ur,ci=ui;
   for(let k=1;k<=K;k++){const xr=(are[k]*cr-aim[k]*ci)*scale,xi=(are[k]*ci+aim[k]*cr)*scale;tre[k]=xr;tim[k]=xi;tre[TS-k]=xr;tim[TS-k]=-xi;const t=cr*ur-ci*ui;ci=cr*ui+ci*ur;cr=t}
   tim[1]-=(1-found)*.5;tim[TS-1]+=(1-found)*.5;fft(tre,tim,true);
   for(let i=0;i<TS;i++)out[i+1]=tre[i];out[0]=out[TS];out[TS+1]=out[1];out[TS+2]=out[2];
  }
  const read=(/** @type {Float32Array} */ t,/** @type {number} */ ph)=>{const x=ph*TS,i=x|0,f=x-i,a=t[i],b=t[i+1],c=t[i+2],d=t[i+3];return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))};
  // Carrier Tuning transposes the notes, not the picture: look the terrain up at the drawn pitch.
  const shift=Math.log(/** @type {number} */ (job.pitchRatio)>0?/** @type {number} */ (job.pitchRatio):1),rowOf=(/** @type {number} */ logHz)=>(1-(logHz-shift-Math.log(20))/Math.log(1000))*h-.5,semis=h/(12*Math.log2(1000));
  for(let vi=0;vi<job.events.length;vi++){
   const v=voice(job.events[vi],job,p);let tables=[0,1,2,3].map(()=>new Float32Array(TS+3)),ph=0,o=v.n0%v.frames;
   const build=(/** @type {number} */ i,/** @type {Float32Array} */ lt,/** @type {Float32Array} */ rt)=>{const g=v.gain(i),lh=v.logHz(Math.min(i,v.len-1)),hz=Math.exp(lh),age=i/sr,gn=Math.sqrt(clamp(g/v.peak,0,1));
    const ry=p.reachPitch*semis*(1-p.dynamics*.6*(1-gn)),rx=p.reachTime/dur*w,yc=rowOf(lh)+p.lift*ry,xc=(v.startSec+age)/dur*w,phase=TAU*p.drift*.35*age;
    const K=Math.min(Math.round(p.richness),Math.floor(.45*sr/hz));
    table(lt,xc,yc,rx,ry,phase,1,K);if(p.width>0)table(rt,xc,yc,rx,ry,phase+p.width*.6,-1,K);else rt.set(lt)};
   build(0,tables[0],tables[1]);
   for(let i=0;i<v.total;i+=HOP){
    const count=Math.min(HOP,v.total-i);build(Math.min(i+count,v.total-1),tables[2],tables[3]);
    const [la,ra,lb,rb]=tables,g0=v.gain(i),g1=v.gain(i+count),f0=Math.exp(v.logHz(Math.min(i,v.len-1)))/sr,f1=Math.exp(v.logHz(Math.min(i+count,v.len-1)))/sr;
    for(let j=0;j<count;j++){const u=j/count,g=(g0+(g1-g0)*u)*.32,a=read(la,ph),b=read(lb,ph),c=read(ra,ph),d=read(rb,ph);
     if(o<v.frames){L[o]+=(a+(b-a)*u)*g;R[o]+=(c+(d-c)*u)*g}
     ph+=f0+(f1-f0)*u;if(ph>=1)ph-=1;if(++o>=v.frames&&v.wrap)o=0}
    tables=[lb,rb,la,ra];if((i/HOP&15)===0)await io.tick((vi+i/v.total)/job.events.length);
   }
  }
  return {terrain:[w,h]};
 }

 /* ---------- H · Holgriot: the figure's own intervals as overtone spectrum ---------- */
 /* The tones of the figure, weighted by duration and loudness. A steady note (even a
    slightly shaky hand-drawn one) is one tone at its mean pitch; a real glide counts
    with where it starts and where it arrives. Tones closer than 12 cents are one tone. */
 /**
  * @param {import('../ts/forge/synthLabs').FigureEvent[]} events
  * @param {number} [sr]
  * @returns {import('../ts/forge/synthLabs').FigureTone[]}
  */
 function scaleOf(events,sr=48000){
  /** @type {[log: number, weight: number][]} */
  const pts=[];const steady=50/1200*LN2;
  for(const ev of events){const len=Math.max(1e-4,ev.endSec-ev.startSec),n=Math.min(64,ev.pitch.length);let sum=0,wt=0,lo=Infinity,hi=-Infinity,/** @type {any} */ first=null,/** @type {any} */ last=null;
   for(let i=0;i<n;i++){const u=n===1?0:i/(n-1),g=curve(ev.gain,u);if(g<=1e-4)continue;const l=Math.log(audibleHz(curve(ev.pitch,u),sr));sum+=l*g;wt+=g;if(l<lo)lo=l;if(l>hi)hi=l;if(first===null)first=l;last=l}
   if(!(wt>0))continue;const weight=wt/n*len;if(hi-lo<=steady)pts.push([sum/wt,weight]);else pts.push([first,weight/2],[last,weight/2])}
  pts.sort((a,b)=>a[0]-b[0]);const /** @type {{ log: number; weight: number }[]} */ tones=[],tol=12/1200*LN2;
  for(const [l,wt] of pts){const t=tones[tones.length-1];if(t&&l-t.log/t.weight<tol){t.log+=l*wt;t.weight+=wt}else tones.push({log:l*wt,weight:wt})}
  return tones.map(t=>({hz:Math.exp(t.log/t.weight),weight:t.weight})).sort((a,b)=>b.weight-a.weight).slice(0,12).sort((a,b)=>a.hz-b.hz);
 }
 /* Sethares' principle, read from the drawing: place each overtone on the nearest
    interval that actually occurs between the figure's tones (repeated at the equave).
    Then notes of this figure share partials and fuse, in whatever tuning was drawn. */
 /**
  * @param {import('../ts/forge/synthLabs').FigureTone[]} tones
  * @param {{ partials: number, mirror: number, equave: number }} settings mirror 0 = harmonics, 1 = all overtones on intervals
  */
 function mirrorSpectrum(tones,{partials,mirror,equave}){
  const E=Math.log(equave),cand=[0];
  for(const a of tones)for(const b of tones){let d=Math.log(a.hz/b.hz);d-=Math.floor(d/E)*E;if(d>3/1200*LN2&&E-d>3/1200*LN2&&!cand.some(c=>Math.abs(c-d)<3/1200*LN2))cand.push(d)}
  cand.sort((a,b)=>a-b);const tol=100/1200*LN2,ratios=[];
  for(let k=1;k<=partials;k++){const lk=Math.log(k),base=Math.floor(lk/E)*E;let best=lk,dist=tol;
   for(const shift of [base-E,base,base+E])for(const c of cand){const x=shift+c,d=Math.abs(x-lk);if(x>=0&&d<dist){dist=d;best=x}}
   ratios.push(Math.exp(lk+(best-lk)*mirror))}
  return {ratios,intervals:cand.map(c=>Math.exp(c)),tones};
 }
 /**
  * Holgriot: struck or bowed tones whose overtones lie on the intervals of the figure.
  * @param {import('../ts/forge/synthLabs').ForgeVoiceWork} job
  * @param {Float32Array} L written: left
  * @param {Float32Array} R written: right
  * @param {import('../ts/forge/synthLabs').RenderBreath} io
  */
 async function hildegard(job,L,R,io){
  const p=job.params,sr=job.sampleRate,frames=job.frames,BL=64,tones=scaleOf(job.events,sr),P=Math.round(p.partials);
  const spec=mirrorSpectrum(tones,{partials:P,mirror:p.mirror,equave:p.equave}),ratio=spec.ratios,slope=2.2-1.7*p.tilt,random=rng(0x48494c44);
  const base=new Float64Array(P),hard=new Float64Array(P),tau=new Float64Array(P),det=new Float64Array(P);let norm=0;
  for(let k=0;k<P;k++){base[k]=Math.pow(k+1,-slope);hard[k]=Math.exp(-k*(1-p.hardness)*.22);tau[k]=Math.max(.03,p.decay*Math.pow(k+1,-.7));det[k]=p.shimmer*.0012*(.3+.7*random());norm+=base[k]*base[k]}
  norm=.36/Math.sqrt(norm);const mid=(1+p.width)/2,side=(1-p.width)/2,phL=new Float64Array(P),phR=new Float64Array(P),a0=new Float64Array(P),a1=new Float64Array(P);
  const amps=(/** @type {import('../ts/forge/synthLabs').VoiceEnvelope} */ v,/** @type {number} */ i,/** @type {Float64Array} */ out)=>{const g=v.gain(i),gn=clamp(g/v.peak,0,1),age=i/sr,soft=p.dynamics*1.2*(1-gn),level=Math.sqrt(gn);
   for(let k=0;k<P;k++)out[k]=base[k]*norm*((1-p.bow)*v.peak*hard[k]*Math.exp(-age/tau[k])*level+p.bow*g*Math.pow(k+1,-soft))};
  for(let vi=0;vi<job.events.length;vi++){
   const v=voice(job.events[vi],job,p),top=.45*sr,noise=rng(0x9e3779b9^vi*2654435761);let o=v.n0%frames;amps(v,0,a0);
   for(let k=0;k<P;k++)phL[k]=phR[k]=k?noise():0; // spread overtone phases: same spectrum, far lower peaks
   // Mallet noise: a few milliseconds of resonated noise at the strike. Deterministic per note.
   const strike=(1-p.bow)*p.hardness*.22*v.peak,nf=clamp(Math.exp(v.logHz(0))*6,800,7000),nr=Math.exp(-Math.PI*nf*.35/sr),nc=2*nr*Math.cos(TAU*nf/sr);let n1=0,n2=0;
   for(let i=0;i<v.total;i+=BL){
    const count=Math.min(BL,v.total-i),h0=Math.exp(v.logHz(Math.min(i,v.len-1)))/sr,h1=Math.exp(v.logHz(Math.min(i+count,v.len-1)))/sr;amps(v,i+count,a1);
    for(let j=0;j<count;j++){const u=j/count,f=h0+(h1-h0)*u;let l=0,r=0;
     for(let k=0;k<P;k++){const fk=f*ratio[k];if(fk*sr>=top)continue;const a=(a0[k]+(a1[k]-a0[k])*u)*Math.min(1,(top-fk*sr)/(.05*sr));
      const sl=sin1(phL[k]),sr2=det[k]>0?sin1(phR[k]):sl;l+=a*(sl*mid+sr2*side);r+=a*(sr2*mid+sl*side);
      phL[k]+=fk*(1-det[k]);phR[k]+=fk*(1+det[k]);if(phL[k]>=1)phL[k]-=1;if(phR[k]>=1)phR[k]-=1}
     if(strike>0&&i+j<sr*.08){const e=Math.exp(-(i+j)/(sr*.012))*strike,x=(noise()*2-1)*(1-nr),y=x+nc*n1-nr*nr*n2;n2=n1;n1=y;l+=y*e*6;r+=y*e*6}
     if(o<frames){L[o]+=l;R[o]+=r}if(++o>=frames&&v.wrap)o=0}
    a0.set(a1);if((i/BL&63)===0)await io.tick(.8*(vi+i/v.total)/job.events.length);
   }
  }
  // Sympathetic halo: resonators on the figure's own tones answer the dry sound.
  let resonators=0;
  if(p.halo>0&&tones.length){
   const E=p.equave,list=[],maxW=Math.max(...tones.map(t=>t.weight));
   for(const t of tones)for(let n=-6;n<=6;n++){const hz=t.hz*E**n;if(hz>=60&&hz<=Math.min(6000,.4*sr))list.push({hz,w:Math.sqrt(t.weight/maxW)/(1+.35*Math.abs(Math.log2(hz/440)))})}
   list.sort((a,b)=>b.w-a.w);const bank=list.slice(0,48);resonators=bank.length;
   const tail=Math.min(Math.round(p.haloDecay*1.3*sr),12*sr),wrap=p.tailWrap>=.5,dry=new Float32Array(frames);for(let i=0;i<frames;i++)dry[i]=(L[i]+R[i])*.5;
   const gainAll=p.halo*1.6/Math.sqrt(bank.length);
   for(let m=0;m<bank.length;m++){const b=bank[m],r=Math.pow(10,-3/(p.haloDecay*sr)),c=r*Math.cos(TAU*b.hz/sr),s=r*Math.sin(TAU*b.hz/sr),g=Math.sqrt(1-r)*.12*b.w*gainAll;
    const pan=p.width*Math.sin(m*2.39996),gl=g*Math.cos((pan+1)*Math.PI/4),gr=g*Math.sin((pan+1)*Math.PI/4);let zr=0,zi=0;
    for(let i=0;i<frames+tail;i++){const x=i<frames?dry[i]:0,t=x+c*zr-s*zi;zi=s*zr+c*zi;zr=t;const q=i<frames?i:wrap?i%frames:-1;if(q>=0){L[q]+=zr*gl;R[q]+=zr*gr}}
    if((m&3)===0)await io.tick(.8+.2*m/bank.length)}
  }
  return {tones:tones.map(t=>t.hz),ratios:ratio,resonators};
 }

 /* ---------- I · Ingor: a spectrum that is the same at every scale ---------- */
 /**
  * Ingor: endless tones, partials at equal steps under a bell curve that stands still.
  * @param {import('../ts/forge/synthLabs').ForgeVoiceWork} job
  * @param {Float32Array} L written: left
  * @param {Float32Array} R written: right
  * @param {import('../ts/forge/synthLabs').RenderBreath} io
  */
 async function isolde(job,L,R,io){
  const p=job.params,sr=job.sampleRate,frames=job.frames,dur=job.durationSec,BL=64,E=p.equave;
  const D=Math.max(1,Math.min(Math.round(p.density),Math.floor(Math.log(E)/Math.log(1.07)))),step=Math.log(E)/D,lc=Math.log(p.center),top=.45*sr;
  const stepsPerOctave=LN2/step,H=Math.max(1,Math.min(Math.round(p.body),Math.floor(160/Math.max(1,Math.ceil(Math.log(top/18)/step)+2))));
  let hn=0;for(let h=1;h<=H;h++)hn+=Math.pow(h,-3);const norm=.5/Math.sqrt(p.span*stepsPerOctave*.375*hn),halfSpan=p.span/2;
  const bell=(/** @type {number} */ lf)=>{const u=(lf-lc)/LN2/halfSpan;if(u<=-1||u>=1)return 0;const c=Math.cos(Math.PI*u/2);return c*c};
  const edge=(/** @type {number} */ hz)=>hz<=18||hz>=top?0:Math.min(1,(hz-18)/6,(top-hz)/(.05*sr));
  const shape=1+5*p.sharp,pulseGain=1+p.pulse*(.6+p.sharp*.9);
  for(let vi=0;vi<job.events.length;vi++){
   const v=voice(job.events[vi],job,p),rotMax=Math.abs(p.spiral)*(1+v.total/frames);
   const nLo=Math.floor(Math.log(18/v.maxHz)/step-rotMax)-1,nHi=Math.ceil(Math.log(top/v.minHz)/step+rotMax)+1,C=nHi-nLo+1;
   const seed=rng(0x49534f4c^vi*40503),phase=Float64Array.from({length:C*H},seed),w0=new Float32Array(C),w1=new Float32Array(C),pl0=new Float32Array(C),pl1=new Float32Array(C),pr0=new Float32Array(C),pr1=new Float32Array(C),env=new Float32Array(C).fill(-1);
   const weights=(/** @type {number} */ i,/** @type {Float32Array} */ wt,/** @type {Float32Array} */ pl,/** @type {Float32Array} */ pr)=>{const t=v.startSec+i/sr,rot=p.spiral*t/dur,lh=v.logHz(Math.min(i,v.len-1)),g=v.gain(i);
    for(let c=0;c<C;c++){const lf=lh+(nLo+c+rot)*step,hz=Math.exp(lf);let a=bell(lf)*edge(hz);if(a<=0){wt[c]=0;env[c]=-1;continue}
     const slot=(lf-lc)/step;
     if(p.pulse>0){ // every register pulses at its own, loop-synchronous rate
      const perLoop=Math.max(1,Math.round(p.pulseRate*Math.pow(p.pulseRatio,Math.round(slot)/D))),rate=perLoop/dur;
      const e=rate>30?.5:Math.pow(.5+.5*Math.cos(TAU*perLoop*t/dur),shape);env[c]=env[c]<0?e:env[c]+(e-env[c])*.35;a*=(1-p.pulse+p.pulse*env[c])*pulseGain}
     const pan=p.swirl*p.width*Math.sin(TAU*slot*.381966),ang=(pan+1)*Math.PI/4;a*=g*norm;wt[c]=a;pl[c]=a*Math.cos(ang)*Math.SQRT2;pr[c]=a*Math.sin(ang)*Math.SQRT2}
    return lh};
   let o=v.n0%frames,l0=weights(0,w0,pl0,pr0);
   for(let i=0;i<v.total;i+=BL){
    const count=Math.min(BL,v.total-i),l1=weights(i+count,w1,pl1,pr1),t0=v.startSec+i/sr,r0=p.spiral*t0/dur,r1=p.spiral*(t0+count/sr)/dur;
    for(let c=0;c<C;c++){
     if(w0[c]<=0&&w1[c]<=0)continue;
     const fa=Math.exp(l0+(nLo+c+r0)*step)/sr,fb=Math.exp(l1+(nLo+c+r1)*step)/sr,df=(fb-fa)/count,dl=(pl1[c]-pl0[c])/count,dr=(pr1[c]-pr0[c])/count;
     for(let h=1;h<=H;h++){if(Math.max(fa,fb)*h*sr>=top)break;const hg=Math.pow(h,-1.5);let ph=phase[c*H+h-1],f=fa*h,gl=pl0[c]*hg,gr=pr0[c]*hg,q=o;
      for(let j=0;j<count;j++){if(q<frames){const s=sin1(ph);L[q]+=s*gl;R[q]+=s*gr}ph+=f;if(ph>=1)ph-=1;f+=df*h;gl+=dl*hg;gr+=dr*hg;if(++q>=frames&&v.wrap)q=0}
      phase[c*H+h-1]=ph}
    }
    o+=count;if(o>=frames&&v.wrap)o-=frames;w0.set(w1);pl0.set(pl1);pr0.set(pr1);l0=l1;if((i/BL&63)===0)await io.tick((vi+i/v.total)/job.events.length);
   }
  }
  return {components:Math.round(p.span*stepsPerOctave),density:D,body:H};
 }

 /* ---------- Room: 8-line feedback delay network, exact for a loop ---------- */
 // The network is time-periodic with the loop (its slow modulation completes whole
 // cycles), so folding the complete tail back equals the steady state of endless repetition.
 async function room(/** @type {Float32Array} */ L,/** @type {Float32Array} */ R,/** @type {import('../ts/forge/synthLabs').ForgeVoiceWork} */ job,/** @type {import('../ts/forge/synthLabs').RenderBreath} */ io){
  const p=job.params,sr=job.sampleRate,frames=L.length;if(!(p.space>0))return 0;
  const t60=.4+p.size*p.size*7,scale=(.55+p.size*.9)*sr/1000,wrap=p.tailWrap>=.5,tail=wrap?Math.min(Math.round(t60*1.25*sr),14*sr):0,total=frames+tail;
  const ms=[29.7,37.1,41.1,43.7,53.3,59.9,67.3,73.1],n=8,len=ms.map(m=>Math.round(m*scale)|1),size=1<<Math.ceil(Math.log2(Math.max(...len)+64)),mask=size-1;
  const lines=len.map(()=>new Float32Array(size)),fb=len.map(l=>Math.pow(10,-3*l/(t60*sr))),lp=new Float64Array(n),damp=.25+.5*(1-p.size*.5);
  const cyc=[1,2,3,2,1,3,2,1].map(c=>Math.max(1,Math.round(c*job.durationSec*.11))),depth=.0006*sr,pre=Math.round(.012*sr),outL=new Float32Array(frames),outR=new Float32Array(frames);
  // two Schroeder allpasses per input channel smear transients before the network
  const ap=[[5.3,1.7],[6.1,2.3]].map(c=>c.map(m=>{const d=Math.round(m*sr/1000)|1;return {b:new Float32Array(d),i:0,d}}));
  const pass=(/** @type {{ b: Float32Array, i: number, d: number }} */ a,/** @type {number} */ x)=>{const y=a.b[a.i];const z=x+y*.6;a.b[a.i]=z;a.i=a.i+1===a.d?0:a.i+1;return y-z*.6};
  const tap=new Float64Array(n);let w=0,lowL=0,lowR=0;const hp=Math.exp(-TAU*110/sr),wet=p.space*.45;
  for(let i=0;i<total;i++){
   const src=i-pre;let xl=src>=0&&src<frames?L[src]:0,xr=src>=0&&src<frames?R[src]:0;xl=pass(ap[0][1],pass(ap[0][0],xl));xr=pass(ap[1][1],pass(ap[1][0],xr));
   let sum=0;const ti=i/frames;
   for(let k=0;k<n;k++){const d=len[k]+depth*(1+sin1(cyc[k]*ti+k*.13)),pos=w-d+size,i0=Math.floor(pos),f=pos-i0,a=lines[k][i0&mask],b=lines[k][(i0+1)&mask];
    const y=a+(b-a)*f;lp[k]+=(y-lp[k])*damp;tap[k]=lp[k];sum+=lp[k]}
   sum*=2/n;let yl=0,yr=0;
   for(let k=0;k<n;k++){const v=tap[k];lines[k][w&mask]=(k&1?xr:xl)*.5+(v-sum)*fb[k];if(k&1)yr+=k&2?v:-v;else yl+=k&2?-v:v}
   w++;lowL=lowL*hp+yl*(1-hp);lowR=lowR*hp+yr*(1-hp); // the room carries no sub-bass
   const q=i<frames?i:i%frames;outL[q]+=(yl-lowL)*wet;outR[q]+=(yr-lowR)*wet;
   if((i&32767)===0)await io.tick(i/total);
  }
  for(let i=0;i<frames;i++){L[i]+=outL[i];R[i]+=outR[i]}return t60;
 }

 const engines={gaia,hildegard,isolde};
 /* job: {engine,params,events:[{startSec,endSec,pitch:[Hz],gain:[0..1],fadeInSec?,fadeOutSec?}],durationSec,sampleRate,terrain?}
    returns {left,right,sampleRate,report}. Never mutates its input. */
 /**
  * @param {import('../ts/forge/synthLabs').ForgeVoiceJob} job
  * @param {import('../ts/forge/synthLabs').RenderControl} control
  * @returns {Promise<import('../ts/forge/synthLabs').ForgeVoiceSound>}
  */
 async function render(job,{onProgress=/** @type {(progress: number) => void} */ (()=>{}),check=()=>{},cooperative=false}={}){
  const run=engines[job?.engine];if(!run)throw Error('Unknown Forge voice engine');
  const {durationSec,sampleRate:sr}=job;
  if(!Number.isFinite(durationSec)||durationSec<=0||durationSec>600||!Number.isFinite(sr)||sr<8000||sr>192000)throw Error('Invalid Forge voice render bounds');
  const frames=Math.round(durationSec*sr);if(frames<64||frames>24000000)throw Error('The figure is too long for this sample rate');
  let events=(job.events||[]).filter(e=>e&&e.endSec>e.startSec&&e.pitch?.length&&e.gain?.length&&e.gain.some(g=>g>1e-6));
  if(!events.length)throw Error('The carrier figure is empty.');
  // Dense pictures (textures, imported images) can hold thousands of strokes. The 512 that carry
  // the most sound are rendered; the report says how many were left out. Nothing is cut silently.
  const found=events.length,LIMIT=512;
  if(found>LIMIT){const weight=(/** @type {import('../ts/forge/synthLabs').FigureEvent} */ e)=>(e.endSec-e.startSec)*Math.max(...e.gain);events=events.map((e,i)=>/** @type {[number, number, import('../ts/forge/synthLabs').FigureEvent]} */ ([weight(e),i,e])).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).slice(0,LIMIT).sort((a,b)=>a[1]-b[1]).map(x=>x[2])}
  const L=new Float32Array(frames),R=new Float32Array(frames);let stage=0,last=Date.now();const spans=job.params.space>0?[.86,.14]:[1,0];
  const io={async tick(/** @type {number} */ f){check();onProgress(clamp((stage?spans[0]:0)+f*spans[stage],0,.999));if(cooperative&&Date.now()-last>14){await pause();last=Date.now();check()}}};
  const work={...job,events,frames},detail=await run(work,L,R,io);check();stage=1;
  const t60=await room(L,R,work,io);check();
  let peak=0,sum=0;for(let i=0;i<frames;i++){const a=L[i],b=R[i];if(!(a===a&&b===b))throw Error('Invalid Forge voice audio');const m=Math.max(Math.abs(a),Math.abs(b));if(m>peak)peak=m;sum+=a*a+b*b}
  // A transparent safety gain instead of a clipper: the whole cycle is scaled, never distorted.
  const gain=peak*job.params.level>.92?.92/peak:job.params.level,fade=job.params.tailWrap>=.5?0:Math.min(Math.round(.006*sr),frames>>1);
  for(let i=0;i<frames;i++){const e=fade?Math.min(1,(frames-1-i)/fade):1;L[i]*=gain*e;R[i]*=gain*e}
  onProgress(1);
  return {left:L,right:R,sampleRate:sr,report:{engine:job.engine,notes:events.length,omitted:found-events.length,peak:peak*gain,rms:Math.sqrt(sum/(2*frames))*gain,guardDb:20*Math.log10(gain/job.params.level),roomSeconds:t60,...detail}};
 }
 return Object.freeze({render,scaleOf,mirrorSpectrum,prepareTerrain,audibleHz,fft});
}
if(typeof module!=='undefined'&&module.exports)module.exports=createForgeVoicesDSP;
/* Forge Voices runtime (lazy, Forge room only). Turns the current figure into a
   serializable job and renders it in a short-lived Worker: nothing here runs while
   the Live Room plays, and no Worker, timer or buffer outlives a render. */
const __ForgeVoicesRuntime=(()=>{
 let /** @type {string | null} */ scriptURL=null,/** @type {ReturnType<typeof createForgeVoicesDSP> | null} */ direct=null;
 function script(){
  if(!scriptURL){const source=(typeof globalThis.__XenFFT?.workerSource==='function'?globalThis.__XenFFT.workerSource()+'\n':'')+createForgeVoicesDSP.toString()+`
const dsp=createForgeVoicesDSP();onmessage=async e=>{try{const r=await dsp.render(e.data,{onProgress:p=>postMessage({progress:p})});postMessage({result:r},[r.left.buffer,r.right.buffer])}catch(error){postMessage({error:String(error&&error.message||error)})}};`;
   scriptURL=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
   globalThis.__XenWorker?.trackUrl?.(scriptURL)}
  return scriptURL;
 }
 const local=()=>direct??(direct=createForgeVoicesDSP());
 /**
  * One render in its own worker; the worker ends with it.
  * @param {import('../ts/forge/synthLabs').ForgeVoiceJob} job
  * @param {import('../ts/forge/synthLabs').RenderControl} control
  * @returns {Promise<import('../ts/forge/synthLabs').ForgeVoiceSound>}
  */
 function run(job,{check=()=>{},onProgress=/** @type {(progress: number) => void} */ (()=>{}),signal=/** @type {AbortSignal | null} */ (null)}={}){
  const abortErr=()=>new DOMException('Forge voice render cancelled','AbortError');
  if(signal?.aborted)return Promise.reject(abortErr());
  try{check()}catch(error){return Promise.reject(error)}
  if(typeof Worker==='undefined')return local().render(job,{check,onProgress,cooperative:true});
  return new Promise((resolve,reject)=>{
   let /** @type {Worker | null} */ worker=null,/** @type {ReturnType<typeof setInterval> | null} */ timer=null,done=false;
   const onAbort=()=>finish(abortErr());
   const finish=(/** @type {any} */ error,/** @type {import('../ts/forge/synthLabs').ForgeVoiceSound=} */ value)=>{if(done)return;done=true;if(timer!==null){clearInterval(timer);timer=null}if(signal&&typeof signal.removeEventListener==='function')signal.removeEventListener('abort',onAbort);worker?.terminate();error?reject(error):resolve(/** @type {import('../ts/forge/synthLabs').ForgeVoiceSound} */ (value))};
   try{
    if(signal&&typeof signal.addEventListener==='function'){
     if(signal.aborted){finish(abortErr());return}
     signal.addEventListener('abort',onAbort,{once:true});
    }else{
     timer=setInterval(()=>{try{check()}catch(error){finish(error)}},20);
    }
    worker=new Worker(script());
    worker.onmessage=e=>{try{if(signal?.aborted)throw abortErr();check();if(e.data.error)throw Error(e.data.error);if(e.data.result)finish(null,e.data.result);else onProgress(e.data.progress)}catch(error){finish(error)}};
    worker.onerror=e=>finish(Error('Forge voice worker: '+e.message));
    worker.postMessage(job);
   }catch(error){finish(error)}
  });
 }
 // The drawing as height map. Row 0 is the top of the picture (20 kHz), as everywhere in the Forge.
 function terrainOf(/** @type {Xen.SpectralGrid} */ grid){
  const width=grid.width,height=grid.height,data=new Float32Array(width*height);
  for(let x=0;x<width;x++){const column=grid.getColumn(x);for(let y=0;y<height;y++){const v=column[y];if(v>0)data[y*width+x]=v<1?v:1}}
  return {width,height,data};
 }
 const eventsOf=(/** @type {Xen.SpectralGrid} */ grid,/** @type {number} */ durationSec,/** @type {number} */ pitchRatio)=>__FractaliaMaterialRuntime.events(grid,durationSec,pitchRatio)
  .map((/** @type {import('../ts/forge/synthLabs').FigureEvent} */ e)=>({startSec:e.startSec,endSec:e.endSec,pitch:Array.from(e.pitch),gain:Array.from(e.gain),fadeInSec:e.fadeInSec||0,fadeOutSec:e.fadeOutSec||0}));
 /**
  * The painted figure in the voice `machineId`. `__f333Epoch` = the transport: any Stop makes the render void.
  * @param {{ machineId: string, grid: Xen.SpectralGrid, durationSec: number, previewPitchRatio?: number, instrument?: any, onProgress?: (progress: number) => void, signal?: AbortSignal | null }} request
  */
 async function renderCarrier({machineId,grid,durationSec,previewPitchRatio=1,instrument,onProgress,signal}){
  const spec=__ForgeVoices.spec,engine=spec.engineOf(machineId);if(!engine)throw Error('Unknown Forge voice');
  const recipe=spec.recipe(engine,instrument?.[engine]??__ForgeVoices.snapshot()[engine]),transport=__f333Epoch;
  const check=()=>{if(signal?.aborted||transport!==__f333Epoch)throw new DOMException('Forge voice render cancelled','AbortError')};check();
  const events=eventsOf(grid,durationSec,previewPitchRatio);if(!events.length)throw Error('The carrier figure is empty.');
  const context=xt.getContext(),job={engine,params:recipe.params,events,durationSec,sampleRate:context.sampleRate,pitchRatio:previewPitchRatio,terrain:engine==='gaia'?terrainOf(grid):undefined};
  const ac=typeof AbortController!=='undefined'?new AbortController():null;
  const onExtAbort=()=>ac?.abort();
  const unsubStop=ac&&typeof __f333OnStop==='function'?__f333OnStop(()=>ac.abort()):null;
  if(ac&&signal&&typeof signal.addEventListener==='function'){
   if(signal.aborted)ac.abort();
   else signal.addEventListener('abort',onExtAbort,{once:true});
  }
  let /** @type {import('../ts/forge/synthLabs').ForgeVoiceSound} */ result;
  try{
   result=await run(job,{check,onProgress,signal:ac?ac.signal:signal});
  }finally{
   if(unsubStop)unsubStop();
   if(ac&&signal&&typeof signal.removeEventListener==='function')signal.removeEventListener('abort',onExtAbort);
  }
  check();
  const buffer=context.createBuffer(2,result.left.length,result.sampleRate);buffer.copyToChannel(result.left,0);buffer.copyToChannel(result.right,1);
  return {buffer,report:result.report};
 }
 // The panels read the figure the same way the renderer does (pitch classes, mirrored overtones).
 /** @returns {import('../ts/forge/synthLabs').PaintedFigure} */
 function figure(){
  const state=pe.getState(),grid=state.spectralData,durationSec=Zp(state.materialExport.bars,state.materialExport.bpm,state.materialExport.beatsPerBar);
  let /** @type {import('../ts/forge/synthLabs').FigureEvent[]} */ events=[];try{events=eventsOf(grid,durationSec,1)}catch{}
  return {events,durationSec,grid,version:state.renderVersion};
 }
 const api={renderCarrier,figure,dsp:local,terrainOf,run};__ForgeVoices.register(api);return api;
})();
/* Forge Voices · Synth Lab panels for Gahjer, Holgriot and Ingor (lazy, Forge room only).
   KALT: no timers or animation loops. Pictures are redrawn only when the recipe or the
   drawing changes. Sliders answer immediately on screen; the recipe (and with it the
   render) is committed once the hand rests, and a running preview restarts by itself. */
const __ForgeVoiceUI=(()=>{
 /** @type {Record<import('../ts/forge/synthLabs').ForgeVoiceEngine, string[]>} accent, border, ground */
 const ACCENT={gaia:['#34d399','#064e3b','#0c1f1a'],hildegard:['#fbbf24','#78350f','#1f170a'],isolde:['#38bdf8','#0c4a6e','#0a1a24']};
 const pct=(/** @type {number} */ v)=>Math.round(v*100)+' %',ms=(/** @type {number} */ v)=>v<1?Math.round(v*1000)+' ms':v.toFixed(2)+' s',sec=(/** @type {number} */ v)=>v.toFixed(2)+' s',int=(/** @type {number} */ v)=>String(Math.round(v));
 const cents=(/** @type {number} */ r)=>Math.round(1200*Math.log2(r))+' ct';
 // label, value text, one-line meaning. Order is the order on screen.
 /** @type {Record<import('../ts/forge/synthLabs').ForgeVoiceEngine | 'common', import('../ts/forge/synthLabs').VoiceControl[]>} */
 const META={
  gaia:[['reachPitch','Reach · pitch',v=>v.toFixed(2)+' st','How far the orbit looks up and down the picture: which neighbouring voices colour the note.'],
   ['reachTime','Reach · time',ms,'How far it looks back (left ear) and ahead (right ear) in time.'],
   ['lift','Lift',v=>v.toFixed(2),'1 = the orbit just touches the note\'s own line. 0 = centred on it. Negative = it looks upwards.'],
   ['lobes','Lobes',int,'Loops of the orbit. More lobes emphasise higher overtones.'],
   ['relief','Relief',v=>v<.34?'sharp':v<.67?'rolling':'soft','Sharp ridges sound bright and reedy, soft hills round and flute-like.'],
   ['drift','Drift',pct,'The orbit slowly changes shape while a note lasts. Pitch stays exact.'],
   ['dynamics','Dynamics → orbit',pct,'Louder strokes swing a wider orbit and sound richer.'],
   ['anchor','Fundamental',pct,'Keeps the drawn pitch clear, however wild the terrain is.'],
   ['richness','Overtone limit',int,'Highest overtone read from the terrain.']],
  hildegard:[['mirror','Mirror',pct,'0 = ordinary harmonics. 100 % = every overtone moves to an interval that occurs in the figure.'],
   ['partials','Overtones',int,''],['tilt','Brightness',pct,''],
   ['bow','Strike ↔ Bow',v=>v<.2?'struck':v>.8?'bowed':'mixed','Struck tones ring out on their own; bowed tones follow the drawn loudness.'],
   ['decay','Ring time',sec,'How long a struck tone rings. High overtones fade first.'],
   ['hardness','Mallet',v=>v<.34?'felt':v<.67?'wood':'metal',''],
   ['dynamics','Dynamics → colour',pct,'Softer strokes sound darker.'],
   ['halo','Sympathetic halo',pct,'Resonators on the figure\'s own tones answer everything that is played.'],
   ['haloDecay','Halo ring',sec,''],['shimmer','Shimmer',pct,'Slow beating between the left and right overtones.']],
  isolde:[['density','Steps per equave',int,'1 = one partial per equave (the classic endless tone).'],
   ['body','Body',int,'Harmonics of each partial: 1 is glassy, 4 is full.'],
   ['center','Centre',v=>Math.round(v)+' Hz','Where the sound is loudest. It stays there, whatever the pitch does.'],
   ['span','Span',v=>v.toFixed(1)+' oct','Width of the audible window.'],
   ['spiral','Spiral',v=>v===0?'still':(v>0?'+':'')+Math.round(v)+' steps / loop','The whole spectrum climbs or sinks during the loop and arrives exactly where it began.'],
   ['pulse','Pulse depth',pct,'Each register pulses at its own rate.'],
   ['sharp','Pulse sharpness',pct,''],['swirl','Swirl',pct,'Registers are spread around the stereo field and rotate with the spiral.']],
  common:[['attack','Attack',ms,''],['release','Release',ms,'The tail belongs to the note. With wrapping on it continues at the start of the loop.'],
   ['width','Stereo width',pct,''],['space','Room',pct,''],['size','Room size',v=>(.4+v*v*7).toFixed(1)+' s',''],['level','Level',pct,'']]};
 /** @type {Record<string, [label: string, choices: [string, number][], hint: string]>} */
 const RATIOS={equave:['Equave',[['2/1',2],['3/1',3],['3/2',1.5],['φ',1.6180339887]],'The interval at which the sound repeats itself. 2/1 is the octave, 3/1 the tritave.'],
  pulseRate:['Pulses per loop',[['1',1],['2',2],['3',3],['4',4],['5',5],['7',7]],'Pulses of the centre register in one loop. Any number, whole numbers keep the loop seamless.'],
  pulseRatio:['Pulse ratio per equave',[['2',2],['3',3],['3/2',1.5]],'One equave higher pulses this much faster. Rates are rounded to whole pulses per loop.']};
 const parseRatio=(/** @type {string} */ text)=>{const m=String(text).trim().replace(',','.').match(/^(\d*\.?\d+)\s*(?:[/:]\s*(\d*\.?\d+))?$/);if(!m)return NaN;return m[2]?+m[1]/+m[2]:+m[1]};

 /**
  * Moves at once on screen (`onLive`); the recipe changes when the hand rests (`onCommit`).
  * @param {{ engine?: import('../ts/forge/synthLabs').ForgeVoiceEngine, name: string, label: string, format: (value: number) => string, hint: string, value: number, spec: import('../ts/forge/synthLabs').ParamRange, accent: string, onLive: (name: string, value: number) => void, onCommit: () => void }} props
  */
 function Slider({engine,name,label,format,hint,value,spec,accent,onLive,onCommit}){
  const h=P.createElement,[local,setLocal]=P.useState(value);P.useEffect(()=>setLocal(value),[value]);
  return h('label',{title:hint||undefined,style:{display:'grid',gridTemplateColumns:'minmax(0,7.6rem) minmax(0,1fr) 5.2rem',alignItems:'center',gap:8,fontSize:11,color:'#cbd5e1',minHeight:26}},
   h('span',{style:{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}},label),
   h('input',{type:'range','aria-label':label,'data-forge-voice-param':name,min:spec.min,max:spec.max,step:spec.step,value:local,style:{width:'100%',accentColor:accent},
    onChange:e=>{const v=+e.target.value;setLocal(v);onLive(name,v)},onPointerUp:()=>onCommit(),onKeyUp:()=>onCommit(),onBlur:()=>onCommit()}),
   h('span',{style:{textAlign:'right',fontVariantNumeric:'tabular-nums',color:'#f1f5f9'}},format(local)));
 }
 /** @param {{ name: string, value: number, spec: import('../ts/forge/synthLabs').ParamRange, accent: string, onSet: (name: string, value: number) => void }} props */
 function RatioField({name,value,spec,accent,onSet}){
  const h=P.createElement,[label,chips,hint]=RATIOS[name],[text,setText]=P.useState(''),[bad,setBad]=P.useState(false);
  const show=(/** @type {number} */ v)=>{const c=chips.find(c=>Math.abs(c[1]-v)<1e-6);return c?c[0]:String(+v.toFixed(5))};P.useEffect(()=>{setText(show(value));setBad(false)},[value]);
  const commit=()=>{const v=text.trim()==='φ'?1.6180339887:parseRatio(text);if(!(v>=spec.min&&v<=spec.max)){setBad(true);return}setBad(false);onSet(name,v)};
  return h('div',{title:hint,style:{display:'grid',gridTemplateColumns:'minmax(0,7.6rem) minmax(0,1fr)',alignItems:'center',gap:8,fontSize:11,color:'#cbd5e1',minHeight:28}},
   h('span',null,label),
   h('div',{style:{display:'flex',flexWrap:'wrap',gap:4,alignItems:'center'}},
    ...chips.map(([t,v])=>h('button',{key:t,type:'button','data-forge-voice-ratio':name+':'+t,onClick:()=>onSet(name,v),
     style:{padding:'2px 7px',borderRadius:4,border:'1px solid '+(Math.abs(v-value)<1e-6?accent:'#334155'),background:Math.abs(v-value)<1e-6?accent+'22':'transparent',color:'#e2e8f0',fontSize:11}},t)),
    h('input',{type:'text','aria-label':label+' (ratio or number)','data-forge-voice-ratio-input':name,value:text,onChange:e=>setText(e.target.value),onBlur:commit,onKeyDown:e=>{if(e.key==='Enter'){e.preventDefault();commit()}},
     style:{width:'4.6rem',padding:'2px 5px',borderRadius:4,border:'1px solid '+(bad?'#f87171':'#334155'),background:'#0b1220',color:'#f1f5f9',fontSize:11}}),
    name==='equave'?h('span',{style:{color:'#94a3b8'}},cents(value)):null,
    bad?h('span',{role:'alert',style:{color:'#fca5a5'}},'Use '+spec.min+' … '+spec.max+', e.g. 3/2'):null));
 }

 /* Pictures. Each shows what the renderer will actually read. */
 // A magnifier on the longest note: the terrain around it and the path the two ears travel.
 const __gaiaBgCache=/** @type {WeakMap<object, any>} the landscape of the last picture, per canvas */ (new WeakMap());
 function drawGaia(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ W,/** @type {number} */ H,/** @type {string} */ accent,/** @type {import('../ts/forge/synthLabs').ForgeVoiceParams} */ params,/** @type {import('../ts/forge/synthLabs').PaintedFigure} */ fig){
  const cacheKey=ctx.canvas||ctx;
  const ev=fig.events.slice().sort((a,b)=>(b.endSec-b.startSec)*Math.max(...b.gain)-(a.endSec-a.startSec)*Math.max(...a.gain))[0];
  if(!ev){__gaiaBgCache.delete(cacheKey);ctx.fillStyle='#94a3b8';ctx.font='11px monospace';ctx.fillText('Draw a figure: it becomes the landscape.',10,H/2);return}
  const grid=fig.grid,gw=grid.width,gh=grid.height,rowsPerSemi=gh/(12*Math.log2(1000)),hz=ev.pitch[ev.pitch.length>>1];
  const cxg=(ev.startSec+ev.endSec)/2/fig.durationSec*gw,cyg=(1-Math.log(hz/20)/Math.log(1000))*gh-.5;
  const ryg=params.reachPitch*rowsPerSemi,rxg=params.reachTime/fig.durationSec*gw,halfRows=Math.max(4*rowsPerSemi,(Math.abs(params.lift)+1.25)*ryg),halfCols=Math.max(gw*.02,rxg*1.6,halfRows*W/H*.6);
  const figVersion=fig.version??null;
  const cached=__gaiaBgCache.get(cacheKey);
  let image;
  if(cached&&cached.grid===grid&&cached.version===figVersion&&cached.W===W&&cached.H===H&&cached.gw===gw&&cached.gh===gh&&cached.durationSec===fig.durationSec&&cached.cxg===cxg&&cached.cyg===cyg&&cached.halfRows===halfRows&&cached.halfCols===halfCols){
   image=cached.image;
  }else{
   image=ctx.createImageData(W,H);
   const columns=new Map();
   for(let x=0;x<W;x++){let gx=Math.round(cxg+(x/(W-1)*2-1)*halfCols);gx=((gx%gw)+gw)%gw;let c=columns.get(gx);if(!c){c=grid.getColumn(gx);columns.set(gx,c)}
    for(let y=0;y<H;y++){const gy=Math.round(cyg+(y/(H-1)*2-1)*halfRows),v=gy>=0&&gy<gh?Math.min(1,c[gy]||0):0,i=(y*W+x)*4;image.data[i]=14+40*v;image.data[i+1]=30+200*v;image.data[i+2]=34+130*v;image.data[i+3]=255}}
   __gaiaBgCache.set(cacheKey,{grid,version:figVersion,W,H,gw,gh,durationSec:fig.durationSec,cxg,cyg,halfRows,halfCols,image});
  }
  ctx.putImageData(image,0,0);
  const sx=W/2/halfCols,sy=H/2/halfRows,x=W/2,y=H/2,cy=y+params.lift*ryg*sy,lobes=Math.round(params.lobes);
  for(const [color,dir,offset] of /** @type {[color: string, dir: number, offset: number][]} */ ([['#7dd3fc',1,0],['#fdba74',-1,params.width*.6]])){ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.beginPath();
   for(let j=0;j<=240;j++){const a=Math.PI*2*j/240,px=x+dir*Math.max(1,rxg*sx)*Math.cos(a),py=cy-ryg*sy*Math.sin(lobes*a+offset);j?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.stroke()}
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,2.4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#cbd5e1';ctx.font='10px monospace';ctx.fillText('± '+(halfRows/rowsPerSemi).toFixed(1)+' st · ± '+Math.round(halfCols/gw*fig.durationSec*1000)+' ms around the longest note',6,H-5);
 }
 function drawHildegard(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ W,/** @type {number} */ H,/** @type {string} */ accent,/** @type {import('../ts/forge/synthLabs').ForgeVoiceParams} */ params,/** @type {import('../ts/forge/synthLabs').PaintedFigure} */ fig){
  const dsp=__ForgeVoicesRuntime.dsp(),tones=dsp.scaleOf(fig.events),P2=Math.round(params.partials),spec=dsp.mirrorSpectrum(tones,{partials:P2,mirror:params.mirror,equave:params.equave});
  const top=Math.log(P2+1),X=(/** @type {number} */ r)=>8+Math.log(r)/top*(W-16),slope=2.2-1.7*params.tilt;
  ctx.strokeStyle='#33415588';ctx.lineWidth=1;for(let k=1;k<=P2;k++){ctx.beginPath();ctx.moveTo(X(k),H-14);ctx.lineTo(X(k),H-8);ctx.stroke()}
  spec.ratios.forEach((r,k)=>{const a=Math.pow(k+1,-slope*.45),moved=Math.abs(Math.log(r/(k+1)))>.002;ctx.strokeStyle=moved?accent:'#e2e8f0';ctx.lineWidth=moved?2:1.2;ctx.beginPath();ctx.moveTo(X(r),H-16);ctx.lineTo(X(r),H-16-a*(H-30));ctx.stroke()});
  ctx.fillStyle='#94a3b8';ctx.font='10px monospace';ctx.fillText(tones.length<2?'One pitch only: add a second note to mirror':tones.length+' tones · '+spec.intervals.length+' intervals · '+spec.ratios.filter((r,k)=>Math.abs(Math.log(r/(k+1)))>.002).length+' overtones moved',8,11);
 }
 function drawIsolde(/** @type {CanvasRenderingContext2D} */ ctx,/** @type {number} */ W,/** @type {number} */ H,/** @type {string} */ accent,/** @type {import('../ts/forge/synthLabs').ForgeVoiceParams} */ params,/** @type {import('../ts/forge/synthLabs').PaintedFigure} */ fig){
  const E=params.equave,D=Math.max(1,Math.min(Math.round(params.density),Math.floor(Math.log(E)/Math.log(1.07)))),step=Math.log(E)/D,ev=fig.events[0],hz=ev?ev.pitch[0]:220;
  const cx=W/2,cy=H/2+2,R=Math.min(W,H)/2-8,lo=Math.log(20),range=Math.log(1000),half=params.span/2;
  ctx.strokeStyle='#475569';ctx.lineWidth=1;ctx.beginPath();
  for(let i=0;i<=600;i++){const lf=lo+range*i/600,a=lf/Math.log(E)*Math.PI*2,r=4+(lf-lo)/range*R,x=cx+r*Math.cos(a),y=cy-r*Math.sin(a);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();
  for(let n=Math.ceil((lo-Math.log(hz))/step);;n++){const lf=Math.log(hz)+n*step;if(lf>lo+range)break;const u=(lf-Math.log(params.center))/Math.LN2/half,w=Math.abs(u)<1?Math.cos(Math.PI*u/2)**2:0;
   const a=lf/Math.log(E)*Math.PI*2,r=4+(lf-lo)/range*R;ctx.fillStyle=w>0?accent:'#475569';ctx.globalAlpha=w>0?.35+.65*w:.6;ctx.beginPath();ctx.arc(cx+r*Math.cos(a),cy-r*Math.sin(a),w>0?2+4*w:1.5,0,Math.PI*2);ctx.fill()}
  ctx.globalAlpha=1;
  if(params.pulse>0){const rates=[-2,-1,0,1,2].map(o=>Math.max(1,Math.round(params.pulseRate*Math.pow(params.pulseRatio,o))));ctx.fillStyle='#94a3b8';ctx.font='10px monospace';ctx.fillText('pulses / loop: '+rates.join(' · '),8,H-5)}
 }
 const DRAW={gaia:drawGaia,hildegard:drawHildegard,isolde:drawIsolde};
 /** @param {{ engine: import('../ts/forge/synthLabs').ForgeVoiceEngine, params: import('../ts/forge/synthLabs').ForgeVoiceParams, accent: string }} props */
 function Picture({engine,params,accent}){
  const h=P.createElement,ref=P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),grid=pe(s=>s.spectralData),version=pe(s=>s.renderVersion),material=pe(s=>s.materialExport),W=320,H=engine==='isolde'?150:120;
  const fig=P.useMemo(()=>({...__ForgeVoicesRuntime.figure(),version}),[grid,version,material.bars,material.bpm,material.beatsPerBar]);
  const latestRef=P.useRef({engine,params,fig,accent,W,H}),rafRef=P.useRef(/** @type {number | null} */ (null));
  latestRef.current={engine,params,fig,accent,W,H};
  P.useEffect(()=>{
   const paint=()=>{
    rafRef.current=null;
    const canvas=ref.current,ctx=canvas?.getContext('2d');if(!ctx)return;
    const cur=latestRef.current;
    ctx.clearRect(0,0,cur.W,cur.H);
    try{DRAW[cur.engine](ctx,cur.W,cur.H,cur.accent,cur.params,cur.fig)}catch(error){ctx.fillStyle='#fca5a5';ctx.font='11px monospace';ctx.fillText('Picture unavailable',10,20)}
   };
   if(typeof requestAnimationFrame!=='function'){paint();return}
   if(rafRef.current===null)rafRef.current=requestAnimationFrame(paint);
  },[engine,params,fig,accent,W,H]);
  P.useEffect(()=>()=>{if(rafRef.current!==null&&typeof cancelAnimationFrame==='function'){cancelAnimationFrame(rafRef.current);rafRef.current=null}},[]);
  return h('canvas',{ref,width:W,height:H,'data-forge-voice-picture':engine,role:'img','aria-label':engine==='gaia'?'Terrain with the orbit of the longest note; blue is the left ear, orange the right':engine==='hildegard'?'Overtones of each note; coloured lines were moved onto intervals of the figure':'Spiral of partials; bright dots are audible',
   style:{width:'100%',height:'auto',aspectRatio:W+' / '+H,display:'block',borderRadius:5,border:'1px solid '+accent+'55',background:'#070b12'}});
 }

 /** @param {{ engine: import('../ts/forge/synthLabs').ForgeVoiceEngine }} props */
 function Lab({engine}){
  const h=P.createElement,spec=__ForgeVoices.spec,def=spec.engines[engine],[accent,deep,ground]=ACCENT[engine];
  const recipe=P.useSyncExternalStore(__ForgeVoices.subscribe,()=>__ForgeVoices.snapshot()[engine]),report=P.useSyncExternalStore(__ForgeVoices.subscribe,__ForgeVoices.lastReport),failure=P.useSyncExternalStore(__ForgeVoices.subscribe,__ForgeVoices.lastError);
  const [draft,setDraft]=P.useState(recipe.params),pending=P.useRef(/** @type {import('../ts/forge/synthLabs').ForgeVoiceParams | null} */ (null)),[more,setMore]=P.useState(false);
  P.useEffect(()=>{pending.current=null;setDraft(recipe.params)},[recipe]);
  // Commit = one recipe change. If the figure was sounding, it is rendered again and keeps playing.
  // The Forge prepares the new sound by itself; playback resumes as soon as that is ready.
  const resume=P.useRef(/** @type {(() => void) | null} */ (null)),forget=()=>{if(resume.current){resume.current();resume.current=null}};P.useEffect(()=>forget,[]);
  const apply=(/** @type {{ preset: string | null, params: import('../ts/forge/synthLabs').ForgeVoiceParams }} */ next)=>{const sounding=__ForgeTransportAccess.snapshot().phase==='playing'||!!resume.current;forget();
   if(__ForgeVoices.set(engine,next)===recipe||!sounding)return;
   let seenBusy=false;const again=()=>{const phase=__ForgeTransportAccess.snapshot().phase;if(phase!=='idle'){seenBusy=true;return}if(!seenBusy)return;forget();
     if(__ForgeVoices.engineOf(pe.getState().carrierIntegralSelection?.machineId)===engine)__ForgeTransportAccess.activate()};
   const off=__ForgeTransportAccess.subscribe(again),settle=setTimeout(()=>{seenBusy=true;again()},450),limit=setTimeout(forget,20000);
   resume.current=()=>{off();clearTimeout(settle);clearTimeout(limit)}};
  const live=(/** @type {string} */ name,/** @type {number} */ value)=>{pending.current={...(pending.current??recipe.params),[name]:value};setDraft(pending.current)};
  const commit=()=>{if(pending.current){const params=pending.current;pending.current=null;apply({preset:null,params})}};
  const setNow=(/** @type {string} */ name,/** @type {number} */ value)=>{pending.current=null;apply({preset:null,params:{...recipe.params,[name]:value}})};
  const slider=(/** @type {import('../ts/forge/synthLabs').VoiceControl} */ [name,label,format,hint])=>h(Slider,{key:name,engine,name,label,format,hint,value:draft[name],spec:def.params[name],accent,onLive:live,onCommit:commit});
  const ratio=(/** @type {string} */ name)=>h(RatioField,{key:name,name,value:recipe.params[name],spec:def.params[name],accent,onSet:setNow});
  const box={border:'1px solid '+accent+'33',borderRadius:6,padding:'8px 9px',marginTop:8,background:ground},head={fontSize:10,letterSpacing:'.12em',textTransform:'uppercase',color:accent,marginBottom:4};
  const own=/** @type {import('../ts/forge/synthLabs').ForgeVoiceReport | null} */ (report?.engine===engine?report:null),db=(/** @type {number} */ v)=>(20*Math.log10(Math.max(v,1e-6))).toFixed(1);
  return h('section',{'data-forge-voice-lab':engine,style:{padding:'8px 0',color:'#e2e8f0',minWidth:0}},
   h('div',{style:{display:'flex',alignItems:'baseline',gap:8}},h('span',{'aria-hidden':true,style:{fontSize:20,color:accent}},def.glyph),h('strong',{style:{letterSpacing:'.08em'}},def.title.toUpperCase())),
   h('p',{style:{fontSize:11,lineHeight:1.5,color:'#a8b3c4',margin:'5px 0 8px'}},def.summary),
   h(Picture,{engine,params:draft,accent}),
   h('div',{role:'group','aria-label':def.label+' presets',style:{display:'flex',flexWrap:'wrap',gap:5,marginTop:8}},
    ...def.presets.map(p=>h('button',{key:p.id,type:'button','data-forge-voice-preset':p.id,'aria-pressed':recipe.preset===p.id,onClick:()=>{pending.current=null;apply(spec.preset(engine,p.id))},
     style:{padding:'4px 9px',borderRadius:999,border:'1px solid '+(recipe.preset===p.id?accent:'#334155'),background:recipe.preset===p.id?deep:'#0b1220',color:'#f1f5f9',fontSize:11}},p.name))),
   h('div',{style:box},h('div',{style:head},engine==='gaia'?'Orbit':engine==='hildegard'?'Spectrum & touch':'Spiral'),
    engine==='isolde'?ratio('equave'):null,...META[engine].map(slider),engine==='hildegard'?ratio('equave'):null,
    engine==='isolde'?[ratio('pulseRate'),ratio('pulseRatio')]:null),
   h('div',{style:box},
    h('button',{type:'button','aria-expanded':more,'data-forge-voice-more':true,onClick:()=>setMore(v=>!v),style:{...head,background:'none',border:0,padding:0,cursor:'pointer',width:'100%',textAlign:'left',marginBottom:more?4:0}},(more?'▾ ':'▸ ')+'Envelope, stereo & room'),
    more?[...META.common.map(slider),
     h('label',{key:'wrap',title:'Off: tails are cut at the end, for one-shot samples.',style:{display:'flex',alignItems:'center',gap:8,fontSize:11,color:'#cbd5e1',minHeight:26}},
      h('input',{type:'checkbox','data-forge-voice-param':'tailWrap',checked:recipe.params.tailWrap>=.5,onChange:e=>setNow('tailWrap',e.target.checked?1:0),style:{accentColor:accent}}),'Tails continue at the loop start (seamless loop)')]:null),
   h('div',{style:{display:'flex',gap:8,alignItems:'center',marginTop:8}},
    h('button',{type:'button','data-forge-voice-reset':true,onClick:()=>{pending.current=null;apply(spec.recipe(engine))},style:{padding:'4px 9px',borderRadius:4,border:'1px solid #334155',background:'#0b1220',color:'#cbd5e1',fontSize:11}},'Reset '+def.label),
    h('span',{style:{fontSize:10,color:'#7c8798'}},'Play below renders the figure with these settings.')),
   h('p',{role:'status','aria-live':'polite','data-forge-voice-status':failure?'error':own?'rendered':'idle',style:{fontSize:11,lineHeight:1.5,minHeight:32,margin:'8px 0 0',color:failure?'#fca5a5':'#9fb3c8'}},
    failure||(own?own.notes+' notes'+(own.omitted?' (the '+own.notes+' strongest of '+(own.notes+own.omitted)+')':'')+' · peak '+db(own.peak)+' dBFS'+(own.guardDb<-.05?' · levelled '+own.guardDb.toFixed(1)+' dB to stay clean':'')+(own.roomSeconds?' · room '+own.roomSeconds.toFixed(1)+' s':'')+
     (own.resonators?' · '+own.resonators+' halo strings':'')+(own.components?' · '+own.components+' partials per note':''):'Stereo · exact pitch · tails wrap into the loop')));
 }
 return {Lab,parseRatio};
})();
const ForgeVoiceLab=__ForgeVoiceUI.Lab;
