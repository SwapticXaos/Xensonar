// @ts-check
// Snapshot identity, carrier memo and immutable render capture have one owner.
/**
 * @param {{
 *   pe: any;
 *   Vt: any;
 *   __F341Workbench: any;
 *   __F352Session: any;
 *   xR: (kind: string, settings?: any) => any;
 *   __f333Signature: (spectralData: any) => string;
 *   __f352Clone: <T>(value: T) => T;
 *   __f352Freeze: <T>(value: T) => T;
 *   Zp: (bars: number, bpm: number, beatsPerBar: number) => number;
 *   ph: any;
 *   __ForgeF33: any;
 *   __f3565PitchSemis: () => number;
 *   __f3565PitchSupport: (support: any, semis: number) => any;
 *   sourceKey: (source: any) => any;
 *   readTuning: () => any;
 * }} deps
 */
function __createF352JobCapture({pe,Vt,__F341Workbench,__F352Session,xR,__f333Signature,__f352Clone,__f352Freeze,Zp,ph,__ForgeF33,__f3565PitchSemis,__f3565PitchSupport,sourceKey,readTuning}){
 const carrierCapture=__createForgeCarrierCapture({signature:__f333Signature,Grid:ph,buildPlan:__ForgeF33.buildCarrierSupportPlan,freeze:__f352Freeze});
 /** @type {{ grid: any; revision: any; key: string } | null} */
 let signatureMemo=null;
/** @param {any} state */
function carrierSignature(state){if(!signatureMemo||signatureMemo.grid!==state.spectralData||signatureMemo.revision!==state.renderVersion)signatureMemo={grid:state.spectralData,revision:state.renderVersion,key:__f333Signature(state.spectralData)};return signatureMemo.key;}
/** @param {any} [draft] */
function effectiveRecipe(draft){const recipe=draft?.sound?.combination??__F352Session.export();return {...recipe,amount:recipe.enabled?recipe.amount:0};}
/** @param {any} config */
function phraseGridSignature(config){
  if(config?.params?.gestaltMode!=='phrase'||!config?.params?.phraseGridLock||config.params.phraseGridLock==='off')return null;
  const g=globalThis.__XenLiveGrid?.snapshot?.();
  return g?[config.params.phraseGridLock,g.tuning,g.mode,Math.round(g.rootHz||220),g.allowed]:[config.params.phraseGridLock,'default-12edo'];
}
/** @param {any} state @param {any} [draft] */
function voiceSettings(state,draft){
  return draft?.sound?.cecilia??xR('vocal',state.carrierIntegralSynthLab?.readerSettings);
}
/** @param {any} [draft] */
function phraseRequested(draft){
  return __forgeRichActive((draft?.config??__F341Workbench.getConfig()).params);
 }
 function selectionSpec(){return __ForgePassageImplant.snapshot().passageSource;}
 /** @param {any} [draft] @param {any} [prepared] */
 function inputs(draft,prepared){
  const runtime=Vt.getSnapshot();
  const workbench=draft?.config??__F341Workbench.getConfig();
  if(globalThis.__XenForgeContracts&&globalThis.__XenTs_units&&workbench?.params){globalThis.__XenTs_units.recordBoundaryShadow('forge.workbench.params',globalThis.__XenForgeContracts.validateRichTransferParams(workbench.params));}
  if(!phraseRequested(draft))return {runtime,config:workbench,passage:null};
  const spec=selectionSpec(),passage=prepared?.passage??__ForgePassageImplant.passages.peek(spec);
  const donor=passage&&__ForgePassageImplant.passages.preparedDonor();
  const matching=donor?.passage.key===passage?.key?donor:null;
  return {
   runtime:{source:passage?.source,model:prepared?.model??matching?.model,sourceRevision:prepared?prepared.revision:matching?.revision,modelRevision:prepared?prepared.modelRevision:matching?.modelRevision},
   config:passage?__F341Workbench.configForSource(workbench,passage.source):workbench,
   passage
  };
 }
 /** @param {any} state @param {any} draft @param {any} input @param {string} [sourceToken] */
 function keyFor(state,draft,input,sourceToken){
  const {runtime:r,config,passage}=input;
  const recipe=effectiveRecipe(draft),voice=recipe.amount>0?voiceSettings(state,draft):null;
  // A library entry can be unresolved during a readiness check; its provisional
  // token never becomes the key of a rendered result.
  const source=sourceToken??(phraseRequested(draft)?(passage?.key??__ForgePassageImplant.passages.token(selectionSpec())):sourceKey(r.source));
  const donorRevision=phraseRequested(draft)?[r.sourceRevision??null,r.modelRevision??null]:null;
  return JSON.stringify(['forge-f3.55',source,donorRevision,
   carrierSignature(state),readTuning(),state.spectralData.melodicCarrier??null,state.materialExport.bars,state.materialExport.bpm,state.materialExport.beatsPerBar,__F341Workbench.fingerprint(config),phraseGridSignature(config),recipe.amount>0?recipe:{amount:0},voice,
   phraseRequested(draft)?null:[r.model?.hybrid?.sourceGrains?.version,r.model?.bodyV3?.registerPolicy]]);
 }
 /** @param {any} [state] @param {any} [draft] */
 function identity(state=pe.getState(),draft){return keyFor(state,draft,inputs(draft));}
 // Watching the choice uses a stable token while a saved Donor is decoded.
 // The actual PCM key is only used for readiness, synthesis and cache reuse.
 function watchIdentity(){
  if(!phraseRequested())return identity();
  const spec=selectionSpec();
  const token=__ForgePassageImplant.passages.token(spec);
  if(spec.kind!=='library')return keyFor(pe.getState(),null,inputs(),token);
  return keyFor(pe.getState(),null,{
   config:__F341Workbench.getConfig(),runtime:{},passage:null
  },token);
 }
 /** @param {any} state @param {any} [draft] @param {any} [prepared] */
 function capture(state,draft,prepared){
  const input=inputs(draft,prepared),{runtime,passage}=input;
  const source=runtime.model?.hybrid?.sourceGrains??runtime.model?.hybrid;
  if((!draft&&!passage&&!runtime.selected)||!source?.atlas)throw Error("Please extract and activate Donor Sustain from a donor selection.");
  const workbenchConfig=__f352Clone(input.config);
  const config=__f352Freeze(workbenchConfig);
  // F3.56: the PCM material experiment is a separate supported source path.
  // It intentionally keeps engine='spectral' in saved recipes so that the
  // retired historical Sustain presets are not silently reactivated.
  if(!config.params.materialPilot)
   throw Error("Please choose a compatible donor listening mode (Sound Material or Donor Sustain).");
  const durationSec=Zp(state.materialExport.bars,state.materialExport.bpm,state.materialExport.beatsPerBar),sampleRate=48000,recipe=__f352Freeze(effectiveRecipe(draft)),cecilia=__f352Freeze(__f352Clone(voiceSettings(state,draft)));
  // Snapshot providers read the current store. Explicit older states bypass hits.
  const captured=carrierCapture.capture(state,durationSec,sampleRate,state===pe.getState()),carrierKey=captured.key;
  const gridSig=phraseGridSignature(config);
  const donorKey=JSON.stringify([carrierKey,passage?.key??sourceKey(runtime.source),passage?[runtime.sourceRevision??null,runtime.modelRevision??null]:null,__F341Workbench.fingerprint(config),gridSig,__f3565PitchSemis()]),syntheticKey=JSON.stringify([carrierKey,cecilia,__f3565PitchSemis(),recipe.mode==='state'?[donorKey,recipe.coupling]:null]);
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
    const phraseEntries=(doc.notes??[]).filter((/** @type {any} */ n)=>Number.isFinite(n.startBeat)&&(!n.gainCurve?.length||n.gainCurve.some((/** @type {number} */ g)=>g>0))).map((/** @type {any} */ n)=>n.startBeat/doc.durationBeats);
    nextPlan=Object.freeze({...nextPlan,phraseEntries:Object.freeze(phraseEntries)});
   }
   if(nextPlan!==support.plan)support=Object.freeze({...support,plan:nextPlan});
  }
  return Object.freeze({key:keyFor(state,draft,input),donorKey,syntheticKey,support,model,config,cecilia,recipe,sampleRate,durationSec,
   manifest:__f352Freeze({schema:'xensonar-forge-result-v1',audioOrigin:recipe.amount===0?'SOURCE_ONLY':'SOURCE_PLUS_SYNTH',carrierKey,donorKey,syntheticKey,sourceRevision:runtime.sourceRevision,sourceName:passage?.label??runtime.source?.fileName??'',passageKey:passage?.key??null,sourceSelection:passage?[passage.startSec,passage.durationSec]:[runtime.source?.importStartSec,runtime.source?.importDurationSec],bars:state.materialExport.bars,bpm:state.materialExport.bpm,beatsPerBar:state.materialExport.beatsPerBar,config,cecilia,recipe})});
 }
 /** @param {any} draft @param {() => void} check */
 async function preparePhrase(draft, check){
  if(!phraseRequested(draft))return null;
  const spec=selectionSpec();
  const token=__ForgePassageImplant.passages.token(spec);
  const current=()=>{
   check();
   if(token!==__ForgePassageImplant.passages.token(selectionSpec()))
    throw new DOMException('Rich Transfer passage changed','AbortError');
  };
  return __ForgePassageImplant.passages.preparePhrase(spec,current);
 }
 return Object.freeze({identity,watchIdentity,capture,preparePhrase,phraseRequested});
}

