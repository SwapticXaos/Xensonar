/**
 * Material Forge — Hydrated Workspace, Base Hearing View & Donor Selector
 *
 * Part of the js-019-xen-room-lab IIFE. Owns:
 *   - __CGeHydrated (hydrated Material Forge transport, archive & material workspace)
 *   - __F341BaseHearing & YGe (carrier hearing controls, pitch/meter & donor routing)
 *   - __DonorSelectorF315, ZHe & tVe (inline donor audition, merged Synth Lab picker & sidebar)
 */
function __CGeHydrated({sourceAdapters:e,targetAdapter:t,rawTargetAdapter:n,rawRootFollowTargetAdapter:r,rawMelodicPinkLaneTargetAdapter:a,rawMelodicSampleTargetAdapter:o,onMetaPatch:i,exportMeta:s,meter:l,persistenceKey:c,externalLoadFile:d,onExternalLoadConsumed:p,externalLoadOrigin:f=null,entryScrollIntent:b=null,onEntryScrollIntentConsumed:g,loadButtonLabel:y="Load Source",onExtractTimbre:x,onApplyTimbre:A,onDonorInputChange:M,onEmbodyTimbre:v,timbreStatusLabel:w,embodimentStatusLabel:R,controlsPortalTarget=null,waveFirst=false}){const k=P.useRef(null),I=P.useRef(null),{source:E,selection:F,repairResult:L,hasRepairUndo:B,status:O,busy:T,previewPlaying:_,readMode:G,sourceAdapterId:j,activeSourceAdapter:N,setSourceAdapterId:W,setReadMode:V,loadSourceFromFile:U,setDetailViewport:H,setFineLoopRange:q,clearRepairUndo:K,fitViewportToFineLoop:Y,repairLoop:J,applyMeterRange:__applyMeterRange,selectSongPart:__selectSongPart,pushMaskUndo:__pushMaskUndoH,undoRepairLoop:Z,applyRepairCandidate:te,togglePreview:X,playOverviewFrom:__playOverviewFrom,scrubPreviewAt:Q,updateActivePreviewRange:ne,commitToTarget:ee,sendRawToAdapter:ie,sendRawToTarget:de,loadLibraryEntry:__loadLibraryEntry,commitWaveDocument:__commitWaveDocument,setWaveSelection:__setWaveSelection,stopWaveSourcePreview:__stopWaveSourcePreview}=lGe({sourceAdapters:e,targetAdapter:t,rawTargetAdapter:n,onMetaPatch:i,meter:l,persistenceKey:c,onUseDonorFromLibrary:v}),[oe,ue]=P.useState(()=>fA(E)),[__libraryOpen,__setLibraryOpen]=P.useState(false),[__libraryRevision,__setLibraryRevision]=P.useState(0),[__micBusy,__setMicBusy]=P.useState(false),[__carrierBusy,__setCarrierBusy]=P.useState(false);
 // P29: keep the original Additional Sound Paths & Diagnostics as the single
 // accessible home for status, raw metadata, and optional tempo hypotheses.
 const [__diagTargetP29,__setDiagTargetP29]=P.useState(null);
 const __donorRuntimeP29=P.useSyncExternalStore(Vt.subscribe,Vt.getSnapshot,Vt.getSnapshot);
 const __donorRouteP29=P.useSyncExternalStore(__ForgeDonorRoutingF317.subscribe,__ForgeDonorRoutingF317.getSnapshot,__ForgeDonorRoutingF317.getSnapshot);
 P.useEffect(()=>{
   if(c!=='spectral-forge3')return;
   // Parent owns the disclosure and may mount it AFTER Material Intake.
   // Keep one canonical diagnostics home; never expose a fallback beside NAME.
   const selector='[data-forge-material-diagnostics-slot="true"]';
   const locate=()=>{const node=document.querySelector(selector);if(node){
     __setDiagTargetP29(previous=>previous===node?previous:node);return true;
   }return false;};
   if(locate())return;
   const observer=new MutationObserver(()=>{if(locate())observer.disconnect();});
   observer.observe(document.body||document.documentElement,{subtree:true,childList:true});
   return()=>observer.disconnect();
 },[c]);
 P.useEffect(()=>{if(c!=='spectral-forge3')return;const onApply=event=>{const req=event.detail;if(!req?.id||req.handled)return;req.handled=true;if(__ForgeDonorRoutingF317.activeId()===req.id&&Vt.getSnapshot().model){Vt.selectDonor();pe.getState().setSourcePreviewMode('forge');req.resolve?.();return;}const ticket=__ForgeDonorRoutingF317.begin(req.id);Promise.resolve().then(async()=>{const donor=await __DonorLibraryF36.donorLibrary.load(req.id);if(!__ForgeDonorRoutingF317.current(ticket))throw new DOMException("Donor selection superseded.",'AbortError');await __loadLibraryEntry(donor,true,ticket);}).then(()=>req.resolve?.(),error=>{__ForgeDonorRoutingF317.failed(ticket,error);req.reject?.(error);})};const onPrepared=event=>{const req=event.detail;if(!req?.entry||req.handled)return;req.handled=true;
  Promise.resolve().then(()=>__loadLibraryEntry({...req.entry,__keepPreparedHybrid:true},false))
  .then(()=>req.resolve?.(),error=>req.reject?.(error));};
 window.addEventListener('xensonar:forge:apply-library-donor',onApply);
 window.addEventListener('xensonar:forge:accept-prepared-donor',onPrepared);
 return()=>{window.removeEventListener('xensonar:forge:apply-library-donor',onApply);
  window.removeEventListener('xensonar:forge:accept-prepared-donor',onPrepared);}},[c,__loadLibraryEntry]);
 P.useEffect(()=>{
  if(c!=='spectral-forge3')return;
  const resolve=event=>{
   const request=event.detail;if(!request||request.handled)return;
   request.handled=true;
   Promise.resolve().then(async()=>{
    const asset=E?.sourceAsset;let mask=F?.fineLoopRange;
    /* DONOR-MASK-01: whatever lies in the purple mask is the donor, no matter where the audio came from (import, Send to Editor, edited, pasted).
       A mask without a usable length (0, NaN) is not "no donor": take the beginning of the source, at most the 8 s the donor analysis reads. */
    if(asset&&!(mask&&Number.isFinite(mask.startSec)&&Number.isFinite(mask.durationSec)&&mask.durationSec>0)){
     const total=Number(asset.originalDuration)||Number(E?.durationSec)||0;
     if(total>0)mask={startSec:0,durationSec:Math.min(8,total)};
    }
    // A completed extraction is an active musical choice, not a draft. Repainting
    // the purple mask must not replace it until the user explicitly Extracts again
    // or chooses Use as Donor in the library. Only bootstrap from the mask when
    // no completed source/model exists (the one-click, no-click-street path).
    const committed=Vt.getSnapshot();
    if(committed.model?.hybrid&&committed.source){
     if(!Vt.selectDonor())throw Error('The committed donor could not be selected.');
     return {source:'committed-runtime'};
    }
    if(asset&&mask&&Number.isFinite(mask.startSec)&&Number.isFinite(mask.durationSec)&&mask.durationSec>0){
     if(mask.durationSec<.025||mask.durationSec>8)throw Error("The lower donor mask must be between 25 ms and 8 seconds long.");
     const target=sg(asset,{startSec:mask.startSec,durationSec:mask.durationSec});
     const current=Vt.getSnapshot();
     if(current.model?.hybrid&&__f3562SameMask(current.source,target)){
      if(!Vt.selectDonor())throw Error("The prepared donor mask could not be activated.");
      pe.getState().setCarrierDonorV2DonorUseMode('timbre_projection');
      return {source:'mask-reused'};
     }
     const ticket=__ForgeDonorRoutingF317.beginRead('analyzing');
     try{
      const success=await v({source:E,selection:mask===F?.fineLoopRange?F:{...F,fineLoopRange:mask,detailViewport:F?.detailViewport??{startSec:0,durationSec:Math.min(4,mask.durationSec)}},readMode:G,repairResult:L});
      if(!__ForgeDonorRoutingF317.current(ticket))return {source:'superseded'};
      if(!success||!__f3562SameMask(Vt.getSnapshot().source,target)||!Vt.selectDonor())
       throw Error("The last donor mask could not be applied.");
      pe.getState().setCarrierDonorV2DonorUseMode('timbre_projection');
      return {source:'mask-analyzed'};
     }finally{__ForgeDonorRoutingF317.finishRead(ticket)}
    }
    // Only when there is no lower mask: return to the last applied library donor.
    const id=__ForgeDonorRoutingF317.lastId();
    if(id){
     if(__ForgeDonorRoutingF317.activeId()===id&&Vt.getSnapshot().model?.hybrid){
      Vt.selectDonor();return {source:'library-reused',id};
     }
     const item=await __DonorLibraryF36.donorLibrary.load(id);
     await __loadLibraryEntry(item,true);
     return {source:'library-loaded',id};
    }
    const current=Vt.getSnapshot();
    if(current.model?.hybrid&&current.source){Vt.selectDonor();return {source:'prepared-runtime'};}
    throw Error("Please select a donor mask below or load an entry from the Donor Library. (source: "+(asset?"present":"none")+", mask: "+(mask&&Number.isFinite(mask.durationSec)?mask.durationSec.toFixed(2)+" s":"none")+")");
   }).then(request.resolve,request.reject);
  };
  window.addEventListener('xensonar:forge:resolve-last-donor',resolve);
  return()=>window.removeEventListener('xensonar:forge:resolve-last-donor',resolve);
 },[c,E,F,G,L,v,__loadLibraryEntry]);
 // The visible Donor dock must control this real intake panel, not a shadow copy.
 P.useEffect(()=>{
  const toggle=()=>__setLibraryOpen(previous=>!previous);
  window.addEventListener('xensonar:forge:donor-library-toggle',toggle);
  return()=>window.removeEventListener('xensonar:forge:donor-library-toggle',toggle);
 },[]);
 P.useEffect(()=>{
  window.dispatchEvent(new CustomEvent('xensonar:forge:donor-library-state',{detail:{open:__libraryOpen}}));
 },[__libraryOpen]);
 P.useEffect(()=>{
  if(c!=='spectral-forge3'||typeof __ForgePassageImplant==='undefined')return;
  if(E?.sourceAsset){
   __ForgePassageImplant.setActivePassage({
    sourceAsset:E.sourceAsset,
    label:E.label||E.sourceAsset.fileName||'Active Purple Mask',
    startSec:F?.fineLoopRange?.startSec??0,
    durationSec:F?.fineLoopRange?.durationSec??E.durationSec??E.sourceAsset.originalDuration??0
   });
  }else{
   __ForgePassageImplant.setActivePassage(null);
  }
 },[c,E,F?.fineLoopRange?.startSec,F?.fineLoopRange?.durationSec]);
 P.useEffect(()=>{ue(fA(E))},[E?.id]);/* SONG-PART-TAGS-01: a mask on a song part / section sends its designation along ("Song · A1b") and remembers its colours */const __partHit=__xenSongPartForRange(E?.sourceAsset,F?.fineLoopRange),fe=__XenSongPartTint.withTag(oe.trim()||fA(E),__partHit?.tag);P.useEffect(()=>{if(__partHit)__XenSongPartTint.remember(fe,__partHit)},[fe,__partHit?.main,__partHit?.sub]);const {pendingMap:he,successMap:re,runActionWithFeedback:le}=uGe();xGe({sourceReady:!!E,intakeGatewayRef:I,externalLoadFile:d,externalLoadOrigin:f,entryScrollIntent:b,onExternalLoadConsumed:p,onEntryScrollIntentConsumed:g,loadSourceFromFile:U,runActionWithFeedback:le});/* W06 — file handoff is handled only by the mounted Material Intake owner.
   Use its canonical file decoder and its already attached Wave Editor instance. */
 P.useEffect(()=>{
  if(c!=='spectral-forge3')return;
  const handleRequest=request=>{
   if(!request?.file||request.claimed)return false;
   request.claimed=true;
   (async()=>{
    const wave=globalThis.__XenWaveUIW01;
    if(!wave?.getEditor)throw Error('Stereo Wave Editor is unavailable.');
    const editors=()=>[...(I.current?.querySelectorAll('canvas')||[])].map(node=>wave.getEditor(node)).filter(Boolean);
    const previousIds=new Set(editors().map(instance=>instance.doc?.id));
    /* ROOM4-03d: never silently replace unsaved Wave Editor work with a Multitrack clip. */
    if(request.confirmUnsaved&&!request.roundTripToken&&editors().some(instance=>instance.hasUnsavedWork?.())&&!globalThis.confirm('The Wave Editor holds unsaved edits. Sending this recording replaces them.\n\nOK = replace them and open the recording\nCancel = keep your work'))throw Error('Send cancelled: your unsaved Wave Editor edits were kept.');
    if(request.roundTripToken&&editors().some(instance=>instance.hasUnsavedWork?.())&&!globalThis.confirm('The Wave Editor holds unsaved edits. Opening this Multitrack clip replaces them.\n\nOK = replace them and open the clip\nCancel = keep your work'))throw Error('Clip edit cancelled: your unsaved Wave Editor work was kept.');
    const success=await U(request.file,{fromEditor:true});
    if(!success)throw Error('Material Intake could not decode the editor audio. The previous source was preserved.');
    await new Promise((resolve,reject)=>{
     let frames=0;
     const find=()=>{
      const editor=editors().find(instance=>instance.doc&&!previousIds.has(instance.doc.id));
      if(editor){editor.open();if(editor.overlay){if(request.roundTripToken&&!globalThis.__XenMultitrackRoundTrip?.bind(editor,request.roundTripToken)){reject(Error('The Wave Editor source did not match the requested Multitrack clip.'));return}
       if(request.materialRecipeJson){
        try{
         const parsed=typeof request.materialRecipeJson==='string'?JSON.parse(request.materialRecipeJson):request.materialRecipeJson;
         const layerCnt=Array.isArray(parsed?.layers?.items)?parsed.layers.items.length:0;
         const fxCnt=Array.isArray(parsed?.fxChain)?parsed.fxChain.length:(Array.isArray(parsed?.fxChain?.stages)?parsed.fxChain.stages.length:0);
         if(layerCnt>0)editor.setViewMode?.('spectral');
         const parts=[];
         if(layerCnt>0)parts.push(`${layerCnt} Spectral Layer${layerCnt===1?'':'s'}`);
         if(fxCnt>0)parts.push(`${fxCnt} Post-FX`);
         const msg=`Restored linked non-destructive Material Graph (${parts.join(' + ')||'recipe'}) from Multitrack clip.`;
         if(editor.paint?.importRecipeJson){
          editor.paint.importRecipeJson(request.materialRecipeJson,{silentUndo:true,openDock:layerCnt>0,skipAutoSave:true,statusText:msg});
         }else if(fxCnt>0){
          editor.restoreFxChainFromRecipe?.(parsed.fxChain,{silent:true});
          editor.setStatus?.(msg);
         }
        }catch(err){console.warn('[Wave Editor] linked material recipe restore failed:',err)}
       }
       if(request.roundTripToken&&!request.materialRecipeJson)void editor.paint?.tryAutoRestoreClipDraft?.();
       // ROOM4-03c: arrive with the blue mask bar at the top edge (the 'Wave Editor / Source options' row scrolls out).
       if(request.roundTripToken||request.scrollToEditor){const top=()=>{const c=editor.options?.overviewCanvas||editor.options?.detailCanvas;if(!c?.isConnected)return;window.scrollBy({top:c.getBoundingClientRect().top-2,behavior:'auto'})};requestAnimationFrame(()=>requestAnimationFrame(top));setTimeout(top,350)}
       resolve();return}
       reject(Error('Stereo Wave Editor could not be opened.'));return}
      if(++frames>=180){reject(Error('Wave Editor did not attach to the newly loaded audio.'));return}
      requestAnimationFrame(find);
     };
     requestAnimationFrame(find);
    });
    request.resolve?.();
   })().catch(error=>request.reject?.(error));
   return true;
  };
  const receive=event=>{handleRequest(event.detail)};
  window.addEventListener('xensonar:forge:send-to-editor-file',receive);
  const offBus=globalThis.__XenRoomBus?.consume?.('forge:send-to-editor-file',handleRequest);
  return()=>{window.removeEventListener('xensonar:forge:send-to-editor-file',receive);offBus?.()};
 },[c,U]);
 const __forgeInputSeenF323=P.useRef(null);
  P.useEffect(()=>{
    const next={source:E?.sourceAsset??null,start:F?.fineLoopRange.startSec??0,duration:F?.fineLoopRange.durationSec??0};
    const previous=__forgeInputSeenF323.current;
    __forgeInputSeenF323.current=next;
    // On entering Forge this panel is re-created; its initial state is NOT a new donor input.
    // In particular a library donor is independent of the Raw Audio selection (possibly null).
    if(!previous||__ForgeDonorRoutingF317.getSnapshot().phase==='applying')return;
    if(previous.source===next.source&&previous.start===next.start&&previous.duration===next.duration)return;
    M?.(next.source,next.start,next.duration);
  },[E?.sourceAsset,F?.fineLoopRange.startSec,F?.fineLoopRange.durationSec,M]);const [__rackMicTarget,__setRackMicTarget]=P.useState(null);
 P.useEffect(()=>{
  let live=true;
  const find=()=>{if(!live)return;const target=document.querySelector('[data-forge-rack-microphone-slot]');__setRackMicTarget(old=>old===target?old:target);};
  find();const timer=setTimeout(find,80);
  return()=>{live=false;clearTimeout(timer)};
 },[]);
 const [__waveOpen,__setWaveOpen]=P.useState(()=>!!globalThis.__XenWaveUIW01?.anyOpen?.());
 P.useEffect(()=>{
  const onVis=e=>__setWaveOpen(typeof e?.detail?.open==='boolean'?e.detail.open:!!globalThis.__XenWaveUIW01?.anyOpen?.());
  window.addEventListener('xensonar:wave-editor-visibility',onVis);
  return()=>window.removeEventListener('xensonar:wave-editor-visibility',onVis);
 },[]);
 P.useEffect(()=>{window.dispatchEvent(new CustomEvent('xensonar:forge:mic-busy',{detail:{busy:__micBusy}}));},[__micBusy]);
 const __carrierCtrl=__useAudioToCarrierController({source:E?.sourceAsset,range:F?.fineLoopRange,disabled:!E||T||__micBusy,onBusyChange:__setCarrierBusy});
 const __sendBridgeStateRef=P.useRef(null),__sendBridgeSubsRef=P.useRef(null);
 if(!__sendBridgeSubsRef.current)__sendBridgeSubsRef.current=new Set();
 const Ve=F?.fineLoopRange.durationSec??0,tt=Ve>0&&Ve<=5,
  /* SEND-MT-01: the Send menu sends either the purple mask (default) or the Full Track — one scope for every target */
  __fullSec=Math.max(0,Number(E?.durationSec)||0),__scopeSel=scope=>scope==='full'&&E&&__fullSec>0?{detailViewport:{startSec:0,durationSec:__fullSec},fineLoopRange:{startSec:0,durationSec:__fullSec}}:null,__scopeMeter=scope=>__scopeSel(scope)&&Ve>0?__fullSec/Ve:void 0,
  dt=async(scope)=>!r||!E||!F?!1:ie(r,{success:"The loop was prepared as a Root Follow loop.",failure:"Sending the Root Follow loop failed."},fe,{selection:__scopeSel(scope),meterScale:__scopeMeter(scope)}),gt=async(fromUser=false,scope)=>!a||!E||!F?!1:ie(a,{success:"Raw Audio was sent directly to Melodic Loop as a pink track.",failure:"Direct Raw Audio import to Melodic Loop failed."},fe,{fromUser,sourceId:E.id,selection:__scopeSel(scope),meterScale:__scopeMeter(scope)}),Ge=async(scope)=>{const sel=__scopeSel(scope),len=sel?__fullSec:Ve;return !o||!E||!F||!(len>0&&len<=5)?!1:ie(o,{success:"The raw sample was sent to Melodic Loop.",failure:"Sending the raw sample to Melodic Loop failed."},fe,{selection:sel,meterScale:__scopeMeter(scope)})};
 __sendBridgeStateRef.current={
  getState:()=>({hasSource:!!E,hasMask:!!(F?.fineLoopRange&&F.fineLoopRange.durationSec>0),maskStartSec:F?.fineLoopRange?.startSec??0,maskSec:Ve,busy:!!T,micBusy:!!__micBusy,carrierBusy:!!__carrierCtrl.busy,carrierStatus:__carrierCtrl.status,carrierSettings:__carrierCtrl.settings,title:oe,sourceSec:__fullSec,maskBars:Number(pe.getState().materialExport?.bars)||0,maxPinkBars:typeof __xenMaxPatternBars==='number'?__xenMaxPatternBars:64,placeholder:E?fA(E):'Import audio to name a loop',capabilities:{stableLoop:!!n,pinkTrack:!!a,rootFollow:!!r,saveSample:!!o,donorLibrary:true,carrier:true}}),
  getTitle:()=>oe,
  setTitle:val=>ue(String(val??'')),
  sendStableLoop:scope=>le('raw',()=>de(fe,{selection:__scopeSel(scope),meterScale:__scopeMeter(scope)})),
  sendPinkTrack:scope=>le('raw-melodic-pink',()=>gt(true,scope)),
  sendRootFollow:scope=>le('raw-root-follow',()=>dt(scope)),
  saveAsSample:scope=>le('raw-sample',()=>Ge(scope)),
  addToDonorLibrary:scope=>le('donor-library-save',async()=>{await __DonorLibraryF36.donorLibrary.save(fe,'',{source:E,selection:__scopeSel(scope)||F,readMode:G,sourceAdapterId:j});__setLibraryOpen(true);__setLibraryRevision(cnt=>cnt+1);window.dispatchEvent(new Event('xensonar:donor-library-changed'));return true}),
  transformToCarrier:scope=>__carrierCtrl.transform(__scopeSel(scope)?.fineLoopRange||null),
  cancelCarrier:()=>__carrierCtrl.cancel(),
  updateCarrierSettings:patch=>__carrierCtrl.updateSettings(patch)
 };
 const __sendBridge=P.useMemo(()=>({
  getState:()=>__sendBridgeStateRef.current?.getState?.()||null,
  getTitle:()=>__sendBridgeStateRef.current?.getTitle?.()??'',
  setTitle:val=>__sendBridgeStateRef.current?.setTitle?.(val),
  sendStableLoop:scope=>__sendBridgeStateRef.current?.sendStableLoop?.(scope),
  sendPinkTrack:scope=>__sendBridgeStateRef.current?.sendPinkTrack?.(scope),
  sendRootFollow:scope=>__sendBridgeStateRef.current?.sendRootFollow?.(scope),
  saveAsSample:scope=>__sendBridgeStateRef.current?.saveAsSample?.(scope),
  addToDonorLibrary:scope=>__sendBridgeStateRef.current?.addToDonorLibrary?.(scope),
  transformToCarrier:scope=>__sendBridgeStateRef.current?.transformToCarrier?.(scope),
  cancelCarrier:()=>__sendBridgeStateRef.current?.cancelCarrier?.(),
  updateCarrierSettings:patch=>__sendBridgeStateRef.current?.updateCarrierSettings?.(patch),
  subscribe:fn=>{__sendBridgeSubsRef.current.add(fn);return()=>{__sendBridgeSubsRef.current.delete(fn)}}
 }),[]);
 P.useEffect(()=>{for(const fn of __sendBridgeSubsRef.current){try{fn()}catch{}}},[E,F?.fineLoopRange?.startSec,F?.fineLoopRange?.durationSec,T,__micBusy,oe,__carrierCtrl.busy,__carrierCtrl.status,__carrierCtrl.settings,n,a,r,o]);
 const Ae=RGe({pushMaskUndo:__pushMaskUndoH,onMetaPatch:i,exportMeta:s,onLoopPlay:range=>X(range),playOverviewFrom:__playOverviewFrom,commitWaveDocument:__commitWaveDocument,setWaveSelection:__setWaveSelection,stopWaveSourcePreview:__stopWaveSourcePreview,sendBridge:__sendBridge,source:E,selection:F,previewPlaying:_,meter:l,setDetailViewport:H,setFineLoopRange:q,clearRepairUndo:K,scrubPreviewAt:Q,updateActivePreviewRange:ne}),{overviewRef:ce,detailRef:ge,playstripRef:Ce,overviewCursor:Re,detailCursor:se,updateOverviewCursor:xe,updateDetailCursor:Be,resetOverviewCursor:Ie,resetDetailCursor:Qe,beginOverviewDrag:Ne,beginDetailDrag:Ue}=Ae,__togglePlayOrCaret=()=>{const ed=ge.current?globalThis.__XenWaveUIW01?.getEditor?.(ge.current):null;if(ed?.audioNode)ed.stopAudio();let rangeOverride=null;if(!Id.isPlaying()&&ed?.overlay&&ed.doc&&ed.activeWorkspace!=='scratch'&&ed.doc.selection.start===ed.doc.selection.end&&ed.doc.frames>0){const sr=ed.doc.sampleRate||44100,total=ed.doc.frames/sr,caret=Math.max(0,Math.min(total,ed.doc.selection.start/sr)),startSec=caret>=total-.05?0:caret;rangeOverride={startSec,durationSec:Math.max(.05,total-startSec)}}return X(rangeOverride)},Ye=()=>!E||!F?null:{source:E,selection:F,readMode:G,repairResult:L,exportTitle:fe},Te=P.useMemo(()=>{if(!F)return{text:"No fine selection yet."};const qe=k6e(F.fineLoopRange,F.detailViewport),mt=Ty(F.fineLoopRange,F.detailViewport);return qe?{text:"The lower mask is fully inside the current view window."}:mt?{text:"The lower mask is preserved and extends partly beyond the current view window."}:{text:"The lower mask is saved but currently lies completely outside the visible detail window."}},[F]),rt=()=>{N?.canImportFile&&k.current?.click()},lt=L?.candidates??[],ut=F?`${F.detailViewport.startSec.toFixed(2)} s → ${pc(F.detailViewport).toFixed(2)}s`:"–",at=F?`${F.fineLoopRange.startSec.toFixed(2)} s → ${pc(F.fineLoopRange).toFixed(2)}s`:"–";const __micController=u.jsx(__ForgeMicrophoneIntake,{compact:!!__rackMicTarget,disabled:T||__carrierBusy||!N?.canImportFile,
   onBusyChange:__setMicBusy,onFile:file=>le('load',()=>U(file))});
  const __micNode=__rackMicTarget?ao.createPortal(__micController,__rackMicTarget):__micController;
  const __sourceOptions=u.jsxs("details",{className:"xen-raw-source-options",children:[u.jsx("summary",{children:"Source options"}),u.jsxs("div",{className:"xen-raw-source-options-controls",children:[u.jsx("select",{value:j,disabled:__micBusy||__carrierBusy,onChange:qe=>W(qe.target.value),className:"rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs text-neutral-100",children:e.map(qe=>u.jsx("option",{value:qe.id,children:qe.label},qe.id))}),u.jsx(xi,{tone:"cyan",type:"button",onClick:()=>__setLibraryOpen(v=>!v),active:__libraryOpen,className:"py-1.5 whitespace-nowrap",children:"Donor Library"}),u.jsxs("select",{value:G,onChange:qe=>V(qe.target.value),className:"rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs text-neutral-100",title:"Defines how the committed loop is projected into the spectral workbench.",children:[u.jsx("option",{value:"legacy",children:"Forge Interpretation: Legacy"}),u.jsx("option",{value:"transient",children:"Forge Interpretation: Transient"}),u.jsx("option",{value:"hybrid",children:"Forge Interpretation: Hybrid"})]})]})]});
  const __diagnosticsP29=u.jsxs(u.Fragment,{children:[
    u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-400",children:[u.jsx("div",{children:O}),u.jsx("div",{"data-forge-diagnostic-timbre-source":"true",className:"mt-1 text-cyan-200",children:["Timbre: ",__xenForgeTimbreProvenanceP29({runtime:__donorRuntimeP29,activeLibraryId:__ForgeDonorRoutingF317.activeId(),rawAsset:E?.sourceAsset,mask:F?.fineLoopRange})]}),w&&String(w).trim().toLowerCase()!=="missing"?u.jsxs("div",{className:"mt-1 text-cyan-300",children:["Material: ",w]}):null,R?u.jsxs("div",{className:"mt-1 text-violet-300",children:["Embodiment:",R]}):null,o&&F?u.jsx("div",{className:"mt-2 text-neutral-500",children:"Samples can be composed in Melodic Loop or improvised live as Wave Starter or particle sounds."}):null]}),s&&i?u.jsx(__ForgeMaterialMetadata,{meta:s,onPatch:i,selection:F}):null,
    lt.length>0&&u.jsxs("div",{className:"flex flex-wrap items-center gap-2 rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-400",children:[u.jsx("span",{className:"uppercase tracking-[0.2em] text-neutral-500",children:"Alternative Taktdeutungen"}),lt.map((qe,mt)=>u.jsxs(xi,{tone:"neutral",onClick:()=>{le(`candidate-${mt}`,()=>te(qe))},pending:!!he[`candidate-${mt}`],success:!!re[`candidate-${mt}`],className:"px-2 py-1",children:[qe.bars," bars · ",qe.durationSec.toFixed(2),"s",qe.fitScore!=null?` · ${(qe.fitScore*100).toFixed(0)}%`:""]},`${qe.bars}-${mt}`))]})
  ]});
  const __forgeSharedControls=u.jsxs("div",{className:"space-y-2",children:[u.jsx(__ForgeRackRows,{primary:__ForgeRackOrder('primary',{load:u.jsx(xi,{tone:"neutral",onClick:()=>{le("fit",()=>Y())},disabled:!E||!F||T,pending:!!he.fit,success:!!re.fit,className:__ForgeRackClass('load',"min-h-[5rem] min-w-[9.25rem] justify-center text-center"),children:__ForgeRackCaption("load")}),repair:u.jsx(xi,{tone:"cyan",onClick:()=>{le("repair",()=>B?Z():J())},disabled:!E||!F||T,pending:!!he.repair,success:!!re.repair,active:B,className:__ForgeRackClass('repair',"min-h-[5rem] min-w-[10.5rem] justify-center text-center"),children:__ForgeRackCaption("repair",B?"Undo Fix Loop":undefined,B?"back to the mask before":undefined)}),apply:u.jsx(xi,{tone:"violet",onClick:()=>{le("commit",()=>ee())},disabled:!E||!F||T,pending:!!he.commit,success:!!re.commit,className:__ForgeRackClass('apply',"min-h-[5rem] min-w-[6.25rem] justify-center text-center"),children:__ForgeRackCaption("apply")}),extract:v?u.jsx(xi,{tone:"violet",onClick:()=>{__f435OnExtractTimbre();le("embody-timbre",async()=>{const qe=Ye();return!qe||!v?!1:await v(qe)})},disabled:!E||!F||T||!v,pending:!!he["embody-timbre"],success:!!re["embody-timbre"],className:__ForgeRackClass('extract',"min-h-[5rem] min-w-[11rem] justify-center text-center"),title:"Analyze the selected audio region and prepare its timbre as a donor in the Donor Workshop.",children:__ForgeRackCaption("extract")}):u.jsxs(u.Fragment,{children:[u.jsx(xi,{tone:"cyan",onClick:()=>{__f435OnExtractTimbre();le("extract-timbre",async()=>{const qe=Ye();return!qe||!x?!1:await x(qe)})},disabled:!E||!F||T||!x,pending:!!he["extract-timbre"],success:!!re["extract-timbre"],className:__ForgeRackClass('extract',"min-h-[5rem] min-w-[9rem] justify-center text-center"),title:"Analyze the selected audio region and prepare its timbre as a donor in the Donor Workshop.",children:__ForgeRackCaption("extract")}),u.jsx(xi,{tone:"violet",onClick:()=>{le("apply-timbre",async()=>{const qe=Ye();return!qe||!A?!1:await A(qe)})},disabled:!E||!F||T||!A,pending:!!he["apply-timbre"],success:!!re["apply-timbre"],className:"min-h-[5rem] min-w-[9rem] justify-center text-center",children:"Apply Timbre"})]}),play:u.jsx(xi,{tone:"emerald",onClick:()=>{le("preview",()=>__togglePlayOrCaret())},disabled:!E||!F||T,active:_,pending:!!he.preview,success:!!re.preview&&!_,className:__ForgeRackClass('play',"min-h-[5rem] min-w-[6.5rem] justify-center text-center xen-forge-giant-play"),children:_?"Stop":u.jsxs("span",{className:"xen-forge-giant-play-wrap",children:[u.jsx("span",{className:"xen-forge-giant-play-ghost",children:"Preview Loop"}),u.jsx("span",{className:"xen-forge-giant-play-legend",children:"PLAY"})]})}),material:n&&u.jsxs("div",{className:"xen-forge-raw-volume-dock",children:[u.jsx(xi,{tone:"amber",onClick:()=>{le("raw",()=>de(fe))},disabled:!E||!F||T,pending:!!he.raw,success:!!re.raw,className:__ForgeRackClass('material',"min-h-[5rem] min-w-[11.25rem] justify-center text-center"),children:__ForgeRackCaption("material")}),u.jsx(__XenForgeRawVolumeTriangle,{source:E,disabled:!E||!F||T})]})}),secondary:__ForgeRackOrder('secondary',{pink:a&&u.jsx(xi,{tone:"pink",onClick:event=>{const fromUser=event.nativeEvent?.isTrusted===true;le("raw-melodic-pink",()=>gt(fromUser))},disabled:!E||!F||T,pending:!!he["raw-melodic-pink"],success:!!re["raw-melodic-pink"],className:__ForgeRackClass('pink',"min-h-[5rem] min-w-[9.5rem] justify-center text-center"),children:__ForgeRackCaption("pink")}),saveGroup:u.jsxs("div",{"data-forge-source-save-actions":"true",className:"xen-forge-source-save-row flex items-stretch gap-2",children:[r&&u.jsx(xi,{tone:"violet",onClick:()=>{le("raw-root-follow",()=>dt())},disabled:!E||!F||T,pending:!!he["raw-root-follow"],success:!!re["raw-root-follow"],className:__ForgeRackClass('root',"min-h-[3.5rem] min-w-[9.5rem] justify-center text-center"),children:__ForgeRackCaption("root")}),o&&u.jsx(xi,{tone:"violet",onClick:()=>{le("raw-sample",()=>Ge())},disabled:!E||!F||T||!tt,pending:!!he["raw-sample"],success:!!re["raw-sample"],className:__ForgeRackClass('sample',`min-h-[3.5rem] min-w-[9.5rem] justify-center text-center ${tt?"":"opacity-60"}`),title:"Save as Sample for Melodic Loop, Wave Starter and Particles",children:__ForgeRackCaption("sample")}),u.jsx(xi,{tone:"cyan",onClick:()=>{le("donor-library-save",async()=>{await __DonorLibraryF36.donorLibrary.save(fe,"",{source:E,selection:F,readMode:G,sourceAdapterId:j});__setLibraryOpen(true);__setLibraryRevision(n=>n+1);window.dispatchEvent(new Event('xensonar:donor-library-changed'));return true})},disabled:!E||!E?.sourceAsset||!F?.fineLoopRange||T,pending:!!he["donor-library-save"],success:!!re["donor-library-save"],className:__ForgeRackClass('donor',"min-h-[3.5rem] min-w-[13rem] justify-center text-center px-2"),children:__ForgeRackCaption("donor")}),u.jsx(__AudioToCarrierControls,{source:E?.sourceAsset,range:F?.fineLoopRange,disabled:!E||T||__micBusy,onBusyChange:__setCarrierBusy,sharedController:__carrierCtrl})]})}),extras:[u.jsxs("button",{type:"button",className:"xen-forge-upper-triangle",title:"Upper · Scroll to top of XenSonar",'aria-label':"Scroll to very top",onClick:e=>__forgeScrollCompletelyUp(e.currentTarget),children:[u.jsx("span",{className:"xen-forge-upper-double-chevron",'aria-hidden':true,children:"⌃\n⌃"}),u.jsx("span",{className:"xen-forge-upper-label",children:"UPPER"})]}),u.jsxs("button",{type:"button",className:"xen-forge-up-triangle",title:__waveOpen?"Up · Snap & Song Parts":"Up · Synth Lab / Carrier drawing","aria-label":__waveOpen?"Scroll to Snap row":"Scroll to Synth Lab",onClick:e=>__forgeScrollUp(e.currentTarget),children:[u.jsx("span",{className:"xen-forge-up-chevron","aria-hidden":true,children:"⌃"}),u.jsx("span",{className:"xen-forge-up-label",children:"UP"})]})]}),u.jsxs("div",{className:"xen-forge-name-section flex flex-col gap-2",children:[u.jsxs("div",{className:"xen-forge-name-rack rounded border border-violet-900/50 bg-violet-950/15 text-[11px] text-violet-100/85",children:[u.jsx("span",{className:"xen-forge-name-word","aria-hidden":"true",children:"NAME"}),u.jsx("span",{className:"xen-forge-name-colon","aria-hidden":"true",children:":"}),u.jsx("span",{className:"xen-forge-name-heading uppercase tracking-[0.18em] text-violet-300/80",children:__ForgeRackCopy.titleHeading}),u.jsx("input",{value:oe,onChange:qe=>ue(qe.target.value),disabled:!E,readOnly:!E,tabIndex:E?undefined:-1,placeholder:E?fA(E):"Import audio to name a loop","aria-label":"Name Loop / Sample",className:"xen-forge-name-input w-full rounded border border-violet-800/70 bg-neutral-950 px-2 py-2 text-sm text-violet-50 outline-none focus:border-violet-500"}),u.jsx("span",{className:"xen-forge-name-help text-[10px] leading-relaxed text-violet-100/60",children:__ForgeRackCopy.titleHelp}),s&&i?u.jsx(__ForgeMaterialQuickFields,{meta:s,onPatch:i,disabled:!E}):null]}),c==='spectral-forge3'&&__diagTargetP29?ao.createPortal(__diagnosticsP29, __diagTargetP29):null]})]});
 const __songPartsReorder=({draggedIndex,targetIndex,operation,order,parts,result})=>{
  const core=globalThis.__XenWaveCoreW01,ed=globalThis.__XenWaveUIW01?.getEditor?.(ge.current),Edit=__xenSongPartsEdit;
  if(!E?.sourceAsset||!core||!Array.isArray(parts)||parts.length<2)return false;
  const useEd=!!(ed&&ed.activeWorkspace!=='scratch');
  if(useEd&&ed.nodes?.length){
   ed.warnUnappliedFx?.('Rearrange Song Parts');
   return 'Apply or clear unapplied Wave Editor effects first before rearranging song parts.';
  }
  const assetFrames=E.sourceAsset.monoSamples?.length||E.sourceAsset.leftSamples?.length||0;
  const doc=(useEd&&ed.doc&&ed.doc.frames===assetFrames)?ed.doc:core.create(E);
  if(!doc?.channels?.length)return false;
  const totalSec=doc.frames/doc.sampleRate;
  const plan=Edit.rearrangePlan(parts,order,result?.grid??null,totalSec,result?.keyChroma??null);
  if(!plan)return false;
  const rearranged=Edit.rearrangeAudio(doc.channels,doc.sampleRate,plan.slices);
  if(!rearranged)return false;
  const oldAsset=E.sourceAsset,oldKinds=Edit.kinds(oldAsset),oldDepth=doc.history?.past?.length??0;
  const movedNewIdx=order.indexOf(draggedIndex),movedSlice=rearranged.slices[movedNewIdx]||rearranged.slices[0];
  const selStart=movedSlice?movedSlice.dstStart:0,selEnd=movedSlice?Math.min(rearranged.frames,movedSlice.dstStart+Math.max(1,movedSlice.length)):rearranged.frames;
  const srcName=Edit.displayName(parts[draggedIndex]),tgtName=Edit.displayName(parts[targetIndex]);
  const label=operation==='swap'?`swap ${srcName} ↔ ${tgtName}`:`move ${srcName}`;
  let nextDoc;
  try{
   nextDoc=core.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels:rearranged.channels,sampleRate:doc.sampleRate,selection:{start:selStart,end:selEnd}},{label,rearrangeSlices:rearranged.slices});
  }catch(error){
   const errMsg=String(error?.message||error||'Rearranging song parts failed.');
   if(useEd&&ed.setStatus)ed.setStatus(errMsg);
   return {error:errMsg};
  }
  __xenSongPartsSaveRevSnap(doc.id,oldDepth,{result,parts,kinds:oldKinds},doc.revision);
  const newResult={...(result||{ok:true,rhythmic:true}),durationSec:totalSec,grid:plan.grid??result?.grid??null,keyChroma:plan.keyChroma??result?.keyChroma??null,parts:plan.parts};
  const samePcm=nextDoc===doc||nextDoc.revision===doc.revision;
  const msg=operation==='swap'?`Swapped ${srcName} ↔ ${tgtName}${samePcm?' (parts rearranged).':' (audio rearranged · Undo available).'}`:`Moved ${srcName}${samePcm?' (parts rearranged).':' (audio rearranged · Undo available).'}`;
  if(samePcm){
   Edit.saveResult(oldAsset,newResult);
   Edit.save(oldAsset,plan.parts);
   __xenSongPartsSaveRevSnap(doc.id,oldDepth,{result:newResult,parts:plan.parts,kinds:oldKinds},doc.revision);
   const movedPart=plan.parts[movedNewIdx];
   if(movedPart&&i){
    __pushMaskUndoH();
    i(__xenMeterAnalysis.metaPatch(movedPart.segments,movedPart.segmentsPerBar,Math.max(.05,movedPart.loopEndSec-movedPart.loopStartSec)));
   }
   return {samePcm:true,result:newResult,parts:plan.parts,msg};
  }
  const nextDepth=nextDoc.history?.past?.length??(oldDepth+1);
  __xenSongPartsSaveRevSnap(nextDoc.id,nextDepth,{result:newResult,parts:plan.parts,kinds:oldKinds},nextDoc.revision);
  if(useEd&&ed.publish&&ed.doc===doc){
   void ed.publish(nextDoc,msg);
  }else{
   const mat=core.materialize(nextDoc,E);
   __commitWaveDocument(mat);
  }
  const movedPart=plan.parts[movedNewIdx];
  if(movedPart&&i){
   __pushMaskUndoH();
   i(__xenMeterAnalysis.metaPatch(movedPart.segments,movedPart.segmentsPerBar,Math.max(.05,movedPart.loopEndSec-movedPart.loopStartSec)));
  }
  return msg;
 };
 const __songPartsDuplicate=({index,parts,result})=>{
  const core=globalThis.__XenWaveCoreW01,ed=globalThis.__XenWaveUIW01?.getEditor?.(ge.current),Edit=__xenSongPartsEdit;
  if(!E?.sourceAsset||!core||!Array.isArray(parts)||!parts.length||!Number.isInteger(index)||index<0||index>=parts.length)return false;
  const useEd=!!(ed&&ed.activeWorkspace!=='scratch');
  if(useEd&&ed.nodes?.length){
   ed.warnUnappliedFx?.('Duplicate Song Part');
   return 'Apply or clear unapplied Wave Editor effects first before duplicating a song part.';
  }
  const assetFrames=E.sourceAsset.monoSamples?.length||E.sourceAsset.leftSamples?.length||0;
  const doc=(useEd&&ed.doc&&ed.doc.frames===assetFrames)?ed.doc:core.create(E);
  if(!doc?.channels?.length)return false;
  const totalSec=doc.frames/doc.sampleRate;
  const plan=Edit.duplicatePartPlan(parts,index,result?.grid??null,totalSec,result?.keyChroma??null);
  if(!plan)return false;
  const dupAudio=Edit.duplicatePartAudio(doc.channels,doc.sampleRate,plan,totalSec);
  if(!dupAudio)return false;
  const nextTotalSec=dupAudio.frames/doc.sampleRate;
  const planParts=Math.abs(nextTotalSec-plan.durationSec)>1e-6?Edit.normalize(plan.parts,plan.grid,nextTotalSec):plan.parts;
  const oldAsset=E.sourceAsset,oldKinds=Edit.kinds(oldAsset),oldDepth=doc.history?.past?.length??0;
  const srcName=Edit.displayName(parts[index]);
  const dupPart=planParts[plan.insertedIndex]||planParts[index];
  const dupName=Edit.displayName(dupPart);
  let nextDoc;
  try{
   nextDoc=core.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels:dupAudio.channels,sampleRate:doc.sampleRate,selection:{start:dupAudio.insertedStart,end:dupAudio.insertedEnd}},{label:`duplicate ${srcName}`});
  }catch(error){
   const errMsg=String(error?.message||error||'Duplicating song part failed.');
   if(useEd&&ed.setStatus)ed.setStatus(errMsg);
   return {error:errMsg};
  }
  __xenSongPartsSaveRevSnap(doc.id,oldDepth,{result,parts,kinds:oldKinds},doc.revision);
  const newResult={...(result||{ok:true,rhythmic:true}),durationSec:nextTotalSec,grid:plan.grid??result?.grid??null,keyChroma:plan.keyChroma??result?.keyChroma??null,parts:planParts};
  const nextDepth=nextDoc.history?.past?.length??(oldDepth+1);
  __xenSongPartsSaveRevSnap(nextDoc.id,nextDepth,{result:newResult,parts:planParts,kinds:oldKinds},nextDoc.revision);
  const msg=`Duplicated ${srcName} → ${dupName} (audio inserted · Undo available).`;
  if(useEd&&ed.publish&&ed.doc===doc){
   void ed.publish(nextDoc,msg);
  }else{
   const mat=core.materialize(nextDoc,E);
   __commitWaveDocument(mat);
  }
  if(dupPart&&i){
   __pushMaskUndoH();
   i(__xenMeterAnalysis.metaPatch(dupPart.segments,dupPart.segmentsPerBar,Math.max(.05,dupPart.loopEndSec-dupPart.loopStartSec)));
  }
  return msg;
 };
 const __songPartsDelete=({index,parts,result})=>{
  const core=globalThis.__XenWaveCoreW01,ed=globalThis.__XenWaveUIW01?.getEditor?.(ge.current),Edit=__xenSongPartsEdit;
  if(!E?.sourceAsset||!core||!Array.isArray(parts)||parts.length<2||!Number.isInteger(index)||index<0||index>=parts.length)return false;
  const useEd=!!(ed&&ed.activeWorkspace!=='scratch');
  if(useEd&&ed.nodes?.length){
   ed.warnUnappliedFx?.('Delete Song Part');
   return 'Apply or clear unapplied Wave Editor effects first before deleting a song part.';
  }
  const assetFrames=E.sourceAsset.monoSamples?.length||E.sourceAsset.leftSamples?.length||0;
  const doc=(useEd&&ed.doc&&ed.doc.frames===assetFrames)?ed.doc:core.create(E);
  if(!doc?.channels?.length)return false;
  const totalSec=doc.frames/doc.sampleRate;
  const plan=Edit.deletePartPlan(parts,index,result?.grid??null,totalSec,result?.keyChroma??null);
  if(!plan)return false;
  const delAudio=Edit.deletePartAudio(doc.channels,doc.sampleRate,plan,totalSec);
  if(!delAudio)return false;
  const nextTotalSec=delAudio.frames/doc.sampleRate;
  const planParts=Math.abs(nextTotalSec-plan.durationSec)>1e-6?Edit.normalize(plan.parts,plan.grid,nextTotalSec):plan.parts;
  const oldAsset=E.sourceAsset,oldKinds=Edit.kinds(oldAsset),oldDepth=doc.history?.past?.length??0;
  const srcName=Edit.displayName(parts[index]);
  const focusPart=planParts[plan.focusIndex]||planParts[0];
  const selStart=focusPart?Math.max(0,Math.min(delAudio.frames-1,Math.round(focusPart.startSec*doc.sampleRate))):0;
  const selEnd=focusPart?Math.max(selStart+1,Math.min(delAudio.frames,Math.round(focusPart.endSec*doc.sampleRate))):delAudio.frames;
  let nextDoc;
  try{
   nextDoc=core.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels:delAudio.channels,sampleRate:doc.sampleRate,selection:{start:selStart,end:selEnd}},{label:`delete ${srcName}`});
  }catch(error){
   const errMsg=String(error?.message||error||'Deleting song part failed.');
   if(useEd&&ed.setStatus)ed.setStatus(errMsg);
   return {error:errMsg};
  }
  __xenSongPartsSaveRevSnap(doc.id,oldDepth,{result,parts,kinds:oldKinds},doc.revision);
  const newResult={...(result||{ok:true,rhythmic:true}),durationSec:nextTotalSec,grid:plan.grid??result?.grid??null,keyChroma:plan.keyChroma??result?.keyChroma??null,parts:planParts};
  const nextDepth=nextDoc.history?.past?.length??(oldDepth+1);
  __xenSongPartsSaveRevSnap(nextDoc.id,nextDepth,{result:newResult,parts:planParts,kinds:oldKinds},nextDoc.revision);
  const msg=`Deleted ${srcName} (audio removed · Undo available).`;
  if(useEd&&ed.publish&&ed.doc===doc){
   void ed.publish(nextDoc,msg);
  }else{
   const mat=core.materialize(nextDoc,E);
   __commitWaveDocument(mat);
  }
  if(focusPart&&i){
   __pushMaskUndoH();
   i(__xenMeterAnalysis.metaPatch(focusPart.segments,focusPart.segmentsPerBar,Math.max(.05,focusPart.loopEndSec-focusPart.loopStartSec)));
  }
  return msg;
 };
 const __songPartsUndo=()=>{
  const core=globalThis.__XenWaveCoreW01,ed=globalThis.__XenWaveUIW01?.getEditor?.(ge.current);
  if(!core)return false;
  if(ed?.activeWorkspace!=='scratch'&&ed?.doc?.history?.past?.length&&ed.publish){
   void ed.publish(core.undo(ed.doc),'Song part arrangement undone');
   return 'Song part arrangement undone.';
  }
  const meta=E?.sourceAsset?.__waveEditorW01;
  if(meta?.history?.past?.length){
   const curDoc=core.create(E);
   if(curDoc?.history?.past?.length){
    const prevDoc=core.undo(curDoc);
    const mat=core.materialize(prevDoc,E);
    __commitWaveDocument(mat);
    return 'Song part arrangement undone.';
   }
  }
  return false;
 };
 const __songPartsEdCur=globalThis.__XenWaveUIW01?.getEditor?.(ge.current);
 const __songPartsHistMeta=(__songPartsEdCur?.activeWorkspace!=='scratch'?__songPartsEdCur?.doc:null)||E?.sourceAsset?.__waveEditorW01||null;
 const __songPartsCanUndo=__xenSongPartsHasUndoSnap(__songPartsHistMeta);
 return u.jsxs("div",{ref:I,"data-material-intake-gateway":"true","data-cut-upload-entry-target":"true",className:"xen-raw-intake-compact scroll-mt-3 border-t border-neutral-800 bg-neutral-950/80 text-xs text-neutral-300",children:[/* STAB-01: a failed load (e.g. a file beyond the memory budget) is shown where the import happens, not only in the diagnostics status */typeof O==="string"&&/^Source could not be loaded/.test(O)?u.jsx("div",{role:"alert","data-xen-import-error":"true",className:"m-2 rounded border border-amber-700/70 bg-amber-950/40 px-3 py-2 text-[12px] text-amber-100",children:O}):null,u.jsx("input",{ref:k,type:"file",accept:"audio/*,audio/mpeg,.wav,.mp3,.ogg,.m4a,.aac,.flac",disabled:T||__micBusy||__carrierBusy||!N?.canImportFile,className:"hidden",onChange:qe=>{const mt=qe.target.files?.[0];mt&&le("load",()=>U(mt)),qe.currentTarget.value=""}}),__micNode,__libraryOpen&&u.jsx(__DonorLibraryF36.DonorLibraryPanel,{
 React:P,jsx:u,source:E,selection:F,readMode:G,sourceAdapterId:j,disabled:T, externalOpen:true,refreshToken:__libraryRevision,onClose:()=>__setLibraryOpen(false),
 onLoad:__loadLibraryEntry,
 onActivate:c==='spectral-forge3'?id=>new Promise((resolve,reject)=>{const req={id,resolve,reject,handled:false};window.dispatchEvent(new CustomEvent('xensonar:forge:apply-library-donor',{detail:req}));if(!req.handled)reject(Error("Material Intake is unavailable."));}):undefined,
 onPreviewSelection:c==='spectral-forge3'?async id=>{const ticket=__ForgeDonorRoutingF317.beginRead('preview-loading');try{const value=await __DonorLibraryF36.donorLibrary.load(id);if(!__ForgeDonorRoutingF317.current(ticket))throw new DOMException("Preview superseded.",'AbortError');const played=await __ForgeDonorRoutingF317.invoke(ticket,()=>Id.playLoop(value.source.sourceAsset,value.selection.fineLoopRange));if(!__ForgeDonorRoutingF317.current(ticket)||!Id.isPlaying())throw new DOMException("Preview cancelled.",'AbortError');__ForgeDonorRoutingF317.finishRead(ticket);return true;}catch(error){__ForgeDonorRoutingF317.failed(ticket,error);throw error;}}:undefined,
 onLoadSelection:c==='spectral-forge3'?async id=>{const ticket=__ForgeDonorRoutingF317.beginRead('source-loading');try{const value=await __DonorLibraryF36.donorLibrary.load(id);if(!__ForgeDonorRoutingF317.current(ticket))throw new DOMException("Source superseded.",'AbortError');await __loadLibraryEntry(value,false,ticket);__ForgeDonorRoutingF317.finishRead(ticket);return true;}catch(error){__ForgeDonorRoutingF317.failed(ticket,error);throw error;}}:undefined,
 onPreview:async J=>{if(!J?.source?.sourceAsset||!J?.selection?.fineLoopRange)throw Error('Fehlende Donor-Maske');Id.stop();await Id.playLoop(J.source.sourceAsset,J.selection.fineLoopRange);},
 onStopPreview:()=>__ForgeDonorRoutingF317.cancel()
}),!E&&__sourceOptions,!E&&N?.unavailableReason&&u.jsx("div",{className:"mb-3 rounded border border-amber-900/40 bg-amber-950/15 px-3 py-2 text-[11px] text-amber-100/85",children:N.unavailableReason}),E?u.jsxs("div",{className:"space-y-3",children:[u.jsxs("div",{className:"flex items-center justify-between text-[11px] text-neutral-500",children:[u.jsx("span",{title:"Full WAV · overall source view. Drag its range to choose which part is magnified below. The lower loop mask remains independent.",children:"Entire File"}),u.jsxs("span",{style:{marginLeft:10},children:["· ",E.label," · ",E.durationSec.toFixed(2),"s"]}),u.jsx("span",{"data-xwe-launch-slot":"true",className:"xwe-launch-slot"}),__sourceOptions]}),u.jsx(__XenSongPartsStrip,{source:E,selection:F,onSelectPart:__selectSongPart,onPatch:__p=>{__pushMaskUndoH();i(__p)},onReorderParts:__songPartsReorder,onDuplicatePart:__songPartsDuplicate,onDeletePart:__songPartsDelete,onUndoReorder:__songPartsUndo,canUndoReorder:__songPartsCanUndo,onCue:sec=>{const fr=F?.fineLoopRange;if(!fr||!__xenPreviewCue.inside(sec,fr))return false;__xenPreviewCue.set(sec);if(_)Q(sec);return true}}),u.jsx("canvas",{ref:ce,width:1200,height:102,title:"Full WAV / source overview: click anywhere to play immediately from that position; drag the blue mask to zoom or pan the lower view without changing the loop selection.",className:"w-full border border-neutral-800 bg-black",style:{cursor:Re},onPointerMove:xe,onPointerLeave:Ie,onPointerDown:Ne}),u.jsxs("div",{className:"grid gap-3 md:grid-cols-[11rem_11rem_minmax(0,1fr)]",children:[u.jsxs("div",{children:[u.jsx("div",{className:"uppercase tracking-[0.2em] text-neutral-500",children:"Viewport"}),u.jsx("div",{className:"mt-1 rounded border border-neutral-800 bg-neutral-900/60 px-2 py-1 text-neutral-100",children:ut})]}),u.jsxs("div",{children:[u.jsx("div",{className:"uppercase tracking-[0.2em] text-neutral-500",children:"Fine Selection"}),u.jsx("div",{className:"mt-1 rounded border border-neutral-800 bg-neutral-900/60 px-2 py-1 text-neutral-100",children:at})]}),u.jsx("div",{className:"rounded border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-[11px] text-neutral-400",children:"The upper mask only determines what is magnified below. The lower mask is the actual loop used for preview, repair, raw sending, and transfer into the spectral Forge-3 workspace."})]}),u.jsxs("div",{className:"flex items-center justify-between text-[11px] text-neutral-500",title:"Independent Loop Mask: selects the actual loop for preview, repair, Raw Audio export and Forge transfer. The upper range only changes its visible context. "+Te.text,children:[u.jsx("span",{children:"Loop Mask"}),u.jsxs("span",{className:"xsp-loopmask-right",children:[u.jsx("span",{"data-xwe-spectral-tools-slot":"true",className:"xsp-tools-slot"}),u.jsx("span",{title:Te.text,children:Te.text.startsWith("No fine")?Te.text:"ⓘ"})]})]}),u.jsx("canvas",{ref:ge,width:1200,height:124,"aria-label":"Loop Mask (working area)",className:"w-full border border-neutral-800 bg-black",style:{cursor:se},onPointerMove:Be,onPointerLeave:Qe,onPointerDown:Ue}),u.jsx(__XenWaveTaktometer,{visible:Ae.hasActiveMask,onListen:()=>{if(!_)X();return true},canvasRef:Ce,meta:s,onPatch:__p=>{__pushMaskUndoH();i(__p)},disabled:!E,source:E,selection:F,onApplyRange:__applyMeterRange,onSeek:fraction=>{const vp=F?.detailViewport;if(!vp)return false;const sec=vp.startSec+fraction*vp.durationSec,ed=globalThis.__XenWaveUIW01?.getEditor(ge.current);if(ed?.goldenMoveArmed)return false;const projDoc=ed?.overlay?(ed.activeWorkspace==='scratch'?ed.projectContext?.doc:ed.doc):null;const edOpen=!!projDoc;const activeMask=edOpen?(projDoc.selection.end>projDoc.selection.start?{startSec:projDoc.selection.start/projDoc.sampleRate,durationSec:(projDoc.selection.end-projDoc.selection.start)/projDoc.sampleRate}:null):(F?.fineLoopRange&&F.fineLoopRange.durationSec>0?F.fineLoopRange:null);const inMask=!!(activeMask&&__xenPreviewCue.inside(sec,activeMask));if(ed?.audioNode&&ed.seekToSec){if(ed.activeWorkspace==='scratch')ed.changeWorkspace?.('project');return ed.seekToSec(sec)}if(_){if(inMask){Q(sec,activeMask);return true}if(edOpen&&ed.playFromSec)return ed.playFromSec(sec);__playOverviewFrom(sec);return true}/* TAKT-PLAY-01: clean left-click (mouse-up without drag) starts playback immediately from the clicked point */if(edOpen){if(ed.activeWorkspace==='scratch')ed.changeWorkspace?.('project');if(inMask){void ed.preview('document',{from:Math.round(sec*projDoc.sampleRate),to:projDoc.selection.end});return true}return !!ed.playFromSec?.(sec)}if(inMask){Q(sec,activeMask);return true}__playOverviewFrom(sec);return true}}),u.jsx("div",{"data-xwe-inline-slot":"true",className:"xwe-inline-mount"}),u.jsx(__XenWaveNativeMorph,{detailRef:ge}),u.jsx(__XenWaveOfflineEQPortal,{detailRef:ge}),controlsPortalTarget?ao.createPortal(__forgeSharedControls,controlsPortalTarget):__forgeSharedControls]}):u.jsx(__XenForgeNoAudioP32,{onImport:rt,disabled:T||__micBusy||__carrierBusy||!N?.canImportFile,controls:__forgeSharedControls,controlsPortalTarget,waveFirst})]})}
function kGe({ready:e,selected:t=!1,phase:n,error:r,progress:a=0,prepared:o=!1,onPreview:i}){const s=P.useId(),l=n==="playing"||n==="rendering",c=!!i&&(e||l),d=n==="rendering"?"Cancel":n==="playing"?"Stop":e?n==="error"?"Listen Again":"Listen":"locked",p=n==="rendering"?`Rendering sound body … ${Math.round(Math.max(0,Math.min(1,a))*100)}%`:n==="playing"?"Donor timbre in your figure":e?o?"Calculated · ready to play":"Timbre Model · Ready":"Select audio and choose “Extract Timbre”.";return u.jsxs("div",{className:"space-y-1",children:[u.jsx("button",{type:"button",disabled:!c,onClick:()=>{c&&i?.()},className:`min-h-11 w-full rounded-lg border px-2 py-2 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-300 disabled:opacity-50 disabled:cursor-not-allowed ${l||t?"border-violet-400 bg-violet-950 text-violet-100":e?"border-violet-700 bg-violet-950/30 text-violet-100 hover:bg-violet-950/60":"border-neutral-700 bg-gray-900/80 text-gray-300"}`,title:r||(!e&&!l?"Extract timbre first":p),"aria-pressed":l||t,"aria-describedby":s,"aria-label":`Donor: ${d}`,"data-spectral-forge-donor-hearing":"true",children:u.jsxs("span",{className:"flex items-center justify-between gap-2",children:[u.jsxs("span",{className:"flex items-center gap-2",children:[u.jsx("span",{"aria-hidden":"true",className:"rounded border border-violet-700 px-1.5 py-0.5 text-[10px]",children:"D"}),u.jsx("span",{className:"text-[11px] font-semibold",children:"Donor"})]}),u.jsx("span",{className:"text-[10px]",children:d})]})}),u.jsx("p",{id:s,role:"status",className:"px-1 text-[10px] leading-relaxed text-neutral-400",children:p}),r&&u.jsx("div",{role:"alert",className:"rounded border border-amber-800 bg-amber-950/30 px-2 py-1 text-[11px] text-amber-100",children:r})]})}
function __F33BaseProof({ready:e,active:t,similarity:n,eventCount:r,onSelect:a,registerPolicy:o="resonance",registerAvailable:i=!1,onRegisterPolicy:s,renderMethod:l="spectral",hybridAvailable:c=!1,onRenderMethod:d}){const p=[["original","Original Body","Analyzed sound body from the donor mask; listen to the entire mask using Listen to Donor Sample"],["reconstruction","Model","Reconstruction without Carrier"],["transposed","+7","Reconstruction seven semitones higher"],["carrier","Figure","Donor body in the painted figure"]];return u.jsxs("div",{className:"mt-2 rounded border border-violet-900/60 bg-black/25 p-2","aria-label":"Donor-Vergleichsstrecke",children:[u.jsxs("div",{className:"flex items-center justify-between gap-2 text-[10px] text-neutral-400",children:[u.jsx("span",{children:"Original Body → Model → +7 → Figure"}),l==="spectral"&&Number.isFinite(n)?u.jsxs("span",{title:"Spectral similarity between original and model; not an assessment of recognizability",children:["Spectral: ",Math.round((n??0)*100),"%"]}):null]}),u.jsx("div",{className:"mt-1 grid grid-cols-4 gap-1",children:p.map(([f,b,g])=>u.jsx("button",{type:"button",disabled:!e||!a,"aria-pressed":t===f,title:g,onClick:()=>a?.(f),className:`min-h-8 rounded border px-1 text-[10px] ${t===f?"border-violet-300 bg-violet-800 text-white":"border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-violet-600"} disabled:cursor-not-allowed disabled:opacity-40`,children:b},f))}),(r??0)>1?u.jsxs("div",{className:"mt-1 text-[10px] text-amber-200",children:["Strongest of ",r," sound bodies used"]}):null,(!c?u.jsx("span",{className:"mt-1 block text-amber-200",children:"When selecting a listening mode, the donor is prepared from the lower mask or the most recent library selection."}):null),i&&s?u.jsxs("label",{className:"mt-2 block text-[10px] text-neutral-400",children:["Register",u.jsxs("select",{"aria-label":"Donor-Register",value:o,disabled:!e,onChange:f=>s(f.target.value),className:"mt-1 w-full min-w-0 rounded border border-neutral-700 bg-neutral-900 px-1 py-1 text-neutral-200",children:[u.jsx("option",{value:"resonance",children:"Hold resonances"}),u.jsx("option",{value:"partials",children:"Include overtones"})]})]}):null]})}
function PGe(props){const session=P.useSyncExternalStore(__F352Session.subscribe,__F352Session.getSnapshot,__F352Session.getSnapshot),workbench=P.useSyncExternalStore(__F341Workbench.subscribe,__F341Workbench.getSnapshot,__F341Workbench.getSnapshot),runtime=cU();return (workbench.config.params.materialPilot)&&runtime.selected?u.jsx(__F352ResultPanel,{}):__F33BaseProof(props);}
function NGe(e,t){return t!==e?"bg-gray-800 text-gray-400 hover:bg-gray-700":e==="granular"?"bg-cyan-700 text-white ring-1 ring-cyan-400":"bg-green-700 text-white"}
function OGe({expanded:e,onToggle:t,synthMode:n,setSynthMode:r,showGrainLayer:a,setShowGrainLayer:o}){const i=s=>{r(s),xt.invalidateBuffer()};return u.jsxs("div",{className:"p-2 border-b border-gray-800","data-spectral-forge-legacy-renderer-surface":"true","data-spectral-forge-direct-renderer-reference-surface":"true",children:[u.jsxs("button",{onClick:t,className:"text-gray-500 font-semibold mb-1.5 w-full text-left flex items-center gap-1",children:[u.jsx("span",{className:`transition-transform ${e?"rotate-90":""}`,children:"▶"}),"⚙️ Direct Renderer (Reference)"]}),e&&u.jsxs("div",{className:"flex flex-col gap-2",children:[u.jsx("div",{className:"rounded bg-gray-800/50 p-1.5 text-[10px] leading-relaxed text-gray-500",children:BGe}),u.jsx("div",{className:"flex flex-col gap-1",children:DGe.map(s=>u.jsxs("button",{onClick:()=>i(s.id),className:`h-8 rounded text-xs font-medium transition-colors flex items-center justify-between px-2 ${NGe(s.id,n)}`,children:[u.jsx("span",{children:s.label}),u.jsx("span",{className:"text-[10px] opacity-60",children:s.desc})]},s.id))}),u.jsxs("div",{className:"mt-2",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer",children:[u.jsx("input",{type:"checkbox",checked:a,onChange:s=>o(s.target.checked),className:"accent-cyan-500"}),u.jsx("span",{className:"text-gray-400",children:"🌾 Show Granulation Layer"})]}),(a||n==="granular")&&u.jsxs("div",{className:"mt-1.5 text-[10px] text-gray-500 leading-relaxed bg-gray-800/50 p-1.5 rounded",children:[u.jsxs("div",{className:"flex items-center gap-1.5 mb-0.5",children:[u.jsx("span",{className:"w-3 h-3 rounded-full bg-red-500 inline-block"}),u.jsx("span",{children:"Short = Noise/Clicks"})]}),u.jsxs("div",{className:"flex items-center gap-1.5 mb-0.5",children:[u.jsx("span",{className:"w-3 h-3 rounded-full bg-gray-400 inline-block"}),u.jsx("span",{children:"Medium = Texture"})]}),u.jsxs("div",{className:"flex items-center gap-1.5",children:[u.jsx("span",{className:"w-3 h-3 rounded-full bg-cyan-400 inline-block"}),u.jsx("span",{children:"Lang = Tonal/Smooth"})]})]})]})]})]})}
function Y_(e){return{cacheKey:e.cacheKey,rendered:e.rendered,machineId:e.machineId}}
function _Ge(e){return Ti({version:"basis-hearing-stable-request-v1",optionId:e.option.id,machineId:e.option.machineId,harmonicXploreProfileId:e.option.harmonicXploreProfileId??null,spectralSignature:ER(e.snapshot),synthMode:e.snapshot.synthMode,waveformMix:e.snapshot.waveformMix,bars:e.snapshot.materialExport.bars,selection:zGe(e.selection,e.option.machineId),synthLab:jGe(e.synthLab),harmonicXplore:$je(e.harmonicXplore),previewBpm:Math.round(e.previewBpm*10),previewGain:Math.round(e.previewGain*1e4),previewPitchSemitones:Math.round(e.previewPitchSemitones*100)})}
function zGe(e,t){const n=e;return{machineId:n?.machineId??t,bodySourceMode:n?.bodySourceMode??null,presetId:n?.presetId??null,paramsPatch:n?.paramsPatch??{}}}
function jGe(e){const t=e;return{presetId:t?.presetId??null,paramsPatch:t?.paramsPatch??{}}}
function HGe(e){const t=e.audition.optionId===e.optionId?e.audition:null,n=e.chosenOptionId?e.chosenOptionId===e.optionId:e.activeBySelection,r=t?.phase==="preparing",a=r?"loading":t?.phase==="playing"?"spielt":t?.phase==="ready"?"ready":t?.phase==="error"?"Error":n?"selected":"Play";return{visuallyActive:n,pending:r,statusLabel:a,progressPercent:t?String(Math.round(t.progress*100)):"",phase:t?.phase??"idle"}}
function gp(e){switch(e.session.type){case"progress":e.previewSessionDriver.reportProgress(e.previewRequest,e.session.progress);break;case"ready":e.previewSessionDriver.markReady(e.previewRequest,e.session.cacheHit);break;case"playing":e.previewSessionDriver.markPlaying(e.previewRequest);break;case"play-ended":e.previewSessionDriver.markPlayEnded(e.previewRequest);break;case"error":e.previewSessionDriver.markError(e.previewRequest,e.session.message);break}e.setBasisHearingAudition(e.ui)}
function VGe(){const e=pe(T=>T.carrierIntegralSelection),t=pe(T=>T.setCarrierIntegralSelection),n=pe(T=>T.carrierIntegralSynthLab),r=pe(T=>T.carrierIntegralHarmonicXplore),a=pe(T=>T.setCarrierIntegralHarmonicXplore),o=pe(T=>T.materialExport),s=pe(T=>T.synthMode),l=pe(T=>T.waveformMix),c=pe(T=>T.setBasisHearingTransportBridge),d=pe(T=>T.createProjectSnapshot),p=pe(T=>T.setIsPlaying),f=pe(T=>T.setPlayheadPosition),b=pe(T=>T.setShowPlayheadMarker),[g,y]=P.useState(null),[x,A]=P.useState({optionId:null,phase:"idle",progress:0,cacheHit:null}),M=$K(),{beginGeneration:v,getOrStartInflight:w,getPreparedEntry:R,isCurrentGeneration:k,previewSessionDriver:I,rememberPreparedEntry:E}=M,F=e.machineId,L=P.useCallback(T=>{Vt.selectCarrier();const _=v(),G=T.harmonicXploreProfileId?{profileId:T.harmonicXploreProfileId,source:"user"}:null,j=G?tU(r,G):r,N=$Q(e,{machineId:T.machineId,source:"user"}),V={...d(),carrierIntegralSelection:N,carrierIntegralSynthLab:n,carrierIntegralHarmonicXplore:j},U={snapshot:V,machineId:T.machineId,selection:N,synthLab:n,harmonicXplore:j,previewBpm:o.bpm,previewGain:1,previewPitchSemitones:__f3565PitchSemis(),loopPreview:!!o.loopPreview},H=_Ge({option:T,snapshot:V,selection:N,synthLab:n,harmonicXplore:j,previewBpm:o.bpm,previewGain:1,previewPitchSemitones:__f3565PitchSemis()}),q=KK({routeKind:"basis-hearing",renderVersion:pe.getState().renderVersion,synthMode:s,waveformMix:l,machineId:T.machineId,carrierIntegralSource:N.source,carrierIntegralPreset:N.presetId,carrierIntegralBodySource:N.bodySourceMode,carrierIntegralParams:N.paramsPatch,synthLab:n,harmonicXplore:j,bars:o.bars,bpm:o.bpm,beatsPerBar:o.beatsPerBar}),K=R(H),Y=n0({identity:{requestKey:H,routeKind:"basis-hearing"},reason:K?"prepared-cache-reuse":"basis-hearing-click",loopPreview:U.loopPreview});I.schedule(Y),y(T.id),G&&a(G),t({machineId:T.machineId,source:"user"}),xt.stop(),p(!1),b(!1),f(0),A({optionId:T.id,phase:K?"ready":"preparing",progress:K?1:.035,cacheHit:K?!0:null}),c({requestKey:q,optionId:T.id,machineId:T.machineId,phase:K?"ready":"preparing",progress:K?1:.035,loopPreview:U.loopPreview,updatedAt:Date.now()});const J=()=>k(_)&&I.isCurrentRequest(Y),Z=Q=>J()?(p(!0),b(!0),f(0),c({requestKey:q,optionId:T.id,machineId:T.machineId,phase:"playing",progress:1,loopPreview:U.loopPreview,updatedAt:Date.now()}),gp({previewSessionDriver:I,previewRequest:Y,setBasisHearingAudition:A,session:{type:"playing"},ui:{optionId:T.id,phase:"playing",progress:1,cacheHit:Q??!0}}),_B({...U,onAudioPosition:ne=>{J()&&f(ne)},onAudioEnd:()=>{J()&&(p(!1),b(!1),f(0),c({requestKey:q,optionId:T.id,machineId:T.machineId,phase:"ready",progress:1,loopPreview:U.loopPreview,updatedAt:Date.now()}),gp({previewSessionDriver:I,previewRequest:Y,setBasisHearingAudition:A,session:{type:"play-ended"},ui:{optionId:T.id,phase:"ready",progress:1,cacheHit:!0}}))}}).then(ne=>({...ne,cacheHit:ne.cacheHit??Q??void 0}))):Promise.resolve({played:!1,reason:"basis hearing request is stale before playback start",machineId:T.machineId,cacheHit:Q??void 0});(K?Promise.resolve({warmed:!0,cacheHit:!0,cacheKey:K.cacheKey,rendered:!1,reason:"Basis-Hearing prepared cache reused",machineId:T.machineId}):w(H,()=>EK({...U,onRenderProgress:Q=>{if(!J())return;const ne=Math.max(.035,Math.min(1,Q));gp({previewSessionDriver:I,previewRequest:Y,setBasisHearingAudition:A,session:{type:"progress",progress:ne},ui:ee=>ee.optionId===T.id?{...ee,phase:"preparing",progress:ne}:ee}),c({requestKey:q,optionId:T.id,machineId:T.machineId,phase:"preparing",progress:ne,loopPreview:U.loopPreview,updatedAt:Date.now()})}}).then(Q=>(E(H,Y_(Q)),Q)),()=>{I.beginPrewarm(Y)})).then(Q=>!J()||(E(H,Y_(Q)),gp({previewSessionDriver:I,previewRequest:Y,setBasisHearingAudition:A,session:{type:"ready",cacheHit:Q.cacheHit||!!K},ui:{optionId:T.id,phase:"ready",progress:1,cacheHit:Q.cacheHit||!!K}}),c({requestKey:q,optionId:T.id,machineId:T.machineId,phase:"ready",progress:1,loopPreview:U.loopPreview,updatedAt:Date.now()}),!I.canPlay(Y))?null:Z(Q.cacheHit||!!K)).then(Q=>{if(!(!Q||!J())){if(!Q.played){p(!1),b(!1),f(0),gp({previewSessionDriver:I,previewRequest:Y,setBasisHearingAudition:A,session:{type:"error",message:Q.reason||"basis hearing preview did not play"},ui:{optionId:T.id,phase:"error",progress:0,cacheHit:Q.cacheHit??null}}),c({requestKey:q,optionId:T.id,machineId:T.machineId,phase:"error",progress:0,loopPreview:U.loopPreview,updatedAt:Date.now()});return}p(!0),b(!0),c({requestKey:q,optionId:T.id,machineId:T.machineId,phase:"playing",progress:1,loopPreview:U.loopPreview,updatedAt:Date.now()}),gp({previewSessionDriver:I,previewRequest:Y,setBasisHearingAudition:A,session:{type:"playing"},ui:{optionId:T.id,phase:"playing",progress:1,cacheHit:Q.cacheHit??!0}})}}).catch(Q=>{if(!J())return;const ne=Q instanceof Error?Q.message:String(Q);console.error("[xensonar][spectralforge][basis-hearing-preview]",Q),p(!1),b(!1),f(0),gp({previewSessionDriver:I,previewRequest:Y,setBasisHearingAudition:A,session:{type:"error",message:ne},ui:{optionId:T.id,phase:"error",progress:0,cacheHit:null}}),c({requestKey:q,optionId:T.id,machineId:T.machineId,phase:"error",progress:0,loopPreview:U.loopPreview,updatedAt:Date.now()})})},[r,e,n,d,v,w,R,k,o.bars,o.bpm,o.loopPreview,s,l,I,E,a,t,c,p,f,b]),B=P.useCallback(T=>{const _=F===T.machineId&&(!T.harmonicXploreProfileId||r.profileId===T.harmonicXploreProfileId);return HGe({optionId:T.id,activeBySelection:_,chosenOptionId:g,audition:x})},[x,g,r.profileId,F]);return{cancelPendingAudition:P.useCallback((T=!0)=>{v(),T&&xt.stop(),y(null),A({optionId:null,phase:"idle",progress:0,cacheHit:null}),p(!1)},[v,p]),selectedHearingMachine:F,selectAndPreviewHearingOption:L,resolveOptionUi:B}}
function __F341BaseHearing({donorReady:e=!1,donorProofReady:t=!1,donorSelected:n=!1,donorPhase:r="idle",donorError:a,donorProgress:o=0,donorPrepared:i=!1,onDonorPreview:s,onOtherHearing:l,donorProofActive:c=null,donorSimilarity:d,donorEventCount:p,onDonorProof:f,donorRegisterPolicy:b,donorRegisterAvailable:g,onDonorRegisterPolicy:y,donorRenderMethod:x,donorHybridAvailable:A,onDonorRenderMethod:M,layout:__layout="rail",selectedPicker:__selectedPicker=null,onPickerChange:__onPickerChange=null}){const __route=P.useSyncExternalStore(__ForgeDonorRoutingF317.subscribe,__ForgeDonorRoutingF317.getSnapshot,__ForgeDonorRoutingF317.getSnapshot),__busy=__route.phase!=="idle"||r==="analyzing";const __machine=pe(se=>se.carrierIntegralSelection.machineId),v=pe(se=>se.applyHarmonizer),w=pe(se=>se.synthMode),R=pe(se=>se.setSynthMode),k=pe(se=>se.colorMapName),I=pe(se=>se.setColorMapName),E=pe(se=>se.clearCanvas),F=pe(se=>se.undo),L=pe(se=>se.redo),B=pe(se=>se.undoStack),O=pe(se=>se.redoStack),T=pe(se=>se.sourceAssetContext),_=pe(se=>se.resetForgeMainPath),G=pe(se=>se.waveformMix),j=pe(se=>se.setWaveformMix),N=pe(se=>se.showGrainLayer),W=pe(se=>se.setShowGrainLayer),[V,U]=P.useState(6),[H,q]=P.useState(.5),[K,Y]=P.useState(701.955),[__ivTxt,__setIvTxt]=P.useState("3/2"),[J,Z]=P.useState(.7),[te,X]=P.useState(5),[Q,ne]=P.useState(1.4),[ee,ie]=P.useState(3),[de,oe]=P.useState(null),[__diagOpen,__setDiagOpen]=P.useState(!1),ue=se=>oe(xe=>xe===se?null:se),__applyIvTxt=raw=>{__setIvTxt(raw);const t=String(raw??"").trim().replace(/,/g,".").replace(/\s+/g,""),m=/^(\d+(?:\.\d+)?)[/:](\d+(?:\.\d+)?)$/.exec(t);if(m){const r=Number(m[1])/Number(m[2]);if(r>0&&Number.isFinite(r)){Y(Math.max(-1200,Math.min(2400,1200*Math.log2(r))));return}}const c=Number(t.replace(/c(t|ents)?$/i,""));if(Number.isFinite(c))Y(Math.max(-1200,Math.min(2400,c)));},__pickIv=(lbl,ct)=>{__setIvTxt(lbl);Y(ct)},{cancelPendingAudition:fe,selectAndPreviewHearingOption:he,resolveOptionUi:re}=VGe();P.useEffect(()=>{r==="rendering"&&fe(!1)},[r,fe]);const le=[{type:"overtones",label:"Overtones",icon:"🔔",params:{harmonics:V,decay:H}},{type:"intervals",label:"Interval",icon:"🎼",params:{cents:K,amount:J}},{type:"inharmonic",label:"Inharmonic",icon:"🔩",params:{partials:te,spread:Q,decay:H}},{type:"spectralBlur",label:"Spectral Blur",icon:"🌫️",params:{radius:ee}}],Ae=[{id:"magma",label:"🟣 Magma"},{id:"hot",label:"🔥 Hot"},{id:"ice",label:"🧊 Ice"},{id:"phosphor",label:"💚 Phosphor"},{id:"rainbow",label:"🌈 Rainbow"}],ce=(se,xe)=>{j({[se]:xe}),xt.invalidateBuffer()},ge=se=>{j(se),xt.invalidateBuffer()},Ce=T==="forge3_main"?"Undo: Main Path":"Undo: Workbench";return __layout==="picker"?u.jsxs("div",{className:"min-w-0 flex-1",children:[u.jsxs("select",{"aria-label":"Select Listening Mode",title:"Select Listening Mode and open Synth Lab",className:"w-full min-w-0 rounded border border-fuchsia-700/60 bg-neutral-900 px-2 py-2 text-xs text-neutral-100","data-forge-hearing-picker":"true",value:(__selectedPicker==="rich-transfer"?"donor":__selectedPicker)??(n||__machine==="rich-transfer-carrier"?"donor":LGe.find(__opt=>__opt.machineId===__machine)?.id??"pure-dieter"),onChange:__ev=>{const __choice=__ev.currentTarget.value;fe();__setDiagOpen(!1);__onPickerChange?.(__choice)},children:[...LGe.filter(__opt=>!__forgeSelfMachine(__opt.machineId)).map(__opt=>u.jsx("option",{value:__opt.id,children:__opt.label},__opt.id)),u.jsx("option",{value:"donor",children:"Donor"}),...LGe.filter(__opt=>__forgeSelfMachine(__opt.machineId)&&__opt.id!=="rich-transfer").map(__opt=>u.jsx("option",{value:__opt.id,children:__opt.label},__opt.id))]})]}):u.jsxs("div",{className:__layout!=="rail"?"w-full min-w-0 bg-gray-950 flex flex-col text-xs [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-cyan-300 [&_input:focus-visible]:outline [&_input:focus-visible]:outline-cyan-300":"w-56 shrink-0 bg-gray-950 border-l border-gray-700 flex flex-col overflow-y-auto text-xs [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-cyan-300 [&_input:focus-visible]:outline [&_input:focus-visible]:outline-cyan-300","data-forge-harmonizer-layout":__layout,"aria-label":"Interpretations and Sound Design",children:[__layout!=="rail"?null:u.jsxs("div",{className:"p-2 border-b border-gray-800 flex gap-1",children:[u.jsxs("button",{onClick:F,disabled:B.length===0,className:"flex-1 h-7 rounded bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-gray-300",title:`${Ce} (Ctrl+Z)`,children:["↶ ",T==="forge3_main"?"Main Path":"Workbench"]}),u.jsx("button",{onClick:L,disabled:O.length===0,className:"flex-1 h-7 rounded bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-gray-300",title:"Redo (Ctrl+Y)",children:"↷ Redo"}),u.jsx("button",{onClick:E,className:"h-7 px-2 rounded bg-red-900/50 hover:bg-red-800 text-red-300","aria-label":"Clear Workbench",title:"Clear Workbench",children:"🗑️"}),u.jsx("button",{onClick:_,className:"h-7 px-2 rounded bg-amber-900/50 hover:bg-amber-800 text-amber-200","aria-label":"Reset Forge Main Path",title:"Reset Forge Main Path",children:"⟲"})]}),__layout!=="rail"?null:u.jsxs("div",{className:"px-2 pb-2 flex flex-wrap gap-1 border-b border-gray-800",children:[u.jsx("span",{className:"rounded border border-neutral-700 px-2 py-0.5 text-[10px] text-neutral-400",children:Ce}),u.jsxs("span",{className:"rounded border border-neutral-700 px-2 py-0.5 text-[10px] text-neutral-400",children:["Trash: ","Clear Workbench"]}),T==="forge3_main"?u.jsx("span",{className:"rounded border border-amber-500/40 px-2 py-0.5 text-[10px] text-amber-200",children:"Reset: Forge Main Path"}):null,T==="forge3_main"?u.jsx("span",{className:"rounded border border-fuchsia-500/40 px-2 py-0.5 text-[10px] text-fuchsia-300",children:"Forge Source Active"}):null]}),u.jsxs("div",{className:"p-2 border-b border-gray-800","data-spectral-forge-basis-hearing-modes":"carrier-integral",children:[u.jsx("h2",{className:"font-semibold text-fuchsia-100",children:"Interpretations"}),u.jsx("p",{className:"mt-1 text-[10px] leading-relaxed text-neutral-400",children:"One figure, different sound bodies. Tap to listen."}),u.jsx("div",{className:"mt-2 rounded-lg border border-fuchsia-900/35 bg-black/20 p-2",children:u.jsxs("div",{className:__layout==="sidebar"?"grid grid-cols-2 gap-1.5":__layout==="deck"?"grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3":"grid grid-cols-1 gap-1",children:[LGe.filter(se=>se.id!=="rich-transfer").map(se=>{const xe=mo(se.machineId),Be=l$(se.machineId),Ie=se.summary?`${se.label} · ${se.summary}`:`${xe.label} · ${xe.summary}`,{visuallyActive:Qe,pending:Ne,statusLabel:Ue,progressPercent:Ye,phase:Ve}=re(se),tt=Qe&&!n&&r!=="rendering"&&r!=="playing";return u.jsx("button",{type:"button",onClick:()=>{l?.(),he(se),__layout==="sidebar"&&window.dispatchEvent(new CustomEvent("xensonar:forge-hearing-pick"))},"aria-pressed":tt,"aria-label":`${se.label}: ${Ue}`,className:`min-h-10 rounded-lg border px-2 py-2 text-left transition ${tt?Be.active:"border-neutral-800 bg-gray-900/80 text-gray-300 hover:border-neutral-500/70 hover:bg-gray-800/70"} ${Ne?"ring-1 ring-lime-300/45":""}`,title:Ie,"data-spectral-forge-basis-hearing-mode":se.machineId,"data-spectral-forge-basis-hearing-option":se.id,"data-spectral-forge-basis-hearing-profile":se.harmonicXploreProfileId??"","data-spectral-forge-basis-hearing-active":tt?"true":"false","data-spectral-forge-basis-hearing-phase":Ve,"data-spectral-forge-basis-hearing-progress":Ye,"data-spectral-forge-basis-hearing-click-previews":"true",children:u.jsxs("div",{className:"flex items-center justify-between gap-2",children:[u.jsxs("span",{className:"flex items-center gap-2",children:[u.jsx("span",{className:`rounded border px-1.5 py-0.5 text-[10px] ${Be.chip}`,children:Be.glyph}),u.jsx("span",{className:"text-[11px] font-semibold text-neutral-100",children:se.label})]}),u.jsx("span",{className:`text-[10px] ${Ne?"text-lime-200":"text-neutral-500"}`,children:Ue})]})},se.id)}),u.jsx(kGe,{ready:e,selected:n,phase:r,error:a,progress:o,prepared:i,onPreview:s?()=>{r!=="playing"&&r!=="rendering"&&fe(),s()}:void 0}),u.jsx(PGe,{ready:t&&!__busy,active:c,similarity:d,eventCount:p,renderMethod:x,hybridAvailable:A,onRenderMethod:M?se=>{fe(),M(se)}:void 0,registerPolicy:b,registerAvailable:g,onRegisterPolicy:y?se=>{fe(),y(se)}:void 0,onSelect:f?se=>{r!=="playing"&&r!=="rendering"&&fe(),f(se)}:void 0})]})})]}),(__layout==="sidebar"?u.jsxs("details",{className:"border-t border-neutral-800 px-2 py-2",children:[u.jsx("summary",{className:"cursor-pointer text-[11px] text-neutral-400",children:"Additional Listening Parameters"}),u.jsxs("div",{className:"p-2 border-b border-gray-800",children:[u.jsxs("button",{onClick:()=>ue("waveform"),"aria-expanded":de==="waveform",className:"text-gray-500 font-semibold mb-1.5 w-full text-left flex items-center gap-1",children:[u.jsx("span",{className:`transition-transform ${de==="waveform"?"rotate-90":""}`,children:"▶"}),"🔊 Waveform"]}),de==="waveform"&&u.jsxs("div",{className:"flex flex-col gap-2 mt-2",children:[u.jsx("div",{className:"flex flex-wrap gap-1",children:qGe.map((se,xe)=>u.jsx("button",{onClick:()=>ge(se.mix),className:"h-6 px-1.5 rounded bg-gray-800 hover:bg-gray-700 text-gray-400 text-[10px]",title:se.label,children:se.label},xe))}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-12",children:"Sine"}),u.jsx("input",{type:"range",min:0,max:1,step:.05,value:G.sine,onChange:se=>ce("sine",Number(se.target.value)),className:"flex-1 accent-blue-400",...gA}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(G.sine*100).toFixed(0),"%"]})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-12",children:"Saw"}),u.jsx("input",{type:"range",min:0,max:1,step:.05,value:G.sawtooth,onChange:se=>ce("sawtooth",Number(se.target.value)),className:"flex-1 accent-orange-400",...gA}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(G.sawtooth*100).toFixed(0),"%"]})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-12",children:"Square"}),u.jsx("input",{type:"range",min:0,max:1,step:.05,value:G.square,onChange:se=>ce("square",Number(se.target.value)),className:"flex-1 accent-green-400",...gA}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(G.square*100).toFixed(0),"%"]})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-12",children:"Triangle"}),u.jsx("input",{type:"range",min:0,max:1,step:.05,value:G.triangle,onChange:se=>ce("triangle",Number(se.target.value)),className:"flex-1 accent-pink-400",...gA}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(G.triangle*100).toFixed(0),"%"]})]})]})]}),u.jsx(OGe,{expanded:de==="legacy-renderer",onToggle:()=>ue("legacy-renderer"),synthMode:w,setSynthMode:R,showGrainLayer:N,setShowGrainLayer:W}),u.jsxs("div",{className:"p-2 border-b border-gray-800",children:[u.jsx("div",{className:"text-gray-500 font-semibold mb-1.5",children:"🎨 Color Palette"}),u.jsx(__ForgeVisualKey,{colorMapName:k,showGrain:N,onGrain:W}),u.jsx("div",{className:__layout==="sidebar"?"grid grid-cols-2 gap-1":__layout==="deck"?"grid grid-cols-2 gap-1 sm:grid-cols-5":"flex flex-col gap-1",children:Ae.map(se=>u.jsx("button",{onClick:()=>I(se.id),"aria-pressed":k===se.id,className:`h-6 rounded text-left px-2 transition-colors
                ${k===se.id?"bg-purple-700 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`,children:se.label},se.id))})]}),u.jsxs("div",{className:"p-2 border-b border-gray-800",children:[u.jsxs("button",{onClick:()=>ue("harmonizer"),"aria-expanded":de==="harmonizer",className:"text-gray-500 font-semibold mb-1.5 w-full text-left flex items-center gap-1",children:[u.jsx("span",{className:`transition-transform ${de==="harmonizer"?"rotate-90":""}`,children:"▶"}),"🎵 Material Operators"]}),de==="harmonizer"&&u.jsx("div",{className:"flex flex-col gap-2 mt-2",children:le.map(se=>u.jsxs("div",{className:"bg-gray-800/50 rounded p-2",children:[u.jsxs("button",{onClick:()=>v(se.type,se.params),className:"w-full h-7 rounded bg-amber-700 hover:bg-amber-600 text-white text-xs font-medium mb-1.5 flex items-center justify-center gap-1",children:[se.icon," ",se.label," Apply"]}),se.type==="overtones"&&u.jsxs("div",{className:"flex flex-col gap-1",children:[u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Count"}),u.jsx("input",{type:"range",min:1,max:16,value:V,onChange:xe=>U(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-5 text-gray-400 font-mono text-right",children:V})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Decay"}),u.jsx("input",{type:"range",min:.1,max:.95,step:.05,value:H,onChange:xe=>q(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(H*100).toFixed(0),"%"]})]})]}),se.type==="intervals"&&u.jsxs("div",{className:"flex flex-col gap-1",children:[u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Cents"}),u.jsx("input",{type:"range",min:-1200,max:2400,step:1,value:Math.round(K),onChange:xe=>{const c=Number(xe.target.value);Y(c);__setIvTxt((c>=0?"+":"")+c+"c")},className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-12 text-gray-400 font-mono text-right",children:(K>=0?"+":"")+Math.round(K)+"c"})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Ratio/ct"}),u.jsx("input",{type:"text",value:__ivTxt,onChange:xe=>__applyIvTxt(xe.target.value),placeholder:"3/2, 11/8, -500c","aria-label":"Interval ratio or cents",className:"flex-1 min-w-0 rounded border border-gray-700 bg-gray-900 px-1.5 py-0.5 text-[10px] font-mono text-amber-200"})]}),u.jsx("div",{className:"flex flex-wrap gap-1",children:[["9/8",203.91],["5/4",386.314],["4/3",498.045],["11/8",551.318],["3/2",701.955],["7/4",968.826],["2/1",1200]].map(([lbl,ct])=>u.jsx("button",{type:"button",onClick:()=>__pickIv(lbl,ct),className:"rounded border border-gray-700 bg-gray-900 px-1 py-0.5 text-[9px] font-mono text-amber-200 hover:border-amber-500",children:lbl},lbl))}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Strength"}),u.jsx("input",{type:"range",min:.1,max:1,step:.05,value:J,onChange:xe=>Z(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(J*100).toFixed(0),"%"]})]})]}),se.type==="inharmonic"&&u.jsxs("div",{className:"flex flex-col gap-1",children:[u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Partials"}),u.jsx("input",{type:"range",min:2,max:12,value:te,onChange:xe=>X(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-5 text-gray-400 font-mono text-right",children:te})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Spread"}),u.jsx("input",{type:"range",min:1.05,max:2.5,step:.05,value:Q,onChange:xe=>ne(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-8 text-gray-400 font-mono text-right",children:Q.toFixed(2)})]})]}),se.type==="spectralBlur"&&u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Radius"}),u.jsx("input",{type:"range",min:1,max:10,value:ee,onChange:xe=>ie(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-5 text-gray-400 font-mono text-right",children:ee})]})]},se.type))})]}),(__layout!=="rail"?u.jsxs("details",{className:"border-t border-neutral-800 px-3 py-2 text-[10px] text-gray-500",children:[u.jsx("summary",{className:"cursor-pointer select-none",children:"Show keyboard shortcuts"}),u.jsxs("div",{className:"p-2 text-[10px] text-gray-600 leading-relaxed",children:[u.jsx("div",{className:"font-semibold text-gray-500 mb-1",children:"⌨️ Shortcuts"}),u.jsx("div",{children:"B/H/L/A/N/S/F/T/M = tools"}),u.jsx("div",{children:"X = Eraser Mode"}),u.jsx("div",{children:"T + right-click = Stamp Presets"}),u.jsx("div",{children:"Arrow keys = stretch stamp X/Y"}),u.jsx("div",{children:"Q / E = rotate stamp"}),u.jsx("div",{children:"G = toggle grain layer"}),u.jsx("div",{children:"Mouse wheel = zoom"}),u.jsx("div",{children:"Shift+wheel = Y-only zoom"}),u.jsx("div",{children:"Alt+Drag = Pan"}),u.jsx("div",{children:"Double-click = preview"}),u.jsx("div",{children:"Ctrl+Z / Ctrl+Y = Undo/Redo"}),u.jsx("div",{children:"Space = Play/Stop"}),u.jsx("div",{children:"Right-click = cancel"})]})]}):u.jsxs("div",{className:"p-2 text-[10px] text-gray-600 leading-relaxed",children:[u.jsx("div",{className:"font-semibold text-gray-500 mb-1",children:"⌨️ Shortcuts"}),u.jsx("div",{children:"B/H/L/A/N/S/F/T/M = tools"}),u.jsx("div",{children:"X = Eraser Mode"}),u.jsx("div",{children:"T + right-click = Stamp Presets"}),u.jsx("div",{children:"Arrow keys = stretch stamp X/Y"}),u.jsx("div",{children:"Q / E = rotate stamp"}),u.jsx("div",{children:"G = toggle grain layer"}),u.jsx("div",{children:"Mouse wheel = zoom"}),u.jsx("div",{children:"Shift+wheel = Y-only zoom"}),u.jsx("div",{children:"Alt+Drag = Pan"}),u.jsx("div",{children:"Double-click = preview"}),u.jsx("div",{children:"Ctrl+Z / Ctrl+Y = Undo/Redo"}),u.jsx("div",{children:"Space = Play/Stop"}),u.jsx("div",{children:"Right-click = cancel"})]}))]}):u.jsxs(u.Fragment,{children:[u.jsxs("div",{className:"p-2 border-b border-gray-800",children:[u.jsxs("button",{onClick:()=>ue("waveform"),"aria-expanded":de==="waveform",className:"text-gray-500 font-semibold mb-1.5 w-full text-left flex items-center gap-1",children:[u.jsx("span",{className:`transition-transform ${de==="waveform"?"rotate-90":""}`,children:"▶"}),"🔊 Waveform"]}),de==="waveform"&&u.jsxs("div",{className:"flex flex-col gap-2 mt-2",children:[u.jsx("div",{className:"flex flex-wrap gap-1",children:qGe.map((se,xe)=>u.jsx("button",{onClick:()=>ge(se.mix),className:"h-6 px-1.5 rounded bg-gray-800 hover:bg-gray-700 text-gray-400 text-[10px]",title:se.label,children:se.label},xe))}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-12",children:"Sine"}),u.jsx("input",{type:"range",min:0,max:1,step:.05,value:G.sine,onChange:se=>ce("sine",Number(se.target.value)),className:"flex-1 accent-blue-400",...gA}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(G.sine*100).toFixed(0),"%"]})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-12",children:"Saw"}),u.jsx("input",{type:"range",min:0,max:1,step:.05,value:G.sawtooth,onChange:se=>ce("sawtooth",Number(se.target.value)),className:"flex-1 accent-orange-400",...gA}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(G.sawtooth*100).toFixed(0),"%"]})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-12",children:"Square"}),u.jsx("input",{type:"range",min:0,max:1,step:.05,value:G.square,onChange:se=>ce("square",Number(se.target.value)),className:"flex-1 accent-green-400",...gA}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(G.square*100).toFixed(0),"%"]})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-12",children:"Triangle"}),u.jsx("input",{type:"range",min:0,max:1,step:.05,value:G.triangle,onChange:se=>ce("triangle",Number(se.target.value)),className:"flex-1 accent-pink-400",...gA}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(G.triangle*100).toFixed(0),"%"]})]})]})]}),u.jsx(OGe,{expanded:de==="legacy-renderer",onToggle:()=>ue("legacy-renderer"),synthMode:w,setSynthMode:R,showGrainLayer:N,setShowGrainLayer:W}),u.jsxs("div",{className:"p-2 border-b border-gray-800",children:[u.jsx("div",{className:"text-gray-500 font-semibold mb-1.5",children:"🎨 Color Palette"}),u.jsx(__ForgeVisualKey,{colorMapName:k,showGrain:N,onGrain:W}),u.jsx("div",{className:__layout==="sidebar"?"grid grid-cols-2 gap-1":__layout==="deck"?"grid grid-cols-2 gap-1 sm:grid-cols-5":"flex flex-col gap-1",children:Ae.map(se=>u.jsx("button",{onClick:()=>I(se.id),"aria-pressed":k===se.id,className:`h-6 rounded text-left px-2 transition-colors
                ${k===se.id?"bg-purple-700 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`,children:se.label},se.id))})]}),u.jsxs("div",{className:"p-2 border-b border-gray-800",children:[u.jsxs("button",{onClick:()=>ue("harmonizer"),"aria-expanded":de==="harmonizer",className:"text-gray-500 font-semibold mb-1.5 w-full text-left flex items-center gap-1",children:[u.jsx("span",{className:`transition-transform ${de==="harmonizer"?"rotate-90":""}`,children:"▶"}),"🎵 Material Operators"]}),de==="harmonizer"&&u.jsx("div",{className:"flex flex-col gap-2 mt-2",children:le.map(se=>u.jsxs("div",{className:"bg-gray-800/50 rounded p-2",children:[u.jsxs("button",{onClick:()=>v(se.type,se.params),className:"w-full h-7 rounded bg-amber-700 hover:bg-amber-600 text-white text-xs font-medium mb-1.5 flex items-center justify-center gap-1",children:[se.icon," ",se.label," Apply"]}),se.type==="overtones"&&u.jsxs("div",{className:"flex flex-col gap-1",children:[u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Count"}),u.jsx("input",{type:"range",min:1,max:16,value:V,onChange:xe=>U(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-5 text-gray-400 font-mono text-right",children:V})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Decay"}),u.jsx("input",{type:"range",min:.1,max:.95,step:.05,value:H,onChange:xe=>q(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(H*100).toFixed(0),"%"]})]})]}),se.type==="intervals"&&u.jsxs("div",{className:"flex flex-col gap-1",children:[u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Cents"}),u.jsx("input",{type:"range",min:-1200,max:2400,step:1,value:Math.round(K),onChange:xe=>{const c=Number(xe.target.value);Y(c);__setIvTxt((c>=0?"+":"")+c+"c")},className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-12 text-gray-400 font-mono text-right",children:(K>=0?"+":"")+Math.round(K)+"c"})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Ratio/ct"}),u.jsx("input",{type:"text",value:__ivTxt,onChange:xe=>__applyIvTxt(xe.target.value),placeholder:"3/2, 11/8, -500c","aria-label":"Interval ratio or cents",className:"flex-1 min-w-0 rounded border border-gray-700 bg-gray-900 px-1.5 py-0.5 text-[10px] font-mono text-amber-200"})]}),u.jsx("div",{className:"flex flex-wrap gap-1",children:[["9/8",203.91],["5/4",386.314],["4/3",498.045],["11/8",551.318],["3/2",701.955],["7/4",968.826],["2/1",1200]].map(([lbl,ct])=>u.jsx("button",{type:"button",onClick:()=>__pickIv(lbl,ct),className:"rounded border border-gray-700 bg-gray-900 px-1 py-0.5 text-[9px] font-mono text-amber-200 hover:border-amber-500",children:lbl},lbl))}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Strength"}),u.jsx("input",{type:"range",min:.1,max:1,step:.05,value:J,onChange:xe=>Z(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsxs("span",{className:"w-8 text-gray-400 font-mono text-right",children:[(J*100).toFixed(0),"%"]})]})]}),se.type==="inharmonic"&&u.jsxs("div",{className:"flex flex-col gap-1",children:[u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Partials"}),u.jsx("input",{type:"range",min:2,max:12,value:te,onChange:xe=>X(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-5 text-gray-400 font-mono text-right",children:te})]}),u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Spread"}),u.jsx("input",{type:"range",min:1.05,max:2.5,step:.05,value:Q,onChange:xe=>ne(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-8 text-gray-400 font-mono text-right",children:Q.toFixed(2)})]})]}),se.type==="spectralBlur"&&u.jsxs("label",{className:"flex items-center gap-1",children:[u.jsx("span",{className:"text-gray-500 w-14",children:"Radius"}),u.jsx("input",{type:"range",min:1,max:10,value:ee,onChange:xe=>ie(Number(xe.target.value)),className:"flex-1 accent-amber-500"}),u.jsx("span",{className:"w-5 text-gray-400 font-mono text-right",children:ee})]})]},se.type))})]}),(__layout!=="rail"?u.jsxs("details",{className:"border-t border-neutral-800 px-3 py-2 text-[10px] text-gray-500",children:[u.jsx("summary",{className:"cursor-pointer select-none",children:"Show keyboard shortcuts"}),u.jsxs("div",{className:"p-2 text-[10px] text-gray-600 leading-relaxed",children:[u.jsx("div",{className:"font-semibold text-gray-500 mb-1",children:"⌨️ Shortcuts"}),u.jsx("div",{children:"B/H/L/A/N/S/F/T/M = tools"}),u.jsx("div",{children:"X = Eraser Mode"}),u.jsx("div",{children:"T + right-click = Stamp Presets"}),u.jsx("div",{children:"Arrow keys = stretch stamp X/Y"}),u.jsx("div",{children:"Q / E = rotate stamp"}),u.jsx("div",{children:"G = toggle grain layer"}),u.jsx("div",{children:"Mouse wheel = zoom"}),u.jsx("div",{children:"Shift+wheel = Y-only zoom"}),u.jsx("div",{children:"Alt+Drag = Pan"}),u.jsx("div",{children:"Double-click = preview"}),u.jsx("div",{children:"Ctrl+Z / Ctrl+Y = Undo/Redo"}),u.jsx("div",{children:"Space = Play/Stop"}),u.jsx("div",{children:"Right-click = cancel"})]})]}):u.jsxs("div",{className:"p-2 text-[10px] text-gray-600 leading-relaxed",children:[u.jsx("div",{className:"font-semibold text-gray-500 mb-1",children:"⌨️ Shortcuts"}),u.jsx("div",{children:"B/H/L/A/N/S/F/T/M = tools"}),u.jsx("div",{children:"X = Eraser Mode"}),u.jsx("div",{children:"T + right-click = Stamp Presets"}),u.jsx("div",{children:"Arrow keys = stretch stamp X/Y"}),u.jsx("div",{children:"Q / E = rotate stamp"}),u.jsx("div",{children:"G = toggle grain layer"}),u.jsx("div",{children:"Mouse wheel = zoom"}),u.jsx("div",{children:"Shift+wheel = Y-only zoom"}),u.jsx("div",{children:"Alt+Drag = Pan"}),u.jsx("div",{children:"Double-click = preview"}),u.jsx("div",{children:"Ctrl+Z / Ctrl+Y = Undo/Redo"}),u.jsx("div",{children:"Space = Play/Stop"}),u.jsx("div",{children:"Right-click = cancel"})]}))]}))]})}
function UGe(e){return Number.isFinite(e)?Math.max(0,Math.min(1,e)):0}
function KGe(e,t,n,r,a,o){for(let i=0;i<r;i+=1)for(let s=0;s<n;s+=1){const l=UGe(t[i*n+s]??0);if(l<=1e-4)continue;const c=(i*n+s)*4,d=l*o;e.data[c]=Math.min(255,e.data[c]+a[0]*d),e.data[c+1]=Math.min(255,e.data[c+1]+a[1]*d),e.data[c+2]=Math.min(255,e.data[c+2]+a[2]*d),e.data[c+3]=255}}
function $Ge(e){switch(e){case"carrierTrace":return"Figure";case"ordered":return"Overtones";case"body":return"Resonance";case"residual":return"Noise";case"transient":return"Attack";case"composite":return"Overall"}}
function XGe(e){switch(e){case"ready":return"ready";case"building":return"building";case"error":return"Error";case"missing":default:return"missing"}}
function Zb(e,t=2){return Number.isFinite(e)?e.toFixed(t):"—"}
function YGe({embodimentField:e,embodimentStatus:t,embodimentMessage:n,embodimentLayersVisibility:r,v2ValidationReport:a=null,fieldMode:o="legacy",previewAvailable:i,previewPhase:s="idle",previewError:l,validationBusy:c,onToggleLayer:d,onPlayPreview:p,onRunValidation:f,onDownloadValidationReport:b,onDownloadValidationBundle:g,onSendToMaterialspur:y,materialspurSendBusy:x=!1,materialspurEntryLabel:A=null}){const M=P.useRef(null),v=o==="carrier_donor_v2",w=v&&!!(i??e),R=s==="rendering"||s==="playing",k=s==="rendering"?"Cancel Rendering":s==="playing"?"Stop":s==="error"?"Listen Again":"Listen to Body",I=w&&!!y,E=P.useMemo(()=>{if(!e)return[];const F=[{key:"carrierTrace",field:e.carrierTrace,color:[180,210,255],scale:.85},{key:"ordered",field:e.orderedField,color:[86,243,255],scale:.9},{key:"body",field:e.bodyField,color:[162,92,255],scale:.8},{key:"residual",field:e.residualField,color:[255,177,71],scale:.7},{key:"transient",field:e.transientField,color:[255,245,112],scale:.95}];return r.composite&&F.unshift({key:"composite",field:e.compositeField,color:[245,245,255],scale:.35}),F.filter(L=>r[L.key])},[e,r]);return P.useEffect(()=>{const F=M.current;if(!F)return;const L=F.getContext("2d");if(!L)return;if(L.clearRect(0,0,F.width,F.height),L.fillStyle="#020617",L.fillRect(0,0,F.width,F.height),!e){L.fillStyle="rgba(148, 163, 184, 0.7)",L.font="13px monospace",L.fillText("No embodiment space has been built yet.",18,26);return}const B=L.createImageData(e.width,e.height);for(const O of E)KGe(B,O.field,e.width,e.height,O.color,O.scale);L.putImageData(B,0,0)},[e,E]),u.jsxs("section",{className:"rounded-xl border border-neutral-800 bg-neutral-950/70 p-3 text-xs text-neutral-300 [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-cyan-300","aria-label":"Sound Body",children:[u.jsxs("div",{className:"flex flex-wrap items-start justify-between gap-3",children:[u.jsxs("div",{className:"space-y-1",children:[u.jsx("div",{className:"font-mono uppercase tracking-[0.2em] text-neutral-500",children:"Sound Body"}),u.jsx("div",{className:"text-sm text-neutral-100",children:"Timbre follows your figure."}),u.jsx("div",{className:"max-w-4xl text-neutral-400",children:"The layers show the prepared material distribution. Preview them for sound comparison."})]}),u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-900/60 px-3 py-2 text-[11px] text-neutral-300",children:[u.jsx("div",{role:"status",children:XGe(t)}),u.jsx("div",{className:"mt-1 text-neutral-500",children:n})]})]}),u.jsxs("div",{className:"mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_17rem]",children:[u.jsxs("div",{className:"space-y-2",children:[u.jsx("canvas",{ref:M,width:e?.width??640,height:e?.height??192,className:"w-full rounded border border-neutral-800 bg-black",role:"img","aria-label":"Material distribution along the painted figure"}),u.jsx("div",{className:"flex flex-wrap gap-2 text-[11px]",children:["carrierTrace","ordered","body","residual","transient","composite"].map(F=>u.jsx("button",{type:"button",onClick:()=>d(F),"aria-pressed":r[F],className:`rounded border px-2 py-1 ${r[F]?"border-cyan-700 bg-cyan-950/25 text-cyan-100":"border-neutral-700 text-neutral-400 hover:bg-neutral-900"}`,children:$Ge(F)},F))})]}),u.jsxs("div",{className:"space-y-3",children:[u.jsxs("div",{className:"space-y-2",children:[u.jsx("button",{type:"button",disabled:!w&&!R,"aria-pressed":R,onClick:p,className:`rounded border px-3 py-2 text-left ${w?"border-cyan-600/70 bg-cyan-950/30 text-cyan-100 hover:bg-cyan-950/45":"border-neutral-700 text-neutral-400 opacity-50"}`,children:k}),l&&u.jsx("div",{role:"alert",className:"text-amber-200",children:l}),u.jsx("button",{type:"button",disabled:!I||x,onClick:y,className:`rounded border px-3 py-2 text-left ${I?"border-violet-600/70 bg-violet-950/30 text-violet-100 hover:bg-violet-950/45":"border-neutral-700 text-neutral-400 opacity-50"}`,children:x?"Material Track is being built …":"Send to Material Track"}),A?u.jsxs("div",{className:"rounded border border-violet-800/50 bg-violet-950/20 px-3 py-2 text-[11px] text-violet-100",children:["Sent:",A]}):null]}),u.jsxs("details",{className:"rounded border border-neutral-800 p-2",children:[u.jsx("summary",{className:"cursor-pointer py-1 text-neutral-300",children:"Analysis and Comparison"}),u.jsx("button",{type:"button",disabled:!w||c,onClick:f,className:`rounded border px-3 py-2 text-left ${w?"border-amber-600/70 bg-amber-950/30 text-amber-100 hover:bg-amber-950/45":"border-neutral-700 text-neutral-400 opacity-50"}`,children:c?"Validation running …":"Inspect Sound Body"}),u.jsxs("div",{className:"grid gap-2 sm:grid-cols-2",children:[u.jsx("button",{type:"button",disabled:!w,onClick:b,className:`rounded border px-3 py-2 text-left ${w?"border-sky-700/70 bg-sky-950/30 text-sky-100 hover:bg-sky-950/45":"border-neutral-700 text-neutral-400 opacity-50"}`,children:"Load Inspection Report"}),u.jsx("button",{type:"button",disabled:!w||c,onClick:g,className:`rounded border px-3 py-2 text-left ${w?"border-indigo-700/70 bg-indigo-950/30 text-indigo-100 hover:bg-indigo-950/45":"border-neutral-700 text-neutral-400 opacity-50"}`,children:"Load Comparison WAV"})]}),u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-400",children:[u.jsx("div",{className:"uppercase tracking-[0.2em] text-neutral-500",children:"Material Image"}),v&&e?u.jsxs(u.Fragment,{children:[u.jsxs("div",{className:"mt-1 text-neutral-100",children:[e.width," × ",e.height," ·"," ",e.durationSec.toFixed(2),"s"]}),u.jsxs("div",{className:"mt-1",children:["Signature: ",e.builtFromSignature]})]}):u.jsx("div",{className:"mt-1",children:"No material image prepared yet."})]}),u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-400",children:[u.jsx("div",{className:"uppercase tracking-[0.2em] text-neutral-500",children:"Measurements"}),a?u.jsxs(u.Fragment,{children:[u.jsx("div",{className:"mt-1 text-neutral-100",children:a.summaryLine}),u.jsxs("div",{className:"mt-1",children:["Energy ",Zb(a.metrics.renderRms,4)," RMS · Peak ",Zb(a.metrics.renderPeak,3)]}),u.jsxs("div",{className:"mt-1",children:["Presence"," ",Zb(a.metrics.presenceActiveColumnRatio)," ","→ Skeleton"," ",Zb(a.metrics.skeletonActiveColumnRatio)," ","→ Binding"," ",Zb(a.metrics.bindingActiveColumnRatio)]}),u.jsxs("div",{className:"mt-1",children:["Anchor: ",a.metrics.anchorCount," · Atlas Cells"," ",a.metrics.donorAtlasCellCount," · Bindings"," ",a.metrics.bindingCount," · Allocation"," ",a.metrics.materialAllocationCount]}),u.jsxs("div",{className:"mt-1",children:["Modus ",a.loopMetadata.donorUseMode," · Material Track"," ",a.loopMetadata.materialspurEligibility.mode," ","· Root Follow"," ",a.loopMetadata.rootFollowEligibility.mode]}),u.jsx("div",{className:"mt-2 space-y-1",children:a.checks.map(F=>u.jsxs("div",{className:`rounded border px-2 py-1 ${F.passed?"border-emerald-800/70 bg-emerald-950/25 text-emerald-100":F.severity==="fail"?"border-rose-800/70 bg-rose-950/25 text-rose-100":"border-amber-800/70 bg-amber-950/25 text-amber-100"}`,children:[u.jsx("div",{className:"font-medium",children:F.label}),u.jsx("div",{className:"mt-0.5 text-[10px]",children:F.detail})]},F.id))}),a.warnings.length?u.jsxs("div",{className:"mt-2 rounded border border-amber-800/70 bg-amber-950/25 px-2 py-1 text-amber-100",children:[u.jsx("div",{className:"font-medium",children:"Warnings"}),u.jsx("div",{className:"mt-0.5 space-y-0.5 text-[10px]",children:a.warnings.map((F,L)=>u.jsxs("div",{children:["• ",F]},L))})]}):null]}):u.jsx("div",{className:"mt-1",children:"No inspection yet. Measurements help with troubleshooting; they do not judge musical quality."})]})]})]})]})]})}
function JGe({bars:e,guideSegments:t,backLabel:n,showImageImport:r,onBarsChange:a,onGuideSegmentsChange:o,onBack:i,onOpenImageImport:s,showStationNav:__showStations=false}){return u.jsxs("div",{className:"flex flex-wrap items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-950/70 px-3 py-2 text-xs [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-cyan-300","data-xensonar-spectralforge-functional-header":"true",children:[u.jsxs("div",{className:__showStations?"flex w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2 lg:w-auto lg:flex-1":"flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1","aria-label":"Workflow",children:[u.jsx("span",{className:"font-semibold text-neutral-100",children:"SpectralForge"}),__showStations?u.jsx("nav",{"aria-label":"Spectral Forge Stationen",children:u.jsx("ol",{className:"flex flex-wrap items-center gap-1 text-[11px]",children:[["draw","Draw"],["material","Sound Material"],["listen","Listen"],["output","Output"]].map(([id,label],idx)=>u.jsx("li",{children:u.jsxs("button",{type:"button",className:"rounded border border-neutral-700 bg-neutral-900/70 px-2 py-1 text-neutral-300 hover:border-cyan-600 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-300",onClick:()=>document.getElementById("spectralforge-station-"+id)?.scrollIntoView({behavior:"smooth",block:"start"}),children:[u.jsx("span",{"aria-hidden":"true",className:"mr-1 text-violet-400",children:idx+1}),label]})},id))})}):u.jsx("ol",{className:"flex flex-wrap items-center gap-1 text-[10px] text-neutral-400",children:["Draw","Sound Material","Listen","Output"].map((l,c)=>u.jsxs("li",{className:"flex items-center gap-1",children:[u.jsx("span",{"aria-hidden":"true",className:"text-violet-400",children:c+1}),l,c<3&&u.jsx("span",{"aria-hidden":"true",className:"px-1 text-neutral-600",children:"→"})]},l))})]}),u.jsx(Z_,{label:"Bars",value:e,min:1,max:__xenMaxPatternBars,onChange:l=>a(J_(l,1,__xenMaxPatternBars,e))}),u.jsx(Z_,{label:"Counts / Bar",value:t,min:1,max:16,onChange:l=>o(J_(l,1,16,t))}),u.jsx("button",{type:"button",onClick:i,className:"border border-neutral-700 px-3 py-1.5 text-neutral-300 hover:bg-neutral-900",children:n}),r?u.jsx("button",{type:"button",onClick:s,className:"border border-fuchsia-700 bg-fuchsia-950/35 px-3 py-1.5 text-fuchsia-100 hover:bg-fuchsia-900/35",title:"Open dedicated image import for SpectralForge",children:"Import Image"}):null]})}
function ZGe(e,t){return e.trim().replace(/[^a-z0-9]+/gi,"-").replace(/^-+|-+$/g,"").toLowerCase()||t}
async function eHe(e){const{payload:t}=e,n=t.selection.fineLoopRange.durationSec;if(!(n>0))throw new Error("There is no valid raw excerpt yet.");if(n>5.001)throw new Error(`Raw sample for Melodic Loop is limited to 5.0 s · current ${n.toFixed(2)}s.`);const r=await cS({transferMode:"source-direct",spectralData:e.spectralData,synthMode:e.synthMode,waveformMix:e.waveformMix,rawSourceAsset:t.source.sourceAsset,selectionStartSec:t.selection.fineLoopRange.startSec,selectionDurationSec:t.selection.fineLoopRange.durationSec,sourceView:e.sourceView??"energy",activeWorkspace:e.activeWorkspace??"wave-material",destructiveProfile:e.destructiveProfile??null,warpProfile:e.warpProfile??null}),a=(t.exportTitle?.trim()||t.source.label.replace(/\.[^.]+$/,"")||"roh-sample").trim(),o=`${ZGe(Wp(a),"roh-sample")}.wav`;return xS(o,r.blob)}
function GHe(e){try{return new Date(e).toLocaleString()}catch{return String(e)}}
function HHe(e,t="cyan"){return e?t==="cyan"?"border-cyan-600/70 bg-cyan-950/20":"border-neutral-600/70 bg-neutral-900/50":"border-neutral-800 bg-neutral-950/40"}
function VHe(e,t,n=t){return`${e} ${e===1?t:n}`}
function qHe(e){return GHe(e)}
function QHe(e){return VHe(e,"Stamp")}
function UHe(e){return e?"▲":"▼"}
function KHe(e){return e?"Sent ✓":"Send Stamp as Sample to Melodic Loop"}
function $He(e){return`Current stamp in tool: ${e.width}×${e.height} · can be saved directly.`}
function XHe(e){return`${e.width}×${e.height} · modified ${qHe(e.updatedAt)}`}
function YHe(e){return HHe(e)}
function __CustomStampLibrary({onSendStampAsMelodicSample:e}){const t=pe(L=>L.stampData),n=pe(L=>L.setStampData),r=pe(L=>L.setStampPhase),a=pe(L=>L.setActiveTool),o=pe(L=>L.resetStampTransform),i=dB(L=>L.entries),[s,l]=P.useState(null),[c,d]=P.useState("custom-stamp"),[p,f]=P.useState(!0),[b,g]=P.useState(!1),[y,x]=P.useState(!1),[A,M]=P.useState(null),v=P.useMemo(()=>i.find(L=>L.id===s)??null,[i,s]);P.useEffect(()=>{v&&d(v.name)},[v]),P.useEffect(()=>{!s&&i.length>0&&l(i[0].id)},[i,s]),P.useEffect(()=>{if(!y)return;const L=window.setTimeout(()=>x(!1),1400);return()=>window.clearTimeout(L)},[y]);const w=async L=>{g(!0),M(null);try{await L()}catch(B){M(B instanceof Error?B.message:"Stamp library failed")}finally{g(!1)}},R=()=>{v&&(a("stamp"),n({width:v.stamp.width,height:v.stamp.height,data:v.stamp.data.slice(),grainData:v.stamp.grainData.slice()}),o(),r("stamping"))},k=()=>w(async()=>{if(!t)throw new Error("There is currently no stamp to save");const L=await fE({name:c,stamp:t});l(L.id),d(L.name)}),I=()=>w(async()=>{if(!t)throw new Error("There is currently no stamp to save");const L=await fE({id:s??void 0,name:c,stamp:t});l(L.id),d(L.name)}),E=()=>w(async()=>{s&&(await aQ(s),l(null))}),F=()=>w(async()=>{if(!t)throw new Error("There is currently no stamp to send");if(!e)throw new Error("The Melodic Loop sample route is not available here");await e({name:c,stampData:t}),x(!0)});return u.jsxs("section",{className:"space-y-2 rounded border border-neutral-800 bg-black/20 p-2","data-xensonar-custom-stamp-library-collapsible":"true","data-xensonar-custom-stamp-library-expanded":p?"true":"false",children:[u.jsxs("button",{type:"button",onClick:()=>f(L=>!L),className:"flex w-full items-center justify-between gap-2 text-left","aria-expanded":p,children:[u.jsx("div",{children:u.jsx("div",{className:"text-[11px] uppercase tracking-[0.2em] text-neutral-500",children:"Custom Stamps"})}),u.jsxs("div",{className:"flex items-center gap-2 text-[10px] text-cyan-300",children:[u.jsx("span",{children:QHe(i.length)}),u.jsx("span",{className:"rounded border border-neutral-700 px-1.5 py-0.5 text-neutral-300",children:UHe(p)})]})]}),p?u.jsxs("div",{className:"space-y-2","data-xensonar-custom-stamp-library-body":"true",children:[u.jsxs("label",{className:"block space-y-1 text-xs text-neutral-400",children:[u.jsx("span",{className:"uppercase tracking-[0.2em] text-neutral-500",children:"Stamp Name"}),u.jsx("input",{value:c,onChange:L=>d(L.target.value),className:"w-full border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-100"})]}),u.jsxs("div",{className:"grid grid-cols-2 gap-2 text-xs md:grid-cols-3",children:[u.jsx("button",{type:"button",disabled:b||!t,onClick:()=>void k(),className:"rounded border border-cyan-700/60 bg-cyan-950/30 px-2 py-1 text-cyan-200 hover:bg-cyan-900/30 disabled:opacity-50",children:"Save Current Stamp Again"}),u.jsx("button",{type:"button",disabled:b||!t||!e,onClick:()=>void F(),className:"rounded border border-violet-700/70 bg-violet-950/30 px-2 py-1 text-violet-100 hover:bg-violet-900/30 disabled:opacity-50",children:KHe(y)}),u.jsx("button",{type:"button",disabled:b||!t,onClick:()=>void I(),className:"rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-50",children:"Overwrite Selected"}),u.jsx("button",{type:"button",disabled:!v,onClick:R,className:"rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-50",children:"Load into Stamp Tool"}),u.jsx("button",{type:"button",disabled:b||!v,onClick:()=>void E(),className:"rounded border border-red-900/70 px-2 py-1 text-red-200 hover:bg-red-950/40 disabled:opacity-50",children:"Delete from Database"})]}),t&&u.jsx("div",{className:"rounded border border-neutral-800 bg-neutral-950/40 px-2 py-1 text-[10px] text-neutral-500",children:$He(t)}),A&&u.jsx("div",{className:"rounded border border-red-900/70 bg-red-950/40 px-2 py-1 text-[11px] text-red-200",children:A}),u.jsxs("div",{className:"max-h-72 space-y-2 overflow-y-auto pr-1",children:[i.length===0&&u.jsx("div",{className:"rounded border border-dashed border-neutral-800 px-3 py-3 text-[11px] text-neutral-500",children:WHe}),i.map(L=>{const B=L.id===s;return u.jsx("button",{type:"button",onClick:()=>l(L.id),className:`block w-full rounded border p-2 text-left ${YHe(B)}`,children:u.jsxs("div",{className:"flex items-start justify-between gap-2",children:[u.jsxs("div",{children:[u.jsx("div",{className:"text-sm text-neutral-100",children:L.name}),u.jsx("div",{className:"text-[10px] text-neutral-500",children:XHe(L)})]}),u.jsx("span",{className:"rounded bg-neutral-900 px-1.5 py-0.5 text-[9px] text-neutral-400",children:"Forge Only"})]})},L.id)})]})]}):null]})}
function __f35645PresetItems(allRecipes,group){
 const family=id=>id.endsWith('-original')?id.slice(0,-9):id;
 const paired=item=>__f35645PairedMethods.includes(family(item.id));
 if(group===0)return allRecipes.filter(paired).sort((a,b)=>{
   const i=__f35645PairedMethods.indexOf(family(a.id))-__f35645PairedMethods.indexOf(family(b.id));
   return i||Number(!a.id.endsWith('-original'))-Number(!b.id.endsWith('-original'));
 });
 if(group===2)return allRecipes.filter(item=>item.id.startsWith('user-'));
 return allRecipes.filter(item=>!item.id.startsWith('user-')&&!paired(item)&&item.values?.engine==='spectral');
}
const __forgePhrasePaths = [
 ['flow', 'Flow', 'Travel through the donor once across the whole figure.'],
 ['lock', 'Lock', 'Line up donor attacks with the start of each phrase.'],
 ['reply', 'Reply', 'Use donor events in reverse order. Each event plays forward.']
];
const __forgePhraseControls = [
 ['phrasePulse', 'Pulse', 'Follow the donor’s swells, accents and quiet moments.'],
 ['phraseAttack', 'Attack', 'Keep the unpitched edge of each donor attack.'],
 ['phraseBend', 'Bend', 'Let local donor pitch movement bend the carrier notes.'],
 ['gestaltIdentity', 'Resonance', 'Protect the original resonances of the donor as the melody changes.']
];
const __forgePhraseGrids = [
 ['off', 'Off', 'Keep exact painted carrier frequencies.'],
 ['grid', 'Live Grid', 'Snap carrier voices to the active Live Room tuning grid.'],
 ['triad', '+Triad', 'Snap to Live Room Grid and harmonize each voice into a triad sharing the donor clock.'],
 ['seventh', '+7th', 'Snap to Live Room Grid and harmonize each voice into a seventh chord sharing the donor clock.']
];
function __forgeRichActive(params){
 return params.gestaltPilot && params.gestaltMode==='phrase' && params.variantRevision==='revised';
}
function __ForgeRichTransfer({params, busy=false}){
 const group=P.useId();
 const [liveGrid,setLiveGrid]=P.useState(()=>globalThis.__XenLiveGrid?.snapshot?.()||null);
 P.useEffect(()=>{
  const unsub=globalThis.__XenLiveGrid?.subscribe?.(()=>setLiveGrid(globalThis.__XenLiveGrid?.snapshot?.()||null));
  return ()=>unsub?.();
 },[]);
 if(!__forgeRichActive(params))return null;
 const path=__forgePhrasePaths.find(([id])=>id===params.phrasePath)??__forgePhrasePaths[1];
 const gridOpt=__forgePhraseGrids.find(([id])=>id===params.phraseGridLock)??__forgePhraseGrids[0];
 return u.jsxs('section',{className:'dw-phrase-studio','aria-label':'Rich Transfer · Phrase','data-forge-rich-transfer':'true',children:[
  u.jsxs('div',{className:'dw-card',children:[
   u.jsxs('div',{className:'dw-card-head',children:[
    u.jsx('span',{className:'dw-card-kicker',children:'Donor Timing Path'}),
    u.jsx('button',{type:'button',className:'dw-btn-ghost',disabled:busy,'aria-label':'Reset Rich Transfer',onClick:()=>__F341Workbench.preset('gestalt-phrase'),children:'Reset Phrase'})
   ]}),
   u.jsx('div',{className:'dw-path-grid',role:'radiogroup','aria-label':'Donor timing','aria-describedby':group+'-hint',
    children:__forgePhrasePaths.map(([id,label,help])=>{
     const active=path[0]===id;
     return u.jsxs('label',{className:'dw-path-card'+(active?' is-active':''),title:help,children:[
      u.jsx('input',{type:'radio',name:group,value:id,checked:active,disabled:busy,'data-phrase-path':id,
       onChange:()=>__F341Workbench.patch({phrasePath:id})}),
      u.jsxs('span',{className:'dw-path-title',children:[active?'● ':'',label]}),
      u.jsx('span',{className:'dw-path-desc',children:help})
     ]},id);
    })
   }),
   u.jsx('span',{id:group+'-hint',hidden:true,children:path[2]})
  ]}),
  u.jsxs('div',{className:'dw-card',children:[
   u.jsxs('div',{className:'dw-card-head',children:[
    u.jsx('span',{className:'dw-card-kicker',children:'Phrase Articulation & Colour'}),
    u.jsx('span',{className:'dw-card-note',children:'Retunes the recording along your painted figure'})
   ]}),
   u.jsx('div',{className:'dw-fader-grid',children:__forgePhraseControls.map(([key,label,help])=>{
    const value=params[key],percent=Math.round(value*100)+'%';
    return u.jsxs('label',{className:'dw-fader',title:help,children:[
     u.jsxs('div',{className:'dw-fader-head',children:[
      u.jsx('span',{className:'dw-fader-label',children:label}),
      u.jsx('output',{className:'dw-fader-val','aria-hidden':'true',children:percent})
     ]}),
     u.jsx('input',{type:'range',className:'dw-range',min:0,max:1,step:.01,value,disabled:busy,'aria-label':label,'aria-valuetext':percent,
      'aria-describedby':group+key,'data-phrase-param':key,
      onChange:e=>__F341Workbench.patch({[key]:Number(e.currentTarget.value)})}),
     u.jsx('span',{id:group+key,hidden:true,children:help})
    ]},key);
   })})
  ]}),
  u.jsxs('div',{className:'dw-card',children:[
   u.jsxs('div',{className:'dw-card-head',children:[
    u.jsx('span',{className:'dw-card-kicker',children:'Live Grid / Chord Lock'}),
    u.jsx('span',{className:'dw-card-note',children:gridOpt[0]==='off'?'Free microtonal pitch':(liveGrid?liveGrid.tuningLabel:'12-EDO')})
   ]}),
   u.jsx('div',{className:'dw-seg-row',role:'radiogroup','aria-label':'Live Room Grid and Chord','aria-describedby':group+'-grid-hint',
    children:__forgePhraseGrids.map(([id,label,help])=>{
     const active=gridOpt[0]===id;
     return u.jsxs('label',{className:'dw-seg-btn'+(active?' is-active':''),title:help,children:[
      u.jsx('input',{type:'radio',className:'dw-sr-radio',name:group+'-grid',value:id,checked:active,disabled:busy,'data-phrase-grid':id,
       onChange:()=>__F341Workbench.patch({phraseGridLock:id})}),
      u.jsx('span',{children:active?'● '+label:label})
     ]},id);
    })
   }),
   u.jsx('p',{className:'dw-hint',id:group+'-grid-hint',children:gridOpt[0]==='off'?gridOpt[2]:(liveGrid?`${liveGrid.tuningLabel} · ${liveGrid.modeLabel} (${liveGrid.allowed.length} steps · ${Math.round(liveGrid.rootHz||220)} Hz)`:gridOpt[2])})
  ]})
 ]});
}
function __DonorSelectorF315({onAudition}){
 const runtime=cU(),routing=P.useSyncExternalStore(__ForgeDonorRoutingF317.subscribe,__ForgeDonorRoutingF317.getSnapshot,__ForgeDonorRoutingF317.getSnapshot);
 const workbench=P.useSyncExternalStore(__F341Workbench.subscribe,__F341Workbench.getSnapshot,__F341Workbench.getSnapshot);
 const mode=__useForgeListeningMode();
 const transport=P.useSyncExternalStore(__ForgeTransportAccess.subscribe,__ForgeTransportAccess.snapshot,__ForgeTransportAccess.snapshot);
 const spectralRecipe=P.useSyncExternalStore(__ForgePassageImplant.subscribe,__ForgePassageImplant.snapshot,__ForgePassageImplant.snapshot);
 const [items,setItems]=P.useState([]),[message,setMessage]=P.useState(''),alive=P.useRef(true);
 P.useEffect(()=>{alive.current=true;let serial=0;const refresh=async()=>{const n=++serial;try{const list=await __DonorLibraryF36.donorLibrary.list();if(alive.current&&n===serial)setItems(list);}catch(error){if(alive.current)setMessage("Library unavailable: "+String(error?.message??error));}};refresh();window.addEventListener('xensonar:donor-library-changed',refresh);return()=>{alive.current=false;window.removeEventListener('xensonar:donor-library-changed',refresh);};},[]);
 const selected=items.some(x=>x.id===routing.draftId)?routing.draftId:'',busy=routing.phase!=='idle'||runtime.phase==='analyzing';
 const isSpectral=mode.value==='rich-transfer';
 const isPhrase=!isSpectral&&__forgeRichActive(workbench.config.params);
 const allRecipes=__F341Workbench.getPresets(),recipeId=workbench.config.preset;
 const recipeName=allRecipes.find(item=>item.id===recipeId)?.name??(recipeId==='custom'?"Custom":'');
 const recipeGroups=[
   {name:"Listening modes · interpretations",items:__f35645PresetItems(allRecipes,0)},
   {name:"Spectral Listening Modes",items:__f35645PresetItems(allRecipes,1)},
   {name:"Custom Recipes",items:__f35645PresetItems(allRecipes,2)}
 ];
 const applyRecipe=id=>{
   const item=allRecipes.find(entry=>entry.id===id);
   if(!item)return;
   if(item.variant&&item.variant.sourceKey!==__F341Workbench.getConfig().sourceKey){
     setMessage("This recipe contains source-specific markings. Please load the associated donor first.");
     return;
   }
   setMessage('');
   if(isSpectral)__ForgeListeningMode.choose('donor',{prepare:false});
   __F341Workbench.preset(id);
 };
 const apply=async(id=selected)=>{if(!id)return !!runtime.model;try{await new Promise((resolve,reject)=>{const req={id,resolve,reject,handled:false};window.dispatchEvent(new CustomEvent('xensonar:forge:apply-library-donor',{detail:req}));if(!req.handled)reject(Error("Material Intake is unavailable."));});return true;}catch(error){if(alive.current&&error?.name!=='AbortError')setMessage("Error: "+String(error?.message??error));return false;}};
 const hear=async(kind)=>{
  setMessage('');
  if(isSpectral&&kind==='carrier'){
   if(transport.phase==='playing'||transport.phase==='rendering')__ForgeTransportAccess.stop();
   else __ForgeTransportAccess.activate();
   return;
  }
  try{
   const result=await onAudition?.(kind);
   if(result===false&&!Vt.getSnapshot().model&&runtime.phase!=='rendering'){
    const vs=Vt.getSnapshot(),rt=__ForgeDonorRoutingF317.getSnapshot();
    setMessage('The donor could not be prepared from the current purple mask (source '+(vs.source?'present':'none')+', donor '+(vs.model?'ready':'not extracted')+', state '+(rt.phase||vs.phase||'idle')+'). Click again; if it stays, select the purple mask once or load a donor from the library.');
   }
  }catch(error){setMessage(String(error?.message??error));}
 };
 const active=__ForgeDonorRoutingF317.activeId(),activeName=items.find(x=>x.id===active)?.name??(runtime.model?runtime.source?.fileName??"Current Sound Material Selection":"Current Purple Mask");
 const spectralPresetName=__ForgePassageImplant.presets.find(p=>p.id===spectralRecipe.preset)?.name??'Custom';
 const available=true;
 const spectralBusy=isSpectral&&(transport.phase==='rendering'||transport.phase==='playing');
 const stoppable=busy||runtime.phase==='rendering'||runtime.phase==='playing'||spectralBusy;
 const figureRendering=isSpectral?transport.phase==='rendering':(runtime.phase==='rendering'&&runtime.auditionKind==='carrier');
 const figurePlaying=isSpectral?transport.phase==='playing':(runtime.phase==='playing'&&runtime.auditionKind==='carrier');
 const figurePercent=figureRendering?Math.max(2,Math.min(100,Math.round(((isSpectral?transport.progress:runtime.renderProgress)??0)*100))):0;
 return u.jsxs('div',{'data-synth-lab-donor-library':'true',className:'dw-inline-panel',children:[
  u.jsxs('div',{className:'dw-inline-field',children:[
   u.jsx('label',{htmlFor:'forge-donor-presets-f317',className:'dw-inline-label',children:"Saved Donor Selection"}),
   u.jsx('select',{id:'forge-donor-presets-f317','aria-label':"Select donor from library",value:selected,onChange:event=>{const id=event.currentTarget.value;setMessage('');__ForgeDonorRoutingF317.setDraft(id);if(id)void apply(id);},className:'dw-inline-select',children:[u.jsx('option',{value:'',children:runtime.model?"Current Sound Material Selection":"Select donor …"}),...items.map(item=>u.jsx('option',{value:item.id,children:(item.favorite?'★ ':'')+item.name+' · '+item.sourceLabel},item.id))]})
  ]}),
  isSpectral
   ?u.jsxs('div',{className:'dw-inline-field',children:[
     u.jsx('label',{htmlFor:'forge-donor-spectral-presets',className:'dw-inline-label',children:"Spectral Preset"}),
     u.jsxs('select',{id:'forge-donor-spectral-presets','aria-label':"Quickly select a Spectral Implant preset",value:spectralRecipe.preset||'custom',onChange:event=>{const id=event.currentTarget.value;if(id&&id!=='custom')__ForgePassageImplant.preset(id);},className:'dw-inline-select',children:[
      ...__ForgePassageImplant.presets.map(pr=>u.jsx('option',{value:pr.id,children:pr.name},pr.id)),
      (!spectralRecipe.preset||spectralRecipe.preset==='custom')?u.jsx('option',{value:'custom',disabled:true,children:"Custom · Edit in Workshop"}):null
     ]})
    ]})
   :u.jsxs('div',{className:'dw-inline-field',children:[
     u.jsx('label',{htmlFor:'forge-donor-recipes-f3563',className:'dw-inline-label',children:"Saved Recipe"}),
     u.jsxs('select',{id:'forge-donor-recipes-f3563','aria-label':"Quickly select a saved recipe",value:recipeId,onChange:event=>applyRecipe(event.currentTarget.value),className:'dw-inline-select',children:[
      ...recipeGroups.map(group=>u.jsx('optgroup',{label:group.name,children:group.items.length?group.items.map(item=>{
        const mismatched=!!item.variant&&item.variant.sourceKey!==workbench.config.sourceKey;
        return u.jsx('option',{value:item.id,disabled:mismatched,title:mismatched?"Belongs to a different donor selection":item.description??'',children:item.name+(mismatched?' · other donor':'')},item.id);
      }):[u.jsx('option',{disabled:true,value:'__empty_'+group.name,children:"No recipes saved yet"})]},group.name)),
      recipeId==='custom'?u.jsx('option',{value:'custom',disabled:true,children:"Custom · Edit in Workshop"}):null
     ]})
    ]}),
  u.jsx('div',{'data-forge-active-donor':'true',className:'dw-inline-meta',children:busy?routing.message:"Source: "+activeName+' · '+(isSpectral?'Spectral: '+spectralPresetName:isPhrase?'Phrase Transfer':(recipeName||'Custom'))}),
  u.jsx(__F341WorkbenchEntry,{}),
  u.jsxs('div',{'data-forge-donor-audition-actions':'v1',className:'dw-inline-audition',children:[
   u.jsx('button',{type:'button',disabled:busy||!available,'aria-pressed':runtime.phase==='playing'&&runtime.auditionKind==='sample',onClick:()=>void hear('sample'),className:'dw-inline-btn',children:"Listen to Sample"}),
   u.jsxs('button',{type:'button',disabled:busy||!available,'aria-pressed':figurePlaying,'aria-busy':figureRendering,'aria-label':figureRendering?'Listen to Figure with Donor · Rendering '+figurePercent+'%':'Listen to Figure with Donor','data-donor-figure-render-percent':figureRendering?figurePercent:undefined,onClick:()=>void hear('carrier'),className:'dw-inline-btn dw-inline-btn-primary'+(figurePlaying?' is-playing':''),children:[figureRendering&&u.jsx('span',{'aria-hidden':'true',className:'dw-inline-progress',style:{width:figurePercent+'%'}}),u.jsx('span',{className:'dw-inline-btn-text',children:figurePlaying?'■ Stop Figure':isSpectral?'▶ Play Spectral Implant':'▶ Listen to Figure'})]}),
   stoppable&&u.jsx('button',{type:'button',onClick:()=>{__ForgeDonorRoutingF317.cancel();__ForgeTransportAccess.stop();},className:'dw-inline-btn dw-inline-btn-stop',children:busy||figureRendering?"Cancel":"Stop"})
  ]}),
  (message||/^(?:Error|Fehler):/.test(routing.message||'')&&routing.message||runtime.error)&&u.jsx('div',{role:'alert',className:'dw-inline-alert',children:message||(/^(?:Error|Fehler):/.test(routing.message||'')?routing.message:'')||runtime.error})
 ]});
}
function ZHe({hearingPanel: __hearingPanel = null, donorSelected: __donorSelected = !1}) {
    const e = P.useMemo(() => TK(), []), t = pe(F => F.carrierIntegralSelection), n = pe(F => F.carrierIntegralSynthLab), r = pe(F => F.carrierIntegralHarmonicXplore), a = pe(F => F.setCarrierIntegralSelection), o = pe(F => F.setCarrierIntegralSynthLab), i = pe(F => F.setCarrierIntegralHarmonicXplore), s = e.machineItems.find(F => F.id === t.machineId) ?? e.machineItems[0], l = s.id, c = e.presetsByMachine[l] ?? [], d = c$(l, s.bodySourceModes), p = ZS(t), f = MR(n), b = mc(r.profileId), g = RR({
        synthLab: n,
        harmonicXplore: r
    }), y = rU(r), x = eU(r.profileId), [A, M] = P.useState("synth"), [v, w] = P.useState(!1), [R, k] = P.useState(!0), [__labExpanded, __setLabExpanded] = P.useState(!1), __mode=__useForgeListeningMode(), I = (F, L) => a({
        paramsPatch: {
            ...t.paramsPatch,
            [F]: L
        },
        source: "user"
    }), E = (F, L) => o({
        paramsPatch: {
            ...n.paramsPatch,
            [F]: L
        },
        source: "user"
    });
    P.useEffect(()=>{const open=()=>{__setLabExpanded(true);M('synth')};window.addEventListener('xensonar:forge:listening-choice',open);return()=>window.removeEventListener('xensonar:forge:listening-choice',open)},[]);
    const __selectedDonor=__mode.value==='donor'||__mode.value==='rich-transfer';
    return u.jsxs("section", {
        className: "rounded border border-fuchsia-900/60 bg-fuchsia-950/10 p-2",
        "data-xensonar-spectralforge-inline-synth-lab": "true",
        "data-xensonar-spectralforge-inline-synth-lab-compact": "true",
        "data-forge-merged-lab-picker": "true",
        style: {
            overflowAnchor: "none"
        },
        children: [ __mode.error?u.jsx("p",{role:"status",className:"text-xs text-amber-200",children:__mode.error}):null, __selectedDonor ? u.jsx("div", {
            className: "min-w-0",
            children: u.jsx(__DonorSelectorF315, {
                onAudition: kind => __hearingPanel?.props.onDonorProof?.(kind)
            })
        }) : l === "fractalia-self-carrier" ? u.jsx(FractaliaForgeLab, {}) : __ForgeVoices.is(l) ? u.jsx(ForgeVoiceLab, {engine: __ForgeVoices.engineOf(l)}, l) : l === "emilia-nodal-carrier" ? u.jsx(EmiliaForgeLab, {}) : l === "raw-darkpsy-oscillator" ? u.jsx(__PureDieterControls,{}) : __labExpanded ? u.jsx(d$, {
            auditionValueSource: "right-override",
            compactLayout: !__labExpanded,
            activeDeviceLayer: A,
            setActiveDeviceLayer: M,
            selectedMachine: l,
            selectedProjectAvailable: !1,
            auditionBusyKey: null,
            selection: t,
            setCarrierIntegralSelection: a,
            params: p,
            updateMachineParam: I,
            shownBodySourceModes: d,
            selectedPresets: c,
            showLesartLab: v,
            setShowLesartLab: w,
            synthLab: n,
            synthParams: f,
            setCarrierIntegralSynthLab: o,
            updateSynthParam: E,
            showSynthLab: R,
            setShowSynthLab: k,
            harmonicXplore: r,
            harmonicXploreSummary: y,
            harmonicXploreDescriptor: x,
            harmonicXploreProfileSummary: b?.summary,
            harmonicXploreConfig: g,
            updateHarmonicXplore: F => i({
                ...F,
                source: "user"
            }),
            onPreviewSelectedMachine: () => void __ForgeTransportAccess.toggle()
        }) : u.jsx("button", {
            type: "button",
            onClick: () => __setLabExpanded(!0),
            className: "mt-2 w-full rounded border border-fuchsia-900/50 px-2 py-1.5 text-left text-[10px] text-fuchsia-200",
            children: "Open controls for selected listening mode ▾"
        }), u.jsx("div",{"data-forge-synth-snap-footer":true,className:"mt-3 flex items-center gap-2 border-t border-fuchsia-900/40 pt-2",children:u.jsxs(P.Fragment,{children:[u.jsx(__ForgeMiniPlay,{}),u.jsx(__ForgeDetuneControl,{})]})}) ]
    });
}
function tVe({variant:e,sidebarTop:t,onOpenGestureProjectsInSpectralForge:n,onSendStampAsMelodicSample:r,hearingPanel:__hearingPanel=null,donorSelected:__donorSelected=!1,collapsed:__collapsed=!1,onToggle:__onToggle}){
 const forge=e==="forge3",active=__useForgeListeningMode();
 const choose=mode=>__ForgeListeningMode.choose(mode); // Emits the original choice event and opens the same lab controls.
 return u.jsxs("aside",{
  className:__collapsed?"min-w-0 self-start overflow-hidden rounded-lg border border-pink-700/70 bg-neutral-950/80 p-1 text-xs text-neutral-300":"min-w-0 space-y-2 rounded-lg border border-neutral-800 bg-neutral-950/70 p-2 text-xs text-neutral-400",
  "aria-label":forge?"Synth Lab":"Projects and Sound Material","data-xensonar-spectralforge-sidebar-compact-workbench":"true",
  children:[__collapsed?u.jsx("button",{type:"button",onClick:__onToggle,"aria-label":"Expand Synth Lab",title:"Expand Synth Lab","aria-expanded":!1,className:"flex h-9 w-full items-center justify-center rounded border border-pink-600 bg-pink-950/60 text-lg font-bold text-pink-200 hover:bg-pink-900/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-300",children:"←"}):null,
   u.jsxs("div",{style:__collapsed?{display:"none"}:void 0,className:"space-y-2",children:[
    t,
    u.jsxs("div",{className:forge?"f33-synth-lab-header":"flex flex-wrap items-center justify-between gap-2 px-1","data-forge-synth-lab-header":forge?"true":undefined,
     children:[u.jsx("h2",{className:"inline-flex items-center gap-2 text-[12px] font-semibold text-fuchsia-100",children:forge?u.jsxs(P.Fragment,{children:[u.jsx("span",{className:"shrink-0 text-[28px] leading-none",style:{fontSize:"28px"},"aria-hidden":"true",children:"🎛️"}),u.jsx("span",{children:"Synth Lab"})]}):"Projects and Material"}),
      forge&&__hearingPanel?P.cloneElement(__hearingPanel,{onPickerChange:choose,selectedPicker:active.value}):null,
      forge?u.jsx("button",{type:"button",onClick:__onToggle,"aria-label":"Collapse Synth Lab",title:"Collapse Synth Lab","aria-expanded":!0,className:"flex h-[31px] w-[34px] items-center justify-center rounded border border-pink-600/80 bg-pink-950/40 text-lg font-bold leading-none text-pink-200 hover:bg-pink-900/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-300",children:"→"}):null]}),
    forge?null:u.jsx(eVe,{}),
    forge?u.jsx(ZHe,{hearingPanel:__hearingPanel,donorSelected:__donorSelected}):null,
    u.jsx(JHe,{onSendStampAsMelodicSample:r})
   ]})]
 });
}
