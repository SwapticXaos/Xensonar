'use strict';
// UNDO-STEPS-01 (real app): right-click on Undo or Redo opens the "Undo steps" menu (the tooltips say so). Choosing a count trims the
// history to the newest steps at once, is remembered (localStorage) and holds for later edits; Auto restores up to 64.
// Usage: node tests/e2e/wave_undo_steps.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1440,height:1000}})).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
  const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
  await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(4000);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
  await p.locator('[data-xen-send-wave-editor]').click();
  await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
  const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
  const FIND=`const x=globalThis.__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}}),ed=x.getEditor(c);`;
  const past=()=>E(FIND+'ed.doc.history.past.length');
  for(const op of ['invert','reverse','invert','reverse','invert'])await E(FIND+`ed.doc=globalThis.__XenWaveCoreW01.setSelection(ed.doc,0,ed.doc.frames);ed.runEdit(${JSON.stringify(op)}).then(()=>1)`);
  await p.waitForTimeout(500);assert.equal(await past(),5,'five undo steps');
  const undo=p.locator('.xwe-apply-undo').first(),redo=p.locator('.xwe-apply-redo').first();
  for(const btn of [undo,redo])assert.match(await btn.getAttribute('title'),/Right-click: set the number of undo steps/,'tooltip names the right-click');
  await undo.scrollIntoViewIfNeeded();await undo.click({button:'right'});
  const menu=p.locator('[data-xwe-undo-steps-menu]');await menu.waitFor({timeout:3000});
  assert.match(await menu.locator('[data-xwe-undo-steps-info]').textContent(),/Kept now: 5 undo/);await p.screenshot({path:process.env.SHOT||require('node:os').tmpdir()+'/undo_steps_menu.png'});
  assert.equal(await menu.locator('[data-xwe-undo-steps="auto"]').getAttribute('aria-checked'),'true','Auto is the default');
  await menu.locator('[data-xwe-undo-steps="2"]').click();await p.waitForTimeout(300);
  assert.equal(await menu.count(),0,'menu closes');assert.equal(await past(),2,'history trimmed to the 2 newest steps');
  assert.equal(await p.evaluate(()=>localStorage.getItem('xensonar.wave.undo-steps.v1')),'2','setting remembered');
  await E(FIND+`ed.doc=globalThis.__XenWaveCoreW01.setSelection(ed.doc,0,ed.doc.frames);ed.runEdit('invert').then(()=>1)`);await p.waitForTimeout(300);
  assert.equal(await past(),2,'a new edit keeps the limit');
  assert.equal(await redo.isDisabled(),true,'Redo is disabled here (nothing undone)');await redo.click({button:'right',force:true});await menu.waitFor({timeout:3000});
  assert.equal(await menu.locator('[data-xwe-undo-steps="2"]').getAttribute('aria-checked'),'true','the chosen count is checked (also from Redo)');
  await menu.locator('[data-xwe-undo-steps="auto"]').click();await p.waitForTimeout(300);
  assert.equal(await p.evaluate(()=>localStorage.getItem('xensonar.wave.undo-steps.v1')),null,'Auto clears the setting');
  for(let k=0;k<3;k++)await E(FIND+`ed.doc=globalThis.__XenWaveCoreW01.setSelection(ed.doc,0,ed.doc.frames);ed.runEdit('reverse').then(()=>1)`);
  await p.waitForTimeout(300);assert.equal(await past(),5,'Auto keeps more steps again');
  assert.deepEqual(errs,[]);console.log('PASS UNDO-STEPS-01 right-click on Undo/Redo: menu + tooltip note, count trims history (newest kept), remembered, holds for new edits, Auto restores');
  await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
