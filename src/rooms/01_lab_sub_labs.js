/* Extracted from src/rooms/lab.js: Fractalia & Emilia Forge sub-labs */
/** Hands a file to the player. */
function rP(/** @type {Blob} */ e,/** @type {string} */ t){if(typeof window>"u")return;const n=window.URL.createObjectURL(e);DV(n,e,t,"spectralForge/carrierDonorV2FrontActions.triggerBlobDownload");const r=window.document.createElement("a");r.href=n,r.download=t,window.document.body.appendChild(r),r.click(),r.remove(),window.setTimeout(()=>{window.URL.revokeObjectURL(n),NV(n,"spectral-forge-room-download-url-revoked")},5e3)}
/** @param {{ material: import('../ts/forge/synthLabs').FractaliaMaterial | null | undefined }} props */
function FractaliaMaterialImage({material}){
 const ref=P.useRef(/** @type {HTMLCanvasElement | null} */ (null));P.useEffect(()=>{const canvas=ref.current;if(!canvas)return;const ctx=/** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));ctx.fillStyle='#081b1b';ctx.fillRect(0,0,288,96);if(!material)return;
  if(material.version===3){const {field,columns,rows}=material;for(let x=0;x<columns;x++)for(let y=0;y<rows;y++){const value=Math.sqrt(field[x*rows+y]);if(value<=0)continue;ctx.fillStyle=`rgba(94,234,212,${value})`;ctx.fillRect(x/columns*288,96-(y+1)/rows*96,Math.ceil(288/columns),Math.ceil(96/rows))}}
  else{ctx.strokeStyle='#5eead4';ctx.beginPath();material.contour.forEach((v,i)=>{const x=i/(material.contour.length-1)*288,y=48-v*40;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()}
 },[material]);return P.createElement('canvas',{ref,width:288,height:96,'data-fractalia-template':material?.version||'none','aria-label':'Active instrument sound-colour template',style:{width:'100%',height:96,display:'block',border:'1px solid #285a51',borderRadius:4}});
}
function FractaliaForgeLab(){
 const h=P.createElement,[recipe,setRecipe]=P.useState(/** @type {() => import('../ts/forge/synthLabs').FractaliaRecipe} */ (__Fractalia.snapshot)),[atlas,setAtlas]=P.useState(/** @type {any} what the renderer reads, prepared from drawing and recipe */ (null)),[captureDetail,setCaptureDetail]=P.useState('standard'),[preparing,setPreparing]=P.useState(false),[busy,setBusy]=P.useState(false),[error,setError]=P.useState(''),[status,setStatus]=P.useState(''),[name,setName]=P.useState(recipe.name),[tick,refresh]=P.useReducer(v=>v+1,0),file=P.useRef(/** @type {HTMLInputElement | null} */ (null));
 const grid=pe(s=>s.spectralData),version=pe(s=>s.renderVersion),material=pe(s=>s.materialExport),duration=material.bars*(material.beatsPerBar||4)*60/material.bpm,session=__Fractalia.libraryState(),entries=__Fractalia.libraryEntries(),slots=__Fractalia.slotState(),legacy=recipe.version===2;
 P.useEffect(()=>Vt.subscribe(()=>refresh()),[]);
 P.useEffect(()=>__Fractalia.subscribe(()=>{setRecipe(__Fractalia.snapshot());refresh()}),[]);
 P.useEffect(()=>{setName(recipe.name)},[recipe.name]);
 P.useEffect(()=>{let active=true;const controller=new AbortController();setPreparing(true);setAtlas(null);__Fractalia.atlasFor({grid,durationSec:duration,instrument:recipe,signal:controller.signal,priority:0,check:()=>{if(!active)throw new DOMException('Cancelled','AbortError')}}).then(a=>{if(active){setAtlas(a);setPreparing(false)}}).catch(e=>{if(active){setPreparing(false);if(e.name!=='AbortError'&&recipe.material)setError(e.message)}});return()=>{active=false;controller.abort()}},[grid,version,duration,recipe]);
 const run=async (/** @type {() => any} */ fn)=>{setError('');setStatus('');setBusy(true);try{await fn()}catch(e){setError(e.name==='QuotaExceededError'?'Browser storage is full. Export the instrument to a file.':e.name==='AbortError'?'Cancelled: the drawing or instrument changed.':e.message)}finally{setBusy(false)}};
 const materialMode=/** @type {number} */ (recipe.donor?.revision)>=2;
 const edit=(/** @type {string} */ key,/** @type {any} */ value)=>run(async()=>__Fractalia.set({...recipe,params:{...recipe.params,[key]:value}})),modified=session.modified||name!==recipe.name;
 const button={type:'button',className:'rounded border border-teal-800 bg-teal-950/40 px-2 py-2 text-[11px] text-teal-100 disabled:opacity-40'};
 return h('section',{'data-fractalia-lab':'f3','data-fractalia-engine':recipe.version,style:{padding:'8px 0',color:'#d1fae5',minWidth:0}},
  h('strong',null,'FRACTALIA · Compare & Cache F4.3.3'),h('p',{style:{fontSize:11,lineHeight:1.5,color:'#a7b8b3',margin:'6px 0'}},'Capture a drawing as sound colour. Load that instrument to play any melody drawing.'),
  h('div',{'data-fractalia-material-mode':recipe.material?'instrument':'drawing',style:{border:'1px solid #285a51',padding:8,borderRadius:5,fontSize:11,background:recipe.material?'#13312d':'#101f24'}},
   h('strong',null,recipe.material?'Instrument geometry: '+recipe.name:'Instrument geometry: Follow current drawing'),recipe.material?.rows===256&&h('span',{style:{marginLeft:6,color:'#99f6e4'}},'· Fine capture'),
   h('div',{'data-fractalia-save-state':session.saved?modified?'modified':'saved':recipe.material?'unsaved':'drawing',style:{color:'#a7b8b3',marginTop:3}},recipe.material?(session.saved?(modified?'Unsaved instrument changes':'Saved instrument'):'Captured / imported · not yet saved')+(legacy?' · Legacy F2 sound':recipe.version===4?' · Relational F4':' · Spectral F3'):'Draw → capture → replace the melody → play'),
   h('div',{style:{marginTop:6}},h(FractaliaMaterialImage,{material:recipe.material||atlas?.material})),
   h('div',{style:{fontSize:10,color:'#a7b8b3',marginTop:4}},recipe.material?'Stored instrument drawing · Carrier: current main drawing / composition':'Instrument follows current drawing · Carrier: same current drawing')),
  h('div',{style:{display:'flex',flexWrap:'wrap',gap:10,alignItems:'center',marginTop:8}},
   h('label',{style:{fontSize:11}},'Reading ',h('select',{'aria-label':'Fractalia reading',disabled:busy||legacy,value:recipe.version,onChange:e=>run(async()=>{await __Fractalia.changeReading(+e.target.value);setStatus('New interpretation active. Save Active Instrument keeps a separate copy.')}),className:'rounded border border-teal-800 bg-neutral-900 p-1'},...[[4,'Relational F4'],[3,'Spectral F3'],...legacy?[[2,'Legacy F2']]:[]].map(([id,label])=>h('option',{key:id,value:id},label)))),
   h('label',{style:{fontSize:11}},'Body ',h('select',{'aria-label':'Fractalia Body',disabled:busy,value:recipe.params.body,onChange:e=>edit('body',e.target.value),className:'rounded border border-teal-800 bg-neutral-900 p-1'},...['prism','reed','hollow'].map(v=>h('option',{key:v,value:v},v[0].toUpperCase()+v.slice(1))))),
   !materialMode&&h('label',{style:{fontSize:11}},'Depth ',h('select',{'aria-label':'Fractalia Depth',disabled:busy,value:recipe.params.depth,onChange:e=>edit('depth',+e.target.value),className:'rounded border border-teal-800 bg-neutral-900 p-1'},...[0,1,2,3,4].map(v=>h('option',{key:v,value:v},v)))),
   ...(materialMode?[['motion','Motion',1]]:[['fold','Fold',1.5],['brightness','Brightness',1],['motion','Motion',1],...legacy?[]:[['geometry','Drawn Spacing',1]]]).map((/** @type {any} */ [key,label,max])=>h('label',{key,title:key==='geometry'?'Blend harmonic alignment with the template’s geometric partial spacing':undefined,style:{fontSize:11,display:'flex',gap:5,alignItems:'center'}},label,h('input',{type:'range','aria-label':'Fractalia '+label,min:0,max,step:.05,value:recipe.params[key],onChange:e=>edit(key,+e.target.value),style:{width:85}}),recipe.params[key].toFixed(2)))),
  recipe.version===4&&h('div',{'data-fractalia-donor':true,style:{padding:8,marginTop:8,border:'1px solid #285a51',borderRadius:5,fontSize:11,minHeight:140,overflowWrap:'anywhere'}},
   h('label',null,'Sound source ',h('select',{'aria-label':'Fractalia sound source',style:{maxWidth:'100%',display:'block',minWidth:0},value:!recipe.donor?'internal':materialMode?'material':'donor',disabled:busy,onChange:e=>run(()=>__Fractalia.bindDonor(e.target.value!=='internal',e.target.value==='donor'?'material-flow':'material-relations')),className:'rounded border border-teal-800 bg-neutral-900 p-1'},h('option',{value:'internal'},'Fractalia synthesis'),h('option',{value:'material'},'Current cached donor · Material Relations'),h('option',{value:'donor'},'Current cached donor · Motion 2 pilot'))),
   h('p',{'data-fractalia-source-state':true},recipe.donor?(fractaliaDonorSnapshot().ready?'Current cached donor: '+fractaliaDonorSnapshot().name:'Current cached donor: not prepared'):'Audio source: Fractalia synthesis'),
   recipe.donor&&h('div',null,h('p',null,materialMode?'Material Relations · source-only · mono. Uses the prepared PCM and region mask. Other Donor presets are independent.':'Motion 2 pilot · fixed reading; other Donor presets are independent · mono.'),
    h('label',null,'Ecology ',h('input',{'aria-label':'Fractalia donor ecology',type:'range',min:0,max:1,step:.05,value:recipe.donor.amount,onChange:e=>run(()=>__Fractalia.set({...recipe,donor:{...recipe.donor,amount:+e.target.value}}))}),recipe.donor.amount.toFixed(2))),
   materialMode&&/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor).revision===2&&h('button',{...button,disabled:busy,onClick:()=>run(async()=>{await __Fractalia.bindDonor(true);setStatus('New recombination interpretation active. Save Active Instrument keeps a separate copy.')})},'Enable new recombination'),
   materialMode&&h('div',{'data-fractalia-material-controls':true},
    ...[['warp','Elastic spacing'],['exchange','Family distribution']].map((/** @type {any} 'warp' or 'exchange' */ [key,label])=>h('label',{key,style:{display:'block',marginTop:6}},label,h('input',{'aria-label':'Fractalia '+label,type:'range',min:0,max:1,step:.05,value:/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor)[key],onChange:e=>run(()=>__Fractalia.set({...recipe,donor:{...recipe.donor,[key]:+e.target.value}}))}),/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor)[key].toFixed(2))),
    /** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor).revision>=3&&h('div',null,
     h('label',{style:{display:'block',marginTop:6}},'Recombination ',h('input',{'aria-label':'Fractalia Recombination',type:'range',min:0,max:1,step:.05,value:/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor).recombine,onChange:e=>run(()=>__Fractalia.set({...recipe,donor:{...recipe.donor,recombine:+e.target.value}}))}),/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor).recombine.toFixed(2)),
     h('label',null,'Structure levels ',h('select',{'aria-label':'Fractalia structure levels',value:/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor).layers,onChange:e=>run(()=>__Fractalia.set({...recipe,donor:{...recipe.donor,layers:+e.target.value}}))},h('option',{value:1},'One · family'),h('option',{value:2},'Two · family + internal')))),
    h('label',null,'Material axis ',h('select',{'aria-label':'Fractalia material axis',style:{maxWidth:'100%',display:'block'},value:/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor).axis,onChange:e=>run(()=>__Fractalia.set({...recipe,donor:{...recipe.donor,axis:e.target.value}}))},...[["energy","Material energy"],["absolute","Absolute Hz · 20–20000"],["relative","Harmonic reference · 6 octaves"]].map(([id,label])=>h('option',{key:id,value:id},label)))),
    h('label',{style:{display:'block',marginTop:6}},'Pitch anchor ',h('select',{'aria-label':'Fractalia pitch anchor',style:{maxWidth:'100%',display:'block'},value:/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor).pitchReference,onChange:e=>run(()=>__Fractalia.set({...recipe,donor:{...recipe.donor,pitchReference:e.target.value}}))},h('option',{value:'measured'},'Lowest strong donor peak'),h('option',{value:'neutral'},'Raw donor reference · 220 Hz'))),
    h('label',{style:{display:'block',marginTop:6}},'Evolution seconds ',h('input',{'aria-label':'Fractalia evolution seconds',type:'number',min:.2,max:60,step:.2,value:/** @type {import('../ts/forge/synthLabs').FractaliaDonorLink} */ (recipe.donor).evolutionSec,onChange:e=>run(()=>__Fractalia.set({...recipe,donor:{...recipe.donor,evolutionSec:+e.target.value}})),style:{width:65}})),
    h('p',{'data-fractalia-material-report':true},__FractaliaMaterialRuntime.getReport()?(__FractaliaMaterialRuntime.getReport().richness===0?'Sparse donor: no structural deformation is inferred.':'Measured donor material drives spacing and distribution.'):'Play to analyze this donor. Ecology 0 uses the same phase transport as the deformed sound.'),
    h('p',{'data-fractalia-live-audio':true,style:{color:'#a7b8b3'}},'Live transfer: prepared audio. Root Follow and Melodic Loop receive the rendered sound; keep the experiment to edit and render again.'),
    h('div',{style:{display:'flex',gap:6,flexWrap:'wrap'}},h('button',{...button,disabled:busy,onClick:()=>run(async()=>{const json=await __FractaliaExperiments.exported();rP(new Blob([json],{type:'application/json'}),'Fractalia_Material_Experiment.json');setStatus('Frozen donor, instrument, Carrier and timing exported.')})},'Export Frozen Experiment'),
     h('button',{...button,disabled:busy,onClick:()=>run(async()=>{await __FractaliaExperiments.restoreLast();setStatus('Frozen experiment restored.')})},'Restore Last Experiment'),
     h('label',{...button},'Import Experiment',h('input',{type:'file',accept:'.json',style:{display:'none'},'aria-label':'Import Fractalia experiment',onChange:e=>{const f=e.target.files?.[0];e.target.value='';if(f)void run(async()=>{if(f.size>128*1024*1024)throw Error('Experiment exceeds 128 MiB');await __FractaliaExperiments.restore(__FractaliaExperiments.parse(await f.text()));setStatus('Complete material experiment restored.')})}})))),
   materialMode&&__FractaliaExperiments.warning()&&h('p',{style:{color:'#fdba74'}},__FractaliaExperiments.warning())),
  legacy&&h('p',{style:{fontSize:10,color:'#fdba74',margin:'6px 0'}},'F2 material keeps its original sound. Capture the original drawing again to create a Spectral F3 instrument.'),
  h('label',{style:{display:'flex',flexWrap:'wrap',gap:6,alignItems:'center',fontSize:11,marginTop:8}},'Capture detail',h('select',{'aria-label':'Fractalia capture detail',value:captureDetail,disabled:busy,onChange:e=>setCaptureDetail(e.target.value),className:'rounded border border-teal-800 bg-neutral-900 p-1'},h('option',{value:'standard'},'Standard · 24 × 128'),h('option',{value:'fine'},'Fine · more drawing detail')),h('span',{style:{color:'#a7b8b3',fontSize:10}},'Applies to the next Capture / New Instrument.')),
  h('label',{style:{display:'block',fontSize:11,marginTop:8}},'Instrument name',h('input',{'aria-label':'Fractalia instrument name',value:name,onChange:e=>setName(e.target.value),maxLength:120,className:'mt-1 w-full rounded border border-teal-800 bg-neutral-900 px-2 py-1'})),
  h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:6}},
   h('button',{...button,disabled:busy,'data-fractalia-new':true,onClick:()=>run(async()=>{await __Fractalia.saveInstrument({grid,durationSec:duration,name,resolution:captureDetail});setStatus('New instrument saved from this drawing. Replace the melody or load another instrument to compare.')})},'Save Drawing as New Instrument'),
   h('button',{...button,disabled:busy||!recipe.material||session.saved&&!modified,'data-fractalia-save-active':true,onClick:()=>run(async()=>{await __Fractalia.saveActiveInstrument({name});setStatus('Active instrument saved. Its sound-colour template is retained.')})},session.saved?'Save Instrument Changes':'Save Active Instrument')),
  h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:6}},
   h('button',{...button,disabled:busy,onClick:()=>run(async()=>{await __Fractalia.pinDrawing({grid,durationSec:duration,name,resolution:captureDetail});setStatus('Drawing captured as an unsaved instrument. Changing the melody retains this sound colour.')})},'Capture Drawing'),
   h('button',{...button,disabled:busy||!recipe.material,onClick:()=>run(async()=>{await __Fractalia.followDrawing();setStatus('Sound colour now follows the current drawing.')})},'Follow Current Drawing')),
  h('label',{style:{display:'flex',gap:6,alignItems:'center',fontSize:11,marginTop:8}},'Examples',h('select',{'aria-label':'Fractalia example instruments',disabled:busy,value:'',onChange:e=>{const kind=e.target.value;if(kind)void run(async()=>{await __Fractalia.compareExample(kind);setStatus('Example source changed; F3/F4 processing and Carrier retained. Press Play.')})},className:'min-w-0 flex-1 rounded border border-teal-800 bg-neutral-900 p-1 text-xs'},h('option',{value:''},'Try an example instrument…'),...[["glass","Glass Branches"],["reed","Reed Weave"],["hollow","Hollow Bloom"]].map(([id,label])=>h('option',{key:id,value:id},label)))),
  h('div',{'data-fractalia-library':true,style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:8}},
   h('select',{'aria-label':'Saved Fractalia instruments',disabled:busy,value:session.activeId,onChange:e=>{if(e.target.value)void run(async()=>{await __Fractalia.compareInstrument(e.target.value);setStatus('Instrument material changed; F3/F4 settings and Carrier retained. Press Play.')})},className:'min-w-0 flex-1 rounded border border-teal-800 bg-neutral-900 p-1 text-xs'},h('option',{value:''},entries.length?'Choose saved instrument…':'No saved instruments yet'),...entries.map(e=>h('option',{key:e.id,value:e.id},e.name+' · F'+e.version))),
   h('button',{...button,disabled:busy||!session.activeId,onClick:()=>run(async()=>{await __Fractalia.loadInstrument(session.activeId);setStatus('Original saved preset loaded, including its own processing. Press Play.')})},'Original preset'),
   h('button',{...button,disabled:busy||!session.activeId,onClick:()=>run(async()=>{await __Fractalia.removeInstrument(session.activeId);setStatus('Library entry removed. The active sound colour is retained until you change it.')})},'Remove')),
  h('div',{'data-fractalia-ab':true,style:{marginTop:7,padding:'6px 8px',border:'1px solid #285a51',borderRadius:5,fontSize:11}},
   h('div',{style:{color:'#a7b8b3',marginBottom:5}},'Compare on the same Carrier · instrument selection keeps F3/F4 controls'),
   h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}},
    ...['A','B'].flatMap(letter=>[
     h('button',{...button,key:letter+'-store',disabled:busy,'data-fractalia-store-slot':letter,onClick:()=>run(async()=>{__Fractalia.storeSlot(letter);setStatus('Variant '+letter+' captured with all current instrument settings.')})},'Remember '+letter),
     h('button',{...button,key:letter+'-recall',disabled:busy||!slots[letter],'data-fractalia-recall-slot':letter,onClick:()=>run(async()=>{await __Fractalia.recallSlot(letter);if(pe.getState().carrierIntegralSelection?.machineId==='fractalia-self-carrier'){await __f333PlayCurrent(pe.getState());setStatus('Playing variant '+letter+' on the current Carrier.')}else setStatus('Variant '+letter+' restored. Select Fractalia and press Play.')})},slots[letter]?'Play '+letter+' · '+slots[letter].name:'Play '+letter+' (empty)')
    ])),
   h('div',{style:{marginTop:4,fontSize:10,color:'#92b6ae'}},'A/B saves the complete working recipe, not the WAV; sound buffers are reused while cached. Different donor PCM needs the corresponding frozen experiment.')),
  h('div',{style:{display:'flex',gap:6,flexWrap:'wrap',marginTop:6}},
   h('button',{...button,disabled:busy||!recipe.material,onClick:()=>run(async()=>{const exported=__Fractalia.preset({...recipe,name});rP(new Blob([JSON.stringify(exported)],{type:'application/json'}),'Fractalia_'+(name.replace(/[^a-z0-9_-]+/gi,'_')||'Instrument')+'.json');setStatus('Complete instrument exported.')})},'Export Instrument'),
   h('button',{...button,disabled:busy,onClick:()=>file.current?.click()},'Import Instrument'),
   h('input',{ref:file,type:'file',accept:'.json,application/json',style:{display:'none'},'aria-label':'Import Fractalia instrument',onChange:e=>{const f=e.target.files?.[0];e.target.value='';if(f)void run(async()=>{if(f.size>8*1024*1024)throw Error('Instrument file exceeds 8 MiB');await __Fractalia.importInstrument(JSON.parse(await f.text()));setStatus('Instrument imported and active. Save Active Instrument adds it to the library. Current melody retained.')})}})),
  h('p',{role:'status','aria-live':'polite',style:{fontSize:11,lineHeight:1.5,minHeight:34,color:error||__Fractalia.lastError()?'#fca5a5':'#9dcbbf',margin:'8px 0 0'}},error||__Fractalia.lastError()||session.warning||status||(busy||preparing?'Preparing instrument…':atlas?(recipe.material?'Instrument ready. Play the current melody with this sound colour.':'Current drawing supplies sound colour and melody. Capture Drawing fixes the sound colour.'):'Draw or import a sound-colour template.')));
}
/* Small PLAY is the top-of-drawing face of the EXISTING green carrier
   renderer, never the independent raw-material preview. Transport ownership,
   donor/listening-mode resolution, progress and cancel remain in one bridge. */
function __ForgeHeaderPlay(){
 const state=P.useSyncExternalStore(__ForgeTransportAccess.subscribe,__ForgeTransportAccess.snapshot,__ForgeTransportAccess.snapshot);
 const preparing=state.phase==='preparing',playing=state.phase==='playing';
 return u.jsx('button',{type:'button','data-forge-draw-play':true,
  className:'xen-forge-draw-play',disabled:!state.available,'aria-busy':preparing,
  'aria-pressed':playing,
  'aria-label':preparing?'Cancel carrier rendering':playing?'Pause painted carrier':'Play painted carrier in the selected listening mode',
  title:preparing?'Cancel carrier rendering':playing?'Pause painted carrier':'Play painted carrier · active listening mode',
  onClick:()=>void __ForgeTransportAccess.activate(),
  children:u.jsx('span',{className:'xen-forge-draw-play-word',children:'PLAY'})});
}
function __ForgeMiniPlay(){
 const state=P.useSyncExternalStore(__ForgeTransportAccess.subscribe,__ForgeTransportAccess.snapshot,__ForgeTransportAccess.snapshot);
 const loading=state.phase==='preparing',playing=state.phase==='playing';
 const fill=Math.min(99,Math.round(Math.max(0,Number(state.progress)||0)));
 return P.createElement('button',{type:'button','data-forge-synth-snap-play':true,'data-forge-synth-lab-play':true,
  'aria-label':loading?'Cancel figure rendering':playing?'Pause figure preview':'Play current figure','aria-busy':loading,
  title:loading?'Preparing current figure · '+fill+' %':playing?'Pause figure preview':state.ready?'Preview ready · starts immediately':'Preview is not yet audibly ready · Play prepares the selected mode',
  disabled:!state.available,onClick:()=>void __ForgeTransportAccess.activate(),
  className:'relative overflow-hidden inline-flex h-8 min-w-20 items-center justify-center gap-1 rounded border px-2 text-xs font-semibold text-white disabled:opacity-40 '+(loading?'border-neutral-500 bg-neutral-700':playing?'border-red-400 bg-red-600':state.ready?'border-green-400/40 bg-green-600 hover:bg-green-500':'border-neutral-500 bg-neutral-700')},
  loading&&P.createElement('span',{'aria-hidden':true,className:'pointer-events-none absolute inset-x-0 bottom-0 bg-emerald-500/90',style:{height:fill+'%'}}),
  P.createElement('span',{className:'relative z-10'},loading?'■ '+fill+' %':playing?'⏸ Pause':'▶ Play'));
}
function __PureDieterControls(){
 const mode=pe(s=>s.synthMode),mix=pe(s=>s.waveformMix),usesMix=mode!=='ifft';
 return P.createElement('div',{className:'mt-3 space-y-3 text-xs text-neutral-300','data-pure-dieter-controls':true},
  P.createElement('label',{className:'flex items-center gap-2'},'Direct mode',P.createElement('select',{
   'aria-label':'Pure Dieter synthesis',value:mode,onChange:e=>pe.getState().setSynthMode(e.target.value),
   className:'rounded border border-neutral-700 bg-black p-1'},...DGe.map(v=>P.createElement('option',{key:v.id,value:v.id},v.label)))),
  P.createElement('div',{className:'grid grid-cols-2 gap-2',style:{opacity:usesMix?1:.45}},...['sine','sawtooth','square','triangle'].map(k=>P.createElement('label',{
   key:k,className:'flex flex-col gap-1'},k,P.createElement('input',{
    'aria-label':'Pure Dieter '+k,type:'range',min:0,max:1,step:.05,disabled:!usesMix,value:mix[k],
    onChange:e=>pe.getState().setWaveformMix({[k]:+e.target.value})})))),
  P.createElement('p',{className:'text-[10px] text-neutral-400'},
   usesMix?'Waveform mix affects Additive, Granular and Glyph. Changed settings render on Play; exact repeats may use cache.':'IFFT reconstructs the painted spectrum directly; waveform mix does not apply in this mode.'),
  P.createElement('p',{className:'text-[10px] text-neutral-400'},'Stop or a mode change cancels the current render.'));
}
/* One existing field in three locations; display 1/3 without storing a duplicate string. */
/* FMB05: native material bars owners share one keyboard, text and visibly stepped control. */
/**
 * Bars as text: "4" or "1/3". `value` '' = nothing chosen.
 * @param {{ value: number | '', onCommit?: (bars: number) => void, disabled?: boolean, className?: string, style?: Record<string, any> | null, 'aria-label'?: string, max?: number, digitSlots?: boolean }} props
 */
function __XenMaterialBarsInput({value,onCommit,disabled=false,className='',style=/** @type {Record<string, any> | null} */ (null),'aria-label':ariaLabel='Number of Bars',max=__xenMaxPatternBars,digitSlots=false}){
 const h=P.createElement;
 const [draft,setDraft]=P.useState(()=>value===''?'':__xenFormatAudioMaterialBars(value));
 const [invalid,setInvalid]=P.useState(false);
 P.useEffect(()=>{setDraft(value===''?'':__xenFormatAudioMaterialBars(value));setInvalid(false)},[value]);
 const commit=()=>{
  const parsed=__xenParseAudioMaterialBars(draft,max);
  if(parsed.ok){setInvalid(false);setDraft(__xenFormatAudioMaterialBars(parsed.bars));onCommit?.(/** @type {number} */ (parsed.bars))}
  else {setInvalid(true);setDraft(value===''?'':__xenFormatAudioMaterialBars(value))}
 };
 const step=(/** @type {number} */ direction)=>{
  if(disabled)return;
  const parsed=__xenParseAudioMaterialBars(draft,max);
  const next=__xenStepAudioMaterialBars(parsed.ok?parsed.bars:value,direction,max);
  setInvalid(false);setDraft(__xenFormatAudioMaterialBars(next));onCommit?.(next);
 };
 const button=(/** @type {number} */ direction,/** @type {string} */ label,/** @type {string} */ symbol,/** @type {boolean} */ top)=>h('button',{
  type:'button',disabled,'data-xen-bars-step':direction>0?'up':'down',
  'aria-label':label+' '+ariaLabel,
  title:direction>0?'Increase Bars (above 1: +1; below 1: smaller denominator)':'Decrease Bars (below 1: 1/2, 1/3, 1/4 …)',
  onMouseDown:e=>e.preventDefault(),onPointerDown:e=>e.stopPropagation(),onClick:e=>{e.stopPropagation();step(direction)},
  style:{position:'absolute',right:0,top:top?'0':'50%',width:13,height:'50%',padding:0,
   background:'#171923',border:'1px solid #52525b',color:'#d4d4d8',fontSize:9,lineHeight:'9px',
   cursor:disabled?'not-allowed':'pointer',display:'flex',alignItems:'center',justifyContent:'center',zIndex:1}
 },symbol);
 const Digit=digitSlots?globalThis.__XenDigitInput:null;
 const numericVal=value===''?NaN:Number(value);
 const isWholeInt=Number.isFinite(numericVal)&&numericVal>=1&&Math.abs(numericVal-Math.round(numericVal))<1e-9;
 const unitDenom=!isWholeInt&&Number.isFinite(numericVal)&&numericVal>0&&numericVal<1?Math.round(1/numericVal):0;
 const isUnitFraction=unitDenom>=2&&unitDenom<=64&&Math.abs(numericVal-1/unitDenom)<1e-9;
 if(Digit&&(isWholeInt||isUnitFraction)){
  return h('span',{'data-xen-audio-bars-stepper':true,style:{display:'inline-block',position:'relative',
    flex:'0 0 auto',width:62,height:24,verticalAlign:'middle',minWidth:0}},
   isWholeInt
    ? h(Digit,{
        value:Math.round(numericVal),min:1,max,disabled,className,
        style:{...style,width:'100%',height:'100%',maxWidth:'none',minWidth:0,padding:'0 16px 0 4px'},
        'aria-label':ariaLabel,
        title:'Click any digit (or empty left slot) and type 0–9 · ↑/↓ adjust · press / or ▼ below 1 for fractions (1/2, 1/3 …)',
        onChange:(/** @type {number} */ next)=>onCommit?.(next),
        onStepBoundary:(/** @type {number} */ dir)=>{if(dir<0){step(-1);return true}return false},
        onSlashKey:()=>onCommit?.(0.5)
      })
    : h(Digit,{
        value:unitDenom,min:2,max:64,digits:2,prefix:'1/',disabled,className,
        style:{...style,width:'100%',height:'100%',maxWidth:'none',minWidth:0,padding:'0 16px 0 4px'},
        'aria-label':ariaLabel,
        title:'Fractional bar span (1/N) · click denominator digit and type 0–9 · use ▲ to return to whole bars',
        onChange:(/** @type {number} */ nextDenom)=>onCommit?.(1/Math.max(2,Math.min(64,Math.round(nextDenom))))
      }),
   button(1,'Increase','▲',true),button(-1,'Decrease','▼',false));
 }
 return h('span',{'data-xen-audio-bars-stepper':true,style:{display:'inline-block',position:'relative',
   flex:'0 0 auto',width:62,height:24,verticalAlign:'middle',minWidth:0}},
  h('input',{type:'text',inputMode:'decimal',value:draft,disabled,className,style:{...style,
     width:'100%',height:'100%',maxWidth:'none',minWidth:0,boxSizing:'border-box',padding:'0 15px 0 4px'},
   'aria-label':ariaLabel,title:invalid?'Invalid bar span (1/2, 1/3, 1/32, 1/64)':'Bars: type 1/3 or use ▲▼',
   'aria-invalid':invalid?'true':undefined,
   onChange:e=>{setInvalid(false);setDraft(e.currentTarget.value)},onBlur:commit,
   onKeyDown:e=>{e.stopPropagation();if(e.key==='Enter')e.currentTarget.blur();
    else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();step(e.key==='ArrowUp'?1:-1)}},
   onKeyUp:e=>e.stopPropagation()}),
  button(1,'Increase','▲',true),button(-1,'Decrease','▼',false));
}
globalThis.__XenMaterialBarsInput=__XenMaterialBarsInput;
/**
 * The three numbers of a recording that the player types most.
 * @param {{ meta: Xen.MaterialExport, onPatch: (patch: Partial<Xen.MaterialExport>) => void, disabled?: boolean }} props
 */
function __ForgeMaterialQuickFields({meta,onPatch,disabled=false}){
 const h=P.createElement,cls='xen-forge-quick-input rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100';
 const field=(/** @type {string} */ label,input)=>h('label',{className:'xen-forge-quick-field',key:label},
   h('span',{className:'xen-forge-quick-caption',title:label},label),input);
 return h('div',{'data-forge-inline-metadata':true,className:'xen-forge-inline-metadata'},
   field('Number of Bars',h(__XenMaterialBarsInput,{value:meta.bars,disabled,onCommit:bars=>onPatch({bars}),className:cls,'aria-label':'Number of Bars'})),
   /* Existing canonical guideSegments drives both Spectral Forge guide lines and the
      audio-import Taktometer; it is independent of the number of bars and of beatsPerBar. */
   field('Counts per Bar',h('input',{type:'number',min:1,max:16,step:1,value:meta.guideSegments,'aria-label':'Counts per Bar',
     title:'Variable musical cell size (counts per bar) · independent of bar count and tempo',
     disabled:disabled,onChange:event=>{if(disabled)return;onPatch({guideSegments:Math.max(1,Math.min(16,Math.round(Number(event.currentTarget.value)||1)))});},className:cls})),
   field('Frequency Anchor (Hz)',h('input',{type:'number',min:1,max:24000,step:'any',
     value:__forgeMaterialRootHz(meta.rootHz)??'',placeholder:'Auto','aria-label':'Material Frequency Anchor (Hz)',
     disabled:disabled,onChange:event=>{if(disabled)return;const value=event.currentTarget.value;onPatch({rootHz:value===''?null:__forgeMaterialRootHz(Number(value))})},className:cls})));
}
/** @param {{ meta: Xen.MaterialExport, onPatch: (patch: Partial<Xen.MaterialExport>) => void, selection: import('../ts/forge/materialIntake').IntakeSelection | null | undefined }} props */
function __ForgeMaterialMetadata({meta,onPatch,selection}){
 const h=P.createElement,duration=/** @type {number} */ (selection?.fineLoopRange?.durationSec);
 const label=(/** @type {string} */ text,/** @type {any} */ control)=>h('label',{className:'space-y-1 text-[11px] text-neutral-400'},h('span',{className:'block uppercase tracking-[0.18em] text-neutral-500'},text),control);
 const input='w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100';
 const count=(/** @type {string} */ key,/** @type {number} */ value)=>h('input',{type:'number',min:1,max:16,value, 'aria-label':key==='bars'?'Number of Bars':'Melodic Loop Counts per Bar',onChange:event=>onPatch({[key]:Math.max(1,Math.min(key==='bars'?__xenMaxPatternBars:16,Math.round(Number(event.currentTarget.value)||1)))}),className:input});
 return h('section',{'data-forge-material-metadata':true,className:'rounded border border-neutral-800 bg-neutral-900/40 px-3 py-2 text-[11px] text-neutral-300'},
  h('div',{className:'mb-2 uppercase tracking-[0.22em] text-neutral-500'},'Raw Audio · Metadata'),
  h('p',{className:'mb-2 text-neutral-400'},'Sample / Loop · usable in Particles, Wave Starter, Melodic Loop and Drums. The destination does not change the source.'),
  h('div',null,h('span',{className:'block uppercase text-neutral-500'},'Original Tempo'),h('span',null,meta.bars>0&&duration>0?`${(meta.bars*(meta.beatsPerBar||4)*60/duration).toFixed(1)} BPM · calculated from bars / selection`:'Not calculated yet')),
  h('p',{className:'mt-2 text-neutral-500'},'Bars describe loop length. The frequency anchor is used for pitch following; empty keeps the existing automatic/default behavior.'),
  h('details',{className:'mt-2'},h('summary',{className:'cursor-pointer text-neutral-400'},'Melodic Loop · visual guides'),label('Counts per Bar (Guide Markers)',count('guideSegments',meta.guideSegments)),h('p',{className:'mt-1 text-neutral-500'},'Visual editing guides; no additional Root Follow subdivision.')));
}
function __emiliaGestureMoved(/** @type {import('../ts/forge/synthLabs').FieldPlace} */ a,/** @type {import('../ts/forge/synthLabs').FieldPlace} */ b){return Math.hypot(b.x-a.x,b.y-a.y)>.006;}
/**
 * The couplings during a drag, computed quickly; the real ones come from the compiler.
 * @param {Xen.NodalInstrument} model
 * @returns {import('../ts/forge/synthLabs').CouplingGraph}
 */
function __emiliaVisualGraph(model){
 const nodes=model.nodes.filter(n=>!n.muted),degree=Array(nodes.length).fill(0),/** @type {{ a: number, b: number, weight: number }[]} */ edges=[];
 const blocked=new Set((model.blockedEdges||[]).map(pair=>pair.slice().sort().join('\0')));
 for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
  const a=nodes[i],b=nodes[j];if(blocked.has([a.id,b.id].sort().join('\0')))continue;
  const span=a.radius+b.radius;
  const overlap=span>0?Math.max(0,Math.min(1,1-Math.hypot(a.x-b.x,a.y-b.y)/span)):0;
  const w=overlap*overlap*(3-2*overlap)*Math.sqrt(a.strength*b.strength);
  if(w>0){edges.push({a:i,b:j,weight:w});degree[i]+=w;degree[j]+=w;}
 }
 for(const edge of edges)edge.weight/=Math.max(1,degree[edge.a],degree[edge.b]);
 return {nodes,edges};
}
function EmiliaForgeLab(){
  const h=P.createElement,[recipe,setRecipe]=P.useState(()=>/** @type {import('../ts/forge/synthLabs').EmiliaInstrument} */ (__Emilia.snapshot()));
  const [focus,setFocus]=P.useState(()=>/** @type {string} */ (__Emilia.snapshot().model.nodes[0].id));
  const [preview,setPreview]=P.useState(/** @type {import('../ts/forge/synthLabs').EmiliaPreviewState} */ ('off')),[error,setError]=P.useState(''),[revision,setRevision]=P.useState(0);
  const [dragPose,setDragPose]=P.useState(/** @type {import('../ts/forge/synthLabs').EmiliaDragPose | null} */ (null));
  const animationFrame=P.useRef(/** @type {number | null} */ (null)),rippleOverlay=P.useRef(/** @type {HTMLDivElement | null} */ (null)),rippleTimers=P.useRef(/** @type {Set<ReturnType<typeof setTimeout>>} */ (new Set()));
  const rippleFrames=P.useRef(/** @type {Set<number>} */ (new Set())),pendingRelease=P.useRef(/** @type {import('../ts/forge/synthLabs').PendingRipple[]} */ ([]));
  const area=P.useRef(/** @type {SVGSVGElement | null} */ (null)),drag=P.useRef(/** @type {import('../ts/forge/synthLabs').EmiliaNodeDrag | null} */ (null)),history=P.useRef(/** @type {import('../ts/forge/synthLabs').EmiliaInstrument[]} */ ([])),future=P.useRef(/** @type {import('../ts/forge/synthLabs').EmiliaInstrument[]} */ ([])),alive=P.useRef(false);
  P.useEffect(()=>{alive.current=true;const unsub=__Emilia.subscribe(()=>setRecipe(__Emilia.snapshot()));return()=>{
    alive.current=false;unsub();__Emilia.stopPreview();
    if(animationFrame.current!==null)cancelAnimationFrame(animationFrame.current);
    for(const id of rippleFrames.current)cancelAnimationFrame(id);rippleFrames.current.clear();
    for(const timer of rippleTimers.current)clearTimeout(timer);rippleTimers.current.clear();
    pendingRelease.current=[];
    rippleOverlay.current?.replaceChildren();
  }},[]);
  const instrument=recipe.model,selected=instrument.nodes.find(n=>n.id===focus)||instrument.nodes[0];
  const graph=P.useMemo(()=>__XenNodalModel.compile(instrument),[instrument]);
  const dragging=!!dragPose&&__emiliaGestureMoved(dragPose.from,dragPose.to);
  const liveInstrument=P.useMemo(()=>dragging?{...instrument,nodes:instrument.nodes.map(n=>n.id===dragPose.id?{...n,...dragPose.to}:n)}:instrument,[instrument,dragPose,dragging]);
  const liveGraph=P.useMemo(()=>dragging?__emiliaVisualGraph(liveInstrument):graph,[dragging,liveInstrument,graph]);
  const roles=__XenNodalModel.roles,organs=__NodalOrgans;
  function commit(/** @type {import('../ts/forge/synthLabs').EmiliaInstrument} */ next,record=true){try{
    if(__Emilia.semanticKey(next)===__Emilia.semanticKey(__Emilia.snapshot()))return;
    if(record){history.current=[...history.current.slice(-31),__Emilia.snapshot()];future.current=[];}
    __Emilia.set(next);setRecipe(__Emilia.snapshot());setError('');setRevision(v=>v+1);
  }catch(err){setError(err.message)}}
  const edit=(/** @type {string} */ id,/** @type {Partial<Xen.NodalNode>} */ patch)=>commit(__Emilia.editNode(recipe,id,patch));
  // Inert HTML layer: no setState, React reconciliation or SVG radius animation on any wave.
  // Transform/opacity on a normal HTML element can be promoted to a compositor layer.
  function ring(/** @type {number} */ x,/** @type {number} */ y){
    const host=rippleOverlay.current;if(!host||!alive.current)return;
    while(host.childElementCount>=6)/** @type {Element} */ (host.firstElementChild).remove();
    const wave=document.createElement('span');wave.className='emilia-b-ripple-wave';
    wave.setAttribute('data-emilia-ripple','true');
    wave.style.left=(Math.max(0,Math.min(1,x))*100)+'%';
    wave.style.top=(Math.max(0,Math.min(1,y))*100)+'%';
    host.appendChild(wave);
    const timer=setTimeout(()=>{rippleTimers.current.delete(timer);wave.remove()},1450);
    rippleTimers.current.add(timer);
    wave.addEventListener('animationend',()=>{clearTimeout(timer);rippleTimers.current.delete(timer);wave.remove()},{once:true});
  }
  function afterTwoFrames(/** @type {() => void} */ fn){
    const one=requestAnimationFrame(()=>{rippleFrames.current.delete(one);
      const two=requestAnimationFrame(()=>{rippleFrames.current.delete(two);if(alive.current)fn()});
      rippleFrames.current.add(two);
    });rippleFrames.current.add(one);
  }
  function completeReleaseWave(/** @type {import('../ts/forge/synthLabs').PendingRipple} */ task){
    if(!pendingRelease.current.includes(task))return;
    pendingRelease.current=pendingRelease.current.filter(item=>item!==task);
    if(task.timer){clearTimeout(task.timer);rippleTimers.current.delete(task.timer)}
    // Wait for React's commit and the first post-audio paints before creating motion.
    afterTwoFrames(()=>ring(task.x,task.y));
  }
  function afterAudioRelease(/** @type {number} */ x,/** @type {number} */ y){
    // refreshPreview() calls its onState('playing') only once PCM synthesis/copy
    // has completed. Fallback is only for a failed/stalled render.
    const /** @type {import('../ts/forge/synthLabs').PendingRipple} */ task={x,y,timer:null};pendingRelease.current.push(task);
    const timer=setTimeout(()=>{rippleTimers.current.delete(timer);completeReleaseWave(task)},2800);
    task.timer=timer;rippleTimers.current.add(timer);
  }
  function notifyPreviewSettled(/** @type {import('../ts/forge/synthLabs').EmiliaPreviewState} */ state){
    if(state==='playing'||state==='error'||state==='off'){
      for(const task of [...pendingRelease.current])completeReleaseWave(task);
    }
  }
  function begin(/** @type {Xen.PointerInput} */ e,/** @type {Xen.NodalNode} */ node){if(e.button!==0)return;e.preventDefault();
    const r=area.current?.getBoundingClientRect();if(!r?.width)return;
    const /** @type {HTMLElement} */ el=e.currentTarget;el.setPointerCapture(e.pointerId);
    drag.current={id:node.id,from:recipe,origin:{x:node.x,y:node.y},rect:r,clientX:e.clientX,clientY:e.clientY,element:el,pointer:e.pointerId,next:{x:node.x,y:node.y}};
    setDragPose({id:node.id,from:{x:node.x,y:node.y},to:{x:node.x,y:node.y}});
    setFocus(node.id);ring(node.x,node.y);
  }
  function move(/** @type {Xen.PointerInput} */ e){const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
    const x=Math.min(.965,Math.max(.035,d.origin.x+(e.clientX-d.clientX)/d.rect.width));
    const y=Math.min(.965,Math.max(.035,d.origin.y+(e.clientY-d.clientY)/d.rect.height));
    d.next={x,y};
    if(animationFrame.current!==null)return;
    animationFrame.current=requestAnimationFrame(()=>{animationFrame.current=null;const active=drag.current;if(active&&active.pointer===e.pointerId)setDragPose({id:active.id,from:active.origin,to:active.next})});
  }
  function finish(/** @type {Xen.PointerInput} */ e,cancel=false){const d=drag.current;if(!d||d.pointer!==e.pointerId)return;
    drag.current=null;try{d.element.releasePointerCapture(d.pointer)}catch{}
    if(animationFrame.current!==null){cancelAnimationFrame(animationFrame.current);animationFrame.current=null;}
    setDragPose(null);
    if(cancel)return;
    if(__emiliaGestureMoved(d.origin,d.next)){
      // The recipe commit can synchronously invalidate caches and asynchronously
      // launch expensive PCM synthesis. A release ring during that work froze.
      const waitForPreview=preview==='playing'||preview==='loading';
      if(waitForPreview)afterAudioRelease(d.next.x,d.next.y);
      commit(__Emilia.moveNode(d.from,d.id,d.next.x,d.next.y));
      if(!waitForPreview)afterTwoFrames(()=>ring(d.next.x,d.next.y));
    }
  }
  function add(/** @type {string} */ role){if(instrument.nodes.length>=__Emilia.MAX_NODES||!roles.includes(role))return;
    const next=__Emilia.createNode(recipe,role);
    const item=next.model.nodes.find(n=>!instrument.nodes.some(o=>o.id===n.id));
    commit(next);if(item)setFocus(item.id);
  }
  function remove(/** @type {string} */ id){if(instrument.nodes.length<=1)return;
    const next=__Emilia.removeNode(recipe,id);commit(next);
    if(focus===id)setFocus(next.model.nodes[0].id);
  }
  function undo(){const prev=history.current.pop();if(prev){future.current.push(__Emilia.snapshot());commit(prev,false)}}
  function redo(){const next=future.current.pop();if(next){history.current.push(__Emilia.snapshot());commit(next,false)}}
  async function toggle(){if(preview==='playing'||preview==='loading'){__Emilia.stopPreview();setPreview('off');return;}
    setError('');await __Emilia.startPreview((/** @type {import('../ts/forge/synthLabs').EmiliaPreviewState} */ state,/** @type {any} */ cause)=>{if(!alive.current)return;setPreview(state==='error'?'off':state);notifyPreviewSettled(state);if(cause)setError(cause.message)});
  }
  const atMax=instrument.nodes.length>=__Emilia.MAX_NODES;
  const ch=recipe.character||__Emilia.DEFAULT_CHARACTER||{grit:.78,core:.32,width:.56,tone:0,resonance:0,motion:.16,space:.22};
  const setChar=(/** @type {Partial<import('../ts/forge/synthLabs').EmiliaInstrument['character']>} */ patch)=>commit(__Emilia.setCharacter(recipe,patch));
  const RAW_CHAR={grit:1,core:0,width:0,tone:0,resonance:0,motion:0,space:0};
  const isRaw=Math.abs(ch.grit-1)<.02&&ch.core<.02&&ch.width<.02&&Math.abs(ch.tone)<.02&&ch.motion<.02&&ch.space<.02;
  /** @type {[key: keyof import('../ts/forge/synthLabs').EmiliaInstrument['character'], label: string, min: number, max: number, step: number, format: (value: number) => string][]} */
  const charControls=[
    ['grit','Grit / Fold',0,1.35,.01,v=>Math.round(v*100)+'%'],
    ['core','Core Body',0,1,.01,v=>Math.round(v*100)+'%'],
    ['width','Stereo Width',0,1,.01,v=>Math.round(v*100)+'%'],
    ['tone','Filter Tone',-1,1,.02,v=>Math.abs(v)<.03?'Flat':(v>0?'+'+Math.round(v*100)+'%':Math.round(v*100)+'%')],
    ['motion','Motion',0,1,.01,v=>Math.round(v*100)+'%'],
    ['space','Body Space',0,1,.01,v=>Math.round(v*100)+'%']
  ];
  return h('section',{className:'emilia-b','data-emilia-synth-lab':'true','data-xensonar-emilia-b':'true', 'aria-label':'Emilia constellation timbre'},
    h('header',{className:'emilia-b-heading'},h('div',null,h('strong',null,'EMILIA · Nodal Timbre'),h('small',null,'HX ↔ Emilia · Reciprocal body & stereo sculpt')),
      h('span',null,instrument.nodes.length,' / ',__Emilia.MAX_NODES,' nodes')),
    h('p',{className:'emilia-b-caption'},'Node positions shape HX harmonics, resonance and feedback. Drag to rearrange; release to hear the new constellation.'),
    h('div',{className:'emilia-b-field-frame'},h('svg',{ref:area,viewBox:'0 0 1000 1000',className:'emilia-b-field','data-emilia-nodal-field':'true',role:'group',
        'aria-label':'Nodal constellation field',onPointerMove:move,onPointerUp:finish,onPointerCancel:e=>finish(e,true)},
      h('defs',null,
        h('radialGradient',{id:'emilia-b-shade',cx:'50%',cy:'48%',r:'64%'},h('stop',{offset:0,stopColor:'#194c59'}),h('stop',{offset:'.64',stopColor:'#0f1e37'}),h('stop',{offset:1,stopColor:'#060c1d'})),
        h('radialGradient',{id:'emilia-b-halo'},h('stop',{offset:0,stopColor:'#52ddcc',stopOpacity:.34}),h('stop',{offset:1,stopColor:'#52ddcc',stopOpacity:0})),
        h('radialGradient',{id:'emilia-b-node-shade',cx:'35%',cy:'28%',r:'75%'},h('stop',{offset:0,stopColor:'#265865'}),h('stop',{offset:'.68',stopColor:'#0c2435'}),h('stop',{offset:1,stopColor:'#05121f'})),
        h('filter',{id:'emilia-b-glow',x:'-25%',y:'-25%',width:'150%',height:'150%'},
          h('feGaussianBlur',{stdDeviation:3.5,result:'blur'}),
          h('feMerge',null,h('feMergeNode',{in:'blur'}),h('feMergeNode',{in:'SourceGraphic'})))),
      h('rect',{width:1000,height:1000,rx:22,fill:'url(#emilia-b-shade)'}),
      ...Array.from({length:9},(_,i)=>h('g',{key:'grid-'+i,stroke:'#8adecf',strokeOpacity:i===4?.16:.075},
        h('line',{x1:(i+1)*100,y1:0,x2:(i+1)*100,y2:1000}),h('line',{x1:0,y1:(i+1)*100,x2:1000,y2:(i+1)*100}))),
      h('g',{fill:'none',stroke:'#7cead9',strokeOpacity:.11,pointerEvents:'none'},
        h('circle',{cx:500,cy:500,r:175,strokeDasharray:'5 9'}),
        h('circle',{cx:500,cy:500,r:325,strokeDasharray:'4 10'}),
        h('circle',{cx:500,cy:500,r:455,strokeOpacity:.07})),
      ...graph.edges.map((e,i)=>{const a=/** @type {Xen.NodalNode} */ (instrument.nodes.find(n=>n.id===graph.nodes[e.a].id)),b=/** @type {Xen.NodalNode} */ (instrument.nodes.find(n=>n.id===graph.nodes[e.b].id));return h('line',{key:'link'+i,x1:a.x*1000,y1:a.y*1000,x2:b.x*1000,y2:b.y*1000,
        stroke:'#72f7cf',strokeWidth:2+e.weight*8.5,strokeLinecap:'round',strokeOpacity:(dragging?.12:.22)+e.weight*(dragging?.18:.62),filter:'url(#emilia-b-glow)',pointerEvents:'none'});}),
      ...dragging?liveGraph.edges.map((e,i)=>{const a=/** @type {Xen.NodalNode} */ (liveInstrument.nodes.find(n=>n.id===liveGraph.nodes[e.a].id)),b=/** @type {Xen.NodalNode} */ (liveInstrument.nodes.find(n=>n.id===liveGraph.nodes[e.b].id));return h('line',{key:'live-link'+i,'data-emilia-live-link':'true',x1:a.x*1000,y1:a.y*1000,x2:b.x*1000,y2:b.y*1000,stroke:'#b1ffef',strokeWidth:2+e.weight*8.5,strokeLinecap:'round',strokeOpacity:.32+e.weight*.65,pointerEvents:'none'});}):[],
      ...dragging?[h('g',{key:'origin-'+dragPose.id,className:'emilia-b-ghost',transform:`translate(${dragPose.from.x*1000} ${dragPose.from.y*1000})`,pointerEvents:'none'},h('circle',{r:43,fill:'#163c49',stroke:'#82dace',strokeDasharray:'9 7',strokeWidth:4}),h('circle',{r:9,fill:'#b5fff2'}))]:[],
      ...liveInstrument.nodes.map(node=>{const col=organs[node.role].color,isSel=selected.id===node.id;return h('g',{key:node.id,transform:`translate(${node.x*1000} ${node.y*1000})`,
        className:'emilia-b-node drag-ghost'+(isSel?' is-selected':''),tabIndex:0,role:'button',
        'aria-label':'Move '+organs[node.role].label,onPointerDown:e=>begin(e,node),onFocus:()=>setFocus(node.id),onKeyDown:e=>{
          if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const step=e.shiftKey?.04:.01;edit(node.id,{
            x:Math.min(.965,Math.max(.035,node.x+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0))),
            y:Math.min(.965,Math.max(.035,node.y+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0)))});}}},
        h('circle',{r:isSel?80:72,fill:'url(#emilia-b-halo)',opacity:node.muted?.25:1,pointerEvents:'none'}),
        h('circle',{r:43,fill:'url(#emilia-b-node-shade)',stroke:col,strokeWidth:isSel?5.5:3,opacity:node.muted?.4:1,filter:isSel?'url(#emilia-b-glow)':undefined}),
        h('circle',{r:35,fill:'none',stroke:col,strokeOpacity:node.muted?.16:(isSel?.55:.28),strokeWidth:1.6,pointerEvents:'none'}),
        typeof __xenNodalOrganSigil==='function'
          ?h('g',{transform:'scale(1.28)',opacity:node.muted?.45:1,pointerEvents:'none'},__xenNodalOrganSigil(h,node.role,col))
          :h('text',{textAnchor:'middle',y:11,fill:col,fontSize:36,pointerEvents:'none'},organs[node.role].glyph),
        h('text',{textAnchor:'middle',y:88,fill:isSel?'#f0fffc':'#cfeae6',fontSize:25,fontWeight:isSel?700:500,pointerEvents:'none'},organs[node.role].label));})),
      h('div',{className:'emilia-b-ripple-overlay','data-emilia-ripple-layer':'true',ref:rippleOverlay,'aria-hidden':'true'})),
    h('div',{className:'emilia-b-actions'},
      h('label',null,'Add node',h('select',{'aria-label':'Add Emilia node',value:'',disabled:atMax,
        onChange:e=>{add(e.target.value);e.target.value='';}},
        h('option',{value:''},atMax?'7 / 7 reached':'+ Node'),...roles.map(role=>h('option',{key:role,value:role},organs[role].label)))),
      h('button',{type:'button',disabled:!history.current.length,onClick:undo},'↶ Undo'),
      h('button',{type:'button',disabled:!future.current.length,onClick:redo},'↷ Redo'),
      h('button',{type:'button',className:preview==='playing'?'is-playing':'','aria-pressed':preview==='playing','data-emilia-held-preview':'true','aria-label':preview==='playing'||preview==='loading'?'Stop preview':'Preview',
        onClick:()=>void toggle()},preview==='playing'?'■ Stop preview':preview==='loading'?'Preparing…':'▶ Preview')),
    h('div',{className:'emilia-b-node-list'},...instrument.nodes.map((node,index)=>h('div',{key:node.id,
      className:'emilia-b-list-entry'+(selected.id===node.id?' selected':'')},
      h('button',{type:'button',className:'emilia-b-pick',onClick:()=>setFocus(node.id)},String(index+1).padStart(2,'0')+' · '+organs[node.role].label),
      h('span',null,Number(node.ratio).toFixed(2)+'×'),
      h('button',{type:'button',title:'Remove node','aria-label':'Remove node '+organs[node.role].label,
        disabled:instrument.nodes.length<=1,onClick:()=>remove(node.id)},'×')))),
    h('div',{className:'emilia-b-inspector'},
      h('span',null,'Selected · '+organs[selected.role].label),
      h('label',null,'Role',h('select',{value:selected.role,'aria-label':'Emilia selected organ',onChange:e=>edit(selected.id,{role:/** @type {any} */ (e.target.value)})},...roles.map(role=>h('option',{key:role,value:role},organs[role].label)))),
      h('label',null,'Ratio',h('input',{type:'number',min:.125,max:8,step:.05,value:selected.ratio,'aria-label':'Emilia ratio',onChange:e=>{const v=Number(e.target.value);if(v>=.125&&v<=8)edit(selected.id,{ratio:v})}})),
      h('label',null,'Reach',h('input',{type:'range',min:.05,max:.7,step:.01,value:selected.radius,'aria-label':'Emilia coupling reach',onChange:e=>edit(selected.id,{radius:Number(e.target.value)})})),
      h('label',null,'Strength',h('input',{type:'range',min:0,max:2,step:.05,value:selected.strength,'aria-label':'Emilia influence',onChange:e=>edit(selected.id,{strength:Number(e.target.value)})})),
      h('label',null,'Mute',h('input',{type:'checkbox',checked:selected.muted,onChange:e=>edit(selected.id,{muted:e.target.checked})}))),
    h('div',{className:'emilia-b-character','data-emilia-character':'true'},
      h('div',{className:'emilia-b-char-head'},
        h('span',null,'Character · Stereo & Sculpt'),
        h('div',{className:'emilia-b-char-presets'},
          h('button',{type:'button',className:'emilia-b-char-btn'+(!isRaw?' is-active':''),title:'Balanced stereo & sculpted body',onClick:()=>setChar(__Emilia.DEFAULT_CHARACTER)},'Sculpted'),
          h('button',{type:'button',className:'emilia-b-char-btn'+(isRaw?' is-active':''),title:'Classic raw mono mechanical HX snarl',onClick:()=>setChar(RAW_CHAR)},'Raw Mono'))),
      h('div',{className:'emilia-b-char-grid'},
        ...charControls.map(([key,label,min,max,step,fmt])=>h('label',{key,className:'emilia-b-char-slider',title:'Double-click slider to reset'},
          h('span',{className:'emilia-b-char-meta'},h('span',null,label),h('strong',null,fmt(ch[key]))),
          h('input',{type:'range',min,max,step,value:ch[key],'aria-label':'Emilia '+label,
            onDoubleClick:()=>setChar({[key]:__Emilia.DEFAULT_CHARACTER[key]}),
            onChange:e=>setChar({[key]:Number(e.target.value)})}))))),
    h('p',{className:'emilia-b-status',role:'status'},error||(preview==='playing'?'Preview playing · release drag to hear the changed constellation':
      preview==='loading'?'Calculating timbre…':'Ready · Preview auditions the timbre; Carrier Play uses the drawn figure')));
}
