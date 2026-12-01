'use strict';
// Wave Editor (real app, real mouse): SPECTRAL-PAINT-06 — brush tips and the Timbre line.
//  - tip profiles set in differently: Pen keeps full strength out to the rim, Bell sets in gently (measured in the written field)
//  - a flat tip (Round 30 %) is wide in time and narrow in frequency; turned by 90° it is the other way round (on screen)
//  - Flow < 100 % = airbrush: holding still builds the strength up; the custom curve is edited by dragging its points
//  - Timbre (C): capture a 200 Hz tone with partials 1 / ½ / ¼ (R + drag), paint it at 300 Hz → 300 / 600 / 900 Hz with the same ratios
//    in the rendered sound, nothing at 200 Hz there.
// Usage: node tests/e2e/wave_spectral_tips.cjs dist/XenSonar_PROBE.html [shotDir]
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
 // material: 0–2 s a 200 Hz tone with partials 1 / ½ / ¼, then near silence up to 8 s
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8;let s=3;const mk=()=>{const x=new Float32Array(n);for(let i=0;i<n;i++){s=(s*1664525+1013904223)>>>0;x[i]=.0003*(s/4294967296*2-1);if(i<2*sr){const t=i/sr;x[i]+=.2*Math.sin(2*Math.PI*200*t)+.1*Math.sin(2*Math.PI*400*t)+.05*Math.sin(2*Math.PI*600*t)}}return x};
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[mk(),mk()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: harmonic tone');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1000);
 const tool=async id=>{await p.locator(`[data-xwe-paint-tools] [data-xwe-paint-tool="${id}"]`).click();await p.waitForTimeout(250)};
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const xAt=sec=>r.l+r.w*sec/8;
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded())},null,{timeout:60000});
 /* the written gain (dB) along a screen line through a point: dx / dy in px from the centre */
 const probe=(x,y,pts)=>p.evaluate(([x,y,pts])=>{const S=__E.paint,R=__XenSpectralPaintCore.ROWS,F=S.session.fields.gain[0];return pts.map(([dx,dy])=>{const g=S.geometry(x+dx,y+dy,0),a=S.brushAt(g),i=Math.round(a.col)*R+Math.round(a.row);return +(20*Math.log10(F[i])).toFixed(2)})},[x,y,pts]);
 await tool('brush');await p.locator('[data-xwe-brush-mode="boost"]').click();
 await p.evaluate(()=>{const S=__E.paint;S.size=40;S.intensity=1;S.hardness=0;S.sync()});
 const cx=xAt(4.5),cy=await yOf(1500);
 // --- profiles: Pen vs Bell, one click each
 const dabProfile=async id=>{await p.locator(`[data-xwe-tip="${id}"]`).click();await p.mouse.click(cx,cy);await p.waitForTimeout(100);const v=await probe(cx,cy,[[0,0],[20,0],[34,0]]);await p.evaluate(()=>__E.paint.undo());return v};
 const pen=await dabProfile('hard'),bell=await dabProfile('bell');
 console.log('gain dB at 0 / ½ / 0.85 of the radius — Pen',pen.join(' / '),'· Bell',bell.join(' / '));
 assert.ok(Math.abs(pen[2]-pen[0])<.5,'Pen keeps full strength out to the rim');assert.ok(bell[1]<bell[0]*.6&&bell[2]<bell[0]*.15,'Bell sets in gently');
 // --- shape: Round 30 %, angle 0° vs 90°
 const extent=async ang=>{await p.evaluate(a=>{const S=__E.paint;S.profile='hard';S.roundness=.3;S.angle=a;S.sync()},ang);await p.mouse.click(cx,cy);await p.waitForTimeout(100);
  const v=await probe(cx,cy,[[30,0],[0,30],[0,9]]);await p.evaluate(()=>__E.paint.undo());return v};
 const flat=await extent(0),up=await extent(90);
 console.log('flat tip (30 %): 30 px in time / 30 px in freq / 9 px in freq →',flat.join(' / '),'dB · turned 90° →',up.join(' / '),'dB');
 assert.ok(flat[0]>20&&flat[1]===0&&flat[2]>20,'flat: wide in time, narrow in frequency');assert.ok(up[0]===0&&up[1]>20,'turned 90°: narrow in time, tall in frequency');
 await p.evaluate(()=>{const S=__E.paint;S.roundness=1;S.angle=0;S.profile='smooth';S.sync()});
 // --- flow: airbrush builds up while held still
 await p.evaluate(()=>{const S=__E.paint;S.flow=.05;S.sync()});
 /* time-based build-up: the strength after t ms of holding ≈ flow × (1 + t / 30 ms), measured with the page's own clock (load-proof) */
 const held=()=>p.evaluate(()=>performance.now()-__E.paint.stroke.t0);
 await p.mouse.move(cx,cy);await p.mouse.down();await p.waitForTimeout(40);const early=(await probe(cx,cy,[[0,0]]))[0],tE=await held();await p.waitForTimeout(1200);const late=(await probe(cx,cy,[[0,0]]))[0],tL=await held();await p.mouse.up();
 const bound=t=>24*Math.min(1,.05*(1+t/30))+1.5;
 console.log('airbrush (flow 5 %) at the centre: after',Math.round(tE),'ms',early,'dB (≤',bound(tE).toFixed(1),') · after',Math.round(tL),'ms',late,'dB');
 assert.ok(early<=bound(tE)&&late>23,'holding builds up with the time held');
 await p.evaluate(()=>{__E.paint.undo();__E.paint.flow=1;__E.paint.sync()});
 // --- custom curve: drag the middle point down
 await p.locator('[data-xwe-tip="custom"]').click();const cb=await p.locator('[data-xwe-tip-curve]').boundingBox();assert.ok(cb,'the curve editor shows for Curve');
 const c0=await p.evaluate(()=>[...__E.paint.curve]);await p.mouse.move(cb.x+cb.width*.4,cb.y+cb.height*.3);await p.mouse.down();await p.mouse.move(cb.x+cb.width*.4,cb.y+cb.height*.95,{steps:4});await p.mouse.up();
 const c1=await p.evaluate(()=>[...__E.paint.curve]);console.log('custom curve',c0.map(v=>v.toFixed(2)).join(' '),'→',c1.map(v=>v.toFixed(2)).join(' '));assert.ok(c1[2]<.1&&c1[2]<c0[2],'dragging a point changes the curve');
 // --- Timbre: capture the 200 Hz tone, paint it at 300 Hz
 await p.evaluate(()=>{__E.paint.profile='smooth';__E.paint.sync()});
 await tool('timbre');await p.waitForTimeout(400);await p.mouse.move(xAt(4),await yOf(500));await p.keyboard.press('r');/* the stamp / capture keys work while the pointer is over the spectrum */
 await p.mouse.move(xAt(.5),await yOf(800));await p.mouse.down();await p.mouse.move(xAt(1.5),await yOf(150),{steps:6});await p.mouse.up();await p.waitForTimeout(300);
 const src=await p.evaluate(()=>{const t=__E.paint.timbreSource();return {name:__E.paint.stamp.name,peaks:t.peaks.map(([o,v])=>[o,+v.toFixed(2)])}});console.log('timbre source:',src.name,JSON.stringify(src.peaks));
 await p.evaluate(()=>{const S=__E.paint;S.intensity=1;S.size=30;S.sync()});
 const y3=await yOf(300);await p.mouse.move(xAt(4),y3);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'tips_timbre_cursor.png')}).catch(()=>{});
 await p.mouse.down();for(let i=1;i<=30;i++){await p.mouse.move(xAt(4+i/30),y3);await p.waitForTimeout(16)}await p.mouse.up();await ready();
 const m=await p.evaluate(()=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,ch=__E.paint.previewChannels()[0],an=P.analyze({start:0,channels:[ch]},sr,Math.round(4.2*sr),Math.round(4.8*sr)),bin=sr/P.N;
  const E=(lo,hi)=>{let e=0;for(let m=an.lay.inFirst;m<=an.lay.inLast;m++)for(let k=Math.ceil(lo/bin);k<=Math.floor(hi/bin);k++){const r=an.spec[0].re[m*P.K+k],i=an.spec[0].im[m*P.K+k];e+=r*r+i*i}return 10*Math.log10(Math.max(1e-30,e))};
  return [E(280,320),E(580,620),E(880,920),E(185,215)].map(v=>+v.toFixed(1))});
 console.log('timbre at 300 Hz: 300 / 600 / 900 Hz =',m.slice(0,3).join(' / '),'dB · 200 Hz:',m[3],'dB');
 assert.ok(Math.abs((m[0]-m[1])-6)<3&&Math.abs((m[1]-m[2])-6)<3,'the partial ratios of the source (−6 dB each) arrive at the new pitch');assert.ok(m[0]-m[3]>25,'nothing at the source pitch');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'tips_timbre.png')}).catch(()=>{});
 assert.deepEqual(errors,[]);console.log('PASS brush tips (profiles, shape, angle, flow, custom curve) and the Timbre line');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
