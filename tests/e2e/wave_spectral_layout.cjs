'use strict';
// WAVE-SPEC-02 (real app): switching Wave ⇄ Spectrum never re-wraps the toolbar (same row positions, any viewport), and while a
// Golden Move is dragged in the Spectrum view the ghost is a spectrum slice, not a waveform. Usage: node tests/e2e/wave_spectral_layout.cjs dist/XenSonar_PROBE.html [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
  const shots=process.argv[3]||null,b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const errors=[];
  for(const vp of [{width:1440,height:1000},{width:2200,height:1100},{width:1000,height:900}]){
   const p=await(await b.newContext({viewport:vp})).newPage();p.on('pageerror',e=>errors.push(e.message));
   await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
   const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
   await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(3500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
   const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
   await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
   await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
   const layout=()=>p.evaluate(()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),tb=q('.xwe-toolbar'),g=q('[data-xwe-view-group]'),ch=q('.xwe-channel-modes');return {tb:Math.round(tb.height),gy:Math.round(g.top),gh:Math.round(g.height),gw:Math.round(g.width),chy:Math.round(ch.top)}});
   const group=p.locator('[data-xwe-view-group]'),sel=p.locator('[data-xwe-view-profile]');
   const base=await layout();
   // the group must not cost a toolbar line: same height as without it
   const without=await p.evaluate(()=>{const g=document.querySelector('[data-xwe-view-group]');g.style.display='none';const h=Math.round(document.querySelector('.xwe-toolbar').getBoundingClientRect().height);g.style.display='';return h});
   assert.equal(base.tb,without,vp.width+'px: view switch adds no toolbar line ('+base.tb+' vs '+without+')');
   const row=await p.evaluate(()=>{const v=document.querySelector('[data-xwe-view-group]').getBoundingClientRect(),a=document.querySelector('.xwe-btn-ab').getBoundingClientRect();return Math.abs(v.top-a.top)<8});
   assert.ok(row,vp.width+'px: view switch shares its row with A · Original / WAV');
   for(const id of ['spectral','wave','spectral','wave']){await group.locator(`[data-xwe-view-mode="${id}"]`).click();await p.waitForTimeout(300);assert.deepEqual(await layout(),base,vp.width+'px: toolbar identical in '+id)}
   for(const prof of ['classic','amber','neon']){await sel.selectOption(prof);assert.deepEqual(await layout(),base,vp.width+'px: wave profile '+prof)}
   await group.locator('[data-xwe-view-mode="spectral"]').click();
   for(const prof of ['turquoise','inferno','violet','xen','aurora']){if(await sel.locator(`option[value="${prof}"]`).count()){await sel.selectOption(prof);assert.deepEqual(await layout(),base,vp.width+'px: spectral profile '+prof)}}
   if(vp.width===1440){
    await sel.selectOption('inferno');await p.waitForTimeout(2500);
    await p.evaluate(()=>{const e=__E,C=__XenWaveCoreW01,f=e.doc.frames;e.setChannel('all');e.doc=C.setSelection(e.doc,Math.floor(f*.2),Math.floor(f*.3));e.goldenMoveMode='mix';e.goldenMoveArmed=true;e.refresh(false);e.options.onViewChange?.()});await p.waitForTimeout(300);
    const g=await p.evaluate(()=>{const r=__C.getBoundingClientRect(),d=__E.doc,v=d.viewport,sp=v.end-v.start;return {l:r.left,t:r.top,w:r.width,h:r.height,x0:(d.selection.start-v.start)/sp*r.width,x1:(d.selection.end-v.start)/sp*r.width}});
    const x=g.l+(g.x0+g.x1)/2,y=g.t+2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+g.w*.35,y,{steps:10});await p.waitForTimeout(300);
    // ghost colours: no flat gold waveform pixels (255,215,90) inside the moved mask
    const gold=await p.evaluate(()=>{const c=__C,g=c.getContext('2d'),d=__E.doc,v=d.viewport,sp=v.end-v.start,x0=Math.round((d.selection.start-v.start)/sp*c.width),x1=Math.round((d.selection.end-v.start)/sp*c.width),px=g.getImageData(x0+3,6,Math.max(1,x1-x0-6),c.height-12).data;let n=0;for(let i=0;i<px.length;i+=4)if(Math.abs(px[i]-255)<6&&Math.abs(px[i+1]-215)<8&&Math.abs(px[i+2]-90)<10)n++;return n});
    if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'drag_spectral.png')}).catch(()=>{});
    await p.mouse.up();await p.waitForTimeout(2200);
    assert.ok(gold<40,'spectrum ghost, not the gold waveform ('+gold+' gold px)');
   }
   await p.context().close();
  }
  assert.deepEqual(errors,[]);console.log('PASS wave spectral layout: toolbar never re-wraps; Golden Move drag shows a spectrum ghost');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
