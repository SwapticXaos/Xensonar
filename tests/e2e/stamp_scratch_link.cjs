'use strict';
// STAMP-PAD-01 (real app, real mouse): a stamp motif sent to the Audio Scratchpad and erased there stays erased everywhere.
// - erasing in the Scratchpad, then switching to the project: the parked Scratchpad keeps SHOWING the erased motif (no fall-back to the
//   unedited audio), and the open strokes are still there on return;
// - stamping in the project afterwards uses the EDITED motif (the stamp follows its Scratchpad edits without “Pad → Stamp”);
// - a stamp chosen from the library in between is NOT overwritten by the pad.
// Usage: node tests/e2e/stamp_scratch_link.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(4500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="stamp"]').click();await p.waitForTimeout(800);
 const sent=await p.evaluate(()=>{__E.paint.loadStamps();window.__sentStamp=__E.paint.stamp;return __E.paint.stamp?.name});
 assert.ok(sent,'a stamp is active');
 await p.locator('[data-xwe-stamp-to-scratch]').click();await p.waitForTimeout(2500);
 assert.deepEqual(await p.evaluate(()=>({ws:__E.activeWorkspace,tool:__E.paint.tool})),{ws:'scratch',tool:'eraser'},'motif loaded in the Scratchpad, eraser active');
 await p.evaluate(()=>__E.scratchCanvas.scrollIntoView({block:'center'}));await p.waitForTimeout(500);
 const box=await p.evaluate(()=>{const r=__E.scratchCanvas.getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}});
 await p.evaluate(()=>{__E.paint.intensity=1;__E.paint.hardness=.8;__E.paint.size=40;__E.paint.sync()});
 /* erase the whole lower half of the motif (three strokes), the last one switched away from right after mouse-up (render still in flight) */
 for(let k=0;k<3;k++){
  const y=box.t+box.h*(.58+k*.06);
  await p.mouse.move(box.l+box.w*.03,y);await p.mouse.down();for(let i=1;i<=24;i++){await p.mouse.move(box.l+box.w*(.03+.94*i/24),y);await p.waitForTimeout(8)}await p.mouse.up();
  if(k<2)await p.waitForFunction(()=>__E.paint.session?.rendered&&!__E.paint.pending&&!__E.paint.renderTimer,null,{timeout:30000});
 }
 assert.equal(await p.evaluate(()=>__E.paint.undoStack.length),3,'three open strokes');
 /* go to the project (clicking the project spectrum with the stamp tool) */
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="stamp"]').click();await p.waitForTimeout(300);
 await p.evaluate(()=>__C.scrollIntoView({block:'center'}));await p.waitForTimeout(400);
 const r=await p.evaluate(()=>{const r=__C.getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}});
 await p.mouse.click(r.l+r.w*.5,r.t+r.h*.25);await p.waitForTimeout(800);
 const parked=await p.evaluate(()=>{const ed=__E,ps=ed.scratchContext?.paintState,os=ps?.session,shown=ed.paint.displayAsset(ed.scratchPeakAsset?.asset);
  return {ws:ed.activeWorkspace,strokes:ps?.undoStack?.length,rendered:!!os&&os.renderedVersion===os.version,shownIsPreview:!!os&&shown===os.asset}});
 assert.deepEqual(parked,{ws:'project',strokes:3,rendered:true,shownIsPreview:true},'parked Scratchpad: all three strokes rendered and SHOWN');
 const st=await p.evaluate(()=>{const s=__E.paint.stamp,P=__XenSpectralPaintCore;return {name:s.name,follows:s!==__sentStamp&&s===__E.paint._padStampOf}});
 assert.ok(st.follows&&/Scratch/.test(st.name),'the stamp follows the Scratchpad edits: '+JSON.stringify(st));
 /* the followed motif carries the erasure: its low part (relative to the original's) is gone */
 const low=await p.evaluate(()=>{const pad=__E.paint.padStampSource(),doc=__E.scratchContext.doc,P=__XenSpectralPaintCore,sr=doc.sampleRate;
  const lowE=ch=>{const an=P.analyze({start:0,channels:[ch]},sr,0,ch.length);let e=0;const bin=sr/P.N;for(let m=an.lay.inFirst;m<=an.lay.inLast;m++)for(let k=1;k<P.K;k++){if(k*bin>500)break;const re=an.spec[0].re[m*P.K+k],im=an.spec[0].im[m*P.K+k];e+=re*re+im*im}return e};
  return 10*Math.log10(lowE(pad.chans[0])/lowE(doc.channels[0]))});
 console.log('below 500 Hz in the stamp source vs the unedited pad: '+low.toFixed(1)+' dB');
 assert.ok(low<-10,'the stamp source carries the erasure');
 await p.mouse.click(r.l+r.w*.5,r.t+r.h*.25);await p.waitForTimeout(600);/* the first click only brought the project back */
 assert.ok(await p.evaluate(()=>__E.paint.undoStack.length)>=1,'the click stamped in the project');
 /* a library stamp chosen now is not replaced by the pad */
 const lib=await p.evaluate(()=>{const s=__E.paint.stampLib.find(x=>x.name!==__sentStamp.name)||__E.paint.stampLib[1];__E.paint.selectStamp(s.id);return s.id});
 await p.evaluate(()=>__E.changeWorkspace('scratch'));await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>__E.paint.undoStack.length),3,'back in the Scratchpad the open strokes are still there');
 await p.evaluate(()=>__E.paint.setTool('eraser'));
 await p.evaluate(()=>__E.scratchCanvas.scrollIntoView({block:'center'}));await p.waitForTimeout(300);
 const box2=await p.evaluate(()=>{const r=__E.scratchCanvas.getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}});
 await p.mouse.move(box2.l+box2.w*.1,box2.t+box2.h*.3);await p.mouse.down();await p.mouse.move(box2.l+box2.w*.9,box2.t+box2.h*.3,{steps:12});await p.mouse.up();
 await p.waitForFunction(()=>__E.paint.session?.rendered&&!__E.paint.pending&&!__E.paint.renderTimer,null,{timeout:30000});
 await p.evaluate(()=>__E.changeWorkspace('project'));await p.evaluate(()=>__E.paint.setTool('stamp'));await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>__E.paint.stamp?.id),lib,'a stamp chosen from the library stays chosen');
 assert.deepEqual(errors,[],'no page errors');
 console.log('PASS stamp ⇄ Scratchpad: parked pad shows its strokes, stamp follows the pad edits, library choice respected');
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
