#!/usr/bin/env node
// TEST ONLY (STAB-01). Real memory of the page under load: renderer process RSS (includes audio buffers / ArrayBuffers, which the
// JS heap does not show), JS heap after GC, longest main-thread block per step.
//  wave  : a long stereo file in the Wave Editor, N destructive edits in a row (undo history grows)
//  takes : Loop-Rec takes recorded and switched in a row, Loop Editor trims on each
// Usage: node tools/probes/stress_memory_probe.cjs /abs/dist/XenSonar_PROBE.html [wave|takes|all] [minutes=4] [edits=20]
const {chromium}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');const {execSync}=require('child_process');
const {wav}=require('../../tests/helpers/analysis_synth.cjs');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),mode=process.argv[3]||'all',minutes=Number(process.argv[4]||4),edits=Number(process.argv[5]||20);
const rss=browserPid=>{try{const out=execSync('ps -eo pid,ppid,rss,args --no-headers',{encoding:'utf8'});let mb=0;
 for(const l of out.split('\n')){const m=l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/);if(m&&/--type=renderer/.test(m[4])&&/chrom/i.test(m[4]))mb+=Number(m[3])/1024}return Math.round(mb)}catch{return -1}};
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--js-flags=--expose-gc']});
 const ctx=await b.newContext({viewport:{width:1500,height:1000}});
 await ctx.addInitScript(()=>{window.__putLog=[];const pm=Worker.prototype.postMessage;Worker.prototype.postMessage=function(m,t){try{const list=Array.isArray(t)?t:t?.transfer||[];let b=0;for(const x of list)b+=x?.byteLength||0;const row=m?.row;if(row&&b>1e6)window.__putLog.push({id:String(row.id).slice(0,48),MB:Math.round(b/1e6),hist:!!row.value?.__waveEditorW01?.history,histMB:row.value?.__waveEditorW01?.history?Math.round((row.value.__waveEditorW01.history.bytes||0)/1e6):0,orig:!!row.value?.__waveEditorW01?.original})}catch{}return pm.apply(this,arguments)};const S=window.__stab={max:0,last:performance.now()};setInterval(()=>{const n=performance.now(),g=n-S.last;S.last=n;if(g>S.max)S.max=g},5)});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,200)));p.on('crash',()=>{console.log('PAGE CRASHED');process.exit(2)});
 const cdp=await ctx.newCDPSession(p);await cdp.send('HeapProfiler.enable');
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 const snap=async label=>{await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(250);const h=await cdp.send('Runtime.getHeapUsage');const block=await p.evaluate(()=>{const m=window.__stab.max;window.__stab.max=0;return Math.round(m)});
  const row={label,rssMB:rss(),heapMB:+(h.usedSize/1e6).toFixed(1),maxBlockMs:block};console.log(JSON.stringify(row));return row};
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 await snap('start');
 if(mode==='wave'||mode==='all'){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-stab-')),file=path.join(dir,'long.wav'),SR=48000,n=Math.round(SR*60*minutes),x=process.env.STEREO?null:new Float32Array(n);
  if(process.env.STEREO){/* 16-bit stereo WAV, streamed to disk */const fd=fs.openSync(file,'w'),bytes=n*4,h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+bytes,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(SR,24);h.writeUInt32LE(SR*4,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(bytes,40);fs.writeSync(fd,h);
   const CH=SR*10;for(let a=0;a<n;a+=CH){const m=Math.min(CH,n-a),buf=Buffer.alloc(m*4);for(let i=0;i<m;i++){const t=(a+i)/SR;buf.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*220*t)),i*4);buf.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*331*t)),i*4+2)}fs.writeSync(fd,buf)}fs.closeSync(fd)}
  else{for(let i=0;i<n;i++)x[i]=.3*Math.sin(2*Math.PI*220*i/SR)+.1*Math.sin(2*Math.PI*331*i/SR);fs.writeFileSync(file,wav(x,SR))}
  await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
  await p.getByText('Import Audio').first().click();await p.waitForTimeout(2000);
  let peak=0;const sampler=setInterval(()=>{peak=Math.max(peak,rss())},100);
  const t0=Date.now();await p.locator('input[type=file][accept^="audio/"]').first().setInputFiles(file);const wb=p.getByRole('button',{name:'Wave Editor'}).first();await wb.waitFor({timeout:180000});await p.waitForTimeout(3000);clearInterval(sampler);console.log('import peak RSS MB',peak);
  console.log('import',minutes,'min',process.env.STEREO?'stereo':'mono','WAV',((Date.now()-t0)/1000).toFixed(1),'s');await p.waitForTimeout(1500);await snap('imported');
  await wb.click();await p.waitForTimeout(3000);await snap('wave editor open');
  const FIND=`const c=[...document.querySelectorAll('canvas')].find(c=>c.offsetParent&&globalThis.__XenWaveUIW01.getEditor(c)&&globalThis.__XenWaveUIW01.enabled(c)),ed=c&&globalThis.__XenWaveUIW01.getEditor(c);`;
  console.log('doc',await E(FIND+`JSON.stringify({frames:ed.doc.frames,ch:ed.doc.channels.length,maxHistMB:Math.round(ed.doc.history.maxBytes/1e6),steps:ed.doc.history.maxSteps})`));
  await E(FIND+`ed.doc=globalThis.__XenWaveCoreW01.setSelection(ed.doc,0,ed.doc.frames);ed.applySelection();ed.refresh(false);1`);
  const ops=['gain','reverse','invert','normalize','fadeIn','fadeOut','dcRemove'];
  for(let k=1;k<=edits;k++){const t=Date.now();await E(FIND+`ed.runEdit(${JSON.stringify(ops[k%ops.length])},{gainDb:-0.5}).then(()=>1)`);
   if(k%4===0||k===edits){const r=await snap('edit '+k+' ('+ops[k%ops.length]+', '+(Date.now()-t)+' ms)');r.hist=await E(FIND+`JSON.stringify({past:ed.doc.history.past.length,MB:Math.round(ed.doc.history.bytes/1e6),dropped:ed.doc.history.dropped})`);console.log('  history',r.hist,'writes',JSON.stringify(await p.evaluate(()=>window.__putLog.splice(0))))}}
  for(let k=0;k<6;k++)await E(FIND+`ed.runEdit('undo').then(()=>1)`);await snap('6 undos');
 }
 console.log('pageerrors',JSON.stringify(errors));await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
