'use strict';
// NODAL-SLEEP-01 (real app, Power on): Nodal Sound Design has no Mycelium switch, so the installation must not keep sounding there.
//  - gate open, then Nodal Sound Design: silent, and the old Mycelium voice is not built
//  - the same when leaving in the middle of the gate's opening or closing
//  - back in Art Installation the gate is closed; opening it sounds again
// Usage: node tests/e2e/nodal_sounddesign_silent.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1440,height:1000}})).newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript({path:path.resolve(__dirname,'../../tools/probes/room_activity_instrument.js')});
 await p.goto('file://'+html);await p.waitForFunction(()=>window.__xenProbe&&__xenProbe.bridge.available()&&__xenProbe.bridge.bootDone(),null,{timeout:60000});await p.waitForTimeout(1200);
 await p.evaluate(()=>__xenProbe.bridge.patch({drumActive:false,bassActive:false}));
 await p.getByRole('button',{name:'Power',exact:true}).click();await p.waitForTimeout(1500);
 await p.evaluate(()=>[...document.querySelectorAll('header button')].find(x=>/NODAL/.test(x.innerText)).click());await p.waitForTimeout(1500);
 const seal=p.locator('[data-nodal-gate-seal]'),gate=p.locator('[data-nodal-gate]'),toggle=p.locator('[data-installation-sound-toggle]');
 const mode=n=>p.getByRole('button',{name:n,exact:true}).first().click();
 const peak=async n=>{let m=0;for(let i=0;i<n;i++){await p.waitForTimeout(150);m=Math.max(m,...(await p.evaluate(()=>__probe.rms())).map(x=>x.rms))}return m};
 const asleep=async when=>{await p.waitForTimeout(1200);const m=await peak(12);assert.ok(m<.002,when+': silent in Nodal Sound Design, level '+m);
  await mode('Art Installation');await p.waitForTimeout(700);assert.equal(await gate.getAttribute('data-nodal-gate'),'closed',when+': the gate is closed on return');assert.equal(await toggle.getAttribute('aria-pressed'),'false')};
 const open=async()=>{await seal.click();await p.waitForTimeout(5200);assert.equal(await toggle.getAttribute('aria-pressed'),'true');const m=await peak(10);assert.ok(m>.01,'the open installation sounds: '+m)};
 await open();await mode('Nodal Sound Design');await asleep('gate open');
 await seal.click();await p.waitForTimeout(300);await mode('Nodal Sound Design');await p.waitForTimeout(2500);await asleep('seal just turned');
 await seal.click();await p.waitForTimeout(2300);await mode('Nodal Sound Design');await p.waitForTimeout(1500);await asleep('gate opening');
 await open();await toggle.click();await p.waitForTimeout(600);await mode('Nodal Sound Design');await p.waitForTimeout(3000);await asleep('gate closing');
 await open();assert.deepEqual(errors,[]);await b.close();console.log('nodal_sounddesign_silent OK');
})().catch(e=>{console.error(e);process.exit(1)});
