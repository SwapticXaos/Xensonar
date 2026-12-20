'use strict';
// Wave Editor (real app, real mouse and keys): SPECTRAL-PAINT-05 — special brushes and stamps in the Loop-Mask header.
// Material: 8 s of very quiet noise (−66 dBFS). Checked in the rendered SOUND (the core's STFT, band energies):
//  - all 26 tools are in the header; stamp / blur / spray / eraser carry the Spectral Forge's own icons
//  - Harmonic brush at 220 Hz → partials at 220 / 440 / 660 Hz, quieter upwards; Line (Shift = constant pitch) at 1 kHz → a 1 kHz tone
//  - Stamp: Forge presets + Atlas 2026 in the library; ←/→ width, ↑/↓ height (accelerating like the Forge), Q/E rotate ∓π/32, wheel = size;
//    the placed stamp's extent follows width / height / rotation exactly; Capture (R) takes a rectangle of the sound, Shift-click places it
//    at its original pitch elsewhere
//  - Vowel, Dodge, Blur, Smear, Threshold, Noise, Spray: one stroke each, their fields appear, everything renders finite; Apply writes it.
// Usage: node tests/e2e/wave_spectral_tools.cjs dist/XenSonar_PROBE.html [shotDir]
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
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8;let s=7;const mk=()=>{const x=new Float32Array(n);for(let i=0;i<n;i++){s=(s*1664525+1013904223)>>>0;x[i]=.0005*(s/4294967296*2-1)}return x};
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[mk(),mk()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: quiet noise');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1000);
 // --- the header holds all tools; the shared ones carry the Forge artwork
 const tools=await p.evaluate(()=>[...document.querySelectorAll('[data-xwe-paint-tools] [data-xwe-paint-tool]')].map(b=>({id:b.dataset.xwePaintTool,forge:b.dataset.xweForgeIcon==='true'})));
 console.log('header tools:',tools.map(t=>t.id+(t.forge?'*':'')).join(' '));
 assert.deepEqual(tools.map(t=>t.id),['select','partial','livegrid','brush','line','harmonic','noise','spray','formant','stamp','structure','donorExtract','donor','timbre','clone','gradient','fx','dodge','blur','smear','phase','width','freeze','threshold','eraser','morph']);
 assert.deepEqual(tools.filter(t=>t.forge).map(t=>t.id).sort(),['blur','eraser','morph','spray','stamp']);
 const tool=async id=>{await p.locator(`[data-xwe-paint-tools] [data-xwe-paint-tool="${id}"]`).click();await p.waitForTimeout(250)};
 const box=async()=>p.evaluate(()=>{const r=__C.getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}});
 const yOf=async hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded())},null,{timeout:60000});
 const bands=(t0,t1,list)=>p.evaluate(([t0,t1,list])=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,ch=__E.paint.previewChannels()?.[0]||__E.doc.channels[0],an=P.analyze({start:0,channels:[ch]},sr,Math.round(t0*sr),Math.round(t1*sr)),bin=sr/P.N;
  return list.map(([lo,hi])=>{let e=0;for(let m=an.lay.inFirst;m<=an.lay.inLast;m++)for(let k=Math.ceil(lo/bin);k<=Math.floor(hi/bin);k++){const r=an.spec[0].re[m*P.K+k],i=an.spec[0].im[m*P.K+k];e+=r*r+i*i}return +(10*Math.log10(Math.max(1e-30,e))).toFixed(1)})},[t0,t1,list]);
 let r=await box();
 const xAt=sec=>r.l+r.w*sec/8;
 // --- Harmonic brush: 220 Hz, a short horizontal stroke 1.0–2.0 s
 await tool('harmonic');
 await p.evaluate(()=>{__E.paint.intensity=1;__E.paint.partials=6;__E.paint.rolloff=.45;__E.paint.sync()});
 let y=await yOf(220);await p.mouse.move(xAt(1),y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(xAt(1+i/20),y);await p.waitForTimeout(16)}await p.mouse.up();
 await ready();
 const h=await bands(1.2,1.8,[[200,240],[420,460],[640,680],[300,380],[520,600]]);
 console.log('harmonic 220 Hz: 220 / 440 / 660 Hz =',h.slice(0,3).join(' / '),'dB · between the partials',h.slice(3).join(' / '),'dB');
 assert.ok(h[0]>h[1]&&h[1]>h[2],'partials get quieter upwards');assert.ok(h[2]-Math.max(h[3],h[4])>25,'clear partials, nothing in between (> 25 dB)');
 // --- Line with Shift: 1 kHz from 3.0 to 4.0 s, the pointer drifts but the pitch stays
 await tool('line');await p.evaluate(()=>{__E.paint.tone=1;__E.paint.sync()});
 y=await yOf(1000);await p.mouse.move(xAt(3),y);await p.mouse.down();await p.keyboard.down('Shift');for(let i=1;i<=12;i++){await p.mouse.move(xAt(3+i/12),y-i*3);await p.waitForTimeout(16)}
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'tools_line.png')}).catch(()=>{});
 await p.mouse.up();await p.keyboard.up('Shift');await ready();
 const l=await bands(3.2,3.8,[[980,1020],[1100,1300],[800,940]]);
 console.log('line 1 kHz:',l.join(' / '),'dB');assert.ok(l[0]-Math.max(l[1],l[2])>30,'the line is a 1 kHz tone (Shift kept the pitch)');
 // --- Stamp: library, keys, wheel, extent
 await tool('stamp');await p.waitForTimeout(600);
 const lib=await p.evaluate(()=>({n:__E.paint.allStamps().length,atlas:(__E.paint.stampAtlas||[]).length,groups:[...document.querySelectorAll('[data-xwe-stamp-select] optgroup')].map(g=>g.label),name:__E.paint.stamp?.name}));
 console.log('stamp library:',JSON.stringify(lib));assert.ok(lib.n>=50&&lib.groups.includes('Atlas 2026'),'Forge presets and Atlas 2026 are in the library');
 await p.mouse.move(xAt(5.5),await yOf(800));
 for(let i=0;i<3;i++)await p.keyboard.press('ArrowRight');
 await p.keyboard.press('ArrowDown');await p.keyboard.press('q');
 let xf=await p.evaluate(()=>({...__E.paint.stampXf}));
 assert.ok(Math.abs(xf.sx-1.012)<1e-9&&Math.abs(xf.sy-.996)<1e-9&&Math.abs(xf.rot+Math.PI/32)<1e-9,'tap ←→ / ↑↓ = 0.004 (Forge), Q = −π/32: '+JSON.stringify(xf));
 await p.keyboard.press('e');xf=await p.evaluate(()=>({...__E.paint.stampXf,tool:__E.paint.tool}));assert.ok(Math.abs(xf.rot)<1e-9&&xf.tool==='stamp','E rotates back (and does not pick the eraser while stamping)');
 // holding an arrow accelerates (Forge: after 2 s 0.015 per repeat)
 await p.keyboard.down('ArrowRight');for(let i=0;i<70;i++){await p.keyboard.down('ArrowRight');await p.waitForTimeout(33)}await p.keyboard.up('ArrowRight');
 const held=await p.evaluate(()=>__E.paint.stampXf.sx);console.log('ArrowRight held ~2.3 s: width',held.toFixed(3));assert.ok(held>1.012+70*.004+.005,'holding accelerates');
 for(let i=0;i<4;i++){await p.mouse.wheel(0,100);await p.waitForTimeout(40)}
 xf=await p.evaluate(()=>({...__E.paint.stampXf}));assert.ok(Math.abs(xf.sx/xf.sy-held/.996)<1e-6&&xf.sy<.75,'the wheel scales width and height together: '+JSON.stringify(xf));
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'tools_stamp_ghost.png')}).catch(()=>{});
 // the extent of a placed stamp follows width / height / rotation (compared with the stamp's own occupied box)
 const occ=await p.evaluate(()=>{const s=__E.paint.stamp;let x0=1e9,x1=-1,y0=1e9,y1=-1;for(let y=0;y<s.height;y++)for(let x=0;x<s.width;x++)if(s.data[y*s.width+x]>1e-4){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}return {w:x1-x0+1,h:y1-y0+1}});
 const place=async(set,sec)=>{await p.evaluate(x=>{Object.assign(__E.paint.stampXf,x);__E.paint.syncStamp()},set);const yy=await yOf(800);await p.mouse.move(xAt(sec),yy);await p.mouse.click(xAt(sec),yy);await p.waitForTimeout(150);
  return p.evaluate(()=>{const e=__E.paint.undoStack.at(-1);return e.cols.at(-1)-e.cols[0]+1})};
 const s1=await place({sx:.5,sy:1,rot:0,fx:1,fy:1},5.5),s2=await place({sx:1,sy:.4,rot:Math.PI/2,fx:1,fy:1},5.5),s3=await place({sx:.5,sy:1,rot:0,fx:-1,fy:1},5.5);
 console.log('stamp occupies',JSON.stringify(occ),'· columns: width ½ →',s1,'· rotated 90° with height 0.4 →',s2,'· mirrored →',s3);
 assert.ok(Math.abs(s1-occ.w*.5)<=3,'width ½: '+s1+' columns ≈ '+occ.w*.5);assert.ok(Math.abs(s2-occ.h*.4)<=3,'rotated 90°: the height becomes the time extent ('+s2+' ≈ '+occ.h*.4+')');assert.equal(s3,s1,'mirroring keeps the extent');
 for(let i=0;i<3;i++)await p.evaluate(()=>__E.paint.undo());
 // Capture (button; R was dropped as the stamp hotkey): the 1 kHz line becomes a stamp; Shift-click places it at its original pitch at 6.2 s
 await p.locator('[data-xwe-stamp-capture]').click();assert.equal(await p.evaluate(()=>__E.paint.stampPhase),'selecting');
 const ya=await yOf(1250),yb=await yOf(800);await p.mouse.move(xAt(3.25),ya);await p.mouse.down();await p.mouse.move(xAt(3.75),yb,{steps:6});await p.mouse.up();await p.waitForTimeout(300);
 const cap=await p.evaluate(()=>({name:__E.paint.stamp.name,kind:__E.paint.stamp.kind,phase:__E.paint.stampPhase}));console.log('captured:',cap.name);assert.equal(cap.kind,'capture');assert.equal(cap.phase,'stamping');
 await p.evaluate(()=>{Object.assign(__E.paint.stampXf,{sx:1,sy:1,rot:0,fx:1,fy:1});__E.paint.intensity=1;__E.paint.syncStamp()});
 const before=await bands(6.05,6.45,[[980,1020]]);
 await p.keyboard.down('Shift');await p.mouse.move(xAt(6.25),await yOf(3000));await p.mouse.click(xAt(6.25),await yOf(3000));await p.keyboard.up('Shift');await ready();
 const after=await bands(6.05,6.45,[[980,1020],[2800,3200]]);console.log('1 kHz at 6.25 s before / after the Shift-placed capture:',before[0],'/',after[0],'dB · at the pointer (3 kHz):',after[1],'dB');
 assert.ok(after[0]-before[0]>30,'the captured line sounds at its original pitch (Shift) at the new place');assert.ok(after[0]-after[1]>25,'not at the pointer pitch');
 // --- the other brushes: one stroke each
 const strokeAt=async(id,sec,hz,setup)=>{await tool(id);if(setup)await p.evaluate(setup);const yy=await yOf(hz);await p.mouse.move(xAt(sec),yy);await p.mouse.down();for(let i=1;i<=8;i++){await p.mouse.move(xAt(sec)+i*4,yy+(i%2?3:-3));await p.waitForTimeout(16)}await p.mouse.up()};
 await strokeAt('formant',1.5,600);await p.locator('[data-xwe-vowel="i"]').click();
 await strokeAt('dodge',1.5,440);await strokeAt('blur',3.5,1000);await strokeAt('smear',1.5,660);await strokeAt('threshold',4.5,5000);await strokeAt('noise',7,4000);
 await strokeAt('spray',7.3,8000,()=>{__E.paint.density=1});
 await ready();
 const f=await p.evaluate(()=>{const s=__E.paint.session;return {fields:Object.keys(s.fields).sort(),strokes:__E.paint.undoStack.length,finite:s.preview.every(c=>c.every(Number.isFinite))}});
 console.log('fields after all tools:',f.fields.join(' '),'· strokes',f.strokes);
 assert.deepEqual(f.fields,['add','blur','dodge','dx','dy','gain','gate','grain','smear']);assert.ok(f.finite,'the preview is finite');
 const nz=await bands(6.9,7.4,[[3500,4500],[100,200]]);console.log('noise brush at 4 kHz:',nz.join(' / '),'dB');assert.ok(nz[0]-nz[1]>20,'the noise brush paints energy around 4 kHz');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'tools_all.png')}).catch(()=>{});
 const rev=await p.evaluate(()=>__E.doc.revision);await p.locator('[data-xwe-paint-apply]').click();await p.waitForFunction(r=>__E.doc.revision===r+1,rev,{timeout:60000});
 const applied=await p.evaluate(()=>!__E.paint.session&&__E.doc.channels[0].some((v,i)=>Math.abs(v)>.01));assert.ok(applied,'Apply wrote the painted sound into the audio');
 assert.deepEqual(errors,[]);console.log('PASS spectral tools: header, harmonic, line, stamp keys / wheel / extent / mirror / capture, the other brushes, apply');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
