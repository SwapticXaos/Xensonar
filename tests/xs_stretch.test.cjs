// XS-STRETCH-01: XenSonar Hybrid Time-Stretch / Pitch-Shift (src/post-oct/015c-xen-stretch-w01.js).
// Contract: exact at rate 1 (also across attack resets and segment cuts), exact band split, pitch-true stretch of sines,
// bass partials resolved (multi-resolution beats one 2048 window by far), attacks kept as exact copies without pre-echo,
// a bass running under kicks gets no clicks from the attack handling, stereo image and mono compatibility kept.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
require('../src/audio/00_dsp_primitives.js');
new Function(fs.readFileSync(path.join(__dirname,'..','src/post-oct/015c-xen-stretch-w01.js'),'utf8'))();
const X=globalThis.__XenStretch,SR=48000;
const db20=v=>20*Math.log10(Math.max(1e-15,v)),db10=v=>10*Math.log10(Math.max(1e-30,v));
const sine=(n,hz,a=.3)=>Float32Array.from({length:n},(_,i)=>a*Math.sin(2*Math.PI*hz*i/SR));
const tone=(x,hz,a,b)=>{let r=0,im=0,w=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));r+=x[i]*h*Math.cos(2*Math.PI*hz*i/SR);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/SR);w+=h}return 2*Math.hypot(r,im)/w};
const maxErr=(y,x)=>{let e=0;for(let i=0;i<x.length;i++)e=Math.max(e,Math.abs(y[i]-x[i]));return e};
const lcg=seed=>{let s=seed>>>0;return ()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296*2-1}};
const fwdMap=(knots,f)=>t0=>{for(let i=1;i<knots.length;i++)if(t0<=knots[i][0]){const [x0,y0]=knots[i-1],[x1,y1]=knots[i];return y0+(t0-x0)*(y1-y0)/(x1-x0)}return t0*f};
const saw55=n=>Float32Array.from({length:n},(_,i)=>{let v=0;for(let h=1;h<=24;h++)v+=.25/h*Math.sin(2*Math.PI*55*h*i/SR+h*h*.3);return v});
const harmSNR=(y,f0,lo,hi)=>{const a=Math.floor(y.length*.25),N=1<<16,re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<N;i++){const w=.5-.5*Math.cos(2*Math.PI*i/N);re[i]=(y[a+i]||0)*w}X.fft(re,im,N);
 let eh=0,eo=0;const bin=SR/N;for(let k=1;k<N/2;k++){const f=k*bin;if(f<lo||f>hi)continue;const e=re[k]*re[k]+im[k]*im[k],d=Math.abs(f/f0-Math.round(f/f0))*f0;if(d<3)eh+=e;else if(d>8)eo+=e}return db10(eh/eo)};

test('rate 1 is exact: the phase vocoder of a band, also with an attack reset and segment cuts (< −120 dB)',()=>{
 const n=SR*2,rnd=lcg(3),x=Float32Array.from({length:n},(_,i)=>.3*Math.sin(2*Math.PI*440*i/SR)+(i>SR?.2*rnd():0)),id=t=>t;
 for(const [N,seg,zone] of [[2048,false,{pre:0,post:0}],[8192,true,{pre:0,post:0,fade:192}],[512,true,{pre:0,post:0,fade:64}]]){
  const y=X.stretchBand([x],N,N/4,id,n,[{t:SR}],seg,zone)[0];
  assert.ok(db20(maxErr(y,x)/.5)<-120,'N '+N+': '+db20(maxErr(y,x)/.5).toFixed(1)+' dB');
 }
 const r=X.stretch([x],SR,{time:1,pitch:1});assert.ok(db20(maxErr(r.channels[0],x)/.5)<-120);
});

test('the band split is exactly complementary (bands add up to the input)',()=>{
 const n=SR,rnd=lcg(5),x=Float32Array.from({length:n},()=>.3*rnd()),plan=X.bandPlan(SR),rest=Float32Array.from(x),sum=new Float64Array(n);
 for(const c of plan.cross){const b=X.convolveZeroPhase(rest,X.lowpassKernel(c.fc,SR,c.trans));for(let i=0;i<n;i++){sum[i]+=b[i];rest[i]-=b[i]}}
 for(let i=0;i<n;i++)sum[i]+=rest[i];
 assert.ok(db20(maxErr(sum,x)/.3)<-120,'split error '+db20(maxErr(sum,x)/.3).toFixed(1)+' dB');
 assert.equal(plan.bands.length,plan.cross.length+1);
});

test('a sine keeps its pitch, level and a flat envelope at 0.7×, 1.5× and 2×; the length is exact',()=>{
 for(const f of [.7,1.5,2]){
  const n=SR*2,y=X.stretch([sine(n,440)],SR,{time:f}).channels[0],L=y.length,a=Math.floor(L*.3),b=Math.floor(L*.7);
  assert.equal(L,Math.round(n*f));
  let best=0,bh=0;for(let hz=438;hz<=442;hz+=.02){const v=tone(y,hz,a,b);if(v>best){best=v;bh=hz}}
  assert.ok(Math.abs(bh-440)<.05,'×'+f+' peak at '+bh.toFixed(2)+' Hz');
  assert.ok(Math.abs(db20(best/.3))<.1,'×'+f+' level '+db20(best/.3).toFixed(2)+' dB');
  let mn=1e9,mx=0;for(let s=a;s+960<b;s+=960){let e=0;for(let i=s;i<s+960;i++)e+=y[i]*y[i];e=Math.sqrt(e/960);mn=Math.min(mn,e);mx=Math.max(mx,e)}
  assert.ok(db20(mx/mn)<.5,'×'+f+' envelope ripple '+db20(mx/mn).toFixed(2)+' dB');
 }
});

test('pitch 3/2: 440 Hz becomes 660 Hz at full level, nothing is left at 440 Hz, the length stays',()=>{
 const n=SR*2,y=X.stretch([sine(n,440)],SR,{pitch:1.5}).channels[0];
 assert.equal(y.length,n);
 assert.ok(Math.abs(db20(tone(y,660,SR/2,SR*3/2)/.3))<.1,'660 Hz at '+db20(tone(y,660,SR/2,SR*3/2)/.3).toFixed(2)+' dB');
 assert.ok(db20(tone(y,440,SR/2,SR*3/2)/.3)<-60);
});

test('bass: a 55 Hz saw stretched 1.5× keeps its harmonics > 40 dB above the gaps — one 2048 window alone stays below 15 dB',()=>{
 const x=saw55(SR*3),P=X.bandPlan(SR),single={cross:P.cross,bands:P.bands.map(()=>({N:2048}))};
 const multi=harmSNR(X.stretch([x],SR,{time:1.5}).channels[0],55,30,1400),one=harmSNR(X.stretch([x],SR,{time:1.5,plan:single}).channels[0],55,30,1400);
 assert.ok(multi>40,'multi-resolution '+multi.toFixed(1)+' dB');
 assert.ok(one<15&&multi-one>25,'single 2048 '+one.toFixed(1)+' dB vs multi '+multi.toFixed(1)+' dB');
});

test('attacks: all found (sample-accurate), stretched 2× they come out as exact copies of the input attack, without pre-echo (< −80 dB)',()=>{
 const n=SR*2,x=new Float32Array(n),rnd=lcg(1),ons=[];
 for(let o=SR*.1;o<n-SR*.2;o+=SR*.25){ons.push(o);for(let i=0;i<SR*.08;i++)x[o+i]+=.5*rnd()*Math.exp(-i/(SR*.012))}
 const r=X.stretch([x],SR,{time:2}),y=r.channels[0],fwd=fwdMap(r.map.knots,2);
 assert.equal(r.onsets.length,ons.length,'onsets '+r.onsets.map(o=>o.t).join(','));
 for(const o of ons)assert.ok(r.onsets.some(d=>Math.abs(d.t-o)<SR*.001),'onset at '+o+' found to the millisecond');
 let pre=0,att=0,err=0;
 for(const o of ons.slice(1)){const c=Math.round(fwd(o));
  for(let i=c-Math.round(SR*.06);i<c-Math.round(SR*.008);i++)pre+=y[i]*y[i];
  for(let i=0;i<SR*.02;i++){att+=y[c+i]*y[c+i];const d=y[c+i]-x[o+i];err+=d*d}}
 assert.ok(db10(pre/att)<-80,'pre-echo '+db10(pre/att).toFixed(1)+' dB');
 assert.ok(db10(err/att)<-40,'attack copy error '+db10(err/att).toFixed(1)+' dB');
});

test('a bass running under kicks: the attack handling adds no clicks before the attacks (HF energy as in the original ± 1.5 dB)',()=>{
 const n=SR*3,x=saw55(n).map(v=>v*.8),kicks=[],rnd=lcg(7);
 for(let o=SR*.2;o<n-SR*.4;o+=SR*.5){kicks.push(o);let ph=0;for(let i=0;i<SR*.3;i++){const f=50+90*Math.exp(-i/(SR*.03));ph+=2*Math.PI*f/SR;x[o+i]+=.6*Math.sin(ph)*Math.exp(-i/(SR*.12))*Math.min(1,(SR*.3-i)/(SR*.02))}
  for(let i=0;i<SR*.02;i++)x[o+i]+=.15*rnd()*Math.exp(-i/(SR*.003))}
 const r=X.stretch([x],SR,{time:1.6}),y=r.channels[0],fwd=fwdMap(r.map.knots,1.6);
 const hp=v=>{const l=X.convolveZeroPhase(v,X.lowpassKernel(1500,SR,600));return Float32Array.from(v,(s,i)=>s-l[i])},H=hp(y),Ho=hp(x);
 let e=0,eo=0;for(const o of kicks){const c=Math.round(fwd(o));for(let i=c-SR*.1;i<c-SR*.004;i++)e+=H[i]*H[i];for(let i=o-SR*.1;i<o-SR*.004;i++)eo+=Ho[i]*Ho[i]}
 assert.equal(r.onsets.length,kicks.length);
 assert.ok(db10(e/eo)<1.5,'HF before attacks '+db10(e/eo).toFixed(2)+' dB against the original');
});

test('stereo: each channel keeps its own tone (no crosstalk), and identical channels stay identical (mono compatible)',()=>{
 const n=SR*2,L=sine(n,440),R=sine(n,660),r=X.stretch([L,R],SR,{time:1.5}),a=Math.floor(n*1.5*.3),b=Math.floor(n*1.5*.7);
 assert.ok(Math.abs(db20(tone(r.channels[0],440,a,b)/.3))<.2&&Math.abs(db20(tone(r.channels[1],660,a,b)/.3))<.2);
 assert.ok(db20(tone(r.channels[0],660,a,b)/.3)<-60&&db20(tone(r.channels[1],440,a,b)/.3)<-60);
 const rnd=lcg(9),m=Float32Array.from({length:n},(_,i)=>.3*Math.sin(2*Math.PI*220*i/SR)+.1*rnd()),rm=X.stretch([m,Float32Array.from(m)],SR,{time:1.3});
 assert.ok(db20(maxErr(rm.channels[0],rm.channels[1])/.4)<-100,'L and R differ by '+db20(maxErr(rm.channels[0],rm.channels[1])/.4).toFixed(1)+' dB');
});

test('steady material has no attacks: two tones a fifth apart beat, a chord with vibrato and slow swell — nothing is detected',()=>{
 const n=SR*3,a=Float32Array.from({length:n},(_,i)=>.3*Math.sin(2*Math.PI*440*i/SR)+.3*Math.sin(2*Math.PI*660*i/SR));
 const b=Float32Array.from({length:n},(_,i)=>{const t=i/SR,v=1+.006*Math.sin(2*Math.PI*5.5*t);let s=0;for(const f of [220,277.2,329.6,440])s+=.15*Math.sin(2*Math.PI*f*t*v);return s*Math.min(1,.25+t/1.2)});
 assert.equal(X.detectOnsets([a],SR).length,0,'beating fifth');
 assert.equal(X.detectOnsets([b],SR).length,0,'chord with vibrato and swell');
});

test('anchors (the borders of an edited selection inside its context) land exactly at anchor × factor, attacks or not',()=>{
 const L=SR*2,ons=[{t:SR*.5},{t:SR*.505},{t:SR*1.2}];
 for(const f of [.5,1.7,3]){const m=X.buildMap(L,f,ons,SR,{anchors:[SR*.49,SR*1.21]}),fwd=fwdMap(m.knots,f);
  for(const a of [0,SR*.49,SR*1.21,L])assert.ok(Math.abs(fwd(a)-a*f)<1e-6,'×'+f+' anchor '+a+' → '+fwd(a));
  for(let i=1;i<m.knots.length;i++)assert.ok(m.knots[i][0]>m.knots[i-1][0]&&m.knots[i][1]>=m.knots[i-1][1],'monotone')}
});
