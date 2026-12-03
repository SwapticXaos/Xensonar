// STAB-01: a Wave Editor history step keeps ONE side of its audio (undo step: before; redo step: after). Undo / redo of every step kind
// (splice edits, whole-file renders, sparse moveMix, permutation moveInsert, gain) still restore the exact audio, also after a save/restore
// of the history, also for steps from older saves (both sides). The undo memory of a whole-file edit is the file size (was 2x).
const test=require('node:test'),assert=require('node:assert/strict');
require('../src/post-oct/015-xen-wave-editor-w01-modules.js');const core=globalThis.__XenWaveCoreW01;
const tone=(n,f,ph=0)=>{const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.5*Math.sin(2*Math.PI*f*i/48000+ph);return x};
const doc0=()=>core.create({sampleRate:48000,channels:[tone(48000,220),tone(48000,330,1)]},{maxHistoryBytes:64*1024*1024});
const same=(a,b,msg)=>{assert.equal(a.channels.length,b.channels.length,msg);for(let c=0;c<a.channels.length;c++){assert.equal(a.channels[c].length,b.channels[c].length,msg+' length');assert.ok(a.channels[c].every((v,i)=>Object.is(v,b.channels[c][i])),msg+' samples ch'+c)}};
const sides=e=>e.patches.flatMap(p=>p.segments?p.segments.map(s=>[!!s.before,!!s.after]):[[p.before!=null,p.after!=null]]);
function roundTrip(steps,label){
 const states=[doc0()];for(const step of steps)states.push(step(states[states.length-1]));
 let d=states[states.length-1];
 for(const e of d.history.past)if(!e.gain)for(const [b,a] of sides(e))assert.ok(b&&!a||(!b&&!a),label+': an undo step keeps only before');
 for(let k=states.length-2;k>=0;k--){d=core.undo(d);same(d,states[k],label+' undo to state '+k)}
 for(const e of d.history.future)if(!e.gain)for(const [b,a] of sides(e))assert.ok(a&&!b||(!b&&!a),label+': a redo step keeps only after');
 for(let k=1;k<states.length;k++){d=core.redo(d);same(d,states[k],label+' redo to state '+k)}
 // undo / redo again after a full cycle, and through a save / restore of the history
 const half=Math.floor(states.length/2);for(let k=states.length-1;k>half;k--)d=core.undo(d);
 const src=core.materialize(d,{fileName:'x.wav'}).source,restored=core.create(src);
 assert.equal(restored.history.past.length,d.history.past.length,label+' restored past');assert.equal(restored.history.future.length,d.history.future.length,label+' restored future');
 let r=restored;for(let k=half;k>0;k--){r=core.undo(r);same(r,states[k-1],label+' restored undo '+(k-1))}
 for(let k=1;k<states.length;k++){r=core.redo(r);same(r,states[k],label+' restored redo '+k)}
}
test('splice edits (cut, insert silence, reverse a range, fade) undo / redo exactly',()=>{
 roundTrip([d=>core.edit(d,{type:'reverse',range:{start:1000,end:9000}}),d=>core.edit(d,{type:'delete',range:{start:200,end:700}}),
  d=>core.edit(d,{type:'insertSilence',range:{start:5000,end:5000},length:2400,frames:2400,duration:2400}),d=>core.edit(d,{type:'fadeIn',range:{start:0,end:20000}}),
  d=>core.edit(d,{type:'invert',range:{start:0,end:d.frames},channels:'L'})],'splice');
});
test('whole-file render, gain render, sparse moveMix and permutation moveInsert undo / redo exactly',()=>{
 const render=(d,fn,opt={})=>core.commitRender(d,{documentId:d.id,revision:d.revision,channels:d.channels.map(fn),sampleRate:48000},opt);
 roundTrip([d=>render(d,c=>c.map((v,i)=>v*.5+.01*Math.sin(i))),d=>render(d,c=>c.map(v=>v*1.5),{gainFactor:1.5}),
  d=>core.edit(d,{type:'moveMix',range:{start:1000,end:3000},position:20000}),d=>core.edit(d,{type:'moveInsert',range:{start:4000,end:6000},position:30000}),
  d=>render(d,c=>{const o=c.slice();o.set(c.subarray(0,10000),20000);o.set(c.subarray(20000,30000),0);return o},{rearrangeSlices:[{srcStart:0,dstStart:20000,length:10000},{srcStart:10000,dstStart:10000,length:10000},{srcStart:20000,dstStart:0,length:10000},{srcStart:30000,dstStart:30000,length:18000}]})],'render');
});
test('a whole-file edit costs the file size in undo memory (was twice)',()=>{
 const d=core.edit(doc0(),{type:'reverse',range:{start:0,end:48000}});const fileBytes=2*48000*4;
 assert.equal(d.history.bytes,fileBytes);
});
test('a step from an older save (both sides stored) still undoes / redoes',()=>{
 const a=doc0(),b=core.edit(a,{type:'reverse',range:{start:100,end:40000}});
 const legacy=b.history.past[0],full={...legacy,stored:undefined,patches:legacy.patches.map(p=>({...p,after:b.channels[p.channel].slice(legacy.start,legacy.start+legacy.insert)}))};
 const old={...b,history:{...b.history,past:[full]}};const u=core.undo(old);same(u,a,'legacy undo');same(core.redo(u),b,'legacy redo');
});
