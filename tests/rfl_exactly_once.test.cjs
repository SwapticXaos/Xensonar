'use strict';
// RFL-EXACTLY-ONCE-01: actual score planner, not a second implementation.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const extract=require('./helpers/extract_function.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const src=require('./helpers/load_section.cjs').readRflTransport(),owner=require('./helpers/load_section.cjs').readVoiceAndRfl();
const tempo=read('src/rhythm/liveTempoMap.js');
const makeTempo=()=>new Function(tempo+';return __XenLiveTempo')();
const rflTsCode=require(path.join(__dirname,'../tools/ts_module.cjs')).compileBundle([path.join(__dirname,'../src/ts/runtime/rflBankAndMaterialSelection.ts')]);
const makePlanner=(source=src)=>new Function('Xye','Kye','clampNum','fM','Yye',
 rflTsCode+'\n'+
 owner.slice(owner.search(/const \$0e\s*=/),owner.indexOf('function X0e('))+
 ['X0e','XT','vV'].map(n=>extract(owner,n)).join('\n')+'\n'+extract(source,'Jye')+';return Jye;')
 (()=>2,()=>false,require('./helpers/shared_numeric.cjs').clampNum,()=>0,()=>{});
const plan=makePlanner();
const note=(id,startBeat,extra={})=>({id,trackId:'t',startBeat,durationBeats:.25,velocity:1,gate:1,lineHz:440,...extra});
function fixture(notes,extra={}){
 return {entryConfig:{},pattern:{activeTrackIds:['t'],tracks:[{id:'t',enabled:true,volume:1}],notes,baseHz:440,repetitionModel:'octave'},
  beatDurationSec:1,loopDurationSec:4,transportAnchor:0,sessionAnchorHz:440,ratio:1,...extra};
}
function windowOf(f,a,b,fn=plan){return fn({...f,nextSliceStart:a,horizon:b}).events}
function keys(events){return Array.from(events,e=>e.note.id+'@'+e.noteStart.toFixed(9)).sort()}
function joined(f,boundaries,fn=plan){return boundaries.slice(1).flatMap((b,i)=>Array.from(windowOf(f,boundaries[i],b,fn)))}
test('notes on both sides of and exactly at a shared window boundary are dispatched once',()=>{
 const offsets=[-.001,-.0006,-.0005,-.0004,-.0001,0,.0001,.0004,.0005,.0006,.001];
 const f=fixture(offsets.map((d,i)=>note('n'+i,1+d)));
 const a=windowOf(f,.88,1),b=windowOf(f,1,1.12);
 assert.deepEqual(keys([...a,...b]),keys(windowOf(f,.88,1.12)));
 assert.equal(a.length,5);assert.equal(b.length,6);
 assert.ok(a.every(e=>e.noteStart<1));assert.ok(b.every(e=>e.noteStart>=1));
});
test('partition invariance across 200 nonuniform windows and many loop cycles, with simultaneous distinct notes',()=>{
 const f=fixture([note('zero',0),note('a',.125),note('b',.125),note('edge',1.125),note('end',3.9999)],{transportAnchor:10.123});
 const boundaries=[f.transportAnchor];for(let i=0;i<200;i++)boundaries.push(boundaries.at(-1)+[.023,.024,.027,.049,.12][i%5]);
 assert.deepEqual(keys(joined(f,boundaries)),keys(windowOf(f,boundaries[0],boundaries.at(-1))));
});
test('loop boundary and new transport anchor retain the first note of each cycle',()=>{
 for(const anchor of [0,7.625,123.25]){
  const f=fixture([note('first',0),note('last',3.9999)],{transportAnchor:anchor});
  const events=joined(f,[anchor,anchor+3.99,anchor+4,anchor+4.12,anchor+8,anchor+8.12]);
  assert.deepEqual(keys(events),keys(windowOf(f,anchor,anchor+8.12)));
  assert.equal(events.filter(e=>e.note.id==='first').length,3);
  assert.equal(events.filter(e=>e.note.id==='last').length,2);
 }
});
test('long elastic material segments still continue across windows; discrete neighboring note plays once',()=>{
 for(const kind of ['material-import','sample-block','synth-frozen-sample']){
  const f=fixture([note('audio',.9,{durationBeats:.4,renderSourceKind:kind}),note('synth',1)]);
  const a=windowOf(f,.95,1),b=windowOf(f,1,1.12);
  for(const [events,start,end] of [[a,.95,1],[b,1,1.12]]){
   const audio=events.find(e=>e.note.id==='audio');assert.ok(audio);assert.equal(audio.renderStart,start);assert.equal(audio.renderEnd,end);
  }
  assert.equal([...a,...b].filter(e=>e.note.id==='synth').length,1);
 }
});
test('real live tempo map: contiguous mapped windows partition the same score during an established glide',()=>{
 const L=makeTempo(),ctx={state:'running',currentTime:10};L.sync(108,ctx);assert.ok(L.request(145,8,()=>{}));assert.ok(L.begin(76));
 const anchor=10,bpm=108,beat=60/bpm;
 const f=fixture([note('first',0),note('one',1),note('chord',1),note('two',2.125),note('three',3.75)],{transportAnchor:anchor,beatDurationSec:beat,loopDurationSec:beat*4});
 const boundary= L.fromFollower(anchor+beat*2.125,anchor,bpm);
 const audio=[anchor,anchor+.1,boundary,boundary+.12,anchor+4,anchor+8];
 const mapped=audio.map(t=>L.toFollower(t,anchor,bpm));
 assert.deepEqual(keys(joined(f,mapped)),keys(windowOf(f,mapped[0],mapped.at(-1))));
});
test('committed delivery bundle has the same behavior as production source at the boundary',()=>{
 const f=fixture([note('a',.9999),note('b',1),note('c',1.0001)]);
 const bundlePlan=makePlanner(read('index.html'));
 assert.deepEqual(keys(joined(f,[.88,1,1.12],bundlePlan)),keys(windowOf(f,.88,1.12)));
});
