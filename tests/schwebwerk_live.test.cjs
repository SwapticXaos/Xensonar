'use strict';
// Schwebwerk in the Live Room, without a browser: the menu list, the audio-thread source, the shared engine of the three hands, sound storage.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {readSection}=require('./helpers/load_section.cjs');
const {compileOne}=require('../tools/ts_module.cjs');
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
  AudioWorkletNode:class{constructor(c,n,o){box.nodeOptions=o;this.port={postMessage:m=>posted.push(m)}}connect(){}disconnect(){}}};
 const lanes=[];box.window=box;box.globalThis=box;vm.createContext(box);
 let loads=0;box.__xenLoadChunk=key=>{assert.equal(key,'schwebwerk');loads++;return vm.runInContext(readSection('js-040-xen-chunk-schwebwerk'),box)};
 vm.runInContext(read('src/mix/01b_synth_registry.js')+'\n'+read('src/mix/02b_schwebwerk.js')+'\n;globalThis.out={reg:__XenSynthRegistry,sw:__XenSchwebwerk}',box);
 return {...box.out,box,store,posted,lanes,listeners,loads:()=>loads,settle:()=>new Promise(r=>setImmediate(r))};
}
const engine=()=>{const box={Math};vm.createContext(box);vm.runInContext(compileOne(path.join(ROOT,'src/ts/schwebwerk/engine.ts'))+';globalThis.E=__XenTs_engine',box);return box.E};
const E=engine();
const play=(e,seconds)=>{const o=Array.from({length:6},()=>new Float32Array(128));let peak=[0,0,0];for(let k=0;k<seconds*48000/128;k++){e.renderHands(o);for(let h=0;h<3;h++)for(const x of o[2*h])peak[h]=Math.max(peak[h],Math.abs(x))}return peak};
const world=(R,name)=>{const c=R.sw.load();return c.sounds.toEngine(c.sounds.saved('factory:'+name).params,440)};

test('the sounds are listed for all three hands without loading the chunk, and every listed sound exists',()=>{
 const R=room();
 for(const lane of ['wave','keyboard','particle'])assert.deepEqual(Array.from(R.reg.entriesFor(lane)).map(e=>e.label),Array.from(R.sw.FACTORY_NAMES));
 assert.equal(R.loads(),0);
 assert.deepEqual(Array.from(R.sw.load().sounds.FACTORY).map(s=>s.name),Array.from(R.sw.FACTORY_NAMES),'eager names = factory sounds of the chunk');
 assert.ok(R.reg.supportsHold('schwebwerk:factory:Stretched World')&&R.reg.isDirectProvider('schwebwerk:factory:Stretched World'));
});
test('the audio-thread source stands on its own',()=>{
 const R=room();R.reg.warm('keyboard','schwebwerk:factory:Stretched World');
 return R.settle().then(()=>{
  let made=null;const box={Math,sampleRate:48000,registerProcessor:(n,c)=>{assert.equal(n,'xen-schwebwerk-v1');made=c},AudioWorkletProcessor:class{constructor(){this.port={postMessage(){}}}}};
  vm.createContext(box);vm.runInContext(R.box.code,box);
  const p=new made(),out=[0,1,2].map(()=>[new Float32Array(128),new Float32Array(128)]);
  for(const m of R.posted)p.port.onmessage({data:m});
  p.port.onmessage({data:{t:'on',id:1,hz:220,vel:.8,hand:1,gate:0}});
  for(let i=0;i<60;i++)assert.equal(p.process([],out),true);
  const top=h=>Math.max(...out[h][0].map(Math.abs));
  assert.ok(top(1)>.02,'the keyboard output sounds');assert.equal(top(0),0);assert.equal(top(2),0);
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
 for(let i=0;i<16;i++)e.noteOn(i+1,100+30*i,.5,1);assert.equal(e.view().filter(v=>v.hand===1).length,16);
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
