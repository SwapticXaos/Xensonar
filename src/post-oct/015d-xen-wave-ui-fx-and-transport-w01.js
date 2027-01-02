/*
 * Wave Editor UI (Part 2/3) — Dialog Shell, Viewport/Range Controls, Offline FX Chain & VSync Playheads
 * Sequential class-body slice inside `js-015d-xen-chunk-wave-editor-ui` (`source-manifest.json`).
 * Zone: COLD (studio dialog UI) + WARM (VSync playhead glide).
 */
 open({silent=false,persist=true}={}){
  if(!this.doc)return;
  this.cancelAutoOpen();
  this.closeMenu();
  if(this.overlay){
   if(persist&&!viewPrefs.editorOpen){viewPrefs.editorOpen=true;saveViewPrefs()}
   this.invalidatePlayheadGeo?.();
   if(this.paint)this.paint._ovGeo=null;
   if(!silent)this.dialog.querySelector('button')?.focus({preventScroll:true});
   return;
  }
  const region=this.options.detailCanvas.closest('[data-material-intake-gateway="true"]')||document;
  const host=region.querySelector('[data-xwe-inline-slot="true"]');
  if(!host){this.setEnabled(false);this.setStatus('Wave Editor mount point not found next to the material timeline.');return}
  /* WAVE-LAZY-01: Spectral Paint (474 KB) stays uncompiled until the Wave Editor actually opens. */
  if(!root.__XenSpectralPaint&&typeof root.__XenLazyLoader?.loadChunk==='function'){
   try{root.__XenLazyLoader.loadChunk('wave-spaint')}catch(error){console.warn('[Wave Editor W01] spectral paint chunk failed:',error)}
  }
  if(persist&&!viewPrefs.editorOpen){viewPrefs.editorOpen=true;saveViewPrefs()}
  this.setEnabled(true);
  /** @type {Element | null} */ this.previousFocus=silent?null:document.activeElement;
  /** @type {HTMLDivElement | null} */ this.overlay=$('div',{class:'xwe-inline','data-xwe-editor':'open'});
  /** There while `overlay` is there. @type {HTMLElement} */ this.dialog=$('section',{class:'xwe-dialog',role:'region','aria-label':'XenSonar Stereo Wave Editor'});
  this.overlay.append(this.dialog);host.append(this.overlay);
  this.build();globalThis.__XenForgeRawGain?.setMode('gain',this);this.refresh();
  root.dispatchEvent(new CustomEvent('xensonar:wave-editor-visibility',{detail:{open:true}}));
  if(!silent)this.dialog.querySelector('button')?.focus({preventScroll:true});
 }
 close({persist=true}={}){
  this.cancelAutoOpen();
  if(persist&&viewPrefs.editorOpen){viewPrefs.editorOpen=false;saveViewPrefs()}
  if(globalThis.__XenMultitrackRoundTrip?.bound(this)){globalThis.__XenMultitrackRoundTrip.cancel('Wave Editor closed without applying the linked Multitrack edit.');window.dispatchEvent(new CustomEvent('xensonar:multitrack:roundtrip-navigate',{detail:{room:'MULTITRACK'}}));}
   this.goldenMoveArmed=false;this.goldenGesture=null;this.goldenSnapshot=null;root.__XenWaveGoldenFx?.stop();this.hideGoldenInsertEdge();this.stopBluePan();this.stopRangeStep();this.clearP5Warning();this.abort();this.tonalAbort?.abort();this.stopAudio();releaseWavePreview(this);this.cancelEditGesture?.();this.closeSendPopover();this.closeMixPane();
  const wasOpen=!!this.overlay;
  if(this.activeWorkspace==='scratch')this.changeWorkspace('project');
  this.paint?.unmount();this.toolbarObserver?.disconnect();this.toolbarObserver=null;this.scratchResizeObserver?.disconnect();this.scratchResizeObserver=null;if(this.scratchResizeFrame){root.cancelAnimationFrame?.(this.scratchResizeFrame);this.scratchResizeFrame=0}this.overlay?.remove();this.overlay=null;this.dialog=/** @type {any} */ (null);this.goldenMoveGroup=null;this.viewGroup=null;this.viewProfileSelect=null;this.rangeControls=null;this.rangeGroup=null;this.rangeIcon=null;this.rangeUnitToggle=null;this.rangeEndUnitToggle=null;this.rangeExpandGroup=null;for(const canvas of [this.options.overviewCanvas,this.options.detailCanvas,this.meterCanvas])if(canvas)delete canvas.dataset.xweHoverHit;this.hoverChannelLabel=null;
  if(wasOpen)root.dispatchEvent(new CustomEvent('xensonar:wave-editor-visibility',{detail:{open:false}}));
  if(wasOpen){globalThis.__XenForgeRawGain?.setMode('volume');this.setEnabled(false);/** @type {HTMLElement | null} */ (this.previousFocus)?.focus?.({preventScroll:true})}
 }

 closeMixPane(){this.mixPopover?.remove();this.mixPopover=null}
 // Mix Paste has no independent target snapshot: the Wave Editor document and
 // channel owner remain authoritative while the popup is open.
 syncMixPaneTarget(){
  const pane=this.mixPopover,doc=this.doc;
  if(!pane||!doc)return;
  const selected=doc.channels.length===1?'all':this.channel;
  for(const input of /** @type {NodeListOf<HTMLInputElement>} */ (pane.querySelectorAll('[data-xwe-mix-channel]'))){
   const ch=input.dataset.xweMixChannel;
   input.disabled=doc.channels.length===1?ch==='R':selected!=='all'&&selected!==ch;
  }
  const target=pane.querySelector('[data-xwe-mix-target]');
  if(target){
   const {start,end}=doc.selection;
   const lane=doc.channels.length===1?'Mono':selected==='all'?'L+R':selected;
   const location=start===end?`caret at frame ${start}`:`selection ${start}–${end}`;
   const label=`Target: ${lane} · ${location} · ${fmt(start/doc.sampleRate,6)} s`;
   if(target.textContent!==label)target.textContent=label;
  }
 }
 async openMixPane(){
  if(!this.doc)return;
  if(this.warnUnappliedFx('Mix Paste'))return;
  if(!await this.commitPendingSpectral('Mix Paste'))return;
  if(!this.overlay){this.open();if(!this.overlay)return}
  this.closeMixPane();
  if(!clipboard){this.setStatus('Mix Paste: copy audio first.');return}
  const pane=$('div',{class:'xwe-mix-popup',role:'dialog','aria-label':'Mix Paste – Stereo','data-xwe-mix-dialog':'true'});
  /** @type {HTMLDivElement | null} */ this.mixPopover=pane;
  pane.append($('h3',{},'Mix Paste · Added Audio'),$('p',{class:'xwe-small'},'7% added = 0.07× the clipboard signal. Existing audio stays at 100% unless you change it below.'));
  // Accessible confirmation of the live editor target; never an error or lock.
  pane.append($('p',{class:'xwe-small','data-xwe-mix-target':'true'}));
  const fields=$('div',{class:'xwe-mix-fields'}),values=this.mixPrefs||{existingL:100,insertL:100,existingR:100,insertR:100};
  const inputs={};
  for(const [key,label,ch] of [['insertL','Added audio L (%)','L'],['insertR','Added audio R (%)','R'],['existingL','Existing audio L (%)','L'],['existingR','Existing audio R (%)','R']]){
   const row=$('label',{class:'xwe-mix-field'},label);
   const input=$('input',{type:'number',min:0,max:400,step:1,'aria-label':label,'data-xwe-mix-channel':ch});
   input.value=String(values[key]);
   row.append(input);fields.append(row);inputs[key]=input;
  }
  const linkRow=$('label',{class:'xwe-mix-link'},'Link added L/R levels');
  const link=$('input',{type:'checkbox','aria-label':'Link added L/R levels'});
  link.checked=this.mixLinkChannels!==false;
  linkRow.prepend(link);
  link.addEventListener('change',()=>{
   if(!link.checked)return;
   const from=this.channel==='R'?'insertR':'insertL',to=from==='insertR'?'insertL':'insertR';
   inputs[to].value=inputs[from].value;
  });
  for(const [which,other] of [['insertL','insertR'],['insertR','insertL']]){
   inputs[which].addEventListener('input',()=>{if(link.checked)inputs[other].value=inputs[which].value});
  }
  pane.append(fields,linkRow);
  const actions=$('div',{class:'xwe-mix-actions'});
  actions.append(button('Cancel',()=>this.closeMixPane()),button('Mix',()=>{
   const next={};
   for(const [key,input] of Object.entries(inputs)){
    const n=Number(input.value);
    if(!Number.isFinite(n)||n<0||n>400){input.focus();this.setStatus('Mix Paste: enter percentages from 0 to 400.');return}
    next[key]=n;
   }
   this.mixPrefs=next;this.mixLinkChannels=link.checked;this.closeMixPane();
   this.runEdit('mix',{existingGainPerChannel:[next.existingL/100,next.existingR/100],insertGainPerChannel:[next.insertL/100,next.insertR/100]});
  },{class:'xwe-primary'}));
  pane.append(actions);this.dialog.append(pane);
  this.syncMixPaneTarget();
  const btn=this.dialog.querySelector('[data-xwe-mix-trigger]');
  const rect=btn?.getBoundingClientRect()||this.dialog.getBoundingClientRect(),box=pane.getBoundingClientRect();
  pane.style.left=clamp(rect.left,8,Math.max(8,innerWidth-box.width-8))+'px';
  pane.style.top=clamp(rect.bottom+5,8,Math.max(8,innerHeight-box.height-8))+'px';
  inputs.existingL?.focus({preventScroll:true});
 }

 build(){const dialog=this.dialog;dialog.replaceChildren();const head=$('header',{class:'xwe-head'}),headMain=$('div',{class:'xwe-head-main'}),title=$('div',{class:'xwe-title-with-channels'});title.append($('h2',{},'Wave Editor'));
 /** @type {HTMLButtonElement} */ this.channelConvertButton=button(this.doc?.channels?.length===1?'Mono':'Stereo',()=>{
  if(this.doc?.channels.length===1)void this.runEdit('toStereo');
 },{'data-xwe-mono-stereo-toggle':'true','aria-label':this.doc?.channels?.length===1?'Convert Mono to Stereo':'Stereo source',title:'Mono: click to convert to stereo · Stereo: source already has two channels'});
 title.append(this.channelConvertButton);
 /** @type {HTMLOutputElement} */ this.statusElement=$('output',{class:'xwe-status xwe-sr-only','aria-live':'polite'},this.status);
 /** @type {HTMLProgressElement} */ this.progressElement=$('progress',{class:'xwe-progress',max:1});
 /** @type {HTMLSpanElement} */ this.computeMessage=$('span',{class:'xwe-compute-message'},'Processing…');
 /** @type {HTMLButtonElement} */ this.computeCancel=button('×',()=>{this.abort('manual');this.setStatus('Processing interrupted.')},{'aria-label':'Cancel long-running process',title:'Cancel this long-running job only',class:'xwe-compute-cancel',hidden:true});
 /** @type {HTMLDivElement} */ this.computeStrip=$('div',{class:'xwe-compute-strip','data-xwe-compute-status':'true',hidden:true});
 this.computeStrip.append(this.computeMessage,this.progressElement,this.computeCancel);
 /* Row 1 left-to-right: Title · Undo/Redo (inseparable) · Stopwatch Time & Frame Range (right-aligned) | Right dock: Play/Loop · Send */
 const undoRedoPair=$('div',{class:'xwe-undo-redo-pair',role:'group','aria-label':'Undo and Redo'});
 /** @type {HTMLButtonElement} */ this.undoApplyButton=button('',()=>this.undoDocument(),{'aria-label':'Undo',title:'Undo last step in exact order: 1) open spectral brush strokes, 2) purple mask / bar changes, 3) committed audio & baked effect steps · Ctrl+Z · Right-click: set the number of undo steps (fewer = less memory)',class:'xwe-apply-undo'});
 setIconButtonContent(this.undoApplyButton,'undoFire','Undo');
 /** @type {HTMLButtonElement} */ this.redoButton=button('',()=>this.runEdit('redo'),{'data-xwe-document-redo':'true','aria-label':'Redo',class:'xwe-apply-redo',title:'Redo last undone spectral stroke or committed audio step · Ctrl+Shift+Z · Right-click: set the number of undo steps (fewer = less memory)'});
 setIconButtonContent(this.redoButton,'redoGlow','Redo');
 undoRedoPair.append(this.undoApplyButton,this.redoButton);
 undoRedoPair.addEventListener('contextmenu',e=>this.undoStepsMenu(e)); // on the pair: a disabled button gets no events of its own
 const rangeGroup=this.buildRangeStrip();
 headMain.append(title,undoRedoPair,rangeGroup);
 const headActions=$('div',{class:'xwe-head-actions'});
 /* WAVE-TRANSPORT-01: Play (once) and Loop (continuous) share one right-click-switchable transport button; right-click toggles mode without moving hand. */
 /** @type {HTMLButtonElement} */ this.playButton=button('',()=>this.togglePlayTransport(),{class:'xwe-btn-play','data-xwe-transport-button':'true','data-play-mode':this.playMode,'aria-label':'Play Audio','aria-pressed':'false'});
 this.playButton.addEventListener('contextmenu',e=>this.togglePlayMode(e));
 /** @type {HTMLButtonElement} */ this.loopButton=this.playButton;
 this.syncPlayButtonUI();
 /* WAVE-SEND-01: Send opens a clean Mask Selection distribution popover right in the Wave Editor header (excludes Extract Timbre, which has its own DNA Extract tool). */
 /** @type {HTMLButtonElement} */ this.sendButton=button('',()=>this.toggleSendPopover(),{class:'xwe-btn-send','data-xwe-send-trigger':'true','aria-label':'Send Mask Selection','aria-haspopup':'dialog','aria-expanded':'false',title:'Send the purple mask selection to rooms, sample/donor libraries, Multitrack, or Spectral Forge Carrier'});
 setIconButtonContent(this.sendButton,'send','Send');
 headActions.append(this.playButton,this.sendButton);
 head.append(headMain,headActions,this.statusElement,this.computeStrip);dialog.append(head);
 /* Row 2 left-to-right: Channels · View/Cursor/Snap · A/B & Fused WAV Download | Right dock: Preview FX (under Play) · Apply / Bake (under Loop) */
 const tool=$('div',{class:'xwe-toolbar'}),toolMain=$('div',{class:'xwe-toolbar-main'});
 /** @type {HTMLDivElement} */ this.channelModes=$('div',{class:'xwe-channel-modes',role:'group','aria-label':'Channel Selection'});
 for(const [value,label] of [['L','L'],['R','R'],['all','L+R']])this.channelModes.append(button(label,()=>this.setChannel(value),{'data-xwe-channel-mode':value,'aria-pressed':String(this.channel===value),title:value==='all'?'Edit Both Channels':`Edit Channel ${value}`}));
 if(this.doc.channels.length>1)toolMain.append(this.channelModes);
 const navGroup=$('div',{class:'xwe-tool-group xwe-tool-group-nav'});
 const snapZeroBtn=button('',()=>this.snapZero(),{class:'xwe-btn-snap-zero','data-xwe-snap-zero':'true',title:'Move the caret or both ends of the selection to the nearest zero crossing (within 5 ms): cuts, mutes and pastes then do not click · Z'});
 setIconButtonContent(snapZeroBtn,'snapZero','Snap Zero');
 const goldenGroup=$('div',{class:'xwe-golden-move-group',role:'group','aria-label':'Golden Move Mode','data-xwe-golden-move-group':'true','data-armed':String(!!this.goldenMoveArmed)});
 const goldenArmBtn=button('Golden Move',()=>this.toggleGoldenMoveFromButton(),{class:'xwe-gm-arm','data-xwe-golden-move-arm':'true','aria-pressed':String(!!this.goldenMoveArmed),title:'Arm or cancel Golden Move (or double-click the purple mask top border / Taktometer)'});
 const gmMixBtn=button('Mix Paste',()=>this.setGoldenMoveMode('mix'),{class:'xwe-gm-btn','data-xwe-golden-move-mode':'mix','aria-pressed':String(this.goldenMoveMode==='mix'),title:'Golden Move: Mix Paste — cuts the selection and mixes it into the target position'});
 const gmInsLBtn=button('',()=>this.setGoldenMoveMode('insert-left'),{class:'xwe-gm-btn','data-xwe-golden-move-mode':'insert-left','aria-pressed':String(this.goldenMoveMode==='insert-left'),'aria-label':'Insert at left mask edge',title:'Golden Move: ↓ Insert — moves the selection and inserts it at the pulsing LEFT border of the golden mask'});
 setIconButtonContent(gmInsLBtn,'goldenInsertLeft','Insert');
 const gmInsRBtn=button('',()=>this.setGoldenMoveMode('insert-right'),{class:'xwe-gm-btn','data-xwe-golden-move-mode':'insert-right','aria-pressed':String(this.goldenMoveMode==='insert-right'),'aria-label':'Insert at right mask edge',title:'Golden Move: Insert ↓ — moves the selection and inserts it at the pulsing RIGHT border of the golden mask'});
 setIconButtonContent(gmInsRBtn,'goldenInsertRight','Insert',true);
 goldenGroup.append(goldenArmBtn,gmMixBtn,gmInsLBtn,gmInsRBtn);
 this.goldenMoveGroup=goldenGroup;
 const viewGroup=$('div',{class:'xwe-view-group',role:'group','aria-label':'Waveform view','data-xwe-view-group':'true'});
 /* WAVE-SPEC: icon buttons (a waveform / a little spectrogram with overtone lines) + profile select; the palette shows as a strip inside the select */
 const waveViewBtn=iconButton('viewWave',()=>this.setViewMode('wave'),{class:'xwe-view-btn','data-xwe-view-mode':'wave','aria-pressed':String(viewPrefs.mode==='wave'),'aria-label':'Wave view',title:'Wave view: amplitude over time'});
 const specViewBtn=iconButton('viewSpectrum',()=>this.setViewMode('spectral'),{class:'xwe-view-btn','data-xwe-view-mode':'spectral','aria-pressed':String(viewPrefs.mode==='spectral'),'aria-label':'Spectrum view',title:'Spectrum view (spectrogram): frequency over time on a log scale (30 Hz – 20 kHz), brightness = level. Overtones show as horizontal lines, noise as haze, attacks as vertical streaks.'});
 this.viewProfileSelect=$('select',{class:'xwe-view-profile','aria-label':'Colour profile','data-xwe-view-profile':'true',onchange:()=>this.setViewProfile(this.viewProfileSelect.value)});
 viewGroup.append(waveViewBtn,specViewBtn,this.viewProfileSelect);
 /** @type {HTMLDivElement | null} */ this.viewGroup=viewGroup;this.syncViewUI();
 navGroup.append(this.buildBlueViewControls(),button('← Start',()=>this.setCursor(this.doc.selection.start),{title:'Cursor ← Start'}),button('End →',()=>this.setCursor(this.doc.selection.end),{title:'Cursor → End'}),iconButton('zoomSelection',()=>{if(this.doc.selection.start===this.doc.selection.end){this.setStatus('Select an audio range before zooming.');return}this.setEditorViewport(this.doc.selection.start,this.doc.selection.end)},{class:'xwe-btn-zoom-sel','aria-label':'Zoom to Selection',title:'Zoom to Selection: fit the purple mask into the view'}),iconButton('fullView',()=>this.setEditorViewport(0,this.doc.frames),{class:'xwe-btn-full-view','aria-label':'Full View',title:'Full View: show the whole waveform'}),snapZeroBtn,goldenGroup);
 toolMain.append(navGroup);
 const utilGroup=$('div',{class:'xwe-tool-group xwe-tool-group-util'});
 const abOrig=button('A · Original',()=>this.preview('original'),{class:'xwe-btn-ab',title:'Audition the unmodified original audio as loaded (before all spectral & audio edits)'});
 /** @type {HTMLButtonElement} */ this.previewTargetButton=button('B · Project',()=>this.preview('document'),{class:'xwe-btn-ab',title:'Audition the current project audio including any live open spectral paint strokes'});
 const exportGroup=$('div',{class:'xwe-export-group',role:'group','aria-label':'Download Audio (WAV / FLAC)','data-xwe-export-group':'true'});
 /** @type {HTMLSelectElement} */ this.formatSelect=$('select',{'aria-label':'Export Format',class:'xwe-format-select','data-xwe-export-format':'true'});
 this.formatSelect.append(
  $('option',{value:'float32'},'WAV 32f'),
  $('option',{value:'pcm24'},'WAV 24'),
  $('option',{value:'pcm16'},'WAV 16'),
  $('option',{value:'flac24'},'FLAC 24'),
  $('option',{value:'flac16'},'FLAC 16')
 );
 this.formatSelect.value=viewPrefs.exportFormat||'float32';
 this.formatSelect.title='Export format: lossless WAV (32-bit float, 24-bit PCM, 16-bit PCM with TPDF dither) or lossless FLAC (24-bit / 16-bit)';
 this.formatSelect.addEventListener('change',()=>{viewPrefs.exportFormat=this.formatSelect.value;saveViewPrefs();this.syncExportUI()});
 /** @type {HTMLSelectElement} */ this.exportScopeSelect=$('select',{'aria-label':'Export Scope',class:'xwe-scope-select','data-xwe-export-scope':'true'});
 this.exportScopeSelect.append($('option',{value:'full'},'Full'),$('option',{value:'crop'},'Crop'));
 this.exportScopeSelect.value=viewPrefs.exportScope||'full';
 this.exportScopeSelect.addEventListener('change',()=>{viewPrefs.exportScope=this.exportScopeSelect.value;saveViewPrefs();this.syncExportUI()});
 const wavExport=button('',()=>void this.downloadWav(),{class:'xwe-btn-export','data-xwe-export-btn':'true','aria-label':'Download Audio',title:'Download edited audio as WAV or FLAC'});
 /** @type {HTMLButtonElement} */ this.exportButton=wavExport;
 exportGroup.append(this.formatSelect,this.exportScopeSelect,wavExport);
 this.syncExportUI();
 utilGroup.append(abOrig,this.previewTargetButton,exportGroup);
 /* WAVE-SPEC-04: view switch + A/B/WAV are ONE unit at the right end: wide editor = same row as the navigation; narrow = both move together into the next row, right-aligned */
 const endGroup=$('div',{class:'xwe-toolbar-end','data-xwe-toolbar-end':'true'});endGroup.append(viewGroup,utilGroup);
 toolMain.append(endGroup);
 /* One line: the end group sits at the right end. Wrapped: it starts at the LEFT edge under the channel buttons and reaches the right edge of
    Golden Move — view switch left, A/B/WAV exactly under Golden Move … Insert ↓ (Golden Move at least as wide as A/B/WAV). */
 this.toolbarObserver?.disconnect();
 const markWrap=()=>{
  endGroup.style.width='';goldenGroup.style.minWidth='';
  const wrapped=endGroup.offsetTop>navGroup.offsetTop+4;
  if(endGroup.dataset.wrapped!==String(wrapped))endGroup.dataset.wrapped=String(wrapped);
  if(!wrapped)return;
  const uw=Math.ceil(utilGroup.getBoundingClientRect().width);if(uw>goldenGroup.getBoundingClientRect().width)goldenGroup.style.minWidth=uw+'px';
  const span=Math.round(goldenGroup.getBoundingClientRect().right-endGroup.getBoundingClientRect().left);if(span>endGroup.scrollWidth)endGroup.style.width=span+'px';
 };
 if(root.ResizeObserver&&toolMain&&(typeof Element==='undefined'||toolMain instanceof Element)){/** @type {ResizeObserver | null} */ this.toolbarObserver=new ResizeObserver(markWrap);this.toolbarObserver.observe(toolMain)}root.requestAnimationFrame?.(markWrap);
 const fxActions=$('div',{class:'xwe-fx-actions'});
 /** @type {HTMLButtonElement} */ this.previewButton=button('▶ Preview FX',()=>this.preview('chain'),{class:'xwe-btn-preview',title:'Non-destructive audition of the Offline Effect Chain across the purple selection mask (does not modify audio)'});
 /** @type {HTMLButtonElement} */ this.applyButton=button('Apply / Bake',()=>this.applyChain(),{class:'xwe-primary xwe-btn-apply',title:'Bake the Offline Effect Chain permanently across the purple selection mask into the project audio (one undoable step)'});
 fxActions.append(this.previewButton,this.applyButton);
 tool.append(toolMain,fxActions);dialog.append(tool);
 /* SPECTRAL-PAINT: tools in the Loop Mask header slot, parameters between Taktometer and editor */
 /** @type {import('../ts/wave/editorAndPaint').SpectralPaintHandle | null} */
 this.paint??=root.__XenSpectralPaint?.create(this)||null;this.paint?.mount();

 const body=$('div',{class:'xwe-body'}),edits=$('div',{class:'xwe-panel','data-xwe-edit-panel':'true'});edits.append($('h3',{},'Edit Audio'));const grid=$('div',{class:'xwe-edit-grid'});for(const key of ['copy','cut','insert','overwrite','mix','delete','trim','split','silence','reverse','invert','normalize','dcRemove'])grid.append(chromaticButton(key,this.operationLabel(key),()=>key==='mix'?this.openMixPane():this.runEdit(key),key==='mix'?{'data-xwe-mix-trigger':'true'}:{}));grid.append(chromaticButton('envelope','Envelope',()=>this.openVolumeEnvelope(),{title:'Draw a gain envelope with the original XenSonar Morph/Paint tool.'}));grid.append(chromaticButton('mix','Extract Structure',()=>this.openStructurePanel(),{'data-xwe-structure-trigger':'true',title:'Extract Structure & Cross-Breed: transfer rhythm, slices, harmony, or psychedelic halo from the copied clipboard passage onto the current selection.'}));edits.append(grid);edits.append(this.buildStructureTransfer());
 edits.append($('div',{class:'xwe-subhead'},'Level & Silence'));
 /** @type {HTMLInputElement} */ this.gainInput=this.field(edits,'Gain dB','number',0,{step:.5,min:-96,max:36});edits.append(chromaticButton('gain','Apply Gain',()=>this.runEdit('gain')));/** @type {HTMLInputElement} */ this.silenceInput=this.field(edits,'Silence duration (seconds)','number',1,{step:.1,min:.001,max:3600});edits.append(chromaticButton('insertSilence','Insert Silence',()=>this.runEdit('insertSilence')));
 this.lufsInput=this.field(edits,'Loudness target (LUFS)','number',this.lufsInput?.value||-14,{step:.5,min:-70,max:-5,title:'Programme loudness target after ITU-R BS.1770 / EBU R128. Typical: -14 streaming, -16 podcasts, -23 broadcast (EBU R128). The true peak is kept at or below -1 dBTP.','data-xwe-lufs-target':'true'});{const b=chromaticButton('normalize','Normalize Loudness',()=>this.normalizeLoudness(),{title:'Measure the selection (or the whole file when nothing is selected) and bring it to the loudness target with one gain step. Undo works as for every edit.'});b.setAttribute('data-xwe-chromatic-action','loudness');edits.append(b)}
 /* WAVE-REPAIR-01: peak target, fades with curves, silence tools, channels, restoration */
 this.peakInput=this.field(edits,'Peak target (dBFS)','number',this.peakInput?.value||-1,{step:.1,min:-60,max:0,'data-xwe-peak-target':'true',title:'Target of "Normalize Peak" (the loudest sample of the selection lands exactly here).'});
 edits.append($('div',{class:'xwe-subhead'},'Fades'));
 /** @type {HTMLSelectElement} */ this.fadeCurve=$('select',{'aria-label':'Fade curve','data-xwe-fade-curve':'true'});for(const [v,l] of [['linear','Linear'],['equalPower','Equal power (crossfade-safe)'],['sCurve','S-curve (smooth)'],['exponential','Exponential (slow start / fast end)'],['logarithmic','Logarithmic (fast start)']])this.fadeCurve.append($('option',{value:v},l));
 {const row=$('label',{class:'xwe-field'},'Curve');row.append(this.fadeCurve);edits.append(row)}
 {const g=$('div',{class:'xwe-edit-grid'});for(const key of ['fadeIn','fadeOut']){const b=chromaticButton('envelope',this.operationLabel(key),()=>this.runEdit(key),{title:key==='fadeIn'?'Fade the selection in from silence with the chosen curve.':'Fade the selection out to silence with the chosen curve.'});b.setAttribute('data-xwe-chromatic-action',key);g.append(b)}edits.append(g)}
 edits.append($('div',{class:'xwe-subhead'},'Silence Tools'));
 this.silenceThreshold=this.field(edits,'Silence below (dBFS)','number',this.silenceThreshold?.value||-50,{step:1,min:-120,max:-6,'data-xwe-silence-threshold':'true'});
 this.silenceMinMs=this.field(edits,'Shortest gap to strip (ms)','number',this.silenceMinMs?.value||400,{step:10,min:5,max:60000,'data-xwe-silence-min':'true'});
 {const g=$('div',{class:'xwe-edit-grid'});
  const t=chromaticButton('trim',this.operationLabel('trimSilence'),()=>this.runEdit('trimSilence'),{title:'Cut the silence before the first and after the last sound (selection, or the whole file with no selection). 20 ms stay. One undo step.'});t.setAttribute('data-xwe-chromatic-action','trimSilence');
  const st=chromaticButton('delete',this.operationLabel('stripSilence'),()=>this.runEdit('stripSilence'),{title:'Remove every silent gap longer than the shortest gap (selection, or the whole file): pauses, breaths between takes, dead air. 20 ms stay on both sides, 3 ms fades at the joins. One undo step.'});st.setAttribute('data-xwe-chromatic-action','stripSilence');
  g.append(t,st);edits.append(g)}
 edits.append($('div',{class:'xwe-subhead'},'Channels'));
 {const g=$('div',{class:'xwe-edit-grid'});for(const key of ['swapChannels','toMono','toStereo']){const b=chromaticButton('invert',this.operationLabel(key),()=>this.runEdit(key));b.setAttribute('data-xwe-chromatic-action',key);g.append(b)}edits.append(g)}
 edits.append($('div',{class:'xwe-subhead'},'Restoration & Repair'));
 {const g=$('div',{class:'xwe-edit-grid','data-xwe-repair-grid':'true'});
  for(const [type,label,tip] of [['declick','De-Click','Clicks, pops, vinyl crackle'],['declip','De-Clip','Rebuild clipped peaks'],['denoise','Noise Reduction','Hiss, fan, room noise'],['dehum','De-Hum','50 / 60 Hz hum and buzz'],['deess','De-Esser','Sharp S sounds']]){const b=chromaticButton('dcRemove',label,()=>{this.addNode(type)},{title:tip+' · adds the effect to the Offline Effect Chain on the selection; Preview FX, then Apply / Bake.'});b.setAttribute('data-xwe-chromatic-action','repair-'+type);g.append(b)}
  const learn=chromaticButton('analyze','Learn Noise Profile',()=>this.learnNoiseProfile(),{title:'Select a moment that is only noise (no voice, no music), then press: Noise Reduction will remove exactly this noise.','data-xwe-learn-noise':'true'});learn.setAttribute('data-xwe-chromatic-action','learnNoise');g.append(learn);
  edits.append(g)}
 edits.append(this.buildDetailRepair());
 /** @type {HTMLParagraphElement} */ this.noiseNotice=$('p',{class:'xwe-small','data-xwe-noise-notice':'true','aria-live':'polite'},this.noiseProfile?'Noise profile learned ('+fmt(this.noiseProfile.frames/this.noiseProfile.sampleRate,2)+' s).':'');edits.append(this.noiseNotice);
 edits.append($('div',{class:'xwe-subhead'},'Pitch & Time'));
 this.pitchInput=this.field(edits,'Pitch (ratio or cents)','text',this.pitchInput?.value||'0',{'data-xwe-pitch':'true',title:'Retune the selection (or the whole file) without changing its length. A frequency ratio (3/2, 7:4, 81/80) or cents (50, -1200, 386.3). Between ¼ and 4.'});
 this.timeInput=this.field(edits,'Length × (factor or ratio)','text',this.timeInput?.value||'1',{'data-xwe-time':'true',title:'Make the selection (or the whole file) longer or shorter without changing its pitch. 2 = twice as long, 0.5 = half, 3/2 = one and a half. XS Hybrid: between ⅛ and 8; Granular: between ¼ and 4.'});
 {const row=$('label',{class:'xwe-field'},'Pitch / Time engine');const prev=this.pitchEngine?.value||'xs';/** @type {HTMLSelectElement} */ this.pitchEngine=$('select',{'aria-label':'Pitch / Time engine','data-xwe-pitch-engine':'true',title:'XS Hybrid (XS-2): 4-band multi-resolution STN (tonal + noise + transient) phase vocoder, sample-accurate attacks, stereo IPD preserved. Length ⅛–8, pitch ¼–4. Granular: classic engine (¼–4).'});
 this.pitchEngine.append($('option',{value:'xs'},'XS-2 Hybrid (STN + attacks)'),$('option',{value:'granular'},'Granular (classic)'));this.pitchEngine.value=prev;row.append(this.pitchEngine);edits.append(row)}
 {const row=$('label',{class:'xwe-check',title:'Preserve vocal & instrument formants when shifting pitch (XS-2 Hybrid only): prevents chipmunk / monster timbre.'});const prev=!!this.pitchFormant?.checked;/** @type {HTMLInputElement} */ this.pitchFormant=$('input',{type:'checkbox','data-xwe-pitch-formant':'true'});this.pitchFormant.checked=prev;row.append(this.pitchFormant,' Formant Lock (preserve timbre)');edits.append(row)}
 /** @type {HTMLButtonElement} */ this.pitchButton=chromaticButton('reverse','Apply Pitch / Time',()=>this.pitchTime(),{title:'Render with the chosen engine (XS-2 Hybrid by default; Granular = classic engine). One undoable edit.'});this.pitchButton.setAttribute('data-xwe-chromatic-action','pitchtime');edits.append(this.pitchButton);
 /* KEY-GRID-01/02/03: Live Room Harmony Grid now lives directly in the Spectral Tools row & top context bar under the Wave (015d-xen-wave-spaint-w01.js) */
 /** @type {HTMLParagraphElement} */ this.pitchNotice=$('p',{class:'xwe-small','data-xwe-pitch-notice':'true','aria-live':'polite'},'');edits.append(this.pitchNotice);
 edits.append($('div',{class:'xwe-subhead'},'Analysis'));
 edits.append(chromaticButton('analyze','Analyze Selection',()=>this.analyze()));/** @type {HTMLDivElement} */ this.analysisElement=$('div',{class:'xwe-analysis xwe-hidden'});edits.append(this.analysisElement);
 /** @type {HTMLButtonElement} */ this.tonalButton=chromaticButton('analyze','Analyse Tempo · Root · Scale',()=>this.analyseTonal(),{'data-xwe-tonal-analysis':'true',title:'Tempo (BPM), root in Hz, tuning system (12-EDO, 19-EDO, just, Bohlen–Pierce …) and scale of the purple selection, each with an accuracy estimate. With no selection (caret only) the whole file; at most the first 2 minutes. Reads only: nothing is changed.'});this.tonalButton.setAttribute('data-xwe-chromatic-action','tonal-analysis');edits.append(this.tonalButton);/** @type {HTMLDivElement} */ this.tonalElement=$('div',{class:'xwe-tonal xwe-hidden','data-xwe-tonal-result':'true','aria-live':'polite'});edits.append(this.tonalElement);
 const shortcutHint=$('div',{class:'xwe-shortcuts-hint'});
 shortcutHint.innerHTML='<span><kbd>Click</kbd> Caret</span><span><kbd>Drag</kbd> Select</span><span><kbd>Ctrl+C/X/V</kbd> Edit</span><span><kbd>Z</kbd> Snap Zero</span><span><kbd>Enter</kbd> Play / Loop</span><span><kbd>Space</kbd> Hold: Lane Lock</span>';
 edits.append(shortcutHint);body.append(edits);
 const fx=$('div',{class:'xwe-panel xwe-fx-layout','data-xwe-fx-focus':this.fxFocus});/** @type {HTMLDivElement} */ this.fxLayout=fx;
 const fxHeader=$('div',{class:'xwe-fx-header','data-xwe-fx-header':'true'});
 fxHeader.append($('h3',{},'Offline Effect Chain'));
 // W21: native per-effect Morph button is the sole focus control.
 this.morphFocusButton=null;
 fx.append(fxHeader);
 const fxControls = $("div", { class: "xwe-fx-controls" });
 const add = $("div", { class: "xwe-toolbar xwe-fx-add-bar", style: "padding:0 0 9px;border:0" });
 /** @type {HTMLSelectElement} */ this.fxSelect = $("select", { "aria-label": "Add effect" });
 for (const effect of selectableEffects())
   this.fxSelect.append($("option", { value: effect.type }, displayEffect(effect)));
 add.append(
   this.fxSelect,
   button("+ Effect", () => this.addNode(this.fxSelect.value), { class: "xwe-btn-add-fx" }),
   button("Live-Room EQ · Offline", () => this.addOfflineEQ(), {
     class: "xwe-btn-eq",
     "aria-label": "Live-Room EQ · Offline",
     title: "Process offline PCM with the existing Live-Room EQ"
   })
 );
 if (root.__XenDesktop?.wavePlugin)
   add.append(
     button("+ VST3 / LV2 / AU", () => this.addVstPlugin(), {
       class: "xwe-btn-eq xwe-btn-vst",
       "data-xwe-add-vst": "true",
       "aria-label": "Add native VST3 / LV2 / AU plug-in",
       title:
         "Add a native VST3, LV2 or AudioUnit effect plug-in to the Offline Effect Chain (also works with Spectral FX-Brush)"
     })
   );
 this.bypassInput = $("input", {
   type: "checkbox",
   onchange: () => {
     this.bypass = this.bypassInput.checked;
     this.invalidate();
   }
 });
 const bypass = $("label", { class: "xwe-bypass-toggle" }, "Bypass Chain ");
 bypass.append(this.bypassInput);
 add.append(bypass);
 fxControls.append(add);
 /** @type {HTMLDivElement} */ this.chainElement = $("div", { class: "xwe-chain" });
 fxControls.append(this.chainElement);
 /** @type {HTMLDivElement} */ this.parametersElement = $("div", { class: "xwe-parameters" });
 fxControls.append(this.parametersElement);
 const laneHead = $("div", { class: "xwe-lane-head" });
 /** @type {HTMLDivElement} */ this.laneHead = laneHead;
 this.laneSelect=$('select',{'aria-label':'Automation Parameter',onchange:()=>{this.activeParam=this.laneSelect.value;this.modGestureBase=null;this.syncParamLaneHighlights();this.syncModStrip();this.requestMorphRefresh()}});
 this.interpolation=$('select',{'aria-label':'Interpolation',onchange:()=>{const lane=this.activeLane();if(lane){lane.interpolation=this.interpolation.value;this.invalidate();this.requestMorphRefresh()}}});
 this.interpolation.append($('option',{value:'linear'},'Linear'),$('option',{value:'hold'},'Steps'));
 this.modStripOpen=true;
 this.modGestureBase=null;
 /** @type {HTMLButtonElement} */ this.modToggleBtn=button('Parameter Mod',()=>this.toggleModStrip(),{class:'xwe-mod-toggle','data-xwe-mod-toggle':'true','aria-pressed':'true',title:'Modulate the selected effect parameter from Audio Envelope, Spectral Brightness, Synced LFO, or the SpectralForge Carrier contour'});
 laneHead.append(this.laneSelect,this.interpolation,
  button('Copy Curve',()=>{laneClipboard=this.activeLane()?JSON.parse(JSON.stringify(this.activeLane())):null;this.setStatus('Automation curve copied.')}),
  button('Paste Curve',()=>this.lanePaste()),
  this.modToggleBtn);
 /** @type {HTMLDivElement} */ this.modStrip=this.buildModStrip();
 /** @type {HTMLDivElement} */ this.morphArea=$('div',{class:'xwe-morph-area','data-xwe-morph-area':'true'});this.morphArea.append(laneHead,this.modStrip);
 this.morphArea.addEventListener('click',event=>{
  if(this.fxFocus==='morph'||/** @type {HTMLElement} */ (event.target).closest('button,input,select,textarea,.xwe-morph-mount,.xwe-offline-eq-host'))return;
  this.setFxFocus('morph');
 });
 /** @type {HTMLDivElement} */ this.nativeMorphHost=$('div',{class:'xwe-morph-mount','data-xwe-morph-host':'true'});
 this.nativeMorphHost.addEventListener('click',event=>{
  const target=/** @type {HTMLElement | null} */ (event.target);
  if(target?.nodeType===1&&target.matches?.('div.font-semibold.text-pink-100')&&/· Morph\s*$/.test(target.textContent||''))this.setFxFocus('morph');
 });
 this.morphArea.append(this.nativeMorphHost);
 /** @type {HTMLDivElement} */ this.offlineEQHost=$('div',{class:'xwe-offline-eq-host','data-xwe-offline-eq-host':'true'});
 this.morphArea.append(this.offlineEQHost);
 /** @type {HTMLDivElement} */ this.curveHint=$('div',{class:'xwe-hint xwe-small'},'XenSonar Morph tools directly control the selected effect parameter.');
 this.morphArea.append(this.curveHint);fxControls.append(this.morphArea);fx.append(fxControls);

 /** @type {HTMLElement} */ this.scratchRoot=$('section',{class:'xwe-scratchpad','data-xwe-scratchpad':'true','data-active':String(this.activeWorkspace==='scratch'),'data-has-audio':String(!!this.scratchContext)});
 const scratchHeader=$('div',{class:'xwe-scratch-head'});
 /** @type {HTMLButtonElement} */ this.scratchFocusButton=button('Audio Scratchpad',()=>{
  if(this.scratchContext&&this.activeWorkspace!=='scratch')this.changeWorkspace('scratch');
  this.setFxFocus('scratch');
 },{'aria-label':'Audio Scratchpad','aria-pressed':String(this.fxFocus==='scratch'),class:'xwe-fx-focus-button xwe-scratch-focus-button',title:'Expand the Audio Scratchpad and fold Frequency Morph'});
 scratchHeader.append(this.scratchFocusButton);
 /** @type {HTMLSpanElement} */ this.scratchModeLabel=$('span',{class:'xwe-scratch-active'},'Editing: '+(this.activeWorkspace==='scratch'?'Scratchpad':'Project'));
 /** @type {HTMLSpanElement} */ this.scratchInfo=$('span',{class:'xwe-scratch-info'},'Empty');
 scratchHeader.prepend(this.scratchModeLabel,this.scratchInfo);
 const scratchWorkspace=$('div',{class:'xwe-scratch-workspace'});
 const scratchActions=$('div',{class:'xwe-scratch-actions'});
 /** @type {HTMLButtonElement} */ this.scratchFromStampBtn=button('Stamp → Pad',()=>this.paint?.sendStampToScratchpad?.(),{class:'xwe-scratch-stamp-btn','data-xwe-scratch-from-stamp':'true','aria-label':'Load unwarped Stamp motif into Scratchpad',title:'Load the active Stamp motif (unwarped) into the Audio Scratchpad to soft-erase edges, morph, paint, or apply FX'});
 /** @type {HTMLButtonElement} */ this.scratchToStampBtn=button('Pad → Stamp',()=>void this.paint?.captureStampFromScratchpad?.(),{class:'xwe-scratch-stamp-btn xwe-scratch-stamp-out','data-xwe-scratch-to-stamp':'true','aria-label':'Use edited Scratchpad audio as Stamp motif',title:'Bake Scratchpad edits and load back as the active Stamp motif (keeps persistent Perspective warp separate & active)'});
 scratchActions.append(
  this.scratchFromStampBtn,
  this.scratchToStampBtn,
  button('Copy',()=>this.copyFromScratchpad(),{'aria-label':'Copy',title:'Copy selected scratch audio; select entire pad when no range exists'}),
  button('Paste',()=>void this.pasteToScratchpad(),{'aria-label':'Paste',title:'Paste shared clipboard into scratch (preserves Stereo/Mono; replaces Stamp or entire pad when no sub-range is selected)'}),
  button('Reverse',()=>this.scratchAction('reverse'),{'aria-label':'Reverse',title:'Reverse audio · selected range, or entire pad'}),
  button('Fade In',()=>this.scratchAction('fadeIn'),{'aria-label':'Fade In',title:'Fade from silence · selected range, or entire pad'}),
  button('Fade Out',()=>this.scratchAction('fadeOut'),{'aria-label':'Fade Out',title:'Fade to silence · selected range, or entire pad'})
 );
 /** @type {HTMLCanvasElement} */ this.scratchCanvas=$('canvas',{width:480,height:220,'aria-label':'Scratchpad waveform & spectral canvas · use any Spectral Paint tool, left-click to select, right-click for editing and effects','data-xwe-scratch-wave':'true'});
 canvasOwners.set(this.scratchCanvas,this);
 this.paint?.bindScratchCanvas?.(this.scratchCanvas);
 this.scratchCanvas.addEventListener('pointerdown',e=>this.beginScratchPointer(e),true);
 this.scratchCanvas.addEventListener('contextmenu',e=>this.contextMenu(e));
 this.scratchCanvas.addEventListener('pointermove',e=>this.onScratchPointerMove(e));
 this.scratchResizeObserver?.disconnect();
 this.scratchResizeObserver=null;
 if(root.ResizeObserver){
  const scheduleScratchResize=()=>{
   if(this.scratchResizeFrame)return;
   this.scratchResizeFrame=root.requestAnimationFrame?.(()=>{this.scratchResizeFrame=0;if(this.syncScratchCanvasSize())this.drawScratchpad()})||0;
  };
  /** @type {ResizeObserver | null} */ this.scratchResizeObserver=new ResizeObserver(scheduleScratchResize);
  if(this.scratchCanvas&&(typeof Element==='undefined'||this.scratchCanvas instanceof Element))this.scratchResizeObserver.observe(this.scratchCanvas);
 }
 scratchWorkspace.append(scratchActions,this.scratchCanvas);
 this.syncScratchStampUI();
 fxHeader.append(scratchHeader);
 this.scratchRoot.append(scratchWorkspace);
 fx.append(this.scratchRoot);
 /** @type {HTMLSelectElement} */ this.tailSelect = $("select", { "aria-label": "Effect Tail", onchange: () => this.invalidate() });
 for (const [v, l] of [
   ["extend", "Tail · Overlay and extend project if needed (default)"],
   ["overlay", "Tail · Overlay existing project, truncate at its end"],
   ["truncate", "Tail · Truncate at selection end (intentional)"]
 ])
   this.tailSelect.append($("option", { value: v }, l));
 const tail = $("div", { class: "xwe-field" });
 tail.append($("label", {}, "Delay / Reverb"), this.tailSelect);
 this.tailSelect.style.maxWidth = "260px";
 fx.append(tail);
 const presets = $("div", { class: "xwe-toolbar", style: "padding:8px 0;border:0" });
 presets.append(
   button("Save Chain", () => this.savePreset()),
   button("Load Chain", () => this.loadPreset())
 );
 /** @type {HTMLInputElement} */ this.presetInput = $("input", {
   type: "file",
   accept: ".json,application/json",
   class: "xwe-hidden",
   onchange: (e) => this.readPreset(e.target.files[0])
 });
 presets.append(
   this.presetInput,
   button("Save Project", () => this.saveProject()),
   button("Load Project", () => this.projectInput.click())
 );
 /** @type {HTMLInputElement} */ this.projectInput = $("input", {
   type: "file",
   accept: ".xwe,application/x-xensonar-wave-project",
   class: "xwe-hidden",
   onchange: (e) => this.readProject(e.target.files[0])
 });
 presets.append(
   this.projectInput
 ); /* SEND-MT-01: the former bottom-right “Send Full Track to Multitrack” button lives in the top Send menu now (Send to Multitrack · Mask | Full Track). */
  /** @type {HTMLButtonElement} */ this.roundTripButton=button('✓ Apply & Return to Multitrack',()=>this.applyAndReturnToMultitrack(),{class:'xwe-primary','data-xwe-apply-return':'true',title:'Bake pending FX, then replace ONLY the selected originating Multitrack clip at the same start position.'});
  const handoffActions=$('div',{class:'xwe-roundtrip-actions',style:'display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;padding:6px 0'});
  /** @type {HTMLSpanElement} */ this.roundTripLabel=$('span',{class:'xwe-roundtrip-label','data-xwe-roundtrip-label':'true',style:'margin-right:auto;align-self:center;font-size:12px;opacity:.85'});handoffActions.append(this.roundTripLabel,this.roundTripButton);fx.style.position='relative';fx.append(presets,handoffActions);this.refreshRoundTripButton();body.append(fx);dialog.append(body);
}
 field(/** @type {HTMLDivElement} */ parent,/** @type {string} */ label,/** @type {string} */ type,value,attrs={}){const row=$('label',{class:'xwe-field'},label),input=$('input',{type,'aria-label':label,...attrs});if(type==='checkbox')input.checked=value;else input.value=value;row.append(input);parent.append(row);return input}
 refresh(rebuild=true,redrawScratch=true){if(!this.overlay)return;if(redrawScratch)this.drawScratchpad();
  if(this.channelConvertButton){const mono=this.doc?.channels?.length===1;this.channelConvertButton.textContent=mono?'Mono':'Stereo';this.channelConvertButton.disabled=!mono;this.channelConvertButton.setAttribute('aria-label',mono?'Convert Mono to Stereo':'Stereo source');this.channelConvertButton.title=mono?'Click to convert Mono to Stereo (copy channel; preserve amplitude; Undo supported)':'Already stereo (two original or edited channels)';}
 this.channelModes?.querySelectorAll('[data-xwe-channel-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweChannelMode===this.channel)));if(this.undoApplyButton)this.undoApplyButton.disabled=!this.canUndoDocument();if(this.redoButton)this.redoButton.disabled=!(this.paint?.redoStack?.length||this.doc?.history?.future?.length);this.syncRangeInputs();if(rebuild){this.drawChain();this.drawParameters();this.requestMorphRefresh()}this.syncMixPaneTarget();this.syncStructureClipboard?.();this.syncSendPopover();this.syncExportUI?.();this.setStatus(this.status);this.scheduleFxLayout();this.paint?.requestDraw?.()}
 applySelection(){
  this.syncFxTargetsToSelection();
  const selection=this.doc.selection;
  if(selection.start===selection.end){this.options.onViewChange?.();return}
  if(this.activeWorkspace==='scratch'){this.drawScratchpad();return}
  const update={fineLoopRange:{startSec:selection.start/this.doc.sampleRate,durationSec:(selection.end-selection.start)/this.doc.sampleRate},detailViewport:{startSec:this.doc.viewport.start/this.doc.sampleRate,durationSec:(this.doc.viewport.end-this.doc.viewport.start)/this.doc.sampleRate}};
  // Only a real range may update the pre-existing donor selection.
  this.pendingOutgoingRange={...update.fineLoopRange};
  this.options.onSelection?.(update);
  if(this.selectionGestureActive){
   const node=this.currentNode();
   if(node&&node.type!=='liveRoomEQ'&&this.curveHint)this.curveHint.textContent=`Target: ${fmt(node.targetRange.start/this.doc.sampleRate)}–${fmt(node.targetRange.end/this.doc.sampleRate)} s · ${node.channels==='all'?'L/R linked':node.channels} · Drag points; double-click to delete. Untouched automation uses the constant value.`;
  }else this.drawParameters();
  this.options.onViewChange?.();
 }


 // W30: pure blue-viewport navigation. Never edits purple selection, FX range or PCM.
 navigatorOwner(){return this.activeWorkspace==='scratch'&&this.projectContext?this.projectContext:this}
 navigatorDocument(){return this.navigatorOwner()?.doc||null}
 navigateView(/** @type {number} */ start,/** @type {number} */ end){
  const owner=this.navigatorOwner(),doc=owner?.doc;
  if(!doc)return false;
  const next=core().setViewport(doc,start,end);
  if(next===doc)return false;
  owner.doc=next;
  const v=next.viewport,sr=next.sampleRate,viewport={startSec:v.start/sr,durationSec:(v.end-v.start)/sr};
  this.incomingViewport={...viewport};
  if(this.options.selection?.fineLoopRange)this.options.onSelection?.({...this.options.selection,detailViewport:viewport});
  this.options.onViewChange?.();
  this.refresh(false);
  return true;
 }
 zoomBlueViewport(/** @type {number} */ direction){
  const doc=this.navigatorDocument();if(!doc||doc.frames<=1)return false;
  const {start,end}=doc.viewport,span=end-start,minimum=Math.min(doc.frames,Math.max(2,Math.round(doc.sampleRate*.002)));
  const nextSpan=Math.max(minimum,Math.min(doc.frames,Math.round(span*(direction>0?.8:1.25))));
  if(nextSpan===span)return false;
  const center=(start+end)/2;
  const nextStart=clamp(Math.round(center-nextSpan/2),0,doc.frames-nextSpan);
  return this.navigateView(nextStart,nextStart+nextSpan);
 }
 panBlueViewport(/** @type {number} */ direction,fraction=.012){
  const doc=this.navigatorDocument();if(!doc||doc.frames<=1)return false;
  const {start,end}=doc.viewport,span=end-start;
  const frames=Math.max(1,Math.round(span*fraction));
  const nextStart=clamp(start+(direction<0?-frames:frames),0,doc.frames-span);
  return this.navigateView(nextStart,nextStart+span);
 }
 stopBluePan(){
  if(this.bluePanFrame!=null){root.cancelAnimationFrame(this.bluePanFrame);this.bluePanFrame=null}
  this.bluePanHeld=null;
  this.dialog?.querySelectorAll('[data-xwe-nav-held]').forEach(b=>delete b.dataset.xweNavHeld);
 }
 startBluePan(/** @type {number} */ direction,/** @type {HTMLElement} */ control,/** @type {Xen.PointerInput} */ event){
  if(event.button!==0)return;
  event.preventDefault();this.stopBluePan();
  const doc=this.navigatorDocument();if(!doc||!doc.frames)return;
  this.panBlueViewport(direction,.012);
  this.bluePanHeld={direction,control,pointerId:event.pointerId,last:0,lastCommit:0,elapsed:0,remainder:0,initial:true};
  control.dataset.xweNavHeld='true';
  try{control.setPointerCapture(event.pointerId)}catch{}
  /** @param {number} now */ const tick=now=>{
   const state=this.bluePanHeld;if(!state||state.control!==control)return;
   if(!state.last){state.last=now;this.bluePanFrame=root.requestAnimationFrame(tick);return}
   const dt=Math.max(0,Math.min(.05,(now-state.last)/1000));state.last=now;state.elapsed+=dt;
   // Very slow start; acceleration is capped at 0.28 viewport widths/second.
   const ramp=Math.min(1,state.elapsed/1.8),speed=.065+.215*ramp*ramp*(3-2*ramp);
   const active=this.navigatorDocument();if(!active)return this.stopBluePan();
   state.remainder+=(active.viewport.end-active.viewport.start)*speed*dt;
   const delta=Math.floor(state.remainder);
   if(delta>0&&now-state.lastCommit>=36){state.lastCommit=now;state.remainder-=delta;const start=active.viewport.start+(direction<0?-delta:delta);this.navigateView(start,start+active.viewport.end-active.viewport.start)}
   this.bluePanFrame=root.requestAnimationFrame(tick);
  };
  this.bluePanFrame=root.requestAnimationFrame(tick);
 }
 buildBlueViewControls(){
  const group=$('div',{class:'xwe-view-controls',role:'group','aria-label':'Blue overview viewport · fine zoom and movement','data-xwe-view-controls':'true'});
  const icon=(/** @type {string} */ kind)=>{
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
   svg.innerHTML=kind.startsWith('zoom')?'<circle cx="10" cy="10" r="6"/><path d="m14.5 14.5 6 6"/>'+(kind==='zoom-in'?'<path d="M10 7v6M7 10h6"/>':'<path d="M7 10h6"/>'):(kind==='pan-left'?'<path d="m15 5-8 7 8 7"/>':'<path d="m9 5 8 7-8 7"/>');
   return svg;
  };
  for(const [kind,label,callback] of /** @type {[kind: string, label: string, callback: () => void][]} */ ([
   ['zoom-in','Zoom in blue viewport · magnifier +',()=>this.zoomBlueViewport(1)],
   ['zoom-out','Zoom out blue viewport · magnifier −',()=>this.zoomBlueViewport(-1)],
   ['pan-left','Move blue viewport left · hold for gentle acceleration',()=>this.panBlueViewport(-1)],
   ['pan-right','Move blue viewport right · hold for gentle acceleration',()=>this.panBlueViewport(1)]
  ])){
   /** @type {HTMLButtonElement & { __navPointerClick?: boolean }} */
   const control=button('',()=>{if(kind.startsWith('zoom'))callback();else if(!control.__navPointerClick)callback();control.__navPointerClick=false},{type:'button',class:'xwe-view-control','data-xwe-view':kind,'aria-label':label,title:label});
   control.append(icon(kind));
   if(kind.startsWith('pan')){
    control.addEventListener('pointerdown',event=>{if(event.button!==0)return;control.__navPointerClick=true;this.startBluePan(kind==='pan-left'?-1:1,control,event)});
    const release=(/** @type {PointerEvent} */ event)=>{if(this.bluePanHeld?.pointerId===event.pointerId)this.stopBluePan()};
    control.addEventListener('pointerup',release);control.addEventListener('pointercancel',release);control.addEventListener('lostpointercapture',release);
   }
   group.append(control);
  }
  return group;
 }
 setEditorViewport(/** @type {number} */ start,/** @type {number} */ end){
  this.doc=core().setViewport(this.doc,start,end);
  const v=this.doc.viewport,sr=this.doc.sampleRate;
  const viewport={startSec:v.start/sr,durationSec:(v.end-v.start)/sr};
  if(this.activeWorkspace==='scratch'){this.refresh(false);this.drawScratchpad();return}
  this.incomingViewport={...viewport};
  const fineLoopRange=this.options.selection?.fineLoopRange;
  if(fineLoopRange)this.options.onSelection?.({...this.options.selection,detailViewport:viewport});
  this.options.onViewChange?.();this.refresh(false);
 }

 setCursor(/** @type {number} */ frame){this.options.previewCue?.clear?.();this.invalidate();this.doc=core().setSelection(this.doc,frame,frame);this.applySelection();this.refresh(false);if(this.nodes.length&&this.curveHint)this.curveHint.textContent='No active time range · choose a purple selection before Preview FX or Apply. Existing automation is retained but not rendered.';this.setStatus(`Insertion caret · Frame ${frame} · ${fmt(frame/this.doc.sampleRate,6)} s. Ctrl+V = Insert · Ctrl+Alt+V = Overwrite · Ctrl+Shift+V = Mix.`)}
 parseRangeNumber(/** @type {string} */ raw){
  const s=String(raw??'').trim().replace(',','.');
  if(!s)return NaN;
  const v=Number(s);
  return Number.isFinite(v)?v:NaN;
 }
 rangeDigitSpec(unit){
  const sr=this.doc?.sampleRate||48000,frames=Math.max(0,this.doc?.frames||0);
  if(unit==='sec'){
   const maxSec=frames/sr;
   const intDigits=Math.max(1,String(Math.floor(Math.max(0,maxSec))).length);
   return {unit:'sec',intDigits,decDigits:3,totalDigits:intDigits+3,sr,frames};
  }
  const intDigits=Math.max(4,String(Math.max(0,frames)).length);
  return {unit:'frame',intDigits,decDigits:0,totalDigits:intDigits,sr,frames};
 }
 formatRangeDisplay(value,unit){
  const spec=this.rangeDigitSpec(unit);
  if(unit==='sec'){
   const clamped=clamp(Number(value)||0,0,spec.frames/spec.sr);
   const fixed=clamped.toFixed(spec.decDigits);
   const [iPart,dPart]=fixed.split('.');
   return {text:iPart.padStart(spec.intDigits,'0')+'.'+dPart,spec};
  }
  const clamped=clamp(Math.round(Number(value)||0),0,spec.frames);
  return {text:String(clamped).padStart(spec.intDigits,'0'),spec};
 }
 renderRangeFieldDigits(ctrl){
  if(!ctrl||!this.doc)return;
  const {edge,display}=ctrl;
  const unit=this.rangeUnit||'sec';
  const sr=this.doc.sampleRate;
  const frameVal=this.doc.selection[edge];
  const rawVal=unit==='sec'?frameVal/sr:frameVal;
  const {text,spec}=this.formatRangeDisplay(rawVal,unit);
  const secInput=edge==='start'?this.startInput:this.endInput;
  const frmInput=edge==='start'?this.startFrameInput:this.endFrameInput;
  if(secInput){secInput.value=fmt(frameVal/sr,3);secInput.max=/** @type {any} */ (this.doc.frames/sr)}
  if(frmInput){frmInput.value=String(Math.round(frameVal));frmInput.max=/** @type {any} */ (this.doc.frames)}
  const isFocused=document.activeElement===display;
  const activeDigit=isFocused?clamp(ctrl.activeDigit??0,0,spec.totalDigits-1):-1;
  ctrl.activeDigit=isFocused?activeDigit:ctrl.activeDigit;
  ctrl.spec=spec;
  ctrl.text=text;
  let firstNonZero=text.search(/[1-9]/);
  const dotIdx=text.indexOf('.');
  if(firstNonZero<0)firstNonZero=dotIdx>0?dotIdx-1:text.length-1;
  else if(dotIdx>0&&firstNonZero>dotIdx)firstNonZero=dotIdx-1;
  const nodes=[];
  let digitIdx=0;
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(ch==='.'){
    const dot=$('span',{class:'xwe-num-dot','data-xwe-after-digit':String(digitIdx)},'.');
    nodes.push(dot);
    continue;
   }
   const dPos=digitIdx++;
   const isLeading=dPos<spec.intDigits&&i<firstNonZero;
   const cls='xwe-digit'+(isLeading?' is-leading-zero':'')+(dPos===activeDigit?' is-active':'');
   nodes.push($('span',{class:cls,'data-xwe-digit':String(dPos)},ch));
  }
  display.replaceChildren(...nodes);
  display.setAttribute('aria-valuenow',unit==='sec'?fmt(rawVal,3):String(Math.round(rawVal)));
 }
 toggleRangeUnit(){
  this.rangeUnit=this.rangeUnit==='sec'?'frame':'sec';
  if(viewPrefs.rangeUnit!==this.rangeUnit){viewPrefs.rangeUnit=this.rangeUnit;saveViewPrefs()}
  if(this.rangeControls){
   for(const ctrl of Object.values(this.rangeControls))ctrl.activeDigit=0;
  }
  this.syncRangeInputs();
 }
 syncRangeInputs(){
  if(!this.doc||!this.rangeControls)return;
  const isPoint=this.doc.selection.start===this.doc.selection.end;
  const unit=this.rangeUnit||'sec';
  const unitLabel=unit==='sec'?'sec':'Frame';
  if(this.rangeGroup){
   this.rangeGroup.dataset.xweRangeMode=isPoint?'point':'range';
   this.rangeGroup.dataset.xweRangeUnit=unit;
   this.rangeGroup.classList.toggle('is-single-point',isPoint);
  }
  if(this.rangeIcon){
   this.rangeIcon.title=isPoint
    ? `Caret position (${unit==='sec'?'seconds':'frames'})`
    : `Selection mask range (${unit==='sec'?'seconds':'frames'})`;
  }
  if(this.rangeUnitToggle){
   const toggleLabel=isPoint?(unit==='sec'?'Pos sec':'Frame'):(unit==='sec'?'Start sec':'Start Frame');
   if(this.rangeUnitToggle.textContent!==toggleLabel)this.rangeUnitToggle.textContent=toggleLabel;
   this.rangeUnitToggle.setAttribute('aria-label',`${toggleLabel} · Click to switch between Seconds and Frames`);
   this.rangeUnitToggle.setAttribute('aria-pressed',String(unit==='frame'));
  }
  if(this.rangeEndUnitToggle){
   const endLabel=unit==='sec'?'End sec':'End Frame';
   if(this.rangeEndUnitToggle.textContent!==endLabel)this.rangeEndUnitToggle.textContent=endLabel;
   this.rangeEndUnitToggle.setAttribute('aria-label',`${endLabel} · Click to switch between Seconds and Frames`);
   this.rangeEndUnitToggle.setAttribute('aria-pressed',String(unit==='frame'));
   this.rangeEndUnitToggle.hidden=isPoint;
  }
  if(this.rangeExpandGroup)this.rangeExpandGroup.hidden=isPoint;
  for(const ctrl of Object.values(this.rangeControls)){
   const hideField=isPoint&&ctrl.edge==='end';
   if(hideField&&document.activeElement===ctrl.display)ctrl.display.blur();
   ctrl.display.hidden=hideField;
   const fieldLabel=ctrl.edge==='start'
    ? (isPoint?(unit==='sec'?'Pos sec':'Frame'):`Start ${unitLabel}`)
    : `End ${unitLabel}`;
   if(ctrl.display.getAttribute('aria-label')!==fieldLabel)ctrl.display.setAttribute('aria-label',fieldLabel);
   this.renderRangeFieldDigits(ctrl);
  }
 }
 buildRangeStrip(){
  this.rangeControls={};
  const rangeGroup=$('div',{class:'xwe-tool-group xwe-tool-group-range is-single-point','data-xwe-range-mode':'point','data-xwe-range-unit':this.rangeUnit||'sec'});
  /** @type {HTMLDivElement | null} */ this.rangeGroup=rangeGroup;
  const rangeIcon=$('span',{class:'xwe-range-icon','aria-hidden':'true',title:'Position and selection range'});
  /** @type {HTMLSpanElement | null} */ this.rangeIcon=rangeIcon;
  rangeIcon.innerHTML=WAVE_UI_ICONS.stopwatch;
  const unitToggle=button('Pos sec',()=>this.toggleRangeUnit(),{
   class:'xwe-unit-toggle xwe-unit-toggle-start','data-xwe-unit-toggle':'start','aria-pressed':String(this.rangeUnit==='frame'),
   title:'Click to switch between Seconds (sec) and Frames'
  });
  /** @type {HTMLButtonElement | null} */ this.rangeUnitToggle=unitToggle;
  const endUnitToggle=button('End sec',()=>this.toggleRangeUnit(),{
   class:'xwe-unit-toggle xwe-unit-toggle-end','data-xwe-unit-toggle':'end','aria-pressed':String(this.rangeUnit==='frame'),
   title:'Click to switch between Seconds (sec) and Frames',hidden:true
  });
  /** @type {HTMLButtonElement | null} */ this.rangeEndUnitToggle=endUnitToggle;
  /** @type {HTMLInputElement} */ this.startInput=$('input',{type:'hidden',value:'0','aria-hidden':'true'});
  /** @type {HTMLInputElement} */ this.endInput=$('input',{type:'hidden',value:'0','aria-hidden':'true'});
  /** @type {HTMLInputElement} */ this.startFrameInput=$('input',{type:'hidden',value:'0','aria-hidden':'true'});
  /** @type {HTMLInputElement} */ this.endFrameInput=$('input',{type:'hidden',value:'0','aria-hidden':'true'});
  const makeActionBtn=(/** @type {string} */ action,/** @type {number} */ dir,/** @type {string} */ content,/** @type {string} */ ariaText,/** @type {string} */ titleText,/** @type {string} */ cls,isHtml=false)=>{
   /** @type {HTMLButtonElement & { __xweStepPtr?: boolean }} */
   const btn=$('button',{type:'button',tabindex:'-1',class:`xwe-num-step ${cls}`,'aria-label':ariaText,title:titleText,'data-xwe-range-action':`${action}:${dir>0?'up':'down'}`});
   if(isHtml)btn.innerHTML=content;
   else btn.textContent=content;
   btn.addEventListener('pointerdown',ev=>{if(ev.button!==0)return;ev.preventDefault();btn.__xweStepPtr=true;this.startRangeStep(action,dir,btn,ev)});
   const release=(/** @type {PointerEvent} */ ev)=>{if(this.rangeStepHeld?.pointerId===ev.pointerId)this.stopRangeStep()};
   btn.addEventListener('pointerup',release);btn.addEventListener('pointercancel',release);btn.addEventListener('lostpointercapture',release);
   btn.addEventListener('click',ev=>{if(btn.__xweStepPtr){btn.__xweStepPtr=false;return}this.stepRangeAction(action,dir,ev,true,1)});
   return btn;
  };
  const makeDigitDisplay=(/** @type {string} */ edge)=>{
   const hint='Click any digit and type 0–9 to replace immediately · ←/→ switch digit · ↑/↓ adjust (Shift = coarse, Alt = fine)';
   const display=$('div',{
    class:`xwe-num-digits xwe-num-digits-${edge}`,tabindex:'0',role:'spinbutton',
    'aria-label':edge==='start'?'Start sec':'End sec','data-xwe-range-field':edge,title:hint
   });
   const ctrl={edge,display,activeDigit:0,spec:/** @type {any} */ (null),text:''};
   /** @type {NonNullable<typeof this.rangeControls>} */ (this.rangeControls)[edge]=ctrl;
   display.addEventListener('pointerdown',(/** @type {Xen.MouseInput} */ ev)=>{
    if(ev.button!==0)return;
    ev.preventDefault();
    const digitEl=ev.target?.closest?.('[data-xwe-digit]');
    const dotEl=ev.target?.closest?.('[data-xwe-after-digit]');
    const maxD=Math.max(0,(ctrl.spec?.totalDigits||1)-1);
    if(digitEl)ctrl.activeDigit=clamp(Number(digitEl.dataset.xweDigit)||0,0,maxD);
    else if(dotEl)ctrl.activeDigit=clamp(Number(dotEl.dataset.xweAfterDigit)||0,0,maxD);
    else{
     const r=display.getBoundingClientRect();
     ctrl.activeDigit=(ev.clientX-r.left)<r.width*.5?0:maxD;
    }
    display.focus({preventScroll:true});
    this.renderRangeFieldDigits(ctrl);
   });
   display.addEventListener('focus',()=>{
    const maxD=Math.max(0,(ctrl.spec?.totalDigits||1)-1);
    if(ctrl.activeDigit==null||ctrl.activeDigit<0||ctrl.activeDigit>maxD)ctrl.activeDigit=0;
    this.renderRangeFieldDigits(ctrl);
   });
   display.addEventListener('blur',()=>{this.renderRangeFieldDigits(ctrl)});
   display.addEventListener('keydown',e=>this.handleRangeInputKey(e));
   return display;
  };
  const shiftLeft=makeActionBtn('shift',-1,'◀','Shift left','Move caret or entire selection mask left (hold to glide · Shift = coarse, Alt = fine)','xwe-num-shift xwe-num-shift-left');
  const startSteppers=$('div',{class:'xwe-num-steppers xwe-steppers-start',role:'group','aria-label':'Adjust start edge'});
  startSteppers.append(
   makeActionBtn('start',1,'▲','Increase start','Move start edge right · from caret opens mask (hold to glide)','xwe-num-step-up'),
   makeActionBtn('start',-1,'▼','Decrease start','Move start edge left · from caret opens mask leftward (hold to glide)','xwe-num-step-down')
  );
  const startDisplay=makeDigitDisplay('start');
  const expandOutMarkup='<span class="xwe-exp-chev">&lt;</span><span class="xwe-exp-tri">▲</span><span class="xwe-exp-chev">&gt;</span>';
  const expandInMarkup='<span class="xwe-exp-chev">&gt;</span><span class="xwe-exp-tri">▼</span><span class="xwe-exp-chev">&lt;</span>';
  const expandGroup=$('div',{class:'xwe-num-expand',role:'group','aria-label':'Expand or contract selection symmetrically','data-xwe-range-expand':'true',hidden:true});
  expandGroup.append(
   makeActionBtn('expand',1,expandOutMarkup,'Expand selection outward','Expand selection symmetrically in both directions (hold to glide)','xwe-num-step-up xwe-expand-out',true),
   makeActionBtn('expand',-1,expandInMarkup,'Contract selection inward','Contract selection symmetrically from both sides inward (hold to glide)','xwe-num-step-down xwe-expand-in',true)
  );
  /** @type {HTMLDivElement | null} */ this.rangeExpandGroup=expandGroup;
  const endDisplay=makeDigitDisplay('end');
  endDisplay.hidden=true;
  const endSteppers=$('div',{class:'xwe-num-steppers xwe-steppers-end',role:'group','aria-label':'Adjust end edge'});
  endSteppers.append(
   makeActionBtn('end',1,'▲','Increase end','Move end edge right · from caret opens mask rightward (hold to glide)','xwe-num-step-up'),
   makeActionBtn('end',-1,'▼','Decrease end','Move end edge left · from caret opens mask (hold to glide)','xwe-num-step-down')
  );
  const shiftRight=makeActionBtn('shift',1,'▶','Shift right','Move caret or entire selection mask right (hold to glide · Shift = coarse, Alt = fine)','xwe-num-shift xwe-num-shift-right');
  const box=$('div',{class:'xwe-num-box xwe-range-strip','data-xwe-range-strip':'true'});
  box.append(this.startInput,this.endInput,this.startFrameInput,this.endFrameInput,shiftLeft,startSteppers,startDisplay,expandGroup,endDisplay,endSteppers,shiftRight);
  rangeGroup.append(rangeIcon,unitToggle,box,endUnitToggle);
  return rangeGroup;
 }
 activeDigitStepFrames(ctrl){
  if(!ctrl||!this.doc||document.activeElement!==ctrl.display)return null;
  const unit=this.rangeUnit||'sec';
  const spec=ctrl.spec||this.rangeDigitSpec(unit);
  const dPos=clamp(ctrl.activeDigit??0,0,spec.totalDigits-1);
  if(unit==='sec'){
   const power=spec.intDigits-1-dPos;
   const secStep=Math.pow(10,power);
   return Math.max(1,Math.round(secStep*this.doc.sampleRate));
  }
  const power=spec.intDigits-1-dPos;
  return Math.max(1,Math.round(Math.pow(10,power)));
 }
 replaceRangeDigit(ctrl,/** @type {string} */ digitChar){
  if(!ctrl||!this.doc)return false;
  const unit=this.rangeUnit||'sec';
  const spec=ctrl.spec||this.rangeDigitSpec(unit);
  const text=ctrl.text||this.formatRangeDisplay(unit==='sec'?this.doc.selection[ctrl.edge]/this.doc.sampleRate:this.doc.selection[ctrl.edge],unit).text;
  const dPos=clamp(ctrl.activeDigit??0,0,spec.totalDigits-1);
  let chars=text.split(''),seen=0,charIdx=-1;
  for(let i=0;i<chars.length;i++){
   if(chars[i]==='.')continue;
   if(seen===dPos){charIdx=i;break}
   seen++;
  }
  if(charIdx<0)return false;
  chars[charIdx]=digitChar;
  const nextNum=Number(chars.join(''));
  if(!Number.isFinite(nextNum))return false;
  const targetFrame=unit==='sec'?Math.round(nextNum*this.doc.sampleRate):Math.round(nextNum);
  const prev=this.doc.selection;
  const isPoint=prev.start===prev.end;
  const nextA=(isPoint||ctrl.edge==='start')?targetFrame:prev.start;
  const nextB=(isPoint||ctrl.edge==='end')?targetFrame:prev.end;
  ctrl.activeDigit=Math.min(spec.totalDigits-1,dPos+1);
  this.commitRangeSelection(nextA,nextB,true,true);
  return true;
 }
 handleRangeInputKey(/** @type {Xen.KeyInput & { __xweRangeHandled?: boolean }} */ e){
  if(e.__xweRangeHandled)return;
  const fieldId=e.target?.dataset?.xweRangeField;if(!fieldId)return;
  const ctrl=this.rangeControls?.[fieldId];if(!ctrl)return;
  const unit=this.rangeUnit||'sec';
  const spec=ctrl.spec||this.rangeDigitSpec(unit);
  const maxD=Math.max(0,spec.totalDigits-1);
  if(/^[0-9]$/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   e.__xweRangeHandled=true;e.preventDefault();
   this.replaceRangeDigit(ctrl,e.key);
  }else if((e.key==='.'||e.key===',')&&unit==='sec'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=clamp(spec.intDigits,0,maxD);
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='ArrowLeft'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=clamp((ctrl.activeDigit??0)-1,0,maxD);
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='ArrowRight'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=clamp((ctrl.activeDigit??0)+1,0,maxD);
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='Home'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=0;this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='End'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=maxD;this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.__xweRangeHandled=true;e.preventDefault();
   const isPoint=this.doc.selection.start===this.doc.selection.end;
   this.stepRangeAction(isPoint?'shift':ctrl.edge,e.key==='ArrowUp'?1:-1,e,true,1);
  }else if(e.key==='Backspace'){
   e.__xweRangeHandled=true;e.preventDefault();
   const prevPos=clamp((ctrl.activeDigit??0)-1,0,maxD);
   ctrl.activeDigit=prevPos;
   this.replaceRangeDigit(ctrl,'0');
   ctrl.activeDigit=prevPos;
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='Delete'){
   e.__xweRangeHandled=true;e.preventDefault();
   const curPos=clamp(ctrl.activeDigit??0,0,maxD);
   this.replaceRangeDigit(ctrl,'0');
   ctrl.activeDigit=curPos;
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='Escape'||e.key==='Enter'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.display.blur();
  }
 }
 commitRangeSelection(/** @type {number} */ a,/** @type {number} */ b,pushUndo=true,forceSync=true){
  if(!this.doc)return false;
  const prev=this.doc.selection;
  const nextA=clamp(Math.round(a),0,this.doc.frames),nextB=clamp(Math.round(b),0,this.doc.frames);
  const changed=nextA!==prev.start||nextB!==prev.end;
  if(changed){
   if(pushUndo)this.options.onMaskGestureStart?.();
   this.invalidate();
   this.doc=core().setSelection(this.doc,nextA,nextB);
   this.applySelection();
   this.refresh(false);
  }
  if(forceSync)this.syncRangeInputs();
  return changed;
 }
 stepRangeAction(/** @type {string} */ action,/** @type {number} */ dir,event,pushUndo=true,accel=1,/** @type {Record<string, any> | null} */ holdState=null){
  if(!this.doc)return false;
  const sr=this.doc.sampleRate,frames=this.doc.frames,prev=this.doc.selection;
  const unit=this.rangeUnit||'sec';
  const activeCtrl=(action==='start'||action==='end')
   ? this.rangeControls?.[action]
   : (document.activeElement===this.rangeControls?.start?.display?this.rangeControls.start:document.activeElement===this.rangeControls?.end?.display?this.rangeControls.end:null);
  const focusedStep=(!event?.shiftKey&&!event?.altKey)?this.activeDigitStepFrames(activeCtrl):null;
  let /** @type {number} */ stepFrames;
  if(focusedStep!=null){
   stepFrames=Math.max(1,Math.round(focusedStep*accel));
  }else if(unit==='sec'){
   const baseSec=event?.altKey?.001:event?.shiftKey?.1:.01;
   stepFrames=Math.max(1,Math.round(baseSec*accel*sr));
  }else{
   const baseFrames=event?.shiftKey?100:event?.altKey?10:1;
   stepFrames=Math.max(1,Math.round(baseFrames*accel));
  }
  const delta=stepFrames*(dir<0?-1:1),wasRange=prev.end>prev.start;
  let nextStart=prev.start,nextEnd=prev.end;
  if(action==='shift'){
   if(!wasRange){
    const nextPos=clamp(prev.start+delta,0,frames);
    nextStart=nextPos;nextEnd=nextPos;
   }else{
    const span=prev.end-prev.start;
    nextStart=clamp(prev.start+delta,0,Math.max(0,frames-span));
    nextEnd=nextStart+span;
   }
  }else if(action==='expand'){
   if(dir>0){
    nextStart=clamp(prev.start-stepFrames,0,prev.start);
    nextEnd=clamp(prev.end+stepFrames,prev.end,frames);
   }else{
    if(!wasRange)return false;
    if(prev.end-prev.start<=2*stepFrames){
     const mid=Math.round((prev.start+prev.end)/2);
     nextStart=mid;nextEnd=mid;
     const changed=this.commitRangeSelection(nextStart,nextEnd,pushUndo,true);
     this.stopRangeStep();
     return changed;
    }
    nextStart=prev.start+stepFrames;
    nextEnd=prev.end-stepFrames;
   }
  }else if(action==='start'){
   if(!wasRange){
    if(holdState?.fromRange)return false;
    const target=clamp(prev.start+delta,0,frames);
    nextStart=Math.min(prev.start,target);
    nextEnd=Math.max(prev.start,target);
    if(holdState&&dir>0&&nextEnd>prev.start)holdState.action='end';
   }else if(dir>0){
    const cand=prev.start+stepFrames;
    if(cand>=prev.end){nextStart=prev.end;nextEnd=prev.end}
    else{nextStart=cand;nextEnd=prev.end}
   }else{
    nextStart=clamp(prev.start-stepFrames,0,prev.end);
    nextEnd=prev.end;
   }
  }else if(action==='end'){
   if(!wasRange){
    if(holdState?.fromRange)return false;
    const target=clamp(prev.end+delta,0,frames);
    nextStart=Math.min(prev.end,target);
    nextEnd=Math.max(prev.end,target);
    if(holdState&&dir<0&&nextStart<prev.end)holdState.action='start';
   }else if(dir<0){
    const cand=prev.end-stepFrames;
    if(cand<=prev.start){nextStart=prev.start;nextEnd=prev.start}
    else{nextStart=prev.start;nextEnd=cand}
   }else{
    nextStart=prev.start;
    nextEnd=clamp(prev.end+stepFrames,prev.start,frames);
   }
  }
  return this.commitRangeSelection(nextStart,nextEnd,pushUndo,true);
 }
 stopRangeStep(){
  if(this.rangeStepTimer!=null){clearTimeout(this.rangeStepTimer);this.rangeStepTimer=null}
  if(this.rangeStepFrame!=null){root.cancelAnimationFrame(this.rangeStepFrame);this.rangeStepFrame=null}
  this.rangeStepHeld=null;
  this.dialog?.querySelectorAll('[data-xwe-step-held]').forEach(b=>delete b.dataset.xweStepHeld);
 }
 startRangeStep(/** @type {string} */ action,/** @type {number} */ dir,/** @type {HTMLElement} */ control,/** @type {Xen.PointerInput} */ event){
  this.stopRangeStep();
  if(!this.doc)return;
  const mods={shiftKey:!!event?.shiftKey,altKey:!!event?.altKey};
  const fromRange=this.doc.selection.end>this.doc.selection.start;
  const holdState={action,dir,control,pointerId:event.pointerId,mods,fromRange,start:0,lastTick:0};
  this.rangeStepHeld=holdState;
  control.dataset.xweStepHeld='true';
  try{control.setPointerCapture(event.pointerId)}catch{}
  this.stepRangeAction(holdState.action,dir,mods,true,1,holdState);
  this.rangeStepTimer=setTimeout(()=>{
   this.rangeStepTimer=null;
   if(!this.rangeStepHeld||this.rangeStepHeld.control!==control)return;
   /** @param {number} now */ const tick=now=>{
    const state=this.rangeStepHeld;if(!state||state.control!==control)return;
    if(!state.start){state.start=now;state.lastTick=now}
    if(now-state.lastTick>=48){
     state.lastTick=now;
     const elapsed=Math.max(0,(now-state.start)/1000);
     const ramp=Math.min(1,elapsed/1.8),smooth=ramp*ramp*(3-2*ramp);
     const accel=(this.rangeUnit||'sec')==='sec'?(1+7*smooth):(1+63*smooth);
     this.stepRangeAction(state.action,state.dir,state.mods,false,accel,state);
    }
    this.rangeStepFrame=root.requestAnimationFrame(tick);
   };
   this.rangeStepFrame=root.requestAnimationFrame(tick);
  },240);
 }
 setRangeFromFields(pushUndo=false){
  if(!this.doc)return false;
  const sr=this.doc.sampleRate,sv=this.parseRangeNumber(this.startInput?.value),ev=this.parseRangeNumber(this.endInput?.value);
  if(!Number.isFinite(sv)||!Number.isFinite(ev)){this.syncRangeInputs();return false}
  return this.commitRangeSelection(Math.round(sv*sr),Math.round(ev*sr),pushUndo,true);
 }
 setRangeFromFrames(pushUndo=false){
  if(!this.doc)return false;
  const sv=this.parseRangeNumber(this.startFrameInput?.value),ev=this.parseRangeNumber(this.endFrameInput?.value);
  if(!Number.isFinite(sv)||!Number.isFinite(ev)){this.syncRangeInputs();return false}
  return this.commitRangeSelection(Math.round(sv),Math.round(ev),pushUndo,true);
 }
 addNode(/** @type {string} */ type){if(type==='vstPlugin'){this.addVstPlugin();return}this.ensureScratchSelection();this.ensureEffectSelection();const effect=registry().find(x=>x.type===type);if(!effect)return;const params=Object.fromEntries(definitions(effect).map(([k,m])=>[k,m.default??m.defaultValue??0]));const node={id:'fx-'+(++serial),type,enabled:true,params,automation:{},targetRange:this.range(),channels:this.target(),version:1};if(type==='denoise'&&this.noiseProfile){node.noiseProfile=this.noiseProfile;node.params.profile=1}this.nodes.push(node);this.activeNode=node.id;this.activeParam=null;this.eqVisible=false;this.invalidate();this.refresh();this.setStatus(displayEffect(effect)+' added to FX chain · follows visible selection and channel.')}
 async refreshVstPlugins(redraw=false){
  const wp=root.__XenDesktop?.wavePlugin;if(!wp?.list)return [];
  try{
   const list=await wp.list();
   this.vstPlugins=Array.isArray(list)?list:[];
   this.vstPluginsLoaded=true;
   if(redraw&&!this.disposed&&this.overlay&&this.currentNode()?.type==='vstPlugin')this.drawParameters();
   return this.vstPlugins;
  }catch{return this.vstPlugins||[]}
 }
 addVstPlugin(plugin=null){
  if(!root.__XenDesktop?.wavePlugin){this.setStatus('VST3 / LV2 / AU plug-ins are available in the XenSonar Desktop app.');return}
  this.ensureScratchSelection();this.ensureEffectSelection();
  const effect=registry().find(x=>x.type==='vstPlugin');if(!effect)return;
  const params=Object.fromEntries(definitions(effect).map(([k,m])=>[k,m.default??m.defaultValue??0]));
  const id='vst-'+(++serial),stageKey='waveVst:'+(this.doc?.id||'doc')+':'+id;
  const picked=plugin||this.vstPlugins?.[0]||null;
  const node={id,type:'vstPlugin',enabled:true,vstStageKey:stageKey,pluginId:picked?.id||'',pluginName:picked?.name||'',pluginVendor:picked?.vendor||'',pluginFormat:picked?.format||'',vstStateB64:'',vstStateRev:1,params,automation:{},targetRange:this.range(),channels:this.target(),version:1};
  this.nodes.push(node);this.activeNode=id;this.activeParam=null;this.eqVisible=false;
  this.invalidate();this.refresh();
  if(!this.vstPluginsLoaded){
   void this.refreshVstPlugins(false).then(list=>{
    if(this.disposed||!this.nodes.includes(node))return;
    if(!node.pluginId&&list.length){
     const p=list[0];node.pluginId=p.id;node.pluginName=p.name;node.pluginVendor=p.vendor||'';node.pluginFormat=p.format||'';
     this.invalidate();if(this.overlay)this.refresh();
    }else if(this.overlay&&this.currentNode()===node)this.drawParameters();
   });
  }
  this.setStatus(picked?(picked.name+' ('+(picked.format||'Plug-in')+') added · Open Plugin UI, Preview FX, or Apply / Bake.'):'VST3 / LV2 / AU stage added · pick a plug-in or run Scan Plug-ins.');
 }
 async openVstEditor(/** @type {import('../ts/wave/editorAndPaint').WaveEffectNode} */ node){
  const wp=root.__XenDesktop?.wavePlugin;
  if(!wp?.openEditor||!node)return;
  if(!node.pluginId){this.setStatus('Select a VST3 / LV2 / AU plug-in first (or click Scan Plug-ins).');return}
  this.setStatus('Opening '+(node.pluginName||'plug-in')+' UI…');
  try{
   const res=await wp.openEditor(node.vstStageKey,node.pluginId,node.vstStateB64||'');
   if(!res||!res.ok){this.setStatus('Plug-in UI error: '+(res?.error||'could not open plug-in'));return}
   if(typeof res.stateB64==='string'&&res.stateB64)node.vstStateB64=res.stateB64;
   if(res.stateVersion)node.vstStateRev=Number(res.stateVersion);
   this.setStatus((res.name||node.pluginName||'Plug-in')+' UI open · tweak parameters, then Preview FX or Apply / Bake.');
  }catch(err){this.setStatus('Plug-in UI error: '+(err?.message||err))}
 }
 addOfflineEQ(){this.ensureScratchSelection();this.ensureEffectSelection();
  const id='eq-'+(++serial),key='waveOffline:'+this.doc.id+':'+id;
  const node={id,type:'liveRoomEQ',enabled:true,eqSourceKey:key,targetRange:this.range(),channels:this.target(),params:{},automation:{},version:1};
  root.__XenWaveOfflineEQ?.registerRate(key,this.doc.sampleRate);
  this.nodes.push(node);this.activeNode=id;this.activeParam=null;this.eqVisible=true;
  this.invalidate();this.refresh();this.setStatus('Live-Room EQ · native EQ UI and Filter Planner, processing offline PCM only.');
 }
 offlineEqBinding(){
  const node=this.currentNode();
  if(!this.overlay||!this.offlineEQHost||!this.eqVisible||node?.type!=='liveRoomEQ')return null;
  return {host:this.offlineEQHost,key:node.eqSourceKey,close:()=>{this.eqVisible=false;this.requestMorphRefresh()}};
 }
 // The __XenEQ planner owns the filter-bank geometry and gain curve. The
 // existing W01 worker owns the PCM bake. This adapter just converts the
 // shared bank into its already-registered peaking and gain effect types.
 /** @returns {any[]} */
 offlineDSPNodes(list=this.nodes){
  const bridge=root.__XenWaveOfflineEQ;
  return (list||[]).flatMap(node=>{
   if(node.type!=='liveRoomEQ')return /** @type {any[]} */ ([node]);
   if(!node.enabled||!bridge)return [];
   const cfg=bridge.get(node.eqSourceKey);
   if(!cfg.enabled)return [];
   const plan=bridge.plan(cfg,this.doc.sampleRate);
   if(!plan||!Array.isArray(plan.filters))throw Error('Live-Room EQ: no valid filter plan.');
   const base={targetRange:node.targetRange,channels:node.channels,enabled:true,automation:{}};
   const expanded=[];
   if(Math.abs(plan.base||0)>1e-8)expanded.push({...base,id:node.id+':gain',type:'gain',params:{gainDb:clamp(plan.base,-96,36)}});
   for(let i=0;i<plan.filters.length;i++){
    const f=plan.filters[i];
    if(f.type!=='peaking')throw Error('Live-Room EQ: unsupported filter type '+f.type);
    if(!Number.isFinite(f.frequency)||!Number.isFinite(f.q)||!Number.isFinite(f.gain))throw Error('Live-Room EQ: non-finite filter parameter.');
    if(Math.abs(f.gain)<1e-8)continue;
    expanded.push({...base,id:node.id+':band'+i,type:'peaking',params:{frequency:clamp(f.frequency,20,20000),q:clamp(f.q,.1,30),gainDb:clamp(f.gain,-36,36)}});
   }
   return expanded;
  });
 }
 releaseOfflineEQState(){for(const n of this.nodes){if(n.type==='liveRoomEQ'){this.eqLastConfigs?.delete(n.eqSourceKey);root.__XenWaveOfflineEQ?.drop(n.eqSourceKey)}else if(n.type==='vstPlugin'&&n.vstStageKey){void root.__XenDesktop?.wavePlugin?.close?.(n.vstStageKey)}}this.eqVisible=false}
 hasNonPortableFxNodes(){return !this.bypass&&Array.isArray(this.nodes)&&this.nodes.some(n=>n&&n.enabled!==false&&(n.type==='liveRoomEQ'||n.type==='vstPlugin'))}
 activePortableFxCount(){return Array.isArray(this.nodes)?this.nodes.filter(n=>n&&n.enabled!==false&&n.type!=='liveRoomEQ'&&n.type!=='vstPlugin').length:0}
 serializeFxChainForRecipe(){
  const mg=root.__XenMaterialGraph;
  if(!mg?.serializeFxChain)return {bypass:!!this.bypass,tailMode:this.tailSelect?.value||'extend',stages:[],skippedNonPortable:0};
  return mg.serializeFxChain(this.nodes||[],{frames:this.doc?.frames||0,bypass:!!this.bypass,tailMode:this.tailSelect?.value||'extend'});
 }
 restoreFxChainFromRecipe(fxData,opts={}){
  const mg=root.__XenMaterialGraph;
  if(!mg?.deserializeFxChain||!this.doc?.frames)return 0;
  const allowed=new Set(selectableEffects().map(x=>x.type));
  const sel=this.doc.selection&&this.doc.selection.end>this.doc.selection.start
   ?this.doc.selection
   :null;
  const rebuilt=mg.deserializeFxChain(fxData,{
   frames:this.doc.frames,
   selection:sel,
   channelCount:this.doc.channels?.length||2,
   registryTypes:allowed,
   nextId:()=>'fx-'+(++serial),
  });
  this.releaseOfflineEQState();
  this.nodes=rebuilt.nodes;
  this.bypass=!!rebuilt.bypass;
  if(this.bypassInput)this.bypassInput.checked=this.bypass;
  if(this.tailSelect&&rebuilt.tailMode&&[...this.tailSelect.options].some(o=>o.value===rebuilt.tailMode)){
   this.tailSelect.value=rebuilt.tailMode;
  }
  this.activeNode=this.nodes[0]?.id||null;
  this.activeParam=null;
  this.eqVisible=false;
  this.invalidate();
  this.refresh();
  if(!opts.silent&&this.nodes.length){
   this.setStatus(`Restored ${this.nodes.length} Post-FX stage${this.nodes.length===1?'':'s'} from Material Recipe.`);
  }
  return this.nodes.length;
 }
 /** Non-destructively evaluate Source -> Spectral Layers (0 ms if cached) -> Portable Post-FX
     without mutating this.doc or consuming this.nodes. Used by Send to Multitrack and Roundtrips. */
 async renderNonDestructiveOutput({fullRange=true}={}){
  const doc=this.doc;
  if(!doc?.frames||!doc.channels?.length)throw Error('No audio to render.');
  const isScratch=this.activeWorkspace==='scratch';
  const hasSpectral=!!(!isScratch&&this.paint?.dirty&&!this.paint?.bypassPreview);
  let channels=doc.channels;
  let layerCount=0,activeLayerCount=0;
  if(hasSpectral){
   await this.paint.ensureRendered?.();
   const previewCh=this.paint.previewChannels?.();
   if(previewCh&&previewCh.length)channels=previewCh;
   const layers=this.paint.session?.layers||[];
   layerCount=layers.length;
   activeLayerCount=root.__XenSpectralLayers?.effectiveLayers?.(layers)?.length??layerCount;
  }
  const fxData=this.serializeFxChainForRecipe();
  const fxCount=Array.isArray(fxData.stages)?fxData.stages.length:0;
  const hasNonPortableFx=this.hasNonPortableFxNodes();
  const hasSel=!!(doc.selection&&doc.selection.end>doc.selection.start);
  if(!fullRange&&hasSel&&typeof this.syncFxTargetsToSelection==='function'){
   this.syncFxTargetsToSelection();
  }
  const activeNodes=this.bypass?[]:this.offlineDSPNodes().filter(n=>n&&n.enabled!==false);
  const hasActiveFx=activeNodes.length>0;
  let frames=channels[0]?.length||doc.frames;
  if(hasActiveFx){
   const rev=doc.revision,renderRange=(!fullRange&&hasSel)?this.range():{start:0,end:frames};
   const clampedRange={start:clamp(renderRange.start,0,Math.max(0,frames-1)),end:clamp(renderRange.end,1,frames)};
   const clonedNodes=JSON.parse(JSON.stringify(activeNodes)).map(n=>{
    const nr=n.targetRange;
    if(!nr||nr.end<=nr.start||nr.end>frames||(!fullRange&&hasSel)){
     n.targetRange={start:clampedRange.start,end:clampedRange.end};
    }
    return n;
   });
   const result=await dsp().render({
    jobId:'w01-nd-'+(++serial),
    documentId:doc.id,
    revision:rev,
    sampleRate:doc.sampleRate,
    channels,
    range:clampedRange,
    nodes:clonedNodes,
    tailMode:this.tailSelect?.value||'extend',
   });
   if(this.doc!==doc||this.doc.revision!==rev)throw new DOMException('Outdated render discarded.','AbortError');
   if(Array.isArray(result?.channels)&&result.channels.length){
    channels=result.channels;
    frames=result.frames||channels[0]?.length||frames;
   }
  }
  const hasLinkableGraph=!isScratch&&(hasSpectral||fxCount>0);
  let recipeJson=null,/** @type {Blob | null} */ sourceBlob=null;
  if(hasLinkableGraph){
   recipeJson=hasSpectral?(this.paint?.exportRecipeJson?.()||null):null;
   if(!recipeJson&&root.__XenMaterialGraph?.exportMaterialRecipe&&fxCount>0){
    recipeJson=JSON.stringify(root.__XenMaterialGraph.exportMaterialRecipe({
     name:(doc.name||this.source?.label||'XenSonar')+' · Material Recipe',
     docMeta:{id:doc.id||'',name:doc.name||'',sampleRate:doc.sampleRate},
     sessionMeta:{docId:doc.id||'',sampleRate:doc.sampleRate,a:0,b:doc.frames,frames:0,C:doc.channels.length},
     layers:[],
     activeLayerId:null,
     fxChain:fxData,
    }));
   }
   if(recipeJson&&root.__XenWaveCoreW01?.encodeWav){
    sourceBlob=new Blob([root.__XenWaveCoreW01.encodeWav(doc,{format:'float32'})],{type:'audio/wav'});
   }
  }
  return {
   channels,
   sampleRate:doc.sampleRate,
   frames,
   hasSpectral,
   hasFx:fxCount>0,
   hasActiveFx,
   hasNonPortableFx,
   layerCount,
   activeLayerCount,
   fxCount,
   recipeJson,
   sourceBlob,
  };
 }
 currentNode(){return this.nodes.find(x=>x.id===this.activeNode)}
 invalidate(){this.lastResult=null;this.lastResultScope=null;this.abort('choice');this.paint?.onChainChanged?.()}
 // A PCM revision alone does not identify a rendered selection. Keep the
 // target, channel, tail policy, active workspace and render generation together
 // so even a delayed response from an already-invalidated job is rejected.
 renderScope(){const r=this.range();
  const sp=this.paint?.dirty&&!this.paint?.bypassPreview?`${this.paint.session?.id||0}:${this.paint.session?.version||0}:${this.paint.previewRevision?.()||0}`:'none';
  return {documentId:this.doc.id,revision:this.doc.revision,
  workspace:this.activeWorkspace,start:r.start,end:r.end,channel:this.target(),
  tailMode:this.tailSelect?.value||'extend',bypass:!!this.bypass,token:this.renderToken,spectralRev:sp}}
 scopeMatches(scope){if(!scope||!this.doc)return false;const now=this.renderScope();return Object.keys(now).every(key=>Object.is(now[key],scope[key]))}
 cachedRender(){return this.lastResult&&this.scopeMatches(this.lastResultScope)?this.lastResult:null}
 openVolumeEnvelope(){this.open();this.ensureScratchSelection();this.addNode('gain');this.activeParam='gainDb';this.refresh()}
 nodeDisplayLabel(/** @type {import('../ts/wave/editorAndPaint').WaveEffectNode} */ node){
  if(node.type==='liveRoomEQ')return 'Live-Room EQ · Offline';
  if(node.type==='vstPlugin')return node.pluginName?(node.pluginName+(node.pluginFormat?' · '+node.pluginFormat:'')):'VST3 / LV2 / AU Plug-in';
  const effect=registry().find(x=>x.type===node.type)||{label:node.type};
  return displayEffect(effect);
 }
   drawChain() {
     this.retainExpandedScratchHeight();
     this.chainElement.replaceChildren();
     if (!this.nodes.length) {
       this.chainElement.append(
         $(
           "div",
           { class: "xwe-small" },
           "No active effect stages. " +
             (this.activeWorkspace === "scratch" ? "Scratchpad unchanged." : "Project unchanged.")
         )
       );
       return;
     }
     for (const [index, node] of this.nodes.entries()) {
       const label = this.nodeDisplayLabel(node),
         slot = $("div", { class: "xwe-node", "data-active": String(node.id === this.activeNode) }),
         enabled = $("input", {
           type: "checkbox",
           "aria-label": label + " enabled",
           onchange: () => {
             node.enabled = enabled.checked;
             this.invalidate();
           }
         });
       enabled.checked = node.enabled;
       slot.append(
         enabled,
         button(label, () => {
           this.activeNode = node.id;
           this.activeParam = null;
           this.eqVisible = node.type === "liveRoomEQ";
           this.invalidate();
           this.refresh();
         }),
         button(
           "‹",
           () => {
             if (index) {
               [this.nodes[index - 1], this.nodes[index]] = [node, this.nodes[index - 1]];
               this.invalidate();
               this.refresh();
             }
           },
           { title: "Move effect earlier" }
         ),
         button(
           "›",
           () => {
             if (index < this.nodes.length - 1) {
               [this.nodes[index + 1], this.nodes[index]] = [node, this.nodes[index + 1]];
               this.invalidate();
               this.refresh();
             }
           },
           { title: "Move effect later" }
         ),
         button(
           "×",
           () => {
             this.nodes.splice(index, 1);
             if (node.type === "liveRoomEQ") {
               this.eqLastConfigs?.delete(node.eqSourceKey);
               root.__XenWaveOfflineEQ?.drop(node.eqSourceKey);
             } else if (node.type === "vstPlugin" && node.vstStageKey) {
               void root.__XenDesktop?.wavePlugin?.close?.(node.vstStageKey);
             }
             this.activeNode = this.nodes[Math.max(0, index - 1)]?.id;
             this.eqVisible = this.currentNode()?.type === "liveRoomEQ";
             this.invalidate();
             this.refresh();
           },
           { title: "Remove effect" }
         )
       );
       this.chainElement.append(slot);
     }
   }
 drawParameters(){
  this.parametersElement.replaceChildren();
  this.laneSelect.replaceChildren();
  const node=this.currentNode();
  if(this.laneHead)this.laneHead.hidden=!node||node.type==='liveRoomEQ';
  if(!node){
   this.parametersElement.append($('div',{class:'xwe-small xwe-mod-empty-hint','data-xwe-mod-empty-hint':'true'},'Add an effect above (+ Effect) to sculpt parameters, draw Morph curves, or open Parameter Modulation (Env Follower · Brightness · Synced LFO · Forge Carrier).'));
   this.syncModStrip();
   return;
  }
  if(node.type==='liveRoomEQ'){
   this.curveHint.textContent='Original XenSonar Live-Room EQ · Offline. Paint in the EQ panel, then Preview FX or Apply / Bake.';
   this.syncModStrip();
   return;
  }
  if(node.type==='vstPlugin'){
   const row=$('div',{class:'xwe-field xwe-param-full','data-xwe-vst-row':'true'});
   const sel=$('select',{'aria-label':'VST3 / LV2 / AU Plug-in','data-xwe-vst-select':'true'});
   const list=this.vstPlugins||[];
   if(!list.length){
    sel.append($('option',{value:''},this.vstPluginsLoaded?'No effect plug-ins found — click Scan Plug-ins':'Loading scanned plug-ins…'));
    if(!this.vstPluginsLoaded)void this.refreshVstPlugins(true);
   }else{
    sel.append($('option',{value:''},'— Choose VST3 / LV2 / AU effect ('+list.length+') —'));
    for(const p of list){
     const txt=p.name+(p.vendor?' · '+p.vendor:'')+(p.format?' ['+p.format+']':'');
     sel.append($('option',{value:p.id},txt));
    }
    if(node.pluginId&&!list.some(p=>p.id===node.pluginId)){
     sel.append($('option',{value:node.pluginId},(node.pluginName||node.pluginId)+' (not scanned)'));
    }
   }
   sel.value=node.pluginId||'';
   sel.addEventListener('change',()=>{
    const prevKey=node.vstStageKey;
    const picked=list.find(p=>p.id===sel.value)||null;
    if(prevKey)void root.__XenDesktop?.wavePlugin?.close?.(prevKey);
    node.pluginId=picked?.id||'';
    node.pluginName=picked?.name||'';
    node.pluginVendor=picked?.vendor||'';
    node.pluginFormat=picked?.format||'';
    node.vstStateB64='';
    node.vstStateRev=(node.vstStateRev||0)+1;
    this.invalidate();this.refresh();
    if(picked)this.setStatus(picked.name+' selected · click Open Plugin UI, Preview FX, or Apply / Bake.');
   });
   const openBtn=button('Open Plugin UI',()=>void this.openVstEditor(node),{class:'xwe-primary','data-xwe-vst-open':'true',title:'Open the plug-in’s native VST3 / LV2 / AU window to tweak parameters'});
   openBtn.disabled=!node.pluginId;
   const scanBtn=button('Scan Plug-ins…',()=>{root.__XenDesktop?.scanPlugins?.()},{'data-xwe-vst-scan':'true',title:'Scan system folders for VST3, LV2 and AudioUnit plug-ins'});
   const refreshBtn=button('↻',()=>{void this.refreshVstPlugins(true)},{title:'Refresh scanned plug-in list'});
   row.append(sel,openBtn,scanBtn,refreshBtn);
   this.parametersElement.append(row);
  }
  const effect=registry().find(x=>x.type===node.type);
  const defs=definitions(effect);
  for(const [key,meta] of defs){
   if(meta.automatable!==false&&meta.automateAllowed!==false){
    const label=meta.label||key;
    this.laneSelect.append($('option',{value:key},label+(meta.unit?' · '+meta.unit:'')));
   }
  }
  const laneOptions=Array.from(this.laneSelect.options||[]);
  if(!laneOptions.some(o=>o.value===this.activeParam))this.activeParam=laneOptions[0]?.value||null;
  if(this.activeParam)this.laneSelect.value=this.activeParam;
  const snapValue=(raw,meta)=>{
   const lo=Number.isFinite(meta.min)?meta.min:-Infinity,hi=Number.isFinite(meta.max)?meta.max:Infinity;
   let v=clamp(raw,lo,hi);
   if(Number.isFinite(meta.step)&&meta.step>0){
    const base=Number.isFinite(meta.min)?meta.min:0;
    v=clamp(Math.round((v-base)/meta.step)*meta.step+base,lo,hi);
   }
   const span=Number.isFinite(lo)&&Number.isFinite(hi)?hi-lo:1;
   const dec=Number.isFinite(meta.step)&&meta.step>=1?0:(span>=500?(Math.abs(v)<10?1:0):(span>=10?1:2));
   const p=Math.pow(10,dec);
   return Math.round(v*p)/p;
  };
  for(const [key,meta] of defs){
   const label=meta.label||key;
   const opts=(dsp()?.graphOptions?.(node.type,key))||meta.options||null;
   const automatable=meta.automatable!==false&&meta.automateAllowed!==false;
   if(opts&&opts.length){
    const row=$('label',{class:'xwe-field xwe-param-select-row','data-xwe-param-row':key});
    const input=$('select',{'aria-label':label,'data-xwe-param':key,onchange:()=>{
     node.params[key]=clamp(Number(input.value),meta.min??-Infinity,meta.max??Infinity);
     this.invalidate();this.requestMorphRefresh();
    }});
    opts.forEach((name,i)=>{if(i>=meta.min&&i<=meta.max)input.append($('option',{value:String(i)},name))});
    input.value=String(node.params[key]);
    row.append($('span',{class:'xwe-param-label-text'},label),input);
    this.parametersElement.append(row);
    continue;
   }
   const row=$('div',{class:'xwe-field xwe-param-row','data-xwe-param-row':key,'data-lane-active':String(key===this.activeParam)});
   const lo=Number.isFinite(meta.min)?meta.min:0,hi=Number.isFinite(meta.max)?meta.max:1;
   const defVal=Number.isFinite(meta.default)?meta.default:lo;
   const curVal=Number.isFinite(Number(node.params[key]))?clamp(Number(node.params[key]),lo,hi):defVal;
   node.params[key]=curVal;
   const numInput=$('input',{
    type:'number',class:'xwe-param-num',min:meta.min,max:meta.max,
    step:meta.step||(hi-lo>100?1:.01),'aria-label':label,'data-xwe-param':key
   });
   const slider=$('input',{
    type:'range',class:'xwe-param-slider',min:'0',max:'1000',step:'1',
    'aria-label':label+' slider','data-xwe-param-slider':key,
    title:`${label} · drag to adjust · double-click to reset (${defVal}${meta.unit?' '+meta.unit:''})`
   });
   const applyVal=(next,{fromSlider=false}={})=>{
    const v=fromSlider?snapValue(next,meta):clamp(next,lo,hi);
    node.params[key]=v;
    numInput.value=String(v);
    const norm=clamp(this.normalized(v,meta),0,1);
    slider.value=String(Math.round(norm*1000));
    slider.style?.setProperty?.('--xwe-pct',(norm*100).toFixed(2)+'%');
    this.invalidate();
    this.requestMorphRefresh();
   };
   const resetDefault=(/** @type {Xen.FieldInput | null | undefined} */ e)=>{
    e?.preventDefault?.();
    applyVal(defVal);
   };
   const initNorm=clamp(this.normalized(curVal,meta),0,1);
   numInput.value=String(curVal);
   slider.value=String(Math.round(initNorm*1000));
   slider.style?.setProperty?.('--xwe-pct',(initNorm*100).toFixed(2)+'%');
   slider.addEventListener('input',()=>{
    const raw=this.denormalized(clamp(Number(slider.value)/1000,0,1),meta);
    applyVal(raw,{fromSlider:true});
   });
   slider.addEventListener('dblclick',resetDefault);
   numInput.addEventListener('change',()=>{
    const parsed=Number(numInput.value);
    applyVal(Number.isFinite(parsed)?parsed:curVal);
   });
   const lblBtn=$('button',{
    type:'button',class:'xwe-param-label',
    'data-automatable':String(automatable),
    title:(automatable?'Click to focus automation lane · ':'')+'Double-click to reset to default ('+defVal+(meta.unit?' '+meta.unit:'')+')',
    onclick:()=>{
     if(!automatable)return;
     this.activeParam=key;
     this.laneSelect.value=key;
     this.modGestureBase=null;
     this.syncParamLaneHighlights();
     this.syncModStrip();
     this.requestMorphRefresh();
    }
   },label);
   lblBtn.addEventListener('dblclick',resetDefault);
   const numWrap=$('span',{class:'xwe-param-readout'});
   numWrap.append(numInput,$('span',{class:'xwe-small xwe-param-unit'},meta.unit||''));
   if(automatable){
    const pCfg=node.modConfig?.[key];
    const pModOn=!!(pCfg&&Math.abs(pCfg.depth||0)>=1);
    const pModBtn=button(pModOn?`Mod ${pCfg.depth>0?'+':''}${Math.round(pCfg.depth)}%`:'Mod',()=>{
     this.activeParam=key;
     this.laneSelect.value=key;
     this.modGestureBase=null;
     this.modStripOpen=true;
     this.syncParamLaneHighlights();
     this.syncModStrip();
     this.requestMorphRefresh();
     this.modStrip?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
    },{
     class:'xwe-param-mod-btn',
     'data-xwe-param-mod':key,
     'data-mod-active':String(pModOn),
     title:`Modulate ${label} via Env Follower, Brightness, Synced LFO, or Forge Carrier`
    });
    numWrap.append(pModBtn);
   }
   row.append(lblBtn,slider,numWrap);
   this.parametersElement.append(row);
  }
  if(node.type==='denoise'){
   const row=$('div',{class:'xwe-field xwe-param-full','data-xwe-noise-row':'true'});
   row.append($('span',{},node.noiseProfile?'Learned profile: '+fmt(node.noiseProfile.frames/node.noiseProfile.sampleRate,2)+' s of noise':'No learned profile (Auto is used)'),button(node.noiseProfile?'Re-learn from selection':'Learn from selection',()=>this.learnNoiseProfile(node)));
   this.parametersElement.append(row);
  }
  this.curveHint.textContent=`Target: ${fmt(node.targetRange.start/this.doc.sampleRate)}–${fmt(node.targetRange.end/this.doc.sampleRate)} s · ${node.channels==='all'?'L/R linked':node.channels} · Drag points; double-click to delete. Untouched automation uses the constant value.`;
  this.syncModStrip();
 }
 defaultModConfig(){return{source:'env',depth:0,smoothMs:35,shape:'sine',cycles:2,phaseDeg:0,read:'pitch',mode:'replace',invert:false}}
 activeModConfig(create=false){
  const node=this.currentNode(),key=this.activeParam;
  if(!node||!key)return this.defaultModConfig();
  if(!node.modConfig)node.modConfig={};
  if(create&&!node.modConfig[key])node.modConfig[key]=this.defaultModConfig();
  return node.modConfig[key]||this.defaultModConfig();
 }
 toggleModStrip(force){
  this.modStripOpen=typeof force==='boolean'?force:!this.modStripOpen;
  if(this.modStripOpen&&this.fxFocus!=='morph')this.setFxFocus('morph');
  this.syncModStrip();
 }
 buildModStrip(){
  const strip=$('div',{class:'xwe-mod-strip xwe-hidden','data-xwe-mod-strip':'true'});
  const head=$('div',{class:'xwe-mod-head'});
  /** @type {HTMLSpanElement} */ this.modTitleEl=$('span',{class:'xwe-mod-title'},'◈ Parameter Modulation');
  /** @type {HTMLSpanElement} */ this.modTargetEl=$('span',{class:'xwe-mod-target','data-xwe-mod-target':'true'},'');
  head.append(this.modTitleEl,this.modTargetEl);
  const row=$('div',{class:'xwe-mod-row'});
  /** @type {HTMLSelectElement} */ this.modSourceEl=$('select',{'aria-label':'Modulation source','data-xwe-mod-source':'true'});
  this.modSourceEl.append(
   $('option',{value:'env'},'Env Follower'),
   $('option',{value:'bright'},'Brightness'),
   $('option',{value:'lfo'},'Synced LFO'),
   $('option',{value:'carrier'},'Forge Carrier')
  );
  /** @type {HTMLInputElement} */ this.modDepthEl=$('input',{type:'range',min:'-100',max:'100',step:'1',value:'0',class:'xwe-mod-range','aria-label':'Modulation depth','data-xwe-mod-depth':'true'});
  /** @type {HTMLSpanElement} */ this.modDepthReadout=$('span',{class:'xwe-mod-val','data-xwe-mod-depth-val':'true'},'0%');
  const depthWrap=$('label',{class:'xwe-mod-ctrl',title:'Bipolar depth · positive pushes up, negative ducks down'});
  depthWrap.append($('span',{},'Depth'),this.modDepthEl,this.modDepthReadout);

  /** @type {HTMLInputElement} */ this.modSmoothEl=$('input',{type:'range',min:'5',max:'250',step:'1',value:'35',class:'xwe-mod-range xwe-mod-range-sm','aria-label':'Follower smoothing','data-xwe-mod-smooth':'true'});
  /** @type {HTMLSpanElement} */ this.modSmoothVal=$('span',{class:'xwe-mod-val'},'35 ms');
  /** @type {HTMLLabelElement} */ this.modSmoothWrap=$('label',{class:'xwe-mod-ctrl'});
  this.modSmoothWrap.append($('span',{},'Smooth'),this.modSmoothEl,this.modSmoothVal);

  /** @type {HTMLSelectElement} */ this.modShapeEl=$('select',{'aria-label':'LFO shape','data-xwe-mod-shape':'true'});
  this.modShapeEl.append(
   $('option',{value:'sine'},'Sine'),
   $('option',{value:'triangle'},'Tri'),
   $('option',{value:'sawDown'},'Saw ↓'),
   $('option',{value:'sawUp'},'Saw ↑'),
   $('option',{value:'step'},'Step')
  );
  /** @type {HTMLInputElement} */ this.modCyclesEl=$('input',{type:'range',min:'0.5',max:'16',step:'0.5',value:'2',class:'xwe-mod-range xwe-mod-range-sm','aria-label':'LFO cycles','data-xwe-mod-cycles':'true'});
  /** @type {HTMLSpanElement} */ this.modCyclesVal=$('span',{class:'xwe-mod-val'},'2×');
  /** @type {HTMLInputElement} */ this.modPhaseEl=$('input',{type:'range',min:'0',max:'360',step:'15',value:'0',class:'xwe-mod-range xwe-mod-range-xs','aria-label':'LFO phase','data-xwe-mod-phase':'true'});
  /** @type {HTMLSpanElement} */ this.modPhaseVal=$('span',{class:'xwe-mod-val'},'0°');
  const cycWrap=$('label',{class:'xwe-mod-ctrl'});
  cycWrap.append($('span',{},'Cyc'),this.modCyclesEl,this.modCyclesVal);
  const phWrap=$('label',{class:'xwe-mod-ctrl'});
  phWrap.append($('span',{},'Ø'),this.modPhaseEl,this.modPhaseVal);
  /** @type {HTMLSpanElement} */ this.modLfoWrap=$('span',{class:'xwe-mod-group'});
  this.modLfoWrap.append(this.modShapeEl,cycWrap,phWrap);

  /** @type {HTMLSelectElement} */ this.modCarrierReadEl=$('select',{'aria-label':'Carrier signal','data-xwe-mod-carrier-read':'true'});
  this.modCarrierReadEl.append($('option',{value:'pitch'},'Pitch Contour'),$('option',{value:'energy'},'Energy'));
  /** @type {HTMLSpanElement} */ this.modCarrierWrap=$('span',{class:'xwe-mod-group'});
  this.modCarrierWrap.append(this.modCarrierReadEl);

  /** @type {HTMLSelectElement} */ this.modModeEl=$('select',{'aria-label':'Modulation combine mode','data-xwe-mod-mode':'true',title:'Replace overwrites the automation lane; Add modulates on top of your drawn Morph curve'});
  this.modModeEl.append($('option',{value:'replace'},'Replace'),$('option',{value:'add'},'Add to Curve'));

  /** @type {HTMLButtonElement} */ this.modInvertBtn=button('Inv',()=>{
   const cfg=this.activeModConfig(true);
   cfg.invert=!cfg.invert;
   if(Math.abs(cfg.depth)<1)cfg.depth=60;
   this.applyModulation({commitHistory:true});
  },{class:'xwe-mod-mini','data-xwe-mod-invert':'true','aria-pressed':'false',title:'Invert modulation polarity'});

  /** @type {HTMLButtonElement} */ this.modClearBtn=button('Clear',()=>this.clearModulation(),{class:'xwe-mod-mini','data-xwe-mod-clear':'true',title:'Clear modulation and flatten this automation lane'});
  /** @type {HTMLSpanElement} */ this.modNoteEl=$('span',{class:'xwe-mod-note','data-xwe-mod-note':'true'},'');

  const onChange=(autoDepth=false)=>{
   const cfg=this.activeModConfig(true);
   cfg.source=this.modSourceEl.value;
   cfg.depth=Number(this.modDepthEl.value)||0;
   cfg.smoothMs=Number(this.modSmoothEl.value)||35;
   cfg.shape=this.modShapeEl.value;
   cfg.cycles=Number(this.modCyclesEl.value)||2;
   cfg.phaseDeg=Number(this.modPhaseEl.value)||0;
   cfg.read=this.modCarrierReadEl.value;
   cfg.mode=this.modModeEl.value;
   if(autoDepth&&Math.abs(cfg.depth)<1){
    cfg.depth=65;
    this.modDepthEl.value='65';
   }
   this.applyModulation({commitHistory:true});
  };
  this.modSourceEl.addEventListener('change',()=>onChange(true));
  this.modModeEl.addEventListener('change',()=>{this.modGestureBase=null;onChange(true)});
  this.modShapeEl.addEventListener('change',()=>onChange(true));
  this.modCarrierReadEl.addEventListener('change',()=>onChange(true));
  for(const sl of [this.modDepthEl,this.modSmoothEl,this.modCyclesEl,this.modPhaseEl]){
   sl.addEventListener('input',()=>onChange(false));
   sl.addEventListener('change',()=>{this.modGestureBase=null});
  }
  row.append(this.modSourceEl,depthWrap,this.modSmoothWrap,this.modLfoWrap,this.modCarrierWrap,this.modModeEl,this.modInvertBtn,this.modClearBtn);
  strip.append(head,row,this.modNoteEl);
  return strip;
 }
 syncModStrip(){
  if(!this.modStrip)return;
  const node=this.currentNode(),key=this.activeParam;
  const usable=!!(node&&key&&node.type!=='liveRoomEQ'&&node.type!=='offlineEQ');
  const cfg=this.activeModConfig(false);
  const active=usable&&Math.abs(cfg.depth||0)>=1;
  if(this.modToggleBtn){
   this.modToggleBtn.disabled=!usable;
   this.modToggleBtn.setAttribute('aria-pressed',String(this.modStripOpen&&usable));
   this.modToggleBtn.dataset.modActive=String(active);
   this.modToggleBtn.textContent=active?`Mod ${cfg.depth>0?'+':''}${Math.round(cfg.depth)}%`:'Parameter Mod';
  }
  if(this.parametersElement&&node){
   for(const btn of this.parametersElement.querySelectorAll('[data-xwe-param-mod]')){
    const pk=/** @type {string} */ (btn.getAttribute('data-xwe-param-mod'));
    const pc=node.modConfig?.[pk];
    const on=!!(pc&&Math.abs(pc.depth||0)>=1);
    btn.dataset.modActive=String(on);
    btn.dataset.modFocused=String(pk===key);
    btn.textContent=on?`Mod ${pc.depth>0?'+':''}${Math.round(pc.depth)}%`:'Mod';
   }
  }
  this.modStrip.classList.toggle('xwe-hidden',!(this.modStripOpen&&usable));
  if(!usable)return;
  if(this.modTargetEl){
   const meta=this.paramMeta();
   this.modTargetEl.textContent='→ '+(meta?.label||key);
  }
  this.modSourceEl.value=cfg.source||'env';
  this.modDepthEl.value=String(Math.round(cfg.depth||0));
  this.modDepthReadout.textContent=`${cfg.depth>0?'+':''}${Math.round(cfg.depth||0)}%`;
  this.modSmoothEl.value=String(Math.round(cfg.smoothMs||35));
  this.modSmoothVal.textContent=`${Math.round(cfg.smoothMs||35)} ms`;
  this.modShapeEl.value=cfg.shape||'sine';
  this.modCyclesEl.value=String(cfg.cycles||2);
  this.modCyclesVal.textContent=`${cfg.cycles||2}×`;
  this.modPhaseEl.value=String(Math.round(cfg.phaseDeg||0));
  this.modPhaseVal.textContent=`${Math.round(cfg.phaseDeg||0)}°`;
  this.modCarrierReadEl.value=cfg.read||'pitch';
  this.modModeEl.value=cfg.mode||'replace';
  this.modInvertBtn.setAttribute('aria-pressed',String(!!cfg.invert));
  const src=cfg.source||'env';
  this.modSmoothWrap.classList.toggle('xwe-hidden',src!=='env'&&src!=='bright');
  this.modLfoWrap.classList.toggle('xwe-hidden',src!=='lfo');
  this.modCarrierWrap.classList.toggle('xwe-hidden',src!=='carrier');
  if(src==='carrier'){
   const grid=typeof pe!=='undefined'&&pe?.getState?pe.getState()?.spectralData:null;
   const mod=root.__XenWaveModW01;
   const probe=mod&&grid?mod.extractCarrierContour(grid,{steps:16,read:cfg.read}):{hasSignal:false};
   this.modNoteEl.textContent=probe.hasSignal?'Reading live SpectralForge Carrier figure.':'SpectralForge Workbench is currently empty — paint or load a Carrier figure to modulate from it.';
   this.modNoteEl.classList.toggle('xwe-hidden',false);
  }else{
   this.modNoteEl.textContent='';
   this.modNoteEl.classList.toggle('xwe-hidden',true);
  }
 }
 applyModulation({commitHistory=true}={}){
  const mod=root.__XenWaveModW01,node=this.currentNode(),key=this.activeParam,doc=this.doc;
  if(!mod||!node||!key||!doc)return;
  const cfg=this.activeModConfig(true);
  const range=node.targetRange;
  if(!range||range.end<=range.start)return;
  const gestureKey=`${doc.id}:${node.id}:${key}:${cfg.mode}`;
  if(!this.modGestureBase||this.modGestureBase.key!==gestureKey){
   if(commitHistory)this.laneHistory();
   const existing=node.automation[key];
   this.modGestureBase={key:gestureKey,points:existing?.points?existing.points.map(p=>({...p})):null,interpolation:existing?.interpolation||'linear'};
  }
  const depth=clamp((Number(cfg.depth)||0)/100,-1,1);
  const meta=this.paramMeta();
  if(Math.abs(depth)<0.005){
   if(this.modGestureBase.points&&cfg.mode==='add')node.automation[key]={interpolation:this.modGestureBase.interpolation,points:this.modGestureBase.points.map(p=>({...p}))};
   else delete node.automation[key];
   this.invalidate();this.syncModStrip();this.requestMorphRefresh();
   return;
  }
  let /** @type {Float32Array | null} */ signal=null,bipolar=false;
  const steps=96;
  if(cfg.source==='env'){
   signal=mod.analyzeEnvelope(doc.channels,range.start,range.end,doc.sampleRate,{steps,smoothMs:cfg.smoothMs});
  }else if(cfg.source==='bright'){
   signal=mod.analyzeBrightness(doc.channels,range.start,range.end,doc.sampleRate,{steps,smoothMs:cfg.smoothMs});
  }else if(cfg.source==='lfo'){
   signal=mod.generateLfo({steps,shape:cfg.shape,cycles:cfg.cycles,phaseDeg:cfg.phaseDeg});
   bipolar=true;
  }else if(cfg.source==='carrier'){
   const grid=typeof pe!=='undefined'&&pe?.getState?pe.getState()?.spectralData:null;
   const res=mod.extractCarrierContour(grid,{steps,read:cfg.read});
   signal=res.signal;
   if(!res.hasSignal){
    this.syncModStrip();
    this.setStatus('Forge Carrier workbench is empty — paint a figure in SpectralForge to drive modulation.');
    return;
   }
  }
  if(!signal)return;
  const lane=mod.buildAutomationPoints({
   basePoints:this.modGestureBase.points,
   baseValue:Number(node.params[key]),
   signal,
   meta,
   range,
   depth,
   mode:cfg.mode,
   bipolar,
   invert:!!cfg.invert,
   interpolation:this.interpolation?.value||'linear'
  });
  node.automation[key]=lane;
  this.invalidate();
  this.syncModStrip();
  this.requestMorphRefresh();
  const srcLabel=cfg.source==='env'?'Envelope':cfg.source==='bright'?'Brightness':cfg.source==='lfo'?`LFO (${cfg.cycles}×)`:'Forge Carrier';
  this.setStatus(`Mod · ${meta.label||key} ← ${srcLabel} (${cfg.depth>0?'+':''}${Math.round(cfg.depth)}%)`);
 }
 clearModulation(){
  const node=this.currentNode(),key=this.activeParam;
  if(!node||!key)return;
  this.laneHistory();
  if(node.modConfig&&node.modConfig[key])node.modConfig[key].depth=0;
  delete node.automation[key];
  this.modGestureBase=null;
  this.invalidate();
  this.syncModStrip();
  this.requestMorphRefresh();
  this.setStatus('Modulation cleared.');
 }
 syncParamLaneHighlights(){
  this.parametersElement?.querySelectorAll?.('[data-xwe-param-row]').forEach(el=>{
   if(el.dataset)el.dataset.laneActive=String(el.dataset.xweParamRow===this.activeParam);
  });
 }
 paramMeta(){const node=this.currentNode(),effect=registry().find(x=>x.type===node?.type);return definitions(effect).find(([key])=>key===this.activeParam)?.[1]||{min:0,max:1,default:0}}
 activeLane(create=false){const node=this.currentNode();if(!node||!this.activeParam)return null;if(create&&!node.automation[this.activeParam])node.automation[this.activeParam]={points:[],interpolation:'linear'};return node.automation[this.activeParam]}
 laneHistory(){const node=this.currentNode();if(!node)return;this.curveHistory||=[];this.curveHistory.push({id:node.id,param:this.activeParam,lane:this.activeLane()?JSON.parse(JSON.stringify(this.activeLane())):null});if(this.curveHistory.length>40)this.curveHistory.shift()}
 laneUndo(){const item=this.curveHistory?.pop();if(!item)return;const node=this.nodes.find(x=>x.id===item.id);if(!node)return;if(item.lane)node.automation[item.param]=item.lane;else delete node.automation[item.param];this.activeNode=node.id;this.activeParam=item.param;this.invalidate();this.refresh()}
 lanePaste(){if(!laneClipboard||!this.currentNode())return;this.laneHistory();const node=/** @type {import('../ts/wave/editorAndPaint').WaveEffectNode} */ (this.currentNode()),points=laneClipboard.points||[],lo=points[0]?.frame??node.targetRange.start,hi=points[points.length-1]?.frame??node.targetRange.end,meta=this.paramMeta();node.automation[this.activeParam]={interpolation:laneClipboard.interpolation,points:points.map(p=>({frame:Math.round(node.targetRange.start+(p.frame-lo)/Math.max(1,hi-lo)*(node.targetRange.end-node.targetRange.start-1)),value:clamp(p.value,meta.min,meta.max)}))};this.invalidate();this.requestMorphRefresh()}
 normalized(/** @type {number} */ value,meta){const lo=meta.min??0,hi=meta.max??1;return (meta.scale==='log'||meta.log===true)&&lo>0?Math.log(clamp(value,lo,hi)/lo)/Math.log(hi/lo):(value-lo)/Math.max(1e-12,hi-lo)}
 denormalized(/** @type {number} */ value,meta){const lo=meta.min??0,hi=meta.max??1;return (meta.scale==='log'||meta.log===true)&&lo>0?lo*Math.pow(hi/lo,value):lo+(hi-lo)*value}
 requestMorphRefresh(){this.options.onViewChange?.()}
 // W04: small data adapter only. G$ (shared MWCM) owns every curve gesture, brush,
 // warp, visual and undo button. W01 remains the owner of offline PCM automation.
 nativeMorphBinding(){
  const node=this.currentNode(),key=this.activeParam,host=this.nativeMorphHost;
  if(!this.overlay||!host||!node||!key||!this.doc)return null;
  const meta=this.paramMeta(),range=node.targetRange;
  if(range.end<=range.start)return null;
  const base=Number(node.params[key]),center=clamp(this.normalized(base,meta),0,1);
  const min=Math.max(0,Number.isFinite(meta.min)?meta.min:0),max=Number.isFinite(meta.max)?meta.max:1;
  const toSigned=value=>{const n=clamp(this.normalized(value,meta),0,1);return clamp(n>=center?(n-center)/Math.max(1e-7,1-center):(n-center)/Math.max(1e-7,center),-1,1)};
  const toValue=(/** @type {number} */ value)=>this.denormalized(clamp(center+(value>=0?(1-center)*value:center*value),0,1),meta);
  const lane=node.automation[key],points=lane?.points?.slice().sort((a,b)=>a.frame-b.frame)||[];
  const read=count=>{
   if(!points.length)return new Array(count).fill(0);
   let index=0;
   return Array.from({length:count},(_,j)=>{
    const frame=range.start+(range.end-range.start-1)*j/Math.max(1,count-1);
    while(index+1<points.length&&points[index+1].frame<=frame)index++;
    const a=points[index],b=points[index+1];
    if(frame<=points[0].frame)return toSigned(points[0].value);
    if(!b||lane.interpolation==='hold')return toSigned(a.value);
    const t=clamp((frame-a.frame)/Math.max(1,b.frame-a.frame),0,1);
    return toSigned(this.denormalized(this.normalized(a.value,meta)*(1-t)+this.normalized(b.value,meta)*t,meta));
   });
  };
  return {host,key:this.doc.id+':'+node.id+':'+key,title:(meta.label||key)+' · Morph',expand:()=>this.setFxFocus('morph'),read,
   capture:()=>this.laneHistory(),undo:()=>this.laneUndo(),canUndo:!!this.curveHistory?.length,
   commit:(signed,message)=>{
    if(!this.nodes.includes(node)||!this.overlay)return;
    const values=Array.from(signed||[]);
    if(values.length<2)return;
    const steps=new Map();
    for(let j=0;j<values.length;j++){
     const frame=Math.round(range.start+(range.end-range.start-1)*j/(values.length-1));
     steps.set(frame,{frame,value:clamp(toValue(clamp(Number(values[j])||0,-1,1)),meta.min,meta.max)});
    }
    if(values.every(v=>Math.abs(Number(v)||0)<1e-7))delete node.automation[key];
    else node.automation[key]={interpolation:lane?.interpolation||'linear',points:[...steps.values()]};
    this.invalidate();this.setStatus('MWCM · '+(message||`${meta.label||key} painted`));this.requestMorphRefresh();
   }};
 }
 async render(){
  if(this.doc.selection.end<=this.doc.selection.start)throw Error('No active time range · select a purple region before Preview FX or Apply.');
  this.syncFxTargetsToSelection();
  this.abort('replace');
  const tok=++this.renderToken,c=new AbortController(),jid='w01-'+(++serial);/** @type {AbortController | null} */ this.controller=c;/** @type {string | null} */ this.activeJobId=jid;
  const doc=this.doc,rev=doc.revision,nodes=this.bypass?[]:this.offlineDSPNodes(),ab=()=>new DOMException('Outdated render discarded.','AbortError');
  this.beginComputeFeedback(tok);
  try{
   if(this.paint?.dirty&&!this.paint?.bypassPreview&&this.paint?.needsRender?.()){
    this.setStatus('Finishing spectral render before Offline FX…');
    const ok=await this.paint.ensureRendered();
    if(c.signal.aborted||tok!==this.renderToken||this.doc!==doc||doc.revision!==rev)throw ab();
    if(!ok&&this.paint?.dirty)throw Error('Spectral render failed before Offline FX preview.');
   }
   const sc=this.renderScope(),chs=(this.paint?.previewChannels?.())||doc.channels;
   this.setStatus('Offline rendering…');
   const r=await dsp().render({jobId:jid,documentId:doc.id,revision:rev,sampleRate:doc.sampleRate,channels:chs,range:this.range(),nodes:JSON.parse(JSON.stringify(nodes)),tailMode:this.tailSelect?.value||'extend'},{signal:c.signal,onProgress:p=>{
    if(tok!==this.renderToken||(p&&typeof p==='object'&&p.jobId&&p.jobId!==jid)||!this.progressElement||this.computeJob?.token!==tok)return;
    this.progressElement.value=Math.max(0,Math.min(1,typeof p==='number'?p:(p.progress||0)));
   }});
   if(c.signal.aborted||!this.scopeMatches(sc)||(r?.jobId&&r.jobId!==jid))throw ab();
   this.lastResult=r;this.lastResultScope=sc;this.setStatus('Offline render ready · '+r.frames+' frames.');return r;
  }finally{
   if(this.controller===c)this.controller=null;
   if(this.activeJobId===jid)this.activeJobId=null;
   this.finishComputeFeedback(tok);
  }
 }
 canUndoDocument(){return !!this.paint?.canUndo()||!!this.doc?.history?.past?.length||!!this.maskUndo?.length}
 takeMaskUndo(){const top=this.maskUndo?.[this.maskUndo.length-1];if(top==null||top.at<(this.doc?.history?.past?.length||0))return false;this.maskUndo.pop();globalThis.dispatchEvent(new CustomEvent('xensonar:mask-undo-run'));
  /* UNDO-MASK-03: a stray click collapses the mask to a caret only in THIS editor (the host still holds the old loop); the editor's own selection is put back too */
  if(this.doc&&Number.isFinite(top.start)&&Number.isFinite(top.end)&&top.end>top.start&&top.end<=this.doc.frames){this.doc=core().setSelection(this.doc,top.start,top.end);this.refresh(false);this.applySelection();this.options.onViewChange?.()}
  this.setStatus('Loop mask / bar count restored (undo).');if(this.undoApplyButton)this.undoApplyButton.disabled=!this.canUndoDocument();return true}
 async undoDocument(){if(this.canUndoDocument())await this.runEdit('undo');else this.setStatus('Nothing to undo.')}
 async applyChain(){try{
  if(this.paint?.dirty){
   if(!this.nodes?.length){await this.paint.apply();return}
   if(!await this.commitPendingSpectral('Apply / Bake'))return;
  }
  const d=this.doc,rev=d?.revision,s=d?.selection,s0=s?.start,s1=s?.end;
  const r=this.cachedRender()||await this.render(),cur=this.doc,cs=cur?.selection;
  if(!cur||cur!==d||cur.revision!==rev||!cs||cs.start!==s0||cs.end!==s1||this.cachedRender()!==r)throw new DOMException('Selection or FX changed during rendering.','AbortError');
  const next=core().commitRender(cur,r);
  await this.publish(next,this.activeWorkspace==='scratch'?'Effect chain applied to scratchpad':'Effect chain applied to project',{consumeChain:true});
 }catch(error){if(error.name!=='AbortError')this.setStatus(error.message)}}

 invalidatePlayheadGeo(){
  this.loopClockGeo=null;
  for(const entry of this.playheadElements||[])entry.geo=null;
 }
 attachPlayheadGeoObserver(canvases){
  if(this._phGeoCleanup)return;
  const inv=()=>this.invalidatePlayheadGeo();
  const ro=typeof root.ResizeObserver==='function'?new root.ResizeObserver(inv):null;
  const observed=new Set();
  for(const c of canvases||[]){
   if(!c)continue;
   if(ro&&(typeof Element==='undefined'||c instanceof Element)&&!observed.has(c)){try{ro.observe(c);observed.add(c)}catch{}}
   if(c.parentElement&&ro&&(typeof Element==='undefined'||c.parentElement instanceof Element)&&!observed.has(c.parentElement)){try{ro.observe(c.parentElement);observed.add(c.parentElement)}catch{}}
  }
  root.addEventListener?.('resize',inv,{passive:true});
  root.addEventListener?.('scroll',inv,{passive:true,capture:true});
  /** @type {Set<any> | null} */ this._phObserved=observed;
  this._phGeoCleanup=()=>{this._phObserved=null;ro?.disconnect();root.removeEventListener?.('resize',inv);root.removeEventListener?.('scroll',inv,{capture:true});this._phGeoCleanup=null};
 }
 detachPlayheadGeoObserver(){this._phGeoCleanup?.()}
 ensurePlayheads(){
  const canvases=this.activeWorkspace==='scratch'?[this.scratchCanvas]:[this.options.overviewCanvas,this.options.detailCanvas];
  if(this.playheadElements?.length===canvases.length&&this.playheadElements.every((entry,i)=>entry.canvas===canvases[i]))return;
  for(const entry of this.playheadElements||[])entry.el.remove();
  this.playheadElements=[];
  this.detachPlayheadGeoObserver();
  for(const canvas of canvases){
   if(!canvas?.parentElement)continue;
   const parent=canvas.parentElement;
   if(!parent.classList.contains('xwe-playhead-owner'))parent.classList.add('xwe-playhead-owner');
   const el=$('div',{class:'xwe-playhead','data-active':'false','aria-hidden':'true'});
   const time=canvas===this.options.detailCanvas?$('span',{class:'xwe-playhead-time'}):null;if(time){if(typeof document.createTextNode==='function')time.append(document.createTextNode(''));el.append(time)}
   parent.append(el);this.playheadElements.push({canvas,parent,el,time,lastLabel:''});
  }
  this.attachPlayheadGeoObserver(canvases);
 }
 clearPlayheads(){
  if(this.transportRaf!=null){root.cancelAnimationFrame(this.transportRaf);this.transportRaf=null}
  this.transport=null;
  for(const entry of this.playheadElements||[])entry.el.remove();
  this.playheadElements=[];
  this.syncPlayButtonUI();
 }
 updatePlayheads(/** @type {number} */ rafMs){
  const t=this.transport;
  if(!t||!this.audioNode||!this.overlay)return;
  const ctx=this.audioContext,vc=globalThis.__XenVisualClock;
  let clock;
  if(vc&&t.vclk){
   clock=typeof vc.stepAudible==='function'?vc.stepAudible(t.vclk,ctx,t.startAudioTime,rafMs):vc.step(t.vclk,ctx,t.startAudioTime,rafMs);
  }else{
   const ctxNow=ctx.currentTime,ctxElapsed=Math.max(0,ctxNow-t.startAudioTime);
   const perfNow=(Number.isFinite(rafMs)?rafMs:performance.now())*.001;
   clock=ctxElapsed;
   if(ctx.state==='running'){
    if(!Number.isFinite(t.startPerf)){t.startPerf=perfNow;t.lastPerf=perfNow;t.smoothClock=ctxElapsed;t.rate=1}
    if(perfNow<t.startPerf){t.lastPerf=perfNow;t.smoothClock=0;clock=0}
    else{
     const prev=Math.max(t.startPerf,t.lastPerf),dt=Math.max(0,Math.min(.1,perfNow-prev));
     t.lastPerf=perfNow;
     let next=t.smoothClock+dt*(t.rate||1);
     const err=ctxElapsed-next;
     if(err>.35||err<-1.5){next=ctxElapsed;t.rate=1}
     else if(err<-.04){t.rate=Math.max(.25,Math.min(.95,1+err*2));next=Math.max(t.smoothClock,t.smoothClock+dt*t.rate)}
     else if(err>.04){t.rate=Math.max(1.02,Math.min(1.4,1+err*1.2));next=Math.max(t.smoothClock,t.smoothClock+dt*t.rate)}
     else{t.rate=1}
     t.smoothClock=next;clock=next;
    }
   }else{t.lastPerf=perfNow;t.smoothClock=ctxElapsed;t.rate=1}
  }
  const at=Math.min(t.endFrame,t.startFrame+clock*t.sampleRate);
  const owner=this.doc;
  if(!owner)return;
  const entries=this.playheadElements||[];
  /* Measure geometry ONLY on start or resize (zero forced layout reads during 60/120 Hz playback!) */
  for(const entry of entries){
   // Hidden canvases stay zero-sized until ResizeObserver invalidates the cache.
   if(!entry.geo||((!entry.geo.w||!entry.geo.h)&&!this._phObserved?.has(entry.canvas))){
    const {canvas,parent}=entry,c=canvas.getBoundingClientRect(),p=parent.getBoundingClientRect();
    entry.geo={dx:c.left-p.left+(parent.scrollLeft||0),dy:c.top-p.top+(parent.scrollTop||0),w:c.width,h:c.height};
   }
  }
  const snap=vc?vc.snapPx:(v=>v);
  for(const entry of entries){
   const {canvas,el,time}=entry,g=entry.geo;
   if(!g||!g.w||!g.h){
    if(entry.lastVisible){entry.lastVisible=false;el.dataset.active='false';el.style.display='none'}
    continue;
   }
   // Upper wave is the entire source; lower wave is the currently zoomed viewport.
   const overview=canvas===this.options.overviewCanvas;
   const scratch=canvas===this.scratchCanvas;
   /* PLAYHEAD-SCALE-01: the upper (overview) and the Scratchpad canvas show the DOCUMENT (0 .. doc.frames). t.sourceFrames is the length of what is playing: with an effect chain whose
      echo / reverb tail extends the render it is LONGER than the document, so the playhead ran too early on these canvases (the lower, viewport based one was right). Only the A · Original
      comparison plays a buffer of another length and keeps its own length. */
   const docFrames=t.mode==='original'?t.sourceFrames:Math.max(1,owner.frames);
   const min=scratch?0:overview?0:owner.viewport.start,max=scratch?docFrames:overview?docFrames:owner.viewport.end;
   const ratio=(at-min)/Math.max(1,max-min);
   const visible=ratio>=0&&ratio<=1;
   if(entry.lastVisible!==visible){entry.lastVisible=visible;el.dataset.active=String(visible);el.style.display=visible?'block':'none'}
   if(visible){
    const px=snap(g.dx+g.w*Math.max(0,Math.min(1,ratio))),py=snap(g.dy);
    if(entry.lastPx!==px||entry.lastPy!==py){entry.lastPx=px;entry.lastPy=py;el.style.transform=`translate3d(${px}px,${py}px,0)`}
    if(entry.lastH!==g.h){entry.lastH=g.h;el.style.height=g.h+'px'}
    if(time){
     const label=clockLabel(at/t.sampleRate);
     if(entry.lastLabel!==label){entry.lastLabel=label;if(time.firstChild&&time.firstChild.nodeType===3)time.firstChild.nodeValue=label;else time.textContent=label}
    }
   }
  }
  this.transportRaf=root.requestAnimationFrame(ts=>this.updatePlayheads(ts));
 }
 /** @param {string} mode @param {any} range @param {number} sr */
 startPlayhead(mode,range,sr,frames,startAt){
  if(this.transportRaf!=null){root.cancelAnimationFrame(this.transportRaf);this.transportRaf=null}
  this.ensurePlayheads();
  for(const entry of this.playheadElements||[]){entry.geo=null;entry.lastH=-1;entry.lastTop=NaN;entry.lastVisible=null;entry.lastPx=NaN;entry.lastPy=NaN;entry.lastLabel=''}
  const vc=globalThis.__XenVisualClock;
  const startAudioTime=Number.isFinite(startAt)?startAt:this.audioContext.currentTime;
  if(vc&&this.transport?.vclk)vc.invalidateAnchor?.(this.transport.vclk,this.audioContext,startAudioTime);
  try{root.__XenRuntimeHygiene?.audioContextRegistry?.register?.(/** @type {AudioContext} */(this.audioContext),{owner:'wave-editor-preview',kind:'preview',sampleRate:this.audioContext?.sampleRate,sinkId:this.audioContext?.sinkId||'default'})}catch{}
  const perfNow=performance.now()*.001,lead=Math.max(0,startAudioTime-this.audioContext.currentTime);
  const vclk=vc?vc.create(this.audioContext,startAudioTime):null;
  this.transport={mode,startAudioTime,startFrame:range.start,endFrame:range.end,sampleRate:sr,sourceFrames:frames,startPerf:perfNow+lead,lastPerf:perfNow,smoothClock:0,rate:1,vclk};
  this.syncPlayButtonUI();
  this.updatePlayheads(perfNow*1000);
 }
   stopAudio(opts = {}) {
     this.stopDetailRepair?.();
     this.stopStructureTransfer?.();
     this._previewPreparing = false;
     this._activePreviewBuffer = null;
     const stopTok = (this.playToken = (this.playToken || 0) + 1);
     if (this.audioNode) {
       const old = this.audioNode,
         oldGain = this.audioGain,
         oldStopGain = this.audioStopGain,
         ctx = this.audioContext;
       this.audioNode = null;
       this.audioGain = null;
       this.audioStopGain = null;
       try {
         old.onended = null;
       } catch {}
       const canFade =
         oldStopGain &&
         ctx &&
         ctx.state === "running" &&
         typeof oldStopGain.gain?.setValueAtTime === "function" &&
         typeof oldStopGain.gain?.linearRampToValueAtTime === "function";
       if (canFade) {
         try {
           const t0 = ctx.currentTime + 0.008;
           oldStopGain.gain.setValueAtTime(1, t0);
           oldStopGain.gain.linearRampToValueAtTime(0, t0 + 0.012);
           old.stop(t0 + 0.018);
           root.setTimeout(() => {
             try {
               old.disconnect();
             } catch {}
             try {
               oldGain?.disconnect();
             } catch {}
             try {
               oldStopGain?.disconnect();
             } catch {}
           }, 80);
         } catch {
           try {
             old.stop();
           } catch {}
           try {
             old.disconnect();
           } catch {}
           try {
             oldGain?.disconnect();
           } catch {}
           try {
             oldStopGain?.disconnect();
           } catch {}
         }
       } else {
         try {
           old.stop();
         } catch {}
         try {
           old.disconnect();
         } catch {}
         try {
           oldGain?.disconnect();
         } catch {}
         try {
           oldStopGain?.disconnect();
         } catch {}
       }
     }
     if (!opts.keepGridPreview) this.paint?.stopGridPreview?.();
     if (!opts.keepDonorPreview) this.paint?.stopDonorPreview?.();
     if (!opts.keepLoupe) this.paint?.loupeStop?.();
     this.clearPlayheads();
     if (!opts.keepContext && this.audioContext) {
       const ctx = this.audioContext;
       root.setTimeout(() => {
         if (this.playToken === stopTok && !this.audioNode && this.audioContext === ctx)
           ctx.suspend?.();
       }, 1200);
     }
   }
 /* PLAYHEAD-CLOCK: the running time above the Forge loop playhead (drawn on the canvas) as the same floating label the editor playhead carries */
 setLoopClock(sec){
  const canvas=this.options.detailCanvas,doc=this.doc;
  /** @type {import('../ts/wave/editorAndPaint').LoopClockElement | null | undefined} */
  let el=this.loopClockEl;
  /* SEEK-JUMP-01: the clock label was removed / re-inserted (and display:none/block) around every jump of the playhead; each of those flips changed the height of the whole Import panel by ~12 px,
     so the picture jumped up and down for a frame on every Taktometer click. It now stays in the DOM and is only hidden by visibility (the geometry does not change). */
  if(sec==null||!Number.isFinite(sec)||!canvas?.parentElement||!doc?.viewport){if(el&&el.isConnected&&el.style.visibility!=='hidden')el.style.visibility='hidden';return}
  const parent=canvas.parentElement,view=doc.viewport,ratio=(sec*doc.sampleRate-view.start)/Math.max(1,view.end-view.start);
  if(ratio<0||ratio>1){if(el&&el.style.visibility!=='hidden')el.style.visibility='hidden';return}
  if(!el||!el.isConnected){el=this.loopClockEl=$('span',{class:'xwe-playhead-time xwe-loop-clock','aria-hidden':'true'});if(typeof document.createTextNode==='function')el.append(document.createTextNode(''));parent.classList.add('xwe-playhead-owner');parent.append(el);this.loopClockGeo=null;this.attachPlayheadGeoObserver([this.options.overviewCanvas,canvas])}
  /* SEEK-JANK-02: zero layout reads (no getBoundingClientRect/clientWidth/scrollLeft) inside the 60/120 Hz rAF hotpath; geometry is measured once and invalidated by ResizeObserver/resize. */
  let g=this.loopClockGeo;
  if(!g||!g.w||!g.h||g.parent!==parent){const c=canvas.getBoundingClientRect(),pr=parent.getBoundingClientRect();g=this.loopClockGeo={parent,dx:c.left-pr.left+(parent.scrollLeft||0),dy:c.top-pr.top+(parent.scrollTop||0),w:c.width,h:c.height}}
  const vc=globalThis.__XenVisualClock,snap=vc?vc.snapPx:(v=>v);
  const tx=snap(g.dx+g.w*ratio),ty=snap(g.dy-22);
  if(el.style.display!=='block')el.style.display='block';if(el.style.visibility!=='visible')el.style.visibility='visible';
  const label=clockLabel(sec);
  if(el.__lastLabel!==label){el.__lastLabel=label;if(el.firstChild&&el.firstChild.nodeType===3)el.firstChild.nodeValue=label;else el.textContent=label}
  if(el.__tx!==tx||el.__ty!==ty){el.__tx=tx;el.__ty=ty;el.style.transform=`translate3d(${tx}px,${ty}px,0) translateX(-50%)`}
  if(g.h>0&&el.__ph!==g.h){el.__ph=g.h;el.style.setProperty('--xwe-ph',(g.h+8)+'px')}/* per ELEMENT: a re-created label must get the playhead-line height too (the green line vanished otherwise) */
 }
 syncPlayButtonUI(){
  const btn=this.playButton;
  if(!btn)return;
  const mode=this.playMode==='loop'?'loop':'play';
  const active=!!(this.audioNode||this._previewPreparing||this.loopPlaying);
  btn.dataset.playMode=mode;
  if(this._previewPreparing){
   btn.dataset.rendering='true';
   setIconButtonContent(btn,'stop','Rendering…');
   btn.setAttribute('aria-pressed','true');
   btn.setAttribute('aria-label','Stop rendering preview');
   btn.title='Finishing spectral render · click to cancel · right-click switches Play / Loop mode';
   return;
  }
  delete btn.dataset.rendering;
  if(active){
   setIconButtonContent(btn,'stop','Stop');
   btn.setAttribute('aria-pressed','true');
   btn.setAttribute('aria-label',this.loopPlaying?'Stop Loop':'Stop Playback');
   btn.title=(this.loopPlaying?'Loop active · click to stop':'Playing · click to stop')+' · right-click to switch Play ⇄ Loop mode';
  }else if(mode==='loop'){
   setIconButtonContent(btn,'loop','Loop');
   btn.setAttribute('aria-pressed','false');
   btn.setAttribute('aria-label','Loop Audio (right-click for Play)');
   btn.title='Loop the purple selection mask (or from the yellow caret to the end) · Right-click to switch to Play (once)';
  }else{
   setIconButtonContent(btn,'play','Play');
   btn.setAttribute('aria-pressed','false');
   btn.setAttribute('aria-label','Play Audio (right-click for Loop)');
   btn.title='Play the selection once (from caret to end when no range is selected) · Right-click to switch to Loop';
  }
 }
 triggerLoopPlay(){
  if(this.audioNode||this._previewPreparing)this.stopAudio();
  let rangeOverride=null;
  if(this.doc&&this.activeWorkspace!=='scratch'&&this.doc.selection.start===this.doc.selection.end&&this.doc.frames>0){
   const sr=this.doc.sampleRate||44100,total=this.doc.frames/sr,caret=clamp(this.doc.selection.start/sr,0,total),startSec=caret>=total-.05?0:caret;
   rangeOverride={startSec,durationSec:Math.max(.05,total-startSec)};
  }
  return this.options.onLoopPlay?.(rangeOverride);
 }
 togglePlayTransport(){
  if(this.audioNode||this._previewPreparing){this.stopAudio();this.setStatus('Playback stopped.');return}
  if(this.loopPlaying){return this.triggerLoopPlay()}
  if(this.playMode==='loop'){return this.triggerLoopPlay()}
  return this.playSelection();
 }
 togglePlayMode(/** @type {Xen.FieldInput} */ e){
  e.preventDefault();e.stopPropagation();
  if(this.audioNode||this._previewPreparing)this.stopAudio();
  if(this.loopPlaying){this.options.stopSourcePreview?.();this.loopPlaying=false}
  this.playMode=this.playMode==='loop'?'play':'loop';
  viewPrefs.playMode=this.playMode;saveViewPrefs();
  this.syncPlayButtonUI();
  this.setStatus(this.playMode==='loop'?'Transport mode: Loop · left-click to loop, right-click for Play.':'Transport mode: Play · left-click to play once, right-click for Loop.');
 }
 setLoopPlaying(on){this.loopPlaying=!!on;this.syncPlayButtonUI()}
