#!/usr/bin/env node
// TEST ONLY (STAB-02). Longest main-thread tasks (PerformanceObserver longtask) while whole-file Wave Editor edits run.
// Usage: node tools/probes/wave_edit_block_probe.cjs /abs/dist/XenSonar_PROBE.html [minutes=4] [stereo=0] [ops=reverse,gain,normalize,fadeIn,undo,redo]
const {chromium}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');const {wav}=require('../../tests/helpers/analysis_synth.cjs');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),minutes=Number(process.argv[3]||4),stereo=process.argv[4]==='1',ops=(process.argv[5]||'reverse,gain,normalize,fadeIn,undo,redo').split(',');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:1000}});const p=await ctx.newPage();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-blk-')),file=path.join(dir,'long.wav'),SR=48000,n=Math.round(SR*60*minutes);
 const L=new Float32Array(n);for(let i=0;i<n;i++)L[i]=.3*Math.sin(2*Math.PI*220*i/SR)*(1+.5*Math.sin(i/SR));
 if(stereo){/* 16-bit stereo WAV, written in blocks */const fd=fs.openSync(file,'w'),bytes=n*4,h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+bytes,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(SR,24);h.writeUInt32LE(SR*4,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(bytes,40);fs.writeSync(fd,h);
  for(let a=0;a<n;a+=65536){const e=Math.min(n,a+65536),buf=Buffer.alloc((e-a)*4);for(let i=a;i<e;i++){buf.writeInt16LE(Math.round(L[i]*32767),(i-a)*4);buf.writeInt16LE(Math.round(.3*Math.sin(2*Math.PI*330*i/SR)*32767),(i-a)*4+2)}fs.writeSync(fd,buf)}fs.closeSync(fd)}else fs.writeFileSync(file,wav(L,SR));
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
 await p.getByText('Import Audio').first().click();await p.waitForTimeout(2000);await p.locator('input[type=file][accept^="audio/"]').first().setInputFiles(file);
 const wb=p.getByRole('button',{name:'Wave Editor'}).first();await wb.waitFor({timeout:240000});await p.waitForTimeout(1500);await wb.click();await p.waitForTimeout(4000);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 const FIND=`const c=[...document.querySelectorAll('canvas')].find(c=>c.offsetParent&&globalThis.__XenWaveUIW01.getEditor(c)&&globalThis.__XenWaveUIW01.enabled(c)),ed=c&&globalThis.__XenWaveUIW01.getEditor(c);`;
 await p.evaluate(()=>{window.__lt=[];new PerformanceObserver(l=>{for(const e of l.getEntries())window.__lt.push(Math.round(e.duration))}).observe({type:'longtask',buffered:false})});
 const rows=[];
 for(const op of ops){
  await E(FIND+`ed.doc=globalThis.__XenWaveCoreW01.setSelection(ed.doc,0,ed.doc.frames);ed.applySelection();ed.refresh(false);1`);await p.waitForTimeout(600);
  await p.evaluate(()=>{window.__lt=[]});const t=Date.now();
  const r=await E(FIND+`const r0=ed.doc.revision;ed.runEdit(${JSON.stringify(op)},{}).then(()=>({rev:ed.doc.revision,r0,status:(ed.statusEl||{}).textContent||''}))`);
  await p.waitForTimeout(2500);const lt=await p.evaluate(()=>window.__lt.slice());
  rows.push({op,rev:r.r0+'→'+r.rev,max:Math.max(0,...lt),sum:lt.reduce((a,b)=>a+b,0),tasks:lt.length,ms:Date.now()-t-2500});
 }
 console.log(`${minutes} min ${stereo?'stereo':'mono'} @48k:`);for(const r of rows)console.log(JSON.stringify(r));
 await b.close()})().catch(e=>{console.error(e);process.exit(1)});
