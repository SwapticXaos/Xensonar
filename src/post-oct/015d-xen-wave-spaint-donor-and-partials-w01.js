/*
 * Wave Spectral Paint (Part 2/4) — Rhythm Grid, Extract & Donor Brush, Spectral Partials
 * Sequential class-body slice inside `js-015d2-xen-chunk-wave-spaint` (`source-manifest.json`).
 * Keeps methods grouped by domain with zero runtime overhead when concatenated.
 */
 /* ---------- Rhythm: time structure for every brush ---------- */
 buildRhythmGroup(){
  const g=$('div',{class:'xwe-paint-rhythm',role:'group','aria-label':'Rhythm','data-xwe-rhythm':'true'}),R=this.rhythm;
  const seg=$('div',{class:'xwe-paint-seg',role:'group','aria-label':'Rhythm mode'});
  for(const [id,label,title] of [['off','Steady','The brush acts evenly in time'],['grid','Steps','The strength follows a step pattern on the Taktometer grid (from the purple mask: bars × counts) — e.g. an effect only on every third eighth'],['lfo','LFO','The strength swings with an LFO locked to the Taktometer steps'],['follow','Follow','The strength follows the material itself: its attacks (Onset) or its level (Level)']])
   seg.append($('button',{type:'button','data-xwe-rhythm-mode':id,title,'aria-pressed':'false',onclick:()=>{R.mode=id;this.rhythmChanged()}},label));
  const sel=(key,items,title)=>{const e=$('select',{class:'xwe-paint-select','data-xwe-rhythm-param':key,title});for(const [v,l] of items)e.append($('option',{value:v},l));e.addEventListener('change',()=>{R[key]=isNaN(+e.value)||key==='step'?e.value:Number(e.value);e.blur();this.rhythmChanged()});return e};
  const num=(key,label,min,max,step,fmt,title,scale=1)=>{const w=/** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>} */ ($('label',{class:'xwe-paint-slider',title})),inp=$('input',{type:'range',min,max,step,'data-xwe-rhythm-param':key}),out=$('span',{class:'xwe-paint-value'});inp.addEventListener('input',()=>{R[key]=Number(inp.value)/scale;out.textContent=fmt(R[key]);this.rhythmChanged()});w.append($('span',{class:'xwe-paint-label'},label),inp,out);w.sync=()=>{inp.value=String(Math.round(R[key]*scale));out.textContent=fmt(R[key])};return w};
  /** @type {HTMLSelectElement} */ this.rhStep=sel('step',STEPS,'Step length (the beat = one count of the Taktometer)');
  /** @type {HTMLDivElement} */ this.rhPattern=$('div',{class:'xwe-rhythm-pattern','data-xwe-rhythm-pattern':'true',title:'Step pattern: click a step to switch it on / off · the length (number of steps before it repeats) is set with the last step you click with Shift'});
  for(let i=0;i<16;i++){const b=$('button',{type:'button',class:'xwe-rhythm-step','data-step':String(i),'aria-pressed':'false',onclick:e=>{if(e.shiftKey){R.len=i+1}else R.pattern[i]=R.pattern[i]?0:1;this.rhythmChanged()}});this.rhPattern.append(b)}
  /** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>} */ this.rhLen=num('len','Len',1,16,1,v=>String(v),'Pattern length in steps (it repeats after that) — 3 with only the first step on = every third step');
  const pc=v=>Math.round(v*100)+' %';
  /** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>} */ this.rhDuty=num('duty','Gate',5,100,5,pc,'How much of each step the gate stays open',100);
  /** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>} */ this.rhSoft=num('soft','Soft',0,50,1,pc,'Soft edges of each gate (0 = hard on / off)',100);
  /** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>} */ this.rhLfo=num('lfoSteps','Cycle',1,32,1,v=>v+' st','LFO cycle length in steps');
  /** @type {HTMLSelectElement} */ this.rhShape=sel('shape',[['sine','Sine'],['tri','Triangle'],['up','Ramp up'],['down','Ramp down'],['square','Square']],'LFO shape');
  /** @type {HTMLSelectElement} */ this.rhFollow=sel('follow',[['onset','Onset'],['level','Level']],'Follow the attacks (Onset) or the loudness (Level) of the material');
  /** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>} */ this.rhDepth=num('depth','Depth',0,100,5,pc,'How deep the rhythm cuts in (100 % = down to nothing between the hits)',100);
  g.append($('span',{class:'xwe-paint-label xwe-rhythm-title'},'Rhythm'),seg,this.rhStep,this.rhPattern,this.rhLen,this.rhDuty,this.rhSoft,this.rhLfo,this.rhShape,this.rhFollow,this.rhDepth);/** @type {HTMLDivElement} */ this.rhSeg=seg;return g;
 }
 syncRhythm(){
  const R=this.rhythm,m=R.mode;if(!this.rhSeg)return;
  if(this.rhythmGroup)this.rhythmGroup.dataset.active=String(m!=='off');
  this.rhSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweRhythmMode===m)));
  this.rhStep.value=R.step;this.rhShape.value=R.shape;this.rhFollow.value=R.follow;
  this.rhStep.hidden=!(m==='grid'||m==='lfo');this.rhPattern.hidden=this.rhLen.hidden=this.rhDuty.hidden=this.rhSoft.hidden=m!=='grid';this.rhLfo.hidden=this.rhShape.hidden=m!=='lfo';this.rhFollow.hidden=m!=='follow';this.rhDepth.hidden=m==='off';
  [...this.rhPattern.children].forEach((b,i)=>{b.setAttribute('aria-pressed',String(!!R.pattern[i]));/** @type {HTMLElement} */ (b).dataset.out=String(i>=R.len)});
  for(const x of [this.rhLen,this.rhLfo,this.rhDuty,this.rhSoft,this.rhDepth])x.sync();
 }
 rhythmChanged(){this.rhythmCache=null;this.syncRhythm();this.requestDraw()}
 /** the Taktometer grid: the purple mask is the loop of `bars` bars × `beatsPerBar` counts; one beat = one count. Falls back to the meta BPM, then 120 BPM 4/4 */
 meter(){
  const doc=this.ed.doc,sr=doc.sampleRate,m=this.ed.options.meterInfo?.()||null,sel=doc.selection,bars=Number(m?.bars)||0,bpb=Number(m?.beatsPerBar)||4,len=sel.end-sel.start;
  let beat=bars>0&&len>sr*.2?len/(bars*bpb):Number(m?.bpm)>0?sr*60/Number(m.bpm):sr*.5;
  return {beat,bpb,anchor:len>0?sel.start:0,from:bars>0&&len>sr*.2?'mask':Number(m?.bpm)>0?'bpm':'default'};
 }
 stepFrames(){const M=this.meter(),b=STEP_BEATS[this.rhythm.step];return Math.max(1,(b===0?M.bpb:b)*M.beat)}
 /** the rhythm as a factor 0…1 per session column (cached per stroke / setting) */
 rhythmCols(){
  const R=this.rhythm,s=this.session;if(R.mode==='off'||!s)return null;
  const key=s.id+'|'+s.lay.frames+'|'+JSON.stringify(R)+'|'+JSON.stringify(this.meter());if(this.rhythmCache?.key===key)return this.rhythmCache.v;
  const core=P(),M=s.lay.frames,v=new Float32Array(M),depth=R.depth,mt=this.meter(),step=this.stepFrames();
  const at=c=>s.lay.first+c*core.HOP+core.N/2;
  if(R.mode==='grid'){const len=Math.max(1,R.len),soft=Math.max(1e-3,R.soft),duty=R.duty;
   for(let c=0;c<M;c++){const x=(at(c)-mt.anchor)/step,i=Math.floor(x),ph=x-i,on=R.pattern[((i%len)+len)%len];let g=0;
    if(on){const e=soft*duty/2;g=ph<duty?Math.min(1,e>0?Math.min(ph/e,(duty-ph)/e,1):1):0;if(e>0)g=g*g*(3-2*g)}v[c]=1-depth*(1-g)}}
  else if(R.mode==='lfo'){const cyc=step*Math.max(1,R.lfoSteps);for(let c=0;c<M;c++){let ph=((at(c)-mt.anchor)/cyc)%1;if(ph<0)ph+=1;
   const sh=R.shape==='tri'?1-Math.abs(2*ph-1):R.shape==='up'?ph:R.shape==='down'?1-ph:R.shape==='square'?(ph<.5?1:0):.5-.5*Math.cos(2*Math.PI*ph);v[c]=1-depth*(1-sh)}}
  else if(R.mode==='follow'){
   /* level / attacks of the material per column (the document, mixed to mono), normalised to the window */
   const doc=s.doc,ch=doc.channels,N=core.N,lv=new Float64Array(M);for(let c=0;c<M;c++){const t0=Math.max(0,Math.round(at(c)-N/2)),t1=Math.min(doc.frames,t0+N);let e=0;for(const x of ch)for(let i=t0;i<t1;i+=2)e+=x[i]*x[i];lv[c]=Math.log(1e-12+e)}
   let mx=-Infinity,mn=Infinity;const f=new Float64Array(M);
   if(R.follow==='onset')for(let c=0;c<M;c++){const d=c>0?Math.max(0,lv[c]-Math.max(lv[c-1],c>1?lv[c-2]:-1e9)):0;f[c]=d}else for(let c=0;c<M;c++)f[c]=lv[c];
   for(let c=0;c<M;c++){mx=Math.max(mx,f[c]);mn=Math.min(mn,f[c])}
   if(R.follow==='onset'){/* an attack opens and decays over ~120 ms */let hold=0;const dec=Math.exp(-core.HOP/(doc.sampleRate*.12));for(let c=0;c<M;c++){hold=Math.max(f[c]/(mx||1),hold*dec);v[c]=1-depth*(1-hold)}}
   else for(let c=0;c<M;c++){const n=mx>mn?Math.max(0,(f[c]-(mx-9.2))/Math.max(1e-9,9.2)):1;/* the top 40 dB of the window */v[c]=1-depth*(1-Math.min(1,n))}
  }
  this.rhythmCache={key,v};return v;
 }
 /** step grid on the spectrum while a rhythmic brush is chosen (active steps brighter) */
 drawRhythm(/** @type {CanvasRenderingContext2D} */ ctx,W,H,k){
  const R=this.rhythm;if(R.mode!=='grid'&&R.mode!=='lfo')return;const doc=this.ed.doc,v=this.activeViewport(),span=Math.max(1,v.end-v.start),mt=this.meter(),step=this.stepFrames();if(step/span*W<3)return;
  ctx.save();const i0=Math.floor((v.start-mt.anchor)/step),i1=Math.ceil((v.end-mt.anchor)/step);
  for(let i=i0;i<=i1;i++){const x=(mt.anchor+i*step-v.start)/span*W,len=Math.max(1,R.len),on=R.mode==='lfo'||R.pattern[((i%len)+len)%len];
   if(R.mode==='grid'&&on){ctx.fillStyle='rgba(250,204,21,.07)';ctx.fillRect(x,0,step/span*W*R.duty,H)}
   ctx.fillStyle=on?'rgba(250,204,21,.45)':'rgba(250,204,21,.15)';ctx.fillRect(x,0,1*k,H)}
  ctx.restore();
 }
 /* ---------- Extract Timbre: surgical spectral timbre isolation (Freehand Lasso, Box, or Purple Mask) ---------- */
 buildExtractGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-extractgroup',role:'group','aria-label':'Extract Timbre','data-xwe-extract-group':'true'});
  const shapes=$('div',{class:'xwe-paint-seg',role:'group','aria-label':'Extraction shape'});
  for(const [id,label,title] of [
   ['lasso','Lasso','Freehand Lasso — trace around any spectral detail (melody, overtone cluster, voice, transient) like a Photoshop mask to isolate its raw timbre PCM'],
   ['rect','Box','Box — drag a time × frequency rectangle over the spectrum to isolate that band into clean raw timbre PCM'],
  ]){
   shapes.append($('button',{type:'button','data-xwe-extract-shape':id,title,'aria-pressed':'false',onclick:()=>{this.extractShape=id;this.savePrefs();this.syncExtract();this.requestDraw()}},label));
  }
  /** @type {HTMLDivElement} */ this.extractShapeSeg=shapes;
  /** @type {HTMLButtonElement} */ this.extractMaskBtn=$('button',{type:'button','data-xwe-extract-from-mask':'true',title:'One-click capture: extract the current purple Loop Mask time range (full band) directly into the Donor Brush, ready to preview, save, or send to Forge',onclick:()=>this.captureDonorFromMask()},'From Mask');
  const softWrap=$('label',{class:'xwe-paint-slider',title:'Soft spectral edges (feather): 0 % = sharp cut, 25 % = smooth natural isolation without ringing'});
  /** @type {HTMLInputElement} */ this.extractSoftInput=$('input',{type:'range',min:0,max:100,step:1,'data-xwe-extract-soft':'true',value:String(Math.round(this.extractSoft*100))});
  /** @type {HTMLSpanElement} */ this.extractSoftVal=$('span',{class:'xwe-paint-value'},Math.round(this.extractSoft*100)+' %');
  this.extractSoftInput.addEventListener('input',()=>{this.extractSoft=Number(this.extractSoftInput.value)/100;this.extractSoftVal.textContent=Math.round(this.extractSoft*100)+' %';this.savePrefs();this.requestDraw()});
  softWrap.append($('span',{class:'xwe-paint-label'},'Soft'),this.extractSoftInput,this.extractSoftVal);
  /** @type {HTMLButtonElement} */ this.extractChanBtn=$('button',{type:'button','data-xwe-extract-mono':'true','aria-pressed':String(this.extractMono),title:'Toggle Mono (clean focused timbre, default) vs Stereo (preserves L/R stereo image)' ,onclick:()=>{this.extractMono=!this.extractMono;this.savePrefs();this.syncExtract()}},this.extractMono?'Mono':'Stereo');
  const modeTier=$('div',{class:'xwe-donor-tier xwe-extract-tier-mode'});
  modeTier.append(shapes,this.extractMaskBtn,softWrap,this.extractChanBtn);

  /** @type {HTMLButtonElement} */ this.extractPlayBtn=$('button',{type:'button',class:'xwe-donor-play-btn','data-xwe-extract-preview':'true','aria-pressed':'false','aria-label':'Preview extracted timbre',title:'Play / Stop the isolated timbre audio you just extracted',onclick:()=>{
   if(this.donorPreviewNode){this.stopDonorPreview();return}
   const cur=this.currentDonorValue();
   if(cur)void this.previewDonor(cur);
   else this.notice('Draw a Lasso or Box on the spectrum (or click From Mask) to extract a timbre first.',2800);
  }},'▶');
  /** @type {HTMLInputElement} */ this.extractNameInput=$('input',{type:'text',class:'xwe-extract-name','data-xwe-extract-name':'true','aria-label':'Extracted donor name',placeholder:'Draw Lasso / Box on spectrum…',title:'Rename this extracted timbre before painting, saving to Donor Library, or activating in Forge'});
  this.extractNameInput.addEventListener('input',()=>{
   const d=this.donors.get(this.donorSlot);
   if(d&&d.kind==='song'){const v=this.extractNameInput.value.trim();if(v){d.name=v;this.fillDonorSelect()}}
  });
  this.extractNameInput.addEventListener('keydown',(/** @type {Xen.KeyInput} */ e)=>{e.stopPropagation();if(e.key==='Enter'||e.key==='Escape')this.extractNameInput.blur()});
  /** @type {HTMLButtonElement} */ this.extractPaintBtn=$('button',{type:'button',class:'xwe-extract-paint-btn','data-xwe-extract-paint':'true',title:'Switch straight to the Donor Brush (U) with this extracted timbre armed and ready to paint',onclick:()=>{if(!this.donorSlot){this.notice('Extract a region first (Lasso, Box, or From Mask).',2400);return}this.setTool('donor')}},'Paint →');
  /** @type {HTMLButtonElement} */ this.extractFitBtn=$('button',{type:'button','data-xwe-extract-fit':'true',title:'Paint this clip once per continuous painted region. Drag the waveform to choose start and end.',onclick:()=>{
   const d=this.donors.get(this.donorSlot);if(!d)return;
   d.timing='fit';this.setTool('donor');this.donorParamChanged();
  }},'Fit →');
  /** @type {HTMLButtonElement} */ this.extractSaveBtn=$('button',{type:'button','data-xwe-extract-save':'true',title:'Save this isolated raw audio clip as a permanent Donor Library entry (usable in Donor Brush, Donor Library, Dual Donor Assembly, and Forge)',onclick:()=>this.saveDonorToLibrary()},'Save to Library');
  /** @type {HTMLButtonElement} */ this.extractForgeBtn=$('button',{type:'button','data-xwe-extract-forge':'true',title:'Send this isolated timbre directly to the Forge Carrier Donor (replaces scrolling down to Extract Timbre)',onclick:()=>this.activateDonorInForge()},'Use in Forge');
  const outTier=$('div',{class:'xwe-donor-tier xwe-donor-tier-fusion xwe-extract-tier-result'});
  outTier.append(this.extractPlayBtn,this.extractNameInput,this.extractPaintBtn,this.extractFitBtn,this.extractSaveBtn,this.extractForgeBtn);
  g.append(modeTier,outTier);
  return g;
 }
 syncExtract(){
  this.extractShapeSeg?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweExtractShape===this.extractShape)));
  if(this.extractSoftInput){this.extractSoftInput.value=String(Math.round(this.extractSoft*100));if(this.extractSoftVal)this.extractSoftVal.textContent=Math.round(this.extractSoft*100)+' %'}
  if(this.extractChanBtn){this.extractChanBtn.textContent=this.extractMono?'Mono':'Stereo';this.extractChanBtn.setAttribute('aria-pressed',String(this.extractMono))}
  const d=this.donors.get(this.donorSlot),hasSong=d?.kind==='song',hasAny=!!d;
  if(this.extractNameInput&&document.activeElement!==this.extractNameInput){
   this.extractNameInput.value=hasAny?(d.name||''):'';
   this.extractNameInput.disabled=!hasSong;
   this.extractNameInput.placeholder=this.extractShape==='lasso'?'Trace freehand lasso on spectrum…':'Drag box on spectrum…';
  }
  if(this.extractFitBtn)this.extractFitBtn.disabled=!hasAny||!!this.extractBusy;
  if(this.extractPaintBtn)this.extractPaintBtn.disabled=!hasAny;
  if(this.extractSaveBtn)this.extractSaveBtn.disabled=!hasSong||!!this.extractBusy;
  if(this.extractForgeBtn){
   const acc=root.__XenDonorAccess;
   this.extractForgeBtn.hidden=!acc?.activate;
   this.extractForgeBtn.disabled=!hasAny||!!this.extractBusy;
   this.extractForgeBtn.textContent=this.extractBusy?'Sending…':'Use in Forge';
  }
  this.syncDonorPreviewUI();
 }
 /* ---------- Donor Brush (U): a donor's timbre painted into the existing sound ---------- */
 buildDonorGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-donorgroup',role:'group','aria-label':'Donor Brush','data-xwe-donor-group':'true'});
  /** @type {HTMLButtonElement} */ this.donorPlayBtn=$('button',{type:'button',class:'xwe-donor-play-btn','data-xwe-donor-preview':'true','aria-pressed':'false','aria-label':'Preview donor sample',title:'Play / Stop Donor sample preview (listen before or after choosing a donor)',onclick:()=>{
   if(this.donorPreviewNode){this.stopDonorPreview();return}
   const cur=this.currentDonorValue(),first=this.donorItems().flatMap(gr=>gr.items)[0]?.value;
   const target=cur||first;
   if(target)void this.previewDonor(target);
   else this.notice('No donor available yet — use Extract Timbre (Lasso / Box / Mask) or open Library first.',2500);
  }},'▶');
  /** @type {HTMLButtonElement} */ this.donorPickerBtn=$('button',{type:'button',class:'xwe-donor-picker-btn','data-xwe-donor-picker':'true','aria-haspopup':'listbox','aria-expanded':'false',title:'Choose a Donor — each entry has a ▶ Play button so you can audition samples before selecting',onclick:()=>this.toggleDonorPopover()},'— choose a donor — ▾');
  /** @type {HTMLSelectElement} */ this.donorSelect=$('select',{class:'xwe-paint-select xwe-sr-only','data-xwe-donor-select':'true',tabindex:'-1','aria-hidden':'true',title:'Donor: surgical Extract Timbre clip, active Forge Donor, or Donor Library (incl. Dual Donor hybrids)'});
  this.donorSelect.addEventListener('change',()=>{const v=this.donorSelect.value;this.donorSelect.blur();this.selectDonor(v)});
  /** @type {HTMLButtonElement} */ this.donorLibBtn=$('button',{type:'button','data-xwe-donor-library-btn':'true','aria-pressed':String(this.donorLibOpen),title:'Open the Donor Library (browse, preview, Sample Library, and “Use as Donor” — synced directly with this brush)',onclick:()=>{const acc=/** @type {any} */ (this.donorAccess());if(acc?.openLibrary)acc.openLibrary();else this.notice('Donor Library panel is unavailable in this view.',2500)}},'Library');
  /** @type {HTMLButtonElement} */ this.donorCapBtn=$('button',{type:'button','data-xwe-donor-capture':'true','aria-pressed':'false',title:'Switch to Extract Timbre (Lasso / Box / Mask) · R — surgically isolate any region of this song as a donor',onclick:()=>this.setTool('donorExtract')},'Extract…');
  /** @type {HTMLButtonElement} */ this.donorMaskBtn=$('button',{type:'button','data-xwe-donor-from-mask':'true',title:'One-click capture: turns your current purple Loop Mask selection directly into a Donor (up to 12 s) and arms Elastic Fusion immediately',onclick:()=>this.captureDonorFromMask()},'From Mask');
  /** @type {HTMLButtonElement} */ this.donorChainBtn=$('button',{type:'button',class:'xwe-donor-chain-toggle','data-xwe-donor-chain-toggle':'true','aria-pressed':'false',title:'Route the Donor timbre through the active Offline Effect Chain before painting (e.g. add Distortion, EQ, Chorus, or Reverb to the Donor)',onclick:()=>this.setDonorUseChain(this.donorUseChain!==true)},'FX Chain: Off');
  const seg=(items,key,attr,label,after)=>{const gg=$('div',{class:'xwe-paint-seg',role:'group','aria-label':label});for(const [id,text,title] of items)gg.append($('button',{type:'button',[attr]:id,title,'aria-pressed':'false',onclick:()=>{after(id);this.syncDonor()}},text));return gg};
  /** @type {HTMLDivElement} */ this.donorModes=seg([['fuse','Fuse','Timbre Weave (default, Forge Material Motion): transports the donor\'s full phase-coherent timbre along every carrier voice (melodies, chords, counter-moving glissandos), obeying the carrier\'s dynamics and phrasing — fresh donor attack on broken lines, elastic sustain on held notes'],
   ['res','Resonance','Resonance: your sound keeps its notes, partials and timing; only its spectral envelope (formants, body) moves towards the donor'],
   ['tex','Texture','Texture: your sound\'s envelope filled with the donor\'s clean, energy-matched transposed fine structure (grain, harmonics, roughness)'],
   ['mor','Morph','Morph: clean phase-coherent timbral morph towards the transposed donor spectrum (energy-matched to your sound)'],
   ['rep','Replace','Replace: phase-coherent donor transport takes over with the donor\'s own dynamics (level-matched to what was there)'],
   ['mot','Motion','Motion: the donor\'s band loudness contour — its rhythm and dynamics — is smoothly imposed on your sound without clipping'],
   ['pulse','Pulse','Original pulsing sample-mix variant: keeps the donor at its own fixed pitch (or + Pitch / Match) and pulses it rhythmically inside the song\'s loudness envelope — without melodic pitch-following']],'donorMode','data-xwe-donor-mode','Donor mode',id=>{this.donorMode=id});
  /** @type {HTMLDivElement} */ this.donorTiming=seg([['elastic','Elastic','Elastic (default): detects the donor\'s true Attack, Sustain Core and Release and stretches them seamlessly to every carrier note and attack — zero loop clicks, zero static mix-paste'],
   ['fit','Fit','Fit one donor journey to each continuous painted time region across modes and channels. Leave gaps to restart. Editing the path updates all paint using this donor.'],
   ['loop','Loop','Loop: seamless ping-pong traversal over the donor\'s active body from where you first paint it'],
   ['hits','Hits','Hits: locks the donor\'s attack to every energy transient of the song, pitched or percussive'],
   ['avg','Average','Average: the donor\'s time-averaged timbre without temporal evolution']],'','data-xwe-donor-timing','Donor timing',id=>{const d=this.donors.get(this.donorSlot);if(d){d.timing=id;this.donorParamChanged()}});
  const sl=(label,key,min,max,step,fmt,title)=>{const w=/** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>} */ ($('label',{class:'xwe-paint-slider',title})),inp=$('input',{type:'range',min,max,step,'data-xwe-donor-param':key}),out=$('span',{class:'xwe-paint-value'});
   inp.addEventListener('input',()=>{const d=this.donors.get(this.donorSlot);if(!d)return;d[key]=Number(inp.value);out.textContent=fmt(d[key]);this.donorParamChanged()});
   w.append($('span',{class:'xwe-paint-label'},label),inp,out);w.sync=d=>{inp.value=String(d?.[key]??0);out.textContent=fmt(d?.[key]??0);inp.disabled=!d;w.dataset.disabled=String(!d)};return w};
  /** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>[]} */ this.donorSliders=[sl('Pitch','cents',-1200,1200,1,v=>(v>0?'+':'')+Math.round(v)+' ct','Transposes the donor\'s timbre relative to the note (or its root in Keep donor root mode)'),sl('Level','levelDb',-18,18,.5,v=>(v>0?'+':'')+v.toFixed(1)+' dB','Level of the donor against your sound')];
  const pick=(key,items,title)=>{const e=$('select',{class:'xwe-paint-select','data-xwe-donor-opt':key,title});for(const [v,l] of items)e.append($('option',{value:v},l));e.addEventListener('change',()=>{const d=this.donors.get(this.donorSlot);if(d){d[key]=key==='follow'?e.value==='on':e.value;this.donorParamChanged()}e.blur()});return e};
  /** @type {HTMLSelectElement} */ this.donorFollow=pick('follow',[['on','Follows the song'],['off','Keep donor root']],'Follows the song (default, pitch-relative Timbre Donor): every carrier voice touched by the brush (melody, chord, counter-moving glissando — shown as pink skeleton lines) carries the donor\'s complete timbre along its own pitch trajectory, with fresh attacks on broken lines and elastic sustain on held notes. Keep donor root: keeps the donor\'s original absolute frequency anchor (+ Pitch / Match) as a rhythmic sample variation.');
  /** @type {HTMLSelectElement} */ this.donorShape=pick('shape',[['formant','Formants stay'],['recipe','Recipe moves']],'Formants stay: only the donor\'s partial series moves onto the note, its resonances stay (natural, like a voice). Recipe moves: the donor\'s whole partial profile moves with the note (like an instrument).');
  /** @type {HTMLSelectElement} */ this.donorVib=pick('vibrato',[['song','Steady on the note'],['donor','Donor vibrato']],'Steady on the note: the donor\'s partials sit exactly on the song\'s note. Donor vibrato: its own pitch motion (vibrato, small slides) rides on the note.');
  /** @type {HTMLSelectElement} */ this.donorOct=pick('octave',[['exact','Note octave'],['near','Donor octave']],'Note octave: the donor sounds at the note\'s pitch. Donor octave: the note\'s pitch class in the donor\'s own register.');
  /** @type {HTMLButtonElement} */ this.donorMatch=$('button',{type:'button',title:'Match: transposes the donor so its main pitch meets the main pitch of your sound in the window (nearest octave)',onclick:()=>this.matchDonorPitch()},'Match');
  /** @type {HTMLSelectElement} */ this.donorBlend=$('select',{class:'xwe-paint-select','data-xwe-donor-blend':'true',title:'Blend to B: along each stroke the donor fades from this one (A, at the start of the stroke) to donor B (at its end) — two timbres in one gesture'});
  this.donorBlend.addEventListener('change',()=>{this.donorBlendSlot=this.donorBlend.value||null;this.donorBlend.blur()});
  /** @type {HTMLButtonElement} */ this.donorSave=$('button',{type:'button','data-xwe-donor-save':'true',title:'Save this extracted audio clip as a new entry of the Donor Library (then usable in the Forge, the Dual Donor Assembly and here)',onclick:()=>this.saveDonorToLibrary()},'Save to Library');
  /** @type {HTMLButtonElement} */ this.donorForgeBtn=$('button',{type:'button','data-xwe-donor-forge':'true',title:'Activate this donor directly as the live Forge Carrier Donor (no need to scroll down to Extract Timbre)',onclick:()=>this.activateDonorInForge()},'Use in Forge');
  /** @type {HTMLDivElement} */ this.donorChainPromptEl=$('div',{class:'xwe-donor-chain-prompt',role:'status','data-xwe-donor-chain-prompt':'true'});
  this.donorChainPromptEl.hidden=true;
  this.donorChainPromptEl.append(
   $('span',{class:'xwe-donor-chain-msg'},'Offline Effect Chain is active — apply it to Donor Brush?'),
   $('button',{type:'button',class:'xwe-donor-chain-yes','data-xwe-donor-chain-yes':'true',onclick:()=>this.setDonorUseChain(true)},'Yes'),
   $('button',{type:'button',class:'xwe-donor-chain-no','data-xwe-donor-chain-no':'true',onclick:()=>this.setDonorUseChain(false)},'No')
  );
  this.donorChainBtn.hidden=true;
  const srcTier=$('div',{class:'xwe-donor-tier xwe-donor-tier-source'});
  srcTier.append(this.donorPlayBtn,this.donorPickerBtn,this.donorSelect,this.donorLibBtn,this.donorCapBtn,this.donorMaskBtn,this.donorSave,this.donorForgeBtn,this.donorChainBtn);
  const fuseTier=$('div',{class:'xwe-donor-tier xwe-donor-tier-fusion'});
  fuseTier.append(this.donorModes,this.donorTiming,this.donorFollow,this.donorShape,this.donorVib,this.donorOct,this.donorBlend,...this.donorSliders,this.donorMatch);
  /** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLDivElement>} */ this.donorFit=this.buildDonorFit();
  g.append(srcTier,this.donorChainPromptEl,fuseTier,this.donorFit);return g;
 }
 buildDonorFit(){
  const panel=/** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLDivElement>} */ ($('div',{class:'xwe-donor-tier xwe-donor-fit',role:'group','aria-label':'Fit donor to painted time'}));
  const wave=$('canvas',{width:480,height:60,title:'Drag from cyan to pink to set the source path. Drag backwards to reverse. Click to hold one frame. Dots mark equal time steps.'});
  const readout=$('span',{class:'xwe-fit-time'});
  const current=()=>this.donors.get(this.donorSlot);
  const edit=patch=>{
   const d=current();if(!d)return;
   Object.assign(d,patch);this.donorParamChanged();
  };
  const at=(/** @type {Xen.PointerInput} */ e)=>{const box=wave.getBoundingClientRect();return clamp((e.clientX-box.left)/Math.max(1,box.width),0,1)};
  let drag=null;
  wave.addEventListener('pointerdown',(/** @type {Xen.PointerInput} */ e)=>{
   if(e.button!==0||drag)return;
   e.preventDefault();wave.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,d:current(),start:at(e)};
   edit({fitFrom:drag.start,fitTo:drag.start});
  });
  const move=e=>{
   if(drag&&drag.id===e.pointerId&&drag.d===current())edit({fitTo:at(e)});
  };
  wave.addEventListener('pointermove',move);
  wave.addEventListener('pointerup',move);
  wave.addEventListener('lostpointercapture',()=>{drag=null});
  const range=(label,key,min,max,step,title)=>{
   const wrap=$('label',{class:'xwe-paint-slider',title},label);
   const input=$('input',{type:'range',min,max,step,'data-xwe-donor-param':key});
   input.addEventListener('input',()=>edit({[key]:Number(input.value)}));
   wrap.append(input);panel.append(wrap);return input;
  };
  panel.append(wave,readout);
  const from=range('From','fitFrom',0,1,.001,'Start in the donor clip');
  const to=range('To','fitTo',0,1,.001,'End in the donor clip. Set equal to From to freeze the timbre.');
  const bend=range('Bend','fitBend',-2,2,.05,'Left spends longer at the end, right lingers at the start. Centre is linear.');
  panel.append(
   $('button',{type:'button',onclick:()=>edit({fitFrom:+to.value,fitTo:+from.value,fitBend:-bend.value})},'Reverse'),
   $('button',{type:'button',onclick:()=>edit({fitTo:+from.value})},'Hold'),
   $('button',{type:'button',onclick:()=>edit({fitFrom:0,fitTo:1,fitBend:0})},'Full clip')
  );
  let source,peaks;
  panel.sync=d=>{
   panel.hidden=d?.timing!=='fit';if(panel.hidden)return;
   const a=d.fitFrom??0,b=d.fitTo??1,k=d.fitBend||0;
   from.value=a;to.value=b;bend.value=k;
   const seconds=d.channels[0].length/d.sr,time=x=>(x*seconds).toFixed(3)+'s';
   readout.textContent=a===b?'Hold '+time(a):time(a)+' → '+time(b);
   from.setAttribute('aria-valuetext',time(a));to.setAttribute('aria-valuetext',time(b));
   const ctx=wave.getContext?.('2d');if(!ctx)return;
   // Cache stereo peaks across pointer events. Native re-extraction replaces the PCM.
   if(source!==d.channels[0]){
    source=d.channels[0];peaks=new Float32Array(240);
    for(const ch of d.channels)for(let i=0;i<ch.length;i++){
     const x=Math.floor(i*240/ch.length);
     peaks[x]=Math.max(peaks[x],Math.abs(ch[i]));
    }
    const scale=26/Math.max(.00001,...peaks);
    for(let i=0;i<240;i++)peaks[i]*=scale;
   }
   ctx.clearRect(0,0,480,60);
   const lo=Math.min(a,b),hi=Math.max(a,b);
   ctx.fillStyle='#283350';ctx.fillRect(lo*480,0,(hi-lo)*480,60);
   for(let i=0;i<240;i++){
    ctx.fillStyle=i/240>=lo&&i/240<=hi?'#c4b5fd':'#475569';
    ctx.fillRect(i*2,30-peaks[i],2,1+2*peaks[i]);
   }
   const rate=Math.pow(2,k);
   for(let i=0;i<=8;i++){
    const x=2+476*(a+(b-a)*i/(i+rate*(8-i)));
    ctx.fillStyle=i===0?'#67e8f9':i===8?'#f9a8d4':'#fff';
    ctx.fillRect(x-2,i===0||i===8?0:28,4,i===0||i===8?60:4);
   }
  };
  return panel;
 }
 setDonorUseChain(use){
  const next=!!use;
  if(this.donorUseChain===next&&this.donorChainPromptEl?.hidden)return;
  this.donorUseChain=next;
  for(const d of this.donors.values()){d._chainCache=null;d._chainJob=null}
  if(this.session?.donorSent)this.session.donorSent={};
  this.syncDonorChainUI();
  if(next&&this.hasActiveOfflineChain())this.notice('Donor Brush: active Offline Effect Chain enabled for Donor timbre.',2800);
  else if(!next)this.notice('Donor Brush: Offline Effect Chain bypassed (clean Donor timbre).',2600);
  if(this.session&&this.allSessionFieldNames(this.session).some(n=>n.startsWith('dn:')))this.donorChainChanged(0);
 }
 donorChainChanged(delay=180){
  const s=this.session;if(!s)return;
  if(this.donorChainTimer)root.clearTimeout(this.donorChainTimer);
  const run=()=>{
   this.donorChainTimer=0;if(this.session!==s)return;
   if(s.donorSent)s.donorSent={};
   s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++;this.scheduleRender(0);
  };
  if(delay<=0)run();else this.donorChainTimer=root.setTimeout(run,delay);
 }
 syncDonorChainUI(){
  const isDonor=this.tool==='donor'||(this.tool==='gradient'&&this.gradTool==='donor');
  const hasChain=this.hasActiveOfflineChain();
  if(this.donorChainPromptEl){
   /* NEVER show on FX Brush (fx) — only on Donor Brush while an enabled Offline Effect Chain is active and undecided */
   this.donorChainPromptEl.hidden=!(isDonor&&hasChain&&this.donorUseChain===null);
  }
  if(this.donorChainBtn){
   this.donorChainBtn.hidden=!hasChain;
   const on=hasChain&&this.donorUseChain===true;
   this.donorChainBtn.setAttribute('aria-pressed',String(on));
   this.donorChainBtn.textContent=on?'FX Chain: On':'FX Chain: Off';
  }
 }
 currentDonorValue(){
  const dk=this.donors.get(this.donorSlot);
  return dk?(dk.kind==='library'?'lib:'+dk.libId:this.donorSlot):'';
 }
 donorItems(){
  const groups=[],activeMark=this.donorActiveId||this.donorLastId||'',forgeD=this.donors.get('forge_active');
  if(forgeD)groups.push({label:'Active in Forge',items:[{value:forgeD.slot,label:'● '+forgeD.name,name:forgeD.name}]});
  if(this.donorLib.length)groups.push({label:'Donor Library',items:this.donorLib.map(e=>({value:'lib:'+e.id,label:(e.id===activeMark?'● ':'')+(e.favorite?'★ ':'')+e.name,name:e.name}))});
  const song=[...this.donors.values()].filter(d=>d.kind==='song');
  if(song.length)groups.push({label:'From this song',items:song.map(d=>({value:d.slot,label:d.name,name:d.name}))});
  return groups;
 }
 syncDonorPreviewUI(){
  const playing=!!this.donorPreviewNode,hasAny=this.donors.size>0||this.donorLib.length>0;
  if(this.donorPlayBtn){
   this.donorPlayBtn.textContent=playing?'■':'▶';
   this.donorPlayBtn.disabled=!playing&&!hasAny;
   this.donorPlayBtn.setAttribute('aria-pressed',String(playing));
   this.donorPlayBtn.setAttribute('aria-label',playing?'Stop donor preview':'Preview donor sample');
  }
  if(this.extractPlayBtn){
   const hasCur=!!this.donors.get(this.donorSlot);
   this.extractPlayBtn.textContent=playing?'■':'▶';
   this.extractPlayBtn.disabled=!playing&&!hasCur;
   this.extractPlayBtn.setAttribute('aria-pressed',String(playing));
   this.extractPlayBtn.setAttribute('aria-label',playing?'Stop extracted preview':'Preview extracted timbre');
  }
  if(this.donorPopover){
   this.donorPopover.querySelectorAll('[data-xwe-donor-row-preview]').forEach(btn=>{
    const isMe=playing&&btn.dataset.xweDonorRowPreview===this.donorPreviewKey;
    btn.textContent=isMe?'■':'▶';
    btn.setAttribute('aria-pressed',String(isMe));
   });
  }
 }
 stopDonorPreview(){
  this.donorPreviewToken++;
  if(this.donorPreviewNode){const nd=this.donorPreviewNode;this.donorPreviewNode=null;this.softStopPreviewNode(nd)}
  this.donorPreviewKey=null;
  this.syncDonorPreviewUI();
 }
 async previewDonor(valueOrSlot){
  const key=String(valueOrSlot||'');if(!key)return false;
  if(this.donorPreviewKey===key&&this.donorPreviewNode){this.stopDonorPreview();return false}
  this.stopDonorPreview();
  const token=++this.donorPreviewToken;
  let audio=null,name='';
  const direct=this.donors.get(key);
  if(direct?.channels?.length){
   if(direct._hiResPromise){try{await direct._hiResPromise}catch{}}
   if(this.donorPreviewToken!==token)return false;
   const chans=this.donorChainSig()?await this.ensureDonorChainAudio(direct,direct.sr):direct.channels;
   audio={channels:chans||direct.channels,sr:direct.sr};name=direct.name;
  }
  else if(key.startsWith('lib:')){
   const id=key.slice(4),slot=this.slotId('lib_'+id),loaded=this.donors.get(slot);
   if(loaded?.channels?.length){audio={channels:loaded.channels,sr:loaded.sr};name=loaded.name}
   else if(this.donorPreviewCache.has(id)){const c=this.donorPreviewCache.get(id);audio=c.audio;name=c.name}
   else{
    const acc=this.donorAccess();if(!acc?.load)return false;
    this.ed.setStatus('Loading donor preview…');
    try{
     const e=await acc.load(id),a=e.source?.sourceAsset,reg=e.selection?.fineLoopRange;
     const sliced=this.sliceDonorAudio(a,reg?.startSec,reg?.durationSec);
     if(!sliced)throw Error('Donor has no readable audio');
     audio={channels:sliced.channels,sr:sliced.sr};name=e.name||id;
     this.donorPreviewCache.set(id,{audio,name});/* up to 12 s each: keep the last 8 previewed library donors, not every one ever heard */
     while(this.donorPreviewCache.size>8)this.donorPreviewCache.delete(this.donorPreviewCache.keys().next().value);
    }catch(err){if(this.donorPreviewToken===token)this.notice('Donor preview failed: '+(err?.message||err),3000);return false}
   }
  }
  if(!audio||this.donorPreviewToken!==token)return false;
  try{
   this.ed.stopAudio?.({keepDonorPreview:true,keepContext:true});this.ed.options.stopSourcePreview?.();this.stopGridPreview();
   const len=audio.channels[0].length,sr=audio.sr||44100;
   const node=await this.playPreviewBuffer(audio.channels,sr,n=>{if(this.donorPreviewNode===n){this.donorPreviewNode=null;this.donorPreviewKey=null;this.syncDonorPreviewUI()}});
   if(!node){this.notice('Audio playback is unavailable in this browser.',2500);return false}
   if(this.donorPreviewToken!==token){try{node.stop();node.disconnect()}catch{}return false}
   this.donorPreviewNode=node;this.donorPreviewKey=key;
   this.syncDonorPreviewUI();
   this.ed.setStatus(`Previewing donor “${name}” (${(len/sr).toFixed(1)} s) · click ■ to stop.`);
   return true;
  }catch(err){
   if(this.donorPreviewToken===token){this.stopDonorPreview();this.notice('Donor preview failed: '+(err?.message||err),3000)}
   return false;
  }
 }
 closeDonorPopover(){
  if(this._donorPopOutside){document.removeEventListener('pointerdown',this._donorPopOutside,true);this._donorPopOutside=null}
  if(this._donorPopKey){document.removeEventListener('keydown',this._donorPopKey,true);this._donorPopKey=null}
  this.donorPopover?.remove();this.donorPopover=null;
  this.donorPickerBtn?.setAttribute('aria-expanded','false');
 }
 toggleDonorPopover(){
  if(this.donorPopover){this.closeDonorPopover();return}
  this.loadDonorLib();
  const pop=$('div',{class:'xwe-donor-popover',role:'listbox','aria-label':'Choose a Donor','data-xwe-donor-popover':'true'});
  this.donorPopover=pop;
  this.renderDonorPopover();
  document.body.append(pop);
  const r=this.donorPickerBtn?.getBoundingClientRect();
  if(r){
   const box=pop.getBoundingClientRect();
   const left=clamp(r.left,8,Math.max(8,(root.innerWidth||1200)-Math.max(260,box.width)-8));
   const below=(root.innerHeight||800)-r.bottom-8;
   const top=below>=180?r.bottom+4:Math.max(8,r.top-Math.min(320,box.height||220)-4);
   pop.style.left=left+'px';pop.style.top=top+'px';
  }
  this.donorPickerBtn?.setAttribute('aria-expanded','true');
  this._donorPopOutside=e=>{if(!pop.contains(e.target)&&!this.donorPickerBtn?.contains(e.target)&&!this.donorPlayBtn?.contains(e.target))this.closeDonorPopover()};
  this._donorPopKey=(/** @type {Xen.KeyInput} */ e)=>{if(e.key==='Escape'){e.preventDefault();this.closeDonorPopover();this.donorPickerBtn?.focus?.()}};
  document.addEventListener('pointerdown',this._donorPopOutside,true);
  document.addEventListener('keydown',this._donorPopKey,true);
 }
 renderDonorPopover(){
  const pop=this.donorPopover;if(!pop)return;
  pop.replaceChildren();
  const groups=this.donorItems(),cur=this.currentDonorValue(),playing=!!this.donorPreviewNode;
  if(!groups.length){
   const empty=$('div',{class:'xwe-donor-pop-empty'},'No donors saved yet — capture from the purple mask, drag a rectangle (R), or open Library.');
   pop.append(empty);
  }else{
   for(const grp of groups){
    pop.append($('div',{class:'xwe-donor-pop-head'},grp.label));
    for(const it of grp.items){
     const row=$('div',{class:'xwe-donor-pop-row','data-selected':String(it.value===cur)});
     const isPlaying=playing&&this.donorPreviewKey===it.value;
     const playBtn=$('button',{type:'button',class:'xwe-donor-row-play','data-xwe-donor-row-preview':it.value,'aria-pressed':String(isPlaying),'aria-label':`Preview ${it.name}`,title:`Play / Stop preview of “${it.name}” before selecting`,onclick:(/** @type {Xen.FieldInput} */ e)=>{e.stopPropagation();void this.previewDonor(it.value)}},isPlaying?'■':'▶');
     const pickBtn=$('button',{type:'button',class:'xwe-donor-row-pick','data-xwe-donor-row-pick':it.value,role:'option','aria-selected':String(it.value===cur),onclick:()=>{this.stopDonorPreview();this.closeDonorPopover();void this.selectDonor(it.value)}},it.label);
     row.append(playBtn,pickBtn);pop.append(row);
    }
   }
  }
  const foot=$('div',{class:'xwe-donor-pop-foot'});
  foot.append($('button',{type:'button',title:'Turn your current purple Loop Mask selection directly into a Donor in one click',onclick:()=>{this.closeDonorPopover();this.captureDonorFromMask()}},'+ Capture from Purple Mask'));
  pop.append(foot);
 }
 donorAccess(){
  if(root.__XenDonorAccess){this.attachDonorAccess();return root.__XenDonorAccess}
  const lib=root.__XenDonorLibrary;
  return lib?{list:()=>lib.list(),load:id=>lib.load(id),lastId:()=>null,active:()=>null}:null;
 }
 attachDonorAccess(){
  if(this._donorAccessUnsub||!root.__XenDonorAccess?.subscribe)return;
  this._donorAccessUnsub=root.__XenDonorAccess.subscribe(()=>{this.loadDonorLib(true)});
 }
 donorMaxSec(){return root.__XenDesktop?.isDesktop?30:12}
 sliceDonorAudio(asset,startSec,durationSec){
  const sr=Number(asset?.sampleRate)||0;
  const chans=asset?.channelCount>1&&asset.leftSamples&&asset.rightSamples?[asset.leftSamples,asset.rightSamples]:[asset?.monoSamples||asset?.leftSamples].filter(Boolean);
  if(!chans.length||!sr)return null;
  const st=Math.max(0,Math.floor((Number(startSec)||0)*sr)),dur=Number(durationSec)>0?Number(durationSec):chans[0].length/sr;
  const len=Math.min(chans[0].length-st,Math.round(Math.min(dur,this.donorMaxSec())*sr));
  if(len<16)return null;
  return {channels:chans.map(c=>c.slice(st,st+len)),sr,dur:len/sr};
 }
 syncActiveForgeDonor(fromEvent=false){
  if(this._activatingOwnDonor)return;
  const acc=this.donorAccess();if(!acc?.active)return;
  /** @type {Record<string, any> | null} */
  let act=null;try{act=acc.active()}catch{act=null}
  this.forgeActiveDonor=act;this.donorActiveId=act?.id||null;
  if(act?.id)this.donorLastId=act.id;
  if(!act?.source){
   if(fromEvent&&act?.id&&this.donorLib.some(e=>e.id===act.id))void this.selectDonor('lib:'+act.id);
   return;
  }
  const sliced=this.sliceDonorAudio(act.source,act.startSec,act.durationSec);if(!sliced)return;
  const libEntry=act.id?this.donorLib.find(e=>e.id===act.id):null;
  const slot=libEntry?this.slotId('lib_'+libEntry.id):'forge_active';
  const prev=this.donors.get(slot),same=prev&&prev.sourceRevision===act.sourceRevision&&prev.sr===sliced.sr&&prev.channels?.[0]?.length===sliced.channels[0].length;
  const name=libEntry?libEntry.name:(act.name||'Active Forge Donor');
  if(!same){
   this.donors.set(slot,{slot,name,kind:libEntry?'library':'forge',libId:libEntry?.id||null,sourceRevision:act.sourceRevision,channels:sliced.channels,sr:sliced.sr,band:null,timing:prev?.timing||'elastic',cents:prev?.cents||0,levelDb:prev?.levelDb||0,follow:prev?prev.follow:true,octave:prev?.octave||'exact',shape:prev?.shape||'formant',vibrato:prev?.vibrato||'song'});
   if(this.session?.donorSent)delete this.session.donorSent[slot];
  }else if(prev&&prev.name!==name){prev.name=name}
  if(fromEvent||!this.donorSlot){
   this.donorSlot=slot;this.stampPhase='stamping';
   if(fromEvent&&this.tool==='donor')this.notice(`Active Forge Donor synced: “${name}” (${sliced.dur.toFixed(1)} s) · ready to paint.`,3000);
  }
  const forgeUsed=this.donorSlot==='forge_active'||(this.session&&this.allSessionFieldNames(this.session).some(k=>k.startsWith('dn:forge_active:')));
  if(libEntry&&this.donors.has('forge_active')&&!forgeUsed)this.donors.delete('forge_active');
 }
 syncDonor(){
  const d=this.donors.get(this.donorSlot),acc=/** @type {any} */ (this.donorAccess()),fixedRoot=d?.follow===false||this.donorMode==='pulse';
  this.donorModes?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweDonorMode===this.donorMode)));
  this.donorTiming?.querySelectorAll('button').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.xweDonorTiming===(d?.timing||'elastic')));b.disabled=!d});
  this.donorFit?.sync(d);
  this.donorSliders?.forEach(x=>x.sync(d));if(this.donorMatch)this.donorMatch.disabled=!d||!fixedRoot;
  for(const [el,key,v] of [[this.donorFollow,'follow',d?.follow===false?'off':'on'],[this.donorShape,'shape',d?.shape||'formant'],[this.donorOct,'octave',d?.octave||'exact'],[this.donorVib,'vibrato',d?.vibrato||'song']])if(el){el.value=v;el.disabled=!d||(key==='follow'?this.donorMode==='pulse':fixedRoot)}
  this.donorCapBtn?.setAttribute('aria-pressed',String(this.tool==='donorExtract'));
  if(this.donorLibBtn){this.donorLibBtn.hidden=!acc?.openLibrary;this.donorLibBtn.setAttribute('aria-pressed',String(this.donorLibOpen))}
  this.fillDonorSelect();
  if(this.donorSave)this.donorSave.disabled=d?.kind!=='song'||!!this.extractBusy;
  if(this.donorForgeBtn){
   const access=root.__XenDonorAccess;
   this.donorForgeBtn.hidden=!access?.activate;
   this.donorForgeBtn.disabled=d?.kind!=='song'||!!this.extractBusy;
   this.donorForgeBtn.textContent=this.extractBusy?'Sending…':'Use in Forge';
  }
  if(this.donorBlend){const opts=[...this.donors.values()].filter(x=>x.slot!==this.donorSlot),sig=opts.map(x=>x.slot).join('|')+'#'+this.donorSlot;
   if(this.donorBlend.dataset.sig!==sig){this.donorBlend.dataset.sig=sig;this.donorBlend.replaceChildren($('option',{value:''},'no blend'),...opts.map(x=>$('option',{value:x.slot},'→ B: '+x.name)))}
   if(this.donorBlendSlot&&!opts.some(x=>x.slot===this.donorBlendSlot))this.donorBlendSlot=null;this.donorBlend.value=this.donorBlendSlot||'';this.donorBlend.disabled=!d||!opts.length}
  this.syncDonorChainUI();
 }
 fillDonorSelect(){
  const sel=this.donorSelect;if(!sel)return;
  const dk=this.donors.get(this.donorSlot),keep=dk?.kind==='library'?'lib:'+dk.libId:this.donorSlot;
  const activeMark=this.donorActiveId||this.donorLastId||'',forgeD=this.donors.get('forge_active');
  const sig=[...this.donors.values()].map(d=>d.slot+':'+d.name).join('|')+'#'+this.donorLib.map(e=>e.id+':'+(e.favorite?1:0)+':'+e.name).join('|')+'#'+activeMark;
  if(sel.dataset.sig!==sig){
   sel.dataset.sig=sig;
   sel.replaceChildren($('option',{value:''},this.donors.size||this.donorLib.length?'— choose a donor —':'no donor yet — open Library or capture (R)'));
   if(forgeD){const og=$('optgroup',{label:'Active in Forge'});og.append($('option',{value:forgeD.slot},'● '+forgeD.name));sel.append(og)}
   if(this.donorLib.length){const og=$('optgroup',{label:'Donor Library'});for(const e of this.donorLib){const pre=(e.id===activeMark?'● ':'')+(e.favorite?'★ ':'');og.append($('option',{value:'lib:'+e.id},pre+e.name))}sel.append(og)}
   const song=[...this.donors.values()].filter(d=>d.kind==='song');if(song.length){const og=$('optgroup',{label:'From this song'});for(const d of song)og.append($('option',{value:d.slot},d.name));sel.append(og)}
  }
  const v=keep&&[...sel.options].some(o=>o.value===keep)?keep:'';
  if(sel.value!==v)sel.value=v;
  if(this.donorPickerBtn){
   const opt=[...sel.options].find(o=>o.value===v);
   const txt=opt?.textContent||(this.donors.size||this.donorLib.length?'— choose a donor —':'no donor yet');
   this.donorPickerBtn.textContent=txt+' ▾';
   this.donorPickerBtn.dataset.hasDonor=String(!!v);
  }
  this.syncDonorPreviewUI();
  if(this.donorPopover)this.renderDonorPopover();
 }
 loadDonorLib(fromActiveEvent=false){
  const acc=this.donorAccess();if(!acc)return;
  Promise.resolve().then(()=>acc.list()).then(list=>{
   this.donorLib=(list||[]).map(e=>({id:e.id,name:e.name||e.id,favorite:!!e.favorite,sourceLabel:e.sourceLabel||''}));
   try{this.donorLastId=acc.lastId?.()||null}catch{this.donorLastId=null}
   this.syncActiveForgeDonor(fromActiveEvent);
   this.syncDonor();
  }).catch(e=>console.warn('[Spectral Paint] Donor Library unavailable:',e));
 }
 slotId(text){return String(text).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,48)}
 async selectDonor(value){
  const tok=(this._donorSelectTok=(this._donorSelectTok||0)+1);
  if(!value){this.donorSlot=null;this.syncDonor();return}
  if(this.donors.has(value)){this.donorSlot=value;this.stampPhase='stamping';this.syncDonor();this.ed.setStatus('Donor “'+this.donors.get(value).name+'” · paint where its timbre should go.');return}
  if(!value.startsWith('lib:'))return;
  const id=value.slice(4),slot=this.slotId('lib_'+id),acc=this.donorAccess();if(this.donors.has(slot))return this.selectDonor(slot);if(!acc)return;
  this.ed.setStatus('Loading the donor from the Donor Library…');
  try{
   const e=await acc.load(id),a=e.source?.sourceAsset,reg=e.selection?.fineLoopRange;
   const sliced=this.sliceDonorAudio(a,reg?.startSec,reg?.durationSec);
   if(!sliced)throw Error('this donor has no readable audio');
   this.donors.set(slot,{slot,name:e.name||id,kind:'library',libId:id,channels:sliced.channels,sr:sliced.sr,band:null,timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
   if(this._donorSelectTok!==tok)return;
   this.donorSlot=slot;this.stampPhase='stamping';this.syncDonor();this.notice(`Donor “${e.name||id}” (${sliced.dur.toFixed(1)} s) · Elastic Fusion ready.`,3000);
  }catch(err){if(this._donorSelectTok===tok){this.notice('Donor could not be loaded: '+(err?.message||err),4000);this.syncDonor()}}
 }
 /** Encodes little-endian XEXT v1 binary payload for Desktop C++20 multi-core 3-band spectral isolation. */
 encodeNativeExtractPayload(excerpt,sr,a,b,region,opts={}){
  const chans=excerpt?.channels||[],C=Math.min(2,chans.length),exLen=chans[0]?.length||0;
  if(!C||!exLen)return null;
  const isLasso=region?.kind==='lasso'&&Array.isArray(region.points)&&region.points.length>=3;
  const pts=isLasso?region.points:[];
  const headerBytes=56,pcmBytes=C*exLen*4,ptBytes=pts.length*8;
  const buf=new ArrayBuffer(headerBytes+pcmBytes+ptBytes);
  const dv=new DataView(buf),u8=new Uint8Array(buf);
  u8[0]=0x58;u8[1]=0x45;u8[2]=0x58;u8[3]=0x54; /* "XEXT" */
  dv.setUint32(4,1,true);
  let flags=8; /* bit3: threeBand (8192/4096/512) */
  if(opts.mono!==false)flags|=1;
  if(opts.normalize===true)flags|=2;
  if(isLasso)flags|=4;
  dv.setUint32(8,flags,true);
  dv.setUint32(12,C,true);
  dv.setFloat64(16,sr,true);
  dv.setInt32(24,Math.round(excerpt.start||0),true);
  dv.setInt32(28,exLen,true);
  dv.setInt32(32,Math.round(a),true);
  dv.setInt32(36,Math.round(b),true);
  dv.setFloat32(40,clamp(Number(opts.soft??.25),0,1),true);
  dv.setFloat32(44,clamp(Number(region?.u0??0),0,1),true);
  dv.setFloat32(48,clamp(Number(region?.u1??1),0,1),true);
  dv.setUint32(52,pts.length,true);
  let off=headerBytes;
  for(let c=0;c<C;c++){
   const f32=new Float32Array(buf,off,exLen);
   f32.set(chans[c]);
   off+=exLen*4;
  }
  for(let i=0;i<pts.length;i++){
   dv.setFloat32(off,Number(pts[i].frame)||0,true);
   dv.setFloat32(off+4,clamp(Number(pts[i].u)||0,0,1),true);
   off+=8;
  }
  return buf;
 }
 /** Desktop-only: asynchronously upgrades an extracted donor slot via C++20 3-band 8192/4096/512 isolation.
     Downstream preview/save/activate/render callers await d._hiResPromise so they always get the 3-band PCM. */
 upgradeDonorExtractNative(slot,excerpt,sr,a,b,region,opts={}){
  if(!root.__XenDesktop?.isDesktop||typeof root.fetch!=='function'||this._nativeExtractFailed)return null;
  const d=this.donors.get(slot);if(!d)return null;
  let payload=null;
  try{payload=this.encodeNativeExtractPayload(excerpt,sr,a,b,region,opts)}catch{return null}
  if(!payload)return null;
  const tok=String(root.__XenDesktop?.token||root.__xenDesktopToken||'');
  const p=root.fetch('/__xen_dsp_extract',{method:'POST',headers:{'Content-Type':'application/octet-stream','x-xen-token':tok},body:payload}).then(async resp=>{
   if(!resp.ok){
    if(resp.status===404)this._nativeExtractFailed=true;
    return false;
   }
   if(resp.headers.get('x-xen-empty')==='1')return false;
   const ab=await resp.arrayBuffer();
   const outLen=Number(resp.headers.get('x-xen-frames'))||(b-a);
   const outCh=Math.max(1,Math.min(2,Number(resp.headers.get('x-xen-channels'))||(opts.mono!==false?1:excerpt.channels.length)));
   if(ab.byteLength<outCh*outLen*4)return false;
   const channels=[];
   for(let c=0;c<outCh;c++)channels.push(new Float32Array(ab,c*outLen*4,outLen).slice());
   const cur=this.donors.get(slot);
   if(!cur||cur!==d)return false;
   cur.channels=channels;cur.cache=null;cur._chainCache=null;cur._chainJob=null;cur.hiRes=true;cur.nativeEngine='cpp20-3band';
   if(this.session?.donorSent&&this.session.donorSent[slot]){
    delete this.session.donorSent[slot];
    if(this.allSessionFieldNames(this.session).some(k=>k.startsWith('dn:'+slot+':')))this.scheduleRender(0);
   }
   return true;
  }).catch(()=>false).finally(()=>{if(d._hiResPromise===p)d._hiResPromise=null});
  d._hiResPromise=p;
  return p;
 }
 /** Surgical Box capture: isolates the drawn time × frequency rectangle into clean, phase-coherent raw PCM audio
     (so preview, Donor Brush, Donor Library, and Forge Carrier Donor all receive the exact isolated timbre). */
 captureDonor(c){
  const ed=this.ed,doc=ed.doc,core=P(),sr=doc.sampleRate,a=this.geometry(c.x0,c.y0,c.lane),b=this.geometry(c.x1,c.y1,c.lane);
  const maxS=this.donorMaxSec();
  const f0=clamp(Math.round(Math.min(a.frame,b.frame)),0,doc.frames),f1=clamp(Math.min(Math.round(Math.max(a.frame,b.frame)),f0+sr*maxS),f0,doc.frames);
  const u0=clamp(Math.min(a.u,b.u),0,1),u1=clamp(Math.max(a.u,b.u),0,1);
  if(f1-f0<Math.max(core.HOP*4,Math.round(sr*.06))){
   this.notice('Extract Timbre: drag a wider Box (at least ~0.06 s), or click From Mask.',2800);return false;
  }
  const src=this.previewChannels()||doc.channels,lo=core.uToHz(u0,sr),hi=core.uToHz(u1,sr),full=u1-u0>.97;
  let channels,nativeExcerpt=null;
  if(full){
   channels=src.slice(0,2).map(ch=>ch.slice(f0,f1));
   const fade=Math.min(Math.floor(channels[0].length/4),Math.max(16,Math.round(sr*.006)));
   for(const ch of channels)for(let i=0;i<fade;i++){const g=.5-.5*Math.cos(Math.PI*i/fade);ch[i]*=g;ch[ch.length-1-i]*=g}
   if(this.extractMono&&channels.length>1)channels=[core.extractMono(channels[0],channels[1])];
  }else{
   const pad=root.__XenDesktop?.isDesktop?8192:core.N,e0=Math.max(0,f0-pad),e1=Math.min(doc.frames,f1+pad);
   nativeExcerpt={start:e0,channels:src.slice(0,2).map(ch=>ch.subarray(e0,e1))};
   const res=core.extractRegion(nativeExcerpt,sr,f0,f1,{kind:'rect',u0,u1},{soft:this.extractSoft,mono:this.extractMono,normalize:false}/* DNA-BAND-01: keep the song's level (Resonance responds to it) */);
   if(res.empty||!res.channels){this.notice('The selected box is silent — drag over a visible sound in the spectrum.',3000);return false}
   channels=res.channels;
  }
  const n=[...this.donors.values()].filter(d=>d.kind==='song').length+1,fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'',slot=this.slotId('song_'+n+'_'+Date.now());
  const dur=(f1-f0)/sr,name=`Box ${n} · ${dur.toFixed(2)}s${full?'':' · '+fmt(lo)+'–'+fmt(hi)+' Hz'}`;
  /* DNA-BAND-01: the captured band also limits what Resonance/Texture evaluate; without it the donor's gaps between its partials pull the carrier's own partials down */this.donors.set(slot,{slot,name,kind:'song',channels,sr,band:full?null:{lo,hi},isolated:!full,shapeKind:'rect',hzRange:{lo,hi},timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
  if(!full&&nativeExcerpt)this.upgradeDonorExtractNative(slot,nativeExcerpt,sr,f0,f1,{kind:'rect',u0,u1},{soft:this.extractSoft,mono:this.extractMono,normalize:false});
  this.donorSlot=slot;this.stampPhase='stamping';
  this.lastExtractShape={kind:'rect',f0,f1,u0,u1,lane:c.lane??0,name};
  this.syncExtract();this.syncDonor();this.requestDraw();
  this.notice(`Extracted “${name}” (${channels.length>1?'Stereo':'Mono'}${!full&&root.__XenDesktop?.isDesktop?' · Hi-Res 3-Band':''}) · loaded into Donor Brush — click ▶ to hear, Paint →, Save to Library, or Use in Forge.`,4200);
  return true;
 }
 /** Surgical Freehand Lasso capture: rasterizes the arbitrary time-frequency polygon with smooth feathering
     and resynthesizes the exact isolated spectral content into clean, phase-coherent raw PCM audio. */
 captureDonorLasso(lasso){
  const ed=this.ed,doc=ed.doc,core=P(),sr=doc.sampleRate;
  if(!doc?.frames||!lasso?.points||lasso.points.length<3){this.notice('Extract Timbre Lasso: trace a closed region around a sound in the spectrum.',2800);return false}
  let f0=Infinity,f1=-Infinity,u0=1,u1=0;
  for(const p of lasso.points){
   if(p.frame<f0)f0=p.frame;if(p.frame>f1)f1=p.frame;
   if(p.u<u0)u0=p.u;if(p.u>u1)u1=p.u;
  }
  const maxS=this.donorMaxSec();
  f0=clamp(Math.floor(f0),0,doc.frames);
  f1=clamp(Math.min(Math.ceil(f1),f0+sr*maxS),f0,doc.frames);
  u0=clamp(u0,0,1);u1=clamp(u1,0,1);
  if(f1-f0<Math.max(core.HOP*4,Math.round(sr*.06))){
   this.notice('Extract Timbre Lasso: outline a slightly wider time span (at least ~0.06 s).',2800);return false;
  }
  const src=this.previewChannels()||doc.channels,pad=root.__XenDesktop?.isDesktop?8192:core.N,e0=Math.max(0,f0-pad),e1=Math.min(doc.frames,f1+pad);
  const excerpt={start:e0,channels:src.slice(0,2).map(ch=>ch.subarray(e0,e1))};
  const res=core.extractRegion(excerpt,sr,f0,f1,{kind:'lasso',points:lasso.points},{soft:this.extractSoft,mono:this.extractMono,normalize:false}/* DNA-BAND-01: keep the song's level (Resonance responds to it) */);
  if(res.empty||!res.channels){this.notice('The circled region is silent — trace around a visible sound in the spectrum.',3000);return false}
  const lo=core.uToHz(u0,sr),hi=core.uToHz(u1,sr),dur=(f1-f0)/sr;
  const n=[...this.donors.values()].filter(d=>d.kind==='song').length+1,fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'',slot=this.slotId('song_'+n+'_'+Date.now());
  const name=`Lasso ${n} · ${dur.toFixed(2)}s · ${fmt(lo)}–${fmt(hi)} Hz`;
  this.donors.set(slot,{slot,name,kind:'song',channels:res.channels,sr,band:u1-u0>.97?null:{lo,hi},isolated:true,shapeKind:'lasso',hzRange:{lo,hi},timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
  this.upgradeDonorExtractNative(slot,excerpt,sr,f0,f1,{kind:'lasso',points:lasso.points,u0,u1},{soft:this.extractSoft,mono:this.extractMono,normalize:false});
  this.donorSlot=slot;this.stampPhase='stamping';
  this.lastExtractShape={kind:'lasso',points:lasso.points.map(p=>({frame:p.frame,u:p.u})),f0,f1,u0,u1,lane:lasso.lane??0,name};
  this.syncExtract();this.syncDonor();this.requestDraw();
  this.notice(`Extracted “${name}” (${res.channels.length>1?'Stereo':'Mono'}${root.__XenDesktop?.isDesktop?' · Hi-Res 3-Band':''}) · loaded into Donor Brush — click ▶ to hear, Paint →, Save to Library, or Use in Forge.`,4200);
  return true;
 }
 /** One-click capture of the current purple Loop Mask selection (up to 12 s Browser / 30 s Desktop) directly as a Donor */
 captureDonorFromMask(){
  const ed=this.ed,doc=ed.doc,core=P();if(!doc?.frames)return false;
  const sr=doc.sampleRate,sel=doc.selection||{start:0,end:0},maxS=this.donorMaxSec();
  let f0=Math.max(0,Math.round(sel.start||0)),f1=Math.min(doc.frames,Math.round(sel.end||0));
  if(f1<=f0){f0=0;f1=Math.min(doc.frames,Math.round(sr*maxS))}
  else if(f1-f0>sr*maxS){f1=f0+Math.round(sr*maxS)}
  if(f1-f0<Math.max(core.HOP*4,Math.round(sr*.06))){this.notice('Selection too short to capture as a donor (need at least ~0.06 s).',2800);return false}
  const src=this.previewChannels()||doc.channels;
  let channels=src.slice(0,2).map(ch=>ch.slice(f0,f1));
  const fade=Math.min(Math.floor(channels[0].length/4),Math.max(16,Math.round(sr*.006)));
  for(const ch of channels)for(let i=0;i<fade;i++){const g=.5-.5*Math.cos(Math.PI*i/fade);ch[i]*=g;ch[ch.length-1-i]*=g}
  if(this.extractMono&&channels.length>1)channels=[core.extractMono(channels[0],channels[1])];
  const n=[...this.donors.values()].filter(d=>d.kind==='song').length+1,slot=this.slotId('song_'+n+'_'+Date.now());
  const dur=(f1-f0)/sr,name=`Mask ${n} · ${(f0/sr).toFixed(2)}s +${dur.toFixed(2)}s`;
  this.donors.set(slot,{slot,name,kind:'song',channels,sr,band:null,isolated:false,shapeKind:'mask',timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
  this.donorSlot=slot;this.stampPhase='stamping';
  this.lastExtractShape={kind:'rect',f0,f1,u0:0,u1:1,lane:0,name};
  this.syncExtract();this.syncDonor();this.requestDraw();
  this.notice(`Captured purple mask (${dur.toFixed(2)} s, ${channels.length>1?'Stereo':'Mono'}) · loaded into Donor Brush — ▶ to hear, Paint →, Save to Library, or Use in Forge.`,4000);
  return true;
 }
 /** the donor audio at the session rate (linear resampling — the brush reads spectra, not sample-exact audio) */
 donorAt(d,sr){
  if(d.sr===sr)return d.channels;if(d.cache?.sr===sr)return d.cache.ch;
  const r=d.sr/sr,n=Math.floor(d.channels[0].length/r),ch=d.channels.map(c=>{const o=new Float32Array(n);for(let i=0;i<n;i++){const x=i*r,j=x|0,f=x-j;o[i]=c[j]*(1-f)+(c[j+1]??c[j])*f}return o});
  d.cache={sr,ch};return ch;
 }
 /** Runs a Donor clip through the active Offline Effect Chain when Donor Brush FX Chain is enabled (cached per donor + sr + chain signature) */
 ensureDonorChainAudio(d,sr){
  const sig=this.donorChainSig();
  const base=this.donorAt(d,sr);
  if(!sig)return Promise.resolve(base);
  if(d._chainCache?.sr===sr&&d._chainCache?.sig===sig)return Promise.resolve(d._chainCache.ch);
  if(d._chainJob?.sr===sr&&d._chainJob?.sig===sig)return d._chainJob.p;
  const dsp=root.__XenWaveDSPW01,core=P();
  if(!dsp?.render||!core)return Promise.resolve(base);
  const maxLen=Math.round(this.donorMaxSec()*sr),minLen=core.N*2;
  const chans=base.map(c=>{
   const src=c.length>maxLen?c.subarray(0,maxLen):c;
   return src.length>=minLen?Float32Array.from(src):Float32Array.from({length:minLen},(_,i)=>src[i%src.length]||0);
  });
  const len=chans[0].length,nodes=this.chainDspNodes('__chain__',0,len);
  if(!nodes.length){d._chainCache={sr,sig,ch:base};return Promise.resolve(base)}
  const p=dsp.render({jobId:'spdnfx-'+(++this.job),documentId:this.ed.doc?.id||'donor',revision:this.ed.doc?.revision||0,sampleRate:sr,channels:chans,range:{start:0,end:len},nodes,tailMode:'truncate'}).then(res=>{
   const out=res.channels.slice(0,chans.length).map(c=>c.length===len?Float32Array.from(c):Float32Array.from(c.subarray(0,len)));
   d._chainCache={sr,sig,ch:out};
   if(d._chainJob?.sig===sig)d._chainJob=null;
   return out;
  }).catch(err=>{
   console.warn('[Spectral Paint] Donor Offline Chain failed:',err);
   if(d._chainJob?.sig===sig)d._chainJob=null;
   return base;
  });
  d._chainJob={sr,sig,p};
  return p;
 }
 /** Ensures all painted donors have their native 3-band isolation + Offline-Chain-processed PCM ready before renderNow() sends them to the worker */
 donorsReady(){
  const s=this.session,sig=this.donorChainSig();
  if(!s)return null;
  const slots=new Set();
  for(const n of this.allSessionFieldNames(s))if(n.startsWith('dn:'))slots.add(n.split(':')[1]);
  const waitHiRes=[],needChain=[];
  for(const slot of slots){
   const d=this.donors.get(slot);if(!d)continue;
   if(d._hiResPromise)waitHiRes.push(d._hiResPromise);
   if(sig&&!(d._chainCache?.sr===s.sr&&d._chainCache?.sig===sig))needChain.push(d);
  }
  if(!waitHiRes.length&&!needChain.length)return null;
  return Promise.all(waitHiRes).then(()=>Promise.all(needChain.map(d=>this.ensureDonorChainAudio(d,s.sr)))).then(()=>true);
 }
 /** the donors painted in this session go to the worker once per session window (prepDonor analyses them at the session rate) */
 sendDonorSlot(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s,slot){
  if(!s||!slot)return;
  const sig=this.donorChainSig(),sentKey=sig||'__dry__';
  s.donorSent||(s.donorSent={});if(s.donorSent[slot]===sentKey)return;
  const d=this.donors.get(slot),core=P();if(!d||!core)return;
  const maxLen=Math.round(this.donorMaxSec()*s.sr),minLen=core.N*2,highRes=!!root.__XenDesktop?.isDesktop;
  const srcChans=(sig&&d._chainCache?.sr===s.sr&&d._chainCache?.sig===sig)?d._chainCache.ch:this.donorAt(d,s.sr);
  const ex={start:0,channels:srcChans.map(c=>{
   const src=c.length>maxLen?c.subarray(0,maxLen):c;
   return src.length>=minLen?src:Float32Array.from({length:minLen},(_,i)=>src[i%src.length]||0);
  })};
  if(this.worker)this.worker.postMessage({kind:'donor',id:s.id,slot,excerpt:ex,sampleRate:s.sr,band:d.band,highRes});
  else{/** @type {any} */ (s.analysis).donors=/** @type {any} */ (s.analysis).donors||{};/** @type {any} */ (s.analysis).donors[slot]=core.prepDonor(ex,s.sr,d.band,{highRes})}
  s.donorSent[slot]=sentKey;
 }
 sendDonors(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s){
  for(const n of this.allSessionFieldNames(s)){if(!n.startsWith('dn:'))continue;this.sendDonorSlot(s,n.split(':')[1])}
 }
 donorCfg(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s){
  const out={},useWorker=!!this.worker;let sk=s.skel&&s.skelId===s.id?s.skel:null;
  const comp=this.compositeFields(s);
  for(const n of Object.keys(comp)){if(!n.startsWith('dn:'))continue;const slot=n.split(':')[1],d=this.donors.get(slot);if(!d||out[slot])continue;
   const fol=d.follow!==false,tm=d.timing||'elastic',wantsSkel=fol||tm==='elastic'||tm==='notes';
   if(wantsSkel&&!sk&&!useWorker)sk=this.skel();
   const needSkel=wantsSkel&&!sk&&useWorker;
   const onsets=tm==='hits'?this.hitOnsets(s):(tm==='elastic'||tm==='notes')?(sk?.notes?sk.onsets:(needSkel?null:this.hitOnsets(s))):null;
   out[slot]={timing:tm,fitFrom:d.fitFrom,fitTo:d.fitTo,fitBend:d.fitBend,cents:d.cents,levelDb:d.levelDb,anchor:s.donorAnchor?.[slot]??0,follow:fol,octave:d.octave||'exact',shape:d.shape||'formant',vibrato:d.vibrato||'song',needSkel,skel:fol&&sk?{f0:sk.f0,w:sk.w,vAmp:sk.vAmp,vid:sk.vid,age:sk.age,noteLen:sk.noteLen,maxNotes:sk.maxNotes}:null,flux:sk?.flux||null,onsets}}
  return out;
 }
 /** Request partials + carrier skeleton asynchronously from the worker's already-computed session analysis (0 ms main-thread block, zero duplicate FFT). */
 requestSkeleton(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s){
  if(!s||(s.skel&&s.skelId===s.id)||s.skelPending)return;
  if(this.workerOK()){s.skelPending=true;this.worker.postMessage({kind:'skel',id:s.id});return}
  if(!this.stroke)this.skel();
 }
 /** the carrier skeleton of the session window (its notes per column, from the partial tracks of the original) */
 skel(){const s=this.session;if(!s)return null;if(s.skel&&s.skelId===s.id)return s.skel;s.skel=P().skeleton(this.tracks(),s.lay.frames);s.skelId=s.id;s.voices=null;return s.skel}
 /** the skeleton as continuous voices (grouped by persistent voiceId across glissandos, chords & portamentos) → [{id, m0, m1, ms, f0}] */
 voices(){
  const s=this.session;if(!s)return [];
  const sk=s.skel&&s.skelId===s.id?s.skel:null;
  if(!sk){this.requestSkeleton(s);return []}
  if(s.voices)return s.voices;const M=s.lay.frames,NN=sk.maxNotes,byId=new Map();
  for(let m=0;m<M;m++)for(let j=0;j<NN;j++){
   const idx=m*NN+j,f=sk.f0[idx],id=sk.vid[idx];if(!(f>0)||!(id>0))continue;
   let v=byId.get(id);if(!v){v={id,m0:m,m1:m,ms:[],f0:[]};byId.set(id,v)}
   v.m1=m;v.ms.push(m);v.f0.push(f);
  }
  s.voices=[...byId.values()].filter(v=>v.f0.length>=3);return s.voices;
 }
 /** the song's skeleton for aiming: its notes as pink lines (the voice the stroke follows brighter) */
 drawVoices(/** @type {CanvasRenderingContext2D} */ ctx,W,H,k,cachedRect=null){
  const s=this.session;if(!s)return;
  if(!(s.skel&&s.skelId===s.id)){this.requestSkeleton(s);return}
  const core=P(),doc=this.ed.doc,v=this.activeViewport(),span=Math.max(1,v.end-v.start),f=this.fv(),stereo=doc.channels.length===2,laneH=stereo?H/2:H,vs=this.voices();
  const X=c=>(s.lay.first+c*core.HOP+core.N/2-v.start)/span*W,Y=(hz,ln)=>ln*laneH+(1-(core.hzToU(hz,s.sr)-f.lo)/(f.hi-f.lo))*laneH,cur=null;
  ctx.save();ctx.lineCap='round';
  for(const vo of vs){const mEnd=vo.m1!=null?vo.m1:vo.m0+vo.f0.length;if(X(mEnd)<0||X(vo.m0)>W)continue;const on=vo===cur;
   for(let ln=0;ln<(stereo?2:1);ln++){ctx.beginPath();vo.f0.forEach((hz,i)=>{const col=vo.ms?vo.ms[i]:vo.m0+i,x=X(col),y=Y(hz,ln);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.setLineDash([6*k,3*k]);ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=2*k;ctx.strokeStyle=on?'rgba(249,168,212,1)':'rgba(249,168,212,.85)';ctx.lineWidth=(on?2.4:1.7)*k;ctx.stroke();ctx.setLineDash([])}}
  if(this.hover){/* which of the song's notes the brush reaches here: its partials inside the brush follow those notes */
   const g=this.geometry(this.hover.x,this.hover.y,null,cachedRect),b=this.brushAt(g),R=core.ROWS,du=b.rr/(R-1)*Math.max(.1,this.roundness),ns=this.notesInBrush(Math.round(b.col),g.u-du,g.u+du);
   const fmt=hz=>hz>=1000?(hz/1000).toFixed(2)+' kHz':hz.toFixed(0)+' Hz';
   const dk=this.donors.get(this.donorSlot),dTag=dk?`${this.donorMode} · ${dk.name.slice(0,22)} · `:'';
   const noteTxt=dk?.follow===false?'keep donor root':(ns.length?'follows '+ns.map(fmt).join(' + '):'no note here — body only');
   const ky=H/Math.max(1,g.rect.height);
   ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fbcfe8';ctx.textBaseline='top';
   ctx.fillText(dTag+noteTxt,(this.hover.x-g.rect.left)*k+8*k,(this.hover.y-g.rect.top)*ky+6*k)}
  ctx.restore();
 }
 /** the song's notes inside the brush at a column: those with a partial (n ≤ 16) within the brush's frequency span */
 notesInBrush(col,uLo,uHi){const s=/** @type {PaintSession} */ (this.session),sk=s?.skel&&s.skelId===s.id?s.skel:null,core=P();if(!sk||col<0||col>=s.lay.frames)return [];const lo=core.uToHz(uLo,s.sr),hi=core.uToHz(uHi,s.sr),out=[];
  for(let j=0;j<sk.maxNotes;j++){const f=sk.f0[col*sk.maxNotes+j];if(!(f>0))continue;for(let h=1;h<=16;h++){const p=h*f;if(p>hi*1.03)break;if(p>=lo*.97){out.push(f);break}}}return out}
 /** attacks of the song in the session window (energy flux of the original, peaks), per column: the column of the last attack */
 hitOnsets(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s){
  if(s.hits&&s.hitsId===s.id)return s.hits;const core=P(),doc=s.doc,M=s.lay.frames,N=core.N,lv=new Float64Array(M),out=new Int32Array(M).fill(-1);
  for(let c=0;c<M;c++){const t0=Math.max(0,Math.round(s.lay.first+c*core.HOP)),t1=Math.min(doc.frames,t0+N);let e=0;for(const x of doc.channels)for(let i=t0;i<t1;i+=8)e+=x[i]*x[i];lv[c]=Math.log(1e-12+e)}
  const fl=new Float64Array(M);for(let c=1;c<M;c++)fl[c]=Math.max(0,lv[c]-lv[c-1]);let mx=0;for(const v of fl)mx=Math.max(mx,v);
  let last=-1,lastHit=-99;for(let c=0;c<M;c++){if(fl[c]>.35*mx&&fl[c]>=fl[c-1]&&fl[c]>=(fl[c+1]||0)&&c-lastHit>4){last=c;lastHit=c}out[c]=last}
  s.hits=out;s.hitsId=s.id;return out;
 }
 async saveDonorToLibrary(){
  const d=this.donors.get(this.donorSlot),acc=root.__XenDonorAccess;if(!d||d.kind!=='song'||!acc?.save||this.extractBusy)return false;
  const cleanName=String(this.extractNameInput?.value||d.name||'Spectral Extract').trim().replace(/\s+·\s+/g,' ').slice(0,60)||'Spectral Extract';
  d.name=cleanName;
  this.extractBusy=true;this.syncExtract();this.syncDonor();
  try{
   if(d._hiResPromise){try{await d._hiResPromise}catch{}}
   this.ed.setStatus('Saving the isolated timbre to the Donor Library…');
   await acc.save(cleanName,{channels:d.channels,sampleRate:d.sr,label:cleanName});
   this.notice('Saved to Donor Library: “'+cleanName+'” — available in Donor Brush, Donor Library, Dual Donor Assembly, and Forge.',3800);
   this.loadDonorLib();
   return true;
  }catch(err){
   this.notice('Could not save to the Donor Library: '+(err?.message||err),4000);
   return false;
  }finally{this.extractBusy=false;this.syncExtract();this.syncDonor()}
 }
 /** Directly activates the extracted raw timbre PCM as the live Forge Carrier Donor (no scrolling down to Extract Timbre). */
 async activateDonorInForge(){
  const d=this.donors.get(this.donorSlot),acc=root.__XenDonorAccess;if(!d||!d.channels?.length||!acc?.activate||this.extractBusy)return false;
  const cleanName=String(this.extractNameInput?.value||d.name||'Spectral Extract').trim().slice(0,60)||'Spectral Extract';
  if(d.kind==='song')d.name=cleanName;
  this.extractBusy=true;this._activatingOwnDonor=true;this.syncExtract();this.syncDonor();
  try{
   if(d._hiResPromise){try{await d._hiResPromise}catch{}}
   this.ed.setStatus(`Analyzing “${cleanName}” for Forge Carrier Donor…`);
   const ok=await acc.activate(cleanName,{channels:d.channels,sampleRate:d.sr,label:cleanName});
   if(ok)this.notice(`Forge Donor activated: “${cleanName}” — ready for Carrier figures and Donor Workshop.`,3800);
   return !!ok;
  }catch(err){
   this.notice('Could not activate Forge Donor: '+(err?.message||err),4000);
   return false;
  }finally{this.extractBusy=false;this._activatingOwnDonor=false;this.syncExtract();this.syncDonor()}
 }
 /** Blend to B: the stroke just painted fades from donor A (its start) to donor B (its end), by column along the stroke's direction */
 blendDonorStroke(/** @type {import('../ts/wave/spectralPaint').PaintStroke} */ st){
  const s=this.session,A=this.donorSlot,B=this.donorBlendSlot;if(!s||!A||!B||A===B||!this.donors.has(B))return;
  const md=this.donorMode,na='dn:'+A+':'+md,nb='dn:'+B+':'+md;this.ensureFields([nb]);const F=s.fields,R=P().ROWS,cols=[...st.base.keys()];if(!cols.length)return;
  const cStart=Math.round(this.brushAt(this.geometry(st.start.x,st.start.y,st.lane)).col),cEnd=Math.round(this.brushAt(this.geometry(st.last.x,st.last.y,st.lane)).col),span=cEnd-cStart||1;
  for(const c of cols){const t=clamp((c-cStart)/span,0,1),base=st.base.get(c),o=c*R;
   for(const ch of st.chans){const a=F[na][ch],b=F[nb][ch],ba=base[na]?.[ch],bb=base[nb]?.[ch];for(let r=0;r<R;r++){const add=a[o+r]-(ba?ba[r]:0);if(add<=0)continue;a[o+r]=(ba?ba[r]:0)+add*(1-t);b[o+r]=Math.min(1,(bb?bb[r]:0)+add*t)}}}
  s.version++;
 }
 donorParamChanged(){const s=this.session;this.syncDonor();if(!s||!this.allSessionFieldNames(s).some(n=>n.startsWith('dn:'+this.donorSlot+':')))return;if(this.donorTimer)root.clearTimeout(this.donorTimer);this.donorTimer=root.setTimeout(()=>{this.donorTimer=0;if(this.session!==s)return;s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++;this.scheduleRender(0)},120)}
 /** main pitch: among the strong partial tracks (≥ 30 % of the strongest), the lowest */
 /** main pitch: the f0 whose multiples explain most of the partial weight (candidates: strong partials ÷ 1…8) minus a penalty for every
     harmonic it predicts (up to the highest strong partial) that has no partial at all — so neither a sub-octave (predicts gaps) nor an
     upper octave (leaves partials unexplained) wins */
 mainPitch(tracks){
  if(!tracks.length)return 0;const w=t=>t.a.reduce((x,y)=>x+y,0),mx=Math.max(...tracks.map(w)),strong=tracks.filter(t=>w(t)>=.05*mx),present=tracks.filter(t=>w(t)>=.005*mx);
  const top=Math.max(...strong.map(t=>t.med)),meanW=strong.reduce((a,t)=>a+w(t),0)/strong.length,near=(f,f0,n)=>Math.abs(1200*Math.log2(f/(n*f0)))<30;
  const score=f0=>{let s=0;for(const t of strong){const n=Math.round(t.med/f0);if(n>=1&&n<=60&&near(t.med,f0,n))s+=w(t)}
   let miss=0;for(let n=1;n*f0<=top*1.02&&n<=60;n++)if(!present.some(t=>near(t.med,f0,n)))miss++;return s-.5*meanW*miss};
  let best=-Infinity,bf=0;for(const t of strong.filter(t=>w(t)>=.3*mx))for(let n=1;n<=12;n++){const f=t.med/n;if(f<40)break;const v=score(f);if(v>best+1e-9){best=v;bf=f}}
  return bf;
 }
 donorTracks(d,sr){
  if(d.tracksCache?.sr===sr)return d.tracksCache.tr;
  const core=P(),ch=this.donorAt(d,sr),tr=core.partials(core.analyze({start:0,channels:ch.slice(0,2)},sr,0,ch[0].length));
  d.tracksCache={sr,tr};return tr;
 }
 matchDonorPitch(){
  const d=this.donors.get(this.donorSlot),s=this.session;if(!d)return;
  const fD=this.mainPitch(this.donorTracks(d,this.ed.doc.sampleRate));
  let tr=s?this.tracks():[];const at=this.lastDonorCol;if(s&&at!=null)tr=tr.filter(t=>t.m0<=at+40&&t.m0+t.f.length>=at-40);
  const fC=this.mainPitch(tr);if(!fD||!fC){this.notice('Match: no clear pitch found '+(fD?'in your sound here':'in the donor')+'.',3000);return}
  let c=1200*Math.log2(fC/fD);c-=1200*Math.round(c/1200);d.cents=Math.round(c);this.notice(`Match: donor ${fD.toFixed(1)} Hz → ${(fD*Math.pow(2,d.cents/1200)).toFixed(1)} Hz (your sound ${fC.toFixed(1)} Hz, octave-equivalent).`,3500);this.donorParamChanged();
 }
 /* ---------- Partial (O): partials as objects ---------- */
 buildPartialGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-partials',role:'group','aria-label':'Partials','data-xwe-partial-group':'true'});
  /** @type {HTMLSpanElement} */ this.pInfo=$('span',{class:'xwe-paint-value','data-xwe-partial-info':'true'});
  const sl=(label,key,min,max,step,fmt,title)=>{const w=/** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>} */ ($('label',{class:'xwe-paint-slider',title})),inp=$('input',{type:'range',min,max,step,'data-xwe-partial-param':key}),out=$('span',{class:'xwe-paint-value'});
   let dragging=false;
   const flush=()=>{if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}this.rewritePartials()};
   inp.value=String(this[key]);out.textContent=fmt(this[key]);
   inp.addEventListener('pointerdown',()=>{dragging=true});
   inp.addEventListener('pointerup',()=>{if(dragging){dragging=false;flush()}});
   inp.addEventListener('pointercancel',()=>{if(dragging){dragging=false;flush()}});
   inp.addEventListener('change',()=>{dragging=false;flush()});
   inp.addEventListener('input',()=>{
    this[key]=Number(inp.value);out.textContent=fmt(this[key]);this.requestDraw();
    if(dragging){if(this._pSliderTimer)root.clearTimeout(this._pSliderTimer);this._pSliderTimer=root.setTimeout(()=>{this._pSliderTimer=0;this.rewritePartials()},110)}
    else flush();
   });
   w.append($('span',{class:'xwe-paint-label'},label),inp,out);w.sync=()=>{inp.value=String(this[key]);out.textContent=fmt(this[key])};return w};
  /** @type {import('../ts/wave/editorAndPaint').SyncedElement<HTMLLabelElement>[]} */ this.pSliders=[sl('Level','pLevel',-36,12,.5,v=>(v>0?'+':'')+v.toFixed(1)+' dB','Level of the grabbed partials'),sl('Detune','pCents',-1200,1200,1,v=>(v>0?'+':'')+Math.round(v)+' ct','Retune the grabbed partials in cents (or drag a grabbed partial up / down)'),
   sl('Snap','pSnap',0,1,.01,v=>Math.round(v*100)+' %','Xen-Snap: pull each grabbed partial to the nearest step of the chosen tuning (100 % = exactly on it)'),
   sl('Donor','pDonor',0,1,.01,v=>Math.round(v*100)+' %','Donor overtones: give the grabbed partials the harmonic level profile of the donor chosen in the Donor tool (U) — partial n gets the level of the donor\'s n-th harmonic, level-neutral over the grabbed partials')];
  /** @type {HTMLSelectElement} */ this.pEdoSel=$('select',{class:'xwe-paint-select','data-xwe-partial-edo':'true',title:'Tuning for Xen-Snap: an equal division of the octave (A4 = 440 Hz) or the harmonic series of the lowest grabbed partial'});
  for(const v of ['5','7','9','10','11','12','13','14','15','16','17','19','22','24','31','41','53'])this.pEdoSel.append($('option',{value:v},v+'-EDO'));this.pEdoSel.append($('option',{value:'harm'},'Harmonics'));
  this.pEdoSel.value=this.pEdo;this.pEdoSel.addEventListener('change',()=>{this.pEdo=this.pEdoSel.value;this.pEdoSel.blur();this.rewritePartials()});
  g.append(this.pInfo,...this.pSliders,this.pEdoSel,$('button',{type:'button',title:'Mute the grabbed partials',onclick:()=>{this.pLevel=-36;/** @type {any[]} */ (this.pSliders)[0].sync();this.rewritePartials()}},'Mute'),$('button',{type:'button',title:'Let go of the grabbed partials (their edit stays)',onclick:()=>this.selectPartials(new Set())},'Release'));
  return g;
 }
 syncPartials(){
  const s=this.session,n=this.pSel.size;
  if(this.pInfo){
   if(n)this.pInfo.textContent=`${n} partial${n>1?'s':''} grabbed · drag ↕`;
   else if(s?.tracks)this.pInfo.textContent=`${s.tracks.length} partials · hover & click (Alt: family)`;
   else if(s?.skelPending)this.pInfo.textContent='Analyzing partials…';
   else this.pInfo.textContent='hover or click a partial';
  }
  this.pSliders?.forEach(x=>x.sync());
 }
 /** Prepares session + computes partial tracks asynchronously in the worker so lines & hover feedback appear immediately on tool activation (0 ms main-thread freeze). */
 ensurePartialsReady(){
  if(this.tool!=='partial'||!this.ed.doc||!this.painting())return;
  const view=this.activeViewport(),mid=view?Math.round((view.start+view.end)/2):null;
  const s=this.session&&sameAudioDoc(this.session.doc,this.ed.doc)?this.session:this.ensureSession(mid,0);
  if(!s)return;
  if(s.tracks&&s.tracksId===s.id)return;
  this.requestSkeleton(s);
  this.syncPartials();
 }
 /** the session's partial tracks (computed once per session window, from the original audio of the window) */
 tracks(){
  const s=this.session;if(!s)return [];if(s.tracks&&s.tracksId===s.id)return s.tracks;
  const core=P();s.tracks=core.partials(s.analysis||core.analyze(s.excerpt,s.sr,s.a,s.b));s.tracksId=s.id;this._tracksCache=null;this.syncPartials();return s.tracks;
 }
 /** Lazy cached normalized log-frequency array per track (eliminates tens of thousands of Math.log calls per hover frame). */
 trackU(t,sr){
  if(t._u&&t._uSr===sr)return t._u;
  const core=P(),arr=new Float32Array(t.f.length);
  for(let i=0;i<t.f.length;i++)arr[i]=t.a[i]?core.hzToU(t.f[i],sr):-1;
  t._u=arr;t._uSr=sr;return arr;
 }
 selectedRootHz(){
  const s=this.session;if(!s?.tracks||!this.pSel.size)return 0;
  let f0=Infinity;
  for(const t of s.tracks)if(this.pSel.has(t.id)&&t.med<f0)f0=t.med;
  return Number.isFinite(f0)?f0:0;
 }
 partialShiftCents(t,f0){
  if(!this.pSel.has(t.id))return 0;
  return this.pCents+this.pSnap*this.snapCents(t,f0||t.med);
 }
 /** Forgiving, shifted-frequency hit test across a ±2-column horizontal window so moved partials, thin lines, and 1-frame dropouts stay effortlessly grabbable. */
 partialHitAt(g,opts={}){
  const s=this.session;if(!s?.tracks?.length||!g)return null;
  const core=P(),L=Math.log(core.maxHz(s.sr)/core.MIN_HZ),b=this.brushAt(g),col0=Math.round(b.col),uPtr=g.u,pxPerU=1/Math.max(1e-9,g.uPerPx);
  const f0=this.selectedRootHz(),preferSel=opts.preferSelected!==false;
  const maxUnsPx=opts.maxPx||14,maxSelPx=opts.maxSelPx||18;
  const dcOrder=[0,-1,1,-2,2];
  let best=null,bestScore=Infinity;
  for(const t of s.tracks){
   const mEnd=t.m0+t.f.length;
   if(col0<t.m0-2||col0>=mEnd+2)continue;
   const isSel=this.pSel.has(t.id);
   const du=isSel?(this.partialShiftCents(t,f0)/1200*Math.LN2/L):0;
   const uArr=this.trackU(t,s.sr);
   const limit=isSel?maxSelPx:maxUnsPx;
   let hitIdx=-1,hitDc=0,hitDist=Infinity,hitU=0;
   for(let k=0;k<dcOrder.length;k++){
    const dc=dcOrder[k],i=col0+dc-t.m0;
    if(i<0||i>=t.f.length||!t.a[i])continue;
    const uLine=uArr[i]+du;
    const dyPx=Math.abs(uLine-uPtr)*pxPerU;
    if(dyPx<hitDist){hitDist=dyPx;hitIdx=i;hitDc=dc;hitU=uLine;if(dc===0&&dyPx<=3)break}
   }
   if(hitIdx<0||hitDist>limit)continue;
   const score=hitDist+Math.abs(hitDc)*1.25-(preferSel&&isSel?3:0);
   if(score<bestScore){
    bestScore=score;
    const shiftCt=isSel?this.partialShiftCents(t,f0):0;
    best={track:t,isSel,distPx:hitDist,u:hitU,hz:t.f[hitIdx]*Math.pow(2,shiftCt/1200),col:t.m0+hitIdx,shiftCt};
   }
  }
  return best;
 }
 trackAt(g){return this.partialHitAt(g)?.track||null}
 /** the harmonic family of a partial: overlapping tracks forming the harmonic series n · f0 (± 32 cents).
     Works whether you Alt-click the fundamental OR an overtone (auto-detects a lower overlapping fundamental when it yields a richer harmonic series). */
 familyOf(t0){
  const tracks=this.tracks(),a0=t0.m0,b0=t0.m0+t0.f.length;
  const overlap=tracks.filter(t=>t.m0<b0&&t.m0+t.f.length>a0);
  const collect=f0=>{
   const out=new Set();
   for(const t of overlap){
    const n=Math.round(t.med/f0);
    if(n>=1&&n<=40&&Math.abs(1200*Math.log2(t.med/(n*f0)))<32)out.add(t.id);
   }
   return out;
  };
  let best=collect(t0.med);best.add(t0.id);
  let bestF0=t0.med;
  for(const cand of overlap){
   if(cand.med>=t0.med*.98)continue;
   const k=Math.round(t0.med/cand.med);
   if(k<2||k>12||Math.abs(1200*Math.log2(t0.med/(k*cand.med)))>=32)continue;
   const fam=collect(cand.med);
   if(!fam.has(t0.id)||fam.size<3)continue;
   if(fam.size>best.size||(fam.size===best.size&&cand.med<bestF0)){best=fam;bestF0=cand.med}
  }
  return best;
 }
 /** Updates cached hover hit + Harmonic Family preview + OS cursor state on the canvas. */
 syncPartialHover(cachedRect=null){
  if(this.tool!=='partial'||!this.painting()||!this.hover){this._pHover=null;this.syncPartialCursor();return null}
  const s=this.session;
  if(!s?.tracks?.length){this._pHover=null;this.syncPartialCursor();return null}
  const g=this.geometry(this.hover.x,this.hover.y,null,cachedRect);
  const alt=!!this.hover.alt,shift=!!this.hover.shift;
  const hit=this.partialHitAt(g,{preferSelected:!alt&&!shift});
  if(!hit){this._pHover=null;this.syncPartialCursor();return null}
  let famIds=null,famF0=hit.track.med;
  if(alt){
   if(this._pHover&&this._pHover.track.id===hit.track.id&&this._pHover.alt&&this._pHover.famIds){
    famIds=this._pHover.famIds;famF0=this._pHover.famF0;
   }else{
    famIds=this.familyOf(hit.track);
    let minF=Infinity;
    for(const t of s.tracks)if(famIds.has(t.id)&&t.med<minF)minF=t.med;
    if(Number.isFinite(minF))famF0=minF;
   }
  }
  this._pHover={...hit,alt,shift,famIds,famF0,g};
  this.syncPartialCursor();
  return this._pHover;
 }
 syncPartialCursor(){
  const canvas=this.targetCanvas();
  const other=this.isScratch()?this.ed.options.detailCanvas:this.ed.scratchCanvas;
  if(other?.dataset&&other.dataset.xwePartialCursor!==undefined)delete other.dataset.xwePartialCursor;
  const htmlEl=typeof document!=='undefined'?document.documentElement:null;
  if(this._partialDragging){
   if(canvas?.dataset&&canvas.dataset.xwePartialCursor!=='dragging')canvas.dataset.xwePartialCursor='dragging';
   if(htmlEl?.dataset&&htmlEl.dataset.xwePartialDragging!=='true')htmlEl.dataset.xwePartialDragging='true';
   return;
  }
  if(htmlEl?.dataset&&htmlEl.dataset.xwePartialDragging!==undefined)delete htmlEl.dataset.xwePartialDragging;
  if(!canvas?.dataset)return;
  if(this.tool!=='partial'||!this.painting()||!this._pHover){
   if(canvas.dataset.xwePartialCursor!==undefined)delete canvas.dataset.xwePartialCursor;
   return;
  }
  const h=this._pHover;
  const mode=(h.isSel&&!h.shift&&!h.alt)?'grab':(h.alt?'family':'pick');
  if(canvas.dataset.xwePartialCursor!==mode)canvas.dataset.xwePartialCursor=mode;
 }
 selectPartials(set){this.pSel=set;this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;this.syncPartials();this.syncPartialHover();this.sync();this.requestDraw()}
 /** cents from a partial's median to the nearest step of the chosen tuning */
 snapCents(t,f0){
  if(this.pEdo==='harm'){const n=Math.max(1,Math.round(t.med/f0));return 1200*Math.log2(n*f0/t.med)}
  const step=1200/Number(this.pEdo),c=1200*Math.log2(t.med/440);return Math.round(c/step)*step-c;
 }
 /** writes Level / Detune / Snap of the grabbed partials as ONE undo step that is replaced while the sliders move (live) */
 rewritePartials(){
  const s=this.session;if(!s||!this.pSel.size)return;
  if(this.pEdit&&this.undoStack.at(-1)===this.pEdit){this.writeEntry(this.pEdit,'before');this.undoStack.pop()}
  this.pEdit=null;
  if(!this.pLevel&&!this.pCents&&!this.pSnap&&!this.pDonor){this.scheduleRender();this.sync();return}
  const core=P(),R=core.ROWS,L=Math.log(core.maxHz(s.sr)/core.MIN_HZ),sel=this.tracks().filter(t=>this.pSel.has(t.id)),f0=Math.min(...sel.map(t=>t.med)),g0=Math.pow(10,this.pLevel/20),binHz=s.sr/core.N;
  /* Donor overtones: partial n (n = its median ÷ the lowest grabbed partial) moves towards the donor's n-th harmonic, level-neutral over the grabbed set */
  const dGain=new Map();
  if(this.pDonor>0){const prof=this.donorHarmonics();if(prof){const mean=t=>{let a=0,n=0;for(const v of t.a)if(v){a+=v;n++}return n?a/n:0};
   let ec=0,ed=0;const rows=sel.map(t=>{const n=Math.max(1,Math.round(t.med/f0)),c=mean(t),d=prof[n]||0;ec+=c*c;ed+=d*d;return [t,c,d]});const k=ed>0?Math.sqrt(ec/ed):0;
   for(const [t,c,d] of rows)if(c>0)dGain.set(t.id,Math.pow(clamp(Math.max(d*k,1e-4)/c,1/16,16),this.pDonor))}}
  this.ensureFields([]);
  const chans=this.paintChans(this.pLane);
  this.stroke=/** @type {PaintStroke} */ ({id:-2,tool:'partial',chans,base:new Map(),weight:new Map(),box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},alt:false,shift:false});
  const F=s.fields;
  for(const t of sel){
   const cents=this.pCents+this.pSnap*this.snapCents(t,f0),du=cents/1200*Math.LN2/L,dRow=du*(R-1),g=g0*(dGain.get(t.id)??1);
   const uArr=this.trackU(t,s.sr);
   for(let i=0;i<t.f.length;i++){
    if(!t.a[i])continue;const c=t.m0+i,f=t.f[i],rowT=uArr[i]*(R-1)+dRow,rowsPerBin=(R-1)*binHz/(f*L),hb=Math.max(3,2.2*rowsPerBin);
    const edge=Math.min(1,(i+1)/2,(t.f.length-i)/2);/* two frames of fade at the ends of the track */
    this.cells(c,c,rowT-hb,rowT+hb,(cc,r)=>edge*kern(Math.abs(r-rowT)/hb,.6),(ii,r,ch,b,w)=>{F.dy[ch][ii]=b.dy[ch][r]+(du-b.dy[ch][r])*w;F.gain[ch][ii]=b.gain[ch][r]*(1+(g-1)*w)});
   }
  }
  this.endStroke();this.pEdit=this.undoStack.at(-1)||null;
  this.ed.setStatus(`${sel.length} partial${sel.length>1?'s':''}: ${this.pLevel?(this.pLevel>0?'+':'')+this.pLevel.toFixed(1)+' dB ':''}${this.pCents?(this.pCents>0?'+':'')+Math.round(this.pCents)+' ct ':''}${this.pSnap?'· '+Math.round(this.pSnap*100)+' % snapped to '+(this.pEdo==='harm'?'the harmonic series':this.pEdo+'-EDO'):''}`);
 }
 /** the donor of the Donor tool as a harmonic level profile: [n] = mean magnitude of its partial at n · f0 (n = 1 … 40), from its main pitch */
 donorHarmonics(){
  const d=this.donors.get(this.donorSlot);if(!d){this.notice('Donor overtones: choose a donor in the Donor tool (U) first.',3000);return null}
  if(d.harm)return d.harm;const tr=this.donorTracks(d,this.ed.doc.sampleRate),f0=this.mainPitch(tr);
  if(!f0){this.notice('Donor overtones: the donor has no clear pitch.',3000);return null}
  const h=new Float64Array(41);for(const t of tr){const n=Math.round(t.med/f0);if(n<1||n>40||Math.abs(1200*Math.log2(t.med/(n*f0)))>35)continue;let a=0,k=0;for(const v of t.a)if(v){a+=v;k++}if(k)h[n]=Math.max(h[n],a/k)}
  d.harm=h;d.harmF0=f0;return h;
 }
 /** click / drag with the Partial tool:
     - Hover & click a highlighted partial (or Alt-click for its Harmonic Family) to grab it.
     - Drag an already-grabbed partial immediately, OR click-and-drag (> 4 px) in one smooth motion.
     - Accidental Alt-click / Shift-click misses NEVER wipe the existing selection.
     - Zero per-frame undo-snapshot GC storms while dragging: visual curves update at 120 fps, audio commits cleanly on release (or after 220 ms pause). */
 partialDown(/** @type {Xen.PointerInput} */ event){
  const g=this.geometry(event.clientX,event.clientY),sr=this.ed.doc.sampleRate;
  this.pLane=g.lane;
  const s=this.ensureSession(g.frame,Math.round(sr*1.5));if(!s){this.sync();return}
  if(!s.tracks||s.tracksId!==s.id)this.tracks();
  const hit=this.partialHitAt(g,{preferSelected:!event.altKey&&!event.shiftKey});
  if(!hit){
   if(event.shiftKey||event.altKey){
    this.ed.setStatus('No partial under pointer — hover until a line lights up before clicking.');
    return;
   }
   if(this.pSel.size){
    this.selectPartials(new Set());
    this.ed.setStatus('Partial selection released (edits kept) · hover a partial to grab, or Alt-click for its harmonic family.');
   }else{
    this.ed.setStatus('No partial under pointer (zoom in with Alt + wheel to grab finer ones).');
   }
   return;
  }
  const t=hit.track;
  const alreadySelected=this.pSel.has(t.id)&&!event.shiftKey&&!event.altKey;
  if(!alreadySelected){
   const add=event.altKey?this.familyOf(t):new Set([t.id]);
   this.selectPartials(event.shiftKey?new Set([...this.pSel,...add]):add);
   this.ed.setStatus(`${this.pSel.size} partial${this.pSel.size>1?'s':''} grabbed (${Math.round(t.med)} Hz${event.altKey?' · harmonic family':''}) · drag up / down to retune · Level, Detune, Xen-Snap below.`);
   if(event.shiftKey)return;/* Shift-click is purely additive selection */
  }
  /* Immediate drag if already grabbed; or seamless one-motion grab-and-drag after 4 px vertical movement */
  const u0=g.u,yStart=event.clientY,c0=this.pCents,id=event.pointerId,core=P(),L=Math.log(core.maxHz(sr)/core.MIN_HZ);
  let activeDrag=alreadySelected,moved=false;
  const canvas=this.targetCanvas();
  if(activeDrag){this._partialDragging=true;this.syncPartialCursor()}
  try{canvas?.setPointerCapture?.(id)}catch{}
  const schedulePausedCommit=()=>{
   if(this._pDragCommitTimer)root.clearTimeout(this._pDragCommitTimer);
   this._pDragCommitTimer=root.setTimeout(()=>{this._pDragCommitTimer=0;if(activeDrag&&moved)this.rewritePartials()},220);
  };
  const move=(/** @type {Xen.PointerInput} */ e)=>{
   if(e.pointerId!==id)return;
   e.stopPropagation();
   this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};
   if(!activeDrag){
    if(Math.abs(e.clientY-yStart)<4)return;
    activeDrag=true;this._partialDragging=true;this.syncPartialCursor();
   }
   const gg=this.geometry(e.clientX,e.clientY,g.lane);
   const nextCents=clamp(Math.round(c0+(gg.u-u0)*L/Math.LN2*1200),-1200,1200);
   if(nextCents!==this.pCents){
    this.pCents=nextCents;moved=true;
    this.syncPartials();
    schedulePausedCommit();
   }
   this.requestDraw();
  };
  const teardown=(commit=true)=>{
   if(this._abortPartialDrag===teardown)this._abortPartialDrag=null;
   root.removeEventListener('pointermove',move,true);
   root.removeEventListener('pointerup',finish,true);
   root.removeEventListener('pointercancel',finish,true);
   try{canvas?.releasePointerCapture?.(id)}catch{}
   if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
   activeDrag=false;
   this._partialDragging=false;
   if(typeof document!=='undefined'&&document.documentElement?.dataset.xwePartialDragging!==undefined)delete document.documentElement.dataset.xwePartialDragging;
   if(commit&&moved){moved=false;this.rewritePartials()}
   this.syncPartialHover();
   this.syncPartialCursor();
   this.requestDraw();
  };
  const finish=(/** @type {Xen.PointerInput} */ e)=>{
   if(e.pointerId!==id)return;
   e.stopPropagation();
   teardown(true);
  };
  this._abortPartialDrag=teardown;
  root.addEventListener('pointermove',move,true);
  root.addEventListener('pointerup',finish,true);
  root.addEventListener('pointercancel',finish,true);
 }
 drawTracks(/** @type {CanvasRenderingContext2D} */ ctx,W,H,k){
  const s=this.session;if(!s?.tracks||!(W>0&&H>0))return;const core=P(),doc=this.ed.doc,v=this.activeViewport(),span=Math.max(1,v.end-v.start),f=this.fv(),stereo=doc.channels.length===2,laneH=stereo?H/2:H,lanes=stereo?2:1;
  const invSpanW=W/span,invFw=1/Math.max(1e-6,f.hi-f.lo),xOff=s.lay.first+core.N/2-v.start,hop=core.HOP;
  const X=c=>(xOff+c*hop)*invSpanW,Y=(u,ln)=>ln*laneH+(1-(u-f.lo)*invFw)*laneH;
  const L=Math.log(core.maxHz(s.sr)/core.MIN_HZ),f0=this.selectedRootHz();
  /* 1) Cached offscreen bitmap for all background partial tracks (one batched stroke on zoom/viewport change, < 0.1 ms drawImage on hover!) */
  const cacheKey=`${s.tracksId}|${W}x${H}|${v.start}-${v.end}|${f.lo.toFixed(4)}-${f.hi.toFixed(4)}|${lanes}`;
  let tc=this._tracksCache;
  if(!tc||tc.key!==cacheKey){
   const cv=tc?.canvas||document.createElement('canvas');
   if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
   const /** @type {CanvasRenderingContext2D} */ g2=cv.getContext('2d');
   g2.clearRect(0,0,W,H);
   g2.save();g2.lineCap='round';g2.strokeStyle='rgba(255,255,255,.30)';g2.lineWidth=1*k;
   g2.beginPath();
   for(const t of s.tracks){
    const x0=X(t.m0),x1=X(t.m0+t.f.length);if(x1<0||x0>W)continue;
    const uArr=this.trackU(t,s.sr);
    const step=Math.max(1,Math.floor(t.f.length/Math.max(24,(x1-x0)*1.2)));
    for(let ln=0;ln<lanes;ln++){
     let on=false;
     for(let i=0;i<t.f.length;i+=step){
      if(!t.a[i]){on=false;continue}
      const x=X(t.m0+i),y=Y(uArr[i],ln);
      if(on)g2.lineTo(x,y);else{g2.moveTo(x,y);on=true}
     }
     const last=t.f.length-1;
     if(step>1&&last>0&&t.a[last]&&on)g2.lineTo(X(t.m0+last),Y(uArr[last],ln));
    }
   }
   g2.stroke();g2.restore();
   tc=this._tracksCache={key:cacheKey,canvas:cv};
  }
  ctx.drawImage(tc.canvas,0,0);
  /* 2) Highlight overlays: hovered Harmonic Family (violet-cyan), hovered single partial (cyan), and grabbed partials (bright gold) */
  const hov=this._pHover,hovId=hov?.track?.id??-1,hovFam=hov?.alt?hov.famIds:null;
  const strokeTrack=(t,du,color,width,glow)=>{
   const x0=X(t.m0),x1=X(t.m0+t.f.length);if(x1<0||x0>W)return;
   const uArr=this.trackU(t,s.sr);
   ctx.save();ctx.lineCap='round';ctx.strokeStyle=color;ctx.lineWidth=width*k;
   if(glow){ctx.shadowColor=glow;ctx.shadowBlur=6*k}
   ctx.beginPath();
   for(let ln=0;ln<lanes;ln++){
    let on=false;
    for(let i=0;i<t.f.length;i++){
     if(!t.a[i]){on=false;continue}
     const x=X(t.m0+i),y=Y(uArr[i]+du,ln);
     if(on)ctx.lineTo(x,y);else{ctx.moveTo(x,y);on=true}
    }
   }
   ctx.stroke();ctx.restore();
  };
  if(hovFam){
   for(const t of s.tracks){
    if(!hovFam.has(t.id)||t.id===hovId)continue;
    const du=this.pSel.has(t.id)?(this.partialShiftCents(t,f0)/1200*Math.LN2/L):0;
    strokeTrack(t,du,'rgba(167,139,250,.92)',2.1,'rgba(139,92,246,.55)');
   }
  }
  if(this.pSel.size){
   const grabbedHot=this._partialDragging||(hov&&hov.isSel&&!hov.alt&&!hov.shift);
   for(const t of s.tracks){
    if(!this.pSel.has(t.id))continue;
    const du=this.partialShiftCents(t,f0)/1200*Math.LN2/L;
    strokeTrack(t,du,grabbedHot?'rgba(254,240,138,1)':'rgba(250,204,21,.95)',grabbedHot?2.7:2.1,grabbedHot?'rgba(250,204,21,.65)':'rgba(250,204,21,.35)');
   }
  }
  if(hov&&(!hov.isSel||hov.alt||hov.shift)){
   const du=hov.isSel?(this.partialShiftCents(hov.track,f0)/1200*Math.LN2/L):0;
   strokeTrack(hov.track,du,hov.alt?'rgba(103,232,249,1)':'rgba(56,189,248,.98)',2.8,'rgba(56,189,248,.75)');
  }
 }
