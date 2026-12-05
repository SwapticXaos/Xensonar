'use strict';
// SPACE-SCROLL-01 / HOVER-HINT-01 (derived from the MORPH-LIFT-01 setup)
// Space in the Wave Editor is the editor's Hold key ONLY: it never scrolls the page and no other part of the app reacts to it — also when
// the focus is still on a slider (Size / Hard / Round / Int) or a select, which used to let Space through (page scrolled one screen).
// The Loop-Mask working area carries no hover tooltip (the explanation lives on its 'Loop Mask' label).
// Usage: node tests/e2e/wave_space_keys.cjs dist/XenSonar_PROBE.html
// Original header: Wave Editor (real app, real mouse, real Space key): MORPH-LIFT-01 — Morph with Space held lifts the inside of the brush and carries it
// OVER the frozen surrounding. Material: partials at 400, 1100 and 3000 Hz. Space + Push: grab the 400 Hz partial in the middle of the file
// and drag it straight up one octave. In the rendered SOUND, at the grab: 400 Hz is vacated, 800 Hz appears, 1100 and 3000 Hz (outside the
// brush) are untouched; away from the grab nothing changed. Usage: node tests/e2e/wave_spectral_morph_lift.cjs dist/XenSonar_PROBE.html [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const shots=process.argv[3]||null;
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1100}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.addInitScript(()=>{window.__acts=[];const orig=EventTarget.prototype.addEventListener;EventTarget.prototype.addEventListener=function(type,fn,opt){if(type==='keydown'&&typeof fn==='function'){const w=function(e){const pd=e.defaultPrevented;const r=fn.apply(this,arguments);if(e.code==='Space'&&window.__rec&&(!pd&&e.defaultPrevented))window.__acts.push(String(fn).slice(0,110).replace(/\s+/g,' '));return r};fn.__w=w;return orig.call(this,type,w,opt)}return orig.call(this,type,fn,opt)};const ore=EventTarget.prototype.removeEventListener;EventTarget.prototype.removeEventListener=function(type,fn,opt){return ore.call(this,type,fn&&fn.__w||fn,opt)}});
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(2500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 // synthetic material: 6 s stereo, three steady partials
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*6,mk=()=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.22*Math.sin(2*Math.PI*400*i/sr)+.22*Math.sin(2*Math.PI*1100*i/sr)+.22*Math.sin(2*Math.PI*3000*i/sr);return x};
  const L=mk(),R=mk(),d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[L,R],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: three partials');window.__orig=e.doc.channels.map(c=>c.slice());e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1200);
 // pull the Loop-Mask surface taller by its bottom edge (more room per octave)
 let r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 await p.mouse.move(r.l+r.w*.5,r.t+r.h-4);await p.mouse.down();await p.mouse.move(r.l+r.w*.5,r.t+r.h+420,{steps:12});await p.mouse.up();await p.waitForTimeout(800);
 r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 console.log('Loop-Mask height',Math.round(r.h),'px');assert.ok(r.h>400,'the surface was pulled taller');
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="morph"]').click();await p.waitForTimeout(400);
 await p.locator('[data-xwe-morph-mode="push"]').click();
 await p.evaluate(()=>{__E.paint.size=36;__E.paint.intensity=1;__E.paint.hardness=.7;__E.paint.sync()});
 await p.waitForTimeout(3000);

 const sy=()=>p.evaluate(()=>{const se=document.scrollingElement;let m=[['window',scrollY]];for(const el of document.querySelectorAll('*')){if(el.scrollTop>0)m.push([el.tagName+'.'+String(el.className).slice(0,40),el.scrollTop])}return JSON.stringify(m)});
 await p.evaluate(()=>{window.__leak=[];addEventListener('keydown',e=>{if(e.code==='Space')window.__leak.push((e.defaultPrevented?'prevented':'NOT prevented')+'@'+e.target.tagName)},false);document.addEventListener('keydown',e=>{if(e.code==='Space')window.__leak.push('doc-bubble')},false)});
 const results=[];const press=async(label)=>{await p.evaluate(()=>{window.__leak=[];window.__acts=[];window.__rec=1});const before=await sy();await p.keyboard.down('Space');await p.waitForTimeout(400);await p.keyboard.up('Space');await p.waitForTimeout(300);const after=await sy();const acts=await p.evaluate(()=>window.__acts);results.push({label,scrolled:before!==after,acts});console.log(label.padEnd(44),before===after?'no scroll':'SCROLL '+before+' -> '+after,'\n    handled by:',JSON.stringify(await p.evaluate(()=>window.__acts)),' focus:',await p.evaluate(()=>{const a=document.activeElement;return a.tagName+(a.dataset&&Object.keys(a.dataset).length?' '+Object.keys(a.dataset).join(','):'')}))};
 const x=r.l+r.w*.5,y=r.t+r.h*.3;
 for(const key of ['size','hardness','roundness','intensity']){const inp=p.locator('[data-xwe-paint-param="'+key+'"]').first();if(!(await inp.count())){console.log('no slider',key);continue}
  const bb=await inp.boundingBox();await p.mouse.click(bb.x+bb.width*.5,bb.y+bb.height/2);await p.mouse.move(x,y);await press('after slider '+key+', pointer over spectrum')}
 const sel=p.locator('[data-xwe-pitch-engine]').first();if(await sel.count()){await sel.evaluate(el=>el.focus({preventScroll:true}));await p.mouse.move(x,y+3);await p.mouse.move(x,y);await press('focus on engine select, pointer over spectrum')}
 await p.mouse.click(5,r.t+r.h+200);await p.mouse.move(x,y);await press('body focus, pointer over spectrum');
 

 {const inp=p.locator('[data-xwe-paint-param="size"]').first();const bb=await inp.boundingBox();await p.mouse.click(bb.x+bb.width*.5,bb.y+bb.height/2);
  const rr=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});const X=rr.l+rr.w*.4,Yy=rr.t+rr.h*.35;
  await p.mouse.move(X,Yy);await p.keyboard.down('Space');await p.waitForTimeout(200);await p.mouse.down();for(let i=1;i<=10;i++){await p.mouse.move(X,Yy-4*i);await p.waitForTimeout(20)}
  const lifted=await p.evaluate(()=>{const F=__E.paint.session.fields;return !!F.lg&&F.lg[0].some(v=>v>.5)});await p.mouse.up();await p.keyboard.up('Space');console.log('Space-Lift works with the focus on a slider:',lifted);assert.ok(lifted,'Space-Lift starts with the focus on a slider')}
 for(const x of results){assert.ok(!x.scrolled,'Space scrolled the page: '+x.label);assert.ok(x.acts.length===1&&/hover\.shift/.test(x.acts[0]),'Space is handled once, by the editor ('+x.label+'): '+JSON.stringify(x.acts))}
 console.log('canvas titles:',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent&&c.title).map(c=>c.title.slice(0,90)))));
 const tip=await p.evaluate(()=>[...document.querySelectorAll('canvas')].filter(c=>c.offsetParent&&/Loop Mask/i.test(c.title||'')).length);assert.equal(tip,0,'no Loop-Mask tooltip on the working area');
 assert.deepEqual(errors,[]);console.log('PASS Space never scrolls, only the editor takes it; no hover tooltip on the working area');
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
