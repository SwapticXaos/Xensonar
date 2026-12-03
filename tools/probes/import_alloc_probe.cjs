#!/usr/bin/env node
// TEST ONLY (STAB-01). Which large PCM copies does an audio import create? Logs every Float32Array >= 1M samples and every AudioBuffer
// (decode / createBuffer / new AudioBuffer) with a short call site, during an import into the Material Forge (+ opening the Wave Editor).
// Usage: node tools/probes/import_alloc_probe.cjs /abs/dist/XenSonar_PROBE.html [minutes=4]
const {chromium}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');const {wav}=require('../../tests/helpers/analysis_synth.cjs');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),minutes=Number(process.argv[3]||4);
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:1000}});
 await ctx.addInitScript(()=>{const L=window.__alloc=[];window.__allocOn=false;const site=()=>{const s=(new Error().stack||'').split('\n').slice(3,7).map(x=>x.trim().replace(/\(?file:\/\/[^)]*?:(\d+):(\d+)\)?/,'@$1:$2')).join(' < ');return s.slice(0,260)};
  /* large typed arrays: counted where they are allocated by slice()/new on an existing Float32Array (species), not by replacing the global */
  const sl=Float32Array.prototype.slice;Float32Array.prototype.slice=function(){const r=sl.apply(this,arguments);if(window.__allocOn&&r.length>=1e6)L.push({kind:'F32.slice',n:r.length,at:site()});return r};
  const gc=AudioBuffer.prototype.getChannelData;
  const dec=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=function(...a){const at=site();return dec.apply(this,a).then(buf=>{if(window.__allocOn)L.push({kind:'decode',n:buf.length*buf.numberOfChannels,at});return buf})};
  const cb=BaseAudioContext.prototype.createBuffer;BaseAudioContext.prototype.createBuffer=function(c,n,r){if(window.__allocOn&&c*n>=1e6)L.push({kind:'createBuffer',n:c*n,at:site()});return cb.apply(this,arguments)};
  const AB=window.AudioBuffer;window.AudioBuffer=class extends AB{constructor(o){super(o);if(window.__allocOn&&o.length*(o.numberOfChannels||1)>=1e6)L.push({kind:'AudioBuffer',n:o.length*(o.numberOfChannels||1),at:site()})}};});
 const p=await ctx.newPage();p.on('pageerror',e=>console.log('pageerror',e.message.slice(0,200)));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-alloc-')),file=path.join(dir,'long.wav'),SR=48000,n=Math.round(SR*60*minutes),x=new Float32Array(n);
 for(let i=0;i<n;i++)x[i]=.3*Math.sin(2*Math.PI*220*i/SR);fs.writeFileSync(file,wav(x,SR));
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
 await p.getByText('Import Audio').first().click();await p.waitForTimeout(2000);
 await p.evaluate(()=>{window.__allocOn=true});
 await p.locator('input[type=file][accept^="audio/"]').first().setInputFiles(file);const wb=p.getByRole('button',{name:'Wave Editor'}).first();await wb.waitFor({timeout:180000});await p.waitForTimeout(2000);
 const imp=await p.evaluate(()=>{const r=window.__alloc.splice(0);return r});
 await wb.click();await p.waitForTimeout(3000);const open=await p.evaluate(()=>window.__alloc.splice(0));
 const show=(t,rows)=>{let mb=0;console.log('== '+t);for(const r of rows){mb+=r.n*4/1e6;console.log(String(Math.round(r.n*4/1e6)).padStart(5)+' MB',r.kind.padEnd(12),r.at)}console.log('   total',Math.round(mb),'MB in',rows.length,'allocations')};
 show('import ('+minutes+' min, '+(n*4/1e6).toFixed(0)+' MB as float mono)',imp);show('open Wave Editor',open);await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
