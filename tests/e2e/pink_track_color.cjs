'use strict';
// PINK-COLOR-01 (real app): once a pink track exists in the Melodic Loop, every further pink send asks for the colour of the
// additional track ("Choose Color for Additional Import Track"). The Import Audio tile always asked (tests/e2e/pink_raw_send.cjs),
// but the SpectralForge quick send "Send to Melodic Loop → Scattered / Fretless Field / Monotone / Raw Audio" placed the track
// in an automatic colour without asking. Here: paint a Carrier figure, send Scattered (first pink track: no question), then
// Scattered again and Raw Audio: each time the dialog appears, and confirming it imports a track of its own in the chosen colour.
// Usage: node tests/e2e/pink_track_color.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path'),os=require('node:os');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1440,height:1000}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(4000);
 const clkX=t=>p.evaluate(t=>{const n=x=>(x||'').replace(/\s+/g,' ').trim();const b=[...document.querySelectorAll('button')].find(b=>b.offsetParent&&(n(b.innerText)===t||n(b.innerText).endsWith(' '+t)));if(b){b.click();return true}return false},t);
 const clkS=t=>p.evaluate(t=>{const n=x=>(x||'').replace(/\s+/g,' ').trim();const b=[...document.querySelectorAll('button')].find(b=>b.offsetParent&&n(b.innerText).startsWith(t));if(b){b.scrollIntoView();b.click()}return !!b},t);
 const forge=async()=>{await clkX('MATERIAL FORGE');await p.waitForTimeout(2500);await clkS('SPECTRALFORGE');await p.waitForTimeout(4000)};
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 const pinkTracks=async()=>JSON.parse(await E(`JSON.stringify(((EQ()?.loopComposer?.tracks)||[]).filter(t=>/^(material-base|carrier-integral-pink):/.test(t.id)).map(t=>t.color))`));
 await forge();
 const cv=p.locator('[data-forge-carrier-canvas]');await cv.scrollIntoViewIfNeeded();const bb=await cv.boundingBox();
 for(let k=0;k<3;k++){await p.mouse.move(bb.x+bb.width*.1,bb.y+bb.height*(.3+k*.15));await p.mouse.down();for(let i=1;i<=40;i++)await p.mouse.move(bb.x+bb.width*(.1+.8*i/40),bb.y+bb.height*(.3+k*.15+.08*Math.sin(i/5)),{steps:1});await p.mouse.up()}
 await p.waitForTimeout(1500);
 const modal=p.locator('[aria-label="Choose Color for Additional Import Track"]');
 const send=async mode=>{const t=p.locator('[data-f318-export-target=pink]');await t.scrollIntoViewIfNeeded();await t.click();await p.waitForTimeout(500);
  const choice=p.locator('[data-forge-send-choice=pink-'+mode+']');assert.equal(await choice.isDisabled(),false,mode+' is available');await choice.click();
  // Raw Audio renders the sound first (several seconds); the send ends in the Melodic Loop or in a failure notice
  await p.waitForFunction(()=>!!document.querySelector('[aria-label="Choose Color for Additional Import Track"]')||document.querySelector('[data-forge-send-feedback]')?.getAttribute('data-forge-send-feedback')==='failed'||!document.querySelector('[data-forge-send-feedback]'),null,{timeout:90000});
  assert.notEqual(await p.evaluate(()=>document.querySelector('[data-forge-send-feedback]')?.getAttribute('data-forge-send-feedback')),'failed',mode+' send did not fail');await p.waitForTimeout(2500)};
 const before=(await pinkTracks()).length;
 await send('scattered');
 assert.equal(await modal.count(),before?1:0,'first send asks only if a pink track already existed');
 if(await modal.count()){await p.getByRole('button',{name:'Import with This Color'}).click();await modal.waitFor({state:'detached',timeout:10000});await p.waitForTimeout(2500)}
 let colors=await pinkTracks();assert.equal(colors.length,before+1,'first send: one pink track more');
 for(const mode of ['scattered','grained']){
  await forge();
  const avail=JSON.parse(await E(`JSON.stringify(__xenSfmlDirectAvailability(pe.getState(),null)[${JSON.stringify(mode)}])`));
  if(!avail.ready){console.log('skip',mode,'(not available here: '+avail.reason+')');continue}
  await send(mode);
  assert.equal(await modal.count(),1,mode+': an additional pink track asks for its colour');
  await p.screenshot({path:process.env.SHOT||os.tmpdir()+'/pink_track_color_'+mode+'.png'});
  await p.getByRole('button',{name:'Import with This Color'}).click();await modal.waitFor({state:'detached',timeout:10000});await p.waitForTimeout(3000);
  const now=await pinkTracks();assert.equal(now.length,colors.length+1,mode+': confirming imports a track of its own');
  assert.equal(new Set(now).size,now.length,mode+': each pink track has its own colour '+JSON.stringify(now));colors=now;
 }
 assert.deepEqual(errs,[]);console.log('PASS PINK-COLOR-01 additional pink tracks from the SpectralForge quick send ask for their colour',JSON.stringify(colors));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
