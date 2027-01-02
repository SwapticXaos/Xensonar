'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=file=>fs.readFileSync(require('node:path').resolve(__dirname,'../src',file),'utf8');

test('melodic clock follows actual output across delayed frames and a seek',()=>{
  const text=read('startup/02_runtime_hygiene.js');
  const code=text.slice(text.indexOf('const __xenVisualClock='),text.indexOf('const __xenFocusArbitrator='));
  let now=5000, head=2;
  const clock=new Function('performance',code+';return __xenVisualClock')({now:()=>now});
  const ctx={sampleRate:48000,state:'running',outputLatency:.02,
    get currentTime(){return head+.21;},
    getOutputTimestamp(){return {contextTime:head,performanceTime:now};}};
  const st=clock.create(ctx,2.1);
  st.followOutput=true;
  const tick=start=>clock.stepAudible(st,ctx,start,now);
  assert.equal(tick(2.1),0);
  now+=200; head+=.2;
  assert.ok(Math.abs(tick(2.1)-.1)<1e-8);
  now+=900; head+=.9;
  assert.ok(Math.abs(tick(2.1)-1)<1e-8);
  clock.invalidateAnchor(st,ctx,3.3);
  assert.equal(tick(3.3),0);
  now+=350; head+=.35;
  assert.ok(Math.abs(tick(3.3)-.15)<1e-8);
});

test('all stems and the playhead get the same future anchor even after expensive folding',()=>{
  const text=read('forge_and_melodic/04_render_cache_and_stems.js');
  const code=text.slice(text.indexOf('function __mlLaunchStemSources('),text.indexOf('/* DRUM-ECHO-LANES-01 (preview playback)'));
  const calls=[];
  const ctx={currentTime:1,createBufferSource:()=>({connect(){},start(t,off){calls.push([t,off]);}})};
  const launch=new Function('__mlStemPeriodSec','__mlFoldedLoop','Mx',code+';return __mlLaunchStemSources')(
    (_,id)=>id==='drum'?1:2, b=>{ctx.currentTime+=.06;return b;},()=>{});
  const session={ctx,stemBuffers:new Map([['one',{duration:2}],['drum',{duration:1}]]),stemGains:new Map()};
  launch(session,1.5,1.02);
  assert.ok(session.startTime>ctx.currentTime);
  assert.deepEqual(calls,[[session.startTime,1.5],[session.startTime,.5]]);
});

test('large audio buffers, suspension and latency jitter do not skip or rewind the loop',()=>{
  const text=read('startup/02_runtime_hygiene.js');
  const code=text.slice(text.indexOf('const __xenVisualClock='),text.indexOf('const __xenFocusArbitrator='));
  const clock=new Function('performance',code+';return __xenVisualClock')({now:()=>6000});
  let head=5;
  const ctx={sampleRate:48000,state:'running',baseLatency:.151,outputLatency:.426,currentTime:5.48,
    getOutputTimestamp(){return {contextTime:head,performanceTime:5900};}};
  const st=clock.create(ctx,5);
  st.followOutput=true;
  const tick=()=>clock.stepAudible(st,ctx,5,6000);
  assert.ok(Math.abs(tick()-.1)<1e-8);
  head-=.01;
  assert.ok(Math.abs(tick()-.1)<1e-8);
  ctx.state='suspended'; head+=.1;
  assert.ok(Math.abs(tick()-.1)<1e-8);
});
