'use strict';
// Wave Editor (real app, real clicks): KEY-GRID-01 — "Apply Live Room Grid": the Live Room's ACTIVE grid (tuning + mode + mute pattern,
// not its root, not the Bass Grid) onto the purple mask; the root comes from the song (deep analysis). Material: an A-major melody in
// 12-EDO (A4 – C♯5 – E5 – A4). The Live Room is set to Just Intonation · Aeolian with its OWN root far away (300 Hz) → after Apply,
// C♯ → C = 6/5 over A (528 Hz), E → 3/2 (660 Hz), A stays (the song's root, not 300 Hz); one Undo restores the original exactly.
// Usage: node tests/e2e/wave_live_grid.cjs dist/XenSonar_PROBE.html [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const shots=process.argv[3]||null;
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1100}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 // the Live Room's grid: Just Intonation, Aeolian, its own root at 300 Hz (must NOT be used)
 const g0=await p.evaluate(()=>{const L=globalThis.__XenLiveGrid;if(!L.set({tuning:'ji',mode:'aeolian',rootHz:300}))return null;return L.snapshot()});
 console.log('Live Room grid:',g0&&JSON.stringify({tuning:g0.tuningLabel,mode:g0.modeLabel,allowed:g0.allowed.map(c=>+c.toFixed(1)),rootHz:g0.rootHz}));
 assert.ok(g0&&g0.tuning==='ji'&&g0.allowed.length===7,'the Live Room grid is readable (JI, 7 open steps)');
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(2500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8,x=new Float32Array(n),notes=[[0,2,440],[2,4,554.37],[4,6,659.26],[6,8,440]];
  for(const [t0,t1,f] of notes)for(let i=Math.round(t0*sr);i<Math.round(t1*sr);i++){const t=i/sr,env=Math.min(1,(t-t0)/.02,(t1-t)/.02);for(let h=1;h<=6;h++)x[i]+=env*.08/h*Math.sin(2*Math.PI*f*h*t+h)}
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: A major');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.();window.__orig=e.doc.channels.map(c=>c.slice())});
 await p.waitForTimeout(800);
 const rev0=await p.evaluate(()=>__E.doc.revision);
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="livegrid"]').click();await p.waitForTimeout(200);
 await p.locator('[data-xwe-live-grid-preview]').click();
 await p.waitForFunction(()=>!document.querySelector('[data-xwe-grid-compare]').disabled,null,{timeout:45000});
 const ab=p.locator('[data-xwe-grid-compare]');
 await ab.click();assert.equal(await ab.getAttribute('aria-pressed'),'true');
 await ab.click();assert.equal(await ab.getAttribute('aria-pressed'),'false');
 const map=p.locator('.xwe-grid-map canvas');
 await map.focus();await map.press('ArrowRight');console.log('pitch map',await map.getAttribute('aria-valuetext'));
 assert.equal(await map.getAttribute('aria-valuenow'),'2','arrow inspects the second note');
 assert.equal(await p.evaluate(()=>__E.doc.selection.start),0,'inspection leaves the time selection alone');
 assert.equal(await p.evaluate(()=>__E.doc.revision),rev0,'A/B playback leaves the document intact');
 if(shots)await p.locator('[data-xwe-live-grid-group]').screenshot({path:path.join(shots,'live_grid_map.png')});
 const btn=p.locator('[data-xwe-live-grid]');await btn.click();
 await p.waitForFunction(r=>__E.doc.revision>r,rev0,{timeout:180000});await p.waitForTimeout(300);
 const text=await p.locator('[data-xwe-live-grid-result]').innerText();console.log(text.replace(/\n/g,' | '));
 if(shots)await p.locator('[data-xwe-live-grid-result]').screenshot({path:path.join(shots,'live_grid_result.png')}).catch(()=>{});
 const peak=(t0,t1,lo,hi)=>p.evaluate(([t0,t1,lo,hi])=>{const sr=__E.doc.sampleRate,x=__E.doc.channels[0],a=Math.round(t0*sr),b=Math.round(t1*sr);let best=0,bf=0;for(let f=lo;f<=hi;f+=.25){let re=0,im=0;for(let i=a;i<b;i+=2){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*f*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*f*i/sr)}const m=Math.hypot(re,im);if(m>best){best=m;bf=f}}return bf},[t0,t1,lo,hi]);
 const a4=await peak(.5,1.5,430,450),cs=await peak(2.5,3.5,505,575),e5=await peak(4.5,5.5,640,680);
 console.log('after Apply Live Room Grid: A',a4,'Hz · C♯ →',cs,'Hz · E →',e5,'Hz');
 assert.ok(Math.abs(a4-440)<1.5,'A stays (the song\'s root, not the Live Room\'s 300 Hz)');assert.ok(Math.abs(cs-528)<2.5,'C♯ → 6/5 over A');assert.ok(Math.abs(e5-660)<2.5,'E → 3/2 over A');
 assert.match(text,/notes moved/);
 await p.evaluate(()=>__E.runEdit('undo'));await p.waitForTimeout(500);
 const same=await p.evaluate(()=>{const d=__E.doc;let n=0;for(let c=0;c<2;c++)for(let i=0;i<d.frames;i++)if(d.channels[c][i]!==__orig[c][i])n++;return n});
 assert.equal(same,0,'one Undo restores the original exactly');
 assert.deepEqual(errors,[]);console.log('PASS Apply Live Room Grid: JI Aeolian on the song\'s root A, C♯ → C, E → 3/2, one undo');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
