(()=>{"use strict";
/* ROOM5-01 · Room IV · Psychedelic Lab (deferred chunk, evaluated on first open only).
 * Cold by contract: no timers, listeners or audio nodes while the room is closed.
 * One AudioWorklet engine (xen-psylab-v1) on the LIVE AudioContext, routed into the live master
 * input "main" through the shell bridge, so Rec, Loop-Rec and Live Mastering hear it.
 * Tuning is the Main Room's grid (any system, mode, base, muted steps, offsets): nothing assumes 12-EDO.
 * Data owner: localStorage "xensonar.psylab.instruments.v1" (working patch + user patches, view and metronome preferences). The grid is owned by the Main Room.
 * Bounce renders the same engine offline and hands the PCM to __XenMultitrackInbox (durable Material). */
const STORE_KEY='xensonar.psylab.instruments.v1',FORMAT='xensonar.psylab',VERSION=1;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const uid=()=>globalThis.crypto?.randomUUID?.()??(Date.now().toString(36)+Math.random().toString(36).slice(2,8));

/* index, key, label, min, max, default, curve (lin | exp | cube = fine around zero), unit, group */
const PARAMS=[
 [0,'ratioB','B ratio',.125,16,2,'exp','×','hydra'],[1,'ratioC','C ratio',.125,16,3.5,'exp','×','hydra'],
 [2,'fmAB','B → A',0,8,1.2,'lin','','hydra'],[3,'fmBC','C → B',0,8,.8,'lin','','hydra'],
 [4,'fmCA','A → C ring',0,4,.3,'lin','','hydra'],[5,'selfFb','A feedback',0,2,0,'lin','','hydra'],
 [6,'opMix','B in mix',0,1,.2,'lin','','hydra'],[7,'detune','Stereo detune',0,60,8,'lin','ct','hydra'],
 [8,'shepMix','Staircase mix',0,1,0,'lin','','escher'],[9,'shepRate','Rise / fall',-1,1,0,'cube','/s','escher'],
 [10,'shepInterval','Stack interval',1.2,4,2,'exp','×','escher'],
 [11,'fold','Fold',0,1,.15,'lin','','shape'],[12,'cutoff','Cutoff',30,20000,20000,'exp','Hz','shape'],
 [13,'reso','Resonance',0,1,.1,'lin','','shape'],[14,'morph','LP · BP · HP',0,1,0,'lin','','shape'],
 [15,'crush','Dust',0,1,0,'lin','','shape'],
 [16,'attack','Attack',.001,4,.02,'exp','s','env'],[17,'release','Release',.02,12,1.2,'exp','s','env'],
 [18,'glide','Glide',0,2,.04,'lin','s','env'],
 [19,'shiftHz','Shift',-400,400,0,'cube','Hz','spiral'],[20,'shiftMix','Shift mix',0,1,0,'lin','','spiral'],
 [21,'delayTime','Echo time',.01,2,.38,'exp','s','spiral'],[22,'delayFb','Echo feedback',0,1.05,.45,'lin','','spiral'],
 [23,'delayMix','Echo mix',0,1,.3,'lin','','spiral'],[24,'loopShift','Spiral (shift in loop)',-60,60,0,'cube','Hz','spiral'],
 [25,'spread','Ping-pong',0,1,.35,'lin','','spiral'],
 [26,'resMix','Crystal mix',0,1,0,'lin','','crystal'],[27,'resQ','Crystal ring',5,600,80,'exp','Q','crystal'],
 [28,'chaosRate','Chaos speed',.02,30,.4,'exp','','chaos'],[29,'cFold','→ Fold',0,1,0,'lin','','chaos'],
 [30,'cFm','→ FM',0,1,0,'lin','','chaos'],[31,'cShift','→ Shift',0,1,0,'lin','','chaos'],
 [32,'cDelay','→ Echo time',0,1,0,'lin','','chaos'],[33,'cPan','→ Pan',0,1,.2,'lin','','chaos'],
 [34,'cCut','→ Cutoff',0,1,0,'lin','','chaos'],
 [35,'drive','Drive',0,1,.1,'lin','','out'],[36,'level','Level',0,1,.7,'lin','','out'],
 [37,'macro','Pad Y',0,1,0,'lin','','hidden'],[38,'macroDepth','Pad Y depth',0,1,.6,'lin','','out'],
 /* PSY-STAGE1: additive parameters (indices 39..55), all neutral at default so existing patches remain bit-exact */
 [39,'waveMorph','Wave character',0,1,0,'lin','','organic'],[40,'subMix','Sub −1 oct',0,1,0,'lin','','organic'],
 [41,'ringMix','Ring mod (A×B)',0,1,0,'lin','','organic'],[42,'noiseMix','Breath / Noise',0,1,0,'lin','','organic'],
 [43,'noiseTone','Noise color',0,1,.55,'lin','','organic'],[44,'noiseBurst','Breath → Burst',0,1,0,'lin','','organic'],
 [45,'sustain','Sustain',0,1,1,'lin','','env'],
 [46,'modDecay','Decay / Pluck',.01,6,.35,'exp','s','modenv'],[47,'envFm','Env → FM & Fold',0,1,0,'lin','','modenv'],
 [48,'envCut','Env → Cutoff',-1,1,0,'cube','','modenv'],[49,'envPitch','Env → Pitch zap',-24,24,0,'cube','st','modenv'],
 [50,'keyTrack','Filter keytrack',0,1,0,'lin','','shape'],
 [51,'formantMix','Vocal mix',0,1,0,'lin','','space'],[52,'vowel','Vowel (U·O·A·E·I)',0,1,.5,'lin','','space'],
 [53,'echoDamp','Echo damping',0,1,0,'lin','','spiral'],[54,'spaceMix','Space cloud',0,1,0,'lin','','space'],
 [55,'macroCut','Pad Y → Cut/Vowel',-1,1,0,'cube','','out']];
const NPAR=56,BY_KEY=Object.fromEntries(PARAMS.map(p=>[p[1],p]));
const RANGES=(()=>{const lo=new Array(NPAR).fill(0),hi=new Array(NPAR).fill(1),def=new Array(NPAR).fill(0);for(const p of PARAMS){lo[p[0]]=p[3];hi[p[0]]=p[4];def[p[0]]=p[5]}return{lo,hi,def}})();
const GROUPS=[['hydra','HYDRA','Three operators in a feedback ring: A is heard, B bends A, C bends B, A bends C.'],
 ['organic','ORGANIC · WAVE & BREATH','Harmonic warmth, sub-octave, ring modulation and shaped breath / percussive attack noise.'],
 ['escher','ESCHER','Endless staircase: a stack of partials that rises or falls forever. The stack interval is free (2 = octaves, 3 = tritaves …).'],
 ['shape','SHAPE','Wavefolder, morphing filter, keytracking and sample dust.'],
 ['env','ENVELOPE','How notes appear, sustain, vanish and slide.'],
 ['modenv','MOD ENVELOPE · PLUCK & SWEEP','Fast per-note decay envelope onto FM, wavefold, filter cutoff and pitch zap.'],
 ['space','VOCAL & SPACE','Three-band vocal formant morph (U–O–A–E–I) and lush allpass cloud diffuser.'],
 ['spiral','SPIRAL','Frequency shifter and a damped echo whose repeats spiral in pitch.'],
 ['crystal','CRYSTAL','Resonators tuned to the Main Room grid ring along with the sound.'],
 ['chaos','CHAOS','A Lorenz attractor moves the sound. It never repeats.'],['out','OUT','']];
function toUnit(p,v){const[, , ,lo,hi, ,curve]=p;v=clamp(v,lo,hi);if(curve==='exp')return Math.log(v/lo)/Math.log(hi/lo);if(curve==='cube'){const m=Math.max(Math.abs(lo),Math.abs(hi));return .5+.5*Math.cbrt(v/m)}return(v-lo)/(hi-lo)}
function fromUnit(p,t){const[, , ,lo,hi, ,curve]=p;t=clamp(t,0,1);if(curve==='exp')return lo*Math.pow(hi/lo,t);if(curve==='cube'){const m=Math.max(Math.abs(lo),Math.abs(hi)),x=2*t-1;return clamp(m*x*x*x,lo,hi)}return lo+(hi-lo)*t}
function fmt(p,v){const unit=p[7],a=Math.abs(v);const n=a>=1000?v.toFixed(0):a>=100?v.toFixed(1):a>=10?v.toFixed(2):v.toFixed(3);return unit?n+' '+unit:n}
function defaultParams(){return RANGES.def.slice()}
function sanitizeParams(a){const out=defaultParams();if(Array.isArray(a))for(const p of PARAMS){const v=Number(a[p[0]]);if(Number.isFinite(v))out[p[0]]=clamp(v,p[3],p[4])}out[37]=0;return out}

/* Pitch comes from the Main Room grid (ROOM5-02): the Live Room owns tuning, mode, base Hz, muted steps and offsets; this room reads and
   edits them through __NodalBallGrid, draws them with the Live Room's own grid layer and plays the Live Room's keys. There is no second scale here. */
const liveGridParams=()=>{const p=__NodalBallGrid.params();return p?__xenLiveGridParams(p):null};
function gridNotes(p){return uw(p.gridBase,p.gridTuning,p.manualGridMutedSteps??[],p.manualGridStepOffsets??[])}
/* up to eight resonator frequencies, spread over the audible grid degrees (the grid lists them from high to low) */
function gridResonators(p,oct){const notes=p?gridNotes(p):[];if(!notes.length)return[220];const out=[],step=Math.max(1,Math.floor(notes.length/8));
 for(let i=notes.length-1;i>=0&&out.length<8;i-=step)out.push(notes[i]*Math.pow(2,oct));return out}
/*PSY-WORKLET-BEGIN*/
function psyLabWorkletModule(RANGE_LO,RANGE_HI,RANGE_DEF){
 /* Rules of this processor: no allocation, no closures and no function calls with number arguments inside process()
    (a boxed double is garbage on the audio thread). Everything per sample is inlined on typed arrays.
    Phases wrap by integer truncation (x-=x|0), not by Math.floor: no call per sample in any engine. */
 const TS=4096,SIN=new Float32Array(TS+2);for(let i=0;i<TS+2;i++)SIN[i]=Math.sin(2*Math.PI*i/TS); // two guard points: a wrapped phase may be exactly 1
 // Band-limited warm analog saw/brass mip-tables (16 / 8 / 4 / 2 harmonics, Lanczos-smoothed, normalized to unit peak)
 const mkRich=M=>{const t=new Float32Array(TS+2);let pk=0;for(let i=0;i<TS;i++){let s=0;for(let h=1;h<=M;h++){const x=Math.PI*h/(M+1),sig=Math.sin(x)/x;s+=(sig/h)*Math.sin(2*Math.PI*h*i/TS)}t[i]=s;const a=s<0?-s:s;if(a>pk)pk=a}const g=pk>1e-6?1/pk:1;for(let i=0;i<TS;i++)t[i]*=g;t[TS]=t[0];t[TS+1]=t[1];return t};
 const R0=mkRich(16),R1=mkRich(8),R2=mkRich(4),R3=mkRich(2);
 const NV=6,NP=6,NPAR=56,NRES=8,BLOCK=128;
 // Hilbert pair (two 4-section allpass chains, 90 degrees apart), coefficients squared
 const HA=new Float64Array([0.6923878*0.6923878,0.9360654322959*0.9360654322959,0.9882295226860*0.9882295226860,0.9987488452737*0.9987488452737]);
 const HB=new Float64Array([0.4021921162426*0.4021921162426,0.8561710882420*0.8561710882420,0.9722909545651*0.9722909545651,0.9952884791278*0.9952884791278]);
 // Vocal formant centers (U, O, A, E, I) in Hz
 const VF1=new Float64Array([320,450,730,530,270]);
 const VF2=new Float64Array([800,820,1090,1840,2290]);
 const VF3=new Float64Array([2240,2400,2440,2480,3010]);
 const HSIZE=34;
 class XenPsyLabProcessor extends AudioWorkletProcessor{
  constructor(options){super();const o=options?.processorOptions||{};
   this.sr=sampleRate;this.isr=1/sampleRate;this.dead=false;
   this.lo=new Float64Array(RANGE_LO);this.hi=new Float64Array(RANGE_HI);
   this.target=new Float64Array(RANGE_DEF);this.cur=new Float64Array(RANGE_DEF);
   if(Array.isArray(o.params))for(let i=0;i<NPAR&&i<o.params.length;i++){const v=+o.params[i];if(v===v){const c=v<this.lo[i]?this.lo[i]:v>this.hi[i]?this.hi[i]:v;this.target[i]=c;this.cur[i]=c}}
   // voices
   this.vAct=new Uint8Array(NV);this.vGate=new Uint8Array(NV);this.vFast=new Uint8Array(NV);this.vStage=new Uint8Array(NV);this.vId=new Float64Array(NV).fill(-1);this.vAge=new Float64Array(NV);
   this.vHz=new Float64Array(NV);this.vF=new Float64Array(NV);this.vVel=new Float64Array(NV);this.vEnv=new Float64Array(NV);this.vMod=new Float64Array(NV);this.vZap=new Float64Array(NV);this.vPan=new Float64Array(NV);
   this.vPh=new Float64Array(NV*5);this.vPrev=new Float64Array(NV);this.vNSt=new Float64Array(NV);this.vSh=new Float64Array(NV*NP*2);this.vLastL=new Float64Array(NV);this.vLastR=new Float64Array(NV);
   // Absolute frames keep short pointer taps audible even when both port messages
   // are delivered before the processor has rendered a sample.
   this.vStartFrame=new Float64Array(NV);
   this.vReleaseFrame=new Float64Array(NV);
   this.active=0;this.clock=0;
   // Shepard stack (shared by all voices so they climb together)
   this.shU=new Float64Array(NP);for(let j=0;j<NP;j++)this.shU[j]=j/NP;this.shR=new Float64Array(NP);this.shW=new Float64Array(NP);
   // block buffers
   this.bL=new Float32Array(BLOCK);this.bR=new Float32Array(BLOCK);
   // filter, formant, crush, resonators, shifters, delay, space cloud, output
   this.svf=new Float64Array(4);this.fmS=new Float64Array(12);
   // scalar state lives in a typed array: a double stored into an object field is boxed (garbage per block)
   this.st=new Float64Array(16);this.st[7]=-1;this.st[8]=2463534242;this.st[10]=220;
   this.rHz=new Float64Array(NRES);this.rA1=new Float64Array(NRES);this.rA2=new Float64Array(NRES);this.rG=new Float64Array(NRES);this.rY=new Float64Array(NRES*2);this.rN=0;this.rDirty=true;
   if(Array.isArray(o.res))this.setRes(o.res);
   this.H=new Float64Array(HSIZE*4);
   let size=1;while(size<this.sr*2.7)size<<=1;this.dSize=size;this.dMask=size-1;this.dL=new Float32Array(size);this.dR=new Float32Array(size);this.dW=0;this.st[5]=this.cur[21]*this.sr;
   // Space cloud diffuser (4 stereo allpasses + 2 cross-coupled damped tanks, prime lengths scaled to sr)
   const sc=this.sr/44100;
   this.spAL1=new Float32Array(Math.max(16,Math.round(347*sc)));this.spAL2=new Float32Array(Math.max(16,Math.round(773*sc)));
   this.spAR1=new Float32Array(Math.max(16,Math.round(419*sc)));this.spAR2=new Float32Array(Math.max(16,Math.round(881*sc)));
   this.spTL=new Float32Array(Math.max(32,Math.round(2689*sc)));this.spTR=new Float32Array(Math.max(32,Math.round(3491*sc)));
   this.spPos=new Float64Array(6);this.spLp=new Float64Array(2);
   this.dc=new Float64Array(4);this.lz=new Float64Array([.1,0,20]);this.mod=new Float64Array(4);
   this.quiet=0;this.sleepBlocks=Math.ceil(this.sr*1.5/BLOCK);
   // offline bounce: a fixed list of events by frame, no port traffic needed
   this.script=Array.isArray(o.script)?o.script.slice().sort((a,b)=>a.f-b.f):null;this.scriptAt=0;
   /* FX-NET-01: effect mode – an audio INPUT runs through the same chain as the voices (filter, crystal, shifter, spiral echo, space, chaos, drive) */
   this.fxIn=o.fxIn===true;
   this.port.onmessage=e=>this.handle(e.data);
  }
  setRes(list){let n=0;for(let i=0;i<list.length&&n<NRES;i++){const hz=+list[i];if(hz>20&&hz<this.sr*.45)this.rHz[n++]=hz}this.rN=n;this.rDirty=true}
  handle(m){if(!m)return;const t=m.t;
   if(t==='p'){const i=m.i|0;if(i>=0&&i<NPAR){const v=+m.v;if(v===v)this.target[i]=v<this.lo[i]?this.lo[i]:v>this.hi[i]?this.hi[i]:v}}
   else if(t==='all'){const a=m.v;if(a)for(let i=0;i<NPAR&&i<a.length;i++){const v=+a[i];if(v===v)this.target[i]=v<this.lo[i]?this.lo[i]:v>this.hi[i]?this.hi[i]:v}}
   else if(t==='on')this.noteOn(+m.id,+m.hz,m.vel===undefined?1:+m.vel);
   else if(t==='off'){
    for(let v=0;v<NV;v++)if(this.vAct[v]&&this.vId[v]===+m.id){
     const releaseAt=this.vStartFrame[v]+Math.ceil(this.sr*.020);
     if(m.pointerTap&&this.vGate[v]&&!m.fast&&currentFrame<releaseAt)this.vReleaseFrame[v]=releaseAt;
     else{this.vReleaseFrame[v]=0;this.vGate[v]=0;if(m.fast)this.vFast[v]=1}
    }
   }
   else if(t==='bend'){const hz=+m.hz;if(hz>0)for(let v=0;v<NV;v++)if(this.vAct[v]&&this.vId[v]===+m.id)this.vHz[v]=hz<8?8:hz>this.sr*.45?this.sr*.45:hz}
   else if(t==='alloff'){this.vReleaseFrame.fill(0);this.vGate.fill(0)}
   else if(t==='res'){if(Array.isArray(m.hz))this.setRes(m.hz)}
   else if(t==='dispose'){this.dead=true}
  }
  noteOn(id,hz,vel){if(!(hz>0))return;hz=hz<8?8:hz>this.sr*.45?this.sr*.45:hz;
   let v=-1;for(let i=0;i<NV;i++)if(this.vAct[i]&&this.vId[i]===id){v=i;break}
   if(v<0)for(let i=0;i<NV;i++)if(!this.vAct[i]){v=i;break}
   if(v<0){let best=1/0;for(let i=0;i<NV;i++){const score=this.vAge[i]+(this.vGate[i]?1e12:0);if(score<best){best=score;v=i}}} // steal: released first, then oldest
   const fresh=!this.vAct[v];
   if(!fresh){this.st[14]+=this.vLastL[v];this.st[15]+=this.vLastR[v]}else this.active++;
   this.vF[v]=hz;this.vEnv[v]=0;this.vPrev[v]=0;this.vNSt[v]=0;this.vLastL[v]=0;this.vLastR[v]=0;for(let k=0;k<5;k++)this.vPh[v*5+k]=0;for(let k=0;k<NP*2;k++)this.vSh[v*NP*2+k]=0;
   this.vAct[v]=1;this.vGate[v]=1;this.vFast[v]=0;this.vStage[v]=0;this.vMod[v]=1;this.vZap[v]=1;this.vId[v]=id;this.vHz[v]=hz;this.vVel[v]=vel<0?0:vel>1?1:vel;this.vAge[v]=++this.clock;this.vPan[v]=((v*0.6180339887)%1)*2-1;
   this.vStartFrame[v]=currentFrame;this.vReleaseFrame[v]=0;
   this.quiet=0;
  }
  process(inputs,outputs){
   if(this.dead)return false;
   const out=outputs[0];if(!out||!out[0])return true;
   const oL=out[0],oR=out[1]||out[0],n=oL.length;
   if(this.script){const sc=this.script;while(this.scriptAt<sc.length&&sc[this.scriptAt].f<currentFrame+n){this.handle(sc[this.scriptAt].m);this.scriptAt++}}
   const fin=this.fxIn&&inputs[0]&&inputs[0][0]?inputs[0]:null;
   if(fin){const a=fin[0],b=fin[1];for(let i=0;i<a.length;i+=4){const x=a[i],y=b?b[i]:0;if(x>1e-6||x<-1e-6||y>1e-6||y<-1e-6){this.quiet=0;break}}} // effect mode: either stereo channel wakes the engine
   if(this.active===0&&this.quiet>=this.sleepBlocks)return true; // asleep: outputs are already zero
   if(n>this.bL.length){this.bL=new Float32Array(n);this.bR=new Float32Array(n)} // only if a host ever changes the quantum
   this.control(n);this.voices(n);if(fin){const a=fin[0],b=fin[1]||fin[0],bL=this.bL,bR=this.bR;for(let i=0;i<n;i++){bL[i]+=a[i];bR[i]+=b[i]}}this.shape(n);this.formant(n);this.crystal(n);this.shifter(n);this.echo(n);this.space(n);this.output(n,oL,oR);
   return true;
  }
  /* Stage methods take only the block length: number arguments or results would be boxed. Small functions are
     optimised reliably by every JavaScript engine; one huge process() is not. */
  control(n){const cur=this.cur,tg=this.target,isr=this.isr;
   // ---- parameters: one-pole per block (about 20 ms) ----
   const pk=1-Math.exp(-n*isr/.02);for(let i=0;i<NPAR;i++)cur[i]+=(tg[i]-cur[i])*pk;
   // ---- chaos: Lorenz attractor, a few Euler steps per block ----
   const lz=this.lz,mod=this.mod;{let dt=cur[28]*n*isr,steps=1;while(dt/steps>.006)steps++;const h=dt/steps;let x=lz[0],y=lz[1],z=lz[2];
    for(let s=0;s<steps;s++){const dx=10*(y-x),dy=x*(28-z)-y,dz=x*y-2.6666666667*z;x+=dx*h;y+=dy*h;z+=dz*h}
    if(!(x*x+y*y+z*z<1e6)){x=.1;y=0;z=20}lz[0]=x;lz[1]=y;lz[2]=z;
    const mk=1-Math.exp(-n*isr/.03);mod[0]+=(x*.05-mod[0])*mk;mod[1]+=(y*.037-mod[1])*mk;mod[2]+=((z-25)*.05-mod[2])*mk}
   mod[3]=cur[37]*cur[38];
  }
  voices(n){
   const bL=this.bL,bR=this.bR,cur=this.cur,isr=this.isr,mod=this.mod,m0=mod[0],m1=mod[1],macro=mod[3];
   let baseFold=cur[11]+cur[29]*m0*.6+macro*.5;baseFold=baseFold<0?0:baseFold>1?1:baseFold;
   let fmScale=1+cur[30]*m1*1.2+macro*1.5;if(fmScale<0)fmScale=0;
   const baseAB=cur[2]*fmScale*.159154943,baseBC=cur[3]*fmScale*.159154943,iCA=cur[4]*.159154943,iSelf=cur[5]*.159154943; // radians → cycles
   const rB=cur[0],rC=cur[1],opMix=cur[6],det=cur[7]*.00028881; // cents/2 → relative
   const wm=cur[39],hasWm=wm>.0005,subMix=cur[40],hasSub=subMix>.0005,ringMix=cur[41],hasRing=ringMix>.0005;
   const noiseMix=cur[42],hasNoise=noiseMix>.0005,noiseBurst=cur[44];
   const noiseK=hasNoise?1-Math.exp(-6.283185307*(350*Math.pow(36,cur[43]))*isr):0;
   const sus=cur[45],hasSus=sus<.999,modDec=cur[46],decK=1-Math.exp(-isr/modDec),zapTau=modDec*.28<.004?.004:modDec*.28,zapK=1-Math.exp(-isr/zapTau);
   const envFm=cur[47],hasEnvFm=envFm>.0005,envPitch=cur[49],hasPitch=envPitch>.01||envPitch<-.01;
   const atkK=1-Math.exp(-isr/cur[16]),relK=1-Math.exp(-isr/cur[17]),fastK=1-Math.exp(-isr/.045)/* PSY-SUS-01: quick damp when the Sustain key is released */,gk=cur[18]<.001?1:1-Math.exp(-isr/cur[18]);
   // ---- Shepard stack positions for this block ----
   const shepMix=cur[8],shepOn=shepMix>.0005;
   if(shepOn){const shU=this.shU,shR=this.shR,shW=this.shW,du=cur[9]*n*isr/NP,lnI=Math.log(cur[10]);let sum=0;
    for(let j=0;j<NP;j++){let uu=shU[j]+du;uu-=uu|0;if(uu<0)uu+=1;shU[j]=uu;shR[j]=Math.exp(lnI*NP*(uu-.5));const w=.5-.5*Math.cos(6.283185307*uu);shW[j]=w;sum+=w}
    const norm=sum>1e-6?1.6/sum:0;for(let j=0;j<NP;j++)shW[j]*=norm}
   // ---- voices ----
   let cL=this.st[14],cR=this.st[15];
   if(cL>1e-6||cL<-1e-6||cR>1e-6||cR<-1e-6){
    const clkDec=Math.exp(-isr/.0028);
    for(let i=0;i<n;i++){cL*=clkDec;cR*=clkDec;bL[i]=cL;bR[i]=cR}
    this.st[14]=cL<1e-6&&cL>-1e-6?0:cL;this.st[15]=cR<1e-6&&cR>-1e-6?0:cR;
   }else{for(let i=0;i<n;i++){bL[i]=0;bR[i]=0}}
   const panMod=cur[33]*m1;
   let peakMod=0,hzSum=0,hzCnt=0,rng=this.st[8]|0;
   for(let v=0;v<NV;v++){if(!this.vAct[v])continue;
    const releaseAt=this.vReleaseFrame[v];
    if(releaseAt&&currentFrame>=releaseAt){this.vReleaseFrame[v]=0;this.vGate[v]=0}
    const vPh=this.vPh,q=v*5;let pa=vPh[q],pr=vPh[q+1],pb=vPh[q+2],pc=vPh[q+3],ps=vPh[q+4],prev=this.vPrev[v],f=this.vF[v],env=this.vEnv[v],modE=this.vMod[v],zapE=this.vZap[v],nst=this.vNSt[v],stage=this.vStage[v];
    const ft=this.vHz[v],gate=this.vGate[v],vel=this.vVel[v],rk=this.vFast[v]&&fastK>relK?fastK:relK;
    let pan=this.vPan[v]*.55+panMod*(v&1?-1:1);pan=pan<-1?-1:pan>1?1:pan;const gl=Math.cos((pan+1)*.7853981634)*vel*.26,gr=Math.sin((pan+1)*.7853981634)*vel*.26; // headroom: six voices plus echo stay below the soft clipper
    const sh=this.vSh,so=v*NP*2,shR=this.shR,shW=this.shW;
    // Per-block smooth pitch-zap multiplier (avoids Math.pow per sample)
    let pMul=1,pStep=1;
    if(hasPitch&&zapE>1e-5){const zEnd=zapE*Math.exp(-n*isr/zapTau);pMul=Math.pow(2,envPitch*zapE*.083333333333);const pEnd=Math.pow(2,envPitch*zEnd*.083333333333);pStep=Math.pow(pEnd/pMul,1/n)}
    const blkInc=f*pMul*isr;
    const rich=blkInc<.028?R0:blkInc<.056?R1:blkInc<.112?R2:blkInc<.225?R3:SIN;
    // Effective FM / fold scaling from per-voice modEnv (computed cleanly per block when envFm > 0)
    const fmMul=hasEnvFm?(1-envFm*.82+envFm*1.45*modE):1;
    const iAB=baseAB*fmMul,iBC=baseBC*fmMul;
    let fold=hasEnvFm?baseFold+envFm*modE*.45:baseFold;if(fold>1)fold=1;
    const foldG=(1+fold*7)*.25,foldMix=fold*5>1?1:fold*5;
    let sL=0,sR=0;
    for(let i=0;i<n;i++){
     f+=(ft-f)*gk;pMul*=pStep;const inc=f*pMul*isr;
     // C ← A, B ← C
     pc+=inc*rC;pc-=pc|0;if(pc<0)pc+=1;let p=pc+iCA*prev;p-=p|0;if(p<0)p+=1;let x=p*TS,k=x|0;const cOut=inc*rC<.47?SIN[k]+(SIN[k+1]-SIN[k])*(x-k):0;
     pb+=inc*rB;pb-=pb|0;if(pb<0)pb+=1;p=pb+iBC*cOut;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;const bOut=inc*rB<.47?SIN[k]+(SIN[k+1]-SIN[k])*(x-k):0;
     const pm=iAB*bOut+iSelf*prev;
     // A, twice (left / right slightly detuned)
     pa+=inc*(1+det);pa-=pa|0;if(pa<0)pa+=1;pr+=inc*(1-det);pr-=pr|0;if(pr<0)pr+=1;
     p=pa+pm;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;let aL=SIN[k]+(SIN[k+1]-SIN[k])*(x-k);
     if(hasWm)aL+=((rich[k]+(rich[k+1]-rich[k])*(x-k))-aL)*wm;
     p=pr+pm;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;let aR=SIN[k]+(SIN[k+1]-SIN[k])*(x-k);
     if(hasWm)aR+=((rich[k]+(rich[k+1]-rich[k])*(x-k))-aR)*wm;
     if(shepOn){let sL2=0,sR2=0;
      for(let j=0;j<NP;j++){const fi=inc*shR[j];if(fi>.47||fi<.00018)continue;const w=shW[j],s2=so+j*2;
       let ph=sh[s2]+fi*(1+det);ph-=ph|0;if(ph<0)ph+=1;sh[s2]=ph;p=ph+pm;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;sL2+=w*(SIN[k]+(SIN[k+1]-SIN[k])*(x-k));
       ph=sh[s2+1]+fi*(1-det);ph-=ph|0;if(ph<0)ph+=1;sh[s2+1]=ph;p=ph+pm;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;sR2+=w*(SIN[k]+(SIN[k+1]-SIN[k])*(x-k))}
      aL+=(sL2-aL)*shepMix;aR+=(sR2-aR)*shepMix}
     prev=(aL+aR)*.5;
     let yL=aL+(bOut-aL)*opMix,yR=aR+(bOut-aR)*opMix;
     if(hasRing){yL+=(aL*bOut-yL)*ringMix;yR+=(aR*bOut-yR)*ringMix}
     if(hasSub){ps+=inc*.5;ps-=ps|0;if(ps<0)ps+=1;x=ps*TS;k=x|0;const sv=(SIN[k]+(SIN[k+1]-SIN[k])*(x-k))*subMix*.65;yL+=sv;yR+=sv}
     if(foldMix>0){p=yL*foldG;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;yL+=((SIN[k]+(SIN[k+1]-SIN[k])*(x-k))-yL)*foldMix;
      p=yR*foldG;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;yR+=((SIN[k]+(SIN[k+1]-SIN[k])*(x-k))-yR)*foldMix}
     if(hasNoise){rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;const wn=rng*4.656612875245797e-10;nst+=(wn-nst)*noiseK;const nEnv=(1-noiseBurst)+noiseBurst*modE*modE;const nv=nst*noiseMix*nEnv*.75;yL+=nv;yR+=nv}
     if(gate){if(!hasSus){env+=(1-env)*atkK}else if(stage===0){env+=(1-env)*atkK;if(env>=.992)stage=1}else{env+=(sus-env)*decK}}
     else env-=env*rk;
     if(modE>1e-6)modE-=modE*decK;else modE=0;
     if(zapE>1e-6)zapE-=zapE*zapK;else zapE=0;
     sL=yL*env*gl;sR=yR*env*gr;
     bL[i]+=sL;bR[i]+=sR;
    }
    vPh[q]=pa;vPh[q+1]=pr;vPh[q+2]=pb;vPh[q+3]=pc;vPh[q+4]=ps;this.vPrev[v]=prev;this.vF[v]=f;this.vEnv[v]=env;this.vMod[v]=modE;this.vZap[v]=zapE;this.vNSt[v]=nst;this.vStage[v]=stage;this.vLastL[v]=sL;this.vLastR[v]=sR;
    const mEff=modE*(gate?1:env);if(mEff>peakMod)peakMod=mEff;
    hzSum+=f;hzCnt++;
    if(!gate&&env<2e-5){this.vAct[v]=0;this.vId[v]=-1;this.vLastL[v]=0;this.vLastR[v]=0;this.active--}
   }
   this.st[8]=rng;this.st[9]+=(peakMod-this.st[9])*(1-Math.exp(-n*isr/.012));if(hzCnt>0)this.st[10]=hzSum/hzCnt;
  }
  shape(n){
   const bL=this.bL,bR=this.bR,cur=this.cur,sr=this.sr,isr=this.isr,mod=this.mod,m2=mod[2],macro=mod[3];
   // ---- dust (sample and hold) ----
   if(cur[15]>.002){const period=1+cur[15]*cur[15]*60;let ph=this.st[0],hl=this.st[1],hr=this.st[2];
    for(let i=0;i<n;i++){ph+=1;if(ph>=period){ph-=period;hl=bL[i];hr=bR[i]}bL[i]=hl;bR[i]=hr}this.st[0]=ph;this.st[1]=hl;this.st[2]=hr}
   // ---- morphing state variable filter (TPT) with keytracking, mod envelope & Pad Y routing ----
   {let fc=cur[12]*Math.pow(2,cur[34]*m2*3+cur[55]*macro*3+cur[48]*this.st[9]*4);
    if(cur[50]>.001&&this.st[10]>20)fc*=Math.pow(this.st[10]/220,cur[50]);
    fc=fc<25?25:fc>sr*.45?sr*.45:fc;
    if(fc<19000||cur[14]>.001||cur[13]>.12){const g=Math.tan(Math.PI*fc*isr),kq=1/(.5+cur[13]*cur[13]*24.5),a1=1/(1+g*(g+kq)),a2=g*a1,a3=g*a2,mo=cur[14];
     const wl=mo<.5?1-mo*2:0,wb=mo<.5?mo*2:2-mo*2,wh=mo<.5?0:mo*2-1,s=this.svf;
     for(let c=0;c<2;c++){const b=c?bR:bL;let i1=s[c*2],i2=s[c*2+1];
      for(let i=0;i<n;i++){const x=b[i],v3=x-i2,v1=a1*i1+a2*v3,v2=i2+a2*i1+a3*v3;i1=2*v1-i1;i2=2*v2-i2;b[i]=wl*v2+wb*v1+wh*(x-kq*v1-v2)}
      s[c*2]=i1<1e-20&&i1>-1e-20?0:i1;s[c*2+1]=i2<1e-20&&i2>-1e-20?0:i2}}}
  }
  formant(n){
   const cur=this.cur,mix=cur[51];if(mix<=.001)return;
   const bL=this.bL,bR=this.bR,sr=this.sr,isr=this.isr,mod=this.mod,fmS=this.fmS;
   let vow=cur[52]+cur[55]*mod[3]*.45+cur[34]*mod[1]*.3;vow=vow<0?0:vow>1?1:vow;
   const pos=vow*4;let idx=pos|0;if(idx>3)idx=3;const fr=pos-idx,maxF=sr*.42;
   let f1=VF1[idx]+(VF1[idx+1]-VF1[idx])*fr;if(f1>maxF)f1=maxF;
   let f2=VF2[idx]+(VF2[idx+1]-VF2[idx])*fr;if(f2>maxF)f2=maxF;
   let f3=VF3[idx]+(VF3[idx+1]-VF3[idx])*fr;if(f3>maxF)f3=maxF;
   const kq1=.18,kq2=.10,kq3=.085;
   const g1=Math.tan(Math.PI*f1*isr),a11=1/(1+g1*(g1+kq1)),a12=g1*a11,a13=g1*a12;
   const g2=Math.tan(Math.PI*f2*isr),a21=1/(1+g2*(g2+kq2)),a22=g2*a21,a23=g2*a22;
   const g3=Math.tan(Math.PI*f3*isr),a31=1/(1+g3*(g3+kq3)),a32=g3*a31,a33=g3*a32;
   // Unity-peak bandpass normalization (v1 * kq) with vocal 1/f spectral tilt compensation
   const w1=kq1*.85,w2=kq2*2.2,w3=kq3*2.4;
   for(let c=0;c<2;c++){
    const b=c?bR:bL,o=c*6;
    let s11=fmS[o],s12=fmS[o+1],s21=fmS[o+2],s22=fmS[o+3],s31=fmS[o+4],s32=fmS[o+5];
    for(let i=0;i<n;i++){
     const x=b[i];
     const v13=x-s12,v11=a11*s11+a12*v13,v12=s12+a12*s11+a13*v13;s11=2*v11-s11;s12=2*v12-s12;
     const v23=x-s22,v21=a21*s21+a22*v23,v22=s22+a22*s21+a23*v23;s21=2*v21-s21;s22=2*v22-s22;
     const v33=x-s32,v31=a31*s31+a32*v33,v32=s32+a32*s31+a33*v33;s31=2*v31-s31;s32=2*v32-s32;
     const wet=v11*w1+v21*w2+v31*w3;
     b[i]=x+(wet-x)*mix;
    }
    fmS[o]=s11<1e-20&&s11>-1e-20?0:s11;fmS[o+1]=s12<1e-20&&s12>-1e-20?0:s12;
    fmS[o+2]=s21<1e-20&&s21>-1e-20?0:s21;fmS[o+3]=s22<1e-20&&s22>-1e-20?0:s22;
    fmS[o+4]=s31<1e-20&&s31>-1e-20?0:s31;fmS[o+5]=s32<1e-20&&s32>-1e-20?0:s32;
   }
  }
  crystal(n){
   const bL=this.bL,bR=this.bR,cur=this.cur,isr=this.isr;
   // ---- crystal: resonators tuned to the scale ----
   if(cur[26]>.001&&this.rN>0){if(this.rDirty||this.st[7]!==cur[27]){this.st[7]=cur[27];this.rDirty=false;
     for(let r=0;r<this.rN;r++){const w=6.283185307*this.rHz[r]*isr,R=Math.exp(-w/(2*this.st[7]));this.rA1[r]=2*R*Math.cos(w);this.rA2[r]=R*R;this.rG[r]=(1-R*R)*.5}}
    const mix=cur[26],rY=this.rY,rN=this.rN,comp=1.4/Math.sqrt(rN);
    for(let r=0;r<rN;r++){const a1=this.rA1[r],a2=this.rA2[r],g=this.rG[r]*comp*mix,toL=r&1?.35:1,toR=r&1?1:.35;let y1=rY[r*2],y2=rY[r*2+1];
     // each resonator hears the mix so far (dry plus the resonators before it): that thickens the ring on purpose
     for(let i=0;i<n;i++){const x=(bL[i]+bR[i])*.5,y=x+a1*y1-a2*y2;y2=y1;y1=y;bL[i]+=y*g*toL;bR[i]+=y*g*toR}
     rY[r*2]=y1<1e-20&&y1>-1e-20?0:y1;rY[r*2+1]=y2<1e-20&&y2>-1e-20?0:y2}}
  }
  shifter(n){
   const bL=this.bL,bR=this.bR,cur=this.cur,isr=this.isr,mod=this.mod,m0=mod[0];
   // ---- direct frequency shifter (left up, right up; the echo loop spins both ways) ----
   const H=this.H;
   if(cur[20]>.001){const hz=cur[19]+cur[31]*m0*220,inc=hz*isr,mix=cur[20];let ph=this.st[3];
    for(let i=0;i<n;i++){ph+=inc;ph-=ph|0;if(ph<0)ph+=1;let x=ph*TS,k=x|0;const sn=SIN[k]+(SIN[k+1]-SIN[k])*(x-k);let p=ph+.25;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;const cs=SIN[k]+(SIN[k+1]-SIN[k])*(x-k);
     for(let c=0;c<2;c++){const b=c?bR:bL,o=c*HSIZE,inp=b[i];let v=inp;
      for(let s=0;s<4;s++){const q=o+s*4,y=HA[s]*(v+H[q+3])-H[q+1];H[q+1]=H[q];H[q]=v;H[q+3]=H[q+2];H[q+2]=y;v=y}
      const I=H[o+32];H[o+32]=v;v=inp;
      for(let s=0;s<4;s++){const q=o+16+s*4,y=HB[s]*(v+H[q+3])-H[q+1];H[q+1]=H[q];H[q]=v;H[q+3]=H[q+2];H[q+2]=y;v=y}
      b[i]=inp+((I*cs-v*sn)-inp)*mix}}
    this.st[3]=ph}
  }
  echo(n){
   const bL=this.bL,bR=this.bR,cur=this.cur,sr=this.sr,isr=this.isr,mod=this.mod,m2=mod[2];
   const H=this.H;
   // ---- spiral echo: feedback runs through optional damping LP + a second shifter, opposite directions left and right ----
   {const dL=this.dL,dR=this.dR,mask=this.dMask,size=this.dSize,fb=cur[22],mix=cur[23],cross=cur[25]*.5,rightRatio=1+cur[25]*.5;
    let target=cur[21]*(1+cur[32]*m2*.35)*sr;const maxD=(this.dSize-4)/rightRatio;target=target<8?8:target>maxD?maxD:target;
    const inc=cur[24]*isr,spin=inc!==0,damp=cur[53],hasDamp=damp>.001;
    const dampK=hasDamp?1-Math.exp(-6.283185307*(18000*Math.pow(700/18000,damp))*isr):1;
    let w=this.dW,dCur=this.st[5],ph=this.st[4],edL=this.st[11],edR=this.st[12];
    for(let i=0;i<n;i++){dCur+=(target-dCur)*.00025; // tape-like glide when the time moves
     let pos=w-dCur+size;let i0=pos|0;let fr=pos-i0;i0&=mask;const eL=dL[i0]+(dL[(i0+1)&mask]-dL[i0])*fr;
     pos=w-dCur*rightRatio+size;i0=pos|0;fr=pos-i0;i0&=mask;const eR=dR[i0]+(dR[(i0+1)&mask]-dR[i0])*fr;
     let fL=eL+(eR-eL)*cross,fR=eR+(eL-eR)*cross;
     if(spin){ph+=inc;ph-=ph|0;if(ph<0)ph+=1;let x=ph*TS,k=x|0;const sn=SIN[k]+(SIN[k+1]-SIN[k])*(x-k);let p=ph+.25;p-=p|0;if(p<0)p+=1;x=p*TS;k=x|0;const cs=SIN[k]+(SIN[k+1]-SIN[k])*(x-k);
      for(let c=0;c<2;c++){const o=(2+c)*HSIZE,inp=c?fR:fL;let v=inp;
       for(let s=0;s<4;s++){const q=o+s*4,y=HA[s]*(v+H[q+3])-H[q+1];H[q+1]=H[q];H[q]=v;H[q+3]=H[q+2];H[q+2]=y;v=y}
       const I=H[o+32];H[o+32]=v;v=inp;
       for(let s=0;s<4;s++){const q=o+16+s*4,y=HB[s]*(v+H[q+3])-H[q+1];H[q+1]=H[q];H[q]=v;H[q+3]=H[q+2];H[q+2]=y;v=y}
       if(c)fR=I*cs+v*sn;else fL=I*cs-v*sn}}
     if(hasDamp){edL+=(fL-edL)*dampK;edR+=(fR-edR)*dampK;fL=edL;fR=edR}
     // soft saturation keeps feedback above 1 musical instead of exploding
     fL*=fb;fR*=fb;fL=fL>3?1:fL<-3?-1:fL*(27+fL*fL)/(27+9*fL*fL);fR=fR>3?1:fR<-3?-1:fR*(27+fR*fR)/(27+9*fR*fR);
     dL[w]=bL[i]+fL;dR[w]=bR[i]+fR;w=(w+1)&mask;
     bL[i]+=eL*mix;bR[i]+=eR*mix}
    this.dW=w;this.st[5]=dCur;this.st[4]=ph;this.st[11]=edL<1e-20&&edL>-1e-20?0:edL;this.st[12]=edR<1e-20&&edR>-1e-20?0:edR}
  }
  space(n){
   const cur=this.cur,spMix=cur[54];
   if(spMix<=.001){if(this.st[13]){this.spAL1.fill(0);this.spAL2.fill(0);this.spAR1.fill(0);this.spAR2.fill(0);this.spTL.fill(0);this.spTR.fill(0);this.spLp.fill(0);this.st[13]=0}return}
   this.st[13]=1;
   const bL=this.bL,bR=this.bR,isr=this.isr;
   const al1=this.spAL1,al2=this.spAL2,ar1=this.spAR1,ar2=this.spAR2,tl=this.spTL,tr=this.spTR,pos=this.spPos,lp=this.spLp;
   const lAL1=al1.length,lAL2=al2.length,lAR1=ar1.length,lAR2=ar2.length,lTL=tl.length,lTR=tr.length;
   let p0=pos[0]|0,p1=pos[1]|0,p2=pos[2]|0,p3=pos[3]|0,p4=pos[4]|0,p5=pos[5]|0,lpL=lp[0],lpR=lp[1];
   const g=.54,fb=.30+spMix*.54,wet=spMix*.75,dk=1-Math.exp(-6.283185307*4200*isr);
   for(let i=0;i<n;i++){
    let xL=bL[i],xR=bR[i];
    // 2 cascaded Schroeder allpasses per channel
    let d=al1[p0],w=xL+g*d;al1[p0]=w;xL=d-g*w;if(++p0>=lAL1)p0=0;
    d=al2[p1];w=xL+g*d;al2[p1]=w;xL=d-g*w;if(++p1>=lAL2)p1=0;
    d=ar1[p2];w=xR+g*d;ar1[p2]=w;xR=d-g*w;if(++p2>=lAR1)p2=0;
    d=ar2[p3];w=xR+g*d;ar2[p3]=w;xR=d-g*w;if(++p3>=lAR2)p3=0;
    // cross-coupled damped stereo cloud tank
    const oL=tl[p4],oR=tr[p5];
    lpL+=(oL-lpL)*dk;lpR+=(oR-lpR)*dk;
    tl[p4]=xL+lpR*fb;tr[p5]=xR-lpL*fb;
    if(++p4>=lTL)p4=0;if(++p5>=lTR)p5=0;
    bL[i]+=lpL*wet;bR[i]+=lpR*wet;
   }
   pos[0]=p0;pos[1]=p1;pos[2]=p2;pos[3]=p3;pos[4]=p4;pos[5]=p5;
   lp[0]=lpL<1e-20&&lpL>-1e-20?0:lpL;lp[1]=lpR<1e-20&&lpR>-1e-20?0:lpR;
  }
  output(n,oL,oR){
   const bL=this.bL,bR=this.bR,cur=this.cur;
   // ---- drive, DC blocker, level ----
   {const dg=1+cur[35]*7,lvl=cur[36]/(1+cur[35]*.6),dc=this.dc;let peak=0,x1=dc[0],y1=dc[1],x2=dc[2],y2=dc[3];
    // DC blocker first, soft clipper last: the output can never exceed the level setting
    for(let i=0;i<n;i++){let x=bL[i],y=x-x1+.9995*y1;x1=x;y1=y;let a=y*dg;a=a>3?1:a<-3?-1:a*(27+a*a)/(27+9*a*a);a*=lvl;oL[i]=a;if(a>peak)peak=a;else if(-a>peak)peak=-a;
     x=bR[i];y=x-x2+.9995*y2;x2=x;y2=y;a=y*dg;a=a>3?1:a<-3?-1:a*(27+a*a)/(27+9*a*a);a*=lvl;if(oR!==oL)oR[i]=a;if(a>peak)peak=a;else if(-a>peak)peak=-a}
    dc[0]=x1;dc[1]=y1<1e-20&&y1>-1e-20?0:y1;dc[2]=x2;dc[3]=y2<1e-20&&y2>-1e-20?0:y2;
    if(!(peak<=1.5)||!(y1===y1)||!(y2===y2)){ // a non-finite state must never reach the master: silence this block and reset every memory
     for(let i=0;i<n;i++){oL[i]=0;if(oR!==oL)oR[i]=0}this.svf.fill(0);this.fmS.fill(0);this.rY.fill(0);this.H.fill(0);this.dL.fill(0);this.dR.fill(0);this.spAL1.fill(0);this.spAL2.fill(0);this.spAR1.fill(0);this.spAR2.fill(0);this.spTL.fill(0);this.spTR.fill(0);this.spLp.fill(0);this.dc.fill(0);this.vPrev.fill(0);this.vNSt.fill(0);this.vLastL.fill(0);this.vLastR.fill(0);this.st[11]=0;this.st[12]=0;this.st[13]=0;this.st[14]=0;this.st[15]=0;peak=0}
    this.st[6]=peak;this.quiet=this.active===0&&peak<1e-5?this.quiet+1:0;
    if(this.active===0&&this.quiet===this.sleepBlocks){this.dL.fill(0);this.dR.fill(0);this.H.fill(0);this.rY.fill(0);this.svf.fill(0);this.fmS.fill(0);this.spAL1.fill(0);this.spAL2.fill(0);this.spAR1.fill(0);this.spAR2.fill(0);this.spTL.fill(0);this.spTR.fill(0);this.spLp.fill(0);this.dc.fill(0);this.vLastL.fill(0);this.vLastR.fill(0);this.st[11]=0;this.st[12]=0;this.st[13]=0;this.st[14]=0;this.st[15]=0} // going to sleep with clean memories
   }
  }
 }
 registerProcessor('xen-psylab-v1',XenPsyLabProcessor);
}
/*PSY-WORKLET-END*/
const moduleCode=()=>'('+psyLabWorkletModule.toString()+')('+JSON.stringify(RANGES.lo)+','+JSON.stringify(RANGES.hi)+','+JSON.stringify(RANGES.def)+');';
const moduleReady=new WeakMap();
function loadModule(/** @type {BaseAudioContext} */ ctx){let job=moduleReady.get(ctx);if(job)return job;
 job=(async()=>{const code=moduleCode();
  try{
   if(typeof __xenAddWorkletModule==='function')await __xenAddWorkletModule(ctx,code);
   else await ctx.audioWorklet.addModule('data:application/javascript;charset=utf-8,'+encodeURIComponent(code));
  }catch(e){throw e??Error('Psychedelic Lab engine could not be loaded.')}})();
 moduleReady.set(ctx,job);job.catch(()=>{if(moduleReady.get(ctx)===job)moduleReady.delete(ctx)});return job}

/* Live engine: created on the first note, removed when the room closes. Slider moves are coalesced to one message per frame. */
class PsyEngine{
 constructor(options){this.visual=!options||options.visual!==false;this.ctx=null;this.node=null;this.out=null;this.anL=null;this.anR=null;this.split=null;this.starting=null;this.pending=new Map();this.raf=0;this.queue=[];this.params=defaultParams();this.res=[220];this.closed=false;
  /** Lane of the Live Room this engine plays for; none in Room V. @type {string | undefined} */
  this.lane=undefined;
  /** @type {number | undefined} */
  this.laneGain=undefined}
 async ensure(){if(this.node)return this.node;if(this.starting)return this.starting;
  this.starting=(async()=>{const bridge=/** @type {any} */ (__xenMultitrackBridge.current);if(!bridge)throw Error('The audio bridge is not ready: open the Live Room once.');
   const /** @type {AudioContext} */ ctx=await bridge.ensureAudioReady();await loadModule(ctx);if(this.closed)throw Error('Room closed.');
   const node=new AudioWorkletNode(ctx,'xen-psylab-v1',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{params:this.params.slice(),res:this.res.slice()}});
   const out=ctx.createGain();out.gain.value=this.laneGain??1;node.connect(out);
   /* PSY-EQ-01 / LIVE-LANE-01: a Live Room lane (Wave Starter / Keyboard) enters through the lane input of the Live Room like every other synth: the SAME instrument EQ
      of that lane (key keyFor(kind,'instrument'), own device for this synth family) and the Loop-Rec tap. Before, Psy Lab went straight to the master and Loop-Rec
      never heard it. Room V (no lane) stays direct: it is not live playing in the Live Room. */
   let laneIn=null,eqKind=null;if(this.lane){const kind=this.lane==='keyboard'?'keyboard':this.lane==='particle'?'particle':'wave';try{laneIn=__XenLiveLane.input(ctx,kind,bridge.getMasterInput(ctx),'psylab');eqKind=kind}catch{laneIn=null}}
   out.connect(laneIn||bridge.getMasterInput(ctx));this.laneIn=laneIn;this.eqKind=eqKind;
   // The picture (scope + spectrum) needs two analysers; a host that shows no picture (options.visual=false) creates none of them.
   let split=null,anL=null,anR=null;
   if(this.visual){split=ctx.createChannelSplitter(2);anL=ctx.createAnalyser();anR=ctx.createAnalyser();anL.fftSize=anR.fftSize=1024;anL.smoothingTimeConstant=.6;node.connect(split);split.connect(anL,0);split.connect(anR,1)}
   this.ctx=ctx;this.node=node;this.out=out;this.split=split;this.anL=anL;this.anR=anR;
   for(const m of this.queue)node.port.postMessage(m);this.queue.length=0;return node})();
  try{return await this.starting}finally{this.starting=null}}
 send(m){if(this.node)this.node.port.postMessage(m);else{this.queue.push(m);if(this.queue.length>64)this.queue.shift();void this.ensure().catch(()=>{})}}
 flushPending(){if(this.raf){cancelAnimationFrame(this.raf);this.raf=0}if(!this.node||!this.pending.size)return;for(const[k,val]of this.pending)this.node.port.postMessage({t:'p',i:k,v:val});this.pending.clear()}
 setParam(i,v){this.params[i]=v;if(!this.node)return;this.pending.set(i,v);if(!this.raf)this.raf=requestAnimationFrame(()=>{this.raf=0;if(!this.node)return;for(const[k,val]of this.pending)this.node.port.postMessage({t:'p',i:k,v:val});this.pending.clear()})}
 setAll(params){this.params=params.slice();if(this.raf){cancelAnimationFrame(this.raf);this.raf=0}this.pending.clear();if(this.node)this.node.port.postMessage({t:'all',v:this.params})}
 setRes(hz){this.res=hz.slice();if(this.node)this.node.port.postMessage({t:'res',hz:this.res})}
 noteOn(id,hz,vel){this.flushPending();this.send({t:'on',id,hz,vel})}
 noteOff(id,fast,pointerTap){
  const message={t:'off',id};
  if(fast)message.fast=1;
  else if(pointerTap)message.pointerTap=true;
  if(this.node)this.node.port.postMessage(message);
  else if(pointerTap&&this.queue.some(m=>m.t==='on'&&m.id===id))this.send(message);
  else this.queue=this.queue.filter(m=>!(m.id===id&&(m.t==='on'||m.t==='off')));
 }
 bend(id,hz){if(this.node)this.node.port.postMessage({t:'bend',id,hz})}
 allOff(){this.queue.length=0;if(this.node)this.node.port.postMessage({t:'alloff'})}
 dispose(){this.closed=true;if(this.raf){cancelAnimationFrame(this.raf);this.raf=0}const{node,out,split,anL,anR,ctx}=/** @type {{ [Part in 'node' | 'out' | 'split' | 'anL' | 'anR' | 'ctx']: any }} */ (this);this.node=null;this.queue.length=0;if(!node)return;
  try{node.port.postMessage({t:'alloff'});out.gain.setTargetAtTime(0,ctx.currentTime,.04)}catch{}
  this.laneIn=null;setTimeout(()=>{try{node.port.postMessage({t:'dispose'});node.disconnect();out.disconnect();split?.disconnect();anL?.disconnect();anR?.disconnect()}catch{}},400)}/* the lane input belongs to the Live Room and stays (the next Psy Lab engine of this lane reuses it) */
 setLaneGain(g,now){this.laneGain=g;const o=this.out,c=this.ctx;if(!o||!c)return;try{if(now&&c.state!=='running'){o.gain.cancelScheduledValues(c.currentTime);o.gain.setValueAtTime(g,c.currentTime)}else o.gain.setTargetAtTime(g,c.currentTime,now?.003:.02)}catch{}}
}
/* Offline render of the same processor: deterministic, no realtime capture. */
async function bounce({params,res,notes,seconds,sampleRate}){
 const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;const frames=Math.round(seconds*sampleRate),ctx=new Offline(2,frames,sampleRate);
 await loadModule(ctx);const hold=Math.max(.05,seconds-Math.min(seconds*.5,Math.max(.3,params[17]*2.5)));
 const script=[];notes.forEach((hz,i)=>{script.push({f:0,m:{t:'on',id:i+1,hz,vel:1}});script.push({f:Math.round(hold*sampleRate),m:{t:'off',id:i+1}})});
 const node=new AudioWorkletNode(ctx,'xen-psylab-v1',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{params:params.slice(),res:res.slice(),script}});
 node.connect(ctx.destination);const buf=await ctx.startRendering();const L=buf.getChannelData(0),R=buf.getChannelData(1);
 const fade=Math.min(frames,Math.round(.02*sampleRate));for(let i=0;i<fade;i++){const g=i/fade;L[frames-1-i]*=g;R[frames-1-i]*=g}
 let peak=0;for(let i=0;i<frames;i++){const a=Math.abs(L[i]),b=Math.abs(R[i]);if(a>peak)peak=a;if(b>peak)peak=b}
 return{left:L,right:R,sampleRate,peak}}

/* FX-NET-01: any audio through a Psy Lab patch's effect chain (filter, crystal, shifter, spiral echo, space, chaos, drive), offline and deterministic.
   Used by the Wave Editor (effect "Psy Lab FX"); the synth voices stay silent (no notes). channels: Float32Array[] (1 or 2), returns the same count. */
async function fxRender({channels,sampleRate,params,res,mix=1}){
 const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext,n=channels[0].length,ctx=new Offline(2,n,sampleRate);await loadModule(ctx);
 const buf=ctx.createBuffer(2,n,sampleRate);buf.copyToChannel(channels[0],0);buf.copyToChannel(channels[1]||channels[0],1);
 const src=ctx.createBufferSource();src.buffer=buf;const node=new AudioWorkletNode(ctx,'xen-psylab-v1',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',processorOptions:{params:params.slice(),res:(res||[220]).slice(),fxIn:true}});
 const wet=ctx.createGain(),dry=ctx.createGain();wet.gain.value=mix;dry.gain.value=1-mix;src.connect(node);node.connect(wet);wet.connect(ctx.destination);src.connect(dry);dry.connect(ctx.destination);src.start(0);
 const out=await ctx.startRendering();return channels.map((_,c)=>new Float32Array(out.getChannelData(channels.length===1?0:c)))}
/* FX-NET-02: a Psy Lab patch chain as a live (or offline) BUS for other hosts: a stable input gain; the worklet attaches once the module is loaded
   (`ready`); set() moves params / resonator pitches without rebuilding; dispose() ends the processor. */
function fxBus(/** @type {BaseAudioContext} */ ctx,{params,res,dest}){const input=ctx.createGain();let node=null,dead=false;const cur={params:params.slice(),res:(res&&res.length?res:[220]).slice()};
 const ready=loadModule(ctx).then(()=>{if(dead)return;node=new AudioWorkletNode(ctx,'xen-psylab-v1',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',processorOptions:{params:cur.params.slice(),res:cur.res.slice(),fxIn:true}});input.connect(node);node.connect(dest)});
 return {input,ready,set(p2,r2){if(p2)cur.params=p2.slice();if(r2&&r2.length)cur.res=r2.slice();if(node){if(p2)node.port.postMessage({t:'all',v:cur.params});if(r2&&r2.length)node.port.postMessage({t:'res',hz:cur.res})}},
  dispose(){dead=true;try{input.disconnect()}catch{}try{node?.port.postMessage({t:'dispose'});node?.disconnect()}catch{}}}}
/* ---------- patches ---------- */
/* A patch is a sound (the 56 numbers), not a tuning. `grid` is only a suggestion shown next to the patch. */
const patch=(name,grid,over)=>{const params=defaultParams();for(const k in over)params[BY_KEY[k][0]]=over[k];return{id:'factory:'+name,name,grid,params}};
const FACTORY=[
 patch('Liquid Bell','ji',{ratioB:3.5,ratioC:7.07,fmAB:2.2,fmBC:.7,fmCA:.1,opMix:.05,fold:.05,attack:.004,release:2.6,delayTime:.33,delayFb:.5,delayMix:.32,loopShift:.4,detune:6,cPan:.35}),
 patch('Escher Staircase','12edo',{shepMix:1,shepRate:.12,shepInterval:2,ratioB:1.5,ratioC:2,fmAB:.5,fmBC:.3,fmCA:.2,fold:.1,attack:.4,release:3,delayTime:.5,delayFb:.4,delayMix:.25,cutoff:6000,detune:12}),
 patch('Barber Spiral','12edo',{ratioB:1,ratioC:2,fmAB:.6,fmBC:.2,fmCA:0,fold:.12,attack:.01,release:.9,delayTime:.27,delayFb:.86,delayMix:.5,loopShift:7,spread:.8,cutoff:5200,reso:.2}),
 patch('Chaos Insect','22edo',{ratioB:2.76,ratioC:.51,fmAB:4.5,fmBC:3.2,fmCA:2.4,selfFb:.6,fold:.35,crush:.25,attack:.003,release:.35,chaosRate:6,cFm:.8,cPan:.9,cFold:.5,delayTime:.11,delayFb:.6,delayMix:.25,loopShift:-14}),
 patch('Crystal Cave','ji',{ratioB:2,ratioC:5,fmAB:.9,fmBC:.4,fold:.05,attack:.002,release:.25,resMix:.6,resQ:320,delayTime:.62,delayFb:.55,delayMix:.35,loopShift:.25,cutoff:9000}),
 patch('Deep Fold Drone','ji',{ratioB:.5,ratioC:1.5,fmAB:.8,fmBC:.5,fmCA:.4,fold:.7,opMix:.25,attack:1.6,release:6,cutoff:1400,reso:.35,chaosRate:.12,cFold:.7,cCut:.6,cPan:.5,delayTime:.9,delayFb:.6,delayMix:.3,loopShift:-.3,detune:18,drive:.4}),
 patch('Tritave Ghost','bp',{shepMix:.8,shepRate:-.07,shepInterval:3,ratioB:3,ratioC:1.6667,fmAB:1.1,fmBC:.6,fmCA:.5,fold:.2,attack:.25,release:4,shiftHz:5,shiftMix:.35,delayTime:.74,delayFb:.7,delayMix:.4,loopShift:2.2,cShift:.4,chaosRate:.25}),
 patch('Alien Choir','ji',{ratioB:1.005,ratioC:2.99,fmAB:1.6,fmBC:.9,fmCA:.7,opMix:.4,fold:.25,morph:.45,cutoff:1800,reso:.55,shiftHz:11,shiftMix:.5,detune:28,attack:.3,release:2.2,cCut:.5,cShift:.6,chaosRate:.8,delayTime:.42,delayFb:.5,delayMix:.3,loopShift:-3}),
 patch('Velvet Choir','ji',{ratioB:1.004,ratioC:2,fmAB:.35,fmBC:.15,fmCA:.05,opMix:.12,detune:22,waveMorph:.48,subMix:.28,formantMix:.78,vowel:.42,cutoff:4800,keyTrack:.4,attack:.55,release:3.4,chaosRate:.22,cCut:.35,cPan:.45,delayTime:.48,delayFb:.52,delayMix:.28,echoDamp:.55,spaceMix:.6,macroCut:.65}),
 patch('Glass Kalimba','ji',{ratioB:2.756,ratioC:5.4,fmAB:2.1,fmBC:.6,fmCA:.05,opMix:.08,detune:4,ringMix:.24,noiseMix:.32,noiseTone:.72,noiseBurst:.95,sustain:0,modDecay:.42,envFm:.74,envCut:.45,cutoff:2600,keyTrack:.5,attack:.002,release:1.2,resMix:.44,resQ:180,delayTime:.31,delayFb:.42,delayMix:.28,echoDamp:.42,spaceMix:.36}),
 patch('Analog Brass Pad','12edo',{ratioB:1,ratioC:2,fmAB:.25,fmBC:.1,fmCA:0,opMix:.08,detune:18,waveMorph:.86,subMix:.44,sustain:.76,modDecay:.85,envCut:.58,cutoff:880,reso:.22,keyTrack:.55,fold:.08,attack:.12,release:2.4,chaosRate:.18,cCut:.2,cPan:.35,delayTime:.44,delayFb:.4,delayMix:.22,echoDamp:.52,spaceMix:.46,drive:.18,macroCut:.55}),
 patch('Breath Flute','ji',{ratioB:2,ratioC:3,fmAB:.3,fmBC:.1,fmCA:0,opMix:.05,detune:5,waveMorph:.18,noiseMix:.34,noiseTone:.28,noiseBurst:.16,formantMix:.38,vowel:.22,cutoff:3200,reso:.14,keyTrack:.65,attack:.09,release:1.4,chaosRate:.35,cPan:.3,delayTime:.38,delayFb:.44,delayMix:.26,echoDamp:.52,spaceMix:.48,macroCut:.45}),
 patch('Acid Zap Pluck','12edo',{ratioB:1,ratioC:2,fmAB:1.1,fmBC:.4,fmCA:.1,opMix:.12,detune:6,waveMorph:.74,subMix:.32,sustain:.14,modDecay:.24,envFm:.52,envCut:.78,envPitch:7,cutoff:420,reso:.62,keyTrack:.5,fold:.24,attack:.002,release:.45,delayTime:.24,delayFb:.52,delayMix:.34,echoDamp:.46,spaceMix:.22,drive:.26,macroCut:.5}),
 patch('Nebula Cloud','bp',{shepMix:.45,shepRate:.06,shepInterval:3,ratioB:1.5,ratioC:3,fmAB:.55,fmBC:.3,fmCA:.15,opMix:.18,detune:24,waveMorph:.35,subMix:.36,formantMix:.44,vowel:.64,cutoff:3600,reso:.18,attack:1.1,release:4.5,chaosRate:.16,cCut:.32,cPan:.6,delayTime:.68,delayFb:.7,delayMix:.42,loopShift:1.8,echoDamp:.64,spaceMix:.82,macroCut:.55})];
/* `scale` / `root` of patches saved by the first version of this room are kept untouched (never deleted), but no longer used. */
function sanitizePatch(p,fallbackName){const out={id:typeof p?.id==='string'?p.id:'user:'+uid(),name:String(p?.name||fallbackName||'Patch').slice(0,60),params:sanitizeParams(p?.params)};
 if(typeof p?.grid==='string')out.grid=p.grid.slice(0,80);if(typeof p?.scale==='string')out.scale=p.scale.slice(0,2000);const root=Number(p?.root);if(root>=8&&root<=8000)out.root=root;return out}
const GROUP_IDS=new Set(GROUPS.map(g=>g[0]));
function sanitizeCollapsed(c){const out={};if(c&&typeof c==='object')for(const k of Object.keys(c))if(GROUP_IDS.has(k)&&c[k]===true)out[k]=true;return out}
const METRO_DEFAULT={bpm:108,beats:4,vol:.5};
function sanitizeMetro(m){return{bpm:clamp(Number(m?.bpm)||METRO_DEFAULT.bpm,20,400),beats:clamp(Number(m?.beats)||METRO_DEFAULT.beats,.5,64),vol:clamp(Number.isFinite(Number(m?.vol))?Number(m.vol):METRO_DEFAULT.vol,0,1)}}
function loadStore(){try{const raw=localStorage.getItem(STORE_KEY);if(!raw)return null;const data=JSON.parse(raw);if(data?.format!==FORMAT)return null;
  return{working:sanitizePatch(data.working,'Working patch'),user:Array.isArray(data.user)?data.user.slice(0,500).map(p=>sanitizePatch(p)):[],hold:data.hold===true,snap:data.snap!==false,bounceSec:clamp(Number(data.bounceSec)||8,.5,120),
   orient:data.orient==='piano'?'piano':'live',flip:data.flip===true,mirror:data.mirror===true,large:data.large===true,log:data.log===true,edges:data.edges!==false,oct:clamp(Math.round(Number(data.oct)||0),-3,4),metro:sanitizeMetro(data.metro),collapsed:sanitizeCollapsed(data.collapsed)}}catch{return null}}
function saveStore(state){if(globalThis.__XenPsyLabContracts&&globalThis.__XenTs_units)globalThis.__XenTs_units.recordBoundaryShadow('psylab.store.save',globalThis.__XenPsyLabContracts.validatePsyPatch(state?.working));try{localStorage.setItem(STORE_KEY,JSON.stringify({format:FORMAT,version:VERSION,working:state.working,user:state.user,hold:state.hold,snap:state.snap,bounceSec:state.bounceSec,orient:state.orient,flip:state.flip,mirror:state.mirror,large:state.large,log:state.log,edges:state.edges,oct:state.oct,metro:state.metro,collapsed:sanitizeCollapsed(state.collapsed),updatedAt:Date.now()}));return true}catch{return false}}

/* ---------- ROOM5-08: host for the Live Room ----------
   One headless engine per lane ("keyboard", "wave"), so keyboard and Wave Starter may use different patches at the same time.
   No analysers, no mandala, no metronome: nothing is drawn in the Live Room. Sound ids are "psylab:<patch id>" (same pattern as "sample:" / "nodal:").
   The engine is created on the first note of a lane, not before; reading the patch list costs one localStorage read. */
const LiveHost=(()=>{
 const engines=new Map(),active=new Map(),chopTimers=new Map(),PREFIX='psylab:',MAX_PARTICLE_VOICES=6;
 let unsubGrid=null;
 const currentRes=()=>{try{return gridResonators(liveGridParams(),0)}catch{return [220]}};
 const syncGridRes=()=>{const hz=currentRes();for(const r of engines.values())r.engine.setRes(hz)};
 const ensureGridSub=()=>{if(unsubGrid||!engines.size)return;try{if(typeof __NodalBallGrid!=='undefined'&&typeof __NodalBallGrid.subscribe==='function')unsubGrid=__NodalBallGrid.subscribe(syncGridRes)}catch{}};
 const releaseGridSub=()=>{if(unsubGrid&&!engines.size){try{unsubGrid()}catch{}unsubGrid=null}};
 const patches=()=>{const st=loadStore();return FACTORY.concat(st?st.user:[])};
 const isId=v=>typeof v==='string'&&v.startsWith(PREFIX);
 const find=id=>{const pid=isId(id)?id.slice(PREFIX.length):id;return patches().find(q=>q.id===pid)||null};
 const entries=()=>patches().map(q=>({value:PREFIX+q.id,label:q.name,hint:'Psy Lab'+(q.grid?' · '+q.grid:'')+' · Live: EQ, Loop-Rec, Particles & Hold Gate-Chop',originLabel:'Psy Lab'}));
 /* HOT path rule: a note-on never reads storage. The patch of a lane is looked up when the sound id changes (or on prepare(), i.e. when it is chosen / restored). */
 function engineFor(lane,id,reload){let rec=engines.get(lane);if(rec&&rec.id===id&&!reload)return rec.engine;const pt=find(id);if(!pt)return null;
  if(!rec){rec={engine:new PsyEngine({visual:false}),id:null};rec.engine.lane=lane;engines.set(lane,rec);ensureGridSub()}
  rec.id=id;rec.engine.setAll(pt.params);rec.engine.setRes(currentRes());return rec.engine}
 /* ROOM5-11: the processor keeps voice ids in a typed array (numbers only). ROOM5-10 sent string ids ("keyboard:KeyA"), so +id was NaN, no note-off ever matched
    and every Live note sounded until the voices were stolen. Each live note now gets its own number; the string key only lives here. */
 let serial=0;
 const voice=(lane,keyId)=>lane+':'+keyId;
 const clearChop=k=>{const t=chopTimers.get(k);if(t){clearTimeout(t);chopTimers.delete(k)}};
 function enforceParticleCap(){
  const p=[];for(const[k,v]of active)if(k.startsWith('particle:'))p.push([k,v]);
  if(p.length<MAX_PARTICLE_VOICES)return;
  p.sort((a,b)=>a[1].n-b[1].n);
  while(p.length>=MAX_PARTICLE_VOICES){const oldest=p.shift();if(oldest){clearChop(oldest[0]);oldest[1].e.noteOff(oldest[1].n,true);active.delete(oldest[0])}}
 }
 function silence(lane){for(const[k,v]of active)if(!lane||k.startsWith(lane+':')){clearChop(k);v.e.noteOff(v.n);active.delete(k)}if(lane){engines.get(lane)?.engine.allOff()}else{for(const rec of engines.values())rec.engine.allOff()}}
 function drop(lane){silence(lane);const rec=engines.get(lane);if(rec){rec.engine.dispose();engines.delete(lane);releaseGridSub()}}
 function startVoice(lane,keyId,id,hz,vel,macro){const e=engineFor(lane,id);if(!e)return false;if(lane==='particle')enforceParticleCap();if(Number.isFinite(macro)&&e.params[37]!==macro)e.setParam(37,macro);const k=voice(lane,keyId);clearChop(k);const old=active.get(k);if(old)old.e.noteOff(old.n,true);
  const n=++serial;active.set(k,{e,n});e.noteOn(n,hz,vel==null?.8:vel);return true}
 function stopVoice(lane,keyId,fast,pointerTap){const k=voice(lane,keyId);clearChop(k);const v=active.get(k);if(v){v.e.noteOff(v.n,fast,pointerTap);active.delete(k)}}
 return{isId,find,entries,factoryNames:()=>FACTORY.map(q=>q.name),
  prepare(lane,id){const e=engineFor(lane,id,true);if(e)e.ensure().catch(()=>{});return !!e},
  /* PSY-X: the Live Room's X gradient drives the pad regulator of Room IV (param 37, scaled by the patch's own "Pad Y depth"); one value per lane engine, like Room IV's single pad */
  macro(lane,v){const r=engines.get(lane);if(r&&Number.isFinite(v)&&r.engine.params[37]!==v)r.engine.setParam(37,v)},
  start:startVoice,
  /* MOD-SYNTH-01: rhythmic gate-chopping for Thunder Mode / Hold-Pattern-Plan & Particles on sustained Psy Lab patches */
  chopGate(lane,keyId,id,hz,vel,gateMs,macro){
   if(!startVoice(lane,keyId,id,hz,vel,macro))return false;
   const k=voice(lane,keyId),ms=Math.max(35,Math.min(2500,Number.isFinite(gateMs)?gateMs:180));
   chopTimers.set(k,setTimeout(()=>{chopTimers.delete(k);stopVoice(lane,keyId,true)},ms));
   return true;
  },
  bend(lane,keyId,hz){const v=active.get(voice(lane,keyId));if(v)v.e.bend(v.n,hz)},
  stop:stopVoice,
  /* PSY-EXPR-01: B / Left Alt (keyboard expression) = the output gain of the lane; set before the engine exists = applied when it is created */
  gain(lane,g,now){const r=engines.get(lane);if(r)r.engine.setLaneGain(g,now)},
  has(lane,keyId){return active.has(voice(lane,keyId))},
  keys(lane){const o=[];for(const k of active.keys())if(!lane||k.startsWith(lane+':'))o.push(k);return o},
  allOff:silence,drop,
  /* Power off / leaving: no tails at all. Each engine fades its output in ~40 ms and is rebuilt on the next note (prepare() on a restored sound). */
  panic(){for(const k of[...chopTimers.keys()])clearChop(k);for(const lane of[...engines.keys()])drop(lane)},
  dispose(){for(const k of[...chopTimers.keys()])clearChop(k);for(const lane of[...engines.keys()])drop(lane);active.clear()},
  status(){return{lanes:[...engines.keys()],active:active.size,visual:[...engines.values()].map(r=>r.engine.visual),gains:Object.fromEntries([...engines].map(([l,r])=>[l,r.engine.laneGain??1])),eq:Object.fromEntries([...engines].map(([l,r])=>[l,r.engine.eqKind||null]))}}}})();

/* ---------- metronome: for the player only ---------- */
/* Clicks go straight to the speakers (ctx.destination), NOT into the live master input: Rec, Loop-Rec, Live Mastering and the bounce never hear them.
   A 25 ms timer schedules every click 120 ms ahead on the audio clock; it exists only while the metronome runs. */
class Metronome{
 constructor(){this.ctx=null;this.out=null;this.timer=0;this.running=false;this.bpm=108;this.beats=4;this.vol=.5;this.k=0;this.next=0;this.onBeat=null;this.starting=false;this.runId=0}
 async start(){
  if(this.running||this.starting)return;
  this.starting=true;
  const id=++this.runId;
  try{
   const bridge=__xenMultitrackBridge.current;
   if(!bridge)throw Error('The audio bridge is not ready: open the Live Room once.');
   const /** @type {AudioContext} */ ctx=await bridge.ensureAudioReady();
   if(this.runId!==id)return;
   this.ctx=ctx;this.out=ctx.createGain();this.out.gain.value=this.vol;
   this.out.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(ctx)||ctx.destination);
   this.k=0;this.next=ctx.currentTime+.08;this.running=true;this.tick();
  }catch(error){
   if(this.runId!==id)return;
   this.stop();
   throw error;
  }finally{
   if(this.runId===id)this.starting=false;
  }
 }
 stop(){
  this.runId++;this.starting=false;this.running=false;
  clearTimeout(this.timer);this.timer=0;
  const out=this.out,ctx=this.ctx;
  this.out=null;this.ctx=null;
  if(out){
   try{if(ctx)out.gain.setTargetAtTime(0,ctx.currentTime,.01)}catch{}
   setTimeout(()=>{try{out.disconnect()}catch{}},120);
  }
 }
 setVolume(v){this.vol=v;if(this.out&&this.ctx)this.out.gain.setTargetAtTime(v,this.ctx.currentTime,.01)}
 accent(k){const b=this.beats;return k===0||Math.floor(k/b+1e-9)!==Math.floor((k-1)/b+1e-9)}
 tick(){if(!this.running||!this.ctx)return;const ctx=this.ctx,spb=60/this.bpm,id=this.runId,audibleNow=globalThis.__XenVisualClock?.audibleNow?.(ctx)??ctx.currentTime;
  while(this.next<ctx.currentTime+.12){const t=this.next,hi=this.accent(this.k);this.click(t,hi);if(this.onBeat){const wait=Math.max(0,(t-audibleNow)*1000);const cb=this.onBeat;setTimeout(()=>{if(this.running&&this.runId===id&&this.onBeat===cb)cb(hi)},wait)}this.k++;this.next+=spb}
  this.timer=setTimeout(()=>{if(this.runId===id)this.tick()},25)}
 click(t,hi){const ctx=/** @type {AudioContext} */ (this.ctx),o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=hi?1600:1000;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(hi?.9:.6,t+.002);g.gain.exponentialRampToValueAtTime(.0008,t+.045);o.connect(g);g.connect(/** @type {GainNode} */ (this.out));o.start(t);o.stop(t+.06);o.onended=()=>{try{g.disconnect()}catch{}}}
}

