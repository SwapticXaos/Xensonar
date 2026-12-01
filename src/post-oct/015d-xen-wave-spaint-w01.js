
/* SPECTRAL-PAINT · Mal-Sitzung im Wave Editor (Claude-Variante, docs/PLAN_SPECTRAL-PAINT_CLAUDE.md; Vergleich: docs/COMPARE_SPECTRAL-PAINT_CLAUDE-vs-GEMINI.md).
   Werkzeuge: Auswahl (V), Pinsel (B; Alt = abschwächen), Radierer (E; Attenuate / Restore), Morph (M; Push · Expand · Pinch · Shear · Relax).
   - Werkzeug-Icons und vertikaler Zoom in der „Loop Mask“-Kopfzeile (React-Slot im Host), Regler als einklappbare Zeile zwischen Taktometer
     und Editor (Ort aus der Gemini-Variante). Pinselring und LIVE-BILD auf einer eigenen Overlay-Ebene über der Loop-Mask-Wellenform.
   - Live-Bild: beim Malen/Morphen werden die Pegeldaten der Spektralansicht mit denselben Feldern verformt, die der Klang bekommt, und mit
     derselben Farbtabelle gefärbt — sofort, wie ein Bild-Liquify. Der Klang wird danach im Worker gerechnet; das Live-Bild bleibt, bis das
     Spektrogramm des berechneten Klangs fertig ist.
   - Malen überall in der Datei (die lila Maske bestimmt nur, was man hört und weiterschickt); Sitzung = Fenster ≤ 20 s um den Pinsel, wächst mit. Felder gain / dy / dx je Kanal (Frames × 512 log-Zeilen); Phase-Warp im Worker.
   - Eine Undo-Kette (offene Striche zuerst), offene Sitzung sperrt andere Audio-Änderungen, Host-Loop / Play / B · Project hören die Vorschau,
     Apply = ein Undo-Schritt im Wave-Dokument. */
(function(root){'use strict';
if(root.__XenSpectralPaint)return;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const $=(tag,attrs={},text)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v!=null)e.setAttribute(k,v)}if(text!=null)e.textContent=text;return e};
const P=()=>root.__XenSpectralPaintCore,SPEC=()=>root.__XenWaveSpectral;
const MAX_SEC=20,MIN_SEC=.25,TICK_MS=30;
const ICONS={
 select:'<svg aria-hidden="true" focusable="false" viewBox="0 0 22 18" width="18" height="16" fill="none"><rect x="2" y="3" width="14" height="12" rx="1.5" fill="rgba(168,85,247,.25)" stroke="#c084fc" stroke-width="1.4" stroke-dasharray="3 2"/><path d="M13 8.5l6.5 4-2.8.7 1.6 3.1-1.2.6-1.6-3.1-2.1 2Z" fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round"/></svg>',
 brush:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="16" height="16" fill="none"><path d="M16.5 3.5 9 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.4 10.7c-2.2-.2-3.8 1.4-3.6 3.6-.1 1.2-.9 2-2.3 2.3 2.8 1.4 6.6.6 7.6-2.3Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
 eraser:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="16" height="16" fill="none"><path d="M3.5 12.6 10.8 5.3a1.6 1.6 0 0 1 2.3 0l2.6 2.6a1.6 1.6 0 0 1 0 2.3l-6 6H6.4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.2 8.9l4.9 4.9" stroke="currentColor" stroke-width="1.4"/><path d="M9.7 16.2H17" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
 morph:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="16" height="16" fill="none"><path d="M2.5 14c3-.2 4.5-1.4 5.3-4.2.8-2.8 2.4-4.3 5.5-4.6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".55"/><path d="M2.5 17.2c3.4-.2 5.2-1.8 6.1-4.9.9-3 2.8-4.6 6.4-4.9" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".55"/><path d="M15.5 2.5v6M13 5l2.5-2.5L18 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 zoomIn:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="15" height="15" fill="none"><path d="M10 2.5v15M6.5 6 10 2.5 13.5 6M6.5 14 10 17.5 13.5 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 10h4M16.5 8v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
 zoomOut:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="15" height="15" fill="none"><path d="M10 2.5v15M6.5 6 10 2.5 13.5 6M6.5 14 10 17.5 13.5 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 10h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
 zoomFull:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="15" height="15" fill="none"><rect x="4" y="2.5" width="12" height="15" rx="1.5" stroke="currentColor" stroke-width="1.3" opacity=".6"/><path d="M10 5v10M7.5 7.5 10 5l2.5 2.5M7.5 12.5 10 15l2.5-2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const TOOLS=[['select','Mask · V — draw, move and resize the purple mask (what you hear and send on); Golden Move works as usual'],['brush','Brush · B — boosts the spectrum where you paint (hold Alt to attenuate)'],
 ['eraser','Eraser · E — Attenuate removes sound where you paint; Restore paints back to the original'],['morph','Morph · M — reshape the spectrum like an image; the sound follows (Phase-Warp)']];
const ENGINES=[['phase-warp','Precise','Phase-Warp: untouched cells stay exact; shifted partials keep their shape and coherent phase (Laroche/Dolson); transients stay sharp; L+R keeps the stereo phase'],
 ['painterly','Painterly','Painterly: the same shapes, but the phase is re-negotiated by Fast Griffin-Lim (warm start from Phase-Warp) — softer attacks, a smoother, floating texture. Slower to compute.']];
const MORPHS=[['push','Push','Drag: the spectrum under the brush follows the pointer in time and frequency (Shift: frequency only)'],
 ['expand','Expand','Hold: spreads the partials apart around the brush centre (upper ones up, lower ones down) · Alt = Pinch'],
 ['pinch','Pinch','Hold: pulls the partials together towards the brush centre · Alt = Expand'],
 ['shear','Shear','Hold: tilts the partials — later time goes up, earlier goes down (a glide) · Alt = the other way'],
 ['relax','Relax','Hold: lets the morph under the brush flow back to the original']];
/* live instances, so the host loop can ask for the preview of its asset */
const live=new Set();
const chansOf=a=>a?.channelCount>1&&a.leftSamples&&a.rightSamples?[a.leftSamples,a.rightSamples]:[a?.monoSamples||a?.leftSamples].filter(Boolean);

class SpectralPaint{
 constructor(editor){
  this.ed=editor;this.tool='select';this.engine='phase-warp';this.morphMode='push';this.eraserMode='attenuate';this.size=26;this.intensity=.6;this.hardness=.5;
  this.session=null;this.undoStack=[];this.redoStack=[];this.stroke=null;this.hover=null;this.frame=0;this.tick=0;
  this.worker=null;this.workerFailed=false;this.job=0;this.renderTimer=0;this.pending=null;
  this.onHover=e=>{if(!this.painting())return;this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey};this.requestDraw()};
  this.onLeave=()=>{if(this.hover){this.hover=null;this.requestDraw()}};
  this.onWheel=e=>{this.wheel(e)};
  const c=editor.options.detailCanvas;c?.addEventListener('pointermove',this.onHover);c?.addEventListener('pointerleave',this.onLeave);c?.addEventListener('wheel',this.onWheel,{passive:false});
  live.add(this);
 }
 /* ---------- state ---------- */
 spectral(){return root.__XenWaveUIW01?.viewMode?.()==='spectral'}
 painting(){return this.tool!=='select'&&this.spectral()&&!!this.ed.overlay&&this.ed.activeWorkspace!=='scratch'}
 get dirty(){return !!this.session&&this.undoStack.length>0}
 canUndo(){return this.undoStack.length>0}
 hasPreview(){return !!this.session?.preview&&this.dirty}
 fv(){return this.ed.freqView||{lo:0,hi:1}}
 setTool(tool){
  if(!TOOLS.some(t=>t[0]===tool))return;
  this.tool=tool;
  if(tool!=='select'&&!this.spectral())this.ed.setViewMode('spectral');
  this.ed.setStatus(tool==='select'?'Select / Mask: the purple mask and Golden Move work as usual; spectral edits stay until Apply or Clear.':TOOLS.find(t=>t[0]===tool)[1]+'. Paint anywhere; the sound is computed in a window of up to '+MAX_SEC+' s around the brush. Alt + wheel zooms the frequency axis.');
  this.sync();this.requestDraw();
 }
 /* ---------- UI: tools (+ vertical zoom) in the Loop Mask header, parameters between Taktometer and editor ---------- */
 mount(){
  const ed=this.ed,canvas=ed.options.detailCanvas;if(!canvas||!ed.overlay)return;
  if(!this.toolsEl)this.toolsEl=this.buildTools();
  if(!this.bar)this.bar=this.buildParams();
  const slot=canvas.parentElement?.querySelector('[data-xwe-spectral-tools-slot]')||canvas.previousElementSibling?.querySelector?.('[data-xwe-spectral-tools-slot]');
  if(slot){if(this.toolsEl.parentElement!==slot)slot.replaceChildren(this.toolsEl)}
  else if(this.toolsEl.parentElement!==this.bar)this.bar.prepend(this.toolsEl);/* host without the slot: tools lead the parameter row */
  const host=ed.overlay.parentElement;
  if(host&&this.bar.parentElement!==host)host.insertBefore(this.bar,ed.overlay);
  this.sync();
 }
 buildTools(){
  const wrap=$('div',{class:'xwe-paint-head','data-xwe-paint-tools':'true'});
  const tools=$('div',{class:'xwe-paint-tools',role:'group','aria-label':'Spectral tools'});
  for(const [id,title] of TOOLS){const b=$('button',{type:'button',class:'xwe-paint-tool','data-xwe-paint-tool':id,'aria-label':title.split(' — ')[0],title,'aria-pressed':'false',onclick:()=>this.setTool(this.tool===id&&id!=='select'?'select':id)});b.innerHTML=ICONS[id];tools.append(b)}
  const zoom=$('div',{class:'xwe-paint-tools xwe-paint-zoom',role:'group','aria-label':'Frequency zoom','data-xwe-freq-zoom':'true'});
  const zb=(icon,label,fn)=>{const b=$('button',{type:'button',class:'xwe-paint-tool','aria-label':label,title:label,onclick:fn});b.innerHTML=ICONS[icon];return b};
  this.zoomLabel=$('span',{class:'xwe-paint-zoom-label','aria-live':'polite'});
  zoom.append(zb('zoomIn','Zoom the frequency axis in (Alt + wheel over the spectrum)',()=>this.zoomFreq(1/1.6)),zb('zoomOut','Zoom the frequency axis out',()=>this.zoomFreq(1.6)),zb('zoomFull','Whole frequency range (30 Hz – 20 kHz)',()=>this.setFreqView(0,1)),this.zoomLabel);
  wrap.append(tools,zoom);return wrap;
 }
 buildParams(){
  const bar=$('div',{class:'xwe-paint-bar',role:'toolbar','aria-label':'Spectral paint','data-xwe-paint-bar':'true'});
  this.toolName=$('span',{class:'xwe-paint-name'});
  const ctx=$('div',{class:'xwe-paint-context'});
  const seg=(items,key,attr)=>{const g=$('div',{class:'xwe-paint-seg',role:'group'});for(const [id,label,title] of items)g.append($('button',{type:'button',[attr]:id,title,'aria-pressed':'false',onclick:()=>{this[key]=id;this.sync()}},label));return g};
  this.eraserModes=seg([['attenuate','Attenuate','Removes sound where you paint'],['restore','Restore','Paints the edit back to the original audio']],'eraserMode','data-xwe-eraser-mode');
  this.morphModes=seg(MORPHS,'morphMode','data-xwe-morph-mode');
  ctx.append(this.eraserModes,this.morphModes);
  const slider=(label,key,min,max,fmt,title)=>{const wrap=$('label',{class:'xwe-paint-slider',title}),input=$('input',{type:'range',min,max,step:1,'data-xwe-paint-param':key}),out=$('span',{class:'xwe-paint-value'});
   const toUi=v=>key==='size'?v:Math.round(v*100);input.value=String(toUi(this[key]));out.textContent=fmt(this[key]);
   input.addEventListener('input',()=>{const v=Number(input.value);this[key]=key==='size'?v:v/100;out.textContent=fmt(this[key]);this.requestDraw()});
   wrap.append($('span',{class:'xwe-paint-label'},label),input,out);return wrap};
  const params=$('div',{class:'xwe-paint-params'});
  params.append(slider('Size','size',4,160,v=>v+' px','Brush radius on screen · [ and ]'),slider('Int','intensity',5,100,v=>Math.round(v*100)+' %','Intensity: boost up to +24 dB, cut / restore strength, morph follow and speed'),slider('Hard','hardness',0,100,v=>Math.round(v*100)+' %','Hardness of the brush edge'));
  /* two engines for the SAME strokes: switching re-renders at once, so the sound can be compared directly */
  const engine=$('div',{class:'xwe-paint-seg xwe-paint-engines',role:'group','aria-label':'Resynthesis engine'});
  for(const [id,label,title] of ENGINES)engine.append($('button',{type:'button','data-xwe-paint-engine':id,title,'aria-pressed':'false',onclick:()=>this.setEngine(id)},label));
  this.engineSeg=engine;
  this.info=$('span',{class:'xwe-paint-info','aria-live':'polite'});
  const act=$('div',{class:'xwe-paint-actions'});
  this.undoBtn=$('button',{type:'button',title:'Undo stroke · Ctrl+Z','aria-label':'Undo stroke',onclick:()=>this.undo()},'↶');
  this.redoBtn=$('button',{type:'button',title:'Redo stroke · Ctrl+Shift+Z','aria-label':'Redo stroke',onclick:()=>this.redo()},'↷');
  this.clearBtn=$('button',{type:'button',title:'Discard all spectral edits of this session',onclick:()=>this.clear()},'Clear');
  this.applyBtn=$('button',{type:'button',class:'xwe-paint-apply',title:'Write the spectral edits into the audio (one undo step)','data-xwe-paint-apply':'true',onclick:()=>this.apply()},'Apply Spectral');
  act.append(this.undoBtn,this.redoBtn,this.clearBtn,this.applyBtn);
  bar.append(this.toolName,ctx,params,engine,this.info,act);return bar;
 }
 sync(){
  const spectral=this.spectral(),open=!!this.ed.overlay;
  if(this.toolsEl){
   this.toolsEl.hidden=!open;
   this.toolsEl.querySelectorAll('[data-xwe-paint-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xwePaintTool===this.tool)));
   const z=this.toolsEl.querySelector('[data-xwe-freq-zoom]');if(z)z.hidden=!spectral;
   if(this.zoomLabel){const f=this.fv(),sr=this.ed.doc?.sampleRate||48000,hz=u=>{const v=P().uToHz(u,sr);return v>=1000?(v/1000).toFixed(v>=10000?1:2)+'k':Math.round(v)+''};this.zoomLabel.textContent=f.hi-f.lo>.999?'':`${hz(f.lo)}–${hz(f.hi)} Hz`}
  }
  const bar=this.bar;
  if(bar){
   bar.hidden=!open||!spectral||(this.tool==='select'&&!this.session);/* folds away while Select is active and nothing is open */
   this.toolName.textContent=this.tool==='select'?'Spectral edits':TOOLS.find(t=>t[0]===this.tool)[1].split(' · ')[0];
   this.eraserModes.hidden=this.tool!=='eraser';this.morphModes.hidden=this.tool!=='morph';
   this.eraserModes.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweEraserMode===this.eraserMode)));
   this.morphModes.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweMorphMode===this.morphMode)));
   this.engineSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xwePaintEngine===this.engine)));
   this.undoBtn.disabled=!this.undoStack.length;this.redoBtn.disabled=!this.redoStack.length;this.clearBtn.disabled=!this.session;this.applyBtn.disabled=!this.dirty;
   const s=this.session,sr=this.ed.doc?.sampleRate||48000,busy=!!(this.pending||this.renderTimer);
   const noticing=this.noticeUntil>performance.now();
   if(noticing)this.info.textContent=this.noticeText;else this.info.textContent=s?`${(s.a/sr).toFixed(2)}–${(s.b/sr).toFixed(2)} s${busy?' · rendering…':this.dirty?' · '+this.undoStack.length+' stroke'+(this.undoStack.length>1?'s':''):''}`:'paint anywhere';
   bar.dataset.rendering=String(busy);
  }
  const canvas=this.ed.options.detailCanvas;
  if(canvas){if(this.painting())canvas.dataset.xwePaintTool=this.tool;else delete canvas.dataset.xwePaintTool}
  const ub=this.ed.undoApplyButton;if(ub)ub.disabled=!this.ed.canUndoDocument();
  if(this.ed.redoButton)this.ed.redoButton.disabled=!(this.redoStack.length||this.ed.doc?.history?.future?.length);
  this.requestDraw();
 }
 setEngine(id){
  if(!ENGINES.some(e=>e[0]===id)||id===this.engine)return;
  this.engine=id;const s=this.session;
  if(s){s.version++;if(this.dirty)this.scheduleRender(0)}
  this.ed.setStatus(ENGINES.find(e=>e[0]===id)[2]+(this.dirty?' · re-rendering the same strokes…':''));this.sync();
 }
 blocked(operation){this.ed.setStatus(`${operation} not applied · open spectral edits (${this.undoStack.length} stroke${this.undoStack.length>1?'s':''}). Use Apply Spectral, or Clear them first.`);this.sync()}
 /* ---------- vertical (frequency) zoom of the Loop-Mask spectrum ---------- */
 setFreqView(lo,hi){
  const span=clamp(hi-lo,1/48,1);let a=lo,b=lo+span;if(a<0){b-=a;a=0}if(b>1){a-=b-1;b=1}
  this.ed.freqView={lo:clamp(a,0,1),hi:clamp(b,0,1)};this.ed.options.onViewChange?.();this.sync();this.syncScroll(null);
 }
 zoomFreq(factor,atU=null){const f=this.fv(),c=atU??(f.lo+f.hi)/2,lo=c-(c-f.lo)*factor,hi=c+(f.hi-c)*factor;this.setFreqView(lo,hi)}
 /** Alt + wheel: zoom around the pointer's frequency; Alt + Shift + wheel: move the frequency window */
 wheel(e){
  if(!e.altKey||!this.spectral()||!this.ed.overlay)return false;
  e.preventDefault();const g=this.geometry(e.clientX,e.clientY),f=this.fv(),d=Math.sign(e.deltaY||e.deltaX);
  if(e.shiftKey){const step=(f.hi-f.lo)*.12*-d;this.setFreqView(f.lo+step,f.hi+step)}else this.zoomFreq(d>0?1.25:1/1.25,g.u);
  return true;
 }
 /* ---------- keys (only while the Spectrum view is shown) ---------- */
 handleKey(e){
  if(!this.spectral()||!this.ed.overlay||e.ctrlKey||e.metaKey||e.altKey)return false;
  if(e.key==='Escape'&&this.tool!=='select'){e.preventDefault();this.setTool('select');return true}
  const map={v:'select',b:'brush',e:'eraser',m:'morph'},k=String(e.key).toLowerCase();
  if(map[k]){e.preventDefault();this.setTool(map[k]);return true}
  if(e.key==='['||e.key===']'){e.preventDefault();this.size=clamp(Math.round(this.size*(e.key===']'?1.2:1/1.2)),4,160);const inp=this.bar?.querySelector('[data-xwe-paint-param="size"]');if(inp){inp.value=String(this.size);inp.dispatchEvent(new Event('input'))}return true}
  return false;
 }
 /* ---------- session ---------- */
 /** a short visible message on the spectrum and in the parameter row (the editor status line is for screen readers) */
 notice(text,ms=4200){this.noticeText=text;this.noticeUntil=performance.now()+ms;this.ed.setStatus(text);if(this.info)this.info.textContent=text;this.requestDraw();root.setTimeout(()=>{this.sync();this.requestDraw()},ms+30)}
 /** Painting works anywhere in the file (the purple mask only decides what is heard and sent on). The session is a window of at most
     20 s around where the stroke starts; a stroke outside an open session GROWS it (whole hops, the strokes keep their place); beyond
     20 s the open window is applied (one undo step) and a new one opens there. */
 ensureSession(atFrame=null,margin=0){
  const doc=this.ed.doc,core=P();if(!doc||!core)return null;
  if(this.session&&this.session.doc!==doc)this.discard('The audio changed: the open spectral edits were discarded.');
  const sr=doc.sampleRate,view=doc.viewport,A=0,B=doc.frames,max=Math.round(MAX_SEC*sr);
  if(atFrame==null)atFrame=Math.round((view.start+view.end)/2);
  const w0=atFrame==null?null:Math.max(A,atFrame-margin),w1=atFrame==null?null:Math.min(B,atFrame+margin);
  if(this.session){
   const s=this.session;
   if(atFrame==null||w0>=s.a&&w1<=s.b)return s;
   if(!this.dirty)this.discard(null);/* nothing painted yet: the window follows the brush */
   else{
    const H=core.HOP;let a2=s.a,b2=s.b;
    if(w0<s.a)a2=s.a-Math.min(Math.ceil((s.a-w0)/H),Math.floor((s.a-A)/H))*H;
    if(w1>s.b)b2=Math.min(B,w1);
    if(b2-a2<=max&&(a2<s.a||b2>s.b)){this.growSession(a2,b2);return this.session}
    if(atFrame>=s.a&&atFrame<=s.b)return s;/* inside, only the margin cannot grow (mask edge or 20 s): paint in the open window */
    this.notice(`Applying the open ${MAX_SEC} s spectral window (one undo step) — then paint on here.`);
    this.autoApply=this.apply().then(()=>{this.autoApply=null;this.notice('Applied. The stroke continues in a new window.',2500)});
    return null;
   }
  }
  let a=A,b=B;
  if(b-a>max){const c=clamp(Math.round(atFrame??(A+B)/2),A+max/2,B-max/2);a=Math.round(c-max/2);b=a+max}
  if((b-a)/sr<MIN_SEC){this.notice('The audio is shorter than '+MIN_SEC*1000+' ms: nothing to paint.');return null}
  const lay=core.layout(a,b),C=Math.min(2,doc.channels.length),n=lay.frames*core.ROWS;
  const fields={gain:[],dy:[],dx:[]};for(let c=0;c<C;c++){const g=new Float32Array(n);g.fill(1);fields.gain.push(g);fields.dy.push(new Float32Array(n));fields.dx.push(new Float32Array(n))}
  const e0=Math.max(0,a-core.N),e1=Math.min(doc.frames,b+core.N);
  this.session={id:++this.job,doc,sr,a,b,lay,C,fields,baseAsset:this.ed.committedAsset||this.ed.source?.sourceAsset||null,excerpt:{start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))},
   preview:null,work:null,asset:null,vis:[],version:0,renderedVersion:-1};
  this.undoStack=[];this.redoStack=[];
  this.initRunner(this.session);
  if(B-A>max)this.notice(`Painting in a ${MAX_SEC} s window (${(a/sr).toFixed(1)}–${(b/sr).toFixed(1)} s, dashed frame); it widens or moves with the brush.`);
  return this.session;
 }
 /** widen the open session to [a2, b2) (a2 lies whole hops before a): fields, undo steps and tint move by whole columns */
 growSession(a2,b2){
  const s=this.session,core=P(),R=core.ROWS,off=Math.round((s.a-a2)/core.HOP),lay=core.layout(a2,b2),n=lay.frames*R,doc=s.doc;
  const move=(arr,one)=>arr.map(old=>{const f=new Float32Array(n);if(one)f.fill(1);f.set(old.subarray(0,Math.min(old.length,n-off*R)),off*R);return f});
  s.fields={gain:move(s.fields.gain,true),dy:move(s.fields.dy,false),dx:move(s.fields.dx,false)};
  const shift=e=>{e.cols=e.cols.map(c=>c+off);e.c0+=off;e.c1+=off;for(const k of ['before','after'])e[k]=new Map([...e[k]].map(([c,v])=>[c+off,v]))};
  this.undoStack.forEach(shift);this.redoStack.forEach(shift);
  const e0=Math.max(0,a2-core.N),e1=Math.min(doc.frames,b2+core.N);
  Object.assign(s,{a:a2,b:b2,lay,id:++this.job,excerpt:{start:e0,channels:doc.channels.slice(0,s.C).map(ch=>ch.slice(e0,e1))},preview:null,vis:[],renderedVersion:-1});s.version++;
  this.updateVis(0,lay.frames-1,0,R-1);this.initRunner(s);this.scheduleRender(0);
  this.notice(`Spectral window widened to ${(a2/s.sr).toFixed(1)}–${(b2/s.sr).toFixed(1)} s.`,2500);
 }
 discard(message){
  this.session=null;this.undoStack=[];this.redoStack=[];this.pending=null;this.warp=null;if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(message)this.ed.setStatus(message);
  this.ed.options.onViewChange?.();this.sync();
 }
 /** the edit layer is dropped when the document changes under it (e.g. an Undo after all strokes were undone) */
 docChanged(){if(this.session&&this.session.doc!==this.ed.doc&&!this.applying)this.discard(this.dirty?'The audio changed: the open spectral edits were discarded.':null)}
 /* ---------- worker ---------- */
 workerOK(){
  if(this.worker||this.workerFailed)return !!this.worker;
  try{
   const src="'use strict';const P=("+root.__XenSpectralPaintCoreSource+")();const sessions=new Map();"+
    "self.onmessage=function(e){const d=e.data;try{if(d.kind==='init'){sessions.clear();sessions.set(d.id,P.analyze(d.excerpt,d.sampleRate,d.a,d.b));}"+
    "else if(d.kind==='render'){const an=sessions.get(d.id);if(!an)throw new Error('spectral session not analysed');const out=P.render(an,d.fields,{ipdLock:d.ipdLock,engine:d.engine});"+
    "self.postMessage({kind:'result',id:d.id,job:d.job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite},out.channels.map(c=>c.buffer));}}"+
    "catch(err){self.postMessage({kind:'error',id:d.id,job:d.job,message:String(err&&err.message||err)});}};";
   this.workerURL=URL.createObjectURL(new Blob([src],{type:'application/javascript'}));root.__XenWorker?.trackUrl?.(this.workerURL);
   this.worker=new Worker(this.workerURL);
   this.worker.onmessage=e=>this.onWorker(e.data);
   this.worker.onerror=e=>{console.warn('[Spectral Paint] worker failed, computing on the main thread:',e.message);this.dropWorker();this.workerFailed=true;if(this.session)this.initRunner(this.session);this.scheduleRender(0)};
   return true;
  }catch(error){console.warn('[Spectral Paint] no worker, computing on the main thread:',error);this.workerFailed=true;return false}
 }
 dropWorker(){try{this.worker?.terminate()}catch{}this.worker=null;if(this.workerURL){(root.__XenWorker?.revokeUrl||URL.revokeObjectURL)(this.workerURL);this.workerURL=null}}
 initRunner(s){
  if(this.workerOK())this.worker.postMessage({kind:'init',id:s.id,excerpt:s.excerpt,sampleRate:s.sr,a:s.a,b:s.b});
  else s.analysis=P().analyze(s.excerpt,s.sr,s.a,s.b);
 }
 scheduleRender(delay=70){
  if(!this.session)return;
  if(this.renderTimer)root.clearTimeout(this.renderTimer);
  this.renderTimer=root.setTimeout(()=>{this.renderTimer=0;this.renderNow()},delay);this.sync();
 }
 /** starts a render of the current fields; resolves when THIS job's result is in (a newer job supersedes it) */
 renderNow(){
  const s=this.session;if(!s)return Promise.resolve(false);
  /* L+R coupling: the core keeps the stereo phase wherever L and R carry the same shift (L+R strokes); L- or R-only edits stay free */
  const job=++this.job,cp=a=>a.map(f=>f.slice()),fields={gain:cp(s.fields.gain),dy:cp(s.fields.dy),dx:cp(s.fields.dx)},ipdLock=s.C===2,version=s.version,engine=this.engine;
  const p=new Promise(resolve=>{this.pending={job,resolve,session:s,version}});
  if(this.worker){this.worker.postMessage({kind:'render',id:s.id,job,fields,ipdLock,engine},[...fields.gain,...fields.dy,...fields.dx].map(f=>f.buffer))}
  else root.setTimeout(()=>{try{const out=P().render(s.analysis,fields,{ipdLock,engine});this.onWorker({kind:'result',id:s.id,job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite})}catch(error){this.onWorker({kind:'error',id:s.id,job,message:String(error?.message||error)})}},0);
  this.sync();return p;
 }
 onWorker(d){
  const p=this.pending;
  if(!p||d.job!==p.job)return;/* superseded */
  this.pending=null;
  const s=this.session;
  if(d.kind==='error'||s!==p.session||d.id!==s?.id){if(d.kind==='error'){console.warn('[Spectral Paint] render failed:',d.message);this.ed.setStatus('Spectral render failed: '+d.message)}p.resolve(false);this.sync();return}
  s.preview=d.channels;
  if(!s.work)s.work=s.doc.channels.map(ch=>ch.slice());
  for(let c=0;c<s.C;c++)s.work[c].set(d.channels[c],s.a);
  s.asset=s.C>1?{channelCount:2,leftSamples:s.work[0],rightSamples:s.work[1],monoSamples:s.work[0],sampleRate:s.sr}:{channelCount:1,leftSamples:s.work[0],monoSamples:s.work[0],sampleRate:s.sr};
  s.rendered=true;s.renderedVersion=p.version;
  if(d.peak>1)this.ed.setStatus(`Spectral preview peaks at ${(20*Math.log10(d.peak)).toFixed(1)} dBFS: lower the intensity or apply gain later.`);
  this.ed.options.onViewChange?.();this.sync();p.resolve(true);
 }
 /** the shown waveform/spectrum: the preview while a session with edits is open */
 displayAsset(asset){const s=this.session;if(!s?.asset||!this.dirty)return asset;const ed=this.ed;return asset&&(asset===ed.committedAsset||asset===ed.source?.sourceAsset||asset===s.baseAsset)?s.asset:asset}
 previewChannels(){return this.hasPreview()?this.session.work:null}
 /* ---------- geometry ---------- */
 /** pointer → session coordinates in the visible frequency window; a stroke keeps the lane it started in */
 geometry(clientX,clientY,lockLane=null){
  const ed=this.ed,doc=ed.doc,canvas=ed.options.detailCanvas,rect=canvas.getBoundingClientRect(),view=doc.viewport,span=Math.max(1,view.end-view.start),f=this.fv();
  const stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height,y=clientY-rect.top,lane=lockLane??(stereo&&y>=laneH?1:0);
  const u=clamp(f.lo+(f.hi-f.lo)*(1-(y-lane*laneH)/laneH),0,1),frame=view.start+clamp((clientX-rect.left)/rect.width,0,1)*span;
  return {rect,laneH,lane,u,frame,framesPerPx:span/rect.width,uPerPx:(f.hi-f.lo)/laneH,stereo};
 }
 /* ---------- strokes ---------- */
 pointerDown(event){
  const ed=this.ed;
  if(!this.painting()||event.button!==0||!ed.doc||ed.goldenMoveArmed)return false;
  const region=ed.selectionPointerRegion(event);
  if(region==='move'||region==='resize-left'||region==='resize-right')return false;/* the purple mask handles stay grabbable */
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  if(ed.nodes?.length){ed.warnUnappliedFx('Spectral paint');return true}
  const g=this.geometry(event.clientX,event.clientY);
  /* at least 1 s (and the brush) of room around the stroke, so nothing thins out at a window edge */
  const margin=()=>Math.round(Math.max(this.ed.doc.sampleRate,this.size*g.framesPerPx+this.ed.doc.sampleRate*.5));
  const s=this.ensureSession(g.frame,margin());
  if(!s){
   if(this.autoApply){
    /* the open window is being applied: keep the gesture, replay it in the new window as soon as that is ready */
    const id=event.pointerId,first={clientX:event.clientX,clientY:event.clientY,altKey:event.altKey,shiftKey:event.shiftKey,pointerId:id,button:0},buf=[];let released=false;
    const keep=e=>{if(e.pointerId!==id)return;e.stopPropagation();buf.push({clientX:e.clientX,clientY:e.clientY,altKey:e.altKey,shiftKey:e.shiftKey,pointerId:id})};
    const rel=e=>{if(e.pointerId!==id)return;e.stopPropagation();released=true};
    root.addEventListener('pointermove',keep,true);root.addEventListener('pointerup',rel,true);root.addEventListener('pointercancel',rel,true);
    this.autoApply.then(()=>{
     root.removeEventListener('pointermove',keep,true);root.removeEventListener('pointerup',rel,true);root.removeEventListener('pointercancel',rel,true);
     const s2=this.ensureSession(this.geometry(first.clientX,first.clientY).frame,margin());if(!s2)return;
     this.startStroke(first,s2);for(const e of buf)this.strokeTo(e);
     if(released)this.finishStroke?.();
    });
   }
   this.sync();return true;
  }
  this.startStroke(event,s);return true;
 }
 /** begins a stroke at a pointer position (a real event or a replayed one) and follows the pointer until it is released */
 startStroke(event,s){
  const ed=this.ed,g=this.geometry(event.clientX,event.clientY);
  const chans=ed.channel==='all'||s.C<2?[...Array(s.C).keys()]:[ed.channel==='R'?1:0];
  /* copy-on-write: a column's fields are saved the first time this stroke touches it (undo needs only those) */
  this.stroke={id:event.pointerId,chans,base:new Map(),weight:new Map(),box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},last:{x:event.clientX,y:event.clientY,u:g.u,frame:g.frame},lane:g.lane,alt:event.altKey,shift:event.shiftKey};
  this.dab(g,0,0);
  const timed=this.tool==='morph'&&this.morphMode!=='push';
  if(timed){this.tick=root.setInterval(()=>{const st=this.stroke;if(!st)return;const gg=this.geometry(st.last.x,st.last.y,st.lane);this.dab(gg,0,0);this.requestDraw()},TICK_MS)}
  const move=e=>{if(e.pointerId!==this.stroke?.id)return;e.stopPropagation();this.stroke.alt=e.altKey;this.stroke.shift=e.shiftKey;this.strokeTo(e)};
  const up=e=>{if(e.pointerId!==this.stroke?.id)return;e.stopPropagation();finish()};
  const finish=()=>{this.finishStroke=null;root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);if(this.tick){root.clearInterval(this.tick);this.tick=0}this.endStroke()};
  this.finishStroke=finish;
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
  this.requestDraw();
 }
 strokeTo(e){
  const st=this.stroke;if(!st)return;
  const dx=e.clientX-st.last.x,dy=e.clientY-st.last.y,dist=Math.hypot(dx,dy),steps=Math.max(1,Math.ceil(dist/Math.max(2,this.size*.25)));
  const g1=this.geometry(e.clientX,e.clientY,st.lane),dU=(g1.u-st.last.u)/steps,dF=(g1.frame-st.last.frame)/steps;
  for(let i=1;i<=steps;i++){const t=i/steps;this.dab(this.geometry(st.last.x+dx*t,st.last.y+dy*t,st.lane),dU,dF)}
  st.last={x:e.clientX,y:e.clientY,u:g1.u,frame:g1.frame};this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey};this.requestDraw();
 }
 /** one brush imprint; dU / dF = pointer motion since the last imprint (log-axis units / frames) for Push */
 dab(g,dU,dF){
  const s=this.session,st=this.stroke,core=P(),R=core.ROWS,M=s.lay.frames,HOP=core.HOP;
  const col=(g.frame-(s.lay.first+core.N/2))/HOP,row=g.u*(R-1);
  const rc=Math.max(.5,this.size*g.framesPerPx/HOP),rr=Math.max(.5,this.size*g.uPerPx*(R-1));
  const c0=Math.max(0,Math.floor(col-rc)),c1=Math.min(M-1,Math.ceil(col+rc)),r0=Math.max(0,Math.floor(row-rr)),r1=Math.min(R-1,Math.ceil(row+rr));
  if(c0>c1||r0>r1)return;
  const inner=Math.min(.98,this.hardness),I=this.intensity,tool=this.tool,alt=st.alt;
  const restore=tool==='eraser'&&this.eraserMode==='restore',boostDb=24*I*(alt?-1:1);
  let mode=this.morphMode;if(alt&&mode==='expand')mode='pinch';else if(alt&&mode==='pinch')mode='expand';
  const sgn=alt&&mode==='shear'?-1:1,F=s.fields;
  for(let c=c0;c<=c1;c++){
   if(!st.base.has(c)){const o=c*R,cut=a=>a.map(f=>f.slice(o,o+R));st.base.set(c,{gain:cut(F.gain),dy:cut(F.dy),dx:cut(F.dx)});st.weight.set(c,new Float32Array(R))}
   const base=st.base.get(c),wcol=st.weight.get(c);
   for(let r=r0;r<=r1;r++){
    const d=Math.hypot((c-col)/rc,(r-row)/rr);if(d>=1)continue;
    let w=d<=inner?1:(1-d)/(1-inner);w=w*w*(3-2*w);
    const i=c*R+r;
    if(tool!=='morph'){if(w<=wcol[r])continue;wcol[r]=w}
    for(const ch of st.chans){
     const G=F.gain[ch],DY=F.dy[ch],DX=F.dx[ch],g0=base.gain[ch][r],y0=base.dy[ch][r],x0=base.dx[ch][r];
     if(tool==='brush')G[i]=g0*Math.pow(10,boostDb*w/20);
     else if(tool==='eraser'&&!restore)G[i]=g0*Math.max(0,1-I*w);
     else if(restore){G[i]=g0+(1-g0)*I*w;DY[i]=y0*(1-I*w);DX[i]=x0*(1-I*w)}
     else if(tool==='morph'){
      /* the field is BACKWARD (content at u − dy appears at u): adding the pointer motion makes the content follow the pointer */
      /* follow like the Gemini gesture: 85 % of the drag in frequency, 65 % in time at full intensity */
      if(mode==='push'){DY[i]=clamp(DY[i]+dU*w*I*.85*1.2,-.5,.5);if(!st.shift)DX[i]=clamp(DX[i]+dF/HOP*w*I*.65*1.2,-400,400)}
      /* Expand / Pinch / Shear approach a TARGET (relative to the stroke's start) a little more with every imprint, so holding or sweeping
         makes them stronger but they can never overshoot: a spread factor ≥ 1 would fold the spectrum over and read silence. Expand at full
         intensity spreads partials ~3× apart around the brush centre (upper ones up, lower ones down) — opposing motion, not a pitch shift. */
      else if(mode==='expand'||mode==='pinch'){const T=(mode==='expand'?1:-1)*.7*I*(r-row)/(R-1),cur=DY[i]-y0;DY[i]=clamp(y0+cur+.08*w*(T*w-cur),-.5,.5)}
      else if(mode==='shear'){const T=sgn*.6*I*((c-col)/rc)*(rr/(R-1)),cur=DY[i]-y0;DY[i]=clamp(y0+cur+.08*w*(T*w-cur),-.5,.5)}
      else if(mode==='relax'){const k=1-Math.min(1,.12*I*w);DY[i]*=k;DX[i]*=k}
     }
    }
   }
  }
  const b=st.box;b.c0=Math.min(b.c0,c0);b.c1=Math.max(b.c1,c1);b.r0=Math.min(b.r0,r0);b.r1=Math.max(b.r1,r1);
  s.version++;this.updateVis(c0,c1,r0,r1);
 }
 endStroke(){
  const st=this.stroke,s=this.session;this.stroke=null;
  if(!st||!s||st.box.c1<0){this.requestDraw();return}
  const {c0,c1}=st.box,R=P().ROWS,F=s.fields;
  /* undo entry: the touched columns before and after (whole columns, so later strokes with other row ranges compose exactly) */
  const cols=[...st.base.keys()].sort((a,b)=>a-b),after=new Map(cols.map(c=>{const o=c*R,cut=a=>a.map(f=>f.slice(o,o+R));return [c,{gain:cut(F.gain),dy:cut(F.dy),dx:cut(F.dx)}]}));
  this.undoStack.push({cols,before:st.base,after,c0,c1});this.redoStack=[];s.version++;
  this.ed.setStatus(`Spectral stroke ${this.undoStack.length} · the picture shows the result now; the sound follows… Play, Loop and B · Project hear it; Apply Spectral writes it.`);
  this.scheduleRender();
 }
 writeEntry(entry,which){
  const s=this.session,R=P().ROWS,F=s.fields;
  for(const c of entry.cols){const v=entry[which].get(c),o=c*R;for(let ch=0;ch<s.C;ch++){F.gain[ch].set(v.gain[ch],o);F.dy[ch].set(v.dy[ch],o);F.dx[ch].set(v.dx[ch],o)}}
  s.version++;this.updateVis(entry.c0,entry.c1,0,R-1);
 }
 undo(){
  if(!this.undoStack.length||!this.session)return false;
  const e=this.undoStack.pop();this.writeEntry(e,'before');this.redoStack.push(e);
  if(!this.undoStack.length){this.session.preview=null;this.session.asset=null;this.ed.options.onViewChange?.();this.ed.setStatus('All spectral strokes undone · the original audio shows again (Redo brings them back).')}
  else{this.ed.setStatus('Spectral stroke undone.');this.scheduleRender()}
  this.sync();return true;
 }
 redo(){
  if(!this.redoStack.length||!this.session)return false;
  const e=this.redoStack.pop();this.writeEntry(e,'after');this.undoStack.push(e);this.ed.setStatus('Spectral stroke redone.');this.scheduleRender();return true;
 }
 clear(){if(!this.session)return;this.discard('Spectral edits cleared · the original audio is untouched.')}
 async apply(){
  const s=this.session,ed=this.ed;if(!s||!this.dirty)return;
  if(ed.doc!==s.doc){this.discard('The audio changed: the open spectral edits were discarded.');return}
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.pending||s.renderedVersion!==s.version){if(this.applyBtn)this.applyBtn.disabled=true;ed.setStatus('Finishing the spectral render…');if(!await this.renderNow())return}
  if(this.session!==s||ed.doc!==s.doc)return;
  const core=root.__XenWaveCoreW01,doc=s.doc,F=s.fields;
  const untouched=c=>{const g=F.gain[c],y=F.dy[c],x=F.dx[c];for(let i=0;i<g.length;i++)if(g[i]!==1||y[i]!==0||x[i]!==0)return false;return true};
  const channels=doc.channels.map((orig,c)=>{if(c>=s.C||untouched(c))return orig;const out=orig.slice();out.set(s.preview[c],s.a);return out});
  /* the purple mask stays as it was: it decides what is heard and sent on, painting does not move it */
  const edited=core.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:s.sr,selection:{...doc.selection}},{label:'spectral paint'});
  const strokes=this.undoStack.length;
  this.applying=true;this.session=null;this.undoStack=[];this.redoStack=[];this.warp=null;
  try{await ed.publish(edited,`Spectral paint applied (${strokes} stroke${strokes>1?'s':''}, ${ENGINES.find(e=>e[0]===this.engine)[1]})`)}finally{this.applying=false}
  this.sync();
 }
 /* ---------- overlay: live morph picture, session frame, edit tint, brush ring ---------- */
 updateVis(c0,c1,r0,r1){
  const s=this.session;if(!s)return;const R=P().ROWS,M=s.lay.frames;
  for(let ch=0;ch<s.C;ch++){
   let v=s.vis[ch];if(!v){v=s.vis[ch]=document.createElement('canvas');v.width=M;v.height=R}
   const g=v.getContext('2d'),w=c1-c0+1,h=r1-r0+1,img=g.createImageData(w,h),px=img.data,G=s.fields.gain[ch],D=s.fields.dy[ch],X=s.fields.dx[ch];
   for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
    const i=c*R+r,o=((r1-r)*w+(c-c0))*4,gain=G[i],moved=Math.min(1,Math.abs(D[i])*R/20+Math.abs(X[i])/8);
    let cr=0,cg=0,cb=0,a=0;
    if(moved>.02){cr=192;cg=132;cb=252;a=moved*.75}
    else if(gain>1.001){const t=Math.min(1,Math.log2(gain)/2.5);cr=255;cg=226;cb=150;a=t*.6}
    else if(gain<.999){cr=244;cg=63;cb=94;a=(1-gain)*.55}
    px[o]=cr;px[o+1]=cg;px[o+2]=cb;px[o+3]=a*255;
   }
   g.putImageData(img,c0,R-1-r1);
  }
  this.requestDraw();
 }
 ensureOverlay(){
  const canvas=this.ed.options.detailCanvas,parent=canvas?.parentElement;if(!parent)return null;
  let el=this.overlay;
  if(!el||!el.isConnected){el=this.overlay=$('canvas',{class:'xwe-paint-overlay','aria-hidden':'true','data-xwe-paint-overlay':'true'});parent.classList.add('xwe-playhead-owner');parent.append(el)}
  const c=canvas.getBoundingClientRect(),p=parent.getBoundingClientRect();
  if(el.width!==canvas.width||el.height!==canvas.height){el.width=canvas.width;el.height=canvas.height}
  Object.assign(el.style,{left:(c.left-p.left+parent.scrollLeft)+'px',top:(c.top-p.top+parent.scrollTop)+'px',width:c.width+'px',height:c.height+'px'});
  return {el,rect:c};
 }
 /* ---------- vertical scrollbar of the frequency window (right edge of the Loop-Mask spectrum; top = high) ---------- */
 syncScroll(rect){
  const canvas=this.ed.options.detailCanvas,parent=canvas?.parentElement,f=this.fv(),zoomed=f.hi-f.lo<.999;
  const visible=!!rect&&zoomed&&this.spectral()&&!!this.ed.overlay||(!rect&&zoomed&&this.spectral()&&!!this.ed.overlay);
  if(!visible){if(this.scroll)this.scroll.style.display='none';return}
  if(!parent)return;
  let bar=this.scroll;
  if(!bar||!bar.isConnected){
   bar=this.scroll=$('div',{class:'xwe-freq-scroll','data-xwe-freq-scroll':'true',role:'scrollbar','aria-orientation':'vertical','aria-label':'Frequency window',title:'Frequency window: drag to move it up or down · click above / below to page · wheel moves it'});
   this.thumb=$('div',{class:'xwe-freq-thumb'});bar.append(this.thumb);parent.classList.add('xwe-playhead-owner');parent.append(bar);
   bar.addEventListener('pointerdown',e=>this.scrollDown(e));
   bar.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const v=this.fv(),step=(v.hi-v.lo)*.12*-Math.sign(e.deltaY||e.deltaX);this.setFreqView(v.lo+step,v.hi+step)},{passive:false});
  }
  const c=rect||canvas.getBoundingClientRect(),p=parent.getBoundingClientRect();
  Object.assign(bar.style,{display:'block',left:(c.right-p.left+parent.scrollLeft-12)+'px',top:(c.top-p.top+parent.scrollTop)+'px',height:c.height+'px'});
  this.thumb.style.top=((1-f.hi)*100)+'%';this.thumb.style.height=Math.max(4,(f.hi-f.lo)*100)+'%';
  bar.setAttribute('aria-valuenow',String(Math.round((1-f.hi)*100)));
 }
 scrollDown(e){
  if(e.button!==0)return;e.preventDefault();e.stopPropagation();
  const bar=this.scroll,r=bar.getBoundingClientRect(),f=this.fv(),span=f.hi-f.lo,y=(e.clientY-r.top)/r.height;
  if(e.target!==this.thumb){/* page towards the click */const top=1-f.hi;if(y<top)this.setFreqView(f.lo+span,f.hi+span);else if(y>top+span)this.setFreqView(f.lo-span,f.hi-span);return}
  const y0=e.clientY,lo0=f.lo,id=e.pointerId;try{bar.setPointerCapture(id)}catch{}
  const move=ev=>{if(ev.pointerId!==id)return;const d=(ev.clientY-y0)/r.height;this.setFreqView(lo0-d,lo0-d+span)};
  const up=ev=>{if(ev.pointerId!==id)return;bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',up);bar.removeEventListener('pointercancel',up)};
  bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',up);bar.addEventListener('pointercancel',up);
 }
 requestDraw(){if(this.frame)return;this.frame=root.requestAnimationFrame?.(()=>{this.frame=0;this.draw()})||0}
 /** true while the shown spectrum does not yet carry the current edits: the live picture stands in for it */
 liveNeeded(){
  const s=this.session;if(!s||!this.dirty&&!this.stroke)return false;
  if(this.stroke||s.renderedVersion!==s.version||!s.asset)return true;
  const doc=this.ed.doc,c=this.ed.options.detailCanvas,v=doc.viewport,sr=doc.sampleRate;
  const pr=SPEC()?.progress(s.asset,{startSec:v.start/sr,durationSec:(v.end-v.start)/sr},c.width,c.height,chansOf(s.asset).length,this.fv());
  return !pr?.complete;/* until the spectrum of the rendered sound is fully computed */
 }
 /** the live morph picture: the original's level image, warped with the same fields the sound gets, coloured with the same table */
 liveImage(W,H){
  const s=this.session,doc=this.ed.doc,api=SPEC(),core=P();if(!api||!s?.baseAsset)return null;
  const v=doc.viewport,sr=doc.sampleRate,span=Math.max(1,v.end-v.start),range={startSec:v.start/sr,durationSec:span/sr},chs=chansOf(s.baseAsset),f=this.fv();
  const e=api.levels(s.baseAsset,chs,range,W,H,{freqView:f,onProgress:()=>this.requestDraw()});if(!e)return null;
  const prof=root.__XenWaveUIW01?.spectralProfile?.()||'turquoise',gainDb=this.ed.lastSpectralGain>0?20*Math.log10(this.ed.lastSpectralGain):0;
  const key=s.version+'|'+e.version+'|'+W+'x'+H+'|'+v.start+'-'+v.end+'|'+f.lo+'-'+f.hi+'|'+prof+'|'+gainDb.toFixed(2);
  if(this.warp?.key===key)return this.warp;
  const lut=api.lutFor(e,prof,gainDb),R=core.ROWS,HOP=core.HOP,lay=s.lay,M=lay.frames,lanes=chs.length,laneH=e.laneH,lv=e.levels,F=s.fields;
  const x0=Math.max(0,Math.floor((s.a-v.start)/span*W)),x1=Math.min(W,Math.ceil((s.b-v.start)/span*W));if(x1<=x0)return null;
  const img=new ImageData(x1-x0,lanes*laneH),px=new Uint32Array(img.data.buffer),fw=f.hi-f.lo,bg=lut[0];
  for(let x=x0;x<x1;x++){
   const fpos=v.start+(x+.5)/W*span,colF=(fpos-(lay.first+core.N/2))/HOP,c0=clamp(Math.floor(colF),0,M-1),c1=Math.min(M-1,c0+1),cf=clamp(colF-c0,0,1),tau=core.taper(lay,clamp(Math.round(colF),0,M-1));
   for(let ln=0;ln<lanes;ln++){
    const ch=Math.min(ln,s.C-1),G=F.gain[ch],DY=F.dy[ch],DX=F.dx[ch];
    for(let y=0;y<laneH;y++){
     const u=f.lo+fw*(1-(y+.5)/laneH),rowF=clamp(u,0,1)*(R-1),r0=rowF|0,r1=Math.min(R-1,r0+1),rf=rowF-r0;
     const a=c0*R,b=c1*R,bil=A=>(A[a+r0]*(1-rf)+A[a+r1]*rf)*(1-cf)+(A[b+r0]*(1-rf)+A[b+r1]*rf)*cf;
     const gain=1+(bil(G)-1)*tau,us=u-bil(DY)*tau,fs=fpos-bil(DX)*tau*HOP;
     const xs=Math.floor((fs-v.start)/span*W),ys=Math.floor((1-(us-f.lo)/fw)*laneH);
     let level=0;
     if(xs>=0&&xs<W&&ys>=0&&ys<laneH){level=lv[(ln*laneH+ys)*W+xs];if(level&&gain!==1)level=gain<=1e-6?0:clamp(Math.round(level+40*Math.log10(gain)),1,255)}
     px[(ln*laneH+y)*(x1-x0)+(x-x0)]=level?lut[level]:bg;
    }
   }
  }
  const cv=this.warp?.canvas||document.createElement('canvas');cv.width=x1-x0;cv.height=lanes*laneH;cv.getContext('2d').putImageData(img,0,0);
  this.warp={key,canvas:cv,x0,x1,H:lanes*laneH};return this.warp;
 }
 draw(){
  const ed=this.ed,doc=ed.doc,show=this.spectral()&&!!ed.overlay&&!!doc&&(this.painting()||this.dirty||this.noticeUntil>performance.now());
  if(!show){if(this.overlay)this.overlay.style.display='none';this.syncScroll(null);return}
  const o=this.ensureOverlay();if(!o)return;const {el,rect}=o;el.style.display='block';
  const ctx=el.getContext('2d'),W=el.width,H=el.height,k=W/Math.max(1,rect.width),view=doc.viewport,span=Math.max(1,view.end-view.start),X=f=>(f-view.start)/span*W;
  ctx.clearRect(0,0,W,H);
  const s=this.session,stereo=doc.channels.length===2,laneH=stereo?H/2:H;
  if(s){
   const core=P(),x0=X(s.a),x1=X(s.b),live=this.liveNeeded();
   if(live){const w=this.liveImage(W,H);if(w)ctx.drawImage(w.canvas,w.x0,0,w.x1-w.x0,Math.min(H,w.H))}
   ctx.fillStyle='rgba(2,6,23,.38)';if(x0>0)ctx.fillRect(0,0,Math.min(W,x0),H);if(x1<W)ctx.fillRect(Math.max(0,x1),0,W-Math.max(0,x1),H);
   if(!live){/* after the render the spectrum shows the RESULT; the tint only hints where was painted */
    ctx.save();ctx.globalAlpha=.16;ctx.imageSmoothingEnabled=true;const f=this.fv();
    const cx0=X(s.lay.first+core.N/2-core.HOP/2),cw=X(s.lay.first+core.N/2-core.HOP/2+s.lay.frames*core.HOP)-cx0,R=core.ROWS;
    for(let ch=0;ch<s.C;ch++)if(s.vis[ch]){const sy=(1-f.hi)*(R-1),sh=(f.hi-f.lo)*(R-1);ctx.drawImage(s.vis[ch],0,sy,s.lay.frames,Math.max(1,sh),cx0,ch*laneH,cw,laneH)}
    ctx.restore();
   }
   ctx.save();ctx.strokeStyle='rgba(103,232,249,.8)';ctx.lineWidth=1.2*k;ctx.setLineDash([5*k,4*k]);ctx.strokeRect(x0+.5,.5,x1-x0-1,H-1);ctx.restore();
   if(live&&!this.stroke)this.requestDraw();/* keep checking until the rendered spectrum is complete */
  }
  this.syncScroll(rect);
  if(this.noticeUntil>performance.now()){
   ctx.save();ctx.font=`600 ${11*k}px system-ui`;const tw=ctx.measureText(this.noticeText).width,px=10*k,py=6*k,x=48*k,y=H-(11*k+py*2)-8*k;/* bottom left: the brush works mostly higher up */
   ctx.fillStyle='rgba(2,6,23,.88)';ctx.strokeStyle='rgba(103,232,249,.8)';ctx.lineWidth=1*k;ctx.beginPath();ctx.roundRect?.(x,y,tw+px*2,11*k+py*2,5*k);ctx.fill();ctx.stroke();
   ctx.fillStyle='#e0f7ff';ctx.textBaseline='top';ctx.fillText(this.noticeText,x+px,y+py);ctx.restore();this.requestDraw();
  }
  if(this.pending||this.renderTimer){const t=(performance.now()%1100)/1100;ctx.fillStyle='rgba(103,232,249,.9)';ctx.fillRect(t*W*1.3-W*.3,H-2*k,W*.3,2*k);this.requestDraw()}
  if(this.hover&&this.painting()){
   const hx=(this.hover.x-rect.left)*k,hy=(this.hover.y-rect.top)*k,r=this.size*k;
   if(hx>=-r&&hx<=W+r&&hy>=0&&hy<=H){
    ctx.save();ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=1.3*k;ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=3*k;
    ctx.beginPath();ctx.arc(hx,hy,r,0,Math.PI*2);ctx.stroke();
    if(this.hardness<.95){ctx.globalAlpha=.45;ctx.setLineDash([3*k,3*k]);ctx.beginPath();ctx.arc(hx,hy,r*Math.max(.05,this.hardness),0,Math.PI*2);ctx.stroke()}
    if(this.tool==='morph'){
     ctx.setLineDash([]);ctx.globalAlpha=.9;const a=r*.5,t=4*k,m=this.morphMode,inward=m==='pinch',arrow=(x1,y1,x2,y2)=>{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);const ang=Math.atan2(y2-y1,x2-x1);ctx.lineTo(x2-t*Math.cos(ang-.5),y2-t*Math.sin(ang-.5));ctx.moveTo(x2,y2);ctx.lineTo(x2-t*Math.cos(ang+.5),y2-t*Math.sin(ang+.5))};
     ctx.beginPath();
     if(m==='push'){arrow(hx,hy,hx,hy-a);arrow(hx,hy,hx,hy+a);if(!this.hover.shift){arrow(hx,hy,hx+a,hy);arrow(hx,hy,hx-a,hy)}}
     else if(m==='expand'||m==='pinch'){const s1=inward?a:a*.3,s2=inward?a*.3:a;arrow(hx,hy-s1,hx,hy-s2);arrow(hx,hy+s1,hx,hy+s2)}
     else if(m==='shear'){arrow(hx-a,hy+a*.4,hx+a,hy-a*.4)}
     else{ctx.arc(hx,hy,a*.45,0,Math.PI*1.6)}
     ctx.stroke();
    }
    const g=this.geometry(this.hover.x,this.hover.y),hz=P().uToHz(g.u,doc.sampleRate);
    ctx.setLineDash([]);ctx.globalAlpha=1;ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';
    ctx.fillText(hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz',hx+r+4*k,hy-2*k);
    ctx.restore();
   }
  }
 }
 unmount(){
  if(this.stroke){if(this.finishStroke)this.finishStroke();else{if(this.tick){root.clearInterval(this.tick);this.tick=0}this.endStroke()}}
  if(this.overlay)this.overlay.style.display='none';
  this.bar?.remove();this.toolsEl?.remove();this.bar=null;this.toolsEl=null;if(this.scroll)this.scroll.style.display='none';
  const c=this.ed.options.detailCanvas;if(c)delete c.dataset.xwePaintTool;
 }
 dispose(){this.unmount();const c=this.ed.options.detailCanvas;c?.removeEventListener('pointermove',this.onHover);c?.removeEventListener('pointerleave',this.onLeave);c?.removeEventListener('wheel',this.onWheel);this.overlay?.remove();this.overlay=null;this.scroll?.remove();this.scroll=null;this.dropWorker();this.session=null;live.delete(this)}
}
/** host loop / overview play: the preview of an open spectral session instead of its stored asset */
function previewAsset(asset){for(const p of live){const a=p.displayAsset(asset);if(a!==asset)return a}return null}
root.__XenSpectralPaint=Object.freeze({create:editor=>new SpectralPaint(editor),previewAsset,MAX_SEC});
})(typeof window!=='undefined'?window:globalThis);
