// @ts-check
/* ROOM4-03 · shared Multitrack services in the main bundle (cold: nothing runs until used).
 *
 * __XenMultitrackInbox — ONE "Send to Multitrack" path for every room (Wave Editor, Spectral Forge,
 * Melodic Loop, raw import inside Room IV). Audio becomes a durable Material through the existing
 * owner (__registerDurableMaterial), losslessly: the original WAV blob, or a Float32 WAV of PCM.
 * A small inbox (IndexedDB "xensonar-multitrack-v1", key "inbox") tells Room IV to lay each item on
 * a new track below the existing ones. The same database holds the Room IV project ("current").
 * Tempo fitting happens at playback only (tape rate); the stored material is never re-timed.
 *
 * __xenViewportRail — neutral math for a draggable/resizable overview rail (the Melodic Loop's
 * interaction model: drag the window, drag its edges to zoom, click to jump), reusable by any room.
 */
/** Asks the room shell to change rooms and passes on its answer: 'opened', 'stayed' (the person kept the current room),
   'not-allowed' (this path does not lead to that room) or 'no-answer' (no room shell is listening).
   @param {string} room @param {string} source @returns {'opened' | 'stayed' | 'not-allowed' | 'no-answer'} */
const __xenNavigateRoom=(room,source)=>{
 /** @type {{room: string, outcome: 'opened' | 'stayed' | 'not-allowed' | 'no-answer'}} */
 const request={room,outcome:'no-answer'};
 globalThis.__XenRoomBus?.publish?.('room:navigate',{room,source});
 window.dispatchEvent(new CustomEvent('xensonar:multitrack:roundtrip-navigate',{detail:request}));
 return request.outcome;
};
/* SEND-WAVE: single hand-off of an audio file to the Forge Wave Editor (RoomBus + DOM fallback). */
/** @param {AbortSignal | null | undefined} sig */
const __xenSleepAbort=sig=>new Promise(ok=>{const t=setTimeout(()=>{sig?.removeEventListener?.('abort',w);ok(undefined)},80);const w=()=>{clearTimeout(t);ok(undefined)};sig?.addEventListener?.('abort',w,{once:true})});
/** @param {any} req @param {AbortSignal | null} sig @param {() => boolean} stop @returns {Promise<boolean>} */
async function __xenDeliverEditorRequest(req,sig,stop){
 const bus=globalThis.__XenRoomBus;
 if(bus?.deliver){const ok=await bus.deliver('forge:send-to-editor-file',req,{ttlMs:14400,signal:sig||undefined});return !stop()&&ok}
 for(let a=0;a<180;a++){
  if(stop())return false;
  window.dispatchEvent(new CustomEvent('xensonar:forge:send-to-editor-file',{detail:req}));
  if(req.claimed)return true;
  await __xenSleepAbort(sig);
 }
 return false;
}
const __XenSendToWaveEditor=(()=>{
 const navigate=(/** @type {string} */ r)=>__xenNavigateRoom(r,'send-to-wave-editor');
 /** @param {Blob} file @param {{ signal?: AbortSignal | null }} [opts] @returns {Promise<boolean>} */
 async function send(file,opts={}){
  const sig=opts?.signal||null,cancelMsg='Send to Wave Editor was cancelled.';
  if(!(file instanceof Blob)||!file.size)throw Error('No audio to send.');
  if(sig?.aborted)throw Error(cancelMsg);
  if(navigate('L3LAB')==='stayed')throw Error('Not sent: you stayed in this room because a recording is running.');
  /** @type {any} */ let resolve;
  /** @type {any} */ let reject;
  const accepted=new Promise((y,n)=>{resolve=y;reject=n});accepted.catch(()=>{});
  const onAbort=()=>reject?.(Error(cancelMsg));
  sig?.addEventListener?.('abort',onAbort,{once:true});
  const req={file,claimed:false,scrollToEditor:true,confirmUnsaved:true,signal:sig,resolve,reject};
  try{
   const delivered=await __xenDeliverEditorRequest(req,sig,()=>!!sig?.aborted);
   if(sig?.aborted)throw Error(cancelMsg);
   if(delivered){await accepted;return true}
  }finally{sig?.removeEventListener?.('abort',onAbort)}
  navigate('RESONANCE');
  throw Error('The Wave Editor did not become ready. Open Material Forge / Spectral Forge and retry.');
 }
 const api=Object.freeze({send,navigate});
 try{(/** @type {any} */ (globalThis)).__XenSendToWaveEditor=api}catch{}
 return api;
})();
const __XenMultitrackInbox=(()=>{
 const DB='xensonar-multitrack-v1',STORE='projects',INBOX='inbox';
 /** @type {Promise<IDBDatabase> | null} */
 let task=null;
 const uid=()=>globalThis.crypto?.randomUUID?.()??(Date.now().toString(36)+Math.random().toString(36).slice(2,8));
 /** @returns {Promise<IDBDatabase>} */
 function db(){if(task)return task;task=globalThis.__XenIDB.open(DB,1,{
  onUpgrade:(/** @type {IDBDatabase} */ d)=>{if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE)},
  onVersionChange:()=>{task=null},
  unavailableMessage:'IndexedDB unavailable',
  openErrorMessage:'Cannot open multitrack storage'
 }).catch((/** @type {any} */ e)=>{task=null;throw e});return /** @type {Promise<IDBDatabase>} */ (task)}
 /**
  * @template T
  * @param {IDBTransactionMode} mode
  * @param {(store: IDBObjectStore, out: (v: T) => void) => any} fn
  * @returns {Promise<T>}
  */
 async function tx(mode,fn){
  const d=await db();
  return new Promise((ok,bad)=>{
   const t=d.transaction(STORE,mode),s=t.objectStore(STORE);
   /** @type {any} */
   let out;
   Promise.resolve(fn(s,v=>{out=v})).catch(bad);
   t.oncomplete=()=>ok(out);t.onerror=()=>bad(t.error);t.onabort=()=>bad(t.error||Error('Inbox transaction aborted'));
  });
 }
 /** @param {number} count */
 const notify=count=>{try{window.dispatchEvent(new CustomEvent('xensonar:multitrack-inbox',{detail:{count}}))}catch{}};
 /** @param {any} item @param {{ quiet?: boolean }} [opts] @returns {Promise<number>} */
 async function add(item,{quiet=false}={}){if(!item?.materialId)throw Error('Inbox item needs a materialId.');let count=0;
  await tx('readwrite',s=>{const q=s.get(INBOX);q.onsuccess=()=>{const list=Array.isArray(q.result)?q.result:[];list.push({...item,id:item.id||uid(),at:item.at||Date.now()});count=list.length;s.put(list,INBOX)}});if(!quiet)notify(count);return count}
 /** @returns {Promise<any[]>} */
 async function take(){return tx('readwrite',(s,out)=>{const q=s.get(INBOX);q.onsuccess=()=>{const list=Array.isArray(q.result)?q.result:[];out(list);if(list.length)s.put([],INBOX)}})}
 /** @returns {Promise<number>} */
 async function count(){return tx('readonly',(s,out)=>{const q=s.get(INBOX);q.onsuccess=()=>out(Array.isArray(q.result)?q.result.length:0)})}
 /* TEMPO-CONSOLIDATE-01: use the canonical __xenMeterAnalysis engine (3-band onset, pulse test,
    tatum hierarchy — shared with Taktometer & Wave Editor) when loaded in the app, so Multitrack
    import and Wave Editor agree on BPM and non-rhythmic audio (drones, noise) never gets invented BPMs.
    Keeps the lightweight standalone autocorrelation fallback when __xenMeterAnalysis is absent. */
 /** @param {Float32Array} x @param {number} rate @returns {{ bpm: number | null; confidence: number; offsetSec: number }} */
 function detectTempo(x,rate){
  if(!x||!x.length||!(rate>0))return {bpm:null,confidence:0,offsetSec:0};
  const dur=x.length/rate;
  if(dur<2.5)return {bpm:null,confidence:0,offsetSec:0};
  const meter=(globalThis.__xenMeterAnalysis||null)||(typeof __xenLoadDeferred==='function'?(()=>{try{return __xenLoadDeferred('lab')?.meterAnalysis||null}catch{return null}})():null);
  if(meter&&typeof meter.analyze==='function'){
   try{
    const asset={monoSamples:x,sampleRate:rate,originalDuration:dur};
    const win=Math.min(dur,24);
    let r=meter.analyze(asset,0,win);
    if((!r||!r.ok)&&dur>32)r=meter.analyze(asset,Math.max(0,(dur-24)*.5),24);
    if(r&&r.ok&&Number(r.segmentBpm)>0){
     const T=r.segmentPeriodSec||60/r.segmentBpm;
     const offRaw=Number.isFinite(r.startPreciseSec)?r.startPreciseSec:0;
     const offsetSec=offRaw>T?((offRaw%T)+T)%T:Math.max(0,offRaw);
     return {bpm:Math.round(r.segmentBpm*100)/100,confidence:Math.max(0,Math.min(1,Number(r.confidence)||0)),offsetSec:Math.round(offsetSec*10000)/10000};
    }
    return {bpm:null,confidence:0,offsetSec:0};
   }catch{}
  }
  const hop=Math.max(1,Math.round(rate*.01)),n=Math.floor(x.length/hop);if(n<250)return {bpm:null,confidence:0,offsetSec:0};
  const e=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let j=i*hop,z=j+hop;j<z;j++)s+=x[j]*x[j];e[i]=Math.log1p(1000*s/hop)}
  const o=new Float32Array(n);for(let i=1;i<n;i++)o[i]=Math.max(0,e[i]-e[i-1]);
  const w=50;let acc=0;const m=new Float32Array(n);for(let i=0;i<n;i++){acc+=o[i];if(i>=w)acc-=o[i-w];m[i]=acc/Math.min(i+1,w)}for(let i=0;i<n;i++)o[i]=Math.max(0,o[i]-m[i]);
  /* ROOM4-04: a sound that starts at frame 0 is an onset (silence before the file); without this the first beat was never counted. Capped so it cannot outvote real onsets. */
  {let mx=0;for(let i=1;i<n;i++)if(o[i]>mx)mx=o[i];if(mx<.05)return {bpm:null,confidence:0,offsetSec:0};o[0]=e[0]>0?mx*Math.min(1,e[0]/Math.max(1e-9,Math.max(...e.subarray(0,Math.min(n,200)))*0.5)):0}
  let mean=0;for(const v of o)mean+=v;mean/=n;for(let i=0;i<n;i++)o[i]-=mean;
  /** @param {number} l */
  const ac=l=>{let s=0;for(let i=0;i+l<n;i++)s+=o[i]*o[i+l];return s/(n-l)};const a0=ac(0)||1e-12;
  /** @type {{ l: number; score: number; v: number } | null} */
  let best=null;for(let l=30;l<=100;l++){const v=ac(l)/a0,v2=2*l<n/2?ac(2*l)/a0:0,bpm=6000/l,pref=Math.exp(-.5*Math.pow(Math.log2(bpm/120)/.9,2));const score=(v+.5*v2)*(.6+.4*pref);if(!best||score>best.score)best={l,score,v}}
  if(!best||best.v<=0)return {bpm:null,confidence:0,offsetSec:0};
  const y0=ac(best.l-1)/a0,y1=best.v,y2=ac(best.l+1)/a0,den=y0-2*y1+y2,d=Math.abs(den)>1e-9?Math.max(-.5,Math.min(.5,.5*(y0-y2)/den)):0,lag=best.l+d;
  let phase=0,ps=-Infinity;for(let p=0;p<Math.ceil(lag);p++){let s=0;for(let k=p;k<n;k+=lag)s+=o[Math.round(k)]||0;if(s>ps){ps=s;phase=p}}
  return {bpm:Math.round(60/(lag*.01)*100)/100,confidence:Math.max(0,Math.min(1,best.v)),offsetSec:phase*.01}}
 /** @param {Blob & { name?: string }} blob @param {string} [name] @returns {Promise<AudioBuffer>} */
 async function decode(blob,name){if(globalThis.__XenAudioDecode?.decode)return globalThis.__XenAudioDecode.decode(blob,{name:name||blob?.name||'',type:blob?.type||''});const Offline=globalThis.OfflineAudioContext||(/** @type {any} */ (globalThis)).webkitOfflineAudioContext;const ctx=new Offline(1,1,48000);return ctx.decodeAudioData(await blob.arrayBuffer())}
 /** @param {AudioBuffer} buffer @returns {Float32Array} */
 function monoOf(buffer){const n=buffer.length,c=buffer.numberOfChannels,out=new Float32Array(n);for(let ch=0;ch<c;ch++){const d=buffer.getChannelData(ch);for(let i=0;i<n;i++)out[i]+=d[i]/c}return out}
 /* blob: the audio as it should be kept (never re-encoded). bpm: known source tempo (wins over detection). */
 /** @param {{ blob: Blob; name?: string; origin?: string; bpm?: number | null; enqueue?: boolean; startBeat?: number; bars?: number | null; synth?: any; songParts?: any }} opts */
 async function sendBlob({blob,name,origin='external',bpm=null,enqueue=true,startBeat=0,bars=null,synth=null,songParts=null}){
  if(!(blob instanceof Blob)||!blob.size)throw Error('No audio to send.');
  const buffer=await decode(blob,name),dur=buffer.duration;if(!(dur>.02))throw Error('Audio is too short.');
  const det=enqueue?detectTempo(monoOf(buffer),buffer.sampleRate):{bpm:null,confidence:0,offsetSec:0},known=Number(bpm)>0?Number(bpm):null,useDet=!known&&det.bpm&&det.confidence>=.2;
  const sourceBpm=known??(useDet?det.bpm:null),pkgBpm=sourceBpm??108,clean=String(name||'Audio').replace(/\.[a-z0-9]{2,5}$/i,'').slice(0,80)||'Audio';
  const inferredMime=blob.type||(/\.mp3$/i.test(name||'')?'audio/mpeg':/\.flac$/i.test(name||'')?'audio/flac':/\.ogg$/i.test(name||'')?'audio/ogg':/\.m4a$/i.test(name||'')?'audio/mp4':'audio/wav');
  const pkg={schemaVersion:qT,id:'mt-'+uid(),name:clean,role:'loop',audio:{kind:'audio',mimeType:inferredMime,blob,durationSec:dur,channels:buffer.numberOfChannels,sampleRate:buffer.sampleRate},
   timing:{bpm:pkgBpm,bars:Number(bars)>0?Number(bars):Math.max(.25,Math.round(dur*pkgBpm/240*100)/100),beatsPerBar:4,loopStartSec:0,loopEndSec:dur,intendedLoopDurationSec:dur},
   renderInfo:{sourceVersion:'Send to Multitrack',renderMode:'raw-pcm',workspaceOrigin:origin},provenance:{createdAt:new Date().toISOString()}};
  const entry=await __registerDurableMaterial(pkg,{selectOnRegister:false});
  if(enqueue)await add({materialId:entry.id,name:clean,origin,sourceBpm,tempoSource:known?'known':useDet?'detected':'none',tempoConfidence:det.confidence,offsetSec:useDet?det.offsetSec:0,startBeat:Number(startBeat)>0?Number(startBeat):0,...(Number(bars)>0?{fit:'tempo'}:{}),...(synth?{synth}:{}),...(songParts?{songParts}:{})});/* bars known exactly (rhythm patterns): bar-bound fit, so the clip sits on the grid to the sample */
  return {entry,sourceBpm,detected:det}}
 /* PCM channels (e.g. the Wave Editor document): stored as Float32 WAV, bit-exact. */
 /** @param {{ channels: readonly Float32Array[]; sampleRate: number; name?: string; origin?: string; bpm?: number | null; startBeat?: number; bars?: number | null; enqueue?: boolean; synth?: any; songParts?: any }} opts */
 async function send({channels,sampleRate,name,origin='external',bpm=null,startBeat=0,bars=null,enqueue=true,synth=null,songParts=null}){
  if(!Array.isArray(channels)||!channels[0]?.length)throw Error('No audio to send.');
  const blob=await __xenRecorderFloatWav(channels[0],channels[1]||channels[0],sampleRate);return sendBlob({blob,name,origin,bpm,startBeat,bars,enqueue,synth,songParts})}
  /* ROOM4-05: read-only usage of a Material in the arrangement (clips) and in the not yet placed inbox. Cold; used by the library delete guard. */
 /** @param {string} materialId @returns {Promise<{ clips: number; inbox: number }>} */
 async function usage(materialId){return tx('readonly',(s,out)=>{const r={clips:0,inbox:0};let left=2;const done=()=>{if(--left===0)out(r)};
  const a=s.get('current');a.onsuccess=()=>{const p=a.result;if(p&&Array.isArray(p.tracks))for(const t of p.tracks)for(const c of (t?.clips||[]))if(c?.materialId===materialId)r.clips++;done()};
  const b=s.get(INBOX);b.onsuccess=()=>{if(Array.isArray(b.result))r.inbox=b.result.filter((/** @type {any} */ x)=>x?.materialId===materialId).length;done()}})}
 const api=Object.freeze({db,add,take,count,send,sendBlob,detectTempo,usage});
 try{(/** @type {any} */ (globalThis)).__XenMultitrackInbox=api}catch{}
 return api;
})();
/* ROOM4-03c · EDIT-RETURN-01: scoped Multitrack -> existing Forge Wave Editor ->
   exactly one original clip. No existing audio is overwritten, no new track is queued.
   RAM-only session; IDB commit is atomic and refuses a changed source clip.
   The previous project snapshot is handed to the remounted Room IV for Undo. */
const __XenMultitrackRoundTrip=(()=>{
 'use strict';
 /** @type {any} */
 let active=null;
 /** @type {any} */
 let receipt=null;
 let lastError='';
 const uuid=()=>globalThis.crypto?.randomUUID?.()??'rt-'+Date.now()+'-'+Math.random().toString(36).slice(2);
 /** @param {any} c @returns {string} */
 const clipIdentity=c=>JSON.stringify(['materialId','startBeat','inBeat','lenBeats','repeats','fit','sourceBpm','gain','fadeIn','fadeOut','fadeInShape','fadeOutShape','muted','stretch','warp','pitch','reverse','synth'].map(k=>c?.[k]??null));
 const emit=()=>window.dispatchEvent(new CustomEvent('xensonar:multitrack:roundtrip-state',{detail:status()}));
 const status=()=>Object.freeze({active:!!active,phase:/** @type {'idle' | 'opening' | 'editing' | 'saving'} */ (active?.phase??'idle'),clipId:active?.clipId??null,trackId:active?.trackId??null,label:active?.label??'',error:lastError});
 /** @param {string} room */
 const navigate=room=>__xenNavigateRoom(room,'multitrack-roundtrip');
 /** @param {string} [reason] @param {string | null} [token] @returns {boolean} */
 const cancel=(reason='',token=null)=>{if(token&&active?.token!==token)return false;const prev=active;active=null;try{prev?.abortController?.abort()}catch{}try{prev?.abortAccept?.(Error(reason||'Clip edit was cancelled.'))}catch{}if(reason)lastError=reason;emit();return true};
 /** @param {string | null | undefined} token @returns {boolean} */
 const isTokenActive=token=>!!(token&&active&&active.token===token&&!active.abortController?.signal?.aborted);
 /** @param {any} editor @returns {boolean} */
 const bound=editor=>!!(active&&active.phase==='editing'&&editor?.doc?.id===active.editorDocId&&editor.activeWorkspace==='project');
 const pending=()=>!!(active&&active.phase==='opening');
 /** @param {any} editor @returns {string[] | null} */
 const draftScope=editor=>active?.editorDocId===editor?.doc?.id&&editor?.activeWorkspace==='project'&&active?.clipId
  ?['multitrack',active.trackId,active.clipId,active.materialId]
  :null;
 /** @param {any} editor @param {string} token @returns {boolean} */
 function bind(editor,token){if(!active||active.token!==token||active.phase!=='opening'||active.abortController?.signal?.aborted||!editor?.doc?.id)return false;
  active.editorDocId=editor.doc.id;active.phase='editing';active.abortAccept=null;lastError='';emit();editor.refreshRoundTripButton?.();return true}
 /** @param {Blob} file @param {any} meta @returns {Promise<boolean>} */
 async function open(file,meta){
  if(active)throw Error('A Multitrack-to-Wave-Editor edit is already open. Apply or close it first.');
  if(!file||!meta?.clipId||!meta?.trackId||!meta?.materialId)throw Error('Missing clip edit context.');
  const token=uuid(),abortController=typeof AbortController==='function'?new AbortController():null;
  /** @type {any} */ let resolve;
  /** @type {any} */ let reject;
  const accepted=new Promise((y,n)=>{resolve=y;reject=n});accepted.catch(()=>{});
  active={...meta,token,phase:'opening',editorDocId:null,abortController,abortAccept:reject};lastError='';emit();navigate('L3LAB');
  try{
   const sig=abortController?.signal||null,req={file,claimed:false,roundTripToken:token,materialRecipeJson:meta.materialRecipeJson||null,signal:sig,resolve,reject};
   const delivered=await __xenDeliverEditorRequest(req,sig,()=>!active||active.token!==token);
   if(!active||active.token!==token)throw Error('Clip edit was cancelled.');
   if(delivered){await accepted;if(active?.token!==token||active.phase!=='editing')throw Error('Wave Editor did not bind to the selected clip.');return true}
   throw Error('The Wave Editor did not become ready. Open Material Forge / Spectral Forge and retry.');
  }catch(error){const stillMine=cancel(String((/** @type {any} */ (error))?.message||error),token);if(stillMine||!active)navigate('MULTITRACK');throw error}
 }
 /** @param {any} editor */
 async function apply(editor){
  if(!bound(editor))throw Error('The current Wave Editor document is not linked to the Multitrack clip.');
  const current=active;
  if(!editor.doc?.frames)throw Error('Wave Editor document is empty.');
  const hasNonPortable=!!editor.hasNonPortableFxNodes?.();
  if(hasNonPortable&&editor.nodes.length){
   await editor.applyChain();
   if(editor.nodes.length)throw Error('Effect rendering did not complete. No clip was replaced.');
  }
  if(!active||active.token!==current.token||!editor.doc?.frames)throw Error('Clip edit was cancelled.');
  const out=editor.renderNonDestructiveOutput
   ?await editor.renderNonDestructiveOutput({fullRange:true})
   :{
     channels:editor.doc.channels,
     sampleRate:editor.doc.sampleRate,
     frames:editor.doc.frames,
     hasSpectral:false,
     hasFx:false,
     layerCount:0,
     activeLayerCount:0,
     fxCount:0,
     recipeJson:null,
     sourceBlob:null,
    };
  if(!active||active.token!==current.token||!editor.doc?.frames)throw Error('Clip edit was cancelled.');
  const doc=editor.doc,expectedDoc=doc;
  current.phase='saving';emit();
  try{
   const core=globalThis.__XenWaveCoreW01;if(!core?.encodeWav)throw Error('Wave WAV encoder unavailable.');
   const outDoc={channels:out.channels,sampleRate:out.sampleRate,frames:out.frames};
   const bytes=core.encodeWav(outDoc,{format:'float32'}),blob=new Blob([bytes],{type:'audio/wav'});
   const result=await __XenMultitrackInbox.sendBlob({blob,name:current.name+' · edited',origin:'multitrack-wave-return',bpm:current.bpm,enqueue:false});
   if(active!==current||editor.doc!==expectedDoc)throw Error('Wave document changed while saving; the clip was not replaced.');
   const db=await __XenMultitrackInbox.db();
   /** @type {any} */
   let before=null;
   /** @type {any} */
   let after=null;
   await new Promise((/** @type {(v?: void) => void} */ resolve,reject)=>{
    const tx=db.transaction('projects','readwrite'),store=tx.objectStore('projects');
    const req=store.get('current');
    req.onsuccess=()=>{try{
     const project=req.result;
     if(project?.format!=='xensonar.multitrack'||project?.id!=='current')throw Error('Arrangement record is unavailable.');
     if(project.bpm!==current.bpm)throw Error('Arrangement tempo changed during editing. Return without applying and try again.');
     const track=project.tracks?.find((/** @type {any} */ t)=>t.id===current.trackId),clip=track?.clips?.find((/** @type {any} */ c)=>c.id===current.clipId);
     if(!clip||clipIdentity(clip)!==current.identity)throw Error('Target clip changed or was removed while editing. Nothing was overwritten.');
     before=project;
     const beats=out.frames/out.sampleRate*project.bpm/60;
     const replacement={...clip,materialId:result.entry.id,inBeat:0,fit:'bpm',sourceBpm:project.bpm,lenBeats:Math.max(1/64,beats)};
     /* MT-SONGPARTS-02: the parts as the Wave Editor strip shows them now (edits included), in seconds of the edited audio = of the new material */
     {const sp=globalThis.__xenSongPartsExport?.(editor.source?.sourceAsset,out.frames/out.sampleRate);if(sp)replacement.songParts=sp;else delete replacement.songParts}
     delete replacement.repeats;delete replacement.stretch;delete replacement.warp;delete replacement.pitch;delete replacement.reverse;delete replacement.synth;// ROOM4-07: the edited audio has the clip's warp baked in
     after={...project,updatedAt:Date.now(),tracks:project.tracks.map((/** @type {any} */ t)=>t.id!==current.trackId?t:{...t,clips:t.clips.map((/** @type {any} */ c)=>c.id!==current.clipId?c:replacement)})};
     store.put(after,'current');
    }catch(error){try{tx.abort()}catch{};reject(error)}};
    req.onerror=()=>reject(req.error||Error('Could not read arrangement.'));
    tx.oncomplete=()=>resolve();tx.onabort=()=>reject(req.error||tx.error||Error('Clip replacement was rejected.'));
    tx.onerror=()=>{};
   });
   if((out.hasSpectral||out.hasFx)&&out.recipeJson&&globalThis.__XenMaterialStore?.saveMaterialLink){
    await globalThis.__XenMaterialStore.saveMaterialLink({
     materialId:result.entry.id,
     name:current.name,
     layerCount:out.layerCount,
     activeLayerCount:out.activeLayerCount,
     fxCount:out.fxCount,
     sampleRate:doc.sampleRate,
     frames:doc.frames,
     C:doc.channels.length,
     recipeJson:out.recipeJson,
     sourceBlob:out.sourceBlob,
    });
    try{await editor.paint?.clearAutoSavedDraft?.()}catch{}
   }
   try{editor.cleanRevision=doc.revision}catch{}
   receipt={before,clipId:current.clipId,trackId:current.trackId,startBeat:current.startBeat,newMaterialId:result.entry.id};
   active=null;lastError='';emit();navigate('MULTITRACK');
   return {materialId:result.entry.id,clipId:current.clipId,linkedLayers:out.layerCount,linkedFx:out.fxCount};
  }catch(error){if(active===current){current.phase='editing';emit()}throw error}
 }
 /* MT-SONGPARTS-02: the clip's song parts for the Wave Editor strip while a clip is open there (seconds of the rendered clip, project tempo and bar) */
 function incomingSongParts(){return active&&(active.phase==='opening'||active.phase==='editing')&&active.songParts?{...active.songParts,bpm:active.bpm,startBeat:active.startBeat,beatsPerBar:active.beatsPerBar}:null}
 function takeReceipt(){const r=receipt;receipt=null;return r}
 function takeError(){const e=lastError;lastError='';return e}
 const api=Object.freeze({status,pending,bound,isTokenActive,draftScope,bind,open,apply,cancel,takeReceipt,takeError,clipIdentity,incomingSongParts});
 try{(/** @type {any} */ (globalThis)).__XenMultitrackRoundTrip=api}catch{}
 return api;
})();
const __xenViewportRail=Object.freeze({
 // view = {start, visible, total, minVisible} in any unit (tracks, lines, beats …); axis 'y' (default) or 'x'
 /**
  * @param {{ width: number; height: number; left: number; top: number }} rect
  * @param {'move' | 'resize-start' | 'resize-end'} mode
  * @param {number} client
  * @param {{ start: number; visible: number; total: number; minVisible?: number }} view
  * @param {'x' | 'y'} [axis]
  */
 begin(rect,mode,client,view,axis='y'){const x=axis==='x';return {mode,y0:client,start:view.start,visible:view.visible,total:view.total,minVisible:Math.max(1e-6,view.minVisible??1),h:Math.max(1,x?rect.width:rect.height)}},
 /**
  * @param {{ width: number; height: number; left: number; top: number }} rect
  * @param {number} client
  * @param {{ start: number; visible: number; total: number; minVisible?: number }} view
  * @param {'x' | 'y'} [axis]
  */
 jump(rect,client,view,axis='y'){const x=axis==='x',h=Math.max(1,x?rect.width:rect.height),s=(client-(x?rect.left:rect.top))/h*view.total-view.visible/2;return {start:Math.max(0,Math.min(Math.max(0,view.total-view.visible),s)),visible:view.visible}},
 /**
  * @param {{ mode: 'move' | 'resize-start' | 'resize-end'; y0: number; start: number; visible: number; total: number; minVisible: number; h: number }} st
  * @param {number} client
  */
 move(st,client){const d=(client-st.y0)/st.h*st.total,maxStart=Math.max(0,st.total-st.visible);
  if(st.mode==='move')return {start:Math.max(0,Math.min(maxStart,st.start+d)),visible:st.visible};
  // Pulling an edge past its end takes the other edge along, so a fully pulled window always shows everything.
  if(st.mode==='resize-start'){let end=st.start+st.visible,s=st.start+d;if(s<0){end=Math.min(st.total,end-s);s=0}s=Math.min(end-st.minVisible,s);return {start:s,visible:end-s}}
  let s=st.start,end=st.start+st.visible+d;if(end>st.total){s=Math.max(0,s-(end-st.total));end=st.total}end=Math.max(s+st.minVisible,end);return {start:s,visible:end-s}}
});
/* LINE-IN-01 · ROOM4-14 capture core, shared by the Multitrack (Rec onto a track) and the Forge Line-In rack (record what the speakers
   play: a browser tab / system sound, or an input such as Line-In, Stereo Mix or a loopback). Lossless 32-bit float PCM taken in an
   AudioWorklet on the given AudioContext (ScriptProcessor fallback), stereo, no voice processing (no echo cancellation, no noise
   suppression, no automatic gain). Cold: nothing exists until attach(). */
const __XenAudioCapture=(()=>{
 'use strict';
 const WORKLET=/* @xen-minify-worklet */ `class C extends AudioWorkletProcessor{constructor(){super();this.cap=4096;this.L=new Float32Array(this.cap);this.R=new Float32Array(this.cap);this.n=0;this.s=-1;this.run=true;
  this.port.onmessage=e=>{if(e.data==='stop'){this.flush();this.run=false;this.port.postMessage({kind:'done'})}}}
  flush(){if(!this.n)return;const a=this.L.subarray(0,this.n),b=this.R.subarray(0,this.n);this.port.postMessage({kind:'chunk',frame:this.s,l:a,r:b},[a.buffer,b.buffer]);this.L=new Float32Array(this.cap);this.R=new Float32Array(this.cap);this.n=0;this.s=-1}
  process(inputs){if(!this.run)return false;const i=inputs[0],l=i&&i[0],r=i&&i[1]?i[1]:l,len=l?l.length:128;if(this.n+len>this.cap)this.flush();if(this.s<0)this.s=currentFrame;
   if(l){this.L.set(l,this.n);this.R.set(r,this.n)}else{this.L.fill(0,this.n,this.n+len);this.R.fill(0,this.n,this.n+len)}this.n+=len;if(this.n>=this.cap)this.flush();return true}}
 registerProcessor('xen-mt-capture',C);`;
 /** @type {WeakSet<AudioContext>} */
 const capReg=new WeakSet();
 /** @param {string} [deviceId] @returns {MediaStreamConstraints} */
 const constraints=deviceId=>({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:2,...(deviceId?{deviceId:{exact:deviceId}}:{})},video:false});
 /** @param {AudioContext} ctx @param {MediaStream} stream */
 async function attach(ctx,stream){
  const WORKLET_CODE=WORKLET;
  try{
   const src=ctx.createMediaStreamSource(stream),sink=ctx.createGain();
   sink.gain.value=0;sink.connect(ctx.destination);
   /** @type {Array<{ frame: number; l: Float32Array; r: Float32Array }>} */
   const chunks=[];
   /** @type {any} */
   let node;
   /** @type {((v?: void) => void) | null} */
   let done=null;
   /** @type {any} */
   const h={ctx,stream,src,sink,chunks,mode:'worklet',doneP:null};
   try{if(!ctx.audioWorklet)throw 0;if(!capReg.has(ctx)){/* a blob: URL is refused when the page is opened from a file (null origin); a data: URL works there */
    await __xenAddWorkletModule(ctx,WORKLET_CODE);capReg.add(ctx)}
    node=new AudioWorkletNode(ctx,'xen-mt-capture',{numberOfInputs:1,numberOfOutputs:1,channelCount:2,channelCountMode:'explicit',outputChannelCount:[2]});
    h.doneP=new Promise(ok=>{done=ok});node.port.onmessage=(/** @type {MessageEvent} */ ev)=>{if(ev.data.kind==='chunk')chunks.push(ev.data);else if(ev.data.kind==='done')done?.()}}
   catch{h.mode='script';node=ctx.createScriptProcessor(4096,2,2);h.doneP=Promise.resolve();node.onaudioprocess=(/** @type {AudioProcessingEvent} */ ev)=>{const l=ev.inputBuffer.getChannelData(0),r=ev.inputBuffer.numberOfChannels>1?ev.inputBuffer.getChannelData(1):l;chunks.push({frame:Math.round(ev.playbackTime*ctx.sampleRate)-l.length+Math.round((ctx.baseLatency||0)*ctx.sampleRate),l:new Float32Array(l),r:new Float32Array(r)})}}
   src.connect(node);node.connect(sink);h.node=node;
   /* AUDIT-1117: closing or reloading the tab during a recording asks first; removed in finish() */
   h.guard=(/** @type {BeforeUnloadEvent} */ e)=>{e.preventDefault();e.returnValue=''};addEventListener('beforeunload',h.guard);
   /* MTW-04: a level tap on the input (left and right apart), only for the meter beside the Rec button */
   try{const sp=ctx.createChannelSplitter(2),a=ctx.createAnalyser(),b=ctx.createAnalyser();a.fftSize=b.fftSize=1024;src.connect(sp);sp.connect(a,0);sp.connect(b,1);h.tap={sp,a,b,buf:new Float32Array(1024)}}catch{}
   return h}
  catch(e){throw e}}
  /** @param {any} h @returns {Promise<{ channels: [Float32Array, Float32Array]; first: number; sampleRate: number }>} */
  async function finish(h){try{removeEventListener('beforeunload',h.guard)}catch{}try{if(h.mode==='worklet'){h.node.port.postMessage('stop');await Promise.race([h.doneP,new Promise(ok=>setTimeout(ok,700))])}}catch{}
  try{h.stream.getTracks().forEach((/** @type {MediaStreamTrack} */ t)=>t.stop())}catch{}for(const n of [h.src,h.node,h.sink,h.tap?.sp,h.tap?.a,h.tap?.b]){try{n?.disconnect()}catch{}}
  const cs=h.chunks.slice().sort((/** @type {any} */ a,/** @type {any} */ b)=>a.frame-b.frame);if(!cs.length)return {channels:[new Float32Array(0),new Float32Array(0)],first:0,sampleRate:h.ctx.sampleRate};
  const first=cs[0].frame,last=cs[cs.length-1],total=last.frame+last.l.length-first,L=new Float32Array(total),R=new Float32Array(total);
  for(const c of cs){const o=c.frame-first;if(o<0||o+c.l.length>total)continue;L.set(c.l,o);R.set(c.r,o)}
  return {channels:[L,R],first,sampleRate:h.ctx.sampleRate}}
 const api=Object.freeze({attach,finish,constraints});
 try{(/** @type {any} */ (globalThis)).__XenAudioCapture=api}catch{}
 return api;
})();

