// MORPH-BASS-01 / MORPH-ONSET-01 / MORPH-ROOT-01 (src/post-oct/015d-xen-wave-spaint-core-w01.js):
//  - a warp's change below ~400 Hz comes from a second core at N 8192 (5.9 Hz bins): bass partials stay resolved under a morph
//  - untouched cells stay bit-exact (the bass pass works on differences only); without warp fields it does not run at all
//  - warped partials that an attack brings restart from the source phase: a time-shifted attack is a copy, not a smear
//  - a partial running through an attack (a bass under a kick) is not reset: no clicks from the attack handling
//  - an Expand brush's steep ramp: the partial's frequency sits where its magnitude is (it used to cancel at N 8192)
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
require('../src/audio/00_dsp_primitives.js');
new Function(fs.readFileSync(path.join(__dirname,'..','src/post-oct/015d-xen-wave-spaint-core-w01.js'),'utf8'))();
new Function(fs.readFileSync(path.join(__dirname,'..','src/post-oct/015c-xen-stretch-w01.js'),'utf8'))();
const P=globalThis.__XenSpectralPaintCore,X=globalThis.__XenStretch,SR=48000,R=P.ROWS,span=Math.log(P.maxHz(SR)/P.MIN_HZ);
const mk=new Function('return ('+globalThis.__XenSpectralPaintCoreSource+')')();
const db10=v=>10*Math.log10(Math.max(1e-30,v)),db20=v=>20*Math.log10(Math.max(1e-15,v));
const fill=(field,an,fn)=>{for(let m=0;m<an.lay.frames;m++)for(let r=0;r<R;r++)field[m*R+r]=fn(m,r)};
const saw=(n,f0,h0=16)=>Float32Array.from({length:n},(_,i)=>{let v=0;for(let h=1;h<=h0;h++)v+=.25/h*Math.sin(2*Math.PI*f0*h*i/SR+h*h*.3);return v});
const lcg=seed=>{let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296*2-1}};
const tone=(x,hz,a,b)=>{let r=0,im=0,w=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));r+=x[i]*h*Math.cos(2*Math.PI*hz*i/SR);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/SR);w+=h}return 2*Math.hypot(r,im)/w};
const harmSNR=(y,f0,lo,hi)=>{const a=Math.floor(y.length*.25),N=1<<16,re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<N;i++)re[i]=(y[a+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/N));X.fft(re,im,N);
 let eh=0,eo=0;const bin=SR/N;for(let k=1;k<N/2;k++){const f=k*bin;if(f<lo||f>hi)continue;const e=re[k]*re[k]+im[k]*im[k],d=Math.abs(f/f0-Math.round(f/f0))*f0;if(d<3)eh+=e;else if(d>8)eo+=e}return db10(eh/eo)};
const fifth=Math.log(1.5)/span;

test('bass: a 55 Hz saw morphed up a fifth keeps its partials resolved below 400 Hz (> 18 dB over the gaps, > 12 dB better than N 2048 alone)',()=>{
 const n=SR*3,x=saw(n,55),run=o=>{const an=P.analyze({start:0,channels:[x]},SR,0,n),f=P.createFields(an);fill(f.dy[0],an,()=>fifth);return P.render(an,f,o)};
 const r=run({}),hi=harmSNR(r.channels[0],82.5,40,400),lo=harmSNR(run({bass:false}).channels[0],82.5,40,400);
 assert.ok(r.bass,'the bass pass ran');assert.ok(hi>18&&hi-lo>12,'with the bass pass '+hi.toFixed(1)+' dB, N 2048 alone '+lo.toFixed(1)+' dB');
 assert.ok(Math.abs(db20(tone(r.channels[0],82.5,SR,2*SR)/.25))<1,'the fundamental arrives at 82.5 Hz at level: '+db20(tone(r.channels[0],82.5,SR,2*SR)/.25).toFixed(2)+' dB');
 assert.ok(db20(tone(r.channels[0],55,SR,2*SR)/.25)<-30,'nothing left at 55 Hz');
});

test('untouched stays exact: a morph in the middle leaves the audio 2 windows away bit-exact; gain-only edits and no edits do not start the bass pass',()=>{
 const n=SR*4,rnd=lcg(3),x=Float32Array.from(saw(n,55),(v,i)=>v+.05*rnd()),an=P.analyze({start:0,channels:[x,Float32Array.from(x)]},SR,0,n),f=P.createFields(an);
 const m0=Math.round(1.8*SR/512),m1=Math.round(2.2*SR/512);fill(f.dy[0],an,m=>m>=m0&&m<=m1?fifth:0);fill(f.dy[1],an,m=>m>=m0&&m<=m1?fifth:0);
 const r=P.render(an,f,{ipdLock:true});assert.ok(r.bass,'bass pass ran');
 const lo=Math.round(1.8*SR)-2*8192-4096,hi=Math.round(2.2*SR)+2*8192+4096;let e=0;
 for(let c=0;c<2;c++){const y=r.channels[c];for(let t=0;t<n;t++){if(t>lo&&t<hi)continue;e=Math.max(e,Math.abs(y[t]-x[t]))}}
 assert.ok(db20(e/.6)<-100,'outside the edit '+db20(e/.6).toFixed(1)+' dB');
 const g=P.createFields(an);fill(g.gain[0],an,()=>.5);assert.ok(!P.render(an,g).bass,'gain only: no bass pass');
 const d=P.render(an,P.createFields(an));assert.ok(!d.bass);let de=0;for(let t=0;t<n;t++)de=Math.max(de,Math.abs(d.channels[0][t]-x[t]));assert.ok(db20(de/.6)<-100);
});

test('attacks: noise bursts shifted 6 frames later by the morph come out as copies of the original attack (reset) instead of smeared',()=>{
 const n=SR*3,x=new Float32Array(n),rnd=lcg(1),ons=[];for(let o=SR*.3;o<n-SR*.4;o+=SR*.35){ons.push(o);for(let i=0;i<SR*.06;i++)x[o+i]+=.5*rnd()*Math.exp(-i/(SR*.01))}
 const run=o=>{const an=P.analyze({start:0,channels:[x]},SR,0,n),f=P.createFields(an);fill(f.dx[0],an,()=>6);const y=P.render(an,f,o).channels[0];let att=0,err=0;
  for(const on of ons.slice(1,-1)){const c=on+6*512;for(let i=0;i<SR*.02;i++){att+=y[c+i]**2;err+=(y[c+i]-x[on+i])**2}}return db10(err/att)};
 const on=run({}),off=run({onsetReset:false});
 assert.ok(on<-18&&off>0,'copy error with the reset '+on.toFixed(1)+' dB, without '+off.toFixed(1)+' dB');
});

test('a bass running under kicks, morphed up a fifth: the attack resets add no clicks (highs before the kicks as without them ± 1.5 dB)',()=>{
 const n=SR*3,x=saw(n,55).map(v=>v*.8),kicks=[],rnd=lcg(7);
 for(let o=SR*.25;o<n-SR*.4;o+=SR*.5){kicks.push(o);let ph=0;for(let i=0;i<SR*.3;i++){const f=50+90*Math.exp(-i/(SR*.03));ph+=2*Math.PI*f/SR;x[o+i]+=.6*Math.sin(ph)*Math.exp(-i/(SR*.12))*Math.min(1,(SR*.3-i)/(SR*.02))}
  for(let i=0;i<SR*.02;i++)x[o+i]+=.15*rnd()*Math.exp(-i/(SR*.003))}
 const hp=v=>{const l=X.convolveZeroPhase(v,X.lowpassKernel(1500,SR,600));return Float32Array.from(v,(s,i)=>s-l[i])};
 const run=o=>{const an=P.analyze({start:0,channels:[x]},SR,0,n),f=P.createFields(an);fill(f.dy[0],an,()=>fifth);const H=hp(P.render(an,f,o).channels[0]);let e=0;
  for(const k of kicks)for(let i=k-SR*.1;i<k-SR*.006;i++)e+=H[i]*H[i];return e};
 const d=db10(run({})/run({onsetReset:false}));assert.ok(Math.abs(d)<1.5,'HF before the kicks with resets vs without: '+d.toFixed(2)+' dB');
});

test('Expand brush on a steep ramp, at N 2048 and N 8192: the moved partial sounds where its magnitude is (no cancellation)',()=>{
 const n=SR*3,x=Float32Array.from({length:n},(_,i)=>.22*Math.sin(2*Math.PI*400*i/SR)),u0=P.hzToU(1095,SR);
 for(const N of [2048,8192]){const Q=mk({N,HOP:512}),an=Q.analyze({start:0,channels:[x]},SR,0,n),f=Q.createFields(an);
  fill(f.dy[0],an,(m,r)=>{const u=r/(R-1),d=Math.abs(u-u0)/.38;if(d>=1)return 0;let w=d<=.6?1:(1-d)/.4;w=w*w*(3-2*w);return .7*(u-u0)*w});
  const y=Q.render(an,f,{bass:false}).channels[0];let best=0,bh=0;for(let hz=60;hz<=380;hz+=1){const v=tone(y,hz,SR,2*SR);if(v>best){best=v;bh=hz}}
  assert.ok(db20(best/.22)>-2,'N '+N+': peak '+bh+' Hz at '+db20(best/.22).toFixed(1)+' dB')}
});
