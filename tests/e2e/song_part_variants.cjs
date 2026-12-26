'use strict';
// SONG-PART-VARIANTS-01 (real app): a changed return shows as A2′ with its reason, an uncertain one carries a "?". The menu offers
// the readings; the choice survives a reload, reordering keeps the reference, and the ′ travels to the Multitrack and back.
// Usage: node tests/e2e/song_part_variants.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {variantSong,SR}=require('../helpers/variant_song.cjs'),{wav}=require('../helpers/analysis_synth.cjs');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-variant-'));
const file=path.join(dir,'variants.wav');fs.writeFileSync(file,wav(variantSong(),SR));
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const ctx=await b.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:process.env.SHOT?2:1});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 const parts=p.locator('[data-xwe-song-part]'),menu=p.locator('[data-xwe-song-menu]'),names=()=>parts.evaluateAll(n=>n.map(x=>[...x.childNodes].filter(c=>c.nodeType===3).map(c=>c.data).join('')+(x.querySelector('[data-xwe-song-unsure]')?'?':'')).join(' '));
 const done=()=>p.waitForFunction(()=>document.querySelector('[data-xwe-song-parts]')?.getAttribute('data-xwe-song-parts')==='done'&&document.querySelector('[data-xwe-song-part]'),null,{timeout:60000});
 const boot=async first=>{await p.goto('file://'+html);await p.waitForTimeout(3500);
  if(!await p.locator('[data-xen-power-button]').count()){await p.getByText('LIVE ROOM',{exact:true}).first().click();await p.waitForTimeout(1200)}
  await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
  await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
  await p.getByText('Import Audio').first().click();await p.waitForTimeout(2500);
  await p.locator('input[type=file][accept^="audio/"]').setInputFiles(file);await p.getByRole('button',{name:'Wave Editor'}).first().waitFor({timeout:60000});
  if(first)await p.locator('[data-xwe-song-start]').click();await done();
  await p.evaluate(()=>document.querySelector('[data-xwe-song-parts]').parentElement.scrollIntoView({block:'start'}));await p.waitForTimeout(300)};
 const openMenu=async i=>{await parts.nth(i).click({button:'right',position:{x:8,y:8}});await menu.waitFor()};
 await boot(true);assert.equal(await names(),'A1 B1 A2′ C B2′?');
 assert.match(await parts.nth(2).getAttribute('title'),/variant of A1: same chords, \+2 semitones/);
 assert.match(await parts.nth(4).getAttribute('title'),/variant of B1: similar sound, different chords \(uncertain\)/);
 // the "?" opens the choice
 await p.locator('[data-xwe-song-unsure]').click();await menu.waitFor();assert.match(await menu.locator('[data-xwe-song-relation]').innerText(),/^Variant of B1: similar sound/);
 if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
 await menu.locator('[data-xwe-song-action="reading-variant"]').click();await p.waitForTimeout(300);assert.equal(await names(),'A1 B1 A2′ C B2′','confirmed: no "?"');
 await boot(false);assert.equal(await names(),'A1 B1 A2′ C B2′','the choice after a reload');
 // to the Multitrack and back
 await p.evaluate(async()=>{const w=globalThis.__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return w.getEditor(c)?.doc?.frames>0}catch{return false}});await w.getEditor(c).sendToMultitrack()});
 await p.evaluate(()=>[...document.querySelectorAll('header button, button')].find(x=>/MULTITRACK/.test(x.innerText)&&x.offsetParent).click());await p.waitForSelector('[data-xmt-tempo]',{timeout:30000});
 const clip=p.locator('.xmt .clip').filter({has:p.locator('[data-xmt-songparts]')}).first();await clip.waitFor({timeout:30000});
 assert.equal(await clip.locator('[data-xmt-songparts]').getAttribute('data-xmt-songparts'),'A1 B1 A2′ C B2′');
 await clip.click({button:'right',position:{x:40,y:8}});await p.locator('.xmt-menu button',{hasText:'Open in WAV Editor'}).click();
 await p.waitForFunction(()=>/Multitrack edit/.test(document.querySelector('[data-xwe-song-parts]')?.parentElement.innerText||''),null,{timeout:60000});await done();await p.waitForTimeout(500);
 assert.equal(await names(),'A1 B1 A2′ C B2′','back in the Wave Editor');
 // one click makes the part its own; "same" removes the ′
 await boot(false);await openMenu(4);await menu.locator('[data-xwe-song-action="reading-own"]').click();await p.waitForTimeout(300);assert.equal(await names(),'A1 B A2′ C D');
 // drag the variant in front of its reference: the audio moves, the reference stays right; undo brings both back
 {const a=await parts.nth(2).boundingBox(),z=await parts.nth(0).boundingBox(),y=a.y+a.height/2;await p.mouse.move(a.x+a.width/2,y);await p.mouse.down();await p.mouse.move(z.x+z.width/2,y,{steps:8});await p.mouse.move(z.x+4,y,{steps:4});await p.mouse.up()}
 await p.waitForFunction(()=>document.querySelector('[data-xwe-song-part]')?.textContent.startsWith('A1′'),null,{timeout:20000});assert.equal(await names(),'A1′ A2 B C D');
 assert.match(await parts.nth(0).getAttribute('title'),/variant of A2: same chords, \+2 semitones/);
 await p.locator('[data-xwe-song-undo]').click();await p.waitForFunction(()=>document.querySelector('[data-xwe-song-part]')?.textContent.startsWith('A1')&&!document.querySelector('[data-xwe-song-part]').textContent.startsWith('A1′'),null,{timeout:20000});assert.equal(await names(),'A1 B A2′ C D','undo');
 await openMenu(2);await menu.locator('[data-xwe-song-action="reading-same"]').click();await p.waitForTimeout(300);assert.equal(await names(),'A1 B A2 C D');
 assert.deepEqual(errors,[]);console.log('PASS SONG-PART-VARIANTS-01');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
