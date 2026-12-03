'use strict';
// STAB-01 (real app): decoded audio has a memory budget (40 MiB per GB of device memory; 8 GB -> 320 MiB, about 14 min stereo).
//  - a file beyond it is refused BEFORE decoding when its size is known (WAV header), with a clear message, no crash;
//  - a real import of a too-long stereo WAV shows that message in the import panel; the page keeps working;
//  - a normal file imports as before.
// Usage: node tests/e2e/audio_memory_budget.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-budget-'));
function stereoWav(file,seconds,SR=48000){const n=Math.round(SR*seconds),bytes=n*4,h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+bytes,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);
 h.writeUInt32LE(SR,24);h.writeUInt32LE(SR*4,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(bytes,40);const fd=fs.openSync(file,'w');fs.writeSync(fd,h);
 const CH=SR*10;for(let a=0;a<n;a+=CH){const m=Math.min(CH,n-a),b=Buffer.alloc(m*4);for(let i=0;i<m;i++){const v=Math.round(8000*Math.sin(2*Math.PI*220*(a+i)/SR));b.writeInt16LE(v,i*4);b.writeInt16LE(v,i*4+2)}fs.writeSync(fd,b)}fs.closeSync(fd)}
const big=path.join(dir,'too-long.wav'),small=path.join(dir,'fine.wav');stereoWav(big,17*60);stereoWav(small,20);
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:1000}});
 await ctx.addInitScript(()=>{window.__decodes=0;const d=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=function(){window.__decodes++;return d.apply(this,arguments)}});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));let crashed=false;p.on('crash',()=>{crashed=true});
 await p.goto('file://'+html);await p.waitForTimeout(3500);
 // decoder API with the real 17-min file: refused before decoding (WAV header + file size)
 await p.evaluate(()=>{const i=document.createElement('input');i.type='file';i.id='__budgetInput';document.body.appendChild(i)});await p.locator('#__budgetInput').setInputFiles(big);
 const r=await p.evaluate(async()=>{const f=document.getElementById('__budgetInput').files[0];const before=window.__decodes;
  try{await globalThis.__XenAudioDecode.decode(f,{name:f.name});return {ok:true}}catch(e){return {code:e.code,msg:e.message,decodes:window.__decodes-before,mem:navigator.deviceMemory}}finally{document.getElementById('__budgetInput').remove()}});
 assert.equal(r.code,'XEN_AUDIO_TOO_LONG','refused: '+JSON.stringify(r));assert.equal(r.decodes,0,'before decoding');assert(/17\.0 min stereo/.test(r.msg)&&/trim the file or convert it to mono/.test(r.msg),r.msg);
 // real import of 17 min stereo: message, page alive
 await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
 await p.getByText('Import Audio').first().click();await p.waitForTimeout(2000);
 const input=p.locator('input[type=file][accept^="audio/"]').first();await input.setInputFiles(big);
 const alert=p.locator('[data-xen-import-error]');await alert.waitFor({timeout:60000});
 const shown=await alert.innerText();assert(/too long for this device/i.test(shown)&&await alert.isVisible(),'the reason is visible at the import: '+shown);
 assert(!crashed,'no crash');
 // a normal file still imports, the alert goes away
 await input.setInputFiles(small);await p.getByRole('button',{name:'Wave Editor'}).first().waitFor({timeout:60000});assert.equal(await alert.count(),0,'no alert after a good import');
 assert.deepEqual(errors,[]);console.log('PASS STAB-01 audio memory budget (device '+r.mem+' GB): 17-min stereo refused before decoding · 17-min stereo import shows "'+shown.replace(/\s+/g,' ').slice(0,140)+'…" · 20-s file imports');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
