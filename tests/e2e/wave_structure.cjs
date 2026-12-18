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
 });
 const icon=p.locator('[data-xwe-paint-tool="structure"]:visible').first();
 await icon.click();
 assert.ok(await icon.evaluate(n=>n.nextElementSibling.dataset.xwePaintTool==='donorExtract'&&n.nextElementSibling.nextElementSibling.dataset.xwePaintTool==='donor'));
 const action=k=>p.locator('[data-xwe-str-'+k+']:visible').first().click({timeout:5000});
 await action('capture');
 await p.evaluate(()=>{const e=__E;e.doc=__XenWaveCoreW01.setSelection(e.doc,e.doc.frames/2,e.doc.frames);e.applySelection?.()});
 await action('route=hybrid');await action('pattern=groove');await action('mode=shatter');await action('fine-toggle');
 await p.evaluate(()=>{
  const e=__E;window.__hostMeter=e.options.meterInfo;window.__hostGrid=e.options.structureGrid;
  e.options.meterInfo=()=>({bars:3.5,guideSegments:4});
  e.options.structureGrid=()=>({snap:'count'});e.syncStructureRibbon(true);
 });
 await p.waitForFunction(()=>__E.structureLivePlan?.plan?.length===56);
 const map=p.locator('[data-xwe-str-map]:visible').first();
 await map.click({position:{x:(await map.boundingBox()).width*.8,y:8}});
 assert.ok(await p.evaluate(()=>__E.structureUI.overrides[2].value&&!__E.structureUI.overrides[3].value));
 await action('reset-bars');
 await p.evaluate(()=>{
  const e=__E;e.options.structureGrid=()=>({snap:'off'});e.syncStructureRibbon(true);
 });
 await p.waitForFunction(()=>__E.structureLayout().source==='Free'&&__E.structureLivePlan?.plan?.length===25);
 await p.evaluate(()=>{const e=__E;e.options.meterInfo=__hostMeter;e.options.structureGrid=__hostGrid;e.syncStructureRibbon(true)});
 await p.getByLabel('Fine bars',{exact:true}).selectOption('2');
 await p.getByLabel('Fine Legato',{exact:true}).press('ArrowRight');
 await p.waitForFunction(()=>__E.structureUI.controls.flow.value==='81'&&__E.structureLivePlan?.plan?.length===32);
 await action('preview');await p.waitForFunction(()=>!!__E.structureNode);
 assert.ok(await p.evaluate(()=>JSON.stringify(__E.structureCache.result.stats.plan)===JSON.stringify(__E.structureLivePlan.plan)));
 await action('preview');
 const exp=p.locator('.xwe-expression:visible').first();
 await exp.locator('summary').click();
 await exp.getByRole('button',{name:'Duet',exact:true}).click();
 await exp.getByLabel('Original order').check();
 await action('preview');await p.waitForFunction(()=>!!__E.structureNode);
 assert.ok(await p.evaluate(()=>__E.structureCache.result.stats.expression&&__E.structureCache.result.stats.voicedPercent>0));
 await action('before');await p.evaluate(()=>window.__preview=__E.structureCache.result.channels[0].slice());await action('apply');
 await p.waitForFunction(()=>__E.structureUI.info.textContent.includes('Applied.'));
 assert.ok(await p.evaluate(()=>__E.doc.channels[0].every((v,i)=>v===(i<__orig.length/2?__orig[i]:__preview[i-__orig.length/2]))));
 await p.evaluate(()=>__E.runEdit('undo'));await p.waitForTimeout(400);
 assert.ok(await p.evaluate(()=>__E.doc.channels.every(ch=>ch.every((v,i)=>v===__orig[i]))));
 assert.deepEqual(errors,[]);console.log('PASS');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
