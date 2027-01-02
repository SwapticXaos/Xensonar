/*
 * Spectral Paint — Layers Dock, Material Recipe Library & Clip Auto-Draft
 * Sequential class-body slice of `class SpectralPaint` inside `js-015d2-xen-chunk-wave-spaint` (`source-manifest.json`).
 * Helpers ($, clamp, P, LAY, MG, MS) come from 015d-xen-wave-spaint-w01.js.
 */
 toggleLayersDock(/** @type {boolean=} */ force){
  this.layersOpen=typeof force==='boolean'?force:!this.layersOpen;
  this.savePrefs();
  this.sync();
 }
 addLayer(){
  if(this.applying)return null;
  if(this.stroke)this.finishActiveStroke?.();
  if(!this.session){
   const v=this.activeViewport();
   if(!this.ensureSession(Math.round((v.start+v.end)/2)))return null;
  }
  const s=this.session,layApi=LAY();if(!s||!layApi)return null;
  this.ensureSessionLayers(s);
  const before=this.snapshotLayerStack(s);
  const nextNum=s.layers.length+1;
  const layer=layApi.createLayer({
   id:'ly_'+(++this._layerSeq),
   name:`Layer ${nextNum}`,
   colorIndex:s.layers.length,
   frames:s.lay.frames,
   C:s.C,
  });
  const activeIdx=s.layers.findIndex(l=>l.id===s.activeLayerId);
  const insertAt=activeIdx>=0?activeIdx+1:s.layers.length;
  s.layers.splice(insertAt,0,layer);
  s.activeLayerId=layer.id;
  s.fields=layer.fields;
  this.pushLayerOpUndo(s,`Add ${layer.name}`,before);
  this.layersOpen=true;
  this.ed.setStatus(`Added ${layer.name} · new strokes paint onto ${layer.name}.`);
  this.sync();
  this.scheduleAutoSaveDraft();
  return layer;
 }
 selectLayer(/** @type {string} */ id){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s?.layers?.length)return;
  const target=s.layers.find(l=>l.id===id);if(!target)return;
  s.activeLayerId=target.id;
  s.fields=target.fields;
  this.ed.setStatus(`Active spectral layer: ${target.name}${target.locked?' (locked)':''}${!target.visible?' (hidden)':''}`);
  this.sync();
 }
 toggleLayerVisible(/** @type {string} */ id){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const before=this.snapshotLayerStack(s);
  layer.visible=!layer.visible;
  this.pushLayerOpUndo(s,`${layer.visible?'Show':'Mute'} ${layer.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`${layer.name} ${layer.visible?'unmuted':'muted'}.`});
 }
 toggleLayerSolo(/** @type {string} */ id){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const before=this.snapshotLayerStack(s);
  layer.solo=!layer.solo;
  this.pushLayerOpUndo(s,`${layer.solo?'Solo':'Unsolo'} ${layer.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:layer.solo?`Soloing ${layer.name} — only soloed layers affect audio & preview.`:`Released solo on ${layer.name}.`});
 }
 toggleLayerLock(/** @type {string} */ id){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  layer.locked=!layer.locked;
  this.ed.setStatus(`${layer.name} ${layer.locked?'locked against painting':'unlocked'}.`);
  this.sync();
  this.scheduleAutoSaveDraft();
 }
 setLayerOpacity(/** @type {string} */ id,/** @type {number} */ val,immediate=false){
  if(this.applying)return;
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const next=clamp(Number(val),0,1);
  if(Math.abs(next-layer.opacity)<1e-4&&!immediate)return;
  layer.opacity=next;
  this.invalidateLayerComposite(s,{immediate,status:`${layer.name} opacity ${Math.round(next*100)}%.`});
 }
 setLayerBlend(/** @type {string} */ id,mode){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  if(layer.blendMode===mode)return;
  const before=this.snapshotLayerStack(s);
  layer.blendMode=mode;
  this.pushLayerOpUndo(s,`Blend ${layer.name} → ${mode}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`${layer.name} blend mode: ${mode}.`});
 }
 nudgeLayerOffset(/** @type {string} */ id,/** @type {number} */ dCols,/** @type {number} */ dRows){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const maxC=Math.max(1,s.lay.frames-1),maxR=P().ROWS-1;
  const nextC=clamp((layer.offsetCols|0)+(dCols|0),-maxC,maxC);
  const nextR=clamp((layer.offsetRows|0)+(dRows|0),-maxR,maxR);
  if(nextC===(layer.offsetCols|0)&&nextR===(layer.offsetRows|0))return;
  const before=this.snapshotLayerStack(s);
  layer.offsetCols=nextC;layer.offsetRows=nextR;
  this.pushLayerOpUndo(s,`Offset ${layer.name}`,before);
  const ms=Math.round(nextC*P().HOP*1000/s.sr);
  this.invalidateLayerComposite(s,{immediate:true,status:`${layer.name} offset: ${ms>=0?'+':''}${ms} ms, ${nextR>=0?'+':''}${nextR} rows.`});
 }
 resetLayerOffset(/** @type {string} */ id){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  if(!layer.offsetCols&&!layer.offsetRows)return;
  const before=this.snapshotLayerStack(s);
  layer.offsetCols=0;layer.offsetRows=0;
  this.pushLayerOpUndo(s,`Reset offset on ${layer.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`${layer.name} time & pitch offset reset.`});
 }
 renameLayer(/** @type {string} */ id,/** @type {string} */ nextName){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const clean=String(nextName||'').trim().slice(0,36);
  this._renamingLayerId=null;
  if(clean&&clean!==layer.name){layer.name=clean;this.ed.setStatus(`Renamed spectral layer to ${clean}.`);this.scheduleAutoSaveDraft()}
  this.sync();
 }
 duplicateActiveLayer(){
  if(this.applying)return null;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session,layApi=LAY();if(!s?.layers?.length||!layApi)return null;
  const al=this.activeLayer(s);if(!al)return null;
  const before=this.snapshotLayerStack(s);
  const copy=layApi.duplicateLayer(al,{
   id:'ly_'+(++this._layerSeq),
   name:`${al.name} Copy`,
   colorIndex:s.layers.length,
  });
  this.nextLayerRev?.(copy);
  const idx=s.layers.findIndex(l=>l.id===al.id);
  s.layers.splice(idx+1,0,copy);
  s.activeLayerId=copy.id;
  s.fields=copy.fields;
  this.pushLayerOpUndo(s,`Duplicate ${al.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`Duplicated ${al.name} → ${copy.name}.`});
  return copy;
 }
 moveLayer(/** @type {string} */ id,/** @type {number} */ dir){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session,layApi=LAY();if(!s?.layers?.length||!layApi)return;
  const idx=s.layers.findIndex(l=>l.id===id);
  const to=idx+dir;
  if(idx<0||to<0||to>=s.layers.length)return;
  const before=this.snapshotLayerStack(s);
  s.layers=layApi.reorderLayers(s.layers,idx,to);
  this.pushLayerOpUndo(s,`Reorder ${s.layers[to].name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`Moved ${s.layers[to].name} ${dir>0?'up':'down'} in stack.`});
 }
 mergeLayerDown(){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session,layApi=LAY();if(!s?.layers?.length||s.layers.length<2||!layApi)return;
  const idx=s.layers.findIndex(l=>l.id===s.activeLayerId);
  if(idx<=0){this.notice('Select a layer above the bottom layer to Merge Down.',2600);return}
  const upper=s.layers[idx],lower=s.layers[idx-1];
  const before=this.snapshotLayerStack(s);
  const merged=layApi.mergeTwoLayers(lower,upper,s.lay.frames,s.C,P().FIELD_DEFAULTS,P().ROWS);
  this.nextLayerRev?.(merged);
  s.layers.splice(idx-1,2,merged);
  s.activeLayerId=merged.id;
  s.fields=merged.fields;
  this.pushLayerOpUndo(s,`Merge ${upper.name} into ${lower.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`Merged ${upper.name} down into ${lower.name}.`});
 }
 flattenLayers(){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session,layApi=LAY();if(!s?.layers?.length||s.layers.length<2||!layApi)return;
  const before=this.snapshotLayerStack(s);
  const flat=layApi.flattenEffectiveLayers(s.layers,s.lay.frames,s.C,P().FIELD_DEFAULTS,{
   id:'ly_'+(++this._layerSeq),
   name:'Flattened Spectral',
   rows:P().ROWS,
  });
  this.nextLayerRev?.(flat);
  s.layers=[flat];
  s.activeLayerId=flat.id;
  s.fields=flat.fields;
  this.pushLayerOpUndo(s,'Flatten visible layers',before);
  this.invalidateLayerComposite(s,{immediate:true,status:'Flattened visible spectral layers into 1 layer.'});
 }
 deleteLayer(/** @type {string} */ id){
  if(this.applying)return;
  if(this.stroke)this.finishActiveStroke?.();
  const s=this.session;if(!s?.layers?.length)return;
  const idx=s.layers.findIndex(l=>l.id===id);if(idx<0)return;
  const target=s.layers[idx];
  if(target.locked){this.notice(`${target.name} is locked — unlock it before deleting.`,2600);return}
  if(s.layers.length<=1){this.clear(true);return}
  const before=this.snapshotLayerStack(s);
  s.layers.splice(idx,1);
  if(s.activeLayerId===id){
   const next=s.layers[Math.min(idx,s.layers.length-1)];
   s.activeLayerId=next.id;s.fields=next.fields;
  }
  this.pushLayerOpUndo(s,`Delete ${target.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`Deleted spectral layer ${target.name}.`});
 }
 exportRecipeJson(){
  const s=this.session,mg=MG(),layApi=LAY();
  if(!mg)return null;
  const doc=this.ed?.doc;
  const fxData=this.ed?.serializeFxChainForRecipe?.()||{bypass:!!this.ed?.bypass,tailMode:this.ed?.tailSelect?.value||'extend',stages:[],skippedNonPortable:0};
  const hasLayers=!!(s&&layApi);
  const hasFx=Array.isArray(fxData.stages)&&fxData.stages.length>0;
  if(!hasLayers&&!hasFx)return null;
  if(hasLayers)this.ensureSessionLayers(s);
  const layers=hasLayers?s.layers:[];
  const recipe=mg.exportMaterialRecipe({
   name:(doc?.name||'XenSonar')+' · Material Recipe',
   docMeta:{id:doc?.id||'',name:doc?.name||'',sampleRate:s?.sr||doc?.sampleRate||48000},
   sessionMeta:hasLayers
    ?{docId:doc?.id||'',sampleRate:s.sr,a:s.a,b:s.b,frames:s.lay.frames,C:s.C}
    :{docId:doc?.id||'',sampleRate:doc?.sampleRate||48000,a:0,b:doc?.frames||0,frames:0,C:doc?.channels?.length||1},
   layers,
   activeLayerId:hasLayers?s.activeLayerId:null,
   renderParams:hasLayers?this.materialRenderParams(s):{engine:this.engine,ipdLock:(doc?.channels?.length||1)===2,stn:!!this.morphStn,formantLock:!!this.morphFormant,crossMode:this.morphCrossMode==='fuse'?'fuse':'penetrate'},
   fxChain:fxData,
   layersApi:layApi||null,
   fieldDefs:P().FIELD_DEFAULTS,
  });
  return JSON.stringify(recipe);
 }
 saveMaterialRecipe(){
  const json=this.exportRecipeJson();
  if(!json){this.notice('Paint a spectral layer or add a Post-FX stage before saving a Material Recipe.',2600);return false}
  const docName=String(this.ed?.doc?.name||'xensonar').replace(/[^a-z0-9._-]+/gi,'_').replace(/^_+|_+$/g,'')||'xensonar';
  try{
   if(json.length<=1.5*1024*1024&&this.ed?.doc?.id){
    root.localStorage?.setItem('xensonar:material-recipe:'+this.ed.doc.id,json);
   }
  }catch{}
  try{
   const blob=new Blob([json],{type:'application/json'});
   const url=URL.createObjectURL(blob);
   const a=document.createElement('a');
   a.href=url;a.download=`${docName}.xensonar-recipe.json`;
   document.body.appendChild(a);a.click();a.remove();
   root.setTimeout(()=>URL.revokeObjectURL(url),4000);
  }catch{}
  const kb=Math.max(1,Math.round(json.length/1024));
  const lCnt=this.session?.layers?.length||0;
  const fxCnt=this.ed?.serializeFxChainForRecipe?.()?.stages?.length||0;
  const parts=[];
  if(lCnt)parts.push(`${lCnt} layer${lCnt===1?'':'s'}`);
  if(fxCnt)parts.push(`${fxCnt} FX`);
  this.ed.setStatus(`Saved Material Recipe (${parts.join(' + ')||'empty'}, ${kb} KB).`);
  return true;
 }
 importRecipeJson(/** @type {string} */ raw,opts={}){
  if(this.applying)return false;
  if(this.stroke)this.finishActiveStroke?.();
  const mg=MG(),layApi=LAY();
  if(!mg)return false;
  const parsedRaw=typeof raw==='string'?JSON.parse(raw):raw;
  const rawLayerCount=Array.isArray(parsedRaw?.layers?.items)?parsedRaw.layers.items.length:0;
  const doc=this.ed?.doc;
  let s=this.session;
  if(rawLayerCount>0&&!s){
   const srcA=Number(parsedRaw?.source?.a),srcB=Number(parsedRaw?.source?.b);
   const docFrames=Math.max(1,Number(doc?.frames)||0);
   let center,half;
   if(Number.isFinite(srcA)&&Number.isFinite(srcB)&&srcB>srcA&&srcA>=0&&srcA<docFrames){
    const clampedB=Math.min(docFrames,srcB);
    /** @type {number} */ center=Math.round((srcA+clampedB)/2);
    half=Math.max(1,Math.ceil((clampedB-srcA)/2));
   }else{
    const v=this.activeViewport();
    center=Math.round((v.start+v.end)/2);
    half=undefined;
   }
   if(!this.ensureSession(center,half))return false;
   s=this.session;
  }
  const targetFrames=s?s.lay.frames:Math.max(1,Number(parsedRaw?.source?.frames)||1);
  const targetC=s?s.C:(doc?.channels?.length||1);
  const imported=mg.importMaterialRecipe(parsedRaw,{frames:targetFrames,C:targetC,layersApi:layApi,fieldDefs:P().FIELD_DEFAULTS});
  let restoredFxCount=0;
  if(opts.restoreFx!==false&&(imported.fxCount>0||opts.clearFxWhenEmpty)){
   this._restoringRecipe=true;
   try{
    restoredFxCount=this.ed?.restoreFxChainFromRecipe?.(imported.fxChain,{silent:true})||0;
   }finally{
    this._restoringRecipe=false;
   }
  }
  const parts=[];
  if(imported.layers.length)parts.push(`${imported.layers.length} layer${imported.layers.length===1?'':'s'}`);
  if(restoredFxCount)parts.push(`${restoredFxCount} FX`);
  const summaryLabel=parts.join(' + ')||'recipe';
  if(imported.layers.length>0&&s){
   const before=opts.silentUndo?null:this.snapshotLayerStack(s);
   // Advance _layerSeq past imported IDs so later Add/Duplicate never collides, and assign fresh
   // monotonic layer revs + clear stale render caches so Recipe B never hits Recipe A's audio.
   let maxSeq=this._layerSeq||0;
   for(const l of imported.layers){
    const m=String(l.id||'').match(/^ly_(\d+)$/);
    if(m)maxSeq=Math.max(maxSeq,Number(m[1]));
    this._layerRevSeq=Math.max(this._layerRevSeq||1,l.rev||1)+1;
    l.rev=this._layerRevSeq;
   }
   this._layerSeq=maxSeq;
   s.renderCache?.clear();
   s.matGraph?.cache?.clear();
   if(s.matGraph)s.matGraph.lastRender=null;
   s.layers=imported.layers;
   s.activeLayerId=imported.activeLayerId||s.layers[0]?.id||null;
   const al=this.activeLayer(s);
   if(al)s.fields=al.fields;
   if(imported.renderParams){
    if(imported.renderParams.engine)this.engine=imported.renderParams.engine;
    if(typeof imported.renderParams.formantLock==='boolean')this.morphFormant=imported.renderParams.formantLock;
    if(typeof imported.renderParams.stn==='boolean')this.morphStn=imported.renderParams.stn;
    if(imported.renderParams.crossMode)this.morphCrossMode=imported.renderParams.crossMode;
   }
   if(!opts.silentUndo&&before)this.pushLayerOpUndo(s,`Load Recipe (${summaryLabel})`,before);
   if(opts.openDock!==false)this.layersOpen=true;
   this.syncFxGraphNode(s);
   this.invalidateLayerComposite(s,{
    immediate:true,
    status:opts.statusText||`Loaded Material Recipe: ${summaryLabel}${imported.adapted?' (adapted to clip length)':''}.`,
   });
  }else{
   this.syncFxGraphNode();
   this.syncLayersUI();
   this.ed?.setStatus?.(opts.statusText||`Loaded Material Recipe: ${summaryLabel}.`);
  }
  if(opts.skipAutoSave){
   if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0}
  }
  return true;
 }
 currentDraftIdentity(doc=this.ed?.doc){
  if(!MS()||!doc?.frames||!doc.channels?.length)return null;
  const sourceAssetId=String(this.ed?.source?.sourceAsset?.id||'');
  const docName=doc.name||this.ed?.source?.label||'Audio';
  const scope=globalThis.__XenMultitrackRoundTrip?.draftScope?.(this.ed)||null;
  const context=JSON.stringify([scope,sourceAssetId,docName,doc.sampleRate,doc.frames]);
  const cached=this._draftIdentity;
  if(cached?.channels===doc.channels&&cached.context===context)return cached;
  const identity={context,scope,sourceAssetId,docName,frames:doc.frames,sampleRate:doc.sampleRate,channels:doc.channels,key:''};
  this._draftIdentity=identity;
  return identity;
 }
 currentClipKey(){return this.currentDraftIdentity()?.key||''}
 async resolveDraftKey(identity){
  if(!identity)return '';
  if(identity.key)return identity.key;
  if(!identity.task)identity.task=MS().computeClipKey(identity).then(key=>identity.key=key).catch(()=> '').finally(()=>{identity.task=null});
  return identity.task;
 }
 enqueueDraftWrite(run){
  const task=this._draftWrites.then(run);
  this._draftWrites=task.catch(()=>false);
  return this._draftWrites;
 }
 scheduleAutoSaveDraft(delayMs=650){
  const hasFx=!!(this.ed?.activePortableFxCount?.()>0);
  if(this._restoringDraft||this._restoringRecipe||this.isScratch()||!MS()||(!this.dirty&&!hasFx))return;
  if(this._autoSaveTimer)root.clearTimeout(this._autoSaveTimer);
  this._autoSaveTimer=root.setTimeout(()=>{
   this._autoSaveTimer=0;
   void this.flushAutoSaveDraft();
  },Math.max(120,delayMs|0));
 }
 async flushAutoSaveDraft(){
  if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0}
  const ms=MS(),s=this.session,doc=this.ed?.doc;
  const fxStages=this.ed?.serializeFxChainForRecipe?.()?.stages||[];
  const hasLayers=!!(s&&this.dirty);
  const hasFx=fxStages.length>0;
  if(!ms||!doc?.frames||(!hasLayers&&!hasFx)||this.isScratch()||this._restoringDraft||this._restoringRecipe)return false;
  const identity=this.currentDraftIdentity(doc),recipeJson=this.exportRecipeJson();
  if(!identity||!recipeJson)return false;
  const layers=hasLayers?(s.layers||[]):[],layApi=LAY();
  const entry={
   docName:identity.docName,
   sampleRate:doc.sampleRate,
   frames:doc.frames,
   C:doc.channels.length,
   layerCount:layers.length,
   activeLayerCount:layApi?layApi.effectiveLayers(layers).length:layers.length,
   fxCount:fxStages.length,
   recipeJson,
  };
  return this.enqueueDraftWrite(async()=>{
   const clipKey=await this.resolveDraftKey(identity);
   if(!clipKey){
    if(this.currentDraftIdentity()===identity&&this.layersDock)this.notice('Auto-save could not verify this audio. Export a Material Recipe to save the edits.',3600);
    return false;
   }
   const saved=await ms.saveClipDraft({...entry,clipKey});
   if(!saved)return false;
   if(this.currentDraftIdentity()===identity){
    this._autoSavedClipKey=clipKey;
    this._autoSavedAt=saved.updatedAt;
    this.syncLayersUI();
   }
   return true;
  });
 }
 async clearAutoSavedDraft(identity=this.currentDraftIdentity()){
  if(this._autoSaveTimer&&identity===this.currentDraftIdentity()){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0}
  const ms=MS();
  if(!ms||!identity)return false;
  return this.enqueueDraftWrite(async()=>{
   const clipKey=await this.resolveDraftKey(identity);
   if(!clipKey)return false;
   if(this._autoSavedClipKey===clipKey){this._autoSavedClipKey='';this._autoSavedAt=0}
   return ms.deleteClipDraft(clipKey);
  });
 }
 async tryAutoRestoreClipDraft(){
  const ms=MS();
  const canRestore=()=>!!(this.layersDock&&!this.session&&!this.applying&&!this._restoringDraft&&!this.isScratch()&&
   !this.ed?.nodes?.length&&!globalThis.__XenMultitrackRoundTrip?.pending?.());
  if(!ms||!canRestore())return false;
  const identity=this.currentDraftIdentity();
  if(!identity||identity.checked||this._draftLookup===identity)return false;
  this._draftLookup=identity;
  try{
   const clipKey=await this.resolveDraftKey(identity);
   if(!clipKey||this._draftLookup!==identity||!canRestore()||this.currentDraftIdentity()!==identity)return false;
   if(!ms.hasClipDraftSync(clipKey)){identity.checked=true;return false;}
   const rec=await ms.loadVerifiedClipDraft(clipKey);
   if(!rec?.recipeJson||this._draftLookup!==identity||!canRestore()||this.currentDraftIdentity()!==identity)return false;
   this._restoringDraft=true;
   try{
    const parts=[];
    if(rec.layerCount)parts.push(`${rec.layerCount} layer${rec.layerCount===1?'':'s'}`);
    if(rec.fxCount)parts.push(`${rec.fxCount} FX`);
    const ok=this.importRecipeJson(rec.recipeJson,{
     silentUndo:true,
     openDock:rec.layerCount>0?this.layersOpen:false,
     skipAutoSave:true,
     statusText:`Restored auto-saved Material Graph (${parts.join(' + ')||'draft'}).`,
    });
    if(ok){
     this._autoSavedClipKey=clipKey;
     this._autoSavedAt=rec.updatedAt||Date.now();
     this.sync();
    }
    identity.checked=true;
    return ok;
   }finally{
    this._restoringDraft=false;
   }
  }catch(_){
   return false;
  }finally{
   if(this._draftLookup===identity)this._draftLookup=null;
  }
 }
 earlierDraftKey(){
  const identity=this.currentDraftIdentity();
  if(!identity||this.isScratch())return '';
  return MS().legacyClipKey({...identity,C:identity.channels.length});
 }
 async exportEarlierDraft(){
  const key=this.earlierDraftKey();
  if(!key)return;
  try{
   const record=await MS().loadClipDraft(key);
   if(!record?.recipeJson){this.notice('Earlier draft could not be found.',2600);this.syncRecipeLibraryUI();return}
   const name=String(record.docName||'Audio').replace(/[^a-z0-9._-]+/gi,'_');
   const url=URL.createObjectURL(new Blob([record.recipeJson],{type:'application/json'}));
   const link=$('a',{href:url,download:name+'-earlier-draft.xensonar-recipe.json'});
   document.body.append(link);link.click();link.remove();
   root.setTimeout(()=>URL.revokeObjectURL(url),4000);
   this.notice('Earlier draft exported. Use Load Recipe after checking it belongs to this clip.',3600);
  }catch(_){this.notice('The earlier draft could not be exported.',3600)}
 }
 toggleRecipeLibrary(force){
  this.recipeLibOpen=typeof force==='boolean'?force:!this.recipeLibOpen;
  if(this.recipeLibOpen)void MS()?.listRecipes?.().then(()=>this.syncRecipeLibraryUI());
  this.syncLayersUI();
 }
 async saveRecipeToLibrary(rawName){
  const ms=MS();
  if(!ms){this.notice('Material Recipe storage is unavailable.',2600);return false}
  const json=this.exportRecipeJson();
  const layers=this.session?.layers||[];
  const fxData=this.ed?.serializeFxChainForRecipe?.()||{stages:[]};
  const fxCount=fxData.stages?.length||0;
  if(!json||(!layers.length&&!fxCount)){this.notice('Paint a spectral layer or add a Post-FX stage before saving to the library.',2600);return false}
  const tagParts=[];
  if(layers.length)tagParts.push(`${layers.length}L`);
  if(fxCount)tagParts.push(`${fxCount}FX`);
  const fallbackName=(this.ed?.doc?.name||this.ed?.source?.label||'Material')+' · '+tagParts.join('+');
  const name=String(rawName||'').trim()||fallbackName;
  const layApi=LAY(),defs=P().FIELD_DEFAULTS;
  const kinds=new Set();
  for(const l of layers){
   const sm=layApi?layApi.summarizeLayer(l,defs):null;
   if(sm?.kinds)for(const k of sm.kinds)if(k!=='Empty')kinds.add(k);
  }
  const fxNames=(fxData.stages||[]).map(st=>st.type).filter(Boolean).slice(0,2);
  const summaryParts=[...kinds].slice(0,2);
  if(!summaryParts.length&&fxNames.length)summaryParts.push(...fxNames);
  const summary=summaryParts.join(' · ');
  const rec=await ms.saveRecipe({name,recipeJson:json,layerCount:layers.length,fxCount,summary});
  if(this.recipeNameInput)this.recipeNameInput.value='';
  this.recipeLibOpen=true;
  const savedLabel=[];
  if(rec.layerCount)savedLabel.push(`${rec.layerCount} layer${rec.layerCount===1?'':'s'}`);
  if(rec.fxCount)savedLabel.push(`${rec.fxCount} FX`);
  this.ed.setStatus(`Saved "${rec.name}" to Material Recipe Library (${savedLabel.join(' + ')}).`);
  this.syncLayersUI();
  return true;
 }
 async applyRecipeFromLibrary(id){
  const ms=MS();if(!ms||!id)return false;
  const rec=await ms.loadRecipe(id);
  if(!rec?.recipeJson){this.notice('Saved recipe could not be loaded.',2600);this.syncRecipeLibraryUI();return false}
  try{
   const parts=[];
   if(rec.layerCount)parts.push(`${rec.layerCount} layer${rec.layerCount===1?'':'s'}`);
   if(rec.fxCount)parts.push(`${rec.fxCount} FX`);
   const ok=this.importRecipeJson(rec.recipeJson,{
    openDock:rec.layerCount>0,
    statusText:`Applied library recipe "${rec.name}" (${parts.join(' + ')||'recipe'}).`,
   });
   return ok;
  }catch(err){
   this.notice('Could not apply recipe: '+(err?.message||err),3400);
   return false;
  }
 }
 async deleteRecipeFromLibrary(id){
  const ms=MS();if(!ms||!id)return false;
  await ms.deleteRecipe(id);
  this.ed.setStatus('Removed recipe from Material Recipe Library.');
  this.syncLayersUI();
  return true;
 }
 syncRecipeLibraryUI(){
  const ms=MS(),recipes=ms?ms.listRecipesSync():[];
  if(this.recipeLibBtn){
   this.recipeLibBtn.textContent=recipes.length?`Library (${recipes.length})`:'Library';
   this.recipeLibBtn.setAttribute('aria-pressed',String(!!this.recipeLibOpen));
  }
  const drawer=this.recipeLibDrawer;
  if(!drawer)return;
  drawer.hidden=!this.recipeLibOpen;
  if(!this.recipeLibOpen)return;
  const hasSaveable=!!((this.session?.layers?.length)||(this.ed?.serializeFxChainForRecipe?.()?.stages?.length));
  if(this.recipeLibSaveBtn)this.recipeLibSaveBtn.disabled=!hasSaveable;
  if(this.earlierDraftBtn)this.earlierDraftBtn.hidden=!ms?.hasClipDraftSync(this.earlierDraftKey());
  const list=this.recipeLibListEl;
  if(!list)return;
  list.replaceChildren();
  if(!recipes.length){
   list.append($('div',{class:'xwe-recipe-lib-empty'},'No saved Material Recipes yet. Paint Spectral Layers or add Post-FX, enter a name above, and click Save to Library for 1-click recall on any clip.'));
   return;
  }
  for(const item of recipes){
   const row=$('div',{class:'xwe-recipe-lib-row','data-recipe-id':item.id});
   const info=$('div',{class:'xwe-recipe-lib-info'});
   const badgeParts=[];
   if(item.layerCount>0)badgeParts.push(`${item.layerCount}L`);
   if(item.fxCount>0)badgeParts.push(`${item.fxCount}FX`);
   const badge=badgeParts.length?badgeParts.join(' + '):'1L';
   info.append(
    $('span',{class:'xwe-recipe-lib-name'},item.name||'Material Recipe'),
    $('span',{class:'xwe-recipe-lib-meta'},`${badge}${item.summary?' · '+item.summary:''}`)
   );
   const acts=$('div',{class:'xwe-recipe-lib-acts'});
   acts.append(
    $('button',{type:'button',class:'xwe-layers-act xwe-recipe-apply-btn','data-xwe-recipe-apply':item.id,title:`Apply "${item.name}" non-destructively onto this audio`,onclick:()=>void this.applyRecipeFromLibrary(item.id)},'Apply'),
    $('button',{type:'button',class:'xwe-layer-ico xwe-layer-del','data-xwe-recipe-delete':item.id,'aria-label':`Delete recipe ${item.name}`,title:`Delete "${item.name}" from Library`,onclick:()=>void this.deleteRecipeFromLibrary(item.id)},'×')
   );
   row.append(info,acts);
   list.append(row);
  }
 }
 buildLayersDock(){
  const dock=$('section',{class:'xwe-layers-dock','data-xwe-layers-dock':'true','aria-label':'Non-destructive Spectral Layers',hidden:'hidden'});
  const head=$('div',{class:'xwe-layers-head'});
  const titleWrap=$('div',{class:'xwe-layers-title-wrap'});
  /** @type {HTMLSpanElement} */ this.layersTitleEl=$('span',{class:'xwe-layers-title'},'Spectral Layers');
  /** @type {HTMLSpanElement} */ this.layersMetaEl=$('span',{class:'xwe-layers-meta'},'Non-destructive');
  titleWrap.append(this.layersTitleEl,this.layersMetaEl);
  const headActs=$('div',{class:'xwe-layers-head-acts'});
  /** @type {HTMLButtonElement} */ this.layerAddBtn=$('button',{type:'button',class:'xwe-layers-act xwe-layers-add','data-xwe-layer-add':'true',title:'Add a new independent spectral edit layer',onclick:()=>this.addLayer()},'+ Layer');
  /** @type {HTMLButtonElement} */ this.layerDupBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-dup':'true',title:'Duplicate the active spectral layer with all its strokes',onclick:()=>this.duplicateActiveLayer()},'Duplicate');
  /** @type {HTMLButtonElement} */ this.layerMergeBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-merge':'true',title:'Merge active layer down into the layer below it',onclick:()=>this.mergeLayerDown()},'Merge Down');
  /** @type {HTMLButtonElement} */ this.layerFlatBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-flat':'true',title:'Flatten all currently audible layers into one clean layer',onclick:()=>this.flattenLayers()},'Flatten');
  /** @type {HTMLButtonElement} */ this.layerColorBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-colors':'true','aria-pressed':String(!!this.layerColorMode),title:'Color-code the spectrogram overlay by layer palette instead of tool color',onclick:()=>{this.layerColorMode=!this.layerColorMode;this.savePrefs();if(this.session)this.updateVis(0,this.session.lay.frames-1,0,P().ROWS-1);this.sync()}},'Layer Colors');
  const closeBtn=$('button',{type:'button',class:'xwe-layers-close','aria-label':'Close Spectral Layers panel',title:'Close Spectral Layers (Shift+L)',onclick:()=>this.toggleLayersDock(false)},'×');
  headActs.append(this.layerAddBtn,this.layerDupBtn,this.layerMergeBtn,this.layerFlatBtn,this.layerColorBtn,closeBtn);
  head.append(titleWrap,headActs);
  /** @type {HTMLDivElement} */ this.layersListEl=$('div',{class:'xwe-layers-list',role:'list','aria-label':'Spectral layer stack'});
  /** @type {HTMLDivElement} */ this.layersInspectorEl=$('div',{class:'xwe-layers-inspector','data-xwe-layers-inspector':'true'});
  /** @type {HTMLDivElement} */ this.layersGraphEl=$('div',{class:'xwe-layers-graph','data-xwe-material-graph':'true'});
  /** @type {HTMLSpanElement} */ this.layersGraphTextEl=$('span',{class:'xwe-layers-graph-lineage'},'Source → Layers → Ready');
  const graphActs=$('div',{class:'xwe-layers-graph-acts'});
  /** @type {HTMLInputElement} */ this.recipeFileInput=$('input',{type:'file',accept:'.json,.xensonar-recipe.json,application/json',hidden:'hidden',onchange:ev=>{
   const file=ev.target.files?.[0];ev.target.value='';if(!file)return;
   file.text().then(txt=>{try{this.importRecipeJson(txt)}catch(err){this.notice('Could not load recipe: '+(err?.message||err),3600)}});
  }});
  /** @type {HTMLButtonElement} */ this.recipeLibBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-recipe-lib-toggle':'true','aria-pressed':'false',title:'Open built-in Material Recipe Library for 1-click recall across clips',onclick:()=>this.toggleRecipeLibrary()},'Library');
  /** @type {HTMLButtonElement} */ this.recipeSaveBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-recipe-save':'true',title:'Export non-destructive Material Recipe (.xensonar-recipe.json)',onclick:()=>this.saveMaterialRecipe()},'Save Recipe');
  /** @type {HTMLButtonElement} */ this.recipeLoadBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-recipe-load':'true',title:'Import a saved Material Recipe onto this audio',onclick:()=>this.recipeFileInput?.click()},'Load Recipe');
  graphActs.append(this.recipeLibBtn,this.recipeSaveBtn,this.recipeLoadBtn,this.recipeFileInput);
  this.layersGraphEl.append(this.layersGraphTextEl,graphActs);
  /** @type {HTMLDivElement | null} */ this.recipeLibDrawer=$('div',{class:'xwe-recipe-lib-drawer','data-xwe-recipe-lib-drawer':'true',hidden:'hidden'});
  const saveBar=$('div',{class:'xwe-recipe-lib-savebar'});
  this.recipeNameInput=$('input',{
   type:'text',class:'xwe-recipe-lib-input','data-xwe-recipe-name':'true',maxlength:'72',
   placeholder:'Recipe name (e.g. Warm Air Lift)…',
   'aria-label':'Material Recipe name',
   onkeydown:(/** @type {Xen.KeyInput} */ ev)=>{
    ev.stopPropagation();
    if(ev.key==='Enter'){ev.preventDefault();void this.saveRecipeToLibrary(this.recipeNameInput.value)}
   },
  });
  /** @type {HTMLButtonElement} */ this.recipeLibSaveBtn=$('button',{type:'button',class:'xwe-layers-act xwe-layers-add','data-xwe-recipe-lib-save':'true',title:'Store current Spectral Layers in the built-in Material Recipe Library',onclick:()=>void this.saveRecipeToLibrary(this.recipeNameInput?.value||'')},'Save to Library');
  /** @type {HTMLButtonElement} */ this.earlierDraftBtn=$('button',{type:'button',class:'xwe-layers-act',hidden:'hidden',title:'Export an earlier draft whose source audio cannot be verified automatically',onclick:()=>void this.exportEarlierDraft()},'Export Earlier Draft');
  saveBar.append(this.recipeNameInput,this.recipeLibSaveBtn,this.earlierDraftBtn);
  /** @type {HTMLDivElement | null} */ this.recipeLibListEl=$('div',{class:'xwe-recipe-lib-list','data-xwe-recipe-lib-list':'true'});
  this.recipeLibDrawer.append(saveBar,this.recipeLibListEl);
  dock.append(head,this.layersListEl,this.layersInspectorEl,this.layersGraphEl,this.recipeLibDrawer);
  return dock;
 }
 syncLayersUI(){
  const dock=this.layersDock;if(!dock)return;
  const open=this.spectral()&&this.layersOpen;
  dock.hidden=!open;
  if(!open)return;
  const s=/** @type {PaintSession} */ (this.session),layApi=LAY();
  const layers=s?.layers?.length?s.layers:[];
  const al=this.activeLayer(s);
  const anySolo=!!(layApi&&layApi.hasAnySolo(layers));
  if(this.layersMetaEl){
   if(!s){
    const arch=this.appliedArchiveForCurrentDoc();
    this.layersMetaEl.textContent=arch?`${arch.layerCount} archived · click Reopen Layers or paint to start`:'Ready · paint or click + Layer';
   }else{
    this.layersMetaEl.textContent=`${layers.length} layer${layers.length===1?'':'s'}${anySolo?' · SOLO':''}${al?` · Active: ${al.name}`:''}`;
   }
  }
  const activeIdx=al?layers.findIndex(l=>l.id===al.id):-1;
  if(this.layerDupBtn)this.layerDupBtn.disabled=!al;
  if(this.layerMergeBtn)this.layerMergeBtn.disabled=!(layers.length>=2&&activeIdx>0);
  if(this.layerFlatBtn)this.layerFlatBtn.disabled=layers.length<2;
  if(this.layerColorBtn)this.layerColorBtn.setAttribute('aria-pressed',String(!!this.layerColorMode));
  const list=this.layersListEl;
  const draggingOpacity=!!(this._draggingOpacityLayerId&&list&&list.querySelector(`input[data-xwe-layer-opacity="true"][data-layer-id="${this._draggingOpacityLayerId}"]`));
  if(!draggingOpacity)list.replaceChildren();
  if(!layers.length){
   this._draggingOpacityLayerId=null;
   const empty=$('div',{class:'xwe-layers-empty'});
   const arch=this.appliedArchiveForCurrentDoc();
   empty.append($('span',{},arch?`Your last ${arch.layerCount}-layer spectral edit is safely archived.`:'Layer 1 activates automatically on your first stroke, or create layers ahead of time.'));
   if(arch){
    empty.append($('button',{type:'button',class:'xwe-layers-act xwe-layers-reopen-inline',onclick:()=>this.reopenAppliedLayers()},`Reopen Layers (${arch.layerCount})`));
   }
   list.append(empty);
   this.layersInspectorEl.replaceChildren();
   this.layersInspectorEl.hidden=true;
   const fxNodes=Array.isArray(this.ed?.nodes)?this.ed.nodes:[];
   const activeFxCount=fxNodes.filter(n=>n&&n.enabled!==false).length;
   const fxSuffix=activeFxCount>0?` → ${activeFxCount} FX${this.ed?.bypass?' (Bypassed)':''}`:'';
   const autoTag=activeFxCount>0&&this._autoSavedClipKey&&this._autoSavedClipKey===this.currentClipKey()?' · Auto-saved':'';
   if(this.layersGraphTextEl)this.layersGraphTextEl.textContent=activeFxCount>0?`Source → 0 Layers${fxSuffix}${autoTag}`:'Source → Layers → Ready';
   if(this.layersGraphEl)this.layersGraphEl.setAttribute('data-graph-mode',activeFxCount>0?'full':'idle');
   if(this.recipeSaveBtn)this.recipeSaveBtn.disabled=!(this.ed?.serializeFxChainForRecipe?.()?.stages?.length);
   this.syncRecipeLibraryUI();
   return;
  }
  const defs=P().FIELD_DEFAULTS;
  if(!this._layerSummaryCache)/** @type {WeakMap<any, any>} */ this._layerSummaryCache=new WeakMap();
  const sVer=s?.version|0;
  /* Render top-to-bottom (highest index = top of stack); skip DOM teardown while dragging opacity slider */
  if(!draggingOpacity)for(let idx=layers.length-1;idx>=0;idx--){
   const layer=layers[idx];
   const isActive=layer.id===s.activeLayerId;
   const mutedBySolo=anySolo&&!layer.solo;
   let summary={dirty:false,kinds:['Empty']};
   if(layApi){
    const hit=this._layerSummaryCache.get(layer);
    const lRev=layer.rev|0;
    if(hit&&hit.rev===lRev&&hit.sVer===sVer){
     summary=hit.summary;
    }else{
     summary=layApi.summarizeLayer(layer,defs);
     this._layerSummaryCache.set(layer,{rev:lRev,sVer,summary});
    }
   }
   const row=$('div',{
    class:'xwe-layer-row',
    role:'listitem',
    'data-layer-id':layer.id,
    'data-active':String(isActive),
    'data-muted':String(!layer.visible||mutedBySolo),
    'data-solo':String(!!layer.solo),
    'data-locked':String(!!layer.locked),
   });
   row.addEventListener('click',e=>{
    if(/** @type {HTMLElement} */ (e.target).closest('button,input,select'))return;
    this.selectLayer(layer.id);
   });
   const swatch=$('span',{class:'xwe-layer-swatch','aria-hidden':'true'});
   swatch.style.background=layer.color;
   const visBtn=$('button',{
    type:'button',class:'xwe-layer-ico','data-role':'visible','data-xwe-layer-vis':'true','aria-pressed':String(!!layer.visible),
    'aria-label':`${layer.visible?'Mute':'Show'} ${layer.name}`,
    title:layer.visible?'Mute layer (hide its spectral edits)':'Unmute layer',
    onclick:()=>this.toggleLayerVisible(layer.id),
   });
   visBtn.innerHTML=layer.visible
    ?'<svg aria-hidden="true" viewBox="0 0 16 16" width="13" height="13" fill="none"><path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>'
    :'<svg aria-hidden="true" viewBox="0 0 16 16" width="13" height="13" fill="none"><path d="M2.5 2.5l11 11M6.4 4.3A6.8 6.8 0 0 1 8 4c4.1 0 6.5 4 6.5 4a12 12 0 0 1-2.1 2.5M4.1 5.6A12 12 0 0 0 1.5 8s2.4 4 6.5 4c.9 0 1.7-.2 2.4-.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
   const soloBtn=$('button',{
    type:'button',class:'xwe-layer-ico xwe-layer-solo','data-role':'solo','data-xwe-layer-solo':'true','aria-pressed':String(!!layer.solo),
    'aria-label':`Solo ${layer.name}`,
    title:'Solo layer (audition & display only soloed layers)',
    onclick:()=>this.toggleLayerSolo(layer.id),
   },'S');
   const lockBtn=$('button',{
    type:'button',class:'xwe-layer-ico xwe-layer-lock','data-role':'lock','data-xwe-layer-lock':'true','aria-pressed':String(!!layer.locked),
    'aria-label':`${layer.locked?'Unlock':'Lock'} ${layer.name}`,
    title:layer.locked?'Unlock layer for painting':'Lock layer against accidental strokes',
    onclick:()=>this.toggleLayerLock(layer.id),
   },layer.locked?'🔒':'🔓');
   const main=$('div',{class:'xwe-layer-main'});
   if(this._renamingLayerId===layer.id){
    const inp=$('input',{
     type:'text',class:'xwe-layer-rename','aria-label':`Rename ${layer.name}`,value:layer.name,maxlength:'36',
     onkeydown:(/** @type {Xen.KeyInput} */ ev)=>{
      ev.stopPropagation();
      if(ev.key==='Enter'){ev.preventDefault();this.renameLayer(layer.id,inp.value)}
      else if(ev.key==='Escape'){ev.preventDefault();this._renamingLayerId=null;this.sync()}
     },
     onblur:()=>this.renameLayer(layer.id,inp.value),
    });
    main.append(inp);
    root.requestAnimationFrame?.(()=>{inp.focus();inp.select()});
   }else{
    const nameBtn=$('button',{
     type:'button',class:'xwe-layer-name',title:'Click to select · double-click to rename',
     onclick:()=>this.selectLayer(layer.id),
     ondblclick:(/** @type {Xen.FieldInput} */ ev)=>{ev.stopPropagation();this._renamingLayerId=layer.id;this.sync()},
    },layer.name);
    main.append(nameBtn);
   }
   const tags=$('span',{class:'xwe-layer-tags'});
   const shownKinds=summary.kinds.slice(0,3);
   for(const k of shownKinds)tags.append($('span',{class:'xwe-layer-tag','data-empty':String(k==='Empty')},k));
   if(layer.blendMode&&layer.blendMode!=='normal')tags.append($('span',{class:'xwe-layer-tag xwe-layer-tag-mode'},layer.blendMode));
   if(layer.offsetCols||layer.offsetRows){
    const ms=Math.round((layer.offsetCols|0)*P().HOP*1000/s.sr);
    const parts=[];
    if(layer.offsetCols)parts.push(`${ms>=0?'+':''}${ms}ms`);
    if(layer.offsetRows)parts.push(`${layer.offsetRows>0?'+':''}${layer.offsetRows}r`);
    tags.append($('span',{class:'xwe-layer-tag xwe-layer-tag-off'},parts.join(' ')));
   }
   main.append(tags);

   const opWrap=$('label',{class:'xwe-layer-opacity',title:`${layer.name} mix opacity (0–100%)`});
   const opVal=$('span',{class:'xwe-layer-op-val'},`${Math.round(layer.opacity*100)}%`);
   const endOpDrag=()=>{if(this._draggingOpacityLayerId===layer.id){this._draggingOpacityLayerId=null;this.syncLayersUI()}};
   const opRange=$('input',{
    type:'range',min:'0',max:'100',step:'1',value:String(Math.round(layer.opacity*100)),
    'data-xwe-layer-opacity':'true',
    'data-layer-id':layer.id,
    'aria-label':`Opacity for ${layer.name}`,
    onpointerdown:()=>{this._draggingOpacityLayerId=layer.id},
    onpointerup:endOpDrag,
    onpointercancel:endOpDrag,
    onblur:endOpDrag,
    oninput:ev=>{
     this._draggingOpacityLayerId=layer.id;
     const v=Number(ev.target.value);
     opVal.textContent=`${Math.round(v)}%`;
     this.setLayerOpacity(layer.id,v/100,false);
    },
    onchange:ev=>{
     this._draggingOpacityLayerId=null;
     this.setLayerOpacity(layer.id,Number(ev.target.value)/100,true);
    },
   });
   opWrap.append(opRange,opVal);

   const acts=$('div',{class:'xwe-layer-row-acts'});
   const upBtn=$('button',{
    type:'button',class:'xwe-layer-ico','aria-label':`Move ${layer.name} up`,title:'Move layer up',
    disabled:idx>=layers.length-1?'disabled':null,
    onclick:()=>this.moveLayer(layer.id,1),
   },'↑');
   const dnBtn=$('button',{
    type:'button',class:'xwe-layer-ico','aria-label':`Move ${layer.name} down`,title:'Move layer down',
    disabled:idx<=0?'disabled':null,
    onclick:()=>this.moveLayer(layer.id,-1),
   },'↓');
   const delBtn=$('button',{
    type:'button',class:'xwe-layer-ico xwe-layer-del','aria-label':`Delete ${layer.name}`,
    title:layers.length>1?`Delete ${layer.name}`:`Clear ${layer.name}`,
    disabled:layer.locked?'disabled':null,
    onclick:()=>this.deleteLayer(layer.id),
   },'×');
   acts.append(upBtn,dnBtn,delBtn);
   row.append(swatch,visBtn,soloBtn,lockBtn,main,opWrap,acts);
   list.append(row);
  }

  /* Active layer inspector strip: Blend Mode + non-destructive Time/Pitch Offset + Clear Layer */
  const insp=this.layersInspectorEl;
  insp.replaceChildren();
  if(!al){insp.hidden=true;return}
  insp.hidden=false;
  const activeLbl=$('span',{class:'xwe-layers-insp-name'});
  const dot=$('span',{class:'xwe-layer-dot','aria-hidden':'true'});dot.style.background=al.color;
  activeLbl.append(dot,$('span',{},al.name));

  const blendLbl=$('label',{class:'xwe-layers-insp-ctl'});
  const blendSel=$('select',{'data-xwe-layer-blend':'true','aria-label':`Blend mode for ${al.name}`,onchange:ev=>this.setLayerBlend(al.id,ev.target.value)});
  for(const [val,label,tip] of (layApi?.BLEND_MODES||[['normal','Normal','']])){
   const opt=$('option',{value:val,title:tip},label);
   if(al.blendMode===val)opt.selected=true;
   blendSel.append(opt);
  }
  blendLbl.append($('span',{},'Blend'),blendSel);

  const ms=Math.round((al.offsetCols|0)*P().HOP*1000/s.sr);
  const timeCtl=$('div',{class:'xwe-layers-insp-nudge'});
  timeCtl.append(
   $('span',{class:'xwe-layers-insp-lbl'},'Time'),
   $('button',{type:'button',class:'xwe-layer-nudge-btn','data-xwe-layer-time':'-1','aria-label':`Shift ${al.name} earlier`,title:'Shift layer mask -4 STFT hops earlier',onclick:()=>this.nudgeLayerOffset(al.id,-4,0)},'−'),
   $('span',{class:'xwe-layers-insp-val'},`${ms>=0?'+':''}${ms} ms`),
   $('button',{type:'button',class:'xwe-layer-nudge-btn','data-xwe-layer-time':'1','aria-label':`Shift ${al.name} later`,title:'Shift layer mask +4 STFT hops later',onclick:()=>this.nudgeLayerOffset(al.id,4,0)},'+'),
  );
  const pitchCtl=$('div',{class:'xwe-layers-insp-nudge'});
  pitchCtl.append(
   $('span',{class:'xwe-layers-insp-lbl'},'Pitch'),
   $('button',{type:'button',class:'xwe-layer-nudge-btn','data-xwe-layer-pitch':'-1','aria-label':`Shift ${al.name} lower in pitch`,title:'Shift layer mask -4 log-frequency rows down',onclick:()=>this.nudgeLayerOffset(al.id,0,-4)},'−'),
   $('span',{class:'xwe-layers-insp-val'},`${(al.offsetRows|0)>=0?'+':''}${al.offsetRows|0} r`),
   $('button',{type:'button',class:'xwe-layer-nudge-btn','data-xwe-layer-pitch':'1','aria-label':`Shift ${al.name} higher in pitch`,title:'Shift layer mask +4 log-frequency rows up',onclick:()=>this.nudgeLayerOffset(al.id,0,4)},'+'),
  );
  const inspActs=$('div',{class:'xwe-layers-insp-acts'});
  if(al.offsetCols||al.offsetRows){
   inspActs.append($('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-reset-offset':'true',title:'Reset time and pitch offset to 0',onclick:()=>this.resetLayerOffset(al.id)},'Reset Offset'));
  }
  inspActs.append($('button',{type:'button',class:'xwe-layers-act',title:`Rename ${al.name}`,onclick:()=>{this._renamingLayerId=al.id;this.sync()}},'Rename'));
  inspActs.append($('button',{type:'button',class:'xwe-layers-act xwe-layers-clear-one',disabled:al.locked?'disabled':null,title:`Clear all strokes on ${al.name} only`,onclick:()=>this.clear(true)},'Clear Layer'));
  insp.append(activeLbl,blendLbl,timeCtl,pitchCtl,inspActs);
  if(this.layersGraphTextEl){
   const mg=MG(),g=s&&mg?this.ensureMaterialGraph(s):null;
   const autoTag=(this.dirty||(this.ed?.activePortableFxCount?.()>0))&&this._autoSavedClipKey&&this._autoSavedClipKey===this.currentClipKey()?' · Auto-saved':'';
   if(g&&mg){
    const d=mg.describeGraph(g,layers);
    const fxTxt=d.fxCount>0?` → ${d.fxCount} FX${d.fxBypassed?' (Bypassed)':''}`:'';
    const modeTxt=d.mode==='incremental'?`Incremental (${d.reusedPct}% reused)`:d.modeLabel;
    this.layersGraphTextEl.textContent=`Source → ${d.activeLayers}/${d.totalLayers} Layers → ${modeTxt}${fxTxt}${autoTag}`;
    this.layersGraphEl?.setAttribute('data-graph-mode',d.mode);
   }else{
    this.layersGraphTextEl.textContent=`Source → Layers → Ready${autoTag}`;
    this.layersGraphEl?.setAttribute('data-graph-mode','idle');
   }
  }
  const hasPortableFx=!!(this.ed?.serializeFxChainForRecipe?.()?.stages?.length);
  if(this.recipeSaveBtn)this.recipeSaveBtn.disabled=!layers.length&&!hasPortableFx;
  this.syncRecipeLibraryUI();
 }
