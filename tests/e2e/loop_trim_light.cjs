'use strict';
// LOOP-TRIM-LIGHT-01 (real app): a pure trim in the Loop Editor renders nothing. The edit is published without PCM (the live voice plays the
// original take with narrower loop bounds). PCM is made only on demand: running preview, Save (WAV once), added silent bars.
// A Session restore of a pure trim decodes nothing.
// Usage: node tests/e2e/loop_trim_light.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const ctx=await b.newContext({viewport:{width:1440,height:1000}});
 await ctx.addInitScript(()=>{window.__renders=0;window.__decodes=0;const d=BaseAudioContext.prototype.decodeAudioData;BaseAudioContext.prototype.decodeAudioData=function(){window.__decodes++;return d.apply(this,arguments)}});
 const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const phase=()=>E('__XenLoopRec.snapshot().phase');const takes=()=>E('JSON.stringify(bs().entries.filter(e=>e.sessionTake).map(e=>({id:e.id,bars:e.bars})))').then(JSON.parse);
 const before=await takes();const btn=p.locator('[data-xen-loop-rec]');const press=()=>btn.evaluate(e=>e.click());await press();
 for(let i=0;i<80&&await phase()!=='recording';i++)await p.waitForTimeout(100);
 const barSec=240/Number(await E('__NodalBallGrid.params().quantizeBpm||108'));
 await p.keyboard.down('q');await p.waitForTimeout(barSec*1000*3.3);await press();await p.keyboard.up('q');
 for(let i=0;i<150;i++){if((await takes()).length>before.length)break;await p.waitForTimeout(100)}
 const take=(await takes()).find(x=>!before.some(y=>y.id===x.id));assert(take&&take.bars>=3,'a take of at least three bars: '+JSON.stringify(take));
 await E(`(()=>{const o=__xenRackRenderBarEdit;__xenRackRenderBarEdit=function(){window.__renders++;return o.apply(this,arguments)};return 1})()`);
 const tile=p.locator('[data-xen-shortcut-id="'+take.id+'"]').first();await tile.scrollIntoViewIfNeeded();await tile.click({button:'right'});
 const dlg=p.getByRole('dialog',{name:'Material Loop Editor'});await dlg.waitFor();await dlg.locator('[data-xen-loop-bar-map]').waitFor();await p.waitForTimeout(1200);
 const edit=()=>E(`JSON.stringify((e=>e&&{front:e.front,back:e.back,bars:e.bars,pcm:!!e.pcm,duration:e.duration})(__XenRackLiveBarEdits.get(${JSON.stringify(take.id)})))`).then(JSON.parse);
 const key=async(edge,k)=>{await dlg.locator('.xen-loop-bar-handle[data-edge="'+edge+'"]').focus();await p.keyboard.press(k);await p.waitForTimeout(400)};
 // trims: light edits, nothing rendered
 await key('front','ArrowRight');await key('back','ArrowLeft');await key('back','ArrowRight');
 let e1=await edit();assert.deepEqual({...e1,duration:undefined},{front:-1,back:0,bars:take.bars-1,pcm:false,duration:undefined},'a pure trim is a light edit: '+JSON.stringify(e1));
 assert(Math.abs(e1.duration-(take.bars-1)*barSec)<.01,'its duration is the trimmed bars: '+e1.duration);
 assert.equal(await p.evaluate(()=>__renders),0,'no PCM rendered for trims');
 // preview renders on demand, and follows a trim while it runs
 await dlg.getByRole('button',{name:/Preview in loop/}).click();await p.waitForTimeout(800);
 assert.equal(await dlg.getByRole('button',{name:/Stop loop/}).count(),1,'the preview plays');const r1=await p.evaluate(()=>__renders);assert(r1>=1,'preview renders the PCM: '+r1);
 await key('back','ArrowLeft');await p.waitForTimeout(500);assert(await p.evaluate(()=>__renders)>r1,'a running preview follows the next trim');
 assert.equal((await edit()).pcm,false,'the live edit stays light');
 await dlg.getByRole('button',{name:/Stop loop/}).click();await p.waitForTimeout(300);
 // an added silent bar needs PCM (live)
 const r2=await p.evaluate(()=>__renders);await key('back','ArrowRight');await key('back','ArrowRight');await p.waitForTimeout(600);
 const e2=await edit();assert.equal(e2.back,1);assert.equal(e2.pcm,true,'a silent bar is a PCM edit');assert(await p.evaluate(()=>__renders)>r2);
 await key('back','ArrowLeft');await p.waitForTimeout(400);assert.equal((await edit()).pcm,false,'back to a trim: light again');
 // Save renders the WAV once
 const ids0=JSON.parse(await E('JSON.stringify(bs().entries.map(e=>e.id))'));const n0=ids0.length;const r3=await p.evaluate(()=>__renders);
 await dlg.locator('.xen-rack-bar-save').click();for(let i=0;i<60&&await E('bs().entries.length')===n0;i++)await p.waitForTimeout(100);
 const saved=JSON.parse(await E('JSON.stringify((e=>({bars:e.bars,size:e.blob?.size}))(bs().entries.find(e=>!'+JSON.stringify(ids0)+'.includes(e.id))))'));
 assert.equal(saved.bars,take.bars-1,'Save stores the trimmed loop');assert(saved.size>1000,'with audio');assert.equal(await p.evaluate(()=>__renders),r3+1,'one render for Save');
 // Session restore of a pure trim decodes nothing
 const d0=await p.evaluate(()=>__decodes);
 await E(`(()=>{__XenRackLiveBarEdits.restoreSession([{id:${JSON.stringify(take.id)},front:-1,back:-1}],bs().entries.filter(e=>e.id===${JSON.stringify(take.id)}).map(e=>({kind:'material',id:e.id,name:e.name})));return 1})()`);
 for(let i=0;i<30&&!(await edit());i++)await p.waitForTimeout(100);
 const e3=await edit();assert.deepEqual({front:e3.front,back:e3.back,pcm:e3.pcm},{front:-1,back:-1,pcm:false},'restored trim: '+JSON.stringify(e3));
 assert.equal(await p.evaluate(()=>__decodes),d0,'no decode for a restored trim');
 assert.deepEqual(errors,[]);console.log('PASS LOOP-TRIM-LIGHT-01 trims publish without PCM (0 renders), preview and Save render on demand, silent bars render, restored trim decodes nothing');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
