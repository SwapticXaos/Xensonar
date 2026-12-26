'use strict';
/* Checks docs/agent-harness/capabilities.json against the running page: which global entry points exist, and when?
 *   node tools/bindings/reach.cjs [index.html] [--json file]
 * Stages: start (nothing clicked) -> every lazy chunk loaded through __XenLazyLoader, still without a click or a room change.
 * Apart from three sample calls this checks presence only, so "present" does not mean "does the right thing". */
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const root=path.join(__dirname,'../..'),page=path.resolve(process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:path.join(root,'index.html'));
const caps=JSON.parse(fs.readFileSync(path.join(root,'docs/agent-harness/capabilities.json'),'utf8')).capabilities;
const want=[];for(const c of caps)for(const e of c.entryPoints)if(/^globalThis/.test(e.scope))for(const m of e.symbol.matchAll(/(?:globalThis\.|window\.)?([A-Za-z_$][\w$]*)(\.\w+)?/g))
 if(/xen|createRich/i.test(m[1])&&!want.some(w=>w.name===m[1]&&w.id===c.id))want.push({id:c.id,name:m[1],readiness:c.agentAddressability.readiness});
(async()=>{const b=await chromium.launch();try{const p=await(await b.newContext({viewport:{width:1500,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,160)));
 await p.goto('file://'+page);await p.waitForFunction(()=>window.__XenLazyLoader&&document.querySelector('.xen-h1-room-btn'),null,{timeout:60000});await p.waitForTimeout(2500);
 const look=()=>p.evaluate(ns=>Object.fromEntries(ns.map(n=>{const d=Object.getOwnPropertyDescriptor(window,n);return [n,!d?null:d.get?'lazy getter':typeof d.value]})),want.map(w=>w.name));
 const s0=await look();
 const failed=await p.evaluate(()=>{const L=window.__XenLazyLoader,bad=[];for(const e of document.querySelectorAll('script[id^="xen-chunk-"],script[id^="xen-room-"]')){const m=e.id.match(/^xen-(chunk|room)-(.+)$/);
  try{m[1]==='room'?L.loadRoom(m[2]):L.loadChunk(m[2])}catch(x){bad.push(e.id+': '+String(x.message).slice(0,90))}}return bad});await p.waitForTimeout(1500);
 const s1=await look();
 /* three musical calls, still without a click: does "present" also mean "answers"? */
 const calls=await p.evaluate(async()=>{const o={},t=async(n,f)=>{try{o[n]=await f()}catch(e){o[n]='FAILED '+String(e.message).slice(0,120)}};
  await t('grid: switch to Bohlen-Pierce',async()=>{const ok=__XenLiveGrid.set({tuning:'bp',rootHz:220});await new Promise(r=>setTimeout(r,400));const g=__XenLiveGrid.snapshot();return {ok,tuning:g?.tuning,period:Math.round(g?.period),rootHz:g?.rootHz}});
  await t('bass duck: depth 0.5',()=>{__XenBassDuck.set({depth:.5});return __XenBassDuck.snapshot()});
  await t('wave core: loudness (LUFS) of a -12 dBFS stereo sine',()=>{const n=48000,x=new Float32Array(n).map((_,i)=>.25*Math.sin(i*2*Math.PI*1000/48000));return __XenWaveCoreW01.loudness([x,x.slice()],48000).integrated});
  return o});
 for(const [n,v] of Object.entries(calls))console.log('call   '+n+': '+JSON.stringify(v).slice(0,220));
 const rows=want.map(w=>({...w,start:s0[w.name],afterLoad:s1[w.name]}));
 for(const r of rows)console.log((r.start?'start  ':r.afterLoad?'later  ':'absent ')+String(r.start||r.afterLoad||'-').padEnd(12),r.name.padEnd(40),r.readiness.padEnd(24),r.id);
 console.log('at start',rows.filter(r=>r.start).length,'after loading',rows.filter(r=>!r.start&&r.afterLoad).length,'absent',rows.filter(r=>!r.start&&!r.afterLoad).length,'page errors',errors.length,errors,'not loadable',failed);
 const i=process.argv.indexOf('--json');if(i>0)fs.writeFileSync(process.argv[i+1],JSON.stringify({rows},null,1));
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
