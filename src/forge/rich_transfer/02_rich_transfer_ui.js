/* SpectralForge · Rich Transfer Runtime (Web Worker) + Synth Lab UI
   Fuses a living Audio Passage (Active Purple Mask or Donor Library entry) with the
   SpectralForge Carrier Skeleton, optionally locked/enriched via the Live Room Harmony Grid. */
const __ForgeRichTransferRuntime=(()=>{
 let scriptURL=null,direct=null;

 function script(){
  if(!scriptURL){
   const source=globalThis.createRichTransferDSP.toString()+`\nconst dsp=createRichTransferDSP();\nonmessage=async e=>{try{const r=await dsp.render(e.data,{onProgress:p=>postMessage({progress:p})});postMessage({result:r},[r.left.buffer,r.right.buffer])}catch(err){postMessage({error:String(err&&err.message||err)})}};`;
   scriptURL=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
   globalThis.__XenWorker?.trackUrl?.(scriptURL);
  }
  return scriptURL;
 }
 const local=()=>direct||(direct=globalThis.createRichTransferDSP());

 function run(job,{check=()=>{},onProgress=()=>{},signal=null}={}){
  const abortErr=()=>new DOMException('Rich Transfer render cancelled','AbortError');
  if(signal?.aborted)return Promise.reject(abortErr());
  try{check()}catch(err){return Promise.reject(err)}
  if(typeof Worker==='undefined')return local().render(job,{check,onProgress,cooperative:true});
  return new Promise((resolve,reject)=>{
   let worker=null,timer=null,done=false;
   const onAbort=()=>finish(abortErr());
   const finish=(err,val)=>{
    if(done)return;done=true;
    if(timer!==null){clearInterval(timer);timer=null}
    if(signal&&typeof signal.removeEventListener==='function')signal.removeEventListener('abort',onAbort);
    worker?.terminate();
    err?reject(err):resolve(val);
   };
   try{
    if(signal&&typeof signal.addEventListener==='function'){
     if(signal.aborted){finish(abortErr());return}
     signal.addEventListener('abort',onAbort,{once:true});
    }else{
     timer=setInterval(()=>{try{check()}catch(e){finish(e)}},25);
    }
    worker=new Worker(script());
    worker.onmessage=e=>{
     try{
      if(signal?.aborted)throw abortErr();
      check();
      if(e.data.error)throw Error(e.data.error);
      if(e.data.result)finish(null,e.data.result);
      else onProgress(e.data.progress);
     }catch(err){finish(err)}
    };
    worker.onerror=e=>finish(Error('Rich Transfer worker: '+e.message));
    worker.postMessage(job);
   }catch(err){finish(err)}
  });
 }

 function resampleLinear(src,fromRate,toRate){
  if(!src||!src.length||Math.abs(fromRate-toRate)<1)return src;
  const ratio=fromRate/toRate;
  const outLen=Math.max(16,Math.round(src.length/ratio));
  const out=new Float32Array(outLen);
  for(let i=0;i<outLen;i++){
   const pos=i*ratio;
   const i0=Math.floor(pos);
   const i1=Math.min(src.length-1,i0+1);
   const f=pos-i0;
   out[i]=src[i0]*(1-f)+src[i1]*f;
  }
  return out;
 }

 function sliceAsset(asset,startSec,durationSec,targetSampleRate){
  if(!asset)return null;
  const sr=Number(asset.sampleRate)||44100;
  const baseL=asset.leftSamples&&asset.leftSamples.length?asset.leftSamples:asset.monoSamples;
  if(!baseL||!baseL.length)return null;
  const baseR=asset.rightSamples&&asset.rightSamples.length===baseL.length?asset.rightSamples:baseL;
  const total=baseL.length;
  const s0=Math.max(0,Math.min(total-16,Math.floor(Math.max(0,Number(startSec)||0)*sr)));
  const dur=Number(durationSec)>0?Number(durationSec):(total-s0)/sr;
  // Cap single passage slice to 30 s so Worker memory stays lean and responsive
  const len=Math.max(16,Math.min(total-s0,Math.round(Math.min(30,dur)*sr)));
  let left=baseL.slice(s0,s0+len);
  let right=baseR===baseL?left:baseR.slice(s0,s0+len);
  if(targetSampleRate&&Math.abs(sr-targetSampleRate)>=1){
   left=resampleLinear(left,sr,targetSampleRate);
   right=baseR===baseL?left:resampleLinear(right,sr,targetSampleRate);
  }
  return {left,right,sampleRate:targetSampleRate||sr,durationSec:left.length/(targetSampleRate||sr)};
 }

 async function resolvePassage(recipe,targetSampleRate){
  const srcSpec=recipe?.passageSource||{kind:'active'};
  if(srcSpec.kind==='library'&&srcSpec.id&&typeof __DonorLibraryF36!=='undefined'){
   const item=await __DonorLibraryF36.donorLibrary.load(srcSpec.id);
   const asset=item?.source?.sourceAsset;
   const reg=item?.selection?.fineLoopRange;
   const pcm=sliceAsset(asset,reg?.startSec??0,reg?.durationSec??asset?.originalDuration??10,targetSampleRate);
   if(pcm)return {...pcm,label:item.name||srcSpec.label||'Saved Donor'};
  }
  const active=__ForgePassageImplant.getActivePassage();
  if(active?.sourceAsset){
   const pcm=sliceAsset(active.sourceAsset,active.startSec,active.durationSec,targetSampleRate);
   if(pcm)return {...pcm,label:active.label};
  }
  const vtSnap=typeof Vt!=='undefined'&&Vt.getSnapshot?Vt.getSnapshot():null;
  if(vtSnap?.source){
   const pcm=sliceAsset(vtSnap.source,vtSnap.source.importStartSec??0,vtSnap.source.importDurationSec??vtSnap.source.originalDuration,targetSampleRate);
   if(pcm)return {...pcm,label:vtSnap.source.fileName||'Active Donor'};
  }
  const peSrc=typeof pe!=='undefined'&&pe.getState?pe.getState()?.sourceAsset:null;
  if(peSrc){
   const pcm=sliceAsset(peSrc,peSrc.importStartSec??0,peSrc.importDurationSec??peSrc.originalDuration,targetSampleRate);
   if(pcm)return {...pcm,label:peSrc.fileName||'Source Material'};
  }
  throw new Error('Load an audio file in Sound Material (purple loop mask) or choose a saved Donor for Passage Implant.');
 }

 function gridSnapshotOf(grid){
  const w=grid.width,h=grid.height,len=w*h;
  let data;
  if(grid.data instanceof Float32Array&&grid.data.length>=len){
   data=grid.data.slice(0,len);
  }else{
   data=new Float32Array(len);
   for(let x=0;x<w;x++){
    const col=grid.getColumn(x);
    for(let y=0;y<h;y++){
     const v=col[y];
     if(v>0)data[y*w+x]=v<1?v:1;
    }
   }
  }
  return {width:w,height:h,data};
 }

 function currentPassageMonoPreview(){
  const active=__ForgePassageImplant.getActivePassage();
  if(active?.sourceAsset){
   const pcm=sliceAsset(active.sourceAsset,active.startSec,active.durationSec,active.sourceAsset.sampleRate);
   if(pcm)return {mono:pcm.left,label:active.label,durationSec:pcm.durationSec};
  }
  const vtSnap=typeof Vt!=='undefined'&&Vt.getSnapshot?Vt.getSnapshot():null;
  if(vtSnap?.source){
   const pcm=sliceAsset(vtSnap.source,vtSnap.source.importStartSec??0,vtSnap.source.importDurationSec??vtSnap.source.originalDuration,vtSnap.source.sampleRate);
   if(pcm)return {mono:pcm.left,label:vtSnap.source.fileName||'Active Donor',durationSec:pcm.durationSec};
  }
  const peSrc=typeof pe!=='undefined'&&pe.getState?pe.getState()?.sourceAsset:null;
  if(peSrc){
   const pcm=sliceAsset(peSrc,peSrc.importStartSec??0,peSrc.importDurationSec??peSrc.originalDuration,peSrc.sampleRate);
   if(pcm)return {mono:pcm.left,label:peSrc.fileName||'Source Material',durationSec:pcm.durationSec};
  }
  return null;
 }

 async function renderCarrier({grid,durationSec,previewPitchRatio=1,instrument,onProgress,signal}){
  const recipe=instrument?.schema==='xensonar.forge-rich-transfer'?instrument:__ForgePassageImplant.snapshot();
  const transport=typeof __f333Epoch==='number'?__f333Epoch:0;
  const check=()=>{if(signal?.aborted||transport!==(typeof __f333Epoch==='number'?__f333Epoch:0))throw new DOMException('Rich Transfer render cancelled','AbortError')};
  check();
  const ctx=xt.getContext();
  const passage=await resolvePassage(recipe,ctx.sampleRate);
  check();
  const carrierGrid=gridSnapshotOf(grid);
  const melodicDoc=typeof __f333ReadCarrier==='function'?__f333ReadCarrier(grid):null;
  let melodicColumns=null;
  if(melodicDoc&&typeof __f333CarrierColumn==='function'){
   melodicColumns=new Array(grid.width);
   for(let x=0;x<grid.width;x++){
    melodicColumns[x]=__f333CarrierColumn(melodicDoc,x,grid.width,grid.height).map(pk=>({hz:pk.hz,energy:pk.energy}));
   }
  }
  const gridSpec=recipe.params.gridLock!=='off'?(globalThis.__XenLiveGrid?.snapshot?.()||null):null;
  const job={
   passageLeft:passage.left,
   passageRight:passage.right,
   carrierGrid,
   melodicColumns,
   gridSpec,
   params:recipe.params,
   durationSec,
   sampleRate:ctx.sampleRate,
   pitchRatio:previewPitchRatio
  };
  const ac=typeof AbortController!=='undefined'?new AbortController():null;
  const onExtAbort=()=>ac?.abort();
  const unsubStop=ac&&typeof __f333OnStop==='function'?__f333OnStop(()=>ac.abort()):null;
  if(ac&&signal&&typeof signal.addEventListener==='function'){
   if(signal.aborted)ac.abort();
   else signal.addEventListener('abort',onExtAbort,{once:true});
  }
  let res;
  try{
   res=await run(job,{check,onProgress,signal:ac?ac.signal:signal});
  }finally{
   if(unsubStop)unsubStop();
   if(ac&&signal&&typeof signal.removeEventListener==='function')signal.removeEventListener('abort',onExtAbort);
  }
  check();
  const buffer=ctx.createBuffer(2,res.left.length,res.sampleRate);
  buffer.copyToChannel(res.left,0);
  buffer.copyToChannel(res.right,1);
  return {buffer,report:{...res.report,passageLabel:passage.label}};
 }

 const api=Object.freeze({renderCarrier,dsp:local,gridSnapshotOf,currentPassageMonoPreview});
 if(typeof __ForgePassageImplant!=='undefined')__ForgePassageImplant.register(api);
 return api;
})();

/* Passage Implant Synth Lab Panel (rendered inside ZHe when Passage Implant is active) */
function RichTransferForgeLab(){
 const h=P.createElement;
 const recipe=P.useSyncExternalStore(__ForgePassageImplant.subscribe,__ForgePassageImplant.snapshot,__ForgePassageImplant.snapshot);
 const rev=P.useSyncExternalStore(__ForgePassageImplant.subscribe,__ForgePassageImplant.revision,__ForgePassageImplant.revision);
 const err=P.useSyncExternalStore(__ForgePassageImplant.subscribe,__ForgePassageImplant.lastError,__ForgePassageImplant.lastError);
 const transport=P.useSyncExternalStore(__ForgeTransportAccess.subscribe,__ForgeTransportAccess.snapshot,__ForgeTransportAccess.snapshot);
 const renderVersion=pe(s=>s.renderVersion);
 const [donors,setDonors]=P.useState([]);
 const [liveGrid,setLiveGrid]=P.useState(()=>globalThis.__XenLiveGrid?.snapshot?.()||null);
 const canvasRef=P.useRef(null);

 P.useEffect(()=>{
  let alive=true;
  const loadList=async()=>{
   try{
    const list=await __DonorLibraryF36?.donorLibrary?.list?.();
    if(alive&&Array.isArray(list))setDonors(list);
   }catch{}
  };
  void loadList();
  window.addEventListener('xensonar:donor-library-changed',loadList);
  const unsubGrid=globalThis.__XenLiveGrid?.subscribe?.(()=>setLiveGrid(globalThis.__XenLiveGrid?.snapshot?.()||null));
  return()=>{alive=false;window.removeEventListener('xensonar:donor-library-changed',loadList);unsubGrid?.()};
 },[]);

 const activePassageInfo=P.useMemo(()=>__ForgeRichTransferRuntime.currentPassageMonoPreview(),[rev]);

 // Draw Dual-Layer Passage Structure × Carrier Skeleton Visualizer (only on change, zero timers)
 P.useEffect(()=>{
  const cv=canvasRef.current;if(!cv)return;
  const ctx=cv.getContext('2d');if(!ctx)return;
  const W=cv.width,H=cv.height;
  ctx.clearRect(0,0,W,H);
  // Dark instrument chamber backdrop
  const bg=ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#060d18');bg.addColorStop(1,'#091422');
  ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);

  // Subtle horizontal register gridlines
  ctx.strokeStyle='rgba(148,163,184,0.10)';ctx.lineWidth=1;
  for(let i=1;i<=3;i++){
   const y=Math.round((H*i)/4)+0.5;
   ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();
  }

  const grid=pe.getState().spectralData;
  const snap=__ForgeRichTransferRuntime.gridSnapshotOf(grid);
  const summary=__ForgeRichTransferRuntime.dsp().summarizeForDisplay(activePassageInfo?.mono||null,snap,72);
  const n=summary.passageEnv.length;

  // 1. Living Audio Passage envelope (warm amber translucent silhouette)
  if(activePassageInfo?.mono){
   ctx.beginPath();
   const midY=H*0.64;
   for(let i=0;i<n;i++){
    const x=(i/(n-1))*W;
    const amp=summary.passageEnv[i]*H*0.44*(1-recipe.params.rhythm*0.25);
    const y=midY-amp;
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   }
   for(let i=n-1;i>=0;i--){
    const x=(i/(n-1))*W;
    const amp=summary.passageEnv[i]*H*0.24*(1-recipe.params.rhythm*0.25);
    ctx.lineTo(x,midY+amp);
   }
   ctx.closePath();
   ctx.fillStyle='rgba(245,158,11,0.22)';ctx.fill();
   ctx.strokeStyle='rgba(251,191,36,0.72)';ctx.lineWidth=1.25;
   ctx.beginPath();
   for(let i=0;i<n;i++){
    const x=(i/(n-1))*W;
    const y=midY-summary.passageEnv[i]*H*0.44;
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   }
   ctx.stroke();
  }

  // 2. Implanted Carrier Skeleton contour (electric cyan + harmonic bloom halo)
  const hasCarrier=summary.carrierEnergy.some(v=>v>0.01);
  if(hasCarrier){
   const chordOffsets=recipe.params.gridLock==='triad'?[0,-0.08,-0.14]:recipe.params.gridLock==='seventh'?[0,-0.07,-0.13,-0.19]:[0];
   chordOffsets.forEach((off,idx)=>{
    ctx.beginPath();
    let started=false;
    for(let i=0;i<n;i++){
     const e=summary.carrierEnergy[i];
     if(e<0.02){started=false;continue}
     const x=(i/(n-1))*W;
     const y=Math.max(6,Math.min(H-6,(1-Math.min(0.96,summary.carrierPitch[i]+off* -1))*(H-14)+7));
     if(!started){ctx.moveTo(x,y);started=true}else ctx.lineTo(x,y);
    }
    ctx.strokeStyle=idx===0?`rgba(34,211,238,${0.35+recipe.params.implant*0.65})`:`rgba(192,132,252,${0.25+recipe.params.implant*0.45})`;
    ctx.lineWidth=idx===0?2.1:1.1;
    ctx.stroke();
   });
  }

  // Corner technical readouts
  ctx.font='600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle='rgba(251,191,36,0.88)';
  ctx.fillText(activePassageInfo?`PASSAGE · ${activePassageInfo.durationSec.toFixed(2)}s`:'PASSAGE · NO AUDIO MASK',8,14);
  ctx.fillStyle='rgba(34,211,238,0.92)';
  ctx.textAlign='right';
  ctx.fillText(hasCarrier?`SKELETON · ${recipe.params.harmonics}H · ${recipe.params.gridLock.toUpperCase()}`:'SKELETON · PAINT FIGURE',W-8,14);
  ctx.textAlign='left';
 },[recipe,renderVersion,activePassageInfo,rev]);

 const commitParam=(k,v)=>__ForgePassageImplant.set({params:{[k]:v}});
 const pct=v=>Math.round(v*100)+'%';

 const SLIDERS=[
  ['implant','Skeleton Implant',0,1,0.01,pct,'How deeply the Carrier Skeleton carves & implants itself into the audio passage'],
  ['rhythm','Passage ↔ Carrier',0,1,0.01,pct,'0% keeps the passage’s own groove; 100% gates it by the Carrier phrase'],
  ['transients','Transients & Air',0,1,0.01,pct,'Preserves attacks, percussion, consonants and natural breath from the passage'],
  ['formantFollow','Formant Follow',0,1,0.01,pct,'Modulates Carrier harmonics through the passage’s real moving spectral formants'],
  ['bloom','Harmonic Bloom',0,1,0.01,pct,'Opens upper partials of the implanted Carrier skeleton'],
  ['focus','Resonance Focus',0,1,0.01,pct,'Tighter harmonic lock (higher) vs. lush wide spectral grain (lower)'],
  ['harmonics','Harmonics',1,14,1,v=>String(Math.round(v)),'Number of harmonic partials implanted per Carrier voice'],
  ['mix','Dry ↔ Implant Mix',0,1,0.01,pct,'Blends flow-mapped original stereo passage with the implanted Carrier body']
 ];

 const FLOW_OPTS=[
  ['sync','Sync','Play the stereo passage forward at natural speed'],
  ['half','Half-Time','Stretch passage movement to half speed'],
  ['reverse','Reverse','Reverse the passage continuously'],
  ['reply','Reply','Reverse musical phrase order while keeping each attack forward'],
  ['drift','Drift','Gently ebb and sway through the passage']
 ];
 const GRID_OPTS=[['off','Off'],['grid','Live Grid'],['triad','+Triad'],['seventh','+7th']];

 const playing=transport.phase==='playing';
 const rendering=transport.phase==='rendering';

 const selectVal=recipe.passageSource.kind==='library'&&recipe.passageSource.id?('lib:'+recipe.passageSource.id):'active';

 return h('div',{className:'space-y-2.5 text-xs text-neutral-100','data-rich-transfer-lab':'true'},
  // Header row
  h('div',{className:'flex flex-wrap items-center justify-between gap-2 border-b border-cyan-900/50 pb-2'},
   h('div',{className:'min-w-0'},
    h('div',{className:'flex items-center gap-1.5'},
     h('span',{className:'text-cyan-300 font-bold'},'◈'),
     h('span',{className:'font-semibold tracking-wide text-cyan-100'},'Passage Implant'),
     h('span',{className:'text-[10px] text-neutral-400'},'· Stereo Passage × Carrier Skeleton')
    ),
    h('div',{className:'text-[10px] text-neutral-400 mt-0.5'},'Direct stereo audio-bed implantation — preserves space, groove & transients while carving your Carrier skeleton into the passage.')
   ),
   h('button',{
    type:'button',
    'data-rich-transfer-play':'true',
    onClick:()=>playing?__ForgeTransportAccess.stop():__ForgeTransportAccess.activate(),
    className:'shrink-0 rounded border px-2.5 py-1 text-[11px] font-semibold transition '+(playing?'border-amber-400 bg-amber-950/60 text-amber-100':'border-cyan-500/80 bg-cyan-950/60 text-cyan-100 hover:bg-cyan-900/60')
   },rendering?'Rendering…':playing?'■ Stop':'▶ Play Passage Implant')
  ),

  // Dual-Layer Visualizer Canvas
  h('canvas',{
   ref:canvasRef,width:440,height:74,
   'data-rich-transfer-canvas':'true',
   className:'block w-full h-[74px] rounded border border-cyan-900/50 bg-[#060d18]'
  }),

  // Passage Source Selector
  h('div',{className:'flex flex-wrap items-center gap-2'},
   h('label',{className:'text-[10px] font-semibold uppercase tracking-wider text-amber-200/90 shrink-0'},'Audio Passage'),
   h('select',{
    'aria-label':'Passage Implant Audio Source',
    'data-rich-transfer-passage-select':'true',
    value:selectVal,
    onChange:e=>{
     const v=e.target.value;
     if(v.startsWith('lib:')){
      const id=v.slice(4);
      const found=donors.find(d=>d.id===id);
      __ForgePassageImplant.set({passageSource:{kind:'library',id,label:found?.name||''}});
     }else{
      __ForgePassageImplant.set({passageSource:{kind:'active',id:null,label:''}});
     }
    },
    className:'min-w-0 flex-1 rounded border border-amber-700/50 bg-neutral-950 px-2 py-1 text-[11px] text-amber-100'
   },
    h('option',{value:'active'},activePassageInfo?`Active Purple Mask · ${activePassageInfo.label} (${activePassageInfo.durationSec.toFixed(2)}s)`:'Active Purple Mask (load audio below)'),
    ...donors.map(d=>h('option',{key:d.id,value:'lib:'+d.id},`Donor Library · ${d.name}`))
   )
  ),

  // Presets Row
  h('div',{className:'flex flex-wrap items-center gap-1','data-rich-transfer-presets':'true'},
   ...__ForgePassageImplant.presets.map(pr=>{
    const on=recipe.preset===pr.id;
    return h('button',{
     key:pr.id,type:'button','data-rich-transfer-preset':pr.id,
     onClick:()=>__ForgePassageImplant.preset(pr.id),
     className:'rounded border px-2 py-0.5 text-[10px] font-medium transition '+(on?'border-cyan-400 bg-cyan-900/55 text-cyan-50':'border-neutral-700 bg-neutral-900/70 text-neutral-300 hover:border-cyan-700 hover:text-cyan-100')
    },pr.name);
   })
  ),

  // Sculpting Sliders Grid (2 columns with guaranteed spacing)
  h('div',{
   style:{display:'grid',gridTemplateColumns:'repeat(2, minmax(0, 1fr))',columnGap:'16px',rowGap:'8px'},
   'data-rich-transfer-sliders':'true'
  },
   ...SLIDERS.map(([key,label,min,max,step,fmt,hint])=>{
    const val=recipe.params[key];
    return h('label',{key,title:hint,style:{display:'flex',flexDirection:'column',gap:'3px',minWidth:0}},
     h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'6px',fontSize:'10px'}},
      h('span',{className:'text-neutral-300 truncate'},label),
      h('span',{className:'font-mono tabular-nums text-cyan-200 shrink-0'},fmt(val))
     ),
     h('input',{
      type:'range',min,max,step,value:val,
      'aria-label':label,
      'data-rich-transfer-param':key,
      onChange:e=>commitParam(key,Number(e.target.value)),
      className:'w-full h-1.5 accent-cyan-400 cursor-pointer'
     })
    );
   })
  ),

  // Segmented Mode Controls: Live Room Grid / Chord + Passage Flow + Loop Wrap
  h('div',{className:'flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800/80 pt-2'},
   h('div',{className:'flex items-center gap-1'},
    h('span',{className:'text-[10px] uppercase tracking-wider text-neutral-400 mr-1'},'Grid / Chord'),
    ...GRID_OPTS.map(([id,lbl])=>{
     const on=recipe.params.gridLock===id;
     return h('button',{
      key:id,type:'button','data-rich-transfer-grid':id,'aria-pressed':String(on),
      onClick:()=>commitParam('gridLock',id),
      title:id==='off'?'Keep exact painted microtonal Carrier pitches':`Lock Carrier to Live Room Grid${id==='triad'?' + Triad':id==='seventh'?' + Seventh':''}`+(liveGrid?` (${liveGrid.tuningLabel} · ${liveGrid.modeLabel})`:''),
      className:'rounded border px-1.5 py-0.5 text-[10px] font-medium '+(on?'border-fuchsia-400 bg-fuchsia-950/70 text-fuchsia-100':'border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-500')
     },lbl);
    })
   ),
   h('div',{className:'flex items-center gap-1'},
    h('span',{className:'text-[10px] uppercase tracking-wider text-neutral-400 mr-1'},'Flow'),
    ...FLOW_OPTS.map(([id,lbl,tip])=>{
     const on=recipe.params.flow===id;
     return h('button',{
      key:id,type:'button','data-rich-transfer-flow':id,'aria-pressed':String(on),
      title:tip,
      onClick:()=>commitParam('flow',id),
      className:'rounded border px-1.5 py-0.5 text-[10px] font-medium '+(on?'border-amber-400 bg-amber-950/60 text-amber-100':'border-neutral-700 bg-neutral-900 text-neutral-300 hover:border-neutral-500')
     },lbl);
    })
   ),
   h('label',{className:'inline-flex items-center gap-1 text-[10px] text-neutral-300 cursor-pointer'},
    h('input',{
     type:'checkbox',checked:!!recipe.params.tailWrap,
     onChange:e=>commitParam('tailWrap',e.target.checked?1:0),
     className:'accent-cyan-400'
    }),
    'Seamless Loop'
   )
  ),

  // Live Grid readout when active
  recipe.params.gridLock!=='off'?h('div',{className:'text-[10px] text-fuchsia-200/85'},
   liveGrid
    ?`Live Room Grid active: ${liveGrid.tuningLabel} · ${liveGrid.modeLabel} (${liveGrid.allowed.length} active steps · ${Math.round(liveGrid.rootHz||220)} Hz)`
    :'Using 12-EDO reference (open Live Room to lock to any microtonal XenSonar grid).'
  ):null,

  // Error feedback if passage or carrier is missing
  err?h('div',{role:'alert',className:'rounded border border-amber-700/60 bg-amber-950/40 px-2 py-1 text-[10px] text-amber-200'},err):null
 );
}
