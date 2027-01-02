
const __F35634Default=()=>({schema:'xensonar-dual-donor-ui-v2',revision:'aligned',name:'Untitled sound crossing',sources:{A:{kind:'active',id:null,label:'Current Forge donor',revision:null},B:null},regions:[],links:[],operation:'cross',imprintDirection:'A_to_B',remainder:'undecided',updatedAt:0});

/* xen-lazy:lab */


/* xen-lazy:lab */


// Identity is content based. WebCrypto is preferred; the full-byte FNV fallback is diagnostic,
// not a security signature. Never use file name or lastModified as a content identity.

/* xen-lazy:lab */


/* xen-lazy:lab */


const __f35635FeatureName={all:'Sound character',resonance:'Resonances',texture:'Texture',motion:'Motion'};
// Deterministic first-hear recipe follows the selected method; existing marks survive.
// Never mutate a manual blueprint or infer its intended property-to-property links.
/* F3.56.46: editable draft and completed-render provenance have separate owners. */

/* xen-lazy:lab */


/* xen-lazy:lab */



/* xen-lazy:lab */




/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */


/* xen-lazy:lab */



/* xen-lazy:lab */



/* xen-lazy:lab */




/* xen-lazy:lab */




/* xen-lazy:lab */


/* xen-lazy:lab */

/* xen-lazy:forge-engines (workbench, persistence & __SpectralForgeF35 wiring moved to src/forge/99_forge_engines_init.js) */

/* Starter presets retain their existing durable material entries for legacy Material Track
   consumers. Their Root Follow configuration uses the SAME synth descriptor as the
   ordinary Melodic Loop -> Root Follow send action (rather than a flowing PCM route).
   On re-entry, an already-rendered legacy starter needs only its RFL recipe updated;
   do not re-render its WAV. No startup renderer is added. */
/** The loop of a demo project with one pattern on all tracks.
 * @returns {Xen.LoopComposer} */
function __xenStarterDemoComposer(project,pattern){
 const state=$n(project.composer);
 state.tracks=state.tracks.map(track=>({...track,patternPresetId:pattern}));
 return /** @type {any} */ (_7(state,project.patternVariants,project.patternLinks));
}
function __xenStarterIsDirectSynth(/** @type {string} */ id){
 const cfg=Yp().entryConfigs[id];
 return cfg?.sourceKind==='synth'&&cfg?.renderMode==='direct'&&
        Array.isArray(cfg?.synthPattern?.notes)&&cfg.synthPattern.notes.length>0;
}
async function __xenStarterRenderDemo(){
 await u0e();
 if(!__XenQuick.adapters.has('material')||!__XenQuick.adapters.has('rootFollow'))throw Error('Open the Main Room to prepare starter materials.');
 const builtins=z7(4),outputs=[];
 for(let i=0;i<__XenStarterDemoSpecs.length;i++){
  const spec=__XenStarterDemoSpecs[i],id=spec.id,name=spec.name;
  const choice=builtins.find(item=>item.id===spec.projectId)||builtins[0];
  const loop=__xenStarterDemoComposer(choice.project,spec.pattern||'patternA');
  const config=L9e({loopComposer:loop});
  if(config?.sourceKind!=='synth'||config?.renderMode!=='direct'||!config.synthPattern?.notes?.length){
   throw Error('Starter preset '+name+' is not eligible for direct Melodic Loop synthesis.');
  }
  let entry=bs().entries.find(item=>item.id===id);
  // Existing legacy audio remains available to Material Track. Migration only rebinds RFL.
  const stored=entry?await Uhe(QT,id,'Failed to verify starter material'):null;
  if(!stored?.blob||stored.blob.size<=44){
   const rendered=await VR(/** @type {any} */ ({loopComposer:loop,materialExport:{name,bpm:108}}));
   const meta=I9e({material:{name,role:'loop',bpm:108},loopComposer:loop,rendered,handoff:{}});
   const pkg=$M('canonical-forge-bridge',Ly(meta,rendered.blob));
   entry=await __registerDurableMaterial({...pkg,id,rootFollowPreferred:true});
  }
  ri('rootFollowBankMembership',{entryId:/** @type {import('./ts/live/materialLibrary').MaterialEntry} */ (entry).id,enabled:true,activate:false,config});
  outputs.push({id:/** @type {import('./ts/live/materialLibrary').MaterialEntry} */ (entry).id,name});
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 if(!__XenMetaSessions.completeStarterDemo(outputs))throw Error('Starter-demo references could not be saved.');
 try{localStorage.removeItem(__XenStarterPendingKey)}catch{}
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
}
__XenStarterMaterial.attach(__xenStarterRenderDemo,value=>!__XenStarterMaterial.pending()&&__XenStarterDemoIds.filter(id=>!__XenStarterMaterial.requested(value)||id===(typeof value==='string'?value:value.id)).every(id=>{const blob=bs().entries.find(entry=>entry.id===id)?.blob;return !!blob&&blob.size>44&&__xenStarterIsDirectSynth(id)}));
