'use strict';
// LOOP-EDIT-SMOOTH-01 / LOOP-TRIM-LIVE-01 (real app, audio output measured): a Loop-Rec take plays live on the Material Track while its bars are
// edited in the Loop Editor (Quick Rack tile → handles / arrow keys).
//  - a pure trim (also undoing it) moves the loop bounds of the RUNNING phase player at the next bar: no new player, no handoff;
//  - an added silent bar needs edited PCM: handed over at the next bar with a crossfade.
// Measured on the rendered output (AudioWorklet tap, tests/helpers/output_tap_init.js): no sample jump near any crop or handoff, also when edits
// follow each other faster than a bar.
// Usage: node tests/e2e/loop_edit_live_smooth.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const ctx=await b.newContext({viewport:{width:1440,height:1000}});
 await ctx.addInitScript({path:path.join(__dirname,'..','helpers','output_tap_init.js')});const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const phase=()=>E('__XenLoopRec.snapshot().phase');const takes=()=>E('JSON.stringify(bs().entries.filter(e=>e.sessionTake).map(e=>({id:e.id,bars:e.bars})))').then(JSON.parse);
 const before=await takes();const btn=p.locator('[data-xen-loop-rec]');const press=()=>btn.evaluate(e=>e.click());await press();
 for(let i=0;i<80&&await phase()!=='recording';i++)await p.waitForTimeout(100);assert.equal(await phase(),'recording');
 const barSec=240/Number(await E('__NodalBallGrid.params().quantizeBpm||108'));
 await p.keyboard.down('q');await p.waitForTimeout(barSec*1000*4.3);await press();await p.keyboard.up('q');
 for(let i=0;i<150;i++){if((await takes()).length>before.length)break;await p.waitForTimeout(100)}
 const take=(await takes()).find(x=>!before.some(y=>y.id===x.id));assert(take&&take.bars>=3,'a take of at least three bars: '+JSON.stringify(take));
 await p.waitForTimeout(barSec*1500);
 const tile=p.locator('[data-xen-shortcut-id="'+take.id+'"]').first();await tile.scrollIntoViewIfNeeded();await tile.click({button:'right'});
 const dlg=p.getByRole('dialog',{name:'Material Loop Editor'});await dlg.waitFor();await dlg.locator('[data-xen-loop-bar-map]').waitFor();await p.waitForTimeout(1500);
 /* every scheduled handoff (fade-in of the new player) is logged with its audio time */
 await E(`(()=>{globalThis.__handoffs=[];const o=__xenLRF53Fade;__xenLRF53Fade=function(param,ctx,at,seconds,level,desc){if(!desc)globalThis.__handoffs.push(at);return o.apply(this,arguments)};return 1})()`);
 await p.evaluate(()=>__tapFlush());await p.evaluate(()=>__tapReset());
 const key=async(edge,k)=>{await dlg.locator('.xen-loop-bar-handle[data-edge="'+edge+'"]').focus();await p.keyboard.press(k)};
 const crops=()=>E('JSON.stringify((globalThis.__XEN_LOOP_TRIM_LIVE__||[]).map(c=>c.at))').then(JSON.parse);
 /* trims only: slow, then faster than a bar */
 for(const [e,k] of [['front','ArrowRight'],['back','ArrowLeft'],['front','ArrowLeft'],['back','ArrowRight']]){await key(e,k);await p.waitForTimeout(barSec*1000*1.6)}
 for(const [e,k] of [['front','ArrowRight'],['front','ArrowLeft'],['back','ArrowLeft'],['back','ArrowRight'],['back','ArrowLeft']]){await key(e,k);await p.waitForTimeout(150)}
 await p.waitForTimeout(barSec*2500);
 const cropTimes=await crops(),trimHandoffs=JSON.parse(await E('JSON.stringify(globalThis.__handoffs)'));
 assert(cropTimes.length>=6,'pure trims move the loop bounds of the running player: '+cropTimes.length);
 assert.deepEqual(trimHandoffs,[],'a pure trim needs no new player / no handoff');
 /* an added silent bar: edited PCM, regular handoff */
 await key('back','ArrowRight');await p.waitForTimeout(150);await key('back','ArrowRight');await p.waitForTimeout(barSec*2500);
 await p.evaluate(()=>__tapFlush());
 const result=await p.evaluate(()=>__tapAnalyse());const handoffs=JSON.parse(await E('JSON.stringify(globalThis.__handoffs)'));
 assert(result&&result.rms>.02,'the loop sounds during the edits: '+JSON.stringify(result&&{rms:result.rms,s:result.seconds}));
 assert(handoffs.length>=1,'the silent bar is handed over: '+handoffs.length);
 const nearCrop=result.events.filter(e=>cropTimes.some(t=>e.ctx>t-.05&&e.ctx<t+.08));
 assert.deepEqual(nearCrop,[],'no sample jump at a live crop (crops at '+cropTimes.map(t=>t.toFixed(2)).join(', ')+')');
 const near=result.events.filter(e=>handoffs.some(t=>e.ctx>t-.3&&e.ctx<t+.08));
 assert.deepEqual(near,[],'no sample jump within 300 ms before / 80 ms after a handoff (handoffs at '+handoffs.map(t=>t.toFixed(2)).join(', ')+')');
 assert.deepEqual(errors,[]);console.log('PASS LOOP-TRIM-LIVE-01 · '+cropTimes.length+' live crops on the running player ('+new Set(cropTimes.map(t=>t.toFixed(3))).size+' bar boundaries, 0 handoffs), '+handoffs.length+' handoff(s) for the silent bar, '+result.seconds+' s measured, 0 jumps at the handoffs ('+result.events.length+' elsewhere: note onsets of the take)');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
