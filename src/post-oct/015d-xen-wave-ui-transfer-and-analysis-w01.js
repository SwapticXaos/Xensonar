/*
 * Wave Editor UI (Part 3/3) — Send/Export Popover, Audio Preview, Pitch/Time, Repair, Structure Transfer & Analysis
 * Final sequential slice inside `js-015d-xen-chunk-wave-editor-ui` (`source-manifest.json`).
 * Zone: COLD (offline DSP orchestration, export, and module export).
 */
 toggleSendPopover(){if(this.sendPopover)this.closeSendPopover();else this.openSendPopover()}
 closeSendPopover(){
  this.sendBridgeUnsub?.();this.sendBridgeUnsub=null;
  if(this.sendOutside){document.removeEventListener('pointerdown',this.sendOutside,true);this.sendOutside=null}
  this.sendPopover?.remove();this.sendPopover=null;
  this.sendButton?.setAttribute('aria-expanded','false');
 }
 sendMaskMetrics(){
  const doc=this.activeWorkspace==='scratch'?this.projectContext?.doc:this.doc;
  const sr=doc?.sampleRate||44100;
  if(doc&&doc.frames>0&&doc.selection&&doc.selection.end>doc.selection.start){
   const startSec=doc.selection.start/sr,endSec=doc.selection.end/sr;
   return {hasMask:true,startSec,endSec,durationSec:Math.max(0,endSec-startSec),startFrame:doc.selection.start,endFrame:doc.selection.end,sampleRate:sr};
  }
  const bridgeState=this.options.sendBridge?.getState?.();
  if(bridgeState?.hasMask&&Number.isFinite(bridgeState.maskSec)&&bridgeState.maskSec>0){
   const startSec=Number(bridgeState.maskStartSec)||0,durationSec=bridgeState.maskSec;
   return {hasMask:true,startSec,endSec:startSec+durationSec,durationSec,startFrame:Math.round(startSec*sr),endFrame:Math.round((startSec+durationSec)*sr),sampleRate:sr};
  }
  return {hasMask:false,startSec:0,endSec:0,durationSec:0,startFrame:0,endFrame:0,sampleRate:sr};
 }
 openSendPopover(){
  if(!this.dialog||!this.sendButton)return;
  this.closeMenu();this.closeMixPane();this.closeSendPopover();
  const bridge=this.options.sendBridge||null;
  /** @type {import('../ts/wave/editorAndPaint').SendPopover} */
  const pane=$('div',{class:'xwe-send-popover',role:'dialog','aria-label':'Send','data-xwe-send-popover':'true'});
  this.sendPopover=pane;
  this.sendButton.setAttribute('aria-expanded','true');
  const head=$('div',{class:'xwe-send-head'});
  const headText=$('div',{class:'xwe-send-head-text'});
  headText.append($('h3',{},'Send'));
  const rangeEl=$('div',{class:'xwe-send-range','data-xwe-send-range':'true'});
  headText.append(rangeEl);
  const closeBtn=button('×',()=>{this.closeSendPopover();this.sendButton?.focus({preventScroll:true})},{class:'xwe-send-close','aria-label':'Close Send menu',title:'Close (Esc)'});
  head.append(headText,closeBtn);
  const nameWrap=$('label',{class:'xwe-send-name-field'});
  nameWrap.append($('span',{class:'xwe-send-name-label'},'Title'));
  const nameInput=$('input',{type:'text',class:'xwe-send-name-input','data-xwe-send-title':'true','aria-label':'Name Loop or Sample',placeholder:bridge?.getState?.()?.placeholder||'Name for loop / sample'});
  nameInput.value=bridge?.getTitle?.()??'';
  nameInput.addEventListener('input',()=>bridge?.setTitle?.(nameInput.value));
  nameWrap.append(nameInput);
  /* SEND-MT-01: ONE scope for every target in this menu — the purple Mask (default) or the Full Track */
  const scopeWrap=$('div',{class:'xwe-send-scope-row'});
  scopeWrap.append($('span',{class:'xwe-send-name-label'},'Send'));
  const scopeSeg=$('div',{class:'xwe-send-scope',role:'group','aria-label':'Send the purple Mask or the Full Track','data-xwe-send-scope-group':'true'});
  const scopeBtns=[['mask','Mask','Only the purple mask selection'],['full','Full Track','The entire track']].map(([v,l,t])=>button(l,()=>{this.sendScope=v;setFeedback('');this.syncSendPopover()},{class:'xwe-send-scope-btn','data-xwe-send-scope':v,'aria-pressed':'false',title:t}));
  scopeSeg.append(...scopeBtns);scopeWrap.append(scopeSeg);
  const unbakedBanner=$('div',{class:'xwe-send-warn','data-xwe-send-unbaked':'true',hidden:true},'Unbaked spectral strokes or FX chain are not included until Apply / Bake.');
  const feedbackEl=$('div',{class:'xwe-send-feedback',role:'status','aria-live':'polite','data-xwe-send-feedback':'true',hidden:true});
  const setFeedback=(msg,kind='ok')=>{if(!feedbackEl)return;if(!msg){feedbackEl.hidden=true;feedbackEl.textContent='';return}feedbackEl.hidden=false;feedbackEl.dataset.kind=kind;feedbackEl.textContent=msg};
  const makeRow=(key,label,sub,tone,iconKey,onRun)=>{
   const btn=$('button',{type:'button',class:'xwe-send-row','data-xwe-send-action':key,'data-tone':tone});
   const icon=$('span',{class:'xwe-send-row-icon','aria-hidden':'true','data-xwe-send-icon':iconKey});
   icon.innerHTML=WAVE_UI_ICONS[iconKey]||'';
   const main=$('span',{class:'xwe-send-row-main'},label);
   const meta=$('span',{class:'xwe-send-row-sub'},sub);
   const state=$('span',{class:'xwe-send-row-state','aria-hidden':'true'});
   btn.append(icon,main,meta,state);
   btn.addEventListener('click',async()=>{
    if(btn.disabled)return;
    btn.dataset.pending='true';state.textContent='…';
    try{
     const ok=await onRun();
     if(ok!==false){
      state.textContent='✓';btn.dataset.done='true';
      setFeedback(label+' sent.','ok');
      root.setTimeout(()=>{if(btn.isConnected){delete btn.dataset.done;if(state.textContent==='✓')state.textContent=''}},1800);
     }else{
      state.textContent='';
     }
    }catch(error){
     state.textContent='';
     setFeedback(String(error?.message||error||'Send failed.'),'err');
    }finally{
     delete btn.dataset.pending;
     this.syncSendPopover();
    }
   });
   return {btn,icon,main,meta,state};
  };
  const secRooms=$('div',{class:'xwe-send-section'});
  secRooms.append($('div',{class:'xwe-send-section-title'},'Rooms & Tracks'));
  const scope=()=>this.sendScope==='full'?'full':'mask';
  const prepSpectralSend=async(fn)=>{
   if(this.paint?.dirty&&!this.paint?.bypassPreview){
    const ok=await this.paint.ensureRendered?.();
    if(ok===false)return;
    await this.paint.flushAutoSaveDraft?.();
   }
   return fn?.();
  };
  const rowStable=makeRow('stable-loop','Send as Stable Loop','Material Track · Live Room','amber','sendStable',()=>prepSpectralSend(()=>bridge?.sendStableLoop?.(scope())));
  const rowPink=makeRow('pink-track','Send as Pink Track','Melodic Loop · direct audio lane','pink','sendPink',()=>prepSpectralSend(()=>bridge?.sendPinkTrack?.(scope())));
  const rowRoot=makeRow('root-follow','Use as Root Follow Loop','Root Follow · harmonic anchor','violet','sendRoot',()=>prepSpectralSend(()=>bridge?.sendRootFollow?.(scope())));
  const rowMt=makeRow('multitrack','Send to Multitrack','Room V · new track','sky','sendMultitrack',()=>scope()==='full'?this.sendToMultitrack():this.sendMaskToMultitrack());
  secRooms.append(rowStable.btn,rowPink.btn,rowRoot.btn,rowMt.btn);

  const secLib=$('div',{class:'xwe-send-section'});
  secLib.append($('div',{class:'xwe-send-section-title'},'Sample & Library · Length-Checked'));
  const rowSample=makeRow('save-sample','Save as Sample','Melodic Loop · Wave Starter · max 5.0 s','violet','sendSample',()=>bridge?.saveAsSample?.(scope()));
  const rowDonor=makeRow('donor-library','Add to Donor Library','Timbre donor reference · max 8.0 s','cyan','sendDonor',()=>bridge?.addToDonorLibrary?.(scope()));
  secLib.append(rowSample.btn,rowDonor.btn);

  const secCarrier=$('div',{class:'xwe-send-section'});
  secCarrier.append($('div',{class:'xwe-send-section-title'},'Spectral Forge Carrier'));
  const carrierSplit=$('div',{class:'xwe-send-carrier-split'});
  const carrierBtn=$('button',{type:'button',class:'xwe-send-row xwe-send-carrier-btn','data-xwe-send-action':'transform-carrier','data-tone':'ember'});
  const carrierIcon=$('span',{class:'xwe-send-row-icon','aria-hidden':'true','data-xwe-send-icon':'sendCarrier'});
  carrierIcon.innerHTML=WAVE_UI_ICONS.sendCarrier;
  const carrierMain=$('span',{class:'xwe-send-row-main'},'Transform to Carrier');
  const carrierSub=$('span',{class:'xwe-send-row-sub'},'Extract pitch lines from purple mask');
  const carrierState=$('span',{class:'xwe-send-row-state','aria-hidden':'true'});
  carrierBtn.append(carrierIcon,carrierMain,carrierSub,carrierState);
  carrierBtn.addEventListener('click',()=>{
   const st=bridge?.getState?.();
   if(st?.carrierBusy)bridge?.cancelCarrier?.();
   else void bridge?.transformToCarrier?.(this.sendScope==='full'?'full':'mask');
  });
  const filterBtn=button('Filter ▾',()=>{
   this.sendFilterOpen=!this.sendFilterOpen;
   this.syncSendPopover();
   this.positionSendPopover();
  },{class:'xwe-send-filter-toggle','data-xwe-send-carrier-filter-toggle':'true','aria-expanded':String(!!this.sendFilterOpen),title:'Pitch detection filters for Transform to Carrier'});
  carrierSplit.append(carrierBtn,filterBtn);

  const filterBox=$('div',{class:'xwe-send-carrier-filter','data-xwe-send-carrier-filter':'true',hidden:!this.sendFilterOpen});
  const filterGrid=$('div',{class:'xwe-send-filter-grid'});
  const makeSlider=(key,label,min,max,step,fmtVal)=>{
   const wrap=$('label',{class:'xwe-send-filter-field'});
   const top=$('span',{class:'xwe-send-filter-top'});
   const lbl=$('span',{},label);
   const out=$('output',{},'');
   top.append(lbl,out);
   const inp=$('input',{type:'range',min:String(min),max:String(max),step:String(step),'aria-label':label,'data-xwe-carrier-setting':key});
   inp.addEventListener('input',()=>{
    const next=Number(inp.value);
    out.textContent=fmtVal(next);
    bridge?.updateCarrierSettings?.({[key]:next});
   });
   wrap.append(top,inp);
   filterGrid.append(wrap);
   return {inp,out,fmtVal};
  };
  const sliders={
   voices:makeSlider('voices','Max simultaneous notes',1,6,1,v=>String(v)),
   noiseDb:makeSlider('noiseDb','Noise threshold',-70,-20,1,v=>v+' dB'),
   strictness:makeSlider('strictness','Detection strictness',0,1,.05,v=>Math.round(v*100)+' %'),
   minimumMs:makeSlider('minimumMs','Min note length',40,240,10,v=>v+' ms')
  };
  const regWrap=$('label',{class:'xwe-send-filter-field xwe-send-filter-range'});
  regWrap.append($('span',{class:'xwe-send-filter-top'},'Pitch range'));
  const regSelect=$('select',{'aria-label':'Pitch range','data-xwe-carrier-setting':'register'});
  for(const [val,txt] of [['standard','Voice / guitar · 65–1600 Hz'],['deep','Low · 35–1200 Hz'],['high','High · 100–3000 Hz']])regSelect.append($('option',{value:val},txt));
  regSelect.addEventListener('change',()=>bridge?.updateCarrierSettings?.({register:regSelect.value}));
  regWrap.append(regSelect);
  const filterHelp=$('p',{class:'xwe-send-filter-help'},'Higher strictness suppresses uncertain notes. Lower noise threshold for quiet voices.');
  filterBox.append(filterGrid,regWrap,filterHelp);
  const carrierFeedback=$('div',{class:'xwe-send-carrier-status',role:'status','aria-live':'polite','data-xwe-send-carrier-status':'true',hidden:true});
  secCarrier.append(carrierSplit,filterBox,carrierFeedback);

  pane.append(head,nameWrap,scopeWrap,unbakedBanner,secRooms,secLib,secCarrier,feedbackEl);
  pane._refs={rangeEl,nameInput,unbakedBanner,rowStable,rowPink,rowRoot,rowMt,scopeBtns,rowSample,rowDonor,carrierBtn,carrierMain,carrierSub,filterBtn,filterBox,sliders,regSelect,carrierFeedback};
  this.dialog.append(pane);
  if(bridge?.subscribe)this.sendBridgeUnsub=bridge.subscribe(()=>this.syncSendPopover());
  this.syncSendPopover();
  this.positionSendPopover();
  this.sendOutside=e=>{if(!pane.contains(e.target)&&!this.sendButton?.contains(e.target))this.closeSendPopover()};
  document.addEventListener('pointerdown',this.sendOutside,true);
  rowStable.btn.focus({preventScroll:true});
 }
 positionSendPopover(){
  const pane=this.sendPopover,btn=this.sendButton;
  if(!pane||!btn)return;
  const rect=btn.getBoundingClientRect(),box=pane.getBoundingClientRect();
  pane.style.left=clamp(rect.right-box.width,8,Math.max(8,(root.innerWidth||1280)-box.width-8))+'px';
  pane.style.top=clamp(rect.bottom+6,8,Math.max(8,(root.innerHeight||800)-box.height-8))+'px';
 }
 syncSendPopover(){
  const pane=this.sendPopover;
  if(!pane||!pane._refs)return;
  const r=pane._refs,bridge=this.options.sendBridge||null,st=bridge?.getState?.()||null;
  const m=this.sendMaskMetrics(),hasSource=!!(this.doc?.frames||st?.hasSource),busy=!!st?.busy;
  /* SEND-MT-01: one scope for every target — purple Mask (default) or Full Track; the length gates follow the scope */
  const full=this.sendScope==='full',pdoc=this.activeWorkspace==='scratch'?this.projectContext?.doc:this.doc;
  const fullSec=Number(st?.sourceSec)>0?Number(/** @type {import('../ts/wave/editorAndPaint').SendBridgeState} */ (st).sourceSec):(pdoc?.frames?pdoc.frames/(pdoc.sampleRate||44100):0);
  const hasMask=full?fullSec>0:m.hasMask&&m.durationSec>0,lenSec=full?fullSec:m.durationSec,what=full?'track':'mask';
  for(const b of r.scopeBtns)b.setAttribute('aria-pressed',String(b.dataset.xweSendScope===(full?'full':'mask')));
  r.rangeEl.textContent=full?(fullSec>0?`Full track · ${fmt(fullSec,2)} s`:'No audio loaded'):(hasMask?`Purple mask · ${fmt(m.startSec,2)} s → ${fmt(m.endSec,2)} s (${fmt(m.durationSec,2)} s)`:'No purple mask range selected');
  if(document.activeElement!==r.nameInput&&st&&typeof st.title==='string'&&r.nameInput.value!==st.title)r.nameInput.value=st.title;
  r.nameInput.disabled=!hasSource;
  if(st?.placeholder)r.nameInput.placeholder=st.placeholder;
  r.unbakedBanner.hidden=!(this.paint?.dirty||this.nodes?.length);
  const caps=st?.capabilities||/** @type {Partial<import('../ts/wave/editorAndPaint').SendBridgeState['capabilities']>} */ ({});
  r.rowStable.btn.hidden=st?!caps.stableLoop:false;
  r.rowPink.btn.hidden=st?!caps.pinkTrack:false;
  r.rowRoot.btn.hidden=st?!caps.rootFollow:false;
  r.rowSample.btn.hidden=st?!caps.saveSample:false;
  r.rowStable.btn.disabled=!bridge||!hasSource||!hasMask||busy;
  /* the Melodic Loop holds at most maxPinkBars bars (64): a longer mask / track cannot become one pink track */
  const maskBars=Number(st?.maskBars)||0,maxBars=Number(st?.maxPinkBars)||64,pinkBars=maskBars>0&&m.durationSec>0?maskBars*lenSec/(full?m.durationSec:lenSec||1):0,pinkOk=!(pinkBars>maxBars+1e-6);
  r.rowPink.btn.disabled=!bridge||!hasSource||!hasMask||busy||!pinkOk;
  r.rowPink.meta.textContent=pinkOk?'Melodic Loop · direct audio lane':`Too long for the Melodic Loop (${fmt(pinkBars,1)} bars · max ${maxBars})`;
  r.rowRoot.btn.disabled=!bridge||!hasSource||!hasMask||busy;
  r.rowMt.meta.textContent=full?(this.activeWorkspace==='scratch'?'Room V · new track from the whole Scratchpad':'Room V · new track · whole track, song parts included'):(hasMask?'Room V · new track from the mask':'Select a purple mask — or switch to Full Track');
  r.rowMt.btn.disabled=!globalThis.__XenMultitrackInbox||(full?!this.doc?.frames:!hasSource||!hasMask);
  const sampleOk=hasMask&&lenSec<=5;
  r.rowSample.btn.disabled=!bridge||!hasSource||!sampleOk||busy;
  r.rowSample.meta.textContent=!hasMask?'Select a purple mask (≤ 5.0 s)':sampleOk?'Melodic Loop · Wave Starter · Particles':`${full?'Track':'Mask'} too long (${fmt(lenSec,2)} s · max 5.0 s)`;
  const donorOk=hasMask&&lenSec>=.025&&lenSec<=8;
  r.rowDonor.btn.disabled=!bridge||!hasSource||!donorOk||busy;
  r.rowDonor.meta.textContent=!hasMask?'Select a purple mask (25 ms – 8.0 s)':lenSec<.025?`${full?'Track':'Mask'} too short (min 25 ms)`:donorOk?'Save timbre reference in Donor Library':`${full?'Track':'Mask'} too long (${fmt(lenSec,2)} s · max 8.0 s)`;
  const cBusy=!!st?.carrierBusy,cStatus=st?.carrierStatus||{phase:'idle',progress:0,message:''},cSet=st?.carrierSettings||{voices:4,strictness:.5,noiseDb:-46,minimumMs:90,register:'standard'};
  if(cStatus.phase==='failed'&&cStatus.message&&!this.sendFilterOpen)this.sendFilterOpen=true;
  r.carrierBtn.disabled=!bridge||(!cBusy&&(!hasSource||!hasMask||busy||!!st?.micBusy));
  r.carrierBtn.setAttribute('aria-busy',String(cBusy));
  r.carrierBtn.dataset.busy=String(cBusy);
  r.carrierMain.textContent=cBusy?`Cancel · ${Math.round((cStatus.progress||0)*100)} %`:'Transform to Carrier';
  r.carrierSub.textContent=cBusy?'Analyzing fundamental pitches in background…':`Extract pitch lines from the ${what}`;
  r.filterBtn.setAttribute('aria-expanded',String(!!this.sendFilterOpen));
  r.filterBtn.textContent=this.sendFilterOpen?'Filter ▴':'Filter ▾';
  r.filterBox.hidden=!this.sendFilterOpen;
  for(const [k,ctrl] of Object.entries(r.sliders)){
   const val=cSet[k];
   if(val!=null){if(document.activeElement!==ctrl.inp)ctrl.inp.value=String(val);ctrl.out.textContent=ctrl.fmtVal(val)}
   ctrl.inp.disabled=cBusy||!bridge;
  }
  if(document.activeElement!==r.regSelect)r.regSelect.value=cSet.register||'standard';
  r.regSelect.disabled=cBusy||!bridge;
  if(cStatus.message){
   r.carrierFeedback.hidden=false;
   r.carrierFeedback.dataset.phase=cStatus.phase||'idle';
   r.carrierFeedback.textContent=cStatus.message;
  }else{
   r.carrierFeedback.hidden=true;
   r.carrierFeedback.textContent='';
  }
 }
 playSelection(){if(this.audioNode||this._previewPreparing){this.stopAudio();this.setStatus('Playback stopped.');return}return this.preview('document')}
 playFromSec(sec){if(!this.doc||!this.overlay||!Number.isFinite(sec))return false;if(this.activeWorkspace==='scratch')this.changeWorkspace('project');const sr=this.doc.sampleRate||44100,total=this.doc.frames||0;if(total<=0)return false;const from=clamp(Math.round(sec*sr),0,Math.max(0,total-1));void this.preview('document',{from,to:total});return true}
 /* TAKT-SEEK: restart the running preview at another point; strictly bound to the purple mask when clicking inside it, or play to file end when clicking outside / with no mask */
 seekToSec(sec){const t=this.transport;if(!this.audioNode||!t||!Number.isFinite(sec))return false;const sr=t.sampleRate||this.doc?.sampleRate||44100,total=t.sourceFrames||this.doc?.frames||0;if(total<=0)return false;const from=clamp(Math.round(sec*sr),0,Math.max(0,total-1));const sel=(this.activeWorkspace!=='scratch'&&this.doc?.selection&&this.doc.selection.end>this.doc.selection.start)?this.doc.selection:null;const insideMask=!!(sel&&from>=sel.start&&from<sel.end);const to=insideMask?((t.mode==='chain'&&t.endFrame>=sel.end)?Math.min(total,t.endFrame):Math.min(total,sel.end)):total;void this.preview(t.mode,{from,to});return true}
 /** Seamlessly hot-swaps running document playback at the current playhead when a spectral render finishes or A/B toggles. */
 refreshPlayingSpectralPreview(){
  const t=this.transport;
  if(!this.audioNode||!t||t.mode!=='document'||!this.audioContext)return false;
  const elapsed=Math.max(0,this.audioContext.currentTime-t.startAudioTime);
  const curFrame=clamp(Math.round(t.startFrame+elapsed*t.sampleRate),t.startFrame,Math.max(t.startFrame,t.endFrame-1));
  if(curFrame>=t.endFrame-Math.round(t.sampleRate*.03))return false;
  void this.preview('document',{from:curFrame,to:t.endFrame,silentStatus:true});
  return true;
 }
 ensureAudioContext(){
  const AC=root.AudioContext||root.webkitAudioContext;
  if(!AC)return null;
  const bufCfg=root.__xenWebAudioBuffer;
  // Wave Editor is offline/file audition, not a live instrument: always request a generous
  // playback buffer (>= 150 ms) and adopt any larger saved preset immediately on next Play.
  const cfgSec=Math.max(Number(bufCfg?.activeLatencySec)||0,Number(bufCfg?.latencySec)||0);
  const isElectron=root.__xenDesktopRuntime==='electron';
  const hint=isElectron||(Number.isFinite(cfgSec)&&cfgSec>0)?clamp(Math.max(.15,cfgSec),.15,.25):'playback';
  const tag=String(hint);
  if(this.audioContext&&this.audioContext.state!=='closed'&&this._audioContextLatencyTag===tag)return this.audioContext;
  if(this.audioContext&&!this.audioNode){
   const old=this.audioContext;
   this.audioContext=/** @type {any} */ (null);
   releaseWavePreview(this);
   try{old.close?.()?.catch?.(()=>{})}catch{}
  }
  if(!this.audioContext||this.audioContext.state==='closed'){
   try{/** There from the first playback on. @type {AudioContext} */ this.audioContext=new AC({latencyHint:hint})}catch{this.audioContext=new AC()}
   // The rack toggle routes the live web instrument. Wave audition plays
   // locally, including offline-rendered plug-in effects and comparisons.
   if(isElectron)this.audioContext.__xenSkipDesktopTap=true;
   this._audioContextLatencyTag=tag;
  }
  return this.audioContext;
 }
 async preview(mode,opts){let playTok=0;try{if(mode!=='chain'&&this.controller)this.abort('choice');this.stopAudio({keepContext:true});this.options.stopSourcePreview?.();playTok=++this.playToken;
   if(mode==='document'&&this.paint?.dirty&&!this.paint?.bypassPreview&&this.paint?.needsRender?.()){
    this._previewPreparing=true;
    this.syncPlayButtonUI();
    this.setStatus('Finishing spectral render before playback…');
    const spOk=await this.paint.ensureRendered();
    if(this.playToken!==playTok||!this.overlay)return;
    this._previewPreparing=false;
    this.syncPlayButtonUI();
    if(!spOk&&this.paint?.dirty){this.clearPlayheads();this.setStatus('Spectral render failed — could not play edited preview.');return}
   }
   const usingSpectral=mode==='document'&&!!this.paint?.hasPreview?.();
   const previewRev=usingSpectral?(this.paint.previewRevision?.()||0):0;
   let cs=(usingSpectral&&this.paint.previewChannels())||this.doc.channels,sr=this.doc.sampleRate,range=this.range();if(range.start===range.end){range=range.start>=this.doc.frames?{start:0,end:this.doc.frames}:{start:range.start,end:this.doc.frames}}if(mode==='chain'){
   const result=this.cachedRender()||await this.render();
   if(this.playToken!==playTok||!this.overlay)return;
   if(this.cachedRender()!==result)throw new DOMException('Selection changed while preparing preview.','AbortError');
   range=this.range();cs=result.channels;
   // The selection names the DRY target, not the end of its wet echo/reverb.
   // Preview all rendered tails without changing the persistent selection.
   const tailEnd=Math.max(range.end,...(result.metrics?.effects||[]).map(effect=>(effect.end??range.end)+(effect.tailFrames||0)));
   range={start:range.start,end:Math.min(result.frames,tailEnd)};
    } else if (mode === 'original') {
      cs = this.doc.original.channels;
      sr = this.doc.original.sampleRate || sr;
      range = {
        start: Math.min(range.start, cs[0].length - 1),
        end: Math.min(range.end, cs[0].length),
      };
    }
    if (opts && Number.isFinite(opts.from)) {
      this.options.previewCue?.clear?.();
      const total = cs[0].length;
      const from = clamp(Math.round(opts.from), 0, Math.max(0, total - 1));
      range = { start: from, end: clamp(Math.round(opts.to ?? range.end), from + 1, total) };
    } else {
      const cueSec = this.options.previewCue?.get?.();
      if (cueSec != null && Number.isFinite(cueSec)) {
        this.options.previewCue?.clear?.();
        const cueFrame = Math.round(cueSec * sr);
        if (cueFrame >= range.start && cueFrame < range.end - 1) {
          range = { start: cueFrame, end: range.end };
        }
      }
    }
    const wasCold = !this.audioContext || this.audioContext.state !== 'running';
    if (!this.ensureAudioContext()) throw new Error('AudioContext unavailable');
    await this.audioContext.resume();
    if (this.playToken !== playTok || !this.overlay) return;
    if (this.audioNode) {
      const prev = this.audioNode;
      const pg = this.audioGain;
      const psg = this.audioStopGain;
      this.audioNode = null;
      this.audioGain = null;
      this.audioStopGain = null;
      try { prev.onended = null; prev.stop(); } catch {}
      try { prev.disconnect(); } catch {}
      try { pg?.disconnect(); } catch {}
      try { psg?.disconnect(); } catch {}
    }
    const c0 = cs[0];
    const { node, buffer } = wavePreviewSource(this, cs, sr, previewRev, mode);
    const start = clamp(range.start / sr, 0, buffer.duration - 0.00001);
    const duration = Math.max(1 / sr, Math.min(range.end / sr, buffer.duration) - start);
    const isDesk = root.__xenDesktopRuntime === 'electron';
    const lead =
      wasCold || this.audioContext.currentTime < 0.05
        ? isDesk ? 0.055 : 0.025
        : isDesk ? 0.02 : 0.008;
    const t0 = this.audioContext.currentTime + lead;
    let gain = null;
    let stopGain = null;
    if (typeof this.audioContext.createGain === 'function') {
      gain = this.audioContext.createGain();
      stopGain = this.audioContext.createGain();
      stopGain.gain.value = 1;
      const fadeIn = Math.min(0.01, duration * 0.25);
      if (
        typeof gain.gain?.setValueAtTime === 'function' &&
        typeof gain.gain?.linearRampToValueAtTime === 'function'
      ) {
        gain.gain.value = 0;
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(1, t0 + fadeIn);
        if (duration > 0.024) {
          gain.gain.setValueAtTime(1, t0 + duration - 0.01);
          gain.gain.linearRampToValueAtTime(0, t0 + duration);
        }
      } else if (gain.gain) {
        gain.gain.value = 1;
      }
      const outDest =
        globalThis.__XenAudioSafety?.getSafeDestination?.(this.audioContext) ||
        this.audioContext.destination;
      node.connect(gain);
      gain.connect(stopGain);
      stopGain.connect(outDest);
    } else {
      node.connect(
        globalThis.__XenAudioSafety?.getSafeDestination?.(this.audioContext) ||
          this.audioContext.destination
      );
    }
    node.start(t0, start, duration);
    this.audioNode = node;
    this._activePreviewBuffer = buffer;
    /** @type {GainNode | null} */ this.audioGain = gain;
    /** @type {GainNode | null} */ this.audioStopGain = stopGain;
    this.startPlayhead(mode, range, sr, c0.length, t0);
    node.onended = () => {
      if (this.audioNode === node) {
        this.audioNode = null;
        this._activePreviewBuffer = null;
        this.audioGain = null;
        this.audioStopGain = null;
        try { gain?.disconnect(); } catch {}
        try { stopGain?.disconnect(); } catch {}
        this.clearPlayheads();
        this.setStatus('Preview finished.');
      }
    };
    if (!opts?.silentStatus) {
      const modeLabel =
        mode === 'original'
          ? 'A · Original'
          : mode === 'document'
            ? this.activeWorkspace === 'scratch'
              ? 'B · Scratchpad'
              : usingSpectral
                ? 'B · Spectral Preview (synced)'
                : this.paint?.dirty && this.paint?.bypassPreview
                  ? 'B · Original (Spectral A/B bypassed)'
                  : 'B · Edited Project'
            : 'Effect Chain';
      this.setStatus(
        `${modeLabel} · real ${cs.length}-channel preview (original floating-point level).`
      );
    }
  } catch (error) {
    if (this.playToken === playTok) {
      this._previewPreparing = false;
      this._activePreviewBuffer = null;
      this.clearPlayheads();
    }
    if (error.name !== 'AbortError') this.setStatus(error.message);
  } finally {
    if (this.playToken === playTok) this._previewPreparing = false;
  }
  }
  refreshRoundTripButton(){if(this.roundTripButton){const linked=!!globalThis.__XenMultitrackRoundTrip?.bound(this);
   this.roundTripButton.hidden=!linked;this.roundTripButton.style.display=linked?'':'none';
   if(this.roundTripLabel){this.roundTripLabel.textContent=linked?(globalThis.__XenMultitrackRoundTrip.status().label||'\u2702 Multitrack Clip'):'';this.roundTripLabel.hidden=!linked}}}
 workStateSignature(){
  if(!this.doc)return '';
  const mg=root.__XenMaterialGraph;
  const tailMode=this.tailSelect?.value||'extend';
  const fxSig=mg?.computeFxChainSignature?mg.computeFxChainSignature(this.nodes||[],!!this.bypass,tailMode):String(this.nodes?.length||0);
  const spSig=this.paint?.dirty?`${this.paint.session?.id||0}:${this.paint.session?.version||0}:${this.paint.session?.layers?.length||0}:${this.paint.bypassPreview?1:0}`:'clean';
  return `${this.doc.id}|${this.doc.revision}|${spSig}|${fxSig}`;
 }
 hasUnsavedWork(){
  if(!this.doc)return false;
  const dirty=!!(this.paint?.dirty||(this.nodes&&this.nodes.length)||(this.doc.history?.past?.length&&this.cleanRevision!==this.doc.revision));
  if(!dirty)return false;
  if(this._lastSentWorkSig&&this._lastSentWorkSig===this.workStateSignature())return false;
  return true;
 }
  async applyAndReturnToMultitrack(){const flow=globalThis.__XenMultitrackRoundTrip;
   if(!flow?.bound(this)){this.setStatus('This Wave document is not linked to a Multitrack clip.');return}
   const btn=this.roundTripButton;if(btn)btn.disabled=true;
   this.setStatus('Applying effects and returning to the original Multitrack clip…');
   try{const result=await flow.apply(this);this.setStatus('Clip '+result.clipId+' updated. Returning to Multitrack.');this.close();}
   catch(error){this.setStatus('Return failed: '+String(error?.message||error));}
   finally{if(btn)btn.disabled=false;this.refreshRoundTripButton()}}
 async sendToMultitrack(){
  const inbox=globalThis.__XenMultitrackInbox;
  if(!inbox){this.setStatus('Multitrack is not available in this build.');return false}
  if(!this.doc?.frames){this.setStatus('No audio to send.');return false}
  this.setStatus('Rendering non-destructive Material Graph for Multitrack…');
  try{
   const name=(this.activeWorkspace==='scratch'?'Scratchpad':(this.source?.label||'Wave Editor'));
   const out=await this.renderNonDestructiveOutput({fullRange:true});
   if(globalThis.__XenWaveContracts&&globalThis.__XenTs_units)globalThis.__XenTs_units.recordBoundaryShadow('wave.transfer.multitrack',globalThis.__XenWaveContracts.assertWaveChannelIntegrity(out.channels,/** @type {import('../ts/core/units').SampleCount} */ (out.frames)));
   /* MT-SONGPARTS-01: the song parts of the strip travel along (not for the scratchpad, not when the length was edited) */
   const songParts=this.activeWorkspace==='scratch'?null:(globalThis.__xenSongPartsExport?.(this.source?.sourceAsset,out.frames/this.doc.sampleRate)??null);
   const r=await inbox.send({channels:out.channels,sampleRate:out.sampleRate,name,origin:'wave-editor',songParts});
   let linkedLayers=0,linkedFx=0;
   if((out.hasSpectral||out.hasFx)&&out.recipeJson&&r?.entry?.id&&root.__XenMaterialStore?.saveMaterialLink){
    await root.__XenMaterialStore.saveMaterialLink({
     materialId:r.entry.id,
     name,
     layerCount:out.layerCount,
     activeLayerCount:out.activeLayerCount,
     fxCount:out.fxCount,
     sampleRate:this.doc.sampleRate,
     frames:this.doc.frames,
     C:this.doc.channels.length,
     recipeJson:out.recipeJson,
     sourceBlob:out.sourceBlob,
    });
    linkedLayers=out.layerCount;
    linkedFx=out.fxCount;
   }
   const linkParts=[];
   if(linkedLayers)linkParts.push(`${linkedLayers} spectral layer${linkedLayers===1?'':'s'}`);
   if(linkedFx)linkParts.push(`${linkedFx} Post-FX`);
   const linkNote=linkParts.length?' with '+linkParts.join(' + ')+' linked non-destructively':'';
   this._lastSentWorkSig=this.workStateSignature();
   this.setStatus('Sent full track to Multitrack as a new track'+linkNote+(songParts?' with its '+songParts.parts.length+' song parts':'')+(r.sourceBpm?' · '+r.sourceBpm+' BPM detected':' · original speed')+'. Open Room V to see it.'+(out.hasNonPortableFx?' Live VST/EQ stages were rendered in the audio (re-bake if changing plug-in state).':''));
   return true;
  }catch(error){
   this.setStatus('Send Full Track to Multitrack failed: '+error.message);
   throw error;
  }
 }
 async sendMaskToMultitrack(){
  const inbox=globalThis.__XenMultitrackInbox;
  if(!inbox){this.setStatus('Multitrack is not available in this build.');return false}
  const doc=this.activeWorkspace==='scratch'?this.projectContext?.doc:this.doc;
  if(!doc?.frames){this.setStatus('No audio to send.');return false}
  const start=clamp(Math.floor(doc.selection?.start??0),0,doc.frames),end=clamp(Math.ceil(doc.selection?.end??0),0,doc.frames);
  if(end<=start){this.setStatus('Select a purple mask range first to send only the mask to Multitrack.');return false}
  let srcChannels=doc.channels;
  let includedFx=false;
  if(this.activeWorkspace!=='scratch'){
   const out=await this.renderNonDestructiveOutput({fullRange:false});
   srcChannels=out.channels;
   includedFx=out.hasActiveFx;
  }
  const sr=doc.sampleRate||44100,avail=srcChannels[0]?.length||doc.frames,cEnd=Math.min(end,avail),frames=Math.max(1,cEnd-start),fade=Math.min(Math.round(sr*.003),frames>>2);
  const sliced=srcChannels.map(ch=>{
   const out=ch.slice(start,cEnd);
   if(start>0)for(let i=0;i<fade;i++)out[i]*=(i+.5)/fade;
   if(cEnd<avail)for(let i=0;i<fade;i++)out[frames-1-i]*=(i+.5)/fade;
   return out;
  });
  const baseTitle=String(this.options.sendBridge?.getTitle?.()||'').trim()||this.source?.label||'Wave Editor';
  const name=`${baseTitle} · Mask`;
  this.setStatus('Sending purple mask selection to Multitrack…');
  try{
   const r=await inbox.send({channels:sliced,sampleRate:sr,name,origin:'wave-editor-mask',songParts:null});
   this.setStatus(`Sent purple mask (${fmt(frames/sr,2)} s) to Multitrack`+(includedFx?' (with Post-FX)':'')+(r?.sourceBpm?' · '+r.sourceBpm+' BPM detected':'')+'. Open Room V to see it.');
   return true;
  }catch(error){
   this.setStatus('Send Mask to Multitrack failed: '+(error?.message||error));
   throw error;
  }
 }
 syncExportUI(/** @type {number | null} */ progressPct=null){
  const fmtVal=this.formatSelect?.value||viewPrefs.exportFormat||'float32';
  const isFlac=fmtVal==='flac16'||fmtVal==='flac24';
  const scopeVal=this.exportScopeSelect?.value||viewPrefs.exportScope||'full';
  const sel=this.doc?.selection,hasCrop=!!(this.doc&&sel&&sel.end>sel.start);
  if(this.exportScopeSelect){
   const cropOpt=/** @type {HTMLOptionElement | null} */ (this.exportScopeSelect.querySelector('option[value="crop"]'));
   if(cropOpt)cropOpt.disabled=!hasCrop&&scopeVal!=='crop';
   const sr=this.doc?.sampleRate||48000;
   this.exportScopeSelect.title=hasCrop
    ?`Export scope: Full (${fmt((this.doc?.frames||0)/sr,2)} s) or Crop (${fmt((sel.end-sel.start)/sr,2)} s selection)`
    :'Export scope: Full (select a purple range to enable Crop)';
  }
  if(this.exportButton){
   const baseLabel=isFlac?'FLAC':'WAV';
   const label=progressPct!=null?`${Math.round(progressPct)}%`:'';
   setIconButtonContent(this.exportButton,'download',label);
   this.exportButton.disabled=!!this._exportBusy||!this.doc?.frames;
   this.exportButton.dataset.format=isFlac?'flac':'wav';
   const scopeLabel=scopeVal==='crop'?'Crop (selection)':'Full';
   this.exportButton.setAttribute('aria-label',`Download ${scopeLabel} as ${baseLabel}`);
   this.exportButton.title=`Download ${scopeLabel} as ${fmtVal.toUpperCase()}`;
  }
 }
 async downloadWav(){
  if(this._exportBusy||!this.doc?.frames)return false;
  const format=this.formatSelect?.value||viewPrefs.exportFormat||'float32';
  const scope=this.exportScopeSelect?.value||viewPrefs.exportScope||'full';
  const isFlac=format==='flac16'||format==='flac24';
  const doc=this.doc,sr=doc.sampleRate||48000;
  let exportRange={start:0,end:doc.frames};
  if(scope==='crop'){
   const sel=doc.selection;
   if(!sel||sel.end<=sel.start){
    const msg='Crop export requires an active purple selection — select a range or switch to Full.';
    this.setStatus(msg);this.paint?.notice?.(msg,3400);
    return false;
   }
   exportRange={start:clamp(Math.round(sel.start),0,doc.frames-1),end:clamp(Math.round(sel.end),1,doc.frames)};
   if(exportRange.end<=exportRange.start){this.setStatus('Selected crop range is empty.');return false}
  }
  const baseName=(this.activeWorkspace==='scratch'?'XenSonar_Scratchpad':(this.source?.label||'XenSonar')).replace(/[^\p{L}\p{N}_.-]/gu,'_');
  const scopeTag=scope==='crop'?'_crop':'';
  const unbakedNote=(this.nodes.length||this.paint?.dirty)?' Unbaked FX/spectral edits were not included: use Apply / Bake first.':'';
  try{
   if(isFlac){
    const flacEnc=root.__XenFlacEncode;
    if(!flacEnc?.encodeChannels)throw Error('FLAC encoder is unavailable in this build.');
    const frames=exportRange.end-exportRange.start;
    if(frames<16)throw Error('FLAC export requires at least 16 samples.');
    const bits=format==='flac24'?24:16;
    const chans=doc.channels.map(ch=>ch.subarray(exportRange.start,exportRange.end));
    this._exportBusy=true;
    this.syncExportUI(0);
    this.setStatus(`Encoding ${scope==='crop'?'cropped':'full'} audio as lossless ${bits}-bit FLAC…`);
    const blob=await flacEnc.encodeChannels(chans,sr,/** @type {any} */ ({bitsPerSample:bits,onProgress:p=>this.syncExportUI(clamp(Math.round((p||0)*100),0,99))}));
    this.download(blob,`${baseName}_W01${scopeTag}_flac${bits}.flac`);
    this.setStatus(`Exported ${scope==='crop'?'cropped selection':'full audio'} (${fmt(frames/sr,2)} s) as ${bits}-bit FLAC.${unbakedNote}`);
    return true;
   }
   const data=core().encodeWav(doc,{format,dither:format==='pcm16',range:exportRange});
   const blob=data instanceof Blob?data:new Blob([data],{type:'audio/wav'});
   this.download(blob,`${baseName}_W01${scopeTag}_${format}.wav`);
   this.setStatus(`Exported ${scope==='crop'?'cropped selection':'full audio'} (${fmt((exportRange.end-exportRange.start)/sr,2)} s) as ${format} WAV.${unbakedNote}`);
   return true;
  }catch(error){
   const msg='Export failed: '+(error?.message||error);
   this.setStatus(msg);this.paint?.notice?.(msg,3600);
   return false;
  }finally{
   this._exportBusy=false;
   this.syncExportUI();
  }
 }
 download(/** @type {Blob} */ blob,name){const url=URL.createObjectURL(blob),a=$('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 /* MTW-03 Pitch / Time for the selection (or the whole file): the SAME offline pitch engine as the Material Track and Room IV (granular, windowed sinc, transient guard), so a
    material sounds the same wherever it is retuned. Pitch as a ratio or in cents (microtonal: any value); length as a factor, pitch kept. Order as in Room IV, so no band is lost:
    longer = lengthen by resampling first, then shift up; shorter = shift down first, then shorten by resampling. Resampling uses the browser's own decoder (the audio is declared
    at another sample rate and decoded at the project rate). One undoable edit; unselected audio stays bit-identical, the seams are blended over 5 ms. */
 async pitchTime(){if(!this.doc?.frames)return;if(this.warnUnappliedFx('Pitch / Time'))return;if(!await this.commitPendingSpectral('Pitch / Time'))return;const engine=root.__XenOfflinePCM,doc=this.doc,sr=doc.sampleRate;
  const p=parseInterval(this.pitchInput?.value,'pitch'),s=parseInterval(this.timeInput?.value,'time');
  if(!Number.isFinite(p)||!Number.isFinite(s)){this.setNotice('Pitch: a ratio (3/2, 7:4) or cents (50, -1200). Length: a factor (2, 0.5) or a ratio (3/2).');return}
  if(Math.abs(p-1)<1e-6&&Math.abs(s-1)<1e-6){this.setNotice('Pitch 0 cents and length × 1: nothing to do.');return}
  const useXS=(this.pitchEngine?.value||'xs')==='xs'&&!!root.__XenStretchAsync;
  if(useXS){if(s<.125||s>8||p<.25||p>4){this.setNotice('Out of range (XS Hybrid): length between ⅛ and 8, pitch between ¼ and 4.');return}}
  else if(s<.25||s>4||p<.25||p>4||p*s<.25||p*s>4){this.setNotice('Out of range: pitch and length each between ¼ and 4, and pitch × length between ¼ and 4 (two octaves of granular shift).');return}
  if(!useXS&&!engine?.render){this.setNotice('The pitch engine is not available in this build.');return}
  const {range,whole}=this.measureRange(),a=range.start,b=range.end,L=b-a;if(L<Math.round(.05*sr)){this.setNotice('Select at least 50 ms for Pitch / Time.');return}
  const picked=this.channel==='all'||doc.channels.length<2?doc.channels.map((_,i)=>i):[this.channel==='R'?1:0];
  if(Math.abs(s-1)>=1e-6&&picked.length!==doc.channels.length){this.setNotice('A new length applies to both channels: choose L+R first.');return}
  const PAD=Math.round(.3*sr),total=L+2*PAD,most=Math.max(total,Math.round(total*s));
  /* XS Hybrid keeps per channel the input, one band, the rest and the output (at length × pitch before the resampler) in memory */
  if(useXS){const per=total*(3+Math.max(1,s*p)+Math.max(1,s));if(per*picked.length>2.4e8){const sec=Math.floor(2.4e8/picked.length/(3+Math.max(1,s*p)+Math.max(1,s))/sr-.6);this.setNotice('XS Hybrid takes up to about '+sec+' s of '+(picked.length>1?'stereo':'one channel')+' at these factors in one pass: select a shorter range.');return}}
  else if(2*(2*most*picked.length*4)+1048576>48*1024*1024){const sec=Math.floor(47e6/(16*picked.length)/sr/Math.max(1,s)-.6);this.setNotice('Pitch / Time takes up to about '+sec+' s of '+(picked.length>1?'stereo':'one channel')+' at this length factor in one pass: select a shorter range.');return}
  const button=this.pitchButton;if(button)button.disabled=true;this.setNotice('Rendering pitch / time …');
  try{
   /* The engine renders cyclically and guards transients, so the piece gets a margin of 0.3 s on both sides that falls away afterwards: the real neighbouring audio, at the ends of
      the file the audio mirrored (a silent margin would look like a hard attack and switch the phase alignment off), fading out over its outer 0.12 s towards the cyclic seam. */
   const N=doc.frames,taper=Math.round(.12*sr),mirror=i=>{if(N<2)return 0;const period=2*(N-1);i%=period;if(i<0)i+=period;return i<N?i:period-i};
   let data=picked.map(c=>{const x=doc.channels[c],o=new Float32Array(total);o.set(x.subarray(a,b),PAD);for(let d=1;d<=PAD;d++){const w=d>PAD-taper?.5+.5*Math.cos(Math.PI*(d-(PAD-taper))/taper):1;o[PAD-d]=x[mirror(a-d)]*w;o[PAD+L-1+d]=x[mirror(b-1+d)]*w}return o});
   const resample=async chs=>{const want=Math.max(1,Math.round(chs[0].length*s)),fake=Math.round(sr/s),Offline=root.OfflineAudioContext||root.webkitOfflineAudioContext;
    const bytes=core().encodeWav({channels:chs,sampleRate:fake,frames:chs[0].length},{format:'float32'}),buf=await new Offline(chs.length,1,sr).decodeAudioData(bytes);
    return chs.map((_,i)=>{const d=buf.getChannelData(Math.min(i,buf.numberOfChannels-1)),o=new Float32Array(want);o.set(d.subarray(0,Math.min(want,d.length)));return o})};
   let attacks=-1,xsBackend='';
   const useFormant=!!this.pitchFormant?.checked;
   if(useXS){/* XS-STRETCH-02: one pass for length and pitch (STN + optional Formant Lock, Native C++ accelerated on Desktop). */
    const out=[];attacks=0;for(let i=0;i<data.length;i+=2){const r=await /** @type {NonNullable<typeof root.__XenStretchAsync>} */ (root.__XenStretchAsync)(data.slice(i,i+2),sr,{time:s,pitch:p,anchors:[PAD,PAD+L],formant:useFormant});out.push(...r.channels);attacks+=(r.onsets||[]).filter(o=>o.t>=PAD&&o.t<PAD+L).length;if(r.engine==='native-cpp')xsBackend=' Native C++'}
    data=out}
   const shift=useXS?1:p*s;if(!useXS&&s>1+1e-6)data=await resample(data);
   if(Math.abs(shift-1)>=1e-6){let r;for(let attempt=0;;attempt++){try{r=await engine.render({loop:true,rate:sr,sourceRate:sr,frames:data[0].length,pitch:shift,channels:data.map(c=>c.slice())});break}catch(e){if(attempt<8&&/capacity busy/i.test(String(e?.message||e))){await new Promise(ok=>setTimeout(ok,600));continue}throw e}}
    try{data=r.channels.map(c=>c.slice())}finally{r.release?.()}}
   if(!useXS&&s<1-1e-6)data=await resample(data);
   if(this.doc!==doc)throw Error('the audio changed while rendering; nothing was applied');
   const newLen=Math.max(1,Math.round(L*s)),off=Math.round(PAD*s),F=Math.min(Math.round(.005*sr),newLen>>2,L>>2);
   const channels=doc.channels.map((orig,c)=>{const k=picked.indexOf(c);if(k<0)return orig;const chData=data[k],chOff=Math.min(Math.max(0,off),Math.max(0,chData.length-newLen)),part=chData.subarray(chOff,Math.min(chData.length,chOff+newLen));const out=new Float32Array(doc.frames-L+newLen);out.set(orig.subarray(0,a));out.set(part,a);if(part.length<newLen){const hold=part.length?part[part.length-1]:0;out.fill(hold,a+part.length,a+newLen)}out.set(orig.subarray(b),a+newLen);
    if(a>0)for(let i=0;i<F;i++){const u=.5-.5*Math.cos(Math.PI*(i+.5)/F);out[a+i]=orig[a+i]*(1-u)+out[a+i]*u}
    if(b<doc.frames)for(let i=0;i<F;i++){const u=.5-.5*Math.cos(Math.PI*(i+.5)/F),at=a+newLen-F+i;out[at]=out[at]*(1-u)+orig[b-F+i]*u}
    return out});
   const edited=core().commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{start:a,end:a+newLen}},{label:'pitch / time'});
   const cents=1200*Math.log2(p),what=(Math.abs(p-1)>=1e-6?'pitch '+(cents>=0?'+':'')+fmt(cents,1)+' cents (× '+fmt(p,4)+')':'')+(Math.abs(p-1)>=1e-6&&Math.abs(s-1)>=1e-6?', ':'')+(Math.abs(s-1)>=1e-6?'length × '+fmt(s,4)+' ('+fmt(L/sr,2)+' → '+fmt(newLen/sr,2)+' s, pitch kept)':'');
   const how=useXS?' — XS-2 Hybrid'+xsBackend+(useFormant&&Math.abs(p-1)>=1e-6?', formant locked':'')+(attacks>0?', '+attacks+' attack'+(attacks===1?'':'s')+' kept':''):' — Granular';
   await this.publish(edited,'Pitch / Time: '+what+how);this.setNotice((whole?'Whole file: ':'Selection: ')+what+how+'. Undo brings the original back.')}
  catch(error){this.setNotice('Pitch / Time failed, nothing was changed: '+(error?.message||error))}
  finally{if(button)button.disabled=false}}
 /* a short visible line under the Pitch / Time controls (the editor status itself is for screen readers) */
 setNotice(text){this.setStatus(text);if(this.pitchNotice)this.pitchNotice.textContent=text}
 /* MTW-03: move the caret or both ends of the selection to the nearest zero crossing (within 5 ms), so that cuts, mutes and pastes do not click */
 snapZero(){const d=this.doc;if(!d?.frames)return;const win=Math.max(8,Math.round(d.sampleRate*.005)),chs=this.channel==='all'||d.channels.length<2?d.channels:[d.channels[this.channel==='R'?1:0]],sel=d.selection;
  const s=core().zeroCrossing(chs,sel.start,win),e=sel.end>sel.start?Math.max(s,core().zeroCrossing(chs,sel.end,win)):s;
  this.doc=core().setSelection(d,s,e);this.applySelection();this.refresh(false);this.setStatus(s===sel.start&&e===sel.end?'The selection already sits on zero crossings.':'Selection moved to zero crossings ('+(s-sel.start)+' / '+(e-sel.end)+' frames).')}
 /* MTW-01: what is measured. A caret without a range means the whole file. */
 buildDetailRepair(){
  const panel=$('details',{class:'xwe-detail-repair','data-xwe-detail-repair':'true'});
  const info=$('div',{class:'xwe-small','aria-live':'polite'},'Select a passage. Match its timing to the original, or choose Standalone.');
  const source=$('select',{'aria-label':'Repair reference'});
  for(const [id,title] of [['original','Original · same time'],['auto','Original · find passage'],['offset','Original · set start'],['none','Standalone']])source.append($('option',{value:id},title));
  const offset=$('input',{type:'number',step:.001,min:0,value:0,'aria-label':'Start in original (seconds)'});
  const position=$('label',{},'Original start (s)');position.append(offset);position.hidden=true;
  panel.append($('summary',{},'Detail Repair'),source,position);
  const presets=$('select',{'aria-label':'Repair starting point'});
  const recipes=[
   ['Balanced',60,35,50,0,0],
   ['Retune · keep overtones',70,15,25,15,0],
   ['Morph · recover attacks',40,20,70,50,0],
   ['Percussion · reduce smear',20,10,60,75,0],
   ['Dropouts only',0,0,0,0,100]
  ];
  for(const [i,[name]] of recipes.entries())presets.append($('option',{value:i},name));
  presets.append($('option',{value:'custom',disabled:''},'Custom'));
  panel.append(presets);
  const sliders={};
  for(const [key,name,value,tip] of [
   ['clarity','Clarity',60,'Reduce diffuse energy between spectral peaks. With a reference, act where the spectrum has become noisier.'],
   ['tone','Tone',35,'Approach the original balance across broad frequency bands while keeping edited pitches.'],
   ['attack','Transients',50,'Restore the original attack and decay contours, or lift attacks in Standalone mode.'],
   ['tails','De-smear',0,'Reduce pre-echo and tails in pauses near attacks that were clearly separated in the original.'],
   ['gaps','Dropouts',0,'Bridge digital silence up to 6 ms using matching nearby cycles from the edited sound.']
  ]){
   const row=$('label',{title:tip}),input=$('input',{type:'range',min:0,max:100,value,'aria-label':name}),val=$('span',{},value+'%');
   input.addEventListener('input',()=>{val.textContent=input.value+'%'});
   sliders[key]=input;row.append($('span',{},name),input,val);panel.append(row);
  }
  const listen=$('label',{class:'xwe-repair-listen',title:'Reduce the louder side of Preview / Before to the same selection RMS. Does not affect Difference or Apply.'});
  const match=$('input',{type:'checkbox'});listen.append(match,$('span',{},'Level-match A/B · preview only'));panel.append(listen);
  presets.addEventListener('input',()=>{
   const recipe=recipes[Number(presets.value)];if(!recipe)return;
   Object.values(sliders).forEach((input,i)=>{
    input.value=recipe[i+1];input.nextElementSibling.textContent=input.value+'%';
   });
  });
  const run=mode=>this.runDetailRepair(mode);
  const actions=$('div',{class:'xwe-edit-grid'});
  const preview=button('Preview',()=>run('play')),diff=button('Difference',()=>run('diff'),{title:'Listen to the repaired audio minus the current audio'});
  const compare=button('Before',()=>{const n=this.detailNode;if(n?.compareGrid){n.compareGrid(!n.originalActive);compare.setAttribute('aria-pressed',String(n.originalActive))}});
  compare.disabled=true;
  actions.append(preview,diff,compare,button('Apply repair',()=>run('apply'),{class:'xwe-primary'}));
  panel.append(actions,info);
  this.detailUI={source,offset,match,sliders,info,preview,diff,compare};
  panel.addEventListener('input',event=>{
   this.stopDetailRepair();
   if(event.target===match){info.textContent='Level matching '+(match.checked?'on':'off')+' for Preview / Before only.';return}
   if(/** @type {HTMLInputElement} */ (event.target).type==='range')presets.value='custom';
   this.detailCache=null;
   position.hidden=source.value!=='offset';
   sliders.tone.disabled=sliders.tails.disabled=source.value==='none';
   info.textContent=source.value==='auto'?'Select a distinctive phrase with several clear attacks. Check the matched time before applying.':
    source.value==='none'?'Uses the current audio only. Tone and De-smear require the original.':'The reference supplies timing and spectral balance. Align the start after cuts.';
  });
  panel.addEventListener('toggle',()=>{if(!panel.open){this.stopDetailRepair();this.detailCache=null}});
  return panel;
 }
 stopDetailRepair(){
  this.detailToken=(this.detailToken||0)+1;
  this.detailJob?.abort();this.detailJob=null;
  if(this.detailNode){this.paint?.softStopPreviewNode(this.detailNode);this.detailNode=null}
  const ui=this.detailUI;if(!ui)return;
  ui.preview.textContent='Preview';ui.diff.textContent='Difference';
  ui.compare.disabled=true;ui.compare.setAttribute('aria-pressed','false');
 }
 runCoreWorkerJob(body,payload,transferables,/** @type {AbortSignal} */ signal,progress,fallbackFn,workerErrorMsg){
  return new Promise((resolve,reject)=>{
   let handle=null;
   try{handle=this.paint?.spawnCoreWorker?.(body)||null}catch{handle=null}
   if(!handle){
    return root.setTimeout(()=>{
     if(signal.aborted)return reject(new DOMException('Canceled','AbortError'));
     try{resolve(fallbackFn())}catch(e){reject(e)}
    },0);
   }
   const worker=handle.worker;
   const cancel=()=>finish(null,new DOMException('Canceled','AbortError'));
   const finish=(result,error)=>{
    signal.removeEventListener('abort',cancel);handle.dispose();if(error)reject(error);else resolve(result);
   };
   signal.addEventListener('abort',cancel,{once:true});
   worker.onmessage=({data})=>{
    if(data.progress!=null)progress(data.progress);
    else finish(data,data.error?new Error(data.error):null);
   };
   worker.onerror=e=>finish(null,new Error(e.message||workerErrorMsg));
   try{worker.postMessage(payload,transferables)}catch(e){finish(null,e)}
  });
 }
 renderDetailRepair(payload,/** @type {AbortSignal} */ signal,progress){
  const api=root.__XenWaveRepairDSP;
  const body=api.workerSource()+`
   self.onmessage=e=>{
    try{
     const d=e.data;
     const r=self.__XenWaveRepairDSP.factory().renderDetail(d.data,d.ref,d.sr,d.settings,
       progress=>self.postMessage({progress}));
     self.postMessage(r,r.channels.map(ch=>ch.buffer));
    }catch(error){self.postMessage({error:error.message})}
   };`;
  return this.runCoreWorkerJob(
   body,payload,[...payload.data,...(payload.ref||[])].map(ch=>ch.buffer),signal,progress,
   ()=>api.renderDetail(payload.data,payload.ref,payload.sr,payload.settings,progress),
   'Repair worker failed.'
  );
 }
 async runDetailRepair(mode){
  const ui=this.detailUI,doc=this.doc;if(!ui||!doc)return;
  const show=text=>{ui.info.textContent=text;this.setStatus(text)};
  if(this.detailJob||this.detailNode&&this.detailMode===mode&&mode!=='apply'){
   this.stopDetailRepair();show('Stopped.');return;
  }
  if(this.paint?.dirty){show('Apply or clear pending spectral edits first.');return}
  const {start:a,end:b}=doc.selection,sr=doc.sampleRate,original=doc.original;
  if(b<=a){show('Select audio to repair.');return}
  const settings=/** @type {any} */ (Object.fromEntries(Object.entries(ui.sliders).map(([k,v])=>[k,Number(v.value)/100])));
  const gapsOnly=settings.gaps&&!settings.clarity&&!settings.attack&&!settings.tone&&!settings.tails;
  const linked=!gapsOnly&&ui.source.value!=='none';
  const manual=linked&&ui.source.value==='offset',auto=linked&&ui.source.value==='auto';
  const base=manual?Math.round(Number(ui.offset.value)*sr):a;
  if(linked&&(!original?.channels?.length||original.sampleRate!==sr)){
   show('No matching original sample rate. Choose Standalone.');return;
  }
  if(linked&&!auto&&!manual&&original.channels[0].length!==doc.frames){
   show('Duration changed. Choose Find passage, set the original start or choose Standalone.');return;
  }
  if(linked&&!auto&&(base<0||!Number.isFinite(base)||manual&&!ui.offset.value||base+b-a>original.channels[0].length)){
   show('The selected passage does not fit at this position in the original.');return;
  }
  settings.auto=auto;
  if(!settings.clarity&&!settings.attack&&!settings.gaps&&(!linked||!settings.tone&&!settings.tails)){
   show('Raise an active repair control first.');return;
  }
  const picked=this.channel==='all'||doc.channels.length===1?doc.channels.map((_,i)=>i):[this.channel==='R'?1:0];
  const key=JSON.stringify([doc.id,doc.revision,doc.audioStateId,a,b,picked,linked,base,settings]);
  this.stopAudio({keepContext:true});this.options.stopSourcePreview?.();
  const token=this.detailToken,controller=this.detailJob=new AbortController();
  this.detailMode=mode;ui.preview.textContent='Cancel';
  try{
   const before=picked.map(i=>doc.channels[i].subarray(a,b));
   let result=this.detailCache?.key===key?this.detailCache.result:null;
   if(!result){
    const ref=linked?original.channels.filter((_,i)=>picked.length===doc.channels.length||original.channels.length===1||picked.includes(i)).map(ch=>auto?ch.slice():ch.slice(base,base+b-a)):null;
    show(auto?'Finding passage in original…':'Analysing selection…');
    result=await this.renderDetailRepair({data:before.map(ch=>ch.slice()),ref,sr,settings},controller.signal,p=>show('Repairing '+Math.round(p*100)+'%'));
   }
   if(token!==this.detailToken)return;
   if(this.doc!==doc||this.paint?.dirty||doc.selection.start!==a||doc.selection.end!==b){show('Edit changed. Run repair again.');return}
   this.detailCache={key,result};
   const {match,levelDb,deltaDb,gaps}=result.stats;
   const location=match?'Original '+(match.start/sr).toFixed(3)+'–'+(match.end/sr).toFixed(3)+' s · similarity '+Math.round(match.confidence*100)+'%':
    linked?'Original at '+(base/sr).toFixed(3)+' s':'Standalone';
   const summary=location+' · '+gaps+' gaps bridged · '+(deltaDb==null?'no difference':'Δ RMS '+deltaDb.toFixed(1)+' dB relative to edit');
   if(mode==='apply'){
    const channels=doc.channels.slice();
    picked.forEach((c,j)=>{channels[c]=channels[c].slice();channels[c].set(result.channels[j],a)});
    const edited=core().commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{...doc.selection}},{label:'Detail Repair'});
    this.detailCache=null;
    if(edited===doc){show('No changes detected.');return}
    await this.publish(edited,'Detail Repair',{preserveChain:true,dirtyRange:{start:a,end:b}});
    show(summary+' · Applied. Undo restores the previous edit.');return;
   }
   let audio=mode==='diff'?result.channels.map((ch,c)=>ch.map((v,i)=>v-before[c][i])):result.channels;
   let comparison=mode==='play'?before:null;
   const matched=comparison&&ui.match.checked;
   if(matched){
    const scale=Math.pow(10,-Math.abs(levelDb)/20);
    const attenuate=chs=>chs.map(ch=>ch.map(v=>v*scale));
    if(levelDb>0)audio=attenuate(audio);else comparison=attenuate(comparison);
   }
   const node=await this.paint.playPreviewBuffer(audio,sr,n=>{if(n===this.detailNode)this.stopDetailRepair()},comparison);
   if(token!==this.detailToken){if(node)this.paint.softStopPreviewNode(node);return}
   if(!node)throw Error('Playback unavailable.');
   this.detailNode=node;ui.compare.disabled=!node.compareGrid;
   ui.preview.textContent='Preview';(mode==='diff'?ui.diff:ui.preview).textContent='Stop';
   show(summary+(mode==='diff'?' · Difference only':matched?' · RMS matched':' · Before compares the current edit.'));
  }catch(e){if(token===this.detailToken)show('Repair failed: '+e.message)}
  finally{if(this.detailJob===controller){this.detailJob=null;if(!this.detailNode)ui.preview.textContent='Preview'}}
 }
 /* WAVE-STRUCTURE-01/03 · Extract Structure & Cross-Breed (Dedicated Blueprint DNA Slot + Playable Top Ribbon + Live Interactive Map) */
 getActiveStructureBlueprint(){
  const api=root.__XenWaveStructureDSP,own=this.structureBlueprint;
  if(own&&own.frames>0&&own.channels?.length){
   if(!own.profile&&api?.extractBlueprintProfile){
    own.profile=api.extractBlueprintProfile(own.channels,own.sampleRate||this.doc?.sampleRate||48000,48);
   }
   return own;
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
