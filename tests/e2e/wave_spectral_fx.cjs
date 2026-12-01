'use strict';
// Wave Editor (real app, real mouse): SPECTRAL-PAINT-09 — FX brush (tool X): an effect of the offline chain, painted.
// Material: a clean 220 Hz sine (8 s, stereo). Overdrive painted over 3–4 s → overtones (660 / 1100 Hz) appear THERE in the rendered sound,
// not elsewhere (6 s stays clean, < −100 dB); turning the Drive slider afterwards changes the painted region (the effect follows);
// a painted Flanger in another band coexists (two effects in one session); Apply writes it.
// Usage: node tests/e2e/wave_spectral_fx.cjs dist/XenSonar_PROBE.html [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const shots=process.argv[3]||null;
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1100}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(2500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.3*Math.sin(2*Math.PI*220*i/sr);
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: sine');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1000);
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="fx"]').click();await p.waitForTimeout(300);
 const opts=await p.evaluate(()=>[...document.querySelectorAll('[data-xwe-fx-type] option')].map(o=>o.value));console.log('FX brushes:',opts.join(' '));
 assert.ok(opts.length>=10&&opts.includes('overdrive')&&opts.includes('flanger')&&opts.includes('reverb'),'the chain\'s effects are offered');
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const xAt=sec=>r.l+r.w*sec/8;
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.fxTimer&&!s.liveNeeded())},null,{timeout:90000});
 const lvl=(hz,t0,t1)=>p.evaluate(([hz,t0,t1])=>{const sr=__E.doc.sampleRate,a=Math.round(t0*sr),b=Math.round(t1*sr),x=__E.paint.previewChannels()?.[0]||__E.doc.channels[0];let re=0,im=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*hz*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/sr)}return +(20*Math.log10(Math.max(1e-12,Math.hypot(re,im)/((b-a)/4)))).toFixed(1)},[hz,t0,t1]);
 // overdrive, strong, over 3–4 s across the whole band (big hard tip)
 await p.locator('[data-xwe-fx-type]').selectOption('overdrive');
 await p.evaluate(()=>{const S=__E.paint;S.size=120;S.intensity=1;S.profile='hard';S.fxValues('overdrive').driveDb=30;S.buildFxParams();S.sync()});
 const y=await yOf(1000);await p.mouse.move(xAt(3),y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(xAt(3+i/20),y);await p.waitForTimeout(16)}
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'fx_live.png')}).catch(()=>{});
 await p.mouse.up();await ready();
 const inA=[await lvl(660,3.3,3.7),await lvl(1100,3.3,3.7)],outA=[await lvl(660,5.8,6.2),await lvl(1100,5.8,6.2)];
 console.log('overdrive painted 3–4 s: 660 / 1100 Hz inside',inA.join(' / '),'dB · outside',outA.join(' / '),'dB');
 assert.ok(inA[0]>-45&&inA[0]-outA[0]>30,'overtones appear where the overdrive is painted');
 const dev=await p.evaluate(()=>{const a=__E.paint.previewChannels()[0],o=__E.doc.channels[0],sr=__E.doc.sampleRate;let m=0;for(let i=Math.round(5.5*sr);i<Math.round(6.5*sr);i++)m=Math.max(m,Math.abs(a[i]-o[i]));return 20*Math.log10(Math.max(1e-12,m)/.3)});
 console.log('far from the stroke: max deviation',dev.toFixed(1),'dB (STFT round trip inside the window)');assert.ok(dev<-100,'far from the stroke the audio stays dry (< −100 dB)');
 // turn the Drive down afterwards: the painted region follows
 await p.evaluate(()=>{const i=document.querySelector('[data-xwe-fx-param="driveDb"]');i.value='50';i.dispatchEvent(new Event('input'))});
 await p.waitForTimeout(400);await ready();
 const inB=await lvl(660,3.3,3.7);console.log('after turning Drive down: 660 Hz',inB,'dB (was',inA[0],'dB)');assert.ok(inA[0]-inB>3,'the painted effect follows the parameter');
 // a second effect in the same session: flanger at 5–6 s
 await p.locator('[data-xwe-fx-type]').selectOption('flanger');
 await p.mouse.move(xAt(5),y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(xAt(5+i/20),y);await p.waitForTimeout(16)}await p.mouse.up();await ready();
 const f=await p.evaluate(()=>Object.keys(__E.paint.session.fields).filter(n=>n.startsWith('fx:')).sort());console.log('fx layers:',f.join(' '));assert.deepEqual(f,['fx:flanger','fx:overdrive']);
 const fl=await p.evaluate(()=>{const a=__E.paint.previewChannels()[0],o=__E.doc.channels[0],sr=__E.doc.sampleRate;let d=0,e=0;for(let i=Math.round(5.3*sr);i<Math.round(5.7*sr);i++){d+=(a[i]-o[i])**2;e+=o[i]**2}return +(10*Math.log10(d/e)).toFixed(1)});
 console.log('flanger region differs from the dry sine by',fl,'dB');assert.ok(fl>-20,'the flanger changes its region');
 assert.ok(Math.abs((await lvl(660,3.3,3.7))-inB)<1,'the overdrive region is unchanged by the second effect');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'fx_rendered.png')}).catch(()=>{});
 const rev=await p.evaluate(()=>__E.doc.revision);await p.locator('[data-xwe-paint-apply]').click();await p.waitForFunction(r=>__E.doc.revision===r+1,rev,{timeout:90000});
 assert.deepEqual(errors,[]);console.log('PASS FX brush: painted overdrive, parameter follows, two effects, apply');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
