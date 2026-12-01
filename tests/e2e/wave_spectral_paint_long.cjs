'use strict';
// Wave Editor (real app, real mouse, the user's own flow): SPECTRAL-PAINT on material LONGER than 20 s with the default purple mask over the
// whole file (painting works anywhere; the mask only decides what is heard / sent on). Only real clicks on the header tool icons and real drags: morphing works at the start, in the middle and at the end of the file
// (window around the stroke, grows, applies itself when it would exceed 20 s), a visible notice explains the window, the live picture shows
// during the drag; the frequency zoom has a scrollbar (drag the thumb, click to page). Usage: node tests/e2e/wave_spectral_paint_long.cjs dist/XenSonar_PROBE.html [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const shots=process.argv[3]||null;
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(4500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 // long material: the take seven times in a row (> 30 s), then the default state: mask over the whole file, whole file in view
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01;let d=e.doc;const clip=C.copy(d,{start:0,end:d.frames},'all');for(let i=0;i<6;i++)d=C.edit(d,{type:'insert',clipboard:clip,position:d.frames,range:{start:d.frames,end:d.frames},channels:'all'});
  await e.publish(d,'test: long material');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1500);
 const L=await p.evaluate(()=>({sec:__E.doc.frames/__E.doc.sampleRate,rev:__E.doc.revision,sr:__E.doc.sampleRate}));
 assert.ok(L.sec>25,'long material ('+L.sec.toFixed(1)+' s)');
 await p.evaluate(()=>{window.__orig=__E.doc.channels.map(c=>c.slice())});
 // real click on the Morph icon in the Loop Mask header (opens the Spectrum view)
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="morph"]').click();await p.waitForTimeout(3000);
 const box=await p.evaluate(()=>{const r=__C.getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}});
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded())},null,{timeout:60000});
 const stroke=async(fx,label)=>{const x=box.l+box.w*fx,y=box.t+box.h*.3;await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=10;i++){await p.mouse.move(x+i,y-i*2.5);await p.waitForTimeout(16)}
  const mid=await p.evaluate(()=>({live:!!__E.paint.stroke&&__E.paint.liveNeeded()&&!!__E.paint.warp,notice:__E.paint.noticeUntil>performance.now()?__E.paint.noticeText:'',win:__E.paint.session?[__E.paint.session.a/__E.doc.sampleRate,__E.paint.session.b/__E.doc.sampleRate]:null}));
  if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'long_'+label+'.png')}).catch(()=>{});
  await p.mouse.up();return mid};
 const s1=await stroke(.15,'start');
 console.log('stroke at the start:',JSON.stringify(s1));
 assert.ok(s1.win&&s1.win[1]-s1.win[0]<=20.01&&s1.win[0]<=L.sec*.15&&s1.win[1]>=L.sec*.15,'a 20 s window around the stroke');
 assert.ok(s1.live,'the live picture shows during the drag');assert.match(s1.notice,/window/,'a visible notice explains the window');
 await ready();
 const s2=await stroke(.5,'middle');console.log('stroke in the middle:',JSON.stringify(s2));
 await ready();
 const rev0=await p.evaluate(()=>__E.doc.revision);
 const s3=await stroke(.92,'end');console.log('stroke at the end:',JSON.stringify(s3));
 // beyond 20 s: the open window is applied, then a new one opens where the brush is
 await p.waitForFunction(r=>__E.doc.revision===r+1,rev0,{timeout:60000});
 // the stroke that triggered it is not lost: it continues in the new window
 await p.waitForFunction(()=>__E.paint.session&&__E.paint.undoStack.length===1,null,{timeout:60000});
 const s4=await p.evaluate(()=>({win:[__E.paint.session.a/__E.doc.sampleRate,__E.paint.session.b/__E.doc.sampleRate]}));console.log('after the auto-apply:',JSON.stringify(s4));
 assert.ok(s4.win[1]>=L.sec*.92-1,'the replayed stroke sits in a new window at the end');
 await ready();
 await p.locator('[data-xwe-paint-apply]').click();await p.waitForFunction(r=>__E.doc.revision===r+2,rev0,{timeout:60000});
 assert.deepEqual(await p.evaluate(()=>({...__E.doc.selection})),{start:0,end:Math.round(L.sec*L.sr)},'Apply leaves the purple mask as it was');
 const changed=await p.evaluate(fs=>{const d=__E.doc,sr=d.sampleRate;return fs.map(f=>{const c=Math.round(d.frames*f);let n=0;for(let i=c-sr/4;i<c+sr/4;i++)if(d.channels[0][i]!==__orig[0][i])n++;return n})},[.15,.5,.92]);
 console.log('changed samples around 15 % / 50 % / 92 % of the file:',changed.join(' / '));
 assert.ok(changed.every(n=>n>1000),'start, middle and end of a long file were all morphed');
 // frequency zoom scrollbar
 await p.mouse.move(box.l+box.w*.5,box.t+box.h*.2);await p.keyboard.down('Alt');for(let i=0;i<5;i++){await p.mouse.wheel(0,-100);await p.waitForTimeout(60)}await p.keyboard.up('Alt');await p.waitForTimeout(300);
 const sb=p.locator('[data-xwe-freq-scroll]');assert.equal(await sb.isVisible(),true,'the zoomed frequency window has a scrollbar');
 const f0=await p.evaluate(()=>({...__E.freqView}));const th=await p.locator('.xwe-freq-thumb').boundingBox();
 await p.mouse.move(th.x+th.width/2,th.y+th.height/2);await p.mouse.down();await p.mouse.move(th.x+th.width/2,th.y+th.height/2+30,{steps:5});await p.mouse.up();
 const f1=await p.evaluate(()=>({...__E.freqView}));assert.ok(f1.lo<f0.lo-.02&&Math.abs((f1.hi-f1.lo)-(f0.hi-f0.lo))<1e-6,'dragging the thumb down moves the window to lower frequencies ('+JSON.stringify([f0,f1])+')');
 const sbb=await sb.boundingBox(),t2=await p.locator('.xwe-freq-thumb').boundingBox();
 await p.mouse.click(sbb.x+sbb.width/2,Math.max(sbb.y+2,t2.y-6));
 const f2=await p.evaluate(()=>({...__E.freqView}));assert.ok(f2.lo>f1.lo,'clicking above the thumb pages up');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'long_scroll.png')}).catch(()=>{});
 assert.deepEqual(errors,[]);console.log('PASS wave spectral paint (long material, real mouse): start / middle / end morphed, window notice, live picture, scrollbar');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
