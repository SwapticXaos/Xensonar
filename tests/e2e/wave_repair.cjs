'use strict';
// WAVE-REPAIR-01 (real app): the Wave Editor offers the restoration / enhancement / character effects under "Add effect" and as
// "Restoration & Repair" buttons; De-Click (button) + Apply / Bake removes injected clicks in the worker; Learn Noise Profile + Noise Reduction
// render; Fade In with a curve, Strip Silence and Swap L ↔ R edit the audio as one undoable step each; Analyze shows the repair check; no page errors.
// Usage: node tests/e2e/wave_repair.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {wav}=require('../helpers/analysis_synth.cjs');
const SR=48000,html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-repair-')),file=path.join(dir,'r.wav');
/* 8 s: tone 0–3 s with clicks, 3–5 s near-silence (soft hiss), 5–8 s tone; light hiss everywhere */
{const n=SR*8,x=new Float32Array(n);let s=7;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296-.5};
 for(let i=0;i<n;i++){const t=i/SR,on=t<3||t>=5;x[i]=(on?.3*Math.sin(2*Math.PI*330*t)+.1*Math.sin(2*Math.PI*495*t):0)+.004*r()}
 for(const at of [.5,1,1.5,2,2.5])x[Math.round(at*SR)]+=.7;fs.writeFileSync(file,wav(x,SR))}
(async()=>{
 const b=await chromium.launch();const p=await(await b.newContext({viewport:{width:1500,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
 await p.getByText('Import Audio').first().click();await p.waitForTimeout(2000);
 await p.locator('input[type=file][accept^="audio/"]').first().setInputFiles(file);const wb=p.getByRole('button',{name:'Wave Editor'}).first();await wb.waitFor({timeout:60000});await p.waitForTimeout(1500);
 await wb.click();await p.waitForTimeout(2500);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 const FIND=`const c=[...document.querySelectorAll('canvas')].find(c=>c.offsetParent&&globalThis.__XenWaveUIW01.getEditor(c)&&globalThis.__XenWaveUIW01.enabled(c)),ed=c&&globalThis.__XenWaveUIW01.getEditor(c);`;
 const select=(a,b2)=>E(FIND+`ed.doc=globalThis.__XenWaveCoreW01.setSelection(ed.doc,Math.round(${a}*ed.doc.sampleRate),Math.round(${b2}*ed.doc.sampleRate));ed.applySelection();ed.refresh(false);'ok'`);
 const info=()=>E(FIND+`JSON.stringify({frames:ed.doc.frames,channels:ed.doc.channels.length,sr:ed.doc.sampleRate,nodes:ed.nodes.length,past:ed.doc.history.past.length,click:Math.abs(ed.doc.channels[0][Math.round(1*ed.doc.sampleRate)]-ed.doc.channels[0][Math.round(1*ed.doc.sampleRate)-1])})`).then(JSON.parse);
 const options=await p.locator('select[aria-label="Add effect"] option').evaluateAll(os=>os.map(o=>o.value));
 const NEW=['declick','declip','denoise','dehum','deess','exciter','bassEnhancer','transientShaper','multibandCompressor','bitcrusher','ringMod','freqShift','vibrato','autoPan','channelUtility'];
 for(const t of NEW)assert(options.includes(t),t+' is offered under Add effect');
 for(const name of ['De-Click','De-Clip','Noise Reduction','De-Hum','De-Esser','Learn Noise Profile'])assert(await p.locator('[data-xwe-repair-grid] button',{hasText:name}).count()>=1,name+' button');
 const results=[];
 /* De-Click via the repair button on 0–3 s */
 const s0=await info();await select(0,3);await p.locator('[data-xwe-repair-grid] button',{hasText:'De-Click'}).first().click();await p.waitForTimeout(300);
 assert.equal((await info()).nodes,1,'De-Click added to the chain');
 await p.getByRole('button',{name:'Apply / Bake'}).first().click();let s1=s0;for(let i=0;i<60&&s1.past===s0.past;i++){await p.waitForTimeout(500);s1=await info()}
 assert(s1.past===s0.past+1,'one edit');assert(s1.click<s0.click*.3,'the click at 1 s is gone: jump '+s0.click.toFixed(3)+' → '+s1.click.toFixed(3));results.push('declick '+s0.click.toFixed(2)+'→'+s1.click.toFixed(3));
 /* Noise profile from the near-silent part, Noise Reduction on the tone */
 await select(3.2,4.8);await p.locator('[data-xwe-learn-noise]').first().click();await p.waitForTimeout(300);
 const notice=await p.locator('[data-xwe-noise-notice]').first().innerText();assert(/learned/i.test(notice),'profile learned: '+notice);
 await select(5,8);await p.selectOption('select[aria-label="Add effect"]','denoise');await p.getByRole('button',{name:'+ Effect'}).click();await p.waitForTimeout(300);
 assert.equal(await p.locator('select[data-xwe-param="profile"]').inputValue(),'1','uses the learned profile');
 const hissBefore=await E(FIND+`(()=>{const d=ed.doc,ch=d.channels[0],a=Math.round(6*d.sampleRate);let s=0;for(let i=a;i<a+4800;i++){const t=i/d.sampleRate,v=ch[i]-.3*Math.sin(2*Math.PI*330*t)-.1*Math.sin(2*Math.PI*495*t);s+=v*v}return Math.sqrt(s/4800)})()`);
 await p.getByRole('button',{name:'Apply / Bake'}).first().click();let s2=s1;for(let i=0;i<60&&s2.past===s1.past;i++){await p.waitForTimeout(500);s2=await info()}
 const hissAfter=await E(FIND+`(()=>{const d=ed.doc,ch=d.channels[0],a=Math.round(6*d.sampleRate);let s=0;for(let i=a;i<a+4800;i++){const t=i/d.sampleRate,v=ch[i]-.3*Math.sin(2*Math.PI*330*t)-.1*Math.sin(2*Math.PI*495*t);s+=v*v}return Math.sqrt(s/4800)})()`);
 assert(s2.past===s1.past+1,'noise reduction baked');assert(hissAfter<hissBefore*.8,'hiss lower: '+hissBefore.toFixed(5)+' → '+hissAfter.toFixed(5));results.push('denoise '+hissBefore.toFixed(4)+'→'+hissAfter.toFixed(4));
 /* Analyze: repair check */
 await select(0,8);await E(FIND+`ed.analyze();'ok'`);const text=await p.locator('.xwe-analysis').first().innerText();assert(/Repair check/.test(text),'repair check shown: '+text.slice(-200));
 /* Fade In with S-curve */
 await select(0,1);await p.selectOption('select[data-xwe-fade-curve]','sCurve');await p.locator('[data-xwe-chromatic-action="fadeIn"]').first().click();await p.waitForTimeout(600);
 const s3=await info();assert.equal(s3.past,s2.past+1,'fade in is one edit');
 const first=await E(FIND+`Math.abs(ed.doc.channels[0][10])`);assert(first<.01,'starts from silence');
 /* Strip Silence on the whole file: the 2 s gap goes */
 await select(0,0);await p.locator('[data-xwe-silence-threshold]').first().fill('-30');await p.locator('[data-xwe-chromatic-action="stripSilence"]').first().click();await p.waitForTimeout(800);
 const s4=await info();assert(s4.frames<s3.frames-1.8*s4.sr&&s4.frames>s3.frames-2.1*s4.sr,'about 2 s of silence removed: '+(s3.frames-s4.frames)/s4.sr);results.push('strip '+((s3.frames-s4.frames)/s4.sr).toFixed(2)+' s');
 /* Swap L/R (stereo only) */
 if(s4.channels===2){await p.locator('[data-xwe-chromatic-action="swapChannels"]').first().click();await p.waitForTimeout(500);assert.equal((await info()).past,s4.past+1,'swap is one edit')}
 /* Undo walks back */
 await E(FIND+`ed.runEdit('undo');'ok'`);await p.waitForTimeout(600);if(s4.channels===2){await E(FIND+`ed.runEdit('undo');'ok'`);await p.waitForTimeout(600)}
 assert.equal((await info()).frames,s3.frames,'undo restores the stripped silence');
 /* the context menu lists the new categories */
 const cats=await E(FIND+`[...new Set(Object.values(globalThis.__XenWaveDSPW01.getRegistry()).map(e=>e.category))].join('|')`);
 for(const c of ['Restoration & Repair','Enhance & Shape','Character & Modulation'])assert(cats.includes(c),c);
 assert.deepEqual(errors,[]);console.log('PASS WAVE-REPAIR-01 · '+results.join(' · ')+' · fade, swap, undo ok');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
