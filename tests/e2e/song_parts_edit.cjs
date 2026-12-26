'use strict';
// SONG-PARTS-EDIT-01 + TAKT-POPUP-02 (real app): the parts are a working copy – split, drag a boundary (snapped to the bar),
// the copy survives a reload of the app, reset returns to the analysis. The Taktometer menu stays fully visible (fixed layer,
// not covered, follows scrolling); "Fit" inside a part changes nothing; the purple mask snaps to bar lines while dragged.
// Usage: node tests/e2e/song_parts_edit.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {song,SR}=require('../helpers/meter_synth.cjs'),{wav}=require('../helpers/analysis_synth.cjs');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-edit-'));
const T={A:{},B:{root:73.4,chord:[1,1.2,1.5,1.8],chordHz:293.7,hats:false,lead:660},C:{root:41.2,chord:[1,1.335],chordHz:164.8,lead:0}};
const file=path.join(dir,'abacb_edit.wav');fs.writeFileSync(file,wav(song({bpm:120,S:4,sections:[...'ABACB'].map(k=>({bars:8,...T[k]}))}).samples,SR));
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const boot=async(stored=false)=>{await p.goto('file://'+html);await p.waitForTimeout(3500);
  // The app restores the last room (xensonar.ui.active-room.v1); Power lives in the Live Room.
  if(!await p.locator('[data-xen-power-button]').count()){await p.getByText('LIVE ROOM',{exact:true}).first().click();await p.waitForTimeout(1200);}
  await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
  await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
  await p.getByText('Import Audio').first().click();await p.waitForTimeout(2500);
  await p.locator('input[type=file][accept^="audio/"]').setInputFiles(file);await p.getByRole('button',{name:'Wave Editor'}).first().waitFor({timeout:60000});
  // first upload: the strip waits for a click; after a reload the stored analysis is there at once (no click, no worker)
  await p.waitForFunction(()=>/ready|done/.test(document.querySelector('[data-xwe-song-parts]')?.getAttribute('data-xwe-song-parts')||''),null,{timeout:20000});
  const st=await p.locator('[data-xwe-song-parts]').getAttribute('data-xwe-song-parts');assert.equal(st,stored?'done':'ready','stored analysis '+(stored?'restored':'absent')+' on upload');
  if(!stored)await p.locator('[data-xwe-song-start]').click();
  await p.waitForFunction(()=>document.querySelector('[data-xwe-song-parts]')?.getAttribute('data-xwe-song-parts')==='done',null,{timeout:60000});
  await p.waitForFunction(()=>document.querySelectorAll('[data-xwe-song-part]').length>0,null,{timeout:30000});
  await p.evaluate(()=>document.querySelector('[data-xwe-song-parts]').parentElement.scrollIntoView({block:'start'}));await p.waitForTimeout(300)};
 await boot();
 const parts=p.locator('[data-xwe-song-part]'),labels=()=>parts.evaluateAll(n=>n.map(x=>x.dataset.xweSongPart).join('')),strip=p.locator('.xwe-song-strip');
 assert.equal(await labels(),'ABACB');assert.equal(await p.locator('[data-xwe-snap]').inputValue(),'bar');
 const sb=await strip.boundingBox(),X=t=>sb.x+sb.width*t/80,Y=sb.y+sb.height/2;
 // split B (16–32 s) at 23.4 s -> snapped to the bar at 24 s
 await p.mouse.click(X(23.4),Y,{button:'right'});const menu=p.locator('[data-xwe-song-menu]');await menu.waitFor();
 assert.match(await menu.innerText(),/Split here at 0:24 \(snapped to bar\)/);await menu.locator('[data-xwe-song-action="split"]').click();await p.waitForTimeout(300);
 assert.equal(await labels(),'ABDACB','B is split into B and a new letter');assert.equal(await p.locator('.xwe-song-edited').count(),1,'working copy badge');
 // drag the boundary A|B from 16 s to 19.3 s -> snapped to 20 s
 const hb=await p.locator('[data-xwe-song-handle="1"]').boundingBox();await p.mouse.move(hb.x+hb.width/2,Y);await p.mouse.down();await p.mouse.move(X(18),Y,{steps:4});await p.mouse.move(X(19.3),Y,{steps:4});await p.mouse.up();await p.waitForTimeout(300);
 await parts.first().click();await p.waitForTimeout(300);let cap=await p.locator('[data-xwe-song-caption]').innerText();
 assert.match(cap,/^A1? · 0:00–0:20 · 10 bars × 4 = 40 counts · 1(19|20)\.\d\d BPM · edited/,cap);
 assert.match(await parts.nth(3).getAttribute('title'),/ · 2 bars shorter than A1 · /,'the return says how it differs from the part it refers to');
 // the working copy survives a reload of the whole app
 await boot(true);await p.waitForFunction(()=>[...document.querySelectorAll('[data-xwe-song-part]')].map(x=>x.dataset.xweSongPart).join('')==='ABDACB',null,{timeout:15000}).catch(()=>{});assert.equal(await labels(),'ABDACB','edits restored after reload');assert.equal(await p.locator('.xwe-song-edited').count(),1);
 await parts.first().click();await p.waitForTimeout(300);assert.match(await p.locator('[data-xwe-song-caption]').innerText(),/^A1? · 0:00–0:20 · 10 bars/);
 // ---- Taktometer menu: fixed layer, fully visible, not covered, follows scrolling ----
 const meter=p.locator('[data-xen-bar-meter]');await meter.scrollIntoViewIfNeeded();let mb=await meter.boundingBox();await p.mouse.click(mb.x+mb.width*.97,mb.y+mb.height/2,{button:'right'});
 const pop=p.locator('[data-xwe-meter-menu]');await pop.waitFor();await pop.locator('[data-xwe-meter-action="analyze"]').click();await pop.locator('[data-xwe-meter-result]').waitFor();await p.waitForTimeout(200);
 const visible=()=>p.evaluate(()=>{const el=document.querySelector('[data-xwe-meter-menu]');const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
  const probe=(x,y)=>{const t=document.elementFromPoint(x,y);return !!t&&el.contains(t)};
  return {fixed:cs.position==='fixed',inView:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,onTop:probe(r.left+r.width/2,r.bottom-6)&&probe(r.right-12,r.top+12),scrolls:el.scrollHeight<=el.clientHeight+1||cs.overflowY==='auto'}});
 let v=await visible();assert.ok(v.fixed&&v.inView&&v.onTop&&v.scrolls,'menu fully visible and on top: '+JSON.stringify(v));
 await p.mouse.wheel(0,250);await p.waitForTimeout(400);if(await pop.count()){v=await visible();assert.ok(v.inView&&v.onTop,'after scrolling: '+JSON.stringify(v))}
 // ---- Fit inside the part: the target is the part itself -> nothing changes ----
 if(!(await pop.count())){await meter.scrollIntoViewIfNeeded();mb=await meter.boundingBox();await p.mouse.click(mb.x+mb.width*.5,mb.y+mb.height/2,{button:'right'});await pop.waitFor()}
 const fit=pop.locator('[data-xwe-meter-action="fit"]');assert.match(await fit.innerText(),/Fit mask to 40 counts ≈ 20\.0 s/);await fit.click();await p.waitForTimeout(400);
 assert.match(await pop.locator('[role=status]').innerText(),/Mask already fits: (19|20)\.\d+ s = 40 counts \(10 × 4\)/);await p.keyboard.press('Escape');
 // ---- the purple mask snaps to bar lines while its end is dragged ----
 const det=p.locator('canvas[height="124"]').first();await det.scrollIntoViewIfNeeded();const db=await det.boundingBox();
 const fine=async()=>(await p.evaluate(()=>{const d=[...document.querySelectorAll('div')].find(d=>d.textContent==='Fine Selection');return d.nextElementSibling.textContent})).match(/[\d.]+/g).map(Number);
 const view=async()=>(await p.evaluate(()=>{const d=[...document.querySelectorAll('div')].find(d=>d.textContent==='Viewport');return d.nextElementSibling.textContent})).match(/[\d.]+/g).map(Number);
 const [s0,e0]=await fine(),[v0,v1]=await view(),xAt=t=>db.x+db.width*(t-v0)/(v1-v0);
 await p.mouse.move(xAt(e0)-1,db.y+db.height/2);await p.mouse.down();await p.mouse.move(xAt(e0-2),db.y+db.height/2,{steps:6});await p.mouse.move(xAt(e0-6.7),db.y+db.height/2,{steps:6});await p.mouse.up();await p.waitForTimeout(300);
 const [s1,e1]=await fine();assert.ok(Math.abs(s1-s0)<.02,'start unchanged '+s0+' → '+s1);assert.ok(e1<e0-1,'end moved '+e0+' → '+e1);assert.ok(Math.abs(e1/2-Math.round(e1/2))<.02,'end on a bar line (2 s grid): '+e1);
 // TAKT-SNAP-01: with snap Bar the Taktometer COUNTS the shorter mask (10 bars → fewer bars, tempo stays); Off would stretch the 10 bars
 const takt=async()=>{await meter.scrollIntoViewIfNeeded();const m=await meter.boundingBox();await p.mouse.click(m.x+m.width*.5,m.y+m.height/2,{button:'right'});await pop.waitFor();
  const v=await pop.locator('input[aria-label="Number of Bars"]').inputValue();await p.keyboard.press('Escape');await p.waitForTimeout(150);return v};
 assert.equal(await takt(),String(Math.round((e1-s1)/2)),'snap Bar: the Taktometer counts '+Math.round((e1-s1)/2)+' bars for '+(e1-s1).toFixed(2)+' s');
 await p.locator('[data-xwe-snap]').selectOption('off');await det.scrollIntoViewIfNeeded();const db2=await det.boundingBox(),[w0,w1]=await view(),xAt2=t=>db2.x+db2.width*(t-w0)/(w1-w0);
 const bOff=await takt();await p.mouse.move(xAt2(e1)-1,db2.y+db2.height/2);await p.mouse.down();await p.mouse.move(xAt2(e1-1.3),db2.y+db2.height/2,{steps:6});await p.mouse.up();await p.waitForTimeout(300);
 assert.equal(await takt(),bOff,'snap Off: the bar count stays and stretches over the mask');await p.locator('[data-xwe-snap]').selectOption('bar');
 // ---- sections by mouse: "here" marker, Shift + click, drag a section boundary, double click removes; every 2 bars; by analysis ----
 await p.evaluate(()=>document.querySelector('[data-xwe-song-parts]').parentElement.scrollIntoView({block:'start'}));await p.waitForTimeout(200);
 let sb3=await strip.boundingBox();const X3=t=>sb3.x+sb3.width*t/80,Y3=sb3.y+sb3.height*.3;
 await p.mouse.click(X3(37.1),Y3,{button:'right'});await menu.waitFor();assert.equal(await p.locator('[data-xwe-song-here]').count(),1,'the menu shows where "here" is');
 assert.match(await p.locator('[data-xwe-song-here]').innerText(),/^A\d? · bar \d+ · 0:3\d$/,'the marker names the bar that will be cut');await menu.locator('[data-xwe-song-num="every"]').fill('2');await menu.locator('[data-xwe-song-action="every"]').click();await p.waitForTimeout(300);
 const secs=()=>p.locator('[data-xwe-song-sub]').evaluateAll(n=>n.map(x=>x.dataset.xweSongSub).join(' '));
 assert.match(await secs(),/A\d?a A\d?b A\d?c A\d?d/,'part A (32–40 s) in sections of 2 bars (SONG-PART-TAGS-01: sections a, b, c …)');
 // free numbers: every 3.5 bars (= 14 segments = 7 s) and evenly into 7 sections, typed into the fields of part A (0–20 s, 10 bars)
 const cutsBefore20=()=>p.locator('[data-xwe-song-cut]').evaluateAll(n=>n.map(x=>(x.getAttribute('aria-label').match(/at (\d+):(\d+)$/)||[]).slice(1).map(Number)).map(([m,s])=>m*60+s).filter(t=>t<20));
 await p.mouse.click(X3(5),Y3,{button:'right'});await menu.waitFor();await menu.locator('[data-xwe-song-num="every"]').fill('3.5');await menu.locator('[data-xwe-song-num="every"]').press('Enter');await p.waitForTimeout(300);
 assert.deepEqual(await cutsBefore20(),[7,14],'every 3.5 bars in A: 0:07, 0:14');
 await p.mouse.click(X3(5),Y3,{button:'right'});await menu.waitFor();assert.equal(await menu.locator('[data-xwe-song-num="every"]').inputValue(),'3.5','the last number is kept');
 await menu.locator('[data-xwe-song-num="even"]').fill('7');await menu.locator('[data-xwe-song-action="even"]').click();await p.waitForTimeout(300);
 assert.equal((await cutsBefore20()).length,6,'evenly into 7: 6 boundaries');
 await p.mouse.click(X3(5),Y3,{button:'right'});await menu.waitFor();await menu.locator('[data-xwe-song-action="clear-sections"]').click();await p.waitForTimeout(200);
 // Subdivide at bar: choose the bar number of the part (here bar 3 of part D at 24–32 s = 28 s) and add it
 await p.mouse.click(X3(26),Y3,{button:'right'});await menu.waitFor();const barSel=menu.locator('[data-xwe-song-bar]');
 await barSel.click();assert.ok(await menu.locator('[data-xwe-song-barpick]').count()>=3,'the bar picker opens');await menu.locator('[data-xwe-song-barpick="3"]').click();
 assert.match(await p.locator('[data-xwe-song-here]').innerText(),/bar 3 · 0:28/);assert.match(await p.locator('[data-xwe-song-caption]').innerText(),/Bar 3 of D at 0:28/);await menu.locator('[data-xwe-song-action="subdivide-bar"]').click();await p.waitForTimeout(300);
 assert.match(await secs(),/D\d?a D\d?b/,'part D got a section at bar 3');await p.mouse.click(X3(29),Y3,{button:'right'});await menu.waitFor();await menu.locator('[data-xwe-song-action="clear-sections"]').click();await p.waitForTimeout(200);
 await p.keyboard.down('Shift');await p.mouse.click(X3(27.1),Y3);await p.keyboard.up('Shift');await p.waitForTimeout(300);
 assert.match(await p.locator('[data-xwe-song-caption]').innerText(),/Section boundary set in D at 0:28/);
 const cut=p.locator('[data-xwe-song-cut="Db"],[data-xwe-song-cut="D1b"]');const cb=await cut.boundingBox();await p.mouse.move(cb.x+cb.width/2,cb.y+cb.height/2);await p.mouse.down();await p.mouse.move(X3(29),cb.y+cb.height/2,{steps:4});await p.mouse.move(X3(29.8),cb.y+cb.height/2,{steps:4});await p.mouse.up();await p.waitForTimeout(300);
 assert.match(await cut.getAttribute('aria-label'),/at 0:30/,'dragged section boundary snapped to the bar at 30 s');
 await cut.dblclick();await p.waitForTimeout(300);assert.equal(await p.locator('[data-xwe-song-cut="Db"],[data-xwe-song-cut="D1b"]').count(),0,'double click removed it');
 sb3=await strip.boundingBox();await p.mouse.click(X3(8),Y3,{button:'right'});await menu.waitFor();await menu.locator('[data-xwe-song-action="subdivide-analysis"]').click();
 await p.waitForFunction(()=>/sections found|no clear inner sections|failed/.test(document.querySelector('[data-xwe-song-caption]')?.textContent||''),null,{timeout:60000});
 assert.doesNotMatch(await p.locator('[data-xwe-song-caption]').innerText(),/failed/);
 // ---- PART-NAMES-01: name and colour of a kind: both B parts are "Chorus" in the chosen colour ----
 {await p.evaluate(()=>document.querySelector('[data-xwe-song-parts]').parentElement.scrollIntoView({block:'start'}));await p.waitForTimeout(200);const sb4=await strip.boundingBox();
  const bAt=await p.locator('[data-xwe-song-part="B"]').first().boundingBox();await p.mouse.click(bAt.x+bAt.width/2,bAt.y+bAt.height*.3,{button:'right'});await menu.waitFor();
  await menu.locator('[data-xwe-song-name="B"]').fill('Chorus');await menu.locator('[data-xwe-song-name="B"]').press('Enter');await p.waitForTimeout(300);
  const bs=p.locator('[data-xwe-song-part="B"]');assert.ok((await bs.count())>=2);for(const t of await bs.allInnerTexts())assert.match(t,/^Chorus/,'every B reads Chorus: '+t);
  assert.match(await p.locator('[data-xwe-song-caption]').innerText(),/All B parts are now called "Chorus"/);
  await p.mouse.click(bAt.x+bAt.width/2,bAt.y+bAt.height*.3,{button:'right'});await menu.waitFor();assert.match(await menu.locator('.xwe-song-menu-title').innerText(),/^Part Chorus( \d+)? \(B\)/);
  // the colour swatches became a colour rack with a free colour input (UI-COLOR rack); set that input like a user pick
  await menu.locator('[data-xwe-song-colour-free]').evaluate(el=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'#94a3b8');el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))});await p.waitForTimeout(300);
  for(const c of await bs.evaluateAll(n=>n.map(x=>getComputedStyle(x).backgroundColor)))assert.equal(c,'rgb(148, 163, 184)','every B in the new colour');
  if(!(await menu.isVisible())){await p.mouse.click(bAt.x+bAt.width/2,bAt.y+bAt.height*.3,{button:'right'});await menu.waitFor()}// the colour rack keeps the menu open
  await menu.locator('[data-xwe-song-action="kind-reset"]').click();await p.waitForTimeout(300);
  for(const t of await bs.allInnerTexts())assert.match(t,/^B/,'reset: the letter again')}
 // ---- reset to the analysis ----
 await p.evaluate(()=>document.querySelector('[data-xwe-song-parts]').parentElement.scrollIntoView({block:'start'}));await p.waitForTimeout(200);
 const sb2=await strip.boundingBox();await p.mouse.click(sb2.x+sb2.width*.1,sb2.y+sb2.height/2,{button:'right'});await menu.waitFor();await menu.locator('[data-xwe-song-action="reset"]').click();await p.waitForTimeout(300);
 assert.equal(await labels(),'ABACB');assert.equal(await p.locator('.xwe-song-edited').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS SONG-PARTS-EDIT-01 split · drag boundary (bar snap) · persists over reload · sections (every 2 bars, Shift+click, drag, double click, by analysis) · reset; Taktometer menu fixed+visible; Fit in part = no change; mask end snapped to '+e1+' s');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
