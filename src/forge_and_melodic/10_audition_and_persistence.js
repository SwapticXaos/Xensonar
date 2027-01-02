
function __F33CurrentKey(){const s=Vt.getSnapshot(),v=pe.getState(),m=s.model;
 const stamp=[s.sourceRevision,m?.renderMethod,m?.bodyV3?.registerPolicy,v.renderVersion,v.materialExport.bars,v.materialExport.bpm,v.materialExport.beatsPerBar,__F341Workbench.fingerprint()].join(':');
 if(stamp!==__F33KeyStamp){__F33KeyStamp=stamp;__F33KeyValue=pU({sourceRevision:s.sourceRevision,renderMethod:m?.renderMethod??'spectral',registerPolicy:m?.bodyV3?.registerPolicy??'resonance',spectralSignature:ER(v.createProjectSnapshot()),durationSec:Zp(v.materialExport.bars,v.materialExport.bpm,v.materialExport.beatsPerBar)})}
 return __F33KeyValue;
}
/* xen-lazy:forge-engines (__ForgeF33.attachDonorDiagnostics moved to src/forge/99_forge_engines_init.js) */
// F3.33: the drawing owns synthesis; PCM is an explicit reference.
// These functions run only in the offline Forge workspace, never in the live engine.
/** Counts every Stop; what was begun before is void. */
let __f333Epoch = 0;
let __f333RestoreBarrier = 0;
/** Saves the experiment between two visits; set as soon as the engines of the Forge are loaded (src/forge/99_forge_engines_init.js). @type {any} */
let __f333Persistence = null;
/** Finished sounds, the longest unused first. @type {Map<string, AudioBuffer>} */
const __f333HearingCache = new Map();
const __f433HearingBudgetBytes=192*1024*1024,__f433HearingMaxEntries=16;
const /** @type {Map<string, import('../ts/forge/hearing').HearingJob>} */ __f447HearingJobs=new Map();
// The transport indicator reads the same completed PCM cache as Play; its old
// prewarm token alone cannot describe cached A/B listening variants.
let __f333CacheReadyRevision = 0;
const /** @type {Set<() => void>} */ __f333CacheReadyListeners = new Set();
let /** @type {import('../ts/forge/hearing').ReadyMemo | null} */ __f333ReadyMemo=null;
function __f333CacheReadySubscribe(/** @type {() => void} */ listener){__f333CacheReadyListeners.add(listener);return()=>__f333CacheReadyListeners.delete(listener)}
function __f333CacheReadySnapshot(){return __f333CacheReadyRevision}
function __f333CacheReadyNotify(){__f333ReadyMemo=null;++__f333CacheReadyRevision;for(const listener of __f333CacheReadyListeners)listener()}

// Cached AudioBuffers are RAM-only. Retain useful A/B variants without unbounded allocation.

function __f433CacheBytes(/** @type {AudioBuffer | null | undefined} */ buffer){return Math.max(0,(buffer?.length||0)*(buffer?.numberOfChannels||1)*4)}
function __f433RememberHearing(/** @type {string} */ key,/** @type {AudioBuffer} */ buffer){
 const wasCached=__f333HearingCache.has(key);
 __f333HearingCache.delete(key);__f333HearingCache.set(key,buffer);
 let total=0;for(const value of __f333HearingCache.values())total+=__f433CacheBytes(value);
 while(__f333HearingCache.size>1&&(__f333HearingCache.size>__f433HearingMaxEntries||total>__f433HearingBudgetBytes)){
  const oldest=/** @type {string} */ (__f333HearingCache.keys().next().value),removed=__f333HearingCache.get(oldest);
  total-=__f433CacheBytes(removed);__f333HearingCache.delete(oldest);
 }
 if(!wasCached)__f333CacheReadyNotify();
}

// A cache hit is not proof of audible readiness. In particular, an empty
// Fractalia/Carrier render can produce an AudioBuffer containing only zeros.
// Check at control rate and memoize by buffer identity, never on the audio thread.
const __f333AudibleBuffers=new WeakMap();
function __f333AudiblePCM(/** @type {AudioBuffer | null | undefined} */ buffer){
 if(!buffer||typeof buffer.getChannelData!=='function'||!Number.isFinite(buffer.length)||buffer.length<1)return false;
 if(__f333AudibleBuffers.has(buffer))return __f333AudibleBuffers.get(buffer);
 let audible=false;
 for(let ch=0;ch<buffer.numberOfChannels&&!audible;ch++)audible=__f333SamplesHaveSignal(buffer.getChannelData(ch));
 __f333AudibleBuffers.set(buffer,audible);return audible;
}
const __f333AudibleSamples=new WeakMap();
function __f333SamplesHaveSignal(/** @type {Float32Array | undefined} */ samples){
 if(!samples?.length)return false;
 if(__f333AudibleSamples.has(samples))return __f333AudibleSamples.get(samples);
 let audible=false;
 for(let at=0;at<samples.length;at++)if(Number.isFinite(samples[at])&&Math.abs(samples[at])>1e-8){audible=true;break;}
 __f333AudibleSamples.set(samples,audible);return audible;
}
function __f333AudibleSource(/** @type {Xen.SourceAsset | null | undefined} */ source){
 // The legacy reference/body readers consume monoSamples; their readiness
 // must describe that signal rather than unused original stereo channels.
 return __f333SamplesHaveSignal(source?.monoSamples);
}

// F4.4.9 trial: a return to the main room keeps the drawing and source
// assets, but not Forge-owned PCM previews and measured donor analyses.
function __f449ReleaseForgeDerivedCaches(){
 if(__f333HearingCache.size){__f333HearingCache.clear();__f333CacheReadyNotify();}
 for(const job of __f447HearingJobs.values()){try{job.abortController?.abort()}catch{}}
 __f447HearingJobs.clear();
 if((!globalThis.__XenLazyLoader||globalThis.__XenLazyLoader.isLoaded('chunk','forge-engines'))&&typeof __F353AnalysisCache!=='undefined')__F353AnalysisCache.clear();
 if(typeof __f449ReleaseForgeDisplayCache==='function')__f449ReleaseForgeDisplayCache();
}
// The cache key is shared by the renderer and the readiness indicator.
// Reading it never causes audio rendering or changes the LRU order.
function __f333HearingCacheKey(/** @type {import('../ts/forge/hearing').HearingRequest} */ request,/** @type {import('../ts/forge/hearing').HearingContext} */ context){
 const soundSettings=(/** @type {any} */ settings)=>{const {updatedAt,...sound}=settings??{};return sound};
 return Ti({version:'forge-hearing-f333',carrierDetune:request.snapshot.carrierDetune??0,spectral:ER(request.snapshot),carrier:request.snapshot.melodicCarrier,
    dimensions:[request.snapshot.spectralWidth??null,request.snapshot.spectralHeight??null],machine:request.machineId,selection:soundSettings(context.auditionSelection),lab:soundSettings(context.synthLab),hx:soundSettings(context.harmonicXplore),
    // The raw renderer is controlled by these *project* fields, not by Synth Lab.
    // Excluding them reused the wrong PCM after switching Additive/IFFT/Granular/Glyph.
    rawSynthesis:request.machineId==='raw-darkpsy-oscillator'?{
      mode:request.snapshot.synthMode,waveforms:request.snapshot.waveformMix}:null,
    fractaliaDonor:request.machineId==='fractalia-self-carrier'&&(request.snapshot.fractaliaInstrument??__Fractalia.snapshot()).donor?fractaliaDonorSnapshot().key:null,
    fractalia:request.machineId==='fractalia-self-carrier'?__Fractalia.semanticKey(request.snapshot.fractaliaInstrument??__Fractalia.snapshot()):null,
    emilia:request.machineId==='emilia-nodal-carrier'?__Emilia.semanticKey(request.snapshot.emiliaInstrument??__Emilia.snapshot()):null,
    ...(typeof __ForgeVoices!=='undefined'&&__ForgeVoices.is(request.machineId)?{forgeVoice:__ForgeVoices.semanticKey(request.machineId,request.snapshot.forgeVoices)}:null),
    ...(typeof __ForgePassageImplant!=='undefined'&&__ForgePassageImplant.is(request.machineId)?{richTransfer:__ForgePassageImplant.semanticKey(request.snapshot.richTransfer,request.transferPassage)}:null),
    duration:context.durationSec,pitch:context.previewPitchRatio,sampleRate:xt.getContext().sampleRate});
 }
// These are the same sound inputs as the full cache key. Store fields and
// instrument recipes are immutable; grid edits commit through renderVersion.
// Never memoize createProjectSnapshot itself: callers own and may edit that copy.
function __f333ReadyInputs(/** @type {Xen.ForgeWorkspace} */ state,/** @type {string} */ route){
 const machine=route==='carrier'?'raw-darkpsy-oscillator':state.carrierIntegralSelection?.machineId;
 const fractalia=machine==='fractalia-self-carrier'?__Fractalia.snapshot():null;
 return [route,state.spectralData,state.renderVersion,state.spectralData?.carrierDetune??0,
  state.spectralData?.melodicCarrier,state.carrierIntegralSelection,state.carrierIntegralSynthLab,
  state.carrierIntegralHarmonicXplore,state.synthMode,state.waveformMix,
  state.materialExport.bars,state.materialExport.bpm,state.materialExport.beatsPerBar,
  __f3565PitchSemis(),xt.getContext().sampleRate,fractalia,
  fractalia?.donor?fractaliaDonorSnapshot().key:null,
  machine==='emilia-nodal-carrier'?__Emilia.snapshot():null,typeof __ForgeVoices!=='undefined'&&__ForgeVoices.is(machine)?__ForgeVoices.snapshot():null,typeof __ForgePassageImplant!=='undefined'&&__ForgePassageImplant.is(machine)?__ForgePassageImplant.semanticKey():null,__f333CacheReadyRevision];
}
function __f333CachedPreviewReady(/** @type {Xen.ForgeWorkspace} */ state){
 const route=__f333Route(state);
 if(route==='hybrid')return __f333AudiblePCM(__F352Runtime.current()?.buffer);
 if(route==='reference')return __f333AudibleSource(state.sourceAsset);
 // A loaded Audio Body is already available without an asynchronous Forge render.
 if(route==='body')return __f333AudibleSource(state.sourceAsset);
 if((route!=='hearing'&&route!=='carrier')||__f333HearingCache.size===0)return false;
 try{
  const inputs=__f333ReadyInputs(state,route),memo=__f333ReadyMemo;
  if(memo&&inputs.length===memo.inputs.length&&inputs.every((value,i)=>Object.is(value,memo.inputs[i]))&&__f333HearingCache.get(memo.key)===memo.buffer)return memo.ready;
  const request=__f333HearingRequest(state,undefined,route);
  const key=__f333HearingCacheKey(request,IB(request)),buffer=__f333HearingCache.get(key),ready=__f333AudiblePCM(buffer);
  __f333ReadyMemo={inputs,key,buffer,ready};return ready;
 }catch{return false}
}
const /** @type {Set<() => void>} */ __f333StopListeners=new Set();
function __f333OnStop(/** @type {() => void} */ fn){
  if(typeof fn!=='function')return()=>{};
  __f333StopListeners.add(fn);
  return()=>{__f333StopListeners.delete(fn)};
}
function __f333Stop() {
  const forgeLoaded=!globalThis.__XenLazyLoader||globalThis.__XenLazyLoader.isLoaded('chunk','forge-engines');
  if(forgeLoaded)__XenStampFigureAudition.stopAll();
  ++__f333Epoch;
  if(typeof __ForgeTransferTransport!=='undefined')__ForgeTransferTransport.reset();
  if(__f333StopListeners.size){for(const fn of [...__f333StopListeners]){try{fn()}catch{}}}
  if(forgeLoaded&&typeof __PureDieter!=='undefined')__PureDieter.cancel();
  if(forgeLoaded&&typeof __F352Runtime!=='undefined'&&__F352Runtime)__F352Runtime.stop();
  xt.stop();
  xt.invalidateBuffer();
  Vt.stop();
}
function __f333Idle() {
  return {isPlaying:false,playheadPosition:0,showPlayheadMarker:false,activeMediatedBody:null,
    basisHearingTransportBridge:{requestKey:null,optionId:null,machineId:null,phase:'idle',progress:0,loopPreview:false,updatedAt:Date.now()}};
}
function __f333WorkingSource(/** @type {Xen.ForgeWorkspace} */ state) {
  return !!state.sourceAsset && state.sourceAssetContext === 'forge3_main' &&
    state.sourcePreviewMode === 'forge' && state.carrierIntegralSelection.source === 'default';
}
function __f333AttachTransitionGuard(/** @type {Xen.ForgeStore} */ store) {
  let previous=store.getState(),handling=false;
  return store.subscribe(()=>{
    const state=store.getState(),before=previous;previous=state;
    if(handling)return;
    const changed=state.renderVersion!==before.renderVersion||state.synthMode!==before.synthMode||state.waveformMix!==before.waveformMix||state.sourceAsset!==before.sourceAsset||
      state.sourcePreviewMode!==before.sourcePreviewMode||state.sourceAssetContext!==before.sourceAssetContext||
      state.carrierIntegralSelection!==before.carrierIntegralSelection||state.carrierIntegralSynthLab!==before.carrierIntegralSynthLab||
      state.carrierIntegralHarmonicXplore!==before.carrierIntegralHarmonicXplore||
      state.materialExport.bars!==before.materialExport.bars||state.materialExport.bpm!==before.materialExport.bpm||
      state.materialExport.beatsPerBar!==before.materialExport.beatsPerBar||state.materialExport.loopPreview!==before.materialExport.loopPreview;
    if(!changed)return;
    /* TAKT-SNAP-05: the Taktometer (bars / BPM / beats per bar) changes nothing in the RAW source loop: it plays the purple mask of the original audio. When only the meter changed and that loop
       is what plays, it keeps playing (the mask itself already follows live, as with Snap Off). Every other change, and any rendered Forge sound, stops as before. */
    const meterOnly=state.renderVersion===before.renderVersion&&state.synthMode===before.synthMode&&state.waveformMix===before.waveformMix&&state.sourceAsset===before.sourceAsset&&
      state.sourcePreviewMode===before.sourcePreviewMode&&state.sourceAssetContext===before.sourceAssetContext&&state.carrierIntegralSelection===before.carrierIntegralSelection&&
      state.carrierIntegralSynthLab===before.carrierIntegralSynthLab&&state.carrierIntegralHarmonicXplore===before.carrierIntegralHarmonicXplore&&state.materialExport.loopPreview===before.materialExport.loopPreview;
    if(meterOnly&&typeof Id!=='undefined'&&Id.isPlaying?.())return;
    handling=true;
    try{__f333Stop();store.setState(__f333Idle());}finally{handling=false;}
  });
}
function __f333Signature(/** @type {Xen.SpectralGrid} */ grid) {
  const words = new Uint32Array(grid.data.buffer,grid.data.byteOffset,grid.data.length);
  let hash=2166136261;
  for(let i=0;i<words.length;i++) hash=Math.imul(hash^words[i],16777619);
  return `${grid.width}:${grid.height}:${hash>>>0}`;
}
/** Value of a curve at t (0…1). @param {ArrayLike<number> | null | undefined} curve @param {number} t @param {number} fallback */
function __f333Curve(curve,t,fallback) {
  if(!curve?.length) return fallback;
  const at=Math.max(0,Math.min(curve.length-1,t*(curve.length-1))),a=Math.floor(at),b=Math.min(curve.length-1,a+1);
  return curve[a]+(curve[b]-curve[a])*(at-a);
}
/** The notes of a composer as lines for the Forge. @param {Xen.LoopComposer} composer @param {string[]} trackIds @returns {import('../ts/forge/carrierField').CarrierDocument} */
function __f333BuildCarrier(composer,trackIds) {
  const normalized=$n(composer),score=L9e({loopComposer:normalized}).synthPattern;
  const chosen=new Set(trackIds),tracks=new Map(score.tracks.map(t=>[t.id,t]));
  const audible=new Set(normalized.notes.filter(n=>{
    const index=wa(normalized,n);
    return chosen.has(n.trackId)&&!normalized.pitchSteps[index]?.muted;
  }).map(n=>n.id));
  const notes=score.notes.filter(n=>audible.has(n.id)||[...audible].some(id=>n.id.startsWith(id+':'))).map(n=>{
    const track=tracks.get(n.trackId),pitch=w1(n.localField,'pitch-elastic'),gain=w1(n.localField,'dynamic-fade');
    const baseHz=(n.lineHz??score.baseHz)*Math.pow(l9e(score.repetitionModel),n.octaveOffset??0);
    const pitchHz=[],gainCurve=[];
    for(let i=0;i<96;i++) {
      const at=i/95,semitones=__f333Curve(n.compiledPitchSemitones,at,12*pitch(at));
      pitchHz.push(baseHz*Math.pow(2,semitones/12));
      gainCurve.push(Math.max(0,Math.min(1,(n.velocity??.8)*(track?.volume??.8)*
        __f333Curve(n.compiledGainCurve,at,1+.95*gain(at)))));
    }
    return {id:n.id,voiceId:n.id,trackId:n.trackId,startBeat:n.startBeat,durationBeats:n.durationBeats,
      pitchHz,gainCurve,fadeInBeats:n.fadeInBeats??0,fadeOutBeats:n.fadeOutBeats??0};
  });
  return {version:'melodic-carrier-v1',durationBeats:score.bars*score.beatsPerBar,notes,
    tracks:score.tracks.filter(t=>chosen.has(t.id)),origin:'melodic-loop'};
}
/** What sounds in one column of the grid. @param {import('../ts/forge/carrierField').CarrierDocument} document @param {number} x @param {number} width @param {number} height */
function __f333CarrierColumn(document,x,width,height) {
  const beat=(x+.5)/width*document.durationBeats,/** @type {import('../ts/forge/hearing').CarrierPeak[]} */ peaks=[];
  for(const note of document.notes) {
    if(beat<note.startBeat||beat>=note.startBeat+note.durationBeats) continue;
    const at=(beat-note.startBeat)/note.durationBeats,hz=__f333Curve(note.pitchHz,at,220);
    if(!(hz>=20&&hz<=20000)) continue;
    let energy=__f333Curve(note.gainCurve,at,.6);
    if(note.fadeInBeats>0) energy*=Math.min(1,(beat-note.startBeat)/note.fadeInBeats);
    if(note.fadeOutBeats>0) energy*=Math.min(1,(note.startBeat+note.durationBeats-beat)/note.fadeOutBeats);
    if(energy>.00001) peaks.push({id:note.id,voiceId:note.voiceId,trackId:note.trackId,hz,energy,
      logHz:Math.log2(hz),bin:Rt(hz,height),grain:.5});
  }
  return peaks;
}
/** Draws the lines into the grid and attaches them to it. @param {import('../ts/forge/carrierField').CarrierDocument} document @param {Xen.SpectralGrid} grid @returns {import('../ts/forge/carrierField').CarrierDocument} */
function __f333MaterializeCarrier(document,grid) {
  if(document?.version!=='melodic-carrier-v1'||!Array.isArray(document.notes)) throw new Error("Invalid Melodic carrier data.");
  grid.clear();
  for(let x=0;x<grid.width;x++) for(const p of __f333CarrierColumn(document,x,grid.width,grid.height)) {
    // Narrow sub-bin ridge: a fundamental, never a cloud of inferred harmonics.
    const center=Math.max(0,Math.min(grid.height-1,p.bin));
    for(let y=Math.max(0,Math.floor(center)-1);y<=Math.min(grid.height-1,Math.ceil(center)+1);y++) {
      const weight=Math.exp(-.5*((y-center)/.65)**2);
      if(weight>.015) grid.set(x,y,Math.max(grid.get(x,y),p.energy*weight));
    }
  }
  const result={...document,rasterSignature:__f333Signature(grid)};
  grid.melodicCarrier=result;
  return result;
}
/** The lines of the grid; null as soon as something was painted over them. @param {Xen.SpectralGrid} grid @returns {import('../ts/forge/carrierField').CarrierDocument | null} */
function __f333ReadCarrier(grid) {
  const doc=grid.melodicCarrier;
  return doc?.version==='melodic-carrier-v1'&&doc.rasterSignature===__f333Signature(grid)?doc:null;
}
function __f333CarrierSkeleton(/** @type {import('../ts/forge/carrierField').CarrierDocument} */ document,/** @type {Xen.SpectralGrid} */ grid,/** @type {number} */ durationSec) {
  return {width:grid.width,height:grid.height,durationSec,anchorsByTime:Array.from({length:grid.width},(_,x)=>
    __f333CarrierColumn(document,x,grid.width,grid.height).map(p=>({id:`${p.id}:${x}`,voiceId:p.voiceId,trackId:p.trackId,
      timeIndex:x,centerBin:p.bin,centerHz:p.hz,bandwidthBins:1,bandwidthHz:p.hz*.008,
      energy:p.energy,ridgeness:1,continuity:1,regime:/** @type {const} */ ('tonal'),clusterId:null})))};
}
// Readiness, prewarm, Play and export build their raw PCM request here.
// The editable project snapshot remains a private copy owned by this request.
/** @param {Xen.ForgeWorkspace} state @param {import('../ts/forge/hearing').ProgressListener | undefined} progress @param {import('../ts/forge/hearing').HearingRoute} [route] @param {string} [machineOverride] @returns {import('../ts/forge/hearing').HearingRequest} */
function __f333HearingRequest(state,progress,route='hearing',machineOverride) {
  const snapshot=state.createProjectSnapshot();
  const machineId=machineOverride??(route==='carrier'?'raw-darkpsy-oscillator':state.carrierIntegralSelection.machineId);
  const selection=machineOverride?{...state.carrierIntegralSelection,machineId}:state.carrierIntegralSelection;
  return OB({projectName:state.materialExport.name,snapshot,machineId,
    valueSource:'right-override',selection,synthLab:state.carrierIntegralSynthLab,
    harmonicXplore:state.carrierIntegralHarmonicXplore,previewBpm:state.materialExport.bpm,
    previewGain:1,previewPitchSemitones:__f3565PitchSemis(),loopPreview:route==='carrier'||state.materialExport.loopPreview,onRenderProgress:progress});
}
// One DSP dispatch for full Figure Projects and stamp miniatures. The caller
// owns cancellation/cache/playback; synthesis never installs a drawing in pe.
/** @returns {Promise<AudioBuffer>} */
async function __f333SynthesizeHearing(/** @type {import('../ts/forge/hearing').HearingRequest} */ request,/** @type {import('../ts/forge/hearing').HearingContext} */ context,/** @type {import('../ts/forge/hearing').SynthesisControl} */ {check=()=>{},signal,preparedDonorKey,rawRenderer=__PureDieter,transient=false}={}){
 check();const duration=context.durationSec,grid=TR(request.snapshot);
  let buffer;
  const branch=xK(String(request.machineId));
  if(request.machineId==='fractalia-self-carrier') {
    buffer=await __Fractalia.renderCarrier({grid,durationSec:duration,previewPitchRatio:context.previewPitchRatio,instrument:request.snapshot.fractaliaInstrument,preparedDonorKey,onProgress:request.onRenderProgress,signal});
  } else if(request.machineId==='emilia-nodal-carrier') {
    buffer=await __Emilia.renderCarrier({grid,durationSec:duration,previewPitchRatio:context.previewPitchRatio,
      instrument:request.snapshot.emiliaInstrument,onProgress:request.onRenderProgress,signal});
  } else if(typeof __ForgeVoices!=='undefined'&&__ForgeVoices.is(request.machineId)) {
    buffer=await __ForgeVoices.renderCarrier({machineId:request.machineId,grid,durationSec:duration,previewPitchRatio:context.previewPitchRatio,
      instrument:request.snapshot.forgeVoices,onProgress:request.onRenderProgress,signal});
  } else if(typeof __ForgePassageImplant!=='undefined'&&__ForgePassageImplant.is(request.machineId)) {
    buffer=await __ForgePassageImplant.renderCarrier({grid,durationSec:duration,previewPitchRatio:context.previewPitchRatio,
      instrument:request.snapshot.richTransfer,passage:request.transferPassage,onProgress:request.onRenderProgress,signal});
  } else if(branch) {
    const carrier=DR({request,context,spectralData:grid}).rootFollowBuild;
    if(!carrier.summary.eligible) throw new Error(carrier.summary.reason||"The figure is empty.");
    const rendered=await vK({request,context,spectralData:grid,baseHz:AK(carrier.summary.baseHz*context.previewPitchRatio),...branch,check,transient});
    buffer=rendered.buffer;
  } else if(request.machineId==='raw-darkpsy-oscillator') {
    buffer=await rawRenderer.render({grid:__f3565PitchGrid(grid,context.previewPitchRatio),mode:request.snapshot.synthMode,mix:request.snapshot.waveformMix,durationSec:duration,context:xt.getContext(),onProgress:request.onRenderProgress,check});
  } else if(request.machineId==='harmonic-xplore-direct-carrier'||request.machineId==='spektral-synthese-body') {
    const args={spectralData:grid,synthLab:LR(context.synthLab),harmonicXplore:context.harmonicXplore,
      durationSec:duration,previewDurationSec:duration,rootHz:JU(grid,context.previewPitchRatio),gain:context.previewGain,
      onProgress:request.onRenderProgress,cooperative:!!request.onRenderProgress};
    buffer=(request.machineId==='spektral-synthese-body'?await DB(args):await BR(args)).buffer;
  } else throw new Error("This listening mode is unavailable for the active figure.");
 check();return buffer;
}
/** @param {import('../ts/forge/hearing').HearingRequest} request @returns {Promise<import('../ts/forge/hearing').RenderedHearing>} */
async function __f333RenderHearing(request) {
  // Progress is observation, not synthesis. A failed UI consumer must not abort
  // another listener's shared render or remove its in-flight registry entry.
  const publish=(/** @type {import('../ts/forge/hearing').ProgressListener} */ listener,/** @type {number} */ value,/** @type {import('../ts/forge/hearing').HearingJob | undefined} */ job)=>{
    try{
      listener(value);
    }catch(error){
      job?.listeners.delete(listener);
      console.warn('[Forge] Progress listener detached after an error',error);
    }
  };
  // Capture ownership before any asynchronous preparation. Stop during donor
  // analysis cancels this request just as Stop during PCM synthesis does.
  const epoch=typeof __f333Epoch==='number'?__f333Epoch:0;
  const machine=request.machineId;
  if(machine==='fractalia-self-carrier'&&!request.snapshot.fractaliaInstrument)
    request={...request,snapshot:{...request.snapshot,fractaliaInstrument:__Fractalia.snapshot()}};
  if(machine==='emilia-nodal-carrier'&&!request.snapshot.emiliaInstrument)
    request={...request,snapshot:{...request.snapshot,emiliaInstrument:__Emilia.snapshot()}};
  if(typeof __ForgeVoices!=='undefined'&&__ForgeVoices.is(machine)&&!request.snapshot.forgeVoices)
    request={...request,snapshot:{...request.snapshot,forgeVoices:__ForgeVoices.snapshot()}};
  if(typeof __ForgePassageImplant!=='undefined'&&__ForgePassageImplant.is(machine)&&!request.snapshot.richTransfer)
    request={...request,snapshot:{...request.snapshot,richTransfer:__ForgePassageImplant.snapshot()}};
  // A Fractalia material recipe uses the selected purple mask as its Donor.
  // Prepare it before constructing the exact PCM cache key, not after a cache lookup.
  if(machine==='fractalia-self-carrier'&&request.snapshot.fractaliaInstrument.donor)
    await __f3562EnsureDonor();
  const transferRecipe=typeof __ForgePassageImplant!=='undefined'&&__ForgePassageImplant.is(machine)?request.snapshot.richTransfer:null;
  const sourceSpec=transferRecipe?.passageSource;
  const sourceToken=transferRecipe?__ForgePassageImplant.passages.token(sourceSpec):null;
  const preparedDonorKey=machine==='fractalia-self-carrier'&&request.snapshot.fractaliaInstrument.donor?fractaliaDonorSnapshot().key:undefined;
  const isCurrent=()=>epoch===(typeof __f333Epoch==='number'?__f333Epoch:0)&&
    (preparedDonorKey===undefined||preparedDonorKey===fractaliaDonorSnapshot().key)&&
    (sourceToken===null||sourceToken===__ForgePassageImplant.passages.token(sourceSpec));
  const check=()=>{if(!isCurrent())throw new DOMException('Hearing render superseded','AbortError')};
  if(transferRecipe){
    const transferPassage=await __ForgePassageImplant.resolvePassage(transferRecipe,check);
    request={...request,transferPassage};
  }
  check();
  const context=IB(request),duration=context.durationSec;
  // Preview and export share this exact full-cycle buffer. Loop changes playback, not the render.
  context.previewDurationSec=duration;
  context.loopPreview=true;
  const key=__f333HearingCacheKey(request,context);
  const hit=__f333HearingCache.get(key);
  if(hit){__f433RememberHearing(key,hit);if(request.onRenderProgress)publish(request.onRenderProgress,1);return {buffer:hit,cacheKey:key,cacheHit:true,context};}
  const existing=__f447HearingJobs.get(key);
  // Play, automatic preview and export may join the same PCM calculation.
  // Subscribe each consumer, replay completed work, and detach when it settles.
  const listener=request.onRenderProgress;
  const listen=async (/** @type {import('../ts/forge/hearing').HearingJob} */ job)=>{
    try{
      if(listener){job.listeners.add(listener);publish(listener,job.progress,job);}
      return {...await job.promise,context};
    }
    finally{if(listener)job.listeners.delete(listener);}
  };
  if(existing?.epoch===epoch)return listen(existing);
  const abortController=typeof AbortController==='function'?new AbortController():null;
  const unsubStop=abortController?__f333OnStop(()=>{try{abortController.abort()}catch{}}):null;
  /** @type {import('../ts/forge/hearing').HearingJob} */
  const job={epoch,progress:0,listeners:new Set(),promise:/** @type {any} */ (null),abortController};
  const report=(/** @type {number} */ value)=>{
    if(epoch!==(typeof __f333Epoch==='number'?__f333Epoch:0)||!Number.isFinite(value))return;
    const next=Math.max(job.progress,Math.min(.99,Math.max(0,value)));
    if(next===job.progress)return;
    job.progress=next;
    for(const listener of job.listeners)publish(listener,next,job);
  };
  request={...request,onRenderProgress:report};
  // Install before synthesis starts, including synchronous initial callbacks.
  __f447HearingJobs.set(key,job);
  job.promise=Promise.resolve().then(async()=>{
  check();
  // Reconstruct the raster only for a cache miss that owns the render.
  const buffer=await __f333SynthesizeHearing(request,context,{check,signal:abortController?.signal,preparedDonorKey});
  check();
  __f433RememberHearing(key,buffer);
  job.progress=1;for(const listener of job.listeners)publish(listener,1,job);
  return {buffer,cacheKey:key,cacheHit:false,context};
  }).finally(()=>{try{unsubStop?.()}catch{}});
  try{return await listen(job)}finally{if(__f447HearingJobs.get(key)===job)__f447HearingJobs.delete(key)}
}

// F3.56.5: one carrier pitch offset shared across listener and renderers.
function __f3565PitchSemis(){return __F3564Master.getSnapshot().tuning;}
function __f3565PitchRatio(){return 2**(__f3565PitchSemis()/12);}
// Legacy pixel-frequency renderers have no root-pitch parameter. Re-bin only the
// private OFFLINE render copy; the editable figure and persisted JSON stay untouched.
function __f3565PitchGrid(/** @type {Xen.SpectralGrid} */ grid,/** @type {number} */ ratio){
 if(!grid||!Number.isFinite(ratio)||Math.abs(ratio-1)<1e-10)return grid;
 const width=grid.width,height=grid.height,shift=height*Math.log(ratio)/Math.log(1000);
 /** @type {Xen.SpectralGrid} */
 const output=new ph(width,height); output.melodicCarrier=grid.melodicCarrier??null;
 for(let y=0;y<height;y++){
  const pos=y+shift,lo=Math.floor(pos),t=pos-lo;
  if(lo>=height||lo+1<0)continue;
  for(let x=0;x<width;x++){
   const a=lo>=0&&lo<height?grid.get(x,lo):0;
   const b=lo+1>=0&&lo+1<height?grid.get(x,lo+1):0;
   output.set(x,y,a*(1-t)+b*t);
   const ga=lo>=0&&lo<height?grid.getGrain(x,lo):.5;
   const gb=lo+1>=0&&lo+1<height?grid.getGrain(x,lo+1):.5;
   output.setGrain(x,y,ga*(1-t)+gb*t);
  }
 }
 return output;
}
// Shift only the voice reference of the frozen carrier support. No extra
// transpose in the donor material config, so Cecilia and donor never double-tune.
function __f3565PitchSupport(/** @type {any} */ support,/** @type {number} */ semitones){
 if(!support||!semitones)return support;
 const plan=support.plan,root=plan.rootReferenceHz*2**(semitones/12);
 return Object.freeze({...support,plan:Object.freeze({...plan,rootReferenceHz:root})});
}
// F3.56.4: transport-level controls; not part of saved Donor recipes or source PCM.
const __F3564Master=(()=>{
 const /** @type {Set<() => void>} */ listeners=new Set();
 /** @type {import('../ts/forge/hearing').ForgeMaster} */
 let state=Object.freeze({tuning:0,volume:100,revision:0});
 const subscribe=(/** @type {() => void} */ fn)=>(listeners.add(fn),()=>listeners.delete(fn));
 return Object.freeze({subscribe,getSnapshot:()=>state,set(/** @type {'tuning' | 'volume'} */ name,/** @type {number} */ value){
  if(!['tuning','volume'].includes(name)||!Number.isFinite(value))return;
  const bound=name==='tuning'?Math.max(-12,Math.min(12,value)):Math.max(0,Math.min(400,value));
  if(state[name]===bound)return;
  state=Object.freeze({...state,[name]:bound,revision:state.revision+1});
  for(const listener of listeners)listener();
  if(name==='volume')__f3564UpdateLiveGain();
 }});
})();
// Live Forge-Donor listening controls the EXISTING audio-engine gain node;
// exports instead apply the equivalent transform to an independent PCM copy.
let /** Sound that plays now, and its volume. @type {{ buffer: AudioBuffer, node: GainNode } | null} */ __f3564Live=null;
const /** @type {WeakMap<AudioBuffer, number>} */ __f3564PeakMemo=new WeakMap();
function __f3564BufferPeak(/** @type {AudioBuffer} */ buffer){
 if(__f3564PeakMemo.has(buffer))return /** @type {number} */ (__f3564PeakMemo.get(buffer));
 let peak=0;
 for(let c=0;c<buffer.numberOfChannels;c++){
  const samples=buffer.getChannelData(c);
  for(let i=0;i<samples.length;i++)peak=Math.max(peak,Math.abs(samples[i]));
 }
 __f3564PeakMemo.set(buffer,peak);
 return peak;
}
function __f3564SafeGain(/** @type {AudioBuffer} */ buffer,/** @type {number} */ volume){
 if(volume===100)return 1;
 const gain=volume/100,peak=__f3564BufferPeak(buffer);
 return peak>0?Math.min(gain,.985/peak):gain;
}
function __f3564ActivateLiveGain(/** @type {AudioBuffer} */ buffer){
 const node=xt.__f340OutputGain;
 if(!node||!xt.isPlaying)return;
 __f3564Live={buffer,node};
 __f3564UpdateLiveGain();
}
function __f3564UpdateLiveGain(){
 const live=__f3564Live;
 if(!live||!xt.isPlaying||xt.__f340OutputGain!==live.node||xt.__f340PreviewSession?.buffer!==live.buffer)return;
 const context=xt.getContext(),gain=__f3564SafeGain(live.buffer,__F3564Master.getSnapshot().volume);
 live.node.gain.cancelScheduledValues(context.currentTime);
 live.node.gain.setTargetAtTime(gain,context.currentTime,.008);
}
// Gain is applied on a COPY after synthesis, so revising the transport volume
// never destroys a cached raw PCM result. A shared, full-buffer peak guard
// prevents hard clipping on WAV/FLAC/material export when boosting quiet donors.
function __f3564ApplyGain(/** @type {AudioBuffer} */ original){
 const volume=__F3564Master.getSnapshot().volume;
 if(volume===100)return original;
 const channels=original.numberOfChannels;
 const buffer=xt.getContext().createBuffer(channels,original.length,original.sampleRate);
 const safeGain=__f3564SafeGain(original,volume);
 for(let c=0;c<channels;c++){
  const src=original.getChannelData(c),dst=buffer.getChannelData(c);
  for(let i=0;i<src.length;i++)dst[i]=src[i]*safeGain;
 }
 return buffer;
}

function __f352Enabled(){return __F341Workbench.getConfig().params.materialPilot===true;}
async function LU(/** @type {Xen.SpectralGrid} */ e,/** @type {number} */ t,n={}){
 const material=n.draft?n.draft.config.params.materialPilot:__f352Enabled();
 return material?__F352Runtime.play(pe.getState(),n):__f352LegacyPlayDonor(e,t,n);
}
async function KO(/** @type {Xen.SpectralGrid} */ e,/** @type {number} */ t,returnPcmBuffer=false){if(!__f352Enabled())return __f352LegacyExportDonor(e,t,returnPcmBuffer);const artifact=await __F352Runtime.render();return returnPcmBuffer?artifact.buffer:xt.encodeSamplesToWAV(artifact.pcm,artifact.sampleRate);}
function __f333PhraseListening(/** @type {Xen.ForgeWorkspace} */ state){
 return typeof __forgeRichActive==='function'&&
  (__F35611DonorIntent||(!__forgeSelfMachine(state.carrierIntegralSelection?.machineId)&&Vt.getSnapshot().selected))&&
  __forgeRichActive(__F341Workbench.getConfig().params);
}
/** The way of listening that counts now. @param {Xen.ForgeWorkspace} state @returns {import('../ts/forge/hearing').HearingRoute} */
function __f333Route(state) {
  if(__f333PhraseListening(state))return 'hybrid';
  // F3.5: the EXPLICIT selected Donor hearing mode always beats a stale Emilia/Fractalia machine.
  // Never silently play the previous carrier when the donor is not prepared.
  if(__F35611DonorIntent){
    if(!Vt.getSnapshot().selected)return 'donor-pending';
    return __f352Enabled()?'hybrid':'donor';
  }
  // When no explicit choice exists, stored machine choices retain their earlier semantics.
  if(__forgeSelfMachine(state.carrierIntegralSelection?.machineId))return 'hearing';
  if(Vt.getSnapshot().selected&&__f352Enabled()) return 'hybrid';
  if(Vt.getSnapshot().selected) return 'donor';
  if(state.sourceAsset&&state.sourcePreviewMode!=='forge') return 'reference';
  if(state.carrierIntegralSelection.source!=='default') return 'hearing';
  if(__f333WorkingSource(state)) return 'body';
  return 'carrier';
}
/** @param {Xen.ForgeWorkspace} state @param {import('../ts/forge/hearing').HearingOptions} [options] @returns {Promise<import('../ts/forge/hearing').CurrentSound>} */
async function __f333RenderCurrentRaw(state,options={}) {
  // A prepared/cache donor wins over a newly painted purple mask. When no mask
  // is committed, Play/Save prepares the current mask automatically via the
  // same resolver used by the primary transport; never demand another click.
  if(__f333Route(state)==='donor-pending'){
    const epoch=__f333Epoch,source=state.sourceAsset;
    if(typeof __ForgeNavigatorSample!=='undefined'&&__ForgeNavigatorSample.current()&&
        (__ForgeNavigatorSample.snapshot().previewBusy||__ForgeNavigatorSample.snapshot().busy))
      __ForgeNavigatorSample.update({message:'Preparing donor timbre …'});
    await __f3562EnsureDonor();
    if(epoch!==__f333Epoch||pe.getState().sourceAsset!==source)
      throw new DOMException('Donor preparation superseded','AbortError');
    if(!Vt.selectDonor())throw Error('The chosen donor could not be prepared.');
    state=pe.getState();
  }
  const duration=Zp(state.materialExport.bars,state.materialExport.bpm,state.materialExport.beatsPerBar),route=__f333Route(state);
  if(route==='donor-pending')throw Error('No valid donor is available for the selected listening mode.');
  if(route==='hybrid'){const artifact=await __F352Runtime.render(state);return {buffer:artifact.buffer,duration:artifact.durationSec,route,artifact};}
  if(route==='donor') return options.flacBuffer?{buffer:await KO(state.spectralData,duration,true),duration,route}:{blob:await KO(state.spectralData,duration),duration,route};
  if(route==='reference') {
    const source=/** @type {Xen.SourceAsset} */ (state.sourceAsset),full=state.sourcePreviewMode==='sourceFull',start=full?0:source.importStartSec;
    const frames=Math.min(source.monoSamples.length-Math.round(start*source.sampleRate),
      Math.round((full?source.originalDuration:source.importDurationSec)*source.sampleRate));
    const buffer=xt.getContext().createBuffer(1,Math.max(1,frames),source.sampleRate);
    buffer.copyToChannel(source.monoSamples.subarray(Math.round(start*source.sampleRate),Math.round(start*source.sampleRate)+frames),0);
    return {buffer,duration:buffer.duration,route};
  }
  if(route==='hearing'||route==='carrier') return {...await __f333RenderHearing(__f333HearingRequest(state,options.onProgress,route)),duration,route};
  if(route==='body') {
    const buffer=options.audioMode==='body'?xt.renderFromMediatedAudioBodyToBuffer(
      state.activeMediatedBody??FR(state.spectralData,ys(),state.sourceAsset),{sourceAsset:state.sourceAsset,loopDurationSec:duration,renderMode:'body_contract_preview'}):
      xt.renderForge3BodyPreviewToBuffer(state.sourceAsset,state.spectralData,ys(),duration);
    return {buffer,duration,route};
  }
  throw new Error('Unsupported Forge listening route: '+route);
}
/** … with the transport volume. @param {Xen.ForgeWorkspace} state @param {import('../ts/forge/hearing').HearingOptions} [options] @returns {Promise<import('../ts/forge/hearing').CurrentSound>} */
async function __f333RenderCurrent(state,options={}) {
 const needsGain=__F3564Master.getSnapshot().volume!==100;
 const result=await __f333RenderCurrentRaw(state,needsGain?{...options,flacBuffer:true}:options);
 if(!needsGain||!result.buffer)return result;
 return {...result,buffer:__f3564ApplyGain(result.buffer),signalBuffer:result.buffer,blob:undefined};
}
// Audition both transfer methods with the same transport, including an explicit
// Workshop preview whose method differs from the committed Forge listening mode.
/** @param {'phrase' | 'original' | 'spectral' | string} mode @param {import('../ts/forge/hearing').HearingOptions} options */
async function __f333PlayRichTransfer(mode,options){
 const state=options.state??pe.getState();
 if(mode==='phrase')return __F352Runtime.play(state,options);
 const current=/** @type {() => boolean} */ (options.isCurrent);
 let /** @type {AudioBuffer} */ buffer,/** @type {number} */ duration;
 if(mode==='original'){
  const passage=await __ForgePassageImplant.resolvePassage();
  if(!current())return false;
  buffer=xt.getContext().createBuffer(passage.left===passage.right?1:2,passage.left.length,passage.rate);
  buffer.copyToChannel(passage.left,0);
  if(buffer.numberOfChannels===2)buffer.copyToChannel(passage.right,1);
  duration=buffer.duration;
 }else{
  const request=__f333HearingRequest(state,options.onProgress,'hearing',__ForgePassageImplant.machineId);
  const rendered=await __f333RenderHearing(request);
  if(!current())return false;
  if(!__f333AudiblePCM(rendered.buffer))throw Error('The transfer has no audible signal. Check the carrier and passage.');
  buffer=__f3564ApplyGain(rendered.buffer);
  duration=rendered.context.durationSec;
 }
 return xt.playBufferInternal(buffer,buffer.duration,options.fromPosition??0,options.onPosition,options.onEnd,{
  isCurrent:current,playbackRate:1,loopPreview:mode!=='original'&&!!state.materialExport.loopPreview,
  lifecycleMode:'forge-transfer-'+mode,
  ...(mode==='spectral'?{beatGuide:{...state.materialExport,loopDurationSec:duration}}:{})
 });
}
/** @param {Xen.ForgeWorkspace} state @param {import('../ts/forge/hearing').HearingOptions} [options] */
async function __f333PlayCurrent(state,options={}) {
  // Transport Play and "Listen to Figure with Donor" share the exact same lazy
  // mask resolution. Never require the user to press "Extract Timbre" first.
  const requestedEpoch=__f333Epoch;
  if(!__f333PhraseListening(state)&&(__F35611DonorIntent||(!__forgeSelfMachine(state.carrierIntegralSelection?.machineId)&&Vt.getSnapshot().selected))){
    await __f3562EnsureDonor();
    if(__f333Epoch!==requestedEpoch)return false; // Stop/cancel during analysis
    if(!Vt.selectDonor())throw Error("The selected donor mask could not be prepared.");
    state=pe.getState();
  }
  const epoch=__f333Epoch,revision=state.renderVersion,source=state.sourceAsset,route=__f333Route(state);
  const current=()=>epoch===__f333Epoch&&pe.getState().renderVersion===revision&&pe.getState().sourceAsset===source&&__f333Route(pe.getState())===route;
  if(typeof __ForgeTransferTransport!=='undefined'){
   if(route==='hybrid'&&__f333PhraseListening(state))return __ForgeTransferTransport.start('phrase',{...options,state});
   if(route==='hearing'&&typeof __ForgePassageImplant!=='undefined'&&__ForgePassageImplant.is(state.carrierIntegralSelection?.machineId))
    return __ForgeTransferTransport.start('spectral',{...options,state});
  }
  if(route==='hybrid') return __F352Runtime.play(state,options);
  if(route==='donor'&&__F3564Master.getSnapshot().volume===100) return LU(state.spectralData,Zp(state.materialExport.bars,state.materialExport.bpm,state.materialExport.beatsPerBar),
    {...options,isCurrent:current,loopPreview:state.materialExport.loopPreview});
  const rendered=await __f333RenderCurrent(state,options);
  if(!current())return false;
  if(!__f333AudiblePCM(rendered.signalBuffer??rendered.buffer))
   throw Error('The selected listening mode has no audible signal. Check the carrier figure and sound source.');
  const played=await xt.playBufferInternal(/** @type {AudioBuffer} */ (rendered.buffer),/** @type {AudioBuffer} */ (rendered.buffer).duration,options.fromPosition??0,
    p=>{if(current())options.onPosition?.(p)},()=>{if(current())options.onEnd?.()},
    {isCurrent:current,playbackRate:1,loopPreview:route!=='reference'&&!!state.materialExport.loopPreview,lifecycleMode:`forge-f333-${route}`,
      beatGuide:{...state.materialExport,loopDurationSec:rendered.duration}});
  return played&&current();
}
/* Navigator routing always cuts the audible listening mode, not the source or
   spectrogram. Rendering is offline and guarded against stale selection changes. */
function __f333NavigatorTypedName(){return String(__ForgeNavigatorSample.snapshot().nameDraft||'')
 .replace(/[\x00-\x1f<>:"/\\|?*]/g,' ').replace(/\s+/g,' ').trim()
 .replace(/\.wav$/i,'').replace(/[. ]+$/g,'').slice(0,74);}
function __f333NavigatorName(/** @type {string} */ projectName){
 // Project Name is a local editable draft in the rack. Read the visible draft
 // at export, rather than silently using the older persisted material name.
 const draft=typeof document!=='undefined'?
  /** @type {HTMLInputElement | null} */ (document.querySelector('[data-forge-project-save-in-rack="true"] input[aria-label="Project Name"]'))?.value:null;
 return __f333NavigatorTypedName()||String(draft||projectName||'Forge').trim().slice(0,74)||'Forge';
}
async function __f333RenderNavigatorClip(/** @type {import('../ts/forge/forgeState').NavigatorSelection} */ selected,{oneShot=false,maxSeconds=/** @type {number | null} */ (null),float=false}={}){
 if(!selected||__ForgeNavigatorSample.current()!==selected)throw Error('Navigator selection is no longer valid.');
 const state=pe.getState(),revision=state.renderVersion,source=state.sourceAsset,
       route=__f333Route(state),masterRevision=__F3564Master.getSnapshot().revision,
       hybridIdentity=route==='hybrid'&&!__f333PhraseListening(state)?__F352Runtime.identity(state):null;
 const epoch=__f333Epoch;
 const result=await __f333RenderCurrent(state,{flacBuffer:true});
 if(epoch!==__f333Epoch||__ForgeNavigatorSample.current()!==selected||pe.getState().renderVersion!==revision||
    pe.getState().sourceAsset!==source||__f333Route(pe.getState())!==route||
    __F3564Master.getSnapshot().revision!==masterRevision||
    (hybridIdentity&&__F352Runtime.identity()!==hybridIdentity))
   throw Error('Figure or listening mode changed during navigator export.');
 const buffer=/** @type {AudioBuffer} */ (result.buffer);
 if(!buffer?.length||!buffer.sampleRate)throw Error('No playable PCM available for this listening mode.');
 const start=Math.min(buffer.length-1,Math.floor(selected.start*buffer.length));
 const requestedEnd=Math.min(buffer.length,Math.max(start+1,Math.ceil(selected.end*buffer.length)));
 // Role cap = one free-phase bar of the current Live Room. Not a new sample store.
 // Shared Forge sample export has a separate 5-second safe-sample bound.
 const clock=oneShot?__XenMainRoomSessionBridge.liveClock():null;
 const oneBarSec=oneShot?__XenOneShotAssignments.barSeconds(clock?.bpm,clock?.beatsPerBar):null;
 const exportMaxSec=oneShot?oneBarSec:maxSeconds;
 const maxFrames=Number.isFinite(/** @type {number} */ (exportMaxSec))&&/** @type {number} */ (exportMaxSec)>0?Math.max(1,Math.floor(/** @type {number} */ (exportMaxSec)*buffer.sampleRate)):requestedEnd-start;
 const end=Math.min(requestedEnd,start+maxFrames);
 const frames=end-start,seconds=frames/buffer.sampleRate;
 if(seconds<.025)throw Error('Navigator sample selection must be at least 25 ms.');
 const channels=[];let peak=0;
 const fade=Math.min(Math.floor(buffer.sampleRate*.003),Math.floor(frames/4));
 for(let ch=0;ch<Math.min(2,buffer.numberOfChannels||1);ch++){
  const pcm=new Float32Array(frames),sourcePcm=buffer.getChannelData(ch);
  for(let i=0;i<frames;i++){
   let value=sourcePcm[start+i];
   if(!Number.isFinite(value))throw Error('The selected audio contains invalid samples. Nothing was exported.');
   if(fade){if(i<fade)value*=i/fade;if(i>frames-1-fade)value*=(frames-1-i)/fade;}
   pcm[i]=value;peak=Math.max(peak,Math.abs(value));
  }channels.push(pcm);
 }
 if(peak<1e-8)throw Error('The selected region is silent. Nothing was exported.');
 const wav=float?await __xenRecorderFloatWav(channels[0],channels[1]||channels[0],buffer.sampleRate):channels.length===1?xt.encodeSamplesToWAV(channels[0],buffer.sampleRate):gU(channels,buffer.sampleRate);
 return {blob:wav instanceof Blob?wav:new Blob([wav],{type:'audio/wav'}),durationSec:seconds};
}
/* W06 — direct audition-to-editor bridge. No sample store and no parallel DSP.
   The Wave Editor receives the same rendered listening mode as Play, limited to
   the Navigator's complete mask if selected (not Save as Sample's 5 s cap). */
/* ROOM4-03: target 'multitrack' shares the render and the stale-checks; it keeps the
   whole figure as Float32 WAV (lossless) and hands it to __XenMultitrackInbox. */
async function __f333SendToEditor(target='editor'){
 const toMultitrack=target==='multitrack',where=toMultitrack?'Multitrack':'Editor';
 if(toMultitrack&&!globalThis.__XenMultitrackInbox){__ForgeNavigatorSample.update({message:'Multitrack is not available in this build.'});return false}
 const selection=__ForgeNavigatorSample.current(),sampleState=__ForgeNavigatorSample.snapshot();
 if(sampleState.busy)return false;
 const name=__f333NavigatorName(pe.getState().materialExport?.name);
 __ForgeNavigatorSample.update({busy:true,message:'Preparing current listening mode for '+where+' …'});
 try{
  let state=pe.getState();
  // Match Play's donor preflight, including an already selected library donor.
  if(!__f333PhraseListening(state)&&(__F35611DonorIntent||(!__forgeSelfMachine(state.carrierIntegralSelection?.machineId)&&Vt.getSnapshot().selected))){
   const before=__f333Epoch,asset=state.sourceAsset;
   await __f3562EnsureDonor();
   if(before!==__f333Epoch||pe.getState().sourceAsset!==asset)throw new DOMException('Sound changed during donor preparation.','AbortError');
   if(!Vt.selectDonor())throw Error('The selected donor could not be prepared.');
   state=pe.getState();
  }
  const epoch=__f333Epoch,revision=state.renderVersion,asset=state.sourceAsset,
    mode=__ForgeListeningMode.value(),route=__f333Route(state),masterRevision=__F3564Master.getSnapshot().revision,
    hybridIdentity=route==='hybrid'&&!__f333PhraseListening(state)?__F352Runtime.identity(state):null;
  let /** @type {Blob} */ blob;
  if(selection){
   // The canonical Navigator renderer already checks mask, route, revisions and
   // volume. No extra trim, no 5-second safety cap for an editor transfer.
   const clip=await __f333RenderNavigatorClip(selection,{maxSeconds:null,float:toMultitrack});
   blob=clip.blob;
  }else{
   const rendered=await __f333RenderCurrent(state,{flacBuffer:true});
   const buffer=/** @type {AudioBuffer} */ (rendered.buffer);
   if(!buffer?.length||!buffer.sampleRate||!__f333AudiblePCM(rendered.signalBuffer??buffer))
    throw Error('The selected listening mode has no audible audio to edit.');
   const channels=Array.from({length:Math.min(2,buffer.numberOfChannels||1)},(_,ch)=>buffer.getChannelData(ch));
   const wav=toMultitrack?await __xenRecorderFloatWav(channels[0],channels[1]||channels[0],buffer.sampleRate):channels.length===1?xt.encodeSamplesToWAV(channels[0],buffer.sampleRate):gU(channels,buffer.sampleRate);
   blob=wav instanceof Blob?wav:new Blob([wav],{type:'audio/wav'});
  }
  if(epoch!==__f333Epoch||pe.getState().renderVersion!==revision||pe.getState().sourceAsset!==asset||
      __ForgeListeningMode.value()!==mode||__f333Route(pe.getState())!==route||
      __F3564Master.getSnapshot().revision!==masterRevision||
      (hybridIdentity&&__F352Runtime.identity()!==hybridIdentity)||
      (selection&&__ForgeNavigatorSample.current()!==selection))
   throw new DOMException('Selection or listening mode changed. Nothing was sent.','AbortError');
  const safe=name.replace(/[\\/<>:"|?*]/g,' ').trim()||'Forge';
  if(toMultitrack){
   const sent=await globalThis.__XenMultitrackInbox.sendBlob({blob,name:safe+(selection?' · Selection':''),origin:'spectral-forge',bpm:Number(state.materialExport?.bpm)||null});
   __ForgeNavigatorSample.update({message:'🎚 Sent to Multitrack · new track'+(sent.sourceBpm?' · '+sent.sourceBpm+' BPM':'')+' · '+(selection?'Navigator selection':'Whole figure')});
   return true;
  }
  const file=new File([blob],safe+(selection?' · Selection':' · Whole Figure')+'.wav',{type:'audio/wav',lastModified:Date.now()});
  await new Promise((resolve,reject)=>{
   const request={file,claimed:false,resolve,reject};
   window.dispatchEvent(new CustomEvent('xensonar:forge:send-to-editor-file',{detail:request}));
   if(!request.claimed)reject(Error('Audio Import / Wave Editor is not mounted. Open Material Forge → SpectralForge.'));
  });
  __ForgeNavigatorSample.update({message:'✂ Sent to Editor · '+(selection?'Navigator selection':'Whole figure')+' · '+__f333CurrentLabel(state)});
  return true;
 }catch(error){
  __ForgeNavigatorSample.update({message:where+' transfer failed · '+(error?.message||'Unknown error')});
  return false;
 }finally{__ForgeNavigatorSample.update({busy:false});}
}
function __ForgeSendToEditorButton(){
 const snapshot=P.useSyncExternalStore(__ForgeNavigatorSample.subscribe,__ForgeNavigatorSample.snapshot,__ForgeNavigatorSample.snapshot);
 return P.createElement('button',{type:'button','data-forge-send-to-editor':true,
  'aria-label':'Send currently audible listening mode to Editor',
  title:'✂ Send the currently selected listening mode, including the currently chosen timbre, to the Wave Editor · purple Navigator mask if selected, otherwise whole figure',
  disabled:snapshot.busy,onClick:()=>void __f333SendToEditor(),
  className:'f35-rack-send-editor rounded border border-fuchsia-700 bg-fuchsia-950/45 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-900 disabled:opacity-50'},
  snapshot.busy?'Preparing …':'Send to Editor');
}
/* LINE-IN-01: record what the speakers play – the sound of a browser tab (e.g. a YouTube video) or the whole system, or an input such
   as Line-In, Stereo Mix or a loopback ("Monitor of …" on Linux) – lossless (32-bit float, stereo, no voice processing) straight into
   Import Audio. The capture core is the Multitrack's (__XenAudioCapture); the hand-over is the existing "Send to Editor" path. Cold:
   no device, context or timer exists until Rec. */
const __XEN_LINEIN_MAX_SEC=30*60,__XEN_LINEIN_SRC_KEY='xensonar.lineIn.source.v1';
const __xenNiceDevice=(l,i)=>{l=(l||'').trim();if(!l)return'Input '+(i+1);return l.replace(/^monitor of\s*/i,'').replace(/^default\s*[-–:]\s*/i,'').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i,'').replace(/\banalog stereo\b/i,'(analog stereo)').replace(/^built-?in audio\s*/i,'Built-in audio ')};
const __xenLineInLoopback=/monitor|stereo ?mix|stereomix|loopback|blackhole|vb-?audio|cable output|what u hear|soundflower|wave ?out|mix ?out/i;
function __ForgeLineInButton(){
 const h=P.createElement,md=typeof navigator!=='undefined'?navigator.mediaDevices:null;
 const canShare=!!md?.getDisplayMedia&&!/firefox/i.test(navigator.userAgent||'');
 const [open,setOpen]=P.useState(false),[pos,setPos]=P.useState(null),[devices,setDevices]=P.useState([]),[phase,setPhase]=P.useState('idle'),[msg,setMsg]=P.useState(''),[secs,setSecs]=P.useState(0),[lv,setLv]=P.useState([0,0,false]);
 const [src,setSrcRaw]=P.useState(()=>{let v='';try{v=localStorage.getItem(__XEN_LINEIN_SRC_KEY)||''}catch{}return v||(canShare?'share':'device:')});
 const setSrc=(/** @type {string} */ v)=>{setSrcRaw(v);try{localStorage.setItem(__XEN_LINEIN_SRC_KEY,v)}catch{}};
 const btnRef=P.useRef(/** @type {HTMLSpanElement | null} */ (null)),popRef=P.useRef(/** @type {HTMLDivElement | null} */ (null)),run=P.useRef(null);
 const clock=(/** @type {number} */ t)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
 const listDevices=async (/** @type {boolean} */ ask)=>{if(!md?.enumerateDevices)return;let /** @type {MediaStream | null} */ held=null;try{if(ask){try{held=await md.getUserMedia({audio:true})}catch(e){/* MIC-DEVICES-02: a refused / empty request must not hide what the browser DOES list; say what happened below the list */const n=e?.name;setMsg(n==='NotFoundError'?'The browser reports no audio input for this page (error: no device). Check that the system has an input / monitor device and that this browser may use it (system sound settings; for Opera GX also its site settings). The share option above (tab or system sound) does not need a device.':n==='NotAllowedError'?'The browser did not allow audio input (answered without asking). Site icon in the address bar → Microphone → Allow, then reload.':'Audio input could not be opened: '+(e?.message||n))}}/* Firefox names the devices only while a capture is open: list first, then close */
   /* MIC-DEVICES-01: without a permission Chromium lists ONE nameless entry (deviceId ''), Firefox none: that is not a choice. Real entries (with an id) are kept once each; "default" / "communications" are the browser's aliases. */
   const seen=new Set();setDevices((await md.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId!=='default'&&d.deviceId!=='communications'&&(!d.deviceId||!seen.has(d.deviceId)&&seen.add(d.deviceId))));held?.getTracks().forEach(t=>t.stop())}catch(e){held?.getTracks().forEach(t=>t.stop());setMsg('Device list: '+(e?.name==='NotAllowedError'?'the browser refused without asking – click the site icon in the address bar → Microphone → Allow, then reload.':(e?.message||e)))}};
 P.useEffect(()=>{if(!open||!md?.addEventListener)return;const f=()=>listDevices(false);md.addEventListener('devicechange',f);return()=>md.removeEventListener('devicechange',f)},[open]);
 P.useEffect(()=>{if(open)listDevices(false)},[open]);
 /* MIC-PROMPT-01: the browser's permission question is asked only by an explicit click ("Allow & show names" or Rec), never by merely opening the panel: an unasked, dismissed question is remembered by some browsers as "blocked" and then the Microphone is silently refused. */
 P.useEffect(()=>{const f=()=>setOpen(true);window.addEventListener('xensonar:forge:linein-open',f);return()=>window.removeEventListener('xensonar:forge:linein-open',f)},[]);
 // the panel sits under (or above) the button in a fixed layer and follows scrolling
 P.useLayoutEffect(()=>{if(!open)return;let raf=0;const place=()=>{raf=0;const b=btnRef.current?.getBoundingClientRect();if(!b)return;const w=Math.min(420,innerWidth-16),H=popRef.current?.offsetHeight||360;
   const left=Math.max(8,Math.min(b.right-w,innerWidth-w-8)),below=innerHeight-b.bottom-8;setPos(below>=H||below>=b.top-8?{left,top:b.bottom+6,width:w}:{left,bottom:innerHeight-b.top+6,width:w})};
  const sch=()=>{if(!raf)raf=requestAnimationFrame(place)};place();addEventListener('scroll',sch,true);addEventListener('resize',sch);return()=>{removeEventListener('scroll',sch,true);removeEventListener('resize',sch);if(raf)cancelAnimationFrame(raf)}},[open,phase]);
 P.useEffect(()=>()=>{const r=run.current;run.current=null;if(r){clearInterval(r.tick);__XenAudioCapture.finish(r.h).catch(()=>{});r.ctx.close().catch(()=>{})}},[]);
 const deviceId=src.startsWith('device:')?src.slice(7):'';
 async function start(){
  if(run.current||!globalThis.__XenAudioCapture)return;setMsg('');setPhase('requesting');let /** @type {AudioContext | null} */ ctx=null,/** @type {MediaStream | null} */ stream=null;
  try{
   if(src==='share'){
    if(!canShare)throw Error('This browser cannot share a tab’s sound. Use an input device (loopback) instead.');
    setMsg('Choose the tab (or screen) that plays the sound and switch on “Share tab audio” / “Share system audio”.');
    const s=await md.getDisplayMedia(/** @type {any} */ ({video:true,audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,suppressLocalAudioPlayback:false},systemAudio:'include',selfBrowserSurface:'exclude',surfaceSwitching:'include'}));
    s.getVideoTracks().forEach(t=>t.stop());const at=s.getAudioTracks();if(!at.length)throw Error('No sound was shared. Choose the tab again and switch on “Share tab audio”.');stream=new MediaStream(at);
   }else{if(!md?.getUserMedia)throw Error('This page cannot open an audio input (it needs HTTPS or localhost).');stream=await md.getUserMedia(__XenAudioCapture.constraints(deviceId||undefined))}
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext;ctx=new AC({latencyHint:'playback'});if(ctx.state!=='running')await ctx.resume();
   const hd=await __XenAudioCapture.attach(ctx,stream),t0=performance.now(),buf=new Float32Array(1024);let peakHold=false;
   const tick=setInterval(()=>{const t=(performance.now()-t0)/1000;setSecs(t);if(hd.tap){const pk=(/** @type {AnalyserNode} */ an)=>{an.getFloatTimeDomainData(buf);let m=0;for(const v of buf)m=Math.max(m,Math.abs(v));return m};const l=pk(hd.tap.a),r=pk(hd.tap.b);peakHold=peakHold||l>=.999||r>=.999;setLv([l,r,peakHold])}
    if(t>=__XEN_LINEIN_MAX_SEC)stop()},120);
   run.current={ctx,h:hd,tick};for(const t of stream.getAudioTracks())t.onended=()=>stop();
   const label=src==='share'?'shared sound':(devices.find(d=>d.deviceId===deviceId)?.label||'audio input');setPhase('recording');setMsg('Recording '+label+' · lossless 32-bit float · max '+clock(__XEN_LINEIN_MAX_SEC)+'.');
  }catch(e){try{stream?.getTracks().forEach(t=>t.stop())}catch{}try{ctx?.close()}catch{}setPhase('idle');
   setMsg(e?.name==='NotAllowedError'?'Access was not allowed (or the share dialog was closed).':e?.name==='NotFoundError'?(deviceId?'This input device is not available (any more). Pick another one.':'The browser sees no audio input at all. Use “Browser tab or system sound” above, or check the system / browser audio input settings.'):String(e?.message||e))}
 }
 async function stop(discard=false){
  const r=run.current;if(!r)return;run.current=null;clearInterval(r.tick);setPhase(discard?'idle':'saving');
  try{const cap=await __XenAudioCapture.finish(r.h);r.ctx.close().catch(()=>{});if(discard){setMsg('Recording discarded.');return}
   let [L,R]=cap.channels,a=0,b=L.length;while(a<b&&L[a]===0&&R[a]===0)a++;while(b>a&&L[b-1]===0&&R[b-1]===0)b--;// digital silence at the edges (before the share started) is no sound
   if(b-a<cap.sampleRate*.2)throw Error('Nothing was recorded (silence). Is the sound playing, and is the right source chosen?');
   L=L.slice(a,b);R=R.slice(a,b);const blob=await __xenRecorderFloatWav(L,R,cap.sampleRate),stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);
   const file=new File([blob],'Line-In '+stamp+'.wav',{type:'audio/wav',lastModified:Date.now()});
   await new Promise((resolve,reject)=>{const request={file,claimed:false,resolve,reject};window.dispatchEvent(new CustomEvent('xensonar:forge:send-to-editor-file',{detail:request}));if(!request.claimed)reject(Error('Import Audio is not open. Open Material Forge → Import Audio and record again.'))});
   setMsg('Loaded into Import Audio: '+clock(L.length/cap.sampleRate)+' · '+cap.sampleRate+' Hz · stereo · lossless.');setPhase('idle');
  }catch(e){setPhase('idle');setMsg('Line-In: '+String(e?.message||e))}
 }
 const recording=phase==='recording',busy=phase==='requesting'||phase==='saving';
 const meter=(v,/** @type {string} */ k)=>h('span',{key:k,className:'f38-linein-meter','data-ch':k},h('i',{style:{width:Math.min(100,Math.round(Math.sqrt(v)*100))+'%'}}));
 const panel=open?h('div',{ref:popRef,'data-forge-linein-panel':true,role:'dialog','aria-label':'Line-In recording',className:'f38-linein-panel',style:{position:'fixed',zIndex:2147482000,left:pos?.left??-9999,top:pos?.top,bottom:pos?.bottom,width:pos?.width,visibility:pos?'visible':'hidden'}},
  h('div',{className:'f38-linein-head'},h('b',null,'Speaker Sound'),h('span',null,' (Line-In) · record what your speakers play'),h('button',{type:'button',className:'f38-linein-close','aria-label':'Close',title:recording?'Close (the recording goes on)':'Close',onClick:()=>setOpen(false)},'×')),
  h('label',{className:'f38-linein-src'+(canShare?'':' is-off')},h('input',{type:'radio',name:'f38-src',checked:src==='share',disabled:!canShare||recording,'data-forge-linein-source':'share',onChange:()=>setSrc('share')}),
   h('span',null,h('b',null,'Browser tab or system sound'),h('small',null,canShare?'In the share dialog pick the tab (e.g. YouTube) and switch on “Share tab audio”; for all sounds of the computer pick the whole screen with “Share system audio” (Windows, ChromeOS).':'Not offered by this browser (Firefox shares no sound). Use an input device below.'))),
  h('label',{className:'f38-linein-src'},h('input',{type:'radio',name:'f38-src',checked:src.startsWith('device:'),disabled:recording,'data-forge-linein-source':'device',onChange:()=>setSrc('device:'+(devices.find(d=>__xenLineInLoopback.test(d.label))?.deviceId||''))}),
   h('span',null,h('b',null,'Sound card input'),h('small',null,'Pick the speaker sound (Line-In / loopback) or a microphone. Technical: Linux “Monitor of …”, Windows “Stereo Mix”, macOS a loopback driver such as BlackHole.'),
    h('span',{className:'f38-linein-devrow'},h('select',{'aria-label':'Input','data-forge-linein-device':true,disabled:recording,value:deviceId,onChange:e=>setSrc('device:'+e.currentTarget.value)},
      ...[['Speaker Sound (Line-In)',true],['Microphone',false]].map(([g,lb])=>{const list=devices.map((d,i)=>[d,i]).filter(([d])=>__xenLineInLoopback.test(d.label||'')===lb);return list.length||(!lb&&!devices.length)?h('optgroup',{key:g,label:g},...(!lb?[h('option',{key:'def',value:''},'Standard microphone')]:[]),...list.map(([d,i])=>h('option',{key:d.deviceId||i,value:d.deviceId},__xenNiceDevice(d.label,i)))):null})),
     devices.some(d=>d.label)?null:h('button',{type:'button',className:'f38-linein-small',disabled:recording,onClick:()=>listDevices(true),title:'Your browser shows device names only after you allow audio input once'},'Allow & show names')))),
  h('div',{className:'f38-linein-rec'},
   h('button',{type:'button','data-forge-linein-rec':true,className:'f38-linein-recbtn'+(recording?' is-on':''),disabled:busy,onClick:()=>recording?stop(false):start()},recording?'■ Stop & import':phase==='saving'?'Importing …':phase==='requesting'?'Waiting …':'● Rec'),
   recording?h('button',{type:'button',className:'f38-linein-small','data-forge-linein-discard':true,onClick:()=>stop(true)},'Discard'):null,
   h('span',{className:'f38-linein-time'},clock(secs)),h('span',{className:'f38-linein-meters'+(lv[2]?' is-clip':''),title:lv[2]?'The level reached 0 dBFS: lower the volume at the source and record again':'Level L / R'},meter(recording?lv[0]:0,'L'),meter(recording?lv[1]:0,'R'))),
  msg?h('div',{className:'f38-linein-msg','data-forge-linein-msg':true,role:'status'},msg):null):null;
 return h(P.Fragment,null,
  h('span',{ref:btnRef,'data-forge-line-in-anchor':true,style:{display:'inline-block',width:0,height:0}}),
  panel&&typeof document!=='undefined'&&typeof ao!=='undefined'&&ao.createPortal?ao.createPortal(panel,document.body):panel);
}
function __ForgeSendToMultitrackButton(){
 const snapshot=P.useSyncExternalStore(__ForgeNavigatorSample.subscribe,__ForgeNavigatorSample.snapshot,__ForgeNavigatorSample.snapshot);
 return P.createElement('button',{type:'button','data-forge-send-to-multitrack':true,
  'aria-label':'Send currently audible listening mode to Multitrack',
  title:'🎚 Send the current listening mode, including the currently chosen timbre, to Room V · Multitrack as a new track · purple Navigator mask if selected, otherwise whole figure · lossless Float32, Forge tempo is kept as source tempo',
  disabled:snapshot.busy,onClick:()=>void __f333SendToEditor('multitrack'),
  className:'f35-rack-send-multitrack rounded border border-amber-600/70 bg-amber-950/40 text-xs font-semibold text-amber-100 hover:bg-amber-900/40 disabled:opacity-50'},
  snapshot.busy?'Preparing …':P.createElement(P.Fragment,null,globalThis.__xenSymMultitrack?.(26,19)??'🎚',P.createElement('span',{style:{marginLeft:6}},'Send to Multitrack')));
}
// Forge Navigator one-shots reuse the canonical IndexedDB sample registry.
// They deliberately do not change room, transport or active sample selection.
async function __f333SaveNavigatorSample(){
 const selected=__ForgeNavigatorSample.current();
 if(!selected||__ForgeNavigatorSample.snapshot().busy)return false;
 const projectName=pe.getState().materialExport?.name,typed=__f333NavigatorTypedName();
 __ForgeNavigatorSample.update({busy:true,message:'Rendering sample …'});
 try{
  const clip=await __f333RenderNavigatorClip(selected,{maxSeconds:5});
  const name=typed?typed+'.wav':__f333NavigatorName(projectName)+' · Sample '+
   Math.round(selected.start*100)+'–'+Math.round(selected.end*100)+'%.wav';
  const saved=await xS(name,clip.blob);
  __ForgeNavigatorSample.update({message:'Sample saved · '+saved.name});
  return saved;
 }catch(error){__ForgeNavigatorSample.update({message:error?.message||'Sample could not be saved.'});return false;}
 finally{__ForgeNavigatorSample.update({busy:false});}
}
async function __f333ExportCurrent(/** @type {Xen.ForgeWorkspace} */ state,/** @type {import('../ts/forge/hearing').HearingOptions} */ options={}) {
  const epoch=__f333Epoch,revision=state.renderVersion,masterRevision=__F3564Master.getSnapshot().revision,hybridIdentity=__f333Route(state)==='hybrid'?__F352Runtime.identity(state):null;
  const /** @type {any} */ result=await __f333RenderCurrent(state,options);// either `blob` or `buffer`
  if(epoch!==__f333Epoch||pe.getState().renderVersion!==revision||__F3564Master.getSnapshot().revision!==masterRevision||(hybridIdentity&&__F352Runtime.identity()!==hybridIdentity))throw new DOMException("The figure changed during export.",'AbortError');
  // Gahjer, Holgriot and Ingor are stereo instruments: their file keeps both channels.
  if(!result.blob&&__f333StereoVoice(state,result.buffer))return gU([result.buffer.getChannelData(0),result.buffer.getChannelData(1)],result.buffer.sampleRate);
  return result.blob??xt.encodeSamplesToWAV(result.buffer.getChannelData(0),result.buffer.sampleRate);
}
// Only the Forge Voices export two channels; every earlier listening mode keeps its channel-zero file.
function __f333StereoVoice(/** @type {Xen.ForgeWorkspace} */ state,/** @type {AudioBuffer | null | undefined} */ buffer){return buffer?.numberOfChannels===2&&__f333Route(state)==='hearing'&&typeof __ForgeVoices!=='undefined'&&__ForgeVoices.is(state.carrierIntegralSelection?.machineId)}
// F3_45: download-format adapter. Preserve the original PCM-16 WAV source channel;
// F3.19.1 recorder FLAC worker writes an identical first channel and duplicates mono to stereo.
// It does not change the Forge hearing, re-render for format conversion, or attach a new DSP path.
async function __f345ExportFlacCurrent(/** @type {Xen.ForgeWorkspace} */ state,/** @type {import('../ts/forge/hearing').HearingOptions} */ options={}) {
  const epoch=__f333Epoch,revision=state.renderVersion,source=state.sourceAsset,route=__f333Route(state),masterRevision=__F3564Master.getSnapshot().revision,hybridIdentity=route==='hybrid'&&!__f333PhraseListening(state)?__F352Runtime.identity(state):null;
  const valid=()=>epoch===__f333Epoch&&pe.getState().renderVersion===revision&&
    pe.getState().sourceAsset===source&&__f333Route(pe.getState())===route&&__F3564Master.getSnapshot().revision===masterRevision&&(!hybridIdentity||__F352Runtime.identity()===hybridIdentity);
  const rendered=await __f333RenderCurrent(state,{...options,flacBuffer:true});
  if(!valid())throw new DOMException("Listening mode changed during FLAC preparation.",'AbortError');
  if(!rendered.buffer)throw new Error("No audio buffer available for FLAC export.");
  const /** @type {AudioBuffer} */ pcm=rendered.buffer;
  // Ordinary Forge WAV uses channel zero. Do not introduce an implicit stereo remix.
  const sourceBuffer=__f333StereoVoice(state,pcm)?pcm:{sampleRate:pcm.sampleRate,duration:pcm.duration,numberOfChannels:1,
    getChannelData:(channel)=>{if(channel!==0)throw new RangeError('Unknown audio channel');return pcm.getChannelData(0);}};
  const blob=await f319RecorderFlacEncode(/** @type {AudioBuffer} */ (sourceBuffer),null,options.onEncodeProgress);
  if(!valid())throw new DOMException("Listening mode changed during FLAC encoding.",'AbortError');
  return blob;
}
function __f333CurrentLabel(/** @type {Xen.ForgeWorkspace} */ state) {
  const route=__f333Route(state);
  return route==='hybrid'?(__F352Session.getSnapshot().recipe.enabled&&__F352Session.getSnapshot().recipe.amount>0?'Donor + Cecilia':"Figure with Donor"):route==='donor'?"Figure with Donor":route==='reference'?"Original · Reference":route==='hearing'?
    (LGe.find(option=>option.machineId===state.carrierIntegralSelection.machineId)?.label??"Carrier Listening Mode"):
    route==='body'?"Audio Body":'Carrier';
}
function __f333PersistNow() {
  // Clear/Undo are committed immediately; ordinary paint stays debounced.
  if(__f333Persistence)void __f333Persistence.saveNow();
}

// Melodic Loop -> Forge: score only, one synchronous commit after workspace setup.
// No mixed-WAV analysis, audio intake, body lens or intermediate embodiment.
const __f334TransferEvent='xensonar:forge:carrier-transfer';
const __f334NoticeEvent='xensonar:forge:carrier-transfer-status';
let __f334TransferNotice='';

/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:canonical */


/* xen-lazy:lab */


/* xen-lazy:lab */


// F3_40: navigator click changes audio transport; never rerender an existing buffer.

/* xen-lazy:lab */


// F3_41 React interface; raw evidence and editable annotations use different lanes.
const __F341Spectrograms=new WeakMap();

/* xen-lazy:lab */

// Rendered Nodal audio follows the same workspace-ready transaction as score
// transfers. This prevents the Spectral workspace's mount/restore from clearing it.

/* xen-lazy:canonical */


/* xen-lazy:lab */



/* xen-lazy:lab */


/* xen-lazy:lab */


const __F343HeatCanvas=new WeakMap();

/* xen-lazy:lab */

// Stable per-selection PCM index. Full-resolution PCM stays in place for hearing/export.
const __F343WaveIndices=new WeakMap();

/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */



/* xen-lazy:lab */


/* xen-lazy:lab */

function __f342ProjectState(/** @type {Xen.ForgeWorkspace} */ state){const runtime=Vt.getSnapshot();return {version:1,config:__F341Workbench.export(),session:__F341Workbench.exportSession(),combinationDraft:__F351Combination.export(),source:runtime.source,selected:runtime.selected,registerPolicy:runtime.model?.bodyV3?.registerPolicy??'resonance',donorUseMode:state.carrierDonorV2?.donorUseMode??'timbre_projection'};}
async function __f342RestoreProject(value){
 Vt.stop();Vt.invalidateInput(null);__F341Workbench.restore(value?.config);__F341Workbench.restoreSession(value?.session);__F351Combination.restore(value?.combinationDraft??__F351Combination.defaults);
 const source=value?.source;pe.getState().setSpectralEmbodimentSourceAsset(source??null);
 if(!source)return;
 const ticket=Vt.beginExtraction(source);
 try{const prepared=await kE(source);if(!Vt.commitExtraction(ticket,source,prepared))return;Vt.setRegisterPolicy(value.registerPolicy??'resonance');pe.getState().setCarrierDonorV2DonorUseMode(value.donorUseMode??'timbre_projection');if(value.selected)Vt.selectDonor();}catch(e){Vt.failExtraction(ticket,e);}
}

/* xen-lazy:lab */


/* xen-lazy:lab */



/* xen-lazy:forge-engines (__F352WorkerScript moved to src/forge/99_forge_engines_init.js) */