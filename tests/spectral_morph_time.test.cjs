// MORPH-TIME-01 / MORPH-LOCK-01 (src/post-oct/015d-xen-wave-spaint-core-w01.js): time warps of the morph read their source at the
// exact (fractional) position instead of the nearest whole frame, and an attack passing through a stretched band is read at rate 1.
//  - a fractional time shift is exact (it used to be off by up to half a hop)
//  - a band stretched × 2 follows its source smoothly (no repeated / skipped frames), the band below stays untouched
//  - noise bursts stretched × 2 keep their attacks: no pre-echo, the attack is a copy
//  - a slow tremolo is no attack (no locking on swells)
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
require('../src/audio/00_dsp_primitives.js');
new Function(fs.readFileSync(path.join(__dirname,'..','src/post-oct/015d-xen-wave-spaint-core-w01.js'),'utf8'))();
const P=globalThis.__XenSpectralPaintCore,SR=48000,R=P.ROWS,HOP=P.HOP;
const db10=v=>10*Math.log10(Math.max(1e-30,v)),db20=v=>20*Math.log10(Math.max(1e-15,v));
const fill=(field,an,fn)=>{for(let m=0;m<an.lay.frames;m++)for(let r=0;r<R;r++)field[m*R+r]=fn(m,r)};
const lcg=seed=>{let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296*2-1}};
const rowOf=hz=>P.hzToU(hz,SR)*(R-1);
const tone=(x,hz,a,b)=>{let r=0,im=0,w=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));r+=x[i]*h*Math.cos(2*Math.PI*hz*i/SR);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/SR);w+=h}return 2*Math.hypot(r,im)/w};
const run=(x,dxf,opts)=>{const an=P.analyze({start:0,channels:[x]},SR,0,x.length),f=P.createFields(an,['gain','dy','dx']);fill(f.dx[0],an,dxf);return P.render(an,f,{bass:false,...opts}).channels[0]};
const cen0=-P.N/2;/* centre of frame 0 for a session starting at 0 */
const n=SR*4,m0=Math.round(SR/HOP),m1=Math.round(3*SR/HOP),stretch=m=>m<m0?0:m<=m1?.5*(m-m0):.5*(m1-m0);
const inv=sm=>{let lo=0,hi=1e5;for(let it=0;it<80;it++){const mid=(lo+hi)/2;if(mid-stretch(mid)<sm)lo=mid;else hi=mid}return lo};

test('a fractional time shift (0.5 and 2.25 hops) is exact (< −100 dB); whole frames were off by up to half a hop',()=>{
 const envT=t=>1+.8*Math.sin(2*Math.PI*6*t),x=Float32Array.from({length:SR*3},(_,i)=>.3*envT(i/SR)*Math.sin(2*Math.PI*2000*i/SR));
 for(const D of [.5,2.25]){const d=Math.round(D*HOP),err=o=>{const y=run(x,()=>D,o);let e=0,r=0;for(let i=SR;i<2*SR;i++){e+=(y[i]-x[i-d])**2;r+=x[i-d]**2}return db10(e/r)};
  const now=err({}),old=err({exactTime:false});assert.ok(now<-100&&old>0,'shift '+D+': '+now.toFixed(1)+' dB (whole frames '+old.toFixed(1)+' dB)')}
});

test('a band (> 1 kHz) stretched × 2: the tremolo of its tone follows the source smoothly; the 220 Hz tone below stays as it was',()=>{
 const envT=t=>1+.8*Math.sin(2*Math.PI*6*t),x=Float32Array.from({length:n},(_,i)=>.3*envT(i/SR)*Math.sin(2*Math.PI*2000*i/SR)+.3*Math.sin(2*Math.PI*220*i/SR));
 const meas=o=>{const y=run(x,(m,r)=>r>rowOf(1000)?stretch(m):0,o),env=[];for(let a=Math.round(1.3*SR);a<2.7*SR;a+=240){let re=0,im=0;for(let i=a;i<a+240;i++){re+=y[i]*Math.cos(2*Math.PI*2000*i/SR);im+=y[i]*Math.sin(2*Math.PI*2000*i/SR)}env.push(2*Math.hypot(re,im)/240)}
  let best=1e9;for(let lag=-12;lag<=12;lag++){let e=0,r=0,k=0;for(let a=Math.round(1.3*SR);a<2.7*SR;a+=240,k++){const om=(a+120+lag*20-cen0)/HOP,sm=om-stretch(om),want=.3*envT((cen0+sm*HOP)/SR);e+=(env[k]-want)**2;r+=want*want}best=Math.min(best,db10(e/r))}
  let rough=0,rr=0;for(let k=1;k+1<env.length;k++){rough+=(env[k+1]-2*env[k]+env[k-1])**2;rr+=env[k]**2}return {y,err:best,rough:db10(rough/rr)}};
 const now=meas({}),old=meas({exactTime:false,attackLock:false});
 assert.ok(now.err<-35&&now.rough<-40,'envelope error '+now.err.toFixed(1)+' dB, roughness '+now.rough.toFixed(1)+' dB');
 assert.ok(now.rough<old.rough-6,'smoother than whole frames: '+now.rough.toFixed(1)+' vs '+old.rough.toFixed(1)+' dB');
 assert.ok(Math.abs(db20(tone(now.y,220,SR,3*SR)/.3))<.1,'220 Hz below the band: '+db20(tone(now.y,220,SR,3*SR)/.3).toFixed(2)+' dB');
});

test('noise bursts stretched × 2 keep their attacks: no pre-echo (< −28 dB), the attack is a copy (< −15 dB) — without the lock they smear',()=>{
 const x=new Float32Array(n),rnd=lcg(4),ons=[];for(let o=Math.round(1.1*SR);o<2.9*SR;o+=Math.round(.3*SR)){ons.push(o);for(let i=0;i<SR*.05;i++)x[o+i]+=.5*rnd()*Math.exp(-i/(SR*.008))}
 const meas=o=>{const y=run(x,m=>stretch(m),o);let pre=0,att=0,err=0;
  for(const on of ons){const sm=(on-cen0)/HOP,c0=Math.round(on+(inv(sm)-sm)*HOP);let c=c0,bc=-1;for(let d=-1500;d<=1500;d++){let s=0;for(let i=0;i<480;i+=2)s+=y[c0+d+i]*x[on+i];if(s>bc){bc=s;c=c0+d}}
   for(let i=c-SR*.04;i<c-SR*.004;i++)pre+=y[i]**2;for(let i=0;i<SR*.015;i++){att+=y[c+i]**2;err+=(y[c+i]-x[on+i])**2}}return {pre:db10(pre/att),err:db10(err/att)}};
 const now=meas({}),off=meas({attackLock:false});
 assert.ok(now.pre<-28&&now.err<-15,'pre-echo '+now.pre.toFixed(1)+' dB, copy error '+now.err.toFixed(1)+' dB');
 assert.ok(off.pre>-20,'without the lock: pre-echo '+off.pre.toFixed(1)+' dB');
});
