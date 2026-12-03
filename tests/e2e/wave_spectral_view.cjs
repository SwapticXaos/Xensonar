'use strict';
// Wave Editor (real app): WAVE-SPEC-01 — the toolbar switches the waveforms between Wave and Spectrum (spectrogram);
// each view has its own selectable colour profile; the choice is remembered; the spectrum is computed in slices
// (the page stays responsive) and never changes the audio. Usage: node tests/e2e/wave_spectral_view.cjs dist/XenSonar_PROBE.html [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
  const shots=process.argv[3]||null;
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1440,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
  const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
  await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(4500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
  const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
  await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
  await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
  const group=p.locator('[data-xwe-view-group]');assert.equal(await group.count(),1,'one view switch in the toolbar');
  assert.equal(await p.evaluate(()=>__XenWaveUIW01.viewMode()),'wave','default: Wave');
  const sig=()=>p.evaluate(()=>{const g=__C.getContext('2d'),d=g.getImageData(0,0,__C.width,__C.height).data;let r=0,gg=0,bb=0,n=0;for(let i=0;i<d.length;i+=4*37){r+=d[i];gg+=d[i+1];bb+=d[i+2];n++}return [r/n,gg/n,bb/n].map(Math.round)});
  const pcm=()=>p.evaluate(()=>{const d=__E.doc;let s=0;for(const ch of d.channels)for(let i=0;i<ch.length;i+=97)s+=Math.abs(ch[i]);return [d.revision,s]});
  const wave0=await sig(),pcm0=await pcm();
  // Wave colour profile
  const sel=p.locator('[data-xwe-view-profile]');
  assert.ok((await sel.locator('option').count())>=5,'several wave profiles');
  await sel.selectOption('amber');await p.waitForTimeout(400);
  const amber=await sig();assert.notDeepEqual(amber,wave0,'wave profile changes the colours');
  if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'wave_amber.png')}).catch(()=>{});
  // Spectrum
  const t0=Date.now();await group.locator('[data-xwe-view-mode="spectral"]').click();const clickMs=Date.now()-t0;
  assert.equal(await p.evaluate(()=>__XenWaveUIW01.viewMode()),'spectral');
  assert.equal(await group.getAttribute('data-mode'),'spectral');
  assert.equal(await sel.inputValue(),'turquoise','spectrum starts with its own (turquoise) profile');
  // responsiveness: while the spectrum is computed, timers still fire on time
  const lag=await p.evaluate(()=>new Promise(res=>{let worst=0,last=performance.now(),n=0;const id=setInterval(()=>{const t=performance.now();worst=Math.max(worst,t-last-20);last=t;if(++n>=40){clearInterval(id);res(worst)}},20)}));
  await p.waitForFunction(()=>{const s=__XenWaveSpectral,d=__E.doc,c=__C;const v=d.viewport,sr=d.sampleRate;const pr=s.progress(__E.committedAsset||__E.source?.sourceAsset,{startSec:v.start/sr,durationSec:(v.end-v.start)/sr},c.width,c.height,d.channels.length);return !pr||pr.complete},null,{timeout:30000}).catch(()=>{});
  await p.waitForTimeout(600);
  const spec=await sig();assert.notDeepEqual(spec,amber,'spectrum paints differently than the wave');
  if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'spec_turquoise.png')}).catch(()=>{});
  await sel.selectOption('inferno');await p.waitForTimeout(400);
  const inferno=await sig();assert.notDeepEqual(inferno,spec,'spectral profile recolours');
  if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'spec_inferno.png')}).catch(()=>{});
  // zoom in: a new view is computed for the new range
  await p.evaluate(()=>{const f=__E.doc.frames;__E.setEditorViewport(Math.floor(f*.1),Math.floor(f*.3))});await p.waitForTimeout(2500);
  if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'spec_zoom.png')}).catch(()=>{});
  const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem('xensonar.waveEditor.view.v1')));
  assert.deepEqual({mode:stored.mode,wave:stored.wave,spectral:stored.spectral},{mode:'spectral',wave:'amber',spectral:'inferno'},'choice is remembered');/* the prefs object also carries other view settings */
  await group.locator('[data-xwe-view-mode="wave"]').click();await p.waitForTimeout(300);
  assert.equal(await sel.inputValue(),'amber','back in Wave: its own profile');
  assert.deepEqual(await pcm(),pcm0,'the views never change the audio');
  // correctness: a pure sine lands on its own octave line (440 Hz on A4, 1760 Hz on A6), within one pixel row
  for(const hz of [440,1760]){
   const r=await p.evaluate(async hz=>{const sr=48000,n=sr,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.5*Math.sin(2*Math.PI*hz*i/sr);
    const asset={sampleRate:sr},c=document.createElement('canvas');c.width=64;c.height=200;const g=c.getContext('2d'),S=__XenWaveSpectral,range={startSec:0,durationSec:1};
    for(let k=0;k<200;k++){S.draw(g,asset,[x],range,64,200,1,{profile:'grey'});const pr=S.progress(asset,range,64,200,1);if(pr?.complete)break;await new Promise(r=>setTimeout(r,20))}
    S.draw(g,asset,[x],range,64,200,1,{profile:'grey'});
    // brightest row in a column away from the edges and the labels
    const d=g.getImageData(20,0,1,200).data;let best=0,row=-1;for(let y=0;y<200;y++)if(d[y*4]>best){best=d[y*4];row=y}
    const maxHz=Math.min(20000,sr/2*.98),expect=(1-Math.log(hz/S.MIN_HZ)/Math.log(maxHz/S.MIN_HZ))*200;return {row,expect}},hz);
   assert.ok(Math.abs(r.row-r.expect)<=1.5,hz+' Hz sits on its octave line (row '+r.row+', expected '+r.expect.toFixed(1)+')');
  }
  console.log('click→spectral '+clickMs+' ms, worst timer lag '+Math.round(lag)+' ms');
  assert.ok(lag<200,'the page stays responsive while the spectrum is computed (worst lag '+Math.round(lag)+' ms)');
  assert.deepEqual(errors,[]);console.log('PASS wave spectral view: Wave ⇄ Spectrum, profiles per view, remembered, audio untouched');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
