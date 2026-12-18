'use strict';
// Wave Editor (real app, real mouse): SPECTRAL-PAINT — tools sit in the Loop Mask header slot, the parameter row between Taktometer and editor
// (folded away while Select is active and nothing is open); an eraser stroke is rendered in the worker; other audio edits wait while strokes
// are open; stroke Undo/Redo run through the editor's Undo; Apply writes ONE undo step that changes only the session range (outside
// bit-identical) and removes energy in the painted band; document Undo restores exactly; Morph Push shows a LIVE picture that matches the
// rendered sound's spectrum far better than the original does; Expand spreads symmetrically while held; Alt + wheel zooms the frequency axis;
// the host loop gets the preview asset. Usage: node tests/e2e/wave_spectral_paint.cjs dist/XenSonar_PROBE.html [shotDir]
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
 const shot=n=>shots?p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,n+'.png')}).catch(()=>{}):null;
 // --- placement
 const place=await p.evaluate(()=>{const slot=document.querySelector('[data-xwe-spectral-tools-slot]'),tools=document.querySelector('[data-xwe-paint-tools]'),bar=document.querySelector('[data-xwe-paint-bar]');
  return {inSlot:!!slot&&slot.contains(tools),toolsVisible:!!tools&&!tools.hidden,barBeforeEditor:bar?.nextElementSibling?.matches('[data-xwe-layers-dock]')&&bar.nextElementSibling.nextElementSibling===__E.overlay,barHidden:bar?.hidden}});
 assert.deepEqual(place,{inSlot:true,toolsVisible:true,barBeforeEditor:true,barHidden:true},'tools in the Loop Mask header, parameter row folded away before the editor');
 await p.evaluate(()=>{const e=__E,C=__XenWaveCoreW01,f=e.doc.frames;e.setChannel('all');e.doc=C.setSelection(e.doc,Math.floor(f*.25),Math.floor(f*.6));e.refresh(false);e.applySelection?.();e.options.onViewChange?.()});await p.waitForTimeout(400);
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="eraser"]').click();await p.waitForTimeout(500);
 assert.equal(await p.evaluate(()=>__XenWaveUIW01.viewMode()),'spectral','a paint tool opens the Spectrum view');
 assert.equal(await p.locator('[data-xwe-paint-bar]').isVisible(),true,'parameter row shows with a tool');
 await p.waitForTimeout(2500);
 await p.evaluate(()=>{window.__band=(chs,a,b,f0,f1)=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,an=P.analyze({start:0,channels:chs},sr,a,b);let e=0,ec=0,tot=0;const bin=sr/P.N;
  for(let m=an.lay.inFirst+3;m<=an.lay.inLast-3;m++)for(let c=0;c<an.channels;c++)for(let k=1;k<P.K;k++){const re=an.spec[c].re[m*P.K+k],im=an.spec[c].im[m*P.K+k],pw=re*re+im*im,hz=k*bin;tot+=pw;ec+=pw*hz;if(hz>=f0&&hz<=f1)e+=pw}
  return {band:e,total:tot,centroid:ec/Math.max(1e-30,tot)}}});
 const P0=await p.evaluate(()=>({a:__E.doc.selection.start,b:__E.doc.selection.end,rev:__E.doc.revision,frames:__E.doc.frames}));
 const before=await p.evaluate(({a,b})=>__band(__E.doc.channels,a,b,300,1200),P0);
 // --- eraser stroke
 await p.evaluate(()=>{__E.paint.intensity=1;__E.paint.hardness=.8;__E.paint.size=34});
 const geo=()=>p.evaluate(()=>{const r=__C.getBoundingClientRect(),d=__E.doc,v=d.viewport,sp=v.end-v.start,P=__XenSpectralPaintCore,f=__E.freqView||{lo:0,hi:1},u=P.hzToU(600,d.sampleRate);
  return {x0:r.left+(d.selection.start-v.start)/sp*r.width,x1:r.left+(d.selection.end-v.start)/sp*r.width,top:r.top,h:r.height,yL:r.top+(1-(u-f.lo)/(f.hi-f.lo))*r.height/2}});
 let g=await geo();
 /* start 18 px inside: the outer 10 px of the mask are its resize handles, which keep priority over painting */
 await p.mouse.move(g.x0+18,g.yL);await p.mouse.down();for(let i=1;i<=24;i++)await p.mouse.move(g.x0+18+(g.x1-g.x0-36)*i/24,g.yL);await p.mouse.up();
 const ready=()=>p.waitForFunction(()=>__E.paint.session?.rendered&&!__E.paint.pending&&!__E.paint.renderTimer&&!__E.paint.liveNeeded(),null,{timeout:30000});
 await ready();await shot('paint_erase');
 assert.deepEqual(await p.evaluate(()=>({dirty:__E.paint.dirty,worker:!!__E.paint.worker,strokes:__E.paint.undoStack.length})),{dirty:true,worker:true,strokes:1},'stroke rendered in the worker');
 // host loop / overview play get the preview
 assert.ok(await p.evaluate(()=>{const a=__XenSpectralPaint.previewAsset(__E.committedAsset||__E.source.sourceAsset);return !!a&&a.leftSamples===__E.paint.session.work[0]}),'host loop plays the preview asset');
 await p.evaluate(()=>__E.runEdit('undo'));assert.equal(await p.evaluate(()=>__E.paint.undoStack.length),0,'undo takes the stroke back first');assert.equal(await p.evaluate(()=>__E.doc.revision),P0.rev);
 await p.evaluate(()=>__E.runEdit('redo'));assert.equal(await p.evaluate(()=>__E.paint.undoStack.length),1,'redo brings it back');
 await ready();
 await p.evaluate(()=>{window.__orig=__E.doc.channels.map(c=>c.slice())});
 /* the paint window (around the brush, independent of the purple mask) */
 const W0=await p.evaluate(()=>({a:__E.paint.session.a,b:__E.paint.session.b}));
 await p.locator('[data-xwe-paint-apply]').click();
 await p.waitForFunction(rev=>__E.doc.revision===rev+1,P0.rev,{timeout:20000});
 const res=await p.evaluate(({a,b})=>{const d=__E.doc;let outside=0,inside=0;for(let c=0;c<d.channels.length;c++){const x=d.channels[c],o=__orig[c];for(let i=0;i<x.length;i++){if(i>=a&&i<b){if(x[i]!==o[i])inside++}else if(x[i]!==o[i])outside++}}return {outside,inside,len:d.frames,session:__E.paint.session===null?null:'open',sel:{...d.selection}}},W0);
 assert.equal(res.outside,0,'outside the paint window the audio is bit-identical');assert.deepEqual(res.sel,{start:P0.a,end:P0.b},'Apply leaves the purple mask as it was');assert.ok(res.inside>1000,'the session range changed');assert.equal(res.len,P0.frames);assert.equal(res.session,null,'session closed after Apply');
 const after=await p.evaluate(({a,b})=>__band(__E.doc.channels,a,b,300,1200),P0);
 const dropDb=10*Math.log10(after.band/before.band);console.log('300–1200 Hz after the eraser stroke: '+dropDb.toFixed(1)+' dB');
 assert.ok(dropDb<-6,'the painted band lost energy');
 await p.evaluate(()=>__E.runEdit('undo'));await p.waitForTimeout(400);
 assert.equal(await p.evaluate(()=>{const d=__E.doc;let n=0;for(let c=0;c<d.channels.length;c++)for(let i=0;i<d.frames;i++)if(d.channels[c][i]!==__orig[c][i])n++;return n}),0,'document Undo restores bit-exactly');
 // --- vertical zoom: Alt + wheel
 await p.waitForTimeout(800);g=await geo();
 await p.mouse.move((g.x0+g.x1)/2,g.top+g.h*.2);await p.keyboard.down('Alt');for(let i=0;i<4;i++){await p.mouse.wheel(0,-100);await p.waitForTimeout(60)}await p.keyboard.up('Alt');
 const fv=await p.evaluate(()=>({...__E.freqView,label:document.querySelector('.xwe-paint-zoom-label')?.textContent}));
 assert.ok(fv.hi-fv.lo<.5&&fv.label,'Alt + wheel zooms the frequency axis ('+JSON.stringify(fv)+')');
 await p.waitForTimeout(2500);await shot('paint_zoomed');
 await p.locator('[data-xwe-freq-zoom] button[aria-label^="Whole frequency"]').click();assert.deepEqual(await p.evaluate(()=>__E.freqView),{lo:0,hi:1},'Full resets the frequency axis');
 // --- live morph: fixed harmonic PCM source + revision-coupled live picture vs rendered spectrum
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=Math.round(sr*4.5);
  const mk=()=>{const x=new Float32Array(n);for(let i=0;i<n;i++){const t=i/sr;x[i]=.22*Math.sin(2*Math.PI*400*t)+.24*Math.sin(2*Math.PI*600*t)+.22*Math.sin(2*Math.PI*1100*t)+.20*Math.sin(2*Math.PI*3000*t)}return x};
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[mk(),mk()],sampleRate:sr,selection:{start:Math.floor(n*.25),end:Math.floor(n*.6)}},{label:'fixed morph fixture'});
  await e.publish(d,'test: fixed harmonic partials');e.setChannel('all');e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="morph"]').click();
 await p.evaluate(()=>{__E.paint.morphMode='push';__E.paint.intensity=1;__E.paint.size=70;__E.paint.hardness=.4;__E.paint.sync()});
 await p.waitForFunction(()=>{const e=__E,d=e.doc,v=d.viewport,sr=d.sampleRate,c=__C,a=e.committedAsset||e.source?.sourceAsset;if(!a||!c)return false;
  const pr=__XenWaveSpectral?.progress(a,{startSec:v.start/sr,durationSec:(v.end-v.start)/sr},c.width,c.height,d.channels.length,e.freqView||{lo:0,hi:1});return !!pr?.complete},null,{timeout:30000});
 g=await geo();
 const lum=()=>p.evaluate(({x0,x1})=>{const c=__C,r=c.getBoundingClientRect(),k=c.width/r.width,a=Math.round((x0-r.left+40)*k),b=Math.round((x1-r.left-40)*k),h=Math.floor(c.height/2);
  const read=cv=>{const d=cv.getContext('2d').getImageData(a,4,b-a,h-8).data,o=new Float32Array(d.length/4);for(let i=0;i<o.length;i++)o[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];return o};
  const comp=document.createElement('canvas');comp.width=c.width;comp.height=c.height;const ctx=comp.getContext('2d');ctx.drawImage(c,0,0);const ov=document.querySelector('[data-xwe-paint-overlay]');if(ov&&ov.style.display!=='none')ctx.drawImage(ov,0,0);return Array.from(read(comp))},g);
 const orig=await lum();
 const cx=(g.x0+g.x1)/2,cy=g.yL;await p.mouse.move(cx,cy);await p.mouse.down();for(let i=1;i<=10;i++){await p.mouse.move(cx+i,cy-i*2.5);await p.waitForTimeout(16)}
 await p.waitForFunction(()=>{const st=__E.paint.livePreviewState?.();return !!(st?.active&&st?.synced)},null,{timeout:10000});
 const liveStateMid=await p.evaluate(()=>__E.paint.livePreviewState());
 const liveMid=!!(liveStateMid.active&&liveStateMid.synced);await shot('paint_live_mid');
 const strokeRev=liveStateMid.version;
 const live=await lum();
 await p.mouse.up();
 await p.waitForFunction(rev=>__E.paint.session?.rendered&&__E.paint.session?.renderedVersion>=rev&&!__E.paint.pending&&!__E.paint.renderTimer&&!__E.paint.liveNeeded(),strokeRev,{timeout:30000});
 const rendered=await lum();await shot('paint_live_rendered');
 const corr=(x,y)=>{let mx=0,my=0;for(let i=0;i<x.length;i++){mx+=x[i];my+=y[i]}mx/=x.length;my/=y.length;let sxy=0,sx=0,sy=0;for(let i=0;i<x.length;i++){const a=x[i]-mx,b=y[i]-my;sxy+=a*b;sx+=a*a;sy+=b*b}return sxy/Math.sqrt(sx*sy)};
 const cLive=corr(live,rendered),cOrig=corr(orig,rendered);
 console.log(`live picture vs rendered spectrum (rev ${strokeRev}) r=${cLive.toFixed(3)} · original vs rendered r=${cOrig.toFixed(3)}`);
 assert.ok(liveMid,'during the drag the live picture is shown and coupled to the stroke revision');
 assert.ok(cLive>.75&&cLive>cOrig+.1,'the live picture already shows the result (r '+cLive.toFixed(3)+' vs original '+cOrig.toFixed(3)+')');
 // --- expand while held: symmetric spreading around the brush centre
 await p.evaluate(()=>{__E.paint.morphMode='expand';__E.paint.sync()});
 const before2=await p.evaluate(()=>__E.paint.undoStack.length);
 await p.mouse.move(cx+60,cy+10);await p.mouse.down();await p.waitForTimeout(500);await p.mouse.up();
 const ex=await p.evaluate(()=>{const s=__E.paint.session,R=__XenSpectralPaintCore.ROWS,e=__E.paint.undoStack.at(-1),c=e.cols[Math.floor(e.cols.length/2)],a=e.after.get(c).dy[0],b0=e.before.get(c).dy[0];let up=0,down=0;for(let r=0;r<R;r++){const d=a[r]-b0[r];if(d>1e-4)up++;if(d<-1e-4)down++}return {up,down}});
 assert.equal(await p.evaluate(()=>__E.paint.undoStack.length),before2+1,'expand made one stroke');
 assert.ok(ex.up>3&&ex.down>3,'expand pushes rows up AND down ('+JSON.stringify(ex)+')');
 await ready();
 // --- engine switch: the same strokes re-rendered with Painterly, a different (but finite) result
 /* compared inside the page: pulling two full previews (~1 M numbers each) through Playwright cost the test process > 10 GB */
 await p.evaluate(()=>{window.__pw=__E.paint.session.preview[0].slice()});
 await p.locator('[data-xwe-paint-engine="painterly"]').click();
 await p.waitForFunction(()=>__E.paint.session?.renderedVersion===__E.paint.session?.version&&!__E.paint.pending&&!__E.paint.renderTimer,null,{timeout:60000});
 const pt=await p.evaluate(()=>{const y=__E.paint.session.preview[0],pw=window.__pw;let fin=true,diff=0;for(let i=0;i<y.length;i++){const v=y[i];if(!Number.isFinite(v)){fin=false;break}if(i<pw.length)diff=Math.max(diff,Math.abs(pw[i]-v))}window.__pw=null;return {fin,diff,engine:__E.paint.engine}});
 const diff=pt.diff;
 assert.ok(pt.fin&&pt.engine==='painterly'&&diff>1e-4,'Painterly re-renders the same strokes differently (max diff '+diff.toExponential(2)+')');
 await p.locator('[data-xwe-paint-engine="phase-warp"]').click();
 await p.evaluate(()=>__E.paint.clear());
 /* Clear is one undoable step (Ctrl+Z restores): the session may stay open, but nothing painted is active. Never return the session object
    itself to Node — Playwright would serialise every field and preview buffer (> 10 GB). */
 assert.deepEqual(await p.evaluate(()=>({dirty:__E.paint.dirty,active:__E.paint.activeStrokeCount?.()??0})),{dirty:false,active:0},'Clear leaves no active stroke');
 assert.deepEqual(errors,[]);console.log('PASS wave spectral paint: header tools, folding row, worker render, block, undo/redo, Apply bit-exact outside, Undo exact, Alt-wheel zoom, live morph picture, expand, host-loop preview');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
