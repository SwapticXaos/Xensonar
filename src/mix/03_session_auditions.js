/* Sessions library audition adapters. RFL calls its native manager Preview
 * and temporarily owns that existing engine. Drums/Bass use their authentic
 * render owners and send finished PCM to a separate, disposable preview bus. */
/* ROOM4-08: owner seam for 'drum pattern / bass pattern -> PCM' (set by the rhythm audition hook, read by Room IV). */
const __XenRhythmSources={current:/** @type {import('../ts/live/metaMenu').RhythmSources | null} */ (null)};
const __XenSessionPCM=(()=>{
 let /** @type {AudioContext | null} */ context=null;
 const check=(/** @type {Pick<import('../ts/live/metaMenu').AuditionTask, 'isCurrent'>} */ task)=>{if(!task.isCurrent())throw new DOMException('Preview cancelled','AbortError')};
 function getContext(){
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)throw Error('AudioContext unavailable.');
  if(!context||context.state==='closed')context=new AC();
  return context;
 }
 /** @returns {Promise<import('../ts/live/metaMenu').StopAudition>} */
 async function play(/** @type {AudioBuffer} */ buffer,/** @type {() => void} */ finished,/** @type {import('../ts/live/metaMenu').AuditionTask} */ task,/** @type {{ drumRack?: any; offset?: number; duration?: number }} */ options={}){
  check(task);const /** @type {AudioContext} */ ctx=getContext();
  if(ctx.state==='suspended')await ctx.resume();check(task);
  const source=ctx.createBufferSource(),gain=ctx.createGain();
  let /** @type {any} */ rack=null,released=false;
  const stop=()=>{if(released)return;released=true;source.onended=null;try{source.stop()}catch{}try{source.disconnect()}catch{}try{gain.disconnect()}catch{}rack?.dispose();task.signal.removeEventListener('abort',stop)};
  try{
   source.buffer=buffer;gain.gain.value=.72;
   source.connect(gain);
   const outDest=globalThis.__XenAudioSafety?.getSafeDestination?.(ctx)||ctx.destination;
   if(options.drumRack){rack=__f48GetDrumRack(ctx,outDest);rack.update(options.drumRack);gain.connect(rack.input)}else gain.connect(outDest);
   source.onended=()=>{stop();finished()};task.signal.addEventListener('abort',stop,{once:true});
   check(task);
   const offset=Math.max(0,options.offset||0),duration=options.duration??(buffer.duration-offset);
   if(!(duration>0))throw Error('The source loop is empty.');
   source.start(ctx.currentTime,offset,duration);task.playing();return stop;
  }catch(error){stop();throw error}
 }
 return Object.freeze({getContext,check,play});
})();
/* Thin adapter around the native manager's exact Preview callback/engine. */
function __useSessionRFLAudition(value){
 const current=P.useRef(value);current.current=value;
 P.useEffect(()=>__XenMetaAudition.register('rootFollow',{
  managesPhase:true,
  available:(/** @type {Xen.SessionItem} */ entry)=>current.current.entries.some(source=>source.id===entry.id),
  start(/** @type {Xen.SessionItem} */ entry,/** @type {() => void} */ finished,/** @type {import('../ts/live/metaMenu').AuditionTask} */ task){
   const owner={},native=current.current;
   let disposed=false,settled=false,/** @type {(stop: import('../ts/live/metaMenu').StopAudition) => void} */ resolve,/** @type {(error: any) => void} */ reject,/** @type {any} */ phaseTimer=null,/** @type {AudioContext | null} */ context=null,/** @type {any} */ prepareTimeout=null;
   const /** @type {Promise<import('../ts/live/metaMenu').StopAudition>} */ prepared=new Promise((yes,no)=>{resolve=yes;reject=no});
   const clear=()=>{clearTimeout(phaseTimer);phaseTimer=null;clearTimeout(prepareTimeout);prepareTimeout=null;rflLoopListeners.delete(observe);task.signal.removeEventListener('abort',stop)};
   const stop=()=>{if(disposed)return;disposed=true;clear();native.stop(owner);if(!settled){settled=true;resolve(()=>{})}};
   const observe=event=>{
    if(disposed||event.loopId!==entry.id)return;
    if(event.stage==='started'){
     const launch=event.startSec;
     const ready=()=>{if(disposed||!task.isCurrent())return;if(context?.state==='closed'){fail(Error('Root Follow audio context closed.'));return}if(context?.state==='suspended'||(Number.isFinite(context?.currentTime)&&/** @type {AudioContext} */ (context).currentTime<launch)){phaseTimer=setTimeout(ready,35);return}clearTimeout(prepareTimeout);prepareTimeout=null;task.playing()};
     phaseTimer=setTimeout(ready,Math.max(0,(launch-event.audioNowSec)*1000));
     if(!settled){settled=true;resolve(stop)}
    }else if(event.stage==='failed'){
     fail(Error(event.message||'Root Follow preview failed.'));
    }
   };
   const fail=(/** @type {any} */ error)=>{if(disposed)return;disposed=true;clear();native.stop(owner);if(!settled){settled=true;reject(error)}else task.failed(error)};
   prepareTimeout=setTimeout(()=>fail(Error('Root Follow preview did not become ready.')),20000);
   rflLoopListeners.add(observe);task.signal.addEventListener('abort',stop,{once:true});
   Promise.resolve(native.toggle(entry.id,{owner,signal:task.signal,onReady:(/** @type {AudioContext} */ value)=>{context=value},onStop:()=>{if(disposed)return;disposed=true;clear();if(!settled){settled=true;resolve(()=>{})}finished()}})).then(started=>{
    if(!started&&!disposed){clear();disposed=true;if(!settled){settled=true;reject(Error('Root Follow preview could not start.'))}}
   }).catch(error=>{clear();disposed=true;if(!settled){settled=true;reject(error)}});
   return prepared;
  }
 }),[]);
}
function __useSessionRhythmAuditions(value){
 const current=P.useRef(value);current.current=value;
 P.useEffect(()=>{
  const detachFill=__XenOneShotAudio.attachDrumOwner(()=>current.current);
  /* ROOM4-08: the render halves of both auditions are shared with other rooms (__XenRhythmSources), so a drum
     pattern or bass pattern becomes PCM through its authentic owner without being recorded first. */
  /** @type {(entry: { id: string }, task: Pick<import('../ts/live/metaMenu').AuditionTask, 'signal' | 'isCurrent'>, opts?: { bpm?: number }) => Promise<import('../ts/live/metaMenu').RenderedRhythm>} */
  const renderDrum=async(entry,task,opts)=>{
    const input=current.current,params=JSON.parse(JSON.stringify(input.params));
    const selected=input.drumEntries.find(source=>source.id===entry.id);
    if(!selected)throw Error('Drum pattern is missing.');
    const saved=selected.kind==='exported'?input.exportedDrums.find(source=>source.id===selected.value):null;
    if(selected.kind==='exported'&&!saved)throw Error('Saved drum pattern is missing.');
    const grid=saved?im({...JSON.parse(JSON.stringify(saved)),useCustom:true}):null;
    // Presets use precisely their library owner's two-bar marked grid.
    const bars=grid?.bars??__mlGridFromSelection({pattern:selected.value}).bars;
    const bpm=Number(/** @type {any} */ (opts)?.bpm>0?/** @type {any} */ (opts).bpm:(saved?.bpm??params.quantizeBpm));/* ROOM4-15: Room IV re-renders the pattern at another tempo (the synthetic plan) */
    if(!(bpm>0))throw Error('Drum tempo is unavailable.');
    const request={composer:/** A composer with only what the renderer reads. @type {any} */ ({bars,beatsPerBar:4,stepsPerBar:16,notes:[],tracks:[],activeTrackIds:[]}),
     bars,bpm,trackIds:[],drumCycleBars:bars,customDrumPattern:grid,
     drumPattern:grid?undefined:selected.value,drumKit:saved?.drumKit??params.drumKit,
     drumLevel:params.drumVolume??.9,drumStyle:saved?.drumStyle??Q9(params),
     drumLaneKitOverrides:saved?.laneKitOverrides??saved?.drumLaneKits??params.drumLaneKits??{},
     drumLaneSettings:saved?.laneSettings??params.drumLaneSettings??{},signal:task.signal};
    // Missing raw references fail visibly; the ordinary export renderer can
    // otherwise silently omit them, which would misrepresent a library record.
    for(const lane of __f52SampleLanes){const id=grid?.sampleSlots?.[lane]?.id;if(id&&!(await gw(id)))throw Error('Missing drum sample: '+id);__XenSessionPCM.check(task)}
    const buffer=await z$(request,{drumOnly:true,tailSec:.18});__XenSessionPCM.check(task);
    return {buffer,bpm,bars,beatsPerBar:4,name:String(selected.name||saved?.name||selected.value||'Drums'),params};
  };
  const /** @type {import('../ts/live/metaMenu').AuditionProvider} */ drum={managesPhase:true,
   available:entry=>current.current.drumEntries.some(source=>source.id===entry.id),
   async start(entry,finished,task){
    const r=await renderDrum(entry,task);
    return __XenSessionPCM.play(r.buffer,finished,task,{drumRack:__f48CleanRack(r.params)});
   }};
  /** @type {(entry: { id: string; name?: string; previewClip?: any }, task: Pick<import('../ts/live/metaMenu').AuditionTask, 'signal' | 'isCurrent'>, opts?: { bpm?: number }) => Promise<import('../ts/live/metaMenu').RenderedRhythm>} */
  const renderBass=async(entry,task,opts)=>{
    const input=current.current,params=JSON.parse(JSON.stringify(input.params));
    let clip;
    if(entry.previewClip){clip=Pr(JSON.parse(JSON.stringify(entry.previewClip)))}
    else if(entry.id.startsWith('clip:')){const source=eH(entry.id.slice(5));if(!source)throw Error('Bass clip is missing.');clip=Pr(JSON.parse(JSON.stringify(source)))}
    else {const pattern=entry.id.slice(7);if(!input.bassPatterns.some(source=>source.value===pattern))throw Error('Bass preset is missing.');clip=Gle({pattern,rootHz:params.bassRootHz,swing:params.grooveSwing,bassGrit:params.bassGrit,seed:input.bassContext?.seed,barIndex:input.bassContext?.barIndex,descriptors:input.bassContext?.descriptors,pitchMode:params.psyBassPitchMode,tuningId:params.gridTuning})}
    // A library audition owns a local sound snapshot, never the live workbench.
    Object.assign(params,__xenBassTimbrePatch(clip.timbre)??{});
    const bpm=Number(/** @type {any} */ (opts)?.bpm>0?/** @type {any} */ (opts).bpm:(clip.generatorMeta?.bpm??params.quantizeBpm));
    if(!(bpm>0))throw Error('Bass tempo is unavailable.');
    const stepSec=60/Math.max(40,bpm)/4,steps=clip.bars*16,/** @type {{ time: number; hz: number; level: number; duration: number; accent: any; options: any }[]} */ notes=[];
    const free=clip.generatorMeta?.rootBinding==='free';
    const requestedRoot=free?(clip.generatorMeta.rootHz??params.bassRootHz):params.bassRootHz;
    // Snap ONLY the root at click time. A free clip's explicit pitch must remain free.
    // The audition then plays every original pattern interval and fretless cent offset.
    const root=free?requestedRoot:clip.tuning&&__XenBassGrid.resolveTuningRoot?__XenBassGrid.resolveTuningRoot(clip.tuning,'fixed',requestedRoot,requestedRoot,params):__XenBassGrid.resolveBassRoot('fixed',requestedRoot,requestedRoot);
    if(!(root>0)||!Number.isFinite(root))throw Error('The saved Bass tuning is unavailable or all root degrees are muted.');
    for(let step=0;step<steps;step++)lce({clip,normalized:true,step,time:step*stepSec,rootHz:root,bassLevel:params.bassVolume??.8,quantizeBpm:bpm,
     playBassNote:(/** @type {number} */ time,/** @type {number} */ hz,/** @type {number} */ level,/** @type {number} */ duration,/** @type {any} */ accent,/** @type {any} */ options)=>{if(Number.isFinite(hz)&&hz>0)notes.push({time,hz,level,duration,accent,options})}});
    const duration=Math.max(steps*stepSec,...notes.map(note=>note.time+Math.min(8,note.duration*(params.bassDecay??1))))+.12;
    const rate=44100,offline=new OfflineAudioContext(2,Math.ceil(duration*rate),rate),pan=offline.createStereoPanner();
    pan.pan.value=__XenPan.snapshot().bass||0;pan.connect(offline.destination);
    const owner=OPe({audioCtx:offline,nexusParamsRef:{current:params},bassDestination:pan,applyLiveAttack:false});
    for(const note of notes)owner.playBassNote(note.time,note.hz,note.level,note.duration,note.accent,note.options);
    const buffer=await offline.startRendering();__XenSessionPCM.check(task);
    return {buffer,bpm,bars:clip.bars,beatsPerBar:4,name:String(clip.name||entry.name||entry.id.replace(/^(clip|preset):/,'')||'Bass')};
  };
  const /** @type {import('../ts/live/metaMenu').AuditionProvider} */ bass={managesPhase:true,
   available:entry=>!!entry?.previewClip||(entry.id.startsWith('clip:')?!!eH(entry.id.slice(5)):entry.id.startsWith('preset:')&&current.current.bassPatterns.some(source=>source.value===entry.id.slice(7))),
   async start(entry,finished,task){
    const r=await renderBass(entry,task);
    const stepSec=60/Math.max(40,r.bpm||120)/4;
    const ph={perfStartMs:performance.now(),loopSec:(r.bars||1)*16*stepSec,bars:r.bars||1,bpm:r.bpm||120,source:'preview'};
    if(typeof __xenSetBassPlayhead==='function')__xenSetBassPlayhead(ph);
    const clearPh=()=>{if(typeof __xenClearBassPlayhead==='function')__xenClearBassPlayhead(ph)};
    const stopPlay=/** @type {any} */ (__XenSessionPCM.play(r.buffer,()=>{clearPh();finished()},task));
    return()=>{clearPh();if(typeof stopPlay==='function')stopPlay()};
   }};
  /* Stays registered after this component sleeps: it only reads the last parameter snapshot and the libraries. */
  const freeTask=()=>{const c=new AbortController();return {signal:c.signal,isCurrent:()=>true}};
  __XenRhythmSources.current={
   list:()=>{const input=current.current;return {
    drums:(input.drumEntries||[]).map(x=>({id:x.id,name:String(x.name||x.value||x.id)})),
    bass:[...(input.bassClips||[]).map(x=>({id:'clip:'+x.id,name:String(x.name||x.id)})),...(input.bassPatterns||[]).map(x=>({id:'preset:'+x.value,name:String(x.label||x.name||x.value)}))]}},
   renderDrum:(id,o)=>renderDrum({id},freeTask(),o),
   renderBass:(id,o)=>renderBass(o?.previewClip?{id,name:o.name,previewClip:o.previewClip}:{id},freeTask(),o)};
  const offDrum=__XenMetaAudition.register('drum',drum),offBass=__XenMetaAudition.register('bass',bass);
  return()=>{offDrum();offBass();detachFill()};
 },[]);
}
