'use strict';
// Wave Editor (real app, real mouse): DONOR-PAINT-02 — the Donor brush is aware of the song: where it acts is the painted area; there
// every partial follows its own note of the song (carrier skeleton) — through the melody, and in a chord only the notes the brush reaches.
// Material (8 s): a melody 220 → 330 → 262 Hz (0–3 s), a chord 220 + 330 Hz (3–4 s), each 10 flat partials; a donor tone at 5–7 s:
// 100 Hz with a strong 3rd harmonic (its "recipe"). Measured in the rendered sound.
// Usage: node tests/e2e/wave_spectral_donor_follow.cjs dist/XenSonar_PROBE.html [shotDir]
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
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8,x=new Float32Array(n),notes=[[0,1,[220]],[1,2,[330]],[2,3,[262]],[3,4,[220,330]]];
  for(const [t0,t1,fs] of notes)for(const f of fs)for(let i=Math.round(t0*sr);i<Math.round(t1*sr);i++){const t=i/sr,env=Math.min(1,(t-t0)/.01,(t1-t)/.01);for(let h=1;h<=10;h++)x[i]+=env*.025*Math.sin(2*Math.PI*f*h*t+h)}
  for(let i=Math.round(5*sr);i<Math.round(7*sr);i++){const t=i/sr;for(let h=1;h<=12;h++)x[i]+=(h===3?.2:.02)*Math.sin(2*Math.PI*100*h*t+h)}
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: melody + donor');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1000);
 await p.evaluate(()=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate;__E.paint.setFreqView(P.hzToU(90,sr),P.hzToU(2500,sr))});
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="donor"]').click();await p.waitForTimeout(400);
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const xAt=sec=>r.l+r.w*sec/8;
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.donorTimer&&!s.liveNeeded())},null,{timeout:90000});
 const lvl=(hz,t0,t1,orig)=>p.evaluate(([hz,t0,t1,orig])=>{const sr=__E.doc.sampleRate,a=Math.round(t0*sr),b=Math.round(t1*sr),x=orig?__E.doc.channels[0]:(__E.paint.previewChannels()?.[0]||__E.doc.channels[0]);let re=0,im=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*hz*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*hz*i/sr)}return 20*Math.log10(Math.max(1e-12,Math.hypot(re,im)/((b-a)/4)))},[hz,t0,t1,orig]);
 // capture the donor (5.1–6.9 s, the whole visible band)
 await p.mouse.move(xAt(5.5),await yOf(500));await p.keyboard.press('r');await p.waitForTimeout(150);await p.locator('[data-xwe-extract-shape="rect"]').click();
 await p.mouse.move(xAt(5.1),r.t+14);await p.mouse.down();await p.mouse.move(xAt(6.9),r.t+r.h/2-4,{steps:8});await p.mouse.up();await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>__E.paint.donors.get(__E.paint.donorSlot)?.kind),'song','donor captured');
 // capture now hands over to DNA Extract: back to the brush to reach its modes
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="donor"]').click();await p.waitForTimeout(250);
 await p.locator('[data-xwe-donor-mode="mor"]').click();await p.locator('[data-xwe-donor-opt="shape"]').selectOption('recipe');
 await p.evaluate(()=>{const S=__E.paint;S.size=14;S.intensity=1;S.profile='hard';S.sync()});
 // which notes the brush reaches: over the chord at 990 Hz (= 3 × 330; 990 / 220 = 4.5 is no partial) only the 330 Hz note
 await p.mouse.move(xAt(3.5),await yOf(990));await p.mouse.down();await p.mouse.up();await p.waitForFunction(()=>!!__E.paint.session?.skel,null,{timeout:20000});await p.evaluate(()=>__E.paint.undo());/* opens the window, waits for async worker skeleton */
 const reach=await p.evaluate(()=>{const S=__E.paint,P=__XenSpectralPaintCore,s=S.session,c=Math.round((3.5*s.sr-(s.lay.first+P.N/2))/P.HOP),u=P.hzToU(990,s.sr),du=.004;return {in990:S.notesInBrush(c,u-du,u+du).map(Math.round),wide:S.notesInBrush(c,P.hzToU(600,s.sr),P.hzToU(1000,s.sr)).map(Math.round).sort((a,b)=>a-b)}});
 const voices=await p.evaluate(()=>__E.paint.voices().map(v=>Math.round(v.f0[0])));
 console.log('skeleton voices:',voices.join(' '),'· brush at 990 Hz over the chord reaches',reach.in990.join('+'),'Hz · a band 600–1000 Hz reaches',reach.wide.join('+'),'Hz');
 assert.deepEqual(reach.in990,[330],'a narrow brush at 990 Hz reaches only the 330 Hz note');assert.deepEqual(reach.wide,[220,330],'a wide brush reaches both notes of the chord');
 if(shots){await p.mouse.move(xAt(.5),await yOf(800));await p.waitForTimeout(200);await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'donor_follow_aim.png')}).catch(()=>{})}

 // one horizontal stroke over the 2nd–4th partials of the melody (0.35 → 2.8 s; nearer to the file start the purple mask's left handle is grabbed): the donor follows 220 → 330 → 262
 await p.evaluate(()=>{const S=__E.paint;S.size=34;S.sync()});
 let y=await yOf(800);await p.mouse.move(xAt(.35),y);await p.mouse.down();for(let i=1;i<=50;i++){await p.mouse.move(xAt(.35+2.45*i/50),y);await p.waitForTimeout(12)}await p.mouse.up();await ready();

 const res=[];for(const [t0,t1,f] of [[.45,.85,220],[1.25,1.75,330],[2.25,2.7,262]]){const h2=await lvl(2*f,t0,t1),h3=await lvl(3*f,t0,t1),h4=await lvl(4*f,t0,t1),o3=await lvl(3*f,t0,t1,true),o2=await lvl(2*f,t0,t1,true);res.push({f,lift:+((h3-Math.max(h2,h4))-(o3-o2)).toFixed(1)})}
 console.log('melody: 3rd partial over 2nd/4th, change vs the original (dB):',JSON.stringify(res));

 for(const q of res)assert.ok(q.lift>10,'on the '+q.f+' Hz note the donor\'s strong 3rd harmonic follows ('+q.lift+' dB)');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'donor_follow_melody.png')}).catch(()=>{});
 // the chord (3–4 s): a narrow brush at 990 Hz = 3 × 330 → only the 330 Hz note gets the donor there
 await p.evaluate(()=>{const S=__E.paint;S.size=5;S.sync()});
 y=await yOf(990);await p.mouse.move(xAt(3.2),y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(xAt(3.2+.6*i/20),y);await p.waitForTimeout(12)}await p.mouse.up();await ready();
 const v990=await lvl(990,3.3,3.7),v660=await lvl(660,3.3,3.7),v1320=await lvl(1320,3.3,3.7),o990=await lvl(990,3.3,3.7,true),o1320=await lvl(1320,3.3,3.7,true),v440=await lvl(440,3.3,3.7),o440=await lvl(440,3.3,3.7,true);
 console.log('chord aimed at 330 Hz: 990 / 1320 Hz',v990.toFixed(1),'/',v1320.toFixed(1),'(orig',o990.toFixed(1),'/',o1320.toFixed(1),') · 220-note partial 440 Hz',o440.toFixed(1),'→',v440.toFixed(1),'dB');
 assert.ok((v990-v1320)-(o990-o1320)>10,'the aimed 330 Hz note carries the donor');assert.ok(Math.abs(v440-o440)<3,'the 220 Hz note of the chord (its 440 Hz partial, outside the brush) stays');
 // painting does not depend on the purple mask: a stroke right at the left file edge (where the mask's handle is) paints, the mask stays
 const m0=await p.evaluate(()=>({...__E.doc.selection,strokes:__E.paint.undoStack.length}));
 y=await yOf(500);await p.mouse.move(r.l+4,y);await p.mouse.down();for(let i=1;i<=10;i++){await p.mouse.move(r.l+4+i*3,y);await p.waitForTimeout(12)}await p.mouse.up();await p.waitForTimeout(200);
 const m1=await p.evaluate(()=>({...__E.doc.selection,strokes:__E.paint.undoStack.length}));
 console.log('stroke at the left edge: strokes',m0.strokes,'→',m1.strokes,'· mask',m0.start,m0.end,'→',m1.start,m1.end);
 assert.equal(m1.strokes,m0.strokes+1,'the brush paints at the file edge');assert.ok(m1.start===m0.start&&m1.end===m0.end,'the mask is not grabbed while painting');
 assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('[data-xwe-donor-opt="vibrato"] option')].map(o=>o.value)),['song','donor'],'vibrato choice');
 assert.deepEqual(errors,[]);console.log('PASS donor follows the song: the brush\'s area decides, each partial follows its note — through the melody, in a chord only the notes it reaches');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
