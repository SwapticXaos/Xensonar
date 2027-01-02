'use strict';
// Schwebwerk in the Live Room, without a browser: the menu list, the audio-thread source, the shared engine of the three hands, sound storage.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {readSection}=require('./helpers/load_section.cjs');
const {compileOne}=require('../tools/ts_module.cjs');
const { DIRECT_SYNTH_ADAPTER } = require('./helpers/direct_synth_adapter.cjs');
const ROOT=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,f),'utf8');
const near=(a,b,tol,what)=>assert.ok(Math.abs(a-b)<=tol,`${what}: ${a}, expected ${b}`);

function room(stored){
 const store=new Map(stored?[['xensonar.schwebwerk.sounds.v1',stored]]:[]),posted=[],listeners={};
 const node=()=>({connect(){},disconnect(){},gain:{value:1,setTargetAtTime(){}}});
 const ctx={currentTime:0,createGain:node};
 const box={console,Math,Date,JSON,Promise,Error,TypeError,performance,queueMicrotask,setTimeout:()=>0,clearTimeout(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},
  addEventListener:(n,f)=>{(listeners[n]??=[]).push(f)},removeEventListener:(n,f)=>{listeners[n]=(listeners[n]??[]).filter(x=>x!==f)},
  __xenMultitrackBridge:{current:{ensureAudioReady:async()=>ctx,getMasterInput:()=>node()}},__XenLiveLane:{input:(c,lane,to,family)=>{lanes.push(lane+'|'+family);return node()}},
  __XenPsyLab:{law:(on,mode,x)=>on?x:0},__xenHoldF:()=>2,__NodalBallGrid:{params:()=>({gridBase:440}),lines:()=>[]},
  __xenAddWorkletModule:async(c,code)=>{box.code=code},
  AudioWorkletNode:class{constructor(c,n,o){box.nodeOptions=o;this.port={postMessage:m=>posted.push(m)};box.port=this.port}connect(){}disconnect(){}}};
 const lanes=[];box.window=box;box.globalThis=box;vm.createContext(box);
 let loads=0;box.__xenLoadChunk=key=>{assert.equal(key,'schwebwerk');loads++;return vm.runInContext(readSection('js-040-xen-chunk-schwebwerk'),box)};
 vm.runInContext(DIRECT_SYNTH_ADAPTER,box);
 vm.runInContext(read('src/mix/01b_synth_registry.js')+'\n'+read('src/mix/02b_schwebwerk.js')+'\n;globalThis.out={reg:__XenSynthRegistry,sw:__XenSchwebwerk}',box);
 return {...box.out,box,store,posted,lanes,listeners,loads:()=>loads,settle:()=>new Promise(r=>setImmediate(r))};
}
const engine=()=>{const box={Math};vm.createContext(box);vm.runInContext(compileOne(path.join(ROOT,'src/ts/schwebwerk/engine.ts'))+';globalThis.E=__XenTs_engine',box);return box.E};
const E=engine();
const play=(e,seconds)=>{const o=Array.from({length:6},()=>new Float32Array(128));let peak=[0,0,0];for(let k=0;k<seconds*48000/128;k++){e.renderHands(o);for(let h=0;h<3;h++)for(const x of o[2*h])peak[h]=Math.max(peak[h],Math.abs(x))}return peak};
const world=(R,name)=>{const c=R.sw.load();return c.sounds.toEngine(c.sounds.saved('factory:'+name).params,440)};

test('the sounds are listed for all three hands without loading the chunk, and every listed sound exists',()=>{
 const R=room();
 for(const lane of ['wave','keyboard','particle']){
  const list=Array.from(R.reg.entriesFor(lane));
  assert.deepEqual(list.map(e=>e.label),Array.from(R.sw.FACTORY_NAMES));
  assert.ok(list.every(e=>e.originLabel==='Aetherloom'),'every entry carries the Aetherloom family label');
 }
 assert.equal(R.loads(),0);
 assert.deepEqual(Array.from(R.sw.load().sounds.FACTORY).map(s=>s.name),Array.from(R.sw.FACTORY_NAMES),'eager names = factory sounds of the chunk');
 assert.equal(R.sw.load().sounds.saved('schwebwerk:factory:Wechsellicht')?.name,'Chromaflux','legacy Wechsellicht id resolves to Chromaflux');
 assert.ok(R.reg.supportsHold('schwebwerk:factory:Stretched World')&&R.reg.isDirectProvider('schwebwerk:factory:Stretched World'));
});
test('old project IDs and edits keep their sounds after a rename, loading and resetting', async () => {
 const old = 'schwebwerk:factory:Wechsellicht', next = 'schwebwerk:factory:Chromaflux';
 const bow = 'schwebwerk:factory:Silent Bow', harmonic = 'schwebwerk:factory:Harmonic Bow';
 const stored = edits => JSON.stringify({format:'xensonar.schwebwerk',version:1,edits,user:[]});
 const R = room(stored({'factory:Wechsellicht':{imprint:-0.8},'factory:Silent Bow':{output:'bow',attack:0.012}}));
 assert.equal(R.reg.canonicalId(old), next);
 assert.equal(R.reg.canonicalId(bow), bow);
 assert.equal(R.loads(), 0, 'showing a restored menu selection does not load the worklet');
 assert.equal(R.reg.warm('wave', old), true);
 const {sounds,host} = R.sw.loaded();
 assert.equal(host.status().chosen[0], next);
 assert.equal(sounds.current(old).params.imprint, -0.8);
 assert.equal(sounds.current(next).params.imprint, -0.8);
 assert.equal(sounds.saved(bow).params.attack, 0.008);
 assert.equal(sounds.saved(bow).params.release, 0.06);
 assert.equal(sounds.current(bow).params.attack, 0.012);
 assert.equal(sounds.current(bow).params.level, 0);
 assert.equal(sounds.current(harmonic).params.level, 0.52);
 assert.equal(sounds.toEngine(sounds.current(bow).params, 440).bow, true);
 await R.settle();
 assert.equal(R.posted.find(m => m.t === 'set' && m.hand === 0).params.imprint, -0.8);

 sounds.reset(next);
 sounds.forget();
 assert.equal(sounds.isEdited(old), false);
 assert.equal(sounds.current(next).params.imprint, 0.94);
 assert.equal(sounds.current(bow).params.attack, 0.012);

 const newer = room(stored({'factory:Chromaflux':{imprint:0.6},'factory:Wechsellicht':{imprint:-0.3}})).sw.load().sounds;
 assert.equal(newer.current(old).params.imprint, 0.6, 'the current key wins when both IDs were edited');
});
test('the audio-thread source stands on its own',()=>{
 const R=room();R.reg.warm('keyboard','schwebwerk:factory:Stretched World');
 return R.settle().then(()=>{
  let made=null;const reports=[];
  const box={Math,sampleRate:48000,registerProcessor:(n,c)=>{assert.equal(n,'xen-schwebwerk-v1');made=c},AudioWorkletProcessor:class{constructor(){this.port={postMessage:m=>reports.push(m)}}}};
  vm.createContext(box);vm.runInContext(R.box.code,box);
  const p=new made(),out=[0,1,2].map(()=>[new Float32Array(128),new Float32Array(128)]);
  for(const m of R.posted)p.port.onmessage({data:m});
  p.port.onmessage({data:{t:'watch',on:true}});
  p.port.onmessage({data:{t:'on',id:1,hz:220,vel:.8,hand:1,gate:0}});
  p.port.onmessage({data:null});
  p.port.onmessage({data:{t:'unknown'}});
  for(let i=0;i<60;i++)assert.equal(p.process([],out),true);
  const top=h=>Math.max(...out[h][0].map(Math.abs));
  assert.ok(top(1)>.02,'the keyboard output sounds');assert.equal(top(0),0);assert.equal(top(2),0);
  const views=[],host=R.sw.loaded().host;
  host.watch(v=>views.push(v));
  const reportedMap=reports.find(ArrayBuffer.isView),reportedViews=reports.filter(Array.isArray);
  assert.ok(reportedMap&&reportedViews.length>0,'watching sends both terrain and voice reports');
  const map=vm.runInContext('Float32Array',R.box).from(reportedMap);
  for(const data of [null,{t:'unknown'},map,...reportedViews])R.box.port.onmessage({data});
  assert.deepEqual(views,reportedViews,'only voice views reach the watcher');
  assert.equal(host.worn,map,'the terrain report reaches the host');
  p.port.onmessage({data:{t:'dispose'}});assert.equal(p.process([],out),false);
  assert.deepEqual(Array.from(R.lanes).sort(),['keyboard|schwebwerk','particle|schwebwerk','wave|schwebwerk'],'every hand enters its own lane of the Live Room');
 });
});
test('one key on Stretched World: the second voice finds the stretched octave by ear',()=>{
 const R=room();
 for(const hz of [82,110,220,440]){const e=new E.Engine(48000);e.set(world(R,'Stretched World'),1);e.noteOn(1,hz,.7,1);play(e,2.5);
  const c=e.view().find(v=>v.company);near(1200*Math.log2(c.home/hz)+c.cents,1200*Math.log2(2.1),1,`resting octave over ${hz} Hz`)}
});
test('the hands hear each other; "Own hand" stops that',()=>{
 const R=room();
 const run=hears=>{const e=new E.Engine(48000);const p={...R.sw.load().sounds.saved('factory:Still Water').params,hears};for(let h=0;h<3;h++)e.set(R.sw.load().sounds.toEngine(p,440),h);
  e.noteOn(1,220,.7,1);e.noteOn(2,220*2**(400/1200),.7,0);play(e,3);return e.view().find(v=>v.id===2).cents};
 near(run('all'),386.31-400,.5,'a pointer note tunes to the held key');assert.equal(run('own'),0);
});
test('a particle never becomes the note the chord leans on',()=>{
 const e=new E.Engine(48000);e.noteOn(1,220,.7,1);e.noteOn(2,277,.7,1);e.noteOn(3,110,.7,2);play(e,1);
 assert.deepEqual(Array.from(e.view()).filter(v=>v.fixed).map(v=>v.id),[1]);
});
test('grid follows: distances from the reference pitch are stretched, the reference stays',()=>{
 const R=room(),e=new E.Engine(48000);e.set({...world(R,'Stretched Grid'),company:0},1);e.noteOn(1,440,.7,1);e.noteOn(2,880,.7,1);
 const [a,b]=e.view();near(a.home,440,1e-6,'reference');near(b.home,440*2.1,1e-6,'octave line');
});
test('a repeated strike keeps the place the voice has found, and gates close by themselves',()=>{
 const R=room(),e=new E.Engine(48000);e.set(world(R,'Stretched World'),1);
 for(let i=0;i<8;i++){e.noteOn(5,220,.7,1,.15);play(e,.25)}
 const v=e.view();assert.equal(v.length,2,'one note and its company, not eight');near(v.find(x=>x.company).cents,49,3,'place found over eight strikes');
 assert.ok(e.voices.every(x=>!x.gate));
});
test('particles stay within their share of voices and give way to the hands',()=>{
 const e=new E.Engine(48000);for(let i=0;i<30;i++)e.noteOn(100+i,300+40*i,.5,2,.2);assert.equal(e.view().filter(v=>v.hand===2).length,6);
 for(let i=0;i<20;i++)e.noteOn(i+1,100+30*i,.5,1);play(e,.05);assert.equal(e.view().filter(v=>v.hand===1).length,20);
});
// Third difference against its own surroundings: finds steps in the waveform, not bright sounds.
const clicks=x=>{const d=i=>Math.abs(x[i]-3*x[i-1]+3*x[i-2]-x[i-3]);let n=0;for(let i=1440;i<x.length;i++){if(d(i)<6e-4)continue;let m=0,before=0;for(let j=i-480;j<i-40;j+=3){m=Math.max(m,d(j));before=Math.max(before,Math.abs(x[j-480]))}
 if(before>1e-3&&d(i)>5*m+6e-4){n++;i+=480}}return n}; // a note that rises out of silence is not a step
const tape=(e,seconds,events)=>{const o=Array.from({length:6},()=>new Float32Array(seconds*48000));let k=0;for(let i=0;i<o[0].length;i+=128){while(k<events.length&&events[k][0]*48000<=i)events[k++][1](e);e.renderHands(o,i,i+128)}return o};
test('no clicks: lower notes joining and leaving, more notes than voices, Hold patterns, particles, pointer steps, sound changes',()=>{
 const R=room(),on=(t,id,hz,h=1,g=0)=>[t,e=>e.noteOn(id,hz,.8,h,g)],off=(t,id)=>[t,e=>e.noteOff(id)],row=(n,f)=>Array.from({length:n},(_,i)=>f(i)).flat().sort((a,b)=>a[0]-b[0]);
 const cases={lower:[on(.1,1,330),on(1,2,147),off(1.8,2)],
  stealing:row(26,i=>[on(.1+i*.12,i+1,150*2**(i/9)),off(.2+i*.12,i+1)]),
  hold:row(20,i=>[on(.1+i*.14,1,[110,147,110,82,123][i%5],1,.1)]),
  particles:row(24,i=>[on(.1+i*.12,i+1,200*2**((i*5%12)/6),2,.22)]),
  pointer:[on(.1,1,220,0),...row(60,i=>[[.6+i/60,e=>e.bend(1,220*2**(i/60))]])],
  editor:[on(.1,1,220),on(.1,2,277),[1,e=>e.set(world(R,'Gahjer Fold'),1)],[2,e=>e.set({level:.3,width:0},1)]]};
 for(const sound of ['Stretched World','Gahjer World'])for(const name of Object.keys(cases)){
  const e=new E.Engine(48000);for(let h=0;h<3;h++)e.set(world(R,sound),h);e.setGround([110,147,196,262,330,440]);
  for(const x of tape(e,4,[...cases[name]]))assert.equal(clicks(x),0,sound+': '+name)}
});
test('the limiter holds the peak without bending the waveform, and one hand does not push another down',()=>{
 const R=room(),loud=n=>{const e=new E.Engine(48000);for(let h=0;h<3;h++)e.set({...world(R,'Still Water'),level:1.5,ears:false,focus:0},h);
  e.noteOn(99,300,.5,2);for(let i=0;i<n;i++)e.noteOn(i+1,150*2**(i/7),1.2,1);return tape(e,3,[])};
 const a=loud(0),b=loud(12);let peak=0,diff=0;for(let i=0;i<a[4].length;i++){peak=Math.max(peak,Math.abs(b[2][i]));if(i>96000)diff=Math.max(diff,Math.abs(Math.abs(a[4][i])-Math.abs(b[4][i])))}
 assert.ok(peak>.8&&peak<=.891,'peak '+peak);assert.equal(clicks(b[2]),0);
 let p0=0,p1=0;for(let i=48000;i<a[4].length;i++){p0+=a[4][i]**2+a[5][i]**2;p1+=b[4][i]**2+b[5][i]**2}near(10*Math.log10(p1/p0),0,.5,'particles keep their level, dB');
});
test('low and high notes are heard about equally loud',()=>{
 const R=room(),ear=f=>{const q=f*f;return 1.2589*148693636*q*q/((q+424.36)*Math.sqrt((q+11599.29)*(q+544496.41))*(q+148693636))};
 for(const name of ['Stretched World','Gahjer World']){const L=[74,110,165,247,370].map(hz=>{const e=new E.Engine(48000);e.set({...world(R,name),company:0},1);e.setGround([110,147,196,262,330,440]);e.noteOn(1,hz,.8,1);play(e,.3);
   const v=e.voices.find(v=>!v.quiet);let s=0;v.fp.forEach((f,k)=>{if(f)s+=(v.amp[k]*ear(f))**2});return 10*Math.log10(s)});
  assert.ok(Math.max(...L)-Math.min(...L)<6,name+': '+L.map(x=>x.toFixed(1)))}
});
test('Gahjer: the colour of a note comes from the tuning and from what was played before',()=>{
 const R=room(),shape=(ground,melody)=>{const e=new E.Engine(48000);e.set(world(R,'Gahjer World'),1);e.setGround(ground);
  if(melody)for(let i=0;i<8;i++){e.noteOn(50+i,147*2**([0,4,7,2,9,5,11,3][i]/12),.7,1,.15);play(e,.2)}
  e.noteOn(1,196,.7,1);play(e,.8);const v=e.voices.find(v=>v.id===1&&!v.company),n=Math.hypot(...v.mid0);return {c:Array.from(v.mid0,x=>x/n),cents:v.cents}};
 const apart=(a,b)=>Math.hypot(...a.c.map((x,i)=>x-b.c[i])),edo=n=>Array.from({length:4*n},(_,i)=>55*2**(i/n)),plain=shape([],false);
 assert.ok(apart(plain,shape([],false))<1e-9,'same situation, same colour');
 assert.ok(apart(plain,shape(edo(5),false))>.15,'tuning');assert.ok(apart(shape(edo(5),false),shape(edo(12),false))>.15,'another tuning');assert.ok(apart(plain,shape([],true))>.15,'melody');
 for(const hz of [90,196,350]){const e=new E.Engine(48000);e.set(world(R,'Gahjer World'),1);e.setGround(edo(12));e.noteOn(1,hz,.7,1);play(e,3);const c=e.view().find(v=>v.company);near(1200*Math.log2(c.home/hz)+c.cents,1284.5,3,'the second voice still finds its place')}
});
test('random play on all hands stays finite and below full scale',()=>{
 const R=room(),names=R.sw.FACTORY_NAMES;let s=7;const rnd=()=>(s=s*16807%2147483647)/2147483647,e=new E.Engine(48000);
 for(let i=0;i<400;i++){const h=Math.floor(rnd()*3);if(rnd()<.15)e.set(world(R,names[Math.floor(rnd()*names.length)]),h);
  if(rnd()<.7)e.noteOn(Math.floor(rnd()*30),40*2**(rnd()*6),rnd()*1.2,h,rnd()<.5?.2:0);else e.noteOff(Math.floor(rnd()*30),rnd()<.3);e.hands[h].motion=rnd();
  for(const p of play(e,.02))assert.ok(p<=.9)}
 e.allOff();play(e,10);assert.ok(e.idle,'everything ends after all notes are off');
});
test('sounds: changes play at once and survive a reload, factory sounds stay intact, own sounds are saved, listed and deleted',()=>{
 const R=room(),S=R.sw.load().sounds,id='schwebwerk:factory:Stretched World';
 S.edit(id,{...S.saved(id).params,stretch:2.2});
 assert.equal(S.current(id).params.stretch,2.2);assert.equal(S.saved(id).params.stretch,2.1);assert.equal(S.commit(id),false);
 const again=room(R.store.get('xensonar.schwebwerk.sounds.v1')).sw.load().sounds;assert.equal(again.current(id).params.stretch,2.2);
 const own=S.saveAs(id,'  Wide bells ');assert.equal(S.current(own).params.stretch,2.2);assert.equal(S.isEdited(id),false,'the factory sound is back to its saved state');
 const next=room(R.store.get('xensonar.schwebwerk.sounds.v1'));
 for(const lane of ['wave','keyboard','particle'])assert.ok(Array.from(next.reg.entriesFor(lane)).some(e=>e.value===own&&e.label==='Wide bells'));
 assert.ok(S.remove(own));assert.equal(S.saved(own),null);assert.equal(S.remove(id),false);
 assert.equal(room('{broken').sw.load().sounds.all().length,R.sw.FACTORY_NAMES.length);
 const odd=S.clean({stretch:99,beat:NaN,series:'x',hears:'outside'});assert.equal(odd.stretch,2.5);assert.equal(odd.beat,0);assert.equal(odd.series,'string');assert.equal(odd.hears,'all');
});
test('notes: a key ends with its key, sustain holds it, power off clears, leaving the last lane removes the node',async()=>{
 const R=room(),id='schwebwerk:factory:Stretched World',of=t=>R.posted.filter(m=>m.t===t);
 assert.ok(R.reg.trigger({lane:'keyboard',keyId:'KeyA',id,hz:220,velocity:.8}));await R.settle();
 const n=of('on')[0].id;R.reg.stop('keyboard','KeyA');assert.deepEqual(of('off').map(m=>m.id),[n]);
 R.reg.sustain(true);R.reg.trigger({lane:'keyboard',keyId:'KeyA',id,hz:220});R.reg.stop('keyboard','KeyA');assert.equal(of('off').length,1);R.reg.sustain(false);assert.equal(of('off').length,2);
 R.reg.trigger({lane:'wave',keyId:'mouse',id,hz:300,pointer:true});await R.settle();const open=of('on').length;for(const f of R.listeners.mouseup)f({type:'mouseup'});assert.equal(of('off').length,3);assert.equal(R.listeners.mouseup.length,0);
 R.reg.trigger({lane:'keyboard',keyId:'KeyB',id,hz:200,isHoldPulse:true,holdIntervalMs:200});R.reg.trigger({lane:'keyboard',keyId:'KeyB',id,hz:200,isHoldPulse:true,holdIntervalMs:200});
 const pulses=of('on').slice(open);assert.equal(pulses[0].id,pulses[1].id,'Hold pulses strike the same voice');near(pulses[0].gate,.144,1e-9,'gate');
 assert.equal(R.reg.trigger({lane:'wave',id:'schwebwerk:user:gone',hz:200}),false,'a sound that does not exist here stays silent instead of being replaced');
 R.reg.panic();assert.equal(R.sw.loaded().host.status().node,false);
 R.reg.trigger({lane:'keyboard',keyId:'KeyA',id,hz:220});await R.settle();assert.equal(R.sw.loaded().host.status().node,true,'plays again after power on');
 R.reg.drop?.('x');R.reg.dropExcept('keyboard','classic');R.reg.dropExcept('wave','classic');assert.equal(R.sw.loaded().host.status().node,false);
});
test('cold start discards cancelled pointer notes and pulses on a lane which has left the instrument',async()=>{
 const R=room(),id='schwebwerk:factory:Chromaflux',bow='schwebwerk:factory:Silent Bow';
 const h=R.sw.load().host;
 h.trigger({lane:'keyboard',keyId:'KeyA',id,hz:220});
 h.trigger({lane:'wave',id:bow,hz:440,pointer:true});
 for(const up of R.listeners.mouseup)up();
 assert.equal(R.listeners.mouseup.length,0);
 h.trigger({lane:'particle',id,hz:330,gateMs:200});
 h.drop('particle');
 await R.settle();
 assert.deepEqual(R.posted.filter(m=>m.t==='on').map(m=>m.hand),[1]);
});
test('a failed worklet start cannot replay its notes on retry',async()=>{
 const R=room(),id='schwebwerk:factory:Chromaflux',h=R.sw.load().host;
 const ready=R.box.__xenAddWorkletModule;
 R.box.__xenAddWorkletModule=async()=>{throw Error('offline')};
 h.trigger({lane:'keyboard',keyId:'KeyA',id,hz:220});await R.settle();
 R.box.__xenAddWorkletModule=ready;
 h.trigger({lane:'keyboard',keyId:'KeyB',id,hz:330});await R.settle();
 assert.deepEqual(R.posted.filter(m=>m.t==='on').map(m=>m.hz),[330]);
});
test('room taps follow new sources, skip this worklet and detach without disconnecting the live lane',async()=>{
 const R=room(),host=R.sw.load().host;
 let watch=null;
 const calls=[],removed=[];
 const tap=(kind,family)=>({kind,family,node:{connect(n,o,i){calls.push([kind,family,o,i])},disconnect(n){assert.ok(n.port);removed.push(kind)}}});
 const first=tap('keyboard','');
 R.box.__XenLoopRec={
  kindTaps:()=>[first,tap('wave',''),tap('keyboard','schwebwerk'),tap('rootFollow','')],
  watchKindTaps:(ctx,f)=>{watch=f;return ()=>{watch=null}}
 };
 host.prepare('wave','schwebwerk:factory:Chromaflux');await R.settle();
 assert.equal(R.box.nodeOptions.numberOfInputs,2);
 watch(first);watch(tap('particle','psy'));watch(tap('particle','schwebwerk'));
 assert.deepEqual(calls,[['keyboard','',0,0],['particle','psy',0,1]]);
 host.prepare('keyboard','schwebwerk:factory:Still Water');
 host.drop('wave');assert.equal(watch,null);assert.deepEqual(removed,['keyboard','particle']);
 assert.equal(host.status().node,true);
});
