'use strict';
// EYE-03 (real app): the Package Station keeps the content picker behind a satellite on the download button (popup size unchanged);
// the inventory (eye) offers a box only for deletable entries, refuses a sample that is still used, lists a master recording as one
// row (not one per 4 MiB batch), and deletes a sample, a recording and orphan recording fragments through their owners.
// Usage: node tests/e2e/package_eye_cleanup.cjs <html>
const {chromium}=require('playwright');const path=require('path');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:+(process.env.DSF||1)});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('file://'+path.resolve(process.argv[2]||'index.html'));await p.waitForTimeout(4000);
 await p.evaluate(async()=>{
  const open=(name,version,create)=>new Promise((res,rej)=>{const q=indexedDB.open(name,version);q.onupgradeneeded=()=>create(q.result);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
  const put=(db,store,rows,keys)=>new Promise((res,rej)=>{const t=db.transaction(store,'readwrite');rows.forEach((r,i)=>keys?t.objectStore(store).put(r,keys[i]):t.objectStore(store).put(r));t.oncomplete=res;t.onabort=()=>rej(t.error)});
  const s=await open('xensonar-melodic-samples',3,d=>d.createObjectStore('samples',{keyPath:'id'}));
  await put(s,'samples',[{id:'sample-old',name:'Old field recording',createdAt:1,blob:new Blob([new Uint8Array(3*1024*1024)],{type:'audio/wav'})},{id:'sample-used',name:'Used in session',createdAt:2,blob:new Blob([new Uint8Array(1024*200)])}]);s.close();
  const m=await open('xensonar-master-long-sessions-v1',1,d=>{d.createObjectStore('pcm');d.createObjectStore('takes',{keyPath:'id'})});
  const chunk=new Blob([new Uint8Array(1024)]);
  await put(m,'pcm',[chunk,chunk,chunk,chunk,chunk],['lm-a-0000000','lm-a-0000001','lm-a-0000002','lm-orphan-0000000','lm-orphan-0000001']);
  await put(m,'takes',[{id:'lm-a',status:'ready',frames:48000*90,sampleRate:48000,parts:3,createdAt:Date.now()-86400000,filenameBase:'jam'}]);m.close();
  const ws=JSON.parse(localStorage.getItem('xensonar.working-session.v1')||'{}');ws.__eyeTestRef='sample:sample-used';localStorage.setItem('xensonar.working-session.v1',JSON.stringify(ws));
 });
 await p.getByRole('button',{name:'Open Package Station',exact:true}).click();await p.waitForTimeout(500);
 assert.equal(await p.getByRole('complementary',{name:'Package Contents'}).count(),0,'contents closed by default');
 const pop1=await p.locator('[data-xen-package-popup]').boundingBox();
 
 await p.getByRole('button',{name:'Choose package contents'}).click();await p.waitForTimeout(300);
 assert.equal(await p.getByRole('complementary',{name:'Package Contents'}).count(),1);
 const pop2=await p.locator('[data-xen-package-popup]').boundingBox();assert.deepEqual(pop1,pop2,'popup size unchanged');
 
 await p.getByRole('button',{name:'Choose package contents'}).click();
 await p.getByRole('button',{name:'Open Archive Inventory'}).click();await p.waitForSelector('.xen-eye-area');await p.waitForTimeout(800);
 
 const rows=await p.$$eval('.xen-eye-row',a=>a.map(x=>(x.querySelector('.xen-eye-check')?'[x] ':'['+(x.querySelector('.xen-eye-lock')?.textContent||'?')+'] ')+x.querySelector('strong').textContent+' | '+x.querySelector('.xen-eye-name span').textContent));
 assert(rows.some(r=>/^\[x\] Master recording · jam/.test(r)),'recording is one deletable row');assert.equal(rows.filter(r=>/Master recording/.test(r)).length,1);assert(rows.some(r=>/^\[x\] Unfinished recording fragments · 2 batches/.test(r)));assert(rows.every(r=>!/^\[x\]/.test(r)||/recording|fragments|Old field|Used in session/.test(r)),'boxes only on deletable entries');
 // referenced sample must refuse
 await p.getByRole('checkbox',{name:'Select Used in session for deletion'}).check().catch(()=>{});await p.waitForTimeout(200);
 assert.match(await p.locator('.xen-eye-status.is-warn').innerText(),/Still used in the current main room/);
 assert(!(await p.getByRole('checkbox',{name:'Select Used in session for deletion'}).isChecked()));
 await p.getByRole('checkbox',{name:'Select Old field recording for deletion'}).check();
 await p.getByRole('checkbox',{name:/Select Master recording · jam/}).check();
 await p.getByRole('checkbox',{name:/Select Unfinished recording fragments/}).check();
 
 await p.getByRole('button',{name:/Delete selected \(3\)/}).click();await p.waitForSelector('.xen-eye-confirm');
 
 await p.locator('.xen-eye-confirm .xen-library-delete-approve').click();
 await p.waitForFunction(()=>/Deleted/.test(document.querySelector('.xen-eye-status.is-good')?.textContent||''),null,{timeout:20000});
 assert.match(await p.locator('.xen-eye-status.is-good').innerText(),/Deleted 3 entries/);
 const left=await p.evaluate(async()=>{const rd=(n,st)=>new Promise(r=>{const q=indexedDB.open(n);q.onsuccess=()=>{const d=q.result;const t=d.transaction(st);const g=t.objectStore(st).getAllKeys();g.onsuccess=()=>{d.close();r(g.result)}}});return {samples:await rd('xensonar-melodic-samples','samples'),pcm:await rd('xensonar-master-long-sessions-v1','pcm'),takes:await rd('xensonar-master-long-sessions-v1','takes')}});
 assert.deepEqual(left,{samples:['sample-used'],pcm:[],takes:[]});
 assert.deepEqual(errs,[]);console.log('PASS package eye cleanup');await b.close()})().catch(e=>{console.error(e);process.exit(1)});
