'use strict';
// ROOM-BOOT-01 + ROOM-AWAY-01 (Chromium): after a reload in the Material Forge the remembered room opens with the
// session's beat (not the default), and a drum edit made outside the Live Room is saved.
// Usage: node tests/e2e/room_boot_away.cjs [html]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{const b=await chromium.launch();const p=await(await b.newContext({viewport:{width:1440,height:1000}})).newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 const st=async()=>JSON.parse(await E(`(()=>{const m=__mlSharedDrumMachine,g=m.liveEdit?.grid||__mlGridFromSelection(m.snapshot);return JSON.stringify({bars:g.bars,on:(g.laneSteps?.kick||[]).map((v,i)=>v?i:-1).filter(i=>i>=0)})})()`));
 await p.goto('file://'+path.resolve(process.argv[2]||'index.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 await E(`(()=>{const m=__mlSharedDrumMachine,g0=m.liveEdit?.grid||__mlGridFromSelection(m.snapshot),g=wg(g0,64,16,g0.segmentMarkers);for(const k of Object.keys(g.laneSteps))g.laneSteps[k]=g.laneSteps[k].map(()=>0);g.laneSteps.kick[528]=1;g.laneSteps.kick[1008]=1;__f52CommitSharedDrumGrid(g);return 1})()`);
 await p.waitForTimeout(4000);
 await p.locator('button',{hasText:'MATERIAL FORGE'}).first().click();await p.waitForTimeout(3000);
 await p.reload();await p.waitForTimeout(5000);
 assert.equal(await E('String(__XenMainRoomSessionBridge.available())'),'false','back in the Forge after the reload');
 assert.deepEqual(await st(),{bars:64,on:[528,1008]},'the Forge shows the session beat after a reload');
 await E(`(()=>{const m=__mlSharedDrumMachine,g=JSON.parse(JSON.stringify(m.liveEdit.grid));g.laneSteps.kick[16]=1;__f52CommitSharedDrumGrid(g);return 1})()`);
 await p.waitForTimeout(4000);
 assert.equal(await E('__XenMetaSessions.snapshot().error||""'),'','the Working Session saves while the Live Room is closed');
 await p.reload();await p.waitForTimeout(5000);
 assert.deepEqual(await st(),{bars:64,on:[16,528,1008]},'the edit made in the Forge survives a reload');
 assert.deepEqual(errors,[]);console.log('PASS ROOM-BOOT-01/ROOM-AWAY-01 session beat in the remembered room, Forge edits saved');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
