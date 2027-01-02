'use strict';
// Holomorph without a browser: the names in the menus are the sounds of the chunk, every factory sound is a tone of exactly the played pitch,
// a glissando lands where it should, notes end in silence, and the family of a tone lies on the tuning.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ROOT=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(ROOT,'src/holomorph',f),'utf8');
const M=new Function(read('01_params.js')+read('02_kernel.js')+read('03_factory.js')+read('05_tuning.js').replace(/^function holoGrid[\s\S]*?^}$/m,'')+';return {createHolomorphKernel,HOLO_RANGES,HOLO_PARAMS,holoParams,FACTORY:HOLO_FACTORY.map(([name,hint,params])=>({name,params})),holoKin,holoNearest}')();
const SR=48000,kinOf=p=>[1,p[6],p[7],p[6]**2,p[6]*p[7],p[7]**2,p[7]/p[6]];
function play(input,seconds,events){
 const k=M.createHolomorphKernel(SR,M.HOLO_RANGES),p=M.holoParams(input);k.setAll(p,true);k.handle({t:'tuning',degree:2,rise:p[6]});
 const n=Math.ceil(seconds*SR/128)*128,L=new Float32Array(n),l=new Float32Array(128),r=new Float32Array(128),todo=events(kinOf(p)).sort((a,b)=>a[0]-b[0]);
 for(let i=0;i<n;i+=128){while(todo.length&&todo[0][0]*SR<=i)k.handle(todo.shift()[1]);l.fill(0);if(k.render(l,r,128))L.set(l,i)}
 return {L,k,p};
}
/** Level of one frequency, Hann window. */
function at(x,from,n,hz){let a=0,b=0;const w=2*Math.PI*hz/SR;for(let i=0;i<n;i++){const v=x[from+i]*(.5-.5*Math.cos(2*Math.PI*i/n));a+=v*Math.cos(w*i);b+=v*Math.sin(w*i)}return Math.hypot(a,b)*4/n}
const ct=(hz,c)=>hz*2**(c/1200);
const names=()=>{const box={};vm.createContext(box);const s=read('00_provider.js'),i=s.indexOf('const FACTORY = ['),j=s.indexOf('];',i);vm.runInContext(s.slice(i,j+2)+';globalThis.out=FACTORY',box);return Array.from(box.out,x=>x[0])};

test('the names in the menus are the factory sounds, each with values of its own',()=>{
 assert.deepEqual(names(),Array.from(M.FACTORY,s=>s.name));
 assert.equal(new Set(M.FACTORY.map(s=>JSON.stringify(s.params))).size,M.FACTORY.length);
 M.HOLO_PARAMS.forEach((p,i)=>{assert.equal(p[0],i);assert.ok(p[3]<=p[5]&&p[5]<=p[4],p[1]+': default inside the range')});
});
test('every factory sound is finite, not louder than full scale, a tone on the played pitch, and ends in silence',()=>{
 for(const s of M.FACTORY){
  const p=M.holoParams(s.params);p[21]=0;p[20]=0; // without beating and drift, which move the relatives on purpose
  const hz=233.7,{L,k}=play(p,1.6,kin=>[[0,{t:'on',id:1,hz,vel:.8,kin}],[1.4,{t:'off',id:1}]]);
  assert.ok(L.every(Number.isFinite),s.name);assert.ok(L.every(v=>Math.abs(v)<=1.01),s.name+' peak '+L.reduce((m,v)=>Math.max(m,Math.abs(v)),0));
  const partials=[.25,.5,1,2,3,4,5].map(h=>at(L,24000,38400,hz*h)),best=Math.max(...partials);assert.ok(best>.004,s.name+' sounds: '+best);
  const h=[.25,.5,1,2,3,4,5][partials.indexOf(best)],near=Math.max(at(L,24000,38400,ct(hz*h,25)),at(L,24000,38400,ct(hz*h,-25)));
  assert.ok(best>near*3,`${s.name}: partial ${h} stands on its pitch (${best.toFixed(4)} / ${near.toFixed(4)})`);
  const l=new Float32Array(128),r=new Float32Array(128);let blocks=0;while(k.render(l,r,128)&&blocks<SR*60/128)blocks++;
  assert.ok(blocks<SR*60/128,s.name+' goes to sleep');assert.equal(k.active(),0);
 }
});
test('a glissando ends exactly on its target',()=>{
 const plain={depth:1,pull:.3,bloom:0,space:0,air:0,drift:0,beat:0,tide:0,weave:0,strike:0,flow:0,sustain:1,glide:.05,attack:.005}; // flow moves the phase on purpose
 const from=220,to=220*2**(7/19),{L}=play(plain,2,kin=>[[0,{t:'on',id:1,hz:from,vel:.8,kin}],[.4,{t:'bend',id:1,hz:to}]]);
 const level=c=>at(L,48000,45000,ct(to,c));
 assert.ok(level(0)>level(1)&&level(0)>level(-1),`${level(-1)} ${level(0)} ${level(1)}`);
 // the phase against a reference on the target stands still: half a second later it has not turned
 const turn=from=>{let a=0,b=0;for(let i=0;i<24000;i++){const w=.5-.5*Math.cos(2*Math.PI*i/24000),x=2*Math.PI*((from+i)*to/SR%1);a+=L[from+i]*w*Math.cos(x);b+=L[from+i]*w*Math.sin(x)}return Math.atan2(b,a)/2/Math.PI};
 let d=turn(68000)-turn(44000);d-=Math.round(d);const off=1200*Math.log2(1+d/.5/to);assert.ok(Math.abs(off)<.005,'cents off: '+off);
 assert.ok(level(0)>at(L,48000,45000,from)*100,'nothing is left on the old pitch');
});
test('nine notes at once and broken messages do no harm',()=>{
 const {L,k}=play(M.FACTORY[0].params,1,kin=>[...Array.from({length:9},(_,i)=>[i*.05,{t:'on',id:i,hz:110*(1+i/3),vel:.9,kin}]),[.5,{t:'bend',id:1,hz:0}],[.5,{t:'bend',id:99,hz:300}],[.55,{t:'on',id:50,hz:NaN,vel:1,kin}],[.6,{t:'alloff'}]]);
 assert.ok(L.every(v=>Number.isFinite(v)&&Math.abs(v)<=1.01));assert.ok(k.active()<=k.NV);
});
test('with Grid bond the whole family lies on the tuning, whatever the tuning is',()=>{
 const grid=(period,n,base=220)=>({base,period,tones:Array.from({length:n*2+1},(_,i)=>base*period**(i/n))});
 for(const g of [grid(2,12),grid(2,19),grid(2,31),grid(3,13)]){
  const p=M.holoParams({bind:1,kinA:1.5,kinB:1.75}),key=M.HOLO_PARAMS[8][1];p[8]=1;assert.match(key,/./);
  for(const r of M.holoKin(g,g.base,p)){const steps=Math.log(r)/Math.log(g.period)*(g.tones.length-1)/2;assert.ok(Math.abs(steps-Math.round(steps))<1e-6,'on the tuning: '+r)}
  p[8]=0;assert.ok(Math.abs(M.holoKin(g,g.base,p)[1]-p[6])<1e-12,'free without the bond');
 }
 assert.equal(M.holoNearest(grid(2,12),220*2**(61/12)*1.001).toFixed(6),(220*2**(61/12)).toFixed(6),'the tuning goes on above the visible grid');
});

const plainTone = {depth:0,bloom:0,air:0,strike:0,tide:0,space:0,anchor:0,width:0,level:1,attack:.001,sustain:1,tone:20000};
function probe(params={},sr=SR){
 const k=M.createHolomorphKernel(sr,M.HOLO_RANGES),p=M.holoParams({...plainTone,...params});
 k.setAll(p,true);
 const left=new Float32Array(128),right=new Float32Array(128);
 const note=(id,vel=.8)=>k.noteOn(id,375,vel,kinOf(p));
 function blocks(count){
  let peak=0;
  for(let i=0;i<count;i++){
   if(!k.render(left,right,128))break;
   for(let j=0;j<128;j++)peak=Math.max(peak,Math.abs(left[j]),Math.abs(right[j]));
  }
  return peak;
 }
 return {k,left,right,note,blocks};
}
test('stealing at a waveform peak cannot double the signal during decimator latency',()=>{
 for(const sr of [48000,96000]){
  const {k,left,note,blocks}=probe({},sr);
  note(1);
  for(let i=2;i<=k.NV;i++)note(i,0);
  const peak=blocks(100),last=left[127];
  assert.ok(Math.abs(last)>peak*.8);
  note(9,0);
  const after=blocks(1);
  assert.ok(after<=peak*1.03,'peak '+peak+' -> '+after);
  for(let i=0;i<32;i++)assert.ok(Math.abs(left[i]-(i?left[i-1]:last))<.015,'step at '+i);
 }
});
test('idle engines apply edits before the next attack',()=>{
 const {k,note,blocks}=probe();
 blocks(500);
 k.setParam(30,0);
 blocks(500);
 note(1);
 assert.equal(blocks(10),0);
 k.setParam(30,1);
 assert.ok(blocks(100)>.1,'sounding voices still respond to live edits');
});
test('a bypassed pitch shifter cannot resurrect an old tail after silence',()=>{
 const {k,note,blocks}=probe({space:1,size:.4,tail:.2,rise:1,release:.03});
 note(1); assert.ok(blocks(300)>.1);
 k.setParam(27,0); blocks(120); k.allOff(); blocks(1000);
 assert.equal(k.active(),0);
 k.setParam(27,1); note(2,0);
 assert.ok(blocks(100)<.00002);
});
test('a change of grid period preserves the phase of a held note and applies to new attacks',()=>{
 const a=probe({abyss:.65}),b=probe({abyss:.65});
 for(const x of [a,b]){x.note(1);x.blocks(102)}
 a.k.setDegree(3);
 a.blocks(2);b.blocks(2);assert.deepEqual(a.left,b.left);
 a.note(2);b.note(2);a.blocks(2);b.blocks(2);assert.notDeepEqual(a.left,b.left);
});
test('high Abyss leaves headroom for the two extra folds at 440 Hz',()=>{
 const {L}=play({...plainTone,depth:2,pull:1,flow:.005,aperture:.5,abyss:1,drift:0,weave:0,beat:0},
  1.2,kin=>[[0,{t:'on',id:1,hz:440,vel:1,kin}]]);
 assert.ok(at(L,9600,48000,440)>.01);
 // Reproduced at 4591 Hz (moves by 20 Hz with a 10 Hz change in device rate).
 const spurious=Math.max(...[4589,4590,4591,4592,4593].map(hz=>at(L,9600,48000,hz)));
 assert.ok(spurious<1e-4,'foldback '+20*Math.log10(spurious)+' dBFS');
});
test('a particle impact changes only the voice that received it',()=>{
 function render(impact){
  const k=M.createHolomorphKernel(SR,M.HOLO_RANGES),p=M.holoParams({space:0,air:0,attack:.001});
  k.setAll(p,true);
  const on={t:'on',hz:330,vel:.8,kin:kinOf(p),lite:1};
  k.handle({...on,id:1});
  k.handle({...on,id:2,vel:0,impact});
  const l=new Float32Array(512),r=new Float32Array(512);
  k.render(l,r,l.length);const first=l.slice();
  k.handle({...on,id:3,impact});k.render(l,r,l.length);
  return [first,l];
 }
 const plain=render();
 for(const impact of [{brightness:1,attackHardness:0},{brightness:0,attackHardness:1}]){
  const coloured=render(impact);
  assert.deepEqual(coloured[0],plain[0]);assert.notDeepEqual(coloured[1],plain[1]);
 }
});
