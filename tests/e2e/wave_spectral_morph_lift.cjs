'use strict';
// Wave Editor (real app, real mouse, real Space key): MORPH-LIFT-01 — Morph with Space held lifts the inside of the brush and carries it
// OVER the frozen surrounding. Material: partials at 400, 1100 and 3000 Hz. Space + Push: grab the 400 Hz partial in the middle of the file
// and drag it straight up one octave. In the rendered SOUND, at the grab: 400 Hz is vacated, 800 Hz appears, 1100 and 3000 Hz (outside the
// brush) are untouched; away from the grab nothing changed. Usage: node tests/e2e/wave_spectral_morph_lift.cjs dist/XenSonar_PROBE.html [shotDir]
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
 await p.evaluate(()=>{__E.paint.size=36;__E.paint.intensity=1;__E.paint.hardness=.7;__E.paint.sync()});
 await p.waitForTimeout(3000);
 const Y=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect();return b.top+(1-u)*b.height/2},hz);
 const y0=await Y(400),y1=await Y(800),x=r.l+r.w*.5;
 await p.mouse.move(x,y0);await p.waitForTimeout(200);await p.mouse.move(x+1,y0);await p.waitForTimeout(200);
 await p.keyboard.down('Space');await p.waitForTimeout(250);
 await p.mouse.down();for(let i=1;i<=30;i++){await p.mouse.move(x,y0+(y1-y0)*i/30);await p.waitForTimeout(25)}
 const live=await p.evaluate(()=>{const F=__E.paint.session.fields;return {lift:!!F.lg,lgMax:F.lg?F.lg[0].reduce((a,v)=>v>a?v:a,0):0,lvMax:F.lv?F.lv[0].reduce((a,v)=>v>a?v:a,0):0}});
 console.log('fields during the lift',JSON.stringify(live));
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'lift_live.png')}).catch(()=>{});
 await p.mouse.up();await p.keyboard.up('Space');
 assert.ok(live.lift&&live.lgMax>.5&&live.lvMax>.5,'a Space-Morph stroke writes a lift layer and vacates the source');
 await p.waitForFunction(()=>{const s=__E.paint;return s.session?.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded()},null,{timeout:60000});await p.waitForTimeout(500);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'lift_rendered.png')}).catch(()=>{});
 const m=await p.evaluate(()=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,s=__E.paint.session,work=s.work[0];
  /* the session may be a window: map file time to the rendered excerpt */
  const at=(t)=>Math.round(t*sr);
  const bands=(ch,a,b,off)=>{const an=P.analyze({start:off,channels:[ch]},sr,a,b),bin=sr/P.N,E=(lo,hi)=>{let e=0;for(let m=an.lay.inFirst;m<=an.lay.inLast;m++)for(let k=Math.ceil(lo/bin);k<=Math.floor(hi/bin);k++){const r=an.spec[0].re[m*P.K+k],i=an.spec[0].im[m*P.K+k];e+=r*r+i*i}return e};
   return {b400:E(370,430),b800:E(740,860),b1100:E(1040,1160),b3000:E(2850,3150)}};
  const db=(x,y)=>+(10*Math.log10(Math.max(1e-30,x)/Math.max(1e-30,y))).toFixed(1);
  const cmp=(t0,t1)=>{const a=at(t0),b=at(t1),o=bands(__orig[0],a,b,0),n=bands(work,a,b,s.a);return {d400:db(n.b400,o.b400),new800:db(n.b800,o.b400),d1100:db(n.b1100,o.b1100),d3000:db(n.b3000,o.b3000)}};
  return {grab:cmp(2.93,3.07),away:cmp(.8,1.4)}});
 console.log('rendered sound (dB):',JSON.stringify(m));
 assert.ok(m.grab.d400<-10,'400 Hz vacated at the grab ('+m.grab.d400+' dB)');
 assert.ok(m.grab.new800>-8,'the lifted partial arrives at 800 Hz ('+m.grab.new800+' dB of the old 400 Hz)');
 assert.ok(Math.abs(m.grab.d1100)<1.5&&Math.abs(m.grab.d3000)<1.5,'outside the brush everything stays frozen (1100 Hz '+m.grab.d1100+' dB, 3000 Hz '+m.grab.d3000+' dB)');
 assert.ok(Math.abs(m.away.d400)<.5&&Math.abs(m.away.d1100)<.5,'away from the grab nothing changed');
 assert.deepEqual(errors,[]);console.log('PASS Space-Lift: the inside of the brush is carried over the frozen surrounding');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
