'use strict';
// Wave Editor (real app, real mouse, real Space key): MORPH-LIFT-02 — Space-Morph is ELASTIC. Material: partials at 400, 1100 and 3000 Hz.
// Space + Push: grab the 400 Hz line in the middle and pull it up ACROSS the 1100 Hz line to 1600 Hz. In the rendered SOUND, sliced in time
// across the brush: the moved line rises smoothly from 400 Hz at the rim to 1600 Hz at the grab and back (a bend, no gap, no second copy left
// behind), keeps its level all the way, and the 1100 Hz line it crossed stays. Usage: node tests/e2e/wave_spectral_morph_cross.cjs PROBE [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const shots=process.argv[3]||null;
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1100}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(2500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 // synthetic material: 6 s stereo, three steady partials
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*6,mk=()=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.22*Math.sin(2*Math.PI*400*i/sr)+.22*Math.sin(2*Math.PI*1100*i/sr)+.22*Math.sin(2*Math.PI*3000*i/sr);return x};
  const L=mk(),R=mk(),d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[L,R],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: three partials');window.__orig=e.doc.channels.map(c=>c.slice());e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1200);
 // pull the Loop-Mask surface taller by its bottom edge (more room per octave)
 let r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 await p.mouse.move(r.l+r.w*.5,r.t+r.h-4);await p.mouse.down();await p.mouse.move(r.l+r.w*.5,r.t+r.h+420,{steps:12});await p.mouse.up();await p.waitForTimeout(800);
 r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 console.log('Loop-Mask height',Math.round(r.h),'px');assert.ok(r.h>400,'the surface was pulled taller');
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="morph"]').click();await p.waitForTimeout(400);
 await p.locator('[data-xwe-morph-mode="push"]').click();
 await p.evaluate(sz=>{__E.paint.size=sz[0];__E.paint.intensity=1;__E.paint.hardness=sz[1];__E.paint.sync()},[+(process.env.SZ||36),+(process.env.HARD||.7)]);
 await p.waitForTimeout(3000);
 const Y=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect();return b.top+(1-u)*b.height/2},hz);
 const y0=await Y(400),y1=await Y(+(process.env.TO||1600)),x=r.l+r.w*.5;
 await p.mouse.move(x,y0);await p.waitForTimeout(200);await p.mouse.move(x+1,y0);await p.waitForTimeout(200);
 await p.keyboard.down('Space');await p.waitForTimeout(250);
 await p.mouse.down();for(let i=1;i<=40;i++){await p.mouse.move(x,y0+(y1-y0)*i/40);await p.waitForTimeout(25)}
 const span=await p.evaluate(()=>{const L=__E.paint.stroke.lift,P=__XenSpectralPaintCore,s=__E.paint.session,sr=__E.doc.sampleRate;return {t:(s.lay.first+P.N/2+L.col*P.HOP)/sr,half:L.rc*P.HOP/sr}});
 console.log('brush: centre',span.t.toFixed(3),'s, half width',span.half.toFixed(3),'s');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'cross_live.png')}).catch(()=>{});
 await p.mouse.up();await p.keyboard.up('Space');
 await p.waitForFunction(()=>{const s=__E.paint;return s.session?.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded()},null,{timeout:60000});await p.waitForTimeout(500);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'cross_rendered.png')}).catch(()=>{});
 const sl=await p.evaluate(({t,half})=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,s=__E.paint.session,work=s.work[0],bin=sr/P.N;
  const spec=(ch,a,b,off)=>{const an=P.analyze({start:off,channels:[ch]},sr,a,b),E=new Float64Array(P.K);for(let m=an.lay.inFirst;m<=an.lay.inLast;m++)for(let k=0;k<P.K;k++){const re=an.spec[0].re[m*P.K+k],im=an.spec[0].im[m*P.K+k];E[k]+=re*re+im*im}return E};
  const band=(E,lo,hi)=>{let e=0;for(let k=Math.ceil(lo/bin);k<=Math.floor(hi/bin);k++)e+=E[k];return e};
  const out=[];
  for(const f of [-1.3,-.9,-.6,-.35,0,.35,.6,.9,1.3]){const tc=t+f*half,a=Math.round((tc-.035)*sr),b=Math.round((tc+.035)*sr);
   const O=spec(__orig[0],a,b,0),N=spec(work,a,b,s.a);
   /* both lines together in 250 … 2400 Hz against the original: a gap (part of the line cut out) would read about −3 dB */
   let pk=0,pv=0;for(let k=Math.ceil(250/bin);k<=Math.floor(2400/bin);k++){if(k*bin>1030&&k*bin<1170)continue;if(N[k]>pv){pv=N[k];pk=k*bin}}
   const db=(x,y)=>+(10*Math.log10(Math.max(1e-30,x)/Math.max(1e-30,y))).toFixed(1);
   const tone=(x,hz,from,to)=>{let r=0,im=0,w=0;for(let i=from;i<to;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-from)/(to-from));r+=x[i]*h*Math.cos(2*Math.PI*hz*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/sr);w+=h}return 2*Math.hypot(r,im)/w};
   let ta=0,thz=0;for(let hz=pk-40;hz<=pk+40;hz+=1){const v=tone(work,hz,a-s.a,b-s.a);if(v>ta){ta=v;thz=hz}}
   out.push({f,peak:Math.round(pk),hz:thz,amp:+(20*Math.log10(ta/.22)).toFixed(1),dTotal:db(band(N,250,2400),band(O,250,2400)),d1100:db(band(N,1040,1160),band(O,1040,1160)),left400:db(band(N,370,430),band(O,370,430))})}
  return out},span);
 console.table(sl);
 const at=f=>sl.find(x=>x.f===f);
 assert.ok(Math.abs(at(0).peak-1600)<90,'at the grab the line is at 1600 Hz ('+at(0).peak+' Hz)');
 assert.ok(at(0).left400<-20,'nothing is left behind at 400 Hz under the grab ('+at(0).left400+' dB)');
 for(const f of [-1.3,1.3])assert.ok(Math.abs(at(f).peak-400)<30&&Math.abs(at(f).amp)<.5,'outside the brush the line is untouched at 400 Hz (t '+f+': '+at(f).peak+' Hz, '+at(f).amp+' dB)');
 for(const [lo,hi] of [[-.9,-.35],[.35,.9]]){const A=at(lo).peak,B=at(hi).peak;assert.ok(lo<0?A<B:A>B,'the line bends smoothly towards the grab ('+A+' → '+B+' Hz)')}
 for(const x of sl)assert.ok(Math.abs(x.d1100)<1.5,'the crossed 1100 Hz line stays (t '+x.f+': '+x.d1100+' dB)');
 for(const x of sl)assert.ok(Math.abs(x.dTotal)<(Math.abs(x.f)>.8&&Math.abs(x.f)<1?2:.6),'no gap and nothing doubled: the energy of both lines stays (t '+x.f+': '+x.dTotal+' dB)');
 for(const f of [-.35,0,.35])assert.ok(Math.abs(at(f).amp)<1,'the pulled line keeps its level at the top ('+at(f).amp+' dB at t '+f+')');
 assert.deepEqual(errors,[]);console.log('PASS Space-Morph is elastic: the line bends across the other one, no gap, nothing cut');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
