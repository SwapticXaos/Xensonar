'use strict';
// LOOP-TRIM-LIVE-01 (real app bundle, phase-player worklet in an OfflineAudioContext, sample-exact):
//  1. untrimmed loop (crop = the take's own loop) plays the source bit-exactly, no seam processing;
//  2. a trimmed loop wraps from its end into its start with the continuation blend: no jump, back on the source exactly after the blend;
//  3. a crop sent to the RUNNING player at a bar keeps the playhead (output = source, sample-exact, across the crop time), the new end wraps smoothly;
//  4. a crop that has to move the playhead (it lies in a removed bar) blends over: no jump.
// Usage: node tests/e2e/loop_trim_live_worklet.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext()).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(3500);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 await E(`(()=>{globalThis.__trimRun=async(cfg)=>{
  const sr=48000,secs=cfg.secs,ctx=new OfflineAudioContext(2,sr*secs,sr),src=ctx.createBuffer(2,sr*4,sr);
  for(let c=0;c<2;c++){const x=src.getChannelData(c);for(let i=0;i<x.length;i++)x[i]=.5*Math.sin(2*Math.PI*220.7*i/sr)+.2*Math.sin(2*Math.PI*523.3*i/sr+c)}
  const player=await __XenMaterialPhase.create(ctx,src);if(!player)throw Error('no phase player');player.node.connect(ctx.destination);
  player.start({startAtSec:cfg.startAt,playbackRate:1,bpm:60,loopStartSec:cfg.loop[0],loopEndSec:cfg.loop[1],naturalStartSec:0,naturalEndSec:4},cfg.offset,0,'granular','trim-test','soft');
  if(cfg.crop)ctx.suspend(.5).then(()=>{player.crop({loopStartSec:cfg.crop[0],loopEndSec:cfg.crop[1],naturalStartSec:0,naturalEndSec:4},cfg.cropAt,cfg.cropOffset);ctx.resume()});
  await new Promise(r=>setTimeout(r,60));const out=(await ctx.startRendering()).getChannelData(0),x=src.getChannelData(0);
  const d2=(a,i)=>Math.abs(a[i]-2*a[i-1]+a[i-2]);const span=(a,from,to)=>{let m=0;for(let i=Math.max(2,Math.round(from*sr));i<Math.round(to*sr);i++)m=Math.max(m,d2(a,i));return m};
  const diff=(from,to,map)=>{let m=0;for(let i=Math.round(from*sr);i<Math.round(to*sr);i++)m=Math.max(m,Math.abs(out[i]-x[map(i)]));return m};
  const res={floor:span(x,.01,3.99)};for(const [k,v] of Object.entries(cfg.measure))res[k]=v[0]==='d2'?span(out,v[1],v[2]):diff(v[1],v[2],eval(v[3]));
  player.dispose();return JSON.stringify(res)};return 1})()`);
 const run=async cfg=>JSON.parse(await E('__trimRun('+JSON.stringify(cfg)+')'));
 const sr=48000,rawJump=(a,b)=>{const f=i=>.5*Math.sin(2*Math.PI*220.7*i/sr)+.2*Math.sin(2*Math.PI*523.3*i/sr);return Math.abs(f(a)-2*f(b-1)+f(b-2))};
 // 1. untrimmed: bit-exact, wrap at 4 s like the source
 const r1=await run({secs:5,startAt:.1,loop:[0,4],offset:0,measure:{exact:['diff',.1,4.09,'i=>i-4800'],wrap:['d2',4.05,4.15]}});
 assert.equal(r1.exact,0,'an untrimmed loop plays the source bit-exactly: '+JSON.stringify(r1));
 // 2. trimmed [1,3): wrap at t=2.1 (3 s → 1 s)
 const raw=rawJump(sr,3*sr);
 const r2=await run({secs:3,startAt:.1,loop:[1,3],offset:1,measure:{before:['diff',.1,2.09,'i=>i-4800+48000'],wrap:['d2',2.09,2.13],after:['diff',2.12,2.6,'i=>i-2.1*48000+48000']}});
 assert(raw>.01,'the raw wrap would jump: '+raw);
 assert.equal(r2.before,0,'before the wrap: the source exactly');
 assert(r2.wrap<3*r2.floor+1e-3,'the trimmed wrap is smooth (2nd difference '+r2.wrap.toExponential(2)+' vs signal '+r2.floor.toExponential(2)+', raw jump '+raw.toExponential(2)+')');
 assert(r2.after<1e-6,'after the blend the loop start plays exactly: '+r2.after);
 // 3. live crop on the running player: untrimmed [0,4) from 0, crop to [1,3) at t=2.1 (source place 2.0, kept) → wraps at t=3.1 to 1 s
 const r3=await run({secs:4,startAt:.1,loop:[0,4],offset:0,crop:[1,3],cropAt:2.1,cropOffset:2,measure:{through:['diff',.1,3.09,'i=>i-4800'],wrap:['d2',3.09,3.13],after:['diff',3.12,3.6,'i=>i-3.1*48000+48000']}});
 assert.equal(r3.through,0,'the crop keeps the playhead: output = source sample-exactly across the crop time');
 assert(r3.wrap<3*r3.floor+1e-3,'the new end wraps smoothly: '+JSON.stringify(r3));assert(r3.after<1e-6,'then the new loop start exactly: '+r3.after);
 // 4. crop that removes the bar the playhead is in: at t=2.1 (source 2.0) crop to [0,1) → offset 0 (jump) → blended
 const r4=await run({secs:3,startAt:.1,loop:[0,4],offset:0,crop:[0,1],cropAt:2.1,cropOffset:0,measure:{jump:['d2',2.09,2.13],after:['diff',2.12,2.6,'i=>i-2.1*48000']}});
 assert(r4.jump<3*r4.floor+1e-3,'a moved playhead is blended, no jump: '+JSON.stringify(r4));assert(r4.after<1e-6,'then the new place exactly: '+r4.after);
 assert.deepEqual(errors,[]);
 console.log('PASS LOOP-TRIM-LIVE-01 worklet · untrimmed bit-exact · trimmed wrap 2nd diff '+r2.wrap.toExponential(2)+' (signal '+r2.floor.toExponential(2)+', raw jump '+raw.toExponential(2)+') · live crop keeps the playhead sample-exactly · moved playhead blended '+r4.jump.toExponential(2));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
