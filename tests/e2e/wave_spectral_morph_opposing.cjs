'use strict';
// Wave Editor (real app, real mouse): SPECTRAL-PAINT — OPPOSING morph is not a pitch shift. Material: partials at 400 Hz (mids), 1100 Hz and
// 3000 Hz (highs). The Loop-Mask surface is pulled taller by its bottom edge (real drag), then ONE Expand sweep across time, centred between
// mids and highs: the 3000 Hz partial must move UP, the 400 Hz partial DOWN, and the 1100 Hz partial in the middle must stay where it is —
// measured in the rendered SOUND. Usage: node tests/e2e/wave_spectral_morph_opposing.cjs dist/XenSonar_PROBE.html [shotDir]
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
 await p.locator('[data-xwe-morph-mode="expand"]').click();
 await p.evaluate(()=>{__E.paint.size=110;__E.paint.intensity=1;__E.paint.hardness=.6;__E.paint.sync()});
 await p.waitForTimeout(3000);
 // centre of the brush between mids and highs (√(400·3000) ≈ 1095 Hz), in the L lane; sweep across the middle of the file
 const y=await p.evaluate(()=>{const P=__XenSpectralPaintCore,u=P.hzToU(1095,__E.doc.sampleRate),b=__C.getBoundingClientRect();return b.top+(1-u)*b.height/2});
 const x0=r.l+r.w*.2,x1=r.l+r.w*.8;
 await p.mouse.move(x0,y);await p.mouse.down();for(let i=1;i<=60;i++){await p.mouse.move(x0+(x1-x0)*i/60,y);await p.waitForTimeout(25)}
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'opposing_live.png')}).catch(()=>{});
 await p.mouse.up();
 await p.waitForFunction(()=>{const s=__E.paint;return s.session?.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded()},null,{timeout:60000});await p.waitForTimeout(500);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'opposing_rendered.png')}).catch(()=>{});
 // measure the rendered SOUND: band energies (the core's STFT) in the middle second, before vs after
 const m=await p.evaluate(()=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,a=Math.round(sr*2.5),b=Math.round(sr*3.5);
  const bands=ch=>{const an=P.analyze({start:0,channels:[ch]},sr,a,b),bin=sr/P.N,E=(lo,hi)=>{let e=0;for(let m=an.lay.inFirst;m<=an.lay.inLast;m++)for(let k=Math.ceil(lo/bin);k<=Math.floor(hi/bin);k++){const r=an.spec[0].re[m*P.K+k],i=an.spec[0].im[m*P.K+k];e+=r*r+i*i}return e};
   return {mids:E(370,430),low:E(60,360),centre:E(1000,1250),highs:E(2800,3200),high:E(3300,16000)}};
  const o=bands(__orig[0]),n=bands(__E.paint.session.work[0]),db=(x,y)=>+(10*Math.log10(Math.max(1e-30,x)/Math.max(1e-30,y))).toFixed(1);
  return {mids400:db(n.mids,o.mids),highs3000:db(n.highs,o.highs),centre1100:db(n.centre,o.centre),lowVs400:db(n.low,o.mids),highVs3000:db(n.high,o.highs)}});
 console.log('after one Expand sweep (dB, rendered sound):',JSON.stringify(m));
 assert.ok(m.highs3000<-12&&m.highVs3000>-6,'the highs moved UP: 3000 Hz band '+m.highs3000+' dB, energy above 3.3 kHz '+m.highVs3000+' dB of the old partial');
 assert.ok(m.mids400<-12&&m.lowVs400>-6,'the mids moved DOWN: 400 Hz band '+m.mids400+' dB, energy below 360 Hz '+m.lowVs400+' dB of the old partial');
 assert.ok(Math.abs(m.centre1100)<3,'the partial in the middle stays (1000–1250 Hz '+m.centre1100+' dB): opposing, not a pitch shift');
 assert.deepEqual(errors,[]);console.log('PASS opposing morph: highs up, mids down, centre unchanged — in the rendered sound');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
