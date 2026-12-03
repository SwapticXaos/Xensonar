'use strict';
// SPAINT-MEM-01 (real app, long stereo song): Spectral Paint must not pile up memory while painting, undoing and redoing on a long
// file. Before this guard every rendered stroke copied the WHOLE song (L+R) into a fresh preview buffer, and the spectrogram cache kept
// up to 24 audio states with their full-length PCM, mono/side copies and canvas bitmaps alive — several GB on a 4-minute song, which
// crashed the browser tab. Measures the renderer's resident memory (and the JS heap) after 24 strokes + undo/redo and asserts a bound.
// Usage: node tests/e2e/spectral_paint_memory.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {execSync}=require('node:child_process');
const {render}=require('../helpers/analysis_synth.cjs');
const SR=48000,DUR=+(process.env.XEN_MEM_DUR||240);
function wavStereo(l,r,sr){const n=l.length,b=Buffer.alloc(44+n*4);b.write('RIFF',0);b.writeUInt32LE(36+n*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*4,40);
 for(let i=0;i<n;i++){b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(l[i]*32767))),44+i*4);b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(r[i]*32767))),46+i*4)}return b}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-spm-')),file=path.join(dir,'long.wav');
{const L=render({sr:SR,dur:DUR,bpm:118,seed:7}),R=render({sr:SR,dur:DUR,bpm:118,seed:7,detune:8});fs.writeFileSync(file,wavStereo(L,R,SR))}
const rendererRssMB=pid=>{try{const out=execSync('ps -eo pid,ppid,rss,args').toString().split('\n');let kb=0;for(const line of out)if(/--type=renderer/.test(line)&&!/--extension-process/.test(line))kb+=+line.trim().split(/\s+/)[2]||0;return Math.round(kb/1024)}catch{return -1}};
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--js-flags=--expose-gc']});const ctx=await b.newContext({viewport:{width:1600,height:1000}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const cdp=await ctx.newCDPSession(p);await cdp.send('Performance.enable');
 const heapMB=async()=>{await p.evaluate(()=>{try{gc()}catch{}});await p.waitForTimeout(300);await p.evaluate(()=>{try{gc()}catch{}});const m=(await cdp.send('Performance.getMetrics')).metrics;const g=k=>m.find(x=>x.name===k)?.value||0;return {heap:Math.round(g('JSHeapUsedSize')/1048576),rss:rendererRssMB()}};
 await p.goto('file://'+path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'));await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
 await p.getByText('Import Audio').first().click();await p.waitForTimeout(2500);
 await p.locator('input[type=file][accept^="audio/"]').setInputFiles(file);const wb=p.getByRole('button',{name:'Wave Editor'}).first();await wb.waitFor({timeout:120000});await p.waitForTimeout(1500);await wb.click();
 await p.waitForFunction(()=>{const x=globalThis.__XenWaveUIW01;return !!x&&[...document.querySelectorAll('canvas')].some(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}})},null,{timeout:60000});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const x=__XenWaveUIW01,c=[...document.querySelectorAll('canvas')].find(c=>{try{return x.getEditor(c)?.doc?.frames>0}catch{return false}});window.__E=x.getEditor(c);window.__C=c});
 const frames=await p.evaluate(()=>__E.doc.frames);assert.ok(frames>=44100*DUR*.98,'the long song is loaded ('+frames+' frames)');
 await p.locator('[data-xwe-paint-tools] [data-xwe-paint-tool="eraser"]').click();await p.waitForTimeout(3000);
 const base=await heapMB();console.log('baseline (song loaded, spectrum shown):',base);
 await p.evaluate(()=>{__E.paint.intensity=.8;__E.paint.hardness=.7;__E.paint.size=26});
 const ready=()=>p.waitForFunction(()=>__E.paint.session?.rendered&&!__E.paint.pending&&!__E.paint.renderTimer&&!__E.paint.renderQueued,null,{timeout:60000});
 const r=await p.evaluate(()=>{const r=__C.getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height}});
 const t0=Date.now();
 for(let i=0;i<24;i++){
  const x0=r.l+r.w*(.42+.004*(i%6)),x1=x0+r.w*.03,y=r.t+r.h*(.12+.3*((i*7)%10)/10);
  await p.mouse.move(x0,y);await p.mouse.down();for(let k=1;k<=6;k++)await p.mouse.move(x0+(x1-x0)*k/6,y+(k%2?3:-3));await p.mouse.up();
  await ready();
 }
 for(let i=0;i<8;i++){await p.evaluate(()=>__E.runEdit('undo'));await p.waitForTimeout(250)}
 for(let i=0;i<8;i++){await p.evaluate(()=>__E.runEdit('redo'));await p.waitForTimeout(250)}
 await ready();await p.waitForTimeout(2500);
 const strokes=await p.evaluate(()=>__E.paint.undoStack.length);assert.equal(strokes,24,'24 strokes open');
 const after=await heapMB();const ms=Date.now()-t0;
 console.log('spectrogram cache:',await p.evaluate(()=>__XenWaveSpectral.stats?.()),'render cache:',await p.evaluate(()=>{const s=__E.paint.session;let b=0;for(const v of s.renderCache.values())for(const c of v.preview)b+=c.byteLength;return {n:s.renderCache.size,MB:Math.round(b/1048576)}}));
 console.log('after 24 strokes + 8 undo/redo:',after,'('+ms+' ms)');
 const songMB=frames*2*4/1048576;console.log('one full-song L+R float copy = '+songMB.toFixed(0)+' MB');
 const grow=after.rss-base.rss;
 console.log('renderer RSS growth: '+grow+' MB (≈ '+(grow/songMB).toFixed(1)+' song copies)');
 assert.ok(grow<songMB*6,'painting must not pile up full-song copies (grew '+grow+' MB, bound '+Math.round(songMB*6)+' MB)');
 assert.deepEqual(errs,[]);
 console.log('PASS SPAINT-MEM-01 spectral painting on a '+DUR+' s stereo song stays bounded');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
