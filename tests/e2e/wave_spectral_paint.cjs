'use strict';
// Wave Editor (real app, real mouse): SPECTRAL-PAINT-01 stage 0+1 — the paint bar shows only in the Spectrum view; an eraser stroke is rendered
// in the worker and shown; other audio edits wait while strokes are open; stroke Undo/Redo run through the editor's Undo; Apply writes ONE undo
// step that changes only the session range (outside bit-identical) and removes energy in the painted band; document Undo restores the audio
// exactly; a Morph Push upwards raises the spectral centroid. Usage: node tests/e2e/wave_spectral_paint.cjs dist/XenSonar_PROBE.html [shotDir]
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const shots=process.argv[3]||null;
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(4500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 const bar=p.locator('[data-xwe-paint-bar]');
 assert.equal(await bar.count(),1,'one paint bar');assert.equal(await bar.isVisible(),false,'hidden in the Wave view');
 // a tool click switches to the Spectrum view and shows the bar
 await p.evaluate(()=>{const e=__E,C=__XenWaveCoreW01,f=e.doc.frames;e.setChannel('all');e.doc=C.setSelection(e.doc,Math.floor(f*.25),Math.floor(f*.6));e.refresh(false);e.applySelection?.();e.options.onViewChange?.()});await p.waitForTimeout(400);
 await p.evaluate(()=>__E.paint.setTool('eraser'));await p.waitForTimeout(500);
 assert.equal(await p.evaluate(()=>__XenWaveUIW01.viewMode()),'spectral','a paint tool opens the Spectrum view');assert.equal(await bar.isVisible(),true,'bar visible in Spectrum');
 await p.waitForTimeout(2500);
 // band energy measure (the core's own STFT) over the session range
 await p.evaluate(()=>{window.__band=(chs,a,b,f0,f1)=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,an=P.analyze({start:0,channels:chs},sr,a,b);let e=0,ec=0,tot=0;const bin=sr/P.N;
  for(let m=an.lay.inFirst+3;m<=an.lay.inLast-3;m++)for(let c=0;c<an.channels;c++)for(let k=1;k<P.K;k++){const re=an.spec[c].re[m*P.K+k],im=an.spec[c].im[m*P.K+k],pw=re*re+im*im,hz=k*bin;tot+=pw;ec+=pw*hz;if(hz>=f0&&hz<=f1)e+=pw}
  return {band:e,total:tot,centroid:ec/Math.max(1e-30,tot)}}});
 const P0=await p.evaluate(()=>({a:__E.doc.selection.start,b:__E.doc.selection.end,rev:__E.doc.revision,sr:__E.doc.sampleRate,frames:__E.doc.frames}));
 const before=await p.evaluate(({a,b})=>__band(__E.doc.channels,a,b,300,1200),P0);
 // eraser stroke, full intensity, along the L lane at ~600 Hz across the mask
 await p.evaluate(()=>{__E.paint.intensity=1;__E.paint.hardness=.8;__E.paint.size=34});
 const g=await p.evaluate(()=>{const r=__C.getBoundingClientRect(),d=__E.doc,v=d.viewport,sp=v.end-v.start,P=__XenSpectralPaintCore,u=P.hzToU(600,d.sampleRate);
  return {x0:r.left+(d.selection.start-v.start)/sp*r.width,x1:r.left+(d.selection.end-v.start)/sp*r.width,yL:r.top+(1-u)*r.height/2,yR:r.top+r.height/2+(1-u)*r.height/2}});
 /* start 18 px inside: the outer 10 px of the mask are its resize handles, which keep priority over painting */
 const swipe=async y=>{await p.mouse.move(g.x0+18,y);await p.mouse.down();for(let i=1;i<=24;i++)await p.mouse.move(g.x0+18+(g.x1-g.x0-36)*i/24,y);await p.mouse.up()};
 await swipe(g.yL);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'paint_stroke.png')}).catch(()=>{});
 await p.waitForFunction(()=>__E.paint.session?.rendered&&!__E.paint.pending&&!__E.paint.renderTimer,null,{timeout:20000});
 const st=await p.evaluate(()=>({dirty:__E.paint.dirty,worker:!!__E.paint.worker,strokes:__E.paint.undoStack.length,overlay:getComputedStyle(document.querySelector('.xwe-paint-overlay')).display}));
 assert.deepEqual(st,{dirty:true,worker:true,strokes:1,overlay:'block'},'stroke rendered in the worker, overlay shown');
 await p.waitForTimeout(1500);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'paint_rendered.png')}).catch(()=>{});
 // other audio edits wait
 await p.evaluate(()=>__E.runEdit('delete'));await p.waitForTimeout(300);
 assert.equal(await p.evaluate(()=>__E.doc.revision),P0.rev,'delete is blocked while strokes are open');
 // stroke undo / redo through the editor's undo chain
 await p.evaluate(()=>__E.runEdit('undo'));assert.equal(await p.evaluate(()=>__E.paint.undoStack.length),0,'undo takes the stroke back first');assert.equal(await p.evaluate(()=>__E.doc.revision),P0.rev);
 await p.evaluate(()=>__E.runEdit('redo'));assert.equal(await p.evaluate(()=>__E.paint.undoStack.length),1,'redo brings it back');
 await p.waitForFunction(()=>!__E.paint.pending&&!__E.paint.renderTimer,null,{timeout:20000});
 // apply
 await p.evaluate(()=>{window.__orig=__E.doc.channels.map(c=>c.slice())});
 await p.locator('[data-xwe-paint-apply]').click();
 await p.waitForFunction(rev=>__E.doc.revision===rev+1,P0.rev,{timeout:20000});
 const res=await p.evaluate(({a,b})=>{const d=__E.doc;let outside=0,inside=0;for(let c=0;c<d.channels.length;c++){const x=d.channels[c],o=__orig[c];for(let i=0;i<x.length;i++){if(i>=a&&i<b){if(x[i]!==o[i])inside++}else if(x[i]!==o[i])outside++}}return {outside,inside,len:d.frames,session:__E.paint.session}},P0);
 assert.equal(res.outside,0,'outside the session range the audio is bit-identical');assert.ok(res.inside>1000,'the session range changed');assert.equal(res.len,P0.frames,'length unchanged');assert.equal(res.session,null,'session closed after Apply');
 const after=await p.evaluate(({a,b})=>__band(__E.doc.channels,a,b,300,1200),P0);
 const dropDb=10*Math.log10(after.band/before.band);
 console.log('300–1200 Hz energy change after the eraser stroke (L lane, both channels via L+R): '+dropDb.toFixed(1)+' dB');
 assert.ok(dropDb<-6,'the painted band lost energy ('+dropDb.toFixed(1)+' dB)');
 // document undo restores exactly
 await p.evaluate(()=>__E.runEdit('undo'));await p.waitForTimeout(400);
 const restored=await p.evaluate(()=>{const d=__E.doc;let diff=0;for(let c=0;c<d.channels.length;c++)for(let i=0;i<d.frames;i++)if(d.channels[c][i]!==__orig[c][i])diff++;return {diff,rev:d.revision}});
 assert.equal(restored.diff,0,'document Undo restores the audio bit-exactly');
 // morph push upwards raises the centroid
 await p.evaluate(()=>{__E.paint.setTool('morph');__E.paint.intensity=1;__E.paint.size=90;__E.paint.hardness=.3});
 const g2=await p.evaluate(()=>{const r=__C.getBoundingClientRect(),d=__E.doc,v=d.viewport,sp=v.end-v.start;return {x0:r.left+(d.selection.start-v.start)/sp*r.width,x1:r.left+(d.selection.end-v.start)/sp*r.width,top:r.top,h:r.height}});
 for(const fx of [.2,.35,.5,.65,.8]){const x=g2.x0+(g2.x1-g2.x0)*fx,y=g2.top+g2.h*.36;await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=10;i++)await p.mouse.move(x,y-i*3);await p.mouse.up()}
 await p.waitForFunction(()=>__E.paint.session?.rendered&&!__E.paint.pending&&!__E.paint.renderTimer,null,{timeout:30000});
 await p.waitForTimeout(1200);
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'paint_morph.png')}).catch(()=>{});
 const c0=before.centroid,prev=await p.evaluate(({a,b})=>__band(__E.paint.session.work,a,b,0,1),P0);
 console.log('spectral centroid '+c0.toFixed(0)+' Hz → '+prev.centroid.toFixed(0)+' Hz after Morph Push up');
 assert.ok(prev.centroid>c0*1.03,'push up raises the centroid');
 await p.evaluate(()=>__E.paint.clear());assert.equal(await p.evaluate(()=>__E.paint.session),null,'Clear closes the session');
 assert.deepEqual(errors,[]);console.log('PASS wave spectral paint: bar, worker render, block, stroke undo/redo, Apply (one step, outside bit-identical), Undo exact, Morph Push');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
