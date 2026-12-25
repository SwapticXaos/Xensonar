#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';

const root = process.cwd();
const outDir = path.join(root, '.xensonar-checks', 'wave-overtone-arp-p1');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
const entry = path.join(outDir, 'probe.ts');
const bundle = path.join(outDir, 'probe.mjs');

fs.writeFileSync(entry, `
import { markFxRoute } from '../../src/features/xensonar/audio/fxRouteActivity';
import { createEmptyAudioTrafficForensicsState } from '../../src/features/xensonar/audioTraffic/audioTrafficForensics';
import { startWaveOvertoneArpRuntime, stopWaveOvertoneArpRuntime, type WaveOvertoneArpQueueEntry } from '../../src/features/xensonar/audioTraffic/waveOvertoneArpRuntime';

type Failure = { label:string; detail?:string };
const failures:Failure[]=[];
let assertions=0;
function check(label:string, condition:boolean, detail=''){
  assertions += 1;
  if(!condition) failures.push({label,detail});
}

let intervalCallback:(()=>void)|null=null;
let intervalId=100;
(globalThis as any).window={
  setInterval(cb:()=>void){ intervalCallback=cb; return ++intervalId; },
  clearInterval(id:number){ if(id===intervalId) intervalCallback=null; },
};

function entry(overrides:Partial<WaveOvertoneArpQueueEntry>={}):WaveOvertoneArpQueueEntry{
  return { dueTime:1, freq:440, amp:0.2, duration:0.16, waveform:'sine', cutoff:2400, q:1.4, prominence:0.7, ...overrides };
}

function makeRuntime(queue:WaveOvertoneArpQueueEntry[], now=1, hooks:any={}){
  let beginCount=0;
  let playCount=0;
  let targetReadCount=0;
  let lastTargets:any[]|null=null;
  const ctx:any={ currentTime:now };
  const refs:any=hooks.refs ?? { waveOvertoneArpQueueRef:{current:queue}, waveOvertoneArpTimerRef:{current:null}, trafficRef:{current:createEmptyAudioTrafficForensicsState()} };
  const cleanup=startWaveOvertoneArpRuntime({
    audioCtx:ctx,
    room:'RESONANCE',
    enabled:true,
    refs,
    beginTransientEvent(){ beginCount+=1; return { source:'other', requestedVoices:1, intensity:1 } as any; },
    playScheduledTone(_freq,_offset,_dur,_type,_volume,_q,_cutoff,targets){ playCount+=1; lastTargets=(Array.isArray(targets)?targets:[targets]) as any[]; return true; },
    getTargets(){ targetReadCount+=1; return []; },
    ...hooks,
  });
  return { ctx, refs, cleanup, tick(){ if(!intervalCallback) throw new Error('interval not active'); intervalCallback(); }, counts(){ return {beginCount,playCount,targetReadCount,lastTargets}; } };
}

// 1) Guaranteed-stale ARP work must be discarded before transient admission or target resolution.
{
  const future=entry({dueTime:1.30,freq:660});
  const stale=entry({dueTime:0.89,freq:330}); // 110 ms late at audioNow=1.0; guaranteed outside the <=90 ms source='other' window.
  const rt=makeRuntime([stale,future],1.0);
  rt.tick();
  const c=rt.counts();
  check('>90ms stale ARP skips beginTransientEvent', c.beginCount===0, String(c.beginCount));
  check('>90ms stale ARP skips playScheduledTone', c.playCount===0, String(c.playCount));
  check('>90ms stale ARP skips target resolution', c.targetReadCount===0, String(c.targetReadCount));
  check('stale recovery removes stale item', rt.refs.waveOvertoneArpQueueRef.current.length===1, String(rt.refs.waveOvertoneArpQueueRef.current.length));
  check('stale recovery preserves future item and order', rt.refs.waveOvertoneArpQueueRef.current[0]===future, String(rt.refs.waveOvertoneArpQueueRef.current[0]?.freq));
  rt.cleanup();
}

// 1b) Flush diagnostics must report the compacted queue, not the stale pre-flush array.
{
  const traffic=createEmptyAudioTrafficForensicsState();
  const ctx:any={currentTime:1};
  const future=entry({dueTime:1.3});
  const refs:any={
    waveOvertoneArpQueueRef:{current:[entry({dueTime:0.89}),future]},
    waveOvertoneArpTimerRef:{current:null},
    trafficRef:{current:traffic},
  };
  const cleanup=startWaveOvertoneArpRuntime({
    audioCtx:ctx, room:'RESONANCE', enabled:true, refs,
    beginTransientEvent(){ return { source:'other', requestedVoices:1, intensity:1 } as any; },
    playScheduledTone(){ return true; },
    getTargets(){ return []; },
  });
  if(!intervalCallback) throw new Error('interval not active');
  intervalCallback();
  check('traffic queue length follows compacted recovery queue', traffic.waveOvertoneArp.queueLength===1, String(traffic.waveOvertoneArp.queueLength));
  check('stale pre-admission drop is accounted as failed due work', traffic.waveOvertoneArp.lastFlushDue===1 && traffic.waveOvertoneArp.lastFlushFailed===1, JSON.stringify(traffic.waveOvertoneArp));
  cleanup();
}

// 2) A still-plausible late ARP event must not inherit the 20 ms Wave/Particle cutoff.
{
  const rt=makeRuntime([entry({dueTime:0.915})],1.0); // 85 ms late: may still be valid for source='other'.
  rt.tick();
  const c=rt.counts();
  check('85ms-late ARP still reaches admission', c.beginCount===1, String(c.beginCount));
  check('85ms-late ARP still reaches scheduled playback boundary', c.playCount===1, String(c.playCount));
  rt.cleanup();
}

// 3) ARP must apply the same active-FX route semantics as the normal WaveStarter.
{
  const active:any={id:'active'};
  const parked:any={id:'parked'};
  const unknown:any={id:'unknown'};
  markFxRoute(active,true);
  markFxRoute(parked,false);
  let beginCount=0;
  let playCount=0;
  let lastTargets:any[]=[];
  const ctx:any={currentTime:1};
  const refs:any={ waveOvertoneArpQueueRef:{current:[entry({dueTime:1})]}, waveOvertoneArpTimerRef:{current:null} };
  const cleanup=startWaveOvertoneArpRuntime({
    audioCtx:ctx, room:'RESONANCE', enabled:true, refs,
    beginTransientEvent(){ beginCount+=1; return { source:'other', requestedVoices:1, intensity:1 } as any; },
    playScheduledTone(_freq,_offset,_dur,_type,_volume,_q,_cutoff,targets){ playCount+=1; lastTargets=(Array.isArray(targets)?targets:[targets]).filter(Boolean) as any[]; return true; },
    getTargets(){ return [active,parked,unknown]; },
  });
  if(!intervalCallback) throw new Error('interval not active');
  intervalCallback();
  check('fresh ARP admits exactly once', beginCount===1, String(beginCount));
  check('fresh ARP plays exactly once', playCount===1, String(playCount));
  check('parked FX is absent from ARP aux targets', !lastTargets.includes(parked), lastTargets.map((x:any)=>x?.id).join(','));
  check('active FX remains in ARP aux targets', lastTargets.includes(active), lastTargets.map((x:any)=>x?.id).join(','));
  check('unknown/external target retains routing contract', lastTargets.includes(unknown), lastTargets.map((x:any)=>x?.id).join(','));
  cleanup();
}


// 4) A callback exception must consume the due work once, without replaying
// previously started notes or blocking unrelated later entries.
for (const phase of ['admission','targets','playback']) {
  const starts:number[]=[];
  let calls=0;
  const maybeThrow=()=>{ if(++calls===2) throw new Error('probe failure '+ 'x'.repeat(500)); };
  const rt=makeRuntime([entry({freq:220}),entry({freq:330}),entry({freq:440})],1,{
    beginTransientEvent(){ if(phase==='admission') maybeThrow(); return {} as any; },
    getTargets(){ if(phase==='targets') maybeThrow(); return []; },
    playScheduledTone(freq:number){ if(phase==='playback') maybeThrow(); starts.push(freq); return true; },
  });
  let escaped=false;
  try { rt.tick(); } catch { escaped=true; }
  check(phase+' exception stays inside the secondary ARP boundary', !escaped);
  check(phase+' exception consumes due queue before callbacks', rt.refs.waveOvertoneArpQueueRef.current.length===0);
  rt.tick();
  check(phase+' failure never replays a successful note', starts.join(',')==='220,440', starts.join(','));
  const traffic=rt.refs.trafficRef.current;
  check(phase+' failure and later successes are accounted', traffic.waveOvertoneArp.lastFlushPlayed===2 && traffic.waveOvertoneArp.lastFlushFailed===1);
  const failure=traffic.recentEvents.find((event:any)=>event.kind==='play-failed');
  check(phase+' failure has bounded phase-specific diagnostics', failure?.detail.callbackFailed===1 && failure.detail.lastCallbackError.startsWith(phase+':') && failure.detail.lastCallbackError.length<=300);
  rt.cleanup();
}


// A renderer can start a tone and then throw. The boundary cannot undo that
// partial start, so the note must be consumed rather than retried.
{
  const starts:number[]=[];
  const rt=makeRuntime([entry({freq:220})],1,{
    playScheduledTone(freq:number){ starts.push(freq); throw new Error('after start'); },
  });
  let escaped=false;
  for(let tick=0;tick<2;tick++) { try { rt.tick(); } catch { escaped=true; } }
  check('partial-start exception is contained', !escaped);
  check('partial start followed by throw never retries the note', starts.join(',')==='220' && rt.refs.waveOvertoneArpQueueRef.current.length===0);
  rt.cleanup();
}
{
  const rt=makeRuntime([entry()],1,{playScheduledTone(){ return false; }});
  rt.tick(); rt.tick();
  check('refused secondary note is consumed once and counted', rt.refs.waveOvertoneArpQueueRef.current.length===0 && rt.refs.trafficRef.current.waveOvertoneArp.failedTotal===1);
  rt.cleanup();
}

// 5) Stop from any callback owns cleanup, including the retained future queue.
for (const phase of ['admission','targets','playback']) {
  let rt:any;
  const starts:number[]=[];
  rt=makeRuntime([entry({freq:220}),entry({freq:330}),entry({dueTime:2,freq:660})],1,{
    beginTransientEvent(){ if(phase==='admission') stopWaveOvertoneArpRuntime(rt.refs); return {} as any; },
    getTargets(){ if(phase==='targets') stopWaveOvertoneArpRuntime(rt.refs); return []; },
    playScheduledTone(freq:number){ starts.push(freq); if(phase==='playback') stopWaveOvertoneArpRuntime(rt.refs); return true; },
  });
  rt.tick();
  check(phase+' stop never resurrects future work', rt.refs.waveOvertoneArpQueueRef.current.length===0);
  check(phase+' stop prevents remaining starts', starts.join(',')===(phase==='playback'?'220':''), starts.join(','));
  check(phase+' stop keeps timer inactive and stop diagnostics', rt.refs.waveOvertoneArpTimerRef.current===null && rt.refs.trafficRef.current.waveOvertoneArp.lastStage==='runtime-stop');
}

// 6) New work added by a callback survives this flush; it joins the next tick.
{
  const starts:number[]=[];
  let rt:any;
  rt=makeRuntime([entry({freq:220}),entry({dueTime:2,freq:660})],1,{
    playScheduledTone(freq:number){ starts.push(freq); if(freq===220) rt.refs.waveOvertoneArpQueueRef.current.push(entry({freq:330})); return true; },
  });
  rt.tick();
  check('reentrant enqueue survives queue compaction', rt.refs.waveOvertoneArpQueueRef.current.map((item:any)=>item.freq).join(',')==='660,330');
  check('reentrant enqueue does not extend the current flush', starts.join(',')==='220');
  check('flush diagnostics include reentrant enqueue', rt.refs.trafficRef.current.waveOvertoneArp.queueLength===2);
  rt.tick();
  check('reentrant enqueue plays once on next tick', starts.join(',')==='220,330');
  rt.cleanup();
}

// 7) Future-only ticks keep the queue identity and order. Mixed due/future
// entries preserve due order, 20 ms scheduling and original intended time.
{
  const queue=[entry({dueTime:2,freq:660}),entry({dueTime:3,freq:880})];
  const rt=makeRuntime(queue);
  for(let index=0;index<100;index++) rt.tick();
  check('future-only ticks reuse the original queue', rt.refs.waveOvertoneArpQueueRef.current===queue);
  check('future-only ticks preserve entries without admission', queue.map(item=>item.freq).join(',')==='660,880' && rt.counts().beginCount===0);
  rt.cleanup();
}
{
  const starts:any[]=[];
  const queue=[entry({dueTime:2,freq:660}),entry({dueTime:1.015,freq:220}),entry({dueTime:3,freq:880}),entry({dueTime:1,freq:330})];
  const rt=makeRuntime(queue,1,{
    playScheduledTone(freq:number,offset:number,_dur:any,_type:any,_vol:any,_q:any,_cutoff:any,_targets:any,options:any){ starts.push({freq,offset,options}); return true; },
  });
  rt.tick();
  check('mixed queue preserves future order in place', rt.refs.waveOvertoneArpQueueRef.current===queue && queue.map(item=>item.freq).join(',')==='660,880');
  check('mixed queue preserves due order', starts.map(item=>item.freq).join(',')==='220,330');
  check('20ms horizon retains original scheduled attack', Math.abs(starts[0].offset-0.015)<1e-9 && starts[0].options.intendedStartTimeSec===1.015 && starts[0].options.source==='other');
  rt.cleanup();
}

// 8) An obsolete timer callback or cleanup cannot consume/stop a newer run.
{
  const old=makeRuntime([entry({freq:220})]);
  const obsolete=intervalCallback!;
  const newer=makeRuntime([entry({freq:330})],1,{refs:old.refs});
  const timer=old.refs.waveOvertoneArpTimerRef.current;
  obsolete();
  check('obsolete tick cannot consume newer queue', old.counts().playCount===0 && old.refs.waveOvertoneArpQueueRef.current.length===1);
  old.cleanup();
  check('obsolete cleanup cannot stop newer owner', old.refs.waveOvertoneArpTimerRef.current===timer);
  let escaped=false;
  try { newer.tick(); } catch { escaped=true; }
  check('new owner retains playback after obsolete cleanup', !escaped && newer.counts().playCount===1);
  newer.cleanup();
}

if(failures.length){
  for(const f of failures) console.error('[wave-overtone-arp-p1] FAIL '+f.label+(f.detail?' :: '+f.detail:''));
  console.error('[wave-overtone-arp-p1] '+(assertions-failures.length)+'/'+assertions+' assertions passed');
  process.exit(1);
}
console.log('[wave-overtone-arp-p1] PASS '+assertions+'/'+assertions+' behavioral assertions');
`);

await build({ entryPoints:[entry], outfile:bundle, bundle:true, platform:'node', format:'esm', target:'node20', logLevel:'silent' });
const result=spawnSync(process.execPath,[bundle],{cwd:root,encoding:'utf8',env:{...process.env}});
if(result.stdout) process.stdout.write(result.stdout);
if(result.stderr) process.stderr.write(result.stderr);
process.exit(result.status ?? 1);
