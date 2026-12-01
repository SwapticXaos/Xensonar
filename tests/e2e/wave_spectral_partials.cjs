'use strict';
// Wave Editor (real app, real mouse): SPECTRAL-PAINT-08 — partials as objects (tool O).
// Material: a 220 Hz tone with 6 partials (8 s, stereo). Measured in the rendered SOUND:
//  - a click on the 3rd partial grabs exactly that track (≈ 660 Hz); Mute removes it (> 20 dB) while 440 / 880 Hz stay (± 1.5 dB)
//  - Alt-click on the fundamental grabs the harmonic family (all 6); Xen-Snap 100 % to 7-EDO moves each partial to its nearest 7-EDO step
//    (660 → 653.8 Hz, 880 Hz stays, 1320 → 1307.7 Hz — measured by the spectral peak, ± 2 Hz)
//  - dragging a grabbed partial retunes it by exactly the pointer's distance in cents
// Usage: node tests/e2e/wave_spectral_partials.cjs dist/XenSonar_PROBE.html [shotDir]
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
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8,x=new Float32Array(n);for(let i=0;i<n;i++){const t=i/sr;for(let h=1;h<=6;h++)x[i]+=.25/h*Math.sin(2*Math.PI*220*h*t+h)}
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: harmonic tone');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1000);
 // more room per octave: zoom the frequency axis to 150 Hz – 2 kHz
 await p.evaluate(()=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate;__E.paint.setFreqView(P.hzToU(150,sr),P.hzToU(2000,sr))});
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="partial"]').click();await p.waitForTimeout(300);
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const xAt=sec=>r.l+r.w*sec/8;
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded())},null,{timeout:60000});
 const level=hz=>p.evaluate(hz=>{const sr=__E.doc.sampleRate,a=Math.round(3*sr),b=Math.round(3.5*sr),x=__E.paint.previewChannels()?.[0]||__E.doc.channels[0];let re=0,im=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*hz*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/sr)}return 20*Math.log10(Math.hypot(re,im)/((b-a)/4))},hz);
 const peakNear=hz=>p.evaluate(hz=>{const sr=__E.doc.sampleRate,a=Math.round(2.5*sr),b=Math.round(4.5*sr),x=__E.paint.previewChannels()[0];let best=0,bf=0;for(let f=hz*.96;f<=hz*1.04;f+=.1){let re=0,im=0;for(let i=a;i<b;i+=2){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*f*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*f*i/sr)}const m=Math.hypot(re,im);if(m>best){best=m;bf=f}}return +bf.toFixed(1)},hz);
 // --- grab the 3rd partial, mute it
 const base=[await level(440),await level(660),await level(880)];
 await p.mouse.click(xAt(3),await yOf(660));await p.waitForTimeout(400);
 const g1=await p.evaluate(()=>{const s=__E.paint;return {n:s.pSel.size,med:s.tracks().find(t=>s.pSel.has(t.id))?.med,all:s.tracks().length}});
 console.log('click at 660 Hz:',JSON.stringify(g1));assert.equal(g1.n,1);assert.ok(Math.abs(g1.med-660)<1,'the 660 Hz partial is grabbed');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'partials_grab.png')}).catch(()=>{});
 await p.locator('[data-xwe-partial-group] button',{hasText:'Mute'}).click();await ready();
 const muted=[await level(440),await level(660),await level(880)];
 console.log('440 / 660 / 880 Hz before',base.map(v=>v.toFixed(1)).join(' / '),'· after Mute',muted.map(v=>v.toFixed(1)).join(' / '),'dB');
 assert.ok(base[1]-muted[1]>20,'660 Hz muted');assert.ok(Math.abs(muted[0]-base[0])<1.5&&Math.abs(muted[2]-base[2])<1.5,'neighbours untouched');
 await p.evaluate(()=>__E.paint.undo());
 // --- Alt-click the fundamental: the family; 7-EDO snap 100 %
 await p.keyboard.down('Alt');await p.mouse.click(xAt(3),await yOf(220));await p.keyboard.up('Alt');await p.waitForTimeout(300);
 const fam=await p.evaluate(()=>{const s=__E.paint;return s.tracks().filter(t=>s.pSel.has(t.id)).map(t=>Math.round(t.med)).sort((a,b)=>a-b)});
 console.log('family:',fam.join(' '));assert.ok(fam.length>=6&&[220,440,660,880,1100,1320].every(h=>fam.some(f=>Math.abs(f-h)<2)),'the harmonic family is grabbed');
 await p.locator('[data-xwe-partial-edo]').selectOption('7');
 await p.evaluate(()=>{const i=document.querySelector('[data-xwe-partial-param="pSnap"]');i.value='1';i.dispatchEvent(new Event('input'))});await ready();
 const want=h=>{const c=1200*Math.log2(h/440),st=1200/7;return 440*Math.pow(2,Math.round(c/st)*st/1200)};
 const got=[];for(const h of [660,880,1320]){got.push([h,+want(h).toFixed(1),await peakNear(want(h))])}
 console.log('7-EDO snap (partial → wanted → measured):',got.map(g=>g.join('→')).join(' · '));
 for(const [h,wnt,m] of got)assert.ok(Math.abs(m-wnt)<2,h+' Hz should be at '+wnt+' Hz, measured '+m);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'partials_snap.png')}).catch(()=>{});
 await p.evaluate(()=>{__E.paint.undo();__E.paint.selectPartials(new Set())});
 // --- drag a grabbed partial: detune follows the pointer
 const y8=await yOf(880);await p.mouse.click(xAt(5),y8);await p.waitForTimeout(200);
 const y9=await yOf(880*Math.pow(2,150/1200));await p.mouse.move(xAt(5),y8);await p.mouse.down();await p.mouse.move(xAt(5),y9,{steps:8});await p.mouse.up();await ready();
 const cents=await p.evaluate(()=>__E.paint.pCents),moved=await peakNear(880*Math.pow(2,cents/1200));
 console.log('drag 880 Hz up by 150 ct → Detune',cents,'ct, measured',moved,'Hz');
 assert.ok(Math.abs(cents-150)<=12,'detune follows the pointer');assert.ok(Math.abs(1200*Math.log2(moved/880)-cents)<6,'the sound follows the detune');
 assert.deepEqual(errors,[]);console.log('PASS partials: grab, mute, harmonic family, 7-EDO snap, drag-retune');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
