'use strict';
// FS-EXIT-01 (real app): there is always a way out of fullscreen.
//  - Page fullscreen (header button): the exit button lives in document.body on top of everything and is hit-testable in every
//    room; it leaves fullscreen, and so does Esc (also handled by the page, not only by the browser).
//  - Browser fullscreen (F11; a page cannot leave it): the button no longer offers a second fullscreen, it says which key ends it.
// Usage: node tests/e2e/fullscreen_exit.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch();const errs=[];
 // a window smaller than the screen = a normal browser window
 let p=await(await b.newContext({viewport:{width:1440,height:900},screen:{width:1920,height:1080}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(1500);
 const fs=()=>p.locator('[data-xen-fullscreen]');const state=()=>fs().getAttribute('data-xen-fullscreen');const inFs=()=>p.evaluate(()=>!!document.fullscreenElement);
 assert.equal(await state(),'off');
 await fs().click();await p.waitForFunction(()=>!!document.fullscreenElement);await p.waitForTimeout(300);
 assert.equal(await state(),'page');assert.equal(await p.evaluate(()=>document.querySelector('[data-xen-fullscreen]').parentElement===document.body),true,'exit button rendered into body');
 for(const room of ['MATERIAL FORGE','NODAL CENTER','PSY LAB','MULTITRACK','LIVE ROOM']){
  await p.evaluate(t=>[...document.querySelectorAll('header button')].find(b=>b.innerText.includes(t))?.click(),room);await p.waitForTimeout(1800);
  const hit=await p.evaluate(()=>{const b=document.querySelector('[data-xen-fullscreen]'),r=b.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.width>20&&r.y>=0&&r.y<60&&(t===b||b.contains(t))});
  assert.ok(hit,room+': the exit button is visible and on top');assert.ok(await inFs(),room+': still fullscreen');
 }
 await fs().click();await p.waitForFunction(()=>!document.fullscreenElement,null,{timeout:3000});assert.equal(await state(),'off','the button leaves fullscreen');
 await fs().click();await p.waitForFunction(()=>!!document.fullscreenElement);await p.keyboard.press('Escape');
 await p.waitForFunction(()=>!document.fullscreenElement,null,{timeout:3000});assert.equal(await state(),'off','Esc leaves fullscreen');
 // a window as large as the screen without toolbars = browser fullscreen (F11)
 p=await(await b.newContext({viewport:{width:1440,height:900},screen:{width:1440,height:900}})).newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(3500);
 assert.equal(await state(),'browser','browser fullscreen is recognised');
 assert.match(await fs().getAttribute('title'),/F11|Ctrl\+Cmd\+F/,'the tooltip names the key');
 await fs().click();await p.waitForTimeout(300);assert.equal(await inFs(),false,'no second (page) fullscreen on top');
 const hint=p.locator('[data-xen-fullscreen-hint]');assert.match(await hint.innerText(),/Press (F11|Ctrl\+Cmd\+F)/);
 await hint.getByRole('button',{name:'OK'}).click();assert.equal(await hint.count(),0);
 assert.deepEqual(errs,[]);console.log('PASS FS-EXIT-01 page fullscreen: exit button on top in every room, button and Esc leave it; browser fullscreen: recognised, key named');
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
