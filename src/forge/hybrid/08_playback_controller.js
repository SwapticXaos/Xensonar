

// One owner for playback epochs, cancellation and the subscriptions that observe them.
function __createF352PlaybackRuntime({pipeline,identity,watchIdentity=identity,capture,pe,Vt,xt,__F352Worker,__F341Workbench,__F352Session,__f3564ActivateLiveGain,subscribeTuning,preparePhrase,phraseRequested=/** @type {(...args: any[]) => any} */ (()=>false),subscribePassage=/** @type {(listener: () => void) => () => void} */ (()=>()=>{})}){
 let playEpoch=0,disposed=false,subscriptions=null,releaseProgress=null,releasePlayback=null,activePhrase=false;
 function checkLive(){if(disposed)throw new DOMException("Playback runtime disposed.",'AbortError');}
 function invalidate(){
  playEpoch++;activePhrase=false;
  const interrupt=releasePlayback;releasePlayback=null;interrupt?.();
  const release=releaseProgress;releaseProgress=null;release?.();
  pipeline.invalidate();__F352Worker.cancel();xt.stop();
 }
 async function render(state=pe.getState(),draft){
  checkLive();attach();
  const token=playEpoch;
  const phrase=phraseRequested(draft);
  const ensureCurrent=()=>{
   if(disposed||token!==playEpoch)throw new DOMException("Playback superseded.",'AbortError');
  };
  const prepared=phrase?await preparePhrase(draft,ensureCurrent):null;
  ensureCurrent();
  const job=capture(state,draft,prepared),artifact=await pipeline.render(job);
  if(disposed||token!==playEpoch||identity(undefined,draft)!==job.key||(!draft&&!phrase&&!Vt.getSnapshot().selected))
   throw new DOMException("The sound recipe changed during rendering.",'AbortError');
  return artifact;
 }
 function stop(){if(disposed)return;invalidate();Vt.stop();}
 async function play(state=pe.getState(),options={}){
  checkLive();attach();stop();
  const draft=options.draft,phrase=phraseRequested(draft);
  const token=++playEpoch,ticket=Vt.beginRender("carrier",phrase);
  activePhrase=phrase;
  releasePlayback=options.onInterrupted??null;
  Vt.setPlaybackStopHandler(()=>{if(token===playEpoch)invalidate();});
  let listening=true;
  const unsubscribe=pipeline.subscribe(()=>{if(token===playEpoch){const s=pipeline.getSnapshot();if(s.phase==='rendering'){Vt.reportRenderProgress(ticket,s.progress);options.onProgress?.(s.progress);}}});
  const release=()=>{if(!listening)return;listening=false;unsubscribe();if(releaseProgress===release)releaseProgress=null;};
  releaseProgress=release;
  try{
   const artifact=await render(state,draft);
   const current=()=>options.isCurrent?.()!==false&&!disposed&&token===playEpoch&&(draft||phrase||Vt.getSnapshot().selected)&&identity(undefined,draft)===artifact.key;
   if(!current())return false;
   if(!draft)Vt.markFigurePrepared(ticket,state.renderVersion,artifact.key,false);
   const played=await xt.playBufferInternal(artifact.buffer,artifact.durationSec,options.fromPosition??0,
    p=>{if(current())options.onPosition?.(p);},()=>{if(current()){activePhrase=false;releasePlayback=null;Vt.finish(ticket);options.onEnd?.();}},
    {isCurrent:current,playbackRate:1,loopPreview:!!state.materialExport.loopPreview,lifecycleMode:'forge-f352-hybrid',beatGuide:{...state.materialExport,loopDurationSec:artifact.durationSec}});
   if(played&&current()){__f3564ActivateLiveGain(artifact.buffer);Vt.markPlaying(ticket);}
   return played&&current();
  }catch(e){if(token===playEpoch){releasePlayback=null;Vt.failPlayback(ticket,e);}throw e;}finally{release();}
 }
 function current(){const artifact=pipeline.getSnapshot().result;return !disposed&&(Vt.getSnapshot().selected||phraseRequested())&&artifact?.key===identity()?artifact:null;}
 function detach(){if(!subscriptions)return;const owned=subscriptions;subscriptions=null;for(const release of owned)release();stop();}
 function attach(){
  checkLive();if(subscriptions)return detach;
  let selected=Vt.getSnapshot().selected,stamp=selected?watchIdentity():null;
  const update=()=>{
   const selection=Vt.getSnapshot().selected;
   if(!selection&&!selected)return;
   const next=selection?watchIdentity():null;
   if(next===stamp&&selection===selected)return;stamp=next;selected=selection;
   // Extraction owns its generation; publishing its source must not cancel its loader.
   invalidate();if(['rendering','playing'].includes(Vt.getSnapshot().phase))Vt.stop();
  };
  subscriptions=[];
  try{for(const subscribe of [f=>pe.subscribe(f),f=>Vt.subscribe(f),f=>__F341Workbench.subscribe(f),f=>__F352Session.subscribe(f),subscribeTuning])subscriptions.push(subscribe(update));
   subscriptions.push(subscribePassage(()=>{
    if(activePhrase||phraseRequested()){
     invalidate();
     if(['rendering','playing'].includes(Vt.getSnapshot().phase))Vt.stop();
    }
   }));}
  catch(e){detach();throw e;}
  return detach;
 }
 function dispose(){if(disposed)return;if(subscriptions)detach();else stop();disposed=true;pipeline.dispose();}
 return Object.freeze({identity,capture,render,play,stop,attach,detach,dispose,current,getSnapshot:pipeline.getSnapshot,subscribe:pipeline.subscribe,
  diagnostics:()=>({...pipeline.diagnostics(),worker:__F352Worker.status(),attached:subscriptions!==null})});
}
