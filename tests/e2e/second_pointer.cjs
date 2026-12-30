'use strict';
// SECOND-POINTER-01 (real app): the Root Follow Loop follows a second, invisible pointer while mouse and keys stay free.
//  - off (the default): no sound without the mouse over the playing field, as before
//  - set(position): the loop plays without the mouse, and its measured pitch follows the position
//  - mouse and keyboard notes do not move it; release() gives the loop back to the mouse
//  - the switch in the Root Follow window turns the slow curve on and off
// Usage: node tests/e2e/second_pointer.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1440,height:1200}})).newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+html);await p.waitForFunction(()=>window.__xenProbe&&__xenProbe.bridge.available()&&__xenProbe.bridge.bootDone(),null,{timeout:60000});await p.waitForTimeout(1500);
 const E=c=>p.evaluate(c=>__xenProbe.draw.evalInBundle(c),c);
 await p.getByRole('button',{name:'Power',exact:true}).click();await p.waitForFunction(()=>!!__XenLiveStemSource.get());await p.mouse.move(5,5);
 await p.evaluate(()=>__xenProbe.bridge.patch({drumActive:false,bassActive:false,keyboardMixVolume:0}));
 // a steady 220 Hz tone as Root Follow Loop: what comes out tells the root it follows
 const id=await E(`(async()=>{const sr=48000,n=sr*2,L=new Float32Array(n);for(let i=0;i<n;i++)L[i]=.5*Math.sin(2*Math.PI*220*i/sr);const d=await __XenMultitrackInbox.send({channels:[L,L],sampleRate:sr,name:'tone',origin:'probe',bpm:120,bars:1,enqueue:false});return d.entry.id})()`);
 await E(`ri('rootFollowBankMembership',{entryId:'${id}',enabled:true,activate:true})`);await E(`__NodalBallGrid.update({rootFollowLoopActive:true,rootFollowLoopId:'${id}'})`);
 await p.evaluate(()=>{const s=__XenLiveStemSource.get(),a=window.__a=s.ctx.createAnalyser();a.fftSize=32768;a.smoothingTimeConstant=0;s.roleGains.rhythm.connect(a);
  window.__hear=()=>{const t=new Float32Array(32768),f=new Float32Array(a.frequencyBinCount);a.getFloatTimeDomainData(t);a.getFloatFrequencyData(f);const hz=i=>i*s.ctx.sampleRate/32768;let w=0,m=0;let k=0;for(let i=0;i<f.length&&hz(i)<4000;i++)if(hz(i)>20&&f[i]>f[k])k=i;for(let i=Math.max(0,k-12);i<=k+12;i++){const e=10**(f[i]/10);w+=e;m+=e*hz(i)}return {peak:Math.max(...t.map(Math.abs)),hz:m/w}}});
 const hear=async(ms=2500)=>{await p.waitForTimeout(ms);return p.evaluate(()=>__hear())};
 const cents=(a,b)=>1200*Math.log2(a/b);
 let h=await hear();assert.ok(h.peak<.001,'off: silent without the mouse, peak '+h.peak);
 const root=pos=>E(`__XenBassGrid.quantizeRFL(Qa(${1-pos}*ir))`);
 const at=async pos=>{assert.equal(await p.evaluate(x=>__XenSecondPointer.set(x),pos),true);const r=await hear(9000);return {...r,root:await root(pos)}};
 const low=await at(.25),high=await at(.8);
 assert.ok(low.peak>.005&&high.peak>.005,'plays without the mouse: '+low.peak+' '+high.peak);
 const heard=cents(high.hz,low.hz),want=cents(high.root,low.root);assert.ok(want>600,'the two positions are far apart: '+want);
 assert.ok(Math.abs(heard-want)<45,'pitch follows the position: heard '+heard.toFixed(0)+' cents, wanted '+want.toFixed(0));
 // the hand plays: mouse across the field, two keys
 const c=await p.locator('canvas').evaluateAll(cs=>cs.map(c=>c.getBoundingClientRect()).sort((a,b)=>b.width*b.height-a.width*a.height).map(r=>({x:r.x,y:r.y,w:r.width,h:r.height}))[0]);
 await p.mouse.move(c.x+c.w*.4,c.y+c.h*.3);await p.mouse.move(c.x+c.w*.5,c.y+c.h*.9,{steps:8});await p.keyboard.press('a');await p.keyboard.press('g');
 const hand=await hear();assert.ok(Math.abs(cents(hand.hz,high.hz))<45,'mouse and keys do not move it: '+cents(hand.hz,high.hz).toFixed(0)+' cents');
 // back to the mouse, then nothing without it
 await p.evaluate(()=>__XenSecondPointer.release());await p.mouse.move(c.x+c.w*.5,c.y+c.h*.95,{steps:3});const mouse=await hear(4000);
 assert.ok(mouse.peak>.005&&cents(mouse.hz,high.hz)<-300,'released: follows the mouse again, '+cents(mouse.hz,high.hz).toFixed(0)+' cents');
 await p.mouse.move(5,5);h=await hear();assert.ok(h.peak<.001,'released and mouse away: silent, peak '+h.peak);
 assert.equal(await p.evaluate(()=>__XenSecondPointer.set(NaN)),false,'a broken value is refused');assert.equal(await p.evaluate(()=>__XenSecondPointer.isActive()),false);
 // the switch in the window
 await p.evaluate(()=>window.dispatchEvent(new CustomEvent('xensonar:open-root-follow-loop-manager')));const sw=p.getByRole('checkbox',{name:'Second pointer'});if(!await sw.count())await p.getByText('Root Follow').first().click();
 await sw.waitFor();assert.equal(await sw.isChecked(),false,'off by default');await sw.check();assert.equal(await p.evaluate(()=>__XenSecondPointer.mode()),'drift');
 h=await hear();assert.ok(h.peak>.005,'the slow curve plays the loop: '+h.peak);
 const curve=await p.evaluate(()=>{const t=performance.now()/1000,v=[];for(let i=0;i<1200;i++)v.push(__XenSecondPointer.position(t+i*.25));let step=0;for(let i=1;i<v.length;i++)step=Math.max(step,Math.abs(v[i]-v[i-1]));return {min:Math.min(...v),max:Math.max(...v),step}});
 assert.ok(curve.min>=.1&&curve.max<=.9&&curve.max-curve.min>.4&&curve.step<.04,'slow, wide and inside the field: '+JSON.stringify(curve));
 await sw.uncheck();h=await hear();assert.ok(h.peak<.001,'switch off: silent, peak '+h.peak);
 assert.deepEqual(errors,[]);console.log('PASS second pointer: pitch moved '+heard.toFixed(0)+' cents (wanted '+want.toFixed(0)+'), mouse and keys left it alone');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
