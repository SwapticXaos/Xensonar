'use strict';
// Wave Editor (real app, real mouse): SPECTRAL-PAINT-10 — rhythm (time structure) for the brushes, on the Taktometer grid.
// Material (8 s): a 220 Hz sine + short noise bursts every 0.5 s (at k·0.5 + 0.1 s).
//  - the grid comes from the Taktometer (purple mask = loop of bars × counts)
//  - Steps ⅛, length 3, only the first step on: an Overdrive painted over 2–5 s sounds ONLY on every third eighth (660 Hz there, not between)
//  - LFO (sine, cycle 4 steps): a Boost stroke swings between 0 and +24 dB along time
//  - Follow · Onset: a Boost stroke is strong at the bursts' attacks and weak between them
// Usage: node tests/e2e/wave_spectral_rhythm.cjs dist/XenSonar_PROBE.html [shotDir]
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
 await p.evaluate(async()=>{const e=__E,C=__XenWaveCoreW01,sr=e.doc.sampleRate,n=sr*8,x=new Float32Array(n);let s=9;for(let i=0;i<n;i++){const t=i/sr;x[i]=.3*Math.sin(2*Math.PI*220*t);const ph=(t-.1)%.5;if(t>=.1&&ph<.05){s=(s*1664525+1013904223)>>>0;x[i]+=.3*(s/4294967296*2-1)}}
  const d=C.commitRender(e.doc,{documentId:e.doc.id,revision:e.doc.revision,channels:[x,x.slice()],sampleRate:sr,selection:{start:0,end:n}},{label:'test material'});
  await e.publish(d,'test: sine + bursts');e.setChannel('all');e.doc=C.setSelection(e.doc,0,e.doc.frames);e.setEditorViewport(0,e.doc.frames);e.applySelection?.();e.options.onViewChange?.()});
 await p.waitForTimeout(1000);
 const r=await p.evaluate(()=>{const b=__C.getBoundingClientRect();return {l:b.left,t:b.top,w:b.width,h:b.height}});
 const xAt=sec=>r.l+r.w*sec/8;
 const yOf=hz=>p.evaluate(hz=>{const P=__XenSpectralPaintCore,u=P.hzToU(hz,__E.doc.sampleRate),b=__C.getBoundingClientRect(),f=__E.freqView||{lo:0,hi:1};return b.top+(1-(u-f.lo)/(f.hi-f.lo))*b.height/2},hz);
 const ready=()=>p.waitForFunction(()=>{const s=__E.paint;return !s.session||(s.session.rendered&&!s.pending&&!s.renderTimer&&!s.fxTimer&&!s.liveNeeded())},null,{timeout:90000});
 const stroke=async(t0,t1,hz)=>{const y=await yOf(hz);await p.mouse.move(xAt(t0),y);await p.mouse.down();for(let i=1;i<=30;i++){await p.mouse.move(xAt(t0+(t1-t0)*i/30),y);await p.waitForTimeout(12)}await p.mouse.up()};
 // --- FX on every third eighth
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="fx"]').click();await p.waitForTimeout(300);
 await p.locator('[data-xwe-fx-type]').selectOption('overdrive');
 await p.evaluate(()=>{const S=__E.paint;S.size=120;S.intensity=1;S.profile='hard';S.fxValues('overdrive').driveDb=30;Object.assign(S.rhythm,{mode:'grid',step:'1/8',len:3,pattern:[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],duty:.9,soft:.1,depth:1});S.rhythmChanged();S.sync()});
 const meter=await p.evaluate(()=>({...__E.paint.meter(),step:__E.paint.stepFrames()/__E.doc.sampleRate}));console.log('Taktometer grid:',JSON.stringify(meter));
 assert.ok(meter.step>0.05&&meter.step<1,'a step length from the Taktometer');
 if(shots){await p.mouse.move(xAt(3),await yOf(1000));await p.waitForTimeout(200);await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'rhythm_grid.png')}).catch(()=>{})}
 await stroke(2,5,1000);await ready();
 const per=await p.evaluate(m=>{const sr=__E.doc.sampleRate,pv=__E.paint.previewChannels()[0],o=__E.doc.channels[0],x=pv.map((v,i)=>v-o[i]),st=m.step*sr,a0=m.anchor,out=[];
  for(let i=Math.ceil((2.3*sr-a0)/st);(a0+(i+1)*st)<4.7*sr;i++){const a=Math.round(a0+i*st+st*.25),b=Math.round(a0+i*st+st*.65);let re=0,im=0;for(let j=a;j<b;j++){const h=.5-.5*Math.cos(2*Math.PI*(j-a)/(b-a));re+=x[j]*h*Math.cos(2*Math.PI*660*j/sr);im-=x[j]*h*Math.sin(2*Math.PI*660*j/sr)}out.push([((i%3)+3)%3,+(20*Math.log10(Math.max(1e-9,Math.hypot(re,im)/((b-a)/4)))).toFixed(1)])}return out},meter);
 const on=per.filter(q=>q[0]===0).map(q=>q[1]),off=per.filter(q=>q[0]!==0).map(q=>q[1]);
 console.log('660 Hz added by the effect, per eighth (step index mod 3 : dB):',per.map(q=>q.join(':')).join(' '));
 assert.ok(Math.min(...on)-Math.max(...off)>30,'the overdrive sounds only on every third eighth');
 if(shots)await p.locator('[data-material-intake-gateway="true"]').first().screenshot({path:path.join(shots,'rhythm_fx.png')}).catch(()=>{});
 await p.evaluate(()=>__E.paint.undo());
 // --- LFO on a Boost stroke
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="brush"]').click();await p.locator('[data-xwe-brush-mode="boost"]').click();
 await p.evaluate(()=>{const S=__E.paint;Object.assign(S.rhythm,{mode:'lfo',step:'1/8',lfoSteps:4,shape:'sine',depth:1});S.rhythmChanged();S.sync()});
 await stroke(2,5,3000);await p.waitForTimeout(200);
 const gains=t=>p.evaluate(t=>{const S=__E.paint,s=S.session,P=__XenSpectralPaintCore,R=P.ROWS,row=Math.round(P.hzToU(3000,s.sr)*(R-1));return t.map(sec=>{const c=Math.round((sec*s.sr-(s.lay.first+P.N/2))/P.HOP);return +(20*Math.log10(s.fields.gain[0][c*R+row])).toFixed(1)})},t);
 const ts=[];for(let t=2.5;t<4.5;t+=.0625)ts.push(t);const lg=await gains(ts);
 console.log('LFO boost along time (dB):',lg.join(' '));assert.ok(Math.max(...lg)>20&&Math.min(...lg)<2,'the LFO swings the boost between ~0 and +24 dB');
 await p.evaluate(()=>__E.paint.undo());
 // --- Follow · Onset
 await p.evaluate(()=>{const S=__E.paint;Object.assign(S.rhythm,{mode:'follow',follow:'onset',depth:1});S.rhythmChanged();S.sync()});
 await stroke(2,5,3000);await p.waitForTimeout(200);
 const atOn=await gains([2.62,3.12,3.62,4.12]),between=await gains([2.85,3.35,3.85,4.35]);
 console.log('Follow·Onset boost: at the attacks',atOn.join(' '),'· between',between.join(' '),'dB');
 assert.ok(Math.min(...atOn)-Math.max(...between)>8,'the brush follows the attacks of the material');
 assert.deepEqual(errors,[]);console.log('PASS rhythm: Taktometer steps (FX on every third eighth), LFO, follow onsets');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
