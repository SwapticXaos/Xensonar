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
  ['implant','Harmonic Tracking',0,1,0.01,pct,'Move from fixed resonances to matching donor and Carrier overtones by harmonic number'],
  ['rhythm','Passage ↔ Carrier',0,1,0.01,pct,'Follow the full passage dynamics or compress them to emphasize the figure’s dynamics'],
  ['transients','Attack Accents',0,1,0.01,pct,'Use sudden changes in the passage to accent the tuned voices'],
  ['formantFollow','Formant Follow',0,1,0.01,pct,'Modulates Carrier harmonics through the passage’s real moving spectral formants'],
  ['bloom','Harmonic Bloom',0,1,0.01,pct,'Opens upper partials of the implanted Carrier skeleton'],
  ['focus','Resonance Focus',0,1,0.01,pct,'Tighter harmonic lock (higher) vs. lush wide spectral grain (lower)'],
  ['harmonics','Harmonics',1,14,1,v=>String(Math.round(v)),'Number of harmonic partials implanted per Carrier voice'],
  ['mix','Dry ↔ Implant Mix',0,1,0.01,pct,'Blends flow-mapped original stereo passage with the implanted Carrier body']
 ];

 const FLOW_OPTS=[
  ['sync','Sync','Fit the full passage to the figure'],
  ['half','Half-Time','Stretch passage movement to half speed'],
  ['reverse','Reverse','Fit the full passage backwards to the figure'],
  ['reply','Reply','Reverse musical phrase order while keeping each attack forward'],
  ['drift','Drift','Gently ebb and sway through the passage']
 ];
 const GRID_OPTS=[['off','Off'],['grid','Live Grid'],['triad','+Triad'],['seventh','+7th']];

 const playing=transport.phase==='playing';
 const rendering=transport.phase==='rendering';

 const selectVal=recipe.passageSource.kind==='library'&&recipe.passageSource.id?('lib:'+recipe.passageSource.id):'active';

 const togglePlay=()=>{
  if(playing||rendering){__ForgeTransportAccess.stop();return;}
  if(typeof __ForgeListeningMode!=='undefined'&&__ForgeListeningMode.value()!=='rich-transfer'){
   __ForgeListeningMode.choose('rich-transfer');
   requestAnimationFrame(()=>__ForgeTransportAccess.activate());
  }else{
   __ForgeTransportAccess.activate();
  }
 };

 const activeFlow=FLOW_OPTS.find(([id])=>id===recipe.params.flow)||FLOW_OPTS[0];
 const activeGrid=GRID_OPTS.find(([id])=>id===recipe.params.gridLock)||GRID_OPTS[0];

 return h('div',{className:'dw-spectral-studio','data-rich-transfer-lab':'true'},
  // Top Studio Bar: Passage Source + Primary Audition Transport
  h('div',{className:'dw-spectral-top'},
   h('div',{className:'dw-spectral-intro'},
    h('div',{className:'dw-spectral-title'},
     h('span',{className:'dw-spectral-glyph','aria-hidden':'true'},'◈'),
     h('h3',null,'Rich Transfer · Spectral Implant'),
     h('span',{className:'dw-meta-sep','aria-hidden':'true'},'·'),
     h('span',{className:'dw-spectral-sub'},'Stereo Passage × Carrier Skeleton')
    ),
    h('p',{className:'dw-spectral-desc'},'Rebuilds each painted voice from the audio passage’s moving stereo harmonics, formants, and attack accents.')
   ),
   h('div',{className:'dw-spectral-actions'},
    h('button',{
     type:'button',
     'data-rich-transfer-play':'true',
     onClick:togglePlay,
     className:'dw-btn-primary'+(playing?' is-playing':'')
    },rendering?'Rendering…':playing?'■ Stop Playback':'▶ Listen to Spectral Implant')
   )
  ),

  // Hero Dual-Layer Visualizer Stage
  h('div',{className:'dw-spectral-stage'},
   h('canvas',{
    ref:canvasRef,width:760,height:108,
    'data-rich-transfer-canvas':'true',
    className:'dw-spectral-canvas'
   }),
   h('div',{className:'dw-spectral-source-row'},
    h('label',{className:'dw-field-inline'},
     h('span',{className:'dw-field-label'},'Audio Passage'),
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
      className:'dw-select'
     },
      h('option',{value:'active'},activePassageInfo?`Active Purple Mask · ${activePassageInfo.label} (${activePassageInfo.durationSec.toFixed(2)}s)`:'Active Purple Mask (load audio in Sound Material)'),
      ...donors.map(d=>h('option',{key:d.id,value:'lib:'+d.id},`Donor Library · ${d.name}`))
     )
    ),
    h('label',{className:'dw-toggle-check'},
     h('input',{
      type:'checkbox',checked:!!recipe.params.tailWrap,
      onChange:e=>commitParam('tailWrap',e.target.checked?1:0)
     }),
     h('span',null,'Seamless Loop')
    )
   )
  ),

  // Curated Sound-Design Presets
  h('div',{className:'dw-card'},
   h('div',{className:'dw-card-head'},
    h('span',{className:'dw-card-kicker'},'Character Presets'),
    h('span',{className:'dw-card-note'},recipe.preset?(__ForgePassageImplant.presets.find(p=>p.id===recipe.preset)?.name||'Custom'):'Custom')
   ),
   h('div',{className:'dw-preset-strip','data-rich-transfer-presets':'true'},
    ...__ForgePassageImplant.presets.map(pr=>{
     const on=recipe.preset===pr.id;
     return h('button',{
      key:pr.id,type:'button','data-rich-transfer-preset':pr.id,'aria-pressed':String(on),
      onClick:()=>__ForgePassageImplant.preset(pr.id),
      className:'dw-seg-btn'+(on?' is-active':'')
     },on?`● ${pr.name}`:pr.name);
    })
   )
  ),

  // Main Sculpting Console: Asymmetric 2-Column Split (Sliders + Motion/Tuning)
  h('div',{className:'dw-spectral-console'},
   // Left: 8 Tactile Sculpting Faders
   h('div',{className:'dw-card'},
    h('div',{className:'dw-card-head'},
     h('span',{className:'dw-card-kicker'},'Harmonic & Dynamic Sculpting'),
     h('span',{className:'dw-card-note'},'Hover any control for acoustic detail')
    ),
    h('div',{className:'dw-fader-grid','data-rich-transfer-sliders':'true'},
     ...SLIDERS.map(([key,label,min,max,step,fmt,hint])=>{
      const val=recipe.params[key];
      return h('label',{key,title:hint,className:'dw-fader'},
       h('div',{className:'dw-fader-head'},
        h('span',{className:'dw-fader-label'},label),
        h('output',{className:'dw-fader-val'},fmt(val))
       ),
       h('input',{
        type:'range',min,max,step,value:val,
        'aria-label':label,
        'data-rich-transfer-param':key,
        onChange:e=>commitParam(key,Number(e.target.value)),
        className:'dw-range'
       })
      );
     })
    )
   ),

   // Right: Flow Direction & Live Room Tuning Lock
   h('div',{className:'dw-spectral-side'},
    h('div',{className:'dw-card'},
     h('div',{className:'dw-card-head'},
      h('span',{className:'dw-card-kicker'},'Passage Flow'),
      h('span',{className:'dw-card-note'},activeFlow[1])
     ),
     h('div',{className:'dw-seg-row',role:'group','aria-label':'Passage Flow'},
      ...FLOW_OPTS.map(([id,lbl,tip])=>{
       const on=recipe.params.flow===id;
       return h('button',{
        key:id,type:'button','data-rich-transfer-flow':id,'aria-pressed':String(on),
        title:tip,
        onClick:()=>commitParam('flow',id),
        className:'dw-seg-btn dw-seg-warm'+(on?' is-active':'')
       },on?`● ${lbl}`:lbl);
      })
     ),
     h('p',{className:'dw-hint'},activeFlow[2])
    ),

    h('div',{className:'dw-card'},
     h('div',{className:'dw-card-head'},
      h('span',{className:'dw-card-kicker'},'Live Grid / Chord Lock'),
      h('span',{className:'dw-card-note'},activeGrid[0]==='off'?'Free microtonal pitch':(liveGrid?liveGrid.tuningLabel:'12-EDO'))
     ),
     h('div',{className:'dw-seg-row',role:'group','aria-label':'Live Grid and Chord'},
      ...GRID_OPTS.map(([id,lbl])=>{
       const on=recipe.params.gridLock===id;
       return h('button',{
        key:id,type:'button','data-rich-transfer-grid':id,'aria-pressed':String(on),
        onClick:()=>commitParam('gridLock',id),
        title:id==='off'?'Keep exact painted microtonal Carrier pitches':`Lock Carrier to Live Room Grid${id==='triad'?' + Triad':id==='seventh'?' + Seventh':''}`+(liveGrid?` (${liveGrid.tuningLabel} · ${liveGrid.modeLabel})`:''),
        className:'dw-seg-btn'+(on?' is-active':'')
       },on?`● ${lbl}`:lbl);
      })
     ),
     h('p',{className:'dw-hint'},
      recipe.params.gridLock!=='off'
       ?(liveGrid?`${liveGrid.tuningLabel} · ${liveGrid.modeLabel} (${liveGrid.allowed.length} steps · ${Math.round(liveGrid.rootHz||220)} Hz)`:'12-EDO reference active (open Live Room to lock to any XenSonar tuning).')
       :'Painted frequencies pass through untouched. Choose Live Grid, +Triad, or +7th to harmonize.'
     )
    )
   )
  ),

  // Error feedback if passage or carrier is missing
  err?h('div',{role:'alert',className:'dw-alert'},err):null
 );
}
