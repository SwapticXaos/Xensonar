/* A sustained Emilia audition is offline work. Run its original PCM renderer
   and calibration in a disposable worker; a newer request owns the only job. */
function createEmiliaPreviewWorker(/** @type {Record<string, any>} */ {kernelFactory,renderPCM,recipeTrim,audibleHz,engine,createWorker}){
 let active=null,/** @type {string | null} */ url=null,disposed=false;
 const abort=()=>new DOMException('Emilia preview superseded','AbortError');
 function source(){return /* @xen-minify-worklet */ `
 const __XenNodalDSP=(${kernelFactory.toString()})();
 const ENGINE=${JSON.stringify(engine)},clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a)),trimCache=new Map();
 const normalized=input=>input;let currentPlan;
 const compileEmiliaNetworkColor=()=>currentPlan;
 const __carrierAudibleHz=${audibleHz.toString()};
 ${recipeTrim.toString()}
 ${renderPCM.toString()}
 onmessage=async({data})=>{try{currentPlan=data.plan;
 const track={at:t=>({hz:220,gain:t<1.48?.72:0}),gainAt:t=>t<1.48?.72:0};
 const result=await renderPCM({...data,tracks:[track]});
 postMessage({result},[result.left.buffer,result.right.buffer]);
 }catch(error){postMessage({error:String(error.message||error)})}};`;}
 function cancel(){if(!active)return;const job=active;active=null;job.worker.terminate();job.reject(abort());}
 function render(args){
  if(disposed)return Promise.reject(abort());cancel();
  return new Promise((resolve,reject)=>{
   let worker;
   try{
    if(createWorker)worker=createWorker(source());
    else{if(!url){url=URL.createObjectURL(new Blob([source()],{type:'text/javascript'}));if(typeof window!=='undefined')window.addEventListener?.('pagehide',()=>{if(url){try{URL.revokeObjectURL(url)}catch{}url=null;}},{once:true});}worker=new Worker(url);}
    const job={worker,reject};active=job;
    const finish=(/** @type {Error | null} */ error,result)=>{if(active!==job)return;active=null;worker.terminate();error?reject(error):resolve(result)};
    worker.onmessage=({data})=>data.error?finish(Error(data.error)):finish(null,data.result);
    worker.onerror=event=>finish(Error('Emilia preview worker: '+event.message));
    worker.postMessage(args);
   }catch(error){worker?.terminate();active=null;reject(error)}
  });
 }
 function dispose(){cancel();disposed=true;if(url){URL.revokeObjectURL(url);url=null;}}
 return Object.freeze({render,cancel,dispose});
}
/* Drawn-figure Emilia synthesis through the shared Forge offline-job lifecycle:
   receives a frozen raster snapshot and runs support plan, track curves and
   stereo PCM inside one worker while __f447HearingJobs keeps job ownership. */
function createEmiliaCarrierWorker({kernelFactory,supportSource,paintedTracks,audibleHz,curve,carrierTracks,renderPCM,recipeTrim,engine,offlineJob}){
 let /** @type {string | null} */ cachedScript=null;
 function getScript(){
  if(cachedScript)return cachedScript;
  const support=typeof supportSource==='function'?supportSource():String(supportSource||'');
  cachedScript=/* @xen-minify-worklet */ `
${support}
const __XenNodalDSP=(${kernelFactory.toString()})();
const ENGINE=${JSON.stringify(engine)},clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a)),trimCache=new Map();
const normalized=input=>input;let currentPlan=null,currentMelodicDoc=null;
const compileEmiliaNetworkColor=()=>currentPlan;
const __f333ReadCarrier=()=>currentMelodicDoc;
const __carrierAudibleHz=${audibleHz.toString()};
const curve=${curve.toString()};
${paintedTracks.toString()}
${carrierTracks.toString()}
${recipeTrim.toString()}
${renderPCM.toString()}
function makeFrozenGrid(snap){
 const width=snap.width,height=snap.height,data=snap.data;
 return {width,height,data,getColumn(x,out=new Float32Array(height)){
  if(x<0||x>=width)return out.fill(0);
  for(let y=0;y<height;y++)out[y]=data[y*width+x];
  return out;
 }};
}
self.postMessage({ready:true});
self.onmessage=async({data})=>{
 try{
  currentPlan=data.plan;
  currentMelodicDoc=data.melodicDoc||null;
  const grid=makeFrozenGrid(data.gridSnapshot);
  const now=typeof performance!=='undefined'&&typeof performance.now==='function'?()=>performance.now():()=>Date.now();
  const t0=now();
  const tracks=carrierTracks(grid,data.durationSec,data.previewPitchRatio);
  const carrierTracksMs=now()-t0;
  if(!tracks.length){self.postMessage({error:'Draw a Carrier figure before playing Emilia.'});return;}
  const t1=now();
  const result=await renderPCM({tracks,durationSec:data.durationSec,instrument:data.instrument,sampleRate:data.sampleRate,
   onProgress:progress=>self.postMessage({progress})});
  const renderPcmMs=now()-t1;
  self.postMessage({
   left:result.left,right:result.right,sampleRate:result.sampleRate,voices:result.voices,engine:result.engine,
   trackCount:tracks.length,
   timings:{mode:'worker',carrierTracksMs,renderPcmMs,totalMs:carrierTracksMs+renderPcmMs,frames:result.left.length,tracks:tracks.length,sampleRate:result.sampleRate}
  },[result.left.buffer,result.right.buffer]);
 }catch(error){
  self.postMessage({error:String(error?.message||error),name:error?.name||'Error'});
 }
};`;
  return cachedScript;
 }
 function render({gridSnapshot,melodicDoc=null,durationSec,previewPitchRatio=1,instrument,plan,sampleRate,onProgress,signal,isCancelled,fallback}){
  const runner=offlineJob||(typeof __F35640OfflineJob!=='undefined'?__F35640OfflineJob:null);
  if(!runner)return Promise.reject(Error('Emilia Carrier: offline job runner unavailable.'));
  return runner.run({
   script:getScript(),
   label:'Emilia Carrier',
   options:{onProgress,signal,isCancelled},
   payload:()=>{
    const copy=gridSnapshot.data.slice();
    return {gridSnapshot:{width:gridSnapshot.width,height:gridSnapshot.height,data:copy},melodicDoc,durationSec,previewPitchRatio,instrument,plan,sampleRate};
   },
   transfer:sent=>[sent.gridSnapshot.data.buffer],
   decode:message=>{
    if(!(message.left instanceof Float32Array)||!(message.right instanceof Float32Array)||!message.left.length||message.left.length!==message.right.length)
     throw Error('Incomplete Emilia Carrier PCM result.');
    return message;
   },
   fallback
  });
 }
 return Object.freeze({render,get script(){return getScript();}});
}
