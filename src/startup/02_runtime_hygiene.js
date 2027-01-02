// @ts-check
/* Shared AudioWorklet module registration and one-shot abortable Blob Worker runner.
   Pure lifecycle infrastructure: never alters DSP code, audio graphs, or presets. */
const __xenRuntimeTelemetry = {
 workletLoadFailures: 0,
 /** @type {string|null} */ lastWorkletError: null,
 workerLoadFailures: 0,
 /** @type {string|null} */ lastWorkerError: null,
};

/** @param {BaseAudioContext} ctx @param {string} code @param {{preferDataOnFile?:boolean}} [opts] */
async function __xenAddWorkletModule(ctx,code,{preferDataOnFile=true}={}){
 let error=null;
 const modes=preferDataOnFile&&typeof location!=='undefined'&&location.protocol==='file:'?['data','blob']:['blob','data'];
 for(const mode of modes){
  let /** @type {string | null} */ url=null;
  try{
   url=mode==='blob'?URL.createObjectURL(new Blob([code],{type:'application/javascript'})):'data:application/javascript;charset=utf-8,'+encodeURIComponent(code);
   await ctx.audioWorklet.addModule(url);
   return mode;
  }catch(cause){error=cause}
  finally{if(mode==='blob'&&url)URL.revokeObjectURL(url)}
 }
 __xenRuntimeTelemetry.workletLoadFailures+=1;
 __xenRuntimeTelemetry.lastWorkletError=error instanceof Error?error.message:String(error??'AudioWorklet module could not be loaded.');
 throw error??Error('AudioWorklet module could not be loaded.');
}

/** @param {{code:string,payload?:any,transfer?:Transferable[],signal?:AbortSignal,timeoutMs?:number,timeoutMessage?:string,errorMessage?:string,onProgress?:(p:number)=>void,name?:string}} opts */
function __xenRunBlobWorker({code,payload,transfer=[],signal,timeoutMs=240000,timeoutMessage='Background job timed out.',errorMessage='Background worker failed.',onProgress,name}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new DOMException('Aborted','AbortError'));return}
  let /** @type {Worker | null} */ worker=null;
  /** @type {string|null} */ let url=null;
  /** @type {(()=>void)|null} */ let disposeWorker=null;
  /** @type {ReturnType<typeof setTimeout>|null} */ let timer=null;
  let settled=false;
  /** @param {any} error @param {any} [result] */
  const done=(error,result)=>{
   if(settled)return;
   settled=true;
   if(timer!=null)clearTimeout(timer);
   signal?.removeEventListener('abort',abort);
   if(disposeWorker)disposeWorker();
   else{
    try{worker?.terminate()}catch{}
    if(url)try{URL.revokeObjectURL(url)}catch{}
   }
   error?reject(error):resolve(result);
  };
  const abort=()=>done(new DOMException('Aborted','AbortError'));
  try{
   const fullCode=(typeof globalThis.__XenFFT?.workerSource==='function'?globalThis.__XenFFT.workerSource()+'\n':'')+code;
   if(typeof globalThis.__XenWorker?.spawn==='function'){
    const spawned=globalThis.__XenWorker.spawn(fullCode,name?{name}:undefined);
    worker=spawned.worker;url=spawned.url;disposeWorker=spawned.dispose;
   }else{
    url=URL.createObjectURL(new Blob([fullCode],{type:'text/javascript'}));
    worker=name?new Worker(url,{name}):new Worker(url);
   }
   /** @type {Worker} */ (worker).onmessage=({data})=>{
    if(!data)return;
    if(data.error)done(Error(data.error));
    else if(data.result!==undefined)done(null,data.result);
    else if(Number.isFinite(data.progress)&&typeof onProgress==='function')onProgress(data.progress);
   };
   /** @type {Worker} */ (worker).onerror=event=>{
    const msg=event?.message||errorMessage;
    __xenRuntimeTelemetry.workerLoadFailures+=1;
    __xenRuntimeTelemetry.lastWorkerError=String(msg);
    done(Error(msg));
   };
   signal?.addEventListener('abort',abort,{once:true});
   if(Number.isFinite(timeoutMs)&&timeoutMs>0)timer=setTimeout(()=>done(Error(timeoutMessage)),timeoutMs);
   /** @type {Worker} */ (worker).postMessage(payload,transfer);
  }catch(error){
   __xenRuntimeTelemetry.workerLoadFailures+=1;
   __xenRuntimeTelemetry.lastWorkerError=error instanceof Error?error.message:String(error);
   done(error);
  }
 });
}

/* Central visibility for storage persistence failures (e.g. QuotaExceededError / IDB blocked).
   Zero DOM overhead while healthy; renders a compact dismissible alert only if an error event fires. */
const __xenStorageAlerts=(()=>{
 /** @type {any[]} */ const history=[];
 /** @type {any} */ let banner=null;
 /** @param {string} source @param {any} detail */
 function summarize(source,detail){
  const quota=/quota/i.test(String(detail?.name||'')+' '+String(detail?.message||detail||''));
  const raw=typeof detail==='string'?detail:(detail?.message||detail?.reason||detail?.name||'Unknown storage error');
  const title=source==='root-follow'?'Root Follow storage blocked':'Material storage error';
  const hint=quota?'Browser storage quota exceeded. Export your workspace via Package Station to preserve work.':String(raw);
  return {source,title,hint,quota,at:Date.now(),detail:detail??null};
 }
 function dismiss(){if(banner){try{banner.remove()}catch{}banner=null}}
 /** @param {{title:string,hint:string}} entry */
 function show(entry){
  if(typeof document==='undefined'||!document.body)return;
  if(!banner){
   banner=document.createElement('div');
   banner.setAttribute('role','alert');
   banner.setAttribute('aria-live','assertive');
   banner.dataset.xenStorageAlert='true';
   banner.style.cssText='position:fixed;right:16px;bottom:16px;z-index:2147483000;max-width:420px;padding:11px 14px;border:1px solid #d9826c;border-radius:10px;background:#1e1214f2;color:#fdece8;font:12px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.55);display:flex;gap:12px;align-items:flex-start';
   const body=document.createElement('div');body.style.cssText='flex:1;min-width:0';
   const strong=document.createElement('div');strong.style.cssText='font-weight:650;color:#ffb8a6;margin-bottom:2px';
   const msg=document.createElement('div');msg.style.cssText='color:#f5dad3;overflow-wrap:anywhere';
   const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Dismiss storage notice');
   close.style.cssText='flex:0 0 auto;border:1px solid #7d4640;background:#2f1b1e;color:#ffd4c9;border-radius:6px;width:24px;height:24px;cursor:pointer;line-height:1;font-size:15px;padding:0';
   close.addEventListener('click',dismiss);
   body.append(strong,msg);banner.append(body,close);document.body.append(banner);
   banner._title=strong;banner._msg=msg;
  }
  banner._title.textContent=entry.title;
  banner._msg.textContent=entry.hint;
 }
 /** @param {string} source @param {any} detail */
 function record(source,detail){
  const entry=summarize(source,detail);
  history.push(entry);if(history.length>20)history.shift();
  show(entry);
  return entry;
 }
 if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
  window.addEventListener('xensonar:material-persistence-error',/** @param {any} ev */ ev=>record('material',ev?.detail));
  window.addEventListener('xensonar:root-follow-storage-error',/** @param {any} ev */ ev=>record('root-follow',ev?.detail));
 }
 return Object.freeze({snapshot:()=>history.slice(),dismiss,record});
})();

/* Typed cross-room handoff bus (TS-MOD-08): synchronous pub/sub plus bounded sticky mailbox. */
const __xenRoomBus=typeof __XenTs_roomBus!=='undefined'
 ?__XenTs_roomBus.createRoomBus({onError:/** @param {any} error @param {string} topic */ (error,topic)=>{try{console.error('[xensonar][room-bus]',topic,error)}catch{}}})
 :null;

/* VISUAL-CLOCK-01: VSync-locked visual playhead clock shared across every Xensonar room
   (Live Room, DJ Mix Stage, Bass, Drums, Wave Editor, Spectral Forge, Multitrack, Melodic Loop, Recorder).
   Browser rAF timestamps can be quantized or jittery while the display scans out at a steady 60/75/90/120/144/240 Hz,
   and Web Audio `ctx.currentTime` advances in discrete audio-buffer quanta ahead of the actual speaker output.
   Quantizing single-frame rAF jitter to the estimated VSync period while gently phase-locking to unquantized audio time
   eliminates playhead velocity judder, backward snaps, and cold-resume jumps across every transport. */
const __xenVisualClock=(()=>{
 let sharedPeriod=1/60;
 let lastBusyMs=0;
 const nowMs=()=>typeof performance!=='undefined'&&typeof performance.now==='function'?performance.now():Date.now();
 /** @param {any} ctx */
 function speakerDelaySec(ctx){
  if(!ctx)return 0;
  const outLat=Number.isFinite(ctx.outputLatency)&&ctx.outputLatency>0?Math.min(0.35,ctx.outputLatency):0;
  if(outLat>0)return outLat;
  const baseLat=Number.isFinite(ctx.baseLatency)&&ctx.baseLatency>0?Math.min(0.35,ctx.baseLatency):0;
  return baseLat;
 }
 /** @param {any} ctx */
 function readTimestamp(ctx,wide=false){
  const raw=ctx&&Number.isFinite(ctx.currentTime)?ctx.currentTime:0;
  const outLat=ctx&&Number.isFinite(ctx.outputLatency)&&ctx.outputLatency>0?Math.min(0.35,ctx.outputLatency):0;
  const spkLat=speakerDelaySec(ctx);
  let renderEst=raw,audibleEst=Math.max(0,raw-spkLat),trusted=false;
  if(ctx&&typeof ctx.getOutputTimestamp==='function'){
   try{
    const ts=ctx.getOutputTimestamp();
    if(ts&&Number.isFinite(ts.contextTime)&&ts.contextTime>0){
     const interp=Number.isFinite(ts.performanceTime)&&ts.performanceTime>0
      ?Math.max(0,Math.min(wide?Math.min(.3,Math.max(.06,(ctx.baseLatency||0)+.025)):.06,(nowMs()-ts.performanceTime)*0.001))
      :0;
     const lag=raw-ts.contextTime;
     // True speaker-audible time: trust contextTime whenever it sits within a plausible [ -20ms .. +350ms ] hardware lag behind currentTime,
     // including Linux Chromium / Opera GX where outputLatency reports 0 while contextTime accurately reflects the audio sink.
     if(lag>=-0.02&&lag<=(wide ? Math.min(1,Math.max(.35,(ctx.outputLatency||0)+(ctx.baseLatency||0)+.05)) : .35)){
      audibleEst=Math.max(0,Math.min(raw+0.015,ts.contextTime+interp));
      trusted=true;
     }
     const candRender=ts.contextTime+outLat+interp;
     if((outLat>0||Math.abs(ts.contextTime-raw)<0.015)&&Math.abs(candRender-raw)<0.05){
      renderEst=candRender;
     }
    }
   }catch{}
  }
  return {raw,renderEst,audibleEst,trusted};
 }
 /** @param {any} ctx */
 function audioNow(ctx){
  if(!ctx)return 0;
  return readTimestamp(ctx).renderEst;
 }
 /** @param {any} ctx */
 function audibleNow(ctx){
  if(!ctx)return 0;
  return readTimestamp(ctx).audibleEst;
 }
 function touch(){lastBusyMs=nowMs()}
 function isBusy(){return lastBusyMs>0&&(nowMs()-lastBusyMs)<1200}
 /** @param {number} px */
 function snapPx(px){
  if(!Number.isFinite(px))return 0;
  const dpr=typeof window!=='undefined'&&Number.isFinite(window.devicePixelRatio)&&window.devicePixelRatio>0?window.devicePixelRatio:1;
  return Math.round(px*dpr)/dpr;
 }
 const ctxIds=new WeakMap();
 let nextCtxId=1;
 /** @param {any} ctx */
 function contextIdOf(ctx){
  if(!ctx||typeof ctx!=='object')return 'none';
  let id=ctxIds.get(ctx);
  if(!id){id='ctx-'+(nextCtxId++);ctxIds.set(ctx,id)}
  return id;
 }
 /** @param {any} ctx @param {number} [startAudioTime] */
 function create(ctx,startAudioTime){
  const p=nowMs()*0.001;
  const curA=audioNow(ctx);
  const startA=Number.isFinite(startAudioTime)?/** @type {number} */ (startAudioTime):curA;
  const lead=Math.max(0,startA-curA);
  const isNative=!!(ctx&&ctx.__xenNative);
  const sr=ctx&&Number.isFinite(ctx.sampleRate)&&ctx.sampleRate>0?ctx.sampleRate:48000;
  return {
   contextId:contextIdOf(ctx),
   epoch:1,
   sampleRate:sr,
   startPerf:p+lead,
   lastPerf:p,
   smoothClock:Math.max(0,curA-startA),
   framePeriod:sharedPeriod,
   /** @type {number[]} */ dtRing:[],
   initAudio:curA,
   initPerf:p,
   audioAnchored:!isNative||(curA>0.02&&ctx.state==='running')
  };
 }
 /** @param {any} st @param {any} ctx @param {number} [nextStartAudioTime] */
 function invalidateAnchor(st,ctx,nextStartAudioTime){
  if(!st)return;
  const p=nowMs()*0.001;
  const curA=audioNow(ctx);
  const startA=Number.isFinite(nextStartAudioTime)?/** @type {number} */ (nextStartAudioTime):curA;
  st.contextId=contextIdOf(ctx);
  st.epoch=(st.epoch||1)+1;
  st.sampleRate=ctx&&Number.isFinite(ctx.sampleRate)&&ctx.sampleRate>0?ctx.sampleRate:(st.sampleRate||48000);
  st.startPerf=p+Math.max(0,startA-curA);
  st.lastPerf=p;
  st.dtRing=[];
  st.initAudio=curA;
  st.initPerf=p;
  st.smoothClock=Math.max(0,curA-startA);
  st.audioAnchored=!!(ctx&&ctx.state==='running');
 }
 /** @param {number[]} ring */
 function medianPeriod(ring){
  const a=ring.slice().sort((x,y)=>x-y);
  const m=a.length>>1;
  return a.length%2?a[m]:(a[m-1]+a[m])*0.5;
 }
 /** @param {any} st @param {number} rawDt */
 function advancePeriod(st,rawDt){
  let T=st.framePeriod||sharedPeriod||1/60;
  if(rawDt>=0.003&&rawDt<=0.036){
   if(!Array.isArray(st.dtRing))st.dtRing=[];
   st.dtRing.push(rawDt);
   if(st.dtRing.length>9)st.dtRing.shift();
   if(st.dtRing.length>=3){
    const med=medianPeriod(st.dtRing);
    // Lock immediately when monitor refresh rate differs (75/90/100/120/144/240Hz);
    // otherwise gently track median so dropped/slow frames never bias T upward.
    if(Math.abs(med-T)>T*0.14)T=med;
    else T=T*0.90+med*0.10;
    st.framePeriod=T;
    sharedPeriod=T;
   }
  }
  if(rawDt<=0.001)return 0;
  if(rawDt>=T*0.45&&rawDt<=T*1.55)return T;
  if(rawDt>T*1.55&&rawDt<=0.085)return Math.round(rawDt/T)*T;
  return rawDt;
 }
 /** @param {number} currentSmooth @param {number} stepDt @param {number} targetAudio */
 function phaseLockStep(currentSmooth,stepDt,targetAudio){
  const predicted=currentSmooth+stepDt;
  const err=targetAudio-predicted;
  if(err>0.35){
   // Returned from background tab or large forward audio jump: snap forward cleanly.
   return targetAudio;
  }
  if(err<-1.5){
   // Extreme backward jump (>1.5s, e.g. unanchored external loop wrap): re-anchor cleanly.
   return targetAudio;
  }
  if(err<-0.04){
   // Ahead of audio: NEVER jump backwards! Smoothly decelerate (or coast/hold on audio stall)
   // so audio catches up invisibly without any backward playhead snap.
   const slowMax=err<-0.15?stepDt:stepDt*0.65;
   const corr=Math.max(-slowMax,err*0.35);
   return Math.max(currentSmooth,predicted+corr);
  }
  if(err>0.04){
   // Moderately behind audio: smoothly accelerate up to 1.45x without jarring jumps.
   const fastMax=stepDt*0.45;
   const corr=Math.min(fastMax,err*0.30);
   return Math.max(currentSmooth,predicted+corr);
  }
  // Phase-locked zone (|err| <= 40ms): gentle ±4% nudge crushes rAF jitter while staying locked.
  const maxCorr=stepDt*0.04;
  const corr=Math.max(-maxCorr,Math.min(maxCorr,err*0.12));
  return Math.max(currentSmooth,predicted+corr);
 }
 /** @param {any} st @param {any} ctx @param {number} startAudioTime @param {number} [rafMs] */
 function step(st,ctx,startAudioTime,rafMs){
  touch();
  const perfNow=(Number.isFinite(rafMs)?/** @type {number} */ (rafMs):nowMs())*0.001;
  const rawA=audioNow(ctx);
  const ctxElapsed=Math.max(0,rawA-startAudioTime);
  if(st.followOutput)return ctxElapsed; // Desktop preview adapter already exposes speaker time.
  const curCtxId=contextIdOf(ctx);
  const curSr=ctx&&Number.isFinite(ctx.sampleRate)&&ctx.sampleRate>0?ctx.sampleRate:0;
  if(st.contextId&&curCtxId!==st.contextId){
   invalidateAnchor(st,ctx,startAudioTime);
   return st.smoothClock;
  }
  if(curSr>0&&st.sampleRate&&curSr!==st.sampleRate){
   invalidateAnchor(st,ctx,startAudioTime);
   return st.smoothClock;
  }
  if(!ctx||ctx.state!=='running'){
   st.lastPerf=perfNow;
   st.smoothClock=ctxElapsed;
   st.audioAnchored=false;
   return ctxElapsed;
  }
  if(!Number.isFinite(st.startPerf)){
   st.startPerf=perfNow;st.lastPerf=perfNow;st.smoothClock=ctxElapsed;
  }
  if(perfNow<st.startPerf){
   st.lastPerf=perfNow;st.smoothClock=0;return 0;
  }
  // Cold/resumed native context guard: wait briefly for the first real audio quantum instead of racing ahead during upload.
  if(!st.audioAnchored){
   if(ctxElapsed>0||rawA>st.initAudio+1e-4){
    st.audioAnchored=true;
    st.smoothClock=ctxElapsed;
    st.lastPerf=perfNow;
    return ctxElapsed;
   }
   if(perfNow-st.startPerf<0.35){
    st.lastPerf=perfNow;
    st.smoothClock=0;
    return 0;
   }
   st.audioAnchored=true;
  }
  const prev=Math.max(st.startPerf,st.lastPerf);
  const rawDt=Math.max(0,Math.min(0.12,perfNow-prev));
  st.lastPerf=perfNow;
  const stepDt=advancePeriod(st,rawDt);
  const next=phaseLockStep(st.smoothClock,stepDt,ctxElapsed);
  st.smoothClock=next;
  return next;
 }
 /** @param {any} st @param {any} ctx @param {number} [startAudioTime] @param {number} [rafMs] */
 function stepAudible(st,ctx,startAudioTime,rafMs){
  // Melodic stems loop on the audio timeline. Re-read the sink on every paint,
  // including the first frame after a seek or a missed animation callback.
  if(st.followOutput && Number.isFinite(startAudioTime)){
   touch();
   if(st.outputAnchor!==startAudioTime || st.outputEpoch!==st.epoch){
    st.outputAnchor=startAudioTime;st.outputEpoch=st.epoch;st.outputElapsed=0;
   }
   if(ctx.state==='suspended'||ctx.state==='interrupted')return st.outputElapsed;
   const stamp=readTimestamp(ctx,true);
   const elapsed=stamp.audibleEst-Number(startAudioTime);
   st.outputElapsed=Math.max(st.outputElapsed,elapsed);
   return st.outputElapsed;
  }
  const anchor=Number.isFinite(startAudioTime)?/** @type {number} */ (startAudioTime)+speakerDelaySec(ctx):audioNow(ctx);
  return step(st,ctx,anchor,rafMs);
 }
 /* Continuous VSync audio clock for Live Room surfaces (DJ Mix Stage, Bass, Drums, Material Track, RFL).
    Same-frame calls within <0.5ms share one coalesced timestamp so every live playhead moves in lockstep. */
 const continuousAudibleClocks=new WeakMap();
 const continuousRenderClocks=new WeakMap();
 /** @param {any} ctx @param {{audible?:boolean}} [opts] */
 function createContinuous(ctx,opts){
  const audible=opts?.audible!==false;
  const p=nowMs()*0.001;
  const curA=audible?audibleNow(ctx):audioNow(ctx);
  const sr=ctx&&Number.isFinite(ctx.sampleRate)&&ctx.sampleRate>0?ctx.sampleRate:48000;
  return {
   contextId:contextIdOf(ctx),
   sampleRate:sr,
   audible,
   lastPerf:p,
   smoothTime:curA,
   framePeriod:sharedPeriod,
   /** @type {number[]} */ dtRing:[]
  };
 }
 /** @param {any} st @param {any} ctx @param {number} [rafMs] @param {{audible?:boolean}} [opts] */
 function stepContinuous(st,ctx,rafMs,opts){
  if(!ctx)return 0;
  touch();
  const audible=opts?.audible!==undefined?!!opts.audible:st.audible!==false;
  const perfNow=(Number.isFinite(rafMs)?/** @type {number} */ (rafMs):nowMs())*0.001;
  const targetA=audible?audibleNow(ctx):audioNow(ctx);
  const curCtxId=contextIdOf(ctx);
  const curSr=ctx&&Number.isFinite(ctx.sampleRate)&&ctx.sampleRate>0?ctx.sampleRate:0;
  if(!ctx||ctx.state!=='running'||(st.contextId&&curCtxId!==st.contextId)||(curSr>0&&st.sampleRate&&curSr!==st.sampleRate)){
   st.contextId=curCtxId;
   st.sampleRate=curSr||st.sampleRate||48000;
   st.lastPerf=perfNow;
   st.smoothTime=targetA;
   st.dtRing=[];
   return targetA;
  }
  const deltaPerf=perfNow-st.lastPerf;
  // Same-frame coalescing: multiple live surfaces reading on the same rAF frame share the exact instant.
  if(deltaPerf>=-0.0005&&deltaPerf<0.0005&&Math.abs(targetA-st.smoothTime)<0.25){
   return st.smoothTime;
  }
  // Tab backgrounded or long idle gap (>350ms): snap cleanly to live audio without dragging.
  if(deltaPerf>0.35||deltaPerf<-0.05){
   st.lastPerf=perfNow;
   st.smoothTime=targetA;
   st.dtRing=[];
   return targetA;
  }
  const rawDt=Math.max(0,Math.min(0.12,deltaPerf));
  st.lastPerf=perfNow;
  const stepDt=advancePeriod(st,rawDt);
  const next=phaseLockStep(st.smoothTime,stepDt,targetA);
  st.smoothTime=next;
  return next;
 }
 /** @param {any} ctx @param {number} [rafMs] @param {{audible?:boolean}} [opts] */
 function smoothTime(ctx,rafMs,opts){
  if(!ctx||typeof ctx!=='object')return 0;
  const audible=opts?.audible!==false;
  const map=audible?continuousAudibleClocks:continuousRenderClocks;
  let st=map.get(ctx);
  if(!st){
   st=createContinuous(ctx,{audible});
   map.set(ctx,st);
   return st.smoothTime;
  }
  return stepContinuous(st,ctx,rafMs,{audible});
 }
 return Object.freeze({
  audioNow,
  audibleNow,
  speakerDelaySec,
  create,
  step,
  stepAudible,
  invalidateAnchor,
  createContinuous,
  stepContinuous,
  smoothTime,
  snapPx,
  touch,
  isBusy,
  getPeriod:()=>sharedPeriod
 });
})();

const __xenFocusArbitrator=typeof __XenTs_coreContracts!=='undefined'&&typeof __XenTs_coreContracts.createFocusArbitrator==='function'
 ?__XenTs_coreContracts.createFocusArbitrator()
 :null;
const __xenAudioContextRegistry=typeof __XenTs_coreContracts!=='undefined'&&typeof __XenTs_coreContracts.createAudioContextRegistry==='function'
 ?__XenTs_coreContracts.createAudioContextRegistry()
 :null;
const __xenCoreContracts=typeof __XenTs_coreContracts!=='undefined'
 ?Object.freeze({
   ...__XenTs_coreContracts,
   createVersionedStore:typeof __XenTs_versionedStore!=='undefined'?__XenTs_versionedStore.createVersionedStore:null,
   createIdbStore:typeof __XenTs_versionedStore!=='undefined'?__XenTs_versionedStore.createIdbStore:null,
   classifyStorageError:typeof __XenTs_versionedStore!=='undefined'?__XenTs_versionedStore.classifyStorageError:null,
   estimateStorageHeadroom:typeof __XenTs_versionedStore!=='undefined'?__XenTs_versionedStore.estimateStorageHeadroom:null,
   idbCatalog:typeof __XenTs_versionedStore!=='undefined'?__XenTs_versionedStore.XEN_IDB_CATALOG:null,
   focusArbitrator:__xenFocusArbitrator,
   audioContextRegistry:__xenAudioContextRegistry
  })
 :null;

/**
 * Safely attaches a ResizeObserver / IntersectionObserver / MutationObserver
 * to a DOM target only when `target instanceof Element`, preventing the classic
 * `ResizeObserver.observe: Argument 1 is not an object` crash during room/mode switches.
 * @param {any} observer @param {any} target @param {any} [options]
 */
function __xenObserveElement(observer,target,options){
 if(!observer||typeof observer.observe!=='function')return false;
 if(!target||typeof target!=='object'||(typeof Element!=='undefined'&&!(target instanceof Element)))return false;
 try{
  if(options!==undefined)observer.observe(target,options);
  else observer.observe(target);
  return true;
 }catch{return false}
}

/**
 * Creates a guarded ResizeObserver watching one or more optional Element targets.
 * Returns a `{ observer, disconnect }` handle that is always safe to call in cleanups.
 * @param {any} targets @param {ResizeObserverCallback} callback
 */
function __xenObserveResize(targets,callback){
 const noop=Object.freeze({observer:null,disconnect(){}});
 if(typeof ResizeObserver!=='function'||typeof callback!=='function')return noop;
 const list=Array.isArray(targets)?targets:[targets];
 let /** @type {ResizeObserver | null} */ observer=null;
 try{observer=new ResizeObserver(callback)}catch{return noop}
 let attached=0;
 for(const node of list){
  if(__xenObserveElement(observer,node))attached+=1;
 }
 if(!attached){
  try{observer.disconnect()}catch{}
  return noop;
 }
 return {observer,disconnect(){try{observer.disconnect()}catch{}}};
}

/**
 * Safely attaches a MutationObserver to a DOM Node only when `target instanceof Node`
 * (or any object in Node.js mock-DOM tests where `Node` is undefined).
 * @param {any} observer @param {any} target @param {any} [options]
 */
function __xenObserveNode(observer,target,options){
 if(!observer||typeof observer.observe!=='function')return false;
 if(!target||typeof target!=='object'||(typeof Node!=='undefined'&&!(target instanceof Node)))return false;
 try{
  if(options!==undefined)observer.observe(target,options);
  else observer.observe(target);
  return true;
 }catch{return false}
}

/**
 * Safely reads and JSON-parses a localStorage/sessionStorage key, returning `fallback`
 * on restricted storage (SecurityError) or corrupted JSON.
 * @param {string} key @param {any} [fallback] @param {Storage} [storage]
 */
function __xenSafeReadJsonStorage(key,fallback=null,storage){
 try{
  const store=storage||(typeof window!=='undefined'?window.localStorage:globalThis.localStorage);
  if(!store||typeof store.getItem!=='function')return fallback;
  const raw=store.getItem(key);
  if(!raw)return fallback;
  return JSON.parse(raw);
 }catch{return fallback}
}

/**
 * Safely writes a string value to localStorage/sessionStorage, returning true on
 * success and false on QuotaExceededError / SecurityError.
 * @param {string} key @param {any} value @param {Storage} [storage]
 */
function __xenSafeWriteStorage(key,value,storage){
 try{
  const store=storage||(typeof window!=='undefined'?window.localStorage:globalThis.localStorage);
  if(!store||typeof store.setItem!=='function')return false;
  store.setItem(key,String(value));
  return true;
 }catch{return false}
}

/**
 * AUDIO-SAFETY-01: Zero-latency, unity-gain Web Audio speaker-protection layer for preview & audition contexts.
 * Prevents lethal DC offsets, NaN/Infinity bursts, or runaway >0 dBFS spikes from reaching hardware speakers
 * without DynamicsCompressorNode's automatic makeup gain or lookahead delay:
 *   12 Hz DC-blocker HPF -> pre(0.25) -> 4x-oversampled soft-ceiling WaveShaper (exact unity <= 0.92, ceiling 0.985) -> post(4.0).
 */
const __xenAudioSafety=(()=>{
 const safeDestByCtx=new WeakMap();
 /** @type {Float32Array|null} */ let safetyCurve=null;
 const HEADROOM_SCALE=4;
 function getSafetyCurve(){
  if(safetyCurve)return safetyCurve;
  const n=4097,curve=new Float32Array(n),knee=0.92,ceiling=0.985,span=ceiling-knee;
  for(let i=0;i<n;i++){
   const u=(i/(n-1))*2-1,v=u*HEADROOM_SCALE,av=Math.abs(v);
   const limited=av<=knee?v:Math.sign(v)*(knee+span*Math.tanh((av-knee)/span));
   curve[i]=limited/HEADROOM_SCALE;
  }
  safetyCurve=curve;
  return curve;
 }
 /** @param {AudioBuffer|null|undefined} buffer @param {number} [ceiling] */
 function sanitizeBuffer(buffer,ceiling=1.0){
  if(!buffer||typeof buffer.getChannelData!=='function')return 0;
  const chCount=Math.max(0,buffer.numberOfChannels|0);
  const maxAbs=Number.isFinite(ceiling)&&ceiling>0?ceiling:1.0;
  let repaired=0;
  for(let ch=0;ch<chCount;ch++){
   let /** @type {Float32Array} */ data;
   try{data=buffer.getChannelData(ch)}catch{continue}
   if(!data)continue;
   for(let i=0;i<data.length;i++){
    const v=data[i];
    if(!Number.isFinite(v)){data[i]=0;repaired++}
    else if(v>maxAbs){data[i]=maxAbs;repaired++}
    else if(v<-maxAbs){data[i]=-maxAbs;repaired++}
   }
  }
  return repaired;
 }
 /** @param {any} ctx */
 function getSafeDestination(ctx){
  if(!ctx||!ctx.destination)return null;
  const cached=safeDestByCtx.get(ctx);
  if(cached)return cached;
  if(typeof ctx.createBiquadFilter!=='function'||typeof ctx.createWaveShaper!=='function'||typeof ctx.createGain!=='function'){
   return ctx.destination;
  }
  try{
   const dcBlock=ctx.createBiquadFilter();
   dcBlock.type='highpass';
   dcBlock.frequency.value=12;
   dcBlock.Q.value=0.707;
   const pre=ctx.createGain();
   pre.gain.value=1/HEADROOM_SCALE;
   const ceiling=ctx.createWaveShaper();
   ceiling.curve=getSafetyCurve();
   ceiling.oversample='4x';
   const post=ctx.createGain();
   post.gain.value=HEADROOM_SCALE;
   dcBlock.connect(pre);
   pre.connect(ceiling);
   ceiling.connect(post);
   post.connect(ctx.destination);
   safeDestByCtx.set(ctx,dcBlock);
   return dcBlock;
  }catch{
   return ctx.destination;
  }
 }
 return Object.freeze({sanitizeBuffer,getSafeDestination,getSafetyCurve});
})();

/* Non-blocking dismissible notice banner replacing window.alert across iframes & desktop shells.
   Zero DOM overhead while idle; supports Escape dismissal and auto-hide without stalling audio. */
const __xenNotice=(()=>{
 /** @type {any} */ let el=null;
 /** @type {ReturnType<typeof setTimeout>|number} */ let timer=0;
 /** @type {((ev:KeyboardEvent)=>void)|null} */ let onKey=null;
 function dismiss(){
  if(timer){clearTimeout(timer);timer=0}
  if(onKey&&typeof document!=='undefined'){document.removeEventListener('keydown',onKey);onKey=null}
  if(el){try{el.remove()}catch{}el=null}
 }
 /** @param {any} message @param {{title?:string,timeoutMs?:number}} [opts] */
 function show(message,opts={}){
  const text=String(message||'').trim();
  if(!text)return false;
  if(typeof document==='undefined'||!document.body){
   try{console.warn('[xensonar][notice]',text)}catch{}
   return false;
  }
  if(timer){clearTimeout(timer);timer=0}
  if(!el){
   el=document.createElement('div');
   el.setAttribute('role','alert');
   el.setAttribute('aria-live','assertive');
   el.dataset.xenNotice='true';
   el.style.cssText='position:fixed;right:16px;top:16px;z-index:2147483001;max-width:440px;padding:11px 14px;border:1px solid #8a93c5;border-radius:10px;background:#17192bf5;color:#f2f0fc;font:12.5px/1.45 system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.58);display:flex;gap:12px;align-items:flex-start';
   const body=document.createElement('div');body.style.cssText='flex:1;min-width:0';
   const title=document.createElement('div');title.style.cssText='font-weight:650;color:#c4b5fd;margin-bottom:2px';
   const msg=document.createElement('div');msg.style.cssText='color:#eceaf8;overflow-wrap:anywhere';
   const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Dismiss notice');
   close.style.cssText='flex:0 0 auto;border:1px solid #6b72a8;background:#26294a;color:#f2f0fc;border-radius:6px;width:24px;height:24px;cursor:pointer;line-height:1;font-size:15px;padding:0';
   close.addEventListener('click',dismiss);
   body.append(title,msg);el.append(body,close);document.body.appendChild(el);
   el._title=title;el._msg=msg;
   onKey=ev=>{if(ev.key==='Escape')dismiss()};
   document.addEventListener('keydown',onKey);
  }
  el._title.textContent=opts.title||'XenSonar Notice';
  el._msg.textContent=text;
  const ms=Number.isFinite(opts.timeoutMs)?/** @type {number} */ (opts.timeoutMs):7000;
  if(ms>0)timer=setTimeout(dismiss,ms);
  return true;
 }
 return Object.freeze({show,dismiss});
})();

globalThis.__XenStorageAlerts=__xenStorageAlerts;
globalThis.__XenNotice=__xenNotice;
globalThis.__XenRoomBus=__xenRoomBus;
globalThis.__XenVisualClock=__xenVisualClock;
globalThis.__XenAudioSafety=__xenAudioSafety;
globalThis.__xenObserveElement=__xenObserveElement;
globalThis.__xenObserveNode=__xenObserveNode;
globalThis.__xenObserveResize=__xenObserveResize;
globalThis.__xenSafeReadJsonStorage=__xenSafeReadJsonStorage;
globalThis.__xenSafeWriteStorage=__xenSafeWriteStorage;
if(__xenCoreContracts)globalThis.__XenContracts=__xenCoreContracts;
/* The main bundle is a module, so its top-level names are not globals. The room boundaries read the shadow ledger here. */
if(typeof __XenTs_units!=='undefined')/** @type {any} */ (globalThis).__XenTs_units=__XenTs_units;
/** @type {any} */
let __xenDefaultCapabilities = null;
function __xenGetCapabilities() {
  if (__xenDefaultCapabilities) return __xenDefaultCapabilities;
  const capMod = typeof __XenTs_capabilityRegistry !== 'undefined' ? __XenTs_capabilityRegistry : null;
  if (capMod && typeof capMod.createDefaultCapabilityRegistry === 'function') {
    __xenDefaultCapabilities = capMod.createDefaultCapabilityRegistry({
      readRuntimeProbe: () => capMod.collectAmbientRuntimeProbe(__xenRuntimeTelemetry),
      getRoomBus: () => __xenRoomBus,
    });
  }
  return __xenDefaultCapabilities;
}

globalThis.__XenRuntimeHygiene = Object.freeze({
  addWorkletModule: __xenAddWorkletModule,
  runBlobWorker: __xenRunBlobWorker,
  observeElement: __xenObserveElement,
  observeNode: __xenObserveNode,
  observeResize: __xenObserveResize,
  safeReadJsonStorage: __xenSafeReadJsonStorage,
  safeWriteStorage: __xenSafeWriteStorage,
  storageAlerts: __xenStorageAlerts,
  notice: __xenNotice,
  roomBus: __xenRoomBus,
  visualClock: __xenVisualClock,
  audioSafety: __xenAudioSafety,
  contracts: __xenCoreContracts,
  boundaryShadow: () => globalThis.__XenTs_units?.snapshotBoundaryShadow() ?? null,
  capabilities: __xenGetCapabilities,
  environmentReport: () => {
    const reg = __xenGetCapabilities();
    if (!reg) return null;
    const res = reg.invoke('runtime.probeEnvironment');
    return res && res.ok ? res.value : null;
  },
  runtimeTelemetry: () => Object.freeze({ ...__xenRuntimeTelemetry }),
  focusArbitrator: __xenFocusArbitrator,
  audioContextRegistry: __xenAudioContextRegistry,
});
