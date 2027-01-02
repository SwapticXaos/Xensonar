/* L9-DIAG1 (diagnostic build only): bounded, passive source and playback witness.
 * Observers are side-chains through ZERO-GAIN sinks. They do not replace any
 * instrument connection, modify PCM, or participate in the recorder clock.
 * Analyser polling is an estimate: a silent window DOES NOT prove no audio
 * occurred between polls. Diagnose with the corresponding raw WAV as well.
 */
(function(){
 const kinds=['keyboard','wave','particle','rootFollow'];
 const completed=[],playback=[],active=new Map();
 let enabled=(()=>{try{return new URLSearchParams(globalThis.location?.search||'').get('xenDiag')==='1'||globalThis.localStorage?.getItem('xensonar.looprec.diag')==='1'}catch{return false}})(),lastTakeId=null,serial=0;
 const bounded=(arr,item,/** @type {number} */ max)=>{arr.push(item);if(arr.length>max)arr.shift()};
 const clean=(/** @type {number} */ v)=>Number.isFinite(v)?Math.round(v*1e6)/1e6:null;
 const clock=()=>Date.now();
 function tap(ctx,node){
  if(!ctx?.createAnalyser||!ctx?.createGain||!ctx?.destination)return null;
  const input=ctx.createGain(),analyser=ctx.createAnalyser(),silent=ctx.createGain();
  analyser.fftSize=2048;analyser.smoothingTimeConstant=0;silent.gain.value=0;
  input.connect(analyser);analyser.connect(silent);silent.connect(ctx.destination);
  const buf=new Float32Array(analyser.fftSize);
  let attached=false;
  try{if(node){node.connect(input);attached=true}}catch{}
  return {input,analyser,silent,buf,attached,close(){try{if(node&&attached)node.disconnect(input)}catch{};for(const x of [input,analyser,silent])try{x.disconnect()}catch{}}};
 }
 function measure(meter,stat){
  try{meter.analyser.getFloatTimeDomainData(meter.buf);let peak=0,sum=0;
   for(let i=0;i<meter.buf.length;i++){const x=meter.buf[i];const a=Math.abs(x);if(a>peak)peak=a;sum+=x*x}
   const rms=Math.sqrt(sum/meter.buf.length);
   stat.windows++;stat.peak=Math.max(stat.peak,peak);stat.rmsMax=Math.max(stat.rmsMax,rms);stat.rmsSqSum+=rms*rms;
   if(peak>0.0001&&rms>0.00001)stat.activeWindows++;
  }catch(error){stat.meterErrors++;stat.lastError=String(error?.message??error)}
 }
 function stat(){return{connections:0,windows:0,activeWindows:0,peak:0,rmsMax:0,rmsSqSum:0,meterErrors:0}}
 function pack(a){return{connections:a.connections,windows:a.windows,activeWindows:a.activeWindows,peak:clean(a.peak),rmsMax:clean(a.rmsMax),rmsMean:clean(a.windows?Math.sqrt(a.rmsSqSum/a.windows):0),meterErrors:a.meterErrors,
  // An inactive sampled window never proves absence of all transient audio.
  observedSignal:a.activeWindows>0?true:(a.windows>0?false:null)}}
 function start(ctx,meta){
  const id=meta.traceId||'capture-witness-'+(++serial);
  if(!enabled)return{setBoundary(){},attach(){},detach(){},stop(){return{traceId:id,enabled:false,reason:'disabled'}}};
  const taps=new Map(),stats=new Map(),attached=new Map();
  try{for(const kind of kinds){const m=tap(ctx,null);if(m)taps.set(kind,m);stats.set(kind,stat())}}
  catch(error){for(const m of taps.values())m.close();return{setBoundary(){},attach(){},detach(){},stop(){return{traceId:id,enabled:false,reason:String(error)}}}}
  const result={traceId:id,enabled:true,available:taps.size===kinds.length,createdAt:clock(),startFrame:meta.startFrame,recordingStartSec:meta.startSec,sampleRate:ctx.sampleRate,bpm:meta.bpm,sourceLevels:{},meterKind:'parallel-zero-gain-analyser',sampleIntervalMs:75};
  let ended=false;
  const timer=setInterval(()=>{
   if(ctx.state==='closed'||ctx.currentTime<result.recordingStartSec)return;
   for(const [kind,m] of taps)measure(m,stats.get(kind));
  },75);
  const witness={
   setBoundary(startSec,startFrame){result.recordingStartSec=startSec;result.startFrame=startFrame},
   attach(kind,node){if(ended||!taps.has(kind)||!node||attached.has(node))return;
    try{node.connect(taps.get(kind).input);attached.set(node,kind);stats.get(kind).connections++}catch(error){stats.get(kind).meterErrors++;stats.get(kind).lastError=String(error)}
   },
   detach(kind,node){const k=attached.get(node);if(k===undefined)return;attached.delete(node);try{node.disconnect(taps.get(k).input)}catch{}},
   stop(phase='finished'){
    if(ended)return result;ended=true;clearInterval(timer);
    for(const [node,kind] of attached){try{node.disconnect(taps.get(kind).input)}catch{}}
    attached.clear();for(const m of taps.values())m.close();
    result.endedAt=clock();result.phase=phase;
    result.sourceLevels=Object.fromEntries(kinds.map(k=>[k,pack(stats.get(k))]));
    // No inference of the actual contribution to the summed PCM from peak alone.
    bounded(completed,result,12);active.delete(id);return result;
   }
  };
  active.set(id,witness);return witness;
 }
 function recordPlayback(info){
  if(!enabled||!info?.id)return()=>{};
  const {ctx,source,id}=info;
  const r={entryId:id,at:clock(),audioNowSec:clean(ctx?.currentTime),sampleRate:ctx?.sampleRate??null,
   recordedBpm:info.recordedBpm??null,playBpm:info.bpm,materialTimeMode:info.materialTimeMode,
   playbackRate:clean(info.playbackRate),startAtSec:clean(info.startAtSec),
   offsetSec:clean(info.offsetSec),attackPhaseSec:clean(info.attackPhaseSec),
   phaseEngine:info.phaseEngine,pitchCents:info.pitchCents,att:info.att,nudgeMode:info.nudgeMode,
   busTap:'material-EQ-output, parallel zero-gain meter',windows:0,activeWindows:0,peak:0,rmsMax:0};
  bounded(playback,r,12);
  let meter;try{meter=tap(ctx,source)}catch(error){r.meterStatus='failed';r.meterError=String(error?.message??error);return()=>{}}
  if(!meter){r.meterStatus='unavailable';return()=>{}};
  const a=stat();let /** @type {number | null} */ timer=null,closed=false;
  function stop(){if(closed)return;closed=true;clearInterval(timer);r.endedAt=clock();Object.assign(r,pack(a));meter.close()}
  const started=clock();timer=setInterval(()=>{
   if(ctx.state==='closed'||clock()-started>18000){stop();return}
   if(ctx.currentTime<info.startAtSec)return;
   measure(meter,a);if(ctx.currentTime>=info.startAtSec+4)stop();
  },75);
  return stop;
 }
 function setTakeId(traceId,id){if(!id)return;lastTakeId=id;
  for(const r of completed)if(r.traceId===traceId)r.takeId=id;
 }
 function snapshot(){return{schema:'xensonar-looprec-diag1-v1',enabled,lastTakeId,
   recentCaptures:completed.map(r=>structuredCloneSafe(r)),recentPlayback:playback.map(r=>structuredCloneSafe(r)),activeCaptureCount:active.size,
   limitations:['Source RMS/peak are sampled side-chain observations, not a full PCM stem or guaranteed exhaustive evidence.','Material-output side-chain peak does not establish pitch fidelity; compare the raw WAV and audible output.']}}
 function structuredCloneSafe(v){return JSON.parse(JSON.stringify(v))}
 function download(/** @type {Blob} */ blob,/** @type {string} */ name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)}
 function report(){const id=lastTakeId;let rec=null;
  try{rec=globalThis.__XenLoopRecDiagnostics??null}catch{}
  return{...snapshot(),loopRec:rec,voice:id&&typeof __XenMaterialVoiceMix!=='undefined'?__XenMaterialVoiceMix.get(id):null,
   materialPitch:id?globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__?.material?.[id]??null:null,
   materialPhase:id?globalThis.__XEN_MATERIAL_PHASE_DIAGNOSTICS__?.materials?.[id]??null:null,
   exportedAt:new Date().toISOString()};
 }
 function saveReport(){download(new Blob([JSON.stringify(report(),null,2)],{type:'application/json'}),'XenSonar_L9_DIAG1_'+(lastTakeId||'no-take')+'.json');return report()}
 async function exportLastWav(){
  if(!lastTakeId)throw Error('No DIAG1 take ID yet. Record a Loop before exporting.');
  const db=await globalThis.__XenIDB.open('xensonar-material-library',undefined,{openErrorMessage:'Cannot open material library.'});
  let row;try{row=await new Promise((resolve,reject)=>{const tx=db.transaction('materials','readonly'),req=tx.objectStore('materials').get(lastTakeId);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}finally{db.close()}
  if(!row?.sessionTake||!(row.blob instanceof Blob)||row.blob.size<=44)throw Error('Durable raw WAV for '+lastTakeId+' not available in this origin; no fabricated export.');
  download(row.blob,(row.name||lastTakeId).replace(/[^\w.-]+/g,'_')+'_RAW.wav');return{id:row.id,bytes:row.blob.size};
 }
 async function exportBundle(){const data=saveReport();const wav=await exportLastWav();return{report:data.schema,wav}}
 const api=Object.freeze({start,recordPlayback,setTakeId,snapshot,report,saveReport,exportLastWav,exportBundle,
  enable(value){enabled=!!value;return enabled}});
 globalThis.__XenLoopRecWitness=api;
 if(typeof window!=='undefined')window.__XenLoopRecForensics=Object.freeze({
  snapshot:()=>api.report(),saveReport:()=>api.saveReport(),
  exportLastWav:()=>api.exportLastWav(),exportBundle:()=>api.exportBundle(),
  enable:v=>api.enable(v)
 });
})();
