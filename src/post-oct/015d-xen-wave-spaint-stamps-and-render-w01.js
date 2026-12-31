/*
 * Wave Spectral Paint (Part 3/4) — Stamp Library, Perspective Warp, Loupe & Render Engine
 * Sequential class-body slice inside `js-015d2-xen-chunk-wave-spaint` (`source-manifest.json`).
 * Covers Stamp Library/Warp, UI Sync, Loupe Audition, Session/Worker/Material-Graph & Native Morph.
 */
 buildStampGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-stamp',role:'group','aria-label':'Stamp','data-xwe-stamp-group':'true'});
  /** @type {HTMLSelectElement} */ this.stampSelect=$('select',{class:'xwe-paint-select','aria-label':'Stamp','data-xwe-stamp-select':'true',title:'Stamp from the Spectral Forge library, the Atlas 2026 or your own captures'});
  this.stampSelect.addEventListener('change',()=>{this.selectStamp(this.stampSelect.value);this.stampSelect.blur()});
  const btn=(text,title,fn,attr)=>$('button',{type:'button',title,class:'xwe-stamp-xf-ctl',[attr||'data-xwe-stamp-act']:attr?'true':text,onclick:fn},text);
  /** @type {HTMLButtonElement} */ this.captureBtn=$('button',{type:'button',title:'Capture (or right-click canvas to clear) — drag a rectangle over the spectrum: it becomes the stamp (Alt: cut it out as well)','aria-pressed':'false','data-xwe-stamp-capture':'true',onclick:()=>{if(this.stampPhase==='selecting'&&!this.stampCut){this.setStampPhase('stamping')}else{this.stampCut=false;this.setStampPhase('selecting')}}},'Capture');
  /** @type {HTMLButtonElement} */ this.cutBtn=$('button',{type:'button',class:'xwe-stamp-xf-ctl',title:'Cut out — drag a rectangle to capture AND cut it out of the audio with Soft edges, ready to stamp elsewhere (same as Alt + Capture)','aria-pressed':'false','data-xwe-stamp-cut':'true',onclick:()=>{if(this.stampPhase==='selecting'&&this.stampCut){this.stampCut=false;this.setStampPhase('stamping')}else{this.stampCut=true;this.setStampPhase('selecting')}}},'Cut');
  /** @type {HTMLButtonElement} */ this.stampPerspBtn=$('button',{type:'button',class:'xwe-stamp-xf-ctl xwe-stamp-persp-btn','data-xwe-stamp-perspective':'true','aria-haspopup':'dialog','aria-expanded':'false',title:'Perspective & Curvature Warp — drag A/B/C/D corners, mirror shape, bend AB/CD & AC/BD arches, curve skew and attractor',onclick:()=>this.toggleStampPerspective()});
  this.stampPerspBtn.innerHTML='<svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><path d="M4.2 3.2 L13.8 4.4 L16 14.8 L2 13.6 Z" fill="rgba(56,189,248,.16)" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M3.1 8.4 Q9 6.7 14.9 9.6 M9 3.8 Q10.4 9 9 14.2" fill="none" stroke="currentColor" stroke-width="1" opacity=".78"/><circle cx="4.2" cy="3.2" r="1.4" fill="#67e8f9"/><circle cx="13.8" cy="4.4" r="1.4" fill="#67e8f9"/><circle cx="2" cy="13.6" r="1.4" fill="#c084fc"/><circle cx="16" cy="14.8" r="1.4" fill="#c084fc"/></svg><span>Perspective</span>';
  /** @type {HTMLButtonElement} */ this.stampScratchBtn=$('button',{type:'button',class:'xwe-stamp-xf-ctl xwe-stamp-scratch-btn','data-xwe-stamp-to-scratch':'true',title:'Edit unwarped stamp motif in the Audio Scratchpad — soft-erase edges, morph, paint, or apply FX, then bring it back as a stamp (keeps Perspective warp separate)',onclick:()=>this.sendStampToScratchpad()});
  this.stampScratchBtn.innerHTML='<svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><rect x="2.2" y="3" width="13.6" height="12" rx="2.2" fill="rgba(192,132,252,.14)" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 11.2 L7.2 7.5 L10 10.2 L12.2 6.8 L13.8 9" fill="none" stroke="#c084fc" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="13.4" cy="12.2" r="1.6" fill="#67e8f9"/></svg><span>Scratchpad</span>';
  /** @type {HTMLButtonElement} */ this.timbreDnaBtn=$('button',{type:'button',class:'xwe-timbre-only-ctl','data-xwe-timbre-dna':'true','aria-pressed':'false',title:'Use the active Donor (from Extract Timbre or Donor Library) as the overtone source for Timbre Pen',onclick:()=>{if(!this.donors.get(this.donorSlot)){this.notice('No Donor loaded yet — extract one with Extract Timbre (Shift+U) or pick one in Donor Brush (U).',3400);return}this.timbreUseDonor=!this.isTimbreUsingDonor();this.syncStamp()}},'From Donor');
  /** @type {HTMLSpanElement} */ this.timbreSourceReadout=$('span',{class:'xwe-paint-value xwe-paint-stamp-xf xwe-timbre-only-ctl','data-xwe-timbre-src':'true'});
  /** @type {HTMLSpanElement} */ this.stampReadout=$('span',{class:'xwe-paint-value xwe-paint-stamp-xf xwe-stamp-xf-ctl','data-xwe-stamp-xf':'true'});
  g.append(this.timbreDnaBtn,this.stampSelect,this.captureBtn,this.cutBtn,
   btn('⇋','Mirror stamp motif horizontally (time · keeps Perspective shape)',()=>{this.stampXf.fx*=-1;this.syncStamp()}),btn('⇵','Mirror stamp motif vertically (frequency · keeps Perspective shape)',()=>{this.stampXf.fy*=-1;this.syncStamp()}),
   btn('↺','Rotate left · Q',()=>this.rotateStamp(-1)),btn('↻','Rotate right · E',()=>this.rotateStamp(1)),
   this.stampPerspBtn,this.stampScratchBtn,
   btn('1:1','Reset width, height, rotation and motif mirroring (keeps Perspective warp)',()=>{this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};this.syncStamp()}),this.stampReadout,this.timbreSourceReadout);
  return g;
 }
 /** Loads the active UNWARPED stamp motif into the Audio Scratchpad as real audio PCM so all Spectral Paint tools
     (soft/hard Eraser, Morph, Brush, FX, Partials…) and Offline FX can sculpt the motif independently of Perspective warp. */
 sendStampToScratchpad(){
  if(!this.stamp){this.loadStamps()}
  const st=this.stamp;
  if(!st){this.notice('No stamp active — capture or choose a stamp first.',2800);return false}
  const sr=this.ed.doc?.sampleRate||48000;
  const synth=stampToPcm(st,sr);
  if(!synth||!synth.channels?.[0]?.length){this.notice('Could not render stamp motif to Scratchpad.',2800);return false}
  if(typeof this.ed.loadScratchAudio!=='function'){this.notice('Audio Scratchpad is unavailable.',2500);return false}
  this.closeStampPerspective();
  const ok=this.ed.loadScratchAudio(synth.channels,synth.sampleRate,{label:synth.meta.baseName+' · Stamp',stampMeta:synth.meta,expandFocus:true});
  if(!ok)return false;
  this.markPadStampSynced();this._padStampOf=st;
  if(!this.spectral())this.ed.setViewMode?.('spectral');
  if(this.tool==='select'||this.tool==='stamp')this.setTool('eraser');
  else{this.sync();this.requestDraw()}
  this.notice(`Stamp motif “${synth.meta.baseName}” loaded in Scratchpad (unwarped) · soft-erase edges, morph, paint, or apply FX, then click “Pad → Stamp”.`,4600);
  return true;
 }
 /** STAMP-PAD-01: the Scratchpad's stamp motif as it is NOW — the pad's audio with its open (not yet applied) strokes — and a signature
     that changes with every edit. null when the pad holds no stamp motif. */
 padStampSource(){
  const ed=this.ed,active=ed.activeWorkspace==='scratch';
  const doc=active?ed.doc:ed.scratchContext?.doc,meta=active?ed.scratchStampMeta:ed.scratchContext?.stampMeta;
  if(!doc?.channels?.length||!meta)return null;
  let chans=doc.channels,rev=0;
  const st=active?{session:this.session,undoStack:this.undoStack,bypassPreview:this.bypassPreview}:ed.scratchContext?.paintState;
  const os=st?.session,open=!!os&&!st.bypassPreview&&st.undoStack?.length>0&&!st.undoStack[st.undoStack.length-1]?.cleared&&sameAudioDoc(os.doc,doc);
  if(open&&os.work){chans=os.work;rev=os.workRev||0}
  const sel=doc.selection,useSel=!!sel&&sel.end>sel.start&&(sel.start>0||sel.end<doc.frames);
  return {chans,sampleRate:doc.sampleRate,meta,start:useSel?sel.start:0,end:useSel?sel.end:doc.frames,sig:[doc.id,doc.revision,rev,useSel?sel.start+'-'+sel.end:'all'].join(':')};
 }
 markPadStampSynced(){this._padStampSig=this.padStampSource()?.sig||null}
 /** Before the stamp is used in the PROJECT: if its motif was changed in the Scratchpad since it was sent there (strokes still open
     included), the stamp follows those edits. Before, only the explicit “Pad → Stamp” carried them over: erased parts came back as soon as
     one stamped. Perspective warp, size, rotation and mirroring stay as they are. */
 syncStampFromPad(){
  if(this.isScratch())return false;
  const src=this.padStampSource();
  if(!src||src.sig===this._padStampSig)return false;
  /* only the stamp that came from (or was made from) the pad follows it — a stamp chosen since then stays as chosen */
  if(this.stamp&&this.stamp!==this._padStampOf)return false;
  this._padStampSig=src.sig;
  const stamp=pcmToStamp(src.chans,src.sampleRate,{start:src.start,end:src.end,meta:src.meta});
  if(!stamp){this.notice('The Scratchpad motif is silent: the stamp keeps its previous motif.',3000);return false}
  const at=this.captures.findIndex(c=>c===this.stamp||c.name===stamp.name);
  if(at>=0&&this.captures[at].kind==='capture')this.captures[at]=stamp;else this.captures.unshift(stamp);
  this.stamp=stamp;this._padStampOf=stamp;this.stampPhase='stamping';
  this.fillStampSelect();this.syncStamp();
  this.notice(`Stamp follows the Scratchpad edits (“${stamp.name}”).`,2600);
  return true;
 }
 /** Captures the edited Audio Scratchpad (auto-baking open spectral paint strokes & optional FX chain) back into the active Stamp motif
     while keeping persistent Perspective & Curvature warp completely separate and intact. */
 async captureStampFromScratchpad(){
  const ed=this.ed;
  const hasScratch=ed.activeWorkspace==='scratch'?!!ed.doc:!!ed.scratchContext?.doc;
  if(!hasScratch){this.notice('Audio Scratchpad is empty — send a stamp or paste audio into it first.',3000);return false}
  if(ed.activeWorkspace!=='scratch'){if(!ed.changeWorkspace?.('scratch'))return false}
  if(this.dirty){
   const baked=await this.apply();
   if(!baked)return false;
  }
  if(ed.nodes?.length&&typeof ed.applyChain==='function'){
   if(ed.doc&&ed.doc.selection.start===ed.doc.selection.end)ed.ensureScratchSelection?.();
   await ed.applyChain();
  }
  const doc=ed.doc;if(!doc?.channels?.length||!doc.frames){this.notice('Scratchpad has no audio.',2500);return false}
  const sel=doc.selection,useSel=sel&&sel.end>sel.start;
  const meta=ed.scratchStampMeta||ed.scratchContext?.stampMeta||null;
  const stamp=pcmToStamp(doc.channels,doc.sampleRate,{start:useSel?sel.start:0,end:useSel?sel.end:doc.frames,meta});
  if(!stamp){this.notice('Scratchpad audio is silent — nothing to capture into the stamp.',3000);return false}
  /* Keep captures tidy: if updating a previous Scratchpad edit of the same motif, replace its slot at the top */
  if(meta?.sourceId&&this.captures[0]?.name===stamp.name)this.captures[0]=stamp;
  else this.captures.unshift(stamp);
  this.stamp=stamp;
  this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};
  this.stampPhase='stamping';
  this.fillStampSelect();
  this._padStampSig=this.padStampSource()?.sig||null;this._padStampOf=stamp;/* the stamp IS the pad now: no second, automatic update */
  if(ed.projectContext)ed.changeWorkspace?.('project');
  ed.restoreSavedAudioScratchpad?.();
  this.setTool('stamp');
  this.syncStamp();
  const warped=!isStampWarpIdentity(this.stampWarp);
  this.notice(`Stamp motif updated from Scratchpad (“${stamp.name}”)${warped?' · persistent Perspective warp active':''} — click spectrum to stamp.`,4200);
  return true;
 }
 /** returns cached compiled warp (forward, outline, inverse LUT) for the persistent stampWarp */
 compiledStampWarp(){
  const key=stampWarpKey(this.stampWarp);
  if(this._stampWarpCache&&this._stampWarpCache.key===key)return this._stampWarpCache;
  this._stampWarpCache=compileStampWarp(this.stampWarp);
  return this._stampWarpCache;
 }
 setStampWarp(patch,{save=true}={}){
  this.stampWarp=normalizeStampWarp({...this.stampWarp,...patch});
  this._stampWarpCache=null;
  this.syncStamp();
  this.renderStampPerspective();
  if(save)this.savePrefs();
 }
 mirrorStampWarp(axis){
  this.stampWarp=mirrorStampWarpData(this.stampWarp,axis);
  this._stampWarpCache=null;
  this.syncStamp();
  this.renderStampPerspective();
  this.savePrefs();
 }
 resetStampWarp(){
  this.stampWarp=defaultStampWarp();
  this._stampWarpCache=null;
  this.syncStamp();
  this.renderStampPerspective();
  this.savePrefs();
 }
 closeStampPerspective(){
  if(this._perspPopOutside){document.removeEventListener('pointerdown',this._perspPopOutside,true);this._perspPopOutside=null}
  if(this._perspPopKey){document.removeEventListener('keydown',this._perspPopKey,true);this._perspPopKey=null}
  this.stampPerspPopover?.remove();this.stampPerspPopover=null;this._perspCanvas=null;this._perspSliders=null;this._perspModeBtns=null;this._perspMirrorBtns=null;this._perspDragging=false;
  this.stampPerspBtn?.setAttribute('aria-expanded','false');
 }
 toggleStampPerspective(){
  if(this.stampPerspPopover){this.closeStampPerspective();return}
  const pop=$('div',{class:'xwe-stamp-persp-pop',role:'dialog','aria-label':'Stamp Perspective and Curvature Warp','data-xwe-stamp-persp-popover':'true'});
  this.stampPerspPopover=pop;
  this.stampPerspBtn?.setAttribute('aria-expanded','true');
  const head=$('div',{class:'xwe-persp-head'});
  const titleWrap=$('div',{class:'xwe-persp-title-wrap'});
  titleWrap.append($('span',{class:'xwe-persp-title'},'Perspective & Warp'));
  const headActs=$('div',{class:'xwe-persp-head-acts'});
  const mirrorHBtn=$('button',{type:'button',class:'xwe-persp-mirror','data-xwe-persp-mirror':'h','aria-label':'Mirror stamp shape horizontally','aria-pressed':'false',title:'Mirror stamp shape horizontally (A/C ↔ B/D · also mirrors motif; use Stamp bar ⇋ to mirror motif only)',onclick:()=>this.mirrorStampWarp('h')},'⇋');
  const mirrorVBtn=$('button',{type:'button',class:'xwe-persp-mirror','data-xwe-persp-mirror':'v','aria-label':'Mirror stamp shape vertically','aria-pressed':'false',title:'Mirror stamp shape vertically (A/B ↔ C/D · also mirrors motif; use Stamp bar ⇵ to mirror motif only)',onclick:()=>this.mirrorStampWarp('v')},'⇵');
  this._perspMirrorBtns={h:mirrorHBtn,v:mirrorVBtn};
  const resetBtn=$('button',{type:'button',class:'xwe-persp-reset','data-xwe-persp-reset':'true',title:'Reset corners A–D, curvature, skew and attractor back to rectangle',onclick:()=>this.resetStampWarp()},'Reset');
  const closeBtn=$('button',{type:'button',class:'xwe-persp-close','aria-label':'Close Perspective panel',onclick:()=>this.closeStampPerspective()},'×');
  headActs.append(mirrorHBtn,mirrorVBtn,resetBtn,closeBtn);
  head.append(titleWrap,headActs);

  const stage=$('div',{class:'xwe-persp-stage'});
  const cv=$('canvas',{class:'xwe-persp-canvas',width:256,height:208,'data-xwe-persp-canvas':'true','aria-label':'Interactive Perspective quad A B C D and Attractor'});
  /** @type {HTMLCanvasElement | null} */ this._perspCanvas=cv;
  this._perspHover=null;
  const caption=$('div',{class:'xwe-persp-caption'},'Drag A–D corners (Shift: symmetric) · Drag ◎ attractor · Double-click handle to reset');
  stage.append(cv,caption);

  const PAD=34;
  const toCanvas=(x,y,W,H)=>[PAD+x*(W-PAD*2),PAD+y*(H-PAD*2)];
  const fromCanvas=(px,py,W,H)=>[(px-PAD)/Math.max(1,W-PAD*2),(py-PAD)/Math.max(1,H-PAD*2)];
  const hitTarget=(/** @type {Xen.ClientPoint} */ e)=>{
   const rect=cv.getBoundingClientRect();
   const W=rect.width||256,H=rect.height||208;
   const mx=e.clientX-rect.left,my=e.clientY-rect.top;
   const w=this.stampWarp;
   let best=null,bestD=16;
   for(const id of WARP_CORNERS){
    const [cx,cy]=toCanvas(w[id].x,w[id].y,W,H),d=Math.hypot(mx-cx,my-cy);
    if(d<bestD){bestD=d;best=id}
   }
   const [ax,ay]=toCanvas(w.attrX,w.attrY,W,H),da=Math.hypot(mx-ax,my-ay);
   if(da<bestD){bestD=da;best='attr'}
   return {hit:best,mx,my,W,H};
  };
  cv.addEventListener('pointermove',e=>{
   if(this._perspDragging)return;
   const {hit}=hitTarget(e);
   if(hit!==this._perspHover){this._perspHover=hit;cv.style.cursor=hit?'grab':'default';this.drawStampPerspectiveCanvas()}
  });
  cv.addEventListener('pointerleave',()=>{
   if(this._perspDragging)return;
   if(this._perspHover){this._perspHover=null;cv.style.cursor='default';this.drawStampPerspectiveCanvas()}
  });
  cv.addEventListener('dblclick',e=>{
   const {hit}=hitTarget(e);
   if(!hit)return;
   const def=defaultStampWarp();
   if(hit==='attr'){this.setStampWarp({attrX:.5,attrY:.5,attrPull:0});return}
   if(WARP_CORNERS.some(c=>c===hit)){const c=/** @type {import('../ts/wave/spectralPaintWarpAndTimbre').WarpCornerKey} */ (hit);this.setStampWarp({[c]:{...def[c]}})}
  });
  cv.addEventListener('pointerdown',(/** @type {Xen.PointerInput} */ e)=>{
   if(e.button!==0)return;
   const {hit}=hitTarget(e);
   if(!hit)return;
   e.preventDefault();e.stopPropagation();
   const pid=e.pointerId;
   const dragRect=cv.getBoundingClientRect();
   const W=dragRect.width||256,H=dragRect.height||208;
   this._perspDragging=true;this._perspHover=hit;cv.style.cursor='grabbing';
   try{cv.setPointerCapture?.(pid)}catch{}
   // If dragging the attractor while pull is still 0, engage a gentle positive pull so deformation is immediately visible
   if(hit==='attr'&&Math.abs(this.stampWarp.attrPull)<.04){
    this.setStampWarp({attrPull:.45},{save:false});
   }
   const symPair={A:'B',B:'A',C:'D',D:'C'};
   let dragRaf=0,pendingPatch=null;
   const flush=()=>{dragRaf=0;if(pendingPatch){const p=pendingPatch;pendingPatch=null;this.setStampWarp(p,{save:false})}};
   const move=(/** @type {Xen.PointerInput} */ ev)=>{
    if(ev.pointerId!==pid)return;
    const [nx,ny]=fromCanvas(ev.clientX-dragRect.left,ev.clientY-dragRect.top,W,H);
    if(hit==='attr'){
     pendingPatch={attrX:clamp(nx,-.15,1.15),attrY:clamp(ny,-.15,1.15)};
    }else{
     const patch={[hit]:{x:clamp(nx,-.35,1.35),y:clamp(ny,-.35,1.35)}};
     if(ev.shiftKey){
      const opp=symPair[hit];
      patch[opp]={x:clamp(1-nx,-.35,1.35),y:clamp(ny,-.35,1.35)};
     }
     pendingPatch=patch;
    }
    if(!dragRaf)dragRaf=root.requestAnimationFrame?root.requestAnimationFrame(flush):(flush(),0);
   };
   const up=ev=>{
    if(ev&&ev.pointerId!==undefined&&ev.pointerId!==pid)return;
    root.removeEventListener('pointermove',move,true);
    root.removeEventListener('pointerup',up,true);
    root.removeEventListener('pointercancel',up,true);
    root.removeEventListener('blur',up);
    cv.removeEventListener('lostpointercapture',up);
    if(dragRaf&&root.cancelAnimationFrame)root.cancelAnimationFrame(dragRaf);
    flush();
    this._perspDragging=false;cv.style.cursor='grab';
    this.savePrefs();
   };
   root.addEventListener('pointermove',move,true);
   root.addEventListener('pointerup',up,true);
   root.addEventListener('pointercancel',up,true);
   root.addEventListener('blur',up);
   cv.addEventListener('lostpointercapture',up);
  });

  // Bend Direction / Symmetry mode selector
  const modeRow=$('div',{class:'xwe-persp-modes',role:'group','aria-label':'Bend direction mode'});
  this._perspModeBtns=[];
  for(const [id,label,title] of WARP_MODES){
   const b=$('button',{type:'button',title,'data-xwe-persp-mode':id,'aria-pressed':String(this.stampWarp.bendMode===id),onclick:()=>this.setStampWarp({bendMode:id})},label);
   this._perspModeBtns.push(b);modeRow.append(b);
  }

  // Curvature sliders: AB↔CD, AC↔BD, Curve Skew (bend of bend), Attractor Pull
  const slidersBox=$('div',{class:'xwe-persp-sliders'});
  this._perspSliders={};
  const makeSlider=(key,label,title)=>{
   const row=$('div',{class:'xwe-persp-srow'});
   const top=$('div',{class:'xwe-persp-shead'});
   const lbl=$('span',{class:'xwe-persp-slabel',title},label);
   const val=$('span',{class:'xwe-persp-sval','data-xwe-persp-val':key},'0 %');
   const inp=$('input',{type:'range',min:-100,max:100,step:1,value:Math.round((this.stampWarp[key]||0)*100),'aria-label':label,'data-xwe-persp-slider':key,title:title+' · Double-click to reset'});
   inp.addEventListener('input',()=>this.setStampWarp({[key]:Number(inp.value)/100},{save:false}));
   inp.addEventListener('change',()=>this.savePrefs());
   inp.addEventListener('dblclick',()=>this.setStampWarp({[key]:0}));
   top.append(lbl,val);row.append(top,inp);slidersBox.append(row);
   /** @type {NonNullable<typeof this._perspSliders>} */ (this._perspSliders)[key]={inp,val};
  };
  makeSlider('bendH','AB ↔ CD Arch','Bends the top (A–B) and bottom (C–D) edges vertically (pitch arch over time)');
  makeSlider('bendV','AC ↔ BD Bow','Bends the left (A–C) and right (B–D) edges horizontally (time bow across pitch)');
  makeSlider('bendSkew','Curve Skew','Bend of bend — shifts and inflects where the curvature peaks along each span');
  makeSlider('attrPull','Attractor Pull','Pulls (+) or repels (−) the curved mesh toward/away from the ◎ attractor point');

  pop.append(head,stage,modeRow,slidersBox);
  document.body.append(pop);
  const anchor=this.stampPerspBtn?.getBoundingClientRect?.();
  if(anchor){
   const box=pop.getBoundingClientRect();
   const vw=root.innerWidth||1280,vh=root.innerHeight||800;
   const left=clamp(anchor.left,8,Math.max(8,vw-box.width-8));
   const top=anchor.bottom+box.height+10<=vh?anchor.bottom+6:Math.max(8,anchor.top-box.height-6);
   pop.style.left=left+'px';pop.style.top=top+'px';
  }
  this._perspPopOutside=e=>{
   if(this._perspDragging)return;
   if(!pop.contains(e.target)&&!this.stampPerspBtn?.contains(e.target))this.closeStampPerspective();
  };
  this._perspPopKey=(/** @type {Xen.KeyInput} */ e)=>{
   if(e.key==='Escape'){e.preventDefault();this.closeStampPerspective();this.stampPerspBtn?.focus?.()}
  };
  document.addEventListener('pointerdown',this._perspPopOutside,true);
  document.addEventListener('keydown',this._perspPopKey,true);
  this.renderStampPerspective();
 }
 renderStampPerspective(){
  if(!this.stampPerspPopover)return;
  const w=this.stampWarp;
  if(this._perspMirrorBtns){
   const flipH=((w.B.x+w.D.x)-(w.A.x+w.C.x))<0;
   const flipV=((w.C.y+w.D.y)-(w.A.y+w.B.y))<0;
   this._perspMirrorBtns.h?.setAttribute('aria-pressed',String(flipH));
   this._perspMirrorBtns.v?.setAttribute('aria-pressed',String(flipV));
  }
  if(this._perspModeBtns){
   for(const b of this._perspModeBtns)b.setAttribute('aria-pressed',String(b.dataset.xwePerspMode===w.bendMode));
  }
  if(this._perspSliders){
   for(const [key,el] of Object.entries(this._perspSliders)){
    const pct=Math.round((w[key]||0)*100);
    el.inp.value=String(pct);
    el.val.textContent=(pct>0?'+':'')+pct+' %';
   }
  }
  this.drawStampPerspectiveCanvas();
 }
 drawStampPerspectiveCanvas(){
  const cv=this._perspCanvas;if(!cv)return;
  const ctx=cv.getContext?.('2d');if(!ctx)return;
  const dpr=Math.min(2,root.devicePixelRatio||1),W=256,H=208;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
  ctx.save();ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#060b18';ctx.fillRect(0,0,W,H);
  const PAD=34,iw=W-PAD*2,ih=H-PAD*2;
  const sx=x=>PAD+x*iw,sy=y=>PAD+y*ih;

  // Subtle unwarped reference rectangle
  ctx.strokeStyle='rgba(148,163,184,.22)';ctx.lineWidth=1;ctx.setLineDash([3,3]);
  ctx.strokeRect(sx(0),sy(0),iw,ih);ctx.setLineDash([]);

  // Compiled forward warp
  const cw=this.compiledStampWarp(),w=this.stampWarp,pt={x:0,y:0};
  const mapPt=(u,v)=>{cw.forward(u,v,pt);return [sx(pt.x+.5),sy(pt.y+.5)]};

  // Fill warped silhouette (tinted with active stamp energy preview if available)
  ctx.beginPath();
  for(let k=0;k<cw.outline.length;k++){
   const [ox,oy]=cw.outline[k],x=sx(ox+.5),y=sy(oy+.5);
   if(k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();
  ctx.fillStyle='rgba(56,189,248,.11)';ctx.fill();

  // Optional subtle live stamp preview dots inside the warped mesh (reflecting separate motif mirror fx/fy)
  const st=this.stamp;
  if(st&&st.data&&st.width>0&&st.height>0){
   const cols=18,rows=14,mfx=this.stampXf.fx<0,mfy=this.stampXf.fy<0;
   for(let j=0;j<rows;j++){
    const v=(j+.5)/rows,sv=mfy?1-v:v,ry=clamp(Math.floor(sv*st.height),0,st.height-1);
    for(let i=0;i<cols;i++){
     const u=(i+.5)/cols,su=mfx?1-u:u,rx=clamp(Math.floor(su*st.width),0,st.width-1);
     const amp=st.data[ry*st.width+rx];
     if(amp<.08)continue;
     const [px,py]=mapPt(u,v);
     ctx.fillStyle=`rgba(103,232,249,${clamp(amp*.45,.08,.45).toFixed(2)})`;
     ctx.fillRect(px-1.5,py-1.5,3,3);
    }
   }
  }

  // 8x8 curved perspective mesh grid
  const N=8,S=20;
  ctx.lineWidth=1;
  for(let g=0;g<=N;g++){
   const t=g/N,isEdge=g===0||g===N;
   ctx.strokeStyle=isEdge?'rgba(103,232,249,.9)':'rgba(148,163,184,.34)';
   ctx.lineWidth=isEdge?1.6:1;
   ctx.beginPath();
   for(let s=0;s<=S;s++){const [px,py]=mapPt(s/S,t);if(s===0)ctx.moveTo(px,py);else ctx.lineTo(px,py)}
   ctx.stroke();
   ctx.beginPath();
   for(let s=0;s<=S;s++){const [px,py]=mapPt(t,s/S);if(s===0)ctx.moveTo(px,py);else ctx.lineTo(px,py)}
   ctx.stroke();
  }

  // Attractor ◎ handle + gravitational halo
  const ax=sx(w.attrX),ay=sy(w.attrY),pull=w.attrPull,aHot=this._perspHover==='attr';
  if(Math.abs(pull)>.02){
   const r1=14+Math.abs(pull)*22,r2=24+Math.abs(pull)*34;
   ctx.strokeStyle=pull>0?'rgba(192,132,252,.35)':'rgba(251,191,36,.35)';
   ctx.setLineDash([2,3]);ctx.lineWidth=1;
   ctx.beginPath();ctx.arc(ax,ay,r1,0,TAU);ctx.stroke();
   ctx.beginPath();ctx.arc(ax,ay,r2,0,TAU);ctx.stroke();
   ctx.setLineDash([]);
  }
  ctx.fillStyle=pull<0?'rgba(251,191,36,.22)':'rgba(192,132,252,.22)';
  ctx.strokeStyle=aHot?'#ffffff':(pull<0?'#fbbf24':'#c084fc');
  ctx.lineWidth=aHot?2:1.5;
  ctx.beginPath();ctx.arc(ax,ay,7.5,0,TAU);ctx.fill();ctx.stroke();
  ctx.fillStyle=pull<0?'#fde68a':'#e9d5ff';
  ctx.beginPath();ctx.arc(ax,ay,2.2,0,TAU);ctx.fill();

  // Four labeled corner handles A, B, C, D
  const cornerCols={A:'#67e8f9',B:'#38bdf8',C:'#a78bfa',D:'#c084fc'};
  ctx.font='700 9.5px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const id of WARP_CORNERS){
   const [cx,cy]=[sx(w[id].x),sy(w[id].y)],hot=this._perspHover===id;
   ctx.fillStyle=hot?'#0f172a':'#081022';
   ctx.strokeStyle=hot?'#ffffff':cornerCols[id];
   ctx.lineWidth=hot?2.2:1.6;
   ctx.beginPath();ctx.arc(cx,cy,9,0,TAU);ctx.fill();ctx.stroke();
   ctx.fillStyle=hot?'#ffffff':cornerCols[id];
   ctx.fillText(id,cx,cy+.5);
  }
  ctx.restore();
 }
 /** loads the Forge presets at once and the Atlas 2026 variants in the background */
 loadStamps(){
  const lib=root.__XenForgeStampLibrary;
  if(!this.stampLib.length&&lib){try{this.stampLib=(lib.presets()||[]).map(p=>this.wrapStamp(p,'preset'))}catch(e){console.warn('[Spectral Paint] stamp presets unavailable:',e)}}
  if(!this.stamp&&this.stampLib.length&&this.stampPhase!=='selecting')this.stamp=this.stampLib[0];
  if(!this.stampAtlas&&lib?.atlas){this.stampAtlas=[];Promise.resolve().then(()=>lib.atlas()).then(list=>{this.stampAtlas=(list||[]).map(p=>this.wrapStamp(p,'atlas'));this.fillStampSelect()}).catch(e=>{console.warn('[Spectral Paint] Atlas 2026 unavailable:',e)})}
  this.fillStampSelect();
 }
 wrapStamp(/** @type {import('../ts/runtime/spectralStampLibrary').BuiltinSpectralStampPreset} */ p,kind){const s=p.stamp;return {id:(kind==='atlas'?'atlas:':'')+p.id,name:p.name,category:kind==='atlas'?'Atlas 2026':p.category,color:p.previewColor||'#70d8e3',width:s.width,height:s.height,data:s.data,grainData:s.grainData,ref:1,uPerRow:null,natU:null,kind}}
 allStamps(){return [...this.captures,...this.stampLib,...(this.stampAtlas||[])]}
 fillStampSelect(){
  const sel=this.stampSelect;if(!sel)return;
  const groups=new Map();for(const s of this.allStamps()){const k=s.kind==='capture'?'Captured':s.category==='Atlas 2026'?'Atlas 2026':String(s.category||'').replace(/^./,c=>c.toUpperCase());if(!groups.has(k))groups.set(k,[]);groups.get(k).push(s)}
  sel.replaceChildren();
  if(!groups.size)sel.append($('option',{value:''},'no stamps — click Capture'));
  for(const [k,list] of groups){const og=$('optgroup',{label:k});for(const s of list)og.append($('option',{value:s.id},s.name));sel.append(og)}
  if(this.stamp)sel.value=this.stamp.id;else sel.selectedIndex=-1;
 }
 selectStamp(id){const s=this.allStamps().find(x=>x.id===id);if(!s)return;this.stamp=s;this.timbreUseDonor=false;this.stampPhase='stamping';this.ed.setStatus(`Stamp “${s.name}” · click to place · right-click: clear & capture · Soft: edge feather · ←→ width · ↑↓ height · Q/E rotate · wheel size · Shift: original pitch · Alt carves`);this.syncStamp()}
 setStampPhase(phase){const has=this.tool==='donor'?!!this.donorSlot:!!this.stamp;this.stampPhase=phase==='selecting'||!has?'selecting':'stamping';if(this.tool==='donor'){this.ed.setStatus(this.stampPhase==='selecting'?'Donor capture: drag a rectangle over the part of this song whose timbre you want (its time span and band). Esc cancels.':'Donor: paint where its timbre should go.');this.syncDonor();this.requestDraw();return}this.ed.setStatus(this.stampPhase==='selecting'?(this.stampCut?'Cut out: drag a rectangle over the spectrum — it is cut out (with Soft edges) and loaded into the stamp. Esc cancels.':'Capture: drag a rectangle over the spectrum — it becomes the stamp (Cut or Alt: cut it out as well). Esc cancels.'):'Stamp: click to place it (right-click clears the stamp for a new capture).');this.syncStamp()}
 /** right-click on the spectrum clears the active stamp and switches to capture mode (like the Spectral Forge), suppressing the Wave Editor context menu */
 contextMenu(/** @type {Xen.FieldInput} */ event){
  if(!this.painting())return false;
  if(this.capture||this.extractLasso){event.preventDefault();event.stopPropagation();this.capture=null;this.extractLasso=null;this.requestDraw();return true}
  if(this.tool==='donorExtract'&&this.lastExtractShape){event.preventDefault();event.stopPropagation();this.lastExtractShape=null;this.requestDraw();return true}
  /* CLONE-02: right-click clears the clone source and its kept offset — Alt-click sets a new one */
  if(this.tool==='clone'){event.preventDefault();event.stopPropagation();this.ed.closeMenu?.();const lasso=this.cloneShape==='lasso',had=lasso?!!(this.cloneLasso||this.cloneTrace):!!(this.cloneSrc||this.cloneOff);this.cloneSrc=null;this.cloneOff=null;this.cloneLasso=null;this.cloneTrace=null;
   this.notice(lasso?(had?'Clone lasso cleared — drag around the next structure to copy.':'No lasso yet — drag around the structure to copy.'):(had?'Clone source cleared — Alt-click a new place to copy from.':'No clone source set — Alt-click the place to copy from.'),2600);this.requestDraw();return true}
  if(this.tool==='stamp'||this.tool==='timbre'){
   event.preventDefault();event.stopPropagation();this.ed.closeMenu?.();
   const had=!!this.stamp;
   this.stamp=null;this.stampPhase='selecting';
   if(this.stampSelect)this.stampSelect.selectedIndex=-1;
   this.syncStamp();
   this.notice(had?'Stamp cleared — drag a rectangle to capture (Cut or Alt: cut out with soft edges).':'Capture mode — drag a rectangle over the spectrum (Cut or Alt: cut out).',3000);
   return true;
  }
  return false;
 }
 rotateStamp(dir){this.stampXf.rot=((this.stampXf.rot+dir*ROT_STEP)%TAU+TAU)%TAU;if(this.stampXf.rot>Math.PI)this.stampXf.rot-=TAU;this.syncStamp()}
 scaleStamp(kx,ky){const x=this.stampXf;x.sx=clamp(x.sx*kx,STAMP_MIN,STAMP_MAX);x.sy=clamp(x.sy*ky,STAMP_MIN,STAMP_MAX);this.syncStamp()}
 /** arrow keys like the Forge: a tap is fine (0.004), holding accelerates (after 2 / 4 / 6 s: 0.015 / 0.03 / 0.06) */
 arrowDelta(/** @type {Xen.KeyInput} */ e){const now=performance.now();if(!e.repeat||!(e.key in this.arrowHold)){this.arrowHold[e.key]=now;return .004}const held=now-this.arrowHold[e.key];return held>=6000?.06:held>=4000?.03:held>=2000?.015:.004}
 syncStamp(){
  const x=this.stampXf,warped=!isStampWarpIdentity(this.stampWarp);
  if(this.stampReadout)this.stampReadout.textContent=`W ${x.sx.toFixed(2)} · H ${x.sy.toFixed(2)} · ${Math.round(x.rot*180/Math.PI)}°${x.fx<0?' ⇋':''}${x.fy<0?' ⇵':''}${warped?' · Warp':''}`;
  if(this.stampPerspBtn)this.stampPerspBtn.dataset.active=String(warped);
  if(this.stampScratchBtn)this.stampScratchBtn.disabled=!this.stamp;
  this.captureBtn?.setAttribute('aria-pressed',String(this.stampPhase==='selecting'&&!this.stampCut));
  this.cutBtn?.setAttribute('aria-pressed',String(this.stampPhase==='selecting'&&this.stampCut));
  if(this.stampSelect){if(this.stamp&&this.stampSelect.value!==this.stamp.id)this.stampSelect.value=this.stamp.id;else if(!this.stamp)this.stampSelect.selectedIndex=-1}
  if(this.timbreDnaBtn){
   const d=this.donors.get(this.donorSlot),useD=this.isTimbreUsingDonor();
   this.timbreDnaBtn.disabled=!d;
   this.timbreDnaBtn.setAttribute('aria-pressed',String(useD));
   this.timbreDnaBtn.title=d?`Use active Donor “${d.name}” as Timbre Pen overtone profile`:'Extract a Donor (Shift+U) or pick one in Donor Brush (U) to paint new melodies with its overtones';
  }
  if(this.timbreSourceReadout&&this.tool==='timbre'){
   const src=this.timbreSource();
   const detail=src?(src.broadband?'noise/air':(src.breathPct>=5?`${src.peaks.length}p · ${src.breathPct}% breath`:`${src.peaks.length}p · tonal`)):'';
   this.timbreSourceReadout.textContent=src?(src.sourceKind==='donor'?`Donor · ${String(src.sourceName||'Donor').slice(0,16)} · ${detail}`:detail):'no timbre';
  }
  if(this.stampPerspPopover)this.drawStampPerspectiveCanvas();
  this.ed.syncScratchStampUI?.();
  this.requestDraw();
 }
 /** geometry of a stamp placed at g: centre (column / row of the session grid), rows per stamp row, the rotated + warped half extents */
 stampPlace(g,shift){
  const st=/** @type {import('../ts/wave/editorAndPaint').SpectralStamp} */ (this.stamp),s=this.session,core=P(),R=core.ROWS,sr=s?.sr||this.ed.doc.sampleRate,L=Math.log(core.maxHz(sr)/core.MIN_HZ);
  const uRow=st.uPerRow??Math.log(1000)/(st.height*L);/* Forge stamps: the height spans 20 Hz … 20 kHz at scale 1 */
  const natU=st.natU??core.hzToU(Math.sqrt(20*20000),sr),uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,u=shift?natU:uEff,x=this.stampXf,cos=Math.cos(x.rot),sin=Math.sin(x.rot);
  const cw=this.compiledStampWarp();
  let ex,ey;
  if(cw.identity){
   const hw=st.width/2,hh=st.height/2;
   ex=Math.abs(hw*x.sx*cos)+Math.abs(hh*x.sy*sin);
   ey=Math.abs(hw*x.sx*sin)+Math.abs(hh*x.sy*cos);
  }else{
   const xs=[cw.minX*st.width,cw.maxX*st.width],ys=[cw.minY*st.height,cw.maxY*st.height];
   ex=0;ey=0;
   for(const bx of xs)for(const by of ys){
    const sx=bx*x.sx,sy=by*x.sy;
    ex=Math.max(ex,Math.abs(cos*sx-sin*sy));
    ey=Math.max(ey,Math.abs(sin*sx+cos*sy));
   }
  }
  return {u,uRow,rpsr:uRow*(R-1),ex,ey,cos,sin,cw};
 }
 /** smoothstep soft-edge feather mask (0…1) inside [0, 1] × [0, 1]; stampSoft = 0 → hard rectangle, 1 → fades smoothly from centre to all four borders */
 stampEdge(ux,uy){
  const s=clamp(this.stampSoft,0,1);if(s<=1e-4)return 1;
  const dx=Math.min(ux,1-ux)*2,dy=Math.min(uy,1-uy)*2;
  const fx=dx>=s?1:(dx<=0?0:dx/s),fy=dy>=s?1:(dy<=0?0:dy/s);
  return (fx*fx*(3-2*fx))*(fy*fy*(3-2*fy));
 }
 /** stamp value (0…1) and grain at an offset from its centre, in stamp pixels (x = frames, y = stamp rows downwards).
     Perspective warp defines the shape (and its own mirrored orientation); stampXf.fx / fy mirror ONLY the motif inside that shape. */
 stampSample(ox,oy,pl,out){
  const st=/** @type {import('../ts/wave/editorAndPaint').SpectralStamp} */ (this.stamp),x=this.stampXf,cw=pl?.cw||this.compiledStampWarp();
  const lx=(pl.cos*ox+pl.sin*oy)/x.sx,ly=(-pl.sin*ox+pl.cos*oy)/x.sy;
  let u,v,mask=1;
  if(cw.identity){
   u=lx/st.width+.5;v=ly/st.height+.5;
   if(u<0||v<0||u>1||v>1)return 0;
  }else{
   const uv={u:0,v:0};
   mask=cw.lookup(lx/st.width,ly/st.height,uv);
   if(!(mask>1e-4))return 0;
   u=uv.u;v=uv.v;
  }
  const su=x.fx<0?1-u:u,sv=x.fy<0?1-v:v;
  const px=su*st.width-.5,py=sv*st.height-.5;
  const edge=this.stampEdge(su,sv)*mask;if(!(edge>0))return 0;
  const x0=clamp(Math.floor(px),0,st.width-1),y0=clamp(Math.floor(py),0,st.height-1),x1=Math.min(st.width-1,x0+1),y1=Math.min(st.height-1,y0+1),fx=clamp(px-x0,0,1),fy=clamp(py-y0,0,1),W=st.width;
  const bil=A=>(A[y0*W+x0]*(1-fx)+A[y0*W+x1]*fx)*(1-fy)+(A[y1*W+x0]*(1-fx)+A[y1*W+x1]*fx)*fy;
  if(out)out.grain=st.grainData?bil(st.grainData):.7;
  return bil(st.data)*edge;
 }
 ghostImage(){
  const st=this.stamp;if(!st)return null;
  const softKey=Math.round(clamp(this.stampSoft,0,1)*100),cw=this.compiledStampWarp();
  const fx=this.stampXf.fx<0?-1:1,fy=this.stampXf.fy<0?-1:1,warpKey=cw.key+'|'+fx+','+fy;
  if(st.ghost&&st.ghostSoft===softKey&&st.ghostWarpKey===warpKey)return st.ghost;
  const hex=String(st.color||'#70d8e3').replace('#',''),col=hex.length===6?[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)):[112,216,227];
  const cv=document.createElement('canvas');
  if(cw.identity){
   cv.width=st.width;cv.height=st.height;const g=/** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')),img=g.createImageData(st.width,st.height),px=img.data;
   for(let y=0;y<st.height;y++){const sy=fy<0?st.height-1-y:y,uy=(sy+.5)/st.height;for(let x=0;x<st.width;x++){const sx=fx<0?st.width-1-x:x,i=y*st.width+x,v=st.data[sy*st.width+sx]*this.stampEdge((sx+.5)/st.width,uy),a=v>1e-4?clamp(1+20*Math.log10(v)/42,0,1):0;px[i*4]=col[0];px[i*4+1]=col[1];px[i*4+2]=col[2];px[i*4+3]=a*235}}
   g.putImageData(img,0,0);
  }else{
   const spanX=cw.maxX-cw.minX,spanY=cw.maxY-cw.minY;
   const gw=clamp(Math.round(st.width*spanX),24,256),gh=clamp(Math.round(st.height*spanY),24,256);
   cv.width=gw;cv.height=gh;const g=/** @type {CanvasRenderingContext2D} */ (cv.getContext('2d')),img=g.createImageData(gw,gh),px=img.data,uv={u:0,v:0},W=st.width,H=st.height;
   for(let y=0;y<gh;y++){
    const ny=cw.minY+(y+.5)/gh*spanY;
    for(let x=0;x<gw;x++){
     const nx=cw.minX+(x+.5)/gw*spanX,m=cw.lookup(nx,ny,uv);
     if(m<=1e-4)continue;
     const su=fx<0?1-uv.u:uv.u,sv=fy<0?1-uv.v:uv.v;
     const sx=su*W-.5,sy=sv*H-.5,x0=clamp(Math.floor(sx),0,W-1),y0=clamp(Math.floor(sy),0,H-1),x1=Math.min(W-1,x0+1),y1=Math.min(H-1,y0+1),bx=clamp(sx-x0,0,1),by=clamp(sy-y0,0,1);
     const raw=(st.data[y0*W+x0]*(1-bx)+st.data[y0*W+x1]*bx)*(1-by)+(st.data[y1*W+x0]*(1-bx)+st.data[y1*W+x1]*bx)*by;
     const v=raw*this.stampEdge(su,sv)*m,a=v>1e-4?clamp(1+20*Math.log10(v)/42,0,1):0;
     const i=(y*gw+x)*4;px[i]=col[0];px[i+1]=col[1];px[i+2]=col[2];px[i+3]=a*235;
    }
   }
   g.putImageData(img,0,0);
  }
  Object.defineProperty(st,'ghost',{value:cv,configurable:true,writable:true});
  Object.defineProperty(st,'ghostSoft',{value:softKey,configurable:true,writable:true});
  Object.defineProperty(st,'ghostWarpKey',{value:warpKey,configurable:true,writable:true});
  return cv;
 }
 /** Whether Timbre Pen (C) should pull its overtone profile from the active DNA Donor instead of the Stamp selector */
 isTimbreUsingDonor(){
  const d=this.donors?.get(this.donorSlot);
  if(!d?.channels?.length)return false;
  if(this.timbreUseDonor===true)return true;
  if(this.timbreUseDonor===false)return false;
  /* Auto mode: if the user has a DNA Donor loaded and has not explicitly captured/chosen a custom stamp, use the DNA Donor! */
  return !this.stamp||this.stamp.kind!=='capture';
 }
 /** Clean overtone profile extracted directly from a DNA Donor's raw PCM (cached per donor + sampleRate) */
 timbreFromDonor(d,sr){
  if(!d?.channels?.length)return null;
  const core=P();if(!core)return null;
  if(d._timbreProfile&&d._timbreProfile.sr===sr)return d._timbreProfile.data;
  const chs=this.donorAt(d,sr),maxN=Math.min(chs[0].length,Math.round(sr*2.0));
  if(maxN<core.N)return null;
  const mono=new Float32Array(maxN);
  for(const c of chs)for(let i=0;i<maxN;i++)mono[i]+=c[i]/chs.length;
  const an=core.analyze({start:0,channels:[mono]},sr,0,maxN),lay=an.lay,ax=core.axis(sr),spec=an.spec[0],K=core.K,R=core.ROWS;
  const M=lay.frames;if(M<1)return null;
  const colE=new Float32Array(M);let maxE=0;
  for(let m=0;m<M;m++){const o=m*K;let e=0;for(let k=1;k<K-1;k++)e+=Math.hypot(spec.re[o+k],spec.im[o+k]);colE[m]=e;if(e>maxE)maxE=e}
  const rawProf=new Float32Array(R),activeFrames=[];let cnt=0;
  for(let m=0;m<M;m++){
   if(colE[m]<.3*maxE)continue;cnt++;activeFrames.push(m);const o=m*K;
   for(let r=0;r<R;r++){
    const y=R-1-r,hz=core.uToHz(r/(R-1),sr),kl=core.uToHz((r-.5)/(R-1),sr)/ax.binHz,kh=core.uToHz((r+.5)/(R-1),sr)/ax.binHz;let v=0;
    if(kh-kl<1){const kf=hz/ax.binHz,k0=Math.floor(kf),fr=kf-k0;if(k0>=1&&k0<K-1)v=Math.hypot(spec.re[o+k0],spec.im[o+k0])*(1-fr)+Math.hypot(spec.re[o+k0+1],spec.im[o+k0+1])*fr}
    else for(let k=Math.max(1,Math.ceil(kl));k<=Math.min(K-2,Math.floor(kh));k++)v=Math.max(v,Math.hypot(spec.re[o+k],spec.im[o+k]));
    rawProf[y]+=v;
   }
  }
  if(!cnt)return null;
  for(let y=0;y<R;y++)rawProf[y]/=cnt;
  const built=buildCleanTimbreProfile(rawProf,R,1/(R-1),sr,core,.98,resolveTimbrePeaks(spec,activeFrames,core,sr,R,R-1));
  const res=built?{...built,sourceKind:'donor',sourceName:d.name||'Donor'}:null;
  Object.defineProperty(d,'_timbreProfile',{value:{sr,data:res},configurable:true,writable:true});
  return res;
 }
 /** Timbre source: clean noise-floor-subtracted overtone profile from either the active DNA Donor or the current Stamp/Capture,
     with harmonic-supported fundamental refY and phase-coherent tonality so Timbre Pen (C) draws clean musical voices instead of buzz. */
 timbreSource(){
  const core=P(),sr=this.ed.doc?.sampleRate||48000;if(!core)return null;
  if(this.isTimbreUsingDonor()){
   const d=this.donors.get(this.donorSlot),dt=this.timbreFromDonor(d,sr);
   if(dt)return dt;
  }
  const st=this.stamp;if(!st)return null;if(st.timbre&&st.timbre.sr===sr)return st.timbre;
  const W=st.width,H=st.height,d=st.data,colE=new Float32Array(W);let maxE=0;
  for(let x=0;x<W;x++){let e=0;for(let y=0;y<H;y++)e+=d[y*W+x];colE[x]=e;if(e>maxE)maxE=e}
  const rawProf=new Float32Array(H);let n=0,gs=0,gn=0;
  for(let x=0;x<W;x++){if(colE[x]<.3*maxE)continue;n++;for(let y=0;y<H;y++){const v=d[y*W+x];rawProf[y]+=v;if(st.grainData&&v>.05){gs+=st.grainData[y*W+x]*v;gn+=v}}}
  if(!n)return null;
  for(let y=0;y<H;y++)rawProf[y]/=n;
  const L=Math.log(core.maxHz(sr)/core.MIN_HZ),uRow=st.uPerRow??Math.log(1000)/(H*L);
  const grainHint=st.kind==='capture'?null:(gn?gs/gn:null);
  const built=buildCleanTimbreProfile(rawProf,H,uRow,sr,core,grainHint,st.timbreResolved?.sr===sr?st.timbreResolved.data:null);
  if(!built)return null;
  const t={...built,sr,sourceKind:'stamp',sourceName:st.name||'Stamp'};
  Object.defineProperty(st,'timbre',{value:t,configurable:true,writable:true});
  return t;
 }
 syncSliderStates(){
  if(!this.sliders)return;
  const dis={hardness:this.profile==='hard',tone:this.tool==='brush'&&this.brushMode!=='paint',angle:this.roundness>=.98};
  for(const [k,el] of Object.entries(this.sliders)){
   const off=!!dis[k];
   el.dataset.disabled=String(off);
   const inp=/** @type {HTMLInputElement | null} */ (el.querySelector('input'));if(inp)inp.disabled=off;
  }
 }
 sync(){
  const spectral=this.spectral(),open=!!this.ed.overlay;
  if(this.toolsEl){
   this.toolsEl.hidden=!open;
   this.toolsEl.querySelectorAll('[data-xwe-paint-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xwePaintTool===this.tool)));
   const z=this.toolsEl.querySelector('[data-xwe-freq-zoom]');if(z){/* keeps its place in the Wave view (no re-wrap on Wave ⇄ Spectrum): a class, not [hidden] — the layered base rule [hidden]{display:none!important} beats any unlayered rule */z.classList.toggle('is-off',!spectral);z.inert=!spectral;z.setAttribute('aria-hidden',String(!spectral))}this.loupeBtn?.setAttribute('aria-pressed',String(!!this.loupeOn));
   if(this.zoomLabel){const f=this.fv(),sr=this.ed.doc?.sampleRate||48000,hz=u=>{const v=P().uToHz(u,sr);return v>=1000?(v/1000).toFixed(v>=10000?1:2)+'k':Math.round(v)+''};this.zoomLabel.textContent=f.hi-f.lo>.999?'':`${hz(f.lo)}–${hz(f.hi)} Hz`}
  }
  const bar=this.bar;
  if(bar){
   const t=this.tool,gt=t==='gradient'?this.gradTool:null,is=x=>t===x||gt===x;
   const hasArch=!!this.appliedArchiveForCurrentDoc();
   bar.hidden=!open||(!spectral&&t!=='structure')||(t==='select'&&!this.session&&!this.layersOpen&&!hasArch);/* folds away while Select is active and nothing is open */
   bar.dataset.tool=t;
   this.toolNameEl.textContent=t==='select'?'Spectral edits':toolName(t);
   this.brushModes.hidden = !is("brush");
   this.eraserModes.hidden = !is("eraser");
   this.morphModes.hidden = t !== "morph";
   if (this.morphAxes) this.morphAxes.hidden = t !== "morph";
   if (this.morphCrossSeg) this.morphCrossSeg.hidden = t !== "morph";
   if (this.starSpaceSeg) this.starSpaceSeg.hidden = t !== "morph" || !STAR_MODES.has(this.morphMode);
   if (this.morphQualSeg) this.morphQualSeg.hidden = t !== "morph";
   if (this.morphFormantBtn)
     this.morphFormantBtn.setAttribute("aria-pressed", String(!!this.morphFormant));
   if (this.morphStnBtn) this.morphStnBtn.setAttribute("aria-pressed", String(!!this.morphStn));
   {
     const ct = t === "clone",
       cl = ct && this.cloneMode === "clone";
     this.cloneModes.hidden = !ct;
     this.cloneBlendSeg.hidden = !ct;
     this.cloneShapeSeg.hidden = !cl;
     this.cloneAlignSeg.hidden = !cl || this.cloneShape === "lasso";
     this.cloneAxisSeg.hidden = !cl;
     this.cloneSnapBtn.hidden = !cl || this.cloneAxis === "time";
     this.cloneSnapBtn.setAttribute("aria-pressed", String(this.cloneSnap));
   }
   this.gradSelect.hidden = t !== "gradient";
   if (t === "gradient") this.gradSelect.value = this.gradTool;
   this.vowelSeg.hidden = !is("formant");
   this.partialGroup.hidden = t !== "partial";
   if (this.liveGridGroup) this.liveGridGroup.hidden = t !== "livegrid";
   if (this.structureGroup) this.structureGroup.hidden = t !== "structure";
   this.fxGroup.hidden = !is("fx");
   if (this.extractGroup) this.extractGroup.hidden = t !== "donorExtract";
   this.donorGroup.hidden = !is("donor");
   this.rhythmGroup.hidden = !RHYTHM_TOOLS.has(t);
   if (!this.rhythmGroup.hidden) this.syncRhythm();
   if (t === "donorExtract") this.syncExtract();
   if (is("donor")) this.syncDonor();
   else this.syncDonorChainUI();
   if (t === "partial") this.syncPartials();
   if (t === "livegrid") this.refreshGridStatus?.();
   if (t === "structure") this.ed.syncStructureRibbon?.();
   this.phaseModes.hidden = !is("phase");
   this.stampGroup.hidden = t !== "stamp" && t !== "timbre";
   this.stampGroup.dataset.mode = t;
   const tipT=TIP_TOOLS.has(t)||TIME_TIP_TOOLS.has(t)||t==='gradient';this.tipGroup.hidden=!tipT;/** @type {HTMLCanvasElement} */ (this.curveCanvas).hidden=!tipT||this.profile!=='custom';if(!/** @type {HTMLCanvasElement} */ (this.curveCanvas).hidden)this.drawCurve();
   this.tipGroup.querySelectorAll('[data-xwe-tip]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweTip===this.profile)));
   const show={size:!['stamp','select','line','partial','livegrid','donorExtract','structure'].includes(t),intensity:!['select','partial','livegrid','donorExtract','structure'].includes(t),soft:t==='stamp',hardness:TIP_TOOLS.has(t)||TIME_TIP_TOOLS.has(t)||t==='gradient',tone:t==='brush'||t==='line',partials:t==='harmonic',rolloff:t==='harmonic',density:t==='spray',roundness:TIP_TOOLS.has(t),angle:TIP_TOOLS.has(t),flow:AIR_TOOLS.has(t)};
   for(const [k,el] of Object.entries(this.sliders??{}))el.hidden=!show[k];
   this.syncSliderStates();
   for(const [seg,key,attr] of /** @type {[buttons: HTMLElement | undefined, setting: keyof this, attribute: string][]} */ ([[this.cloneModes,'cloneMode','xweCloneMode'],[this.cloneShapeSeg,'cloneShape','xweCloneShape'],[this.cloneAlignSeg,'cloneAlign','xweCloneAlign'],[this.cloneAxisSeg,'cloneAxis','xweCloneAxis'],[this.cloneBlendSeg,'cloneMix','xweCloneBlend'],[this.phaseModes,'phaseMode','xwePhaseMode'],[this.brushModes,'brushMode','xweBrushMode'],[this.eraserModes,'eraserMode','xweEraserMode'],[this.morphModes,'morphMode','xweMorphMode'],[this.morphAxes,'morphAxis','xweMorphAxis'],[this.morphCrossSeg,'morphCrossMode','xweMorphCross'],[this.starSpaceSeg,'starSpaceMode','xweStarSpace'],[this.vowelSeg,'vowel','xweVowel']]))
    seg?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attr]===this[key])));
   const cm=MORPH_CURSOR_MODES.find(m=>m[0]===this.morphCursor)||MORPH_CURSOR_MODES[0];
   const morphToolBtn=this.toolsEl?.querySelector('[data-xwe-paint-tool="morph"]');
   if(morphToolBtn){
    morphToolBtn.title=`Morph · M — reshape the spectrum like an image; the sound follows (Phase-Warp) · Double-click here to change cursor style (current: ${cm[1]})`;
   }
   const pushBtn=this.morphModes?.querySelector('[data-xwe-morph-mode="push"]');
   if(pushBtn){
    pushBtn.title=`${pushBtn.dataset.xweBaseTitle||'Push morph'} · Double-click here to change cursor style (current: ${cm[1]})`;
   }
   const freeBtn=this.morphAxes?.querySelector('[data-xwe-morph-axis="free"]');
   if(freeBtn){
    freeBtn.dataset.xweMorphCursor=cm[0];
    freeBtn.title=`${freeBtn.dataset.xweBaseTitle||'Free morph'} · Double-click here to change cursor style (current: ${cm[1]})`;
   }
   this.engineSeg.hidden=t==='livegrid'||t==='donorExtract'||t==='structure';
   this.engineSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xwePaintEngine===this.engine)));
   const activeN=this.activeStrokeCount();
   if(!this.dirty&&this.bypassPreview)this.bypassPreview=false;
   if(this.layersBtn){
    const sL=this.session,lCount=sL?.layers?.length||1,anySolo=!!(sL&&LAY()?.hasAnySolo(sL.layers));
    this.layersBtn.setAttribute('aria-pressed',String(!!this.layersOpen));
    this.layersBtn.dataset.solo=String(anySolo);
    this.layersBtn.textContent=anySolo?`Layers (${lCount} · S)`:`Layers (${lCount})`;
   }
   if(this.reopenLayersBtn){
    const arch=this.appliedArchiveForCurrentDoc();
    this.reopenLayersBtn.hidden=!arch||!!this.session;
    if(arch)this.reopenLayersBtn.textContent=`Reopen Layers (${arch.layerCount})`;
   }
   if(this.abBtn){this.abBtn.disabled=!this.dirty;this.abBtn.setAttribute('aria-pressed',String(!!this.bypassPreview));this.abBtn.textContent=this.bypassPreview?'Orig':'A/B'}
   this.undoBtn.disabled=!this.undoStack.length;this.redoBtn.disabled=!this.redoStack.length;this.clearBtn.disabled=!this.session;this.applyBtn.disabled=!this.dirty||!!this.applying;
   this.applyBtn.textContent=activeN?`Apply Spectral (${activeN})`:'Apply Spectral';
   const hidePaintAct=(t==='livegrid'||t==='donorExtract'||t==='structure')&&!this.session;
   if(this.paintActions)this.paintActions.hidden=hidePaintAct;
   if(this.info)this.info.hidden=hidePaintAct;
   const s=this.session,sr=this.ed.doc?.sampleRate||48000,busy=this.needsRender();
   const suggestApply=!!(this.dirty&&(activeN>=SOFT_APPLY_STROKES||this.undoBytes()>=SOFT_APPLY_BYTES));
   const noticing=this.noticeUntil>performance.now();
   if(noticing)this.info.textContent=this.noticeText;
   else if(!s)this.info.textContent='paint anywhere';
   else if(this.bypassPreview)this.info.textContent=`A/B Original (bypassed · \\ to return) · ${activeN} stroke${activeN===1?'':'s'}`;
   else if(busy)this.info.textContent=`Rendering audio… · ${activeN} stroke${activeN===1?'':'s'} · ${(s.a/sr).toFixed(1)}–${(s.b/sr).toFixed(1)} s`;
   else if(suggestApply)this.info.textContent=`${activeN} open strokes · Apply Spectral recommended to bake & free memory`;
   else if(activeN){const al=this.activeLayer(s);this.info.textContent=`Audio synced · ${al?al.name+' · ':''}${activeN} edit${activeN===1?'':'s'} · ${(s.a/sr).toFixed(1)}–${(s.b/sr).toFixed(1)} s`}
   else if(this.undoStack.length)this.info.textContent='Cleared (Ctrl+Z restores)';
   else this.info.textContent=`${(s.a/sr).toFixed(1)}–${(s.b/sr).toFixed(1)} s · ready`;
   bar.dataset.rendering=String(busy);bar.dataset.bypass=String(!!this.bypassPreview);bar.dataset.suggestApply=String(suggestApply);
   if(t==='stamp'||t==='timbre')this.syncStamp();
   if(t!=='stamp'&&this.stampPerspPopover)this.closeStampPerspective();
  }
  this.syncLayersUI?.();
  const canvas=this.targetCanvas(),other=this.isScratch()?this.ed.options.detailCanvas:this.ed.scratchCanvas;
  if(other?.dataset&&other.dataset.xwePaintTool!==undefined)delete other.dataset.xwePaintTool;
  if(canvas?.dataset){
   if(this.painting())canvas.dataset.xwePaintTool=this.tool;
   else delete canvas.dataset.xwePaintTool;
  }
  if(this.painting()){
   for(const c of [this.ed.options?.detailCanvas,this.ed.scratchCanvas]){
    if(!c)continue;
    if(c.dataset?.xweHoverHit!==undefined)delete c.dataset.xweHoverHit;
    if(c===this.ed.scratchCanvas&&c.style&&(c.style.cursor==='grab'||c.style.cursor==='grabbing'))c.style.cursor='';
   }
  }
  this.syncPartialCursor();
  this.syncMorphStarCursor();
  const ub=this.ed.undoApplyButton;if(ub)ub.disabled=!this.ed.canUndoDocument();
  if(this.ed.redoButton)this.ed.redoButton.disabled=!(this.redoStack.length||this.ed.doc?.history?.future?.length);
  this.ed.syncScratchStampUI?.();
  this.savePrefs();
  this.requestDraw();
 }
 savePrefs(){
  try{
   const raw=JSON.stringify({cloneShape:this.cloneShape,cloneAlign:this.cloneAlign,cloneAxis:this.cloneAxis,cloneMix:this.cloneMix,cloneSnap:this.cloneSnap,engine:this.engine,morphMode:this.morphMode,morphAxis:this.morphAxis,morphCrossMode:this.morphCrossMode,starSpaceMode:this.starSpaceMode,morphFormant:this.morphFormant,morphStn:this.morphStn,eraserMode:this.eraserMode,brushMode:this.brushMode,size:this.size,intensity:this.intensity,hardness:this.hardness,tone:this.tone,partials:this.partials,rolloff:this.rolloff,density:this.density,vowel:this.vowel,phaseMode:this.phaseMode,cloneMode:this.cloneMode,penPressure:this.penPressure,gradTool:this.gradTool,profile:this.profile,curve:this.curve,roundness:this.roundness,angle:this.angle,flow:this.flow,stampSoft:this.stampSoft,stampCut:this.stampCut,stampWarp:this.stampWarp,extractShape:this.extractShape,extractSoft:this.extractSoft,extractMono:this.extractMono,loupeMs:this.loupeMs,loupeOct:this.loupeOct,rhythm:this.rhythm,layersOpen:this.layersOpen,layerColorMode:this.layerColorMode});
   if(raw!==this._lastPrefsRaw){this._lastPrefsRaw=raw;root.localStorage?.setItem(SPAINT_PREFS_KEY,raw)}
  }catch{}
 }
 setEngine(id){
  if(!ENGINES.some(e=>e[0]===id)||id===this.engine)return;
  this.engine=id;const s=this.session;
  let cached=false;
  if(s){s.version++;if(this.dirty){cached=this.restoreCachedRender();if(!cached)this.scheduleRender(0)}}
  this.ed.setStatus(ENGINES.find(e=>e[0]===id)[2]+(this.dirty?(cached?' · cached render restored.':' · re-rendering the same strokes…'):''));this.sync();
 }
 blocked(operation){const n=this.activeStrokeCount();this.notice(`${operation} not applied · ${n} open spectral stroke${n===1?'':'s'} waiting. Click Apply Spectral (${n}) or Clear first.`,4800);this.sync()}
 /* ---------- vertical (frequency) zoom of the Loop-Mask spectrum ---------- */
 setFreqView(lo,hi){
  const span=clamp(hi-lo,1/48,1);let a=lo,b=lo+span;if(a<0){b-=a;a=0}if(b>1){a-=b-1;b=1}
  this.ed.freqView={lo:clamp(a,0,1),hi:clamp(b,0,1)};this.ed.options.onViewChange?.();this.sync();this.syncScroll(null);
 }
 zoomFreq(factor,/** @type {number | null} */ atU=null){const f=this.fv(),c=atU??(f.lo+f.hi)/2,lo=c-(c-f.lo)*factor,hi=c+(f.hi-c)*factor;this.setFreqView(lo,hi)}
 /** Alt + wheel: zoom around the pointer's frequency; Alt + Shift + wheel: move the frequency window; Stamp tool: the wheel sizes the stamp */
 wheel(/** @type {Xen.WheelInput} */ e){
  if(!this.spectral()||!this.ed.overlay)return false;
  if(!e.altKey){
   if(this.tool!=='stamp'||!this.stamp||this.stampPhase!=='stamping'||!this.painting())return false;
   e.preventDefault();e.stopPropagation();const k=(e.deltaY||e.deltaX)<0?1.085:1/1.085;this.scaleStamp(k,k);return true;
  }
  e.preventDefault();const g=this.geometry(e.clientX,e.clientY),f=this.fv(),d=Math.sign(e.deltaY||e.deltaX);
  if(e.shiftKey){const step=(f.hi-f.lo)*.12*-d;this.setFreqView(f.lo+step,f.hi+step)}else this.zoomFreq(d>0?1.25:1/1.25,g.u);
  return true;
 }
 /* ---------- keys (only while the Spectrum view is shown) ---------- */
 handleKey(/** @type {Xen.KeyInput} */ e){
  if(!this.spectral()||!this.ed.overlay)return false;
  const altGr=!!(e.getModifierState?.('AltGraph')||(e.ctrlKey&&e.altKey&&!e.metaKey));
  const noMod=!e.ctrlKey&&!e.metaKey&&!e.altKey;
  if(e.key==='\\'&&this.dirty&&(noMod||altGr)){e.preventDefault();this.toggleBypass();return true}
  if((e.key==='['||e.key===']')&&(noMod||altGr)){e.preventDefault();this.size=clamp(Math.round(this.size*(e.key===']'?1.2:1/1.2)),4,160);const inp=/** @type {HTMLInputElement | null | undefined} */ (this.bar?.querySelector('[data-xwe-paint-param="size"]'));if(inp){inp.value=String(this.size);inp.dispatchEvent(new Event('input'))}return true}
  if(!noMod)return false;
  if((e.code==='Space'||e.key===' ')&&this.handleSpaceDown(e))return true;
  const k=String(e.key).toLowerCase();
  if((this.tool==='stamp'||this.tool==='timbre'||this.tool==='donor')&&this.stampKey(e))return true;
  if(e.key==='Escape'&&this.donorPopover){e.preventDefault();this.closeDonorPopover();this.donorPickerBtn?.focus?.();return true}
  if(e.key==='Escape'&&this.stampPerspPopover){e.preventDefault();this.closeStampPerspective();this.stampPerspBtn?.focus?.();return true}
  if(e.key==='Escape'&&this.loupePopover){e.preventDefault();this.closeLoupePopover();return true}
  if(e.key==='Escape'&&this.tool==='donorExtract'&&(this.extractLasso||this.capture||this.lastExtractShape)){e.preventDefault();this.extractLasso=null;this.capture=null;this.lastExtractShape=null;this.requestDraw();return true}
  if(e.key==='Escape'&&this.tool==='partial'&&this.pSel.size){e.preventDefault();this.selectPartials(new Set());this.ed.setStatus('Partial selection released (edits kept).');return true}
  if(e.key==='Escape'&&this.tool!=='select'){e.preventDefault();this.setTool('select');return true}
  if(k==='h'&&!e.shiftKey){e.preventDefault();this.setLoupe(!this.loupeOn);return true}
  if(k==='l'&&e.shiftKey){e.preventDefault();this.toggleLayersDock?.();return true}
  if(k==='u'&&e.shiftKey){e.preventDefault();this.setTool('donorExtract');return true}
  const tool=k?TOOLS.find(t=>t[1]&&t[1]===k):null;
  if(tool&&!e.shiftKey){e.preventDefault();this.setTool(tool[0]);return true}
  if(e.key==='-'||e.key==='+'||e.key==='='){e.preventDefault();this.size=clamp(Math.round(this.size*(e.key==='-'?1/1.2:1.2)),4,160);const inp=/** @type {HTMLInputElement | null | undefined} */ (this.bar?.querySelector('[data-xwe-paint-param="size"]'));if(inp){inp.value=String(this.size);inp.dispatchEvent(new Event('input'))}return true}
  return false;
 }
 /** the stamp's transform keys (as in the Forge; they come first, so E rotates here instead of choosing the eraser) */
 stampKey(/** @type {Xen.KeyInput} */ e){
  if(e.ctrlKey||e.metaKey||e.altKey)return false;
  const k=String(e.key).toLowerCase();
  if(this.tool==='donor'){if(k==='r'){e.preventDefault();this.setTool('donorExtract');return true}return false}
  if(e.key==='Escape'&&this.stampPhase==='selecting'&&this.stamp){e.preventDefault();this.capture=null;this.setStampPhase('stamping');return true}
  if(this.tool==='timbre'){if(k==='r'){e.preventDefault();this.setStampPhase('selecting');return true}if(e.key==='Enter'&&this.stamp&&this.stampPhase==='selecting'){e.preventDefault();this.stampPhase='stamping';this.sync();return true}return false}
  if(k==='q'||k==='e'){e.preventDefault();this.rotateStamp(k==='q'?-1:1);return true}
  if(e.key==='Enter'&&this.stamp&&this.stampPhase==='selecting'){e.preventDefault();this.setStampPhase('stamping');return true}
  const ax={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(ax){e.preventDefault();const d=this.arrowDelta(e),x=this.stampXf;x.sx=clamp(x.sx+ax[0]*d,STAMP_MIN,STAMP_MAX);x.sy=clamp(x.sy+ax[1]*d,STAMP_MIN,STAMP_MAX);this.syncStamp();return true}
  return false;
 }
 /** the stamp keys also work while the focus is still on a button (e.g. the stamp icon just clicked): whenever the pointer is over the
     spectrum — never in text fields, menus or other rooms (elsewhere the letters belong to the instrument) */
 stampKeyScope(/** @type {Xen.KeyInput} */ e){
  if(this.tool!=='stamp'&&this.tool!=='timbre'&&this.tool!=='donor'||!this.painting())return;
  const /** @type {HTMLElement} */ t=e.target;if(/INPUT|SELECT|TEXTAREA/.test(t?.tagName)||t?.isContentEditable||t?.closest?.('[role=menu],[role=listbox],[role=dialog]')&&!this.ed.dialog?.contains(t))return;
  if(!this.hover)return;/* only while the pointer is over the spectrum: elsewhere the letters belong to the instrument */
  if(this.stampKey(e))e.stopImmediatePropagation();
 }
 /* ---------- listening loupe: smooth overlap-add loop & H/V size controls ---------- */
 onLoupeBtnClick(){
  if(!this.loupeOn){
   this.setLoupe(true);
   this.openLoupePopover();
  }else if(this.loupePopover){
   this.setLoupe(false);
   this.closeLoupePopover();
  }else{
   this.openLoupePopover();
  }
 }
 toggleLoupePopover(){
  if(this.loupePopover)this.closeLoupePopover();
  else this.openLoupePopover();
 }
 closeLoupePopover(){
  if(this._loupePopDown){document.removeEventListener('pointerdown',this._loupePopDown,true);this._loupePopDown=null}
  if(this._loupePopKey){document.removeEventListener('keydown',this._loupePopKey,true);this._loupePopKey=null}
  this.loupePopover?.remove();this.loupePopover=null;this._loupePopCtrls=null;
 }
 syncLoupePopover(){
  const c=this._loupePopCtrls;if(!c)return;
  const full=this.loupeOct>=LOUPE_OCT_MAX-.05;
  c.toggleBtn.setAttribute('aria-pressed',String(!!this.loupeOn));
  c.toggleBtn.textContent=this.loupeOn?'On':'Off';
  const msNorm=Math.log(this.loupeMs/LOUPE_MS_MIN)/Math.log(LOUPE_MS_MAX/LOUPE_MS_MIN)*100;
  const octNorm=Math.log(this.loupeOct/LOUPE_OCT_MIN)/Math.log(LOUPE_OCT_MAX/LOUPE_OCT_MIN)*100;
  c.msSlider.value=String(Math.round(clamp(msNorm,0,100)));
  c.msVal.textContent=this.loupeMs>=1000?(this.loupeMs/1000).toFixed(2)+' s':this.loupeMs+' ms';
  c.octSlider.value=String(Math.round(clamp(octNorm,0,100)));
  c.octVal.textContent=full?'Full':this.loupeOct.toFixed(2)+' oct';
 }
 setLoupeSize(/** @type {{ ms?: number; oct?: number }} */ {ms,oct}={}){
  let changedMs=false,changedOct=false;
  if(Number.isFinite(ms)){const next=clamp(Math.round(/** @type {number} */ (ms)),LOUPE_MS_MIN,LOUPE_MS_MAX);if(next!==this.loupeMs){this.loupeMs=next;changedMs=true}}
  if(Number.isFinite(oct)){const next=clamp(oct,LOUPE_OCT_MIN,LOUPE_OCT_MAX);if(Math.abs(next-this.loupeOct)>1e-4){this.loupeOct=next;changedOct=true}}
  if(!changedMs&&!changedOct)return;
  this.syncLoupePopover();
  this.savePrefs();
  if(this.loupeOn&&this.hover){
   this.loupeMove(this.hover.x,this.hover.y,{forceSwap:changedMs});
  }else if(this.loupe&&changedOct){
   this.applyLoupeFilter(this.loupe.hz,this.loupeOct,this.ed.doc?.sampleRate||48000);
  }
  this.requestDraw();
 }
 openLoupePopover(){
  if(this.loupePopover){this.syncLoupePopover();return}
  const pop=$('div',{class:'xwe-loupe-pop',role:'dialog','aria-label':'Listening loupe size','data-xwe-loupe-popover':'true'});
  const head=$('div',{class:'xwe-loupe-head'});
  const title=$('span',{class:'xwe-loupe-title'},'Listening Loupe');
  const acts=$('div',{class:'xwe-loupe-acts'});
  const toggleBtn=$('button',{type:'button',class:'xwe-loupe-toggle','data-xwe-loupe-toggle':'true','aria-pressed':String(!!this.loupeOn),title:'Turn listening loupe on or off (H)',onclick:()=>{this.setLoupe(!this.loupeOn);this.syncLoupePopover()}},this.loupeOn?'On':'Off');
  const resetBtn=$('button',{type:'button',class:'xwe-loupe-reset','data-xwe-loupe-reset':'true',title:'Reset horizontal & vertical loupe size',onclick:()=>this.setLoupeSize({ms:LOUPE_MS_DEF,oct:LOUPE_OCT_DEF})},'Reset');
  const closeBtn=$('button',{type:'button',class:'xwe-loupe-close','aria-label':'Close loupe settings',onclick:()=>this.closeLoupePopover()},'×');
  acts.append(toggleBtn,resetBtn,closeBtn);
  head.append(title,acts);
  const body=$('div',{class:'xwe-loupe-sliders'});
  const makeRow=(key,labelText,hint,onInput)=>{
   const row=$('div',{class:'xwe-loupe-row'});
   const top=$('div',{class:'xwe-loupe-row-top'});
   const lbl=$('span',{class:'xwe-loupe-lbl'},labelText);
   const val=$('span',{class:'xwe-loupe-val'});
   top.append(lbl,val);
   const inp=$('input',{type:'range',min:'0',max:'100',step:'1','data-xwe-loupe-slider':key,'aria-label':labelText,title:hint});
   inp.addEventListener('input',()=>onInput(Number(inp.value)));
   row.append(top,inp);
   return {row,inp,val};
  };
  const rMs=makeRow('ms','↔ Horizontal (Time)','Time window length around the pointer (80 ms – 2.4 s)',v=>{
   const ms=LOUPE_MS_MIN*Math.pow(LOUPE_MS_MAX/LOUPE_MS_MIN,clamp(v,0,100)/100);
   this.setLoupeSize({ms});
  });
  const rOct=makeRow('oct','↕ Vertical (Freq)','Frequency bandwidth around the pointer (0.15 oct – Full spectrum)',v=>{
   const oct=LOUPE_OCT_MIN*Math.pow(LOUPE_OCT_MAX/LOUPE_OCT_MIN,clamp(v,0,100)/100);
   this.setLoupeSize({oct});
  });
  body.append(rMs.row,rOct.row);
  const foot=$('div',{class:'xwe-loupe-foot'},'H toggles listening · hover spectrum to audition');
  pop.append(head,body,foot);
  document.body.append(pop);
  this.loupePopover=pop;
  this._loupePopCtrls={toggleBtn,msSlider:rMs.inp,msVal:rMs.val,octSlider:rOct.inp,octVal:rOct.val};
  this.syncLoupePopover();
  const rect=this.loupeBtn?.getBoundingClientRect?.();
  if(rect){
   const pw=232,ph=158;
   const left=clamp(Math.round(rect.right-pw),8,Math.max(8,(root.innerWidth||1200)-pw-8));
   const top=rect.bottom+6+ph>(root.innerHeight||800)?Math.max(8,Math.round(rect.top-ph-6)):Math.round(rect.bottom+6);
   pop.style.left=left+'px';pop.style.top=top+'px';
  }
  this._loupePopDown=e=>{
   if(pop.contains(e.target)||this.loupeBtn?.contains(e.target))return;
   this.closeLoupePopover();
  };
  this._loupePopKey=(/** @type {Xen.KeyInput} */ e)=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.closeLoupePopover()}
  };
  document.addEventListener('pointerdown',this._loupePopDown,true);
  document.addEventListener('keydown',this._loupePopKey,true);
 }
 setLoupe(on){
  this.loupeOn=!!on;if(!on)this.loupeStop();
  this.ed.setStatus(on?'Listening loupe on: hover over the spectrum to hear a smooth loop under the pointer (H turns it off).':'Listening loupe off.');
  if(on&&this.hover)this.loupeMove(this.hover.x,this.hover.y,{forceSwap:true});
  this.syncLoupePopover();
  this.sync();
 }
 /** Persistent critically-damped 4th-order Butterworth HPF+LPF flat-top band window (zero high-Q resonance or startup pops). */
 ensureLoupeBus(/** @type {BaseAudioContext} */ ctx,hz,oct,sr){
  if(this._loupeBus&&this._loupeBus.ctx===ctx)return this._loupeBus;
  if(this._loupeBus){
   const old=this._loupeBus;this._loupeBus=null;
   try{old.input.disconnect();old.center.disconnect();old.hp1.disconnect();old.hp2.disconnect();old.lp1.disconnect();old.lp2.disconnect();old.makeup.disconnect()}catch{}
  }
  const input=ctx.createGain();input.gain.value=1;
  const center=ctx.createBiquadFilter();center.type='peaking';center.frequency.value=hz;center.Q.value=.7071;if(center.gain)center.gain.value=0;
  const hp1=ctx.createBiquadFilter();hp1.type='highpass';hp1.Q.value=.7071;
  const hp2=ctx.createBiquadFilter();hp2.type='highpass';hp2.Q.value=.7071;
  const lp1=ctx.createBiquadFilter();lp1.type='lowpass';lp1.Q.value=.7071;
  const lp2=ctx.createBiquadFilter();lp2.type='lowpass';lp2.Q.value=.7071;
  const makeup=ctx.createGain();makeup.gain.value=.78;
  input.connect(center);center.connect(hp1);hp1.connect(hp2);hp2.connect(lp1);lp1.connect(lp2);lp2.connect(makeup);makeup.connect(ctx.destination);
  this._loupeBus={ctx,input,center,hp1,hp2,lp1,lp2,makeup,filters:[center,hp1,hp2,lp1,lp2]};
  this.applyLoupeFilter(hz,oct,sr,true);
  return this._loupeBus;
 }
 applyLoupeFilter(hz,oct,sr,immediate=false){
  const bus=this._loupeBus;if(!bus)return {fLo:20,fHi:sr*.47,Q:1};
  const nyq=sr*.47,full=oct>=LOUPE_OCT_MAX-.05;
  const halfRatio=Math.pow(2,oct*.5);
  const fLo=full?20:clamp(hz/halfRatio,20,nyq*.92);
  const fHi=full?nyq:clamp(hz*halfRatio,Math.min(nyq,fLo*1.05),nyq);
  const r=Math.max(1.025,Math.sqrt(fHi/Math.max(20,fLo)));
  const r4=Math.pow(r,-4),passMag=full?1:1/((1+r4)*(1+r4));
  const targetGain=clamp(.76/Math.max(.34,passMag),.68,1.55);
  const now=bus.ctx.currentTime||0,tau=.028;
  const setParam=(/** @type {AudioParam} */ param,val)=>{if(!param)return;if(immediate||typeof param.setTargetAtTime!=='function')param.value=val;else param.setTargetAtTime(val,now,tau)};
  setParam(bus.center.frequency,hz);
  setParam(bus.hp1.frequency,fLo);setParam(bus.hp2.frequency,fLo);
  setParam(bus.lp1.frequency,fHi);setParam(bus.lp2.frequency,fHi);
  setParam(bus.makeup.gain,targetGain);
  const bw=Math.max(1,fHi-fLo),Q=clamp(hz/bw,.25,30);
  if(this.loupe){this.loupe.hz=hz;this.loupe.fLo=fLo;this.loupe.fHi=fHi;this.loupe.oct=oct;this.loupe.Q=Q}
  return {fLo,fHi,Q};
 }
 /** Smooth overlap-add loop of loupeMs around the pointer through a critically-damped Butterworth band window of loupeOct octaves. */
 loupeMove(x,y,opts={}){
  const ed=this.ed,doc=ed.doc;if(!doc||!this.spectral()||!ed.overlay)return;
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;
  const g=this.geometry(x,y),core=P(),sr=doc.sampleRate,hz=clamp(core.uToHz(g.u,sr),30,sr*.45);
  const oct=clamp(this.loupeOct||LOUPE_OCT_DEF,LOUPE_OCT_MIN,LOUPE_OCT_MAX);
  const half=Math.max(Math.round(sr*(LOUPE_MS_MIN/2000)),Math.round(sr*(this.loupeMs/2000))),t=Math.round(g.frame);
  const /** @type {AudioContext} */ ctx=ed.ensureAudioContext?.()||(ed.audioContext||=(()=>{try{return new AC({latencyHint:'playback'})}catch{return new AC()}})());
  if(!ctx)return;
  const lp=this.loupe,key=doc.id+'|'+doc.revision+'|'+(this.dirty&&!this.bypassPreview?/** @type {PaintSession} */ (this.session).renderedVersion:-1);
  if(lp&&!opts.forceSwap&&Math.abs(t-lp.t)<half*.5&&lp.half===half&&lp.key===key){
   ctx.resume?.();
   this.applyLoupeFilter(hz,oct,sr,false);
   this.requestDraw();
   return;
  }
  const nowPerf=performance.now();
  if(lp&&!opts.forceSwap&&nowPerf-(this._loupeLastSwapMs||0)<26){
   this.applyLoupeFilter(hz,oct,sr,false);
   if(!this._loupeSwapTimer){
    this._loupeSwapTimer=root.setTimeout(()=>{this._loupeSwapTimer=0;if(this.loupeOn&&this.hover)this.loupeMove(this.hover.x,this.hover.y,{forceSwap:true})},28);
   }
   this.requestDraw();
   return;
  }
  if(this._loupeSwapTimer){root.clearTimeout(this._loupeSwapTimer);this._loupeSwapTimer=0}
  this._loupeLastSwapMs=nowPerf;
  ed.options.stopSourcePreview?.();
  ed.stopAudio?.({keepContext:true,keepLoupe:true});
  ctx.resume?.();
  const bus=this.ensureLoupeBus(ctx,hz,oct,sr);
  const {fLo,fHi,Q}=this.applyLoupeFilter(hz,oct,sr,!lp);
  const src=this.previewChannels()||doc.channels,a=clamp(t-half,0,Math.max(0,doc.frames-2)),b=clamp(t+half,a+2,doc.frames),n=b-a;
  const buf=ctx.createBuffer(Math.min(2,src.length),n,sr);
  for(let c=0;c<buf.numberOfChannels;c++)buf.copyToChannel(buildLoupeLoopSamples(src[c],a,b,sr),c);
  const node=ctx.createBufferSource();node.buffer=buf;node.loop=true;
  const voiceGain=ctx.createGain(),now=ctx.currentTime||0,xfade=.042;
  voiceGain.gain.setValueAtTime(0,now);voiceGain.gain.linearRampToValueAtTime(1,now+xfade);
  node.connect(voiceGain);voiceGain.connect(bus.input);node.start(now);
  this.loupeStop(xfade);
  this.loupe={node,filters:bus.filters,gain:voiceGain,t,half,hz,fLo,fHi,oct,Q,key,a,b};this.requestDraw();
 }
 loupeStop(fade=.042){
  if(this._loupeSwapTimer){root.clearTimeout(this._loupeSwapTimer);this._loupeSwapTimer=0}
  const lp=this.loupe;if(!lp)return;this.loupe=null;
  try{
   const ctx=lp.gain.context,now=ctx.currentTime||0,/** @type {AudioParam} */ gp=lp.gain.gain;
   if(typeof gp.cancelAndHoldAtTime==='function')gp.cancelAndHoldAtTime(now);
   else{gp.cancelScheduledValues(now);gp.setValueAtTime(gp.value,now)}
   gp.linearRampToValueAtTime(0,now+fade);
   lp.node.stop(now+fade+.015);
   root.setTimeout(()=>{try{lp.node.disconnect()}catch{}try{lp.gain.disconnect()}catch{}},Math.round((fade+.06)*1000));
  }catch{}
  this.requestDraw();
 }
 /* ---------- session ---------- */
 /** a short visible message on the spectrum and in the parameter row (the editor status line is for screen readers) */
 syncMorphStarCursor(){
  const canvas=this.targetCanvas(),other=this.isScratch()?this.ed.options.detailCanvas:this.ed.scratchCanvas;
  if(other?.dataset&&other.dataset.xweMorphStarCursor!==undefined)delete other.dataset.xweMorphStarCursor;
  if(!canvas?.dataset)return;
  const ax=this.hover?.shift?'vert':(this.morphAxis||'free');
  const onResizeEdge=canvas.dataset.xweWorkspaceEdge==='true'&&!this.stroke;
  const starActive=!onResizeEdge&&this.painting()&&this.tool==='morph'&&this.morphMode==='push'&&ax==='free'&&(this.morphCursor||'complement')!=='off';
  if(starActive){if(canvas.dataset.xweMorphStarCursor!=='true')canvas.dataset.xweMorphStarCursor='true'}
  else if(canvas.dataset.xweMorphStarCursor!==undefined)delete canvas.dataset.xweMorphStarCursor;
 }
 setMorphCursor(mode,announce=false){
  const entry=MORPH_CURSOR_MODES.find(m=>m[0]===mode)||MORPH_CURSOR_MODES[0];
  this.morphCursor=entry[0];
  try{root.localStorage?.setItem(MORPH_CURSOR_KEY,entry[0])}catch{}
  for(const inst of live){if(inst!==this){inst.morphCursor=entry[0];inst.sync();if(inst.hover)inst.updateCursorImmediate(null,true)}}
  this.sync();
  if(this.hover)this.updateCursorImmediate(null,true);
  if(announce)this.notice(`Star cursor: ${entry[1]} — ${entry[2]}`,2600);
 }
 cycleMorphCursor(){
  const idx=MORPH_CURSOR_MODES.findIndex(m=>m[0]===this.morphCursor);
  const next=MORPH_CURSOR_MODES[(idx+1)%MORPH_CURSOR_MODES.length][0];
  this.setMorphCursor(next,true);
 }
 notice(text,ms=4200){this._ovGeo=null;this.noticeText=text;this.noticeUntil=performance.now()+ms;this.ed.setStatus(text);if(this.info)this.info.textContent=text;this.requestDraw();if(this._noticeTimer)root.clearTimeout(this._noticeTimer);this._noticeTimer=root.setTimeout(()=>{this._noticeTimer=0;this.sync();this.requestDraw()},ms+30)}
 /** Painting works anywhere in the file (the purple mask only decides what is heard and sent on). The session is a window of at most
     20 s around where the stroke starts; a stroke outside an open session GROWS it (whole hops, the strokes keep their place); beyond
     20 s the open window is applied (one undo step) and a new one opens there. */
 ensureSession(/** @type {number | null} */ atFrame=null,margin=0,brushSpan=0){
  const doc=this.ed.doc,core=P();if(!doc||!core)return null;
  if(this.session){
   if(sameAudioDoc(this.session.doc,doc))this.session.doc=doc;
   else this.discard('The audio changed: the open spectral edits were discarded.');
  }
  const sr=doc.sampleRate,view=this.activeViewport(),A=0,B=doc.frames,max=Math.round(MAX_SEC*sr);
  if(atFrame==null)atFrame=Math.round((view.start+view.end)/2);
  const w0=Math.max(A,atFrame-margin),w1=Math.min(B,atFrame+margin);
  if(this.session){
   const s=this.session;
   if(w0>=s.a&&w1<=s.b)return s;
   if(!this.dirty)this.discard(null);/* nothing painted yet: the window follows the brush */
   else{
    const H=core.HOP;let a2=s.a,b2=s.b;
    if(w0<s.a)a2=s.a-Math.min(Math.ceil((s.a-w0)/H),Math.floor((s.a-A)/H))*H;
    if(w1>s.b)b2=Math.min(B,w1);
    if(b2-a2<=max&&(a2<s.a||b2>s.b)){this.growSession(a2,b2);return this.session}
    /* Avoid slicing a circular brush dab into a semicircle against an invisible internal 20 s window edge:
       if the brush footprint (plus the STFT taper margin) overhangs s.a > A or s.b < B, auto-apply and re-center. */
    const edgePad=Math.ceil(core.N/2+2*H);
    const need=Math.min(Math.floor(max*.4),Math.max(0,brushSpan)+edgePad);
    const hitsInternalEdge=(s.a>A&&atFrame-need<s.a)||(s.b<B&&atFrame+need>s.b);
    if(atFrame>=s.a&&atFrame<=s.b&&!hitsInternalEdge)return s;
    if(!this.autoApply){
     this.notice(`Applying the open ${MAX_SEC} s spectral window (one undo step) — then paint on here.`);
     this.autoApply=this.apply().then(ok=>{
      this.autoApply=null;
      if(ok)this.notice('Applied. The stroke continues in a new window.',2500);
      return !!ok;
     });
    }
    return null;
   }
  }
  let a=A,b=B;
  if(b-a>max){
   /* WINDOW-VIEW-01: the window covers the whole visible part whenever that fits, so its edges lie off screen instead of cutting a
      hard seam through the spectrum you are working on; only a view wider than the window falls back to centring on the brush */
   let c=Math.round(atFrame??(A+B)/2);
   const vs=Math.max(A,Math.round(view.start)),ve=Math.min(B,Math.round(view.end)),pad=Math.round(2*core.N+core.HOP*4);
   if(ve-vs+2*pad<=max)c=clamp(c,ve+pad-max/2,vs-pad+max/2);else if(ve-vs<=max)c=Math.round((vs+ve)/2);
   c=clamp(c,A+max/2,B-max/2);
   a=Math.max(A,Math.floor((c-max/2)/core.HOP)*core.HOP);
   b=Math.min(B,a+max);
  }
  if((b-a)/sr<MIN_SEC){this.notice('The audio is shorter than '+MIN_SEC*1000+' ms: nothing to paint.');return null}
  const lay=core.layout(a,b),C=Math.min(2,doc.channels.length);
  const layApi=LAY();
  const firstLayer=layApi?layApi.createLayer({id:'ly_'+(++this._layerSeq),name:'Layer 1',colorIndex:0,frames:lay.frames,C}):null;
  const fields=firstLayer?firstLayer.fields:(()=>{const n=lay.frames*core.ROWS,f={gain:/** @type {Float32Array[]} */ ([]),dy:/** @type {Float32Array[]} */ ([]),dx:/** @type {Float32Array[]} */ ([])};for(let c=0;c<C;c++){const g=new Float32Array(n);g.fill(1);f.gain.push(g);f.dy.push(new Float32Array(n));f.dx.push(new Float32Array(n))}return f})();
  const e0=Math.max(0,a-core.N),e1=Math.min(doc.frames,b+core.N);
  const baseAsset=this.isScratch()?(this.ed.scratchPeakAsset?.asset||{channelCount:C,leftSamples:doc.channels[0],rightSamples:doc.channels[1],monoSamples:doc.channels[0],sampleRate:sr}):(this.ed.source?.sourceAsset||this.ed.committedAsset||null);

  this.session=/** @type {PaintSession} */ ({id:++this.job,doc,sr,a,b,lay,C,fields,layers:firstLayer?[firstLayer]:[],activeLayerId:firstLayer?firstLayer.id:null,compKey:'',compStructKey:'',compFields:null,compDirty:null,baseAsset,excerpt:{start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))},
   preview:null,work:null,asset:null,vis:[],visDirty:null,version:0,renderedVersion:-1,renderCache:new Map()});
  this.undoStack=[];this.redoStack=[];this._layersHaveContent=false;
  this.initRunner(this.session);
  if(B-A>max)this.notice(`Painting in a ${MAX_SEC} s compute window (${(a/sr).toFixed(1)}–${(b/sr).toFixed(1)} s); it widens or commits automatically as you paint.`);
  return this.session;
 }
 /** the optional fields a tool writes are created the first time it is used in a session (defaults = no change) */
 ensureFields(names){
  const s=/** @type {PaintSession} */ (this.session),core=P(),n=s.lay.frames*core.ROWS;
  const al=this.activeLayer(s);
  if(al&&s.fields!==al.fields)s.fields=al.fields;
  for(const name of names)if(!s.fields[name]){const d=core.FIELD_DEFAULTS[name]||0;s.fields[name]=Array.from({length:s.C},()=>{const f=new Float32Array(n);if(d)f.fill(d);return f})}
 }
 fieldsFor(tool){
  if(tool==='morph'){
   if(!this._spaceHeld)return [];
   if(this.morphCrossMode==='pin')return ['pin'];
   if(this.morphMode==='relax')return [];
   return ['lx','ly','lg','lv'];
  }
  if(tool==='clone')return this.cloneMix==='warp'?[]:['lx','ly','lg','lv'];/* Warp writes dx / dy (always there); Replace / Layer: the copy is a layer */
  if(tool==='brush')return this.brushMode==='paint'?['add','grain']:[];
  if(ADD_TOOLS.has(tool))return ['add','grain'];
  if(tool==='gradient')return this.fieldsFor(this.gradTool);
  if(tool==='fx')return ['fx:'+this.fxType];
  if(tool==='donor'){if(!this.donorSlot)return [];const f=['dn:'+this.donorSlot+':'+this.donorMode];if(this.donorBlendSlot&&this.donorBlendSlot!==this.donorSlot)f.push('dn:'+this.donorBlendSlot+':'+this.donorMode);return f}/* blend: B's field exists BEFORE the stroke, so its undo snapshot holds it */
  return FIELD_OF[tool]?[FIELD_OF[tool]]:[];
 }
 /** widen the open session to [a2, b2) (a2 lies whole hops before a): fields, undo steps and tint move by whole columns */
 growSession(a2,b2){
  const s=/** @type {PaintSession} */ (this.session),core=P(),R=core.ROWS,off=Math.round((s.a-a2)/core.HOP),lay=core.layout(a2,b2),n=lay.frames*R,doc=s.doc;
  const move=(/** @type {Float32Array[]} */ arr,def)=>arr.map(old=>{const f=new Float32Array(n);if(def)f.fill(def);f.set(old.subarray(0,Math.min(old.length,n-off*R)),off*R);return f});
  if(s.layers?.length&&LAY()){
   LAY().growLayers(s.layers,lay.frames,off,s.C,core.FIELD_DEFAULTS,R);
   for(const l of s.layers)this.nextLayerRev?.(l);
   const al=this.activeLayer(s);if(al)s.fields=al.fields;
   s.compKey='';s.compStructKey='';s.compFields=null;s.compDirty=null;
  }else{
   for(const name of Object.keys(s.fields))s.fields[name]=move(s.fields[name],core.FIELD_DEFAULTS[name]||0);
  }
  const shift=e=>{
   if(e.kind==='layerOp'){
    if(LAY()){
     if(e.before?.layers)LAY().growLayers(e.before.layers,lay.frames,off,s.C,core.FIELD_DEFAULTS,R);
     if(e.after?.layers)LAY().growLayers(e.after.layers,lay.frames,off,s.C,core.FIELD_DEFAULTS,R);
    }
    return;
   }
   e.cols=e.cols.map(c=>c+off);e.c0+=off;e.c1+=off;for(const k of ['before','after'])e[k]=new Map([...e[k]].map(([c,v])=>[c+off,v]));
  };
  this.undoStack.forEach(shift);this.redoStack.forEach(shift);
  if(this.pending){this.pending.resolve(false);this.pending=null}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  this.cancelQueuedRenders();
  const e0=Math.max(0,a2-core.N),e1=Math.min(doc.frames,b2+core.N);
  Object.assign(s,{a:a2,b:b2,lay,id:++this.job,excerpt:{start:e0,channels:doc.channels.slice(0,s.C).map(ch=>ch.slice(e0,e1))},analysis:null,preview:null,work:null,workPool:null,asset:null,vis:[],visDirty:null,rendered:false,renderedVersion:-1,renderCache:new Map(),skel:null,skelId:0,skelPending:false,tracks:null,tracksId:0,voices:null,liveDirty:null});s.version++;
  if(s.matGraph&&MG())MG().updateSource(s.matGraph,{docId:doc.id,docRevision:doc.revision,sampleRate:s.sr,a:a2,b:b2,frames:lay.frames,C:s.C,N:core.N,hop:core.HOP,layFirst:lay.first});
  this.warp=null;this.warpImg=null;this.warpPx=null;s.wetKey={};s.wetJobs={};s.wetAssets={};s.donorSent={};if(s.donorAnchor)for(const k in s.donorAnchor)s.donorAnchor[k]+=off;this.pSel=new Set();this.pEdit=null;this.updateVis(0,lay.frames-1,0,R-1);this.initRunner(s);this.scheduleRender(0);
  this.notice(`Spectral window widened to ${(a2/s.sr).toFixed(1)}–${(b2/s.sr).toFixed(1)} s.`,2500);
 }
 cancelQueuedRenders(){
  this.renderQueued=false;
  this.abortNativeMorph?.();
  if(this._queuedResolvers.length){const rs=this._queuedResolvers;this._queuedResolvers=[];for(const r of rs)try{r(false)}catch{}}
 }
 clearOverlay(){
  if(this.overlay){try{const ctx=this.overlay.getContext('2d');if(ctx)ctx.clearRect(0,0,this.overlay.width,this.overlay.height)}catch{}}
  this.hideCursorLayer();
  this.requestDraw();
 }
 discard(message){
  if(this.tick){root.clearInterval(this.tick);this.tick=0}
  if(this.stroke){this.stroke=null;this.finishStroke=null}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.abortNativeMorph?.();
  this.cancelQueuedRenders();
  SPEC()?.setInteractivePriority?.('normal');
  this._lastRenderMs=0;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  if(this._layerOpacityTimer){root.clearTimeout(this._layerOpacityTimer);this._layerOpacityTimer=0}
  if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}
  if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
  if(this._progDrawTimer){root.clearTimeout(this._progDrawTimer);this._progDrawTimer=0}
  this.loupeStop(.01);
  this.bypassPreview=false;this._tracksCache=null;this._layersHaveContent=false;this._renamingLayerId=null;
  this.session=null;this.undoStack=[];this.redoStack=[];this.warp=null;this.warpImg=null;this.warpPx=null;this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;
  this.resetInteractionState?.({finishStroke:false,clearHover:false});
  this.clearOverlay();
  if(message)this.ed.setStatus(message);
  this.notifySurfaceRedraw();this.sync();
 }
 /** the edit layer is dropped ONLY when the underlying PCM audio changes (never on purple mask or viewport changes) */
 docChanged(){
  if(this.gridCache&&!sameAudioDoc(this.gridCache.doc,this.ed.doc)){this.stopGridPreview();this.gridCache=null;this.gridMapView?.update(null)}
  if(this.gridJob&&!sameAudioDoc(this.gridDoc,this.ed.doc)){try{this.gridJob.abort()}catch{}}
  this.ed.refreshGridStatus?.();
  if(!this.session||this.applying){this.warp=null;this.warpImg=null;this.warpPx=null;this._tracksCache=null;this.clearOverlay();if(this.tool==='partial'&&!this.applying)this.ensurePartialsReady();if(!this.session&&!this.applying&&!this._restoringDraft)void this.tryAutoRestoreClipDraft?.();return}
  if(sameAudioDoc(this.session.doc,this.ed.doc)){this.session.doc=this.ed.doc;this.requestDraw();return}
  this.discard(this.dirty?'The audio changed: the open spectral edits were discarded.':null);
  if(this.tool==='partial')this.ensurePartialsReady();
  if(!this.applying&&!this._restoringDraft)void this.tryAutoRestoreClipDraft?.();
 }
 /* ---------- worker ---------- */
 abortNativeMorph(){
  const ctrl=this._nativeMorphAbort;
  if(!ctrl)return;
  this._nativeMorphAbort=null;
  try{ctrl.abort()}catch{}
 }
 workerOK(){
  if(this.worker||this.workerFailed)return !!this.worker;
  try{
   const body="const sessions=new Map();"+
    "self.onmessage=function(e){const d=e.data;try{if(d.kind==='init'){sessions.clear();sessions.set(d.id,P.analyze(d.excerpt,d.sampleRate,d.a,d.b));}"+
    "else if(d.kind==='skel'){const an=sessions.get(d.id);if(an){if(!an._tracks)an._tracks=P.partials(an);if(!an._skel)an._skel=P.skeleton(an._tracks,an.lay.frames);self.postMessage({kind:'skel',id:d.id,tracks:an._tracks,skel:an._skel});}}"+
    "else if(d.kind==='donor'){const an=sessions.get(d.id);if(an){an.donors=an.donors||{};an.donors[d.slot]=P.prepDonor(d.excerpt,d.sampleRate,d.band,d.highRes?{highRes:true}:null);}}"+
    "else if(d.kind==='wet'){const an=sessions.get(d.id);if(an){an.wets=an.wets||{};an.wets[d.slot]=P.analyze(d.excerpt,d.sampleRate,d.a,d.b);}}"+
    "else if(d.kind==='renderSub'){const subAn=P.analyze(d.excerpt,d.sampleRate,d.subA,d.subB);"+
    "const out=P.render(subAn,d.fields,{ipdLock:d.ipdLock,engine:d.engine,stn:d.stn,formantLock:d.formantLock,crossMode:d.crossMode,highBand:d.highBand!==false,wets:{},donors:{}});"+
    "self.postMessage({kind:'result',id:d.id,job:d.job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite,isSub:true},out.channels.map(c=>c.buffer));}"+
    "else if(d.kind==='render'){const an=sessions.get(d.id);if(!an)throw new Error('spectral session not analysed');const dn={};let wantSkel=false;for(const k in (d.donorCfg||{}))if(d.donorCfg[k]&&d.donorCfg[k].needSkel){wantSkel=true;break;}"+
    "if(wantSkel&&!an._skel){if(!an._tracks)an._tracks=P.partials(an);an._skel=P.skeleton(an._tracks,an.lay.frames);self.postMessage({kind:'skel',id:d.id,tracks:an._tracks,skel:an._skel});}"+
    "for(const k in (d.donorCfg||{}))if(an.donors&&an.donors[k]){const c=Object.assign({},d.donorCfg[k],{data:an.donors[k]});if(c.needSkel&&an._skel){const sk=an._skel;if(c.follow!==false)c.skel={f0:sk.f0,w:sk.w,vAmp:sk.vAmp,vid:sk.vid,age:sk.age,noteLen:sk.noteLen,maxNotes:sk.maxNotes};c.flux=sk.flux||null;if((c.timing==='elastic'||c.timing==='notes')&&sk.notes)c.onsets=sk.onsets;}dn[k]=c;}"+
    "const out=P.render(an,d.fields,{ipdLock:d.ipdLock,engine:d.engine,stn:d.stn,formantLock:d.formantLock,crossMode:d.crossMode,highBand:d.highBand!==false,wets:an.wets||{},donors:dn});"+
    "self.postMessage({kind:'result',id:d.id,job:d.job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite},out.channels.map(c=>c.buffer));}}"+
    "catch(err){self.postMessage({kind:'error',id:d.id,job:d.job,message:String(err&&err.message||err)});}};";
   this._workerHandle=this.spawnCoreWorker(body);
   this.worker=this._workerHandle.worker;
   this.worker.onmessage=e=>this.onWorker(e.data);
   this.worker.onerror=e=>{const nowMs=Date.now();this._workerCrashTimes=(this._workerCrashTimes||[]).filter(t=>nowMs-t<30000);this._workerCrashTimes.push(nowMs);const permanent=this._workerCrashTimes.length>=3;console.warn(permanent?'[Spectral Paint] worker crashed repeatedly, computing on the main thread:':'[Spectral Paint] worker crashed, restarting worker:',e.message);this.dropWorker();if(permanent)this.workerFailed=true;if(this.session)this.initRunner(this.session);this.scheduleRender(0)};
   return true;
  }catch(error){console.warn('[Spectral Paint] no worker, computing on the main thread:',error);this.workerFailed=true;return false}
 }
 dropWorker(){this.abortNativeMorph?.();try{this._workerHandle?.dispose?.()}catch{}this._workerHandle=null;this.worker=null;this.workerBusy=false;if(this.pending){this.pending.resolve(false);this.pending=null}this.cancelQueuedRenders()}
 initRunner(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s){
  /* STAMP-PAD-01: an 'init' clears EVERYTHING the worker held (the worker keeps one session). A session re-initialised after a workspace
     switch Project ⇄ Scratchpad (or after the worker fell back to the main thread) still believed its FX wets and donors were there:
     the next render silently left those strokes out, so painted FX / donor areas jumped back to the unedited sound. Send them again. */
  s.donorSent={};s.skelPending=false;
  const wets=Object.entries(s.wetAssets||{}).filter(([t,wa])=>wa&&s.wetKey?.[t]!=null);
  if(this.workerOK()){
   this.worker.postMessage({kind:'init',id:s.id,excerpt:s.excerpt,sampleRate:s.sr,a:s.a,b:s.b});
   for(const [t,wa] of wets)this.worker.postMessage({kind:'wet',id:s.id,slot:t,excerpt:{start:Math.round(wa.__specOffset||0),channels:chansOf(wa).slice(0,s.C)},sampleRate:s.sr,a:s.a,b:s.b});
  }else{
   s.analysis=P().analyze(s.excerpt,s.sr,s.a,s.b);
   for(const [t,wa] of wets){/** @type {any} */ (s.analysis).wets=/** @type {any} */ (s.analysis).wets||{};/** @type {any} */ (s.analysis).wets[t]=P().analyze({start:Math.round(wa.__specOffset||0),channels:chansOf(wa).slice(0,s.C)},s.sr,s.a,s.b)}
  }
 }
 /** SPAINT-MEM-01: the full-length preview PCM (the song with the session window replaced by the rendered preview) lives in TWO pooled
     buffer sets per session (double buffering): the shown state keeps its set, the next result is written into the other one. Only the
     window is rewritten. Before, every render and every cached Undo/Redo allocated a fresh full-song copy (≈ 80 MB per stroke on a 4-minute
     stereo song), and the spectrogram cache kept them alive: GBs within minutes of painting. A recycled set is first retired from the
     spectrogram cache, so no unfinished picture ever reads overwritten PCM.
  * @param {import('../ts/wave/spectralPaint').PaintSession} s */
 previewWork(s,preview){
  const src=s.doc.channels,len=preview?.[0]?.length||0;
  const srcBytes=src.reduce((sum,ch)=>sum+(ch?.byteLength||0),0);
  const LONG_DOC_SINGLE_POOL_BYTES=128*1024*1024;
  let pool=s.workPool;
  if(!pool||pool.src.length!==src.length||pool.src.some((ch,i)=>ch!==src[i])){pool=s.workPool={src:src.slice(),sets:[]}}
  let set=srcBytes>LONG_DOC_SINGLE_POOL_BYTES&&pool.sets.length>=1?pool.sets[0]:pool.sets.find(x=>x.ch!==s.work);/* single pool on >128 MB files to prevent OOM */
  if(!set){set={ch:src.map(ch=>ch.slice()),a:s.a,len:0};pool.sets.push(set)}
  else SPEC()?.retire?.(set.ch);
  /* undo what the previous state wrote here, then write this one */
  if(set.len)for(let c=0;c<set.ch.length;c++)set.ch[c].set(src[c].subarray(set.a,set.a+set.len),set.a);
  for(let c=0;c<Math.min(s.C,set.ch.length);c++)set.ch[c].set(preview[c].subarray(0,Math.min(len,src[c].length-s.a)),s.a);
  set.a=s.a;set.len=Math.min(len,src[0].length-s.a);
  s.workRev=++this._workRevSeq;
  return set.ch;
 }
 ensureMaterialGraph(s=this.session){
  if(!s||!MG())return null;
  const core=P();
  if(!s.matGraph){
   s.matGraph=MG().createGraph({
    docId:s.doc?.id||'',
    docRevision:s.doc?.revision||0,
    sampleRate:s.sr,
    a:s.a,
    b:s.b,
    frames:s.lay.frames,
    C:s.C,
    N:core.N,
    hop:core.HOP,
    layFirst:s.lay.first,
   });
  }
  this.syncFxGraphNode(s);
  return s.matGraph;
 }
 syncFxGraphNode(s=this.session){
  const mg=MG();
  if(!mg)return {invalidatedRender:false,fxChanged:false};
  const nodes=Array.isArray(this.ed?.nodes)?this.ed.nodes:[];
  const bypassed=!!this.ed?.bypass;
  const activeCount=nodes.filter(n=>n&&n.enabled!==false).length;
  const fxSig=mg.computeFxChainSignature?mg.computeFxChainSignature(nodes,bypassed):'fx:none';
  if(!s?.matGraph)return {invalidatedRender:false,fxChanged:false,fxCount:activeCount,fxBypassed:bypassed};
  return mg.setFxSignature(s.matGraph,fxSig,activeCount,bypassed);
 }
 materialRenderParams(s=this.session){
  return {
   engine:this.engine,
   ipdLock:(s?.C||1)===2,
   stn:!!this.morphStn,
   formantLock:!!this.morphFormant,
   crossMode:this.morphCrossMode==='fuse'?'fuse':'penetrate',
   paramRev:s?.paramRev||0,
  };
 }
 stackSig(){const pr=this.session?.paramRev||0,mOpt=(this.morphStn?'S':'')+(this.morphFormant?'F':'')+(this.morphCrossMode==='fuse'?'X':''),lSig=this.session?.layers?.length&&LAY()?LAY().layersSignature(this.session.layers):'';return this.engine+(mOpt?'|m'+mOpt:'')+(pr?'|p'+pr:'')+(lSig?'|L:'+lSig:'')+'|'+this.undoStack.map(e=>e.id||0).join(',')}
 /** Instant 0 ms restore of a previously rendered state via Material Dependency Graph (Solo/Mute/Opacity/A-B/Undo/Redo) — zero worker recompute */
 restoreCachedRender(){
  const s=this.session;if(!s||!this.dirty)return false;
  let preview=null,stateKey='';
  const mg=MG(),g=mg&&s.layers?.length?this.ensureMaterialGraph(s):null;
  if(g){
   const plan=mg.planEvaluation(g,{layers:s.layers,renderParams:this.materialRenderParams(s),forceFull:false});
   if(plan.mode==='cache-hit'&&plan.cached?.channels){
    preview=plan.cached.channels;
    stateKey=`sp:${this._instId}:${s.id}:mg:${plan.compositeKey}:${plan.renderParamsKey}`;
   }
  }
  if(!preview&&s.renderCache){
   const sig=this.stackSig(),hit=s.renderCache.get(sig);
   if(hit){preview=hit.preview;stateKey=hit.stateKey}
  }
  if(!preview)return false;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.cancelQueuedRenders();
  s.preview=preview;
  const work=this.previewWork(s,preview);
  s.work=work;
  const prevAsset=s.asset;
  s.asset=s.C>1?{channelCount:2,leftSamples:work[0],rightSamples:work[1],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey}:{channelCount:1,leftSamples:work[0],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey};
  this.seedSpectrum(s,prevAsset);
  s.rendered=true;s.renderedVersion=s.version;this.warp=null;s.liveDirty=null;
  this.notifySurfaceRedraw();
  this.notifyAudioChanged();
  this.sync();
  return true;
 }
 scheduleRender(delay=70){
  if(!this.session)return;
  if(this.renderTimer)root.clearTimeout(this.renderTimer);
  this.renderTimer=root.setTimeout(()=>{this.renderTimer=0;this.renderNow()},delay);this.sync();
 }
 flushQueuedRender(){
  if(!this.renderQueued||this.workerBusy||!this.session)return;
  this.renderQueued=false;
  const rs=this._queuedResolvers;this._queuedResolvers=[];
  this.renderNow().then(ok=>{for(const r of rs)try{r(ok)}catch{}});
 }
 canUseNativeMorph(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s,fields,engine,donorCfg){
  const desk=root.__XenDesktop;
  if(!desk?.isDesktop||this._nativeMorphFailed||typeof root.fetch!=='function')return false;
  const tok=String(desk.token||root.__xenDesktopToken||'');
  if(!tok||engine!=='phase-warp')return false;
  if(!s||s.C<1||s.C>2||!s.excerpt?.channels||s.excerpt.channels.length<s.C||!(s.lay?.frames>0))return false;
  if(donorCfg&&Object.keys(donorCfg).length)return false;
  const NATIVE_IDS={gain:0,dy:1,dx:2,lx:3,ly:4,lg:5,lx1:6,ly1:7,lg1:8,lx2:9,ly2:10,lg2:11,lx3:12,ly3:13,lg3:14,lv:15,pin:16};
  for(const k of Object.keys(fields))if(!(k in NATIVE_IDS))return false;
  return true;
 }
 encodeNativeMorphPayload(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s,fields,opts){
  const NATIVE_IDS={gain:0,dy:1,dx:2,lx:3,ly:4,lg:5,lx1:6,ly1:7,lg1:8,lx2:9,ly2:10,lg2:11,lx3:12,ly3:13,lg3:14,lv:15,pin:16};
  const defs=P().FIELD_DEFAULTS;
  const active=[];
  for(const [name,arr] of Object.entries(fields)){
   const id=NATIVE_IDS[name];if(id==null||!arr||arr.length<s.C)continue;
   const d=defs[name]||0;let any=false;
   for(let c=0;c<s.C&&!any;c++){const f=arr[c];for(let i=0;i<f.length;i++)if(f[i]!==d){any=true;break}}
   if(any)active.push([id,arr]);
  }
  const C=s.C,exLen=s.excerpt.channels[0].length|0,frames=s.lay.frames>>>0,perChFloats=frames*512;
  const totalBytes=48+C*exLen*4+active.length*(4+C*perChFloats*4);
  const buf=new ArrayBuffer(totalBytes),dv=new DataView(buf),u8=new Uint8Array(buf);
  u8[0]=0x58;u8[1]=0x4d;u8[2]=0x52;u8[3]=0x50; /* "XMRP" */
  let flags=0;
  if(opts.ipdLock)flags|=1;
  if(opts.stn)flags|=2;
  if(opts.formantLock)flags|=4;
  if(opts.crossMode==='fuse')flags|=8;
  if(opts.bass!==false)flags|=16;
  if(opts.highBand!==false)flags|=32;
  if(opts.onsetReset!==false)flags|=64;
  if(opts.attackLock!==false)flags|=128;
  if(opts.exactTime!==false)flags|=256;
  dv.setUint32(4,1,true);
  dv.setUint32(8,flags>>>0,true);
  dv.setUint32(12,C>>>0,true);
  dv.setFloat64(16,s.sr,true);
  dv.setInt32(24,Math.round(s.excerpt.start||0),true);
  dv.setInt32(28,exLen,true);
  dv.setInt32(32,s.a|0,true);
  dv.setInt32(36,s.b|0,true);
  dv.setUint32(40,frames,true);
  dv.setUint32(44,active.length>>>0,true);
  let off=48;
  for(let c=0;c<C;c++){new Float32Array(buf,off,exLen).set(s.excerpt.channels[c].subarray(0,exLen));off+=exLen*4}
  for(const [id,arr] of active){
   dv.setUint32(off,id>>>0,true);off+=4;
   for(let c=0;c<C;c++){new Float32Array(buf,off,perChFloats).set(arr[c].subarray(0,perChFloats));off+=perChFloats*4}
  }
  return buf;
 }
 /** starts a render of the current fields (single-flight: never piles up stale 28 MB jobs); resolves when THIS state's result is in */
 renderNow(){
  const s=this.session;if(!s)return Promise.resolve(false);
  const waitWet=this.wetsReady(),waitDn=this.donorsReady();
  if(waitWet||waitDn)return Promise.all([waitWet||true,waitDn||true]).then(rs=>rs.every(Boolean)&&this.session===s?this.renderNow():false);
  const sig=this.stackSig();
  /* Single-flight coalescing: if a worker or native C++20 morph job is already computing an earlier job, coalesce all newer edits into ONE follow-up render once it returns (0 MB extra copies, zero OOM pile-up). */
  if(this.workerBusy){
   if(this.pending&&this.pending.session===s&&this.pending.version===s.version&&this.pending.sig===sig&&!this.renderQueued)return this.pending.promise;
   this.renderQueued=true;this.sync();
   return new Promise(resolve=>{this._queuedResolvers.push(resolve)});
  }
  const waiting=this._queuedResolvers.length?this._queuedResolvers.splice(0):null;
  this.renderQueued=false;
  /* L+R coupling: the core keeps the stereo phase wherever L and R carry the same shift (L+R strokes); L- or R-only edits stay free */
  const job=++this.job,liveFields={},ipdLock=s.C===2,version=s.version,engine=this.engine,stn=this.morphStn,formantLock=this.morphFormant,crossMode=this.morphCrossMode==='fuse'?'fuse':'penetrate',highBand=engine!=='painterly';
  /* optional fields that are back at their default everywhere (undone, restored) are not sent: less copying, less worker memory */
  const comp=this.compositeFields(s);
  const defs=P().FIELD_DEFAULTS,neutral=(/** @type {Float32Array[]} */ arr,d)=>arr.every(f=>{for(let i=0;i<f.length;i++)if(f[i]!==d)return false;return true});
  for(const [name,arr] of Object.entries(comp)){if(name!=='gain'&&name!=='dy'&&name!=='dx'&&neutral(arr,defs[name]||0))continue;liveFields[name]=arr}
  this.sendDonors(s);const donorCfg=this.donorCfg(s);
  const hasWets=!!Object.keys(s.wetAssets||{}).some(k=>s.wetKey?.[k]!=null);
  const hasDonors=!!Object.keys(donorCfg).length;
  const hasTimeWarp=!neutral(liveFields.dx,0)||Object.keys(liveFields).some(k=>k.startsWith('lx')||k.startsWith('ly')||k.startsWith('lg')||k==='lv'||k==='smear'||k==='freeze');
  const mg=MG(),g=mg&&s.layers?.length?this.ensureMaterialGraph(s):null;
  const dirtyHasTimeWarp=!!(g?.dirtyByLayer&&[...g.dirtyByLayer.values()].some(d=>d?.hasTimeWarp));
  const useNative=this.canUseNativeMorph(s,liveFields,engine,donorCfg);
  const canIncremental=!!(g&&!hasWets&&!hasDonors&&!useNative&&engine==='phase-warp');
  const plan=g?mg.planEvaluation(g,{layers:s.layers,renderParams:this.materialRenderParams(s),hasTimeWarp:hasTimeWarp||dirtyHasTimeWarp,forceFull:!canIncremental}):null;
  /* MATERIAL-GRAPH-01: exact dependency cache hit restores audio in 0 ms without touching the worker */
  if(plan&&plan.mode==='cache-hit'&&plan.cached?.channels){
   const work=this.previewWork(s,plan.cached.channels);
   const stateKey=`sp:${this._instId}:${s.id}:mg:${plan.compositeKey}:${plan.renderParamsKey}`;
   const prevAsset=s.asset;
   s.preview=plan.cached.channels;s.work=work;
   s.asset=s.C>1?{channelCount:2,leftSamples:work[0],rightSamples:work[1],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey}:{channelCount:1,leftSamples:work[0],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey};
   this.seedSpectrum(s,prevAsset);
   s.rendered=true;s.renderedVersion=version;this.warp=null;s.liveDirty=null;
   this.notifySurfaceRedraw();this.sync();this.notifyAudioChanged();
   if(waiting)for(const r of waiting)try{r(true)}catch{}
   return Promise.resolve(true);
  }
  if(this.pending){this.pending.resolve(false);this.pending=null}
  let resFn=null;
  const p=new Promise(resolve=>{resFn=ok=>{resolve(ok);if(waiting)for(const r of waiting)try{r(ok)}catch{}}});
  const tStart=performance.now();
  this.pending={job,resolve:resFn,promise:p,session:s,version,sig,plan,tStart};
  /* MATERIAL-GRAPH-01: incremental dirty-column sub-window synthesis for localized strokes */
  if(plan&&plan.mode==='incremental'&&plan.sampleRange){
   const core=P(),R=core.ROWS,M=s.lay.frames,srRng=plan.sampleRange;
   const subA=Number.isFinite(srRng.renderA)?srRng.renderA:srRng.a;
   const subB=Number.isFinite(srRng.renderB)?srRng.renderB:srRng.b;
   const subLay=core.layout(subA,subB),subM=subLay.frames;
   const subFields={};
   for(const [name,arr] of Object.entries(liveFields)){
    const def=defs[name]||0;
    subFields[name]=arr.map(src=>{
     const dst=new Float32Array(subM*R);
     if(def)dst.fill(def);
     for(let sm=0;sm<subM;sm++){
      const gm=Math.round((subLay.first+sm*core.HOP-s.lay.first)/core.HOP);
      if(gm>=0&&gm<M)dst.set(src.subarray(gm*R,(gm+1)*R),sm*R);
     }
     return dst;
    });
   }
   const exStart=Math.max(0,subA-core.N),exEnd=Math.min(s.doc.frames,subB+core.N);
   const subExcerpt={start:exStart,channels:s.doc.channels.slice(0,s.C).map(ch=>ch.slice(exStart,exEnd))};
   if(this.worker){
    this.workerBusy=true;
    const transfer=[...Object.values(subFields).flat().map(f=>f.buffer),...subExcerpt.channels.map(c=>c.buffer)];
    this.worker.postMessage({kind:'renderSub',id:s.id,job,excerpt:subExcerpt,sampleRate:s.sr,subA,subB,fields:subFields,ipdLock,engine,stn,formantLock,crossMode,highBand},transfer);
   }else{
    root.setTimeout(()=>{try{const subAn=core.analyze(subExcerpt,s.sr,subA,subB);const out=core.render(subAn,subFields,{ipdLock,engine,stn,formantLock,crossMode,highBand,wets:{},donors:{}});this.onWorker({kind:'result',id:s.id,job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite,isSub:true})}catch(error){this.onWorker({kind:'error',id:s.id,job,message:String(error?.message||error)})}},0);
   }
   this.sync();return p;
  }
  const runJsFallback=()=>{
   const cloned={};
   for(const [name,arr] of Object.entries(liveFields))cloned[name]=arr.map(f=>f.slice());
   if(this.worker){this.workerBusy=true;this.worker.postMessage({kind:'render',id:s.id,job,fields:cloned,ipdLock,engine,stn,formantLock,crossMode,highBand,donorCfg},Object.values(cloned).flat().map(f=>f.buffer))}
   else root.setTimeout(()=>{try{if(!s.analysis)s.analysis=P().analyze(s.excerpt,s.sr,s.a,s.b);const dn={};for(const [k,c] of Object.entries(donorCfg))if(/** @type {NonNullable<typeof s.analysis>} */ (s.analysis).donors?.[k])dn[k]={...c,data:/** @type {NonNullable<typeof s.analysis>} */ (s.analysis).donors[k]};const out=P().render(s.analysis,cloned,{ipdLock,engine,stn,formantLock,crossMode,highBand,wets:/** @type {NonNullable<typeof s.analysis>} */ (s.analysis).wets||{},donors:dn});this.onWorker({kind:'result',id:s.id,job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite})}catch(error){this.onWorker({kind:'error',id:s.id,job,message:String(error?.message||error)})}},0);
  };
  if(useNative){
   this.workerBusy=true;
   const tok=String(root.__XenDesktop?.token||root.__xenDesktopToken||'');
   let payload=null;
   try{payload=this.encodeNativeMorphPayload(s,liveFields,{ipdLock,stn,formantLock,crossMode,bass:true,highBand,onsetReset:true,attackLock:true,exactTime:true})}catch{}
   if(payload){
    this.abortNativeMorph?.();
    const ctrl=typeof AbortController==='function'?new AbortController():null;
    /** @type {AbortController | null} */ this._nativeMorphAbort=ctrl;
    const fetchOpts={method:'POST',headers:{'Content-Type':'application/octet-stream','x-xen-token':tok},body:payload};
    if(ctrl)fetchOpts.signal=ctrl.signal;
    root.fetch('/__xen_dsp_morph',fetchOpts).then(async resp=>{
     if(this._nativeMorphAbort===ctrl)this._nativeMorphAbort=null;
     if(ctrl?.signal?.aborted)return;
     if(!resp.ok){
      if(resp.status===404)this._nativeMorphFailed=true;
      throw new Error('HTTP '+resp.status);
     }
     const ab=await resp.arrayBuffer(),outLen=s.b-s.a,expectBytes=s.C*outLen*4;
     if(ctrl?.signal?.aborted)return;
     if(ab.byteLength<expectBytes)throw new Error('short native morph response');
     const channels=[];
     for(let c=0;c<s.C;c++)channels.push(new Float32Array(ab,c*outLen*4,outLen));
     const peak=Number(resp.headers.get('x-xen-peak'))||0,nonFinite=Number(resp.headers.get('x-xen-nonfinite'))||0;
     this.onWorker({kind:'result',id:s.id,job,channels,peak,nonFinite});
    }).catch(()=>{
     if(this._nativeMorphAbort===ctrl)this._nativeMorphAbort=null;
     if(ctrl?.signal?.aborted){
      if(this.pending&&this.pending.job===job){this.workerBusy=false;this.pending.resolve(false);this.pending=null;if(this.renderQueued&&this.session&&!this.stroke)this.flushQueuedRender()}
      return;
     }
     if(!this.pending||this.pending.job!==job){this.onWorker({kind:'error',id:s.id,job,message:'superseded'});return}
     this.workerBusy=false;
     runJsFallback();
    });
    this.sync();return p;
   }
   this.workerBusy=false;
  }
  runJsFallback();
  this.sync();return p;
 }
 onWorker(d){
  if(d.kind==='skel'){
   const s=this.session;
   if(s&&d.id===s.id){
    s.skelPending=false;
    if(d.tracks){s.tracks=d.tracks;s.tracksId=s.id;this._tracksCache=null;this.syncPartials();if(this.tool==='partial'&&this.hover)this.syncPartialHover()}
    if(d.skel){s.skel=d.skel;s.skelId=s.id;s.voices=null}
    this.requestDraw();
   }
   return;
  }
  this.workerBusy=false;
  const p=this.pending;
  if(!p||d.job!==p.job){
   if(this.renderQueued&&this.session&&!this.stroke)this.flushQueuedRender();
   return;/* superseded */
  }
  this.pending=null;
  const s=this.session;
  if(d.kind==='error'||s!==p.session||d.id!==s?.id||p.version!==/** @type {PaintSession} */ (s).version){
   if(d.kind==='error'){console.warn('[Spectral Paint] render failed:',d.message);this.ed.setStatus('Spectral render failed: '+d.message)}
   p.resolve(false);this.sync();
   if(this.renderQueued&&this.session&&!this.stroke)this.flushQueuedRender();
   return;
  }
  let finalChannels=d.channels,finalPeak=d.peak,finalNonFinite=d.nonFinite||0;
  if(d.isSub&&p.plan?.mode==='incremental'&&p.plan.baseEntry?.channels&&MG()){
   const srRng=p.plan.sampleRange;
   const trimL=Math.max(0,srRng.trimLeft|0);
   const patchLen=Math.max(0,srRng.length|0);
   const patchCh=(trimL>0||patchLen<(d.channels[0]?.length||0))
    ?d.channels.map(ch=>ch.subarray(trimL,Math.min(ch.length,trimL+patchLen)))
    :d.channels;
   const spliced=MG().spliceIncrementalAudio(p.plan.baseEntry.channels,patchCh,srRng.offsetSamples,p.plan.fadeSamples);
   finalChannels=spliced.channels;finalPeak=spliced.peak;finalNonFinite=spliced.nonFinite;
  }
  const elapsedMs=Math.max(0,performance.now()-(p.tStart||performance.now()));
  this._lastRenderMs=elapsedMs;
  this.commitRender(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ (s),finalChannels,p.sig,p.version,{plan:p.plan,peak:finalPeak,nonFinite:finalNonFinite,elapsedMs});
  if(finalPeak>1)this.ed.setStatus(`Spectral preview peaks at ${(20*Math.log10(finalPeak)).toFixed(1)} dBFS: lower the intensity or apply gain later.`);
  this.notifySurfaceRedraw();this.sync();this.notifyAudioChanged();p.resolve(true);
  if(this.renderQueued&&this.session&&!this.stroke)this.flushQueuedRender();
 }
 /** takes a finished render of session s (worker, main thread or the parked-workspace finish) as the shown preview */
 commitRender(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s,channels,sig,version,/** @type {PaintRenderReport | null} */ meta=null){
  const stateKey=`sp:${this._instId}:${s.id}:${sig||version}`,prevAsset=s.asset;
  s.preview=channels;
  const work=this.previewWork(s,channels);
  s.work=work;
  s.asset=s.C>1?{channelCount:2,leftSamples:work[0],rightSamples:work[1],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey}:{channelCount:1,leftSamples:work[0],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey};
  this.seedSpectrum(s,prevAsset);
  if(s.renderCache&&sig){
   s.renderCache.delete(sig);
   s.renderCache.set(sig,{preview:channels,stateKey,bytes:channels.reduce((n,c)=>n+c.byteLength,0)});
   /* instant Undo/Redo for the last steps: at most 12 states and RENDER_CACHE_BYTES of preview PCM (a 20 s stereo window ≈ 7 MB each) */
   let bytes=0;for(const v of s.renderCache.values())bytes+=v.bytes;
   while(s.renderCache.size>2&&(s.renderCache.size>12||bytes>RENDER_CACHE_BYTES)){const k=/** @type {string} */ (s.renderCache.keys().next().value);bytes-=s.renderCache.get(k).bytes;s.renderCache.delete(k)}
  }
  const mg=MG(),g=mg&&s.layers?.length?this.ensureMaterialGraph(s):null;
  if(g){
   const plan=meta?.plan;
   const compositeKey=plan?.compositeKey||mg.computeCompositeKey(s.layers);
   const renderParamsKey=plan?.renderParamsKey||mg.computeRenderParamsKey(this.materialRenderParams(s));
   const cacheKey=plan?.cacheKey||mg.computeRenderKey(g.source.fingerprint,compositeKey,renderParamsKey);
   mg.recordResult(g,{
    cacheKey,compositeKey,renderParamsKey,layers:s.layers,channels,
    peak:meta?.peak||0,nonFinite:meta?.nonFinite||0,
    mode:plan?.mode==='incremental'?'incremental':'full',
    reusedFraction:plan?.reusedFraction||0,
    elapsedMs:meta?.elapsedMs||0,
   });
  }
  s.rendered=true;s.renderedVersion=version;
 }
 /** STAMP-PAD-01: a new preview state starts its spectrogram from the state shown JUST BEFORE (all earlier strokes included), not from the
     unedited original. Seeded from the original, every render made the whole window (in the Scratchpad: the whole motif) flash back to the
     un-erased picture until the recompute had caught up — on every surface without the live overlay (overview, parked Scratchpad). */
 seedSpectrum(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s,prevAsset){
  const api=SPEC();if(!api||!s.asset||api.hasState?.(s.asset))return;
  if(prevAsset&&prevAsset!==s.asset&&api.hasState?.(prevAsset)&&api.seedFrom?.(prevAsset,s.asset,s.a,s.b))return;
  if(s.baseAsset)api.seedFrom?.(s.baseAsset,s.asset,s.a,s.b);
 }
 /** the shown waveform/spectrum: the preview while a session with edits is open (works on both Project and Scratchpad) */
 displayAsset(asset){
  if(!asset)return asset;
  const ed=this.ed,scratchAsset=asset===ed.scratchPeakAsset?.asset,projectAsset=asset===ed.committedAsset||asset===ed.source?.sourceAsset,inScratch=this.isScratch();
  const s=this.session;
  if(s?.asset&&this.dirty&&!this.bypassPreview&&(asset===s.baseAsset||(inScratch?scratchAsset:projectAsset)))return s.asset;
  /* STAMP-PAD-01: the PARKED workspace (the Scratchpad while the project is edited, or the other way round) shows its open strokes too.
     Before, its canvas fell back to the unedited audio: erased parts reappeared until one switched back — and looked lost. */
  const ps=this.parkedPaint(),os=ps?.session;
  if(os?.asset&&(asset===os.baseAsset||(inScratch?projectAsset:scratchAsset)))return os.asset;
  return asset;
 }
 /** the open spectral session parked with the workspace that is NOT active (only when it carries visible edits) */
 parkedPaint(){
  const ed=this.ed,ps=this.isScratch()?ed.projectContext?.paintState:(ed.activeWorkspace==='project'?ed.scratchContext?.paintState:null);
  const st=ps?.undoStack;
  const hasUndo=!!(st?.length&&!st[st.length-1]?.cleared);
  const hasImported=!!(!st?.length&&ps?.session?.asset&&ps.session.layers?.some(l=>l&&l.visible!==false&&(l.rev>1||l.strokeCount>0||LAY()?.isLayerDirty?.(l,P().FIELD_DEFAULTS))));
  return ps?.session&&!ps.bypassPreview&&(hasUndo||hasImported)?ps:null;
 }
 previewChannels(){return this.hasPreview()?/** @type {PaintSession} */ (this.session).work:null}
