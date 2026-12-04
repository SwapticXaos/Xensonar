#!/usr/bin/env node
// TEST ONLY (STAB-03). Which audio lies in IndexedDB after imports and Wave edits: every record with PCM, its size and whether it carries
// Wave undo history / the original. Steps: import song A, 3 whole-file edits, import song B, 2 edits; dump after each phase.
// Usage: node tools/probes/idb_songs_probe.cjs /abs/dist/XenSonar_PROBE.html [minutes=1]
const {chromium}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');const {wav}=require('../../tests/helpers/analysis_synth.cjs');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html'),minutes=Number(process.argv[3]||1);
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:1000}});const p=await ctx.newPage();
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xen-idb-')),SR=48000,n=Math.round(SR*60*minutes);
 const mk=(name,f)=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.3*Math.sin(2*Math.PI*f*i/SR);const file=path.join(dir,name);fs.writeFileSync(file,wav(x,SR));return file};
 const A=mk('songA.wav',220),B=mk('songB.wav',330);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 const FIND=`const c=[...document.querySelectorAll('canvas')].find(c=>c.offsetParent&&globalThis.__XenWaveUIW01.getEditor(c)&&globalThis.__XenWaveUIW01.enabled(c)),ed=c&&globalThis.__XenWaveUIW01.getEditor(c);`;
 const dump=async label=>{await p.waitForTimeout(4000);const rows=await p.evaluate(async()=>{const out=[];const dbs=await indexedDB.databases();
  for(const {name} of dbs){const db=await new Promise((res,rej)=>{const q=indexedDB.open(name);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
   for(const st of db.objectStoreNames){const all=await new Promise(res=>{const t=db.transaction(st,'readonly'),q=t.objectStore(st).getAll();q.onsuccess=()=>res(q.result);q.onerror=()=>res([])});
    for(const r of all){let bytes=0,hist=0,orig=0;const seen=new Set();const walk=(v,d,k)=>{if(!v||typeof v!=='object'||d>10||seen.has(v))return;seen.add(v);if(ArrayBuffer.isView(v)){bytes+=v.byteLength;if(/history/.test(k))hist+=v.byteLength;if(/original/.test(k))orig+=v.byteLength;return}for(const key of Object.keys(v))walk(v[key],d+1,k+'.'+key)};
     walk(r,0,'');if(bytes>1e6){const v=r.value||r;const label=v.fileName||v.source?.sourceAsset?.fileName||v.mainSource?.assetId||'';out.push({db:name.replace('xensonar-',''),id:String(r.id||r.key||'').slice(0,60),MB:+(bytes/1e6).toFixed(1),histMB:+(hist/1e6).toFixed(1),origMB:+(orig/1e6).toFixed(1),file:String(label).slice(0,50)})}}}
   db.close()}return out});
  const total=rows.reduce((a,r)=>a+r.MB,0);console.log('== '+label+': '+rows.length+' records with PCM, '+total.toFixed(0)+' MB');for(const r of rows)console.log('   '+JSON.stringify(r))};
 const importFile=async file=>{await p.evaluate(()=>[...document.querySelectorAll('header button')].find(b=>/MATERIAL FORGE/.test(b.innerText)).click());await p.waitForTimeout(1500);
  await p.getByText('Import Audio').first().click();await p.waitForTimeout(1500);await p.locator('input[type=file][accept^="audio/"]').first().setInputFiles(file);
  const wb=p.getByRole('button',{name:'Wave Editor'}).first();await wb.waitFor({timeout:180000});await p.waitForTimeout(1500);if(!await E(FIND+'!!ed'))await wb.click();await p.waitForTimeout(2500)};
 const edits=async ops=>{for(const op of ops){await E(FIND+`ed.doc=globalThis.__XenWaveCoreW01.setSelection(ed.doc,0,ed.doc.frames);ed.applySelection();ed.refresh(false);1`);await E(FIND+`ed.runEdit(${JSON.stringify(op)},{}).then(()=>1)`);await p.waitForTimeout(1500)}};
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2000);
 await importFile(A);await dump('song A imported');
 await edits(['reverse','fadeIn','invert']);await dump('song A + 3 edits');
 await importFile(B);await dump('song B imported');
 await edits(['reverse','fadeOut']);await dump('song B + 2 edits');
 await b.close()})().catch(e=>{console.error(e);process.exit(1)});
