'use strict';
// Wave Editor (real app, real mouse): WINDOW-VIEW-01 — on a file longer than the 20 s spectral compute window, the window covers the whole
// visible part: a first stroke at 15 s with the view on 0–18 s must not put a window edge (a hard seam) inside the view.
// Usage: node tests/e2e/wave_spectral_window_view.cjs dist/XenSonar_PROBE.html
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
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*40,mk=()=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.2*Math.sin(2*Math.PI*400*i/sr)+.2*Math.sin(2*Math.PI*1100*i/sr);return x};
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[mk(),mk()],sampleRate:sr,selection:{start:0,end:n}},{label:'long material'});
  await e.publish(d,'test: 40 s');e.setChannel('all');e.doc=C.setSelection(e.doc,0,Math.round(sr*18));e.setEditorViewport(0,Math.round(sr*18));e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1500);
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const view=await p.evaluate(()=>{const v=__E.paint.activeViewport(),sr=__E.doc.sampleRate;return [v.start/sr,v.end/sr]});console.log('view',view.map(v=>v.toFixed(2)).join('–'),'s');
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="morph"]').click();await p.waitForTimeout(400);
 await p.locator('[data-xwe-morph-mode="push"]').click();await p.evaluate(()=>{__E.paint.size=30;__E.paint.sync()});await p.waitForTimeout(1500);
 const x=r.l+r.w*((15-view[0])/(view[1]-view[0])),y=r.t+r.h*.2;
 await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=10;i++){await p.mouse.move(x+i*3,y-i*2);await p.waitForTimeout(20)}await p.mouse.up();await p.waitForTimeout(800);
 const win=await p.evaluate(()=>{const s=__E.paint.session,sr=__E.doc.sampleRate;return s?[s.a/sr,s.b/sr]:null});
 console.log('compute window',win&&win.map(v=>v.toFixed(2)).join('–'),'s');
 assert.ok(win,'a session opened');
 assert.ok(win[0]<=view[0]+1e-3&&win[1]>=view[1]-1e-3,'the window covers the view ('+win.join('–')+' vs '+view.join('–')+')');
 assert.deepEqual(errors,[]);console.log('PASS the spectral window covers the visible part');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
