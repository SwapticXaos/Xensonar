// SPECTRAL-PAINT-01: the DSP core of spectral painting in the Wave Editor (__XenSpectralPaintCore), Stufe 0 + 1.
// Dry passthrough is exact; the eraser removes a band; a one-octave push moves 440 Hz to 880 Hz without NaN or clipping;
// session borders stay continuous; L+R keeps the inter-channel phase difference; runtime for a 20 s stereo session.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
// loaded in THIS realm (not a vm context): calls into another realm's Math are not inlined and would make the runtime check meaningless
new Function(fs.readFileSync(path.join(__dirname,'..','src/post-oct/015d-xen-wave-spaint-core-w01.js'),'utf8'))();
const P=globalThis.__XenSpectralPaintCore;
const SR=48000;
const sine=(n,hz,amp=.5,phase=0)=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=amp*Math.sin(2*Math.PI*hz*i/SR+phase);return x};
const noise=(n,amp=.2,seed=1)=>{const x=new Float32Array(n);let s=seed;for(let i=0;i<n;i++){s=(s*1664525+1013904223)>>>0;x[i]=amp*(s/4294967296*2-1)}return x};
const add=(...xs)=>{const o=new Float32Array(xs[0].length);for(const x of xs)for(let i=0;i<o.length;i++)o[i]+=x[i];return o};
// complex amplitude of one frequency over a segment (Hann-weighted DFT bin)
const tone=(x,hz,from,to)=>{let r=0,im=0,w=0;for(let i=from;i<to;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-from)/(to-from));r+=x[i]*h*Math.cos(2*Math.PI*hz*i/SR);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/SR);w+=h}return {mag:2*Math.hypot(r,im)/w,phase:Math.atan2(im,r)}};
const db=v=>20*Math.log10(Math.max(1e-12,v));
const session=(channels,a,b)=>P.analyze({start:0,channels},SR,a,b);
// whole-range field setter: fn(frame, row) → value
const fill=(field,an,fn)=>{for(let m=0;m<an.lay.frames;m++)for(let r=0;r<P.ROWS;r++)field[m*P.ROWS+r]=fn(m,r)};
const rowOf=hz=>P.hzToU(hz,SR)*(P.ROWS-1);

test('dry passthrough: without edits the session comes back exactly (< −100 dB)',()=>{
 const n=SR*3,L=add(sine(n,440),noise(n,.2,7)),R=add(sine(n,330,.4),noise(n,.2,9)),a=SR/2,b=SR*5/2;
 const an=session([L,R],a,b),out=P.render(an,P.createFields(an));
 let err=0,ref=0;for(const [c,x] of [[0,L],[1,R]])for(let t=0;t<b-a;t++){err=Math.max(err,Math.abs(out.channels[c][t]-x[a+t]));ref=Math.max(ref,Math.abs(x[a+t]))}
 assert.ok(db(err/ref)<-100,'max deviation '+db(err/ref).toFixed(1)+' dB');
 assert.equal(out.nonFinite,0);
});

test('eraser: gain 0 around 2 kHz removes the 2 kHz tone (> 40 dB), 300 Hz stays (± 1 dB)',()=>{
 const n=SR*2,x=add(sine(n,300,.3),sine(n,2000,.3)),a=SR/4,b=SR*7/4,an=session([x],a,b),f=P.createFields(an),r0=rowOf(2000);
 fill(f.gain[0],an,(m,r)=>Math.abs(r-r0)<6?0:1);
 const y=P.render(an,f).channels[0],mid=[SR/2-a,SR-a];
 assert.ok(db(tone(y,2000,...mid).mag/.3)<-40,'2 kHz left at '+db(tone(y,2000,...mid).mag/.3).toFixed(1)+' dB');
 assert.ok(Math.abs(db(tone(y,300,...mid).mag/.3))<1,'300 Hz changed by '+db(tone(y,300,...mid).mag/.3).toFixed(2)+' dB');
});

test('morph push: one octave up moves 440 Hz to 880 Hz, level kept, no NaN, no clipping',()=>{
 const n=SR*2,x=sine(n,440,.5),a=SR/4,b=SR*7/4,an=session([x],a,b),f=P.createFields(an),oct=Math.log(2)/Math.log(P.maxHz(SR)/P.MIN_HZ);
 fill(f.dy[0],an,()=>oct);
 const out=P.render(an,f),y=out.channels[0],mid=[SR/2-a,SR-a];
 const at880=tone(y,880,...mid).mag,at440=tone(y,440,...mid).mag;
 assert.equal(out.nonFinite,0);assert.ok(out.peak<.8,'peak '+out.peak.toFixed(3));
 assert.ok(Math.abs(db(at880/.5))<1.5,'880 Hz at '+db(at880/.5).toFixed(2)+' dB');
 assert.ok(db(at440/.5)<-30,'440 Hz left at '+db(at440/.5).toFixed(1)+' dB');
});

test('session borders: heavy edits, the result joins the original continuously at both ends',()=>{
 const n=SR*2,x=add(sine(n,440,.5),noise(n,.1,3)),a=SR/4,b=SR*7/4,an=session([x],a,b),f=P.createFields(an);
 fill(f.gain[0],an,()=>0);fill(f.dy[0],an,()=>.1);
 const y=P.render(an,f).channels[0],L=b-a;
 let edge=0;for(let i=0;i<16;i++)edge=Math.max(edge,Math.abs(y[i]-x[a+i]),Math.abs(y[L-1-i]-x[b-1-i]));
 assert.ok(edge<1e-3,'first/last 16 samples deviate by '+edge.toExponential(2));
 // the edit really happened inside
 assert.ok(db(tone(y,440,SR/2-a,SR-a).mag/.5)<-40);
});

test('L+R: a pushed stereo tone keeps its inter-channel phase difference',()=>{
 const n=SR*2,L=sine(n,440,.5,0),R=sine(n,440,.5,1),a=SR/4,b=SR*7/4,an=session([L,R],a,b),f=P.createFields(an),oct=Math.log(2)/Math.log(P.maxHz(SR)/P.MIN_HZ);
 fill(f.dy[0],an,()=>oct);fill(f.dy[1],an,()=>oct);
 const out=P.render(an,f,{ipdLock:true}),mid=[SR/2-a,SR-a],pl=tone(out.channels[0],880,...mid),pr=tone(out.channels[1],880,...mid);
 const diff=Math.atan2(Math.sin(pr.phase-pl.phase),Math.cos(pr.phase-pl.phase));
 assert.ok(Math.abs(diff-1)<.15,'phase difference '+diff.toFixed(3)+' rad (expected 1)');
 assert.ok(Math.abs(db(pl.mag/pr.mag))<.5);
});

test('runtime: 20 s stereo session, analysis + full warp render',()=>{
 const n=SR*21,L=noise(n,.2,5),R=noise(n,.2,6),a=SR/2,b=a+SR*20;
 let t=Date.now();const an=session([L,R],a,b);const tA=Date.now()-t;
 const f=P.createFields(an);fill(f.dy[0],an,(m,r)=>r>128?.02:0);fill(f.dy[1],an,(m,r)=>r>128?.02:0);
 t=Date.now();const out=P.render(an,f,{ipdLock:true});const tR=Date.now()-t;
 console.log(`# 20 s stereo: analyze ${tA} ms, render with warp ${tR} ms`);
 assert.equal(out.nonFinite,0);assert.ok(tA+tR<3000,'worst case (half the axis warped, 20 s stereo) must stay well below 3 s');
});
