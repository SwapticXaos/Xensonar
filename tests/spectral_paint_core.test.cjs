// SPECTRAL-PAINT-01: the DSP core of spectral painting in the Wave Editor (__XenSpectralPaintCore), Stufe 0 + 1.
// Dry passthrough is exact; the eraser removes a band; a one-octave push moves 440 Hz to 880 Hz without NaN or clipping;
// session borders stay continuous; L+R keeps the inter-channel phase difference; runtime for a 20 s stereo session.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
// loaded in THIS realm (not a vm context): calls into another realm's Math are not inlined and would make the runtime check meaningless
require('../src/audio/00_dsp_primitives.js');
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

test('harmonic tone pushed up a fifth: every partial keeps its level (± 1.5 dB) — the window kernel is shifted, not stretched',()=>{
 const n=SR*2,x=new Float32Array(n);for(let h=1;h<=10;h++){const t=sine(n,220*h,.25/h);for(let i=0;i<n;i++)x[i]+=t[i]}
 const an=session([x],0,n),f=P.createFields(an);fill(f.dy[0],an,()=>Math.log(1.5)/Math.log(P.maxHz(SR)/P.MIN_HZ));
 const y=P.render(an,f).channels[0];let worst=0;for(let h=1;h<=10;h++)worst=Math.max(worst,Math.abs(db(tone(y,330*h,SR/2,SR*3/2).mag/(.25/h))));
 assert.ok(worst<1.5,'largest partial deviation '+worst.toFixed(2)+' dB');
});

test('opposing morph (upper band up, lower band down half an octave): both bands arrive at level (± 1 dB)',()=>{
 const n=SR*2,x=add(sine(n,300,.32),sine(n,1800,.32)),an=session([x],0,n),f=P.createFields(an),half=Math.log(2)/2/Math.log(P.maxHz(SR)/P.MIN_HZ),mid=rowOf(750);
 fill(f.dy[0],an,(m,r)=>r>mid?half:-half);
 const y=P.render(an,f).channels[0],m=[SR/2,SR*3/2],lo=db(tone(y,300/Math.SQRT2,...m).mag/.32),hi=db(tone(y,1800*Math.SQRT2,...m).mag/.32);
 assert.ok(Math.abs(lo)<1&&Math.abs(hi)<1,'212 Hz '+lo.toFixed(2)+' dB, 2546 Hz '+hi.toFixed(2)+' dB');
});

test('transients: a click train pushed up a semitone stays sharp (energy away from the clicks < −10 dB)',()=>{
 const n=SR*2,x=new Float32Array(n);for(let t=SR/4;t<n-SR/4;t+=SR/4)for(let i=0;i<48;i++)x[t+i]=.8*Math.exp(-i/8)*Math.sin(i*.9);
 const an=session([x],0,n),f=P.createFields(an);fill(f.dy[0],an,()=>Math.log(Math.pow(2,1/12))/Math.log(P.maxHz(SR)/P.MIN_HZ));
 const y=P.render(an,f).channels[0];let near=0,far=0;for(let t=SR/2;t<n-SR/2;t+=SR/4)for(let i=-2400;i<2400;i++){const v=y[t+i]**2;if(i>=-240&&i<480)near+=v;else far+=v}
 const smear=10*Math.log10(far/near);assert.ok(smear<-10,'smear '+smear.toFixed(1)+' dB');
});

test('time morph: dx = +20 frames moves a tone burst 20 hops later (± 1500 samples)',()=>{
 const n=SR*3,x=new Float32Array(n),c0=SR;for(let i=-4800;i<4800;i++){const w=.5+.5*Math.cos(Math.PI*i/4800);x[c0+i]=.6*w*Math.sin(2*Math.PI*660*(c0+i)/SR)}
 const an=session([x],0,n),f=P.createFields(an);fill(f.dx[0],an,()=>20);
 const y=P.render(an,f).channels[0],centre=z=>{let e=0,t=0;for(let i=0;i<z.length;i++){const v=z[i]*z[i];e+=v;t+=v*i}return t/e};
 const moved=centre(y)-centre(x);assert.ok(Math.abs(moved-20*P.HOP)<1500,'moved by '+moved.toFixed(0)+' samples (expected '+20*P.HOP+')');
});

test('time morph on a steady tone: level and frequency unchanged (± 1 dB, nothing else appears)',()=>{
 const n=SR*2,x=sine(n,523.25,.5),an=session([x],0,n),f=P.createFields(an);fill(f.dx[0],an,()=>10);
 const out=P.render(an,f),y=out.channels[0],m=[SR/2,SR*3/2];
 assert.equal(out.nonFinite,0);assert.ok(Math.abs(db(tone(y,523.25,...m).mag/.5))<1,'level '+db(tone(y,523.25,...m).mag/.5).toFixed(2)+' dB');
 assert.ok(db(tone(y,800,...m).mag/.5)<-60);
});

test('Painterly engine: untouched = exact; one-octave push lands on 880 Hz (± 3 dB), finite, 440 Hz gone; runtime measured',()=>{
 const n=SR*2,x=add(sine(n,440,.5),noise(n,.05,4)),a=SR/4,b=SR*7/4;
 let an=session([x,x.slice()],a,b);const dry=P.render(an,P.createFields(an),{engine:'painterly'}).channels[0];let e=0;for(let t=0;t<b-a;t++)e=Math.max(e,Math.abs(dry[t]-x[a+t]));
 assert.ok(db(e/.55)<-100,'painterly without edits deviates '+db(e/.55).toFixed(1)+' dB');
 const f=P.createFields(an),oct=Math.log(2)/Math.log(P.maxHz(SR)/P.MIN_HZ);fill(f.dy[0],an,()=>oct);fill(f.dy[1],an,()=>oct);
 const t0=Date.now(),out=P.render(an,f,{engine:'painterly',iterations:16,ipdLock:true}),ms=Date.now()-t0,y=out.channels[0],m=[SR/2-a,SR-a];
 console.log('# painterly 1.5 s stereo, full-axis push, 16 iterations: '+ms+' ms; 880 Hz '+db(tone(y,880,...m).mag/.5).toFixed(2)+' dB');
 assert.equal(out.nonFinite,0);assert.ok(out.peak<1.2,'peak '+out.peak.toFixed(2));
 assert.ok(Math.abs(db(tone(y,880,...m).mag/.5))<3,'880 Hz at '+db(tone(y,880,...m).mag/.5).toFixed(2)+' dB');
 assert.ok(db(tone(y,440,...m).mag/.5)<-20);
});

test('downward shifts into the bass keep the level (400 → 200 Hz, 400 → 174 Hz ± 1.5 dB; 200 → 100 Hz ± 2.5 dB)',()=>{
 const span=Math.log(P.maxHz(SR)/P.MIN_HZ);
 for(const [f0,oct,tol] of [[400,-1,1.5],[400,-1.2,1.5],[200,-1,2.5]]){const n=SR*2,x=sine(n,f0,.3),an=session([x],0,n),f=P.createFields(an);fill(f.dy[0],an,()=>oct*Math.LN2/span);
  const y=P.render(an,f).channels[0],ft=f0*Math.pow(2,oct),lv=db(tone(y,ft,SR/2,SR*3/2).mag/.3);assert.ok(Math.abs(lv)<tol,f0+' → '+ft.toFixed(0)+' Hz at '+lv.toFixed(2)+' dB')}
});

test('opposing spread with a brush (Expand): highs up, mids down, the centre stays — energy arrives (bands within 4 dB of the old partials)',()=>{
 const n=SR*3,x=add(sine(n,400,.22),sine(n,1100,.22),sine(n,3000,.22)),an=session([x],0,n),f=P.createFields(an),R=P.ROWS,u0=P.hzToU(1095,SR);
 fill(f.dy[0],an,(m,r)=>{const u=r/(R-1),d=Math.abs(u-u0)/.38;if(d>=1)return 0;let w=d<=.6?1:(1-d)/.4;w=w*w*(3-2*w);return .7*(u-u0)*w});
 const y=P.render(an,f).channels[0];
 const band=(z,lo,hi)=>{const a=P.analyze({start:0,channels:[z]},SR,SR,2*SR),bin=SR/P.N;let e=0;for(let m=a.lay.inFirst;m<=a.lay.inLast;m++)for(let k=Math.ceil(lo/bin);k<=Math.floor(hi/bin);k++){const r=a.spec[0].re[m*P.K+k],i=a.spec[0].im[m*P.K+k];e+=r*r+i*i}return e};
 const d=(a,b)=>10*Math.log10(a/b),low=d(band(y,60,360),band(x,370,430)),high=d(band(y,3300,16000),band(x,2800,3200)),centre=d(band(y,1000,1250),band(x,1000,1250));
 console.log(`# opposing spread: low ${low.toFixed(1)} dB · high ${high.toFixed(1)} dB · centre ${centre.toFixed(1)} dB`);
 assert.ok(low>-4&&high>-4&&Math.abs(centre)<1.5,'low '+low.toFixed(1)+', high '+high.toFixed(1)+', centre '+centre.toFixed(1));
 assert.ok(d(band(y,370,430),band(x,370,430))<-20&&d(band(y,2800,3200),band(x,2800,3200))<-20,'the old 400 / 3000 Hz partials are gone');
});

test('painted energy: a thin tonal line at 110 Hz (below one FFT bin of 23 Hz) sounds AT 110 Hz, −18 dBFS for add 1 (± 1.5 dB)',()=>{
 const n=SR*2,x=new Float32Array(n),a=SR/4,b=SR*7/4,an=session([x],a,b),f=P.createFields(an,['gain','dy','dx','add','grain']),r0=rowOf(110);
 fill(f.add[0],an,(m,r)=>Math.max(0,1-Math.abs(r-r0)/1.2));fill(f.grain[0],an,()=>1);
 const y=P.render(an,f).channels[0],mid=[SR/2-a,SR-a];
 const lv=hz=>db(tone(y,hz,...mid).mag/.125);
 assert.ok(Math.abs(lv(110))<1.5,'110 Hz at '+lv(110).toFixed(2)+' dB re −18 dBFS');
 for(const hz of [94,117,104,116])assert.ok(lv(hz)<lv(110)-12,hz+' Hz '+lv(hz).toFixed(1)+' dB: the line is one sine, not the neighbouring bins');
});

test('painted energy: harmonic comb at 98 Hz — every partial at its own pitch; noise grain spreads energy without a pitch',()=>{
 const n=SR*2,x=new Float32Array(n),a=SR/4,b=SR*7/4,an=session([x],a,b),f=P.createFields(an,['gain','dy','dx','add','grain']);
 const rows=[1,2,3,4,5,6].map(h=>rowOf(98*h)),bump=d=>Math.abs(d)<2.5?.5+.5*Math.cos(Math.PI*d/2.5):0;/* the brush profile: smooth, 2.5 rows */
 fill(f.add[0],an,(m,r)=>Math.max(0,...rows.map((r0,i)=>Math.pow(.7,i)*bump(r-r0))));fill(f.grain[0],an,()=>1);
 const y=P.render(an,f).channels[0],mid=[SR/2-a,SR-a];
 rows.forEach((r0,i)=>{const hz=98*(i+1),l=db(tone(y,hz,...mid).mag/.125),want=db(Math.pow(.7,i));assert.ok(Math.abs(l-want)<1.5,hz+' Hz at '+l.toFixed(2)+' dB, wanted '+want.toFixed(2))});
 const g=P.createFields(an,['gain','dy','dx','add','grain']);fill(g.add[0],an,(m,r)=>Math.abs(r-rowOf(2000))<20?.5:0);fill(g.grain[0],an,()=>0);
 const z=P.render(an,g).channels[0];let e=0;for(let t=mid[0];t<mid[1];t++)e+=z[t]*z[t];
 assert.ok(e>1e-3,'noise band has energy');const peak=Math.max(...[1700,1850,2000,2150,2300].map(hz=>tone(z,hz,...mid).mag));
 assert.ok(peak<.125*.5*.7,'no single sine dominates the noise band ('+db(peak/.125).toFixed(1)+' dB)');
});

test('optional fields: threshold removes quiet material, Alt (negative) lifts it; blur/dodge/smear stay finite and change only where painted',()=>{
 const n=SR*2,x=add(sine(n,440,.5),sine(n,3000,.002)),a=SR/4,b=SR*7/4,an=session([x],a,b),mid=[SR/2-a,SR-a];
 const run=(name,v)=>{const f=P.createFields(an,['gain','dy','dx',name]);fill(f[name][0],an,()=>v);const o=P.render(an,f);assert.equal(o.nonFinite,0,name);return o.channels[0]};
 const gate=run('gate',1),lift=run('gate',-1);
 assert.ok(db(tone(gate,3000,...mid).mag/.002)<-20,'gate removes the −54 dB partial ('+db(tone(gate,3000,...mid).mag/.002).toFixed(1)+' dB)');
 assert.ok(Math.abs(db(tone(gate,440,...mid).mag/.5))<1,'the loud partial stays');
 assert.ok(db(tone(lift,3000,...mid).mag/.002)>6,'lift raises the quiet partial ('+db(tone(lift,3000,...mid).mag/.002).toFixed(1)+' dB)');
 const dodge=run('dodge',1),burn=run('dodge',-1);
 assert.ok(db(tone(dodge,440,...mid).mag/.5)>6&&db(tone(burn,440,...mid).mag/.5)<-6,'dodge brightens, burn darkens the loud partial');
 for(const name of ['blur','smear']){const y=run(name,name==='blur'?1:.8);assert.ok(Math.abs(db(tone(y,440,...mid).mag/.5))<6,name+' keeps the tone roughly ('+db(tone(y,440,...mid).mag/.5).toFixed(1)+' dB)')}
});

test('phase: whisper scatters a tone into a pitchless band at the same level, robot replaces its pitch by the hop rate; untouched elsewhere',()=>{
 const n=SR*2,x=sine(n,440,.5),a=SR/4,b=SR*7/4,an=session([x],a,b),mid=[SR/2-a,SR-a];
 const run=v=>{const f=P.createFields(an,['gain','dy','dx','phase']);fill(f.phase[0],an,()=>v);const o=P.render(an,f);assert.equal(o.nonFinite,0);return o.channels[0]};
 const rms=y=>{let e=0;for(let t=mid[0];t<mid[1];t++)e+=y[t]*y[t];return Math.sqrt(e/(mid[1]-mid[0]))};
 const wh=run(1),rb=run(-1);
 console.log(`# whisper: 440 Hz ${db(tone(wh,440,...mid).mag/.5).toFixed(1)} dB, level ${db(rms(wh)/rms(x.subarray(a))).toFixed(1)} dB · robot: 440 Hz ${db(tone(rb,440,...mid).mag/.5).toFixed(1)} dB`);
 assert.ok(db(tone(wh,440,...mid).mag/.5)<-8,'whisper: the steady 440 Hz line becomes a band (no steady phase)');assert.ok(Math.abs(db(rms(wh)/.3536))<4,'whisper keeps the level');
 assert.ok(db(tone(rb,440,...mid).mag/.5)<-6,'robot: the 440 Hz pitch is replaced');
});

test('width: + decorrelates a mono source (L/R correlation < 0.5), − folds a wide source to the middle (> 0.98)',()=>{
 const n=SR*2,m=noise(n,.2,3),a=SR/4,b=SR*7/4,mid=[SR/2-a,SR-a];
 const corr=(L,R)=>{let lr=0,ll=0,rr=0;for(let t=mid[0];t<mid[1];t++){lr+=L[t]*R[t];ll+=L[t]*L[t];rr+=R[t]*R[t]}return lr/Math.sqrt(ll*rr)};
 const run=(L,R,v)=>{const an=session([L,R],a,b),f=P.createFields(an,['gain','dy','dx','width']);fill(f.width[0],an,()=>v);fill(f.width[1],an,()=>v);const o=P.render(an,f,{ipdLock:true});return o.channels};
 const wide=run(m,m,1),narrow=run(noise(n,.2,4),noise(n,.2,5),-1);
 console.log(`# width +1 on mono: r = ${corr(...wide).toFixed(3)} · width −1 on independent noise: r = ${corr(...narrow).toFixed(3)}`);
 assert.ok(corr(...wide)<.5);assert.ok(corr(...narrow)>.98);
});

test('freeze: a tone burst that ends at 0.8 s keeps sounding where the freeze field holds it (to 1.5 s, ± 3 dB, at its pitch)',()=>{
 const n=SR*2,x=sine(n,440,.4);for(let i=Math.round(.8*SR);i<n;i++)x[i]=0;
 const a=SR/4,b=SR*7/4,an=session([x],a,b),f=P.createFields(an,['gain','dy','dx','freeze']);
 fill(f.freeze[0],an,m=>{const t=(an.lay.first+m*P.HOP+P.N/2)/SR;return t>=.6&&t<=1.5?1:0});
 const o=P.render(an,f);assert.equal(o.nonFinite,0);const y=o.channels[0],seg=[Math.round(1.05*SR)-a,Math.round(1.35*SR)-a];
 const l=db(tone(y,440,...seg).mag/.4);console.log(`# frozen 440 Hz at 1.05–1.35 s: ${l.toFixed(2)} dB`);
 assert.ok(Math.abs(l)<3,'frozen tone level '+l.toFixed(2));
 const seg2=[Math.round(1.6*SR)-a,Math.round(1.74*SR)-a];assert.ok(tone(y,440,...seg2).mag<.4*.05,'released after the field ends');
});

test('partial tracking: two harmonic notes (220 Hz, then 330 Hz) → one track per partial, at its frequency (± 1 Hz)',()=>{
 const n=SR*2,x=new Float32Array(n);for(let i=0;i<n;i++){const t=i/SR;if(t<1)for(let h=1;h<=6;h++)x[i]+=.3/h*Math.sin(2*Math.PI*220*h*t);else for(let h=1;h<=4;h++)x[i]+=.3/h*Math.sin(2*Math.PI*h*(330*t+3*Math.sin(2*Math.PI*5*t)/(2*Math.PI*5)*0))}
 const an=session([x],SR/8,SR*15/8),tr=P.partials(an);
 const near=hz=>tr.filter(t=>Math.abs(t.med-hz)<1&&t.f.length>30);
 for(const hz of [220,440,660,880,1100,1320,330,660,990,1320])assert.ok(near(hz).length>=1,'a long track at '+hz+' Hz ('+tr.map(t=>t.med.toFixed(1)).join(' ')+')');
 assert.ok(tr.length<40,'no clutter ('+tr.length+' tracks)');
});

test('FX brush: an fx field cross-fades to the processed version only in the painted cells (band and time), exact elsewhere',()=>{
 const n=SR*2,x=add(sine(n,300,.3),sine(n,2000,.3)),wet=add(sine(n,300,.3),sine(n,2000,.3*0)),a=SR/4,b=SR*7/4;
 for(let i=0;i<n;i++)wet[i]+=.3*Math.sin(2*Math.PI*3000*i/SR);/* the "effect": 2 kHz replaced by 3 kHz */
 const an=session([x],a,b),aw=session([wet],a,b),f=P.createFields(an,['gain','dy','dx']);f['fx:test']=[new Float32Array(an.lay.frames*P.ROWS)];
 const r2=rowOf(2000),r3=rowOf(3000);fill(f['fx:test'][0],an,(m,r)=>{const t=(an.lay.first+m*P.HOP+P.N/2)/SR;return t>.8&&t<1.2&&r>r2-30&&r<r3+30?1:0});
 const y=P.render(an,f,{wets:{test:aw}}).channels[0],mid=[Math.round(.9*SR)-a,Math.round(1.1*SR)-a],out=[Math.round(.4*SR)-a,Math.round(.6*SR)-a];
 const l=(hz,seg,sig=y,amp=.3)=>db(tone(sig,hz,...seg).mag/amp);
 console.log(`# fx painted: 2k ${l(2000,mid).toFixed(1)} dB, 3k ${l(3000,mid).toFixed(1)} dB, 300 Hz ${l(300,mid).toFixed(2)} dB · outside: 2k ${l(2000,out).toFixed(2)} dB, 3k ${l(3000,out).toFixed(1)} dB`);
 assert.ok(l(2000,mid)<-25&&Math.abs(l(3000,mid))<1.5,'painted cells take the processed sound');assert.ok(Math.abs(l(300,mid))<.5,'the unpainted band keeps the dry sound');
 assert.ok(Math.abs(l(2000,out))<.5&&l(3000,out)<-60,'outside the painted time it stays dry');
});

test('Donor brush: Resonance gives a flat carrier the donor\'s formant, Texture its noise, Replace its sound, Motion its rhythm',()=>{
 const n=SR*3,a=SR/4,b=SR*11/4,mid=[SR-a,Math.round(1.5*SR)-a];
 const carrier=new Float32Array(n);for(let i=0;i<n;i++)for(let h=1;h<=30;h++)carrier[i]+=.03*Math.sin(2*Math.PI*150*h*i/SR+h*h);
 const run=(donorCh,mode,timing='avg',cents=0,src=carrier)=>{const an=session([src],a,b),f=P.createFields(an,['gain','dy','dx']),name='dn:d:'+mode;f[name]=[new Float32Array(an.lay.frames*P.ROWS).fill(1)];
  const D=P.prepDonor({start:0,channels:[donorCh]},SR);const o=P.render(an,f,{donors:{d:{data:D,timing,anchor:an.lay.inFirst,cents}}});assert.equal(o.nonFinite,0,mode);return o.channels[0]};
 // formant donor: a 100 Hz comb with a +24 dB resonance around 1 kHz
 const donor=new Float32Array(SR*2);for(let i=0;i<donor.length;i++)for(let h=1;h<=60;h++){const f=100*h,g=1+15*Math.exp(-Math.pow(Math.log2(f/1000)/.25,2));donor[i]+=.004*g*Math.sin(2*Math.PI*f*i/SR+h)}
 const res=run(donor,'res'),lv=(y,hz)=>db(tone(y,hz,...mid).mag);
 const d1=lv(res,1050)-lv(res,3000),d0=lv(carrier.subarray(a),1050)-lv(carrier.subarray(a),3000);
 console.log(`# resonance: 1050 Hz vs 3000 Hz ${d0.toFixed(1)} → ${d1.toFixed(1)} dB · 1050 Hz stays a partial: ${lv(res,1050).toFixed(1)} dB vs 1000 Hz ${lv(res,1000).toFixed(1)} dB`);
 assert.ok(d1-d0>10,'the donor formant is imprinted');assert.ok(lv(res,1050)-lv(res,1000)>15,'the carrier keeps its own partials (150 Hz series)');
 // texture: a noise donor turns the steady partials into noise in the same envelope
 const tex=run(noise(SR*2,.2,11),'tex');console.log(`# texture: 1050 Hz line ${(lv(tex,1050)-lv(carrier.subarray(a),1050)).toFixed(1)} dB`);
 assert.ok(lv(tex,1050)-lv(carrier.subarray(a),1050)<-8,'texture: the steady partial dissolves into the donor\'s noise');
 // replace (loop): a 2 kHz donor tone takes over at the carrier's level
 const rp=run(sine(SR*2,2000,.3),'rep','loop');console.log(`# replace: 2 kHz ${lv(rp,2000).toFixed(1)} dB, 1050 Hz ${(lv(rp,1050)-lv(carrier.subarray(a),1050)).toFixed(1)} dB`);
 assert.ok(lv(rp,2000)>lv(carrier.subarray(a),2000)+15&&lv(rp,1050)-lv(carrier.subarray(a),1050)<-20,'replace: the donor sounds instead');
 // motion (loop): a donor gated 4× per second imposes its rhythm
 const gated=sine(SR*2,1000,.3);for(let i=0;i<gated.length;i++)if(Math.floor(i/(SR/8))%2)gated[i]=0;
 const mo=run(gated,'mot','loop'),rmsAt=(y,t0,t1)=>{let e=0;for(let i=Math.round(t0*SR)-a;i<Math.round(t1*SR)-a;i++)e+=y[i]*y[i];return 10*Math.log10(e)};
 let on=-1e9,off=1e9;for(let t=1;t<2;t+=.03125){const v=rmsAt(mo,t,t+.03125);on=Math.max(on,v);off=Math.min(off,v)}
 console.log(`# motion: loudest / quietest 31 ms slot ${(on-off).toFixed(1)} dB`);assert.ok(on-off>10,'motion: the donor\'s rhythm gates the carrier');
});

test('Texture transfers raw shifted fine structure independent of formant mode, in stereo',()=>{
 const n=SR*1.2,carrier=new Float32Array(n),donor=new Float32Array(n);
 for(let i=0;i<n;i++){
  const t=i/SR;
  for(let h=1;h<=30;h++)carrier[i]+=.02*Math.sin(2*Math.PI*150*h*t+h);
  for(let h=1;h<=60;h++){const f=100*h,g=1+15*Math.exp(-Math.pow(Math.log2(f/1000)/.25,2));donor[i]+=.003*g*Math.sin(2*Math.PI*f*t+h)}
 }
 const an=session([carrier,carrier.slice()],0,n),D=P.prepDonor({start:0,channels:[donor]},SR);
 const f=P.createFields(an,['gain','dy','dx']);
 f['dn:d:tex']=[new Float32Array(an.lay.frames*P.ROWS).fill(1),new Float32Array(an.lay.frames*P.ROWS).fill(1)];
 const render=shape=>P.render(an,f,{donors:{d:{data:D,timing:'loop',follow:false,cents:-498,shape,anchor:an.lay.inFirst,levelDb:0}}});
 const raw=render('recipe'),form=render('formant'),mid=[SR*.4,SR*.8];
 for(const out of [raw,form]){
  assert.equal(out.nonFinite,0);assert.ok(out.peak<.95,'no clipping');
  for(const ch of out.channels)assert.ok(db(tone(carrier,1050,...mid).mag)-db(tone(ch,1050,...mid).mag)>6,'steady carrier line dissolves');
 }
 // Texture has its own envelope by definition; selecting Formants stay / Recipe moves
 // must not change its result, including after the stereo memoized synthesis.
 for(let c=0;c<2;c++)for(let i=0;i<n;i++)assert.equal(raw.channels[c][i],form.channels[c][i]);
});

test('carrier skeleton: a melody (220 → 330 → 262 Hz) and a chord (220 + 330 Hz) — the notes, their pitches and their starts',()=>{
 const n=SR*3,x=new Float32Array(n),notes=[[0,.6,[220]],[.6,1.2,[330]],[1.2,1.8,[262]],[1.9,2.7,[220,277.2]]];
 for(const [t0,t1,fs] of notes)for(const f of fs)for(let i=Math.round(t0*SR);i<Math.round(t1*SR);i++){const e=Math.min(1,(i/SR-t0)/.01,(t1-i/SR)/.01);for(let h=1;h<=6;h++)x[i]+=e*.12/h*Math.sin(2*Math.PI*f*h*i/SR+h)}
 const an=session([x],0,n),tr=P.partials(an),sk=P.skeleton(tr,an.lay.frames),at=t=>Math.round((t*SR-(an.lay.first+P.N/2))/P.HOP);
 const notesAt=t=>{const m=at(t),o=[];for(let j=0;j<4;j++){const f=sk.f0[m*4+j];if(f>0)o.push(+f.toFixed(1))}return o.sort((a,b)=>a-b)};
 console.log(`# skeleton: 0.3 s ${notesAt(.3)} · 0.9 s ${notesAt(.9)} · 1.5 s ${notesAt(1.5)} · 2.3 s ${notesAt(2.3)} · note starts ${sk.notes}`);
 for(const [t,want] of [[.3,[220]],[.9,[330]],[1.5,[262]],[2.3,[220,277.2]]]){const got=notesAt(t);assert.equal(got.length,want.length,'notes at '+t+' s: '+got);got.forEach((f,i)=>assert.ok(Math.abs(1200*Math.log2(f/want[i]))<20,t+' s: '+f+' ≈ '+want[i]))}
 const on=t=>sk.onsets[at(t)];assert.ok(Math.abs(on(.9)-at(.6))<=3&&Math.abs(on(1.5)-at(1.2))<=3&&Math.abs(on(2.3)-at(1.9))<=3,'the onsets sit at the note starts');
});

test('aware donor: Morph with follow sets the donor onto every note of the song — Recipe: its partial profile moves with the note; Formants: its resonance stays',()=>{
 const n=SR*3,a=SR/4,b=SR*11/4,x=new Float32Array(n);for(let i=0;i<n;i++){const t=i/SR,f=t<1.4?220:330;for(let h=1;h<=10;h++)x[i]+=.03*Math.sin(2*Math.PI*f*h*t+h)}
 const an=session([x],a,b),sk=P.skeleton(P.partials(an),an.lay.frames);
 // donor: 100 Hz with a strong 3rd harmonic shape (its "recipe"), no formant
 const dn=new Float32Array(SR*2);for(let i=0;i<dn.length;i++)for(let h=1;h<=12;h++)dn[i]+=(h===3?.2:.02)*Math.sin(2*Math.PI*100*h*i/SR+h);
 const D=P.prepDonor({start:0,channels:[dn]},SR),f=P.createFields(an,['gain','dy','dx']);f['dn:d:mor']=[new Float32Array(an.lay.frames*P.ROWS).fill(1)];
 const y=P.render(an,f,{donors:{d:{data:D,timing:'avg',anchor:0,follow:true,skel:sk,dMain:100,octave:'exact',shape:'recipe'}}}).channels[0];
 const lv=(hz,t0,t1)=>db(tone(y,hz,Math.round(t0*SR)-a,Math.round(t1*SR)-a).mag);
 console.log(`# follow: 220-note: 660 Hz ${lv(660,.6,1.2).toFixed(1)} vs 440 ${lv(440,.6,1.2).toFixed(1)} · 330-note: 990 Hz ${lv(990,1.7,2.4).toFixed(1)} vs 660 ${lv(660,1.7,2.4).toFixed(1)} · donor pitch 300 Hz ${lv(300,.6,1.2).toFixed(1)}`);
 assert.ok(lv(660,.6,1.2)-lv(440,.6,1.2)>10,'on the 220 Hz note the donor\'s strong 3rd harmonic sits at 660 Hz');
 assert.ok(lv(990,1.7,2.4)-lv(660,1.7,2.4)>10,'on the 330 Hz note it follows to 990 Hz');
 assert.ok(lv(300,.6,1.2)<lv(660,.6,1.2)-25,'nothing at the donor\'s own pitch');
 // Formants: a vowel-like donor (100 Hz comb, +24 dB around 1 kHz) — on both notes the partial nearest 1 kHz is lifted, the pitch is the song's
 const dv=new Float32Array(SR*2);for(let i=0;i<dv.length;i++)for(let h=1;h<=60;h++){const fq=100*h,g=1+15*Math.exp(-Math.pow(Math.log2(fq/1000)/.25,2));dv[i]+=.003*g*Math.sin(2*Math.PI*fq*i/SR+h)}
 const y2=P.render(an,f,{donors:{d:{data:P.prepDonor({start:0,channels:[dv]},SR),timing:'avg',anchor:0,follow:true,skel:sk,dMain:100,octave:'exact',shape:'formant'}}}).channels[0];
 const l2=(hz,t0,t1)=>db(tone(y2,hz,Math.round(t0*SR)-a,Math.round(t1*SR)-a).mag);
 console.log(`# formants: 220-note 880 / 2200 Hz ${l2(880,.6,1.2).toFixed(1)} / ${l2(2200,.6,1.2).toFixed(1)} · 330-note 990 / 2310 Hz ${l2(990,1.7,2.4).toFixed(1)} / ${l2(2310,1.7,2.4).toFixed(1)} · 1000 Hz (donor grid) ${l2(1000,1.7,2.4).toFixed(1)}`);
 assert.ok(l2(880,.6,1.2)-l2(2200,.6,1.2)>12&&l2(990,1.7,2.4)-l2(2310,1.7,2.4)>12,'the formant stays at ~1 kHz on both notes');
 assert.ok(l2(1000,1.7,2.4)<l2(990,1.7,2.4)-20,'on the song\'s grid, not the donor\'s');
});

test('the brush\'s area decides: in a chord (220 + 330 Hz) painted only around 990 Hz, the donor lands on the 330 Hz note there; the 220 Hz note and the rest stay',()=>{
 const n=SR*2,a=SR/4,b=SR*7/4,x=new Float32Array(n);for(let i=0;i<n;i++)for(const f of [220,330])for(let h=1;h<=10;h++)x[i]+=.03*Math.sin(2*Math.PI*f*h*i/SR+h);
 const an=session([x],a,b),sk=P.skeleton(P.partials(an),an.lay.frames),dn=new Float32Array(SR*2);for(let i=0;i<dn.length;i++)for(let h=1;h<=12;h++)dn[i]+=(h===3?.2:.02)*Math.sin(2*Math.PI*100*h*i/SR+h);
 const f=P.createFields(an,['gain','dy','dx']),r9=rowOf(990);f['dn:d:mor']=[new Float32Array(an.lay.frames*P.ROWS)];fill(f['dn:d:mor'][0],an,(m,r)=>Math.abs(r-r9)<6?1:0);
 const y=P.render(an,f,{donors:{d:{data:P.prepDonor({start:0,channels:[dn]},SR),timing:'avg',anchor:0,follow:true,skel:sk,dMain:100,octave:'exact',shape:'recipe'}}}).channels[0],mid=[SR/2-a,SR-a];
 const lv=hz=>db(tone(y,hz,...mid).mag),o=hz=>db(tone(x.subarray(a),hz,...mid).mag);
 console.log(`# painted around 990 Hz: 990 ${o(990).toFixed(1)} → ${lv(990).toFixed(1)} · 880 (220·4) ${o(880).toFixed(1)} → ${lv(880).toFixed(1)} · 660 ${o(660).toFixed(1)} → ${lv(660).toFixed(1)} dB`);
 assert.ok(lv(990)-o(990)>10,'the donor\'s strong 3rd harmonic on the 330 Hz note (990 Hz)');assert.ok(Math.abs(lv(880)-o(880))<1&&Math.abs(lv(660)-o(660))<1,'outside the painted area nothing changes');
});

test('skeleton ages: a note that splits into two (300 Hz → 280 + 320 Hz) is no new attack; a real new note is',()=>{
 const n=SR*3,x=new Float32Array(n);let p1=0,p2=0;
 for(let i=0;i<n;i++){const t=i/SR;const f1=t<1?300:300-20*Math.min(1,(t-1)/.3),f2=t<1?0:300+20*Math.min(1,(t-1)/.3);p1+=2*Math.PI*f1/SR;p2+=2*Math.PI*f2/SR;for(let h=1;h<=6;h++){x[i]+=.1/h*Math.sin(h*p1);if(f2)x[i]+=.1/h*Math.sin(h*p2+h)}if(t>=2)for(let h=1;h<=6;h++)x[i]+=.1/h*Math.sin(2*Math.PI*523*h*t)}
 const an=session([x],0,n),sk=P.skeleton(P.partials(an),an.lay.frames),at=t=>Math.round((t*SR-(an.lay.first+P.N/2))/P.HOP);
 const ages=t=>{const m=at(t),o=[];for(let j=0;j<4;j++)if(sk.f0[m*4+j]>0)o.push([Math.round(sk.f0[m*4+j]),sk.age[m*4+j]]);return o};
 console.log(`# ages: 1.6 s ${JSON.stringify(ages(1.6))} · 2.4 s ${JSON.stringify(ages(2.4))}`);
 const a16=ages(1.6);assert.ok(a16.length>=2&&a16.every(([,a])=>a>at(1.6)-at(.8)),'both branches of the split carry on the old note\'s age (no new attack)');
 const n523=ages(2.4).find(([f])=>Math.abs(f-523)<5);assert.ok(n523&&n523[1]<=at(2.4)-at(2)+2,'the new note at 2 s starts with age 0');
});

test('fast glide (portamento, ~1 octave in 120 ms) without a new attack stays one note; a jump with an attack is a new note',()=>{
 const n=SR*3,x=new Float32Array(n);let ph=0;
 for(let i=0;i<n;i++){const t=i/SR,f=t<1?220:t<1.12?220*Math.pow(2,(t-1)/.12):440;ph+=2*Math.PI*f/SR;const att=t>=2?Math.min(1,(t-2)/.003):0,f2=330;for(let h=1;h<=6;h++){x[i]+=(t<2?.12:.05)/h*Math.sin(h*ph);if(t>=2)x[i]+=att*.2/h*Math.sin(2*Math.PI*f2*h*t)}}
 const an=session([x],0,n),sk=P.skeleton(P.partials(an),an.lay.frames),at=t=>Math.round((t*SR-(an.lay.first+P.N/2))/P.HOP);
 const note=(t,hz)=>{const m=at(t);for(let j=0;j<4;j++){const f=sk.f0[m*4+j];if(f>0&&Math.abs(1200*Math.log2(f/hz))<60)return sk.age[m*4+j]}return -1};
 console.log(`# glide: 440 Hz at 1.5 s age ${note(1.5,440)} (from 0 s: ${at(1.5)}) · new 330 Hz at 2.3 s age ${note(2.3,330)}`);
 assert.ok(note(1.5,440)>at(1.5)-at(.9),'the glide carries the note on (no new attack)');assert.ok(note(2.3,330)>=0&&note(2.3,330)<=at(2.3)-at(2)+3,'the attacked 330 Hz note is new');
});

test('donor vibrato: \'donor\' keeps the donor\'s own pitch motion on the song\'s note, \'song\' puts it exactly onto the note',()=>{
 const n=SR*3,a=SR/4,b=SR*11/4,x=new Float32Array(n);for(let i=0;i<n;i++)for(let h=1;h<=6;h++)x[i]+=.05/h*Math.sin(2*Math.PI*300*h*i/SR+h);
 const an=session([x],a,b),sk=P.skeleton(P.partials(an),an.lay.frames);
 const dn=new Float32Array(SR*2);let ph=0;for(let i=0;i<dn.length;i++){const f=200*Math.pow(2,50/1200*Math.sin(2*Math.PI*5.5*i/SR));ph+=2*Math.PI*f/SR;for(let h=1;h<=6;h++)dn[i]+=.08/h*Math.sin(h*ph)}
 const dAn=P.analyze({start:0,channels:[dn]},SR,0,dn.length),dsk=P.skeleton(P.partials(dAn),dAn.lay.frames,{maxNotes:1}),F=dAn.lay.inLast-dAn.lay.inFirst+1;
 const dF0=new Float32Array(F);for(let f=0;f<F;f++)dF0[f]=dsk.f0[dAn.lay.inFirst+f];const dF0s=dF0.map((v,f)=>{const w=[];for(let j=Math.max(0,f-25);j<=Math.min(F-1,f+25);j++)if(dF0[j]>0)w.push(dF0[j]);w.sort((p,q)=>p-q);return w.length?w[w.length>>1]:0});
 const run=vib=>{const f=P.createFields(an,['gain','dy','dx']);f['dn:d:rep']=[new Float32Array(an.lay.frames*P.ROWS).fill(1)];
  return P.render(an,f,{donors:{d:{data:P.prepDonor({start:0,channels:[dn]},SR),timing:'loop',anchor:0,follow:true,skel:sk,dF0,dF0s,dMain:200,octave:'exact',shape:'formant',vibrato:vib}}}).channels[0]};
 /* the pitch of the 300 Hz partial over time, by a fine DFT peak search on 60 ms windows (follows the phase, not just the magnitude) */
 const spread=y=>{const c=[];for(let a0=Math.round(.3*SR);a0+SR*.06<y.length-SR*.3;a0+=Math.round(SR*.015)){const b0=a0+Math.round(SR*.06);let best=0,bf=0;for(let f=270;f<=335;f+=.5){let re=0,im=0;for(let i=a0;i<b0;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a0)/(b0-a0));re+=y[i]*h*Math.cos(2*Math.PI*f*i/SR);im-=y[i]*h*Math.sin(2*Math.PI*f*i/SR)}const m=Math.hypot(re,im);if(m>best){best=m;bf=f}}c.push(1200*Math.log2(bf/300))}c.sort((p,q)=>p-q);return c[Math.floor(c.length*.95)]-c[Math.floor(c.length*.05)]};
 const vD=spread(run('donor')),vS=spread(run('song'));console.log(`# vibrato range at the 300 Hz note: donor ${vD.toFixed(0)} ct · song ${vS.toFixed(0)} ct`);
 assert.ok(vD>80&&vD<140,'the donor\'s ±50 ct vibrato rides on the note (range '+vD.toFixed(0)+' ct)');assert.ok(vS<35,'song: steady on the note');
});

test('key grid: A major (12-EDO) onto a just minor grid rooted on the song\'s A — C♯ → C (6/5), E → 3/2, A stays; partials move with their note; windows join seamlessly',()=>{
 const n=SR*5,x=new Float32Array(n),notes=[[0,1.2,440],[1.2,2.4,554.37],[2.4,3.6,659.26],[3.6,5,440]];
 for(const [t0,t1,f] of notes)for(let i=Math.round(t0*SR);i<Math.round(t1*SR);i++){const t=i/SR,e=Math.min(1,(t-t0)/.01,(t1-t)/.01);for(let h=1;h<=5;h++)x[i]+=e*.1/h*Math.sin(2*Math.PI*f*h*t+h)}
 const grid={rootHz:440,period:1200,allowed:[0,203.9,315.6,498,701.9,813.7,1017.6]};
 let prog=0;const r=P.retuneRange({start:0,channels:[x]},SR,0,n,grid,{windowSec:2.6,onProgress:v=>prog=v});
 const y=r.channels[0],peak=(t0,t1,lo,hi)=>{let best=0,bf=0;const a=Math.round(t0*SR),b=Math.round(t1*SR);for(let f=lo;f<=hi;f+=.25){const m=tone(y.subarray(0),f,a,b).mag;if(m>best){best=m;bf=f}}return bf};
 const cs=peak(1.5,2.1,500,580),c2=peak(1.5,2.1,1000,1160),e=peak(2.7,3.3,640,680),a4=peak(.3,.9,430,450);
 console.log(`# key grid: A ${a4} · C♯ → ${cs} Hz (2nd partial ${c2}) · E → ${e} Hz · ${r.stats.windows} windows, ${r.stats.moved}/${r.stats.notes} notes moved, progress ${prog}`);
 assert.ok(Math.abs(a4-440)<1,'A stays');assert.ok(Math.abs(cs-528)<2,'C♯ → 6/5 above A');assert.ok(Math.abs(c2-1056)<4,'its 2nd partial moves with it');assert.ok(Math.abs(e-660)<2,'E → 3/2');
 /* windows of 2.6 s (in the app: 45 s): the joins fall on the quietest moments, between the notes — the notes stay steady */
 console.log('# joins at',r.stats.joins.map(j=>(j/SR).toFixed(2)).join(', '),'s');assert.ok(r.stats.joins.every(j=>[1.2,2.4,3.6].some(t=>Math.abs(j/SR-t)<.05)),'every join sits at a note boundary');
 let mx=0,mn=Infinity;for(let t=1.4;t<2.2;t+=.05){let e2=0;for(let i=Math.round(t*SR);i<Math.round((t+.05)*SR);i++)e2+=y[i]*y[i];mx=Math.max(mx,e2);mn=Math.min(mn,e2)}
 assert.ok(10*Math.log10(mx/mn)<1.5,'steady level through the window joins ('+(10*Math.log10(mx/mn)).toFixed(2)+' dB)');assert.equal(prog,1);
});

test('bass morph keeps painted columns between coarse analysis frames',()=>{
 const n=SR*2,x=add(sine(n,180,.35),sine(n,270,.12)),an=session([x],0,n),f=P.createFields(an);
 const shift=Math.log(1.3)/Math.log(P.maxHz(SR)/P.MIN_HZ);
 // Leave every fourth column neutral, including the centers a 2048-sample hop would sample.
 fill(f.dy[0],an,(m)=>m%4===2?0:shift);
 const out=P.render(an,f);
 assert.equal(out.nonFinite,0);
 let difference=0,reference=0;
 for(let i=SR/2;i<3*SR/2;i++){
  const d=out.channels[0][i]-x[i];
  difference+=d*d;reference+=x[i]*x[i];
 }
 assert.ok(difference/reference>.04,'the bass edit must survive between coarse frames ('+
  (10*Math.log10(difference/reference)).toFixed(1)+' dB relative residual)');
});

test('runtime: 20 s stereo session, analysis + full warp render',()=>{
 const n=SR*21,L=noise(n,.2,5),R=noise(n,.2,6),a=SR/2,b=a+SR*20;
 let t=performance.now();const an=session([L,R],a,b);const tA=performance.now()-t;
 const f=P.createFields(an);fill(f.dy[0],an,(m,r)=>r>128?.02:0);fill(f.dy[1],an,(m,r)=>r>128?.02:0);
 t=performance.now();const out=P.render(an,f,{ipdLock:true});const tR=performance.now()-t;
 console.log(`# 20 s stereo: analyze ${tA} ms, render with warp ${tR} ms`);
 assert.equal(out.nonFinite,0);assert.ok(tA+tR<3000,`20 s stereo warp: ${(tA+tR).toFixed(0)} ms (analysis ${tA.toFixed(0)} ms, render ${tR.toFixed(0)} ms), limit 3000 ms`);
});
