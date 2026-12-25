// @ts-check
/* Own the audible Rich Transfer request. Renderers keep their existing workers
   and caches. A late result may finish computing but may never start audio. */

/**
 * @typedef {{
 *   phase: 'idle' | 'preparing' | 'playing';
 *   progress: number;
 *   mode: string | null;
 *   scope: string | null;
 *   error: string | null;
 * }} ForgeTransportSnapshot
 * @typedef {{
 *   scope?: string;
 *   onEnd?: () => void;
 *   onProgress?: (progress: number) => void;
 *   onPosition?: (value: any) => void;
 *   [key: string]: any;
 * }} ForgeTransportStartOptions
 */

/**
 * @param {{
 *   play: (mode: string, options: any) => Promise<any>;
 *   stopAudio: () => void;
 *   stopOtherAudio?: () => void;
 * }} deps
 */
function __createForgeTransferTransport({play,stopAudio,stopOtherAudio}){
 /** @type {Readonly<ForgeTransportSnapshot>} */
 const idle=Object.freeze({phase:'idle',progress:0,mode:null,scope:null,error:null});
 /** @type {Set<() => void>} */
 const listeners=new Set();
 /** @type {Readonly<ForgeTransportSnapshot>} */
 let snapshot=idle;
 /** @type {{ mode: string; scope: string } | null} */
 let active=null;
 /** @param {ForgeTransportSnapshot} value */
 function publish(value){
  snapshot=Object.freeze(value);
  for(const listener of listeners)listener();
 }
 function reset(){
  if(snapshot===idle)return;
  active=null;
  publish(idle);
 }
 /** @param {string} [scope] @returns {boolean} */
 function stop(scope){
  if(scope&&scope!==active?.scope)return false;
  if(!active)return false;
  reset();
  stopAudio();
  return true;
 }
 /** @param {string} mode @param {ForgeTransportStartOptions} [options] @returns {Promise<boolean>} */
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
    onProgress:(/** @type {number} */ value)=>{
     if(!current()||!Number.isFinite(value))return;
     const progress=Math.max(snapshot.progress,Math.min(1,Math.max(0,value)));
     if(progress!==snapshot.progress)publish({...snapshot,progress});
     options.onProgress?.(progress);
    },
    onPosition:(/** @type {any} */ value)=>{if(current())options.onPosition?.(value);}
   });
   if(!current())return false;
   if(played)publish({...snapshot,phase:'playing',progress:1});
   else reset();
   return !!played;
  }catch(error){
   if(!current())return false;
   if((/** @type {any} */ (error))?.name==='AbortError'){reset();return false;}
   active=null;
   publish({...idle,mode,scope,error:(/** @type {any} */ (error))?.message??String(error)});
   throw error;
  }
 }
 /** @param {string} mode @param {ForgeTransportStartOptions} [options] */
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
  /** @param {() => void} fn */
  subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn);}});
}

const __ForgeTransferTransport=__createForgeTransferTransport({
 play:(mode,options)=>__f333PlayRichTransfer(mode,options),
 stopAudio:()=>__f333Stop(),
 stopOtherAudio:()=>{Id.stop();globalThis.__XenWaveUIW01?.stopAllAudio?.();}
});

