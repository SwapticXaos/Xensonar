#!/usr/bin/env node
'use strict';
// Diagnostic only: real xg_render command application and sample-frame output.
// Usage: node tools/native-ab/rfl_timing_matrix.cjs <xg_render> <output-directory>
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const binary=path.resolve(process.argv[2]||'build-rfl/xg_render');
const out=path.resolve(process.argv[3]||'rfl-timing-evidence');
const sr=48000, quantum=128, duration=960, threshold=0.1;
const frames=ms=>Math.round(ms*sr/1000);
const sec=f=>f/sr;
const snap=f=>Math.floor(f/quantum)*quantum;
const ms=f=>f*1000/sr;
fs.mkdirSync(out,{recursive:true});
function pulses(samples){
  const found=[];let start=-1;
  for(let i=0;i<=samples.length;i++){
    const active=i<samples.length&&Math.abs(samples[i])>threshold;
    if(active&&start<0)start=i;
    if(!active&&start>=0){found.push({startFrame:start,endFrame:i,durationFrames:i-start});start=-1}
  }
  return found;
}
assert.deepEqual(pulses(Float32Array.from([0,0.5,0.5,0,1,0])),[
  {startFrame:1,endFrame:3,durationFrames:2},{startFrame:4,endFrame:5,durationFrames:1}]);
function source(id){
  return [['create',id,'constant',{}],['connect',id,0,0,0]];
}
function command(id,start){
  return [['start',id,sec(start)],['stop',id,sec(start+duration)]];
}
// A non-audible, structural batch seeds the real engine's previous lateness.
// The subsequent note batch can itself be completely on time.
function seed(at,lag,id){
  return [at,[['stamp',at-frames(lag)],['create',id,'gain',{}]]];
}
function render(name,batches,length){
  const dir=path.join(out,name);fs.mkdirSync(dir,{recursive:true});
  const input=path.join(dir,'scene.json'),output=path.join(dir,'render.f32');
  fs.writeFileSync(input,JSON.stringify({sampleRate:sr,channels:1,length,batches}));
  const r=spawnSync(binary,[input,output],{encoding:'utf8',timeout:60000,maxBuffer:2**20});
  fs.writeFileSync(path.join(dir,'renderer.log'),(r.stdout||'')+(r.stderr||''));
  if(r.error||r.status!==0)throw Error(name+': renderer failed '+(r.error||r.status));
  if(!/0 warnings/.test(r.stderr||'')||/^warning:|^node \d+:/m.test(r.stderr||''))throw Error(name+': renderer warnings');
  const raw=fs.readFileSync(output);
  assert.equal(raw.length,length*4,name+' PCM size');
  const pcm=new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
  assert.ok(pcm.every(Number.isFinite),name+' finite samples');
  return pulses(pcm);
}
const rows=[];
const arrival=48000; // exact quantum boundary (375 * 128)
for(const prior of [0,25,80])for(const lag of [0,8,25,50])for(const lead of [18,30,40,55,60,61,80,120]){
  const stamp=arrival-frames(lag),target=stamp+frames(lead);
  const batches=[[0,source(1)]];
  if(prior)batches.push(seed(arrival-quantum,prior,2));
  batches.push([arrival,[['stamp',stamp],...command(1,target)]]);
  const name='single-p'+prior+'-lag'+lag+'-lead'+lead;
  const got=render(name,batches,arrival+frames(400));
  if(got.length>1)throw Error(name+': unexpected multiple pulses');
  const p=got[0]??null;
  rows.push({priorLagMs:prior,arrivalLagMs:lag,leadMs:lead,
    targetFrame:target,arrivalFrame:arrival,remainingMs:ms(target-arrival),
    onsetFrame:p?.startFrame??null,errorMs:p?ms(p.startFrame-target):null,
    durationMs:p?ms(p.durationFrames):null,
    timely:target-arrival>=frames(15)});
}
const clean=rows.filter(r=>r.priorLagMs===0&&r.arrivalLagMs===0);
assert.ok(clean.every(r=>r.onsetFrame!==null&&Math.abs(r.errorMs)<=ms(1)&&Math.abs(r.durationMs-20)<=ms(1)),
  'zero-lag control must produce exact pulses');
const long=rows.filter(r=>r.leadMs===120);
assert.ok(long.every(r=>r.onsetFrame!==null&&Math.abs(r.errorMs)<=ms(1)), 'long-lookahead positive control');
const live=rows.find(r=>r.priorLagMs===0&&r.arrivalLagMs===25&&r.leadMs===18);
assert.ok(live.onsetFrame!==null&&Math.abs(live.durationMs-20)<=ms(1),'late-note compensation preserves duration');
const grid=[];
for(const mode of ['unstamped','stamped-clean','stamped-history']){
  const n=32, step=6000; // 120 BPM sixteenths; no swing
  const expected=Array.from({length:n},(_,i)=>48000+i*step);
  const batches=[[0,expected.flatMap((_,i)=>source(i+1))]];
  const leads=[18,30,40,55,61,80,100,120];
  const lags=[0,8,0,8,0,25,8,25];
  const history=[25,0,50,0,25,0,80,0];
  const arrivals=[];
  for(let i=0;i<n;i++){
    const lead=leads[i%leads.length],lag=mode==='stamped-history'?lags[i%lags.length]:0;
    const at=snap(expected[i]-frames(lead-lag));
    const stamp=at-frames(lag);
    if(mode==='stamped-history'&&history[i%history.length])
      batches.push(seed(at-quantum,history[i%history.length],100+i));
    const cmd=command(i+1,expected[i]);
    if(mode!=='unstamped')cmd.unshift(['stamp',stamp]);
    batches.push([at,cmd]);
    arrivals.push({index:i,targetFrame:expected[i],arrivalFrame:at,remainingMs:ms(expected[i]-at),leadMs:ms(expected[i]-stamp),lagMs:lag});
  }
  batches.sort((a,b)=>a[0]-b[0]);
  const found=render('grid-'+mode,batches,expected.at(-1)+frames(400));
  // Match by each fixed beat cell; max permitted compensation < 125 ms
  // in this specific scene (seed <=80ms). Never shift matching to hide loss.
  const events=arrivals.map(a=>{
    const candidates=found.filter(p=>p.startFrame>=a.targetFrame-1&&p.startFrame<a.targetFrame+step);
    return {...a,onsets:candidates.map(p=>p.startFrame),errorMs:candidates.length===1?ms(candidates[0].startFrame-a.targetFrame):null,
      durationMs:candidates.length===1?ms(candidates[0].durationFrames):null};
  });
  const errors=events.map(e=>e.errorMs).filter(e=>e!==null);
  const adjacent=events.slice(1).map((e,i)=>e.errorMs===null||events[i].errorMs===null?null:e.errorMs-events[i].errorMs).filter(e=>e!==null);
  const summary={mode,expected:n,detected:found.length,matched:errors.length,
    missingOrMultiple:events.filter(e=>e.onsets.length!==1).length,
    errorMinMs:errors.length?Math.min(...errors):null,errorMaxMs:errors.length?Math.max(...errors):null,
    intervalErrorPeakMs:adjacent.length?Math.max(...adjacent.map(Math.abs)):null};
  grid.push({summary,events});
}
for(const g of grid.slice(0,2))assert.ok(g.summary.matched===32&&g.events.every(e=>Math.abs(e.errorMs)<=ms(1)),g.summary.mode+' grid control');
const timelyShift=rows.filter(r=>r.timely&&r.errorMs!==null&&Math.abs(r.errorMs)>ms(1));
const summary={sampleRate:sr,quantum,rows:rows.length,timelyCases:rows.filter(r=>r.timely).length,
  timelyShifted:timelyShift.length,grid:grid.map(x=>x.summary),
  interpretation:'Diagnostic measurement, not release acceptance. Timely means >=15ms remains at the actual render-quantum arrival.'};
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({summary,rows,grid},null,2));
const fields=Object.keys(rows[0]);
fs.writeFileSync(path.join(out,'single.csv'),fields.join(',')+'\n'+rows.map(r=>fields.map(k=>r[k]??'').join(',')).join('\n')+'\n');
console.log(JSON.stringify(summary,null,2));
console.log('Full per-event timestamps and unmodified PCM are in the artifact.');
