'use strict';
// Two sound faults found while typing the audio (docs/PRUEFFRAGEN_2026-12-28.md):
//  1. A held Nodal note takes its timbre from the pointer, like every other sound. Its note read fields nobody sets, so the first
//     note of a hold ("Exact") and every note ("Loose") had the timbre of the middle.
//  2. A body voice of the C11 core has no list of scheduled tones. Submitting it threw after the record was sent: its voice ticket
//     went back at once, the start was not counted, and the caller was told that nothing sounds.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),fn=require('./helpers/extract_function.cjs');

{ // 1. the timbre
 const notes=[];let held=null;
 const box={vr:1000,Math,Number,
  __XenAvalanche:{value:()=>held,timbreX:(options,x)=>x,lane:()=>null,targets:(ctx,lane,values)=>values},
  AL(){},xL:()=>({targets:[]}),$W:selection=>selection.kind==='sample',
  __XenNodalSurfaces:{note:(lane,id,options)=>{notes.push(options);return {id:1};}},};
 vm.createContext(box);
 vm.runInContext(fn(read('src/audio/05_live_voice_runtime.js'),'waveTimbreX')+'\n'+read('src/audio/05a_classic_synth_engine.js')+'\nglobalThis.synth=__XenClassicSynth;',box);
 const play=(options,cursorX,keyboard=true)=>{notes.length=0;
  box.synth.emitWaveAttack({ctx:{},runtime:{volume:.2},options,cursor:{cursorX,cursorY:0},nexusSound:{waveTimbreGradientEnabled:true},isSector:false,
    fxTargets:{},fxRoutes:{},primeMyzelFromY(){},getWaveOutput:()=>({})},
   {selection:{kind:'nodal',id:'factory:troodle'},playbackFreq:220,volume:.2,waveGradient:{amount:0},keyboard,entrophonActive:false,mainOutput:{}});
  assert.equal(notes.length,1,'the Nodal instrument plays the note');return notes[0];};
 for(const [name,options] of [['Exact, first note',{nodalHoldKeyId:'KeyI'}],['Loose, every note',{nodalExpressiveHoldOneShot:true}]])
  for(const [x,u] of [[100,.1],[500,.5],[900,.9],[-20,0],[1200,1]]){const note=play(options,x);assert.equal(note.nodalTimbreEnabled,true);assert.equal(note.nodalTimbreX,u,name+': pointer at '+x);}
 assert.equal(play({nodalHoldKeyId:'KeyI',waveLaunchX:250},900).nodalTimbreX,.25,'the place an attack was launched from counts before the pointer');
 held=.7;assert.equal(play({nodalHoldKeyId:'KeyI'},100).nodalTimbreX,.7,'a hold that already has a position keeps it');
}

{ // 2. the ticket of a body voice
 const app=read('src/01_app_runtime.js'),from=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b));
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),callbacks=new Map(),counted=[],tickets=[];let sent=0,cancelled=0,token=0,accept=true;
 const host={epoch:1,canSubmit:true,waveNoiseReady:true,node:{connect(){},disconnect(){},port:{postMessage(){}}},reservations:{find:()=>0},
  currentContextFrame:()=>0,observeInputAge(){},tryReserveAttack:()=>true,onFinished:(t,done)=>callbacks.set(t,done),
  trySubmitRecord:()=>{if(accept)sent++;return accept;},cancelUnsubmitted(){cancelled++;}};
 const ctx={currentTime:0,sampleRate:48000};
 const box={Math,Number,Float32Array,Uint32Array,Error,RangeError,clampNum:clamp,foldIntoRange:(f,a,b)=>clamp(f,a,b),I0(){},__wave39Owned:()=>true,__XenHoldResident:{capture(){}}};
 vm.createContext(box);
 vm.runInContext(from('class __wave39Encoder','function __wave39Submit(')+fn(app,'__wave39Reserve')+fn(app,'__wave39Submit')+fn(app,'__wave39Body')+fn(app,'__ent29HeldHandle')
  +fn(read('src/runtime/instrument/10_entrophon_and_voice_control.js'),'Xx')+'\nglobalThis.body=__wave39Body;globalThis.Encoder=__wave39Encoder;globalThis.submit=__wave39Submit;globalThis.reserve=__wave39Reserve;',box);
 const route={host,ready:true,owned:true,token:1,failed:0,submitted:0,waveEncoder:new box.Encoder()};
 box.rg=new Map([[ctx,route]]);box.__XenAvalanche={hostState:()=>route,route:(c,l,out)=>out,lane:()=>null};
 const profile={voices:[{ratio:1,type:'sine',gain:1},{ratio:2,type:'triangle',gain:.5}],noiseGain:.1,bodyGain:.5,q:2,highpassHz:80,lowpassHz:4000,attack:.004,duration:.2};
 const play=()=>box.body({audioCtx:ctx,destination:{},noiseBuffer:{},modal:{modes:[{freq:220}]},controls:{coupling:.5},recordAudioPressureCount:(...a)=>counted.push(a)},profile,220,.5,
  {acquireVoice:()=>{const t={gainScale:1,released:0,release(){t.released++;}};tickets.push(t);return t;}});
 play();
 assert.equal(sent,3,'two tones and the noise go to the core');
 assert.equal(cancelled,0,'nothing that was sent is taken back');
 assert.deepEqual(counted.map(c=>c[1]),['oscillator-start','oscillator-start','buffer-source-start'],'every start is counted');
 assert.deepEqual(tickets.map(t=>t.released),[0,0,0],'a body voice keeps its place while it sounds');
 for(const done of [...callbacks.values()]){done();done();}
 assert.deepEqual(tickets.map(t=>t.released),[1,1,1],'and gives it back once, at its end');
 tickets.length=counted.length=0;accept=false;play();
 assert.deepEqual(tickets.map(t=>t.released),[1,1,1],'a refused record gives its place back');assert.equal(counted.length,0);
 // the scheduled tones keep their list
 accept=true;const list={current:[]};let ended=0;
 assert.equal(box.submit(box.reserve(ctx,0,1,null),()=>ended++,false,ctx,list,null,null),true);
 assert.equal(list.current.length,1);[...callbacks.values()].at(-1)();assert.equal(list.current.length,0);assert.equal(ended,1);
}
console.log('PASS held Nodal notes take their timbre from the pointer; body voices keep their voice ticket until they end');
