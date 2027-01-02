'use strict';
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const url = process.env.XEN_PROBE_URL || require('node:url').pathToFileURL(path.resolve(process.argv[2] || 'dist/XenSonar_PROBE.html')).href;
(async () => {
  const b = await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  try {
    const p = await b.newPage({viewport:{width:1500,height:950}});
    const errors = [];
    p.on('pageerror', e=>errors.push(e.message));
    await p.goto(url);
    const E = code => p.evaluate(s=>window.__xenProbe.draw.evalInBundle(s),code);
    await p.waitForFunction(()=>window.__xenProbe?.draw);
    const results = await E(`(async()=>{
      const tracks=__mlLiveGroups().map((g,i)=>({id:'track'+i,enabled:true,volume:.8,pan:0,instrumentPreset:g.options[0].id}));
      const notes=tracks.flatMap((t,i)=>[0,1].map(j=>({id:t.id+j,trackId:t.id,channelIndex:j,startStep:i+j,lengthSteps:3,velocity:.8})));
      const composer={tracks,notes,activeTrackIds:tracks.map(t=>t.id),pitchSteps:[{ratio:1},{ratio:1.5}],stepsPerBar:16,beatsPerBar:4,bars:1,baseHz:220};
      const req={composer,bpm:120,trackIds:composer.activeTrackIds,bars:1,loop:true};
      const mix=await z$(req,{excludeDrums:true});
      const stats=b=>[b.numberOfChannels,b.getChannelData(0).reduce((a,v)=>Math.max(a,Math.abs(v)),0)];
      if(!await hh(req))throw Error('Playback declined');
      try {
        const session=b9e();
        return [stats(mix),...[...session.stemBuffers.values()].map(stats)];
      } finally { hS(); }
    })()`);
    console.log(results);
    assert.equal(results.length,4);
    for(const [channels,peak] of results){assert.equal(channels,2);assert.ok(Number.isFinite(peak)&&peak>.001);}
    await p.locator('button',{hasText:'MATERIAL FORGE'}).first().click();
    await p.locator('button',{hasText:'MELODIC LOOP'}).first().click();
    await p.locator('[data-ml-instrument-card]').first().locator('.melodic-card-sound-select button').click();
    const text=await p.locator('.melodic-card-sound-menu').first().innerText();
    for(const name of ['Glass Orbit','Stretched World','Liquid Bell']) assert.ok(text.includes(name),name);
    await p.evaluate(()=>{window.melodicErrors=[]; window.addEventListener('xensonar:melodic-error',e=>window.melodicErrors.push(String(e.detail)));});
    const names=['Glass Orbit','Stretched World','Liquid Bell'];
    for(const [i,name] of names.entries()){
      const card=p.locator('[data-ml-instrument-card]').nth(i);
      if(i) await card.locator('.melodic-card-sound-select button').click();
      await card.getByRole('option',{name,exact:true}).click();
      await p.waitForTimeout(600);
    }
    for(const [i,name] of names.entries()) assert.ok((await p.locator('[data-ml-instrument-card]').nth(i).innerText()).includes(name),name);
    assert.deepEqual(await p.evaluate(()=>window.melodicErrors),[]);
    assert.deepEqual(errors,[]);
  } finally { await b.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
