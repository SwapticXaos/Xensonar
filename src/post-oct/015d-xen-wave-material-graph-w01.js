/* MATERIAL-GRAPH-01: Non-destructive Material Dependency Graph, incremental STFT cache planner,
   click-free audio splicer, and portable Material Recipe serialization for XenSonar Wave Editor.
   Pure logic with zero DOM dependencies: runs identically in browser and Node unit tests.
   Models the dependency DAG:
     Source PCM ──► Spectral Layers (per-layer rev + dirty column spans) ──► Composite ──► Render LRU Cache ──► Post-FX (isolated) */
(function(root){'use strict';

const SCHEMA_ID='xensonar-material-recipe/v1';
const SCHEMA_VERSION=1;
const DEFAULT_MAX_ENTRIES=10;
const DEFAULT_MAX_BYTES=64*1024*1024; // 64 MB bounded audio LRU
const DEFAULT_MARGIN_COLS=14;         // ~150 ms STFT overlap + Hann crossfade safety margin at 48 kHz / 512 hop
const MIN_INCREMENTAL_FRAMES=48;      // below ~0.5 s full render is already < 25 ms
const MAX_INCREMENTAL_RATIO=0.72;     // use incremental patch when >= 28% of the session is unchanged
const NON_PORTABLE_FX_TYPES=new Set(['liveRoomEQ','vstPlugin']);

/** @param {number} x @param {number} a @param {number} b */ const clamp=(x,a,b)=>x<a?a:x>b?b:x;

function fnv1a32(/** @type {string} */ str){
 let h=0x811c9dc5;
 const s=String(str||'');
 for(let i=0;i<s.length;i++){
  h^=s.charCodeAt(i);
  h=Math.imul(h,0x01000193)>>>0;
 }
 return h.toString(36);
}

function computeSourceFingerprint({docId='',docRevision=0,sampleRate=48000,a=0,b=0,frames=0,C=1,N=2048,hop=512}){
 return [
  String(docId||'doc'),
  Number(docRevision)||0,
  Math.round(Number(sampleRate)||48000),
  Math.round(Number(a)||0),
  Math.round(Number(b)||0),
  Math.round(Number(frames)||0),
  Math.max(1,Math.round(Number(C)||1)),
  Math.round(Number(N)||2048),
  Math.round(Number(hop)||512),
 ].join('|');
}

function normalizeLayerMeta(layer){
 return {
  id:String(layer.id||''),
  rev:Math.round(Number(layer.rev)||0),
  strokeCount:Math.max(0,Math.round(Number(layer.strokeCount)||0)),
  visible:layer.visible!==false,
  solo:!!layer.solo,
  opacity:Math.round(clamp(Number.isFinite(layer.opacity)?layer.opacity:1,0,1)*1000),
  blendMode:String(layer.blendMode||'normal'),
  offsetCols:Math.round(Number(layer.offsetCols)||0),
  offsetRows:Math.round(Number(layer.offsetRows)||0),
 };
}

/** Returns only the layers that actually contribute to the composite audio.
    Editing a muted/zero-opacity/non-soloed layer produces the EXACT same effective stack & cache key! */
function effectiveLayerMetas(layers){
 if(!Array.isArray(layers)||!layers.length)return [];
 const metas=layers.map(normalizeLayerMeta);
 const anySolo=metas.some(m=>m.solo);
 return metas.filter(m=>(anySolo?m.solo:m.visible)&&m.opacity>0);
}

function computeCompositeKey(layers){
 const eff=effectiveLayerMetas(layers);
 if(!eff.length)return 'dry:empty';
 return 'L:'+eff.map(m=>`${m.id}@${m.rev}:${m.opacity}:${m.blendMode}:${m.offsetCols},${m.offsetRows}`).join(';');
}

function computeRenderParamsKey(params={}){
 if(!params||typeof params!=='object')return 'P:default';
 const keys=Object.keys(params).sort();
 return 'P:'+keys.map(k=>{
  const v=params[k];
  if(v&&typeof v==='object'){
   try{return `${k}=${fnv1a32(JSON.stringify(v))}`}catch(_){return `${k}=obj`}
  }
  return `${k}=${v===undefined?'':String(v)}`;
 }).join('&');
}

function computeRenderKey(sourceFp,/** @type {string} */ compositeKey,/** @type {string} */ renderParamsKey){
 return `${sourceFp}##${compositeKey}##${renderParamsKey}`;
}

function createGraph({
 docId='',
 docRevision=0,
 sampleRate=48000,
 a=0,
 b=0,
 frames=0,
 C=1,
 N=2048,
 hop=512,
 layFirst=/** @type {number | null} */ (null),
 maxEntries=DEFAULT_MAX_ENTRIES,
 maxBytes=DEFAULT_MAX_BYTES,
}={}){
 const source={
  docId:String(docId||''),
  docRevision:Number(docRevision)||0,
  sampleRate:Math.round(Number(sampleRate)||48000),
  a:Math.round(Number(a)||0),
  b:Math.round(Number(b)||0),
  frames:Math.max(0,Math.round(Number(frames)||0)),
  C:Math.max(1,Math.round(Number(C)||1)),
  N:Math.max(256,Math.round(Number(N)||2048)),
  hop:Math.max(64,Math.round(Number(hop)||512)),
  layFirst:Number.isFinite(layFirst)?Math.round(/** @type {number} */ (layFirst)):Math.round(Number(a)||0),
 };
 source.fingerprint=computeSourceFingerprint(source);
 return {
  source,
  maxEntries:Math.max(2,Math.round(Number(maxEntries)||DEFAULT_MAX_ENTRIES)),
  maxBytes:Math.max(4*1024*1024,Math.round(Number(maxBytes)||DEFAULT_MAX_BYTES)),
  cache:new Map(), // renderKey -> entry (Map insertion order = LRU)
  cacheBytes:0,
  lastRender:null, // { cacheKey, compositeKey, renderParamsKey, effMetas, channels, peak, nonFinite, meta }
  fx:{ sig:'fx:none', count:0, bypassed:false },
  dirtyByLayer:new Map(), // layerId -> { c0, c1, hasTimeWarp }
  stats:{
   hits:0,
   incremental:0,
   full:0,
   lastMode:'idle',
   lastReason:'init',
   lastReusedFraction:0,
   lastElapsedMs:0,
  },
 };
}

function updateSource(graph,patch={}){
 if(!graph||!graph.source)return false;
 const prevFp=graph.source.fingerprint;
 Object.assign(graph.source,{
  ...(patch.docId!==undefined?{docId:String(patch.docId||'')}:{}),
  ...(patch.docRevision!==undefined?{docRevision:Number(patch.docRevision)||0}:{}),
  ...(patch.sampleRate!==undefined?{sampleRate:Math.round(Number(patch.sampleRate)||48000)}:{}),
  ...(patch.a!==undefined?{a:Math.round(Number(patch.a)||0)}:{}),
  ...(patch.b!==undefined?{b:Math.round(Number(patch.b)||0)}:{}),
  ...(patch.frames!==undefined?{frames:Math.max(0,Math.round(Number(patch.frames)||0))}:{}),
  ...(patch.C!==undefined?{C:Math.max(1,Math.round(Number(patch.C)||1))}:{}),
  ...(patch.N!==undefined?{N:Math.max(256,Math.round(Number(patch.N)||2048))}:{}),
  ...(patch.hop!==undefined?{hop:Math.max(64,Math.round(Number(patch.hop)||512))}:{}),
  ...(patch.layFirst!==undefined&&Number.isFinite(patch.layFirst)?{layFirst:Math.round(patch.layFirst)}:{}),
 });
 const nextFp=computeSourceFingerprint(graph.source);
 graph.source.fingerprint=nextFp;
 if(nextFp!==prevFp){
  graph.cache.clear();
  graph.cacheBytes=0;
  graph.lastRender=null;
  graph.dirtyByLayer.clear();
  return true;
 }
 return false;
}

/** Record localized dirty columns touched by a brush/tool stroke on a layer. */
function markDirtySpan(graph,layerId,c0,c1,opts={}){
 if(!graph||!layerId)return;
 const M=graph.source.frames;
 if(M<=0)return;
 const lo=clamp(Math.floor(Math.min(c0,c1)),0,M-1);
 const hi=clamp(Math.ceil(Math.max(c0,c1)),0,M-1);
 const prev=graph.dirtyByLayer.get(layerId);
 const hasTimeWarp=!!(opts.hasTimeWarp||(prev&&prev.hasTimeWarp));
 if(prev){
  prev.c0=Math.min(prev.c0,lo);
  prev.c1=Math.max(prev.c1,hi);
  prev.hasTimeWarp=hasTimeWarp;
 }else{
  graph.dirtyByLayer.set(layerId,{c0:lo,c1:hi,hasTimeWarp});
 }
}

function clearDirtySpans(graph){
 if(graph&&graph.dirtyByLayer)graph.dirtyByLayer.clear();
}

/** Deterministic fingerprint of Wave Editor Post-FX stages, params, automation, tailMode, and bypass state. */
function computeFxChainSignature(nodes=[],bypass=false,tailMode=''){
 const tm=tailMode?`:t=${String(tailMode)}`:'';
 if(!Array.isArray(nodes)||!nodes.length)return (bypass?'fx:bypass:empty':'fx:none')+tm;
 const parts=[];
 for(let i=0;i<nodes.length;i++){
  const n=nodes[i];
  if(!n||typeof n!=='object')continue;
  const type=String(n.type||'');
  const en=n.enabled!==false?1:0;
  const params=n.params&&typeof n.params==='object'
   ?Object.keys(n.params).sort().map(k=>`${k}=${n.params[k]}`).join(',')
   :'';
  let extra='';
  if(type==='vstPlugin'){
   extra=`|vst:${String(n.pluginId||'')}:${Number(n.vstStateRev)||0}:${typeof n.stateB64==='string'?fnv1a32(n.stateB64):0}`;
  }else if(type==='liveRoomEQ'){
   extra=`|eq:${Number(n.eqRev)||0}:${n.eqSnapshot?fnv1a32(JSON.stringify(n.eqSnapshot)):0}`;
  }
  let auto='';
  if(n.automation&&typeof n.automation==='object'){
   const aKeys=Object.keys(n.automation).sort();
   auto=aKeys.map(k=>{
    const lane=n.automation[k];
    const pts=Array.isArray(lane?.points)?lane.points.map(p=>`${Math.round(Number(p.frame)||0)}:${Number(p.value)||0}`).join(';'):'';
    return `${k}(${lane?.interpolation||'linear'}):${pts}`;
   }).join('|');
  }
  const ch=Array.isArray(n.channels)?n.channels.join(','):String(n.channels||'all');
  const rng=n.targetRange?`${Math.round(Number(n.targetRange.start)||0)}-${Math.round(Number(n.targetRange.end)||0)}`:'';
  parts.push(`${type}:${en}:${ch}:${rng}:[${params}]:{${auto}}${extra}`);
 }
 if(!parts.length)return (bypass?'fx:bypass:empty':'fx:none')+tm;
 return `fx:${bypass?'b':'a'}:${parts.length}:${fnv1a32(parts.join('||')+tm)}`;
}

/** Serialize portable Wave Editor Post-FX stages into a JSON-safe, length-agnostic recipe payload.
    Automation points are normalized onto t in [0..1] across each stage's range (or clip frames) so
    the same recipe adapts cleanly to clips of any duration. Session-bound handles (liveRoomEQ, vstPlugin)
    are skipped safely and counted in `skippedNonPortable`. */
function serializeFxChain(nodes=[],{frames=0,bypass=false,tailMode='extend'}={}){
 const list=Array.isArray(nodes)?nodes:[];
 const totalFrames=Math.max(1,Math.round(Number(frames)||0));
 const stages=[];
 let skippedNonPortable=0;
 for(let i=0;i<list.length;i++){
  const n=list[i];
  if(!n||typeof n!=='object'||!n.type)continue;
  const type=String(n.type);
  if(NON_PORTABLE_FX_TYPES.has(type)){
   skippedNonPortable++;
   continue;
  }
  const params={};
  if(n.params&&typeof n.params==='object'){
   for(const [k,v] of Object.entries(n.params)){
    if(typeof v==='number'&&Number.isFinite(v))params[k]=Math.round(v*1e6)/1e6;
    else if(typeof v==='boolean'||typeof v==='string')params[k]=v;
   }
  }
  const rStart=Math.max(0,Math.round(Number(n.targetRange?.start)||0));
  const rEndRaw=Math.round(Number(n.targetRange?.end)||0);
  const rEnd=rEndRaw>rStart?rEndRaw:totalFrames;
  const span=Math.max(1,rEnd-rStart);
  const automation={};
  if(n.automation&&typeof n.automation==='object'){
   for(const [k,lane] of Object.entries(n.automation)){
    if(!lane||!Array.isArray(lane.points)||!lane.points.length)continue;
    const pts=[];
    for(const pt of lane.points){
     const val=Number(pt?.value);
     if(!Number.isFinite(val))continue;
     const fr=Number(pt?.frame);
     const frRound=Math.round(Number.isFinite(fr)?fr:rStart);
     const t=Number.isFinite(pt?.t)
      ?clamp(Number(pt.t),0,1)
      :(span>1&&frRound>=rEnd-1?1:clamp((frRound-rStart)/span,0,1));
     pts.push({t:Math.round(t*1e6)/1e6,value:Math.round(val*1e6)/1e6});
    }
    if(pts.length){
     automation[k]={interpolation:String(lane.interpolation||'linear'),points:pts};
    }
   }
  }
  const channels=Array.isArray(n.channels)?n.channels.map(c=>Number(c)).filter(Number.isFinite):n.channels??'all';
  const stage={
   type,
   enabled:n.enabled!==false,
   params,
   automation,
   channels,
   version:Math.max(1,Math.round(Number(n.version)||1)),
  };
  if(n.targetRange&&totalFrames>1&&(rStart>0||rEnd<totalFrames)){
   stage.rangeFrac=[
    Math.round(clamp(rStart/totalFrames,0,1)*1e6)/1e6,
    Math.round(clamp(rEnd/totalFrames,0,1)*1e6)/1e6,
   ];
  }
  stages.push(stage);
 }
 return {
  bypass:!!bypass,
  tailMode:String(tailMode||'extend'),
  stages,
  skippedNonPortable,
 };
}

/** Reconstruct live Wave Editor FX nodes from either the structured `serializeFxChain` object
    or a legacy stage array, adapting targetRange & normalized automation to the target clip. */
function deserializeFxChain(fxData,{frames=0,selection=/** @type {any} */ (null),channelCount=2,registryTypes=/** @type {any} */ (null),nextId=null}={}){
 const isObj=fxData&&!Array.isArray(fxData)&&typeof fxData==='object';
 const rawStages=isObj
  ?(Array.isArray(fxData.stages)?fxData.stages:[])
  :(Array.isArray(fxData)?fxData:[]);
 const bypass=isObj?!!fxData.bypass:false;
 const tailMode=isObj&&typeof fxData.tailMode==='string'?fxData.tailMode:'extend';
 const totalFrames=Math.max(1,Math.round(Number(frames)||1));
 const chCount=Math.max(1,Math.round(Number(channelCount)||2));
 const hasExplicitSel=!!(selection&&Number.isFinite(selection.start)&&Number.isFinite(selection.end)&&selection.end>selection.start);
 const selStart=hasExplicitSel?clamp(Math.round(selection.start),0,Math.max(0,totalFrames-1)):0;
 const selEnd=hasExplicitSel
  ?clamp(Math.round(selection.end),selStart+1,totalFrames)
  :totalFrames;
 const allowed=registryTypes instanceof Set?registryTypes:(Array.isArray(registryTypes)?new Set(registryTypes):null);
 let localId=0;
 /** @type {(...hint: any[]) => string} */
 const makeId=typeof nextId==='function'?nextId:()=>`fx-rec-${++localId}`;
 const nodes=[];
 for(let i=0;i<rawStages.length;i++){
  const st=rawStages[i];
  if(!st||typeof st!=='object'||!st.type)continue;
  const type=String(st.type);
  if(NON_PORTABLE_FX_TYPES.has(type))continue;
  if(allowed&&!allowed.has(type))continue;
  let stStart=selStart,stEnd=selEnd;
  if(!hasExplicitSel&&Array.isArray(st.rangeFrac)&&st.rangeFrac.length===2&&Number.isFinite(st.rangeFrac[0])&&Number.isFinite(st.rangeFrac[1])&&st.rangeFrac[1]>st.rangeFrac[0]){
   stStart=clamp(Math.round(clamp(st.rangeFrac[0],0,1)*totalFrames),0,Math.max(0,totalFrames-1));
   stEnd=clamp(Math.round(clamp(st.rangeFrac[1],0,1)*totalFrames),stStart+1,totalFrames);
  }
  const span=Math.max(1,stEnd-stStart);
  const params={};
  if(st.params&&typeof st.params==='object'){
   for(const [k,v] of Object.entries(st.params)){
    if(typeof v==='number'&&Number.isFinite(v))params[k]=v;
    else if(typeof v==='boolean'||typeof v==='string')params[k]=v;
   }
  }
  const automation={};
  if(st.automation&&typeof st.automation==='object'){
   for(const [k,lane] of Object.entries(st.automation)){
    if(!lane||!Array.isArray(lane.points)||!lane.points.length)continue;
    const pts=[];
    for(const pt of lane.points){
     const val=Number(pt?.value);
     if(!Number.isFinite(val))continue;
     let /** @type {number} */ frame;
     if(Number.isFinite(pt?.t)){
      frame=Math.round(stStart+clamp(Number(pt.t),0,1)*Math.max(0,span-1));
     }else if(Number.isFinite(pt?.frame)){
      frame=clamp(Math.round(Number(pt.frame)),stStart,Math.max(stStart,stEnd-1));
     }else{
      frame=stStart;
     }
     pts.push({frame,value:val});
    }
    if(pts.length){
     automation[k]={interpolation:String(lane.interpolation||'linear'),points:pts};
    }
   }
  }
  const enabled=st.enabled!==undefined?st.enabled!==false:(st.bypass!==undefined?!st.bypass:true);
  let channels=Array.isArray(st.channels)?st.channels.slice():(st.channels??'all');
  if(chCount<2){
   if(channels==='R'||channels==='r')channels='all';
   else if(Array.isArray(channels)){
    const valid=channels.filter(c=>Number.isFinite(c)&&c>=0&&c<chCount);
    channels=valid.length?valid:'all';
   }
  }
  nodes.push({
   id:String(makeId(type,i)),
   type,
   enabled,
   params,
   automation,
   targetRange:{start:stStart,end:stEnd},
   channels,
   version:Math.max(1,Math.round(Number(st.version)||1)),
  });
 }
 return {bypass,tailMode,nodes};
}

/** Update post-FX dependency node independently. Never invalidates STFT layer render cache. */
function setFxSignature(graph,fxSig,fxCount=0,fxBypassed=false){
 if(!graph)return {invalidatedRender:false,fxChanged:false};
 const nextSig=String(fxSig||'fx:none');
 const nextCount=Math.max(0,Math.round(Number(fxCount)||0));
 const nextBypassed=!!fxBypassed;
 const changed=graph.fx.sig!==nextSig||graph.fx.count!==nextCount||!!graph.fx.bypassed!==nextBypassed;
 graph.fx.sig=nextSig;
 graph.fx.count=nextCount;
 graph.fx.bypassed=nextBypassed;
 return {invalidatedRender:false,fxChanged:changed};
}

function getCachedResult(graph,/** @type {string} */ cacheKey){
 if(!graph||!cacheKey||!graph.cache.has(cacheKey))return null;
 const entry=graph.cache.get(cacheKey);
 // Refresh LRU recency
 graph.cache.delete(cacheKey);
 graph.cache.set(cacheKey,entry);
 entry.ts=Date.now();
 return entry;
}

function estimateChannelsBytes(channels){
 if(!Array.isArray(channels))return 0;
 let bytes=0;
 for(const ch of channels){
  if(ch&&typeof ch.byteLength==='number')bytes+=ch.byteLength;
  else if(ch&&typeof ch.length==='number')bytes+=ch.length*4;
 }
 return bytes;
}

function recordResult(graph,{cacheKey,compositeKey,renderParamsKey,layers,channels,peak=0,nonFinite=0,meta=null,mode='full',reusedFraction=0,elapsedMs=0}){
 if(!graph||!cacheKey||!Array.isArray(channels))return null;
 const bytes=estimateChannelsBytes(channels);
 const effMetas=effectiveLayerMetas(layers||[]);
 // Store defensive snapshot references (caller should pass freshly rendered buffers or cloned arrays)
 const entry={
  cacheKey,
  compositeKey:compositeKey||computeCompositeKey(layers||[]),
  renderParamsKey:renderParamsKey||'P:default',
  effMetas,
  channels,
  peak:Number(peak)||0,
  nonFinite:Number(nonFinite)||0,
  meta:meta||null,
  bytes,
  ts:Date.now(),
 };
 if(graph.cache.has(cacheKey)){
  graph.cacheBytes-=graph.cache.get(cacheKey).bytes;
  graph.cache.delete(cacheKey);
 }
 // Only cache if a single entry fits within maxBytes
 if(bytes<=graph.maxBytes){
  graph.cache.set(cacheKey,entry);
  graph.cacheBytes+=bytes;
  while(graph.cache.size>graph.maxEntries||graph.cacheBytes>graph.maxBytes){
   const oldestKey=graph.cache.keys().next().value;
   if(oldestKey===undefined||oldestKey===cacheKey)break;
   const oldest=graph.cache.get(oldestKey);
   graph.cacheBytes-=oldest?oldest.bytes:0;
   graph.cache.delete(oldestKey);
  }
 }
 graph.lastRender=entry;
 clearDirtySpans(graph);
 if(mode==='incremental')graph.stats.incremental++;
 else if(mode==='cache-hit')graph.stats.hits++;
 else graph.stats.full++;
 graph.stats.lastMode=mode;
 graph.stats.lastReusedFraction=clamp(Number(reusedFraction)||0,0,1);
 graph.stats.lastElapsedMs=Math.max(0,Number(elapsedMs)||0);
 return entry;
}

/** Detect whether exactly ONE effective layer changed only its `rev` (brush stroke / local edit)
    between `prevMetas` and `nextMetas`, with identical structure/opacity/blend/offsets.
    Also handles the common workflow where a brand-new empty layer is added (initial `rev: 1, strokeCount: 0`)
    and receives its first localized stroke (`strokeCount <= 1`, all prior effective layers unchanged). */
function findSingleRevDelta(prevMetas,nextMetas){
 if(!Array.isArray(prevMetas)||!Array.isArray(nextMetas))return null;
 if(prevMetas.length===nextMetas.length){
  let changed=null;
  for(let i=0;i<prevMetas.length;i++){
   const a=prevMetas[i],b=nextMetas[i];
   if(a.id!==b.id||a.opacity!==b.opacity||a.blendMode!==b.blendMode||a.offsetCols!==b.offsetCols||a.offsetRows!==b.offsetRows){
    return null;
   }
   if(a.rev!==b.rev){
    if(changed)return null; // more than one layer changed
    changed=b;
   }
  }
  return changed;
 }
 if(nextMetas.length===prevMetas.length+1){
  let added=null,pi=0;
  for(let ni=0;ni<nextMetas.length;ni++){
   const b=nextMetas[ni];
   if(pi<prevMetas.length){
    const a=prevMetas[pi];
    if(a.id===b.id&&a.rev===b.rev&&a.opacity===b.opacity&&a.blendMode===b.blendMode&&a.offsetCols===b.offsetCols&&a.offsetRows===b.offsetRows){
     pi++;
     continue;
    }
   }
   if(added)return null;
   if(b.strokeCount>1)return null;
   added=b;
  }
  return pi===prevMetas.length?added:null;
 }
 return null;
}

/** Plan the minimal evaluation needed to synthesize audio for the current graph state.
    Returns:
      - { mode: 'cache-hit', cacheKey, compositeKey, renderParamsKey, cached, reusedFraction: 1, reason }
      - { mode: 'incremental', cacheKey, compositeKey, renderParamsKey, baseEntry, spanCols, sampleRange, fadeSamples, reusedFraction, reason }
      - { mode: 'full', cacheKey, compositeKey, renderParamsKey, spanCols, reusedFraction: 0, reason } */
function planEvaluation(graph,{layers=[],renderParams={},renderParamsKey=null,changedSpan=null,changedLayerId=null,hasTimeWarp=false,forceFull=false,marginCols=DEFAULT_MARGIN_COLS}={}){
 const compositeKey=computeCompositeKey(layers);
 const paramsKey=renderParamsKey||computeRenderParamsKey(renderParams);
 const cacheKey=computeRenderKey(graph.source.fingerprint,compositeKey,paramsKey);

 // 1. Exact render cache hit (0 ms restore!)
 if(!forceFull){
  const cached=getCachedResult(graph,cacheKey);
  if(cached){
   graph.lastRender=cached;
   graph.stats.hits++;
   graph.stats.lastMode='cache-hit';
   graph.stats.lastReason='exact-render-cache';
   graph.stats.lastReusedFraction=1;
   graph.stats.lastElapsedMs=0;
   return {
    mode:'cache-hit',
    cacheKey,
    compositeKey,
    renderParamsKey:paramsKey,
    cached,
    spanCols:null,
    sampleRange:null,
    fadeSamples:0,
    reusedFraction:1,
    reason:'exact-render-cache',
   };
  }
 }

 const M=graph.source.frames;
 const effMetas=effectiveLayerMetas(layers);

 // 2. Check incremental localized dirty-column eligibility
 if(!forceFull&&!hasTimeWarp&&M>=MIN_INCREMENTAL_FRAMES&&graph.lastRender&&graph.lastRender.renderParamsKey===paramsKey){
  const deltaLayer=findSingleRevDelta(graph.lastRender.effMetas,effMetas);
  if(deltaLayer&&(deltaLayer.offsetCols===0)){
   const recorded=graph.dirtyByLayer.get(deltaLayer.id);
   const span=changedSpan||(changedLayerId&&changedLayerId===deltaLayer.id?recorded:recorded);
   if(span&&!span.hasTimeWarp&&Number.isFinite(span.c0)&&Number.isFinite(span.c1)){
    const pad=Math.max(6,Math.round(marginCols));
    const p0=clamp(Math.floor(Math.min(span.c0,span.c1))-pad,0,M-1);
    const p1=clamp(Math.ceil(Math.max(span.c0,span.c1))+pad,0,M-1);
    const spanLen=p1-p0+1;
    const ratio=spanLen/M;
    if(ratio<=MAX_INCREMENTAL_RATIO){
     const {a,b,hop,N,layFirst}=graph.source;
     const subA=clamp(Math.floor(layFirst+p0*hop),a,b);
     const subB=clamp(Math.ceil(layFirst+p1*hop+N),subA,b);
     // core.render() tapers the outer N + TAPER*hop (~3072) samples at each edge back to dry audio.
     // Expand the render window by taperPad = N + 3*hop on interior boundaries and trim the guard
     // before splicing so the spliced patch is 100% wet (tau === 1) across the entire crossfade.
     const taperPad=N+hop*3;
     const renderA=subA>a?Math.max(a,subA-taperPad):a;
     const renderB=subB<b?Math.min(b,subB+taperPad):b;
     const totalSamples=Math.max(1,b-a);
     const patchSamples=subB-subA;
     const renderSamples=renderB-renderA;
     const sampleRatio=renderSamples/totalSamples;
     if(patchSamples>=N&&sampleRatio<=0.85){
      const fadeSamples=Math.min(Math.round(hop*2),Math.floor(patchSamples/6));
      const reusedFraction=clamp(1-sampleRatio,0,1);
      graph.stats.lastReason='localized-column-dirty';
      return {
       mode:'incremental',
       cacheKey,
       compositeKey,
       renderParamsKey:paramsKey,
       baseEntry:graph.lastRender,
       spanCols:{c0:p0,c1:p1},
       sampleRange:{
        a:subA,
        b:subB,
        renderA,
        renderB,
        trimLeft:subA-renderA,
        trimRight:renderB-subB,
        offsetSamples:subA-a,
        length:patchSamples,
       },
       fadeSamples,
       reusedFraction,
       reason:'localized-column-dirty',
      };
     }
    }
   }
  }
 }

 // 3. Full session synthesis required
 const reason=forceFull?'forced-full':hasTimeWarp?'time-warp-global':!graph.lastRender?'cold-start':'structural-layer-change';
 graph.stats.lastReason=reason;
 return {
  mode:'full',
  cacheKey,
  compositeKey,
  renderParamsKey:paramsKey,
  baseEntry:null,
  spanCols:{c0:0,c1:Math.max(0,M-1)},
  sampleRange:{a:graph.source.a,b:graph.source.b,offsetSamples:0,length:Math.max(0,graph.source.b-graph.source.a)},
  fadeSamples:0,
  reusedFraction:0,
  reason,
 };
}

/** Smoothly splice a re-synthesized sub-window `patchChannels` into a cloned copy of `baseChannels`
    at `sampleOffset`, using raised-cosine (Hann) crossfades at interior edges so there are ZERO clicks. */
function spliceIncrementalAudio(baseChannels,patchChannels,sampleOffset,fadeSamples=1024){
 if(!Array.isArray(baseChannels)||!Array.isArray(patchChannels)||baseChannels.length!==patchChannels.length){
  throw new Error('spliceIncrementalAudio: channel count mismatch');
 }
 const C=baseChannels.length;
 const baseLen=baseChannels[0]?.length||0;
 const patchLen=patchChannels[0]?.length||0;
 const off=clamp(Math.round(sampleOffset||0),0,baseLen);
 const end=clamp(off+patchLen,0,baseLen);
 const copyLen=end-off;
 const leftFade=off>0?Math.min(Math.max(0,Math.round(fadeSamples)),Math.floor(copyLen/3)):0;
 const rightFade=end<baseLen?Math.min(Math.max(0,Math.round(fadeSamples)),Math.floor(copyLen/3)):0;

 const out=[];
 let peak=0,nonFinite=0;
 for(let c=0;c<C;c++){
  const dst=baseChannels[c].slice();
  const src=patchChannels[c];
  for(let i=0;i<copyLen;i++){
   let w=1;
   if(leftFade>0&&i<leftFade){
    w=0.5-0.5*Math.cos(Math.PI*(i+0.5)/leftFade);
   }else if(rightFade>0&&i>=copyLen-rightFade){
    const k=copyLen-1-i;
    w=0.5-0.5*Math.cos(Math.PI*(k+0.5)/rightFade);
   }
   const idx=off+i;
   const v=w===1?src[i]:(dst[idx]*(1-w)+src[i]*w);
   if(Number.isFinite(v)){
    dst[idx]=v;
    const av=Math.abs(v);
    if(av>peak)peak=av;
   }else{
    nonFinite++;
   }
  }
  // Ensure global peak reflects untouched segments too
  for(let i=0;i<off;i++){const av=Math.abs(dst[i]);if(av>peak)peak=av}
  for(let i=end;i<baseLen;i++){const av=Math.abs(dst[i]);if(av>peak)peak=av}
  out.push(dst);
 }
 return {channels:out,peak,nonFinite};
}

/** Encode a layer's non-default cells into ultra-compact JSON-safe sparse triplets:
    { fieldName: [ [col, [ [row, val], ... ] per ch], ... ] } */
function encodeLayerSparseJson(layer,/** @type {number} */ frames,/** @type {number} */ C,/** @type {number} */ rows,fieldDefs){
 const sparseFields={};
 for(const [name,arr] of Object.entries(layer.fields||{})){
  const def=fieldDefs&&Object.prototype.hasOwnProperty.call(fieldDefs,name)?fieldDefs[name]:(name==='gain'?1:name==='grain'?0.5:0);
  const cols=[];
  for(let col=0;col<frames;col++){
   const o=col*rows;
   let any=false;
   const chRuns=[];
   for(let ch=0;ch<C;ch++){
    const f=arr[ch];
    const pts=[];
    if(f){
     for(let r=0;r<rows;r++){
      const v=f[o+r];
      if(Math.abs(v-def)>1e-6){
       pts.push([r,Math.round(v*1e5)/1e5]);
       any=true;
      }
     }
    }
    chRuns.push(pts);
   }
   if(any)cols.push([col,chRuns]);
  }
  if(cols.length)sparseFields[name]=cols;
 }
 return {
  id:String(layer.id||'ly_1'),
  name:String(layer.name||'Layer 1'),
  color:String(layer.color||'#38bdf8'),
  visible:layer.visible!==false,
  solo:!!layer.solo,
  locked:!!layer.locked,
  opacity:clamp(Number.isFinite(layer.opacity)?layer.opacity:1,0,1),
  blendMode:String(layer.blendMode||'normal'),
  offsetCols:Math.round(Number(layer.offsetCols)||0),
  offsetRows:Math.round(Number(layer.offsetRows)||0),
  strokeCount:Math.max(0,Math.round(Number(layer.strokeCount)||0)),
  rev:Math.max(1,Math.round(Number(layer.rev)||1)),
  sparseFields,
 };
}

/** Export a portable, non-destructive Material Recipe JSON object capturing Source metadata,
    ultra-compact JSON-safe sparse Spectral Layers, render engine parameters, and optional FX chain metadata. */
function exportMaterialRecipe({name='',docMeta=/** @type {any} */ (null),sessionMeta=/** @type {any} */ (null),layers=[],activeLayerId=null,renderParams=/** @type {Record<string, any>} */ ({}),fxChain=/** @type {any} */ (null),layersApi=null,fieldDefs=null}){
 const SL=layersApi||(root&&root.__XenSpectralLayers);
 const rows=(SL&&SL.ROWS)||512;
 const frames=Math.max(0,Math.round(Number(sessionMeta&&sessionMeta.frames)||0));
 const C=Math.max(1,Math.round(Number(sessionMeta&&sessionMeta.C)||1));
 const encodedLayers=(Array.isArray(layers)?layers:[]).map(ly=>encodeLayerSparseJson(ly,frames,C,rows,fieldDefs));
 return {
  schema:SCHEMA_ID,
  version:SCHEMA_VERSION,
  createdAt:new Date().toISOString(),
  name:String(name||(docMeta&&docMeta.name)||'XenSonar Material Recipe'),
  source:{
   docId:String((docMeta&&docMeta.id)||(sessionMeta&&sessionMeta.docId)||''),
   docName:String((docMeta&&docMeta.name)||''),
   sampleRate:Math.round(Number((sessionMeta&&sessionMeta.sampleRate)||(docMeta&&docMeta.sampleRate)||48000)),
   a:Math.round(Number(sessionMeta&&sessionMeta.a)||0),
   b:Math.round(Number(sessionMeta&&sessionMeta.b)||0),
   frames,
   C,
   rows,
  },
  renderParams:{
   engine:String(renderParams.engine||'phase-warp'),
   ipdLock:renderParams.ipdLock!==false,
   formantLock:!!renderParams.formantLock,
   stn:renderParams.stn!==false,
   crossMode:String(renderParams.crossMode||'penetrate'),
  },
  layers:{
   activeLayerId:activeLayerId||(encodedLayers[0]&&encodedLayers[0].id)||null,
   items:encodedLayers,
  },
  fxChain:fxChain&&!Array.isArray(fxChain)&&typeof fxChain==='object'
   ?{
     bypass:!!fxChain.bypass,
     tailMode:String(fxChain.tailMode||'extend'),
     stages:Array.isArray(fxChain.stages)?fxChain.stages.map(x=>JSON.parse(JSON.stringify(x))):[],
     skippedNonPortable:Math.max(0,Math.round(Number(fxChain.skippedNonPortable)||0)),
    }
   :(Array.isArray(fxChain)?fxChain.map(x=>({...x})):[]),
 };
}

/** Validate and unpack a Material Recipe JSON object (or JSON string) back into live Spectral Layers.
    Gracefully adapts if the target session has a different frame count or channel count. */
function importMaterialRecipe(raw,/** @type {{ frames?: number; C?: number; layersApi?: any; fieldDefs?: any }} */ {frames,C,layersApi=null,fieldDefs=null}={}){
 const obj=typeof raw==='string'?JSON.parse(raw):raw;
 if(!obj||typeof obj!=='object')throw new Error('Invalid Material Recipe: expected JSON object');
 if(obj.schema!==SCHEMA_ID||Number(obj.version)!==SCHEMA_VERSION){
  throw new Error(`Unsupported Material Recipe schema: ${obj.schema||'(missing)'} v${obj.version||'?'}`);
 }
 const SL=layersApi||(root&&root.__XenSpectralLayers);
 const rows=Math.max(1,Math.round(Number(obj.source&&obj.source.rows)||(SL&&SL.ROWS)||512));
 const srcFrames=Math.max(1,Math.round(Number(obj.source&&obj.source.frames)||Number(frames)||1));
 const srcC=Math.max(1,Math.round(Number(obj.source&&obj.source.C)||Number(C)||1));
 const dstFrames=Math.max(1,Math.round(Number(frames)||srcFrames));
 const dstC=Math.max(1,Math.round(Number(C)||srcC));

 const rawItems=Array.isArray(obj.layers&&obj.layers.items)?obj.layers.items:[];
 const rawFxStages=Array.isArray(obj.fxChain)
  ?obj.fxChain
  :(obj.fxChain&&typeof obj.fxChain==='object'&&Array.isArray(obj.fxChain.stages)?obj.fxChain.stages:[]);
 if(!rawItems.length&&!rawFxStages.length){
  throw new Error('Material Recipe contains no layers or FX stages');
 }

 const layers=rawItems.map((pl,idx)=>{
  const fields=SL&&typeof SL.createEmptyFields==='function'
   ?SL.createEmptyFields(dstFrames,dstC,rows)
   :{
     gain:Array.from({length:dstC},()=>new Float32Array(dstFrames*rows).fill(1)),
     dy:Array.from({length:dstC},()=>new Float32Array(dstFrames*rows)),
     dx:Array.from({length:dstC},()=>new Float32Array(dstFrames*rows)),
    };
  for(const [name,cols] of Object.entries(pl.sparseFields||{})){
   const def=fieldDefs&&Object.prototype.hasOwnProperty.call(fieldDefs,name)?fieldDefs[name]:(name==='gain'?1:name==='grain'?0.5:0);
   if(!fields[name]){
    fields[name]=Array.from({length:dstC},()=>{const f=new Float32Array(dstFrames*rows);if(def)f.fill(def);return f});
   }
   if(!Array.isArray(cols))continue;
   for(const entry of cols){
    if(!Array.isArray(entry)||entry.length<2)continue;
    const col=entry[0]|0;
    const chRuns=entry[1];
    if(col<0||col>=dstFrames||!Array.isArray(chRuns)||!chRuns.length)continue;
    const o=col*rows;
    for(let ch=0;ch<dstC;ch++){
     const pts=chRuns[Math.min(ch,chRuns.length-1)];
     if(!Array.isArray(pts))continue;
     const arr=fields[name][ch];
     for(let i=0;i<pts.length;i++){
      const pair=pts[i];
      if(!Array.isArray(pair)||pair.length<2)continue;
      const r=pair[0]|0,v=Number(pair[1]);
      if(r>=0&&r<rows&&Number.isFinite(v))arr[o+r]=v;
     }
    }
   }
  }
  if(SL&&typeof SL.createLayer==='function'){
   return SL.createLayer({
    id:pl.id||`ly_${idx+1}`,
    name:pl.name||`Layer ${idx+1}`,
    color:pl.color,
    colorIndex:idx,
    frames:dstFrames,
    C:dstC,
    fields,
    visible:pl.visible!==false,
    solo:!!pl.solo,
    locked:!!pl.locked,
    opacity:pl.opacity,
    blendMode:pl.blendMode,
    offsetCols:pl.offsetCols,
    offsetRows:pl.offsetRows,
    strokeCount:pl.strokeCount,
    rows,
   });
  }
  return {
   id:String(pl.id||`ly_${idx+1}`),
   name:String(pl.name||`Layer ${idx+1}`),
   color:String(pl.color||'#38bdf8'),
   visible:pl.visible!==false,
   solo:!!pl.solo,
   locked:!!pl.locked,
   opacity:clamp(Number.isFinite(pl.opacity)?pl.opacity:1,0,1),
   blendMode:String(pl.blendMode||'normal'),
   offsetCols:Math.round(Number(pl.offsetCols)||0),
   offsetRows:Math.round(Number(pl.offsetRows)||0),
   fields,
   rev:Math.max(1,Math.round(Number(pl.rev)||1)),
   strokeCount:Math.max(0,Math.round(Number(pl.strokeCount)||0)),
  };
 });

 const activeLayerId=layers.length
  ?((obj.layers&&obj.layers.activeLayerId&&layers.some(l=>l.id===obj.layers.activeLayerId))
   ?obj.layers.activeLayerId
   :layers[0].id)
  :null;
 const normalizedFx=obj.fxChain&&!Array.isArray(obj.fxChain)&&typeof obj.fxChain==='object'
  ?{
    bypass:!!obj.fxChain.bypass,
    tailMode:String(obj.fxChain.tailMode||'extend'),
    stages:Array.isArray(obj.fxChain.stages)?obj.fxChain.stages:[],
    skippedNonPortable:Math.max(0,Math.round(Number(obj.fxChain.skippedNonPortable)||0)),
   }
  :(Array.isArray(obj.fxChain)?obj.fxChain:[]);

 return {
  name:String(obj.name||'Imported Recipe'),
  source:obj.source||null,
  renderParams:obj.renderParams||{},
  fxChain:normalizedFx,
  fxCount:rawFxStages.length,
  layers,
  activeLayerId,
  adapted:layers.length>0&&(srcFrames!==dstFrames||srcC!==dstC),
 };
}

function describeGraph(graph,layers=[]){
 const totalLayers=Array.isArray(layers)?layers.length:0;
 const activeLayers=effectiveLayerMetas(layers).length;
 const mode=graph&&graph.stats?graph.stats.lastMode:'idle';
 const modeLabel=mode==='cache-hit'?'Cached (0 ms)':mode==='incremental'?'Incremental':mode==='full'?'Rendered':'Ready';
 return {
  activeLayers,
  totalLayers,
  mode,
  modeLabel,
  reusedPct:Math.round((graph&&graph.stats?graph.stats.lastReusedFraction:0)*100),
  hits:graph&&graph.stats?graph.stats.hits:0,
  incremental:graph&&graph.stats?graph.stats.incremental:0,
  full:graph&&graph.stats?graph.stats.full:0,
  cacheEntries:graph&&graph.cache?graph.cache.size:0,
  cacheMB:Number(((graph?graph.cacheBytes:0)/(1024*1024)).toFixed(1)),
  fxCount:graph&&graph.fx?graph.fx.count:0,
  fxBypassed:!!(graph&&graph.fx&&graph.fx.bypassed),
 };
}

const API={
 SCHEMA_ID,
 SCHEMA_VERSION,
 DEFAULT_MARGIN_COLS,
 NON_PORTABLE_FX_TYPES,
 computeSourceFingerprint,
 effectiveLayerMetas,
 computeCompositeKey,
 computeRenderParamsKey,
 computeRenderKey,
 computeFxChainSignature,
 serializeFxChain,
 deserializeFxChain,
 createGraph,
 updateSource,
 markDirtySpan,
 clearDirtySpans,
 setFxSignature,
 getCachedResult,
 recordResult,
 planEvaluation,
 spliceIncrementalAudio,
 exportMaterialRecipe,
 importMaterialRecipe,
 describeGraph,
};

if(root)root.__XenMaterialGraph=API;
if(typeof module==='object'&&module.exports)module.exports=API;
})(typeof window!=='undefined'?window:typeof globalThis!=='undefined'?globalThis:this);
