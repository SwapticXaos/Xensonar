'use strict';
// DRUM-ECHO-LANES-01 + DRUM-HALL-01 in the LIVE ROOM (resident drum voices): with only Kick ticked, every kick hit is played once
// into the echo input through its resident voice send, and nothing else; with all ticked there is no selective send.
// A snare with Last Drum Hit · Hall receives its own hall send on the same voice.
// Usage: node tests/e2e/drum_live_echo_hall.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const p=await b.newPage({viewport:{width:1440,height:900}});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(()=>{window.__dg={hits:[],routes:{},on:false};const pm=MessagePort.prototype.postMessage;
  MessagePort.prototype.postMessage=function(m,...r){if(__dg.on&&m&&m.t==='hit')__dg.hits.push({o:m.o,eo:m.eo,ho:m.ho,hg:m.hg,s:m.s});return pm.call(this,m,...r)}});
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2000);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 // Observe the actual host's route allocation without changing its audio graph or scheduling.
 await E(`(()=>{const original=__XenLiveVoiceHost.drums,seen=new WeakSet();__XenLiveVoiceHost.drums=function(...args){
   const h=original.apply(this,args);if(h&&!seen.has(h)){seen.add(h);const output=h.output;h.output=function(key,dest){
     const idx=output.call(this,key,dest);window.__dg.routes[key]=idx;return idx}}
   return h};return 1})()`);
 // beat: kick on 1 and 9, snare on 5 and 13 (with hall on the second snare), hats on the offbeats
 await E(`(()=>{const g=__f52EnsureDrumGrid(__mlSharedDrumMachine.liveEdit?.grid||__mlGridFromSelection(__mlSharedDrumMachine.snapshot));
   for(const l of g.laneOrder)g.laneSteps[l]=g.laneSteps[l].map(()=>0);g.stepPrograms={};
   for(let i=0;i<g.stepCount;i+=16){g.laneSteps.kick[i]=1;g.laneSteps.kick[i+8]=1;g.laneSteps.snare[i+4]=1;g.laneSteps.snare[i+12]=1;for(const k of [2,6,10,14])g.laneSteps.hatClosed[i+k]=.7}
   g.useCustom=true;__f52CommitSharedDrumGrid(g);return 1})()`);
 const run=async(mask,sec=4)=>{await E(`__f48PatchRack({...__f48RackParams,drumEcho:.5,drumEchoLanes:${mask}})`);await p.waitForTimeout(300);
  await p.evaluate(()=>{__dg.hits=[];__dg.on=true});await p.waitForTimeout(sec*1000);return p.evaluate(()=>{__dg.on=false;return {hits:__dg.hits,routes:{...__dg.routes}}})};
 await E(`__NodalBallGrid.update({drumActive:true})`);await p.waitForTimeout(3500);
 const all=await run(4095);
 const kick=await run(1);
 const dry=(run)=>{assert.ok(run.hits.length>10,'drums are playing live');
   assert.equal(new Set(run.hits.map(h=>h.o+':'+h.s)).size,run.hits.length,'one resident voice per dry hit');
   assert.ok(run.hits.every(h=>Object.entries(run.routes).some(([k,v])=>k.startsWith('lane:')&&v===h.o)),'dry hit routes');};
 dry(all);dry(kick);
 assert.ok(all.hits.every(h=>h.eo<0&&h.ho<0),'no selective sends with all lanes ticked');
 const echo=kick.hits.filter(h=>h.eo>=0);
 assert.ok(Number.isInteger(kick.routes['lane:kick'])&&echo.length>0,'kick and echo routes');
 assert.ok(kick.hits.every(h=>h.o===kick.routes['lane:kick']?h.eo===kick.routes.echo:h.eo<0),'every kick, no other lane, feeds echo');
 assert.ok(echo.every(h=>h.eo!==h.o&&h.ho<0),'dedicated echo send without hall');
 const ratio=echo.length/(kick.hits.length+echo.length);
 assert.ok(ratio>.12&&ratio<.32,'echo send cadence: '+ratio);
 // hall on every second snare
 await E(`(()=>{const g=__f52EnsureDrumGrid(__mlSharedDrumMachine.liveEdit.grid);for(let i=12;i<g.stepCount;i+=16)__f52PatchDrumHit('snare',i,'hall',.8);return 1})()`);
 await p.waitForTimeout(600);
 const hall=await run(4095);
 dry(hall);
 const sent=hall.hits.filter(h=>h.ho>=0);
 assert.ok(sent.length>0&&Number.isInteger(hall.routes['lane:snare']),'snare and hall routes');
 assert.ok(hall.hits.every(h=>h.eo<0),'no selective echo with all ticked');
 assert.ok(sent.every(h=>h.o===hall.routes['lane:snare']&&h.ho===hall.routes.hall&&h.ho!==h.o&&Math.abs(h.hg-.8)<.001),'only programmed snare feeds dedicated hall at requested gain');
 const hr=sent.length/(hall.hits.length+sent.length);
 assert.ok(hr>.04&&hr<.16,'hall send cadence: '+hr);
 assert.deepEqual(errs,[]);
 console.log('PASS live room: echo sends only for Kick ('+(ratio*100).toFixed(0)+'% of dry + sends), none with all ticked; hall sends for the snare with hall ('+(hr*100).toFixed(0)+'%)');
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
