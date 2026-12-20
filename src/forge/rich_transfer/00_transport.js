/* Own the audible Rich Transfer request. Renderers keep their existing workers
   and caches. A late result may finish computing but may never start audio. */
function __createForgeTransferTransport({play,stopAudio,stopOtherAudio}){
 const idle=Object.freeze({phase:'idle',progress:0,mode:null,scope:null,error:null});
 const listeners=new Set();
 let snapshot=idle,active=null;
 function publish(value){
  snapshot=Object.freeze(value);
  for(const listener of listeners)listener();
 }
 function reset(){
  if(snapshot===idle)return;
  active=null;
  publish(idle);
 }
 function stop(scope){
  if(scope&&scope!==active?.scope)return false;
  if(!active)return false;
  reset();
  stopAudio();
  return true;
 }
 async function start(mode,options={}){
  if(active)stop();
  const scope=options.scope??'forge';
  const job={mode,scope};
  active=job;
  const current=()=>active===job;
  const complete=()=>{
   if(!current())return;
   reset();
   options.onEnd?.();
  };
  publish({mode,scope,phase:'preparing',progress:0,error:null});
  try{
   const played=await play(mode,{
    ...options,isCurrent:current,onEnd:complete,
    onInterrupted:()=>{if(current())reset();},
    onProgress:value=>{
     if(!current()||!Number.isFinite(value))return;
     const progress=Math.max(snapshot.progress,Math.min(1,Math.max(0,value)));
     if(progress!==snapshot.progress)publish({...snapshot,progress});
     options.onProgress?.(progress);
    },
    onPosition:value=>{if(current())options.onPosition?.(value);}
   });
   if(!current())return false;
   if(played)publish({...snapshot,phase:'playing',progress:1});
   else reset();
   return !!played;
  }catch(error){
   if(!current())return false;
   if(error?.name==='AbortError'){reset();return false;}
   active=null;
   publish({...idle,mode,scope,error:error?.message??String(error)});
   throw error;
  }
 }
 function toggle(mode,options={}){
  const scope=options.scope??'forge';
  if(active?.mode===mode&&active.scope===scope){stop();return;}
  if(!stop())stopAudio();
  stopOtherAudio?.();
  // Panels show the failure from the shared snapshot. The Forge's regular
  // Play entry point calls start directly and retains its own error reporting.
  void start(mode,options).catch(()=>{});
 }
 return Object.freeze({start,toggle,stop,reset,snapshot:()=>snapshot,
  subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}});
}

const __ForgeTransferTransport=__createForgeTransferTransport({
 play:(mode,options)=>__f333PlayRichTransfer(mode,options),
 stopAudio:()=>__f333Stop(),
 stopOtherAudio:()=>{Id.stop();globalThis.__XenWaveUIW01?.stopAllAudio?.();}
});
