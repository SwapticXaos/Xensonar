'use strict';
// CLONE-02 (real app, real mouse, real keys): the clone tool. Material: a 500 Hz tone only from 1.0 to 2.0 s, a steady 3000 Hz tone throughout.
// Alt-click sets the source, right-click clears it (no more being nailed to the first offset); Aligned / Per stroke / Pinned; Time / Pitch axis;
// ♪ semitone snap; Replace (crossfade) / Layer (added). Every case is measured in the RENDERED sound.
// Usage: node tests/e2e/wave_spectral_clone.cjs dist/XenSonar_PROBE.html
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
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*6,mk=()=>{const x=new Float32Array(n);for(let i=0;i<n;i++){const t=i/sr,env=t>1&&t<2?Math.min(1,(t-1)*50,(2-t)*50):0;x[i]=.25*env*Math.sin(2*Math.PI*500*i/sr)+.12*Math.sin(2*Math.PI*3000*i/sr)}return x};
  const L=mk(),R=mk(),d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[L,R],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: clone material');window.__orig=e.doc.channels.map(c=>c.slice());e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1200);
 let r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 await p.mouse.move(r.l+r.w*.5,r.t+r.h-4);await p.mouse.down();await p.mouse.move(r.l+r.w*.5,r.t+r.h+420,{steps:12});await p.mouse.up();await p.waitForTimeout(800);
 r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="clone"]').click();await p.waitForTimeout(400);
 await p.locator('[data-xwe-clone-mode="clone"]').click();
 await p.evaluate(()=>{__E.paint.size=22;__E.paint.intensity=1;__E.paint.hardness=.8;__E.paint.sync()});
 await p.waitForTimeout(2500);
 const X=t=>r.l+t/6*r.w;
 const Y=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect();return b.top+(1-u)*b.height/2},hz);
 const opt=async(attr,v)=>{await p.locator('['+attr+'="'+v+'"]').click();await p.waitForTimeout(150)};
 const altClick=async(t,hz)=>{const y=await Y(hz);await p.mouse.move(X(t),y);await p.keyboard.down('Alt');await p.mouse.down();await p.mouse.up();await p.keyboard.up('Alt');await p.waitForTimeout(250)};
 const stroke=async(t0,t1,hz,hz1)=>{const y0=await Y(hz),y1=await Y(hz1??hz);await p.mouse.move(X(t0),y0);await p.mouse.down();for(let i=1;i<=16;i++){await p.mouse.move(X(t0+(t1-t0)*i/16),y0+(y1-y0)*i/16);await p.waitForTimeout(15)}await p.mouse.up();await p.waitForTimeout(300)};
 const settle=()=>p.waitForFunction(()=>{const s=__E.paint;return s.session?.rendered&&!s.pending&&!s.renderTimer&&!s.liveNeeded()},null,{timeout:60000}).then(()=>p.waitForTimeout(400));
 const undoAll=async()=>{await p.evaluate(()=>{while(__E.paint.undo());});await settle()};
 /* level of a tone in the rendered sound at time t (±60 ms), in dB re the 500 Hz tone of the material */
 const lvl=(t,hz)=>p.evaluate(({t,hz})=>{const s=__E.paint.session,sr=__E.doc.sampleRate,y=s.work[0],a=Math.round((t-.06)*sr)-s.a,b=Math.round((t+.06)*sr)-s.a;
  let best=0;for(let f=hz-6;f<=hz+6;f+=1){let re=0,im=0,w=0;for(let i=a;i<b;i++){const h=.5-.5*Math.cos(2*Math.PI*(i-a)/(b-a)),v=y[i]||0;re+=v*h*Math.cos(2*Math.PI*f*i/sr);im-=v*h*Math.sin(2*Math.PI*f*i/sr);w+=h}best=Math.max(best,2*Math.hypot(re,im)/w)}
  return +(20*Math.log10(Math.max(1e-9,best)/.25)).toFixed(1)},{t,hz});
 const results={};
 /* 0 · WARP = the original clone, the default: no option touched; it writes the warp field (dx / dy), no layer — the sound is the one
    from before CLONE-02 (verified bit-identical against that build: max sample difference 0, brush and Heal) */
 results.warp={def:await p.locator('[data-xwe-clone-blend="warp"]').getAttribute('aria-pressed')};
 await altClick(1.5,500);await stroke(3.9,4.1,500);await settle();
 Object.assign(results.warp,{at4:await lvl(4.0,500),fields:await p.evaluate(()=>{const F=__E.paint.session.fields;return {dx:!!F.dx&&F.dx[0].some(v=>Math.abs(v)>1),lg:!!F.lg&&F.lg[0].some(v=>v>0)}})});
 await undoAll();await p.mouse.click(X(3),await Y(500),{button:'right'});await p.waitForTimeout(200);
 /* 1 · Aligned + Replace + Time axis: copy the tone from 1.5 s to 4.0 s */
 await opt('data-xwe-clone-align','aligned');await opt('data-xwe-clone-axis','time');await opt('data-xwe-clone-blend','replace');
 await altClick(1.5,500);await stroke(3.9,4.1,500);await settle();
 results.aligned={at4:await lvl(4.0,500),hi4:await lvl(4.0,3000),away:await lvl(5.2,500)};
 /* 2 · Aligned keeps the offset: a second stroke at 5.0 s reads 2.5 s (silent there) */
 await stroke(4.9,5.1,500);await settle();results.aligned.second5=await lvl(5.0,500);
 await undoAll();
 /* 3 · Right-click clears the source: painting now changes nothing and asks for a source */
 await p.mouse.move(X(3),await Y(500));await p.mouse.click(X(3),await Y(500),{button:'right'});await p.waitForTimeout(250);
 results.cleared={src:await p.evaluate(()=>__E.paint.cloneSrc),off:await p.evaluate(()=>__E.paint.cloneOff),menu:await p.evaluate(()=>!!document.querySelector('[data-xwe-context-menu],.xwe-menu:not([hidden])'))};
 /* 4 · Per stroke: every stroke starts at the source again → both 4.0 s and 5.0 s get the tone */
 await opt('data-xwe-clone-align','stroke');await altClick(1.5,500);await stroke(3.9,4.1,500);await stroke(4.9,5.1,500);await settle();
 results.perStroke={at4:await lvl(4.0,500),at5:await lvl(5.0,500)};
 await undoAll();
 /* 5 · Pinned: a long stroke 3.4 → 5.6 s keeps copying around the source point → the tone all along (Aligned would stop after 1 s) */
 await opt('data-xwe-clone-align','pinned');await altClick(1.5,500);await stroke(3.4,5.6,500);await settle();
 results.pinned={at38:await lvl(3.8,500),at50:await lvl(5.0,500),at54:await lvl(5.4,500)};
 await undoAll();
 /* 6 · Pitch axis + ♪ + Layer: an octave above at the same time, the original stays */
 await opt('data-xwe-clone-align','aligned');await opt('data-xwe-clone-axis','pitch');await opt('data-xwe-clone-blend','layer');
 if(await p.locator('[data-xwe-clone-snap]').getAttribute('aria-pressed')!=='true')await p.locator('[data-xwe-clone-snap]').click();
 await altClick(1.5,500);await stroke(1.3,1.7,1010);await settle();
 results.octave={oct:await lvl(1.5,1000),orig:await lvl(1.5,500),off12:await p.evaluate(()=>{const P=__XenSpectralPaintCore,F=__E.paint.session.fields;let u=0;for(let i=0;i<F.lg[0].length;i++)if(F.lg[0][i]>.5){u=F.ly[0][i];break}return +(u*Math.log(P.maxHz(__E.doc.sampleRate)/P.MIN_HZ)/Math.log(2)*12).toFixed(3)})};
 await undoAll();
 /* 7 · LASSO: trace around the tone (1.2–1.8 s, ~420–600 Hz), click at 4.0 s → exactly that shape lands there (Time axis, Replace) */
 await p.locator('[data-xwe-clone-snap]').click();await opt('data-xwe-clone-shape','lasso');await opt('data-xwe-clone-axis','time');await opt('data-xwe-clone-blend','replace');
 const yA=await Y(420),yB=await Y(600);
 {const cx=(X(1.2)+X(1.8))/2,cy=(yA+yB)/2,rx=(X(1.8)-X(1.2))/2,ry=Math.abs(yA-yB)/2;
  await p.mouse.move(cx+rx,cy);await p.mouse.down();for(let i=1;i<=48;i++){const a=i/48*2*Math.PI;await p.mouse.move(cx+rx*Math.cos(a),cy+ry*Math.sin(a));await p.waitForTimeout(8)}await p.mouse.up();await p.waitForTimeout(300)}
 results.lasso={set:await p.evaluate(()=>{const L=__E.paint.cloneLasso;return L?{t0:+(L.f0/__E.doc.sampleRate).toFixed(2),t1:+(L.f1/__E.doc.sampleRate).toFixed(2),n:L.pts.length}:null})};
 await p.mouse.click(X(4.0),await Y(500));await settle();
 Object.assign(results.lasso,{at40:await lvl(4.0,500),at38:await lvl(3.82,500),at42:await lvl(4.18,500),out34:await lvl(3.4,500),out46:await lvl(4.6,500),hi40:await lvl(4.0,3000),src15:await lvl(1.5,500)});
 /* 8 · LASSO + Pitch + ♪ + Layer, placed by dragging: the same shape an octave up at the same time */
 await opt('data-xwe-clone-axis','pitch');await opt('data-xwe-clone-blend','layer');await p.locator('[data-xwe-clone-snap]').click();
 {const x0=X(1.5),y0=await Y(500),y1=await Y(990);await p.mouse.move(x0,y0);await p.mouse.down();for(let i=1;i<=20;i++){await p.mouse.move(x0+3*i,y0+(y1-y0)*i/20);await p.waitForTimeout(20)}await p.mouse.up();await settle()}
 Object.assign(results.lasso,{oct15:await lvl(1.5,1000),orig15:await lvl(1.5,500),oct25:await lvl(2.5,1000)});
 /* 8b · LASSO + Warp: the lasso's soft rim bulges in like the brush edge — the shape is copied through the warp field */
 await undoAll();await opt('data-xwe-clone-axis','time');await opt('data-xwe-clone-blend','warp');await p.mouse.click(X(4.0),await Y(500));await settle();
 Object.assign(results.lasso,{warp40:await lvl(4.0,500),warpOut:await lvl(4.6,500),warpFields:await p.evaluate(()=>{const F=__E.paint.session.fields;return !!F.dx&&F.dx[0].some(v=>Math.abs(v)>1)})});
 /* 9 · right-click clears the lasso */
 await p.mouse.click(X(3),await Y(500),{button:'right'});await p.waitForTimeout(200);results.lasso.cleared=await p.evaluate(()=>__E.paint.cloneLasso===null);
 console.log(JSON.stringify(results,null,1));
 const a=results;
 assert.equal(a.warp.def,'true','Warp (the original clone) is the default');assert.ok(a.warp.fields.dx&&!a.warp.fields.lg,'Warp writes the warp field, no layer');assert.ok(Math.abs(a.warp.at4)<2,'Warp copies the tone ('+a.warp.at4+' dB)');
 assert.ok(Math.abs(a.aligned.at4)<2,'Aligned: the tone is copied to 4.0 s ('+a.aligned.at4+' dB)');
 assert.ok(a.aligned.hi4>-8.5&&a.aligned.hi4<-4.5,'the 3000 Hz tone under the copy stays (Replace only swaps in what the source has there: '+a.aligned.hi4+' dB, material −6.4 dB)');
 assert.ok(a.aligned.away<-40,'nothing elsewhere ('+a.aligned.away+' dB)');
 assert.ok(a.aligned.second5<-30,'Aligned keeps the offset: the second stroke reads 2.5 s, where there is no tone ('+a.aligned.second5+' dB)');
 assert.ok(a.cleared.src===null&&a.cleared.off===null,'right-click cleared the source and the offset');
 assert.ok(!a.cleared.menu,'no context menu opened over the spectrum');
 assert.ok(Math.abs(a.perStroke.at4)<2&&Math.abs(a.perStroke.at5)<2,'Per stroke: both strokes copy from the source ('+a.perStroke.at4+' / '+a.perStroke.at5+' dB)');
 for(const k of ['at38','at50','at54'])assert.ok(a.pinned[k]>-4,'Pinned: the tone all along the stroke ('+k+': '+a.pinned[k]+' dB)');
 assert.equal(a.octave.off12,12,'♪ snaps the pitch offset to exactly one octave');
 assert.ok(Math.abs(a.octave.oct)<2.5&&Math.abs(a.octave.orig)<1,'Layer: the octave is added, the original stays ('+a.octave.oct+' / '+a.octave.orig+' dB)');
 const Lz=a.lasso;
 assert.ok(Lz.set&&Lz.set.t0>1.1&&Lz.set.t1<1.9&&Lz.set.n>20,'the lasso was traced around the tone ('+JSON.stringify(Lz.set)+')');
 for(const k of ['at40','at38','at42'])assert.ok(Lz[k]>-3,'Lasso copy: the tone lands at 4.0 s over the lasso width ('+k+': '+Lz[k]+' dB)');
 for(const k of ['out34','out46'])assert.ok(Lz[k]<-30,'outside the lasso shape nothing is copied ('+k+': '+Lz[k]+' dB)');
 assert.ok(Lz.hi40>-8.5&&Lz.hi40<-4.5,'the 3000 Hz tone outside the lasso stays where the copy lands ('+Lz.hi40+' dB)');
 assert.ok(Math.abs(Lz.src15)<1,'the source stays ('+Lz.src15+' dB)');
 assert.ok(Math.abs(Lz.oct15)<2.5&&Math.abs(Lz.orig15)<1,'Lasso + Pitch + ♪ + Layer: an octave above at the same time, the original stays ('+Lz.oct15+' / '+Lz.orig15+' dB)');
 assert.ok(Lz.oct25<-30,'the octave copy keeps the lasso shape in time (nothing at 2.5 s: '+Lz.oct25+' dB)');
 assert.ok(Lz.warpFields&&Math.abs(Lz.warp40)<2&&Lz.warpOut<-30,'Lasso + Warp: copied through the warp field in the lasso shape ('+Lz.warp40+' / '+Lz.warpOut+' dB)');
 assert.ok(Lz.cleared,'right-click cleared the lasso');
 assert.deepEqual(errors,[]);console.log('PASS Clone: Warp (original) default, lasso shape, right-click clears, Aligned / Per stroke / Pinned, Time / Pitch, ♪, Replace / Layer — measured in the sound');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
