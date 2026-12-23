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
  const fullSec=Number(st?.sourceSec)>0?Number(st.sourceSec):(pdoc?.frames?pdoc.frames/(pdoc.sampleRate||44100):0);
  const hasMask=full?fullSec>0:m.hasMask&&m.durationSec>0,lenSec=full?fullSec:m.durationSec,what=full?'track':'mask';
  for(const b of r.scopeBtns)b.setAttribute('aria-pressed',String(b.dataset.xweSendScope===(full?'full':'mask')));
  r.rangeEl.textContent=full?(fullSec>0?`Full track · ${fmt(fullSec,2)} s`:'No audio loaded'):(hasMask?`Purple mask · ${fmt(m.startSec,2)} s → ${fmt(m.endSec,2)} s (${fmt(m.durationSec,2)} s)`:'No purple mask range selected');
  if(document.activeElement!==r.nameInput&&st&&typeof st.title==='string'&&r.nameInput.value!==st.title)r.nameInput.value=st.title;
  r.nameInput.disabled=!hasSource;
  if(st?.placeholder)r.nameInput.placeholder=st.placeholder;
  r.unbakedBanner.hidden=!(this.paint?.dirty||this.nodes?.length);
  const caps=st?.capabilities||{};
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
   this.audioContext=null;
   releaseWavePreview(this);
   try{old.close?.()?.catch?.(()=>{})}catch{}
  }
  if(!this.audioContext||this.audioContext.state==='closed'){
   try{this.audioContext=new AC({latencyHint:hint})}catch{this.audioContext=new AC()}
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
    this.audioGain = gain;
    this.audioStopGain = stopGain;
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
 syncExportUI(progressPct=null){
  const fmtVal=this.formatSelect?.value||viewPrefs.exportFormat||'float32';
  const isFlac=fmtVal==='flac16'||fmtVal==='flac24';
  const scopeVal=this.exportScopeSelect?.value||viewPrefs.exportScope||'full';
  const sel=this.doc?.selection,hasCrop=!!(this.doc&&sel&&sel.end>sel.start);
  if(this.exportScopeSelect){
   const cropOpt=this.exportScopeSelect.querySelector('option[value="crop"]');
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
    const blob=await flacEnc.encodeChannels(chans,sr,{bitsPerSample:bits,onProgress:p=>this.syncExportUI(clamp(Math.round((p||0)*100),0,99))});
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
 download(blob,name){const url=URL.createObjectURL(blob),a=$('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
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
    const out=[];attacks=0;for(let i=0;i<data.length;i+=2){const r=await root.__XenStretchAsync(data.slice(i,i+2),sr,{time:s,pitch:p,anchors:[PAD,PAD+L],formant:useFormant});out.push(...r.channels);attacks+=(r.onsets||[]).filter(o=>o.t>=PAD&&o.t<PAD+L).length;if(r.engine==='native-cpp')xsBackend=' Native C++'}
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
   if(event.target.type==='range')presets.value='custom';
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
 runCoreWorkerJob(body,payload,transferables,signal,progress,fallbackFn,workerErrorMsg){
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
 renderDetailRepair(payload,signal,progress){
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
  const settings=Object.fromEntries(Object.entries(ui.sliders).map(([k,v])=>[k,Number(v.value)/100]));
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
  rootEl.append(topRow,deckRow,expression,stage,fineDrawer);

  this.structureRibbonUI={
   root:rootEl,readExpression,original,fields,dnaZone,capBtn,capsule,spark,dnaMeta,clipBtn,clearBtn,swapBtn,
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
  if(!r||!ui||this.paint?.tool!=='structure')return;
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
  for(const b of r.routeBtns)b.setAttribute('aria-pressed',String(!r.original.checked&&b.dataset.xweStrRoute===route));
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
  const expression=this.structureRibbonUI?.readExpression?.();
  if(!expression?.original&&ui.route.value!=='arrange'&&(b-a>maxFrames||activeBp.frames/(activeBp.sampleRate||sr)>90)){
   show('Select passages up to 90 s for Structure Transfer.');return;
  }
  const gridLock=ui.route.value!=='arrange'&&ui.grid.value==='live';
  if(!expression?.original&&ui.route.value!=='spectral'&&!ui.seed.disabled&&!ui.seed.checkValidity()){show('Choose a variation from 1 to 999999.');return}
  const timingMap=this.structureLayout(),bars=timingMap.starts.length;

  const gridSnap=gridLock?root.__XenLiveGrid?.snapshot?.()||null:null;
  const opts={
   route:ui.route.value,expression,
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
     blueprint:activeBp.channels.map(ch=>ch.slice()),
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
   const summary=(st.deltaDb==null?'Unchanged':expression?.original?'Expression':opts.route==='arrange'?'Arrange':opts.mode)+' · '+detail+((expression?.melody||expression?.bends)&&st.expression?' · '+st.voicedPercent+'% voiced':'')+gridNote+(st.swapped?' · A↔B swapped':'')+(st.deltaDb==null?' · unchanged':' · Δ '+st.deltaDb.toFixed(1)+' dB');
   if(action==='apply'){
    const channels=doc.channels.slice();
    picked.forEach((c,j)=>{channels[c]=channels[c].slice();channels[c].set(result.channels[j],a)});
    const edited=core().commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{start:a,end:b}},{label:'Structure Transfer'});
    this.structureCache=null;
    if(edited===doc){show('No changes detected.');return}
    await this.publish(edited,'Structure Transfer ('+opts.mode+')',{preserveChain:true,dirtyRange:{start:a,end:b}});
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
