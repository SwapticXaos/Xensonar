'use strict';
/* The "second player", part 2: notes, waves, loops, stopping and changing rooms without the user interface.
 *   node tools/bindings/second_player_more.cjs
 * Needs the probe build (node tools/build.cjs --probe) and changes nothing in the app. Run it alone, it measures in real time.
 * Every action is judged by sound: the level on the mixer buses while it plays, and silence afterwards.
 * open / inside / blocked mean the same as in second_player.cjs. */
const {chromium}=require('playwright'),path=require('path');
const html=path.join(__dirname,'../../dist/XenSonar_PROBE.html'),BP=1200*Math.log2(3)/13,QUIET=.004,LOUD=.01;let failed=0;
const note=(step,how,via,detail='')=>console.log(how.padEnd(8),step.padEnd(38),via,detail?'· '+detail:'');
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});try{
 const p=await(await b.newContext({viewport:{width:1500,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,200)));
 await p.goto('file://'+html);await p.waitForFunction(()=>window.__xenProbe&&__xenProbe.bridge.available()&&__xenProbe.bridge.bootDone(),null,{timeout:60000});await p.waitForTimeout(1500);
 const inside=c=>p.evaluate(c=>__xenProbe.draw.evalInBundle(c),c),patch=x=>p.evaluate(x=>__xenProbe.bridge.patch(x),x),wait=ms=>p.waitForTimeout(ms);
 const running=()=>p.evaluate(()=>!!__XenLiveStemSource.get()),power=async()=>{await p.getByRole('button',{name:/^(Power|Have you tried turning it off and on again\?)$/}).first().click();await p.waitForFunction(()=>!!__XenLiveStemSource.get(),null,{timeout:20000});await wait(700)};
 /* listening: one analyser per mixer bus, highest level within a time */
 const ears=()=>p.evaluate(()=>{const s=__XenLiveStemSource.get();const an={};for(const k of ['main','drone','rhythm','space']){const a=an[k]=s.ctx.createAnalyser();a.fftSize=8192;s.roleGains[k].connect(a)}
  window.__ears=async ms=>{const o={},v=new Float32Array(8192),t=performance.now();do{for(const k in an){an[k].getFloatTimeDomainData(v);for(const x of v)o[k]=Math.max(o[k]||0,Math.abs(x))}await new Promise(r=>setTimeout(r,60))}while(performance.now()-t<ms);return o}});
 const level=async ms=>{const o=await p.evaluate(ms=>__ears(ms),ms);return {all:Math.max(...Object.values(o)),text:Object.entries(o).filter(x=>x[1]>.0005).map(([k,v])=>k+' '+v.toFixed(3)).join(', ')||'silence'}};
 const hush=async()=>{for(let i=0;i<24;i++)if((await level(300)).all<QUIET)return true;return false};
 const judge=(step,how,via,on,off,extra='')=>{const ok=on.all>LOUD&&off;if(!ok)failed++;note(step,ok?how:'FAILED',via,on.text+(off?', silent afterwards':', NOT silent afterwards')+(extra?' · '+extra:''))};

 await power();note('Power','blocked','Power button','known from part 1');await ears();
 await p.evaluate(()=>__XenLiveGrid.set({tuning:'bp',rootHz:220}));await patch({quantizeBpm:96,drumActive:false,bassActive:false});if(!await hush())throw Error('not silent at the start');

 /* notes */
 const psy='psylab:factory:Barber Spiral',synth=(hz,k)=>inside(`__xenDirectSynthNote({sound:${JSON.stringify(psy)},keyboard:${k},hz:${hz},volume:.3,opts:{gateMs:400,holdKeyId:'second-player'}})`);
 await synth(330,true);judge('Note: Psy Lab synth','inside','__xenDirectSynthNote',await level(900),await hush());
 const nodal=await inside(`(async()=>{const s=__XenLiveStemSource.get(),i=__XenNodalModel.normalize(__xenNodalFactoryInstrument('nodal:factory:troodle')),h=await __XenNodalLive.createPlayer(s.ctx,s.roleGains.main,{acquire:()=>__XenNodalInstallation.current.acquireVoice(1)});await h.prepare(i);const n=h.noteOn(i,{frequency:330,velocity:.8,durationSec:.5},s.ctx.currentTime+.05);window.__nodalPlayer=h;return n?'ok':'ERROR note refused'})()`).catch(e=>'ERROR '+e.message.split('\n')[0].slice(0,140));
 if(nodal!=='ok'){failed++;note('Note: Nodal synth','FAILED','__XenNodalLive.createPlayer',nodal)}else{judge('Note: Nodal synth, at a given time','inside','__XenNodalLive.createPlayer / noteOn',await level(1200),await hush());await p.evaluate(()=>__nodalPlayer.dispose())}

 /* wave on the playing field with its particles */
 await p.evaluate(()=>document.activeElement?.blur?.());const press=async on=>{await patch({agentEnabled:Array(12).fill(on)});await wait(200);await p.keyboard.press('Enter');const w=await level(1800);return {w,off:await hush()}};
 const runs=[await press(true),await press(false),await press(true),await press(false)],mean=i=>((runs[i].w.all+runs[i+2].w.all)/2).toFixed(3);
 judge('Wave on the playing field','blocked','Enter key',runs[0].w,runs.every(r=>r.off),'with particles '+mean(0)+', without '+mean(1)+' (mean of 2)');await patch({agentEnabled:Array(12).fill(true)});

 /* loops */
 const loop=await p.evaluate(async BP=>{const sr=48000,step=60/96/4,n=Math.round(sr*step*16),x=new Float32Array(n);[0,4,7,10,13,10,7,4].forEach((k,i)=>{const f=220*2**(k*BP/1200),a=Math.round(i*2*step*sr);for(let j=0;j<sr*.22&&a+j<n;j++)x[a+j]+=.5*Math.sin(2*Math.PI*f*j/sr)*Math.exp(-j/sr*14)*Math.min(1,j/200)});
  return (await __XenMultitrackInbox.send({channels:[x,x],sampleRate:sr,name:'Second Player Loop',origin:'second-player',bpm:96,bars:1,enqueue:false})).entry.id},BP);
 note('Own loop into the library','open','__XenMultitrackInbox.send','id '+String(loop).slice(0,24));
 await patch({materialLoopActive:true,materialLoopId:loop});const m=await level(4000);await patch({materialLoopActive:false});judge('Play and stop the own loop','inside','bridge.patch',m,await hush());
 /* patch alone only names the loop; it stays silent until activatePrepared has loaded it */
 const rfl=await inside(`(async()=>{const e=__XenQuick.getItems().find(x=>x.kind==='rootFollow'&&/^xensonar-starter/.test(x.id));await __XenQuick.activatePrepared(e);return e.id})()`);await patch({rootFollowLoopActive:true,rootFollowLoopId:rfl});const r0=await level(2500);
 const field=await p.locator('canvas').evaluateAll(c=>c.map(x=>x.getBoundingClientRect()).map(r=>[r.x+r.width/2,r.y+r.height/2,r.width*r.height]).sort((a,b)=>b[2]-a[2])[0]);await p.mouse.move(field[0],field[1]);await p.mouse.move(field[0]+15,field[1]+9);const r=await level(3000);
 await patch({rootFollowLoopActive:false});judge('Play a Root Follow Loop',r0.all>LOUD?'inside':'blocked','activatePrepared + patch + pointer over the field',r,await hush(),'without the pointer: '+r0.text);await p.mouse.move(5,5);

 /* stop and rooms */
 await patch({drumActive:true,bassActive:true});await wait(700);const d=await level(2500);await patch({drumActive:false,bassActive:false});judge('Stop drums and bass','inside','bridge.patch',d,await hush());
 await patch({drumActive:true,bassActive:true});await wait(500);
 const visible=()=>p.evaluate(()=>{const active=[...document.querySelectorAll('header button.xen-h1-room-btn')].filter(b=>!b.classList.contains('border-neutral-700'));if(active.length!==1)throw Error('cannot tell which room is shown');return active[0].innerText.replace(/\s+/g,' ').trim()});
 for(const room of ['MULTITRACK','L3LAB','XENPOLAR','PSYLAB']){await p.evaluate(r=>__XenSendToWaveEditor.navigate(r),room);await wait(1800);const on=await running(),v=await visible(),same=/LIVE ROOM/.test(v);
  note('Go to room '+room,same?'blocked':'open','__XenSendToWaveEditor.navigate','shown: '+v+', Live Room audio '+(on?'on':'off'));
  if(!same){const l=await p.evaluate(()=>__ears(800)).then(o=>Math.max(...Object.values(o)));if(room==='MULTITRACK')note('Stop everything',l<QUIET&&!on?'open':'FAILED','leaving the Live Room','level '+l.toFixed(4));await p.evaluate(()=>__XenSendToWaveEditor.navigate('RESONANCE'));await wait(1200);if(!/LIVE ROOM/.test(await visible())){failed++;note('  back in the Live Room','FAILED')}else note('  back in the Live Room',await running()?'open':'blocked','','audio '+(await running()?'on':'off, Power needed again'));if(!await running()){await power();await ears()}}}
 console.log('page errors',errors.length,errors,'failed',failed);if(errors.length||failed)process.exitCode=1;
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
