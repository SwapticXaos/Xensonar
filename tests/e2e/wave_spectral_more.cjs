'use strict';
// Wave Editor (real app, real mouse): the remaining spectral tools — Gradient, Clone, Heal, pen pressure, Donor Blend A→B, Donor Hits,
// Song → Donor Library. Material (8 s, stereo): 0–3 s a 440 Hz tone (6 partials); 3–8 s a steady 300 Hz tone with a stray 2 kHz blip
// at 5.0–5.15 s; quiet noise throughout. Measured in the rendered sound or in the written fields.
// Usage: node tests/e2e/wave_spectral_more.cjs dist/XenSonar_PROBE.html [shotDir]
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
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8,x=new Float32Array(n);let s=5;
  for(let i=0;i<n;i++){const t=i/sr;s=(s*1664525+1013904223)>>>0;x[i]=.0008*(s/4294967296*2-1);const f=t<3?440:300,env=t<3?Math.min(1,(3-t)/.02):Math.min(1,(t-3)/.02);for(let h=1;h<=6;h++)x[i]+=env*.06/h*Math.sin(2*Math.PI*f*h*t+h);if(t>=5&&t<5.15)x[i]+=.15*Math.sin(2*Math.PI*2000*t)}
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test material');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(800);
 const tool=async id=>{await p.locator(`[data-xwe-paint-tools] [data-xwe-paint-tool="${id}"]`).click();await p.waitForTimeout(250)};
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const xAt=sec=>r.l+r.w*sec/8;
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.fxTimer&&!s.donorTimer&&!s.liveNeeded())},null,{timeout:90000});
 const lvl=(hz,t0,t1,orig)=>p.evaluate(([hz,t0,t1,orig])=>{const sr=__E.doc.sampleRate,a=Math.round(t0*sr),b=Math.round(t1*sr),x=orig?__E.doc.channels[0]:(__E.paint.previewChannels()?.[0]||__E.doc.channels[0]);let re=0,im=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*hz*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/sr)}return 20*Math.log10(Math.max(1e-12,Math.hypot(re,im)/((b-a)/4)))},[hz,t0,t1,orig]);
 const drag=async(t0,t1,y0,y1=y0,steps=20)=>{await p.mouse.move(xAt(t0),y0);await p.mouse.down();for(let i=1;i<=steps;i++){await p.mouse.move(xAt(t0+(t1-t0)*i/steps),y0+(y1-y0)*i/steps);await p.waitForTimeout(12)}await p.mouse.up()};
 // --- Clone: the 440 Hz tone (1.0 s) copied to 6.0 s one octave higher (880 Hz)
 await tool('clone');await p.evaluate(()=>{const S=__E.paint;S.size=16;S.intensity=1;S.profile='hard';S.sync()});
 await p.keyboard.down('Alt');await p.mouse.click(xAt(1),await yOf(440));await p.keyboard.up('Alt');
 await drag(6,6.6,await yOf(880));await ready();
 const c880=await lvl(880,6.1,6.5),c880o=await lvl(880,6.1,6.5,true);console.log('clone: 880 Hz at 6.1–6.5 s',c880o.toFixed(1),'→',c880.toFixed(1),'dB');
 assert.ok(c880-c880o>20,'the 440 Hz tone appears an octave higher at 6 s');
 // --- Heal: the stray 2 kHz blip at 5.0 s is filled from next to it; the 300 Hz tone keeps going
 await p.locator('[data-xwe-clone-mode="heal"]').click();await p.evaluate(()=>{const S=__E.paint;S.size=10;S.sync()});
 await drag(5.0,5.15,await yOf(2000),await yOf(2000),6);await ready();
 const bl=await lvl(2000,5.0,5.15),blo=await lvl(2000,5.0,5.15,true),t3=await lvl(300,5.0,5.15),t3o=await lvl(300,5.0,5.15,true);
 console.log('heal: 2 kHz blip',blo.toFixed(1),'→',bl.toFixed(1),'dB · 300 Hz',t3o.toFixed(1),'→',t3.toFixed(1),'dB');
 assert.ok(blo-bl>15,'the blip is healed away');assert.ok(Math.abs(t3-t3o)<2,'the tone underneath goes on');
 // --- Gradient: a Boost that rises from 3.5 s to 4.5 s at 1.2 kHz (gain field)
 await tool('gradient');await p.locator('[data-xwe-grad-tool]').selectOption('brush');await p.locator('[data-xwe-brush-mode="boost"]').click();
 await p.evaluate(()=>{const S=__E.paint;S.size=20;S.profile='linear';S.sync()});
 const yg=await yOf(1200);await p.mouse.move(xAt(3.5),yg);await p.mouse.down();await p.mouse.move(xAt(4.5),yg,{steps:8});await p.mouse.up();await p.waitForTimeout(200);
 const gr=await p.evaluate(()=>{const S=__E.paint,s=S.session,P=__XenSpectralPaintCore,R=P.ROWS,row=Math.round(P.hzToU(1200,s.sr)*(R-1));return [3.55,3.75,4.0,4.25,4.45].map(t=>{const c=Math.round((t*s.sr-(s.lay.first+P.N/2))/P.HOP);return +(20*Math.log10(s.fields.gain[0][c*R+row])).toFixed(1)})});
 console.log('gradient (boost, linear) along 3.5 → 4.5 s:',gr.join(' '),'dB');assert.ok(gr.every((v,i)=>!i||v>=gr[i-1]-.01)&&gr[4]>gr[0]+15,'the boost rises along the drag');
 // --- pen pressure: the same Boost click, pressure 0.3 vs 1.0
 await tool('brush');await p.evaluate(()=>{const S=__E.paint;S.size=12;S.profile='hard';S.sync()});
 const pen=async(sec,hz,pr)=>{const y=await yOf(hz);await p.evaluate(([x,y,pr])=>{const o={bubbles:true,cancelable:true,composed:true,pointerId:7,pointerType:'pen',isPrimary:true,clientX:x,clientY:y,button:0,buttons:1,pressure:pr};__C.dispatchEvent(new PointerEvent('pointerdown',o));window.dispatchEvent(new PointerEvent('pointerup',{...o,buttons:0}))},[xAt(sec),y,pr]);await p.waitForTimeout(150);
  return p.evaluate(([sec,hz])=>{const S=__E.paint,s=S.session,P=__XenSpectralPaintCore,R=P.ROWS,row=Math.round(P.hzToU(hz,s.sr)*(R-1)),c=Math.round((sec*s.sr-(s.lay.first+P.N/2))/P.HOP);return +(20*Math.log10(s.fields.gain[0][c*R+row])).toFixed(1)},[sec,hz])};
 const lo=await pen(7.0,3000,.3),hi=await pen(7.5,3000,1);console.log('pen pressure 0.3 / 1.0: boost',lo,'/',hi,'dB');assert.ok(hi>lo*2&&hi>10,'pressure scales the stroke');
 // --- Donor: two captures A (440 tone, 0.5–2.5 s) and B (300 tone, 3.5–4.8 s); Blend A→B along one stroke; Hits timing; Save to Library
 await tool('donor');await p.mouse.move(xAt(1.5),await yOf(500));await p.keyboard.press('r');await drag(.5,2.5,r.t+14,r.t+r.h/2-4,8);await p.waitForTimeout(300);
 if(await p.evaluate(()=>__E.paint.tool)!=='donorExtract')await tool('donorExtract');await drag(3.5,4.8,r.t+14,r.t+r.h/2-4,8);await p.waitForTimeout(300);await tool('donor');
 const slots=await p.evaluate(()=>[...__E.paint.donors.keys()]);assert.equal(slots.length,2,'two song donors');
 const pickDonor=async id=>{await p.locator('[data-xwe-donor-picker]').click();await p.locator(`[data-xwe-donor-row-pick="${id}"]`).click();await p.waitForTimeout(150)};
 await pickDonor(slots[0]);await p.locator('[data-xwe-donor-blend]').selectOption(slots[1]);
 await p.locator('[data-xwe-donor-mode="res"]').click();await p.evaluate(()=>{const S=__E.paint;S.size=40;S.sync()});
 await drag(3.2,7.8,await yOf(900),await yOf(900),40);await ready();
 const bl2=await p.evaluate(sl=>{const S=__E.paint,s=S.session,P=__XenSpectralPaintCore,R=P.ROWS,row=Math.round(P.hzToU(900,s.sr)*(R-1)),A=s.fields['dn:'+sl[0]+':res'][0],B=s.fields['dn:'+sl[1]+':res'][0];return [3.6,5.5,7.4].map(t=>{const c=Math.round((t*s.sr-(s.lay.first+P.N/2))/P.HOP);return [+A[c*R+row].toFixed(2),+B[c*R+row].toFixed(2)]})},slots);
 console.log('blend A→B along the stroke (A, B) at 3.6 / 5.5 / 7.4 s:',JSON.stringify(bl2));assert.ok(bl2[0][0]>bl2[0][1]&&bl2[2][1]>bl2[2][0]&&bl2[1][0]>.2&&bl2[1][1]>.2,'A at the start, B at the end, both in the middle');
 const hitsOk=await p.evaluate(()=>[...document.querySelectorAll('[data-xwe-donor-timing]')].map(b=>b.dataset.xweDonorTiming).includes('hits'));assert.ok(hitsOk,'Hits timing offered');
 await p.locator('[data-xwe-donor-timing="hits"]').click();await ready();
 const on=await p.evaluate(()=>{const s=__E.paint.session,h=__E.paint.hitOnsets(s),P=__XenSpectralPaintCore,col=t=>Math.round((t*s.sr-(s.lay.first+P.N/2))/P.HOP);return {at31:h[col(3.1)],c3:col(3),at52:h[col(5.2)],c5:col(5)}});
 console.log('hits: last attack seen at 3.1 s →',on.at31,'(3.0 s =',on.c3,') · at 5.2 s →',on.at52,'(5.0 s =',on.c5,')');assert.ok(Math.abs(on.at31-on.c3)<=3&&Math.abs(on.at52-on.c5)<=3,'attacks found at 3.0 s and 5.0 s');
 const before=await p.evaluate(async()=>(await __XenDonorAccess.list()).length);
 await pickDonor(slots[1]);await p.locator('[data-xwe-donor-save]').click();
 /* saving is asynchronous (IndexedDB): poll the list until the entry is there (up to 30 s) */
 for(let i=0;i<60;i++){if(await p.evaluate(async n=>(await __XenDonorAccess.list()).length>n,before))break;await p.waitForTimeout(500)}
 const after=await p.evaluate(async()=>(await __XenDonorAccess.list()).map(e=>e.name));console.log('Donor Library after Save:',after.length,'entries ·',after[0]);
 assert.equal(after.length,before+1,'the capture is a new Donor Library entry');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'more_tools.png')}).catch(()=>{});
 assert.deepEqual(errors,[]);console.log('PASS clone, heal, gradient, pen pressure, donor blend A→B, hits, save to library');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
