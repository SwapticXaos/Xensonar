'use strict';
// SILENT-ANSWERS-01 (real app): what used to happen without a word now answers, and an unknown grid no longer poses as 12-EDO.
//  1. a composer without a grid name gets the name its stored lines lie on, or "unknown"; lines and name always agree
//  2. Melodic Loop on a grid that is not in the library: a new Hz base transposes the stored pitches and keeps the grid
//     On a known grid a new Hz base keeps the chosen mode (it used to fall back to Chromatic)
//  3. __XenSendToWaveEditor.navigate answers; keeping the room during a recording is reported at once, nothing is sent
//  4. Meta: Edit on a drum the drum editor does not open says so and stays; the normal Edit still opens the editor
// Usage: node tests/e2e/silent_answers.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1500,height:1000}})).newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+html);await p.waitForFunction(()=>window.__xenProbe&&__xenProbe.bridge.available()&&__xenProbe.bridge.bootDone(),null,{timeout:60000});await p.waitForTimeout(1500);
 const E=c=>p.evaluate(c=>__xenProbe.draw.evalInBundle(c),c);
 const header=t=>p.evaluate(t=>[...document.querySelectorAll('header button')].find(x=>new RegExp(t).test(x.innerText.trim())&&x.offsetParent).click(),t);

 // ---- 1. name and lines ----
 const named=await E(`(()=>{const make=(id,base=220)=>{const c=JSON.parse(JSON.stringify(cR(4)));c.tuning=id;c.baseHz=base;c.repetitionModel=am(id);c.pitchLines=sR(id,base);c.pitchSteps=WS(c.pitchLines,base);return c};
  const strip=(c,...k)=>{for(const x of k)delete c[x];return $n(c)},same=(r)=>JSON.stringify(r.pitchLines.map(l=>l.hz))===JSON.stringify(sR(r.tuning,r.baseHz).map(l=>l.hz));
  const none=strip(make('12edo'),'tuning','repetitionModel','pitchLines','pitchSteps'),out={none:[none.tuning,same(none)]};
  for(const id of ['ji','12edo','19edo','bp','maqam'])out[id]=strip(make(id,id==='19edo'?301.5:220),'tuning','repetitionModel');
  for(const id of Object.keys(out))if(id!=='none')out[id]=[out[id].tuning,out[id].repetitionModel];
  const odd=make('12edo');odd.pitchLines=odd.pitchLines.map((l,i)=>({...l,hz:l.hz*(1+i*.001)}));out.odd=strip(odd,'tuning').tuning;out.kept=$n(make('31edo')).tuning;return out})()`);
 assert.deepEqual(named,{none:['ji',true],ji:['ji','octave'],'12edo':['12edo','octave'],'19edo':['19edo','octave'],bp:['bp','tritave'],maqam:['maqam','octave'],odd:'unknown',kept:'31edo'});

 // ---- 2. a grid that is not in the library ----
 await header('MATERIAL FORGE');await p.waitForTimeout(2500);await p.locator('button',{hasText:'MELODIC LOOP'}).first().click();await p.waitForTimeout(4000);
 await E(`(()=>{const c=JSON.parse(JSON.stringify(cR(4)));c.tuning='custom:gone';c.pitchLines=sR('19edo',220);c.pitchSteps=WS(c.pitchLines,220);
  c.notes=[Fi(c,{trackId:c.selectedTrackId,channelIndex:51,startUnit:0,durationUnits:2,velocity:.8})];window.dispatchEvent(new CustomEvent('xensonar:nodal-melodic-changed',{detail:c}))})()`);
 await p.waitForTimeout(600);
 const preset=p.locator('.xen-melodic-grid-preset select').first(),base=p.locator('label:has-text("Hz Base Field") input[type=number]').first();
 const shown=()=>preset.evaluate(s=>s.selectedOptions[0]?.textContent);
 assert.match(await shown(),/not in library/i,'the grid menu says that the grid is unknown');
 assert.deepEqual(await p.locator('.xen-melodic-grid-preset select[aria-label=Modes] option').allTextContents(),['Chromatic'],'no mode masks without known degrees');
 // the composer the room really holds, read from the committed React tree (a fiber kept on an element may be the outdated twin)
 const held=()=>preset.evaluate(el=>{let r=el[Object.keys(el).find(k=>k.startsWith('__reactFiber'))];while(r.return)r=r.return;
  const find=f=>{for(;f;f=f.sibling){if(f.memoizedProps?.loopComposer)return f.memoizedProps.loopComposer;const x=find(f.child);if(x)return x}return null};const c=find(r.stateNode.current),n=c.notes[0],l=c.pitchLines.find(x=>x.id===n?.lineId);
  return {tuning:c.tuning,base:c.baseHz,lines:c.pitchLines.length,hz:l?.hz,step:1200*Math.log2(c.pitchLines[0].hz/c.pitchLines[1].hz)}});
 const before=await held();await base.fill('330');await p.waitForTimeout(600);const after=await held();
 assert.equal(after.base,330);assert.equal(after.lines,before.lines,'no pitch line lost');
 assert.ok(Math.abs(after.step-1200/19)<.01,'still 19 steps per octave: '+after.step);assert.ok(Math.abs(after.hz/before.hz-1.5)<1e-6,'the note moved with the base: '+before.hz+' -> '+after.hz);
 await preset.selectOption('12edo');await p.waitForTimeout(400);assert.equal((await held()).tuning,'12edo','choosing a known grid still works');assert.doesNotMatch((await preset.locator('option').allTextContents()).join(),/not in library/);
 const modes=p.locator('.xen-melodic-grid-preset select[aria-label=Modes]');await modes.selectOption('dorian');await p.waitForTimeout(300);await base.fill('230');await p.waitForTimeout(500);
 assert.equal(await modes.inputValue(),'dorian','a new base keeps the mode');assert.equal((await held()).base,230);await preset.selectOption('19edo');await p.waitForTimeout(400);assert.equal(await modes.inputValue(),'chromatic','another grid still starts with all steps');
 await header('LIVE ROOM');await p.waitForTimeout(1500);

 // ---- 3. rooms answer ----
 const go=r=>p.evaluate(r=>__XenSendToWaveEditor.navigate(r),r);
 assert.equal(await go('TOPOLOGY'),'not-allowed');assert.equal(await go('MULTITRACK'),'opened');await p.waitForTimeout(1500);assert.equal(await go('RESONANCE'),'opened');await p.waitForTimeout(1500);
 await p.getByRole('button',{name:'Power',exact:true}).click();await p.waitForTimeout(2000);await header('^Rec$');await p.waitForTimeout(1200);
 let asked=0;const refuse=d=>{asked++;d.dismiss()};p.on('dialog',refuse);
 const sent=await p.evaluate(async()=>{const t=performance.now();try{await __XenSendToWaveEditor.send(new File([new Uint8Array(64)],'x.wav',{type:'audio/wav'}));return {ok:true}}catch(e){return {message:e.message,ms:performance.now()-t}}});
 assert.equal(asked,1,'the recording guard asked once');assert.match(sent.message??'',/^Not sent: you stayed/);assert.ok(sent.ms<3000,'at once, not after the 14 s wait: '+sent.ms);
 assert.equal(await p.evaluate(()=>__XenRoomBus.pending('forge:send-to-editor-file')),0,'nothing waits to appear later');
 p.off('dialog',refuse);await header('Enough');await p.waitForTimeout(2500);

 // ---- 4. Meta Edit ----
 const openDrum=async()=>{await p.evaluate(()=>window.dispatchEvent(new Event('xensonar:open-meta-menu')));await p.waitForSelector('.xen-meta-board',{timeout:10000});
  await p.locator('.xen-meta-tabs>button',{hasText:'Drums'}).first().click();await p.waitForTimeout(500)};
 const status=p.locator('.xen-meta-footer-status'),edit=p.getByRole('button',{name:'Edit Drums',exact:true}).first();
 const pick=async()=>{await openDrum();await p.locator('.xen-meta-library-row[data-xen-quick-kind="drum"]').first().click();await p.waitForTimeout(500)};
 // the drum editor does not know this source (its id is changed on the way, so its own refusal path runs)
 await p.evaluate(()=>{const send=window.__send=window.dispatchEvent;window.dispatchEvent=function(e){if(e.type!=='xensonar:meta-drum-edit-focus')return send.call(this,e);
  const id=e.detail.entryId;e.detail.entryId='gone';const r=send.call(this,e);e.detail.entryId=id;return r}});
 await pick();await edit.click();await p.waitForTimeout(500);
 assert.match(await status.innerText(),/drum editor could not open this source\. Nothing changed/i);assert.equal(await edit.isVisible(),true,'the source stays selected');
 // the editor answers: the normal path
 await p.evaluate(()=>{window.dispatchEvent=window.__send});
 await edit.click();await p.waitForTimeout(900);
 assert.equal(await edit.isVisible(),false,'answered: the tile editor closes');assert.match(await p.locator('body').innerText(),/manage drum pattern/i,'the drum editor is open');
 // same for a bass
 await p.keyboard.press('Escape');await p.evaluate(()=>window.dispatchEvent(new Event('xensonar:open-meta-menu')));await p.waitForSelector('.xen-meta-board',{timeout:10000});await p.locator('.xen-meta-tabs>button',{hasText:'Bass'}).first().click();await p.waitForTimeout(500);
 await p.locator('.xen-meta-library-row[data-xen-quick-kind="bass"]').first().click();await p.waitForTimeout(500);const bass=p.getByRole('button',{name:'Edit Bass',exact:true}).first();await bass.click();await p.waitForTimeout(900);
 assert.equal(await bass.isVisible(),false,'the bass editor answered');
 assert.deepEqual(errors,[]);await b.close();console.log('silent_answers OK');
})().catch(e=>{console.error(e);process.exit(1)});
