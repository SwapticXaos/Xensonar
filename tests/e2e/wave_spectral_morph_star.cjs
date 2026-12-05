'use strict';
// Wave Editor (real app, real mouse): MORPH-STAR-01 — the Radial and the Tempo star, measured in the rendered SOUND.
//  Radial: partials 400 / 1100 / 3000 Hz, press at 1100 Hz and drag up: 3000 Hz moves up, 400 Hz moves down, 1100 Hz stays (one drag,
//          over the whole frequency axis); the amount is set by the drag (dragging back reduces it), not built up by holding.
//  Tempo:  a 220 Hz tone and 4 kHz blips every 100 ms; press on the blips and drag right one brush radius: around the pivot the blips
//          come 3× slower (only that band), farther away they keep their time to the sample, the 220 Hz tone is untouched.
// Usage: node tests/e2e/wave_spectral_morph_star.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1600,height:1100}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const header=t=>p.evaluate(t=>{[...document.querySelectorAll('header button')].find(b=>new RegExp(t).test(b.innerText.trim())).click()},t);
 await header('^Rec$');await p.waitForTimeout(800);await p.keyboard.down('KeyA');await p.waitForTimeout(2500);await p.keyboard.up('KeyA');await p.waitForTimeout(300);await header('Enough');await p.waitForTimeout(2500);
 const w=p.locator('[data-xen-send-wave-editor]');await w.scrollIntoViewIfNeeded();await w.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 const load=async make=>{await p.evaluate(async src=>{const make=new Function('i','sr','return '+src);const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*6,mk=()=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=make(i,sr);return x};
   if(e.paint.session)e.paint.discard?.('test');const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[mk(),mk()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
   await e.publish(d,'test material');window.__orig=e.doc.channels.map(c=>c.slice());e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()},make);await p.waitForTimeout(1200)};
 const rect=()=>p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect();return b.top+(1-u)*b.height/2},hz);
 const rendered=async()=>{await p.waitForFunction(()=>{const s=__E.paint;return s.session?.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded()},null,{timeout:90000});await p.waitForTimeout(500)};
 await load('.22*Math.sin(2*Math.PI*400*i/sr)+.22*Math.sin(2*Math.PI*1100*i/sr)+.22*Math.sin(2*Math.PI*3000*i/sr)');
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="morph"]').click();await p.waitForTimeout(400);
 assert.ok(await p.locator('[data-xwe-morph-mode="radial"]').count()===1&&await p.locator('[data-xwe-morph-mode="tempo"]').count()===1,'the two star modes are offered');
 await p.locator('[data-xwe-morph-mode="radial"]').click();
 await p.evaluate(()=>{__E.paint.size=110;__E.paint.intensity=1;__E.paint.hardness=.6;__E.paint.sync()});await p.waitForTimeout(2500);
 let r=await rect();const x=r.l+r.w*.5,y=await yOf(1100),lane=r.h/2;
 // press at 1100 Hz, drag up far, then back to 12 % of the lane: the amount follows the drag
 await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(x,y-lane*.3*i/20);await p.waitForTimeout(20)}
 for(let i=1;i<=10;i++){await p.mouse.move(x,y-lane*(.3-.18*i/10));await p.waitForTimeout(20)}await p.waitForTimeout(150);await p.mouse.up();
 await rendered();
 const m=await p.evaluate(()=>{const P=__XenSpectralPaintCore,sr=__E.doc.sampleRate,mid=__E.doc.frames/2,a=Math.round(mid-.12*sr),b=Math.round(mid+.12*sr);
  const bands=ch=>{const an=P.analyze({start:0,channels:[ch]},sr,a,b),bin=sr/P.N,E=(lo,hi)=>{let e=0;for(let m=an.lay.inFirst;m<=an.lay.inLast;m++)for(let k=Math.ceil(lo/bin);k<=Math.floor(hi/bin);k++){const r=an.spec[0].re[m*P.K+k],i=an.spec[0].im[m*P.K+k];e+=r*r+i*i}return e};
   return {mids:E(370,430),low:E(150,320),centre:E(1000,1250),highs:E(2800,3200),high:E(4000,8000)}};
  const o=bands(__orig[0]),n=bands(__E.paint.session.work[0]),db=(x,y)=>+(10*Math.log10(Math.max(1e-30,x)/Math.max(1e-30,y))).toFixed(1);
  return {mids400:db(n.mids,o.mids),lowVs400:db(n.low,o.mids),centre1100:db(n.centre,o.centre),highs3000:db(n.highs,o.highs),highVs3000:db(n.high,o.highs)}});
 console.log('Radial star (dB, rendered sound around the pivot):',JSON.stringify(m));
 assert.ok(m.highs3000<-12&&m.highVs3000>-6,'3000 Hz moved up (to ~5.6 kHz): '+JSON.stringify(m));
 assert.ok(m.mids400<-12&&m.lowVs400>-6,'400 Hz moved down (to ~210 Hz): '+JSON.stringify(m));
 assert.ok(Math.abs(m.centre1100)<2,'1100 Hz at the pivot stays: '+m.centre1100+' dB');
 // ---- Tempo ----
 await load('.25*Math.sin(2*Math.PI*220*i/sr)+(i%Math.round(sr*.1)<Math.round(sr*.006)?.3*Math.sin(Math.PI*(i%Math.round(sr*.1))/Math.round(sr*.006))*Math.sin(2*Math.PI*4000*i/sr):0)');
 await p.locator('[data-xwe-morph-mode="tempo"]').click();await p.evaluate(()=>{__E.paint.size=140;__E.paint.intensity=1;__E.paint.hardness=.7;__E.paint.sync()});await p.waitForTimeout(2500);
 r=await rect();const y4=await yOf(4000); const xp=r.l+r.w*.5;await p.mouse.move(xp,y4);await p.mouse.down();
 // the brush radius in columns decides how far to drag for the full factor (1.1·dc/rc = 1.1 → dc = rc)
 const rcPx=await p.evaluate(()=>{const s=__E.paint,core=__XenSpectralPaintCore,b=__C.getBoundingClientRect(),st=s.stroke.star;return st.rc*core.HOP/__E.doc.frames*b.width});
 for(let i=1;i<=20;i++){await p.mouse.move(xp+rcPx*1.05*i/20,y4);await p.waitForTimeout(20)}await p.waitForTimeout(150);
 const star=await p.evaluate(()=>{const st=__E.paint.stroke.star;return {col:st.col,rc:st.rc}});await p.mouse.up();await rendered();
 const t=await p.evaluate(star=>{const sr=__E.doc.sampleRate,HOP=__XenSpectralPaintCore.HOP,N=__XenSpectralPaintCore.N,s=__E.paint.session,y=s.work[0],off=s.a;
  const env=(x,from,to)=>{const out=[];for(let a=from;a<to;a+=48){let re=0,im=0;for(let i=a;i<a+96;i++){re+=x[i]*Math.cos(2*Math.PI*4000*i/sr);im+=x[i]*Math.sin(2*Math.PI*4000*i/sr)}out.push({t:a+48,v:Math.hypot(re,im)})}return out};
  const peaks=(x,from,to)=>{const e=env(x,from,to),mx=Math.max(...e.map(q=>q.v)),o=[];for(let k=1;k+1<e.length;k++)if(e[k].v>.5*mx&&e[k].v>=e[k-1].v&&e[k].v>e[k+1].v&&(!o.length||e[k].t-o[o.length-1]>sr*.02))o.push(e[k].t);return o};
  const W1=star.rc*HOP,pc=s.lay.first+star.col*HOP+N/2;/* the pivot (centre of its frame) in file samples */
  const inner=peaks(y,Math.round(pc-W1*.9),Math.round(pc+W1*.9)),orig=peaks(__orig[0],Math.round(pc-W1*.9),Math.round(pc+W1*.9));
  const gaps=a=>a.slice(1).map((v,i)=>(v-a[i])/sr);const far=peaks(y,Math.round(pc+3*W1),Math.round(pc+3*W1+sr*.5)),farO=peaks(__orig[0],Math.round(pc+3*W1),Math.round(pc+3*W1+sr*.5));
  let e=0,r0=0;const lo=x=>{const a=Math.round(pc-2*W1),b=Math.round(pc+2*W1);let re=0,im=0,w=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a));re+=x[i]*h*Math.cos(2*Math.PI*220*i/sr);im-=x[i]*h*Math.sin(2*Math.PI*220*i/sr);w+=h}return 2*Math.hypot(re,im)/w};
  return {inT:inner.map(v=>+((v-pc)/sr).toFixed(3)),gapIn:gaps(inner),gapOrig:gaps(orig),far:far.map((v,i)=>v-(farO[i]??v)),tone220:20*Math.log10(lo(y)/lo(__orig[0])),w1:W1/sr}},star);
 console.log('Tempo star:',JSON.stringify({inT:t.inT,gapIn:t.gapIn.map(v=>+v.toFixed(3)),gapOrig:t.gapOrig.map(v=>+v.toFixed(3)),far:t.far,tone220:+t.tone220.toFixed(2),w1:+t.w1.toFixed(3)}));
 const mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
 assert.ok(t.gapIn.length>=1&&mean(t.gapIn)>2.4*mean(t.gapOrig),'around the pivot the blips come about 3× slower: '+mean(t.gapIn).toFixed(3)+' s vs '+mean(t.gapOrig).toFixed(3)+' s');
 assert.ok(t.far.length>=2&&t.far.every(d=>Math.abs(d)<192),'farther away the blips keep their time: '+JSON.stringify(t.far));
 assert.ok(Math.abs(t.tone220)<.3,'the 220 Hz tone below the band is untouched: '+t.tone220.toFixed(2)+' dB');
 assert.deepEqual(errors,[]);console.log('PASS Radial and Tempo star: one drag, pivot where pressed, measured in the rendered sound');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
