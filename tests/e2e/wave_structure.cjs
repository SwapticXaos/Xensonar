'use strict';
// node tests/e2e/wave_structure.cjs [URL or path to XenSonar_PROBE.html]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const url=process.argv[2]||'dist/XenSonar_PROBE.html';
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1100}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(/^https?:/.test(url)?url:'file://'+path.resolve(url));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(2500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 await p.evaluate(async()=>{
  const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*6;
  const x=Float32Array.from({length:n},(_,i)=>{
   const j=Math.floor(i*16/(3*sr)),t=i/sr-j*3/16;
   return (j<16&&j%4===2?0:.3)*Math.exp(-t*14)*Math.sin(2*Math.PI*(j<16?300+(j%4)*120:500+(j%5)*90)*t)
  });
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n/2}},{label:'test'});
  await e.publish(d,'test');e.setChannel('all');e.doc=C.setSelection(e.doc,0,n/2);e.applySelection?.();window.__orig=x;
  await e.runEdit('copy');e.doc=C.setSelection(e.doc,n/2,n);e.applySelection?.();
 });
 const panel=p.locator('[data-xwe-structure]');await panel.getByText('Extract Structure',{exact:true}).click();
 await panel.getByLabel('Processing path').selectOption('hybrid');await panel.getByLabel('Cross-breed mode').selectOption('shatter');await panel.getByLabel('Bars per passage').selectOption('2');await panel.getByLabel('Structure mode').selectOption('groove');await panel.locator('.xwe-structure-bars summary').click();await panel.getByLabel('Bar 2 mode',{exact:true}).selectOption('fracture');await panel.getByLabel('Bar 1 spectral depth',{exact:true}).selectOption('0');
 const click=name=>panel.getByRole('button',{name,exact:true}).click();
 await click('Preview');await p.waitForFunction(()=>!!__E.structureNode||__E.structureUI.info.textContent.includes('failed'));console.log(await panel.locator('[data-xwe-structure-info]').innerText());
 assert.match(await panel.innerText(),/target slices/);
 assert.ok(await p.evaluate(()=>__E.structureCache.result.stats.plan.every((v,i)=>v.mode===(i<16?'groove':'fracture'))));
 await click('Before');await p.evaluate(()=>window.__preview=__E.structureCache.result.channels[0].slice());await click('Apply');
 await p.waitForFunction(()=>__E.structureUI.info.textContent.includes('Applied.'));
 assert.ok(await p.evaluate(()=>__E.doc.channels[0].every((v,i)=>v===(i<__orig.length/2?__orig[i]:__preview[i-__orig.length/2]))));
 await p.evaluate(()=>__E.runEdit('undo'));await p.waitForTimeout(400);
 assert.ok(await p.evaluate(()=>__E.doc.channels.every(ch=>ch.every((v,i)=>v===__orig[i]))));
 assert.deepEqual(errors,[]);console.log('PASS');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
