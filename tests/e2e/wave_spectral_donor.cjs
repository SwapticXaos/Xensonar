'use strict';
// Wave Editor (real app, real mouse): DONOR-PAINT-01 — the Donor brush (tool U): a donor's timbre mixed into an existing, rich sound.
// Material (8 s, stereo): 0–4 s a flat 150 Hz carrier (30 equal partials), 4.5–6.5 s a "vowel" (100 Hz comb with a +24 dB formant at 1 kHz).
//  - the Donor Library bridge answers (list); the vowel is captured from THIS song with R (time span + band)
//  - Resonance (Average) painted over the carrier: the carrier gets the formant (1050 vs 3000 Hz up by > 10 dB) but keeps its own partials and pitch
//  - Match transposes the donor to the carrier's pitch (octave-equivalent); Texture (Loop) changes the steady carrier lines elsewhere
//  - Partial layer: the carrier's harmonic family takes the donor's harmonic level profile (Donor slider)
//  - Apply writes it.
// Usage: node tests/e2e/wave_spectral_donor.cjs dist/XenSonar_PROBE.html [shotDir]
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
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8,x=new Float32Array(n);
  for(let i=0;i<n;i++){const t=i/sr;if(t<4)for(let h=1;h<=30;h++)x[i]+=.02*Math.sin(2*Math.PI*150*h*t+h*h);else if(t>=4.5&&t<6.5)for(let h=1;h<=60;h++){const f=100*h,g=1+15*Math.exp(-Math.pow(Math.log2(f/1000)/.25,2));x[i]+=.003*g*Math.sin(2*Math.PI*f*t+h)}}
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: carrier + vowel');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1000);
 const lib=await p.evaluate(async()=>{const a=globalThis.__XenDonorAccess;if(!a)return null;const l=await a.list();return Array.isArray(l)?l.length:-1});
 console.log('Donor Library bridge: entries',lib);assert.ok(lib!==null&&lib>=0,'the Donor Library is reachable from the Wave Editor');
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="donor"]').click();await p.waitForTimeout(400);
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const xAt=sec=>r.l+r.w*sec/8;
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.donorTimer&&!s.liveNeeded())},null,{timeout:90000});
 const lvl=(hz,t0,t1,orig)=>p.evaluate(([hz,t0,t1,orig])=>{const sr=__E.doc.sampleRate,a=Math.round(t0*sr),b=Math.round(t1*sr),x=orig?__E.doc.channels[0]:(__E.paint.previewChannels()?.[0]||__E.doc.channels[0]);let re=0,im=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*hz*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/sr)}return 20*Math.log10(Math.max(1e-12,Math.hypot(re,im)/((b-a)/4)))},[hz,t0,t1,orig]);
 // capture the vowel (4.6–6.4 s, whole band) with R (DNA Extract) + Box + drag
 await p.mouse.move(xAt(5),await yOf(500));await p.keyboard.press('r');await p.locator('[data-xwe-extract-shape="rect"]').click();await p.waitForTimeout(150);
 await p.mouse.move(xAt(4.6),r.t+14);await p.mouse.down();await p.mouse.move(xAt(6.4),r.t+r.h/2-4,{steps:8});await p.mouse.up();await p.waitForTimeout(300);
 const cap=await p.evaluate(()=>{const S=__E.paint,d=S.donors.get(S.donorSlot);return d&&{name:d.name,kind:d.kind,sec:d.channels[0].length/d.sr,band:d.band}});
 console.log('captured donor:',JSON.stringify(cap));assert.ok(cap&&cap.kind==='song'&&Math.abs(cap.sec-1.8)<.1,'the vowel is captured from the song');
 // Donor overtones on the Partial layer: the carrier's harmonic family (0–1 s) takes the vowel's harmonic profile (its 10th harmonic, 1 kHz, is the strongest)
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="partial"]').click();await p.waitForTimeout(300);
 await p.keyboard.down('Alt');await p.mouse.click(xAt(.5),await yOf(150));await p.keyboard.up('Alt');await p.waitForTimeout(300);
 const fam=await p.evaluate(()=>__E.paint.pSel.size);

 await p.evaluate(()=>{const i=document.querySelector('[data-xwe-partial-param="pDonor"]');i.value='1';i.dispatchEvent(new Event('input'))});await ready();
 const h10=[await lvl(1500,.3,.7,true),await lvl(1500,.3,.7)],h20=[await lvl(3000,.3,.7,true),await lvl(3000,.3,.7)],h2=[await lvl(300,.3,.7,true),await lvl(300,.3,.7)];
 console.log('donor overtones on',fam,'partials: 10th (1500 Hz)',h10.map(v=>v.toFixed(1)).join(' → '),'· 20th (3000 Hz)',h20.map(v=>v.toFixed(1)).join(' → '),'· 2nd (300 Hz)',h2.map(v=>v.toFixed(1)).join(' → '),'dB');
 assert.ok(fam>=20,'the carrier family is grabbed');assert.ok((h10[1]-h20[1])-(h10[0]-h20[0])>10&&(h10[1]-h2[1])-(h10[0]-h2[0])>10,'the 10th partial becomes the strongest, like the donor\'s 10th harmonic');
 await p.evaluate(()=>{__E.paint.undo();__E.paint.selectPartials(new Set())});await ready();
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="donor"]').click();await p.waitForTimeout(300);
 // Resonance, Average, over the carrier 1–2 s, whole band
 await p.locator('[data-xwe-donor-mode="res"]').click();
 await p.evaluate(()=>{const S=__E.paint;S.size=120;S.intensity=1;S.profile='hard';S.sync()});
 const y=await yOf(1000);await p.mouse.move(xAt(1),y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(xAt(1+i/20),y);await p.waitForTimeout(16)}
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'donor_live.png')}).catch(()=>{});
 await p.mouse.up();await ready();
 const o=[await lvl(1050,1.3,1.7,true),await lvl(3000,1.3,1.7,true)],n=[await lvl(1050,1.3,1.7),await lvl(3000,1.3,1.7),await lvl(1000,1.3,1.7),await lvl(150,1.3,1.7),await lvl(150,1.3,1.7,true)];
 console.log('resonance: 1050 − 3000 Hz',(o[0]-o[1]).toFixed(1),'→',(n[0]-n[1]).toFixed(1),'dB · 1050 vs 1000 Hz',(n[0]-n[2]).toFixed(1),'dB · 150 Hz',n[4].toFixed(1),'→',n[3].toFixed(1),'dB');
 assert.ok((n[0]-n[1])-(o[0]-o[1])>10,'the formant of the donor is imprinted');assert.ok(n[0]-n[2]>15,'the carrier keeps its own partials');assert.ok(n[3]>n[4]-15,'and its fundamental');
 // Match (own pitch, not following the song): donor (100 Hz) to the carrier (150 Hz), octave-equivalent
 await p.locator('[data-xwe-donor-opt="follow"]').selectOption('off');
 await p.locator('[data-xwe-donor-group] button',{hasText:'Match'}).click();await p.waitForTimeout(300);
 const cents=await p.evaluate(()=>__E.paint.donors.get(__E.paint.donorSlot).cents);const want=1200*Math.log2(1.5)-1200;
 console.log('Match →',cents,'ct (wanted',Math.round(want),'ct)');assert.ok(Math.abs(cents-want)<15,'Match finds the pitch relation');
 // Texture, Loop, over 2.5–3.5 s
 await p.locator('[data-xwe-donor-mode="tex"]').click();await p.locator('[data-xwe-donor-timing="loop"]').click();
 await p.mouse.move(xAt(2.5),y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(xAt(2.5+i/20),y);await p.waitForTimeout(16)}await p.mouse.up();await ready();
 const t0=await lvl(1050,2.8,3.2,true),t1=await lvl(1050,2.8,3.2);console.log('texture: steady 1050 Hz line',t0.toFixed(1),'→',t1.toFixed(1),'dB');assert.ok(t0-t1>6,'texture dissolves the steady carrier line into the donor\'s fine structure');
 const fields=await p.evaluate(()=>Object.keys(__E.paint.session.fields).filter(n=>n.startsWith('dn:')).map(n=>n.split(':')[2]).sort());assert.deepEqual(fields,['res','tex']);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'donor_rendered.png')}).catch(()=>{});
 const rev=await p.evaluate(()=>__E.doc.revision);await p.locator('[data-xwe-paint-apply]').click();await p.waitForFunction(r=>__E.doc.revision===r+1,rev,{timeout:90000});
 assert.deepEqual(errors,[]);console.log('PASS donor brush: library bridge, capture from the song, resonance, match, texture, apply');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
