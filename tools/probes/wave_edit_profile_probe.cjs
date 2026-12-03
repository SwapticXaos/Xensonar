#!/usr/bin/env node
// TEST ONLY (STAB-01). CPU profile of whole-file Wave Editor edits (main thread): which functions block, self time per function.
// Usage: node tools/probes/wave_edit_profile_probe.cjs /abs/dist/XenSonar_PROBE.html [minutes=4] [op=reverse]
const {chromium}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');const {wav}=require('../../tests/helpers/analysis_synth.cjs');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),minutes=Number(process.argv[3]||4),op=process.argv[4]||'reverse';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:1000}});const p=await ctx.newPage();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-prof-')),file=path.join(dir,'long.wav'),SR=48000,n=Math.round(SR*60*minutes),x=new Float32Array(n);
 for(let i=0;i<n;i++)x[i]=.3*Math.sin(2*Math.PI*220*i/SR);fs.writeFileSync(file,wav(x,SR));
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(2000);
 await p.getByText('Import Audio').first().click();await p.waitForTimeout(2000);await p.locator('input[type=file][accept^="audio/"]').first().setInputFiles(file);
 const wb=p.getByRole('button',{name:'Wave Editor'}).first();await wb.waitFor({timeout:180000});await p.waitForTimeout(1500);await wb.click();await p.waitForTimeout(3000);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 const FIND=`const c=[...document.querySelectorAll('canvas')].find(c=>c.offsetParent&&globalThis.__XenWaveUIW01.getEditor(c)&&globalThis.__XenWaveUIW01.enabled(c)),ed=c&&globalThis.__XenWaveUIW01.getEditor(c);`;
 await E(FIND+`ed.doc=globalThis.__XenWaveCoreW01.setSelection(ed.doc,0,ed.doc.frames);ed.applySelection();ed.refresh(false);1`);
 const cdp=await ctx.newCDPSession(p);await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:500});await cdp.send('Profiler.start');
 const t=Date.now();for(let k=0;k<3;k++)await E(FIND+`ed.runEdit(${JSON.stringify(op)},{}).then(()=>1)`);await p.waitForTimeout(3000);const wall=Date.now()-t;
 const {profile}=await cdp.send('Profiler.stop');
 const self=new Map(),dt=profile.timeDeltas,byId=new Map(profile.nodes.map(n=>[n.id,n]));
 for(let i=0;i<profile.samples.length;i++){const nd=byId.get(profile.samples[i]),f=nd.callFrame,k=(f.functionName||'(anon)')+' @'+(f.lineNumber+1)+':'+(f.columnNumber+1);self.set(k,(self.get(k)||0)+(dt[i]||0)/1000)}
 const rows=[...self].filter(([k])=>!/^\((idle|program)\)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,22);
 console.log('3 × '+op+' on '+minutes+' min, wall '+wall+' ms (incl. 3 s settle); top self time (ms):');for(const [k,v] of rows)console.log(String(Math.round(v)).padStart(6),k);
 await b.close()})().catch(e=>{console.error(e);process.exit(1)});
