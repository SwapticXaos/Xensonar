'use strict';
// FILL-ONSET-01 (real app): a One-Shot Fill is a rhythm event. It fires on the PRESS (pointerdown), not on release;
// it starts at the live context's current time (no added offset); release does not fire it a second time;
// right-click still opens the settings, a non-pointer activation still triggers; a library invalidation re-renders the
// assigned Fills at once, so the next press finds a ready variant instead of silence.
// Usage: node tests/e2e/fill_onset.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const p=await(await b.newContext({viewport:{width:1500,height:1000}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+html);
 await p.waitForFunction(()=>window.__xenProbe&&__xenProbe.bridge.available(),null,{timeout:60000});
 await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(1200);
 const E=x=>p.evaluate(s=>window.__xenProbe.draw.evalInBundle(s),x);
 const sid=await E(`(()=>{const s=__XenMetaSessions.snapshot();return s.activePalette?.id??s.loadedId??null})()`);
 assert.equal(await E(`__XenOneShotAssignments.assign(${JSON.stringify(sid)},{kind:'material',id:__XenStarterDemoIds[0],name:'Onset'})`),true);
 const btn=p.locator('.xen-fill-onebar-source').first();await btn.waitFor({timeout:5000});
 const ready=()=>E(`__XenOneShotAudio.prepared().some(r=>r.status==='ready'&&r.key.startsWith('material|'))`);
 const waitReady=async(ms=20000)=>{const t0=Date.now();while(Date.now()-t0<ms){if(await ready())return true;await p.waitForTimeout(150)}return false};
 // hover the rack: the assigned Fill is rendered before the hand reaches the button
 await p.locator('.xen-fill-live-grid').hover();
 assert.ok(await waitReady(),'hover prepares the Fill');
 await p.waitForTimeout(1500);if(!(await ready())){await p.locator('.xen-fill-live-grid').hover();assert.ok(await waitReady(),'ready after starter registration')}
 await p.evaluate(()=>{window.__fillStarts=[];window.addEventListener('xensonar:one-shot-fill-started',e=>window.__fillStarts.push({t:performance.now(),start:e.detail.start}))});
 const starts=()=>p.evaluate(()=>window.__fillStarts.length);
 // press: fires on mouse DOWN, before release
 const bb=await btn.boundingBox();await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);
 await p.mouse.down();await p.waitForTimeout(120);
 assert.equal(await starts(),1,'Fill fires on pointerdown, before release');
 const lag=await E(`(()=>{const s=window.__fillStarts[0];return s.start})()`);
 assert.ok(Number.isFinite(lag),'start time reported');
 await p.mouse.up();await p.waitForTimeout(250);
 assert.equal(await starts(),1,'release does not fire a second time');
 // scheduled at the context's current time: measure on a fresh press, synchronously
 const offset=await E(`(()=>{let d=null;const on=e=>{d=e.detail};window.addEventListener('xensonar:one-shot-fill-started',on);
   const b=document.querySelector('.xen-fill-onebar-source');const r=b.getBoundingClientRect();
   const ctxNow=__XenOneShotLivePort.current().ctx.currentTime;
   b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1,clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerType:'mouse',isPrimary:true}));
   window.removeEventListener('xensonar:one-shot-fill-started',on);return d?d.start-ctxNow:null})()`);
 assert.ok(offset!==null,'synchronous trigger inside the pointerdown handler');
 assert.ok(Math.abs(offset)<1e-6,'no added scheduling offset (start - currentTime = '+offset+')');
 await p.waitForTimeout(200);const afterSynth=await starts();
 // right-click: settings menu, no sound
 await btn.click({button:'right'});await p.waitForTimeout(200);
 assert.equal(await starts(),afterSynth,'right-click does not trigger');
 assert.ok(await p.locator('.xen-fill-mini-menu').count()>0,'right-click opens the Fill settings');
 await p.keyboard.press('Escape');await p.waitForTimeout(150);
 // non-pointer activation (assistive tech / element.click(), detail 0) still triggers once
 await btn.evaluate(el=>el.click());await p.waitForTimeout(200);
 assert.equal(await starts(),afterSynth+1,'non-pointer activation triggers exactly once');
 // invalidation: the rack re-renders the assigned Fill without a hover
 await p.mouse.move(5,5);
 await E(`(window.dispatchEvent(new CustomEvent('xensonar:material-updated',{detail:{id:'x'}})),true)`);
 assert.equal(await ready(),false,'invalidation drops the stale variant');
 assert.ok(await waitReady(8000),'assigned Fill is rendered again at once after an invalidation');
 assert.deepEqual(errs,[]);
 console.log('PASS fill_onset: pointerdown trigger, zero offset, right-click settings, non-pointer click, re-warm');
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
