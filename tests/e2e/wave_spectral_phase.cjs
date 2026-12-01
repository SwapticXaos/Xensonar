'use strict';
// Wave Editor (real app, real mouse): SPECTRAL-PAINT-07 — listening loupe, Phase (whisper / robot), Width, Freeze.
//  - Loupe (H): hovering plays a loop around the pointer through band-passes at the pointer's frequency; moving in frequency glides the
//    filter (same loop), moving in time re-cuts the loop; H again stops it
//  - Width: on a mono source the painted region becomes wide (L/R correlation drops), elsewhere it stays mono (correlation 1)
//  - Freeze: a 440 Hz burst that ends at 1.5 s keeps sounding where Freeze was painted on in time (2.2–2.6 s, within 6 dB)
//  - Phase (whisper): the 2 kHz line under the brush loses its steady phase (its DFT line drops), the level stays
// Usage: node tests/e2e/wave_spectral_phase.cjs dist/XenSonar_PROBE.html [shotDir]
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
 // mono material (L = R): quiet noise, a 440 Hz burst 1.0–1.5 s, a steady 2 kHz line
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8;let s=5;const x=new Float32Array(n);for(let i=0;i<n;i++){s=(s*1664525+1013904223)>>>0;const t=i/sr;x[i]=.04*(s/4294967296*2-1)+.1*Math.sin(2*Math.PI*2000*t)+(t>=1&&t<1.5?.3*Math.sin(2*Math.PI*440*t):0)}
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: mono material');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1000);
 const ids=await p.evaluate(()=>[...document.querySelectorAll('[data-xwe-paint-tools] [data-xwe-paint-tool]')].map(b=>b.dataset.xwePaintTool));
 for(const t of ['phase','width','freeze'])assert.ok(ids.includes(t),t+' in the header');
 const tool=async id=>{await p.locator(`[data-xwe-paint-tools] [data-xwe-paint-tool="${id}"]`).click();await p.waitForTimeout(250)};
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const xAt=sec=>r.l+r.w*sec/8;
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded())},null,{timeout:60000});
 // --- loupe
 await tool('width');await p.locator('[data-xwe-loupe]').click();
 await p.mouse.move(xAt(4),await yOf(1000));await p.waitForTimeout(200);
 const l1=await p.evaluate(()=>{const l=__E.paint.loupe;return l&&{hz:l.filters[0].frequency.value,t:l.t,n:l.node}});
 assert.ok(l1&&Math.abs(l1.hz/1000-1)<.03,'the loupe filters at the pointer frequency ('+l1?.hz+' Hz)');
 await p.mouse.move(xAt(4),await yOf(3000));await p.waitForTimeout(250);
 const l2=await p.evaluate(()=>{const l=__E.paint.loupe;window.__n1=window.__n1||l.node;return {hz:l.hz,same:l.node===window.__n1}});
 await p.mouse.move(xAt(6),await yOf(3000));await p.waitForTimeout(250);
 const l3=await p.evaluate(()=>({same:__E.paint.loupe.node===window.__n1,sec:__E.paint.loupe.t/__E.doc.sampleRate}));
 console.log('loupe: 1 kHz →',Math.round(l1.hz),'Hz · 3 kHz →',Math.round(l2.hz),'Hz, same loop:',l2.same,'· moved to',l3.sec.toFixed(2),'s, new loop:',!l3.same);
 assert.ok(Math.abs(l2.hz/3000-1)<.03&&l2.same,'moving in frequency glides the filter on the same loop');assert.ok(!l3.same&&Math.abs(l3.sec-6)<.1,'moving in time re-cuts the loop');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'loupe.png')}).catch(()=>{});
 await p.keyboard.press('h');assert.equal(await p.evaluate(()=>__E.paint.loupe),null,'H turns the loupe off');
 // --- width over 3.0–4.0 s, all frequencies (big brush, hard tip)
 await p.evaluate(()=>{const S=__E.paint;S.size=90;S.intensity=1;S.profile='hard';S.sync()});
 let y=await yOf(2000);await p.mouse.move(xAt(3),y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(xAt(3+i/20),y);await p.waitForTimeout(16)}await p.mouse.up();await ready();
 const corr=(t0,t1)=>p.evaluate(([t0,t1])=>{const [L,R]=__E.paint.previewChannels(),sr=__E.doc.sampleRate;let lr=0,ll=0,rr=0;for(let i=Math.round(t0*sr);i<Math.round(t1*sr);i++){lr+=L[i]*R[i];ll+=L[i]*L[i];rr+=R[i]*R[i]}return +(lr/Math.sqrt(ll*rr)).toFixed(3)},[t0,t1]);
 const cIn=await corr(3.3,3.7),cOut=await corr(5,6);console.log('L/R correlation: painted',cIn,'· elsewhere',cOut);
 assert.ok(cIn<.8,'the painted region is wide');assert.ok(cOut>.999,'elsewhere it stays mono');
 // --- freeze 1.3 → 3.0 s around 440 Hz
 await tool('freeze');await p.evaluate(()=>{const S=__E.paint;S.size=30;S.sync()});
 y=await yOf(440);await p.mouse.move(xAt(1.3),y);await p.mouse.down();for(let i=1;i<=34;i++){await p.mouse.move(xAt(1.3+i*.05),y);await p.waitForTimeout(16)}await p.mouse.up();await ready();
 const band=(t0,t1,lo,hi,orig)=>p.evaluate(([t0,t1,lo,hi,orig])=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,ch=orig?__E.doc.channels[0]:__E.paint.previewChannels()[0],an=P.analyze({start:0,channels:[ch]},sr,Math.round(t0*sr),Math.round(t1*sr)),bin=sr/P.N;let e=0,n=0;
  for(let m=an.lay.inFirst;m<=an.lay.inLast;m++){n++;for(let k=Math.ceil(lo/bin);k<=Math.floor(hi/bin);k++){const a=an.spec[0].re[m*P.K+k],i=an.spec[0].im[m*P.K+k];e+=a*a+i*i}}return +(10*Math.log10(Math.max(1e-30,e/n))).toFixed(1)},[t0,t1,lo,hi,orig]);
 const burst=await band(1.1,1.4,420,460,true),held=await band(2.2,2.6,420,460,false),before=await band(2.2,2.6,420,460,true);
 console.log('440 Hz: burst',burst,'dB · frozen at 2.2–2.6 s',held,'dB (before:',before,'dB)');
 assert.ok(held>burst-6&&held-before>20,'the burst is held by Freeze');
 // --- phase whisper on the 2 kHz line, 5.5–6.5 s
 await tool('phase');await p.locator('[data-xwe-phase-mode="whisper"]').click();
 y=await yOf(2000);await p.mouse.move(xAt(5.5),y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(xAt(5.5+i/20),y);await p.waitForTimeout(16)}await p.mouse.up();await ready();
 const tone=await p.evaluate(()=>{const sr=__E.doc.sampleRate,a=Math.round(5.8*sr),b=Math.round(6.2*sr),f=(x)=>{let re=0,im=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*2000*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*2000*i/sr)}return Math.hypot(re,im)};return +(20*Math.log10(f(__E.paint.previewChannels()[0])/f(__E.doc.channels[0]))).toFixed(1)});
 const lv=await band(5.8,6.2,1900,2100,false),lv0=await band(5.8,6.2,1900,2100,true);
 console.log('whisper on 2 kHz: steady line',tone,'dB · band level',(lv-lv0).toFixed(1),'dB');assert.ok(tone<-6&&Math.abs(lv-lv0)<4,'whisper: the line loses its steady phase, the level stays');
 const f=await p.evaluate(()=>Object.keys(__E.paint.session.fields).sort().join(' '));console.log('fields:',f);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'phase_width_freeze.png')}).catch(()=>{});
 assert.deepEqual(errors,[]);console.log('PASS loupe, width, freeze, phase (whisper)');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
