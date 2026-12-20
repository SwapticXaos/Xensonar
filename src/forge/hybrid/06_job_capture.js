// Snapshot identity, carrier memo and immutable render capture have one owner.
function __createF352JobCapture({pe,Vt,__F341Workbench,__F352Session,xR,__f333Signature,__f352Clone,__f352Freeze,Zp,ph,__ForgeF33,__f3565PitchSemis,__f3565PitchSupport,sourceKey,readTuning}){
 const carrierCapture=__createForgeCarrierCapture({signature:__f333Signature,Grid:ph,buildPlan:__ForgeF33.buildCarrierSupportPlan,freeze:__f352Freeze});
 let signatureMemo=null;
function carrierSignature(state){if(!signatureMemo||signatureMemo.grid!==state.spectralData||signatureMemo.revision!==state.renderVersion)signatureMemo={grid:state.spectralData,revision:state.renderVersion,key:__f333Signature(state.spectralData)};return signatureMemo.key;}
function effectiveRecipe(draft){const recipe=draft?.sound?.combination??__F352Session.export();return {...recipe,amount:recipe.enabled?recipe.amount:0};}
function phraseGridSignature(config){
  if(config?.params?.gestaltMode!=='phrase'||!config?.params?.phraseGridLock||config.params.phraseGridLock==='off')return null;
  const g=globalThis.__XenLiveGrid?.snapshot?.();
  return g?[config.params.phraseGridLock,g.tuning,g.mode,Math.round(g.rootHz||220),g.allowed]:[config.params.phraseGridLock,'default-12edo'];
}
function voiceSettings(state,draft){
  return draft?.sound?.cecilia??xR('vocal',state.carrierIntegralSynthLab?.readerSettings);
}
function identity(state=pe.getState(),draft){
  const r=Vt.getSnapshot(),config=draft?.config??__F341Workbench.getConfig();
  const recipe=effectiveRecipe(draft),voice=recipe.amount>0?voiceSettings(state,draft):null;
  return JSON.stringify(['forge-f3.55',sourceKey(r.source),r.model?.hybrid?.sourceGrains?.version,r.model?.bodyV3?.registerPolicy,
   carrierSignature(state),readTuning(),state.spectralData.melodicCarrier??null,state.materialExport.bars,state.materialExport.bpm,state.materialExport.beatsPerBar,__F341Workbench.fingerprint(config),phraseGridSignature(config),recipe.amount>0?recipe:{amount:0},voice]);
 }
function capture(state,draft){const runtime=Vt.getSnapshot(),source=runtime.model?.hybrid?.sourceGrains??runtime.model?.hybrid;
  if((!draft&&!runtime.selected)||!source?.atlas)throw Error("Please extract and activate Donor Sustain from a donor selection.");
  const workbenchConfig=__f352Clone(draft?.config??__F341Workbench.getConfig());
  const config=__f352Freeze({...workbenchConfig,params:{...workbenchConfig.params,carrierTranspose:workbenchConfig.params.carrierTranspose}});
  // F3.56: the PCM material experiment is a separate supported source path.
  // It intentionally keeps engine='spectral' in saved recipes so that the
  // retired historical Sustain presets are not silently reactivated.
  if(!config.params.materialPilot)
   throw Error("Please choose a compatible donor listening mode (Sound Material or Donor Sustain).");
  const durationSec=Zp(state.materialExport.bars,state.materialExport.bpm,state.materialExport.beatsPerBar),sampleRate=48000,recipe=__f352Freeze(effectiveRecipe(draft)),cecilia=__f352Freeze(__f352Clone(voiceSettings(state,draft)));
  // Snapshot providers read the current store. Explicit older states bypass hits.
  const captured=carrierCapture.capture(state,durationSec,sampleRate,state===pe.getState()),carrierKey=captured.key;
  const gridSig=phraseGridSignature(config);
  const donorKey=JSON.stringify([carrierKey,sourceKey(runtime.source),__F341Workbench.fingerprint(config),gridSig,__f3565PitchSemis()]),syntheticKey=JSON.stringify([carrierKey,cecilia,__f3565PitchSemis(),recipe.mode==='state'?[donorKey,recipe.coupling]:null]);
  const model=__F341Workbench.materialModel(source,config);
  // Atlas and PCM are read-only owned extraction data; materialModel only replaces windows.
  let support=__f3565PitchSupport(captured.support,__f3565PitchSemis());
  // A repeated legato note can have no visible gap on the raster. Keep its
  // score onset while the Melodic Loop document still matches the drawing.
  if(config.params.gestaltMode==='phrase'){
   let nextPlan=support.plan;
   if(config.params.phraseGridLock&&config.params.phraseGridLock!=='off'&&typeof createRichTransferDSP==='function'){
    const gridSpec=globalThis.__XenLiveGrid?.snapshot?.()||null;
    nextPlan=createRichTransferDSP().applyLiveGridToCarrierPlan(nextPlan,gridSpec,config.params.phraseGridLock);
   }
   const doc=state.spectralData.melodicCarrier;
   if(doc?.version==='melodic-carrier-v1'&&doc.durationBeats>0&&doc.rasterSignature===__f333Signature(state.spectralData)){
    const phraseEntries=(doc.notes??[]).filter(n=>Number.isFinite(n.startBeat)&&(!n.gainCurve?.length||n.gainCurve.some(g=>g>0))).map(n=>n.startBeat/doc.durationBeats);
    nextPlan=Object.freeze({...nextPlan,phraseEntries:Object.freeze(phraseEntries)});
   }
   if(nextPlan!==support.plan)support=Object.freeze({...support,plan:nextPlan});
  }
  return Object.freeze({key:identity(state,draft),donorKey,syntheticKey,support,model,config,cecilia,recipe,sampleRate,durationSec,
   manifest:__f352Freeze({schema:'xensonar-forge-result-v1',audioOrigin:recipe.amount===0?'SOURCE_ONLY':'SOURCE_PLUS_SYNTH',carrierKey,donorKey,syntheticKey,sourceRevision:runtime.sourceRevision,sourceName:runtime.source?.fileName??'',sourceSelection:[runtime.source?.importStartSec,runtime.source?.importDurationSec],bars:state.materialExport.bars,bpm:state.materialExport.bpm,beatsPerBar:state.materialExport.beatsPerBar,config,cecilia,recipe})});
 }
 return Object.freeze({identity,capture});
}
