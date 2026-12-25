'use strict';
// Audit 2026-12-25 (real app): the main bundle is a module, so vm tests cannot prove these two.
//   1. room boundaries reach the shadow ledger (globalThis.__XenTs_units), and the Multitrack and Psy Lab rooms agree with their contracts;
//   2. every IndexedDB database the running app created is in XEN_IDB_CATALOG with exactly this version and these stores.
// Usage: node tests/e2e/ts_boundary_shadow_and_idb_catalog.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1500,height:1000}})).newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(3500);
 const room=re=>p.evaluate(s=>[...document.querySelectorAll('header button')].find(x=>new RegExp(s).test(x.innerText)&&x.offsetParent).click(),re);
 await room('MULTITRACK');await p.waitForSelector('[data-xmt-tempo]',{timeout:30000});await p.waitForTimeout(800);
 await p.getByLabel('Arrangement name').fill('Ledger');await p.waitForTimeout(900);
 await room('PSY LAB');await p.waitForTimeout(3000);

 const shadow=await p.evaluate(()=>window.__XenRuntimeHygiene.boundaryShadow());
 for(const name of ['multitrack.project.load','psylab.store.save'])assert.ok(shadow.byBoundary[name]?.checked>0,name+' is checked in the real app: '+JSON.stringify(shadow));
 assert.equal(shadow.totalMismatches,0,'no drift: '+JSON.stringify(shadow));

 const catalog=JSON.parse(await p.evaluate(()=>window.__xenProbe.draw.evalInBundle('JSON.stringify(__XenTs_versionedStore.XEN_IDB_CATALOG)')));
 const real=await p.evaluate(async()=>{const out=[];for(const {name,version} of await indexedDB.databases()){
  const stores=await new Promise((ok,no)=>{const q=indexedDB.open(name);q.onerror=()=>no(q.error);q.onsuccess=()=>{const s=[...q.result.objectStoreNames];q.result.close();ok(s)}});out.push({name,version,stores})}return out});
 assert.ok(real.length>=5,'the app created databases: '+real.map(d=>d.name));
 for(const d of real){const c=catalog.find(x=>x.dbName===d.name);assert.ok(c,d.name+' is in the catalog');
  assert.deepEqual({version:c.version,stores:[...c.stores].sort()},{version:d.version,stores:d.stores.sort()},d.name)}
 assert.deepEqual(errors,[],'no page errors');await b.close();
 console.log('ts_boundary_shadow_and_idb_catalog OK: '+shadow.totalChecked+' checks, '+real.length+' databases ('+real.map(d=>d.name.replace('xensonar-','')).join(', ')+')');
})().catch(e=>{console.error(e);process.exit(1)});
