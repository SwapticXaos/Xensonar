'use strict';
// LIVE-TEMPO-01 stage 2 (real app): the Material Track loop glides with the Live Room tempo.
// A synthetic 1-bar loop (120 BPM, 2 s) with a short click on every beat plays as Material Track (phase worklet, resampling).
// Its output is captured with audio timestamps; every click must keep the same distance to its beat of the tempo map before,
// during and after a 108 → 140 BPM glide over 2 bars (resampling is exact, so the tolerance is tight), the steps after the glide
// come at 140 BPM, and the loop is not restarted when the glide lands (one phase worklet node).
// Usage: node tests/e2e/live_tempo_material.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1440,height:2200}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript({path:path.join(__dirname,'../helpers/audio_frame_capture.js')});
 await p.addInitScript(()=>{
  window.__cap={nodes:0,capture:null};
  const W=window.AudioWorkletNode;
  window.AudioWorkletNode=class extends W{
   constructor(ctx,name,opt){
    super(ctx,name,opt);
    if(name==='xen-material-phase-v1'){__cap.nodes++;__cap.capture=__xenFrameCapture(this)}
   }
  };
 });
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2000);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 await p.evaluate(x=>__xenProbe.bridge.patch(x),{drumActive:false,bassActive:false});
 const id=await E(`(async()=>{const sr=48000,n=sr*2,L=new Float32Array(n);for(let k=0;k<4;k++)L[k*sr/2]=1;/* one impulse per beat: unambiguous position after resampling */
   const d=await __XenMultitrackInbox.send({channels:[L,L],sampleRate:sr,name:'tempo-click-material',origin:'probe',bpm:120,bars:1,enqueue:false});return d.entry.id})()`);
 await E(`__NodalBallGrid.update({materialLoopActive:true,materialLoopId:'${id}'})`);await p.waitForTimeout(3000);
 await p.waitForFunction(()=>!!__cap.capture);
 await p.evaluate(async()=>{await (await __cap.capture).start()});await p.waitForTimeout(2500);
 const setVal=async(sel,v)=>{await p.evaluate(([sel,v])=>{const el=document.querySelector(sel);const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}))},[sel,v])};
 const setDigitVal=async(sel,v)=>{await p.evaluate(s=>document.querySelector(s)?.focus({preventScroll:true}),sel);await p.keyboard.press('Home');await p.keyboard.type(String(Math.round(Number(v))).padStart(3,'0'))};
 await setVal('[data-xen-tempo-ramp-bars]','2');await setDigitVal('[data-xen-tempo-ramp-to]','140');await p.locator('[data-xen-tempo-ramp-go]').click();
 const win={start:null,end:null};for(let k=0;k<80;k++){await p.waitForTimeout(100);const q=JSON.parse(await E('JSON.stringify({s:__XenLiveTempo.snapshot(),now:__XenLiveTempo.audioNow()})'));if(q.s&&q.s.state==='running'&&win.start===null)win.start=q.now;if(win.start!==null&&!q.s&&win.end===null)win.end=q.now}
 assert.ok(win.start&&win.end,'the glide ran');
 const clicks=await p.evaluate(async()=>{
  const {chunks,sr}=await (await __cap.capture).stop();
  const peaks=[];
  for(const {frame,samples} of chunks)for(let i=0;i<samples.length;i++){
   const magnitude=Math.abs(samples[i]);
   if(magnitude<=.2)continue;
   const at=frame+i,last=peaks.at(-1);
   if(last&&at-last.first<sr*.001){
    if(magnitude>last.magnitude){last.at=at;last.magnitude=magnitude}
   }else if(!last||at-last.first>sr*.15)peaks.push({first:at,at,magnitude});
  }
  return peaks.map(peak=>peak.at/sr);
 });
 // residual of every click to the nearest beat of the map, in milliseconds (beat duration = 60/bpm at that time)
 const res=JSON.parse(await E(`JSON.stringify(${JSON.stringify(clicks)}.map(t=>{const L=__XenLiveTempo,b=L.beatAt(t),n=Math.round(b);return [t,(t-L.timeAt(n))*1000]}))`));
 const ph=t=>t<win.start?'before':t<=win.end+.2?'glide':'after',by={before:[],glide:[],after:[]};for(const [t,r] of res)by[ph(t)].push(r);
 const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]},D=med(by.before),worst=k=>Math.max(...by[k].map(x=>Math.abs(x-D)));
 const after=res.filter(([t])=>ph(t)==='after').map(([t])=>t),g=after.slice(1).map((t,i)=>t-after[i]).sort((a,b)=>a-b);
 console.log('material clicks '+res.length+' (before '+by.before.length+', glide '+by.glide.length+', after '+by.after.length+') · residual to the beat before '+D.toFixed(2)+' ms · worst deviation glide '+worst('glide').toFixed(2)+' after '+worst('after').toFixed(2)+' ms · beat after the glide '+(g[g.length>>1]*1000).toFixed(1)+' ms (140 BPM = '+(60000/140).toFixed(1)+')');
if(process.env.XEN_DEBUG)console.log('RES',JSON.stringify(res.map(([t,r])=>[+t.toFixed(3),+r.toFixed(2)])),'nodes',await p.evaluate(()=>__cap.nodes),'win',JSON.stringify(win));
 assert.ok(by.before.length>=3&&by.glide.length>=6&&by.after.length>=4,'clicks in every phase');
 // The tap supplies the input frame, so all impulses must agree on the beat offset.
 assert.ok(worst('glide')<1&&worst('after')<1,'clicks stay within 1 ms of their pre-glide beat offset');
 const ks=[0];for(let i=1;i<after.length;i++)ks.push(ks[i-1]+Math.max(1,Math.round((after[i]-after[i-1])/(60/140))));
 const mk=ks.reduce((a,x)=>a+x,0)/ks.length,mt=after.reduce((a,x)=>a+x,0)/after.length,beat=after.reduce((a,t,i)=>a+(ks[i]-mk)*(t-mt),0)/ks.reduce((a,x)=>a+(x-mk)**2,0);
 assert.ok(Math.abs(beat-60/140)<.0015,'after the glide the loop plays at 140 BPM: '+(beat*1000).toFixed(1)+' ms per beat');
 assert.equal(await p.evaluate(()=>__cap.nodes),1,'no restart when the glide landed (one phase worklet node)');
 assert.deepEqual(errs,[]);console.log('PASS LIVE-TEMPO-01 material loop: '+res.length+' clicks on the gliding beat (distance before/glide/after '+[D,med(by.glide),med(by.after)].map(x=>x.toFixed(2)).join(' / ')+' ms), no restart');await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
