'use strict';
// Deliberately separate observational edge cases from acceptance controls.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),assert=require('node:assert/strict');
const [ref,candidate,root]=process.argv.slice(2);
const sr=48000,arrival=15616,sec=f=>f/sr;
const source=[['create',1,'constant',{}],['create',2,'gain',{}],['param',2,'gain','set',0],['connect',1,2,0,0],['connect',2,0,0,0]];
const gate=(start,end)=>[['param',2,'gain','setValueAtTime',1,start],['param',2,'gain','setValueAtTime',0,end]];
const voice=(start,end)=>[['start',1,start],['stop',1,end]];
const stamped=(at,stamp,cmd)=>[at,[['stamp',Math.round(stamp*sr)],...cmd]];
const scene=batches=>({sampleRate:sr,channels:1,length:sr,batches:[[0,source],...batches]});
const cases=[
 {id:'on-time-short',scene:scene([stamped(arrival,.300,[...gate(.350,.370),...voice(.350,.370)])]),expect:20},
 {id:'overdue-same-batch',scene:scene([stamped(arrival,.290,[...gate(.300,.320),...voice(.300,.320)])]),expect:20},
 {id:'overdue-different-node-first-timestamp',scene:scene([stamped(arrival,.290,[...gate(.300,.320),['param',1,'offset','setValueAtTime',1,.290],...voice(.300,.320)])]),expect:20},
 {id:'overdue-split-start-stop',scene:scene([stamped(arrival,.290,[...gate(.300,.340),['start',1,.300]]),stamped(16000,.330,[['stop',1,.340]])])},
 {id:'on-time-start-after-earlier-automation',scene:scene([stamped(arrival,.290,[...gate(.350,.370),['param',1,'offset','setValueAtTime',1,.300],...voice(.350,.370)])]),expect:20,onset:350},
 {id:'cancel-zero-before-future',scene:scene([stamped(arrival,.290,[['param',2,'gain','cancel',0],...gate(.350,.370),...voice(.350,.370)])]),expect:20,onset:350}
];
function render(binary,name,c){
 const dir=path.join(root,name,c.id);fs.mkdirSync(dir,{recursive:true});
 const input=path.join(dir,'scene.json'),out=path.join(dir,'output.f32');
 fs.writeFileSync(input,JSON.stringify(c.scene));
 const r=spawnSync(binary,[input,out],{encoding:'utf8',timeout:30000});
 fs.writeFileSync(path.join(dir,'renderer.log'),(r.stdout||'')+(r.stderr||''));
 assert.equal(r.status,0,name+'/'+c.id);assert.match(r.stderr,/0 warnings/);
 const buf=fs.readFileSync(out),pcm=new Float32Array(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
 assert.equal(pcm.length,sr);
 let first=-1,last=-1,active=0;
 for(let i=0;i<pcm.length;i++){assert.ok(Number.isFinite(pcm[i]));if(Math.abs(pcm[i])>.1){if(first<0)first=i;last=i;active++}}
 return {firstMs:first<0?null:first*1000/sr,lastMs:last<0?null:last*1000/sr,activeMs:active*1000/sr,
  durationExpectedMs:c.expect??null,onsetExpectedMs:c.onset??null};
}
const rows=cases.map(c=>({id:c.id,reference:render(ref,'reference',c),candidate:render(candidate,'candidate',c)}));
fs.writeFileSync(path.join(root,'results.json'),JSON.stringify(rows,null,2));
console.log(JSON.stringify(rows,null,2));
// Independent gate: exact on-time notes must not be shifted by preceding unrelated automation;
// late single-note gain/source must retain the intended duration. Split stop is observational
// because absolute-score and live-gesture semantics differ.
const failures=rows.filter(x=>x.candidate.durationExpectedMs!==null&&(Math.abs(x.candidate.activeMs-x.candidate.durationExpectedMs)>1||x.candidate.onsetExpectedMs!==null&&(x.candidate.firstMs===null||Math.abs(x.candidate.firstMs-x.candidate.onsetExpectedMs)>1)));
console.log('Candidate edge deviations: '+JSON.stringify(failures.map(x=>x.id)));
process.exitCode=failures.length?1:0;
