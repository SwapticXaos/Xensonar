// MORPH-LIFT-01: Space-Hold Morph ("Lift"): the inside of the brush is lifted and carried OVER a frozen background.
// Core contract: fields lx / ly / lg describe an added Phase-Warp layer (backward displacement + weight in target cells),
// lv vacates the source in the background. Without displacement the lift is exactly the original; a lifted tone lands where it is
// carried, the frozen background (also at the destination) stays untouched; without lv (Alt = copy) the source stays as well.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
require('../src/audio/00_dsp_primitives.js');
new Function(fs.readFileSync(path.join(__dirname,'..','src/post-oct/015d-xen-wave-spaint-core-w01.js'),'utf8'))();
const P=globalThis.__XenSpectralPaintCore;
const SR=48000;
const sine=(n,hz,amp=.3)=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=amp*Math.sin(2*Math.PI*hz*i/SR);return x};
const add=(...xs)=>{const o=new Float32Array(xs[0].length);for(const x of xs)for(let i=0;i<o.length;i++)o[i]+=x[i];return o};
const tone=(x,hz,from,to)=>{let r=0,im=0,w=0;for(let i=from;i<to;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-from)/(to-from));r+=x[i]*h*Math.cos(2*Math.PI*hz*i/SR);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/SR);w+=h}return 2*Math.hypot(r,im)/w};
const db=v=>20*Math.log10(Math.max(1e-12,v));
const rowOf=hz=>P.hzToU(hz,SR)*(P.ROWS-1);
const fill=(field,an,fn)=>{for(let m=0;m<an.lay.frames;m++)for(let r=0;r<P.ROWS;r++)field[m*P.ROWS+r]=fn(m,r)};
const OCT=Math.log(2)/Math.log(P.maxHz(SR)/P.MIN_HZ);
const setup=()=>{const n=SR*2,x=add(sine(n,440),sine(n,1500)),a=SR/4,b=SR*7/4,an=P.analyze({start:0,channels:[x]},SR,a,b),f=P.createFields(an,['gain','dy','dx','lx','ly','lg','lv']);return {x,a,b,an,f}};

test('lift without displacement is the original (< −60 dB)',()=>{
 const {x,a,b,an,f}=setup(),r0=rowOf(440);
 fill(f.lg[0],an,(m,r)=>Math.abs(r-r0)<10?1:0);fill(f.lv[0],an,(m,r)=>Math.abs(r-r0)<10?1:0);
 const y=P.render(an,f).channels[0];let err=0,ref=0;for(let t=0;t<b-a;t++){err=Math.max(err,Math.abs(y[t]-x[a+t]));ref=Math.max(ref,Math.abs(x[a+t]))}
 assert.ok(db(err/ref)<-60,'deviation '+db(err/ref).toFixed(1)+' dB');
});

test('lift one octave: 440 Hz is carried to 880 Hz, the source is vacated, the frozen 1500 Hz stays',()=>{
 const {a,an,f}=setup(),r0=rowOf(440),r1=rowOf(880),mid=[SR/2-a,SR-a];
 fill(f.lg[0],an,(m,r)=>Math.abs(r-r1)<10?1:0);fill(f.ly[0],an,(m,r)=>Math.abs(r-r1)<10?OCT:0);fill(f.lv[0],an,(m,r)=>Math.abs(r-r0)<10?1:0);
 const out=P.render(an,f),y=out.channels[0];
 assert.equal(out.nonFinite,0);
 assert.ok(Math.abs(db(tone(y,880,...mid)/.3))<1.5,'880 Hz at '+db(tone(y,880,...mid)/.3).toFixed(2)+' dB');
 assert.ok(db(tone(y,440,...mid)/.3)<-30,'440 Hz left at '+db(tone(y,440,...mid)/.3).toFixed(1)+' dB');
 assert.ok(Math.abs(db(tone(y,1500,...mid)/.3))<.5,'1500 Hz changed by '+db(tone(y,1500,...mid)/.3).toFixed(2)+' dB');
});

test('lift over the frozen background: a tone already at the destination (900 Hz) stays, the carried 880 Hz lands beside it; a plain push replaces it',()=>{
 const n=SR*2,x=add(sine(n,440),sine(n,900)),a=SR/4,b=SR*7/4,an=P.analyze({start:0,channels:[x]},SR,a,b),f=P.createFields(an,['gain','dy','dx','lx','ly','lg','lv']);
 const r0=rowOf(440),r1=rowOf(880),mid=[SR/2-a,SR-a];
 fill(f.lg[0],an,(m,r)=>Math.abs(r-r1)<10?1:0);fill(f.ly[0],an,(m,r)=>Math.abs(r-r1)<10?OCT:0);fill(f.lv[0],an,(m,r)=>Math.abs(r-r0)<10?1:0);
 const y=P.render(an,f).channels[0];
 assert.ok(Math.abs(db(tone(y,900,...mid)/.3))<1,'900 Hz (frozen) at '+db(tone(y,900,...mid)/.3).toFixed(2)+' dB');
 assert.ok(Math.abs(db(tone(y,880,...mid)/.3))<1.5,'880 Hz (carried) at '+db(tone(y,880,...mid)/.3).toFixed(2)+' dB');
 const g=P.createFields(an);fill(g.dy[0],an,(m,r)=>Math.abs(r-r1)<10?OCT:0);
 const z=P.render(an,g).channels[0];
 assert.ok(db(tone(z,900,...mid)/.3)<-10,'a plain push should replace the 900 Hz tone ('+db(tone(z,900,...mid)/.3).toFixed(1)+' dB)');
});

test('Alt = copy: without lv the source stays and the lifted copy appears as well',()=>{
 const {a,an,f}=setup(),r1=rowOf(880),mid=[SR/2-a,SR-a];
 fill(f.lg[0],an,(m,r)=>Math.abs(r-r1)<10?1:0);fill(f.ly[0],an,(m,r)=>Math.abs(r-r1)<10?OCT:0);
 const y=P.render(an,f).channels[0];
 assert.ok(Math.abs(db(tone(y,440,...mid)/.3))<1,'440 Hz at '+db(tone(y,440,...mid)/.3).toFixed(2)+' dB');
 assert.ok(Math.abs(db(tone(y,880,...mid)/.3))<1.5,'880 Hz at '+db(tone(y,880,...mid)/.3).toFixed(2)+' dB');
});

test('lift in time: a lifted 440 Hz patch moved later keeps its pitch (phase-vocoder carry), the background stays',()=>{
 const n=SR*2,x=add(sine(n,440),sine(n,1500)),a=SR/4,b=SR*7/4,an=P.analyze({start:0,channels:[x]},SR,a,b),f=P.createFields(an,['gain','dy','dx','lx','ly','lg','lv']);
 const r0=rowOf(440),M=an.lay.frames,m0=Math.floor(M*.3),m1=Math.floor(M*.45),sh=Math.floor(M*.3);
 fill(f.lv[0],an,(m,r)=>m>=m0&&m<m1&&Math.abs(r-r0)<10?1:0);
 fill(f.lg[0],an,(m,r)=>m>=m0+sh&&m<m1+sh&&Math.abs(r-r0)<10?1:0);fill(f.lx[0],an,(m,r)=>m>=m0+sh&&m<m1+sh&&Math.abs(r-r0)<10?sh:0);
 const y=P.render(an,f).channels[0],at=m=>P.frameCentre(an.lay,m)-a,seg=(m,w=4)=>[at(m)-w*P.HOP,at(m)+w*P.HOP];
 const hole=tone(y,440,...seg(Math.round((m0+m1)/2))),carried=tone(y,440,...seg(Math.round((m0+m1)/2)+sh));
 assert.ok(db(hole/.3)<-20,'source not vacated: '+db(hole/.3).toFixed(1)+' dB');
 /* at the destination the original 440 Hz is still there (frozen) and the carried patch adds to it */
 assert.ok(carried>.3*.5,'destination at '+db(carried/.3).toFixed(1)+' dB');
 assert.ok(Math.abs(db(tone(y,1500,...seg(Math.round((m0+m1)/2)))/.3))<.5,'1500 Hz changed in the hole');
});

test('a lift that has not moved yet (lg + lv sent, lx / ly at default and not sent) is still the original',()=>{
 const {x,a,b,an,f}=setup(),r0=rowOf(440);
 fill(f.lg[0],an,(m,r)=>Math.abs(r-r0)<10?1:0);fill(f.lv[0],an,(m,r)=>Math.abs(r-r0)<10?1:0);delete f.lx;delete f.ly;
 const y=P.render(an,f).channels[0];let err=0,ref=0;for(let t=0;t<b-a;t++){err=Math.max(err,Math.abs(y[t]-x[a+t]));ref=Math.max(ref,Math.abs(x[a+t]))}
 assert.ok(db(err/ref)<-60,'deviation '+db(err/ref).toFixed(1)+' dB');
});
