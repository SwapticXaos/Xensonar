'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
  const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  try {
    const p=await browser.newPage({viewport:{width:1440,height:1000}});
    const file=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
    await p.route('http://localhost/**',route=>route.fulfill({path:file,contentType:'text/html'}));
    p.on('pageerror',err=>console.error(err.message));
    await p.goto('http://localhost/');
    const probe=code=>p.evaluate(s=>window.__xenProbe.draw.evalInBundle(s),code);
    await p.waitForFunction(()=>window.__xenProbe?.draw);
    const crop=await probe(`(async()=>{
      const rate=44100, sink=await __xenLongMasterPCM.create(rate);
      for(let s=0;s<301;s++){
        const pair=new Float32Array(rate*2);
        pair.fill(s===300?.25:0,0,2000);
        sink.append(pair.buffer,rate);
        await sink.waitForQueueBelow();
      }
      const meta=await sink.finish();
      const result=await __xenArchiveTakeFile(meta,{range:{startMs:5500,endMs:300500},filenameBase:'Probe',sourceMode:'with_drums'});
      const end=new Float32Array(await result.file.slice(-rate*4,-rate*4+8).arrayBuffer());
      return [result.isCrop,result.effectiveDurationMs,result.file.size,end[0],end[1]];
    })()`);
    console.log('crop',crop);
    assert.deepEqual(crop.slice(0,2),[true,295000]);
    assert.ok(crop[2]>=295*44100*8);
    assert.deepEqual(crop.slice(3),[.25,.25]);
    await p.reload();
    await p.waitForFunction(()=>document.querySelector('.xen-mrec-archive-select')?.value);
    const button=p.locator('[data-xen-send-wave-editor]');
    assert.ok(await button.isEnabled());
    await button.evaluate(b=>b.click());
    const doc=await p.waitForFunction(()=>{
      const x=globalThis.__XenWaveUIW01;
      for(const canvas of document.querySelectorAll('canvas')){
        const d=x?.getEditor(canvas)?.doc;
        if(d?.frames) return [d.frames/d.sampleRate,d.channels.length,d.channels[0][Math.round(300.01*d.sampleRate)]];
      }
    },null,{timeout:90000});
    const result=await doc.jsonValue();
    console.log('Wave Editor',result);
    assert.ok(Math.abs(result[0]-301)<.001);
    assert.equal(result[1],2);
    assert.ok(Math.abs(result[2]-.25)<.001);
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
