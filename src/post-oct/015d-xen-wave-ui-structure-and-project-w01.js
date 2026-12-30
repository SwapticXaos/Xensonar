// Split from src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js: Structure Transfer studio, Analysis dialog, .xenwave Project I/O, and __XenWaveUIW01 export.
 /* WAVE-STRUCTURE-01/03 · Extract Structure & Cross-Breed (Dedicated Blueprint DNA Slot + Playable Top Ribbon + Live Interactive Map) */
 getActiveStructureBlueprint(){
  const api=root.__XenWaveStructureDSP;
  if(this.structureBlueprint?.frames>0&&this.structureBlueprint.channels?.length){
   if(!this.structureBlueprint.profile&&api?.extractBlueprintProfile){
    this.structureBlueprint.profile=api.extractBlueprintProfile(this.structureBlueprint.channels,this.structureBlueprint.sampleRate||this.doc?.sampleRate||48000,48);
   }
   return this.structureBlueprint;
  }
  if(clipboard?.frames>0&&clipboard.channels?.length){
   if(!clipboard._structureProfile&&api?.extractBlueprintProfile){
    try{Object.defineProperty(clipboard,'_structureProfile',{value:api.extractBlueprintProfile(clipboard.channels,clipboard.sampleRate||this.doc?.sampleRate||48000,48),configurable:true,writable:true})}catch{}
   }
   return {
    channels:clipboard.channels,
    sampleRate:clipboard.sampleRate||this.doc?.sampleRate||48000,
    frames:clipboard.frames,
    source:'clipboard',
    ref:clipboard,
    profile:clipboard._structureProfile||api?.extractBlueprintProfile?.(clipboard.channels,clipboard.sampleRate||this.doc?.sampleRate||48000,48)||null
   };
  }
  return null;
 }
 captureStructureBlueprint(){
  if(!this.doc?.frames)return null;
  const sel=this.range(),sr=this.doc.sampleRate;
  if(sel.end-sel.start<Math.round(0.05*sr)){
   this.setStatus('Select at least 50 ms on the wave before capturing a Blueprint.');
   if(this.structureUI?.info)this.structureUI.info.textContent='Select at least 50 ms on the wave, then click Capture.';
   return null;
  }
  const snap=core().copy(this.doc,sel,this.target());
  const api=root.__XenWaveStructureDSP;
  const profile=api?.extractBlueprintProfile?.(snap.channels,snap.sampleRate||sr,48)||null;
  this.structureBlueprint={
   channels:snap.channels,
   sampleRate:snap.sampleRate||sr,
   frames:snap.frames,
   sourceId:this.doc.id,
   rangeSec:[sel.start/sr,sel.end/sr],
   source:'capture',
   ref:snap,
   profile
  };
  this.stopStructureTransfer();
  this.structureCache=null;
  this.syncStructureClipboard();
  this.syncStructureRibbon(true);
  const sec=snap.frames/(snap.sampleRate||sr);
  const msg=`Blueprint captured (${fmt(sec,2)} s · ${profile?.hits||0} accents). Now drag-select a target passage on the wave.`;
  this.setStatus(msg);
  if(this.structureUI?.info)this.structureUI.info.textContent=msg;
  return this.structureBlueprint;
 }
 importClipboardAsBlueprint(){
  if(!clipboard?.frames||!clipboard.channels?.length){
   this.setStatus('Clipboard is empty — copy a passage (Ctrl+C) or click Capture on a selection.');
   return null;
  }
  const sr=clipboard.sampleRate||this.doc?.sampleRate||48000;
  const api=root.__XenWaveStructureDSP;
  const channels=clipboard.channels.map(ch=>ch.slice());
  this.structureBlueprint={
   channels,
   sampleRate:sr,
   frames:clipboard.frames,
   rangeSec:null,
   source:'clipboard-locked',
   ref:clipboard,
   profile:api?.extractBlueprintProfile?.(channels,sr,48)||null
  };
  this.stopStructureTransfer();
  this.structureCache=null;
  this.syncStructureClipboard();
  this.syncStructureRibbon(true);
  this.setStatus(`Blueprint loaded from clipboard (${fmt(clipboard.frames/sr,2)} s).`);
  return this.structureBlueprint;
 }
 clearStructureBlueprint(){
  this._strPlanSource=null;this.structureBlueprint=null;
  this.stopStructureTransfer();
  this.structureCache=null;
  this.structureLivePlan=null;
  this.syncStructureClipboard();
  this.syncStructureRibbon(true);
 }
 openStructurePanel(){
  if(!this.overlay){this.open();if(!this.overlay)return}
  if(this.paint?.setTool){
   this.paint.setTool('structure');
   this.syncStructureClipboard();
   this.syncStructureRibbon(true);
   this.paint.bar?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
   return;
  }
  const panel=this.structureUI?.panel;
  if(!panel)return;
  panel.open=true;
  this.syncStructureClipboard();
  panel.scrollIntoView?.({block:'nearest',behavior:'smooth'});
  this.structureUI.route?.focus?.({preventScroll:true});
 }
 buildStructureRibbon(){
  const rootEl=$('div',{class:'xwe-paint-structure','data-xwe-structure-group':'true'});
  const topRow=$('div',{class:'xwe-str-row'});

  /* Zone 1: Step 1 · Blueprint DNA Capture + Sparkline Capsule */
  const dnaZone=$('div',{class:'xwe-str-zone xwe-str-dna','data-ready':'false'});
  const capBtn=$('button',{type:'button',class:'xwe-str-capture','data-xwe-str-capture':'true',title:'Step 1: Capture the rhythm, bar slices & harmonic skeleton from the current purple selection into the Blueprint slot (independent of Ctrl+C)'},'1 · Capture');
  capBtn.addEventListener('click',()=>this.captureStructureBlueprint());
  const capsule=$('div',{class:'xwe-str-capsule','data-xwe-str-capsule':'true'});
  const spark=$('canvas',{class:'xwe-str-spark',width:168,height:44,'aria-hidden':'true'});
  const dnaMeta=$('span',{class:'xwe-str-dna-meta','data-xwe-str-dna-meta':'true'},'Select source → Capture');
  capsule.append(spark,dnaMeta);
  const clipBtn=$('button',{type:'button',class:'xwe-str-iconbtn','data-xwe-str-from-clip':'true',hidden:'hidden',title:'Load the current Ctrl+C audio clipboard into the Blueprint slot'},'Clip');
  clipBtn.addEventListener('click',()=>this.importClipboardAsBlueprint());
  const clearBtn=$('button',{type:'button',class:'xwe-str-iconbtn xwe-str-clear','data-xwe-str-clear':'true',hidden:'hidden','aria-label':'Clear captured Blueprint',title:'Clear captured Blueprint slot'},'×');
  clearBtn.addEventListener('click',()=>this.clearStructureBlueprint());
  const swapBtn=$('button',{type:'button',class:'xwe-str-iconbtn','data-xwe-str-swap':'true','aria-pressed':'false',title:'Swap roles A ↔ B: reshape the captured Blueprint using the current selection as structure'},'⇄');
  swapBtn.addEventListener('click',()=>{
   const ui=this.structureUI;if(!ui)return;
   ui.swap.checked=!ui.swap.checked;
   ui.swap.dispatchEvent(new Event('input',{bubbles:true}));
  });
  dnaZone.append(capBtn,capsule,clipBtn,swapBtn,clearBtn);

  const routeSeg=$('div',{class:'xwe-paint-seg xwe-str-seg xwe-str-route-seg',role:'group','aria-label':'Structure path'});
  const routeBtns=[];
  for(const [id,lbl,tip] of [
   ['arrange','Slices','Rearrange native target audio slices directly along the Blueprint bar grid (clean, crisp, zero spectral smearing)'],
   ['hybrid','Hybrid','Arrange native target slices first, then blend spectral morphing per bar (drag bars vertically for depth)'],
   ['spectral','Spectral','Continuous STFT cross-breeding without a bar grid (melody skeleton, formants, psychedelic halo, counterpoint)']
  ]){
   const b=$('button',{type:'button','data-xwe-str-route':id,'aria-pressed':'false',title:tip},lbl);
   b.addEventListener('click',()=>{
    const ui=this.structureUI;if(!ui)return;
    if(original.checked){original.checked=false;updateExpression()}
    if(ui.route.value===id)return;
    ui.route.value=id;
    ui.route.dispatchEvent(new Event('input',{bubbles:true}));
   });
   routeBtns.push(b);routeSeg.append(b);
  }

  /* Row 2 Deck: Slices / Spectral Mode Chips + 3 Context-Aware Macro Sliders */
  const deckRow=$('div',{class:'xwe-str-row xwe-str-deck'});
  const playZone=$('div',{class:'xwe-str-zone xwe-str-play'});

  const patternWrap=$('div',{class:'xwe-str-group','data-xwe-str-group':'pattern'});
  const patternTag=$('span',{class:'xwe-str-tag'},'Arrange');
  const patternSeg=$('div',{class:'xwe-paint-seg xwe-str-seg',role:'group','aria-label':'Arrangement algorithm'});
  const patternBtns=[];
  for(const [id,lbl,tip] of [
   ['groove','Groove','Follow Blueprint timing & accents while keeping target events in chronological order'],
   ['mosaic','Mosaic','Recall matching target motifs whenever the Blueprint repeats a gesture'],
   ['contour','Contour','Trace the Blueprint melodic contour using the target’s own pitched notes'],
   ['fracture','Fracture','Strong Blueprint accents trigger rhythmic rolls and reversed fragments']
  ]){
   const b=$('button',{type:'button','data-xwe-str-pattern':id,'aria-pressed':'false',title:tip},lbl);
   b.addEventListener('click',()=>{
    const ui=this.structureUI;if(!ui)return;
    ui.pattern.value=id;
    ui.pattern.dispatchEvent(new Event('input',{bubbles:true}));
   });
   patternBtns.push(b);patternSeg.append(b);
  }
  const diceBtn=$('button',{type:'button',class:'xwe-str-dice','data-xwe-str-dice':'true',title:'Roll a new deterministic slice variation seed (updates the Structure Map immediately)'},'🎲');
  diceBtn.addEventListener('click',()=>{
   const ui=this.structureUI;if(!ui||ui.seed.disabled)return;
   ui.seed.value=String(Number(ui.seed.value||1)%999999+1);
   ui.seed.dispatchEvent(new Event('input',{bubbles:true}));
  });
  patternSeg.append(diceBtn);
  patternWrap.append(patternTag,patternSeg);

  const deckDiv=$('span',{class:'xwe-str-divider','aria-hidden':'true'});

  const modeWrap=$('div',{class:'xwe-str-group','data-xwe-str-group':'spectral'});
  const modeTag=$('span',{class:'xwe-str-tag'},'Morph');
  const modeSeg=$('div',{class:'xwe-paint-seg xwe-str-seg',role:'group','aria-label':'Spectral transform mode'});
  const modeBtns=[];
  for(const [id,lbl,tip] of [
   ['groove','Groove','Sculpt arranged or raw target bands with Blueprint dynamics'],
   ['skeleton','Skeleton','Pull target partials onto Blueprint melody & chord lines while keeping target timbre'],
   ['cross','Cross','Fuse target tone with Blueprint formants & transient attacks'],
   ['alchemist','Halo','Transmute noise & grit into a tuned xenharmonic shimmer steered by the Blueprint'],
   ['shatter','Shatter','Blueprint hits trigger spectral freeze trails and pitch-stepped echoes'],
   ['mirror','Mirror','Place target into Blueprint negative-space pockets with inverted mirror harmony']
  ]){
   const b=$('button',{type:'button','data-xwe-str-mode':id,'aria-pressed':'false',title:tip},lbl);
   b.addEventListener('click',()=>{
    const ui=this.structureUI;if(!ui)return;
    ui.mode.value=id;
    ui.mode.dispatchEvent(new Event('input',{bubbles:true}));
   });
   modeBtns.push(b);modeSeg.append(b);
  }
  const gridBtn=$('button',{type:'button',class:'xwe-str-iconbtn xwe-str-gridbtn','data-xwe-str-grid':'true','aria-pressed':'false',title:'Lock spectral harmonies & halo to the active Live Room microtonal grid'},'🪜 Grid');
  gridBtn.addEventListener('click',()=>{
   const ui=this.structureUI;if(!ui)return;
   ui.grid.value=ui.grid.value==='live'?'off':'live';
   ui.grid.dispatchEvent(new Event('input',{bubbles:true}));
  });
  modeWrap.append(modeTag,modeSeg,gridBtn);
  playZone.append(patternWrap,deckDiv,modeWrap);

  /* Zone 3: 3 Context-Aware Macro Sliders (always <= 3 visible!) */
  const macroZone=$('div',{class:'xwe-str-zone xwe-str-macros'});
  const makeMacro=(key,label,tip)=>{
   const wrap=$('label',{class:'xwe-str-macro',title:tip,'data-xwe-str-macro':key});
   const lbl=$('span',{class:'xwe-str-macro-lbl'},label);
   const input=$('input',{type:'range',min:0,max:100,value:80,'aria-label':label});
   const val=$('span',{class:'xwe-str-macro-val'},'80%');
   wrap.append(lbl,input,val);
   return {wrap,lbl,input,val};
  };
  const m1=makeMacro('m1','Accents','How strongly Blueprint accents or structure reshape the Target');
  const m2=makeMacro('m2','Depth','Spectral transformation depth or harmony pull');
  const m3=makeMacro('m3','Mix','Dry / Wet crossfade with click-free edges');
  const wireMacro=(macro,getTarget)=>{
   macro.input.addEventListener('input',()=>{
    const t=getTarget();if(!t)return;
    t.value=macro.input.value;
    if(t.nextElementSibling)t.nextElementSibling.textContent=t.value+'%';
    macro.val.textContent=t.value+'%';
    t.dispatchEvent(new Event('input',{bubbles:true}));
   });
  };
  wireMacro(m1,()=>{const ui=this.structureUI;if(!ui)return null;return ui.route.value==='spectral'?ui.sliders.structure:ui.controls.dynamics});
  wireMacro(m2,()=>{const ui=this.structureUI;if(!ui)return null;return ui.route.value==='arrange'?ui.controls.timing:ui.route.value==='hybrid'?ui.controls.depth:ui.sliders.harmony});
  wireMacro(m3,()=>this.structureUI?.sliders?.mix||null);
  macroZone.append(m1.wrap,m2.wrap,m3.wrap);

  /* Zone 4: Transport & Actions + Fine Drawer Toggle (pinned on Row 1 right) */
  const actZone=$('div',{class:'xwe-str-zone xwe-str-actions'});
  const previewBtn=$('button',{type:'button',class:'xwe-str-btn xwe-str-preview','data-xwe-str-preview':'true',title:'Non-destructive audition of the transformed target selection (Apply reuses this render)'},'▶ Preview');
  previewBtn.addEventListener('click',()=>this.runStructureTransfer('play'));
  const beforeBtn=$('button',{type:'button',class:'xwe-str-btn','data-xwe-str-before':'true','aria-pressed':'false',disabled:'',title:'Toggle between untouched original and transformed sound during preview'},'Before');
  beforeBtn.addEventListener('click',()=>{
   const n=this.structureNode;
   if(!n?.compareGrid)return;
   n.compareGrid(!n.originalActive);
   const on=String(!!n.originalActive);
   beforeBtn.setAttribute('aria-pressed',on);
   this.structureUI?.compare?.setAttribute('aria-pressed',on);
  });
  const applyBtn=$('button',{type:'button',class:'xwe-paint-apply xwe-str-apply','data-xwe-str-apply':'true',title:'Commit Extract Structure onto the purple target selection (1 undoable step)'},'Apply');
  applyBtn.addEventListener('click',()=>this.runStructureTransfer('apply'));
  const fineBtn=$('button',{type:'button',class:'xwe-str-btn xwe-str-fine-btn','data-xwe-str-fine-toggle':'true','aria-expanded':'false',title:'Show or hide fine controls (Presets, Bars, Steps/bar, Fit, Halo, Xen-Orbit, Difference, Seed)'},'⋯ Fine');
  actZone.append(previewBtn,beforeBtn,applyBtn,fineBtn);

  topRow.append(dnaZone,routeSeg,actZone);
  deckRow.append(playZone,macroZone);

  /* Row 2: Full-Width Live Interactive Structure Map Stage */
  const stage=$('div',{class:'xwe-str-stage','data-xwe-str-stage':'true'});
  const mapCanvas=$('canvas',{class:'xwe-str-map',width:1040,height:180,role:'img','data-xwe-str-map':'true','aria-label':'Interactive Structure Map. Click any bar header to switch its arrangement mode; in Hybrid mode drag vertically on a bar to scrub spectral depth.'});
  const stageFoot=$('div',{class:'xwe-str-stage-foot'});
  const stageReadout=$('span',{class:'xwe-str-readout','data-xwe-str-readout':'true'},'Step 1: Select a passage and click Capture (or Ctrl+C). Step 2: Select your target passage.');
  const resetBarsBtn=$('button',{type:'button',class:'xwe-str-reset-bars','data-xwe-str-reset-bars':'true',hidden:'hidden',title:'Reset all per-bar mode and spectral depth overrides back to global settings'},'Reset bars');
  resetBarsBtn.addEventListener('click',()=>{
   const ui=this.structureUI;if(!ui)return;
   for(const f of [...ui.overrides,...ui.depths])f.value='';
   ui.overrides[0]?.dispatchEvent(new Event('input',{bubbles:true}));
  });
  stageFoot.append(stageReadout,resetBarsBtn);
  stage.append(mapCanvas,stageFoot);

  /* Interactive pointer handling on the Full-Width Structure Map */
  const MODE_CYCLE=['','groove','mosaic','contour','fracture'];
  const DEPTH_STOPS=[0,10,20,25,30,40,50,60,70,75,80,90,100];
  const snapDepth=pct=>{
   let best=DEPTH_STOPS[0],dist=Infinity;
   for(const v of DEPTH_STOPS){const d=Math.abs(v-pct);if(d<dist){dist=d;best=v}}
   return best;
  };
  let dragBar=-1,hoverInfo=null;
  const hitTestBar=e=>{
   const ui=this.structureUI;if(!ui||ui.route.value==='spectral'||this.structureRibbonUI?.original.checked)return null;
   const rect=mapCanvas.getBoundingClientRect();
   if(!(rect.width>0&&rect.height>0))return null;
   const x=clamp((e.clientX-rect.left)/rect.width,0,0.9999);
   const y=clamp(e.clientY-rect.top,0,rect.height);
   const layout=this.structureLayout(),bars=layout.starts.length;
   const barIdx=layout.bars.findIndex(v=>v>x)-1;
   const inHeader=y<=24;
   const bodyY=clamp(1-(y-24)/Math.max(1,rect.height-24),0,1);
   return {barIdx,inHeader,bodyY,bars};
  };
  const setBarDepth=(barIdx,bodyY)=>{
   const ui=this.structureUI;if(!ui||ui.route.value!=='hybrid')return;
   const field=ui.depths[barIdx];if(!field)return;
   const pct=snapDepth(Math.round(bodyY*100));
   if(String(pct)===field.value)return;
   field.value=String(pct);
   field.dispatchEvent(new Event('input',{bubbles:true}));
  };
  mapCanvas.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;
   const hit=hitTestBar(e);if(!hit)return;
   const ui=this.structureUI;if(!ui)return;
   if(hit.inHeader){
    e.preventDefault();
    const field=ui.overrides[hit.barIdx];if(!field)return;
    const next=MODE_CYCLE[(MODE_CYCLE.indexOf(field.value)+1)%MODE_CYCLE.length];
    field.value=next;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    return;
   }
   if(ui.route.value==='hybrid'){
    e.preventDefault();
    dragBar=hit.barIdx;
    mapCanvas.setPointerCapture?.(e.pointerId);
    setBarDepth(dragBar,hit.bodyY);
   }
  });
  mapCanvas.addEventListener('pointermove',e=>{
   const hit=hitTestBar(e);
   if(dragBar>=0&&hit){
    setBarDepth(dragBar,hit.bodyY);
    hoverInfo={barIdx:dragBar,inHeader:false,dragging:true};
    this.drawStructureRibbonMap(hoverInfo);
    return;
   }
   hoverInfo=hit?{barIdx:hit.barIdx,inHeader:hit.inHeader,dragging:false}:null;
   mapCanvas.style.cursor=hit?(hit.inHeader?'pointer':this.structureUI?.route?.value==='hybrid'?'ns-resize':'default'):'default';
   this.drawStructureRibbonMap(hoverInfo);
  });
  const endDrag=()=>{if(dragBar>=0){dragBar=-1;this.drawStructureRibbonMap(hoverInfo)}};
  mapCanvas.addEventListener('pointerup',endDrag);
  mapCanvas.addEventListener('pointercancel',endDrag);
  mapCanvas.addEventListener('pointerleave',()=>{if(dragBar<0){hoverInfo=null;this.drawStructureRibbonMap(null)}});
  mapCanvas.addEventListener('dblclick',e=>{
   const hit=hitTestBar(e);if(!hit||hit.inHeader)return;
   const ui=this.structureUI;if(!ui||ui.route.value!=='hybrid')return;
   const field=ui.depths[hit.barIdx];if(!field)return;
   field.value='';
   field.dispatchEvent(new Event('input',{bubbles:true}));
  });

  /* Row 3: Tier-2 Collapsible Fine Drawer (synchronized 2-way with structureUI) */
  const fineDrawer=$('div',{class:'xwe-str-fine','data-xwe-str-fine':'true',hidden:'hidden'});
  fineBtn.addEventListener('click',()=>{
   const open=fineDrawer.hidden;
   fineDrawer.hidden=!open;
   fineBtn.setAttribute('aria-expanded',String(open));
   fineBtn.setAttribute('aria-pressed',String(open));
  });
  const fineRow1=$('div',{class:'xwe-str-fine-row'});
  const fineField=(lbl,el)=>{const w=$('label',{class:'xwe-str-fine-field'});w.append($('span',{class:'xwe-paint-label'},lbl),el);return w};
  const fPreset=$('select',{class:'xwe-paint-select','aria-label':'Fine preset'});
  const fBars=$('select',{class:'xwe-paint-select','aria-label':'Fine bars'});
  for(const [value,title] of this.structureBarChoices())fBars.append($('option',{value},title));
  const fSteps=$('select',{class:'xwe-paint-select','aria-label':'Fine steps per bar'});
  fSteps.append($('option',{value:'auto'},'Auto · counts'));
  for(const n of [4,6,8,12,16,24,32])fSteps.append($('option',{value:String(n)},n+'/bar'));
  const fFit=$('select',{class:'xwe-paint-select','aria-label':'Fine time fit'});
  for(const [v,l] of [['stretch','Stretch'],['tile','Loop'],['crop','1:1']])fFit.append($('option',{value:v},l));
  const fSeed=$('input',{type:'number',class:'xwe-str-seed-in',min:1,max:999999,step:1,value:1,'aria-label':'Fine variation seed'});
  const fDiff=$('button',{type:'button',class:'xwe-str-btn','data-xwe-str-diff':'true',title:'Listen only to the difference (transformed minus untouched selection)'},'Difference');
  fDiff.addEventListener('click',()=>this.runStructureTransfer('diff'));
  const fMatchLbl=$('label',{class:'xwe-str-check',title:'Match Preview and Before RMS loudness for honest A/B comparison'});
  const fMatch=$('input',{type:'checkbox'});
  fMatchLbl.append(fMatch,$('span',{},'Level-match A/B'));
  fineRow1.append(
   fineField('Preset',fPreset),
   fineField('Grid',fBars),
   fineField('Steps',fSteps),
   fineField('Fit',fFit),
   fineField('Seed',fSeed),
   fDiff,
   fMatchLbl
  );

  const fineRow2=$('div',{class:'xwe-str-fine-sliders'});
  const fineSliders={};
  for(const [k,lbl,tip] of [
   ['timing','Timing','Straight grid (0%) to Blueprint groove timing (100%)'],
   ['flow','Legato','Connect sustained notes across steps. At zero, retrigger each step.'],
   ['dynamics','Accents','Follow Blueprint loudness & articulation'],
   ['structure','Structure','Strength of spectral rhythm & dynamics transfer'],
   ['harmony','Harmony','Pitch skeleton pull, slice match or mirror depth'],
   ['halo','Halo','Noise-to-Grid transmutation & shimmering overtones'],
   ['orbit','Xen-Orbit','Microtonal stereo orbital spread (>160 Hz)']
  ]){
   const w=$('label',{class:'xwe-str-fine-slider',title:tip});
   const inp=$('input',{type:'range',min:0,max:100,value:50,'aria-label':'Fine '+lbl});
   const out=$('span',{class:'xwe-str-macro-val'},'50%');
   w.append($('span',{class:'xwe-paint-label'},lbl),inp,out);
   fineSliders[k]={wrap:w,input:inp,val:out};
   fineRow2.append(w);
  }
  fineDrawer.append(fineRow1,fineRow2);

  /* Bind Fine drawer controls -> canonical structureUI */
  const bindVal=(el,getTarget,ev='input')=>{
   el.addEventListener(ev,()=>{
    const t=getTarget();if(!t)return;
    t.value=el.value;
    if(t.type==='range'&&t.nextElementSibling)t.nextElementSibling.textContent=t.value+'%';
    t.dispatchEvent(new Event('input',{bubbles:true}));
   });
  };
  bindVal(fPreset,()=>this.structureUI?.presets,'change');
  bindVal(fBars,()=>this.structureUI?.bars,'change');
  bindVal(fSteps,()=>this.structureUI?.steps,'change');
  bindVal(fFit,()=>this.structureUI?.fit,'change');
  bindVal(fSeed,()=>this.structureUI?.seed,'input');
  fMatch.addEventListener('change',()=>{
   const ui=this.structureUI;if(!ui)return;
   ui.match.checked=fMatch.checked;
   ui.match.dispatchEvent(new Event('input',{bubbles:true}));
  });
  for(const [k,fs] of Object.entries(fineSliders)){
   fs.input.addEventListener('input',()=>{
    const ui=this.structureUI;if(!ui)return;
    const t=k==='timing'||k==='flow'||k==='dynamics'?ui.controls[k]:ui.sliders[k];
    if(!t)return;
    t.value=fs.input.value;
    if(t.nextElementSibling)t.nextElementSibling.textContent=t.value+'%';
    fs.val.textContent=t.value+'%';
    t.dispatchEvent(new Event('input',{bubbles:true}));
   });
  }

  const expression=$('details',{class:'xwe-expression'});
  const caption=$('summary',{},'Expression · transfer performance');
  const palette=$('div',{class:'xwe-str-row'});
  const original=$('input',{type:'checkbox','aria-label':'Original order'});
  const order=$('label',{title:'Play the target continuously and use only the expression controls and Mix.'});
  order.append(original,$('span',{},'Original order'));
  const voice=$('select',{class:'xwe-paint-select','aria-label':'Melody voice'});
  for(const [id,title] of [['relative','Follow · target register'],['absolute','Follow · capture pitch'],['mirror','Mirror intervals'],['duet','Duet · add voice']])voice.append($('option',{value:id},title));
  const lane=$('div',{class:'xwe-str-row'}),fields={};
  for(const [key,name,min,tip] of [
   ['volume','Volume',-100,'Right follows capture dynamics. Left ducks the target on accents.'],
   ['melody','Melody',0,'Move voiced notes toward the capture. Best with one clear melodic line.'],
   ['bends','Bends',-100,'Transfer vibrato and small pitch scoops, independent of the notes. Negative values invert the bends.'],
   ['colour','Brightness',-100,'Follow bright and dark gestures, or invert their direction.'],
   ['pan','Pan',-100,'Follow or mirror stereo movement. Requires a stereo source and target.']
  ]){
   const f=makeMacro(key,name,tip);
   f.input.min=min;f.input.value=0;f.val.textContent='0%';
   fields[key]=f;lane.append(f.wrap);
  }
  const readExpression=()=>({original:original.checked,voice:voice.value,
   ...Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,Number(f.input.value)/100]))});
  const updateExpression=()=>{
   for(const f of Object.values(fields))f.val.textContent=f.input.value+'%';
   const active=Object.values(fields).some(f=>Number(f.input.value));
   caption.textContent='Expression · '+(original.checked?'Original order':active?'On · after transformation':'transfer performance');
   this.stopStructureTransfer();this.structureCache=null;
   this.syncStructureRibbon(true);
  };
  for(const [title,style,values] of [
   ['Breathe','relative',[90,0,0,45,25]],['Sing','relative',[70,100,0,20,0]],
   ['Duet','duet',[40,100,0,25,55]],['Answer','mirror',[-70,90,0,-40,-65]],['Vibrato','relative',[15,0,100,0,0]],['Reset','relative',[0,0,0,0,0]]
  ])palette.append(button(title,()=>{
   voice.value=style;
   if(title==='Reset')original.checked=false;
   Object.values(fields).forEach((f,i)=>f.input.value=values[i]);
   updateExpression();
  },{class:'xwe-str-btn'}));
  palette.append(voice,order);
  expression.append(caption,palette,lane,$('div',{class:'xwe-small'},'Negative values duck Volume or invert Bends, Brightness and Pan. Original order bypasses the selected transformation.'));
  expression.addEventListener('input',updateExpression);
  // Extract Transformation · A is the ordinary Blueprint. A′ stores descriptors only.
  const analogy=$('div',{'data-xwe-analogy':'true'});
  const toggle=$('button',{type:'button','aria-pressed':'false',title:'Extract Transformation · transfer the change from A to A′ onto B'},'A → A′');
  routeSeg.append(toggle);
  const info=$('div',{class:'xwe-small',role:'status'});
  const choices=$('div',{class:'xwe-str-row'}),line=$('div',{class:'xwe-str-row'});
  const graph=$('canvas',{width:960,height:58,role:'img','aria-label':'Change over time, low to high bands in amber, blue and violet'});
  graph.style.cssText='display:block;width:100%;height:46px;background:#0d1523;border-radius:6px';
  const lens=$('select',{class:'xwe-paint-select','aria-label':'Constellation search'});
  lens.append($('option',{value:'level'},'Dynamics'),$('option',{value:'tone'},'Brightness'));
  const dyn=makeMacro('changeLevel','Dynamics','Transfer relative gain changes. Negative reverses the movement.');
  const tone=makeMacro('changeTone','Colour','Transfer low, mid and high balance changes.');
  for(const f of [dyn,tone]){f.input.min=-100;f.input.value=100}
  let source=null,profile=null,variant=null,version=0,scan=0;
  const state={active:false,
   read:()=>state.active?{version,dynamics:Number(dyn.input.value)/100,colour:Number(tone.input.value)/100}:null,
   pair:()=>variant&&[profile,variant],
   sync:bp=>{
    const ref=bp?.ref||bp;
    if(ref!==source){
     source=ref;profile=variant=null;version++;scan++;choices.replaceChildren();
     info.textContent='Capture A, then select A′ or find a related passage.';
    }
    const on=state.active;
    toggle.setAttribute('aria-pressed',String(on));
    for(const node of [expression,deckRow,swapBtn,fineBtn,mapCanvas])node.style.display=on?'none':'';
    if(on){fineDrawer.hidden=true;fineBtn.setAttribute('aria-expanded','false')}
    const mixParent=on?line:macroZone;
    if(m3.wrap.parentElement!==mixParent)mixParent.append(m3.wrap);
    analogy.hidden=!on;
    if(on)stageReadout.textContent=variant?'Select B · Preview → Before / Apply':'A → A′ · choose two reference passages';
    for(const f of [dyn,tone])f.val.textContent=f.input.value+'%';
    graph.style.display=on&&variant?'block':'none';
    if(on&&variant){
     const rows=engine().changes(profile,variant,state.read()),ctx=graph.getContext('2d');
     ctx.clearRect(0,0,960,58);ctx.fillStyle='#496079';ctx.fillRect(0,29,960,1);
     ['#ffbb54','#40c9ff','#cd93ff'].forEach((colour,b)=>{
      ctx.strokeStyle=colour;ctx.lineWidth=2;ctx.beginPath();
      rows.forEach((v,i)=>ctx.lineTo(960*i/Math.max(1,rows.length-1),29-v[b]*1.8));
      ctx.stroke();
     });
    }
   }
  };
  const update=()=>{
   this.stopStructureTransfer();this.structureCache=null;this.syncStructureRibbon(true);
  };
  toggle.onclick=()=>{state.active=!state.active;update()};
  for(const b of routeBtns)b.addEventListener('click',()=>{if(state.active){state.active=false;update()}});
  const engine=()=>root.__XenWaveContracts.createAnalogy();
  const prepare=()=>{
   const bp=this.getActiveStructureBlueprint();
   if(!bp||bp.frames/bp.sampleRate>90){info.textContent='Capture A first (up to 90 s).';return}
   profile??=engine().profile(bp.channels,bp.sampleRate);
   return bp;
  };
  const pin=()=>{
   if(!prepare())return;
   const d=this.doc,{start,end}=d.selection,sr=d.sampleRate;
   if(end-start<.05*sr||end-start>90*sr){info.textContent='Select 50 ms to 90 s for A′.';return}
   variant=engine().profile(d.channels.map(x=>x.subarray(start,end)),sr);version++;
   info.textContent='A′ pinned · '+fmt(start/sr,2)+'–'+fmt(end/sr,2)+' s · Select B to transfer the change.';
   update();
  };
  lens.addEventListener('change',()=>{scan++;choices.replaceChildren();info.textContent='Find relatives using the new search criterion.'});
  const find=async()=>{
   const bp=prepare();if(!bp)return;
   const d=this.doc,sr=d.sampleRate,hop=Math.round(sr*.04),id=++scan;
   const length=Math.round(bp.frames*sr/bp.sampleRate),song=[],api=engine();
   const valid=()=>id===scan&&this.doc?.channels===d.channels&&this.structureRibbonUI?.analogy===state;
   choices.replaceChildren();
   info.textContent='Scanning for related passages…';
   for(let i=0;i<d.frames;i+=hop*250){
    await new Promise(resolve=>root.setTimeout(resolve,0));
    if(!valid())return;
    song.push(...api.profile(d.channels.map(x=>x.subarray(i,i+hop*250)),sr));
   }
   const avoid=bp.sourceId===d.id&&bp.rangeSec?bp.rangeSec[0]*sr/hop:null;
   const hits=api.find(profile,song,avoid,lens.value==='tone');
   for(const hit of hits){
    const start=Math.min(hit.start*hop,d.frames-length);
    if(start<0)continue;
    choices.append(button(fmt(start/sr,2)+' s · r '+hit.score.toFixed(2),()=>{
     if(!valid()){info.textContent='Audio changed. Find again.';return}
     this.doc=core().setSelection(this.doc,start,start+length);this.applySelection();this.refresh(false);pin();
    },{class:'xwe-str-btn'}));
   }
   info.textContent=choices.childElementCount?'Choose a match to select and pin A′ (r = correlation).':'No clear match. Select A′ manually.';
  };
  line.append(button('Pin selection as A′',pin,{class:'xwe-str-btn'}),lens,button('Find relatives',find,{class:'xwe-str-btn'}),dyn.wrap,tone.wrap);
  analogy.append(line,choices,info,graph,$('div',{class:'xwe-small'},'Extract Transformation · low / mid / high changes in amber / blue / violet · ±15 dB before Mix · B keeps its timing'));
  analogy.addEventListener('input',update);
  rootEl.append(topRow,deckRow,expression,analogy,stage,fineDrawer);


  this.structureRibbonUI={
   root:rootEl,analogy:state,readExpression,original,fields,dnaZone,capBtn,capsule,spark,dnaMeta,clipBtn,clearBtn,swapBtn,
   routeBtns,patternWrap,patternTag,patternSeg,patternBtns,diceBtn,deckDiv,modeWrap,modeTag,modeSeg,modeBtns,gridBtn,
   m1,m2,m3,previewBtn,beforeBtn,applyBtn,fineBtn,fineDrawer,
   stage,mapCanvas,stageReadout,resetBarsBtn,
   fPreset,fBars,fSteps,fFit,fSeed,fDiff,fMatch,fineSliders
  };
  return rootEl;
 }
 drawStructureSparkline(profileData,ready){
  const r=this.structureRibbonUI;if(!r?.spark)return;
  const cv=r.spark,ctx=cv.getContext('2d'),W=cv.width,H=cv.height;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#060d1c';
  ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='rgba(148,163,184,0.16)';
  ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(0,H-5.5);ctx.lineTo(W,H-5.5);ctx.stroke();
  if(!ready||!profileData?.profile?.length){
   ctx.fillStyle='rgba(100,116,139,0.28)';
   for(let i=0;i<24;i++){
    const x=4+i*((W-8)/24);
    ctx.fillRect(x,H-10,3,4);
   }
   return;
  }
  const prof=profileData.profile,n=prof.length,step=(W-8)/n;
  for(let i=0;i<n;i++){
   const v=clamp(prof[i],0,1);
   const h=Math.max(2,v*(H-11));
   const x=4+i*step;
   ctx.fillStyle=v>0.72?'#fbbf24':v>0.36?'#38bdf8':'rgba(56,189,248,0.45)';
   ctx.fillRect(x,H-5-h,Math.max(1.5,step-1.2),h);
  }
 }
 scheduleStructureLivePlan(immediate=false){
  if(this._strPlanTimer){clearTimeout(this._strPlanTimer);this._strPlanTimer=null}
  const run=()=>{
   this._strPlanTimer=null;
   this.computeStructureLivePlan();
  };
  if(immediate)run();
  else this._strPlanTimer=setTimeout(run,28);
 }
 structureBarChoices(){
  return [['auto','Auto · Snap'],['meter','Taktometer'],['free','Free'],...Array.from({length:64},(_,i)=>[String(i+1),(i+1)+(i?' bars':' bar')])];
 }
 structureLayout(choice=this.structureUI?.bars.value,steps=this.structureUI?.steps.value){
  const doc=this.doc,sr=doc?.sampleRate||48000;
  const start=(doc?.selection.start||0)/sr,end=(doc?.selection.end||0)/sr;
  const bp=this.getActiveStructureBlueprint?.(),host=this.activeWorkspace!=='scratch';
  const timing=root.__XenWaveStructureDSP?.structureTiming;
  if(!timing||end<=start)return {bars:[0,1],ticks:[0,1],edges:[0,1],starts:[0],labels:['Free'],source:'Free'};
  const layout=timing({start,end,choice,steps:Number(steps)||'auto',
   shortest:Math.min(end-start,bp?.frames/(bp?.sampleRate||sr)||end-start),
   meta:host?this.options.meterInfo?.():null,...(host?this.options.structureGrid?.():null)});
  this.structureUI?.ensureBars?.(layout.starts.length);
  return layout;
 }
 computeStructureLivePlan(){
  const r=this.structureRibbonUI,ui=this.structureUI;
  if(!r||!ui||r.analogy?.active||this.paint?.tool!=='structure')return;
  const bp=this.getActiveStructureBlueprint();
  const doc=this.doc;
  if(!bp||!doc?.frames){
   this.structureLivePlan=null;
   this.structureLiveError=null;
   this.drawStructureRibbonMap(null);
   return;
  }
  const {start:a,end:b}=doc.selection,sr=doc.sampleRate;
  if(b-a<Math.round(0.05*sr)){
   this.structureLivePlan=null;
   this.structureLiveError='Drag-select at least 50 ms on the wave as your Target passage.';
   this.drawStructureRibbonMap(null);
   return;
  }
  if(ui.route.value==='spectral'||r.original.checked){
   this.structureLivePlan={spectralOnly:true,length:b-a,targetSec:(b-a)/sr,bpSec:bp.frames/(bp.sampleRate||sr),bpProfile:bp.profile};
   this.structureLiveError=null;
   this.drawStructureRibbonMap(null);
   return;
  }
  const api=root.__XenWaveStructureDSP;
  if(!api?.previewArrangementPlan){this.drawStructureRibbonMap(null);return}
  const timingMap=this.structureLayout(),bars=timingMap.starts.length;
  const picked=this.channel==='all'||doc.channels.length===1?doc.channels.map((_,i)=>i):[this.channel==='R'?1:0];
  const opts={
   fit:ui.fit.value,
   swap:!!ui.swap.checked,
   blueprintSampleRate:bp.sampleRate||sr,
   arrangement:{
    mode:ui.pattern.value,
    timingMap,cells:timingMap.edges.length-1,
    seed:Number(ui.seed.value)||1,
    flow:Number(ui.controls.flow.value)/100,timing:Number(ui.controls.timing.value)/100,
    dynamics:Number(ui.controls.dynamics.value)/100,
    barModes:ui.overrides.slice(0,bars).map(v=>v.value)
   }
  };
  const sig=JSON.stringify([doc.id,doc.revision,a,b,picked,bp.frames,bp.sampleRate,opts]);
  if(this._strPlanSource===bp.channels&&this._strPlanSig===sig&&this.structureLivePlan&&!this.structureLivePlan.spectralOnly){
   this.drawStructureRibbonMap(null);
   return;
  }
  try{
   const target=picked.map(i=>doc.channels[i].subarray(a,b));
   const plan=api.previewArrangementPlan(target,bp.channels,sr,opts);
   this._strPlanSource=bp.channels;this._strPlanSig=sig;
   this.structureLivePlan=plan;
   this.structureLiveError=null;
  }catch(err){
   this._strPlanSig=null;
   this.structureLivePlan=null;
   this.structureLiveError=err?.message||'Adjust Bars / Steps or select a longer passage.';
  }
  this.drawStructureRibbonMap(null);
 }
 drawStructureRibbonMap(hoverInfo=null){
  const r=this.structureRibbonUI,ui=this.structureUI;
  if(!r?.mapCanvas||!ui)return;
  const cv=r.mapCanvas;
  const cssW=Math.max(420,Math.round(cv.clientWidth||960));
  const cssH=90;
  const dpr=Math.min(2,root.devicePixelRatio||1);
  if(cv.width!==Math.round(cssW*dpr)||cv.height!==Math.round(cssH*dpr)){
   cv.width=Math.round(cssW*dpr);
   cv.height=Math.round(cssH*dpr);
  }
  const ctx=cv.getContext('2d');
  ctx.save();
  ctx.scale(dpr,dpr);
  const W=cssW,H=cssH,HEAD=24,BODY=H-HEAD;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#070e1c';
  ctx.fillRect(0,0,W,H);

  const bp=this.getActiveStructureBlueprint();
  const route=ui.route.value;
  const layout=this.structureLayout(),bars=layout.starts.length;
  const defaultMode=ui.pattern.value;
  const globalDepth=Number(ui.controls.depth.value)/100;
  const hasOverrides=ui.overrides.slice(0,bars).some(v=>!!v.value)||(route==='hybrid'&&ui.depths.slice(0,bars).some(v=>v.value!==''));
  if(r.resetBarsBtn)r.resetBarsBtn.hidden=r.original.checked||!hasOverrides||route==='spectral';

  const modeShort={groove:'Groove',mosaic:'Mosaic',contour:'Contour',fracture:'Fracture'};
  const modeAccent={groove:'#38bdf8',mosaic:'#a78bfa',contour:'#34d399',fracture:'#fbbf24'};

  if(!bp){
   ctx.fillStyle='rgba(15,23,42,0.55)';
   ctx.fillRect(0,0,W,HEAD);
   ctx.strokeStyle='rgba(56,189,248,0.22)';
   ctx.setLineDash([4,4]);
   ctx.strokeRect(10.5,HEAD+10.5,W-21,BODY-21);
   ctx.setLineDash([]);
   ctx.fillStyle='#94a3b8';
   ctx.font='500 12px system-ui,-apple-system,sans-serif';
   ctx.textAlign='center';
   ctx.fillText('1 · Drag-select a source passage on the wave and click Capture   →   2 · Select your target passage to see the live bar map',W/2,HEAD+BODY/2+4);
   r.stageReadout.textContent='Blueprint slot empty · Capture a source passage or press Ctrl+C.';
   ctx.restore();
   return;
  }

  if(route==='spectral'||r.original.checked){
   /* Spectral continuous lane: show Blueprint accent silhouette vs Target timeline */
   ctx.fillStyle='rgba(15,23,42,0.72)';
   ctx.fillRect(0,0,W,HEAD);
   ctx.fillStyle='#c4b5fd';
   ctx.font='600 11px ui-monospace,SFMono-Regular,Menlo,monospace';
   ctx.textAlign='left';
   const activeModeLabel=ui.mode.options[ui.mode.selectedIndex]?.textContent||ui.mode.value;
   ctx.fillText(r.original.checked?'EXPRESSION · ORIGINAL ORDER':`SPECTRAL CONTINUOUS · ${activeModeLabel.toUpperCase()} · FIT ${ui.fit.value.toUpperCase()}`,10,16);
   const prof=bp.profile?.profile;
   if(prof?.length){
    const n=prof.length,bw=(W-20)/n;
    for(let i=0;i<n;i++){
     const v=clamp(prof[i],0,1),bh=Math.max(2,v*(BODY-16));
     ctx.fillStyle=v>0.7?'rgba(196,181,253,0.88)':'rgba(56,189,248,0.55)';
     ctx.fillRect(10+i*bw,H-8-bh,Math.max(2,bw-2),bh);
    }
   }
   r.stageReadout.textContent=r.original.checked?'Capture dynamics · continuous target · Preview to hear expression':this.structureLiveError||`Continuous STFT cross-breed (${activeModeLabel}) · Blueprint ${fmt(bp.frames/(bp.sampleRate||48000),2)} s · press ▶ Preview to audition.`;
   ctx.restore();
   return;
  }

  /* Bar header strip (clickable per bar) */
  ctx.fillStyle='rgba(148,163,184,.22)';
  for(const tick of layout.ticks)ctx.fillRect(Math.round(W*tick),HEAD,1,BODY);
  ctx.fillStyle='#0b1426';
  ctx.fillRect(0,0,W,HEAD);
  ctx.strokeStyle='rgba(148,163,184,0.18)';
  ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(0,HEAD-0.5);ctx.lineTo(W,HEAD-0.5);ctx.stroke();

  for(let bi=0;bi<bars;bi++){
   const x0=layout.bars[bi]*W,barW=layout.bars[bi+1]*W-x0;
   const ov=ui.overrides[bi]?.value||'';
   const activeM=ov||defaultMode;
   const dField=ui.depths[bi]?.value;
   const depthVal=route==='hybrid'?(dField===''||dField==null?globalDepth:Number(dField)/100):0;
   const isHov=hoverInfo&&hoverInfo.barIdx===bi;

   if(isHov&&hoverInfo.inHeader){
    ctx.fillStyle='rgba(56,189,248,0.16)';
    ctx.fillRect(x0,0,barW,HEAD-1);
   }else if(ov){
    ctx.fillStyle='rgba(251,191,36,0.10)';
    ctx.fillRect(x0,0,barW,HEAD-1);
   }
   if(bi>0){
    ctx.strokeStyle='rgba(148,163,184,0.22)';
    ctx.beginPath();ctx.moveTo(x0+0.5,0);ctx.lineTo(x0+0.5,H);ctx.stroke();
   }
   /* Header label */
   ctx.font='600 10.5px ui-monospace,SFMono-Regular,Menlo,monospace';
   ctx.textAlign='left';
   ctx.fillStyle=ov?modeAccent[activeM]:'#cbd5e1';
   const tag=layout.labels[bi]+(barW>=138?' · '+modeShort[activeM]:'');
   if(barW>=18)ctx.fillText(tag,x0+3,15,Math.max(1,barW-(route==='hybrid'&&barW>=78?43:6)));
   if(route==='hybrid'&&barW>=78){
    ctx.textAlign='right';
    ctx.fillStyle=dField!==''&&dField!=null?'#c4b5fd':'rgba(148,163,184,0.75)';
    ctx.fillText(Math.round(depthVal*100)+'%',x0+barW-6,15);
   }

   /* Hybrid per-bar spectral depth luminous veil */
   if(route==='hybrid'&&depthVal>0.005){
    const vh=depthVal*(BODY-4);
    const vy=H-vh;
    const grad=ctx.createLinearGradient(0,vy,0,H);
    grad.addColorStop(0,'rgba(167,139,250,0.26)');
    grad.addColorStop(1,'rgba(56,189,248,0.08)');
    ctx.fillStyle=grad;
    ctx.fillRect(x0+1,vy,Math.max(1,barW-2),vh);
    ctx.fillStyle=isHov&&!hoverInfo.inHeader?'#e9d5ff':'rgba(196,181,253,0.75)';
    ctx.fillRect(x0+1,vy,Math.max(1,barW-2),isHov&&!hoverInfo.inHeader?2:1.2);
   }
  }

  /* Step slice bars from live plan */
  const live=this.structureLivePlan;
  if(live?.plan?.length&&live.length>0){
   const scale=W/live.length;
   const usableH=BODY-10;
   for(let i=0;i<live.plan.length;i++){
    const st=live.plan[i];
    if(st.index<0)continue;
    const x=st.a*scale;
    const totalW=Math.max(1.5,(st.b-st.a)*scale);
    const w=totalW/st.repeats;
    const bh=Math.max(3,clamp(st.level,0.05,1)*usableH);
    const y=H-4-bh;
    const hue=(st.index*137.508)%360;
    ctx.fillStyle=`hsl(${hue.toFixed(1)} 74% 64%)`;
    for(let j=0;j<st.repeats;j++){
     const rx=x+j*w+(st.tied?-1.5:0.5);
     const rw=Math.max(1.1,w-1.4)+(st.tied?2:0);
     ctx.fillRect(rx,y,rw,bh);
    }
    if(st.reverse){
     ctx.fillStyle='#f8fafc';
     ctx.fillRect(x+0.5,H-3,Math.max(1.5,totalW-1),2.2);
    }
   }
   if(hoverInfo&&hoverInfo.barIdx>=0){
    const bi=hoverInfo.barIdx;
    const ov=ui.overrides[bi]?.value||'';
    const mName=modeShort[ov||defaultMode];
    const dField=ui.depths[bi]?.value;
    const dPct=Math.round((dField===''||dField==null?globalDepth:Number(dField)/100)*100);
    r.stageReadout.textContent=route==='hybrid'
     ?`${layout.source} · ${layout.labels[bi]} · ${mName}${ov?' (custom)':' (main)'} · Spectral depth ${dPct}% · click header to cycle mode · drag vertically for depth (dbl-click resets)`
     :`${layout.source} · ${layout.labels[bi]} · ${mName}${ov?' (custom)':' (main)'} · click bar header to cycle mode`;
   }else{
    r.stageReadout.textContent=`${layout.source} · ${live.plan.length} steps · ${live.hits} hits · ${live.used} target slices · same colour = recalled slice · click bar header to switch mode`+(route==='hybrid'?' · drag bar vertically for spectral depth':'');
   }
  }else if(this.structureLiveError){
   ctx.fillStyle='#fca5a5';
   ctx.font='500 11.5px system-ui,-apple-system,sans-serif';
   ctx.textAlign='center';
   ctx.fillText(this.structureLiveError,W/2,HEAD+BODY/2+4);
   r.stageReadout.textContent=this.structureLiveError;
  }else{
   r.stageReadout.textContent='Select a target passage on the wave to preview the live bar map.';
  }
  ctx.restore();
 }
 syncStructureRibbon(refreshPlan=false){
  const r=this.structureRibbonUI,ui=this.structureUI;
  if(!r||!ui)return;
  const bp=this.getActiveStructureBlueprint();
  r.analogy?.sync(bp);
  const ready=!!bp;
  r.dnaZone.dataset.ready=String(ready);
  r.capBtn.textContent=ready?'Recapture':'1 · Capture';
  r.capBtn.dataset.guided=String(!ready);
  const clipDiffers=!!(clipboard?.frames>0&&clipboard.channels?.length&&(!this.structureBlueprint||this.structureBlueprint.ref!==clipboard));
  r.clipBtn.hidden=!clipDiffers;
  r.clearBtn.hidden=!this.structureBlueprint;
  r.swapBtn.setAttribute('aria-pressed',String(!!ui.swap.checked));
  if(ready){
   const sr=bp.sampleRate||this.doc?.sampleRate||48000;
   const sec=bp.frames/sr;
   const sel=this.doc?.selection,selSec=sel&&sel.end>sel.start?(sel.end-sel.start)/this.doc.sampleRate:0;
   const hits=bp.profile?.hits||0;
   const srcTag=bp.source==='clipboard'?'Clip':'DNA';
   r.dnaMeta.textContent=`${srcTag} ${fmt(sec,2)} s · ${hits} hits`+(selSec>0?` → ${fmt(selSec,2)} s`:'');
  }else{
   r.dnaMeta.textContent='Select source → Capture';
  }
  this.drawStructureSparkline(bp?.profile||null,ready);

  const route=ui.route.value;
  for(const b of r.routeBtns)b.setAttribute('aria-pressed',String(!r.analogy.active&&!r.original.checked&&b.dataset.xweStrRoute===route));
  const direct=r.original.checked;
  r.m1.wrap.hidden=r.m2.wrap.hidden=direct;
  r.fields.pan.input.disabled=!(bp?.channels?.length===2&&this.doc?.channels?.length===2&&this.channel==='all');
  r.patternWrap.hidden=direct||route==='spectral';
  r.patternTag.hidden=route!=='hybrid';
  for(const b of r.patternBtns)b.setAttribute('aria-pressed',String(b.dataset.xweStrPattern===ui.pattern.value));
  r.diceBtn.disabled=ui.seed.disabled;
  r.diceBtn.title=`Roll variation seed (current #${ui.seed.value}) — updates Structure Map live`;
  r.deckDiv.hidden=direct||route!=='hybrid';
  r.modeWrap.hidden=direct||route==='arrange';
  r.modeTag.hidden=route!=='hybrid';
  for(const b of r.modeBtns)b.setAttribute('aria-pressed',String(b.dataset.xweStrMode===ui.mode.value));
  r.gridBtn.hidden=route==='arrange';
  r.gridBtn.setAttribute('aria-pressed',String(ui.grid.value==='live'));

  /* Sync 3 context-aware macro sliders */
  if(route==='arrange'){
   r.m1.lbl.textContent='Accents';r.m1.input.value=ui.controls.dynamics.value;r.m1.val.textContent=ui.controls.dynamics.value+'%';
   r.m2.lbl.textContent='Timing';r.m2.input.value=ui.controls.timing.value;r.m2.val.textContent=ui.controls.timing.value+'%';
  }else if(route==='hybrid'){
   r.m1.lbl.textContent='Accents';r.m1.input.value=ui.controls.dynamics.value;r.m1.val.textContent=ui.controls.dynamics.value+'%';
   r.m2.lbl.textContent='Depth';r.m2.input.value=ui.controls.depth.value;r.m2.val.textContent=ui.controls.depth.value+'%';
  }else{
   r.m1.lbl.textContent='Follow';r.m1.input.value=ui.sliders.structure.value;r.m1.val.textContent=ui.sliders.structure.value+'%';
   r.m2.lbl.textContent='Harmony';r.m2.input.value=ui.sliders.harmony.value;r.m2.val.textContent=ui.sliders.harmony.value+'%';
  }
  r.m3.input.value=ui.sliders.mix.value;r.m3.val.textContent=ui.sliders.mix.value+'%';

  /* Populate Preset options once */
  if(!r.fPreset.options.length&&ui.presets.options.length){
   for(const opt of ui.presets.options){
    const o=$('option',{value:opt.value},opt.textContent);
    if(opt.disabled)o.disabled=true;
    r.fPreset.append(o);
   }
  }
  r.fPreset.value=ui.presets.value;
  r.fBars.value=ui.bars.value;
  r.fSteps.value=ui.steps.value;
  r.fFit.value=ui.fit.value;
  r.fSeed.value=ui.seed.value;
  r.fSeed.disabled=ui.seed.disabled;
  r.fMatch.checked=ui.match.checked;
  for(const [k,fs] of Object.entries(r.fineSliders)){
   const t=k==='timing'||k==='flow'||k==='dynamics'?ui.controls[k]:ui.sliders[k];
   if(!t)continue;
   fs.input.value=t.value;
   fs.input.disabled=t.disabled;
   fs.val.textContent=t.value+'%';
   fs.wrap.hidden=(k==='timing'||k==='flow'||k==='dynamics')?route==='spectral':route==='arrange';
  }
  r.fBars.parentElement.hidden=route==='spectral';
  r.fSteps.parentElement.hidden=route==='spectral'||this.structureLayout().source==='Free';
  r.fSeed.parentElement.hidden=route==='spectral';

  /* Transport button state sync (dim Preview/Apply until DNA or Clipboard is ready) */
  r.previewBtn.textContent=ui.preview.textContent==='Preview'?'▶ Preview':ui.preview.textContent;
  r.previewBtn.disabled=!ready&&!this.structureNode;
  r.fDiff.textContent=ui.diff.textContent;
  r.fDiff.disabled=!ready&&!this.structureNode;
  r.beforeBtn.disabled=ui.compare.disabled;
  r.beforeBtn.setAttribute('aria-pressed',ui.compare.getAttribute('aria-pressed')||'false');
  r.applyBtn.disabled=ui.apply.disabled||!ready;

  if(this.paint?.tool==='structure'){
   this.scheduleStructureLivePlan(!!refreshPlan);
  }
 }
 buildStructureTransfer(){
  const api=root.__XenWaveStructureDSP;
  const panel=$('details',{class:'xwe-detail-repair xwe-structure-panel xwe-structure','data-xwe-structure':'true','data-xwe-structure-panel':'true'});
  const blueprint=$('div',{class:'xwe-structure-blueprint','data-xwe-structure-blueprint':'true','data-ready':'false'},'Clipboard empty · Copy a passage (Ctrl+C), then select the target region.');
  const info=$('div',{class:'xwe-small','data-xwe-structure-info':'true','aria-live':'polite'},'Capture a phrase and select the target passage.');
  panel.append($('summary',{},'Extract Structure'),blueprint);

  const presets=$('select',{'aria-label':'Structure preset','data-xwe-structure-preset':'true'});
  const recipes=api?.PRESETS||[
   {name:'Rhythmic Mosaicing',mode:'groove',fit:'stretch',gridLock:false,structure:88,harmony:75,halo:20,orbit:30,mix:100},
   {name:'Sing Blueprint Melody',mode:'skeleton',fit:'stretch',gridLock:false,structure:70,harmony:85,halo:35,orbit:25,mix:100},
   {name:'Alien Hybrid Vocoder',mode:'cross',fit:'stretch',gridLock:false,structure:82,harmony:70,halo:40,orbit:48,mix:100},
   {name:'Broken Audio → Crystal Halo',mode:'alchemist',fit:'stretch',gridLock:true,structure:75,harmony:80,halo:88,orbit:62,mix:100},
   {name:'Psychedelic Time Shatter',mode:'shatter',fit:'stretch',gridLock:true,structure:85,harmony:78,halo:65,orbit:72,mix:100},
   {name:'Inverted Xen Counterpoint',mode:'mirror',fit:'stretch',gridLock:true,structure:80,harmony:82,halo:50,orbit:55,mix:100}
  ];
  const programs=[
   {name:'Mosaic · target notes only',route:'arrange',pattern:'mosaic',mode:'groove'},
   {name:'Contour → Harmonic Skeleton',route:'hybrid',pattern:'contour',mode:'skeleton',depth:55},
   {name:'Fracture → Transient Shatter',route:'hybrid',pattern:'fracture',mode:'shatter',depth:65},
   {name:'Groove → Spectral Cross-Breed',route:'hybrid',pattern:'groove',mode:'cross',depth:45},
   ...recipes
  ];
  for(const [i,rec] of programs.entries())presets.append($('option',{value:i},rec.name));
  presets.append($('option',{value:'custom',disabled:''},'Custom'));

  const modeSelect=$('select',{'aria-label':'Cross-breed mode','data-xwe-structure-mode':'true'});
  const modes=api?.MODES||[
   {id:'groove',label:'Groove & Slice Re-Map',desc:'Re-organizes target slices & dynamics along the clipboard rhythm & phrasing.'},
   {id:'skeleton',label:'Harmonic Skeleton Morph',desc:'Warps target partials onto the clipboard melody & chord lines while keeping target timbre.'},
   {id:'cross',label:'Spectral Cross-Breed',desc:'Fuses target tone with clipboard formants, transients & cross-spectral resonance.'},
   {id:'alchemist',label:'Psychedelic Halo (Noise → Grid)',desc:'Turns noise, grit & artifacts into a tuned shimmering aura steered by the clipboard.'},
   {id:'shatter',label:'Transient Shatter & Melt',desc:'Blueprint attacks trigger living spectral freeze-trails & pitch-stepped echoes.'},
   {id:'mirror',label:'Counterpoint & Mirror',desc:'Places target into the clipboard negative-space pockets with inverted mirror harmony.'}
  ];
  for(const m of modes)modeSelect.append($('option',{value:m.id},m.label));
  const modeDesc=$('p',{class:'xwe-small xwe-structure-mode-desc','data-xwe-structure-mode-desc':'true'},modes[0].desc);

  const row=$('div',{class:'xwe-structure-row'});
  const fitSelect=$('select',{'aria-label':'Time alignment','data-xwe-structure-fit':'true',title:'How the copied Blueprint maps onto the Target selection length'});
  for(const [v,l] of [['stretch','Fit: Stretch'],['tile','Fit: Loop'],['crop','Fit: 1:1']])fitSelect.append($('option',{value:v},l));
  const gridSelect=$('select',{'aria-label':'Tuning lock','data-xwe-structure-grid':'true',title:'Follow Blueprint pitches freely or quantize harmonies & halo onto the active Live Room microtonal grid'});
  gridSelect.append($('option',{value:'off'},'Grid: Blueprint'),$('option',{value:'live'},'Grid: Live Room'));
  row.append(fitSelect,gridSelect);
  const route=$('select',{'aria-label':'Processing path'});
  for(const [value,name] of [['arrange','Arrange · native slices'],['spectral','Spectral · continuous'],['hybrid','Hybrid · arrange → spectral']])route.append($('option',{value},name));
  const sequence=$('div',{class:'xwe-sequence'});
  const select=(title,choices,value)=>{
   const field=$('select',{'aria-label':title});
   for(const [key,name] of choices)field.append($('option',{value:key},name));
   field.value=value;sequence.append(field);return field;
  };
  const choices=[['mosaic','Mosaic · recall motifs'],['groove','Groove · follow rhythm'],['contour','Contour · trace melody'],['fracture','Fracture · reverse & repeat']];
  const mode=select('Structure mode',choices,'mosaic');
  const grid=$('div',{class:'xwe-structure-grid'});
  const bars=select('Bars per passage',this.structureBarChoices(),'auto');
  const steps=select('Steps per bar',[['auto','Auto · counts'],...[4,6,8,12,16,24,32].map(n=>[n,n+' steps/bar'])],'auto');
  grid.append(bars,steps);sequence.append(grid);
  const arrange=$('details',{class:'xwe-structure-bars'});
  arrange.append($('summary',{},'Arrange individual bars'));
  const overrides=[],barRows=[],depths=[];
  const ensureBars=count=>{for(let i=overrides.length+1;i<=count;i++){
   const row=$('label',{},'Bar '+i),field=$('select',{'aria-label':'Bar '+i+' mode'});
   field.append($('option',{value:''},'Follow main mode'));
   for(const [value,name] of choices)field.append($('option',{value},name.split(' · ')[0]));
   const amount=$('select',{'aria-label':'Bar '+i+' spectral depth',title:'Spectral layer on this bar'});
   for(const v of ['',0,10,20,25,30,40,50,60,70,75,80,90,100])amount.append($('option',{value:v},v===''?'Depth':v+'%'));
   depths.push(amount);overrides.push(field);barRows.push(row);row.append(field,amount);arrange.append(row);
  }};
  ensureBars(1);sequence.append(arrange);
  const controls={},controlRows={};
  for(const [id,title,value,tip] of [
   ['timing','Timing',100,'Straight grid to the timing of the copied phrase'],
   ['flow','Legato',80,'Connect sustained notes across steps. At zero, retrigger each step.'],
   ['dynamics','Accents',80,'Follow the loudness pattern of the copied phrase'],
   ['depth','Spectral depth',65,'Blend the spectral transformation into the arranged slices before the final mix']
  ]){
   const row=$('label',{title:tip}),input=$('input',{type:'range',min:0,max:100,value,'aria-label':title}),val=$('span',{},value+'%');
   input.addEventListener('input',()=>{val.textContent=input.value+'%'});
   controls[id]=input;controlRows[id]=row;row.append($('span',{},title),input,val);sequence.append(row);
  }
  const seed=$('input',{type:'number',min:1,max:999999,step:1,value:1,'aria-label':'Variation'});
  const vary=button('New variation',()=>{seed.value=Number(seed.value)%999999+1;seed.dispatchEvent(new Event('input',{bubbles:true}))});
  const variation=$('label',{});variation.append(seed,vary);sequence.append(variation);
  const map=$('canvas',{width:640,height:96,hidden:'',role:'img','aria-label':'Structure map. Height shows copied accents, matching colours show repeated target slices.'});
  const layers=$('div',{class:'xwe-layers'});
  layers.append(modeSelect,modeDesc);
  panel.append(presets,route,row,sequence,layers);


  const sliders={};
  for(const [key,name,value,tip] of [
   ['structure','Structure',88,'How strongly the Blueprint rhythm, dynamics, slices or negative space reshape the Target.'],
   ['harmony','Harmony / Warp',75,'Pitch skeleton pull, concatenative slice matching (Groove), geometric fusion (Cross), or mirror depth.'],
   ['halo','Halo & Infill',20,'Noise-to-Grid transmutation, xenharmonic ghost overtones (>1.4 kHz), and liquid-glass upper diffusion.'],
   ['orbit','Xen-Orbit',30,'Microtonal stereo L/R partial detune & orbital panning above 160 Hz (sub-bass stays strictly mono).'],
   ['mix','Mix',100,'Dry / Wet crossfade with click-free selection edges.']
  ]){
   const r=$('label',{class:'xwe-structure-slider-row',title:tip}),input=$('input',{type:'range',min:0,max:100,value,'aria-label':name,'data-xwe-structure-slider':key}),val=$('span',{class:'xwe-structure-slider-val'},value+'%');
   input.addEventListener('input',()=>{val.textContent=input.value+'%'});
   sliders[key]=input;r.append($('span',{},name),input,val);(key==='mix'?panel:layers).append(r);
  }

  const checks=$('div',{class:'xwe-structure-checks'});
  const swapLbl=$('label',{class:'xwe-repair-listen',title:'Flip roles: use the Selection as Blueprint and re-organize the Clipboard sound matter into this slot.'});
  const swap=$('input',{type:'checkbox','data-xwe-structure-swap':'true'});swapLbl.append(swap,$('span',{},'Swap A ↔ B'));
  const matchLbl=$('label',{class:'xwe-repair-listen',title:'Match Preview and Before RMS for honest A/B comparison (does not affect Apply).'});
  const match=$('input',{type:'checkbox','data-xwe-structure-match':'true'});matchLbl.append(match,$('span',{},'Level-match A/B'));
  checks.append(swapLbl,matchLbl);
  panel.append(checks);

  const syncDesc=()=>{
   const hybrid=route.value==='hybrid';
   sequence.hidden=route.value==='spectral';
   layers.hidden=gridSelect.hidden=route.value==='arrange';
   controlRows.depth.hidden=!hybrid;
   sliders.harmony.disabled=hybrid&&modeSelect.value==='groove';
   depths.forEach(v=>v.hidden=!hybrid);
   const count=this.structureLayout(bars.value,steps.value).starts.length;
   ensureBars(count);
   barRows.forEach((v,i)=>v.hidden=i>=count);
   seed.disabled=vary.disabled=overrides.slice(0,count).every(v=>(v.value||mode.value)==='groove');

   const found=modes.find(m=>m.id===modeSelect.value);
   if(found)modeDesc.textContent=hybrid&&found.id==='groove'?'Shape the arranged slices with the copied band dynamics. Timing stays with the arrangement.':found.desc;
   if(found?.id==='cross')modeDesc.textContent='Mix blueprint transients and formants into the target spectrum. The copied sound can be audible.';
   if(!sequence.hidden)info.textContent={
    mosaic:'Repeated gestures recall the same target slice.',
    groove:'Follow copied accents and rests in target order.',
    contour:'Trace pitch movement using available notes. Best with single-note lines.',
    fracture:'Strong accents trigger rolls and reversed fragments.'
   }[mode.value];
   else info.textContent='Follow detected events without a bar grid.';

  };
  syncDesc();
  presets.addEventListener('input',()=>{
   const program=programs[Number(presets.value)];if(!program)return;
   const rec={...recipes.find(r=>r.mode===program.mode),...program};
   route.value=rec.route||'spectral';mode.value=rec.pattern||'mosaic';
   for(const field of [...overrides,...depths])field.value='';
   for(const [id,value] of Object.entries({timing:100,flow:80,dynamics:80,depth:rec.depth??65})){
    controls[id].value=String(value);controls[id].nextElementSibling.textContent=value+'%';
   }
   seed.value='1';swap.checked=false;

   modeSelect.value=rec.mode;fitSelect.value=rec.fit;gridSelect.value=rec.gridLock?'live':'off';
   for(const k of ['structure','harmony','halo','orbit','mix']){
    sliders[k].value=String(rec[k]);sliders[k].nextElementSibling.textContent=rec[k]+'%';
   }
   syncDesc();
  });

  const run=action=>this.runStructureTransfer(action);
  const actions=$('div',{class:'xwe-edit-grid'});
  const preview=button('Preview',()=>run('play'),{'data-xwe-structure-preview':'true'});
  const diff=button('Difference',()=>run('diff'),{'data-xwe-structure-diff':'true',title:'Listen to the transformed audio minus the untouched selection'});
  const compare=button('Before',()=>{const n=this.structureNode;if(n?.compareGrid){n.compareGrid(!n.originalActive);compare.setAttribute('aria-pressed',String(n.originalActive));this.structureRibbonUI?.beforeBtn?.setAttribute('aria-pressed',String(n.originalActive))}},{'data-xwe-structure-before':'true'});
  compare.disabled=true;
  const apply=button('Apply',()=>run('apply'),{class:'xwe-primary','data-xwe-structure-apply':'true'});
  actions.append(preview,diff,compare,apply);
  panel.append(map,actions,info);

  this.structureUI={ensureBars,route,pattern:mode,bars,steps,seed,controls,overrides,depths,map,panel,blueprint,presets,mode:modeSelect,modeDesc,fit:fitSelect,grid:gridSelect,sliders,swap,match,preview,diff,compare,apply,info};
  panel.addEventListener('input',event=>{
   this.stopStructureTransfer();
   if(event.target===match){info.textContent='Level matching '+(match.checked?'on':'off')+' for Preview / Before only.';this.syncStructureRibbon(false);return}
   syncDesc();map.hidden=true;
   if(event.target!==presets&&event.target!==match)presets.value='custom';
   this.structureCache=null;
   this.syncStructureRibbon(event.target.type!=='range');
  });
  panel.addEventListener('toggle',()=>{
   if(panel.open)this.syncStructureClipboard();
   else{this.stopStructureTransfer();this.structureCache=null}
  });
  this.syncStructureClipboard();
  this.syncStructureRibbon(false);
  return panel;
 }
 syncStructureClipboard(){
  const ui=this.structureUI;if(!ui)return;
  const activeBp=this.getActiveStructureBlueprint();
  const bpRef=activeBp?.ref||null;
  if(ui.clip!==bpRef){
   this.stopStructureTransfer();this.structureCache=null;ui.map.hidden=true;ui.clip=bpRef;
  }
  const ready=!!(activeBp&&activeBp.frames>0&&activeBp.channels?.length);
  ui.blueprint.dataset.ready=String(ready);
  if(ready){
   const sec=activeBp.frames/(activeBp.sampleRate||this.doc?.sampleRate||48000);
   const chTxt=activeBp.channels.length>1?'Stereo':'Mono';
   const sel=this.doc?.selection,selSec=sel&&sel.end>sel.start?(sel.end-sel.start)/this.doc.sampleRate:0;
   const tag=activeBp.source==='capture'?'Captured Blueprint':'Blueprint';
   ui.blueprint.textContent=`${tag}: ${fmt(sec,2)} s · ${chTxt} (${activeBp.frames} fr)`+(selSec>0?` → Target ${fmt(selSec,2)} s`:' · Select target');
  }else{
   ui.blueprint.textContent='Blueprint empty · Capture a passage or copy (Ctrl+C), then select the target region.';
  }
  this.syncStructureRibbon(false);
 }
 stopStructureTransfer(){
  this.structureToken=(this.structureToken||0)+1;
  this.structureJob?.abort();this.structureJob=null;
  if(this.structureNode){this.paint?.softStopPreviewNode?.(this.structureNode);this.structureNode=null}
  const ui=this.structureUI;if(!ui)return;
  ui.apply.disabled=false;ui.preview.textContent='Preview';ui.diff.textContent='Difference';
  ui.compare.disabled=true;ui.compare.setAttribute('aria-pressed','false');
  const r=this.structureRibbonUI;
  if(r){
   r.applyBtn.disabled=false;r.previewBtn.textContent='▶ Preview';r.fDiff.textContent='Difference';
   r.beforeBtn.disabled=true;r.beforeBtn.setAttribute('aria-pressed','false');
  }
 }
 renderStructureTransfer(payload,signal,progress){
  const api=root.__XenWaveStructureDSP;
  if(!api)return Promise.reject(new Error('Structure Transfer DSP module is not loaded.'));
  if(payload.opts.analogy){
   const factory=root.__XenWaveContracts.createAnalogy;
   const render=(api,d)=>api.render(d.target,d.sr,...d.pair,{...d.opts.analogy,mix:d.opts.mix});
   const body=`const api=(${factory.toString()})();self.onmessage=e=>{
    try{const r=(${render.toString()})(api,e.data);self.postMessage(r,r.channels.map(x=>x.buffer))}
    catch(error){self.postMessage({error:error.message})}
   };`;
   return this.runCoreWorkerJob(body,payload,payload.target.map(x=>x.buffer),signal,progress,()=>render(factory(),payload),'Transformation failed.');
  }
  const body=api.workerSource()+`
   self.onmessage=e=>{
    try{
     const d=e.data;
     const r=self.__XenWaveStructureDSP.factory().renderStructure(d.target,d.blueprint,d.sr,d.opts,
      p=>self.postMessage({progress:p}));
     self.postMessage(r,r.channels.map(ch=>ch.buffer));
    }catch(error){self.postMessage({error:error.message})}
   };`;
  return this.runCoreWorkerJob(
   body,payload,[...payload.target,...payload.blueprint].map(ch=>ch.buffer),signal,progress,
   ()=>api.renderStructure(payload.target,payload.blueprint,payload.sr,payload.opts,progress),
   'Structure worker failed.'
  );
 }
 async runStructureTransfer(action){
  const ui=this.structureUI;if(!ui||!this.doc)return;
  const r=this.structureRibbonUI;
  const show=text=>{ui.info.textContent=text;if(r?.stageReadout)r.stageReadout.textContent=text;this.setStatus(text)};
  if(this.structureJob||(this.structureNode&&this.structureMode===action&&action!=='apply')){
   this.stopStructureTransfer();show('Stopped.');return;
  }
  if(action==='apply'&&this.warnUnappliedFx('Structure Transfer'))return;
  if(this.paint?.dirty){
   if(action==='apply'){if(!await this.commitPendingSpectral('Structure Transfer'))return}
   else{show('Apply or clear pending spectral edits first.');return}
  }
  const activeBp=this.getActiveStructureBlueprint();
  if(!activeBp?.frames||!activeBp.channels?.length){
   show('Capture a Blueprint passage (or Ctrl+C) first, then select the Target region.');return;
  }
  const doc=this.doc;if(!doc||this.structureUI!==ui)return;
  const {start:a,end:b}=doc.selection,sr=doc.sampleRate,clip=activeBp.ref||activeBp;
  if(b-a<Math.round(0.05*sr)){show('Select at least 50 ms as the Target passage.');return}
  const maxFrames=Math.round(90*sr);
  r?.analogy?.sync(activeBp);
  const analogy=r?.analogy?.read();
  if(analogy&&!r.analogy.pair()){show('Pin A′ before selecting B.');return}
  if(analogy&&b-a>maxFrames){show('Select up to 90 s for B.');return}
  const expression=analogy?{original:true}:r?.readExpression?.();
  if(!expression?.original&&ui.route.value!=='arrange'&&(b-a>maxFrames||activeBp.frames/(activeBp.sampleRate||sr)>90)){
   show('Select passages up to 90 s for Structure Transfer.');return;
  }
  const gridLock=ui.route.value!=='arrange'&&ui.grid.value==='live';
  if(!expression?.original&&ui.route.value!=='spectral'&&!ui.seed.disabled&&!ui.seed.checkValidity()){show('Choose a variation from 1 to 999999.');return}
  const timingMap=this.structureLayout(),bars=timingMap.starts.length;

  const gridSnap=gridLock?root.__XenLiveGrid?.snapshot?.()||null:null;
  const opts={
   route:ui.route.value,expression,analogy,
   arrangement:ui.route.value==='spectral'?null:{
    mode:ui.pattern.value,timingMap,cells:timingMap.edges.length-1,seed:Number(ui.seed.value),
    flow:Number(ui.controls.flow.value)/100,timing:Number(ui.controls.timing.value)/100,dynamics:Number(ui.controls.dynamics.value)/100,
    barModes:ui.overrides.slice(0,bars).map(v=>v.value),
    depths:ui.depths.slice(0,bars).map(v=>v.value===''?null:Number(v.value)/100)
   },
   depth:Number(ui.controls.depth.value)/100,
   mode:ui.mode.value,
   fit:ui.fit.value,
   gridLock:!!(gridLock&&gridSnap?.allowed?.length),
   grid:gridSnap?{rootHz:gridSnap.rootHz,period:gridSnap.period,allowed:gridSnap.allowed.slice()}:null,
   structure:Number(ui.sliders.structure.value)/100,
   harmony:Number(ui.sliders.harmony.value)/100,
   halo:Number(ui.sliders.halo.value)/100,
   orbit:Number(ui.sliders.orbit.value)/100,
   mix:Number(ui.sliders.mix.value)/100,
   swap:!!ui.swap.checked,
   edgeBlend:a>0||b<doc.frames,
   blueprintSampleRate:activeBp.sampleRate||sr
  };
  const picked=this.channel==='all'||doc.channels.length===1?doc.channels.map((_,i)=>i):[this.channel==='R'?1:0];
  const key=JSON.stringify([doc.id,doc.revision,doc.audioStateId,a,b,picked,opts]);
  this.stopAudio({keepContext:true});this.options.stopSourcePreview?.();
  const token=this.structureToken,controller=this.structureJob=new AbortController();
  ui.apply.disabled=true;if(r)r.applyBtn.disabled=true;
  this.structureMode=action;ui.preview.textContent='Cancel';if(r)r.previewBtn.textContent='Cancel';
  try{
   const before=picked.map(i=>doc.channels[i].subarray(a,b));
   let result=this.structureCache?.clip===clip&&this.structureCache.key===key?this.structureCache.result:null;
   if(!result){
    show('Extracting blueprint structure…');
    result=await this.renderStructureTransfer({
     target:before.map(ch=>ch.slice()),
     pair:analogy?r.analogy.pair():null,
     blueprint:analogy?[]:activeBp.channels.map(ch=>ch.slice()),
     sr,
     opts
    },controller.signal,p=>show('Cross-breeding structure '+Math.round(p*100)+'%'));
   }
   if(token!==this.structureToken)return;
   const latestBp=this.getActiveStructureBlueprint();
   const latestRef=latestBp?.ref||latestBp||null;
   if(this.doc!==doc||this.paint?.dirty||clip!==latestRef||doc.selection.start!==a||doc.selection.end!==b){show('Audio changed while rendering. Run again.');return}
   if(opts.arrangement&&!expression?.original&&JSON.stringify(timingMap)!==JSON.stringify(this.structureLayout())){show('Grid changed while rendering. Run again.');return}
   this.structureCache={clip,key,result};
   const st=result.stats||{};
   const gridNote=gridLock&&st.peakCount!=null?(st.gridLocked?` · Grid (${gridSnap.tuningLabel})`:' · Live Room Grid unavailable'):'';
   ui.map.hidden=!st.plan;
   if(st.plan){
    const {plan}=st;
    const map=ui.map,ctx=map.getContext('2d'),scale=map.width/(b-a);
    map.hidden=false;ctx.clearRect(0,0,map.width,map.height);
    plan.forEach(({a,b,level,index,repeats,reverse},i)=>{
     if(timingMap.starts.includes(i)){ctx.fillStyle='#8097b5';ctx.fillRect(a*scale,0,2,map.height)}
     if(index<0)return;
     const w=(b-a)*scale/repeats;
     ctx.fillStyle='hsl('+((index*137.508)%360)+' 72% 66%)';
     for(let j=0;j<repeats;j++)ctx.fillRect(a*scale+j*w,90-level*80,Math.max(.7,w-2),level*80);
     if(reverse){ctx.fillStyle='#fff';ctx.fillRect(a*scale,92,w*repeats,3)}
    });
    this.structureLivePlan={...st,length:b-a,bars,timingMap};
    this.drawStructureRibbonMap(null);
   }
   const detail=opts.mix===0?'Mix 0%':expression?.original?'Original order':st.plan?st.hits+' hits · '+st.used+' target slices · same colour = same slice'+(st.plan.some(x=>x.mode==='contour')?' · pitched '+st.voiced+' → '+st.targetVoiced:''):
    st.slicesB+'→'+st.slicesA+' slices · '+st.peakCount+' avg peaks';
   const summary=analogy?'A → A′ on B · '+(st.deltaDb==null?'unchanged':'Δ '+st.deltaDb.toFixed(1)+' dB')+(st.scale<1?' · peak protected':''):(st.deltaDb==null?'Unchanged':expression?.original?'Expression':opts.route==='arrange'?'Arrange':opts.mode)+' · '+detail+((expression?.melody||expression?.bends)&&st.expression?' · '+st.voicedPercent+'% voiced':'')+gridNote+(st.swapped?' · A↔B swapped':'')+(st.deltaDb==null?' · unchanged':' · Δ '+st.deltaDb.toFixed(1)+' dB');
   if(action==='apply'){
    const channels=doc.channels.slice();
    picked.forEach((c,j)=>{channels[c]=channels[c].slice();channels[c].set(result.channels[j],a)});
    const edited=core().commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{start:a,end:b}},{label:'Structure Transfer'});
    this.structureCache=null;
    if(edited===doc){show('No changes detected.');return}
    await this.publish(edited,analogy?'Extract Transformation':'Structure Transfer ('+opts.mode+')',{preserveChain:true,dirtyRange:{start:a,end:b}});
    show(summary+' · Applied. Undo restores the previous audio.');return;
   }
   let audio=action==='diff'?result.channels.map((ch,c)=>ch.map((v,i)=>v-before[c][i])):result.channels;
   let comparison=action==='play'?before:null;
   const matched=comparison&&ui.match.checked&&Number.isFinite(st.levelDb);
   if(matched){
    const scale=Math.pow(10,-Math.abs(st.levelDb)/20);
    const attenuate=chs=>chs.map(ch=>ch.map(v=>v*scale));
    if(st.levelDb>0)audio=attenuate(audio);else comparison=attenuate(comparison);
   }
   if(!this.paint?.playPreviewBuffer)throw Error('Preview playback unavailable.');
   const node=await this.paint.playPreviewBuffer(audio,sr,n=>{if(n===this.structureNode)this.stopStructureTransfer()},comparison);
   if(token!==this.structureToken){if(node)this.paint.softStopPreviewNode(node);return}
   if(!node)throw Error('Playback unavailable.');
   this.structureNode=node;ui.compare.disabled=!node.compareGrid;
   ui.preview.textContent='Preview';(action==='diff'?ui.diff:ui.preview).textContent='Stop';
   if(r){
    r.beforeBtn.disabled=!node.compareGrid;
    r.previewBtn.textContent=action==='diff'?'▶ Preview':'Stop';
    r.fDiff.textContent=action==='diff'?'Stop':'Difference';
   }
   show(summary+(action==='diff'?' · Difference only':matched?' · RMS matched':' · Before compares untouched selection.'));
  }catch(e){if(token===this.structureToken)show('Structure Transfer failed: '+e.message)}
  finally{if(this.structureJob===controller){ui.apply.disabled=false;if(r)r.applyBtn.disabled=false;this.structureJob=null;if(!this.structureNode){ui.preview.textContent='Preview';if(r)r.previewBtn.textContent='▶ Preview'}}}
 }
 /* WAVE-REPAIR-01: the noise fingerprint for Noise Reduction, from the selected pure-noise moment (main thread, same STFT as the worker) */
 learnNoiseProfile(node){try{if(!this.doc)return;const api=root.__XenWaveRepairDSP;if(!api?.noiseProfile)throw Error('Restoration engine is not loaded.');
  const r=this.range();if(r.end<=r.start)throw Error('Select a moment that is only noise first (at least 50 ms).');
  const profile=api.noiseProfile(this.doc.channels,this.doc.sampleRate,r);this.noiseProfile=profile;
  const targets=node?[node]:this.nodes.filter(n=>n.type==='denoise');for(const n of targets){n.noiseProfile=profile;n.params.profile=1}
  if(targets.length)this.invalidate();
  const text=`Noise profile learned from ${fmt((r.end-r.start)/this.doc.sampleRate,2)} s.`+(targets.length?' Noise Reduction uses it now.':' Now select the audio to clean and add Noise Reduction (it uses the learned profile).');
  if(this.noiseNotice)this.noiseNotice.textContent=text;this.setStatus(text);this.drawParameters?.();return profile}catch(error){this.setStatus(error.message||String(error));if(this.noiseNotice)this.noiseNotice.textContent=error.message||String(error)}}
 measureRange(){const r=this.range();return r.end>r.start?{range:r,whole:r.start===0&&r.end===this.doc.frames}:{range:{start:0,end:this.doc.frames},whole:true}}
 analyze(){const {range,whole}=this.measureRange(),rows=[];for(const [index,samples] of this.doc.channels.entries()){let peak=0,sum=0,dc=0,clips=0;for(let f=range.start;f<range.end;f++){const v=samples[f];peak=Math.max(peak,Math.abs(v));sum+=v*v;dc+=v;if(Math.abs(v)>1)clips++}const count=Math.max(1,range.end-range.start);rows.push(`${this.doc.channels.length>1?index?'R':'L':'Mono'}  Peak ${peak?fmt(20*Math.log10(peak),2):'−∞'} dBFS · RMS ${sum?fmt(10*Math.log10(sum/count),2):'−∞'} dBFS\nDC ${fmt(dc/count,6)} · >0 dBFS ${clips} Frames`)}
  const m=core().loudness(this.doc.channels,this.doc.sampleRate,range),db=(v,unit)=>Number.isFinite(v)?fmt(v,1)+' '+unit:'−∞ '+unit;
  const programme=`Loudness ${db(m.integrated,'LUFS')} integrated${m.gated?'':' (shorter than 0.4 s: ungated)'}`+(m.shortTermMax!==null?` · range ${fmt(m.range,1)} LU · max short-term ${db(m.shortTermMax,'LUFS')}`:` · max momentary ${db(m.momentaryMax,'LUFS')}`)+`\nTrue peak ${db(m.truePeakDb,'dBTP')}`+(Number.isFinite(m.truePeakDb)&&Number.isFinite(m.integrated)?` · peak to loudness ${fmt(m.truePeakDb-m.integrated,1)} dB`:'')+(m.correlation!==null?` · L/R correlation ${m.correlation>=0?'+':''}${fmt(m.correlation,2)}`:'')+(m.truePeakDb>0?'\nTrue peak is above 0 dBTP: it will clip in PCM16 / PCM24 and after lossy encoding.':'');
  let repairText='';try{const d=root.__XenWaveRepairDSP?.diagnose?.(this.doc.channels,this.doc.sampleRate,range);if(d){const tips=[];
   if(d.clipRuns)tips.push(`${d.clipRuns} clipped peak(s) (flat tops) → De-Clip`);if(d.clicks)tips.push(`${d.clicks} click(s) / pop(s) → De-Click`);if(d.hum)tips.push(`hum at ${fmt(d.hum.hz,2)} Hz (+${fmt(d.hum.strengthDb,0)} dB over its surroundings) → De-Hum`);
   const floor=d.noiseFloorDb==null?'':d.noiseFloorDb<-110?'digital silence':fmt(d.noiseFloorDb,1)+' dBFS';
   repairText='\n\nRepair check'+(d.seconds<(range.end-range.start)/this.doc.sampleRate-0.01?` (first ${fmt(d.seconds,0)} s)`:'')+':'+(floor?` noise floor ${floor}`+(d.noiseFloorDb>-60&&d.noiseFloorDb<-20?' → Noise Reduction':''):'')+(tips.length?'\n· '+tips.join('\n· '):'\n· no clipping, clicks or hum found')}}catch(error){console.warn('[Wave Editor] repair check failed:',error)}
  this.lastMeasure={revision:this.doc.revision,range,loudness:m};this.analysisElement.classList.remove('xwe-hidden');this.analysisElement.textContent=`${whole?'Whole file':'Selection'}: ${range.end-range.start} Frames · ${fmt((range.end-range.start)/this.doc.sampleRate,2)} s\n`+rows.join('\n\n')+'\n\n'+programme+repairText;this.setStatus('Analysis of the edited '+(whole?'file.':'selection.'));this.analysisElement.scrollIntoView({block:'nearest'});return m}
 /* AUDIO-ANALYSE-01: tempo, root, tuning and scale of the selection (caret only = whole file), at most the first 2 minutes. Reads only: no edit, no history entry.
    The work runs in one Worker built on the first press (KALT); a second press cancels. */
 async analyseTonal(){
  if(!this.doc?.frames||!this.tonalButton)return;
  if(this.tonalAbort){this.tonalAbort.abort();return}
  const wa=root.__XenLazyLoader.loadChunk('wave-analysis');
  const doc=this.doc,sr=doc.sampleRate,{range,whole}=this.measureRange(),a=range.start,b=Math.min(range.end,a+Math.round(wa.MAX_SEC*sr)),out=this.tonalElement,show=text=>{out.classList.remove('xwe-hidden');out.textContent=text};
  if(b-a<4*sr){show('Select at least 4 seconds for the analysis, or place the caret to analyse the whole file.');this.setStatus('Analysis: select at least 4 seconds.');return}
  const picked=this.channel==='all'||doc.channels.length<2?doc.channels:[doc.channels[this.channel==='R'?1:0]],mono=new Float32Array(b-a);
  for(const channel of picked)for(let i=0;i<mono.length;i++)mono[i]+=channel[a+i]/picked.length;
  const abort=new AbortController(),button=this.tonalButton,name=button.querySelector('.xwe-chromatic-label'),label=name.textContent;this.tonalAbort=abort;
  const set=(fraction)=>{name.textContent='Cancel · '+Math.round(fraction*100)+' %';show('Analysing tempo, tuning and scale in the background … '+Math.round(fraction*100)+' %')};set(0);
  try{
    const result=await wa.run(mono,sr,{signal:abort.signal,onProgress:set});
    if(this.doc?.revision!==doc.revision){show('The audio was edited during the analysis. Press the button again.');return}
    result.sections=(result.sections||[]).map(s=>({...s,startSec:s.startSec+a/sr,endSec:s.endSec+a/sr}));
    const span=wa.time(a/sr)+'–'+wa.time(b/sr),cut=range.end>b?' · the first '+wa.time((b-a)/sr)+' of the '+wa.time((range.end-a)/sr)+' range (the limit is 2:00 per analysis)':'';
    show((whole?'Whole file ':'Selection ')+span+cut+'\n'+wa.text(result)+'\nEstimates from detected pitch lines; dense chords, drums and effects can blur them. Accuracy = how clearly the audio decides the value, not a measured error.');
    this.setStatus('Analysis done: '+(result.bpm?result.bpm.bpm.toFixed(1)+' BPM':'no steady pulse')+(result.tonal&&!result.tonal.none&&result.tonal.tuning.length?', root '+result.tonal.root.hz+' Hz, '+result.tonal.tuning[0].label:'')+'.');
    out.scrollIntoView({block:'nearest'});
  }catch(error){if(error?.name==='AbortError')show('Analysis canceled.');else{show('Analysis failed: '+(error?.message||error));this.setStatus('Analysis failed.')}}
  finally{if(this.tonalAbort===abort)this.tonalAbort=null;name.textContent=label}}
 /* MTW-01: bring the selection (or the whole file) to a loudness target with ONE gain step (the existing Gain edit: undo, channels and history as usual).
    The true peak stays at or below the ceiling: if the target would push it higher, the gain is reduced and the status says what was reached. */
 async normalizeLoudness(){if(!this.doc?.frames)return;if(this.warnUnappliedFx('Normalize Loudness'))return;if(!await this.commitPendingSpectral('Normalize Loudness'))return;const target=clamp(Number(this.lufsInput?.value),-70,-5),ceiling=-1;if(!Number.isFinite(target)){this.setStatus('Enter a loudness target in LUFS (for example -14).');return}
  const {range,whole}=this.measureRange(),picked=this.channel==='all'||this.doc.channels.length<2?this.doc.channels:[this.doc.channels[this.channel==='R'?1:0]],m=core().loudness(picked,this.doc.sampleRate,range);if(!Number.isFinite(m.integrated)){this.setStatus('Nothing to normalize: the '+(whole?'file':'selection')+' is silent.');return}
  let gain=target-m.integrated;const limited=m.truePeakDb+gain>ceiling;if(limited)gain=ceiling-m.truePeakDb;if(Math.abs(gain)<.005){this.setStatus(`Already at ${fmt(m.integrated,1)} LUFS.`);return}
  if(this.doc.selection.end<=this.doc.selection.start)this.doc=core().setSelection(this.doc,range.start,range.end);
  await this.runEdit('gain',{db:gain});
  const reached=m.integrated+gain,note=`Loudness ${fmt(m.integrated,1)} → ${fmt(reached,1)} LUFS (${gain>=0?'+':''}${fmt(gain,2)} dB), true peak ${fmt(m.truePeakDb+gain,1)} dBTP`+(limited?` · the target ${fmt(target,1)} LUFS was not reached: the true peak is held at ${ceiling} dBTP. Use the limiter or compressor first to go louder.`:'.');
  if(this.nodes.length)return;/* the edit was refused (unapplied effects): its own notice stays */
  if(this.analysisElement){this.analyze();this.analysisElement.textContent=note+'\n\n'+this.analysisElement.textContent}this.setStatus(note)}
 saveProject(){try{this.download(core().exportProject(this.doc),'XenSonar_W01_Project.xwe');this.setStatus('Lossless project exported with original audio and bounded undo history. Save unapplied FX separately as a chain preset.')}catch(error){this.setStatus(error.message)}}
 async readProject(file){if(!file)return;if(this.warnUnappliedFx('Load Project'))return;if(!await this.commitPendingSpectral('Load Project'))return;try{const next=core().decodeProject(await file.arrayBuffer());await this.publish(next,'Project file loaded')}catch(error){this.setStatus(error.message)}}
 async savePreset(){if(this.nodes.some(n=>n.type==='liveRoomEQ')){this.setStatus('Live-Room EQ: Apply / Bake before saving the chain preset. Offline curves must not be silently omitted.');return}const wp=root.__XenDesktop?.wavePlugin;if(wp?.getState){for(const n of this.nodes){if(n.type==='vstPlugin'&&n.vstStageKey){try{const st=await wp.getState(n.vstStageKey);if(st?.ok&&st.open&&typeof st.stateB64==='string'){n.vstStateB64=st.stateB64;if(st.stateVersion)n.vstStateRev=Number(st.stateVersion)}}catch{}}}}const preset={version:'xen-wave-chain-w01',sampleRate:this.doc.sampleRate,origin:this.doc.selection.start,nodes:this.nodes};this.download(new Blob([JSON.stringify(preset,null,2)],{type:'application/json'}),'XenSonar_W01_Effect Chain.json');this.setStatus('Effect chain saved with absolute automation frames.')}
 loadPreset(){this.presetInput.click()}
   async readPreset(file) {
     if (!file) return;
     if (this.warnUnappliedFx("Load Chain Preset")) return;
     if (!(await this.commitPendingSpectral("Load Chain Preset"))) return;
     try {
       const p = JSON.parse(await file.text());
       if (
         !p ||
         typeof p !== "object" ||
         p.version !== "xen-wave-chain-w01" ||
         !Array.isArray(p.nodes)
       )
         throw Error("Not a W01 effect-chain preset.");
       const srcRate = Number(p.sampleRate) > 0 ? Number(p.sampleRate) : this.doc.sampleRate,
         rate = this.doc.sampleRate / srcRate,
         origin = Number.isFinite(Number(p.origin)) ? Number(p.origin) : 0,
         offset = this.doc.selection.start - origin * rate,
         allowed = new Set(selectableEffects().map((x) => x.type)),
         maxF = this.doc.frames;
       this.releaseOfflineEQState();
       this.nodes = p.nodes
         .filter((n) => n && typeof n === "object" && allowed.has(n.type))
         .map((n) => {
           const id = (n.type === "vstPlugin" ? "vst-" : "fx-") + ++serial;
           const rawS = Number.isFinite(Number(n.targetRange?.start))
               ? Number(n.targetRange.start)
               : origin,
             rawE = Number.isFinite(Number(n.targetRange?.end))
               ? Number(n.targetRange.end)
               : rawS + Math.max(1, this.doc.selection.end - this.doc.selection.start);
           const tStart = clamp(Math.round(rawS * rate + offset), 0, Math.max(0, maxF - 1)),
             tEnd = clamp(Math.round(rawE * rate + offset), Math.min(maxF, tStart + 1), maxF);
           const auto = {};
           if (n.automation && typeof n.automation === "object") {
             for (const [key, lane] of Object.entries(n.automation)) {
               if (!lane || !Array.isArray(lane.points) || !lane.points.length) continue;
               const mapped = lane.points
                 .filter(
                   (q) => q && Number.isFinite(Number(q.frame)) && Number.isFinite(Number(q.value))
                 )
                 .map((q) => ({
                   ...q,
                   frame: clamp(Math.round(Number(q.frame) * rate + offset), 0, maxF),
                   value: Number(q.value)
                 }))
                 .sort((a, b) => a.frame - b.frame);
               const dedup = [];
               for (const pt of mapped) {
                 if (dedup.length && dedup[dedup.length - 1].frame === pt.frame)
                   dedup[dedup.length - 1] = pt;
                 else dedup.push(pt);
               }
               if (dedup.length) auto[key] = { ...lane, points: dedup };
             }
           }
           return {
             ...n,
             id,
             ...(n.type === "vstPlugin"
               ? { vstStageKey: "waveVst:" + this.doc.id + ":" + id, vstStateRev: 1 }
               : {}),
             targetRange: { start: tStart, end: tEnd },
             automation: auto
           };
         });
       this.activeNode = this.nodes[0]?.id;
       this.invalidate();
       this.refresh();
       this.setStatus("Chain preset aligned to the current selection.");
     } catch (error) {
       this.setStatus(error.message);
     }
   }
}
/* PLAYHEAD-CLOCK: the running time above a playhead, e.g. 2:33.4; one formatter for the editor's own playhead and the Forge loop playhead (m:ss.t) */
function clockLabel(sec){const t=Math.max(0,Number(sec)||0),m=Math.floor(t/60),s=t-m*60,x=s.toFixed(1);return (x==='60.0'?(m+1)+':00.0':m+':'+(s<10?'0':'')+x)}
root.__XenWaveUIW01=Object.freeze({attach,setAwake(on){forgeAwake=!!on;spectralApi()?.setPaused?.(!forgeAwake);for(const e of liveEditors)e.setAwake(forgeAwake)},stopAllAudio(){for(const e of liveEditors){try{e.stopAudio()}catch{}try{e.paint?.loupeStop?.()}catch{}}},/* STAB-02: an edit is being computed in slices (autosaves wait for it: no full-size save copy next to the edit's own) */anyEditing(){for(const e of liveEditors)if(e.editBusy)return true;return false},anyPlaying(){for(const e of liveEditors)if(e.audioNode)return true;return false},peaks,drawStereo,clockLabel,parseInterval,enabled(canvas){const e=instances.get(canvas);return !!(e?.enabled&&e?.overlay)},anyOpen(){for(const e of liveEditors)if(e.overlay)return true;return false},open(canvas){instances.get(canvas)?.open()},getEditor(canvas){return instances.get(canvas)},drawEditSelection(ctx,canvas,view,width,height){instances.get(canvas)?.drawEditOverlay(ctx,view,width,height)},viewMode(){return viewPrefs.mode},spectralProfile(){return viewPrefs.spectral},editorOpenPref(){return !!viewPrefs.editorOpen},version:'W15-mixpaste-perchannel-percent'});
})(globalThis);
globalThis.__XenWaveUIW01;
