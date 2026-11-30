'use strict';
// Wave Editor (real app, real mouse): GOLDEN-FX-01 — every Golden Move (↓ Insert, Insert ↓, Mix Paste) plays its own
// animation over the Loop-Mask waveform: an overlay canvas appears at release, is never clickable, and removes itself;
// the audio edit itself is unchanged (one revision per move). Usage: node tests/e2e/wave_golden_fx.cjs dist/XenSonar_PROBE.html [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
  const shots=process.argv[3]||null;
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1440,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
  const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
  await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(4500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
  const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
  await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
  await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
  assert.ok(await p.evaluate(()=>!!globalThis.__XenWaveGoldenFx),'fx module loaded');
  const run=async(mode,from,to,channel,dy=0)=>{
    await p.evaluate(([mode,from,channel])=>{const e=__E,C=__XenWaveCoreW01,f=e.doc.frames;e.setChannel(channel);e.doc=C.setSelection(e.doc,Math.floor(f*from[0]),Math.floor(f*from[1]));e.goldenMoveMode=mode;e.goldenMoveArmed=true;e.refresh(false);e.options.onViewChange?.()},[mode,from,channel]);
    await p.waitForTimeout(250);
    const g=await p.evaluate(()=>{const r=__C.getBoundingClientRect(),d=__E.doc,v=d.viewport,sp=v.end-v.start;return {l:r.left,t:r.top,w:r.width,h:r.height,x0:(d.selection.start-v.start)/sp*r.width,x1:(d.selection.end-v.start)/sp*r.width,lane:__E.maskVertical.top}});
    const rev0=await p.evaluate(()=>__E.doc.revision);
    const x=g.l+(g.x0+g.x1)/2,y=g.t+g.h*g.lane+2;
    await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+(to-from[0])*g.w,y+dy*g.h,{steps:12});await p.mouse.up();
    const fx=await p.evaluate(()=>{const el=document.querySelector('.xwe-golden-fx');return el?{mode:el.dataset.mode,pe:getComputedStyle(el).pointerEvents,w:el.width,cw:__C.width}:null});
    assert.ok(fx,mode+': animation overlay appears at release');assert.equal(fx.mode,mode==='mix'?'mix':'insert');assert.equal(fx.pe,'none','overlay never takes clicks');assert.equal(fx.w,fx.cw,'overlay matches the waveform bitmap');
    if(shots)for(const ms of [120,300,320,260,300]){await p.waitForTimeout(ms);await p.locator('.xwe-golden-fx').screenshot({path:path.join(shots,`${mode}-${Date.now()}.png`)}).catch(()=>{})}
    await p.waitForFunction(()=>!document.querySelector('.xwe-golden-fx'),null,{timeout:4000});
    const rev1=await p.evaluate(()=>__E.doc.revision);assert.equal(rev1,rev0+1,mode+': exactly one audio edit');
  };
  await run('insert-left',[.55,.65],.2,'all');
  await run('insert-right',[.15,.25],.6,'all');
  await run('mix',[.2,.3],.5,'L',.25);
  assert.deepEqual(errors,[]);console.log('PASS wave golden fx: ↓ Insert, Insert ↓ and Mix Paste animate, overlay removes itself, one edit each');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
